import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { computeLineTax, getFinancialYear, formatDocumentNumber } from "../lib/tax.js";
import { toCSV } from "../lib/csv.js";
import { createSalesDocSchema, recordPaymentSchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";
import { enqueueJob, JOB_QUEUES } from "../lib/jobs.js";

export const salesRouter = Router();
salesRouter.use(requireAuth);

// GET /api/v1/sales-documents
salesRouter.get("/", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT s.*, c.display_name AS buyer_name
         FROM sales_documents s
         JOIN contacts c ON c.id = s.buyer_contact_id
         WHERE s.deleted_at IS NULL
         ORDER BY s.created_at DESC`
      );
      return result.rows;
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/sales-documents/export?month=2026-12 (Accountant CSV export, Section 3.5)
salesRouter.get("/export", async (req, res, next) => {
  try {
    const month = String(req.query.month ?? "");
    const csv = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `SELECT s.doc_type, s.number, s.fy, s.issue_date, c.display_name AS buyer_name,
                s.buyer_gstin, s.place_of_supply, s.subtotal_paise, s.tax_paise, s.total_paise, s.status,
                COALESCE(SUM(l.cgst_paise), 0) AS cgst_paise,
                COALESCE(SUM(l.sgst_paise), 0) AS sgst_paise,
                COALESCE(SUM(l.igst_paise), 0) AS igst_paise
         FROM sales_documents s
         JOIN contacts c ON c.id = s.buyer_contact_id
         LEFT JOIN sales_lines l ON l.document_id = s.id AND l.deleted_at IS NULL
         WHERE s.deleted_at IS NULL
           AND s.locked_at IS NOT NULL
           AND ($1 = '' OR to_char(s.issue_date, 'YYYY-MM') = $1)
         GROUP BY s.id, c.display_name
         ORDER BY s.issue_date ASC, s.number ASC`,
        [month]
      );
      return toCSV(
        [
          "Doc Type",
          "Number",
          "FY",
          "Issue Date",
          "Buyer",
          "Buyer GSTIN",
          "Place of Supply",
          "Taxable (INR)",
          "CGST (INR)",
          "SGST (INR)",
          "IGST (INR)",
          "Total (INR)",
          "Status",
        ],
        rows.map((r) => [
          r.doc_type,
          r.number,
          r.fy,
          r.issue_date,
          r.buyer_name,
          r.buyer_gstin,
          r.place_of_supply,
          (Number(r.subtotal_paise) / 100).toFixed(2),
          (Number(r.cgst_paise) / 100).toFixed(2),
          (Number(r.sgst_paise) / 100).toFixed(2),
          (Number(r.igst_paise) / 100).toFixed(2),
          (Number(r.total_paise) / 100).toFixed(2),
          r.status,
        ])
      );
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="artxoon-gst-${month || "all"}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/sales-documents (creates Draft)
salesRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createSalesDocSchema.parse(req.body);
    const doc = await withTenant(req.auth!, async (client) => {
      const fy = getFinancialYear(parsed.issue_date ? new Date(parsed.issue_date) : new Date());
      const { rows } = await client.query(
        `INSERT INTO sales_documents (
          org_id, doc_type, fy, buyer_contact_id, buyer_gstin, place_of_supply,
          issue_date, due_date, status, enquiry_id, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Draft', $9, $10)
        RETURNING *`,
        [
          req.auth!.orgId,
          parsed.doc_type,
          fy,
          parsed.buyer_contact_id,
          parsed.buyer_gstin ?? null,
          parsed.place_of_supply ?? null,
          parsed.issue_date ?? null,
          parsed.due_date ?? null,
          parsed.enquiry_id ?? null,
          req.auth!.userId,
        ]
      );

      for (const line of parsed.lines) {
        await client.query(
          `INSERT INTO sales_lines (
            org_id, document_id, artwork_id, description, hsn_sac,
            qty, rate_paise, discount_paise, tax_rate_bp, created_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            req.auth!.orgId,
            rows[0].id,
            line.artwork_id ?? null,
            line.description,
            line.hsn_sac ?? null,
            line.qty,
            line.rate_paise,
            line.discount_paise,
            line.tax_rate_bp ?? 0,
            req.auth!.userId,
          ]
        );
      }

      return rows[0];
    });
    res.status(201).json({ data: doc });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/sales-documents/:id/issue — EXACT 5-step atomic transaction (Section 5.3)
salesRouter.post("/:id/issue", requirePermission("issue_docs"), async (req, res, next) => {
  try {
    const issued = await withTenant(req.auth!, async (client) => {
      // 1. Check draft is complete (buyer, place of supply, at least one line)
      const { rows: docRows } = await client.query(
        "SELECT * FROM sales_documents WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [req.params.id]
      );
      if (docRows.length === 0) throw Errors.notFound("Sales document not found");
      const doc = docRows[0];
      if (doc.locked_at) throw Errors.conflict("Document is already issued and locked");
      if (!doc.place_of_supply) {
        throw Errors.validation("place_of_supply is required before issuing");
      }

      const { rows: lines } = await client.query(
        "SELECT * FROM sales_lines WHERE document_id = $1 AND deleted_at IS NULL",
        [doc.id]
      );
      if (lines.length === 0) {
        throw Errors.validation("At least one line item is required before issuing");
      }

      const { rows: orgRows } = await client.query(
        "SELECT state_code, tax_registered, settings FROM organisations WHERE id = $1",
        [req.auth!.orgId]
      );
      const org = orgRows[0];

      // 2. Row-lock number_sequences for gapless sequential numbering
      const { rows: seqRows } = await client.query(
        `INSERT INTO number_sequences (org_id, doc_type, fy, next_value)
         VALUES ($1, $2, $3, 2)
         ON CONFLICT (org_id, doc_type, fy)
         DO UPDATE SET next_value = number_sequences.next_value + 1
         RETURNING next_value - 1 AS seq`,
        [req.auth!.orgId, doc.doc_type, doc.fy]
      );
      const prefixMap: Record<string, string> = {
        quotation: "QT",
        proforma: "PF",
        tax_invoice: "AX",
        credit_note: "CN",
      };
      const number = formatDocumentNumber(prefixMap[doc.doc_type] ?? "AX", doc.fy, Number(seqRows[0].seq));

      // 3. Compute CGST, SGST or IGST per line from tax profile & rate table
      let subtotal = 0;
      let totalTax = 0;
      for (const line of lines) {
        let rateBp = Number(line.tax_rate_bp ?? 0);
        if (rateBp === 0 && line.hsn_sac) {
          const { rows: rateRows } = await client.query(
            `SELECT rate_bp FROM tax_rates
             WHERE hsn_sac = $1 AND deleted_at IS NULL
             ORDER BY org_id NULLS LAST, valid_from DESC
             LIMIT 1`,
            [line.hsn_sac]
          );
          if (rateRows.length > 0) rateBp = Number(rateRows[0].rate_bp);
        }

        const tax = computeLineTax(
          {
            qty: Number(line.qty),
            ratePaise: Number(line.rate_paise),
            discountPaise: Number(line.discount_paise),
            taxRateBp: rateBp,
          },
          {
            taxRegistered: Boolean(org.tax_registered),
            orgStateCode: org.state_code,
            placeOfSupply: doc.place_of_supply,
          }
        );

        subtotal += tax.taxablePaise;
        totalTax += tax.totalTaxPaise;

        await client.query(
          `UPDATE sales_lines
           SET tax_rate_bp = $2, cgst_paise = $3, sgst_paise = $4, igst_paise = $5, updated_at = now()
           WHERE id = $1`,
          [line.id, rateBp, tax.cgstPaise, tax.sgstPaise, tax.igstPaise]
        );
      }

      // 4. Lock document and write activity log
      const { rows: updatedRows } = await client.query(
        `UPDATE sales_documents
         SET number = $2,
             issue_date = COALESCE(issue_date, current_date),
             subtotal_paise = $3,
             tax_paise = $4,
             total_paise = $5,
             status = 'Unpaid',
             locked_at = now(),
             updated_at = now()
         WHERE id = $1
         RETURNING *`,
        [doc.id, number, subtotal, totalTax, subtotal + totalTax]
      );

      await logActivity(client, req.auth!, {
        entityType: "sales_document",
        entityId: doc.id,
        action: `Issued ${doc.doc_type} ${number}`,
        ip: req.ip,
      });

      return updatedRows[0];
    });

    await enqueueJob(JOB_QUEUES.PDF_RENDER, {
      kind: "sales_document",
      org_id: req.auth!.orgId,
      entity_id: issued.id,
      requested_by: req.auth!.userId,
    });

    res.json({ data: issued });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/sales-documents/:id/payments
// Marking a tax invoice Paid sets artwork to Sold, adds provenance, closes enquiry Won (Section 3.5)
salesRouter.post("/:id/payments", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = recordPaymentSchema.parse(req.body);
    const result = await withTenant(req.auth!, async (client) => {
      const { rows: docRows } = await client.query(
        "SELECT * FROM sales_documents WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [req.params.id]
      );
      if (docRows.length === 0) throw Errors.notFound("Sales document not found");
      const doc = docRows[0];

      const { rows: paymentRows } = await client.query(
        `INSERT INTO payments (org_id, document_id, paid_on, amount_paise, mode, reference, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          req.auth!.orgId,
          doc.id,
          parsed.paid_on,
          parsed.amount_paise,
          parsed.mode,
          parsed.reference ?? null,
          req.auth!.userId,
        ]
      );

      const { rows: sumRows } = await client.query(
        "SELECT COALESCE(SUM(amount_paise), 0)::bigint AS paid FROM payments WHERE document_id = $1 AND deleted_at IS NULL",
        [doc.id]
      );
      const totalPaid = Number(sumRows[0].paid);
      const newStatus = totalPaid >= Number(doc.total_paise) ? "Paid" : "Part-paid";

      await client.query(
        "UPDATE sales_documents SET status = $2, updated_at = now() WHERE id = $1",
        [doc.id, newStatus]
      );

      if (newStatus === "Paid" && doc.doc_type === "tax_invoice") {
        const { rows: artLines } = await client.query(
          "SELECT artwork_id FROM sales_lines WHERE document_id = $1 AND artwork_id IS NOT NULL",
          [doc.id]
        );
        for (const al of artLines) {
          await client.query(
            "UPDATE artworks SET status = 'Sold', updated_at = now() WHERE id = $1",
            [al.artwork_id]
          );
          await client.query(
            `INSERT INTO provenance_entries (org_id, artwork_id, event_type, holder_contact_id, date_from, date_precision, description, created_by)
             VALUES ($1, $2, 'sold', $3, $4, 'day', $5, $6)`,
            [
              req.auth!.orgId,
              al.artwork_id,
              doc.buyer_contact_id,
              parsed.paid_on,
              `Acquired via Tax Invoice ${doc.number}`,
              req.auth!.userId,
            ]
          );
        }
        if (doc.enquiry_id) {
          await client.query(
            "UPDATE enquiries SET stage = 'Won', updated_at = now() WHERE id = $1",
            [doc.enquiry_id]
          );
        }
      }

      await logActivity(client, req.auth!, {
        entityType: "payment",
        entityId: paymentRows[0].id,
        action: `Recorded payment of ${parsed.amount_paise} paise on ${doc.number ?? doc.id} (${newStatus})`,
        ip: req.ip,
      });

      return { payment: paymentRows[0], document_status: newStatus };
    });

    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/sales-documents/:id/convert (Quotation/Proforma -> Tax Invoice)
salesRouter.post("/:id/convert", requirePermission("issue_docs"), async (req, res, next) => {
  try {
    const converted = await withTenant(req.auth!, async (client) => {
      const { rows: srcRows } = await client.query(
        "SELECT * FROM sales_documents WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      if (srcRows.length === 0) throw Errors.notFound("Source document not found");
      const src = srcRows[0];
      if (!["quotation", "proforma"].includes(src.doc_type)) {
        throw Errors.badRequest("Only quotations or proformas can convert to a tax invoice");
      }

      const fy = getFinancialYear();
      const { rows: newDocRows } = await client.query(
        `INSERT INTO sales_documents (
          org_id, doc_type, fy, buyer_contact_id, buyer_gstin, place_of_supply,
          status, converted_from_id, enquiry_id, created_by
        ) VALUES ($1, 'tax_invoice', $2, $3, $4, $5, 'Draft', $6, $7, $8)
        RETURNING *`,
        [
          req.auth!.orgId,
          fy,
          src.buyer_contact_id,
          src.buyer_gstin,
          src.place_of_supply,
          src.id,
          src.enquiry_id,
          req.auth!.userId,
        ]
      );

      await client.query(
        `INSERT INTO sales_lines (org_id, document_id, artwork_id, description, hsn_sac, qty, rate_paise, discount_paise, tax_rate_bp, created_by)
         SELECT org_id, $1, artwork_id, description, hsn_sac, qty, rate_paise, discount_paise, tax_rate_bp, $2
         FROM sales_lines WHERE document_id = $3 AND deleted_at IS NULL`,
        [newDocRows[0].id, req.auth!.userId, src.id]
      );

      return newDocRows[0];
    });
    res.status(201).json({ data: converted });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/sales-documents/:id/credit-note
salesRouter.post("/:id/credit-note", requirePermission("issue_docs"), async (req, res, next) => {
  try {
    const cn = await withTenant(req.auth!, async (client) => {
      const { rows: srcRows } = await client.query(
        "SELECT * FROM sales_documents WHERE id = $1 AND doc_type = 'tax_invoice' AND locked_at IS NOT NULL",
        [req.params.id]
      );
      if (srcRows.length === 0) throw Errors.notFound("Issued tax invoice not found");
      const src = srcRows[0];
      const fy = getFinancialYear();

      const { rows } = await client.query(
        `INSERT INTO sales_documents (
          org_id, doc_type, fy, buyer_contact_id, buyer_gstin, place_of_supply,
          status, credits_invoice_id, created_by
        ) VALUES ($1, 'credit_note', $2, $3, $4, $5, 'Draft', $6, $7)
        RETURNING *`,
        [
          req.auth!.orgId,
          fy,
          src.buyer_contact_id,
          src.buyer_gstin,
          src.place_of_supply,
          src.id,
          req.auth!.userId,
        ]
      );

      await client.query(
        `INSERT INTO sales_lines (org_id, document_id, artwork_id, description, hsn_sac, qty, rate_paise, discount_paise, tax_rate_bp, created_by)
         SELECT org_id, $1, artwork_id, description, hsn_sac, qty, rate_paise, discount_paise, tax_rate_bp, $2
         FROM sales_lines WHERE document_id = $3 AND deleted_at IS NULL`,
        [rows[0].id, req.auth!.userId, src.id]
      );

      return rows[0];
    });
    res.status(201).json({ data: cn });
  } catch (err) {
    next(err);
  }
});

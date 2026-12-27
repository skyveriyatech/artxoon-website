import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { randomToken } from "../lib/id.js";
import { getFinancialYear, formatDocumentNumber } from "../lib/tax.js";
import { issueCertificateSchema, revokeCertificateSchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";
import { enqueueJob, JOB_QUEUES } from "../lib/jobs.js";

export const certificatesRouter = Router();
certificatesRouter.use(requireAuth);

// POST /api/v1/artworks/:id/certificates
certificatesRouter.post(
  "/artworks/:id/certificates",
  requirePermission("issue_docs"),
  async (req, res, next) => {
    try {
      const parsed = issueCertificateSchema.parse(req.body);
      const cert = await withTenant(req.auth!, async (client) => {
        const fy = getFinancialYear();
        const { rows: seqRows } = await client.query(
          `INSERT INTO number_sequences (org_id, doc_type, fy, next_value)
           VALUES ($1, 'coa', $2, 2)
           ON CONFLICT (org_id, doc_type, fy)
           DO UPDATE SET next_value = number_sequences.next_value + 1
           RETURNING next_value - 1 AS seq`,
          [req.auth!.orgId, fy]
        );
        const certNo = formatDocumentNumber("COA", fy, Number(seqRows[0].seq));
        const verifyToken = randomToken("vrf", 24);

        const { rows } = await client.query(
          `INSERT INTO certificates (
            org_id, artwork_id, cert_no, template_id, signatory_name, verify_token, status, created_by
          ) VALUES ($1, $2, $3, $4, $5, $6, 'valid', $7)
          RETURNING *`,
          [
            req.auth!.orgId,
            req.params.id,
            certNo,
            parsed.template_id ?? null,
            parsed.signatory_name,
            verifyToken,
            req.auth!.userId,
          ]
        );

        await logActivity(client, req.auth!, {
          entityType: "certificate",
          entityId: rows[0].id,
          action: `Issued COA ${certNo} for artwork ${req.params.id}`,
          ip: req.ip,
        });

        return rows[0];
      });

      await enqueueJob(JOB_QUEUES.PDF_RENDER, {
        kind: "coa",
        org_id: req.auth!.orgId,
        entity_id: cert.id,
        requested_by: req.auth!.userId,
      });

      res.status(201).json({ data: cert });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/v1/certificates/:id/revoke
certificatesRouter.post(
  "/certificates/:id/revoke",
  requirePermission("issue_docs"),
  async (req, res, next) => {
    try {
      const parsed = revokeCertificateSchema.parse(req.body);
      const cert = await withTenant(req.auth!, async (client) => {
        const { rows } = await client.query(
          `UPDATE certificates
           SET status = 'revoked', revoked_reason = $2, updated_at = now()
           WHERE id = $1 AND deleted_at IS NULL
           RETURNING *`,
          [req.params.id, parsed.reason]
        );
        if (rows.length === 0) throw Errors.notFound("Certificate not found");
        await logActivity(client, req.auth!, {
          entityType: "certificate",
          entityId: String(req.params.id),
          action: `Revoked COA ${rows[0].cert_no}: ${parsed.reason}`,
          ip: req.ip,
        });
        return rows[0];
      });
      res.json({ data: cert });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/v1/certificates/:id/pdf
certificatesRouter.get("/certificates/:id/pdf", async (req, res, next) => {
  try {
    const cert = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT id, cert_no, pdf_file_id, status FROM certificates WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!cert) throw Errors.notFound("Certificate not found");
    res.json({
      data: {
        cert_id: cert.id,
        cert_no: cert.cert_no,
        pdf_file_id: cert.pdf_file_id,
        status: cert.pdf_file_id ? "ready" : "rendering",
      },
    });
  } catch (err) {
    next(err);
  }
});

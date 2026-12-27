import PgBoss from "pg-boss";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { uuidv7 } from "../lib/id.js";
import { parseCSV } from "../lib/csv.js";
import { sendTransactionalEmail } from "../lib/email.js";
import {
  getObjectText,
  putObjectBuffer,
  verifyUploadedObject,
} from "../lib/storage.js";
import {
  JOB_QUEUES,
  type ExportFullPayload,
  type ImageThumbnailPayload,
  type ImportProcessPayload,
  type PdfRenderPayload,
} from "../lib/jobs.js";
import { renderCoaHtml, renderInvoiceHtml } from "../templates/index.js";

export { JOB_QUEUES };

async function withWorkerTenant<T>(
  orgId: string,
  fn: (client: import("pg").PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.org_id', $1, true)", [orgId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function handlePdfRender(data: PdfRenderPayload): Promise<void> {
  await withWorkerTenant(data.org_id, async (client) => {
    const fileId = uuidv7();

    if (data.kind === "coa") {
      const { rows } = await client.query(
        `SELECT c.id, c.cert_no, c.signatory_name, c.issued_at, c.verify_token,
                a.title, a.year, a.medium, a.height, a.width, a.depth, a.unit,
                ct.display_name AS artist_name,
                o.name AS org_name
         FROM certificates c
         JOIN artworks a ON a.id = c.artwork_id
         LEFT JOIN contacts ct ON ct.id = a.artist_contact_id
         JOIN organisations o ON o.id = c.org_id
         WHERE c.id = $1 AND c.deleted_at IS NULL`,
        [data.entity_id]
      );
      if (rows.length === 0) return;
      const cert = rows[0];
      const dims = [cert.height, cert.width, cert.depth]
        .filter((v) => v !== null && v !== undefined)
        .join(" × ");

      const html = renderCoaHtml({
        orgName: String(cert.org_name ?? ""),
        certNo: String(cert.cert_no ?? ""),
        title: String(cert.title ?? ""),
        artistName: String(cert.artist_name ?? "Unknown"),
        year: String(cert.year ?? ""),
        medium: String(cert.medium ?? ""),
        dimensions: dims ? `${dims} ${cert.unit ?? "cm"}` : "—",
        signatoryName: String(cert.signatory_name ?? ""),
        issuedAt: String(cert.issued_at ?? new Date().toISOString()),
        verifyUrl: `${env.APP_BASE_URL.replace(/\/+$/, "")}/p/verify/${cert.verify_token}`,
      });

      const fileName = `COA-${String(cert.cert_no).replace(/[^a-zA-Z0-9._-]/g, "_")}.html`;
      const storageKey = `${data.org_id}/documents/${fileId}/${fileName}`;
      const sizeBytes = await putObjectBuffer(storageKey, html, "text/html; charset=utf-8");

      await client.query(
        `INSERT INTO files (id, org_id, storage_key, file_name, mime, size_bytes, uploaded_by, scan_status, created_by)
         VALUES ($1, $2, $3, $4, 'text/html', $5, $6, 'clean', $6)`,
        [fileId, data.org_id, storageKey, fileName, sizeBytes, data.requested_by ?? null]
      );
      await client.query(
        `UPDATE certificates SET pdf_file_id = $2, updated_at = now() WHERE id = $1`,
        [cert.id, fileId]
      );
      console.log(`[worker] rendered printable COA HTML cert=${cert.cert_no} key=${storageKey}`);
      return;
    }

    const { rows } = await client.query(
      `SELECT d.*, o.name AS org_name, o.gstin AS org_gstin,
              c.display_name AS buyer_name
       FROM sales_documents d
       JOIN organisations o ON o.id = d.org_id
       LEFT JOIN contacts c ON c.id = d.buyer_contact_id
       WHERE d.id = $1 AND d.deleted_at IS NULL`,
      [data.entity_id]
    );
    if (rows.length === 0) return;
    const doc = rows[0];
    const { rows: lines } = await client.query(
      `SELECT description, hsn_sac, qty, rate_paise, cgst_paise, sgst_paise, igst_paise
       FROM sales_lines
       WHERE document_id = $1 AND deleted_at IS NULL
       ORDER BY created_at ASC`,
      [doc.id]
    );

    const html = renderInvoiceHtml({
      orgName: String(doc.org_name ?? ""),
      orgGstin: String(doc.org_gstin ?? "Unregistered"),
      number: String(doc.number ?? "DRAFT"),
      issueDate: String(doc.issue_date ?? new Date().toISOString()),
      buyerName: String(doc.buyer_name ?? "Buyer"),
      buyerGstin: doc.buyer_gstin ? String(doc.buyer_gstin) : undefined,
      placeOfSupply: String(doc.place_of_supply ?? ""),
      subtotalPaise: Number(doc.subtotal_paise ?? 0),
      taxPaise: Number(doc.tax_paise ?? 0),
      totalPaise: Number(doc.total_paise ?? 0),
      lines: lines.map((l) => ({
        description: String(l.description ?? ""),
        hsnSac: String(l.hsn_sac ?? ""),
        qty: Number(l.qty ?? 1),
        ratePaise: Number(l.rate_paise ?? 0),
        cgstPaise: Number(l.cgst_paise ?? 0),
        sgstPaise: Number(l.sgst_paise ?? 0),
        igstPaise: Number(l.igst_paise ?? 0),
      })),
    });

    const fileName = `${String(doc.number ?? doc.id).replace(/[^a-zA-Z0-9._-]/g, "_")}.html`;
    const storageKey = `${data.org_id}/documents/${fileId}/${fileName}`;
    const sizeBytes = await putObjectBuffer(storageKey, html, "text/html; charset=utf-8");

    await client.query(
      `INSERT INTO files (id, org_id, storage_key, file_name, mime, size_bytes, uploaded_by, scan_status, created_by)
       VALUES ($1, $2, $3, $4, 'text/html', $5, $6, 'clean', $6)`,
      [fileId, data.org_id, storageKey, fileName, sizeBytes, data.requested_by ?? null]
    );
    await client.query(
      `UPDATE sales_documents SET pdf_file_id = $2, updated_at = now() WHERE id = $1`,
      [doc.id, fileId]
    );
    console.log(`[worker] rendered printable invoice HTML doc=${doc.number ?? doc.id} key=${storageKey}`);
  });
}

async function handleImageThumbnail(data: ImageThumbnailPayload): Promise<void> {
  await withWorkerTenant(data.org_id, async (client) => {
    const { rows } = await client.query(
      `SELECT id, storage_key, mime FROM files WHERE id = $1 AND deleted_at IS NULL`,
      [data.file_id]
    );
    if (rows.length === 0) return;
    const head = await verifyUploadedObject(String(rows[0].storage_key));
    if (!head.exists) {
      console.warn(`[worker] image.thumbnail skipped — missing object ${rows[0].storage_key}`);
      return;
    }
    await client.query(
      `UPDATE files SET size_bytes = COALESCE($2, size_bytes), updated_at = now() WHERE id = $1`,
      [data.file_id, head.contentLength]
    );
    console.log(
      `[worker] image verified file=${data.file_id} (${head.contentLength ?? "?"} bytes); resizing deferred (sharp not installed)`
    );
  });
}

async function handleImportProcess(data: ImportProcessPayload): Promise<void> {
  await withWorkerTenant(data.org_id, async (client) => {
    const { rows: impRows } = await client.query(
      `SELECT i.*, f.storage_key
       FROM imports i
       LEFT JOIN files f ON f.id = i.file_id AND f.deleted_at IS NULL
       WHERE i.id = $1 AND i.deleted_at IS NULL`,
      [data.import_id]
    );
    if (impRows.length === 0) return;
    const job = impRows[0];
    if (!job.storage_key) {
      await client.query(
        `UPDATE imports SET status = 'failed', errors = $2::jsonb, updated_at = now() WHERE id = $1`,
        [job.id, JSON.stringify([{ row: 0, field: "file_id", message: "No uploaded file found" }])]
      );
      return;
    }

    const csvText = await getObjectText(String(job.storage_key));
    const { headers, rows } = parseCSV(csvText);
    const headerIndex = new Map<string, number>();
    headers.forEach((h, idx) => headerIndex.set(h.toLowerCase(), idx));
    const mapping = (job.mapping ?? {}) as Record<string, string>;
    const getMapped = (record: string[], targetField: string): string => {
      const sourceCol = mapping[targetField] ?? targetField;
      const idx = headerIndex.get(sourceCol.toLowerCase());
      return idx === undefined ? "" : (record[idx] ?? "").trim();
    };

    const errors: Array<{ row: number; field: string; message: string }> = [];
    let rowsOk = 0;

    for (let i = 0; i < rows.length; i++) {
      const record = rows[i];
      const rowNum = i + 2;
      try {
        if (job.kind === "artworks") {
          const title = getMapped(record, "title");
          if (!title) {
            errors.push({ row: rowNum, field: "title", message: "Title is required" });
            continue;
          }
          const year = getMapped(record, "year") || null;
          const medium = getMapped(record, "medium") || null;
          const priceRaw = getMapped(record, "price_paise") || getMapped(record, "price");
          const pricePaise = priceRaw ? Math.round(Number(priceRaw.replace(/,/g, ""))) : null;
          await client.query(
            `INSERT INTO artworks (org_id, title, year, medium, price_paise, status, created_by)
             VALUES ($1, $2, $3, $4, $5, 'In studio', $6)`,
            [data.org_id, title, year, medium, Number.isFinite(pricePaise) ? pricePaise : null, data.requested_by ?? null]
          );
          rowsOk++;
        } else {
          const displayName = getMapped(record, "display_name") || getMapped(record, "name");
          if (!displayName) {
            errors.push({ row: rowNum, field: "display_name", message: "Contact name is required" });
            continue;
          }
          const email = getMapped(record, "email").toLowerCase();
          const phone = getMapped(record, "phone");
          await client.query(
            `INSERT INTO contacts (org_id, kind, display_name, emails, phones, source, created_by)
             VALUES ($1, 'person', $2, $3::jsonb, $4::jsonb, 'import', $5)`,
            [
              data.org_id,
              displayName,
              JSON.stringify(email ? [email] : []),
              JSON.stringify(phone ? [phone] : []),
              data.requested_by ?? null,
            ]
          );
          rowsOk++;
        }
      } catch (err) {
        errors.push({
          row: rowNum,
          field: "row",
          message: err instanceof Error ? err.message : "Insert failed",
        });
      }
    }

    const status = rowsOk > 0 ? "completed" : "failed";
    await client.query(
      `UPDATE imports
       SET status = $2,
           rows_total = $3,
           rows_ok = $4,
           errors = $5::jsonb,
           updated_at = now()
       WHERE id = $1`,
      [job.id, status, rows.length, rowsOk, JSON.stringify(errors.slice(0, 200))]
    );
    console.log(`[worker] import.process id=${job.id} status=${status} ok=${rowsOk}/${rows.length}`);
  });
}

async function handleRemindersDigest(): Promise<void> {
  // Query due reminders grouped by assignee staff user (never sends to client contacts)
  const { rows: orgs } = await pool.query(
    `SELECT id, name FROM organisations WHERE deleted_at IS NULL`
  );

  for (const org of orgs) {
    await withWorkerTenant(String(org.id), async (client) => {
      const { rows } = await client.query(
        `SELECT r.kind, r.entity_type, r.due_at, u.email, u.name
         FROM reminders r
         JOIN users u ON u.id = r.assignee_user_id
         WHERE r.done_at IS NULL
           AND r.deleted_at IS NULL
           AND r.due_at <= now() + interval '1 day'
         ORDER BY u.email, r.due_at ASC`
      );
      if (rows.length === 0) return;

      const byUser = new Map<string, Array<{ kind: string; entity_type: string; due_at: string }>>();
      for (const row of rows) {
        const email = String(row.email);
        const list = byUser.get(email) ?? [];
        list.push({
          kind: String(row.kind),
          entity_type: String(row.entity_type),
          due_at: new Date(row.due_at).toISOString(),
        });
        byUser.set(email, list);
      }

      for (const [email, items] of byUser.entries()) {
        const li = items
          .map((i) => `<li><strong>${i.kind}</strong> (${i.entity_type}) — due ${i.due_at.slice(0, 10)}</li>`)
          .join("");
        await sendTransactionalEmail({
          to: email,
          subject: `ArtXoon daily reminder digest — ${org.name} (${items.length} due)`,
          html: `<p>You have ${items.length} upcoming/overdue reminder(s) in ${org.name}:</p><ul>${li}</ul>`,
        });
      }
    });
  }
}

async function handleExportFull(data: ExportFullPayload): Promise<void> {
  await withWorkerTenant(data.org_id, async (client) => {
    const [org, artworks, contacts, enquiries, agreements, events, salesDocs, certificates] =
      await Promise.all([
        client.query("SELECT id, name, gstin, state_code, tax_registered, fy_start_month, settings FROM organisations WHERE id = $1", [data.org_id]),
        client.query("SELECT * FROM artworks WHERE deleted_at IS NULL"),
        client.query("SELECT * FROM contacts WHERE deleted_at IS NULL"),
        client.query("SELECT * FROM enquiries WHERE deleted_at IS NULL"),
        client.query("SELECT * FROM agreements WHERE deleted_at IS NULL"),
        client.query("SELECT * FROM events WHERE deleted_at IS NULL"),
        client.query("SELECT * FROM sales_documents WHERE deleted_at IS NULL"),
        client.query("SELECT * FROM certificates WHERE deleted_at IS NULL"),
      ]);

    const snapshot = {
      exported_at: new Date().toISOString(),
      organisation: org.rows[0] ?? null,
      artworks: artworks.rows,
      contacts: contacts.rows,
      enquiries: enquiries.rows,
      agreements: agreements.rows,
      events: events.rows,
      sales_documents: salesDocs.rows,
      certificates: certificates.rows,
    };

    const fileId = uuidv7();
    const fileName = `artxoon-export-${new Date().toISOString().slice(0, 10)}.json`;
    const storageKey = `${data.org_id}/exports/${fileId}/${fileName}`;
    const sizeBytes = await putObjectBuffer(
      storageKey,
      JSON.stringify(snapshot, null, 2),
      "application/json"
    );

    await client.query(
      `INSERT INTO files (id, org_id, storage_key, file_name, mime, size_bytes, uploaded_by, scan_status, created_by)
       VALUES ($1, $2, $3, $4, 'application/json', $5, $6, 'clean', $6)`,
      [fileId, data.org_id, storageKey, fileName, sizeBytes, data.requested_by ?? null]
    );
    await client.query(
      `INSERT INTO activity_log (org_id, actor_user_id, actor_kind, entity_type, entity_id, action)
       VALUES ($1, $2, 'system', 'organisation', $1, $3)`,
      [data.org_id, data.requested_by ?? null, `Completed full organisation export (${fileName})`]
    );
    console.log(`[worker] export.full completed org=${data.org_id} key=${storageKey} (${sizeBytes} bytes)`);
  });
}

async function startWorker() {
  const boss = new PgBoss(env.DATABASE_URL);
  boss.on("error", (err) => console.error("[pg-boss error]", err));

  await boss.start();
  console.log("[worker] pg-boss started");

  for (const queue of Object.values(JOB_QUEUES)) {
    await boss.createQueue(queue);
  }

  await boss.work<PdfRenderPayload>(JOB_QUEUES.PDF_RENDER, async (jobs) => {
    for (const job of jobs) {
      await handlePdfRender(job.data);
    }
  });

  await boss.work<ImageThumbnailPayload>(JOB_QUEUES.IMAGE_THUMBNAIL, async (jobs) => {
    for (const job of jobs) {
      await handleImageThumbnail(job.data);
    }
  });

  await boss.work<ImportProcessPayload>(JOB_QUEUES.IMPORT_PROCESS, async (jobs) => {
    for (const job of jobs) {
      await handleImportProcess(job.data);
    }
  });

  await boss.work(JOB_QUEUES.REMINDERS_DIGEST, async () => {
    await handleRemindersDigest();
  });

  await boss.work<ExportFullPayload>(JOB_QUEUES.EXPORT_FULL, async (jobs) => {
    for (const job of jobs) {
      await handleExportFull(job.data);
    }
  });

  // Schedule daily reminder digest at 08:30 IST (03:00 UTC)
  await boss.schedule(JOB_QUEUES.REMINDERS_DIGEST, "0 3 * * *");
}

startWorker().catch((err) => {
  console.error("[worker] fatal error:", err);
  process.exit(1);
});

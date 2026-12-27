import { Router } from "express";
import { z } from "zod";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { parseCSV } from "../lib/csv.js";
import { getObjectText } from "../lib/storage.js";
import { enqueueJob, JOB_QUEUES } from "../lib/jobs.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

export const importsRouter = Router();
importsRouter.use(requireAuth);

// POST /api/v1/imports
importsRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const schema = z.object({
      kind: z.enum(["artworks", "contacts"]),
      file_id: z.string().uuid(),
    });
    const parsed = schema.parse(req.body);
    const row = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO imports (org_id, kind, file_id, status, created_by)
         VALUES ($1, $2, $3, 'uploaded', $4)
         RETURNING *`,
        [req.auth!.orgId, parsed.kind, parsed.file_id, req.auth!.userId]
      );
      return rows[0];
    });
    res.status(201).json({ data: row });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/imports/:id/mapping
importsRouter.post("/:id/mapping", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const mapping = req.body?.mapping ?? {};
    const row = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE imports SET mapping = $2, status = 'mapped', updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
        [req.params.id, JSON.stringify(mapping)]
      );
      return rows[0] ?? null;
    });
    if (!row) throw Errors.notFound("Import job not found");
    res.json({ data: row });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/imports/:id/dry-run
importsRouter.post("/:id/dry-run", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const job = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `SELECT i.*, f.storage_key, f.file_name, f.mime
         FROM imports i
         LEFT JOIN files f ON f.id = i.file_id AND f.deleted_at IS NULL
         WHERE i.id = $1 AND i.deleted_at IS NULL`,
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!job) throw Errors.notFound("Import job not found");
    if (!job.storage_key) throw Errors.badRequest("Import job has no uploaded file");

    const fileName = String(job.file_name ?? "").toLowerCase();
    const mime = String(job.mime ?? "").toLowerCase();
    const isCsv = fileName.endsWith(".csv") || mime.includes("csv") || mime === "text/plain";
    if (!isCsv) {
      throw Errors.badRequest("Only CSV dry-run validation is currently supported");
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

    const validationErrors: Array<{ row: number; field: string; message: string }> = [];
    let rowsOk = 0;

    rows.forEach((record, i) => {
      const rowNum = i + 2; // 1-indexed including header
      const before = validationErrors.length;

      if (job.kind === "artworks") {
        const title = getMapped(record, "title");
        if (!title) {
          validationErrors.push({ row: rowNum, field: "title", message: "Title is required" });
        }
        const priceRaw = getMapped(record, "price_paise") || getMapped(record, "price");
        if (priceRaw && Number.isNaN(Number(priceRaw.replace(/,/g, "")))) {
          validationErrors.push({ row: rowNum, field: "price", message: `Invalid numeric price: "${priceRaw}"` });
        }
      } else {
        const name = getMapped(record, "display_name") || getMapped(record, "name");
        if (!name) {
          validationErrors.push({ row: rowNum, field: "display_name", message: "Contact name is required" });
        }
        const email = getMapped(record, "email");
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          validationErrors.push({ row: rowNum, field: "email", message: `Invalid email: "${email}"` });
        }
      }

      if (validationErrors.length === before) rowsOk++;
    });

    const nextStatus = rows.length > 0 && rowsOk > 0 ? "dry_run_ok" : "failed";
    const cappedErrors = validationErrors.slice(0, 200);

    const updated = await withTenant(req.auth!, async (client) => {
      const { rows: out } = await client.query(
        `UPDATE imports
         SET status = $2,
             rows_total = $3,
             rows_ok = $4,
             errors = $5::jsonb,
             updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING *`,
        [req.params.id, nextStatus, rows.length, rowsOk, JSON.stringify(cappedErrors)]
      );
      return out[0];
    });

    res.json({
      data: {
        ...updated,
        headers,
        error_count: validationErrors.length,
        errors_truncated: validationErrors.length > cappedErrors.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/imports/:id/run
importsRouter.post("/:id/run", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const row = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE imports SET status = 'running', updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!row) throw Errors.notFound("Import job not found");
    await enqueueJob(JOB_QUEUES.IMPORT_PROCESS, {
      org_id: req.auth!.orgId,
      import_id: row.id,
      requested_by: req.auth!.userId,
    });
    res.status(202).json({ data: row });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/imports/:id
importsRouter.get("/:id", async (req, res, next) => {
  try {
    const row = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM imports WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!row) throw Errors.notFound("Import job not found");
    res.json({ data: row });
  } catch (err) {
    next(err);
  }
});

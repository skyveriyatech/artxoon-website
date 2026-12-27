import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { uuidv7 } from "../lib/id.js";
import {
  createPresignedUploadUrl,
  createPresignedDownloadUrl,
  verifyUploadedObject,
  MAX_UPLOAD_BYTES,
} from "../lib/storage.js";
import { presignFileSchema, createDocumentSchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { enqueueJob, JOB_QUEUES } from "../lib/jobs.js";

export const filesRouter = Router();
filesRouter.use(requireAuth);

// POST /api/v1/files/presign (max 50 MB, Section 5.1)
filesRouter.post("/presign", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = presignFileSchema.parse(req.body);
    const fileId = uuidv7();
    const safeName = parsed.file_name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storageKey = `${req.auth!.orgId}/${fileId}/${safeName}`;

    const file = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO files (id, org_id, storage_key, file_name, mime, size_bytes, uploaded_by, scan_status, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $7)
         RETURNING *`,
        [fileId, req.auth!.orgId, storageKey, parsed.file_name, parsed.mime, parsed.size_bytes, req.auth!.userId]
      );
      return rows[0];
    });

    const uploadUrl = await createPresignedUploadUrl(storageKey, parsed.mime, parsed.size_bytes);
    res.status(201).json({ data: { file, upload_url: uploadUrl } });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/files/:id/complete
filesRouter.post("/:id/complete", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const existing = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `SELECT id, storage_key, size_bytes FROM files WHERE id = $1 AND deleted_at IS NULL`,
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!existing) throw Errors.notFound("File not found");

    const head = await verifyUploadedObject(existing.storage_key);
    if (!head.exists) {
      throw Errors.badRequest("Uploaded file not found in storage");
    }
    if (head.contentLength !== null && head.contentLength > MAX_UPLOAD_BYTES) {
      throw Errors.badRequest("Uploaded file exceeds maximum allowed size (50 MB)");
    }

    const file = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE files
         SET size_bytes = COALESCE($2, size_bytes),
             updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING *`,
        [req.params.id, head.contentLength]
      );
      return rows[0] ?? null;
    });
    if (String(file.mime ?? "").startsWith("image/")) {
      await enqueueJob(JOB_QUEUES.IMAGE_THUMBNAIL, {
        org_id: req.auth!.orgId,
        file_id: file.id,
      });
    }
    res.json({
      data: {
        ...file,
        verified: true,
        scan_note: "Object verified in storage; malware scanning engine is not configured.",
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/files/:id/url (10 min signed download URL, Section 6.3)
filesRouter.get("/:id/url", async (req, res, next) => {
  try {
    const file = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT storage_key, file_name, mime FROM files WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!file) throw Errors.notFound("File not found");
    const url = await createPresignedDownloadUrl(file.storage_key);
    res.json({ data: { url, expires_in_seconds: 600, file_name: file.file_name, mime: file.mime } });
  } catch (err) {
    next(err);
  }
});

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

// GET /api/v1/documents
documentsRouter.get("/", async (req, res, next) => {
  try {
    const entityType = String(req.query.entity_type ?? "");
    const entityId = String(req.query.entity_id ?? "");
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT * FROM documents
         WHERE deleted_at IS NULL
           AND ($1 = '' OR entity_type = $1)
           AND ($2 = '' OR entity_id::text = $2)
         ORDER BY updated_at DESC`,
        [entityType, entityId]
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/documents (versioned, never overwritten)
documentsRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createDocumentSchema.parse(req.body);
    const doc = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO documents (org_id, entity_type, entity_id, doc_type, title, current_version, created_by)
         VALUES ($1, $2, $3, $4, $5, 1, $6)
         RETURNING *`,
        [
          req.auth!.orgId,
          parsed.entity_type,
          parsed.entity_id,
          parsed.doc_type,
          parsed.title,
          req.auth!.userId,
        ]
      );
      await client.query(
        `INSERT INTO document_versions (org_id, document_id, version, file_id, note, created_by)
         VALUES ($1, $2, 1, $3, $4, $5)`,
        [req.auth!.orgId, rows[0].id, parsed.file_id, parsed.note ?? null, req.auth!.userId]
      );
      return rows[0];
    });
    res.status(201).json({ data: doc });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/documents/:id/versions
documentsRouter.post("/:id/versions", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const fileId = String(req.body?.file_id ?? "");
    const note = req.body?.note ? String(req.body.note) : null;
    if (!fileId) throw Errors.badRequest("file_id is required");

    const version = await withTenant(req.auth!, async (client) => {
      const { rows: docRows } = await client.query(
        "SELECT current_version FROM documents WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [req.params.id]
      );
      if (docRows.length === 0) throw Errors.notFound("Document not found");
      const nextVersion = Number(docRows[0].current_version) + 1;

      await client.query(
        "UPDATE documents SET current_version = $2, updated_at = now() WHERE id = $1",
        [req.params.id, nextVersion]
      );
      const { rows } = await client.query(
        `INSERT INTO document_versions (org_id, document_id, version, file_id, note, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [req.auth!.orgId, req.params.id, nextVersion, fileId, note, req.auth!.userId]
      );
      return rows[0];
    });
    res.status(201).json({ data: version });
  } catch (err) {
    next(err);
  }
});

import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { computeCompleteness } from "../lib/completeness.js";
import { sanitizeArtworkForRole } from "../lib/permissions.js";
import { getFinancialYear, formatDocumentNumber } from "../lib/tax.js";
import {
  createArtworkSchema,
  updateArtworkSchema,
  artworkStatusChangeSchema,
  artworkMoveSchema,
  provenanceEntrySchema,
} from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";

export const artworksRouter = Router();
artworksRouter.use(requireAuth);

// GET /api/v1/artworks
artworksRouter.get("/", async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim();
    const status = String((req.query.filter as Record<string, string>)?.status ?? req.query.status ?? "").trim();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));

    const rows = await withTenant(req.auth!, async (client) => {
      const params: unknown[] = [];
      const where: string[] = ["a.deleted_at IS NULL"];

      if (q) {
        params.push(`%${q}%`);
        where.push(`(a.title ILIKE $${params.length} OR a.inventory_no ILIKE $${params.length})`);
      }
      if (status) {
        params.push(status);
        where.push(`a.status = $${params.length}`);
      }

      params.push(limit);
      const result = await client.query(
        `SELECT a.*, c.display_name AS artist_name, l.name AS location_name
         FROM artworks a
         LEFT JOIN contacts c ON c.id = a.artist_contact_id
         LEFT JOIN locations l ON l.id = a.location_id
         WHERE ${where.join(" AND ")}
         ORDER BY a.updated_at DESC
         LIMIT $${params.length}`,
        params
      );
      return result.rows.map((r) => sanitizeArtworkForRole(r, req.auth!.role));
    });

    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/artworks
artworksRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createArtworkSchema.parse(req.body);
    const artwork = await withTenant(req.auth!, async (client) => {
      let inventoryNo = parsed.inventory_no;
      if (!inventoryNo) {
        const fy = getFinancialYear();
        const { rows: seqRows } = await client.query(
          `INSERT INTO number_sequences (org_id, doc_type, fy, next_value)
           VALUES ($1, 'artwork', $2, 2)
           ON CONFLICT (org_id, doc_type, fy)
           DO UPDATE SET next_value = number_sequences.next_value + 1
           RETURNING next_value - 1 AS seq`,
          [req.auth!.orgId, fy]
        );
        inventoryNo = formatDocumentNumber("AX", fy, Number(seqRows[0].seq));
      }

      const completeness = computeCompleteness({
        ...parsed,
        image_count: 0,
        provenance_count: 0,
        document_count: 0,
      });

      const { rows } = await client.query(
        `INSERT INTO artworks (
          org_id, inventory_no, title, artist_contact_id, year, medium,
          height, width, depth, unit, edition_type, edition_no, edition_size,
          signature, description, price_paise, currency, cost_paise,
          location_id, tags, custom, completeness_pct, created_by
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18,
          $19, $20, $21, $22, $23
        ) RETURNING *`,
        [
          req.auth!.orgId,
          inventoryNo,
          parsed.title,
          parsed.artist_contact_id ?? null,
          parsed.year ?? null,
          parsed.medium ?? null,
          parsed.height ?? null,
          parsed.width ?? null,
          parsed.depth ?? null,
          parsed.unit,
          parsed.edition_type,
          parsed.edition_no ?? null,
          parsed.edition_size ?? null,
          parsed.signature ?? null,
          parsed.description ?? null,
          parsed.price_paise ?? null,
          parsed.currency,
          parsed.cost_paise ?? null,
          parsed.location_id ?? null,
          parsed.tags,
          JSON.stringify(parsed.custom),
          completeness,
          req.auth!.userId,
        ]
      );

      await logActivity(client, req.auth!, {
        entityType: "artwork",
        entityId: rows[0].id,
        action: `Created artwork ${inventoryNo} — ${parsed.title}`,
        ip: req.ip,
      });

      return rows[0];
    });

    res.status(201).json({ data: sanitizeArtworkForRole(artwork, req.auth!.role) });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/artworks/:id
artworksRouter.get("/:id", async (req, res, next) => {
  try {
    const artwork = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `SELECT a.*, c.display_name AS artist_name, l.name AS location_name
         FROM artworks a
         LEFT JOIN contacts c ON c.id = a.artist_contact_id
         LEFT JOIN locations l ON l.id = a.location_id
         WHERE a.id = $1 AND a.deleted_at IS NULL`,
        [req.params.id]
      );
      if (rows.length === 0) return null;
      const { rows: provenance } = await client.query(
        `SELECT * FROM provenance_entries WHERE artwork_id = $1 AND deleted_at IS NULL ORDER BY date_from ASC NULLS LAST, created_at ASC`,
        [req.params.id]
      );
      const { rows: images } = await client.query(
        `SELECT * FROM artwork_images WHERE artwork_id = $1 AND deleted_at IS NULL ORDER BY position ASC`,
        [req.params.id]
      );
      const { rows: statusEvents } = await client.query(
        `SELECT * FROM artwork_status_events WHERE artwork_id = $1 ORDER BY at DESC`,
        [req.params.id]
      );
      return {
        ...sanitizeArtworkForRole(rows[0], req.auth!.role),
        provenance,
        images,
        status_events: statusEvents,
      };
    });
    if (!artwork) throw Errors.notFound("Artwork not found");
    res.json({ data: artwork });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/artworks/:id (supports If-Match optimistic concurrency)
artworksRouter.patch("/:id", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = updateArtworkSchema.parse(req.body);
    const ifMatch = req.header("if-match");

    const updated = await withTenant(req.auth!, async (client) => {
      const { rows: existingRows } = await client.query(
        "SELECT * FROM artworks WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [req.params.id]
      );
      if (existingRows.length === 0) throw Errors.notFound("Artwork not found");
      const existing = existingRows[0];

      if (ifMatch && new Date(existing.updated_at).toISOString() !== ifMatch) {
        throw Errors.conflict("Stale artwork record; reload and retry.");
      }

      const merged = { ...existing, ...parsed };
      const { rows: counts } = await client.query(
        `SELECT
           (SELECT count(*)::int FROM artwork_images WHERE artwork_id = $1 AND deleted_at IS NULL) AS image_count,
           (SELECT count(*)::int FROM provenance_entries WHERE artwork_id = $1 AND deleted_at IS NULL) AS provenance_count,
           (SELECT count(*)::int FROM documents WHERE entity_type = 'artwork' AND entity_id = $1 AND deleted_at IS NULL) AS document_count`,
        [req.params.id]
      );
      const completeness = computeCompleteness({
        ...merged,
        ...counts[0],
      });

      const { rows } = await client.query(
        `UPDATE artworks
         SET title = $2,
             artist_contact_id = $3,
             year = $4,
             medium = $5,
             height = $6,
             width = $7,
             depth = $8,
             unit = $9,
             edition_type = $10,
             edition_no = $11,
             edition_size = $12,
             signature = $13,
             description = $14,
             price_paise = $15,
             cost_paise = $16,
             tags = $17,
             custom = $18,
             completeness_pct = $19,
             updated_at = now()
         WHERE id = $1
         RETURNING *`,
        [
          req.params.id,
          merged.title,
          merged.artist_contact_id ?? null,
          merged.year ?? null,
          merged.medium ?? null,
          merged.height ?? null,
          merged.width ?? null,
          merged.depth ?? null,
          merged.unit,
          merged.edition_type,
          merged.edition_no ?? null,
          merged.edition_size ?? null,
          merged.signature ?? null,
          merged.description ?? null,
          merged.price_paise ?? null,
          merged.cost_paise ?? null,
          merged.tags,
          JSON.stringify(merged.custom ?? {}),
          completeness,
        ]
      );

      await logActivity(client, req.auth!, {
        entityType: "artwork",
        entityId: String(req.params.id),
        action: `Updated artwork ${existing.inventory_no}`,
        diff: parsed,
        ip: req.ip,
      });

      return rows[0];
    });

    res.json({ data: sanitizeArtworkForRole(updated, req.auth!.role) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/artworks/:id (soft delete)
artworksRouter.delete("/:id", requirePermission("edit_records"), async (req, res, next) => {
  try {
    await withTenant(req.auth!, async (client) => {
      const { rowCount } = await client.query(
        "UPDATE artworks SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      if (!rowCount) throw Errors.notFound("Artwork not found");
      await logActivity(client, req.auth!, {
        entityType: "artwork",
        entityId: String(req.params.id),
        action: "Soft-deleted artwork",
        ip: req.ip,
      });
    });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/artworks/:id/status
artworksRouter.post("/:id/status", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = artworkStatusChangeSchema.parse(req.body);
    const updated = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT status FROM artworks WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [req.params.id]
      );
      if (rows.length === 0) throw Errors.notFound("Artwork not found");
      const fromStatus = rows[0].status;

      const { rows: updatedRows } = await client.query(
        "UPDATE artworks SET status = $2, updated_at = now() WHERE id = $1 RETURNING *",
        [req.params.id, parsed.status]
      );
      await client.query(
        `INSERT INTO artwork_status_events (org_id, artwork_id, from_status, to_status, note, by, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $6)`,
        [req.auth!.orgId, req.params.id, fromStatus, parsed.status, parsed.note ?? null, req.auth!.userId]
      );
      await logActivity(client, req.auth!, {
        entityType: "artwork",
        entityId: String(req.params.id),
        action: `Status changed: ${fromStatus} → ${parsed.status}`,
        diff: { from: fromStatus, to: parsed.status, note: parsed.note },
        ip: req.ip,
      });
      return updatedRows[0];
    });
    res.json({ data: sanitizeArtworkForRole(updated, req.auth!.role) });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/artworks/:id/move
artworksRouter.post("/:id/move", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = artworkMoveSchema.parse(req.body);
    const updated = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT location_id FROM artworks WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [req.params.id]
      );
      if (rows.length === 0) throw Errors.notFound("Artwork not found");
      const fromLoc = rows[0].location_id;

      const { rows: updatedRows } = await client.query(
        "UPDATE artworks SET location_id = $2, updated_at = now() WHERE id = $1 RETURNING *",
        [req.params.id, parsed.to_location_id]
      );
      await client.query(
        `INSERT INTO artwork_moves (org_id, artwork_id, from_location_id, to_location_id, note, by, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $6)`,
        [req.auth!.orgId, req.params.id, fromLoc, parsed.to_location_id, parsed.note ?? null, req.auth!.userId]
      );
      return updatedRows[0];
    });
    res.json({ data: sanitizeArtworkForRole(updated, req.auth!.role) });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/artworks/:id/provenance
artworksRouter.get("/:id/provenance", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT p.*, c.display_name AS holder_name
         FROM provenance_entries p
         LEFT JOIN contacts c ON c.id = p.holder_contact_id
         WHERE p.artwork_id = $1 AND p.deleted_at IS NULL
         ORDER BY p.date_from ASC NULLS LAST, p.created_at ASC`,
        [req.params.id]
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/artworks/:id/provenance (append-only; corrections set supersedes_id)
artworksRouter.post("/:id/provenance", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = provenanceEntrySchema.parse(req.body);
    const entry = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO provenance_entries (
          org_id, artwork_id, event_type, holder_contact_id, date_from, date_to,
          date_precision, description, supersedes_id, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          req.auth!.orgId,
          req.params.id,
          parsed.event_type,
          parsed.holder_contact_id ?? null,
          parsed.date_from ?? null,
          parsed.date_to ?? null,
          parsed.date_precision,
          parsed.description ?? null,
          parsed.supersedes_id ?? null,
          req.auth!.userId,
        ]
      );
      await logActivity(client, req.auth!, {
        entityType: "provenance_entry",
        entityId: rows[0].id,
        action: `Added provenance (${parsed.event_type}) to artwork ${req.params.id}`,
        ip: req.ip,
      });
      return rows[0];
    });
    res.status(201).json({ data: entry });
  } catch (err) {
    next(err);
  }
});

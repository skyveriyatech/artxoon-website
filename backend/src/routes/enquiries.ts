import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { createEnquirySchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";

export const enquiriesRouter = Router();
enquiriesRouter.use(requireAuth);

// GET /api/v1/enquiries
enquiriesRouter.get("/", async (req, res, next) => {
  try {
    const stage = String(req.query.stage ?? "");
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT e.*, c.display_name AS contact_name
         FROM enquiries e
         JOIN contacts c ON c.id = e.contact_id
         WHERE e.deleted_at IS NULL
           AND ($1 = '' OR e.stage = $1)
         ORDER BY e.next_follow_up_at ASC NULLS LAST, e.updated_at DESC`,
        [stage]
      );
      return result.rows;
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/enquiries
enquiriesRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createEnquirySchema.parse(req.body);
    const enquiry = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO enquiries (
          org_id, contact_id, source, stage, value_paise, owner_user_id,
          next_follow_up_at, lost_reason, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          req.auth!.orgId,
          parsed.contact_id,
          parsed.source,
          parsed.stage,
          parsed.value_paise ?? null,
          parsed.owner_user_id ?? req.auth!.userId,
          parsed.next_follow_up_at ?? null,
          parsed.lost_reason ?? null,
          req.auth!.userId,
        ]
      );
      for (const artworkId of parsed.artwork_ids) {
        await client.query(
          `INSERT INTO enquiry_artworks (org_id, enquiry_id, artwork_id)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [req.auth!.orgId, rows[0].id, artworkId]
        );
      }
      await logActivity(client, req.auth!, {
        entityType: "enquiry",
        entityId: rows[0].id,
        action: `Created enquiry (${parsed.source})`,
        ip: req.ip,
      });
      return rows[0];
    });
    res.status(201).json({ data: enquiry });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/enquiries/:id
enquiriesRouter.patch("/:id", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createEnquirySchema.partial().parse(req.body);
    const updated = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE enquiries
         SET stage = COALESCE($2, stage),
             value_paise = COALESCE($3, value_paise),
             next_follow_up_at = COALESCE($4, next_follow_up_at),
             lost_reason = COALESCE($5, lost_reason),
             updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING *`,
        [
          req.params.id,
          parsed.stage ?? null,
          parsed.value_paise ?? null,
          parsed.next_follow_up_at ?? null,
          parsed.lost_reason ?? null,
        ]
      );
      if (rows.length === 0) throw Errors.notFound("Enquiry not found");
      return rows[0];
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/enquiries/:id/notes
enquiriesRouter.post("/:id/notes", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const body = String(req.body?.body ?? "").trim();
    if (!body) throw Errors.badRequest("Note body is required");
    const note = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO notes (org_id, entity_type, entity_id, body, author_id, created_by)
         VALUES ($1, 'enquiry', $2, $3, $4, $4)
         RETURNING *`,
        [req.auth!.orgId, req.params.id, body, req.auth!.userId]
      );
      return rows[0];
    });
    res.status(201).json({ data: note });
  } catch (err) {
    next(err);
  }
});

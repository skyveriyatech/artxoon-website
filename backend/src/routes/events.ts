import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { createEventSchema, addGuestSchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

export const eventsRouter = Router();
eventsRouter.use(requireAuth);

// GET /api/v1/events
eventsRouter.get("/", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        "SELECT * FROM events WHERE deleted_at IS NULL ORDER BY starts_at DESC"
      );
      return result.rows;
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/events
eventsRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createEventSchema.parse(req.body);
    const event = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO events (org_id, name, type, starts_at, ends_at, venue, note, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          req.auth!.orgId,
          parsed.name,
          parsed.type,
          parsed.starts_at,
          parsed.ends_at ?? null,
          parsed.venue ?? null,
          parsed.note ?? null,
          req.auth!.userId,
        ]
      );
      for (const artworkId of parsed.artwork_ids) {
        await client.query(
          `INSERT INTO event_artworks (org_id, event_id, artwork_id)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [req.auth!.orgId, rows[0].id, artworkId]
        );
      }
      return rows[0];
    });
    res.status(201).json({ data: event });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/events/:id/guests
eventsRouter.get("/:id/guests", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT eg.*, c.display_name, c.emails, c.phones
         FROM event_guests eg
         JOIN contacts c ON c.id = eg.contact_id
         WHERE eg.event_id = $1 AND eg.deleted_at IS NULL
         ORDER BY c.display_name ASC`,
        [req.params.id]
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/events/:id/guests
eventsRouter.post("/:id/guests", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = addGuestSchema.parse(req.body);
    const guest = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO event_guests (org_id, event_id, contact_id, status, plus_ones, note, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (event_id, contact_id) DO UPDATE
           SET status = EXCLUDED.status,
               plus_ones = EXCLUDED.plus_ones,
               note = EXCLUDED.note,
               deleted_at = NULL,
               updated_at = now()
         RETURNING *`,
        [
          req.auth!.orgId,
          req.params.id,
          parsed.contact_id,
          parsed.status,
          parsed.plus_ones,
          parsed.note ?? null,
          req.auth!.userId,
        ]
      );
      return rows[0];
    });
    res.status(201).json({ data: guest });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/events/:id/guests/:gid/check-in (quick tablet/phone check-in)
eventsRouter.post(
  "/:id/guests/:gid/check-in",
  requirePermission("edit_records"),
  async (req, res, next) => {
    try {
      const guest = await withTenant(req.auth!, async (client) => {
        const { rows } = await client.query(
          `UPDATE event_guests
           SET status = 'Attended', checked_in_at = now(), updated_at = now()
           WHERE id = $1 AND event_id = $2 AND deleted_at IS NULL
           RETURNING *`,
          [req.params.gid, req.params.id]
        );
        return rows[0] ?? null;
      });
      if (!guest) throw Errors.notFound("Guest not found");
      res.json({ data: guest });
    } catch (err) {
      next(err);
    }
  }
);

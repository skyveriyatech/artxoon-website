import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { randomToken, sha256 } from "../lib/id.js";
import { createShareLinkSchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

export const shareLinksRouter = Router();
shareLinksRouter.use(requireAuth);

// GET /api/v1/share-links
shareLinksRouter.get("/", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT s.*,
                (SELECT count(*)::int FROM share_link_views v WHERE v.share_link_id = s.id) AS views_count
         FROM share_links s
         WHERE s.deleted_at IS NULL
         ORDER BY s.created_at DESC`
      );
      return result.rows.map((r) => {
        const copy = { ...r };
        delete copy.passcode_hash;
        return copy;
      });
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/share-links
shareLinksRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createShareLinkSchema.parse(req.body);
    const token = randomToken("sl", 24); // >= 192-bit unguessable token (Section 3.6)
    const passcodeHash = parsed.passcode ? sha256(parsed.passcode) : null;

    const link = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO share_links (
          org_id, token, title, message, show_prices, expires_at, passcode_hash, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id, org_id, token, title, message, show_prices, expires_at, revoked_at, created_at`,
        [
          req.auth!.orgId,
          token,
          parsed.title,
          parsed.message ?? null,
          parsed.show_prices,
          parsed.expires_at ?? null,
          passcodeHash,
          req.auth!.userId,
        ]
      );
      for (let i = 0; i < parsed.artwork_ids.length; i++) {
        await client.query(
          `INSERT INTO share_link_items (org_id, share_link_id, artwork_id, position)
           VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
          [req.auth!.orgId, rows[0].id, parsed.artwork_ids[i], i]
        );
      }
      return rows[0];
    });
    res.status(201).json({ data: link });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/share-links/:id/revoke
shareLinksRouter.post("/:id/revoke", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const link = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE share_links SET revoked_at = now(), updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id, token, title, revoked_at`,
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!link) throw Errors.notFound("Share link not found");
    res.json({ data: link });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/share-links/:id/views
shareLinksRouter.get("/:id/views", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT id, artwork_id, at, user_agent
         FROM share_link_views
         WHERE share_link_id = $1
         ORDER BY at DESC
         LIMIT 200`,
        [req.params.id]
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

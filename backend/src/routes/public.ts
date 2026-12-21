import { Router } from "express";
import { pool } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { sha256 } from "../lib/id.js";
import { publicEnquirySchema } from "../schemas/index.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

export const publicRouter = Router();

// 30 requests/min per IP on public endpoints (Section 5.1)
publicRouter.use(createRateLimiter(30, 60_000));

// GET /api/v1/p/verify/:verify_token — COA verification (NO price or owner, Section 3.1)
publicRouter.get("/verify/:verify_token", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM public_verify_certificate($1)",
      [req.params.verify_token]
    );
    if (rows.length === 0) throw Errors.notFound("Certificate not found");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.json({ data: rows[0] });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/p/s/:token — Public share link (no login, noindex)
publicRouter.get("/s/:token", async (req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT * FROM public_get_share_link($1)", [req.params.token]);
    if (rows.length === 0) throw Errors.notFound("Share link not found");
    const link = rows[0];

    if (link.revoked_at) throw Errors.notFound("Share link has been revoked");
    if (link.expires_at && new Date(link.expires_at) < new Date()) {
      throw Errors.notFound("Share link has expired");
    }

    const { rows: artworks } = await pool.query(
      `SELECT a.id, a.title, c.display_name AS artist_name, a.year, a.medium,
              a.height, a.width, a.depth, a.unit, a.edition_type, a.edition_no, a.edition_size,
              CASE WHEN $2 THEN a.price_paise ELSE NULL END AS price_paise,
              CASE WHEN $2 THEN a.currency ELSE NULL END AS currency
       FROM share_link_items sli
       JOIN artworks a ON a.id = sli.artwork_id
       LEFT JOIN contacts c ON c.id = a.artist_contact_id
       WHERE sli.share_link_id = $1 AND a.deleted_at IS NULL
       ORDER BY sli.position ASC`,
      [link.share_link_id, Boolean(link.show_prices)]
    );

    await pool.query(
      `INSERT INTO share_link_views (org_id, share_link_id, ip_hash, user_agent)
       VALUES ($1, $2, $3, $4)`,
      [link.org_id, link.share_link_id, sha256(req.ip ?? ""), req.get("user-agent") ?? null]
    );

    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.json({
      data: {
        org_name: link.org_name,
        title: link.title,
        message: link.message,
        show_prices: link.show_prices,
        artworks,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/p/s/:token/enquire — De-duplicate contact + create enquiry
publicRouter.post("/s/:token/enquire", async (req, res, next) => {
  try {
    const parsed = publicEnquirySchema.parse(req.body);
    const { rows } = await pool.query("SELECT * FROM public_get_share_link($1)", [req.params.token]);
    if (rows.length === 0 || rows[0].revoked_at) {
      throw Errors.notFound("Share link not found or revoked");
    }
    const link = rows[0];
    if (!parsed.email && !parsed.phone) {
      throw Errors.validation("Either email or phone is required");
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT set_config('app.org_id', $1, true)", [link.org_id]);

      let contactId: string | null = null;
      if (parsed.email) {
        const { rows: existing } = await client.query(
          "SELECT id FROM contacts WHERE emails @> $1::jsonb AND deleted_at IS NULL LIMIT 1",
          [JSON.stringify([parsed.email.toLowerCase()])]
        );
        if (existing.length > 0) contactId = existing[0].id;
      }

      if (!contactId) {
        const { rows: created } = await client.query(
          `INSERT INTO contacts (org_id, kind, display_name, emails, phones, source)
           VALUES ($1, 'person', $2, $3, $4, 'share_link')
           RETURNING id`,
          [
            link.org_id,
            parsed.name,
            JSON.stringify(parsed.email ? [parsed.email.toLowerCase()] : []),
            JSON.stringify(parsed.phone ? [parsed.phone] : []),
          ]
        );
        contactId = created[0].id;
      }

      const { rows: enqRows } = await client.query(
        `INSERT INTO enquiries (org_id, contact_id, source, stage, share_link_id)
         VALUES ($1, $2, 'share_link', 'New', $3)
         RETURNING id`,
        [link.org_id, contactId, link.share_link_id]
      );

      await client.query(
        `INSERT INTO notes (org_id, entity_type, entity_id, body)
         VALUES ($1, 'enquiry', $2, $3)`,
        [link.org_id, enqRows[0].id, parsed.message]
      );

      if (parsed.artwork_id) {
        await client.query(
          `INSERT INTO enquiry_artworks (org_id, enquiry_id, artwork_id)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [link.org_id, enqRows[0].id, parsed.artwork_id]
        );
      }

      await client.query("COMMIT");
      res.status(201).json({ data: { submitted: true, enquiry_id: enqRows[0].id } });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
});

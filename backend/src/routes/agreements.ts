import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { createAgreementSchema, agreementItemSchema } from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";

export const agreementsRouter = Router();
agreementsRouter.use(requireAuth);

// GET /api/v1/agreements
agreementsRouter.get("/", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT a.*, c.display_name AS counterparty_name
         FROM agreements a
         LEFT JOIN contacts c ON c.id = a.counterparty_contact_id
         WHERE a.deleted_at IS NULL
         ORDER BY a.created_at DESC`
      );
      return result.rows;
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/agreements
agreementsRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createAgreementSchema.parse(req.body);
    const agreement = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO agreements (
          org_id, type, counterparty_contact_id, start_date, end_date,
          commission_pct, terms, status, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          req.auth!.orgId,
          parsed.type,
          parsed.counterparty_contact_id,
          parsed.start_date,
          parsed.end_date ?? null,
          parsed.commission_pct ?? null,
          parsed.terms ?? null,
          parsed.status,
          req.auth!.userId,
        ]
      );
      await logActivity(client, req.auth!, {
        entityType: "agreement",
        entityId: rows[0].id,
        action: `Created ${parsed.type} agreement`,
        ip: req.ip,
      });
      return rows[0];
    });
    res.status(201).json({ data: agreement });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/agreements/:id
agreementsRouter.get("/:id", async (req, res, next) => {
  try {
    const data = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM agreements WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      if (rows.length === 0) return null;
      const { rows: items } = await client.query(
        `SELECT ai.*, a.title AS artwork_title, a.inventory_no
         FROM agreement_items ai
         JOIN artworks a ON a.id = ai.artwork_id
         WHERE ai.agreement_id = $1 AND ai.deleted_at IS NULL`,
        [req.params.id]
      );
      return { ...rows[0], items };
    });
    if (!data) throw Errors.notFound("Agreement not found");
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/agreements/:id/items
agreementsRouter.post("/:id/items", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = agreementItemSchema.parse(req.body);
    const item = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO agreement_items (
          org_id, agreement_id, artwork_id, agreed_price_paise, artist_share_pct, consignment_status, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          req.auth!.orgId,
          req.params.id,
          parsed.artwork_id,
          parsed.agreed_price_paise ?? null,
          parsed.artist_share_pct ?? null,
          parsed.consignment_status,
          req.auth!.userId,
        ]
      );
      return rows[0];
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

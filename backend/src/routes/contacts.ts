import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import {
  createContactSchema,
  updateContactSchema,
  consentSchema,
  mergeContactsSchema,
} from "../schemas/index.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";

export const contactsRouter = Router();
contactsRouter.use(requireAuth);

// GET /api/v1/contacts
contactsRouter.get("/", async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));
    const rows = await withTenant(req.auth!, async (client) => {
      const params: unknown[] = [];
      const where = ["deleted_at IS NULL"];
      if (q) {
        params.push(`%${q}%`);
        where.push(`display_name ILIKE $${params.length}`);
      }
      params.push(limit);
      const result = await client.query(
        `SELECT * FROM contacts WHERE ${where.join(" AND ")} ORDER BY display_name ASC LIMIT $${params.length}`,
        params
      );
      return result.rows;
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/contacts/duplicates (trigram similarity > 0.6, Section 3.3)
contactsRouter.get("/duplicates", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT a.id AS contact_a_id, a.display_name AS contact_a_name,
                b.id AS contact_b_id, b.display_name AS contact_b_name,
                similarity(a.display_name, b.display_name) AS name_similarity
         FROM contacts a
         JOIN contacts b ON a.id < b.id
         WHERE a.deleted_at IS NULL
           AND b.deleted_at IS NULL
           AND similarity(a.display_name, b.display_name) > 0.6
         ORDER BY name_similarity DESC
         LIMIT 50`
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/contacts/merge (moves all links to kept contact)
contactsRouter.post("/merge", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const { keep_id, merge_id } = mergeContactsSchema.parse(req.body);
    if (keep_id === merge_id) throw Errors.badRequest("keep_id and merge_id must differ");

    await withTenant(req.auth!, async (client) => {
      await client.query("UPDATE artworks SET artist_contact_id = $1 WHERE artist_contact_id = $2", [keep_id, merge_id]);
      await client.query("UPDATE provenance_entries SET holder_contact_id = $1 WHERE holder_contact_id = $2", [keep_id, merge_id]);
      await client.query("UPDATE agreements SET counterparty_contact_id = $1 WHERE counterparty_contact_id = $2", [keep_id, merge_id]);
      await client.query("UPDATE enquiries SET contact_id = $1 WHERE contact_id = $2", [keep_id, merge_id]);
      await client.query("UPDATE sales_documents SET buyer_contact_id = $1 WHERE buyer_contact_id = $2", [keep_id, merge_id]);
      await client.query("UPDATE contact_consents SET contact_id = $1 WHERE contact_id = $2", [keep_id, merge_id]);
      await client.query("UPDATE contacts SET deleted_at = now() WHERE id = $1", [merge_id]);

      await logActivity(client, req.auth!, {
        entityType: "contact",
        entityId: keep_id,
        action: `Merged duplicate contact ${merge_id} into ${keep_id}`,
        ip: req.ip,
      });
    });

    res.json({ data: { merged: true, kept_id: keep_id } });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/contacts
contactsRouter.post("/", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = createContactSchema.parse(req.body);
    const contact = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO contacts (
          org_id, kind, display_name, first_name, last_name, emails, phones,
          occupation, parent_org_contact_id, website, socials, city, country,
          bio, tags, source, custom, created_by
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18
        ) RETURNING *`,
        [
          req.auth!.orgId,
          parsed.kind,
          parsed.display_name,
          parsed.first_name ?? null,
          parsed.last_name ?? null,
          JSON.stringify(parsed.emails),
          JSON.stringify(parsed.phones),
          parsed.occupation ?? null,
          parsed.parent_org_contact_id ?? null,
          parsed.website ?? null,
          JSON.stringify(parsed.socials),
          parsed.city ?? null,
          parsed.country,
          parsed.bio ?? null,
          parsed.tags,
          parsed.source ?? null,
          JSON.stringify(parsed.custom),
          req.auth!.userId,
        ]
      );
      await logActivity(client, req.auth!, {
        entityType: "contact",
        entityId: rows[0].id,
        action: `Created contact ${parsed.display_name}`,
        ip: req.ip,
      });
      return rows[0];
    });
    res.status(201).json({ data: contact });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/contacts/:id
contactsRouter.get("/:id", async (req, res, next) => {
  try {
    const contact = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM contacts WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      return rows[0] ?? null;
    });
    if (!contact) throw Errors.notFound("Contact not found");
    res.json({ data: contact });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/contacts/:id
contactsRouter.patch("/:id", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = updateContactSchema.parse(req.body);
    const updated = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE contacts
         SET display_name = COALESCE($2, display_name),
             occupation = COALESCE($3, occupation),
             city = COALESCE($4, city),
             country = COALESCE($5, country),
             bio = COALESCE($6, bio),
             tags = COALESCE($7, tags),
             updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING *`,
        [
          req.params.id,
          parsed.display_name ?? null,
          parsed.occupation ?? null,
          parsed.city ?? null,
          parsed.country ?? null,
          parsed.bio ?? null,
          parsed.tags ?? null,
        ]
      );
      if (rows.length === 0) throw Errors.notFound("Contact not found");
      return rows[0];
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/contacts/:id
contactsRouter.delete("/:id", requirePermission("edit_records"), async (req, res, next) => {
  try {
    await withTenant(req.auth!, async (client) => {
      const { rowCount } = await client.query(
        "UPDATE contacts SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL",
        [req.params.id]
      );
      if (!rowCount) throw Errors.notFound("Contact not found");
    });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/contacts/:id/timeline
contactsRouter.get("/:id/timeline", async (req, res, next) => {
  try {
    const timeline = await withTenant(req.auth!, async (client) => {
      const [artworks, enquiries, invoices, agreements, events, consents] =
        await Promise.all([
          client.query("SELECT id, inventory_no, title, status FROM artworks WHERE artist_contact_id = $1 AND deleted_at IS NULL", [req.params.id]),
          client.query("SELECT id, stage, source, value_paise, created_at FROM enquiries WHERE contact_id = $1 AND deleted_at IS NULL", [req.params.id]),
          client.query("SELECT id, doc_type, number, total_paise, status, issue_date FROM sales_documents WHERE buyer_contact_id = $1 AND deleted_at IS NULL", [req.params.id]),
          client.query("SELECT id, type, status, start_date, end_date FROM agreements WHERE counterparty_contact_id = $1 AND deleted_at IS NULL", [req.params.id]),
          client.query("SELECT eg.status, e.name, e.starts_at FROM event_guests eg JOIN events e ON e.id = eg.event_id WHERE eg.contact_id = $1 AND eg.deleted_at IS NULL", [req.params.id]),
          client.query("SELECT * FROM contact_consents WHERE contact_id = $1 ORDER BY recorded_at DESC", [req.params.id]),
        ]);
      return {
        artworks: artworks.rows,
        enquiries: enquiries.rows,
        invoices: invoices.rows,
        agreements: agreements.rows,
        events: events.rows,
        consents: consents.rows,
      };
    });
    res.json({ data: timeline });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/contacts/:id/consents (append-only DPDP 2023 consent log)
contactsRouter.post("/:id/consents", requirePermission("edit_records"), async (req, res, next) => {
  try {
    const parsed = consentSchema.parse(req.body);
    const consent = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `INSERT INTO contact_consents (org_id, contact_id, channel, granted, method, recorded_by, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $6)
         RETURNING *`,
        [req.auth!.orgId, req.params.id, parsed.channel, parsed.granted, parsed.method, req.auth!.userId]
      );
      return rows[0];
    });
    res.status(201).json({ data: consent });
  } catch (err) {
    next(err);
  }
});

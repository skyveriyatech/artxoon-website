import { Router } from "express";
import { z } from "zod";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";
import { logActivity } from "../middleware/audit.js";
import { enqueueJob, JOB_QUEUES } from "../lib/jobs.js";

export const orgRouter = Router();
orgRouter.use(requireAuth);

// GET /api/v1/org
orgRouter.get("/", async (req, res, next) => {
  try {
    const org = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        "SELECT * FROM organisations WHERE id = $1 AND deleted_at IS NULL",
        [req.auth!.orgId]
      );
      return rows[0] ?? null;
    });
    if (!org) throw Errors.notFound("Organisation not found");
    res.json({ data: org });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/org
orgRouter.patch("/", requirePermission("manage_settings"), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(1).max(200).optional(),
      settings: z.record(z.unknown()).optional(),
      fy_start_month: z.coerce.number().int().min(1).max(12).optional(),
    });
    const parsed = schema.parse(req.body);
    const updated = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE organisations
         SET name = COALESCE($2, name),
             settings = COALESCE($3, settings),
             fy_start_month = COALESCE($4, fy_start_month),
             updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING *`,
        [
          req.auth!.orgId,
          parsed.name ?? null,
          parsed.settings ? JSON.stringify(parsed.settings) : null,
          parsed.fy_start_month ?? null,
        ]
      );
      await logActivity(client, req.auth!, {
        entityType: "organisation",
        entityId: req.auth!.orgId,
        action: "Updated organisation settings",
        diff: parsed,
        ip: req.ip,
      });
      return rows[0];
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/org/members
orgRouter.get("/members", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT m.id, m.user_id, m.role, m.operator_can_issue, m.created_at,
                u.email, u.name, u.last_login_at
         FROM memberships m
         JOIN users u ON u.id = m.user_id
         WHERE m.deleted_at IS NULL
         ORDER BY m.created_at ASC`
      );
      return result.rows;
    });
    res.json({ data: rows, next_cursor: null });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/org/members
orgRouter.post("/members", requirePermission("manage_settings"), async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      name: z.string().min(1).max(200).optional(),
      role: z.enum(["admin", "staff", "viewer", "operator"]),
      operator_can_issue: z.boolean().default(false),
    });
    const parsed = schema.parse(req.body);
    const member = await withTenant(req.auth!, async (client) => {
      const { rows: uRows } = await client.query(
        `INSERT INTO users (email, name)
         VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
         RETURNING id, email, name`,
        [parsed.email.toLowerCase(), parsed.name ?? parsed.email.split("@")[0]]
      );
      const userId = uRows[0].id as string;
      const { rows } = await client.query(
        `INSERT INTO memberships (org_id, user_id, role, operator_can_issue, created_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (org_id, user_id) DO UPDATE
           SET role = EXCLUDED.role,
               operator_can_issue = EXCLUDED.operator_can_issue,
               deleted_at = NULL,
               updated_at = now()
         RETURNING *`,
        [req.auth!.orgId, userId, parsed.role, parsed.operator_can_issue, req.auth!.userId]
      );
      await logActivity(client, req.auth!, {
        entityType: "membership",
        entityId: rows[0].id,
        action: `Added/updated member ${parsed.email} as ${parsed.role}`,
        ip: req.ip,
      });
      return rows[0];
    });
    res.status(201).json({ data: member });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/org/members/:id
orgRouter.delete("/members/:id", requirePermission("manage_settings"), async (req, res, next) => {
  try {
    await withTenant(req.auth!, async (client) => {
      const { rowCount } = await client.query(
        `UPDATE memberships SET deleted_at = now() WHERE id = $1 AND role <> 'owner'`,
        [req.params.id]
      );
      if (!rowCount) throw Errors.notFound("Member not found or cannot remove Owner");
      await logActivity(client, req.auth!, {
        entityType: "membership",
        entityId: String(req.params.id),
        action: "Removed member from organisation",
        ip: req.ip,
      });
    });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/org/custom-fields
orgRouter.get("/custom-fields", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT * FROM custom_field_defs WHERE deleted_at IS NULL ORDER BY entity, key`
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/org/custom-fields
orgRouter.post("/custom-fields", requirePermission("manage_settings"), async (req, res, next) => {
  try {
    const schema = z.object({
      entity: z.enum(["artwork", "contact"]),
      key: z.string().regex(/^[a-z0-9_]+$/),
      label: z.string().min(1).max(120),
      type: z.enum(["text", "number", "date", "dropdown"]),
      options: z.array(z.string()).default([]),
    });
    const parsed = schema.parse(req.body);
    const row = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `INSERT INTO custom_field_defs (org_id, entity, key, label, type, options, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          req.auth!.orgId,
          parsed.entity,
          parsed.key,
          parsed.label,
          parsed.type,
          JSON.stringify(parsed.options),
          req.auth!.userId,
        ]
      );
      return result.rows[0];
    });
    res.status(201).json({ data: row });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/org/tax-profile
orgRouter.get("/tax-profile", async (req, res, next) => {
  try {
    const profile = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `SELECT gstin, state_code, tax_registered, fy_start_month FROM organisations WHERE id = $1`,
        [req.auth!.orgId]
      );
      const { rows: rates } = await client.query(
        `SELECT * FROM tax_rates WHERE deleted_at IS NULL ORDER BY hsn_sac, org_id NULLS LAST`
      );
      return { ...rows[0], tax_rates: rates };
    });
    res.json({ data: profile });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/org/tax-profile
orgRouter.patch("/tax-profile", requirePermission("manage_settings"), async (req, res, next) => {
  try {
    const schema = z.object({
      gstin: z.string().max(20).optional().nullable(),
      state_code: z.string().max(4).optional().nullable(),
      tax_registered: z.boolean().optional(),
      fy_start_month: z.coerce.number().int().min(1).max(12).optional(),
    });
    const parsed = schema.parse(req.body);
    const updated = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE organisations
         SET gstin = COALESCE($2, gstin),
             state_code = COALESCE($3, state_code),
             tax_registered = COALESCE($4, tax_registered),
             fy_start_month = COALESCE($5, fy_start_month),
             updated_at = now()
         WHERE id = $1
         RETURNING gstin, state_code, tax_registered, fy_start_month`,
        [
          req.auth!.orgId,
          parsed.gstin ?? null,
          parsed.state_code ?? null,
          parsed.tax_registered ?? null,
          parsed.fy_start_month ?? null,
        ]
      );
      await logActivity(client, req.auth!, {
        entityType: "organisation",
        entityId: req.auth!.orgId,
        action: "Updated tax profile",
        diff: parsed,
        ip: req.ip,
      });
      return rows[0];
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/org/export (Owners only — Section 3.7 & 6.2)
orgRouter.post("/export", requirePermission("billing_export_delete"), async (req, res, next) => {
  try {
    await withTenant(req.auth!, async (client) => {
      await logActivity(client, req.auth!, {
        entityType: "organisation",
        entityId: req.auth!.orgId,
        action: "Requested full organisation data export (ZIP)",
        ip: req.ip,
      });
    });
    const jobId = await enqueueJob(JOB_QUEUES.EXPORT_FULL, {
      org_id: req.auth!.orgId,
      requested_by: req.auth!.userId,
    });
    res.status(202).json({
      data: {
        status: jobId ? "queued" : "pending",
        job_id: jobId,
        message: "Full export job queued. Download link will be ready within 24 hours.",
      },
    });
  } catch (err) {
    next(err);
  }
});

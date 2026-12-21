import { Router } from "express";
import { z } from "zod";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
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
    const row = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE imports SET status = 'dry_run_ok', updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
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

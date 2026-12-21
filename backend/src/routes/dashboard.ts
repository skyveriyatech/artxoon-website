import { Router } from "express";
import { withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

// GET /api/v1/dashboard (Section 3.7 & 5.2)
dashboardRouter.get("/dashboard", async (req, res, next) => {
  try {
    const summary = await withTenant(req.auth!, async (client) => {
      const [artworks, enquiries, invoices, expiring, logs] = await Promise.all([
        client.query(`
          SELECT count(*)::int AS total,
                 COALESCE(round(avg(completeness_pct)), 0)::int AS avg_completeness
          FROM artworks WHERE deleted_at IS NULL
        `),
        client.query(`
          SELECT count(*)::int AS open_count,
                 COALESCE(sum(value_paise), 0)::bigint AS pipeline_paise
          FROM enquiries WHERE deleted_at IS NULL AND stage NOT IN ('Won', 'Lost')
        `),
        client.query(`
          SELECT count(*)::int AS unpaid_count,
                 COALESCE(sum(total_paise), 0)::bigint AS due_paise
          FROM sales_documents WHERE deleted_at IS NULL AND status IN ('Unpaid', 'Part-paid')
        `),
        client.query(`
          SELECT id, type, end_date, status
          FROM agreements
          WHERE deleted_at IS NULL
            AND end_date IS NOT NULL
            AND end_date <= current_date + interval '30 days'
          ORDER BY end_date ASC
          LIMIT 10
        `),
        client.query(`
          SELECT id, actor_kind, entity_type, entity_id, action, at
          FROM activity_log
          ORDER BY at DESC
          LIMIT 15
        `),
      ]);
      return {
        artworks: artworks.rows[0],
        enquiries: enquiries.rows[0],
        invoices: invoices.rows[0],
        expiring_agreements: expiring.rows,
        recent_activity: logs.rows,
      };
    });
    res.json({ data: summary });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/reminders
dashboardRouter.get("/reminders", async (req, res, next) => {
  try {
    const rows = await withTenant(req.auth!, async (client) => {
      const result = await client.query(
        `SELECT * FROM reminders
         WHERE deleted_at IS NULL AND done_at IS NULL
         ORDER BY due_at ASC
         LIMIT 50`
      );
      return result.rows;
    });
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/reminders/:id
dashboardRouter.patch("/reminders/:id", async (req, res, next) => {
  try {
    const done = Boolean(req.body?.done);
    const row = await withTenant(req.auth!, async (client) => {
      const { rows } = await client.query(
        `UPDATE reminders
         SET done_at = CASE WHEN $2 THEN now() ELSE NULL END, updated_at = now()
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING *`,
        [req.params.id, done]
      );
      return rows[0] ?? null;
    });
    if (!row) throw Errors.notFound("Reminder not found");
    res.json({ data: row });
  } catch (err) {
    next(err);
  }
});

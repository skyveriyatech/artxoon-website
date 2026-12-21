import type { Request, Response, NextFunction } from "express";
import { pool } from "../db/pool.js";

/**
 * 24-hour Idempotency-Key middleware for write requests (Section 5.1).
 * Prevents duplicate creations when clients retry POST/PATCH/DELETE.
 */
export async function idempotencyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!["POST", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }

  const key = req.header("idempotency-key");
  const orgId = req.auth?.orgId;
  if (!key || !orgId) {
    next();
    return;
  }

  try {
    const { rows } = await pool.query(
      `SELECT status_code, response_body
       FROM idempotency_keys
       WHERE org_id = $1 AND idempotency_key = $2 AND expires_at > now()
       LIMIT 1`,
      [orgId, key]
    );

    if (rows.length > 0) {
      res.status(rows[0].status_code).json(rows[0].response_body);
      return;
    }

    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 500) {
        pool
          .query(
            `INSERT INTO idempotency_keys (org_id, idempotency_key, method, path, status_code, response_body)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (org_id, idempotency_key) DO NOTHING`,
            [orgId, key, req.method, req.originalUrl, res.statusCode, JSON.stringify(body)]
          )
          .catch(() => {});
      }
      return originalJson(body);
    };

    next();
  } catch (err) {
    next(err);
  }
}

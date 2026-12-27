import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { pool, withTenant } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

export const billingRouter = Router();

// GET /api/v1/billing
billingRouter.get("/billing", requireAuth, async (req, res, next) => {
  try {
    const data = await withTenant(req.auth!, async (client) => {
      const [subRes, plansRes] = await Promise.all([
        client.query(
          `SELECT s.*, p.code AS plan_code, p.name AS plan_name, p.max_users, p.max_artworks, p.max_storage_bytes
           FROM subscriptions s
           LEFT JOIN plans p ON p.id = s.plan_id
           WHERE s.org_id = $1`,
          [req.auth!.orgId]
        ),
        client.query("SELECT * FROM plans WHERE is_active = true ORDER BY price_paise_min ASC NULLS LAST"),
      ]);
      return { subscription: subRes.rows[0] ?? null, plans: plansRes.rows };
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/billing/subscribe (Owners only)
billingRouter.post(
  "/billing/subscribe",
  requireAuth,
  requirePermission("billing_export_delete"),
  async (req, res, next) => {
    try {
      const { plan_code } = z.object({ plan_code: z.string().min(1) }).parse(req.body);
      const { rows: planRows } = await pool.query(
        "SELECT id, code, name FROM plans WHERE code = $1 AND is_active = true",
        [plan_code]
      );
      if (planRows.length === 0) throw Errors.notFound("Plan not found");

      const sub = await withTenant(req.auth!, async (client) => {
        const { rows } = await client.query(
          `INSERT INTO subscriptions (org_id, plan_id, status, created_by)
           VALUES ($1, $2, 'active', $3)
           ON CONFLICT (org_id) DO UPDATE
             SET plan_id = EXCLUDED.plan_id, updated_at = now()
           RETURNING *`,
          [req.auth!.orgId, planRows[0].id, req.auth!.userId]
        );
        return rows[0];
      });
      res.status(201).json({ data: { subscription: sub, plan: planRows[0] } });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/v1/webhooks/razorpay — HMAC-SHA256 signature verified (Section 7)
billingRouter.post("/webhooks/razorpay", async (req, res, next) => {
  try {
    const signature = req.header("x-razorpay-signature");
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw Errors.internal("RAZORPAY_WEBHOOK_SECRET is not configured");
    }
    if (!signature) {
      throw Errors.unauthorized("Missing x-razorpay-signature header");
    }

    if (!req.rawBody) {
      throw Errors.badRequest("Missing raw request body for signature verification");
    }
    const expected = crypto
      .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
      .update(req.rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw Errors.unauthorized("Invalid Razorpay webhook signature");
    }

    const event = String(req.body?.event ?? "");
    const razorpaySubId = req.body?.payload?.subscription?.entity?.id as string | undefined;

    if (razorpaySubId) {
      if (event === "subscription.charged") {
        await pool.query(
          "UPDATE subscriptions SET status = 'active', grace_period_ends_at = NULL, updated_at = now() WHERE razorpay_subscription_id = $1",
          [razorpaySubId]
        );
      } else if (event === "subscription.halted") {
        await pool.query(
          "UPDATE subscriptions SET status = 'halted', grace_period_ends_at = now() + interval '14 days', updated_at = now() WHERE razorpay_subscription_id = $1",
          [razorpaySubId]
        );
      } else if (event === "subscription.cancelled") {
        await pool.query(
          "UPDATE subscriptions SET status = 'cancelled', updated_at = now() WHERE razorpay_subscription_id = $1",
          [razorpaySubId]
        );
      }
    }

    res.json({ data: { received: true, event } });
  } catch (err) {
    next(err);
  }
});

import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { randomToken, sha256 } from "../lib/id.js";
import { sendTransactionalEmail } from "../lib/email.js";
import { requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

const magicLinkSchema = z.object({
  email: z.string().email(),
});

// POST /api/v1/auth/magic-link
authRouter.post("/magic-link", async (req, res, next) => {
  try {
    const { email } = magicLinkSchema.parse(req.body);
    const normalizedEmail = email.trim().toLowerCase();
    const rawToken = randomToken("ml", 24);
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60_000); // 15 min

    await pool.query(
      `INSERT INTO magic_links (email, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [normalizedEmail, tokenHash, expiresAt]
    );

    const callbackUrl = `${env.APP_BASE_URL}/api/v1/auth/callback?token=${encodeURIComponent(rawToken)}`;
    await sendTransactionalEmail({
      to: normalizedEmail,
      subject: "Your ArtXoon sign-in link",
      html: `<p>Click to sign in to ArtXoon (valid for 15 minutes):</p><p><a href="${callbackUrl}">Sign in to ArtXoon</a></p>`,
    });

    res.json({
      data: {
        sent: true,
        ...(env.NODE_ENV === "development" ? { dev_callback_url: callbackUrl } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/auth/callback
authRouter.get("/callback", async (req, res, next) => {
  try {
    const rawToken = String(req.query.token ?? "");
    if (!rawToken) throw Errors.badRequest("Missing token");

    const tokenHash = sha256(rawToken);
    const { rows } = await pool.query(
      `UPDATE magic_links
       SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING email`,
      [tokenHash]
    );

    if (rows.length === 0) {
      throw Errors.unauthorized("Invalid or expired magic link");
    }

    const email = rows[0].email as string;
    const { rows: userRows } = await pool.query(
      `INSERT INTO users (email, name, last_login_at)
       VALUES ($1, $2, now())
       ON CONFLICT (email) DO UPDATE SET last_login_at = now()
       RETURNING id, email, name`,
      [email, email.split("@")[0]]
    );

    const user = userRows[0];
    const sessionToken = randomToken("sess", 32);
    const sessionHash = sha256(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000); // 30 days idle timeout (Section 6.3)

    await pool.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at, ip, user_agent)
       VALUES ($1, $2, $3, $4, $5)`,
      [user.id, sessionHash, expiresAt, req.ip ?? null, req.get("user-agent") ?? null]
    );

    res.cookie(env.SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });

    res.json({ data: { user } });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/logout
authRouter.post("/logout", async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      await pool.query(
        "UPDATE sessions SET revoked_at = now() WHERE token_hash = $1",
        [sha256(rawToken)]
      );
    }
    res.clearCookie(env.SESSION_COOKIE_NAME, { path: "/" });
    res.json({ data: { logged_out: true } });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/me
authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT m.org_id, o.name AS org_name, m.role
       FROM memberships m
       JOIN organisations o ON o.id = m.org_id
       WHERE m.user_id = $1 AND m.deleted_at IS NULL AND o.deleted_at IS NULL`,
      [req.auth!.userId]
    );
    res.json({
      data: {
        user: {
          id: req.auth!.userId,
          email: req.auth!.email,
          name: req.auth!.name,
        },
        active_org_id: req.auth!.orgId,
        active_role: req.auth!.role,
        memberships: rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/me/2fa
authRouter.post("/me/2fa", requireAuth, async (_req, res) => {
  // TOTP enrollment secret placeholder — encrypt with KMS/app key in production
  const secret = randomToken("totp", 16);
  res.json({
    data: {
      configured: false,
      setup_secret: secret,
      message: "Scan setup_secret in authenticator app and confirm with a 6-digit code.",
    },
  });
});

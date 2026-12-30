import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { randomToken, sha256 } from "../lib/id.js";
import { sendTransactionalEmail } from "../lib/email.js";
import {
  generateTotpSecret,
  buildOtpAuthUri,
  encryptSecret,
  decryptSecret,
  verifyTotpCode,
} from "../lib/totp.js";
import { requireAuth, requireSession } from "../middleware/auth.js";

export const authRouter = Router();
export const meRouter = Router();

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

    const baseUrl = env.APP_BASE_URL.replace(/\/+$/, "");
    const callbackUrl = `${baseUrl}/auth/callback?token=${encodeURIComponent(rawToken)}`;
    void sendTransactionalEmail({
      to: normalizedEmail,
      subject: "Your ArtXoon sign-in link",
      html: `<p>Click to sign in to ArtXoon (valid for 15 minutes):</p><p><a href="${callbackUrl}">Sign in to ArtXoon</a></p>`,
    }).catch((err) => console.error("[auth] magic-link email failed:", err));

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
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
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
    res.clearCookie(env.SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });
    res.json({ data: { logged_out: true } });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/me (X-Org-Id is optional; falls back to first membership)
meRouter.get("/", requireSession, async (req, res, next) => {
  try {
    const user = req.sessionUser!;
    const [{ rows }, { rows: userRows }] = await Promise.all([
      pool.query(
        `SELECT m.org_id, o.name AS org_name, m.role
         FROM memberships m
         JOIN organisations o ON o.id = m.org_id
         WHERE m.user_id = $1 AND m.deleted_at IS NULL AND o.deleted_at IS NULL
         ORDER BY m.created_at ASC`,
        [user.userId]
      ),
      pool.query(
        `SELECT totp_secret_encrypted FROM users WHERE id = $1`,
        [user.userId]
      ),
    ]);
    const totpRaw = (userRows[0]?.totp_secret_encrypted as string | null) ?? null;
    const twoFaEnabled = Boolean(totpRaw && !totpRaw.startsWith("pending:"));
    const requestedOrgId = req.header("x-org-id");
    const active = requestedOrgId
      ? rows.find((m) => m.org_id === requestedOrgId) ?? rows[0] ?? null
      : rows[0] ?? null;

    res.json({
      data: {
        user: {
          id: user.userId,
          email: user.email,
          name: user.name,
          two_fa_enabled: twoFaEnabled,
        },
        active_org_id: active?.org_id ?? null,
        active_role: active?.role ?? null,
        memberships: rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/me/2fa — begin TOTP enrollment (encrypts & persists pending secret)
meRouter.post("/2fa", requireAuth, async (req, res, next) => {
  try {
    const secret = generateTotpSecret();
    const pendingEncrypted = `pending:${encryptSecret(secret)}`;
    await pool.query(
      `UPDATE users SET totp_secret_encrypted = $2, updated_at = now() WHERE id = $1`,
      [req.auth!.userId, pendingEncrypted]
    );
    res.json({
      data: {
        configured: false,
        setup_secret: secret,
        otpauth_uri: buildOtpAuthUri(req.auth!.email, secret),
        message: "Scan the otpauth_uri in your authenticator app and confirm with POST /api/v1/me/2fa/verify.",
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/me/2fa/verify — confirm a 6-digit TOTP code and enable 2FA
meRouter.post("/2fa/verify", requireAuth, async (req, res, next) => {
  try {
    const { code } = z.object({ code: z.string().min(6).max(10) }).parse(req.body);
    const { rows } = await pool.query(
      `SELECT totp_secret_encrypted FROM users WHERE id = $1`,
      [req.auth!.userId]
    );
    const stored = (rows[0]?.totp_secret_encrypted as string | null) ?? null;
    if (!stored) throw Errors.badRequest("2FA enrollment has not been started");

    const secret = decryptSecret(stored);
    if (!verifyTotpCode(secret, code)) {
      throw Errors.unauthorized("Invalid 6-digit authenticator code");
    }

    if (stored.startsWith("pending:")) {
      await pool.query(
        `UPDATE users SET totp_secret_encrypted = $2, updated_at = now() WHERE id = $1`,
        [req.auth!.userId, stored.slice("pending:".length)]
      );
    }

    res.json({ data: { configured: true, verified: true } });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/me/2fa — disable 2FA (requires current 6-digit code if active)
meRouter.delete("/2fa", requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT totp_secret_encrypted FROM users WHERE id = $1`,
      [req.auth!.userId]
    );
    const stored = (rows[0]?.totp_secret_encrypted as string | null) ?? null;
    if (stored && !stored.startsWith("pending:")) {
      const { code } = z.object({ code: z.string().min(6).max(10) }).parse(req.body ?? {});
      if (!verifyTotpCode(decryptSecret(stored), code)) {
        throw Errors.unauthorized("Invalid 6-digit authenticator code");
      }
    }
    await pool.query(
      `UPDATE users SET totp_secret_encrypted = NULL, updated_at = now() WHERE id = $1`,
      [req.auth!.userId]
    );
    res.json({ data: { configured: false } });
  } catch (err) {
    next(err);
  }
});

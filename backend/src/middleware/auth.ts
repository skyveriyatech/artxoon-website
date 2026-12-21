import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";
import { pool, type AppRole } from "../db/pool.js";
import { Errors } from "../lib/errors.js";
import { sha256 } from "../lib/id.js";
import { canPerform, type PermissionAction } from "../lib/permissions.js";

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  orgId: string;
  role: AppRole;
  operatorCanIssue: boolean;
  actorKind: "user" | "operator";
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/**
 * Resolve authenticated user from httpOnly session cookie,
 * then validate X-Org-Id against memberships (Section 5.1 & 6.1).
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw Errors.unauthorized("Missing session cookie");
    }

    const tokenHash = sha256(rawToken);
    const { rows: sessionRows } = await pool.query(
      `SELECT u.id AS user_id, u.email, u.name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
         AND u.deleted_at IS NULL
       LIMIT 1`,
      [tokenHash]
    );

    if (sessionRows.length === 0) {
      throw Errors.unauthorized("Invalid or expired session");
    }

    const user = sessionRows[0];
    const orgId = req.header("x-org-id");
    if (!orgId) {
      throw Errors.badRequest("Missing X-Org-Id header");
    }

    const { rows: memRows } = await pool.query(
      `SELECT role, operator_can_issue
       FROM memberships
       WHERE org_id = $1 AND user_id = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [orgId, user.user_id]
    );

    if (memRows.length === 0) {
      throw Errors.forbidden("User is not a member of this organisation");
    }

    const role = memRows[0].role as AppRole;
    req.auth = {
      userId: user.user_id,
      email: user.email,
      name: user.name,
      orgId,
      role,
      operatorCanIssue: Boolean(memRows[0].operator_can_issue),
      actorKind: role === "operator" ? "operator" : "user",
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(action: PermissionAction) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(Errors.unauthorized());
      return;
    }
    if (!canPerform(req.auth.role, action, req.auth.operatorCanIssue)) {
      next(Errors.forbidden(`Role "${req.auth.role}" cannot perform "${action}"`));
      return;
    }
    next();
  };
}

import type pg from "pg";
import type { AuthContext } from "./auth.js";

/**
 * Append-only audit log writer (Section 3.7, 4.1 & 6.3).
 */
export async function logActivity(
  client: pg.PoolClient,
  auth: AuthContext,
  params: {
    entityType: string;
    entityId?: string | null;
    action: string;
    diff?: Record<string, unknown>;
    ip?: string | null;
  }
): Promise<void> {
  await client.query(
    `INSERT INTO activity_log (org_id, actor_user_id, actor_kind, entity_type, entity_id, action, diff, ip)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      auth.orgId,
      auth.userId,
      auth.actorKind,
      params.entityType,
      params.entityId ?? null,
      params.action,
      JSON.stringify(params.diff ?? {}),
      params.ip ?? null,
    ]
  );
}

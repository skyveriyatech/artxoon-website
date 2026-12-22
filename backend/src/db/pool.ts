import pg from "pg";
import { env } from "../config/env.js";

export type AppRole = "owner" | "admin" | "staff" | "viewer" | "operator";

const useSsl =
  env.DATABASE_SSL ??
  (env.DATABASE_URL.includes("sslmode=require") ||
    env.DATABASE_URL.includes("neon.tech"));

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  ...(useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
  max: 20,
  idleTimeoutMillis: 30_000,
});

export interface TenantContext {
  orgId: string;
  userId: string;
  role: AppRole;
}

/**
 * Execute queries inside a single transaction with PostgreSQL RLS tenant context set.
 * Matches Section 4.3: sets app.org_id, app.user_id, and app.role per request.
 */
export async function withTenant<T>(
  ctx: TenantContext,
  fn: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.org_id', $1, true)", [ctx.orgId]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [ctx.userId]);
    await client.query("SELECT set_config('app.role', $1, true)", [ctx.role]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function withTransaction<T>(
  fn: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

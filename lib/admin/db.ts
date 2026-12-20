import type { Connection } from "mysql2/promise";
import { getDbConnection } from "../payment/db";
import type { AdminContext } from "./context";

// get_db_connection() for the admin scripts: one connection per request, reused like PHP's static PDO,
// returning DATETIME columns as strings (as PDO does) and accepting ":name" placeholders.

const connections = new WeakMap<AdminContext, Promise<Connection | null>>();

export function adminDb(ctx: AdminContext): Promise<Connection | null> {
  let pending = connections.get(ctx);
  if (!pending) {
    pending = getDbConnection(ctx.host).then((conn) => {
      if (conn) {
        const config = conn.config as unknown as { dateStrings: boolean; namedPlaceholders: boolean };
        config.dateStrings = true;
        config.namedPlaceholders = true;
      }
      return conn;
    });
    connections.set(ctx, pending);
  }
  return pending;
}

export async function closeAdminDb(ctx: AdminContext): Promise<void> {
  const pending = connections.get(ctx);
  if (!pending) return;
  connections.delete(ctx);
  const conn = await pending;
  await conn?.end().catch(() => undefined);
}

/** PDO named parameters (":id" => 1) to mysql2's ({ id: 1 }). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function named(params: Record<string, unknown>): Record<string, any> {
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k.replace(/^:/, ""), v === undefined ? null : v]));
}

import type { Context, Next } from "hono";
import type { Bindings } from "../types";

export interface AuthedUser {
  id: number;
  email: string;
  is_admin: number;
}

// Requires a valid `Authorization: Bearer <token>` header, matching an unexpired
// session. On success, sets `c.set("user", ...)` for downstream handlers.
export async function requireAuth(c: Context<{ Bindings: Bindings }>, next: Next) {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return c.json({ error: "Authentication required" }, 401);
  }

  const row = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.is_admin, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`
  )
    .bind(token)
    .first<AuthedUser & { expires_at: string }>();

  if (!row || new Date(row.expires_at) < new Date()) {
    return c.json({ error: "Session expired or invalid — please log in again" }, 401);
  }

  c.set("user" as never, { id: row.id, email: row.email, is_admin: row.is_admin } as never);
  await next();
}

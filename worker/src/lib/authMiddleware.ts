import type { Context, Next } from "hono";
import type { Bindings } from "../types";
import { parseFeatures, type Feature } from "./features";

export interface AuthedUser {
  id: number;
  email: string;
  is_admin: number;
  /** null = every feature (see lib/features.ts). */
  features?: Feature[] | null;
}

// Requires a valid `Authorization: Bearer <token>` header, matching an unexpired
// session. On success, sets `c.set("user", ...)` for downstream handlers.
//
// Also re-checks `is_suspended`/`access_expires_at` on EVERY request (not just at login) —
// added 2026-07-20 for the admin member-management page, so an admin flipping either of
// those takes effect immediately even for someone already mid-session, rather than only
// blocking their next login (sessions otherwise last 30 days).
export async function requireAuth(c: Context<{ Bindings: Bindings }>, next: Next) {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    return c.json({ error: "Authentication required" }, 401);
  }

  const row = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.is_admin, u.features, u.is_suspended, u.access_expires_at, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`
  )
    .bind(token)
    .first<Omit<AuthedUser, "features"> & { features: string | null; is_suspended: number; access_expires_at: string | null; expires_at: string }>();

  if (!row || new Date(row.expires_at) < new Date()) {
    return c.json({ error: "Session expired or invalid — please log in again" }, 401);
  }
  if (row.is_suspended) {
    return c.json({ error: "账号已被停用，请联系管理员" }, 403);
  }
  if (row.access_expires_at && new Date(row.access_expires_at) < new Date()) {
    return c.json({ error: "账号使用期限已过，请联系管理员" }, 403);
  }

  c.set("user" as never, { id: row.id, email: row.email, is_admin: row.is_admin, features: parseFeatures(row.features) } as never);
  await next();
}

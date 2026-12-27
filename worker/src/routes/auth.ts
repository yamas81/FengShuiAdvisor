import type { Context } from "hono";
import type { Bindings } from "../types";
import { parseFeatures } from "../lib/features";
import type { AuthedUser } from "../lib/authMiddleware";
import { hashPassword, verifyPassword, randomToken, randomInviteCode } from "../lib/crypto";

const SESSION_DAYS = 30;

function nowIso() {
  return new Date().toISOString();
}

function sessionExpiryIso() {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

// One-time bootstrap: creates the first user (as admin) only if no users exist yet.
// After that this route always 403s — use /api/auth/invite + /register from then on.
export async function handleSetup(c: Context<{ Bindings: Bindings }>) {
  const { count } = (await c.env.DB.prepare("SELECT COUNT(*) as count FROM users").first()) as { count: number };
  if (count > 0) {
    return c.json({ error: "Setup already completed — use an invite code to register instead." }, 403);
  }

  const body = await c.req.json<{ email?: string; password?: string; display_name?: string }>();
  if (!body.email || !body.password) {
    return c.json({ error: "email and password are required" }, 400);
  }

  const passwordHash = await hashPassword(body.password);
  const result = await c.env.DB.prepare(
    "INSERT INTO users (email, password_hash, display_name, is_admin, created_at) VALUES (?, ?, ?, 1, ?)"
  )
    .bind(body.email, passwordHash, body.display_name ?? null, nowIso())
    .run();

  const userId = result.meta.last_row_id;
  const token = randomToken();
  await c.env.DB.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(token, userId, nowIso(), sessionExpiryIso())
    .run();

  return c.json({ token, user: { id: userId, email: body.email, is_admin: true, features: null } });
}

// Admin-only: generate a one-time invite code.
export async function handleInvite(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as { id: number; is_admin: number } | undefined;
  if (!user?.is_admin) {
    return c.json({ error: "Admin access required" }, 403);
  }

  const code = randomInviteCode();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(); // 14 days
  await c.env.DB.prepare("INSERT INTO invite_codes (code, created_by, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .bind(code, user.id, expiresAt, nowIso())
    .run();

  return c.json({ code, expires_at: expiresAt });
}

export async function handleRegister(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{
    invite_code?: string;
    email?: string;
    password?: string;
    display_name?: string;
  }>();
  if (!body.invite_code || !body.email || !body.password) {
    return c.json({ error: "invite_code, email, and password are required" }, 400);
  }

  const invite = await c.env.DB.prepare(
    "SELECT code, used_by, expires_at FROM invite_codes WHERE code = ?"
  )
    .bind(body.invite_code)
    .first<{ code: string; used_by: number | null; expires_at: string }>();

  if (!invite) return c.json({ error: "Invalid invite code" }, 400);
  if (invite.used_by !== null) return c.json({ error: "Invite code already used" }, 400);
  if (new Date(invite.expires_at) < new Date()) return c.json({ error: "Invite code expired" }, 400);

  const existing = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(body.email).first();
  if (existing) return c.json({ error: "An account with this email already exists" }, 400);

  const passwordHash = await hashPassword(body.password);
  const result = await c.env.DB.prepare(
    "INSERT INTO users (email, password_hash, display_name, is_admin, created_at) VALUES (?, ?, ?, 0, ?)"
  )
    .bind(body.email, passwordHash, body.display_name ?? null, nowIso())
    .run();

  const userId = result.meta.last_row_id;
  await c.env.DB.prepare("UPDATE invite_codes SET used_by = ? WHERE code = ?").bind(userId, body.invite_code).run();

  const token = randomToken();
  await c.env.DB.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(token, userId, nowIso(), sessionExpiryIso())
    .run();

  return c.json({ token, user: { id: userId, email: body.email, is_admin: false, features: null } });
}

export async function handleLogin(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ email?: string; password?: string }>();
  if (!body.email || !body.password) {
    return c.json({ error: "email and password are required" }, 400);
  }

  const user = await c.env.DB.prepare(
    "SELECT id, password_hash, is_admin, features, is_suspended, access_expires_at FROM users WHERE email = ?"
  )
    .bind(body.email)
    .first<{ id: number; password_hash: string; is_admin: number; features: string | null; is_suspended: number; access_expires_at: string | null }>();

  // Always take the same code path whether or not the user exists, to avoid
  // leaking account existence via response timing / shape.
  const ok = user ? await verifyPassword(body.password, user.password_hash) : false;
  if (!user || !ok) {
    return c.json({ error: "Invalid email or password" }, 401);
  }
  if (user.is_suspended) {
    return c.json({ error: "账号已被停用，请联系管理员" }, 403);
  }
  if (user.access_expires_at && new Date(user.access_expires_at) < new Date()) {
    return c.json({ error: "账号使用期限已过，请联系管理员" }, 403);
  }

  const token = randomToken();
  await c.env.DB.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(token, user.id, nowIso(), sessionExpiryIso())
    .run();

  return c.json({ token, user: { id: user.id, email: body.email, is_admin: !!user.is_admin, features: parseFeatures(user.features) } });
}

// The signed-in user as the server sees it now (2026-12-27). The portal calls this on load so an
// admin's change to someone's features (or admin flag) reaches an open session without re-login.
export async function handleMe(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  return c.json({ user: { id: user.id, email: user.email, is_admin: !!user.is_admin, features: user.features ?? null } });
}

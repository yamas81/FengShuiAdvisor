import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { parseFeatures, serializeFeatures } from "../lib/features";
import { hashPassword } from "../lib/crypto";

// Member management (added 2026-07-20, owner: "how do i manage all the member? i need to
// control their account eg, suspend, set expiry date, delete, update all the member
// information etc."). Supersedes the narrower POST /api/admin/promote added earlier the same
// day — promoting/demoting is now just one field on the same PATCH used for every other
// per-user admin edit, rather than its own single-purpose endpoint.

interface AdminUserRow {
  id: number;
  email: string;
  display_name: string | null;
  is_admin: number;
  is_suspended: number;
  access_expires_at: string | null;
  features: string | null;
  max_members: number;
  created_at: string;
}

function serializeUser(row: AdminUserRow) {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    isAdmin: !!row.is_admin,
    isSuspended: !!row.is_suspended,
    accessExpiresAt: row.access_expires_at,
    features: parseFeatures(row.features), // null = all features
    maxMembers: row.max_members,
    createdAt: row.created_at,
  };
}

export async function handleListUsers(c: Context<{ Bindings: Bindings }>) {
  const admin = c.get("user" as never) as AuthedUser | undefined;
  if (!admin?.is_admin) return c.json({ error: "Admin access required" }, 403);

  const { results } = await c.env.DB.prepare(
    "SELECT id, email, display_name, is_admin, is_suspended, access_expires_at, features, max_members, created_at FROM users ORDER BY created_at"
  ).all<AdminUserRow>();

  return c.json({ users: results.map(serializeUser) });
}

export async function handleUpdateUser(c: Context<{ Bindings: Bindings }>) {
  const admin = c.get("user" as never) as AuthedUser | undefined;
  if (!admin?.is_admin) return c.json({ error: "Admin access required" }, 403);

  const targetId = Number(c.req.param("id"));
  if (!Number.isInteger(targetId)) return c.json({ error: "invalid user id" }, 400);

  const body = await c.req.json<{
    display_name?: string | null;
    email?: string;
    is_admin?: boolean;
    is_suspended?: boolean;
    access_expires_at?: string | null;
    /** Feature keys (lib/features.ts), or null for all features. */
    features?: string[] | null;
    max_members?: number;
  }>();

  // Guard against an admin locking themselves out — this app has no password-reset flow,
  // so a self-inflicted lockout would need direct DB access to undo.
  if (targetId === admin.id && (body.is_admin === false || body.is_suspended === true)) {
    return c.json({ error: "不能对自己的账号取消管理员权限或停用账号" }, 400);
  }

  const existing = await c.env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(targetId).first();
  if (!existing) return c.json({ error: "用户不存在" }, 404);

  if (body.email !== undefined) {
    const dupe = await c.env.DB.prepare("SELECT id FROM users WHERE email = ? AND id != ?")
      .bind(body.email, targetId)
      .first();
    if (dupe) return c.json({ error: "该邮箱已被其他账号使用" }, 400);
  }

  const fields: string[] = [];
  const values: unknown[] = [];
  if (body.display_name !== undefined) {
    fields.push("display_name = ?");
    values.push(body.display_name);
  }
  if (body.email !== undefined) {
    fields.push("email = ?");
    values.push(body.email);
  }
  if (body.is_admin !== undefined) {
    fields.push("is_admin = ?");
    values.push(body.is_admin ? 1 : 0);
  }
  if (body.is_suspended !== undefined) {
    fields.push("is_suspended = ?");
    values.push(body.is_suspended ? 1 : 0);
  }
  if (body.access_expires_at !== undefined) {
    fields.push("access_expires_at = ?");
    values.push(body.access_expires_at);
  }

  if (body.features !== undefined) {
    try {
      fields.push("features = ?");
      values.push(serializeFeatures(body.features));
    } catch {
      return c.json({ error: "features 格式不正确" }, 400);
    }
  }

  if (body.max_members !== undefined) {
    const n = Number(body.max_members);
    if (!Number.isInteger(n) || n < 0 || n > 100) return c.json({ error: "家庭成员上限需为 0–100 的整数" }, 400);
    fields.push("max_members = ?");
    values.push(n);
  }

  if (fields.length === 0) return c.json({ error: "没有需要更新的字段" }, 400);

  values.push(targetId);
  await c.env.DB.prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();

  const updated = await c.env.DB.prepare(
    "SELECT id, email, display_name, is_admin, is_suspended, access_expires_at, features, max_members, created_at FROM users WHERE id = ?"
  )
    .bind(targetId)
    .first<AdminUserRow>();

  return c.json(serializeUser(updated!));
}

export async function handleDeleteUser(c: Context<{ Bindings: Bindings }>) {
  const admin = c.get("user" as never) as AuthedUser | undefined;
  if (!admin?.is_admin) return c.json({ error: "Admin access required" }, 403);

  const targetId = Number(c.req.param("id"));
  if (!Number.isInteger(targetId)) return c.json({ error: "invalid user id" }, 400);
  if (targetId === admin.id) return c.json({ error: "不能删除自己的账号" }, 400);

  const existing = await c.env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(targetId).first();
  if (!existing) return c.json({ error: "用户不存在" }, 404);

  // No ON DELETE CASCADE in this schema, and D1 DOES enforce FK constraints (confirmed via a
  // live test — deleting a user who'd used/created any invite_codes 500'd with
  // "FOREIGN KEY constraint failed" until this was added). Clean up every row that could
  // reference this user_id by hand, in dependency order, before deleting the user itself.
  await c.env.DB.batch([
    c.env.DB.prepare(
      "DELETE FROM chat_messages WHERE thread_id IN (SELECT id FROM chat_threads WHERE user_id = ?)"
    ).bind(targetId),
    c.env.DB.prepare("DELETE FROM chat_threads WHERE user_id = ?").bind(targetId),
    c.env.DB.prepare("DELETE FROM family_members WHERE user_id = ?").bind(targetId),
    c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId),
    c.env.DB.prepare("UPDATE invite_codes SET used_by = NULL WHERE used_by = ?").bind(targetId),
    c.env.DB.prepare("UPDATE invite_codes SET created_by = NULL WHERE created_by = ?").bind(targetId),
    c.env.DB.prepare("UPDATE users SET invited_by = NULL WHERE invited_by = ?").bind(targetId),
    c.env.DB.prepare("DELETE FROM users WHERE id = ?").bind(targetId),
  ]);

  return c.json({ deleted: true });
}

// Add a member directly by email (owner 2026-12-28: 「other than generating the code, can I add the
// member with email directly?」). The admin gets a starting password to pass on (typed, or generated
// and shown once). Nothing is emailed: the app sends no mail. Features / 家庭成员上限 start at the
// defaults (all features, 1) and are set in the same admin page afterwards.
const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyz23456789"; // no ambiguous l/i/o/0/1

function randomPassword(len = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return [...bytes].map((b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join("");
}

function checkPassword(pw: string): string | null {
  return pw.length >= 6 && pw.length <= 100 ? null : "密码需为 6–100 个字符";
}

export async function handleCreateUser(c: Context<{ Bindings: Bindings }>) {
  const admin = c.get("user" as never) as AuthedUser | undefined;
  if (!admin?.is_admin) return c.json({ error: "Admin access required" }, 403);

  const body = await c.req.json<{ email?: string; display_name?: string | null; password?: string }>();
  const email = (body.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: "请输入正确的邮箱" }, 400);
  const typed = (body.password ?? "").trim();
  const password = typed || randomPassword();
  const bad = checkPassword(password);
  if (bad) return c.json({ error: bad }, 400);

  const dupe = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (dupe) return c.json({ error: "该邮箱已有账号" }, 400);

  const result = await c.env.DB.prepare(
    "INSERT INTO users (email, password_hash, display_name, is_admin, invited_by, created_at) VALUES (?, ?, ?, 0, ?, ?)"
  )
    .bind(email, await hashPassword(password), body.display_name?.trim() || null, admin.id, new Date().toISOString())
    .run();

  const row = await c.env.DB.prepare(
    "SELECT id, email, display_name, is_admin, is_suspended, access_expires_at, features, max_members, created_at FROM users WHERE id = ?"
  )
    .bind(result.meta.last_row_id)
    .first<AdminUserRow>();
  return c.json({ user: serializeUser(row!), password });
}

/** Set a new password for a member (typed, or generated and shown once). Signs them out everywhere. */
export async function handleResetPassword(c: Context<{ Bindings: Bindings }>) {
  const admin = c.get("user" as never) as AuthedUser | undefined;
  if (!admin?.is_admin) return c.json({ error: "Admin access required" }, 403);

  const targetId = Number(c.req.param("id"));
  if (!Number.isInteger(targetId)) return c.json({ error: "invalid user id" }, 400);
  const body = await c.req.json<{ password?: string }>().catch(() => ({} as { password?: string }));
  const password = (body.password ?? "").trim() || randomPassword();
  const bad = checkPassword(password);
  if (bad) return c.json({ error: bad }, 400);

  const existing = await c.env.DB.prepare("SELECT id FROM users WHERE id = ?").bind(targetId).first();
  if (!existing) return c.json({ error: "用户不存在" }, 404);

  const stmts = [c.env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(await hashPassword(password), targetId)];
  // Keep the admin's own current session when they reset their own password.
  if (targetId !== admin.id) stmts.push(c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId));
  await c.env.DB.batch(stmts);
  return c.json({ password });
}

import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { memberBirthOrder } from "../lib/baziChart";

function nowIso() {
  return new Date().toISOString();
}

/** 家庭成员 cap (owner 2026-12-28): admin-set per user, default 1; null = no cap (admins). */
async function memberLimit(c: Context<{ Bindings: Bindings }>, user: AuthedUser): Promise<number | null> {
  if (user.is_admin) return null;
  const row = await c.env.DB.prepare("SELECT max_members FROM users WHERE id = ?").bind(user.id).first<{ max_members: number }>();
  return row?.max_members ?? 1;
}

export async function handleListMembers(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const { results } = await c.env.DB.prepare(
    "SELECT id, name, birth_datetime, is_male, is_twin_second, birth_order, is_self FROM family_members WHERE user_id = ? ORDER BY sort_order, created_at"
  )
    .bind(user.id)
    .all<{ id: number; name: string; birth_datetime: string; is_male: number; is_twin_second: number; birth_order: number | null; is_self: number }>();

  return c.json({
    limit: await memberLimit(c, user),
    members: results.map((r) => ({ id: r.id, name: r.name, birthDatetime: r.birth_datetime, isMale: !!r.is_male, birthOrder: memberBirthOrder(r), isSelf: !!r.is_self })),
  });
}

export async function handleCreateMember(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const body = await c.req.json<{ name?: string; birth_datetime?: string; is_male?: boolean; is_twin_second?: boolean; birth_order?: number }>();
  const order = memberBirthOrder({ birth_order: body.birth_order, is_twin_second: body.is_twin_second ? 1 : 0 });
  if (!body.name || !body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "name, birth_datetime, and is_male are required" }, 400);
  }
  if (Number.isNaN(new Date(body.birth_datetime).getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const limit = await memberLimit(c, user);
  if (limit !== null) {
    const { n } = (await c.env.DB.prepare("SELECT COUNT(*) AS n FROM family_members WHERE user_id = ?").bind(user.id).first<{ n: number }>())!;
    if (n >= limit) return c.json({ error: `家庭成员已达上限（${limit} 位），如需增加请联系管理员` }, 403);
  }

  const maxOrder = await c.env.DB.prepare(
    "SELECT COALESCE(MAX(sort_order), 0) as max_order FROM family_members WHERE user_id = ?"
  )
    .bind(user.id)
    .first<{ max_order: number }>();

  const result = await c.env.DB.prepare(
    "INSERT INTO family_members (user_id, name, birth_datetime, is_male, is_twin_second, birth_order, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(user.id, body.name, body.birth_datetime, body.is_male ? 1 : 0, order >= 2 ? 1 : 0, order, (maxOrder?.max_order ?? 0) + 1, nowIso())
    .run();

  return c.json({
    id: result.meta.last_row_id,
    name: body.name,
    birthDatetime: body.birth_datetime,
    isMale: body.is_male,
    birthOrder: order,
  });
}

export async function handleReorderMembers(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const body = await c.req.json<{ ids?: number[] }>();
  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    return c.json({ error: "ids (array of member ids in desired order) is required" }, 400);
  }

  await c.env.DB.batch(
    body.ids.map((id, index) =>
      c.env.DB.prepare("UPDATE family_members SET sort_order = ? WHERE id = ? AND user_id = ?").bind(
        index,
        id,
        user.id
      )
    )
  );

  return c.json({ ok: true });
}

export async function handleUpdateMember(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid member id" }, 400);

  const body = await c.req.json<{ name?: string; birth_datetime?: string; is_male?: boolean; is_twin_second?: boolean; birth_order?: number }>();
  const order = memberBirthOrder({ birth_order: body.birth_order, is_twin_second: body.is_twin_second ? 1 : 0 });
  if (!body.name || !body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "name, birth_datetime, and is_male are required" }, 400);
  }
  if (Number.isNaN(new Date(body.birth_datetime).getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const existing = await c.env.DB.prepare("SELECT id FROM family_members WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return c.json({ error: "member not found" }, 404);

  await c.env.DB.prepare("UPDATE family_members SET name = ?, birth_datetime = ?, is_male = ?, is_twin_second = ?, birth_order = ? WHERE id = ? AND user_id = ?")
    .bind(body.name, body.birth_datetime, body.is_male ? 1 : 0, order >= 2 ? 1 : 0, order, id, user.id)
    .run();

  return c.json({ id, name: body.name, birthDatetime: body.birth_datetime, isMale: body.is_male, birthOrder: order });
}

export async function handleDeleteMember(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid member id" }, 400);

  const existing = await c.env.DB.prepare("SELECT id FROM family_members WHERE id = ? AND user_id = ?")
    .bind(id, user.id)
    .first();
  if (!existing) return c.json({ error: "member not found" }, 404);

  await c.env.DB.prepare("DELETE FROM family_members WHERE id = ? AND user_id = ?").bind(id, user.id).run();
  return c.json({ ok: true });
}

// 「这是我」 (owner 2026-12-23): at most one member per user; it is the default person in 问答.
// self=false clears the flag.
export async function handleSetSelfMember(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid member id" }, 400);
  const body = await c.req.json<{ self?: boolean }>();
  const existing = await c.env.DB.prepare("SELECT id FROM family_members WHERE id = ? AND user_id = ?").bind(id, user.id).first();
  if (!existing) return c.json({ error: "member not found" }, 404);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE family_members SET is_self = 0 WHERE user_id = ?").bind(user.id),
    ...(body.self === false ? [] : [c.env.DB.prepare("UPDATE family_members SET is_self = 1 WHERE id = ? AND user_id = ?").bind(id, user.id)]),
  ]);
  return c.json({ ok: true });
}

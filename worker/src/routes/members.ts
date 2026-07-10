import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";

function nowIso() {
  return new Date().toISOString();
}

export async function handleListMembers(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const { results } = await c.env.DB.prepare(
    "SELECT id, name, birth_datetime, is_male FROM family_members WHERE user_id = ? ORDER BY created_at"
  )
    .bind(user.id)
    .all<{ id: number; name: string; birth_datetime: string; is_male: number }>();

  return c.json({
    members: results.map((r) => ({ id: r.id, name: r.name, birthDatetime: r.birth_datetime, isMale: !!r.is_male })),
  });
}

export async function handleCreateMember(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const body = await c.req.json<{ name?: string; birth_datetime?: string; is_male?: boolean }>();
  if (!body.name || !body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "name, birth_datetime, and is_male are required" }, 400);
  }
  if (Number.isNaN(new Date(body.birth_datetime).getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const result = await c.env.DB.prepare(
    "INSERT INTO family_members (user_id, name, birth_datetime, is_male, created_at) VALUES (?, ?, ?, ?, ?)"
  )
    .bind(user.id, body.name, body.birth_datetime, body.is_male ? 1 : 0, nowIso())
    .run();

  return c.json({
    id: result.meta.last_row_id,
    name: body.name,
    birthDatetime: body.birth_datetime,
    isMale: body.is_male,
  });
}

export async function handleUpdateMember(c: Context<{ Bindings: Bindings }>) {
  const user = c.get("user" as never) as AuthedUser;
  const id = Number(c.req.param("id"));
  if (Number.isNaN(id)) return c.json({ error: "invalid member id" }, 400);

  const body = await c.req.json<{ name?: string; birth_datetime?: string; is_male?: boolean }>();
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

  await c.env.DB.prepare("UPDATE family_members SET name = ?, birth_datetime = ?, is_male = ? WHERE id = ? AND user_id = ?")
    .bind(body.name, body.birth_datetime, body.is_male ? 1 : 0, id, user.id)
    .run();

  return c.json({ id, name: body.name, birthDatetime: body.birth_datetime, isMale: body.is_male });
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

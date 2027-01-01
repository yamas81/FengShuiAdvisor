// 风水第1期 「我的房子」 (owner 2027-01-01). A member's houses (D1 `houses`), the floor plan image in R2 (FLOORPLANS, key
// plans/<user>/<house>), and the computed 宅盤 reading (lib/houseReading.ts). Every query is scoped to the signed-in user;
// the image is only served through this worker, never from a public bucket URL.
import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { houseReading } from "../lib/houseReading";
import { currentLiuNianYear } from "../lib/liuNian";

type C = Context<{ Bindings: Bindings }>;
const userOf = (c: C) => c.get("user" as never) as AuthedUser;
const MAX_PLAN = 8 * 1024 * 1024;
const MAX_HOUSES = 5;
const noR2 = (c: C) => c.json({ error: "户型图上传暂未开通" }, 503);
const TYPES = ["image/png", "image/jpeg", "image/webp"];

interface HouseRow {
  id: number; user_id: number; name: string; face_deg: number; move_in_year: number | null; period: number | null;
  ti_override: number | null; resident_ids: string | null; plan_key: string | null; plan_type: string | null; overlay: string | null; updated_at: string;
  level_name?: string | null;
}
interface LevelRow { id: number; house_id: number; user_id: number; name: string; plan_key: string | null; plan_type: string | null; overlay: string | null }
const MAX_LEVELS = 4; // floors per house, the house row included (storage control)
const levelOut = (l: LevelRow) => ({ id: l.id, name: l.name, hasPlan: !!l.plan_key, overlay: l.overlay ? JSON.parse(l.overlay) : null });
const out = (r: HouseRow) => ({
  id: r.id, name: r.name, faceDeg: r.face_deg, moveInYear: r.move_in_year, period: r.period,
  ti: r.ti_override === null ? null : !!r.ti_override, residentIds: r.resident_ids ? (JSON.parse(r.resident_ids) as number[]) : [],
  hasPlan: !!r.plan_key, overlay: r.overlay ? JSON.parse(r.overlay) : null, updatedAt: r.updated_at,
  levelName: r.level_name ?? null,
});
async function own(c: C, id: string | number): Promise<HouseRow | null> {
  return c.env.DB.prepare("SELECT * FROM houses WHERE id = ? AND user_id = ?").bind(Number(id), userOf(c).id).first<HouseRow>();
}

interface HouseBody { level_name?: string; name?: string; face_deg?: number; move_in_year?: number | null; period?: number | null; ti?: boolean | null; resident_ids?: number[]; overlay?: unknown }
function check(b: HouseBody, partial: boolean): string | null {
  if (!partial && (!b.name || typeof b.face_deg !== "number")) return "name and face_deg are required";
  if (b.face_deg !== undefined && (typeof b.face_deg !== "number" || b.face_deg < 0 || b.face_deg >= 360)) return "face_deg must be 0-359.9";
  if (b.period != null && (!Number.isInteger(b.period) || b.period < 1 || b.period > 9)) return "period must be 1-9";
  if (b.move_in_year != null && (!Number.isInteger(b.move_in_year) || b.move_in_year < 1864 || b.move_in_year > 2100)) return "move_in_year out of range";
  return null;
}

export async function handleListHouses(c: C) {
  const uid = userOf(c).id;
  const { results } = await c.env.DB.prepare("SELECT * FROM houses WHERE user_id = ? ORDER BY created_at").bind(uid).all<HouseRow>();
  const { results: lv } = await c.env.DB.prepare("SELECT * FROM house_levels WHERE user_id = ? ORDER BY id").bind(uid).all<LevelRow>();
  return c.json({ houses: results.map((r) => ({ ...out(r), levels: lv.filter((l) => l.house_id === r.id).map(levelOut) })) });
}

// ── extra floors (owner 2027-01-01: 「多层楼的房子 … add new level」) ──────────────────────────────────────────────
async function ownLevel(c: C, house: HouseRow, lid: string | number) {
  return c.env.DB.prepare("SELECT * FROM house_levels WHERE id = ? AND house_id = ? AND user_id = ?").bind(Number(lid), house.id, house.user_id).first<LevelRow>();
}
export async function handleCreateLevel(c: C) {
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const b = await c.req.json<{ name?: string }>().catch(() => ({} as { name?: string }));
  const n = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM house_levels WHERE house_id = ?").bind(row.id).first<{ n: number }>();
  if ((n?.n ?? 0) + 1 >= MAX_LEVELS) return c.json({ error: `每间房子最多 ${MAX_LEVELS} 层` }, 400);
  const name = String(b.name || `${(n?.n ?? 0) + 2}楼`).slice(0, 20);
  const r = await c.env.DB.prepare("INSERT INTO house_levels (house_id, user_id, name, created_at) VALUES (?, ?, ?, ?)").bind(row.id, row.user_id, name, new Date().toISOString()).run();
  const l = await ownLevel(c, row, r.meta.last_row_id as number);
  return c.json({ level: levelOut(l!) });
}
export async function handleUpdateLevel(c: C) {
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const l = await ownLevel(c, row, c.req.param("lid")!); if (!l) return c.json({ error: "not found" }, 404);
  const b = await c.req.json<{ name?: string; overlay?: unknown }>();
  if (b.name !== undefined) await c.env.DB.prepare("UPDATE house_levels SET name = ? WHERE id = ?").bind(String(b.name).slice(0, 20) || l.name, l.id).run();
  if (b.overlay !== undefined) await c.env.DB.prepare("UPDATE house_levels SET overlay = ? WHERE id = ?").bind(b.overlay ? JSON.stringify(b.overlay) : null, l.id).run();
  return c.json({ level: levelOut((await ownLevel(c, row, l.id))!) });
}
export async function handleDeleteLevel(c: C) {
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const l = await ownLevel(c, row, c.req.param("lid")!); if (!l) return c.json({ error: "not found" }, 404);
  if (l.plan_key && c.env.FLOORPLANS) await c.env.FLOORPLANS.delete(l.plan_key);
  await c.env.DB.prepare("DELETE FROM house_levels WHERE id = ?").bind(l.id).run();
  return c.json({ ok: true });
}
export async function handleUploadLevelPlan(c: C) {
  if (!c.env.FLOORPLANS) return noR2(c);
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const l = await ownLevel(c, row, c.req.param("lid")!); if (!l) return c.json({ error: "not found" }, 404);
  const type = (c.req.header("Content-Type") ?? "").split(";")[0].trim();
  if (!TYPES.includes(type)) return c.json({ error: "请上传 PNG、JPG 或 WebP 图片" }, 400);
  const buf = await c.req.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > MAX_PLAN) return c.json({ error: "图片需小于 8 MB" }, 400);
  const key = `plans/${row.user_id}/${row.id}/${l.id}`; // same key on replace: no backups kept
  await c.env.FLOORPLANS.put(key, buf, { httpMetadata: { contentType: type } });
  await c.env.DB.prepare("UPDATE house_levels SET plan_key = ?, plan_type = ? WHERE id = ?").bind(key, type, l.id).run();
  return c.json({ ok: true });
}
export async function handleGetLevelPlan(c: C) {
  if (!c.env.FLOORPLANS) return noR2(c);
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const l = await ownLevel(c, row, c.req.param("lid")!); if (!l?.plan_key) return c.json({ error: "not found" }, 404);
  const obj = await c.env.FLOORPLANS.get(l.plan_key); if (!obj) return c.json({ error: "not found" }, 404);
  return new Response(obj.body, { headers: { "Content-Type": l.plan_type ?? "image/png", "Cache-Control": "private, max-age=300" } });
}

export async function handleCreateHouse(c: C) {
  const b = await c.req.json<HouseBody>();
  const err = check(b, false); if (err) return c.json({ error: err }, 400);
  // storage control (owner 2027-01-01): at most MAX_HOUSES per member; a replaced plan overwrites the same R2 key (no backups)
  const n = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM houses WHERE user_id = ?").bind(userOf(c).id).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_HOUSES) return c.json({ error: `每人最多 ${MAX_HOUSES} 间房子，请先删除一间` }, 400);
  const now = new Date().toISOString();
  const r = await c.env.DB.prepare(
    "INSERT INTO houses (user_id, name, face_deg, move_in_year, period, ti_override, resident_ids, overlay, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(userOf(c).id, b.name!.slice(0, 60), b.face_deg, b.move_in_year ?? null, b.period ?? null, b.ti == null ? null : b.ti ? 1 : 0,
    JSON.stringify(b.resident_ids ?? []), b.overlay ? JSON.stringify(b.overlay) : null, now, now).run();
  const row = await own(c, r.meta.last_row_id as number);
  return c.json({ house: out(row!) });
}

export async function handleUpdateHouse(c: C) {
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const b = await c.req.json<HouseBody>();
  const err = check(b, true); if (err) return c.json({ error: err }, 400);
  const set: string[] = [], vals: unknown[] = [];
  const put = (col: string, v: unknown) => { set.push(`${col} = ?`); vals.push(v); };
  if (b.name !== undefined) put("name", String(b.name).slice(0, 60));
  if (b.level_name !== undefined) put("level_name", String(b.level_name).slice(0, 20) || null);
  if (b.face_deg !== undefined) put("face_deg", b.face_deg);
  if (b.move_in_year !== undefined) put("move_in_year", b.move_in_year);
  if (b.period !== undefined) put("period", b.period);
  if (b.ti !== undefined) put("ti_override", b.ti == null ? null : b.ti ? 1 : 0);
  if (b.resident_ids !== undefined) put("resident_ids", JSON.stringify(b.resident_ids));
  if (b.overlay !== undefined) put("overlay", b.overlay ? JSON.stringify(b.overlay) : null);
  put("updated_at", new Date().toISOString());
  await c.env.DB.prepare(`UPDATE houses SET ${set.join(", ")} WHERE id = ? AND user_id = ?`).bind(...vals, row.id, row.user_id).run();
  return c.json({ house: out((await own(c, row.id))!) });
}

export async function handleDeleteHouse(c: C) {
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  if (row.plan_key && c.env.FLOORPLANS) await c.env.FLOORPLANS.delete(row.plan_key);
  const { results: lv } = await c.env.DB.prepare("SELECT * FROM house_levels WHERE house_id = ?").bind(row.id).all<LevelRow>();
  for (const l of lv) if (l.plan_key && c.env.FLOORPLANS) await c.env.FLOORPLANS.delete(l.plan_key);
  await c.env.DB.prepare("DELETE FROM house_levels WHERE house_id = ?").bind(row.id).run();
  await c.env.DB.prepare("DELETE FROM houses WHERE id = ? AND user_id = ?").bind(row.id, row.user_id).run();
  return c.json({ ok: true });
}

/** PUT raw image bytes (Content-Type image/png | image/jpeg | image/webp, at most 8 MB). */
export async function handleUploadPlan(c: C) {
  if (!c.env.FLOORPLANS) return noR2(c);
  const row = await own(c, c.req.param("id")!); if (!row) return c.json({ error: "not found" }, 404);
  const type = (c.req.header("Content-Type") ?? "").split(";")[0].trim();
  if (!TYPES.includes(type)) return c.json({ error: "请上传 PNG、JPG 或 WebP 图片" }, 400);
  const buf = await c.req.arrayBuffer();
  if (buf.byteLength === 0 || buf.byteLength > MAX_PLAN) return c.json({ error: "图片需小于 8 MB" }, 400);
  const key = `plans/${row.user_id}/${row.id}`;
  await c.env.FLOORPLANS.put(key, buf, { httpMetadata: { contentType: type } });
  await c.env.DB.prepare("UPDATE houses SET plan_key = ?, plan_type = ?, updated_at = ? WHERE id = ?").bind(key, type, new Date().toISOString(), row.id).run();
  return c.json({ ok: true });
}

export async function handleGetPlan(c: C) {
  const row = await own(c, c.req.param("id")!); if (!row?.plan_key) return c.json({ error: "not found" }, 404);
  if (!c.env.FLOORPLANS) return noR2(c);
  const obj = await c.env.FLOORPLANS.get(row.plan_key);
  if (!obj) return c.json({ error: "not found" }, 404);
  return new Response(obj.body, { headers: { "Content-Type": row.plan_type ?? "image/png", "Cache-Control": "private, max-age=300" } });
}

/** The 宅盤 reading. Either a saved house (house_id) or ad-hoc values (face_deg, move_in_year / period), for a 流年. */
export async function handleHouseChart(c: C) {
  const b = await c.req.json<{ house_id?: number; face_deg?: number; move_in_year?: number; period?: number; ti?: boolean | null; year?: number; resident_ids?: number[] }>();
  let face = b.face_deg, moveIn = b.move_in_year, period = b.period, ti = b.ti ?? undefined, ids = b.resident_ids;
  if (b.house_id) {
    const row = await own(c, b.house_id); if (!row) return c.json({ error: "not found" }, 404);
    face = row.face_deg; moveIn = row.move_in_year ?? undefined; period = row.period ?? undefined;
    ti = row.ti_override === null ? undefined : !!row.ti_override; ids = ids ?? (row.resident_ids ? JSON.parse(row.resident_ids) : []);
  }
  if (typeof face !== "number" || face < 0 || face >= 360) return c.json({ error: "face_deg must be 0-359.9" }, 400);
  const year = b.year ?? currentLiuNianYear();
  let residents: { name: string; birthDatetime: string; isMale: boolean }[] = [];
  if (ids?.length) {
    const q = ids.slice(0, 10).map(() => "?").join(",");
    const { results } = await c.env.DB.prepare(`SELECT name, birth_datetime, is_male FROM family_members WHERE user_id = ? AND id IN (${q})`)
      .bind(userOf(c).id, ...ids.slice(0, 10)).all<{ name: string; birth_datetime: string; is_male: number }>();
    residents = results.map((r) => ({ name: r.name, birthDatetime: r.birth_datetime, isMale: !!r.is_male }));
  }
  return c.json(houseReading({ faceDeg: face, moveInYear: moveIn, period, ti, year, residents }));
}

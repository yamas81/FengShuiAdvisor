// 风水第1期 「我的房子」 (owner 2027-01-01). A member's houses (D1 `houses`), the floor plan image in R2 (FLOORPLANS, key
// plans/<user>/<house>), and the computed 宅盤 reading (lib/houseReading.ts). Every query is scoped to the signed-in user;
// the image is only served through this worker, never from a public bucket URL.
import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { houseReading, type HouseReading } from "../lib/houseReading";
import { CHAT_MODEL, generateWithQwen } from "../lib/ragGenerate";
import { sha, parseSections } from "./baziReport";
import { langOf, L, ENGLISH_ANSWER } from "../lib/lang";
import { currentLiuNianYear } from "../lib/liuNian";
import { monthlyLayout, layoutAt, type MonthlyLayout } from "../lib/monthlyLayout";
import { EXTERIOR_CATALOG, exteriorFacts, type ExteriorAnswers } from "../lib/exterior";
import { memberBirthOrder } from "../lib/baziChart";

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

const PALACE_NAME_ZH: Record<number, string> = { 1: "坎（北）", 2: "坤（西南）", 3: "震（東）", 4: "巽（東南）", 6: "乾（西北）", 7: "兌（西）", 8: "艮（東北）", 9: "離（南）" };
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
type ChartBody = { house_id?: number; face_deg?: number; move_in_year?: number; period?: number; ti?: boolean | null; year?: number; resident_ids?: number[] };
/** the 宅盤 reading for a saved house (or loose numbers); a string is an error message */
async function readingFor(c: C, b: ChartBody): Promise<{ reading: HouseReading; name: string; env?: HouseEnvRow; levelQue?: string[] } | { error: string; status: 400 | 404 }> {
  let face = b.face_deg, moveIn = b.move_in_year, period = b.period, ti = b.ti ?? undefined, ids = b.resident_ids, name = "";
  let env: HouseEnvRow | undefined, levelQue: string[] | undefined;
  if (b.house_id) {
    const row = await own(c, b.house_id); if (!row) return { error: "not found", status: 404 };
    face = row.face_deg; moveIn = row.move_in_year ?? undefined; period = row.period ?? undefined; name = row.name;
    try { env = row.overlay ? (JSON.parse(row.overlay) as { env?: HouseEnvRow }).env : undefined; } catch { env = undefined; }
    // 缺角 of the extra floors that have their own list (the first floor's is in env, via exteriorFacts)
    const { results: lv } = await c.env.DB.prepare("SELECT name, overlay FROM house_levels WHERE house_id = ? ORDER BY id").bind(row.id).all<{ name: string; overlay: string | null }>();
    levelQue = lv.flatMap((l) => {
      let q: unknown; try { q = l.overlay ? (JSON.parse(l.overlay) as { env?: { que?: unknown } } | null)?.env?.que : undefined; } catch { q = undefined; }
      if (!Array.isArray(q)) return [];
      const dirs = q.filter((n): n is number => typeof n === "number" && n !== 5 && !!PALACE_NAME_ZH[n]).map((n) => PALACE_NAME_ZH[n]);
      return [`${l.name}：${dirs.length ? "缺 " + dirs.join("、") : "不缺角"}`];
    });
    ti = row.ti_override === null ? undefined : !!row.ti_override; ids = ids ?? (row.resident_ids ? JSON.parse(row.resident_ids) : []);
  }
  if (typeof face !== "number" || face < 0 || face >= 360) return { error: "face_deg must be 0-359.9", status: 400 };
  const year = b.year ?? currentLiuNianYear();
  let residents: { name: string; birthDatetime: string; isMale: boolean; birthOrder: number }[] = [];
  if (ids?.length) {
    const q = ids.slice(0, 10).map(() => "?").join(",");
    const { results } = await c.env.DB.prepare(`SELECT name, birth_datetime, is_male, birth_order, is_twin_second FROM family_members WHERE user_id = ? AND id IN (${q})`)
      .bind(userOf(c).id, ...ids.slice(0, 10)).all<{ name: string; birth_datetime: string; is_male: number; birth_order: number | null; is_twin_second: number | null }>();
    residents = results.map((r) => ({ name: r.name, birthDatetime: r.birth_datetime, isMale: !!r.is_male, birthOrder: memberBirthOrder(r) }));
  }
  return { reading: houseReading({ faceDeg: face, moveInYear: moveIn, period, ti, year, residents }), name, env, levelQue };
}
/** the member's answers about the outside (布局总览 questions + 居家外局), kept in the house row's overlay */
type HouseEnvRow = ExteriorAnswers & { lm?: number | "none" | "unk"; wg?: "in" | "out" | "none" | "unk" };

/** 居家外局 catalogue (lib/exterior.ts): the 四獸 options, combinations and checklist, own words with page refs */
export function handleExteriorCatalog(c: C) {
  return c.json(EXTERIOR_CATALOG, 200, { "Cache-Control": "private, max-age=3600" });
}

export async function handleHouseChart(c: C) {
  const r = await readingFor(c, await c.req.json<ChartBody>());
  if ("error" in r) return c.json({ error: r.error }, r.status);
  return c.json(r.reading);
}

// 问 AI about one house (owner 2027-01-01): the chart is recomputed here and the model gets only a fact sheet of computed
// results (宅盤, palace readings, remedies, this year's marks, residents' good directions, the month's 好日子布局).
// It explains, never calculates (same rule as 八字 白話詳解 / 奇門 chat). No handout text is sent.
function houseFacts(name: string, r: HouseReading, year: number, ml: MonthlyLayout, env?: HouseEnvRow, levelQue?: string[]): string {
  const out: string[] = [];
  out.push(`房子：${name || "（未命名）"}；${r.period}運 ${r.sit}山${r.face}向（${r.faceDeg}°）；現在是${r.nowPeriod}運；查詢流年 ${year}。`);
  if (r.patterns.length) out.push(`格局：${r.patterns.join("、")}。`);
  if (r.centreFive) out.push(r.centreFive.exempt
    ? `中宮${r.centreFive.role}5：${r.centreFive.exempt}，不用化。`
    : `中宮${r.centreFive.role}5（伏吟/反吟）：必須化，太極中心埋龍銀一枚加 60 個銅錢，庚日或辛日做，永久。`);
  out.push(`現在最旺：錢財在 ${r.bestMoney.join("、") || "無"}；人丁在 ${r.bestPeople.join("、") || "無"}。`);
  for (const p of r.palaces) {
    out.push(`【${p.name}宮 ${p.dir}】山星${p.mountain} 向星${p.water} 運星${p.run} 年星${p.year}；${p.tone === "good" ? "吉" : p.tone === "bad" ? "要化解" : "普通"}。長期：${p.lines.join(" ")}${p.yearLines.length ? " 今年：" + p.yearLines.join(" ") : ""}`
      + (p.goodFor.length ? ` 對 ${p.goodFor.join("、")} 是吉方。` : "")
      + (p.remedies.length ? ` 化解/催旺：${p.remedies.map((x) => (x.scope === "year" ? "（今年）" : "（長期）") + x.zh).join(" ")}` : "")
      + (p.yearTips.length ? ` 今年星組提醒：${p.yearTips.map((t) => t.replace(/（p\.\d+）/, "")).join(" ")}` : "")
      + (p.yearPutAway.length ? ` 今年先收起：${p.yearPutAway.join(" ")}` : "")
      + (p.pairTips.length ? ` 星組提醒：${p.pairTips.map((t) => t.replace(/（p\.\d+）/, "")).join(" ")}` : ""));
  }
  out.push(`${r.dragon.period}運大金龍在${r.dragon.name}宮（${r.dragon.dir}）；用活水或開門窗納氣引進來，主財，可用整個運。`
    + r.dragon.spots.map((d) => ` ${d.kind}${d.mountain}山（${d.dir}）：${d.noteZh}`).join(""));
  out.push(`城門訣（${r.chengMen.period}運，${r.chengMen.face}向 ${r.chengMen.yuan}）：` + r.chengMen.gates.map((g) =>
    `${g.name}宮（${g.dir}）${g.kind}${g.ok ? `可用，在${g.mountain}山放水、開門或外門收氣${g.houseFive ? "（但宅盤這裡有五黃，不宜放水，用門收氣）" : ""}${g.palace === r.zhengLing.zheng ? "（這一宮也是正神方，用門收氣，不放水）" : ""}${g.yearFive ? "（今年五黃到這裡，今年先不要動工）" : ""}` : "這一運不旺，不用"}`).join("；") + "。");
  out.push(`三元納氣（${r.naQi.period}運，${r.naQi.yuan}）：得運的氣在${r.naQi.good.map((n) => PALACE_NAME_ZH[n]).join("、")}，這些方向的門窗宜開、不宜見水；失運的氣在${r.naQi.bad.map((n) => PALACE_NAME_ZH[n]).join("、")}，這些方向的門窗少開，見水反而好。雙龍之氣：${r.naQi.pairs.map(([a, b]) => `${PALACE_NAME_ZH[a]}+${PALACE_NAME_ZH[b]}`).join("、")} 同時有門窗更好。看一個房間：站在床（心口位置）、書桌、沙發主位、神位或灶的位置，看門窗在哪個方向；通到屋外的門窗是外氣（事業、錢財，力量大），通到屋內的是內氣（家庭、婚姻）。`);
  out.push(`龍門八局（坐${r.longMen.sit}）：` + r.longMen.palaces.map((x) => `${x.key}在${PALACE_NAME_ZH[x.palace]}（${x.want === "來" ? "宜來水" : "水宜去"}${x.houseFive && x.want === "來" ? "，但宅盤這裡有五黃，不宜放水" : ""}）`).join("、")
    + `；庫池在${r.longMen.kuChi.mountain}山（可放聚寶盆或水）；水口（水流走的方向）${r.longMen.shuiKou.map((k) => k.mountain).join("")}；曜煞山 ${r.longMen.yao.map((y) => `${y.kind}${y.mountain}`).join("、")}（這些方向不要有尖角、高壓電纜、枯木、怪東西）。`);
  out.push(`五鬼運財（${r.wuGui.face}向，${r.wuGui.pairName}）：巨門財水從${r.wuGui.juMen.map((m) => m.mountain).join("、")}山來（路、走廊、電梯或屋內魚缸在這些方向；水只許來不許去）；五鬼來龍在${r.wuGui.dragon.map((m) => m.mountain).join("、")}山（這邊有靠、較高就是全局，只有巨門水是半局）。`);
  out.push(`正零神（${r.zhengLing.period}運）：正神在${PALACE_NAME_ZH[r.zhengLing.zheng]}（宜高樓、實地，不宜見水），零神在${PALACE_NAME_ZH[r.zhengLing.ling]}（宜見水、空曠、走動）。`);
  for (const res of r.residents) out.push(`住戶 ${res.name}：命卦 ${res.gua}；本命財位 ${res.wealth.cai.join("")}（擇一：財位或祿位，放保險箱或聚寶盆，不放水）；祿位 ${res.wealth.lu}；大財庫 ${res.wealth.vaults.map((v) => v.branch).join("")}${res.wealth.ownVault.length ? "（八字已有，不用再擺）" : "（八字沒有，可在那裡放 " + res.wealth.vaults.map((v) => v.object).join("／") + "）"}。`);
  if (ml.picks.length) {
    out.push(`本月（${ml.year}年${ml.month}月）好日子布局（奇門短期布局，放約兩星期；方位和物品已算好）：`);
    for (const p of ml.picks) out.push(`- ${p.date} ${String(p.hour).padStart(2, "0")}:00-${String(p.hour + 1).padStart(2, "0")}:59，方位 ${p.dir}；${p.purposeZh}；物品任選兩樣：${p.items.map((i) => i.zh).join("／")}。`);
  }
  if (env?.lm !== undefined && env.lm !== "unk") out.push(env.lm === "none" ? "屋外看不到明顯的水路（住戶回答）。" : `屋外的路或水主要從${PALACE_NAME_ZH[env.lm as number]}來（住戶回答）。`);
  if (env?.wg && env.wg !== "unk") out.push(`巨門方（五鬼運財）外面：${env.wg === "in" ? "有路或水朝家裡來（可用五鬼運財）" : env.wg === "out" ? "路或水從家裡流走（不可做五鬼運財，也不要在這方放水）" : "沒有路也沒有水（只能半局）"}（住戶回答）。`);
  out.push(...exteriorFacts(env));
  if (levelQue?.length) out.push(`各樓層缺角不同：上面若有「缺角」，說的是第一層；${levelQue.join("；")}。缺角的那一層不要建議在那一方擺東西，沒缺的樓層照擺。`);
  out.push("化解原則：只用相生、相泄，不用相克。");
  return out.join("\n");
}

export async function handleHouseChat(c: C) {
  const b = await c.req.json<ChartBody & { messages?: { role: string; content: string }[] }>().catch(() => ({}) as ChartBody & { messages?: { role: string; content: string }[] });
  const lang = langOf(c);
  const msgs = (b.messages ?? []).filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-12);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return c.json({ error: "messages must end with a user question" }, 400);
  const r = await readingFor(c, { house_id: b.house_id, year: b.year });
  if ("error" in r) return c.json({ error: r.error }, r.status);
  const now = new Date();
  const facts = houseFacts(r.name, r.reading, b.year ?? currentLiuNianYear(), monthlyLayout(now.getFullYear(), now.getMonth() + 1), r.env, r.levelQue);
  const system = `你是家居風水助手。只根據下面「房子事實」回答使用者關於這間房子的問題，用親切的白話中文（簡體），先說結論，再說為什麼、具體怎麼擺。
規則：不可改動或新增結論，不可自己重新排盤、推算飛星或引用其他流派的規則，不可提到講義、課程、老師或軟體名稱。事實裡沒有的就直說不知道，建議請專業人士到現場看。
化解只能用事實裡寫的方法（相生、相泄），不要建議相克的東西。術語要先解釋成白話；吉凶的說法要溫和，提醒「僅供參考」。回答 150 到 400 字。` + (lang === "en" ? ENGLISH_ANSWER : "");
  const convo = msgs.map((m) => `${m.role === "user" ? "使用者" : "助手"}：${m.content.slice(0, 1500)}`).join("\n");
  const user = `房子事實（系統計算）：\n${facts}\n\n對話：\n${convo}\n\n請回答最後一個問題。`;
  try {
    const text = (await generateWithQwen(c, system, user, 4000)).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!text) return c.json({ error: L(lang, "AI 暫時沒有回應，請稍後再試", "The AI didn't respond. Please try again in a moment.") }, 502);
    return c.json({ text });
  } catch (err) {
    console.error("house-chat AI failed", err);
    return c.json({ error: L(lang, "AI 暫時無法使用，請稍後再試", "The AI isn't available right now. Please try again later.") }, 502);
  }
}

// 每月好日子布局 (owner 2027-01-01): the month's best 奇門 布局 dates (lib/monthlyLayout.ts). year/month default to today.
export async function handleMonthlyLayout(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ year?: number; month?: number; date?: string; branch?: number }>().catch(() => ({}) as { year?: number; month?: number; date?: string; branch?: number });
  // the teacher's own date + 時辰 (owner 2027-01-01: his day choice can't be reproduced, so members type it in)
  if (body.date !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !Number.isInteger(body.branch) || body.branch! < 0 || body.branch! > 11) return c.json({ error: "date YYYY-MM-DD, branch 0-11" }, 400);
    return c.json({ at: layoutAt(body.date, body.branch!) });
  }
  const now = new Date();
  const year = body.year ?? now.getFullYear(), month = body.month ?? now.getMonth() + 1;
  if (!Number.isInteger(year) || year < 1925 || year > 2099 || !Number.isInteger(month) || month < 1 || month > 12) return c.json({ error: "year 1925-2099, month 1-12" }, 400);
  return c.json(monthlyLayout(year, month));
}

// ── 风水报告 AI boxes (owner 2027-01-02 「加 AI 白话框」) ──
// Same rule as 问 AI: the chart is recomputed here and the model gets only computed facts; it explains, never calculates.
// `extra` = the portal's 布局总览 / 房间检查 verdicts (computed in the browser from the plan marks), capped. Cached in D1
// `translations` (lang zh-house-report) by the facts' hash, so a reprint shows the same text.
const HR_RULES = `必須遵守：
1. 只能用下面「房子事實」裡的內容，不可更改、增加或質疑任何結論，不可自己排盤、推算飛星，不可引用其他流派。
2. 不要提到「軟件」「系統」「程式」「計算」「講義」「課程」「老師」或書名頁碼。直接對讀者說「你家……」「你……」。
3. 化解只能用事實裡寫的方法。不給醫療、投資、法律的確定建議；語氣溫和、正面、實在，吉凶說法要溫和。
4. 少用術語：山星說「人丁健康星」，向星說「錢財星」，五黃說「病氣、災氣」；方位用東南西北。
5. 只回覆一個 JSON 物件，不要 markdown 圍欄，不要其他文字。使用繁體中文。`;
const HR_PROMPTS = {
  overview: `你替一份家居風水報告寫第 2 頁的「白話解讀」，讀者不懂風水。
${HR_RULES}
格式：{"sections":[["這個家的底子","…"],["最好的位置","…"],["要先處理的","…"],["一句話","…"]]}，小標題照抄，每段 2 至 4 句，最後一段一句話，全文約 250 至 400 字。`,
  summary: `你替一份家居風水報告寫最後的「寫給你的白話總結」，讀者不懂風水。
${HR_RULES}
格式：{"sections":[["這個家適合怎麼住","…"],["錢財","…"],["健康和家人","…"],["今年要留意的","…"],["一句話送給你","…"]]}，小標題照抄，每段 2 至 4 句，最後一段一句話。`,
} as const;

export async function handleHouseReportAi(c: C) {
  const b = await c.req.json<{ house_id?: number; year?: number; part?: string; extra?: string }>().catch(() => ({}) as { house_id?: number; year?: number; part?: string; extra?: string });
  if (!b.house_id || !b.part || !(b.part in HR_PROMPTS)) return c.json({ error: "house_id and part (overview | summary) are required" }, 400);
  const part = b.part as keyof typeof HR_PROMPTS;
  const year = b.year ?? currentLiuNianYear();
  const r = await readingFor(c, { house_id: b.house_id, year });
  if ("error" in r) return c.json({ error: r.error }, r.status);
  const now = new Date();
  const extra = typeof b.extra === "string" ? b.extra.slice(0, 3000) : "";
  const facts = houseFacts(r.name, r.reading, year, monthlyLayout(now.getFullYear(), now.getMonth() + 1), r.env, r.levelQue) + (extra ? `\n布局總覽與房間檢查（根據戶型圖上的標記）：\n${extra}` : "");
  const key = `house-report:${part}:v1:${await sha(facts)}`;
  try {
    const row = await c.env.DB.prepare("SELECT body FROM translations WHERE key = ? AND lang = 'zh-house-report'").bind(key).first<{ body: string }>();
    if (row) return c.json({ sections: JSON.parse(row.body), cached: true });
  } catch { /* table missing → generate without caching */ }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const sections = parseSections(await generateWithQwen(c, HR_PROMPTS[part], `房子事實（系統計算）：\n${facts}`, 3000));
      if (!sections) continue;
      try {
        await c.env.DB.prepare("INSERT OR REPLACE INTO translations (key, lang, body, model) VALUES (?, 'zh-house-report', ?, ?)")
          .bind(key, JSON.stringify(sections), CHAT_MODEL).run();
      } catch { /* cache write is best effort */ }
      return c.json({ sections, cached: false });
    } catch (e) {
      console.error("house-report-ai failed", e);
    }
  }
  return c.json({ sections: null, error: "AI 暫時無法生成這一段，請稍後重新打開報告。" });
}

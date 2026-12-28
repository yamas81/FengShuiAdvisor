// English for course-derived prose (owner 2026-12-28: 「AI translate + cache」).
// Hand-written English for course text would put more course-derived text into git (constraint #2/#3), so
// long course prose (e.g. the 60 日柱直斷 profiles) is translated by the Workers AI chat model on first view
// and cached in D1 `translations` (migration 2026-12-28_translations.sql). The text stays inside Cloudflare,
// as it already does for the 问答 chat. The key includes a hash of the Chinese, so editing the source
// re-translates automatically.
import type { Context } from "hono";
import type { Bindings } from "../types";
import { CHAT_MODEL } from "./ragGenerate";

export type Fields = Record<string, string | string[]>;

const SYSTEM = `You translate Chinese BaZi (Four Pillars) reading text into English for ordinary readers.
Write natural, warm, fluent English, as a native speaker would say it to a friend: say what each sentence MEANS in
everyday words, never word for word. Avoid technical BaZi terms (Ten Gods such as "Rob Wealth" or "Seven Killings",
pillar/stem/branch, clash/punishment/combination names, stage names): say what it means for the person's life instead,
naming people where the text does (partner, children, colleagues, parents, friends, staff, bosses). Keep the meaning, tone and level of detail; don't add advice, facts or
predictions, and don't drop any point. Keep each list item short (a few words). No Chinese characters in the
output. Renderings: 木 Wood, 火 Fire, 土 Earth, 金 Metal, 水 Water; 日主 Day Master; 用神 favorable element; 桃花 Peach
Blossom (romance); 貴人 helpful people; 驛馬 Travel Star; 文昌 Study Star; 十天干/地支 characters: give the pinyin of
a stem or branch plus its element or animal when it matters, e.g. "Jia (Wood)", "Zi (Rat)"; 沐浴 the "bath" stage;
官 authority / career; 財 wealth; 食傷 talent; 印 support; 比劫 peers.
Answer with ONE JSON object only (no markdown fence, no comments), with exactly the same keys as the input.
A string stays a string (empty stays empty); a list stays a list with the same number of items, in the same order.`;

async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const CJK = /[一-鿿]/;

function valid(src: Fields, out: unknown): out is Fields {
  if (!out || typeof out !== "object") return false;
  const o = out as Record<string, unknown>;
  for (const [k, v] of Object.entries(src)) {
    const t = o[k];
    if (Array.isArray(v)) {
      if (!Array.isArray(t) || t.length !== v.length || t.some((x) => typeof x !== "string" || CJK.test(x))) return false;
    } else if (typeof t !== "string" || (v !== "" && !t.trim()) || CJK.test(t)) return false;
  }
  return true;
}

function parseJson(raw: string): unknown {
  const s = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

/** English for `fields`, from the D1 cache or the model (two tries). Null if the model fails; never throws. */
export async function cachedEnglish(c: Context<{ Bindings: Bindings }>, keyPrefix: string, fields: Fields): Promise<Fields | null> {
  const src = JSON.stringify(fields);
  const key = `${keyPrefix}:p2:${await sha(src)}`; // p2 = no-jargon prompt (2026-12-29)
  try {
    const row = await c.env.DB.prepare("SELECT body FROM translations WHERE key = ? AND lang = 'en'").bind(key).first<{ body: string }>();
    if (row) return JSON.parse(row.body) as Fields;
  } catch { /* table missing → translate without caching */ }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = (await c.env.AI.run(CHAT_MODEL, {
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: src }],
        max_tokens: 4000,
        reasoning_effort: "low",
      } as any)) as { choices?: { message?: { content?: string } }[] };
      const out = parseJson(res.choices?.[0]?.message?.content ?? "");
      if (!valid(fields, out)) continue;
      const clean: Fields = {};
      for (const k of Object.keys(fields)) clean[k] = (out as Fields)[k];
      try {
        await c.env.DB.prepare("INSERT OR REPLACE INTO translations (key, lang, body, model) VALUES (?, 'en', ?, ?)")
          .bind(key, JSON.stringify(clean), CHAT_MODEL).run();
      } catch { /* cache write is best effort */ }
      return clean;
    } catch { /* model error → retry once */ }
  }
  return null;
}

// ── Per-string cache (owner 2026-12-28: 「use AI translate for the remaining paragraphs too」) ──
// For the prose the worker writes into a chart result (財富/事業宮, 財庫, 子女宮, 健康, 貴人, 格局 …). Each distinct
// Chinese string is translated once and cached under `s:<hash>`; most come from fixed tables, so after the
// first few charts almost everything is a cache hit. Callers pass strings the worker computed itself, never
// text sent by the client.
const STR_SYSTEM = `${SYSTEM.split("\nAnswer with ONE JSON object")[0]}
These are separate snippets from one person's chart reading (labels, short notes or sentences). Translate each on its
own. Keep a label short, like a label. Answer with ONE JSON array of strings only (no markdown fence), the same length
and order as the input array.`;

const CHUNK = 40;

async function translateChunk(c: Context<{ Bindings: Bindings }>, items: string[]): Promise<(string | null)[]> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = (await c.env.AI.run(CHAT_MODEL, {
        messages: [{ role: "system", content: STR_SYSTEM }, { role: "user", content: JSON.stringify(items) }],
        max_tokens: 6000,
        reasoning_effort: "low",
      } as any)) as { choices?: { message?: { content?: string } }[] };
      const raw = (res.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "");
      const a = raw.indexOf("["), b = raw.lastIndexOf("]");
      if (a < 0 || b <= a) continue;
      const out = JSON.parse(raw.slice(a, b + 1)) as unknown;
      if (!Array.isArray(out) || out.length !== items.length) continue;
      return out.map((x) => (typeof x === "string" && x.trim() && !CJK.test(x) ? x.trim() : null));
    } catch { /* retry once */ }
  }
  return items.map(() => null);
}

/** zh → en for each string (cache first, then the model in parallel chunks). Strings that fail are left out. */
export async function cachedEnglishStrings(c: Context<{ Bindings: Bindings }>, strings: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(strings)];
  const keyOf = new Map<string, string>();
  for (const s of uniq) keyOf.set(s, `s2:${await sha(s)}`); // s2 = no-jargon prompt (2026-12-29)
  const out: Record<string, string> = {};
  const byKey = new Map([...keyOf].map(([s, k]) => [k, s]));
  const keys = [...byKey.keys()];
  try {
    for (let i = 0; i < keys.length; i += 90) {
      const part = keys.slice(i, i + 90);
      const rows = await c.env.DB.prepare(`SELECT key, body FROM translations WHERE lang = 'en' AND key IN (${part.map(() => "?").join(",")})`)
        .bind(...part).all<{ key: string; body: string }>();
      for (const r of rows.results ?? []) out[byKey.get(r.key)!] = JSON.parse(r.body) as string;
    }
  } catch { /* no cache table → translate everything */ }
  const missing = uniq.filter((s) => !(s in out));
  const chunks: string[][] = [];
  for (let i = 0; i < missing.length; i += CHUNK) chunks.push(missing.slice(i, i + CHUNK));
  const results = await Promise.all(chunks.map((ch) => translateChunk(c, ch)));
  const fresh: [string, string][] = [];
  chunks.forEach((ch, ci) => ch.forEach((s, i) => { const t = results[ci][i]; if (t) { out[s] = t; fresh.push([s, t]); } }));
  if (fresh.length) {
    try {
      await c.env.DB.batch(fresh.map(([s, t]) =>
        c.env.DB.prepare("INSERT OR REPLACE INTO translations (key, lang, body, model) VALUES (?, 'en', ?, ?)")
          .bind(keyOf.get(s)!, JSON.stringify(t), CHAT_MODEL)));
    } catch { /* best effort */ }
  }
  return out;
}

/** Prose fields of the 八字全解 / 財富 results; keep in step with PROSE_KEYS in portal/src/lib/proseEn.ts
 *  (plus object / quadrant / name, which the portal shows through wx()). */
export const PROSE_KEYS = new Set([
  "detail", "meaning", "reason", "reasons", "description", "starLabel", "benefactorType",
  "metaphor", "label", "archetype", "traits", "hiddenTalents", "valueCreationMethod", "valueFocus", "businessType",
  "risk", "pattern", "income", "warnings", "compassHowTo", "fear", "pursuit", "note", "negative", "action", "examples",
  "riskFlags", "healthyFlags", "region", "emotion", "foods", "ailments", "organs", "taste", "area", "condition",
  "presenceFlags", "palaceClashes", "quadrantDetail", "hourPillarDetail", "luckCycleDetail",
  "successLooksLike", "failureLooksLike", "successTraits", "failureTraits",
  "object", "quadrant", "name",
]);

/** Strings with Chinese in them found under the given keys (strings or string lists), walking an object. */
export function chineseStrings(v: unknown, keys: Set<string>, acc: string[] = []): string[] {
  const take = (x: unknown) => {
    if (typeof x === "string") { if (CJK.test(x)) acc.push(x); }
    else if (Array.isArray(x)) x.forEach((y) => (typeof y === "string" ? take(y) : chineseStrings(y, keys, acc)));
    else chineseStrings(x, keys, acc);
  };
  if (Array.isArray(v)) v.forEach((x) => chineseStrings(x, keys, acc));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) (keys.has(k) ? take(x) : chineseStrings(x, keys, acc));
  return acc;
}

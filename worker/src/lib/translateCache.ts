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
everyday words, never word for word. Keep the meaning, tone and level of detail; don't add advice, facts or
predictions, and don't drop any point. Keep each list item short (a few words). No Chinese characters in the
output. Renderings: 木 Wood, 火 Fire, 土 Earth, 金 Metal, 水 Water; 日主 Day Master; 用神 helpful element; 桃花 Peach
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
  const key = `${keyPrefix}:${await sha(src)}`;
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

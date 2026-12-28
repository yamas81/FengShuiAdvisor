import type { Context } from "hono";

// Chinese / English (owner 2026-12-28). The portal sends X-Lang: en | zh on every request.
// Owner: the English must read naturally, not as a word-for-word translation.
export type Lang = "zh" | "en";

export function langOf(c: Context): Lang {
  return c.req.header("X-Lang") === "en" ? "en" : "zh";
}

/** Pick by language. */
export const L = (lang: Lang, zh: string, en: string) => (lang === "en" ? en : zh);

/**
 * Appended to every AI system prompt when the reader chose English. It overrides any "write in
 * Chinese" rule earlier in the prompt; the facts and excerpts stay in Chinese and the model translates.
 */
export const ENGLISH_ANSWER = `

LANGUAGE (this overrides any language rule above): the reader chose English. Write the whole answer in
natural, warm, fluent English, as a native speaker would explain it to a friend, not a word-for-word
translation of the Chinese facts. Say what each idea means for this person in everyday words, never the technical term
(owner 2026-12-29: no jargon in explanations, e.g. say "you work well with your staff", not "the hour stem combines
with the day stem"). No Chinese characters and no pinyin terms in the text. Use these renderings: 木 Wood, 火 Fire, 土 Earth, 金 Metal, 水 Water; 用神 favorable element;
身強/身弱 strong/weak self; 大運 ten-year luck period; 流年 the year's influence; 太歲 the Tai Sui (the year's ruling
star); 五黃 the 5 Yellow bad-luck star; 吉方 lucky direction; 命卦 Profile Type (e.g. "Profile Type: 1 (White Life Star · Kan)"); 三煞 the Three Killings (theft, disaster, injury,
financial loss); 歲破 the Year Breaker (wealth loss, obstacles, illness); 禍害 Harmful; 六煞 Disputes & Entanglements. Headings and any closing summary line are in English too
(a line that the Chinese rules start with 「一句話總結：」 starts with "In a nutshell:"). If the instructions ask for a
line starting with 「【对你来说】」, keep that exact marker unchanged at the start of the line, then continue in English.`;

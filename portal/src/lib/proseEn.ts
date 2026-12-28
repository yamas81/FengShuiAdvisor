import { isEn } from "./i18n";

// English for the prose the worker writes into 八字全解 / 財富 results (owner 2026-12-28: AI translate + cache).
// The worker's /api/tools/bazi-prose-en returns a zh → en map; localizeProse() swaps the strings under the
// prose keys below. Keys the portal compares or looks up (type, nature, name, pillar, object, god …) are left
// alone; show those through wx() where they are displayed.
let MAP: Record<string, string> = {};

export function setProseMap(m: Record<string, string>) {
  MAP = { ...MAP, ...m };
}

/** The English for a worker string, if we have one (English mode only). */
export const wx = (s: string): string => (isEn ? MAP[s] ?? s : s);

const PROSE_KEYS = new Set([
  "detail", "meaning", "reason", "reasons", "description", "starLabel", "benefactorType",
  "metaphor", "label", "archetype", "traits", "hiddenTalents", "valueCreationMethod", "valueFocus", "businessType",
  "risk", "pattern", "income", "warnings", "compassHowTo", "fear", "pursuit", "note", "negative", "action", "examples",
  "riskFlags", "healthyFlags", "region", "emotion", "foods", "ailments", "organs", "taste", "area", "condition",
  "presenceFlags", "palaceClashes", "quadrantDetail", "hourPillarDetail", "luckCycleDetail",
  "successLooksLike", "failureLooksLike", "successTraits", "failureTraits",
]);

function swap(v: unknown): unknown {
  if (typeof v === "string") return MAP[v] ?? v;
  if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? MAP[x] ?? x : localize(x)));
  return localize(v);
}

function localize(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(localize);
  if (!v || typeof v !== "object") return v;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = PROSE_KEYS.has(k) ? swap(x) : localize(x);
  return out;
}

/** A copy of a worker result with its prose in English (no-op in Chinese). */
export function localizeProse<T>(v: T): T {
  return isEn ? (localize(v) as T) : v;
}

import type { SessionUser } from "./auth";

// Per-member feature access (owner 2026-12-27). Keys = the portal tab ids, and must match
// FEATURES in worker/src/lib/features.ts (the worker enforces them too). `features: null` on a
// user means every feature; admins always see everything. 家庭成员 and 管理 are not features.
export const FEATURE_GROUPS: { title: string; items: { key: string; label: string }[] }[] = [
  { title: "常用", items: [{ key: "chat", label: "问答" }, { key: "year-overview", label: "流年总览" }] },
  { title: "八字命理", items: [{ key: "bazi-comprehensive", label: "八字全解" }, { key: "compatibility", label: "合婚判斷法" }, { key: "daily-calendar", label: "每日通勝" }] },
  { title: "風水", items: [{ key: "personal-directions", label: "個人吉方" }, { key: "fengshui", label: "我的房子" }, { key: "date-selection", label: "擇日" }] },
  { title: "占卜", items: [{ key: "hexagram", label: "易經起卦" }, { key: "qimen", label: "奇門排盤" }] },
];
export const ALL_FEATURES = FEATURE_GROUPS.flatMap((g) => g.items.map((i) => i.key));

/** Tabs that are always open: 家庭成员 for everyone, 管理 for admins (the menu adds it separately). */
const ALWAYS = new Set(["members", "admin"]);

export function canUse(user: SessionUser | null, key: string): boolean {
  if (!user) return false;
  if (ALWAYS.has(key) || user.is_admin || !user.features) return true;
  // 我的房子 uses the "fengshui" key (label 我的房子 since 2027-01-02; the old 風水鑑定 tab shares it until removed)
  return user.features.includes(key === "house" ? "fengshui" : key);
}

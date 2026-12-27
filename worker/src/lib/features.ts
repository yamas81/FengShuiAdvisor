import type { Context, Next } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "./authMiddleware";

// Per-member feature access (owner 2026-12-27: 「admin page … select the feature to be available by
// individual」). `users.features` holds a JSON array of the keys below; NULL means every feature
// (the default, so existing accounts keep everything). Admins always see everything.
// 家庭成员 (/api/members) and 管理 are not features: every tool needs the member list, and 管理 is
// gated by is_admin. Keys are the portal's tab ids, so the portal can filter its menu directly.
export const FEATURES = [
  "chat",
  "year-overview",
  "bazi-comprehensive",
  "compatibility",
  "daily-calendar",
  "personal-directions",
  "fengshui",
  "date-selection",
  "hexagram",
  "qimen",
] as const;
export type Feature = (typeof FEATURES)[number];

export function parseFeatures(raw: string | null | undefined): Feature[] | null {
  if (raw == null || raw === "") return null;
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return null;
    return arr.filter((k): k is Feature => (FEATURES as readonly string[]).includes(k));
  } catch {
    return null;
  }
}

/** Normalise an admin-submitted list: null = all features; otherwise a JSON string of known keys. */
export function serializeFeatures(list: unknown): string | null {
  if (list === null) return null;
  if (!Array.isArray(list)) throw new Error("features must be an array or null");
  const keys = FEATURES.filter((k) => list.includes(k));
  return keys.length === FEATURES.length ? null : JSON.stringify(keys);
}

/**
 * Route guard: passes if the user is an admin, has all features, or has ANY of the given ones
 * (some endpoints serve two tabs, e.g. daily-calendar also feeds 找良辰吉日 on the 擇日 tab).
 * Must run after requireAuth, which loads `features` onto the user.
 */
export function requireFeature(...anyOf: Feature[]) {
  return async (c: Context<{ Bindings: Bindings }>, next: Next) => {
    const user = c.get("user" as never) as AuthedUser | undefined;
    if (user && !user.is_admin && user.features && !anyOf.some((f) => user.features!.includes(f))) {
      return c.json({ error: "此功能未对你的账号开放，请联系管理员" }, 403);
    }
    await next();
  };
}

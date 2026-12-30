// 本命財位 / 本命祿位 / 大財庫 — one source for the three compass cards shown side by side in 八字全解 (財庫 tile) and in
// the 八字报告 (owner 2026-12-30: 「both looks identical」). The sectors come from the worker (calculateWealthVault);
// only the drawing, the degrees and the wording live here. Chinese text is already Simplified.
import type { WealthVaultResult } from "./api";

export const MOUNTAINS = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];
const DIR_ZH: Record<string, string> = { N: "北", NE: "东北", E: "东", SE: "东南", S: "南", SW: "西南", W: "西", NW: "西北" };
const DIR_EN: Record<string, string> = { N: "North", NE: "Northeast", E: "East", SE: "Southeast", S: "South", SW: "Southwest", W: "West", NW: "Northwest" };

/** The given 山 as runs of neighbours, clockwise from north: 甲乙寅卯 → [[寅,甲,卯,乙]], 癸子亥壬 → [[亥,壬,子,癸]]. */
function runs(mountains: string[]): string[][] {
  const on = MOUNTAINS.map((m) => mountains.includes(m));
  const out: string[][] = [];
  for (let i = 0; i < 24; i++) {
    if (!on[i] || on[(i + 23) % 24]) continue; // start of a run only
    const run = [MOUNTAINS[i]];
    while (run.length < 24 && on[(i + run.length) % 24]) run.push(MOUNTAINS[(i + run.length) % 24]);
    out.push(run);
  }
  return out;
}

/** Compass range (15° per 山, 子 centred on 0°), one per run: 寅甲卯乙 → 52.5°–112.5°. */
export function degreeText(mountains: string[], sep = "、"): string {
  const deg = (i: number) => `${(i * 15 - 7.5 + 720) % 360}°`;
  return runs(mountains).map((r) => { const i = MOUNTAINS.indexOf(r[0]); return `${deg(i)}–${deg(i + r.length)}`; }).join(sep);
}

// What to place at a 大財庫, by the vault's element (same items as the worker's VAULT_REMEDY_BY_ELEMENT).
const VAULT_OBJECT: Record<string, [string, string]> = {
  水: ["金属聚宝盆或保险箱", "a metal money bowl or a safe"], 金: ["金属聚宝盆或保险箱", "a metal money bowl or a safe"],
  火: ["盐晶灯", "a salt lamp"], 木: ["木质聚宝盆或盆栽植物", "a wooden money bowl or a potted plant"],
};

/** 24 山 ring as an SVG string. Neutral colours can be overridden with --ring-* CSS variables (dark themes). */
export function mountainRingSvg(highlight: string[], colour: string, en = false): string {
  const pt = (r: number, d: number) => { const a = ((d - 90) * Math.PI) / 180; return [(50 + r * Math.cos(a)).toFixed(2), (50 + r * Math.sin(a)).toFixed(2)]; };
  const line = "var(--ring-line,#e4dccd)", ink = "var(--ring-ink,#1d1813)", muted = "var(--ring-muted,#7a6f62)";
  const sectors = MOUNTAINS.map((m, i) => {
    const [x, y] = pt(39, i * 15), [x1, y1] = pt(30, i * 15 - 7.5), [x2, y2] = pt(48, i * 15 - 7.5);
    const on = highlight.includes(m);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${line}" stroke-width=".4"/>` +
      (on ? `<circle cx="${x}" cy="${y}" r="5.2" fill="${colour}"/>` : "") +
      `<text x="${x}" y="${(+y + 2).toFixed(2)}" font-size="5.4" text-anchor="middle" fill="${on ? "#fff" : ink}" font-weight="${on ? 700 : 400}">${m}</text>`;
  }).join("");
  const dirs = ([[en ? "N" : "北", 50, 27], [en ? "S" : "南", 50, 77], [en ? "E" : "东", 76, 51.5], [en ? "W" : "西", 24, 51.5]] as const)
    .map(([t, x, y]) => `<text x="${x}" y="${y}" font-size="4.6" text-anchor="middle" fill="${muted}">${t}</text>`).join("");
  return `<svg viewBox="0 0 100 100" style="width:100%;height:auto;display:block"><circle cx="50" cy="50" r="48" fill="var(--ring-bg,#fff)" stroke="${line}" stroke-width=".6"/>` +
    `<circle cx="50" cy="50" r="30" fill="var(--ring-core,#fbf8f2)" stroke="${line}" stroke-width=".4"/>${sectors}${dirs}<circle cx="50" cy="50" r="1.6" fill="#a6392c"/></svg>`;
}

export interface WealthCorner {
  key: "cai" | "lu" | "ku";
  title: string;
  svg: string;
  mountains: string[];
  directions: string;
  degrees: string;
  /** what to place there; `at` names the 山 when different spots need different things (甲乙 日主) */
  place: { at: string; object: string }[];
  note: string;
}

export const CORNER_COLOUR = { cai: "#ad8a46", lu: "#4b6b57", ku: "#a6392c" } as const;

export function cornersIntro(en = false): string {
  return en
    ? "The money corner helps money come in and the vault helps you keep it, so you can set up both. Between the money corner and the blessing corner, one is enough."
    : "财位帮钱进来，大财库帮钱留得住，两处都可以布置。财位和禄位选其中一个就好，不分身强身弱。";
}

export function wealthCorners(wv: Pick<WealthVaultResult, "caiWei" | "luWei" | "remedies">, en = false): WealthCorner[] {
  const dir = (c: string) => (en ? DIR_EN : DIR_ZH)[c] ?? c;
  const sep = en ? " / " : "、";
  const make = (key: WealthCorner["key"], title: string, ms: { mountain: string; compass: string }[], place: WealthCorner["place"], note: string): WealthCorner => {
    const mountains = runs(ms.map((m) => m.mountain)).flat(); // same order as the degrees
    const at = new Map(ms.map((m) => [m.mountain, dir(m.compass)]));
    return {
      key, title, mountains, place, note,
      svg: mountainRingSvg(mountains, CORNER_COLOUR[key], en),
      directions: [...new Set(mountains.map((m) => at.get(m)!))].join(sep),
      degrees: degreeText(mountains, en ? ", " : "、"),
    };
  };
  const byObject = new Map<string, string[]>();
  for (const r of wv.remedies) {
    const object = VAULT_OBJECT[r.element]?.[en ? 1 : 0] ?? r.object;
    byObject.set(object, [...(byObject.get(object) ?? []), r.branch]);
  }
  const safe = en ? "a safe or a money bowl" : "保险箱或聚宝盆";
  return [
    make("cai", en ? "Money corner: brings money in" : "本命财位 · 帮钱进来", wv.caiWei.mountains, [{ at: "", object: safe }],
      en ? "Helps your career and income: a clearer head and better judgement." : "有助事业与收入：头脑更清楚，判断更准。"),
    make("lu", en ? "Blessing corner: good fortune" : "本命禄位 · 引动福气", [wv.luWei], [{ at: "", object: safe }],
      en ? "Not only money: also good fortune and a settled life." : "「禄」不只是钱，也包括福气和安稳。"),
    make("ku", en ? "Wealth vault: keeps money" : "大财库 · 守住钱", wv.remedies.map((r) => ({ mountain: r.branch, compass: r.compass })),
      [...byObject].map(([o, b]) => ({ at: byObject.size > 1 ? b.join(en ? ", " : "、") : "", object: o })),
      en ? "Keep this spot tidy, with no clutter." : "保持整洁，不要堆杂物。"),
  ];
}

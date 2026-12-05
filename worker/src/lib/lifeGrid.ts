// 六十甲子 lifetime grid (ages 1-90), as in the teacher's 八字终身报告 / 八字分析 sheets: each age shows
// its 流年 干支 (red = 用神), and stress years get a 细圈, a 粗圈 or a 叉.
//
// Source: 終極班線下 Day 3 AM — the marks are the 健康關 items (煞攻、印攻、洩身、四柱搖動、太歲…);
// 「當這些東西全部到期的時候，你就出現打叉」; 圈有粗有幼 (thick = more serious). The class never states
// thresholds (「聽不懂就看系統」), so the rule below was fitted (2026-12-05) to the 10 teacher grids in
// 00. Courses/99. 分析盘/01. 八字盘 (900 years; dataset and scripts in data/grid_test/, gitignored):
//   score = 忌年 3 (印攻／洩身／忌攻／凶運, counted once) + 納音 2 + 太歲 2 + 官攻/殺攻 2 + 流年四柱搖動 1
//           (破格 and a 搖動 caused only by the 大運 count 0);
//   marked when score ≥ 5 — 854/900 years match when the teacher's own 強弱/用神 are used.
//   叉 = 太歲 + 納音 + 官攻/殺攻 in the same year (20 of the teacher's 29 crosses, no false crosses).
//   粗圈: not explained by anything computed; owner ruling 2026-12-05: approximate it as a marked year
//   that also has 凶運 (70% of the teacher's thick circles have 凶運, vs 28% of thin ones).
// Ages are 虛歲 by 干支 year (ages.ts).
import type { BaziChartResult } from "./baziChart";
import { analyzeYear, type YearAnalysis } from "./yearAnalysis";
import { taiSuiHits } from "./taiSui";
import { luckForYear } from "./ages";
import { Solar } from "lunar-javascript";

export type GridMark = "thin" | "thick" | "cross" | null;

export interface LifeGridYear {
  age: number; // 虛歲
  year: number;
  ganzhi: string;
  luckGanzhi: string | null;
  /** 流年 天干/地支 count as 用神 (after 合化 with the chart and that year's 大運). */
  stemUseful: boolean;
  branchUseful: boolean;
  mark: GridMark;
  score: number;
  /** 健康關 item names behind the mark (technical; the portal shows plain words). */
  items: string[];
}

interface Strength {
  category: string;
  usefulElementsByStem?: string[];
  usefulElementsByBranch?: string[];
  specialPattern?: { name: string; avoidElements: string[] } | null;
}

export function gridMark(a: YearAnalysis): { mark: GridMark; score: number; items: string[] } {
  const has = (n: string) => a.health.some((h) => h.name === n);
  const ji = has("印攻") || has("泄身") || has("忌攻") || has("凶運");
  const yearShake = a.health.some((h) => h.name === "搖動" && h.detail.includes("流年"));
  const naYin = has("納音");
  const taiSui = has("太歲");
  const guanSha = has("官攻") || has("殺攻");
  const score = (ji ? 3 : 0) + (naYin ? 2 : 0) + (taiSui ? 2 : 0) + (guanSha ? 2 : 0) + (yearShake ? 1 : 0);
  const items = a.health.map((h) => h.name).filter((n) => n !== "破格" && !(n === "搖動" && !yearShake));
  if (score < 5) return { mark: null, score, items };
  if (taiSui && naYin && guanSha) return { mark: "cross", score, items };
  return { mark: has("凶運") ? "thick" : "thin", score, items };
}

export function calculateLifeGrid(
  chart: BaziChartResult,
  strength: Strength,
  luckPillars: { ageStart: number; ganzhi: string }[],
  birthDt: Date,
  gzBirthYear: number,
  isMale: boolean,
  years = 90,
): LifeGridYear[] {
  const natal = {
    year: chart.year.stem + chart.year.branch,
    month: chart.month.stem + chart.month.branch,
    day: chart.day.stem + chart.day.branch,
    hour: chart.hour.stem + chart.hour.branch,
  };
  const us = strength.usefulElementsByStem ?? [];
  const ub = strength.usefulElementsByBranch ?? [];
  const out: LifeGridYear[] = [];
  for (let age = 1; age <= years; age++) {
    const year = gzBirthYear + age - 1;
    const ganzhi = Solar.fromYmdHms(year, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
    const lc = luckForYear(luckPillars, birthDt, year);
    const a = analyzeYear(chart, strength, ganzhi, lc ? { ganzhi: lc.pillar.ganzhi, stemHalf: lc.stemHalf } : null, taiSuiHits(year, natal).hits.length, "always", isMale);
    const m = gridMark(a);
    out.push({
      age, year, ganzhi, luckGanzhi: lc?.pillar.ganzhi ?? null,
      stemUseful: us.includes(a.yearElements.stem), branchUseful: ub.includes(a.yearElements.branch),
      ...m,
    });
  }
  return out;
}

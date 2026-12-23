// 五行分配 / 幫身分數 — shared by the 五行分配 bar (yearAnalysis re-export) and 身強身弱 (baziComprehensive).
import { HIDDEN_STEMS, STEM_YANG, tenGod, type BaziChartResult } from "./baziChart";
import { STEM_EL, natalHeHua } from "./yongShen";

type Pos = "年" | "月" | "日" | "時";

// 五行分配 — the teacher's report score (八字终身报告 「五行分配」; same numbers as the 2026 流年报告's
// 「本命五行能量」 percentages). Not printed as a formula in the 讲义; decoded from 4 of the teacher's
// reports (樣本A, 樣本C, 樣本D exact; 樣本B exact once its 合化 is applied):
//   each 天干 (日干 included) = 1; each 地支 = 1 split over its 藏干: one 藏干 → 1, three → 本氣 0.6 +
//   中氣 0.2 + 餘氣 0.2, two (午/亥) → 本氣 0.7 + 餘氣 0.3 (confirmed 2026-12-05 on the teacher's report for 丙午 丙申 辛亥 戊戌: 火2.9 土2.1 金1.8 水0.9 木0.3).
//   A character that 合化s counts wholly as the 化神 (uses this app's 讲义 合化 result, natalHeHua).

export function wuxingDistribution(chart: BaziChartResult): { element: string; score: number; percent: number }[] {
  const gz = { year: chart.year.stem + chart.year.branch, month: chart.month.stem + chart.month.branch, day: chart.day.stem + chart.day.branch, hour: chart.hour.stem + chart.hour.branch };
  const hua = natalHeHua(gz);
  const s: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const pillars: [Pos, { stem: string; branch: string }][] = [["年", chart.year], ["月", chart.month], ["日", chart.day], ["時", chart.hour]];
  for (const [p, pl] of pillars) {
    s[hua.stems[p] ?? STEM_EL[pl.stem]] += 10;
    const bHua = hua.branches[p];
    if (bHua) { s[bHua] += 10; continue; }
    const hs = HIDDEN_STEMS[pl.branch] ?? [];
    const w = hs.length === 1 ? [10] : hs.length === 2 ? [7, 3] : [6, 2, 2];
    hs.forEach((h, i) => (s[STEM_EL[h]] += w[i]));
  }
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  return Object.entries(s)
    .map(([element, v]) => ({ element, score: v / 10, percent: Math.round((v / total) * 100) }))
    .sort((a, b) => b.score - a.score);
}


// 幫身分數 (owner ruling 2026-12-09: 身強身弱 follows the teacher's software, not the 讲义 八分法).
// = the 五行分配 score of the 日主's own element + the element that produces it (比劫 + 印), out of 8:
// 日干 included, 地支 split over 藏干, 合化 counted as the new element. Decoded from the teacher's
// reports: it matches his 身強/身弱 label on all 6 readable test charts (data/grid_test), where the
// 八分法 missed 2.
//
// 官殺 bonus (殺印相生, owner ruling 2026-12-09, item 3b): the teacher's 日主分 also counts a 官殺 that can feed a 印
// in the same row. A 官殺 天干 adds 1 if another 天干 is 印; a 地支 whose 本氣 is 官殺 adds that 本氣 weight
// (1 / 0.7 / 0.6, or 1 if the 地支 合化s) if another 地支's 本氣 is 印. Elements are taken after 合化. The 五行分配
// pie is not changed. Decoded from 8 controlled test reports on his platform plus the 31 Dec-2025 reports: 39/39
// (data/private/teacher_bazi_validation/3b_tests.md).
const PRODUCED_BY: Record<string, string> = { 木: "水", 火: "木", 土: "火", 金: "土", 水: "金" };
const CONTROLLED_BY: Record<string, string> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };
export function helpScore(chart: BaziChartResult): number {
  const dmEl = STEM_EL[chart.day.stem];
  const dist = wuxingDistribution(chart);
  const sc = (e: string) => dist.find((d) => d.element === e)?.score ?? 0;
  return Math.round((sc(dmEl) + sc(PRODUCED_BY[dmEl]) + guanShaBonus(chart)) * 10) / 10;
}

function guanShaBonus(chart: BaziChartResult): number {
  const gz = { year: chart.year.stem + chart.year.branch, month: chart.month.stem + chart.month.branch, day: chart.day.stem + chart.day.branch, hour: chart.hour.stem + chart.hour.branch };
  const hua = natalHeHua(gz);
  const dmEl = STEM_EL[chart.day.stem];
  const yin = PRODUCED_BY[dmEl], guan = CONTROLLED_BY[dmEl];
  const pillars: [Pos, { stem: string; branch: string }][] = [["年", chart.year], ["月", chart.month], ["日", chart.day], ["時", chart.hour]];
  const stems = pillars.filter(([p]) => p !== "日").map(([p, pl]) => hua.stems[p] ?? STEM_EL[pl.stem]);
  const branches = pillars.map(([p, pl]) => {
    const h = hua.branches[p];
    if (h) return { el: h, w: 10 };
    const hs = HIDDEN_STEMS[pl.branch] ?? [];
    return { el: STEM_EL[hs[0]], w: hs.length === 1 ? 10 : hs.length === 2 ? 7 : 6 };
  });
  let bonus = 0;
  if (stems.includes(yin)) bonus += stems.filter((e) => e === guan).length * 10;
  branches.forEach((b, i) => {
    if (b.el === guan && branches.some((o, j) => j !== i && o.el === yin)) bonus += b.w;
  });
  return bonus / 10;
}

// 五行人格 (owner 2026-12-23, from the owner's own spreadsheet; not in the 讲义). 十神 weights decoded from that sheet
// (5/5 types and all 10 十神 match on the chart it was made for): the 日干 is NOT counted, the 月支 counts TWICE (月令),
// the other 天干 = 1, and each 地支 is split over its 藏干 as in 五行分配 (1 / 0.7+0.3 / 0.6+0.2+0.2). Total = 8.
// A 合化 character counts as its new element, keeping its own yin/yang (a 地支 by its 本氣) — an assumption, the sheet
// had no 合化 to check. Five types, each the sum of two 十神,
// paired as in the owner's sheet: 執行型 = 比肩+七殺, 經營型 = 劫財+偏財, 創作型 = 傷官+食神, 智慧型 = 正印+偏印,
// 管理型 = 正財+正官.
const YANG_STEM_OF: Record<string, string> = { 木: "甲", 火: "丙", 土: "戊", 金: "庚", 水: "壬" };
const YIN_STEM_OF: Record<string, string> = { 木: "乙", 火: "丁", 土: "己", 金: "辛", 水: "癸" };
export const PERSONALITY_TYPES: { type: string; gods: [string, string] }[] = [
  { type: "執行型", gods: ["比肩", "七殺"] },
  { type: "經營型", gods: ["劫財", "偏財"] },
  { type: "創作型", gods: ["傷官", "食神"] },
  { type: "智慧型", gods: ["正印", "偏印"] },
  { type: "管理型", gods: ["正財", "正官"] },
];

export function tenGodScores(chart: BaziChartResult): Record<string, number> {
  const gz = { year: chart.year.stem + chart.year.branch, month: chart.month.stem + chart.month.branch, day: chart.day.stem + chart.day.branch, hour: chart.hour.stem + chart.hour.branch };
  const hua = natalHeHua(gz);
  const dm = chart.day.stem;
  const s: Record<string, number> = {};
  const add = (stem: string, w: number) => { const g = tenGod(dm, stem); s[g] = (s[g] ?? 0) + w; };
  // A 合化 character: the 化神's stem with the original character's polarity.
  const asEl = (el: string, likeStem: string) => (STEM_YANG[likeStem] ? YANG_STEM_OF : YIN_STEM_OF)[el];
  const pillars: [Pos, { stem: string; branch: string }][] = [["年", chart.year], ["月", chart.month], ["日", chart.day], ["時", chart.hour]];
  for (const [p, pl] of pillars) {
    if (p !== "日") {
      const sHua = hua.stems[p];
      add(sHua ? asEl(sHua, pl.stem) : pl.stem, 10);
    }
    const k = p === "月" ? 2 : 1;
    const hs = HIDDEN_STEMS[pl.branch] ?? [];
    const bHua = hua.branches[p];
    if (bHua) { add(asEl(bHua, hs[0]), 10 * k); continue; }
    const w = hs.length === 1 ? [10] : hs.length === 2 ? [7, 3] : [6, 2, 2];
    hs.forEach((h, i) => add(h, w[i] * k));
  }
  return Object.fromEntries(Object.entries(s).map(([g, v]) => [g, v / 10]));
}

export function personalityTypes(chart: BaziChartResult): { type: string; score: number; gods: { god: string; score: number }[] }[] {
  const tg = tenGodScores(chart);
  return PERSONALITY_TYPES.map(({ type, gods }) => {
    const parts = gods.map((g) => ({ god: g, score: tg[g] ?? 0 }));
    return { type, score: Math.round(parts.reduce((a, b) => a + b.score, 0) * 10) / 10, gods: parts };
  });
}

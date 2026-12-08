// 五行分配 / 幫身分數 — shared by the 五行分配 bar (yearAnalysis re-export) and 身強身弱 (baziComprehensive).
import { HIDDEN_STEMS, type BaziChartResult } from "./baziChart";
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
const PRODUCED_BY: Record<string, string> = { 木: "水", 火: "木", 土: "火", 金: "土", 水: "金" };
export function helpScore(chart: BaziChartResult): number {
  const dmEl = STEM_EL[chart.day.stem];
  const dist = wuxingDistribution(chart);
  const sc = (e: string) => dist.find((d) => d.element === e)?.score ?? 0;
  return Math.round((sc(dmEl) + sc(PRODUCED_BY[dmEl])) * 10) / 10;
}

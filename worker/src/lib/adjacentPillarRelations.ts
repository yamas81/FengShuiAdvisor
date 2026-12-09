// 鄰柱關係 (Adjacent Pillar Relations) — owner request 2026-07-20, referencing a screenshot of
// another app showing small 合/沖/刑/害/破 icons connecting adjacent pillars (時↔日, 日↔月, 月↔年)
// directly on the pillar grid, distinct from this app's existing 合化关系详情 (which compares each
// natal pillar to the FLOWING YEAR, not to its own neighboring natal pillar).
//
// Tables: lib/branchRelations.ts (single source, 八字秘诀 pp.6-16).
//
// 2026-12-05 audit against 14 real charts from the teacher's own 排盤 system (the "八字分析 *.pdf"
// client reports in the course library, each with its own 「四柱關係」 list):
//   - 半合 now requires the group's 帝旺 branch (子午卯酉). Every 半合 the teacher lists contains
//     one (子辰/未卯/戌午/巳酉/辰子), while adjacent 寅戌 (樣本C) and 申辰 (樣本M) are NOT listed:
//     those are 拱合, not 半合. The old "any two of the group" rule over-reported them.
//   - (superseded 2026-12-05 by owner ruling: 暗合 IS shown) 暗合 deliberately NOT shown: the teacher lists 亥午「暗合」
//     for 樣本N, but NOT the adjacent 申卯 for 樣本D, though both are in the 八字秘诀 book's
//     AN_HE_PAIRS table. Which 暗合 table the teacher's system uses can't be settled from 2 samples.
//   - Confirmed as-is: 天干五合; 六合; 六沖; 六害; 三刑/自刑/子卯刑; 天干沖 deliberately absent
//     (樣本G's adjacent 丁癸 is not listed); 半三會 absent (adjacent 申酉/戌申 never listed).
//   - 六破 kept: the teacher's text lists never include 破, but the teacher's chart graphic
//     does draw a 破 icon (樣本A 未戌), so it's a text-list omission, not a different rule.
// 2026-12-05 (relations audit vs 八字秘诀 pp.6-21): tables moved to lib/branchRelations.ts (single
// source). Owner rulings: 暗合 shown; 拱 shown as a weak 合; non-adjacent pairs returned separately
// (weaker); whole-chart 三合局/三會局/三刑全 added.
import type { Pillar } from "./baziChart";
import { pairRelations, groupRelations, type PairRelationType, type GroupRelation } from "./branchRelations";

export type AdjacentRelationType = PairRelationType;
export type PillarPair = "時日" | "日月" | "月年" | "時月" | "日年" | "時年";

export interface AdjacentRelation {
  pillars: PillarPair;
  type: AdjacentRelationType;
  detail: string;
  /** 1 = 相鄰, 2 = 隔一柱, 3 = 隔兩柱 (owner: further apart = weaker). */
  distance: 1 | 2 | 3;
}

type Chart4 = { hour: Pillar; day: Pillar; month: Pillar; year: Pillar };
const PAIRS: [PillarPair, keyof Chart4, keyof Chart4, 1 | 2 | 3][] = [
  ["時日", "hour", "day", 1], ["日月", "day", "month", 1], ["月年", "month", "year", 1],
  ["時月", "hour", "month", 2], ["日年", "day", "year", 2], ["時年", "hour", "year", 3],
];

function relationsFor(chart: Chart4, which: (d: number) => boolean): AdjacentRelation[] {
  return PAIRS.filter(([, , , d]) => which(d)).flatMap(([label, a, b, d]) =>
    pairRelations(chart[a], chart[b], d === 1).map((r) => ({ pillars: label, type: r.type, detail: r.detail, distance: d }))
  );
}

export function calculateAdjacentPillarRelations(chart: Chart4): AdjacentRelation[] {
  return relationsFor(chart, (d) => d === 1);
}

/** Non-adjacent pairs (時月, 日年 = 隔一柱; 時年 = 隔兩柱). 天干五合／地支六合 show only as 遙合 (never 化). */
export function calculateOtherPillarRelations(chart: Chart4): AdjacentRelation[] {
  return relationsFor(chart, (d) => d > 1);
}

export function calculateGroupRelations(chart: Chart4): GroupRelation[] {
  return groupRelations(
    [{ label: "年", branch: chart.year.branch }, { label: "月", branch: chart.month.branch }, { label: "日", branch: chart.day.branch }, { label: "時", branch: chart.hour.branch }],
    chart.month.branch
  );
}

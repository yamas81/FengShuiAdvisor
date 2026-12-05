// 鄰柱關係 (Adjacent Pillar Relations) — owner request 2026-07-20, referencing a screenshot of
// another app showing small 合/沖/刑/害/破 icons connecting adjacent pillars (時↔日, 日↔月, 月↔年)
// directly on the pillar grid, distinct from this app's existing 合化关系详情 (which compares each
// natal pillar to the FLOWING YEAR, not to its own neighboring natal pillar).
//
// Every table here is reused verbatim from already-validated classical lookups elsewhere in this
// codebase — not a new/guessed formula, just applied to a new pairing (natal-pillar-to-natal-
// pillar instead of natal-vs-flowing or natal-vs-luck-cycle):
//   - STEM_COMBOS / BRANCH_COMBOS / SAN_HE_GROUP: combinations.ts (天干五合/地支六合/地支三合)
//   - isChong pattern, LIU_HAI, LIU_PO: wealthBazi.ts (地支六沖/六害/六破) — cross-checked 戌未
//     against wealthBazi.ts's own real-course-sourced LIU_PO table (戌↔未 六破) and confirmed it
//     also falls in the 丑戌未 三刑 group below, matching the owner's reference image exactly
//     ("戌未相刑、戌未相破").
//   - SAN_XING_GROUPS / ZI_XING / ZI_MAO_XING: luckCycles.ts (地支三刑/自刑/子卯刑)
//
// 2026-12-05 audit against 14 real charts from the teacher's own 排盤 system (the "八字分析 *.pdf"
// client reports in the course library, each with its own 「四柱關係」 list):
//   - 半合 now requires the group's 帝旺 branch (子午卯酉). Every 半合 the teacher lists contains
//     one (子辰/未卯/戌午/巳酉/辰子), while adjacent 寅戌 (樣本C) and 申辰 (樣本M) are NOT listed:
//     those are 拱合, not 半合. The old "any two of the group" rule over-reported them.
//   - 暗合 deliberately NOT shown (open question for the owner): the teacher lists 亥午「暗合」
//     for 樣本N, but NOT the adjacent 申卯 for 樣本D, though both are in the 八字秘诀 book's
//     AN_HE_PAIRS table. Which 暗合 table the teacher's system uses can't be settled from 2 samples.
//   - Confirmed as-is: 天干五合; 六合; 六沖; 六害; 三刑/自刑/子卯刑; 天干沖 deliberately absent
//     (樣本G's adjacent 丁癸 is not listed); 半三會 absent (adjacent 申酉/戌申 never listed).
//   - 六破 kept: the teacher's text lists never include 破, but the teacher's chart graphic
//     does draw a 破 icon (樣本A 未戌), so it's a text-list omission, not a different rule.
import type { Pillar } from "./baziChart";

const STEM_COMBOS: Record<string, { partner: string; element: string }> = {
  甲: { partner: "己", element: "土" }, 己: { partner: "甲", element: "土" },
  乙: { partner: "庚", element: "金" }, 庚: { partner: "乙", element: "金" },
  丙: { partner: "辛", element: "水" }, 辛: { partner: "丙", element: "水" },
  丁: { partner: "壬", element: "木" }, 壬: { partner: "丁", element: "木" },
  戊: { partner: "癸", element: "火" }, 癸: { partner: "戊", element: "火" },
};
const BRANCH_COMBOS: Record<string, { partner: string; element: string | null }> = {
  子: { partner: "丑", element: "土" }, 丑: { partner: "子", element: "土" },
  寅: { partner: "亥", element: "木" }, 亥: { partner: "寅", element: "木" },
  卯: { partner: "戌", element: "火" }, 戌: { partner: "卯", element: "火" },
  辰: { partner: "酉", element: "金" }, 酉: { partner: "辰", element: "金" },
  巳: { partner: "申", element: "水" }, 申: { partner: "巳", element: "水" },
  午: { partner: "未", element: null }, 未: { partner: "午", element: null },
};
const SAN_HE_GROUP: Record<string, string> = {
  申: "申子辰", 子: "申子辰", 辰: "申子辰",
  寅: "寅午戌", 午: "寅午戌", 戌: "寅午戌",
  巳: "巳酉丑", 酉: "巳酉丑", 丑: "巳酉丑",
  亥: "亥卯未", 卯: "亥卯未", 未: "亥卯未",
};
const DI_WANG = new Set(["子", "午", "卯", "酉"]); // 三合 middle (帝旺) branch, required for 半合
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
function isChong(a: string, b: string): boolean {
  return BRANCHES.indexOf(b) === (BRANCHES.indexOf(a) + 6) % 12;
}
const LIU_HAI: Record<string, string> = {
  子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅",
  卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉",
};
const LIU_PO: Record<string, string> = {
  午: "卯", 卯: "午", 酉: "子", 子: "酉", 辰: "丑", 丑: "辰",
  戌: "未", 未: "戌", 亥: "寅", 寅: "亥", 申: "巳", 巳: "申",
};
const SAN_XING_GROUPS: Set<string>[] = [new Set(["寅", "巳", "申"]), new Set(["丑", "戌", "未"])];
const ZI_XING = new Set(["辰", "午", "酉", "亥"]);
const ZI_MAO_XING = new Set(["子", "卯"]);

export type AdjacentRelationType =
  | "天干合" | "地支六合" | "地支三合(半合)" | "地支六沖" | "地支六害" | "地支六破" | "地支三刑" | "地支自刑" | "地支子卯刑";

export interface AdjacentRelation {
  pillars: "時日" | "日月" | "月年";
  type: AdjacentRelationType;
  detail: string;
}

function checkPair(label: "時日" | "日月" | "月年", a: Pillar, b: Pillar): AdjacentRelation[] {
  const results: AdjacentRelation[] = [];

  const sc = STEM_COMBOS[a.stem];
  if (sc && sc.partner === b.stem) {
    results.push({ pillars: label, type: "天干合", detail: `${a.stem}${b.stem}合${sc.element}` });
  }

  const bc = BRANCH_COMBOS[a.branch];
  if (bc && bc.partner === b.branch) {
    results.push({ pillars: label, type: "地支六合", detail: `${a.branch}${b.branch}合${bc.element ?? ""}` });
  } else if (
    a.branch !== b.branch && SAN_HE_GROUP[a.branch] && SAN_HE_GROUP[a.branch] === SAN_HE_GROUP[b.branch] &&
    (DI_WANG.has(a.branch) || DI_WANG.has(b.branch))
  ) {
    results.push({ pillars: label, type: "地支三合(半合)", detail: `${a.branch}${b.branch}半合` });
  }

  if (isChong(a.branch, b.branch)) {
    results.push({ pillars: label, type: "地支六沖", detail: `${a.branch}${b.branch}沖` });
  }
  if (LIU_HAI[a.branch] === b.branch) {
    results.push({ pillars: label, type: "地支六害", detail: `${a.branch}${b.branch}害` });
  }
  if (LIU_PO[a.branch] === b.branch) {
    results.push({ pillars: label, type: "地支六破", detail: `${a.branch}${b.branch}破` });
  }

  if (a.branch === b.branch && ZI_XING.has(a.branch)) {
    results.push({ pillars: label, type: "地支自刑", detail: `${a.branch}${b.branch}自刑` });
  } else if (a.branch !== b.branch && ZI_MAO_XING.has(a.branch) && ZI_MAO_XING.has(b.branch)) {
    results.push({ pillars: label, type: "地支子卯刑", detail: `${a.branch}${b.branch}相刑` });
  } else {
    for (const group of SAN_XING_GROUPS) {
      if (group.has(a.branch) && group.has(b.branch) && a.branch !== b.branch) {
        results.push({ pillars: label, type: "地支三刑", detail: `${a.branch}${b.branch}相刑` });
        break;
      }
    }
  }

  return results;
}

export function calculateAdjacentPillarRelations(chart: {
  hour: Pillar; day: Pillar; month: Pillar; year: Pillar;
}): AdjacentRelation[] {
  return [
    ...checkPair("時日", chart.hour, chart.day),
    ...checkPair("日月", chart.day, chart.month),
    ...checkPair("月年", chart.month, chart.year),
  ];
}

// 天干五合 / 地支六合 / 地支三合(半合) — classical, public-domain combination
// relationships between a person's natal pillars and a flowing year's ganzhi.
// Verified against a real sample (2026丙午 vs a natal chart of 辛酉/戊戌/辛未/丙申):
// the report's "年干被合/日干被合/月支被合/日支被合" all confirmed — the stem matches
// are both 丙辛合水 (天干五合), the day-branch match is 午未 (地支六合), and the
// month-branch match is 戌 sharing the 寅午戌 三合 group with the flowing 午 (半合) —
// this half-三合 case wouldn't be caught by 六合 alone, so both are checked.
const STEM_COMBOS: Record<string, { partner: string; element: string }> = {
  甲: { partner: "己", element: "土" }, 己: { partner: "甲", element: "土" },
  乙: { partner: "庚", element: "金" }, 庚: { partner: "乙", element: "金" },
  丙: { partner: "辛", element: "水" }, 辛: { partner: "丙", element: "水" },
  丁: { partner: "壬", element: "木" }, 壬: { partner: "丁", element: "木" },
  戊: { partner: "癸", element: "火" }, 癸: { partner: "戊", element: "火" },
};

// 地支六合 — 午未合 is included by convention (无固定化气, so no element assigned).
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

export interface PillarCombination {
  pillarLabel: string; // 年 | 月 | 日 | 時
  type: "天干合" | "地支六合" | "地支三合(半合)";
  natal: string;
  flowing: string;
  resultElement: string | null;
}

export function findCombinations(
  pillars: { label: string; stem: string; branch: string }[],
  flowingStem: string,
  flowingBranch: string
): PillarCombination[] {
  const results: PillarCombination[] = [];
  for (const p of pillars) {
    const stemCombo = STEM_COMBOS[p.stem];
    if (stemCombo && stemCombo.partner === flowingStem) {
      results.push({ pillarLabel: p.label, type: "天干合", natal: p.stem, flowing: flowingStem, resultElement: stemCombo.element });
    }
    const branchCombo = BRANCH_COMBOS[p.branch];
    if (branchCombo && branchCombo.partner === flowingBranch) {
      results.push({ pillarLabel: p.label, type: "地支六合", natal: p.branch, flowing: flowingBranch, resultElement: branchCombo.element });
    } else if (p.branch !== flowingBranch && SAN_HE_GROUP[p.branch] === SAN_HE_GROUP[flowingBranch]) {
      results.push({ pillarLabel: p.label, type: "地支三合(半合)", natal: p.branch, flowing: flowingBranch, resultElement: null });
    }
  }
  return results;
}

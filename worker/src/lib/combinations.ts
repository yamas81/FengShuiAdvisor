// 天干五合 / 地支六合 / 地支三合(半合) between the natal pillars and a flowing year (or 大運).
// 2026-12-05 relations audit: tables now come from lib/branchRelations.ts (八字秘诀 pp.6-16). 半合 needs
// one of 子午卯酉 (讲义 p.67); two of a 三合 group without it is 拱 — kept as a weak 合 (owner ruling),
// typed separately so it isn't presented as a full 半合. 大運流年逢合皆能成化 (讲义 p.71), so the element
// is reported for 天干合/六合/半合.
import { STEM_HE, LIU_HE, banHeType, sanHeOf } from "./branchRelations";

export interface PillarCombination {
  pillarLabel: string; // 年 | 月 | 日 | 時
  type: "天干合" | "地支六合" | "地支三合(半合)" | "地支拱合（弱）";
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
    if (STEM_HE[p.stem]?.partner === flowingStem) {
      results.push({ pillarLabel: p.label, type: "天干合", natal: p.stem, flowing: flowingStem, resultElement: STEM_HE[p.stem].element });
    }
    if (LIU_HE[p.branch]?.partner === flowingBranch) {
      results.push({ pillarLabel: p.label, type: "地支六合", natal: p.branch, flowing: flowingBranch, resultElement: LIU_HE[p.branch].element });
      continue;
    }
    const bh = banHeType(p.branch, flowingBranch);
    if (bh === "半合") {
      results.push({ pillarLabel: p.label, type: "地支三合(半合)", natal: p.branch, flowing: flowingBranch, resultElement: sanHeOf(p.branch)!.element });
    } else if (bh === "拱合") {
      results.push({ pillarLabel: p.label, type: "地支拱合（弱）", natal: p.branch, flowing: flowingBranch, resultElement: null });
    }
  }
  return results;
}

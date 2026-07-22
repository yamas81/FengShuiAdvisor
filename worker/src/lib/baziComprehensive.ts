// 八字全解 — frameworks from the flagship course "2022 超越命運終極班 USD2197" (罗一鸣,
// 龍巖風水命理研究院) plus the teacher's own private reference site (sites.google.com/view/
// zhugece, briefly re-published 2026-07-15 for this crawl — see data/zhugece_site_mirror/
// and pipeline/crawl_zhugece_site.py). Distinct from worker/src/lib/wealthBazi.ts, which is
// sourced from a different (wealth-focused) course.
import { tenGod, HIDDEN_STEMS, lifeStage, branchAnHe, type BaziChartResult } from "./baziChart";

// ---------------------------------------------------------------------------
// 身強身弱 (Day-Master Strength) — 八分法, the course's own named method.
// Source: 超越命運終極班 2023讲义 (1.pdf, pages 49-50 — re-rendered as clean page images
// 2026-07-15 after the primary copy of this PDF turned out to be corrupted; page 50's OCR
// text alone was ambiguous about table structure, re-verified against the actual image
// before trusting it).
//
// Formula (page 49): X = count of positions, among 年/月/時干 (NOT 日干 — the day stem IS
// the day master, excluded; confirmed both by the page-50 diagram highlighting that cell as
// unused, and by the explicit rule text below) plus 年/月/日/時支 (via each branch's dominant/
// main hidden stem), that are 正印, 偏印, 劫財, or 比肩 relative to the day master. Each
// qualifying position scores 1 point (page 50, rules 1 & 2) — max 7.
//   X > 4 → 身強 (strong)
//   X < 4 → 身弱 (weak)
//   X = 4 → tiebreak on the month branch's main-qi Ten God (page 49: "剛好4分的時候，以月令
//           的主氣為身強身弱" — read literally as: if that god is itself 印/比劫, 身強,
//           else 身弱; the source doesn't elaborate further than this one line).
//
// 喜用神 (favorable elements, page 49) — computed separately for stems and branches
// ("天干與地支的用神將會分開看"), each gated on whether an 印星 (正印/偏印) is present
// among that half's positions:
//   身強, no 印 among stems  → 財/食傷/官殺 stems favorable
//   身強, 印 present among stems → 財/食傷 stems favorable
//   身弱, 印 present among stems → 印/比劫/官殺 stems favorable
//   身弱, no 印 among stems  → 印/比劫 stems favorable
//   (same 4 rules again, independently, for branches)
const STRENGTH_GODS = new Set(["正印", "偏印", "劫財", "比肩"]);
const YIN_GODS = new Set(["正印", "偏印"]);

const USEFUL_GOD_RULES: Record<"身強" | "身弱", Record<"印" | "無印", string[]>> = {
  身強: { 無印: ["正財", "偏財", "食神", "傷官", "正官", "七殺"], 印: ["正財", "偏財", "食神", "傷官"] },
  身弱: { 印: ["正印", "偏印", "比肩", "劫財", "正官", "七殺"], 無印: ["正印", "偏印", "比肩", "劫財"] },
};

export interface StrengthPosition {
  position: "年干" | "月干" | "時干" | "年支" | "月支" | "日支" | "時支";
  god: string;
  counted: boolean;
}

export interface DayMasterStrengthResult {
  score: number; // 0-7
  category: "身強" | "身弱";
  tiebreakUsed: boolean;
  breakdown: StrengthPosition[];
  usefulGodsByStem: string[];
  usefulGodsByBranch: string[];
}

export function calculateDayMasterStrength(chart: BaziChartResult): DayMasterStrengthResult {
  const stemPositions: StrengthPosition[] = [
    { position: "年干", god: chart.year.stemTenGod, counted: STRENGTH_GODS.has(chart.year.stemTenGod) },
    { position: "月干", god: chart.month.stemTenGod, counted: STRENGTH_GODS.has(chart.month.stemTenGod) },
    { position: "時干", god: chart.hour.stemTenGod, counted: STRENGTH_GODS.has(chart.hour.stemTenGod) },
  ];
  const branchPositions: StrengthPosition[] = [
    { position: "年支", god: chart.year.hiddenStems[0].tenGod, counted: STRENGTH_GODS.has(chart.year.hiddenStems[0].tenGod) },
    { position: "月支", god: chart.month.hiddenStems[0].tenGod, counted: STRENGTH_GODS.has(chart.month.hiddenStems[0].tenGod) },
    { position: "日支", god: chart.day.hiddenStems[0].tenGod, counted: STRENGTH_GODS.has(chart.day.hiddenStems[0].tenGod) },
    { position: "時支", god: chart.hour.hiddenStems[0].tenGod, counted: STRENGTH_GODS.has(chart.hour.hiddenStems[0].tenGod) },
  ];
  const breakdown = [...stemPositions, ...branchPositions];
  const score = breakdown.filter((p) => p.counted).length;

  let category: "身強" | "身弱";
  let tiebreakUsed = false;
  if (score > 4) category = "身強";
  else if (score < 4) category = "身弱";
  else {
    tiebreakUsed = true;
    const monthQiGod = chart.month.hiddenStems[0].tenGod;
    category = STRENGTH_GODS.has(monthQiGod) ? "身強" : "身弱";
  }

  const stemHasYin = stemPositions.some((p) => YIN_GODS.has(p.god)) ? "印" : "無印";
  const branchHasYin = branchPositions.some((p) => YIN_GODS.has(p.god)) ? "印" : "無印";

  return {
    score,
    category,
    tiebreakUsed,
    breakdown,
    usefulGodsByStem: USEFUL_GOD_RULES[category][stemHasYin],
    usefulGodsByBranch: USEFUL_GOD_RULES[category][branchHasYin],
  };
}

// ---------------------------------------------------------------------------
// 感情婚姻應期分析 (Relationship/Marriage Timing) — a clean 6-condition method.
// Source: 超越命運終極班 讲义 (1.pdf pages 344-350) — extracted verbatim from the OCR text,
// no ambiguity in this section (unlike page 50 above), so used directly without re-rendering
// page images.
//
// 暗合 (hidden/secret branch combination) added 2026-07-22, conditions 4 and 5 below —
// source: 八字秘诀 1-168.pdf (owner's own book) page 15, the 6-pair table now lives in
// baziChart.ts's AN_HE_PAIRS/branchAnHe (shared, not duplicated here).
const STEM_HE: Record<string, string> = { 甲: "己", 己: "甲", 乙: "庚", 庚: "乙", 丙: "辛", 辛: "丙", 丁: "壬", 壬: "丁", 戊: "癸", 癸: "戊" };
const STEM_CHONG: Record<string, string> = { 甲: "庚", 庚: "甲", 乙: "辛", 辛: "乙", 丙: "壬", 壬: "丙", 丁: "癸", 癸: "丁" };
const BRANCH_HE: Record<string, string> = { 子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯", 辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午" };
const BRANCHES_ORDER = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
function branchChong(a: string, b: string): boolean {
  return BRANCHES_ORDER.indexOf(b) === (BRANCHES_ORDER.indexOf(a) + 6) % 12;
}
const SAN_HE_GROUP: Record<string, string[]> = {
  申: ["申", "子", "辰"], 子: ["申", "子", "辰"], 辰: ["申", "子", "辰"],
  寅: ["寅", "午", "戌"], 午: ["寅", "午", "戌"], 戌: ["寅", "午", "戌"],
  巳: ["巳", "酉", "丑"], 酉: ["巳", "酉", "丑"], 丑: ["巳", "酉", "丑"],
  亥: ["亥", "卯", "未"], 卯: ["亥", "卯", "未"], 未: ["亥", "卯", "未"],
};
const MU_KU_BRANCHES = new Set(["辰", "戌", "丑", "未"]); // 墓庫
const TAO_HUA_BRANCHES = new Set(["子", "午", "卯", "酉"]); // 桃花
const YI_MA_BRANCHES = new Set(["寅", "申", "巳", "亥"]); // 驛馬

export interface RelationshipTimingSignal {
  condition: 1 | 2 | 3 | 4 | 5 | 6;
  detail: string;
}

export function calculateRelationshipTiming(
  chart: BaziChartResult,
  flowingYear: { stem: string; branch: string }
): RelationshipTimingSignal[] {
  const signals: RelationshipTimingSignal[] = [];
  const dayStem = chart.day.stem;
  const dayBranch = chart.day.branch;

  // 1. 流年天合地合 with natal 年柱 or 日柱
  for (const [label, pillar] of [["年柱", chart.year] as const, ["日柱", chart.day] as const]) {
    if (STEM_HE[pillar.stem] === flowingYear.stem && BRANCH_HE[pillar.branch] === flowingYear.branch) {
      signals.push({ condition: 1, detail: `流年（${flowingYear.stem}${flowingYear.branch}）與命局${label}（${pillar.stem}${pillar.branch}）天合地合，是感情或婚姻容易有進展的一年。` });
    }
  }
  // 2. 流年天克地冲 with natal 年柱 or 日柱
  for (const [label, pillar] of [["年柱", chart.year] as const, ["日柱", chart.day] as const]) {
    if (STEM_CHONG[pillar.stem] === flowingYear.stem && branchChong(pillar.branch, flowingYear.branch)) {
      signals.push({ condition: 2, detail: `流年（${flowingYear.stem}${flowingYear.branch}）與命局${label}（${pillar.stem}${pillar.branch}）天克地冲，感情或婚姻容易有波動或關鍵事件發生。` });
    }
  }
  // 3. 日支為墓庫（辰戌丑未），被流年冲開 → 夫妻星出庫
  if (MU_KU_BRANCHES.has(dayBranch) && branchChong(dayBranch, flowingYear.branch)) {
    signals.push({ condition: 3, detail: `日支「${dayBranch}」為墓庫，被流年「${flowingYear.branch}」沖開，夫妻星出庫，容易有感情或婚姻的感應。` });
  }
  // 4. 日支為桃花（子午卯酉），流年與其六合/半合/同支
  if (TAO_HUA_BRANCHES.has(dayBranch)) {
    if (BRANCH_HE[dayBranch] === flowingYear.branch) {
      signals.push({ condition: 4, detail: `日支「${dayBranch}」為桃花，與流年「${flowingYear.branch}」六合，異性緣旺，容易有感情或婚姻的感應。` });
    } else if (flowingYear.branch === dayBranch) {
      signals.push({ condition: 4, detail: `日支「${dayBranch}」為桃花，與流年同支，異性緣旺，容易有感情或婚姻的感應。` });
    } else if (SAN_HE_GROUP[dayBranch]?.includes(flowingYear.branch)) {
      signals.push({ condition: 4, detail: `日支「${dayBranch}」為桃花，與流年「${flowingYear.branch}」半合，異性緣旺，容易有感情或婚姻的感應。` });
    } else if (branchAnHe(dayBranch, flowingYear.branch)) {
      signals.push({ condition: 4, detail: `日支「${dayBranch}」為桃花，與流年「${flowingYear.branch}」暗合，異性緣旺，容易有感情或婚姻的感應。` });
    }
  }
  // 5. 日支為驛馬（寅申巳亥），流年與其六合/半合(限子午卯酉)/同支
  if (YI_MA_BRANCHES.has(dayBranch)) {
    if (BRANCH_HE[dayBranch] === flowingYear.branch) {
      signals.push({ condition: 5, detail: `日支「${dayBranch}」為驛馬，與流年「${flowingYear.branch}」六合，容易因外出、變動而有感情或婚姻的感應。` });
    } else if (flowingYear.branch === dayBranch) {
      signals.push({ condition: 5, detail: `日支「${dayBranch}」為驛馬，與流年同支，容易因外出、變動而有感情或婚姻的感應。` });
    } else if (TAO_HUA_BRANCHES.has(flowingYear.branch) && SAN_HE_GROUP[dayBranch]?.includes(flowingYear.branch)) {
      signals.push({ condition: 5, detail: `日支「${dayBranch}」為驛馬，與流年「${flowingYear.branch}」半合，容易因外出、變動而有感情或婚姻的感應。` });
    } else if (branchAnHe(dayBranch, flowingYear.branch)) {
      signals.push({ condition: 5, detail: `日支「${dayBranch}」為驛馬，與流年「${flowingYear.branch}」暗合，容易因外出、變動而有感情或婚姻的感應。` });
    }
  }
  // 6. 女命見官殺／男命見正偏財 in the flowing year (stem or branch main-qi)
  const flowingYearBranchMainQiStem = HIDDEN_STEMS[flowingYear.branch][0];
  const flowingYearBranchMainQi = tenGod(dayStem, flowingYearBranchMainQiStem);
  const flowingYearStemGod = tenGod(dayStem, flowingYear.stem);
  const OFFICER_GODS = new Set(["正官", "七殺"]);
  const WEALTH_GODS = new Set(["正財", "偏財"]);
  if (OFFICER_GODS.has(flowingYearStemGod) || OFFICER_GODS.has(flowingYearBranchMainQi)) {
    signals.push({ condition: 6, detail: `流年出現官殺星（女命夫星），容易有感情或婚姻的感應（此條主要適用於女命）。` });
  }
  if (WEALTH_GODS.has(flowingYearStemGod) || WEALTH_GODS.has(flowingYearBranchMainQi)) {
    signals.push({ condition: 6, detail: `流年出現正偏財星（男命妻星），容易有感情或婚姻的感應（此條主要適用於男命）。` });
  }
  return signals;
}

// ---------------------------------------------------------------------------
// 合婚判斷法 (Marriage Compatibility Method) — compares two people's 年柱 branches.
// Source: 超越命運終極班 讲义 (1.pdf page 352), extracted verbatim, no ambiguity.
const BRANCH_HAI: Record<string, string> = { 子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅", 卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉" };

export interface CompatibilityResult {
  relation: "合" | "衝" | "害" | "同" | "無";
  detail: string;
}

export function calculateYearPillarCompatibility(branchA: string, branchB: string): CompatibilityResult {
  if (branchA === branchB) return { relation: "同", detail: "雙方年支相同（同氣），代表雙方家庭背景一致。" };
  if (BRANCH_HE[branchA] === branchB || SAN_HE_GROUP[branchA]?.includes(branchB)) {
    return { relation: "合", detail: "雙方年支相合（三合或六合），代表雙方家長會互相走動、往來。" };
  }
  if (branchChong(branchA, branchB)) return { relation: "衝", detail: "雙方年支相衝，代表雙方家庭背景不同。" };
  if (BRANCH_HAI[branchA] === branchB) return { relation: "害", detail: "雙方年支相害，代表雙方家長互不往來。" };
  return { relation: "無", detail: "雙方年支無明顯關係，代表雙方家長互不往來。" };
}

// ---------------------------------------------------------------------------
// 神煞查詢 (Extended Star Catalog) — beyond the 4 stars already in 個人吉方
// (貴人/驛馬/桃花/文昌). Source: 超越命運終極班 讲义 pages 150-170, cross-checked against
// the teacher's own reference site (zhugece_site_mirror/b79885232bb91ffd, 论神煞, 42 images)
// — the two sources matched essentially verbatim page-for-page, giving high confidence.
// Extracted 2026-07-15. 三奇貴格/金神貴/勾絞 added 2026-07-22 from 八字秘诀 1-168.pdf (owner's
// own book, 羅一鳴 material) — see the bottom of calculateShensha() for those three (note:
// 陰陽煞 was already implemented earlier via the JIN_SHEN day-pillar table above — a separate
// star from the new 金神貴, despite the similar English variable name). Deliberately still NOT
// implemented (confirmed absent from every source checked, including a full two-pass read of
// the 168-page book): 學士, 元辰, 挂劍煞.
// Tier A — single key (月支/日支/日干/年支) -> stem or branch result(s), checked against
// all 4 pillars' matching half (stems or branches).
const YUE_DE_GUI_REN: Record<string, string> = { 寅: "丙", 卯: "甲", 辰: "壬", 巳: "庚", 午: "丙", 未: "甲", 申: "壬", 酉: "庚", 戌: "丙", 亥: "甲", 子: "壬", 丑: "庚" };
const TIAN_DE_GUI_REN: Record<string, string> = { 寅: "丁", 卯: "申", 辰: "壬", 巳: "辛", 午: "亥", 未: "甲", 申: "癸", 酉: "寅", 戌: "丙", 亥: "乙", 子: "巳", 丑: "庚" };
const HUA_GAI: Record<string, string> = { 子: "辰", 丑: "丑", 寅: "戌", 卯: "未", 辰: "辰", 巳: "丑", 午: "戌", 未: "未", 申: "辰", 酉: "丑", 戌: "戌", 亥: "未" };
const GU_CHEN: Record<string, string> = { 子: "寅", 丑: "寅", 寅: "巳", 卯: "巳", 辰: "巳", 巳: "申", 午: "申", 未: "申", 申: "亥", 酉: "亥", 戌: "亥", 亥: "寅" };
const GUA_SU: Record<string, string> = { 子: "戌", 丑: "戌", 寅: "丑", 卯: "丑", 辰: "丑", 巳: "辰", 午: "辰", 未: "辰", 申: "未", 酉: "未", 戌: "未", 亥: "戌" };
const JIANG_XING: Record<string, string> = { 子: "子", 丑: "酉", 寅: "午", 卯: "卯", 辰: "子", 巳: "酉", 午: "午", 未: "卯", 申: "子", 酉: "酉", 戌: "午", 亥: "卯" };
const XUE_TANG: Record<string, string> = { 甲: "亥", 乙: "午", 丙: "寅", 丁: "酉", 戊: "寅", 己: "酉", 庚: "巳", 辛: "子", 壬: "申", 癸: "卯" };
const JIN_YU: Record<string, string> = { 甲: "辰", 乙: "巳", 丙: "未", 丁: "申", 戊: "未", 己: "申", 庚: "戌", 辛: "亥", 壬: "丑", 癸: "寅" };
const HONG_YAN: Record<string, string> = { 甲: "午", 乙: "申", 丙: "寅", 丁: "未", 戊: "辰", 己: "辰", 庚: "戌", 辛: "酉", 壬: "子", 癸: "申" };
const LU_SHEN: Record<string, string> = { 甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳", 己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子" };
const YANG_REN: Record<string, string> = { 甲: "卯", 乙: "辰", 丙: "午", 丁: "未", 戊: "午", 己: "未", 庚: "酉", 辛: "戌", 壬: "子", 癸: "丑" };
const FEI_REN: Record<string, string> = { 甲: "酉", 乙: "戌", 丙: "子", 丁: "丑", 戊: "子", 己: "丑", 庚: "卯", 辛: "辰", 壬: "午", 癸: "未" };
const LIU_XIA: Record<string, string> = { 甲: "酉", 乙: "戌", 丙: "未", 丁: "申", 戊: "巳", 己: "午", 庚: "辰", 辛: "卯", 壬: "寅", 癸: "亥" };
const JIN_KUI: Record<string, string> = { 子: "子", 丑: "酉", 寅: "午", 卯: "卯", 辰: "子", 巳: "酉", 午: "午", 未: "卯", 申: "子", 酉: "酉", 戌: "午", 亥: "卯" };
const HONG_LUAN: Record<string, string> = { 子: "卯", 丑: "寅", 寅: "丑", 卯: "子", 辰: "亥", 巳: "戌", 午: "酉", 未: "申", 申: "未", 酉: "午", 戌: "巳", 亥: "辰" };
const TIAN_XI: Record<string, string> = { 子: "酉", 丑: "申", 寅: "未", 卯: "午", 辰: "巳", 巳: "辰", 午: "卯", 未: "寅", 申: "丑", 酉: "子", 戌: "亥", 亥: "戌" };
const XUE_REN: Record<string, string> = { 甲: "卯", 乙: "辰", 丙: "午", 丁: "未", 戊: "午", 己: "未", 庚: "酉", 辛: "戌", 壬: "子", 癸: "丑" };

// BUG FOUND AND FIXED (2026-07-21, owner: "why our portal do not have the complete 神煞?"):
// 學堂/金輿/紅艷/祿神/羊刃/飛刃/流霞 all store BRANCH values (e.g. 紅艷's 辛→酉) but were being
// checked with checkStems() (compares against p.stem) instead of checkBranches() — since stem
// and branch character sets never overlap, this meant these 7 stars could NEVER fire for ANY
// chart, for any user, silently, since the feature shipped. Confirmed by hand against a real
// chart (day stem 辛未, year branch 酉, month branch 戌): 紅艷(辛→酉) and 祿神(辛→酉) should
// hit 年, 羊刃(辛→戌) should hit 月 — none did before this fix. 天德貴人 had a narrower version
// of the same bug: its classical table is genuinely mixed (a stem result for most month
// branches, but a BRANCH result specifically for 卯/午/酉/子), so a plain checkStems() missed
// those 4 cases only. The 8 table VALUES themselves were already source-validated in an
// earlier session (cross-checked against the teacher's reference site, matched verbatim) —
// only the comparison function routing them was wrong; no data changed here.

// Tier B — exact full pillar (stem+branch) match, checked against either the day pillar
// only or any of the 4 pillars, per source.
const KUI_GANG = ["戊戌", "庚辰", "庚戌", "壬辰"]; // any pillar
const FU_XING_GUI = ["甲寅", "乙丑", "乙亥", "丙子", "丙戌", "丁酉", "戊申", "己未", "庚午", "辛巳", "壬辰", "癸卯"]; // day pillar
const BA_ZHUAN = ["甲寅", "乙卯", "戊戌", "己未", "丁未", "庚申", "辛酉", "癸丑"]; // day pillar
const YIN_CHA_YANG_CUO = ["辛卯", "壬辰", "癸巳", "丙午", "丁未", "戊申", "辛酉", "壬戌", "癸亥", "丙子", "丁丑", "戊寅"]; // any pillar
const JIU_CHOU = ["戊子", "戊午", "丁酉", "己酉", "辛酉", "己卯", "壬子", "壬午", "辛卯"]; // day pillar
const SHI_E_DA_BAI = ["甲辰", "乙巳", "丙申", "丁亥", "戊戌", "己丑", "庚辰", "辛巳", "壬申", "癸亥"]; // day pillar
const LIU_XIU = ["丙午", "丁未", "戊子", "戊午", "己丑", "己未"]; // day pillar
const SHI_LING = ["甲辰", "乙亥", "丙辰", "丁酉", "戊午", "庚戌", "庚寅", "辛亥", "壬寅", "癸未"]; // day pillar only, explicitly not year/month/hour
const JIN_SHEN = ["戊午", "丙子"]; // day pillar, 陰陽煞

export interface ShenshaHit {
  name: string;
  pillars: string[]; // which pillar label(s) triggered it: 年/月/日/時
  meaning: string;
}

function pillarGanzhi(chart: BaziChartResult) {
  return {
    年: chart.year.stem + chart.year.branch,
    月: chart.month.stem + chart.month.branch,
    日: chart.day.stem + chart.day.branch,
    時: chart.hour.stem + chart.hour.branch,
  };
}

export function calculateShensha(chart: BaziChartResult): ShenshaHit[] {
  const hits: ShenshaHit[] = [];
  const pillars = [
    { label: "年", stem: chart.year.stem, branch: chart.year.branch },
    { label: "月", stem: chart.month.stem, branch: chart.month.branch },
    { label: "日", stem: chart.day.stem, branch: chart.day.branch },
    { label: "時", stem: chart.hour.stem, branch: chart.hour.branch },
  ];
  const dayStem = chart.day.stem;
  const dayBranch = chart.day.branch;
  const monthBranch = chart.month.branch;
  const yearBranch = chart.year.branch;
  const ganzhi = pillarGanzhi(chart);

  function checkStems(table: Record<string, string>, key: string, name: string, meaning: string) {
    const target = table[key];
    if (!target) return;
    const found = pillars.filter((p) => p.stem === target).map((p) => p.label);
    if (found.length) hits.push({ name, pillars: found, meaning });
  }
  function checkBranches(table: Record<string, string>, key: string, name: string, meaning: string) {
    const target = table[key];
    if (!target) return;
    const found = pillars.filter((p) => p.branch === target).map((p) => p.label);
    if (found.length) hits.push({ name, pillars: found, meaning });
  }
  // For tables whose result can be EITHER a stem or a branch depending on the key (天德貴人's
  // classical table is genuinely mixed: a stem result for most month branches, but a branch
  // result for 卯/午/酉/子) — stem and branch character sets never overlap, so checking both
  // and taking whichever actually matches is safe (no risk of a false positive from the "wrong"
  // half firing).
  function checkStemsOrBranches(table: Record<string, string>, key: string, name: string, meaning: string) {
    const target = table[key];
    if (!target) return;
    const found = pillars.filter((p) => p.stem === target || p.branch === target).map((p) => p.label);
    if (found.length) hits.push({ name, pillars: found, meaning });
  }
  function checkExactPillars(list: string[], scope: "day" | "any", name: string, meaning: string) {
    if (scope === "day") {
      if (list.includes(ganzhi.日)) hits.push({ name, pillars: ["日"], meaning });
    } else {
      const found = (Object.entries(ganzhi) as [string, string][]).filter(([, gz]) => list.includes(gz)).map(([label]) => label);
      if (found.length) hits.push({ name, pillars: found, meaning });
    }
  }

  checkStems(YUE_DE_GUI_REN, monthBranch, "月德貴人", "安祥巨福，福壽兩全，一生無險無虞。");
  checkStemsOrBranches(TIAN_DE_GUI_REN, monthBranch, "天德貴人", "安祥巨福，福壽兩全，一生無險無虞。");
  checkBranches(HUA_GAI, dayBranch, "華蓋", "性情孤高、藝術／學術氣質濃厚；若逢空亡，容易有出世修行的傾向。");
  checkBranches(GU_CHEN, dayBranch, "孤辰", "個性孤獨，六親緣分較薄，年柱見之宜過房或由他人扶養，以免傷及父母。");
  checkBranches(GUA_SU, dayBranch, "寡宿", "個性孤獨，六親緣分較薄，若財星或官殺星死絕，婚姻感情路較辛苦。");
  checkBranches(JIANG_XING, dayBranch, "將星", "領導才能出眾，掌權之星；與凶星同見會放大其凶，與財官殺同見則能掌財掌權。");
  checkBranches(XUE_TANG, dayStem, "學堂", "才華出眾，適合從事教育、學術或公職。");
  checkBranches(JIN_YU, dayStem, "金輿", "婚姻美滿、配偶帶財，有助家運，人際關係良好。");
  checkBranches(HONG_YAN, dayStem, "紅艷", "人緣極佳、容貌出眾，性格浪漫多情，已婚者宜留意感情誘惑。");
  checkBranches(LU_SHEN, dayStem, "祿神", "積極進取、生活無虞，收入穩定；若與驛馬同見，主奔波中得財（祿馬交馳）。");
  checkBranches(YANG_REN, dayStem, "羊刃", "個性剛烈果斷，行動力強但容易衝動，六親緣分較薄；適合軍警、外科等專業。");
  checkBranches(FEI_REN, dayStem, "飛刃", "容易有意外受傷、破財、車關等狀況，宜多加留意安全。");
  checkBranches(LIU_XIA, dayStem, "流霞", "男命易有言語糾紛、車關、血光；女命則需留意孕產安全。");
  checkBranches(JIN_KUI, dayBranch, "金匱", "理財與管理能力佳，行業中容易出類拔萃，穩健累積財富。");
  checkBranches(HONG_LUAN, yearBranch, "紅鸞", "感情婚姻星，容易有戀情加溫或婚事，作用神時尤佳。");
  checkBranches(TIAN_XI, yearBranch, "天喜", "喜慶／訂婚星，容易有值得慶祝的喜事，作用神時尤佳。");
  // 血刃 — source table header says 地支 but the actual row values are the 10 stems (a
  // labeling error in the source material itself, confirmed by viewing the original page
  // image rather than trusting the OCR/label alone); checked against both year and month
  // stems per the star's own name (年、月血刃).
  checkStems(XUE_REN, chart.year.stem, "血刃", "易有意外血光、開刀住院，對利刃較敏感，宜多加留意安全。");
  checkStems(XUE_REN, chart.month.stem, "血刃", "易有意外血光、開刀住院，對利刃較敏感，宜多加留意安全。");

  checkExactPillars(KUI_GANG, "any", "魁罡", "個性剛毅果斷、領導力強，人生際遇起伏較大；男命利事業，女命則性格剛強，婚姻較易波折。");
  checkExactPillars(FU_XING_GUI, "day", "福星貴", "名望高、學識廣博；需日主中和偏強方能真正化為財富名聲。");
  checkExactPillars(BA_ZHUAN, "day", "八專", "重感情、佔有慾較強，容易有感情糾葛或婚外情況。");
  checkExactPillars(YIN_CHA_YANG_CUO, "any", "陰差陽錯", "感情容易極端執著，婚姻或再婚波折較多，姻親關係較不融洽。");
  checkExactPillars(JIU_CHOU, "day", "九丑", "內心情感較為波動，容易有感情或婚外糾葛。");
  checkExactPillars(SHI_E_DA_BAI, "day", "十惡大敗", "對金錢較不上心，賺錢辛苦、花錢隨性，理財能力較弱。");
  checkExactPillars(LIU_XIU, "day", "六秀", "文采出眾、氣質不凡，具備較高的成就潛力。");
  checkExactPillars(SHI_LING, "day", "十靈", "直覺敏銳、洞察力強，適合命理／玄學等領域的鑽研。");
  checkExactPillars(JIN_SHEN, "day", "陰陽煞", "異性緣特別旺盛，需留意感情不專一的風險。");

  // Tier C — formulaic rules.
  // 太極貴人：checked against both 年干 and 日干 per the source poem, result checked
  // against any branch in the chart. Same table already validated in wealthBazi.ts's
  // 天乙貴人／太極貴人 fallback (year-stem-keyed only, there) — this extends the check to
  // day-stem too, per this session's fresh source re-extraction.
  const TAI_JI: Record<string, string[]> = { 甲: ["子", "午"], 乙: ["子", "午"], 丙: ["卯", "酉"], 丁: ["卯", "酉"], 戊: ["辰", "戌", "丑", "未"], 己: ["辰", "戌", "丑", "未"], 庚: ["寅", "亥"], 辛: ["寅", "亥"], 壬: ["巳", "申"], 癸: ["巳", "申"] };
  for (const keyStem of [chart.year.stem, dayStem]) {
    const targets = TAI_JI[keyStem];
    const found = pillars.filter((p) => targets.includes(p.branch)).map((p) => p.label);
    if (found.length) hits.push({ name: "太極貴人", pillars: found, meaning: "才智出眾，於命理、玄學、術數等領域有較高的悟性與成就潛力。" });
  }
  // 天醫：result = the branch immediately BEFORE the month branch in the standard 12-branch
  // cycle (子丑寅卯辰巳午未申酉戌亥), checked against any OTHER branch in the chart.
  const BRANCH_CYCLE = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const tianYiTarget = BRANCH_CYCLE[(BRANCH_CYCLE.indexOf(monthBranch) - 1 + 12) % 12];
  {
    const found = pillars.filter((p) => p.branch === tianYiTarget).map((p) => p.label);
    if (found.length) hits.push({ name: "天醫", pillars: found, meaning: "主健康與醫療，若得印星或吉星扶持，體質較佳，適合從事醫療、心理、哲學相關工作；反之則體質較弱。" });
  }
  // 劫煞／亡神：keyed by 年支 or 日支's 三合 group, result is a single branch (the group's
  // "絕" position for 劫煞, a different fixed position for 亡神).
  const JIE_SHA_BY_GROUP: Record<string, string> = { 申子辰: "巳", 亥卯未: "申", 寅午戌: "亥", 巳酉丑: "寅" };
  const WANG_SHEN_BY_GROUP: Record<string, string> = { 寅午戌: "巳", 亥卯未: "寅", 巳酉丑: "申", 申子辰: "亥" };
  const SAN_HE_GROUP_NAME: Record<string, string> = { 申: "申子辰", 子: "申子辰", 辰: "申子辰", 寅: "寅午戌", 午: "寅午戌", 戌: "寅午戌", 巳: "巳酉丑", 酉: "巳酉丑", 丑: "巳酉丑", 亥: "亥卯未", 卯: "亥卯未", 未: "亥卯未" };
  for (const keyBranch of [yearBranch, dayBranch]) {
    const groupName = SAN_HE_GROUP_NAME[keyBranch];
    const jieShaTarget = JIE_SHA_BY_GROUP[groupName];
    const wangShenTarget = WANG_SHEN_BY_GROUP[groupName];
    const jieShaFound = pillars.filter((p) => p.branch === jieShaTarget).map((p) => p.label);
    if (jieShaFound.length) hits.push({ name: "劫煞", pillars: jieShaFound, meaning: "容易有破財、口角是非，宜謹慎理財與人際應對。" });
    const wangShenFound = pillars.filter((p) => p.branch === wangShenTarget).map((p) => p.label);
    if (wangShenFound.length) hits.push({ name: "亡神", pillars: wangShenFound, meaning: "心思縝密、城府較深，情緒不輕易外露。" });
  }
  // 隔角：symmetric branch-pair table.
  const GE_JIAO: Record<string, string> = { 子: "亥", 亥: "子", 丑: "戌", 戌: "丑", 寅: "酉", 酉: "寅", 卯: "申", 申: "卯", 辰: "未", 未: "辰", 巳: "午", 午: "巳" };
  {
    const target = GE_JIAO[dayBranch];
    const found = pillars.filter((p, i) => i !== 2 && p.branch === target).map((p) => p.label); // exclude day itself
    if (found.length) hits.push({ name: "隔角", pillars: found, meaning: "需留意官非、牢獄之災；若見於日、時柱，容易有孤獨傾向、與家人緣分較早分離。" });
  }
  // 天赦貴：season (by month branch) + a specific day pillar.
  const SEASON_DAY_PILLAR: Record<string, string> = { 春: "戊寅", 夏: "甲午", 秋: "戊申", 冬: "甲子" };
  const season = ["寅", "卯", "辰"].includes(monthBranch) ? "春" : ["巳", "午", "未"].includes(monthBranch) ? "夏" : ["申", "酉", "戌"].includes(monthBranch) ? "秋" : "冬";
  if (ganzhi.日 === SEASON_DAY_PILLAR[season]) {
    hits.push({ name: "天赦貴", pillars: ["日"], meaning: "一生逢凶化吉，重大災厄較容易化解。" });
  }

  // Added 2026-07-22, source: 八字秘诀 1-168.pdf (owner's own physical/digital book,
  // 羅一鳴 material — verified against two independent full-book research passes).
  // 三奇貴格：日→月→年天干依序恰好排成三組三奇之一即為「貴」；順序不符（字相同但排列不同）
  // book calls that「混奇」— a non-pure variant, deliberately not flagged as a hit here since
  // it is explicitly the "not achieved" case, not a second positive pattern.
  const SAN_QI_TRIADS: string[][] = [
    ["甲", "戊", "庚"], // 天上三奇
    ["壬", "癸", "辛"], // 人中三奇
    ["乙", "丙", "丁"], // 地下三奇
  ];
  {
    const sequence = [dayStem, chart.month.stem, chart.year.stem];
    const isSanQi = SAN_QI_TRIADS.some((triad) => triad.every((s, i) => s === sequence[i]));
    if (isSanQi) {
      hits.push({ name: "三奇貴格", pillars: ["日", "月", "年"], meaning: "才華洋溢、氣度不凡，容易有出眾的成就與際遇，是難得一見的貴格。" });
    }
  }
  // 金神貴：時柱或日柱為乙丑／己巳／癸酉，且日干須為甲或己，並月支須為火（巳／午）。書中另有
  // 「否則須運逢火鄉方能富貴」的大運層面加強條件，屬於流年大運分析範疇，此處僅判斷命局本身。
  const JIN_SHEN_GUI_PILLARS = new Set(["乙丑", "己巳", "癸酉"]);
  {
    const found: string[] = [];
    if (JIN_SHEN_GUI_PILLARS.has(ganzhi.時)) found.push("時");
    if (JIN_SHEN_GUI_PILLARS.has(ganzhi.日)) found.push("日");
    const dayStemOk = dayStem === "甲" || dayStem === "己";
    const monthHasFire = monthBranch === "巳" || monthBranch === "午";
    if (found.length && dayStemOk && monthHasFire) {
      hits.push({ name: "金神貴", pillars: found, meaning: "個性剛毅果斷、思路敏捷，具備不畏艱難、化危為機的特質；行運遇火更能發揮所長、成就富貴。" });
    }
  }
  // 勾絞：以年支查對應地支。書中此表為單一對照（不分性別方向），與坊間常見「陽男陰女順排、
  // 陰男陽女逆排」的版本不同——依本專案「以羅一鳴本人材料為準」的既定原則採用書中版本。
  const GOU_JIAO: Record<string, string> = { 子: "卯", 丑: "辰", 寅: "巳", 卯: "午", 辰: "未", 巳: "申", 午: "酉", 未: "戌", 申: "亥", 酉: "子", 戌: "丑", 亥: "寅" };
  {
    const target = GOU_JIAO[yearBranch];
    const found = pillars.filter((p) => p.branch === target).map((p) => p.label);
    if (found.length) hits.push({ name: "勾絞", pillars: found, meaning: "容易涉及是非、官非或牢獄之災，宜謹言慎行、避免捲入紛爭。" });
  }

  return hits;
}

// ---------------------------------------------------------------------------
// 八字健康 (BaZi Health) — source: 超越命運終極班 讲义 pages 373-381, cross-checked against
// the teacher's reference site (zhugece_site_mirror/0a623ea3cddd97d3, 论健康, 5 images).
// Both sources matched verbatim. Extracted 2026-07-15.
const PILLAR_BODY_REGION: Record<"年" | "月" | "日" | "時", string> = {
  年: "頸部、耳朵、眼睛、頭部、頭髮、顱神經系統、面部、鼻子、牙齒和舌頭",
  月: "胸、肺、臂、呼吸道、心臟、肝臟、膽囊、乳房",
  日: "腰、腸、胃、臍、膀胱、腎盂、泌尿系統、消化系統、肛門、女性生殖器",
  時: "女性生殖器、胯部、大腿、小腿、腳、踝骨、膝蓋",
};
const STEM_ORGAN: Record<string, string> = {
  甲: "膽", 乙: "頸部、肝臟", 丙: "小腸、肩膀", 丁: "心臟、血液", 戊: "胃、肋骨",
  己: "脾、腹部", 庚: "腸、臍", 辛: "肺、臀部", 壬: "膀胱、小腿", 癸: "腎、足、精液",
};
const BRANCH_ORGAN: Record<string, string> = {
  子: "腎臟、頭部、陰囊、精液、造血、幹細胞", 丑: "胃、腹部、脾、肌肉", 寅: "手臂、四肢、膽囊、脈搏、體毛、頸後",
  卯: "肝臟、乳房、眼睛、手、指甲、肌肉", 辰: "背部、胸部、頸部、肩部、皮膚", 巳: "面部、牙齒、心包、喉嚨",
  午: "心、小腸、眼、舌", 未: "脾、胸、胃、腹、口、唇、齒", 申: "肺、大腸、肌肉、經絡、聲音",
  酉: "肺、鼻、體毛、聲音", 戌: "脊椎、乳房、肌肉、手臂、腿部、膝蓋、腳", 亥: "腎臟、頭部、陰囊、精液、造血、幹細胞",
};
const FIVE_ELEMENT_HEALTH: Record<string, { organs: string; emotion: string; taste: string; foods: string; color: string; ailments: string }> = {
  木: { organs: "手指、肌腱、肝臟、膽囊、大神經、手、腿、顱骨、頭、脖子", emotion: "生氣", taste: "酸", foods: "綠色食品和蔬菜、白菜、菠菜、芹菜等", color: "青色", ailments: "與肝臟有關的疾病，腰痛、遺尿症、疝氣、小腹疼痛、關節痛、關節炎、頭痛、偏頭痛、發燒和足外側痛" },
  水: { organs: "頭髮、骨頭、耳朵、腎臟、膀胱、生殖器、尿道、下半身", emotion: "恐懼", taste: "咸", foods: "黑色食品、黑豆、黑芝麻、藍莓、西梅、蘑菇、龍眼、煙梅", color: "黑色", ailments: "與腎臟有關的疾病，咯血，哮喘，便秘，腰痛，舌乾，鬆弛性麻痺，婦科疾病，遺尿，癡呆，瘧疾" },
  金: { organs: "頭髮，皮膚，鼻子，肺，大腸，靜脈，乳房，臍帶", emotion: "悲傷", taste: "辣", foods: "白色食品，梨，蘿蔔，山藥，杏仁，百合，銀耳", color: "白色", ailments: "咳嗽，哮喘，吸氣不良，感冒，胸脹，背部酸痛，痢疾，牙痛，腹瀉，便秘，流鼻涕，流鼻血" },
  火: { organs: "心臟，小腸，舌頭，臀部和肛門，喉嚨，牙齒，血液，臉部，眼睛，肩膀", emotion: "開心／提不起勁", taste: "苦", foods: "紅色食品，例如紅豆，紅棗，胡蘿蔔，紅辣椒，番茄", color: "紅色", ailments: "與心臟有關的疾病，心痛，口渴，眼睛發黃，腰部疼痛，精神疾病，喉嚨腫脹，聽力差" },
  土: { organs: "嘴唇，肌肉，嘴巴，胃，脾臟，腹部，胸部，中樞，膜片", emotion: "擔憂", taste: "甜", foods: "橘子，南瓜，玉米，大豆，紅薯", color: "黃色", ailments: "胃痛，黃疸，體力不足和無力，腹瀉，四肢發冷，發冷，浮腫，腹脹，耳鳴，胸悶，心悸" },
};
const STEM_ELEMENT_LOCAL: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };

const RISK_FLAG_CONDITIONS = ["傷官太重", "官殺太重", "日主極弱", "用神極弱", "五行不均", "五行交戰"];
const HEALTHY_FLAG_CONDITIONS = ["坐冠帶、臨官、帝旺", "印星近日主", "日主通根"];

interface InjuryRule {
  condition: string;
  area: string;
  check: (p: { year: { stem: string; branch: string }; month: { stem: string; branch: string }; day: { stem: string; branch: string }; hour: { stem: string; branch: string } }) => boolean;
}
// 受傷與八字 — the source has 11 rules; 6 are implemented below (clean, unambiguous
// conditions). 5 are deliberately deferred rather than guessed at, since they need either a
// 沖 (clash) check against a specific star's own branch (陽刃被沖, 官殺星在地支相沖) or a
// judgment call this project's data doesn't yet compute cleanly (金太旺剋木尤其卯酉寅申,
// 刑沖七殺, 傷官見證官 — the last one's exact wording is likely an OCR artifact of 傷官見官,
// already covered by rule 3 below, but flagged rather than assumed identical).
function buildInjuryRules(chart: BaziChartResult): InjuryRule[] {
  const hourGods = new Set([chart.hour.stemTenGod, chart.hour.hiddenStems[0].tenGod]);
  const yearGods = new Set([chart.year.stemTenGod, chart.year.hiddenStems[0].tenGod]);
  const allBranches = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
  const allStems = [chart.year.stem, chart.month.stem, chart.day.stem, chart.hour.stem];
  const rules: { condition: string; area: string; hit: boolean }[] = [
    { condition: "七殺與正官透干在時柱", area: "膝蓋", hit: hourGods.has("七殺") && hourGods.has("正官") },
    { condition: "七殺正官透干在年柱", area: "頭部、太陽穴", hit: yearGods.has("七殺") && yearGods.has("正官") },
    { condition: "傷官見官或七殺近日主", area: "下腹部、腰腹", hit: [chart.month.stemTenGod, chart.hour.stemTenGod].includes("七殺") || [chart.month.stemTenGod, chart.hour.stemTenGod].includes("傷官") },
    { condition: "庚辛申酉在命盤，寅申出現", area: "車禍、意外", hit: allBranches.includes("寅") && allBranches.includes("申") && (allStems.includes("庚") || allStems.includes("辛") || allBranches.includes("申") || allBranches.includes("酉")) },
    { condition: "申和巳出現在地支", area: "肩膀", hit: allBranches.includes("申") && allBranches.includes("巳") },
    { condition: "庚透天干與地支有卯或寅", area: "動物咬傷、追逐意外", hit: allStems.includes("庚") && (allBranches.includes("卯") || allBranches.includes("寅")) },
  ];
  return rules.map((r) => ({ condition: r.condition, area: r.area, check: () => r.hit }));
}

export interface HealthRiskResult {
  riskFlags: string[]; // which of the 6 risky conditions are present (name only, needs 用神/身強身弱 elsewhere to fully evaluate — see note)
  healthyFlags: string[];
  pillarBodyRegions: { pillar: "年" | "月" | "日" | "時"; region: string }[];
  stemOrgans: { position: string; stem: string; organ: string }[];
  branchOrgans: { position: string; branch: string; organ: string }[];
  fiveElementAdvice: { element: string; organs: string; emotion: string; taste: string; foods: string; color: string; ailments: string };
  injuryHits: { condition: string; area: string }[];
}

export function calculateHealth(chart: BaziChartResult, dayMasterStrength: DayMasterStrengthResult): HealthRiskResult {
  const pillars = [
    { label: "年" as const, stem: chart.year.stem, branch: chart.year.branch },
    { label: "月" as const, stem: chart.month.stem, branch: chart.month.branch },
    { label: "日" as const, stem: chart.day.stem, branch: chart.day.branch },
    { label: "時" as const, stem: chart.hour.stem, branch: chart.hour.branch },
  ];

  // Risk-flag evaluation: 傷官太重／官殺太重 approximated by 2+ occurrences among the 8
  // stem+main-qi positions; 日主極弱 uses the 身強身弱 score (<=1, i.e. well below the
  // X<4 weak threshold); 五行不均 checks whether any element is entirely absent among the
  // 4 stems. 用神極弱 and 五行交戰 are not safely computable from the data available here
  // (用神極弱 needs the useful-god's own strength, not just its identity; 五行交戰 needs
  // judgment calls about which elements are "in conflict") — left out rather than guessed.
  const allGods = [chart.year.stemTenGod, chart.year.hiddenStems[0].tenGod, chart.month.stemTenGod, chart.month.hiddenStems[0].tenGod, chart.hour.stemTenGod, chart.hour.hiddenStems[0].tenGod];
  const shangGuanCount = allGods.filter((g) => g === "傷官").length;
  const guanShaCount = allGods.filter((g) => g === "正官" || g === "七殺").length;
  const stemElements = new Set([chart.year.stem, chart.month.stem, chart.day.stem, chart.hour.stem].map((s) => STEM_ELEMENT_LOCAL[s]));

  const riskFlags: string[] = [];
  if (shangGuanCount >= 2) riskFlags.push("傷官太重");
  if (guanShaCount >= 2) riskFlags.push("官殺太重");
  if (dayMasterStrength.score <= 1) riskFlags.push("日主極弱");
  if (stemElements.size <= 3) riskFlags.push("五行不均");

  const healthyFlags: string[] = [];
  if (dayMasterStrength.category === "身強") healthyFlags.push("日主偏強，體質基礎較佳");
  if (allGods.includes("正印") || allGods.includes("偏印")) healthyFlags.push("印星近日主");

  const injuryHits = buildInjuryRules(chart)
    .filter((r) => r.check(chart))
    .map((r) => ({ condition: r.condition, area: r.area }));

  const wealthElement = STEM_ELEMENT_LOCAL[chart.day.stem];

  return {
    riskFlags,
    healthyFlags,
    pillarBodyRegions: (["年", "月", "日", "時"] as const).map((label) => ({ pillar: label, region: PILLAR_BODY_REGION[label] })),
    stemOrgans: pillars.map((p) => ({ position: p.label + "柱天干", stem: p.stem, organ: STEM_ORGAN[p.stem] })),
    branchOrgans: pillars.map((p) => ({ position: p.label + "柱地支", branch: p.branch, organ: BRANCH_ORGAN[p.branch] })),
    fiveElementAdvice: { element: wealthElement, ...FIVE_ELEMENT_HEALTH[wealthElement] },
    injuryHits,
  };
}

// ---------------------------------------------------------------------------
// 空亡黃金組合 (Void-Branch Timing Marker) — standard classical 六旬空亡 table (public
// domain, not proprietary to any course), applied per the teacher's reference site's
// worked example: a person's 日柱 (day pillar) determines their two 空亡 (void) branches;
// when a later 大運 or 流年 pillar LANDS on one of those void branches, it's read as a
// notable timing marker ("大運空亡"). Source: zhugece_site_mirror 其他/空亡黄金组合 (4 images).
const XUN_STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const XUN_BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const XUN_VOID: Record<string, [string, string]> = {
  甲子: ["戌", "亥"], 甲戌: ["申", "酉"], 甲申: ["午", "未"], 甲午: ["辰", "巳"], 甲辰: ["寅", "卯"], 甲寅: ["子", "丑"],
};

export function calculateVoidBranches(dayStem: string, dayBranch: string): [string, string] {
  const stemIdx = XUN_STEMS.indexOf(dayStem);
  const branchIdx = XUN_BRANCHES.indexOf(dayBranch);
  const startBranchIdx = (branchIdx - stemIdx + 12) % 12;
  const xunStart = "甲" + XUN_BRANCHES[startBranchIdx];
  return XUN_VOID[xunStart];
}

export interface VoidActivation {
  source: "大運" | "流年";
  branch: string;
}

export function calculateVoidActivation(
  chart: BaziChartResult,
  luckCycle: { branch: string } | null,
  flowingYear: { branch: string } | null
): { voidBranches: [string, string]; activations: VoidActivation[] } {
  const voidBranches = calculateVoidBranches(chart.day.stem, chart.day.branch);
  const activations: VoidActivation[] = [];
  if (luckCycle && voidBranches.includes(luckCycle.branch)) activations.push({ source: "大運", branch: luckCycle.branch });
  if (flowingYear && voidBranches.includes(flowingYear.branch)) activations.push({ source: "流年", branch: flowingYear.branch });
  return { voidBranches, activations };
}

// ---------------------------------------------------------------------------
// 反吟伏吟 (Repeat-Echo / Reverse-Echo Clash Detector) — 3-tier system. Source:
// 超越命運終極班 讲义 (1.pdf pages 234-245), extracted verbatim, no OCR ambiguity.
// 伏吟 = two pillars share the exact same 干支 (stem AND branch identical).
// 反吟 = two pillars' branches are in a 六沖 (clash) relationship.
// NOT implemented (logged as a doubt, not guessed): tier 3, "從十神等全方位看" — reading
// 伏吟/反吟 through the Ten-God lens (印星伏吟/財星伏吟/etc.) requires identifying when a
// specific Ten-God CATEGORY's position repeats/clashes across pillars, which the source
// text doesn't fully specify a precise matching rule for (e.g. does a stem-level and a
// hidden-stem-level 印星 count as "the same" position for this purpose?) — deferred rather
// than risk a wrong rule.
const FU_YIN_PAIR_TEXT: Record<string, string> = {
  年月: "早年有破祖業之象，父輩有刑克，本人早年不佳。",
  年日: "婚姻不佳。",
  年時: "出生時不見祖輩，子女與祖父疏離。",
  月日: "婚姻不穩，情緒易激動，心情常感不安，家庭生活易起波瀾。",
  月時: "事業多起伏，蹇滯不順。",
  日時: "老年孤單，子息難在身邊，夫妻緣易變。",
};
const FAN_YIN_PAIR_TEXT: Record<string, string> = {
  年月: "中年以前有災，破祖離家或出生寒微，小時體弱難養。",
  年日: "易與長輩衝突。",
  年時: "老年多災厄，子息疏遠。",
  月日: "中年奔波勞苦有災，六親緣薄，配偶不和，夫妻宮不穩。",
  月時: "六親不睦，多爭吵。",
  日時: "中年以後有災，或老年積勞成疾，子息遠離孤單。",
};
// 大運／流年 vs natal pillar — 伏吟 text only given for 月/日/時 in the source (年柱 explicitly
// described as "輕"/minor with no dedicated text, so not guessed at); 反吟 text given for all 4.
const FU_YIN_CYCLE_TEXT: Partial<Record<"年" | "月" | "日" | "時", string>> = {
  月: "不利父母，需注重身體和情緒。",
  日: "又叫「真太歲」，本人或配偶之災，或是破財。",
  時: "子息或晚年有災，注意破財。",
};
const FAN_YIN_CYCLE_TEXT: Record<"年" | "月" | "日" | "時", string> = {
  年: "容易傷祖輩或者父母親。",
  月: "父母親或者兄弟姐妹有災，或者本人事業有損。",
  日: "本人或者配偶有災，婚姻容易出現問題，注意身體、家庭、錢財之破損。",
  時: "子息有災，家中晚輩容易出現災難病痛或者錢財損失。",
};

export interface FuYinFanYinHit {
  type: "伏吟" | "反吟";
  pillars: string; // e.g. "年月", "大運-日", "流年-時"
  detail: string;
}

export function calculateFuYinFanYin(
  chart: BaziChartResult,
  luckCycle: { stem: string; branch: string } | null,
  flowingYear: { stem: string; branch: string } | null
): FuYinFanYinHit[] {
  const hits: FuYinFanYinHit[] = [];
  const pillars: { label: "年" | "月" | "日" | "時"; stem: string; branch: string }[] = [
    { label: "年", stem: chart.year.stem, branch: chart.year.branch },
    { label: "月", stem: chart.month.stem, branch: chart.month.branch },
    { label: "日", stem: chart.day.stem, branch: chart.day.branch },
    { label: "時", stem: chart.hour.stem, branch: chart.hour.branch },
  ];

  // Tier 1: within the 4 natal pillars.
  for (let i = 0; i < pillars.length; i++) {
    for (let j = i + 1; j < pillars.length; j++) {
      const a = pillars[i];
      const b = pillars[j];
      const key = a.label + b.label;
      if (a.stem === b.stem && a.branch === b.branch) {
        hits.push({ type: "伏吟", pillars: key, detail: FU_YIN_PAIR_TEXT[key] });
      }
      if (branchChong(a.branch, b.branch)) {
        hits.push({ type: "反吟", pillars: key, detail: FAN_YIN_PAIR_TEXT[key] });
      }
    }
  }

  // Tier 2: 大運／流年 vs each natal pillar.
  for (const [source, cycle] of [["大運", luckCycle] as const, ["流年", flowingYear] as const]) {
    if (!cycle) continue;
    for (const p of pillars) {
      if (p.stem === cycle.stem && p.branch === cycle.branch) {
        const text = FU_YIN_CYCLE_TEXT[p.label];
        if (text) hits.push({ type: "伏吟", pillars: `${source}-${p.label}`, detail: text });
      }
      if (branchChong(p.branch, cycle.branch)) {
        hits.push({ type: "反吟", pillars: `${source}-${p.label}`, detail: FAN_YIN_CYCLE_TEXT[p.label] });
      }
    }
  }

  return hits;
}

// ---------------------------------------------------------------------------
// 十神格局 (Ten-God Pattern) — the course's own 取格法 (pattern-taking method), a clean
// 3-step priority rule. Source: 1.pdf pages 86-87 (duplicated at 172-173), extracted
// verbatim. Only the 10 base (正格) patterns — special patterns (從強/從弱/專旺, mentioned
// in the video lectures) need chart-wide structural detection not attempted here.
const GE_JU_NAME: Record<string, string> = {
  正官: "正官格", 七殺: "七殺格", 正印: "正印格", 偏印: "偏印格",
  食神: "食神格", 傷官: "傷官格", 正財: "正財格", 偏財: "偏財格",
  比肩: "建祿格", 劫財: "羊刃格",
};

export interface PatternResult {
  name: string;
  resultGod: string;
  method: string;
}

export function calculatePattern(chart: BaziChartResult): PatternResult {
  const monthHidden = chart.month.hiddenStems;
  const otherStems = [chart.year.stem, chart.month.stem, chart.hour.stem]; // day stem excluded — it IS the day master
  const mainQi = monthHidden[0];
  if (otherStems.includes(mainQi.stem)) {
    return { name: GE_JU_NAME[mainQi.tenGod], resultGod: mainQi.tenGod, method: "月支本氣透干" };
  }
  for (const hs of monthHidden.slice(1)) {
    if (otherStems.includes(hs.stem)) {
      return { name: GE_JU_NAME[hs.tenGod], resultGod: hs.tenGod, method: "月支藏干（餘氣）透干" };
    }
  }
  return { name: GE_JU_NAME[mainQi.tenGod], resultGod: mainQi.tenGod, method: "月支本氣（未透干，取主氣為格）" };
}

// ---------------------------------------------------------------------------
// 十神成敗因素 (Ten-God Success/Failure Factors) — fixed profile per Ten God: success
// traits, failure traits, and a short "what success/failure looks like" summary. Keyed by
// 月令主氣 (month branch's main hidden stem), same convention already used for 事業宮才能
// in wealthBazi.ts. Source: 1.pdf pages 387-396, one page per Ten God, extracted verbatim.
interface SuccessFailureProfile {
  successTraits: string[];
  failureTraits: string[];
  successLooksLike: string;
  failureLooksLike: string;
}
const SUCCESS_FAILURE_BY_GOD: Record<string, SuccessFailureProfile> = {
  正財: {
    successTraits: ["堅持勤奮工作", "不懈怠和鬆弛自己", "務必達到目標", "不接受任何的藉口", "講究原則", "對與錯分得很清楚", "根據個人的道德觀念來做決定", "有組織性", "系統化", "不把時間花在雜亂不堪的事情上", "把事情結構化"],
    failureTraits: ["擔心自己無法與人相比", "喜歡與人比較", "認為自己追求不到更好的東西", "不喜歡與人分享想法", "對表現關愛和溫柔感覺不自在", "容易情緒化", "名聲好的時候會變得冷漠", "無法面對困難", "非常吝嗇", "斤斤計較", "經常做出批評", "無法控制謾罵的限度"],
    successLooksLike: "能賺錢，工作能發揮、工資能提升，有資產，不求虛名。",
    failureLooksLike: "不斷花費、工作不順、工資難有變動、資產有變動，需注意名聲。",
  },
  偏財: {
    successTraits: ["對他人照顧有加", "喜歡和他人建立關係和培養感情", "有凝聚他人的本能", "會主動解決問題", "果斷", "擁有自我創造力", "有崇高的理想和遠大的夢想", "有創意，聰明", "對於模棱兩可的看法極不認同", "堅強能幹", "熱情", "有影響力"],
    failureTraits: ["在親近的人面前會顯得脆弱", "害怕被拒絕／被討厭", "妒忌心重", "強硬的手段讓人感到厭惡", "好鬥", "有時候會顯得過分直率而傷害別人的感受", "無法妥善處理壓力", "慕戀權力", "會進行報復", "霸道"],
    successLooksLike: "有橫財的機會，能有薪水外的收入，有生意點子，能發展自由職業，能增加資產。",
    failureLooksLike: "不能貪橫財，難有薪水以外的收入、生意失敗、事業不穩定，有變賣資產的可能。",
  },
  正官: {
    successTraits: ["感激其他人的意見和貢獻", "跟隨正確的程序", "謙虛", "善良和樂於助人", "照顧每一個人", "安撫和穩定他人", "注重別人", "努力完成和平的目標", "有「未雨綢繆」的思維", "能夠一下子看清整個情況", "能夠和諧融入團隊的需求"],
    failureTraits: ["不喜歡在人群中突出自己", "害怕因為自己的表現比其他人好而使其他人失望", "看起來缺乏勇氣", "喜歡安全的做事方式", "會產生怨恨和憂鬱", "以消極的攻擊方式來表達生氣", "搞不清楚自己所要的事情", "害怕表現出真正的自己", "會壓抑自己的需求", "選擇逃避嚴重的情況", "善變，而且不知道自己要什麼"],
    successLooksLike: "掌權力，職位提升，文職工作多，與有權威的人打交道，名聲好，政績好，學業好。",
    failureLooksLike: "被削權，職位不保，文職工作多，被權威的人欺壓，名聲不好，政績不好，學業不好。",
  },
  七殺: {
    successTraits: ["持續跟進計劃，直至做完為止", "可靠", "對團隊忠心", "很強的責任感", "很有統領的風度", "熱情有趣", "重視感情或朋友關係", "態度認真誠懇", "遵守諾言", "堅信正義", "不容易放棄"],
    failureTraits: ["認為自己有必要不停地行動", "會忽略策略性的計劃", "反應過於敏感而且缺乏思考", "擔心自己做得太少而魯莽行事", "不容易相信別人", "會逃避冒險", "害怕會犯錯", "懷疑自己的目的", "不斷擴散的恐懼感", "經常懷疑別人", "喜歡唱反調"],
    successLooksLike: "軍銜好，開發新市場，名聲好，政績好、掌權、領導能力強、能帶隊。",
    failureLooksLike: "被削權，職位不保、名聲不好，政績不好、衝動、易得罪人。",
  },
  食神: {
    successTraits: ["天生的思想家", "重視教育與知識", "饒富創意", "從事藝術行業能有相當的成就", "面對困難時很快重新振作", "喜歡分享美好時光", "尊敬真實", "用本身的力量鼓舞他人", "不會出賣他人", "尊重他人的想法、理論和全新概念"],
    failureTraits: ["常發白日夢", "生活在夢幻之中", "無法面對殘酷的事實", "對生活的享受變得貪得無厭", "寄情享樂，逃避現實", "太過杞人憂天", "過分執著於保持快樂的形象", "以個人喜好去判斷他人", "害怕承諾", "逃避責任"],
    successLooksLike: "有福神，美食當前，能集中、能開業，有專業技術，工作穩定。",
    failureLooksLike: "無福神、易食物中毒、易分神、失業、無目標、工作不穩定。",
  },
  傷官: {
    successTraits: ["獨特的思想", "注重成效", "勤勞以及有效率", "永不厭倦地追求自己的夢想", "懂得讚揚對方", "風趣又有智慧", "適應力強", "掌握最新的消息", "注重革新", "縱觀大局的人"],
    failureTraits: ["自欺欺人", "誇大自己的能力", "過分的進取", "感覺自己永遠都不夠好", "害怕被低估或拒絕", "情緒容易被影響", "批評他人並認為別人的意見低劣", "拒絕接受別人的幫助", "相信自己的意見比別人優越"],
    successLooksLike: "腦筋靈活、心情好、交際良好、事業提升、喜事多、好的變化。",
    failureLooksLike: "腦筋不清晰，亂發脾氣，交際不良、毀掉事業，感情不好，不好的變化。",
  },
  正印: {
    successTraits: ["有責任感", "分析力強", "知識淵博", "很好的學習能力", "有文化修養", "不會輕言放棄", "與眾不同的見解", "心思縝密，有條不紊", "聰明，知識豐富"],
    failureTraits: ["太過自大", "害怕無法成為一個完美的自己", "會產生多疑症", "很難參與他人", "沉迷於悲傷中", "對別人的情緒非常敏感", "由情緒來做決定", "感情用事", "深受情緒波動的影響"],
    successLooksLike: "簽文書合同，單位提升，能買房屋，寫文章，拿文憑，發明成果，名譽提升，有宣傳品、文化作品、印章，能求財投資。",
    failureLooksLike: "合同有問題，文章出錯，業績差，發明失敗，名譽受損，求財投資失敗。",
  },
  偏印: {
    successTraits: ["注重獨立自主", "不會隨便做出背叛的事情", "不害怕去探索超乎想像的事情", "高度的集中力", "精細的觀察能力", "堅定真誠", "帶領別人探討新的想法和意見", "接受新的意見與多樣化的事物", "很有創新以及發明的頭腦"],
    failureTraits: ["太多想法", "不停地擔憂", "以幻想來逃避現實", "把自己的想法完全埋藏在心中", "內心敏感", "希望別人能夠接受自己", "過度依賴自己「獨立」的形象", "不與人分享感受", "無法處理自己的缺點", "認為他人都是膚淺或愚蠢的"],
    successLooksLike: "能買房屋，專科知識，理科知識，有名利，玄學知識，好的作品。",
    failureLooksLike: "名譽受損，半途而廢，騙局契約，毀名作品，破財合同，房屋變動。",
  },
  比肩: {
    successTraits: ["積極", "把所有人聯繫起來", "和諧可親", "令人感覺舒適", "嘗試從他人角度去看事情", "給別人提供支持", "協助有需要的人", "對任何事情保持樂觀的態度"],
    failureTraits: ["需要別人的關愛和注意", "依靠他人來令自己變得出色", "害怕變化無常的人與人之間的關係", "內心想法混亂", "太過注重他人的感受", "不清楚自己的需要", "與別人缺乏真正的溝通", "無法消解的仇恨", "分不清現實與期望", "不喜歡被批評"],
    successLooksLike: "結交好友，有奮鬥心態，言而有信，合夥能成，能賺錢，事業順暢，易得他人信任，逆境中奮發，能量滿滿。",
    failureLooksLike: "口舌，很好賭，與人爭鬥，言而無信，貪淫，合夥不順，耗財，阻滯困難，被排斥，被誹謗，皆是負能量、虛誇。",
  },
  劫財: {
    successTraits: ["建立關係網絡的能手", "能夠和其他人聯合起來", "以性格上的優勢領導他人", "有魅力和活潑", "堅持和有動力", "喜歡冒險與大膽", "以友善的態度對待他人", "激勵他人去做事", "適應力強，遇到挫折可以反彈"],
    failureTraits: ["矛盾的行為", "對於愛與恨相當極端", "不能確定自己的夢想和慾望", "需要被人喜歡與崇拜", "很容易受身邊的人影響", "容易捲入紛爭", "孤立自己", "搖擺不定"],
    successLooksLike: "交際良好，奮鬥心強，言而有信，能賺錢，事業有好變動，事事順利，能富裕，結合，排場好，名聲好。",
    failureLooksLike: "事非口舌，爭鬥，言而無信，好賭，破財，事業不好的變動，事事碰壁，貧困，離異，排場不好，被欺詐。",
  },
};

export interface SuccessFailureResult extends SuccessFailureProfile {
  god: string;
}

export function calculateSuccessFailure(chart: BaziChartResult): SuccessFailureResult {
  const god = chart.month.hiddenStems[0].tenGod;
  return { god, ...SUCCESS_FAILURE_BY_GOD[god] };
}

// ---------------------------------------------------------------------------
// 子女宮 (Children Palace) — source: 超越命運終極班 讲义 (1.pdf pages 364-370), re-rendered
// as clean page images 2026-07-15 (same corrupted-primary-PDF workaround as 身強身弱 above)
// and read directly rather than trusted from OCR alone, since several lines here turn on a
// single character (negation, 殺 vs a lookalike). Extracted verbatim except where noted below.
//
// Convention (page 365/368, explicit in source): 男命以官殺為子女星，女命以食傷為子女星.
//
// NOT implemented (logged as doubts, not guessed):
// - Male-side "無官殺易有子女" (page 365) — read literally off the page image, this states
//   the OPPOSITE direction of the parallel female statement ("女命無食傷不容易懷孕"). Likely
//   an authoring typo in the source slide (a dropped 不), but getting the direction wrong
//   would give exactly backwards advice, so this specific sub-condition is skipped entirely
//   for the male case rather than guessed in either direction.
// - "時柱入墓" (page 365) — implemented 2026-07-22, see palaceClashes below, once the 十二
//   長生 table was sourced (八字秘诀 1-168.pdf page 61).
// - "大運走子女星的死墓絕之地" (page 370) — still deferred even with the table now available:
//   "子女星" is a Ten-God CATEGORY (正官/七殺 or 食神/傷官), not a single stem, and a real
//   chart can have 0, 1, or 2 different literal stems occupying that category — which one's
//   own 十二長生 cycle to evaluate the 大運 branch against isn't specified by the source text,
//   so guessing would risk the exact mistake this project avoids.
// - 算子女數目 (page 368, counting the NUMBER of children) — explicitly a two-person
//   "夫妻共參" method requiring the partner's chart too, and the source's description doesn't
//   reduce to a precise count formula; not attempted here.
const CHILD_STAR_MALE = new Set(["正官", "七殺"]);
const CHILD_STAR_FEMALE = new Set(["食神", "傷官"]);
const CHILD_ANTAGONIST_MALE = new Set(["食神", "傷官"]); // 食傷剋洩官殺
const CHILD_ANTAGONIST_FEMALE = new Set(["正印", "偏印"]); // 印剋制食傷
const MALE_UNFAVORABLE_LUCK_GODS = new Set(["食神", "傷官", "正印", "偏印", "比肩", "劫財"]);
const FEMALE_UNFAVORABLE_LUCK_GODS = new Set(["正官", "七殺", "正財", "偏財", "正印", "偏印"]);

// 三刑 (Three Punishments) — standard classical table (public domain, not specific to this
// course), needed to evaluate the source's own "地支沖刑"/"天合地刑"/"天剋地刑" wording.
const XING_GROUPS: string[][] = [["寅", "巳", "申"], ["丑", "戌", "未"]];
const XING_MUTUAL: Record<string, string> = { 子: "卯", 卯: "子" };
const XING_SELF = new Set(["辰", "午", "酉", "亥"]);
function branchXing(a: string, b: string): boolean {
  if (a === b) return XING_SELF.has(a);
  for (const g of XING_GROUPS) if (g.includes(a) && g.includes(b)) return true;
  return XING_MUTUAL[a] === b;
}
const ELEMENT_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
function stemKe(a: string, b: string): boolean {
  return ELEMENT_KE[STEM_ELEMENT_LOCAL[a]] === STEM_ELEMENT_LOCAL[b];
}

export interface ChildStarPosition {
  position: "年干" | "月干" | "時干" | "年支" | "月支" | "日支" | "時支";
  stem?: string;
  branch?: string;
  god: string;
  isChildStar: boolean;
}
export interface ChildbirthTimingSignal {
  condition: string;
  detail: string;
}
export interface ChildrenPalaceResult {
  childStarPositions: ChildStarPosition[];
  presenceFlags: string[];
  childStarNature: { position: string; god: string; nature: "喜神" | "忌神" }[];
  hourPillarNature: "喜神" | "忌神";
  hourPillarDetail: string;
  palaceClashes: string[];
  quadrant: "星好宮好" | "星好宮差" | "星差宮好" | "星差宮差";
  quadrantDetail: string;
  luckCycleFavorable: boolean | null;
  luckCycleDetail: string | null;
  timingSignals: ChildbirthTimingSignal[];
  miscarriageRiskFlags: { condition: string; detail: string }[];
}

// ---------------------------------------------------------------------------
// 八字七大凶局 (Seven Great Ominous Patterns) — 2 of the 7 conditions implemented here.
// Source: 超越命運終極班 2023讲义 (bzav133888.pdf, clean duplicate 1.pdf) page 301
// (忌神攻身) and page 227 (傷官見官格／官殺攻身格 — technically from the course's separate
// 十神組合格局 chapter, not the 七大凶局 chapter itself, but grouped with 忌神攻身 here since
// both are the same "身強/身弱 attacked by an unfavorable pattern" family of risk flags, and
// both are directly computable from data this project already has).
//
// NOT implemented (deferred, not guessed) — the other 5 items in the source's own 7-item
// list (page 301-318): 凶運 (needs a full 10-year 大運 忌神 classification not built), 四柱
// 搖動 (needs a 4-pillar-vs-4-pillar clash/combine matrix), 納音五行 (a full 納音 lookup
// table now exists — baziChart.ts's nayin() — but the exact triggering condition's wording
// from page 301-318 hasn't been re-extracted, so still deferred rather than guessed), 用神
// 被沖克／破格 (needs a per-useful-god clash check not yet built), 犯太歲 (already covered
// by the existing Luck-Cycles tool's own 太歲 handling), and the source's own literal item 7
// "月令衰弱／殺攻官攻" (page 318 — a 十二長生 table now exists too, same caveat: this
// specific condition's exact wording hasn't been re-extracted; the 官殺攻身/傷官見官
// formulation used below comes from page 227 instead, which needed no such table).
export interface DangerPatternHit {
  name: string;
  detail: string;
}

export function calculateDangerPatterns(
  chart: BaziChartResult,
  dayMasterStrength: DayMasterStrengthResult,
  flowingYear: { stem: string; branch: string }
): DangerPatternHit[] {
  const hits: DangerPatternHit[] = [];
  const dayStem = chart.day.stem;
  const flowingYearStemGod = tenGod(dayStem, flowingYear.stem);
  const flowingYearBranchMainQiGod = tenGod(dayStem, HIDDEN_STEMS[flowingYear.branch][0]);

  // 1. 忌神攻身（印攻、泄身）— page 301, checked against 流年's stem OR branch main-qi
  // ("包含天干或地支", stated explicitly in the source).
  if (dayMasterStrength.category === "身強") {
    if (["正印", "偏印"].includes(flowingYearStemGod) || ["正印", "偏印"].includes(flowingYearBranchMainQiGod)) {
      hits.push({
        name: "忌神攻身（印攻）",
        detail: `身強命局遇流年「${flowingYear.stem}${flowingYear.branch}」出現正印或偏印，是忌神攻身（印攻），當年容易出現健康問題與運勢波動。`,
      });
    }
  } else {
    if (["食神", "傷官"].includes(flowingYearStemGod) || ["食神", "傷官"].includes(flowingYearBranchMainQiGod)) {
      hits.push({
        name: "忌神攻身（泄身）",
        detail: `身弱命局遇流年「${flowingYear.stem}${flowingYear.branch}」出現食神或傷官，是泄身，會令身弱的情況更加明顯。`,
      });
    }
  }

  // 2. 傷官見官格／官殺攻身格 — page 227, checked against the natal chart (stems + branch
  // main-qi across all 4 pillars, day stem excluded since it's the day master itself).
  const allGods = [
    chart.year.stemTenGod, chart.year.hiddenStems[0].tenGod,
    chart.month.stemTenGod, chart.month.hiddenStems[0].tenGod,
    chart.hour.stemTenGod, chart.hour.hiddenStems[0].tenGod,
  ];
  if (allGods.includes("傷官") && allGods.includes("正官")) {
    hits.push({
      name: "傷官見官格",
      detail: `命局中傷官與正官同時出現，古法稱「傷官見官，為禍百端」${dayMasterStrength.category === "身強" ? "，身強者尤忌" : ""}，容易有意外、是非或健康方面的波折，宜多加留意。`,
    });
  }
  const guanShaCount = allGods.filter((g) => g === "正官" || g === "七殺").length;
  if (dayMasterStrength.category === "身弱" && guanShaCount >= 2) {
    hits.push({
      name: "官殺攻身格",
      detail: "命局官殺旺而日主身弱，寡不敵眾，容易缺乏貴人相助，出門易遇小人，宜多加留意人際應對與健康。",
    });
  }

  return hits;
}

export function calculateChildrenPalace(
  chart: BaziChartResult,
  isMale: boolean,
  dayMasterStrength: DayMasterStrengthResult,
  luckCycle: { stem: string; branch: string } | null,
  flowingYear: { stem: string; branch: string } | null
): ChildrenPalaceResult {
  const dayStem = chart.day.stem;
  const dayBranch = chart.day.branch;
  const hourStem = chart.hour.stem;
  const hourBranch = chart.hour.branch;
  const hourBranchMainQi = chart.hour.hiddenStems[0];

  const childStarSet = isMale ? CHILD_STAR_MALE : CHILD_STAR_FEMALE;
  const antagonistSet = isMale ? CHILD_ANTAGONIST_MALE : CHILD_ANTAGONIST_FEMALE;

  const childStarPositions: ChildStarPosition[] = [
    { position: "年干", stem: chart.year.stem, god: chart.year.stemTenGod, isChildStar: childStarSet.has(chart.year.stemTenGod) },
    { position: "月干", stem: chart.month.stem, god: chart.month.stemTenGod, isChildStar: childStarSet.has(chart.month.stemTenGod) },
    { position: "時干", stem: hourStem, god: chart.hour.stemTenGod, isChildStar: childStarSet.has(chart.hour.stemTenGod) },
    { position: "年支", branch: chart.year.branch, god: chart.year.hiddenStems[0].tenGod, isChildStar: childStarSet.has(chart.year.hiddenStems[0].tenGod) },
    { position: "月支", branch: chart.month.branch, god: chart.month.hiddenStems[0].tenGod, isChildStar: childStarSet.has(chart.month.hiddenStems[0].tenGod) },
    { position: "日支", branch: dayBranch, god: chart.day.hiddenStems[0].tenGod, isChildStar: childStarSet.has(chart.day.hiddenStems[0].tenGod) },
    { position: "時支", branch: hourBranch, god: hourBranchMainQi.tenGod, isChildStar: childStarSet.has(hourBranchMainQi.tenGod) },
  ];
  const antagonistCount = childStarPositions.filter((p) => antagonistSet.has(p.god)).length;
  const childStarCount = childStarPositions.filter((p) => p.isChildStar).length;

  // 子女星-有無力 (page 365).
  const presenceFlags: string[] = [];
  if (isMale) {
    if (antagonistCount >= 2) presenceFlags.push("命局食傷偏多，剋洩官殺（子女星），不易有子女。");
  } else {
    if (antagonistCount >= 2) presenceFlags.push("命局印星偏多，剋制食傷（子女星），不容易懷孕。");
    if (childStarCount === 0) presenceFlags.push("命局不見食傷（子女星），不容易懷孕。");
  }

  // 子女星-喜忌神 (page 365), cross-referenced against 身強身弱 的喜用神結果.
  const childStarNature = childStarPositions
    .filter((p) => p.isChildStar)
    .map((p) => {
      const useful = p.stem ? dayMasterStrength.usefulGodsByStem.includes(p.god) : dayMasterStrength.usefulGodsByBranch.includes(p.god);
      return { position: p.position, god: p.god, nature: (useful ? "喜神" : "忌神") as "喜神" | "忌神" };
    });

  // 子女宮 — 時柱為喜神／忌神 (page 366).
  const hourStemUseful = dayMasterStrength.usefulGodsByStem.includes(chart.hour.stemTenGod);
  const hourBranchUseful = dayMasterStrength.usefulGodsByBranch.includes(hourBranchMainQi.tenGod);
  const hourPillarNature: "喜神" | "忌神" = hourStemUseful || hourBranchUseful ? "喜神" : "忌神";
  const hourPillarDetail =
    hourPillarNature === "喜神"
      ? "時柱透幹通根為喜神，雖喜神未必就是子息星，亦代表子女有成，可斷晚年有子女照應，得享清福。"
      : "時柱為忌神，子女緣薄，即使子女成材，事孝必有力無心，晚年難有兒子榮繞膝下。";

  // 子女宮-沖克 (page 366).
  const palaceClashes: string[] = [];
  const stemsClash = stemKe(dayStem, hourStem) || stemKe(hourStem, dayStem);
  if (stemsClash) palaceClashes.push("日柱與時柱天幹相克：表面分歧，兩代人多語言沖突，意見相左，缺乏溝通。");
  const branchChongHit = branchChong(dayBranch, hourBranch);
  const branchXingHit = !branchChongHit && branchXing(dayBranch, hourBranch);
  if (branchChongHit) palaceClashes.push("日柱與時柱地支相沖：根基禍害，影響大而深遠，多見諸關系破裂，親子離異或傷病夭亡之類。");
  else if (branchXingHit) palaceClashes.push("日柱與時柱地支相刑：根基禍害，影響大而深遠，多見諸關系破裂，親子離異或傷病夭亡之類。");
  if (stemsClash && (branchChongHit || branchXingHit)) {
    palaceClashes.push("日時兩柱天克地沖或天克地刑：可斷夫妻離異，而殃及子女，造成兩代關系永遠決裂，又可斷為婦女產厄，子女出生時有意外，母子壹同出現兇險。");
  }
  // 時柱入墓 (page 365) — added 2026-07-22 once the 十二長生 table became available (source:
  // 八字秘诀 1-168.pdf page 61). Evaluated relative to the day master's own stem against the
  // hour branch, the standard/default convention for this table (十二長生 states describe the
  // day master's own life-force stage at a given branch unless a specific OTHER star's stem is
  // named — no such stem is named here, this condition names only "時柱").
  if (lifeStage(dayStem, hourBranch) === "墓") {
    palaceClashes.push("時柱入墓：日主在時支走入墓庫，子女宮的力量較弱，容易影響子女緣分或子女的成就發展。");
  }

  // 星宮同參 (page 367).
  const starGood = childStarNature.some((c) => c.nature === "喜神");
  const gongGood = hourPillarNature === "喜神";
  let quadrant: ChildrenPalaceResult["quadrant"];
  let quadrantDetail: string;
  if (starGood && gongGood) {
    quadrant = "星好宮好";
    quadrantDetail = "子女成材，一生順利，光耀父母。";
  } else if (starGood && !gongGood) {
    quadrant = "星好宮差";
    quadrantDetail = "子女有成，事孝有力無心，關系疏離，也可能相反，子女孝順，卻有心無力，或子女賢能早亡。";
  } else if (!starGood && gongGood) {
    quadrant = "星差宮好";
    quadrantDetail = "子女成就不大，年幼是父母的負累，出身離巢後，與父母關系疏離，父母反得安樂。";
  } else {
    quadrant = "星差宮差";
    quadrantDetail = "子女一是頑愚，一是品劣，若非二者，也會無心讀書，令父母費盡唇舌，也主父母子女關系緊張，聚少離多。";
  }

  // 男女命的運勢 (page 368) — is the CURRENT 大運 favorable for having children.
  let luckCycleFavorable: boolean | null = null;
  let luckCycleDetail: string | null = null;
  if (luckCycle) {
    const unfavSet = isMale ? MALE_UNFAVORABLE_LUCK_GODS : FEMALE_UNFAVORABLE_LUCK_GODS;
    const cycleStemGod = tenGod(dayStem, luckCycle.stem);
    const cycleBranchGod = tenGod(dayStem, HIDDEN_STEMS[luckCycle.branch][0]);
    const unfavorable = unfavSet.has(cycleStemGod) || unfavSet.has(cycleBranchGod);
    luckCycleFavorable = !unfavorable;
    luckCycleDetail = unfavorable
      ? isMale
        ? "現行大運多見傷食、印、劫比等剋耗官殺（子女星）之氣，此運求子較不順。"
        : "現行大運多見官殺、財、印等剋耗食傷（子女星）之氣，此運求子較不順。"
      : "現行大運未見明顯剋耗子女星之氣，求子運勢相對平順。";
  }

  // 推算生育之年 (page 369).
  const timingSignals: ChildbirthTimingSignal[] = [];
  if (flowingYear) {
    if (STEM_HE[hourStem] === flowingYear.stem && BRANCH_HE[hourBranch] === flowingYear.branch) {
      timingSignals.push({ condition: "時柱天合地合", detail: `流年（${flowingYear.stem}${flowingYear.branch}）與時柱（${hourStem}${hourBranch}）天合地合，可能懷孕生子。` });
    }
    if (STEM_HE[hourStem] === flowingYear.stem && branchChong(hourBranch, flowingYear.branch)) {
      timingSignals.push({ condition: "時柱天合地衝", detail: `流年（${flowingYear.stem}${flowingYear.branch}）與時柱（${hourStem}${hourBranch}）天合地衝，可能懷孕生子。` });
    }
    if (STEM_HE[hourStem] === flowingYear.stem && branchXing(hourBranch, flowingYear.branch)) {
      timingSignals.push({ condition: "時柱天合地刑", detail: `流年（${flowingYear.stem}${flowingYear.branch}）與時柱（${hourStem}${hourBranch}）天合地刑，可能懷孕生子。` });
    }
    if (STEM_CHONG[hourStem] === flowingYear.stem && branchChong(hourBranch, flowingYear.branch)) {
      timingSignals.push({ condition: "時柱天剋地衝", detail: `流年（${flowingYear.stem}${flowingYear.branch}）與時柱（${hourStem}${hourBranch}）天剋地衝，可能懷孕生子，惟需留意波折或意外。` });
    }
    if (STEM_CHONG[hourStem] === flowingYear.stem && branchXing(hourBranch, flowingYear.branch)) {
      timingSignals.push({ condition: "時柱天剋地刑", detail: `流年（${flowingYear.stem}${flowingYear.branch}）與時柱（${hourStem}${hourBranch}）天剋地刑，可能懷孕生子，惟需留意波折或意外。` });
    }
    const yearStemGod = tenGod(dayStem, flowingYear.stem);
    const yearBranchGod = tenGod(dayStem, HIDDEN_STEMS[flowingYear.branch][0]);
    if (childStarSet.has(yearStemGod) || childStarSet.has(yearBranchGod)) {
      timingSignals.push({
        condition: "流年見子息星",
        detail: `流年（${flowingYear.stem}${flowingYear.branch}）見${isMale ? "官殺" : "食傷"}（子息星），是可能懷孕生子的一年，惟命中率不高，須與上述星宮同參條件合參。`,
      });
    }
  }

  // 流產墮胎 (page 370).
  const miscarriageRiskFlags: { condition: string; detail: string }[] = [];
  const shiShangCount = childStarPositions.filter((p) => p.god === "食神" || p.god === "傷官").length;
  if (dayMasterStrength.category === "身弱" && shiShangCount >= 2) {
    miscarriageRiskFlags.push({ condition: "日元很弱而食神傷官重", detail: "食傷也代表子女，但食傷多而身體弱，則受不起子女的耗泄，這類女人不難懷上，但是也很容易流產。" });
  }
  // "子女星被印星沖克嚴重" — approximated as: a 正印/偏印 position's branch clashes (六沖) a
  // child-star position's branch. The source doesn't define "嚴重" mechanically; this is a
  // reasonable proxy, not a verbatim rule.
  const yinPositions = childStarPositions.filter((p) => p.god === "正印" || p.god === "偏印");
  const childStarBranchPositions = childStarPositions.filter((p) => p.isChildStar && p.branch);
  const yinClashesChildStar = yinPositions.some((yp) => yp.branch && childStarBranchPositions.some((cp) => cp.branch && branchChong(yp.branch!, cp.branch!)));
  if (yinClashesChildStar) {
    miscarriageRiskFlags.push({ condition: "子女星被印星沖克嚴重", detail: "子女星被沖克，也表示懷孕不順利，多波折和災厄，要先經歷波折。" });
  }
  const hourClashedNatally = [chart.year.branch, chart.month.branch, dayBranch].some((b) => branchChong(b, hourBranch) || branchXing(b, hourBranch));
  const hourClashedByLuck = luckCycle ? branchChong(luckCycle.branch, hourBranch) : false;
  if (hourClashedNatally || hourClashedByLuck) {
    miscarriageRiskFlags.push({ condition: "時柱被刑沖，或大運沖時柱", detail: "時柱代表子女的宮位，是子女所在地方，如果被沖厲害，則子女方面不穩定、不順利，過程會多問題和災，或是要先有流產經歷後才能懷孕生育。" });
  }
  const voidBranches = calculateVoidBranches(dayStem, dayBranch);
  const childStarInVoid = childStarBranchPositions.some((cp) => cp.branch && voidBranches.includes(cp.branch));
  if (childStarInVoid) {
    miscarriageRiskFlags.push({ condition: "子女星落空亡", detail: "子女星落空亡，不利懷孕生育，比較遲比較晚，日後跟子女緣分稍薄。" });
  }
  if (LIU_XIA[dayStem] === hourBranch) {
    miscarriageRiskFlags.push({ condition: "時辰見神煞流霞煞", detail: "這個煞女人時辰碰到主要主難產，要特別小心難產。" });
  }

  return {
    childStarPositions,
    presenceFlags,
    childStarNature,
    hourPillarNature,
    hourPillarDetail,
    palaceClashes,
    quadrant,
    quadrantDetail,
    luckCycleFavorable,
    luckCycleDetail,
    timingSignals,
    miscarriageRiskFlags,
  };
}


// 八字全解 — frameworks from the flagship course "2022 超越命運終極班 USD2197" (罗一鸣,
// 龍巖風水命理研究院) plus the teacher's own private reference site (sites.google.com/view/
// zhugece, briefly re-published 2026-07-15 for this crawl — see data/zhugece_site_mirror/
// and pipeline/crawl_zhugece_site.py). Distinct from worker/src/lib/wealthBazi.ts, which is
// sourced from a different (wealth-focused) course.
import { tenGod, HIDDEN_STEMS, lifeStage, branchAnHe, shiftGanzhi, type BaziChartResult } from "./baziChart";
import { STEM_HE as SHARED_STEM_HE, STEM_CHONG, LIU_HE, SAN_HE, isChong, isHai, isLiuHe, isXing, banHeType } from "./branchRelations";
import { type SpecialPattern } from "./specialPattern";
import { helpScore } from "./wuxingScore";
import { natalHeHua, stemsHaveYin, branchesHaveYin, xiYongTiyao, rankElements, STEM_EL, type HeHuaNote, type XiYongTiyao } from "./yongShen";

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
  /** 幫身分數 (比劫+印 五行 score incl. 日干, out of 8) — decides 身強 (>4) / 身弱 (<4). */
  score: number;
  /** Old 讲义 八分法 count (0-7), kept for reference and the 日主極弱 flag. */
  positionScore: number;
  category: "身強" | "身弱";
  tiebreakUsed: boolean;
  breakdown: StrengthPosition[];
  usefulGodsByStem: string[];
  usefulGodsByBranch: string[];
  /** 用神 as elements, ranked by the 讲义 喜用提要 (pp.76-80); first = 首選. */
  usefulElementsByStem: string[];
  usefulElementsByBranch: string[];
  tiyao: XiYongTiyao | null;
  /** Successful natal 合化 (讲义 pp.61-71) and whether they changed the 印 check of p.49. */
  heHua: HeHuaNote[];
  yinChangedByHeHua: { stem: boolean; branch: boolean };
  /** 從強 (family 專旺格) / 從弱 (family 從弱格) by the 日主分數 cut-offs (teacher's software, owner 2026-12-09);
   *  category is then the side its 用神 come from (從強 → 身弱, 從弱 → 身強 — 「以身弱/身強取用神」). */
  specialPattern: SpecialPattern | null;
  /** 財富能量 / 貴家康能量 (teacher's report fields, owner OK 2026-12-09), fixed for life. */
  energies: ChartEnergies;
}

export interface ChartEnergies {
  wealth: { element: string; family: "財星" | "比劫" };
  guiJiaKang: { element: string; family: "食傷" | "印星" };
}
// The teacher's 「財富能量」 and 「貴家康能量」 follow the side the 用神 come from (category, already flipped for
// 從強/從弱): 身強 side → 財 and 食傷 (a strong 日主 earns by spending its strength); 身弱 side → 比劫 and 印 (earn
// with partners and peers; 貴人, family and health come from support). Decoded from 3 teacher reports: #29 ~2023
// (身強) 木/水 → 2027 (從強) 金/土, and #26 (從弱) 土/火. The teacher's 「小羅AI」 confirmed both are 本命, fixed,
// and that 金 here means earning 「通過合作夥伴、朋友、同行」 (比劫).
export function chartEnergies(dmEl: string, category: "身強" | "身弱"): ChartEnergies {
  const yin = Object.keys(NEXT).find((k) => NEXT[k] === dmEl) ?? "";
  return category === "身強"
    ? { wealth: { element: CTRL[dmEl], family: "財星" }, guiJiaKang: { element: NEXT[dmEl], family: "食傷" } }
    : { wealth: { element: dmEl, family: "比劫" }, guiJiaKang: { element: yin, family: "印星" } };
}

const GOD_REL: Record<string, "same" | "gen" | "out" | "ctrl" | "ctrlby"> = {
  比肩: "same", 劫財: "same", 正印: "gen", 偏印: "gen", 食神: "out", 傷官: "out", 正財: "ctrl", 偏財: "ctrl", 正官: "ctrlby", 七殺: "ctrlby",
};
const NEXT: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" }; // 生
const CTRL: Record<string, string> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" }; // 克
function godsToElements(gods: string[], dm: string): string[] {
  const out: string[] = [];
  for (const g of gods) {
    const r = GOD_REL[g];
    const el =
      r === "same" ? dm
      : r === "gen" ? Object.keys(NEXT).find((k) => NEXT[k] === dm)!
      : r === "out" ? NEXT[dm]
      : r === "ctrl" ? CTRL[dm]
      : Object.keys(CTRL).find((k) => CTRL[k] === dm)!;
    if (!out.includes(el)) out.push(el);
  }
  return out;
}

/** 從強/從弱 cut-offs on the 日主分數 (teacher's software, see calculateDayMasterStrength). */
export const CONG_QIANG_MIN = 6.5;
export const CONG_RUO_MAX = 1.8;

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
  // 2026-12-09 owner ruling: 強弱 by the teacher's weighted 幫身分數 (wuxingScore.helpScore, out of 8),
  // not the 讲义 八分法 count. breakdown/positionScore keep the old per-position view (portal 「幫身」
  // marks, 日主極弱 flag). Exactly 4.0 still uses the 讲义 月令 tiebreak (the teacher's tie rule is unknown).
  const positionScore = breakdown.filter((p) => p.counted).length;
  const score = helpScore(chart);

  let category: "身強" | "身弱";
  let tiebreakUsed = false;
  if (score > 4) category = "身強";
  else if (score < 4) category = "身弱";
  else {
    tiebreakUsed = true;
    const monthQiGod = chart.month.hiddenStems[0].tenGod;
    category = STRENGTH_GODS.has(monthQiGod) ? "身強" : "身弱";
  }

  const plainStemYin = stemPositions.some((p) => YIN_GODS.has(p.god));
  const plainBranchYin = branchPositions.some((p) => YIN_GODS.has(p.god));
  // p.49 exceptions: 印 that is 合化掉 doesn't count; other stems 合化成印 do (lib/yongShen.ts).
  const gz = {
    year: chart.year.stem + chart.year.branch,
    month: chart.month.stem + chart.month.branch,
    day: chart.day.stem + chart.day.branch,
    hour: chart.hour.stem + chart.hour.branch,
  };
  const hua = natalHeHua(gz);
  const stemYin = stemsHaveYin(gz, hua);
  const branchYin = branchesHaveYin(gz, hua);
  const stemHasYin = stemYin ? "印" : "無印";
  const branchHasYin = branchYin ? "印" : "無印";
  const dmEl = STEM_EL[chart.day.stem];
  const tiyao = xiYongTiyao(chart.day.stem, chart.month.branch);

  // 從強/從弱 — owner ruling 2026-12-09: the teacher's software, not the 讲义 pp.88-94 structure
  // (detectSpecialPattern, kept in specialPattern.ts for reference). His reports label by 日主分數 alone:
  // 6.6/7.0/7.2/7.4 從強 (6.4 still 身強), 1.2/1.4/1.6 從弱 (2.0/2.8 still 身弱) — cut-offs set at the midpoints.
  // 從強 「以身弱取用神」, 從弱 「以身強取用神」: the 用神 are the ordinary 身弱 / 身強 ones (matches his 7 從 reports).
  // category = the side the 用神 are taken from (從強 → 身弱, 從弱 → 身強), so 用神, 忌神攻身 and the grid
  // follow the teacher; the 從 label itself is specialPattern (portal shows it instead of category).
  const cong = score >= CONG_QIANG_MIN ? "從強" : score <= CONG_RUO_MAX ? "從弱" : null;
  if (cong) category = cong === "從強" ? "身弱" : "身強";
  const useCat = category;
  const gods = { stem: USEFUL_GOD_RULES[useCat][stemHasYin], branch: USEFUL_GOD_RULES[useCat][branchHasYin] };
  let elStem = rankElements(godsToElements(gods.stem, dmEl), tiyao);
  let elBranch = rankElements(godsToElements(gods.branch, dmEl), tiyao);
  let special: SpecialPattern | null = null;
  if (cong) {
    const genEl = Object.keys(NEXT).find((k) => NEXT[k] === dmEl)!;
    // 從強 follows its own strength: 比劫 first, then 印 (the 白話 note relies on this order).
    const lead = (els: string[]) => (cong === "從強" ? [dmEl, genEl].filter((e) => els.includes(e)).concat(els.filter((e) => e !== dmEl && e !== genEl)) : els);
    elStem = lead(elStem);
    elBranch = lead(elBranch);
    const all = [...new Set([...elStem, ...elBranch])];
    special = {
      family: cong === "從強" ? "專旺格" : "從弱格",
      name: cong === "從強" ? "從強格" : "從弱格",
      short: cong === "從強" ? `從強（全盤${dmEl}氣）` : "從弱（順著大勢走）",
      usefulElements: all,
      usefulGods: gods.stem,
      avoidElements: ["木", "火", "土", "金", "水"].filter((e) => !all.includes(e)),
      reasons: [cong === "從強"
        ? `日主分數 ${score} ≥ ${CONG_QIANG_MIN}：從強，以身弱取用神`
        : `日主分數 ${score} ≤ ${CONG_RUO_MAX}：從弱，以身強取用神`],
    };
  }

  return {
    score,
    positionScore,
    category,
    tiebreakUsed,
    breakdown,
    usefulGodsByStem: gods.stem,
    usefulGodsByBranch: gods.branch,
    usefulElementsByStem: elStem,
    usefulElementsByBranch: elBranch,
    tiyao,
    heHua: hua.notes,
    yinChangedByHeHua: { stem: stemYin !== plainStemYin, branch: branchYin !== plainBranchYin },
    specialPattern: special,
    energies: chartEnergies(STEM_EL[chart.day.stem], category),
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
// Relation tables come from the shared branchRelations.ts (single source of truth, 八字秘诀 pp.6-16).
const STEM_HE: Record<string, string> = Object.fromEntries(Object.entries(SHARED_STEM_HE).map(([k, v]) => [k, v.partner]));
const BRANCH_HE: Record<string, string> = Object.fromEntries(Object.entries(LIU_HE).map(([k, v]) => [k, v.partner]));
const branchChong = isChong;
const SAN_HE_GROUP: Record<string, string[]> = Object.fromEntries(
  SAN_HE.flatMap((g) => [...g.group].map((b) => [b, [...g.group]])),
);
const MU_KU_BRANCHES = new Set(["辰", "戌", "丑", "未"]); // 墓庫
const TAO_HUA_BRANCHES = new Set(["子", "午", "卯", "酉"]); // 桃花
const YI_MA_BRANCHES = new Set(["寅", "申", "巳", "亥"]); // 驛馬

export interface RelationshipTimingSignal {
  condition: 1 | 2 | 3 | 4 | 5 | 6;
  detail: string;
}

export function calculateRelationshipTiming(
  chart: BaziChartResult,
  flowingYear: { stem: string; branch: string },
  isMale?: boolean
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
  // Condition 6 is gender-specific (女命夫星 = 官殺, 男命妻星 = 財); only the matching one is shown.
  if (isMale !== true && (OFFICER_GODS.has(flowingYearStemGod) || OFFICER_GODS.has(flowingYearBranchMainQi))) {
    signals.push({ condition: 6, detail: `流年出現官殺星（女命夫星），容易有感情或婚姻的感應（此條主要適用於女命）。` });
  }
  if (isMale !== false && (WEALTH_GODS.has(flowingYearStemGod) || WEALTH_GODS.has(flowingYearBranchMainQi))) {
    signals.push({ condition: 6, detail: `流年出現正偏財星（男命妻星），容易有感情或婚姻的感應（此條主要適用於男命）。` });
  }
  return signals;
}

// ---------------------------------------------------------------------------
// 合婚判斷法 (Marriage Compatibility Method) — compares two people's 年柱 branches.
// Source: 超越命運終極班 讲义 (1.pdf page 352), extracted verbatim, no ambiguity.

export interface CompatibilityResult {
  relation: "合" | "衝" | "害" | "同" | "無";
  detail: string;
}

export function calculateYearPillarCompatibility(branchA: string, branchB: string): CompatibilityResult {
  if (branchA === branchB) return { relation: "同", detail: "雙方年支相同（同氣），代表雙方家庭背景一致。" };
  if (isLiuHe(branchA, branchB) || banHeType(branchA, branchB) === "半合") {
    return { relation: "合", detail: "雙方年支相合（三合或六合），代表雙方家長會互相走動、往來。" };
  }
  // 拱 (two of a 三合 group without 子午卯酉): owner ruling 2026-12-05 — still 合, but weak and latent.
  if (banHeType(branchA, branchB) === "拱合") {
    return { relation: "合", detail: "雙方年支相拱（潛在、較弱的合），雙方家長有往來的意願，但關係不如六合、三合緊密。" };
  }
  if (branchChong(branchA, branchB)) return { relation: "衝", detail: "雙方年支相衝，代表雙方家庭背景不同。" };
  if (isHai(branchA, branchB)) return { relation: "害", detail: "雙方年支相害，代表雙方家長互不往來。" };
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

// 2026-12-05 REWRITE — owner ruling: 神煞 follow the 讲义, primarily 八字秘诀 1-168.pdf PDF pages 70-77
// (file: 00. Courses/羅一鳴/01. 八字/八字秘诀 1-168.pdf; "page" = PDF page, the scan is 2 book pages per
// PDF page), and「四柱都看」(every star is checked across all four pillars). Tables:
//   p74 以日干見地支神煞: 天乙貴人/咸池/文昌/祿神/羊刃/紅艷/陰陽刃/血刃/學堂/流霞/飛刃/金輿
//   p75 以日支對地支神煞: 華蓋/將星/驛馬/桃花/血刃/孤辰/金匱/寡宿/劫煞/亡神
//   p76 月神: 天德/月德/天醫 · 以年支對地支神煞: 龍德/金匱/紅鸞/天狗/勾絞/歲破/五鬼/桃花/血刃/天罡
//   p77 年支神煞 (坐煞/向煞/歲煞…太歲): yearly/house stars, not natal 神煞 chips — not used here.
//   p73 八字神煞表: 金神貴/福星貴/魁罡/三奇貴格/六秀/十靈日/太極貴人/進神/十惡大敗
//   p70-72 八字神煞吉凶: the meanings used below.
// Rules applied:
//   - A star looked up FROM a branch (日支 or 年支) only counts in the OTHER pillars, never the key pillar
//     matching itself. The tables point outward, and the teacher's own charts confirm it (樣本B 卯→將星卯,
//     樣本M 酉→金匱酉, 樣本L 午→將星/金匱午: none of these are shown by the teacher).
//   - 福星貴 / 十惡大敗: p73 prints「日柱」, but the owner ruled 四柱 for every star, so all pillars are checked.
//   - 祿神 辛: p74 prints 丑, an apparent misprint (every classical source and the teacher's own software
//     give 酉); 酉 is used. Flagged to the owner.
//   - 羊刃: p74 has separate 羊刃 and 陰陽刃 columns that differ for yin stems (乙寅/辰…). The teacher's
//     software labels the 陰陽刃 values as 羊刃 (樣本A 辛→戌), so that column is used. Flagged.
//   - 年血刃 = p76 年支 血刃 table (matches the teacher on 樣本C 子→戌 and 樣本B 未→卯). The p74 日干 and
//     p75 日支 血刃 columns and the teacher's「月血刃」 are not shown until their rule is confirmed.
//   - 咸池 (p74, by 日干) not shown: the teacher's software shows 日桃花/年桃花 (p75/p76 桃花) instead.
//   - Kept from 超越命運終極班 2023讲义 pp.150-170 (not in 八字秘诀 70-77): 八專, 九丑, 陰差陽錯, 陰陽煞,
//     天喜, 隔角, 天赦貴 (also p71). 天德合/月德合 added (classical, see below). Not yet implemented: 學士 (rule not found), 元辰 (p165, needs gender), 月血刃 (rule not found).
export const TIAN_YI_GUI_REN: Record<string, string[]> = { 甲: ["未", "丑"], 乙: ["申", "子"], 丙: ["酉", "亥"], 丁: ["酉", "亥"], 戊: ["丑", "未"], 己: ["子", "申"], 庚: ["丑", "未"], 辛: ["午", "寅"], 壬: ["卯", "巳"], 癸: ["卯", "巳"] };
const WEN_CHANG: Record<string, string> = { 甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申", 己: "酉", 庚: "亥", 辛: "子", 壬: "寅", 癸: "卯" };
export const YI_MA: Record<string, string> = { 子: "寅", 丑: "亥", 寅: "申", 卯: "巳", 辰: "寅", 巳: "亥", 午: "申", 未: "巳", 申: "寅", 酉: "亥", 戌: "申", 亥: "巳" };
const TAO_HUA: Record<string, string> = { 子: "酉", 丑: "午", 寅: "卯", 卯: "子", 辰: "酉", 巳: "午", 午: "卯", 未: "子", 申: "酉", 酉: "午", 戌: "卯", 亥: "子" };
const YEAR_XUE_REN: Record<string, string> = { 子: "戌", 丑: "酉", 寅: "申", 卯: "未", 辰: "午", 巳: "巳", 午: "辰", 未: "卯", 申: "寅", 酉: "丑", 戌: "子", 亥: "亥" };
const JIE_SHA: Record<string, string> = { 子: "巳", 丑: "寅", 寅: "亥", 卯: "申", 辰: "巳", 巳: "寅", 午: "亥", 未: "申", 申: "巳", 酉: "寅", 戌: "亥", 亥: "申" };
const WANG_SHEN: Record<string, string> = { 子: "亥", 丑: "申", 寅: "巳", 卯: "寅", 辰: "亥", 巳: "申", 午: "巳", 未: "寅", 申: "亥", 酉: "申", 戌: "巳", 亥: "寅" };
const JIN_XIN = ["甲子", "甲午", "己卯", "己酉"]; // 進神, p73「四柱有」
const SHI_LING_BOOK = ["甲辰", "庚戌", "乙亥", "庚寅", "丙辰", "辛亥", "丁酉", "壬寅", "戊午", "癸未"]; // p73
const LIU_XIU_BOOK = ["丙午", "戊午", "丁未", "己丑", "戊子", "己未"]; // p73
const TAI_JI_BOOK: Record<string, string[]> = { 甲: ["子", "午"], 乙: ["子", "午"], 丙: ["卯", "酉"], 丁: ["卯", "酉"], 戊: ["辰", "戌", "丑", "未"], 己: ["辰", "戌", "丑", "未"], 庚: ["寅", "亥"], 辛: ["寅", "亥"], 壬: ["巳", "申"], 癸: ["巳", "申"] };
const GOU_JIAO_BY_YEAR: Record<string, string> = { 子: "卯", 丑: "辰", 寅: "巳", 卯: "午", 辰: "未", 巳: "申", 午: "酉", 未: "戌", 申: "亥", 酉: "子", 戌: "丑", 亥: "寅" }; // p76

// Meanings: 八字秘诀 pp.70-72 where the book has one (condensed, wording kept), else the earlier
// 超越命運 讲义-sourced text.
const SHENSHA_MEANING: Record<string, string> = {
  學士: "才華洋溢，有讀書命，多半有高學歷。",
  日血刃: "生平較易有意外受傷、流血、手術等事，對刀具等尖銳物品比常人敏感，接觸時要小心。",
  龍德: "萬事稱心如意，凡事平順，遇事可逢凶化吉。",
  喪門: "平常盡量避免送葬、探病，以免沖犯煞氣而生病轉壞運；流年不佳時凡事較不順，或有損財之事。",
  元辰: "又名大耗：凡事容易顛三倒四，生活較難安寧，與人合作較不易；處事宜多思量。",
  天乙貴人: "尊貴之神，所至之地一切凶煞自然而避，凡事能逢凶化吉。聰明、有智慧、人緣佳、易得人助、能交際、有功名、可得富貴。",
  金輿: "可得良緣或得配偶，是有財富者。可蔭六親，人際關係良好，男女長相柔和、親切，生活快樂，親情濃厚。",
  華蓋: "思想獨特，具才藝、藝術、音樂、設計、審美之天賦，聰明好學，喜研究哲理、玄學、宗教，有出世之心，與神佛有緣。華蓋落空亡，較易走孤寡路線。",
  驛馬: "主奔波忙碌，經常外出，心性較不穩定，適合出外發展，可能常更換職業。適合外交、外務、演員、司機、旅遊業、推銷等。",
  孤辰: "個性較孤獨，較不利六親。孤辰以日柱、時柱為重，六親或夫妻、子女互動較少；在年柱宜過房，否則可能刑剋父母。男命再逢財星死絕、女命再逢官殺死絕，婚緣不佳，宜多溝通。",
  寡宿: "個性較孤獨，較不利六親；女命帶孤寡，如正官七殺逢死絕，婚姻較不美滿，宜多溝通。",
  金神貴: "代表富貴財運，聰明但剛強過度，易受人憎厭嫉忌；須有制伏，則能中庸適度，必大發富貴。",
  福星貴: "名望高，博學多能，但須身強或中和，方能顯富貴、名望與權威；太過自信反遭敗。",
  魁罡: "膽大正直，性情剛直，行事果斷，領導力強，掌權威，一生命運起伏大。男帶魁罡事業成就大；女帶魁罡性剛烈，一生命運多波折。",
  天赦貴: "一生不犯勞災，不逢兇禍，有亦逢凶化吉，轉禍為福。",
  將星: "具傑出領導能力，易掌權柄；忌會凶星，會助長凶煞。坐財掌財政，坐官掌官貴權位，坐殺掌生殺之權。",
  紅艷: "主人見人愛，多情多慾，具風流浪漫氣質，相貌俊秀美麗，結婚者易有婚外情。",
  學堂: "才華出眾，聰明俊秀，會讀書，讀書可有成就，適合公職或教師之職。",
  三奇貴格: "日月年順排為三奇貴，一生有不平凡之機遇，易近貴人。",
  六秀: "文筆卓越之星，秀氣聰明，有才藝、博學多能，學習力、思考力強，學藝有成，易獲功名成就。",
  十靈: "洞悉宗教之星，直覺敏銳，善於察言觀色、領悟力強，適合學習玄學；四柱中十靈比例高，為修行命理玄學的奇才。",
  劫煞: "主多是非破財之事，亦需留意小腸、耳、咽喉之疾病。",
  太極貴人: "八字吉神，主地位崇高，於事業、學術方面有傑出成就，能獨樹一幟，受人景仰。",
  年血刃: "容易遇到意外、開刀、住院等流血事件，對刀、劍等尖銳物品比常人敏感。",
  羊刃: "其性剛強勇猛，個性積極躁進，容易感情用事，行事激烈，較不利六親，做事敢做敢當；適合武職、軍警、外科醫師、技術人員。",
  飛刃: "身體易有刑傷，易有血光、易破財，較會有交通意外事故，行為要注意。",
  天醫: "掌管疾病之星。如不旺又無貴人吉神相扶，常患疾病或身弱無力；若旺而有貴人生助，身體健壯，尤其適合醫務、心理學及哲學等工作。",
  天德貴人: "天地德秀之氣，逢凶化吉，最大特點是化解災厄。心地善良、身體健康、人緣好，較不會遇到橫禍、盜難、災劫，縱使逢之也能適時化解。",
  天德合: "與天德貴人相合之神，作用與天德相近，主逢凶化吉、化解災厄（力量較天德稍輕）。",
  月德合: "與月德貴人相合之神，作用與月德相近，主仁慈敏慧、逢凶化吉（力量較月德稍輕）。",
  月德貴人: "母系祖先之陰德，功能與天德相同，安祥巨福、福壽兩全；為人多仁慈敏慧，萬事呈祥。",
  勾絞: "牽連羈絆之星，主刑法牢獄或口舌是非；勾或絞在日柱或大運流年遇到，主傷身破財等災事。",
  亡神: "城府較深、較有心機，喜怒不易表現出來。",
  金匱: "四柱吉星之一，金櫃是裝錢、裝貴重之物的地方；帶有理財、管理潛質，註定成為行業精英，早晚財源滾滾，家財彙聚。",
  進神: "個性執著，確定目標後勇往直前，很少退縮；無論男女大都容貌俊美，氣質不俗。",
  祿神: "行事積極也較率性，凡事幹勁十足，一生得安逸，財源可順利；祿最喜逢驛馬，祿馬交馳，財源廣進。",
  十惡大敗: "祿逢空亡。對錢財看得很淡，賺錢艱難，卻花錢如流水，不善理財持家。",
  文昌: "聰明好學，文筆佳，利考試、讀書與文職。",
  日桃花: "人緣佳、異性緣旺，具吸引力（以日支查）。",
  年桃花: "人緣佳、異性緣旺，具吸引力（以年支查）。",
  流霞: "男命易有言語糾紛、車關、血光；女命則需留意孕產安全。",
  紅鸞: "感情婚姻星，容易有戀情加溫或婚事，作用神時尤佳。",
  天喜: "喜慶／訂婚星，容易有值得慶祝的喜事，作用神時尤佳。",
  八專: "重感情、佔有慾較強，容易有感情糾葛或婚外情況。",
  九丑: "內心情感較為波動，容易有感情或婚外糾葛。",
  陰差陽錯: "感情容易極端執著，婚姻或再婚波折較多，姻親關係較不融洽。",
  陰陽煞: "異性緣特別旺盛，需留意感情不專一的風險。",
  隔角: "易牽涉牢災或官訴之事；日、時柱見之，主孤寡、少失六親。",
};

/**
 * 神煞 carried by one extra branch (a 流年 or 大運 地支), using the same branch-keyed tables as the natal
 * chart: keyed by 日干 / 日支 / 月支 / 年支 / 年干. Whole-pillar stars (魁罡, 十惡大敗 …) and stem-only
 * stars are not applied to 流年 — the teacher's year rows list only branch-keyed stars (checked against
 * the 八字终身报告 for 樣本A, e.g. 2026 午 = 天乙貴人、紅鸞、年桃花).
 */
export function branchShensha(chart: BaziChartResult, branch: string, isMale?: boolean): string[] {
  const keyDay = shenshaKeyDay(chart);
  const d = keyDay[0], db = keyDay[1], mb = chart.month.branch, yb = chart.year.branch, ys = chart.year.stem;
  const out: string[] = [];
  const hit = (name: string, v: string | string[] | undefined) => {
    if (v && (Array.isArray(v) ? v.includes(branch) : v === branch) && !out.includes(name)) out.push(name);
  };
  hit("天乙貴人", TIAN_YI_GUI_REN[d]); hit("文昌", WEN_CHANG[d]); hit("祿神", LU_SHEN[d]); hit("羊刃", YANG_REN[d]);
  hit("紅艷", HONG_YAN[d]); hit("學堂", XUE_TANG[d]); if (isMale === false) hit("流霞", LIU_XIA_TEACHER[d]); hit("飛刃", FEI_REN[d]); hit("金輿", JIN_YU[d]);
  hit("學士", LU_SHEN[ZHENG_YIN[d]]); hit("日血刃", YEAR_XUE_REN[db]); hit("喪門", plusBranch(db, 2));
  hit("華蓋", HUA_GAI[db]); hit("將星", JIANG_XING[db]); hit("驛馬", YI_MA[db]); hit("日桃花", TAO_HUA[db]);
  // 孤辰/寡宿: by 年支, 男孤辰・女寡宿 (owner ruling 2026-12-06, see calculateShensha).
  if (isMale !== false) hit("孤辰", GU_CHEN[yb]);
  if (isMale !== true) hit("寡宿", GUA_SU[yb]);
  hit("劫煞", JIE_SHA[db]); hit("亡神", WANG_SHEN[db]);
  void mb; // 月支-keyed stars (天德/月德/天醫) describe the natal month only; the teacher's year rows omit them.
  hit("金匱", JIN_KUI[yb]); hit("紅鸞", HONG_LUAN[yb]); hit("勾絞", GOU_JIAO_BY_YEAR[yb]); hit("年桃花", TAO_HUA[yb]);
  hit("年血刃", YEAR_XUE_REN[yb]); hit("天喜", TIAN_XI[yb]);
  hit("太極貴人", TAI_JI_BOOK[ys]); hit("龍德", plusBranch(yb, 7));
  hit("隔角", plusBranch(db, 2));
  // 元辰 — 超越命運 2023讲义 p.165, by 年支: 陽男陰女 子→未 (年支 +7), 陰男陽女 子→巳 (年支 +5).
  if (isMale !== undefined) {
    const order = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const yangYear = "甲丙戊庚壬".includes(ys);
    const shift = yangYear === isMale ? 7 : 5;
    hit("元辰", order[(order.indexOf(yb) + shift) % 12]);
  }
  return out;
}

// 神煞 rules switched to the teacher's software (owner ruling 2026-12-09), after validating against 31 of his
// 「八字分析」 reports (data/private/teacher_bazi_validation; every star then matches except one 月德 on one report):
//   - stars keyed by 日支 or 年支 also count on the key pillar itself (將星/華蓋 on 日, 年血刃/金匱 on 年);
//   - 太極貴人 by 年干 only; 金匱 by 年支 only; 紅艷 one branch per 日干 (甲午 乙申 …);
//   - 流霞 女命 only, 壬→亥 癸→寅; 隔角 = 日支 + 2 (not the 讲义 p.164 pairs) and 喪門 the same branch;
//   - new: 學士 = 祿 of the 日干's 正印 (讲义 p.169 meaning), 日血刃 = the 血刃 table keyed by 日支, 龍德 = 年支 + 7,
//     元辰 (讲义 p.165) on the natal chart;
//   - not shown (the teacher never shows them): 天德合, 月德合, 天醫, 陰陽煞, 天赦貴, 金神貴;
//   - 雙胞胎 second-born: keyed by the ORIGINAL 日柱 (before the shift), found on the displayed pillars.
const ZHENG_YIN: Record<string, string> = { 甲: "癸", 乙: "壬", 丙: "乙", 丁: "甲", 戊: "丁", 己: "丙", 庚: "己", 辛: "戊", 壬: "辛", 癸: "庚" };
const LIU_XIA_TEACHER: Record<string, string> = { ...LIU_XIA, 壬: "亥", 癸: "寅" };
const BRANCH_ORDER = "子丑寅卯辰巳午未申酉戌亥";
function plusBranch(b: string, n: number): string {
  return BRANCH_ORDER[(BRANCH_ORDER.indexOf(b) + n) % 12];
}
/** The 日柱 that keys 神煞: the original (unshifted) one for a later-born of twins etc. (the teacher's software). */
function shenshaKeyDay(chart: BaziChartResult): string {
  const d = chart.day.stem + chart.day.branch;
  return chart.birthOrder ? shiftGanzhi(d, -(chart.birthOrder - 1)) : d;
}

export function calculateShensha(chart: BaziChartResult, isMale?: boolean): ShenshaHit[] {
  const pillars = [
    { label: "年", stem: chart.year.stem, branch: chart.year.branch },
    { label: "月", stem: chart.month.stem, branch: chart.month.branch },
    { label: "日", stem: chart.day.stem, branch: chart.day.branch },
    { label: "時", stem: chart.hour.stem, branch: chart.hour.branch },
  ];
  const keyDay = shenshaKeyDay(chart);
  const dayStem = keyDay[0];
  const dayBranch = keyDay[1];
  const monthBranch = chart.month.branch;
  const yearBranch = chart.year.branch;

  const acc = new Map<string, Set<string>>();
  const add = (name: string, labels: string[]) => {
    if (!labels.length) return;
    const set = acc.get(name) ?? new Set<string>();
    labels.forEach((l) => set.add(l));
    acc.set(name, set);
  };
  const branchesIn = (targets: string[] | undefined) =>
    targets ? pillars.filter((p) => targets.includes(p.branch)).map((p) => p.label) : [];
  const stemsOrBranchesIn = (target: string | undefined) =>
    target ? pillars.filter((p) => p.stem === target || p.branch === target).map((p) => p.label) : [];
  const pillarsIn = (list: string[]) => pillars.filter((p) => list.includes(p.stem + p.branch)).map((p) => p.label);
  const one = (v: string | undefined) => (v ? [v] : undefined);

  // 八字秘诀 p74 — keyed by 日干.
  add("天乙貴人", branchesIn(TIAN_YI_GUI_REN[dayStem]));
  add("文昌", branchesIn(one(WEN_CHANG[dayStem])));
  add("祿神", branchesIn(one(LU_SHEN[dayStem])));
  add("羊刃", branchesIn(one(YANG_REN[dayStem])));
  add("紅艷", branchesIn(one(HONG_YAN[dayStem])));
  add("學堂", branchesIn(one(XUE_TANG[dayStem])));
  if (isMale === false) add("流霞", branchesIn(one(LIU_XIA_TEACHER[dayStem])));
  add("飛刃", branchesIn(one(FEI_REN[dayStem])));
  add("金輿", branchesIn(one(JIN_YU[dayStem])));
  add("學士", branchesIn(one(LU_SHEN[ZHENG_YIN[dayStem]])));

  // p75 — keyed by 日支 (the 日支 itself included).
  add("華蓋", branchesIn(one(HUA_GAI[dayBranch])));
  add("將星", branchesIn(one(JIANG_XING[dayBranch])));
  add("驛馬", branchesIn(one(YI_MA[dayBranch])));
  add("日桃花", branchesIn(one(TAO_HUA[dayBranch])));
  add("日血刃", branchesIn(one(YEAR_XUE_REN[dayBranch])));
  add("劫煞", branchesIn(one(JIE_SHA[dayBranch])));
  add("亡神", branchesIn(one(WANG_SHEN[dayBranch])));
  add("喪門", branchesIn(one(plusBranch(dayBranch, 2))));
  add("隔角", branchesIn(one(plusBranch(dayBranch, 2))));
  // 孤辰/寡宿 by 年支, 男孤辰・女寡宿 (owner ruling 2026-12-06; 八字秘诀 p75 keys them by 日支). Gender unknown → both.
  if (isMale !== false) add("孤辰", branchesIn(one(GU_CHEN[yearBranch])));
  if (isMale !== true) add("寡宿", branchesIn(one(GUA_SU[yearBranch])));

  // p76 月神 — keyed by 月支. 天德's result can be a stem or a branch (卯→申, 午→亥, 酉→寅, 子→巳).
  add("天德貴人", stemsOrBranchesIn(TIAN_DE_GUI_REN[monthBranch]));
  add("月德貴人", stemsOrBranchesIn(YUE_DE_GUI_REN[monthBranch]));

  // p76 — keyed by 年支 (the 年支 itself included).
  add("金匱", branchesIn(one(JIN_KUI[yearBranch])));
  add("紅鸞", branchesIn(one(HONG_LUAN[yearBranch])));
  add("勾絞", branchesIn(one(GOU_JIAO_BY_YEAR[yearBranch])));
  add("年桃花", branchesIn(one(TAO_HUA[yearBranch])));
  add("年血刃", branchesIn(one(YEAR_XUE_REN[yearBranch])));
  add("天喜", branchesIn(one(TIAN_XI[yearBranch]))); // 超越命運 讲义
  add("龍德", branchesIn(one(plusBranch(yearBranch, 7))));
  // 元辰 — 超越命運 2023讲义 p.165: 陽男陰女 年支 +7, 陰男陽女 年支 +5.
  if (isMale !== undefined) {
    const yangYear = "甲丙戊庚壬".includes(chart.year.stem);
    add("元辰", branchesIn(one(plusBranch(yearBranch, yangYear === isMale ? 7 : 5))));
  }

  // p73 八字神煞表 — whole-pillar lists, 四柱 (owner ruling, incl. 福星貴/十惡大敗 which p73 prints as 日柱).
  add("魁罡", pillarsIn(KUI_GANG));
  add("福星貴", pillarsIn(FU_XING_GUI));
  add("六秀", pillarsIn(LIU_XIU_BOOK));
  add("十靈", pillarsIn(SHI_LING_BOOK));
  add("進神", pillarsIn(JIN_XIN));
  add("十惡大敗", pillarsIn(SHI_E_DA_BAI));
  add("太極貴人", branchesIn(TAI_JI_BOOK[chart.year.stem]));
  {
    const seq = [chart.day.stem, chart.month.stem, chart.year.stem];
    const triads = [["甲", "戊", "庚"], ["壬", "癸", "辛"], ["乙", "丙", "丁"]];
    if (triads.some((t) => t.every((s, i) => s === seq[i]))) add("三奇貴格", ["日", "月", "年"]);
  }

  // 超越命運終極班 2023讲义 pp.150-170 stars (not in 八字秘诀 70-77), 四柱 per owner ruling.
  add("八專", pillarsIn(BA_ZHUAN));
  add("九丑", pillarsIn(JIU_CHOU));
  add("陰差陽錯", pillarsIn(YIN_CHA_YANG_CUO));

  const order = ["年", "月", "日", "時"];
  return [...acc.entries()].map(([name, set]) => ({
    name,
    pillars: order.filter((l) => set.has(l)),
    meaning: SHENSHA_MEANING[name] ?? "",
  }));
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
  if (dayMasterStrength.positionScore <= 1) riskFlags.push("日主極弱"); // old 八分法 scale
  if (stemElements.size <= 3) riskFlags.push("五行不均");

  const healthyFlags: string[] = [];
  if (dayMasterStrength.score > 4) healthyFlags.push("日主偏強，體質基礎較佳"); // score, not category (a 從強 chart takes category 身弱)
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
const branchXing = isXing;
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


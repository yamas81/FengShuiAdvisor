// 流年 analysis per year (owner request 2026-12-05, after cross-checking the teacher's 八字终身报告):
// 四柱關係, 六親關係, 神煞, 健康關 and 血光 for one 流年 against the natal chart (+ the running 大運).
//
// Sources:
//   健康關 = 超越命運終極班 2023讲义 p.373 「健康关主要要看八字的7大凶局」, each defined on pp.301-318:
//     1 忌神攻身 p.301 — 身強 遇正偏印年（天干或地支）＝印攻；身弱 遇食傷年＝泄身
//     2 凶運 p.301 — 大運為忌神運（天干管前5年、地支管後5年）且流年天干地支皆為忌神
//     3 四柱搖動 p.302 — 本命四柱同時被大運或流年 克、沖、合、刑、害、破
//     4 納音 p.303 — 身強遇流年納音為印，身弱遇流年納音為官殺
//     5 破格 p.304 — 本命用神／喜神被大運或流年 克、刑、沖、破、害、合
//     6 犯太歲 p.305 — lib/taiSui.ts
//     7 月令衰弱 p.318 — 月令十二長生不是冠帶/臨官/帝旺，流年天干地支遇官＝官攻、遇殺＝殺攻
//   血光: the 讲义 names 羊刃/飛刃 (p.158 「易有血光」) and 年血刃 (p.170). The teacher's report also lists
//     七殺 and 刑 under 血光; decoded from 林祥卫's report (30 years checked, all consistent) and kept.
//     飛刃 is included per p.158 although the teacher's software leaves it out.
//   六親: each pillar's people (讲义 family lens 年＝祖輩、月＝父母兄弟、日干＝自己、日支＝配偶、時＝子女; p.253
//     rule 9 「被刑剋沖害之柱，該柱所主六親…必會被破壞」). As in the teacher's report, a stem only
//     counts when it is 剋 (a 天干合 is a relation, not damage).
//   合化 of the 流年/大運 characters (affects 凶運/印攻): 讲义 p.71 「大运、流年、流月逢合，皆能成化」 — a 合
//     brought by a 大運/流年 always 化 (the 月令 condition of pp.61-68 is for the natal chart only); p.72
//     「需要考慮會合冲刑之後的五行變化」. Default mode "always"; "jiangyi" (月令 test anyway) kept for comparison.
//     Which 合 wins, and the other conventions below, follow the teacher's 八字终身报告 (林祥卫, 24 years
//     checked): 流年天干 合 only the natal stems; 地支 三會 ＞ 三合 ＞ 半合 ＞ 六合; a 天干 is 「被剋」 only by
//     a same-polarity stem (陽剋陽／陰剋陰 — the opposite-polarity pair is 正/合); 破 is not listed among the
//     year's relations or 六親 (the 讲义 counts it only in 四柱搖動, p.302); the 年柱 is not given a 六親.

import { LunarUtil } from "lunar-javascript";
import { tenGod, HIDDEN_STEMS, lifeStage, type BaziChartResult } from "./baziChart";
import { STEM_HE, LIU_HE, SAN_HE, SAN_HUI, banHeType, isChong, isHai, isPo, isAnHe, xingType, sanHeOf } from "./branchRelations";
import { STEM_EL, BRANCH_EL, huaReason, natalHeHua } from "./yongShen";
import { branchShensha } from "./baziComprehensive";

type Pos = "年" | "月" | "日" | "時";
const POS: Pos[] = ["年", "月", "日", "時"];
const STEMS = "甲乙丙丁戊己庚辛壬癸";
const CTRL: Record<string, string> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" };
const GEN_BY: Record<string, string> = { 木: "水", 火: "木", 土: "火", 金: "土", 水: "金" };
const GEN: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CTRL_BY: Record<string, string> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };

export type HeHuaMode = "jiangyi" | "always";

export interface YearAnalysis {
  relations: string[]; // 四柱關係 e.g. 年干被合、月支被合
  groups: string[]; // 三會/三合 formed with 大運/流年
  liuQin: string[]; // 六親關係
  shensha: string[];
  health: { name: string; detail: string }[]; // 健康關 (7 凶局)
  bloodLight: string[]; // 血光
  /** The 流年 stem/branch element after 合化 (讲义 p.71 — a year's 合 always 化); equals the plain element when no 合. */
  yearElements: { stem: string; branch: string };
}

interface Strength {
  category: string; // 身強 / 身弱
  usefulElementsByStem?: string[];
  usefulElementsByBranch?: string[];
  /** 變格 (specialPattern.ts). When present, its 忌神 decide 忌神攻身/納音 instead of 身強→印、身弱→食傷. */
  specialPattern?: { name: string; avoidElements: string[] } | null;
}

/** Which natal positions one outside 干支 (流年 or 大運) hits, and how. */
function hitsOn(chart: BaziChartResult, gz: string): { pos: Pos; part: "干" | "支"; kind: string }[] {
  const out: { pos: Pos; part: "干" | "支"; kind: string }[] = [];
  const [s, b] = [gz[0], gz[1]];
  const natal = { 年: chart.year, 月: chart.month, 日: chart.day, 時: chart.hour };
  for (const p of POS) {
    const n = natal[p];
    if (STEM_HE[s]?.partner === n.stem) out.push({ pos: p, part: "干", kind: "合" });
    if (CTRL[STEM_EL[s]] === STEM_EL[n.stem] && STEMS.indexOf(s) % 2 === STEMS.indexOf(n.stem) % 2) out.push({ pos: p, part: "干", kind: "剋" });
    if (LIU_HE[b]?.partner === n.branch || banHeType(b, n.branch) === "半合") out.push({ pos: p, part: "支", kind: "合" });
    else if (isAnHe(b, n.branch)) out.push({ pos: p, part: "支", kind: "暗合" });
    if (isChong(b, n.branch)) out.push({ pos: p, part: "支", kind: "沖" });
    if (xingType(b, n.branch)) out.push({ pos: p, part: "支", kind: "刑" });
    if (isHai(b, n.branch)) out.push({ pos: p, part: "支", kind: "害" });
    if (isPo(b, n.branch)) out.push({ pos: p, part: "支", kind: "破" });
  }
  return out;
}

const LIU_QIN: Record<Pos, { 干: string; 支: string }> = {
  年: { 干: "", 支: "" },
  月: { 干: "父母、兄弟", 支: "父母、兄弟" },
  日: { 干: "本命", 支: "夫妻" },
  時: { 干: "子女", 支: "子女" },
};

/** Element a 流年/大運 stem or branch takes after 合化 (or its own, if it does not 化). */
function transformed(
  chart: BaziChartResult,
  ch: string,
  part: "干" | "支",
  others: { stems: string[]; branches: string[] },
  mode: HeHuaMode,
): string {
  const monthBranch = chart.month.branch;
  const natalStems = [chart.year.stem, chart.month.stem, chart.day.stem, chart.hour.stem];
  const allStems = [...natalStems, ...others.stems];
  const ok = (el: string) => mode === "always" || huaReason(el, monthBranch, allStems) !== null;
  if (part === "干") {
    const he = STEM_HE[ch];
    if (he && natalStems.includes(he.partner) && ok(he.element)) return he.element;
    return STEM_EL[ch];
  }
  const branches = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch, ...others.branches];
  const pool = [...branches, ch];
  const has = (group: string) => group.includes(ch) && [...group].every((g) => pool.filter((x) => x === g).length >= 1);
  for (const g of SAN_HUI) if (has(g.group) && !g.blockedByMonth.includes(monthBranch) && ok(g.element)) return g.element;
  for (const g of SAN_HE) if (has(g.group) && ok(g.element)) return g.element;
  const g = sanHeOf(ch);
  if (g && branches.some((b) => banHeType(ch, b) === "半合") && ok(g.element)) return g.element;
  const lh = LIU_HE[ch];
  if (lh?.element && branches.includes(lh.partner) && ok(lh.element)) return lh.element;
  return BRANCH_EL[ch];
}

/** 四柱關係 + 六親 of one outside 干支 (流年 or 大運) — conventions per the teacher's report (see header). */
function relationsAndLiuQin(chart: BaziChartResult, gz: string): { relations: string[]; liuQin: string[] } {
  const hits = hitsOn(chart, gz);
  const relations: string[] = [];
  const byPos = new Map<string, string[]>();
  for (const h of hits) {
    if (h.kind === "破") continue;
    const label = h.kind === "暗合" ? `${h.pos}支暗合` : `${h.pos}${h.part}被${h.kind}`;
    if (!relations.includes(label)) relations.push(label);
    if (h.part === "干" && h.kind !== "剋") continue;
    if (h.kind === "暗合" || !LIU_QIN[h.pos][h.part]) continue;
    for (const who of LIU_QIN[h.pos][h.part].split("、")) {
      const list = byPos.get(who) ?? [];
      if (!list.includes(h.kind)) list.push(h.kind);
      byPos.set(who, list);
    }
  }
  const KIND_ORDER = ["剋", "沖", "刑", "害", "合"]; // teacher's report order, e.g. 「夫妻被沖被刑」「子女被刑被合」
  const liuQin = [...byPos.entries()].map(([who, kinds]) =>
    `${who}被${[...kinds].sort((a, b) => KIND_ORDER.indexOf(a) - KIND_ORDER.indexOf(b)).join("被")}`);

  return { relations, liuQin };
}

export function analyzeYear(
  chart: BaziChartResult,
  strength: Strength,
  yearGz: string,
  luck: { ganzhi: string; stemHalf: boolean } | null,
  taiSuiHitCount: number,
  mode: HeHuaMode = "always",
  isMale?: boolean,
): YearAnalysis {
  const dm = chart.day.stem;
  const dmEl = STEM_EL[dm];
  const [ys, yb] = [yearGz[0], yearGz[1]];
  const strong = strength.category.includes("強") || strength.category.includes("强");
  const yinEl = GEN_BY[dmEl];
  const shiShangEl = GEN[dmEl];
  const guanShaEl = CTRL_BY[dmEl];
  const usefulS = strength.usefulElementsByStem ?? [];
  const usefulB = strength.usefulElementsByBranch ?? [];

  // ---- 四柱關係 + 六親
  const { relations, liuQin } = relationsAndLiuQin(chart, yearGz);
  void dm;
  // ---- 三會/三合 formed together with 大運 and 流年 (all three present, 流年 branch included).
  const groups: string[] = [];
  {
    const natal = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
    const pool = [...natal, yb, ...(luck ? [luck.ganzhi[1]] : [])];
    const inPool = (g: string) => g.includes(yb) && [...g].every((c) => pool.includes(c));
    const natalOnly = (g: string) => [...g].every((c) => natal.includes(c));
    for (const g of SAN_HUI) if (inPool(g.group) && !natalOnly(g.group)) groups.push(`${g.group}三會${g.element}局${g.blockedByMonth.includes(chart.month.branch) ? "（月令不支持，不成）" : ""}`);
    for (const g of SAN_HE) if (inPool(g.group) && !natalOnly(g.group)) groups.push(`${g.group}三合${g.element}局`);
  }

  // ---- 神煞 on the 流年 branch
  const shensha = branchShensha(chart, yb, isMale);

  // ---- 健康關
  const health: { name: string; detail: string }[] = [];
  const others = { stems: luck ? [luck.ganzhi[0]] : [], branches: luck ? [luck.ganzhi[1]] : [] };
  const ysEl = transformed(chart, ys, "干", others, mode);
  const ybEl = transformed(chart, yb, "支", others, mode);
  // 1 忌神攻身. 讲义 p.301 states it for the 正格 (身強怕印、身弱怕食傷). For a 變格 the 忌神 are the
  // pattern's own (p.89/p.92 tables) — e.g. 從兒格 has 食傷 as 用神, so a 食傷 year must not count as
  // 泄身 (bug found 2026-12-05 on a test chart; owner OK'd the fix).
  const sp = strength.specialPattern;
  if (sp) {
    const hit = [ysEl, ybEl].find((e) => sp.avoidElements.includes(e));
    if (hit) health.push({ name: "忌攻", detail: `${sp.name}遇忌神（${hit}）年，逆格局而行` });
  } else {
    if (strong && (ysEl === yinEl || ybEl === yinEl)) health.push({ name: "印攻", detail: `身強遇印（${yinEl}）年，忌神攻身` });
    if (!strong && (ysEl === shiShangEl || ybEl === shiShangEl)) health.push({ name: "泄身", detail: `身弱遇食傷（${shiShangEl}）年，日主更弱` });
  }
  // 2 凶運
  if (luck) {
    const lEl = luck.stemHalf
      ? transformed(chart, luck.ganzhi[0], "干", { stems: [], branches: [] }, mode)
      : transformed(chart, luck.ganzhi[1], "支", { stems: [], branches: [] }, mode);
    const luckBad = !(luck.stemHalf ? usefulS : usefulB).includes(lEl);
    if (luckBad && !usefulS.includes(ysEl) && !usefulB.includes(ybEl)) {
      health.push({ name: "凶運", detail: `大運${luck.stemHalf ? "天干" : "地支"}為忌神，流年天干地支亦皆忌神` });
    }
  }
  // 3 四柱搖動 (流年 alone, or 大運 alone)
  const shakes = (gz: string) => {
    const h = hitsOn(chart, gz).filter((x) => x.kind !== "暗合");
    return POS.every((p) => h.some((x) => x.pos === p));
  };
  if (shakes(yearGz)) health.push({ name: "搖動", detail: "流年同時沖剋合刑害破本命四柱" });
  else if (luck && shakes(luck.ganzhi)) health.push({ name: "搖動", detail: "大運同時沖剋合刑害破本命四柱" });
  // 4 納音
  const nayin: string = LunarUtil.NAYIN[yearGz] ?? "";
  const nyEl = nayin.slice(-1);
  if (sp) {
    if (sp.avoidElements.includes(nyEl)) health.push({ name: "納音", detail: `流年納音${nayin}屬${nyEl}，為${sp.name}之忌` });
  } else {
    if (strong && nyEl === yinEl) health.push({ name: "納音", detail: `流年納音${nayin}屬${nyEl}，為身強之忌（印）` });
    if (!strong && nyEl === guanShaEl) health.push({ name: "納音", detail: `流年納音${nayin}屬${nyEl}，為身弱之忌（官殺）` });
  }
  // 5 破格: natal characters whose element is a 用神, hit by 流年 or 大運
  {
    const natal = { 年: chart.year, 月: chart.month, 日: chart.day, 時: chart.hour };
    const broken: string[] = [];
    for (const src of [yearGz, ...(luck ? [luck.ganzhi] : [])]) {
      for (const h of hitsOn(chart, src)) {
        if (h.kind === "暗合" || (h.pos === "日" && h.part === "干")) continue;
        const ch = h.part === "干" ? natal[h.pos].stem : natal[h.pos].branch;
        const el = h.part === "干" ? STEM_EL[ch] : BRANCH_EL[ch];
        if ((h.part === "干" ? usefulS : usefulB).includes(el)) {
          const t = `${h.pos}${h.part}${ch}被${h.kind}`;
          if (!broken.includes(t)) broken.push(t);
        }
      }
    }
    if (broken.length) health.push({ name: "破格", detail: `用神被${broken.join("、")}` });
  }
  // 6 犯太歲
  if (taiSuiHitCount > 0) health.push({ name: "太歲", detail: "犯太歲之年" });
  // 7 月令衰弱 → 官攻/殺攻
  {
    const stage = lifeStage(dm, chart.month.branch);
    // For a 變格 whose 用神 include 官殺 (從殺格), meeting 官殺 follows the pattern — not an attack.
    if (!["冠帶", "臨官", "帝旺"].includes(stage) && !(sp && !sp.avoidElements.includes(guanShaEl))) {
      const gods = [tenGod(dm, ys), tenGod(dm, (HIDDEN_STEMS[yb] ?? [])[0])];
      if (gods.includes("正官")) health.push({ name: "官攻", detail: `月令${stage}，流年遇正官` });
      if (gods.includes("七殺")) health.push({ name: "殺攻", detail: `月令${stage}，流年遇七殺` });
    }
  }

  // ---- 血光
  const bloodLight: string[] = [];
  {
    const gods = [tenGod(dm, ys), tenGod(dm, (HIDDEN_STEMS[yb] ?? [])[0])];
    const natalB = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
    const xt = natalB.map((b) => xingType(yb, b)).filter(Boolean);
    if (xt.some((t) => t === "三刑" || t === "子卯刑")) bloodLight.push("三刑");
    if (xt.includes("自刑")) bloodLight.push("自刑");
    if (gods.includes("七殺")) bloodLight.push("七殺");
    if (shensha.includes("羊刃")) bloodLight.push("羊刃");
    if (shensha.includes("飛刃")) bloodLight.push("飛刃");
    if (shensha.includes("年血刃")) bloodLight.push("血刃");
  }

  return { relations, groups, liuQin, shensha, health, bloodLight, yearElements: { stem: ysEl, branch: ybEl } };
}

// ---------------------------------------------------------------------------
// 五行分配 — the teacher's report score (八字终身报告 「五行分配」; same numbers as the 2026 流年报告's
// 「本命五行能量」 percentages). Not printed as a formula in the 讲义; decoded from 4 of the teacher's
// reports (林祥卫, 林楷哲, 林楷婷 exact; 曾丽映 exact once its 合化 is applied):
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

// ---- 大運 (owner 2026-12-05: show 大運 like 流年, explained in plain words) ----
// 讲义 p.252: 天干管上五年，地支管下五年. Each half is judged by its element AFTER 合化 with the natal chart
// (p.71 「大运、流年、流月逢合，皆能成化」), against 天干用神 / 地支用神 — the same test as 凶運 (p.301).
// The 十神 of a transformed character keeps its own yin/yang (e.g. 辛 日主: 丙 化水 → 壬 → 傷官), which is how
// the teacher's report prints 「正官化傷官」.
export interface LuckHalf {
  char: string;
  plainElement: string;
  element: string; // after 合化
  tenGod: string; // of the character as it acts (after 合化)
  originalTenGod: string;
  hua: string | null; // e.g. 「與本命辛相合，化為水」
  favourable: boolean;
}
export interface LuckAnalysis {
  stem: LuckHalf;
  branch: LuckHalf;
  relations: string[];
  liuQin: string[];
  groups: string[];
  shakes: boolean; // 四柱搖動 by this 大運 alone (p.302)
}
const EL_STEM: Record<string, [string, string]> = { 木: ["甲", "乙"], 火: ["丙", "丁"], 土: ["戊", "己"], 金: ["庚", "辛"], 水: ["壬", "癸"] };
export function analyzeLuck(chart: BaziChartResult, strength: Strength, ganzhi: string, mode: HeHuaMode = "always"): LuckAnalysis {
  const dm = chart.day.stem;
  const usefulS = strength.usefulElementsByStem ?? [];
  const usefulB = strength.usefulElementsByBranch ?? [];
  const none = { stems: [], branches: [] };
  const half = (ch: string, part: "干" | "支"): LuckHalf => {
    const plainElement = part === "干" ? STEM_EL[ch] : BRANCH_EL[ch];
    const element = transformed(chart, ch, part, none, mode);
    const ref = part === "干" ? ch : (HIDDEN_STEMS[ch]?.[0] ?? ch); // polarity source
    const yin = STEMS.indexOf(ref) % 2; // 0 = 陽, 1 = 陰
    const actingStem = EL_STEM[element]?.[yin] ?? ref;
    let hua: string | null = null;
    if (element !== plainElement) {
      if (part === "干") hua = `與本命${STEM_HE[ch]?.partner ?? ""}相合，化為${element}`;
      else hua = `與本命地支相合，化為${element}`;
    }
    return {
      char: ch, plainElement, element, tenGod: tenGod(dm, actingStem), originalTenGod: tenGod(dm, ref), hua,
      favourable: (part === "干" ? usefulS : usefulB).includes(element),
    };
  };
  const { relations, liuQin } = relationsAndLiuQin(chart, ganzhi);
  const natal = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
  const lb = ganzhi[1];
  const pool = [...natal, lb];
  const groups: string[] = [];
  const formsWithLuck = (g: string) => g.includes(lb) && [...g].every((c) => pool.includes(c)) && ![...g].every((c) => natal.includes(c));
  for (const g of SAN_HUI) if (formsWithLuck(g.group)) groups.push(`${g.group}三會${g.element}局${g.blockedByMonth.includes(chart.month.branch) ? "（月令不支持，不成）" : ""}`);
  for (const g of SAN_HE) if (formsWithLuck(g.group)) groups.push(`${g.group}三合${g.element}局`);
  const h = hitsOn(chart, ganzhi).filter((x) => x.kind !== "暗合");
  const shakes = POS.every((p) => h.some((x) => x.pos === p));
  return { stem: half(ganzhi[0], "干"), branch: half(ganzhi[1], "支"), relations, liuQin, groups, shakes };
}

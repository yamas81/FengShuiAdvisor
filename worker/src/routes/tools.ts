import { currentLiuNianYear } from "../lib/liuNian";
import { yearOverview } from "../lib/yearOverview";
import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculatePersonalDirections, GUA_STAR_NAME, GUA_TRIGRAM_DISPLAY } from "../lib/personalDirections";
import { calculateBaziChart, HIDDEN_STEMS, tenGod, lifeStage, mingGong, birthOrderOf } from "../lib/baziChart";
import { TWENTY_FOUR_MOUNTAINS, DIRECTION_META, NINE_STARS } from "../lib/eightMansionsReference";
import { calculateLuckCycles, yearBranchFor } from "../lib/luckCycles";
import { ganzhiBirthYear, luckForYear, xuAge, yearAtAge } from "../lib/ages";
import { calculateLifeGrid } from "../lib/lifeGrid";
import { calendarRange } from "../lib/dailyCalendar";
import { benMingRow, buryHourOf, NEEDS_ZUO, selectDays, SELECTION_PURPOSES, type JikeEntry } from "../lib/dateSelection";
import { taiSuiHits, taiSuiLabels, templeTaiSui } from "../lib/taiSui";
import {
  calculateWealthVault,
  calculateCareerPalace,
  calculateWealthDna,
  calculateFearPursuit,
  calculateFlowingYearAction,
  calculateBenefactorResources,
  calculateNobleFallback,
  calculateInvestmentTiming,
  calculateVaultClash,
} from "../lib/wealthBazi";
import { personalityTypes } from "../lib/wuxingScore";
import {
  calculateDayMasterStrength,
  calculateRelationshipTiming,
  calculateYearPillarCompatibility,
  calculateShensha,
  calculateHealth,
  calculateVoidActivation,
  calculateFuYinFanYin,
  calculatePattern,
  calculateSuccessFailure,
  calculateChildrenPalace,
  calculateDangerPatterns,
  calculateVoidBranches,
} from "../lib/baziComprehensive";
import { getDayPillarProfile, DAY_PILLAR_PROFILES } from "../lib/dayPillarProfiles";
import { cachedEnglish, cachedEnglishStrings, chineseStrings, PROSE_KEYS } from "../lib/translateCache";
import { calculateAdjacentPillarRelations, calculateOtherPillarRelations, calculateGroupRelations } from "../lib/adjacentPillarRelations";
import { Solar } from "lunar-javascript";
import { analyzeYear, analyzeLuck, wuxingDistribution } from "../lib/yearAnalysis";
import {
  castFromNumbers,
  castFromPhoneNumber,
  castManual,
  castFromDatetime,
  type CastResult,
  type HexagramInfo,
} from "../lib/liuyaoCasting";
import { calculateAnnualFlyingStars } from "../lib/annualFlyingStars";
import { retrieveChunks, formatExcerpts, generateWithQwen } from "../lib/ragGenerate";
import { calculateZhengLingShen, calculateThreeEraQi, FENGSHUI_TIPS } from "../lib/fengshuiTools";
import {
  calculateQimenYiMa,
  calculateHostGuest,
  QIMEN_SIX_STEPS,
  EIGHT_SPIRITS,
  QIMEN_NINE_STARS,
  STRATEGY_VIGNETTES,
} from "../lib/qimenTools";
import { calculateQimenChart, type QimenMode } from "../lib/qimenChart";
import { readQimen, qimenFactSheet, natalOf, QIMEN_TOPICS } from "../lib/qimenReading";
import { QIMEN_SYMBOLS } from "../lib/qimenSymbols";
import { langOf, L, ENGLISH_ANSWER } from "../lib/lang";

export async function handlePersonalDirections(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }

  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const personalDirections = calculatePersonalDirections(birthDt, body.is_male);
  const baziChart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });

  return c.json({
    baziChart,
    personalDirections: {
      ...personalDirections,
      guaStarName: GUA_STAR_NAME[personalDirections.gua],
      guaTrigram: GUA_TRIGRAM_DISPLAY[personalDirections.gua],
    },
    twentyFourMountains: TWENTY_FOUR_MOUNTAINS,
    directionMeta: DIRECTION_META,
    nineStars: NINE_STARS,
    annualFlyingStars: calculateAnnualFlyingStars(currentLiuNianYear()),
  });
}

export async function handleLuckCycles(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; check_years?: number[] }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }

  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }

  const luckCycles = calculateLuckCycles(birthDt, body.is_male, 8, { birthOrder: birthOrderOf(body) });
  const personYearBranch = yearBranchFor(birthDt.getFullYear());
  const natalChart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });
  const dayStem = natalChart.day.stem;
  const natalGanzhi = {
    year: natalChart.year.stem + natalChart.year.branch,
    month: natalChart.month.stem + natalChart.month.branch,
    day: natalChart.day.stem + natalChart.day.branch,
    hour: natalChart.hour.stem + natalChart.hour.branch,
  };

  const strength = calculateDayMasterStrength(natalChart);
  const currentYear = currentLiuNianYear();
  const years = body.check_years?.length
    ? body.check_years
    : Array.from({ length: 8 }, (_, i) => currentYear + i);

  const taiSuiByYear = years.map((year) => {
    const yearGanzhi = Solar.fromYmdHms(year, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
    const yStem = yearGanzhi[0];
    const yBranch = yearGanzhi[1];
    const { hits } = taiSuiHits(year, natalGanzhi);
    // 大運 running that year (the cycle's 天干 governs its first 5 years, 地支 the last 5 — 讲义 p.301).
    const lc = luckForYear(luckCycles.pillars, year);
    const analysis = analyzeYear(
      natalChart,
      strength,
      yearGanzhi,
      lc ? { ganzhi: lc.pillar.ganzhi, stemHalf: lc.stemHalf } : null,
      hits.length,
      "always",
      body.is_male,
    );
    return {
      analysis,
      year,
      yearBranch: yBranch,
      // 讲义 p.305 立春-chart method (lib/taiSui.ts), replacing the 年支-only 值/沖/刑/害 check (2026-12-05).
      labels: taiSuiLabels(hits),
      hits,
      temple: templeTaiSui(natalGanzhi.year[1], yBranch),
      stem: yStem,
      stemTenGod: tenGod(dayStem, yStem),
      hiddenStems: (HIDDEN_STEMS[yBranch] ?? []).map((hs) => ({ stem: hs, tenGod: tenGod(dayStem, hs) })),
    };
  });

  // 大運 shown like 流年 (owner 2026-12-05): 藏干/十神 + the per-大運 analysis (yearAnalysis.ts analyzeLuck).
  const luckCyclesOut = {
    ...luckCycles,
    pillars: luckCycles.pillars.map((p) => ({
      ...p,
      hiddenStems: (HIDDEN_STEMS[p.ganzhi[1]] ?? []).map((hs) => ({ stem: hs, tenGod: tenGod(dayStem, hs) })),
      analysis: analyzeLuck(natalChart, strength, p.ganzhi),
    })),
  };
  // gzBirthYear: 虛歲 = year − gzBirthYear + 1 (ages.ts, owner ruling 2026-12-05).
  return c.json({ luckCycles: luckCyclesOut, personYearBranch, taiSuiByYear, gzBirthYear: ganzhiBirthYear(birthDt) });
}

interface LiuyaoRequestBody {
  method?: "now" | "numbers" | "phone" | "manual";
  n1?: number;
  n2?: number;
  n3?: number;
  phone?: string;
  upper?: string;
  lower?: string;
  moving_line?: number;
}

const HEXAGRAM_NARRATIVE_SYSTEM_PROMPT = `You are a knowledgeable assistant writing a plain-language
梅花易数 (Plum Blossom Numerology) 综合解卦 (comprehensive reading) in Chinese. You are given the three
hexagrams from one casting — 本卦 (the starting situation), 互卦 (the hidden/underlying development),
變卦 (the likely outcome/trend) — each with its 體/用 trigram roles, 五行生克 relationship and grade
(吉/兇), and its own classical meaning text, plus the moving line and retrieved course excerpts. Write
2-4 short paragraphs in plain, simple Chinese that synthesize these into ONE coherent reading — explain
how 本卦→互卦→變卦 tell a single story (starting point, hidden development, likely direction), and what
the 體用 relationship implies for the outcome — rather than just repeating each hexagram's meaning
separately. Ground your reasoning in the retrieved excerpts where relevant and cite them with [n]
markers. If the excerpts don't cover a point you want to make, reason from the structured facts alone
rather than inventing claims. This is for personal reference only, not licensed professional advice —
say so briefly at the end.`;

function describeHexagram(label: string, info: HexagramInfo): string {
  return `${label}：${info.name}（上${info.upper}下${info.lower}，體${info.bodyRole === "upper" ? info.upper : info.lower}用${
    info.bodyRole === "upper" ? info.lower : info.upper
  }，${info.relation}·${info.grade}）—— ${info.meaning}`;
}

export async function handleLiuyaoCasting(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<LiuyaoRequestBody>();
  let cast: CastResult;

  try {
    switch (body.method) {
      case "now":
        cast = castFromDatetime(new Date());
        break;
      case "numbers":
        if (typeof body.n1 !== "number" || typeof body.n2 !== "number") {
          return c.json({ error: "n1 and n2 are required for method=numbers" }, 400);
        }
        cast = castFromNumbers(body.n1, body.n2, body.n3);
        break;
      case "phone":
        if (!body.phone) return c.json({ error: "phone is required for method=phone" }, 400);
        cast = castFromPhoneNumber(body.phone);
        break;
      case "manual":
        if (!body.upper || !body.lower || typeof body.moving_line !== "number") {
          return c.json({ error: "upper, lower, and moving_line are required for method=manual" }, 400);
        }
        cast = castManual(body.upper, body.lower, body.moving_line);
        break;
      default:
        return c.json({ error: "method must be one of: now, numbers, phone, manual" }, 400);
    }
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "casting failed" }, 400);
  }

  const query = `${cast.original.name} ${cast.mutual.name} ${cast.changed.name} 梅花易数 解卦`;
  // AI narrative is optional — see the matching note in yearlyFortune.ts.
  let chunks: Awaited<ReturnType<typeof retrieveChunks>> = [];
  try {
    chunks = await retrieveChunks(c, query);
  } catch (e) {
    console.error("hexagram retrieval failed", e);
  }
  const factsSummary = `動爻：第${cast.movingLine}爻
${describeHexagram("本卦", cast.original)}
${describeHexagram("互卦", cast.mutual)}
${describeHexagram("變卦", cast.changed)}`;

  let narrative = "";
  if (chunks.length > 0) {
    try {
      narrative = await generateWithQwen(
        c,
        HEXAGRAM_NARRATIVE_SYSTEM_PROMPT,
        `結構化起卦資料：\n${factsSummary}\n\n檢索到的課程內容：\n${formatExcerpts(chunks)}`,
        1000
      );
    } catch (e) {
      console.error("hexagram generation failed", e);
    }
  }

  return c.json({
    cast,
    narrative,
    narrativeCitations: chunks.map((ch) => ({
      course: ch.course,
      program: ch.program,
      locator: ch.locator,
      content_kind: ch.content_kind,
    })),
  });
}

export async function handleAnnualFlyingStars(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ year?: number }>();
  const year = body.year ?? currentLiuNianYear();
  return c.json(calculateAnnualFlyingStars(year));
}

// 財富八字 — from 2022 21天創造財富的八字課程. See worker/src/lib/wealthBazi.ts for the
// per-framework sourcing notes and the 4 frameworks deliberately NOT included here
// (十神評分系統/十神財富性格分析/五型人格/生意失敗風險診斷 — all need a Ten-God scoring
// engine whose base weight table isn't in the source material; see the handover doc).
export function computeWealthAnalysis(body: { birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number }) {
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return { error: "birth_datetime (ISO string) and is_male (boolean) are required" };
  }
  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return { error: "birth_datetime is not a valid date" };
  }
  const targetYear = body.year ?? currentLiuNianYear();

  const chart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });
  const luckCycles = calculateLuckCycles(birthDt, body.is_male, 8, { birthOrder: birthOrderOf(body) });
  const currentLuckCycle = luckForYear(luckCycles.pillars, targetYear)?.pillar ?? null;

  const yearSolar = Solar.fromYmdHms(targetYear, 6, 15, 12, 0, 0);
  const yearGanzhi = yearSolar.getLunar().getEightChar().getYear();
  const flowingYearStem = yearGanzhi[0];
  const flowingYearBranch = yearGanzhi[1];
  const flowingYearBranchMainQiStem = HIDDEN_STEMS[flowingYearBranch][0];

  const luckCycleStem = currentLuckCycle?.ganzhi[0];
  const luckCycleBranch = currentLuckCycle?.ganzhi[1];

  const benefactorResources = calculateBenefactorResources(chart);

  return {
    chart,
    targetYear,
    yearGanzhi,
    wealthVault: calculateWealthVault(chart),
    careerPalace: calculateCareerPalace(chart),
    wealthDna: calculateWealthDna(chart.day.stem),
    fearPursuit: calculateFearPursuit(chart),
    benefactorResources,
    nobleFallback: benefactorResources.length === 0 ? calculateNobleFallback(chart) : [],
    flowingYearAction: calculateFlowingYearAction(chart.day.stem, flowingYearStem, flowingYearBranchMainQiStem),
    investmentTiming: calculateInvestmentTiming(
      chart,
      luckCycleStem && luckCycleBranch ? { stem: luckCycleStem, branch: luckCycleBranch } : null,
      { stem: flowingYearStem, branch: flowingYearBranch }
    ),
  };
}


export async function handleWealthAnalysis(c: Context<{ Bindings: Bindings }>) {
  const r = computeWealthAnalysis(await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number }>());
  return "error" in r ? c.json(r, 400) : c.json(r);
}

// 八字全解 — frameworks from the flagship course "2022 超越命運終極班 USD2197" and the
// teacher's own reference site. See worker/src/lib/baziComprehensive.ts for sourcing notes.
// Built incrementally, one tool at a time — see Docs/documentation.html handover for the
// full backlog and build order.
// 日柱直斷 in English (owner 2026-12-28: AI translate + cache, see lib/translateCache.ts). The portal asks for it
// separately, so the chart itself never waits on the model. Classical text and celebrities are not translated
// (the portal hides them in English).
export async function handleDayPillarEnglish(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ ganzhi?: string }>().catch(() => ({} as { ganzhi?: string }));
  const p = body.ganzhi ? DAY_PILLAR_PROFILES[body.ganzhi] : undefined;
  if (!p) return c.json({ error: "Unknown day pillar." }, 400);
  const en = await cachedEnglish(c, `daypillar:${p.ganzhi}:v1`, {
    specialTitle: p.specialTitle,
    positiveImagery: p.positiveImagery,
    negativeImagery: p.negativeImagery,
    personality: p.personality,
    positiveTraits: p.positiveTraits,
    negativeTraits: p.negativeTraits,
    loveOutlook: p.loveOutlook,
    careerOutlook: p.careerOutlook,
    financeOutlook: p.financeOutlook,
    healthOutlook: p.healthOutlook,
  });
  if (!en) return c.json({ error: "The English version isn't available right now. Please try again later." }, 503);
  return c.json({ profile: en });
}

export function computeBaziComprehensive(body: { birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number }) {
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return { error: "birth_datetime (ISO string) and is_male (boolean) are required" };
  }
  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return { error: "birth_datetime is not a valid date" };
  }
  const targetYear = body.year ?? currentLiuNianYear();

  const chart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });
  const yearSolar = Solar.fromYmdHms(targetYear, 6, 15, 12, 0, 0);
  const yearGanzhi = yearSolar.getLunar().getEightChar().getYear();

  const luckCycles = calculateLuckCycles(birthDt, body.is_male, 8, { birthOrder: birthOrderOf(body) });
  const currentLuckCycle = luckForYear(luckCycles.pillars, targetYear)?.pillar ?? null;

  const dayMasterStrength = calculateDayMasterStrength(chart);
  const personalDirections = calculatePersonalDirections(birthDt, body.is_male);

  // 十二長生 (八字秘诀 PDF pp.31-33): 日干's stage on each pillar's 地支 (the teacher's 「運」 row),
  // and the life curve — 日干's stage on each 大運 地支, preceded by the 月柱 for the years before
  // 起運 (classical: 月柱 governs until the first 大運 starts).
  const dayStem = chart.day.stem;
  const lifeStages = {
    年: lifeStage(dayStem, chart.year.branch),
    月: lifeStage(dayStem, chart.month.branch),
    日: lifeStage(dayStem, chart.day.branch),
    時: lifeStage(dayStem, chart.hour.branch),
  };
  const lifeCurve = [
    ...(luckCycles.startAge >= 1
      ? [{ ageStart: 0, ageEnd: luckCycles.startAge, ganzhi: chart.month.stem + chart.month.branch, isPreLuck: true }]
      : []),
    ...luckCycles.pillars.map((p) => ({ ageStart: p.ageStart, ageEnd: p.ageEnd, ganzhi: p.ganzhi, isPreLuck: false, startYear: p.startYear })),
  ].map((seg) => ({
    ...seg,
    yearStart: "startYear" in seg ? seg.startYear : yearAtAge(birthDt, seg.ageStart),
    yearEnd: ("startYear" in seg ? seg.startYear + 10 : luckCycles.pillars[0]?.startYear ?? yearAtAge(birthDt, seg.ageEnd)) - 1,
    stage: lifeStage(dayStem, seg.ganzhi[1]),
  }));

  const gzBirthYear = ganzhiBirthYear(birthDt);
  // 六十甲子 grid, ages 1-90 (lifeGrid.ts) — 10 大運 so the grid is covered to 90.
  const gridLuck = calculateLuckCycles(birthDt, body.is_male, 10, { birthOrder: birthOrderOf(body) }).pillars;
  const lifeGrid = calculateLifeGrid(chart, dayMasterStrength, gridLuck, birthDt, gzBirthYear, body.is_male);

  return {
    chart,
    targetYear,
    yearGanzhi,
    gzBirthYear,
    lifeGrid,
    dayMasterStrength,
    guiRen: personalDirections.guiRen,
    yiMa: personalDirections.yiMa,
    taoHua: personalDirections.taoHua,
    wenChang: personalDirections.wenChang,
    guaStarName: GUA_STAR_NAME[personalDirections.gua],
    guaTrigram: GUA_TRIGRAM_DISPLAY[personalDirections.gua],
    yearVoidBranches: calculateVoidBranches(chart.year.stem, chart.year.branch),
    adjacentPillarRelations: calculateAdjacentPillarRelations(chart),
    otherPillarRelations: calculateOtherPillarRelations(chart),
    // hua: whether the group also 合化 under the 讲义 rule (月支引化 / 庫+透干), per natalHeHua.
    // 胎元/胎息: lunar-javascript EightChar (matches the 讲义 worked examples, 1.pdf pp.142, 235, 242).
    // 命宮: the teacher's software, month by 中氣 (baziChart.mingGong; 31/31 teacher reports, lunar-javascript 16/31).
    natalExtras: (() => {
      const ec = Solar.fromYmdHms(birthDt.getFullYear(), birthDt.getMonth() + 1, birthDt.getDate(), birthDt.getHours(), birthDt.getMinutes(), 0).getLunar().getEightChar();
      return { mingGong: mingGong(birthDt), taiYuan: ec.getTaiYuan(), taiXi: ec.getTaiXi() };
    })(),
    wuxingDistribution: wuxingDistribution(chart),
    // 五行人格 (owner 2026-12-23, owner's spreadsheet) and 大財庫冲年 (course slide; wealthBazi.ts).
    personalityTypes: personalityTypes(chart),
    vaultClash: calculateVaultClash(chart, gridLuck, gzBirthYear),
    groupRelations: calculateGroupRelations(chart).map((g) => ({
      ...g,
      hua: g.type !== "三刑全" && dayMasterStrength.heHua.some((n) => n.level === "地支" && [...n.chars].sort().join("") === [...g.chars].sort().join("")),
    })),
    relationshipTiming: calculateRelationshipTiming(chart, { stem: yearGanzhi[0], branch: yearGanzhi[1] }, body.is_male),
    shensha: calculateShensha(chart, body.is_male),
    lifeStages,
    lifeCurve,
    health: calculateHealth(chart, dayMasterStrength),
    voidActivation: calculateVoidActivation(
      chart,
      currentLuckCycle ? { branch: currentLuckCycle.ganzhi[1] } : null,
      { branch: yearGanzhi[1] }
    ),
    fuYinFanYin: calculateFuYinFanYin(
      chart,
      currentLuckCycle ? { stem: currentLuckCycle.ganzhi[0], branch: currentLuckCycle.ganzhi[1] } : null,
      { stem: yearGanzhi[0], branch: yearGanzhi[1] }
    ),
    pattern: calculatePattern(chart),
    successFailure: calculateSuccessFailure(chart),
    childrenPalace: calculateChildrenPalace(
      chart,
      body.is_male,
      dayMasterStrength,
      currentLuckCycle ? { stem: currentLuckCycle.ganzhi[0], branch: currentLuckCycle.ganzhi[1] } : null,
      { stem: yearGanzhi[0], branch: yearGanzhi[1] }
    ),
    dayPillarProfile: getDayPillarProfile(chart.day.stem, chart.day.branch),
    dangerPatterns: calculateDangerPatterns(chart, dayMasterStrength, { stem: yearGanzhi[0], branch: yearGanzhi[1] }),
  };
}


// English for the prose in the 八字全解 + 財富 results (owner 2026-12-28: AI translate + cache). Same request body
// as /bazi-comprehensive; the worker recomputes both results itself (client text is never translated) and returns
// a zh → en map that the portal applies to the prose it shows. The 日柱直斷 profile, the chart and the AI-free
// short labels are skipped (/day-pillar-en and the portal glossary cover them).
export async function handleBaziProseEnglish(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number }>();
  const comp = computeBaziComprehensive(body);
  if ("error" in comp) return c.json(comp, 400);
  const wealth = computeWealthAnalysis(body);
  const { chart: _c, dayPillarProfile: _d, lifeGrid: _g, lifeCurve: _l, ...compRest } = comp;
  const { chart: _c2, ...wealthRest } = "error" in wealth ? { chart: null } : wealth;
  const strings = chineseStrings([compRest, wealthRest], PROSE_KEYS);
  const map = await cachedEnglishStrings(c, strings);
  return c.json({ map, total: new Set(strings).size, translated: Object.keys(map).length });
}

export async function handleBaziComprehensive(c: Context<{ Bindings: Bindings }>) {
  const r = computeBaziComprehensive(await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number }>());
  return "error" in r ? c.json(r, 400) : c.json(r);
}

// 合婚判斷法 — two-person year-pillar compatibility. Separate endpoint since it needs a
// second birth date, a different shape from the single-chart tools above.
export async function handleCompatibility(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime_a?: string; birth_datetime_b?: string }>();
  if (!body.birth_datetime_a || !body.birth_datetime_b) {
    return c.json({ error: "birth_datetime_a and birth_datetime_b (ISO strings) are required" }, 400);
  }
  const dtA = new Date(body.birth_datetime_a);
  const dtB = new Date(body.birth_datetime_b);
  if (Number.isNaN(dtA.getTime()) || Number.isNaN(dtB.getTime())) {
    return c.json({ error: "birth_datetime_a/b is not a valid date" }, 400);
  }
  const chartA = calculateBaziChart(dtA);
  const chartB = calculateBaziChart(dtB);
  return c.json({
    chartA,
    chartB,
    compatibility: calculateYearPillarCompatibility(chartA.year.branch, chartB.year.branch),
  });
}

// 风水鉴定 — first tools from the 2026-07-28 风水 corpus review. See
// worker/src/lib/fengshuiTools.ts for per-tool sourcing notes and what was deliberately left
// out (玄空飛星排盤/城門訣/天龍八局 all need a table this pass couldn't confirm cleanly).
export async function handleFengshuiTools(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ period?: number; year?: number }>().catch(() => ({}) as { period?: number; year?: number });
  const year = body.year ?? currentLiuNianYear();

  let zhengLingShen = null;
  if (body.period !== undefined) {
    try {
      zhengLingShen = calculateZhengLingShen(body.period);
    } catch (e) {
      return c.json({ error: e instanceof Error ? e.message : "invalid period" }, 400);
    }
  }

  return c.json({
    zhengLingShen,
    threeEraQi: calculateThreeEraQi(year),
    tips: FENGSHUI_TIPS,
  });
}

// 奇門排盤 — the full 時盤 (lib/qimenChart.ts, 置閏法, 講義 pp.346-372; checked on the book's two worked examples
// and a teacher chart, 2027-01-01) plus the earlier reference tools from the 2026-07-28 corpus review.
type QimenBody = { datetime?: string; mode?: string; topic?: string; birth_datetime?: string; ming?: boolean; messages?: { role: string; content: string }[] };
function qimenInput(body: QimenBody) {
  const dt = body.datetime ? new Date(body.datetime) : new Date();
  const mode = (["hour", "day", "month", "year"].includes(body.mode ?? "") ? body.mode : "hour") as QimenMode;
  const birth = body.birth_datetime ? new Date(body.birth_datetime) : undefined;
  const topic = body.topic && QIMEN_TOPICS[body.topic] ? body.topic : undefined;
  return { dt, mode, birth: birth && !Number.isNaN(birth.getTime()) ? birth : undefined, topic, ming: body.ming === true };
}

export async function handleQimenTools(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<QimenBody>().catch(() => ({}) as QimenBody);
  const { dt, mode, birth, topic, ming } = qimenInput(body);
  if (Number.isNaN(dt.getTime())) {
    return c.json({ error: "datetime is not a valid date" }, 400);
  }
  const chart = calculateQimenChart(dt, mode, { ming });

  const solar = Solar.fromYmdHms(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), dt.getHours(), dt.getMinutes(), 0);
  const dayPillar: string = solar.getLunar().getEightChar().getDay();
  const dayBranch = dayPillar[1];

  return c.json({
    datetime: dt.toISOString(),
    dayPillar,
    chart,
    reading: topic ? readQimen(chart, topic, { birth, scanFrom: dt, mode }) : null,
    natal: birth ? natalOf(chart, birth) : null,
    topics: QIMEN_TOPICS,
    symbols: QIMEN_SYMBOLS,
    yiMa: calculateQimenYiMa(dayBranch),
    hostGuest: calculateHostGuest(dt),
    sixSteps: QIMEN_SIX_STEPS,
    eightSpirits: EIGHT_SPIRITS,
    nineStars: QIMEN_NINE_STARS,
    vignettes: STRATEGY_VIGNETTES,
  });
}

// 奇門 AI 問答 (owner 2027-01-01: 「AI 问答 in qimen that just to chat on this 盘」). Recomputes the chart and reading
// server-side and sends the model only that fact sheet; it explains, never adds rules or other schools.
export async function handleQimenChat(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<QimenBody>().catch(() => ({}) as QimenBody);
  const { dt, mode, birth, topic, ming } = qimenInput(body);
  const lang = langOf(c);
  if (Number.isNaN(dt.getTime())) return c.json({ error: "datetime is not a valid date" }, 400);
  const msgs = (body.messages ?? []).filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-12);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return c.json({ error: "messages must end with a user question" }, 400);
  const chart = calculateQimenChart(dt, mode, { ming });
  const reading = topic ? readQimen(chart, topic, { birth, scanFrom: dt, mode }) : null;
  const system = `你是奇門遁甲解盤助手。只根據下面「盤面事實」回答使用者關於這一張盤的問題，用親切的白話中文（簡體），先說結論，再說為什麼。
若事實寫「這是命盤」，就從命宮和年齡段解讀這個人的底子和現在這十年，不要說沒有命盤資料。
規則：不可改動或新增結論，不可自己重新排盤或引用其他流派的規則，不可提到講義、課程、老師或軟體名稱。事實裡沒有的就直說不知道。
術語要先解釋成白話；吉凶的說法要溫和，提醒「僅供參考」。回答 150 到 400 字。` + (lang === "en" ? ENGLISH_ANSWER : "");
  const convo = msgs.map((m) => `${m.role === "user" ? "使用者" : "助手"}：${m.content.slice(0, 1500)}`).join("\n");
  const user = `盤面事實（系統計算）：
${qimenFactSheet(chart, reading, lang, { age: chart.ming ? xuAge(currentLiuNianYear(), ganzhiBirthYear(dt)) : undefined })}

對話：
${convo}

請回答最後一個問題。`;
  try {
    const text = (await generateWithQwen(c, system, user, 4000)).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!text) return c.json({ error: L(lang, "AI 暫時沒有回應，請稍後再試", "The AI didn't respond. Please try again in a moment.") }, 502);
    return c.json({ text });
  } catch (err) {
    console.error("qimen-chat AI failed", err);
    return c.json({ error: L(lang, "AI 暫時無法使用，請稍後再試", "The AI isn't available right now. Please try again later.") }, 502);
  }
}

// 通勝擇日 (2026-12-17) — the course's 基础择日学 method for 1-5 people: each person's 六十甲子本命 row and the days
// in the next 1-12 months that the 通書 marks 宜 for the purpose and that are bad for nobody. Rules: lib/dateSelection.ts.
// Only the 年柱 matters, so gender and 胎次 are not needed.
export async function handleDateSelection(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ people?: { birth_datetime?: string }[]; purpose?: string; months?: number; from?: string; zuo?: string; bride?: number }>();
  const people = Array.isArray(body.people) ? body.people : [];
  if (people.length < 1 || people.length > 5) return c.json({ error: "people must have 1-5 entries" }, 400);
  if (!body.purpose || !SELECTION_PURPOSES[body.purpose]) return c.json({ error: `purpose must be one of ${Object.keys(SELECTION_PURPOSES).join(", ")}` }, 400);
  const months = Number(body.months ?? 3);
  if (!Number.isInteger(months) || months < 1 || months > 12) return c.json({ error: "months must be 1-12" }, 400);
  const rows = [];
  for (const p of people) {
    const dt = new Date(p.birth_datetime ?? "");
    if (Number.isNaN(dt.getTime())) return c.json({ error: "each person needs a valid birth_datetime" }, 400);
    const chart = calculateBaziChart(dt);
    rows.push(benMingRow(chart.year.stem + chart.year.branch));
  }
  const from = body.from && /^\d{4}-\d{2}-\d{2}$/.test(body.from) ? new Date(body.from + "T00:00:00Z") : new Date();
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, start.getUTCDate()));
  const days = Math.round((end.getTime() - start.getTime()) / 86400000);
  // Step ① 吉日課 (teacher): 安床 / 移徙 need the house's 坐 (北 東 南 西, from the 24 山 in the portal).
  const needsZuo = NEEDS_ZUO.has(body.purpose);
  if (needsZuo && !["北", "東", "南", "西"].includes(body.zuo ?? "")) return c.json({ error: "zuo (北 | 東 | 南 | 西) is required for 安床 and 移徙" }, 400);
  const zuo = needsZuo ? body.zuo : undefined;
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const bookYears = await c.env.DB.prepare("SELECT DISTINCT year FROM jike_days WHERE purpose = ?").bind(body.purpose).all<{ year: number }>();
  const bookRows = await c.env.DB.prepare("SELECT date, hours, grade, note FROM jike_days WHERE purpose = ? AND zuo = ? AND date >= ? AND date < ?")
    .bind(body.purpose, zuo ?? "全", iso(start), iso(end))
    .all<{ date: string; hours: string; grade: string; note: string }>();
  const bookDays = new Map<string, JikeEntry[]>();
  for (const r of bookRows.results) bookDays.set(r.date, [...(bookDays.get(r.date) ?? []), { hours: r.hours, grade: r.grade, note: r.note }]);
  const years = new Set(bookYears.results.map((r) => r.year));
  const months_ = await c.env.DB.prepare("SELECT year, month, note FROM jike_months WHERE purpose = ? AND zuo = ?").bind(body.purpose, zuo ?? "全").all<{ year: number; month: string; note: string }>();
  // 新婚安床: index of the bride among people; her 埋兒時 is removed (安床 only).
  const bride = body.purpose === "安床" && Number.isInteger(body.bride) && rows[body.bride!] ? rows[body.bride!] : null;
  const buryHour = bride ? buryHourOf(bride.yearPillar[1]) : undefined;
  const { found, rejected } = selectDays(rows, body.purpose, start, days, { years, days: bookDays }, zuo, buryHour);
  return c.json({
    rows,
    found,
    rejected,
    zuo: zuo ?? null,
    buryHour: buryHour ?? null,
    bookYears: [...years].sort(),
    // months the book leaves empty for this 坐 (煞方不取 / 難覓吉日)
    bookEmptyMonths: months_.results,
    // the 流年 years in the range whose 三煞 side is this 坐 (→ 三合太歲 days)
    shaYears: zuo ? [...new Set(found.filter((d) => d.source === "sanhe").map((d) => d.yearGz))] : [],
  });
}

// 每日通勝 (2026-12-09) — personal daily calendar for one month, or the whole year (for the .ics download).
// Rules and their validation: worker/src/lib/dailyCalendar.ts.
export async function handleDailyCalendar(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number; month?: number }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }
  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }
  const year = Number(body.year);
  if (!Number.isInteger(year) || year < 1901 || year > 2099) return c.json({ error: "year must be 1901-2099" }, 400);
  const month = body.month === undefined ? undefined : Number(body.month);
  if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) return c.json({ error: "month must be 1-12" }, 400);
  const chart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });
  const yearPillar = chart.year.stem + chart.year.branch;
  // 用神 colours (owner 2026-12-16): the same 用神 as 八字全解, 天干 set first, then any extra 地支 elements.
  const strength = calculateDayMasterStrength(chart);
  const usefulElements = [...new Set([...strength.usefulElementsByStem, ...strength.usefulElementsByBranch])];
  // The person's four 八宅 吉方 (命卦, same as 個人吉方): the calendar stars a 喜神/财神/贵神 direction that is one of them
  // (owner 2026-12-28: 「★与您命格重叠为首选」).
  const COMPASS: Record<string, string> = { N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北" };
  const pd = calculatePersonalDirections(birthDt, body.is_male);
  const goodDirections = Object.entries(pd.directions).filter(([, l]) => ["生氣", "天醫", "延年", "伏位"].includes(l)).map(([k]) => COMPASS[k]);
  return c.json({ yearPillar, dayMaster: chart.day.stem, usefulElements, goodDirections, days: calendarRange(yearPillar, chart.day.stem, year, month) });
}

// 流年總覽 (2026-12-26) — the year page: 太歲, 吉凶方, 飛星, 運氣, 地母經, 伏/霉/社日. Rules: lib/yearOverview.ts.
export async function handleYearOverview(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ year?: number }>().catch(() => ({}) as { year?: number });
  const year = body.year ?? currentLiuNianYear();
  if (!Number.isInteger(year) || year < 1925 || year > 2099) return c.json({ error: "year must be 1925-2099" }, 400);
  return c.json(yearOverview(year));
}

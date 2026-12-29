import { currentLiuNianYear } from "../lib/liuNian";
import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculateBaziChart, tenGod, birthOrderOf } from "../lib/baziChart";
import { calculateLuckCycles } from "../lib/luckCycles";
import { ganzhiBirthYear, luckForYear, xuAge } from "../lib/ages";
import { taiSuiHits, taiSuiLabels as formatTaiSui } from "../lib/taiSui";
import { calculateMonthlyPillars } from "../lib/monthlyPillars";
import { findCombinations } from "../lib/combinations";
import { retrieveChunks, formatExcerpts, generateWithQwen } from "../lib/ragGenerate";
import { Solar } from "lunar-javascript";

const NARRATIVE_SYSTEM_PROMPT = `You are a knowledgeable assistant writing a plain-language annual
BaZi fortune summary (流年运势分析) in Chinese. You are given a person's structured chart facts
(four pillars, Ten Gods, current Major Luck period, this year's Ten God relationship, Tai Sui
status, and any combination/合 relationships with the flowing year) plus retrieved course excerpts.
Write 3-5 short paragraphs in plain, simple Chinese explaining what this year's chart facts mean in
practical terms (career, relationships, health, general caution points) — ground your reasoning in
the retrieved excerpts where relevant and cite them with [n] markers. If the excerpts don't cover a
point you want to make, reason from the structured facts alone rather than inventing claims. This is
for personal reference only, not licensed professional advice — say so briefly at the end.`;

interface YearlyFortuneRequestBody {
  birth_datetime?: string;
  is_male?: boolean;
  twin_second?: boolean; birth_order?: number;
  year?: number;
  /** Skip the RAG narrative (owner 2026-12-29: 八字全解 never shows it, and it held the whole page for the model). */
  no_narrative?: boolean;
}

export async function handleYearlyFortune(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<YearlyFortuneRequestBody>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }

  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) {
    return c.json({ error: "birth_datetime is not a valid date" }, 400);
  }
  const targetYear = body.year ?? currentLiuNianYear();

  const baziChart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });
  const luckCycles = calculateLuckCycles(birthDt, body.is_male, 8, { birthOrder: birthOrderOf(body) });
  const monthlyPillars = calculateMonthlyPillars(targetYear, baziChart.day.stem);

  const yearSolar = Solar.fromYmdHms(targetYear, 6, 15, 12, 0, 0);
  const yearGanzhi = yearSolar.getLunar().getEightChar().getYear();
  const flowingStem = yearGanzhi[0];
  const flowingBranch = yearGanzhi[1];

  // 讲义 p.305 立春-chart 犯/重/嚴重太歲 (lib/taiSui.ts), replacing the 年支-only check (2026-12-05).
  const taiSuiLabels = formatTaiSui(
    taiSuiHits(targetYear, {
      year: baziChart.year.stem + baziChart.year.branch,
      month: baziChart.month.stem + baziChart.month.branch,
      day: baziChart.day.stem + baziChart.day.branch,
      hour: baziChart.hour.stem + baziChart.hour.branch,
    }).hits
  );

  const combinations = findCombinations(
    [
      { label: "年", stem: baziChart.year.stem, branch: baziChart.year.branch },
      { label: "月", stem: baziChart.month.stem, branch: baziChart.month.branch },
      { label: "日", stem: baziChart.day.stem, branch: baziChart.day.branch },
      { label: "時", stem: baziChart.hour.stem, branch: baziChart.hour.branch },
    ],
    flowingStem,
    flowingBranch
  );

  // 虛歲 by 干支 year and 大運 years (lib/ages.ts, owner ruling 2026-12-05, as in the teacher's reports).
  const gzBirthYear = ganzhiBirthYear(birthDt);
  const currentLuck = luckForYear(luckCycles.pillars, targetYear);
  const currentLuckCycle = currentLuck?.pillar ?? null;

  const yearTenGod = tenGod(baziChart.day.stem, flowingStem);

  const query = `${targetYear}年${yearGanzhi}年流年运势分析 事业 健康 财运 感情`;
  // AI narrative is optional: if Workers AI/Vectorize fails (e.g. the 2026-11-20 model
  // deprecation), return the computed chart data with an empty narrative instead of a 500
  // that blanks the whole 八字全解 tab.
  let chunks: Awaited<ReturnType<typeof retrieveChunks>> = [];
  if (!body.no_narrative) {
    try {
      chunks = await retrieveChunks(c, query);
    } catch (e) {
      console.error("yearly-fortune retrieval failed", e);
    }
  }
  const factsSummary = `本命四柱：${baziChart.year.stem}${baziChart.year.branch}(${baziChart.year.stemTenGod}) ${baziChart.month.stem}${baziChart.month.branch}(${baziChart.month.stemTenGod}) ${baziChart.day.stem}${baziChart.day.branch}(日主) ${baziChart.hour.stem}${baziChart.hour.branch}(${baziChart.hour.stemTenGod})
${targetYear}年流年：${yearGanzhi}
流年十神（对日主）：${yearTenGod}
当前大運：${currentLuckCycle ? `${currentLuckCycle.ganzhi}（${currentLuckCycle.tenGod}，虛歲${xuAge(currentLuck!.startYear, gzBirthYear)}-${xuAge(currentLuck!.startYear + 9, gzBirthYear)}岁）` : "无（尚未起運或超出計算範圍）"}
流年太岁：${taiSuiLabels.length ? taiSuiLabels.join("、") : "无太岁交涉"}
合化关系：${combinations.length ? combinations.map((cb) => `${cb.pillarLabel}柱${cb.type}(${cb.natal}${cb.flowing}${cb.resultElement ? "合" + cb.resultElement : "合"})`).join("、") : "无"}`;

  let narrative = "";
  if (chunks.length > 0) {
    try {
      narrative = await generateWithQwen(
        c,
        NARRATIVE_SYSTEM_PROMPT,
        `结构化命理资料：\n${factsSummary}\n\n检索到的课程内容：\n${formatExcerpts(chunks)}`,
        1200
      );
    } catch (e) {
      console.error("yearly-fortune generation failed", e);
    }
  }

  return c.json({
    baziChart,
    targetYear,
    yearGanzhi,
    yearTenGod,
    monthlyPillars,
    currentLuckCycle,
    taiSuiLabels,
    combinations,
    narrative,
    narrativeCitations: chunks.map((ch) => ({
      course: ch.course,
      program: ch.program,
      locator: ch.locator,
      content_kind: ch.content_kind,
    })),
  });
}

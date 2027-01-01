// 八字报告 (owner 2026-12-29): the printable A4 report opened from 八字全解 「生成报告」 (portal report.html, browser
// print-to-PDF). Layout agreed in Docs/previews/bazi_wealth_report_pdf_2026-12-29.html.
//
// /api/tools/bazi-report     → every computed result the report pages need, in one response (same functions as
//                              八字全解, nothing new is calculated here).
// /api/tools/bazi-report-ai  → the two AI boxes (五行人格 explanation, 白话总结). The portal sends the facts it has
//                              already rendered; the model only rewrites them in plain words. The answer is cached in
//                              D1 `translations` (lang 'zh-report', key = hash of part + facts), so the same report
//                              prints the same text every time. Non-fatal: on a model failure the boxes stay empty.
import type { Context } from "hono";
import type { Bindings } from "../types";
import { computeBaziComprehensive, computeWealthAnalysis, handleLuckCycles } from "./tools";
import { calculateBaziChart, lifeStage, nayin, birthOrderOf } from "../lib/baziChart";
import { calculateLuckCycles } from "../lib/luckCycles";
import { calculateVoidBranches } from "../lib/baziComprehensive";
import { tenGodScores } from "../lib/wuxingScore";
import { ganzhiBirthYear } from "../lib/ages";
import { personYear } from "../lib/personContext";
import { yearOverview } from "../lib/yearOverview";
import { currentLiuNianYear } from "../lib/liuNian";
import { CHAT_MODEL, generateWithQwen } from "../lib/ragGenerate";

interface ReportBody { birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; year?: number }

const TEN_GODS = ["比肩", "劫財", "食神", "傷官", "偏財", "正財", "七殺", "正官", "偏印", "正印"];
const YEARS_SHOWN = 8; // the 流年 strip on the 流年与太岁 page

export async function handleBaziReport(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<ReportBody>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean") {
    return c.json({ error: "birth_datetime (ISO string) and is_male (boolean) are required" }, 400);
  }
  const bd = new Date(body.birth_datetime);
  if (Number.isNaN(bd.getTime())) return c.json({ error: "birth_datetime is not a valid date" }, 400);
  const year = Number.isInteger(body.year) && body.year! >= 1900 && body.year! <= 2200 ? body.year! : currentLiuNianYear();
  const birthOrder = birthOrderOf(body);
  const male = body.is_male;
  const req = { birth_datetime: body.birth_datetime, is_male: male, birth_order: birthOrder, year };

  const bz: any = computeBaziComprehensive(req);
  const wl: any = computeWealthAnalysis(req);
  if (bz.error || wl.error) return c.json({ error: bz.error ?? wl.error }, 400);
  const chart = calculateBaziChart(bd, { birthOrder });
  const gzb = ganzhiBirthYear(bd);
  const lc = calculateLuckCycles(bd, male, 8, { birthOrder });
  const P = { 時: chart.hour, 日: chart.day, 月: chart.month, 年: chart.year } as const;
  const pillars = (["時", "日", "月", "年"] as const).map((k) => {
    const p = P[k];
    return {
      pos: k, stem: p.stem, branch: p.branch, god: p.stemTenGod,
      hidden: p.hiddenStems.map((h) => ({ s: h.stem, g: h.tenGod })),
      stage: lifeStage(chart.day.stem, p.branch), nayin: nayin(p.stem, p.branch).name,
      shensha: bz.shensha.filter((s: any) => s.pillars.includes(k)).map((s: any) => s.name),
    };
  });
  const tg: [string, number][] = Object.entries(tenGodScores(chart)).sort((a, b) => b[1] - a[1]);
  for (const g of TEN_GODS) if (!tg.find((x) => x[0] === g)) tg.push([g, 0]);
  const py = personYear({ name: "", birthDatetime: body.birth_datetime, isMale: male, birthOrder }, year);

  // 流年 strip: the same response as /api/tools/luck-cycles, called in-process.
  const lcBody = { birth_datetime: body.birth_datetime, is_male: male, birth_order: birthOrder, check_years: Array.from({ length: YEARS_SHOWN }, (_, i) => year + i) };
  const lcRes: any = await handleLuckCycles({ req: { json: async () => lcBody }, json: (x: unknown) => x } as any);

  return c.json({
    male, solar: body.birth_datetime, lunar: chart.lunarDateStr, zodiac: chart.zodiac, year, yearGz: bz.yearGanzhi, gzBirthYear: gzb,
    pillars,
    extras: bz.natalExtras, yearVoid: bz.yearVoidBranches, dayVoid: calculateVoidBranches(chart.day.stem, chart.day.branch),
    dms: bz.dayMasterStrength, wuxing: bz.wuxingDistribution, tenGods: tg, pattern: bz.pattern,
    guiRen: bz.guiRen, yiMa: bz.yiMa, taoHua: bz.taoHua, wenChang: bz.wenChang,
    luck: lc.pillars.map((p) => ({ gz: p.ganzhi, god: p.tenGod, age: p.startYear - gzb + 1, startYear: p.startYear, stage: lifeStage(chart.day.stem, p.ganzhi[1]), nayin: nayin(p.ganzhi[0], p.ganzhi[1]).name })),
    wealth: wl, vaultClash: bz.vaultClash, personYear: py, personality: bz.personalityTypes,
    luckA: lcRes.luckCycles.pillars.map((p: any) => ({ gz: p.ganzhi, startYear: p.startYear, a: p.analysis })),
    years: lcRes.taiSuiByYear.map((y: any) => ({ year: y.year, gz: y.stem + y.yearBranch, god: y.stemTenGod, hidden: y.hiddenStems, labels: y.labels, hits: y.hits, temple: y.temple, a: y.analysis })),
    yo: yearOverview(year),
    relRaw: [...bz.adjacentPillarRelations, ...bz.otherPillarRelations],
    groups: bz.groupRelations,
    dpp: bz.dayPillarProfile,
    health: bz.health,
    lifeGrid: bz.lifeGrid,
  });
}

// ── AI boxes ──
const RULES = `必須遵守：
1. 只能用使用者給的資料，不可更改、增加或質疑任何結論，不可自行推算干支、大運、流年，不可預言具體事件或日期。
2. 不要提到「軟件」「系統」「程式」「計算」「讲义」「課程」「老師」或書名頁碼。直接對讀者說「你……」。
3. 不給醫療、投資、法律的確定建議。語氣溫和、正面、實在，用生活化的說法。使用繁體中文。
4. 只回覆一個 JSON 物件，不要 markdown 圍欄，不要其他文字。`;

const PROMPTS = {
  // Owner: plain words (白話). 十神 names are left out like the English rule (owner 2026-12-29), the meaning is enough.
  personality: `你是一位親切的解說員，讀者不懂命理。下面是一個人的「五行人格」分數（五種類型，合共 8 分）和每種類型裡兩股性格力量的分數。
請用白話解釋：他最強的類型代表什麼做事方式、中等與較弱的類型代表什麼、怎樣揚長補短。不要使用「比肩、劫財、食神、傷官、偏財、正財、七殺、正官、偏印、正印」這些詞，改說它們的意思。
${RULES}
格式：{"sections":[["小標題","內文"],…]}，3 至 4 段，最後一段的小標題必須是「一句話總結」，內文一句話。內文可用 \\n 分段，全文約 350 至 500 字。`,
  // Owner: AI summary page = yes, plain words only, no 術語 at all.
  summary: `你替一份八字報告寫最後一頁「寫給你的白話總結」，讀者不懂命理。下面是報告已經寫出的重點。
完全不可出現術語：不說十神名稱、用神、喜忌、身強身弱、日主、太歲、八宅、飛星、大運、流年、命卦、天干地支、五行局等詞，只說意思（可以說顏色、方位、年份、「這十年」「今年」）。
${RULES}
格式：{"sections":[["你是怎樣的人","…"],["你怎樣比較容易賺到錢","…"],["接下來幾年","…"],["家裡可以怎麼做","…"],["一句話送給你","…"]]}，小標題照抄，每段 2 至 4 句，最後一段一句話。`,
} as const;
type Part = keyof typeof PROMPTS;
const FACTS_MAX = 6000;

export async function sha(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function parseSections(raw: string): [string, string][] | null {
  const s = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    const o = JSON.parse(s.slice(a, b + 1)) as { sections?: unknown };
    if (!Array.isArray(o.sections) || !o.sections.length) return null;
    const out = o.sections.filter((x): x is [string, string] => Array.isArray(x) && typeof x[0] === "string" && typeof x[1] === "string" && !!x[1].trim());
    return out.length ? out.map(([h, t]) => [h.trim(), t.trim()]) : null;
  } catch { return null; }
}

export async function handleBaziReportAi(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ part?: string; facts?: string }>();
  if (!body.part || !(body.part in PROMPTS) || typeof body.facts !== "string" || !body.facts.trim()) {
    return c.json({ error: "part (personality | summary) and facts are required" }, 400);
  }
  const part = body.part as Part;
  const facts = body.facts.slice(0, FACTS_MAX);
  const key = `report:${part}:v1:${await sha(facts)}`;
  try {
    const row = await c.env.DB.prepare("SELECT body FROM translations WHERE key = ? AND lang = 'zh-report'").bind(key).first<{ body: string }>();
    if (row) return c.json({ sections: JSON.parse(row.body), cached: true });
  } catch { /* table missing → generate without caching */ }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const sections = parseSections(await generateWithQwen(c, PROMPTS[part], facts, 2000));
      if (!sections) continue;
      try {
        await c.env.DB.prepare("INSERT OR REPLACE INTO translations (key, lang, body, model) VALUES (?, 'zh-report', ?, ?)")
          .bind(key, JSON.stringify(sections), CHAT_MODEL).run();
      } catch { /* cache write is best effort */ }
      return c.json({ sections, cached: false });
    } catch (e) {
      console.error("bazi-report-ai failed", e);
    }
  }
  return c.json({ sections: null, error: "AI 暫時無法生成這一段，請稍後重新打開報告。" });
}

// 问答 for a person (owner 2026-12-23, preview Docs/previews/chat_personal_2026-12-23.html).
// Everything here is computed by the existing calculators; nothing new is decided. Three uses:
//   - todayCard: the 「今天给你」 card (今天本命日, 用神 colours, 最吉方, 今年中宮 and its worst star);
//   - suggestions: questions built from the chart by fixed rules (owner OK: rules, not AI), each with a reason;
//   - factSheet: the computed facts sent with a chat question, so the answer can say what it means for this person.
// The AI only explains these facts, it never calculates (same rule as 白話詳解).
import { currentLiuNianYear } from "./liuNian";
import { calculateBaziChart, tenGod } from "./baziChart";
import { calculateDayMasterStrength } from "./baziComprehensive";
import { calculatePersonalDirections, GUA_STAR_NAME, GUA_TRIGRAM_DISPLAY } from "./personalDirections";
import { calculateAnnualFlyingStars } from "./annualFlyingStars";
import { calculateLuckCycles } from "./luckCycles";
import { ganzhiBirthYear, luckForYear, xuAge } from "./ages";
import { taiSuiHits, TAI_SUI_PILLAR_DOMAIN } from "./taiSui";
import { calendarDay } from "./dailyCalendar";
import { calculateVaultClash } from "./wealthBazi";
import { personalityTypes } from "./wuxingScore";
import { isChong } from "./branchRelations";
import { STEM_EL, BRANCH_EL } from "./yongShen";
import { Solar } from "lunar-javascript";
import { calculateQimenChart, type QimenChart } from "./qimenChart";
import { QIMEN_SYMBOLS } from "./qimenSymbols";
import type { Lang } from "./lang";
import { ANIMAL_EN, COLOUR_EN, DIR_EN, ELEMENT_EN, WEALTH_WAY_EN, MANSION_EN, PERSONALITY_EN, PILLAR_AREA_EN, STAR_NAME_EN, TAI_SUI_LEVEL_EN, TEN_GOD_EN, TRIGRAM_EN, dayLabelEn } from "./glossary";

const DIR: Record<string, string> = { N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北" };
const TRI_DIR: Record<string, string> = { 乾: "西北", 兌: "西", 離: "南", 震: "東", 巽: "東南", 坎: "北", 坤: "西南", 艮: "東北" };
const COLOUR: Record<string, string> = { 木: "綠", 火: "紅", 土: "黃", 金: "白", 水: "黑藍" };
const PILLAR_KEY = { 年: "year", 月: "month", 日: "day", 時: "hour" } as const;

export interface PersonInput { name: string; birthDatetime: string; isMale: boolean; birthOrder: number }
export interface Suggestion { q: string; why: string }
export interface TodayCard {
  date: string;
  dayLabel: string;
  dayGood: boolean | null; // true = 本命 good tags, false = 冲/三杀/三刑, null = 平
  dayWhy: string;
  useful: string[];
  bestDir: string;
  guaName: string;
  year: number;
  centerName: string;
  badStarDir: string; // where 五黃 sits this year
}

export function personContext(p: PersonInput, ymd: { y: number; m: number; d: number }, lang: Lang = "zh") {
  const birthDt = new Date(p.birthDatetime);
  const opts = { birthOrder: p.birthOrder };
  const chart = calculateBaziChart(birthDt, opts);
  const st = calculateDayMasterStrength(chart);
  const dm = chart.day.stem;
  const useful = [...new Set([...st.usefulElementsByStem, ...st.usefulElementsByBranch])];
  const pd = calculatePersonalDirections(birthDt, p.isMale);
  const dirOf = (label: string) => DIR[Object.entries(pd.directions).find(([, l]) => l === label)?.[0] ?? ""] ?? "";
  const guaName = `${GUA_STAR_NAME[pd.gua]}${GUA_TRIGRAM_DISPLAY[pd.gua]}命`;
  // The 流年 in force on that day: before 立春 the previous 干支 year is still running (owner 2026-12-26).
  const year = currentLiuNianYear(new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d, 4)));
  const fs = calculateAnnualFlyingStars(year);
  const where = (n: number) => (fs.center === n ? "中宮" : TRI_DIR[Object.entries(fs.palaces).find(([, s]) => s.number === n)?.[0] ?? ""] ?? "");
  const yearGz: string = Solar.fromYmdHms(year, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
  const natal = { year: chart.year.stem + chart.year.branch, month: chart.month.stem + chart.month.branch, day: chart.day.stem + chart.day.branch, hour: chart.hour.stem + chart.hour.branch };
  const { hits } = taiSuiHits(year, natal);
  const luck = calculateLuckCycles(birthDt, p.isMale, 10, opts).pillars;
  const gzBirthYear = ganzhiBirthYear(birthDt);
  const cur = luckForYear(luck, year)?.pillar ?? null;
  const next = luck.find((l) => l.startYear > year) ?? null;
  const vault = calculateVaultClash(chart, luck, gzBirthYear);
  const nextVault = vault.years.find((v) => v.year >= year) ?? null;
  const pers = personalityTypes(chart).slice().sort((a, b) => b.score - a.score);
  const today = calendarDay(natal.year, dm, ymd.y, ymd.m, ymd.d);
  const yearGod = tenGod(dm, yearGz[0]);
  const fav = (el: string) => useful.includes(el);

  const todayCard: TodayCard = {
    date: today.date,
    dayLabel: today.type.label,
    dayGood: today.type.negative ? false : today.type.tags.length ? true : null,
    dayWhy: today.type.negative ? `今天的日子和你的年柱${today.type.negative === "三杀" ? "犯三殺" : today.type.negative === "三刑" ? "相刑" : "相沖"}，重要的事改天做` : today.type.tags.length ? `今天對你有${today.type.tags.join("、")}的助力` : "今天對你沒有特別的吉凶",
    useful,
    bestDir: `${dirOf("生氣")}・生氣`,
    guaName,
    year,
    centerName: fs.centerName,
    badStarDir: where(5),
  };
  const en = lang === "en";
  // English card (owner 2026-12-28): the same computed facts, said in plain English. The fact sheet below stays
  // Chinese (the AI reads it and answers in English).
  // owner 2026-12-28: 命卦 = "Profile Type", written "1 (White Life Star · Kan)".
  const [guaNum, ...guaColour] = (STAR_NAME_EN[GUA_STAR_NAME[pd.gua]] ?? "").split(" ");
  const guaEn = `${guaNum} (${guaColour.join(" ")} Life Star · ${TRIGRAM_EN[GUA_TRIGRAM_DISPLAY[pd.gua]]})`;
  const dirEn = (d: string) => DIR_EN[d] ?? d;
  if (en) {
    todayCard.dayLabel = dayLabelEn(today.type.label);
    todayCard.dayWhy = today.type.negative
      ? "Today clashes with your birth year, so leave important things for another day"
      : today.type.tags.length
        ? "Today gives you a boost in this area"
        : "Nothing special for you either way today";
    todayCard.bestDir = `${dirEn(dirOf("生氣"))} · Prosperity`;
    todayCard.guaName = `Your Profile Type: ${guaEn}`;
    todayCard.centerName = STAR_NAME_EN[fs.centerName] ?? fs.centerName;
    todayCard.badStarDir = where(5) === "中宮" ? "centre of the home" : dirEn(where(5));
  }

  // Suggested questions: four, one per area, each from a computed fact (owner OK 2026-12-23: fixed rules).
  const sug: Suggestion[] = [];
  if (en) {
    const useWord = (el: string) => (fav(el) ? "one of your favorable elements" : "not one of your favorable elements");
    if (hits.length) {
      const h = hits[0];
      sug.push({ q: `I have ${TAI_SUI_LEVEL_EN[h.level]} in ${year}. What should I watch out for?`, why: `This year's energy clashes with the part of your chart that stands for ${PILLAR_AREA_EN[h.natalPillar]}` });
    } else {
      const el = ELEMENT_EN[STEM_EL[yearGz[0]]];
      sug.push({ q: `How does ${year} look for me overall?`, why: `${year} is a ${el} ${ANIMAL_EN[yearGz[1]]} year, and ${el} is ${useWord(STEM_EL[yearGz[0]])}` });
    }
    if (next && next.startYear - year <= 3) {
      const clash = isChong(next.ganzhi[1], chart.day.branch);
      const gap = next.startYear - year;
      const when = gap === 0 ? "this year" : gap === 1 ? "next year" : `in ${gap} years`;
      sug.push({ q: `A new ten-year luck period starts for me in ${next.startYear}. What should I know?`, why: `It begins ${when}${clash ? ", and it clashes with your own day sign, so expect a change of pace" : ""}` });
    } else if (cur) {
      sug.push({ q: `How is my current ten-year luck period going?`, why: `It runs from ${cur.startYear} to ${cur.startYear + 9}, and its theme for you is "${TEN_GOD_EN[tenGod(dm, cur.ganzhi[0])] ?? tenGod(dm, cur.ganzhi[0])}"` });
    }
    if (nextVault && nextVault.year - year <= 12) {
      sug.push({ q: `Will my wealth store open up in ${nextVault.year}?`, why: `Your chart has a big wealth store, and ${nextVault.year === year ? "this year" : nextVault.year} is the year that knocks it open (age ${xuAge(nextVault.year, gzBirthYear)})` });
    } else {
      sug.push({ q: "What's the best way for me to make money?", why: `Your chart says money comes most easily ${WEALTH_WAY_EN[st.energies.wealth.family] ?? ""} (your wealth element is ${ELEMENT_EN[st.energies.wealth.element] ?? st.energies.wealth.element})` });
    }
    sug.push({ q: "Which way should my bed head and desk face?", why: `Your Profile Type is ${guaEn}, so your best direction is ${dirEn(dirOf("生氣"))} (prosperity), and ${dirEn(dirOf("延年"))} is good for relationships` });
    if (pers[0]?.score > 0) sug.push({ q: "What kind of work suits me?", why: `Your strongest personality type is ${PERSONALITY_EN[pers[0].type] ?? pers[0].type} (${pers[0].score} points)` });
  } else {
  if (hits.length) {
    const h = hits[0];
    sug.push({ q: `${year}年我${h.level === "犯太歲" ? "" : "犯"}${h.level}，要注意什麼？`, why: `今年流年和你的${h.natalPillar}柱（${TAI_SUI_PILLAR_DOMAIN[h.natalPillar]}）${h.kind}` });
  } else {
    sug.push({ q: `${year} ${yearGz}年，我的整體運勢如何？`, why: `今年流年天干是你的${yearGod}，${fav(STEM_EL[yearGz[0]]) ? "屬於你的用神" : "不屬於你的用神"}` });
  }
  if (next && next.startYear - year <= 3) {
    const clash = isChong(next.ganzhi[1], chart.day.branch);
    sug.push({ q: `我${next.startYear}年換大運，要注意什麼？`, why: `新大運是${next.ganzhi}${clash ? "，地支和你的日支相沖" : ""}，${next.startYear - year === 0 ? "今年" : `${next.startYear - year}年後`}開始` });
  } else if (cur) {
    sug.push({ q: `我現在的大運${cur.ganzhi}怎麼樣？`, why: `這步大運從${cur.startYear}年到${cur.startYear + 9}年，天干是你的${tenGod(dm, cur.ganzhi[0])}` });
  }
  if (nextVault && nextVault.year - year <= 12) {
    sug.push({ q: `我的財庫${nextVault.year}年會被沖開嗎？`, why: `你的八字有大財庫（${nextVault.vault}），${nextVault.year === year ? "今年" : `${nextVault.year}年`}流年來沖（${xuAge(nextVault.year, gzBirthYear)}歲）` });
  } else {
    sug.push({ q: "我適合怎樣求財？", why: `你的財富能量是${st.energies.wealth.element}（${st.energies.wealth.family}）` });
  }
  sug.push({ q: "床頭和書桌朝哪個方向比較好？", why: `你是${guaName}，最吉方${dirOf("生氣")}（生氣），延年在${dirOf("延年")}` });
  if (pers[0]?.score > 0) sug.push({ q: "我適合什麼類型的工作？", why: `你的五行人格最突出的是${pers[0].type}（${pers[0].score} 分）` });
  }

  // Fact sheet for the chat model (computed results only; no course text).
  const pillarText = (["年", "月", "日", "時"] as const).map((k) => { const x = chart[PILLAR_KEY[k]]; return `${k}柱${x.stem}${x.branch}`; }).join("、");
  const facts = [
    `稱呼：${p.name}（${p.isMale ? "男" : "女"}）`,
    `八字：${pillarText}；日主 ${dm}${STEM_EL[dm]}`,
    st.specialPattern ? `強弱：${st.specialPattern.short}（日主分數 ${st.score}）` : `強弱：${st.category}（日主分數 ${st.score}，滿分 8）`,
    `用神五行：${useful.join("、") || "無"}（顏色：${useful.map((e) => COLOUR[e]).join("、")}）；不是用神的五行不宜加強`,
    `財富能量：${st.energies.wealth.element}（${st.energies.wealth.family}）；貴家康能量：${st.energies.guiJiaKang.element}（${st.energies.guiJiaKang.family}）`,
    `五行人格：${pers.map((t) => `${t.type}${t.score}`).join("、")}`,
    `命卦：${guaName}；四吉方 ${["生氣", "天醫", "延年", "伏位"].map((l) => `${dirOf(l)}${l}`).join("、")}；四凶方 ${["絕命", "五鬼", "六煞", "禍害"].map((l) => `${dirOf(l)}${l}`).join("、")}`,
    `${year}年流年 ${yearGz}：天干${yearGz[0]}是日主的${yearGod}（${fav(STEM_EL[yearGz[0]]) ? "用神" : "非用神"}），地支${yearGz[1]}屬${BRANCH_EL[yearGz[1]]}（${fav(BRANCH_EL[yearGz[1]]) ? "用神" : "非用神"}）；太歲：${hits.map((h) => `${h.level}（${h.natalPillar}柱・${TAI_SUI_PILLAR_DOMAIN[h.natalPillar]}）`).join("、") || "無"}`,
    `${year}年流年飛星：中宮${fs.centerName}；五黃在${where(5)}、二黑在${where(2)}、三碧在${where(3)}、七赤在${where(7)}；一白在${where(1)}、八白在${where(8)}、九紫在${where(9)}、四綠在${where(4)}`,
    cur ? `目前大運：${cur.ganzhi}（${cur.startYear}–${cur.startYear + 9}年）${next ? `；下一步大運 ${next.ganzhi} 從${next.startYear}年開始` : ""}` : "目前未起大運",
    vault.vaults.length ? `大財庫：${vault.vaults.map((v) => v.branch).join("、")}；下一個沖財庫的流年：${nextVault ? `${nextVault.year}年` : "無"}` : "八字沒有大財庫",
    `今天（${today.date}）對他：${todayCard.dayLabel}（${todayCard.dayWhy}）`,
  ];

  return { todayCard, suggestions: sug.slice(0, 4), facts };
}

/**
 * 流年總覽 「对我来说」 card (owner 2026-12-26): the chosen member's computed facts for one 流年 — 太歲 hits, whether
 * the year's 干/支 elements are 用神, and which flying star sits in each personal 吉方 / 凶方 that year. Computed only.
 */
export function personYear(p: PersonInput, year: number) {
  const birthDt = new Date(p.birthDatetime);
  const chart = calculateBaziChart(birthDt, { birthOrder: p.birthOrder });
  const st = calculateDayMasterStrength(chart);
  const dm = chart.day.stem;
  const useful = [...new Set([...st.usefulElementsByStem, ...st.usefulElementsByBranch])];
  const yearGz: string = Solar.fromYmdHms(year, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
  const natal = { year: chart.year.stem + chart.year.branch, month: chart.month.stem + chart.month.branch, day: chart.day.stem + chart.day.branch, hour: chart.hour.stem + chart.hour.branch };
  const { hits } = taiSuiHits(year, natal);
  const pd = calculatePersonalDirections(birthDt, p.isMale);
  const fs = calculateAnnualFlyingStars(year);
  const starAt = (compass: string) => {
    const tri = Object.keys(TRI_DIR).find((t) => TRI_DIR[t] === DIR[compass])!;
    return fs.palaces[tri].number;
  };
  const yq = yingQi(yearGz);
  const dirs = Object.entries(pd.directions).map(([compass, label]) => ({ label, dir: DIR[compass], star: starAt(compass), active: yq.labels.includes(label) }));
  const stemEl = STEM_EL[yearGz[0]];
  const branchEl = BRANCH_EL[yearGz[1]];
  return {
    name: p.name,
    year,
    yearGz,
    yearGod: tenGod(dm, yearGz[0]),
    stemEl,
    branchEl,
    stemUseful: useful.includes(stemEl),
    branchUseful: useful.includes(branchEl),
    useful,
    colours: useful.map((e) => COLOUR[e]),
    hits: hits.map((h) => ({ level: h.level, pillar: h.natalPillar, area: TAI_SUI_PILLAR_DOMAIN[h.natalPillar], kind: h.kind })),
    guaName: `${GUA_STAR_NAME[pd.gua]}${GUA_TRIGRAM_DISPLAY[pd.gua]}命`,
    goodDirs: dirs.filter((d) => ["生氣", "天醫", "延年", "伏位"].includes(d.label)),
    badDirs: dirs.filter((d) => ["絕命", "五鬼", "六煞", "禍害"].includes(d.label)),
    // 應期: which 八宅 stars this 流年 引動, and by which 五行 (stem / branch by 三合).
    yingQi: yq,
    qimen: qimenYear(birthDt, year),
  };
}

/** 奇門 命盤 vs 流年盤 (owner 2027-01-01, the teacher's yearly report): the 命 palace (日干 on the 命盤, see qimenChart.ts)
 *  read on this 流年's 年盤. Star / door / spirit meanings are our own words (qimenSymbols.ts). Also the palace whose
 *  ten-year age band holds this year's 虛歲. Twins: the 奇門 chart follows the real birth moment (no 胎次 shift). */
export function qimenYear(birthDt: Date, year: number) {
  const natal = calculateQimenChart(birthDt, "hour", { ming: true });
  const yc = calculateQimenChart(new Date(year, 5, 15, 12, 0), "year");
  const n = natal.ming!.palace;
  const cell = (c: QimenChart, k: number) => { const p = c.palaces[k - 1]; return { heaven: p.heaven, earth: p.earth, star: p.star, door: p.door, god: p.god, marks: p.marks }; };
  const mean = (k: string) => { const m = QIMEN_SYMBOLS[k]; return m ? { tone: m.tone, zh: m.zh, en: m.en } : null; };
  const y = cell(yc, n);
  const age = xuAge(year, ganzhiBirthYear(birthDt));
  const band = Object.entries(natal.ming!.ages).find(([, a]) => { const [lo, hi] = a.split("~").map(Number); return age >= lo && age <= hi; });
  return {
    palace: n, name: natal.palaces[n - 1].name, dir: natal.palaces[n - 1].dir,
    natal: cell(natal, n), year: y, yearJu: `${yc.ju.yinYang}${yc.ju.ju}局`,
    meanings: { star: mean(y.star), door: mean(y.door), god: mean(y.god) },
    age, agePalace: band ? { n: Number(band[0]), name: natal.palaces[Number(band[0]) - 1].name, band: band[1], ...cell(natal, Number(band[0])) } : null,
  };
}
export type PersonYear = ReturnType<typeof personYear>;

/**
 * 八宅 應期 (teacher, Momentum 2025-09 recording): a 八宅 star is 「引動」 (felt most) in a year whose 天干 or 地支 shares its
 * 五行. 生氣/伏位 木, 延年/絕命 金, 天醫/禍害 土, 五鬼 火, 六煞 水 (六煞 by the same pattern; the teacher gave no example).
 * His examples: 2025 乙巳 → 乙 生氣・伏位, 巳 延年・絕命; 2026 丙午 → 五鬼.
 * Owner ruling 2026-12-26: a 地支 counts by its 三合 group only (申子辰 水, 寅午戌 火, 巳酉丑 金, 亥卯未 木), so 辰戌丑未
 * never count as 土 and 天醫/禍害 are 引動 only by 戊/己 years. 2027 丁未 → 五鬼 (丁), 生氣・伏位 (未 = 亥卯未 木).
 */
export const BAZHAI_STAR_EL: Record<string, string> = { 生氣: "木", 伏位: "木", 延年: "金", 絕命: "金", 天醫: "土", 禍害: "土", 五鬼: "火", 六煞: "水" };
const SANHE_EL: Record<string, string> = { 申: "水", 子: "水", 辰: "水", 寅: "火", 午: "火", 戌: "火", 巳: "金", 酉: "金", 丑: "金", 亥: "木", 卯: "木", 未: "木" };
export function yingQi(yearGz: string) {
  const stemEl = STEM_EL[yearGz[0]];
  const branchEl = SANHE_EL[yearGz[1]];
  const labels = Object.keys(BAZHAI_STAR_EL).filter((l) => BAZHAI_STAR_EL[l] === stemEl || BAZHAI_STAR_EL[l] === branchEl);
  return { stemEl, branchEl, labels };
}

// 八字圖表 (BaZi Four-Pillar Chart) — ported from calculators/bazi_chart.py, extended
// with 藏干 (hidden stems) sub-analysis, cross-checked against a real reference chart
// (2026-07-11): all 7 hidden-stem Ten God labels matched exactly before being trusted.
//
// Classical formulas used (public-domain, standard across any BaZi reference):
//   - Five Elements + Yin/Yang per stem
//   - Ten Gods (十神): Day Master's relationship to another stem via the five-element
//     generation/control cycles + same/different polarity
//   - 地支藏干 (hidden stems per branch): standard textbook table
import { Solar } from "lunar-javascript";

export const STEM_ELEMENT: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
export const STEM_YANG: Record<string, boolean> = {
  甲: true, 乙: false, 丙: true, 丁: false, 戊: true,
  己: false, 庚: true, 辛: false, 壬: true, 癸: false,
};
const GENERATES: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONTROLS: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

export function tenGod(dayMaster: string, other: string): string {
  const dmEl = STEM_ELEMENT[dayMaster];
  const oEl = STEM_ELEMENT[other];
  const samePolarity = STEM_YANG[dayMaster] === STEM_YANG[other];
  if (dmEl === oEl) return samePolarity ? "比肩" : "劫財";
  if (GENERATES[dmEl] === oEl) return samePolarity ? "食神" : "傷官"; // 我生
  if (GENERATES[oEl] === dmEl) return samePolarity ? "偏印" : "正印"; // 生我
  if (CONTROLS[dmEl] === oEl) return samePolarity ? "偏財" : "正財"; // 我克
  if (CONTROLS[oEl] === dmEl) return samePolarity ? "七殺" : "正官"; // 克我
  throw new Error("unreachable: every stem pair matches exactly one case");
}

// 地支藏干 — standard textbook table (main qi first, then residual stems).
export const HIDDEN_STEMS: Record<string, string[]> = {
  子: ["癸"],
  丑: ["己", "癸", "辛"],
  寅: ["甲", "丙", "戊"],
  卯: ["乙"],
  辰: ["戊", "乙", "癸"],
  巳: ["丙", "戊", "庚"],
  午: ["丁", "己"],
  未: ["己", "丁", "乙"],
  申: ["庚", "壬", "戊"],
  酉: ["辛"],
  戌: ["戊", "辛", "丁"],
  亥: ["壬", "甲"],
};

const ZODIAC: Record<string, string> = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇",
  午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};

export interface Pillar {
  stem: string;
  branch: string;
  stemTenGod: string;
  hiddenStems: { stem: string; tenGod: string }[];
}

export interface BaziChartResult {
  lunarDateStr: string;
  zodiac: string;
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

export function calculateBaziChart(birthDt: Date): BaziChartResult {
  const solar = Solar.fromYmdHms(
    birthDt.getFullYear(),
    birthDt.getMonth() + 1,
    birthDt.getDate(),
    birthDt.getHours(),
    birthDt.getMinutes(),
    0
  );
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  const yearPillar: string = eightChar.getYear();
  const monthPillar: string = eightChar.getMonth();
  const dayPillar: string = eightChar.getDay();
  const timePillar: string = eightChar.getTime();

  const dayStem = dayPillar[0];

  function buildPillar(pillar: string, isDayPillar: boolean): Pillar {
    const stem = pillar[0];
    const branch = pillar[1];
    return {
      stem,
      branch,
      stemTenGod: isDayPillar ? "日主" : tenGod(dayStem, stem),
      hiddenStems: (HIDDEN_STEMS[branch] ?? []).map((hs) => ({
        stem: hs,
        tenGod: tenGod(dayStem, hs),
      })),
    };
  }

  return {
    lunarDateStr: `${lunar.getYearInGanZhi()}年 ${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    zodiac: ZODIAC[yearPillar[1]],
    year: buildPillar(yearPillar, false),
    month: buildPillar(monthPillar, false),
    day: buildPillar(dayPillar, true),
    hour: buildPillar(timePillar, false),
  };
}

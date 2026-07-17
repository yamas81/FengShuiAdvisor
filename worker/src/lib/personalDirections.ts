// 个人吉方 (Personal Auspicious Directions) — ported from calculators/personal_directions.py.
// Classical public-domain BaZi/Bazhai formulas (not specific to any one teacher's material).
//
// Part 1 (贵人/驿马/桃花/文昌) validated 2026-07-10 against 5 real ground-truth samples.
// Part 2 (命卦 + 8-direction compass chart) validated against a real confirmed chart
// for 林祥卫 (1981, male) — life-gua 1 (坎), matching the chart's own "本命卦" label.
//
// The lunar/sexagenary-cycle calculation (year/day pillar) is delegated to
// lunar-javascript, cross-checked against the Python calculator's cnlunar output
// for all 5 validated samples — exact match on every case before this was trusted.
import { Solar } from "lunar-javascript";

type Bits = readonly [boolean, boolean, boolean];

const TRIGRAM_BITS: Record<string, Bits> = {
  乾: [true, true, true],
  兑: [false, true, true],
  离: [true, false, true],
  震: [false, false, true],
  巽: [true, true, false],
  坎: [false, true, false],
  艮: [true, false, false],
  坤: [false, false, false],
};

const TRIGRAM_DIRECTION: Record<string, string> = {
  乾: "NW",
  兑: "W",
  离: "S",
  震: "E",
  巽: "SE",
  坎: "N",
  艮: "NE",
  坤: "SW",
};

const GUA_TRIGRAM: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 6: "乾", 7: "兑", 8: "艮", 9: "离" };

// 命卦 star name (e.g. gua 1 -> "一白"), matching the standard Nine Star Ki naming.
export const GUA_STAR_NAME: Record<number, string> = {
  1: "一白", 2: "二黑", 3: "三碧", 4: "四綠", 6: "六白", 7: "七赤", 8: "八白", 9: "九紫",
};
export const GUA_TRIGRAM_DISPLAY: Record<number, string> = {
  1: "坎", 2: "坤", 3: "震", 4: "巽", 6: "乾", 7: "兌", 8: "艮", 9: "離",
};

const DIFF_TO_LABEL: Record<string, string> = {
  "false,false,false": "伏位",
  "true,false,false": "生氣",
  "false,true,false": "絕命",
  "false,false,true": "禍害",
  "true,true,false": "五鬼",
  "true,false,true": "六煞",
  "false,true,true": "天醫",
  "true,true,true": "延年",
};

function lifeGua(birthYear: number, isMale: boolean): number {
  let n = birthYear;
  while (n >= 10) {
    n = String(n)
      .split("")
      .reduce((sum, c) => sum + Number(c), 0);
  }
  let gua = isMale ? 11 - n : n + 4;
  if (gua >= 10) gua -= 9;
  if (gua === 5) gua = isMale ? 2 : 8;
  return gua;
}

function eightDirections(gua: number): Record<string, string> {
  const selfTri = GUA_TRIGRAM[gua];
  const selfBits = TRIGRAM_BITS[selfTri];
  const result: Record<string, string> = {};
  for (const [tri, bits] of Object.entries(TRIGRAM_BITS)) {
    const diff = selfBits.map((b, i) => b !== bits[i]).join(",");
    result[TRIGRAM_DIRECTION[tri]] = DIFF_TO_LABEL[diff];
  }
  return result;
}

export const GUI_REN: Record<string, string[]> = {
  甲: ["丑", "未"],
  戊: ["丑", "未"],
  庚: ["丑", "未"],
  乙: ["子", "申"],
  己: ["子", "申"],
  丙: ["亥", "酉"],
  丁: ["亥", "酉"],
  辛: ["寅", "午"],
  壬: ["巳", "卯"],
  癸: ["巳", "卯"],
};

const WEN_CHANG: Record<string, string> = {
  甲: "巳",
  乙: "午",
  丙: "申",
  丁: "酉",
  戊: "申",
  己: "酉",
  庚: "亥",
  辛: "子",
  壬: "寅",
  癸: "卯",
};

const SAN_HE_GROUP: Record<string, string> = {
  申: "申子辰",
  子: "申子辰",
  辰: "申子辰",
  寅: "寅午戌",
  午: "寅午戌",
  戌: "寅午戌",
  巳: "巳酉丑",
  酉: "巳酉丑",
  丑: "巳酉丑",
  亥: "亥卯未",
  卯: "亥卯未",
  未: "亥卯未",
};
const YI_MA: Record<string, string> = { 申子辰: "寅", 寅午戌: "申", 巳酉丑: "亥", 亥卯未: "巳" };
const TAO_HUA: Record<string, string> = { 申子辰: "酉", 寅午戌: "卯", 巳酉丑: "午", 亥卯未: "子" };

export interface PersonalDirectionsResult {
  yearPillar: string;
  dayPillar: string;
  guiRen: string[];
  yiMa: string;
  taoHua: string;
  wenChang: string;
  gua: number;
  directions: Record<string, string>;
}

export function calculatePersonalDirections(
  birthDt: Date,
  isMale: boolean
): PersonalDirectionsResult {
  const solar = Solar.fromYmdHms(
    birthDt.getFullYear(),
    birthDt.getMonth() + 1,
    birthDt.getDate(),
    birthDt.getHours(),
    birthDt.getMinutes(),
    0
  );
  const eightChar = solar.getLunar().getEightChar();
  const yearPillar: string = eightChar.getYear();
  const dayPillar: string = eightChar.getDay();
  const dayStem = dayPillar[0];
  const yearBranch = yearPillar[1];

  const group = SAN_HE_GROUP[yearBranch];
  const gua = lifeGua(birthDt.getFullYear(), isMale);

  return {
    yearPillar,
    dayPillar,
    guiRen: GUI_REN[dayStem],
    yiMa: YI_MA[group],
    taoHua: TAO_HUA[group],
    wenChang: WEN_CHANG[dayStem],
    gua,
    directions: eightDirections(gua),
  };
}

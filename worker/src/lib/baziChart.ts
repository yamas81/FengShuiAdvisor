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

// 十二長生 (Twelve Life-Stages) — standard classical table (public domain), each of the
// 10 stems' life-force stage at each of the 12 branches, 長生→養 order. Source: 八字秘诀
// 1-168.pdf (owner's own book, 羅一鳴 material) page 61, extracted verbatim 2026-07-22 via
// page-image render (no OCR ambiguity) and cross-checked against the standard classical
// canon — every column matches exactly, including 戊 sharing 丙's sequence and 己 sharing
// 丁's (寄生於火局, the standard convention for Earth's life-stages).
const LIFE_STAGE_ORDER = ["長生", "沐浴", "冠帶", "臨官", "帝旺", "衰", "病", "死", "墓", "絕", "胎", "養"] as const;
export type LifeStage = (typeof LIFE_STAGE_ORDER)[number];
const LIFE_STAGE_BRANCHES: Record<string, string[]> = {
  甲: ["亥", "子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌"],
  乙: ["午", "巳", "辰", "卯", "寅", "丑", "子", "亥", "戌", "酉", "申", "未"],
  丙: ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"],
  丁: ["酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥", "戌"],
  戊: ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"],
  己: ["酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥", "戌"],
  庚: ["巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑", "寅", "卯", "辰"],
  辛: ["子", "亥", "戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑"],
  壬: ["申", "酉", "戌", "亥", "子", "丑", "寅", "卯", "辰", "巳", "午", "未"],
  癸: ["卯", "寅", "丑", "子", "亥", "戌", "酉", "申", "未", "午", "巳", "辰"],
};
const LIFE_STAGE_TABLE: Record<string, Record<string, LifeStage>> = Object.fromEntries(
  Object.entries(LIFE_STAGE_BRANCHES).map(([stem, branches]) => [
    stem,
    Object.fromEntries(branches.map((branch, i) => [branch, LIFE_STAGE_ORDER[i]])),
  ])
);
export function lifeStage(stem: string, branch: string): LifeStage {
  return LIFE_STAGE_TABLE[stem][branch];
}

// 納音五行 (Nayin) — standard classical 60-entry table (public domain), each 干支 pair
// sharing one Nayin phrase (its element is the phrase's own last character). Source: same
// page-image extraction, book page 45, all 60 entries on a single page, no ambiguity.
const NAYIN_GROUPS: [string[], string][] = [
  [["甲子", "乙丑"], "海中金"], [["丙寅", "丁卯"], "爐中火"], [["戊辰", "己巳"], "大林木"], [["庚午", "辛未"], "路傍土"], [["壬申", "癸酉"], "劍鋒金"],
  [["甲戌", "乙亥"], "山頭火"], [["丙子", "丁丑"], "澗下水"], [["戊寅", "己卯"], "城頭土"], [["庚辰", "辛巳"], "白蠟金"], [["壬午", "癸未"], "楊柳木"],
  [["甲申", "乙酉"], "泉中水"], [["丙戌", "丁亥"], "屋上土"], [["戊子", "己丑"], "霹靂火"], [["庚寅", "辛卯"], "松柏木"], [["壬辰", "癸巳"], "長流水"],
  [["甲午", "乙未"], "沙中金"], [["丙申", "丁酉"], "山下火"], [["戊戌", "己亥"], "平地木"], [["庚子", "辛丑"], "壁上土"], [["壬寅", "癸卯"], "金箔金"],
  [["甲辰", "乙巳"], "覆燈火"], [["丙午", "丁未"], "天河水"], [["戊申", "己酉"], "大驛土"], [["庚戌", "辛亥"], "釵釧金"], [["壬子", "癸丑"], "桑柘木"],
  [["甲寅", "乙卯"], "大溪水"], [["丙辰", "丁巳"], "沙中土"], [["戊午", "己未"], "天上火"], [["庚申", "辛酉"], "石榴木"], [["壬戌", "癸亥"], "大海水"],
];
const NAYIN_TABLE: Record<string, string> = Object.fromEntries(NAYIN_GROUPS.flatMap(([ganzhis, name]) => ganzhis.map((gz) => [gz, name])));
export function nayin(stem: string, branch: string): { name: string; element: string } {
  const name = NAYIN_TABLE[stem + branch];
  return { name, element: name[name.length - 1] };
}

// 地支暗合 (Hidden/Secret Branch Combination) — 6 pairs, each working via a shared 祿
// (stem-prosperity) position except 寅丑 which works via direct hidden-stem combination
// (甲己合, since 寅 hides 甲 and 丑 hides 己). Source: same extraction, book page 15.
export const AN_HE_PAIRS: [string, string][] = [
  ["寅", "丑"], ["申", "卯"], ["亥", "午"], ["子", "巳"], ["寅", "午"], ["巳", "酉"],
];
export function branchAnHe(a: string, b: string): boolean {
  return AN_HE_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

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
  /** 胎次 (2-4) when not the first-born: the 日柱 moved forward by birthOrder − 1 干支. Absent = first / single. */
  birthOrder?: number;
  zodiac: string;
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

const STEMS10 = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES12 = "子丑寅卯辰巳午未申酉戌亥";
/** The next 干支 in the 60 甲子 cycle (己未 → 庚申, 癸亥 → 甲子). */
export function nextGanzhi(gz: string): string {
  return STEMS10[(STEMS10.indexOf(gz[0]) + 1) % 10] + BRANCHES12[(BRANCHES12.indexOf(gz[1]) + 1) % 12];
}

/** Move a 干支 n steps along the 60 甲子 cycle (n may be negative): 己未 +2 → 辛酉. */
export function shiftGanzhi(gz: string, n: number): string {
  const s = ((n % 10) + 10) % 10, b = ((n % 12) + 12) % 12;
  return STEMS10[(STEMS10.indexOf(gz[0]) + s) % 10] + BRANCHES12[(BRANCHES12.indexOf(gz[1]) + b) % 12];
}

/** 胎次 from a request body: `birth_order` 1-4, or the older `twin_second: true` (= 2). Anything else = 1. */
export function birthOrderOf(body: { birth_order?: unknown; twin_second?: unknown }): number {
  const n = Number(body.birth_order);
  if (Number.isInteger(n) && n >= 1 && n <= 4) return n;
  return body.twin_second === true ? 2 : 1;
}

/** 胎次 of a stored family member: `birth_order` (1-4), else the older `is_twin_second` flag. */
export function memberBirthOrder(m: { birth_order?: number | null; is_twin_second?: number | null }): number {
  const n = Number(m.birth_order);
  if (Number.isInteger(n) && n >= 1 && n <= 4) return n;
  return m.is_twin_second ? 2 : 1;
}

/** The previous 干支 in the 60 甲子 cycle (庚申 → 己未). */
export function prevGanzhi(gz: string): string {
  return STEMS10[(STEMS10.indexOf(gz[0]) + 9) % 10] + BRANCHES12[(BRANCHES12.indexOf(gz[1]) + 11) % 12];
}

/** Chart options. birthOrder — 胎次 of a multiple birth (1 = first-born or single, the default).
 *  Second-born (超越命運八字班 辅导班, the twins Q&A): the 日柱 moves to the NEXT 干支 in the 60 甲子 cycle;
 *  年/月/時柱 stay unchanged; so the 日主, every 十神, the 日支 藏干, 用神 and the 大運 十神 all follow the new
 *  日柱. 龍鳳胎 use the same rule, with 大運 direction by each child's own gender. (If the elder twin died soon
 *  after birth, the younger keeps the original 日柱, i.e. birthOrder 1.)
 *  Third / fourth-born (三胞胎 / 四胞胎): owner ruling 2026-12-28, extending the same rule one 干支 per child
 *  (3rd = +2, 4th = +3). The course doesn't cover them; the teacher's software offers them (not yet cross-checked). */
export interface ChartOptions { birthOrder?: number }

export function dayShiftOf(opts: ChartOptions): number {
  const n = opts.birthOrder ?? 1;
  return n >= 2 && n <= 4 ? n - 1 : 0;
}

export function calculateBaziChart(birthDt: Date, opts: ChartOptions = {}): BaziChartResult {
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
  const dayPillar: string = shiftGanzhi(eightChar.getDay(), dayShiftOf(opts));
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
    ...(dayShiftOf(opts) ? { birthOrder: dayShiftOf(opts) + 1 } : {}),
    year: buildPillar(yearPillar, false),
    month: buildPillar(monthPillar, false),
    day: buildPillar(dayPillar, true),
    hour: buildPillar(timePillar, false),
  };
}

// 命宮 — the teacher's software (validated 2026-12-09 on 31 八字分析 reports; lunar-javascript's getMingGong
// matched only 16). The month is counted by 中氣 (雨水 → 1 … 大寒 → 12), the hour by 時支 (子 → 1 … 亥 → 12);
// 命宮 number = 15 − month − hour (wrapped to 1..12, 1 = 寅), and the stem comes from the year stem by 五虎遁.
const ZHONG_QI = ["雨水", "春分", "谷雨", "小满", "夏至", "大暑", "处暑", "秋分", "霜降", "小雪", "冬至", "大寒"];
const ZHONG_QI_T = ["雨水", "春分", "穀雨", "小滿", "夏至", "大暑", "處暑", "秋分", "霜降", "小雪", "冬至", "大寒"];
export function mingGong(birthDt: Date): string {
  const lunar = Solar.fromYmdHms(birthDt.getFullYear(), birthDt.getMonth() + 1, birthDt.getDate(), birthDt.getHours(), birthDt.getMinutes(), 0).getLunar();
  const ec = lunar.getEightChar();
  const qi = lunar.getPrevQi().getName();
  const month = Math.max(ZHONG_QI.indexOf(qi), ZHONG_QI_T.indexOf(qi)) + 1;
  const hour = BRANCHES12.indexOf(ec.getTime()[1]) + 1;
  let n = 15 - month - hour;
  while (n <= 0) n += 12;
  while (n > 12) n -= 12;
  const branch = BRANCHES12[(n + 1) % 12];
  const yinStart = [2, 4, 6, 8, 0][STEMS10.indexOf(ec.getYear()[0]) % 5]; // 五虎遁: the 寅 stem for this year stem
  return STEMS10[(yinStart + n - 1) % 10] + branch;
}

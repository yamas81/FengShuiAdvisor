// 八字流年大運圖表 — ported from calculators/bazi_luck_cycles.py.
//
// PART A — 大運 (Major Luck, ~10-year periods): standard classical method (direction
// from gender + Year Stem Yin/Yang; starting age from days-to-nearest-solar-term; each
// subsequent pillar steps through the 60-term stem-branch cycle). The 60-term ganzhi
// sequence and Ten God labels were cross-checked against the Python calculator's output
// and match exactly. The starting age itself differs slightly (~0.2 years in the one
// case checked): the Python version (cnlunar.getSolarTermsDateList) only returns the
// solar term's calendar date and implicitly treats it as midnight, while this version
// uses lunar-javascript's getNextJie/getPrevJie, which gives the real ephemeris time of
// day (e.g. 17:09:32, not 00:00:00) — this version is the more precise of the two. NOT
// yet cross-checked against a real owner-provided 八字终身报告 sample, same caveat as
// the Python version.
//
// PART B — 流年太岁 (yearly Tai Sui check): only the universally-agreed classical
// relationships (值太岁/本命年, 冲太岁, 刑太岁, 害太岁) — 破太岁 deliberately excluded,
// different classical schools define it differently.
import { Solar } from "lunar-javascript";
import { STEM_YANG, tenGod } from "./baziChart";

const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function cycleIndex(stem: string, branch: string): number {
  const s = STEMS.indexOf(stem);
  const b = BRANCHES.indexOf(branch);
  for (let i = 0; i < 60; i++) {
    if (i % 10 === s && i % 12 === b) return i;
  }
  throw new Error("unreachable");
}

function cycleEntry(i: number): string {
  const idx = ((i % 60) + 60) % 60;
  return STEMS[idx % 10] + BRANCHES[idx % 12];
}

export interface LuckCyclePillar {
  ageStart: number;
  ageEnd: number;
  ganzhi: string;
  tenGod: string;
}

export interface LuckCycles {
  forward: boolean;
  startAge: number;
  pillars: LuckCyclePillar[];
}

export function calculateLuckCycles(birthDt: Date, isMale: boolean, nCycles = 8): LuckCycles {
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
  const yearStem = eightChar.getYear()[0];
  const monthPillar = eightChar.getMonth();
  const monthStem = monthPillar[0];
  const monthBranch = monthPillar[1];
  const dayStem = eightChar.getDay()[0];

  const forward = STEM_YANG[yearStem] === isMale; // 阳男阴女顺排, 阴男阳女逆排

  const nextJieSolar = lunar.getNextJie().getSolar();
  const prevJieSolar = lunar.getPrevJie().getSolar();
  const nextJieDate = new Date(
    nextJieSolar.getYear(),
    nextJieSolar.getMonth() - 1,
    nextJieSolar.getDay(),
    nextJieSolar.getHour(),
    nextJieSolar.getMinute(),
    nextJieSolar.getSecond()
  );
  const prevJieDate = new Date(
    prevJieSolar.getYear(),
    prevJieSolar.getMonth() - 1,
    prevJieSolar.getDay(),
    prevJieSolar.getHour(),
    prevJieSolar.getMinute(),
    prevJieSolar.getSecond()
  );

  const days = forward
    ? (nextJieDate.getTime() - birthDt.getTime()) / 86400000
    : (birthDt.getTime() - prevJieDate.getTime()) / 86400000;
  const startAge = days / 3; // classical: 3 days = 1 year

  const startIndex = cycleIndex(monthStem, monthBranch);
  const pillars: LuckCyclePillar[] = [];
  for (let n = 0; n < nCycles; n++) {
    const idx = forward ? startIndex + (n + 1) : startIndex - (n + 1);
    const ganzhi = cycleEntry(idx);
    const ageStart = startAge + n * 10;
    const ageEnd = ageStart + 10;
    pillars.push({
      ageStart: Math.round(ageStart * 10) / 10,
      ageEnd: Math.round(ageEnd * 10) / 10,
      ganzhi,
      tenGod: tenGod(dayStem, ganzhi[0]),
    });
  }

  return { forward, startAge: Math.round(startAge * 10) / 10, pillars };
}

// --- Part B: yearly Tai Sui check -------------------------------------------

const SAN_XING_GROUPS: Set<string>[] = [new Set(["寅", "巳", "申"]), new Set(["丑", "戌", "未"])];
const ZI_XING = new Set(["辰", "午", "酉", "亥"]);
const ZI_MAO_XING = new Set(["子", "卯"]);
const LIU_HAI: Record<string, string> = {
  子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅",
  卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉",
};

export function checkYearBranch(personYearBranch: string, checkYearBranch: string): string[] {
  const labels: string[] = [];
  const p = personYearBranch;
  const y = checkYearBranch;

  if (p === y) labels.push("值太岁 / 本命年");
  if (BRANCHES.indexOf(y) === (BRANCHES.indexOf(p) + 6) % 12) labels.push("冲太岁");
  if (p === y && ZI_XING.has(p)) {
    labels.push("刑太岁 (自刑)");
  } else if (new Set([p, y]).size === 2 && ZI_MAO_XING.has(p) && ZI_MAO_XING.has(y)) {
    labels.push("刑太岁");
  } else {
    for (const group of SAN_XING_GROUPS) {
      if (group.has(p) && group.has(y) && p !== y) {
        labels.push("刑太岁");
        break;
      }
    }
  }
  if (LIU_HAI[p] === y) labels.push("害太岁");
  return labels;
}

export function yearBranchFor(year: number): string {
  return BRANCHES[(((year - 1984) % 12) + 12) % 12];
}

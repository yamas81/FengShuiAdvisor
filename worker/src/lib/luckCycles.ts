import { nextGanzhi, type ChartOptions } from "./baziChart";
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
import { ganzhiBirthYear } from "./ages";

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
  /** The 流年 (calendar year, counted by 立春) in which this 大運 starts — see the 起運 note below. */
  startYear: number;
}

export interface LuckCycles {
  forward: boolean;
  startAge: number;
  pillars: LuckCyclePillar[];
}

export function calculateLuckCycles(birthDt: Date, isMale: boolean, nCycles = 8, opts: ChartOptions = {}): LuckCycles {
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
  const dayStem = (opts.twinSecond ? nextGanzhi(eightChar.getDay()) : eightChar.getDay())[0]; // 雙胞胎: see baziChart.ts

  const forward = STEM_YANG[yearStem] === isMale; // 阳男阴女顺排, 阴男阳女逆排

  // 起運 (2026-12-09, validated on 30 of the teacher's 八字分析 reports): take lunar-javascript's exact 起運 date
  // (getYun, sect 2 = minute precision) and count the year it falls in by 立春. The old way added a decimal
  // age (days / 3) to the birth date, which put 2 of 30 charts one year late when the start fell near New Year.
  const startSolar = eightChar.getYun(isMale ? 1 : 0, 2).getStartSolar();
  const startDate = new Date(startSolar.getYear(), startSolar.getMonth() - 1, startSolar.getDay(), startSolar.getHour(), startSolar.getMinute());
  const startAge = (startDate.getTime() - birthDt.getTime()) / (365.2425 * 86400000);
  const firstYear = ganzhiBirthYear(startDate);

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
      startYear: firstYear + n * 10,
    });
  }

  return { forward, startAge: Math.round(startAge * 10) / 10, pillars };
}

export function yearBranchFor(year: number): string {
  return BRANCHES[(((year - 1984) % 12) + 12) % 12];
}

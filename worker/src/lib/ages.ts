// Ages and 大運 years — one place for the rules every 八字 route and the portal share.
//
// Owner ruling 2026-12-05 (as in the teacher's reports): ages are 虛歲 counted by 干支 year. Age 1 is the
// 干支 year of birth (the year starts at 立春), +1 for every later 干支 year. Someone born on [出生日期已移除]
// (before 立春, so 乙酉 year) is 1 in 乙酉 = 2005 and 2 in 2006 (as in one of the teacher's report grids: age 1 = 乙酉).
// The 流年 of a calendar year is that year's 干支 (taken mid-year), so 虛歲 = year − 干支 birth year + 1.
//
// A 大運 starts in the 流年 (立春 year) of its exact 起運 date — luckCycles.ts computes it as each pillar's
// startYear (2026-12-09: matches the teacher on 30 of 30 reports; the earlier rule below put 2 of them a year late).
// Earlier rule: the calendar year in which birth date + startAge years falls.
// Checked against the teacher's 大運 ages on 4 test charts: born 2006-01 +3.6 → 2009 = 虛歲 5; 2007-07 +6.2 → 2013
// = 虛歲 7; 1979-10 +7.9 → 1987 = 9; 1981-10 +4.0 → 1985 = 5 (all match). The old rule,
// ceil(birth year + startAge), gave 8 for the 2007-07 chart.
import { Solar } from "lunar-javascript";

const YEAR_MS = 365.2425 * 86400000;

/** The calendar year whose 干支 is the birth 年柱: the birth year, or the year before for a birth before 立春. */
export function ganzhiBirthYear(birthDt: Date): number {
  const y = birthDt.getFullYear();
  const birthGz = Solar.fromYmdHms(y, birthDt.getMonth() + 1, birthDt.getDate(), birthDt.getHours(), birthDt.getMinutes(), 0)
    .getLunar().getEightChar().getYear();
  const midYearGz = Solar.fromYmdHms(y, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
  return birthGz === midYearGz ? y : y - 1;
}

export function xuAge(year: number, gzBirthYear: number): number {
  return year - gzBirthYear + 1;
}

/** Calendar year in which a 大運 (or any exact age) starts. */
export function yearAtAge(birthDt: Date, age: number): number {
  return new Date(birthDt.getTime() + age * YEAR_MS).getFullYear();
}

/** The 大運 running in a calendar year, its first year, and whether the 天干 half governs (first 5 years, 讲义 p.252). */
export function luckForYear<T extends { startYear: number }>(pillars: T[], year: number): { pillar: T; startYear: number; stemHalf: boolean } | null {
  for (const p of pillars) {
    const startYear = p.startYear;
    if (year >= startYear && year < startYear + 10) return { pillar: p, startYear, stemHalf: year - startYear < 5 };
  }
  return null;
}

// 流月 (monthly pillars for a given flowing year), relative to a person's own Day
// Master. Uses the same solar-term-based month pillar as the rest of this project
// (via lunar-javascript's eightChar.getMonth()) — sampling the 15th of each Gregorian
// month (safely clear of solar-term boundaries, which fall around the 4th-7th) to pick
// up the correct 節 month reliably. Verified against a real 2026 sample (Feb through
// Jan of the following year): all 12 months matched exactly before trusting this.
import { Solar } from "lunar-javascript";
import { tenGod, HIDDEN_STEMS } from "./baziChart";

export interface MonthlyPillar {
  monthLabel: string; // e.g. "FEB", "JAN(next)"
  ganzhi: string;
  tenGod: string;
  hiddenStems: { stem: string; tenGod: string }[];
}

const MONTH_LABELS = ["FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC", "JAN(next)"];

export function calculateMonthlyPillars(year: number, dayMaster: string): MonthlyPillar[] {
  return MONTH_LABELS.map((label, i) => {
    const d = new Date(year, 1 + i, 15);
    const solar = Solar.fromYmdHms(d.getFullYear(), d.getMonth() + 1, d.getDate(), 12, 0, 0);
    const ganzhi = solar.getLunar().getEightChar().getMonth();
    const branch = ganzhi[1];
    return {
      monthLabel: label,
      ganzhi,
      tenGod: tenGod(dayMaster, ganzhi[0]),
      hiddenStems: (HIDDEN_STEMS[branch] ?? []).map((hs) => ({ stem: hs, tenGod: tenGod(dayMaster, hs) })),
    };
  });
}

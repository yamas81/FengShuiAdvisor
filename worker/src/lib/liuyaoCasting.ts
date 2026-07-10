// 現時起卦 / 報數起卦 / 電話起卦 / 指定起卦 — ported from calculators/liuyao_casting.py.
// 梅花易数 (Plum Blossom Numerology) — a ~1000-year-old (Song dynasty) public-domain
// classical algorithm, used identically across essentially every reference on this
// method. Not yet cross-checked against a real owner-provided worked example (none seen
// yet), same caveat as the Python version — standard algorithm, pending a spot-check.
//
// The lunar year-branch/hour-branch/month-number/day-number inputs were cross-checked
// against the Python calculator's cnlunar output for the one test date and match exactly.
import { Solar } from "lunar-javascript";

// 先天八卦数 (Early Heaven trigram numbering) — specific to this divination method,
// NOT the same numbering used for the 8-mansion compass chart elsewhere in this project.
const TRIGRAM_BY_NUMBER: Record<number, string> = { 1: "乾", 2: "兌", 3: "離", 4: "震", 5: "巽", 6: "坎", 7: "艮", 8: "坤" };

type Lines = readonly [boolean, boolean, boolean]; // (bottom, middle, top)

const TRIGRAM_LINES: Record<string, Lines> = {
  乾: [true, true, true],
  兌: [true, true, false],
  離: [true, false, true],
  震: [true, false, false],
  巽: [false, true, true],
  坎: [false, true, false],
  艮: [false, false, true],
  坤: [false, false, false],
};

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BRANCH_NUMBER: Record<string, number> = Object.fromEntries(BRANCHES.map((b, i) => [b, i + 1]));

export interface Hexagram {
  upper: string;
  lower: string;
  movingLine: number; // 1-6, counting from the bottom
  changedUpper: string;
  changedLower: string;
}

function modNonzero(n: number, m: number): number {
  const r = ((n % m) + m) % m;
  return r === 0 ? m : r;
}

function trigramFromLines(lines: Lines): string {
  for (const [name, l] of Object.entries(TRIGRAM_LINES)) {
    if (l[0] === lines[0] && l[1] === lines[1] && l[2] === lines[2]) return name;
  }
  throw new Error("unreachable");
}

function flipLine(trigram: string, position: 0 | 1 | 2): string {
  const lines = [...TRIGRAM_LINES[trigram]] as [boolean, boolean, boolean];
  lines[position] = !lines[position];
  return trigramFromLines(lines);
}

function buildHexagram(upper: string, lower: string, movingLine: number): Hexagram {
  // movingLine 1-3 = lower trigram (bottom to top), 4-6 = upper trigram
  if (movingLine <= 3) {
    return {
      upper,
      lower,
      movingLine,
      changedUpper: upper,
      changedLower: flipLine(lower, (movingLine - 1) as 0 | 1 | 2),
    };
  }
  return {
    upper,
    lower,
    movingLine,
    changedUpper: flipLine(upper, (movingLine - 4) as 0 | 1 | 2),
    changedLower: lower,
  };
}

// 报数起卦: n1 -> upper trigram number, n2 -> lower trigram number.
// If n3 given, it's used for the moving line; otherwise (n1+n2) is used.
export function castFromNumbers(n1: number, n2: number, n3?: number): Hexagram {
  const upper = TRIGRAM_BY_NUMBER[modNonzero(n1, 8)];
  const lower = TRIGRAM_BY_NUMBER[modNonzero(n2, 8)];
  const moving = modNonzero(n3 ?? n1 + n2, 6);
  return buildHexagram(upper, lower, moving);
}

// 電話起卦: classical method — split the digits into two halves, sum each half for the
// upper/lower trigram numbers, sum of all digits for the moving line.
export function castFromPhoneNumber(phone: string): Hexagram {
  const digits = [...phone].filter((c) => /\d/.test(c)).map(Number);
  if (digits.length < 2) throw new Error("phone number must have at least 2 digits");
  const mid = Math.floor(digits.length / 2);
  const firstHalf = mid ? digits.slice(0, mid) : digits.slice(0, 1);
  const secondHalf = mid ? digits.slice(mid) : digits.slice(1);
  const n1 = firstHalf.reduce((a, b) => a + b, 0);
  const n2 = secondHalf.reduce((a, b) => a + b, 0);
  const n3 = digits.reduce((a, b) => a + b, 0);
  return castFromNumbers(n1, n2, n3);
}

// 指定起卦: directly specify the two trigrams and moving line (1-6) yourself.
export function castManual(upper: string, lower: string, movingLine: number): Hexagram {
  if (!(upper in TRIGRAM_LINES) || !(lower in TRIGRAM_LINES)) {
    throw new Error(`trigram must be one of ${Object.keys(TRIGRAM_LINES)}`);
  }
  if (movingLine < 1 || movingLine > 6) throw new Error("movingLine must be 1-6");
  return buildHexagram(upper, lower, movingLine);
}

// 現時起卦: cast using the lunar year/month/day/hour of the given moment.
export function castFromDatetime(dt: Date): Hexagram {
  const solar = Solar.fromYmdHms(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), dt.getHours(), dt.getMinutes(), 0);
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  const yearBranch = eightChar.getYear()[1];
  const yearN = BRANCH_NUMBER[yearBranch];
  const monthN = Math.abs(lunar.getMonth()); // leap months are negative in lunar-javascript's convention
  const dayN = lunar.getDay();
  const hourBranch = eightChar.getTime()[1];
  const hourN = BRANCH_NUMBER[hourBranch];

  const upper = TRIGRAM_BY_NUMBER[modNonzero(yearN + monthN + dayN, 8)];
  const lower = TRIGRAM_BY_NUMBER[modNonzero(yearN + monthN + dayN + hourN, 8)];
  const moving = modNonzero(yearN + monthN + dayN + hourN, 6);
  return buildHexagram(upper, lower, moving);
}

// 現時起卦 / 報數起卦 / 電話起卦 / 指定起卦 — ported from calculators/liuyao_casting.py,
// then substantially extended (2026-07-11) after the owner shared 4 real sample reports.
//
// 梅花易数 (Plum Blossom Numerology) — a ~1000-year-old (Song dynasty) public-domain
// classical algorithm, used identically across essentially every reference on this
// method.
//
// Verified against all 4 owner-provided real samples before trusting:
//   - 本卦/互卦/變卦 hexagram names (10 cross-checks across the 4 samples, all matched)
//   - 體/用 role assignment (whichever trigram — upper or lower — contains the original
//     moving line becomes the "用" role for 本卦/互卦/變卦 alike; the other is "體")
//   - 體/用 five-element relationship grading: 克出→吉 and 克入→兇 both directly
//     confirmed (12 cross-checks total). 生出/生入/比和 follow the same standard
//     classical doctrine but weren't present in the sample set to cross-check directly.
//
// The lunar year-branch/hour-branch/month-number/day-number inputs were cross-checked
// against the Python calculator's cnlunar output for the one test date and match exactly.
import { Solar } from "lunar-javascript";
import { hexagramName } from "./hexagramNames";
import { HEXAGRAM_MEANING } from "./hexagramMeanings";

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

const TRIGRAM_ELEMENT: Record<string, string> = {
  乾: "金", 兌: "金", 離: "火", 震: "木", 巽: "木", 坎: "水", 艮: "土", 坤: "土",
};
const GENERATES: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONTROLS: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BRANCH_NUMBER: Record<string, number> = Object.fromEntries(BRANCHES.map((b, i) => [b, i + 1]));

export interface HexagramInfo {
  upper: string;
  lower: string;
  name: string;
  meaning: string;
  bodyRole: "upper" | "lower";
  relation: string; // 克出 | 克入 | 生出 | 生入 | 比和
  grade: string; // 吉 | 兇 | 大吉 | 小吉
}

export interface CastResult {
  movingLine: number;
  original: HexagramInfo;
  mutual: HexagramInfo;
  changed: HexagramInfo;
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

// 五行生克 relationship between the 體 (body) and 用 (use) elements.
function bodyUseRelation(bodyElement: string, useElement: string): { relation: string; grade: string } {
  if (bodyElement === useElement) return { relation: "比和", grade: "吉" };
  if (GENERATES[bodyElement] === useElement) return { relation: "生出", grade: "小吉" };
  if (GENERATES[useElement] === bodyElement) return { relation: "生入", grade: "大吉" };
  if (CONTROLS[bodyElement] === useElement) return { relation: "克出", grade: "吉" };
  if (CONTROLS[useElement] === bodyElement) return { relation: "克入", grade: "兇" };
  throw new Error("unreachable: every element pair matches exactly one case");
}

function buildHexagramInfo(upper: string, lower: string, bodyRole: "upper" | "lower"): HexagramInfo {
  const name = hexagramName(upper, lower);
  const bodyTri = bodyRole === "upper" ? upper : lower;
  const useTri = bodyRole === "upper" ? lower : upper;
  const { relation, grade } = bodyUseRelation(TRIGRAM_ELEMENT[bodyTri], TRIGRAM_ELEMENT[useTri]);
  return { upper, lower, name, meaning: HEXAGRAM_MEANING[name], bodyRole, relation, grade };
}

// 互卦 (mutual/nuclear hexagram): lower = original lines 2,3,4; upper = original lines 3,4,5.
function mutualTrigrams(upper: string, lower: string): { upper: string; lower: string } {
  const lowerBits = TRIGRAM_LINES[lower]; // lines 1,2,3
  const upperBits = TRIGRAM_LINES[upper]; // lines 4,5,6
  const lines = [...lowerBits, ...upperBits]; // index0=line1 ... index5=line6

  const mutualLower = trigramFromLines([lines[1], lines[2], lines[3]]);
  const mutualUpper = trigramFromLines([lines[2], lines[3], lines[4]]);
  return { upper: mutualUpper, lower: mutualLower };
}

function buildCastResult(upper: string, lower: string, movingLine: number): CastResult {
  // The trigram containing the moving line is 用 (Use); the other is 體 (Body). This
  // role assignment is fixed once from the original hexagram's moving line and applied
  // uniformly to 本卦/互卦/變卦 alike (verified against all 4 real sample reports).
  const useRole: "upper" | "lower" = movingLine <= 3 ? "lower" : "upper";
  const bodyRole: "upper" | "lower" = useRole === "lower" ? "upper" : "lower";

  const original = buildHexagramInfo(upper, lower, bodyRole);
  const mutual = mutualTrigrams(upper, lower);
  const mutualInfo = buildHexagramInfo(mutual.upper, mutual.lower, bodyRole);

  let changedUpper = upper;
  let changedLower = lower;
  if (movingLine <= 3) {
    changedLower = flipLine(lower, (movingLine - 1) as 0 | 1 | 2);
  } else {
    changedUpper = flipLine(upper, (movingLine - 4) as 0 | 1 | 2);
  }
  const changed = buildHexagramInfo(changedUpper, changedLower, bodyRole);

  return { movingLine, original, mutual: mutualInfo, changed };
}

function digitSum(n: number): number {
  return String(Math.abs(Math.trunc(n)))
    .split("")
    .reduce((sum, c) => sum + Number(c), 0);
}

// Core: n1 -> upper trigram number, n2 -> lower trigram number (already-reduced values).
// Used internally by castFromPhoneNumber, whose n1/n2/n3 are already digit-sums of the
// phone's digit groups, so no further reduction is applied here.
function castFromTrigramNumbers(n1: number, n2: number, n3?: number): CastResult {
  const upper = TRIGRAM_BY_NUMBER[modNonzero(n1, 8)];
  const lower = TRIGRAM_BY_NUMBER[modNonzero(n2, 8)];
  const moving = modNonzero(n3 ?? n1 + n2, 6);
  return buildCastResult(upper, lower, moving);
}

// 报数起卦: the user reports two arbitrary numbers directly (not phone digits). Each is
// first reduced to its own digit sum before mod-8 — confirmed against a real sample
// (报数起卦 38 和 28 → upper=離/lower=兌/moving=3): raw mod-8 of 38/28 does NOT match,
// but mod8(digitSum(38))=mod8(11)=3 and mod8(digitSum(28))=mod8(10)=2 both do, along
// with moving=mod6(11+10)=3.
export function castFromNumbers(n1: number, n2: number, n3?: number): CastResult {
  const s1 = digitSum(n1);
  const s2 = digitSum(n2);
  const s3 = n3 !== undefined ? digitSum(n3) : undefined;
  return castFromTrigramNumbers(s1, s2, s3 ?? s1 + s2);
}

// 電話起卦: classical method — split the digits into two halves, sum each half for the
// upper/lower trigram numbers, sum of all digits for the moving line. Verified against a
// real sample (電話號碼起卦([電話號碼已移除]) → upper=坤/lower=巽/moving=3), using the raw
// half-sums directly (no further digit-reduction needed — already single/double digit).
export function castFromPhoneNumber(phone: string): CastResult {
  const digits = [...phone].filter((c) => /\d/.test(c)).map(Number);
  if (digits.length < 2) throw new Error("phone number must have at least 2 digits");
  const mid = Math.floor(digits.length / 2);
  const firstHalf = mid ? digits.slice(0, mid) : digits.slice(0, 1);
  const secondHalf = mid ? digits.slice(mid) : digits.slice(1);
  const n1 = firstHalf.reduce((a, b) => a + b, 0);
  const n2 = secondHalf.reduce((a, b) => a + b, 0);
  const n3 = digits.reduce((a, b) => a + b, 0);
  return castFromTrigramNumbers(n1, n2, n3);
}

// 指定起卦: directly specify the two trigrams and moving line (1-6) yourself.
export function castManual(upper: string, lower: string, movingLine: number): CastResult {
  if (!(upper in TRIGRAM_LINES) || !(lower in TRIGRAM_LINES)) {
    throw new Error(`trigram must be one of ${Object.keys(TRIGRAM_LINES)}`);
  }
  if (movingLine < 1 || movingLine > 6) throw new Error("movingLine must be 1-6");
  return buildCastResult(upper, lower, movingLine);
}

// 現時起卦: cast using the lunar year/month/day/hour of the given moment.
//
// STATUS (2026-07-11): NOT CONFIRMED — do not trust this formula. It was fit to a
// single real sample (2026-07-10 21:37, expected upper=離/lower=兌/moving=1) and
// that fit held exactly, but a second real sample the owner shared the next day
// (2026-07-11 09:44, lunar 二零二六年五月廿七 巳時, expected upper=乾/lower=坤/
// moving=5 per the 龍巖風水命理研究院 report) contradicts it: this formula gives
// upper=坎/lower=巽/moving=2 instead. The textbook formula ported from the Python
// calculator (upper from year+month+day, all four values included in lower/moving)
// also does not fit either sample. With only 2 partial data points and 4 unknown
// variables (year/month/day/hour, each possibly in/out of each of the 3 outputs),
// the true formula is underdetermined — reverse-engineering from a single example
// already failed once (this function's history), so don't repeat that mistake by
// fitting to just the second sample either. Needs either 2-3 more real 現時起卦
// examples spanning different months/days, or the documented formula from the
// source material, to solve properly. 報數起卦/電話起卦/指定起卦 are unaffected
// and independently confirmed — see their own comments below.
export function castFromDatetime(dt: Date): CastResult {
  const solar = Solar.fromYmdHms(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), dt.getHours(), dt.getMinutes(), 0);
  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  const yearBranch = eightChar.getYear()[1];
  const yearN = BRANCH_NUMBER[yearBranch];
  const monthN = Math.abs(lunar.getMonth()); // leap months are negative in lunar-javascript's convention
  const dayN = lunar.getDay();
  const hourBranch = eightChar.getTime()[1];
  const hourN = BRANCH_NUMBER[hourBranch];

  const upperSum = monthN + dayN + hourN;
  const upper = TRIGRAM_BY_NUMBER[modNonzero(upperSum, 8)];
  const lower = TRIGRAM_BY_NUMBER[modNonzero(yearN + upperSum, 8)];
  const moving = modNonzero(upperSum, 6);
  return buildCastResult(upper, lower, moving);
}

// 通勝擇日 (owner 2026-12-17) — the course's 基础择日学 method (人生赢家顶级理气风水班 / 基础择日学, Note.pptx slides
// 24-29 and the lectures): for 安床 / 移徙(搬家) / 開市 / 上招牌 only (嫁娶 and 安葬 must NOT use it). Steps: take a
// day the 通勝 marks as suitable, check each person's 六十甲子本命 row, avoid 相沖 / 三殺 / 三刑 / 箭刃, and prefer days
// that are good for everyone (the course example picks a day for two people at once).
//
// The 本命 row is the 通勝 「六十甲子本命」 table. Every cell follows a fixed rule from the person's 年柱, checked against
// the table photo the owner sent (2026-12-17; all legible cells of 甲子…戊午 matched):
//   三合 / 六合        the 年支's 三合 partners and its 六合 branch                          → 人缘
//   堆貴 / 進貴        day branch is the 年干's 天乙; or the 年支 is the day stem's 天乙         → 贵人
//   堆長生 / 進長生    day branch is the 年干's 長生; or the 年支 is the day stem's 長生         → 健康
//   堆旺 / 進旺        same with 帝旺                                                           → 财
//   堆祿 / 進祿        same with 臨官 (祿)                                                      → 财
//   堆馬 / 進馬        day branch is the 年支's 驛馬; or the 年支 is the 驛馬 of the day branch  → 财
//   相沖               day branch clashes the 年支
//   三殺               the 歲煞 branch of the 年支's 三合 (one branch, as in the table and our calendar)
//   三刑               day branch in a 刑 with the 年支, either way, other than the 沖 branch
//   箭刃               the 年干's 羊刃 (one past its 祿, yin stems too: 乙辰 丁未 己未 辛戌 癸丑) and its 沖
//   回頭貢殺           辰戌丑未 年支 only: 年/月/日/時 branches complete 巳酉丑 / 亥卯未 / 申子辰 / 寅午戌
// 長生/帝旺/祿 use the 十二長生 table of baziChart.ts (yin stems run backwards: 乙 長生 午), which the photo confirms.
// The 2027 蔡炳圳 通書 (pp.110-113, owner scans 2026-12-26) prints the same table; all spot-checked cells match.
//
// How the bad items are judged (owner 2026-12-26: 「follow the book」, the notes on 通書 p.113; the teacher's 基础择日学
// example agrees on 箭刃: 「卯酉兩個字在一起才不可以，一個字有酉沒問題」). A day is judged with each of its 12 hours as a
// 四柱 (年 月 日 時); it is kept when at least one hour passes for everyone, and the passing hours are the 吉時.
//   相沖      only the 日 or 時 branch clashing the 年支 counts (月沖 usable, 年沖 not avoided).
//   三殺      日 and 時 both count. The 真三殺 (the 三殺 branch with the stem 五虎遁 gives from the 年干, e.g. 甲子 → 辛未)
//             can't be fixed; any other 三殺 day/hour is usable when the person has a 貴人 (堆貴/進貴) on the 日 or 時.
//   三刑      only the day counts; cleared by the person's 貴人 or 祿 on the 日/時, or a 六合/三合 of the day branch in
//             the 年/月/時 (book: 辛卯命 壬子日 進貴可用, or 丑 時 六合 / 申辰 三合).
//   箭刃      bad only when BOTH branches appear in 年/月/日/時 (箭刃全); cleared by the person's 貴人 on the 日/時 or a
//             六合/三合 of a 刃 branch elsewhere in the four pillars.
//   回頭貢殺  the 三合 group complete across 年/月/日/時; can't be fixed.
// Our daily calendar's day types were decoded from the teacher's own calendars and are left as they are.
//
// THE TEACHER'S THREE STEPS (Note.pptx slide 28 + 基础择日学 2 lecture; owner 2026-12-26 「read again how to 择日」):
//   ① 通勝書 「吉日課」: 安床 / 移徙入宅 are printed per 坐山 (坐北 / 坐南 / 坐東 / 坐西 …), with each day's 吉時 and 周堂
//      grade; 開市 and 豎招牌 are one table for everyone. 「為什麼沒有坐南？因為三煞在南…是不給你用的」: the 坐 on the year's
//      三煞 side has no table, and months whose 月三煞 falls on the 坐 are 「煞方不取」. 四隅 坐山 (艮/坤/乾/巽) go to the side
//      they lean to (「坤…偏向申就屬於南」); 丑/寅/辰/巳/未/申/戌/亥 likewise (丑 → 北, 寅 → 東 …).
//   ② 六十甲子本命: remove the days AND the book hours that are bad for anyone (the rules above); prefer good tags.
//   ③ check the day's 通勝 page (we list the general 通書 宜忌 of the day for that check).
// Day sources, in order (SelectionDay.source):
//   book    the 流年 has the book loaded (D1 jike_days, from data/private; never in git): only the book's days for this
//           purpose and 坐, only the book's 吉時.
//   sanhe   the 坐 is the year's 三煞 side (no table in the book): owner ruling 2026-12-26 from the teacher's recordings —
//           days that 三合 the 太歲 (2027 未 → 亥/卯/未 days), still needing the general 通書 宜, skipping 煞方 months.
//           Whether or not that 流年's book is loaded (the weeks before 立春 belong to the previous 流年).
//   general the 流年's book is not loaded and the 坐 is not its 三煞 side: the general 通書 宜 (lunar-javascript), as before, labelled so in the portal.
import { Solar } from "lunar-javascript";
import { currentLiuNianYear } from "./liuNian";
import { BRANCHES, isLiuHe, isXing, sanHeOf } from "./branchRelations";
import { lifeStage } from "./baziChart";
import { TIAN_YI_GUI_REN, YI_MA } from "./baziComprehensive";

const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const SUI_SHA: Record<string, string> = { 申子辰: "未", 寅午戌: "丑", 巳酉丑: "辰", 亥卯未: "戌" };
const HUI_TOU: Record<string, string> = { 戌: "亥卯未", 辰: "巳酉丑", 丑: "寅午戌", 未: "申子辰" };
const opposite = (b: string) => BRANCHES[(BRANCHES.indexOf(b) + 6) % 12];
const nextBranch = (b: string) => BRANCHES[(BRANCHES.indexOf(b) + 1) % 12];
const branchAt = (stem: string, stage: string) => BRANCHES.find((b) => lifeStage(stem, b) === stage)!;

export type GoodKind = "三合" | "六合" | "堆貴" | "進貴" | "堆長生" | "進長生" | "堆旺" | "進旺" | "堆祿" | "進祿" | "堆馬" | "進馬";
export type BadKind = "相沖" | "三殺" | "三刑" | "箭刃" | "回頭貢殺";
export type Family = "人缘" | "贵人" | "健康" | "财";
export const FAMILY: Record<GoodKind, Family> = {
  三合: "人缘", 六合: "人缘", 堆貴: "贵人", 進貴: "贵人", 堆長生: "健康", 進長生: "健康",
  堆旺: "财", 進旺: "财", 堆祿: "财", 進祿: "财", 堆馬: "财", 進馬: "财",
};

/** The person's 六十甲子本命 row: which day branches (堆…, 三合, 六合, bad rows) or day stems (進…) apply. */
export interface BenMingRow {
  yearPillar: string;
  good: { kind: GoodKind; branches?: string[]; stems?: string[] }[];
  bad: { kind: BadKind; branches?: string[]; group?: string }[];
}

export function benMingRow(yearPillar: string): BenMingRow {
  const [yg, yz] = [yearPillar[0], yearPillar[1]];
  const group = sanHeOf(yz)!.group;
  const stemsWhere = (f: (s: string) => boolean) => STEMS.filter(f);
  const jinMa = BRANCHES.filter((b) => YI_MA[b] === yz);
  const lu = branchAt(yg, "臨官");
  const good: BenMingRow["good"] = [
    { kind: "三合", branches: [...group].filter((b) => b !== yz) },
    { kind: "六合", branches: BRANCHES.filter((b) => isLiuHe(b, yz)) },
    { kind: "堆貴", branches: TIAN_YI_GUI_REN[yg] },
    { kind: "進貴", stems: stemsWhere((s) => TIAN_YI_GUI_REN[s].includes(yz)) },
    { kind: "堆長生", branches: [branchAt(yg, "長生")] },
    { kind: "進長生", stems: stemsWhere((s) => lifeStage(s, yz) === "長生") },
    { kind: "堆旺", branches: [branchAt(yg, "帝旺")] },
    { kind: "進旺", stems: stemsWhere((s) => lifeStage(s, yz) === "帝旺") },
    { kind: "堆祿", branches: [lu] },
    { kind: "進祿", stems: stemsWhere((s) => lifeStage(s, yz) === "臨官") },
    { kind: "堆馬", branches: [YI_MA[yz]] },
    { kind: "進馬", branches: jinMa },
  ];
  const chong = opposite(yz);
  const ren = nextBranch(lu);
  const bad: BenMingRow["bad"] = [
    { kind: "相沖", branches: [chong] },
    { kind: "三殺", branches: [SUI_SHA[group]] },
    { kind: "三刑", branches: BRANCHES.filter((b) => (isXing(b, yz) || isXing(yz, b)) && b !== chong) },
    { kind: "箭刃", branches: [ren, opposite(ren)] },
  ];
  if (HUI_TOU[yz]) bad.push({ kind: "回頭貢殺", group: HUI_TOU[yz] });
  return { yearPillar, good: good.filter((g) => (g.branches ?? g.stems ?? []).length > 0), bad };
}

export type FixBy = "贵人" | "禄" | "合";
/** A bad item that is present but cleared (book p.113). `hour`: only some hours clear it. */
export interface Fix {
  kind: BadKind;
  by: FixBy;
  hour?: boolean;
}
export interface PersonDay {
  good: GoodKind[];
  bad: BadKind[];
  fixes: Fix[];
}
interface Pillar {
  stem: string;
  branch: string;
}
const pillarOf = (gz: string): Pillar => ({ stem: gz[0], branch: gz[1] });
const sameSanHe = (a: string, b: string) => a !== b && [...sanHeOf(a)!.group].includes(b);
const heWith = (a: string, b: string) => isLiuHe(a, b) || sameSanHe(a, b);
// 五虎遁: the stem of 寅 for each 年干; the 真三殺 pillar uses it.
const WU_HU: Record<string, string> = { 甲: "丙", 己: "丙", 乙: "戊", 庚: "戊", 丙: "庚", 辛: "庚", 丁: "壬", 壬: "壬", 戊: "甲", 癸: "甲" };
export function zhenSanSha(yearPillar: string): string {
  const sha = SUI_SHA[sanHeOf(yearPillar[1])!.group];
  const off = (BRANCHES.indexOf(sha) - BRANCHES.indexOf("寅") + 12) % 12;
  return STEMS[(STEMS.indexOf(WU_HU[yearPillar[0]]) + off) % 10] + sha;
}
const goodOf = (row: BenMingRow, kind: GoodKind) => row.good.find((g) => g.kind === kind);
const hasStar = (row: BenMingRow, dui: GoodKind, jin: GoodKind, ps: Pillar[]) =>
  ps.some((p) => (goodOf(row, dui)?.branches ?? []).includes(p.branch) || (goodOf(row, jin)?.stems ?? []).includes(p.stem));

/**
 * One person's verdict on a day (h = the hour pillar; without it, only what the day alone decides — an item an
 * hour could still clear is then reported as bad). Rules: file header.
 */
export function judge(row: BenMingRow, y: Pillar, m: Pillar, d: Pillar, h?: Pillar): PersonDay {
  const badRow = (k: BadKind) => row.bad.find((b) => b.kind === k);
  const dh = h ? [d, h] : [d];
  const all = h ? [y, m, d, h] : [y, m, d];
  const gui = hasStar(row, "堆貴", "進貴", dh);
  const lu = hasStar(row, "堆祿", "進祿", dh);
  const hourOnly = (dayOnlyOk: boolean) => (dayOnlyOk ? undefined : true);
  const bad: BadKind[] = [];
  const fixes: Fix[] = [];
  const good = row.good.filter((g) => (g.branches ? g.branches.includes(d.branch) : g.stems!.includes(d.stem))).map((g) => g.kind);

  const chong = badRow("相沖")!.branches![0];
  if (dh.some((p) => p.branch === chong)) bad.push("相沖");

  const sha = badRow("三殺")!.branches![0];
  const zhen = zhenSanSha(row.yearPillar);
  const shaHits = dh.filter((p) => p.branch === sha);
  if (shaHits.length) {
    if (shaHits.some((p) => p.stem + p.branch === zhen) || !gui) bad.push("三殺");
    else fixes.push({ kind: "三殺", by: "贵人", hour: hourOnly(hasStar(row, "堆貴", "進貴", [d])) });
  }

  if (badRow("三刑")!.branches!.includes(d.branch)) {
    const heP = all.filter((p) => p !== d && heWith(p.branch, d.branch));
    if (gui) fixes.push({ kind: "三刑", by: "贵人", hour: hourOnly(hasStar(row, "堆貴", "進貴", [d])) });
    else if (lu) fixes.push({ kind: "三刑", by: "禄", hour: hourOnly(hasStar(row, "堆祿", "進祿", [d])) });
    else if (heP.length) fixes.push({ kind: "三刑", by: "合", hour: hourOnly(heP.some((p) => p !== h)) });
    else bad.push("三刑");
  }

  const ren = badRow("箭刃")!.branches!;
  const branches = all.map((p) => p.branch);
  if (ren.every((b) => branches.includes(b))) {
    const heP = all.filter((p) => !ren.includes(p.branch) && ren.some((r) => heWith(p.branch, r)));
    if (gui) fixes.push({ kind: "箭刃", by: "贵人", hour: hourOnly(hasStar(row, "堆貴", "進貴", [d])) });
    else if (heP.length) fixes.push({ kind: "箭刃", by: "合", hour: hourOnly(heP.some((p) => p !== h)) });
    else bad.push("箭刃");
  }

  const hui = badRow("回頭貢殺")?.group;
  if (hui && [...hui].every((x) => branches.includes(x))) bad.push("回頭貢殺");
  return { good, bad, fixes };
}

export const SELECTION_PURPOSES: Record<string, { label: string; yi: string[] }> = {
  安床: { label: "安床", yi: ["安床"] },
  移徙: { label: "搬家", yi: ["移徙", "入宅"] },
  开市: { label: "开市／开业", yi: ["开市"] },
  挂匾: { label: "上招牌", yi: ["挂匾"] },
};

export type DaySource = "book" | "sanhe" | "general";
/** One book 吉日課 line (D1 jike_days). */
export interface JikeEntry { hours: string; grade: string; note: string }
export interface BookInput {
  /** 流年 years whose book is loaded for this purpose */
  years: Set<number>;
  /** date (YYYY-MM-DD) → the book lines for this purpose and 坐 (or 全) */
  days: Map<string, JikeEntry[]>;
}
/**
 * 新婚安床 埋兒時 (2027 通書 p.117 footnote 「新婚安床日忌埋兒時」, owner 2026-12-26: optional 新婚安床 checkbox): the bride's
 * 年支 子午卯酉 → 忌丑時, 寅申巳亥 → 忌申時, 辰戌丑未 → 忌卯時.
 */
export function buryHourOf(brideYearBranch: string): string {
  return "子午卯酉".includes(brideYearBranch) ? "丑" : "寅申巳亥".includes(brideYearBranch) ? "申" : "卯";
}
/** Purposes whose book table is per 坐山 (開市 / 招牌 are one table). */
export const NEEDS_ZUO = new Set(["安床", "移徙"]);
// 三煞 side of a 三合 group (年 or 月 branch): 申子辰 → 南 …
const SHA_SIDE: Record<string, string> = { 申子辰: "南", 寅午戌: "北", 巳酉丑: "東", 亥卯未: "西" };
export const shaSide = (branch: string) => SHA_SIDE[sanHeOf(branch)!.group];
/** 24 山 → the 坐 side used by the book (四隅 卦 need the lean, given as e.g. 坤南 / 坤西). */
export const ZUO_OF: Record<string, string> = {
  壬: "北", 子: "北", 癸: "北", 丑: "北", 寅: "東", 甲: "東", 卯: "東", 乙: "東", 辰: "東", 巳: "南", 丙: "南", 午: "南",
  丁: "南", 未: "南", 申: "西", 庚: "西", 酉: "西", 辛: "西", 戌: "西", 亥: "北",
};

export interface SelectionDay {
  date: string;
  /** where the day came from (see the header) */
  source: DaySource;
  /** book 周堂 grade (制 清 傳 顯 曲) and notes as 「note:hours」 (節前:子 / 節後:申酉 / 明星:巳), book days only */
  grade?: string;
  bookNote?: string;
  /** the book's 吉時 before the 本命 check, book days only */
  bookHours?: string;
  /** the day's general 通書 宜 / 忌 (step ③ check) */
  yi: string[];
  ji: string[];
  weekday: number;
  lunar: string;
  jieQi: string;
  yearGz: string;
  monthGz: string;
  dayGz: string;
  jianChu: string;
  huangDao: boolean;
  /** the 通書 宜 words that matched the purpose */
  yiMatched: string[];
  people: PersonDay[];
  /** every person has at least one good 本命 item */
  allGood: boolean;
  /** hours that pass for everyone (book p.113 rules), 通書 黃道 ones only when there are any */
  goodHours: { zhi: string; range: string }[];
  /** true when no passing hour is 黃道, so goodHours lists the passing 黑道 hours */
  hoursNotHuangDao: boolean;
}

const JIAN_CHU = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];

/**
 * Days in [from, from + days) for the purpose, following the teacher's steps (header): the book's 吉日課 for the 坐
 * when that 流年 is loaded, else 三合太歲 days (坐 on the 三煞 side) or the general 通書 宜; then every person's 本命 over
 * the candidate hours. `zuo` is 北/東/南/西 (安床・移徙) or undefined (開市・招牌).
 */
export function selectDays(
  rows: BenMingRow[], purpose: string, from: Date, days: number, book: BookInput, zuo?: string, buryHour?: string,
): { found: SelectionDay[]; rejected: { date: string; source: DaySource; reasons: string[] }[] } {
  const p = SELECTION_PURPOSES[purpose];
  const found: SelectionDay[] = [];
  const rejected: { date: string; source: DaySource; reasons: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + i));
    const [y, m, dd] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
    const date = `${y}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    const solar = Solar.fromYmdHms(y, m, dd, 12, 0, 0);
    const L = solar.getLunar();
    const yi: string[] = L.getDayYi();
    const ji: string[] = L.getDayJi();
    const yiMatched = p.yi.filter((w) => yi.includes(w) && !ji.includes(w));
    const yearGz: string = L.getYearInGanZhiExact();
    const monthGz: string = L.getMonthInGanZhiExact();
    const dayGz: string = L.getDayInGanZhiExact();
    const liuNian = currentLiuNianYear(new Date(Date.UTC(y, m - 1, dd, 4)));

    let source: DaySource;
    let entries: JikeEntry[] = [];
    const onShaSide = !!zuo && NEEDS_ZUO.has(purpose) && shaSide(yearGz[1]) === zuo;
    if (book.years.has(liuNian) && !onShaSide) {
      source = "book";
      entries = book.days.get(date) ?? [];
      if (entries.length === 0) continue;
    } else if (onShaSide) {
      // 坐 on the year's 三煞 side: 三合太歲 days, general 宜 still needed, 煞方 months skipped (as the book does).
      // Applies whether or not that 流年's book is loaded (e.g. the weeks before 立春 belong to the previous 流年).
      source = "sanhe";
      if (!sanHeOf(yearGz[1])!.group.includes(dayGz[1]) || yiMatched.length === 0 || shaSide(monthGz[1]) === zuo) continue;
    } else {
      source = "general";
      if (yiMatched.length === 0) continue;
    }

    const [yP, mP, dP] = [pillarOf(yearGz), pillarOf(monthGz), pillarOf(dayGz)];
    const bookHours = [...new Set(entries.flatMap((e) => [...e.hours]))];
    // 吉時 (owner 2026-12-26): candidates are the book's hours only (the teacher's example keeps the listed hours that
    // are bad for nobody); 新婚安床 drops the bride's 埋兒時 (book p.117 note, see buryHourOf). 子時 = the day's own
    // 00:00-00:59 (owner: avoid the 23:00 day-change question), i.e. lunar-javascript's 早子 time.
    const times = L.getTimes().slice(0, 12)
      .filter((t) => source !== "book" || bookHours.includes(t.getZhi()))
      .filter((t) => t.getZhi() !== buryHour);
    // On a 節 day the month changes at the 節 time (the book's 節前 / 節後 hours match it), so each hour gets the month
    // pillar in force at the middle of that hour.
    const monthAt = (t: { getMinHm(): string }) => {
      const hh = Number(t.getMinHm().split(":")[0]);
      return pillarOf(Solar.fromYmdHms(y, m, dd, Math.min(hh + 1, 23), 0, 0).getLunar().getMonthInGanZhiExact());
    };
    const passing = times
      .map((t) => ({ t, verdicts: rows.map((r) => judge(r, yP, monthAt(t), dP, pillarOf(t.getGanZhi()))) }))
      .filter((x) => x.verdicts.every((v) => v.bad.length === 0));
    if (passing.length === 0) {
      const dayOnly = rows.map((r) => judge(r, yP, mP, dP));
      const reasons = dayOnly.flatMap((pd, idx) => pd.bad.map((b) => `${idx}:${b}`));
      rejected.push({ date, source, reasons: reasons.length ? reasons : rows.map((_, idx) => `${idx}:無時辰`) });
      continue;
    }
    // Fixes shown per person: those of the first passing hour (an hour-only fix means the listed hours matter).
    const people: PersonDay[] = passing[0].verdicts;
    // Book days: the book's hours that pass. Others: 黃道 hours among the passing ones when there are any.
    const huang = source === "book" ? passing : passing.filter((x) => x.t.getTianShenType() === "黄道");
    const hours = (huang.length ? huang : passing).map(({ t }) => ({ zhi: t.getZhi(), range: t.getZhi() === "子" ? "00:00-00:59" : `${t.getMinHm()}-${t.getMaxHm()}` }));
    found.push({
      date,
      source,
      ...(source === "book"
        ? { grade: entries.map((e) => e.grade).filter((g) => g !== "-").join("") || undefined, bookNote: entries.filter((e) => e.note).map((e) => `${e.note}:${e.hours}`).join("、") || undefined, bookHours: bookHours.join("") }
        : {}),
      yi,
      ji,
      weekday: solar.getWeek(),
      lunar: `${L.getMonthInChinese()}月${L.getDayInChinese()}`,
      jieQi: L.getJieQi() || "",
      yearGz,
      monthGz,
      dayGz,
      jianChu: JIAN_CHU[(BRANCHES.indexOf(dayGz[1]) - BRANCHES.indexOf(monthGz[1]) + 12) % 12],
      huangDao: L.getDayTianShenType() === "黄道",
      yiMatched,
      people,
      allGood: people.every((pd) => pd.good.length > 0),
      goodHours: hours,
      hoursNotHuangDao: source !== "book" && huang.length === 0,
    });
  }
  return { found, rejected };
}

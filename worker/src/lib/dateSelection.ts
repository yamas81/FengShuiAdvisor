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
// Our daily calendar's day types were decoded from the teacher's own calendars and are left as they are; this
// module applies the course table strictly (no 三刑 cancellation, 進馬 and 箭刃 included).
import { Solar } from "lunar-javascript";
import { BRANCHES, isChong, isLiuHe, isXing, sanHeOf } from "./branchRelations";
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

export interface PersonDay {
  good: GoodKind[];
  bad: BadKind[];
}

/** One person's verdict on a day. 回頭貢殺 is checked on the year/month/day branches (an hour can still complete it). */
export function personDay(row: BenMingRow, yearBranch: string, monthBranch: string, dayPillar: string): PersonDay {
  const [dg, dz] = [dayPillar[0], dayPillar[1]];
  const good = row.good.filter((g) => (g.branches ? g.branches.includes(dz) : g.stems!.includes(dg))).map((g) => g.kind);
  const bad = row.bad
    .filter((b) => (b.group ? [...b.group].every((x) => [yearBranch, monthBranch, dz].includes(x)) : b.branches!.includes(dz)))
    .map((b) => b.kind);
  return { good, bad };
}

export const SELECTION_PURPOSES: Record<string, { label: string; yi: string[] }> = {
  安床: { label: "安床", yi: ["安床"] },
  移徙: { label: "搬家", yi: ["移徙", "入宅"] },
  开市: { label: "开市／开业", yi: ["开市"] },
  挂匾: { label: "上招牌", yi: ["挂匾"] },
};

export interface SelectionDay {
  date: string;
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
  /** 通書 黃道 時辰 that clash nobody's 年支 and complete nobody's 回頭貢殺 */
  goodHours: { zhi: string; range: string }[];
}

const JIAN_CHU = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];

/** Days in [from, from + days) that the 通書 marks 宜 for the purpose and that are bad for nobody. */
export function selectDays(rows: BenMingRow[], purpose: string, from: Date, days: number): { found: SelectionDay[]; rejected: { date: string; reasons: string[] }[] } {
  const p = SELECTION_PURPOSES[purpose];
  const found: SelectionDay[] = [];
  const rejected: { date: string; reasons: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + i));
    const [y, m, dd] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
    const solar = Solar.fromYmdHms(y, m, dd, 12, 0, 0);
    const L = solar.getLunar();
    const yi: string[] = L.getDayYi();
    const ji: string[] = L.getDayJi();
    const yiMatched = p.yi.filter((w) => yi.includes(w) && !ji.includes(w));
    if (yiMatched.length === 0) continue;
    const yearGz: string = L.getYearInGanZhiExact();
    const monthGz: string = L.getMonthInGanZhiExact();
    const dayGz: string = L.getDayInGanZhiExact();
    const date = `${y}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    const people = rows.map((r) => personDay(r, yearGz[1], monthGz[1], dayGz));
    const reasons = people.flatMap((pd, idx) => pd.bad.map((b) => `${idx}:${b}`));
    if (reasons.length) {
      rejected.push({ date, reasons });
      continue;
    }
    const hours = L.getTimes()
      .slice(0, 12)
      .filter((t) => t.getTianShenType() === "黄道")
      .filter((t) =>
        rows.every((r) => {
          if (isChong(t.getZhi(), r.yearPillar[1])) return false;
          const hui = r.bad.find((b) => b.kind === "回頭貢殺")?.group;
          return !hui || ![...hui].every((x) => [yearGz[1], monthGz[1], dayGz[1], t.getZhi()].includes(x));
        })
      )
      .map((t) => ({ zhi: t.getZhi(), range: t.getZhi() === "子" ? "23:00-00:59" : `${t.getMinHm()}-${t.getMaxHm()}` }));
    found.push({
      date,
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
    });
  }
  return { found, rejected };
}

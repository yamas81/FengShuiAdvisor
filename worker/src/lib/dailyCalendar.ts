// 每日通勝 — personal daily calendar, modelled on the teacher's yearly calendar service
// (年度财富与风水战略大会: a PDF plus .ics files, one entry per day). Rules decoded 2026-12-09 from two
// sample calendars (樣本A 2026, new format: 365/365 day types; 樣本B 2025, older format: 340/365 — that
// version shows at most two tags and had 凶日/回头杀, which the new format dropped). See the handover.
//
// 本命 day type: everything compares the day 干支 with the person's 年柱, both ways round.
//   冲     day branch clashes the 年支 (天克地冲 when the day stem also controls the 年干)
//   三杀   the 歲煞 branch of the 年支's 三合 (申子辰→未, 寅午戌→丑, 巳酉丑→辰, 亥卯未→戌)
//   三刑   day branch 刑 the 年支 (incl. 自刑), cancelled when the month branch is in the 年支's 三合
//          (other than the 年支 itself) or 六合 with it, or the day stem's 天乙 is the 年支 — fitted on
//          one 自刑 chart only, so this exception is the weakest part.
//   旺财   day branch is the 年干's 祿/帝旺 or the 年支's 驛馬, or the 年支 is the day stem's 祿/帝旺
//   人缘   day branch is in 三合 or 六合 with the 年支
//   贵人   day branch is the 年干's 天乙, or the 年支 is the day stem's 天乙
//   健康   day branch is the 年干's 長生, or the 年支 is the day stem's 長生
// Negatives win; positives combine in the order 旺财・人缘・贵人・健康.
//
// Almanac fields (lunar-javascript, checked on 樣本A's 365 days): on a 節 day the teacher uses the month in
// force at 12:00 (Beijing time) for both the month 干支 and 建除 (365/365; lunar's getZhiXing gets 357); 貴 = 陽貴 except
// 庚 days, which the teacher puts at 東北. Not decoded yet, so not shown: the 吉/平/凶 hours and the teacher's own
// 適合/不適合 wording on ordinary days (we show the general 通書 宜忌).
//
// Day colours (owner 2026-12-16: 「当日五行颜色 加上 每个人自己的用神颜色」) are OUR OWN rule, shown labelled
// 本站推算, never as the teacher's. The teacher's 當旺五行 colour is the same for everyone (樣本A = 樣本B 2025)
// and always a triple E / the element that generates E / the element E controls (1096/1096 days), but E itself
// was not decoded (no model above 55%; the teacher's 小羅AI would not explain it). We take E = the element the
// day branch generates (so 次吉 = the day branch's own element): the best simple rule, 512/1096 overall
// (樣本A 2026 207/365, 樣本B 2025 230/365, 2024 only 75/366). The day's own element matches only 12-15%.
// Data and scripts: data/private/daily_calendar_colours/. The 用神 colours come from the route.
//
// 建除 / 黃道 / 吉時 (owner 2026-12-16: show 建除 in the calendar, search days by it, and find 良辰吉日): general
// 通書 almanac data from lunar-javascript, NOT the teacher's. 黃道/黑道 = the day's 值神 (青龍, 明堂, …). goodHours =
// the 通書 黃道 時辰, minus any hour whose branch clashes the person's 年支 (the one hour rule the teacher's calendars do
// show: that hour is always 凶). The teacher's own 吉/平/凶 hours differ (e.g. 2026-12-22 his 未 hour is 吉 but 黑道),
// so the portal labels these 通書黃道時辰, never the teacher's.
import { Solar } from "lunar-javascript";
import { BRANCHES, isChong, isLiuHe, isXing, sanHeOf } from "./branchRelations";
import { lifeStage, tenGod } from "./baziChart";
import { TIAN_YI_GUI_REN, YI_MA } from "./baziComprehensive";

const STEM_ELEMENT: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
const CONTROLS: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
const GENERATES: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const BRANCH_ELEMENT: Record<string, string> = { 子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水" };

/** Our own day-colour triple (see header): 大吉 = what the day branch generates, 次吉 = the day branch, 小吉 = what 大吉 controls. */
export function dayColours(dayPillar: string): { best: string; second: string; third: string } {
  const second = BRANCH_ELEMENT[dayPillar[1]];
  const best = GENERATES[second];
  return { best, second, third: CONTROLS[best] };
}
const SUI_SHA: Record<string, string> = { 申子辰: "未", 寅午戌: "丑", 巳酉丑: "辰", 亥卯未: "戌" };
const JIAN_CHU = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];
/** 冲/三杀/三刑 days: the teacher's fixed 適合 list. */
const BAD_DAY_SUITABLE = ["消费", "理发", "剪指甲", "验血", "丢杂物"];

export type DayNegative = "天克地冲" | "冲" | "三杀" | "三刑";
export type DayTag = "旺财" | "人缘" | "贵人" | "健康";

export interface DayType {
  negative: DayNegative | null;
  tags: DayTag[];
  /** e.g. 旺财贵人日, 冲日, 平日 */
  label: string;
}

const isLu = (stem: string, branch: string) => {
  const s = lifeStage(stem, branch);
  return s === "臨官" || s === "帝旺";
};

export function dayType(yearPillar: string, monthBranch: string, dayPillar: string): DayType {
  const [yg, yz] = [yearPillar[0], yearPillar[1]];
  const [dg, dz] = [dayPillar[0], dayPillar[1]];
  const group = sanHeOf(yz)!.group;
  let negative: DayNegative | null = null;
  if (isChong(dz, yz)) negative = CONTROLS[STEM_ELEMENT[dg]] === STEM_ELEMENT[yg] ? "天克地冲" : "冲";
  else if (dz === SUI_SHA[group]) negative = "三杀";
  else if (isXing(dz, yz)) {
    const dissolved = (group.includes(monthBranch) && monthBranch !== yz) || isLiuHe(monthBranch, yz) || TIAN_YI_GUI_REN[dg].includes(yz);
    if (!dissolved) negative = "三刑";
  }
  if (negative) return { negative, tags: [], label: negative + "日" };
  const tags: DayTag[] = [];
  if (isLu(yg, dz) || dz === YI_MA[yz] || isLu(dg, yz)) tags.push("旺财");
  if ((group.includes(dz) && dz !== yz) || isLiuHe(dz, yz)) tags.push("人缘");
  if (TIAN_YI_GUI_REN[yg].includes(dz) || TIAN_YI_GUI_REN[dg].includes(yz)) tags.push("贵人");
  if (lifeStage(yg, dz) === "長生" || lifeStage(dg, yz) === "長生") tags.push("健康");
  return { negative: null, tags, label: (tags.join("") || "平") + "日" };
}

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  weekday: number; // 0 = Sunday
  lunar: string; // e.g. 正月初二
  jieQi: string; // 節氣 starting that day, or ""
  yearGz: string;
  monthGz: string;
  dayGz: string;
  jianChu: string;
  xiu: string;
  /** 十神 of the day stem against the 日主 */
  shiShen: string;
  type: DayType;
  /** 適合 — the fixed list on 冲/三杀/三刑 days, otherwise the general 通書 宜 */
  suitable: string[];
  unsuitable: string[];
  directions: { xi: string; cai: string; gui: string };
  /** Our own day-colour elements (本站推算, not the teacher's) */
  colours: { best: string; second: string; third: string };
  /** 通書 值神 of the day and whether it is a 黃道 day */
  tianShen: string;
  huangDao: boolean;
  /** 通書 黃道 時辰, minus the hour that clashes the person's 年支 */
  goodHours: { zhi: string; range: string; tianShen: string }[];
}

function goodHours(L: ReturnType<ReturnType<typeof Solar.fromYmdHms>["getLunar"]>, yearBranch: string) {
  const times = L.getTimes().slice(0, 12); // 早子 … 亥; 子 is shown as the day's own 00:00-00:59 (owner 2026-12-26: avoid the 23:00 day-change question)
  return times
    .filter((t) => t.getTianShenType() === "黄道" && !isChong(t.getZhi(), yearBranch))
    .map((t) => ({ zhi: t.getZhi(), range: t.getZhi() === "子" ? "00:00-00:59" : `${t.getMinHm()}-${t.getMaxHm()}`, tianShen: t.getTianShen() }));
}

export function calendarDay(yearPillar: string, dayMaster: string, y: number, m: number, d: number): CalendarDay {
  const solar = Solar.fromYmdHms(y, m, d, 12, 0, 0);
  const L = solar.getLunar();
  const monthGz: string = L.getMonthInGanZhiExact(); // month at 12:00 (the teacher's cut-off, see header)
  const dayGz: string = L.getDayInGanZhiExact();
  const jianChu = JIAN_CHU[(BRANCHES.indexOf(dayGz[1]) - BRANCHES.indexOf(monthGz[1]) + 12) % 12];
  const type = dayType(yearPillar, monthGz[1], dayGz);
  const yi: string[] = L.getDayYi();
  const ji: string[] = L.getDayJi();
  return {
    date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    weekday: solar.getWeek(),
    lunar: `${L.getMonthInChinese()}月${L.getDayInChinese()}`,
    jieQi: L.getJieQi() || "",
    yearGz: L.getYearInGanZhiExact(),
    monthGz,
    dayGz,
    jianChu,
    xiu: L.getXiu(),
    shiShen: tenGod(dayMaster, dayGz[0]),
    type,
    suitable: type.negative ? BAD_DAY_SUITABLE : yi,
    unsuitable: ji,
    directions: {
      xi: L.getDayPositionXiDesc(),
      cai: L.getDayPositionCaiDesc(),
      gui: dayGz[0] === "庚" ? "东北" : L.getDayPositionYangGuiDesc(),
    },
    colours: dayColours(dayGz),
    tianShen: L.getDayTianShen(),
    huangDao: L.getDayTianShenType() === "黄道",
    goodHours: goodHours(L, yearPillar[1]),
  };
}

/** All days of a month (1-12), or of the whole year when month is omitted. */
export function calendarRange(yearPillar: string, dayMaster: string, year: number, month?: number): CalendarDay[] {
  const out: CalendarDay[] = [];
  for (let m = month ?? 1; m <= (month ?? 12); m++) {
    const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
    for (let d = 1; d <= days; d++) out.push(calendarDay(yearPillar, dayMaster, year, m, d));
  }
  return out;
}

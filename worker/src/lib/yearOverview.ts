// 流年總覽 (owner 2026-12-26: 「2027 年運 card… a home page on yearly prediction」). Everything here is computed from
// fixed rules, so it works for any year; the 2027 蔡炳圳 通書 首頁 (owner scan, data/private/tongshu_2027/) was used
// to check it:
//   納音 天河水, 年大利南北・不利西方, 九紫入中 / 五黃 坎 (北), 初伏 六月十七, 中伏 六月廿七, 入霉 五月初二, 出霉 六月十二,
//   春社 二月十三, 秋社 八月廿六, 一龍治水, 十牛耕地, 六日得辛 (lunar-javascript says 得金, the same thing), 運氣
//   「太陰濕土司天, 太陽寒水在泉, 委和之紀, 歲木不及」: all match. 末伏 (立秋後第一庚 = 8-09, 七月初八) — the scan
//   seems to read 七月初七; unconfirmed.
// Directions to avoid for 動土/敲打 follow the teacher (基础择日学): 太歲, 歲破, 年三煞 (劫/災/歲煞, the whole side),
// 五黃, 戊己都天 (by 五虎遁, a 土煞), and 力士/蠶室 (bad) vs 博士/奏書 (good); 「只要加兩個就不大好」. Good stars for
// 九運 in his order: 9, 1, 8, 6.
// 重太歲 by 年柱 is the 讲义 p.305 method (taiSui.ts): the 立春 chart's 年柱 and its two 反吟.
// The 地母經 verse is a classical text; only years whose verse has been transcribed are included.
import { Lunar, LunarUtil, LunarYear, Solar } from "lunar-javascript";
import { calculateAnnualFlyingStars } from "./annualFlyingStars";
import { liChunTaiSui } from "./taiSui";
import { sanHeOf } from "./branchRelations";

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const ANIMAL = "鼠牛虎兔龍蛇馬羊猴雞狗豬";
const BRANCH_DIR: Record<string, string> = {
  子: "北", 丑: "東北", 寅: "東北", 卯: "東", 辰: "東南", 巳: "東南", 午: "南", 未: "西南", 申: "西南", 酉: "西", 戌: "西北", 亥: "西北",
};
const PALACE_DIR: Record<string, string> = { 坎: "北", 艮: "東北", 震: "東", 巽: "東南", 離: "南", 坤: "西南", 兌: "西", 乾: "西北" };
// 24 山, clockwise from 壬; the mountain between two branches is the 干 or 卦 that sits there.
const MOUNTAINS = ["壬", "子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥"];
// 年三煞: the side opposite the 三合 group's 旺 (申子辰 煞南 …), with 劫煞 / 災煞 / 歲煞 in that order.
const SAN_SHA: Record<string, { dir: string; branches: [string, string, string] }> = {
  申子辰: { dir: "南", branches: ["巳", "午", "未"] },
  寅午戌: { dir: "北", branches: ["亥", "子", "丑"] },
  巳酉丑: { dir: "東", branches: ["寅", "卯", "辰"] },
  亥卯未: { dir: "西", branches: ["申", "酉", "戌"] },
};
const AXIS: Record<string, string> = { 南: "東西", 北: "東西", 東: "南北", 西: "南北" };
// 奏書 = the corner just before the 太歲's season, 力士 = the corner just after; 博士 / 蠶室 sit opposite them
// (teacher's 2024 example: 辰年 力士 巽, 蠶室 乾, 博士 坤, 奏書 艮).
const SEASON_CORNERS: Record<string, { zouShu: string; liShi: string }> = {
  寅卯辰: { zouShu: "艮", liShi: "巽" }, 巳午未: { zouShu: "巽", liShi: "坤" }, 申酉戌: { zouShu: "坤", liShi: "乾" }, 亥子丑: { zouShu: "乾", liShi: "艮" },
};
const OPP_CORNER: Record<string, string> = { 艮: "坤", 坤: "艮", 巽: "乾", 乾: "巽" };
const WU_HU: Record<string, string> = { 甲: "丙", 己: "丙", 乙: "戊", 庚: "戊", 丙: "庚", 辛: "庚", 丁: "壬", 壬: "壬", 戊: "甲", 癸: "甲" };
// 五運六氣: 中運 by 年干 (陽干 太過, 陰干 不及), 司天 by 年支, 在泉 its partner.
const YUN_EL: Record<string, string> = { 甲: "土", 己: "土", 乙: "金", 庚: "金", 丙: "水", 辛: "水", 丁: "木", 壬: "木", 戊: "火", 癸: "火" };
const JI_NAME: Record<string, [string, string]> = { 木: ["發生", "委和"], 火: ["赫曦", "伏明"], 土: ["敦阜", "卑監"], 金: ["堅成", "從革"], 水: ["流衍", "涸流"] };
const KE_ME: Record<string, string> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };
const SI_TIAN: Record<string, string> = {
  子: "少陰君火", 午: "少陰君火", 丑: "太陰濕土", 未: "太陰濕土", 寅: "少陽相火", 申: "少陽相火",
  卯: "陽明燥金", 酉: "陽明燥金", 辰: "太陽寒水", 戌: "太陽寒水", 巳: "厥陰風木", 亥: "厥陰風木",
};
const ZAI_QUAN: Record<string, string> = {
  少陰君火: "陽明燥金", 陽明燥金: "少陰君火", 太陰濕土: "太陽寒水", 太陽寒水: "太陰濕土", 少陽相火: "厥陰風木", 厥陰風木: "少陽相火",
};
// 黃帝地母經 (classical), as printed on the 通書 首頁 of that year.
const DI_MU_JING: Record<string, { poem: string[]; bu: string[] }> = {
  丁未: {
    poem: ["太歲丁未年，枯焦在秋後。", "早禾穩穩收，晚禾豐吳越。", "宜下黃龍苗，不益空心草。", "桑葉前後貴，天蟲見少絲。", "春夏雨水調，秋來憂失稻。", "是物稼穡高，絲絹何處討。", "民庶也須憂。"],
    bu: ["若遇逢羊歲，高低中半收，瘴烟防六畜。"],
  },
};
// 歲德: a 陽干 year's own stem, a 陰干 year's 五合 partner; 歲德合 = the partner of 歲德 (2027 通書: 丁未 歲德壬 歲合丁).
const STEM_HE: Record<string, string> = { 甲: "己", 己: "甲", 乙: "庚", 庚: "乙", 丙: "辛", 辛: "丙", 丁: "壬", 壬: "丁", 戊: "癸", 癸: "戊" };
const STEM_MOUNTAIN_DIR: Record<string, string> = { 甲: "東", 乙: "東", 丙: "南", 丁: "南", 庚: "西", 辛: "西", 壬: "北", 癸: "北", 戊: "中", 己: "中" };
// 太歲 (歲君) names: only years transcribed from the 通書 首頁.
const TAI_SUI_NAME: Record<string, string> = { 丁未: "繆丙" };
const STAR_RANK = [9, 1, 8, 6]; // 九運, teacher's order

// 春牛芒神 (the 通書 「春牛芒神服色」, owner 2026-12-26: part of 「运色」). Classical 春牛經 rules; every computed item
// reproduces the 2027 通書 (丁未, 立春 甲寅日 己巳時, 元旦 2-06): 牛頭紅 身黃 腹黑 角耳尾青 脛青 蹄黑, 尾右繳, 口合,
// 麻繩, 縣門右扇; 芒神 童子, 白衣紅腰帶, 左髻耳前右髻耳後, 行纏鞋袴俱全, 與牛並立於右, 麻結. Rules checked on 2027
// only. 罨耳 (by the 立春 hour) is not decoded: shown only for years transcribed from the book.
const EL_COLOUR: Record<string, string> = { 木: "青", 火: "紅", 土: "黃", 金: "白", 水: "黑" };
const S_EL: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
const B_EL: Record<string, string> = { 子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水" };
const GENERATES: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONTROLLED_BY: Record<string, string> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };
const naYinEl = (gz: string) => LunarUtil.NAYIN[gz].slice(-1);
const byBranchGroup = (b: string, four: string, kings: string, rest: string) => ("寅申巳亥".includes(b) ? four : "子午卯酉".includes(b) ? kings : rest);
const AN_ER_BOOK: Record<number, string> = { 2027: "罨耳用右手提" };

function chunNiu(year: number, yearGz: string, dayGz: string, liChunYmd: string, newYearYmd: string) {
  const yang = STEMS.indexOf(yearGz[0]) % 2 === 0;
  const [dg, dz] = [dayGz[0], dayGz[1]];
  const dayNy = naYinEl(dayGz);
  const days = Math.round((Date.parse(liChunYmd) - Date.parse(newYearYmd)) / 86400000);
  const side = yang ? "左" : "右";
  const place = Math.abs(days) <= 5 ? `與牛並立於牛${side}邊` : days < 0 ? `立於牛前（早忙），在牛${side}` : `立於牛後（晚閒），在牛${side}`;
  const ji = { 金: "平梳兩髻在耳前", 木: "平梳兩髻在耳後", 水: "左髻在耳前，右髻在耳後", 火: "右髻在耳前，左髻在耳後", 土: "兩髻在頂上" }[dayNy];
  const shoes = { 金: "行纏鞋袴俱全，左行纏懸於腰", 木: "行纏鞋袴俱全，右行纏懸於腰", 水: "行纏鞋袴俱全", 火: "行纏鞋袴俱無", 土: "著袴，無行纏鞋子" }[dayNy];
  return {
    liChunDay: dayGz,
    niu: {
      size: "身高四尺（四時），身長八尺（八節），尾長一尺二寸（十二月）",
      head: EL_COLOUR[S_EL[yearGz[0]]],
      body: EL_COLOUR[B_EL[yearGz[1]]],
      belly: EL_COLOUR[naYinEl(yearGz)],
      hornEarTail: EL_COLOUR[S_EL[dg]],
      shin: EL_COLOUR[B_EL[dz]],
      hoof: EL_COLOUR[dayNy],
      tail: yang ? "牛尾左繳" : "牛尾右繳",
      mouth: yang ? "牛口開" : "牛口合",
      rope: `籠頭拘繩用${byBranchGroup(dz, "麻", "苧", "絲")}繩，拘子用桑柘木`,
      board: yang ? "踏板用縣門左扇" : "踏板用縣門右扇",
    },
    mangShen: {
      size: "身高三尺六寸五分（三百六十五日）",
      age: byBranchGroup(yearGz[1], "老人像", "壯年像", "童子像"),
      clothes: `${EL_COLOUR[CONTROLLED_BY[B_EL[dz]]]}衣${EL_COLOUR[GENERATES[B_EL[dz]]]}腰帶`,
      hair: ji,
      anEr: AN_ER_BOOK[year] ?? null,
      shoes,
      place,
      whip: `鞭仗用柳枝，長二尺四寸（二十四節氣），用${byBranchGroup(dz, "麻", "苧", "絲")}結，五色醮染`,
    },
  };
}

export interface YearDate {
  name: string;
  date: string;
  lunar: string;
  ganzhi: string;
}

function nthDayAfter(start: { getYear(): number; getMonth(): number; getDay(): number }, test: (gz: string) => boolean, n: number) {
  let c = 0;
  for (let i = 0; i < 200; i++) {
    const t = new Date(Date.UTC(start.getYear(), start.getMonth() - 1, start.getDay() + i));
    const day = Solar.fromYmd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    const L = day.getLunar();
    if (test(L.getDayInGanZhiExact()) && ++c === n) {
      const ymd = `${day.getYear()}-${String(day.getMonth()).padStart(2, "0")}-${String(day.getDay()).padStart(2, "0")}`;
      return { date: ymd, lunar: `${L.getMonthInChinese()}月${L.getDayInChinese()}`, ganzhi: L.getDayInGanZhiExact() };
    }
  }
  throw new Error("day not found");
}

export function yearOverview(year: number) {
  const mid = Solar.fromYmdHms(year, 6, 15, 12, 0, 0).getLunar();
  const yearGz = mid.getEightChar().getYear();
  const [yg, yz] = [yearGz[0], yearGz[1]];
  const jq = mid.getJieQiTable();
  const group = sanHeOf(yz)!.group;
  const sha = SAN_SHA[group];
  const suiPo = BRANCHES[(BRANCHES.indexOf(yz) + 6) % 12];

  // 戊己都天: the branches that carry 戊 and 己 when the year's 五虎遁 runs from 寅, plus the mountain between them.
  const stemAt = (b: string) => STEMS[(STEMS.indexOf(WU_HU[yg]) + ((BRANCHES.indexOf(b) - 2 + 12) % 12)) % 10];
  const wu = [...BRANCHES].find((b) => stemAt(b) === "戊")!;
  const ji = [...BRANCHES].find((b) => stemAt(b) === "己")!;
  const jia = MOUNTAINS[(MOUNTAINS.indexOf(wu) + 1) % 24];

  const season = Object.keys(SEASON_CORNERS).find((k) => k.includes(yz))!;
  const corners = SEASON_CORNERS[season];

  const fs = calculateAnnualFlyingStars(year);
  const where = (n: number) => (fs.center === n ? "中宮" : Object.entries(fs.palaces).find(([, s]) => s.number === n)![0]);
  const goodStars = STAR_RANK.map((n) => ({ number: n, palace: where(n), dir: PALACE_DIR[where(n)] ?? "中宮" }));

  const yunEl = YUN_EL[yg];
  const excess = STEMS.indexOf(yg) % 2 === 0;
  const siTian = SI_TIAN[yz];

  const tai = liChunTaiSui(year);
  // 重太歲 by birth 年柱: the 60-year cycle years (1924-2043) whose 年柱 is in the 重 group.
  const yearPillarOf = (y: number) => Solar.fromYmdHms(y, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
  const zhong = tai.重.map((gz) => {
    const years: number[] = [];
    for (let y = 1924; y <= year; y++) if (yearPillarOf(y) === gz) years.push(y);
    return { ganzhi: gz, years };
  });

  const dates: YearDate[] = [
    { name: "初伏", ...nthDayAfter(jq["夏至"], (g) => g[0] === "庚", 3) },
    { name: "中伏", ...nthDayAfter(jq["夏至"], (g) => g[0] === "庚", 4) },
    { name: "末伏", ...nthDayAfter(jq["立秋"], (g) => g[0] === "庚", 1) },
    { name: "入霉", ...nthDayAfter(jq["芒种"], (g) => g[0] === "丙", 1) },
    { name: "出霉", ...nthDayAfter(jq["小暑"], (g) => g[1] === "未", 1) },
    { name: "春社", ...nthDayAfter(jq["立春"], (g) => g[0] === "戊", 5) },
    { name: "秋社", ...nthDayAfter(jq["立秋"], (g) => g[0] === "戊", 5) },
  ];
  dates.sort((x, y) => x.date.localeCompare(y.date));
  const ly = LunarYear.fromYear(year);
  const lc = jq["立春"];
  const lcYmd = `${lc.getYear()}-${String(lc.getMonth()).padStart(2, "0")}-${String(lc.getDay()).padStart(2, "0")}`;
  const ny = Lunar.fromYmd(year, 1, 1).getSolar();
  const nyYmd = `${ny.getYear()}-${String(ny.getMonth()).padStart(2, "0")}-${String(ny.getDay()).padStart(2, "0")}`;

  return {
    year,
    yearGz,
    animal: ANIMAL[BRANCHES.indexOf(yz)],
    naYin: LunarUtil.NAYIN[yearGz],
    liChun: tai.liChun.slice(0, 16),
    liChunChart: tai.chart,
    flyingStars: fs,
    goodStars,
    taiSui: { branch: yz, dir: BRANCH_DIR[yz] },
    suiPo: { branch: suiPo, dir: BRANCH_DIR[suiPo] },
    sanSha: { dir: sha.dir, jie: sha.branches[0], zai: sha.branches[1], sui: sha.branches[2] },
    wuJiDuTian: { wu, jia, ji, dir: [...new Set([BRANCH_DIR[wu], BRANCH_DIR[ji]])].join("、") },
    wuHuang: { palace: where(5), dir: PALACE_DIR[where(5)] ?? "中宮" },
    erHei: { palace: where(2), dir: PALACE_DIR[where(2)] ?? "中宮" },
    liShi: { palace: corners.liShi, dir: PALACE_DIR[corners.liShi] },
    canShi: { palace: OPP_CORNER[corners.liShi], dir: PALACE_DIR[OPP_CORNER[corners.liShi]] },
    boShi: { palace: OPP_CORNER[corners.zouShu], dir: PALACE_DIR[OPP_CORNER[corners.zouShu]] },
    zouShu: { palace: corners.zouShu, dir: PALACE_DIR[corners.zouShu] },
    daLi: AXIS[sha.dir],
    buLi: sha.dir,
    yunQi: {
      element: yunEl,
      excess,
      ji: `${JI_NAME[yunEl][excess ? 0 : 1]}之紀`,
      // 太過: the year's own 氣 is too strong; 不及: the 氣 that 克 it takes over (丁: 歲木不及, 燥金盛行).
      strong: excess ? yunEl : KE_ME[yunEl],
      siTian,
      zaiQuan: ZAI_QUAN[siTian],
    },
    zhongTaiSui: zhong,
    dates,
    almanac: [ly.getZhiShui(), ly.getGengTian(), ly.getDeJin()],
    diMuJing: DI_MU_JING[yearGz] ?? null,
    taiSuiName: TAI_SUI_NAME[yearGz] ?? null,
    suiDe: (() => {
      const de = STEMS.indexOf(yg) % 2 === 0 ? yg : STEM_HE[yg];
      return { de, deDir: STEM_MOUNTAIN_DIR[de], he: STEM_HE[de], heDir: STEM_MOUNTAIN_DIR[STEM_HE[de]] };
    })(),
    chunNiu: chunNiu(year, yearGz, tai.chart.day, lcYmd, nyYmd),
  };
}
export type YearOverview = ReturnType<typeof yearOverview>;

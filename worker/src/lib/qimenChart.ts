// 奇門遁甲排盤 (時盤, 轉盤) — owner request 2027-01-01.
//
// Rules: 高级奇門策略2023 講義 pp.346-372 「奇門排盤8大步驟」 (two fully worked examples, both reproduced by the
// self-test below): 1 定時 四柱 · 2 定局 陽/陰遁 and 局數 · 3 排地盤 · 4 值符星, 值使門, 九星 · 5 天盤干, 八神 ·
// 6 八門 · 7 驛馬 · 8 空亡.
//   定局: 置閏法 — the teacher says so in 奇門遁甲預測班 符号 Day 1 (ts 00:30) 「我们用的系统叫置闰法」.
//     A 元 is 5 days from its 符頭 (the 甲/己 day on or before the date): 符頭 branch 子午卯酉 = 上元,
//     寅申巳亥 = 中元, 辰戌丑未 = 下元. Each 15-day 上元 block takes the next 節氣 in turn. The 冬至/夏至 上元 is the
//     上元 符頭 from 9 days before to 5 days after the 冬至/夏至 instant (超神 up to 9 days); when the 符頭 would be
//     more than 9 days early, 芒種/大雪 is repeated (置閏). 局數 per 節氣 (上/中/下) is the 置閏 table on p.347
//     (garbled in OCR, standard values; checked on the book's two examples and the teacher's 陰八局 chart).
//   地盤: 戊 at the 局 palace, then 己庚辛壬癸丁丙乙 — 陽遁 forward (1→2→…→9), 陰遁 backward (p.350).
//   值符/值使: the original star and door of the palace holding the 旬首's 遁干 (甲子戊 甲戌己 甲申庚 甲午辛 甲辰壬
//     甲寅癸); 中5 follows 坤2 (p.352).
//   九星 + 天盤干: 值符星 moves to the palace of the hour stem on the 地盤 (甲 hour → its 遁干); every star keeps its
//     original 地盤干 as 天盤干 and the ring turns clockwise (p.353-355). 天禽 travels with 天芮.
//   八神: 值符 at the same palace; 陽遁 符蛇陰合勾雀地天, 陰遁 符天地武虎合陰蛇, both clockwise (pp.355, 368).
//   八門: from 值使's original palace count 洛書 numbers (5 included) from the 旬首 to the hour: 陽遁 forward,
//     陰遁 backward; landing on 5 → 坤2; the other doors follow clockwise (pp.357, 370).
//   驛馬: 時盤 by the HOUR branch (預測班 奇門預測2022 p.207 「以時支計算」; the teacher's software agrees on 4 時盤,
//     2027-01-01). p.358 keys it by the day: that is the 命盤 (the teacher's 命盤 use the day). 空亡: the hour's 旬空 (p.204).
//   擊刑 (六儀擊刑) and 入墓 are marked on the 天盤干 (teacher's chart marks both in 巽 for 天盤 壬).
// Clockwise ring (south at the top): 坎1 艮8 震3 巽4 離9 坤2 兌7 乾6.
import { Solar } from "lunar-javascript";

const GAN = "甲乙丙丁戊己庚辛壬癸";
const ZHI = "子丑寅卯辰巳午未申酉戌亥";
const RING = [1, 8, 3, 4, 9, 2, 7, 6];
export const PALACE_NAME: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 5: "中", 6: "乾", 7: "兌", 8: "艮", 9: "離" };
export const PALACE_DIR: Record<number, string> = { 1: "北", 2: "西南", 3: "東", 4: "東南", 5: "中", 6: "西北", 7: "西", 8: "東北", 9: "南" };
export const PALACE_BRANCHES: Record<number, string> = { 1: "子", 2: "未申", 3: "卯", 4: "辰巳", 5: "", 6: "戌亥", 7: "酉", 8: "丑寅", 9: "午" };
const STAR_HOME: Record<number, string> = { 1: "天蓬", 8: "天任", 3: "天沖", 4: "天輔", 9: "天英", 2: "天芮", 7: "天柱", 6: "天心", 5: "天禽" };
const DOOR_HOME: Record<number, string> = { 1: "休", 8: "生", 3: "傷", 4: "杜", 9: "景", 2: "死", 7: "驚", 6: "開" };
const GODS_YANG = ["值符", "騰蛇", "太陰", "六合", "勾陳", "朱雀", "九地", "九天"];
const GODS_YIN = ["值符", "九天", "九地", "玄武", "白虎", "六合", "太陰", "騰蛇"];
const YI_ORDER = "戊己庚辛壬癸丁丙乙";
const XUN_YI: Record<string, string> = { 子: "戊", 戌: "己", 申: "庚", 午: "辛", 辰: "壬", 寅: "癸" }; // 旬首 branch → 遁干

// 24 節氣 from 冬至, with 局數 (上, 中, 下). 陽遁 冬至→芒種, 陰遁 夏至→大雪.
const JIEQI = ["冬至", "小寒", "大寒", "立春", "雨水", "驚蟄", "春分", "清明", "穀雨", "立夏", "小滿", "芒種",
  "夏至", "小暑", "大暑", "立秋", "處暑", "白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪"];
const JU: number[][] = [[1, 7, 4], [2, 8, 5], [3, 9, 6], [8, 5, 2], [9, 6, 3], [1, 7, 4], [3, 9, 6], [4, 1, 7], [5, 2, 8],
  [4, 1, 7], [5, 2, 8], [6, 3, 9], [9, 3, 6], [8, 2, 5], [7, 1, 4], [2, 5, 8], [1, 4, 7], [9, 3, 6], [7, 1, 4], [6, 9, 3],
  [5, 8, 2], [6, 9, 3], [5, 8, 2], [4, 7, 1]];
// lunar-javascript's (simplified) 節氣 names for 冬至 / 夏至
const LJ_DONGZHI = "冬至", LJ_XIAZHI = "夏至";

const DAY_MS = 86400000;
const gzIndex = (gz: string) => { for (let i = 0; i < 60; i++) if (GAN[i % 10] + ZHI[i % 12] === gz) return i; return -1; };
const gzAt = (i: number) => GAN[((i % 60) + 60) % 60 % 10] + ZHI[((i % 60) + 60) % 60 % 12];
const dayNum = (y: number, m: number, d: number) => Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
// Day pillar of a civil day number, from the anchor 2000-01-07 = 甲子 (checked against lunar-javascript in the self-test).
const ANCHOR = dayNum(2000, 1, 7);
const dayGz = (dn: number) => gzAt(dn - ANCHOR);

function solsticeDay(year: number, name: string): { dn: number; t: number } {
  // Look the 節氣 up in a lunar year's table; keep the instance that falls in `year`.
  // A lunar year's table holds the previous 冬至 as 「冬至」 and the one at its end as 「DONG_ZHI」.
  const keys = name === LJ_DONGZHI ? [name, "DONG_ZHI"] : [name, "XIA_ZHI"];
  for (const probe of [Solar.fromYmd(year, 6, 1), Solar.fromYmd(year, 12, 1), Solar.fromYmd(year + 1, 1, 15)])
  for (const key of keys) {
    const s = probe.getLunar().getJieQiTable()[key];
    if (s && s.getYear() === year) {
      return { dn: dayNum(s.getYear(), s.getMonth(), s.getDay()), t: Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute()) };
    }
  }
  throw new Error(`jieqi ${name} ${year} not found`);
}

/** 上元 符頭 day (子午卯酉 甲/己 day) chosen for a 冬至/夏至 under 置閏: from 9 days before to 5 days after. */
function anchorFutou(sol: { dn: number }): number {
  for (let dn = sol.dn - 9; dn <= sol.dn + 5; dn++) {
    const gz = dayGz(dn);
    if ((gz[0] === "甲" || gz[0] === "己") && "子午卯酉".includes(gz[1])) return dn;
  }
  throw new Error("no 符頭 in window");
}

export interface JuResult { yinYang: "陽遁" | "陰遁"; ju: number; jieqi: string; yuan: "上元" | "中元" | "下元"; futou: string; runJie: boolean }

/** 定局 (置閏法) for a civil date. */
export function qimenJu(y: number, m: number, d: number): JuResult {
  const dn = dayNum(y, m, d);
  // 符頭 = the 甲/己 day on or before this day
  let f = dn; while (!"甲己".includes(dayGz(f)[0])) f--;
  const fb = dayGz(f)[1];
  const yuanIdx = "子午卯酉".includes(fb) ? 0 : "寅申巳亥".includes(fb) ? 1 : 2;
  const shang = f - yuanIdx * 5; // 上元 符頭 of this block
  // latest 冬至/夏至 anchor on or before this block
  const anchors: { dn: number; idx: number }[] = [];
  for (const yy of [y - 1, y, y + 1]) {
    anchors.push({ dn: anchorFutou(solsticeDay(yy, LJ_XIAZHI)), idx: 12 });
    anchors.push({ dn: anchorFutou(solsticeDay(yy, LJ_DONGZHI)), idx: 0 });
  }
  const a = anchors.filter((x) => x.dn <= shang).sort((p, q) => q.dn - p.dn)[0];
  let k = Math.round((shang - a.dn) / 15);
  let runJie = false;
  if (k > 11) { k = 11; runJie = true; } // 置閏: repeat 芒種 / 大雪
  const jq = (a.idx + k) % 24;
  return {
    yinYang: jq < 12 ? "陽遁" : "陰遁", ju: JU[jq][yuanIdx], jieqi: JIEQI[jq],
    yuan: (["上元", "中元", "下元"] as const)[yuanIdx], futou: dayGz(f), runJie,
  };
}

export interface QimenPalace {
  n: number; name: string; dir: string; branches: string;
  earth: string;       // 地盤干
  heaven: string;      // 天盤干 ('' in 中5)
  heaven2?: string;    // 天禽's 天盤干 when it sits here with 天芮
  star: string;        // 九星 ('' in 中5)
  door: string;        // 八門 ('' in 中5)
  god: string;         // 八神 ('' in 中5)
  marks: string[];     // 擊刑 / 入墓 / 空亡 / 馬 / 門迫
  geju: string[];      // palace 格局 (palaceGeju below)
}
export interface QimenChart {
  mode: QimenMode;
  pillars: { year: string; month: string; day: string; hour: string };
  dunGan: { year?: string; month?: string; day?: string; hour?: string }; // 遁干 of any 甲 pillar
  ju: JuResult;
  xunShou: string; fuShouGan: string; zhiFuStar: string; zhiShiDoor: string;
  zhiFuPalace: number; zhiShiPalace: number;
  kongWang: string; maXing: string; maPalace: number;
  palaces: QimenPalace[];
  fuYin: { star: boolean; door: boolean; stem: boolean };
  fanYin: { star: boolean; door: boolean };
  geju: string[];      // the teacher's 格局 line (see GEJU below)
  /** 命盤 only (the 時盤 of the birth moment, opts.ming) */
  ming?: { palace: number; ages: Record<number, string> };
}
// 格局 line (owner 2027-01-01, named as the teacher's software prints them): 五不遇時 (時干 克 日干, same polarity;
// 高级奇門策略 p.185), 時干入墓 (the lead pillar sits on its own 墓: 丙戌 丁丑 戊戌 己丑 壬辰 癸未; teacher's charts),
// 玉女守門 (值使門 over 地盤丁, p.197; the teacher prints 「玉女時」), 天干/九星/八門 伏吟 and 反吟 (預測 pp.209-214).
// Palace mark 門迫: the door's 五行 克 the palace's (p.145).
export const PALACE_EL: Record<number, string> = { 1: "水", 2: "土", 3: "木", 4: "木", 5: "土", 6: "金", 7: "金", 8: "土", 9: "火" };
export const DOOR_EL: Record<string, string> = { 休: "水", 生: "土", 傷: "木", 杜: "木", 景: "火", 死: "土", 驚: "金", 開: "金" };
export const STEM_EL: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
export const KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
const GEN: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
export { GEN };
const QI = new Set(["乙", "丙", "丁"]);
const JI_DOOR = new Set(["開", "休", "生"]);
const DJG = new Set(["丁", "己", "癸"]);
// Palace 格局 from 高级奇門策略 (owner 2027-01-01 「把所有奇门格局也标记出来」): 三大吉格 pp.194-197 (青龍回首 戊/符首+丙,
// 飛鳥跌穴 丙+戊, 玉女守門 值使門+地丁), 九遁 pp.198-208, 三詐 p.209, 五假 p.211, 權怡/相佐, 三奇得使, 奇遊祿位 p.212,
// 三奇升殿 p.213 (乙3 丙9 丁7), 凶格 pp.216-225 (乙辛/辛乙, 丁癸/癸丁, 庚丙/丙庚, 三奇入墓, 三奇受制, 庚格, 日格, 天網四張),
// 宮迫/門迫 p.145 (預測). Names as the handout writes them. Stem pairs read 天盤 + 地盤.
function palaceGeju(n: number, h: string, e: string, door: string, god: string, ctx: { xunYi: string; dayGan: string; zhiShi: number }): string[] {
  const g: string[] = [];
  if (n === 5) return g;
  const pair = h + e;
  const PAIRS: Record<string, string> = { 乙辛: "青龍逃走", 辛乙: "白虎猖狂", 丁癸: "朱雀投江", 癸丁: "騰蛇夭矯", 庚丙: "太白入熒", 丙庚: "熒入太白",
    丙戊: "飛鳥跌穴", 庚庚: "戰格", 庚癸: "大格", 庚壬: "小格", 庚己: "刑格", 癸癸: "天網四張" };
  if (PAIRS[pair]) g.push(PAIRS[pair]);
  if (h === "戊" && e === "丙") g.push("青龍回首");
  if (h === "庚" && QI.has(e) && !PAIRS[pair]) g.push("奇格");
  if (h === "庚" && e === ctx.dayGan && !PAIRS[pair]) g.push("伏干格");
  if (h === ctx.xunYi && e === "庚") g.push("飛宮格");
  if (h === "庚" && e === ctx.xunYi) g.push("伏宮格");
  if (QI.has(h) && e === ctx.xunYi) g.push("權怡");
  if (h === ctx.xunYi && QI.has(e)) g.push("相佐");
  if (n === ctx.zhiShi && e === "丁") g.push("玉女守門");
  if (n === ctx.zhiShi && (h === "乙" && (e === "己" || e === "辛")) || (n === ctx.zhiShi && h === "丙" && (e === "戊" || e === "庚")) || (n === ctx.zhiShi && h === "丁" && (e === "壬" || e === "癸"))) g.push(`${h}奇得使`);
  if ({ 乙: 3, 丙: 4, 丁: 9 }[h] === n) g.push("奇遊祿位");
  if ({ 乙: 3, 丙: 9, 丁: 7 }[h] === n) g.push(`${h}奇升殿`);
  if ((h === "乙" && (n === 6 || n === 2)) || (h === "丙" && n === 6) || (h === "丁" && n === 8)) g.push(`${h}奇入墓`);
  if (((h === "丙" || h === "丁") && (e === "壬" || e === "癸") && n === 1) || (h === "乙" && (e === "庚" || e === "辛") && n === 6)) g.push(`${h}奇受制`);
  // 奇旺相 (teacher's software label, not in the handout; decoded 2027-01-01 from 6 teacher 時盤: a 天盤 三奇 in a palace
  // of its own element (旺) or of the element that generates it (相))
  if (QI.has(h) && (PALACE_EL[n] === STEM_EL[h] || GEN[PALACE_EL[n]] === STEM_EL[h])) g.push(`${h}奇旺相`);
  // 九遁
  if (h === "丙" && ((door === "生" && (e === "丁" || e === "戊")) || door === "開")) g.push("天遁");
  if (h === "乙" && door === "開" && e === "己") g.push("地遁");
  if (h === "丁" && door === "休" && (god === "太陰" || e === "丙")) g.push("人遁");
  if (h === "丙" && door === "生" && god === "九天") g.push("神遁");
  if (h === "丁" && (door === "杜" || door === "生") && god === "九地") g.push("鬼遁");
  if (h === "乙" && JI_DOOR.has(door) && n === 4) g.push("風遁");
  if (h === "乙" && JI_DOOR.has(door) && e === "辛") g.push("雲遁");
  if (h === "乙" && JI_DOOR.has(door) && n === 1) g.push("龍遁");
  if (h === "乙" && door === "休" && (e === "辛" || n === 8)) g.push("虎遁");
  // 三詐 / 五假
  if (QI.has(h) && JI_DOOR.has(door)) { const z = { 太陰: "真詐", 六合: "休詐", 九地: "重詐" }[god]; if (z) g.push(z); }
  if (door === "景" && QI.has(h) && god === "九天") g.push("天假");
  if (door === "杜" && DJG.has(h) && ["九地", "太陰", "六合"].includes(god)) g.push("地假");
  if (door === "驚" && h === "壬" && god === "九天") g.push("人假");
  if (door === "驚" && DJG.has(h) && ["九地", "六合"].includes(god)) g.push("神假");
  if (door === "死" && DJG.has(h) && god === "九地") g.push("鬼假");
  // 門宮
  if (KE[DOOR_EL[door]] === PALACE_EL[n]) g.push("門迫");
  if (KE[PALACE_EL[n]] === DOOR_EL[door]) g.push("宮迫");
  return g;
}
const RU_MU = new Set(["丙戌", "丁丑", "戊戌", "己丑", "壬辰", "癸未"]);
const WU_BU_YU = (day: string, hour: string) =>
  KE[STEM_EL[hour]] === STEM_EL[day] && "甲乙丙丁戊己庚辛壬癸".indexOf(hour) % 2 === "甲乙丙丁戊己庚辛壬癸".indexOf(day) % 2;

const XING_PALACE: Record<string, number> = { 戊: 3, 己: 2, 庚: 8, 辛: 9, 壬: 4, 癸: 4 };     // 六儀擊刑
const MU_PALACE: Record<string, number> = { 乙: 6, 丙: 6, 戊: 6, 丁: 8, 己: 8, 庚: 8, 辛: 4, 壬: 4, 癸: 2 }; // 十干入墓
const MA: Record<string, string> = { 申: "寅", 子: "寅", 辰: "寅", 寅: "申", 午: "申", 戌: "申", 巳: "亥", 酉: "亥", 丑: "亥", 亥: "巳", 卯: "巳", 未: "巳" };
const gzYearOf = (yearGz: string, dt: Date) => {
  for (const y of [dt.getFullYear(), dt.getFullYear() - 1]) if (gzAt(((y - 1984) % 60 + 60) % 60) === yearGz) return y;
  return dt.getFullYear();
};
const branchPalace = (b: string) => Number(Object.entries(PALACE_BRANCHES).find(([, v]) => v.includes(b))![0]);
const xunOf = (gz: string) => gzAt(gzIndex(gz) - (gzIndex(gz) % 10));
const kongOf = (gz: string) => { const x = gzIndex(xunOf(gz)); return ZHI[(x + 10) % 12] + ZHI[(x + 11) % 12]; };
const nine = (n: number) => ((n - 1) % 9 + 9) % 9 + 1;
const ringShift = (from: number, to: number) => (RING.indexOf(to) - RING.indexOf(from) + 8) % 8;
const at = (p: number) => (p === 5 ? 2 : p);

// 日/月/年盤 (owner 2027-01-01; decoded from the teacher's free tool, 命/年/月/日盤 of one date, all palaces match):
// the same 轉盤 steps with the DAY / MONTH / YEAR pillar in place of the hour pillar (值符, 值使, 八神, 空亡, 驛馬 all
// follow that pillar). 局: 日盤 = the same 局 as that day's 時盤 (置閏法). 年盤 = 陰遁, 三元 of 60 years by the 立春 year:
// 上元 1864-1923 陰一, 中元 1924-1983 陰四, 下元 1984-2043 陰七 (classical 年家奇門; matches the teacher's 年盤 for a 中元 year). 月盤 = 陰遁,
// 三元 of 5 years by the year pillar (甲子-戊辰 上元, 己巳-癸酉 中元, 甲戌-戊寅 下元, …): 上元 陰一, 中元 陰七, 下元 陰四
// (classical 月家奇門; only 下元 is checked so far, on one 下元 year → 陰四). Uses: 高级奇門策略 p.262.
export type QimenMode = "hour" | "day" | "month" | "year";
export const QIMEN_MODE_NAME: Record<QimenMode, string> = { hour: "時盤", day: "日盤", month: "月盤", year: "年盤" };

function fixedJu(mode: "month" | "year", yearGz: string, gzYear: number): JuResult {
  const yuanIdx = mode === "year"
    ? ((Math.floor((gzYear - 1864) / 60) % 3) + 3) % 3
    : Math.floor(gzIndex(yearGz) / 5) % 3;
  const ju = (mode === "year" ? [1, 4, 7] : [1, 7, 4])[yuanIdx];
  return { yinYang: "陰遁", ju, jieqi: "", yuan: (["上元", "中元", "下元"] as const)[yuanIdx], futou: "", runJie: false };
}

// 命盤 (owner 2027-01-01; decoded from the 16 teacher 命盤 PDFs in data/private/teacher_qimen, script ages2.ts / ming2.ts):
//   the 時盤 of the birth moment, but 空亡 = the DAY's 旬空 and 驛馬 by the DAY branch (p.358; 16/16);
//   「命」 = the palace of the 日干 on the 天盤 (甲 → its 遁干; 16/16, not the 年命 and not the 八字 命宮);
//   ages 1~10 start at the palace of the 年支 and go clockwise 坎→艮→震→巽→離→坤→兌→乾, 10 years each (16/16).
export function calculateQimenChart(dt: Date, mode: QimenMode = "hour", opts: { ming?: boolean } = {}): QimenChart {
  const solar = Solar.fromYmdHms(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), dt.getHours(), dt.getMinutes(), 0);
  const ec = solar.getLunar().getEightChar();
  const pillars = { year: ec.getYear() as string, month: ec.getMonth() as string, day: ec.getDay() as string, hour: ec.getTime() as string };
  // the 局 follows the day pillar's civil day (23:00 子時 already belongs to the next day in the day pillar)
  let dn = dayNum(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  while (dayGz(dn) !== pillars.day) dn += dayGz(dn + 1) === pillars.day ? 1 : -1;
  const civil = new Date(dn * DAY_MS);
  const ju = mode === "month" || mode === "year"
    ? fixedJu(mode, pillars.year, gzYearOf(pillars.year, dt))
    : qimenJu(civil.getUTCFullYear(), civil.getUTCMonth() + 1, civil.getUTCDate());
  const lead = pillars[mode]; // the pillar that plays the "hour" in this chart

  // 地盤
  const earth: Record<number, string> = {};
  for (let i = 0; i < 9; i++) earth[nine(ju.yinYang === "陽遁" ? ju.ju + i : ju.ju - i)] = YI_ORDER[i];
  const palaceOf = (g: string) => Number(Object.keys(earth).find((k) => earth[+k] === g));

  // 值符 / 值使
  const xun = xunOf(lead);
  const fuShouGan = XUN_YI[xun[1]];
  const p0 = palaceOf(fuShouGan);
  const zhiFuStar = p0 === 5 ? "天芮" : STAR_HOME[p0];
  const zhiShiDoor = DOOR_HOME[at(p0)];
  const hourGan = lead[0] === "甲" ? fuShouGan : lead[0];
  const target = at(palaceOf(hourGan));

  // 九星 + 天盤干
  const starShift = ringShift(at(p0), target);
  const star: Record<number, string> = {}, heaven: Record<number, string> = {};
  let heaven2Palace = 0;
  for (const p of RING) {
    const to = RING[(RING.indexOf(p) + starShift) % 8];
    star[to] = STAR_HOME[p]; heaven[to] = earth[p];
    if (p === 2) heaven2Palace = to; // 天禽 rides with 天芮
  }
  // 八神
  const gods = ju.yinYang === "陽遁" ? GODS_YANG : GODS_YIN;
  const god: Record<number, string> = {};
  for (let i = 0; i < 8; i++) god[RING[(RING.indexOf(target) + i) % 8]] = gods[i];
  // 八門
  const steps = gzIndex(lead) - gzIndex(xun);
  // count from the 符首's own palace (5 included in the 洛書 count); landing on 5 → 坤2
  const dTarget = at(nine(ju.yinYang === "陽遁" ? p0 + steps : p0 - steps));
  const doorShift = ringShift(at(p0), dTarget);
  const door: Record<number, string> = {};
  for (const p of RING) door[RING[(RING.indexOf(p) + doorShift) % 8]] = DOOR_HOME[p];

  const ming = !!opts.ming && mode === "hour";
  const kongWang = kongOf(ming ? pillars.day : lead);
  const maXing = MA[(ming ? pillars.day : lead)[1]];
  const maPalace = branchPalace(maXing);
  const palaces: QimenPalace[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
    const marks: string[] = [];
    const h = n === 5 ? "" : heaven[n];
    if (h && XING_PALACE[h] === n) marks.push("擊刑");
    if (h && MU_PALACE[h] === n) marks.push("入墓");
    if (n === heaven2Palace && XING_PALACE[earth[5]] === n) marks.push("擊刑");
    if (PALACE_BRANCHES[n] && [...kongWang].some((b) => PALACE_BRANCHES[n].includes(b))) marks.push("空亡");
    if (n === maPalace) marks.push("馬");
    if (n !== 5 && KE[DOOR_EL[door[n]]] === PALACE_EL[n]) marks.push("門迫");
    return {
      n, name: PALACE_NAME[n], dir: PALACE_DIR[n], branches: PALACE_BRANCHES[n], earth: earth[n],
      heaven: h, ...(n === heaven2Palace ? { heaven2: earth[5] } : {}),
      star: n === 5 ? "" : star[n], door: n === 5 ? "" : door[n], god: n === 5 ? "" : god[n], marks,
      geju: palaceGeju(n, h, earth[n], door[n], god[n], { xunYi: fuShouGan, dayGan: pillars.day[0] === "甲" ? XUN_YI[xunOf(pillars.day)[1]] : pillars.day[0], zhiShi: dTarget }),
    };
  });
  const dun = (gz: string) => (gz[0] === "甲" ? XUN_YI[xunOf(gz)[1]] : undefined);
  const geju: string[] = [];
  if (mode === "hour" && WU_BU_YU(pillars.day[0], pillars.hour[0])) geju.push("五不遇時");
  if (RU_MU.has(lead)) geju.push(`${QIMEN_MODE_NAME[mode][0]}干入墓`);
  if (earth[dTarget] === "丁") geju.push("玉女守門");
  if (starShift === 0) geju.push("天干伏吟", "九星伏吟");
  if (doorShift === 0) geju.push("八門伏吟");
  if (starShift === 4) geju.push("天干反吟", "九星反吟");
  if (doorShift === 4) geju.push("八門反吟");
  return {
    mode, pillars,
    dunGan: { year: dun(pillars.year), month: dun(pillars.month), day: dun(pillars.day), hour: dun(pillars.hour) },
    ju, xunShou: xun, fuShouGan, zhiFuStar, zhiShiDoor, zhiFuPalace: target, zhiShiPalace: dTarget,
    kongWang, maXing, maPalace, palaces,
    fuYin: { star: starShift === 0, door: doorShift === 0, stem: starShift === 0 },
    fanYin: { star: starShift === 4, door: doorShift === 4 },
    geju,
    ...(ming ? { ming: mingExtras(pillars, palaces, pillars.day[0] === "甲" ? XUN_YI[xunOf(pillars.day)[1]] : pillars.day[0]) } : {}),
  };
}

function mingExtras(pillars: QimenChart["pillars"], palaces: QimenPalace[], dayStem: string) {
  const palace = at(palaces.find((p) => p.heaven === dayStem || p.heaven2 === dayStem)?.n ?? palaces.find((p) => p.earth === dayStem)!.n);
  const start = branchPalace(pillars.year[1]);
  const ages: Record<number, string> = {};
  for (let i = 0; i < 8; i++) ages[RING[(RING.indexOf(start) + i) % 8]] = `${i * 10 + 1}~${i * 10 + 10}`;
  return { palace, ages };
}

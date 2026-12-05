import { Solar } from "lunar-javascript";

// 犯太歲 / 重太歲 / 嚴重太歲 — 超越命運終極班 2023讲义 p.305 「6.犯太歲」: 「流年太岁既是每年的立春八字，
// 主要是要分辨，本命的年月日时与太岁的年月日时，产生『反吟』和『伏吟』组合」, with the per-year tables on
// pp.305-317 (2019-2031). Decoded from those tables (2026-12-05):
//   重太歲   = 伏吟/反吟 of the 立春 chart's 年柱
//   嚴重太歲 = 伏吟/反吟 of the 立春 chart's 日柱
//   犯太歲   = 伏吟/反吟 of the 立春 chart's 月柱 and 時柱
//   伏吟 = the identical 干支; 反吟 = branch 六沖 + a stem in a 克 relation either way (the stem that
//   克 it and the stem it 克 — both keep the same yin/yang, so 2 反吟 per pillar).
// This reproduces 12 of the 13 book years exactly. In 2019 the book prints 丙申 for 壬申's 反吟, which
// cannot be right (申 does not 沖 申); 丙寅 is meant. It also reproduces the teacher's 八字终身报告
// (樣本A) 太歲關係 for every year 2019-2045: which years are hit match, and the labels match 2020-2042
// (2043/2045 labels differ in the teacher's software; see handover).
// Natal pillars are compared whole (干支), not just the 年支 — the old 年支-only check (值/沖/刑/害太歲)
// missed e.g. 2027 for 時柱 丙申.

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";

function fanYin(gz: string): string[] {
  const s = STEMS.indexOf(gz[0]);
  const b = BRANCHES.indexOf(gz[1]);
  const clash = BRANCHES[(b + 6) % 12];
  return [STEMS[(s + 4) % 10] + clash, STEMS[(s + 6) % 10] + clash]; // it 克 / 克 it
}

export interface LiChunTaiSui {
  liChun: string; // e.g. "2027-02-04 09:46:18" (China time, as lunar-javascript gives it)
  chart: { year: string; month: string; day: string; hour: string };
  重: string[];
  嚴重: string[];
  犯: string[];
}

export function liChunTaiSui(year: number): LiChunTaiSui {
  const lc = Solar.fromYmd(year, 3, 1).getLunar().getJieQiTable()["立春"];
  // One minute after the exact 立春 instant, so the year/month pillars have switched.
  const t = new Date(Date.UTC(lc.getYear(), lc.getMonth() - 1, lc.getDay(), lc.getHour(), lc.getMinute(), lc.getSecond()) + 60000);
  const ec = Solar.fromYmdHms(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds())
    .getLunar()
    .getEightChar();
  const chart = { year: ec.getYear(), month: ec.getMonth(), day: ec.getDay(), hour: ec.getTime() };
  const group = (gz: string) => [gz, ...fanYin(gz)];
  return {
    liChun: lc.toYmdHms(),
    chart,
    重: group(chart.year),
    嚴重: group(chart.day),
    犯: [...group(chart.month), ...group(chart.hour)],
  };
}

export type TaiSuiLevel = "嚴重太歲" | "重太歲" | "犯太歲";
export interface TaiSuiHit {
  level: TaiSuiLevel;
  natalPillar: "年" | "月" | "日" | "時";
  natalGanzhi: string;
  kind: "伏吟" | "反吟";
}

export function taiSuiHits(
  year: number,
  natal: { year: string; month: string; day: string; hour: string }
): { liChun: LiChunTaiSui; hits: TaiSuiHit[] } {
  const ts = liChunTaiSui(year);
  const pillars: [TaiSuiHit["natalPillar"], string][] = [["年", natal.year], ["月", natal.month], ["日", natal.day], ["時", natal.hour]];
  const sets: [TaiSuiLevel, string[], string[]][] = [
    ["嚴重太歲", ts.嚴重, [ts.chart.day]],
    ["重太歲", ts.重, [ts.chart.year]],
    ["犯太歲", ts.犯, [ts.chart.month, ts.chart.hour]],
  ];
  const hits: TaiSuiHit[] = [];
  for (const [p, gz] of pillars) {
    for (const [level, set, roots] of sets) {
      if (set.includes(gz)) hits.push({ level, natalPillar: p, natalGanzhi: gz, kind: roots.includes(gz) ? "伏吟" : "反吟" });
    }
  }
  return { liChun: ts, hits };
}

// Owner's 太歲 sheet column headers (= 讲义 bzday5 p.4 四柱的代表).
export const TAI_SUI_PILLAR_DOMAIN: Record<string, string> = {
  時: "投資/子女/下屬",
  日: "自己/配偶",
  月: "事業/同事/公司",
  年: "社會/朋友",
};

export function taiSuiLabels(hits: TaiSuiHit[]): string[] {
  return hits.map((h) => `${h.level}（${h.natalPillar}柱 ${h.natalGanzhi}・${TAI_SUI_PILLAR_DOMAIN[h.natalPillar]}）`);
}

// Temple / 生肖 reading, shown only as a grey comparison line (owner request 2026-12-05). Compares the
// 流年地支 with the natal 年支 alone: 值 (same), 沖, 刑, 害, 破 — the five the course's own 增运攻略
// ebooks use (2022 壬寅: 寅值 申沖 巳刑害 亥破; 2023 癸卯: 卯值 酉沖 子刑 辰害 午破).
const CHONG_PO: Record<string, string> = { 子: "酉", 酉: "子", 丑: "辰", 辰: "丑", 寅: "亥", 亥: "寅", 卯: "午", 午: "卯", 巳: "申", 申: "巳", 未: "戌", 戌: "未" };
const HAI: Record<string, string> = { 子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅", 卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉" };
const XING_GROUPS = ["寅巳申", "丑戌未", "子卯"];
const ZI_XING = "辰午酉亥";

export function templeTaiSui(natalYearBranch: string, yearBranch: string): string[] {
  const p = natalYearBranch, y = yearBranch;
  const out: string[] = [];
  if (p === y) out.push("值");
  if (BRANCHES[(BRANCHES.indexOf(p) + 6) % 12] === y) out.push("沖");
  if ((p === y && ZI_XING.includes(p)) || (p !== y && XING_GROUPS.some((g) => g.includes(p) && g.includes(y)))) out.push("刑");
  if (HAI[p] === y) out.push("害");
  if (CHONG_PO[p] === y) out.push("破");
  return out;
}

// 龍門八局 + 五鬼運財 (owner 2027-01-01, last of the owner's 布局 order before the 风水 PDF report).
//
// 龍門八局 (人生贏家頂級理氣 2023 講義 pp.18-25; Day 2 AM-1 recording), by the house's SITTING trigram, own words:
// 先天水 = the 先天 position of the sitting trigram (want water coming in: people, health, fame);
// 後天水 = the 後天 palace of the 先天 trigram standing at the sitting palace (the water we want most: money, career);
// 賓位 = the 先天 position of the facing trigram; 客位 = the 後天 palace of the 先天 trigram at the facing palace (in: daughters,
// in-laws, going abroad); 天劫 / 地刑 = the two front corners (天劫: water should leave, never come in: illness; 地刑: in, money);
// 案劫 = the facing palace itself (明堂: keep it clean, open, nothing sharp aimed at the house; water leaves);
// 輔卦 = the table p.25 row (in: helpers; owner 2027-01-01: follow the table, 坐艮 → 兌 as in the owner's homework); 庫池 = the money-store mountain (a 聚寶盆 or water there);
// 水口 = where water should leave; 正曜 / 天曜 / 地曜煞 = mountains where nothing sharp, broken, dead or odd should be (high cables,
// tree-root carvings, dried things); 正曜 is the strongest. Table p.25 (columns 兌坤離巽震艮坎乾), every value checked against the
// rules in the text (re-checked row by row 2027-01-01). 輔卦 follows the TABLE, which lists two palaces for 兌, 坤 and 震 and puts
// 坐艮's 輔卦 on 兌 (with 地刑); the text's 「輔卦與地刑相對」 is read as 'goes with 地刑', not 'opposite'.
//
// 五鬼運財 (五鬼運財 講義 2023 pp.3-9; 頂級理氣 pp.55-60; Day 2 AM-2 recording): 納甲 groups 乾甲, 坤乙, 艮丙, 巽辛, 離壬寅午戌,
// 坎癸申子辰, 兌丁巳酉丑, 震庚亥卯未. For the house's 向 group: 巨門水 (門路, money) comes from its 先天 partner (乾↔坤 天地定位,
// 坎↔離 水火不相射, 震↔巽 雷風相搏, 艮↔兌 山澤通氣), and the 五鬼 來龍 (backing) from the group the handout's 8 diagrams give.
// Only 巨門 water = 半局; with the 來龍 as well = the full 局. Water must come IN from 巨門, never flow out there (p.3). 陽宅: by the
// 向; a road, lift or corridor coming from that side counts (p.6, recording); inside, water (fish tank) on a 巨門 mountain.
import { mountainInfo, MOUNTAINS_24, PALACE_DIR, PALACE_NAME, opposite, type Mountain } from "./xuankongChart";

const COLS = [7, 2, 9, 4, 3, 8, 1, 6]; // 兌 坤 離 巽 震 艮 坎 乾
const P: Record<string, number> = { 坎: 1, 坤: 2, 震: 3, 巽: 4, 乾: 6, 兌: 7, 艮: 8, 離: 9 };
const row = (s: string) => Object.fromEntries([...s].map((c, i) => [COLS[i], P[c]])) as Record<number, number>;
const XIAN = row("巽坎震坤艮乾兌離"), HOU = row("坎巽乾兌離震坤艮"), JIE = row("艮震艮坎乾離巽震"), XING = row("巽坎乾兌坤兌坤離");
const BIN = row("艮乾兌離巽坎震坤"), KE = row("離震坤艮坎巽乾兌");
const FU: Record<number, number[]> = { 7: [6, 2], 2: [9, 7], 9: [4], 4: [3], 3: [2, 8], 8: [7], 1: [8], 6: [1] }; // table p.25 輔卦 row
const KU: Record<number, Mountain> = { 7: "癸", 2: "巽", 9: "辛", 4: "坤", 3: "壬", 8: "乾", 1: "坤", 6: "艮" };
const KOU: Record<number, Mountain[]> = { 7: ["艮", "甲", "乙"], 2: ["艮", "甲", "乙"], 9: ["壬", "癸", "艮"], 4: ["乾", "壬", "癸"], 3: ["庚", "辛", "乾"], 8: ["丙", "丁", "坤"], 1: ["巽", "丙", "丁"], 6: ["甲", "乙", "巽"] };
const ZHENG_YAO: Record<number, Mountain[]> = { 7: ["巳"], 2: ["卯"], 9: ["亥"], 4: ["酉"], 3: ["申"], 8: ["寅"], 1: ["辰", "戌"], 6: ["午"] };
const TIAN_YAO: Record<number, Mountain[]> = { 7: ["酉"], 2: ["辰"], 9: ["申"], 4: ["卯"], 3: ["寅"], 8: ["午"], 1: ["巳"], 6: ["亥"] };
const DI_YAO: Record<number, Mountain[]> = { 7: ["辰"], 2: ["酉"], 9: ["午"], 4: ["巳"], 3: ["亥"], 8: ["申"], 1: ["卯"], 6: ["寅"] };

export type LongMenKey = "先天水" | "後天水" | "賓位" | "客位" | "天劫" | "地刑" | "案劫" | "輔卦";
export interface LongMenPalace { key: LongMenKey; palace: number; name: string; dir: string; want: "來" | "去"; zh: string }
export interface LongMen {
  sit: Mountain; sitPalace: number; palaces: LongMenPalace[];
  kuChi: { mountain: Mountain; deg: number }; shuiKou: { mountain: Mountain; deg: number }[];
  yao: { kind: "正曜" | "天曜" | "地曜"; mountain: Mountain; deg: number }[];
}
const DEG = (m: Mountain) => MOUNTAINS_24.indexOf(m) * 15;
const MEANING: Record<LongMenKey, [LongMenPalace["want"], string]> = {
  先天水: ["來", "这边来水或开阔：利人丁、健康、名声和读书。"],
  後天水: ["來", "最想要的财水：这边来水（或放水）利钱财、事业，夫妻和顺。"],
  賓位: ["來", "这边来水：利女儿、女婿和往外发展，长寿。"],
  客位: ["來", "这边来水：利女儿、女婿和往外发展，财运。"],
  地刑: ["來", "这边来水利钱财和名望；忌水从这边流走。"],
  輔卦: ["來", "这边来水：多贵人相助。"],
  天劫: ["去", "水只宜从这边流走，不宜来水或放水：防病痛、血光，常备药罐。"],
  案劫: ["去", "门前明堂：保持干净开阔，不要有尖角、杂物冲着房子；太乱家里多争吵。"],
};

export function longMen(face: Mountain): LongMen {
  const sit = opposite(face), s = mountainInfo(sit).palace, f = mountainInfo(face).palace;
  const put = (key: LongMenKey, palace: number): LongMenPalace => ({ key, palace, name: PALACE_NAME[palace], dir: PALACE_DIR[palace], want: MEANING[key][0], zh: MEANING[key][1] });
  const palaces = [put("後天水", HOU[s]), put("先天水", XIAN[s]), put("地刑", XING[s]), ...FU[s].map((n) => put("輔卦", n)), put("賓位", BIN[s]), put("客位", KE[s]), put("天劫", JIE[s]), put("案劫", f)];
  return {
    sit, sitPalace: s, palaces,
    kuChi: { mountain: KU[s], deg: DEG(KU[s]) },
    shuiKou: KOU[s].map((m) => ({ mountain: m, deg: DEG(m) })),
    yao: [...ZHENG_YAO[s].map((m) => ({ kind: "正曜" as const, mountain: m, deg: DEG(m) })), ...TIAN_YAO[s].map((m) => ({ kind: "天曜" as const, mountain: m, deg: DEG(m) })), ...DI_YAO[s].map((m) => ({ kind: "地曜" as const, mountain: m, deg: DEG(m) }))],
  };
}

// ── 五鬼運財 ──────────────────────────────────────────────────────────────────────────────────────────────
const NAJIA: Record<string, Mountain[]> = {
  乾: ["乾", "甲"], 坤: ["坤", "乙"], 艮: ["艮", "丙"], 巽: ["巽", "辛"],
  離: ["壬", "寅", "午", "戌"], 坎: ["癸", "申", "子", "辰"], 兌: ["丁", "巳", "酉", "丑"], 震: ["庚", "亥", "卯", "未"],
};
const GATE: Record<string, string> = { 乾: "坤", 坤: "乾", 坎: "離", 離: "坎", 震: "巽", 巽: "震", 艮: "兌", 兌: "艮" };
const DRAGON: Record<string, string> = { 乾: "巽", 坤: "震", 坎: "兌", 離: "艮", 震: "坤", 巽: "乾", 艮: "離", 兌: "坎" };
const PAIR_NAME: Record<string, string> = { 乾: "天地定位", 坤: "天地定位", 坎: "水火不相射", 離: "水火不相射", 震: "雷風相搏", 巽: "雷風相搏", 艮: "山澤通氣", 兌: "山澤通氣" };
export interface WuGui { face: Mountain; group: string; pairName: string; juMen: { mountain: Mountain; deg: number }[]; dragon: { mountain: Mountain; deg: number }[] }
export function wuGui(face: Mountain): WuGui {
  const group = Object.keys(NAJIA).find((g) => NAJIA[g].includes(face))!;
  return {
    face, group, pairName: PAIR_NAME[group],
    juMen: NAJIA[GATE[group]].map((m) => ({ mountain: m, deg: DEG(m) })),
    dragon: NAJIA[DRAGON[group]].map((m) => ({ mountain: m, deg: DEG(m) })),
  };
}

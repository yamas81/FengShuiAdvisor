// 城門訣 + 正零神 (owner 2027-01-01, second in the owner's 布局 order: 大金龍 → 城門訣/正零神 → 三元納氣 → 龍門八局/五鬼運財).
//
// 城門訣 (人生贏家理氣風水班 2023 講義 pp.176-183, own words):
// - The two palaces beside the 向 palace are the candidate 城門 (water outlet / door / outer gate).
// - Take the 運盤 star of such a palace, put it in the centre and fly it: forward if the mountain of the SAME 元龍 as the 向 inside
//   that star's trigram is 陽, backward if 陰. A 5 has no trigram: use the period's trigram instead (p.179 「九挨星為五 … 九午為陰」).
// - If the period star (旺星) lands back on that palace, the 城門 works for this period; otherwise it is idle.
// - Use it on the mountain of that palace with the same 元龍 as the 向 (天元 乾坤艮巽子午卯酉, 地元 甲庚丙壬辰戌丑未, 人元 寅申巳亥乙辛丁癸).
// - 正格 = the side palace that pairs with the 向 palace by 河圖 (1-6, 2-7, 3-8, 4-9; p.183); the other is 偏格.
// - At home (p.182): real water, an outer gate or a door there; the door is still chosen by the 宅盤 first, the 城門 is a help.
// Checked: p.178-179 (巽山乾向, 水口 子, periods 1-9), p.180 (八運 壬山丙向 → 坤/未), p.182 (八運 乾向: 坎 正格 no, 兌 偏格 yes),
// p.183 (九運 卯山酉向 → 乾).
// The period is the CURRENT one: the 城門 follows the 氣 of the time (p.181: it faded as soon as the period changed).
//
// 正零神 (九運創富 2022 講義 pp.127-129; 頂級理氣 pp.217-221): 正神 = the palace of the current period number (九運 離), 零神 = the
// opposite palace (九運 坎). 正神 wants a mountain (tall building, solid), no water; 零神 wants water or open, moving space.
// The same holds for each half: 下元 6789 are 正神 and 1234 零神 (上元 the other way round; p.217, p.128).
import { TRIGRAM, fly, mountainInfo, MOUNTAINS_24, PALACE_DIR, PALACE_NAME, type Mountain } from "./xuankongChart";

/** palaces in compass order, clockwise from north */
const RING = [1, 8, 3, 4, 9, 2, 7, 6];
const HETU: Record<number, number> = { 1: 6, 6: 1, 2: 7, 7: 2, 3: 8, 8: 3, 4: 9, 9: 4 };
const YUAN_ZH = ["地元龍", "天元龍", "人元龍"];

export interface CityGate {
  palace: number; name: string; dir: string; kind: "正格" | "偏格"; star: number; forward: boolean; lands: number;
  ok: boolean; mountain: Mountain; deg: number;
}
export interface ChengMen { period: number; face: Mountain; yuan: string; gates: CityGate[] }

export function chengMen(period: number, face: Mountain): ChengMen {
  const f = mountainInfo(face);
  const run = fly(period, true);
  const i = RING.indexOf(f.palace);
  const gates = [RING[(i + 7) % 8], RING[(i + 1) % 8]].map((palace): CityGate => {
    const star = run[palace];
    const trig = star === 5 ? period : star;
    const forward = mountainInfo(TRIGRAM[trig][f.yuan]).yang;
    const lands = fly(star, forward)[palace];
    const mountain = TRIGRAM[palace][f.yuan];
    return { palace, name: PALACE_NAME[palace], dir: PALACE_DIR[palace], kind: HETU[f.palace] === palace ? "正格" : "偏格", star, forward, lands,
      ok: lands === period, mountain, deg: MOUNTAINS_24.indexOf(mountain) * 15 };
  });
  gates.sort((a, b) => (a.kind === "正格" ? -1 : 1) - (b.kind === "正格" ? -1 : 1));
  return { period, face, yuan: YUAN_ZH[f.yuan], gates };
}

export interface ZhengLing { period: number; zheng: number; ling: number; zhengGroup: number[]; lingGroup: number[] }
export function zhengLing(period: number): ZhengLing {
  const low = [1, 2, 3, 4], high = [6, 7, 8, 9];
  const p = period === 5 ? 2 : period; // 五運: not needed for now (前十年/後十年 split, p.129)
  const zheng = p, ling = 10 - p;
  const up = p <= 4;
  return { period, zheng, ling, zhengGroup: up ? low : high, lingGroup: up ? high : low };
}

// 玄空飛星 宅盤 (风水第1期, owner 2027-01-01). Rules from the 人生贏家理氣風水班 2023 講義 (paraphrased, page refs):
//  - 運盤 (父母盤, p.89): the period star enters the centre and flies forward (順飛) through the nine palaces.
//  - 向星 / 山星 (pp.90-91): the 運盤 star in the facing (向) / sitting (坐) palace enters the centre. Its direction comes
//    from the mountain of the same 元龍 in that star's home trigram: 陽 = 順飛, 陰 = 逆飛.
//  - 陰陽 per trigram (pp.94-95, 口訣): odd trigrams (1 3 7 9) 陽陰陰, even trigrams (2 4 6 8) 陰陽陽, in 地元 天元 人元 order.
//  - Star 5 (p.93): it has no trigram, so use the 陰陽 of the 向 (for the 向星) or 坐 (for the 山星) itself.
//  - 替卦 / 兼盤 (p.239, 替星訣): 子癸甲申 → 1, 坤壬乙卯未 → 2, 戌乾亥辰巽巳 → 6, 艮丙辛酉丑 → 7, 寅午庚丁 → 9. The
//    mountain found as above is replaced by its 替星, which enters the centre and keeps the 下卦 direction.
//    A 5 is never replaced. Checked: all 16 九運 兼盤 on handout p.249 match.
//    When to use it (owner ruling 2027-01-01; the course text found gives no figure): the common 九六分法, i.e. 下卦 while the
//    facing is within 4.5° of the mountain's centre line, 替卦 from 4.5° to 7.5° off centre (the outer 3° on either side).
// The 24 山 are the standard compass (子 = 0°, each 15°).

export const MOUNTAINS_24 = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"] as const;
export type Mountain = (typeof MOUNTAINS_24)[number];

/** Mountains per 洛書 palace, in 地元 天元 人元 order (each trigram spans three mountains). */
export const TRIGRAM: Record<number, [Mountain, Mountain, Mountain]> = {
  1: ["壬", "子", "癸"], 8: ["丑", "艮", "寅"], 3: ["甲", "卯", "乙"], 4: ["辰", "巽", "巳"],
  9: ["丙", "午", "丁"], 2: ["未", "坤", "申"], 7: ["庚", "酉", "辛"], 6: ["戌", "乾", "亥"],
};
/** 口訣 (pp.94-95): odd 陽陰陰, even 陰陽陽 (true = 陽). */
const YANG = (palace: number, yuan: number) => (palace % 2 === 1 ? [true, false, false] : [false, true, true])[yuan];
const TI_XING: Record<string, number> = {};
[["子癸甲申", 1], ["坤壬乙卯未", 2], ["戌乾亥辰巽巳", 6], ["艮丙辛酉丑", 7], ["寅午庚丁", 9]].forEach(([s, n]) =>
  [...(s as string)].forEach((m) => (TI_XING[m] = n as number)));

export const PALACE_DIR: Record<number, string> = { 1: "北", 2: "西南", 3: "東", 4: "東南", 5: "中", 6: "西北", 7: "西", 8: "東北", 9: "南" };
export const PALACE_NAME: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 5: "中", 6: "乾", 7: "兌", 8: "艮", 9: "離" };
/** 洛書 flying path: centre, then 乾 兌 艮 離 坎 坤 震 巽. */
const PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];

const mod9 = (n: number) => ((((n - 1) % 9) + 9) % 9) + 1;
export function fly(centre: number, forward: boolean): Record<number, number> {
  const out: Record<number, number> = {};
  PATH.forEach((p, i) => (out[p] = mod9(centre + (forward ? i : -i))));
  return out;
}

export function mountainInfo(m: Mountain) {
  for (const [p, ms] of Object.entries(TRIGRAM)) {
    const yuan = ms.indexOf(m);
    if (yuan >= 0) return { palace: Number(p), yuan, yang: YANG(Number(p), yuan) };
  }
  throw new Error("unknown mountain " + m);
}
export const opposite = (m: Mountain): Mountain => MOUNTAINS_24[(MOUNTAINS_24.indexOf(m) + 12) % 24];

/** Mountain for a compass bearing (degrees, 0 = north), plus how far the bearing is from that mountain's centre. */
export function mountainOf(deg: number): { mountain: Mountain; offset: number } {
  const d = ((deg % 360) + 360) % 360;
  const i = Math.floor(((d + 7.5) % 360) / 15);
  let offset = d - i * 15;
  if (offset > 180) offset -= 360;
  return { mountain: MOUNTAINS_24[i], offset };
}

/** The period (運) by year of completion / move-in: 上元 1864-1923 (1-3), 中元 1924-1983 (4-6), 下元 1984-2043 (7-9), 20 years each. */
/** 替卦 when the bearing is more than 4.5° off its mountain's centre (owner ruling 2027-01-01, 九六分法). */
export const needsTiGua = (deg: number) => Math.abs(mountainOf(deg).offset) > 4.5;

export function periodOfYear(year: number): number {
  return mod9(Math.floor((year - 1864) / 20) + 1);
}

function starChart(runPan: Record<number, number>, side: Mountain, ti: boolean): { centre: number; forward: boolean; stars: Record<number, number> } {
  const sideInfo = mountainInfo(side);
  const n = runPan[sideInfo.palace];
  let forward: boolean, centre = n;
  if (n === 5) {
    forward = sideInfo.yang; // p.93; in the 兼盤 a 5 is not replaced (handout p.249 table)
  } else {
    const m = TRIGRAM[n][sideInfo.yuan];
    forward = mountainInfo(m).yang;
    if (ti) centre = TI_XING[m];
  }
  return { centre, forward, stars: fly(centre, forward) };
}

export interface XuankongPalace { n: number; name: string; dir: string; run: number; mountain: number; water: number }
export interface XuankongChart {
  period: number; sit: Mountain; face: Mountain; ti: boolean;
  palaces: XuankongPalace[];
  mountainFlight: "順" | "逆"; waterFlight: "順" | "逆";
  /** 旺山旺向 / 上山下水 / 雙星到向 / 雙星到坐 (the period star's position), 伏吟/反吟 when 5 enters the centre (p.160), 入囚 (pp.163-164). */
  patterns: string[];
}

/**
 * 5 in the centre (伏吟/反吟) and whether it must be 化 (理氣風水班 Day 4-3 / 5-1 recordings, own words):
 * 向星 5 = money trouble, disputes, lawsuits; 山星 5 = health. The teacher: it must be 化 with a 龍銀 and 60 銅錢 buried at the
 * 太極 centre, done on a 庚 or 辛 day, permanent. Not needed when the whole chart is 合十 (「他的五被合十了」), nor for the 8運
 * 艮坤 / 丑未 / 寅申 charts (「八運那幾個是特別格局，不用理」). 巒頭 that hits it (路沖, big waterfall) still stirs it a little.
 */
export function centreFive(c: XuankongChart): { role: "向星" | "山星"; exempt: "合十" | "八運特別格局" | null } | null {
  const mid = c.palaces.find((p) => p.n === 5)!;
  const role = mid.water === 5 ? "向星" : mid.mountain === 5 ? "山星" : null;
  if (!role) return null;
  const heShi = c.patterns.includes("向星合十") || c.patterns.includes("山星合十");
  const special = c.period === 8 && ["艮", "坤", "丑", "未", "寅", "申"].includes(c.face);
  return { role, exempt: heShi ? "合十" : special ? "八運特別格局" : null };
}

export function calculateXuankong(period: number, face: Mountain, ti = false): XuankongChart {
  const sit = opposite(face);
  const run = fly(period, true);
  const mc = starChart(run, sit, ti), wc = starChart(run, face, ti);
  const palaces: XuankongPalace[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ n, name: PALACE_NAME[n], dir: PALACE_DIR[n], run: run[n], mountain: mc.stars[n], water: wc.stars[n] }));
  const fp = mountainInfo(face).palace, sp = mountainInfo(sit).palace;
  const pat: string[] = [];
  const mAtSit = mc.stars[sp] === period, wAtFace = wc.stars[fp] === period;
  const mAtFace = mc.stars[fp] === period, wAtSit = wc.stars[sp] === period;
  if (mAtSit && wAtFace) pat.push("旺山旺向");
  else if (mAtFace && wAtSit) pat.push("上山下水");
  else if (mAtFace && wAtFace) pat.push("雙星到向");
  else if (mAtSit && wAtSit) pat.push("雙星到坐");
  if (mc.centre === 5) pat.push(mc.forward ? "山星伏吟" : "山星反吟");
  if (wc.centre === 5) pat.push(wc.forward ? "向星伏吟" : "向星反吟");
  if (mc.stars[5] === period) pat.push("山星入囚");
  if (wc.stars[5] === period) pat.push("向星入囚");
  // 全盤合十 (理氣風水班 Day 5-1 recording): every palace's 向星 (or 山星) + 運星 = 10 → 向星合十 旺財 / 山星合十 人丁
  if (palaces.every((p) => p.run + p.water === 10)) pat.push("向星合十");
  if (palaces.every((p) => p.run + p.mountain === 10)) pat.push("山星合十");
  return { period, sit, face, ti, palaces, mountainFlight: mc.forward ? "順" : "逆", waterFlight: wc.forward ? "順" : "逆", patterns: pat };
}

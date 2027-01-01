// 九運大金龍 / 小金龍 (owner 2027-01-01, first of the owner's 布局 order: 大金龍 → 城門訣/正零神 → 三元納氣 → 龍門八局/五鬼運財).
//
// Rules (own words):
// - 大金龍 palace = fly the period number from the centre (odd forward, even backward); the palace where 5 lands
//   (頂級理氣 2023 pp.222-225; 九運創富 2022 講義 pp.147-151: 一運 離, 二運 坤, 三運 兌, 四運 巽, 六運 乾, 七運 震, 八運 艮, 九運 坎).
// - 九運: inside 坎 the strongest line is 子 (the true 大金龍, wants 9-water); 卯, 巳 and 未 are 小金龍 that also take 九運 water
//   (頂級理氣班 Day 2 PM-2 recording: 「只有24條裡面的4條水 … 大金龍其實是這一條」; homework reference p.19: a door on 巳 takes the 小金龍).
//   Only the 九運 mountains are given in the course; for another period only the palace is shown.
// - Use: living water (fish tank, flowing water) there; if water is not possible, let air in (door, window). The opposite side
//   should be quieter/more solid (雌雄, 陰陽). Not in a bedroom; not where the house chart has 5 with 3 or 7 (「金龍不可以在那些七五
//   三五的地方」), and water is not advised on a 5 at all (補習班). Lasts the whole period (20 years); start it on a chosen day.
//   巒頭 first: never make the home dark or closed up to catch it (Day 2 PM-2).
import { PALACE_NAME, PALACE_DIR } from "./qimenChart";

/** 洛書 flying path: centre → 乾 → 兌 → 艮 → 離 → 坎 → 坤 → 震 → 巽 */
const PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];

export function dragonPalace(period: number): number {
  // put `period` in the centre; odd forward, even backward; find where 5 lands
  for (let k = 0; k < 9; k++) {
    const n = period % 2 ? ((period - 1 + k) % 9) + 1 : (((period - 1 - k) % 9) + 9) % 9 + 1;
    if (n === 5) return PATH[k];
  }
  return 5;
}

const MOUNTAIN_DEG: Record<string, number> = { 子: 0, 卯: 90, 巳: 150, 未: 210 };
const MOUNTAIN_PALACE: Record<string, number> = { 子: 1, 卯: 3, 巳: 4, 未: 2 };
const OPPOSITE: Record<string, string> = { 子: "午", 卯: "酉", 巳: "亥", 未: "丑" };

export interface DragonSpot {
  kind: "大金龍" | "小金龍"; mountain: string; deg: number; palace: number; name: string; dir: string;
  ok: boolean; noteZh: string; noteEn: string; opposite: string;
}
export interface GoldenDragon { period: number; palace: number; name: string; dir: string; spots: DragonSpot[] }

export function goldenDragon(period: number, palaces: { n: number; mountain: number; water: number; year: number }[]): GoldenDragon {
  const palace = dragonPalace(period);
  const spots: DragonSpot[] = [];
  if (period === 9) {
    for (const m of ["子", "卯", "巳", "未"]) {
      const n = MOUNTAIN_PALACE[m], p = palaces.find((x) => x.n === n);
      const stars = p ? [p.mountain, p.water] : [];
      let ok = true, noteZh = "可以放活水（鱼缸、流水摆设），放不了水就常开这边的门窗纳气。", noteEn = "Living water works here (fish tank, water feature); if not, keep a door or window open on this side.";
      if (stars.includes(5) && (stars.includes(3) || stars.includes(7))) {
        ok = false; noteZh = "宅盘这里是五黄加 3 或 7，不可以放水；改用别的金龙。"; noteEn = "The house chart has the 5 with a 3 or 7 here: no water; use another dragon spot.";
      } else if (stars.includes(5)) {
        ok = false; noteZh = "宅盘这里有五黄，不建议放水；最多开窗纳气，或改用别的金龙。"; noteEn = "The house chart has the 5 here: water is not advised; at most let air in, or use another spot.";
      } else if (p?.year === 5) {
        noteZh += "（今年五黄飞到这里：今年先不要动土装水，明年立春后再做。）"; noteEn += " (The yearly 5 is here this year: wait until after next 立春 to set up water.)";
      }
      spots.push({ kind: m === "子" ? "大金龍" : "小金龍", mountain: m, deg: MOUNTAIN_DEG[m], palace: n, name: PALACE_NAME[n], dir: PALACE_DIR[n], ok, noteZh, noteEn, opposite: OPPOSITE[m] });
    }
  }
  return { period, palace, name: PALACE_NAME[palace], dir: PALACE_DIR[palace], spots };
}

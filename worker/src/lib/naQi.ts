// 三元納氣 (owner 2027-01-01, third in the owner's 布局 order). 人生贏家頂級理氣 2023 講義 pp.4-17, own words:
// - The 8 directions (45° each) each carry the 氣 of their trigram's number (坎1 坤2 震3 巽4 乾6 兌7 艮8 離9), whatever the period (p.10).
// - 上元 (1-4運 and the first 10 years of 5運): 1 2 3 4 are 得運 (good 氣), 6 7 8 9 失運. 下元 (6-9運 and the last 10 years of 5運): the
//   other way round (pp.6-7).
// - 得運 side: letting air in is good, water there is bad. 失運 side: air coming in is bad, water there is good (water stops the 氣), so
//   the water side is always opposite the air side (p.7).
// - 雙龍之氣 (p.11): a door and a window (or two windows) that take in two good 氣 adding to 5 (上元: 1+4, 2+3) or 15 (下元: 6+9, 7+8)
//   at the same time are extra good.
// - Doors and windows are the intakes (p.8). Opening to the outside = 外氣 (career, money; much stronger); opening to another room =
//   內氣 (family, marriage); both affect health.
// - 立極 (pp.8, 12-14): the house centre for the whole house; for a room, the spot where the person stays: bed (at the heart), desk,
//   main sofa seat, altar (the statue), stove. From there, the trigram the door/window lies in is the 氣 that room takes.
// - What each 氣 brings when good / bad: pp.15-16 (below in own words).
export interface NaQiDir { palace: number; good: boolean; goodZh: string; badZh: string }
export interface NaQi { period: number; yuan: "上元" | "下元"; good: number[]; bad: number[]; pairs: [number, number][]; dirs: NaQiDir[] }

const MEANING: Record<number, [string, string]> = {
  1: ["人丁钱财两旺，聪明，利读书考试", "肾、膀胱、泌尿和生殖方面的毛病，耳朵和血的毛病，破财、失窃"],
  2: ["人丁钱财两旺，特别是房地产、土地和女性带来的财", "脾胃、皮肤的毛病，容易忧郁，人缘和信用变差"],
  3: ["人丁钱财两旺，升职、名气大", "肝的毛病，车祸、打架，名声受损"],
  4: ["人丁钱财两旺，出读书人，女性带财", "胆和神经方面的毛病，失眠、中风，感情混乱"],
  6: ["人丁钱财两旺，出领导和贵人，名气远扬", "头、骨、肺、心脏的毛病"],
  7: ["人丁钱财两旺，口才好，名利双收", "口腔、喉咙、肺和呼吸方面的毛病"],
  8: ["人丁钱财两旺，利房地产和不动产，出贤人", "鼻子、关节、结石、腰背和脾胃的毛病"],
  9: ["人丁钱财两旺，事业有成，知名度高", "心脏、血压、眼睛的毛病"],
};

export function sanYuanNaQi(period: number, year: number): NaQi {
  const upper = period < 5 || (period === 5 && year < 1954);
  const low = [1, 2, 3, 4], high = [6, 7, 8, 9];
  const good = upper ? low : high, bad = upper ? high : low;
  const pairs: [number, number][] = upper ? [[1, 4], [2, 3]] : [[6, 9], [7, 8]];
  const dirs = [1, 8, 3, 4, 9, 2, 7, 6].map((p) => ({ palace: p, good: good.includes(p), goodZh: MEANING[p][0], badZh: MEANING[p][1] }));
  return { period, yuan: upper ? "上元" : "下元", good, bad, pairs, dirs };
}

// 每月好日子布局 (owner 2027-01-01, the teacher's Life Momentum monthly 「好日子布局」).
//
// What the teacher does (Momentum recordings 2024-06, 2025-01, 2025-02 + 执行辅导日 Q&A): each month he gives one or two
// dates with a two-hour 時辰, a direction of the home, and three objects (pick any two, or all three). The objects are
// 「根據奇門盤裡面那個宮位有什麼符號」 (coach, 2025-02 执行辅导日): a 奇門 布局, not the yearly 飛星 布局, so it is short:
// at most about two weeks, put in place inside the given 時辰 (local time), meditate facing it.
//
// Decoded rule (this site, checked on every teacher sample we have, 9/9; the course does not spell it out):
//   the direction = the palace of that 時盤 holding a 吉門 (開 / 生 / 休) with a 天盤 奇 (丙 in all four samples),
//   the objects = the things the handout 奇門符號 (高级奇門會 奇門風水) lists for that palace's 九星, 八神 and 天盤干.
//   2024-06-28 巳 西南 開+丙 (天任 → 保險箱/一碗錢, 九天 → 飛機模型, 地盤壬 → 流水)
//   2025-01-19 午 西南 開+丙 (天心 → 圓鏡/燈, 勾陳 → 勾, 丙 → 燈)
//   2025-01-22 辰 北   開+丙 (天沖 → 花鼓/喇叭/鐵槌, 勾陳 → 勾/鑰匙扣, 丙 → 燈)
//   2025-02-22 未 西   生+丙 (天英 → 明星圖片, 朱雀 → 小鳥雕像, 丙 → 熱燈)
//   owner's 2026 screenshots (2027-01-01): 03-29 未 東南 休+丁 (天心 圓鏡, 勾陳 鎖匙勾, 丁 小蠟燭); 04-21 亥 東北 開+丙 (天沖 喇叭/花鼓,
//   勾陳 鑰匙勾, 丙 鹽晶燈); 04-26 辰 東 休+丁 (天任 大象, 九天 飛機, 丁 小蠟燭); 07-14 申 東 休+乙 (天心 圓鏡, 九地 地球儀, 乙 小植物);
//   07-23 子 (00:00-00:59) 北 開+丁 (天蓬 雨傘, 太陰 羽毛, 丁 香薰蠟燭). Also skipped: 宮迫 (none of the 9 palaces has it); when two palaces
//   qualify in the same hour the one with the better 九星 wins (3/3). Any 時辰 can be used, 亥 and 子 included.
// How he picks the DAY is not decodable: each month has 150-200 qualifying (day, hour, palace) candidates and none of 日盤, 月盤, 通書
// 建除/黃道, weekday or 值符/值使 separates his dates (checked 2027-01-01, data/private/teacher_qimen/monthly7.ts). So the portal
// lets a member enter the teacher's date + 時辰 (`layoutAt`) and our own day ranking is labelled as not the teacher's.
// How he ranks the candidate days is not known: the score below is 本站综合 (labelled on screen), tuned so the teacher's
// dates come out on top in those months. Objects are written in our own words; the handout text is not copied.
import { calculateQimenChart, type QimenPalace } from "./qimenChart";

export interface LayoutItem { key: string; zh: string; en: string; whyZh: string; whyEn: string }
export interface LayoutPick {
  date: string; weekday: number; hour: number; branch: string; dayGz: string; hourGz: string;
  palace: number; name: string; dir: string; door: string; star: string; god: string; heaven: string; earth: string;
  geju: string[]; score: number; stars: number;
  purposeZh: string; purposeEn: string; items: LayoutItem[]; terms: string;
}
export interface MonthlyLayout { year: number; month: number; picks: LayoutPick[]; more: LayoutPick[] }

const BRANCH = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
/** every 時辰 (the teacher also uses 亥 and 子); 子 = the day's own 00:00-00:59 (owner ruling, as in 每日通勝 and 擇日) */
// daytime first, so a tie keeps the easier hour
const HOURS = [7, 9, 11, 13, 15, 17, 19, 21, 5, 3, 1, 0];
/** start hour of a 時辰 branch: 子 0, 丑 1, 寅 3 … 亥 21 */
export const branchHour = (b: number) => (b === 0 ? 0 : b * 2 - 1);

const DOOR_SCORE: Record<string, number> = { 開: 3, 生: 3, 休: 2 };
const STEM_SCORE: Record<string, number> = { 丙: 3, 乙: 2, 丁: 2 };
const STAR_SCORE: Record<string, number> = { 天心: 2, 天任: 2, 天輔: 2, 天禽: 2, 天沖: 1, 天英: 0.5, 天蓬: -1, 天芮: -1, 天柱: -1 };
const GOD_SCORE: Record<string, number> = { 值符: 1, 九天: 1, 九地: 1, 太陰: 1, 六合: 1, 勾陳: 0.5, 朱雀: 0.5, 騰蛇: -1, 白虎: -1, 玄武: -1 };
const GOOD_GEJU = /遁$|飛鳥跌穴|青龍回首|玉女守門|得使|升殿|權怡|相佐/;
const BAD_GEJU = new Set(["青龍逃走", "白虎猖狂", "朱雀投江", "騰蛇夭矯", "太白入熒", "熒入太白", "宮迫"]);

const DOOR_PURPOSE: Record<string, [string, string]> = {
  開: ["啟動事業與財富：開新局、見客、談合作", "Start career and money moving: new openings, meeting clients, partnerships"],
  生: ["啟動財富與生意：進財、業績、新收入", "Start money moving: sales, income, new earnings"],
  休: ["啟動健康與人緣：身體休養、關係和順、得人幫助", "Start health and relationships moving: rest and recovery, smoother ties, support from others"],
};
const STAR_PURPOSE: Record<string, [string, string]> = {
  天心: ["健康調理、做決定", "health care, decisions"], 天任: ["穩穩存錢、置業", "steady savings, property"],
  天輔: ["學習、考試、文書", "study, exams, paperwork"], 天沖: ["行動快、衝業績", "fast action, pushing results"],
  天英: ["名聲、曝光、被看見", "reputation, visibility"], 天禽: ["穩定、做主", "stability, taking charge"],
  天蓬: ["大膽開拓（要守規矩）", "bold moves (stay within the rules)"], 天芮: ["耐心經營、照顧身體", "patient work, looking after health"],
  天柱: ["說話溝通（小心口舌）", "speaking and persuading (watch your words)"],
};

// Objects per symbol, own words after 奇門符號 (奇門風水, 高级奇門會) and 奇門風水講義 p.96 (九天 = 飛機), with the teacher's own
// choices from the samples first. A symbol with nothing suitable for a home (天禽: weapons) has no entry.
const OBJ: Record<string, Omit<LayoutItem, "key">> = {
  天心: { zh: "圓鏡（拳頭大小）", en: "A round mirror (fist-sized)", whyZh: "天心星代表光亮和明鏡：幫你看清方向、做對決定。", whyEn: "This star stands for light and clear sight: it helps you see the way and decide well." },
  天任: { zh: "大象擺件，或保險箱／一碗錢幣", en: "An elephant figure, or a safe / a bowl of coins", whyZh: "天任星像大山、倉庫：穩重可靠，把錢穩穩存住、慢慢累積。", whyEn: "This star is like a mountain or storehouse: steady, and money that stays and builds up." },
  天沖: { zh: "小花鼓或喇叭音響（小鈴也可以）", en: "A small drum or a speaker (a small bell also works)", whyZh: "天沖星像擊鼓、響鈴：把行動力和好消息「敲」出來。", whyEn: "This star is the beat of a drum or a ringing bell: it knocks action and good news into motion." },
  天輔: { zh: "筆筒或一盆小植物", en: "A pen holder or a small potted plant", whyZh: "天輔星代表筆、書信和花草：利學習、文書和慢慢成長。", whyEn: "This star stands for pens, letters and plants: good for study, paperwork and steady growth." },
  天英: { zh: "名人或偶像的圖片（一張你嚮往的照片）", en: "A picture of someone you look up to", whyZh: "天英星代表光彩和名聲：讓你被看見、有好名聲。", whyEn: "This star is brightness and reputation: it helps you be seen and well thought of." },
  天蓬: { zh: "一把雨傘（旁邊可加一杯清水）", en: "An umbrella (a glass of clean water beside it is fine)", whyZh: "天蓬星屬水，物件是傘：撐開保護，大膽時也有遮擋。", whyEn: "This is a water star and its object is an umbrella: cover and protection when you take bold steps." },
  天芮: { zh: "一個空盒子或一塊好看的布", en: "An empty box or a nice piece of cloth", whyZh: "天芮星代表箱子和布：先把空間準備好，耐心收成。", whyEn: "This star stands for boxes and cloth: make room first, then gather patiently." },
  天柱: { zh: "一個碗或小桶", en: "A bowl or a small pail", whyZh: "天柱星的物件是碗和桶：把機會接住。", whyEn: "This star's objects are bowls and pails: something to catch the chance." },
  值符: { zh: "一疊錢幣或珠寶首飾", en: "Coins or jewellery", whyZh: "值符是最尊貴的神，代表貴重物品：帶來貴人和份量。", whyEn: "This is the most noble spirit, standing for valuables: it brings helpers and weight." },
  九天: { zh: "飛機模型", en: "A model aeroplane", whyZh: "九天代表天空和飛行（講義以九天為飛機）：志向高、發展遠。", whyEn: "This spirit is the sky and flight (the course links it to aeroplanes): aim high, go far." },
  九地: { zh: "地球儀（或陶瓷罐）", en: "A globe (or a ceramic jar)", whyZh: "九地代表大地：把根基和成果穩穩守住。", whyEn: "This spirit is the earth itself: a firm base, and keeping what you gain." },
  太陰: { zh: "羽毛（或精緻的小擺件）", en: "A feather (or a fine small ornament)", whyZh: "太陰代表輕柔細緻的東西：暗中得助、心思細。", whyEn: "This spirit stands for soft, delicate things: quiet help and careful thinking." },
  六合: { zh: "心形擺件或一個漂亮的盒子", en: "A heart-shaped ornament or a nice box", whyZh: "六合代表合作和合約：利談成、人和。", whyEn: "This spirit is partnership and agreements: deals that close, people who get along." },
  勾陳: { zh: "掛勾或鑰匙扣", en: "A hook or a key ring", whyZh: "勾陳取「勾」的形：把機會和錢勾住、扣住。", whyEn: "This spirit takes the shape of a hook: it hooks and holds chances and money." },
  朱雀: { zh: "小鳥雕像（或音樂盒）", en: "A small bird figure (or a music box)", whyZh: "朱雀是鳥，代表聲音和消息：好消息傳出去、說話有人聽。", whyEn: "This spirit is a bird, the voice and news: good news travels and people listen." },
  騰蛇: { zh: "一條絲巾或項鍊（彎曲長形的東西）", en: "A silk scarf or a necklace (something long and curved)", whyZh: "騰蛇代表彎曲長形的東西：把關係串起來。", whyEn: "This spirit is anything long and curved: it links people together." },
  白虎: { zh: "汽車模型或飛機模型", en: "A model car or aeroplane", whyZh: "白虎的物件有車和飛機：利出行、行動快。", whyEn: "This spirit's objects include cars and planes: travel and quick moves." },
  玄武: { zh: "一個好看的瓶子或罐子", en: "A nice bottle or jar", whyZh: "玄武代表裝液體的容器：把流進來的守住（同時要守規矩、防小人）。", whyEn: "This spirit is a container for liquids: hold on to what flows in (and stay careful)." },
  乙: { zh: "一盆小植物或木雕藝術品", en: "A small potted plant or a wood carving", whyZh: "乙是花草和美麗的藝術品：人緣好、慢慢生長。", whyEn: "This stem is plants and pretty crafts: good relationships and growth." },
  丙: { zh: "一盞會發熱的燈，鹽晶燈最好（布局期間要開著）", en: "A lamp that gives off warmth, a salt lamp is best (keep it on)", whyZh: "丙是太陽和大火：燈亮著就是把能量點起來。", whyEn: "This stem is the sun: a lit, warm lamp switches the energy on." },
  丁: { zh: "小蠟燭或香薰蠟燭", en: "A small candle or a scented candle", whyZh: "丁是燭火和星光：照亮機會。", whyEn: "This stem is candlelight: it lights up chances." },
  戊: { zh: "陶瓷碗或瓷盆", en: "A ceramic bowl or pot", whyZh: "戊是陶瓷和大地：穩住根基。", whyEn: "This stem is pottery and the ground: a steady base." },
  己: { zh: "陶土工藝品", en: "A clay craft piece", whyZh: "己是泥土做的東西：把成果收好。", whyEn: "This stem is things made of clay: gather the results." },
  庚: { zh: "石頭擺件或汽車模型", en: "A stone ornament or a model car", whyZh: "庚是石頭和車：有力量、能推動。", whyEn: "This stem is stone and vehicles: strength to push forward." },
  辛: { zh: "保險箱或首飾", en: "A safe or jewellery", whyZh: "辛是貴重的小金屬物：錢財和珍貴的東西。", whyEn: "This stem is small precious metal things: money and valuables." },
  壬: { zh: "流水擺件（要開著讓水流動）", en: "A small water feature (keep the water flowing)", whyZh: "壬是流動的大水：財和人流動起來。", whyEn: "This stem is flowing water: money and people on the move." },
  癸: { zh: "一瓶清水", en: "A bottle of clean water", whyZh: "癸是細水：滋潤、慢慢進來。", whyEn: "This stem is gentle water: things trickle in." },
};

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function candidate(p: QimenPalace): string | null {
  if (p.n === 5 || !DOOR_SCORE[p.door]) return null;
  const qi = [p.heaven, p.heaven2].find((s) => s && STEM_SCORE[s]);
  if (!qi) return null;
  if (p.marks.some((m) => m === "空亡" || m === "入墓" || m === "擊刑" || m === "門迫") || p.geju.includes("宮迫")) return null;
  return qi;
}

function itemsOf(p: QimenPalace, qi: string): LayoutItem[] {
  const out: LayoutItem[] = [];
  for (const k of [p.star, p.god, qi, p.earth]) {
    if (out.length === 3) break;
    const o = OBJ[k];
    if (o && !out.some((x) => x.zh === o.zh)) out.push({ key: k, ...o });
  }
  return out;
}

/** the best 布局 palace of one 時辰 (start hour h), or null; stars are set by the caller */
function bestAt(year: number, month: number, d: number, h: number): LayoutPick | null {
  const dt = new Date(year, month - 1, d, h, 30);
  const c = calculateQimenChart(dt);
  if (c.geju.includes("五不遇時")) return null;
  let top: LayoutPick | null = null;
  for (const p of c.palaces) {
    const qi = candidate(p);
    if (!qi) continue;
    let s = DOOR_SCORE[p.door] + STEM_SCORE[qi] + (STAR_SCORE[p.star] ?? 0) + (GOD_SCORE[p.god] ?? 0);
    if (p.geju.some((g) => GOOD_GEJU.test(g))) s += 2;
    if (p.geju.includes("天遁")) s += 1; // 4 of the 9 teacher samples are 天遁 (丙 + 開門)
    s -= p.geju.filter((g) => BAD_GEJU.has(g)).length * 1.5;
    if (c.fuYin.door || c.fanYin.door) s -= 1;
    const items = itemsOf(p, qi);
    if (items.length < 2) continue;
    if (top && top.score >= s) continue;
    const sp = STAR_PURPOSE[p.star];
    top = {
      date: iso(year, month, d), weekday: dt.getDay(), hour: h, branch: BRANCH[((h + 1) / 2) % 12 | 0],
      dayGz: c.pillars.day, hourGz: c.pillars.hour,
      palace: p.n, name: p.name, dir: p.dir, door: p.door, star: p.star, god: p.god, heaven: qi, earth: p.earth,
      geju: p.geju, score: Math.round(s * 10) / 10, stars: 0,
      purposeZh: DOOR_PURPOSE[p.door][0] + (sp ? `；也利${sp[0]}` : ""),
      purposeEn: DOOR_PURPOSE[p.door][1] + (sp ? `; also ${sp[1]}` : ""),
      items,
      terms: `${c.ju.yinYang}${c.ju.ju}局 ${c.pillars.day}日 ${c.pillars.hour}時；${p.name}宮 ${p.door}門 ${p.star} ${p.god} 天盤${qi}/地盤${p.earth}${p.geju.length ? "；" + p.geju.join("、") : ""}`,
    };
  }
  return top;
}

/** a date + 時辰 the member got from the teacher: that hour's 布局 palace and objects (null = no palace qualifies) */
export function layoutAt(date: string, branch: number): LayoutPick | null {
  const [y, m, d] = date.split("-").map(Number);
  return bestAt(y, m, d, branchHour(branch));
}

export function monthlyLayout(year: number, month: number): MonthlyLayout {
  const days = new Date(year, month, 0).getDate();
  const best: LayoutPick[] = [];
  for (let d = 1; d <= days; d++) {
    let top: LayoutPick | null = null;
    for (const h of HOURS) {
      const t = bestAt(year, month, d, h);
      if (t && (!top || t.score > top.score)) top = t;
    }
    if (top) best.push(top);
  }
  best.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
  const max = best[0]?.score ?? 1;
  for (const b of best) b.stars = b.score >= max - 0.5 ? 5 : b.score >= max - 2 ? 4 : b.score >= max - 3.5 ? 3 : 2;
  // two dates, at least 4 days apart (the teacher gives one or two a month; one 布局 at a time, about two weeks each)
  const picks: LayoutPick[] = [];
  for (const b of best) {
    if (picks.length === 2) break;
    if (picks.every((p) => Math.abs(Date.parse(p.date) - Date.parse(b.date)) >= 4 * 864e5)) picks.push(b);
  }
  const more = best.filter((b) => !picks.includes(b)).slice(0, 8).sort((a, b) => a.date.localeCompare(b.date));
  return { year, month, picks: picks.sort((a, b) => a.date.localeCompare(b.date)), more };
}

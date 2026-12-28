// English wording for 八字 / 風水 terms (owner 2026-12-28: English must read naturally, not word for word).
// Rule of thumb: say what the term DOES for the person in plain words; add the pinyin only where a reader
// may meet the word elsewhere (e.g. "Yong Shen"). One place for every term, so all screens agree.
// The worker has the same list (worker/src/lib/glossary.ts) for the text it writes.
import { isEn } from "./i18n";

export const ELEMENT_EN: Record<string, string> = { 木: "Wood", 火: "Fire", 土: "Earth", 金: "Metal", 水: "Water" };

/** Lucky colours per element, as people would name them. */
export const COLOUR_EN: Record<string, string> = { 木: "green", 火: "red", 土: "yellow", 金: "white", 水: "black/blue" };

export const DIR_EN: Record<string, string> = {
  北: "North", 南: "South", 東: "East", 东: "East", 西: "West",
  東北: "Northeast", 东北: "Northeast", 西北: "Northwest", 東南: "Southeast", 东南: "Southeast", 西南: "Southwest",
  中: "Centre", 中宮: "Centre", 中宫: "Centre",
};

/** Heavenly stems / earthly branches: pinyin, with the branch's animal. */
export const STEM_EN: Record<string, string> = { 甲: "Jia", 乙: "Yi", 丙: "Bing", 丁: "Ding", 戊: "Wu", 己: "Ji", 庚: "Geng", 辛: "Xin", 壬: "Ren", 癸: "Gui" };
export const BRANCH_EN: Record<string, string> = { 子: "Zi", 丑: "Chou", 寅: "Yin", 卯: "Mao", 辰: "Chen", 巳: "Si", 午: "Wu", 未: "Wei", 申: "Shen", 酉: "You", 戌: "Xu", 亥: "Hai" };
export const ANIMAL_EN: Record<string, string> = { 子: "Rat", 丑: "Ox", 寅: "Tiger", 卯: "Rabbit", 辰: "Dragon", 巳: "Snake", 午: "Horse", 未: "Goat", 申: "Monkey", 酉: "Rooster", 戌: "Dog", 亥: "Pig" };

/** Flying stars 一白…九紫 by number. */
export const STAR_EN: Record<number, string> = {
  1: "1 White (career)", 2: "2 Black (illness)", 3: "3 Jade (arguments)", 4: "4 Green (study)", 5: "5 Yellow (misfortune)",
  6: "6 White (authority)", 7: "7 Red (loss)", 8: "8 White (wealth)", 9: "9 Purple (celebration)",
};

/** 八宅 stars: what each direction does for you. */
export const MANSION_EN: Record<string, string> = {
  生氣: "Prosperity", 生气: "Prosperity", 天醫: "Health", 天医: "Health", 延年: "Relationships", 伏位: "Stability",
  禍害: "Harmful", 祸害: "Harmful", 六煞: "Disputes & Entanglements", 五鬼: "Quarrels", 絕命: "Total loss", 绝命: "Total loss",
};

/** 十神 grouped as the portal's plain families. */
export const TEN_GOD_EN: Record<string, string> = {
  比肩: "Peer", 劫財: "Rival", 劫财: "Rival", 食神: "Talent", 傷官: "Rebel", 伤官: "Rebel",
  正財: "Steady wealth", 正财: "Steady wealth", 偏財: "Windfall wealth", 偏财: "Windfall wealth",
  正官: "Authority", 七殺: "Pressure", 七杀: "Pressure", 正印: "Support", 偏印: "Insight",
};

/** 十二長生: the twelve life stages of the day master on a branch. */
export const STAGE_EN: Record<string, string> = {
  長生: "Birth", 长生: "Birth", 沐浴: "Bath", 冠帶: "Coming of age", 冠带: "Coming of age", 臨官: "Career start", 临官: "Career start",
  帝旺: "Peak", 衰: "Decline", 病: "Sickness", 死: "Death", 墓: "Storehouse", 絕: "Ending", 绝: "Ending", 胎: "Conception", 養: "Nurture", 养: "Nurture",
  四旺運: "strong phase", 四平運: "middle phase", 四低運: "low phase",
};

/** 神煞 (symbolic stars), named the way English BaZi books usually call them. */
export const SHENSHA_EN: Record<string, string> = {
  天乙貴人: "Nobleman", 天德貴人: "Heavenly Virtue", 月德貴人: "Monthly Virtue", 天德合: "Heavenly Virtue pair", 月德合: "Monthly Virtue pair",
  太極貴人: "Tai Ji Nobleman", 文昌: "Study Star", 學堂: "Learning Hall", 金輿: "Golden Carriage", 祿神: "Prosperity Star", 福星貴: "Fortune Star",
  天醫: "Heavenly Doctor", 將星: "General Star", 金匱: "Treasure Chest", 進神: "Advancing Star", 六秀: "Six Elegance", 十靈: "Ten Spirits",
  三奇貴格: "Three Wonders", 金神貴: "Golden Spirit", 天赦貴: "Heavenly Pardon", 紅鸞: "Red Phoenix", 天喜: "Happiness Star", 學士: "Scholar Star",
  龍德: "Dragon Virtue", 羊刃: "Goat Blade", 飛刃: "Flying Blade", 流霞: "Flowing Mist", 年血刃: "Blood Blade", 日血刃: "Blood Blade", 血刃: "Blood Blade",
  喪門: "Mourning Door", 元辰: "Restless Star", 劫煞: "Robbery Star", 亡神: "Loss Star", 孤辰: "Lonely Star", 寡宿: "Lonely Star",
  勾絞: "Entanglement Star", 隔角: "Barrier Star", 十惡大敗: "Ten Wicked Days", 陰差陽錯: "Yin-Yang Mismatch", 九丑: "Nine Ugly", 八專: "Eight Exclusives",
  華蓋: "Canopy Star", 驛馬: "Travel Star", 紅艷: "Charm Star", 日桃花: "Peach Blossom", 年桃花: "Peach Blossom", 桃花: "Peach Blossom",
  魁罡: "Kui Gang", 陰陽煞: "Yin-Yang Star", 貴人: "Nobleman",
};

/** Body strength and patterns, said plainly. */
export const STRENGTH_EN: Record<string, string> = {
  身強: "Strong self", 身强: "Strong self", 身弱: "Weak self", 從強: "Very strong self (go with it)", 从强: "Very strong self (go with it)",
  從弱: "Very weak self (go with the flow)", 从弱: "Very weak self (go with the flow)",
};

export const GENDER_EN = (isMale: boolean) => (isMale ? "Male" : "Female");

/** A 干支 pair as "Jia-Zi (Wood Rat)"-style text; falls back to the original if unknown. */
const STEM_ELEMENT: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
export function ganzhiEn(gz: string): string {
  if (gz.length !== 2 || !STEM_EN[gz[0]] || !BRANCH_EN[gz[1]]) return gz;
  return `${STEM_EN[gz[0]]}-${BRANCH_EN[gz[1]]} (${ELEMENT_EN[STEM_ELEMENT[gz[0]]]} ${ANIMAL_EN[gz[1]]})`;
}

/** Look a term up in one of the maps above in English mode; otherwise return it unchanged. */
export function term(map: Record<string, string>, zh: string): string {
  return isEn ? map[zh] ?? zh : zh;
}

/** A Chinese direction (or two run together, e.g. 南北) in English: 西南 → Southwest, 南北 → South and North. */
export function dirEn(s: string): string {
  if (!s) return s;
  if (DIR_EN[s]) return DIR_EN[s];
  const parts = [...s].map((c) => DIR_EN[c] ?? c);
  return parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts[0];
}

export const STAR_NAME_EN: Record<string, string> = {
  一白: "1 White", 二黑: "2 Black", 三碧: "3 Jade", 四綠: "4 Green", 四绿: "4 Green", 五黃: "5 Yellow", 五黄: "5 Yellow",
  六白: "6 White", 七赤: "7 Red", 八白: "8 White", 九紫: "9 Purple",
};
export const TRIGRAM_EN: Record<string, string> = { 坎: "Kan", 坤: "Kun", 震: "Zhen", 巽: "Xun", 乾: "Qian", 兌: "Dui", 兑: "Dui", 離: "Li", 离: "Li", 艮: "Gen" };
/** 命卦 name like 九紫離命 → "9 (Purple Life Star · Li)" (owner 2026-12-28: 命卦 = "Profile Type", e.g.
 *  "Profile Type: 1 (White Life Star · Kan)"; never "life gua"). */
export function guaEn(name: string): string {
  const star = STAR_NAME_EN[name.slice(0, 2)];
  const tri = TRIGRAM_EN[name[2]];
  if (!star || !tri) return name;
  const [num, ...colour] = star.split(" ");
  return `${num} (${colour.join(" ")} Life Star · ${tri})`;
}
/** What the year's bad influences bring (owner wording 2026-12-28). */
export const MARK_MEANING_EN: Record<string, string> = {
  "Three Killings": "theft, disaster, injury, financial loss",
  "Year Breaker": "wealth loss, obstacles, illness",
};
export const TAI_SUI_LEVEL_EN: Record<string, string> = { 嚴重太歲: "serious Tai Sui clash", 重太歲: "strong Tai Sui clash", 犯太歲: "Tai Sui clash" };
export const AREA_EN: Record<string, string> = {
  "投資/子女/下屬": "investments, children and staff", "自己/配偶": "yourself and your partner",
  "事業/同事/公司": "career, colleagues and work", "社會/朋友": "friends and social life",
};

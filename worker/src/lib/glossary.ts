// English wording for terms in worker-written text (owner 2026-12-28: natural English, not word for word).
// Keep in step with portal/src/lib/glossary.ts.

export const ELEMENT_EN: Record<string, string> = { 木: "Wood", 火: "Fire", 土: "Earth", 金: "Metal", 水: "Water" };
export const COLOUR_EN: Record<string, string> = { 木: "green", 火: "red", 土: "yellow", 金: "white", 水: "black/blue" };

export const DIR_EN: Record<string, string> = {
  北: "North", 南: "South", 東: "East", 东: "East", 西: "West",
  東北: "Northeast", 东北: "Northeast", 西北: "Northwest", 東南: "Southeast", 东南: "Southeast", 西南: "Southwest",
  中宮: "Centre", 中宫: "Centre", 中: "Centre",
};

export const STEM_EN: Record<string, string> = { 甲: "Jia", 乙: "Yi", 丙: "Bing", 丁: "Ding", 戊: "Wu", 己: "Ji", 庚: "Geng", 辛: "Xin", 壬: "Ren", 癸: "Gui" };
export const BRANCH_EN: Record<string, string> = { 子: "Zi", 丑: "Chou", 寅: "Yin", 卯: "Mao", 辰: "Chen", 巳: "Si", 午: "Wu", 未: "Wei", 申: "Shen", 酉: "You", 戌: "Xu", 亥: "Hai" };
export const ANIMAL_EN: Record<string, string> = { 子: "Rat", 丑: "Ox", 寅: "Tiger", 卯: "Rabbit", 辰: "Dragon", 巳: "Snake", 午: "Horse", 未: "Goat", 申: "Monkey", 酉: "Rooster", 戌: "Dog", 亥: "Pig" };
const STEM_ELEMENT: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };

/** 丁未 → "Ding-Wei (Fire Goat)". */
export function ganzhiEn(gz: string): string {
  if (gz.length !== 2 || !STEM_EN[gz[0]] || !BRANCH_EN[gz[1]]) return gz;
  return `${STEM_EN[gz[0]]}-${BRANCH_EN[gz[1]]} (${ELEMENT_EN[STEM_ELEMENT[gz[0]]]} ${ANIMAL_EN[gz[1]]})`;
}

/** Flying stars by their Chinese name. */
export const STAR_NAME_EN: Record<string, string> = {
  一白: "1 White", 二黑: "2 Black", 三碧: "3 Jade", 四綠: "4 Green", 五黃: "5 Yellow", 六白: "6 White", 七赤: "7 Red", 八白: "8 White", 九紫: "9 Purple",
};

/** 命卦 trigram → English name (the 命卦 itself is called "Profile Type", owner 2026-12-28). */
export const TRIGRAM_EN: Record<string, string> = { 坎: "Kan", 坤: "Kun", 震: "Zhen", 巽: "Xun", 乾: "Qian", 兌: "Dui", 離: "Li", 艮: "Gen" };

/** 八宅 stars: what the direction does for you. */
export const MANSION_EN: Record<string, string> = {
  生氣: "Prosperity", 天醫: "Health", 延年: "Relationships", 伏位: "Stability",
  禍害: "Harmful", 六煞: "Disputes & Entanglements", 五鬼: "Quarrels", 絕命: "Total loss",
};

export const TEN_GOD_EN: Record<string, string> = {
  比肩: "Peer", 劫財: "Rival", 食神: "Talent", 傷官: "Rebel", 正財: "Steady wealth", 偏財: "Windfall wealth",
  正官: "Authority", 七殺: "Pressure", 正印: "Support", 偏印: "Insight",
};

/** 本命 day types from dailyCalendar (label = tags + 日, or 冲日/三杀日/三刑日/平日). */
export const DAY_TAG_EN: Record<string, string> = { 旺财: "money", 人缘: "people", 贵人: "helpful contacts", 健康: "health" };
export function dayLabelEn(label: string): string {
  if (label === "平日") return "Ordinary day";
  if (label === "冲日") return "Clash day";
  if (label === "天克地冲日") return "Full clash day";
  if (label === "三杀日") return "Three Killings day";
  if (label === "三刑日") return "Punishment day";
  const tags = Object.keys(DAY_TAG_EN).filter((t) => label.includes(t)).map((t) => DAY_TAG_EN[t]);
  return tags.length ? `Good for ${tags.join(" & ")}` : label;
}

export const TAI_SUI_LEVEL_EN: Record<string, string> = { 嚴重太歲: "a serious clash with the Tai Sui", 重太歲: "a strong clash with the Tai Sui", 犯太歲: "a clash with the Tai Sui" };
export const PILLAR_AREA_EN: Record<string, string> = { 時: "investments, children and staff", 日: "yourself and your partner", 月: "career, colleagues and your company", 年: "friends and your social life" };

// Owner wording 2026-12-29.
export const PERSONALITY_EN: Record<string, string> = { 執行型: "Executional", 經營型: "Business-oriented", 創作型: "Creative", 智慧型: "Intellectual", 管理型: "Managerial" };
export const FAMILY_EN: Record<string, string> = { 財星: "wealth stars", 比劫: "friends and peers", 食傷: "talent and expression", 印星: "support and learning" };
/** How money tends to come, by the 財富能量 family (plain sentence ending). */
export const WEALTH_WAY_EN: Record<string, string> = {
  財星: "through your own work, deals and managing money well",
  比劫: "through friends, partners and teamwork rather than going it alone",
};

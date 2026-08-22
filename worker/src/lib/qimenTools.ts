// 奇門排盤 tab — first tools built from the 2026-07-28 奇門遁甲 corpus review
// (Docs/previews/qimen_review_2026-07-28.html). Scope deliberately limited to what that
// review confirmed with a clean, unambiguous source — the full from-scratch chart
// construction (定局/排地盤/排八神/排八門, i.e. 奇門排盤8大步驟) is NOT built here: the
// 節氣→局數 lookup table is OCR-garbled in the one source found, and the step-by-step
// placement diagrams in the same handout are also garbled, so there is no clean way to
// self-verify a full implementation yet. Building it anyway risks exactly the "confidently
// wrong output" this project's sourcing discipline exists to prevent — see
// Docs/documentation.html handover for the up-to-date blocker list rather than guessing.
// What IS shipped below are the pieces that have a clean, unambiguous, standalone source.
import { Solar } from "lunar-javascript";

// 驛馬星 (Travelling-Horse Star) by day branch, incl. QiMen's own compass-direction
// reading (BaZi's 個人吉方 uses the same 三合 grouping for the branch-to-branch mapping,
// but not the compass direction below — that half is QiMen-specific).
// Source: 高级奇門策略2023.pdf page 358, 371 (both worked examples agree).
const SAN_HE_GROUP: Record<string, string> = {
  申: "申子辰", 子: "申子辰", 辰: "申子辰",
  寅: "寅午戌", 午: "寅午戌", 戌: "寅午戌",
  巳: "巳酉丑", 酉: "巳酉丑", 丑: "巳酉丑",
  亥: "亥卯未", 卯: "亥卯未", 未: "亥卯未",
};
const YI_MA_BRANCH: Record<string, string> = { 申子辰: "寅", 寅午戌: "申", 巳酉丑: "亥", 亥卯未: "巳" };
const YI_MA_DIRECTION: Record<string, string> = { 申子辰: "東北", 寅午戌: "西南", 巳酉丑: "西北", 亥卯未: "東南" };

export interface YiMaResult {
  dayBranch: string;
  yiMaBranch: string;
  direction: string;
}

export function calculateQimenYiMa(dayBranch: string): YiMaResult {
  const group = SAN_HE_GROUP[dayBranch];
  if (!group) throw new Error(`unrecognized branch: ${dayBranch}`);
  return { dayBranch, yiMaBranch: YI_MA_BRANCH[group], direction: YI_MA_DIRECTION[group] };
}

// 五陽時／五陰時主客判斷 (Host/Guest Timing Rule) — 甲乙丙丁戊(五陽時)＝利為客，
// 己庚辛壬癸(五陰時)＝利為主。Quoting《煙波釣叟歌》.
// Source: 高级奇門策略2023.pdf page 138, 171.
const YANG_STEMS = new Set(["甲", "乙", "丙", "丁", "戊"]);

export interface HostGuestResult {
  hourStem: string;
  hourBranch: string;
  isYangShi: boolean;
  favors: "客" | "主";
}

export function calculateHostGuest(dt: Date): HostGuestResult {
  const solar = Solar.fromYmdHms(dt.getFullYear(), dt.getMonth() + 1, dt.getDate(), dt.getHours(), dt.getMinutes(), 0);
  const timePillar: string = solar.getLunar().getEightChar().getTime();
  const hourStem = timePillar[0];
  const hourBranch = timePillar[1];
  const isYangShi = YANG_STEMS.has(hourStem);
  return { hourStem, hourBranch, isYangShi, favors: isYangShi ? "客" : "主" };
}

// 六步驟框架 (The Teacher's Own Six-Step Application Method) — content/reference only,
// not a calculator. Stated verbatim in two independent recordings — see the exact citations
// on each step. Meant to ground chat answers and orient this tab's future roadmap, the same
// role 個人資料/命理宮位 profile content plays in 八字全解.
export interface QimenFrameworkStep {
  step: string;
  label: string;
  description: string;
  citation: string;
}

export const QIMEN_SIX_STEPS: QimenFrameworkStep[] = [
  { step: "盤算", label: "Assess the odds", description: "先起一個奇門預測盤，看這件事本身的勝算高不高，值不值得做。", citation: "高级奇門策略 Day 1 AM.mkv ts=02:12:04" },
  { step: "策劃", label: "Plan", description: "根據盤算的結果，決定要不要做、以及該怎麼做。", citation: "奇門遁甲預測班 Day 4.mkv ts=02:56:12" },
  { step: "清局", label: "Clear the pattern", description: "屬於奇門風水的化解範疇——處理事件與居住/辦公空間之間的「時空重疊」，屬於象徵性的擺放/移除/替換，一次最多動3個宮位。", citation: "奇門風水 Day 1.mkv ts=00:16:04 · 奇門風水講義.pdf page 130" },
  { step: "定神", label: "Ground in the natal chart", description: "回到當事人自己的奇門命理（命盤），讓判斷有個人化的根據，而不只是單一事件盤。", citation: "高级奇門策略 Day 1 PM.mkv ts=01:05:55" },
  { step: "戰略", label: "Strategy", description: "借用兵家奇門／百戰奇略的軍事謀略思維，作為行動策略的參考框架。", citation: "高级奇門策略 Day 1 AM.mkv ts≈02:36:42" },
  { step: "出擊", label: "Execute", description: "挑選盤面顯示有利的時間點，實際行動。", citation: "高级奇門策略 Day 1 AM.mkv ts=02:12:04" },
];

// 八神 (Eight Spirits) 吉凶屬性 — profile reference content, used once a chart's spirit
// placements are known (from any external/manual source) to look up what each spirit means.
// Source: 高级奇門策略2023.pdf page 117, 129 · 講義 - 奇門命理2022-2.pdf page 128.
export interface SpiritProfile {
  name: string;
  isGood: boolean;
  meaning: string;
}

export const EIGHT_SPIRITS: SpiritProfile[] = [
  { name: "值符", isGood: true, meaning: "諸神之首，代表當令、主導、貴人——吉神，宜主動出擊。" },
  { name: "騰蛇", isGood: false, meaning: "主虛驚、怪異、糾纏不清之事，宜小心求證，勿輕信表象。" },
  { name: "太陰", isGood: true, meaning: "主陰柔、隱密、暗中相助，宜低調行事、暗中布局。" },
  { name: "六合", isGood: true, meaning: "主和合、婚姻、合作，宜洽談、締結關係。" },
  { name: "勾陳", isGood: false, meaning: "主牽扯、糾紛、拖延，宜留意官司/債務糾葛。" },
  { name: "朱雀", isGood: false, meaning: "主口舌、文書、是非，宜留意言語與合約糾紛。" },
  { name: "九地", isGood: true, meaning: "主安穩、藏守、根基，宜固守、置產、扎根。" },
  { name: "九天", isGood: true, meaning: "主高遠、擴張、聲勢，宜對外拓展、遠行、宣傳。" },
];

// 九星 (Nine Stars) 象義 — same role as 八神 above, distinct table from FengShui's
// eightMansionsReference.ts NINE_STARS (that one is the classical 八宅 nine stars; this is
// QiMen's own nine stars, named differently and carrying a different meaning).
// Source: 奇門預測2022.pdf page 154, 160, 164, 166 (天任/天英/天禽/天柱 profiles confirmed;
// the other 5 stars' profile text was not extracted in this pass).
export const QIMEN_NINE_STARS: Record<string, { isGood: boolean; meaning: string }> = {
  天蓬: { isGood: false, meaning: "主盜、暗昧、奔波，五行屬水。" },
  天任: { isGood: true, meaning: "主穩重、承擔、厚實，宜託付重任、置產。" },
  天沖: { isGood: true, meaning: "主衝勁、開拓、行動力，宜主動出擊、開展新局。" },
  天輔: { isGood: true, meaning: "主文教、輔佐、名聲，宜學習、諮詢、借助他人之力。" },
  天禽: { isGood: true, meaning: "主居中調和、統籌，五行屬土，位居中宮。" },
  天心: { isGood: true, meaning: "主醫藥、決策、貴人，宜求醫、決斷大事。" },
  天柱: { isGood: false, meaning: "主破敗、口舌、阻滯，宜謹慎行事、避免衝突。" },
  天英: { isGood: false, meaning: "主浮躁、文書是非、易見血光，宜冷靜、避免倉促決定。" },
};

// 兵家奇門 · 百戰奇略 — a handful of real, exact-cited vignettes (out of ~100 in the
// source), used as chat-grounding content for the 戰略 step. Only ~20 of ~100 were sampled
// in the 2026-07-28 research pass; more can be added once a deeper pass is done.
export interface StrategyVignette {
  name: string;
  gloss: string;
}

export const STRATEGY_VIGNETTES: StrategyVignette[] = [
  { name: "計戰", gloss: "行動前先謀劃周全，不打無準備之仗——對應現代的商業計畫與風險評估。" },
  { name: "謀戰", gloss: "以智取勝於以力取勝，重視資訊與判斷——對應現代的市場情報與策略分析。" },
  { name: "間戰", gloss: "善用第三方情報來源，知己知彼——對應現代的市場調查與競品分析。" },
  { name: "選戰", gloss: "用人得當，把對的人放在對的位置——對應現代的人才選用與團隊組建。" },
  { name: "威戰", gloss: "先聲奪人，以氣勢與聲量取得談判優勢——對應現代的品牌聲量與談判策略。" },
];

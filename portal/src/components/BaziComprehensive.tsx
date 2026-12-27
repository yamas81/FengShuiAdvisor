import YearPicker from "./YearPicker";
import { currentLiuNianYear } from "../lib/liuNian";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  getBaziComprehensive,
  getLuckCycles,
  getYearlyFortune,
  getWealthAnalysis,
  getBaziExplain,
  type BaziExplainTopic,
  type BaziComprehensiveResponse,
  type FamilyMember,
  type Pillar,
  type LuckHalf,
  type SpecialPattern,
  type DayMasterStrengthResult,
  type LifeGridYear,
  type LuckCyclesResponse,
  type YearlyFortuneResponse,
  type WealthAnalysisResponse,
  type AdjacentRelation,
  type AdjacentRelationType,
  type GroupRelation,
  type PillarPair,
  type ShenshaHit,
  type LifeCurveSegment,
} from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { simplify } from "../lib/simplify";
import { StepHead, ScoreTile } from "./GLayout";

// 天干/地支五行 (classical, public-domain lookup) — same tables as PersonalDirections.tsx's
// 八字圖表 card, duplicated here rather than shared since this project's convention is small
// per-component lookup tables.
const STEM_ELEMENT: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const BRANCH_ELEMENT: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};
const WUXING_BG: Record<string, string> = {
  木: "bg-jade", 火: "bg-seal", 土: "bg-amber-600", 金: "bg-gold", 水: "bg-sky-600",
};
// 十神運 — 21天創造財富 讲义 bzday20 p.12: 「啟動八字的好運氣」 (what each 運 is good for) and the
// 「負面的歹運基因」 (what goes wrong when that 十神 is unfavourable), in plain words.
const LUCK_GOD_GOOD: Record<string, string> = {
  比肩: "加強人脈——多交朋友、和同伴合作", 劫財: "擴展圈子——認識新朋友、走出舒適圈", 食神: "發揮才能——把專長表現出來，也懂得享受生活",
  傷官: "創新改革——敢於改變、嘗試新做法", 正官: "管理執行——按規矩做事、承擔責任，利升職", 七殺: "開創行動——主動出擊、開創新局面",
  正財: "理財管理——穩定賺錢、好好管錢", 偏財: "企劃商機——留意商機與投資機會", 正印: "進修學習——讀書、考證照、充實自己",
  偏印: "研究專業——鑽研專業、學一門獨特技能",
};
const LUCK_GOD_BAD: Record<string, string> = {
  比肩: "破財、遇到小人", 劫財: "破財、桃花糾紛", 食神: "沉迷享樂、提不起勁", 傷官: "官非、口舌是非", 正官: "壓力大、小是非",
  七殺: "官非、意外", 正財: "破財、損名聲", 偏財: "沉迷酒色、破大財", 正印: "損名聲、心情憂鬱", 偏印: "心情憂鬱、變得孤僻",
};

// Plain names for the 年度分析 chips (technical names stay in the small 「術語」 line).
const HEALTH_PLAIN_NAME: Record<string, string> = {
  印攻: "能量過盛", 泄身: "體力透支", 凶運: "運勢偏弱", 搖動: "變動大", 納音: "流年不利", 破格: "助力被破",
  太歲: "犯太歲", 官攻: "壓力大", 殺攻: "衝擊大", 忌攻: "逆勢之年",
};
const BLOOD_PLAIN_NAME: Record<string, string> = {
  三刑: "碰撞手術", 自刑: "自己受傷", 七殺: "衝擊意外", 羊刃: "刀傷急躁", 飛刃: "意外見血", 血刃: "小傷見血",
};
const FAMILY_KIND_PLAIN: Record<string, string> = {
  合: "互相牽絆較多（可能更親近、合作，也可能被拖累）", 沖: "容易有變動、分隔兩地或爭執", 刑: "容易有摩擦、口角或糾紛",
  害: "容易暗中不和、互相誤會", 剋: "對方較辛苦、壓力大，要多關心",
};
function plainFamily(liuQin: string[]): { who: string; text: string }[] {
  // "父母被沖被刑" → 父母：容易有變動…；容易有摩擦… — people with the same kinds are merged.
  const byKinds = new Map<string, string[]>();
  for (const item of liuQin) {
    const [who, ...kinds] = item.split("被");
    const k = kinds.join("、");
    byKinds.set(k, [...(byKinds.get(k) ?? []), who]);
  }
  return [...byKinds.entries()].map(([k, whos]) => ({
    who: whos.join("、"),
    text: k.split("、").map((x) => FAMILY_KIND_PLAIN[x] ?? x).join("；"),
  }));
}
const AREA_OF_POS: Record<string, string> = { 年: "社會、朋友", 月: "事業、工作", 日: "自己、配偶", 時: "子女、下屬、投資" };
const AREA_KIND_PLAIN: Record<string, string> = { 合: "有牽連、合作或牽絆", 沖: "有變動", 刑: "有摩擦", 害: "暗中不順", 剋: "受壓", 暗合: "私下的往來" };
function plainAreas(relations: string[]): { area: string; text: string }[] {
  const byArea = new Map<string, string[]>();
  for (const r of relations) {
    const pos = r[0];
    const kind = r.includes("暗合") ? "暗合" : r.slice(r.indexOf("被") + 1);
    const area = AREA_OF_POS[pos];
    if (!area || !AREA_KIND_PLAIN[kind]) continue;
    const list = byArea.get(area) ?? [];
    if (!list.includes(AREA_KIND_PLAIN[kind])) list.push(AREA_KIND_PLAIN[kind]);
    byArea.set(area, list);
  }
  return [...byArea.entries()].map(([area, t]) => ({ area, text: t.join("、") }));
}
// Year 神煞 in plain words (what it means when the star arrives in that year).
const SHENSHA_YEAR_TONE: Record<string, "吉" | "凶" | "中"> = {
  天乙貴人: "吉", 文昌: "吉", 祿神: "吉", 學堂: "吉", 金輿: "吉", 將星: "吉", 金匱: "吉", 紅鸞: "吉", 天喜: "吉", 太極貴人: "吉", 學士: "吉", 龍德: "吉",
  日血刃: "凶", 喪門: "凶",
  羊刃: "凶", 飛刃: "凶", 流霞: "凶", 劫煞: "凶", 亡神: "凶", 孤辰: "凶", 寡宿: "凶", 勾絞: "凶", 年血刃: "凶", 隔角: "凶", 元辰: "凶",
  紅艷: "中", 華蓋: "中", 驛馬: "中", 日桃花: "中", 年桃花: "中",
};
const YEAR_SHENSHA_PLAIN: Record<string, string> = {
  天乙貴人: "天乙貴人：這年容易遇到貴人相助，遇到難題較易逢凶化吉。",
  文昌: "文昌：利讀書、考試、寫作與需要動腦的工作。",
  祿神: "祿神：工作與收入較穩定，衣食無憂。",
  學堂: "學堂：適合進修、學新東西，學習效果好。",
  金輿: "金輿：生活較舒適，有福氣，也利感情與家庭。",
  將星: "將星：有表現、帶領別人的機會，容易被看重。",
  金匱: "金匱：利理財、管錢，財務上較有收穫。",
  紅鸞: "紅鸞：感情運旺，單身者容易有戀情，有伴者利婚事。",
  天喜: "天喜：容易有值得慶祝的喜事。",
  太極貴人: "太極貴人：有貴人與好運，利學術、研究與靈感。",
  羊刃: "羊刃：脾氣較急、衝動，要注意刀傷、手術與意外。",
  飛刃: "飛刃：要注意意外、見血與破財，出入小心。",
  流霞: "流霞：注意口角、交通與血光；女性留意孕產安全。",
  劫煞: "劫煞：容易有是非或破財，錢財與人事都要謹慎。",
  亡神: "亡神：心事較多、容易想太多，處事要光明坦白。",
  孤辰: "孤辰：這年較容易感到孤單，多與家人朋友互動。",
  寡宿: "寡宿：這年較容易感到孤單，感情要多溝通。",
  勾絞: "勾絞：容易被是非、口舌或合約糾紛牽連，簽約要小心。",
  年血刃: "血刃：容易有小傷、開刀或見血，注意安全。",
  隔角: "隔角：注意官非、糾紛，凡事守法守規矩。",
  元辰: "元辰：這年心情或運勢容易起伏、不順心，宜低調穩守。",
  學士: "學士：利讀書、進修與考試，學習有成。",
  龍德: "龍德：這年凡事較平順，遇到難題也較易逢凶化吉。",
  日血刃: "血刃：容易有小傷、開刀或見血，注意安全。",
  喪門: "喪門：盡量少去喪事、探病場合；凡事較易不順或損財，宜謹慎。",
  紅艷: "紅艷：人緣與魅力提升，異性緣好，但感情上要守分寸。",
  華蓋: "華蓋：思考深入，適合進修、研究或藝術，但較容易感到孤單。",
  驛馬: "驛馬：這年多奔波、出差或搬遷，有變動也有機會。",
  日桃花: "桃花：人緣好、異性緣旺，社交機會多。",
  年桃花: "桃花：人緣好、異性緣旺，社交機會多。",
};
// Per-year 健康關 (7 大凶局) and 血光, in plain words — shown on tap in the 流年太岁 year panel.
const YEAR_HEALTH_PLAIN: Record<string, string> = {
  印攻: "你本身能量已經很足，這年又再「加料」，就像吃太飽一樣，身體容易負荷過重。少熬夜、別過勞，多運動幫身體「消化」。",
  泄身: "你本身能量偏弱，這年又要大量付出，就像手機一直耗電，體力精神容易透支。記得多休息、量力而為。",
  凶運: "這幾年的大環境（大運）和這一年本身都對你不太有利，像逆風騎車。健康要多照顧，重大決定宜保守。",
  搖動: "這年對你八字的各方面都有衝擊，生活變動較多，心情與身體容易不穩，盡量保持作息規律。",
  納音: "這年的整體氣場和你不太合拍，身體容易小毛病多，要多留意健康。",
  破格: "平時最能幫你的那股力量，這年被打擊、變弱了，助力少了，身體也較容易出狀況。",
  太歲: "這年犯太歲，俗稱「太歲當頭」，健康與運勢都容易起伏，凡事多留意、低調一點。",
  官攻: "這年工作、責任或規矩帶來的壓力較大，容易累，要懂得放鬆，照顧好身體。",
  殺攻: "這年外來的壓力和衝擊比較猛烈，容易累也容易出意外，健康與安全都要多注意。",
  忌攻: "你的命格走的是一個很鮮明的方向，這年來的力量剛好和它相反，像逆水行舟，身體和運勢都容易失衡。凡事穩一點，照顧好健康。",
};
const YEAR_BLOOD_PLAIN: Record<string, string> = {
  三刑: "這年容易有碰撞、跌傷或需要動手術之類的事，開車、運動、做粗重工作要小心。",
  自刑: "這年容易自己不小心弄傷自己，例如切到手、扭傷，做事放慢一點。",
  七殺: "這年衝擊力較大，容易有突發的意外，出門、開車、運動都要多注意安全。",
  羊刃: "這年脾氣較急、容易衝動，要注意刀傷、手術與意外，遇事先冷靜。",
  飛刃: "這年容易有意外見血或破財，出入、駕駛要多小心。",
  血刃: "這年容易有小傷、見血之事，例如小割傷或小手術，注意安全即可。",
};
const WUXING_COLOR: Record<string, string> = {
  木: "text-jade dark:text-jadeDark", 火: "text-seal", 土: "text-amber-700 dark:text-amber-400", 金: "text-gold", 水: "text-sky-700 dark:text-sky-400",
};

// 十神 → 五行 (owner request 2026-07-20: show 喜用神 as elements — 金木水火土 — alongside the Ten
// God names, matching a reference app's "天干喜用神：火土金" style). A Ten God name only names a
// *relationship* to the day master (same element / generates / controls / is generated by / is
// controlled by), so the actual Wuxing element it represents is day-master-relative — derived
// here from the same public-domain generate/control cycle used throughout this codebase (mirrors
// worker/src/lib/baziChart.ts's GENERATES/CONTROLS), not a new formula.
const GENERATES: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CONTROLS: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
const GENERATED_BY: Record<string, string> = { 火: "木", 土: "火", 金: "土", 水: "金", 木: "水" };
const CONTROLLED_BY: Record<string, string> = { 土: "木", 水: "土", 火: "水", 金: "火", 木: "金" };
function tenGodElement(tenGod: string, dayMasterElement: string): string {
  if (tenGod === "比肩" || tenGod === "劫財") return dayMasterElement;
  if (tenGod === "食神" || tenGod === "傷官") return GENERATES[dayMasterElement];
  if (tenGod === "正財" || tenGod === "偏財") return CONTROLS[dayMasterElement];
  if (tenGod === "正官" || tenGod === "七殺") return CONTROLLED_BY[dayMasterElement];
  if (tenGod === "正印" || tenGod === "偏印") return GENERATED_BY[dayMasterElement];
  return "";
}
function usefulGodElements(tenGods: string[], dayMasterElement: string): string {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const g of tenGods) {
    const el = tenGodElement(g, dayMasterElement);
    if (el && !seen.has(el)) {
      seen.add(el);
      ordered.push(el);
    }
  }
  return ordered.join("");
}

function usefulGodsList(stemGods: string[], branchGods: string[]): string[] {
  return Array.from(new Set([...stemGods, ...branchGods]));
}

function isCounted(breakdown: { position: string; counted: boolean }[], position: string): boolean {
  return breakdown.some((b) => b.position === position && b.counted);
}

function shenshaFor(shensha: ShenshaHit[], pillarLabel: string): ShenshaHit[] {
  return shensha.filter((s) => s.pillars.includes(pillarLabel));
}

// 貴人/驛馬/桃花/文昌 — same explanations as PersonalDirections.tsx's 個人資料 card (kept in
// sync there), duplicated here per this project's convention of small per-component lookup
// tables. See that file's comment for the 2026-07-17 correction history (the star meaning
// is read from whether the branch appears in the person's own chart / is hit by 大運/流年,
// not primarily from the zodiac annotation — that's a secondary folk-practice reading).
const DIRECTION_LABELS: Record<string, string> = {
  N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北",
};
// Unicode Yijing trigram glyphs (U+2630-U+2637) for the 個人資料 一白星命／坎卦 badge — real
// broken/solid line symbols for each trigram, not a decorative placeholder icon. Keyed by the
// same display characters as worker's GUA_TRIGRAM_DISPLAY (乾坤震巽坎離艮兌).
const TRIGRAM_UNICODE: Record<string, string> = {
  乾: "☰", 兌: "☱", 離: "☲", 震: "☳", 巽: "☴", 坎: "☵", 艮: "☶", 坤: "☷",
};
const BRANCH_COMPASS: Record<string, string> = {
  子: "N", 丑: "NE", 寅: "NE", 卯: "E", 辰: "SE", 巳: "SE",
  午: "S", 未: "SW", 申: "SW", 酉: "W", 戌: "NW", 亥: "NW",
};
function starMeaning(label: string, value: string): string {
  const mechanic =
    "看的是這個地支有沒有出現在您自己八字的年、月、日、時任一支中——出現了，代表這個特質已經內建在命局裡；" +
    "將來大運或流年剛好行到這個地支時，也會是這個主題被「啟動」、特別明顯的一段時期。";
  switch (label) {
    case "貴人":
      return `「貴人」代表命中容易得到他人相助的能力。${mechanic}出現或行到時，比平常更容易遇到願意在關鍵時刻拉你一把的人、逢凶化吉。旁邊標註的生肖（如虎、馬）是民間常見的通俗參考——不少人也把出生年剛好是這個生肖的對象，視為生活中較容易遇到的貴人，但這是實務上的延伸用法，並非八字理論本身唯一的判斷依據。`;
    case "驛馬":
      return `「驛馬」代表變動、移動與奔波的傾向。${mechanic}出現或行到時，出差、搬家、換工作、留學等變動較容易發生，也比較適合主動求變、出外發展。旁邊的生肖只是這個地支對應的生肖標示，沒有額外涵義。`;
    case "桃花":
      return `「桃花」代表人緣與異性緣、社交魅力。${mechanic}出現或行到時，人際互動與合作機會通常較為順利，也容易成為團體中的焦點。旁邊標註的生肖（如馬）同樣是民間通俗參考：部分人也把這個生肖的對象，視為較容易來電、投緣的類型，但同樣是延伸用法。`;
    case "文昌":
      return `「文昌」代表讀書、考試、文書工作與靈感智慧。${mechanic}出現或行到時，學習能力、考試運、需要動腦的表現通常較佳。地支${value}在風水上也對應${DIRECTION_LABELS[BRANCH_COMPASS[value]] ?? value}方（標準二十四山方位，與其他頁面「個人吉凶方」用的八宅算法是不同系統）——有些人會把書桌或座位朝向這個方位，作為活化文昌運的參考做法。`;
    default:
      return "";
  }
}
const BRANCH_ZODIAC: Record<string, string> = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇", 午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};
function annotateBranches(value: string): string {
  return value
    .split("、")
    .map((b) => (BRANCH_ZODIAC[b] ? `${b}(${BRANCH_ZODIAC[b]})` : b))
    .join("、");
}

// 財富八字 (merged in 2026-07-17, owner: "把财富八字也并列到八字全解") — lookup tables and the
// VaultCompass SVG ported over verbatim from the former standalone WealthBazi.tsx. Reuses this
// file's existing DIRECTION_LABELS rather than redeclaring an identical copy.
const VAULT_OBJECT_ICON: Record<string, string> = {
  "金屬聚寶盆／保險箱": "🏺",
  鹽晶燈: "🧂",
  "木質聚寶盆／盆栽植物": "🪴",
};
const NOBLE_TYPE_PLAIN: Record<string, string> = {
  天乙貴人: "命理中最重要的貴人星之一：遇到困難時，比較容易得到他人及時伸出援手，幫您化解危機、逢凶化吉。",
  太極貴人: "象徵智慧與貴人運：比較容易得到有智慧、有能力的人指點提拔，也代表您本身具備解決問題的悟性與直覺。",
};
const TEN_GOD_PLAIN_LABEL: Record<string, string> = {
  比肩: "人脈與自我",
  劫財: "社交與競爭",
  食神: "才華與享受",
  傷官: "表達與創新",
  正官: "責任與管理",
  七殺: "開創與衝勁",
  正財: "務實理財",
  偏財: "投資與機會財",
  正印: "學習與名譽",
  偏印: "專業與直覺",
};
// 十神「成功時的樣子」— duplicated from worker/src/lib/baziComprehensive.ts's
// SUCCESS_FAILURE_BY_GOD.successLooksLike (source: 1.pdf pages 387-396, one page per Ten
// God) per this project's convention of small per-component lookup duplication (see the
// 貴人/驛馬/桃花/文昌 note below). Used to give concrete, source-grounded examples for the
// 喜用神 "這對您代表什麼？" summary, instead of inventing generic illustrations.
const TEN_GOD_SUCCESS_EXAMPLE: Record<string, string> = {
  正財: "能賺錢、工作能發揮、工資能提升、有資產",
  偏財: "有橫財機會、能有薪水外收入、有生意點子、能發展自由職業",
  正官: "掌權力、職位提升、名聲好、政績好、學業好",
  七殺: "開發新市場、掌權、領導能力強、能帶隊",
  食神: "有福神、能集中、能開業、有專業技術、工作穩定",
  傷官: "腦筋靈活、心情好、交際良好、事業提升、喜事多",
  正印: "簽文書合同、單位提升、能買房屋、拿文憑、名譽提升",
  偏印: "能買房屋、有專科知識、有名利、好的作品",
  比肩: "結交好友、有奮鬥心態、合夥能成、能賺錢、事業順暢",
  劫財: "交際良好、奮鬥心強、能賺錢、事業有好變動、事事順利",
};
const MOUNTAIN_ORDER = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];
const BRANCH_MOUNTAINS = new Set(["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]);

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

function wedgePath(cx: number, cy: number, r0: number, r1: number, startAngle: number, endAngle: number) {
  const p0 = polarPoint(cx, cy, r1, startAngle);
  const p1 = polarPoint(cx, cy, r1, endAngle);
  const p2 = polarPoint(cx, cy, r0, endAngle);
  const p3 = polarPoint(cx, cy, r0, startAngle);
  return `M ${p0.x} ${p0.y} A ${r1} ${r1} 0 0 1 ${p1.x} ${p1.y} L ${p2.x} ${p2.y} A ${r0} ${r0} 0 0 0 ${p3.x} ${p3.y} Z`;
}

function VaultCompass({
  majorVaultBranches,
  presentVaultBranches,
}: {
  majorVaultBranches: { branch: string }[];
  presentVaultBranches: { branch: string }[];
}) {
  const majorBranches = new Set(majorVaultBranches.map((v) => v.branch));
  const presentBranches = new Set(presentVaultBranches.map((v) => v.branch));
  const cx = 150;
  const cy = 150;
  const r0 = 78;
  const r1 = 138;

  return simplify(
    <svg viewBox="0 0 300 300" className="max-w-[280px] mx-auto w-full">
      {MOUNTAIN_ORDER.map((m, i) => {
        const startAngle = i * 15 - 7.5;
        const endAngle = i * 15 + 7.5;
        const midAngle = i * 15;
        const isMajor = majorBranches.has(m);
        const isPresent = presentBranches.has(m);
        const isBranch = BRANCH_MOUNTAINS.has(m);
        const fillClass = isMajor ? "fill-gold" : isPresent ? "fill-jade dark:fill-jadeDark" : "fill-current";
        const fillOpacity = isMajor ? 0.35 : isPresent ? 0.18 : isBranch ? 0.04 : 0.02;
        const labelPos = polarPoint(cx, cy, (r0 + r1) / 2, midAngle);
        return (
          <g key={m}>
            <path
              d={wedgePath(cx, cy, r0, r1, startAngle, endAngle)}
              className={fillClass}
              fillOpacity={fillOpacity}
              stroke="currentColor"
              strokeOpacity={0.15}
              strokeWidth={1}
            />
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={isMajor || isPresent ? 13 : 11}
              fontWeight={isMajor ? 700 : isPresent ? 600 : 400}
              className={isMajor ? "fill-gold" : isPresent ? "fill-jade dark:fill-jadeDark" : "fill-current opacity-60"}
            >
              {m}
            </text>
          </g>
        );
      })}
      {/* Cardinal direction labels outside the ring */}
      {([
        ["北", 0],
        ["東", 90],
        ["南", 180],
        ["西", 270],
      ] as const).map(([label, angle]) => {
        const p = polarPoint(cx, cy, r1 + 18, angle);
        return (
          <text key={label} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={12} className="fill-current opacity-50">
            {label}
          </text>
        );
      })}
      <circle cx={cx} cy={cy} r={r0 - 6} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={1} />
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize={12} className="fill-gold font-medium">
        財庫
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={12} className="fill-gold font-medium">
        方位
      </text>
    </svg>
  );
}

function CountedTag() {
  return (
    <span className="absolute top-1 left-1 sm:left-2 text-[9px] font-bold text-gold bg-gold/10 rounded-full px-1 leading-tight">
      幫<span className="hidden sm:inline">身</span>
    </span>
  );
}

// 四柱年齡層 — same convention already used for PILLAR_PAIR_MEANING (owner-provided reference
// material; owner confirmed 2026-07-20 to use this even-20-year-block convention over a second,
// conflicting reference image with uneven cutoffs). 年柱1-20歲少年運／月柱21-40歲青年運／日柱
// 41-60歲中年運／時柱61-80歲晚年運 — purely descriptive of which life stage that pillar's own
// domain centers on; NOT a claim that a pillar's 合沖刑害破 badge "triggers" at that age (those
// are lifelong structural traits between two natal pillars, not a timing event — timing/age
// triggers are what 大運／流年 vs. natal-pillar analysis, e.g. 反吟伏吟, already cover elsewhere).
const PILLAR_AGE_RANGE: Record<string, string> = {
  時: "61-80歲・晚年運",
  日: "41-60歲・中年運",
  月: "21-40歲・青年運",
  年: "1-20歲・少年運",
};

// Same four age brackets as PILLAR_AGE_RANGE, just written high→low ("80~60") to match the
// owner's reference layout for the compact sticky bar (MiniChartBar only — the full PillarColumn
// header keeps the "61-80歲・晚年運" phrasing).
// 每柱代表 — shown in each PillarColumn header (owner 2026-12-05: "把每柱代表標注下"). Same
// owner-provided 四柱涵義 as PILLAR_PAIR_MEANING below (時柱 資產 owner-confirmed 2026-12-05).
const PILLAR_DOMAIN: Record<string, string> = {
  時: "子女・晚輩・資產",
  日: "自己・配偶",
  月: "父母・兄弟・事業",
  年: "祖輩・家族根基",
};

// 四柱的代表 (八字 8 positions) — 21天創造財富的八字課程 讲义 bzday5.pdf p.4 「四柱的代表」 +
// 「十天干：天干＝表現性格、地支＝內在性格」 (owner 2026-12-05). Separate from PILLAR_DOMAIN (the
// whole-pillar family/age reading): this one names each 干 and 支 individually.
// 2026-12-06 owner: 「add on the missing 代表」 — the owner's 四柱的代表 chart (course slide) also
// gives 時支 下屬, 月支 父母・兄弟 and 年支 祖輩, which bzday5 p.4 / bzday15 p.8 / bzday20 p.14
// leave out. Each entry is a list of people/areas; the first one is the 讲义's own word.
type PositionRep = { stem: string[]; branch: string[]; hidden?: string };
const POSITION_REP: Record<string, PositionRep> = {
  時: { stem: ["下屬"], branch: ["子女", "下屬"], hidden: "事業・理想" },
  日: { stem: ["自己"], branch: ["配偶"] },
  月: { stem: ["公司"], branch: ["同事", "父母", "兄弟"], hidden: "事業・內心" },
  年: { stem: ["社會"], branch: ["朋友", "祖輩"] },
};
const PAIR_SIDES: Record<PillarPair, [string, string]> = { 時日: ["時", "日"], 日月: ["日", "月"], 月年: ["月", "年"], 時月: ["時", "月"], 日年: ["日", "年"], 時年: ["時", "年"] };

// 十二長生 — 八字秘诀 1-168.pdf PDF p.32 (meanings, condensed wording kept) and p.33 「十二長生代表
// 運勢」 (四旺／四平／四低 grouping + the cycle curve). Stage = 日干 on a 地支 (the teacher's 「運」 row).
// 2026-12-05: switched from 八字秘诀 p.32 (life-cycle metaphor, e.g. 帝旺「代表40歲以前」, which read
// wrong on 時柱) to 超越命運終極班 2023讲义 p.322 — the teacher's own trait/運勢 reading of each stage
// (same text in 九運創富2022 講義 p.76). Owner supplied a table whose second half matched p.322; its
// 「象徵事物…」 first halves are in no 讲义 and are not used.
const STAGE_MEANING: Record<string, string> = {
  長生: "如同人剛剛出生之時，有理性，能步步高昇，發跡，健康。",
  沐浴: "人出生後，要沐浴去髒垢，凡事容易半途而廢，常有始無終，較難獲大成就。",
  冠帶: "人已到成年而有所成就戴冠之時，運勢聲望俱佳，人格圓滿，擅於交際手腕。",
  臨官: "人由成長而成年，出外做事或為官，敦厚圓滿，聰明，人品極佳，有旺盛之富貴命勢。",
  帝旺: "人生到最有成就之時，有旺盛之企圖心，毅力堅強，魄力十足，自我觀念重，人生運勢十分強旺。",
  衰: "物極必反，運好像已漸漸走下坡，凡事消極畏縮，猜疑心重，好幻想，進取心不足。",
  病: "人漸漸衰弱而有一些病痛，富同情心，人情味，樂於助人，喜閒靜生活，嫉妒心稍強些。",
  死: "人病太重則會死亡，極端聰明，唯易迷失自己，常自尋煩惱。",
  墓: "又叫做「庫」。就像人死後進入墳墓，個性內向保守，財運甚佳，故宜打開胸襟，努力進取。",
  絕: "人死後進入墳墓後身軀腐爛而滅絕，凡事易輕舉妄動，人生運勢不太安定，宜事事謹慎多留意。",
  胎: "生命之開始，受氣成胎，好奇心、研究心旺盛，富人情味，幽默感，凡事講義理義氣，唯稍會見異思遷。",
  養: "母體內之胎漸漸孕育成長，依賴心，凡事認真負責，講求實力主義，事業運頗佳。",
};

// 讲义 pp.323-326 「十二長生 – 日主強弱／事業（正官）／財運（正財）／健康（比肩劫財）」. Owner ruling
// 2026-12-05: BOTH the 天干 and the 地支本氣 (hiddenStems[0]) of a pillar count, and one pillar can
// carry several topics at once — 十神 says WHAT matter (事業/財運/健康), 十二長生 says HOW STRONG that
// qi is; read them together (e.g. 時柱 丙正官 over 申帝旺 = 事業 backed by strong drive, and 健康 via
// 申本氣 庚劫財). 日柱: its 天干 is 日主 itself → 日主強弱 (in every 讲义 example 日柱 is read only for
// 日主強弱, so its 地支本氣 is not given a second topic).
const STAGE_TOPIC_BY_GOD: Record<string, string> = { 正官: "事業", 正財: "財運", 比肩: "健康", 劫財: "健康" };
type StageTopic = { topic: string; basis: string };
function stageTopics(label: string, pillar: Pillar): StageTopic[] {
  if (label === "日") return [{ topic: "日主強弱", basis: "日干為日主" }];
  const out: StageTopic[] = [];
  const stemTopic = STAGE_TOPIC_BY_GOD[pillar.stemTenGod];
  if (stemTopic) out.push({ topic: stemTopic, basis: `天干${pillar.stem}為${pillar.stemTenGod}` });
  const main = pillar.hiddenStems[0];
  const mainTopic = main && STAGE_TOPIC_BY_GOD[main.tenGod];
  if (mainTopic) out.push({ topic: mainTopic, basis: `地支本氣${main.stem}為${main.tenGod}` });
  // 超越命運 讲义 p.318 「月令衰弱（殺攻、官攻）」: the 月柱's own 十二長生 decides whether a flowing
  // year's 官/殺 "attacks" the 日主 (owner 2026-12-05: tag it on every chart's 月柱).
  if (label === "月") out.push({ topic: "月令（官殺攻身）", basis: "月令" });
  return out;
}
const STAGE_GROUP: Record<string, "四旺運" | "四平運" | "四低運"> = {
  長生: "四旺運", 冠帶: "四旺運", 臨官: "四旺運", 帝旺: "四旺運",
  衰: "四平運", 病: "四平運", 胎: "四平運", 養: "四平運",
  沐浴: "四低運", 死: "四低運", 墓: "四低運", 絕: "四低運",
};
const STAGE_GROUP_CLASS: Record<string, { idle: string; text: string; dot: string }> = {
  四旺運: { idle: "border-jade/40 text-jade dark:text-jadeDark", text: "text-jade dark:text-jadeDark", dot: "fill-jade" },
  四平運: { idle: "border-gold/50 text-gold", text: "text-gold", dot: "fill-gold" },
  四低運: { idle: "border-seal/40 text-seal", text: "text-seal", dot: "fill-seal" },
};
// Height of each stage on the book's p.33 curve (帝旺 top, 長生/墓 bottom, 冠帶/病/胎 on the axis).
const STAGE_CURVE_Y: Record<string, number> = {
  長生: -1, 沐浴: -0.55, 冠帶: 0, 臨官: 0.55, 帝旺: 1, 衰: 0.55, 病: 0, 死: -0.55, 墓: -1, 絕: -0.55, 胎: 0, 養: 0.55,
};

// 2026-12-05 owner: 「帝旺在時柱，也是晚年，怎麼就顯示…代表40歲以前的高能量」. The p.32 texts are
// the book's life-cycle METAPHOR for each stage; the book's own reading rule (p.32 intro) is
// 「我們可以從十二長生來看日主的強弱」, and p.33 groups them 四旺／四平／四低. So the explanation now
// leads with that (日主's strength at this position) and shows the p.32 text labelled as a metaphor.
// 2026-12-05 owner: the 「讲义看法」 line was removed (the 「看事業・健康」 tag next to the chip stays);
// `where`/`topics` are kept in the signature for callers but no longer rendered.
const MONTH_STRONG_STAGES = new Set(["冠帶", "臨官", "帝旺"]);
// 流年 that bring 官/殺 (owner 2026-12-05: list them next to the 月令 note). Per p.318 「流年天干地支
// 遇到官…遇到殺」: the year's 天干, and its 地支 by 本氣 (owner rule: 天干 + 地支本氣). 正官 = the
// element that controls 日干, opposite yin/yang; 七殺 = same yin/yang. Year 干支 = (year − 4) mod 60.
const YEAR_STEMS = "甲乙丙丁戊己庚辛壬癸";
const YEAR_BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const BRANCH_MAIN_QI: Record<string, string> = { 子: "癸", 丑: "己", 寅: "甲", 卯: "乙", 辰: "戊", 巳: "丙", 午: "丁", 未: "己", 申: "庚", 酉: "辛", 戌: "戊", 亥: "壬" };
function guanSha(dayStem: string, stem: string): "官" | "殺" | null {
  if (CONTROLLED_BY[STEM_ELEMENT[dayStem]] !== STEM_ELEMENT[stem]) return null;
  const yang = (s: string) => YEAR_STEMS.indexOf(s) % 2 === 0;
  return yang(dayStem) === yang(stem) ? "殺" : "官";
}
function guanShaYears(dayStem: string, fromYear: number, count = 20) {
  const out: { year: number; ganzhi: string; hits: string[] }[] = [];
  for (let y = fromYear; y < fromYear + count; y++) {
    const st = YEAR_STEMS[(((y - 4) % 10) + 10) % 10];
    const br = YEAR_BRANCHES[(((y - 4) % 12) + 12) % 12];
    const hits = [guanSha(dayStem, st), guanSha(dayStem, BRANCH_MAIN_QI[br])].filter(Boolean) as string[];
    if (hits.length) out.push({ year: y, ganzhi: st + br, hits: [...new Set(hits)] });
  }
  return out;
}
function monthCommandNote(stage: string): string {
  return MONTH_STRONG_STAGES.has(stage)
    ? `月令${stage}屬旺，流年遇官殺不怕攻身。`
    : `月令${stage}不旺（不是冠帶、臨官、帝旺），流年天干地支遇正官為「官攻」、遇七殺為「殺攻」，無論身強身弱，健康上都要留意。`;
}
function StageExplain({ stage, monthCommand, dayStem, fromYear }: { stage: string; where?: string; topics?: StageTopic[]; monthCommand?: boolean; dayStem?: string; fromYear?: number }) {
  const group = STAGE_GROUP[stage];
  return simplify(
    <>
      <span className={`font-medium ${STAGE_GROUP_CLASS[group]?.text ?? ""}`}>
        {stage}（{group}）：
      </span>
      {STAGE_MEANING[stage]}
      {monthCommand && (
        <span className="block mt-0.5">
          <span className="text-gold">月令（官殺攻身）：</span>
          {monthCommandNote(stage)}
          {dayStem && fromYear && (
            <span className="block mt-0.5">
              <span className="opacity-60">
                {fromYear}–{fromYear + 19}年遇官殺的流年
                {MONTH_STRONG_STAGES.has(stage) ? "（月令旺，不怕攻身）" : "（須留意）"}：
              </span>
              {guanShaYears(dayStem, fromYear).map((y, i) => (
                <span key={y.year} className={MONTH_STRONG_STAGES.has(stage) ? "" : "text-seal"}>
                  {i ? "、" : ""}
                  {y.year}{y.ganzhi}（{y.hits.join("＋")}）
                </span>
              ))}
            </span>
          )}
        </span>
      )}
    </>
  );
}

const PILLAR_AGE_RANGE_COMPACT: Record<string, string> = {
  時: "80~60", 日: "60~40", 月: "40~20", 年: "20~0",
};

function MiniChartBar({ chart }: { chart: { hour: Pillar; day: Pillar; month: Pillar; year: Pillar } }) {
  return (
    <div className="flex items-start justify-center gap-4 sm:gap-8">
      {([
        ["時", chart.hour],
        ["日", chart.day],
        ["月", chart.month],
        ["年", chart.year],
      ] as const).map(([label, pillar]) => (
        <div key={label} className="flex flex-col items-center">
          <span className="text-[8px] opacity-40 leading-none mb-0.5">{PILLAR_AGE_RANGE_COMPACT[label]}</span>
          <div className="flex items-center gap-1">
            <span className="text-[10px] opacity-50">{label}</span>
            <div className="flex flex-col leading-none gap-0.5">
              <span className="flex items-baseline gap-0.5">
                <span className="text-base font-bold leading-none">{pillar.stem}</span>
                <span className={`text-[8px] ${WUXING_COLOR[STEM_ELEMENT[pillar.stem]] ?? ""}`}>
                  {STEM_ELEMENT[pillar.stem]}
                </span>
              </span>
              <span className="flex items-baseline gap-0.5">
                <span className="text-base font-bold leading-none">{pillar.branch}</span>
                <span className={`text-[8px] ${WUXING_COLOR[BRANCH_ELEMENT[pillar.branch]] ?? ""}`}>
                  {BRANCH_ELEMENT[pillar.branch]}
                </span>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// 藏干顯示順序 (2026-07-21, owner reference image + explicit instruction: "主气应该在中间，
// 然后余气在两旁") — DISPLAY-ONLY reorder. The underlying data (worker/src/lib/baziChart.ts's
// HIDDEN_STEMS table, main-qi-first) is deliberately left untouched: ~30 call sites across the
// worker (身強身弱/十神格局/子女宮/神煞/反吟伏吟/流年 etc., see baziComprehensive.ts and
// wealthBazi.ts) read hiddenStems[0] as "the main qi" for real calculations — reordering the
// source array would silently corrupt every one of them. For a 3-stem branch (e.g. 戌:
// [戊本,辛中,丁餘]), the reference image displays [餘,本,中] (e.g. 丁,戊,辛) — main qi centered,
// flanked by the two lesser stems. Branches with 1 or 2 hidden stems have no true "middle" and
// are left as-is.
function displayHiddenStems<T>(stems: T[]): T[] {
  if (stems.length === 3) return [stems[2], stems[0], stems[1]];
  return stems;
}

// 神煞吉凶 colour (owner 2026-12-05: 「神煞也用顏色標記好與壞」). Grouped from 八字秘诀 pp.70-72's own
// 吉凶 descriptions; stars whose book text is genuinely two-sided (華蓋/驛馬/紅艷/桃花/魁罡/陰陽煞) are
// 中性 rather than forced into one side. Green = 吉, red = 凶, gold = 中性 (same colour language as the
// 生/克 badges on this chart).
type ShenshaTone = "吉" | "凶" | "中";
const SHENSHA_TONE: Record<string, ShenshaTone> = {
  天乙貴人: "吉", 天德貴人: "吉", 月德貴人: "吉", 天德合: "吉", 月德合: "吉", 太極貴人: "吉", 文昌: "吉",
  學堂: "吉", 金輿: "吉", 祿神: "吉", 福星貴: "吉", 天醫: "吉", 將星: "吉", 金匱: "吉", 進神: "吉",
  六秀: "吉", 十靈: "吉", 三奇貴格: "吉", 金神貴: "吉", 天赦貴: "吉", 紅鸞: "吉", 天喜: "吉",
  學士: "吉", 龍德: "吉",
  羊刃: "凶", 飛刃: "凶", 流霞: "凶", 年血刃: "凶", 日血刃: "凶", 喪門: "凶", 元辰: "凶", 劫煞: "凶", 亡神: "凶", 孤辰: "凶", 寡宿: "凶",
  勾絞: "凶", 隔角: "凶", 十惡大敗: "凶", 陰差陽錯: "凶", 九丑: "凶", 八專: "凶",
  華蓋: "中", 驛馬: "中", 紅艷: "中", 日桃花: "中", 年桃花: "中", 魁罡: "中", 陰陽煞: "中",
};
const SHENSHA_TONE_CLASS: Record<ShenshaTone, { idle: string; active: string; text: string }> = {
  吉: { idle: "bg-jade/10 text-jade dark:text-jadeDark border-jade/40", active: "bg-jade text-white border-jade", text: "text-jade dark:text-jadeDark" },
  凶: { idle: "bg-seal/10 text-seal border-seal/40", active: "bg-seal text-white border-seal", text: "text-seal" },
  中: { idle: "bg-gold/10 text-gold border-gold/30", active: "bg-gold text-white border-gold", text: "text-gold" },
};
const toneOf = (name: string): ShenshaTone => SHENSHA_TONE[name] ?? "中";

// 一生起伏 (owner 2026-12-05: "把一生的起伏显示出来，比如 [book p.33 curve] 加上年份"). Each 大運
// moves the 地支 one step, so 日干's 十二長生 stage also moves one step per decade: a person's life
// is a contiguous stretch of the book's cycle curve. Heights = the book's curve (STAGE_CURVE_Y);
// dot colour = the book's 四旺／四平／四低 table. Tap a point (or its column) for the explanation.
function LifeCurve({ segments, targetYear, birthYear }: { segments: LifeCurveSegment[]; targetYear: number; birthYear: number }) {
  const current = segments.findIndex((sg) => targetYear >= sg.yearStart && targetYear <= sg.yearEnd);
  const [sel, setSel] = useState<number | null>(current >= 0 ? current : null);
  const colW = 84;
  const padX = 8;
  const W = padX * 2 + colW * segments.length;
  const H = 214;
  const mid = 84;
  const amp = 54;
  const pts = segments.map((sg, i) => ({ x: padX + (i + 0.5) * colW, y: mid - (STAGE_CURVE_Y[sg.stage] ?? 0) * amp }));
  // Catmull-Rom → cubic Bézier for a smooth line through every point.
  let d = pts.length ? `M ${pts[0].x} ${pts[0].y}` : "";
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`;
  }
  // 虛歲 from the segment's calendar years (birth year = 1歲), matching the teacher's report.
  const ageText = (sg: LifeCurveSegment) => `${sg.yearStart - birthYear + 1}~${Math.max(sg.yearStart, sg.yearEnd) - birthYear + 1}歲`;
  const selSeg = sel !== null ? segments[sel] : null;
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
      <p className="text-xs opacity-60 mb-1">一生起伏（十二長生 × 大運）</p>
      <p className="text-[10px] opacity-50 mb-3">
        這裡看的是大運（每十年一換）：日干在每步大運地支的十二長生狀態，和上方八字表裡本命各柱的「運」（一生不變的底子）不同。曲線高低依《八字秘诀》「十二長生代表運勢」圖；綠＝四旺、金＝四平、紅＝四低。點按可看說明。
      </p>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block mx-auto text-ink dark:text-paper">
          {current >= 0 && (
            <rect x={padX + current * colW} y={4} width={colW} height={H - 8} rx={6} className="fill-gold/10" />
          )}
          <line x1={padX} x2={W - padX} y1={mid} y2={mid} className="stroke-current" strokeOpacity={0.15} />
          <path d={d} fill="none" className="stroke-gold" strokeWidth={2} />
          {segments.map((sg, i) => {
            const group = STAGE_GROUP[sg.stage];
            const active = sel === i;
            return (
              <g key={i} onClick={() => setSel(active ? null : i)} className="cursor-pointer">
                <rect x={padX + i * colW} y={0} width={colW} height={H} fill="transparent" />
                <circle cx={pts[i].x} cy={pts[i].y} r={active ? 8 : 6} className={STAGE_GROUP_CLASS[group]?.dot ?? "fill-gold"} stroke="white" strokeWidth={active ? 2 : 1} />
                <text x={pts[i].x} y={pts[i].y - 13} textAnchor="middle" fontSize={12} fontWeight={600} className="fill-current">
                  {sg.stage}
                </text>
                <text x={pts[i].x} y={162} textAnchor="middle" fontSize={13} fontWeight={600} className="fill-current">
                  {sg.ganzhi}
                </text>
                <text x={pts[i].x} y={180} textAnchor="middle" fontSize={10} className="fill-current" fillOpacity={0.6}>
                  {sg.isPreLuck ? "起運前・月柱" : ageText(sg)}
                </text>
                <text x={pts[i].x} y={196} textAnchor="middle" fontSize={10} className="fill-current" fillOpacity={0.6}>
                  {sg.yearStart}–{sg.yearEnd}
                </text>
                {i === current && (
                  <text x={pts[i].x} y={210} textAnchor="middle" fontSize={9} className="fill-gold">
                    ▲ {targetYear}年
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {selSeg && (
        <p className="text-[11px] leading-snug mt-2">
          <span className="opacity-60">
            {selSeg.isPreLuck ? "起運前（月柱）" : `大運 ${selSeg.ganzhi}`}・{selSeg.yearStart}–{selSeg.yearEnd}年
            {selSeg.isPreLuck ? "" : `（${ageText(selSeg)}）`}：
          </span>
          <StageExplain stage={selSeg.stage} where={selSeg.isPreLuck ? "月柱地支" : `大運${selSeg.ganzhi}的地支`} />
        </p>
      )}
    </div>
  );
}

// Pillar header height — shared with RelationConnector's spacer so the badges stay aligned with
// the 天干/地支 rows. Taller on phones, where each column is only ~55px wide and lines wrap.
const PILLAR_HEADER_H = "h-[5.75rem] sm:h-[3.75rem]";

function PositionTag({ items }: { items: string[] }) {
  // 讲义 bzday5 p.4 per-干/支 position. (The small 「人際」 prefix was removed 2026-12-05 — owner: too messy.)
  // Stacked like the owner's chart (月支 同事/父母/兄弟). Phones (~55px columns) show only the
  // first word so it stays clear of the big character; the tap panel lists them all.
  return (
    <span className="absolute top-1 right-1 sm:right-1.5 flex flex-col items-end gap-px leading-none text-[9px] text-gold/90">
      {items.map((t, i) => <span key={t} className={i ? "hidden sm:block" : ""}>{t}</span>)}
    </span>
  );
}


// 十天干性格 — 21天創造財富 讲义 bzday4 pp.4-13 (one page per stem; 優點/缺點 kept as in the book).
const STEM_TRAIT: Record<string, { core: string; type: string; good: string; bad: string }> = {
  甲: { core: "成長力、意志力、堅持力", type: "多元型", good: "責任感、照顧他人、好學、有毅力、正直、不輕薄、能體諒他人", bad: "太直接、固執、欠缺敏捷、過於主觀、過度干涉別人" },
  乙: { core: "成長力、意志力、堅持力", type: "交際型", good: "柔順溫和、敏捷、反應快、具協調性、客觀、善理財、情緒管理、韌性強", bad: "易見風轉舵、佔有欲強、有心計、易失去信心、依賴" },
  丙: { core: "熱情、表達力、熱誠", type: "持久型", good: "開朗、直爽、慷慨、待人親切、理解力強、精力充沛、做事積極", bad: "性急、衝動、性情漂浮不定、喜怒無常、較善變" },
  丁: { core: "熱情、表達力、熱誠", type: "進攻型", good: "溫和有禮、熱情、深思遠慮、行事謹慎、願意犧牲", bad: "不易表達情感、不善拒絕、猶豫不決、易猜忌懷疑" },
  戊: { core: "沉穩、強硬、誠信", type: "聆聽型", good: "豁達、穩重、耿直、樂天、不善修飾、井井有條、重感情、肯助人", bad: "任性頑固、自我為中心、欠缺通融性、無趣、喜歡奉承、好面子、被動" },
  己: { core: "沉穩、強硬、誠信", type: "付出型", good: "理解能力強、多才多藝、有彈性、不固執、喜歡充實自己", bad: "內心複雜矛盾、心思不易集中、消極、容易被人利用" },
  庚: { core: "堅定、隨機、決斷能力", type: "堅持型", good: "剛毅不輸、積極果斷、正義感、不虛偽、能表現、口才佳、善辯", bad: "率直、易得罪人、衝動、自我表現欲強、不細心" },
  辛: { core: "堅定、隨機、決斷能力", type: "談判型", good: "做事細膩、為人親切、富同情心、喜創新、人際關係好、善惡分明、獨特想法", bad: "愛慕虛榮、任性、注重外表、易貪求而失理性、意志薄弱" },
  壬: { core: "智慧、適應能力、想像力", type: "生意型", good: "悠閒樂觀、有勇氣、智慧、文武雙全、領導能力", bad: "任性、容易半途而廢、虎頭蛇尾、心思過多" },
  癸: { core: "智慧、適應能力、想像力", type: "直覺型", good: "重視規劃、有潔癖、勤奮努力、有耐力、心思純潔、溫和", bad: "較拘泥、不切實際、易生悲觀、感情脆弱、神經質、內向" },
};
// 十二地支性格 — 21天創造財富 讲义 bzday5 pp.6-7 (桃花星／四庫星／驛馬星 groups).
const BRANCH_TRAIT: Record<string, string> = {
  子: "聰明、機靈、心思純潔、冷靜、會盤算、善變、容易猶豫不決、聰明反被聰明誤、容易幻想、感情脆弱",
  午: "外強內弱的火、健談、喜怒無常、表面上膽大、好勝心強、心腸軟、容易被算計、被利用、多勞碌",
  卯: "機警、防衛心強、柔順、溫和、心地善良、容易失去信心、隨和、沒方向、善於偽裝、不輕易認錯",
  酉: "華麗、光鮮、有義氣、過度熱心、缺乏衝勁、審美要求高、自信、自尊心強、虛榮心、喜歡被讚美、容易悲觀",
  辰: "春天的濕土：外在溫和、穩重、處事有分寸、有神秘感、變化莫測、喜歡被奉承、注重面子、內心偶爾暴躁",
  戌: "秋天的燥土、大山內的寶石：講信用、喜歡成就他人、幫助別人、心地善良、忠誠、需要按部就班、不易變通、有企圖心",
  丑: "冬天被雪覆蓋的濕土：容易被冷漠，但有隱藏的實力，要能忍辱負重、腳踏實地、任勞任怨",
  未: "夏天的土／月光下的沙子：有包容心、願意付出、個性執著、獨立、不愛搶風頭、不逞強",
  寅: "陽光下的大樹：衝動、獨立、行動力強、有責任感、不服輸、喜當老大、野心大、喜歡單打獨鬥",
  申: "沉在海底的寶劍：重義氣、學習力強、主觀意識強、沒有心機、做事利落、講話銳利、容易傷人、容易感到孤獨",
  巳: "剛愎自用、外冷內熱、冷靜、專注、主觀性強、心思細密、敏銳、不服輸、分析能力強、城府深",
  亥: "大河和森林：充滿資源、智慧過人、重原則、不容易溝通、外表剛強、內心脆弱、眼光獨到、有開創力、渴望成長",
};
// 十天干的力量 — bzday4 p.3: whose impression of you each pillar shows (天干＝表現性格, 地支＝內在性格).
const PILLAR_VIEWER: Record<string, string> = {
  時: "家裡人對你的印象",
  日: "你原本最主要的性格",
  月: "工作上或同事對你的印象",
  年: "外界或朋友對你的印象",
};

const PILLAR_WHO: Record<string, string> = { 時: "家裡人", 月: "工作上或同事", 年: "外界或朋友" };

export type CellSel = { label: string; cell: string };

// ── 白話 reading of one 干/支 (owner 2026-12-06: "make the explanation plain and friendly so normal
// people can understand it"). Same method as the 讲义's own examples (bzday20 pp.14-19: a star in
// 【月】→「公司同事能在事業上給予指導」): WHO the position stands for (四柱的代表) × WHAT this
// character is to the 日主 (its 十神 family), written as what it means for this person. No new
// rule: the 十神 is the computed one, and the five families are the standard 生我/同我/我生/我剋/剋我.
type GodFamily = "gen" | "same" | "out" | "ctrl" | "ctrlby";
const GOD_FAMILY: Record<string, GodFamily> = {
  正印: "gen", 偏印: "gen", 比肩: "same", 劫財: "same", 食神: "out", 傷官: "out",
  正財: "ctrl", 偏財: "ctrl", 正官: "ctrlby", 七殺: "ctrlby",
};
// What the family is to you, in one everyday phrase (shown as the colored headline).
const FAMILY_HEADLINE: Record<GodFamily, string> = {
  gen: "幫你、照顧你", same: "跟你平起平坐", out: "你付出、你表現", ctrl: "你能掌握、帶來收穫", ctrlby: "給你規矩、推你成長",
};
// The finer 正/偏 flavor, one short clause.
const GOD_NUANCE: Record<string, string> = {
  正印: "這份照顧比較正面、穩定。",
  偏印: "這份照顧比較含蓄，常常是默默地幫，不一定說出口。",
  比肩: "比較是互相扶持、有義氣的夥伴。",
  劫財: "競爭的味道比較重，要留意錢財和功勞被分走。",
  食神: "是輕鬆、愉快的付出，做起來也享受。",
  傷官: "表達比較直接、有個性，不太喜歡被管。",
  正財: "是穩定、靠努力得來的收穫。",
  偏財: "比較是機會型、意外的收穫，來得快也去得快。",
  正官: "壓力是正規、有規矩的，扛得住會帶來名聲和地位。",
  七殺: "壓力比較猛、挑戰比較大，扛得住就能成大事。",
};
// Per position × family. Keys: 時干 時支 月干 月支 年干 年支 日支 (日干 = you), plus 時藏 / 月藏 for
// the 藏干 lines the owner's chart labels 事業・理想 / 事業・內心.
const POSITION_PLAIN: Record<string, Record<GodFamily, string>> = {
  年干: {
    gen: "在外面的大環境、社會上，你容易得到幫助——常遇到願意提點你的前輩和好心人，出外比較吃得開。",
    same: "在社會上你會遇到很多跟你很像的人：可以是朋友，也可以是對手，大家平起平坐，互相幫忙也互相較勁。",
    out: "你在社會上習慣付出和表現：喜歡把想法說出來、把才華秀出來，外人多半覺得你有想法、有才藝。",
    ctrl: "外面的大環境對你來說是賺錢的地方：你對社會上的機會比較敏感，容易從外面找到賺錢的門路。",
    ctrlby: "外面的大環境對你要求比較多，讓你早早就懂得守規矩、有責任感；扛得住，也會因此得到名聲。",
  },
  年支: {
    gen: "祖輩或家族給了你很好的底子，朋友也多半是照顧你、幫你的人——這是你從小就有的靠山和底氣。",
    same: "你的朋友多是跟你氣味相投、平起平坐的人，彼此有義氣、互相支持，私底下也會互相比較。",
    out: "你對朋友和家族比較願意付出：常常是你在照顧朋友、為家裡出力，也很樂意跟朋友分享。",
    ctrl: "家族背景或朋友圈是你的資源：容易從家裡或朋友身上得到實際的收穫和賺錢機會。",
    ctrlby: "家族的規矩比較多，小時候可能感受到管教或壓力；朋友之中也有對你要求高、會督促你的人。",
  },
  月干: {
    gen: "在工作上，你很容易遇到願意提拔你的上司，或是能給你保護和資源的好公司、好平台。",
    same: "在公司裡，你身邊多是能力跟你差不多的人，像戰友也像對手；適合團隊合作，但要留意功勞和資源被分走。",
    out: "你在工作上是出點子、出才華的人，能把專業和創意展現出來；但也容易對規矩或上司有意見。",
    ctrl: "工作平台是你賺錢的地方：你對公司的資源和業績很有掌握力，適合管錢、跑業務、做生意。",
    ctrlby: "公司給你的是責任和壓力：上司要求嚴、規矩多，但這股壓力也推著你往上走，容易得到職位和名聲。",
  },
  月支: {
    gen: "父母、家人或身邊的同事，對你的生活和事業支持很大，是你很穩的後盾。",
    same: "兄弟姊妹和同事跟你是平輩：互相幫忙也互相競爭，在家裡或公司都要處理好分配和人情。",
    out: "你對父母、兄弟姊妹和同事付出比較多：常常是你在照顧家人、幫同事，心思也花在他們身上。",
    ctrl: "家人和同事這一層人脈是你的資源，能帶給你實際的收入和機會。",
    ctrlby: "父母、家裡或同事對你管得比較嚴、要求比較多，讓你有壓力，但也讓你更自律、更負責。",
  },
  日支: {
    gen: "另一半在私底下很包容你、照顧你，是你的避風港；你自己內心也比較求穩，需要安全感。",
    same: "你和另一半像朋友、像夥伴，很有話聊，但兩個人都有主見，有時會各不相讓；你內心也是獨立、有主見的人。",
    out: "在感情裡多半是你付出、照顧對方；你內心有很多想法和創意，很想表達出來。",
    ctrl: "你很用心經營另一半和家庭生活，重視實際和經濟；你內心是務實的人，對錢和生活品質有自己的想法。",
    ctrlby: "另一半對你比較有約束力，可能比較強勢或要求多，但也讓你更有責任感；你內心對自己要求很高，常給自己壓力。",
  },
  時干: {
    gen: "下屬和晚輩會反過來支持你、幫你；到了晚年也容易得到照顧，生活有依靠。",
    same: "你和下屬、晚輩像朋友一樣相處，比較沒有架子；晚年身邊有伴、有人陪。",
    out: "你很願意栽培下屬和晚輩，把經驗和本事傳下去；晚年也還有很多想做、想表達的事。",
    ctrl: "下屬和晚輩是你能帶領、能管理的人，也代表你晚年手上有資產、有收穫。",
    ctrlby: "下屬或晚輩會帶給你責任和壓力，要你費心管理；但也代表你有管人的能力，晚年有名聲和地位。",
  },
  時支: {
    gen: "子女和下屬將來是你的靠山，會照顧你、幫你，晚年生活比較有保障。",
    same: "你和子女、下屬像朋友一樣，關係平等、有話直說，也會有互不相讓的時候；他們多半很能幹，能幫你打硬仗。",
    out: "你對子女和下屬付出很多心力，喜歡教導他們；他們多半聰明、有想法。",
    ctrl: "子女和下屬是你能帶領的人，也能為你帶來實際的收穫；晚年手上有資產。",
    ctrlby: "子女或下屬會讓你操心、有壓力，要花心思管教；但也督促你一直保持責任感。",
  },
  月藏: {
    gen: "你內心想要的是穩定和保障：事業上希望有靠山，重視學習、資格和名聲。",
    same: "你內心不服輸、想靠自己：事業上想跟人一較高下，也重視夥伴。",
    out: "你內心有很多點子，想在事業上發揮才華、做自己真正喜歡的事。",
    ctrl: "你內心很看重賺錢和實際成果，事業上想掌握資源、把錢賺進來。",
    ctrlby: "你內心很有事業心，想闖出一番成就，對自己要求很高；表面不一定看得出來。",
  },
  時藏: {
    gen: "你對事業的理想是穩定、受人尊重，而且能一直學習進修。",
    same: "你理想中的事業是自己作主，和志同道合的夥伴一起打拚。",
    out: "你理想中的事業是能發揮創意和才華、有表現空間的事。",
    ctrl: "你對事業的理想很務實：想要一步步累積財富和資產。",
    ctrlby: "你對事業的理想是有地位、能帶人、有名聲，也敢挑戰大事。",
  },
};
// 日干 = you. The image is a common teaching picture of each stem (not a 讲义 rule; 讲义 bzday4
// pp.4-13 gives the traits that follow it).
const STEM_IMAGE: Record<string, string> = {
  甲: "像一棵大樹", 乙: "像花草藤蔓", 丙: "像太陽", 丁: "像燈火、燭光", 戊: "像一座高山",
  己: "像田園的泥土", 庚: "像刀劍、鋼鐵", 辛: "像珠寶首飾", 壬: "像江河大海", 癸: "像雨露",
};
const FAMILY_TONE: Record<GodFamily, string> = {
  gen: "text-jade dark:text-jadeDark", same: "text-gold", out: "text-sky-600 dark:text-sky-400",
  ctrl: "text-gold", ctrlby: "text-amber-700 dark:text-amber-400",
};
// First n traits; a leading picture (「夏天的土／月光下的沙子：…」) is kept whole.
const firstFew = (s: string, n: number) => {
  const i = s.indexOf("：");
  const [lead, rest] = i >= 0 ? [s.slice(0, i + 1), s.slice(i + 1)] : ["", s];
  return lead + rest.split("、").slice(0, n).join("、");
};

// ── This character's 合/沖/刑/害/破 with the other natal characters (owner 2026-12-06: 「除了每個字
// 的關係，需要提到個別字的合刑沖破害嗎？」 e.g. 時干丙 + 日干辛 = 丙辛合). Relations are the computed
// ones from branchRelations.ts (via the API); only the wording is here, naming the people on both sides.
export type CellRelations = {
  pairs: AdjacentRelation[];
  groups: GroupRelation[];
  heHua?: { level: "天干" | "地支"; positions: string[]; chars: string; element: string }[];
};
const RELATION_PERSON: Record<AdjacentRelationType, (a: string, b: string) => string> = {
  天干合: (a, b) => `${a}和${b}互相吸引、合得來，彼此容易親近、合作。`,
  天干遙合: (a, b) => `${a}和${b}彼此有好感、有牽連，但隔得比較遠，影響較小。`,
  地支遙合: (a, b) => `${a}和${b}彼此有好感、有牽連，但隔得比較遠，影響較小。`,
  地支六合: (a, b) => `${a}和${b}關係和諧、互相扶持，是加分的組合。`,
  "地支三合(半合)": (a, b) => `${a}和${b}有默契、能互相幫忙，但不如六合那樣緊密。`,
  地支拱合: (a, b) => `${a}和${b}有想靠近的意思，但缺了中間的一環，幫助有限。`,
  地支暗合: (a, b) => `${a}和${b}私下有默契、暗中往來，表面看不太出來。`,
  地支六沖: (a, b) => `${a}和${b}容易起衝突、意見不合，這兩方面也比較多變動。`,
  地支六害: (a, b) => `${a}和${b}之間容易互相猜忌、有說不清的摩擦。`,
  地支六破: (a, b) => `${a}和${b}之間的計劃或關係容易被打亂、生變。`,
  地支三刑: (a, b) => `${a}和${b}之間容易有口角、糾紛，彼此消耗。`,
  地支自刑: (a, b) => `${a}和${b}是同一個字，容易自己為難自己、鑽牛角尖、進退兩難。`,
  地支子卯刑: (a, b) => `${a}和${b}之間容易因為說話不得體、不懂分寸而起摩擦。`,
};
const RELATION_SHORT: Record<AdjacentRelationType, string> = {
  天干合: "合", 天干遙合: "遙合", 地支六合: "六合", 地支遙合: "遙合", "地支三合(半合)": "半合", 地支拱合: "拱", 地支暗合: "暗合",
  地支六沖: "沖", 地支六害: "害", 地支六破: "破", 地支三刑: "刑", 地支自刑: "自刑", 地支子卯刑: "刑",
};
const RELATION_GOOD = (t: AdjacentRelationType) => t.includes("合");
// How to name the people/area of one natal 干/支 inside a sentence. Written out per position
// (owner 2026-12-06: 「"你的社會"是什麼意思？」 — 「你的」 + an area like 社會/公司 is not natural).
const WHO_PLAIN: Record<string, string> = {
  年干: "外面的社會、大環境", 年支: "你的朋友和祖輩",
  月干: "你工作的公司、平台", 月支: "你的同事、父母和兄弟姊妹",
  日干: "你自己", 日支: "你的另一半（和你的內心）",
  時干: "你的下屬和晚輩", 時支: "你的子女和下屬",
};
function whoOf(label: string, level: "stem" | "branch"): string {
  return WHO_PLAIN[`${label}${level === "stem" ? "干" : "支"}`] ?? label;
}
function CellRelationList({ label, level, chart, rel }: {
  label: string; level: "stem" | "branch"; chart: Record<string, Pillar>; rel: CellRelations;
}) {
  const isStem = level === "stem";
  const me = whoOf(label, level);
  const ch = (l: string) => (isStem ? chart[l]?.stem : chart[l]?.branch) ?? "";
  const items: ReactNode[] = [];
  for (const r of rel.pairs) {
    if (r.type.startsWith("天干") !== isStem) continue;
    const [l, rr] = PAIR_SIDES[r.pillars];
    if (l !== label && rr !== label) continue;
    const other = l === label ? rr : l;
    const hua = RELATION_GOOD(r.type) && rel.heHua?.find((h) => h.level === (isStem ? "天干" : "地支") && h.positions.length === 2 && h.positions.includes(label) && h.positions.includes(other));
    const weak = (r.distance ?? 1) > 1 && r.type !== "天干遙合" && r.type !== "地支遙合"; // 遙合 already says so
    items.push(
      <li key={`${r.pillars}${r.type}`}>
        <span className={`font-medium ${RELATION_GOOD(r.type) ? "text-jade dark:text-jadeDark" : "text-seal"}`}>
          {RELATION_SHORT[r.type]}・{other}{isStem ? "干" : "支"} {ch(other)}：
        </span>
        {RELATION_PERSON[r.type](me, whoOf(other, level))}
        {weak && <span className="opacity-70">（中間隔了柱，影響比較輕）</span>}
        <span className="text-[10px] opacity-50">　術語：{r.detail}{hua ? `，合化成${hua.element}` : ""}</span>
      </li>
    );
  }
  if (!isStem) {
    for (const g of rel.groups) {
      if (!g.positions.includes(label)) continue;
      const others = g.positions.filter((x) => x !== label);
      const people = others.map((o) => whoOf(o, "branch")).join("、");
      const good = g.type !== "三刑全";
      items.push(
        <li key={g.detail}>
          <span className={`font-medium ${good ? "text-jade dark:text-jadeDark" : "text-seal"}`}>{g.type}・{g.chars}：</span>
          {good
            ? `${me}和${people}連成一氣，結成一股很強的${g.element ?? ""}的力量，這幾方面的人和事會緊緊綁在一起。`
            : `${me}和${people}三個字湊齊了相刑，糾紛、消耗比一般相刑更重，這幾方面要特別留意。`}
          <span className="text-[10px] opacity-50">　術語：{g.detail}</span>
        </li>
      );
    }
  }
  if (items.length === 0) return <p className="opacity-70">和其他字：沒有合、沖、刑、害、破，這一格比較單純、穩定。</p>;
  return (
    <div>
      <p className="font-medium">和其他字的關係：</p>
      <ul className="list-disc pl-4 space-y-0.5">{items}</ul>
    </div>
  );
}

// Tap-to-explain for one 干/支/藏干 cell (owner 2026-12-05: explain on tap instead of a long legend).
// 2026-12-06 rewrite: a short 白話 story first (who → what it means for you → personality), technical
// terms only in the small separable 「術語」 line, and the source in the 「出處」 line (both admin-only
// candidates, see membership_permissions).
function CellExplain({
  label, pillar, cell, rep, stemCounted, branchCounted, chart, relations,
}: {
  label: string;
  pillar: Pillar;
  cell: string;
  rep?: PositionRep;
  /** Natal chart + its relations: lists this character's 合/沖/刑/害/破 (natal 干/支 only). */
  chart?: Record<string, Pillar>;
  relations?: CellRelations;
  stemCounted?: boolean;
  branchCounted?: boolean;
}) {
  const hidden = displayHiddenStems(pillar.hiddenStems.map((hs, i) => ({ ...hs, role: ["本氣", "中氣", "餘氣"][i] ?? "" })));
  const natal = !!rep;
  const pillarName = natal ? `${label}柱` : label;
  let char = "", element = "", god = "", where = "", who: string[] = [], plainKey = "";
  let personality: ReactNode = null;
  let termExtra = "";
  if (cell === "stem") {
    char = pillar.stem; element = STEM_ELEMENT[char]; god = pillar.stemTenGod;
    where = `${pillarName}天干`; who = rep?.stem ?? []; plainKey = `${label}干`;
    const t = STEM_TRAIT[char];
    if (t && natal) {
      personality = label === "日"
        ? <>{STEM_IMAGE[char] ? `${STEM_IMAGE[char]}，` : ""}{t.core}。優點是{firstFew(t.good, 4)}；要留意{firstFew(t.bad, 3)}。</>
        : <>天干是「別人看得到的你」，這一格是<b>{PILLAR_VIEWER[label]}</b>：{t.core}，{firstFew(t.good, 3)}；有時也會{firstFew(t.bad, 2)}。</>;
    }
  } else if (cell === "branch") {
    const main = pillar.hiddenStems[0];
    char = pillar.branch; element = BRANCH_ELEMENT[char]; god = main?.tenGod ?? "";
    where = `${pillarName}地支`; who = rep?.branch ?? []; plainKey = `${label}支`;
    if (BRANCH_TRAIT[char] && natal) {
      personality = <>地支是「不外露的你」{label === "日" ? "，日支就是你自己的內心" : <>，這一格是<b>{PILLAR_WHO[label]}</b>感受到的你</>}：{firstFew(BRANCH_TRAIT[char], 4)}。</>;
    }
    if (main) termExtra = `；以本氣${main.stem}論`;
  } else {
    const hs = hidden[Number(cell.slice(1))];
    if (!hs) return null;
    char = hs.stem; element = STEM_ELEMENT[char]; god = hs.tenGod;
    where = `${pillarName}地支${pillar.branch}裡藏著的天干`;
    plainKey = rep?.hidden ? `${label}藏` : "";
    termExtra = `；藏干${hs.role}${hs.role === "本氣" ? "，力量最大" : "，力量較小"}`;
  }
  const isSelf = god === "日主" || god === "日元";
  const fam = GOD_FAMILY[god];
  const plain = fam && plainKey ? POSITION_PLAIN[plainKey]?.[fam] : undefined;
  const counted = (cell === "stem" && stemCounted) || (cell === "branch" && branchCounted);
  return simplify(
    <div className="text-[12px] leading-relaxed space-y-1.5">
      <p className="font-medium">
        {where}：{char}（{element}）
        {who.length > 0 && <span className="text-gold">　＝ {who.join("、")}</span>}
        {cell.startsWith("h") && rep?.hidden && <span className="text-gold">　＝ {rep.hidden}</span>}
      </p>
      {isSelf ? (
        <p>這個字就是<b>你自己</b>，整張八字都是拿其他七個字跟它比，看誰幫你、誰跟你競爭、誰給你壓力。</p>
      ) : fam ? (
        <p>
          <span className={`font-medium ${FAMILY_TONE[fam]}`}>對你來說：{FAMILY_HEADLINE[fam]}。</span>
          {plain ?? <>這個字帶來的是{ROLE_PLAIN[fam]}{cell.startsWith("h") ? "，藏在裡面、慢慢才發揮出來" : ""}。</>}
          {GOD_NUANCE[god] && <span className="opacity-80">{GOD_NUANCE[god]}</span>}
        </p>
      ) : null}
      {chart && relations && (cell === "stem" || cell === "branch") && (
        <CellRelationList label={label} level={cell} chart={chart} rel={relations} />
      )}
      {personality && <p className="opacity-90">{personality}</p>}
      {counted && <p className="opacity-80">這個字是幫你的力量，算進「日主分數」裡（分數越高，你越強）。</p>}
      <p className="text-[10px] opacity-50">
        術語：{isSelf ? "日主" : `十神 ${god}${fam ? `（${{ gen: "生我", same: "同我", out: "我生", ctrl: "我剋", ctrlby: "剋我" }[fam]}）` : ""}`}{termExtra}
        {counted ? "；印／比劫，計入日主分數（滿分8，大於4為身強）" : ""}
      </p>
      <p className="text-[9px] opacity-40">出處：21天創造財富讲义 bzday4 pp.3-13（十天干的力量）、bzday5 p.4／bzday20 p.14（四柱的代表）、pp.6-7（十二地支）</p>
    </div>
  );
}

function PillarColumn({
  label,
  pillar,
  stemCounted,
  branchCounted,
  shensha,
  stage,
  showPositions,
  dayStem,
  fromYear,
  selectedCell,
  onCell,
  twoLine,
  detailSel,
  onDetail,
}: {
  /** When given (main natal chart), the 十二長生 / 神煞 explanation is shown by the parent at full width instead of
   *  inside this narrow column (2026-12-27: on phones it wrapped to 1-3 characters a line). Key: "stage" | "star:<i>". */
  detailSel?: string | null;
  onDetail?: (key: string) => void;
  /** Header as two lines — label on top, 十神 in gold below (大運 cards, whose age label is long). */
  twoLine?: boolean;
  label: string;
  pillar: Pillar;
  /** When given, the cell explanation is shown by the parent (full width) instead of inside the column. */
  selectedCell?: string | null;
  onCell?: (cell: string) => void;
  stemCounted?: boolean;
  branchCounted?: boolean;
  shensha?: ShenshaHit[];
  /** 十二長生 of 日干 on this pillar's 地支 — tap to explain. */
  stage?: string;
  /** Show the 讲义 「四柱的代表」 label on each 干/支 (main natal chart only). */
  showPositions?: boolean;
  /** For the 月令 官殺 流年 list. */
  dayStem?: string;
  fromYear?: number;
}) {
  // 2026-12-05: was a native title= tooltip per chip, which the browser draws next to the mouse
  // pointer (not the chip), so with tiny adjacent chips it was easy to read 羊刃's text while on
  // 魁罡; it also never worked on tap. Now the active chip is highlighted and its meaning shows
  // inside the card, right under the chips. Click/tap only (owner 2026-12-05: hover doesn't exist on
  // phones); tapping the same chip again closes it.
  const [ownStar, setOwnStar] = useState<number | null>(null);
  const [ownStage, setOwnStage] = useState(false);
  const ext = !!onDetail;
  const activeStar = ext ? (detailSel?.startsWith("star:") ? Number(detailSel.slice(5)) : null) : ownStar;
  const setActiveStar = (i: number | null) => (ext ? onDetail!(`star:${i ?? activeStar}`) : setOwnStar(i));
  const stageOpen = ext ? detailSel === "stage" : ownStage;
  const setStageOpen = (v: boolean) => (ext ? onDetail!("stage") : setOwnStage(v));
  // Tapped cell: "stem" | "branch" | "h0".."h2" (hidden stem, display order) — explanation below the 藏干 row.
  const [ownCell, setOwnCell] = useState<string | null>(null);
  const cell = onCell ? selectedCell ?? null : ownCell;
  const toggleCell = (k: string) => (onCell ? onCell(k) : setOwnCell(ownCell === k ? null : k));
  const rep = showPositions ? POSITION_REP[label] : undefined;
  const hidden = displayHiddenStems(pillar.hiddenStems.map((hs, i) => ({ ...hs, role: ["本氣", "中氣", "餘氣"][i] ?? "" })));
  const cellRing = (k: string) => (cell === k ? "ring-2 ring-inset ring-gold/70" : "");
  return simplify(
    <div className="border border-black/10 dark:border-white/10 rounded-lg overflow-hidden">
      <div className={`${PILLAR_DOMAIN[label] ? PILLAR_HEADER_H : twoLine ? "h-11" : "h-9"} bg-ink text-paper text-[11px] sm:text-xs flex flex-col items-center justify-center gap-0.5 px-1 py-1 text-center`}>
        {twoLine ? (
          <>
            <span className="leading-tight whitespace-nowrap">{label}</span>
            <span className="leading-tight whitespace-nowrap text-gold">{pillar.stemTenGod}</span>
          </>
        ) : (
          <span className="leading-tight whitespace-nowrap">{label}・{pillar.stemTenGod}</span>
        )}
        {PILLAR_DOMAIN[label] && (
          <span className="text-[9px] sm:text-[10px] text-gold leading-tight">
            {PILLAR_DOMAIN[label]}
          </span>
        )}
        <span className="text-[8px] sm:text-[9px] opacity-50 leading-tight">
          {(PILLAR_AGE_RANGE[label] ?? "").split("・")[0]}
          <span className="hidden sm:inline">{PILLAR_AGE_RANGE[label] ? "・" + PILLAR_AGE_RANGE[label].split("・")[1] : ""}</span>
        </span>
      </div>
      <div onClick={() => toggleCell("stem")} className={`h-16 flex items-center justify-center gap-1 relative cursor-pointer ${stemCounted ? "bg-gold/5" : ""} ${cellRing("stem")}`}>
        {stemCounted && <CountedTag />}
        {rep && <PositionTag items={rep.stem} />}
        <span className="text-4xl font-bold leading-none">{pillar.stem}</span>
        <span className={`text-xs font-medium self-end mb-1 ${WUXING_COLOR[STEM_ELEMENT[pillar.stem]] ?? ""}`}>
          {STEM_ELEMENT[pillar.stem]}
        </span>
      </div>
      <div onClick={() => toggleCell("branch")} className={`h-16 flex items-center justify-center gap-1 relative cursor-pointer border-t border-black/5 dark:border-white/5 ${branchCounted ? "bg-gold/5" : ""} ${cellRing("branch")}`}>
        {branchCounted && <CountedTag />}
        {rep && <PositionTag items={rep.branch} />}
        <span className="text-4xl font-bold leading-none">{pillar.branch}</span>
        <span className={`text-xs font-medium self-end mb-1 ${WUXING_COLOR[BRANCH_ELEMENT[pillar.branch]] ?? ""}`}>
          {BRANCH_ELEMENT[pillar.branch]}
        </span>
      </div>
      <div className="border-t border-black/10 dark:border-white/10 flex divide-x divide-black/5 dark:divide-white/5">
        {hidden.map((hs, i) => (
          <div key={i} onClick={() => toggleCell(`h${i}`)} className={`flex-1 text-center py-1.5 cursor-pointer ${cellRing(`h${i}`)}`}>
            <div className="text-xs font-medium">{hs.stem}</div>
            <div className="text-[10px] opacity-50 leading-tight">
              {hs.tenGod.split("").map((ch, j) => (
                <div key={j}>{ch}</div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {cell && !onCell && (
        <div className="border-t border-black/10 dark:border-white/10 px-2 py-1.5 bg-gold/5">
          <CellExplain label={label} pillar={pillar} cell={cell} />
        </div>
      )}
      {stage && (
        <div className="border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 py-1 px-0.5">
          <button
            type="button"
            onClick={() => setStageOpen(!stageOpen)}
            className={`text-[11px] px-2 py-0.5 rounded border font-medium leading-tight ${
              STAGE_GROUP_CLASS[STAGE_GROUP[stage]]?.idle ?? ""
            } ${stageOpen ? "ring-2 ring-gold" : ""}`}
          >
            {stage}
          </button>
          {showPositions && stageTopics(label, pillar).length > 0 && (
            <span className="text-[9px] text-gold leading-tight text-center">
              看{[...new Set(stageTopics(label, pillar).map((t) => t.topic))].join("・")}
            </span>
          )}
        </div>
      )}
      {stage && stageOpen && !ext && (
        <p className="border-t border-black/10 dark:border-white/10 px-2 py-1.5 text-[10px] leading-snug">
          <StageExplain stage={stage} where={`${label}柱地支`} topics={showPositions ? stageTopics(label, pillar) : []} monthCommand={showPositions && label === "月"} dayStem={dayStem} fromYear={fromYear} />
        </p>
      )}
      {shensha && shensha.length > 0 && (
        <div className="border-t border-black/10 dark:border-white/10 flex flex-wrap gap-1 justify-center px-1.5 py-1.5">
          {shensha.map((s, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setActiveStar(activeStar === i ? null : i)}
              className={`text-[9px] px-1.5 py-0.5 rounded-full border leading-tight ${
                activeStar === i ? SHENSHA_TONE_CLASS[toneOf(s.name)].active : SHENSHA_TONE_CLASS[toneOf(s.name)].idle
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      {shensha && activeStar !== null && shensha[activeStar] && !ext && (
        <p className="border-t border-black/10 dark:border-white/10 px-2 py-1.5 text-[10px] leading-snug">
          <span className={`font-medium ${SHENSHA_TONE_CLASS[toneOf(shensha[activeStar].name)].text}`}>
            {shensha[activeStar].name}（{toneOf(shensha[activeStar].name) === "中" ? "中性" : toneOf(shensha[activeStar].name)}）：
          </span>
          {shensha[activeStar].meaning}
        </p>
      )}
    </div>
  );
}

const RELATION_BADGE: Record<AdjacentRelationType, { char: string; className: string }> = {
  天干合: { char: "合", className: "bg-jade/15 text-jade dark:text-jadeDark border-jade/40" },
  天干遙合: { char: "遙", className: "bg-jade/5 text-jade dark:text-jadeDark border-dashed border-jade/50" },
  地支遙合: { char: "遙", className: "bg-jade/5 text-jade dark:text-jadeDark border-dashed border-jade/50" },
  地支六合: { char: "合", className: "bg-jade/15 text-jade dark:text-jadeDark border-jade/40" },
  "地支三合(半合)": { char: "合", className: "bg-jade/15 text-jade dark:text-jadeDark border-jade/40" },
  // Weak / latent 合 (owner ruling 2026-12-05): dashed border, lighter fill.
  地支拱合: { char: "拱", className: "bg-jade/5 text-jade dark:text-jadeDark border-dashed border-jade/50" },
  地支暗合: { char: "暗", className: "bg-jade/5 text-jade dark:text-jadeDark border-dashed border-jade/50" },
  地支六沖: { char: "沖", className: "bg-seal/15 text-seal border-seal/40" },
  地支六害: { char: "害", className: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/40" },
  地支六破: { char: "破", className: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/40" },
  地支三刑: { char: "刑", className: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/40" },
  地支自刑: { char: "刑", className: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/40" },
  地支子卯刑: { char: "刑", className: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/40" },
};

const RELATION_PLAIN_EXPLANATION: Record<AdjacentRelationType, string> = {
  天干合: "兩者互相吸引、合作愉快，容易一拍即合",
  天干遙合: "兩者隔著一柱遙遙相合，有好感、有牽連，但距離遠、不會合化，力量較弱",
  地支遙合: "兩者隔著一柱遙遙相合，有好感、有牽連，但距離遠、不會合化，力量較弱",
  地支六合: "兩者互相扶持、關係和諧，是加分的組合",
  "地支三合(半合)": "兩者有一定的助力和默契，但不如六合那樣完整",
  地支拱合: "兩者有相合的意願，但缺少居中的子午卯酉，屬潛在、較弱的合，助力有限",
  地支暗合: "兩者私下暗中相合，表面看不出來，多是暗地裡的默契或往來",
  地支六沖: "兩者容易起衝突、意見不合，或帶來變動與不安",
  地支六害: "兩者暗地裡互相牽制、猜忌，容易有說不清的摩擦",
  地支六破: "兩者容易讓原本的計劃或關係被打破、生變",
  地支三刑: "兩者容易有糾紛、口角甚至官非，是比較耗損的組合",
  地支自刑: "容易自己為難自己，遇事優柔寡斷、進退兩難",
  地支子卯刑: "容易因言語不得體或不懂分寸而起摩擦",
};

// 2026-12-05: badges are tap/click targets (phones have no hover). The explanation shows in one
// line under the chart (RelationDetail), replacing the always-visible glossary block.
type RelationSelection = { key: string; pair?: PillarPair; label: string; text: string; level: "stem" | "branch"; note?: string };
function RelationBadge({ type, active, onClick }: { type: AdjacentRelationType; active?: boolean; onClick?: () => void }) {
  const badge = RELATION_BADGE[type];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-4 h-4 rounded-full border flex items-center justify-center text-[9px] font-medium leading-none shrink-0 ${badge.className} ${active ? "ring-2 ring-gold" : ""}`}
    >
      {badge.char}
    </button>
  );
}

// 五行相生相克 (adjacent left-right pillars only, owner: "八字彼此的五行先生相克 - 左右而已") —
// unlike 合/沖/刑/害/破 (sparse, only some pairs match), any two distinct elements always have
// exactly one relationship in the classical generate/control cycle (same element = 比和). Shown
// only when the pair has no 合/沖/刑/害/破 (see RelationConnector, 2026-12-05). Computed purely from GENERATES/CONTROLS/GENERATED_BY/CONTROLLED_BY
// (already used above for 用神's element derivation) — no new table, no backend change needed.
type WuxingRelationType = "生" | "克" | "比";
const WUXING_RELATION_STYLE: Record<WuxingRelationType, string> = {
  生: "bg-jade/15 text-jade dark:text-jadeDark border-jade/40",
  克: "bg-seal/15 text-seal border-seal/40",
  比: "bg-gold/15 text-gold border-gold/40",
};
const WUXING_RELATION_EXPLANATION: Record<WuxingRelationType, string> = {
  生: "一方滋養、助長另一方，帶來支持與助力",
  克: "一方牽制、約束另一方，帶來壓力與磨合",
  比: "五行相同，能量相近，容易同氣相求",
};
// dir: which way the action flows on screen. "toLeft" = the RIGHT pillar 生/克 the LEFT one (drawn
// ◁生, the arrow pointing at the receiver, as in the teacher's chart, e.g. 辛 ◁生 戊 = 戊土生辛金).
function wuxingPairRelation(elLeft: string, elRight: string): { type: WuxingRelationType; dir: "toLeft" | "toRight" | null } {
  if (elLeft === elRight) return { type: "比", dir: null };
  if (GENERATES[elLeft] === elRight) return { type: "生", dir: "toRight" };
  if (CONTROLS[elLeft] === elRight) return { type: "克", dir: "toRight" };
  if (GENERATED_BY[elLeft] === elRight) return { type: "生", dir: "toLeft" };
  return { type: "克", dir: "toLeft" }; // only CONTROLLED_BY[elLeft] === elRight left
}
function WuxingBadge({ elLeft, elRight, active, onClick }: { elLeft: string; elRight: string; active?: boolean; onClick?: () => void }) {
  const rel = wuxingPairRelation(elLeft, elRight);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-4 rounded-full border flex items-center justify-center text-[9px] font-medium leading-none shrink-0 ${rel.dir ? "px-0.5" : "w-4"} ${WUXING_RELATION_STYLE[rel.type]} ${active ? "ring-2 ring-gold" : ""}`}
    >
      {rel.dir === "toLeft" && <span className="text-[7px] mr-px">◁</span>}
      {rel.type}
      {rel.dir === "toRight" && <span className="text-[7px] ml-px">▷</span>}
    </button>
  );
}
function wuxingSentence(left: string, right: string, elLeft: string, elRight: string): string {
  const rel = wuxingPairRelation(elLeft, elRight);
  if (rel.type === "比") return `${left}${elLeft}、${right}${elRight}比和`;
  const [a, ea, b, eb] = rel.dir === "toRight" ? [left, elLeft, right, elRight] : [right, elRight, left, elLeft];
  return `${a}${ea}${rel.type}${b}${eb}`;
}

function RelationConnector({
  relations,
  pair,
  left,
  right,
  selectedKey,
  onSelect,
}: {
  relations: AdjacentRelation[];
  pair: "時日" | "日月" | "月年";
  left: Pillar;
  right: Pillar;
  selectedKey: string | null;
  onSelect: (sel: RelationSelection) => void;
}) {
  const leftStemEl = STEM_ELEMENT[left.stem];
  const rightStemEl = STEM_ELEMENT[right.stem];
  const leftBranchEl = BRANCH_ELEMENT[left.branch];
  const rightBranchEl = BRANCH_ELEMENT[right.branch];
  const pick = (key: string, label: string, text: string) => onSelect({ key, pair, label, text, level: key.includes("-s") ? "stem" : "branch" });
  const stemRels = relations.filter((r) => r.type === "天干合");
  const branchRels = relations.filter((r) => r.type !== "天干合");
  // 2026-12-05, owner compared against the teacher's own 排盤 system: there, a 生/克 marker only
  // appears when that pair has NO 合/沖/刑/害/破. The specific relationship takes precedence over
  // the generic five-element one (e.g. 丙辛 shows only 合, not 合+克; 酉戌 shows only 害, not
  // 生+害; 未戌 shows only 刑/破, not 比+刑+破). All 6 pairs of the [出生日期已移除] chart match after this.
  return (
    <div className="flex flex-col items-center w-6 shrink-0">
      <div className={PILLAR_HEADER_H} />
      <div className="h-16 flex items-center justify-center gap-0.5">
        {stemRels.map((r, i) => {
          const key = `${pair}-s-${i}`;
          return <RelationBadge key={i} type={r.type} active={selectedKey === key}
            onClick={() => pick(key, `${r.type.replace(/^地支|^天干/, "")}（${r.detail}）`, RELATION_PLAIN_EXPLANATION[r.type])} />;
        })}
        {stemRels.length === 0 && (
          <WuxingBadge elLeft={leftStemEl} elRight={rightStemEl} active={selectedKey === `${pair}-sw`}
            onClick={() => { const r = wuxingPairRelation(leftStemEl, rightStemEl);
              pick(`${pair}-sw`, `天干${r.type}（${wuxingSentence(left.stem, right.stem, leftStemEl, rightStemEl)}）`, WUXING_RELATION_EXPLANATION[r.type]); }} />
        )}
      </div>
      <div className="h-16 flex flex-col items-center justify-center gap-0.5">
        {branchRels.length === 0 && (
          <WuxingBadge elLeft={leftBranchEl} elRight={rightBranchEl} active={selectedKey === `${pair}-bw`}
            onClick={() => { const r = wuxingPairRelation(leftBranchEl, rightBranchEl);
              pick(`${pair}-bw`, `地支${r.type}（${wuxingSentence(left.branch, right.branch, leftBranchEl, rightBranchEl)}）`, WUXING_RELATION_EXPLANATION[r.type]); }} />
        )}
        {branchRels.map((r, i) => {
          const key = `${pair}-b-${i}`;
          return <RelationBadge key={i} type={r.type} active={selectedKey === key}
            onClick={() => pick(key, `${r.type.replace(/^地支|^天干/, "")}（${r.detail}）`, RELATION_PLAIN_EXPLANATION[r.type])} />;
        })}
      </div>
    </div>
  );
}

// 四柱涵義 (per-pillar life-domain meaning) — owner-provided reference material (2026-07-20
// screenshots: 「四柱說明」/「日柱／年柱／時柱／月柱」classical descriptions), used ONLY to give
// each adjacent-pillar-pair's 合/沖/刑/害/破 badge context on WHICH relationship it affects —
// not re-derived or guessed. 年柱=祖輩/父母宮/幼年運(1-20), 月柱=父母宮/兄弟宮/青年運(21-40)，
// 日柱=己身(幹)/配偶(支)/中年運(41-60), 時柱=子女宮/晚年運(61-80).
const PILLAR_PAIR_MEANING: Record<PillarPair, string> = {
  // 資產 added 2026-12-05 (owner-confirmed): 21天創造財富的八字課程 讲义 bzday2.pdf p.4-5
  // 「時柱 = 資產 最終要求」; 超越命運終極班 2023讲义 p.43 「累積一生的錢財到了晚年…」.
  時日: "時柱＝子女、晚輩、晚年與資產（一生財富的最終歸宿）；日柱＝您自己與配偶——這段關係，反映您與子女、晚輩之間的緣分，以及晚年的財富積累",
  日月: "日柱＝您自己與配偶；月柱＝父母、兄弟姊妹與事業——這段關係，反映您與父母、工作環境之間的互動",
  月年: "月柱＝父母、早年事業；年柱＝祖輩、家族根基——這段關係，反映家族根基與早年運勢的起伏",
  // Non-adjacent pairs (owner ruling 2026-12-05: counted, but weaker than neighbours).
  時月: "時柱＝子女、晚年與資產；月柱＝父母、兄弟與事業——反映事業與晚年、子女之間的牽連",
  日年: "日柱＝您自己與配偶；年柱＝祖輩、家族根基——反映自身、婚姻與家族根基之間的牽連",
  時年: "時柱＝子女、晚年；年柱＝祖輩、早年——反映一生頭尾的呼應",
};
const DISTANCE_LABEL: Record<number, string> = { 1: "相鄰", 2: "隔一柱，力量較弱", 3: "相隔最遠，力量最弱" };

const GROUP_EXPLANATION: Record<GroupRelation["type"], string> = {
  三會局: "三個地支同屬一個方位（方局），是地支組合中氣勢最強的",
  三合局: "三個地支合成一局（可以隔柱），彼此團結、互相牽引",
  三刑全: "三刑齊全，比兩支相刑更重，需留意糾紛、口角、官非或傷病",
};
const GROUP_STYLE: Record<GroupRelation["type"], string> = {
  三會局: "bg-jade/15 text-jade dark:text-jadeDark border-jade/40",
  三合局: "bg-jade/15 text-jade dark:text-jadeDark border-jade/40",
  三刑全: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/40",
};

// 隔柱關係 + 全局組合 (2026-12-05 relations audit). Compact tappable chips under the chart; the
// explanation goes into the same RelationDetail panel as the adjacent badges.
function MoreRelations({ others, groups, selectedKey, onSelect }: {
  others: AdjacentRelation[];
  groups: GroupRelation[];
  selectedKey: string | null;
  onSelect: (sel: RelationSelection) => void;
}) {
  if (others.length === 0 && groups.length === 0) return null;
  const chip = (key: string, cls: string, text: string, onClick: () => void, dim?: boolean) => (
    <button key={key} type="button" onClick={onClick}
      className={`px-1.5 py-0.5 rounded-full border text-[10px] leading-none ${cls} ${dim ? "opacity-70" : ""} ${selectedKey === key ? "ring-2 ring-gold" : ""}`}>
      {text}
    </button>
  );
  return simplify(
    <div className="mt-2 space-y-1 text-[10px]">
      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="opacity-60 mr-0.5">全局組合</span>
          {groups.map((g, i) => {
            const key = `g-${i}`;
            const name = g.type === "三刑全" ? `${g.chars}三刑` : `${g.chars}${g.type === "三會局" ? "三會" : "三合"}${g.element ?? ""}局`;
            const huaNote = g.type === "三刑全" ? undefined
              : g.hua ? `已合化為${g.element}，該五行力量加大，並改變用神判斷`
              : "成局但月令不引化（不化），五行屬性與用神判斷不變";
            return chip(key, GROUP_STYLE[g.type], `${name}（${[...g.positions].sort((a, b) => "時日月年".indexOf(a) - "時日月年".indexOf(b)).join("")}）`, () =>
              onSelect({ key, label: name, text: GROUP_EXPLANATION[g.type], level: "branch", note: huaNote }));
          })}
        </div>
      )}
      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="opacity-60 mr-0.5">隔柱關係（較弱）</span>
          {others.map((r, i) => {
            const key = `o-${i}`;
            const [l, rr] = PAIR_SIDES[r.pillars];
            const name = r.type.replace(/^地支|^天干/, "");
            return chip(key, RELATION_BADGE[r.type].className, `${l}${rr} ${r.detail.replace(/（[^）]*）$/, "")}`, () =>
              onSelect({ key, pair: r.pillars, label: `${name}（${r.detail}）`, text: RELATION_PLAIN_EXPLANATION[r.type], level: r.type.startsWith("天干") ? "stem" : "branch",
                note: DISTANCE_LABEL[r.distance ?? 2] }), true);
          })}
        </div>
      )}
    </div>
  );
}

function RelationDetail({ selection }: { selection: RelationSelection | null }) {
  if (!selection) return null;
  return simplify(
    <div className="mt-2 rounded-md border border-gold/30 bg-gold/5 px-3 py-2 text-[11px] leading-snug">
      <p>
        <span className="font-medium text-gold">{selection.label}：</span>
        {selection.text}
        {selection.note && <span className="opacity-70">（{selection.note}）</span>}
      </p>
      {selection.pair && (() => {
        const [l, r] = PAIR_SIDES[selection.pair!];
        const isStem = selection.level === "stem";
        const lp = POSITION_REP[l], rp = POSITION_REP[r];
        return (
          <p className="mt-1">
            <span className="text-gold">
              {l}{isStem ? "干" : "支"}「{(isStem ? lp.stem : lp.branch).join("・")}」↔ {r}{isStem ? "干" : "支"}「{(isStem ? rp.stem : rp.branch).join("・")}」
            </span>
            <span className="opacity-60">（{isStem ? "天干＝表現性格，外在、看得見的互動" : "地支＝內在性格，內在、深層的關係"}）</span>
          </p>
        );
      })()}
      {selection.pair && <p className="opacity-60 mt-1">{PILLAR_PAIR_MEANING[selection.pair]}</p>}
    </div>
  );
}

const POSITION_LABEL: Record<string, string> = {
  年干: "年柱天干", 月干: "月柱天干", 時干: "時柱天干",
  年支: "年柱地支", 月支: "月柱地支", 日支: "日柱地支", 時支: "時柱地支",
};

// 從強 with 官殺 among the 用神 (owner 2026-12-09): 「以身弱取用神」 + 天干有印 → 官殺 is a 用神 (讲义 p.49), because it feeds
// the 印 (殺印相生). Members asked why 「壓力」 is good for them, so say it in 白話; the rule goes to 術語.
function officerFeedsYin(sp: SpecialPattern, dmEl: string): { plain: string; term: string } | null {
  if (sp.family !== "專旺格") return null;
  const officerEl = Object.keys(CTRL_OF).find((k) => CTRL_OF[k] === dmEl) ?? "";
  const yinEl = Object.keys(GEN_OF).find((k) => GEN_OF[k] === dmEl) ?? "";
  if (!sp.usefulElements.includes(officerEl)) return null;
  return {
    plain: `為什麼「${officerEl}」也有用？${officerEl}本來代表壓力和約束，會剋${dmEl}；但你的八字裡有${yinEl}接住它：${officerEl}生${yinEl}、${yinEl}生${dmEl}，所以這股壓力不會直接打到你，反而變成養分。`,
    term: `官殺生印（殺印相生）：身弱且天干有印，官殺也是用神（讲义 p.49）`,
  };
}

// 從強/從弱 (teacher's 日主分數 cut-offs, owner 2026-12-09): what it means for this chart, in plain words; the reason goes in the
// separable 「術語」 line (admin-only later, see CLAUDE.md access model).
function SpecialPatternNote({ sp, dmEl }: { sp: SpecialPattern; dmEl: string }) {
  const [u0, u1] = sp.usefulElements;
  const feeds = officerFeedsYin(sp, dmEl);
  const plain = sp.family === "專旺格"
    ? `你的八字裡${dmEl}和生${dmEl}的${u1}佔了絕大部分，力量非常集中。這種八字不用一般「太強就要削弱」的方法，而是順著這股力量走：多借${u0}、${u1}的能量，發揮你的衝勁和主見；最要避開的是${sp.avoidElements.join("、")}，因為它會跟這股強勢硬碰。`
    : `你的日主本身幾乎沒有支援，整個八字由${sp.usefulElements.join("、")}的力量主導。這種八字要「順勢而為」：跟著最強的力量走（用神${sp.usefulElements.join("＞")}），善用環境和別人的資源；反而不宜硬去補強自己（${sp.avoidElements.join("、")}）。`;
  return simplify(
    <div className="mt-3 p-3 rounded-lg border border-gold/40 bg-gold/5 text-xs leading-relaxed">
      <p className="font-medium text-gold mb-1">特殊格局：{sp.short}</p>
      <p>{plain}</p>
      {feeds && <p className="mt-1">{feeds.plain}</p>}
      <p className="text-[10px] opacity-50 mt-1.5">術語：{sp.name}。{sp.reasons.join("；")}。{feeds ? `${feeds.term}。` : ""}</p>
    </div>
  );
}

// 空亡 for 大運/流年/流月 (owner 2026-12-09: 「把空亡年月標記出來，或者註明在流年提醒裡」). Course: 超越命運八字
// 2022 Part 2 p.94 (日空亡所代表的凶相) and pp.98-99 (大運空亡 = a 大運 whose 地支 is one of the 日空亡). The
// slides show 大運 only; 流年/流月 use the same check at the owner's request.
const VOID_PLAIN = "容易錢財留不住、運勢不太順、情緒起伏、得不到別人幫忙、常忘東忘西、容易做錯決定";
const VOID_ADVICE = "重要決定多想一步、多找可靠的人商量，理財保守一點，重要事情記下來。";
function VoidTag({ className = "" }: { className?: string }) {
  return <span className={`px-1 py-px rounded text-[9px] leading-none bg-black/60 text-white dark:bg-white/70 dark:text-ink font-medium ${className}`}>空亡</span>;
}

// 日主分數 out of 8 (owner ruling 2026-12-09: the teacher's weighted score; was the 八分法 count out of 7).
// label: 身強/身弱, or 從強/從弱 for a 從 chart (whose category is the 用神 side, i.e. the opposite word).
function StrengthGauge({ score, label }: { score: number; label: string }) {
  const pct = Math.round((score / 8) * 100);
  return simplify(
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="text-2xl font-semibold text-gold">
          {label}
          <span className="text-sm font-normal opacity-60 ml-2">日主 {score} / 8 分</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gold rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between text-[10px] opacity-50 mt-1">
        <span>0 · 極弱</span>
        <span>4 · 中和</span>
        <span>8 · 極強</span>
      </div>
    </div>
  );
}

// Ages are 虛歲 by 干支 year (owner rulings 2026-12-05, as in the teacher's reports): age 1 is the 干支 year of
// birth (立春), so a January birth counts from the previous calendar year. The worker sends gzBirthYear and
// each 大運's startYear (lib/ages.ts) — the portal never re-derives them.
function xuAgeIn(year: number, gzBirthYear: number): number {
  return year - gzBirthYear + 1;
}
/** 虛歲 of a 大運's first and last year. */
function xuAgeRange(gzBirthYear: number, startYear: number): string {
  return `${xuAgeIn(startYear, gzBirthYear)}~${xuAgeIn(startYear + 9, gzBirthYear)}`;
}

// 三組分區標題 (owner request 2026-07-19: "八字全解的排版次序好像不太理想" — 24 張卡片原本平鋪
// 一路排下去，沒有分組。分成「我是誰」（命局本身，不隨年份變動）／「時機」（大運流年觸發的一切）／
// 「人生各領域」（感情/子女/健康/財富）三組，並加上小標題，方便掃視與定位。詳見已核准的預覽稿。
// 「犯太歲（時柱 丙申・投資/子女/下屬）」… → the most serious level only, e.g. 「嚴重太歲」.
const TAI_SUI_ORDER = ["嚴重太歲", "严重太岁", "重太歲", "重太岁", "犯太歲", "犯太岁"];
function taiSuiLevel(labels: string[]): string | null {
  const levels = labels.map((l) => l.split("（")[0].trim());
  return TAI_SUI_ORDER.find((o) => levels.includes(o)) ?? levels[0] ?? null;
}

function ProfileField({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2 min-w-0">
      <span className="opacity-60 shrink-0 whitespace-nowrap w-[5em]">{k}：</span>
      <span className="whitespace-nowrap min-w-0">{children}</span>
    </div>
  );
}

// 五行強弱 in 白話 (owner 2026-12-06: 「什麼是從兒格？」 — the pattern name is jargon). The row shows
// a plain label; ⓘ explains what it means for this chart; the 讲义 name and reasons go to 術語.
const PATTERN_PLAIN_LABEL: Record<string, string> = {
  從財格: "從弱（順勢求財）", 從殺格: "從弱（順勢擔責任、求地位）", 從兒格: "從弱（順勢發揮才華）", 從勢格: "從弱（順著大勢走）", 從弱格: "從弱（順著大勢走）",
};
function patternLabel(sp: SpecialPattern): string {
  return sp.family === "專旺格" ? `從強（${sp.short.replace(/^從強（全盤(.)氣）$/, "$1")}氣特別旺）` : PATTERN_PLAIN_LABEL[sp.name] ?? sp.short;
}
function StrengthExplain({ strength, dmEl }: { strength: DayMasterStrengthResult; dmEl: string }) {
  const sp = strength.specialPattern;
  const out = GEN_OF[dmEl], wealthEl = CTRL_OF[dmEl];
  const officerEl = Object.keys(CTRL_OF).find((k) => CTRL_OF[k] === dmEl) ?? "";
  let body: ReactNode;
  if (!sp) {
    body = strength.category === "身強"
      ? <>你的命主（{dmEl}）在八字裡力量足、有底氣，像一個體力很好的人：適合把力氣用出去——發揮才華、賺錢、承擔事業，反而最順。</>
      : <>你的命主（{dmEl}）在八字裡力量偏弱，像一個需要補給的人：有人支持（長輩、貴人、學習）和有夥伴幫忙的時候最順，不適合一個人硬扛太多。</>;
  } else if (sp.family === "專旺格") {
    body = <>你的八字幾乎被「{dmEl}」這一股氣佔滿，一氣獨旺。這種情況不要去壓它，而是順著這股氣發揮：做符合自己本性的事，靠自己的強項走出路。</>;
  } else {
    const intro = <>你的命主（{dmEl}）在八字裡力量很弱，周圍幾乎都是另一股很強的力量。這時不是去「補強自己」，而是像小船順著大水走——<b>順著那股最旺的力量，反而最順</b>。</>;
    const tail: Record<string, ReactNode> = {
      從兒格: <>這股力量是「{out}」，代表你的<b>才華、表達、創意和付出</b>。所以順著它走：多發揮所長、多表現，靠點子、手藝和表達帶來收入（「{out}」再生出的「{CTRL_OF[dmEl]}」就是你的財）。</>,
      從財格: <>這股力量是「{wealthEl}」，代表<b>錢財、資源和實際收穫</b>。所以順著它走：專心經營、理財、做生意，把心力放在能賺錢、能累積的事上。</>,
      從殺格: <>這股力量是「{officerEl}」，代表<b>責任、規矩、地位和壓力</b>。所以順著它走：進入有制度的機構、擔起責任、往管理和職位發展，而不是單打獨鬥。</>,
      從勢格: <>這裡沒有單一最旺的力量，而是<b>才華、錢財、責任</b>幾股一起很旺。所以順著整體大勢走，配合環境和團隊，不要硬撐自己。</>,
    };
    body = <>{intro}{tail[sp.name] ?? null}</>;
  }
  return simplify(
    <div className="text-xs leading-relaxed space-y-1.5">
      <p>{body}</p>
      {sp && (
        <p>對你最有利的五行依次是<b className="text-jade dark:text-jadeDark">{sp.usefulElements.join("＞")}</b>；最好避開<b className="text-seal">{sp.avoidElements.join("、")}</b>——那等於逆著大勢走。</p>
      )}
      {sp && officerFeedsYin(sp, dmEl) && <p>{officerFeedsYin(sp, dmEl)!.plain}</p>}
      <p className="text-[10px] opacity-50">
        術語：{sp ? `${sp.name}（${sp.family}）；${sp.reasons.join("；")}${officerFeedsYin(sp, dmEl) ? `；${officerFeedsYin(sp, dmEl)!.term}` : ""}` : `${strength.category}，日主 ${strength.score}分（比劫＋印的五行分數，滿分8，大於4為身強）`}
      </p>
      <p className="text-[9px] opacity-40">出處：{sp ? "老師排盤的日主分數（≥6.5 從強、≤1.8 從弱）" : "老師排盤的日主分數（五行分配）；用神規則 讲义 p.49"}</p>
    </div>
  );
}

// Personal (not definitional) reading of 五行分配: which elements dominate / are scarce, what that
// role means for THIS day master, and how it lines up with the person's 用神 (all computed values).
const ROLE_PLAIN: Record<string, string> = {
  same: "你自己和朋友、同伴、競爭者的力量", gen: "靠山、長輩、學習與保護的力量", out: "才華、表達、創意與付出的力量",
  ctrl: "賺錢、理財與掌控的力量", ctrlby: "事業、責任、規矩與壓力的力量",
};
const GEN_OF: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CTRL_OF: Record<string, string> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" };
function roleOf(el: string, dmEl: string): string {
  if (el === dmEl) return "same";
  if (GEN_OF[el] === dmEl) return "gen";
  if (GEN_OF[dmEl] === el) return "out";
  if (CTRL_OF[dmEl] === el) return "ctrl";
  return "ctrlby";
}
function wuxingPersonal(dist: { element: string; percent: number }[], dmEl: string, useful: string[]): string {
  const sorted = [...dist].sort((a, b) => b.percent - a.percent);
  const top = sorted[0];
  const second = sorted[1];
  const minP = sorted[sorted.length - 1].percent;
  const lows = sorted.filter((w) => w.percent <= Math.max(minP, 5));
  const parts: string[] = [];
  parts.push(`你的八字裡「${top.element}」最多（${top.percent}%），代表${ROLE_PLAIN[roleOf(top.element, dmEl)]}在你身上最明顯；「${second.element}」其次（${second.percent}%），是${ROLE_PLAIN[roleOf(second.element, dmEl)]}。`);
  if (lows.length && lows[0] !== top) {
    parts.push(`最少的是${lows.map((w) => `「${w.element}」（${w.percent}%）`).join("、")}，也就是${lows.map((w) => ROLE_PLAIN[roleOf(w.element, dmEl)]).join("，以及")}比較不足。`);
  }
  const usefulLow = useful.filter((u) => lows.some((w) => w.element === u));
  const usefulTop = useful.filter((u) => u === top.element || u === second.element);
  if (useful.length) {
    if (usefulLow.length) {
      parts.push(`對你最有幫助的五行是${useful.join("、")}，其中${usefulLow.join("、")}正好是你八字裡最缺的——就像田地缺水，要從生活中「借」進來：多用${usefulLow.map((e) => ELEMENT_COLOR_SHORT[e]).join("、")}，多往${usefulLow.map((e) => ELEMENT_DIRECTION_SHORT[e]).join("、")}方發展。`);
    } else if (usefulTop.length) {
      parts.push(`對你最有幫助的五行是${useful.join("、")}，你八字裡本身就有不少${usefulTop.join("、")}，好好發揮就是你的優勢。`);
    } else {
      parts.push(`對你最有幫助的五行是${useful.join("、")}，生活中可以多借助它們的力量。`);
    }
  }
  if (!useful.includes(top.element)) parts.push(`「${top.element}」已經很多，不需要再刻意加強。`);
  parts.push("五行多或少本身沒有好壞，重點是讓整體平衡。");
  return parts.join("");
}

// 新版 (owner 2026-12-20): each section is a tab with a numbered gold heading; classic keeps the small gold line.
const SECTION_SUB: Record<string, string> = {
  我是誰: "你的八字本身：性格、強弱、用神。點任何一個字，看它對你代表什麼。",
  時機: "先看今年，再看這步大運，最後看每個月。",
  人生各領域: "財富、感情、健康、貴人，一輩子都適用的重點。",
};
function SectionHeading({ n, label }: { n: string; label: string }) {
  return simplify(
    <>
      <p className="c-only text-xs font-semibold text-gold tracking-wide flex items-center gap-2 pt-2">
        <span className="w-1.5 h-1.5 rounded-full bg-gold inline-block" />
        {n} {label}
      </p>
      <StepHead n={"①②③".indexOf(n) + 1} title={label} sub={SECTION_SUB[label]} />
    </>
  );
}

const STRENGTH_PLAIN: Record<string, string> = {
  身強: "你自己的力量夠，適合主動出擊，把力氣用在對的地方。",
  身弱: "你需要借助外力，多靠團隊、貴人和學習來加強自己。",
};

/** 新版 only: a summary of the chart above the three tabs (日主, 日主分數, 用神, 財富/貴家康能量). */
function BaziHero({ result }: { result: BaziComprehensiveResponse }) {
  const st = result.dayMasterStrength;
  const dm = result.chart.day.stem;
  const dmEl = STEM_ELEMENT[dm];
  const sp = st.specialPattern;
  const label = sp ? (sp.name.startsWith("從強") ? "從強" : "從弱") : st.category;
  const trait = STEM_TRAIT[dm];
  const useful = rankedUseful(st, "stem", dmEl);
  const en = st.energies;
  return simplify(
    <div hidden className="g-only g-hero">
      <div className="g-step">
        <p className="g-eyebrow">你是誰・日主</p>
        <div className="flex items-center gap-4 mt-2">
          <span className="g-dm">{dm}</span>
          <div className="min-w-0">
            <p className="text-lg font-extrabold">{dm}{dmEl}{trait ? `・${trait.type}` : ""}</p>
            {trait && <p className="text-xs opacity-75 leading-relaxed mt-1">{trait.good.split("、").slice(0, 4).join("、")}</p>}
          </div>
        </div>
      </div>
      <div className="g-step">
        <ScoreTile lab="日主" num={st.score.toFixed(1)} sub="分・滿分 8" eyebrow="你的底子" verdict={label}
          tone={label === "身強" || label === "從強" ? "good" : "flat"} note={sp ? sp.short : STRENGTH_PLAIN[st.category]} />
      </div>
      <div className="g-step">
        <p className="g-eyebrow">對你有幫助的五行（用神）</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {useful.map((el) => (
            <span key={el} className={"g-chip " + (WUXING_COLOR[el] ?? "")}>{el}</span>
          ))}
        </div>
        {en && (
          <div className="grid grid-cols-2 gap-2 mt-3">
            <div className="g-mini"><p className="text-[11px] opacity-70">財富能量</p><p className={"text-xl font-extrabold " + (WUXING_COLOR[en.wealth.element] ?? "")}>{en.wealth.element}</p></div>
            <div className="g-mini"><p className="text-[11px] opacity-70">貴家康能量</p><p className={"text-xl font-extrabold " + (WUXING_COLOR[en.guiJiaKang.element] ?? "")}>{en.guiJiaKang.element}</p></div>
          </div>
        )}
      </div>
    </div>
  );
}

const G_TABS: { n: 1 | 2 | 3; label: string }[] = [{ n: 1, label: "我是誰" }, { n: 2, label: "時機：大運流年" }, { n: 3, label: "人生各領域" }];
function GTabs({ tab, onTab }: { tab: 1 | 2 | 3; onTab: (n: 1 | 2 | 3) => void }) {
  return simplify(
    <div hidden className="g-only g-tabs">
      {G_TABS.map((t) => (
        <button key={t.n} onClick={() => onTab(t.n)} className={"g-tab" + (tab === t.n ? " g-tab-on" : "")}>
          <span className="g-tabn">{t.n}</span>{t.label}
        </button>
      ))}
    </div>
  );
}

// 太歲來「沖」per natal pillar — 超越命運終極班 2023讲义 p.249 (items 1-4 = 年/月/日/時). A 反吟 always
// includes the branch 沖; for a 伏吟 (same 干支) the same pillar is the one being stirred.
const TAI_SUI_PILLAR_NOTE: Record<"年" | "月" | "日" | "時", string> = {
  年: "容易與長上、上司起衝突，意見不合或不懂得忍讓，同時需注意身體狀況。",
  月: "心性會產生變化，想動、會主動做改變，以前不敢做的今年敢做；和平輩、兄弟之間易有衝突。",
  日: "未婚：會有人追（紅鸞星動），配偶較易出現，內心也想創業。已婚：夫妻易起衝突、吵架或婚變。",
  時: "事業會有大的起伏（有人爭取職位），和部屬較易不合；和小孩較有衝突，但事業行動力佳。",
};

// 遇太歲的宜忌. Sources (all in the course folder): 增运攻略 2022 p.17-18 / 2023 p.21-22 「犯太岁注意事项」
// 「化解太岁的方法」 (product pitches left out); 讲义 p.305 + p.373 (犯太歲 is one of the health warning
// conditions); 八字班 Part 2 Day 2 lecture (reduce stress, look after health).
function TaiSuiDosDonts() {
  const [open, setOpen] = useState(false);
  return simplify(
    <div className="mb-3">
      <button type="button" onClick={() => setOpen(!open)} className="text-[11px] text-seal underline decoration-dotted underline-offset-2">
        {open ? "收起遇太歲宜忌 ▲" : "遇太歲宜忌 ▼"}
      </button>
      {open && (
        <div className="mt-2 grid sm:grid-cols-2 gap-2 text-[11px] leading-relaxed">
          <div className="p-2.5 rounded border border-jade/30 bg-jade/5">
            <p className="font-medium text-jade dark:text-jadeDark mb-1">宜</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>說話有分寸，避免爭吵，免得禍從口出、引發連鎖壞事</li>
              <li>多行善積德、做善事，為自己積福</li>
              <li>多參與喜慶活動沾喜氣（婚宴、生日宴、入伙、開業）</li>
              <li>多接觸正能量的人、事、物</li>
              <li>減輕壓力、注意養生與健康檢查（太歲影響健康與運勢）</li>
              <li>被沖到的那一柱所代表的方面要多留意（點年份下的紅字看說明）</li>
              <li>可到正規寺廟拜太歲或請太歲符，祈求流年平安</li>
            </ul>
          </div>
          <div className="p-2.5 rounded border border-seal/30 bg-seal/5">
            <p className="font-medium text-seal mb-1">忌</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>出席喪禮白事、醫院探病、監獄等負能量集中的地方</li>
              <li>到陰氣重的地方，例如月子中心、殯儀館</li>
              <li>接觸負能量的人，捲入口舌糾紛或與人起衝突</li>
              <li>在壓力大、身體已有警訊時還硬撐（嚴重太歲尤其要注意）</li>
            </ul>
          </div>
          <p className="sm:col-span-2 text-[10px] opacity-50">
            出處：課程《增運攻略》犯太歲注意事項／化解方法；讲义 p.249（太歲來沖・各柱）、p.305、p.373（犯太歲列為健康須注意條件）。「生肖」灰字為廟宇算法（流年地支對出生年支：值／沖／刑／害／破），僅供對照。
          </p>
        </div>
      )}
    </div>
  );
}

// 八字喜X的建議 — 超越命運終極班 2023讲义 pp.82-84, per 五行 (text kept as in the book).
const ELEMENT_ADVICE: Record<string, { color: string; direction: string; numbers: string; time: string; season: string; home: string; health: string; sport: string; work: string }> = {
  木: { color: "綠色為主，也可用青色、碧綠色（室內裝璜、穿衣、車子）", direction: "東方（住朝東、睡房在東方、睡房東方有窗、辦公桌朝東）", numbers: "3 與 8", time: "上午三點至七點", season: "春天、清風徐來的天氣；卯月、寅月、兔年、虎年", home: "木床有利健康", health: "神經系統、肝、膽", sport: "高爾夫球、公園散步、徒步樹林等戶外運動", work: "和木有關的工作" },
  火: { color: "紅色為主，也可用紫色、赤色（室內裝璜、穿衣、車子）", direction: "南方（住朝南、睡房在南方、睡房南方有窗、辦公桌朝南）", numbers: "2 與 7", time: "上午九點至下午一點", season: "夏天、熱天氣；午月、巳月、馬年、蛇年", home: "木床有利健康", health: "心臟系統、血液循環、眼睛", sport: "籃球、網球、排球、騎單車等戶外運動", work: "和火有關的工作" },
  土: { color: "棕黃色為主，也可用黃色、棕色、咖啡色（室內裝璜、穿衣、車子；帶古玉很不錯）", direction: "中間（睡房在房子中間、辦公桌靠房子中間）", numbers: "0 與 5", time: "上午與下午二點、八點左右", season: "四季交接之時段；丑、辰、未、戌月，牛、龍、羊、狗年", home: "起居環境和氣候不要太乾或太濕", health: "消化系統、脾、肌肉", sport: "園藝、露營、走路；下棋或參加宗教活動", work: "和土有關的工作" },
  金: { color: "白色為主，也可用粉色（室內裝璜、穿衣、車子）", direction: "西方（住朝西、睡房在西方、睡房西方有窗、辦公桌朝西）", numbers: "4 與 9", time: "下午三點至七點", season: "秋天；申月、酉月、猴年、雞年", home: "金屬床有利健康", health: "呼吸系統、肺、腸", sport: "武術、擊搏、兵器運動、健身房", work: "和金有關的工作" },
  水: { color: "黑色為主，也可用藍色、玄色（深黑）（室內裝璜、穿衣、車子；帶珠寶也不錯）", direction: "北方（住朝北、睡房在北方、睡房北方有窗、辦公桌朝北）", numbers: "1 與 6", time: "晚上九點至上午一點", season: "冬天、冷天氣；亥月、子月、豬年、鼠年", home: "金屬床或水床有利健康", health: "腎臟系統", sport: "游泳、潛水、滑雪、釣魚、溜冰", work: "和水有關的工作" },
};
// 五行行業 — 超越命運終極班 2023讲义 pp.147-148 (verbatim list per element). Replaces the vague
// 「和X有關的工作」 (owner 2026-12-05: normal people don't know what 木 means).
const ELEMENT_INDUSTRIES: Record<string, string> = {
  木: "農業、商品、教育、文化活動、時尚、木工藝品、家具、木材、房地產開發",
  火: "能源、石油和天然氣、資訊科技與電訊、餐飲和招待、創業（Startups）、娛樂、媒體、醫藥、航空",
  土: "房地產、保險、託管服務、建築、採礦、土地測量、耐用品、古董、建築材料、信託基金",
  金: "汽車和製造業、法律、軍工、金融、銀行、首飾、硬件、金匠、西藥、機械",
  水: "旅遊、食品與飲料、快速消費品、物流運輸、策略顧問、水上運動、新聞",
};
// 「借X」 in plain words: the everyday items/choices from the same 讲义 pp.82-84 table, made concrete.
const ELEMENT_BORROW: Record<string, string[]> = {
  木: ["穿綠色、青色衣服，用綠色的錢包、手機殼、車子", "家裡用綠色系裝潢，睡木床", "睡房、辦公桌放在東方或朝東", "選用含 3、8 的號碼（電話、車牌、門牌）"],
  火: ["穿紅色、紫色衣服，用紅色系的錢包、手機殼、車子", "家裡用紅、紫色系裝潢，睡木床", "睡房、辦公桌放在南方或朝南", "選用含 2、7 的號碼（電話、車牌、門牌）"],
  土: ["穿黃色、棕色、咖啡色衣服，用同色系的錢包、車子；可戴古玉", "家裡用黃、棕色系裝潢，環境不要太乾或太濕", "睡房、辦公桌靠房子中間", "選用含 0、5 的號碼（電話、車牌、門牌）"],
  金: ["穿白色、粉色衣服，用白色系的錢包、手機殼、車子", "家裡用白色系裝潢，睡金屬床", "睡房、辦公桌放在西方或朝西", "選用含 4、9 的號碼（電話、車牌、門牌）"],
  水: ["穿黑色、藍色衣服，用黑、藍色系的錢包、手機殼、車子；可戴珠寶", "家裡用黑、藍色系裝潢，睡金屬床或水床", "睡房、辦公桌放在北方或朝北", "選用含 1、6 的號碼（電話、車牌、門牌）"],
};

// Extra colours per 五行: 奇門風水講義 十天干 pp.27-45 (甲 青綠, 乙 蒼碧綠, 丙丁 紅紫, 戊 黃棕, 己 黃, 庚辛 白粉,
// 壬 黑藍, 癸 黑玄) and 八卦 pp.53-60 (艮 黃棕咖啡, 離 紅赤紫). 藍 is kept under 水 only (巽木 also lists it).
const ELEMENT_COLOR_SHORT: Record<string, string> = { 木: "綠、青色", 火: "紅、紫色", 土: "黃、棕、咖啡色", 金: "白、粉色", 水: "黑、藍色" };
const ELEMENT_DIRECTION_SHORT: Record<string, string> = { 木: "東", 火: "南", 土: "中", 金: "西", 水: "北" };

// 六十甲子 lifetime grid (worker lib/lifeGrid.ts; owner 2026-12-05): ages 1-90 laid out like the teacher's sheet —
// right to left, 15 a row; red 干支 = 對你有利 (用神); 细圈 / 粗圈 / 叉 mark health-stress years. The rule was fitted
// to the teacher's 10 grids (see lifeGrid.ts). Tap an age for the plain-language reason; terms stay in the 術語 line.
const GRID_MARK_PLAIN: Record<"thin" | "thick" | "cross", { label: string; text: string }> = {
  thin: { label: "要留意", text: "這年有幾項不利的因素同時出現，身體和精神比較容易累。作息規律、別過勞，就能平穩度過。" },
  thick: { label: "要特別小心", text: "這年本身不利，加上這十年的大運也不順，壓力會疊加。體檢和休息都要做足，重大決定宜保守。" },
  cross: { label: "最需要保重", text: "這年犯太歲、氣場不合、外來壓力幾樣同時到齊，是一生中最需要保重的年份之一。提早安排體檢，出入注意安全，凡事低調穩陣。" },
};

function GridMarkSvg({ mark }: { mark: "thin" | "thick" | "cross" }) {
  return (
    <svg viewBox="0 0 20 20" className="absolute inset-0 m-auto w-full h-full pointer-events-none text-[#e5534b]" aria-hidden>
      {mark === "cross" ? (
        <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      ) : (
        <circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" strokeWidth={mark === "thick" ? 3.2 : 1.3} />
      )}
    </svg>
  );
}

function LifeGridTile({ grid, targetYear }: { grid: LifeGridYear[]; targetYear: number }) {
  const [sel, setSel] = useState<number | null>(null);
  const rows: LifeGridYear[][] = [];
  for (let i = 0; i < grid.length; i += 15) rows.push(grid.slice(i, i + 15));
  const upcoming = grid.filter((g) => g.mark && g.year >= targetYear && g.year < targetYear + 10);
  const cell = sel !== null ? grid.find((g) => g.age === sel) ?? null : null;
  return simplify(
    <div className="rounded-lg border border-black/10 dark:border-white/10 p-3 text-xs sm:col-span-2">
      <p className="text-xs opacity-60 mb-1">一生健康關口（六十甲子）</p>
      <p className="text-[12px] mb-2">
        {upcoming.length ? (
          <>
            未來十年要多照顧身體的年份：
            {upcoming.map((g, i) => (
              <span key={g.age}>
                {i ? "、" : ""}
                <b className={g.mark === "thin" ? "" : "text-seal"}>{g.year}年</b>（{GRID_MARK_PLAIN[g.mark!].label}）
              </span>
            ))}
          </>
        ) : (
          "未來十年沒有特別需要提防的健康關口。"
        )}
      </p>
      <div className="overflow-x-auto">
        <div className="min-w-[330px] border-t border-l border-black/10 dark:border-white/10">
          {rows.map((row, ri) => (
            <div key={ri} className="grid grid-cols-[repeat(15,minmax(0,1fr))]">
              {[...row].reverse().map((g) => {
                const isNow = g.year === targetYear;
                const isSel = sel === g.age;
                return (
                  <button
                    key={g.age}
                    type="button"
                    onClick={() => setSel(isSel ? null : g.age)}
                    title={`${g.year}年`}
                    className={`border-r border-b border-black/10 dark:border-white/10 py-1 flex flex-col items-center leading-tight ${isNow ? "bg-gold/25" : ""} ${isSel ? "ring-2 ring-inset ring-gold" : ""}`}
                  >
                    <span className={`relative w-[22px] h-[22px] flex items-center justify-center text-[10px] ${g.mark ? "font-bold" : "opacity-40"}`}>
                      {g.age}
                      {g.mark && <GridMarkSvg mark={g.mark} />}
                    </span>
                    <span className={`text-[12px] ${g.stemUseful ? "text-seal dark:text-[#e5534b]" : ""}`}>{g.ganzhi[0]}</span>
                    <span className={`text-[12px] ${g.branchUseful ? "text-seal dark:text-[#e5534b]" : ""}`}>{g.ganzhi[1]}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-[10px] opacity-70 mt-2 flex flex-wrap gap-x-3 gap-y-1 items-center">
        <span>數字＝虛歲（由右至左）</span>
        <span>
          <span className="text-seal dark:text-[#e5534b]">紅字</span>＝對你有利的五行
        </span>
        {(["thin", "thick", "cross"] as const).map((m) => (
          <span key={m} className="inline-flex items-center gap-1">
            <span className="relative inline-block w-[14px] h-[14px]">
              <GridMarkSvg mark={m} />
            </span>
            {GRID_MARK_PLAIN[m].label}
          </span>
        ))}
        <span>點按年齡看原因</span>
      </p>
      {cell && (
        <div className="mt-3 border-t border-black/5 dark:border-white/5 pt-3">
          <p className="font-semibold text-sm">
            {cell.year}年（{cell.ganzhi}）・虛歲{cell.age}
            {cell.mark && <span className="ml-2 text-[11px] px-1.5 py-px rounded border border-seal/40 text-seal dark:text-[#e5534b]">{GRID_MARK_PLAIN[cell.mark].label}</span>}
          </p>
          <p className="text-sm mt-1.5">
            {cell.mark
              ? GRID_MARK_PLAIN[cell.mark].text
              : cell.items.length
                ? "這年有一點小提醒，但不算關口，照平常照顧好身體就可以。"
                : "這年健康方面沒有特別的關口。"}
          </p>
          {cell.items.some((n) => YEAR_HEALTH_PLAIN[n]) && (
            <ul className="mt-2 space-y-1">
              {cell.items.filter((n) => YEAR_HEALTH_PLAIN[n]).map((n) => (
                <li key={n} className="text-[12px] opacity-80">・{YEAR_HEALTH_PLAIN[n]}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[10px] opacity-40">
            術語：{cell.items.join("、") || "－"}
            {cell.luckGanzhi ? `｜大運 ${cell.luckGanzhi}` : "｜未起運"}｜分數 {cell.score}（≥5 標記）
          </p>
        </div>
      )}
      <p className="text-[10px] opacity-50 mt-2">這是健康與壓力的提醒，幫你提早安排休息和體檢，並不是預測壽命。</p>
    </div>
  );
}

/** ③ 人生各領域: one card per life area holding same-style tiles (owner 2026-12-05 regroup). */
function DomainCard({ title, children }: { title: string; children: ReactNode }) {
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
      <p className="text-sm font-medium mb-3">{title}</p>
      <div className="grid sm:grid-cols-2 gap-3 items-stretch">{children}</div>
    </div>
  );
}

function Tile({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return simplify(
    <div className={`rounded-lg border border-black/10 dark:border-white/10 p-3 text-xs ${wide ? "sm:col-span-2" : ""}`}>
      <p className="text-xs opacity-60 mb-2">{title}</p>
      {children}
    </div>
  );
}

function InfoDot({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="說明"
      className={`inline-flex items-center justify-center w-4 h-4 ml-1 align-[1px] rounded-full border text-[10px] leading-none italic font-serif ${active ? "bg-gold text-ink border-gold" : "border-gold/60 text-gold"}`}
    >
      i
    </button>
  );
}

// 用神 dos & don'ts: 宜 = 讲义 pp.82-84 for each 用神 五行; 少用 = the 五行 that are not 用神 (their
// colour/direction from the same table) — the book only lists the 喜 side, so 少用 is its mirror.
function UsefulGodAdvice({ title, elements, strength, level }: { title: string; elements: string[]; strength?: StrengthLike; level?: "stem" | "branch" }) {
  const special = strength?.specialPattern;
  const avoid = special ? special.avoidElements : ["木", "火", "土", "金", "水"].filter((e) => !elements.includes(e));
  const tiyao = special ? null : strength?.tiyao;
  const tiyaoEls = tiyao ? [...new Set(tiyao.stems.map((s) => STEM_ELEMENT[s]))] : [];
  const heHua = (strength?.heHua ?? []).filter((h) => h.level === (level === "branch" ? "地支" : "天干"));
  const yinChanged = level ? strength?.yinChangedByHeHua?.[level] : false;
  return simplify(
    <div className="text-[11px] leading-relaxed space-y-2">
      <p className="opacity-70">{title}：{elements.join("＞")}。用神是對你有幫助的五行，日常多用它的顏色、方位、數字等，可借外力補運。</p>
      {elements.length > 1 && (
        <p>
          <span className="text-gold font-medium">首選：{elements[0]}</span>
          {special ? (
            <span className="opacity-80">。你的八字屬於特殊格局，要順著整盤最強的力量走，所以次序是{elements.join("＞")}。</span>
          ) : tiyao && tiyaoEls.some((e) => elements.includes(e)) ? (
            <span className="opacity-80">
              。依讲义「{tiyao.dayStem}{STEM_ELEMENT[tiyao.dayStem]}喜用提要」{tiyao.monthBranch}月：{tiyao.stems.join("、")}（{tiyao.note}），所以排序為{elements.join("＞")}。
            </span>
          ) : (
            <span className="opacity-80">。讲义「喜用提要」此月未列出這些五行，次序僅供參考。</span>
          )}
        </p>
      )}
      {heHua.length > 0 && (
        <p className="opacity-80">
          合化：{heHua.map((h) => `${h.positions.join("")}${h.level === "天干" ? "干" : "支"}${h.chars}${h.kind}化${h.element}（${h.reason}）`).join("；")}
          {yinChanged ? "。這個合化改變了「有沒有印」的判斷，所以用神與一般算法不同（讲义 p.49）。" : "。"}
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-2">
        {elements.map((e) => {
          const a = ELEMENT_ADVICE[e];
          return (
            <div key={e} className="p-2.5 rounded border border-jade/30 bg-jade/5">
              <p className="font-medium text-jade dark:text-jadeDark mb-1">宜・喜{e}</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>顏色：{a.color}</li>
                <li>方位：{a.direction}</li>
                <li>幸運數字：{a.numbers}；吉時：{a.time}</li>
                <li>較走運：{a.season}</li>
                <li>居家：{a.home}</li>
                <li>運動：{a.sport}</li>
                <li>適合行業：{ELEMENT_INDUSTRIES[e]}</li>
                <li>健康多注意：{a.health}</li>
              </ul>
            </div>
          );
        })}
      </div>
      {avoid.length > 0 && (
        <div className="p-2.5 rounded border border-seal/30 bg-seal/5">
          <p className="font-medium text-seal mb-1">少用・非用神五行（{avoid.join("、")}）</p>
          <ul className="list-disc pl-4 space-y-0.5">
            <li>顏色：避免大面積使用{avoid.map((e) => ELEMENT_COLOR_SHORT[e]).join("、")}（裝潢、衣著、車子）</li>
            <li>方位：睡房、辦公桌朝向盡量不選{avoid.map((e) => ELEMENT_DIRECTION_SHORT[e]).join("、")}方</li>
          </ul>
        </div>
      )}
      <p className="text-[10px] opacity-50">出處：超越命運終極班讲义 {special ? `pp.88-94（變格：${special.name}）、` : ""}p.49（八分法用神與合化例外）、pp.61-71（合化條件）、pp.76-80（喜用提要排序）、pp.82-84「八字喜木／火／土／金／水的建議」、pp.147-148（五行行業）；其他顏色見奇門風水講義（十天干、八卦顏色）。讲义同頁提醒：五行後天補運只是借外力平衡命格，真正改變命運要靠個人性格、心態的改變。</p>
    </div>
  );
}

// 財富能量 (owner OK 2026-12-09, the teacher's report field): the element through which this chart earns — 財星 on the
// 身強 side of the 用神, 比劫 on the 身弱 side (incl. 從強). The 財星 (錢本身) stays a separate line.
function WealthAdvice({ energy, caiXing, asset, usefulElements }: { energy: { element: string; family: string }; caiXing?: string; asset?: { description: string; examples: string }; usefulElements: string[] }) {
  const el = energy.element;
  const isUseful = usefulElements.includes(el);
  const a = ELEMENT_ADVICE[el];
  const intro = energy.family === "比劫"
    ? `你的財富能量是「${el}」——和你同一種五行的力量（朋友、夥伴、同行）。你的八字適合和合作夥伴、朋友、同行一起賺錢，借團隊和人脈的力量，而不是一個人硬拼。`
    : `你的財富能量是「${el}」——就是你的財星。你本身有力量去開拓，自己經營、理財、做生意都適合，把力氣用在能賺錢的事上最順。`;
  return simplify(
    <div className="text-[11px] leading-relaxed space-y-2">
      <p>{intro}</p>
      <div className={`p-2.5 rounded border ${isUseful ? "border-jade/30 bg-jade/5" : "border-seal/30 bg-seal/5"}`}>
        {isUseful ? (
          <>
            <p className="font-medium text-jade dark:text-jadeDark mb-1">宜：{el}也是你的用神，可放心借{el}的能量招財</p>
            <p className="mb-0.5">怎樣「借{el}」：</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {ELEMENT_BORROW[el].map((t) => <li key={t}>{t}</li>)}
              <li>吉時：{a.time}，重要的事可安排在這段時間</li>
            </ul>
            <p className="mt-1.5 mb-0.5">用{el}賺錢：</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>適合行業：{ELEMENT_INDUSTRIES[el]}</li>
            </ul>
          </>
        ) : (
          <>
            <p className="font-medium text-seal mb-1">注意：{el}不是你的用神</p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>不宜刻意大量使用{ELEMENT_COLOR_SHORT[el]}、{ELEMENT_DIRECTION_SHORT[el]}方來「催財」</li>
              <li>先補用神（{usefulElements.join("、")}），自身底氣夠了才駕馭得住財</li>
            </ul>
          </>
        )}
      </div>
      {caiXing && (
        <p className="opacity-80">你的財星（錢本身）：{caiXing}。正財是穩定收入、守得住的財；偏財是投資、副業、機會財。財富能量講「怎樣去求財」，財星講「錢本身」，兩者不一定相同。{asset && <>資產配置可參考：{asset.description}（例如{asset.examples}）。</>}</p>
      )}
      <p className="text-[10px] opacity-50">術語：財富能量＝{energy.family}。依用神取向：身強（或從弱）取財星，身弱（或從強）取比劫。</p>
      <p className="text-[9px] opacity-40">出處：老師八字分析報告（2027版）「財富能量」；21天創造財富讲义（十天干財富基因、五行資產配置）；超越命運終極班讲义 pp.147-148（五行行業）、pp.82-84（五行建議）。</p>
    </div>
  );
}

// 貴家康能量 (貴人・家庭・健康; the teacher's report field, owner OK 2026-12-09): 印星 on the 身弱 side, 食傷 on the 身強 side.
function GuiJiaKangExplain({ energy }: { energy: { element: string; family: string } }) {
  const el = energy.element;
  const plain = energy.family === "印星"
    ? `你的貴家康能量是「${el}」——生你、支持你的力量。你的貴人、家庭和健康，主要來自長輩、老師、學習和身邊願意支持你的人：多和他們保持往來、多學習充電，身心和家庭都會更穩。`
    : `你的貴家康能量是「${el}」——你發揮出來的才華和付出。你的貴人、家庭和健康，來自多表達、多分享、多照顧別人：把能力用出去，人緣和身心都會更好。`;
  return simplify(
    <div className="text-[11px] leading-relaxed space-y-1.5">
      <p>{plain}</p>
      <p>生活中可以多借{el}的能量：{ELEMENT_COLOR_SHORT[el]}，多往{ELEMENT_DIRECTION_SHORT[el]}方。</p>
      <p className="text-[10px] opacity-50">術語：貴家康＝貴人・家庭・健康；{energy.family}。依用神取向：身強（或從弱）取食傷，身弱（或從強）取印星。</p>
      <p className="text-[9px] opacity-40">出處：老師八字分析報告（2027版）「貴家康能量」。</p>
    </div>
  );
}

// 調候 (owner OK 2026-12-09): the 讲义 喜用提要 entry, which equals the 「調候」 field on the teacher's reports. Background only:
// the teacher's 小羅AI says daily colour, direction and industry follow the 用神, not 調候.
function TiaoHouExplain({ tiyao }: { tiyao: { dayStem: string; monthBranch: string; stems: string[]; note: string } }) {
  return simplify(
    <div className="text-[11px] leading-relaxed space-y-1.5">
      <p>調候是按出生季節，調和八字的「冷熱燥濕」：{tiyao.dayStem}{STEM_ELEMENT[tiyao.dayStem]}生在{tiyao.monthBranch}月，喜{tiyao.stems.map((s) => `${s}${STEM_ELEMENT[s]}`).join("、")}來調和。</p>
      <p>這是幫助理解八字的背景資料；<b>日常的顏色、方位、行業，請以上面的用神為準。</b></p>
      <p className="text-[10px] opacity-50">術語：喜用提要（{tiyao.dayStem}{tiyao.monthBranch}月）：{tiyao.note}</p>
      <p className="text-[9px] opacity-40">出處：超越命運終極班讲义 pp.76-80（喜用提要）；與老師報告的「調候」一致。</p>
    </div>
  );
}

type StrengthLike = BaziComprehensiveResponse["dayMasterStrength"];
function rankedUseful(st: StrengthLike, level: "stem" | "branch", dmEl = ""): string[] {
  const ranked = level === "stem" ? st.usefulElementsByStem : st.usefulElementsByBranch;
  if (ranked?.length) return ranked;
  // Older worker without the ranking: fall back to the plain element list.
  return usefulGodElements(level === "stem" ? st.usefulGodsByStem : st.usefulGodsByBranch, dmEl).split("").filter(Boolean);
}

function usefulElementList(tenGods: string[], dayMasterElement: string): string[] {
  return usefulGodElements(tenGods, dayMasterElement).split("");
}

// 「AI 詳解」 (owner request 2026-12-05): a friendly, plain-language explanation of results that are
// ALREADY calculated from the 讲义 rules. The worker recomputes the chart and only asks the AI to
// explain those results; nothing here or there changes any calculation. Loaded on tap (costs an AI
// call), cached per person+topic while the page is open.
const aiExplainCache = new Map<string, string>();
function renderAiText(text: string): ReactNode {
  return text.split(/\n+/).map((raw, i) => {
    const line = raw.replace(/\*\*/g, "").replace(/^#+\s*/, "").trim();
    if (!line || /^[-—=]{3,}$/.test(line)) return null;
    const heading = /^#/.test(raw.trim()) || (/^(\p{Extended_Pictographic}|\d+[.、]|[一二三四五六七八九十]+、)/u.test(line) && line.length <= 40);
    if (heading) return <p key={i} className="font-semibold text-gold mt-2 first:mt-0">{line}</p>;
    if (line.startsWith("一句話總結") || line.startsWith("一句话总结")) return <p key={i} className="mt-2 p-2 rounded bg-gold/10 font-medium">{line}</p>;
    return <p key={i} className="mt-1">{line.replace(/^[-*•]\s*/, "・")}</p>;
  });
}
function AiExplain({ birthDatetime, isMale, twinSecond, topic, year, luckGanzhi, data, big, label = "白話詳解" }: { birthDatetime: string; isMale: boolean; twinSecond?: boolean; topic: BaziExplainTopic; year?: number; luckGanzhi?: string; data?: () => unknown; big?: boolean; label?: string }) {
  const key = `${birthDatetime}|${isMale}|${twinSecond ? "twin2" : ""}|${topic}|${year ?? ""}|${luckGanzhi ?? ""}`;
  const [text, setText] = useState<string | null>(aiExplainCache.get(key) ?? null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setText(aiExplainCache.get(key) ?? null); setOpen(false); setErr(null); }, [key]);
  async function load() {
    if (open) { setOpen(false); return; }
    setOpen(true);
    if (text) return;
    setBusy(true); setErr(null);
    try {
      const r = await getBaziExplain(birthDatetime, isMale, topic, year, data?.(), luckGanzhi, twinSecond);
      aiExplainCache.set(key, r.text);
      setText(r.text);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "白話詳解暫時無法使用，請稍後再試");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={big ? "" : "mt-2"}>
      <button type="button" onClick={load}
        className={`${big ? "text-xs px-3 py-1" : "text-[11px] px-2 py-0.5"} rounded-full border ${open ? "border-gold bg-gold/15 text-gold" : "border-gold/50 text-gold hover:bg-gold/10"}`}>
        ✨ {label}{open ? " ▴" : " ▾"}
      </button>
      {open && simplify(
        <div className="mt-2 p-3 rounded-lg border border-gold/30 bg-white/70 dark:bg-black/20 text-xs leading-relaxed">
          {busy ? <p className="opacity-60">正在整理白話說明，約需 20–60 秒…</p>
            : err ? <p className="text-seal">{err}</p>
            : text ? <>{renderAiText(text)}<p className="mt-2 text-[10px] opacity-40">以上由 AI 依已算出的結果改寫成白話，僅供參考；結論以上方計算為準。</p></>
            : null}
        </div>
      )}
    </div>
  );
}


/** Plain-language reading of the 五行分配 for this chart (the 五行分配 info panel; shared with 個人吉方). */
export function wuxingNote(result: BaziComprehensiveResponse): string {
  const dmEl = STEM_ELEMENT[result.chart.day.stem];
  return wuxingPersonal(result.wuxingDistribution!, dmEl,
    [...new Set([...rankedUseful(result.dayMasterStrength, "stem", dmEl), ...rankedUseful(result.dayMasterStrength, "branch", dmEl)])]);
}


// 五行人格 (owner 2026-12-23: 「only the right-hand chart, make it look modern and beautiful」). The scores come from the
// worker (wuxingScore.ts personalityTypes: the owner's spreadsheet rule). Axis order as in the owner's sheet chart:
// 執行型 at the top, then clockwise 經營型, 創作型, 智慧型, 管理型. Tap a type for its two 十神 (the 術語 line).
const PERSONALITY_ORDER = ["執行型", "經營型", "創作型", "智慧型", "管理型"];
function PersonalityRadar({ types, explain }: { types: NonNullable<BaziComprehensiveResponse["personalityTypes"]>; explain?: ReactNode }) {
  const [sel, setSel] = useState<string | null>(null);
  const list = PERSONALITY_ORDER.map((t) => types.find((x) => x.type === t)).filter((x): x is (typeof types)[number] => !!x);
  if (list.length !== 5) return null;
  const top = Math.max(...list.map((t) => t.score));
  const max = Math.max(3, Math.ceil(top));
  const cx = 180, cy = 158, R = 100;
  const pt = (i: number, r: number) => {
    const a = (-90 + i * 72) * (Math.PI / 180);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  };
  const ring = (r: number) => list.map((_, i) => pt(i, r).join(",")).join(" ");
  const shape = list.map((t, i) => pt(i, (t.score / max) * R).join(",")).join(" ");
  const leaders = list.filter((t) => t.score === top && top > 0).map((t) => `「${t.type}」`).join("和");
  const picked = list.find((t) => t.type === sel);
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
      <p className="text-xs opacity-60 mb-1">五行人格</p>
      <p className="text-sm mb-2">你最突出的是<span className="font-semibold text-gold">{leaders}</span>。點下面的類型，看它從哪裡來。</p>
      {explain}
      <svg viewBox="0 0 360 300" className="w-full max-w-md mx-auto block text-gold" role="img" aria-label="五行人格雷達圖">
        <defs>
          <radialGradient id="pr-fill" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.45" />
          </radialGradient>
          <filter id="pr-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g className="text-black/15 dark:text-white/15" stroke="currentColor" fill="none">
          {Array.from({ length: max }, (_, k) => (
            <polygon key={k} points={ring(((k + 1) / max) * R)} strokeDasharray={k + 1 === max ? undefined : "3 4"} />
          ))}
          {list.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} />; })}
        </g>
        <g className="text-black/40 dark:text-white/40" fill="currentColor" fontSize="9">
          {Array.from({ length: max }, (_, k) => (
            <text key={k} x={cx + 4} y={cy - ((k + 1) / max) * R + 3}>{k + 1}</text>
          ))}
        </g>
        <polygon points={shape} fill="url(#pr-fill)" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" filter="url(#pr-glow)" />
        {list.map((t, i) => {
          const [x, y] = pt(i, (t.score / max) * R);
          const on = sel === t.type || (sel === null && t.score === top);
          return <circle key={t.type} cx={x} cy={y} r={on ? 6 : 4} fill="currentColor" className={on ? "" : "opacity-70"} />;
        })}
        {list.map((t, i) => {
          const [x, y] = pt(i, R + 34);
          const on = sel === t.type;
          const lead = t.score === top && top > 0;
          return (
            <g key={t.type} onClick={() => setSel(on ? null : t.type)} className="cursor-pointer">
              <rect x={x - 38} y={y - 16} width="76" height="32" rx="16"
                className={on ? "fill-gold/25" : lead ? "fill-gold/15" : "fill-black/[0.04] dark:fill-white/[0.06]"} />
              <text x={x} y={y - 1} textAnchor="middle" fontSize="14" fontWeight={lead || on ? 700 : 500}
                className={lead || on ? "fill-gold" : "fill-current text-ink dark:text-paper"}>{t.type}</text>
              <text x={x} y={y + 12} textAnchor="middle" fontSize="11" className="fill-current text-ink/60 dark:text-paper/60">{t.score}</text>
            </g>
          );
        })}
      </svg>
      {picked && (
        <div className="mt-2 p-3 rounded-lg border border-gold/40 bg-gold/5 text-xs leading-relaxed">
          <p><span className="font-medium text-gold">{picked.type}</span> {picked.score} 分（滿分 8，五型合計 8）。</p>
          <p className="text-[10px] opacity-50 mt-1">術語：{picked.type}＝{picked.gods.map((g) => `${g.god} ${g.score}`).join("＋")}</p>
        </div>
      )}
    </div>
  );
}

// 大財庫冲年 (owner 2026-12-23; course slide 「如果有大財庫，可以在配合大運和流年冲年。小財庫有財但不需要冲」). The worker
// computes the years (wealthBazi.ts calculateVaultClash); this card only lists them.
function VaultClashCard({ vc, targetYear, dayStem }: { vc: NonNullable<BaziComprehensiveResponse["vaultClash"]>; targetYear: number; dayStem: string }) {
  if (vc.vaults.length === 0) {
    return simplify(
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
        <p className="text-xs opacity-60 mb-2">大財庫冲年</p>
        <p className="text-sm">你的八字裡沒有大財庫，所以不用特別等「冲開財庫」的年份。</p>
        <p className="text-[10px] opacity-50 mt-1.5">術語：{dayStem}日主的大財庫不在四柱地支中；小財庫有財，不需要冲。</p>
      </div>
    );
  }
  const v = vc.vaults.map((x) => `${x.branch}（${x.pillars.join("、")}柱）`).join("、");
  const clash = [...new Set(vc.vaults.map((x) => x.clashBranch))].join("、");
  const shown = vc.years.filter((y) => y.year >= targetYear - 12);
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
      <p className="text-xs opacity-60 mb-2">大財庫冲年</p>
      <p className="text-sm leading-relaxed">
        你的八字有大財庫。遇到<span className="font-semibold text-gold">{clash}</span>年，財庫會被「冲開」，是比較容易動用、累積財富的年份；
        如果大運也同時冲開（★），力量更大。
      </p>
      <div className="flex flex-wrap gap-2 mt-3">
        {shown.map((y) => {
          const past = y.year < targetYear, now = y.year === targetYear;
          return (
            <span key={y.year}
              className={"rounded-lg border px-2.5 py-1.5 text-center leading-tight " +
                (now ? "border-gold bg-gold/15" : y.withLuck ? "border-gold/60 bg-gold/5" : "border-black/10 dark:border-white/10") + (past ? " opacity-45" : "")}>
              <span className="block text-sm font-semibold">{y.withLuck && <span className="text-gold">★</span>}{y.year}</span>
              <span className="block text-[10px] opacity-70">{y.ganzhi}・{y.age}歲</span>
            </span>
          );
        })}
      </div>
      {vc.luck.length > 0 && (
        <p className="text-xs mt-3">
          大運冲開：{vc.luck.map((l) => `${l.ganzhi}運（${l.fromYear}–${l.toYear}）`).join("、")}
        </p>
      )}
      <p className="text-[10px] opacity-50 mt-1.5">術語：大財庫 {v}；{clash}沖庫。大運地支管後五年。小財庫有財，不需要冲。</p>
    </div>
  );
}

/** 五行分配 bar + 日主分數 (shared by 八字全解 and 個人吉方, owner 2026-12-23). */
export function WuxingBar({ result, infoActive, onInfo }: { result: BaziComprehensiveResponse; infoActive?: boolean; onInfo?: () => void }) {
  if (!result.wuxingDistribution) return null;
  return simplify(
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-2 mt-2 border-t border-black/5 dark:border-white/10">
        <span className="opacity-60 shrink-0 w-[5em]">五行分配：</span>
        {/* Phones (2026-12-27): the 5 cells were too narrow and the numbers overlapped the next element. Below sm
            each cell is 「金 3.2」 over a full-width bar; from sm up it is one line as before. */}
        <div className="flex-1 min-w-[12rem] grid grid-cols-5 gap-x-2 sm:gap-x-3 max-w-xl">
          {result.wuxingDistribution.map((w) => (
            <span key={w.element} className="grid grid-cols-[auto_1fr] items-center gap-x-1 gap-y-0.5 min-w-0 sm:flex sm:gap-1">
              <span className={`font-medium ${WUXING_COLOR[w.element]}`}>{w.element}</span>
              <span className="opacity-60 tabular-nums text-right sm:order-3 sm:w-[2.4em]" title={`${w.percent}%`}>{w.score.toFixed(1)}</span>
              <span className="col-span-2 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden sm:order-2 sm:flex-1">
                <span className={`block h-full ${WUXING_BG[w.element]}`} style={{ width: `${w.percent}%` }} />
              </span>
            </span>
          ))}
        </div>
        <span className="shrink-0 whitespace-nowrap"><span className="opacity-60">日主</span> <span className="font-medium text-gold tabular-nums">{result.dayMasterStrength.score}分</span></span>
        {onInfo && <InfoDot active={!!infoActive} onClick={onInfo} />}
      </div>
  );
}

/** Full-width 十二長生 / 神煞 explanation for one natal pillar (moved out of the narrow column, 2026-12-27). */
function PillarDetail({ result, label, detKey }: { result: BaziComprehensiveResponse; label: "時" | "日" | "月" | "年"; detKey: string }) {
  const map: Record<string, Pillar> = { 時: result.chart.hour, 日: result.chart.day, 月: result.chart.month, 年: result.chart.year };
  const pillar = map[label];
  const box = "mt-2 p-3 rounded-lg border border-gold/40 bg-gold/5 text-xs leading-relaxed";
  if (detKey === "stage") {
    const stage = result.lifeStages?.[label];
    if (!stage) return null;
    return (
      <div className={box}>
        <StageExplain stage={stage} where={`${label}柱地支`} topics={stageTopics(label, pillar)} monthCommand={label === "月"}
          dayStem={result.chart.day.stem} fromYear={result.targetYear} />
      </div>
    );
  }
  const s = shenshaFor(result.shensha, label)[Number(detKey.slice(5))];
  if (!s) return null;
  const tone = toneOf(s.name);
  return (
    <div className={box}>
      <span className="opacity-60">{label}柱・</span>
      <span className={`font-medium ${SHENSHA_TONE_CLASS[tone].text}`}>{s.name}（{tone === "中" ? "中性" : tone}）：</span>
      {s.meaning}
    </div>
  );
}

/** The natal 四柱 table: pillars with 藏干, 十二長生, 神煞, the relation marks between pillars, tap-to-explain and
 *  the other relations. Shared by 八字全解 and 個人吉方 (owner 2026-12-23: 「the format as per 八字全解」). */
export function NatalPillars({ result }: { result: BaziComprehensiveResponse }) {
  const [relationSel, setRelationSel] = useState<RelationSelection | null>(null);
  const [cellSel, setCellSel] = useState<CellSel | null>(null);
  // 十二長生 / 神煞 explanation of one pillar, shown full width under the table (2026-12-27, phones).
  const [det, setDet] = useState<{ label: "時" | "日" | "月" | "年"; key: string } | null>(null);
  const [forResult, setForResult] = useState(result);
  if (forResult !== result) {
    setForResult(result);
    setCellSel(null);
    setRelationSel(null);
    setDet(null);
  }
  return simplify(
    <>
      <div className="flex items-stretch gap-0.5">
        <div className="flex-1 min-w-0">
          <PillarColumn
            label="時"
            pillar={result.chart.hour}
            stemCounted={isCounted(result.dayMasterStrength.breakdown, "時干")}
            branchCounted={isCounted(result.dayMasterStrength.breakdown, "時支")}
            shensha={shenshaFor(result.shensha, "時")}
            stage={result.lifeStages?.["時"]}
            showPositions
            selectedCell={cellSel?.label === "時" ? cellSel.cell : null}
            onCell={(c) => setCellSel(cellSel?.label === "時" && cellSel.cell === c ? null : { label: "時", cell: c })}
            detailSel={det?.label === "時" ? det.key : null}
            onDetail={(k) => setDet(det?.label === "時" && det.key === k ? null : { label: "時", key: k })}
          />
        </div>
        <RelationConnector
          relations={result.adjacentPillarRelations.filter((r) => r.pillars === "時日")}
          pair="時日"
          left={result.chart.hour}
          right={result.chart.day}
          selectedKey={relationSel?.key ?? null}
          onSelect={(sel) => setRelationSel(relationSel?.key === sel.key ? null : sel)}
        />
        <div className="flex-1 min-w-0">
          <PillarColumn
            label="日"
            pillar={result.chart.day}
            branchCounted={isCounted(result.dayMasterStrength.breakdown, "日支")}
            shensha={shenshaFor(result.shensha, "日")}
            stage={result.lifeStages?.["日"]}
            showPositions
            selectedCell={cellSel?.label === "日" ? cellSel.cell : null}
            onCell={(c) => setCellSel(cellSel?.label === "日" && cellSel.cell === c ? null : { label: "日", cell: c })}
            detailSel={det?.label === "日" ? det.key : null}
            onDetail={(k) => setDet(det?.label === "日" && det.key === k ? null : { label: "日", key: k })}
          />
        </div>
        <RelationConnector
          relations={result.adjacentPillarRelations.filter((r) => r.pillars === "日月")}
          pair="日月"
          left={result.chart.day}
          right={result.chart.month}
          selectedKey={relationSel?.key ?? null}
          onSelect={(sel) => setRelationSel(relationSel?.key === sel.key ? null : sel)}
        />
        <div className="flex-1 min-w-0">
          <PillarColumn
            label="月"
            pillar={result.chart.month}
            stemCounted={isCounted(result.dayMasterStrength.breakdown, "月干")}
            branchCounted={isCounted(result.dayMasterStrength.breakdown, "月支")}
            shensha={shenshaFor(result.shensha, "月")}
            stage={result.lifeStages?.["月"]}
            showPositions
            selectedCell={cellSel?.label === "月" ? cellSel.cell : null}
            onCell={(c) => setCellSel(cellSel?.label === "月" && cellSel.cell === c ? null : { label: "月", cell: c })}
            detailSel={det?.label === "月" ? det.key : null}
            onDetail={(k) => setDet(det?.label === "月" && det.key === k ? null : { label: "月", key: k })}
            dayStem={result.chart.day.stem}
            fromYear={result.targetYear}
          />
        </div>
        <RelationConnector
          relations={result.adjacentPillarRelations.filter((r) => r.pillars === "月年")}
          pair="月年"
          left={result.chart.month}
          right={result.chart.year}
          selectedKey={relationSel?.key ?? null}
          onSelect={(sel) => setRelationSel(relationSel?.key === sel.key ? null : sel)}
        />
        <div className="flex-1 min-w-0">
          <PillarColumn
            label="年"
            pillar={result.chart.year}
            stemCounted={isCounted(result.dayMasterStrength.breakdown, "年干")}
            branchCounted={isCounted(result.dayMasterStrength.breakdown, "年支")}
            shensha={shenshaFor(result.shensha, "年")}
            stage={result.lifeStages?.["年"]}
            showPositions
            selectedCell={cellSel?.label === "年" ? cellSel.cell : null}
            onCell={(c) => setCellSel(cellSel?.label === "年" && cellSel.cell === c ? null : { label: "年", cell: c })}
            detailSel={det?.label === "年" ? det.key : null}
            onDetail={(k) => setDet(det?.label === "年" && det.key === k ? null : { label: "年", key: k })}
          />
        </div>
        {/* 讲义 bzday5 p.4: 天干＝表現性格、地支＝內在性格 (owner sketch 2026-12-05). */}
        <div className="shrink-0 flex flex-col pt-px">
          <div className={PILLAR_HEADER_H} />
          {["表現性格", "內在性格"].map((t) => (
            <div key={t} className="h-16 flex items-center gap-0.5">
              <span className="w-1 h-12 border-y border-r border-gold/50 rounded-r-sm" />
              <span className="[writing-mode:vertical-rl] text-[9px] sm:text-[10px] tracking-widest text-gold/80 leading-none">{t}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-[10px] opacity-50 mt-1.5">點按任一字、藏干、「運」、神煞或柱間小圓標，可看說明；再點一次收起。</p>
      {det && <PillarDetail result={result} label={det.label} detKey={det.key} />}
      {cellSel && result && (() => {
        const map: Record<string, Pillar> = { 時: result.chart.hour, 日: result.chart.day, 月: result.chart.month, 年: result.chart.year };
        const pos = cellSel.cell === "stem" ? "干" : cellSel.cell === "branch" ? "支" : null;
        return (
          <div className="mt-2 p-3 rounded-lg border border-gold/40 bg-gold/5">
            <CellExplain
              label={cellSel.label}
              pillar={map[cellSel.label]}
              cell={cellSel.cell}
              rep={POSITION_REP[cellSel.label]}
              chart={map}
              relations={{
                pairs: [...result.adjacentPillarRelations, ...(result.otherPillarRelations ?? [])],
                groups: result.groupRelations ?? [],
                heHua: result.dayMasterStrength.heHua,
              }}
              stemCounted={pos === "干" && isCounted(result.dayMasterStrength.breakdown, `${cellSel.label}干` as never)}
              branchCounted={pos === "支" && isCounted(result.dayMasterStrength.breakdown, `${cellSel.label}支` as never)}
            />
          </div>
        );
      })()}
      <MoreRelations
        others={result.otherPillarRelations ?? []}
        groups={result.groupRelations ?? []}
        selectedKey={relationSel?.key ?? null}
        onSelect={(sel) => { setRelationSel((cur) => (cur?.key === sel.key ? null : sel)); }}
      />
      <RelationDetail selection={relationSel} />
    </>
  );
}

export default function BaziComprehensive() {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  // 雙胞胎第二個出生 (超越命運八字班 辅导班): 日柱 moves to the next 干支; 年/月/時 unchanged (worker does it).
  const [twinSecond, setTwinSecond] = useState(false);
  const [year, setYear] = useState(String(currentLiuNianYear()));
  const [result, setResult] = useState<BaziComprehensiveResponse | null>(null);
  const [luckCycles, setLuckCycles] = useState<LuckCyclesResponse | null>(null);
  const [profileInfo, setProfileInfo] = useState<"wealth" | "gjk" | "tiaohou" | "stem" | "branch" | "wuxing" | "strength" | null>(null);
  const [openYear, setOpenYear] = useState<number | null>(null);
  // Tapped cell in the 流年太岁 / 流月 grids — explained in ONE full-width box under the grid
  // (owner 2026-12-05: the in-column text was squeezed one character per line in narrow columns).
  const [gridCell, setGridCell] = useState<{ grid: "year" | "month" | "luck"; label: string; cell: string; pillar: Pillar } | null>(null);
  const [openLuck, setOpenLuck] = useState<string | null>(null);
  // 新版 only: which of ① ② ③ is shown (classic shows all three, one after another).
  const [gTab, setGTab] = useState<1 | 2 | 3>(1);
  const tabsRef = useRef<HTMLDivElement>(null);
  function pickTab(n: 1 | 2 | 3) {
    setGTab(n);
    const el = tabsRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  }
  const gridCellProps = (grid: "year" | "month" | "luck", label: string, pillar: Pillar) => ({
    selectedCell: gridCell?.grid === grid && gridCell.label === label ? gridCell.cell : null,
    onCell: (c: string) => { setGridCell(gridCell?.grid === grid && gridCell.label === label && gridCell.cell === c ? null : { grid, label, cell: c, pillar }); if (grid === "year") setOpenYear(null); if (grid === "luck") setOpenLuck(null); },
  });
  // 白話詳解 per section: the results this page already shows for that section (narratives, citations and
  // the duplicate charts stripped). The worker recomputes the core facts itself and uses these as the rest.
  const sectionData = (n: 1 | 2 | 3): unknown => {
    if (!result) return null;
    if (n === 1) return {
      命卦: `${result.guaStarName}星命・${result.guaTrigram}卦`, chart: result.chart, dayMasterStrength: result.dayMasterStrength,
      dayPillarProfile: result.dayPillarProfile, pattern: result.pattern, successFailure: result.successFailure,
      adjacentPillarRelations: result.adjacentPillarRelations, otherPillarRelations: result.otherPillarRelations, groupRelations: result.groupRelations,
      natalShensha: result.shensha.map((x) => `${x.name}（${x.pillars.join("")}）`), lifeStages: result.lifeStages, lifeCurve: result.lifeCurve,
      wuxingDistribution: result.wuxingDistribution, wealthDna: wealth?.wealthDna, personalityTypes: result.personalityTypes,
    };
    if (n === 2) return {
      luckCycles: luckCycles?.luckCycles,
      years: luckCycles?.taiSuiByYear.map((y) => ({ year: y.year, ganzhi: y.stem + y.yearBranch, tenGod: y.stemTenGod, taiSui: y.labels, temple: y.temple, analysis: y.analysis })),
      thisYear: yearlyFortune && { year: yearlyFortune.targetYear, ganzhi: yearlyFortune.yearGanzhi, tenGod: yearlyFortune.yearTenGod, currentLuckCycle: yearlyFortune.currentLuckCycle,
        taiSui: yearlyFortune.taiSuiLabels, combinations: yearlyFortune.combinations, months: yearlyFortune.monthlyPillars.map((m) => `${m.monthLabel} ${m.ganzhi} ${m.tenGod}`) },
      // 「各方面重點」 card. The removed cards' facts stay here so the AI can mention them — only if present.
      thisYearAreas: { relationshipTiming: result.relationshipTiming, childTiming: result.childrenPalace.timingSignals,
        careerAction: wealth?.flowingYearAction, investmentSignals: wealth?.investmentTiming.signals },
      vaultClash: result.vaultClash,
      onlyIfPresent: { dangerPatterns: result.dangerPatterns, voidActivation: result.voidActivation.activations, fuYinFanYin: result.fuYinFanYin },
    };
    // ③ is lifelong only: the year-specific parts moved to ② above.
    const { chart: _c, targetYear: _t, yearGanzhi: _g, flowingYearAction: _f, investmentTiming: inv, ...w } =
      wealth ?? ({} as Partial<NonNullable<typeof wealth>>);
    void _c; void _t; void _g; void _f;
    const { timingSignals: _ts, ...children } = result.childrenPalace;
    void _ts;
    return {
      wealth: { ...w, assetRecommendation: inv?.assetRecommendation, wealthElement: inv?.wealthElement },
      childrenPalace: children, health: result.health,
      guiRen: result.guiRen, yiMa: result.yiMa, taoHua: result.taoHua, wenChang: result.wenChang,
    };
  };
  const gridCellBox = (grid: "year" | "month" | "luck") => gridCell?.grid === grid && (
    <div className="mt-3 p-3 rounded-lg border border-gold/30 bg-gold/5 relative">
      <button type="button" onClick={() => setGridCell(null)} className="absolute top-1.5 right-2 text-xs opacity-50 hover:opacity-100" aria-label="關閉">✕</button>
      <CellExplain label={gridCell.label} pillar={gridCell.pillar} cell={gridCell.cell} />
    </div>
  );
  const [submitted, setSubmitted] = useState<{ birthDatetime: string; isMale: boolean; twinSecond: boolean } | null>(null);
  const [openYearItem, setOpenYearItem] = useState<string | null>(null);
  const [yearlyFortune, setYearlyFortune] = useState<YearlyFortuneResponse | null>(null);
  const [wealth, setWealth] = useState<WealthAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [miniChartStuck, setMiniChartStuck] = useState(false);
  // 日空亡 (the 空亡 the course uses for 大運/流年/流月 checks); the 日柱 already includes the 雙胞胎 shift.
  const dayVoid: string[] = result?.dayPillarProfile?.voidBranches ?? [];
  // 大運 空亡 = 日空亡 ∪ 年空亡, as the teacher's software marks his 大運 row (owner ruling 2026-12-09, validated on 31 reports).
  const luckVoid: string[] = [...new Set([...dayVoid, ...(result?.yearVoidBranches ?? [])])];
  const miniChartSentinelRef = useRef<HTMLDivElement>(null);

  // 迷你八字盤 sticky behaviour is done via IntersectionObserver + `position: fixed` rather than
  // CSS `position: sticky`, because this app's shared scroll container (App.tsx's
  // `.overflow-y-auto` wrapper) never actually develops its own scrollbar in practice — the
  // outer layout uses `min-h-full` (a floor, not a ceiling), so the whole page grows and the
  // BROWSER WINDOW scrolls instead. An `overflow-y-auto` ancestor still counts as a sticky
  // containing block per spec even when it never scrolls itself, which silently breaks
  // `position: sticky` (confirmed via a live scroll test — the bar just scrolled away normally).
  // `position: fixed` escapes that ancestor entirely and pins to the true viewport instead.
  useEffect(() => {
    const el = miniChartSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setMiniChartStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [result]);

  async function submit() {
    if (!date) {
      setError("请输入出生日期");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    setLuckCycles(null);
    setYearlyFortune(null);
    setWealth(null);
    try {
      const birthDatetime = `${date}T${time}:00`;
      const isMale = gender === "male";
      setSubmitted({ birthDatetime, isMale, twinSecond });
      const [comprehensive, cycles, fortune, wealthAnalysis] = await Promise.all([
        getBaziComprehensive(birthDatetime, isMale, Number(year), twinSecond),
        getLuckCycles(birthDatetime, isMale, undefined, twinSecond),
        getYearlyFortune(birthDatetime, isMale, Number(year), twinSecond),
        getWealthAnalysis(birthDatetime, isMale, Number(year), twinSecond),
      ]);
      setResult(comprehensive);
      setLuckCycles(cycles);
      setYearlyFortune(fortune);
      setWealth(wealthAnalysis);
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setName(member.name);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
    setTwinSecond(!!member.isTwinSecond);
  }

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7 g-page-md">
      <h2 className="text-base font-semibold mb-4">八字全解</h2>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
        <MemberPicker onSelect={handleMemberSelect} />
        <div className="flex-1">
          <label className="block text-xs opacity-60 mb-1">姓名（選填）</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="用於個人資料顯示"
            className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
          />
        </div>
        {/* flex-wrap (2026-12-20): on a narrow phone 查询年份 drops to its own line instead of being squeezed off the edge. */}
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[8rem]">
            <label className="block text-xs opacity-60 mb-1">出生日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="flex-1 min-w-[8rem]">
            <label className="block text-xs opacity-60 mb-1">出生时间</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="w-28">
            <label className="block text-xs opacity-60 mb-1">查询年份</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        </div>
        {/* 今年 / 明年 (owner 2026-12-26): quick choice of the 查询年份; press 计算 to apply. */}
        <div className="flex items-center gap-2 text-xs opacity-80">
          <span className="opacity-70">查询年份</span>
          <YearPicker value={year} onPick={setYear} />
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setGender("male")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "male" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
            }
          >
            男
          </button>
          <button
            onClick={() => setGender("female")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "female" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
            }
          >
            女
          </button>
        </div>

        <label className="flex items-start gap-2 text-xs cursor-pointer select-none">
          <input type="checkbox" className="mt-0.5 accent-gold" checked={twinSecond} onChange={(e) => setTwinSecond(e.target.checked)} />
          <span>
            雙胞胎：第二個出生
            <span className="block opacity-60">勾選後，日柱改用下一個干支，年、月、時不變。第一個出生的不用勾選；龍鳳胎一樣適用。</span>
          </span>
        </label>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "计算中…" : "计算"}
        </button>
      </div>

      {result && (
        <div className="mt-6 space-y-5">
          <BaziHero result={result} />
          <div ref={tabsRef} hidden className="g-only g-tabs-anchor"><GTabs tab={gTab} onTab={pickTab} /></div>
          {/* ① 我是誰 — 命局本身 */}
          <div className={"space-y-5" + (gTab !== 1 ? " g-sec-off" : "")}>
          <SectionHeading n="①" label="我是誰" />
          {submitted && (
            <AiExplain birthDatetime={submitted.birthDatetime} isMale={submitted.isMale} twinSecond={submitted.twinSecond} topic="section1" year={result.targetYear}
              data={() => sectionData(1)} label="白話詳解：我是誰" big />
          )}

          {/* 個人資料（含八字圖表） */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">個人資料</p>

            {/* 2026-12-05 relayout (owner: "still not aligned"): one grid of label/value fields that
                wraps by available width — every field is a fixed label column + a no-wrap value, so
                nothing breaks mid-line; 五行分配 gets its own full-width row with evenly spaced bars. */}
            <div className="flex flex-col sm:flex-row gap-4 sm:items-start mb-4">
              <div className="flex items-center gap-3 border border-gold/40 bg-gold/5 rounded-lg px-4 py-3 shrink-0 self-start">
                <div>
                  <p className="text-sm font-semibold text-gold leading-tight">{result.guaStarName}星命</p>
                  <p className="text-xs opacity-60 leading-tight mt-0.5">{result.guaTrigram}卦</p>
                </div>
                <span className="text-3xl text-seal leading-none">{TRIGRAM_UNICODE[result.guaTrigram] ?? ""}</span>
              </div>
              <div className="flex-1 min-w-0 text-xs">
              <div className="grid sm:grid-cols-2 gap-x-8 gap-y-3">
              <div className="space-y-1.5">
                <p className="text-[10px] text-gold/80 mb-0.5">基本資料</p>
                <ProfileField k="姓名">{name || "－"}</ProfileField>
                <ProfileField k="性別年齡">{gender === "male" ? "男" : "女"}・{xuAgeIn(currentLiuNianYear(), result.gzBirthYear)}歲{submitted?.twinSecond && <span className="ml-1.5 text-[10px] px-1.5 py-px rounded border border-gold/50 text-gold">雙胞胎・第二個</span>}</ProfileField>
                <ProfileField k="生肖">{result.chart.zodiac}</ProfileField>
                <ProfileField k="陽曆生辰">{date} {time}</ProfileField>
                <ProfileField k="農曆生辰">{result.chart.lunarDateStr} {result.chart.hour.branch}時</ProfileField>
                <ProfileField k="空亡">
                  {result.dayPillarProfile && <>日 {result.dayPillarProfile.voidBranches.join("")}　</>}年 {result.yearVoidBranches.join("")}
                </ProfileField>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] text-gold/80 mb-0.5">命理重點</p>
                <ProfileField k="命主">
                  <span className="font-medium text-gold">{result.chart.day.stem}{STEM_ELEMENT[result.chart.day.stem]}</span>
                </ProfileField>
                {(result.dayMasterStrength.energies || wealth) && (
                  <ProfileField k="財富能量">
                    <span className="font-medium text-gold">{result.dayMasterStrength.energies ? `${result.dayMasterStrength.energies.wealth.element}（${result.dayMasterStrength.energies.wealth.family}）` : wealth!.wealthDna.wealthElement}</span>
                    <InfoDot active={profileInfo === "wealth"} onClick={() => setProfileInfo(profileInfo === "wealth" ? null : "wealth")} />
                  </ProfileField>
                )}
                {result.dayMasterStrength.energies && (
                  <ProfileField k="貴家康能量">
                    <span className="font-medium text-gold">{result.dayMasterStrength.energies.guiJiaKang.element}（{result.dayMasterStrength.energies.guiJiaKang.family}）</span>
                    <InfoDot active={profileInfo === "gjk"} onClick={() => setProfileInfo(profileInfo === "gjk" ? null : "gjk")} />
                  </ProfileField>
                )}
                <ProfileField k="五行強弱">
                  <span className="font-medium text-gold">
                    {result.dayMasterStrength.specialPattern ? patternLabel(result.dayMasterStrength.specialPattern) : result.dayMasterStrength.category}
                  </span>
                  <span className="opacity-60">（日主 {result.dayMasterStrength.score}分）</span>
                  <InfoDot active={profileInfo === "strength"} onClick={() => setProfileInfo(profileInfo === "strength" ? null : "strength")} />
                </ProfileField>
                <ProfileField k="天干用神">
                  <span className="font-medium text-jade dark:text-jadeDark">{rankedUseful(result.dayMasterStrength, "stem", STEM_ELEMENT[result.chart.day.stem]).join("＞")}</span>
                  <InfoDot active={profileInfo === "stem"} onClick={() => setProfileInfo(profileInfo === "stem" ? null : "stem")} />
                </ProfileField>
                <ProfileField k="地支用神">
                  <span className="font-medium text-jade dark:text-jadeDark">{rankedUseful(result.dayMasterStrength, "branch", STEM_ELEMENT[result.chart.day.stem]).join("＞")}</span>
                  <InfoDot active={profileInfo === "branch"} onClick={() => setProfileInfo(profileInfo === "branch" ? null : "branch")} />
                </ProfileField>
                {result.dayMasterStrength.tiyao && (
                  <ProfileField k="調候">
                    <span className="font-medium">{result.dayMasterStrength.tiyao.stems.join("")}（{[...new Set(result.dayMasterStrength.tiyao.stems.map((s) => STEM_ELEMENT[s]))].join("")}）</span>
                    <InfoDot active={profileInfo === "tiaohou"} onClick={() => setProfileInfo(profileInfo === "tiaohou" ? null : "tiaohou")} />
                  </ProfileField>
                )}
              </div>
              </div>
                <WuxingBar result={result} infoActive={profileInfo === "wuxing"} onInfo={() => setProfileInfo(profileInfo === "wuxing" ? null : "wuxing")} />
              </div>
            </div>
            {profileInfo && (
              <div className="mb-4 -mt-1 p-3 rounded-lg border border-gold/30 bg-gold/5">
                {profileInfo === "gjk" && result.dayMasterStrength.energies ? (
                  <GuiJiaKangExplain energy={result.dayMasterStrength.energies.guiJiaKang} />
                ) : profileInfo === "tiaohou" && result.dayMasterStrength.tiyao ? (
                  <TiaoHouExplain tiyao={result.dayMasterStrength.tiyao} />
                ) : profileInfo === "wealth" && (result.dayMasterStrength.energies || wealth) ? (
                  <WealthAdvice
                    energy={result.dayMasterStrength.energies?.wealth ?? { element: wealth!.wealthDna.wealthElement[0], family: "財星" }}
                    caiXing={wealth?.wealthDna.wealthElement}
                    asset={wealth?.investmentTiming?.assetRecommendation}
                    usefulElements={usefulElementList(
                      [...result.dayMasterStrength.usefulGodsByStem, ...result.dayMasterStrength.usefulGodsByBranch],
                      STEM_ELEMENT[result.chart.day.stem]
                    )}
                  />
                ) : profileInfo === "strength" ? (
                  <StrengthExplain strength={result.dayMasterStrength} dmEl={STEM_ELEMENT[result.chart.day.stem]} />
                ) : profileInfo === "stem" ? (
                  <UsefulGodAdvice title="天干用神" elements={rankedUseful(result.dayMasterStrength, "stem", STEM_ELEMENT[result.chart.day.stem])} strength={result.dayMasterStrength} level="stem" />
                ) : profileInfo === "branch" ? (
                  <UsefulGodAdvice title="地支用神" elements={rankedUseful(result.dayMasterStrength, "branch", STEM_ELEMENT[result.chart.day.stem])} strength={result.dayMasterStrength} level="branch" />
                ) : profileInfo === "wuxing" && result.wuxingDistribution ? simplify(
                  <p className="text-xs leading-relaxed">
                    {wuxingPersonal(result.wuxingDistribution, STEM_ELEMENT[result.chart.day.stem],
                      [...new Set([...rankedUseful(result.dayMasterStrength, "stem", STEM_ELEMENT[result.chart.day.stem]), ...rankedUseful(result.dayMasterStrength, "branch", STEM_ELEMENT[result.chart.day.stem])])])}
                  </p>
                ) : null}
              </div>
            )}

            <NatalPillars result={result} />
          </div>

          {result.lifeCurve?.length > 0 && (
            <LifeCurve segments={result.lifeCurve} targetYear={result.targetYear} birthYear={result.gzBirthYear} />
          )}

          {/* 迷你八字盤 sentinel — owner: worried the full chart takes over the whole screen on
              mobile while scrolling through the rest of the tab. Nothing shows here while the
              full 個人資料 card above is still in view; once this marker scrolls above the
              viewport, a small fixed bar (rendered below, outside normal flow) takes over so the
              4 pillars stay one glance away without the full card's badges/藏干/glossary eating
              screen space the whole time. */}
          <div ref={miniChartSentinelRef} />
          {miniChartStuck && (
            // inline `marginTop: 0` overrides the parent's `space-y-5` sibling-margin utility,
            // which would otherwise push this fixed-position bar 20px below the true viewport
            // top (confirmed via getBoundingClientRect() — space-y-5 doesn't know or care that
            // this particular sibling is `position: fixed` and visually detached from the flow).
            <div
              className="fixed top-12 lg:top-0 left-0 right-0 z-20 bg-white/95 dark:bg-panel/95 backdrop-blur border-b border-black/10 dark:border-white/10 shadow-sm"
              style={{ marginTop: 0 }}
            >
              <div className="max-w-3xl mx-auto px-6 py-2">
                <MiniChartBar chart={result.chart} />
              </div>
            </div>
          )}

          {result.personalityTypes && (
            <PersonalityRadar types={result.personalityTypes} explain={submitted && (
              <AiExplain birthDatetime={submitted.birthDatetime} isMale={submitted.isMale} twinSecond={submitted.twinSecond} topic="personality"
                year={result.targetYear} label="白話詳解：五行人格" />
            )} />
          )}

          {/* 身強身弱 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">身強身弱（日主分數）</p>
            <StrengthGauge score={result.dayMasterStrength.score} label={result.dayMasterStrength.specialPattern ? (result.dayMasterStrength.specialPattern.name.startsWith("從強") ? "從強" : "從弱") : result.dayMasterStrength.category} />
            {result.dayMasterStrength.specialPattern && (
              <SpecialPatternNote sp={result.dayMasterStrength.specialPattern} dmEl={STEM_ELEMENT[result.chart.day.stem]} />
            )}
            <p className="text-[11px] opacity-60 mt-3">
              日主分數＝你自己的五行加上生你的五行（比劫＋印），在「五行分配」裡的分數合計（滿分8，大於4為身強）。幫你的字：{result.dayMasterStrength.breakdown.filter((p) => p.counted).map((p) => POSITION_LABEL[p.position]).join("、") || "無"}
              　（八字盤中以淡金底＋「幫身」標示）
            </p>
            {result.dayMasterStrength.tiebreakUsed && (
              <p className="text-[11px] opacity-60 mt-3">
                剛好 4 分，已依月令主氣判斷身強身弱。
              </p>
            )}

            <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
              <p className="text-[11px] opacity-70 mb-3">
                <span className="font-medium text-gold">什麼是用神？</span>
                　用神是八字裡「對日主最有幫助」的五行／十神——身弱時補強日主的力量，身強時疏通或制衡過旺的力量。找出用神，能提示您適合往哪個方向發展、什麼樣的人事物對您比較有利。
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="text-sm">
                  <span className="opacity-60">天干喜用神：</span>
                  <span className="font-medium text-jade dark:text-jadeDark ml-1">
                    {result.dayMasterStrength.usefulGodsByStem.join("、")}
                    {"　"}
                    <span className="text-gold">
                      （{rankedUseful(result.dayMasterStrength, "stem", STEM_ELEMENT[result.chart.day.stem]).join("＞")}）
                    </span>
                  </span>
                  <p className="text-[11px] opacity-60 mt-1">
                    {result.dayMasterStrength.usefulGodsByStem.map((g) => `${g}（${TEN_GOD_PLAIN_LABEL[g]}）`).join("　")}
                  </p>
                </div>
                <div className="text-sm">
                  <span className="opacity-60">地支喜用神：</span>
                  <span className="font-medium text-jade dark:text-jadeDark ml-1">
                    {result.dayMasterStrength.usefulGodsByBranch.join("、")}
                    {"　"}
                    <span className="text-gold">
                      （{rankedUseful(result.dayMasterStrength, "branch", STEM_ELEMENT[result.chart.day.stem]).join("＞")}）
                    </span>
                  </span>
                  <p className="text-[11px] opacity-60 mt-1">
                    {result.dayMasterStrength.usefulGodsByBranch.map((g) => `${g}（${TEN_GOD_PLAIN_LABEL[g]}）`).join("　")}
                  </p>
                </div>
              </div>
              <div className="text-[11px] mt-3 pt-3 border-t border-black/5 dark:border-white/5">
                <p className="opacity-70 mb-1.5">
                  <span className="font-medium text-gold">這對您代表什麼？</span>
                  　對您比較有利、值得多加發揮的是：
                </p>
                <div className="flex flex-col gap-1 pl-3 opacity-80">
                  {usefulGodsList(result.dayMasterStrength.usefulGodsByStem, result.dayMasterStrength.usefulGodsByBranch).map((g) => (
                    <div key={g}>
                      <span className="font-medium text-jade dark:text-jadeDark">{g}</span>
                      （{TEN_GOD_PLAIN_LABEL[g]}）— 例如：{TEN_GOD_SUCCESS_EXAMPLE[g]}
                    </div>
                  ))}
                </div>
                <p className="opacity-70 mt-1.5">
                  不管是個性上多展現這些特質，或是生活中多接觸相關的人事物與領域，都比較容易為您加分；這些用神對應的五行能量是「
                  {usefulGodElements(
                    usefulGodsList(result.dayMasterStrength.usefulGodsByStem, result.dayMasterStrength.usefulGodsByBranch),
                    STEM_ELEMENT[result.chart.day.stem]
                  )}
                  」，也是相對加分的方向。
                </p>
              </div>
            </div>
          </div>

          {/* 日柱直斷 */}
          {result.dayPillarProfile && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-1">日柱直斷</p>
              <p className="text-lg font-semibold text-gold">
                {result.dayPillarProfile.ganzhi}
                {result.dayPillarProfile.specialTitle && (
                  <span className="text-xs font-normal opacity-60 ml-2">{result.dayPillarProfile.specialTitle}</span>
                )}
              </p>

              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <div className="rounded-lg border border-jade/30 bg-jade/5 p-3">
                  <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1">正面意象</p>
                  <p className="text-sm">{result.dayPillarProfile.positiveImagery}</p>
                </div>
                <div className="rounded-lg border border-seal/30 bg-seal/5 p-3">
                  <p className="text-xs font-medium text-seal mb-1">負面意象</p>
                  <p className="text-sm">{result.dayPillarProfile.negativeImagery}</p>
                </div>
              </div>

              <p className="text-sm opacity-80 mt-4 leading-relaxed">{result.dayPillarProfile.personality}</p>

              <div className="grid sm:grid-cols-2 gap-4 mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                <div>
                  <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1.5">正面特質</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.dayPillarProfile.positiveTraits.map((t, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-jade/30 bg-jade/5 text-jade dark:text-jadeDark">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-seal mb-1.5">負面特質</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.dayPillarProfile.negativeTraits.map((t, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-seal/30 bg-seal/5 text-seal">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                {result.dayPillarProfile.loveOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">愛情觀</p>
                    <p className="text-sm">{result.dayPillarProfile.loveOutlook}</p>
                  </div>
                )}
                {result.dayPillarProfile.careerOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">事業觀</p>
                    <p className="text-sm">{result.dayPillarProfile.careerOutlook}</p>
                  </div>
                )}
                {result.dayPillarProfile.financeOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">財務觀</p>
                    <p className="text-sm">{result.dayPillarProfile.financeOutlook}</p>
                  </div>
                )}
                {result.dayPillarProfile.healthOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">健康觀</p>
                    <p className="text-sm">{result.dayPillarProfile.healthOutlook}</p>
                  </div>
                )}
              </div>

              {result.dayPillarProfile.celebrities.length > 0 && (
                <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                  <p className="text-xs opacity-60 mb-1.5">名人</p>
                  <p className="text-sm opacity-80">{result.dayPillarProfile.celebrities.join("、")}</p>
                </div>
              )}

              <p className="text-xs opacity-50 mt-4 pt-3 border-t border-black/5 dark:border-white/5 leading-relaxed">
                {result.dayPillarProfile.classicalText}
              </p>

              <p className="text-xs opacity-60 mt-3">
                日柱空亡：<span className="font-medium text-gold ml-1">{result.dayPillarProfile.voidBranches.join("、")}</span>
              </p>
            </div>
          )}

          {/* 十神格局 + 十神成敗因素 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-1">十神格局</p>
            <p className="text-lg font-semibold text-gold">
              {result.pattern.name}
              <span className="text-xs font-normal opacity-60 ml-2">（{result.pattern.method}）</span>
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mt-4 pt-3 border-t border-black/5 dark:border-white/5">
              <div>
                <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1.5">成功的因素</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.successFailure.successTraits.map((t, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-jade/30 bg-jade/5 text-jade dark:text-jadeDark">
                      {t}
                    </span>
                  ))}
                </div>
                <p className="text-xs opacity-70 mt-2">{result.successFailure.successLooksLike}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-seal mb-1.5">失敗的因素</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.successFailure.failureTraits.map((t, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-seal/30 bg-seal/5 text-seal">
                      {t}
                    </span>
                  ))}
                </div>
                <p className="text-xs opacity-70 mt-2">{result.successFailure.failureLooksLike}</p>
              </div>
            </div>
          </div>

          {/* 神煞查詢 card removed 2026-12-05 (owner): each star's meaning already shows when its chip
              on the 八字 chart above is tapped. */}

          </div>
          {/* ② 時機 — 大運流年怎麼走 */}
          <div className={"space-y-5" + (gTab !== 2 ? " g-sec-off" : "")}>
          <SectionHeading n="②" label="時機" />
          {submitted && (
            <AiExplain birthDatetime={submitted.birthDatetime} isMale={submitted.isMale} twinSecond={submitted.twinSecond} topic="section2" year={result.targetYear}
              data={() => sectionData(2)} label="白話詳解：時機" big />
          )}

          {/* 八字流年大運圖表 */}
          {luckCycles && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">
                大運（{luckCycles.luckCycles.forward ? "順排" : "逆排"}，起運：虛歲 {xuAgeIn(luckCycles.luckCycles.pillars[0]?.startYear ?? 0, luckCycles.gzBirthYear)} 岁）
              </p>
              {/* 大運 laid out like 流年 (owner 2026-12-05). 讲义 p.252: 天干管上五年，地支管下五年 — shown once,
                  as a bracket at the right of the row (a one-line note on phones, where the cards wrap). */}
              <p className="sm:hidden text-[10px] opacity-60 mb-2">每個大運十年：上面的天干管<b className="text-gold">前5年</b>，下面的地支管<b className="text-gold">後5年</b>。</p>
              <div className="grid grid-cols-4 sm:grid-cols-[repeat(8,minmax(0,1fr))_auto] gap-2">
                {luckCycles.luckCycles.pillars.map((p) => {
                  const y0 = p.startYear ?? 0;
                  const xu = xuAgeRange(luckCycles.gzBirthYear, y0);
                  const pillar = { stem: p.ganzhi[0], branch: p.ganzhi[1], stemTenGod: p.tenGod, hiddenStems: p.hiddenStems ?? [] };
                  const a = p.analysis;
                  const open = openLuck === p.ganzhi;
                  const current = result.targetYear >= y0 && result.targetYear <= y0 + 9;
                  const isVoid = luckVoid.includes(p.ganzhi[1]);
                  const word = (fav: boolean) => <span className={fav ? "text-jade dark:text-jadeDark" : "text-seal"}>{fav ? "順" : "慎"}</span>;
                  return (
                    <div key={p.ganzhi}>
                      <PillarColumn twoLine label={`${xu}歲`} pillar={pillar} {...gridCellProps("luck", `${xu}歲`, pillar)} />
                      <button
                        type="button"
                        onClick={() => { setOpenLuck(open ? null : p.ganzhi); setGridCell(null); }}
                        className={`relative mt-1.5 w-full h-12 rounded-md border px-1 flex flex-col items-center justify-center leading-tight ${open ? "border-gold bg-gold/15" : current ? "border-gold" : "border-gold/40 hover:bg-gold/10"}`}
                      >
                        <span className="text-[11px] font-medium whitespace-nowrap">
                          {a ? <>前{word(a.stem.favourable)}・後{word(a.branch.favourable)}</> : `${y0}–${String(y0 + 9).slice(-2)}`}
                        </span>
                        {/* 「目前」 as a tag on the top edge — inline it overflowed narrow cards (owner 2026-12-05). */}
                        {current && <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-px rounded text-[9px] leading-none bg-gold text-ink font-medium">目前</span>}
                        {isVoid && <VoidTag className="absolute -top-2 right-1" />}
                        <span className="text-[10px] text-gold mt-0.5 whitespace-nowrap">{y0}年起 {open ? "▴" : "▾"}</span>
                      </button>
                    </div>
                  );
                })}
                <div className="hidden sm:flex flex-col" aria-hidden="true">
                  <div className="h-11" />
                  {(["前5年", "後5年"] as const).map((t) => (
                    <div key={t} className="h-16 flex items-center gap-1">
                      <span className="w-1.5 h-12 border-y border-r border-gold/70 rounded-r-sm" />
                      <span className="text-[10px] text-gold font-medium [writing-mode:vertical-rl] [text-orientation:upright] tracking-widest">{t}</span>
                    </div>
                  ))}
                </div>
              </div>
              {gridCellBox("luck")}
              {(() => {
                const p = luckCycles.luckCycles.pillars.find((x) => x.ganzhi === openLuck);
                const a = p?.analysis;
                if (!p || !a) return null;
                const y0 = p.startYear ?? 0;
                const halfRow = (icon: string, label: string, from: number, h: LuckHalf) => (
                  <>
                    <span className="text-gold font-medium">{icon} {label}</span>
                    <div>
                      <span className="opacity-60">{from}–{from + 4}年・{h.char}　</span>
                      {h.favourable
                        ? <>這五年<b className="text-jade dark:text-jadeDark">對你有利</b>，走「{h.tenGod}運」，適合{LUCK_GOD_GOOD[h.tenGod] ?? ""}。</>
                        : <>這五年<b className="text-seal">對你較不利</b>，走「{h.tenGod}運」：仍可{LUCK_GOD_GOOD[h.tenGod] ?? ""}，但要小心{LUCK_GOD_BAD[h.tenGod] ?? ""}，凡事宜穩。</>}
                      {h.hua && <span className="block opacity-70">（{h.char}{h.hua}，所以按「{h.tenGod}」來看。）</span>}
                    </div>
                  </>
                );
                const family = plainFamily(a.liuQin);
                const areas = plainAreas(a.relations);
                return simplify(
                  <div className="mt-3 p-4 rounded-lg border border-gold/30 bg-gold/5 text-xs leading-relaxed relative">
                    <button type="button" onClick={() => setOpenLuck(null)} className="absolute top-2 right-3 text-xs opacity-50 hover:opacity-100" aria-label="關閉">✕</button>
                    <p className="font-semibold text-sm mb-2">{p.ganzhi}大運・{y0}–{y0 + 9}年（{xuAgeRange(luckCycles.gzBirthYear, y0)}歲）這十年怎麼走</p>
                    <div className="grid sm:grid-cols-[6em_1fr] gap-x-3 gap-y-2">
                      {halfRow("🌅", "前5年", y0, a.stem)}
                      {halfRow("🌇", "後5年", y0 + 5, a.branch)}
                      {luckVoid.includes(p.ganzhi[1]) && <>
                        <span className="text-gold font-medium">🕳️ 空亡</span>
                        <div>這步大運的地支「{p.ganzhi[1]}」正好落在你的空亡，尤其<b>後5年</b>（{y0 + 5}–{y0 + 9}年）{VOID_PLAIN}。{VOID_ADVICE}</div>
                      </>}
                      <span className="text-gold font-medium">👪 家人</span>
                      <div>{family.length ? family.map((f, i) => <div key={i}><b>{f.who}</b>：{f.text}</div>) : "家人關係沒有特別的變動提醒。"}</div>
                      {areas.length > 0 && <>
                        <span className="text-gold font-medium">🧭 生活範圍</span>
                        <div>{areas.map((ar, i) => <div key={i}><b>{ar.area}</b>：{ar.text}</div>)}</div>
                      </>}
                      {(a.groups.length > 0 || a.shakes) && <>
                        <span className="text-gold font-medium">⚡ 特別提醒</span>
                        <div>
                          {a.groups.map((g, i) => {
                            const el = g.match(/[三會合]+(.)局/)?.[1];
                            return <div key={i}>{g.includes("不成") ? `差一點組成${el}局，但力量不足，影響不大。` : `這十年和你的八字組成「${el}局」，${el}的力量明顯變強。`}</div>;
                          })}
                          {a.shakes && <div>這十年對你八字的各方面都有衝擊，生活變動較多，健康要多留意。</div>}
                        </div>
                      </>}
                    </div>
                    <p className="mt-2 text-[10px] opacity-40">術語：前5年 {a.stem.char}（{a.stem.originalTenGod}{a.stem.hua ? `→${a.stem.tenGod}` : ""}・{a.stem.favourable ? "喜用" : "忌"}）、後5年 {a.branch.char}（{a.branch.originalTenGod}{a.branch.hua ? `→${a.branch.tenGod}` : ""}・{a.branch.favourable ? "喜用" : "忌"}）{[...a.liuQin, ...a.relations, ...a.groups].length ? "、" : ""}{[...a.liuQin, ...a.relations, ...a.groups].join("、")}</p>
                    {submitted && <AiExplain key={p.ganzhi} birthDatetime={submitted.birthDatetime} isMale={submitted.isMale} twinSecond={submitted.twinSecond} topic="luck" luckGanzhi={p.ganzhi} label={`白話詳解：${p.ganzhi}大運`} />}
                  </div>
                );
              })()}
            </div>
          )}

          {luckCycles && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-1">流年太岁</p>
              <p className="text-[10px] opacity-50 mb-3">
                依讲义：流年太歲＝每年立春八字。本命四柱與太歲的年柱伏吟／反吟＝重太歲，日柱＝嚴重太歲，月柱、時柱＝犯太歲。輕重：嚴重太歲 ＞ 重太歲 ＞ 犯太歲，健康與運勢會受影響；括號內是被沖到的本命柱，提示該年在那方面要多留意（時柱＝投資/子女/下屬、日柱＝自己/配偶、月柱＝事業/同事/公司、年柱＝社會/朋友）。
              </p>
              <TaiSuiDosDonts />
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {luckCycles.taiSuiByYear.map((y) => (
                  <div key={y.year}>
                    <PillarColumn
                      label={String(y.year)}
                      pillar={{ stem: y.stem, branch: y.yearBranch, stemTenGod: y.stemTenGod, hiddenStems: y.hiddenStems }}
                      {...gridCellProps("year", String(y.year), { stem: y.stem, branch: y.yearBranch, stemTenGod: y.stemTenGod, hiddenStems: y.hiddenStems })}
                    />
                    {/* Owner 2026-12-05: one tidy, same-height footer per year — just the 太歲 level and the
                        number of reminders; all details open in the full-width panel below the grid. */}
                    {(() => {
                      const level = taiSuiLevel(y.labels);
                      const isVoid = dayVoid.includes(y.yearBranch);
                      const n = (y.analysis?.health.length ?? 0) + (y.analysis?.bloodLight.length ?? 0) + (isVoid ? 1 : 0);
                      const open = openYear === y.year;
                      return (
                        <button
                          type="button"
                          onClick={() => { setOpenYear(open ? null : y.year); setOpenYearItem(null); setGridCell(null); }}
                          className={`relative mt-1.5 w-full h-12 rounded-md border px-1 flex flex-col items-center justify-center leading-tight ${open ? "border-gold bg-gold/15" : "border-gold/40 hover:bg-gold/10"}`}
                        >
                          {isVoid && <VoidTag className="absolute -top-2 right-1" />}
                          <span className={`text-[11px] font-medium whitespace-nowrap ${level ? "text-seal" : "opacity-40"}`}>{level ?? "無太歲"}</span>
                          <span className="text-[10px] text-gold mt-0.5 whitespace-nowrap">{n ? `${n}項提醒` : "較平穩"} {open ? "▴" : "▾"}</span>
                        </button>
                      );
                    })()}
                  </div>
                ))}
              </div>
              {gridCellBox("year")}
              {(() => {
                const y = luckCycles.taiSuiByYear.find((t) => t.year === openYear);
                const a = y?.analysis;
                if (!y || !a) return null;
                const chip = (key: string, text: string, cls: string) => (
                  <button key={key} type="button" onClick={() => setOpenYearItem(openYearItem === key ? null : key)}
                    className={`px-2 py-0.5 rounded-full border text-[11px] leading-snug ${cls} ${openYearItem === key ? "ring-2 ring-gold" : ""}`}>
                    {text}
                  </button>
                );
                const explainOf = (key: string | null): string | null => {
                  if (!key) return null;
                  const [kind, name] = [key.slice(0, 1), key.slice(2)];
                  if (kind === "h") return YEAR_HEALTH_PLAIN[name] ?? null;
                  if (kind === "b") return YEAR_BLOOD_PLAIN[name] ?? null;
                  if (kind === "s") return YEAR_SHENSHA_PLAIN[name] ?? null;
                  return null;
                };
                const sel = explainOf(openYearItem);
                const family = plainFamily(a.liuQin);
                const areas = plainAreas(a.relations);
                const good = a.shensha.filter((n) => SHENSHA_YEAR_TONE[n] === "吉");
                return simplify(
                  <div className="mt-3 p-4 rounded-lg border border-gold/30 bg-gold/5 text-xs leading-relaxed relative">
                    <button type="button" onClick={() => setOpenYear(null)} className="absolute top-2 right-3 text-xs opacity-50 hover:opacity-100" aria-label="關閉">✕</button>
                    <p className="font-semibold text-sm mb-2">{y.year}年（{y.stem}{y.yearBranch}）這一年要注意什麼</p>
                    <div className="grid sm:grid-cols-[6em_1fr] gap-x-3 gap-y-2">
                      <span className="text-gold font-medium">🏮 太歲</span>
                      <div>
                        {y.labels.length ? y.labels.map((l, i) => {
                          const hit = y.hits?.[i];
                          const area = l.match(/・([^）]*)）/)?.[1]?.replace(/\//g, "、");
                          return (
                            <div key={i} className={i ? "mt-1" : ""}>
                              <b className="text-seal">{l.split("（")[0]}</b>{area && <>：這年要多留意<b>{area}</b>方面</>}
                              {hit && <span className="block opacity-80">{TAI_SUI_PILLAR_NOTE[hit.natalPillar]}</span>}
                            </div>
                          );
                        }) : "這年沒有犯太歲。"}
                        {y.temple && y.temple.length > 0 && <span className="block opacity-60 mt-0.5">以生肖來看：{y.temple.join("・")}太歲（可參考上方「太歲宜忌」）。</span>}
                      </div>
                      <span className="text-gold font-medium">🩺 身體</span>
                      <div>
                        {a.health.length ? <>有 <b>{a.health.length}</b> 個健康提醒，這年要多照顧身體、避免過勞。點下面看原因：</> : "沒有特別的健康提醒。"}
                        {a.health.length > 0 && <div className="flex flex-wrap gap-1 mt-1">{a.health.map((h) => chip(`h-${h.name}`, HEALTH_PLAIN_NAME[h.name] ?? h.name, "bg-seal/10 text-seal border-seal/40"))}</div>}
                      </div>
                      <span className="text-gold font-medium">🛡️ 安全</span>
                      <div>
                        {a.bloodLight.length ? <>有 <b>{a.bloodLight.length}</b> 個見血／意外提醒，開車、運動、動刀（手術）都要多小心：</> : "沒有特別的意外或見血提醒。"}
                        {a.bloodLight.length > 0 && <div className="flex flex-wrap gap-1 mt-1">{a.bloodLight.map((b) => chip(`b-${b}`, BLOOD_PLAIN_NAME[b] ?? b, "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/40"))}</div>}
                      </div>
                      {dayVoid.includes(y.yearBranch) && <>
                        <span className="text-gold font-medium">🕳️ 空亡</span>
                        <div>這一年的地支「{y.yearBranch}」正好落在你的空亡：這年{VOID_PLAIN}。{VOID_ADVICE}</div>
                      </>}
                      <span className="text-gold font-medium">👪 家人</span>
                      <div>{family.length ? family.map((f, i) => <div key={i}><b>{f.who}</b>：{f.text}</div>) : "家人關係沒有特別的變動提醒。"}</div>
                      {areas.length > 0 && <>
                        <span className="text-gold font-medium">🧭 生活範圍</span>
                        <div>{areas.map((ar, i) => <div key={i}><b>{ar.area}</b>：{ar.text}</div>)}</div>
                      </>}
                      {a.shensha.length > 0 && <>
                        <span className="text-gold font-medium">✨ 這年的星</span>
                        <div>
                          {good.length > 0 && <span>有{good.length === a.shensha.length ? "" : "部分"}吉星幫忙。</span>}點星名看意思：
                          <div className="flex flex-wrap gap-1 mt-1">{a.shensha.map((n) => chip(`s-${n}`, n,
                            SHENSHA_YEAR_TONE[n] === "吉" ? "bg-jade/10 text-jade dark:text-jadeDark border-jade/40"
                            : SHENSHA_YEAR_TONE[n] === "凶" ? "bg-seal/10 text-seal border-seal/40" : "bg-gold/10 text-gold border-gold/40"))}</div>
                        </div>
                      </>}
                    </div>
                    {sel && <p className="mt-2 p-2 rounded bg-white/80 dark:bg-black/25 leading-snug">{sel}</p>}
                    <p className="mt-2 text-[10px] opacity-40">術語：{[...a.health.map((h) => h.name), ...a.bloodLight, ...a.liuQin, ...a.relations, ...a.groups, ...(dayVoid.includes(y.yearBranch) ? [`流年地支${y.yearBranch}落日空亡（${dayVoid.join("")}）`] : [])].join("、") || "－"}</p>
                    {dayVoid.includes(y.yearBranch) && <p className="text-[9px] opacity-40">出處：超越命運八字 Part 2 p.94（日空亡所代表的凶相）、pp.98-99（大運空亡；流年同理）</p>}
                    {/* Owner 2026-12-05: keep this per-year 白話詳解 alongside the per-section ones. */}
                    {submitted && <AiExplain key={y.year} birthDatetime={submitted.birthDatetime} isMale={submitted.isMale} twinSecond={submitted.twinSecond} topic="year" year={y.year} label={`白話詳解：${y.year}年`} />}
                  </div>
                );
              })()}
            </div>
          )}

          {yearlyFortune && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">流月運勢（{yearlyFortune.targetYear}年）</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {yearlyFortune.monthlyPillars.map((m) => (
                  <div key={m.monthLabel}>
                    <PillarColumn
                      label={m.monthLabel}
                      pillar={{ stem: m.ganzhi[0], branch: m.ganzhi[1], stemTenGod: m.tenGod, hiddenStems: m.hiddenStems }}
                      {...gridCellProps("month", m.monthLabel, { stem: m.ganzhi[0], branch: m.ganzhi[1], stemTenGod: m.tenGod, hiddenStems: m.hiddenStems })}
                    />
                    {/* Same-height footer for every month so the grid stays level; only 空亡 months show the tag. */}
                    <div className="h-5 mt-1 flex items-center justify-center">{dayVoid.includes(m.ganzhi[1]) && <VoidTag />}</div>
                  </div>
                ))}
              </div>
              {yearlyFortune.monthlyPillars.some((m) => dayVoid.includes(m.ganzhi[1])) && simplify(
                <p className="mt-2 text-[11px] leading-relaxed"><VoidTag /> 這個月的地支落在你的空亡（{dayVoid.join("、")}）：{VOID_PLAIN}。{VOID_ADVICE}</p>
              )}
              {gridCellBox("month")}
            </div>
          )}

          {/* {year}年各方面重點 (owner 2026-12-05 regroup): every "this year" item that used to sit in ③ —
              感情婚姻應期, 推算生育之年, 啟動流年好運, 投資時機 signals — gathered in one card, one row per area.
              The old 流年摘要 / 合化关系详情 / 运势解说 / 七大凶局 / 空亡 / 反吟伏吟 cards were removed; their facts
              go to 白話詳解：時機 (sectionData(2)), which mentions them only when something is actually present. */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">{result.targetYear}年（{result.yearGanzhi}）各方面重點</p>
            <div className="grid grid-cols-[6.5em_1fr] gap-x-3 gap-y-3 text-xs leading-relaxed">
              <span className="text-gold font-medium">❤️ 感情婚姻</span>
              <div className="space-y-1">
                {result.relationshipTiming.length
                  ? result.relationshipTiming.map((s, i) => <p key={i}>{s.detail}</p>)
                  : <p className="opacity-60">這一年沒有明顯的感情或婚姻變化訊號。</p>}
              </div>
              <span className="text-gold font-medium">👶 子女</span>
              <div className="space-y-1">
                {result.childrenPalace.timingSignals.length
                  ? result.childrenPalace.timingSignals.map((s, i) => (
                      <p key={i}><span className="text-gold">{s.condition}：</span><span className="opacity-80">{s.detail}</span></p>
                    ))
                  : <p className="opacity-60">這一年沒有明顯的添丁訊號。</p>}
              </div>
              {wealth && (
                <>
                  <span className="text-gold font-medium">💼 事業行動</span>
                  <div className="space-y-1">
                    {(
                      [
                        [wealth.flowingYearAction.stemGod, wealth.flowingYearAction.stem],
                        [wealth.flowingYearAction.branchMainQiGod, wealth.flowingYearAction.branch],
                      ] as const
                    ).map(([god, act], i) => (
                      <p key={i}>
                        <span className="font-medium">{TEN_GOD_PLAIN_LABEL[god]}</span>
                        <span className="opacity-50">（{god}）</span>：
                        <span className="text-jade dark:text-jadeDark">建議主動：{act.action}</span>
                        <span className="opacity-70">；不主動的話，容易遇到{act.negative}。</span>
                      </p>
                    ))}
                  </div>
                  <span className="text-gold font-medium">💰 投資時機</span>
                  <div className="space-y-1">
                    {wealth.investmentTiming.signals.length
                      ? wealth.investmentTiming.signals.map((s, i) => <p key={i}>{s.detail}</p>)
                      : <p className="opacity-60">這段時間沒有特別有利的置產、事業佈局或品牌／專利時機。</p>}
                  </div>
                </>
              )}
            </div>
          </div>

          {result.vaultClash && <VaultClashCard vc={result.vaultClash} targetYear={result.targetYear} dayStem={result.chart.day.stem} />}
          </div>
          {/* ③ 人生各領域 — lifelong content only, one card per area with same-style tiles (owner 2026-12-05). */}
          <div className={"space-y-5" + (gTab !== 3 ? " g-sec-off" : "")}>
          <SectionHeading n="③" label="人生各領域" />
          {submitted && (
            <AiExplain birthDatetime={submitted.birthDatetime} isMale={submitted.isMale} twinSecond={submitted.twinSecond} topic="section3" year={result.targetYear}
              data={() => sectionData(3)} label="白話詳解：人生各領域" big />
          )}

          {wealth && (
            <DomainCard title="💰 財富與事業">
              <Tile title="十天干財富基因">
                <p className="text-base font-semibold text-gold">{wealth.wealthDna.metaphor}</p>
                <p className="opacity-60 mt-0.5">財星：{wealth.wealthDna.wealthElement}</p>
                <p className="text-sm mt-2">{wealth.wealthDna.label}</p>
              </Tile>
              <Tile title="事業宮才能">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-base font-semibold text-gold">{wealth.careerPalace.archetype}</p>
                  <span className="text-[11px] px-2 py-0.5 rounded-full border border-seal/30 bg-seal/5 text-seal">
                    傾向{wealth.careerPalace.businessType}
                  </span>
                </div>
                <p className="opacity-60 mt-0.5">
                  月令主氣：{wealth.careerPalace.monthMainQiGod} · 價值焦點：{wealth.careerPalace.valueFocus}
                </p>
                <p className="text-sm mt-2">{wealth.careerPalace.traits}</p>
                {wealth.careerPalace.hiddenTalents.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {wealth.careerPalace.hiddenTalents.map((t, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-jade/30 bg-jade/5 text-jade dark:text-jadeDark">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11px] opacity-60 mt-2">創造價值方式：{wealth.careerPalace.valueCreationMethod}</p>
                <p className="text-[11px] opacity-60 mt-1">
                  {wealth.careerPalace.businessType}特質：{wealth.careerPalace.businessTypeMeta.risk}・{wealth.careerPalace.businessTypeMeta.pattern}・{wealth.careerPalace.businessTypeMeta.income}（僅供參考，並非定局）
                </p>
              </Tile>
              <Tile title="財庫／大財庫" wide>
                <div className="grid sm:grid-cols-[200px_1fr] gap-5 items-start">
                  <VaultCompass
                    majorVaultBranches={wealth.wealthVault.remedies}
                    presentVaultBranches={wealth.wealthVault.presentVaultBranches}
                  />
                  <div>
                    <div className="text-sm mb-1">
                      <span className="opacity-60">本命財庫（辰戌丑未）：</span>
                      {wealth.wealthVault.presentVaultBranches.length
                        ? wealth.wealthVault.presentVaultBranches
                            .map((v) => `${v.branch}(${v.element}的財庫・${DIRECTION_LABELS[v.compass]})`)
                            .join("、")
                        : "無"}
                    </div>
                    <div className="text-sm mb-3">
                      <span className="opacity-60">大財庫方位：</span>
                      {wealth.wealthVault.remedies.map((r) => `${r.branch}(${DIRECTION_LABELS[r.compass]})`).join("、")}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {wealth.wealthVault.remedies.map((r, i) => (
                        <div key={i} className="border border-gold/40 bg-gold/5 rounded-lg p-2.5 text-center">
                          <div className="text-2xl">{VAULT_OBJECT_ICON[r.object] ?? "✨"}</div>
                          <p className="text-xs font-medium text-gold mt-1">{r.branch}（{r.element}的財庫）</p>
                          <p className="text-[11px] opacity-70">{r.object}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="space-y-1 mt-4">
                  {wealth.wealthVault.warnings.map((w, i) => (
                    <p key={i} className="text-[11px] opacity-60">⚠ {w}</p>
                  ))}
                </div>
                <div className="mt-3 border-t border-black/5 dark:border-white/5 pt-3">
                  <span className="opacity-60">若財庫缺角或落在廁所，可留意日主的正財／劫財：</span>
                  <span className="font-medium text-jade dark:text-jadeDark ml-1">
                    正財＝{wealth.wealthVault.fallbackStems.zhengCai}　劫財＝{wealth.wealthVault.fallbackStems.jieCai}
                  </span>
                </div>
                <div className="mt-3 border-t border-black/5 dark:border-white/5 pt-3">
                  <p className="opacity-60 mb-1.5">如何在家中找到財庫方位</p>
                  <ol className="opacity-70 space-y-1 list-decimal list-inside">
                    {wealth.wealthVault.compassHowTo.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </Tile>
              <Tile title="適合的投資類型">
                <p className="text-sm">
                  比較適合您的資產類型是
                  <span className="font-medium text-gold mx-1">{wealth.investmentTiming.assetRecommendation.description}</span>
                  （例如{wealth.investmentTiming.assetRecommendation.examples}），因為這與您命局中的財星五行「{wealth.investmentTiming.wealthElement}」相符。
                </p>
              </Tile>
              <Tile title="恐懼／追求">
                <div className="space-y-2">
                  {wealth.fearPursuit.entries.map((e, i) => (
                    <div key={i} className="text-sm">
                      <span className="font-medium text-gold">{e.god}</span>
                      <p className="opacity-70 mt-0.5">😨 {e.fear}</p>
                      <p className="opacity-70 mt-0.5">🎯 {e.pursuit}</p>
                    </div>
                  ))}
                </div>
                {wealth.fearPursuit.note && <p className="text-[11px] opacity-60 mt-3">{wealth.fearPursuit.note}</p>}
              </Tile>
            </DomainCard>
          )}

          <DomainCard title="👨‍👩‍👧 感情與子女">
            <Tile title="子女宮" wide={result.childrenPalace.miscarriageRiskFlags.length === 0}>
              <div className="border border-gold/40 bg-gold/5 rounded-lg p-3 mb-3">
                <p className="text-sm font-medium text-gold">
                  {result.childrenPalace.quadrant}
                  <span className="text-xs font-normal opacity-60 ml-2">星宮同參</span>
                </p>
                <p className="opacity-70 mt-1">{result.childrenPalace.quadrantDetail}</p>
              </div>
              {result.childrenPalace.presenceFlags.length > 0 && (
                <div className="border border-seal/30 bg-seal/5 rounded-lg p-3 mb-3">
                  <p className="font-medium text-seal mb-1">子女星-有無力</p>
                  <div className="space-y-1">
                    {result.childrenPalace.presenceFlags.map((f, i) => (
                      <p key={i} className="text-sm">{f}</p>
                    ))}
                  </div>
                </div>
              )}
              {result.childrenPalace.childStarNature.length > 0 && (
                <div className="mb-3">
                  <p className="opacity-60 mb-1.5">子女星-喜忌神</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.childrenPalace.childStarNature.map((c, i) => (
                      <span
                        key={i}
                        className={
                          "text-[11px] px-2 py-0.5 rounded-full border " +
                          (c.nature === "喜神"
                            ? "border-jade/30 bg-jade/5 text-jade dark:text-jadeDark"
                            : "border-seal/30 bg-seal/5 text-seal")
                        }
                      >
                        {c.position}・{c.god}（{c.nature}）
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3 mb-3">
                <div className={"rounded-lg border p-3 " + (result.childrenPalace.hourPillarNature === "喜神" ? "border-jade/30 bg-jade/5" : "border-seal/30 bg-seal/5")}>
                  <p className={"font-medium mb-1 " + (result.childrenPalace.hourPillarNature === "喜神" ? "text-jade dark:text-jadeDark" : "text-seal")}>
                    時柱為{result.childrenPalace.hourPillarNature}
                  </p>
                  <p className="opacity-70">{result.childrenPalace.hourPillarDetail}</p>
                </div>
                {result.childrenPalace.luckCycleDetail && (
                  <div className={"rounded-lg border p-3 " + (result.childrenPalace.luckCycleFavorable ? "border-jade/30 bg-jade/5" : "border-seal/30 bg-seal/5")}>
                    <p className={"font-medium mb-1 " + (result.childrenPalace.luckCycleFavorable ? "text-jade dark:text-jadeDark" : "text-seal")}>
                      現行大運{result.childrenPalace.luckCycleFavorable ? "較為有利" : "較不順利"}
                    </p>
                    <p className="opacity-70">{result.childrenPalace.luckCycleDetail}</p>
                  </div>
                )}
              </div>
              {result.childrenPalace.palaceClashes.length > 0 && (
                <div>
                  <p className="opacity-60 mb-1.5">子女宮-沖克</p>
                  <div className="space-y-1.5">
                    {result.childrenPalace.palaceClashes.map((p, i) => (
                      <p key={i} className="text-sm border-b border-black/5 dark:border-white/5 pb-1.5 last:border-0">{p}</p>
                    ))}
                  </div>
                </div>
              )}
            </Tile>
            {result.childrenPalace.miscarriageRiskFlags.length > 0 && (
              <Tile title="流產／墮胎風險提示">
                <div className="space-y-1.5">
                  {result.childrenPalace.miscarriageRiskFlags.map((r, i) => (
                    <p key={i} className="text-sm">
                      <span className="text-seal font-medium">{r.condition}</span>
                      <span className="opacity-70 text-xs block mt-0.5">{r.detail}</span>
                    </p>
                  ))}
                </div>
              </Tile>
            )}
          </DomainCard>

          <DomainCard title="🩺 健康">
            <Tile title="八字健康" wide={result.health.injuryHits.length === 0}>
              {(result.health.riskFlags.length > 0 || result.health.healthyFlags.length > 0) && (
                <div className="grid sm:grid-cols-2 gap-3 mb-3">
                  {result.health.riskFlags.length > 0 && (
                    <div className="border border-seal/30 bg-seal/5 rounded-lg p-3">
                      <p className="font-medium text-seal mb-1">需留意</p>
                      <p className="text-sm">{result.health.riskFlags.join("、")}</p>
                    </div>
                  )}
                  {result.health.healthyFlags.length > 0 && (
                    <div className="border border-jade/30 bg-jade/5 rounded-lg p-3">
                      <p className="font-medium text-jade dark:text-jadeDark mb-1">體質基礎較佳</p>
                      <p className="text-sm">{result.health.healthyFlags.join("、")}</p>
                    </div>
                  )}
                </div>
              )}
              <div className="border border-gold/40 bg-gold/5 rounded-lg p-3 mb-3">
                <p className="text-sm"><span className="opacity-60">日主五行養生（{result.health.fiveElementAdvice.element}）：</span></p>
                <p className="mt-1.5"><span className="opacity-60">情緒：</span>{result.health.fiveElementAdvice.emotion}　<span className="opacity-60">宜食：</span>{result.health.fiveElementAdvice.foods}</p>
                <p className="mt-1"><span className="opacity-60">需留意：</span>{result.health.fiveElementAdvice.ailments}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {result.health.pillarBodyRegions.map((p, i) => (
                  <div key={i} className="rounded-lg border border-black/10 dark:border-white/10 p-2">
                    <p className="text-[10px] opacity-60">{p.pillar}柱</p>
                    <p className="text-[11px] mt-0.5">{p.region}</p>
                  </div>
                ))}
              </div>
            </Tile>
            {result.health.injuryHits.length > 0 && (
              <Tile title="受傷風險提示">
                <div className="space-y-1.5">
                  {result.health.injuryHits.map((h, i) => (
                    <p key={i} className="text-sm">
                      <span className="text-seal font-medium">{h.area}</span>
                      <span className="opacity-60 text-xs ml-2">（{h.condition}）</span>
                    </p>
                  ))}
                </div>
              </Tile>
            )}
            {result.lifeGrid?.length > 0 && <LifeGridTile grid={result.lifeGrid} targetYear={result.targetYear} />}
          </DomainCard>

          <DomainCard title="🤝 貴人與人緣">
            {wealth && (
              <Tile title="五種貴人資源">
                {wealth.benefactorResources.length ? (
                  <div className="space-y-2">
                    {wealth.benefactorResources.map((b, i) => (
                      <div key={i} className="border border-jade/30 bg-jade/5 rounded-lg p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-jade dark:text-jadeDark">{b.benefactorType}</span>
                          <span className="text-[11px] opacity-60">{b.pillar}柱 · {b.starLabel}</span>
                        </div>
                        <p className="opacity-70 mt-1.5">{b.description}</p>
                      </div>
                    ))}
                  </div>
                ) : wealth.nobleFallback.length ? (
                  <div>
                    <p className="opacity-60 mb-2">本命局中沒有印星，改看天乙貴人／太極貴人：</p>
                    <div className="space-y-2">
                      {Object.entries(
                        wealth.nobleFallback.reduce<Record<string, typeof wealth.nobleFallback>>((acc, n) => {
                          (acc[n.type] ??= []).push(n);
                          return acc;
                        }, {})
                      ).map(([type, entries]) => (
                        <div key={type} className="border border-jade/30 bg-jade/5 rounded-lg p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-jade dark:text-jadeDark">{type}</span>
                            <span className="text-[11px] opacity-60">{entries.map((e) => `${e.pillar}柱（${e.branch}）`).join("、")}</span>
                          </div>
                          <p className="opacity-70 mt-1.5">{NOBLE_TYPE_PLAIN[type]}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="opacity-60">本命局中未偵測到印星貴人資源，亦未觸發天乙貴人／太極貴人。</p>
                )}
              </Tile>
            )}
            <Tile title="貴人・驛馬・桃花・文昌" wide={!wealth}>
              <div className="space-y-2">
                {(
                  [
                    ["貴人", result.guiRen.join("、")],
                    ["驛馬", result.yiMa],
                    ["桃花", result.taoHua],
                    ["文昌", result.wenChang],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <span className="font-medium text-gold">{label}：{annotateBranches(value)}</span>
                    <p className="opacity-70 mt-0.5">{starMeaning(label, value)}</p>
                  </div>
                ))}
              </div>
            </Tile>
          </DomainCard>
          </div>
          <div hidden className="g-only g-tabs-foot">
            {gTab < 3 && <button className="g-tab g-tab-on" onClick={() => pickTab((gTab + 1) as 2 | 3)}>下一頁：{G_TABS[gTab].label} →</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// 財富八字 — wealth-focused BaZi frameworks from the course 2022 21天創造財富的八字課程
// (罗一鸣, 龍巖風水命理研究院). Scope/backlog tracked in Docs/documentation.html's handover.
//
// Of the 11 frameworks the owner asked for, 4 need a weighted Ten-God scoring engine
// (十神評分系統 itself, 十神財富性格分析's "dominant god" ranking, 五型人格's type scores,
// 生意失敗風險診斷's numeric thresholds) whose base per-position weight table is genuinely
// absent from the course material — the handouts show only pre-computed scores from the
// teacher's own app, never the formula that produces them. Rather than invent weights (this
// project's standing rule against guessing at classical/proprietary formulas), those 4 are
// deliberately NOT implemented here — see the handover doc for the exact blocker. The 7
// below either need no scoring at all, or (投資時機) use only the parts that don't.
//
// Every lookup table below is this course's own specific teaching framework (not generic
// public-domain BaZi doctrine like Ten Gods/hidden stems elsewhere in this project) —
// sourced from root_course='八字', program='2022 21天創造財富的八字課程 USD997' in the
// local pipeline chunks DB, extracted 2026-07-14. Exact source chunk ranges are noted per
// table for re-verification.
import { tenGod, STEM_ELEMENT, type BaziChartResult } from "./baziChart";
import { GUI_REN } from "./personalDirections";
import { banHeType, isLiuHe, isChong, SAN_HUI } from "./branchRelations";

const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// ---------------------------------------------------------------------------
// 財庫 / 大財庫 (Wealth Vault) — 讲义 bzday5.pdf seq 9-10, 讲义 bzday19 ocr.pdf seq 15-17,28,32-36.
const SI_KU_BRANCHES = ["辰", "戌", "丑", "未"] as const;
const VAULT_ELEMENT_BY_BRANCH: Record<string, string> = { 辰: "水", 戌: "火", 丑: "金", 未: "木" };

// 大財庫 by day-master stem. 甲乙 (wood) is a special case: wood's wealth element is earth,
// and earth has no single vault branch — so a wood day master's major vault is all four.
const MAJOR_VAULT_BY_DAY_STEM: Record<string, string[]> = {
  丙: ["丑"], 丁: ["丑"],
  戊: ["辰"], 己: ["辰"],
  庚: ["未"], 辛: ["未"],
  壬: ["戌"], 癸: ["戌"],
  甲: ["辰", "戌", "丑", "未"], 乙: ["辰", "戌", "丑", "未"],
};

// Fengshui remedy per vault element. 辰(水) and 丑(金) sharing "金屬聚寶盆／保險箱" was
// initially flagged as a possible OCR duplication artifact — confirmed genuine (not an
// extraction error) 2026-07-14 against an owner-shared real floor-plan photo showing both
// 丑 and 辰 vault corners with the identical safe/vessel icon.
const VAULT_REMEDY_BY_ELEMENT: Record<string, { object: string }> = {
  水: { object: "金屬聚寶盆／保險箱" },
  金: { object: "金屬聚寶盆／保險箱" },
  火: { object: "鹽晶燈" },
  木: { object: "木質聚寶盆／盆栽植物" },
};

const VAULT_WARNINGS = [
  "財庫不能堆滿雜物：財庫方位堆積雜物會影響財運，宜定期斷捨離、保持整潔。",
  "財庫不能有缺角：將居家格局劃分為九宮格，若財庫所在的格子缺角超過一半面積，錢財不易留住；若八字本身也沒有財庫（辰戌丑未），情況更明顯。",
  "財庫不要在廁所：若大財庫方位正好落在廁所，宜保持該處清潔明亮，以降低負面影響。",
];

// 24山 compass position per vault branch (standard 後天八卦 mapping, same convention as
// TWENTY_FOUR_MOUNTAINS in eightMansionsReference.ts — not course-specific).
const BRANCH_COMPASS: Record<string, string> = { 辰: "SE", 戌: "NW", 丑: "NE", 未: "SW" };

// 風水上的財庫 — the 4-step protocol for locating the 大財庫 compass sector on an actual
// floor plan (讲义 bzday19.pdf / bzday19 ocr.pdf, page 14; worked example page 16). This is
// the procedural walkthrough, not new lookup data — the compass label itself already matches
// BRANCH_COMPASS above, confirmed against the worked example (day master 丙 → 大財庫丑 → NE).
const VAULT_COMPASS_HOWTO = [
  "找出家宅平面圖的中心點。",
  "站在中心點，打開手機的指南針。",
  "讓箭頭指向你八字的「大財庫」方位（例如財庫在「丑」方，就把指南針轉向「東北」的丑方）。",
  "與平面圖重疊，便可知道財庫實際落在家中哪個位置。",
];

// 本命財位 / 本命祿位 (owner ruling 2026-12-30: 「use teacher's rule」, from the teacher's 2022 八字與財富報告書; the 讲义
// has no table). 財位 = the 24 山 of the 日主's 財 element (辛 → 甲乙寅卯, as the teacher circled for 樣本A); 祿位 = the
// 日干's 祿 branch (辛 → 酉). The teacher: pick 財位 OR 祿位, not both; 身強身弱 doesn't matter. Different from the
// 大財庫 above: 財位 helps money come in (career, income), the 財庫 helps keep it. 甲乙 (財 = 土): the four 辰戌丑未 for
// now, since the 24 山 have no single earth group (戊己 sit in the centre); still open, to confirm with the owner.
const MOUNTAIN_DIRECTION: Record<string, string> = {
  壬: "N", 子: "N", 癸: "N", 丑: "NE", 艮: "NE", 寅: "NE", 甲: "E", 卯: "E", 乙: "E", 辰: "SE", 巽: "SE", 巳: "SE",
  丙: "S", 午: "S", 丁: "S", 未: "SW", 坤: "SW", 申: "SW", 庚: "W", 酉: "W", 辛: "W", 戌: "NW", 乾: "NW", 亥: "NW",
};
const CAI_WEI_MOUNTAINS: Record<string, string[]> = {
  木: ["寅", "甲", "卯", "乙"], 火: ["巳", "丙", "午", "丁"], 金: ["申", "庚", "酉", "辛"], 水: ["亥", "壬", "子", "癸"],
  土: ["辰", "戌", "丑", "未"],
};
const LU_BRANCH: Record<string, string> = { 甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳", 己: "午", 庚: "申", 辛: "酉", 壬: "亥", 癸: "子" };
const CONTROLS: Record<string, string> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" };

export interface WealthVaultResult {
  /** 本命財位 (teacher's rule, owner 2026-12-30): mountains of the 財 element, each with its compass direction. */
  caiWei: { element: string; mountains: { mountain: string; compass: string }[] };
  /** 本命祿位: the 日干's 祿 branch. */
  luWei: { mountain: string; compass: string };
  presentVaultBranches: { branch: string; element: string; compass: string }[]; // which of 辰戌丑未 appear in the natal chart
  majorVaultBranches: string[]; // day-stem-derived 大財庫 (甲乙 day masters get all four — see comment above)
  remedies: { branch: string; element: string; compass: string; object: string }[];
  warnings: string[];
  // 如果財庫缺角或在廁所 fallback reference — NOT course-specific data, just this day
  // master's 正財/劫財 stems (standard Ten God relationships, derived via tenGod() rather
  // than a hardcoded table since it's fully determined by the classical formula already
  // used everywhere else in this project).
  fallbackStems: { zhengCai: string; jieCai: string };
  compassHowTo: string[];
}

export function calculateWealthVault(chart: BaziChartResult): WealthVaultResult {
  const branches = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
  const presentVaultBranches = branches
    .filter((b, i) => (SI_KU_BRANCHES as readonly string[]).includes(b) && branches.indexOf(b) === i)
    .map((b) => ({ branch: b, element: VAULT_ELEMENT_BY_BRANCH[b], compass: BRANCH_COMPASS[b] }));
  const dayStem = chart.day.stem;
  const majorVaultBranches = MAJOR_VAULT_BY_DAY_STEM[dayStem];
  const remedies = majorVaultBranches.map((b) => {
    const element = VAULT_ELEMENT_BY_BRANCH[b];
    return { branch: b, element, compass: BRANCH_COMPASS[b], object: VAULT_REMEDY_BY_ELEMENT[element].object };
  });
  const zhengCai = STEMS.find((s) => tenGod(dayStem, s) === "正財")!;
  const jieCai = STEMS.find((s) => tenGod(dayStem, s) === "劫財")!;
  const caiEl = CONTROLS[STEM_ELEMENT[dayStem]];
  const lu = LU_BRANCH[dayStem];
  return {
    caiWei: { element: caiEl, mountains: CAI_WEI_MOUNTAINS[caiEl].map((m) => ({ mountain: m, compass: MOUNTAIN_DIRECTION[m] })) },
    luWei: { mountain: lu, compass: MOUNTAIN_DIRECTION[lu] },
    presentVaultBranches,
    majorVaultBranches,
    remedies,
    warnings: VAULT_WARNINGS,
    fallbackStems: { zhengCai, jieCai },
    compassHowTo: VAULT_COMPASS_HOWTO,
  };
}

// ---------------------------------------------------------------------------
// 事業宮才能 (Career-Palace Talent Archetype) — 讲义 bzday17.pdf seq 0-14 (archetypes),
// 讲义 bzday16.pdf seq 7 (value-creation method). `traits` (6 items, was misnamed `talents`)
// and `valueFocus` for 正官/七殺/偏印/比肩 re-verified 2026-07-14 against owner-shared course
// slides (十神格 wheel + the per-god "十神隱藏的才能" cards) — 4 valueFocus values corrected
// to match those slides exactly (正官 管理系統→管理減價, 七殺 開拓市場→問題市場, 偏印 深度
// 分析→分析速度, 比肩 人脈鏈接→生產方便). `hiddenTalents` (7 items) is new data from those
// same cards — only confirmed for the 8 gods with a dedicated card in the slides; 傷官/偏財
// don't have one in what was shared, so left empty rather than guessed.
export const CAREER_ARCHETYPE_BY_GOD: Record<
  string,
  { archetype: string; valueFocus: string; traits: string; hiddenTalents: string[] }
> = {
  傷官: { archetype: "演說家", valueFocus: "品牌營銷", traits: "口才、聰明、魅力、信心、敏銳、高要求", hiddenTalents: [] },
  食神: {
    archetype: "藝術家", valueFocus: "設計美感", traits: "心靈、享受、創意、聰明、藝術、飲食",
    hiddenTalents: ["講故事", "開發", "寫作", "飲食", "文化", "演員歌手", "音樂"],
  },
  正財: {
    archetype: "管理人", valueFocus: "財務理財", traits: "自信、嚴厲、謹慎、整頓、信用、系統化",
    hiddenTalents: ["設定SOP", "啟發他人", "花錢謹慎", "做帳", "堅持到底", "協調員", "總經理"],
  },
  偏財: { archetype: "開創家", valueFocus: "銷售找錢", traits: "大方、動力、冒險、提升、看大錢、靈敏", hiddenTalents: [] },
  正官: {
    archetype: "大經理", valueFocus: "管理減價", traits: "謙虛、培育、守法、公關、主動、自律",
    hiddenTalents: ["管理人", "管理系統", "調解人", "執行系統", "冷靜解決問題", "設立系統", "輔導"],
  },
  七殺: {
    archetype: "大將軍", valueFocus: "問題市場", traits: "勇敢、堅定、盡責、無私、決心、膽大",
    hiddenTalents: ["執行策略", "開市場", "打頭陣", "堅持", "影響他人", "不畏艱險", "做偏門"],
  },
  正印: {
    archetype: "教育家", valueFocus: "知識教育", traits: "責任、愛心、數據、精準、分析、細緻",
    hiddenTalents: ["教學", "政策設定", "資金經理", "開發", "做系統", "R&D", "做慈善機構"],
  },
  偏印: {
    archetype: "哲學家", valueFocus: "分析速度", traits: "直覺、謀略、遠見、好奇、深入、非傳統",
    hiddenTalents: ["風水", "宗教類", "研究數據", "醫藥", "大數據", "R&D", "專業冷門業"],
  },
  比肩: {
    archetype: "代理人", valueFocus: "生產方便", traits: "樂觀、友善、大方、人脈、資源、分配工作",
    hiddenTalents: ["鏈接力", "銷售", "做events", "成交", "人脈", "協商", "輔導"],
  },
  劫財: {
    archetype: "領導人", valueFocus: "人脈人情", traits: "好勝、魅力、大方、影響力、說服力、社交",
    hiddenTalents: ["啟發他人", "買賣", "PR", "應酬", "中間人", "比賽", "影響"],
  },
};

const VALUE_CREATION_METHOD_BY_GOD: Record<string, string> = {
  傷官: "品牌地位", 正官: "降低風險", 正財: "降低成本", 偏印: "速度", 偏財: "價錢",
  食神: "設計", 劫財: "娛樂", 比肩: "提供便利", 七殺: "解決問題", 正印: "教育",
};

// 從商 vs 受薪 (Business vs. Salaried) classification, keyed by the same 月令主氣 Ten God —
// 讲义 bzday2.pdf pages 9-15. Source explicitly frames this as a tendency, not a fixed rule
// ("並不是定局...許多格局上看似適合從商的八字，也可能是受薪人士"), so both the tag and that
// caveat are surfaced together rather than presented as a verdict.
const BUSINESS_TYPE_BY_GOD: Record<string, "從商" | "受薪"> = {
  傷官: "從商", 偏財: "從商", 劫財: "從商", 七殺: "從商", 食神: "從商",
  比肩: "受薪", 正官: "受薪", 正財: "受薪", 正印: "受薪", 偏印: "受薪",
};
const BUSINESS_TYPE_META: Record<"從商" | "受薪", { risk: string; pattern: string; income: string }> = {
  從商: { risk: "高風險", pattern: "如過山車般起伏", income: "收入起伏較大" },
  受薪: { risk: "低風險", pattern: "較為平穩", income: "收入較穩定" },
};

export interface CareerPalaceResult {
  monthMainQiGod: string;
  archetype: string;
  valueFocus: string;
  traits: string;
  hiddenTalents: string[];
  valueCreationMethod: string;
  businessType: "從商" | "受薪";
  businessTypeMeta: { risk: string; pattern: string; income: string };
}

export function calculateCareerPalace(chart: BaziChartResult): CareerPalaceResult {
  const monthMainQiGod = chart.month.hiddenStems[0].tenGod;
  const meta = CAREER_ARCHETYPE_BY_GOD[monthMainQiGod];
  const businessType = BUSINESS_TYPE_BY_GOD[monthMainQiGod];
  return {
    monthMainQiGod,
    ...meta,
    valueCreationMethod: VALUE_CREATION_METHOD_BY_GOD[monthMainQiGod],
    businessType,
    businessTypeMeta: BUSINESS_TYPE_META[businessType],
  };
}

// ---------------------------------------------------------------------------
// 十天干財富基因 (Wealth DNA by Day Master) — 讲义 bzday9.pdf seq 4-13.
const WEALTH_DNA_BY_STEM: Record<string, { metaphor: string; wealthElement: string; label: string }> = {
  甲: { metaphor: "大樹", wealthElement: "土（己正財／戊偏財）", label: "不斷成長：財富之道在於持續成長，需借助印星（水／學習）滋養，並懂得守住已得的財富。" },
  乙: { metaphor: "小草", wealthElement: "土（戊正財／己偏財）", label: "要找靠山：財富之路需要貴人／靠山扶持，單靠己力容易迷失方向。" },
  丙: { metaphor: "太陽", wealthElement: "金（辛正財／庚偏財）", label: "執行力是財富重點：須放低身段方能真正「開採」財富，執行力決定成敗。" },
  丁: { metaphor: "爐火", wealthElement: "金（庚正財／辛偏財）", label: "學問是財富根源：財富根源在學識積累，需要耐性與燃料（木／印星）持續供給。" },
  戊: { metaphor: "大山", wealthElement: "水（癸正財／壬偏財）", label: "要走近大財流動的地方：宜靠近財富流動旺盛之處，方能承接財氣。" },
  己: { metaphor: "平地土", wealthElement: "水（壬正財／癸偏財）", label: "自律是財富的關鍵：缺乏自律容易損害名譽，進而影響財運。" },
  庚: { metaphor: "大刀", wealthElement: "木（乙正財／甲偏財）", label: "財富需要不斷地播種：需持續播種耕耘，並借助正官（丁火）的壓力推動前進。" },
  辛: { metaphor: "剪刀／鑽石", wealthElement: "木（甲正財／乙偏財）", label: "積少成多，慢慢收割：財富靠日積月累、耐心慢慢收成。" },
  壬: { metaphor: "大海", wealthElement: "火（丁正財／丙偏財）", label: "財富藏在細節內：十天干中相對最容易致富的一柱，財富往往藏在細節之中。" },
  癸: { metaphor: "小溪／雲朵", wealthElement: "火（丙正財／丁偏財）", label: "把內心變強大，才是財富根源：十天干中相對最難賺錢的一柱，需先強大內心，避免情緒化。" },
};

export function calculateWealthDna(dayStem: string): { metaphor: string; wealthElement: string; label: string } {
  return WEALTH_DNA_BY_STEM[dayStem];
}

// ---------------------------------------------------------------------------
// 恐懼/追求 profile — 讲义 bzday3.pdf seq 0-15. Checked at 月令主氣 (career/life-pursuit
// fear source) and 時支主氣 (ultimate life-goal fear source).
const FEAR_BY_GOD_GROUP: { gods: string[]; fear: string; pursuit: string }[] = [
  { gods: ["正印", "偏印"], fear: "害怕被嘲笑、丟臉、失敗，擔心自己或父母的健康與福祉受損。", pursuit: "追求長久的名聲與傳承，以及家庭和睦。" },
  { gods: ["比肩", "劫財"], fear: "害怕不被朋友／同輩認同，害怕沒有錢可花。", pursuit: "相信「健康是財富之本」，追求社會認可。" },
  { gods: ["正官", "七殺"], fear: "害怕事業不穩定、地位停滯不前、丟臉；（女）擔心配偶的信任與安全感；（男）擔心子女的福祉。", pursuit: "以建立事業為使命；（女）渴望伴侶同行人生；（男）追求完整幸福的家庭。" },
  { gods: ["正財", "偏財"], fear: "害怕沒有零用錢、物質沒有保障（車子／房子），價值不被認可；（男）擔心配偶的信任與安全感。", pursuit: "追求財務自由。" },
  { gods: ["食神", "傷官"], fear: "害怕一事無成、無法發揮自己的才華；（女）擔心子女的福祉。", pursuit: "追求名聲地位，以及在工作中展現創意與表達的機會。" },
];

export interface FearPursuitResult {
  monthMainQiGod: string;
  hourMainQiGod: string;
  entries: { god: string; fear: string; pursuit: string }[];
  note: string;
}

function fearPursuitFor(god: string) {
  const entry = FEAR_BY_GOD_GROUP.find((g) => g.gods.includes(god));
  if (!entry) throw new Error(`恐懼/追求 profile: no data for Ten God ${god} (unreachable)`);
  return { god, fear: entry.fear, pursuit: entry.pursuit };
}

export function calculateFearPursuit(chart: BaziChartResult): FearPursuitResult {
  const monthMainQiGod = chart.month.hiddenStems[0].tenGod;
  const hourMainQiGod = chart.hour.hiddenStems[0].tenGod;
  // 月令主氣 and 時支主氣 can land on the exact same Ten God — dedupe so the card isn't
  // shown twice with identical text (2026-07-14, owner-reported).
  const godsToCheck = Array.from(new Set([monthMainQiGod, hourMainQiGod]));
  const entries = godsToCheck.map(fearPursuitFor);
  const wealthInHourPillar = chart.hour.stemTenGod === "正財" || chart.hour.stemTenGod === "偏財";
  return {
    monthMainQiGod,
    hourMainQiGod,
    entries,
    note: wealthInHourPillar
      ? "財星出現在時柱裡：「沒有慧根，就要會跟，只要會跟，就有慧根」——課程常用的提醒，宜留意順勢而為的機會。"
      : "",
  };
}

// ---------------------------------------------------------------------------
// 啟動流年好運 (Activate flowing-year luck) — 讲义 bzday20.pdf seq 6-12 (method), seq 11 (table).
const FLOWING_YEAR_ACTION_BY_GOD: Record<string, { negative: string; action: string }> = {
  比肩: { negative: "破財、小人", action: "加強人脈" },
  劫財: { negative: "破財、桃花", action: "擴展圈子" },
  食神: { negative: "沉迷、無能", action: "發揮才能" },
  傷官: { negative: "官非、是非", action: "創新改革" },
  正官: { negative: "壓力、小是非", action: "管理執行" },
  七殺: { negative: "官非、意外", action: "開創行動" },
  正財: { negative: "破財、損名聲", action: "提升認知" }, // corrected 2026-07-14 from a clearer owner-shared slide (was "理財管理")
  偏財: { negative: "酒色、破大財", action: "企劃商機" },
  正印: { negative: "損名聲、憂鬱", action: "進修學習" },
  偏印: { negative: "憂鬱、孤僻", action: "研究專業" },
};

export interface FlowingYearActionResult {
  stemGod: string;
  branchMainQiGod: string;
  stem: { negative: string; action: string };
  branch: { negative: string; action: string };
}

export function calculateFlowingYearAction(dayMaster: string, flowingYearStem: string, flowingYearBranchMainQiStem: string): FlowingYearActionResult {
  const stemGod = tenGod(dayMaster, flowingYearStem);
  const branchMainQiGod = tenGod(dayMaster, flowingYearBranchMainQiStem);
  return {
    stemGod,
    branchMainQiGod,
    stem: FLOWING_YEAR_ACTION_BY_GOD[stemGod],
    branch: FLOWING_YEAR_ACTION_BY_GOD[branchMainQiGod],
  };
}

// ---------------------------------------------------------------------------
// 五種貴人資源 (Five Benefactor Resource types) — 讲义 bzday15.pdf seq 0-16 (rule chain);
// descriptions + icon captions added 2026-07-14 from owner-shared course slides ("五種貴人
//的形式" overview + the 5 individual description cards).
// Rule chain: locate 印星 (正印/偏印), check the Ten God co-located with it in the SAME
// pillar, across 3 positional scenarios. Scenario C's 正印/偏印→人力貴人 case wasn't found
// in the source for residual-qi specifically (may be a genuine gap in the handout, not an
// extraction failure) — included anyway since the mapping is stated clearly for scenarios
// A and B and there's no reason to think it changes for C.
const BENEFACTOR_META: Record<string, { type: string; starLabel: string; description: string }> = {
  正財: { type: "財務貴人", starLabel: "正財偏財星", description: "通過融資的方式或提供合法金融貸款的管道，給予事業財務上的幫助。" },
  偏財: { type: "財務貴人", starLabel: "正財偏財星", description: "通過融資的方式或提供合法金融貸款的管道，給予事業財務上的幫助。" },
  食神: { type: "智慧貴人", starLabel: "食神傷官星", description: "激發我們的潛能，啟發我們的智慧，讓我們開悟智慧的人。" },
  傷官: { type: "智慧貴人", starLabel: "食神傷官星", description: "激發我們的潛能，啟發我們的智慧，讓我們開悟智慧的人。" },
  比肩: { type: "人脈貴人", starLabel: "比肩劫財星", description: "為我們帶來人脈上的鏈接，通過轉介紹的方式，帶來優質的人脈，從而擴展我們的事業。" },
  劫財: { type: "人脈貴人", starLabel: "比肩劫財星", description: "為我們帶來人脈上的鏈接，通過轉介紹的方式，帶來優質的人脈，從而擴展我們的事業。" },
  正印: { type: "人力貴人", starLabel: "正印偏印星", description: "親身付出勞力和行動來幫助我們的人，人力資源同時也可代表著下屬、老闆、親戚或身邊周圍的人。" },
  偏印: { type: "人力貴人", starLabel: "正印偏印星", description: "親身付出勞力和行動來幫助我們的人，人力資源同時也可代表著下屬、老闆、親戚或身邊周圍的人。" },
  正官: { type: "實體貴人", starLabel: "正官七殺星", description: "提供實體上的資源幫助，例如提供場地、工廠五金器材、機器等。" },
  七殺: { type: "實體貴人", starLabel: "正官七殺星", description: "提供實體上的資源幫助，例如提供場地、工廠五金器材、機器等。" },
};
const YIN_XING = new Set(["正印", "偏印"]);

export interface BenefactorResourceEntry {
  pillar: string; // 年 | 月 | 日 | 時
  scenario: "A" | "B" | "C";
  resultGod: string;
  benefactorType: string;
  starLabel: string;
  description: string;
}

function pushBenefactor(results: BenefactorResourceEntry[], pillar: string, scenario: "A" | "B" | "C", resultGod: string) {
  const meta = BENEFACTOR_META[resultGod];
  results.push({ pillar, scenario, resultGod, benefactorType: meta.type, starLabel: meta.starLabel, description: meta.description });
}

export function calculateBenefactorResources(chart: BaziChartResult): BenefactorResourceEntry[] {
  const pillars: { label: string; stemGod: string; mainQiGod: string; residualGods: string[] }[] = [
    { label: "年", stemGod: chart.year.stemTenGod, mainQiGod: chart.year.hiddenStems[0].tenGod, residualGods: chart.year.hiddenStems.slice(1).map((h) => h.tenGod) },
    { label: "月", stemGod: chart.month.stemTenGod, mainQiGod: chart.month.hiddenStems[0].tenGod, residualGods: chart.month.hiddenStems.slice(1).map((h) => h.tenGod) },
    { label: "日", stemGod: "日主", mainQiGod: chart.day.hiddenStems[0].tenGod, residualGods: chart.day.hiddenStems.slice(1).map((h) => h.tenGod) },
    { label: "時", stemGod: chart.hour.stemTenGod, mainQiGod: chart.hour.hiddenStems[0].tenGod, residualGods: chart.hour.hiddenStems.slice(1).map((h) => h.tenGod) },
  ];

  const results: BenefactorResourceEntry[] = [];
  for (const p of pillars) {
    // Scenario A: 印星 in the stem, check same pillar's branch main-qi.
    if (YIN_XING.has(p.stemGod) && p.mainQiGod) {
      pushBenefactor(results, p.label, "A", p.mainQiGod);
    }
    // Scenario B: 印星 IS the branch main-qi, check same pillar's stem.
    if (p.mainQiGod && YIN_XING.has(p.mainQiGod) && p.stemGod !== "日主") {
      pushBenefactor(results, p.label, "B", p.stemGod);
    }
    // Scenario C: 印星 IS a branch residual-qi, check same pillar's main-qi.
    for (const rg of p.residualGods) {
      if (YIN_XING.has(rg) && p.mainQiGod) {
        pushBenefactor(results, p.label, "C", p.mainQiGod);
      }
    }
  }

  // When a pillar's stem AND branch main-qi are both 印星 (e.g. stem=正印, main-qi=偏印),
  // scenarios A and B both fire and each resolves to the OTHER 印星 — two entries that are
  // visually identical to the user, since 正印/偏印 share the same displayed benefactorType/
  // starLabel/description. Collapse those down to one card per (pillar, benefactorType).
  const seen = new Set<string>();
  return results.filter((r) => {
    const key = `${r.pillar}-${r.benefactorType}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Fallback (owner-shared course slide, 2026-07-14): "沒印星就看天乙貴人、太極貴人，全部與
// 貴人相關" — if the chart has no 印星 at all (the 3 scenarios above find nothing), check
// 天乙貴人 (day-stem-keyed, standard classical table, already used for 個人吉方 — see
// GUI_REN in personalDirections.ts) and 太極貴人 (year-stem-keyed) against the OTHER three
// pillars' branches instead. Convention validated against a real worked example the owner
// shared: day master 乙, year stem 己 → 太極貴人 branches 辰戌丑未 → the example chart has
// 戌 in both the hour and month branches (not the year branch itself, since that's the
// source pillar) and the course's own annotation marks exactly those two positions, not the
// year branch's own 未 (also in 辰戌丑未) — confirming the source pillar is excluded from
// its own check, same convention as 天乙貴人 elsewhere in this project.
const TAI_JI_GUI_REN: Record<string, string[]> = {
  甲: ["子", "午"], 乙: ["子", "午"],
  丙: ["卯", "酉"], 丁: ["卯", "酉"],
  戊: ["辰", "戌", "丑", "未"], 己: ["辰", "戌", "丑", "未"],
  庚: ["寅", "亥"], 辛: ["寅", "亥"],
  壬: ["巳", "申"], 癸: ["巳", "申"],
};

export interface NobleFallbackEntry {
  pillar: string; // which OTHER pillar has the matching branch
  type: "天乙貴人" | "太極貴人";
  branch: string;
}

export function calculateNobleFallback(chart: BaziChartResult): NobleFallbackEntry[] {
  const pillars = [
    { label: "年", branch: chart.year.branch },
    { label: "月", branch: chart.month.branch },
    { label: "日", branch: chart.day.branch },
    { label: "時", branch: chart.hour.branch },
  ];
  const results: NobleFallbackEntry[] = [];
  const tianYiBranches = GUI_REN[chart.day.stem] ?? [];
  const taiJiBranches = TAI_JI_GUI_REN[chart.year.stem];
  for (const p of pillars) {
    if (p.label !== "日" && tianYiBranches.includes(p.branch)) {
      results.push({ pillar: p.label, type: "天乙貴人", branch: p.branch });
    }
    if (p.label !== "年" && taiJiBranches.includes(p.branch)) {
      results.push({ pillar: p.label, type: "太極貴人", branch: p.branch });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// 投資時機分析 (Investment Timing) — 讲义 bzday18.pdf seq 0-19, plus the "五行屬性的資產"
// element→asset-class table and worked-example methodology from owner-shared course slides
// (2026-07-14), which resolves the element-mapping half of the earlier PARTIAL note. Still
// NOT implemented: the 文昌星／自己的頭腦 asset (no element — it's a talent-based asset, not
// part of the five-element table) and any scoring/ranking across the six asset classes —
// see handover. What IS implemented: 合/冲 timing rules for 資產宮(時支)/事業宮(月令), the
// 傷官/正印 stem rule for brand/IP timing, and the day master's wealth-element→asset-class
// recommendation (正財 stem's element, same "沒有慧根就要會跟" fallbackStems convention used
// in calculateWealthVault, applied here via STEM_ELEMENT since the mapping is per-element
// not per-stem).
const ASSET_CLASS_BY_ELEMENT: Record<string, { description: string; examples: string }> = {
  火: { description: "知識產權與數字資產", examples: "版權、科技" },
  水: { description: "波動較大的股票證券與數字資產", examples: "股票、債券" },
  木: { description: "園地與房地產", examples: "檳榔、油棕、圓地" },
  金: { description: "股票期貨與金融基金", examples: "古董、金條" },
  土: { description: "房地產與地皮", examples: "房產、地皮" },
};

// 2026-12-05 relations audit: 六合/三合/三會/沖 now from lib/branchRelations.ts (八字秘诀 pp.6-16).
// Fixes: 半合 needs 子午卯酉 (讲义 p.67) — 拱 is reported as a weaker signal (owner ruling); 三會 only
// counts when all three branches are present (八字秘诀 p.8 「差一字而不成」, with its season rule).
// 六害 and 六破 — 超越命運八字2022_Part 2 cybz133888.pdf ("..._2.pdf" clean duplicate) pages
// 36-37 (六害) and 43-44 (六破), each pair with its own short meaning text in the source.
// Surfaced here as "留意" (caution) signals on 資產宮/事業宮, distinct from 六沖's more
// disruptive framing already implemented above.
const LIU_HAI: Record<string, { pair: string; meaning: string }> = {
  子: { pair: "未", meaning: "多犯小人、易生是非，宜多留意合作對象與合約細節。" },
  未: { pair: "子", meaning: "多犯小人、易生是非，宜多留意合作對象與合約細節。" },
  丑: { pair: "午", meaning: "彼此消耗、進展緩慢，宜留意時程與資源分配。" },
  午: { pair: "丑", meaning: "彼此消耗、進展緩慢，宜留意時程與資源分配。" },
  寅: { pair: "巳", meaning: "是非多，無恩情，易犯小人，屬驛馬害，宜留意出行、合作中的變數。" },
  巳: { pair: "寅", meaning: "是非多，無恩情，易犯小人，屬驛馬害，宜留意出行、合作中的變數。" },
  卯: { pair: "辰", meaning: "易遭周邊親人相害，殺傷力較大，宜留意與熟人／家族成員的財務往來。" },
  辰: { pair: "卯", meaning: "易遭周邊親人相害，殺傷力較大，宜留意與熟人／家族成員的財務往來。" },
  申: { pair: "亥", meaning: "宜留意合作或投資過程中的溝通落差。" },
  亥: { pair: "申", meaning: "宜留意合作或投資過程中的溝通落差。" },
  酉: { pair: "戌", meaning: "宜留意合作或投資過程中的溝通落差。" },
  戌: { pair: "酉", meaning: "宜留意合作或投資過程中的溝通落差。" },
};
const LIU_PO: Record<string, { pair: string; meaning: string }> = {
  午: { pair: "卯", meaning: "宜留意計畫被打亂、進度延宕的可能。" },
  卯: { pair: "午", meaning: "宜留意計畫被打亂、進度延宕的可能。" },
  酉: { pair: "子", meaning: "主會遇小人，有晦災，宜留意合作對象的信譽。" },
  子: { pair: "酉", meaning: "主會遇小人，有晦災，宜留意合作對象的信譽。" },
  辰: { pair: "丑", meaning: "主家中牆壁墓地頹廢，宜留意不動產、家宅相關支出。" },
  丑: { pair: "辰", meaning: "主家中牆壁墓地頹廢，宜留意不動產、家宅相關支出。" },
  戌: { pair: "未", meaning: "宜留意合約或約定被打破的可能。" },
  未: { pair: "戌", meaning: "宜留意合約或約定被打破的可能。" },
  亥: { pair: "寅", meaning: "宜留意計畫被打亂、進度延宕的可能。" },
  寅: { pair: "亥", meaning: "宜留意計畫被打亂、進度延宕的可能。" },
  申: { pair: "巳", meaning: "宜留意計畫被打亂、進度延宕的可能。" },
  巳: { pair: "申", meaning: "宜留意計畫被打亂、進度延宕的可能。" },
};

export interface InvestmentTimingSignal {
  palace: "資產宮" | "事業宮" | "品牌／專利";
  source: "大運" | "流年";
  relation: "六合" | "三合" | "拱合" | "三會" | "六沖" | "六害" | "六破" | "天干比對";
  // Full, self-contained plain-language sentence — written so it makes sense on its own,
  // without the reader needing to already know what 資產宮/六合/etc. mean (2026-07-14,
  // per owner feedback: show the calculated result directly, not a jargon-heavy how-to).
  detail: string;
}

export interface InvestmentTimingResult {
  signals: InvestmentTimingSignal[];
  wealthElement: string; // day master's 正財 element, used to pick an asset class below
  assetRecommendation: { element: string; description: string; examples: string };
}

export function calculateInvestmentTiming(
  chart: BaziChartResult,
  luckCycle: { stem: string; branch: string } | null,
  flowingYear: { stem: string; branch: string } | null
): InvestmentTimingResult {
  const signals: InvestmentTimingSignal[] = [];
  const assetBranch = chart.hour.branch; // 資產宮
  const careerBranch = chart.month.branch; // 事業宮
  const cycles = [
    ["大運", luckCycle] as const,
    ["流年", flowingYear] as const,
  ].filter((entry): entry is ["大運" | "流年", { stem: string; branch: string }] => entry[1] !== null);

  const sourceLabel = (source: "大運" | "流年") => (source === "大運" ? "這段大運" : "這一年（流年）");
  const palaceLabel: Record<"資產宮" | "事業宮", string> = { 資產宮: "資產／置產運", 事業宮: "事業運" };

  const chartBranches = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
  const checkPalace = (palace: "資產宮" | "事業宮", natalBranch: string, includeChong: boolean) => {
    for (const [source, cycle] of cycles) {
      const bh = banHeType(natalBranch, cycle.branch);
      const hui = SAN_HUI.find((g) => g.group.includes(natalBranch) && g.group.includes(cycle.branch) && natalBranch !== cycle.branch);
      const huiComplete = hui && [...hui.group].every((ch) => ch === natalBranch || ch === cycle.branch || chartBranches.includes(ch)) && !hui.blockedByMonth.includes(chart.month.branch);
      if (isLiuHe(natalBranch, cycle.branch)) {
        signals.push({
          palace, source, relation: "六合",
          detail: `您的「${palaceLabel[palace]}」與${sourceLabel(source)}的能量相合，彼此配合、容易得到助力，是比較適合${palace === "資產宮" ? "置產或投資" : "拓展事業、談合作"}的時機。`,
        });
      } else if (bh === "半合") {
        signals.push({
          palace, source, relation: "三合",
          detail: `您的「${palaceLabel[palace]}」與${sourceLabel(source)}的能量匯聚增強，是比較適合${palace === "資產宮" ? "置產或投資" : "拓展事業、談合作"}的時機。`,
        });
      } else if (huiComplete) {
        signals.push({
          palace, source, relation: "三會",
          detail: `您的「${palaceLabel[palace]}」與${sourceLabel(source)}的能量方位一致、力道最強，是相當有利於${palace === "資產宮" ? "置產或投資" : "拓展事業、談合作"}的時機。`,
        });
      } else if (bh === "拱合") {
        signals.push({
          palace, source, relation: "拱合",
          detail: `您的「${palaceLabel[palace]}」與${sourceLabel(source)}的能量有「拱合」（想合而未成的潛在助力，力量較弱），可以留意相關機會，但不宜過度倚重。`,
        });
      }
      if (includeChong && isChong(natalBranch, cycle.branch)) {
        signals.push({
          palace, source, relation: "六沖",
          detail: `${sourceLabel(source)}的能量正好衝動您的「${palaceLabel[palace]}」，容易感受到環境或內心的變動——這種被觸動的時刻，也可能是您重新思考真正想追求的方向（例如轉型、自創品牌、把生意系統化）的契機。`,
        });
      }
      if (LIU_HAI[natalBranch]?.pair === cycle.branch) {
        signals.push({
          palace, source, relation: "六害",
          detail: `${sourceLabel(source)}與您的「${palaceLabel[palace]}」形成六害關係：${LIU_HAI[natalBranch].meaning}`,
        });
      }
      if (LIU_PO[natalBranch]?.pair === cycle.branch) {
        signals.push({
          palace, source, relation: "六破",
          detail: `${sourceLabel(source)}與您的「${palaceLabel[palace]}」形成六破關係：${LIU_PO[natalBranch].meaning}`,
        });
      }
    }
  };
  checkPalace("資產宮", assetBranch, false);
  checkPalace("事業宮", careerBranch, true);

  const dayMaster = chart.day.stem;
  const shangGuanStem = STEMS.find((s) => tenGod(dayMaster, s) === "傷官");
  const zhengYinStem = STEMS.find((s) => tenGod(dayMaster, s) === "正印");
  for (const [source, cycle] of cycles) {
    if (cycle.stem === shangGuanStem) {
      signals.push({
        palace: "品牌／專利", source, relation: "天干比對",
        detail: `${sourceLabel(source)}帶有您命局中「創意表達」的能量，比較適合對外曝光、發展個人品牌或申請專利／版權。`,
      });
    } else if (cycle.stem === zhengYinStem) {
      signals.push({
        palace: "品牌／專利", source, relation: "天干比對",
        detail: `${sourceLabel(source)}帶有您命局中「知識與名譽」的能量，比較適合累積專業內容、建立口碑與長期品牌價值。`,
      });
    }
  }

  const zhengCaiStem = STEMS.find((s) => tenGod(dayMaster, s) === "正財")!;
  const wealthElement = STEM_ELEMENT[zhengCaiStem];
  return {
    signals,
    wealthElement,
    assetRecommendation: { element: wealthElement, ...ASSET_CLASS_BY_ELEMENT[wealthElement] },
  };
}

// ---------------------------------------------------------------------------
// 大財庫冲年 (owner 2026-12-23, course slide 「庚辛的大財庫」: 「如果有大財庫，可以在配合大運和流年冲年。小財庫有財
// 但不需要冲」). Only when the natal chart HAS its 大財庫 branch (MAJOR_VAULT_BY_DAY_STEM above): the 流年 whose 地支
// 沖s it open the vault (丑未沖, 辰戌沖), and a 大運 whose 地支 沖s it does the same in its last 5 years (大運 地支 =
// last 5 years, 讲义 p.252). A year where both happen is marked. 小財庫 (the other 辰戌丑未) is not listed: the
// slide says it needs no 沖.
const VAULT_CLASH: Record<string, string> = { 辰: "戌", 戌: "辰", 丑: "未", 未: "丑" };
const PILLAR_LABEL = ["年", "月", "日", "時"] as const;

export interface VaultClashResult {
  vaults: { branch: string; pillars: string[]; clashBranch: string }[];
  years: { year: number; age: number; ganzhi: string; vault: string; withLuck: boolean }[];
  luck: { ganzhi: string; startYear: number; fromYear: number; toYear: number; vault: string }[];
}

export function calculateVaultClash(
  chart: BaziChartResult,
  luck: { ganzhi: string; startYear: number }[],
  gzBirthYear: number,
  maxAge = 90,
): VaultClashResult {
  const branches = [chart.year.branch, chart.month.branch, chart.day.branch, chart.hour.branch];
  const vaults = MAJOR_VAULT_BY_DAY_STEM[chart.day.stem]
    .filter((v) => branches.includes(v))
    .map((v) => ({ branch: v, pillars: PILLAR_LABEL.filter((_, i) => branches[i] === v), clashBranch: VAULT_CLASH[v] }));
  const clashOf = new Map(vaults.map((v) => [v.clashBranch, v.branch]));
  const luckOut = luck
    .filter((l) => clashOf.has(l.ganzhi[1]))
    .map((l) => ({ ganzhi: l.ganzhi, startYear: l.startYear, fromYear: l.startYear + 5, toYear: l.startYear + 9, vault: clashOf.get(l.ganzhi[1])! }));
  const years: VaultClashResult["years"] = [];
  for (let age = 1; age <= maxAge; age++) {
    const year = gzBirthYear + age - 1;
    const idx = (((year - 4) % 60) + 60) % 60;
    const ganzhi = STEMS[idx % 10] + BRANCHES[idx % 12];
    const vault = clashOf.get(ganzhi[1]);
    if (!vault) continue;
    years.push({ year, age, ganzhi, vault, withLuck: luckOut.some((l) => l.vault === vault && year >= l.fromYear && year <= l.toYear) });
  }
  return { vaults, years, luck: luckOut };
}

import { clearSession, getToken } from "./auth";
import { LANG } from "./i18n";

async function authedFetch(
  path: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown
): Promise<unknown> {
  const res = await fetch(path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
      "X-Lang": LANG,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    clearSession();
    window.location.reload();
    throw new Error("登录已过期，请重新登录。");
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error((errBody as { error?: string }).error ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

export interface Citation {
  course: string;
  program: string | null;
  locator: string | null;
  content_kind: string;
}

export interface ChatResponse {
  answer: string | null;
  note?: string;
  citations: Citation[];
  thread_id: number;
  error?: string;
}

/** Today's date on the user's clock (YYYY-MM-DD), so 「今天」 is the user's day, not the worker's UTC day. */
export function localYmd(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function askChat(question: string, course?: string, threadId?: number, memberId?: number | null): Promise<ChatResponse> {
  return authedFetch("/api/chat", "POST", { question, course, thread_id: threadId, member_id: memberId ?? null, date: localYmd() }) as Promise<ChatResponse>;
}

// 问答 home for one person (owner 2026-12-23): worker lib/personContext.ts.
export interface ChatHome {
  today: {
    date: string;
    dayLabel: string;
    dayGood: boolean | null;
    dayWhy: string;
    useful: string[];
    bestDir: string;
    guaName: string;
    year: number;
    centerName: string;
    badStarDir: string;
  };
  suggestions: { q: string; why: string }[];
}

export async function getChatHome(memberId: number): Promise<ChatHome> {
  return authedFetch(`/api/chat/home?member_id=${memberId}&date=${localYmd()}`, "GET") as Promise<ChatHome>;
}

export interface ChatThreadSummary {
  id: number;
  title: string;
  bookmarked: boolean;
  updatedAt: string;
  memberId?: number | null;
}

export interface ChatThreadDetail {
  id: number;
  title: string;
  bookmarked: boolean;
  messages: { role: "user" | "assistant"; text: string; citations?: Citation[] }[];
}

export async function listChatThreads(): Promise<{ threads: ChatThreadSummary[] }> {
  return authedFetch("/api/chat/threads", "GET") as Promise<{ threads: ChatThreadSummary[] }>;
}

export async function getChatThread(id: number): Promise<ChatThreadDetail> {
  return authedFetch(`/api/chat/threads/${id}`, "GET") as Promise<ChatThreadDetail>;
}

export async function updateChatThread(id: number, patch: { title?: string; bookmarked?: boolean }): Promise<void> {
  await authedFetch(`/api/chat/threads/${id}`, "PATCH", patch);
}

export async function deleteChatThread(id: number): Promise<void> {
  await authedFetch(`/api/chat/threads/${id}`, "DELETE");
}

export interface Pillar {
  stem: string;
  branch: string;
  stemTenGod: string;
  hiddenStems: { stem: string; tenGod: string }[];
}

export interface BaziChart {
  lunarDateStr: string;
  zodiac: string;
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

export interface PersonalDirections {
  yearPillar: string;
  dayPillar: string;
  guiRen: string[];
  yiMa: string;
  taoHua: string;
  wenChang: string;
  gua: number;
  guaStarName: string;
  guaTrigram: string;
  directions: Record<string, string>;
}

export interface DirectionMeta {
  star: string;
  severity: string;
  isGood: boolean;
  explanation: string;
}

export interface NineStarMeta {
  isGood: boolean;
  element: string;
  meaning: string;
}

export interface AnnualFlyingStars {
  year: number;
  center: number;
  centerName: string;
  palaces: Record<string, { number: number; name: string }>;
}

export interface PersonalDirectionsResponse {
  baziChart: BaziChart;
  personalDirections: PersonalDirections;
  twentyFourMountains: Record<string, string[]>;
  directionMeta: Record<string, DirectionMeta>;
  nineStars: Record<string, NineStarMeta>;
  annualFlyingStars: AnnualFlyingStars;
}

export async function getPersonalDirections(
  birthDatetime: string,
  isMale: boolean
): Promise<PersonalDirectionsResponse> {
  return authedFetch("/api/tools/personal-directions", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
  }) as Promise<PersonalDirectionsResponse>;
}

export interface LuckCyclePillar {
  ageStart: number;
  ageEnd: number;
  ganzhi: string;
  tenGod: string;
  /** Added 2026-12-05 (absent on older workers). */
  hiddenStems?: { stem: string; tenGod: string }[];
  startYear?: number;
  analysis?: LuckAnalysis;
}

/** One half of a 大運 (天干 = first 5 years, 地支 = last 5 — 讲义 p.252), after 合化 (p.71). */
export interface LuckHalf {
  char: string;
  plainElement: string;
  element: string;
  tenGod: string;
  originalTenGod: string;
  hua: string | null;
  favourable: boolean;
}
export interface LuckAnalysis {
  stem: LuckHalf;
  branch: LuckHalf;
  relations: string[];
  liuQin: string[];
  groups: string[];
  shakes: boolean;
}

export interface LuckCycles {
  forward: boolean;
  startAge: number;
  pillars: LuckCyclePillar[];
}

export interface TaiSuiYear {
  year: number;
  yearBranch: string;
  labels: string[];
  // 讲义 p.305 hits, structured (labels is the same thing as text).
  hits?: { level: string; natalPillar: "年" | "月" | "日" | "時"; natalGanzhi: string; kind: "伏吟" | "反吟" }[];
  // Temple / 生肖 comparison: 值/沖/刑/害/破 of the 流年支 against the natal 年支.
  temple?: string[];
  stem: string;
  stemTenGod: string;
  hiddenStems: { stem: string; tenGod: string }[];
  /** Per-year 四柱關係／六親／神煞／健康關／血光 (worker yearAnalysis.ts). Absent on older workers. */
  analysis?: YearAnalysis;
}

export interface YearAnalysis {
  relations: string[];
  groups: string[];
  liuQin: string[];
  shensha: string[];
  health: { name: string; detail: string }[];
  bloodLight: string[];
}

export interface LuckCyclesResponse {
  luckCycles: LuckCycles;
  personYearBranch: string;
  taiSuiByYear: TaiSuiYear[];
  /** 干支 year of birth (立春): 虛歲 = year − gzBirthYear + 1. */
  gzBirthYear: number;
}

export async function getLuckCycles(
  birthDatetime: string,
  isMale: boolean,
  checkYears?: number[],
  birthOrder?: number
): Promise<LuckCyclesResponse> {
  return authedFetch("/api/tools/luck-cycles", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder && birthOrder > 1 ? birthOrder : undefined,
    check_years: checkYears,
  }) as Promise<LuckCyclesResponse>;
}

export interface HexagramInfo {
  upper: string;
  lower: string;
  name: string;
  meaning: string;
  bodyRole: "upper" | "lower";
  relation: string;
  grade: string;
}

export interface CastResult {
  movingLine: number;
  original: HexagramInfo;
  mutual: HexagramInfo;
  changed: HexagramInfo;
}

export interface HexagramCastResponse {
  cast: CastResult;
  narrative: string;
  narrativeCitations: Citation[];
}

export async function castHexagramNow(): Promise<HexagramCastResponse> {
  return authedFetch("/api/tools/liuyao-casting", "POST", { method: "now" }) as Promise<HexagramCastResponse>;
}

export async function castHexagramFromNumbers(n1: number, n2: number, n3?: number): Promise<HexagramCastResponse> {
  return authedFetch("/api/tools/liuyao-casting", "POST", { method: "numbers", n1, n2, n3 }) as Promise<HexagramCastResponse>;
}

export async function castHexagramFromPhone(phone: string): Promise<HexagramCastResponse> {
  return authedFetch("/api/tools/liuyao-casting", "POST", { method: "phone", phone }) as Promise<HexagramCastResponse>;
}

export async function castHexagramManual(
  upper: string,
  lower: string,
  movingLine: number
): Promise<HexagramCastResponse> {
  return authedFetch("/api/tools/liuyao-casting", "POST", {
    method: "manual",
    upper,
    lower,
    moving_line: movingLine,
  }) as Promise<HexagramCastResponse>;
}

export interface FamilyMember {
  id: number;
  name: string;
  birthDatetime: string;
  isMale: boolean;
  /** 胎次 1-4 (1 = single / first-born). n > 1 moves the 日柱 forward n − 1 干支 (worker). */
  birthOrder?: number;
  /** 「这是我」: the default person in 问答 (owner 2026-12-23). */
  isSelf?: boolean;
}

/** Members plus the account's 家庭成员 cap (null = no cap, admins). Owner 2026-12-28. */
export async function listMembersWithLimit(): Promise<{ members: FamilyMember[]; limit: number | null }> {
  const res = (await authedFetch("/api/members", "GET")) as { members: FamilyMember[]; limit?: number | null };
  return { members: res.members, limit: res.limit ?? null };
}

export async function listMembers(): Promise<FamilyMember[]> {
  const res = (await authedFetch("/api/members", "GET")) as { members: FamilyMember[] };
  return res.members;
}

export async function createMember(name: string, birthDatetime: string, isMale: boolean, birthOrder = 1): Promise<FamilyMember> {
  return authedFetch("/api/members", "POST", {
    name,
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder,
  }) as Promise<FamilyMember>;
}

export async function updateMember(
  id: number,
  name: string,
  birthDatetime: string,
  isMale: boolean,
  birthOrder = 1
): Promise<FamilyMember> {
  return authedFetch(`/api/members/${id}`, "PATCH", {
    name,
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder,
  }) as Promise<FamilyMember>;
}

export async function deleteMember(id: number): Promise<void> {
  await authedFetch(`/api/members/${id}`, "DELETE");
}

export async function setSelfMember(id: number, self: boolean): Promise<void> {
  await authedFetch(`/api/members/${id}/self`, "PUT", { self });
}

export async function reorderMembers(ids: number[]): Promise<void> {
  await authedFetch("/api/members/reorder", "PUT", { ids });
}

export interface MonthlyPillar {
  monthLabel: string;
  ganzhi: string;
  tenGod: string;
  hiddenStems: { stem: string; tenGod: string }[];
}

export interface PillarCombination {
  pillarLabel: string;
  type: string;
  natal: string;
  flowing: string;
  resultElement: string | null;
}

export interface YearlyFortuneResponse {
  baziChart: BaziChart;
  targetYear: number;
  yearGanzhi: string;
  yearTenGod: string;
  monthlyPillars: MonthlyPillar[];
  currentLuckCycle: LuckCyclePillar | null;
  taiSuiLabels: string[];
  combinations: PillarCombination[];
  narrative: string;
  narrativeCitations: Citation[];
}

export async function getYearlyFortune(
  birthDatetime: string,
  isMale: boolean,
  year?: number,
  birthOrder?: number
): Promise<YearlyFortuneResponse> {
  return authedFetch("/api/tools/yearly-fortune", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder && birthOrder > 1 ? birthOrder : undefined,
    year,
    // 八字全解 doesn't show the AI narrative; without this flag the page waited for it (owner 2026-12-29).
    no_narrative: true,
  }) as Promise<YearlyFortuneResponse>;
}

// 財富八字 — from 2022 21天創造財富的八字課程. See worker/src/lib/wealthBazi.ts for
// per-framework sourcing notes and what was deliberately left out (scoring-engine-dependent
// frameworks whose base weight table isn't in the source material).
export interface WealthVaultResult {
  /** 本命財位 / 祿位 (teacher's 2022 report rule, owner 2026-12-30). */
  caiWei: { element: string; mountains: { mountain: string; compass: string }[] };
  luWei: { mountain: string; compass: string };
  presentVaultBranches: { branch: string; element: string; compass: string }[];
  majorVaultBranches: string[];
  remedies: { branch: string; element: string; compass: string; object: string }[];
  warnings: string[];
  fallbackStems: { zhengCai: string; jieCai: string };
  compassHowTo: string[];
}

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

export interface WealthDnaResult {
  metaphor: string;
  wealthElement: string;
  label: string;
}

export interface FearPursuitResult {
  monthMainQiGod: string;
  hourMainQiGod: string;
  entries: { god: string; fear: string; pursuit: string }[];
  note: string;
}

export interface BenefactorResourceEntry {
  pillar: string;
  scenario: "A" | "B" | "C";
  resultGod: string;
  benefactorType: string;
  starLabel: string;
  description: string;
}

export interface NobleFallbackEntry {
  pillar: string;
  type: "天乙貴人" | "太極貴人";
  branch: string;
}

export interface FlowingYearActionResult {
  stemGod: string;
  branchMainQiGod: string;
  stem: { negative: string; action: string };
  branch: { negative: string; action: string };
}

export interface InvestmentTimingSignal {
  palace: "資產宮" | "事業宮" | "品牌／專利";
  source: "大運" | "流年";
  relation: "六合" | "三合" | "三會" | "六沖" | "六害" | "六破" | "天干比對";
  detail: string;
}

export interface InvestmentTimingResult {
  signals: InvestmentTimingSignal[];
  wealthElement: string;
  assetRecommendation: { element: string; description: string; examples: string };
}

export interface WealthAnalysisResponse {
  chart: BaziChart;
  targetYear: number;
  yearGanzhi: string;
  wealthVault: WealthVaultResult;
  careerPalace: CareerPalaceResult;
  wealthDna: WealthDnaResult;
  fearPursuit: FearPursuitResult;
  benefactorResources: BenefactorResourceEntry[];
  nobleFallback: NobleFallbackEntry[];
  flowingYearAction: FlowingYearActionResult;
  investmentTiming: InvestmentTimingResult;
}

export async function getWealthAnalysis(
  birthDatetime: string,
  isMale: boolean,
  year?: number,
  birthOrder?: number
): Promise<WealthAnalysisResponse> {
  return authedFetch("/api/tools/wealth-analysis", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder && birthOrder > 1 ? birthOrder : undefined,
    year,
  }) as Promise<WealthAnalysisResponse>;
}

// 八字全解 — from 2022 超越命運終極班 + the teacher's own reference site. See
// worker/src/lib/baziComprehensive.ts for sourcing notes. Built incrementally.
export interface StrengthPosition {
  position: "年干" | "月干" | "時干" | "年支" | "月支" | "日支" | "時支";
  god: string;
  counted: boolean;
}

export interface DayMasterStrengthResult {
  /** 日主分數 (比劫+印 五行 score incl. 日干, out of 8); >4 身強. */
  score: number;
  /** Old 讲义 八分法 count (0-7), reference only. */
  positionScore?: number;
  category: "身強" | "身弱";
  tiebreakUsed: boolean;
  breakdown: StrengthPosition[];
  usefulGodsByStem: string[];
  usefulGodsByBranch: string[];
  usefulElementsByStem?: string[];
  usefulElementsByBranch?: string[];
  tiyao?: { dayStem: string; monthBranch: string; stems: string[]; note: string } | null;
  heHua?: { level: "天干" | "地支"; positions: string[]; chars: string; kind: string; element: string; reason: string }[];
  yinChangedByHeHua?: { stem: boolean; branch: boolean };
  /** 變格 (讲义 pp.88-94); when set, its 用神 replace the 八分法 ones. */
  specialPattern?: SpecialPattern | null;
  /** 財富能量 / 貴家康能量 (teacher's report fields): 身強 side → 財星/食傷, 身弱 side (incl. 從強) → 比劫/印星. */
  energies?: { wealth: { element: string; family: string }; guiJiaKang: { element: string; family: string } };
}

export interface SpecialPattern {
  family: "專旺格" | "從弱格";
  name: string;
  short: string;
  usefulElements: string[];
  usefulGods: string[];
  avoidElements: string[];
  reasons: string[];
}

export interface RelationshipTimingSignal {
  condition: 1 | 2 | 3 | 4 | 5 | 6;
  detail: string;
}

export interface ShenshaHit {
  name: string;
  pillars: string[];
  meaning: string;
}

export interface HealthRiskResult {
  riskFlags: string[];
  healthyFlags: string[];
  pillarBodyRegions: { pillar: "年" | "月" | "日" | "時"; region: string }[];
  stemOrgans: { position: string; stem: string; organ: string }[];
  branchOrgans: { position: string; branch: string; organ: string }[];
  fiveElementAdvice: { element: string; organs: string; emotion: string; taste: string; foods: string; color: string; ailments: string };
  injuryHits: { condition: string; area: string }[];
}

export interface CompatibilityResult {
  relation: "合" | "衝" | "害" | "同" | "無";
  detail: string;
}

export interface VoidActivation {
  source: "大運" | "流年";
  branch: string;
}

export interface VoidActivationResult {
  voidBranches: [string, string];
  activations: VoidActivation[];
}

export interface FuYinFanYinHit {
  type: "伏吟" | "反吟";
  pillars: string;
  detail: string;
}

export interface ChildStarPosition {
  position: "年干" | "月干" | "時干" | "年支" | "月支" | "日支" | "時支";
  stem?: string;
  branch?: string;
  god: string;
  isChildStar: boolean;
}

export interface ChildbirthTimingSignal {
  condition: string;
  detail: string;
}

export interface ChildrenPalaceResult {
  childStarPositions: ChildStarPosition[];
  presenceFlags: string[];
  childStarNature: { position: string; god: string; nature: "喜神" | "忌神" }[];
  hourPillarNature: "喜神" | "忌神";
  hourPillarDetail: string;
  palaceClashes: string[];
  quadrant: "星好宮好" | "星好宮差" | "星差宮好" | "星差宮差";
  quadrantDetail: string;
  luckCycleFavorable: boolean | null;
  luckCycleDetail: string | null;
  timingSignals: ChildbirthTimingSignal[];
  miscarriageRiskFlags: { condition: string; detail: string }[];
}

export interface DayPillarProfile {
  ganzhi: string;
  positiveImagery: string;
  negativeImagery: string;
  classicalText: string;
  specialTitle: string;
  personality: string;
  positiveTraits: string[];
  negativeTraits: string[];
  loveOutlook: string;
  careerOutlook: string;
  financeOutlook: string;
  healthOutlook: string;
  celebrities: string[];
  voidBranches: [string, string];
}

export interface DangerPatternHit {
  name: string;
  detail: string;
}

export type AdjacentRelationType =
  | "天干合" | "天干遙合" | "地支六合" | "地支遙合" | "地支三合(半合)" | "地支拱合" | "地支六沖" | "地支六害" | "地支六破"
  | "地支三刑" | "地支自刑" | "地支子卯刑" | "地支暗合";

export type PillarPair = "時日" | "日月" | "月年" | "時月" | "日年" | "時年";

export interface AdjacentRelation {
  pillars: PillarPair;
  type: AdjacentRelationType;
  detail: string;
  /** 1 = neighbouring pillars, 2 = 隔一柱, 3 = 時↔年 (weakest). */
  distance?: 1 | 2 | 3;
}

/** Whole-chart groups: all three branches present anywhere. hua = it also 合化 (changes elements). */
export interface GroupRelation {
  type: "三合局" | "三會局" | "三刑全";
  positions: string[];
  chars: string;
  element?: string;
  detail: string;
  hua?: boolean;
}

export interface LifeCurveSegment {
  ageStart: number;
  ageEnd: number;
  yearStart: number;
  yearEnd: number;
  ganzhi: string;
  isPreLuck: boolean;
  stage: string;
}

/** One age in the 六十甲子 lifetime grid (worker lib/lifeGrid.ts). */
export interface LifeGridYear {
  age: number;
  year: number;
  ganzhi: string;
  luckGanzhi: string | null;
  stemUseful: boolean;
  branchUseful: boolean;
  mark: "thin" | "thick" | "cross" | null;
  score: number;
  items: string[];
}

export interface BaziComprehensiveResponse {
  chart: BaziChart;
  targetYear: number;
  yearGanzhi: string;
  gzBirthYear: number;
  lifeGrid: LifeGridYear[];
  guiRen: string[];
  yiMa: string;
  taoHua: string;
  wenChang: string;
  guaStarName: string;
  guaTrigram: string;
  yearVoidBranches: [string, string];
  adjacentPillarRelations: AdjacentRelation[];
  /** Non-adjacent pillar pairs (weaker). Absent on older worker versions. */
  otherPillarRelations?: AdjacentRelation[];
  groupRelations?: GroupRelation[];
  dayMasterStrength: DayMasterStrengthResult;
  relationshipTiming: RelationshipTimingSignal[];
  shensha: ShenshaHit[];
  /** 十二長生: 日干's stage on each pillar's 地支. */
  lifeStages: Record<"年" | "月" | "日" | "時", string>;
  /** 日干's 十二長生 stage per 大運 (first entry = 月柱 before 起運, when 起運 age ≥ 1). */
  lifeCurve: LifeCurveSegment[];
  health: HealthRiskResult;
  voidActivation: VoidActivationResult;
  fuYinFanYin: FuYinFanYinHit[];
  pattern: { name: string; resultGod: string; method: string };
  successFailure: { god: string; successTraits: string[]; failureTraits: string[]; successLooksLike: string; failureLooksLike: string };
  childrenPalace: ChildrenPalaceResult;
  dayPillarProfile: DayPillarProfile | null;
  dangerPatterns: DangerPatternHit[];
  /** 命宮／胎元／胎息 (干支). Absent on older workers. */
  natalExtras?: { mingGong: string; taiYuan: string; taiXi: string };
  /** 五行分配 — stems 1, 藏干 weighted, 合化 counted as the 化神; sorted high → low. */
  wuxingDistribution?: { element: string; score: number; percent: number }[];
  /** 五行人格 (owner's spreadsheet, 2026-12-23): five types, each two 十神; total 8. Older worker: absent. */
  personalityTypes?: { type: string; score: number; gods: { god: string; score: number }[] }[];
  /** 大財庫冲年 (course slide): years / 大運 whose 地支 沖s the natal 大財庫. Empty vaults = no 大財庫 in the chart. */
  vaultClash?: {
    vaults: { branch: string; pillars: string[]; clashBranch: string }[];
    years: { year: number; age: number; ganzhi: string; vault: string; withLuck: boolean }[];
    luck: { ganzhi: string; startYear: number; fromYear: number; toYear: number; vault: string }[];
  };
}

// 八字报告 (owner 2026-12-29): 八字全解 「生成报告」 → report.html in a new tab (request passed via localStorage).
export const REPORT_REQ_KEY = "zgc_report_req";
export interface BaziReportRequest { birth_datetime: string; is_male: boolean; year: number; birth_order?: number }
export async function getBaziReport(req: BaziReportRequest): Promise<unknown> {
  return authedFetch("/api/tools/bazi-report", "POST", req);
}
export async function getBaziReportAi(part: "personality" | "summary", facts: string): Promise<{ sections: [string, string][] | null; error?: string }> {
  return authedFetch("/api/tools/bazi-report-ai", "POST", { part, facts }) as Promise<{ sections: [string, string][] | null; error?: string }>;
}

export async function getBaziComprehensive(
  birthDatetime: string,
  isMale: boolean,
  year?: number,
  birthOrder?: number
): Promise<BaziComprehensiveResponse> {
  return authedFetch("/api/tools/bazi-comprehensive", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder && birthOrder > 1 ? birthOrder : undefined,
    year,
  }) as Promise<BaziComprehensiveResponse>;
}

/** 日柱直斷 in English: AI translation cached in D1 by the worker (owner 2026-12-28). */
export async function getDayPillarEnglish(ganzhi: string): Promise<{ profile: Partial<DayPillarProfile> }> {
  return authedFetch("/api/tools/day-pillar-en", "POST", { ganzhi }) as Promise<{ profile: Partial<DayPillarProfile> }>;
}

/** zh → en for the prose in the 八字全解 + 財富 results (worker recomputes them; AI translation cached in D1). */
export async function getBaziProseEnglish(birthDatetime: string, isMale: boolean, year?: number, birthOrder?: number): Promise<{ map: Record<string, string>; total: number; translated: number }> {
  return authedFetch("/api/tools/bazi-prose-en", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder && birthOrder > 1 ? birthOrder : undefined,
    year,
  }) as Promise<{ map: Record<string, string>; total: number; translated: number }>;
}

export type BaziExplainTopic = "yongshen" | "wealth" | "groups" | "year" | "luck" | "personality" | "section1" | "section2" | "section3";

/** 「AI 詳解」: friendly explanation of results the worker already calculated (it never changes them). */
export async function getBaziExplain(birthDatetime: string, isMale: boolean, topic: BaziExplainTopic, year?: number, data?: unknown, luckGanzhi?: string, birthOrder?: number): Promise<{ topic: string; text: string }> {
  return authedFetch("/api/tools/bazi-explain", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    topic,
    year,
    data,
    luck_ganzhi: luckGanzhi,
    birth_order: birthOrder && birthOrder > 1 ? birthOrder : undefined,
  }) as Promise<{ topic: string; text: string }>;
}

export interface CompatibilityResponse {
  chartA: BaziChart;
  chartB: BaziChart;
  compatibility: CompatibilityResult;
}

export async function getCompatibility(
  birthDatetimeA: string,
  birthDatetimeB: string
): Promise<CompatibilityResponse> {
  return authedFetch("/api/tools/compatibility", "POST", {
    birth_datetime_a: birthDatetimeA,
    birth_datetime_b: birthDatetimeB,
  }) as Promise<CompatibilityResponse>;
}

// 风水鉴定 — see worker/src/lib/fengshuiTools.ts for sourcing notes.
export interface ZhengLingShen {
  period: number;
  zhengShen: number;
  lingShen: number;
}

export interface ThreeEraQi {
  year: number;
  lastDigit: number;
  era: "失運氣" | "當運氣" | "無法判定";
  adviceIfWater: string;
}

export interface FengshuiTip {
  chapter: string;
  title: string;
  description: string;
}

export interface FengshuiToolsResponse {
  zhengLingShen: ZhengLingShen | null;
  threeEraQi: ThreeEraQi;
  tips: FengshuiTip[];
}

export async function getFengshuiTools(period?: number, year?: number): Promise<FengshuiToolsResponse> {
  return authedFetch("/api/tools/fengshui", "POST", { period, year }) as Promise<FengshuiToolsResponse>;
}

// 奇門排盤 — see worker/src/lib/qimenTools.ts for sourcing notes and what's deliberately
// not built yet (full chart construction).
export interface QimenYiMaResult {
  dayBranch: string;
  yiMaBranch: string;
  direction: string;
}

export interface QimenHostGuestResult {
  hourStem: string;
  hourBranch: string;
  isYangShi: boolean;
  favors: "客" | "主";
}

export interface QimenFrameworkStep {
  step: string;
  label: string;
  description: string;
  citation: string;
}

export interface QimenSpiritProfile {
  name: string;
  isGood: boolean;
  meaning: string;
}

export interface QimenStrategyVignette {
  name: string;
  gloss: string;
}

export interface QimenPalace {
  n: number; name: string; dir: string; branches: string;
  earth: string; heaven: string; heaven2?: string; star: string; door: string; god: string; marks: string[]; geju: string[];
}
export type QimenMode = "hour" | "day" | "month" | "year";
export interface QimenFinding { tone: "good" | "bad" | "info"; zh: string; en: string; src: string }
export interface QimenRole { key: string; zh: string; en: string; palace: number; symbol: string }
export interface QimenLink { from: string; to: string; rel: "比合" | "生" | "泄" | "克" | "被克" }
export interface QimenReading {
  topic: string; roles: QimenRole[]; links: QimenLink[];
  verdict: { score: number; zh: string; en: string };
  steps: { key: string; zh: string; en: string; introZh: string; introEn: string; findings: QimenFinding[] }[];
  times?: { datetime: string; score: number; zh: string; en: string }[];
}
export interface QimenSymbol { tone: "吉" | "凶" | "平"; zh: string; en: string; src: string }
export interface QimenChart {
  mode: QimenMode;
  geju: string[];
  /** 命盤 only: the 日干 palace 「命」 and the ten-year age band per palace */
  ming?: { palace: number; ages: Record<number, string> };
  pillars: { year: string; month: string; day: string; hour: string };
  dunGan: { year?: string; month?: string; day?: string; hour?: string };
  ju: { yinYang: "陽遁" | "陰遁"; ju: number; jieqi: string; yuan: string; futou: string; runJie: boolean };
  xunShou: string; fuShouGan: string; zhiFuStar: string; zhiShiDoor: string;
  zhiFuPalace: number; zhiShiPalace: number;
  kongWang: string; maXing: string; maPalace: number;
  palaces: QimenPalace[];
  fuYin: { star: boolean; door: boolean; stem: boolean };
  fanYin: { star: boolean; door: boolean };
}
export interface QimenNatal { yearGz: string; stem: string; hidden: boolean; palace: number }
export interface QimenToolsResponse {
  datetime: string;
  /** the asker's 年命 palace, when a birth date was sent */
  natal?: QimenNatal | null;
  dayPillar: string;
  chart: QimenChart;
  yiMa: QimenYiMaResult;
  hostGuest: QimenHostGuestResult;
  sixSteps: QimenFrameworkStep[];
  eightSpirits: QimenSpiritProfile[];
  nineStars: Record<string, { isGood: boolean; meaning: string }>;
  vignettes: QimenStrategyVignette[];
  reading: QimenReading | null;
  topics: Record<string, { zh: string; en: string }>;
  symbols: Record<string, QimenSymbol>;
}

export interface QimenQuery { datetime?: string; mode?: QimenMode; topic?: string; birth_datetime?: string; /** 命盤: 空亡/驛馬 by the day, 命 palace, age bands */ ming?: boolean }
export async function getQimenTools(q: QimenQuery = {}): Promise<QimenToolsResponse> {
  return authedFetch("/api/tools/qimen", "POST", q) as Promise<QimenToolsResponse>;
}
/** 奇門 AI 問答 about one chart (owner 2027-01-01). The worker recomputes the chart; the model only explains it. */
export async function qimenChat(q: QimenQuery, messages: { role: "user" | "assistant"; content: string }[]): Promise<{ text: string }> {
  return authedFetch("/api/tools/qimen-chat", "POST", { ...q, messages }) as Promise<{ text: string }>;
}

// 每日通勝 (2026-12-09) — see worker/src/lib/dailyCalendar.ts.
export interface CalendarDay {
  date: string;
  weekday: number;
  lunar: string;
  jieQi: string;
  yearGz: string;
  monthGz: string;
  dayGz: string;
  jianChu: string;
  xiu: string;
  shiShen: string;
  type: { negative: "天克地冲" | "冲" | "三杀" | "三刑" | null; tags: ("旺财" | "人缘" | "贵人" | "健康")[]; label: string };
  suitable: string[];
  unsuitable: string[];
  directions: { xi: string; cai: string; gui: string };
  /** Our own day-colour elements (本站推算, not the teacher's) */
  colours: { best: string; second: string; third: string };
  /** 通書 值神, 黃道 day, and 黃道 hours minus the hour clashing the 年支 (general almanac, not the teacher's) */
  tianShen: string;
  huangDao: boolean;
  goodHours: { zhi: string; range: string; tianShen: string }[];
}
export interface DailyCalendarResponse {
  yearPillar: string;
  dayMaster: string;
  /** 用神 elements (same as 八字全解), 天干 set first */
  usefulElements: string[];
  /** The person's four 八宅 吉方 (北, 東南 …), for the ★ on 喜神/财神/贵神. */
  goodDirections?: string[];
  days: CalendarDay[];
}
// 通勝擇日 (2026-12-17) — see worker/src/lib/dateSelection.ts.
export type SelectionPurpose = "安床" | "移徙" | "开市" | "挂匾";
export interface BenMingRow {
  yearPillar: string;
  good: { kind: string; branches?: string[]; stems?: string[] }[];
  bad: { kind: string; branches?: string[]; group?: string }[];
}
export interface SelectionDay {
  date: string;
  /** book = 通勝吉日課 for the 坐; sanhe = 坐 on the year's 三煞 side → 三合太歲 days; general = that year's book not loaded */
  source: "book" | "sanhe" | "general";
  grade?: string;
  bookNote?: string;
  bookHours?: string;
  /** the day's general 通書 宜 / 忌 (step ③) */
  yi: string[];
  ji: string[];
  weekday: number;
  lunar: string;
  jieQi: string;
  yearGz: string;
  monthGz: string;
  dayGz: string;
  jianChu: string;
  huangDao: boolean;
  yiMatched: string[];
  people: { good: string[]; bad: string[]; fixes: { kind: string; by: "贵人" | "禄" | "合"; hour?: boolean }[] }[];
  allGood: boolean;
  goodHours: { zhi: string; range: string }[];
  /** no passing hour is 黃道: goodHours lists the passing 黑道 hours */
  hoursNotHuangDao: boolean;
}
export interface DateSelectionResponse {
  rows: BenMingRow[];
  found: SelectionDay[];
  rejected: { date: string; source: "book" | "sanhe" | "general"; reasons: string[] }[];
  zuo: string | null;
  /** 新婚安床: the bride's 埋兒時 that was removed */
  buryHour: string | null;
  bookYears: number[];
  bookEmptyMonths: { year: number; month: string; note: string }[];
  shaYears: string[];
}
export async function getDateSelection(birthDatetimes: string[], purpose: SelectionPurpose, months: number, zuo?: string, bride?: number, from?: string): Promise<DateSelectionResponse> {
  return authedFetch("/api/tools/date-selection", "POST", {
    people: birthDatetimes.map((b) => ({ birth_datetime: b })),
    purpose,
    months,
    from,
    zuo,
    bride,
  }) as Promise<DateSelectionResponse>;
}

export async function getDailyCalendar(
  birthDatetime: string,
  isMale: boolean,
  birthOrder: number,
  year: number,
  month?: number
): Promise<DailyCalendarResponse> {
  return authedFetch("/api/tools/daily-calendar", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    birth_order: birthOrder > 1 ? birthOrder : undefined,
    year,
    month,
  }) as Promise<DailyCalendarResponse>;
}

// 流年總覽 (2026-12-26) — see worker/src/lib/yearOverview.ts.
export interface PalaceDir {
  palace: string;
  dir: string;
}
export interface YearOverviewResponse {
  year: number;
  yearGz: string;
  animal: string;
  naYin: string;
  liChun: string;
  liChunChart: { year: string; month: string; day: string; hour: string };
  flyingStars: AnnualFlyingStars;
  goodStars: { number: number; palace: string; dir: string }[];
  taiSui: { branch: string; dir: string };
  suiPo: { branch: string; dir: string };
  sanSha: { dir: string; jie: string; zai: string; sui: string };
  wuJiDuTian: { wu: string; jia: string; ji: string; dir: string };
  wuHuang: PalaceDir;
  erHei: PalaceDir;
  liShi: PalaceDir;
  canShi: PalaceDir;
  boShi: PalaceDir;
  zouShu: PalaceDir;
  daLi: string;
  buLi: string;
  yunQi: { element: string; excess: boolean; ji: string; strong: string; siTian: string; zaiQuan: string };
  zhongTaiSui: { ganzhi: string; years: number[] }[];
  dates: { name: string; date: string; lunar: string; ganzhi: string }[];
  almanac: string[];
  diMuJing: { poem: string[]; bu: string[] } | null;
  taiSuiName: string | null;
  suiDe: { de: string; deDir: string; he: string; heDir: string };
  chunNiu: {
    liChunDay: string;
    niu: { size: string; head: string; body: string; belly: string; hornEarTail: string; shin: string; hoof: string; tail: string; mouth: string; rope: string; board: string };
    mangShen: { size: string; age: string; clothes: string; hair: string; anEr: string | null; shoes: string; place: string; whip: string };
  };
}
export interface PersonYear {
  name: string;
  year: number;
  yearGz: string;
  yearGod: string;
  stemEl: string;
  branchEl: string;
  stemUseful: boolean;
  branchUseful: boolean;
  useful: string[];
  colours: string[];
  hits: { level: string; pillar: string; area: string; kind: string }[];
  guaName: string;
  goodDirs: { label: string; dir: string; star: number; active: boolean }[];
  badDirs: { label: string; dir: string; star: number; active: boolean }[];
  /** 八宅 應期: the 八宅 stars this 流年 引動 (stem 五行, branch 五行 by 三合). */
  yingQi: { stemEl: string; branchEl: string; labels: string[] };
  /** 奇門 命盤 vs 流年盤: the 命 palace (日干 on the 命盤) read on this year's 年盤 */
  qimen: {
    palace: number; name: string; dir: string; yearJu: string;
    natal: QimenCell; year: QimenCell;
    meanings: Record<"star" | "door" | "god", { tone: string; zh: string; en: string } | null>;
    age: number; agePalace: (QimenCell & { n: number; name: string; band: string }) | null;
  };
}
export interface QimenCell { heaven: string; earth: string; star: string; door: string; god: string; marks: string[] }
export async function getYearPerson(year: number, memberId: number): Promise<PersonYear> {
  return authedFetch("/api/tools/year-person", "POST", { year, member_id: memberId }) as Promise<PersonYear>;
}
export interface YearReading {
  text: string;
  citations: { course: string; program: string | null; locator: string | null }[];
}
export async function getYearReading(year: number, part: "world" | "folk" | "personal", memberId?: number): Promise<YearReading> {
  return authedFetch("/api/tools/year-reading", "POST", { year, part, member_id: memberId }) as Promise<YearReading>;
}
export async function getYearOverview(year?: number): Promise<YearOverviewResponse> {
  return authedFetch("/api/tools/year-overview", "POST", year ? { year } : {}) as Promise<YearOverviewResponse>;
}

// 個人吉方 流年飛星 for a chosen year (今年 / 明年 picker, owner 2026-12-26).
export async function getAnnualFlyingStars(year: number): Promise<AnnualFlyingStars> {
  return authedFetch("/api/tools/annual-flying-stars", "POST", { year }) as Promise<AnnualFlyingStars>;
}

// 风水第1期 「我的房子」 (owner 2027-01-01) — worker routes/houses.ts, lib/houseReading.ts.
/** a door or window the member placed on the plan (owner 2027-01-01, for 三元納氣); x/y in % of the square stage */
export interface HouseOpening { k: "door" | "window"; out: boolean; x: number; y: number; id?: string }
/** room labels and 立極 points (owner 2027-01-01): a room type at a spot; a seat (bed, desk…) with the doors/windows of its room */
export type RoomType = "living" | "master" | "bedroom" | "kids" | "kitchen" | "toilet" | "study" | "altar" | "dining" | "store" | "foyer";
export interface HouseRoom { t: RoomType; x: number; y: number }
export type SeatType = "bed" | "desk" | "sofa" | "stove" | "altar";
export interface HouseSeat { t: SeatType; x: number; y: number; ops: string[]; /** facing on the plan, screen degrees (0 = up, clockwise), for 龍過堂 / 虎過堂 */ f?: number }
export interface HouseOverlay { x: number; y: number; w: number; h: number; side: 0 | 1 | 2 | 3; /** 4 house corners TL TR BR BL in % (newer) */ pts?: number[][]; openings?: HouseOpening[]; rooms?: HouseRoom[]; seats?: HouseSeat[];
  /** 屋外 answers for the 布局总览 (house-level, kept on the first floor's overlay): lm = palace the outside water/road comes from, wg = road/water on the 巨門 line */
  env?: HouseEnv }
export interface HouseEnv { lm?: number | "none" | "unk"; wg?: "in" | "out" | "none" | "unk";
  /** 居家外局 (worker lib/exterior.ts): the 四獸 options ticked per side, checklist item keys, 缺角 palaces (on an extra floor's own overlay only `que` is used: that floor's 缺角; absent = same as the first floor) */
  beasts?: Partial<Record<ExtSide, string[]>>; ext?: string[]; que?: number[] }
// 居家外局 catalogue (owner 2027-01-01; worker lib/exterior.ts serves it, own words with page refs)
export type ExtSide = "back" | "left" | "right" | "front";
export type ExtTone = "good" | "warn" | "bad" | "info";
export interface ExtBeastOpt { key: string; zh: string; en: string; tone: ExtTone; x?: string; effZh: string; effEn: string; fixZh?: string; fixEn?: string; ref: string }
export interface ExtBeastSide { side: ExtSide; zh: string; en: string; whoZh: string; whoEn: string; likeZh: string; likeEn: string; opts: ExtBeastOpt[] }
export interface ExtCombo { key: string; zh: string; en: string; tone: ExtTone; need: Partial<Record<ExtSide, string[]>>; effZh: string; effEn: string; fixZh?: string; fixEn?: string; ref: string }
export interface ExtItem { key: string; zh: string; en: string; tone: ExtTone; effZh: string; effEn: string; fixZh?: string; fixEn?: string; ref: string; dirs?: boolean }
export interface ExtGroup { key: string; zh: string; en: string; items: ExtItem[] }
export interface ExteriorCatalog { sides: ExtBeastSide[]; combos: ExtCombo[]; groups: ExtGroup[] }
export async function getExteriorCatalog(): Promise<ExteriorCatalog> {
  return authedFetch("/api/tools/exterior-catalog", "GET") as Promise<ExteriorCatalog>;
}
export interface House {
  id: number; name: string; faceDeg: number; moveInYear: number | null; period: number | null; ti: boolean | null;
  residentIds: number[]; hasPlan: boolean; overlay: HouseOverlay | null; updatedAt: string;
  /** the house row is the first floor; levelName defaults to 「1楼」 */
  levelName: string | null; levels: HouseLevel[];
}
/** an extra floor: its own plan and 九宫 overlay, same 宅盤 (owner 2027-01-01) */
export interface HouseLevel { id: number; name: string; hasPlan: boolean; overlay: HouseOverlay | null }
export interface HousePalace {
  n: number; name: string; dir: string; run: number; mountain: number; water: number; year: number;
  mountainStrength: string; waterStrength: string; tone: "good" | "bad" | "info"; lines: string[]; yearMarks: string[]; goodFor: string[]; terms: string;
  /** owner 2027-01-01: lines = long-term (the house itself), yearLines = this 流年 only */
  yearLines: string[]; yearTips: string[];
  /** long-term 催 objects to put away this year because a year star here must be calmed */
  yearPutAway: string[];
  /** 化解 / 催旺 per star (講義 pp.216-217: 生 for good stars, 泄 for bad, never 克) and special-pair advice (pp.140-152) */
  remedies: HouseRemedy[]; pairTips: string[];
}
export interface HouseRemedy { star: number; role: "向星" | "山星" | "年星"; action: "催" | "化"; element: string; objects: string; colours: string; avoid: string; zh: string; scope: "long" | "year" }
export interface DragonSpot { kind: "大金龍" | "小金龍"; mountain: string; deg: number; palace: number; name: string; dir: string; ok: boolean; noteZh: string; noteEn: string; opposite: string }
export interface GoldenDragon { period: number; palace: number; name: string; dir: string; spots: DragonSpot[] }
export interface CityGate {
  palace: number; name: string; dir: string; kind: "正格" | "偏格"; star: number; forward: boolean; lands: number;
  ok: boolean; mountain: string; deg: number; houseFive: boolean; yearFive: boolean;
}
export interface ChengMen { period: number; face: string; yuan: string; gates: CityGate[] }
export interface NaQiDir { palace: number; good: boolean; goodZh: string; badZh: string }
export interface NaQi { period: number; yuan: "上元" | "下元"; good: number[]; bad: number[]; pairs: [number, number][]; dirs: NaQiDir[] }
export interface LongMenPalace { key: "先天水" | "後天水" | "賓位" | "客位" | "天劫" | "地刑" | "案劫" | "輔卦"; palace: number; name: string; dir: string; want: "來" | "去"; zh: string; houseFive: boolean }
export interface ShanSpot { mountain: string; deg: number }
export interface LongMen { sit: string; sitPalace: number; palaces: LongMenPalace[]; kuChi: ShanSpot; shuiKou: ShanSpot[]; yao: (ShanSpot & { kind: "正曜" | "天曜" | "地曜" })[] }
export interface WuGui { face: string; group: string; pairName: string; juMen: ShanSpot[]; dragon: ShanSpot[] }
export interface ZhengLing { period: number; zheng: number; ling: number; zhengGroup: number[]; lingGroup: number[] }
/** 本命財位 / 祿位 / 大財庫 per resident (worker calculateWealthVault; owner 2027-01-01) */
export interface HouseResident { name: string; gua: number; good: number[]; labels: Record<number, string>;
  wealth: { cai: string[]; caiElement: string; lu: string; vaults: { branch: string; object: string }[]; ownVault: string[] } }
export interface HouseReading {
  dragon: GoldenDragon;
  chengMen: ChengMen;
  zhengLing: ZhengLing;
  naQi: NaQi;
  longMen: LongMen;
  wuGui: WuGui;
  faceDeg: number; face: string; sit: string; offset: number; ti: boolean; period: number; nowPeriod: number; year: number;
  patterns: string[]; centreFive: { role: "向星" | "山星"; exempt: "合十" | "八運特別格局" | null } | null; mountainFlight: string; waterFlight: string; bestMoney: string[]; bestPeople: string[];
  palaces: HousePalace[]; residents: HouseResident[];
  yearFacts: { taiSui: { branch: string; dir: string }; suiPo: { branch: string; dir: string }; sanSha: { dir: string }; wuHuang: { palace: string; dir: string }; annualCenter: number };
}
export interface HouseBody { level_name?: string; name?: string; face_deg?: number; move_in_year?: number | null; period?: number | null; ti?: boolean | null; resident_ids?: number[]; overlay?: HouseOverlay | null }
export async function listHouses(): Promise<House[]> {
  return ((await authedFetch("/api/houses", "GET")) as { houses: House[] }).houses;
}
export async function createHouse(b: HouseBody): Promise<House> {
  return ((await authedFetch("/api/houses", "POST", b)) as { house: House }).house;
}
export async function updateHouse(id: number, b: HouseBody): Promise<House> {
  return ((await authedFetch(`/api/houses/${id}`, "PATCH", b)) as { house: House }).house;
}
export async function createHouseLevel(id: number, name?: string): Promise<HouseLevel> {
  return ((await authedFetch(`/api/houses/${id}/levels`, "POST", { name })) as { level: HouseLevel }).level;
}
export async function updateHouseLevel(id: number, levelId: number, b: { name?: string; overlay?: HouseOverlay | null }): Promise<HouseLevel> {
  return ((await authedFetch(`/api/houses/${id}/levels/${levelId}`, "PATCH", b)) as { level: HouseLevel }).level;
}
export async function deleteHouseLevel(id: number, levelId: number): Promise<void> {
  await authedFetch(`/api/houses/${id}/levels/${levelId}`, "DELETE");
}
export async function deleteHouse(id: number): Promise<void> {
  await authedFetch(`/api/houses/${id}`, "DELETE");
}
/** Shrink a floor plan before upload (owner 2027-01-01: keep R2 storage small): longest side at most 1800 px, WebP 0.82.
 *  Falls back to the original file if the browser can't encode WebP or the result isn't smaller. */
async function shrinkPlan(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    const ctx = cv.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    const out = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/webp", 0.82));
    return out && out.type === "image/webp" && out.size < file.size ? out : file;
  } catch { return file; }
}
export async function uploadHousePlan(id: number, file: File, levelId?: number): Promise<void> {
  const body = await shrinkPlan(file);
  const res = await fetch(levelId ? `/api/houses/${id}/levels/${levelId}/plan` : `/api/houses/${id}/plan`, { method: "PUT", headers: { "Content-Type": body.type || file.type, Authorization: `Bearer ${getToken()}`, "X-Lang": LANG }, body });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Upload failed: ${res.status}`);
}
/** The plan image as an object URL (the image is private, so it's fetched with the login token). */
export async function housePlanUrl(id: number, levelId?: number): Promise<string | null> {
  const res = await fetch(levelId ? `/api/houses/${id}/levels/${levelId}/plan` : `/api/houses/${id}/plan`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) return null;
  return URL.createObjectURL(await res.blob());
}
// 每月好日子布局 (owner 2027-01-01; worker lib/monthlyLayout.ts)
export interface LayoutItem { key: string; zh: string; en: string; whyZh: string; whyEn: string }
export interface LayoutPick {
  date: string; weekday: number; hour: number; branch: string; dayGz: string; hourGz: string;
  palace: number; name: string; dir: string; door: string; star: string; god: string; heaven: string; earth: string;
  geju: string[]; score: number; stars: number; purposeZh: string; purposeEn: string; items: LayoutItem[]; terms: string;
}
export interface MonthlyLayout { year: number; month: number; picks: LayoutPick[]; more: LayoutPick[] }
export async function houseChat(houseId: number, year: number, messages: { role: "user" | "assistant"; content: string }[]): Promise<{ text: string }> {
  return authedFetch("/api/tools/house-chat", "POST", { house_id: houseId, year, messages }) as Promise<{ text: string }>;
}
/** 风水报告 AI boxes (owner 2027-01-02): the worker recomputes the house facts; `extra` = the 布局总览 / 房间检查 verdicts. */
export async function getHouseReportAi(houseId: number, year: number, part: "overview" | "summary", extra: string): Promise<{ sections: [string, string][] | null; error?: string }> {
  return authedFetch("/api/tools/house-report-ai", "POST", { house_id: houseId, year, part, extra }) as Promise<{ sections: [string, string][] | null; error?: string }>;
}
export async function getMonthlyLayout(year: number, month: number): Promise<MonthlyLayout> {
  return authedFetch("/api/tools/monthly-layout", "POST", { year, month }) as Promise<MonthlyLayout>;
}
/** the teacher's own date + 時辰 (branch 0 子 … 11 亥): that hour's 布局 direction and objects */
export async function getLayoutAt(date: string, branch: number): Promise<{ at: LayoutPick | null }> {
  return authedFetch("/api/tools/monthly-layout", "POST", { date, branch }) as Promise<{ at: LayoutPick | null }>;
}
export async function getHouseChart(q: { house_id?: number; face_deg?: number; move_in_year?: number; period?: number; ti?: boolean | null; year?: number; resident_ids?: number[] }): Promise<HouseReading> {
  return authedFetch("/api/tools/house-chart", "POST", q) as Promise<HouseReading>;
}

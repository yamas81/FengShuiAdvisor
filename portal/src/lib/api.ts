import { clearSession, getToken } from "./auth";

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
  error?: string;
}

export async function askChat(question: string, course?: string): Promise<ChatResponse> {
  return authedFetch("/api/chat", "POST", { question, course }) as Promise<ChatResponse>;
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
}

export interface LuckCyclesResponse {
  luckCycles: LuckCycles;
  personYearBranch: string;
  taiSuiByYear: TaiSuiYear[];
}

export async function getLuckCycles(
  birthDatetime: string,
  isMale: boolean,
  checkYears?: number[]
): Promise<LuckCyclesResponse> {
  return authedFetch("/api/tools/luck-cycles", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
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

export async function castHexagramNow(): Promise<{ cast: CastResult }> {
  return authedFetch("/api/tools/liuyao-casting", "POST", { method: "now" }) as Promise<{ cast: CastResult }>;
}

export async function castHexagramFromNumbers(n1: number, n2: number, n3?: number): Promise<{ cast: CastResult }> {
  return authedFetch("/api/tools/liuyao-casting", "POST", { method: "numbers", n1, n2, n3 }) as Promise<{
    cast: CastResult;
  }>;
}

export async function castHexagramFromPhone(phone: string): Promise<{ cast: CastResult }> {
  return authedFetch("/api/tools/liuyao-casting", "POST", { method: "phone", phone }) as Promise<{
    cast: CastResult;
  }>;
}

export async function castHexagramManual(
  upper: string,
  lower: string,
  movingLine: number
): Promise<{ cast: CastResult }> {
  return authedFetch("/api/tools/liuyao-casting", "POST", {
    method: "manual",
    upper,
    lower,
    moving_line: movingLine,
  }) as Promise<{ cast: CastResult }>;
}

export interface FamilyMember {
  id: number;
  name: string;
  birthDatetime: string;
  isMale: boolean;
}

export async function listMembers(): Promise<FamilyMember[]> {
  const res = (await authedFetch("/api/members", "GET")) as { members: FamilyMember[] };
  return res.members;
}

export async function createMember(name: string, birthDatetime: string, isMale: boolean): Promise<FamilyMember> {
  return authedFetch("/api/members", "POST", {
    name,
    birth_datetime: birthDatetime,
    is_male: isMale,
  }) as Promise<FamilyMember>;
}

export async function updateMember(
  id: number,
  name: string,
  birthDatetime: string,
  isMale: boolean
): Promise<FamilyMember> {
  return authedFetch(`/api/members/${id}`, "PATCH", {
    name,
    birth_datetime: birthDatetime,
    is_male: isMale,
  }) as Promise<FamilyMember>;
}

export async function deleteMember(id: number): Promise<void> {
  await authedFetch(`/api/members/${id}`, "DELETE");
}

export async function reorderMembers(ids: number[]): Promise<void> {
  await authedFetch("/api/members/reorder", "PUT", { ids });
}

export interface MonthlyPillar {
  monthLabel: string;
  ganzhi: string;
  tenGod: string;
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
  year?: number
): Promise<YearlyFortuneResponse> {
  return authedFetch("/api/tools/yearly-fortune", "POST", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    year,
  }) as Promise<YearlyFortuneResponse>;
}

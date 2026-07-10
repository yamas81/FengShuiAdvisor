import { clearSession, getToken } from "./auth";

async function authedFetch(path: string, body: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(body),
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
  return authedFetch("/api/chat", { question, course }) as Promise<ChatResponse>;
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

export interface PersonalDirectionsResponse {
  baziChart: BaziChart;
  personalDirections: PersonalDirections;
  twentyFourMountains: Record<string, string[]>;
  directionMeta: Record<string, DirectionMeta>;
  nineStars: Record<string, NineStarMeta>;
}

export async function getPersonalDirections(
  birthDatetime: string,
  isMale: boolean
): Promise<PersonalDirectionsResponse> {
  return authedFetch("/api/tools/personal-directions", {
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
  return authedFetch("/api/tools/luck-cycles", {
    birth_datetime: birthDatetime,
    is_male: isMale,
    check_years: checkYears,
  }) as Promise<LuckCyclesResponse>;
}

export interface Hexagram {
  upper: string;
  lower: string;
  movingLine: number;
  changedUpper: string;
  changedLower: string;
}

export async function castHexagramNow(): Promise<{ hexagram: Hexagram }> {
  return authedFetch("/api/tools/liuyao-casting", { method: "now" }) as Promise<{ hexagram: Hexagram }>;
}

export async function castHexagramFromNumbers(n1: number, n2: number, n3?: number): Promise<{ hexagram: Hexagram }> {
  return authedFetch("/api/tools/liuyao-casting", { method: "numbers", n1, n2, n3 }) as Promise<{
    hexagram: Hexagram;
  }>;
}

export async function castHexagramFromPhone(phone: string): Promise<{ hexagram: Hexagram }> {
  return authedFetch("/api/tools/liuyao-casting", { method: "phone", phone }) as Promise<{ hexagram: Hexagram }>;
}

export async function castHexagramManual(
  upper: string,
  lower: string,
  movingLine: number
): Promise<{ hexagram: Hexagram }> {
  return authedFetch("/api/tools/liuyao-casting", {
    method: "manual",
    upper,
    lower,
    moving_line: movingLine,
  }) as Promise<{ hexagram: Hexagram }>;
}

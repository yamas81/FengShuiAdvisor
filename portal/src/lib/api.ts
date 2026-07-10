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

export interface PersonalDirectionsResponse {
  yearPillar: string;
  dayPillar: string;
  guiRen: string[];
  yiMa: string;
  taoHua: string;
  wenChang: string;
  gua: number;
  directions: Record<string, string>;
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

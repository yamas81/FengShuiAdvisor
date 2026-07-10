import { clearSession, getToken } from "./auth";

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
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({ question, course }),
  });
  if (res.status === 401) {
    clearSession();
    window.location.reload();
    throw new Error("登录已过期，请重新登录。");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }
  return res.json();
}

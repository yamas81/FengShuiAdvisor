const TOKEN_KEY = "zgc_token";
const USER_KEY = "zgc_user";

export interface SessionUser {
  id: number;
  email: string;
  is_admin: boolean;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser(): SessionUser | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

function saveSession(token: string, user: SessionUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function parseAuthResponse(res: Response): Promise<{ token: string; user: SessionUser }> {
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `请求失败: ${res.status}`);
  return body;
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const { token, user } = await parseAuthResponse(res);
  saveSession(token, user);
  return user;
}

export async function register(
  inviteCode: string,
  email: string,
  password: string,
  displayName?: string
): Promise<SessionUser> {
  const res = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ invite_code: inviteCode, email, password, display_name: displayName }),
  });
  const { token, user } = await parseAuthResponse(res);
  saveSession(token, user);
  return user;
}

export async function createInvite(): Promise<{ code: string; expires_at: string }> {
  const res = await fetch("/api/auth/invite", {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `请求失败: ${res.status}`);
  return body;
}

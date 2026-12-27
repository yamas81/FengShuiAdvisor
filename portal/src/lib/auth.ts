const TOKEN_KEY = "zgc_token";
const USER_KEY = "zgc_user";

export interface SessionUser {
  id: number;
  email: string;
  is_admin: boolean;
  /** Feature keys this member may use (lib/features.ts); null/absent = all. */
  features?: string[] | null;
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

/** Re-reads the signed-in user (admin flag, features) so an admin's change reaches an open session. */
export async function refreshMe(): Promise<SessionUser | null> {
  const token = getToken();
  if (!token) return null;
  const res = await fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const { user } = (await res.json()) as { user: SessionUser };
  localStorage.setItem(USER_KEY, JSON.stringify(user));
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

export interface AdminUser {
  id: number;
  email: string;
  displayName: string | null;
  isAdmin: boolean;
  isSuspended: boolean;
  accessExpiresAt: string | null;
  /** null = all features. */
  features: string[] | null;
  /** 家庭成员 cap (admins are not capped). */
  maxMembers: number;
  createdAt: string;
}

async function parseAdminResponse<T>(res: Response): Promise<T> {
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `请求失败: ${res.status}`);
  return body;
}

export async function listUsers(): Promise<AdminUser[]> {
  const res = await fetch("/api/admin/users", { headers: { Authorization: `Bearer ${getToken()}` } });
  const body = await parseAdminResponse<{ users: AdminUser[] }>(res);
  return body.users;
}

export async function updateUser(
  id: number,
  fields: Partial<{
    display_name: string | null;
    email: string;
    is_admin: boolean;
    is_suspended: boolean;
    access_expires_at: string | null;
    features: string[] | null;
    max_members: number;
  }>
): Promise<AdminUser> {
  const res = await fetch(`/api/admin/users/${id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
  return parseAdminResponse<AdminUser>(res);
}

/** Add a member directly by email (owner 2026-12-28). Empty password = the worker generates one. */
export async function createUserDirect(email: string, displayName: string, password: string): Promise<{ user: AdminUser; password: string }> {
  const res = await fetch("/api/admin/users", {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, display_name: displayName || null, password: password || undefined }),
  });
  return parseAdminResponse<{ user: AdminUser; password: string }>(res);
}

/** Set a new password for a member (empty = generated). The member is signed out everywhere. */
export async function resetUserPassword(id: number, password = ""): Promise<{ password: string }> {
  const res = await fetch(`/api/admin/users/${id}/password`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password: password || undefined }),
  });
  return parseAdminResponse<{ password: string }>(res);
}

export async function deleteUser(id: number): Promise<void> {
  const res = await fetch(`/api/admin/users/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  await parseAdminResponse<{ deleted: boolean }>(res);
}

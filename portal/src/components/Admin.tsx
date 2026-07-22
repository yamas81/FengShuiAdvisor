import { useEffect, useState } from "react";
import { createInvite, deleteUser, listUsers, updateUser, type AdminUser, type SessionUser } from "../lib/auth";
import { simplify } from "../lib/simplify";

export default function Admin({ currentUser }: { currentUser: SessionUser }) {
  const [inviteCode, setInviteCode] = useState<{ code: string; expires_at: string } | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [listError, setListError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [expiresDate, setExpiresDate] = useState(""); // yyyy-mm-dd, or "" for no expiry
  const [editError, setEditError] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  function refresh() {
    listUsers()
      .then(setUsers)
      .catch((e) => setListError(e instanceof Error ? e.message : "加载失败"));
  }

  useEffect(refresh, []);

  async function handleCreateInvite() {
    setInviteError(null);
    setInviteLoading(true);
    setInviteCode(null);
    try {
      const result = await createInvite();
      setInviteCode(result);
    } catch (e) {
      setInviteError(e instanceof Error ? e.message : "生成失败");
    } finally {
      setInviteLoading(false);
    }
  }

  function startEdit(u: AdminUser) {
    setEditingId(u.id);
    setDisplayName(u.displayName ?? "");
    setEmail(u.email);
    setIsAdmin(u.isAdmin);
    setIsSuspended(u.isSuspended);
    setExpiresDate(u.accessExpiresAt ? u.accessExpiresAt.slice(0, 10) : "");
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError(null);
  }

  async function saveEdit() {
    if (editingId === null) return;
    setEditError(null);
    setEditLoading(true);
    try {
      await updateUser(editingId, {
        display_name: displayName || null,
        email,
        is_admin: isAdmin,
        is_suspended: isSuspended,
        access_expires_at: expiresDate ? `${expiresDate}T23:59:59` : null,
      });
      setEditingId(null);
      refresh();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setEditLoading(false);
    }
  }

  async function handleDelete(u: AdminUser) {
    if (!window.confirm(`确定要删除「${u.email}」的账号吗？此操作会一并删除其家庭成员资料与聊天记录，且无法撤销。`)) return;
    try {
      await deleteUser(u.id);
      if (editingId === u.id) cancelEdit();
      refresh();
    } catch (e) {
      setListError(e instanceof Error ? e.message : "删除失败");
    }
  }

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">管理</h2>
      <p className="text-xs opacity-60 mb-6">生成邀请码、管理成员账号。仅管理员可见此页面。</p>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 mb-5">
        <p className="text-sm font-medium mb-1">生成邀请码</p>
        <p className="text-xs opacity-60 mb-3">每个邀请码仅可使用一次，14 天内有效。</p>
        <button
          onClick={handleCreateInvite}
          disabled={inviteLoading}
          className="bg-seal text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50"
        >
          {inviteLoading ? "生成中…" : "生成新邀请码"}
        </button>
        {inviteError && <p className="text-xs text-red-600 mt-3">{inviteError}</p>}
        {inviteCode && (
          <div className="mt-3 border border-gold/40 bg-gold/5 rounded-lg p-3">
            <p className="text-lg font-semibold text-gold tracking-wide">{inviteCode.code}</p>
            <p className="text-xs opacity-60 mt-1">
              有效期至 {new Date(inviteCode.expires_at).toLocaleString()}
            </p>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
        <p className="text-sm font-medium mb-1">成员管理</p>
        <p className="text-xs opacity-60 mb-3">编辑成员资料、设置/取消管理员、停用账号、设置到期日，或删除账号。</p>
        {listError && <p className="text-xs text-red-600 mb-3">{listError}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left opacity-60 border-b border-black/10 dark:border-white/10">
                <th className="py-2 pr-3 font-medium">邮箱</th>
                <th className="py-2 pr-3 font-medium">昵称</th>
                <th className="py-2 pr-3 font-medium">管理员</th>
                <th className="py-2 pr-3 font-medium">状态</th>
                <th className="py-2 pr-3 font-medium">到期日</th>
                <th className="py-2 pr-3 font-medium">注册时间</th>
                <th className="py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-black/5 dark:border-white/5">
                  <td className="py-2 pr-3">{u.email}</td>
                  <td className="py-2 pr-3">{u.displayName || "－"}</td>
                  <td className="py-2 pr-3">{u.isAdmin ? "是" : "－"}</td>
                  <td className="py-2 pr-3">
                    {u.isSuspended ? (
                      <span className="text-red-600">已停用</span>
                    ) : u.accessExpiresAt && new Date(u.accessExpiresAt) < new Date() ? (
                      <span className="text-red-600">已过期</span>
                    ) : (
                      <span className="text-jade dark:text-jadeDark">正常</span>
                    )}
                  </td>
                  <td className="py-2 pr-3">{u.accessExpiresAt ? u.accessExpiresAt.slice(0, 10) : "－"}</td>
                  <td className="py-2 pr-3">{u.createdAt.slice(0, 10)}</td>
                  <td className="py-2">
                    <button onClick={() => startEdit(u)} className="text-seal hover:opacity-70 mr-3">
                      编辑
                    </button>
                    <button
                      onClick={() => handleDelete(u)}
                      disabled={u.id === currentUser.id}
                      className="text-red-600 hover:opacity-70 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {editingId !== null && (
          <div className="mt-4 pt-4 border-t border-black/10 dark:border-white/10 space-y-3">
            <p className="text-sm font-medium">编辑成员</p>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="邮箱"
              className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal"
            />
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="昵称（可选）"
              className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal"
            />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isAdmin}
                  disabled={editingId === currentUser.id}
                  onChange={(e) => setIsAdmin(e.target.checked)}
                />
                管理员
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isSuspended}
                  disabled={editingId === currentUser.id}
                  onChange={(e) => setIsSuspended(e.target.checked)}
                />
                停用账号
              </label>
              <label className="flex items-center gap-2">
                到期日
                <input
                  type="date"
                  value={expiresDate}
                  onChange={(e) => setExpiresDate(e.target.value)}
                  className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1 text-sm outline-none focus:border-seal"
                />
                {expiresDate && (
                  <button type="button" onClick={() => setExpiresDate("")} className="text-xs opacity-60 hover:opacity-100">
                    清除
                  </button>
                )}
              </label>
            </div>
            {editError && <p className="text-xs text-red-600">{editError}</p>}
            <div className="flex gap-2">
              <button
                onClick={saveEdit}
                disabled={editLoading}
                className="bg-seal text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50"
              >
                {editLoading ? "保存中…" : "保存"}
              </button>
              <button onClick={cancelEdit} className="text-sm opacity-60 hover:opacity-100 px-4 py-2">
                取消
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

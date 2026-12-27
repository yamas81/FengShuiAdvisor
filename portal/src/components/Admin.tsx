import { useEffect, useState } from "react";
import { createInvite, createUserDirect, deleteUser, listUsers, resetUserPassword, updateUser, type AdminUser, type SessionUser } from "../lib/auth";
import { simplify } from "../lib/simplify";
import { ALL_FEATURES, FEATURE_GROUPS } from "../lib/features";

// 功能权限 (owner 2026-12-27; matrix layout 2026-12-28: 「all feature in col, and member name in row」).
// Rows = members (non-admin), columns = features grouped as in the menu. Tick freely, then 保存 writes
// every changed row. All ticked = saved as null (all, including tools added later). Admins always
// have everything, so they aren't listed. The worker enforces the same keys.
function FeatureAccess({ users, onSaved }: { users: AdminUser[]; onSaved: () => void }) {
  const members = users.filter((u) => !u.isAdmin);
  const saved = (u: AdminUser) => new Set(u.features ?? ALL_FEATURES);
  const [draft, setDraft] = useState<Record<number, Set<string>>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Reset the draft whenever the saved values change (after load or save).
  const savedKey = members.map((u) => `${u.id}:${u.features?.join(",") ?? "*"}`).join("|");
  useEffect(() => {
    setDraft(Object.fromEntries(members.map((u) => [u.id, saved(u)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const cur = (u: AdminUser) => draft[u.id] ?? saved(u);
  const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((k) => b.has(k));
  const changed = members.filter((u) => !sameSet(cur(u), saved(u)));

  function setRow(id: number, next: Set<string>) {
    setDraft((d) => ({ ...d, [id]: next }));
    setMsg(null);
  }
  function toggle(u: AdminUser, k: string) {
    const n = new Set(cur(u));
    if (n.has(k)) n.delete(k);
    else n.add(k);
    setRow(u.id, n);
  }
  // Column header: tick for everyone, or untick for everyone if all already have it.
  function toggleColumn(k: string) {
    const allOn = members.every((u) => cur(u).has(k));
    setDraft((d) => {
      const n = { ...d };
      for (const u of members) {
        const s = new Set(cur(u));
        if (allOn) s.delete(k);
        else s.add(k);
        n[u.id] = s;
      }
      return n;
    });
    setMsg(null);
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      for (const u of changed) {
        const list = ALL_FEATURES.filter((k) => cur(u).has(k));
        await updateUser(u.id, { features: list.length === ALL_FEATURES.length ? null : list });
      }
      setMsg({ ok: true, text: "已保存。对方刷新页面后生效。" });
      onSaved();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  }

  const cols = FEATURE_GROUPS.flatMap((g, gi) => g.items.map((i, ii) => ({ ...i, groupStart: gi > 0 && ii === 0 })));
  const sep = "border-l border-black/10 dark:border-white/10";
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 mt-5">
      <p className="text-sm font-medium mb-1">功能权限</p>
      <p className="text-xs opacity-60 mb-3">勾选每位成员可以使用的功能，未勾选的不会出现在对方的菜单里。点功能名称可整列全选／全不选。管理员始终可用全部功能；「家庭成员」人人可用。</p>
      {members.length === 0 ? (
        <p className="text-xs opacity-60">目前没有非管理员成员。</p>
      ) : (
        <>
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="text-xs border-collapse">
              <thead>
                <tr className="opacity-50">
                  <th className="sticky left-0 bg-white dark:bg-panel" />
                  {FEATURE_GROUPS.map((g, gi) => (
                    <th key={g.title} colSpan={g.items.length} className={"font-normal tracking-widest pb-1 px-2 text-center " + (gi > 0 ? sep : "")}>
                      {g.title}
                    </th>
                  ))}
                </tr>
                <tr className="border-b border-black/10 dark:border-white/10">
                  <th className="sticky left-0 bg-white dark:bg-panel text-left font-medium opacity-60 py-2 pr-3">成员</th>
                  {cols.map((c) => (
                    <th key={c.key} className={"font-medium px-1.5 py-2 text-center whitespace-nowrap " + (c.groupStart ? sep : "")}>
                      <button onClick={() => toggleColumn(c.key)} className="hover:text-seal" title="整列全选／全不选">
                        {c.label}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {members.map((u) => {
                  const s = cur(u);
                  const dirty = changed.includes(u);
                  return (
                    <tr key={u.id} className="border-b border-black/5 dark:border-white/5">
                      <td className="sticky left-0 bg-white dark:bg-panel py-2 pr-3 whitespace-nowrap">
                        <span className={dirty ? "text-seal font-semibold" : "font-medium"}>{u.displayName || u.email}</span>
                        <span className="ml-1.5 opacity-50">{s.size === ALL_FEATURES.length ? "全部" : `${s.size}/${ALL_FEATURES.length}`}</span>
                      </td>
                      {cols.map((c) => (
                        <td key={c.key} className={"text-center px-1.5 py-2 " + (c.groupStart ? sep : "")}>
                          <input type="checkbox" className="w-4 h-4 cursor-pointer align-middle" checked={s.has(c.key)} onChange={() => toggle(u, c.key)} aria-label={`${u.displayName || u.email} ${c.label}`} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <button onClick={save} disabled={saving || changed.length === 0} className="bg-seal text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50">
              {saving ? "保存中…" : changed.length ? `保存（${changed.length} 位有改动）` : "保存"}
            </button>
            {changed.length > 0 && !saving && (
              <button onClick={() => setDraft(Object.fromEntries(members.map((u) => [u.id, saved(u)])))} className="text-xs opacity-60 hover:opacity-100">
                取消改动
              </button>
            )}
            {msg && <span className={"text-xs " + (msg.ok ? "text-jade dark:text-jadeDark" : "text-red-600")}>{msg.text}</span>}
          </div>
        </>
      )}
    </div>
  );
}

const inputCls =
  "w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal";

/** The login details to pass on, with a copy button. Shown once: the password is not stored readable. */
function LoginSlip({ email, password, note }: { email: string; password: string; note: string }) {
  const [copied, setCopied] = useState(false);
  const text = `诸葛测 登录\n网址：https://fs.stsys.co\n邮箱：${email}\n密码：${password}`;
  return simplify(
    <div className="mt-3 border border-gold/40 bg-gold/5 rounded-lg p-3 text-sm">
      <p>邮箱：<span className="font-medium">{email}</span></p>
      <p>
        密码：<span className="font-mono text-base font-semibold text-gold tracking-wide">{password}</span>
      </p>
      <p className="text-xs opacity-60 mt-1">{note}</p>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
        className="mt-2 text-xs border border-gold/50 text-gold rounded px-2 py-1"
      >
        {copied ? "已复制" : "复制登录资料"}
      </button>
    </div>
  );
}

// 直接新增成员 (owner 2026-12-28): an alternative to invite codes. The admin types the email (and
// optionally a password); the account exists at once with all features and 家庭成员上限 1.
// Nothing is emailed: the admin passes the login on.
function AddMemberDirect({ onAdded }: { onAdded: () => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ email: string; password: string } | null>(null);

  async function add() {
    setError(null);
    setDone(null);
    setBusy(true);
    try {
      const r = await createUserDirect(email.trim(), name.trim(), password.trim());
      setDone({ email: r.user.email, password: r.password });
      setEmail("");
      setName("");
      setPassword("");
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "新增失败");
    } finally {
      setBusy(false);
    }
  }

  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 mb-5">
      <p className="text-sm font-medium mb-1">直接新增成员</p>
      <p className="text-xs opacity-60 mb-3">
        不用邀请码：输入对方的邮箱，账号马上建立。密码可自己设，留空就自动产生。系统不会发邮件，请把登录资料转给对方。
      </p>
      <div className="space-y-2">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="邮箱" className={inputCls} />
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="昵称（可选）" className={inputCls} />
        <input
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="密码（可选，留空自动产生，至少 6 个字符）"
          autoComplete="off"
          className={inputCls}
        />
      </div>
      <button
        onClick={add}
        disabled={busy || !email.trim()}
        className="mt-3 bg-seal text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50"
      >
        {busy ? "新增中…" : "新增成员"}
      </button>
      {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
      {done && (
        <LoginSlip
          email={done.email}
          password={done.password}
          note="密码只显示这一次，请现在复制。新成员默认可用全部功能、家庭成员上限 1 位，可在下方调整。"
        />
      )}
    </div>
  );
}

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
  const [maxMembers, setMaxMembers] = useState(1);
  const [editError, setEditError] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [newPassword, setNewPassword] = useState<{ email: string; password: string } | null>(null);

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
    setMaxMembers(u.maxMembers ?? 1);
    setEditError(null);
    setNewPassword(null);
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
        max_members: maxMembers,
      });
      setEditingId(null);
      refresh();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setEditLoading(false);
    }
  }

  async function handleResetPassword() {
    if (editingId === null) return;
    const u = users.find((x) => x.id === editingId);
    if (!u || !window.confirm(`为「${u.email}」重设密码？会产生一个新密码，对方在所有设备上需要重新登录。`)) return;
    setEditError(null);
    try {
      const r = await resetUserPassword(editingId);
      setNewPassword({ email: u.email, password: r.password });
    } catch (e) {
      setEditError(e instanceof Error ? e.message : "重设失败");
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
      <p className="text-xs opacity-60 mb-6">新增成员（直接用邮箱，或生成邀请码）、管理成员账号、设置每人可用的功能。仅管理员可见此页面。</p>

      <AddMemberDirect onAdded={refresh} />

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
        <p className="text-xs opacity-60 mb-3">编辑成员资料、设置/取消管理员、停用账号、设置到期日、家庭成员上限、重设密码，或删除账号。</p>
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
                <th className="py-2 pr-3 font-medium">功能</th>
                <th className="py-2 pr-3 font-medium">成员上限</th>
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
                  <td className="py-2 pr-3">{u.isAdmin || !u.features ? "全部" : `${u.features.length}/${ALL_FEATURES.length}`}</td>
                  <td className="py-2 pr-3">{u.isAdmin ? "不限" : u.maxMembers}</td>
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
              <label className="flex items-center gap-2" title="管理员不受此限制">
                家庭成员上限
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={maxMembers}
                  disabled={isAdmin}
                  onChange={(e) => setMaxMembers(Math.max(0, Math.min(100, Math.floor(Number(e.target.value) || 0))))}
                  className="w-16 bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1 text-sm outline-none focus:border-seal disabled:opacity-40"
                />
                {isAdmin && <span className="text-xs opacity-60">管理员不限</span>}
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
              <button onClick={handleResetPassword} className="ml-auto text-sm border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 opacity-80 hover:opacity-100">
                重设密码
              </button>
            </div>
            {newPassword && <LoginSlip email={newPassword.email} password={newPassword.password} note="新密码只显示这一次，请现在复制并转给对方。" />}
          </div>
        )}
      </div>

      <FeatureAccess users={users} onSaved={refresh} />
    </div>
  );
}

import { useState } from "react";
import { login, register, type SessionUser } from "../lib/auth";
import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";

export default function Login({ onLoggedIn }: { onLoggedIn: (user: SessionUser) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const user =
        mode === "login"
          ? await login(email, password)
          : await register(inviteCode, email, password, displayName || undefined);
      onLoggedIn(user);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("请求失败", "Something went wrong. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return simplify(
    <div className="min-h-full grid place-items-center px-6">
      <div className="w-full max-w-sm bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg shadow-sm p-7">
        <h1 className="text-lg font-semibold text-center mb-1">诸葛测</h1>
        <p className="text-xs text-center opacity-60 mb-6">
          {mode === "login" ? tr("登录以继续", "Sign in to continue") : tr("使用邀请码注册", "Create an account with your invite code")}
        </p>

        <div className="space-y-3">
          {mode === "register" && (
            <input
              type="text"
              placeholder={tr("邀请码", "Invite code")}
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal"
            />
          )}
          <input
            type="email"
            placeholder={tr("邮箱", "Email")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal"
          />
          <input
            type="password"
            placeholder={tr("密码", "Password")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal"
          />
          {mode === "register" && (
            <input
              type="text"
              placeholder={tr("昵称（可选）", "Name (optional)")}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-white text-ink placeholder:text-ink/40 dark:bg-ink dark:text-paper dark:placeholder:text-paper/40 border border-black/10 dark:border-white/10 rounded-lg px-4 py-2.5 text-sm outline-none focus:border-seal"
            />
          )}
        </div>

        {error && <p className="text-xs text-red-600 mt-3">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full mt-5 bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? tr("请稍候…", "One moment…") : mode === "login" ? tr("登录", "Sign in") : tr("注册", "Create account")}
        </button>

        <button
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError(null);
          }}
          className="w-full mt-3 text-xs opacity-60 hover:opacity-100"
        >
          {mode === "login" ? tr("有邀请码？点此注册", "Have an invite code? Create an account") : tr("已有账号？点此登录", "Already have an account? Sign in")}
        </button>
      </div>
    </div>
  );
}

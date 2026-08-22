import { useEffect, useState } from "react";
import Chat from "./components/Chat";
import Login from "./components/Login";
import PersonalDirections from "./components/PersonalDirections";
import HexagramCasting from "./components/HexagramCasting";
import FamilyMembers from "./components/FamilyMembers";
import BaziComprehensive from "./components/BaziComprehensive";
import Compatibility from "./components/Compatibility";
import FengShuiDivination from "./components/FengShuiDivination";
import QimenTools from "./components/QimenTools";
import Admin from "./components/Admin";
import { clearSession, getToken, getUser, type SessionUser } from "./lib/auth";
import { applyTheme, getInitialTheme, type Theme } from "./lib/theme";
import { simplify } from "./lib/simplify";

// 流年大運/流年运势分析/財富八字 were all merged into 八字全解 (owner requests 2026-07-17: "move
// 八字流年大运图表 and 流年运势分析 into 八字全解", then "把财富八字也并列到八字全解") — their standalone
// tabs and components were removed; the getLuckCycles/getYearlyFortune/getWealthAnalysis API
// calls now happen inside BaziComprehensive.tsx instead. 合婚判斷法 went the OPPOSITE direction
// on 2026-07-19 (owner: "合婚判断法可以单独as a tab") — pulled OUT of BaziComprehensive.tsx into
// its own component/tab, since it's a two-person tool unrelated to a single chart's own report.
type Tab =
  | "chat"
  | "personal-directions"
  | "hexagram"
  | "bazi-comprehensive"
  | "compatibility"
  | "fengshui"
  | "qimen"
  | "members"
  | "admin";

// Version indicator (owner request 2026-07-17: a version/build number, not a date string,
// shown small and faded on the right side of the header; followed up asking for a real
// "v1.0.10"-style number instead of a timestamp-derived one). __APP_VERSION__ comes from
// portal/version.json, whose patch number vite.config.ts auto-increments on every production
// build — this genuinely reflects "how many times this has been built and deployed," not a
// number that needs to be remembered/bumped by hand.

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  return simplify(
    <button
      onClick={onToggle}
      className="text-xs opacity-60 hover:opacity-100 border border-black/10 dark:border-white/10 rounded-lg px-2.5 py-1"
    >
      {theme === "dark" ? "☀️ 明亮" : "🌙 暗黑"}
    </button>
  );
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => (getToken() ? getUser() : null));
  const [tab, setTab] = useState<Tab>("chat");
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  }

  if (!user) {
    return simplify(
      <div className="min-h-full relative bg-paper text-ink dark:bg-ink dark:text-paper">
        <div className="absolute top-4 right-4">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
        <Login onLoggedIn={setUser} />
      </div>
    );
  }

  function tabClass(t: Tab) {
    return (
      "text-sm px-3 py-1.5 rounded-lg " +
      (tab === t ? "bg-white dark:bg-panel" : "opacity-60 hover:opacity-100")
    );
  }

  function renderTab() {
    switch (tab) {
      case "chat":
        return <Chat />;
      case "personal-directions":
        return <PersonalDirections />;
      case "hexagram":
        return <HexagramCasting />;
      case "bazi-comprehensive":
        return <BaziComprehensive />;
      case "compatibility":
        return <Compatibility />;
      case "fengshui":
        return <FengShuiDivination />;
      case "qimen":
        return <QimenTools />;
      case "members":
        return <FamilyMembers />;
      case "admin":
        // `user` is non-null here — renderTab() is only reachable past the `if (!user)` guard above.
        return <Admin currentUser={user!} />;
    }
  }

  return simplify(
    <div className="min-h-full bg-paper text-ink dark:bg-ink dark:text-paper flex flex-col">
      <header className="border-b border-black/10 dark:border-white/10 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">诸葛测</h1>
        <nav className="flex gap-1 flex-wrap">
          <button onClick={() => setTab("chat")} className={tabClass("chat")}>
            问答
          </button>
          <button onClick={() => setTab("personal-directions")} className={tabClass("personal-directions")}>
            個人吉方
          </button>
          <button onClick={() => setTab("hexagram")} className={tabClass("hexagram")}>
            易經起卦
          </button>
          <button onClick={() => setTab("bazi-comprehensive")} className={tabClass("bazi-comprehensive")}>
            八字全解
          </button>
          <button onClick={() => setTab("compatibility")} className={tabClass("compatibility")}>
            合婚判斷法
          </button>
          <button onClick={() => setTab("fengshui")} className={tabClass("fengshui")}>
            風水鑑定
          </button>
          <button onClick={() => setTab("qimen")} className={tabClass("qimen")}>
            奇門排盤
          </button>
          <button onClick={() => setTab("members")} className={tabClass("members")}>
            家庭成员
          </button>
          {user.is_admin && (
            <button onClick={() => setTab("admin")} className={tabClass("admin")}>
              管理
            </button>
          )}
        </nav>
        <div className="flex items-center gap-3">
          <span className="text-[10px] opacity-30 tabular-nums" title={`构建时间：${__BUILD_TIME__}`}>
            v{__APP_VERSION__}
          </span>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <button
            onClick={() => {
              clearSession();
              setUser(null);
            }}
            className="text-xs opacity-60 hover:opacity-100"
          >
            退出登录
          </button>
        </div>
      </header>
      <main className="flex-1 min-h-0">
        {tab === "chat" ? <Chat /> : <div className="h-full overflow-y-auto">{renderTab()}</div>}
      </main>
    </div>
  );
}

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
import MyHouse from "./components/MyHouse";
import DailyCalendar from "./components/DailyCalendar";
import DateSelection from "./components/DateSelection";
import YearOverview from "./components/YearOverview";
import Admin from "./components/Admin";
import { clearSession, getToken, getUser, refreshMe, type SessionUser } from "./lib/auth";
import { canUse } from "./lib/features";
import { applyTheme, getInitialGreenTheme, getInitialStyle, getInitialTheme, type Style, type Theme } from "./lib/theme";
import { simplify } from "./lib/simplify";
import { isEn, setLang, tr } from "./lib/i18n";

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
  | "house"
  | "qimen"
  | "daily-calendar"
  | "date-selection"
  | "year-overview"
  | "members"
  | "admin";

// Version indicator (owner request 2026-07-17: a version/build number, not a date string,
// shown small and faded on the right side of the header; followed up asking for a real
// "v1.0.10"-style number instead of a timestamp-derived one). __APP_VERSION__ comes from
// portal/version.json, whose patch number vite.config.ts auto-increments on every production
// build — this genuinely reflects "how many times this has been built and deployed," not a
// number that needs to be remembered/bumped by hand.

function ThemeToggle({ theme, onToggle, style, onStyle }: { theme: Theme; onToggle: () => void; style: Style; onStyle: () => void }) {
  // 新版 (owner 2026-12-20): the green look sits beside the classic one for a transition period; classic is the default.
  // Both looks have 明亮/暗黑 (新版 bright added 2026-12-20); the button switches the look in use.
  return simplify(
    <span className="flex items-center gap-2">
      <button
        onClick={onToggle}
        className="text-xs opacity-60 hover:opacity-100 border border-black/10 dark:border-white/10 rounded-lg px-2.5 py-1 whitespace-nowrap"
      >
        {theme === "dark" ? tr("☀️ 明亮", "☀️ Light") : tr("🌙 暗黑", "🌙 Dark")}
      </button>
      <LangToggle />
      <button
        onClick={onStyle}
        className={
          "text-xs rounded-lg px-2.5 py-1 whitespace-nowrap border " +
          (style === "green" ? "theme-switch-back border-black/10 dark:border-white/10 opacity-70 hover:opacity-100" : "border-[#3f8f6f] text-[#2f7a5c] dark:text-[#6fe0b4]")
        }
        title={style === "green" ? tr("回到原来的样式", "Back to the classic look") : tr("试试新版墨绿样式", "Try the new green look")}
      >
        {style === "green" ? tr("↩ 经典版", "↩ Classic") : tr("✦ 新版", "✦ New look")}
      </button>
    </span>
  );
}

/** 中文 / English switch (owner 2026-12-28). Shows the language you can switch TO. */
function LangToggle() {
  return (
    <button
      onClick={() => setLang(isEn ? "zh" : "en")}
      className="text-xs opacity-60 hover:opacity-100 border border-black/10 dark:border-white/10 rounded-lg px-2.5 py-1 whitespace-nowrap"
      title={isEn ? "切换到中文" : "Switch to English"}
    >
      {isEn ? "中文" : "EN"}
    </button>
  );
}

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => (getToken() ? getUser() : null));
  const [tab, setTab] = useState<Tab>("chat");
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [style, setStyle] = useState<Style>(getInitialStyle);
  const [greenTheme, setGreenTheme] = useState<Theme>(getInitialGreenTheme);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, style, greenTheme);
  }, [theme, style, greenTheme]);

  // Pick up admin changes (feature access, admin flag) made since this session logged in.
  useEffect(() => {
    if (user) refreshMe().then((u) => u && setUser(u)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Per-member feature access (owner 2026-12-27): if the open tab isn't allowed, go to the first one that is.
  useEffect(() => {
    if (!user || canUse(user, tab)) return;
    const order: Tab[] = ["chat", "year-overview", "bazi-comprehensive", "compatibility", "daily-calendar", "personal-directions", "fengshui", "date-selection", "hexagram", "qimen"];
    setTab(order.find((t) => canUse(user, t)) ?? "members");
  }, [user, tab]);

  // 明亮/暗黑 switches the look in use: classic and 新版 each remember their own (owner 2026-12-20: 新版 bright).
  function toggleTheme() {
    (style === "green" ? setGreenTheme : setTheme)((t) => (t === "dark" ? "light" : "dark"));
  }
  function toggleStyle() {
    setStyle((x) => (x === "green" ? "classic" : "green"));
  }

  if (!user) {
    return simplify(
      <div className="min-h-full relative bg-paper text-ink dark:bg-ink dark:text-paper">
        <div className="absolute top-4 right-4">
          <ThemeToggle theme={style === "green" ? greenTheme : theme} onToggle={toggleTheme} style={style} onStyle={toggleStyle} />
        </div>
        <Login onLoggedIn={setUser} />
      </div>
    );
  }

  // 2026-12-05 owner: "mobile phone menu is kind of messy and ugly, please make it nicer and
  // structured". Below lg the header is a single compact bar (brand · current page · ☰) and the
  // tabs open in a grouped panel; lg and up keep the single-row inline nav.
  const allGroups: { title: string; items: { tab: Tab; label: string }[] }[] = [
    { title: tr("常用", "Everyday"), items: [{ tab: "chat", label: tr("问答", "Ask") }, { tab: "year-overview", label: tr("流年总览", "Year Ahead") }, { tab: "members", label: tr("家庭成员", "My People") }, ...(user.is_admin ? [{ tab: "admin" as Tab, label: tr("管理", "Admin") }] : [])] },
    { title: tr("八字命理", "Birth Chart"), items: [{ tab: "bazi-comprehensive", label: tr("八字全解", "Full Reading") }, { tab: "compatibility", label: tr("合婚判斷法", "Couple Match") }, { tab: "daily-calendar", label: tr("每日通勝", "Daily Guide") }] },
    { title: tr("風水", "Feng Shui"), items: [{ tab: "personal-directions", label: tr("個人吉方", "Best Directions") }, { tab: "house", label: tr("我的房子", "My Home") }, { tab: "fengshui", label: tr("風水鑑定", "Home Check") }, { tab: "date-selection", label: tr("擇日", "Pick a Date") }] },
    { title: tr("占卜", "Divination"), items: [{ tab: "hexagram", label: tr("易經起卦", "I Ching") }, { tab: "qimen", label: tr("奇門排盤", "Qi Men Chart") }] },
  ];
  // Only the tools this member may use (admin: all); empty groups drop out of the phone menu.
  const groups = allGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => canUse(user, i.tab)) }))
    .filter((g) => g.items.length > 0);
  const allItems = groups.flatMap((g) => g.items);
  const openTool = (t: Tab) => {
    if (canUse(user, t)) setTab(t);
  };
  // Desktop row: 问答 first, the tools, then 家庭成员/管理 at the end (the pre-2026-12-05 order).
  const desktopItems = [
    ...allItems.filter((i) => i.tab === "chat"),
    ...allItems.filter((i) => !["chat", "members", "admin"].includes(i.tab)),
    ...allItems.filter((i) => i.tab === "members" || i.tab === "admin"),
  ];
  const currentLabel = allItems.find((i) => i.tab === tab)?.label ?? "";

  function tabClass(t: Tab) {
    return (
      "text-sm px-3 py-1.5 rounded-lg whitespace-nowrap " +
      (tab === t ? "bg-white dark:bg-panel" : "opacity-60 hover:opacity-100")
    );
  }

  function selectTab(t: Tab) {
    openTool(t);
    setMenuOpen(false);
  }

  function logout() {
    clearSession();
    setUser(null);
  }

  function renderTab() {
    switch (tab) {
      case "chat":
        return <Chat onOpenTool={openTool} canOpen={(t) => canUse(user, t)} />;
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
      case "house":
        return <MyHouse />;
      case "qimen":
        return <QimenTools />;
      case "daily-calendar":
        return <DailyCalendar />;
      case "date-selection":
        // 擇日 (owner 2026-12-17: 「把择日单独做个项目，不要放在每日通胜里」) — course 基础择日学, 1-5 people.
        return <DateSelection />;
      case "year-overview":
        // 流年總覽 (owner 2026-12-26): the year page from the 通書 首頁 rules — lib/yearOverview.ts.
        return <YearOverview />;
      case "members":
        return <FamilyMembers />;
      case "admin":
        // `user` is non-null here — renderTab() is only reachable past the `if (!user)` guard above.
        return <Admin currentUser={user!} />;
    }
  }

  return simplify(
    // 问答 needs a bounded height so its message list scrolls inside the panel; iOS Safari doesn't
    // resolve h-full against a min-h-full flex parent (2026-12-05: the chat collapsed to its content
    // height on iPhone), so the chat tab gets a fixed 100dvh shell and flex sizing all the way down.
    // Other tabs keep the window-scrolling min-h-full layout (the 八字全解 mini bar relies on it).
    <div className={(tab === "chat" ? "h-[100dvh] overflow-hidden" : "min-h-full") + " bg-paper text-ink dark:bg-ink dark:text-paper flex flex-col"}>
      {/* Desktop (lg+): one row */}
      <header className="hidden lg:flex border-b border-black/10 dark:border-white/10 px-6 py-4 items-center justify-between gap-4">
        <h1 className="text-lg font-semibold whitespace-nowrap">诸葛测</h1>
        <nav className="flex gap-1">
          {desktopItems.map((i) => (
            <button key={i.tab} onClick={() => setTab(i.tab)} className={tabClass(i.tab)}>
              {i.label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="text-[10px] opacity-30 tabular-nums" title={tr(`构建时间：${__BUILD_TIME__}`, `Built ${__BUILD_TIME__}`)}>
            v{__APP_VERSION__}
          </span>
          <ThemeToggle theme={style === "green" ? greenTheme : theme} onToggle={toggleTheme} style={style} onStyle={toggleStyle} />
          <button onClick={logout} className="text-xs opacity-60 hover:opacity-100 whitespace-nowrap">
            {tr("退出登录", "Sign out")}
          </button>
        </div>
      </header>

      {/* Phone/tablet (<lg): compact bar + grouped menu panel */}
      <header className="lg:hidden sticky top-0 z-40 bg-paper/95 dark:bg-ink/95 backdrop-blur border-b border-black/10 dark:border-white/10">
        <div className="h-12 px-4 flex items-center gap-3">
          <h1 className="text-base font-semibold">诸葛测</h1>
          <span className="text-black/20 dark:text-white/20">|</span>
          <span className="text-sm flex-1 truncate">{currentLabel}</span>
          {/* 新版/经典版 switch visible on the phone bar too (owner 2026-12-20: 「an option on top, like a button」). */}
          <button
            onClick={toggleStyle}
            className={
              "text-xs rounded-lg px-2 py-1 whitespace-nowrap border " +
              (style === "green" ? "border-black/10 dark:border-white/10 opacity-70" : "border-[#3f8f6f] text-[#2f7a5c] dark:text-[#6fe0b4]")
            }
          >
            {simplify(<>{style === "green" ? tr("↩ 经典版", "↩ Classic") : tr("✦ 新版", "✦ New")}</>)}
          </button>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label={tr("菜单", "Menu")}
            aria-expanded={menuOpen}
            className="w-9 h-9 -mr-1.5 flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <span className="text-xl leading-none">{menuOpen ? "✕" : "☰"}</span>
          </button>
        </div>
        {menuOpen && (
          <>
            <div className="fixed inset-0 top-12 bg-black/20 dark:bg-black/40" onClick={() => setMenuOpen(false)} />
            <div className="absolute left-0 right-0 top-12 bg-paper dark:bg-ink border-b border-black/10 dark:border-white/10 shadow-lg px-4 pt-3 pb-4 max-h-[calc(100vh-3rem)] overflow-y-auto">
              {groups.map((g) => (
                <div key={g.title} className="mb-3">
                  <p className="text-[10px] tracking-widest opacity-40 mb-1.5 px-1">{g.title}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {g.items.map((i) => (
                      <button
                        key={i.tab}
                        onClick={() => selectTab(i.tab)}
                        className={
                          "text-sm py-2.5 rounded-lg border " +
                          (tab === i.tab
                            ? "bg-seal text-white border-seal"
                            : "bg-white dark:bg-panel border-black/10 dark:border-white/10")
                        }
                      >
                        {i.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="mt-1 pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
                <ThemeToggle theme={style === "green" ? greenTheme : theme} onToggle={toggleTheme} style={style} onStyle={toggleStyle} />
                <span className="text-[10px] opacity-30 tabular-nums">v{__APP_VERSION__}</span>
                <button onClick={logout} className="text-xs opacity-60 hover:opacity-100 border border-black/10 dark:border-white/10 rounded-lg px-2.5 py-1">
                  {tr("退出登录", "Sign out")}
                </button>
              </div>
            </div>
          </>
        )}
      </header>
      <main className={tab === "chat" ? "flex-1 min-h-0 flex flex-col" : "flex-1 min-h-0"}>
        {tab === "chat" ? <Chat onOpenTool={openTool} canOpen={(t) => canUse(user, t)} /> : <div className="h-full overflow-y-auto">{renderTab()}</div>}
      </main>
    </div>
  );
}

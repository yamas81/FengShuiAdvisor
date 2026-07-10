import { useState } from "react";
import Chat from "./components/Chat";
import Login from "./components/Login";
import PersonalDirections from "./components/PersonalDirections";
import LuckCycles from "./components/LuckCycles";
import HexagramCasting from "./components/HexagramCasting";
import FamilyMembers from "./components/FamilyMembers";
import YearlyFortune from "./components/YearlyFortune";
import { clearSession, getToken, getUser, type SessionUser } from "./lib/auth";

type Tab = "chat" | "personal-directions" | "luck-cycles" | "hexagram" | "yearly-fortune" | "members";

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => (getToken() ? getUser() : null));
  const [tab, setTab] = useState<Tab>("chat");

  if (!user) {
    return (
      <div className="min-h-full bg-paper text-ink">
        <Login onLoggedIn={setUser} />
      </div>
    );
  }

  function tabClass(t: Tab) {
    return "text-sm px-3 py-1.5 rounded-lg " + (tab === t ? "bg-ink text-paper" : "opacity-60 hover:opacity-100");
  }

  function renderTab() {
    switch (tab) {
      case "chat":
        return <Chat />;
      case "personal-directions":
        return <PersonalDirections />;
      case "luck-cycles":
        return <LuckCycles />;
      case "hexagram":
        return <HexagramCasting />;
      case "yearly-fortune":
        return <YearlyFortune />;
      case "members":
        return <FamilyMembers />;
    }
  }

  return (
    <div className="min-h-full bg-paper text-ink flex flex-col">
      <header className="border-b border-black/10 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">诸葛测</h1>
        <nav className="flex gap-1 flex-wrap">
          <button onClick={() => setTab("chat")} className={tabClass("chat")}>
            问答
          </button>
          <button onClick={() => setTab("personal-directions")} className={tabClass("personal-directions")}>
            個人吉方
          </button>
          <button onClick={() => setTab("luck-cycles")} className={tabClass("luck-cycles")}>
            流年大運
          </button>
          <button onClick={() => setTab("hexagram")} className={tabClass("hexagram")}>
            易經起卦
          </button>
          <button onClick={() => setTab("yearly-fortune")} className={tabClass("yearly-fortune")}>
            流年运势分析
          </button>
          <button onClick={() => setTab("members")} className={tabClass("members")}>
            家庭成员
          </button>
        </nav>
        <button
          onClick={() => {
            clearSession();
            setUser(null);
          }}
          className="text-xs opacity-60 hover:opacity-100"
        >
          退出登录
        </button>
      </header>
      <main className="flex-1 min-h-0">
        {tab === "chat" ? <Chat /> : <div className="h-full overflow-y-auto">{renderTab()}</div>}
      </main>
    </div>
  );
}

import { useState } from "react";
import Chat from "./components/Chat";
import Login from "./components/Login";
import { clearSession, getToken, getUser, type SessionUser } from "./lib/auth";

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(() => (getToken() ? getUser() : null));

  if (!user) {
    return (
      <div className="min-h-full bg-paper text-ink">
        <Login onLoggedIn={setUser} />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-paper text-ink flex flex-col">
      <header className="border-b border-black/10 px-6 py-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">诸葛测</h1>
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
        <Chat />
      </main>
    </div>
  );
}

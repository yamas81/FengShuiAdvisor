import { useState } from "react";
import { askChat, type Citation } from "../lib/api";

interface Message {
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
  note?: string;
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const question = input.trim();
    if (!question || loading) return;
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      const res = await askChat(question);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: res.answer ?? res.note ?? "（没有找到相关内容）",
          citations: res.citations,
          note: res.note,
        },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "请求失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full max-w-2xl mx-auto w-full">
      <div className="flex-1 overflow-y-auto px-6 py-7 space-y-5">
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={
                m.role === "user"
                  ? "bg-ink text-paper rounded-lg rounded-br-sm px-4 py-3 max-w-[85%]"
                  : "bg-white border border-black/10 rounded-lg rounded-bl-sm px-4 py-3 max-w-[85%] shadow-sm"
              }
            >
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.text}</p>
              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.citations.map((c, ci) => (
                    <span
                      key={ci}
                      className="text-xs border border-seal text-seal rounded px-2 py-0.5"
                    >
                      {c.course}
                      {c.program ? ` · ${c.program}` : ""} {c.locator ?? ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && <p className="text-sm opacity-60">思考中…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      <div className="border-t border-black/10 px-6 py-4">
        <div className="flex items-center gap-2 bg-white border border-black/10 rounded-lg px-4 py-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="问问看……例如「沙发要靠墙吗？」"
            className="flex-1 bg-transparent outline-none text-sm py-1.5"
          />
          <button
            onClick={send}
            disabled={loading}
            className="w-8 h-8 rounded bg-seal text-white grid place-items-center disabled:opacity-50"
          >
            →
          </button>
        </div>
      </div>
    </div>
  );
}

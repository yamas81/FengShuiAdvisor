import { useEffect, useState } from "react";
import {
  askChat,
  listChatThreads,
  getChatThread,
  updateChatThread,
  deleteChatThread,
  type Citation,
  type ChatThreadSummary,
} from "../lib/api";
import { simplify } from "../lib/simplify";

interface Message {
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
  note?: string;
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  return new Date(iso).toLocaleDateString();
}

export default function Chat() {
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [threadId, setThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [threadsLoading, setThreadsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  // Phones (<md): the thread list is a slide-down panel instead of a fixed 224px sidebar.
  const [listOpen, setListOpen] = useState(false);

  async function refreshThreads() {
    try {
      const res = await listChatThreads();
      setThreads(res.threads);
    } catch {
      // Thread list is a convenience sidebar — a failure here shouldn't block chatting.
    } finally {
      setThreadsLoading(false);
    }
  }

  useEffect(() => {
    refreshThreads();
  }, []);

  async function openThread(id: number) {
    setListOpen(false);
    setError(null);
    setThreadId(id);
    setMessages([]);
    try {
      const detail = await getChatThread(id);
      setMessages(detail.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "载入对话失败");
    }
  }

  function startNewThread() {
    setListOpen(false);
    setThreadId(null);
    setMessages([]);
    setError(null);
  }

  async function send() {
    const question = input.trim();
    if (!question || loading) return;
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      const res = await askChat(question, undefined, threadId ?? undefined);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: res.answer ?? res.note ?? "（没有找到相关内容）",
          citations: res.citations,
          note: res.note,
        },
      ]);
      if (res.thread_id !== threadId) setThreadId(res.thread_id);
      refreshThreads();
    } catch (e) {
      setError(e instanceof Error ? e.message : "请求失败");
    } finally {
      setLoading(false);
    }
  }

  async function toggleBookmark(t: ChatThreadSummary, e: React.MouseEvent) {
    e.stopPropagation();
    setThreads((ts) => ts.map((x) => (x.id === t.id ? { ...x, bookmarked: !x.bookmarked } : x)));
    try {
      await updateChatThread(t.id, { bookmarked: !t.bookmarked });
      refreshThreads();
    } catch {
      refreshThreads();
    }
  }

  async function removeThread(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm("删除这个对话？此操作无法复原。")) return;
    try {
      await deleteChatThread(id);
      if (threadId === id) startNewThread();
      refreshThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    }
  }

  function startRename(t: ChatThreadSummary, e: React.MouseEvent) {
    e.stopPropagation();
    setRenamingId(t.id);
    setRenameValue(t.title);
  }

  async function commitRename(id: number) {
    const title = renameValue.trim();
    setRenamingId(null);
    if (!title) return;
    setThreads((ts) => ts.map((x) => (x.id === id ? { ...x, title } : x)));
    try {
      await updateChatThread(id, { title });
    } catch {
      refreshThreads();
    }
  }

  const bookmarked = threads.filter((t) => t.bookmarked);
  const recent = threads.filter((t) => !t.bookmarked);

  function ThreadRow({ t }: { t: ChatThreadSummary }) {
    return (
      <div
        onClick={() => openThread(t.id)}
        className={
          "group flex items-center gap-1.5 px-2.5 py-2 rounded-lg cursor-pointer text-sm " +
          (t.id === threadId ? "bg-paper dark:bg-ink" : "hover:bg-paper/60 dark:hover:bg-ink/60")
        }
      >
        {renamingId === t.id ? (
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === "Enter" && commitRename(t.id)}
            onBlur={() => commitRename(t.id)}
            className="flex-1 min-w-0 bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded px-1.5 py-0.5 text-sm outline-none"
          />
        ) : (
          <span className="flex-1 min-w-0 truncate" title={`${t.title}（${relativeTime(t.updatedAt)}）`}>
            {t.title}
          </span>
        )}
        <button
          onClick={(e) => toggleBookmark(t, e)}
          className={"shrink-0 text-xs " + (t.bookmarked ? "opacity-100" : "opacity-40 md:opacity-0 md:group-hover:opacity-40 hover:!opacity-100")}
          title="收藏"
        >
          {t.bookmarked ? "★" : "☆"}
        </button>
        <button
          onClick={(e) => startRename(t, e)}
          className="shrink-0 text-xs px-1 opacity-40 md:opacity-0 md:group-hover:opacity-40 hover:!opacity-100"
          title="重新命名"
        >
          ✎
        </button>
        <button
          onClick={(e) => removeThread(t.id, e)}
          className="shrink-0 text-xs px-1 opacity-40 md:opacity-0 md:group-hover:opacity-40 hover:!opacity-100 hover:!text-seal"
          title="删除"
        >
          ✕
        </button>
      </div>
    );
  }

  const threadList = (
    <>
        {threadsLoading ? (
          <p className="text-xs opacity-50 px-2">载入中…</p>
        ) : threads.length === 0 ? (
          <p className="text-xs opacity-50 px-2">还没有对话记录</p>
        ) : (
          <div className="space-y-3">
            {bookmarked.length > 0 && (
              <div>
                <p className="text-[11px] opacity-50 px-2.5 mb-1">已收藏</p>
                <div className="space-y-0.5">
                  {bookmarked.map((t) => (
                    <ThreadRow key={t.id} t={t} />
                  ))}
                </div>
              </div>
            )}
            {recent.length > 0 && (
              <div>
                <p className="text-[11px] opacity-50 px-2.5 mb-1">最近</p>
                <div className="space-y-0.5">
                  {recent.map((t) => (
                    <ThreadRow key={t.id} t={t} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
    </>
  );

  return simplify(
    <div className="flex flex-1 min-h-0 max-w-4xl mx-auto w-full relative">
      <div className="hidden md:flex w-56 shrink-0 border-r border-black/10 dark:border-white/10 flex-col py-4 px-2 overflow-y-auto">
        <button
          onClick={startNewThread}
          className="mx-1 mb-3 text-sm bg-seal text-white rounded-lg py-2 font-medium"
        >
          ＋ 新对话
        </button>
        {threadList}
      </div>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Phone bar: new chat + history toggle */}
        <div className="md:hidden flex items-center gap-2 px-3 py-2 border-b border-black/10 dark:border-white/10">
          <button onClick={startNewThread} className="text-sm bg-seal text-white rounded-lg px-3 py-1.5 font-medium">
            ＋ 新对话
          </button>
          <button
            onClick={() => setListOpen(!listOpen)}
            className={"text-sm rounded-lg px-3 py-1.5 border " + (listOpen ? "bg-white dark:bg-panel border-gold" : "border-black/10 dark:border-white/10")}
          >
            历史记录{threads.length ? `（${threads.length}）` : ""} {listOpen ? "▴" : "▾"}
          </button>
        </div>
        {listOpen && (
          <div className="md:hidden absolute left-0 right-0 top-[3.25rem] bottom-0 z-10 bg-white dark:bg-panel px-2 py-3 overflow-y-auto">
            {threadList}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 md:px-6 md:py-7 space-y-5">
          {messages.length === 0 && !loading && (
            <p className="text-sm opacity-50 text-center mt-10">开始新的对话，或从历史记录中选择。</p>
          )}
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={
                  m.role === "user"
                    ? "bg-paper text-ink rounded-lg rounded-br-sm px-4 py-3 max-w-[85%]"
                    : "bg-white text-ink dark:bg-panel dark:text-paper border border-black/10 dark:border-white/10 rounded-lg rounded-bl-sm px-4 py-3 max-w-[85%] shadow-sm"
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

        <div className="border-t border-black/10 dark:border-white/10 px-3 py-3 md:px-6 md:py-4">
          <div className="flex items-center gap-2 bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg px-3 md:px-4 py-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="问问看……例如「沙发要靠墙吗？」"
              className="flex-1 bg-transparent text-ink dark:text-paper placeholder:text-ink/40 dark:placeholder:text-paper/40 outline-none text-base md:text-sm py-1.5 min-w-0"
            />
            <button
              onClick={send}
              disabled={loading}
              className="shrink-0 w-8 h-8 rounded bg-seal text-white grid place-items-center disabled:opacity-50"
            >
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

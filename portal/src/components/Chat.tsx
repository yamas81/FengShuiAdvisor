import { useEffect, useState } from "react";
import {
  askChat,
  listChatThreads,
  getChatThread,
  updateChatThread,
  deleteChatThread,
  listMembers,
  getChatHome,
  type Citation,
  type ChatThreadSummary,
  type ChatHome,
  type FamilyMember,
} from "../lib/api";
import { simplify } from "../lib/simplify";
import { isEn, tr } from "../lib/i18n";
import { COLOUR_EN, ELEMENT_EN } from "../lib/glossary";

// 问答 for a person (owner 2026-12-23, preview Docs/previews/chat_personal_2026-12-23.html): 「为谁问」 chips
// (default = the member marked 「这是我」, else the first), a 「今天给你」 card and chart-based suggested questions
// (worker lib/personContext.ts, fixed rules), answers split into the general part and 【对你来说】, and buttons
// to the matching tool.
type ToolTab = "personal-directions" | "bazi-comprehensive" | "daily-calendar" | "date-selection";
const SWATCH: Record<string, string> = { 木: "#3f8f4f", 火: "#c8323c", 土: "#b8873a", 金: "#e8e4dc", 水: "#1f3550" };
const COLOUR_WORD: Record<string, string> = { 木: "绿", 火: "红", 土: "黄", 金: "白", 水: "黑蓝" };
const PERSONAL_MARK = /【(?:对你来说|對你來說)】/;
// Tool buttons under an answer, by keywords in the question and answer.
const TOOL_LINKS: { tab: ToolTab; label: string; re: RegExp }[] = [
  { tab: "personal-directions", label: tr("看个人吉方", "See your best directions"), re: /方位|方向|朝|坐向|床|书桌|書桌|沙发|沙發|大门|大門|飞星|飛星|五黄|五黃|二黑|吉方|凶方|命卦|direction|facing|\bbed\b|desk|sofa|front door|flying star/i },
  { tab: "bazi-comprehensive", label: tr("看八字全解", "See your full reading"), re: /流年|大运|大運|太岁|太歲|运势|運勢|财库|財庫|用神|身强|身強|身弱|事业|事業|工作|求财|求財|五行人格|this year|luck|career|\bjob\b|money|wealth|personality/i },
  { tab: "daily-calendar", label: tr("看每日通胜", "See today's guide"), re: /今天|今日|明天|每日|颜色|顏色|穿|today|tomorrow|colou?r|wear/i },
  { tab: "date-selection", label: tr("去择日", "Pick a date"), re: /择日|擇日|搬家|入伙|入伙|开市|開市|安床|吉日|日子|move house|moving|good day|open(ing)? a (shop|business)|which date/i },
];

interface Message {
  role: "user" | "assistant";
  text: string;
  citations?: Citation[];
  note?: string;
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return tr("刚刚", "just now");
  if (mins < 60) return tr(`${mins} 分钟前`, `${mins} min ago`);
  const hours = Math.floor(mins / 60);
  if (hours < 24) return tr(`${hours} 小时前`, `${hours} h ago`);
  const days = Math.floor(hours / 24);
  if (days < 7) return tr(`${days} 天前`, days === 1 ? "yesterday" : `${days} days ago`);
  return new Date(iso).toLocaleDateString();
}

function PersonalBox({ text }: { text: string }) {
  return simplify(
    <div className="mt-3 rounded-lg border border-jade/35 bg-jade/5 px-3 py-2.5">
      <p className="text-xs font-semibold text-jade dark:text-jadeDark mb-1">{tr("对你来说", "For you")}</p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>
    </div>
  );
}

function ChatHomeView({ home, name, onAsk, onOpenTool, canOpen = () => true }: { home: ChatHome; name: string; onAsk: (q: string) => void; onOpenTool?: (t: ToolTab) => void; canOpen?: (t: ToolTab) => boolean }) {
  const t = home.today;
  // Tiles always show their facts; the link (and its 「… →」 line) only for tools this member may use.
  const go = (k: ToolTab) => (canOpen(k) ? onOpenTool?.(k) : undefined);
  const link = (k: ToolTab, label: string) => (canOpen(k) ? <span className="block text-[11px] text-gold mt-1">{label} →</span> : null);
  const tile = "text-left rounded-xl p-3 bg-paper/70 dark:bg-ink/50 border border-black/10 dark:border-white/10 hover:border-gold/70 min-w-0";
  return simplify(
    <div className="max-w-2xl mx-auto">
      <p className="text-lg md:text-xl font-bold mt-1">{tr(`${name}，`, `${name}, `)}{t.dayGood === false ? tr("今天宜低调守成", "keep a low profile today") : t.dayGood ? tr("今天有助力，可以主动一点", "today is on your side, so take the lead") : tr("今天平平，按部就班就好", "an ordinary day: just keep to your plans")}</p>
      <p className="text-xs opacity-60 mb-4">{tr(t.date.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, "$1月$2日"), new Date(t.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" }))} · {tr(`以下按${name}的八字和命卦算出`, `worked out from ${name}'s birth chart`)}</p>
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-xl p-4 g-step">
        <p className="text-[11px] tracking-widest opacity-60 font-semibold mb-2.5">{tr("今天给你", "Today for you")}</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <button className={tile} onClick={() => go("daily-calendar")}>
            <span className="block text-[11px] opacity-60">{tr("今天对你", "Your day")}</span>
            <span className={"block text-base font-bold my-0.5 " + (t.dayGood === false ? "text-seal" : t.dayGood ? "text-jade dark:text-jadeDark" : "")}>{t.dayLabel}</span>
            <span className="block text-[11px] opacity-60 leading-snug">{t.dayWhy}</span>
            {link("daily-calendar", tr("每日通胜", "Daily guide"))}
          </button>
          <button className={tile} onClick={() => go("bazi-comprehensive")}>
            <span className="block text-[11px] opacity-60">{tr("你的幸运色", "Your lucky colours")}</span>
            <span className="block text-base font-bold my-0.5">
              {t.useful.map((e) => <i key={e} className="inline-block w-3 h-3 rounded-sm mr-1 align-[-1px] border border-black/20 dark:border-white/30" style={{ background: SWATCH[e] }} />)}
              {t.useful.map((e) => (isEn ? COLOUR_EN[e] : COLOUR_WORD[e])).join(isEn ? ", " : "・")}
            </span>
            <span className="block text-[11px] opacity-60 leading-snug">{tr(`来自你的用神 ${t.useful.join("、")}`, `from the elements that help you most: ${t.useful.map((e) => ELEMENT_EN[e] ?? e).join(", ")}`)}</span>
            {link("bazi-comprehensive", tr("八字全解", "Full reading"))}
          </button>
          <button className={tile} onClick={() => go("personal-directions")}>
            <span className="block text-[11px] opacity-60">{tr("最吉方", "Your best direction")}</span>
            <span className="block text-base font-bold my-0.5 text-jade dark:text-jadeDark">{t.bestDir}</span>
            <span className="block text-[11px] opacity-60 leading-snug">{tr(`你是${t.guaName}，一生不变`, `${t.guaName}, for life`)}</span>
            {link("personal-directions", tr("个人吉方", "Best directions"))}
          </button>
          <button className={tile} onClick={() => go("personal-directions")}>
            <span className="block text-[11px] opacity-60">{tr(`${t.year} 年`, `In ${t.year}`)}</span>
            <span className="block text-base font-bold my-0.5">{tr(`中宫 ${t.centerName}`, `Centre star: ${t.centerName}`)}</span>
            <span className="block text-[11px] opacity-60 leading-snug">{tr(`五黄在${t.badStarDir}，今年少在那里久待`, `The bad-luck star sits in the ${t.badStarDir} this year, so don't linger there`)}</span>
            {link("personal-directions", tr("流年飞星", "This year's stars"))}
          </button>
        </div>
      </div>
      <p className="text-[11px] tracking-widest opacity-60 font-semibold mt-5 mb-2.5">{tr(`根据${name}的命盘，你可能想问`, `Questions you might ask, based on ${name}'s chart`)}</p>
      <div className="grid md:grid-cols-2 gap-2.5">
        {home.suggestions.map((s) => (
          <button key={s.q} onClick={() => onAsk(s.q)} className="text-left rounded-xl px-3.5 py-3 bg-white dark:bg-panel border border-black/10 dark:border-white/10 hover:border-gold/70">
            <span className="block text-sm font-semibold mb-1">{s.q}</span>
            <span className="block text-[11px] opacity-70 leading-snug"><span className="text-gold">{tr("为什么问：", "Why: ")}</span>{s.why}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const GENERAL_SUGGESTIONS = isEn
  ? ["Should the sofa have a wall behind it?", "What do 'Fu Yin' and 'Fan Yin' mean in a chart?", "My front door faces a staircase. What can I do?", "Where are this year's bad-luck stars?"]
  : ["沙发要靠墙吗？", "什么是伏吟、反吟？", "大门正对楼梯怎么化解？", "今年五黄二黑在哪个方位？"];

function GeneralHome({ onAsk, hasMembers }: { onAsk: (q: string) => void; hasMembers: boolean }) {
  return simplify(
    <div className="max-w-2xl mx-auto">
      <p className="text-lg md:text-xl font-bold mt-1">{tr("有什么想问的？", "What would you like to ask?")}</p>
      <p className="text-xs opacity-60 mb-4">
        {hasMembers ? tr("一般问题不会用到任何人的生辰。想要针对某人的回答，上面选他就好。", "General questions don't use anyone's birth details. For an answer about a particular person, pick them above.") : tr("到「家庭成员」加入你的生辰并标「这是我」，这里就会出现你今天的提醒和为你算的问题。", "Add your birth details under My People and mark them 'This is me'. You'll then see a daily note here, plus questions worked out for you.")}
      </p>
      <div className="grid md:grid-cols-2 gap-2.5">
        {GENERAL_SUGGESTIONS.map((q) => (
          <button key={q} onClick={() => onAsk(q)} className="text-left rounded-xl px-3.5 py-3 bg-white dark:bg-panel border border-black/10 dark:border-white/10 hover:border-gold/70 text-sm font-semibold">
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Chat({ onOpenTool, canOpen = () => true }: { onOpenTool?: (t: ToolTab) => void; canOpen?: (t: ToolTab) => boolean }) {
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
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [personId, setPersonId] = useState<number | null>(null);
  const [home, setHome] = useState<ChatHome | null>(null);
  const person = members.find((m) => m.id === personId) ?? null;

  useEffect(() => {
    listMembers()
      .then((ms) => {
        setMembers(ms);
        setPersonId((ms.find((m) => m.isSelf) ?? ms[0])?.id ?? null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setHome(null);
    if (personId === null) return;
    let live = true;
    getChatHome(personId).then((h) => live && setHome(h)).catch(() => {});
    return () => { live = false; };
  }, [personId]);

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
    const t = threads.find((x) => x.id === id);
    if (t) setPersonId(t.memberId ?? null);
    try {
      const detail = await getChatThread(id);
      setMessages(detail.messages);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("载入对话失败", "Couldn't load this conversation."));
    }
  }

  function startNewThread() {
    setListOpen(false);
    setThreadId(null);
    setMessages([]);
    setError(null);
  }

  async function send(preset?: string) {
    const question = (preset ?? input).trim();
    if (!question || loading) return;
    if (preset === undefined) setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", text: question }]);
    setLoading(true);
    try {
      const res = await askChat(question, undefined, threadId ?? undefined, personId);
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: res.answer ?? res.note ?? tr("（没有找到相关内容）", "(Nothing relevant found.)"),
          citations: res.citations,
          note: res.note,
        },
      ]);
      if (res.thread_id !== threadId) setThreadId(res.thread_id);
      refreshThreads();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("请求失败", "Something went wrong. Please try again."));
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
    if (!confirm(tr("删除这个对话？此操作无法复原。", "Delete this conversation? This can't be undone."))) return;
    try {
      await deleteChatThread(id);
      if (threadId === id) startNewThread();
      refreshThreads();
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("删除失败", "Couldn't delete. Please try again."));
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
            {t.memberId != null && <span className="ml-1 text-[10px] opacity-50">{members.find((m) => m.id === t.memberId)?.name}</span>}
          </span>
        )}
        <button
          onClick={(e) => toggleBookmark(t, e)}
          className={"shrink-0 text-xs " + (t.bookmarked ? "opacity-100" : "opacity-40 md:opacity-0 md:group-hover:opacity-40 hover:!opacity-100")}
          title={tr("收藏", "Bookmark")}
        >
          {t.bookmarked ? "★" : "☆"}
        </button>
        <button
          onClick={(e) => startRename(t, e)}
          className="shrink-0 text-xs px-1 opacity-40 md:opacity-0 md:group-hover:opacity-40 hover:!opacity-100"
          title={tr("重新命名", "Rename")}
        >
          ✎
        </button>
        <button
          onClick={(e) => removeThread(t.id, e)}
          className="shrink-0 text-xs px-1 opacity-40 md:opacity-0 md:group-hover:opacity-40 hover:!opacity-100 hover:!text-seal"
          title={tr("删除", "Delete")}
        >
          ✕
        </button>
      </div>
    );
  }

  const threadList = (
    <>
        {threadsLoading ? (
          <p className="text-xs opacity-50 px-2">{tr("载入中…", "Loading…")}</p>
        ) : threads.length === 0 ? (
          <p className="text-xs opacity-50 px-2">{tr("还没有对话记录", "No conversations yet")}</p>
        ) : (
          <div className="space-y-3">
            {bookmarked.length > 0 && (
              <div>
                <p className="text-[11px] opacity-50 px-2.5 mb-1">{tr("已收藏", "Bookmarked")}</p>
                <div className="space-y-0.5">
                  {bookmarked.map((t) => (
                    <ThreadRow key={t.id} t={t} />
                  ))}
                </div>
              </div>
            )}
            {recent.length > 0 && (
              <div>
                <p className="text-[11px] opacity-50 px-2.5 mb-1">{tr("最近", "Recent")}</p>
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
          {tr("＋ 新对话", "＋ New chat")}
        </button>
        {threadList}
      </div>

      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Phone bar: new chat + history toggle */}
        <div className="md:hidden flex items-center gap-2 px-3 py-2 border-b border-black/10 dark:border-white/10">
          <button onClick={startNewThread} className="text-sm bg-seal text-white rounded-lg px-3 py-1.5 font-medium">
            {tr("＋ 新对话", "＋ New chat")}
          </button>
          <button
            onClick={() => setListOpen(!listOpen)}
            className={"text-sm rounded-lg px-3 py-1.5 border " + (listOpen ? "bg-white dark:bg-panel border-gold" : "border-black/10 dark:border-white/10")}
          >
            {tr("历史记录", "History")}{threads.length ? tr(`（${threads.length}）`, ` (${threads.length})`) : ""} {listOpen ? "▴" : "▾"}
          </button>
        </div>
        {listOpen && (
          <div className="md:hidden absolute left-0 right-0 top-[3.25rem] bottom-0 z-10 bg-white dark:bg-panel px-2 py-3 overflow-y-auto">
            {threadList}
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4 md:px-6 md:py-7 space-y-5">
          {members.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 max-w-2xl mx-auto">
              <span className="text-xs opacity-60 mr-0.5">{tr("为谁问", "Asking for")}</span>
              {[...members.map((m) => ({ id: m.id as number | null, label: m.name, self: !!m.isSelf })), { id: null, label: tr("一般问题", "General question"), self: false }].map((o) => (
                <button
                  key={String(o.id)}
                  onClick={() => setPersonId(o.id)}
                  className={
                    "text-sm rounded-full px-3 py-1 border " +
                    (personId === o.id ? "border-gold bg-gold/10 font-semibold" : "border-black/10 dark:border-white/10 bg-white dark:bg-panel opacity-80 hover:opacity-100")
                  }
                >
                  {o.self && <span className="text-gold mr-1">{tr("我", "Me")}</span>}
                  {o.label}
                </button>
              ))}
            </div>
          )}
          {messages.length === 0 && !loading &&
            (person && home ? (
              <ChatHomeView home={home} name={person.name} onAsk={(q) => send(q)} onOpenTool={onOpenTool} canOpen={canOpen} />
            ) : person ? (
              <p className="text-sm opacity-50 text-center mt-10">{tr("载入中…", "Loading…")}</p>
            ) : (
              <GeneralHome onAsk={(q) => send(q)} hasMembers={members.length > 0} />
            ))}
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={
                  m.role === "user"
                    ? "bg-paper text-ink rounded-lg rounded-br-sm px-4 py-3 max-w-[85%]"
                    : "bg-white text-ink dark:bg-panel dark:text-paper border border-black/10 dark:border-white/10 rounded-lg rounded-bl-sm px-4 py-3 max-w-[85%] shadow-sm"
                }
              >
                {(() => {
                  const [general, personal] = m.role === "assistant" ? m.text.split(PERSONAL_MARK) : [m.text];
                  const ask = m.role === "assistant" ? (messages[i - 1]?.text ?? "") + m.text : "";
                  const tools = m.role === "assistant" && onOpenTool ? TOOL_LINKS.filter((t) => t.re.test(ask) && canOpen(t.tab)).slice(0, 2) : [];
                  return (
                    <>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{general.trim()}</p>
                      {personal && <PersonalBox text={personal.trim()} />}
                      {tools.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {tools.map((t) => (
                            <button key={t.tab} onClick={() => onOpenTool!(t.tab)} className="text-xs font-semibold border border-gold text-gold rounded-full px-3 py-1">
                              {t.label} →
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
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
          {loading && <p className="text-sm opacity-60">{tr("思考中…", "Thinking…")}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <div className="border-t border-black/10 dark:border-white/10 px-3 py-3 md:px-6 md:py-4">
          <div className="flex items-center gap-2 bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg px-3 md:px-4 py-2">
            {members.length > 0 && (
              <span className="shrink-0 text-xs rounded-full px-2.5 py-1 border border-gold/70 bg-gold/10 max-w-[8rem] truncate">
                {person ? tr(`为 ${person.name} 问`, `For ${person.name}`) : tr("一般问题", "General")}
              </span>
            )}
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder={person ? tr("问问看……例如「我今年适合搬家吗？」", "Ask anything, e.g. 'Is this a good year for me to move house?'") : tr("问问看……例如「沙发要靠墙吗？」", "Ask anything, e.g. 'Should the sofa have a wall behind it?'")}
              className="flex-1 bg-transparent text-ink dark:text-paper placeholder:text-ink/40 dark:placeholder:text-paper/40 outline-none text-base md:text-sm py-1.5 min-w-0"
            />
            <button
              onClick={() => send()}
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

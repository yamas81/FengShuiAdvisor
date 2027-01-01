// 奇門 page (owner 2027-01-01; layout preview Docs/previews/qimen_layout_2027-01-01.html). 時盤 by default, 日/月/年盤 as
// options; 解盤 with 问测者 (member or typed birth) + one of 16 事件, walked through the teacher's 六步骤 (盘算 策划 清局 定神
// 战略 出击); tap any symbol for a plain explanation; AI 问答 about this one chart. Every conclusion comes from the worker's
// rules (lib/qimenReading.ts); the AI only explains them.
import { useEffect, useMemo, useRef, useState } from "react";
import { getQimenTools, qimenChat, type FamilyMember, type QimenRole, type QimenMode, type QimenQuery, type QimenToolsResponse } from "../lib/api";
import { simplify } from "../lib/simplify";
import { ChatText, nextSuggestions } from "../lib/chatText";
import { currentLiuNianYear } from "../lib/liuNian";
import { pick, tr } from "../lib/i18n";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import QimenChartView, { el, roleShort, roleStyle, symKey, type Tap } from "./QimenChartView";

function nowLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
const MODES: [QimenMode, string, string][] = [["hour", "时盘", "Hour"], ["day", "日盘", "Day"], ["month", "月盘", "Month"], ["year", "年盘", "Year"]];
const TOPIC_ORDER = ["career", "business", "trade", "debt", "stock", "lawsuit", "missing", "partner", "health", "love", "pregnancy", "lost", "study", "contest", "travel", "weather"];
const TONE_CLASS = { good: "text-[#2e7d32] dark:text-[#81c784]", bad: "text-seal", info: "" } as const;
const TONE_DOT = { good: "bg-[#2e7d32] dark:bg-[#81c784]", bad: "bg-seal", info: "bg-black/30 dark:bg-white/40" } as const;
const card = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-2xl p-4";
const input = "w-full bg-paper text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal";

function TapPanel({ data, tap, onClose }: { data: QimenToolsResponse; tap: Tap; onClose: () => void }) {
  const S = data.symbols;
  const items: [string, string][] = []; // [label, symbol key]
  let title = "";
  if (tap.kind === "palace") {
    const p = data.chart.palaces[tap.n - 1];
    title = tap.n === 5 ? tr("中宫", "Centre palace") : `${p.name}${tr("宫", " palace")} · ${p.dir}`;
    if (tap.n === 5) items.push([tr("地盘干", "Lower stem"), p.earth]);
    else {
      items.push([tr("九星", "Star"), p.star], [tr("八门", "Door"), p.door], [tr("八神", "Spirit"), p.god],
        [tr("天盘干", "Upper stem"), p.heaven], ...(p.heaven2 ? [[tr("天盘干", "Upper stem"), p.heaven2] as [string, string]] : []),
        [tr("地盘干", "Lower stem"), p.earth]);
      p.marks.forEach((m) => items.push([tr("标记", "Mark"), m]));
      p.geju.forEach((g) => items.push([tr("格局", "Pattern"), g]));
    }
  } else {
    title = tap.key;
    items.push(["", tap.key]);
  }
  const roles = (data.reading?.roles ?? []).filter((r) => tap.kind === "palace" ? r.palace === tap.n : tap.palace !== undefined && r.palace === tap.palace);
  return simplify(
    <div className={card + " mt-3 border-[#c9922e]/40"}>
      <div className="flex justify-between items-center mb-2">
        <p className="text-sm font-semibold">{title}</p>
        <button type="button" onClick={onClose} className="text-xs opacity-60 hover:opacity-100">{tr("关闭 ✕", "Close ✕")}</button>
      </div>
      {roles.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {roles.map((r) => <span key={r.key} className={"text-[11px] px-2 rounded-full " + roleStyle(r.key).chip}>{pick(r.zh, r.en)}</span>)}
        </div>
      )}
      <ul className="space-y-2">
        {items.map(([lab, k], i) => {
          const s = S[symKey(k)];
          return (
            <li key={i} className="text-sm leading-relaxed">
              {lab && <span className="text-[11px] opacity-50 mr-1">{lab}</span>}
              <b className={el(k) + " mr-1"}>{k}</b>
              {s && <span className={"text-[10px] px-1.5 rounded-full mr-1 " + (s.tone === "吉" ? "bg-[#2e7d32]/10 text-[#2e7d32] dark:text-[#81c784]" : s.tone === "凶" ? "bg-seal/10 text-seal" : "bg-black/5 dark:bg-white/10")}>{s.tone}</span>}
              {s ? pick(s.zh.replace(/^[^：]*：/, ""), s.en) : <span className="opacity-50">{tr("暂无解释", "No note yet")}</span>}
              {s?.src && <span className="block text-[10px] opacity-40">{tr("術語出处：", "Terms: ")}{s.src}</span>}
            </li>
          );
        })}
      </ul>
    </div>,
  );
}

const ZHI_HOURS = ["子", "丑", "丑", "寅", "寅", "卯", "卯", "辰", "辰", "巳", "巳", "午", "午", "未", "未", "申", "申", "酉", "酉", "戌", "戌", "亥", "亥", "子"];
/** "今天 / 明天 06:59（卯时）" */
function whenLabel(dt: string): string {
  const d = new Date(dt), now = new Date();
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - day0) / 86400000);
  const day = diff === 0 ? tr("今天", "Today") : diff === 1 ? tr("明天", "Tomorrow") : dt.slice(5, 10);
  return `${day} ${dt.slice(11, 16)}${tr(`（${ZHI_HOURS[d.getHours()]}时）`, "")}`;
}

function Steps({ data, onPickTime }: { data: QimenToolsResponse; onPickTime: (dt: string) => void }) {
  const r = data.reading!;
  const [open, setOpen] = useState(0);
  const step = r.steps[open];
  const srcs = [...new Set(step.findings.map((f) => f.src).filter(Boolean))];
  return simplify(
    <div className={card}>
      <p className="text-sm font-semibold mb-3">{tr("老师的六个步骤", "The six steps")}</p>
      <div className="grid grid-cols-[repeat(6,minmax(0,1fr))] gap-1 mb-4">
        {r.steps.map((s, i) => {
          const bad = s.findings.filter((f) => f.tone === "bad").length, good = s.findings.filter((f) => f.tone === "good").length;
          return (
            <button key={s.key} type="button" onClick={() => setOpen(i)}
              className={"relative rounded-xl py-2 px-1 text-center border transition-colors " + (i === open ? "bg-gradient-to-br from-[#6b2d5c] to-[#b3261e] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/10")}>
              <span className="block text-[10px] opacity-70">{i + 1}</span>
              <span className="block text-xs sm:text-sm font-semibold">{pick(s.zh, s.en)}</span>
              <span className="flex justify-center gap-0.5 mt-1 h-1.5">
                {good > 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#4caf50]" />}
                {bad > 0 && <span className="w-1.5 h-1.5 rounded-full bg-[#e53935]" />}
              </span>
              {i < r.steps.length - 1 && <span className="hidden sm:block absolute -right-1.5 top-1/2 -translate-y-1/2 text-[10px] opacity-40 z-10">›</span>}
            </button>
          );
        })}
      </div>
      <p className="text-xs mb-3 px-3 py-2 rounded-lg bg-paper dark:bg-ink border border-black/5 dark:border-white/10"><b>{tr("这一步：", "This step: ")}</b>{pick(step.introZh, step.introEn)}</p>
      {step.findings.length === 0 ? (
        <p className="text-sm opacity-60">{tr("这一步没有特别要注意的。", "Nothing special to note at this step.")}</p>
      ) : (
        <ul className="space-y-2">
          {step.findings.map((f, i) => (
            <li key={i} className={"flex gap-2 text-sm leading-relaxed " + TONE_CLASS[f.tone]}>
              <span className={"mt-2 w-1.5 h-1.5 rounded-full shrink-0 " + TONE_DOT[f.tone]} />
              <span>{pick(f.zh, f.en)}</span>
            </li>
          ))}
        </ul>
      )}
      {step.key === "chuji" && r.times && r.times.length > 0 && (
        <div className="mt-4">
          <p className="text-xs opacity-60 mb-2">{tr("接下来 24 小时里较好的时辰。想看那个时辰的盘可以点一下，上方会出现「回到原来的盘」。", "Better hours in the next 24 hours. Tap one to see its chart; a \"back to my chart\" button appears at the top.")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {r.times.map((t, i) => (
              <button key={t.datetime} type="button" onClick={() => onPickTime(t.datetime)}
                className="text-left rounded-xl p-3 bg-gradient-to-br from-[#2e7d32]/10 to-[#c9822e]/10 border border-black/10 dark:border-white/10 hover:border-[#2e7d32]/50">
                <span className="text-[10px] opacity-60">{["①", "②", "③"][i]} {tr("推荐", "pick")}</span>
                <span className="block text-base font-semibold">{whenLabel(t.datetime)}</span>
                <span className="block text-xs opacity-70">{pick(t.zh, t.en)}</span>
                <span className="block text-[11px] text-[#2e7d32] dark:text-[#81c784] mt-1">{tr("看这个时辰的盘 ›", "See this hour's chart ›")}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {srcs.length > 0 && <p className="text-[10px] opacity-40 mt-3">{tr("術語：", "Terms: ")}{srcs.join("；")}</p>}
    </div>,
  );
}

/** 命宮分析 (owner 2027-01-01: 「how to have the 命宫分析」): computed, no AI. The 命 palace's star / door / spirit and the
 *  palace of the current ten-year age band, with the symbols' own-words meanings. */
function MingCard({ data, birth }: { data: QimenToolsResponse; birth: string }) {
  const m = data.chart.ming!;
  const by = Number(birth.slice(0, 4));
  // 干支 birth year (立春): the calendar year or the one before, whichever has the chart's year stem
  const gzYear = "甲乙丙丁戊己庚辛壬癸"[(by - 4) % 10] === data.chart.pillars.year[0] ? by : by - 1;
  const age = currentLiuNianYear() - gzYear + 1;
  const bandN = Number(Object.entries(m.ages).find(([, a]) => { const [lo, hi] = a.split("~").map(Number); return age >= lo && age <= hi; })?.[0] ?? 0);
  const sym = (k: string) => data.symbols[k];
  const block = (n: number, head: string) => {
    const p = data.chart.palaces[n - 1];
    return (
      <div className="mt-2">
        <p className="text-sm font-semibold">{head}</p>
        <p className="text-xs opacity-60 mb-1">{p.star} · {p.door}{tr("门", " door")} · {p.god}</p>
        {[p.star, p.door, p.god].map((k) => sym(k) && <p key={k} className="text-sm leading-relaxed">{pick(sym(k).zh, sym(k).en)}</p>)}
      </div>
    );
  };
  const mp = data.chart.palaces[m.palace - 1];
  return simplify(
    <div className="rounded-xl border-2 border-[#7b3a6c]/60 dark:border-[#d99ac8]/60 p-3 mb-4 relative">
      <span className="absolute -top-2.5 left-3 px-2 text-xs font-semibold bg-white dark:bg-panel text-[#7b3a6c] dark:text-[#d99ac8]">{tr("命宫分析", "Your self palace")}</span>
      {block(m.palace, tr(`命宫在${mp.name}宫（${mp.dir}）：这一宫代表你本人，看一生的底子`, `Your self palace is ${mp.dir}: it stands for you and your base`))}
      {bandN > 0 && bandN !== m.palace && block(bandN, tr(`现在 ${age} 岁，走在${data.chart.palaces[bandN - 1].name}宫（${m.ages[bandN]} 岁）这十年`, `Now age ${age}: the ten years of the ${data.chart.palaces[bandN - 1].dir} palace`))}
      {bandN === m.palace && <p className="text-sm mt-2">{tr(`现在 ${age} 岁，正好走在命宫这十年，上面说的特别明显。`, `At ${age} you are in your self palace's own ten years, so the above shows strongly.`)}</p>}
      <p className="text-[11px] opacity-60 mt-2">{tr("想看今年：到「流年总览」看「命盘 vs 流年盘」。想问得更细：在下面「问 AI」问。", "For this year, see 'birth chart vs this year' in Year overview. For more, ask the AI below.")}</p>
    </div>
  );
}

function Chat({ query, data }: { query: QimenQuery; data: QimenToolsResponse }) {
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(query);
  useEffect(() => { setMsgs([]); setErr(null); }, [key]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [msgs, busy]);
  const topicName = data.reading ? pick(data.topics[data.reading.topic].zh, data.topics[data.reading.topic].en) : "";
  const pool = data.chart.ming && !data.reading
    ? [tr("从命盘看，我的命宫说明什么？", "What does my self palace say on this birth chart?"), tr("我现在这十年走得怎样？", "How is my current ten-year stretch?"), tr("我的优点和要注意的地方？", "My strengths and what to watch?"),
      tr("下一个十年会怎样？", "What about the next ten years?"), tr("我适合做什么样的工作？", "What kind of work suits me?"), tr("感情和家庭方面要注意什么？", "What to watch in love and family?"), tr("健康方面要注意什么？", "What to watch for health?")]
    : data.reading
    ? [tr(`这件${topicName}的事，最大的机会在哪里？`, `Where is the best chance in this ${topicName} matter?`), tr("我最该小心什么？", "What should I watch out for most?"), tr("什么时候行动比较好？", "When is a better time to act?"),
      tr("我应该主动出击还是先等等？", "Should I act now or wait?"), tr("如果不顺，可以怎么补救？", "If it goes badly, what can I do?"), tr("对方（或这件事）的态度怎样？", "How is the other side leaning?")]
    : [tr("这个盘整体怎么样？", "How does this chart look overall?"), tr("哪个方位最好？", "Which direction is best?"), tr("有什么要注意的格局？", "Any patterns to watch out for?"),
      tr("这个时辰适合求财吗？", "Is this hour good for money matters?"), tr("这个时辰适合出行或谈事吗？", "Is this hour good for travel or meetings?"), tr("哪个方位要避开？", "Which direction should I avoid?")];
  const suggestions = nextSuggestions(pool, msgs.filter((m) => m.role === "user").map((m) => m.content));
  async function send(q: string) {
    const question = q.trim(); if (!question || busy) return;
    const next = [...msgs, { role: "user" as const, content: question }];
    setMsgs(next); setText(""); setBusy(true); setErr(null);
    try {
      const r = await qimenChat(query, next);
      setMsgs([...next, { role: "assistant", content: r.text }]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr("AI 暂时没有回应", "The AI didn't respond"));
    } finally { setBusy(false); }
  }
  return simplify(
    <div className={card}>
      <p className="text-sm font-semibold">{tr("问 AI：就这个盘聊聊", "Ask the AI about this chart")}</p>
      <p className="text-[11px] opacity-60 mb-3">{tr("AI 只解释上面已经算出来的结果，不会自己加新的判断。换时间或事件后会重新开始。", "The AI only explains the results above; it doesn't add its own verdicts. Changing the time or topic starts a new chat.")}</p>
      {msgs.length > 0 && (
        <div className="space-y-2 mb-3 max-h-[420px] overflow-y-auto pr-1">
          {msgs.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex"}>
              <div className={"rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap max-w-[88%] " + (m.role === "user" ? "bg-[#7b3a6c] text-white" : "bg-paper dark:bg-ink border border-black/10 dark:border-white/10")}>{m.role === "assistant" ? <ChatText text={m.content} /> : m.content}</div>
            </div>
          ))}
          {busy && <p className="text-xs opacity-60">{tr("AI 思考中…", "Thinking…")}</p>}
          <div ref={endRef} />
        </div>
      )}
      {!busy && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3 items-center">
          {msgs.length > 0 && <span className="text-[11px] opacity-60">{tr("还可以问：", "You could also ask:")}</span>}
          {suggestions.map((s) => <button key={s} type="button" onClick={() => send(s)} className="text-xs px-3 py-1.5 rounded-full border border-black/10 dark:border-white/15 hover:border-seal/50">{s}</button>)}
        </div>
      )}
      {err && <p className="text-xs text-seal mb-2">{err}</p>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("输入你的问题…", "Type your question…")} className={input} />
        <button type="submit" disabled={busy || !text.trim()} className="shrink-0 bg-seal text-white rounded-lg px-4 text-sm font-medium disabled:opacity-50">{tr("发送", "Send")}</button>
      </form>
    </div>,
  );
}

const o2 = (dt: string) => dt.slice(5, 16).replace("T", " ");

export default function QimenTools() {
  const [datetime, setDatetime] = useState(nowLocal());
  const [mode, setMode] = useState<QimenMode>("hour");
  const [topic, setTopic] = useState<string>("");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [memberName, setMemberName] = useState<string>("");
  const [data, setData] = useState<QimenToolsResponse | null>(null);
  const [query, setQuery] = useState<QimenQuery>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tap, setTap] = useState<Tap | null>(null);
  /** the question's own time while the user looks at a 出擊 hour (owner: 「how can I go back to original 盘」) */
  const [origin, setOrigin] = useState<string | null>(null);

  const birth = birthDate ? `${birthDate}T${birthTime || "12:00"}` : undefined;

  async function load(over: Partial<{ datetime: string; mode: QimenMode; topic: string; keepOrigin: boolean; birth: string | null; ming: boolean }> = {}) {
    const b = over.birth === undefined ? birth : over.birth ?? undefined;
    const q: QimenQuery = { datetime: over.datetime ?? datetime, mode: over.mode ?? mode, topic: (over.topic ?? topic) || undefined, birth_datetime: b, ...(over.ming ? { ming: true } : {}) };
    setError(null); setLoading(true);
    try {
      const r = await getQimenTools(q);
      setData(r); setQuery(q); setTap(null);
      if (!over.keepOrigin) setOrigin(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("查询失败", "Lookup failed"));
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  // a new 问测者 → redraw at once so their 年命 palace is marked (owner 2027-01-01: 「我不到我的命在哪个宫位」)
  const firstBirth = useRef(true);
  useEffect(() => {
    if (firstBirth.current) { firstBirth.current = false; return; }
    load({ birth: birth ?? null }); /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [birth]);

  function onMember(m: FamilyMember | null) {
    if (!m) { setMemberName(""); return; }
    const { date, time } = splitBirthDatetime(m.birthDatetime);
    setBirthDate(date); setBirthTime(time); setMemberName(m.name);
  }

  const reading = data?.reading ?? null;
  // owner 2027-01-01 「年命其实confuse」: a 命盤 already shows the person as 「命」, so no 年命 there
  const natal = birth && !data?.chart?.ming ? data?.natal ?? null : null;
  const natalPalace = natal && data?.chart ? data.chart.palaces[natal.palace - 1] : null;
  // before a topic is picked, still frame the asker's 年命 on the chart
  // memoised: QimenChartView re-measures on every new roles array (a fresh [] each render looped, v1.0.136)
  const chartRoles = useMemo<QimenRole[] | undefined>(() => reading?.roles
    ?? (natal ? [{ key: "person", zh: "问事的你（年命）", en: "You in this question", palace: natal.palace, symbol: natal.stem }] : undefined),
  [reading, natal]);
  const verdictTone = reading ? (reading.verdict.score >= 2 ? "good" : reading.verdict.score >= 0 ? "mid" : "bad") : "mid";

  return simplify(
    <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-5">
      {/* hero */}
      <div className="rounded-2xl px-5 py-4 text-white bg-gradient-to-br from-[#4a1838] via-[#8e2a2a] to-[#c9822e] flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-widest">{tr("奇门遁甲 · 排盘", "Qi Men Dun Jia")}</h2>
          <p className="text-xs opacity-80">{tr("转盘 · 置闰法 · 南在上", "Rotating chart · south at the top")}</p>
        </div>
        <div className="inline-flex bg-white/15 rounded-full p-1 gap-1">
          {MODES.map(([m, zh, en]) => (
            <button key={m} type="button" onClick={() => { setMode(m); load({ mode: m }); }}
              className={"px-3 sm:px-4 py-1.5 rounded-full text-sm font-medium transition-colors " + (m === mode ? "bg-white text-[#6b2d5c]" : "opacity-70 hover:opacity-100")}>{tr(zh, en)}</button>
          ))}
        </div>
        <div className="flex gap-2 items-center">
          <input type="datetime-local" value={datetime} onChange={(e) => setDatetime(e.target.value)}
            className="bg-white/90 text-ink rounded-lg px-3 py-1.5 text-sm outline-none" aria-label={tr("时间", "Time")} />
          <button type="button" onClick={() => { const n = nowLocal(); setDatetime(n); load({ datetime: n }); }} className="text-xs px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25">{tr("现在", "Now")}</button>
          <button type="button" onClick={() => load()} disabled={loading} className="text-sm px-4 py-1.5 rounded-lg bg-white text-[#6b2d5c] font-semibold disabled:opacity-60">{loading ? tr("排盘中…", "…") : tr("排盘", "Chart")}</button>
        </div>
      </div>
      {error && <p className="text-xs text-seal mt-3">{error}</p>}
      {origin && (
        <div className="mt-3 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#2e7d32]/10 border border-[#2e7d32]/30 text-sm">
          <span>{query.ming
            ? tr("你正在看命盘（出生那一刻的盘）：「命」那一宫代表这个人；每宫左下角是它管的年龄段；空亡、驿马按出生的日柱看。「命」那一宫就是命宫：用出生那天的日干在盘上找（和老师的命盘一样）。", "You're looking at a birth chart: the 'You' palace is this person; the bottom-left of each palace is the age band it covers.")
            : tr(`你正在看「出击」推荐的时辰：${whenLabel(query.datetime ?? datetime)}。`, `You're looking at a suggested hour: ${whenLabel(query.datetime ?? datetime)}.`)}</span>
          <button type="button" onClick={() => { const o = origin; setOrigin(null); setDatetime(o); load({ datetime: o }); }}
            className="px-3 py-1 rounded-lg bg-[#2e7d32] text-white text-xs font-medium">{tr(`← 回到原来的盘（${o2(origin)}）`, `← Back to my chart (${o2(origin)})`)}</button>
        </div>
      )}

      {data?.chart && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-4 mt-4">
          <div>
            <QimenChartView chart={data.chart} datetime={query.datetime ?? datetime} symbols={data.symbols}
              roles={chartRoles} links={reading?.links} tap={tap} onTap={setTap} />
            {tap && <TapPanel data={data} tap={tap} onClose={() => setTap(null)} />}
          </div>

          <div className={card + " self-start"}>
            <p className="text-base font-semibold mb-3">{tr("解盘", "Reading")}</p>
            {data.chart.ming && query.datetime && <MingCard data={data} birth={query.datetime} />}
            {/* 问测者 frame */}
            <div className="rounded-xl border-2 border-[#7b3a6c]/60 dark:border-[#d99ac8]/60 p-3 relative">
              <span className="absolute -top-2.5 left-3 px-2 text-xs font-semibold bg-white dark:bg-panel text-[#7b3a6c] dark:text-[#d99ac8]">{tr("问测者", "Who is asking")}</span>
              <MemberPicker onSelect={onMember} />
              <div className="grid grid-cols-[1fr_auto] gap-2 mt-2">
                <input type="date" value={birthDate} onChange={(e) => { setBirthDate(e.target.value); setMemberName(""); }} className={input} aria-label={tr("生日", "Birth date")} />
                <input type="time" value={birthTime} onChange={(e) => { setBirthTime(e.target.value); setMemberName(""); }} className={input + " w-[110px]"} aria-label={tr("出生时间", "Birth time")} />
              </div>
              {natal && natalPalace && (
                <div className="mt-2 rounded-lg bg-[#7b3a6c]/10 dark:bg-[#d99ac8]/10 px-3 py-2 text-sm">
                  <button type="button" onClick={() => setTap({ kind: "palace", n: natal.palace })} className="text-left underline decoration-dotted underline-offset-4">
                    {natal.hidden
                      ? tr(`年命：${natal.yearGz}年生，甲不上盘，藏在「${natal.stem}」→ 在${natalPalace.name}宫（${natalPalace.dir}）`, `Birth-year stem: born in a ${natal.yearGz} year; Jia hides under ${natal.stem} → ${natalPalace.dir} palace`)
                      : tr(`年命：${natal.yearGz}年生，看「${natal.stem}」→ 在${natalPalace.name}宫（${natalPalace.dir}）`, `Birth-year stem: born in a ${natal.yearGz} year, stem ${natal.stem} → ${natalPalace.dir} palace`)}
                  </button>
                  <p className="text-[11px] opacity-70 mt-0.5">{tr("这是「问事的盘」（按现在这个时间排），框出来的那一宫代表问事的你，用出生年的天干来找，叫年命。你一生的「命宫」要看命盘（用出生时间排的另一个盘），按下面的按钮就能看到。", "This chart is for the moment of asking; the framed palace stands for you in this question (found by your birth-year stem). Your lifelong palace is on your birth chart: press the button below.")}</p>
                  <button type="button" onClick={() => { const d = birth!.slice(0, 16); setOrigin(origin ?? datetime); setMode("hour"); setDatetime(d); load({ datetime: d, mode: "hour", ming: true, keepOrigin: true }); }}
                    className="mt-1.5 text-xs px-2.5 py-1 rounded-lg border border-[#7b3a6c]/40 dark:border-[#d99ac8]/40">{tr("排这个人的命盘（用出生时间起时盘）", "Chart this person's birth moment")}</button>
                </div>
              )}
              <p className="text-[11px] opacity-60 mt-1.5">
                {memberName ? tr(`用 ${memberName} 的生辰。`, `Using ${memberName}'s birth details.`) : tr("生辰可不填；填了会多看「你本人（年命）」和你的八字。", "Optional: with a birth date the reading also looks at you in person and your birth chart.")}
              </p>
            </div>
            {/* 事件 frame */}
            <div className="rounded-xl border-2 border-[#c9922e]/70 dark:border-[#f0c75e]/60 p-3 mt-4 relative">
              <span className="absolute -top-2.5 left-3 px-2 text-xs font-semibold bg-white dark:bg-panel text-[#a87a05] dark:text-[#f0c75e]">{tr("问测事件", "What it's about")}</span>
              <div className="grid grid-cols-4 gap-1.5 mt-1">
                {TOPIC_ORDER.filter((k) => data.topics[k]).map((k) => (
                  <button key={k} type="button" onClick={() => setTopic(k === topic ? "" : k)}
                    className={"text-[13px] py-1.5 rounded-lg border transition-colors " + (k === topic ? "bg-gradient-to-br from-[#6b2d5c] to-[#b3261e] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/10 hover:border-seal/40")}>
                    {pick(data.topics[k].zh, data.topics[k].en)}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => load()} disabled={loading || !topic}
              className="mt-4 w-full py-2.5 rounded-xl text-white font-medium bg-gradient-to-r from-[#6b2d5c] via-[#b3261e] to-[#c9822e] disabled:opacity-50">
              {loading ? tr("解读中…", "Reading…") : topic ? tr("用上面的时间起盘解读", "Read the chart for the time above") : tr("先选一个问测事件", "Pick a topic first")}
            </button>

            {reading && (
              <div className={"mt-4 rounded-xl p-3 border border-black/10 dark:border-white/10 " + (verdictTone === "good" ? "bg-gradient-to-br from-[#2e7d32]/10 to-[#c9822e]/10" : verdictTone === "bad" ? "bg-gradient-to-br from-seal/10 to-[#c9822e]/5" : "bg-gradient-to-br from-[#c9822e]/10 to-transparent")}>
                <p className="text-[11px] opacity-60">{pick(data.topics[reading.topic].zh, data.topics[reading.topic].en)} · {tr("结论", "verdict")}</p>
                <p className={"text-xl font-bold " + (verdictTone === "good" ? "text-[#2e7d32] dark:text-[#81c784]" : verdictTone === "bad" ? "text-seal" : "text-[#a87a05] dark:text-[#f0c75e]")}>{pick(reading.verdict.zh, reading.verdict.en)}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2">
                  {reading.roles.map((r) => {
                    const p = data.chart.palaces[r.palace - 1];
                    return (
                      <button key={r.key} type="button" onClick={() => setTap({ kind: "palace", n: r.palace })} className="text-left rounded-lg bg-white/70 dark:bg-black/20 p-2 text-xs">
                        <span className={"inline-block text-[10px] px-1.5 rounded-full mb-0.5 " + roleStyle(r.key).chip}>{roleShort(r)}</span>
                        <b className={"block text-sm " + el(p.name)}>{r.symbol} · {p.dir}</b>
                        {r.palace !== 5 && <span className="opacity-60">{p.door}{tr("门", "")} {p.god}</span>}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] opacity-40 mt-2">{tr("術語：本站综合评分（预测班 pp.198-288 规则逐条计分），不是讲义原文结论。", "Terms: 本站综合评分（预测班 pp.198-288 规则逐条计分）。")}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {data && reading && (
        <div className="mt-4"><Steps data={data} onPickTime={(dt) => { setOrigin(origin ?? query.datetime ?? datetime); setDatetime(dt); load({ datetime: dt, keepOrigin: true }); window.scrollTo({ top: 0, behavior: "smooth" }); }} /></div>
      )}
      {data && <div className="mt-4"><Chat query={query} data={data} /></div>}
      <p className="text-[11px] opacity-50 mt-4">{tr("每条结论只来自课程规则，由程序计算；AI 只把结论讲成白话。仅供参考。", "Every conclusion comes from the course rules, computed by the site; the AI only puts them into plain words. For reference only.")}</p>
    </div>,
  );
}

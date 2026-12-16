import { useState } from "react";
import { getDailyCalendar, type CalendarDay, type DailyCalendarResponse, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import DateSelection from "./DateSelection";
import { simplify } from "../lib/simplify";

// 每日通胜 (2026-12-09, owner: 「teacher provided services in daily calendar view, can you do the same」).
// The day types are computed by worker/src/lib/dailyCalendar.ts (rules decoded from the teacher's
// calendars). The plain-language meanings below are our own wording, not the teacher's: they say what
// the day means for this person, per the owner's 白話 rule. 干支/建除/宿/十神 sit in a separable 「术语」 line.

const TAG_PLAIN: Record<string, string> = {
  旺财: "财气旺，适合谈生意、成交、收款、处理钱的事。",
  人缘: "人和的一天，适合聚会、合作、联络感情、请人帮忙。",
  贵人: "容易遇到愿意帮你的人，适合拜访、面试、求助、谈重要的事。",
  健康: "精神和身体状态较好，适合运动、调养、做检查。",
};
const NEG_PLAIN: Record<string, string> = {
  冲: "今天和你的生肖相冲，容易有变动、摩擦或意外。宜低调，做些琐事，重要的事改天。",
  天克地冲: "今天是和你的生肖冲得最重的日子。凡事保守，避免签约、远行、冒险和大额花钱。",
  三杀: "今天对你不太顺，容易受阻或惹是非。宜守不宜攻，重要的事改天。",
  三刑: "今天容易有口角、误会或小伤，说话做事多留一步。",
};
const PING_PLAIN = "没有特别的吉凶，照常安排即可。";

// Colours (owner 2026-12-16): our own day colour (rule in worker dailyCalendar.ts, labelled 本站推算, never the
// teacher's) plus the person's fixed 用神 colours. Colour words per 五行 as in 八字全解 (奇門風水講義 十天干/八卦).
const COLOUR_WORDS: Record<string, string> = { 木: "绿、青色", 火: "红、紫色", 土: "黄、棕、咖啡色", 金: "白、粉色", 水: "黑、蓝色" };
const SWATCH: Record<string, string> = { 木: "#3f8f4f", 火: "#c8323c", 土: "#b8873a", 金: "#e8e4dc", 水: "#1f3550" };
const GEN_BY: Record<string, string> = { 火: "木", 土: "火", 金: "土", 水: "金", 木: "水" };

// 建除十二值 (owner 2026-12-16): general 通書 meanings in plain words — the course has no 擇日 rules for these, so
// they are labelled 通书一般说法. The searchable purposes map to lunar-javascript's 宜/忌 words.
const JIAN_CHU_LIST = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];
const JIAN_CHU_PLAIN: Record<string, string> = {
  建: "万事起头的日子，适合开始新计划、拜访、出行；不宜动土。",
  除: "除旧布新，适合大扫除、看病、戒掉坏习惯。",
  满: "圆满充实，适合祭祀、开市、收钱；不宜看病、动土。",
  平: "平平稳稳，适合日常事务、修整；大事不必挑这天。",
  定: "安定下来，适合签约、订婚、商议、置产；不宜诉讼、出远门。",
  执: "坚持执行，适合收账、处理既定事项；不宜搬家、开市。",
  破: "通书里诸事不宜的日子，只适合拆除旧物、看病。",
  危: "要小心的日子，不宜登高、冒险、远行；适合安静的事。",
  成: "诸事易成，适合开业、结婚、签约、入宅。",
  收: "收成的日子，适合收账、纳财、储藏；不宜开始新事。",
  开: "开通顺畅，适合开业、开工、求职、出行。",
  闭: "闭藏收敛，适合储藏、修补、休息；不宜开业、出行。",
};
const PURPOSES: { label: string; yi: string[] }[] = [
  { label: "结婚", yi: ["嫁娶"] },
  { label: "订婚／提亲", yi: ["纳采", "订盟"] },
  { label: "开业", yi: ["开市"] },
  { label: "签约／交易", yi: ["立券", "交易"] },
  { label: "收款／纳财", yi: ["纳财"] },
  { label: "搬家／入宅", yi: ["入宅", "移徙"] },
  { label: "出行", yi: ["出行"] },
  { label: "动土／装修", yi: ["动土", "修造"] },
  { label: "安床", yi: ["安床"] },
  { label: "看病", yi: ["求医", "治病"] },
  { label: "理发", yi: ["理发"] },
  { label: "祭祀／祈福", yi: ["祭祀", "祈福"] },
];

function Swatch({ el }: { el: string }) {
  return <span className="inline-block w-3 h-3 rounded-full border border-black/20 dark:border-white/30 align-[-1px] mr-1" style={{ background: SWATCH[el] }} />;
}
const SHORT: Record<string, string> = { 旺财: "财", 人缘: "缘", 贵人: "贵", 健康: "康", 冲: "冲", 天克地冲: "克冲", 三杀: "杀", 三刑: "刑" };
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

function shortLabel(d: CalendarDay) {
  if (d.type.negative) return SHORT[d.type.negative];
  return d.type.tags.map((t) => SHORT[t]).join("") || "平";
}
function tone(d: CalendarDay) {
  if (d.type.negative) return "bg-seal/10 text-seal";
  if (d.type.tags.length) return "bg-jade/10 text-jade dark:text-jadeDark";
  return "opacity-50";
}
function todayStr() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

// ---- .ics (RFC 5545): all-day events, text escaped, lines folded at 75 octets ----
function icsEscape(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
function icsFold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let limit = 75;
  for (const ch of line) {
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = " " + ch;
      limit = 75;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
}
function dayMeaning(d: CalendarDay) {
  if (d.type.negative) return NEG_PLAIN[d.type.negative];
  return d.type.tags.length ? d.type.tags.map((t) => TAG_PLAIN[t]).join("") : PING_PLAIN;
}
export function buildIcs(year: number, days: CalendarDay[], useful: string[] = []) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//zhugece//daily-tongsheng//ZH", "CALSCALE:GREGORIAN", `X-WR-CALNAME:每日通胜 ${year}`];
  for (const d of days) {
    const ymd = d.date.replace(/-/g, "");
    const next = new Date(Date.UTC(+d.date.slice(0, 4), +d.date.slice(5, 7) - 1, +d.date.slice(8, 10) + 1));
    const end = next.toISOString().slice(0, 10).replace(/-/g, "");
    const desc = [
      `本命${d.type.label}：${dayMeaning(d)}`,
      `适合：${d.suitable.join("，") || "-"}`,
      `不适合：${d.unsuitable.join("，") || "-"}`,
      `今日颜色（本站推算）：大吉 ${COLOUR_WORDS[d.colours.best]}；次吉 ${COLOUR_WORDS[d.colours.second]}；小吉 ${COLOUR_WORDS[d.colours.third]}`,
      ...(useful.length ? [`你的用神颜色：${useful.map((e) => COLOUR_WORDS[e]).join("；")}`] : []),
      `${d.jianChu}日（${d.huangDao ? "黄道" : "黑道"}）：${JIAN_CHU_PLAIN[d.jianChu]}`,
      `通书吉时：${d.goodHours.map((h) => `${h.zhi}时 ${h.range}`).join("，") || "无"}`,
      `喜神 ${d.directions.xi}　财神 ${d.directions.cai}　贵神 ${d.directions.gui}`,
      `农历${d.lunar}${d.jieQi ? "（" + d.jieQi + "）" : ""}　${d.yearGz}年 ${d.monthGz}月 ${d.dayGz}日　${d.jianChu}日・${d.xiu}宿`,
    ].join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ymd}-tongsheng@fs.stsys.co`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `DTEND;VALUE=DATE:${end}`,
      icsFold(`SUMMARY:${icsEscape(`本命${d.type.label} · ${d.lunar}`)}`),
      icsFold(`DESCRIPTION:${icsEscape(desc)}`),
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

function DayColours({ d, useful }: { d: CalendarDay; useful: string[] }) {
  const rows: [string, string][] = [["大吉", d.colours.best], ["次吉", d.colours.second], ["小吉", d.colours.third]];
  return (
    <div className="grid sm:grid-cols-2 gap-3 text-sm">
      <div className="border border-black/10 dark:border-white/10 rounded-lg p-3">
        <p className="text-xs opacity-60 mb-1">今日颜色</p>
        {rows.map(([k, el]) => (
          <p key={k}>
            <span className="text-xs opacity-60 mr-1.5">{k}</span>
            <Swatch el={el} />
            {COLOUR_WORDS[el]}
          </p>
        ))}
        <p className="text-[10px] opacity-50 mt-1.5">当天的五行，跟个人无关</p>
      </div>
      {useful.length > 0 && (
        <div className="border border-jade/30 bg-jade/5 rounded-lg p-3">
          <p className="text-xs opacity-60 mb-1">你的用神颜色（每天都适用）</p>
          {useful.map((el) => (
            <p key={el}>
              <Swatch el={el} />
              {COLOUR_WORDS[el]}
            </p>
          ))}
          <p className="text-[10px] opacity-50 mt-1.5">对你本人最有帮助的颜色。重要场合两者都可以搭配，以用神颜色为主。</p>
        </div>
      )}
    </div>
  );
}

function DayDetail({ d, useful }: { d: CalendarDay; useful: string[] }) {
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <p className="text-sm font-medium">
          {+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日 星期{WEEK[d.weekday]}
          <span className="opacity-60 font-normal">　农历{d.lunar}{d.jieQi && `・${d.jieQi}`}</span>
        </p>
        <span className={"text-sm px-2.5 py-0.5 rounded-full " + tone(d)}>本命{d.type.label}</span>
      </div>
      <p className="text-sm leading-relaxed">{dayMeaning(d)}</p>
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs opacity-60 mb-0.5">适合</p>
          <p>{d.suitable.join("、") || "-"}</p>
        </div>
        <div>
          <p className="text-xs opacity-60 mb-0.5">不适合</p>
          <p>{d.unsuitable.join("、") || "-"}</p>
        </div>
      </div>
      <DayColours d={d} useful={useful} />
      <div className="border border-black/10 dark:border-white/10 rounded-lg p-3 text-sm space-y-1.5">
        <p>
          <span className="font-medium">{d.jianChu}日</span>
          <span className={"ml-2 text-xs px-1.5 py-0.5 rounded " + (d.huangDao ? "bg-jade/10 text-jade dark:text-jadeDark" : "bg-black/5 dark:bg-white/10 opacity-70")}>
            {d.huangDao ? "黄道吉日" : "黑道日"}
          </span>
        </p>
        <p className="leading-relaxed">{JIAN_CHU_PLAIN[d.jianChu]}</p>
        <p>
          <span className="text-xs opacity-60 mr-1.5">吉时</span>
          {d.goodHours.length ? d.goodHours.map((h) => `${h.zhi}时 ${h.range}`).join("、") : "今天没有合适的黄道时辰"}
        </p>
        <p className="text-[10px] opacity-50">通书一般说法（建除、黄道）；吉时已去掉和你生肖相冲的时辰，不是老师通胜里的个人吉时</p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        {[["喜神", d.directions.xi], ["财神", d.directions.cai], ["贵神", d.directions.gui]].map(([k, v]) => (
          <div key={k} className="border border-black/10 dark:border-white/10 rounded-lg py-2">
            <p className="text-[10px] opacity-60">{k}方位</p>
            <p>{v}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] opacity-50">
        术语：{d.yearGz}年 {d.monthGz}月 {d.dayGz}日・{d.jianChu}日・{d.xiu}宿・值神{d.tianShen}・日干为你的{d.shiShen}・今日颜色＝日支{d.dayGz[1]}属{d.colours.second}，{GEN_BY[d.colours.best]}生{d.colours.best}{useful.length > 0 && `・用神${useful.join("")}`}
      </p>
    </div>
  );
}

// 找良辰吉日 (owner 2026-12-16): filter the coming months by purpose (通书 宜, and not in 忌), 建除, 黄道 and the
// person's 本命 day type. 本命 冲/三杀/三刑 days are always left out. Runs in the browser over the year data.
function shortDates(days: CalendarDay[]) {
  const s = days.slice(0, 6).map((d) => `${+d.date.slice(5, 7)}/${+d.date.slice(8, 10)}`).join("、");
  return days.length > 6 ? s + "…" : s;
}

function GoodDaySearch({ fetchYear, onPick }: { fetchYear: (y: number) => Promise<CalendarDay[]>; onPick: (date: string) => void }) {
  const [months, setMonths] = useState(3);
  const [purpose, setPurpose] = useState(-1);
  const [jianChu, setJianChu] = useState<string[]>([]);
  const [huangDaoOnly, setHuangDaoOnly] = useState(true);
  const [benMingOnly, setBenMingOnly] = useState(false);
  const [found, setFound] = useState<CalendarDay[] | null>(null);
  // Days that match range + purpose + 建除 but were dropped by the other filters, so 0 results can be explained.
  const [dropped, setDropped] = useState<{ neg: CalendarDay[]; hei: CalendarDay[]; ping: CalendarDay[] }>({ neg: [], hei: [], ping: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function search() {
    setBusy(true);
    setErr(null);
    try {
      const start = todayStr();
      const t = new Date();
      const endD = new Date(t.getFullYear(), t.getMonth() + months, t.getDate());
      const end = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, "0")}-${String(endD.getDate()).padStart(2, "0")}`;
      const years = [...new Set([t.getFullYear(), endD.getFullYear()])];
      const all = (await Promise.all(years.map(fetchYear))).flat();
      const p = purpose >= 0 ? PURPOSES[purpose] : null;
      // Purpose match uses the 通書 宜 (on 冲/三杀/三刑 days `suitable` is the fixed bad-day list, but those are dropped anyway).
      const base = all.filter(
        (d) =>
          d.date >= start &&
          d.date < end &&
          (jianChu.length === 0 || jianChu.includes(d.jianChu)) &&
          (!p || d.type.negative || (p.yi.some((y) => d.suitable.includes(y)) && !p.yi.some((y) => d.unsuitable.includes(y))))
      );
      const neg = base.filter((d) => d.type.negative);
      const hei = base.filter((d) => !d.type.negative && huangDaoOnly && !d.huangDao);
      const ping = base.filter((d) => !d.type.negative && (!huangDaoOnly || d.huangDao) && benMingOnly && d.type.tags.length === 0);
      setDropped({ neg, hei, ping });
      setFound(base.filter((d) => !d.type.negative && (!huangDaoOnly || d.huangDao) && (!benMingOnly || d.type.tags.length > 0)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "搜索失败");
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean) => "px-2 py-1 rounded-lg text-xs border " + (on ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10");
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
      <div>
        <p className="text-sm font-medium">找良辰吉日</p>
        <p className="text-xs opacity-60">按用途、建除和黄道挑日子；和你生肖相冲、三杀、三刑的日子会自动排除。</p>
      </div>
      <div>
        <p className="text-xs opacity-60 mb-1">用途</p>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setPurpose(-1)} className={chip(purpose === -1)}>不限</button>
          {PURPOSES.map((p, i) => (
            <button key={p.label} onClick={() => setPurpose(i)} className={chip(purpose === i)}>{p.label}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs opacity-60 mb-1">建除（可多选，不选＝不限）</p>
        <div className="flex flex-wrap gap-1.5">
          {JIAN_CHU_LIST.map((j) => (
            <button
              key={j}
              onClick={() => setJianChu((cur) => (cur.includes(j) ? cur.filter((x) => x !== j) : [...cur, j]))}
              className={chip(jianChu.includes(j)) + " w-9"}
            >
              {j}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm items-center">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={huangDaoOnly} onChange={(e) => setHuangDaoOnly(e.target.checked)} />
          只要黄道吉日
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={benMingOnly} onChange={(e) => setBenMingOnly(e.target.checked)} />
          只要对你本命也吉的日子（财・缘・贵・康）
        </label>
        <label className="flex items-center gap-1.5">
          范围
          <select
            value={months}
            onChange={(e) => setMonths(+e.target.value)}
            className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1 text-sm"
          >
            {[1, 3, 6, 12].map((m) => (
              <option key={m} value={m}>未来{m}个月</option>
            ))}
          </select>
        </label>
      </div>
      {err && <p className="text-xs text-red-600">{err}</p>}
      <button onClick={search} disabled={busy} className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50">
        {busy ? "搜索中…" : "搜索"}
      </button>
      {found && (
        <div className="space-y-1.5">
          <p className="text-xs opacity-60">找到 {found.length} 天{found.length > 60 ? "（只列出前 60 天，可加条件缩小范围）" : ""}{found.length > 0 && "　点一天看详情"}</p>
          {(dropped.hei.length > 0 || dropped.neg.length > 0 || dropped.ping.length > 0) && (
            <p className="text-xs opacity-70 leading-relaxed">
              另有：
              {[
                dropped.hei.length > 0 && `${dropped.hei.length} 天是黑道日（${shortDates(dropped.hei)}），取消「只要黄道吉日」就会列出`,
                dropped.ping.length > 0 && `${dropped.ping.length} 天对你本命是平日（${shortDates(dropped.ping)}）`,
                dropped.neg.length > 0 && `${dropped.neg.length} 天和你生肖相冲、三杀或三刑（${shortDates(dropped.neg)}），不建议用`,
              ]
                .filter(Boolean)
                .join("；")}
              。
            </p>
          )}
          {found.slice(0, 60).map((d) => (
            <button
              key={d.date}
              onClick={() => onPick(d.date)}
              className="w-full text-left border border-black/10 dark:border-white/10 hover:border-seal rounded-lg px-3 py-2 text-sm flex flex-wrap items-center gap-x-3 gap-y-1"
            >
              <span className="font-medium">
                {+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日 星期{WEEK[d.weekday]}
              </span>
              <span className="text-xs opacity-60">农历{d.lunar}</span>
              <span className={"text-xs px-1.5 py-0.5 rounded " + tone(d)}>本命{d.type.label}</span>
              <span className={"text-xs " + (d.huangDao ? "text-gold" : "opacity-60")}>{d.jianChu}日・{d.huangDao ? "黄道" : "黑道"}</span>
              <span className="text-xs opacity-60">吉时 {d.goodHours.map((h) => h.zhi).join("") || "-"}</span>
            </button>
          ))}
        </div>
      )}
      <p className="text-[10px] opacity-50">用途、建除、黄道是通书一般说法；本命吉凶按老师的规则计算。</p>
    </div>
  );
}

export default function DailyCalendar() {
  const now = new Date();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [twinSecond, setTwinSecond] = useState(false);
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [result, setResult] = useState<DailyCalendarResponse | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [icsLoading, setIcsLoading] = useState(false);

  async function load(y: number, m: number, selectDate?: string) {
    if (!date) {
      setError("请输入出生日期");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const r = await getDailyCalendar(`${date}T${time}:00`, gender === "male", twinSecond, y, m);
      setResult(r);
      setYear(y);
      setMonth(m);
      const t = todayStr();
      setSelected(selectDate ?? (r.days.some((d) => d.date === t) ? t : r.days[0]?.date ?? null));
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  function shift(delta: number) {
    const idx = year * 12 + (month - 1) + delta;
    load(Math.floor(idx / 12), (idx % 12) + 1);
  }

  async function downloadIcs() {
    setIcsLoading(true);
    setError(null);
    try {
      const r = await getDailyCalendar(`${date}T${time}:00`, gender === "male", twinSecond, year);
      const blob = new Blob([buildIcs(year, r.days, r.usefulElements ?? [])], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `每日通胜-${year}.ics`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "下载失败");
    } finally {
      setIcsLoading(false);
    }
  }

  // Year data for 找良辰吉日, cached per birth input and year.
  const [yearCache, setYearCache] = useState<Record<string, CalendarDay[]>>({});
  async function fetchYear(y: number) {
    const key = `${date}T${time}|${gender}|${twinSecond}|${y}`;
    if (yearCache[key]) return yearCache[key];
    const r = await getDailyCalendar(`${date}T${time}:00`, gender === "male", twinSecond, y);
    setYearCache((c) => ({ ...c, [key]: r.days }));
    return r.days;
  }
  function pickDay(d: string) {
    load(+d.slice(0, 4), +d.slice(5, 7), d).then(() => document.getElementById("tongsheng-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
    setTwinSecond(!!member.isTwinSecond);
    setResult(null);
  }

  const first = result?.days[0];
  const blanks = first ? first.weekday : 0;
  const sel = result?.days.find((d) => d.date === selected);
  const today = todayStr();

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">每日通胜</h2>
      <p className="text-xs opacity-60 mb-6">按你的生辰，看每天对你是吉是凶、适合做什么，也可下载全年日历到手机。</p>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
        <MemberPicker onSelect={handleMemberSelect} />
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生时间</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs opacity-60 mb-1">性别</label>
          <div className="flex gap-2">
            {(["male", "female"] as const).map((g) => (
              <button
                key={g}
                onClick={() => setGender(g)}
                className={"flex-1 rounded-lg py-2 text-sm border " + (gender === g ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")}
              >
                {g === "male" ? "男" : "女"}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <button
          onClick={() => load(year, month)}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading && !result ? "计算中…" : "查看日历"}
        </button>
      </div>

      {result && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <button onClick={() => shift(-1)} disabled={loading} className="w-9 h-9 rounded-lg border border-black/10 dark:border-white/10 disabled:opacity-40" aria-label="上个月">‹</button>
            <p className="text-sm font-medium">{year}年{month}月{loading && <span className="opacity-50 font-normal">　…</span>}</p>
            <button onClick={() => shift(1)} disabled={loading} className="w-9 h-9 rounded-lg border border-black/10 dark:border-white/10 disabled:opacity-40" aria-label="下个月">›</button>
          </div>

          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-2 sm:p-3">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] opacity-50 mb-1">
              {WEEK.map((w) => <div key={w}>{w}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: blanks }).map((_, i) => <div key={"b" + i} />)}
              {result.days.map((d) => (
                <button
                  key={d.date}
                  onClick={() => setSelected(d.date)}
                  className={
                    "rounded-lg py-1.5 flex flex-col items-center gap-0.5 border " +
                    (d.date === selected ? "border-seal" : d.date === today ? "border-black/30 dark:border-white/30" : "border-transparent hover:border-black/10 dark:hover:border-white/10")
                  }
                >
                  <span className="text-sm leading-none">{+d.date.slice(8, 10)}</span>
                  <span className="text-[9px] opacity-50 leading-none">{d.jieQi || d.lunar.slice(-2)}</span>
                  <span className={"text-[10px] leading-none px-1 py-0.5 rounded " + tone(d)}>{shortLabel(d)}</span>
                  <span className={"text-[9px] leading-none " + (d.huangDao ? "text-gold" : "opacity-40")}>{d.jianChu}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] opacity-50 mt-2 px-1">
              <span className="text-jade dark:text-jadeDark">绿＝吉</span>（财 旺财・缘 人缘・贵 贵人・康 健康）　<span className="text-seal">红＝要小心</span>（冲・克冲・杀・刑）　点日子看详情
              <br />
              底下小字＝建除（<span className="text-gold">金色＝黄道日</span>，灰色＝黑道日）
            </p>
          </div>

          {sel && (
            <div id="tongsheng-detail" className="scroll-mt-4">
              <DayDetail d={sel} useful={result.usefulElements ?? []} />
            </div>
          )}

          <button
            onClick={downloadIcs}
            disabled={icsLoading}
            className="w-full border border-black/10 dark:border-white/10 rounded-lg py-2.5 text-sm disabled:opacity-50"
          >
            {icsLoading ? "准备中…" : `下载${year}年全年日历（.ics，可导入手机日历）`}
          </button>

          <GoodDaySearch fetchYear={fetchYear} onPick={pickDay} />
        </div>
      )}

      <div className="mt-6">
        <DateSelection firstPerson={date ? { date, time } : undefined} />
      </div>
    </div>
  );
}

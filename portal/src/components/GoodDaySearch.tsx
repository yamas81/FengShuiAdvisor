import { useState } from "react";
import { getDailyCalendar, type CalendarDay, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { DayDetail, WEEK, todayStr, tone } from "./DailyCalendar";
import { simplify } from "../lib/simplify";

// 找良辰吉日 (owner 2026-12-16; moved from 每日通勝 to the 擇日 tab, owner 2026-12-20): filter the coming months by
// purpose (通书 宜, and not in 忌), 建除, 黄道 and the person's 本命 day type. 本命 冲/三杀/三刑 days are always left
// out. Runs in the browser over the year data from /api/tools/daily-calendar; tapping a result opens that day's
// detail (the same DayDetail as 每日通勝) under it.

const JIAN_CHU_LIST = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];
// The searchable purposes map to lunar-javascript's 宜/忌 words.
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

function shortDates(days: CalendarDay[]) {
  const s = days.slice(0, 6).map((d) => `${+d.date.slice(5, 7)}/${+d.date.slice(8, 10)}`).join("、");
  return days.length > 6 ? s + "…" : s;
}

export default function GoodDaySearch() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [twinSecond, setTwinSecond] = useState(false);
  const [months, setMonths] = useState(3);
  const [purpose, setPurpose] = useState(-1);
  const [jianChu, setJianChu] = useState<string[]>([]);
  const [huangDaoOnly, setHuangDaoOnly] = useState(true);
  const [benMingOnly, setBenMingOnly] = useState(false);
  const [found, setFound] = useState<CalendarDay[] | null>(null);
  const [useful, setUseful] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  // Days that match range + purpose + 建除 but were dropped by the other filters, so 0 results can be explained.
  const [dropped, setDropped] = useState<{ neg: CalendarDay[]; hei: CalendarDay[]; ping: CalendarDay[] }>({ neg: [], hei: [], ping: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Year data, cached per birth input and year.
  const [yearCache, setYearCache] = useState<Record<string, { days: CalendarDay[]; useful: string[] }>>({});

  async function fetchYear(y: number) {
    const key = `${date}T${time}|${gender}|${twinSecond}|${y}`;
    if (yearCache[key]) return yearCache[key];
    const r = await getDailyCalendar(`${date}T${time}:00`, gender === "male", twinSecond, y);
    const v = { days: r.days, useful: r.usefulElements ?? [] };
    setYearCache((c) => ({ ...c, [key]: v }));
    return v;
  }

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
    setTwinSecond(!!member.isTwinSecond);
    setFound(null);
  }

  async function search() {
    if (!date) {
      setErr("请输入出生日期");
      return;
    }
    setBusy(true);
    setErr(null);
    setOpen(null);
    try {
      const start = todayStr();
      const t = new Date();
      const endD = new Date(t.getFullYear(), t.getMonth() + months, t.getDate());
      const end = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, "0")}-${String(endD.getDate()).padStart(2, "0")}`;
      const years = [...new Set([t.getFullYear(), endD.getFullYear()])];
      const res = await Promise.all(years.map(fetchYear));
      const all = res.flatMap((r) => r.days);
      setUseful(res[0]?.useful ?? []);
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
  const inputCls = "w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal";
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
      <div>
        <p className="text-sm font-medium">找良辰吉日</p>
        <p className="text-xs opacity-60">一个人、任何用途：按用途、建除和黄道挑日子；和你生肖相冲、三杀、三刑的日子会自动排除。</p>
      </div>
      <MemberPicker onSelect={handleMemberSelect} />
      <div className="flex gap-3">
        <div className="flex-1">
          <label className="block text-xs opacity-60 mb-1">出生日期</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </div>
        <div className="flex-1">
          <label className="block text-xs opacity-60 mb-1">出生时间</label>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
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
            <div key={d.date} className="space-y-1.5">
              <button
                onClick={() => setOpen((o) => (o === d.date ? null : d.date))}
                className={
                  "w-full text-left border rounded-lg px-3 py-2 text-sm flex flex-wrap items-center gap-x-3 gap-y-1 " +
                  (open === d.date ? "border-seal" : "border-black/10 dark:border-white/10 hover:border-seal")
                }
              >
                <span className="font-medium">
                  {+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日 星期{WEEK[d.weekday]}
                </span>
                <span className="text-xs opacity-60">农历{d.lunar}</span>
                <span className={"text-xs px-1.5 py-0.5 rounded " + tone(d)}>本命{d.type.label}</span>
                <span className={"text-xs " + (d.huangDao ? "text-gold" : "opacity-60")}>{d.jianChu}日・{d.huangDao ? "黄道" : "黑道"}</span>
                <span className="text-xs opacity-60">吉时 {d.goodHours.map((h) => h.zhi).join("") || "-"}</span>
              </button>
              {open === d.date && <DayDetail d={d} useful={useful} />}
            </div>
          ))}
        </div>
      )}
      <p className="text-[10px] opacity-50">用途、建除、黄道是通书一般说法；本命吉凶按老师的规则计算。</p>
    </div>
  );
}

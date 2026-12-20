import { useState } from "react";
import { getDailyCalendar, type CalendarDay, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { DayDetail, WEEK, todayStr, tone } from "./DailyCalendar";
import { simplify } from "../lib/simplify";

// 找良辰吉日 (owner 2026-12-16; moved from 每日通勝 to the 擇日 tab, owner 2026-12-20; 1-5 people, owner 2026-12-20):
// filter the coming months by purpose (通书 宜, and not in 忌), 建除, 黄道 and each person's 本命 day type. A day that is
// 冲/三杀/三刑 for ANY person is always left out; 「本命也吉」 means good for EVERY person; 吉时 = the 黄道 hours that
// clash nobody (each person's goodHours already drops the hour clashing their 年支, so take the intersection).
// Runs in the browser over each person's year data from /api/tools/daily-calendar (gender does not affect it);
// tapping a result opens that day's detail (the same DayDetail as 每日通勝), one tab per person.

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

function shortDates(dates: string[]) {
  const s = dates.slice(0, 6).map((d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`).join("、");
  return dates.length > 6 ? s + "…" : s;
}

interface Person {
  label: string;
  date: string;
  time: string;
  isMale: boolean;
  twin: boolean;
}
const blank = (i: number): Person => ({ label: `第${i + 1}位`, date: "", time: "12:00", isMale: true, twin: false });

/** One date, with each person's version of that day (same order as people). */
interface Hit {
  date: string;
  days: CalendarDay[];
  hours: CalendarDay["goodHours"];
}

export default function GoodDaySearch() {
  const [people, setPeople] = useState<Person[]>([blank(0)]);
  const [months, setMonths] = useState(3);
  const [purpose, setPurpose] = useState(-1);
  const [jianChu, setJianChu] = useState<string[]>([]);
  const [huangDaoOnly, setHuangDaoOnly] = useState(true);
  const [benMingOnly, setBenMingOnly] = useState(false);
  const [found, setFound] = useState<Hit[] | null>(null);
  const [labels, setLabels] = useState<string[]>([]);
  const [useful, setUseful] = useState<string[][]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [openWho, setOpenWho] = useState(0);
  // Days that match range + purpose + 建除 but were dropped by the other filters, so 0 results can be explained.
  const [dropped, setDropped] = useState<{ neg: Hit[]; hei: Hit[]; ping: Hit[] }>({ neg: [], hei: [], ping: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Year data, cached per birth input and year.
  const [yearCache, setYearCache] = useState<Record<string, { days: CalendarDay[]; useful: string[] }>>({});

  const update = (i: number, patch: Partial<Person>) => setPeople((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  async function fetchYear(p: Person, y: number) {
    const key = `${p.date}T${p.time}|${p.twin}|${y}`;
    if (yearCache[key]) return yearCache[key];
    const r = await getDailyCalendar(`${p.date}T${p.time}:00`, p.isMale, p.twin, y);
    const v = { days: r.days, useful: r.usefulElements ?? [] };
    setYearCache((c) => ({ ...c, [key]: v }));
    return v;
  }

  async function search() {
    if (people.some((p) => !p.date)) {
      setErr(people.length > 1 ? "请输入每一位的出生日期" : "请输入出生日期");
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
      const perPerson = await Promise.all(people.map((p) => Promise.all(years.map((y) => fetchYear(p, y)))));
      const maps = perPerson.map((rs) => new Map(rs.flatMap((r) => r.days).map((d) => [d.date, d] as const)));
      setUseful(perPerson.map((rs) => rs[0]?.useful ?? []));
      setLabels(people.map((p) => p.label));
      const p = purpose >= 0 ? PURPOSES[purpose] : null;
      // The general 通書 fields (宜忌, 建除, 黄道) are the same for everyone; take them from the first person's day.
      // Purpose match uses the 通書 宜 (on 冲/三杀/三刑 days `suitable` is the fixed bad-day list, but those are dropped anyway).
      const base: Hit[] = [];
      for (const d0 of maps[0].values()) {
        if (d0.date < start || d0.date >= end) continue;
        if (jianChu.length && !jianChu.includes(d0.jianChu)) continue;
        const days = maps.map((m) => m.get(d0.date)!);
        const anyNeg = days.some((d) => d.type.negative);
        const yiSrc = days.find((d) => !d.type.negative);
        if (p && yiSrc && !(p.yi.some((y) => yiSrc.suitable.includes(y)) && !p.yi.some((y) => yiSrc.unsuitable.includes(y)))) continue;
        if (p && !yiSrc && !anyNeg) continue;
        const hours = d0.goodHours.filter((h) => days.every((d) => d.goodHours.some((x) => x.zhi === h.zhi)));
        base.push({ date: d0.date, days, hours });
      }
      const neg = base.filter((h) => h.days.some((d) => d.type.negative));
      const ok = base.filter((h) => !h.days.some((d) => d.type.negative));
      const hei = ok.filter((h) => huangDaoOnly && !h.days[0].huangDao);
      const ping = ok.filter((h) => (!huangDaoOnly || h.days[0].huangDao) && benMingOnly && h.days.some((d) => d.type.tags.length === 0));
      setDropped({ neg, hei, ping });
      setFound(ok.filter((h) => (!huangDaoOnly || h.days[0].huangDao) && (!benMingOnly || h.days.every((d) => d.type.tags.length > 0))));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "搜索失败");
    } finally {
      setBusy(false);
    }
  }

  const multi = labels.length > 1;
  const you = people.length > 1 ? "任何一位" : "你";
  const chip = (on: boolean) => "px-2 py-1 rounded-lg text-xs border " + (on ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10");
  const inputCls = "w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-seal";
  const negWho = (h: Hit) => h.days.map((d, i) => (d.type.negative ? labels[i] : null)).filter(Boolean).join("、");
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
      <div>
        <p className="text-sm font-medium">找良辰吉日</p>
        <p className="text-xs opacity-60">
          任何用途，可以一起帮最多 5 个人找：按用途、建除和黄道挑日子；和任何一位生肖相冲、三杀、三刑的日子会自动排除。
        </p>
      </div>
      <div className="space-y-2">
        {people.map((p, i) => (
          <div key={i} className="border border-black/10 dark:border-white/10 rounded-lg p-2.5 space-y-2">
            {people.length > 1 && (
              <div className="flex items-center gap-2">
                <input value={p.label} onChange={(e) => update(i, { label: e.target.value })} className={inputCls + " flex-1"} aria-label="称呼" />
                <button onClick={() => setPeople((ps) => ps.filter((_, j) => j !== i))} className="text-xs text-seal px-2" aria-label="删除">
                  删除
                </button>
              </div>
            )}
            <MemberPicker
              onSelect={(m: FamilyMember | null) => {
                if (!m) return;
                const { date, time } = splitBirthDatetime(m.birthDatetime);
                update(i, { label: m.name, date, time, isMale: m.isMale, twin: !!m.isTwinSecond });
              }}
            />
            <div className="flex gap-2">
              <input type="date" value={p.date} onChange={(e) => update(i, { date: e.target.value, twin: false })} className={inputCls} aria-label="出生日期" />
              <input type="time" value={p.time} onChange={(e) => update(i, { time: e.target.value })} className={inputCls} aria-label="出生时间" />
            </div>
          </div>
        ))}
        {people.length < 5 && (
          <button onClick={() => setPeople((ps) => [...ps, blank(ps.length)])} className="w-full border border-dashed border-black/20 dark:border-white/20 rounded-lg py-2 text-sm">
            ＋ 再加一位（最多 5 位）
          </button>
        )}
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
          {people.length > 1 ? "只要对每一位本命都吉的日子（财・缘・贵・康）" : "只要对你本命也吉的日子（财・缘・贵・康）"}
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
                dropped.hei.length > 0 && `${dropped.hei.length} 天是黑道日（${shortDates(dropped.hei.map((h) => h.date))}），取消「只要黄道吉日」就会列出`,
                dropped.ping.length > 0 &&
                  (multi
                    ? `${dropped.ping.length} 天不是对每一位都吉（${dropped.ping.slice(0, 6).map((h) => `${+h.date.slice(5, 7)}/${+h.date.slice(8, 10)} ${h.days.map((d, i) => (d.type.tags.length ? null : labels[i])).filter(Boolean).join("、")}平`).join("；")}${dropped.ping.length > 6 ? "…" : ""}）`
                    : `${dropped.ping.length} 天对你本命是平日（${shortDates(dropped.ping.map((h) => h.date))}）`),
                dropped.neg.length > 0 &&
                  (multi
                    ? `${dropped.neg.length} 天和某一位相冲、三杀或三刑（${dropped.neg.slice(0, 6).map((h) => `${+h.date.slice(5, 7)}/${+h.date.slice(8, 10)} ${negWho(h)}`).join("；")}${dropped.neg.length > 6 ? "…" : ""}），不建议用`
                    : `${dropped.neg.length} 天和你生肖相冲、三杀或三刑（${shortDates(dropped.neg.map((h) => h.date))}），不建议用`),
              ]
                .filter(Boolean)
                .join("；")}
              。
            </p>
          )}
          {found.slice(0, 60).map((h) => {
            const d0 = h.days[0];
            return (
              <div key={h.date} className="space-y-1.5">
                <button
                  onClick={() => {
                    setOpen((o) => (o === h.date ? null : h.date));
                    setOpenWho(0);
                  }}
                  className={
                    "w-full text-left border rounded-lg px-3 py-2 text-sm space-y-1 " +
                    (open === h.date ? "border-seal" : "border-black/10 dark:border-white/10 hover:border-seal")
                  }
                >
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium">
                      {multi && h.days.every((d) => d.type.tags.length > 0) && <span className="text-gold">★ </span>}
                      {+h.date.slice(5, 7)}月{+h.date.slice(8, 10)}日 星期{WEEK[d0.weekday]}
                    </span>
                    <span className="text-xs opacity-60">农历{d0.lunar}</span>
                    {!multi && <span className={"text-xs px-1.5 py-0.5 rounded " + tone(d0)}>本命{d0.type.label}</span>}
                    <span className={"text-xs " + (d0.huangDao ? "text-gold" : "opacity-60")}>{d0.jianChu}日・{d0.huangDao ? "黄道" : "黑道"}</span>
                    <span className="text-xs opacity-60">吉时 {h.hours.map((x) => x.zhi).join("") || "-"}</span>
                  </span>
                  {multi && (
                    <span className="flex flex-wrap gap-1.5">
                      {h.days.map((d, i) => (
                        <span key={i} className={"text-xs px-1.5 py-0.5 rounded " + tone(d)}>
                          {labels[i]} {d.type.label}
                        </span>
                      ))}
                    </span>
                  )}
                </button>
                {open === h.date && (
                  <div className="space-y-2">
                    {multi && (
                      <>
                        <p className="text-xs">
                          <span className="opacity-60">大家都合适的吉时 </span>
                          {h.hours.length ? h.hours.map((x) => `${x.zhi}时 ${x.range}`).join("、") : "没有对每个人都合适的黄道时辰"}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {labels.map((l, i) => (
                            <button key={i} onClick={() => setOpenWho(i)} className={chip(openWho === i)}>
                              {l}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    <DayDetail d={h.days[openWho] ?? d0} useful={useful[openWho] ?? []} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <p className="text-[10px] opacity-50">
        用途、建除、黄道是通书一般说法；本命吉凶按老师的规则计算。{people.length > 1 && "★＝对每一位本命都吉。"}吉时已去掉和{you}相冲的时辰。
      </p>
    </div>
  );
}

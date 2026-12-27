import { useState } from "react";
import { getDailyCalendar, type CalendarDay } from "../lib/api";
import { DayDetail, WEEK, tone } from "./DailyCalendar";
import { simplify } from "../lib/simplify";

// 找良辰吉日 search for 1-5 people (owner 2026-12-16; moved to the 擇日 tab and made multi-person 2026-12-20; merged into the
// 擇日 form 2026-12-20, owner: 「merge 找良辰吉日 and 择日, the input is the same」). Used by DateSelection.tsx for every
// purpose that is NOT one of the course's 通勝擇日 purposes (安床/搬家/開市/上招牌 go to the worker's date-selection).
// Rules: purpose by the 通书 宜 (and not in 忌), 建除, 黄道 and each person's 本命 day type from
// /api/tools/daily-calendar (gender does not affect it). A day that is 冲/三杀/三刑 for ANY person is left out;
// 「本命也吉」 means 财・缘・贵・康 for EVERY person; 吉时 = 黄道 hours left in every person's list (each already drops
// the hour clashing that person's 年支), i.e. hours that clash nobody. Runs in the browser.

/** Purposes searched with the general 通书; the yi words are lunar-javascript's 宜/忌 words. */
export const GENERAL_PURPOSES: { label: string; yi: string[] }[] = [
  // 结婚 / 订婚 removed (owner 2026-12-26): the teacher says 嫁娶 is chosen a different, harder way (基础择日学).
  { label: "签约／交易", yi: ["立券", "交易"] },
  { label: "收款／纳财", yi: ["纳财"] },
  { label: "出行", yi: ["出行"] },
  { label: "动土／装修", yi: ["动土", "修造"] },
  { label: "看病", yi: ["求医", "治病"] },
  { label: "理发", yi: ["理发"] },
  { label: "祭祀／祈福", yi: ["祭祀", "祈福"] },
];
export const JIAN_CHU_LIST = ["建", "除", "满", "平", "定", "执", "破", "危", "成", "收", "开", "闭"];

export interface SearchPerson {
  label: string;
  date: string;
  time: string;
  isMale: boolean;
  /** 胎次 1-4 (from the member; 1 when typed in). */
  order: number;
}
/** One date, with each person's version of that day (same order as people). */
export interface Hit {
  date: string;
  days: CalendarDay[];
  hours: CalendarDay["goodHours"];
}
export interface GeneralResult {
  labels: string[];
  useful: string[][];
  found: Hit[];
  dropped: { neg: Hit[]; hei: Hit[]; ping: Hit[] };
}

const yearCache = new Map<string, Promise<{ days: CalendarDay[]; useful: string[] }>>();
function fetchYear(p: SearchPerson, y: number) {
  const key = `${p.date}T${p.time}|${p.order}|${y}`;
  if (!yearCache.has(key)) {
    const pr = getDailyCalendar(`${p.date}T${p.time}:00`, p.isMale, p.order, y).then((r) => ({ days: r.days, useful: r.usefulElements ?? [] }));
    pr.catch(() => yearCache.delete(key));
    yearCache.set(key, pr);
  }
  return yearCache.get(key)!;
}

export async function searchGeneral(
  people: SearchPerson[],
  opts: { purpose: number; months: number; jianChu: string[]; huangDaoOnly: boolean; allGoodOnly: boolean; start: string; end: string }
): Promise<GeneralResult> {
  const years = [...new Set([+opts.start.slice(0, 4), +opts.end.slice(0, 4)])];
  const perPerson = await Promise.all(people.map((p) => Promise.all(years.map((y) => fetchYear(p, y)))));
  const maps = perPerson.map((rs) => new Map(rs.flatMap((r) => r.days).map((d) => [d.date, d] as const)));
  const p = opts.purpose >= 0 ? GENERAL_PURPOSES[opts.purpose] : null;
  // The general 通书 fields (宜忌, 建除, 黄道) are the same for everyone. On 冲/三杀/三刑 days `suitable` is a fixed bad-day
  // list, so read the 宜 from a person for whom the day is not bad; days bad for everyone go to the 「不建议」 list anyway.
  const base: Hit[] = [];
  for (const d0 of maps[0].values()) {
    if (d0.date < opts.start || d0.date >= opts.end) continue;
    if (opts.jianChu.length && !opts.jianChu.includes(d0.jianChu)) continue;
    const days = maps.map((m) => m.get(d0.date)!);
    const yiSrc = days.find((d) => !d.type.negative);
    if (p && yiSrc && !(p.yi.some((y) => yiSrc.suitable.includes(y)) && !p.yi.some((y) => yiSrc.unsuitable.includes(y)))) continue;
    const hours = d0.goodHours.filter((h) => days.every((d) => d.goodHours.some((x) => x.zhi === h.zhi)));
    base.push({ date: d0.date, days, hours });
  }
  const neg = base.filter((h) => h.days.some((d) => d.type.negative));
  const ok = base.filter((h) => !h.days.some((d) => d.type.negative));
  const hei = ok.filter((h) => opts.huangDaoOnly && !h.days[0].huangDao);
  const ping = ok.filter((h) => (!opts.huangDaoOnly || h.days[0].huangDao) && opts.allGoodOnly && h.days.some((d) => d.type.tags.length === 0));
  return {
    labels: people.map((x) => x.label),
    useful: perPerson.map((rs) => rs[0]?.useful ?? []),
    found: ok.filter((h) => (!opts.huangDaoOnly || h.days[0].huangDao) && (!opts.allGoodOnly || h.days.every((d) => d.type.tags.length > 0))),
    dropped: { neg, hei, ping },
  };
}

const md = (date: string) => `${+date.slice(5, 7)}/${+date.slice(8, 10)}`;
function listDates(hits: Hit[], who?: (h: Hit) => string) {
  const s = hits.slice(0, 6).map((h) => (who ? `${md(h.date)} ${who(h)}` : md(h.date))).join(who ? "；" : "、");
  return hits.length > 6 ? s + "…" : s;
}

export function GeneralResults({ res }: { res: GeneralResult }) {
  const [open, setOpen] = useState<string | null>(null);
  const [who, setWho] = useState(0);
  const { labels, found, dropped } = res;
  const multi = labels.length > 1;
  const chip = (on: boolean) => "px-2 py-1 rounded-lg text-xs border " + (on ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10");
  const negWho = (h: Hit) => h.days.map((d, i) => (d.type.negative ? labels[i] : null)).filter(Boolean).join("、");
  const pingWho = (h: Hit) => h.days.map((d, i) => (d.type.tags.length ? null : labels[i])).filter(Boolean).join("、") + "平";
  return simplify(
    <div className="space-y-1.5">
      <p className="text-xs opacity-60">
        找到 {found.length} 天{found.length > 60 ? "（只列出前 60 天，可加条件缩小范围）" : ""}
        {found.length > 0 && "　点一天看详情"}
      </p>
      {(dropped.hei.length > 0 || dropped.neg.length > 0 || dropped.ping.length > 0) && (
        <p className="text-xs opacity-70 leading-relaxed">
          另有：
          {[
            dropped.hei.length > 0 && `${dropped.hei.length} 天是黑道日（${listDates(dropped.hei)}），取消「只要黄道吉日」就会列出`,
            dropped.ping.length > 0 &&
              (multi
                ? `${dropped.ping.length} 天不是对每一位都吉（${listDates(dropped.ping, pingWho)}）`
                : `${dropped.ping.length} 天对你本命是平日（${listDates(dropped.ping)}）`),
            dropped.neg.length > 0 &&
              (multi
                ? `${dropped.neg.length} 天和某一位相冲、三杀或三刑（${listDates(dropped.neg, negWho)}），不建议用`
                : `${dropped.neg.length} 天和你生肖相冲、三杀或三刑（${listDates(dropped.neg)}），不建议用`),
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
                setWho(0);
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
                        <button key={i} onClick={() => setWho(i)} className={chip(who === i)}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <DayDetail d={h.days[who] ?? d0} useful={res.useful[who] ?? []} />
              </div>
            )}
          </div>
        );
      })}
      <p className="text-[10px] opacity-50">
        这个用途按通书一般说法（宜忌、建除、黄道）加上每个人的本命吉凶（按老师的规则）来挑。{multi && "★＝对每一位本命都吉。"}吉时已去掉和
        {multi ? "任何一位" : "你"}相冲的时辰。
      </p>
    </div>
  );
}

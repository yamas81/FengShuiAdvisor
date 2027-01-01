// 每月好日子布局 (owner 2027-01-01): the month's best short 奇門 布局 dates, as the teacher gives them in Life Momentum:
// date + 時辰, a direction of the home, three objects (any two). Numbers come from the worker (lib/monthlyLayout.ts); the
// how-to rules are the teacher's Momentum Q&A answers in our own words. Shown under 「我的房子」 and marked on the floor plan.
import { useEffect, useState } from "react";
import { getLayoutAt, getMonthlyLayout, type HouseReading, type LayoutPick, type MonthlyLayout } from "../lib/api";
import { simplify } from "../lib/simplify";
import { tr } from "../lib/i18n";

const WD_ZH = ["日", "一", "二", "三", "四", "五", "六"];
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DIR_EN: Record<string, string> = { 北: "North", 東北: "North-east", 東: "East", 東南: "South-east", 南: "South", 西南: "South-west", 西: "West", 西北: "North-west" };
const card = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-2xl p-4";
const pad = (n: number) => String(n).padStart(2, "0");
/** a 時辰's clock range: 子 = the day's own 00:00-00:59 (owner ruling), the rest two hours */
const span = (h: number) => (h === 0 ? "00:00–00:59" : `${pad(h)}:00–${pad(h + 1)}:59`);
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

function Stars({ n }: { n: number }) {
  return <span className="text-[#c9a24a] tracking-tight" aria-label={`${n}/5`}>{"★".repeat(n)}<span className="opacity-25">{"★".repeat(5 - n)}</span></span>;
}

/** a warning when the direction is a palace the house chart wants left alone (五黃 / 歲破 / 三煞 this year, or a 5 to calm) */
function clash(p: LayoutPick, reading: HouseReading | null): string[] {
  const hp = reading?.palaces.find((x) => x.n === p.palace);
  if (!hp) return [];
  const out = hp.yearMarks.filter((m) => /五黃|歲破|三煞|太歲/.test(m));
  if (hp.remedies.some((r) => r.action === "化" && r.star === 5) && !out.includes("五黃")) out.push(tr("宅盘五黄", "house 5 star"));
  return out;
}

function PickCard({ p, reading, marked, onMark, canMark }: { p: LayoutPick; reading: HouseReading | null; marked: boolean; onMark: () => void; canMark: boolean }) {
  const [why, setWhy] = useState<string | null>(null);
  const [, m, d] = p.date.split("-").map(Number);
  const past = p.date < todayIso();
  const warn = clash(p, reading);
  return simplify(
    <div className={"rounded-2xl border p-3.5 " + (marked ? "border-[#c9a24a] ring-2 ring-[#c9a24a]/40" : "border-black/10 dark:border-white/10") + (past ? " opacity-60" : "")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <b className="text-lg">{tr(`${m}月${d}日`, `${WD_EN[p.weekday]} ${d}/${m}`)}</b>
          <span className="ml-1.5 text-sm opacity-70">{tr(`星期${WD_ZH[p.weekday]}`, "")}</span>
          {past && <span className="ml-1.5 text-[10px] px-1.5 rounded-full border border-current opacity-70">{tr("已过", "past")}</span>}
          <span className="block text-sm"><b className="text-[#2e6b4f] dark:text-[#a5d6a7]">{span(p.hour)}</b> <span className="opacity-70">{tr(`${p.branch}时`, "")}</span></span>
        </div>
        <div className="text-right">
          <span className="inline-block text-base font-bold px-2.5 py-0.5 rounded-lg bg-[#c9a24a] text-white">{tr(p.dir, DIR_EN[p.dir] ?? p.dir)}</span>
          {p.stars > 0 && <span className="block text-xs mt-0.5"><Stars n={p.stars} /></span>}
        </div>
      </div>
      <p className="text-sm mt-2">{tr(p.purposeZh, p.purposeEn)}</p>
      <p className="text-xs opacity-60 mt-2 mb-1">{tr("摆放（任选两样，三样都放也可以）· 点一下看为什么", "Put out (any two; all three is fine) · tap for why")}</p>
      <div className="flex flex-col gap-1.5">
        {p.items.map((it) => (
          <button key={it.key} type="button" onClick={() => setWhy(why === it.key ? null : it.key)} className="text-left rounded-lg bg-paper dark:bg-ink px-2.5 py-1.5 text-sm">
            <span className="font-medium">{tr(it.zh, it.en)}</span>
            {why === it.key && <span className="block text-[13px] opacity-80 mt-0.5">{tr(it.whyZh, it.whyEn)}</span>}
          </button>
        ))}
      </div>
      {warn.length > 0 && (
        <p className="text-xs text-seal mt-2">{tr(`这个方位今年有「${warn.join("、")}」，要长期化解的地方不要再做别的布局：这天可以只背对${p.dir}冥想，或选另一个日子。`, `This direction has ${warn.join(", ")} this year; a spot that needs a long-term remedy should not get another layout: just meditate with your back to it, or pick another date.`)}</p>
      )}
      <div className="flex items-center justify-between gap-2 mt-2.5">
        {canMark ? (
          <button type="button" onClick={onMark} className={"text-xs px-3 py-1.5 rounded-lg " + (marked ? "bg-[#c9a24a] text-white" : "border border-[#c9a24a] text-[#8a6d1f] dark:text-[#f0c75e]")}>{marked ? tr("✓ 已在户型图上标出", "✓ Marked on the plan") : tr("📍 在户型图上标出", "📍 Mark on my plan")}</button>
        ) : <span />}
      </div>
      <p className="text-[10px] opacity-40 mt-1.5">{tr("術語：", "Terms: ")}{p.terms}</p>
    </div>,
  );
}

/** 「自己选日子」 (owner 2027-01-01: no more teacher dates, the subscription ended): any date + 時辰; the direction and objects follow the decoded rule (9/9) */
function TeacherDate({ reading, isMarked, toggle }: { reading: HouseReading | null; isMarked: (p: LayoutPick) => boolean; toggle: (p: LayoutPick) => void }) {
  const [date, setDate] = useState("");
  const [branch, setBranch] = useState(6);
  const [res, setRes] = useState<{ at: LayoutPick | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = () => {
    if (!date) return;
    setBusy(true); setErr(null); setRes(null);
    getLayoutAt(date, branch).then(setRes).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };
  return simplify(
    <div className="mt-3 rounded-xl border border-[#c9a24a]/50 bg-[#c9a24a]/8 px-3 py-2.5">
      <p className="text-sm font-semibold">{tr("自己选日子：输入日期和时辰", "Choose your own date and hour")}</p>
      <p className="text-xs opacity-70 mt-0.5">{tr("方便的时间不在上面？输入任何日期和时辰，系统按同一套奇门规则算出方位和三样东西，可以标在户型图上。", "None of the dates suit you? Enter any date and hour: the same Qi Men rules give the direction and the three objects, and you can mark it on your plan.")}</p>
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/15 rounded-lg px-2 py-1.5 text-sm" />
        <select value={branch} onChange={(e) => setBranch(Number(e.target.value))} className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/15 rounded-lg px-2 py-1.5 text-sm">
          {BRANCHES.map((b, i) => <option key={b} value={i}>{tr(`${b}时`, b)} {span(i === 0 ? 0 : i * 2 - 1)}</option>)}
        </select>
        <button type="button" onClick={go} disabled={!date || busy} className="text-sm px-3 py-1.5 rounded-lg bg-[#c9a24a] text-white disabled:opacity-40">{busy ? tr("排盘中…", "Working…") : tr("算方位", "Work it out")}</button>
      </div>
      {err && <p className="text-xs text-seal mt-2">{err}</p>}
      {res && !res.at && <p className="text-sm mt-2">{tr("这个时辰盘里没有合适的宫位（可能是五不遇时，或吉门遇空亡、入墓）。换一个时辰试试。", "No palace qualifies in that hour. Try another hour.")}</p>}
      {res?.at && <div className="mt-2"><PickCard p={res.at} reading={reading} marked={isMarked(res.at)} onMark={() => toggle(res.at!)} canMark={!!reading} /></div>}
    </div>,
  );
}

export default function MonthlyLayoutCard({ reading, marked, onMark }: { reading: HouseReading | null; marked: LayoutPick | null; onMark: (p: LayoutPick | null) => void }) {
  const now = new Date();
  const [ym, setYm] = useState<[number, number]>([now.getFullYear(), now.getMonth() + 1]);
  const [data, setData] = useState<MonthlyLayout | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [howTo, setHowTo] = useState(false);

  useEffect(() => {
    let live = true;
    setData(null); setError(null);
    getMonthlyLayout(ym[0], ym[1]).then((r) => live && setData(r)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [ym]);

  const step = (k: number) => setYm(([y, m]) => { const t = y * 12 + (m - 1) + k; return [Math.floor(t / 12), (t % 12) + 1]; });
  const keyOf = (p: LayoutPick) => `${p.date}-${p.hour}`;
  const isMarked = (p: LayoutPick) => !!marked && keyOf(marked) === keyOf(p);
  const toggle = (p: LayoutPick) => onMark(isMarked(p) ? null : p);
  const offset = (ym[0] - now.getFullYear()) * 12 + ym[1] - (now.getMonth() + 1);

  return simplify(
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-base font-semibold">{tr("每月好日子布局", "Monthly good-day layout")}</p>
          <p className="text-xs opacity-60">{tr("奇门短期布局：在给的时辰摆好，放大约两星期。", "A short Qi Men layout: set it up within the given two hours and leave it about two weeks.")}</p>
        </div>
        <div className="flex items-center gap-1 text-sm">
          <button type="button" onClick={() => step(-1)} disabled={offset <= -12} className="px-2 py-1 rounded-lg border border-black/10 dark:border-white/15 disabled:opacity-30" aria-label={tr("上个月", "Previous month")}>‹</button>
          <b className="min-w-[92px] text-center">{tr(`${ym[0]}年${ym[1]}月`, `${ym[1]}/${ym[0]}`)}</b>
          <button type="button" onClick={() => step(1)} disabled={offset >= 12} className="px-2 py-1 rounded-lg border border-black/10 dark:border-white/15 disabled:opacity-30" aria-label={tr("下个月", "Next month")}>›</button>
        </div>
      </div>
      <TeacherDate reading={reading} isMarked={isMarked} toggle={toggle} />
      <p className="text-xs font-semibold mt-3 opacity-80">{tr("本站挑的日子（老师怎么挑日子没有公开，所以不会和老师的日子一样；方位和物品的算法对得上老师）", "Dates picked by this site (the teacher's way of choosing days isn't public, so these won't be his dates; the direction and objects follow his method)")}</p>
      {error && <p className="text-xs text-seal mt-2">{error}</p>}
      {!data && !error && <p className="text-sm opacity-60 mt-3">{tr("排盘中…", "Working it out…")}</p>}
      {data && (
        <>
          {data.picks.length === 0 ? (
            <p className="text-sm mt-3">{tr("这个月没有合适的日子，可以看下个月。", "No suitable date this month; try next month.")}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
              {data.picks.map((p) => <PickCard key={keyOf(p)} p={p} reading={reading} marked={isMarked(p)} onMark={() => toggle(p)} canMark={!!reading} />)}
            </div>
          )}
          <p className="text-xs opacity-70 mt-2">{tr("两个日子选一个做就好；同一个空间一次只放一个布局。", "Pick one of the two dates; only one layout in a space at a time.")}</p>

          {data.more.length > 0 && (
            <div className="mt-3">
              <button type="button" onClick={() => setShowMore(!showMore)} className="text-xs underline decoration-dotted opacity-80">{showMore ? tr("收起其他日子", "Hide other dates") : tr(`其他日子（${data.more.length}）`, `Other dates (${data.more.length})`)}</button>
              {showMore && (
                <div className="mt-2 divide-y divide-black/5 dark:divide-white/10">
                  {data.more.map((p) => {
                    const [, m, d] = p.date.split("-").map(Number);
                    const k = keyOf(p);
                    return (
                      <div key={k} className="py-1.5">
                        <button type="button" onClick={() => setOpen(open === k ? null : k)} className={"w-full text-left flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm " + (p.date < todayIso() ? "opacity-50" : "")}>
                          <b className="min-w-[88px]">{tr(`${m}月${d}日 周${WD_ZH[p.weekday]}`, `${WD_EN[p.weekday]} ${d}/${m}`)}</b>
                          <span className="min-w-[96px]">{span(p.hour)}</span>
                          <span className="font-semibold text-[#8a6d1f] dark:text-[#f0c75e] min-w-[48px]">{tr(p.dir, DIR_EN[p.dir] ?? p.dir)}</span>
                          <Stars n={p.stars} />
                          <span className="text-xs opacity-60 truncate">{p.items.map((it) => tr(it.zh, it.en).split(/[（(，,或]| or /)[0]).join(" · ")}</span>
                        </button>
                        {open === k && <div className="mt-2"><PickCard p={p} reading={reading} marked={isMarked(p)} onMark={() => toggle(p)} canMark={!!reading} /></div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="mt-3 rounded-xl bg-[#2e6b4f]/8 dark:bg-white/5 px-3 py-2">
            <button type="button" onClick={() => setHowTo(!howTo)} className="text-sm font-semibold text-[#2e6b4f] dark:text-[#a5d6a7]">{howTo ? "▾ " : "▸ "}{tr("怎么做（老师的提醒）", "How to do it (the teacher's tips)")}</button>
            {howTo && (
              <ol className="list-decimal pl-5 text-sm space-y-1 mt-1.5">
                <li>{tr("一定要在给的两小时之内摆（按你所在地的当地时间），不可以提前摆；家人代你摆也可以。", "Set it up inside the given two hours (your local time), never earlier; a family member can do it for you.")}</li>
                <li>{tr("三样东西任选两样，三样都放也可以；不要自己换成别的东西。大小差不多一个拳头；镜子要圆的；灯要亮着、会发热（盐灯也可以）。", "Use any two of the three objects, or all three; don't swap in other things. About fist-sized; the mirror round; the lamp on and warm (a salt lamp works).")}</li>
                <li>{tr("摆好后面向那个方位，许三个具体的愿望，冥想几分钟。没空摆的话，可以在那个时辰背对那个方位冥想。", "Once it's in place, face that direction, make three specific wishes and meditate a few minutes. No time to set up? Meditate in that slot with your back to the direction.")}</li>
                <li>{tr("放大约两星期（前后差两三天都可以），收起来不用看时辰。", "Leave it about two weeks (two or three days either way is fine); packing away needs no special time.")}</li>
                <li>{tr("同一个空间一次只做一个布局：做下一个之前先把上一个收起来；楼上楼下都合适时，选一层做就好。", "One layout per space at a time: pack the last one away before the next; if upstairs and downstairs both fit, choose one floor.")}</li>
                <li>{tr("不要放在厕所、神台、楼梯。睡房只放那两小时就收。办公室可以用自己的房间，不要只用一张办公桌。", "Not in a toilet, on an altar or on the stairs. In a bedroom, only for those two hours. In an office, use your own room rather than just a desk.")}</li>
                <li>{tr("这是短期的奇门布局，跟全年的飞星「化解・催旺」不同，不用移走全年的摆设。", "This short Qi Men layout is separate from the year-long flying-star remedies; leave those where they are.")}</li>
              </ol>
            )}
          </div>
          <p className="text-[10px] opacity-40 mt-2">{tr("術語：方位＝那个时辰奇门时盘里「吉门（开・生・休）＋天盘奇（乙丙丁）」的宫；物品取该宫九星、八神、天盘干的物象（奇门符号，高级奇门会 奇门风水；九天＝飞机 讲义 p.96）。跳过空亡、入墓、击刑、门迫、宫迫和五不遇时；同一时辰有两宫时取九星较好的。此规则对过老师 9 个每月布局样本（9/9，给定日子和时辰）；老师挑哪一天查不出规律（候选每月一百多个），日子排序为本站综合。", "Terms: direction = the palace of that hour's Qi Men chart with a lucky door + a 奇 stem; objects from its star, spirit and stem. Matches the teacher's 9 monthly samples once the date and hour are given; his choice of day can't be reproduced, so the date ranking is this site's own.")}</p>
        </>
      )}
    </div>,
  );
}

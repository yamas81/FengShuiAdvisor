import { useState } from "react";
import { getDateSelection, type BenMingRow, type DateSelectionResponse, type FamilyMember, type SelectionPurpose } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { GENERAL_PURPOSES, GeneralResults, JIAN_CHU_LIST, searchGeneral, type GeneralResult, type SearchPerson } from "./GoodDaySearch";
import { todayStr } from "./DailyCalendar";
import { simplify } from "../lib/simplify";

// 择日 tab (owner 2026-12-17; title 「择日」 per owner). One form for 1-5 people (merged with 找良辰吉日, owner 2026-12-20:
// 「the input is the same, merge 要做什么 and 用途」). The purpose decides the method:
//  - 安床 / 搬家 / 开业 / 上招牌 → the course's 基础择日学 通勝擇日 (worker lib/dateSelection.ts: 本命 table incl. 箭刃 and
//    回头贡杀). 嫁娶/安葬 must not use it (course), so 结婚 goes to the general search.
//  - every other purpose (or 不限) → GoodDaySearch.tsx: general 通书 宜忌 + each person's 本命 day type.
// 建除 / 黄道 / 「对每一位都吉」 filters apply to both. Plain words first; terms sit in separable 「术语」 lines.

const PURPOSES: { key: SelectionPurpose; label: string }[] = [
  { key: "移徙", label: "搬家／入宅" },
  { key: "安床", label: "安床" },
  { key: "开市", label: "开市／开业" },
  { key: "挂匾", label: "上招牌" },
];
const FAMILY: Record<string, string> = {
  三合: "人缘", 六合: "人缘", 堆貴: "贵人", 進貴: "贵人", 堆長生: "健康", 進長生: "健康",
  堆旺: "财", 進旺: "财", 堆祿: "财", 進祿: "财", 堆馬: "财", 進馬: "财",
};
const FAMILY_PLAIN: Record<string, string> = { 人缘: "人缘好（感情、合作）", 贵人: "有贵人扶持", 健康: "利健康、添丁", 财: "利财运" };
const BAD_PLAIN: Record<string, string> = { 相沖: "相冲", 三殺: "三杀", 三刑: "相刑", 箭刃: "箭刃（易有损伤）", 回頭貢殺: "回头贡杀" };
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

type Person = SearchPerson;
const blank = (i: number): Person => ({ label: `第${i + 1}位`, date: "", time: "12:00", isMale: true, twin: false });
/** Purpose: a course 通勝擇日 purpose, a general one (index into GENERAL_PURPOSES), or 不限 (general, -1). */
type Purpose = { course: SelectionPurpose } | { general: number };

function families(kinds: string[]) {
  return [...new Set(kinds.map((k) => FAMILY[k]))];
}

/** One person's 本命择日表 in plain words. */
function RowTable({ row, label }: { row: BenMingRow; label: string }) {
  const byFamily: Record<string, string[]> = {};
  for (const g of row.good) {
    const f = FAMILY[g.kind];
    const items = g.branches ? g.branches.map((b) => `${b}日`) : g.stems!.map((s) => `${s}日`);
    byFamily[f] = [...new Set([...(byFamily[f] ?? []), ...items])];
  }
  return simplify(
    <div className="text-sm space-y-1">
      <p className="font-medium">
        {label}　<span className="text-xs opacity-60 font-normal">本命 {row.yearPillar}</span>
      </p>
      {Object.entries(byFamily).map(([f, items]) => (
        <p key={f}>
          <span className="text-jade dark:text-jadeDark">{FAMILY_PLAIN[f]}：</span>
          {items.join("、")}
        </p>
      ))}
      <p>
        <span className="text-seal">要避开：</span>
        {row.bad
          .map((b) => (b.group ? `${BAD_PLAIN[b.kind]}（年、月、日、时凑齐${b.group}）` : `${b.branches!.map((x) => x + "日").join("、")}（${BAD_PLAIN[b.kind]}）`))
          .join("；")}
      </p>
      <p className="text-[10px] opacity-50">
        术语：{row.good.map((g) => `${g.kind}${(g.branches ?? g.stems)!.join("")}`).join("・")}・
        {row.bad.map((b) => `${b.kind}${b.branches?.join("") ?? b.group}`).join("・")}（「X日」指地支或天干是 X 的日子）
      </p>
    </div>
  );
}

// 新版 layout pieces (owner 2026-12-20: 「I like the new layout in preview」). They render only in the 新版 look
// (class g-only, see index.css html.theme-green); in the classic look they are display:none, so classic is unchanged.
// They carry the `hidden` attribute so Tailwind's space-y skips them in classic (no extra gaps); 新版 CSS overrides it.
function StepHead({ n, title, sub }: { n: number; title: string; sub: string }) {
  return simplify(
    <div hidden className="g-only g-stephead">
      <span className="g-badge">{n}</span>
      <div>
        <p className="g-steptitle">{title}</p>
        <p className="g-stepsub">{sub}</p>
      </div>
    </div>
  );
}

interface SummaryProps {
  count: number;
  months: number;
  verdict: string;
  note: string;
  best: { date: string; weekday: number; line: string } | null;
}
function Summary({ count, months, verdict, note, best }: SummaryProps) {
  return simplify(
    <div hidden className="g-only g-summary space-y-3">
      <div className="g-score">
        <div className="g-tile">
          <p className="g-tile-lab">找到</p>
          <p className="g-tile-num">{count}</p>
          <p className="g-tile-sub">天 · 未来 {months} 个月</p>
        </div>
        <div className="min-w-0">
          <p className="g-eyebrow">结果摘要</p>
          <p className="g-verdict">{verdict}</p>
          {note && <p className="text-xs opacity-70 leading-relaxed">{note}</p>}
        </div>
      </div>
      {best && (
        <div className="g-banner">
          最推荐：<em>{+best.date.slice(5, 7)}月{+best.date.slice(8, 10)}日（星期{WEEK[best.weekday]}）</em>
          <br />
          {best.line}
        </div>
      )}
    </div>
  );
}

export default function DateSelection() {
  const [people, setPeople] = useState<Person[]>([blank(0)]);
  const [purpose, setPurposeRaw] = useState<Purpose>({ course: "移徙" });
  const [months, setMonths] = useState(3);
  const [jianChu, setJianChu] = useState<string[]>([]);
  // Defaults per method (as each tool had before the merge): course → no 黄道 filter, good-for-everyone on;
  // general → 黄道 only, good-for-everyone off. Reset only when switching method.
  const [huangDaoOnly, setHuangDaoOnly] = useState(false);
  const [allGoodOnly, setAllGoodOnly] = useState(true);
  const [res, setRes] = useState<DateSelectionResponse | null>(null);
  const [gen, setGen] = useState<GeneralResult | null>(null);
  const [labels, setLabels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const isCourse = "course" in purpose;
  function setPurpose(p: Purpose) {
    if (("course" in p) !== isCourse) {
      setHuangDaoOnly(!("course" in p));
      setAllGoodOnly("course" in p);
    }
    setPurposeRaw(p);
  }
  const update = (i: number, patch: Partial<Person>) => setPeople((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  async function search() {
    if (people.some((p) => !p.date)) {
      setErr(people.length > 1 ? "请输入每一位的出生日期" : "请输入出生日期");
      return;
    }
    setBusy(true);
    setErr(null);
    setRes(null);
    setGen(null);
    try {
      setLabels(people.map((p) => p.label));
      if ("course" in purpose) {
        setRes(await getDateSelection(people.map((p) => `${p.date}T${p.time}:00`), purpose.course, months));
      } else {
        const t = new Date();
        const endD = new Date(t.getFullYear(), t.getMonth() + months, t.getDate());
        const end = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, "0")}-${String(endD.getDate()).padStart(2, "0")}`;
        setGen(await searchGeneral(people, { purpose: purpose.general, months, jianChu, huangDaoOnly, allGoodOnly, start: todayStr(), end }));
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "计算失败");
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean) => "px-2.5 py-1 rounded-lg text-xs border " + (on ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10");
  const inputCls = "w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-seal";
  // Course results, with the shared 建除 / 黄道 / everyone-good filters applied here (the worker does not filter them).
  const matchFilters = (d: { jianChu: string; huangDao: boolean }) => (jianChu.length === 0 || jianChu.includes(d.jianChu)) && (!huangDaoOnly || d.huangDao);
  const filtered = res ? res.found.filter(matchFilters) : [];
  const shown = filtered.filter((d) => !allGoodOnly || d.allGood);
  const courseLabel = isCourse ? PURPOSES.find((x) => x.key === (purpose as { course: SelectionPurpose }).course)!.label : "";
  const rejectedBy: Record<string, number> = {};
  if (res) for (const r of res.rejected) for (const x of new Set(r.reasons)) rejectedBy[x] = (rejectedBy[x] ?? 0) + 1;
  const multi = people.length > 1;
  // 新版 summary tile + 最推荐 banner (g-only): computed from whichever method ran.
  let summary: SummaryProps | null = null;
  if (gen) {
    const good = gen.found.filter((h) => h.days.every((d) => d.type.tags.length > 0));
    const b = good[0] ?? gen.found[0];
    const many = gen.labels.length > 1;
    summary = {
      count: gen.found.length,
      months,
      verdict: many ? `${good.length} 天对每一位都吉` : `${good.length} 天对你本命也吉`,
      note: gen.dropped.neg.length ? `另有 ${gen.dropped.neg.length} 天和${many ? "某一位" : "你"}相冲、三杀或三刑，不建议用。` : "",
      best: b ? { date: b.date, weekday: b.days[0].weekday, line: `${b.days[0].jianChu}日・${b.days[0].huangDao ? "黄道" : "黑道"}，${good.includes(b) ? (many ? "每一位都是吉日" : "对你本命也是吉日") : "不冲任何人"}` } : null,
    };
  } else if (res) {
    const good = shown.filter((d) => d.allGood);
    const b = good[0] ?? shown[0];
    const rejectedDays = res.rejected.length;
    summary = {
      count: shown.length,
      months,
      verdict: multi ? `${good.length} 天对每一位都吉` : `${good.length} 天对你本命也吉`,
      note: rejectedDays ? `另有 ${rejectedDays} 天通书宜${courseLabel}，但和${multi ? "某一位" : "你"}犯冲、杀、刑或箭刃，已排除。` : "",
      best: b ? { date: b.date, weekday: b.weekday, line: `${b.jianChu}日・${b.huangDao ? "黄道" : "黑道"}，${b.allGood ? (multi ? "每一位都是吉日" : "对你本命也是吉日") : "不冲任何人"}` } : null,
    };
  }

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7 g-page">
    <h2 className="text-base font-semibold mb-1">择日</h2>
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3 mt-3 g-shell">
      <div className="g-col space-y-3">
      <div className="g-step space-y-3">
      <StepHead n={1} title="谁要用这个日子？" sub="最多 5 位，一起找对每个人都合适的日子。和任何一位相冲、三杀、三刑的日子会自动排除。" />
      <div className="c-only">
        <p className="text-xs opacity-60">
          可以一起帮最多 5 个人选日子（家人、合伙人）：避开和任何一位相冲、三杀、三刑的日子，再挑对每个人都吉的日子。
        </p>
      </div>

      <div className="space-y-2">
        {people.map((p, i) => (
          <div key={i} className="border border-black/10 dark:border-white/10 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <input value={p.label} onChange={(e) => update(i, { label: e.target.value })} className={inputCls + " flex-1"} aria-label="称呼" />
              {people.length > 1 && (
                <button onClick={() => setPeople((ps) => ps.filter((_, j) => j !== i))} className="text-xs text-seal px-2" aria-label="删除">
                  删除
                </button>
              )}
            </div>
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

      </div>
      <div className="g-step space-y-3">
      <StepHead n={2} title="要做什么？" sub="选用途，再按需要加建除、黄道条件。" />
      <div>
        <p className="text-xs opacity-60 mb-1">要做什么</p>
        <div className="flex flex-wrap gap-1.5">
          {PURPOSES.map((x) => (
            <button key={x.key} onClick={() => setPurpose({ course: x.key })} className={chip(isCourse && (purpose as { course: SelectionPurpose }).course === x.key)}>
              {x.label}
            </button>
          ))}
          {GENERAL_PURPOSES.map((x, i) => (
            <button key={x.label} onClick={() => setPurpose({ general: i })} className={chip(!isCourse && (purpose as { general: number }).general === i)}>
              {x.label}
            </button>
          ))}
          <button onClick={() => setPurpose({ general: -1 })} className={chip(!isCourse && (purpose as { general: number }).general === -1)}>
            不限
          </button>
        </div>
        <p className="text-[11px] opacity-60 mt-1.5">
          {isCourse
            ? "安床、搬家、开业、上招牌用课程的通胜择日法，规则最严（也避开箭刃、回头贡杀）。"
            : "这个用途按通书一般说法（宜忌、建除、黄道）加上每个人的本命吉凶来挑。"}
        </p>
      </div>
      <div>
        <p className="text-xs opacity-60 mb-1">建除（可多选，不选＝不限）</p>
        <div className="flex flex-wrap gap-1.5">
          {JIAN_CHU_LIST.map((j) => (
            <button
              key={j}
              onClick={() => setJianChu((cur) => (cur.includes(j) ? cur.filter((x) => x !== j) : [...cur, j]))}
              className={chip(jianChu.includes(j)) + " w-9 px-0"}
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
          <input type="checkbox" checked={allGoodOnly} onChange={(e) => setAllGoodOnly(e.target.checked)} />
          {multi ? "只看对每一位都吉的日子" : "只看对你本命也吉的日子"}
        </label>
        <label className="flex items-center gap-1.5">
          范围
          <select value={months} onChange={(e) => setMonths(+e.target.value)} className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1 text-sm">
            {[1, 3, 6, 12].map((m) => (
              <option key={m} value={m}>未来{m}个月</option>
            ))}
          </select>
        </label>
      </div>
      {err && <p className="text-xs text-red-600">{err}</p>}
      <button onClick={search} disabled={busy} className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50">
        {busy ? "计算中…" : "择日"}
      </button>

      </div>
      </div>
      <div className="g-col space-y-3">
      <div className="g-step space-y-3 g-results">
      <StepHead n={3} title="找到的日子" sub={multi ? "点一天看每个人的详情。★ ＝ 对每一位本命都吉。" : "点一天看详情。"} />
      {!gen && !res && <p hidden className="g-only text-sm opacity-60">填好上面的资料，按「择日」就会在这里列出日子。</p>}
      {summary && <Summary {...summary} />}
      {gen && <GeneralResults res={gen} />}

      {res && (
        <div className="space-y-3">
          <details className="border border-black/10 dark:border-white/10 rounded-lg p-3">
            <summary className="text-sm cursor-pointer">本命择日表（每个人适合与要避开的日子）</summary>
            <div className="mt-2 space-y-3">
              {res.rows.map((r, i) => (
                <RowTable key={i} row={r} label={labels[i]} />
              ))}
            </div>
          </details>

          <p className="text-xs opacity-60">
            找到 {shown.length} 天
            {allGoodOnly && filtered.length > shown.length ? `（另有 ${filtered.length - shown.length} 天不冲任何人，但不是对每个人都吉，取消勾选就会列出）` : ""}
            {res.found.length > filtered.length && `；${res.found.length - filtered.length} 天因为建除或黑道被筛掉`}
            {Object.keys(rejectedBy).length > 0 &&
              `；通书宜${courseLabel}、但被排除的：` +
                Object.entries(rejectedBy)
                  .map(([k, n]) => {
                    const [idx, kind] = k.split(":");
                    return `${labels[+idx]}${BAD_PLAIN[kind]} ${n} 天`;
                  })
                  .join("、")}
          </p>

          {shown.slice(0, 60).map((d) => (
            <div key={d.date} className="border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm space-y-1">
              <p className="flex flex-wrap items-center gap-x-3">
                <span className="font-medium">
                  {d.allGood && <span className="text-gold">★ </span>}
                  {+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日 星期{WEEK[d.weekday]}
                </span>
                <span className="text-xs opacity-60">农历{d.lunar}</span>
                <span className={"text-xs " + (d.huangDao ? "text-gold" : "opacity-60")}>{d.jianChu}日・{d.huangDao ? "黄道" : "黑道"}</span>
              </p>
              {d.people.map((pd, i) => (
                <p key={i} className="text-xs">
                  <span className="opacity-70">{labels[i]}：</span>
                  {pd.good.length ? (
                    <span className="text-jade dark:text-jadeDark">{families(pd.good).map((f) => FAMILY_PLAIN[f]).join("、")}</span>
                  ) : (
                    <span className="opacity-60">平（不冲不犯）</span>
                  )}
                </p>
              ))}
              <p className="text-xs">
                <span className="opacity-60">吉时 </span>
                {d.goodHours.length ? d.goodHours.map((h) => `${h.zhi}时 ${h.range}`).join("、") : "没有对每个人都合适的黄道时辰"}
              </p>
              <p className="text-[10px] opacity-50">
                术语：{d.dayGz}日・通书宜{d.yiMatched.join("、")}・{d.people.map((pd, i) => `${labels[i]}${pd.good.join("") || "无"}`).join("・")}
              </p>
            </div>
          ))}
          {shown.length > 60 && <p className="text-xs opacity-60">只列出前 60 天，可缩短范围。</p>}
          <p className="text-[10px] opacity-50">
            按课程「基础择日学」的通胜择日法计算：本命表（三合、贵人、禄马、冲杀刑刃）每年都一样，已按规则算好；「宜不宜搬家、开市」用的是一般通书的宜忌，不是老师用的当年通胜书。选定日子后，请再翻当年通胜书的吉日课（按房子坐山）确认。吉时是通书黄道时辰，已去掉和任何一位相冲的时辰。结婚、安葬不能用通胜择日法。
          </p>
        </div>
      )}
      </div>
      </div>
    </div>
    </div>
  );
}

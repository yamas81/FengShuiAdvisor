import { useState } from "react";
import { getDateSelection, type BenMingRow, type DateSelectionResponse, type FamilyMember, type SelectionDay, type SelectionPurpose } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { GENERAL_PURPOSES, GeneralResults, JIAN_CHU_LIST, searchGeneral, type GeneralResult, type SearchPerson } from "./GoodDaySearch";
import { todayStr } from "./DailyCalendar";
import { ScoreTile, StepHead } from "./GLayout";
import { simplify } from "../lib/simplify";

// 择日 tab (owner 2026-12-17; title 「择日」 per owner). One form for 1-5 people (merged with 找良辰吉日, owner 2026-12-20:
// 「the input is the same, merge 要做什么 and 用途」). The purpose decides the method:
//  - 安床 / 搬家 / 开业 / 上招牌 → the course's 基础择日学 通勝擇日, the teacher's three steps (owner 2026-12-26): ① the 通勝
//    吉日課 (安床 / 搬家 by the house's 坐山, asked here), ② each person's 本命 (worker lib/dateSelection.ts), ③ the day's
//    通書 宜忌 shown for a final check. 嫁娶/安葬 must not use it (course); 结婚/订婚 were removed from the general list too.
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

// 推荐分 (owner 2026-12-26, after the owner's own ranking sheet; 本站排序, not a course rule):
// each person scores 1 per good 本命 item (三合/六合/堆進 貴・長生・旺・祿・馬) minus 1 per bad item that needed 化解;
// the day's 分 is the sum over people (the sheet's TOTAL). Stars by the average per person:
// ≥2.5 ★5, ≥2 ★4, ≥1.5 ★3, ≥1 ★2, else ★1; a day where someone has no good item is at most ★2.
function dayScore(d: SelectionDay): { score: number; stars: number } {
  const per = d.people.map((p) => Math.max(0, p.good.length - p.fixes.length));
  const score = per.reduce((a, b) => a + b, 0);
  const avg = score / Math.max(1, per.length);
  let stars = avg >= 2.5 ? 5 : avg >= 2 ? 4 : avg >= 1.5 ? 3 : avg >= 1 ? 2 : 1;
  if (!d.allGood || per.some((x) => x === 0)) stars = Math.min(stars, 2);
  return { score, stars };
}
// 按推荐 (owner 2026-12-26): more stars first, then the earlier date.
function byRecommend(a: SelectionDay, b: SelectionDay): number {
  return dayScore(b).stars - dayScore(a).stars || a.date.localeCompare(b.date);
}
function Stars({ n }: { n: number }) {
  return (
    <span className="text-gold whitespace-nowrap" title={`推荐 ${n} 星`}>
      {"★".repeat(n)}
      <span className="opacity-25">{"★".repeat(5 - n)}</span>
    </span>
  );
}
// 24 山 → the 坐 side the 通勝 吉日課 uses (teacher: 四隅 卦 go to the side they lean to, 「坤…偏向申就屬於南」 is his
// example of reading the compass). Value = the side; the four 卦 appear twice, once per lean.
const SHAN: { label: string; zuo: string }[] = [
  ["壬", "北"], ["子", "北"], ["癸", "北"], ["丑", "北"], ["艮・偏丑", "北"], ["艮・偏寅", "東"], ["寅", "東"], ["甲", "東"], ["卯", "東"], ["乙", "東"],
  ["辰", "東"], ["巽・偏辰", "東"], ["巽・偏巳", "南"], ["巳", "南"], ["丙", "南"], ["午", "南"], ["丁", "南"], ["未", "南"], ["坤・偏未", "南"],
  ["坤・偏申", "西"], ["申", "西"], ["庚", "西"], ["酉", "西"], ["辛", "西"], ["戌", "西"], ["乾・偏戌", "西"], ["乾・偏亥", "北"], ["亥", "北"],
].map(([m, z]) => ({ label: `${m}山（算坐${z}）`, zuo: z }));
const FACING: Record<string, string> = { 北: "南", 南: "北", 東: "西", 西: "東" };
const NEEDS_ZUO = new Set<SelectionPurpose>(["安床", "移徙"]);
// The book's notes on each 吉日課 line (2027 通書 pp.117-118 安床, p.127 入宅, pp.122-123): the 周堂 grade printed after
// the hours, and 明星 (天賊日: 「天賊日宜明星或丙日時制」, only the listed hour).
function gradeNote(purpose: SelectionPurpose, grade?: string): string {
  if (!grade) return "";
  if (grade.includes("制")) return purpose === "移徙" ? "周堂欠清：书上说要用三皇符制化（制吉乃周堂欠清，宜三皇符制用）" : "周堂「制」：书上说要用红纸朱笔写（周堂制者宜红笺朱书）";
  if (/[顯曲傳]/.test(grade)) return purpose === "安床" ? "周堂吉星到房（显曲传星到此，贴房吉）" : "周堂吉星";
  return "周堂清（吉）";
}
// Book notes arrive as 「note:hours」.
function notePlain(n: string): string {
  const [note, hours = ""] = n.split(":");
  const hs = hours.split("").join("、") + "时";
  if (note === "節前") return `这天交节：书上${hs}在交节前，算上一个月`;
  if (note === "節後") return `这天交节：书上${hs}在交节后`;
  if (note === "明星") return `这天是天贼日，书上只取${hs}（明星时）`;
  return note;
}
// Book p.113 (owner 2026-12-26): some bad items are cleared by a 贵人, 禄 or 合; the day stays, with a plain note.
const FIX_PLAIN: Record<string, string> = { 贵人: "有贵人化解", 禄: "有禄（财禄）化解", 合: "有六合／三合化解" };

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
          .map((b) =>
            b.group
              ? `${BAD_PLAIN[b.kind]}（年、月、日、时凑齐${b.group}）`
              : b.kind === "箭刃"
                ? `${b.branches!.join("、")}两字同时出现在年月日时（${BAD_PLAIN[b.kind]}）`
                : `${b.branches!.map((x) => x + "日").join("、")}（${BAD_PLAIN[b.kind]}）`
          )
          .join("；")}
      </p>
      <p className="text-[10px] opacity-50">
        术语：{row.good.map((g) => `${g.kind}${(g.branches ?? g.stems)!.join("")}`).join("・")}・
        {row.bad.map((b) => `${b.kind}${b.branches?.join("") ?? b.group}`).join("・")}（「X日」指地支或天干是 X 的日子）
      </p>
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
/** 新版 summary: 找到 N 天 tile + 最推荐 banner (GLayout ScoreTile). */
function Summary({ count, months, verdict, note, best }: SummaryProps) {
  return (
    <ScoreTile
      lab="找到"
      num={count}
      sub={`天 · ${months < 0 ? "过去" : "未来"} ${Math.abs(months)} 个月`}
      eyebrow="结果摘要"
      verdict={verdict}
      note={note}
      banner={
        best && (
          <>
            最推荐：<em>{+best.date.slice(5, 7)}月{+best.date.slice(8, 10)}日（星期{WEEK[best.weekday]}）</em>
            <br />
            {best.line}
          </>
        )
      }
    />
  );
}

/** Which step-① source the days came from, and the months the book leaves empty for this 坐. */
function SourceNote({ res, purposeLabel }: { res: DateSelectionResponse; purposeLabel: string }) {
  const n = (src: string) => res.found.filter((d) => d.source === src).length;
  const [book, sanhe, general] = [n("book"), n("sanhe"), n("general")];
  const years = new Set(res.found.map((d) => +d.date.slice(0, 4)));
  const empty = res.bookEmptyMonths.filter((m) => years.has(m.year) || years.has(m.year + 1));
  return simplify(
    <div className="rounded-lg border border-gold/40 bg-gold/5 p-3 text-xs space-y-1">
      <p className="font-medium text-sm">① 通胜吉日课{res.zuo ? `（坐${res.zuo}朝${FACING[res.zuo]}）` : "（全年通用，不分坐山）"}</p>
      {book > 0 && <p>{book} 天来自通胜书的{purposeLabel}吉日课，再按每个人的本命筛过。</p>}
      {sanhe > 0 && <p className="text-gold">今年三煞在{res.zuo}，通胜书没有坐{res.zuo}的{purposeLabel}吉课。按老师的做法改用和太岁三合的日子（{sanhe} 天），并避开当月煞方。</p>}
      {general > 0 && <p className="opacity-80">{general} 天所在的年份还没输入通胜吉日课（已输入：{res.bookYears.join("、") || "无"}年），暂用一般通书宜忌代替，请再翻当年通胜书确认。</p>}
      {empty.length > 0 && <p className="opacity-70">书上不取的月份：{empty.map((m) => `${m.year}年${m.month}（${m.note}）`).join("、")}。</p>}
    </div>
  );
}

export default function DateSelection() {
  const [people, setPeople] = useState<Person[]>([blank(0)]);
  const [purpose, setPurposeRaw] = useState<Purpose>({ course: "移徙" });
  // 范围: 1/3/6/12 = the coming months; -12 = the past 12 months (owner 2026-12-26: to audit against past manual sheets).
  const [months, setMonths] = useState(3);
  const span = Math.abs(months);
  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today0 = new Date();
  const rangeStart = months < 0 ? ymd(new Date(today0.getFullYear(), today0.getMonth() - span, today0.getDate())) : todayStr();
  const rangeEnd = months < 0 ? todayStr() : ymd(new Date(today0.getFullYear(), today0.getMonth() + span, today0.getDate()));
  // House 坐山 for 安床 / 搬家 (index into SHAN), teacher's step ①.
  const [shan, setShan] = useState<number | null>(null);
  // 新婚安床 (owner 2026-12-26): drop the bride's 埋兒時; bride = index into people.
  const [newlywed, setNewlywed] = useState(false);
  const [bride, setBride] = useState(0);
  const [jianChu, setJianChu] = useState<string[]>([]);
  // Defaults per method (as each tool had before the merge): course → no 黄道 filter, good-for-everyone on;
  // general → 黄道 only, good-for-everyone off. Reset only when switching method.
  const [huangDaoOnly, setHuangDaoOnly] = useState(false);
  const [allGoodOnly, setAllGoodOnly] = useState(true);
  const [sortBy, setSortBy] = useState<"date" | "rank">("rank");
  const [limit, setLimit] = useState(60);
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
    if ("course" in purpose && NEEDS_ZUO.has(purpose.course) && shan === null) {
      setErr("请选房子的坐山（安床、搬家要按坐山查通胜吉日课）");
      return;
    }
    setBusy(true);
    setErr(null);
    setRes(null);
    setLimit(60);
    setGen(null);
    try {
      setLabels(people.map((p) => p.label));
      if ("course" in purpose) {
        const zuo = NEEDS_ZUO.has(purpose.course) ? SHAN[shan!]?.zuo : undefined;
        const brideIdx = purpose.course === "安床" && newlywed ? Math.min(bride, people.length - 1) : undefined;
        setRes(await getDateSelection(people.map((p) => `${p.date}T${p.time}:00`), purpose.course, span, zuo, brideIdx, rangeStart));
      } else {
        setGen(await searchGeneral(people, { purpose: purpose.general, months: span, jianChu, huangDaoOnly, allGoodOnly, start: rangeStart, end: rangeEnd }));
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
  if (sortBy === "rank") shown.sort(byRecommend);
  const manyYears = new Set(shown.map((d) => d.date.slice(0, 4))).size > 1;
  const courseLabel = isCourse ? PURPOSES.find((x) => x.key === (purpose as { course: SelectionPurpose }).course)!.label : "";
  const rejectedBy: Record<string, number> = {};
  // Only book days count as 「吉日课里有」; general / 三合太岁 days that were dropped are counted separately.
  const rejectedBook = res ? res.rejected.filter((r) => r.source === "book") : [];
  const rejectedOther = res ? res.rejected.length - rejectedBook.length : 0;
  for (const r of rejectedBook) for (const x of new Set(r.reasons)) rejectedBy[x] = (rejectedBy[x] ?? 0) + 1;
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
    const b = [...shown].sort(byRecommend)[0];
    const rejectedDays = rejectedBook.length;
    summary = {
      count: shown.length,
      months,
      verdict: multi ? `${good.length} 天对每一位都吉` : `${good.length} 天对你本命也吉`,
      note: (rejectedDays ? `另有 ${rejectedDays} 天在${courseLabel}吉日课里，但和${multi ? "某一位" : "你"}犯冲、杀、刑或箭刃，已排除。` : "") + (rejectedOther ? `${rejectedDays ? "还有" : "另有"} ${rejectedOther} 天通书宜${courseLabel}，但和${multi ? "某一位" : "你"}犯冲、杀、刑或箭刃，已排除。` : ""),
      best: b ? { date: b.date, weekday: b.weekday, line: `${"★".repeat(dayScore(b).stars)}・${b.source === "book" ? "通胜吉日课有这天" : b.source === "sanhe" ? "三合太岁日" : `${b.date.slice(0, 4)}年通胜吉课未输入，按一般通书宜${courseLabel}`}，${b.allGood ? (multi ? "每一位都是吉日" : "对你本命也是吉日") : "不冲任何人"}；吉时 ${b.goodHours.map((h) => h.zhi).join("、")}` } : null,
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
            ? "安床、搬家、开业、上招牌照老师的通胜择日法：① 先查通胜书的吉日课（安床、搬家按房子坐山）② 再去掉和每个人本命冲、杀、刑、刃的日子和时辰 ③ 最后看当天通书宜忌。"
            : "这个用途按通书一般说法（宜忌、建除、黄道）加上每个人的本命吉凶来挑。"}
        </p>
      </div>
      {isCourse && NEEDS_ZUO.has((purpose as { course: SelectionPurpose }).course) && (
        <div>
          <p className="text-xs opacity-60 mb-1">房子坐山（用罗盘量；坐＝房子背后的方向，和大门朝向相反）</p>
          <select value={shan ?? ""} onChange={(e) => setShan(e.target.value === "" ? null : +e.target.value)}
            className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1.5 text-sm">
            <option value="">请选坐山…</option>
            {(["北", "東", "南", "西"] as const).map((z) => (
              <optgroup key={z} label={`坐${z}朝${FACING[z]}`}>
                {SHAN.map((x, i) => x.zuo === z && <option key={i} value={i}>{x.label}</option>)}
              </optgroup>
            ))}
          </select>
          <p className="text-[11px] opacity-60 mt-1">艮、巽、坤、乾这四个山在两边中间：罗盘指针偏向哪一个字，就算哪一边。</p>
        </div>
      )}
      {isCourse && (purpose as { course: SelectionPurpose }).course === "安床" && (
        <div className="text-sm space-y-1">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={newlywed} onChange={(e) => setNewlywed(e.target.checked)} />
            新婚安床
          </label>
          {newlywed && (
            <label className="flex items-center gap-2 text-xs">
              女方是
              <select value={Math.min(bride, people.length - 1)} onChange={(e) => setBride(+e.target.value)}
                className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1 text-sm">
                {people.map((p, i) => <option key={i} value={i}>{p.label}</option>)}
              </select>
            </label>
          )}
          {newlywed && <p className="text-[11px] opacity-60">通书：新婚安床忌「埋儿时」，按女方生年去掉一个时辰（子午卯酉年生忌丑时，寅申巳亥忌申时，辰戌丑未忌卯时）。</p>}
        </div>
      )}
      {!isCourse && <div>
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
      </div>}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm items-center">
        {!isCourse && (
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={huangDaoOnly} onChange={(e) => setHuangDaoOnly(e.target.checked)} />
            只要黄道吉日
          </label>
        )}
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={allGoodOnly} onChange={(e) => setAllGoodOnly(e.target.checked)} />
          {multi ? "只看对每一位都吉的日子" : "只看对你本命也吉的日子"}
        </label>
        <label className="flex items-center gap-1.5">
          范围
          <select value={months} onChange={(e) => setMonths(+e.target.value)} className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1 text-sm">
            {[1, 3, 6, 12, -12].map((m) => (
              <option key={m} value={m}>{m < 0 ? `过去${-m}个月（核对用）` : `未来${m}个月`}</option>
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
      <StepHead n={3} title="找到的日子" sub="点一天看详情。星越多越好（1–5 星）：看每个人在这天有几个吉项（被化解的凶项扣掉），有人一个吉项都没有最多 2 星。" />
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

          <SourceNote res={res} purposeLabel={courseLabel} />
          <p className="text-xs opacity-60">
            找到 {shown.length} 天
            {allGoodOnly && filtered.length > shown.length ? `（另有 ${filtered.length - shown.length} 天不冲任何人，但不是对每个人都吉，取消勾选就会列出）` : ""}
            {res.found.length > filtered.length && `；${res.found.length - filtered.length} 天因为建除或黑道被筛掉`}
            {Object.keys(rejectedBy).length > 0 &&
              `；吉日课里有、但被排除的：` +
                Object.entries(rejectedBy)
                  .map(([k, n]) => {
                    const [idx, kind] = k.split(":");
                    return `${labels[+idx]}${BAD_PLAIN[kind]} ${n} 天`;
                  })
                  .join("、")}
            {rejectedOther > 0 && `；一般通书或三合太岁日被排除 ${rejectedOther} 天`}
          </p>
          <p className="flex items-center gap-2 text-xs">
            <span className="opacity-60">排序</span>
            {(["rank", "date"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setSortBy(k)}
                className={`px-2 py-0.5 rounded-full border ${sortBy === k ? "border-gold text-gold" : "border-black/10 dark:border-white/10 opacity-70"}`}>
                {k === "rank" ? "按推荐" : "按日期"}
              </button>
            ))}
          </p>

          {shown.slice(0, limit).map((d) => (
            <div key={d.date} className="border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm space-y-1">
              <p className="flex flex-wrap items-center gap-x-3">
                <span className="font-medium">
                  {manyYears && `${d.date.slice(0, 4)}年`}{+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日 星期{WEEK[d.weekday]}
                </span>
                <span className="text-xs opacity-60">农历{d.lunar}</span>
                <span className="ml-auto flex items-center gap-1.5 text-xs">
                  <Stars n={dayScore(d).stars} />
                </span>
              </p>
              <p className="text-xs">
                <span className="opacity-60">① </span>
                {d.source === "book" ? (
                  <span className="text-jade dark:text-jadeDark">通胜{courseLabel}吉日课{res.zuo ? `（坐${res.zuo}）` : ""}有这一天</span>
                ) : d.source === "sanhe" ? (
                  <span className="text-gold">三合太岁日（今年三煞在{res.zuo}，通胜没有坐{res.zuo}的吉课）</span>
                ) : (
                  <span className="opacity-70">一般通书宜{d.yiMatched.join("、")}（这一年的通胜吉课还没输入）</span>
                )}
              </p>
              {(d.grade || d.bookNote) && (
                <p className="text-xs opacity-80">
                  {[gradeNote((purpose as { course: SelectionPurpose }).course, d.grade), ...(d.bookNote ?? "").split("、").filter(Boolean).map(notePlain)].filter(Boolean).join("；")}
                </p>
              )}
              {d.people.map((pd, i) => (
                <p key={i} className="text-xs">
                  <span className="opacity-70">{labels[i]}：</span>
                  {pd.good.length ? (
                    <span className="text-jade dark:text-jadeDark">{families(pd.good).map((f) => FAMILY_PLAIN[f]).join("、")}</span>
                  ) : (
                    <span className="opacity-60">平（不冲不犯）</span>
                  )}
                  {pd.fixes.map((f, j) => (
                    <span key={j} className="opacity-70">
                      {"　"}本来有{BAD_PLAIN[f.kind]}，{FIX_PLAIN[f.by]}，可以用{f.hour ? "（要用下面列出的吉时）" : ""}
                    </span>
                  ))}
                </p>
              ))}
              <p className="text-xs">
                <span className="opacity-60">
                  {d.source === "book"
                    ? `吉时（通胜列出${d.bookHours!.split("").join("、")}时，已去掉对${multi ? "任何一位" : "你"}不利的${res.buryHour ? `和新婚埋儿时${res.buryHour}时` : ""}；子时指当天 00:00–00:59）`
                    : d.hoursNotHuangDao ? "吉时（这天没有合适的黄道时辰，以下时辰对每个人都可以）" : "吉时"}{" "}
                </span>
                {d.goodHours.map((h) => `${h.zhi}时 ${h.range}`).join("、")}
              </p>
              <p className="text-xs">
                <span className="opacity-60">③ 当天通书：</span>
                <span className="text-jade dark:text-jadeDark">宜</span> {d.yi.slice(0, 8).join("、") || "—"}
                <span className="text-seal ml-2">忌</span> {d.ji.slice(0, 8).join("、") || "—"}
              </p>
              <p className="text-[10px] opacity-50">
                术语：{dayScore(d).score}分・{d.dayGz}日{d.grade ? `・周堂${d.grade}` : ""}・{d.jianChu}日・{d.huangDao ? "黄道" : "黑道"}（择日法不看建除黄道）・{d.people.map((pd, i) => `${labels[i]}${pd.good.join("") || "无"}${pd.fixes.map((f) => `・${f.kind}被${f.by}化解`).join("")}`).join("・")}
              </p>
            </div>
          ))}
          {shown.length > limit && (
            <button type="button" onClick={() => setLimit((n) => n + 60)}
              className="w-full rounded-lg border border-dashed border-black/20 dark:border-white/20 py-2 text-sm opacity-80">
              已列出 {limit} 天，还有 {shown.length - limit} 天 · 再显示 {Math.min(60, shown.length - limit)} 天
            </button>
          )}
          <p className="text-[10px] opacity-50">
            照老师「基础择日学」的三步：① 安床、搬家查当年通胜书（蔡炳圳通书）按坐山的吉日课，开市、上招牌查全年吉日课，吉时用书上列的；今年三煞那一边的坐山书上没有吉课，按老师的做法改用三合太岁的日子（仍要通书宜、仍避开当月煞方）；那一年的通胜吉课还没输入时，用一般通书的宜忌代替，并会注明。② 每个人的本命（蔡炳圳通书「六十甲子本命宜忌」p.113）：日、时相冲才算，月、年冲可用；三杀日、时都忌，真三杀不能化解，其他三杀有贵人可用；三刑只看日，贵人、禄、六合、三合可化解；箭刃两字在年月日时同时出现才算，贵人或六合、三合可化解；回头贡杀不能化解。③ 当天的通书宜忌列出来给你再确认。结婚、安葬不能用通胜择日法。
          </p>
        </div>
      )}
      </div>
      </div>
    </div>
    </div>
  );
}

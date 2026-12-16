import { useState } from "react";
import { getDateSelection, type BenMingRow, type DateSelectionResponse, type FamilyMember, type SelectionPurpose } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { simplify } from "../lib/simplify";

// 择日 card (owner 2026-12-17; title 「择日」 per owner): the course's 基础择日学 method for 1-5 people (worker lib/dateSelection.ts).
// Plain words first; the 本命 table terms (堆禄, 进马, 箭刃…) sit in separable 「术语」 lines.

const PURPOSES: { key: SelectionPurpose; label: string }[] = [
  { key: "安床", label: "安床" },
  { key: "移徙", label: "搬家" },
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

interface Person {
  label: string;
  date: string;
  time: string;
}
const blank = (i: number): Person => ({ label: `第${i + 1}位`, date: "", time: "12:00" });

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

export default function DateSelection({ firstPerson }: { firstPerson?: { date: string; time: string } }) {
  const [people, setPeople] = useState<Person[]>([blank(0)]);
  const [purpose, setPurpose] = useState<SelectionPurpose>("移徙");
  const [months, setMonths] = useState(3);
  const [allGoodOnly, setAllGoodOnly] = useState(true);
  const [res, setRes] = useState<DateSelectionResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const update = (i: number, patch: Partial<Person>) => setPeople((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  async function search() {
    if (people.some((p) => !p.date)) {
      setErr("请输入每一位的出生日期");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      setRes(await getDateSelection(people.map((p) => `${p.date}T${p.time}:00`), purpose, months));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "计算失败");
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean) => "px-2.5 py-1 rounded-lg text-xs border " + (on ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10");
  const inputCls = "w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-seal";
  const shown = res ? res.found.filter((d) => !allGoodOnly || d.allGood) : [];
  const labels = res ? people.map((p) => p.label) : [];
  const rejectedBy: Record<string, number> = {};
  if (res) for (const r of res.rejected) for (const x of new Set(r.reasons)) rejectedBy[x] = (rejectedBy[x] ?? 0) + 1;

  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
      <div>
        <p className="text-sm font-medium">择日</p>
        <p className="text-xs opacity-60">
          可以一起帮最多 5 个人选日子（家人、合伙人）：通书当天要宜，避开每个人的相冲、三杀、三刑、箭刃，再挑对每个人都吉的日子。
          <span className="text-seal">结婚、安葬不能用这个方法。</span>
        </p>
      </div>

      <div className="space-y-2">
        {people.map((p, i) => (
          <div key={i} className="border border-black/10 dark:border-white/10 rounded-lg p-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <input value={p.label} onChange={(e) => update(i, { label: e.target.value })} className={inputCls + " flex-1"} aria-label="称呼" />
              {i === 0 && firstPerson?.date && (
                <button onClick={() => update(0, { date: firstPerson.date, time: firstPerson.time })} className="text-xs border border-black/10 dark:border-white/10 rounded-lg px-2 py-1.5 whitespace-nowrap">
                  用上面的生日
                </button>
              )}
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
                update(i, { label: m.name, date, time });
              }}
            />
            <div className="flex gap-2">
              <input type="date" value={p.date} onChange={(e) => update(i, { date: e.target.value })} className={inputCls} aria-label="出生日期" />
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
        <p className="text-xs opacity-60 mb-1">要做什么</p>
        <div className="flex flex-wrap gap-1.5">
          {PURPOSES.map((x) => (
            <button key={x.key} onClick={() => setPurpose(x.key)} className={chip(purpose === x.key)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm items-center">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={allGoodOnly} onChange={(e) => setAllGoodOnly(e.target.checked)} />
          只看对每个人都吉的日子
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
            找到 {shown.length} 天{allGoodOnly && res.found.length > shown.length ? `（另有 ${res.found.length - shown.length} 天不冲任何人，但不是对每个人都吉，取消勾选就会列出）` : ""}
            {Object.keys(rejectedBy).length > 0 &&
              `；通书宜${PURPOSES.find((x) => x.key === purpose)!.label}、但被排除的：` +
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
                <span className="text-xs opacity-60">{d.jianChu}日・{d.huangDao ? "黄道" : "黑道"}</span>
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
            按课程「基础择日学」的通胜择日法计算：本命表（三合、贵人、禄马、冲杀刑刃）每年都一样，已按规则算好；「宜不宜搬家、开市」用的是一般通书的宜忌，不是老师用的当年通胜书。选定日子后，请再翻当年通胜书的吉日课（按房子坐山）确认。吉时是通书黄道时辰，已去掉和任何一位相冲的时辰。
          </p>
        </div>
      )}
    </div>
  );
}

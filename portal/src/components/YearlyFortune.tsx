import { useState } from "react";
import { getYearlyFortune, type YearlyFortuneResponse, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";

export default function YearlyFortune() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [result, setResult] = useState<YearlyFortuneResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!date) {
      setError("请输入出生日期");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const birthDatetime = `${date}T${time}:00`;
      const r = await getYearlyFortune(birthDatetime, gender === "male", Number(year));
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
  }

  return (
    <div className="max-w-3xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">流年运势分析</h2>
      <p className="text-xs opacity-60 mb-6">输入出生日期、时间、性别与查询年份，计算流年干支、十神、大運、流月与合化关系。</p>
      <p className="text-xs bg-gold/10 border border-gold/30 text-gold rounded-lg px-3 py-2 mb-6">
        提醒：以下均为标准古法命理事实（四柱、十神、大運、流年太岁、合化关系），已对照真实案例核实无误。文字解说由AI根据这些事实与课程内容生成，仅供参考，非专业意见。
      </p>

      <div className="bg-white border border-black/10 rounded-lg p-5 space-y-3">
        <MemberPicker onSelect={handleMemberSelect} />
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生时间</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="w-28">
            <label className="block text-xs opacity-60 mb-1">查询年份</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setGender("male")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "male" ? "bg-seal text-white border-seal" : "border-black/10")
            }
          >
            男
          </button>
          <button
            onClick={() => setGender("female")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "female" ? "bg-seal text-white border-seal" : "border-black/10")
            }
          >
            女
          </button>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "计算中…（若需生成AI解说可能需要几秒）" : "计算"}
        </button>
      </div>

      {result && (
        <div className="mt-6 space-y-5">
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">
              {result.targetYear}年 流年：{result.yearGanzhi} · 十神：{result.yearTenGod}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div>
                <span className="opacity-60">本命四柱：</span>
                {result.baziChart.year.stem}
                {result.baziChart.year.branch} {result.baziChart.month.stem}
                {result.baziChart.month.branch} {result.baziChart.day.stem}
                {result.baziChart.day.branch} {result.baziChart.hour.stem}
                {result.baziChart.hour.branch}
              </div>
              <div>
                <span className="opacity-60">当前大運：</span>
                {result.currentLuckCycle
                  ? `${result.currentLuckCycle.ganzhi}（${result.currentLuckCycle.tenGod}，${result.currentLuckCycle.ageStart}-${result.currentLuckCycle.ageEnd}岁）`
                  : "无"}
              </div>
              <div>
                <span className="opacity-60">流年太岁：</span>
                {result.taiSuiLabels.length ? result.taiSuiLabels.join("、") : "无交涉"}
              </div>
              <div>
                <span className="opacity-60">合化：</span>
                {result.combinations.length
                  ? result.combinations.map((cb) => `${cb.pillarLabel}${cb.type}`).join("、")
                  : "无"}
              </div>
            </div>
          </div>

          {result.combinations.length > 0 && (
            <div className="bg-white border border-black/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">合化关系详情</p>
              <div className="space-y-1.5">
                {result.combinations.map((cb, i) => (
                  <div key={i} className="text-sm flex justify-between border-b border-black/5 py-1.5 last:border-0">
                    <span>
                      {cb.pillarLabel}柱 · {cb.type}
                    </span>
                    <span className="opacity-60">
                      {cb.natal} + {cb.flowing}
                      {cb.resultElement ? ` → ${cb.resultElement}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">流月運勢（{result.targetYear}年）</p>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {result.monthlyPillars.map((m) => (
                <div key={m.monthLabel} className="border border-black/10 rounded-lg p-2 text-center">
                  <p className="text-[11px] opacity-50">{m.monthLabel}</p>
                  <p className="text-sm font-medium mt-0.5">{m.ganzhi}</p>
                  <p className="text-[11px] opacity-60">{m.tenGod}</p>
                </div>
              ))}
            </div>
          </div>

          {result.narrative ? (
            <div className="bg-white border border-black/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">运势解说</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{result.narrative}</p>
              {result.narrativeCitations.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {result.narrativeCitations.map((c, i) => (
                    <span key={i} className="text-xs border border-seal text-seal rounded px-2 py-0.5">
                      [{i + 1}] {c.course}
                      {c.program ? ` · ${c.program}` : ""} {c.locator ?? ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-black/10 rounded-lg p-5">
              <p className="text-xs opacity-60">暂无相关课程内容可生成文字解说，以上结构化命理事实仍然准确可用。</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

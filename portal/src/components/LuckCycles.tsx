import { useState } from "react";
import { getLuckCycles, type LuckCyclesResponse, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";

export default function LuckCycles() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [result, setResult] = useState<LuckCyclesResponse | null>(null);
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
      const r = await getLuckCycles(birthDatetime, gender === "male");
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
      <h2 className="text-base font-semibold mb-1">八字流年大運圖表</h2>
      <p className="text-xs opacity-60 mb-6">计算大運（约10年一运）与流年太岁提醒。</p>
      <p className="text-xs bg-gold/10 border border-gold/30 text-gold rounded-lg px-3 py-2 mb-6">
        提醒：大運起運年齡採用標準古法算法，但尚未對照您提供的真實八字終身報告樣本核實，請視為「按標準方法計算」而非「已完全驗證」。流年太岁部分（值太岁/冲太岁/刑太岁/害太岁）已內部核對過，可靠。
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
        </div>

        <div>
          <label className="block text-xs opacity-60 mb-1">性别</label>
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
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "计算中…" : "计算"}
        </button>
      </div>

      {result && (
        <div className="mt-6 space-y-5">
          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">
              大運（{result.luckCycles.forward ? "順排" : "逆排"}，起運年齡 {result.luckCycles.startAge} 岁）
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {result.luckCycles.pillars.map((p, i) => (
                <div key={i} className="border border-black/10 rounded-lg p-2 text-center">
                  <p className="text-[11px] opacity-50">{p.ageStart}-{p.ageEnd}岁</p>
                  <p className="text-sm font-medium mt-0.5">{p.ganzhi}</p>
                  <p className="text-[11px] opacity-60">{p.tenGod}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">流年太岁（本命年支：{result.personYearBranch}）</p>
            <div className="space-y-1.5">
              {result.taiSuiByYear.map((y) => (
                <div key={y.year} className="flex items-center justify-between text-sm border-b border-black/5 py-1.5 last:border-0">
                  <span>{y.year}年（{y.yearBranch}）</span>
                  <span className={y.labels.length ? "text-seal" : "opacity-40"}>
                    {y.labels.length ? y.labels.join("、") : "无太岁交涉"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

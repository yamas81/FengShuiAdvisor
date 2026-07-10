import { useState } from "react";
import { getPersonalDirections, type PersonalDirectionsResponse } from "../lib/api";

const DIRECTION_LABELS: Record<string, string> = {
  N: "北",
  NE: "东北",
  E: "东",
  SE: "东南",
  S: "南",
  SW: "西南",
  W: "西",
  NW: "西北",
};

const GOOD = new Set(["生氣", "天醫", "延年", "伏位"]);

export default function PersonalDirections() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [result, setResult] = useState<PersonalDirectionsResponse | null>(null);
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
      const r = await getPersonalDirections(birthDatetime, gender === "male");
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">個人吉方</h2>
      <p className="text-xs opacity-60 mb-6">输入出生日期、时间与性别，计算贵人、驿马、桃花、文昌方位与八宅吉凶方。</p>

      <div className="bg-white border border-black/10 rounded-lg p-5 space-y-3">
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
              {result.yearPillar}年 · 日主 {result.dayPillar[0]} · 命卦 {result.gua}
            </p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="opacity-60">贵人方：</span>
                {result.guiRen.join("、")}
              </div>
              <div>
                <span className="opacity-60">驿马方：</span>
                {result.yiMa}
              </div>
              <div>
                <span className="opacity-60">桃花方：</span>
                {result.taoHua}
              </div>
              <div>
                <span className="opacity-60">文昌方：</span>
                {result.wenChang}
              </div>
            </div>
          </div>

          <div className="bg-white border border-black/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">個人吉凶方配24山（八宅）</p>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(result.directions).map(([dir, label]) => (
                <div
                  key={dir}
                  className={
                    "rounded-lg p-3 text-center border " +
                    (GOOD.has(label) ? "border-jade/40 bg-jade/5" : "border-seal/30 bg-seal/5")
                  }
                >
                  <p className="text-xs opacity-60">{DIRECTION_LABELS[dir]}</p>
                  <p className={"text-sm font-medium mt-0.5 " + (GOOD.has(label) ? "text-jade" : "text-seal")}>
                    {label}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-xs opacity-50 mt-3">绿色为吉方（生氣/天醫/延年/伏位），红色为凶方。</p>
          </div>
        </div>
      )}
    </div>
  );
}

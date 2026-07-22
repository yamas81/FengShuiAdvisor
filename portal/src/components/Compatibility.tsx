import { useState } from "react";
import { getCompatibility, type CompatibilityResult } from "../lib/api";
import { simplify } from "../lib/simplify";

const RELATION_COLOR: Record<CompatibilityResult["relation"], string> = {
  合: "text-jade dark:text-jadeDark",
  同: "text-jade dark:text-jadeDark",
  衝: "text-seal",
  害: "text-seal",
  無: "opacity-60",
};

export default function Compatibility() {
  const [dateA, setDateA] = useState("");
  const [dateB, setDateB] = useState("");
  const [result, setResult] = useState<CompatibilityResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!dateA || !dateB) {
      setError("请输入双方出生日期");
      return;
    }
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      const r = await getCompatibility(`${dateA}T12:00:00`, `${dateB}T12:00:00`);
      setResult(r.compatibility);
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">合婚判斷法</h2>
      <p className="text-xs opacity-60 mb-6">比較雙方年柱地支的關係，僅為簡易參考，非完整合婚分析。</p>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">甲方出生日期</label>
            <input
              type="date"
              value={dateA}
              onChange={(e) => setDateA(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">乙方出生日期</label>
            <input
              type="date"
              value={dateB}
              onChange={(e) => setDateB(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "比对中…" : "比对"}
        </button>
      </div>

      {result && (
        <div className="mt-6 bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
          <span className={"text-2xl font-semibold " + RELATION_COLOR[result.relation]}>{result.relation}</span>
          <span className="text-sm opacity-70 ml-3">{result.detail}</span>
        </div>
      )}
    </div>
  );
}

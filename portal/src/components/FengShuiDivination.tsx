import YearPicker from "./YearPicker";
import { currentLiuNianYear } from "../lib/liuNian";
import { useEffect, useState } from "react";
import { getFengshuiTools, type FengshuiToolsResponse } from "../lib/api";
import { simplify } from "../lib/simplify";

const CHAPTER_ORDER = ["大門篇", "明堂篇", "馬路篇", "宅相篇"];

export default function FengShuiDivination() {
  const [period, setPeriod] = useState("8");
  const [year, setYear] = useState(String(currentLiuNianYear()));
  const [data, setData] = useState<FengshuiToolsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeChapter, setActiveChapter] = useState<string>("全部");

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const p = period ? Number(period) : undefined;
      const y = year ? Number(year) : undefined;
      const r = await getFengshuiTools(p, y);
      setData(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "查詢失敗");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tips = data?.tips ?? [];
  const filteredTips = activeChapter === "全部" ? tips : tips.filter((t) => t.chapter === activeChapter);

  return simplify(
    <div className="max-w-4xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">風水鑑定</h2>
      <p className="text-xs opacity-60 mb-6">
        目前收錄：正零神水法、三元納氣速查、風水小貼士合集。玄空飛星排盤／城門訣／天龍八局等需要完整排盤的工具，因原始資料的關鍵對照表尚未能清楚辨識，暫未上線——避免在核實前呈現可能有誤的結果。
      </p>

      {/* 正零神水法 */}
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 mb-5">
        <p className="text-sm font-medium mb-1">正零神水法</p>
        <p className="text-xs opacity-60 mb-4">輸入元運期數（1-9），查詢正神／零神宮位。</p>
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <label className="block text-xs opacity-60 mb-1">元運期數</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  {n} 運
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs opacity-60 mb-1">年份（三元納氣）</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-28 bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
            <div className="mt-1">
              <YearPicker value={year} onPick={setYear} />
            </div>
          </div>
          <button
            onClick={submit}
            disabled={loading}
            className="bg-seal text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
          >
            {loading ? "查詢中…" : "查詢"}
          </button>
        </div>

        {error && <p className="text-xs text-red-600 mt-3">{error}</p>}

        {data?.zhengLingShen && (
          <div className="mt-4 flex gap-4">
            <div className="flex-1 bg-jade/10 dark:bg-jade/15 border border-jade/30 rounded-lg p-3 text-center">
              <p className="text-[11px] opacity-60">正神（宜實、宜山）</p>
              <p className="text-2xl font-semibold text-jade dark:text-jadeDark">{data.zhengLingShen.zhengShen}</p>
            </div>
            <div className="flex-1 bg-sky-500/10 border border-sky-500/30 rounded-lg p-3 text-center">
              <p className="text-[11px] opacity-60">零神（宜虛、宜水）</p>
              <p className="text-2xl font-semibold text-sky-700 dark:text-sky-400">{data.zhengLingShen.lingShen}</p>
            </div>
          </div>
        )}

        {data?.threeEraQi && (
          <div className="mt-4 border-t border-black/10 dark:border-white/10 pt-4">
            <p className="text-xs opacity-60 mb-2">
              三元納氣 — {data.threeEraQi.year}年（尾數{data.threeEraQi.lastDigit}）：
              <span
                className={
                  "font-medium ml-1 " +
                  (data.threeEraQi.era === "當運氣"
                    ? "text-jade dark:text-jadeDark"
                    : data.threeEraQi.era === "失運氣"
                      ? "text-seal"
                      : "opacity-70")
                }
              >
                {data.threeEraQi.era}
              </span>
            </p>
            <p className="text-xs opacity-70 mb-2">{data.threeEraQi.adviceIfWater}</p>
            <p className="text-xs bg-seal/10 border border-seal/30 text-seal rounded-lg px-3 py-2">
              提醒：此規則目前只在一份真實學員作業的計算結果中得到印證，尚未在老師本人的原始講義找到明文依據，僅供參考。
            </p>
          </div>
        )}
      </div>

      {/* 風水小貼士合集 */}
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
        <p className="text-sm font-medium mb-1">風水小貼士合集</p>
        <p className="text-xs opacity-60 mb-4">
          {tips.length} 項常見形煞速查（大門篇／明堂篇／馬路篇全部收錄，宅相篇暫收錄2項；植物篇／五煞篇尚未收錄）。這是內容參考庫，判斷是否適用於某個實際房屋仍需現場照片或平面圖。
        </p>
        <div className="flex gap-1.5 flex-wrap mb-4">
          {["全部", ...CHAPTER_ORDER].map((ch) => (
            <button
              key={ch}
              onClick={() => setActiveChapter(ch)}
              className={
                "text-xs px-3 py-1.5 rounded-lg border " +
                (activeChapter === ch
                  ? "bg-seal text-white border-seal"
                  : "border-black/10 dark:border-white/10 opacity-70 hover:opacity-100")
              }
            >
              {ch}
            </button>
          ))}
        </div>
        <div className="space-y-3">
          {filteredTips.map((tip, i) => (
            <div key={i} className="border-b border-black/5 dark:border-white/5 pb-3 last:border-0 last:pb-0">
              <p className="text-sm font-medium">
                {tip.title} <span className="text-[10px] opacity-40 ml-1">{tip.chapter}</span>
              </p>
              <p className="text-xs opacity-70 mt-1">{tip.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

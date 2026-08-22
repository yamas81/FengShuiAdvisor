import { useEffect, useState } from "react";
import { getQimenTools, type QimenToolsResponse } from "../lib/api";
import { simplify } from "../lib/simplify";

function nowLocalDatetimeValue(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function QimenTools() {
  const [datetime, setDatetime] = useState(nowLocalDatetimeValue());
  const [data, setData] = useState<QimenToolsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const r = await getQimenTools(datetime ? new Date(datetime).toISOString() : undefined);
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

  return simplify(
    <div className="max-w-4xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">奇門排盤</h2>
      <p className="text-xs opacity-60 mb-2">
        目前收錄：驛馬星查詢、五陽時／五陰時主客判斷，以及六步驟框架／八神／九星／兵家奇門的參考內容。
      </p>
      <p className="text-xs bg-seal/10 border border-seal/30 text-seal rounded-lg px-3 py-2 mb-6">
        提醒：完整的「奇門排盤」（從時間直接算出值符值使、九星八門八神在九宮的完整分布）尚未上線——原始講義裡「節氣定局」對照表的圖片辨識不清，且同一講義的排盤示範結果圖也一樣模糊，目前沒有乾淨的方式可以自行核對，因此暫不提供，避免給出可能有誤卻很有把握的結果。
      </p>

      {/* 時間輸入 → 驛馬／主客 */}
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 mb-5">
        <p className="text-sm font-medium mb-1">驛馬星 ／ 主客判斷</p>
        <p className="text-xs opacity-60 mb-4">輸入日期時間，查詢當日地支的驛馬方位，以及當時時辰屬陽時或陰時、利主或利客。</p>
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <label className="block text-xs opacity-60 mb-1">日期時間</label>
            <input
              type="datetime-local"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
              className="bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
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

        {data && (
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="bg-jade/10 dark:bg-jade/15 border border-jade/30 rounded-lg p-3">
              <p className="text-[11px] opacity-60 mb-1">驛馬星（日支：{data.dayPillar[1]}）</p>
              <p className="text-lg font-semibold text-jade dark:text-jadeDark">
                {data.yiMa.yiMaBranch}（{data.yiMa.direction}）
              </p>
            </div>
            <div className="bg-gold/10 border border-gold/30 rounded-lg p-3">
              <p className="text-[11px] opacity-60 mb-1">
                主客判斷（時柱：{data.hostGuest.hourStem}{data.hostGuest.hourBranch}，{data.hostGuest.isYangShi ? "五陽時" : "五陰時"}）
              </p>
              <p className="text-lg font-semibold text-gold">利為{data.hostGuest.favors}</p>
            </div>
          </div>
        )}
      </div>

      {/* 六步驟框架 */}
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 mb-5">
        <p className="text-sm font-medium mb-1">六步驟框架</p>
        <p className="text-xs opacity-60 mb-4">老師本人在課程中親口說明的實戰應用順序，兩份不同錄影裡的說法互相一致。</p>
        <div className="space-y-3">
          {data?.sixSteps.map((s, i) => (
            <div key={s.step} className="flex gap-3">
              <div className="w-7 h-7 rounded-full bg-seal/10 text-seal border border-seal/30 flex items-center justify-center text-xs font-semibold shrink-0">
                {i + 1}
              </div>
              <div>
                <p className="text-sm font-medium">
                  {s.step} <span className="text-[11px] opacity-50 ml-1">{s.label}</span>
                </p>
                <p className="text-xs opacity-70 mt-0.5">{s.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
        {/* 八神 */}
        <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
          <p className="text-sm font-medium mb-3">八神</p>
          <div className="space-y-2">
            {data?.eightSpirits.map((sp) => (
              <p key={sp.name} className="text-xs">
                <span className={"font-medium " + (sp.isGood ? "text-jade dark:text-jadeDark" : "text-seal")}>{sp.name}</span>
                <span className="opacity-70 ml-2">{sp.meaning}</span>
              </p>
            ))}
          </div>
        </div>

        {/* 九星 */}
        <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
          <p className="text-sm font-medium mb-3">九星</p>
          <div className="space-y-2">
            {data &&
              Object.entries(data.nineStars).map(([name, star]) => (
                <p key={name} className="text-xs">
                  <span className={"font-medium " + (star.isGood ? "text-jade dark:text-jadeDark" : "text-seal")}>{name}</span>
                  <span className="opacity-70 ml-2">{star.meaning}</span>
                </p>
              ))}
          </div>
        </div>
      </div>

      {/* 兵家奇門 */}
      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
        <p className="text-sm font-medium mb-1">兵家奇門 · 百戰奇略</p>
        <p className="text-xs opacity-60 mb-4">原始講義約有百則，此處先收錄5則作為對話基礎，其餘尚待日後補充。</p>
        <div className="space-y-2">
          {data?.vignettes.map((v) => (
            <p key={v.name} className="text-xs">
              <span className="font-medium text-gold">{v.name}</span>
              <span className="opacity-70 ml-2">{v.gloss}</span>
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

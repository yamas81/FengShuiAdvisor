import { useState } from "react";
import {
  castHexagramNow,
  castHexagramFromNumbers,
  castHexagramFromPhone,
  castHexagramManual,
  type Hexagram,
} from "../lib/api";

// (bottom, middle, top): true = solid (yang), false = broken (yin)
const TRIGRAM_LINES: Record<string, [boolean, boolean, boolean]> = {
  乾: [true, true, true],
  兌: [true, true, false],
  離: [true, false, true],
  震: [true, false, false],
  巽: [false, true, true],
  坎: [false, true, false],
  艮: [false, false, true],
  坤: [false, false, false],
};
const TRIGRAM_NAMES = Object.keys(TRIGRAM_LINES);

function Line({ solid, highlight }: { solid: boolean; highlight: boolean }) {
  const color = highlight ? "bg-seal" : "bg-ink";
  return (
    <div className="flex gap-1.5 h-2.5">
      {solid ? (
        <div className={`flex-1 rounded-sm ${color}`} />
      ) : (
        <>
          <div className={`flex-1 rounded-sm ${color}`} />
          <div className={`flex-1 rounded-sm ${color}`} />
        </>
      )}
    </div>
  );
}

function HexagramDisplay({ h }: { h: Hexagram }) {
  const upperLines = TRIGRAM_LINES[h.upper];
  const lowerLines = TRIGRAM_LINES[h.lower];
  // lines from top (line 6) to bottom (line 1)
  const allLines = [...upperLines, ...lowerLines].reverse(); // index 0 = line6(top) ... index5 = line1(bottom)
  return (
    <div className="max-w-[140px] mx-auto space-y-2">
      {allLines.map((solid, i) => {
        const lineNumber = 6 - i; // top row is line 6
        return <Line key={i} solid={solid} highlight={lineNumber === h.movingLine} />;
      })}
    </div>
  );
}

type Mode = "now" | "numbers" | "phone" | "manual";

export default function HexagramCasting() {
  const [mode, setMode] = useState<Mode>("now");
  const [n1, setN1] = useState("");
  const [n2, setN2] = useState("");
  const [n3, setN3] = useState("");
  const [phone, setPhone] = useState("");
  const [upper, setUpper] = useState("乾");
  const [lower, setLower] = useState("坤");
  const [movingLine, setMovingLine] = useState("1");
  const [result, setResult] = useState<Hexagram | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError(null);
    setLoading(true);
    setResult(null);
    try {
      let res;
      if (mode === "now") {
        res = await castHexagramNow();
      } else if (mode === "numbers") {
        if (!n1 || !n2) throw new Error("请输入两个数字");
        res = await castHexagramFromNumbers(Number(n1), Number(n2), n3 ? Number(n3) : undefined);
      } else if (mode === "phone") {
        if (!phone) throw new Error("请输入电话号码");
        res = await castHexagramFromPhone(phone);
      } else {
        res = await castHexagramManual(upper, lower, Number(movingLine));
      }
      setResult(res.hexagram);
    } catch (e) {
      setError(e instanceof Error ? e.message : "起卦失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">易經起卦</h2>
      <p className="text-xs opacity-60 mb-6">梅花易数起卦法，支持現時起卦、報數起卦、電話起卦、指定起卦。</p>
      <p className="text-xs bg-gold/10 border border-gold/30 text-gold rounded-lg px-3 py-2 mb-6">
        提醒：此為標準古法起卦算法（約千年歷史，各家演算一致），但尚未對照真實斷卦案例核實，請視為「按標準方法計算」。
      </p>

      <div className="bg-white border border-black/10 rounded-lg p-5 space-y-4">
        <div className="flex gap-1.5 flex-wrap">
          {(
            [
              ["now", "現時起卦"],
              ["numbers", "報數起卦"],
              ["phone", "電話起卦"],
              ["manual", "指定起卦"],
            ] as [Mode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setResult(null);
                setError(null);
              }}
              className={
                "px-3 py-1.5 rounded-lg text-sm border " +
                (mode === m ? "bg-seal text-white border-seal" : "border-black/10 opacity-70")
              }
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "now" && <p className="text-xs opacity-60">将使用目前的日期与时间起卦。</p>}

        {mode === "numbers" && (
          <div className="flex gap-2">
            <input
              type="number"
              placeholder="数字一"
              value={n1}
              onChange={(e) => setN1(e.target.value)}
              className="flex-1 border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
            <input
              type="number"
              placeholder="数字二"
              value={n2}
              onChange={(e) => setN2(e.target.value)}
              className="flex-1 border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
            <input
              type="number"
              placeholder="动爻（可选）"
              value={n3}
              onChange={(e) => setN3(e.target.value)}
              className="flex-1 border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        )}

        {mode === "phone" && (
          <input
            type="tel"
            placeholder="电话号码"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
          />
        )}

        {mode === "manual" && (
          <div className="flex gap-2 items-center">
            <select
              value={upper}
              onChange={(e) => setUpper(e.target.value)}
              className="flex-1 border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            >
              {TRIGRAM_NAMES.map((t) => (
                <option key={t} value={t}>
                  上卦：{t}
                </option>
              ))}
            </select>
            <select
              value={lower}
              onChange={(e) => setLower(e.target.value)}
              className="flex-1 border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            >
              {TRIGRAM_NAMES.map((t) => (
                <option key={t} value={t}>
                  下卦：{t}
                </option>
              ))}
            </select>
            <select
              value={movingLine}
              onChange={(e) => setMovingLine(e.target.value)}
              className="w-28 border border-black/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  动爻：{n}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}

        <button
          onClick={submit}
          disabled={loading}
          className="w-full bg-seal text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "起卦中…" : "起卦"}
        </button>
      </div>

      {result && (
        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className="bg-white border border-black/10 rounded-lg p-5 text-center">
            <p className="text-xs opacity-60 mb-3">本卦</p>
            <HexagramDisplay h={result} />
            <p className="text-sm font-medium mt-3">
              {result.upper}上{result.lower}下
            </p>
            <p className="text-xs opacity-60 mt-1">动爻：第 {result.movingLine} 爻</p>
          </div>
          <div className="bg-white border border-black/10 rounded-lg p-5 text-center">
            <p className="text-xs opacity-60 mb-3">变卦</p>
            <HexagramDisplay h={{ ...result, upper: result.changedUpper, lower: result.changedLower, movingLine: -1 }} />
            <p className="text-sm font-medium mt-3">
              {result.changedUpper}上{result.changedLower}下
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

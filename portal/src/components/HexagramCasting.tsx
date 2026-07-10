import { useState } from "react";
import {
  castHexagramNow,
  castHexagramFromNumbers,
  castHexagramFromPhone,
  castHexagramManual,
  type CastResult,
  type HexagramInfo,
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
const TRIGRAM_ELEMENT: Record<string, string> = {
  乾: "金", 兌: "金", 離: "火", 震: "木", 巽: "木", 坎: "水", 艮: "土", 坤: "土",
};

function Line({ solid, highlight }: { solid: boolean; highlight: boolean }) {
  const color = highlight ? "bg-seal" : "bg-ink";
  return (
    <div className="flex items-center gap-1.5 h-2.5">
      {solid ? (
        <div className={`flex-1 h-full rounded-sm ${color}`} />
      ) : (
        <>
          <div className={`flex-1 h-full rounded-sm ${color}`} />
          <div className={`flex-1 h-full rounded-sm ${color}`} />
        </>
      )}
      {highlight && <span className="w-1.5 h-1.5 rounded-full bg-seal shrink-0" />}
    </div>
  );
}

function HexagramDisplay({ upper, lower, bodyRole }: { upper: string; lower: string; bodyRole: "upper" | "lower" }) {
  const upperLines = TRIGRAM_LINES[upper];
  const lowerLines = TRIGRAM_LINES[lower];
  const allLines = [...upperLines, ...lowerLines].reverse(); // index0=line6(top) ... index5=line1(bottom)
  const useRole = bodyRole === "upper" ? "lower" : "upper";
  return (
    <div className="max-w-[130px] mx-auto space-y-2">
      {allLines.map((solid, i) => {
        const isUpperHalf = i < 3; // top 3 rows belong to the upper trigram
        const highlight = (isUpperHalf ? "upper" : "lower") === useRole;
        return <Line key={i} solid={solid} highlight={highlight} />;
      })}
    </div>
  );
}

function HexagramCard({ label, info }: { label: string; info: HexagramInfo }) {
  const useTri = info.bodyRole === "upper" ? info.lower : info.upper;
  const bodyTri = info.bodyRole === "upper" ? info.upper : info.lower;
  const isGood = info.grade.includes("吉");
  return (
    <div className="bg-white border border-black/10 rounded-lg p-4 text-center">
      <p className="text-xs opacity-60 mb-3">{label}</p>
      <HexagramDisplay upper={info.upper} lower={info.lower} bodyRole={info.bodyRole} />
      <p className="text-sm font-medium mt-3">{info.name}</p>
      <p className="text-[11px] opacity-50 mt-1">
        體 {bodyTri}（{TRIGRAM_ELEMENT[bodyTri]}） · 用 {useTri}（{TRIGRAM_ELEMENT[useTri]}）
      </p>
      <p className={"text-xs font-medium mt-1 " + (isGood ? "text-jade" : "text-seal")}>
        {info.relation} · {info.grade}
      </p>
      <p className="text-xs opacity-70 mt-2 text-left leading-relaxed">{info.meaning}</p>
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
  const [result, setResult] = useState<CastResult | null>(null);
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
      setResult(res.cast);
    } catch (e) {
      setError(e instanceof Error ? e.message : "起卦失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">易經起卦</h2>
      <p className="text-xs opacity-60 mb-6">梅花易数起卦法，支持現時起卦、報數起卦、電話起卦、指定起卦。</p>
      <p className="text-xs bg-gold/10 border border-gold/30 text-gold rounded-lg px-3 py-2 mb-6">
        提醒：本卦/互卦/變卦的名稱、體用五行生克關係，已對照真實案例逐一核實無誤。每卦下方的解說為標準古法卦義（以簡單文字重新撰寫），僅供參考。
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
        <div className="mt-6">
          <p className="text-xs opacity-60 mb-3">動爻：第 {result.movingLine} 爻</p>
          <div className="grid sm:grid-cols-3 gap-4">
            <HexagramCard label="本卦" info={result.original} />
            <HexagramCard label="互卦" info={result.mutual} />
            <HexagramCard label="變卦" info={result.changed} />
          </div>
        </div>
      )}
    </div>
  );
}

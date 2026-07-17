import { useState } from "react";
import {
  getBaziComprehensive,
  getCompatibility,
  getLuckCycles,
  getYearlyFortune,
  getWealthAnalysis,
  type BaziComprehensiveResponse,
  type CompatibilityResult,
  type FamilyMember,
  type Pillar,
  type LuckCyclesResponse,
  type YearlyFortuneResponse,
  type WealthAnalysisResponse,
} from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { simplify } from "../lib/simplify";

const RELATION_COLOR: Record<CompatibilityResult["relation"], string> = {
  合: "text-jade dark:text-jadeDark",
  同: "text-jade dark:text-jadeDark",
  衝: "text-seal",
  害: "text-seal",
  無: "opacity-60",
};

// 天干/地支五行 (classical, public-domain lookup) — same tables as PersonalDirections.tsx's
// 八字圖表 card, duplicated here rather than shared since this project's convention is small
// per-component lookup tables.
const STEM_ELEMENT: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const BRANCH_ELEMENT: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};
const WUXING_COLOR: Record<string, string> = {
  木: "text-jade dark:text-jadeDark", 火: "text-seal", 土: "text-amber-700 dark:text-amber-400", 金: "text-gold", 水: "text-sky-700 dark:text-sky-400",
};

// 貴人/驛馬/桃花/文昌 — same explanations as PersonalDirections.tsx's 個人資料 card (kept in
// sync there), duplicated here per this project's convention of small per-component lookup
// tables. See that file's comment for the 2026-07-17 correction history (the star meaning
// is read from whether the branch appears in the person's own chart / is hit by 大運/流年,
// not primarily from the zodiac annotation — that's a secondary folk-practice reading).
const DIRECTION_LABELS: Record<string, string> = {
  N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北",
};
const BRANCH_COMPASS: Record<string, string> = {
  子: "N", 丑: "NE", 寅: "NE", 卯: "E", 辰: "SE", 巳: "SE",
  午: "S", 未: "SW", 申: "SW", 酉: "W", 戌: "NW", 亥: "NW",
};
function starMeaning(label: string, value: string): string {
  const mechanic =
    "看的是這個地支有沒有出現在您自己八字的年、月、日、時任一支中——出現了，代表這個特質已經內建在命局裡；" +
    "將來大運或流年剛好行到這個地支時，也會是這個主題被「啟動」、特別明顯的一段時期。";
  switch (label) {
    case "貴人":
      return `「貴人」代表命中容易得到他人相助的能力。${mechanic}出現或行到時，比平常更容易遇到願意在關鍵時刻拉你一把的人、逢凶化吉。旁邊標註的生肖（如虎、馬）是民間常見的通俗參考——不少人也把出生年剛好是這個生肖的對象，視為生活中較容易遇到的貴人，但這是實務上的延伸用法，並非八字理論本身唯一的判斷依據。`;
    case "驛馬":
      return `「驛馬」代表變動、移動與奔波的傾向。${mechanic}出現或行到時，出差、搬家、換工作、留學等變動較容易發生，也比較適合主動求變、出外發展。旁邊的生肖只是這個地支對應的生肖標示，沒有額外涵義。`;
    case "桃花":
      return `「桃花」代表人緣與異性緣、社交魅力。${mechanic}出現或行到時，人際互動與合作機會通常較為順利，也容易成為團體中的焦點。旁邊標註的生肖（如馬）同樣是民間通俗參考：部分人也把這個生肖的對象，視為較容易來電、投緣的類型，但同樣是延伸用法。`;
    case "文昌":
      return `「文昌」代表讀書、考試、文書工作與靈感智慧。${mechanic}出現或行到時，學習能力、考試運、需要動腦的表現通常較佳。地支${value}在風水上也對應${DIRECTION_LABELS[BRANCH_COMPASS[value]] ?? value}方（標準二十四山方位，與其他頁面「個人吉凶方」用的八宅算法是不同系統）——有些人會把書桌或座位朝向這個方位，作為活化文昌運的參考做法。`;
    default:
      return "";
  }
}
const BRANCH_ZODIAC: Record<string, string> = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇", 午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};
function annotateBranches(value: string): string {
  return value
    .split("、")
    .map((b) => (BRANCH_ZODIAC[b] ? `${b}(${BRANCH_ZODIAC[b]})` : b))
    .join("、");
}

// 財富八字 (merged in 2026-07-17, owner: "把财富八字也并列到八字全解") — lookup tables and the
// VaultCompass SVG ported over verbatim from the former standalone WealthBazi.tsx. Reuses this
// file's existing DIRECTION_LABELS rather than redeclaring an identical copy.
const VAULT_OBJECT_ICON: Record<string, string> = {
  "金屬聚寶盆／保險箱": "🏺",
  鹽晶燈: "🧂",
  "木質聚寶盆／盆栽植物": "🪴",
};
const NOBLE_TYPE_PLAIN: Record<string, string> = {
  天乙貴人: "命理中最重要的貴人星之一：遇到困難時，比較容易得到他人及時伸出援手，幫您化解危機、逢凶化吉。",
  太極貴人: "象徵智慧與貴人運：比較容易得到有智慧、有能力的人指點提拔，也代表您本身具備解決問題的悟性與直覺。",
};
const TEN_GOD_PLAIN_LABEL: Record<string, string> = {
  比肩: "人脈與自我",
  劫財: "社交與競爭",
  食神: "才華與享受",
  傷官: "表達與創新",
  正官: "責任與管理",
  七殺: "開創與衝勁",
  正財: "務實理財",
  偏財: "投資與機會財",
  正印: "學習與名譽",
  偏印: "專業與直覺",
};
const MOUNTAIN_ORDER = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];
const BRANCH_MOUNTAINS = new Set(["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]);

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

function wedgePath(cx: number, cy: number, r0: number, r1: number, startAngle: number, endAngle: number) {
  const p0 = polarPoint(cx, cy, r1, startAngle);
  const p1 = polarPoint(cx, cy, r1, endAngle);
  const p2 = polarPoint(cx, cy, r0, endAngle);
  const p3 = polarPoint(cx, cy, r0, startAngle);
  return `M ${p0.x} ${p0.y} A ${r1} ${r1} 0 0 1 ${p1.x} ${p1.y} L ${p2.x} ${p2.y} A ${r0} ${r0} 0 0 0 ${p3.x} ${p3.y} Z`;
}

function VaultCompass({
  majorVaultBranches,
  presentVaultBranches,
}: {
  majorVaultBranches: { branch: string }[];
  presentVaultBranches: { branch: string }[];
}) {
  const majorBranches = new Set(majorVaultBranches.map((v) => v.branch));
  const presentBranches = new Set(presentVaultBranches.map((v) => v.branch));
  const cx = 150;
  const cy = 150;
  const r0 = 78;
  const r1 = 138;

  return simplify(
    <svg viewBox="0 0 300 300" className="max-w-[280px] mx-auto w-full">
      {MOUNTAIN_ORDER.map((m, i) => {
        const startAngle = i * 15 - 7.5;
        const endAngle = i * 15 + 7.5;
        const midAngle = i * 15;
        const isMajor = majorBranches.has(m);
        const isPresent = presentBranches.has(m);
        const isBranch = BRANCH_MOUNTAINS.has(m);
        const fillClass = isMajor ? "fill-gold" : isPresent ? "fill-jade dark:fill-jadeDark" : "fill-current";
        const fillOpacity = isMajor ? 0.35 : isPresent ? 0.18 : isBranch ? 0.04 : 0.02;
        const labelPos = polarPoint(cx, cy, (r0 + r1) / 2, midAngle);
        return (
          <g key={m}>
            <path
              d={wedgePath(cx, cy, r0, r1, startAngle, endAngle)}
              className={fillClass}
              fillOpacity={fillOpacity}
              stroke="currentColor"
              strokeOpacity={0.15}
              strokeWidth={1}
            />
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={isMajor || isPresent ? 13 : 11}
              fontWeight={isMajor ? 700 : isPresent ? 600 : 400}
              className={isMajor ? "fill-gold" : isPresent ? "fill-jade dark:fill-jadeDark" : "fill-current opacity-60"}
            >
              {m}
            </text>
          </g>
        );
      })}
      {/* Cardinal direction labels outside the ring */}
      {([
        ["北", 0],
        ["東", 90],
        ["南", 180],
        ["西", 270],
      ] as const).map(([label, angle]) => {
        const p = polarPoint(cx, cy, r1 + 18, angle);
        return (
          <text key={label} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={12} className="fill-current opacity-50">
            {label}
          </text>
        );
      })}
      <circle cx={cx} cy={cy} r={r0 - 6} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={1} />
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize={12} className="fill-gold font-medium">
        財庫
      </text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={12} className="fill-gold font-medium">
        方位
      </text>
    </svg>
  );
}

function PillarColumn({ label, pillar }: { label: string; pillar: Pillar }) {
  return simplify(
    <div className="border border-black/10 dark:border-white/10 rounded-lg overflow-hidden">
      <div className="bg-ink text-paper text-xs text-center py-1.5">
        {label} · {pillar.stemTenGod}
      </div>
      <div className="flex justify-center gap-4 py-2">
        <div className="text-center">
          <div className="text-lg font-medium">{pillar.stem}</div>
          <div className={`text-[10px] ${WUXING_COLOR[STEM_ELEMENT[pillar.stem]] ?? ""}`}>
            {STEM_ELEMENT[pillar.stem]}
          </div>
        </div>
        <div className="text-center">
          <div className="text-lg font-medium">{pillar.branch}</div>
          <div className={`text-[10px] ${WUXING_COLOR[BRANCH_ELEMENT[pillar.branch]] ?? ""}`}>
            {BRANCH_ELEMENT[pillar.branch]}
          </div>
        </div>
      </div>
      <div className="border-t border-black/10 dark:border-white/10 flex divide-x divide-black/5 dark:divide-white/5">
        {pillar.hiddenStems.map((hs, i) => (
          <div key={i} className="flex-1 text-center py-1.5">
            <div className="text-xs font-medium">{hs.stem}</div>
            <div className="text-[10px] opacity-50 leading-tight">
              {hs.tenGod.split("").map((ch, j) => (
                <div key={j}>{ch}</div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CompatibilityCard() {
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
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
      <p className="text-xs opacity-60 mb-1">合婚判斷法</p>
      <p className="text-[11px] opacity-50 mb-3">比較雙方年柱地支的關係，僅為簡易參考，非完整合婚分析。</p>
      <div className="flex gap-3 items-end">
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
        <button
          onClick={submit}
          disabled={loading}
          className="bg-seal text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "比对中…" : "比对"}
        </button>
      </div>
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
      {result && (
        <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
          <span className={"text-lg font-semibold " + RELATION_COLOR[result.relation]}>{result.relation}</span>
          <span className="text-sm opacity-70 ml-3">{result.detail}</span>
        </div>
      )}
    </div>
  );
}

const POSITION_LABEL: Record<string, string> = {
  年干: "年柱天干", 月干: "月柱天干", 時干: "時柱天干",
  年支: "年柱地支", 月支: "月柱地支", 日支: "日柱地支", 時支: "時柱地支",
};

function StrengthGauge({ score, category }: { score: number; category: "身強" | "身弱" }) {
  const pct = Math.round((score / 7) * 100);
  return simplify(
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="text-2xl font-semibold text-gold">
          {category}
          <span className="text-sm font-normal opacity-60 ml-2">{score} / 7 分</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div
          className="h-full bg-gold rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between text-[10px] opacity-50 mt-1">
        <span>0 · 極弱</span>
        <span>4 · 中和</span>
        <span>7 · 極強</span>
      </div>
    </div>
  );
}

function ageFromDate(dateStr: string): number {
  const birth = new Date(dateStr);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export default function BaziComprehensive() {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [result, setResult] = useState<BaziComprehensiveResponse | null>(null);
  const [luckCycles, setLuckCycles] = useState<LuckCyclesResponse | null>(null);
  const [yearlyFortune, setYearlyFortune] = useState<YearlyFortuneResponse | null>(null);
  const [wealth, setWealth] = useState<WealthAnalysisResponse | null>(null);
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
    setLuckCycles(null);
    setYearlyFortune(null);
    setWealth(null);
    try {
      const birthDatetime = `${date}T${time}:00`;
      const isMale = gender === "male";
      const [comprehensive, cycles, fortune, wealthAnalysis] = await Promise.all([
        getBaziComprehensive(birthDatetime, isMale, Number(year)),
        getLuckCycles(birthDatetime, isMale),
        getYearlyFortune(birthDatetime, isMale, Number(year)),
        getWealthAnalysis(birthDatetime, isMale, Number(year)),
      ]);
      setResult(comprehensive);
      setLuckCycles(cycles);
      setYearlyFortune(fortune);
      setWealth(wealthAnalysis);
    } catch (e) {
      setError(e instanceof Error ? e.message : "计算失败");
    } finally {
      setLoading(false);
    }
  }

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setName(member.name);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
  }

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7">
      <h2 className="text-base font-semibold mb-1">八字全解</h2>
      <p className="text-xs opacity-60 mb-6">
        源自《超越命運終極班》及老師的命理參考資料，逐步建置中。輸入出生日期、時間、性別與查詢年份，計算身強身弱、大運流年、神煞、感情婚姻應期、健康提示與財富八字分析。
      </p>

      <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3">
        <MemberPicker onSelect={handleMemberSelect} />
        <div className="flex-1">
          <label className="block text-xs opacity-60 mb-1">姓名（選填）</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="用於個人資料顯示"
            className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
          />
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生日期</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs opacity-60 mb-1">出生时间</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
          <div className="w-28">
            <label className="block text-xs opacity-60 mb-1">查询年份</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-seal"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setGender("male")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "male" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
            }
          >
            男
          </button>
          <button
            onClick={() => setGender("female")}
            className={
              "flex-1 rounded-lg py-2 text-sm border " +
              (gender === "female" ? "bg-seal text-white border-seal" : "border-black/10 dark:border-white/10")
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
          {loading ? "计算中…" : "计算"}
        </button>
      </div>

      {result && (
        <div className="mt-6 space-y-5">
          {/* 個人資料（含八字圖表） */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">個人資料</p>
            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm mb-4">
              <div>
                <span className="opacity-60">姓名：</span>{name || "－"}
                <span className="opacity-60">性別：</span>{gender === "male" ? "男" : "女"}
                <span className="opacity-60">年齡：</span>{ageFromDate(date)}歲
              </div>
              <div>
                <span className="opacity-60">命主：</span>
                <span className="font-medium text-gold">
                  {result.chart.day.stem}{STEM_ELEMENT[result.chart.day.stem]}
                </span>
                {wealth && (
                  <>
                    　<span className="opacity-60">財富能量：</span>
                    <span className="font-medium text-gold">{wealth.wealthDna.wealthElement}</span>
                  </>
                )}
              </div>
              <div><span className="opacity-60">陽曆生辰：</span>{date} {time}</div>
              <div><span className="opacity-60">農曆生辰：</span>{result.chart.lunarDateStr}　<span className="opacity-60">生肖：</span>{result.chart.zodiac}</div>
              <div><span className="opacity-60">年空亡：</span>{result.yearVoidBranches.join("、")}</div>
              {result.dayPillarProfile && (
                <div><span className="opacity-60">日空亡：</span>{result.dayPillarProfile.voidBranches.join("、")}</div>
              )}
            </div>

            <div className="inline-flex items-center gap-1.5 mb-4 border border-gold/40 bg-gold/5 rounded-lg px-3 py-1.5">
              <span className="text-sm font-medium text-gold">{result.guaStarName}星命 · {result.guaTrigram}卦</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <PillarColumn label="時" pillar={result.chart.hour} />
              <PillarColumn label="日" pillar={result.chart.day} />
              <PillarColumn label="月" pillar={result.chart.month} />
              <PillarColumn label="年" pillar={result.chart.year} />
            </div>
          </div>

          {/* 八字流年大運圖表 */}
          {luckCycles && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">
                大運（{luckCycles.luckCycles.forward ? "順排" : "逆排"}，起運年齡 {luckCycles.luckCycles.startAge} 岁）
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {luckCycles.luckCycles.pillars.map((p, i) => (
                  <div key={i} className="border border-black/10 dark:border-white/10 rounded-lg p-2 text-center">
                    <p className="text-[11px] opacity-50">{p.ageStart}-{p.ageEnd}岁</p>
                    <p className="text-sm font-medium mt-0.5">{p.ganzhi}</p>
                    <p className="text-[11px] opacity-60">{p.tenGod}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {luckCycles && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">流年太岁（本命年支：{luckCycles.personYearBranch}）</p>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {luckCycles.taiSuiByYear.map((y) => (
                  <div key={y.year}>
                    <PillarColumn
                      label={String(y.year)}
                      pillar={{ stem: y.stem, branch: y.yearBranch, stemTenGod: y.stemTenGod, hiddenStems: y.hiddenStems }}
                    />
                    <p className={"text-[10px] text-center mt-1 " + (y.labels.length ? "text-seal font-medium" : "opacity-40")}>
                      {y.labels.length ? y.labels.join("、") : "无太岁交涉"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {yearlyFortune && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">流月運勢（{yearlyFortune.targetYear}年）</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {yearlyFortune.monthlyPillars.map((m) => (
                  <PillarColumn
                    key={m.monthLabel}
                    label={m.monthLabel}
                    pillar={{ stem: m.ganzhi[0], branch: m.ganzhi[1], stemTenGod: m.tenGod, hiddenStems: m.hiddenStems }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* 貴人／驛馬／桃花／文昌 */}
          {result && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">貴人・驛馬・桃花・文昌</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {(
                  [
                    ["貴人", result.guiRen.join("、")],
                    ["驛馬", result.yiMa],
                    ["桃花", result.taoHua],
                    ["文昌", result.wenChang],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="text-xs">
                    <span className="font-medium text-gold">{label}：{annotateBranches(value)}</span>
                    <p className="opacity-70 mt-0.5">{starMeaning(label, value)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 流年运势分析 */}
          {yearlyFortune && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">
                {yearlyFortune.targetYear}年 流年：{yearlyFortune.yearGanzhi} · 十神：{yearlyFortune.yearTenGod}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="opacity-60">当前大運：</span>
                  {yearlyFortune.currentLuckCycle
                    ? `${yearlyFortune.currentLuckCycle.ganzhi}（${yearlyFortune.currentLuckCycle.tenGod}，${yearlyFortune.currentLuckCycle.ageStart}-${yearlyFortune.currentLuckCycle.ageEnd}岁）`
                    : "无"}
                </div>
                <div>
                  <span className="opacity-60">流年太岁：</span>
                  {yearlyFortune.taiSuiLabels.length ? yearlyFortune.taiSuiLabels.join("、") : "无交涉"}
                </div>
                <div className="sm:col-span-2">
                  <span className="opacity-60">合化：</span>
                  {yearlyFortune.combinations.length
                    ? yearlyFortune.combinations.map((cb) => `${cb.pillarLabel}${cb.type}`).join("、")
                    : "无"}
                </div>
              </div>
            </div>
          )}

          {yearlyFortune && yearlyFortune.combinations.length > 0 && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-3">合化关系详情</p>
              <div className="space-y-1.5">
                {yearlyFortune.combinations.map((cb, i) => (
                  <div key={i} className="text-sm flex justify-between border-b border-black/5 dark:border-white/5 py-1.5 last:border-0">
                    <span>{cb.pillarLabel}柱 · {cb.type}</span>
                    <span className="opacity-60">{cb.natal} + {cb.flowing}{cb.resultElement ? ` → ${cb.resultElement}` : ""}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {yearlyFortune && (
            yearlyFortune.narrative ? (
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60 mb-3">运势解说</p>
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{yearlyFortune.narrative.trim()}</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60">暂无相关课程内容可生成文字解说，以上结构化命理事实仍然准确可用。</p>
              </div>
            )
          )}

          {/* 身強身弱 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">身強身弱（八分法）</p>
            <StrengthGauge score={result.dayMasterStrength.score} category={result.dayMasterStrength.category} />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
              {result.dayMasterStrength.breakdown.map((p, i) => (
                <div
                  key={i}
                  className={
                    "rounded-lg border p-2 text-center " +
                    (p.counted
                      ? "border-gold/40 bg-gold/5"
                      : "border-black/10 dark:border-white/10 opacity-50")
                  }
                >
                  <p className="text-[10px] opacity-60">{POSITION_LABEL[p.position]}</p>
                  <p className={"text-sm font-medium mt-0.5 " + (p.counted ? "text-gold" : "")}>{p.god}</p>
                  {p.counted && <p className="text-[9px] text-gold">+1分</p>}
                </div>
              ))}
            </div>
            {result.dayMasterStrength.tiebreakUsed && (
              <p className="text-[11px] opacity-60 mt-3">
                剛好 4 分，已依月令主氣判斷身強身弱。
              </p>
            )}

            <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 grid sm:grid-cols-2 gap-3">
              <div className="text-sm">
                <span className="opacity-60">天干喜用神：</span>
                <span className="font-medium text-jade dark:text-jadeDark ml-1">
                  {result.dayMasterStrength.usefulGodsByStem.join("、")}
                </span>
              </div>
              <div className="text-sm">
                <span className="opacity-60">地支喜用神：</span>
                <span className="font-medium text-jade dark:text-jadeDark ml-1">
                  {result.dayMasterStrength.usefulGodsByBranch.join("、")}
                </span>
              </div>
            </div>
          </div>

          {/* 日柱直斷 */}
          {result.dayPillarProfile && (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
              <p className="text-xs opacity-60 mb-1">日柱直斷</p>
              <p className="text-lg font-semibold text-gold">
                {result.dayPillarProfile.ganzhi}
                {result.dayPillarProfile.specialTitle && (
                  <span className="text-xs font-normal opacity-60 ml-2">{result.dayPillarProfile.specialTitle}</span>
                )}
              </p>

              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <div className="rounded-lg border border-jade/30 bg-jade/5 p-3">
                  <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1">正面意象</p>
                  <p className="text-sm">{result.dayPillarProfile.positiveImagery}</p>
                </div>
                <div className="rounded-lg border border-seal/30 bg-seal/5 p-3">
                  <p className="text-xs font-medium text-seal mb-1">負面意象</p>
                  <p className="text-sm">{result.dayPillarProfile.negativeImagery}</p>
                </div>
              </div>

              <p className="text-sm opacity-80 mt-4 leading-relaxed">{result.dayPillarProfile.personality}</p>

              <div className="grid sm:grid-cols-2 gap-4 mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                <div>
                  <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1.5">正面特質</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.dayPillarProfile.positiveTraits.map((t, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-jade/30 bg-jade/5 text-jade dark:text-jadeDark">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-seal mb-1.5">負面特質</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.dayPillarProfile.negativeTraits.map((t, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-seal/30 bg-seal/5 text-seal">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                {result.dayPillarProfile.loveOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">愛情觀</p>
                    <p className="text-sm">{result.dayPillarProfile.loveOutlook}</p>
                  </div>
                )}
                {result.dayPillarProfile.careerOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">事業觀</p>
                    <p className="text-sm">{result.dayPillarProfile.careerOutlook}</p>
                  </div>
                )}
                {result.dayPillarProfile.financeOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">財務觀</p>
                    <p className="text-sm">{result.dayPillarProfile.financeOutlook}</p>
                  </div>
                )}
                {result.dayPillarProfile.healthOutlook && (
                  <div>
                    <p className="text-xs opacity-60 mb-1">健康觀</p>
                    <p className="text-sm">{result.dayPillarProfile.healthOutlook}</p>
                  </div>
                )}
              </div>

              {result.dayPillarProfile.celebrities.length > 0 && (
                <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                  <p className="text-xs opacity-60 mb-1.5">名人</p>
                  <p className="text-sm opacity-80">{result.dayPillarProfile.celebrities.join("、")}</p>
                </div>
              )}

              <p className="text-xs opacity-50 mt-4 pt-3 border-t border-black/5 dark:border-white/5 leading-relaxed">
                {result.dayPillarProfile.classicalText}
              </p>

              <p className="text-xs opacity-60 mt-3">
                日柱空亡：<span className="font-medium text-gold ml-1">{result.dayPillarProfile.voidBranches.join("、")}</span>
              </p>
            </div>
          )}

          {/* 十神格局 + 十神成敗因素 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-1">十神格局</p>
            <p className="text-lg font-semibold text-gold">
              {result.pattern.name}
              <span className="text-xs font-normal opacity-60 ml-2">（{result.pattern.method}）</span>
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mt-4 pt-3 border-t border-black/5 dark:border-white/5">
              <div>
                <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1.5">成功的因素</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.successFailure.successTraits.map((t, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-jade/30 bg-jade/5 text-jade dark:text-jadeDark">
                      {t}
                    </span>
                  ))}
                </div>
                <p className="text-xs opacity-70 mt-2">{result.successFailure.successLooksLike}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-seal mb-1.5">失敗的因素</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.successFailure.failureTraits.map((t, i) => (
                    <span key={i} className="text-[11px] px-2 py-0.5 rounded-full border border-seal/30 bg-seal/5 text-seal">
                      {t}
                    </span>
                  ))}
                </div>
                <p className="text-xs opacity-70 mt-2">{result.successFailure.failureLooksLike}</p>
              </div>
            </div>
          </div>

          {/* 七大凶局 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">
              七大凶局提示（{result.targetYear}年 {result.yearGanzhi}）
            </p>
            {result.dangerPatterns.length > 0 ? (
              <div className="space-y-2">
                {result.dangerPatterns.map((d, i) => (
                  <div key={i} className="border border-seal/30 bg-seal/5 rounded-lg p-3">
                    <p className="text-sm font-medium text-seal">{d.name}</p>
                    <p className="text-xs opacity-70 mt-1">{d.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs opacity-60">这一年没有侦测到本工具收录的七大凶局提示（本工具目前僅涵蓋忌神攻身、傷官見官格、官殺攻身格 3 種情況，其餘條件尚未實作，詳見說明文件）。</p>
            )}
          </div>

          {/* 神煞查詢 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">神煞查詢</p>
            {result.shensha.length ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {result.shensha.map((s, i) => (
                  <div key={i} className="border border-gold/30 bg-gold/5 rounded-lg p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gold">{s.name}</span>
                      <span className="text-[11px] opacity-60">{s.pillars.map((p) => p + "柱").join("、")}</span>
                    </div>
                    <p className="text-xs opacity-70 mt-1.5">{s.meaning}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs opacity-60">本命局中未偵測到本工具收錄的神煞。</p>
            )}
          </div>

          {/* 感情婚姻應期分析 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">
              感情婚姻應期分析（{result.targetYear}年 {result.yearGanzhi}）
            </p>
            {result.relationshipTiming.length ? (
              <div className="space-y-2">
                {result.relationshipTiming.map((s, i) => (
                  <p key={i} className="text-sm border-b border-black/5 dark:border-white/5 pb-2 last:border-0">
                    {s.detail}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-xs opacity-60">這一年沒有偵測到明顯的感情或婚姻應期訊號。</p>
            )}
          </div>

          {/* 空亡黃金組合 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-1">空亡</p>
            <p className="text-sm">
              日柱空亡：
              <span className="font-medium text-gold ml-1">
                {result.voidActivation.voidBranches.join("、")}
              </span>
            </p>
            {result.voidActivation.activations.length > 0 ? (
              <div className="mt-2 space-y-1">
                {result.voidActivation.activations.map((a, i) => (
                  <p key={i} className="text-sm">
                    <span className="text-jade dark:text-jadeDark font-medium">{a.source}「{a.branch}」</span>
                    <span className="opacity-70 ml-1">正好落在空亡上，是值得留意的時機轉折點。</span>
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-xs opacity-60 mt-1.5">目前大運／流年未觸動空亡。</p>
            )}
          </div>

          {/* 反吟伏吟 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">反吟伏吟</p>
            {result.fuYinFanYin.length ? (
              <div className="space-y-2">
                {result.fuYinFanYin.map((h, i) => (
                  <div key={i} className="text-sm flex gap-3 border-b border-black/5 dark:border-white/5 pb-2 last:border-0">
                    <span className={"font-medium shrink-0 " + (h.type === "反吟" ? "text-seal" : "text-gold")}>
                      {h.pillars} {h.type}
                    </span>
                    <span className="opacity-70">{h.detail}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs opacity-60">本命局及當前大運／流年未觸發反吟或伏吟。</p>
            )}
          </div>

          {/* 八字健康 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">八字健康</p>

            {(result.health.riskFlags.length > 0 || result.health.healthyFlags.length > 0) && (
              <div className="grid sm:grid-cols-2 gap-3 mb-4">
                {result.health.riskFlags.length > 0 && (
                  <div className="border border-seal/30 bg-seal/5 rounded-lg p-3">
                    <p className="text-xs font-medium text-seal mb-1">需留意</p>
                    <p className="text-sm">{result.health.riskFlags.join("、")}</p>
                  </div>
                )}
                {result.health.healthyFlags.length > 0 && (
                  <div className="border border-jade/30 bg-jade/5 rounded-lg p-3">
                    <p className="text-xs font-medium text-jade dark:text-jadeDark mb-1">體質基礎較佳</p>
                    <p className="text-sm">{result.health.healthyFlags.join("、")}</p>
                  </div>
                )}
              </div>
            )}

            <div className="border border-gold/40 bg-gold/5 rounded-lg p-3 mb-4">
              <p className="text-sm">
                <span className="opacity-60">日主五行養生（{result.health.fiveElementAdvice.element}）：</span>
              </p>
              <p className="text-xs mt-1.5"><span className="opacity-60">情緒：</span>{result.health.fiveElementAdvice.emotion}　<span className="opacity-60">宜食：</span>{result.health.fiveElementAdvice.foods}</p>
              <p className="text-xs mt-1"><span className="opacity-60">需留意：</span>{result.health.fiveElementAdvice.ailments}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {result.health.pillarBodyRegions.map((p, i) => (
                <div key={i} className="rounded-lg border border-black/10 dark:border-white/10 p-2">
                  <p className="text-[10px] opacity-60">{p.pillar}柱</p>
                  <p className="text-[11px] mt-0.5">{p.region}</p>
                </div>
              ))}
            </div>

            {result.health.injuryHits.length > 0 && (
              <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5">
                <p className="text-xs opacity-60 mb-2">受傷風險提示</p>
                <div className="space-y-1.5">
                  {result.health.injuryHits.map((h, i) => (
                    <p key={i} className="text-sm">
                      <span className="text-seal font-medium">{h.area}</span>
                      <span className="opacity-60 text-xs ml-2">（{h.condition}）</span>
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 子女宮 */}
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
            <p className="text-xs opacity-60 mb-3">子女宮</p>

            <div className="border border-gold/40 bg-gold/5 rounded-lg p-3 mb-4">
              <p className="text-sm font-medium text-gold">
                {result.childrenPalace.quadrant}
                <span className="text-xs font-normal opacity-60 ml-2">星宮同參</span>
              </p>
              <p className="text-xs opacity-70 mt-1">{result.childrenPalace.quadrantDetail}</p>
            </div>

            {result.childrenPalace.presenceFlags.length > 0 && (
              <div className="border border-seal/30 bg-seal/5 rounded-lg p-3 mb-4">
                <p className="text-xs font-medium text-seal mb-1">子女星-有無力</p>
                <div className="space-y-1">
                  {result.childrenPalace.presenceFlags.map((f, i) => (
                    <p key={i} className="text-sm">{f}</p>
                  ))}
                </div>
              </div>
            )}

            {result.childrenPalace.childStarNature.length > 0 && (
              <div className="mb-4">
                <p className="text-xs opacity-60 mb-1.5">子女星-喜忌神</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.childrenPalace.childStarNature.map((c, i) => (
                    <span
                      key={i}
                      className={
                        "text-[11px] px-2 py-0.5 rounded-full border " +
                        (c.nature === "喜神"
                          ? "border-jade/30 bg-jade/5 text-jade dark:text-jadeDark"
                          : "border-seal/30 bg-seal/5 text-seal")
                      }
                    >
                      {c.position}・{c.god}（{c.nature}）
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 mb-4">
              <div
                className={
                  "rounded-lg border p-3 " +
                  (result.childrenPalace.hourPillarNature === "喜神"
                    ? "border-jade/30 bg-jade/5"
                    : "border-seal/30 bg-seal/5")
                }
              >
                <p className={"text-xs font-medium mb-1 " + (result.childrenPalace.hourPillarNature === "喜神" ? "text-jade dark:text-jadeDark" : "text-seal")}>
                  時柱為{result.childrenPalace.hourPillarNature}
                </p>
                <p className="text-xs opacity-70">{result.childrenPalace.hourPillarDetail}</p>
              </div>
              {result.childrenPalace.luckCycleDetail && (
                <div
                  className={
                    "rounded-lg border p-3 " +
                    (result.childrenPalace.luckCycleFavorable ? "border-jade/30 bg-jade/5" : "border-seal/30 bg-seal/5")
                  }
                >
                  <p className={"text-xs font-medium mb-1 " + (result.childrenPalace.luckCycleFavorable ? "text-jade dark:text-jadeDark" : "text-seal")}>
                    現行大運{result.childrenPalace.luckCycleFavorable ? "較為有利" : "較不順利"}
                  </p>
                  <p className="text-xs opacity-70">{result.childrenPalace.luckCycleDetail}</p>
                </div>
              )}
            </div>

            {result.childrenPalace.palaceClashes.length > 0 && (
              <div className="mb-4">
                <p className="text-xs opacity-60 mb-1.5">子女宮-沖克</p>
                <div className="space-y-1.5">
                  {result.childrenPalace.palaceClashes.map((p, i) => (
                    <p key={i} className="text-sm border-b border-black/5 dark:border-white/5 pb-1.5 last:border-0">{p}</p>
                  ))}
                </div>
              </div>
            )}

            <div className="mb-4">
              <p className="text-xs opacity-60 mb-1.5">
                推算生育之年（{result.targetYear}年 {result.yearGanzhi}）
              </p>
              {result.childrenPalace.timingSignals.length ? (
                <div className="space-y-1.5">
                  {result.childrenPalace.timingSignals.map((s, i) => (
                    <p key={i} className="text-sm border-b border-black/5 dark:border-white/5 pb-1.5 last:border-0">
                      <span className="text-gold font-medium">{s.condition}：</span>
                      <span className="opacity-70">{s.detail}</span>
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-xs opacity-60">這一年沒有偵測到明顯的生育應期訊號。</p>
              )}
            </div>

            {result.childrenPalace.miscarriageRiskFlags.length > 0 && (
              <div className="pt-3 border-t border-black/5 dark:border-white/5">
                <p className="text-xs opacity-60 mb-2">流產墮胎風險提示</p>
                <div className="space-y-1.5">
                  {result.childrenPalace.miscarriageRiskFlags.map((r, i) => (
                    <p key={i} className="text-sm">
                      <span className="text-seal font-medium">{r.condition}</span>
                      <span className="opacity-70 text-xs block mt-0.5">{r.detail}</span>
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>

          {wealth && (
            <>
              {/* 財庫／大財庫 */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60 mb-3">財庫／大財庫</p>
                <div className="grid sm:grid-cols-[220px_1fr] gap-5 items-start">
                  <VaultCompass
                    majorVaultBranches={wealth.wealthVault.remedies}
                    presentVaultBranches={wealth.wealthVault.presentVaultBranches}
                  />
                  <div>
                    <div className="text-sm mb-1">
                      <span className="opacity-60">本命財庫（辰戌丑未）：</span>
                      {wealth.wealthVault.presentVaultBranches.length
                        ? wealth.wealthVault.presentVaultBranches
                            .map((v) => `${v.branch}(${v.element}的財庫・${DIRECTION_LABELS[v.compass]})`)
                            .join("、")
                        : "無"}
                    </div>
                    <div className="text-sm mb-3">
                      <span className="opacity-60">大財庫方位：</span>
                      {wealth.wealthVault.remedies.map((r) => `${r.branch}(${DIRECTION_LABELS[r.compass]})`).join("、")}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {wealth.wealthVault.remedies.map((r, i) => (
                        <div key={i} className="border border-gold/40 bg-gold/5 rounded-lg p-2.5 text-center">
                          <div className="text-2xl">{VAULT_OBJECT_ICON[r.object] ?? "✨"}</div>
                          <p className="text-xs font-medium text-gold mt-1">
                            {r.branch}（{r.element}的財庫）
                          </p>
                          <p className="text-[11px] opacity-70">{r.object}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="space-y-1 mt-4">
                  {wealth.wealthVault.warnings.map((w, i) => (
                    <p key={i} className="text-[11px] opacity-60">
                      ⚠ {w}
                    </p>
                  ))}
                </div>
                <div className="mt-3 border-t border-black/5 dark:border-white/5 pt-3 text-xs">
                  <span className="opacity-60">若財庫缺角或落在廁所，可留意日主的正財／劫財：</span>
                  <span className="font-medium text-jade dark:text-jadeDark ml-1">
                    正財＝{wealth.wealthVault.fallbackStems.zhengCai}　劫財＝{wealth.wealthVault.fallbackStems.jieCai}
                  </span>
                </div>
                <div className="mt-3 border-t border-black/5 dark:border-white/5 pt-3">
                  <p className="text-xs opacity-60 mb-1.5">如何在家中找到財庫方位</p>
                  <ol className="text-xs opacity-70 space-y-1 list-decimal list-inside">
                    {wealth.wealthVault.compassHowTo.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* 事業宮才能 + 十天干財富基因 */}
              <div className="grid sm:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                  <p className="text-xs opacity-60 mb-3">事業宮才能</p>
                  <div className="flex items-center gap-2">
                    <p className="text-lg font-semibold text-gold">{wealth.careerPalace.archetype}</p>
                    <span className="text-[11px] px-2 py-0.5 rounded-full border border-seal/30 bg-seal/5 text-seal">
                      傾向{wealth.careerPalace.businessType}
                    </span>
                  </div>
                  <p className="text-xs opacity-60 mt-0.5">
                    月令主氣：{wealth.careerPalace.monthMainQiGod} · 價值焦點：{wealth.careerPalace.valueFocus}
                  </p>
                  <p className="text-sm mt-2">{wealth.careerPalace.traits}</p>
                  {wealth.careerPalace.hiddenTalents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {wealth.careerPalace.hiddenTalents.map((t, i) => (
                        <span
                          key={i}
                          className="text-[11px] px-2 py-0.5 rounded-full border border-jade/30 bg-jade/5 text-jade dark:text-jadeDark"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] opacity-60 mt-2">創造價值方式：{wealth.careerPalace.valueCreationMethod}</p>
                  <p className="text-[11px] opacity-60 mt-1">
                    {wealth.careerPalace.businessType}特質：{wealth.careerPalace.businessTypeMeta.risk}・{wealth.careerPalace.businessTypeMeta.pattern}・{wealth.careerPalace.businessTypeMeta.income}（僅供參考，並非定局）
                  </p>
                </div>
                <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                  <p className="text-xs opacity-60 mb-3">十天干財富基因</p>
                  <p className="text-lg font-semibold text-gold">{wealth.wealthDna.metaphor}</p>
                  <p className="text-xs opacity-60 mt-0.5">財富元素：{wealth.wealthDna.wealthElement}</p>
                  <p className="text-sm mt-2">{wealth.wealthDna.label}</p>
                </div>
              </div>

              {/* 恐懼/追求 */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60 mb-3">恐懼／追求 剖析</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {wealth.fearPursuit.entries.map((e, i) => (
                    <div key={i} className="text-sm">
                      <span className="font-medium text-gold">{e.god}</span>
                      <p className="opacity-70 mt-0.5">😨 {e.fear}</p>
                      <p className="opacity-70 mt-0.5">🎯 {e.pursuit}</p>
                    </div>
                  ))}
                </div>
                {wealth.fearPursuit.note && <p className="text-[11px] opacity-60 mt-3">{wealth.fearPursuit.note}</p>}
              </div>

              {/* 五種貴人資源 */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60 mb-3">五種貴人資源</p>
                {wealth.benefactorResources.length ? (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {wealth.benefactorResources.map((b, i) => (
                      <div key={i} className="border border-jade/30 bg-jade/5 rounded-lg p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-jade dark:text-jadeDark">{b.benefactorType}</span>
                          <span className="text-[11px] opacity-60">
                            {b.pillar}柱 · {b.starLabel}
                          </span>
                        </div>
                        <p className="text-xs opacity-70 mt-1.5">{b.description}</p>
                      </div>
                    ))}
                  </div>
                ) : wealth.nobleFallback.length ? (
                  <div>
                    <p className="text-xs opacity-60 mb-3">本命局中沒有印星，改看天乙貴人／太極貴人：</p>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {Object.entries(
                        wealth.nobleFallback.reduce<Record<string, typeof wealth.nobleFallback>>((acc, n) => {
                          (acc[n.type] ??= []).push(n);
                          return acc;
                        }, {})
                      ).map(([type, entries]) => (
                        <div key={type} className="border border-jade/30 bg-jade/5 rounded-lg p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-jade dark:text-jadeDark">{type}</span>
                            <span className="text-[11px] opacity-60">
                              {entries.map((e) => `${e.pillar}柱（${e.branch}）`).join("、")}
                            </span>
                          </div>
                          <p className="text-xs opacity-70 mt-1.5">{NOBLE_TYPE_PLAIN[type]}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs opacity-60">本命局中未偵測到印星貴人資源，亦未觸發天乙貴人／太極貴人。</p>
                )}
              </div>

              {/* 啟動流年好運 */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60 mb-1">
                  啟動流年好運（{wealth.targetYear}年 {wealth.yearGanzhi}）
                </p>
                <p className="text-[11px] opacity-50 mb-3">
                  每一年都帶有一種能量。如果沒有主動去「啟動」它，容易感受到它負面的一面；主動去做建議的行動，就能把這股能量轉化為對自己有利的發展。以下是這一年裡，兩種需要您留意的能量。
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="text-sm">
                    <p className="font-medium text-gold">
                      {TEN_GOD_PLAIN_LABEL[wealth.flowingYearAction.stemGod]}（{wealth.flowingYearAction.stemGod}）
                    </p>
                    <p className="opacity-70 mt-0.5">如果沒有主動去做：容易遇到{wealth.flowingYearAction.stem.negative}。</p>
                    <p className="text-jade dark:text-jadeDark mt-0.5">
                      建議主動：{wealth.flowingYearAction.stem.action}，把這股能量轉化為對自己有利的發展。
                    </p>
                  </div>
                  <div className="text-sm">
                    <p className="font-medium text-gold">
                      {TEN_GOD_PLAIN_LABEL[wealth.flowingYearAction.branchMainQiGod]}（{wealth.flowingYearAction.branchMainQiGod}）
                    </p>
                    <p className="opacity-70 mt-0.5">如果沒有主動去做：容易遇到{wealth.flowingYearAction.branch.negative}。</p>
                    <p className="text-jade dark:text-jadeDark mt-0.5">
                      建議主動：{wealth.flowingYearAction.branch.action}，把這股能量轉化為對自己有利的發展。
                    </p>
                  </div>
                </div>
              </div>

              {/* 投資時機 */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5">
                <p className="text-xs opacity-60 mb-3">投資時機分析</p>

                <div className="border border-gold/40 bg-gold/5 rounded-lg p-3 mb-4">
                  <p className="text-sm">
                    根據您的八字，比較適合您的資產類型是
                    <span className="font-medium text-gold mx-1">{wealth.investmentTiming.assetRecommendation.description}</span>
                    （例如{wealth.investmentTiming.assetRecommendation.examples}），因為這與您命局中的財富五行「{wealth.investmentTiming.wealthElement}」相符。
                  </p>
                </div>

                {wealth.investmentTiming.signals.length ? (
                  <div className="space-y-2">
                    {wealth.investmentTiming.signals.map((s, i) => (
                      <p key={i} className="text-sm border-b border-black/5 dark:border-white/5 pb-2 last:border-0">
                        {s.detail}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs opacity-60">目前這段時間沒有偵測到特別有利的置產、事業佈局或品牌／專利時機訊號。</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="mt-6">
        <CompatibilityCard />
      </div>
    </div>
  );
}

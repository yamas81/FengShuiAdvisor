import YearPicker from "./YearPicker";
import { getAnnualFlyingStars, type AnnualFlyingStars } from "../lib/api";
import { useState } from "react";
import { getPersonalDirections, type Pillar, type PersonalDirectionsResponse, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { simplify } from "../lib/simplify";
import { StepHead } from "./GLayout";

const COMPASS_AREAS: Record<string, string> = {
  NW: "nw", N: "n", NE: "ne", W: "w", E: "e", SW: "sw", S: "s", SE: "se",
};
const DIRECTION_LABELS: Record<string, string> = {
  N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北",
};
// annualFlyingStars.palaces is keyed by trigram name (乾兌艮離坎坤震巽), not compass
// abbreviation — map to the keys COMPASS_AREAS/DIRECTION_LABELS actually use (Later
// Heaven / 後天八卦 compass positions).
const TRIGRAM_TO_COMPASS: Record<string, string> = {
  乾: "NW", 兌: "W", 離: "S", 震: "E", 巽: "SE", 坎: "N", 坤: "SW", 艮: "NE",
};

// 天干/地支五行 (classical, public-domain lookup) — the 個人資料 view shows these next
// to each of the eight 八字 characters.
const STEM_ELEMENT: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const BRANCH_ELEMENT: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};
// 地支生肖 (zodiac animal per branch) — used to annotate 貴人/驛馬/桃花/文昌, which are
// otherwise just bare 地支 characters with no indication of what they mean.
const BRANCH_ZODIAC: Record<string, string> = {
  子: "鼠", 丑: "牛", 寅: "虎", 卯: "兔", 辰: "龍", 巳: "蛇", 午: "馬", 未: "羊", 申: "猴", 酉: "雞", 戌: "狗", 亥: "豬",
};
function annotateBranches(value: string): string {
  return value
    .split("、")
    .map((b) => (BRANCH_ZODIAC[b] ? `${b}(${BRANCH_ZODIAC[b]})` : b))
    .join("、");
}
// 地支對應二十四山方位 (standard classical/public-domain mapping, same grouping as
// TWENTY_FOUR_MOUNTAINS in worker/src/lib/eightMansionsReference.ts) — used only to give
// 文昌 a concrete compass direction. This is a DIFFERENT system from the 八宅 (Eight
// Mansions) compass grid shown further down this page — deliberately called out in the
// copy below so the two aren't confused with each other.
const BRANCH_COMPASS: Record<string, string> = {
  子: "N", 丑: "NE", 寅: "NE", 卯: "E", 辰: "SE", 巳: "SE",
  午: "S", 未: "SW", 申: "SW", 酉: "W", 戌: "NW", 亥: "NW",
};
const WUXING_COLOR: Record<string, string> = {
  木: "text-jade dark:text-jadeDark", 火: "text-seal", 土: "text-amber-700 dark:text-amber-400", 金: "text-gold", 水: "text-sky-700 dark:text-sky-400",
};

// 命卦本卦 trigram bar diagram — reuses the same solid(yang)/broken(yin) line convention
// as HexagramCasting.tsx's hexagram display, just for a single standalone trigram.
const TRIGRAM_LINES: Record<string, [boolean, boolean, boolean]> = {
  乾: [true, true, true], 兌: [true, true, false], 離: [true, false, true], 震: [true, false, false],
  巽: [false, true, true], 坎: [false, true, false], 艮: [false, false, true], 坤: [false, false, false],
};

function TrigramBars({ trigram }: { trigram: string }) {
  const lines = TRIGRAM_LINES[trigram];
  if (!lines) return null;
  return simplify(
    <div className="w-14 space-y-1">
      {[...lines].reverse().map((solid, i) => (
        <div key={i} className="flex gap-1 h-1.5">
          {solid ? (
            <div className="flex-1 rounded-sm bg-seal" />
          ) : (
            <>
              <div className="flex-1 rounded-sm bg-seal" />
              <div className="flex-1 rounded-sm bg-seal" />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

// 貴人/驛馬/桃花/文昌 — written independently (not copied from any commercial report) so
// the 個人資料 view isn't just unexplained labels. Expanded 2026-07-17 (owner feedback: "可以
// 有專業術語但是必須加以人話解釋和舉例") — each entry explains the term in plain language with
// an example. Corrected the SAME day (owner asked directly what "寅(虎)" etc. actually means):
// the first version only glossed the star's general meaning and left HOW to apply the specific
// branch shown unexplained, which read as if the zodiac annotation were the primary mechanic
// ("go meet people born in the Year of the Tiger"). It isn't — per the course's own worked
// example (樣本K八字分析.pdf), these stars are read from whether the branch appears among the
// person's OWN 4 pillars (present = the trait/theme is already active) or is hit by a future
// 大運/流年 (that period activates it). The zodiac annotation is now explicitly labeled as a
// secondary folk-practice reading, not the technical basis.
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
      return `「文昌」代表讀書、考試、文書工作與靈感智慧。${mechanic}出現或行到時，學習能力、考試運、需要動腦的表現通常較佳。地支${value}在風水上也對應${DIRECTION_LABELS[BRANCH_COMPASS[value]] ?? value}方（標準二十四山方位，與下方「個人吉凶方」用的八宅算法是不同系統）——有些人會把書桌或座位朝向這個方位，作為活化文昌運的參考做法。`;
    default:
      return "";
  }
}

function PillarColumn({ label, pillar }: { label: string; pillar: Pillar }) {
  return simplify(
    <div className="border border-black/10 dark:border-white/10 rounded-lg overflow-hidden">
      <div className="bg-ink text-paper text-xs text-center py-1.5">
        {label} · {pillar.stemTenGod}
      </div>
      {/* 天干 above 地支 (owner 2026-12-23: 「simple like before, but 天干 地支 vertical」). */}
      {[pillar.stem, pillar.branch].map((ch, i) => {
        const el = (i === 0 ? STEM_ELEMENT : BRANCH_ELEMENT)[ch];
        return (
          <div key={i} className={"flex items-end justify-center gap-1 py-2" + (i === 1 ? " border-t border-black/5 dark:border-white/5" : "")}>
            <span className="text-3xl font-semibold leading-none">{ch}</span>
            <span className={`text-[11px] leading-none ${WUXING_COLOR[el] ?? ""}`}>{el}</span>
          </div>
        );
      })}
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

  function handleMemberSelect(member: FamilyMember | null) {
    if (!member) return;
    const { date: d, time: t } = splitBirthDatetime(member.birthDatetime);
    setDate(d);
    setTime(t);
    setGender(member.isMale ? "male" : "female");
  }

  return simplify(
    <div className="max-w-3xl lg:max-w-6xl mx-auto w-full px-6 py-7 g-page">
      <h2 className="text-base font-semibold mb-1">個人吉方</h2>
      <p className="text-xs opacity-60 mb-6">输入出生日期、时间与性别，计算八字四柱、贵人驿马桃花文昌方位与八宅24山吉凶方。</p>

      {/* Layout (owner 2026-12-23, approved preview Docs/previews/personal_directions_layout_2026-12-23.html; classic and 新版):
          a summary bar (命卦, 最吉方, 最要避開, 今年中宮); top row ① 生辰 + ② 八字 left, ③ 吉星 tiles right (equal height);
          bottom row ④ 個人吉凶方 and ⑤ 流年飛星 as identical 3×3 grids, each with a same-style list under it (tap a cell to
          highlight its row). One column on phones, in that order. */}
      {result && <DirectionsSummary result={result} />}
      <div className="grid lg:grid-cols-2 gap-5 items-stretch">
        <div className="flex flex-col gap-5 min-w-0">
          <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 space-y-3 g-step">
            <StepHead n={1} title="你的生辰" sub="选家庭成员或输入出生日期、时间与性别。" />
            <MemberPicker onSelect={handleMemberSelect} />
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
            </div>

            <div>
              <label className="block text-xs opacity-60 mb-1">性别</label>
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
          {result && <BaziCard result={result} />}
        </div>
        <div className="flex flex-col gap-5 min-w-0">
          {!result ? (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step text-xs opacity-60">
              <StepHead n={3} title="你的吉方" sub="按「计算」后，这里会出现你的命卦、八字、贵人驿马桃花文昌和八宅吉凶方。" />
              <p className="c-only">按「计算」后，这里会出现你的命卦、八字、贵人驿马桃花文昌和八宅吉凶方。</p>
            </div>
          ) : (
            <StarsCard result={result} />
          )}
        </div>
      </div>
      {result && (
        <div className="grid lg:grid-cols-2 gap-5 items-stretch mt-5">
          <LuckCard result={result} />
          <FlyCard result={result} />
        </div>
      )}
    </div>
  );
}

// ---- 個人吉方 layout pieces (owner 2026-12-23, approved preview) ----
const CARD = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step";
const GRID_AREAS = { gridTemplateAreas: '"nw n ne" "w center e" "sw s se"', gridTemplateColumns: "repeat(3, minmax(0, 1fr))" };
const CELL = "rounded-lg p-2 text-center border min-h-[88px] flex flex-col justify-center items-center gap-0.5 ";
const GOOD_CELL = "border-jade/40 bg-jade/5", BAD_CELL = "border-seal/30 bg-seal/5", MID_CELL = "border-gold/40 bg-gold/5";
const GOOD_TEXT = "text-jade dark:text-jadeDark";

function DirectionsSummary({ result }: { result: PersonalDirectionsResponse }) {
  const pd = result.personalDirections;
  const dirOf = (label: string) => DIRECTION_LABELS[Object.entries(pd.directions).find(([, l]) => l === label)?.[0] ?? ""] ?? "";
  const best = result.directionMeta["生氣"], worst = result.directionMeta["絕命"];
  return simplify(
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4 mb-5">
      <div className={CARD + " col-span-2 lg:col-span-1 flex items-center gap-4"}>
        <div className="shrink-0 w-20 rounded-xl border border-gold/50 bg-gold/10 text-center py-1.5">
          <p className="text-[11px] opacity-60">命卦</p>
          <p className="text-4xl font-black text-gold leading-tight">{pd.gua}</p>
          <p className="text-[11px] opacity-60">{pd.guaStarName}・{pd.guaTrigram}卦</p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] tracking-widest opacity-60 font-semibold">你的命卦</p>
          <div className="flex items-center gap-2 my-0.5"><span className="text-lg font-extrabold whitespace-nowrap">{pd.guaStarName}星</span><TrigramBars trigram={pd.guaTrigram} /></div>
          <p className="text-xs opacity-60">決定你的四吉方、四凶方。</p>
        </div>
      </div>
      <div className={CARD}>
        <p className="text-[11px] tracking-widest opacity-60 font-semibold">最吉方</p>
        <p className={"text-lg font-extrabold my-0.5 " + GOOD_TEXT}>{dirOf("生氣")}・生氣</p>
        <p className="text-xs opacity-60">{best?.explanation}</p>
      </div>
      <div className={CARD}>
        <p className="text-[11px] tracking-widest opacity-60 font-semibold">最要避開</p>
        <p className="text-lg font-extrabold my-0.5 text-seal">{dirOf("絕命")}・絕命</p>
        <p className="text-xs opacity-60">{worst?.explanation}</p>
      </div>
      <div className={CARD + " col-span-2 lg:col-span-1"}>
        <p className="text-[11px] tracking-widest opacity-60 font-semibold">{result.annualFlyingStars.year} 年中宮</p>
        <p className="text-lg font-extrabold my-0.5 text-gold">{result.annualFlyingStars.centerName}</p>
        <p className="text-xs opacity-60">今年各方位的吉凶星，見下方流年飛星圖。</p>
      </div>
    </div>
  );
}

function BaziCard({ result }: { result: PersonalDirectionsResponse }) {
  return simplify(
    <div className={CARD + " flex-1"}>
      <StepHead n={2} title="你的八字" sub="時、日、月、年四柱，上面是天干，下面是地支。" />
      <p className="text-xs opacity-60 mb-3 c-only">八字</p>
      <div className="grid grid-cols-2 gap-3 text-sm mb-3">
        <div><span className="opacity-60">農曆：</span>{result.baziChart.lunarDateStr}</div>
        <div><span className="opacity-60">生肖：</span>{result.baziChart.zodiac}</div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <PillarColumn label="時" pillar={result.baziChart.hour} />
        <PillarColumn label="日" pillar={result.baziChart.day} />
        <PillarColumn label="月" pillar={result.baziChart.month} />
        <PillarColumn label="年" pillar={result.baziChart.year} />
      </div>
    </div>
  );
}

function StarsCard({ result }: { result: PersonalDirectionsResponse }) {
  const [sel, setSel] = useState(0);
  const pd = result.personalDirections;
  const stars = [
    ["貴人", pd.guiRen.join("、")],
    ["驛馬", pd.yiMa],
    ["桃花", pd.taoHua],
    ["文昌", pd.wenChang],
  ] as const;
  const [label, value] = stars[sel];
  return simplify(
    <div className={CARD + " h-full"}>
      <StepHead n={3} title="你的吉星" sub="點任何一張小卡，看它對你代表什麼。" />
      <p className="text-xs opacity-60 mb-3 c-only">貴人・驛馬・桃花・文昌（點小卡看說明）</p>
      <div className="grid grid-cols-2 gap-2.5">
        {stars.map(([k, v], i) => {
          const bs = v.split("、");
          return (
            <button key={k} type="button" onClick={() => setSel(i)}
              className={"text-left rounded-lg border p-3 " + (i === sel ? "border-gold bg-gold/10" : "border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03]")}>
              <p className="text-xs font-semibold text-gold">{k}</p>
              <p className="text-xl font-extrabold my-0.5">{bs.join("・")}</p>
              <p className="text-xs opacity-60">{bs.map((b) => BRANCH_ZODIAC[b]).join("・")} · {bs.map((b) => DIRECTION_LABELS[BRANCH_COMPASS[b]]).join("・")}</p>
            </button>
          );
        })}
      </div>
      <div className="mt-3 p-3 rounded-lg border border-gold/40 bg-gold/5 text-xs leading-relaxed">
        <p className="font-medium text-gold mb-1">{label}：{annotateBranches(value)}</p>
        <p className="opacity-80">{starMeaning(label, value)}</p>
      </div>
    </div>
  );
}

function ListRow({ on, good, name, sub, text }: { on: boolean; good: boolean; name: string; sub?: string; text: string }) {
  return simplify(
    <div className={"grid grid-cols-[6.5rem_1fr] gap-2 items-baseline rounded-lg border px-2.5 py-2 text-xs leading-relaxed " + (on ? "border-gold bg-gold/10" : "border-transparent")}>
      <span className={"font-semibold " + (good ? GOOD_TEXT : "text-seal")}>
        {name}
        {sub && <span className="block text-[10px] font-normal opacity-60">{sub}</span>}
      </span>
      <span className="opacity-80">{text}</span>
    </div>
  );
}

function LuckCard({ result }: { result: PersonalDirectionsResponse }) {
  const [sel, setSel] = useState<string | null>(null);
  const pd = result.personalDirections;
  const dirOf = (label: string) => Object.entries(pd.directions).find(([, l]) => l === label)?.[0] ?? "";
  const group = (good: boolean) => Object.entries(result.directionMeta).filter(([, m]) => m.isGood === good);
  return simplify(
    <div className={CARD}>
      <StepHead n={4} title="個人吉凶方" sub="一生不變。綠色是你的吉方，紅色要避開。點格子看說明。" />
      <p className="text-xs opacity-60 mb-3 c-only">個人吉凶方配24山（點格子看說明）</p>
      <div className="grid gap-2 max-w-md mx-auto" style={GRID_AREAS}>
        {Object.entries(pd.directions).map(([dir, label]) => {
          const m = result.directionMeta[label];
          return (
            <button key={dir} type="button" onClick={() => setSel(sel === label ? null : label)} style={{ gridArea: COMPASS_AREAS[dir] }}
              className={CELL + (m?.isGood ? GOOD_CELL : BAD_CELL) + (sel === label ? " ring-2 ring-gold" : "")}>
              <span className="text-[11px] opacity-60">{DIRECTION_LABELS[dir]}</span>
              <span className={"text-base font-bold " + (m?.isGood ? GOOD_TEXT : "text-seal")}>{label}</span>
              <span className="text-[10px] opacity-60">{m?.severity}</span>
            </button>
          );
        })}
        <div style={{ gridArea: "center" }} className={CELL + MID_CELL}>
          <span className="text-[11px] opacity-60">中宮</span>
          <span className="text-base font-bold text-gold">{pd.guaStarName}</span>
          <span className="text-[10px] opacity-60">{pd.guaTrigram}卦</span>
        </div>
      </div>
      <Legend good="吉方" bad="凶方" />
      {[true, false].map((good) => (
        <div key={String(good)} className="mt-3">
          <p className={"text-xs font-bold mb-1 " + (good ? GOOD_TEXT : "text-seal")}>{good ? "四吉方" : "四凶方"}</p>
          <div className="space-y-1">
            {group(good).map(([label, m]) => {
              const d = dirOf(label);
              return (
                <ListRow key={label} on={sel === label} good={good} name={`${DIRECTION_LABELS[d] ?? ""}・${label}`}
                  sub={`${m.star}・${m.severity}・${result.twentyFourMountains[d]?.join("") ?? ""}`} text={m.explanation} />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function FlyCard({ result }: { result: PersonalDirectionsResponse }) {
  const [sel, setSel] = useState<string | null>(null);
  // 今年 / 明年 (owner 2026-12-26): another year's stars are fetched on demand; the chart itself doesn't change.
  const [other, setOther] = useState<AnnualFlyingStars | null>(null);
  const fs = other ?? result.annualFlyingStars;
  const where: Record<string, string> = { [fs.centerName]: "中宮" };
  Object.entries(fs.palaces).forEach(([tri, st]) => (where[st.name] = DIRECTION_LABELS[TRIGRAM_TO_COMPASS[tri]]));
  const isGood = (name: string) => result.nineStars[`${name}星`]?.isGood;
  const cell = (key: string, area: string, dir: string, num: number, name: string, center = false) => (
    <button key={key} type="button" onClick={() => setSel(sel === name ? null : name)} style={{ gridArea: area }}
      className={CELL + (center ? MID_CELL : isGood(name) ? GOOD_CELL : BAD_CELL) + (sel === name ? " ring-2 ring-gold" : "")}>
      <span className="text-[11px] opacity-60">{dir}</span>
      <span className={"text-lg font-bold leading-tight " + (center ? "text-gold" : isGood(name) ? GOOD_TEXT : "text-seal")}>{num}</span>
      <span className="text-[10px] opacity-60">{name}</span>
    </button>
  );
  return simplify(
    <div className={CARD}>
      <StepHead n={5} title={`${fs.year}年 流年飛星`} sub={`每年不同，中宮${fs.centerName}。綠色是吉星，紅色要小心。點格子看說明。`} />
      <p className="text-xs opacity-60 mb-3 c-only">{fs.year}年 流年九星飛星圖（中宮：{fs.centerName}{fs.center}；點格子看說明）</p>
      <div className="flex justify-center mb-3">
        <YearPicker value={fs.year} onPick={(y) => (Number(y) === result.annualFlyingStars.year ? setOther(null) : getAnnualFlyingStars(Number(y)).then(setOther).catch(() => setOther(null)))} />
      </div>
      <div className="grid gap-2 max-w-md mx-auto" style={GRID_AREAS}>
        {Object.entries(fs.palaces).map(([tri, st]) => {
          const c = TRIGRAM_TO_COMPASS[tri];
          return cell(tri, COMPASS_AREAS[c], DIRECTION_LABELS[c], st.number, st.name);
        })}
        {cell("center", "center", "中宮", fs.center, fs.centerName, true)}
      </div>
      <Legend good="吉星" bad="凶星" />
      {[true, false].map((good) => (
        <div key={String(good)} className="mt-3">
          <p className={"text-xs font-bold mb-1 " + (good ? GOOD_TEXT : "text-seal")}>{good ? "吉星" : "凶星"}</p>
          <div className="space-y-1">
            {Object.entries(result.nineStars).filter(([, m]) => m.isGood === good).map(([full, m]) => {
              const name = full.replace(/星$/, "");
              return <ListRow key={full} on={sel === name} good={good} name={`${where[name] ?? ""}・${name}`} sub={`五行屬${m.element}`} text={m.meaning} />;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Legend({ good, bad }: { good: string; bad: string }) {
  return simplify(
    <div className="flex justify-center gap-4 text-[11px] opacity-70 mt-2.5">
      <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-jade dark:bg-jadeDark inline-block" />{good}</span>
      <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-seal inline-block" />{bad}</span>
    </div>
  );
}

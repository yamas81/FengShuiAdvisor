import { useState } from "react";
import { getBaziComprehensive, getPersonalDirections, type BaziComprehensiveResponse, type Pillar, type PersonalDirectionsResponse, type FamilyMember } from "../lib/api";
import MemberPicker, { splitBirthDatetime } from "./MemberPicker";
import { simplify } from "../lib/simplify";
import { StepHead } from "./GLayout";
import { NatalPillars, WuxingBar, wuxingNote } from "./BaziComprehensive";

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

export default function PersonalDirections() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [result, setResult] = useState<PersonalDirectionsResponse | null>(null);
  // The 八字全解 data, for the full 四柱 table (owner 2026-12-23). Non-fatal: without it the simple table shows.
  const [bazi, setBazi] = useState<BaziComprehensiveResponse | null>(null);
  const [wuxingInfo, setWuxingInfo] = useState(false);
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
    setBazi(null);
    try {
      const birthDatetime = `${date}T${time}:00`;
      const [r, b] = await Promise.all([
        getPersonalDirections(birthDatetime, gender === "male"),
        getBaziComprehensive(birthDatetime, gender === "male", new Date().getFullYear(), false).catch(() => null),
      ]);
      setResult(r);
      setBazi(b);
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

      {/* Layout (owner 2026-12-23, classic and 新版): two columns on wide screens, one on phones.
          Top: ① 生辰, ② 命卦, ③ 八字 left; ④ 吉星 right. Below: ⑤ 吉凶方 + its 解說 left; ⑥ 流年飛星 + 九星 right. */}
      <div className="grid lg:grid-cols-2 gap-5 items-start">
        <div className="space-y-5 g-col min-w-0">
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
          {result && (
            <>
              {/* 命卦 */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 flex items-center gap-5 g-step g-gua-card">
                <StepHead n={2} title="你的命卦" sub="決定你的四吉方、四凶方。" />
                <div className="text-3xl font-semibold text-seal g-gua">{result.personalDirections.gua}</div>
                <div>
                  <p className="text-sm font-medium">{result.personalDirections.guaStarName}星命</p>
                  <p className="text-xs opacity-60">{result.personalDirections.guaTrigram}卦</p>
                </div>
                <TrigramBars trigram={result.personalDirections.guaTrigram} />
              </div>

              {/* 八字 (owner 2026-12-23): the same 四柱 table as 八字全解, in the left column under 命卦. */}
              <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step">
                <StepHead n={3} title="你的八字" sub="點任何一個字，看它對你代表什麼。" />
                <p className="text-xs opacity-60 mb-3 c-only">八字</p>
                <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                  <div><span className="opacity-60">農曆：</span>{result.baziChart.lunarDateStr}</div>
                  <div><span className="opacity-60">生肖：</span>{result.baziChart.zodiac}</div>
                </div>
                {bazi ? (
                  <>
                    <div className="text-xs mb-4">
                      <WuxingBar result={bazi} infoActive={wuxingInfo} onInfo={() => setWuxingInfo(!wuxingInfo)} />
                      {wuxingInfo && bazi.wuxingDistribution && (
                        <p className="mt-2 p-3 rounded-lg border border-gold/30 bg-gold/5 leading-relaxed">{wuxingNote(bazi)}</p>
                      )}
                    </div>
                    <NatalPillars result={bazi} />
                  </>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    <PillarColumn label="時" pillar={result.baziChart.hour} />
                    <PillarColumn label="日" pillar={result.baziChart.day} />
                    <PillarColumn label="月" pillar={result.baziChart.month} />
                    <PillarColumn label="年" pillar={result.baziChart.year} />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
        <div className="space-y-5 g-col min-w-0">
          {!result ? (
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step text-xs opacity-60">
              <StepHead n={4} title="你的吉方" sub="按「计算」后，这里会出现你的命卦、八字、贵人驿马桃花文昌和八宅吉凶方。" />
              <p className="c-only">按「计算」后，这里会出现你的命卦、八字、贵人驿马桃花文昌和八宅吉凶方。</p>
            </div>
          ) : (
            /* 吉星 */
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step">
              <StepHead n={4} title="你的吉星" sub="貴人、驛馬、桃花、文昌落在哪個方位。" />
              <p className="text-xs opacity-60 mb-3 c-only">貴人・驛馬・桃花・文昌</p>
              <div className="grid gap-3">
                {(
                  [
                    ["貴人", result.personalDirections.guiRen.join("、")],
                    ["驛馬", result.personalDirections.yiMa],
                    ["桃花", result.personalDirections.taoHua],
                    ["文昌", result.personalDirections.wenChang],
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
        </div>
      </div>
      {result && (
        <div className="grid lg:grid-cols-2 gap-5 items-start mt-5">
          <div className="space-y-5 g-col min-w-0">
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step">
              <StepHead n={5} title="個人吉凶方" sub="綠色是你的吉方，紅色要避開。" />
              <p className="text-xs opacity-60 mb-3 c-only">個人吉凶方配24山</p>
              <div
                className="grid gap-2 max-w-md mx-auto"
                style={{
                  gridTemplateAreas: '"nw n ne" "w center e" "sw s se"',
                  gridTemplateColumns: "1fr 1fr 1fr",
                }}
              >
                {Object.entries(result.personalDirections.directions).map(([dir, label]) => {
                  const meta = result.directionMeta[label];
                  const mountains = result.twentyFourMountains[dir];
                  return (
                    <div
                      key={dir}
                      style={{ gridArea: COMPASS_AREAS[dir] }}
                      className={
                        "rounded-lg p-2.5 text-center border min-h-[92px] flex flex-col justify-center " +
                        (meta?.isGood ? "border-jade/40 bg-jade/5" : "border-seal/30 bg-seal/5")
                      }
                    >
                      <p className="text-[11px] font-medium opacity-70">{DIRECTION_LABELS[dir]}</p>
                      <p className="text-[11px] opacity-50">{mountains?.join(" ")}</p>
                      <p className={"text-sm font-medium mt-0.5 " + (meta?.isGood ? "text-jade dark:text-jadeDark" : "text-seal")}>
                        {label}
                        {label === "伏位" && <span className="text-[10px] font-normal"> (本命卦)</span>}
                      </p>
                      <p className="text-[11px] opacity-60">{meta?.star} · {meta?.severity}</p>
                    </div>
                  );
                })}
                <div
                  style={{ gridArea: "center" }}
                  className="rounded-lg p-2.5 text-center border border-gold/40 bg-gold/5 min-h-[92px] grid place-items-center"
                >
                  <p className="text-xs font-medium text-gold">
                    {result.personalDirections.guaStarName}
                    <br />
                    {result.personalDirections.guaTrigram}
                  </p>
                </div>
              </div>
            </div>

            {/* 四吉方/四凶方 explanation */}
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step">
              <StepHead title="方位吉凶解說" sub="⑤ 每個方位對你的影響。" />
              <p className="text-xs opacity-60 mb-3 c-only">方位吉凶解說</p>
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-jade dark:text-jadeDark mb-2">四吉方</p>
                  <div className="space-y-2">
                    {Object.entries(result.directionMeta)
                      .filter(([, m]) => m.isGood)
                      .map(([label, m]) => (
                        <div key={label} className="text-xs">
                          <span className="font-medium text-jade dark:text-jadeDark">{label}方</span>
                          <span className="opacity-50"> · {m.star}，{m.severity}</span>
                          <p className="opacity-70 mt-0.5">{m.explanation}</p>
                        </div>
                      ))}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-seal mb-2">四凶方</p>
                  <div className="space-y-2">
                    {Object.entries(result.directionMeta)
                      .filter(([, m]) => !m.isGood)
                      .map(([label, m]) => (
                        <div key={label} className="text-xs">
                          <span className="font-medium text-seal">{label}方</span>
                          <span className="opacity-50"> · {m.star}，{m.severity}</span>
                          <p className="opacity-70 mt-0.5">{m.explanation}</p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>

          </div>
          <div className="space-y-5 g-col min-w-0">
            {/* 流年九星飛星圖 */}
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step">
              <StepHead n={6} title={`${result.annualFlyingStars.year}年 流年飛星`} sub={`中宮：${result.annualFlyingStars.centerName}${result.annualFlyingStars.center}`} />
              <p className="text-xs opacity-60 mb-3 c-only">
                {result.annualFlyingStars.year}年 流年九星飛星圖（中宮：{result.annualFlyingStars.centerName}
                {result.annualFlyingStars.center}）
              </p>
              <div
                className="grid gap-2 max-w-md mx-auto"
                style={{
                  gridTemplateAreas: '"nw n ne" "w center e" "sw s se"',
                  gridTemplateColumns: "1fr 1fr 1fr",
                }}
              >
                {Object.entries(result.annualFlyingStars.palaces).map(([trigram, star]) => {
                  const compass = TRIGRAM_TO_COMPASS[trigram];
                  const meta = result.nineStars[`${star.name}星`];
                  return (
                    <div
                      key={trigram}
                      style={{ gridArea: COMPASS_AREAS[compass] }}
                      className={
                        "rounded-lg p-2.5 text-center border min-h-[92px] flex flex-col justify-center " +
                        (meta === undefined ? "border-black/10 dark:border-white/10" : meta.isGood ? "border-jade/40 bg-jade/5" : "border-seal/30 bg-seal/5")
                      }
                    >
                      <p className="text-[11px] font-medium opacity-70">{DIRECTION_LABELS[compass]}</p>
                      <p className={"text-lg font-semibold " + (meta === undefined ? "text-gold" : meta.isGood ? "text-jade dark:text-jadeDark" : "text-seal")}>
                        {star.number}
                      </p>
                      <p className="text-[11px] opacity-60">{star.name}</p>
                      {meta && (
                        <p className={"text-[10px] mt-0.5 " + (meta.isGood ? "text-jade dark:text-jadeDark" : "text-seal")}>
                          {meta.meaning.replace(/^主/, "").replace(/。$/, "")}
                        </p>
                      )}
                    </div>
                  );
                })}
                <div
                  style={{ gridArea: "center" }}
                  className="rounded-lg p-2.5 text-center border border-gold/40 bg-gold/5 min-h-[92px] flex flex-col justify-center"
                >
                  <p className="text-lg font-semibold text-gold">{result.annualFlyingStars.center}</p>
                  <p className="text-[11px] opacity-60">{result.annualFlyingStars.centerName}</p>
                  {result.nineStars[`${result.annualFlyingStars.centerName}星`] && (
                    <p
                      className={
                        "text-[10px] mt-0.5 " +
                        (result.nineStars[`${result.annualFlyingStars.centerName}星`].isGood ? "text-jade dark:text-jadeDark" : "text-seal")
                      }
                    >
                      {result.nineStars[`${result.annualFlyingStars.centerName}星`].meaning.replace(/^主/, "").replace(/。$/, "")}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {/* 九星吉凶 reference */}
            <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step">
              <StepHead title="九星吉凶（參考）" sub="⑥ 每顆飛星代表什麼。" />
              <p className="text-xs opacity-60 mb-3 c-only">九星吉凶（參考）</p>
              <div className="grid gap-2">
                {Object.entries(result.nineStars).map(([name, m]) => (
                  <div
                    key={name}
                    className={
                      "rounded-lg p-2.5 border text-xs " +
                      (m.isGood ? "border-jade/30 bg-jade/5" : "border-seal/30 bg-seal/5")
                    }
                  >
                    <span className={"font-medium " + (m.isGood ? "text-jade dark:text-jadeDark" : "text-seal")}>{name}</span>
                    <span className="opacity-50"> · 五行屬{m.element}</span>
                    <p className="opacity-70 mt-0.5">{m.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState, type ReactNode } from "react";
import { getYearOverview, type YearOverviewResponse } from "../lib/api";
import { currentLiuNianYear } from "../lib/liuNian";
import { simplify } from "../lib/simplify";
import { isEn, tr } from "../lib/i18n";
import { ANIMAL_EN, AREA_EN, COLOUR_EN, ELEMENT_EN, MANSION_EN, MARK_MEANING_EN, STAR_NAME_EN, TAI_SUI_LEVEL_EN, TRIGRAM_EN, dirEn } from "../lib/glossary";
import { ScoreTile, StepHead } from "./GLayout";
import YearPicker from "./YearPicker";
import { getYearPerson, getYearReading, listMembers, type FamilyMember, type PersonYear, type YearReading } from "../lib/api";

// 流年總覽 (owner 2026-12-26: 「The 2027 年運 card — let's build it… a home page on yearly prediction with all these
// information」). One page per 流年: the year at a glance, the 九宮 with this year's 太歲 / 三煞 / 五黃 marks, where not to
// start 動土, who is 重太歲, the year's weather (運氣 + 地母經) and the 节令 dates. All computed in the worker
// (lib/yearOverview.ts), checked against the 2027 蔡炳圳 通書 首頁. Plain words first; terms in separable 「术语」 lines.

const CARD = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-5 g-step";
const GRID_AREAS = { gridTemplateAreas: '"nw n ne" "w center e" "sw s se"', gridTemplateColumns: "repeat(3, minmax(0, 1fr))" };
const AREA: Record<string, string> = { 乾: "nw", 坎: "n", 艮: "ne", 兌: "w", 震: "e", 坤: "sw", 離: "s", 巽: "se" };
export const DIR: Record<string, string> = { 坎: "北", 艮: "東北", 震: "東", 巽: "東南", 離: "南", 坤: "西南", 兌: "西", 乾: "西北" };
const BRANCH_PALACE: Record<string, string> = {
  子: "坎", 丑: "艮", 寅: "艮", 卯: "震", 辰: "巽", 巳: "巽", 午: "離", 未: "坤", 申: "坤", 酉: "兌", 戌: "乾", 亥: "乾",
};
export const STAR_PLAIN: Record<number, string> = {
  1: "贵人、名声", 2: "病符，注意健康", 3: "是非口舌", 4: "文昌、读书", 5: "五黄，最凶，容易有意外", 6: "事业、权力", 7: "破财、防盗", 8: "财运", 9: "喜庆、当旺（九运最旺）",
};
const STAR_PLAIN_EN: Record<number, string> = {
  1: "helpful people and reputation", 2: "the illness star, so look after your health", 3: "arguments and gossip", 4: "study and exams",
  5: "the worst star of the year, prone to accidents", 6: "career and authority", 7: "money loss and theft", 8: "money luck",
  9: "celebrations, and the strongest star of the current 20-year period",
};
const GOOD_STAR = new Set([1, 4, 6, 8, 9]);
// 司天 rules the first half of the year, 在泉 the second half.
const QI_PLAIN: Record<string, string> = {
  少陰君火: "偏热", 少陽相火: "偏热", 太陰濕土: "湿气重", 太陽寒水: "偏寒", 陽明燥金: "偏干燥", 厥陰風木: "多风",
};
const QI_PLAIN_EN: Record<string, string> = {
  少陰君火: "on the hot side", 少陽相火: "on the hot side", 太陰濕土: "damp and humid", 太陽寒水: "on the cold side", 陽明燥金: "on the dry side", 厥陰風木: "windy",
};
const DATE_PLAIN_EN: Record<string, string> = {
  初伏: "Start of the hottest stretch of the year", 中伏: "Middle of the hottest stretch", 末伏: "Last ten days of the hottest stretch",
  入霉: "Plum-rain (rainy) season begins", 出霉: "Plum-rain season ends",
  春社: "Spring earth-god festival (prayers for a good harvest)", 秋社: "Autumn earth-god festival (thanks for the harvest)",
};
const DATE_PLAIN: Record<string, string> = {
  初伏: "三伏天开始（一年最热的时段）", 中伏: "中伏", 末伏: "末伏（三伏最后十天）", 入霉: "进入梅雨季", 出霉: "梅雨季结束",
  春社: "春社（祭土地神、祈求丰收）", 秋社: "秋社（祭土地神、答谢收成）",
};

interface Mark {
  label: string;
  bad: boolean;
}

/** The year's marks per palace: 太歲, 歲破, 三煞 (劫/災/歲煞), 五黃, 戊己都天, 力士, 蠶室 (bad) and 博士, 奏書 (good). */
function marksOf(r: YearOverviewResponse): Record<string, Mark[]> {
  const m: Record<string, Mark[]> = {};
  const add = (palace: string, label: string, bad = true) => (m[palace] ??= []).push({ label, bad });
  if (isEn) {
    // English: plain names; a " (2)" suffix keeps the parts of one influence apart and is stripped for display.
    add(BRANCH_PALACE[r.taiSui.branch], "Tai Sui");
    add(BRANCH_PALACE[r.suiPo.branch], "Year Breaker");
    add(BRANCH_PALACE[r.sanSha.jie], "Three Killings");
    add(BRANCH_PALACE[r.sanSha.zai], "Three Killings (2)");
    add(BRANCH_PALACE[r.sanSha.sui], "Three Killings (3)");
    if (r.wuHuang.palace !== "中宮") add(r.wuHuang.palace, "5 Yellow");
    add(BRANCH_PALACE[r.wuJiDuTian.wu], "Earth Spirit");
    add(BRANCH_PALACE[r.wuJiDuTian.ji], "Earth Spirit (2)");
    add(r.liShi.palace, "Strongman");
    add(r.canShi.palace, "Silkworm");
    add(r.boShi.palace, "Scholar", false);
    add(r.zouShu.palace, "Herald", false);
    return m;
  }
  add(BRANCH_PALACE[r.taiSui.branch], `太岁（${r.taiSui.branch}）`);
  add(BRANCH_PALACE[r.suiPo.branch], `岁破（${r.suiPo.branch}）`);
  add(BRANCH_PALACE[r.sanSha.jie], `三煞・劫煞（${r.sanSha.jie}）`);
  add(BRANCH_PALACE[r.sanSha.zai], `三煞・灾煞（${r.sanSha.zai}）`);
  add(BRANCH_PALACE[r.sanSha.sui], `三煞・岁煞（${r.sanSha.sui}）`);
  if (r.wuHuang.palace !== "中宮") add(r.wuHuang.palace, "五黄");
  add(BRANCH_PALACE[r.wuJiDuTian.wu], `戊都天（${r.wuJiDuTian.wu}）`);
  add(BRANCH_PALACE[r.wuJiDuTian.ji], `己都天（${r.wuJiDuTian.ji}）`);
  add(r.liShi.palace, "力士");
  add(r.canShi.palace, "蚕室");
  add(r.boShi.palace, "博士", false);
  add(r.zouShu.palace, "奏书", false);
  return m;
}

export default function YearOverview() {
  const [year, setYear] = useState(String(currentLiuNianYear()));
  const [data, setData] = useState<YearOverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState<string | null>(null);

  async function load(y: string) {
    setError(null);
    setLoading(true);
    try {
      setData(await getYearOverview(y ? Number(y) : undefined));
      setSel(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("查询失败", "Couldn't load the year. Please try again."));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load(year);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inputCls = "bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-2 py-1.5 text-sm outline-none focus:border-seal w-24";

  return simplify(
    <div className="max-w-3xl mx-auto w-full px-6 py-7 g-page space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="text-base font-semibold">{tr("流年总览", "Year Ahead")}</h2>
        <label className="text-xs opacity-70 flex items-center gap-2">
          {tr("年份", "Year")}
          <input className={inputCls} inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </label>
        <button type="button" onClick={() => load(year)} disabled={loading} className="text-sm px-3 py-1.5 rounded-lg bg-seal text-white disabled:opacity-50">
          {loading ? tr("查询中…", "Loading…") : tr("查询", "Show")}
        </button>
        <YearPicker value={data?.year ?? year} disabled={loading} onPick={(y) => { setYear(y); load(y); }} />
      </div>
      {error && <p className="text-sm text-seal">{error}</p>}
      {data && <Overview r={data} sel={sel} setSel={setSel} />}
    </div>
  );
}

// 新排版 (owner 2026-12-26, preview Docs/previews/year_overview_layout_2026-12-26.html): related things together, in the
// order ① 今年对你 → ② 方位（今年九宫 × 你的本命八宅）→ ③ 今年的太岁（一般资料）→ ④ 年景 → ⑤ AI.
const GOOD_LABEL = ["生氣", "延年", "天醫", "伏位"]; // best first
export const LABEL_PLAIN: Record<string, string> = {
  生氣: "财运、事业、贵人", 延年: "人缘、感情、家庭和睦", 天醫: "健康、休养", 伏位: "平稳、自信",
  禍害: "口舌、拖延、小病", 六煞: "情绪、人际纠纷", 五鬼: "脾气、破财、小人是非", 絕命: "健康、破财、意外",
};
const LABEL_PLAIN_EN: Record<string, string> = {
  生氣: "money, career and helpful people", 延年: "relationships, love and family harmony", 天醫: "health and recovery", 伏位: "calm and self-confidence",
  禍害: "arguments, delays and minor illness", 六煞: "moods and falling-outs", 五鬼: "temper, money loss and backstabbing", 絕命: "health, money loss and accidents",
};
const LABEL_USE_EN: Record<string, string> = {
  生氣: "point your bed head, desk or office chair this way", 延年: "a good spot for the couple's bedroom and for family talks", 天醫: "a good spot for resting or recovering", 伏位: "good for study and quiet time",
};
const plainOf = (l: string) => (isEn ? LABEL_PLAIN_EN[l] : LABEL_PLAIN[l]);
const useOf = (l: string) => (isEn ? LABEL_USE_EN[l] : LABEL_USE[l]);
const lab = (l: string) => (isEn ? MANSION_EN[l] ?? l : l);
const D = (s: string) => (isEn ? dirEn(s) : s);
const noNum = (x: string) => x.replace(/ \(\d\)$/, "");
export const LABEL_USE: Record<string, string> = {
  生氣: "床头、书桌、办公桌朝这里", 延年: "夫妻睡房、谈感情和家事放这里", 天醫: "休息、养病的房间放这里", 伏位: "读书、静心可以用这里",
};
type View = "mine" | "star" | "both";
export const STAR_SHORT: Record<number, string> = { 1: "贵人", 2: "病符", 3: "是非", 4: "文昌", 5: "最凶", 6: "事业", 7: "破财", 8: "财运", 9: "喜庆" };
const STAR_CN = isEn
  ? ["", "1 White", "2 Black", "3 Jade", "4 Green", "5 Yellow", "6 White", "7 Red", "8 White", "9 Purple"]
  : ["", "一白", "二黑", "三碧", "四绿", "五黄", "六白", "七赤", "八白", "九紫"];
const STAR_SHORT_EN: Record<number, string> = { 1: "helpers", 2: "illness", 3: "quarrels", 4: "study", 5: "worst", 6: "career", 7: "loss", 8: "money", 9: "joy" };

type Tone = "best" | "ok" | "warn" | "worst";
interface Verdict { tone: Tone; text: string }
/**
 * Per-square verdict (owner OK 2026-12-26, labelled 本站综合 — not a course rule): 八宅 吉凶 × this year's flying star × the
 * year's bad marks. Good 八宅 + good star + no bad mark = 好用 (the best 八宅 label among them = 最好用); 凶 八宅 with a bad
 * star or ≥2 bad marks = 最要避开.
 */
function verdictOf(label: string, star: number, bad: number): Verdict {
  const goodStar = GOOD_STAR.has(star);
  if (GOOD_LABEL.includes(label)) {
    if (goodStar) return bad ? { tone: "ok", text: tr("可用，别动土", "Fine, no building work") } : { tone: "best", text: tr("★ 好用", "★ Good") };
    if (star === 5 || star === 2) return { tone: "warn", text: tr("可住，别动土", "OK to live in, no building work") };
    return { tone: "ok", text: star === 7 ? tr("可用，防破财", "Fine, watch your money") : tr("可用，防口舌", "Fine, avoid arguments") };
  }
  if (!goodStar || bad >= 2) return { tone: "worst", text: tr("今年最要避开", "Avoid this year") };
  return { tone: "warn", text: bad ? tr("一般，少动土", "So-so, no building work") : tr("一般，少用", "So-so, use it less") };
}
const TONE_CLS: Record<Tone, string> = {
  best: "border-jade/60 bg-jade/10",
  ok: "border-jade/30",
  warn: "border-seal/35 bg-seal/5",
  worst: "border-seal/70 bg-seal/15",
};

interface Mine { label: string; star: number; active: boolean }

function Overview({ r, sel, setSel }: { r: YearOverviewResponse; sel: string | null; setSel: (s: string | null) => void }) {
  // 「为谁看」 (owner 2026-12-26, like 问答's 为谁问): default = the member marked 「这是我」, else the first; 「只看一般」 = none.
  const [members, setMembers] = useState<FamilyMember[] | null>(null);
  const [personId, setPersonId] = useState<number | null>(null);
  const [me, setMe] = useState<PersonYear | null>(null);
  useEffect(() => {
    listMembers()
      .then((ms) => {
        setMembers(ms);
        setPersonId((ms.find((x) => x.isSelf) ?? ms[0])?.id ?? null);
      })
      .catch(() => setMembers([]));
  }, []);
  useEffect(() => {
    setMe(null);
    if (personId) getYearPerson(r.year, personId).then(setMe).catch(() => setMe(null));
  }, [personId, r.year]);
  const who = me ? (members?.find((m) => m.id === personId)?.isSelf ? tr("你", "you") : me.name) : "";

  const chips = members && members.length > 0 && (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs opacity-60 mr-0.5">{tr("为谁看", "Showing for")}</span>
      {[...members.map((m) => ({ id: m.id as number | null, label: m.name, self: !!m.isSelf })), { id: null, label: tr("只看一般", "General only"), self: false }].map((o) => (
        <button key={String(o.id)} type="button" onClick={() => setPersonId(o.id)}
          className={"text-sm rounded-full px-3 py-1 border " +
            (personId === o.id ? "border-gold bg-gold/10 font-semibold" : "border-black/10 dark:border-white/10 bg-white dark:bg-panel opacity-80 hover:opacity-100")}>
          {o.self && <span className="text-gold mr-1">{tr("我", "Me")}</span>}
          {o.label}
        </button>
      ))}
    </div>
  );

  return simplify(
    <>
      {chips}
      {members && members.length === 0 && <p className="text-xs opacity-60">{tr("想看自己的流年重点？先到「家庭成员」加入资料，并把自己标为「这是我」。", "Want the year's highlights for you personally? Add your birth details under My People and mark them 'This is me'.")}</p>}

      {isEn ? (
        <ScoreTile lab="Year" num={r.yearGz} sub={`${r.year} · Year of the ${ANIMAL_EN[r.yearGz[1]] ?? r.animal}`} eyebrow={`Starts ${r.liChun} (Start of Spring)`} verdict={`Best: ${dirEn(r.daLi)} · Avoid: ${dirEn(r.buLi)}`}
          note={<>
            Directions with a blessing this year: {dirEn(r.suiDe.deDir)} and {dirEn(r.suiDe.heDir)}.
            <span className="block text-[10px] opacity-60 mt-1">Terms: 纳音{r.naYin}・{r.flyingStars.centerName}入中・岁德{r.suiDe.de}・岁德合{r.suiDe.he}{r.taiSuiName ? `・值年太岁 ${r.taiSuiName}` : ""}</span>
          </>} />
      ) : (
      <ScoreTile lab="流年" num={r.yearGz} sub={`${r.year}・${r.animal}年`} eyebrow={`立春 ${r.liChun} 起算`} verdict={`大利${r.daLi}・不利${r.buLi}方`}
        note={<>
          {r.taiSuiName && <>值年太岁：{r.taiSuiName}大将军。</>}今年有吉神的方位：{r.suiDe.deDir}（岁德）、{r.suiDe.heDir}（岁德合）。
          <span className="block text-[10px] opacity-60 mt-1">术语：纳音{r.naYin}・{r.flyingStars.centerName}入中・岁德{r.suiDe.de}・岁德合{r.suiDe.he}</span>
        </>} />
      )}
      <div className={CARD + " c-only"}>
        {isEn ? (<>
        <p className="text-lg font-semibold">{r.year}: Year of the {ANIMAL_EN[r.yearGz[1]] ?? r.animal} ({r.yearGz})</p>
        <p className="text-sm mt-1">
          This year favours the <span className="text-jade dark:text-jadeDark font-medium">{dirEn(r.daLi)}</span>, and the <span className="text-seal font-medium">{dirEn(r.buLi)}</span> is the direction to be careful with.
          {" "}{dirEn(r.suiDe.deDir)} and {dirEn(r.suiDe.heDir)} carry a blessing this year, so renovation or building work there tends to go smoothly.
        </p>
        <p className="text-xs opacity-60 mt-1">In this tradition the year begins at the Start of Spring ({r.liChun}), not on 1 January; before that date the previous year still applies.</p>
        <p className="text-[10px] opacity-50 mt-1">Terms: 纳音{r.naYin}・{r.flyingStars.centerName}入中・岁德{r.suiDe.de}・岁德合{r.suiDe.he}{r.taiSuiName ? `・值年太岁 ${r.taiSuiName}` : ""}</p>
        </>) : (<>
        <p className="text-lg font-semibold">{r.year} {r.yearGz}年（{r.animal}年）</p>
        <p className="text-sm mt-1">
          今年<span className="text-jade dark:text-jadeDark font-medium">大利{r.daLi}</span>，<span className="text-seal font-medium">不利{r.buLi}方</span>。
          {r.taiSuiName && <>值年太岁：{r.taiSuiName}大将军。</>}岁德在{r.suiDe.deDir}、岁德合在{r.suiDe.heDir}：这两个方位今年有吉神，修造、动工比较顺。
        </p>
        <p className="text-xs opacity-60 mt-1">流年从立春（{r.liChun}）开始算，立春前还是上一年。</p>
        <p className="text-[10px] opacity-50 mt-1">术语：纳音{r.naYin}・{r.flyingStars.centerName}入中・岁德{r.suiDe.de}・岁德合{r.suiDe.he}</p>
        </>)}
      </div>

      {personId && !me && <p className="text-xs opacity-50">{tr("载入中…", "Loading…")}</p>}
      {me && <PersonCard r={r} me={me} who={who} personId={personId!} />}
      {me?.qimen && <QimenYearCard me={me} who={who} />}
      <DirectionsCard r={r} me={me} who={who} sel={sel} setSel={setSel} n={me ? 2 : 1} />
      <TaiSuiCard r={r} n={me ? 3 : 2} />
      <SceneCard r={r} n={me ? 4 : 3} />
      <AiReading year={r.year} part="world" n={me ? 5 : 4} title={tr("大白话：世界局势、经济、投资、个人发展", "In plain words: the world, the economy, investing and personal growth")}
        sub={tr("AI 根据今年的五行、九运趋势和课程内容联想，只供参考。", "Written by AI from this year's elements and the long-term cycle. For reference only.")} />
    </>
  );
}

/** 奇門 命盤 vs 流年盤 (owner 2027-01-01, after the teacher's yearly report): the 命 palace on this year's 年盤. */
function QimenYearCard({ me, who }: { me: PersonYear; who: string }) {
  const q = me.qimen;
  const TONE: Record<string, string> = { 吉: "border-jade text-jade dark:border-jadeDark dark:text-jadeDark", 凶: "border-seal text-seal", 平: "border-gold text-[#8a6d1f] dark:text-gold" };
  const items: [keyof typeof q.meanings, string, string, string][] = [
    ["star", q.year.star, "星", "Star"], ["door", q.year.door + (q.year.door ? "門" : ""), "门", "Door"], ["god", q.year.god, "神", "Spirit"]];
  const c = (x: { star: string; door: string; god: string }) => `${x.star}・${x.door}門・${x.god}`;
  return simplify(
    <div className={CARD}>
      <p className="text-sm font-medium mb-1">{tr(`奇门：${who}的命盘 vs ${me.year} 流年盘`, `Qi Men: ${me.name}'s birth chart vs ${me.year}`)}</p>
      <p className="text-xs opacity-60 mb-3">{tr(`${who}的「命」在${q.name}宫（${q.dir}）。今年的流年盘，这一宫来了这三样：`, `Your 'self' palace is ${dirEn(q.dir)}. On this year's chart, that palace holds these three:`)}</p>
      <div className="grid grid-cols-3 gap-2 max-w-sm mx-auto">
        {items.map(([k, name, zh, en]) => (
          <div key={k} className={"rounded-lg border-2 text-center py-2 " + (TONE[q.meanings[k]?.tone ?? "平"] ?? "")}>
            <div className="text-[10px] opacity-70">{tr(zh, en)}</div>
            <div className="text-xl font-bold tracking-widest">{name}</div>
          </div>
        ))}
      </div>
      <div className="flex justify-center -mt-1 mb-3">
        <span className="mt-2 px-3 py-0.5 rounded-full bg-[#7b3a6c] text-white dark:bg-[#d99ac8] dark:text-ink text-sm font-bold">{tr(`${q.name}宫 · 命`, `${dirEn(q.dir)} · you`)}</span>
      </div>
      <div className="space-y-2">
        {items.map(([k]) => q.meanings[k] && (
          <p key={k} className="text-sm leading-relaxed">{tr(q.meanings[k]!.zh, q.meanings[k]!.en)}</p>
        ))}
      </div>
      <p className="text-sm mt-3 pt-2 border-t border-dashed border-black/10 dark:border-white/10">
        {tr(`命盘原本是「${c(q.natal)}」，今年换成「${c(q.year)}」：原本的是${who}的底子，今年这三样是这一年加在${who}身上的气氛。`,
          `Your birth chart has ${c(q.natal)} here; this year brings ${c(q.year)}. The first is your base, the second is this year's mood on top of it.`)}
      </p>
      {q.agePalace && (
        <p className="text-sm mt-2">{tr(`今年${who} ${q.age} 岁，走在${q.agePalace.name}宫（${q.agePalace.band} 岁）这十年：命盘上这一宫是「${c(q.agePalace)}」。`,
          `This year you are ${q.age} (Chinese count), in the ten-year stretch of the ${q.agePalace.band.replace("~", "-")} palace: ${c(q.agePalace)} on your birth chart.`)}</p>
      )}
      <p className="text-[11px] opacity-50 mt-2">{tr(`術語：命＝命盘日干所在宫；流年盘＝${me.year}年盘（${q.yearJu}）；命宫对流年盘同一宫；年龄段从年支宫顺行；星门神解释见奇门排盘。`, `Terms: 命 = 日干 palace on the 命盤; 流年盤 = ${me.year} 年盤 (${q.yearJu}).`)}</p>
    </div>
  );
}

/** ① 今年对你: the member's computed year (worker personYear), plus 应期 and the best / careful directions. */
function PersonCard({ r, me, who, personId }: { r: YearOverviewResponse; me: PersonYear; who: string; personId: number }) {
  const all = [...me.goodDirs, ...me.badDirs];
  const active = all.filter((d) => d.active);
  const bad = badCounts(r);
  const palaceOf = (dir: string) => Object.keys(DIR).find((p) => DIR[p] === dir)!;
  const v = (d: (typeof all)[number]) => verdictOf(d.label, d.star, bad[palaceOf(d.dir)] ?? 0);
  const best = me.goodDirs.filter((d) => v(d).tone === "best").sort((a, b) => GOOD_LABEL.indexOf(a.label) - GOOD_LABEL.indexOf(b.label));
  const careful = me.goodDirs.filter((d) => d.star === 5 || d.star === 2);
  const row = (k: string, body: ReactNode) => (
    <div className="flex gap-3 py-2 border-t border-dashed border-black/10 dark:border-white/10 first:border-t-0">
      <div className="w-16 shrink-0 text-xs opacity-60 pt-0.5">{k}</div>
      <div className="text-sm min-w-0">{body}</div>
    </div>
  );
  return simplify(
    <div className={CARD + " border-gold/40"}>
      <StepHead n={1} title={tr(`今年对${who}（${me.name}）`, `This year for ${me.name}`)} sub={tr("用八字和命卦算出来的重点，一眼看完。", "The key points at a glance, worked out from the birth chart.")} />
      <p className="text-sm font-medium mb-2 c-only">{tr(`今年对${who}（${me.name}）`, `This year for ${me.name}`)}</p>
      {isEn && (<>
      {row("Tai Sui", me.hits.length
        ? <span className="text-seal">This year brings a {me.hits.map((h) => `${TAI_SUI_LEVEL_EN[h.level] ?? h.level} affecting ${AREA_EN[h.area] ?? h.area}`).join(", and a ")}. Take extra care and talk things through in these areas.</span>
        : <span className="text-jade dark:text-jadeDark">No clash with the Tai Sui (the year's ruling star) this year.</span>)}
      {row("Elements", <>
        This year brings {ELEMENT_EN[me.stemEl]} and {ELEMENT_EN[me.branchEl]}.{" "}
        {me.stemUseful && me.branchUseful ? "Both are elements that help you, so on the whole it's a supportive year."
          : !me.stemUseful && !me.branchUseful ? "Neither is one of your favorable elements, so lean on your own lucky elements and colours this year."
          : `${ELEMENT_EN[me.stemUseful ? me.stemEl : me.branchEl]} helps you and ${ELEMENT_EN[me.stemUseful ? me.branchEl : me.stemEl]} doesn't, so expect both support and some resistance.`}
        {" "}Lucky colours: {me.useful.map((e) => COLOUR_EN[e] ?? e).join(", ")}.
      </>)}
      {row("Stirred up", active.length ? (
        <div className="space-y-1">
          <p>Each year a few directions are especially "switched on". This year they are:</p>
          {active.map((d) => GOOD_LABEL.includes(d.label)
            ? <p key={d.dir}><span className="text-jade dark:text-jadeDark font-medium">{dirEn(d.dir)}, your {lab(d.label)} direction (good)</span>: a real boost for {plainOf(d.label)} this year, especially if your bedroom or desk is on this side.</p>
            : <p key={d.dir}><span className="text-seal font-medium">{dirEn(d.dir)}, your {lab(d.label)} direction (bad)</span>: problems with {plainOf(d.label)} show up more this year. Sleep and sit here less, and don't start renovation work on this side.</p>)}
        </div>
      ) : "No direction is especially stirred up for you this year.")}
      {best.length > 0 && row("Best", <>{best.map((d) => `${dirEn(d.dir)} (${lab(d.label)} + this year's ${STAR_CN[d.star]})`).join(", ")}: {useOf(best[0].label)}.</>)}
      {careful.length > 0 && row("Careful", <span className="text-seal">{careful.map((d) => `${dirEn(d.dir)} (${lab(d.label)}) gets the ${STAR_CN[d.star]} star this year`).join("; ")}. Avoid drilling or building work on this side.</span>)}
      </>)}
      {!isEn && (<>
      {row("太岁", me.hits.length
        ? <span className="text-seal">今年{me.hits.map((h) => `${h.level}（${h.area}方面）`).join("、")}，这些方面多留意、多沟通。</span>
        : <span className="text-jade dark:text-jadeDark">今年没有犯太岁。</span>)}
      {row("五行", <>
        今年的天干{me.yearGz[0]}（{me.stemEl}）{me.stemUseful ? "是" : "不是"}用神，地支{me.yearGz[1]}（{me.branchEl}）{me.branchUseful ? "是" : "不是"}用神
        {me.stemUseful && me.branchUseful ? "：整体是对你有帮助的一年。" : !me.stemUseful && !me.branchUseful ? "：今年要靠自己的用神来补。" : "：有助力也有阻力。"}
        幸运色：{me.colours.join("、")}。
      </>)}
      {row("今年引动", active.length ? (
        <div className="space-y-1">
          <p>每年都有几个方位「特别有感应」，今年是这几个：</p>
          {active.map((d) => GOOD_LABEL.includes(d.label)
            ? <p key={d.dir}><span className="text-jade dark:text-jadeDark font-medium">{d.dir}＝你的{d.label}（吉）</span>：{LABEL_PLAIN[d.label]}今年特别有助力，睡房、书桌在这边更明显。</p>
            : <p key={d.dir}><span className="text-seal font-medium">{d.dir}＝你的{d.label}（凶）</span>：今年{LABEL_PLAIN[d.label]}的麻烦更明显，这边少睡、少坐，也不要从这里开始装修。</p>)}
        </div>
      ) : "今年没有特别引动的方位。")}
      {best.length > 0 && row("好方位", <>{best.map((d) => `${d.dir}（${d.label}＋今年${STAR_CN[d.star]}）`).join("、")}今年最好用，{LABEL_USE[best[0].label]}。</>)}
      {careful.length > 0 && row("小心", <span className="text-seal">{careful.map((d) => `${d.dir}（${d.label}）今年飞到${STAR_CN[d.star]}`).join("、")}：这边少动土、少敲打。</span>)}
      </>)}
      <p className="text-[10px] opacity-50 mt-2">
        {tr("术语：", "Terms: ")}流年{me.yearGz}・天干{me.yearGz[0]}是日主的{me.yearGod}・用神{me.useful.join("、")}・{me.guaName}・应期：年干{me.yearGz[0]}属{me.yingQi.stemEl}、年支{me.yearGz[1]}按三合属{me.yingQi.branchEl}，引动{me.yingQi.labels.join("、")}
      </p>
      <div className="mt-3">
        <AiReading year={r.year} part="personal" memberId={personId} title={tr(`AI 白话解读（对${who}来说）`, `AI explains what this year means for ${who}`)} inline />
      </div>
    </div>
  );
}

function badCounts(r: YearOverviewResponse): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [p, ms] of Object.entries(marksOf(r))) out[p] = ms.filter((x) => x.bad).length;
  return out;
}

/** ② 方位: the year's 九宫 (flying star + marks), with the member's own 八宅 laid over it and a verdict per square. */
function DirectionsCard({ r, me, who, sel, setSel, n }: { r: YearOverviewResponse; me: PersonYear | null; who: string; sel: string | null; setSel: (s: string | null) => void; n: number }) {
  const [viewSel, setViewSel] = useState<View>("both");
  const marks = marksOf(r);
  const fs = r.flyingStars;
  const badCount = (p: string) => (marks[p] ?? []).filter((x) => x.bad).length;
  const avoid = Object.keys(DIR).filter((p) => badCount(p) > 0).sort((a, b) => badCount(b) - badCount(a));
  const start = r.goodStars.filter((g) => g.palace !== "中宮" && badCount(g.palace) === 0);
  const starOf = (p: string) => (p === "中宮" ? fs.center : fs.palaces[p].number);
  const mineOf = (p: string): Mine | null => {
    const d = me && [...me.goodDirs, ...me.badDirs].find((x) => x.dir === DIR[p]);
    return d ? { label: d.label, star: d.star, active: d.active } : null;
  };
  const vOf = (p: string) => { const m = mineOf(p); return m ? verdictOf(m.label, starOf(p), badCount(p)) : null; };
  const bestPalace = me ? Object.keys(DIR).filter((p) => vOf(p)?.tone === "best").sort((a, b) => GOOD_LABEL.indexOf(mineOf(a)!.label) - GOOD_LABEL.indexOf(mineOf(b)!.label))[0] : undefined;

  // Option C (owner 2026-12-26, preview Docs/previews/year_overview_grid_options_2026-12-26.html): one 九宫, a switch
  // 本命 / 今年飞星 / 合起来 (default 合起来), showing one layer at a time. All nine boxes are the same size (owner: 「make the
  // 3 x 3 boxes align」): fixed height, content centred, at most 2 tags + 「+N」.
  const view: View = me ? viewSel : "star";
  const tagLine = (ms: Mark[]) => {
    const shown = ms.slice(0, 2);
    return (
      <span className="flex justify-center gap-0.5 h-3.5 overflow-hidden">
        {shown.map((x) => (
          <span key={x.label} className={"text-[9px] leading-[14px] px-1 rounded whitespace-nowrap " + (x.bad ? "bg-seal/15 text-seal" : "bg-jade/15 text-jade dark:text-jadeDark")}>
            {noNum(x.label.replace(/（.*）/, "").replace("三煞・", ""))}
          </span>
        ))}
        {ms.length > 2 && <span className="text-[9px] leading-[14px] opacity-60">+{ms.length - 2}</span>}
      </span>
    );
  };
  const cell = (p: string) => {
    const nStar = starOf(p);
    const center = p === "中宮";
    const ms = marks[p] ?? [];
    const m = mineOf(p);
    const v = vOf(p);
    const starCls = GOOD_STAR.has(nStar) ? "text-jade dark:text-jadeDark" : "text-seal";
    const mineCls = m && GOOD_LABEL.includes(m.label) ? "text-jade dark:text-jadeDark" : "text-seal";
    const plainCls = badCount(p) >= 2 ? "border-seal/50 bg-seal/10" : badCount(p) === 1 ? "border-seal/30 bg-seal/5" : "border-jade/40 bg-jade/5";
    const boxCls = center ? "border-gold/40 bg-gold/5"
      : view === "both" && v ? TONE_CLS[v.tone]
      : view === "mine" && m ? (GOOD_LABEL.includes(m.label) ? "border-jade/40 bg-jade/5" : "border-seal/40 bg-seal/5")
      : plainCls;
    let body: ReactNode;
    if (view === "mine") {
      body = center
        ? (isEn
          ? <><span className="text-[11px] opacity-70 leading-tight">Profile Type</span>
              <span className="text-lg font-bold text-gold leading-tight">{(STAR_NAME_EN[me!.guaName.slice(0, 2)] ?? me!.guaName.slice(0, 2)).split(" ")[0]}</span>
              <span className="text-[11px] opacity-70 text-center leading-tight">({(STAR_NAME_EN[me!.guaName.slice(0, 2)] ?? "").split(" ").slice(1).join(" ")} Life Star{TRIGRAM_EN[me!.guaName[2]] ? ` · ${TRIGRAM_EN[me!.guaName[2]]}` : ""})</span></>
          : <><span className="text-lg font-bold text-gold leading-tight">{me!.guaName.slice(0, 2)}</span><span className="text-[11px] opacity-70">{me!.guaName.slice(2)}</span></>)
        : <><span className={(isEn ? "text-sm" : "text-lg") + " font-bold leading-tight text-center " + mineCls}>{m ? lab(m.label) : ""}</span>
            <span className="h-3.5">{m?.active && <span className="text-[9px] leading-[14px] font-bold px-1 rounded bg-gold text-ink">{tr("今年引动", "Active")}</span>}</span></>;
    } else if (view === "star") {
      body = <><span className={"text-lg font-bold leading-tight " + starCls}>{nStar}</span>
        <span className="text-[11px] opacity-80">{isEn ? STAR_SHORT_EN[nStar] : `${STAR_CN[nStar]}・${STAR_SHORT[nStar]}`}</span>{tagLine(ms)}</>;
    } else {
      body = center
        ? <><span className="text-lg font-bold text-gold leading-tight">{nStar}</span><span className="text-[11px] font-semibold text-gold">{nStar === 9 ? tr("九运最旺", "Strongest now") : STAR_CN[nStar]}</span></>
        : <><span className={"text-[11px] " + (isEn ? "text-center leading-tight" : "whitespace-nowrap")}><span className={mineCls}>{m ? lab(m.label) : ""}</span> {isEn ? "+" : "＋"} <span className={starCls}>{isEn ? STAR_CN[nStar] : `${nStar}${STAR_CN[nStar].slice(1)}`}</span></span>
            <span className={"text-xs font-semibold text-center leading-tight " + (v && (v.tone === "best" || v.tone === "ok") ? "text-jade dark:text-jadeDark" : "text-seal")}>
              {p === bestPalace ? tr("★ 最好用", "★ Best") : v?.text.replace("今年", "").replace(" this year", "")}
            </span>
            <span className="h-3.5">{m?.active && <span className="text-[9px] leading-[14px] font-bold px-1 rounded bg-gold text-ink">{tr("今年引动", "Active")}</span>}</span></>;
    }
    return (
      <button key={p} type="button" onClick={() => setSel(sel === p ? null : p)} style={{ gridArea: center ? "center" : AREA[p] }}
        className={"rounded-lg px-1 border " + (isEn ? "h-[108px]" : "h-[92px]") + " flex flex-col items-center justify-center gap-0.5 overflow-hidden " + boxCls + (sel === p ? " ring-2 ring-gold" : "")}>
        <span className="text-[11px] opacity-60">{center ? tr("中宫", "Centre") : D(DIR[p])}</span>
        {body}
      </button>
    );
  };

  const selM = sel ? mineOf(sel) : null;
  const selPlain = sel && (
    <div className="mt-3 border border-black/10 dark:border-white/10 rounded-lg p-3 text-sm space-y-1">
      <p className="font-medium">{sel === "中宮" ? tr("中宫", "Centre") : D(DIR[sel])}</p>
      {selM && isEn && (
        <p className="text-xs">
          <span className={GOOD_LABEL.includes(selM.label) ? "text-jade dark:text-jadeDark" : "text-seal"}>Your {lab(selM.label)} direction (for life)</span>: it governs {plainOf(selM.label)}.
          {selM.active && (GOOD_LABEL.includes(selM.label) ? " It's switched on this year, so the benefits are stronger." : " It's switched on this year, so the problems are stronger.")}
        </p>
      )}
      {selM && !isEn && (
        <p className="text-xs">
          <span className={GOOD_LABEL.includes(selM.label) ? "text-jade dark:text-jadeDark" : "text-seal"}>你的{selM.label}（一生不变）</span>：管{LABEL_PLAIN[selM.label]}。
          {selM.active && (GOOD_LABEL.includes(selM.label) ? "今年被引动，好处特别明显。" : "今年被引动，麻烦特别明显。")}
        </p>
      )}
      <p className="text-xs">{isEn ? `This year's star here is ${STAR_CN[starOf(sel)]}: ${STAR_PLAIN_EN[starOf(sel)]}.` : `今年飞到${starOf(sel)}号星（${STAR_CN[starOf(sel)]}）：${STAR_PLAIN[starOf(sel)]}。`}</p>
      {(marks[sel] ?? []).length > 0 && (
        <p className="text-xs">
          {isEn ? `Also here this year: ${[...new Set((marks[sel] ?? []).map((x) => noNum(x.label)))].map((x) => (MARK_MEANING_EN[x] ? `${x} (${MARK_MEANING_EN[x]})` : x)).join(", ")}. ` : `今年这个方位有：${(marks[sel] ?? []).map((x) => x.label).join("、")}。`}
          {badCount(sel) >= 2 ? tr("凶的叠在一起，今年尽量不要在这里动土、敲打。", "Several bad influences pile up here, so avoid drilling or building work on this side this year.") : badCount(sel) === 1 ? tr("装修时不要从这里开始敲。", "If you renovate, don't start the work on this side.") : tr("是吉神，动工可以从这里开始。", "These are lucky influences: a good place to start building work.")}
        </p>
      )}
    </div>
  );

  const goodList = me ? Object.keys(DIR).filter((p) => vOf(p)?.tone === "best").sort((a, b) => GOOD_LABEL.indexOf(mineOf(a)!.label) - GOOD_LABEL.indexOf(mineOf(b)!.label)) : [];
  const badList = me ? Object.keys(DIR).filter((p) => vOf(p)?.tone === "worst" || vOf(p)?.tone === "warn").sort((a, b) => (vOf(a)!.tone === "worst" ? 0 : 1) - (vOf(b)!.tone === "worst" ? 0 : 1)) : [];
  const why = (p: string) => {
    const m = mineOf(p)!;
    const ms = (marks[p] ?? []).filter((x) => x.bad).map((x) => x.label.replace(/（.*）/, "").replace("三煞・", ""));
    if (isEn) return `your ${lab(m.label)} direction${m.active ? " (switched on this year)" : ""}, with this year's ${STAR_CN[starOf(p)]}${(() => { const extra = [...new Set(ms.map(noNum))].filter((x) => x !== STAR_CN[starOf(p)]); return extra.length ? " and " + extra.join(", ") : ""; })()}`;
    return `你的${m.label}${m.active ? "（今年被引动）" : ""}・今年${STAR_CN[starOf(p)]}${ms.length ? "・" + ms.join("、") : ""}`;
  };

  return simplify(
    <div className={CARD}>
      <StepHead n={n} title={me ? tr(`方位：今年九宫 × ${who}的本命`, `Directions: this year's map × ${who === "you" ? "your" : `${who}'s`} own directions`) : tr("今年的九宫", "This year's direction map")}
        sub={me ? tr("按上面的按钮切换：本命＝你的八宅方位（一生不变）；今年飞星＝今年飞到这里的星和神煞（每年换）；合起来＝两层加在一起的评语。点格子看说明。", "Use the buttons to switch layers. Personal = your own good and bad directions, which never change. This year = the stars and influences that land in each direction this year. Combined = the two put together. Tap a square for details.") : tr("数字是流年飞星，标签是今年的太岁、三煞、五黄等。点格子看说明。", "The number is this year's flying star; the tags show influences such as the Tai Sui and the Three Killings. Tap a square for details.")} />
      <p className="text-sm font-medium mb-2 c-only">{me ? tr(`方位：今年九宫 × ${who}的本命`, `Directions: this year × ${who === "you" ? "your" : `${who}'s`} own`) : tr("今年的九宫", "This year's direction map")}{tr("（点格子看说明）", " (tap a square for details)")}</p>
      {me && (
        <div className="flex justify-center gap-2 mb-2">
          {([["mine", tr("本命（一生不变）", "Personal (for life)")], ["star", tr("今年飞星", "This year")], ["both", tr("合起来", "Combined")]] as [View, string][]).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setViewSel(k)}
              className={"text-xs rounded-full px-3 py-1 border " + (view === k ? "border-gold bg-gold/10 text-gold font-semibold" : "border-black/10 dark:border-white/10 opacity-70 hover:opacity-100")}>
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="grid gap-2 max-w-md mx-auto" style={GRID_AREAS}>
        {Object.keys(DIR).map(cell)}
        {cell("中宮")}
      </div>
      {me && (
        <div className="flex flex-wrap justify-center gap-3 text-[11px] opacity-70 mt-2">
          <span><span className="inline-block w-2.5 h-2.5 rounded-sm bg-jade/70 mr-1" />{tr("吉", "Good")}</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded-sm bg-seal/70 mr-1" />{tr("凶", "Bad")}</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded-sm bg-gold mr-1" />{tr("今年引动＝今年特别有感应", "Active = felt most strongly this year")}</span>
        </div>
      )}
      {selPlain}
      <div className="grid gap-2 mt-3 text-sm">
        {goodList.length > 0 && (
          <div className="rounded-lg p-3 bg-jade/5">
            <p className="font-medium text-jade dark:text-jadeDark mb-1">{tr(`今年对${who}最好用`, `Best for ${who} this year`)}</p>
            <ul className="list-disc pl-5 space-y-0.5">
              {goodList.map((p) => <li key={p}>{isEn ? `${D(DIR[p])}: ${why(p)}. ${useOf(mineOf(p)!.label).replace(/^./, (c) => c.toUpperCase())}.` : `${DIR[p]}：${why(p)} → ${LABEL_USE[mineOf(p)!.label]}。`}</li>)}
            </ul>
          </div>
        )}
        {badList.length > 0 && (
          <div className="rounded-lg p-3 bg-seal/5">
            <p className="font-medium text-seal mb-1">{tr(`今年对${who}要小心`, `Be careful with these, ${who === "you" ? "this year" : `${who}, this year`}`)}</p>
            <ul className="list-disc pl-5 space-y-0.5">
              {badList.map((p) => <li key={p}>{isEn ? `${D(DIR[p])}: ${why(p)}. ${vOf(p)!.tone === "worst" ? "Sleep and sit here as little as you can, and don't keep important things here." : vOf(p)!.text + "."}` : `${DIR[p]}：${why(p)} → ${vOf(p)!.tone === "worst" ? "少睡、少坐，不要放重要的东西。" : vOf(p)!.text.replace("，", "；") + "。"}`}</li>)}
            </ul>
          </div>
        )}
        <div className="rounded-lg p-3 bg-black/[0.03] dark:bg-white/[0.04]">
          {isEn && (<>
          <p className="font-medium mb-1">Renovation and building work (the same for everyone)</p>
          <p>
            <span className="text-seal">Don't start the work in these directions: </span>
            {avoid.map((p) => `${D(DIR[p])} (${[...new Set((marks[p] ?? []).filter((x) => x.bad).map((x) => noNum(x.label)))].join(", ")})`).join("; ")}.
            {avoid.some((p) => badCount(p) >= 2) && <> Take most care where several bad influences pile up: {avoid.filter((p) => badCount(p) >= 2).map((p) => D(DIR[p])).join(", ")}, especially if elderly people live with you.</>}
          </p>
          {start.length > 0 && <p className="mt-1"><span className="text-jade dark:text-jadeDark">Good places to start: </span>{start.map((g) => `${dirEn(g.dir)} (star ${g.number})`).join(", ")}.</p>}
          <p className="text-xs opacity-70 mt-1">It's not that the whole direction is off-limits; just don't make it the first place you knock or drill. Water features for wealth aren't affected.</p>
          </>)}
          {!isEn && (<>
          <p className="font-medium mb-1">装修、动土（每个人都一样）</p>
          <p>
            <span className="text-seal">不要从这些方位开始敲：</span>
            {avoid.map((p) => `${DIR[p]}（${(marks[p] ?? []).filter((x) => x.bad).map((x) => x.label.replace(/（.*）/, "").replace("三煞・", "")).join("、")}）`).join("；")}。
            {avoid.some((p) => badCount(p) >= 2) && <> 凶的叠在一起最要小心：{avoid.filter((p) => badCount(p) >= 2).map((p) => DIR[p]).join("、")}，家里有老人家更要注意。</>}
          </p>
          {start.length > 0 && <p className="mt-1"><span className="text-jade dark:text-jadeDark">可以从这里开始：</span>{start.map((g) => `${g.dir}（${g.number}号星）`).join("、")}。</p>}
          <p className="text-xs opacity-70 mt-1">不是整个方位都不能动，而是不要从那里开始敲；只用水催财不受影响。</p>
          </>)}
        </div>
      </div>
      <p className="text-[10px] opacity-50 mt-2">
        {tr("术语：", "Terms: ")}{fs.centerName}入中・太岁{r.taiSui.branch}・岁破{r.suiPo.branch}・三煞{r.sanSha.jie}{r.sanSha.zai}{r.sanSha.sui}・戊己都天{r.wuJiDuTian.wu}{r.wuJiDuTian.jia}{r.wuJiDuTian.ji}・力士{r.liShi.dir}・蚕室{r.canShi.dir}・博士{r.boShi.dir}・奏书{r.zouShu.dir}
        {me && "・格子评语＝八宅吉凶 × 飞星吉凶 × 神煞（本站综合）・今年引动＝八宅应期"}
      </p>
    </div>
  );
}

/** ③ 今年的太岁: general facts, the same for everyone (owner: 「这太岁指的是我吗？」 → say so plainly). */
function TaiSuiCard({ r, n }: { r: YearOverviewResponse; n: number }) {
  return simplify(
    <div className={CARD}>
      <StepHead n={n} title={tr("今年的太岁", "This year's Tai Sui")} sub={tr("每个人都一样的一般资料。", "General information, the same for everyone.")} />
      <p className="text-sm font-medium mb-2 c-only">{tr("今年的太岁（一般资料）", "This year's Tai Sui (general)")}</p>
      {isEn && (
      <div className="text-sm space-y-2">
        <p>The Tai Sui, the year's ruling star, sits in the {dirEn(r.taiSui.dir)}. Opposite it, the {dirEn(r.suiPo.dir)} is the "Year Breaker" ({MARK_MEANING_EN["Year Breaker"]}), and the "Three Killings" ({MARK_MEANING_EN["Three Killings"]}) sit in the {dirEn(r.sanSha.dir)}. Avoid starting building work in these directions this year.</p>
        <div>
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-gold/15 text-gold">General: may not apply to you</span>
          <p className="mt-1">
            People born in these years are in a strong clash with the Tai Sui this year, which tends to bring more ups and downs, so take things carefully:{" "}
            {r.zhongTaiSui.map((z) => `born in ${z.years.join(" or ")}`).join("; ")}.
          </p>
          <p className="text-xs opacity-70 mt-1">Whether the Tai Sui affects you personally depends on your whole chart, not just your birth year. See "This year for you" above, or look it up in Full Reading.</p>
        </div>
      </div>
      )}
      {!isEn && (
      <div className="text-sm space-y-2">
        <p>太岁在{r.taiSui.dir}，对面的{r.suiPo.dir}是岁破，三煞在{r.sanSha.dir}方：这几个方位今年不宜动土。</p>
        <div>
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-gold/15 text-gold">一般资料，不一定是你</span>
          <p className="mt-1">
            出生年的干支和今年太岁一样，或者正面相冲又相克的人，今年「重太岁」，变动比较多，凡事多留意：
            {r.zhongTaiSui.map((z) => `${z.years.join("、")}年出生（${z.ganzhi}）`).join("・")}。
          </p>
          <p className="text-xs opacity-70 mt-1">自己有没有犯太岁（连月柱、日柱、时柱一起看），看上面「今年对你」；没选人的话到「八字全解」查。</p>
        </div>
      </div>
      )}
      <p className="text-[10px] opacity-50 mt-2">
        {tr("术语：", "Terms: ")}立春八字 {r.liChunChart.year} {r.liChunChart.month} {r.liChunChart.day} {r.liChunChart.hour}・年柱伏吟、反吟（{r.zhongTaiSui.map((z) => z.ganzhi).join("、")}）＝重太岁
      </p>
    </div>
  );
}

const EL_OF_COLOUR: Record<string, string> = { 青: "木", 紅: "火", 黃: "土", 白: "金", 黑: "水" };
const COLOUR_CLS: Record<string, string> = { 青: "bg-emerald-600", 紅: "bg-red-600", 黃: "bg-yellow-500", 白: "bg-white border border-black/20", 黑: "bg-neutral-900 border border-white/20" };

/** ④ 年景: weather (五运六气), 运色 (春牛 / 芒神, rules in worker yearOverview.ts chunNiu()), 收成 (地母经), 节令. */
function SceneCard({ r, n }: { r: YearOverviewResponse; n: number }) {
  const nu = r.chunNiu.niu;
  const m = r.chunNiu.mangShen;
  const parts: [string, string, string][] = [
    ["头", nu.head, `年干${r.yearGz[0]}`],
    ["身", nu.body, `年支${r.yearGz[1]}`],
    ["肚", nu.belly, `纳音${r.naYin}`],
    ["角耳尾", nu.hornEarTail, `立春日干${r.chunNiu.liChunDay[0]}`],
    ["小腿", nu.shin, `立春日支${r.chunNiu.liChunDay[1]}`],
    ["蹄", nu.hoof, "立春日纳音"],
  ];
  const PART_EN: Record<string, string> = { 头: "Head", 身: "Body", 肚: "Belly", 角耳尾: "Horns, ears, tail", 小腿: "Legs", 蹄: "Hooves" };
  const COLOUR_WORD_EN: Record<string, string> = { 青: "green", 紅: "red", 黃: "yellow", 白: "white", 黑: "black" };
  const row = (k: string, body: ReactNode) => (
    <div className="flex gap-3 py-2 border-t border-dashed border-black/10 dark:border-white/10 first:border-t-0">
      <div className="w-12 shrink-0 text-xs opacity-60 pt-0.5">{k}</div>
      <div className="text-sm min-w-0 flex-1">{body}</div>
    </div>
  );
  return simplify(
    <div className={CARD}>
      <StepHead n={n} title={tr("年景：天气、运色、收成、节令", "The year's outlook: weather, omens, harvest, dates")} sub={tr("通书对这一年大环境的说法，每个人都一样。", "What the traditional almanac says about the year as a whole. The same for everyone.")} />
      <p className="text-sm font-medium mb-2 c-only">{tr("年景：天气、运色、收成、节令", "The year's outlook: weather, omens, harvest, dates")}</p>
      {row(tr("天气", "Weather"), <>
        {isEn
          ? `${ELEMENT_EN[r.yunQi.element]} energy is ${r.yunQi.excess ? "in excess" : "on the weak side"} this year, which lets ${ELEMENT_EN[r.yunQi.strong]} energy dominate. The first half of the year runs ${QI_PLAIN_EN[r.yunQi.siTian]}, the second half ${QI_PLAIN_EN[r.yunQi.zaiQuan]}.`
          : `今年${r.yunQi.element}运${r.yunQi.excess ? "太过" : "不及"}，${r.yunQi.strong}气偏旺；上半年${QI_PLAIN[r.yunQi.siTian]}，下半年${QI_PLAIN[r.yunQi.zaiQuan]}。`}
        <p className="text-[10px] opacity-50 mt-1">{tr("术语：", "Terms: ")}{r.yunQi.ji}・{r.yunQi.siTian}司天・{r.yunQi.zaiQuan}在泉</p>
      </>)}
      {row(tr("运色", "Omens"), <>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {parts.map(([k, c]) => (
            <span key={k} className="flex items-center gap-1">
              <span className={"w-3.5 h-3.5 rounded-sm inline-block " + (COLOUR_CLS[c] ?? "")} />
              {isEn ? <>{PART_EN[k]}: {COLOUR_WORD_EN[c] ?? c}<span className="text-xs opacity-60"> ({ELEMENT_EN[EL_OF_COLOUR[c]] ?? ""})</span></> : <>牛{k}{c}<span className="text-xs opacity-60">（{EL_OF_COLOUR[c]}）</span></>}
            </span>
          ))}
        </div>
        {isEn && <p className="mt-1">These are the colours of this year's traditional Spring Ox figure. Each part's colour comes from the year's elements, and folk custom reads them as hints about the farming year and the weather. The AI button below explains them.</p>}
        <p className={"mt-1" + (isEn ? " hidden" : "")}>
          春牛{nu.mouth.replace("牛", "")}、{nu.tail.replace("牛", "")}；芒神是{m.age.replace("像", "")}的样子，{m.clothes}，{m.place.replace("與牛並立於牛", "和牛并排站在")}。
        </p>
        <p className="text-[10px] opacity-50 mt-1">
          {tr("术语：", "Terms: ")}{parts.map(([k, c, w]) => `牛${k}${c}（${w}）`).join("・")}・{nu.size}・{nu.rope}・{nu.board}・芒神{m.size}、{m.hair}{m.anEr ? `、${m.anEr}` : ""}、{m.shoes}、{m.whip}
        </p>
      </>)}
      {row(tr("收成", "Harvest"), r.diMuJing ? (
        <>
          {isEn
            ? <p>The <i>Di Mu Jing</i>, an old verse almanac, gives a prediction for this year's harvest. The original Chinese is below; the AI button explains it in plain English.</p>
            : <p>《地母经》（古书对今年收成的说法）：「{r.diMuJing.bu.join("")}」</p>}
          <details className="mt-1">
            <summary className="cursor-pointer text-gold text-xs">{tr("看全文", "Show the original text")}</summary>
            <div className="mt-1 leading-relaxed">
              {r.diMuJing.poem.map((l) => <p key={l}>{l}</p>)}
              <p className="mt-1 text-xs opacity-80">卜曰：{r.diMuJing.bu.join("")}</p>
            </div>
          </details>
        </>
      ) : <span className="opacity-70">{tr("今年的《地母经》还没收录。", "This year's harvest verse hasn't been added yet.")}</span>)}
      {row(tr("节令", "Dates"), <>
        <div className="space-y-0.5">
          {r.dates.map((d) => (
            <p key={d.name}>
              {isEn ? <>
                <span className="tabular-nums">{new Date(d.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>　{DATE_PLAIN_EN[d.name] ?? d.name}
              </> : <>
              <span className="tabular-nums">{+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日</span>
              <span className="text-xs opacity-60">（农历{d.lunar}）</span>　{DATE_PLAIN[d.name] ?? d.name}
              </>}
            </p>
          ))}
        </div>
        <p className="text-[10px] opacity-50 mt-1">{tr("术语：", "Terms: ")}{r.dates.map((d) => `${d.name}${d.ganzhi}`).join("・")}・{r.almanac.join("・")}</p>
      </>)}
      <div className="mt-3">
        <AiReading year={r.year} part="folk" title={tr("AI：春牛、芒神、地母经、六畜耕种的白话意思", "AI explains the Spring Ox, the harvest verse and the other folk omens")} inline />
      </div>
    </div>
  );
}

function AiReading({ year, part, memberId, n, title, sub, inline }: { year: number; part: "world" | "folk" | "personal"; memberId?: number; n?: number; title: string; sub?: string; inline?: boolean }) {
  const [res, setRes] = useState<YearReading | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setRes(null);
    setErr(null);
  }, [year, part, memberId]);
  async function go() {
    setBusy(true);
    setErr(null);
    try {
      setRes(await getYearReading(year, part, memberId));
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr("暂时无法产生", "Not available right now. Please try again later."));
    } finally {
      setBusy(false);
    }
  }
  const body = (
    <>
      {!res && (
        <button type="button" onClick={go} disabled={busy} className="text-sm px-3 py-1.5 rounded-lg border border-gold/50 text-gold disabled:opacity-50">
          {busy ? tr("AI 正在写，约需 20–40 秒…", "The AI is writing, about 20–40 seconds…") : `✨ ${title}`}
        </button>
      )}
      {err && <p className="text-sm text-seal mt-2">{err}</p>}
      {res && <div className="text-sm leading-relaxed whitespace-pre-wrap">{res.text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "")}</div>}
      {res && res.citations.length > 0 && (
        <p className="text-[10px] opacity-50 mt-2">{tr("参考：", "Sources: ")}{res.citations.map((c) => `${c.course}${c.program ? "・" + c.program : ""}${c.locator ? "・" + c.locator : ""}`).join("；")}</p>
      )}
    </>
  );
  if (inline) return simplify(<div>{body}</div>);
  return simplify(
    <div className={CARD}>
      <StepHead n={n} title={title} sub={sub} />
      <p className="text-sm font-medium mb-1 c-only">{title}</p>
      {sub && <p className="text-xs opacity-60 mb-2 c-only">{sub}</p>}
      {body}
    </div>
  );
}

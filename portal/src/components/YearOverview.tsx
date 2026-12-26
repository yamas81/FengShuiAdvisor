import { useEffect, useState } from "react";
import { getYearOverview, type YearOverviewResponse } from "../lib/api";
import { currentLiuNianYear } from "../lib/liuNian";
import { simplify } from "../lib/simplify";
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
const DIR: Record<string, string> = { 坎: "北", 艮: "東北", 震: "東", 巽: "東南", 離: "南", 坤: "西南", 兌: "西", 乾: "西北" };
const BRANCH_PALACE: Record<string, string> = {
  子: "坎", 丑: "艮", 寅: "艮", 卯: "震", 辰: "巽", 巳: "巽", 午: "離", 未: "坤", 申: "坤", 酉: "兌", 戌: "乾", 亥: "乾",
};
const STAR_PLAIN: Record<number, string> = {
  1: "贵人、名声", 2: "病符，注意健康", 3: "是非口舌", 4: "文昌、读书", 5: "五黄，最凶，容易有意外", 6: "事业、权力", 7: "破财、防盗", 8: "财运", 9: "喜庆、当旺（九运最旺）",
};
const GOOD_STAR = new Set([1, 4, 6, 8, 9]);
// 司天 rules the first half of the year, 在泉 the second half.
const QI_PLAIN: Record<string, string> = {
  少陰君火: "偏热", 少陽相火: "偏热", 太陰濕土: "湿气重", 太陽寒水: "偏寒", 陽明燥金: "偏干燥", 厥陰風木: "多风",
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
      setError(e instanceof Error ? e.message : "查询失败");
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
        <h2 className="text-base font-semibold">流年总览</h2>
        <label className="text-xs opacity-70 flex items-center gap-2">
          年份
          <input className={inputCls} inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </label>
        <button type="button" onClick={() => load(year)} disabled={loading} className="text-sm px-3 py-1.5 rounded-lg bg-seal text-white disabled:opacity-50">
          {loading ? "查询中…" : "查询"}
        </button>
        <YearPicker value={data?.year ?? year} disabled={loading} onPick={(y) => { setYear(y); load(y); }} />
      </div>
      {error && <p className="text-sm text-seal">{error}</p>}
      {data && <Overview r={data} sel={sel} setSel={setSel} />}
    </div>
  );
}

function Overview({ r, sel, setSel }: { r: YearOverviewResponse; sel: string | null; setSel: (s: string | null) => void }) {
  const marks = marksOf(r);
  const fs = r.flyingStars;
  const badCount = (p: string) => (marks[p] ?? []).filter((x) => x.bad).length;
  const avoid = Object.keys(DIR).filter((p) => badCount(p) > 0).sort((a, b) => badCount(b) - badCount(a));
  const start = r.goodStars.filter((g) => g.palace !== "中宮" && badCount(g.palace) === 0);
  const starOf = (p: string) => (p === "中宮" ? fs.center : fs.palaces[p].number);

  const cell = (p: string) => {
    const n = starOf(p);
    const center = p === "中宮";
    const ms = marks[p] ?? [];
    return (
      <button key={p} type="button" onClick={() => setSel(sel === p ? null : p)} style={{ gridArea: center ? "center" : AREA[p] }}
        className={"rounded-lg p-2 text-center border min-h-[96px] flex flex-col items-center gap-0.5 " +
          (badCount(p) >= 2 ? "border-seal/50 bg-seal/10" : badCount(p) === 1 ? "border-seal/30 bg-seal/5" : center ? "border-gold/40 bg-gold/5" : "border-jade/40 bg-jade/5") +
          (sel === p ? " ring-2 ring-gold" : "")}>
        <span className="text-[11px] opacity-60">{center ? "中宫" : DIR[p]}</span>
        <span className={"text-lg font-bold leading-tight " + (GOOD_STAR.has(n) ? "text-jade dark:text-jadeDark" : "text-seal")}>{n}</span>
        <span className="flex flex-wrap justify-center gap-0.5">
          {ms.map((x) => (
            <span key={x.label} className={"text-[9px] leading-tight px-1 rounded " + (x.bad ? "bg-seal/15 text-seal" : "bg-jade/15 text-jade dark:text-jadeDark")}>
              {x.label.replace(/（.*）/, "").replace("三煞・", "")}
            </span>
          ))}
        </span>
      </button>
    );
  };

  const selPlain = sel && (
    <div className="mt-3 border border-black/10 dark:border-white/10 rounded-lg p-3 text-sm space-y-1">
      <p className="font-medium">
        {sel === "中宮" ? "中宫" : DIR[sel]}・{starOf(sel)}号星：{STAR_PLAIN[starOf(sel)]}
      </p>
      {(marks[sel] ?? []).length > 0 && (
        <p className="text-xs">
          今年这个方位有：{(marks[sel] ?? []).map((x) => x.label).join("、")}。
          {badCount(sel) >= 2 ? "凶的叠在一起，今年尽量不要在这里动土、敲打。" : badCount(sel) === 1 ? "装修时不要从这里开始敲。" : "是吉神，动工可以从这里开始。"}
        </p>
      )}
    </div>
  );

  return simplify(
    <>
      <ScoreTile lab="流年" num={r.yearGz} sub={`${r.year}・${r.animal}年`} eyebrow={`立春 ${r.liChun} 起`} verdict={`大利${r.daLi}・不利${r.buLi}方`}
        note={`今年五黄在${r.wuHuang.dir}，三煞在${r.sanSha.dir}方，太岁在${r.taiSui.dir}。`} />

      <div className={CARD + " c-only"}>
        <p className="text-lg font-semibold">
          {r.year} {r.yearGz}年（{r.animal}年）
        </p>
        <p className="text-sm mt-1">
          今年<span className="text-jade dark:text-jadeDark font-medium">大利{r.daLi}</span>，<span className="text-seal font-medium">不利{r.buLi}方</span>。
          五黄在{r.wuHuang.dir}，三煞在{r.sanSha.dir}方，太岁在{r.taiSui.dir}。
        </p>
        <p className="text-xs opacity-60 mt-1">流年从立春（{r.liChun}）开始算，立春前还是上一年。</p>
        <p className="text-sm mt-2">
          {r.taiSuiName && <>值年太岁：{r.taiSuiName}大将军。</>}
          岁德在{r.suiDe.deDir}、岁德合在{r.suiDe.heDir}：这两个方位今年有吉神，修造、动工比较顺。
        </p>
        <p className="text-[10px] opacity-50 mt-1">术语：岁德{r.suiDe.de}・岁德合{r.suiDe.he}・纳音{r.naYin}・立春八字 {r.liChunChart.year} {r.liChunChart.month} {r.liChunChart.day} {r.liChunChart.hour}</p>
      </div>

      <PersonCard year={r.year} />

      <div className={CARD}>
        <StepHead n={1} title="今年的九宫" sub="数字是流年飞星，标签是今年的太岁、三煞、五黄等。点格子看说明。" />
        <p className="text-sm font-medium mb-2 c-only">今年的九宫（点格子看说明）</p>
        <div className="grid gap-2 max-w-md mx-auto" style={GRID_AREAS}>
          {Object.keys(DIR).map(cell)}
          {cell("中宮")}
        </div>
        {selPlain}
        <p className="text-[10px] opacity-50 mt-2">
          术语：{fs.centerName}入中・太岁{r.taiSui.branch}・岁破{r.suiPo.branch}・三煞{r.sanSha.jie}{r.sanSha.zai}{r.sanSha.sui}（劫煞、灾煞、岁煞）・戊己都天
          {r.wuJiDuTian.wu}{r.wuJiDuTian.jia}{r.wuJiDuTian.ji}・力士{r.liShi.dir}・蚕室{r.canShi.dir}・博士{r.boShi.dir}・奏书{r.zouShu.dir}
        </p>
      </div>

      <div className={CARD}>
        <StepHead n={2} title="装修、动土" sub="只有敲打、动土才要看；用水催财不受影响。" />
        <p className="text-sm font-medium mb-2 c-only">装修、动土（只有敲打、动土才要看）</p>
        <div className="text-sm space-y-2">
          <p>
            <span className="text-seal font-medium">不要从这些方位开始敲：</span>
            {avoid.map((p) => `${DIR[p]}（${(marks[p] ?? []).filter((x) => x.bad).map((x) => x.label.replace(/（.*）/, "")).join("、")}）`).join("；")}。
          </p>
          {avoid.some((p) => badCount(p) >= 2) && (
            <p className="text-xs">
              凶的叠在一起最要小心：{avoid.filter((p) => badCount(p) >= 2).map((p) => DIR[p]).join("、")}。家里有老人家更要注意。
            </p>
          )}
          {start.length > 0 && (
            <p>
              <span className="text-jade dark:text-jadeDark font-medium">可以从这里开始：</span>
              {start.map((g) => `${g.dir}（${g.number}号星）`).join("、")}，再挑这个方位飞到好星的日子动工。
            </p>
          )}
          <p className="text-xs opacity-70">不是整个方位都不能动，而是不要从那里开始敲。房子还没住进去的话，主要影响的是施工的人。</p>
        </div>
      </div>

      <div className={CARD}>
        <StepHead n={3} title="今年重太岁" sub="生年的年柱和今年太岁伏吟、反吟的人。" />
        <p className="text-sm font-medium mb-2 c-only">今年重太岁</p>
        <p className="text-sm">
          {r.zhongTaiSui.map((z) => `${z.years.join("、")}年出生（${z.ganzhi}）`).join("；")}的人，今年重太岁，凡事多留意。
        </p>
        <p className="text-xs opacity-70 mt-1">日柱、月柱、时柱会不会犯太岁，要看自己的八字：到「八字全解」查。</p>
        <p className="text-[10px] opacity-50 mt-1">术语：立春八字年柱 {r.liChunChart.year} 的伏吟和反吟（{r.zhongTaiSui.map((z) => z.ganzhi).join("、")}）</p>
      </div>

      <div className={CARD}>
        <StepHead n={4} title="今年的天气与收成" sub="五运六气和《地母经》对这一年的说法。" />
        <p className="text-sm font-medium mb-2 c-only">今年的天气与收成</p>
        <p className="text-sm">
          今年{r.yunQi.element}运{r.yunQi.excess ? "太过" : "不及"}，{r.yunQi.strong}气偏旺；上半年{QI_PLAIN[r.yunQi.siTian]}，下半年{QI_PLAIN[r.yunQi.zaiQuan]}。
        </p>
        <p className="text-[10px] opacity-50 mt-1">
          术语：{r.yunQi.ji}・岁{r.yunQi.element}{r.yunQi.excess ? "太过" : "不及"}・{r.yunQi.siTian}司天・{r.yunQi.zaiQuan}在泉
        </p>
        {r.diMuJing && (
          <div className="mt-3">
            <p className="text-xs opacity-70 mb-1">《黄帝地母经》（古书对今年收成的说法）</p>
            <div className="text-sm leading-relaxed">
              {r.diMuJing.poem.map((l) => (
                <p key={l}>{l}</p>
              ))}
              <p className="mt-1 text-xs opacity-80">卜曰：{r.diMuJing.bu.join("")}</p>
            </div>
          </div>
        )}
      </div>

      <div className={CARD}>
        <StepHead n={5} title="今年的节令日子" />
        <p className="text-sm font-medium mb-2 c-only">今年的节令日子</p>
        <div className="text-sm space-y-1">
          {r.dates.map((d) => (
            <p key={d.name}>
              <span className="tabular-nums">{+d.date.slice(5, 7)}月{+d.date.slice(8, 10)}日</span>
              <span className="text-xs opacity-60">（农历{d.lunar}）</span>　{DATE_PLAIN[d.name] ?? d.name}
            </p>
          ))}
        </div>
        <p className="text-[10px] opacity-50 mt-2">
          术语：{r.dates.map((d) => `${d.name}${d.ganzhi}`).join("・")}・{r.almanac.join("・")}
        </p>
      </div>
      <ChunNiuCard r={r} />
      <AiReading year={r.year} part="world" n={7} title="白话解读：世界局势、经济、投资、个人发展"
        sub="AI 根据今年的五行、九运趋势和课程内容联想，只供参考。" />
      <AiReading year={r.year} part="folk" n={8} title="白话解读：春牛、芒神、地母经、六畜耕种"
        sub="AI 把传统通书的说法翻成白话，只供参考。" />
    </>
  );
}

const EL_OF_COLOUR: Record<string, string> = { 青: "木", 紅: "火", 黃: "土", 白: "金", 黑: "水" };
const COLOUR_CLS: Record<string, string> = { 青: "bg-emerald-600", 紅: "bg-red-600", 黃: "bg-yellow-500", 白: "bg-white border border-black/20", 黑: "bg-neutral-900 border border-white/20" };

/** 运色 (owner 2026-12-26): the 春牛 colours and 芒神 dress — rules in worker lib/yearOverview.ts chunNiu(). */
function ChunNiuCard({ r }: { r: YearOverviewResponse }) {
  const n = r.chunNiu.niu;
  const m = r.chunNiu.mangShen;
  const parts: [string, string, string][] = [
    ["牛头", n.head, `年干${r.yearGz[0]}`],
    ["牛身", n.body, `年支${r.yearGz[1]}`],
    ["牛肚", n.belly, `纳音${r.naYin}`],
    ["角、耳、尾", n.hornEarTail, `立春日干${r.chunNiu.liChunDay[0]}`],
    ["小腿", n.shin, `立春日支${r.chunNiu.liChunDay[1]}`],
    ["牛蹄", n.hoof, "立春日纳音"],
  ];
  return simplify(
    <div className={CARD}>
      <StepHead n={6} title="运色：春牛图与芒神" sub="春牛每个部位的颜色代表这一年的五行；芒神的打扮和站位，传统上用来看年景。" />
      <p className="text-sm font-medium mb-2 c-only">运色：春牛图与芒神</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
        {parts.map(([k, c, why]) => (
          <div key={k} className="flex items-center gap-2">
            <span className={"w-4 h-4 rounded-sm inline-block " + (COLOUR_CLS[c] ?? "")} />
            <span>{k}{c}色<span className="text-xs opacity-60">（{EL_OF_COLOUR[c]}）</span></span>
            <span className="sr-only">{why}</span>
          </div>
        ))}
      </div>
      <p className="text-sm mt-3">
        今年的春牛{n.mouth.replace("牛", "")}、{n.tail.replace("牛", "")}；芒神是{m.age.replace("像", "")}的样子，{m.clothes}，{m.place.replace("與牛並立於牛", "和牛并排站在")}。
      </p>
      <p className="text-[10px] opacity-50 mt-2">
        术语：{parts.map(([k, c, why]) => `${k}${c}（${why}）`).join("・")}・{n.size}・{n.rope}・{n.board}・芒神{m.size}、{m.hair}{m.anEr ? `、${m.anEr}` : ""}、{m.shoes}、{m.whip}
      </p>
    </div>
  );
}

/**
 * 「对我来说」: one family member's computed year facts (worker personYear), plus an optional AI explanation.
 * 「为谁看」 chips like 问答's 为谁问 (owner 2026-12-26): default = the member marked 「这是我」, else the first; 「只看一般」 hides it.
 */
function PersonCard({ year }: { year: number }) {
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
    if (personId) getYearPerson(year, personId).then(setMe).catch(() => setMe(null));
  }, [personId, year]);
  if (members === null) return null;
  if (members.length === 0)
    return simplify(<p className="text-xs opacity-60">想看自己的流年重点？先到「家庭成员」加入资料，并把自己标为「这是我」。</p>);
  const chips = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs opacity-60 mr-0.5">为谁看</span>
      {[...members.map((m) => ({ id: m.id as number | null, label: m.name, self: !!m.isSelf })), { id: null, label: "只看一般", self: false }].map((o) => (
        <button key={String(o.id)} type="button" onClick={() => setPersonId(o.id)}
          className={"text-sm rounded-full px-3 py-1 border " +
            (personId === o.id ? "border-gold bg-gold/10 font-semibold" : "border-black/10 dark:border-white/10 bg-white dark:bg-panel opacity-80 hover:opacity-100")}>
          {o.self && <span className="text-gold mr-1">我</span>}
          {o.label}
        </button>
      ))}
    </div>
  );
  if (!personId) return simplify(chips);
  if (!me) return simplify(<div className="space-y-2">{chips}<p className="text-xs opacity-50">载入中…</p></div>);
  const who = members.find((m) => m.id === personId)?.isSelf ? "我" : me.name;
  const goodNow = me.goodDirs.filter((d) => [1, 4, 6, 8, 9].includes(d.star));
  const fiveInGood = me.goodDirs.find((d) => d.star === 5 || d.star === 2);
  return simplify(
    <div className="space-y-2">
    {chips}
    <div className={CARD + " border-gold/40"}>
      <StepHead title={`对${who}来说（${me.name}）`} sub="用八字算出来的今年重点。" />
      <p className="text-sm font-medium mb-2 c-only">对{who}来说（{me.name}）</p>
      <div className="text-sm space-y-1.5">
        <p>
          {me.hits.length
            ? `今年你${me.hits.map((h) => `${h.level}（${h.area}方面）`).join("、")}，这些方面多留意、多沟通。`
            : "今年你没有犯太岁。"}
        </p>
        <p>
          今年的天干{me.stemUseful ? "是" : "不是"}你的用神，地支{me.branchUseful ? "是" : "不是"}你的用神
          {me.stemUseful && me.branchUseful ? "：整体是对你有帮助的一年。" : !me.stemUseful && !me.branchUseful ? "：今年要靠自己的用神来补，穿戴" + me.colours.join("、") + "色有帮助。" : "：有助力也有阻力，多用" + me.colours.join("、") + "色。"}
        </p>
        {goodNow.length > 0 && <p>你今年最好用的方位：{goodNow.map((d) => `${d.dir}（${d.label}，今年${d.star}号星）`).join("、")}，床头、书桌可以朝这里。</p>}
        {fiveInGood && <p className="text-seal">你的{fiveInGood.dir}（{fiveInGood.label}）今年飞到{fiveInGood.star}号星，这个方位今年少动土、少敲打。</p>}
      </div>
      <p className="text-[10px] opacity-50 mt-2">
        术语：流年{me.yearGz}・天干{me.yearGz[0]}是日主的{me.yearGod}（{me.stemEl}）・地支{me.branchEl}・用神{me.useful.join("、")}・{me.guaName}・
        {me.goodDirs.map((d) => `${d.label}${d.dir}${d.star}`).join(" ")}
      </p>
      <div className="mt-3">
        <AiReading year={year} part="personal" memberId={personId} title={`AI 白话解读（对${who}来说）`} inline />
      </div>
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
      setErr(e instanceof Error ? e.message : "暂时无法产生");
    } finally {
      setBusy(false);
    }
  }
  const body = (
    <>
      {!res && (
        <button type="button" onClick={go} disabled={busy} className="text-sm px-3 py-1.5 rounded-lg border border-gold/50 text-gold disabled:opacity-50">
          {busy ? "AI 正在写，约需 20–40 秒…" : `✨ ${title}`}
        </button>
      )}
      {err && <p className="text-sm text-seal mt-2">{err}</p>}
      {res && <div className="text-sm leading-relaxed whitespace-pre-wrap">{res.text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "")}</div>}
      {res && res.citations.length > 0 && (
        <p className="text-[10px] opacity-50 mt-2">参考：{res.citations.map((c) => `${c.course}${c.program ? "・" + c.program : ""}${c.locator ? "・" + c.locator : ""}`).join("；")}</p>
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

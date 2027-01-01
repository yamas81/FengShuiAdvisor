// 奇門時盤 view (2027-01-01). Layout after the teacher's chart: south at the top, 四柱 with the 遁干 of any 甲
// pillar, and a side panel with 局數 / 值符 / 值使 / 符首 / 格局. Data: worker lib/qimenChart.ts.
import type { QimenChart, QimenPalace } from "../lib/api";
import { tr } from "../lib/i18n";
import { simplify } from "../lib/simplify";

const EL_OF: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
  坎: "水", 坤: "土", 震: "木", 巽: "木", 中: "土", 乾: "金", 兌: "金", 艮: "土", 離: "火",
  天蓬: "水", 天任: "土", 天沖: "木", 天輔: "木", 天英: "火", 天芮: "土", 天柱: "金", 天心: "金", 天禽: "土",
  休: "水", 生: "土", 傷: "木", 杜: "木", 景: "火", 死: "土", 驚: "金", 開: "金",
};
const EL_CLASS: Record<string, string> = {
  木: "text-[#2e7d32] dark:text-[#81c784]",
  火: "text-[#c62828] dark:text-[#ef9a9a]",
  土: "text-[#8d6e3f] dark:text-[#d7b77f]",
  金: "text-[#b8860b] dark:text-[#f0c75e]",
  水: "text-[#1565c0] dark:text-[#90caf9]",
};
const el = (s: string) => EL_CLASS[EL_OF[s]] ?? "";
const GRID = [[4, 9, 2], [3, 5, 7], [8, 1, 6]];

function Palace({ p, chart }: { p: QimenPalace; chart: QimenChart }) {
  if (p.n === 5) {
    return (
      <div className="relative border border-black/10 dark:border-white/10 p-2 flex flex-col items-center justify-center min-h-[118px]">
        <span className={"absolute left-2 top-1.5 text-xs " + el("中")}>{tr("中宮", "Centre")}</span>
        <span className={"text-base " + el(p.earth)}>{p.earth}</span>
        <span className="text-[10px] opacity-50 mt-1">{tr("天禽隨天芮", "Qin star travels with Rui")}</span>
      </div>
    );
  }
  const isFu = p.n === chart.zhiFuPalace, isShi = p.n === chart.zhiShiPalace;
  return (
    <div className="relative border border-black/10 dark:border-white/10 p-2 min-h-[118px]">
      <div className="flex justify-between items-start text-xs">
        <span className={el(p.name)}>{p.name}<span className="opacity-50 ml-0.5">{p.dir}</span></span>
        <span className="flex gap-1">
          {p.marks.map((m) => (
            <span key={m} className={"text-[10px] px-1 rounded border " + (m === "馬" ? "border-jade/50 text-jade dark:text-jadeDark" : "border-seal/40 text-seal")}>{m === "空亡" ? "空" : m === "擊刑" ? "刑" : m === "入墓" ? "墓" : m}</span>
          ))}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 mt-1">
        <span className={"text-sm text-left " + el(p.star)}>{p.star.replace("天", "")}<span className="text-[10px] opacity-60">{isFu ? tr(" 符", " ★") : ""}</span></span>
        <span className="flex flex-col items-center leading-tight">
          <span className={"text-base " + el(p.heaven)}>{p.heaven}{p.heaven2 && <span className={"text-xs ml-0.5 " + el(p.heaven2)}>{p.heaven2}</span>}</span>
          <span className={"text-2xl font-semibold border border-current/30 rounded px-2 my-0.5 " + el(p.door) + (isShi ? " ring-2 ring-gold/60" : "")}>{p.door}</span>
          <span className={"text-base " + el(p.earth)}>{p.earth}</span>
        </span>
        <span className="text-sm text-right">{p.god}</span>
      </div>
    </div>
  );
}

export default function QimenChartView({ chart, datetime }: { chart: QimenChart; datetime: string }) {
  const P = chart.pillars;
  const cols: [string, string, string | undefined][] = [
    [tr("時", "Hour"), P.hour, chart.dunGan.hour], [tr("日", "Day"), P.day, chart.dunGan.day],
    [tr("月", "Month"), P.month, chart.dunGan.month], [tr("年", "Year"), P.year, chart.dunGan.year],
  ];
  const geju = [
    chart.fuYin.star && tr("九星伏吟", "stars in their home palaces"),
    chart.fuYin.door && tr("八門伏吟", "doors in their home palaces"),
    chart.fuYin.stem && tr("天干伏吟", "heaven stems on their home stems"),
    chart.fanYin.star && tr("九星反吟", "stars opposite their homes"),
    chart.fanYin.door && tr("八門反吟", "doors opposite their homes"),
  ].filter(Boolean) as string[];
  const fu = chart.palaces[chart.zhiFuPalace - 1], shi = chart.palaces[chart.zhiShiPalace - 1];
  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-lg p-4 mb-5">
      <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-4 mb-4">
        <div className="grid grid-cols-4 gap-3 text-center">
          {cols.map(([lab, gz, dun]) => (
            <div key={lab}>
              <p className="text-[11px] opacity-60">{lab}</p>
              <p className={"text-2xl font-semibold " + el(gz[0])}>{gz[0]}{dun && <sup className={"text-xs ml-0.5 " + el(dun)}>({dun})</sup>}</p>
              <p className={"text-2xl font-semibold " + el(gz[1])}>{gz[1]}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs self-center">
          <span className="opacity-60">{tr("時間", "Time")}</span><span>{datetime.replace("T", " ")}</span>
          <span className="opacity-60">{tr("局數", "Chart")}</span>
          <span>{chart.ju.yinYang}{["", "一", "二", "三", "四", "五", "六", "七", "八", "九"][chart.ju.ju]}{tr("局", "")}
            <span className="opacity-60 ml-1">（{chart.ju.jieqi}{chart.ju.yuan}{chart.ju.runJie ? tr("・閏", " · leap") : ""}，{tr("符頭", "cycle start")} {chart.ju.futou}）</span></span>
          <span className="opacity-60">{tr("值符", "Lead star")}</span><span>{chart.zhiFuStar}（{fu.dir}）</span>
          <span className="opacity-60">{tr("值使", "Lead door")}</span><span>{chart.zhiShiDoor}{tr("門", " door")}（{shi.dir}）</span>
          <span className="opacity-60">{tr("符首", "Cycle head")}</span><span>{chart.xunShou}（{chart.fuShouGan}）</span>
          <span className="opacity-60">{tr("空亡", "Void")}</span><span>{chart.kongWang}　<span className="opacity-60">{tr("驛馬", "Travel star")}</span> {chart.maXing}（{chart.palaces[chart.maPalace - 1].dir}）</span>
          {geju.length > 0 && (<><span className="opacity-60">{tr("格局", "Pattern")}</span><span>{geju.join("、")}</span></>)}
        </div>
      </div>
      <div className="grid grid-cols-3 border border-black/15 dark:border-white/15">
        {GRID.flat().map((n) => <Palace key={n} p={chart.palaces[n - 1]} chart={chart} />)}
      </div>
      <p className="text-[11px] opacity-60 mt-2">
        {tr("每宮：左＝九星（符＝值符），中＝天盤干／八門／地盤干，右＝八神；金框＝值使門。南在上。",
          "Each palace: left = star (★ = lead star), middle = heaven stem / door / earth stem, right = spirit; gold ring = lead door. South is at the top.")}
      </p>
      <p className="text-[11px] opacity-50 mt-1">
        {tr("術語：轉盤時盤，置閏法定局；高級奇門策略 講義 pp.346-372。", "Terms: 轉盤時盤，置閏法定局；高級奇門策略 講義 pp.346-372。")}
      </p>
    </div>
  );
}

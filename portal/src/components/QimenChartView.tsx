// 奇門盤 view (2027-01-01, layout preview Docs/previews/qimen_layout_2027-01-01.html, owner OK). South at the top.
// Every symbol is tappable (owner: 「clickable explanation to each of the symbol」); the 解盤 roles are framed and the
// 五行 relations between them are drawn as arrows (owner: 「把问测者和问测事件框起来…标出五行合生克泄的关系」, always 合, never 和).
// Data: worker lib/qimenChart.ts (chart), lib/qimenReading.ts (roles, links), lib/qimenSymbols.ts (explanations).
import { useLayoutEffect, useRef, useState } from "react";
import type { QimenChart, QimenLink, QimenPalace, QimenRole, QimenSymbol } from "../lib/api";
import { pick, tr } from "../lib/i18n";
import { simplify } from "../lib/simplify";

const EL_OF: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
  坎: "水", 坤: "土", 震: "木", 巽: "木", 中: "土", 乾: "金", 兌: "金", 艮: "土", 離: "火",
  天蓬: "水", 天任: "土", 天沖: "木", 天輔: "木", 天英: "火", 天芮: "土", 天禽: "土", 天柱: "金", 天心: "金",
  休: "水", 生: "土", 傷: "木", 杜: "木", 景: "火", 死: "土", 驚: "金", 開: "金",
};
export const EL_CLASS: Record<string, string> = {
  木: "text-[#2e7d32] dark:text-[#81c784]",
  火: "text-[#c62828] dark:text-[#ef9a9a]",
  土: "text-[#8d6e3f] dark:text-[#d7b77f]",
  金: "text-[#a87a05] dark:text-[#f0c75e]",
  水: "text-[#1565c0] dark:text-[#90caf9]",
};
export const el = (s: string) => EL_CLASS[EL_OF[s]] ?? "";
const GRID = [[4, 9, 2], [3, 5, 7], [8, 1, 6]];
/** 宮數 as the teacher's software prints it: the 局數 enters the centre and flies forward (both 陽遁 and 陰遁; matched his
 *  陽二局 and 陰七局 charts). Owner 2027-01-01: the teacher uses it to picture a number for the question, e.g. a house sale
 *  whose palace shows 2 → a price starting with 2 (owner's recollection of the lecture; no handout page yet). */
const FLY_PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];
export const palaceNumber = (ju: number, n: number) => ((ju - 1 + FLY_PATH.indexOf(n)) % 9) + 1;
const POS: Record<number, [number, number]> = {}; // palace → [col,row]
GRID.forEach((r, y) => r.forEach((n, x) => (POS[n] = [x, y])));

/** Frame style per role: 问测者 purple, 事件 gold, 年命 teal dashed, the topic's other 用神 grey dashed. */
export const ROLE_STYLE: Record<string, { ring: string; chip: string }> = {
  ask: { ring: "ring-[3px] ring-[#7b3a6c] dark:ring-[#d99ac8]", chip: "bg-[#7b3a6c] text-white dark:bg-[#d99ac8] dark:text-ink" },
  thing: { ring: "ring-[3px] ring-[#c9922e] dark:ring-[#f0c75e]", chip: "bg-[#c9922e] text-white dark:bg-[#f0c75e] dark:text-ink" },
  person: { ring: "outline outline-2 outline-dashed outline-[#00897b] dark:outline-[#4db6ac]", chip: "bg-[#00897b] text-white dark:bg-[#4db6ac] dark:text-ink" },
};
const OTHER_STYLE = { ring: "outline outline-2 outline-dashed outline-black/35 dark:outline-white/40", chip: "bg-black/60 text-white dark:bg-white/70 dark:text-ink" };
export const roleStyle = (k: string) => ROLE_STYLE[k] ?? (k === "student" ? ROLE_STYLE.person : OTHER_STYLE);
export const roleShort = (r: QimenRole) => pick(r.zh, r.en).replace(/[（(].*$/, "");

/** Symbol key for a chart 格局 name (日/月/年干入墓 share the 時干入墓 note). */
export const symKey = (g: string) => (/^.干入墓$/.test(g) ? "時干入墓" : g);

export type Tap = { kind: "symbol"; key: string; palace?: number } | { kind: "palace"; n: number };

const REL_COLOR: Record<string, string> = { 生: "#2e7d32", 泄: "#e07b00", 克: "#c62828", 比合: "#1e63c4" };

function Sym({ k, className, onTap, children }: { k: string; className?: string; onTap: (k: string) => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onTap(k); }}
      className={"hover:bg-black/5 dark:hover:bg-white/10 rounded transition-colors " + (className ?? "")}>{children}</button>
  );
}

function Palace({ p, chart, roles, onTap, active }: {
  p: QimenPalace; chart: QimenChart; roles: QimenRole[]; onTap: (t: Tap) => void; active: boolean;
}) {
  const main = roles[0];
  const frame = main ? roleStyle(main.key).ring : "";
  const base = "relative bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-xl p-1.5 sm:p-2 min-h-[132px] sm:min-h-[150px] cursor-pointer text-left "
    + frame + (active ? " !bg-[#fff6e0] dark:!bg-[#33283a]" : "");
  const tapSym = (k: string) => onTap({ kind: "symbol", key: k, palace: p.n });
  const roleChips = roles.length > 0 && (
    <div className="absolute left-1 -bottom-2.5 flex flex-wrap gap-0.5 z-10">
      {roles.map((r) => <span key={r.key} className={"text-[10px] leading-4 px-1.5 rounded-full whitespace-nowrap " + roleStyle(r.key).chip}>{roleShort(r)}</span>)}
    </div>
  );
  if (p.n === 5) {
    return simplify(
      <div className={base} onClick={() => onTap({ kind: "palace", n: 5 })}>
        <span className={"text-xs font-semibold " + el("中")}>{tr("中宫", "Centre")}</span>
        <span className="text-[10px] opacity-50 ml-1">{tr("寄坤", "lodges in Kun")}</span>
        <div className="flex flex-col items-center mt-5">
          <Sym k={p.earth} onTap={tapSym} className={"text-2xl font-bold px-1 " + el(p.earth)}>{p.earth}</Sym>
          <span className="text-[10px] opacity-50 mt-1">{tr("天禽随天芮", "Qin star travels with Rui")}</span>
        </div>
        <Sym k="宮數" onTap={tapSym} className="absolute right-1.5 bottom-0.5 text-[11px] opacity-60 px-0.5">{palaceNumber(chart.ju.ju, 5)}</Sym>
        {roleChips}
      </div>
    );
  }
  const isFu = p.n === chart.zhiFuPalace, isShi = p.n === chart.zhiShiPalace;
  const MARK: Record<string, [string, string]> = {
    空亡: [tr("空", "Void"), "text-[#1565c0] dark:text-[#90caf9]"], 馬: [tr("马", "Move"), "text-[#2e7d32] dark:text-[#81c784]"],
    擊刑: [tr("刑", "Clash"), "text-seal"], 入墓: [tr("墓", "Tomb"), "text-[#6d4c41] dark:text-[#d7b77f]"], 門迫: [tr("迫", "Press"), "text-seal"],
  };
  return simplify(
    <div className={base} onClick={() => onTap({ kind: "palace", n: p.n })}>
      <div className="flex justify-between items-start gap-1 text-xs">
        <span className={"font-semibold whitespace-nowrap " + el(p.name)}>{p.name}<span className="opacity-60 font-normal ml-0.5">{p.dir}</span>
          {chart.ming?.ages[p.n] && <Sym k="年齡段" onTap={tapSym} className="ml-1 text-[10px] font-normal text-[#7b3a6c] dark:text-[#d99ac8]">{tr(`${chart.ming.ages[p.n]}岁`, `age ${chart.ming.ages[p.n].replace("~", "-")}`)}</Sym>}</span>
        <span className="flex flex-wrap justify-end gap-0.5">
          {chart.ming?.palace === p.n && <Sym k="命宮" onTap={tapSym} className="text-[10px] leading-4 px-1.5 rounded-full bg-[#7b3a6c] text-white dark:bg-[#d99ac8] dark:text-ink font-bold">{tr("命", "You")}</Sym>}
          {p.marks.map((m) => (
            <Sym key={m} k={m} onTap={tapSym} className={"text-[10px] leading-4 px-1 rounded-full border border-current " + (MARK[m]?.[1] ?? "")}>{MARK[m]?.[0] ?? m}</Sym>
          ))}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center mt-1">
        <Sym k={p.star} onTap={tapSym} className={"justify-self-start [writing-mode:vertical-rl] text-sm font-semibold py-0.5 " + el(p.star)}>
          {p.star}{isFu && <span className="text-[10px] opacity-70">{tr("·符", "★")}</span>}
        </Sym>
        <span className="flex flex-col items-center gap-0.5">
          <span className="flex items-baseline">
            <Sym k={p.heaven} onTap={tapSym} className={"text-lg sm:text-xl font-bold leading-none px-0.5 " + el(p.heaven)}>{p.heaven}</Sym>
            {p.heaven2 && <Sym k={p.heaven2} onTap={tapSym} className={"text-xs font-medium px-0.5 " + el(p.heaven2)}>{p.heaven2}</Sym>}
          </span>
          <Sym k={p.door} onTap={tapSym} className={"text-2xl sm:text-[28px] font-extrabold leading-tight border-2 border-current rounded-lg px-1.5 " + el(p.door) + (isShi ? " shadow-[0_0_0_3px_rgba(201,146,46,.45)]" : "")}>{p.door}</Sym>
          <Sym k={p.earth} onTap={tapSym} className={"text-lg sm:text-xl font-bold leading-none px-0.5 " + el(p.earth)}>{p.earth}</Sym>
        </span>
        <Sym k={p.god} onTap={tapSym} className="justify-self-end [writing-mode:vertical-rl] text-sm font-bold py-0.5">{p.god}</Sym>
      </div>
      {p.geju.length > 0 && (
        <div className="flex flex-wrap gap-0.5 mt-1">
          {p.geju.filter((g) => g !== "門迫").map((g) => {
            const bad = /格|逃走|猖狂|投江|夭矯|入熒|太白|入墓|受制|天網|宮迫/.test(g);
            return <Sym key={g} k={g} onTap={tapSym} className={"text-[10px] leading-4 px-1 rounded " + (bad ? "bg-seal/10 text-seal" : "bg-[#2e7d32]/10 text-[#2e7d32] dark:text-[#81c784]")}>{g}</Sym>;
          })}
        </div>
      )}
      <Sym k="宮數" onTap={tapSym} className="absolute right-1.5 bottom-0.5 text-[11px] opacity-60 px-0.5">{palaceNumber(chart.ju.ju, p.n)}</Sym>
      {(isFu || isShi) && <span className="absolute right-5 bottom-1 text-[10px] text-[#c9922e]">{[isFu && tr("值符", "Chief"), isShi && tr("值使", "Envoy")].filter(Boolean).join("·")}</span>}
      {roleChips}
    </div>
  );
}

/** Arrows between role palaces, measured from the rendered cells. */
function Links({ links, roles, box }: { links: QimenLink[]; roles: QimenRole[]; box: { w: number; h: number; cells: Record<number, DOMRect>; origin: DOMRect } | null }) {
  if (!box) return null;
  const at = (k: string) => roles.find((r) => r.key === k)?.palace;
  const centre = (n: number) => {
    const r = box.cells[n]; if (!r) return null;
    return [r.left - box.origin.left + r.width / 2, r.top - box.origin.top + r.height / 2] as const;
  };
  const drawn: React.ReactNode[] = [];
  const seen = new Set<string>();
  links.forEach((l, i) => {
    let a = at(l.from), b = at(l.to);
    if (a === undefined || b === undefined || a === b) return;
    let rel: string = l.rel;
    if (rel === "生") { [a, b] = [b, a]; } // the other generates me: arrow other → me
    if (rel === "被克") { [a, b] = [b, a]; rel = "克"; }
    const pairKey = [a, b].sort().join("-") + rel;
    if (seen.has(pairKey)) return; seen.add(pairKey);
    const A = centre(a), B = centre(b); if (!A || !B) return;
    const [x1, y1] = A, [x2, y2] = B;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    // opposite palaces: curve well round the centre palace instead of crossing it
    const across = POS[a][0] + POS[b][0] === 2 && POS[a][1] + POS[b][1] === 2;
    const nx = -dy / len, ny = dx / len, bend = across ? len * 0.42 : 22 + (i % 3) * 10;
    const cx = (x1 + x2) / 2 + nx * bend, cy = (y1 + y2) / 2 + ny * bend;
    // stop short of the centres so the arrow doesn't hide the door
    const sh = 30, t = (x: number, y: number, tx: number, ty: number) => { const d = Math.hypot(tx - x, ty - y) || 1; return [x + (tx - x) * sh / d, y + (ty - y) * sh / d]; };
    const [sx, sy] = t(x1, y1, cx, cy), [ex, ey] = t(x2, y2, cx, cy);
    const color = REL_COLOR[rel] ?? "#888";
    const path = `M${sx},${sy} Q${cx},${cy} ${ex},${ey}`;
    const lx = (sx + 2 * cx + ex) / 4, ly = (sy + 2 * cy + ey) / 4;
    const label = rel === "比合" ? tr("合", "same") : rel === "生" || rel === "泄" ? tr("生", "feeds") : tr("克", "checks");
    const pw = Math.max(26, label.length * (/[a-z]/.test(label) ? 6.6 : 12) + 12);
    drawn.push(
      <g key={i}>
        {rel === "比合" ? (
          <>
            <path d={path} stroke={color} strokeWidth={6} fill="none" opacity={0.85} strokeLinecap="round" />
            <path d={path} stroke="white" strokeWidth={2} fill="none" strokeLinecap="round" />
          </>
        ) : (
          <path d={path} stroke={color} strokeWidth={3} fill="none" opacity={0.9} strokeLinecap="round" markerEnd={`url(#qm-arrow-${rel})`} />
        )}
        <rect x={lx - pw / 2} y={ly - 9} width={pw} height={18} rx={9} fill={color} />
        <text x={lx} y={ly + 4} fontSize={11} textAnchor="middle" fill="white" fontWeight={700}>{label}</text>
      </g>,
    );
  });
  return simplify(
    <svg className="absolute inset-0 pointer-events-none z-20" width={box.w} height={box.h}>
      <defs>
        {Object.entries(REL_COLOR).map(([k, c]) => (
          <marker key={k} id={`qm-arrow-${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={c} />
          </marker>
        ))}
      </defs>
      {drawn}
    </svg>
  );
}

const NO_ROLES: QimenRole[] = [];
const NO_LINKS: QimenLink[] = [];

export default function QimenChartView({ chart, datetime, symbols, roles = NO_ROLES, links = NO_LINKS, tap, onTap }: {
  chart: QimenChart; datetime: string; symbols: Record<string, QimenSymbol>;
  roles?: QimenRole[]; links?: QimenLink[]; tap: Tap | null; onTap: (t: Tap | null) => void;
}) {
  const P = chart.pillars;
  const modeIdx = { hour: 0, day: 1, month: 2, year: 3 }[chart.mode ?? "hour"];
  const cols: [string, string, string | undefined][] = [
    [tr("时", "Hour"), P.hour, chart.dunGan.hour], [tr("日", "Day"), P.day, chart.dunGan.day],
    [tr("月", "Month"), P.month, chart.dunGan.month], [tr("年", "Year"), P.year, chart.dunGan.year],
  ];
  const fu = chart.palaces[chart.zhiFuPalace - 1], shi = chart.palaces[chart.zhiShiPalace - 1];
  const gridRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number; cells: Record<number, DOMRect>; origin: DOMRect } | null>(null);
  useLayoutEffect(() => {
    const g = gridRef.current; if (!g) return;
    const measure = () => {
      const origin = g.getBoundingClientRect();
      const cells: Record<number, DOMRect> = {};
      g.querySelectorAll<HTMLElement>("[data-palace]").forEach((e) => (cells[Number(e.dataset.palace)] = e.getBoundingClientRect()));
      setBox({ w: origin.width, h: origin.height, cells, origin });
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(g);
    return () => ro.disconnect();
  }, [chart, roles]);

  const rolesAt = (n: number) => roles.filter((r) => r.palace === n);
  const sameHouse = [...new Set(roles.map((r) => r.palace))].filter((n) => rolesAt(n).length > 1);
  const chip = (label: string, value: React.ReactNode, k?: string) => (
    <button type="button" key={label} onClick={() => k && onTap({ kind: "symbol", key: k })}
      className={"text-xs px-2.5 py-1 rounded-full bg-paper dark:bg-ink border border-black/10 dark:border-white/10 " + (k ? "hover:border-seal/50" : "cursor-default")}>
      <span className="opacity-60">{label}</span> <b className="font-semibold text-[#7b3a6c] dark:text-[#e7a6d6]">{value}</b>
    </button>
  );

  return simplify(
    <div className="bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap gap-3 items-center mb-3">
        <div className="flex gap-1.5">
          {cols.map(([lab, gz, dun], i) => (
            <div key={lab} className={"text-center rounded-xl px-2 py-1 min-w-[46px] " + (i === modeIdx ? "bg-[#7b3a6c]/10 dark:bg-[#d99ac8]/15 ring-1 ring-[#7b3a6c]/40" : "bg-paper dark:bg-ink")}>
              <p className="text-[10px] opacity-60">{lab}</p>
              <p className={"text-2xl font-bold leading-tight " + el(gz[0])}>{gz[0]}{dun && <sup className={"text-[10px] ml-0.5 " + el(dun)}>{dun}</sup>}</p>
              <p className={"text-2xl font-bold leading-tight " + el(gz[1])}>{gz[1]}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 flex-1 min-w-[220px]">
          {chip(tr("局", "Chart"), <>{chart.ju.yinYang}{["", "一", "二", "三", "四", "五", "六", "七", "八", "九"][chart.ju.ju]}{tr("局", "")} <span className="font-normal opacity-70">{chart.ju.jieqi}{chart.ju.yuan}{chart.ju.runJie ? tr("·闰", " · leap") : ""}</span></>)}
          {chip(tr("值符", "Chief star"), <>{chart.zhiFuStar} · {fu.dir}</>, chart.zhiFuStar)}
          {chip(tr("值使", "Envoy door"), <>{chart.zhiShiDoor}{tr("门", " door")} · {shi.dir}</>, chart.zhiShiDoor)}
          {chip(tr("符首", "Cycle head"), <>{chart.xunShou}{chart.fuShouGan}</>)}
          {chip(tr("空亡", "Void"), chart.kongWang, "空亡")}
          {chip(tr("驿马", "Travel star"), <>{chart.maXing} · {chart.palaces[chart.maPalace - 1].dir}</>, "馬")}
        </div>
      </div>
      {chart.geju.length > 0 && (
        <div className="flex flex-wrap gap-1.5 items-center mb-3">
          <span className="text-xs opacity-60">{tr("格局", "Patterns")}</span>
          {chart.geju.map((g) => {
            const s = symbols[symKey(g)];
            const cls = s?.tone === "吉" ? "bg-[#2e7d32]/10 text-[#2e7d32] dark:text-[#81c784] border-[#2e7d32]/30" : s?.tone === "凶" ? "bg-seal/10 text-seal border-seal/30" : "bg-black/5 dark:bg-white/10 border-black/10 dark:border-white/15";
            return <button key={g} type="button" onClick={() => onTap({ kind: "symbol", key: symKey(g) })} className={"text-xs px-2.5 py-1 rounded-full border font-medium " + cls}>{g}</button>;
          })}
        </div>
      )}

      <div className="relative rounded-2xl px-4 pt-5 pb-7 sm:px-7 sm:pt-7 sm:pb-9 bg-paper dark:bg-ink bg-[radial-gradient(circle_at_50%_50%,rgba(201,130,46,.12),transparent_65%)]">
        <span className="absolute top-1 inset-x-0 text-center text-[11px] opacity-50">{tr("南 · 巳 午 未", "South")}</span>
        <span className="absolute bottom-0.5 inset-x-0 text-center text-[11px] opacity-50">{tr("北 · 亥 子 丑", "North")}</span>
        <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[11px] opacity-50 [writing-mode:vertical-rl]">{tr("东 · 卯", "East")}</span>
        <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[11px] opacity-50 [writing-mode:vertical-rl]">{tr("西 · 酉", "West")}</span>
        <div ref={gridRef} className="relative grid grid-cols-[repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-3">
          {GRID.flat().map((n) => (
            <div key={n} data-palace={n}>
              <Palace p={chart.palaces[n - 1]} chart={chart} roles={rolesAt(n)} onTap={onTap}
                active={!!tap && ((tap.kind === "palace" && tap.n === n) || (tap.kind === "symbol" && tap.palace === n))} />
            </div>
          ))}
          <Links links={links} roles={roles} box={box} />
        </div>
      </div>

      {roles.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-[11px] items-center">
          {[["生", tr("生（帮助）", "feeds")], ["克", tr("克（压制）", "checks")], ["比合", tr("比合（同五行）", "same element")], ["泄", tr("泄（付出）", "gives out")]].map(([k, lab]) => (
            <span key={k} className="flex items-center gap-1"><span className="inline-block w-5 h-[3px] rounded" style={{ background: REL_COLOR[k] }} />{lab}</span>
          ))}
          {sameHouse.length > 0 && <span className="opacity-70">{tr("同一宫的角色：关系最直接（同宫）", "Roles in the same palace are linked most directly")}</span>}
        </div>
      )}
      <p className="text-[11px] opacity-60 mt-2">
        {tr("每宫：左＝九星，中＝天盘干 / 八门 / 地盘干，右＝八神；颜色＝五行。点任何一个字看白话解释。",
          "Each palace: left = star, middle = upper stem / door / lower stem, right = spirit; colour = element. Tap any symbol for a plain explanation.")}
      </p>
      <p className="text-[11px] opacity-50 mt-0.5">
        {tr(`術語：转盘${["时", "日", "月", "年"][modeIdx]}盘，置闰法定局；${datetime.replace("T", " ")}；高级奇门策略 讲义 pp.346-372；${chart.ming ? "命盘：空亡、驿马以日柱（p.358），命＝日干所在宫，年龄段从年支宫顺行（依老师命盘软件，16 份核对）" : "驿马以时支（预测班 p.207）"}。`,
          `Terms: 转盘${["时", "日", "月", "年"][modeIdx]}盘，置闰法定局；${datetime.replace("T", " ")}；高级奇门策略 讲义 pp.346-372。`)}
      </p>
    </div>,
  );
}

// 风水第1期 「我的房子」 (owner 2027-01-01; layout preview Docs/previews/fengshui_house_layout_2027-01-01.html, owner OK).
// Upload a floor plan (R2, private), set the facing degrees + 入伙 year + residents, line the nine palaces up with the plan,
// and read every palace in plain words. All numbers come from the worker (lib/xuankongChart.ts, lib/houseReading.ts).
// The nine-palace grid follows the house (九宮格 on the house outline): the facing palace sits on the door side.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  createHouse, type HouseEnv, createHouseLevel, houseChat, deleteHouse, deleteHouseLevel, getHouseChart, housePlanUrl, listHouses, listMembers, updateHouse, updateHouseLevel, uploadHousePlan,
  type FamilyMember, type House, type HouseLevel as HouseLevelT, type HouseOpening, type HouseOverlay, type HouseRoom, type HouseSeat, type RoomType, type SeatType, type HousePalace, type HouseReading, type HouseRemedy, type HouseResident, type LayoutPick,
} from "../lib/api";
import MonthlyLayoutCard from "./MonthlyLayoutCard";
import HouseExterior from "./HouseExterior";
import { simplify } from "../lib/simplify";
import { ChatText, nextSuggestions } from "../lib/chatText";
import { WHY_NOTE, WHY_TERMS, whyPalace } from "../lib/starWhy";
import { tr } from "../lib/i18n";
import { currentLiuNianYear } from "../lib/liuNian";
import YearPicker from "./YearPicker";
import YearLayoutMap, { noWater, planItems, PlacementList, YEAR_MAP_TERMS } from "./YearLayoutMap";

const MT = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];
const TRI_OF: Record<string, number> = { 壬: 1, 子: 1, 癸: 1, 丑: 8, 艮: 8, 寅: 8, 甲: 3, 卯: 3, 乙: 3, 辰: 4, 巽: 4, 巳: 4, 丙: 9, 午: 9, 丁: 9, 未: 2, 坤: 2, 申: 2, 庚: 7, 酉: 7, 辛: 7, 戌: 6, 乾: 6, 亥: 6 };
const mountainOf = (d: number) => MT[Math.floor((((d % 360) + 360 + 7.5) % 360) / 15)];
/** compass order (clockwise from north) and the screen cells clockwise from top-left */
const COMPASS = [1, 8, 3, 4, 9, 2, 7, 6];
const CELLS: [number, number][] = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
const SIDE_CELL = [5, 7, 1, 3]; // facing side: bottom, left, top, right
const SIDE_LABEL: [string, string][] = [["下", "bottom"], ["左", "left"], ["上", "top"], ["右", "right"]];
export const DEFAULT_OVERLAY: HouseOverlay = { x: 10, y: 10, w: 80, h: 80, side: 0 };
const STAR_EL: Record<number, string> = { 1: "water", 2: "earth", 3: "wood", 4: "wood", 5: "earth", 6: "metal", 7: "metal", 8: "earth", 9: "fire" };
const EL_CLS: Record<string, string> = {
  wood: "text-[#2e7d32] dark:text-[#81c784]", fire: "text-[#c62828] dark:text-[#ef9a9a]", earth: "text-[#8d6e3f] dark:text-[#d7b77f]",
  metal: "text-[#a87a05] dark:text-[#f0c75e]", water: "text-[#1565c0] dark:text-[#90caf9]",
};
const STRONG = (s: string) => (s === "旺" ? "text-[#2e7d32] dark:text-[#81c784]" : s === "生" ? "text-[#558b2f] dark:text-[#aed581]" : s === "五黃" ? "text-seal" : "");
export const PATTERN_PLAIN: Record<string, [string, string]> = {
  旺山旺向: ["最好的格局：旺的山星在屋后（坐）、旺的向星在门前（向），人丁和钱财都好。", "The best layout: the strong people star sits at the back and the strong money star at the front."],
  上山下水: ["旺星的位置颠倒了：钱财和人丁都比较容易不顺，要靠屋外的山和水来补救。", "The strong stars are the wrong way round: money and people luck need help from the outside landscape."],
  雙星到向: ["两颗旺星都在门前：利钱财；门前宜开阔见水，也宜有高楼或山来补人丁。", "Both strong stars at the front: good for money; open space in front helps, and something tall there supports people luck."],
  雙星到坐: ["两颗旺星都在屋后：利人丁健康；屋后宜有靠山，也宜见水来补钱财。", "Both strong stars at the back: good for health and family; solid backing behind helps, and water there supports money."],
  山星伏吟: ["五黄入中宫（山星）：对健康不利，必须化——在房子中心埋龙银加 60 个铜钱（看中宫的化解）。", "The 5 star (health) is in the centre: it must be neutralised with a dragon silver coin and 60 copper coins buried at the centre (see the centre palace)."],
  山星反吟: ["五黄入中宫（山星）：对健康不利，必须化——在房子中心埋龙银加 60 个铜钱（看中宫的化解）。", "The 5 star (health) is in the centre: it must be neutralised with a dragon silver coin and 60 copper coins buried at the centre (see the centre palace)."],
  向星伏吟: ["五黄入中宫（向星）：带来钱财上的困扰、纠纷、官非，必须化——在房子中心埋龙银加 60 个铜钱（看中宫的化解）。", "The 5 star (money) is in the centre: money trouble, disputes and lawsuits; it must be neutralised with a dragon silver coin and 60 copper coins buried at the centre (see the centre palace)."],
  向星反吟: ["五黄入中宫（向星）：带来钱财上的困扰、纠纷、官非，必须化——在房子中心埋龙银加 60 个铜钱（看中宫的化解）。", "The 5 star (money) is in the centre: money trouble, disputes and lawsuits; it must be neutralised with a dragon silver coin and 60 copper coins buried at the centre (see the centre palace)."],
  向星合十: ["全盘合十（向星）：旺财、家里和谐；就算中宫有 5 也不凶，因为 5 被合十了。", "Every palace adds up to ten (money side): good for wealth and harmony; even a 5 in the centre does no harm."],
  山星合十: ["全盘合十（山星）：人丁健康、头脑清楚、一家和谐；就算中宫有 5 也不凶，因为 5 被合十了。", "Every palace adds up to ten (people side): good for health, clear thinking and family harmony; even a 5 in the centre does no harm."],
  山星入囚: ["当运的山星困在中宫：人丁健康方面要多留意。", "The period's people star is stuck in the centre: watch health and family matters."],
  向星入囚: ["当运的向星困在中宫：钱财方面会受影响。", "The period's money star is stuck in the centre: money is affected."],
};
/** One pattern in plain words for THIS chart. 5 in the centre (伏吟/反吟) says 「必须化」 only when the chart isn't exempt (`centreFive.exempt`);
 *  page and report both use this (owner 2027-01-02: the report said 「必须化」 and 「不用化」 on one page). */
export function patternPlain(reading: HouseReading, p: string): [string, string] | undefined {
  const ex = reading.centreFive?.exempt;
  if (!/吟$/.test(p) || !ex) return PATTERN_PLAIN[p];
  return ex === "合十"
    ? ["五黄入中宫，但这个盘是合十局，5 被合十了，不用化（屋外有路冲、大水冲着房子时才会引动一点）。", "The 5 is in the centre, but the whole chart adds up to ten, so it is neutralised: no remedy needed (only a road or big water aimed at the house stirs it a little)."]
    : ["五黄入中宫，但这是八运的特别格局，不用化。", "The 5 is in the centre, but this is a special period-8 layout: no remedy needed."];
}
const card = "bg-white dark:bg-panel border border-black/10 dark:border-white/10 rounded-2xl p-4";
const input = "w-full bg-paper text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/10 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#2e6b4f]";

const PALACE_ZH: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 5: "中", 6: "乾", 7: "兌", 8: "艮", 9: "離" };
const DIR_ZH: Record<number, string> = { 1: "正北", 2: "西南", 3: "正东", 4: "东南", 6: "西北", 7: "正西", 8: "东北", 9: "正南" };
const LM_SHORT: Record<string, string> = { 先天水: "先天水", 後天水: "后天水·财", 賓位: "宾位", 客位: "客位", 天劫: "天劫·水去", 地刑: "地刑", 案劫: "明堂", 輔卦: "辅卦" };

/** owner 2027-01-01 「把凶年星号码涂上红色」: the yearly 凶星 2 病符, 3 是非, 5 五黄, 7 破财 */
const BAD_YEAR = new Set([2, 3, 5, 7]);

export type Layers = { stars: boolean; year: boolean; sha: boolean; people: boolean; ring: boolean; lines: boolean; fix: boolean; items?: boolean; dragon: boolean; wealth: boolean; gate: boolean; naqi: boolean; longmen: boolean; wugui: boolean; marks: boolean };
/** right-column panels (owner 2027-01-01 「the right panel would only show when user click on the left hand option … collapse after unclick」) */
type Panel = "fit" | "map" | "rooms" | "palace" | "dragon" | "gate" | "naqi" | "longmen" | "wugui" | "wealth";
const DETAIL: Panel[] = ["dragon", "gate", "naqi", "longmen", "wugui", "wealth"];
const LAYER_PANEL: Partial<Record<keyof Layers, Panel>> = { dragon: "dragon", gate: "gate", naqi: "naqi", longmen: "longmen", wugui: "wugui", wealth: "wealth", marks: "rooms", items: "map", stars: "palace", fix: "palace", year: "palace", sha: "palace", people: "palace" };
const PANEL_NAME: Record<Panel, [string, string]> = { fit: ["布局总览", "Overview"], map: ["今年一图", "This year at a glance"], rooms: ["房间检查", "Rooms"], palace: ["每一宫", "Each palace"], dragon: ["九运金龙", "Golden dragon"], gate: ["城门・正零神", "City gate"], naqi: ["三元纳气", "Air intake"], longmen: ["龙门八局", "Dragon gate"], wugui: ["五鬼运财", "Five ghosts"], wealth: ["财位・财库", "Money spots"] };
function useIsLg() {
  const q = "(min-width: 1024px)";
  const [m, setM] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); }, []);
  return m;
}

type Pt = [number, number];
/** the 4 house corners (screen order TL, TR, BR, BL, in % of the square stage); older overlays only have a rectangle */
const cornersOf = (o: HouseOverlay): Pt[] => (o.pts && o.pts.length === 4 ? (o.pts as Pt[]) : [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]]);

// owner 2027-01-01: 「the floor plan is not square but rectangle. We need to define the 4 angle points, and center point to join」.
// The plan keeps its own proportions; the member drags the 4 corners of the house outline onto it, the 九宫 is drawn inside that
// four-sided shape (each side cut in thirds), and the 太極 is where the two diagonals cross (the 24山 centre).
/** 本命財位 / 祿位 / 大財庫 on the 24 山 (owner 2027-01-01); degrees from the mountain order */
type WealthKind = "财" | "禄" | "库";
const WEALTH_NAME: Record<WealthKind, [string, string]> = { 财: ["财位", "Wealth"], 禄: ["禄位", "Blessing"], 库: ["大财库", "Vault"] };
const WEALTH_FILL: Record<WealthKind, string> = { 财: "rgba(201,162,74,.30)", 禄: "rgba(46,125,50,.25)", 库: "rgba(198,40,40,.22)" };
const WEALTH_STROKE: Record<WealthKind, string> = { 财: "#a9781a", 禄: "#2e7d32", 库: "#c62828" };
const wealthSpots = (r: HouseResident) => [
  ...r.wealth.cai.map((m) => ({ kind: "财" as WealthKind, m, deg: MT.indexOf(m) * 15, own: false })),
  { kind: "禄" as WealthKind, m: r.wealth.lu, deg: MT.indexOf(r.wealth.lu) * 15, own: false },
  ...r.wealth.vaults.map((v) => ({ kind: "库" as WealthKind, m: v.branch, deg: MT.indexOf(v.branch) * 15, own: r.wealth.ownVault.length > 0 })),
];

/** compass centre of each palace (degrees clockwise from north) for the 八卦 fan */
const PAL_DEG: Record<number, number> = { 1: 0, 8: 45, 3: 90, 4: 135, 9: 180, 2: 225, 7: 270, 6: 315 };

/** 太極 = crossing of the diagonals TL-BR and TR-BL of the house outline */
function taijiOf(C: Pt[]): Pt {
  const [a, b, c, d] = C;
  const r = [c[0] - a[0], c[1] - a[1]], s2 = [d[0] - b[0], d[1] - b[1]];
  const den = r[0] * s2[1] - r[1] * s2[0];
  if (Math.abs(den) < 1e-6) return [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];
  const t = ((b[0] - a[0]) * s2[1] - (b[1] - a[1]) * s2[0]) / den;
  return [a[0] + t * r[0], a[1] + t * r[1]];
}
const SIDE_ANGLE = [180, 270, 0, 90];
/** 三元納氣 of a door/window (owner 2027-01-01): its compass bearing from the 太極, the trigram (45° each) and whether it is 得運 */
export function openingInfo(reading: HouseReading, overlay: HouseOverlay, o: HouseOpening) {
  const [cx, cy] = taijiOf(cornersOf(overlay));
  const screen = (Math.atan2(o.x - cx, -(o.y - cy)) * 180) / Math.PI;
  const deg = (((screen + reading.faceDeg - SIDE_ANGLE[overlay.side]) % 360) + 360) % 360;
  const palace = Number(Object.entries(PAL_DEG).reduce((b, [n, d]) => { const x = Math.abs(((deg - d + 540) % 360) - 180); return x < b[1] ? [n, x] as [string, number] : b; }, ["1", 999] as [string, number])[0]);
  return { deg: Math.round(deg), palace, good: reading.naQi.good.includes(palace), mountain: MT[Math.round(deg / 15) % 24] };
}
export type Split = "grid" | "fan";

// ── 房间标签 + 立極點 (owner 2027-01-01 「先做房间标签和自动检查，立极点」) ───────────────────────────────────────────────
export const ROOM_LABEL: Record<RoomType, [string, string, string]> = {
  living: ["🛋", "客厅", "Living room"], master: ["🛏", "主人房", "Main bedroom"], bedroom: ["🛏", "卧室", "Bedroom"], kids: ["🧸", "小孩房", "Kids' room"],
  kitchen: ["🍳", "厨房", "Kitchen"], toilet: ["🚽", "厕所", "Toilet"], study: ["📚", "书房", "Study"], altar: ["🙏", "神台", "Altar"],
  dining: ["🍽", "饭厅", "Dining"], store: ["📦", "储藏室", "Storeroom"], foyer: ["👞", "玄关", "Entrance hall"],
};
export const SEAT_LABEL: Record<SeatType, [string, string, string]> = {
  bed: ["🛏", "床头（心口）", "Bed (heart)"], desk: ["🪑", "书桌", "Desk"], sofa: ["🛋", "沙发主位", "Main sofa seat"], stove: ["🔥", "灶头", "Stove"], altar: ["🙏", "神像", "Altar statue"],
};
const newId = () => Math.random().toString(36).slice(2, 8);
/** 九宮格 cell of a spot: invert the bilinear map of the house outline (a few Newton steps), then the cell's palace */
export function gridPalace(reading: HouseReading, overlay: HouseOverlay, x: number, y: number): number | null {
  const C = cornersOf(overlay);
  let u = 0.5, v = 0.5;
  for (let k = 0; k < 12; k++) {
    const fx = C[0][0] * (1 - u) * (1 - v) + C[1][0] * u * (1 - v) + C[2][0] * u * v + C[3][0] * (1 - u) * v - x;
    const fy = C[0][1] * (1 - u) * (1 - v) + C[1][1] * u * (1 - v) + C[2][1] * u * v + C[3][1] * (1 - u) * v - y;
    const xu = (C[1][0] - C[0][0]) * (1 - v) + (C[2][0] - C[3][0]) * v, xv = (C[3][0] - C[0][0]) * (1 - u) + (C[2][0] - C[1][0]) * u;
    const yu = (C[1][1] - C[0][1]) * (1 - v) + (C[2][1] - C[3][1]) * v, yv = (C[3][1] - C[0][1]) * (1 - u) + (C[2][1] - C[1][1]) * u;
    const det = xu * yv - xv * yu; if (Math.abs(det) < 1e-9) break;
    u -= (fx * yv - fy * xv) / det; v -= (fy * xu - fx * yu) / det;
  }
  if (!(u >= -0.02 && u <= 1.02 && v >= -0.02 && v <= 1.02)) return null;
  const c = Math.min(2, Math.max(0, Math.floor(u * 3))), r = Math.min(2, Math.max(0, Math.floor(v * 3)));
  if (c === 1 && r === 1) return 5;
  const kFace = COMPASS.indexOf(TRI_OF[reading.face]);
  const k = COMPASS.findIndex((_, kk) => { const [cc, rr] = CELLS[(SIDE_CELL[overlay.side] + kk - kFace + 16) % 8]; return cc === c && rr === r; });
  return k >= 0 ? COMPASS[k] : null;
}
/** palace of a spot on the plan, the same way the plan is split: 九宮格 by its cell; 八卦扇形 by compass bearing (中宮 near the 太極) */
export function spotInfo(reading: HouseReading, overlay: HouseOverlay, x: number, y: number, split: Split = "fan") {
  if (split === "grid") { const g = gridPalace(reading, overlay, x, y); if (g) return { ...openingInfo(reading, overlay, { k: "door", out: true, x, y }), palace: g }; }
  const C = cornersOf(overlay), [cx, cy] = taijiOf(C);
  const D = C.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cy), 0) / 4;
  const inf = openingInfo(reading, overlay, { k: "door", out: true, x, y });
  return Math.hypot(x - cx, y - cy) < D * 0.2 ? { ...inf, palace: 5 } : inf;
}
/** the rooms marked in a palace on one floor; a bed / stove / desk spot counts as its room even without a room label */
export function roomsAt(reading: HouseReading, overlay: HouseOverlay, split: Split, n: number): RoomType[] {
  const at = (o: { x: number; y: number }) => spotInfo(reading, overlay, o.x, o.y, split).palace === n;
  const out: RoomType[] = (overlay.rooms ?? []).filter(at).map((r) => r.t);
  const seats = (overlay.seats ?? []).filter(at).map((x) => x.t);
  if (seats.includes("bed") && !out.some((t) => BED.includes(t))) out.push("bedroom");
  if (seats.includes("stove") && !out.includes("kitchen")) out.push("kitchen");
  if (seats.includes("desk") && !out.includes("study")) out.push("study");
  return out;
}
/** 缺角 palaces (ticked in 居家外局 or on the plan, `env.que`) that every given floor lacks, with no room marked: nothing can be placed there.
 *  `que` = one list per floor, same order as `floors` (owner 2027-01-02: 「其他房子可能会有楼上楼下缺角不同」); a palace one floor still has is not missing.
 *  If a room is marked, only part of the square is missing, so the objects go in the part that is left. */
export const missingAt = (reading: HouseReading, floors: HouseOverlay[], split: Split, que: number[][] = []) => (que[0] ?? []).filter((n) => floors.every((o, i) => (que[i] ?? []).includes(n) && !roomsAt(reading, o, split, n).length));
/** 缺角 of one floor: the first floor's list sits with the 居家外局 answers; an extra floor has its own, or follows the first floor until it is changed */
export const queOf = (env: HouseEnv | undefined, level?: HouseOverlay | null) => level?.env?.que ?? env?.que ?? [];
/** bearing of a door/window seen from a 立極 point (bed, desk…), for the room's own 三元納氣 */
export function seatView(reading: HouseReading, overlay: HouseOverlay, s: HouseSeat, o: HouseOpening) {
  const screen = (Math.atan2(o.x - s.x, -(o.y - s.y)) * 180) / Math.PI;
  const deg = (((screen + reading.faceDeg - SIDE_ANGLE[overlay.side]) % 360) + 360) % 360;
  const palace = Number(Object.entries(PAL_DEG).reduce((b, [n, d]) => { const x = Math.abs(((deg - d + 540) % 360) - 180); return x < b[1] ? [n, x] as [string, number] : b; }, ["1", 999] as [string, number])[0]);
  return { deg: Math.round(deg), palace, good: reading.naQi.good.includes(palace) };
}
/** 龍過堂 / 虎過堂 of a 立極 point (owner 2027-01-01; 一眼斷 pp.226-227 沙發, 236-237 神位, 260 床, 270-271 灶, 282-283 書桌): looking out
 *  from the seat, a door on the RIGHT (開虎門) leaves the left (青龍) wall longer = 龍過堂 (good); a door on the LEFT = 虎過堂.
 *  A living room goes by its outer door when it has one (p.226: 一切俱以外氣為主). Needs the seat's facing (`f`). */
type GuoTang = "龙" | "虎" | "front" | "back";
export function seatGuoTang(s: HouseSeat, all: HouseOpening[]): { kind: GuoTang; o: HouseOpening }[] {
  if (s.f === undefined) return [];
  const doors = all.filter((o) => o.k === "door" && o.id && s.ops.includes(o.id));
  const use = s.t === "sofa" && doors.some((o) => o.out) ? doors.filter((o) => o.out) : doors;
  return use.map((o) => {
    const b = (Math.atan2(o.x - s.x, -(o.y - s.y)) * 180) / Math.PI, r = ((b - s.f! + 540) % 360) - 180;
    return { o, kind: Math.abs(r) <= 20 ? "front" : Math.abs(r) >= 160 ? "back" : r > 0 ? "龙" : "虎" };
  });
}
export const GT_TEXT: Record<SeatType, { 龙: [string, string]; 虎: [string, string] }> = {
  bed: { 龙: ["龙过堂：精神好，夫妻感情融洽，贵人多。", "Door on your right, so the left wall is the longer one (good): you rest well, the couple get along and helpers come."],
    虎: ["虎过堂：女方比较强势，夫妻容易起争执，家里钱财较耗；虎边（右边）若有落地窗门，可以常开来平衡。", "Door on your left (less good): the wife tends to lead and arguments come easier, money drains a little; a glass door on the right side, kept open, balances it."] },
  sofa: { 龙: ["龙过堂：男主人有担当，长幼有序，家人相处融洽。", "Door on your right (good): the man of the house takes charge, old and young respect each other, the family gets along."],
    虎: ["虎过堂：女主人比较操劳持家，年轻人气势压过长辈，家里较易起争执。", "Door on your left (less good): the woman carries the household, the young outshine the elders, more quarrels at home."] },
  stove: { 龙: ["龙过堂：下厨的人心情好、喜欢煮，家和，财气能聚。", "Door on the cook's right (good): cooking is a pleasure, the home is harmonious and money stays."],
    虎: ["虎过堂：比较少下厨，家人不爱回家吃饭，钱财难聚，精神较差。", "Door on the cook's left (less good): less home cooking, family eats out, money slips away, less energy."] },
  desk: { 龙: ["龙过堂：精神好、做事有方法，孩子读书得法。", "Door on your right (good): clear head and good methods; children study well."],
    虎: ["虎过堂：坐不住，压力大、容易急躁。", "Door on your left (less good): hard to sit still, more pressure and impatience."] },
  altar: { 龙: ["龙过堂：男主人心思稳定，出外贵人旺。", "Door on the altar's right (good): the man of the house is steady and meets helpers outside."],
    虎: ["虎过堂：家中女人较强势，也比较容易生病。", "Door on the altar's left (less good): the women lead at home and fall ill more easily."] },
};
export const GT_OTHER: Record<"front" | "back", [string, string]> = {
  front: ["门在正前方：两边墙差不多长，看不出龙虎过堂。", "The door is straight ahead: both sides are about equal."],
  back: ["门在背后：背后没有靠，坐着、睡着都不安稳（书桌、床头都宜背后有靠）。", "The door is behind you: no backing, hard to settle (a desk or bedhead should have a wall behind)."],
};
export type Check ={ tone: "good" | "warn" | "bad" | "info"; zh: string; en: string };
const BED: RoomType[] = ["master", "bedroom", "kids"];
const has = (p: { mountain: number; water: number }, a: number, b: number) => (p.mountain === a && p.water === b) || (p.mountain === b && p.water === a);
/** What the course rules already computed say about one room (own words; sources in the 術語 line of each card). */
export function roomChecks(reading: HouseReading, room: HouseRoom, palace: number): Check[] {
  const p = reading.palaces.find((q) => q.n === palace);
  if (!p) return [];
  const out: Check[] = [];
  const five = p.mountain === 5 || p.water === 5;
  const fiveOk = palace === 5 && !!reading.centreFive?.exempt;
  const dragon = reading.dragon.spots.filter((d) => d.palace === palace);
  const gate = reading.chengMen.gates.find((g) => g.ok && g.palace === palace);
  const wealthHere = reading.residents.flatMap((r) => {
    const w: string[] = [];
    const pal = (m: string) => PAL_OF_MT[m];
    if (r.wealth.cai.some((m) => pal(m) === palace)) w.push(tr("财位", "wealth spot"));
    if (pal(r.wealth.lu) === palace) w.push(tr("禄位", "blessing spot"));
    if (r.wealth.vaults.some((v) => pal(v.branch) === palace)) w.push(tr("大财库", "vault"));
    return w.length ? [`${r.name}${tr("的", "'s ")}${w.join("、")}`] : [];
  });
  if (BED.includes(room.t)) {
    if (has(p, 2, 5)) out.push({ tone: "bad", zh: "二黑五黄同宫，最容易生病的一宫：尽量不要做睡房；一定要用就照这一宫的化解放金属。", en: "The 2 and 5 together: the most illness-prone palace; avoid sleeping here, or use the metal remedy." });
    else if (five && !fiveOk) out.push({ tone: "bad", zh: "睡房在有五黄的宫位：照这一宫的化解放金属（例如床褥下放铜片或五帝钱），能换房更好。", en: "A 5 star here: use the metal remedy (copper under the mattress), or move rooms if you can." });
    if (p.mountainStrength === "旺" || p.mountainStrength === "生") out.push({ tone: "good", zh: `人丁健康星（山星 ${p.mountain}）${p.mountainStrength === "旺" ? "正当旺" : "快要旺"}：睡这里利健康、休息。`, en: "The health star is strong here: good for rest and health." });
    if (has(p, 2, 3)) out.push({ tone: "warn", zh: "斗牛煞（2、3 同宫）：容易口角，用红色（灯罩、床单）通关。", en: "2 and 3 together: quarrels; use red to ease it." });
    if (has(p, 3, 7)) out.push({ tone: "warn", zh: "穿心煞（3、7 同宫）：防口舌、是非。", en: "3 and 7 together: watch for disputes." });
    if (room.t === "kids" && (has(p, 1, 4) || has(p, 1, 6))) out.push({ tone: "good", zh: "文昌星组（1、4 或 1、6）：很适合孩子读书。", en: "A study star pair: great for a child's room." });
    if (dragon.length) out.push({ tone: "warn", zh: "金龙线经过这一宫，但睡房不要放水；金龙的水放到别的房间。", en: "A golden-dragon line passes here, but no water in a bedroom; use another room." });
    if (p.goodFor.length) out.push({ tone: "good", zh: `对 ${p.goodFor.join("、")} 是吉方（八宅），适合睡这里。`, en: `A good direction for ${p.goodFor.join(", ")}.` });
  }
  if (room.t === "kitchen") {
    if (has(p, 6, 9)) out.push({ tone: "bad", zh: "火烧天门（6、9 同宫）：这里不宜放灶；家中男主人要注意头部和血压。", en: "6 and 9 together: not a good place for the stove." });
    if (has(p, 2, 4)) out.push({ tone: "warn", zh: "风行地上（2、4 同宫）：少把灶放在这里，家中女性容易争吵。", en: "2 and 4 together: better not to put the stove here." });
    if (has(p, 7, 9)) out.push({ tone: "warn", zh: "先后天火（7、9 同宫）：厨房灶头特别小心火。", en: "7 and 9 together: take extra care with fire." });
  }
  if (room.t === "toilet") {
    if (wealthHere.length) out.push({ tone: "warn", zh: `${wealthHere.join("；")}落在厕所这一宫：财位不要在厕所，保持干净、常关门，摆设放到同一方向的别的地方。`, en: "A money spot falls on the toilet: keep it clean and closed; put the money items elsewhere in that direction." });
    if (dragon.length) out.push({ tone: "info", zh: "这一宫的金龙线在厕所：不适合布置，改用别的金龙线。", en: "The dragon line here is in the toilet: use another line." });
    if (palace === 5 && reading.centreFive && !reading.centreFive.exempt) out.push({ tone: "warn", zh: "中宫要埋龙银和铜钱，但不要埋在厕所：埋在中宫的其他位置。", en: "The centre remedy must not be buried in the toilet." });
  }
  if (room.t === "living" || room.t === "dining") {
    if (p.waterStrength === "旺" || p.waterStrength === "生") out.push({ tone: "good", zh: `钱财星（向星 ${p.water}）${p.waterStrength === "旺" ? "正当旺" : "快要旺"}：客厅多用、常开门窗，利财。`, en: "The money star is strong here: use the room a lot and let air in." });
    const dry = noWater(reading, palace);
    if (dragon.some((d) => d.ok) && dry) out.push({ tone: "info", zh: `金龙线在这里，但${dry[0]}：只开门窗收气，不放水。`, en: `A golden-dragon line is here, but ${dry[1]}: use a door or window only, no water.` });
    else if (dragon.some((d) => d.ok)) out.push({ tone: "good", zh: "金龙线在这里：可以在那条线上放鱼缸或水景。", en: "A golden-dragon line is here: a fish tank on it works." });
    // same water rule as the 布局总览 (正神 / 宅盘 5 / 三元纳气 得运 palace: door or window only)
    if (gate) out.push(gate.palace === reading.zhengLing.zheng || gate.houseFive || reading.naQi.good.includes(gate.palace)
      ? { tone: "info", zh: `城门线（${gate.mountain}山）经过这里：只宜开门开窗收气，不宜放水。`, en: `The city-gate line (${gate.mountain}) passes here: a door or window only, no water.` }
      : { tone: "good", zh: `城门在这里可以用：在${gate.mountain}山这条线放水或开门。`, en: `The city gate works here: water or a door on the ${gate.mountain} line.` });
  }
  // 玄关: 一眼斷 p.210, 龍門財富班 01 (bright, open, no smelly shoes)
  if (room.t === "foyer") {
    if (p.waterStrength === "旺" || p.waterStrength === "生") out.push({ tone: "good", zh: `钱财星（向星 ${p.water}）${p.waterStrength === "旺" ? "正当旺" : "快要旺"}：大门常开、进出都带动它，利财。`, en: "The money star is strong here: coming and going stirs it, which is good for money." });
    out.push({ tone: "info", zh: "玄关是进门第一关：要明亮、宽敞，鞋子收好、不留异味，不挂猛兽画。", en: "First stop after the door: keep it bright and roomy, shoes put away, no fierce-animal pictures." });
  }
  if (room.t === "study" && (has(p, 1, 4) || has(p, 1, 6))) out.push({ tone: "good", zh: "文昌星组（1、4 或 1、6）：利读书、升职，很适合书房。", en: "A study star pair: great for a study." });
  if (five && !fiveOk && !BED.includes(room.t)) out.push({ tone: "warn", zh: "这一宫有五黄：保持安静，照「化解」放金属，少在这里久待。", en: "A 5 star here: keep it calm and use the metal remedy." });
  if (p.yearMarks.length) out.push({ tone: "warn", zh: `今年${p.yearMarks.join("、")}在这里：这一年不要在这个房间动土或大装修。`, en: "This year's hazard is here: no renovation in this room this year." });
  if (p.year === 5 && !p.yearMarks.includes("五黃")) out.push({ tone: "warn", zh: "今年五黄飞到这里：留意健康，避免动工。", en: "This year's 5 is here: mind your health, no building work." });
  if (!out.length) out.push({ tone: "info", zh: `钱财星 ${p.water}（${STRENGTH_ZH[p.waterStrength]}），人丁星 ${p.mountain}（${STRENGTH_ZH[p.mountainStrength]}）：没有特别要注意的。`, en: "Nothing special to watch here." });
  return out;
}
const STRENGTH_ZH: Record<string, string> = { 旺: "正当旺", 生: "快要旺", 退: "退气", 衰: "力量弱", 五黃: "五黄" };
/** mountain → palace */
const PAL_OF_MT: Record<string, number> = Object.fromEntries(MT.map((m, i) => [m, Number(Object.entries(PAL_DEG).reduce((b, [n, d]) => { const x = Math.abs(((i * 15 - d + 540) % 360) - 180); return x < b[1] ? [n, x] as [string, number] : b; }, ["1", 999] as [string, number])[0])]));
type Place = { kind: "door" | "window" } | { kind: "room"; t: RoomType } | { kind: "seat"; t: SeatType } | { kind: "que" } | null;
type Sel = { kind: "op" | "room" | "seat"; i: number } | null;

/** palace → [col, row] of the 3×3 grid, the same way PlanStage lays it over the plan (向 palace on the door side) */
export function gridPlaceOf(reading: HouseReading, overlay: HouseOverlay): Record<number, [number, number]> {
  const kFace = COMPASS.indexOf(TRI_OF[reading.face]);
  const place: Record<number, [number, number]> = { 5: [1, 1] };
  COMPASS.forEach((p, k) => (place[p] = CELLS[(SIDE_CELL[overlay.side] + k - kFace + 16) % 8]));
  return place;
}

export function PlanStage({ reading, planUrl, fade, overlay, setOverlay, adjusting, autoFit, onFitted, layers, selected, onSelect, split, mark, who, placing, sel, setSel, linking, onCommit, locked, que = [], onQue }: {
  reading: HouseReading; planUrl: string | null; fade: number; overlay: HouseOverlay; setOverlay: (o: HouseOverlay) => void;
  adjusting: boolean; autoFit: boolean; onFitted: () => void; layers: Layers; selected: number | null; onSelect: (n: number) => void;
  split: Split; mark: LayoutPick | null; who: number;
  /** doors/windows (owner 2027-01-01): tap the plan to place one; drag an icon to move it; onCommit saves the overlay */
  placing: Place; sel: Sel; setSel: (s: Sel) => void; linking: boolean; onCommit: () => void;
  /** owner 2027-01-01 「lock those door/windows once confirmed」: locked marks can be tapped but not dragged, and the page scrolls over the plan */
  locked: boolean;
  /** 缺角 palaces: hatched as the plan is split, the 九宫格 square or the 八卦 wedge (owner 2027-01-02 「如果是以八卦线，怎么标缺角？」; the course allows both views, 創富營 Day 1) */
  que?: number[]; onQue?: (n: number) => void;
}) {
  const gone = missingAt(reading, [overlay], split, [que]);
  const opDrag = useRef<{ kind: "op" | "room" | "seat"; i: number; moved: boolean } | null>(null);
  const pct = (e: React.PointerEvent | React.MouseEvent): Pt | null => {
    const box = boxRef.current?.getBoundingClientRect();
    return box ? [((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100] : null;
  };
  const openings = overlay.openings ?? [], rooms = overlay.rooms ?? [], seats = overlay.seats ?? [];
  const listKey = { op: "openings", room: "rooms", seat: "seats" } as const;
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | number; sx: number; sy: number; c: Pt[] } | null>(null);
  const kFace = COMPASS.indexOf(TRI_OF[reading.face]);
  const place: Record<number, [number, number]> = { 5: [1, 1] };
  COMPASS.forEach((p, k) => (place[p] = CELLS[(SIDE_CELL[overlay.side] + k - kFace + 16) % 8]));
  const byN = Object.fromEntries(reading.palaces.map((p) => [p.n, p]));
  const C = cornersOf(overlay);
  const bil = (u: number, v: number): Pt => [
    C[0][0] * (1 - u) * (1 - v) + C[1][0] * u * (1 - v) + C[2][0] * u * v + C[3][0] * (1 - u) * v,
    C[0][1] * (1 - u) * (1 - v) + C[1][1] * u * (1 - v) + C[2][1] * u * v + C[3][1] * (1 - u) * v,
  ];
  // 太極 = crossing of the diagonals TL-BR and TR-BL
  const tj = taijiOf(C);

  function down(e: React.PointerEvent, mode: "move" | number) {
    if (!adjusting) return;
    e.preventDefault(); e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, c: C.map((p) => [...p] as Pt) };
  }
  function move(e: React.PointerEvent) {
    if (opDrag.current) {
      const p = pct(e); if (!p) return;
      const { i, kind } = opDrag.current; opDrag.current.moved = true;
      const list = (overlay[listKey[kind]] ?? []) as { x: number; y: number }[];
      setOverlay({ ...overlay, [listKey[kind]]: list.map((o, k) => (k === i ? { ...o, x: Math.min(100, Math.max(0, p[0])), y: Math.min(100, Math.max(0, p[1])) } : o)) });
      return;
    }
    const d = drag.current, box = boxRef.current?.getBoundingClientRect();
    if (!d || !box) return;
    const dx = ((e.clientX - d.sx) / box.width) * 100, dy = ((e.clientY - d.sy) / box.height) * 100;
    const cl = (v: number) => Math.min(110, Math.max(-10, v));
    const pts = d.c.map((p, i) => (d.mode === "move" || d.mode === i ? [cl(p[0] + dx), cl(p[1] + dy)] : p)) as Pt[];
    setOverlay({ ...overlay, pts });
  }
  const up = () => { drag.current = null; if (opDrag.current) { if (opDrag.current.moved) onCommit(); opDrag.current = null; } };
  const grab = (kind: "op" | "room" | "seat", i: number) => (e: React.PointerEvent) => {
    if (placing) return;
    e.stopPropagation();
    // linking a 立極 point: tapping a door/window adds it to (or removes it from) that seat's room
    if (linking && kind === "op" && sel?.kind === "seat") {
      const s = seats[sel.i]; if (!s) return;
      const ops = openings.map((o) => (o.id ? o : { ...o, id: newId() }));
      const id = ops[i].id!;
      setOverlay({ ...overlay, openings: ops, seats: seats.map((x, k) => (k === sel.i ? { ...x, ops: x.ops.includes(id) ? x.ops.filter((y) => y !== id) : [...x.ops, id] } : x)) });
      onCommit();
      return;
    }
    if (locked) { setSel({ kind, i }); return; }
    (e.target as Element).setPointerCapture?.(e.pointerId);
    opDrag.current = { kind, i, moved: false }; setSel({ kind, i });
  };
  function placeAt(e: React.MouseEvent) {
    if (!placing || adjusting) return;
    const p = pct(e); if (!p) return;
    e.stopPropagation(); e.preventDefault();
    if (placing.kind === "que") { const n = split === "grid" ? gridPalace(reading, overlay, p[0], p[1]) : spotInfo(reading, overlay, p[0], p[1], split).palace; if (n && n !== 5) onQue?.(n); return; }
    if (placing.kind === "room") { setOverlay({ ...overlay, rooms: [...rooms, { t: placing.t, x: p[0], y: p[1] }] }); setSel({ kind: "room", i: rooms.length }); }
    else if (placing.kind === "seat") { setOverlay({ ...overlay, seats: [...seats, { t: placing.t, x: p[0], y: p[1], ops: [] }] }); setSel({ kind: "seat", i: seats.length }); }
    else { setOverlay({ ...overlay, openings: [...openings, { k: placing.kind, out: true, x: p[0], y: p[1], id: newId() }] }); setSel({ kind: "op", i: openings.length }); }
    onCommit();
  }
  // a new plan: put the corners on the picture's own edges (its proportions inside the square stage)
  function onImg(e: React.SyntheticEvent<HTMLImageElement>) {
    // also for a plan saved before the 4-corner outline (no pts): its old rectangle doesn't match the picture (owner 2027-01-01)
    if (!autoFit && overlay.pts) return;
    const im = e.currentTarget, k = im.naturalWidth / im.naturalHeight;
    const w = k >= 1 ? 100 : 100 * k, h = k >= 1 ? 100 / k : 100, x = (100 - w) / 2, y = (100 - h) / 2;
    setOverlay({ ...overlay, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
    onFitted();
  }

  // 24 山 ring and lines, centred on the 太極: the facing bearing points at the door side
  const sideAngle = SIDE_ANGLE[overlay.side];
  const [cx, cy] = tj;
  const rad = (deg: number) => ((deg - reading.faceDeg + sideAngle) * Math.PI) / 180;
  const ray = (deg: number, r: number): Pt => [cx + r * Math.sin(rad(deg)), cy - r * Math.cos(rad(deg))];
  const poly = (ps: Pt[]) => ps.map((p) => p.join(",")).join(" ");
  const cellPts = (c: number, r: number): Pt[] => [bil(c / 3, r / 3), bil((c + 1) / 3, r / 3), bil((c + 1) / 3, (r + 1) / 3), bil(c / 3, (r + 1) / 3)];
  /** distance from the 太極 to the house outline along a compass bearing (for the 八卦 fan) */
  const edge = (deg: number) => {
    const [dx, dy] = [Math.sin(rad(deg)), -Math.cos(rad(deg))];
    let best = 60;
    for (let i = 0; i < 4; i++) {
      const a = C[i], b = C[(i + 1) % 4], ex = b[0] - a[0], ey = b[1] - a[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - cx) * ey - (a[1] - cy) * ex) / den, u = ((a[0] - cx) * dy - (a[1] - cy) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1) best = Math.min(best, t);
    }
    return best;
  };
  const rCentre = Math.max(4, Math.min(...[0, 45, 90, 135, 180, 225, 270, 315].map((d) => edge(d + 22.5))) * 0.28);
  // owner 2027-01-01: 「9宫格的方向和24山有点不同」: the grid follows the walls, so its borders are only close to the compass;
  // the 八卦 fan cuts the house into 45° wedges from the 太極 (3 mountains each), so the two always agree.
  const shapeOf = (n: number): Pt[] | null => {
    if (split === "grid") { const [c, r] = place[n]; return cellPts(c, r); }
    if (n === 5) return null;
    const d = PAL_DEG[n];
    return [tj, ...[-22.5, -11.25, 0, 11.25, 22.5].map((k) => ray(d + k, 160))];
  };
  /** label anchors per palace: [point, css translate] */
  type A = { name: Pt; marks: Pt; mid: Pt; year: Pt; people: Pt; pin: Pt; width: number; centred: boolean };
  const anchorsOf = (n: number): A => {
    const W = boxRef.current?.clientWidth ?? 600;
    if (split === "grid") {
      const [c, r] = place[n];
      const wv = bil((c + 1) / 3, (r + 0.5) / 3), wu = bil(c / 3, (r + 0.5) / 3);
      return { name: bil(c / 3 + 0.015, r / 3 + 0.015), marks: bil((c + 1) / 3 - 0.01, r / 3 + 0.015), mid: bil((c + 0.5) / 3, (r + 0.5) / 3),
        year: bil((c + 1) / 3 - 0.01, (r + 1) / 3 - 0.01), people: bil(c / 3 + 0.015, (r + 1) / 3 - 0.01), pin: bil((c + 0.5) / 3, (r + 1) / 3 - 0.02),
        width: (Math.hypot(wv[0] - wu[0], wv[1] - wu[1]) / 100) * W - 6, centred: false };
    }
    if (n === 5) return { name: [cx, cy - rCentre * 0.62], marks: [cx, cy + rCentre * 0.75], mid: [cx, cy + rCentre * 0.1], year: [cx + rCentre * 0.7, cy - rCentre * 0.5], people: [cx, cy + rCentre * 1.1], pin: [cx, cy - rCentre * 1.05], width: (rCentre * 1.7 / 100) * W, centred: true };
    const d = PAL_DEG[n], e = edge(d), e2 = Math.min(edge(d - 13), edge(d + 13));
    return { name: ray(d, e * 0.86), marks: ray(d, e * 0.72), mid: ray(d, Math.max(rCentre * 1.25, e * 0.5)), year: ray(d + 13, e2 * 0.72), people: ray(d - 13, e2 * 0.6),
      pin: ray(d, Math.max(rCentre * 1.05, e * 0.3)), width: ((2 * e * 0.5 * Math.tan(Math.PI / 8)) / 100) * W, centred: true };
  };
  const SHAN = "text-[#3949ab] dark:text-[#9fa8da]";
  const ring = layers.ring && MT.map((m, i) => {
    const [lx, ly] = ray(i * 15, 47);
    const isF = m === reading.face, isS = m === reading.sit;
    return (
      <span key={m} data-obst className={"absolute -translate-x-1/2 -translate-y-1/2 text-[11px] pointer-events-none [paint-order:stroke] [-webkit-text-stroke:3px_rgba(255,255,255,.85)] dark:[-webkit-text-stroke:3px_rgba(0,0,0,.8)] " + (isF ? "font-bold text-[#8a6d1f] dark:text-[#f0c75e]" : isS ? "font-bold text-[#2e6b4f] dark:text-[#a5d6a7]" : "font-semibold " + SHAN)}
        style={{ left: `${lx}%`, top: `${ly}%` }}>{m}</span>
    );
  });
  const at = ([x, y]: Pt): React.CSSProperties => ({ left: `${x}%`, top: `${y}%` });
  const palaces = split === "grid" ? Object.keys(place).map(Number) : [1, 8, 3, 4, 9, 2, 7, 6, 5];
  const clipId = "house-clip";
  const yItems = layers.items ? planItems(reading, overlay, split, que) : [];

  // Keep the labels inside the plan and off each other (owner 2027-01-01: words cut off at the edge / under other tags).
  // Palace names ([data-lbl="1"]) are placed first, then the layer tags ([data-lbl="2"]); each is nudged inward if it
  // crosses the edge, then up/down by its own height until it no longer overlaps one already placed.
  const [tick, setTick] = useState(0);
  useEffect(() => { const el = boxRef.current; if (!el || typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(() => setTick((t) => t + 1)); ro.observe(el); return () => ro.disconnect(); }, []);
  useLayoutEffect(() => {
    const box = boxRef.current; if (!box) return;
    const B = box.getBoundingClientRect(), pad = 2;
    const els = [...box.querySelectorAll<HTMLElement>("[data-lbl]")].sort((a, b) => Number(a.dataset.lbl) - Number(b.dataset.lbl));
    els.forEach((e) => { e.style.marginLeft = ""; e.style.marginTop = ""; });
    // rooms, 立极点 and 门窗 the member placed stay where they are: labels move around them
    const placed: { l: number; t: number; r: number; b: number }[] = [...box.querySelectorAll<HTMLElement>("[data-obst]")].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
    // The star numbers go first (owner 2027-01-02: icons covered them): the nearest free spot that is still inside their own palace
    box.querySelectorAll<HTMLElement>("[data-star]").forEach((e) => {
      e.style.marginLeft = ""; e.style.marginTop = "";
      const r = e.getBoundingClientRect(), n = Number(e.dataset.star), w = r.width / 2, h = r.height / 2, x0 = r.left + w, y0 = r.top + h;
      const inPal = (x: number, y: number) => spotInfo(reading, overlay, ((x - B.left) / B.width) * 100, ((y - B.top) / B.height) * 100, split).palace === n;
      const cover = (x: number, y: number) => placed.reduce((a, p) => a + Math.max(0, Math.min(x + w, p.r) - Math.max(x - w, p.l)) * Math.max(0, Math.min(y + h, p.b) - Math.max(y - h, p.t)), 0);
      let best = { x: x0, y: y0, c: cover(x0, y0) };
      for (let d = 6; best.c > 0 && d <= B.width * 0.2; d += 6) for (let k = 0; k < 16; k++) {
        const x = x0 + d * Math.cos((k * Math.PI) / 8), y = y0 + d * Math.sin((k * Math.PI) / 8);
        if (x - w < B.left + pad || x + w > B.right - pad || y - h < B.top + pad || y + h > B.bottom - pad) continue;
        if (!inPal(x - w * 0.6, y) || !inPal(x + w * 0.6, y) || !inPal(x, y - h * 0.6) || !inPal(x, y + h * 0.6)) continue;
        const c = cover(x, y); if (c < best.c) best = { x, y, c };
      }
      if (best.x !== x0) e.style.marginLeft = `${best.x - x0}px`;
      if (best.y !== y0) e.style.marginTop = `${best.y - y0}px`;
      placed.push({ l: best.x - w, t: best.y - h, r: best.x + w, b: best.y + h });
    });
    const hit = (q: { l: number; t: number; r: number; b: number }) => placed.some((p) => q.l < p.r && q.r > p.l && q.t < p.b && q.b > p.t);
    for (const e of els) {
      const r = e.getBoundingClientRect();
      let dx = 0, dy = 0;
      if (r.left < B.left + pad) dx = B.left + pad - r.left; else if (r.right > B.right - pad) dx = B.right - pad - r.right;
      if (r.top < B.top + pad) dy = B.top + pad - r.top; else if (r.bottom > B.bottom - pad) dy = B.bottom - pad - r.bottom;
      const h = r.height + 2;
      let best = { l: r.left + dx, t: r.top + dy, r: r.right + dx, b: r.bottom + dy };
      for (const k of [0, 1, -1, 2, -2, 3, -3]) {
        const q = { l: r.left + dx, t: r.top + dy + k * h, r: r.right + dx, b: r.bottom + dy + k * h };
        if (q.t < B.top + pad || q.b > B.bottom - pad) continue;
        if (!hit(q)) { best = q; break; }
      }
      placed.push(best);
      if (best.l !== r.left) e.style.marginLeft = `${best.l - r.left}px`;
      if (best.t !== r.top) e.style.marginTop = `${best.t - r.top}px`;
    }
  });
  void tick;

  return simplify(
    <div ref={boxRef} className={"relative w-full aspect-square rounded-xl overflow-hidden bg-paper dark:bg-ink select-none" + (adjusting || placing || !locked ? " touch-none" : "")}
      onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={placeAt} style={placing ? { cursor: "crosshair" } : undefined}>
      {planUrl && <img src={planUrl} alt={tr("户型图", "Floor plan")} onLoad={onImg} className="absolute inset-0 w-full h-full object-contain pointer-events-none dark:invert dark:hue-rotate-180" style={{ opacity: adjusting ? Math.max(fade, 0.7) : fade }} draggable={false} />}
      {!planUrl && <div className="absolute inset-x-0 bottom-1 text-[11px] opacity-50 text-center px-6">{tr("还没有户型图：先用下面的九宫看看，上传后再对齐。", "No floor plan yet: here is the nine-palace grid on its own; upload a plan to line it up.")}</div>}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs><clipPath id={clipId}><polygon points={poly(C)} /></clipPath>
          <pattern id="que-hatch" width="1.8" height="1.8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.8" height="1.8" fill="rgba(120,120,120,.16)" /><line x1="0" y1="0" x2="0" y2="1.8" stroke="#b3261e" strokeOpacity=".55" strokeWidth=".55" /></pattern></defs>
        {layers.lines && (<g className="pointer-events-none">
          {MT.map((_, i) => {
            const deg = i * 15 + 7.5, [x0, y0] = ray(deg, 7), [x, y] = ray(deg, 150), gua = (i + 2) % 3 === 0;
            return <line key={i} x1={x0} y1={y0} x2={x} y2={y} vectorEffect="non-scaling-stroke"
              className={gua ? "stroke-[#283593] dark:stroke-[#9fa8da]" : "stroke-[#5c6bc0]/70 dark:stroke-[#c5cae9]/60"} strokeWidth={gua ? 1.8 : 1} strokeDasharray={gua ? "7 4" : "2 4"} />;
          })}
          {[0, 180].map((d) => { const [x0, y0] = ray(reading.faceDeg + d, 7), [x1, y1] = ray(reading.faceDeg + d, 150);
            return <line key={d} x1={x0} y1={y0} x2={x1} y2={y1} vectorEffect="non-scaling-stroke" className="stroke-[#a9781a] dark:stroke-[#c9a24a]" strokeWidth={2.2} />; })}
        </g>)}
        <g clipPath={split === "fan" ? `url(#${clipId})` : undefined}>
          {palaces.map((n) => {
            const p = byN[n], pts = shapeOf(n), isMark = mark?.palace === n;
            const fill = isMark ? "rgba(201,162,74,.32)" : p.tone === "good" ? "rgba(46,125,50,.13)" : p.tone === "bad" ? "rgba(198,40,40,.13)" : "rgba(255,255,255,.03)";
            const cls = (isMark ? "stroke-[#c9a24a] " : "stroke-[#7a5c12] dark:stroke-[#e0c070] ") + (adjusting ? "cursor-move" : "cursor-pointer");
            const sw = isMark ? 3.5 : selected === p.n ? 3 : 1.5, dash = isMark || selected === p.n ? undefined : "4 3";
            const on = { onPointerDown: (e: React.PointerEvent) => down(e, "move"), onClick: () => !adjusting && onSelect(p.n) };
            return pts ? <polygon key={n} points={poly(pts)} vectorEffect="non-scaling-stroke" fill={fill} className={cls} strokeWidth={sw} strokeDasharray={dash} {...on} />
              : <circle key={n} cx={cx} cy={cy} r={rCentre} vectorEffect="non-scaling-stroke" fill={fill === "rgba(255,255,255,.03)" ? "rgba(255,255,255,.55)" : fill} className={cls + " dark:fill-black/40"} strokeWidth={sw} strokeDasharray={dash} {...on} />;
          })}
        </g>
        {(placing?.kind === "que" ? COMPASS : que).map((n) => (
          <polygon key={"q" + n} data-que={que.includes(n) ? n : undefined} points={poly(shapeOf(n)!)} clipPath={`url(#${clipId})`} vectorEffect="non-scaling-stroke" className="pointer-events-none"
            fill={que.includes(n) ? "url(#que-hatch)" : "none"} stroke="#b3261e" strokeWidth={que.includes(n) ? 1.6 : 1} strokeDasharray={que.includes(n) ? undefined : "4 4"} />
        ))}
        {layers.wealth && reading.residents[who] && (
          <g clipPath={`url(#${clipId})`} className="pointer-events-none">
            {wealthSpots(reading.residents[who]).map((w) => (
              <polygon key={w.kind + w.m} points={poly([tj, ray(w.deg - 7.5, 160), ray(w.deg, 160), ray(w.deg + 7.5, 160)])} vectorEffect="non-scaling-stroke"
                fill={WEALTH_FILL[w.kind]} stroke={WEALTH_STROKE[w.kind]} strokeWidth={1.2} strokeDasharray={w.kind === "库" && w.own ? "4 3" : undefined} />
            ))}
          </g>
        )}
        {layers.dragon && reading.dragon.spots.length > 0 && (
          <g clipPath={`url(#${clipId})`} className="pointer-events-none">
            {reading.dragon.spots.map((d) => (
              <polygon key={d.mountain} points={poly([tj, ray(d.deg - 7.5, 160), ray(d.deg, 160), ray(d.deg + 7.5, 160)])} vectorEffect="non-scaling-stroke"
                fill={d.kind === "大金龍" ? "rgba(21,101,192,.30)" : "rgba(21,101,192,.15)"} stroke={d.ok ? "#1565c0" : "#9e9e9e"} strokeWidth={d.kind === "大金龍" ? 2 : 1.2} strokeDasharray={d.ok ? undefined : "4 3"} />
            ))}
          </g>
        )}
        {layers.gate && (
          <g clipPath={`url(#${clipId})`} className="pointer-events-none">
            {reading.chengMen.gates.filter((g) => g.ok).map((g) => (
              <polygon key={g.mountain} points={poly([tj, ray(g.deg - 7.5, 160), ray(g.deg, 160), ray(g.deg + 7.5, 160)])} vectorEffect="non-scaling-stroke"
                fill="rgba(0,131,143,.28)" stroke="#00838f" strokeWidth={1.8} strokeDasharray={g.houseFive ? "4 3" : undefined} />
            ))}
          </g>
        )}
        {split === "fan" && <polygon points={poly(C)} fill="none" vectorEffect="non-scaling-stroke" className="stroke-[#7a5c12] dark:stroke-[#e0c070] pointer-events-none" strokeWidth={1.5} />}
        {adjusting && (<g className="pointer-events-none">
          <line x1={C[0][0]} y1={C[0][1]} x2={C[2][0]} y2={C[2][1]} vectorEffect="non-scaling-stroke" className="stroke-[#c9a24a]" strokeWidth={1} />
          <line x1={C[1][0]} y1={C[1][1]} x2={C[3][0]} y2={C[3][1]} vectorEffect="non-scaling-stroke" className="stroke-[#c9a24a]" strokeWidth={1} />
        </g>)}
      </svg>
      {ring}
      {que.map((n) => <span key={"q" + n} data-lbl="2" className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] sm:text-[11px] font-bold rounded px-1.5 py-0.5 whitespace-nowrap shadow text-white bg-[#b3261e]"
        style={at(split === "grid" ? bil((place[n][0] + 0.5) / 3, (place[n][1] + 0.5) / 3) : ray(PAL_DEG[n], edge(PAL_DEG[n]) * 0.68))}>▨ {tr(`缺角·${DIR_ZH[n]}`, "Missing corner")}</span>)}
      {layers.wealth && reading.residents[who] && wealthSpots(reading.residents[who]).map((w, i) => (
        <span key={w.kind + w.m} data-lbl="2" className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] sm:text-[11px] font-bold rounded-full px-1.5 py-0.5 whitespace-nowrap shadow text-white"
          style={{ ...at(ray(w.deg, Math.min(edge(w.deg) * (0.62 + (i % 2) * 0.12), 44))), background: WEALTH_STROKE[w.kind], opacity: w.kind === "库" && w.own ? 0.6 : 1 }}>
          {tr(`${WEALTH_NAME[w.kind][0]}·${w.m}`, `${WEALTH_NAME[w.kind][1]} ${w.m}`)}</span>
      ))}
      {layers.dragon && reading.dragon.spots.map((d) => (
        <span key={d.mountain} data-lbl="2" className={"absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] sm:text-[11px] font-bold rounded-full px-1.5 py-0.5 whitespace-nowrap shadow " + (d.ok ? "bg-[#1565c0] text-white" : "bg-white/90 text-ink/60 dark:bg-black/70 dark:text-paper/60 line-through")}
          style={at(ray(d.deg, Math.min(edge(d.deg) * 0.93, 46)))}>{d.ok ? "💧" : ""}{tr(d.kind === "大金龍" ? `大金龙·${d.mountain}` : `小金龙·${d.mountain}`, `${d.kind === "大金龍" ? "Big" : "Small"} dragon ${d.mountain}`)}</span>
      ))}
      {layers.gate && reading.chengMen.gates.filter((g) => g.ok).map((g) => (
        <span key={g.mountain} data-lbl="2" className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] sm:text-[11px] font-bold rounded-full px-1.5 py-0.5 whitespace-nowrap shadow bg-[#00838f] text-white"
          style={at(ray(g.deg, Math.min(edge(g.deg) * 0.95, 47)))}>{tr(`城门·${g.mountain}`, `City gate ${g.mountain}`)}</span>
      ))}
      {(() => {
        const spots: { m: string; deg: number; zh: string; en: string; bg: string }[] = [];
        if (layers.longmen) {
          spots.push({ m: reading.longMen.kuChi.mountain, deg: reading.longMen.kuChi.deg, zh: `库池·${reading.longMen.kuChi.mountain}`, en: `Store ${reading.longMen.kuChi.mountain}`, bg: "bg-[#a87a05]" });
          reading.longMen.yao.forEach((y) => spots.push({ m: y.mountain, deg: y.deg, zh: `${y.kind === "正曜" ? "正曜煞" : y.kind}·${y.mountain}`, en: `Avoid ${y.mountain}`, bg: y.kind === "正曜" ? "bg-[#c62828]" : "bg-[#e57373]" }));
        }
        if (layers.wugui) {
          reading.wuGui.juMen.forEach((j) => spots.push({ m: j.mountain, deg: j.deg, zh: `巨门水·${j.mountain}`, en: `Money water ${j.mountain}`, bg: "bg-[#00838f]" }));
          reading.wuGui.dragon.forEach((d) => spots.push({ m: d.mountain, deg: d.deg, zh: `来龙·${d.mountain}`, en: `Backing ${d.mountain}`, bg: "bg-[#6d4c41]" }));
        }
        const seen: Record<string, number> = {};
        return spots.map((x, i) => { const k = (seen[x.m] = (seen[x.m] ?? -1) + 1); return (
          <span key={i} data-lbl="2" className={"absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none text-[10px] sm:text-[11px] font-bold rounded-full px-1.5 py-0.5 whitespace-nowrap shadow text-white " + x.bg}
            style={at(ray(x.deg, Math.min(edge(x.deg) * (0.93 - k * 0.13), 46 - k * 6)))}>{tr(x.zh, x.en)}</span>); });
      })()}
      {palaces.map((n) => {
        const p = byN[n], a = anchorsOf(n), ctr = a.centred ? " -translate-x-1/2 -translate-y-1/2" : "";
        return (
          <div key={n} className="pointer-events-none">
            <span data-lbl="1" className={"absolute text-[10px] sm:text-[11px] font-semibold text-ink bg-white/95 shadow-sm dark:text-paper dark:bg-black/80 dark:shadow-none rounded px-1 whitespace-nowrap" + ctr} style={at(a.name)}>{p.name}{p.dir === "中" ? "" : " " + p.dir}{layers.gate && n === reading.zhengLing.zheng && <span className="ml-1 rounded px-1 text-white bg-[#6d4c41]">{tr("正神·宜实", "solid")}</span>}{layers.gate && n === reading.zhengLing.ling && <span className="ml-1 rounded px-1 text-white bg-[#1565c0]">{tr("零神·宜水", "water")}</span>}{layers.longmen && reading.longMen.palaces.filter((x) => x.palace === n).map((x) => <span key={x.key} className={"ml-1 rounded px-1 text-white " + (x.want === "來" ? "bg-[#1565c0]" : "bg-[#757575]")}>{tr(LM_SHORT[x.key], x.key)}</span>)}{layers.naqi && n !== 5 && (reading.naQi.good.includes(n) ? <span className="ml-1 rounded px-1 text-white bg-[#2e7d32]">{tr("旺气·宜开", "good air")}</span> : <span className="ml-1 rounded px-1 bg-black/10 dark:bg-white/15 opacity-80">{tr("衰气·少开", "weak air")}</span>)}</span>
            {layers.sha && p.yearMarks.length > 0 && (
              <span data-lbl="2" className={"absolute flex flex-col gap-0.5 " + (a.centred ? "-translate-x-1/2 -translate-y-1/2 items-center" : "-translate-x-full items-end")} style={at(a.marks)}>{p.yearMarks.map((m) => <span key={m} className="text-[9px] sm:text-[10px] px-1 rounded-full bg-seal text-white whitespace-nowrap">{m}</span>)}</span>
            )}
            {(layers.stars || (layers.fix && !gone.includes(n) && p.remedies.length > 0) || yItems.some((x) => x.n === n)) && (
              <span data-star={n} className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={at(a.mid)}>
                {layers.stars && (<>
                  <span className="flex gap-1.5 sm:gap-3 text-xl sm:text-3xl font-extrabold leading-none [paint-order:stroke] [-webkit-text-stroke:3px_rgba(255,255,255,.85)] dark:[-webkit-text-stroke:3px_rgba(0,0,0,.7)]">
                    <span className={STRONG(p.mountainStrength) || EL_CLS[STAR_EL[p.mountain]]}>{p.mountain}</span>
                    <span className={STRONG(p.waterStrength) || EL_CLS[STAR_EL[p.water]]}>{p.water}</span>
                  </span>
                  <span className="text-[10px] sm:text-xs text-ink/80 mt-0.5 bg-white/90 dark:text-paper dark:bg-black/75 rounded px-1">{p.run}</span>
                </>)}
                {yItems.some((x) => x.n === n) && (
                  <span className="flex flex-row sm:flex-col items-center gap-0.5 mt-0.5 w-max">
                    {yItems.filter((x) => x.n === n).map((x) => <span key={x.item.t[0]} data-yitem={n} className="text-[10px] sm:text-[11px] leading-tight px-1.5 py-0.5 rounded-full font-bold whitespace-nowrap text-white bg-[#7d1f1f] ring-1 ring-white/70">{x.item.icon}<span className="hidden sm:inline"> {tr(x.item.t[0], x.item.t[1])}</span></span>)}
                  </span>
                )}
                {layers.fix && !gone.includes(n) && p.remedies.length > 0 && (
                  <span className="flex flex-wrap justify-center gap-0.5 mt-0.5 w-max" style={{ maxWidth: `${Math.max(60, a.width)}px` }}>
                    {p.remedies.map((rm, i) => (
                      <span key={i} className={"text-[9px] sm:text-[10px] leading-tight px-1 rounded font-semibold whitespace-nowrap text-white " + (rm.action === "催" ? "bg-[#2e7d32]" : "bg-[#b3261e]")}>
                        {tr(`${rm.scope === "year" ? "今年·" : ""}${rm.action}${rm.star} 用${rm.element}`, `${rm.scope === "year" ? "this year: " : ""}${rm.action === "催" ? "boost" : "calm"} ${rm.star}: ${rm.element}`)}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            )}
            {layers.year && <span title={BAD_YEAR.has(p.year) ? tr("凶的年星", "Unlucky year star") : tr("年星", "Year star")} className={"absolute w-5 h-5 sm:w-6 sm:h-6 rounded-full text-white ring-1 ring-white/70 " + (BAD_YEAR.has(p.year) ? "bg-[#d32f2f]" : "bg-[#6b2d5c]") + " text-[11px] sm:text-xs font-bold flex items-center justify-center " + (a.centred ? "-translate-x-1/2 -translate-y-1/2" : "-translate-x-full -translate-y-full")} style={at(a.year)}>{p.year}</span>}
            {layers.people && p.goodFor.length > 0 && <span className={"absolute text-[9px] sm:text-[10px] text-[#00695c] dark:text-[#80cbc4] font-semibold bg-white/95 dark:bg-black/80 rounded px-1 whitespace-nowrap " + (a.centred ? "-translate-x-1/2 -translate-y-1/2" : "-translate-y-full")} style={at(a.people)}>★ {p.goodFor.join("、")}</span>}
            {mark?.palace === n && <span className="absolute -translate-x-1/2 -translate-y-full text-[10px] sm:text-[11px] font-bold text-white bg-[#c9a24a] rounded-full px-2 py-0.5 whitespace-nowrap shadow" style={at(a.pin)}>📍 {tr(`${Number(mark.date.slice(5, 7))}/${Number(mark.date.slice(8))} 布局`, "Layout")}</span>}
          </div>
        );
      })}
      {(layers.marks || placing) && !adjusting && sel?.kind === "seat" && seats[sel.i] && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
          {openings.filter((o) => o.id && seats[sel.i].ops.includes(o.id)).map((o) => <line key={o.id} x1={seats[sel.i].x} y1={seats[sel.i].y} x2={o.x} y2={o.y} vectorEffect="non-scaling-stroke" stroke="#c9a24a" strokeWidth={2} strokeDasharray="5 3" />)}
        </svg>
      )}
      {(layers.marks || placing) && !adjusting && rooms.map((r, i) => {
        const pal = spotInfo(reading, overlay, r.x, r.y, split).palace, bad = roomChecks(reading, r, pal).some((c) => c.tone === "bad");
        return (
          <span key={"r" + i} data-obst role="button" tabIndex={0} onPointerDown={grab("room", i)}
            className={"absolute -translate-x-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold shadow whitespace-nowrap border " + (locked ? "cursor-pointer " : "cursor-grab ")
              + (bad ? "bg-[#fdecea] text-[#b71c1c] border-[#e57373] dark:bg-[#4a1c1c] dark:text-[#ffcdd2]" : "bg-white/95 text-ink border-black/15 dark:bg-black/80 dark:text-paper dark:border-white/20") + (sel?.kind === "room" && sel.i === i ? " outline outline-2 outline-[#c9a24a]" : "")}
            style={at([r.x, r.y])}>{ROOM_LABEL[r.t][0]} {tr(ROOM_LABEL[r.t][1], ROOM_LABEL[r.t][2])}</span>
        );
      })}
      {(layers.marks || placing) && !adjusting && seats.map((st, i) => (
        <span key={"s" + i} data-obst role="button" tabIndex={0} onPointerDown={grab("seat", i)} title={tr(SEAT_LABEL[st.t][1], SEAT_LABEL[st.t][2])}
          className={"absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-sm shadow bg-[#fff8e1] " + (locked ? "cursor-pointer" : "cursor-grab") + " border-2 border-[#c9a24a] dark:bg-[#3a2f12]" + (sel?.kind === "seat" && sel.i === i ? " outline outline-2 outline-offset-2 outline-[#c9a24a]" : "")}
          style={at([st.x, st.y])}>{SEAT_LABEL[st.t][0]}
          {st.f !== undefined && <span className="absolute inset-0 pointer-events-none" style={{ transform: `rotate(${st.f}deg)` }}><span className="absolute left-1/2 -top-3 -translate-x-1/2 text-[11px] leading-none text-[#a9781a] dark:text-[#f0c75e]">▲</span></span>}</span>
      ))}
      {(layers.naqi || layers.marks || placing) && !adjusting && openings.map((o, i) => {
        const inf = openingInfo(reading, overlay, o);
        const linked = linking && sel?.kind === "seat" && !!o.id && seats[sel.i]?.ops.includes(o.id);
        return (
          <span key={i} data-obst role="button" tabIndex={0} title={tr(`${o.k === "door" ? "门" : "窗"}：${inf.mountain}山 ${inf.deg}°`, `${o.k}: ${inf.deg}°`)}
            onPointerDown={grab("op", i)}
            className={"absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-0.5 rounded-full pl-0.5 pr-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold shadow whitespace-nowrap " + (locked ? "cursor-pointer " : "cursor-grab ")
              + (inf.good ? "bg-[#2e7d32] text-white" : "bg-[#757575] text-white") + (o.out ? "" : " ring-2 ring-dashed ring-white/80 opacity-85") + ((sel?.kind === "op" && sel.i === i) || linked ? " outline outline-2 outline-[#c9a24a]" : "") + (linking && !linked ? " opacity-60" : "")}
            style={at([o.x, o.y])}>
            <span className="text-sm leading-none">{o.k === "door" ? "🚪" : "🪟"}</span>{o.out ? "" : tr("内", "in")}{inf.palace}{inf.good ? tr("旺", "✓") : tr("衰", "✗")}
          </span>
        );
      })}
      {adjusting && (<>
        <span className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#c9a24a] ring-2 ring-white pointer-events-none" style={at(tj)} title={tr("太极（两条对角线的交点）", "Centre (where the diagonals cross)")} />
        {C.map((p, i) => (
          <span key={i} onPointerDown={(e) => down(e, i)} className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#c9a24a] border-2 border-white shadow cursor-grab flex items-center justify-center text-[10px] font-bold text-white" style={at(p)}>{i + 1}</span>
        ))}
      </>)}
    </div>,
  );
}

// 本命財位 / 祿位 / 大財庫 per resident (owner 2027-01-01 「把财位和财库也加到我的房子」; same rules as the 八字 財庫 tile,
// owner rulings 2026-12-30: pick 財位 OR 祿位, a safe or 聚寶盆, never water; place at the 大財庫 only if the chart has none)
function WealthCard({ reading, who, setWho, onShow, shown }: { reading: HouseReading; who: number; setWho: (n: number) => void; onShow: () => void; shown: boolean }) {
  const r = reading.residents[who];
  const dirOf = (m: string) => (MT.indexOf(m) >= 0 ? reading.palaces.find((p) => p.n === TRI_OF[m])?.dir ?? "" : "");
  const list = (ms: string[]) => ms.map((m) => `${m}（${dirOf(m)}）`).join("、");
  const own = r.wealth.ownVault.length > 0;
  return simplify(
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold">{tr("财位・禄位・大财库", "Money spots")}</p>
        {!shown && <button type="button" onClick={onShow} className="text-xs px-3 py-1 rounded-lg border border-[#a9781a] text-[#8a6d1f] dark:text-[#f0c75e]">{tr("在户型图上显示", "Show on plan")}</button>}
      </div>
      {reading.residents.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {reading.residents.map((x, i) => <button key={i} type="button" onClick={() => setWho(i)} className={"text-xs px-3 py-1 rounded-full border " + (i === who ? "bg-[#a9781a] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{x.name}</button>)}
        </div>
      )}
      <div className="mt-2 space-y-1.5 text-sm">
        <p><b className="text-[#a9781a] dark:text-[#f0c75e]">{tr("本命财位 · 帮钱进来", "Wealth spot · money coming in")}</b><br />{list(r.wealth.cai)}</p>
        <p><b className="text-[#2e7d32] dark:text-[#81c784]">{tr("本命禄位 · 引动福气", "Blessing spot · good fortune")}</b><br />{list([r.wealth.lu])}</p>
        <p className="text-xs opacity-80">{tr("财位或禄位选一个就好，放保险箱或聚宝盆；这里不是摆水的位置。", "Choose the wealth OR the blessing spot: a safe or a treasure bowl there; not a place for water.")}</p>
        <p><b className="text-[#c62828] dark:text-[#ef9a9a]">{tr("大财库 · 守住钱", "Vault · keeping money")}</b><br />{list(r.wealth.vaults.map((v) => v.branch))}</p>
        <p className="text-xs opacity-80">{own ? tr(`八字里已经有（${r.wealth.ownVault.join("、")}），不用再摆；这里保持整洁、不堆杂物就好。`, "Already in the birth chart: nothing to add; keep the spot tidy.") : tr(`八字里没有，可在那里放：${[...new Set(r.wealth.vaults.map((v) => v.object))].join("／")}。`, `Not in the birth chart: you can place ${[...new Set(r.wealth.vaults.map((v) => v.object))].join(" / ")} there.`)}</p>
        <p className="text-xs opacity-70">{tr("摆放地方要整洁，不要在厕所；钱财角落放保险箱或聚宝盆，要放水就看飞星（向星）。", "Keep the spot clean and not in a toilet; water goes by the flying stars, not here.")}</p>
      </div>
      <p className="text-[10px] opacity-40 mt-2">{tr(`術語：財位＝日主之財（${r.wealth.caiElement}）的24山；祿位＝日干祿；大財庫按日干（與八字全解的財庫卡同一規則）。`, "Terms: same rules as the 八字 vault tile.")}</p>
    </div>,
  );
}

// 房间检查 (owner 2027-01-01): each labelled room's palace and what the computed rules say; each 立極 point's own 三元納氣
function RoomCard({ reading, overlay, split, onPick }: { reading: HouseReading; overlay: HouseOverlay; split: Split; onPick: (s: Sel) => void }) {
  const rooms = overlay.rooms ?? [], seats = overlay.seats ?? [], ops = overlay.openings ?? [];
  const pn = (n: number) => reading.palaces.find((p) => p.n === n);
  const label = (n: number) => (n === 5 ? tr("中宫", "centre") : `${pn(n)?.name} ${pn(n)?.dir}`);
  const TONE: Record<Check["tone"], string> = { good: "text-[#2e7d32] dark:text-[#81c784]", warn: "text-[#b26a00] dark:text-[#ffcc80]", bad: "text-seal", info: "opacity-80" };
  const ICON: Record<Check["tone"], string> = { good: "✓", warn: "⚠", bad: "✗", info: "·" };
  if (!rooms.length && !seats.length) return simplify(
    <div className={card}>
      <p className="text-base font-semibold">{tr("房间检查", "Room check")}</p>
      <p className="text-sm mt-1 opacity-80">{tr("在户型图下面用「🏷 放房间」把客厅、主人房、卧室、厨房、厕所等标上去，这里就会按宅盘、金龙、财位、流年自动检查每个房间；再用「◎ 放立极点」标床头、书桌、灶头，并选它房间的门窗，就能看那个房间收到什么气。", "Label the rooms under the plan (living room, bedrooms, kitchen, toilet…) and each one is checked against the chart, dragon lines, money spots and this year; add spots (bed, desk, stove) and pick their doors/windows to see each room's air.")}</p>
    </div>,
  );
  return simplify(
    <div className={card}>
      <p className="text-base font-semibold">{tr("房间检查", "Room check")}</p>
      <div className="mt-2 space-y-2">
        {rooms.map((r, i) => {
          const pal = spotInfo(reading, overlay, r.x, r.y, split).palace;
          return (
            <button key={"r" + i} type="button" onClick={() => onPick({ kind: "room", i })} className="block w-full text-left rounded-lg px-2.5 py-1.5 bg-paper dark:bg-ink text-sm">
              <b>{ROOM_LABEL[r.t][0]} {tr(ROOM_LABEL[r.t][1], ROOM_LABEL[r.t][2])}</b><span className="opacity-60"> · {label(pal)}</span>
              {roomChecks(reading, r, pal).map((c, k) => <span key={k} className={"block " + TONE[c.tone]}>{ICON[c.tone]} {tr(c.zh, c.en)}</span>)}
            </button>
          );
        })}
        {seats.map((st, i) => {
          const pal = spotInfo(reading, overlay, st.x, st.y, split).palace;
          const mine = ops.filter((o) => o.id && st.ops.includes(o.id)).map((o) => ({ o, ...seatView(reading, overlay, st, o) }));
          const outer = mine.filter((x) => x.o.out);
          const p = pn(pal);
          return (
            <button key={"s" + i} type="button" onClick={() => onPick({ kind: "seat", i })} className="block w-full text-left rounded-lg px-2.5 py-1.5 bg-[#c9a24a]/10 dark:bg-white/5 text-sm">
              <b>◎ {SEAT_LABEL[st.t][0]} {tr(SEAT_LABEL[st.t][1], SEAT_LABEL[st.t][2])}</b><span className="opacity-60"> · {label(pal)}</span>
              {st.t === "bed" && p && p.goodFor.length > 0 && <span className={"block " + TONE.good}>✓ {tr(`对 ${p.goodFor.join("、")} 是吉方。`, `A good direction for ${p.goodFor.join(", ")}.`)}</span>}
              {mine.length === 0 && <span className="block text-xs opacity-70">{tr("还没选这个房间的门窗：点它，再按「选这个房间的门窗」。", "No doors/windows picked yet: tap it, then \"Pick this room's doors/windows\".")}</span>}
              {mine.map((x, k) => (
                <span key={k} className={"block " + (x.good ? TONE.good : TONE.warn)}>
                  {x.o.k === "door" ? "🚪" : "🪟"} {tr(`${x.o.out ? "通屋外" : "通屋里"}，从这里看在${pn(x.palace)?.name} ${pn(x.palace)?.dir}（${x.deg}°）→ ${x.good ? "收到旺气" : "收到衰气"} ${x.palace}`, `${x.o.out ? "outside" : "inside"}, ${x.deg}° → ${x.good ? "good" : "weak"} air ${x.palace}`)}
                </span>
              ))}
              {mine.length > 0 && (
                <span className="block text-xs mt-0.5">
                  {outer.length
                    ? (outer.every((x) => x.good) ? tr("这个位置收到的外气都是旺气，很好。", "All outer air here is good.") : outer.some((x) => x.good) ? tr("外气有旺有衰：衰气那边的门窗少开。", "Mixed outer air: keep the weak-side openings closed more.") : tr("外气都是衰气：那边的门窗少开，或把位置挪一挪（床头、书桌转个方向）。", "All outer air is weak: open those less, or move the spot."))
                    : tr("这个房间只收到内气（门通屋里）：影响家庭、婚姻，力量比外气小。", "Only inner air (doors to other rooms): family matters, weaker than outer air.")}
                </span>
              )}
              {mine.some((x) => x.o.k === "door") && st.f === undefined && <span className="block text-xs opacity-70">{tr("要看龙过堂／虎过堂：点它，再按「朝向」把箭头转到人面对的方向（床＝脚那头；书桌、沙发＝坐着看出去；灶、神台＝它的正面）。", "To check which side the door is on: tap it and turn its arrow to the way the person faces.")}</span>}
              {seatGuoTang(st, ops).map((g, k) => (
                <span key={"g" + k} className={"block " + (g.kind === "龙" ? TONE.good : g.kind === "front" ? TONE.info : TONE.warn)}>
                  {g.kind === "龙" ? "✓" : g.kind === "front" ? "·" : "⚠"} 🚪 {tr(...(g.kind === "龙" || g.kind === "虎" ? GT_TEXT[st.t][g.kind] : GT_OTHER[g.kind]))}
                </span>
              ))}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] opacity-40 mt-2">{tr("術語：房间按当前分宫归宫（九宫格按格子，八卦扇形按太极罗盘方位）；检查用宅盘星组（讲义 pp.140-152）、金龙（睡房不放水）、财位（不在厕所）、流年、八宅吉方；立极点按三元纳气（顶级理气 pp.8, 12-14）；龍過堂／虎過堂＝從立極點看出去，門在右（開虎門）則左牆長為龍過堂（一眼斷 pp.226-227, 236-237, 260, 270-271, 282-283）。", "Terms: palace by bearing from the centre; checks from the chart's star pairs, dragon, money spots, year, 八宅; spots by 三元納氣.")}</p>
    </div>,
  );
}

// 龍門八局 + 五鬼運財 (owner 2027-01-01; worker lib/longMen.ts)
function LongMenCard({ reading, onShow, shown }: { reading: HouseReading; onShow: () => void; shown: boolean }) {
  const l = reading.longMen;
  const come = l.palaces.filter((x) => x.want === "來"), go = l.palaces.filter((x) => x.want === "去");
  return simplify(
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold">{tr("龙门八局 · 水从哪里来、往哪里去", "Dragon gate: where water should come from and go")}</p>
        {!shown && <button type="button" onClick={onShow} className="text-xs px-3 py-1 rounded-lg border border-[#1565c0] text-[#1565c0] dark:text-[#90caf9] dark:border-[#90caf9]">{tr("在户型图上显示", "Show on plan")}</button>}
      </div>
      <p className="text-sm mt-1">{tr(`按你家坐${l.sit}来看（不随运变）。屋外的水、路、走廊从好的方向「来」，从该走的方向「去」，屋里可以在好的方向放水或聚宝盆：`, `Based on the sitting direction (${l.sit}); it does not change with the period. Water, roads and corridors should come in from the good sides and leave by the right ones:`)}</p>
      <div className="mt-2 space-y-1 text-sm">
        {come.map((x) => (
          <div key={x.key} className="rounded-lg px-2.5 py-1.5 bg-[#1565c0]/8 dark:bg-white/5">
            <b className="text-[#1565c0] dark:text-[#90caf9]">{tr(LM_SHORT[x.key], x.key)}</b> · {x.name} {x.dir}
            <span className="block">{x.zh}</span>
            {x.houseFive && <span className="block text-seal text-xs">{tr("宅盘这一宫有五黄：屋里不要放水，屋外来水就好。", "The house chart has a 5 here: no water indoors; water outside is fine.")}</span>}
          </div>
        ))}
        {go.map((x) => (
          <div key={x.key} className="rounded-lg px-2.5 py-1.5 bg-paper dark:bg-ink">
            <b className="opacity-80">{tr(LM_SHORT[x.key], x.key)}</b> · {x.name} {x.dir}
            <span className="block">{x.zh}</span>
          </div>
        ))}
      </div>
      <p className="text-sm mt-2"><b className="text-[#a87a05] dark:text-[#f0c75e]">{tr("库池", "Money store")}</b>：{tr(`${l.kuChi.mountain}山（${l.kuChi.deg}°）。可以放聚宝盆（米、五谷、水晶、钱币），放水力量更强。`, `${l.kuChi.mountain} (${l.kuChi.deg}°): a treasure bowl (rice, grains, crystals, coins) there; water is stronger still.`)}</p>
      <p className="text-sm mt-1"><b>{tr("水口", "Outlet")}</b>：{tr(`水（排水、走出去的路）最好从 ${l.shuiKou.map((k) => k.mountain).join("、")} 这一带流走。`, `Water and the way out should leave around ${l.shuiKou.map((k) => k.mountain).join(", ")}.`)}</p>
      <p className="text-sm mt-1"><b className="text-seal">{tr("曜煞", "Sharp-object sides")}</b>：{tr(`${l.yao.map((y) => `${y.kind}${y.mountain}`).join("、")}。这些方向不要有尖角、高压电缆、塔、枯木、树根雕或怪怪的东西；正曜最要紧。`, `${l.yao.map((y) => y.mountain).join(", ")}: nothing sharp, high cables, towers, dead wood or odd carvings on these sides.`)}</p>
      <p className="text-xs opacity-70 mt-2">{tr("不可能每个位置都放水：先按宅盘（飞星）定，再挑重叠最多的位置（例如后天水又是零神或金龙），房间不适合就不要硬放。", "You can't put water everywhere: the flying-star chart comes first, then pick the spot where several good things overlap; skip rooms that don't suit water.")}</p>
      <p className="text-[10px] opacity-40 mt-2">{tr(`術語：龍門八局 坐${PALACE_ZH[l.sitPalace]}：${l.palaces.map((x) => `${x.key}${x.name}`).join("、")}；庫池${l.kuChi.mountain}；水口${l.shuiKou.map((k) => k.mountain).join("")}（頂級理氣 pp.18-25）。`, "Terms: 龍門八局 (頂級理氣 pp.18-25).")}</p>
    </div>,
  );
}

function WuGuiCard({ reading, onShow, shown }: { reading: HouseReading; onShow: () => void; shown: boolean }) {
  const w = reading.wuGui;
  return simplify(
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold">{tr("五鬼运财", "Five-ghost wealth")}</p>
        {!shown && <button type="button" onClick={onShow} className="text-xs px-3 py-1 rounded-lg border border-[#00838f] text-[#00838f] dark:text-[#80deea] dark:border-[#80deea]">{tr("在户型图上显示", "Show on plan")}</button>}
      </div>
      <p className="text-sm mt-1">{tr(`按你家的${w.face}向来看（不随运变）：`, `For your ${w.face} facing (does not change with the period):`)}</p>
      <div className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg px-2.5 py-1.5 bg-[#00838f]/10 dark:bg-white/5">
          <b className="text-[#00838f] dark:text-[#80deea]">{tr("巨门财水", "Money water")} · {w.juMen.map((m) => m.mountain).join("、")}</b>
          <span className="block text-xs">{tr("摆水：路、走廊、电梯或大门从这些方向「来」就等于有水；屋里可以在这几条线上放会流动的水景或鱼缸（不放睡房）。水只许来，不许从这里流走，流走反而破财。", "Water: a road, corridor, lift or front door coming in from these lines counts as water; indoors, a flowing water feature or fish tank on them (not in a bedroom). Water must come in here, never drain out.")}</span>
        </div>
        <div className="rounded-lg px-2.5 py-1.5 bg-[#6d4c41]/10 dark:bg-white/5">
          <b className="text-[#6d4c41] dark:text-[#d7b77f]">{tr("五鬼来龙", "Backing")} · {w.dragon.map((m) => m.mountain).join("、")}</b>
          <span className="block text-xs">{tr("摆灯或灶：这边屋外有较高的楼或山（约两三百尺内）最强；没有的话，屋里在这条线做灶，或放一盏会发热的灯（电视、微波炉不算；睡觉时可关）。只收到巨门水算「半局」，也有帮助。", "Light or stove: a taller building or hill on this side outside is strongest; otherwise a stove on this line, or a lamp that gives off heat (a TV or microwave does not count; switch it off at night). Money water alone is a half pattern, still helpful.")}</span>
        </div>
      </div>
      <p className="text-xs opacity-70 mt-2">{tr("两个位置各自从房子中心量，不用互相对齐。避开宅盘有五黄的宫（水和灯都不放，火会生旺五黄）。在商场、公寓里，看电梯、走廊从哪个方向过来最准。先照宅盘飞星布，能收到巨门水是加分。也可以用一个房间的小太极（例如书桌），力量减半。", "Each spot is measured from the home's centre on its own; they don't need to line up. Skip any palace with a 5 in the house chart (no water and no lamp there: fire feeds the 5). In malls and condos, go by where the lift and corridor come from. The flying-star chart comes first; money water is an extra. A single room (e.g. from a desk) works too, at half strength.")}</p>
      <p className="text-[10px] opacity-40 mt-2">{tr(`術語：五鬼運財 納甲 ${w.group}卦（${w.pairName}）：立五鬼向收巨門水；巨門${w.juMen.map((m) => m.mountain).join("")}，來龍${w.dragon.map((m) => m.mountain).join("")}（五鬼運財講義 pp.3-9，九星龍水法之運用；來龍＝山、灶或熱燈，巨門＝水或門，避二黑五黃：五鬼運財錄音 1-2；頂級理氣 pp.55-60）。`, "Terms: 五鬼運財 (handout pp.3-9; recordings 1-2).")}</p>
    </div>,
  );
}

// 三元納氣 (owner 2027-01-01; worker lib/naQi.ts)
function NaQiCard({ reading, overlay, onShow, shown }: { reading: HouseReading; overlay: HouseOverlay; onShow: () => void; shown: boolean }) {
  const q = reading.naQi;
  const ops = (overlay.openings ?? []).map((o) => ({ o, ...openingInfo(reading, overlay, o) }));
  const outer = ops.filter((x) => x.o.out);
  const dragons = q.pairs.filter(([a, b]) => outer.some((x) => x.palace === a) && outer.some((x) => x.palace === b));
  let nd = 0, nw = 0;
  const pn = (n: number) => reading.palaces.find((p) => p.n === n);
  const label = (n: number) => `${pn(n)?.name} ${pn(n)?.dir}`;
  return simplify(
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold">{tr("三元纳气 · 门窗收什么气", "Air intake · what your doors and windows let in")}</p>
        {!shown && <button type="button" onClick={onShow} className="text-xs px-3 py-1 rounded-lg border border-[#2e7d32] text-[#2e7d32] dark:text-[#81c784] dark:border-[#81c784]">{tr("在户型图上显示", "Show on plan")}</button>}
      </div>
      <p className="text-sm mt-1">{tr(`门和窗就是房子吸气的口。现在是${q.period}运（${q.yuan}），从哪个方向进来的气决定好坏：`, `Doors and windows are how a home breathes. In period ${q.period}, the direction the air comes from decides whether it helps:`)}</p>
      <div className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg px-2.5 py-1.5 bg-[#2e7d32]/10 dark:bg-white/5">
          <b className="text-[#2e7d32] dark:text-[#81c784]">{tr("旺气方：门窗宜开", "Good side: open up")}</b>
          <span className="block text-xs opacity-70">{tr("这些方向不宜放水（水会挡住好气）。", "No water on these sides (it blocks the good air).")}</span>
          {q.dirs.filter((d) => d.good).map((d) => <span key={d.palace} className="block mt-0.5"><b>{label(d.palace)}</b>：{d.goodZh}</span>)}
        </div>
        <div className="rounded-lg px-2.5 py-1.5 bg-paper dark:bg-ink">
          <b className="opacity-80">{tr("衰气方：门窗少开", "Weak side: keep it closed")}</b>
          <span className="block text-xs opacity-70">{tr("三元纳气主要用气，不靠放水：这边的门窗少开就好。失运方见水不忌，要不要放水看宅盘和其他布局。", "This method works with air, not water: just open these less. Water is not harmful here, but whether to add any depends on the house chart and the other layouts.")}</span>
          {q.dirs.filter((d) => !d.good).map((d) => <span key={d.palace} className="block mt-0.5"><b>{label(d.palace)}</b>：{tr("进气多了容易有", "Too much air from here brings ")}{d.badZh}</span>)}
        </div>
      </div>
      {ops.length > 0 && (
        <div className="mt-3 rounded-lg border border-black/10 dark:border-white/10 px-2.5 py-2 text-sm">
          <b>{tr("你家的门窗（从房子中心看）", "Your doors and windows (seen from the house centre)")}</b>
          {ops.map((x, i) => { const n = x.o.k === "door" ? ++nd : ++nw; return (
            <span key={i} className="block mt-0.5">
              {x.o.k === "door" ? "🚪" : "🪟"} {tr(`${x.o.k === "door" ? "门" : "窗"}${n}（${x.o.out ? "通屋外·外气" : "通屋里·内气"}）`, `${x.o.k === "door" ? "Door" : "Window"} ${n} (${x.o.out ? "outside" : "inside"})`)}：{label(x.palace)}，{x.mountain}{tr("山", "")} {x.deg}° →{" "}
              <b className={x.good ? "text-[#2e7d32] dark:text-[#81c784]" : "opacity-70"}>{x.good ? tr(`收到旺气 ${x.palace}`, `good air ${x.palace}`) : tr(`收到衰气 ${x.palace}`, `weak air ${x.palace}`)}</b>
            </span>); })}
          <span className="block mt-1.5 text-xs">
            {dragons.length > 0
              ? <b className="text-[#2e7d32] dark:text-[#81c784]">{tr(`✓ 有双龙之气：${dragons.map(([a, b]) => `${label(a)} + ${label(b)}`).join("、")}，好上加好。`, "✓ Double dragon: two good directions at once.")}</b>
              : tr("还没有双龙之气（通屋外的门窗同时在一对旺气方向）。", "No double dragon yet (outside openings on both of a good pair).")}
            {outer.some((x) => !x.good) && <span className="block">{tr("通屋外又在衰气方的门窗：平时少开，多开旺气方的。", "Outside openings on the weak side: keep them closed more, open the good-side ones.")}</span>}
            {outer.length === 0 && <span className="block">{tr("还没有标「通屋外」的门窗：外气力量最大，记得标大门和外窗。", "No outside openings marked yet: outer air matters most, mark the front door and outer windows.")}</span>}
          </span>
        </div>
      )}
      {ops.length === 0 && <p className="text-xs mt-2 rounded-lg bg-[#2e7d32]/8 dark:bg-white/5 px-2.5 py-1.5">{tr("在户型图下面按「🚪 放门」「🪟 放窗」，把门窗标在图上，就会自动算出每个门窗收到什么气。", "Use \"Add door\" / \"Add window\" under the plan to mark them; each one's air is worked out automatically.")}</p>}
      <p className="text-sm mt-2"><b>{tr("双龙之气", "Double dragon")}</b>：{tr(`门和窗（或两个窗）同时收到 ${q.pairs.map(([a, b]) => `${label(a)} + ${label(b)}`).join("，或 ")} 的气，好上加好。`, `A door and a window (or two windows) taking in ${q.pairs.map(([a, b]) => `${pn(a)?.dir} + ${pn(b)?.dir}`).join(" or ")} at the same time is extra good.`)}</p>
      <p className="text-xs font-semibold mt-2">{tr("怎么看每个房间：", "How to check a room:")}</p>
      <ul className="list-disc pl-5 text-xs opacity-80 mt-0.5 space-y-0.5">
        <li>{tr("整间房子：站在房子中心看大门和窗户在哪个方向。", "Whole home: stand at the centre and see which direction the front door and windows are.")}</li>
        <li>{tr("一个房间：站在人常待的位置——床（心口的位置）、书桌、沙发主位、神像、灶头——看门窗落在哪个方向，就收那个方向的气。", "One room: stand where the person stays (bed at the heart, desk, main sofa seat, altar statue, stove); the direction of its door or window is the air it takes in.")}</li>
        <li>{tr("通到屋外的门窗收「外气」：影响事业和钱财，力量大很多；通到屋里的房门收「内气」：影响家庭和婚姻。两种都影响健康。", "Doors and windows to the outside take in \"outer air\" (career and money, much stronger); doors to other rooms take in \"inner air\" (family and marriage). Both affect health.")}</li>
        <li>{tr("想旺财，要收到旺的外气；只收到内气帮助不大。", "For money, it's the good outer air that counts; inner air alone does little.")}</li>
      </ul>
      <p className="text-[10px] opacity-40 mt-2">{tr(`術語：三元納氣，${q.yuan}${q.good.join("")}得運、${q.bad.join("")}失運；得運方進氣吉、見水凶，失運方見水吉；雙龍之氣 ${q.pairs.map((p) => p.join("+")).join("、")}（頂級理氣 pp.4-17）。`, "Terms: 三元納氣 (頂級理氣 pp.4-17).")}</p>
    </div>,
  );
}

// 城門訣 + 正零神 (owner 2027-01-01; worker lib/chengMen.ts)
function GateCard({ reading, onShow, shown }: { reading: HouseReading; onShow: () => void; shown: boolean }) {
  const c = reading.chengMen, z = reading.zhengLing;
  const pn = (n: number) => reading.palaces.find((p) => p.n === n);
  const any = c.gates.some((g) => g.ok);
  return simplify(
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold">{tr("城门诀 · 正零神", "City gate & water/solid sides")}</p>
        {!shown && <button type="button" onClick={onShow} className="text-xs px-3 py-1 rounded-lg border border-[#00838f] text-[#00838f] dark:text-[#80deea] dark:border-[#80deea]">{tr("在户型图上显示", "Show on plan")}</button>}
      </div>
      <p className="text-sm mt-1">{tr(`城门是大门两旁的两个方位，可以用来收旺气进屋。${c.period}运按你家的${c.face}向来看：`, `The "city gates" are the two directions beside your facing; one of them can bring this period's good energy in. For your ${c.face} facing in period ${c.period}:`)}</p>
      <div className="mt-2 space-y-1.5">
        {c.gates.map((g) => (
          <div key={g.palace} className={"rounded-lg px-2.5 py-1.5 text-sm " + (g.ok ? "bg-[#00838f]/10 dark:bg-white/5" : "bg-paper dark:bg-ink opacity-75")}>
            <b className={g.ok ? "text-[#00838f] dark:text-[#80deea]" : ""}>{g.name} {g.dir}</b>
            <span className="opacity-60"> （{tr(g.kind, g.kind === "正格" ? "main" : "side")}）</span>
            <span className="block">{g.ok
              ? tr(`可以用：在${g.mountain}山（${g.deg}°）这一条线上放水、开门，或开外面的铁门收气，${c.period}运期间都旺财。`, `Usable: water, a door or an outer gate on the ${g.mountain} line (${g.deg}°) brings in wealth for this whole period.`)
              : tr("这一运不旺，不用在这边特意放水或开门。", "Not active this period: no need for water or a door here.")}</span>
            {g.ok && g.palace === z.zheng && <span className="block text-xs text-[#6d4c41] dark:text-[#d7b77f]">{tr("这一宫也是正神方（宜实）：用门或外门收气就好，不要放水。", "This is also the solid side: use a door or gate here, not water.")}</span>}
            {g.ok && g.houseFive && <span className="block text-seal text-xs">{tr("宅盘这一宫有五黄：不宜放水，用门窗收气就好。", "The house chart has a 5 here: no water, just a door or window.")}</span>}
            {g.ok && g.palace !== z.zheng && !g.houseFive && reading.naQi.good.includes(g.palace) && <span className="block text-xs text-[#6d4c41] dark:text-[#d7b77f]">{tr("这一宫是三元纳气的旺气方（当运方进气吉、见水则凶）：只用门窗收气，不放水。", "This side takes in this period's good air: use a door or window here, not water.")}</span>}
            {g.ok && g.yearFive && <span className="block text-seal text-xs">{tr("今年五黄飞到这里：今年先不要动工，明年立春后再做。", "This year's 5 is here: wait until after next 立春 to build anything.")}</span>}
          </div>
        ))}
      </div>
      {!any && <p className="text-xs opacity-70 mt-1">{tr("这一运两边的城门都不旺，按宅盘和金龙布局就好。", "Neither gate is active this period; follow the house chart and the golden dragon instead.")}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg px-2.5 py-1.5 bg-[#6d4c41]/10 dark:bg-white/5">
          <b className="text-[#6d4c41] dark:text-[#d7b77f]">{tr("正神", "Solid side")} · {pn(z.zheng)?.name} {pn(z.zheng)?.dir}</b>
          <span className="block text-xs">{tr("宜高、宜实：高楼、大柜、墙、靠山在这边好；不宜放水。", "Tall and solid here (buildings, tall cabinets, walls); no water.")}</span>
        </div>
        <div className="rounded-lg px-2.5 py-1.5 bg-[#1565c0]/10 dark:bg-white/5">
          <b className="text-[#1565c0] dark:text-[#90caf9]">{tr("零神", "Water side")} · {pn(z.ling)?.name} {pn(z.ling)?.dir}</b>
          <span className="block text-xs">{tr("宜水、宜空：鱼缸、水景、路、空地、常开的门窗在这边好。", "Water and open space here (fish tank, water feature, road, open ground, open doors).")}</span>
        </div>
      </div>
      <p className="text-xs opacity-70 mt-1">{tr(`放错了（正神见水、零神堆高）反而不好。大门的位置还是先看宅盘，城门只是加分。`, `Getting it backwards (water on the solid side) hurts. The front door is still chosen by the house chart first; the gate only adds to it.`)}</p>
      <p className="text-[10px] opacity-40 mt-2">{tr(`術語：城門訣 ${c.yuan}：${c.gates.map((g) => `${g.name}運星${g.star}${g.forward ? "順" : "逆"}飛，${g.lands}到${g.name}${g.ok ? "＝旺星到城門" : ""}`).join("；")}（理氣班 pp.176-183）；正零神：${z.period}運 正神${pn(z.zheng)?.name}、零神${pn(z.ling)?.name}（九運創富 pp.127-129）。`, "Terms: 城門訣 (pp.176-183); 正零神 (pp.127-129).")}</p>
    </div>,
  );
}

// 九运大金龙 (owner 2027-01-01; worker lib/goldenDragon.ts): where the period's 金龍 lines fall in this home and how to use them.
function DragonCard({ reading, onShow, shown }: { reading: HouseReading; onShow: () => void; shown: boolean }) {
  const d = reading.dragon;
  return simplify(
    <div className={card}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-base font-semibold">{tr(`${d.period}运大金龙`, `Golden dragon, period ${d.period}`)}</p>
        {!shown && d.spots.length > 0 && <button type="button" onClick={onShow} className="text-xs px-3 py-1 rounded-lg border border-[#1565c0] text-[#1565c0] dark:text-[#90caf9] dark:border-[#90caf9]">{tr("在户型图上显示", "Show on plan")}</button>}
      </div>
      <p className="text-sm mt-1">{tr(`现在这一运的旺财之气（金龙）在${d.name}宫（${d.dir}）。用水或纳气把它引进屋里，主财，可以用整个${d.period}运（二十年）。`, `This period's wealth energy (the golden dragon) sits in the ${d.dir}. Bringing it in with water or fresh air supports money for the whole period (20 years).`)}</p>
      {d.spots.length > 0 ? (
        <div className="mt-2 space-y-1.5">
          {d.spots.map((s) => (
            <div key={s.mountain} className={"rounded-lg px-2.5 py-1.5 text-sm " + (s.ok ? "bg-[#1565c0]/8 dark:bg-white/5" : "bg-paper dark:bg-ink opacity-80")}>
              <b className={s.ok ? "text-[#1565c0] dark:text-[#90caf9]" : ""}>{tr(s.kind === "大金龍" ? "大金龙" : "小金龙", s.kind === "大金龍" ? "Big dragon" : "Small dragon")} · {s.mountain}{tr("山", "")}</b>
              <span className="opacity-60"> （{s.name} {s.dir}，{s.deg}°）</span>
              <span className="block">{tr(s.noteZh, s.noteEn)}</span>
            </div>
          ))}
          <p className="text-xs opacity-70 mt-1">{tr("子山最旺；卯、巳、未是小金龙，收到哪一条都好。放水的那一条，对面（例如子对午）最好比较实、比较安静。", "子 is the strongest; 卯, 巳 and 未 are smaller dragons, any one helps. Opposite the water side (e.g. 午 opposite 子) should be quieter and more solid.")}</p>
        </div>
      ) : (
        <p className="text-xs opacity-60 mt-2">{tr("课程只给了九运每一条金龙线；这一运只显示宫位。", "The course gives the exact lines only for period 9; here only the palace is shown.")}</p>
      )}
      <ul className="list-disc pl-5 text-xs opacity-80 mt-2 space-y-0.5">
        <li>{tr("大门或常开的窗正好在金龙线上，就已经收到了。", "A front door or window that is often open on a dragon line already takes it in.")}</li>
        <li>{tr("不要放在睡房；不要为了收金龙把屋子弄暗、封起来（先看屋子外形）。", "Not in a bedroom; never make the home dark or closed up just to catch it.")}</li>
        <li>{tr("放水用活水、保持干净；开始的那天最好择日（可用「择日」页）。", "Use living, clean water; pick a good day to start (see the date-selection page).")}</li>
      </ul>
      <p className="text-[10px] opacity-40 mt-2">{tr(`術語：玄空六法 金龍訣：${d.period}入中${d.period % 2 ? "順" : "逆"}飛，五到${d.name}＝大金龍；九運 子＝大金龍，卯巳未＝小金龍（頂級理氣 pp.222-225；九運創富 pp.147-151；作業參考 p.19）。`, `Terms: 玄空六法 金龍訣 (pp.222-225).`)}</p>
    </div>,
  );
}

// 布局总览 (owner 2027-01-01: 「不是每个布局都适合每个家。如果这家不行，可以清楚标记吗？」). Each 布局 gets ✅ / ⚠ / ✖ / ❓ for THIS home from
// what is already computed (宅盘 5, 城門 usable, 金龍 spots, rooms, doors/windows) plus two questions about the outside. Course rules used:
// 五鬼運財 講義 p.3 (巨門水 只許來不許去: water leaving there takes the money away), p.6 (陽宅 needs the street's approach);
// 龍門八局 頂級理氣 pp.18-25 (來 palaces vs 天劫 = water out); 城門 理氣班 pp.176-183; 金龍 Day 2 PM-2 (not in a bedroom, no water on 5);
// 正零神 九運創富 pp.127-129 (正神 no water); 三元納氣 頂級理氣 pp.4-17 (得運 side: open, no water). The water-spot ranking is 本站综合.
export type Fit = "ok" | "part" | "no" | "ask";
export const FIT_ICON: Record<Fit, string> = { ok: "✅", part: "⚠️", no: "❌", ask: "❓" };
const FIT_CLS: Record<Fit, string> = {
  ok: "border-[#2e7d32]/40 bg-[#2e7d32]/8", part: "border-[#c9a24a]/50 bg-[#c9a24a]/10",
  no: "border-black/10 dark:border-white/10 bg-paper dark:bg-ink opacity-80", ask: "border-[#1565c0]/40 bg-[#1565c0]/8",
};
export const FIT_WORD: Record<Fit, [string, string]> = { ok: ["适合", "Fits"], part: ["部分适合", "Partly"], no: ["这家用不上", "Not for this home"], ask: ["要先回答", "Answer first"] };
export interface FitRow { key: string; title: [string, string]; fit: Fit; lines: [string, string][]; layer?: keyof Layers }

/** 布局总览 rows for one home (also used by the 风水报告, so the report says exactly what the page says). */
export function computeFit(reading: HouseReading, overlay: HouseOverlay, split: Split, env: HouseEnv, que: number[] = env.que ?? []) {
  const pal = (n: number) => reading.palaces.find((p) => p.n === n);
  const pname = (n: number) => `${pal(n)?.name ?? PALACE_ZH[n]} ${pal(n)?.dir ?? ""}`.trim();
  const five = (n: number) => { const p = pal(n); return !!p && (p.mountain === 5 || p.water === 5); };
  /** a strong 山星 wants 山 (solid), not water: water there hurts health and family (山星下水; the 宅盘 remedy says 不要放水 too) */
  // …except when the 向星 there is strong too (双星): then the course wants water AND a 山 there (理氣班 pp.104-105)
  const strong = (s?: string) => s === "旺" || s === "生";
  const mtStrong = (n: number) => { const p = pal(n); return !!p && n !== 5 && strong(p.mountainStrength) && !strong(p.waterStrength); };
  const rooms = (overlay.rooms ?? []).map((r) => ({ r, palace: spotInfo(reading, overlay, r.x, r.y, split).palace }));
  const roomsIn = (n: number) => rooms.filter((x) => x.palace === n).map((x) => x.r.t);
  /** 缺角 with no room there / a weak star that water feeds: the same two reasons 「今年一图」 uses, so both pages agree (owner 2027-01-02) */
  const missing = missingAt(reading, [overlay], split, [que]), gone = (n: number) => missing.includes(n);
  const shy = (n: number) => !!pal(n)?.remedies.some((m) => m.action === "化" && m.scope === "long" && m.avoid === "水");
  const GONE = "这一方缺角，屋里没有地方放", SHY = "这里有颗弱星怕水";
  const ops = (overlay.openings ?? []).map((o) => ({ o, ...openingInfo(reading, overlay, o) }));
  const opOn = (mt: string) => ops.find((x) => x.mountain === mt);
  const opWord = (x: { o: HouseOpening }): [string, string] => (x.o.k === "door" ? ["门", "door"] : ["窗", "window"]);
  const z = reading.zhengLing, q = reading.naQi;
  const rows: FitRow[] = [];
  // 用意・好处 per 布局 (owner 2027-01-01 「请清楚解释每个布局的用意和好处」), own words after the 理气 handouts and recordings.
  const WHY: Record<string, [string, string]> = {
    dragon: ["用意：九运里气最旺的几条线（五黄帝星所到的方向）。好处：在这条线放活水或常开门窗，把整个九运的旺气带进家，主要催财运和做事的动力。", "Purpose: the strongest lines of this 20-year period. Benefit: living water or an open window there brings the period's best energy in, mainly for money and drive."],
    gate: ["用意：大门两旁的宫位里，这一运会旺的一个「气口」。好处：在那条线放水（住家多用水景）、开门或开外铁门，把外面的旺气收进来，催财；前面格局不好的房子特别有用。一过这个运就没效，换运要重新看。", "Purpose: an extra doorway for good energy beside the facing side, active this period. Benefit: water (usually a water feature at home), a door or an outer gate there draws money in; useful when the front is poor. It stops working when the period changes."],
    zl: ["用意：分出家里「要静」和「要动」的两边。正神方宜高、宜实、安静，稳住人丁和健康；零神方宜水、宜空、宜动，催财。好处：放对了两边都得益；放反了（正神见水、零神堵死）容易破财、伤身。", "Purpose: which side should be calm and which lively. The solid side (tall, quiet) keeps people healthy; the water side (open, water) brings money. Reversed, it costs money and health."],
    naqi: ["用意：看每个门窗收进来的是哪一种气。好处：得运方向的门窗多开，收到旺气（通屋外的门窗管事业财运，屋里的门管家庭和感情）；失运方向少开。整间房子看大太极（房子中心），每个房间看小太极（床头、书桌、沙发主位、灶、神台）。这个布局用气，不靠放水。", "Purpose: what kind of air each door and window lets in. Benefit: open the ones on the strong side more (outer ones help work and money, inner ones family); keep weak-side ones quieter. The whole home is read from its centre, each room from where the person stays (bed, desk, sofa, stove, altar). It works with air, not water."],
    longmen: ["用意：按房子的坐向，看屋外的路、水、走廊从哪一边来。好处：从好的方向来（先天水利人丁健康、后天水利财、宾客位和辅卦利贵人）就旺；天劫方只宜水流走。这个布局主要看外面，屋里能改的不多。", "Purpose: where the outside road, water or corridor comes from, by the house's sitting. Benefit: from a good side it helps health, money or helpers; one side should only see water leave. It depends mostly on the outside."],
    wugui: ["用意：九星水法的一种用法：在「巨门方」收来水或来路（摆水），在「五鬼方」有来龙（高楼，或屋里摆灶、摆热灯），快速催生意和偏财。好处：力量快；但水只许来、不许去，水从那边流走反而破财。", "Purpose: water or a road coming in from one special side gives a fast boost to business income. Benefit: quick; but if the water flows away there it drains money, so use it only when the outside fits."],
    wealth: ["用意：按每位家人的八字算出的招财位置。好处：财位、禄位放聚宝盆或保险箱（不放水），帮你守财、招财；本命八字没有大财库的人才需要补大财库。", "Purpose: money corners worked out from each person's birth chart. Benefit: a money bowl or safe there (not water) helps keep and attract money; only someone without a natal vault needs one placed."],
  };

  // 九运金龙
  {
    const d = reading.dragon;
    if (!d.spots.length) rows.push({ key: "dragon", title: ["九运金龙", "Golden dragon"], fit: five(d.palace) ? "part" : "ok", layer: "dragon",
      lines: [[`金龙在${pname(d.palace)}：放活水或常开门窗。`, `The dragon is in the ${pal(d.palace)?.dir}: living water or an open window there.`]] });
    else {
      const use = d.spots.filter((s) => s.ok), lines: [string, string][] = [];
      for (const s of use) {
        if (gone(s.palace) && !opOn(s.mountain)) { lines.push([`${s.kind === "大金龍" ? "大金龙" : "小金龙"} ${s.mountain}山（${pname(s.palace)}）：${GONE}，这条线用不上。`, `${s.mountain} line (${pal(s.palace)?.dir}): that corner of the home is missing, so it can't be used.`]); continue; }
        const bed = roomsIn(s.palace).filter((t) => BED.includes(t)).length > 0, wc = roomsIn(s.palace).includes("toilet"), o = opOn(s.mountain);
        lines.push([`${s.kind === "大金龍" ? "大金龙" : "小金龙"} ${s.mountain}山（${pname(s.palace)}）可以用${o ? `；你家的${opWord(o)[0]}已经在这条线上，已经收到了` : ops.length ? (q.good.includes(s.palace) || mtStrong(s.palace) || shy(s.palace) ? `；但你家这条线上现在没有门窗，这里又${q.good.includes(s.palace) ? "是三元纳气的旺气方（见水则凶）" : mtStrong(s.palace) ? `是山星${pal(s.palace)?.mountain}当旺（见水伤人丁）` : "有颗弱星怕水"}，不宜放水，要用只能以后在这条线开窗` : "；你家这条线上现在没有门窗，要用就在这个方向放活水") : ""}${bed ? "；这一宫有睡房，水要放在睡房外面" : ""}${wc ? "；这一宫有厕所，不要放在厕所里" : ""}${pal(s.palace)?.year === 5 ? `；${reading.year} 年五黄在这一方，这一年先不放流水，明年立春后再放` : ""}。`,
          `${s.mountain} line (${pal(s.palace)?.dir}) is usable${o ? "; your " + opWord(o)[1] + " is already on it" : ops.length ? (noWater(reading, s.palace) ? "; no door or window there yet, and water doesn't suit that side" : "; no door or window there yet, so place living water in that direction") : ""}${bed ? "; keep water out of the bedroom" : ""}${pal(s.palace)?.year === 5 ? `; the ${reading.year} 5 star is here, so no moving water until next February` : ""}.`]);
      }
      for (const s of d.spots.filter((x) => !x.ok)) lines.push([`${s.mountain}山不能用：${s.noteZh}`, `${s.mountain} can't be used: ${s.noteEn}`]);
      rows.push({ key: "dragon", title: ["九运金龙", "Golden dragon"], fit: use.some((s) => !gone(s.palace) || opOn(s.mountain)) ? "ok" : "no", layer: "dragon", lines });
    }
  }
  // 城门诀
  {
    const g = reading.chengMen.gates.filter((x) => x.ok);
    // 门窗 marked on the plan decide whether a usable gate is actually in use (owner 2027-01-01: 「庚山没有窗户呀」)
    const st = g.map((x) => { const o = opOn(x.mountain); const qiGood = q.good.includes(x.palace), noWater = x.palace === z.zheng || x.houseFive || qiGood || mtStrong(x.palace) || shy(x.palace) || gone(x.palace);
      // why water is not allowed here (owner 2027-01-01: 三元纳气 当运方见水则凶, so a 得运 palace takes doors/windows only)
      const whyNo = gone(x.palace) ? GONE : x.palace === z.zheng ? "这里是正神方" : x.houseFive ? "宅盘这里有五黄" : qiGood ? "这里是三元纳气的旺气方（当运方进气吉、见水则凶）" : mtStrong(x.palace) ? `宅盘这里山星${pal(x.palace)?.mountain}当旺（山星要靠山，见水伤人丁健康）` : shy(x.palace) ? SHY : "";
      return { x, o, noWater, whyNo, state: o ? "has" : !ops.length ? "unk" : noWater ? "none" : "water" }; });
    const lines: [string, string][] = st.length
      ? st.map(({ x, o, state, whyNo }) => [
          `${x.name}宫城门在${x.mountain}山（${x.deg}°）这条线可以用` + (
            state === "has" ? `：你家的${opWord(o!)[0]}已经在这条线上，已经收到了` :
            state === "unk" ? `：在这条线开门、开窗或放水（先在户型图上标出门窗，才知道你家这条线上有没有）` :
            state === "none" ? `，但你家这条线上现在没有门窗；${whyNo}，不宜放水，所以这家暂时用不上（以后装修可考虑在这条线开窗）` :
            `，但你家这条线上现在没有门窗：要用就在这个方向放水，或以后装修时在这条线开窗`) +
          `${o && whyNo ? `；${whyNo}，只用门窗，不放水` : ""}${x.yearFive ? "；今年五黄到，明年立春后再动工" : ""}。`,
          `The ${pal(x.palace)?.dir} gate works on the ${x.mountain} line (${x.deg}°)` + (
            state === "has" ? `: you already have a ${opWord(o!)[1]} there.` :
            state === "unk" ? `: mark your doors and windows on the plan to see whether you have one there.` :
            state === "none" ? `, but you have no door or window there and water doesn't suit that spot, so it can't be used for now.` :
            `, but you have no door or window there: place water in that direction, or add a window there when you renovate.`)] as [string, string])
      : [["这一运两边的城门都不旺：这间房子不用做城门诀，照宅盘布局就好。", "Neither gate is active this period: skip it for this home."]];
    const gateFit: Fit = !st.length ? "no" : st.some((t) => t.state === "has") ? "ok" : st.some((t) => t.state === "unk") ? "ask" : st.some((t) => t.state === "water") ? "part" : "no";
    rows.push({ key: "gate", title: ["城门诀", "City gate"], fit: gateFit, layer: "gate", lines });
  }
  // 正零神
  {
    const lines: [string, string][] = [[`零神 ${pname(z.ling)} 宜水、宜空；正神 ${pname(z.zheng)} 宜高、宜实，不放水。`, `Water side ${pal(z.ling)?.dir}, solid side ${pal(z.zheng)?.dir}.`]];
    const bad = five(z.ling);
    if (bad) lines.push([`零神这一宫宅盘有五黄：屋里不要放水，开窗、留空就好。`, "The water side has a 5 in the house chart: no water indoors, just keep it open."]);
    rows.push({ key: "zl", title: ["正零神", "Water / solid sides"], fit: bad ? "part" : "ok", layer: "gate", lines });
  }
  // 三元纳气: the whole home from the 大太極, each 立極 point from its own 小太極 (owner 2027-01-01 「我用的是小太极」), plus 龍/虎過堂
  {
    const outer = ops.filter((x) => x.o.out), main = outer.find((x) => x.o.k === "door");
    const seats = (overlay.seats ?? []).filter((st) => st.ops.length);
    if (!ops.length) rows.push({ key: "naqi", title: ["三元纳气", "Air intake"], fit: "ask", layer: "naqi", lines: [["先在户型图下面按「🚪 放门」「🪟 放窗」把门窗标出来，才知道这家收到什么气。", "Mark the doors and windows on the plan first."]] });
    else {
      const good = outer.filter((x) => x.good).length;
      const lines: [string, string][] = [[`整间房子（大太极）：通屋外的门窗 ${outer.length} 个，其中 ${good} 个收到旺气。`, `Whole home: ${good} of ${outer.length} outside openings take in good air.`]];
      if (main) lines.push(main.good ? [`大门在${pname(main.palace)}，收到旺气。`, "The front door takes in good air."] : [`大门在${pname(main.palace)}，收到衰气：平时多开旺气方的门窗。`, "The front door takes in weak air: open the good-side doors and windows more."]);
      let roomsGood = 0, roomsWeak = 0;
      for (const st of seats) {
        const mine = ops.filter((x) => x.o.id && st.ops.includes(x.o.id)).map((x) => ({ x, v: seatView(reading, overlay, st, x.o) }));
        const out = mine.filter((m) => m.x.o.out), g = out.filter((m) => m.v.good).length;
        const gt = seatGuoTang(st, overlay.openings ?? []).filter((t) => t.kind === "龙" || t.kind === "虎");
        const gtZh = gt.length ? `；${gt.some((t) => t.kind === "虎") ? "⚠ 虎过堂" : "✓ 龙过堂"}` : "";
        const gtEn = gt.length ? (gt.some((t) => t.kind === "虎") ? "; door on the left (less good)" : "; door on the right (good)") : "";
        if (out.length) { if (g === out.length) roomsGood++; else roomsWeak++; }
        lines.push([`${SEAT_LABEL[st.t][0]} ${SEAT_LABEL[st.t][1]}（小太极）：` + (out.length ? `外气 ${out.length} 个，${g} 个旺、${out.length - g} 个衰` : "只有内气（门通屋里），管家庭和感情") + gtZh + "。",
          `${SEAT_LABEL[st.t][0]} ${SEAT_LABEL[st.t][2]}: ` + (out.length ? `${g} of ${out.length} outside openings good` : "inner air only") + gtEn + "."]);
      }
      if (!seats.length) lines.push(["每个房间要看小太极：在图上放「◎ 立极点」（床头、书桌、沙发主位、灶、神台），再选它房间的门窗。", "For each room, add a spot (bed, desk, sofa, stove, altar) and pick its doors and windows."]);
      const houseFit: Fit = main ? (main.good ? "ok" : "part") : good ? "ok" : "part";
      rows.push({ key: "naqi", title: ["三元纳气", "Air intake"], fit: houseFit === "ok" && roomsWeak > roomsGood ? "part" : houseFit, layer: "naqi", lines });
    }
  }
  // 龙门八局 (needs the outside water / road)
  {
    const l = reading.longMen;
    let fit: Fit = "ask"; const lines: [string, string][] = [];
    if (env.lm === undefined || env.lm === "unk") lines.push(["要看屋外的水或路从哪一边来，请在下面选。", "Tell us where the outside water or road comes from."]);
    else if (env.lm === "none") { fit = "part"; lines.push([`屋外看不到明显的水路：外局用不上，只在库池 ${l.kuChi.mountain}山 放聚宝盆就好。`, `No clear water or road outside: just a treasure bowl on the ${l.kuChi.mountain} line.`]); }
    else {
      const hit = l.palaces.find((x) => x.palace === env.lm);
      if (hit?.want === "來") { fit = "ok"; lines.push([`水路从${pname(env.lm)}来，正是「${LM_SHORT[hit.key]}」：${hit.zh}`, `It comes from a good side: ${hit.key}.`]); }
      else if (hit?.key === "案劫") { fit = "ask"; lines.push([`路或水在正前方（${pname(env.lm)}）：这是「明堂」，不算收水的方位。明堂宜宽阔干净（利名声和财运），忌路或水直冲过来。龙门收水要看它是从左前方还是右前方流过来的，请改选那一边。`, "It lies straight in front: that's the forecourt, not a water-receiving side. Keep it open and tidy; pick the side (front-left or front-right) it flows in from."]); }
      else if (hit?.key === "天劫") { fit = "no"; lines.push([`水路从${pname(env.lm)}来，这是「天劫」方：水应该从这里流走，不宜迎来，这家不宜做龙门收水；门前保持干净，多留意健康。`, "It comes from the side where water should leave: don't use this layout here."]); }
      else { fit = "part"; lines.push([`水路从${pname(env.lm)}来，不在收水的方位：外局帮助不大，库池 ${l.kuChi.mountain}山 放聚宝盆就好。`, "Not a water-receiving side: a treasure bowl is enough."]); }
    }
    if (gone(PAL_OF_MT[l.kuChi.mountain])) lines.push([`库池 ${l.kuChi.mountain}山 在缺角那一方：屋里没有地方放聚宝盆，改放家人自己的财位。`, "The treasure-bowl spot falls in a missing corner: use a family member's own money spot instead."]);
    rows.push({ key: "longmen", title: ["龙门八局", "Dragon gate"], fit, layer: "longmen", lines });
  }
  // 五鬼运财 (needs the road/water on the 巨門 line)
  {
    const w = reading.wuGui, jm = w.juMen.map((m) => m.mountain).join("、");
    let fit: Fit = "ask"; const lines: [string, string][] = [];
    if (env.wg === undefined || env.wg === "unk") lines.push([`要看巨门方（${jm}）外面有没有路、走廊、电梯或水，请在下面选。`, `Tell us about the road or water on the ${jm} lines.`]);
    else if (env.wg === "in") { fit = "ok"; lines.push([`巨门方有路或水朝你家来：收到巨门财水，适合。`, "Road or water comes toward you on the money line: it fits."]); }
    else if (env.wg === "out") { fit = "no"; lines.push([`巨门方的路或水是从你家流走的：这样是「五鬼带财去」，这家不要做五鬼运财，也不要在这个方位放水。`, "It drains away on the money line: don't use this layout, and no water there."]); }
    else { fit = "part"; lines.push([`巨门方外面没有路或水：收不到街道的来气，只能在屋里这条线上放流动的水景，力量小（半局）。`, "Nothing outside on the money line: only a small indoor water feature (half pattern)."]); }
    // each indoor spot: no water / lamp on a palace with the house chart's 5 (老师：避开二黑五黄), not in a toilet, water not in a bedroom
    const spotNote = (m: string, what: "水" | "灯") => {
      const n = PAL_OF_MT[m], rs = roomsIn(n), why: string[] = [];
      if (gone(n)) return [GONE];
      if (five(n)) why.push(what === "灯" ? "宅盘这一宫有五黄，灯（火）会生旺五黄" : "宅盘这一宫有五黄");
      if (what === "水" && q.good.includes(n)) why.push("这里是三元纳气的旺气方，见水则凶");
      if (what === "水" && mtStrong(n)) why.push(`宅盘山星${pal(n)?.mountain}当旺，见水伤人丁健康`);
      if (what === "水" && shy(n)) why.push(SHY);
      if (rs.includes("toilet")) why.push("这一宫有厕所，不放在厕所里");
      if (what === "水" && rs.some((t) => BED.includes(t))) why.push("这一宫有睡房，水放在睡房外面");
      return why;
    };
    if (env.wg !== "out") {
      const wz = w.juMen.map((m) => ({ m: m.mountain, why: spotNote(m.mountain, "水") })), dz = w.dragon.map((m) => ({ m: m.mountain, why: spotNote(m.mountain, "灯") }));
      const fmt = (xs: { m: string; why: string[] }[]) => xs.map((x) => `${x.m}（${pname(PAL_OF_MT[x.m])}）${x.why.length ? "：" + x.why.join("；") : "：可以"}`).join("；");
      lines.push([`屋里摆水（巨门）：${fmt(wz)}。`, `Indoor water (money line): ${w.juMen.map((m) => m.mountain).join(", ")}.`]);
      lines.push([`屋里摆灯或灶（五鬼来龙）：${fmt(dz)}。${dz.every((x) => x.why.some((y) => y.includes("五黄"))) ? "两条线都不宜放灯，只能靠屋外的高楼。" : ""}`, `Indoor lamp or stove (backing): ${w.dragon.map((m) => m.mountain).join(", ")}.`]);
    }
    rows.push({ key: "wugui", title: ["五鬼运财", "Five-ghost wealth"], fit, layer: "wugui", lines });
  }
  // 财位・禄位・大财库
  if (reading.residents.length) {
    const lines: [string, string][] = [];
    let warn = false;
    for (const r of reading.residents) {
      const ps = [...new Set(r.wealth.cai.map((m) => PAL_OF_MT[m]).concat(PAL_OF_MT[r.wealth.lu]))];
      const wc = ps.filter((n) => roomsIn(n).includes("toilet"));
      const mc = ps.filter(gone), vc = r.wealth.vaults.map((v) => PAL_OF_MT[v.branch]).filter(gone);
      if (wc.length || mc.length || vc.length) warn = true;
      lines.push([`${r.name}：财位 ${r.wealth.cai.join("")}、禄位 ${r.wealth.lu}${wc.length ? `（${wc.map(pname).join("、")}有厕所：放在厕所外面）` : ""}${mc.length ? `（${mc.map(pname).join("、")}缺角，用另一个位置）` : ""}${vc.length ? `；大财库在缺角那一方（${[...new Set(vc)].map(pname).join("、")}），改用另一位家人的财库` : ""}。`, `${r.name}: wealth ${r.wealth.cai.join("")}, blessing ${r.wealth.lu}${mc.length ? " (a spot in the missing corner can't be used)" : ""}${vc.length ? "; the vault is in a missing corner, so use another family member's" : ""}.`]);
    }
    rows.push({ key: "wealth", title: ["财位・禄位・大财库", "Wealth spots"], fit: warn ? "part" : "ok", layer: "wealth", lines });
  }

  // where water helps most: each palace + the 布局 that want water there, minus the reasons against (本站综合)
  const want: Record<number, string[]> = {}, against: Record<number, string[]> = {};
  const add = (m: Record<number, string[]>, n: number, why: string) => { (m[n] ??= []).includes(why) || m[n].push(why); };
  reading.dragon.spots.filter((s) => s.ok).forEach((s) => add(want, s.palace, "金龙"));
  reading.chengMen.gates.filter((g) => g.ok).forEach((g) => add(want, g.palace, "城门"));
  add(want, z.ling, "零神");
  if (env.lm !== "none") reading.longMen.palaces.filter((x) => x.want === "來").forEach((x) => add(want, x.palace, LM_SHORT[x.key]));
  if (env.wg !== "out") reading.wuGui.juMen.forEach((m) => add(want, PAL_OF_MT[m.mountain], "巨门水"));
  add(against, z.zheng, "正神宜实");
  reading.palaces.forEach((p) => { if (p.n !== 5 && five(p.n)) add(against, p.n, "宅盘五黄"); });
  q.good.forEach((n) => add(against, n, "旺气方宜开不宜水"));
  reading.palaces.forEach((p) => { if (mtStrong(p.n)) add(against, p.n, `山星${p.mountain}当旺不宜水`); });
  reading.palaces.forEach((p) => { if ((p.year === 5 || p.year === 3) && p.n !== 5) add(against, p.n, `${reading.year} 年${p.year === 5 ? "五黄" : "年星3"}在这里，明年立春后才放水`); });
  reading.palaces.forEach((p) => { if (p.n !== 5 && shy(p.n)) add(against, p.n, "这里有颗弱星怕水"); });
  missing.forEach((n) => { against[n] = ["这一方缺角"]; });
  if (env.wg === "out") reading.wuGui.juMen.forEach((m) => gone(PAL_OF_MT[m.mountain]) || add(against, PAL_OF_MT[m.mountain], "巨门水流走"));
  const spots = Object.keys(want).map(Number).filter((n) => n !== 5)
    .map((n) => ({ n, pro: want[n], con: against[n] ?? [], bed: roomsIn(n).some((t) => BED.includes(t)) }))
    .sort((a, b) => (b.pro.length - b.con.length * 2) - (a.pro.length - a.con.length * 2));
  const best = spots.filter((x) => !x.con.length);
  return { rows, WHY, spots, best, pname };
}

function FitCard({ reading, overlay, split, env, que, setEnv, onShow }: { reading: HouseReading; overlay: HouseOverlay; split: Split; env: HouseEnv; que: number[]; setEnv: (e: HouseEnv) => void; onShow: (l: keyof Layers) => void }) {
  const { rows, WHY, spots, best, pname } = computeFit(reading, overlay, split, env, que);
  const sel = "bg-white text-ink dark:bg-ink dark:text-paper border border-black/10 dark:border-white/15 rounded-lg px-2 py-1 text-sm";
  return simplify(<FitList rows={rows} WHY={WHY} sel={sel} reading={reading} env={env} setEnv={setEnv} onShow={onShow} pname={pname} spots={spots} best={best} />);
}

// one row per 布局, folded to its verdict and first line; tap to open the purpose and the rest (owner 2027-01-01: no endless scrolling)
function FitList({ rows, WHY, sel, reading, env, setEnv, onShow, pname, spots, best }: {
  rows: FitRow[]; WHY: Record<string, [string, string]>; sel: string; reading: HouseReading; env: HouseEnv; setEnv: (e: HouseEnv) => void;
  onShow: (l: keyof Layers) => void; pname: (n: number) => string; spots: { n: number; pro: string[]; con: string[]; bed: boolean }[]; best: { n: number; pro: string[]; con: string[]; bed: boolean }[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  return simplify(
    <div className={card}>
      <p className="text-base font-semibold">{tr("布局总览 · 这间房子适合哪些", "Layouts at a glance · which suit this home")}</p>
      <p className="text-sm mt-1">{tr("怎么用：先照宅盘飞星做「化解・催旺」（房子本身最重要）；下面的布局是加分，只做标 ✅ 的，❌ 的不要硬做。几个布局都要水的同一个位置，就是最好的放水点。", "How to use: do the flying-star remedies first (the house itself matters most); the layouts below are extras. Only do the ✅ ones and skip the ❌ ones. A spot several layouts want water in is the best place for water.")}</p>
      <div className="mt-2 space-y-1.5">
        {rows.map((r) => { const on = open === r.key; return (
          <div key={r.key} className={"rounded-lg border px-2.5 py-1.5 text-sm " + FIT_CLS[r.fit]}>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => setOpen(on ? null : r.key)} className="text-left flex-1 min-w-0" aria-expanded={on}>
                <b>{FIT_ICON[r.fit]} {tr(r.title[0], r.title[1])} <span className="text-xs font-normal opacity-70">· {tr(...FIT_WORD[r.fit])}</span></b>
                <span className="ml-1 text-[11px] opacity-60">{on ? "▲" : "▼"}</span>
              </button>
              {r.layer && <button type="button" onClick={() => onShow(r.layer!)} className="text-[11px] underline decoration-dotted opacity-70 shrink-0">{tr("详解 · 图上看", "Details · on plan")}</button>}
            </div>
            {on && WHY[r.key] && <span className="block text-[12px] mt-0.5 opacity-70">{tr(...WHY[r.key])}</span>}
            {(on ? r.lines : r.lines.slice(0, 1)).map((x, i) => <span key={i} className={"block text-[13px] mt-0.5" + (on ? "" : " line-clamp-2")}>{tr(x[0], x[1])}</span>)}
            {!on && (r.lines.length > 1 || WHY[r.key]) && <button type="button" onClick={() => setOpen(r.key)} className="text-[11px] opacity-60 underline decoration-dotted">{tr("展开：用意、好处和全部说明", "More: purpose and details")}</button>}
            {r.key === "longmen" && (on || r.fit === "ask") && (
              <label className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">{tr("屋外的路、河或走廊主要从哪一边来？", "Where does the outside road, river or corridor come from?")}
                <select value={env.lm === undefined ? "unk" : String(env.lm)} onChange={(e) => { const v = e.target.value; setEnv({ ...env, lm: v === "none" || v === "unk" ? v : Number(v) }); }} className={sel}>
                  <option value="unk">{tr("不知道／还没看", "Not sure")}</option>
                  {COMPASS.map((n) => <option key={n} value={n}>{pname(n)}</option>)}
                  <option value="none">{tr("没有明显的水路", "Nothing obvious")}</option>
                </select>
              </label>
            )}
            {r.key === "wugui" && (on || r.fit === "ask") && (
              <label className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">{tr(`巨门方（${reading.wuGui.juMen.map((m) => m.mountain).join("、")}）外面：`, "On the money line outside:")}
                <select value={env.wg ?? "unk"} onChange={(e) => setEnv({ ...env, wg: e.target.value as HouseEnv["wg"] })} className={sel}>
                  <option value="unk">{tr("不知道／还没看", "Not sure")}</option>
                  <option value="in">{tr("有路或水朝我家来", "Comes toward us")}</option>
                  <option value="out">{tr("路或水从我家流走", "Drains away from us")}</option>
                  <option value="none">{tr("没有路也没有水", "Nothing there")}</option>
                </select>
              </label>
            )}
          </div>
        ); })}
      </div>
      {spots.length > 0 && (
        <div className="mt-3 rounded-lg border border-[#1565c0]/30 px-2.5 py-2 text-sm">
          <b>{tr("放水（鱼缸、水景）最好的位置", "Best places for water")}</b>
          {best.length ? best.slice(0, 3).map((x) => (
            <span key={x.n} className="block mt-0.5">💧 <b>{pname(x.n)}</b>：{tr(`同时是 ${x.pro.join("、")}`, `wanted by ${x.pro.length} layouts`)}{x.pro.length > 1 ? tr("，一举几得", "") : ""}{x.bed ? tr("（这一宫有睡房：放在睡房外面）", " (not in the bedroom)") : ""}</span>
          )) : <span className="block mt-0.5">{tr("没有完全没冲突的位置：先照宅盘，不放水也可以。", "No spot without a conflict: follow the house chart; water is optional.")}</span>}
          {spots.filter((x) => x.con.length).map((x) => (
            <span key={x.n} className="block mt-0.5 text-xs opacity-80">❌ {pname(x.n)}：{tr(`虽然 ${x.pro.join("、")} 要水，但${x.con.join("、")}，这里不放水`, "wanted, but blocked here")}</span>
          ))}
        </div>
      )}
      <p className="text-[10px] opacity-40 mt-2">{tr("術語：五鬼運財 巨門水只許來不許去（講義 pp.3、6）；龍門八局 來水／天劫（頂級理氣 pp.18-25）；城門訣（理氣班 pp.176-183）；金龍（Day 2 PM-2）；正零神（九運創富 pp.127-129）；三元納氣 得運方不宜見水（頂級理氣 pp.4-17）。放水位置排序為本站綜合。", "Terms: course rules per layout; the water-spot ranking is this site's own.")}</p>
    </div>,
  );
}

// 问 AI (owner 2027-01-01): chat about this house; the worker recomputes the chart and sends the model only computed facts.
function HouseChat({ houseId, year, kind = "plan" }: { houseId: number; year: number; kind?: "plan" | "ext" }) {
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMsgs([]); setErr(null); }, [houseId, year]);
  useEffect(() => { if (msgs.length) endRef.current?.scrollIntoView({ block: "nearest" }); }, [msgs, busy]);
  // 居家外局 tab (owner 2027-01-01 「居家外局设ai问答」): same endpoint (its facts include the 外局 answers), other starter questions
  const suggestions = kind === "ext" ? [
    tr("我家外局最要先处理的是什么？", "What should I deal with first outside my home?"),
    tr("我家的青龙、白虎是什么情况？对家人有什么影响？", "What do my left and right sides mean for the family?"),
    tr("门前的马路算路冲还是来水？", "Is the road in front a road clash or incoming water?"),
    tr("外局不好，屋里可以怎么补？", "If the outside is poor, what can I do inside?"),
    tr("外局和屋里的布局，哪个先做？", "Which comes first, the outside or the indoor layouts?"),
    tr("缺角要怎么补？", "How do I make up a missing corner?"),
  ] : [
    tr("我家哪里最旺财？应该怎么摆？", "Where is the money spot in my home, and what should I put there?"),
    tr("今年要特别小心哪个方位？", "Which direction needs the most care this year?"),
    tr("睡房和书桌放哪里比较好？", "Where are the best spots for bedrooms and a desk?"),
    tr("这个月的好日子布局怎么做？", "How do I do this month's good-day layout?"),
    tr("今年五黄、岁破在哪里？要怎么化解？", "Where are this year's 5 and Year Breaker, and how do I calm them?"),
    tr("金龙、城门和零神要怎么一起布？", "How do I combine the golden dragon, city gate and water side?"),
    tr("我家的门窗收到的气好不好？", "Do my doors and windows take in good air?"),
    tr("龙门八局和五鬼运财，水要放哪里？", "Where should water go by the dragon gate and five-ghost methods?"),
    tr("家里每个人的财位在哪里？", "Where is each person's money spot?"),
  ];
  const shown = nextSuggestions(suggestions, msgs.filter((m) => m.role === "user").map((m) => m.content), msgs.length ? 3 : 4);
  async function send(q: string) {
    const question = q.trim(); if (!question || busy) return;
    const next = [...msgs, { role: "user" as const, content: question }];
    setMsgs(next); setText(""); setBusy(true); setErr(null);
    try {
      const r = await houseChat(houseId, year, next);
      setMsgs([...next, { role: "assistant", content: r.text }]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : tr("AI 暂时没有回应", "The AI didn't respond"));
    } finally { setBusy(false); }
  }
  return simplify(
    <div className={card}>
      <p className="text-base font-semibold">{kind === "ext" ? tr("问 AI：房子外面的格局", "Ask the AI about the outside") : tr("问 AI：就这间房子聊聊", "Ask the AI about this home")}</p>
      <p className="text-[11px] opacity-60 mb-3">{tr("AI 只解释上面已经算出来的宅盘、化解和本月布局，不会自己加新的判断。换房子或年份会重新开始。", "The AI only explains the chart, remedies and this month's layout worked out above; it adds no verdicts of its own. Changing home or year starts a new chat.")}</p>
      {msgs.length > 0 && (
        <div className="space-y-2 mb-3 max-h-[420px] overflow-y-auto pr-1">
          {msgs.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex"}>
              <div className={"rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap max-w-[88%] " + (m.role === "user" ? "bg-[#2e6b4f] text-white" : "bg-paper dark:bg-ink border border-black/10 dark:border-white/10")}>{m.role === "assistant" ? <ChatText text={m.content} /> : m.content}</div>
            </div>
          ))}
          {busy && <p className="text-xs opacity-60">{tr("AI 思考中…", "Thinking…")}</p>}
          <div ref={endRef} />
        </div>
      )}
      {!busy && shown.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3 items-center">
          {msgs.length > 0 && <span className="text-[11px] opacity-60">{tr("还可以问：", "You could also ask:")}</span>}
          {shown.map((q) => <button key={q} type="button" onClick={() => send(q)} className="text-xs px-3 py-1.5 rounded-full border border-black/10 dark:border-white/15 hover:border-[#2e6b4f]/60">{q}</button>)}
        </div>
      )}
      {err && <p className="text-xs text-seal mb-2">{err}</p>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={tr("输入你的问题…", "Type your question…")} className={input} />
        <button type="submit" disabled={busy || !text.trim()} className="shrink-0 bg-[#2e6b4f] text-white rounded-lg px-4 text-sm font-medium disabled:opacity-50">{tr("发送", "Send")}</button>
      </form>
    </div>,
  );
}

export default function MyHouse() {
  const [houses, setHouses] = useState<House[]>([]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [id, setId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", faceDeg: "", moveInYear: "", residentIds: [] as number[] });
  const [reading, setReading] = useState<HouseReading | null>(null);
  const [planUrl, setPlanUrl] = useState<string | null>(null);
  // owner 2027-01-01: 「make the floor plan faded, so we could see other info clearer」 (kept per browser)
  const [fade, setFade] = useState(() => Number(localStorage.getItem("zgc_plan_fade") ?? 0.4));
  useEffect(() => { localStorage.setItem("zgc_plan_fade", String(fade)); }, [fade]);
  const [overlay, setOverlay] = useState<HouseOverlay>(DEFAULT_OVERLAY);
  const [adjusting, setAdjusting] = useState(false);
  // doors / windows on the plan (owner 2027-01-01 「pls do an icon for user to place the door/windows」)
  const [placing, setPlacing] = useState<Place>(null);
  const [mk, setMk] = useState<Sel>(null);
  const [linking, setLinking] = useState(false);
  const [roomType, setRoomType] = useState<RoomType>("living");
  const [seatType, setSeatType] = useState<SeatType>("bed");
  const [openDirty, setOpenDirty] = useState(0);
  const [autoFit, setAutoFit] = useState(false);
  const [layers, setLayers] = useState<Layers>({ stars: true, year: false, sha: true, people: false, ring: true, lines: false, fix: false, dragon: false, wealth: false, gate: false, naqi: false, longmen: false, wugui: false, marks: true });
  const [selected, setSelected] = useState<number | null>(null);
  // owner 2027-01-01: 九宫格 (follows the walls) or 八卦扇形 (45° wedges by the compass, matches the 24山); kept per browser
  const [split, setSplit] = useState<Split>(() => (localStorage.getItem("zgc_plan_split") === "grid" ? "grid" : "fan"));
  useEffect(() => { localStorage.setItem("zgc_plan_split", split); }, [split]);
  const [mark, setMark] = useState<LayoutPick | null>(null);
  const [who, setWho] = useState(0);
  // owner 2027-01-01: two tabs, 「户型 · 宅盘」 and 「居家外局」 (kept per browser)
  // right column split into tabs (owner 2027-01-01: 「右边一直往下拉，UI不友好」)
  const [rtab, setRtabS] = useState<Panel>(() => { const v = localStorage.getItem("zgc_house_rtab"); return v === "map" || v === "rooms" || v === "palace" ? v : "fit"; });
  const setRtab = (v: Panel) => { setRtabS(v); if (v === "fit" || v === "map" || v === "rooms" || v === "palace") localStorage.setItem("zgc_house_rtab", v); };
  const isLg = useIsLg();
  // owner 2027-01-01 「lock those door/windows once confirmed」 (kept per browser; placing unlocks, ✓ 完成 locks again)
  const [locked, setLockedS] = useState(() => localStorage.getItem("zgc_marks_lock") !== "0");
  const setLocked = (v: boolean) => { setLockedS(v); localStorage.setItem("zgc_marks_lock", v ? "1" : "0"); };
  const [view, setView] = useState<"plan" | "ext">(() => (localStorage.getItem("zgc_house_view") === "ext" ? "ext" : "plan"));
  useEffect(() => { localStorage.setItem("zgc_house_view", view); }, [view]);
  const stageRef = useRef<HTMLDivElement>(null);
  const [year, setYear] = useState(currentLiuNianYear());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const house = houses.find((h) => h.id === id) ?? null;
  // floors (owner 2027-01-01: 「多层楼的房子 … add new level」): 0 = the house row (first floor), otherwise a house_levels id
  const [levelId, setLevelId] = useState(0);
  const level = house && levelId ? house.levels?.find((l) => l.id === levelId) ?? null : null;
  const cur = level ?? (house ? { hasPlan: house.hasPlan, overlay: house.overlay } : null);
  /** updateHouse answers without the floors: keep them */
  const putHouse = (h: House) => setHouses((hs) => hs.map((x) => (x.id === h.id ? { ...h, levels: x.levels } : x)));
  // 屋外 answers for the 布局总览: one set per house, kept on the first floor's overlay
  const env: HouseEnv = house?.overlay?.env ?? {};
  const setEnv = (e: HouseEnv) => {
    if (!house) return;
    const o = { ...(house.overlay ?? DEFAULT_OVERLAY), ...(levelId ? {} : overlay), env: e };
    if (!levelId) setOverlay(o);
    setHouses((hs) => hs.map((x) => (x.id === house.id ? { ...x, overlay: o } : x)));
    updateHouse(house.id, { overlay: o }).catch((err) => setError(err instanceof Error ? err.message : String(err)));
  };
  /** 缺角 from the plan: the same answer as the 居家外局 checklist (item `quejiao` + its directions) */
  const que = queOf(env, levelId ? overlay : null), ownQue = !!levelId && overlay.env?.que !== undefined;
  const setLevelQue = (q: number[] | undefined) => { setOverlay({ ...overlay, env: q ? { ...overlay.env, que: q } : undefined }); setOpenDirty((n) => n + 1); };
  const toggleQue = (n: number) => {
    const q = que.includes(n) ? que.filter((x) => x !== n) : [...que, n];
    if (levelId) { setLevelQue(q); return; }
    const ext = (env.ext ?? []).filter((k) => k !== "quejiao");
    setEnv({ ...env, que: q, ext: q.length ? [...ext, "quejiao"] : ext });
  };
  const putLevel = (hid: number, l: HouseLevelT) => setHouses((hs) => hs.map((x) => (x.id === hid ? { ...x, levels: x.levels.map((y) => (y.id === l.id ? l : y)) } : x)));

  useEffect(() => {
    listMembers().then(setMembers).catch(() => setMembers([]));
    listHouses().then((hs) => { setHouses(hs); if (hs.length) setId(hs[0].id); else setEditing(true); }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => { setLevelId(0); setWho(0); }, [house?.id]);
  useEffect(() => { setPlacing(null); setMk(null); setLinking(false); }, [house?.id, levelId]);
  useEffect(() => { if (mk?.kind !== "seat") setLinking(false); }, [mk]);
  // save the doors/windows without touching updatedAt locally (that would reload the plan picture and the chart)
  useEffect(() => {
    if (!openDirty || !house) return;
    const o = overlay, hid = house.id;
    (levelId ? updateHouseLevel(hid, levelId, { overlay: o }) : updateHouse(hid, { overlay: o }))
      .then(() => setHouses((hs) => hs.map((x) => (x.id !== hid ? x : levelId ? { ...x, levels: x.levels.map((y) => (y.id === levelId ? { ...y, overlay: o } : y)) } : { ...x, overlay: o }))))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [openDirty]); // eslint-disable-line react-hooks/exhaustive-deps
  const setOpening = (i: number, patch: Partial<HouseOpening> | null) => {
    const list = overlay.openings ?? [];
    const gone = !patch ? list[i]?.id : undefined;
    setOverlay({ ...overlay, openings: patch ? list.map((o, k) => (k === i ? { ...o, ...patch } : o)) : list.filter((_, k) => k !== i),
      ...(gone ? { seats: (overlay.seats ?? []).map((st) => ({ ...st, ops: st.ops.filter((x) => x !== gone) })) } : {}) });
    if (!patch) setMk(null);
    setOpenDirty((n) => n + 1);
  };
  const editMark = <K extends "rooms" | "seats">(key: K, i: number, patch: Partial<HouseRoom> | Partial<HouseSeat> | null) => {
    const list = (overlay[key] ?? []) as (HouseRoom | HouseSeat)[];
    setOverlay({ ...overlay, [key]: patch ? list.map((o, k) => (k === i ? { ...o, ...patch } : o)) : list.filter((_, k) => k !== i) });
    if (!patch) setMk(null);
    setOpenDirty((n) => n + 1);
  };
  useEffect(() => {
    if (!house || !cur) { setReading(null); setPlanUrl(null); return; }
    setOverlay(cur.overlay ?? DEFAULT_OVERLAY);
    // swap the object URL only when the new one is ready (revoking in the cleanup broke the image on a re-run)
    let live = true;
    if (cur.hasPlan) housePlanUrl(house.id, levelId || undefined).then((u) => {
      if (!live) { if (u) URL.revokeObjectURL(u); return; }
      setPlanUrl((old) => { if (old) URL.revokeObjectURL(old); return u; });
    });
    else setPlanUrl((old) => { if (old) URL.revokeObjectURL(old); return null; });
    return () => { live = false; };
  }, [house?.id, house?.updatedAt, levelId, cur?.hasPlan]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (house) getHouseChart({ house_id: house.id, year }).then(setReading).catch((e) => setError(e.message));
  }, [house?.id, house?.updatedAt, year]); // eslint-disable-line react-hooks/exhaustive-deps

  function startEdit(h: House | null) {
    setForm(h ? { name: h.name, faceDeg: String(h.faceDeg), moveInYear: h.moveInYear ? String(h.moveInYear) : "", residentIds: h.residentIds }
      : { name: "", faceDeg: "", moveInYear: "", residentIds: members.filter((m) => m.isSelf).map((m) => m.id) });
    setEditing(true);
    if (!h) setId(null);
  }
  async function save() {
    const deg = Number(form.faceDeg), yr = form.moveInYear ? Number(form.moveInYear) : null;
    if (!form.name.trim() || Number.isNaN(deg) || deg < 0 || deg >= 360) { setError(tr("请填房子名称和 0-359 之间的度数。", "Enter a name and a bearing between 0 and 359.")); return; }
    setBusy(true); setError(null);
    try {
      const body = { name: form.name.trim(), face_deg: deg, move_in_year: yr, resident_ids: form.residentIds };
      const h0 = house && editing ? await updateHouse(house.id, body) : await createHouse(body);
      const h = { ...h0, levels: house && editing ? house.levels : [] };
      setHouses((hs) => [...hs.filter((x) => x.id !== h.id), h].sort((a, b) => a.id - b.id));
      setId(h.id); setEditing(false);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function upload(f: File) {
    if (!house) return;
    setBusy(true); setError(null);
    try {
      await uploadHousePlan(house.id, f, levelId || undefined);
      setAutoFit(true); // the corners start on the new picture's edges
      if (levelId) putLevel(house.id, { ...(await updateHouseLevel(house.id, levelId, { overlay })), hasPlan: true });
      else putHouse({ ...(await updateHouse(house.id, { overlay })), hasPlan: true });
      setAdjusting(true);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function saveOverlay() {
    if (!house) return;
    if (levelId) putLevel(house.id, await updateHouseLevel(house.id, levelId, { overlay }));
    else putHouse(await updateHouse(house.id, { overlay }));
    setAdjusting(false);
  }
  async function addLevel() {
    if (!house) return;
    setBusy(true); setError(null);
    try {
      const l = await createHouseLevel(house.id);
      setHouses((hs) => hs.map((x) => (x.id === house.id ? { ...x, levels: [...(x.levels ?? []), l] } : x)));
      setLevelId(l.id);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function renameLevel() {
    if (!house) return;
    const now = level ? level.name : house.levelName ?? "1楼";
    const name = window.prompt(tr("这一层叫什么？（例如 1楼、2楼、阁楼）", "Name this floor (e.g. Ground, Level 2)"), now)?.trim();
    if (!name || name === now) return;
    if (level) putLevel(house.id, await updateHouseLevel(house.id, level.id, { name }));
    else putHouse(await updateHouse(house.id, { level_name: name }));
  }
  async function removeLevel() {
    if (!house || !level || !window.confirm(tr(`删除「${level.name}」和它的户型图？`, `Delete "${level.name}" and its floor plan?`))) return;
    await deleteHouseLevel(house.id, level.id);
    setHouses((hs) => hs.map((x) => (x.id === house.id ? { ...x, levels: x.levels.filter((y) => y.id !== level.id) } : x)));
    setLevelId(0);
  }
  async function remove() {
    if (!house || !window.confirm(tr(`删除「${house.name}」和它的户型图？`, `Delete "${house.name}" and its floor plan?`))) return;
    await deleteHouse(house.id);
    const rest = houses.filter((x) => x.id !== house.id);
    setHouses(rest); setId(rest[0]?.id ?? null); if (!rest.length) startEdit(null);
  }

  const sel = reading?.palaces.find((p) => p.n === selected) ?? null;
  const toLayers = () => { if (!isLg) stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  /** a layer chip: on = show it on the plan and open its explanation on the right; off = hide both */
  /** 今年摆设 on the plan: the house's own star numbers step aside (too crowded on a phone); they come back when it is closed */
  const itemsOn = (l: Layers): Layers => ({ ...l, items: true, stars: false });
  const toggleLayer = (k: keyof Layers) => {
    const on = !layers[k], p = LAYER_PANEL[k];
    setLayers(k === "items" ? (on ? itemsOn(layers) : { ...layers, items: false, stars: true }) : { ...layers, [k]: on });
    if (on && p) setRtab(p); else if (!on && p && rtab === p) { setRtab("fit"); setSelected(null); }
  };
  const showLayer = (k: keyof Layers) => { setLayers((x) => (k === "items" ? itemsOn(x) : { ...x, [k]: true })); const p = LAYER_PANEL[k]; if (p) setRtab(p); toLayers(); };
  const detailOpen = DETAIL.includes(rtab);
  /** phones: the opened explanation sits right under the layer chips instead of far below */
  const inline = !isLg && (detailOpen || (rtab === "palace" && selected != null));
  const order = reading ? [...reading.palaces].sort((a, b) => ({ good: 0, bad: 1, info: 2 }[a.tone] - { good: 0, bad: 1, info: 2 }[b.tone])) : [];
  /** the explanation shown on the right (or under the chips on a phone) for the chosen panel */
  /** owner 2027-01-02: why a star needs 化 / 催, for this family and this room; only when one palace is open (the list stays short) */
  const whyBox = (p: HousePalace, r: HouseRemedy) => sel && reading && (
    <span className="block my-1.5 pl-2.5 border-l-2 border-black/15 dark:border-white/20 space-y-1">
      {whyPalace(reading, p, r, roomsAt(reading, overlay, split, p.n)).map((w, i) => <span key={i} className="block"><b className="font-semibold">{w.label}{tr("：", ": ")}</b>{w.text}</span>)}
    </span>
  );
  const palaceList = reading && (
            <div className={card}>
              <p className="text-base font-semibold mb-1">{sel ? `${sel.name}${sel.dir === "中" ? "" : " · " + sel.dir}` : tr("每一宫", "Each palace")}</p>
              {sel && <button type="button" onClick={() => setSelected(null)} className="text-xs opacity-60 mb-2">{tr("← 看全部", "← Show all")}</button>}
              {(sel ? [sel] : order).map((p) => (
                <button key={p.n} type="button" onClick={() => setSelected(p.n)} className="w-full text-left grid grid-cols-[64px_1fr] gap-3 py-3 border-t border-black/5 dark:border-white/10 first:border-t-0">
                  <span className={"rounded-xl text-center py-1.5 " + (p.tone === "good" ? "bg-[#2e7d32]/10" : p.tone === "bad" ? "bg-seal/10" : "bg-paper dark:bg-ink")}>
                    <b className="block text-xl font-extrabold">{p.mountain}{p.water}</b><span className="text-[10px] opacity-60">{tr("运", "P")} {p.run} · {tr("年", "Y")} {p.year}</span>
                  </span>
                  <span className="text-sm leading-relaxed">
                    <b>{p.name}{p.dir === "中" ? "" : " · " + p.dir}</b>
                    {p.tone === "good" && <span className="ml-1 text-[10px] px-1.5 rounded-full border border-current text-[#2e7d32] dark:text-[#81c784]">{tr("吉", "good")}</span>}
                    {p.tone === "bad" && <span className="ml-1 text-[10px] px-1.5 rounded-full border border-current text-seal">{tr("要化解", "needs a remedy")}</span>}
                    {p.yearMarks.map((m) => <span key={m} className="ml-1 text-[10px] px-1.5 rounded-full bg-seal text-white">{m}</span>)}
                    {que.includes(p.n) && <span className="block mt-1 rounded-lg bg-seal/10 px-2 py-1 text-xs">▨ {missingAt(reading, [overlay], split, [que]).includes(p.n)
                      ? tr("这一方缺角：屋里没有地方摆，下面的摆设都不用做；改为催旺家里其他好的方位。", "This corner is missing: there is nowhere to place anything, so skip the objects below and strengthen the home's other good sides instead.")
                      : tr("这一方缺了一部分：摆设放在还有房间的那一边。", "Part of this corner is missing: place things in the part that still has a room.")}</span>}
                    <span className="block mt-1 rounded-lg border border-[#2e6b4f]/25 dark:border-[#a5d6a7]/25 px-2 py-1.5">
                      <span className="block text-[11px] font-semibold text-[#2e6b4f] dark:text-[#a5d6a7]">{tr("长期 · 房子本身（换运或大装修之前都不变）", "Long-term · the house itself (until the period changes or a big renovation)")}</span>
                      {p.lines.map((l, i) => <span key={i} className="block">{l}</span>)}
                      {p.goodFor.length > 0 && <span className="block text-[#00897b] dark:text-[#4db6ac] text-xs">{tr(`对 ${p.goodFor.join("、")} 是吉方（适合睡房、书桌）`, `A good direction for ${p.goodFor.join(", ")} (bedroom, desk)`)}</span>}
                      {(p.remedies.some((r) => r.scope === "long") || p.pairTips.length > 0) && (
                        <span className="block mt-1 text-[13px]">
                          <span className="block text-xs font-semibold opacity-80">{tr("长期摆放：", "Keep in place:")}</span>
                          {p.remedies.filter((r) => r.scope === "long").map((r, i) => <span key={i} className="block"><span className={"block " + (r.action === "化" ? "text-seal" : "")}>{r.zh}</span>{whyBox(p, r)}</span>)}
                          {p.pairTips.map((t, i) => <span key={"t" + i} className="block">{t.replace(/（p\.\d+）/, "")}</span>)}
                        </span>
                      )}
                    </span>
                    {(p.yearLines.length > 0 || p.remedies.some((r) => r.scope === "year") || p.yearTips.length > 0 || p.yearPutAway?.length > 0) && (
                      <span className="block mt-1.5 rounded-lg border border-[#6b2d5c]/30 dark:border-[#ce93d8]/30 bg-[#6b2d5c]/5 dark:bg-white/5 px-2 py-1.5">
                        <span className="block text-[11px] font-semibold text-[#6b2d5c] dark:text-[#ce93d8]">{tr(`今年 ${reading.year} · 流年（立春到明年立春，明年要重新看）`, `This year ${reading.year} only (立春 to next 立春; check again next year)`)}</span>
                        {p.yearLines.map((l, i) => <span key={i} className="block">{l}</span>)}
                        {(p.remedies.some((r) => r.scope === "year") || p.yearPutAway?.length > 0) && (
                          <span className="block mt-1 text-[13px]">
                            <span className="block text-xs font-semibold opacity-80">{tr("今年摆放（明年立春后收起或换）：", "For this year (put away or change after next 立春):")}</span>
                            {p.yearPutAway?.map((t, i) => <span key={"p" + i} className="block text-seal">{t}</span>)}
                            {p.remedies.filter((r) => r.scope === "year").map((r, i) => <span key={i} className="block"><span className={"block " + (r.action === "化" ? "text-seal" : "")}>{r.zh}</span>{whyBox(p, r)}</span>)}
                          </span>
                        )}
                        {p.yearTips.length > 0 && (
                          <span className="block mt-1 text-[13px]">
                            <span className="block text-xs font-semibold opacity-80">{tr("今年星组（年星碰上房子的星）：", "This year's star pairs (year star meets the house's star):")}</span>
                            {p.yearTips.map((t, i) => <span key={"y" + i} className="block">{t.replace(/（p\.\d+）/, "")}</span>)}
                          </span>
                        )}
                      </span>
                    )}
                    {p.remedies.length > 0 && <span className="block text-[11px] opacity-60 mt-1">{sel ? tr(...WHY_NOTE) : tr("点开这一宫，看为什么要化／催、对家人和房间有什么影响 ›", "Tap to see why, and what it means for your family and this room ›")}</span>}
                    <span className="block text-[10px] opacity-40">{tr("術語：", "Terms: ")}{p.terms}{p.remedies.length ? tr("；化解只用相生、相泄，不用相克（讲义 pp.216-217）", "") + (sel ? tr(...WHY_TERMS) : "") : ""}</span>
                  </span>
                </button>
              ))}
            </div>
  );
  const panelBody = reading && (
    <>
      {rtab === "fit" && <FitCard reading={reading} overlay={overlay} split={split} env={env} que={que} setEnv={setEnv} onShow={showLayer} />}
      {rtab === "map" && (
        <div className={card}>
          <h3 className="font-semibold mb-1">{tr(`${reading.year} 年布局 · 一图看懂`, `${reading.year} layout at a glance`)}</h3>
          <p className="text-xs opacity-70 mb-2">{tr(`只管今年：照图摆就好，${reading.year + 1} 年立春（2 月 4 日前后）换掉。绿色是好星，红色要小心。想知道原因，看「每一宫」。`, `For this year only: place what the picture shows, and change it around 4 February ${reading.year + 1}. Green is good, red needs care. For the reasons, see "Each palace".`)}</p>
          <YearLayoutMap reading={reading} floors={[overlay]} split={split} que={[que]} />
          <div className="mt-3"><PlacementList reading={reading} floors={[overlay]} split={split} que={[que]} /></div>
          <button type="button" onClick={() => showLayer("items")} className="mt-2 text-xs px-3 py-1.5 rounded-full bg-[#2e6b4f] text-white">{tr("在户型图上看位置", "Show on the floor plan")}</button>
          <p className="text-[10px] opacity-40 mt-2">{tr("術語：", "Terms: ")}{YEAR_MAP_TERMS}</p>
        </div>
      )}
      {rtab === "rooms" && <RoomCard reading={reading} overlay={overlay} split={split} onPick={(x) => { setMk(x); setLayers((l) => ({ ...l, marks: true })); toLayers(); }} />}
      {rtab === "wealth" && (reading.residents.length > 0
        ? <WealthCard reading={reading} who={Math.min(who, reading.residents.length - 1)} setWho={setWho} onShow={() => showLayer("wealth")} shown={layers.wealth} />
        : <div className={card}><p className="text-sm opacity-70">{tr("先在「修改」里选住在这里的家人，才算得出财位。", "Choose who lives here (Edit) to see the money spots.")}</p></div>)}
      {rtab === "dragon" && <DragonCard reading={reading} onShow={() => showLayer("dragon")} shown={layers.dragon} />}
      {rtab === "gate" && <GateCard reading={reading} onShow={() => showLayer("gate")} shown={layers.gate} />}
      {rtab === "naqi" && <NaQiCard reading={reading} overlay={overlay} onShow={() => showLayer("naqi")} shown={layers.naqi} />}
      {rtab === "longmen" && <LongMenCard reading={reading} onShow={() => showLayer("longmen")} shown={layers.longmen} />}
      {rtab === "wugui" && <WuGuiCard reading={reading} onShow={() => showLayer("wugui")} shown={layers.wugui} />}
      {rtab === "palace" && palaceList}
    </>
  );
  const facePreview = form.faceDeg !== "" && !Number.isNaN(Number(form.faceDeg)) ? mountainOf(Number(form.faceDeg)) : "";

  return simplify(
    <div className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-5">
      <div className="rounded-2xl px-5 py-4 text-white bg-gradient-to-br from-[#123c2f] via-[#2e6b4f] to-[#c9a24a] flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-widest">{tr("风水 · 我的房子", "Feng Shui · My Home")}</h2>
          <p className="text-xs opacity-85">{tr("玄空飞星宅盘 · 画在你自己的户型图上", "Flying-star chart, drawn on your own floor plan")}</p>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          {houses.length > 0 && (
            <select value={id ?? ""} onChange={(e) => { setId(Number(e.target.value)); setEditing(false); setSelected(null); }} className="bg-white/90 text-ink rounded-lg px-3 py-1.5 text-sm outline-none">
              {houses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          )}
          <button type="button" onClick={() => startEdit(null)} className="text-sm px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25">{tr("＋ 新增房子", "+ Add a home")}</button>
        </div>
      </div>
      {error && <p className="text-xs text-seal mt-3">{error}</p>}
      {house && !editing && (
        <div className="flex gap-1.5 mt-3">
          {([["plan", "户型 · 宅盘", "Floor plan & chart"], ["ext", "居家外局", "Outside the home"]] as const).map(([k, zh, en]) => (
            <button key={k} type="button" onClick={() => setView(k)} className={"text-sm px-4 py-1.5 rounded-full border font-semibold " + (view === k ? "bg-[#2e6b4f] text-white border-[#2e6b4f]" : "bg-white dark:bg-panel border-black/15 dark:border-white/20")}>{tr(zh, en)}</button>
          ))}
        </div>
      )}
      {house && !editing && view === "ext" && <HouseExterior reading={reading} env={env} setEnv={setEnv} firstFloor={house.levels?.length ? house.levelName ?? "1楼" : undefined} chat={reading ? <HouseChat houseId={house.id} year={year} kind="ext" /> : undefined} />}

      <div className={(house && !editing && view === "ext" ? "hidden " : "grid ") + "grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-4 mt-4"}>
        <div className="space-y-4 min-w-0">
        <div className={card}>
          {reading ? (
            <>
              <div className="flex flex-wrap gap-2 items-center justify-between mb-3">
                <span className="text-xs opacity-70">{tr("流年", "Year")}</span>
                <YearPicker value={year} onPick={(y) => setYear(Number(y))} />
                {/* 风水报告 (owner 2027-01-02): printable A4 report in a new tab; only the house id and year go in the URL */}
                {house && (
                  <button type="button" onClick={() => window.open(`/house-report.html?house=${house.id}&year=${year}`, "_blank")}
                    className="ml-auto text-xs rounded-lg border border-gold/50 text-gold px-3 py-1.5 hover:bg-gold/10">
                    {tr("📄 生成报告（可存为 PDF）", "📄 Printable report (Chinese)")}
                  </button>
                )}
              </div>
              {house && (
                <div className="flex flex-wrap items-center gap-1.5 mb-2 text-xs">
                  {[{ id: 0, name: house.levelName ?? "1楼" }, ...(house.levels ?? [])].map((l) => (
                    <button key={l.id} type="button" onClick={() => { setLevelId(l.id); setAdjusting(false); }}
                      className={"px-3 py-1 rounded-full border " + (l.id === levelId ? "bg-[#2e6b4f] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/15")}>{l.name}</button>
                  ))}
                  {(house.levels?.length ?? 0) + 1 < 4 && (
                    <button type="button" onClick={addLevel} disabled={busy} className="px-3 py-1 rounded-full border border-dashed border-[#2e6b4f]/60 text-[#2e6b4f] dark:text-[#a5d6a7]">{tr("＋ 加一层", "+ Add floor")}</button>
                  )}
                  <button type="button" onClick={renameLevel} className="opacity-60 hover:opacity-100 underline decoration-dotted">{tr("改名", "Rename")}</button>
                  {level && <button type="button" onClick={removeLevel} className="text-seal opacity-70 hover:opacity-100 underline decoration-dotted">{tr("删除这层", "Delete floor")}</button>}
                  <span className="basis-full text-[11px] opacity-50">{tr("每一层用同一个宅盘（同一个坐向），各放自己的户型图。", "Every floor uses the same chart (same facing), each with its own floor plan.")}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 mb-2 text-xs">
                <span className="opacity-60">{tr("分宫：", "Split:")}</span>
                {([["grid", "九宫格（按墙）", "Grid (by walls)"], ["fan", "八卦扇形（按罗盘）", "Compass wedges"]] as [Split, string, string][]).map(([k, zh, en]) => (
                  <button key={k} type="button" onClick={() => setSplit(k)} className={"px-3 py-1 rounded-full border " + (split === k ? "bg-[#3949ab] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/15")}>{tr(zh, en)}</button>
                ))}
              </div>
              <div ref={stageRef} />
              <PlanStage reading={reading} planUrl={planUrl} fade={fade} overlay={overlay} setOverlay={setOverlay} adjusting={adjusting} autoFit={autoFit} onFitted={() => setAutoFit(false)} layers={layers} selected={selected} onSelect={(n) => { if (n === selected) { setSelected(null); if (rtab === "palace") setRtab("fit"); } else { setSelected(n); setRtab("palace"); } }} split={split} mark={mark} who={who}
                placing={placing} sel={mk} setSel={setMk} linking={linking} onCommit={() => setOpenDirty((n) => n + 1)} locked={locked} que={que} onQue={toggleQue} />
              <div className="flex flex-wrap gap-1.5 mt-3">
                {([["stars", "宅盘飞星", "House stars"], ["year", `${year} 流年飞星（红＝凶）`, `${year} year stars (red = unlucky)`], ["sha", "太岁 · 岁破 · 三煞 · 五黄", "Year hazards"], ["people", "家人吉方", "Family's good spots"], ["ring", "24山", "24 mountains"], ["lines", "24山虚线", "24-mountain lines"], ["fix", "化解・催旺", "Remedies"], ["items", "今年摆设", "This year's objects"], ["dragon", "九运金龙", "Golden dragon"], ["gate", "城门・正零神", "City gate"], ["naqi", "三元纳气", "Air intake"], ["longmen", "龙门八局", "Dragon gate"], ["wugui", "五鬼运财", "Five ghosts"], ["wealth", "财位・财库", "Money spots"], ["marks", "房间・门窗", "Rooms & openings"]] as [keyof Layers, string, string][]).map(([k, zh, en]) => (
                  <button key={k} type="button" onClick={() => toggleLayer(k)}
                    className={"text-xs px-3 py-1.5 rounded-full border " + (layers[k] ? "bg-[#2e6b4f] text-white border-transparent" : "bg-paper dark:bg-ink border-black/10 dark:border-white/15")}>{tr(zh, en)}</button>
                ))}
              </div>
              {inline && (
                <div className="mt-3 rounded-xl border border-[#2e6b4f]/30 dark:border-[#a5d6a7]/30">
                  <div className="flex items-center justify-between px-3 pt-2 text-xs"><b>{tr(...PANEL_NAME[rtab])}</b>
                    <button type="button" onClick={() => { setRtab("fit"); setSelected(null); }} className="px-2 py-0.5 rounded-full border border-black/10 dark:border-white/15">{tr("✕ 收起", "✕ Close")}</button></div>
                  {panelBody}
                </div>
              )}
              {house && reading && !adjusting && (() => {
                const btn = (on: boolean) => "px-3 py-1.5 rounded-lg border " + (on ? "bg-[#2e7d32] text-white border-transparent" : "border-black/10 dark:border-white/15");
                const selCls = "bg-paper dark:bg-ink border border-black/10 dark:border-white/15 rounded-lg px-2 py-1.5";
                const start = (p: Place) => { setPlacing(p); setMk(null); setLocked(false); setLayers((l) => ({ ...l, marks: true })); };
                const o = mk?.kind === "op" ? overlay.openings?.[mk.i] : undefined;
                const r = mk?.kind === "room" ? overlay.rooms?.[mk.i] : undefined;
                const st = mk?.kind === "seat" ? overlay.seats?.[mk.i] : undefined;
                return (
                  <div className="mt-2 rounded-xl border border-[#2e7d32]/30 dark:border-[#81c784]/30 px-3 py-2 text-xs space-y-2">
                    {placing ? (
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="font-semibold">{placing.kind === "room" ? `${ROOM_LABEL[placing.t][0]} ${tr(ROOM_LABEL[placing.t][1], ROOM_LABEL[placing.t][2])}` : placing.kind === "seat" ? `${SEAT_LABEL[placing.t][0]} ${tr(SEAT_LABEL[placing.t][1], SEAT_LABEL[placing.t][2])}` : placing.kind === "que" ? tr("▨ 缺角", "▨ Missing corner") : placing.kind === "door" ? tr("🚪 门", "🚪 Door") : tr("🪟 窗", "🪟 Window")}</span>
                        <span className="opacity-70">{placing.kind === "que" ? tr("点图上缺掉的那一方（按你现在选的分宫：九宫格或八卦扇形），再点一次取消。那一方缺了超过三分之一才算；阳台、车廊不算。", "Tap the side that is missing (square or wedge, as the plan is split now); tap again to undo. It counts when over a third is missing; balconies and car porches don't.") : tr("在户型图上点一下位置就放好；可以连续放。", "Tap the plan to place; you can add several.")}</span>
                        <button type="button" onClick={() => { setPlacing(null); setLocked(true); }} className={btn(true)}>{tr("✓ 完成并锁定", "✓ Done (lock)")}</button>
                      </div>
                    ) : (<>
                      <div className="flex flex-wrap gap-2 items-center">
                        <button type="button" onClick={() => setLocked(!locked)} className={"px-3 py-1.5 rounded-lg border font-semibold " + (locked ? "border-[#2e6b4f]/40 text-[#2e6b4f] dark:text-[#a5d6a7]" : "bg-[#c9a24a] text-white border-transparent")}>
                          {locked ? tr("🔒 已锁定（滑动不会拖到）· 点这里解锁", "🔒 Locked (scrolling won't move them) · tap to unlock") : tr("🔓 可以拖动 · 调好后点这里锁定", "🔓 Movable · tap to lock when done")}</button>
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="font-semibold w-14">{tr("门窗：", "Openings:")}</span>
                        <button type="button" onClick={() => { start({ kind: "door" }); setLayers((l) => ({ ...l, naqi: true })); }} className={btn(false)}>{tr("🚪 放门", "🚪 Add door")}</button>
                        <button type="button" onClick={() => { start({ kind: "window" }); setLayers((l) => ({ ...l, naqi: true })); }} className={btn(false)}>{tr("🪟 放窗", "🪟 Add window")}</button>
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="font-semibold w-14">{tr("房间：", "Rooms:")}</span>
                        <select value={roomType} onChange={(e) => setRoomType(e.target.value as RoomType)} className={selCls} aria-label={tr("房间类型", "Room type")}>
                          {(Object.keys(ROOM_LABEL) as RoomType[]).map((k) => <option key={k} value={k}>{ROOM_LABEL[k][0]} {tr(ROOM_LABEL[k][1], ROOM_LABEL[k][2])}</option>)}
                        </select>
                        <button type="button" onClick={() => start({ kind: "room", t: roomType })} className={btn(false)}>{tr("🏷 放房间", "🏷 Add room")}</button>
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="font-semibold w-14">{tr("缺角：", "Corners:")}</span>
                        <button type="button" onClick={() => setPlacing({ kind: "que" })} className={btn(false)}>{tr("▨ 标缺角", "▨ Mark missing corner")}</button>
                        <span className="opacity-70">{que.length ? tr(`已标：${que.map((n) => DIR_ZH[n]).join("、")}`, `${que.length} marked`) : tr("房子不是方正的才要标", "Only if the home isn't a full rectangle")}
                          {levelId ? (ownQue ? tr("（只算这一层）", " (this floor only)") : tr(`（和${house.levelName ?? "1楼"}一样；这一层不同就直接标）`, " (same as the first floor; mark here if this floor differs)"))
                            : que.length ? tr("（和「居家外局」同步）", " (same as the \"Outside the home\" list)") : ""}</span>
                        {ownQue && <button type="button" onClick={() => setLevelQue(undefined)} className="underline decoration-dotted opacity-70">{tr(`改回和${house.levelName ?? "1楼"}一样`, "Same as first floor again")}</button>}
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="font-semibold w-14">{tr("立极点：", "Spots:")}</span>
                        <select value={seatType} onChange={(e) => setSeatType(e.target.value as SeatType)} className={selCls} aria-label={tr("立极点", "Spot")}>
                          {(Object.keys(SEAT_LABEL) as SeatType[]).map((k) => <option key={k} value={k}>{SEAT_LABEL[k][0]} {tr(SEAT_LABEL[k][1], SEAT_LABEL[k][2])}</option>)}
                        </select>
                        <button type="button" onClick={() => start({ kind: "seat", t: seatType })} className={btn(false)}>{tr("◎ 放立极点", "◎ Add spot")}</button>
                      </div>
                    </>)}
                    {!placing && o && (
                      <div className="flex flex-wrap gap-1.5 items-center rounded-lg bg-paper dark:bg-ink px-2 py-1.5">
                        <span className="opacity-70">{tr(`这${o.k === "door" ? "扇门" : "个窗"}通到：`, "Opens to:")}</span>
                        <button type="button" onClick={() => setOpening(mk!.i, { out: true })} className={"px-2 py-1 rounded-lg border " + (o.out ? "bg-[#2e6b4f] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{tr("屋外（外气）", "Outside")}</button>
                        <button type="button" onClick={() => setOpening(mk!.i, { out: false })} className={"px-2 py-1 rounded-lg border " + (!o.out ? "bg-[#2e6b4f] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{tr("屋里（内气）", "Inside")}</button>
                        {locked ? <span className="opacity-50">{tr("（解锁后可删除）", "(unlock to delete)")}</span> : <button type="button" onClick={() => setOpening(mk!.i, null)} className="px-2 py-1 rounded-lg border border-seal/50 text-seal">{tr("删除", "Delete")}</button>}
                      </div>
                    )}
                    {!placing && r && (
                      <div className="flex flex-wrap gap-1.5 items-center rounded-lg bg-paper dark:bg-ink px-2 py-1.5">
                        <span className="opacity-70">{tr("这个房间是：", "This room is:")}</span>
                        <select value={r.t} onChange={(e) => editMark("rooms", mk!.i, { t: e.target.value as RoomType })} className={selCls}>
                          {(Object.keys(ROOM_LABEL) as RoomType[]).map((k) => <option key={k} value={k}>{ROOM_LABEL[k][0]} {tr(ROOM_LABEL[k][1], ROOM_LABEL[k][2])}</option>)}
                        </select>
                        {locked ? <span className="opacity-50">{tr("（解锁后可删除）", "(unlock to delete)")}</span> : <button type="button" onClick={() => editMark("rooms", mk!.i, null)} className="px-2 py-1 rounded-lg border border-seal/50 text-seal">{tr("删除", "Delete")}</button>}
                      </div>
                    )}
                    {!placing && st && (
                      <div className="flex flex-wrap gap-1.5 items-center rounded-lg bg-paper dark:bg-ink px-2 py-1.5">
                        <span className="opacity-70">{SEAT_LABEL[st.t][0]} {tr(SEAT_LABEL[st.t][1], SEAT_LABEL[st.t][2])}：</span>
                        <span className="opacity-70">{tr("朝向", "Facing")}</span>
                        <button type="button" onClick={() => editMark("seats", mk!.i, { f: ((((st.f ?? 0) - 45) % 360) + 360) % 360 })} className="px-2 py-1 rounded-lg border border-[#c9a24a]/60" aria-label={tr("向左转", "Turn left")}>↺</button>
                        <button type="button" onClick={() => editMark("seats", mk!.i, { f: ((st.f ?? -45) + 45) % 360 })} className="px-2 py-1 rounded-lg border border-[#c9a24a]/60" aria-label={tr("向右转", "Turn right")}>↻</button>
                        {st.f === undefined && <span className="basis-full opacity-70">{tr("按 ↻ 把 ▲ 转到人面对的方向（床＝脚那头；书桌、沙发＝坐着看出去；灶、神台＝它的正面），就能看龙过堂／虎过堂。", "Turn the ▲ to the way the person faces (bed: toward the feet; desk, sofa: looking out; stove, altar: its front) to check which side the door is on.")}</span>}
                        <button type="button" onClick={() => setLinking(!linking)} className={"px-2 py-1 rounded-lg border " + (linking ? "bg-[#c9a24a] text-white border-transparent" : "border-[#c9a24a]/60")}>
                          {linking ? tr("✓ 选好了", "✓ Done") : tr(`选这个房间的门窗（已选 ${st.ops.length}）`, `Pick this room's doors/windows (${st.ops.length})`)}</button>
                        {locked ? <span className="opacity-50">{tr("（解锁后可删除）", "(unlock to delete)")}</span> : <button type="button" onClick={() => editMark("seats", mk!.i, null)} className="px-2 py-1 rounded-lg border border-seal/50 text-seal">{tr("删除", "Delete")}</button>}
                        {linking && <span className="basis-full opacity-70">{tr("点图上的门窗，把这个房间的门和窗连到这个位置（再点一次取消）。", "Tap the doors and windows of this room on the plan (tap again to remove).")}</span>}
                      </div>
                    )}
                    {!placing && !mk && <p className="opacity-60">{tr("放好后解锁可以拖动微调，调好就锁定（手机上滑动就不会拖到）；点一下标记可以修改。门窗：绿色＝收到旺气，灰色＝衰气。立极点（床头、书桌、灶头…）要再选它房间的门窗，才能算这个房间收什么气。", "Unlock to drag marks, lock again when done; tap a mark to change it. Green opening = good air. For a spot (bed, desk, stove…), pick its room's doors and windows to see that room's air.")}</p>}
                  </div>
                );
              })()}
              {house && (
                <div className="flex flex-wrap gap-2 items-center mt-3 text-xs">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/15">{cur?.hasPlan ? tr("换户型图", "Replace plan") : tr("📐 上传户型图", "📐 Upload floor plan")}</button>
                  {planUrl && (
                    <label className="flex items-center gap-1.5 opacity-80">{tr("户型图深浅", "Plan strength")}
                      <input type="range" min={0.15} max={1} step={0.05} value={fade} onChange={(e) => setFade(Number(e.target.value))} className="w-24 accent-[#2e6b4f]" aria-label={tr("户型图深浅", "Plan strength")} />
                    </label>
                  )}
                  {adjusting ? (
                    <>
                      <span className="opacity-70">{tr("大门在图的：", "Door side:")}</span>
                      {SIDE_LABEL.map(([zh, en], i) => (
                        <button key={i} type="button" onClick={() => setOverlay({ ...overlay, side: i as HouseOverlay["side"] })} className={"px-2.5 py-1 rounded-lg border " + (overlay.side === i ? "bg-[#c9a24a] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{tr(zh, en)}</button>
                      ))}
                      <button type="button" onClick={saveOverlay} className="px-3 py-1.5 rounded-lg bg-[#2e6b4f] text-white">{tr("完成对齐", "Done")}</button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setAdjusting(true)} className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/15">{tr("调整九宫位置", "Line up the grid")}</button>
                  )}
                </div>
              )}
              <p className="text-[11px] opacity-60 mt-2">
                {adjusting ? tr("把 4 个圆点（1 左上、2 右上、3 右下、4 左下）各拖到房子外墙的 4 个角；两条对角线的交点就是太极（中心）。在九宫里面拖动可整体移动。最后选大门在图的哪一边。", "Drag the 4 dots (1 top-left, 2 top-right, 3 bottom-right, 4 bottom-left) onto the 4 outer corners of the house; where the diagonals cross is the centre. Drag inside the grid to move it all. Then choose the door side.")
                  : tr("每宫大字：左＝山星（人丁、健康），右＝向星（钱财），下面小字＝运星。绿色＝当旺，红色＝要化解。点一宫看白话说明。" + (split === "grid" ? "九宫格按墙画，边界跟罗盘（蓝色24山）只是接近；要准就切「八卦扇形」。" : "八卦扇形：从太极按罗盘每45°一宫，每宫刚好包住3个山。"), "Big numbers: left = people & health star, right = money star; small = period star. Green = strong now, red = needs a remedy. Tap a palace for a plain explanation.")}
              </p>
              <p className="text-[11px] opacity-50 mt-0.5">{tr(`術語：${reading.period}运 ${reading.sit}山${reading.face}向（${reading.faceDeg}°，偏中线 ${reading.offset}°，${reading.ti ? "替卦" : "下卦"}）；山星${reading.mountainFlight}飞、向星${reading.waterFlight}飞；讲义 pp.89-95, 239。`, `Terms: ${reading.period}运 ${reading.sit}山${reading.face}向（${reading.faceDeg}°，${reading.ti ? "替卦" : "下卦"}）。`)}</p>
            </>
          ) : (
            <p className="text-sm opacity-60">{tr("先在右边填房子的资料。", "Fill in your home's details on the right first.")}</p>
          )}
        </div>
        {house && reading && <HouseChat houseId={house.id} year={year} />}
        </div>

        <div className="space-y-4 min-w-0 lg:sticky lg:top-2 lg:self-start lg:max-h-[calc(100vh-1rem)] lg:overflow-y-auto lg:pr-1">
          {(editing || !house) ? (
            <div className={card}>
              <p className="text-base font-semibold mb-2">{house ? tr("修改房子资料", "Edit home") : tr("新增房子", "Add a home")}</p>
              <label className="block text-xs opacity-60 mt-2 mb-1">{tr("名称", "Name")}</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={tr("例如：我的公寓", "e.g. My flat")} className={input} />
              <label className="block text-xs opacity-60 mt-3 mb-1">{tr("向的度数（站在大门口往外看，用手机指南针量）", "Facing bearing (stand at the front door looking out; use a phone compass)")}</label>
              <div className="flex gap-2 items-center">
                <input value={form.faceDeg} onChange={(e) => setForm({ ...form, faceDeg: e.target.value })} inputMode="decimal" placeholder="212" className={input} />
                <span className="text-sm whitespace-nowrap min-w-[70px]">{facePreview && tr(`${facePreview}向`, `${facePreview} facing`)}</span>
              </div>
              <label className="block text-xs opacity-60 mt-3 mb-1">{tr("入伙或大装修完成的年份（决定是几运的房子）", "Year you moved in or finished a major renovation (sets the period)")}</label>
              <input value={form.moveInYear} onChange={(e) => setForm({ ...form, moveInYear: e.target.value })} inputMode="numeric" placeholder="2015" className={input} />
              {members.length > 0 && (
                <>
                  <label className="block text-xs opacity-60 mt-3 mb-1">{tr("住在这里的人", "Who lives here")}</label>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const on = form.residentIds.includes(m.id);
                      return <button key={m.id} type="button" onClick={() => setForm({ ...form, residentIds: on ? form.residentIds.filter((x) => x !== m.id) : [...form.residentIds, m.id] })}
                        className={"text-xs px-3 py-1.5 rounded-full border " + (on ? "bg-[#2e6b4f] text-white border-transparent" : "border-black/10 dark:border-white/15")}>{m.name}</button>;
                    })}
                  </div>
                </>
              )}
              <div className="flex gap-2 mt-4">
                <button type="button" onClick={save} disabled={busy} className="flex-1 py-2 rounded-xl text-white font-medium bg-gradient-to-r from-[#1d5a43] to-[#c9a24a] disabled:opacity-50">{busy ? tr("保存中…", "Saving…") : tr("保存并排盘", "Save and chart")}</button>
                {house && <button type="button" onClick={() => setEditing(false)} className="px-4 rounded-xl border border-black/10 dark:border-white/15 text-sm">{tr("取消", "Cancel")}</button>}
              </div>
            </div>
          ) : reading && (
            <div className={card}>
              <div className="flex justify-between items-start">
                <p className="text-base font-semibold">{house.name}</p>
                <span className="flex gap-2 text-xs"><button type="button" onClick={() => startEdit(house)} className="opacity-70 hover:opacity-100">{tr("修改", "Edit")}</button><button type="button" onClick={remove} className="text-seal opacity-70 hover:opacity-100">{tr("删除", "Delete")}</button></span>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                <div className="rounded-xl bg-paper dark:bg-ink p-2"><span className="opacity-60">{tr("房子", "Home")}</span><b className="block text-base">{reading.period}{tr("运", "")} · {reading.face}{tr("向", "")}</b></div>
                <div className="rounded-xl bg-paper dark:bg-ink p-2"><span className="opacity-60">{tr("现在", "Now")}</span><b className="block text-base">{reading.nowPeriod}{tr("运", " period")}</b></div>
                <div className="rounded-xl bg-paper dark:bg-ink p-2"><span className="opacity-60">{tr("现在最旺", "Strongest now")}</span><b className="block text-sm leading-tight text-[#2e7d32] dark:text-[#81c784]">{tr("钱财", "Money")} {reading.bestMoney.join("、") || "—"}<br />{tr("人丁", "People")} {reading.bestPeople.join("、") || "—"}</b></div>
              </div>
              {reading.patterns.map((p) => PATTERN_PLAIN[p] && (
                <p key={p} className="text-sm mt-2"><b className={p === "旺山旺向" || p.endsWith("合十") ? "text-[#2e7d32] dark:text-[#81c784]" : p === "上山下水" || (/吟$/.test(p) && !reading.centreFive?.exempt) ? "text-seal" : ""}>{p}</b>：{tr(...patternPlain(reading, p)!)}</p>
              ))}
              <p className="text-[11px] opacity-50 mt-2">{tr("格局按入伙那一运看；「现在最旺」按现在这一运看。", "The layout is judged for the period you moved in; \"strongest now\" uses the current period.")}</p>
            </div>
          )}
          {reading && !editing && (
            <div className="flex flex-wrap gap-1.5 sticky top-0 z-10 py-1 bg-paper/90 dark:bg-ink/90 backdrop-blur rounded-xl">
              {(["fit", "map", "rooms", "palace"] as const).map((k) => { const on = rtab === k || (inline && k === "fit"); return (
                <button key={k} type="button" onClick={() => { setRtab(k); if (k !== "palace") setSelected(null); if (k === "map") setLayers(itemsOn); else setLayers((l) => (l.items ? { ...l, items: false, stars: true } : l)); }} className={"text-xs px-3 py-1 rounded-full border font-semibold " + (on ? "bg-[#2e6b4f] text-white border-[#2e6b4f]" : "bg-white dark:bg-panel border-black/15 dark:border-white/20")}>{tr(...PANEL_NAME[k])}</button>); })}
              {detailOpen && isLg && (
                <span className="text-xs pl-3 pr-1 py-1 rounded-full font-semibold bg-[#2e6b4f] text-white inline-flex items-center gap-1">{tr(...PANEL_NAME[rtab])}
                  <button type="button" onClick={() => setRtab("fit")} className="px-1.5 rounded-full hover:bg-white/20" aria-label={tr("收起", "Close")}>✕</button></span>
              )}
            </div>
          )}
          {reading && !editing && (inline ? <FitCard reading={reading} overlay={overlay} split={split} env={env} que={que} setEnv={setEnv} onShow={showLayer} /> : panelBody)}
          {reading && editing && palaceList}
        </div>
      </div>
      <div className={"mt-4" + (house && !editing && view === "ext" ? " hidden" : "")}>
        <MonthlyLayoutCard reading={reading} marked={mark} onMark={(p) => { setMark(p); if (p) stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />
      </div>
    </div>,
  );
}

// 「今年一图」: the simple one-picture 流年 layout (owner 2027-01-02: 「可否把我们的portal和报告有一栏是如此简单化布局？」).
// Shared by 我的房子 (panel) and the printed 风水报告, so both always say the same.
// Star → object is the teacher's yearly sheet (2022 and 2027 use the same list, so it goes by the star, not by the year):
// 1 water feature, 2 coins, 3 red cloth, 4 books + water-grown plant, 5 coins, 6 seal, 7 mind the door, 8 water feature + clean,
// 9 clean and bright; 太歲 / 歲破 / 三煞 / 五黃 = no renovation. That sheet is for everybody. This one is for one home, so an object
// the home's own rules forbid is swapped and the reason is printed under the picture:
//  - no water on a 三元納氣 得運 side, the 正神 side, a palace with the 宅盤's 5, a 旺/生 山星, or where a remedy avoids 水
//    (same water rule as 布局总览). 財位 then takes a red mat (course: 流水 or 红地毯 both work), 貴人 takes metal (金生水), the plant a soil pot;
//    A plant in a small bottle of still water is NOT a water feature (owner 2027-01-02): the 补习班 recording agrees with 水种植物 on a
//    文昌 in the 西北 (a 得運 side) and the 2027 sheet puts it in the 南 (正神), so only a 宅盤 5 or a weak star that fears 水 swaps it for soil;
//  - a 缺角 palace with no room marked in it gets nothing (owner 2027-01-02);
//  - 常年 (`long`): 聚寶盆 on the 庫池 (頂級理氣 作業參考 pp.10, 35), dry; 觀音竹 where the 宅盤 has 1+4 (6 stalks) or 1+6 (4 stalks), so the
//    number makes ten with the star (Day5-1, Day2-PM-1 recordings); not in a bedroom;
//  - no red (火) where the house has a star that fire would feed (宅盤 5, …).
import { missingAt, openingInfo, roomsAt, ROOM_LABEL, type Split } from "./MyHouse";
import type { HouseOverlay, HousePalace, HouseReading, RoomType } from "../lib/api";
import { tr } from "../lib/i18n";

type Two = [string, string];
const DIR: Record<number, Two> = { 1: ["正北", "North"], 2: ["西南", "Southwest"], 3: ["正东", "East"], 4: ["东南", "Southeast"], 5: ["中宫", "Centre"], 6: ["西北", "Northwest"], 7: ["正西", "West"], 8: ["东北", "Northeast"], 9: ["正南", "South"] };
/** narrow English squares on a phone */
const SHORT: Record<number, string> = { 1: "N", 2: "SW", 3: "E", 4: "SE", 5: "Centre", 6: "NW", 7: "W", 8: "NE", 9: "S" };
const MEAN: Record<number, { t: Two; good: boolean }> = {
  1: { t: ["贵人", "Helpful people"], good: true }, 2: { t: ["病符", "Illness"], good: false }, 3: { t: ["是非", "Quarrels"], good: false },
  4: { t: ["文昌・桃花", "Study & romance"], good: true }, 5: { t: ["五黄", "Worst star"], good: false }, 6: { t: ["官星", "Career"], good: true },
  7: { t: ["盗劫", "Theft & loss"], good: false }, 8: { t: ["财位", "Money"], good: true }, 9: { t: ["喜庆", "Joy"], good: true },
};
const MARK: Record<string, Two> = { 太歲: ["太岁", "Tai Sui"], 歲破: ["岁破", "Year Breaker"], 三煞: ["三煞", "Three Killings"] };
export type Item = { icon: string; t: Two };
const I = {
  water: { icon: "⛲", t: ["流水摆设", "Water feature"] }, coins: { icon: "🪙", t: ["铜钱", "Copper coins"] }, anren: { icon: "🥣", t: ["安忍水或铜钱", "Salt-water bowl or coins"] }, red: { icon: "🟥", t: ["红布", "Red cloth"] },
  books: { icon: "📚", t: ["书籍", "Books"] }, hydro: { icon: "🌿", t: ["水培植物", "Plant grown in water"] }, seal: { icon: "🔖", t: ["印章", "A seal (stamp)"] },
  door: { icon: "🚪", t: ["注意门户", "Lock up well"] }, clean: { icon: "✨", t: ["保持干净明亮", "Keep clean and bright"] }, noDig: { icon: "🔨", t: ["不装修动土", "No building work"] },
  bamboo6: { icon: "🎋", t: ["6 支观音竹", "6 lucky bamboo"] }, bamboo4: { icon: "🎋", t: ["4 支观音竹", "4 lucky bamboo"] }, bowl: { icon: "🏺", t: ["聚宝盆", "Treasure bowl"] },
  pot: { icon: "🪴", t: ["泥土盆栽", "Plant in soil"] }, metal: { icon: "🔔", t: ["金属摆设", "Metal ornament"] }, mat: { icon: "🟥", t: ["红色地毯", "Red mat"] }, quiet: { icon: "🤫", t: ["保持安静，少走动", "Keep it quiet"] },
} satisfies Record<string, Item>;

export interface YearCell { n: number; star: number; marks: Two[]; items: Item[]; swaps: Two[]; /** kept all year round, not a yearly object */ long: Item[]; /** 缺角 and no room there: nothing to place */ gone: boolean }

/** a weak star here that water would feed (its long-term 化 avoids 水) */
const fears = (p: HousePalace) => p.remedies.some((m) => m.action === "化" && m.scope === "long" && m.avoid === "水");

/** why water is not for this palace of this home (null = fine) */
export function noWater(r: HouseReading, n: number): Two | null {
  const p = r.palaces.find((x) => x.n === n)!;
  const strong = (s: string) => s === "旺" || s === "生";
  if (n === r.zhengLing.zheng) return ["这一方现在宜实不宜水", "this side should stay solid and dry in the current 20-year period"];
  if (p.mountain === 5 || p.water === 5) return ["你家这一方本身有五黄，见水会引动", "your home's own 5 star sits here and water would stir it"];
  if (r.naQi.good.includes(n)) return ["这一方现在宜开窗进气，不宜见水", "this side wants fresh air, not water, in the current 20-year period"];
  if (strong(p.mountainStrength) && !strong(p.waterStrength)) return ["你家这一方旺健康，见水反而不利", "this side supports your family's health, and water weakens that"];
  if (fears(p)) return ["你家这一方有颗弱星怕水", "a weak star in your home gets worse with water here"];
  return null;
}

/** rooms marked in each palace, all given floors together */
const roomsOf = (r: HouseReading, floors: HouseOverlay[], split: Split) => (n: number): RoomType[] => [...new Set(floors.flatMap((o) => roomsAt(r, o, split, n)))];
/** flowing water: never in a bedroom or toilet, not advised in a kitchen (course recordings) */
const WET_OK: RoomType[] = ["living", "dining", "study", "altar", "store", "foyer"];
const has = (p: { mountain: number; water: number }, a: number, b: number) => (p.mountain === a && p.water === b) || (p.mountain === b && p.water === a);

export function yearCells(r: HouseReading, floors: HouseOverlay[] = [], split: Split = "fan", que: number[][] = []): YearCell[] {
  const missing = missingAt(r, floors, split, que);
  const roomsIn = roomsOf(r, floors, split);
  return r.palaces.map((p) => {
    const s = p.year, items: Item[] = [], swaps: Two[] = [], long: Item[] = [];
    const marks = p.yearMarks.filter((m) => MARK[m]).map((m) => MARK[m]);
    if (missing.includes(p.n)) return { n: p.n, star: s, marks, items: s === 7 ? [I.door] : [], swaps, long, gone: true };
    const here = roomsIn(p.n), names = here.map((t) => ROOM_LABEL[t]);
    const dry = p.n === 5 ? null : noWater(r, p.n);
    /** the stars allow water, but every room marked here is a bedroom / toilet / kitchen */
    const wetRoom: Two | null = here.length && !here.some((t) => WET_OK.includes(t))
      ? [`那里是${names.map((x) => x[1]).join("、")}，不放流水`, `that is your ${names.map((x) => x[2].toLowerCase()).join(" and ")}, where flowing water doesn't belong`] : null;
    const noFlow = dry ?? wetRoom;
    const noFire = p.mountain === 5 || p.water === 5 || p.remedies.some((m) => m.action === "化" && m.avoid === "火");
    const swap = (from: Item, to: Item, why: Two) => { items.push(to); swaps.push([`${DIR[p.n][0]}：一般放${from.t[0]}，但${why[0]}，改为「${to.t[0]}」。`, `${DIR[p.n][1]}: usually "${from.t[1]}", but ${why[1]}, so "${to.t[1]}" instead.`]); };
    const fire: Two = ["你家这一方有颗坏星怕红色（火）", "red (fire) would feed a bad star in your home here"];
    if (p.n === 5 && [1, 4, 6, 8, 9].includes(s)) items.push(I.clean); // the teacher's sheet places nothing in the centre for a good star
    else if (s === 1) { if (noFlow) swap(I.water, I.metal, noFlow); else items.push(I.water); }
    else if (s === 8) { if (!noFlow) items.push(I.water); else if (!noFire) swap(I.water, I.mat, noFlow); else swaps.push([`${DIR[p.n][0]}：一般放流水摆设，但${noFlow[0]}；也不适合放红色，所以保持干净明亮就好。`, `${DIR[p.n][1]}: usually a water feature, but ${noFlow[1]}; red doesn't suit it either, so just keep it clean and bright.`]); items.push(I.clean); }
    else if (s === 4) { items.push(I.books); const wet = p.mountain === 5 || p.water === 5 || fears(p) ? dry : null; // dry is null in the centre
      if (wet) swap(I.hydro, I.pot, wet); else items.push(I.hydro); }
    else if (s === 2 && p.remedies.some((m) => m.scope === "year" && m.star === 2 && m.element === "火"))
      swap(I.coins, I.red, ["你家这一方有颗 3，今年 2 来了会变成「争吵」的组合，要用红色化", "your home has a 3 here, and with this year's 2 it turns into a quarrel pattern that red settles"]);
    else if (s === 2) items.push(I.coins);
    else if (s === 5) items.push(I.anren);
    else if (s === 3) { if (noFire) swap(I.red, I.quiet, fire); else items.push(I.red); }
    else if (s === 6) items.push(I.seal);
    else if (s === 7) items.push(I.door);
    else items.push(I.clean);
    if (p.yearMarks.length || s === 5) items.push(I.noDig);
    if (p.n !== 5 && !fears(p)) { if (has(p, 1, 4)) long.push(I.bamboo6); else if (has(p, 1, 6)) long.push(I.bamboo4); }
    if (PAL[r.longMen.kuChi.mountain] === p.n) long.push(I.bowl);
    return { n: p.n, star: s, marks, items, swaps, long, gone: false };
  });
}

// ── 摆在家里哪里 (owner 2027-01-02: 「哪里该摆印章？书本？红布…所有摆设对比家里宫位」) ─────────────────────────────────────
// Each object against the room(s) marked in its palace. Which furniture it goes on is everyday advice (本站), not a course rule.
const WHERE: Record<string, { rooms: RoomType[]; t: Two }> = {
  铜钱: { rooms: ["living", "dining", "study", "store", "kitchen", "master", "bedroom", "kids", "altar", "foyer"], t: ["放在柜面或不显眼的角落，六个", "six coins on a cabinet or in a quiet corner"] },
  安忍水或铜钱: { rooms: ["living", "dining", "study", "store", "kitchen", "master", "bedroom", "kids", "altar", "foyer"], t: ["陶瓷碗放半碗粗盐、水和六个铜钱，放通风不显眼处；或只放六个铜钱", "a ceramic bowl half full of coarse salt, with water and six copper coins, somewhere airy and out of sight; or just the coins"] },
  红布: { rooms: ["living", "dining", "study", "master", "bedroom", "kids", "store", "kitchen", "altar", "foyer"], t: ["铺在柜面或桌面，离炉火远一点", "spread on a cabinet or table, away from the stove"] },
  红色地毯: { rooms: ["foyer", "living", "dining", "study", "master", "bedroom", "kids", "store", "altar"], t: ["铺在地上", "on the floor"] },
  流水摆设: { rooms: WET_OK, t: ["放在柜面或地上，水要干净、一直流动", "on a cabinet or the floor; keep the water clean and moving"] },
  金属摆设: { rooms: ["living", "dining", "study", "master", "bedroom", "kids", "store", "altar", "kitchen", "foyer"], t: ["放在柜面或书桌上，白色、金色都可以", "on a cabinet or desk, white or gold"] },
  书籍: { rooms: ["study", "kids", "living", "master", "bedroom", "dining", "store", "altar"], t: ["放在书桌或书架上，摆整齐", "on a desk or shelf, neatly arranged"] },
  水培植物: { rooms: ["study", "living", "dining", "kitchen", "altar", "foyer"], t: ["小瓶静水，放在书桌或窗边，常换水；不放睡房", "a small vase of still water on a desk or by the window; change the water often; not in a bedroom"] },
  泥土盆栽: { rooms: ["study", "living", "dining", "kitchen", "altar", "foyer"], t: ["放在书桌或窗边，要真的植物；不放睡房", "on a desk or by the window; a real plant; not in a bedroom"] },
  "6 支观音竹": { rooms: ["study", "living", "dining", "altar", "foyer"], t: ["一小瓶静水插 6 支，常换水，不和铜钱、金属放在一起；不放睡房", "6 stalks in a small vase of still water, changed often, away from coins and metal; not in a bedroom"] },
  "4 支观音竹": { rooms: ["study", "living", "dining", "altar", "foyer"], t: ["一小瓶静水插 4 支，常换水，不和铜钱、金属放在一起；不放睡房", "4 stalks in a small vase of still water, changed often, away from coins and metal; not in a bedroom"] },
  聚宝盆: { rooms: ["living", "study", "foyer", "dining", "store", "master", "bedroom", "altar"], t: ["口小、有盖，里面放五谷，不加水，周围不堆杂物", "small mouth, with a lid, filled with five kinds of grain, no water; keep the spot tidy"] },
  印章: { rooms: ["study", "living", "master", "bedroom", "dining", "kids", "store", "altar", "foyer"], t: ["放在书桌、书架或柜面上", "on a desk, shelf or cabinet"] },
};
export interface Placement { n: number; item: Item; state: "ok" | "no" | "ask"; where: Two }
export function placements(r: HouseReading, floors: HouseOverlay[], split: Split, que: number[][] = []): Placement[] {
  const roomsIn = roomsOf(r, floors, split), marked = floors.some((o) => (o.openings ?? []).length);
  const out: Placement[] = [];
  for (const c of yearCells(r, floors, split, que)) for (const item of [...c.items, ...c.long]) {
    if (item === I.door) {
      const ops = floors.flatMap((o) => (o.openings ?? []).filter((x) => x.out && openingInfo(r, o, x).palace === c.n));
      const door = ops.some((x) => x.k === "door"), win = ops.some((x) => x.k === "window");
      out.push({ n: c.n, item, state: marked ? "ok" : "ask", where: !marked ? ["图上还没标门窗，标了才能对", "mark your doors and windows on the plan to check this"]
        : ops.length ? [`你家这一方有${[door && "门", win && "窗"].filter(Boolean).join("和")}，出门和睡前要锁好`, `you have a ${[door && "door", win && "window"].filter(Boolean).join(" and a ")} here: lock up when you go out and at night`]
          : ["你家这一方没有标对外的门窗，平常留意就好", "no outside door or window is marked here, so normal care is enough"] });
      continue;
    }
    const w0 = WHERE[item.t[0]]; if (!w0) continue;
    const ku = r.longMen.kuChi.mountain, w = item !== I.bowl ? w0 : { ...w0, t: [`放在${ku}山这条线上（从全屋中心量），${w0.t[0]}`, `on the ${ku} line, measured from the centre of the home; ${w0.t[1]}`] as Two };
    // this year's 5 or 2 on an outside door: opening and closing stirs it, so 化 matters most here (owner 2027-01-02: main door in 坎, 年星 5)
    if ((item === I.coins || item === I.anren) && !roomsIn(c.n).includes("toilet") && floors.some((o) => (o.openings ?? []).some((x) => x.k === "door" && x.out && openingInfo(r, o, x).palace === c.n))) {
      out.push({ n: c.n, item, state: "ok", where: [`对外的门在这里，天天开关会带动它，一定要化：放门内旁边、不显眼的地方。${w.t[0]}`, `An outside door is here and using it stirs this star, so don't skip this one. Just inside the door, out of sight: ${w.t[1]}`] });
      continue;
    }
    const here = roomsIn(c.n), fit = w.rooms.filter((t) => here.includes(t)).slice(0, 2);
    if (!here.length) out.push({ n: c.n, item, state: "ask", where: [`图上这一方还没标房间。${w.t[0]}`, `no room is marked on this side yet. Put it ${w.t[1]}`] });
    else if (fit.length) out.push({ n: c.n, item, state: "ok", where: [`${fit.map((t) => ROOM_LABEL[t][1]).join("或")}：${w.t[0]}`, `${fit.map((t) => ROOM_LABEL[t][2]).join(" or ")}: ${w.t[1]}`] });
    // 5 in a toilet: hang bronze instead (course recording)
    else if ((item === I.coins || item === I.anren) && here.includes("toilet")) out.push({ n: c.n, item, state: "ok", where: ["厕所：不放碗和铜钱，改挂一件铜制品", "Toilet: hang a bronze or copper piece instead"] });
    else out.push({ n: c.n, item, state: "no", where: [`这一方是${here.map((t) => ROOM_LABEL[t][1]).join("、")}，不适合摆；保持干净、通风就好`, `this side is your ${here.map((t) => ROOM_LABEL[t][2].toLowerCase()).join(" and ")}, not a good place for it; just keep it clean and aired`] });
  }
  return out;
}
/** objects to draw on the floor plan, per palace */
export const planItems = (r: HouseReading, o: HouseOverlay, split: Split, que: number[] = []) => placements(r, [o], split, [que]).filter((x) => x.item !== I.door && x.state !== "no");

const STATE = { ok: ["✓", "text-[#2e7d32] dark:text-[#81c784]"], no: ["✗", "text-seal"], ask: ["?", "text-[#4a5a9a] dark:text-[#9fa8da]"] } as const;
export function PlacementList({ reading, floors, split, que, zhOnly }: { reading: HouseReading; floors: HouseOverlay[]; split: Split; /** 缺角 per floor, same order as floors */ que?: number[][]; zhOnly?: boolean }) {
  const L = (x: Two) => (zhOnly ? x[0] : tr(x[0], x[1]));
  const list = placements(reading, floors, split, que), n = (s: Placement["state"]) => list.filter((x) => x.state === s).length;
  return (
    <div data-placements>
      <div className="text-sm font-semibold">{L(["摆在你家哪里", "Where it goes in your home"])}</div>
      <div className="text-xs opacity-70 mb-1.5">{L([`${list.length} 项里，${n("ok")} 项对得上你家的房间${n("no") ? `，${n("no")} 项位置不适合` : ""}${n("ask") ? `，${n("ask")} 项图上还没标，先去标` : ""}。`, `${n("ok")} of ${list.length} fit your rooms${n("no") ? `, ${n("no")} land in an unsuitable room` : ""}${n("ask") ? `, ${n("ask")} need rooms or doors marked on the plan` : ""}.`])}</div>
      <div className={"grid gap-1.5 " + (zhOnly ? "grid-cols-2" : "")}>
        {list.map((x, i) => (
          <div key={i} className="rounded-lg border border-black/10 dark:border-white/15 px-2 py-1.5 text-xs leading-snug flex gap-1.5">
            <b className={STATE[x.state][1]}>{STATE[x.state][0]}</b>
            <span><b>{x.item.icon} {L(x.item.t)}</b> <span className="opacity-70">· {L(DIR[x.n])}</span><br />{L(x.where)}</span>
          </div>))}
      </div>
    </div>
  );
}

// clockwise from the top-left cell; the facing side goes to the bottom middle (ring position 5), as in the teacher's 8 pictures
const RING = [1, 8, 3, 4, 9, 2, 7, 6], POS: [number, number][] = [[1, 1], [1, 2], [1, 3], [2, 3], [3, 3], [3, 2], [3, 1], [2, 1]];
const PAL: Record<string, number> = { 壬: 1, 子: 1, 癸: 1, 丑: 8, 艮: 8, 寅: 8, 甲: 3, 卯: 3, 乙: 3, 辰: 4, 巽: 4, 巳: 4, 丙: 9, 午: 9, 丁: 9, 未: 2, 坤: 2, 申: 2, 庚: 7, 酉: 7, 辛: 7, 戌: 6, 乾: 6, 亥: 6 };

export const YEAR_MAP_TERMS = "紫白流年飛星（星定物件，年年通用：補習班錄音、2022／2027 流年佈局圖）；不放水：三元納氣得運方、正神、宅盤 5、當旺山星、怕水的弱星（小瓶靜水不算）；常年：庫池聚寶盆（頂級理氣 作業參考 pp.10、35）、四一／六一觀音竹取合十（Day5-1、Day2-PM-1 錄音）；顯示與替換為本站綜合";

export default function YearLayoutMap({ reading, floors, split, que, zhOnly }: { reading: HouseReading; floors: HouseOverlay[]; split: Split; /** 缺角 per floor, same order as floors */ que?: number[][]; zhOnly?: boolean }) {
  const L = (x: Two) => (zhOnly ? x[0] : tr(x[0], x[1]));
  const cells = yearCells(reading, floors, split, que);
  const face = RING.indexOf(PAL[reading.face] ?? 9);
  const at = (n: number) => { if (n === 5) return [2, 2]; return POS[(RING.indexOf(n) - face + 5 + 16) % 8]; };
  const swaps = cells.flatMap((c) => c.swaps);
  const side = "text-center text-[11px] font-semibold text-white/90";
  return (
    <div data-yearmap>
      <div className="rounded-xl bg-[#7d1f1f] p-1.5 grid gap-1" style={{ gridTemplateColumns: "1rem 1fr 1rem" }}>
        <div className={side + " col-span-3"}>{L(["后面（靠山）", "Back"])}</div>
        <div className={side + " self-center"}>{L(["右", "R"])}</div>
        <div className="grid grid-cols-3 gap-1">
          {cells.map((c) => { const [row, col] = at(c.n), m = MEAN[c.star];
            const rooms = roomsOf(reading, floors, split)(c.n);
            return (
              <div key={c.n} data-cell={c.n} className="rounded-md bg-[#fbf6f2] dark:bg-[#1d1714] text-ink dark:text-paper p-1.5 min-w-0" style={{ gridRow: row, gridColumn: col }}>
                <div className="flex items-start justify-between gap-1">
                  <span className="text-[11px] leading-tight">{L([DIR[c.n][0], SHORT[c.n]])}</span>
                  <span className={"text-2xl font-extrabold leading-none " + (m.good ? "text-[#2e7d32] dark:text-[#81c784]" : "text-seal")}>{c.star}</span>
                </div>
                <div className={"text-xs font-semibold leading-tight " + (m.good ? "text-[#2e7d32] dark:text-[#81c784]" : "text-seal")}>{L(m.t)}</div>
                {c.marks.length > 0 && <div className="mt-0.5 flex flex-wrap gap-0.5">{c.marks.map((k) => <span key={k[0]} className="rounded bg-seal text-white text-[10px] leading-tight px-1">{L(k)}</span>)}</div>}
                <ul className="mt-1 space-y-0.5 list-none p-0 m-0">{c.items.map((i) => <li key={i.t[0]} className="text-[11px] leading-tight flex gap-1"><span aria-hidden>{i.icon}</span><span>{L(i.t)}</span></li>)}</ul>
                {c.gone && <div data-gone className="mt-1 text-[11px] leading-tight opacity-70">▨ {L(["缺角，不用摆", "Missing corner: nothing to place"])}</div>}
                {c.long.length > 0 && <div className="mt-1 pt-0.5 border-t border-dashed border-black/20 dark:border-white/25 text-[11px] leading-tight text-[#2e6b4f] dark:text-[#a5d6a7]"><span className="text-[10px] opacity-80">{L(["常年", "All year"])}</span>{c.long.map((i) => <div key={i.t[0]} className="flex gap-1"><span aria-hidden>{i.icon}</span><span>{L(i.t)}</span></div>)}</div>}
                {rooms.length > 0 && <div className="mt-1 text-[10px] leading-tight opacity-60">{rooms.map((t) => L([ROOM_LABEL[t][1], ROOM_LABEL[t][2]])).join(zhOnly ? "、" : tr("、", ", "))}</div>}
              </div>
            ); })}
        </div>
        <div className={side + " self-center"}>{L(["左", "L"])}</div>
        <div className={side + " col-span-3"}>{L([`↓ 前面（房子朝向：${DIR[PAL[reading.face] ?? 9][0]}）`, `↓ Front (the home faces ${DIR[PAL[reading.face] ?? 9][1]})`])}</div>
      </div>
      {swaps.length > 0 && <div className="mt-2 rounded-lg bg-[#fdf3dc] dark:bg-[#3a2f18] text-ink dark:text-paper p-2 text-xs leading-relaxed">
        <b>{L(["按你家调整过", "Adjusted for your home"])}</b>
        {swaps.map((s) => <div key={s[0]}>{L(s)}</div>)}
      </div>}
    </div>
  );
}

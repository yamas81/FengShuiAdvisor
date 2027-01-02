// 风水第1期 宅盤解讀 (owner 2027-01-01). Puts together, per palace:
//  - the 宅盤 (xuankongChart.ts: 山星 = people & health, 向星 = money; 人生贏家理氣風水班 講義 pp.89-95, 239),
//  - each star's strength in the CURRENT period (旺 / 生 / 退 / 衰; 講義 p.219 table: 旺 = the period star, 生 = the next
//    two, 退 = the one before; 5 is always 五黃 except in period 5),
//  - a plain sentence for the star pair, in our own words after the 講義 star-pair pages (pp.221-238; never the book's text),
//  - this year's 流年飛星, 太歲 / 歲破 / 三煞 / 五黃 (yearOverview.ts), and each resident's 八宅 directions (personalDirections.ts).
// Everything here is computed; the AI is not involved. Sentences are 白話 for members; the star numbers go in the 術語 line.
import { goldenDragon } from "./goldenDragon";
import { chengMen, zhengLing } from "./chengMen";
import { sanYuanNaQi } from "./naQi";
import { longMen, wuGui } from "./longMen";
import { calculateXuankong, centreFive, mountainOf, needsTiGua, periodOfYear, PALACE_DIR, PALACE_NAME, type Mountain } from "./xuankongChart";
import { calculateAnnualFlyingStars } from "./annualFlyingStars";
import { yearOverview } from "./yearOverview";
import { calculatePersonalDirections } from "./personalDirections";
import { calculateBaziChart } from "./baziChart";
import { calculateWealthVault } from "./wealthBazi";

/** Plain sentence per star pair (order-free), own words after 講義 pp.221-238. */
const PAIR: Record<string, string> = {
  "11": "水气很重：留意肾、耳朵和血液方面的毛病，屋外环境险恶时更要小心。",
  "12": "留意肠胃和腹部的毛病。",
  "13": "有利事业，做事顺利。",
  "14": "利读书、考试、升职；屋外若有尖角或直冲的路，要留意感情问题。",
  "15": "五黄带来病气：留意肠胃、泌尿和妇科方面的健康，这一宫需要化解。",
  "16": "利公职、军警、体育，有升职的机会；留意被尖锐物品碰伤头部。",
  "17": "容易有感情纠缠，要提防甜言蜜语；也常有出国、外出的机会。",
  "18": "利读书写作，也利财运；小孩和长辈留意耳朵、肾。",
  "19": "水火相济：利升职、掌权；留意心脏和眼睛。",
  "22": "土气很重：对家中女主人不利，留意肠胃。",
  "23": "容易吵架（斗牛煞）：家人之间多争执，留意母亲的健康和脚。",
  "24": "留意风湿、气管方面的毛病，婆媳容易不和。",
  "25": "病符和五黄同宫：最容易生病的一宫，要化解，不宜长时间待在这里。",
  "26": "利房地产和积累财富；人容易变得计较，留意盲肠。",
  "27": "有财运，但花钱要节制；夫妻感情容易不稳。",
  "28": "财运很好的组合。",
  "29": "利人丁和富贵；男主人容易常常离家外出，留意眼睛。",
  "33": "容易受伤，留意肝和脚。",
  "34": "有利财富和名声；不利时留意肝胆、腿脚。",
  "35": "容易破财（尤其和赌有关）和意外受伤，需要化解。",
  "36": "容易头痛，也容易跌伤、碰伤，出入小心。",
  "37": "防盗、防骗、防小人和官司。",
  "38": "家中男性之间容易不和；留意手和肠胃。",
  "39": "聪明、利升职；留意火和烫伤。",
  "44": "利才华和文艺；女性留意妇科和风湿。",
  "45": "留意乳腺和呼吸道方面的毛病。",
  "46": "感情难长久，留意眼睛和耳朵；屋外环境差时问题更多。",
  "47": "利感情和人缘，但女性之间容易有摩擦。",
  "48": "利房地产，肯努力的人有回报；留意风湿关节。",
  "49": "才智过人，利读书和文职工作。",
  "55": "五黄叠加：最凶的组合，不宜动土，不宜久待。",
  "56": "财运尚可，但要留意严重的疾病，男性事业容易受阻。",
  "57": "容易有口舌是非，留意口腔和饮食卫生。",
  "58": "财运不错，但留意中风、精神压力和鼻子。",
  "59": "九紫把五黄的凶性放大：脾气暴躁、财运难升，留意眼睛和肠胃。",
  "66": "留意肺部，家中容易不够和谐。",
  "67": "兄弟、同事之间容易争吵和恶性竞争，也要防盗（交剑煞）。",
  "68": "有贵人，利房地产、名声和事业。",
  "69": "孩子（尤其儿子）比较难管教，留意头部和血压（火烧天门）。",
  "77": "能聚财，但要防盗，也要提防被甜言蜜语所骗。",
  "78": "爱情和金钱都有收获，偏财运不错。",
  "79": "留意心脏和人际关系，也要小心火灾。",
  "88": "大吉的组合，财运出色，要好好利用。",
  "89": "喜事的象征：结婚、升职、庆祝；夫妻感情好。",
  "99": "利美容、服装等行业，财运不错；留意眼睛和用火安全。",
};
const pairKey = (a: number, b: number) => [a, b].sort().join("");

export type Strength = "旺" | "生" | "退" | "衰" | "五黃";
export function strengthOf(star: number, period: number): Strength {
  if (star === 5 && period !== 5) return "五黃";
  if (star === period) return "旺";
  if (star === (period % 9) + 1 || star === ((period + 1) % 9) + 1) return "生";
  if (star === ((period + 7) % 9) + 1) return "退";
  return "衰";
}
const STRENGTH_ZH: Record<Strength, string> = { 旺: "正当旺", 生: "快要旺起来", 退: "已经退气", 衰: "力量弱", 五黃: "是五黄（病气、灾气）" };

// ── 化解 / 催旺 (owner 2027-01-01, 理氣風水班 講義 pp.216-217, 145-152) ─────────────────────────────────────────────
// Only 相生 and 相泄, never 相克 (p.217): a good star is fed by the element that produces it (催); a bad one is drained by the
// element it produces (化). "Avoid" = the element that would work against the aim (good star: its 克; bad star: its producer),
// as in the owner's own 2026 layout sheet. Objects per element after p.216 (in our own words); colours = the usual 五行 colours.
const STAR_WX: Record<number, string> = { 1: "水", 2: "土", 3: "木", 4: "木", 5: "土", 6: "金", 7: "金", 8: "土", 9: "火" };
const MAKES: Record<string, string> = { 水: "木", 木: "火", 火: "土", 土: "金", 金: "水" };
const MADE_BY: Record<string, string> = { 木: "水", 火: "木", 土: "火", 金: "土", 水: "金" };
const KE_BY: Record<string, string> = { 水: "土", 火: "水", 金: "火", 木: "金", 土: "木" };
const WX_OBJ: Record<string, string> = {
  水: "鱼缸、流水摆设或一盆清水（活水只用来催好星）", 木: "真的植物（木家具不算）", 火: "红色灯罩、红地毯、常开的灯",
  土: "陶瓷、陶土摆设", 金: "铜钱（六个）、五帝钱、铁风铃、铜片",
};
const WX_COLOUR: Record<string, string> = { 水: "蓝、黑、灰", 木: "绿", 火: "红、紫、橙", 土: "黄、咖啡", 金: "白、金、银" };
export interface Remedy { star: number; role: "向星" | "山星" | "年星"; action: "催" | "化"; element: string; objects: string; colours: string; avoid: string; zh: string }
function remedyOf(star: number, role: Remedy["role"], s: Strength): Remedy | null {
  const wx = STAR_WX[star];
  if (s === "旺" || s === "生") {
    const el = MADE_BY[wx];
    // a strong 向星 is stirred by real water, an open door and activity (講義 p.117 引动向星; p.155 當旺向星的地方必須見水), so water
    // is never "avoid" for a 向星 (owner 2027-01-01, the 坎 69 question); a strong 山星 wants 山 (見真山), so water stays out there.
    if (role === "向星") {
      const avoid = KE_BY[wx] === "水" ? "" : KE_BY[wx];
      return { star, role, action: "催", element: el, objects: WX_OBJ[el], colours: WX_COLOUR[el], avoid,
        zh: `${role}${star}（属${wx}，${s === "旺" ? "当旺" : "快旺"}）要催：最有效是见水（流动的水景、鱼缸）、开门开窗、多在这里走动；也可以用${el}生${wx}，放${WX_OBJ[el]}，或用${WX_COLOUR[el]}色${avoid ? `；不要放${avoid}的东西` : ""}。` };
    }
    const ke = KE_BY[wx];
    const tail = role === "山星" ? `；山星要靠山（高柜、实墙），不要放水${ke === "水" ? "" : `，也不要放${ke}的东西`}` : `；不要放${ke}的东西`;
    return { star, role, action: "催", element: el, objects: WX_OBJ[el], colours: WX_COLOUR[el], avoid: ke,
      zh: `${role}${star}（属${wx}，${s === "旺" ? "当旺" : "快旺"}）要催：用${el}生${wx}，放${WX_OBJ[el]}，或用${WX_COLOUR[el]}色${tail}。` };
  }
  if (s === "五黃" || (s === "衰" && [2, 3, 5, 7].includes(star))) {
    const el = MAKES[wx];
    // 安忍水 for every 5 (owner OK 2027-01-02; Day 4 + 高级风水补习班 recordings). In a toilet hang bronze instead.
    if (star === 5) return { star, role, action: "化", element: el, objects: `安忍水，或${WX_OBJ[el]}`, colours: WX_COLOUR[el], avoid: MADE_BY[wx],
      zh: `${role}5（属土，五黄）要化：用金泄土。最好用安忍水：陶瓷碗里放半碗粗盐，加阴阳水（雨水，或热水加冷水）和六个铜钱，放在通风、不显眼的地方，水干了再加；它是静水，睡房也可以放。也可以放铜钱（六个）、五帝钱、铁风铃（要会碰响），睡房可在床褥下放铜片。厕所不放安忍水，改挂铜制品。不要放火的东西。` };
    return { star, role, action: "化", element: el, objects: WX_OBJ[el], colours: WX_COLOUR[el], avoid: MADE_BY[wx],
      zh: `${role}${star}（属${wx}，凶星失运）要化：用${el}泄${wx}，放${WX_OBJ[el]}，或用${WX_COLOUR[el]}色；不要放${MADE_BY[wx]}的东西。` };
  }
  return null;
}
/** Special pairs (講義 pp.140-152): what to do or avoid, own words. */
const PAIR_ADVICE: Record<string, string> = {
  "23": "斗牛煞：用红色（火）通关，例如红灯罩、红桌布、红床单；最好少用这一区（p.145）。",
  "25": "二黑五黄：最凶的组合，用会碰响的金属化土，少待在这里；大门、灶、睡房最忌（p.146）。",
  "69": "火烧天门：这里最好不要放灶或开大门，留意尖角形煞；家中男主人和孩子要多沟通（p.150）。",
  "24": "风行地上：少把房间、灶或大门放在这里，家中女性容易争吵（p.152）。",
  "37": "穿心煞：容易有官非、盗劫、口舌，少用这一区，门户要小心（p.140）。",
  "67": "交剑煞：防口舌和盗贼，门户要小心（p.141）。",
  "14": "四一同宫：适合做孩子的书房或睡房，帮助读书（p.144）。",
  "16": "一六文昌：利读书、升职，适合书房（p.141）。",
  "49": "木火通明：睡房、大门或常用的地方放在这里，好运来得快（p.143）。",
  "68": "武科发迹：利事业和名声（p.142）。",
  "79": "先后天火：失运时留意火灾，厨房灶头小心；睡房在这里留意桃花困扰（p.142）。",
  "34": "碧绿风魔：容易焦虑、头痛，气场不稳（p.143）。",
};

export interface HouseInput {
  faceDeg: number;
  /** 入伙 / renovation year; decides the chart's period */
  moveInYear?: number;
  period?: number;
  /** force 下卦 / 替卦 instead of the 4.5° rule */
  ti?: boolean;
  year: number;
  residents?: { name: string; birthDatetime: string; isMale: boolean; birthOrder?: number }[];
}

/** The YEARLY 2 is always 病符, also in 九運 where a 宅盤 2 is 生氣: the teacher's yearly sheets (2022, 2027) put coins there to drain it,
 *  and the owner marks it as a 凶年星 (2027-01-01). Before 2027-01-02 the 年星 2 got a 催 with red, the opposite. */
const yearStrength = (star: number, period: number): Strength => (star === 2 && period !== 2 ? "衰" : strengthOf(star, period));

export function houseReading(h: HouseInput) {
  const { mountain, offset } = mountainOf(h.faceDeg);
  const period = h.period ?? periodOfYear(h.moveInYear ?? h.year);
  const ti = h.ti ?? needsTiGua(h.faceDeg);
  const chart = calculateXuankong(period, mountain as Mountain, ti);
  const five = centreFive(chart);
  const now = periodOfYear(h.year);
  const annual = calculateAnnualFlyingStars(h.year);
  const yo = yearOverview(h.year);
  const yearStar: Record<number, number> = { 5: annual.center };
  const NUM: Record<string, number> = { 坎: 1, 坤: 2, 震: 3, 巽: 4, 乾: 6, 兌: 7, 艮: 8, 離: 9 };
  for (const [name, s] of Object.entries(annual.palaces)) yearStar[NUM[name]] = s.number;
  const dirPalace = (dir: string) => Number(Object.entries(PALACE_DIR).find(([, d]) => d === dir)?.[0] ?? 5);
  const yearMarks: Record<number, string[]> = {};
  const mark = (n: number, m: string) => (yearMarks[n] ??= []).push(m);
  mark(dirPalace(yo.taiSui.dir), "太歲"); mark(dirPalace(yo.suiPo.dir), "歲破"); mark(dirPalace(yo.sanSha.dir), "三煞");
  mark(yo.wuHuang.palace === "中宮" ? 5 : dirPalace(yo.wuHuang.dir), "五黃");

  const residents = (h.residents ?? []).map((r) => {
    const pd = calculatePersonalDirections(new Date(r.birthDatetime), r.isMale);
    const good = ["生氣", "天醫", "延年", "伏位"], bad = ["絕命", "五鬼", "六煞", "禍害"];
    const by: Record<number, string> = {};
    // personalDirections keys are compass codes (N, NE …); map them to palaces (bug before 2027-01-01: every label fell into 中)
    const CODE: Record<string, string> = { N: "北", NE: "東北", E: "東", SE: "東南", S: "南", SW: "西南", W: "西", NW: "西北" };
    for (const [dir, label] of Object.entries(pd.directions)) by[dirPalace(CODE[dir] ?? dir)] = label;
    // 本命財位 / 祿位 / 大財庫 (owner 2027-01-01 「把财位和财库也加到我的房子」; one source: calculateWealthVault, owner ruling 2026-12-30)
    const wv = calculateWealthVault(calculateBaziChart(new Date(r.birthDatetime), { birthOrder: r.birthOrder ?? 1 }));
    const own = wv.presentVaultBranches.map((v) => v.branch).filter((b) => wv.majorVaultBranches.includes(b));
    const wealth = { cai: wv.caiWei.mountains.map((m) => m.mountain), caiElement: wv.caiWei.element, lu: wv.luWei.mountain,
      vaults: wv.remedies.map((v) => ({ branch: v.branch, object: v.object })), ownVault: own };
    return { name: r.name, gua: pd.gua, wealth, good: Object.keys(by).map(Number).filter((n) => good.includes(by[n])), bad: Object.keys(by).map(Number).filter((n) => bad.includes(by[n])), labels: by };
  });

  const palaces = chart.palaces.map((p) => {
    const ms = strengthOf(p.mountain, now), ws = strengthOf(p.water, now);
    const score = (s: Strength) => (s === "旺" ? 2 : s === "生" ? 1 : s === "退" ? 0 : s === "衰" ? -0.5 : -2);
    const total = score(ms) + score(ws);
    const fiveOk = p.n === 5 && !!five?.exempt; // centre 5 cancelled by 合十 / 8運 special chart
    const tone: "good" | "bad" | "info" = total >= 1.5 ? "good" : !fiveOk && (total <= -1.5 || p.mountain === 5 || p.water === 5) ? "bad" : "info";
    // owner 2027-01-01 「更清楚说明永久和今年的说法」: long-term (the house's own 山星/向星, fixed until the period changes or a
    // major renovation) and this year (流年 star and marks, 立春 to 立春) are kept apart.
    const lines: string[] = [];
    const yearLines: string[] = [];
    lines.push(`钱财（向星 ${p.water}）${STRENGTH_ZH[ws]}；人丁健康（山星 ${p.mountain}）${STRENGTH_ZH[ms]}。`);
    const pair = PAIR[pairKey(p.mountain, p.water)];
    if (pair) lines.push(pair);
    const y = yearMarks[p.n] ?? [];
    if (yearStar[p.n] && yearStar[p.n] !== 5) yearLines.push(`今年飞来的年星是 ${yearStar[p.n]}（${yearStar[p.n] === 2 ? "病符，留意健康" : STRENGTH_ZH[yearStrength(yearStar[p.n], now)]}）。`);
    if (y.length) yearLines.push(`今年${y.join("、")}在这里：这一年不要在这一区动土、装修或大搬动。`);
    if (yearStar[p.n] === 5 && !y.includes("五黃")) yearLines.push("今年五黄飞到这里：留意健康，避免动工。");
    const res = residents.filter((r) => r.good.includes(p.n)).map((r) => r.name);
    const ys = yearStar[p.n] ? yearStrength(yearStar[p.n], now) : null;
    const raw = [remedyOf(p.water, "向星", ws), remedyOf(p.mountain, "山星", ms), yearStar[p.n] && ys ? remedyOf(yearStar[p.n], "年星", ys) : null]
      .filter((r): r is Remedy => !!r);
    // same star and action twice (e.g. 向星7 and 年星7) → one line; a 催 whose element would feed a star being calmed here
    // (e.g. 催2 with 火 next to 化5 "no 火") is dropped: calming the bad star comes first
    const remedies: Remedy[] = [];
    for (const r of raw) {
      const same = remedies.find((x) => x.star === r.star && x.action === r.action);
      // 向星 and 山星 both strong here (双星到向 / 到坐): the 向星 wants water, the 山星 wants 山, so one merged 「见水」 line
      // would contradict 「山星不放水」. The course wants both: water and a 山 in that direction (理氣班 pp.104-105).
      if (same && same.action === "催" && new Set([same.role, r.role]).size === 2 && [same.role, r.role].every((x) => x === "向星" || x === "山星")) {
        same.role = "向星"; // stays long-term
        same.zh = `向星、山星都是${r.star}（${strengthOf(r.star, now) === "旺" ? "当旺" : "快旺"}）：钱财和人丁都旺在这一方，要「有水也有山」——近处见水（流动的水景、鱼缸，或常开门窗、多走动），远一点要有高而实的东西靠着（高柜、实墙，屋外的高楼也算）。只见水是旺财不旺丁，只见山是旺丁不旺财。`;
        continue;
      }
      if (same) { same.zh = same.zh.replace(same.role, `${same.role}、${r.role}`); continue; }
      remedies.push({ ...r });
    }
    // Conflicts (owner 2027-01-01 「长期摆设不利于今年飞星，是不是需要收起或换？」): calming a bad star comes first.
    // - a 催 whose element feeds a star being calmed here is dropped, EXCEPT a long-term 催 clashing only with this year's 化:
    //   it stays in the long-term list and the year box says to put it away until next 立春 (yearPutAway);
    // - a year 催 whose 忌 element is what a long-term 化 uses is dropped (the long-term 化 stays).
    const yearPutAway: string[] = [];
    const calms = remedies.filter((r) => r.action === "化");
    for (let i = remedies.length - 1; i >= 0; i--) {
      const r = remedies[i];
      if (r.action !== "催") continue;
      const feeds = calms.find((c) => c.avoid === r.element);
      const hurts = r.role === "年星" ? calms.find((c) => c.role !== "年星" && c.element === r.avoid) : undefined;
      if (!feeds && !hurts) continue;
      if (feeds && r.role !== "年星" && feeds.role === "年星") {
        yearPutAway.push(`今年先把长期催${r.star}的${r.element}（${r.objects}）收起来：今年年星${feeds.star}飞到这里要化，不能见${r.element}。明年立春后再放回去。`);
        continue;
      }
      remedies.splice(i, 1);
    }
    // This year's 5 on a 向星 that is normally stirred with water (owner 2027-01-02, 坎 宅6/9 + 年5: 「哪为什么坎·北还需要化5号星？」):
    // moving water stirs 五黃 (一眼斷 Day 3: 「5 如果遇到大水是大凶」; 补习班: with 5 and 9 together only 化 5, don't 催 9 with water),
    // so the long-term water rests for the year.
    // The house's own 山星 5 next to a strong 向星: 化 5 only, never 催 with water (same recording), whatever the year.
    if (p.mountain === 5 && p.n !== 5) {
      const i = remedies.findIndex((r) => r.action === "催" && r.role === "向星");
      if (i >= 0) remedies.splice(i, 1);
    }
    const wet = remedies.find((r) => r.action === "催" && r.role.includes("向星")), ys5 = yearStar[p.n];
    if (wet && (ys5 === 5 || ys5 === 3)) yearPutAway.push(`这里长期要催的向星${wet.star}今年先休息：${ys5 === 5 ? "五黄怕流动的水" : "水会助长今年来的3"}，流水、鱼缸这一年先关掉或收起来，只化${ys5}、不用水催${wet.star}。明年立春后再恢复放水。`);
    // Two 化 that pull against each other: what a long-term 化 uses is what this year's star must not see.
    for (const y of remedies.filter((r) => r.action === "化" && r.role === "年星")) {
      const clash = () => remedies.find((r) => r.action === "化" && r.role !== "年星" && r.element === y.avoid);
      let long = clash();
      if (!long) continue;
      if (y.star === 2 && long.star === 3) { // 斗牛煞 (講義 p.145): 2 with 3 is settled with red, so red stays and no coins here
        Object.assign(y, { element: "火", objects: "红布、红色灯罩", colours: WX_COLOUR["火"], avoid: "水",
          zh: `年星2（病符）碰上这里的${long.role}3，成了「斗牛煞」（容易争吵、留意肠胃）：用红色化解，放红布或红色灯罩。长期化3的红色照放，两样一起顾到；这里今年不用放铜钱。` });
        long = clash(); // the red now has its own "avoid" (水), e.g. a long-term 7 next to it
      }
      if (long) yearPutAway.push(`今年先把长期化${long.star}的${long.element}（${long.objects}）收起来：今年年星${y.star}在这里，见${y.avoid}会更凶。明年立春后再放回去。`);
    }
    // 5 in the centre (owner 2027-01-01 「5入中宫必须化煞」 / 「这个5入中宫就不需要化，因为这是局」): the teacher's fixed remedy
    // replaces the generic 化 for that star, unless the chart is 合十 or an 8運 special chart
    if (p.n === 5 && five) {
      const i = remedies.findIndex((r) => r.star === 5 && r.role.startsWith(five.role));
      // merged with the 年星 5 (「向星、年星」) → that part stays as this year's remedy
      if (i >= 0 && remedies[i].role.includes("年星") && five.exempt) remedies[i] = { ...remedies[i], role: "年星", zh: remedies[i].zh.replace(/^[^5]*5/, "年星5") };
      else if (i >= 0) remedies.splice(i, 1);
      if (five.exempt) {
        // the generic 「五黃 … 要化解」 pair wording would contradict the teacher here
        for (let k = lines.length - 1; k >= 1; k--) if (lines[k] === pair) lines.splice(k, 1);
        lines.push(five.exempt === "合十"
          ? `这是合十局：中宫的${five.role} 5 被合十了，不用化。只有屋外有路冲、大水冲着房子时，才会引动一点。`
          : `中宫虽然有${five.role} 5，但这是八运的特别格局，老师说不用理，不用化。`);
      } else {
        remedies.unshift({ star: 5, role: five.role, action: "化", element: "金", objects: "龙银一枚 + 铜钱 60 个", colours: "", avoid: "火",
          zh: `${five.role}5 入中宫（${five.role === "向星" ? "钱财上的困扰、纠纷、官非" : "健康"}），必须化：在房子太极中心点起一片砖，中间埋一枚龙银，周围围上 60 个铜钱；选庚日或辛日（金旺的日子）做，永久有效。中心点是厕所就不要埋那里；没办法埋（例如租的房子），就改在中宫放一碗安忍水（粗盐＋水＋六个铜钱）。` });
      }
    }
    const longKey = pairKey(p.mountain, p.water);
    const pairTips = PAIR_ADVICE[longKey] && !(p.n === 5 && five?.exempt && longKey.includes("5")) ? [PAIR_ADVICE[longKey]] : [];
    // 6 + 9 of the house itself: 土 in between (火生土、土生金), and a door already there may be used for the strong 9 (理氣班 Day 4, Day 3-2;
    // owner 2027-01-02: main door in 坎 6/9). 土 would feed this year's 2 / 5 and hurt a year 催 that avoids 土, so it waits (本站推理).
    if (longKey === "69") {
      const door = p.water === 9 && ws === "旺" ? "大门已经开在这里也可以用，开门能带动当旺的财星9。" : "";
      pairTips[0] += `用土在中间化解：放一盆泥土盆栽（土多、植物小），或陶瓷摆件。${door}`;
      const ys = yearStar[p.n];
      if (ys === 2 || ys === 5) yearPutAway.push(`化解火烧天门的土（盆栽、陶瓷摆件）今年先不放：土会助长今年来的${ys}。明年立春后再放。`);
      else if (remedies.some((r) => r.role === "年星" && r.avoid === "土")) yearPutAway.push(`化解火烧天门的土（盆栽、陶瓷摆件）今年先不放：今年来的年星${ys}怕土。明年立春后再放。`);
    }
    const yearTips = [yearStar[p.n] ? pairKey(p.water, yearStar[p.n]) : "", yearStar[p.n] ? pairKey(p.mountain, yearStar[p.n]) : ""]
      .filter((k, i, a) => k && !(k === "23" && remedies.some((r) => r.role === "年星" && r.element === "火")) && k !== longKey && a.indexOf(k) === i && PAIR_ADVICE[k])
      .map((k) => `年星${yearStar[p.n]}碰上${k === pairKey(p.water, yearStar[p.n]) ? `向星${p.water}` : `山星${p.mountain}`}，今年组成「${PAIR_ADVICE[k].replace(/：/, "」：")}`);
    // page refs belong in the 術語 line, not in member text (membership plan): 「…（p.141）」 → text + terms
    const REF = /（(p\.\d+)）/;
    const tipRefs = [...pairTips, ...yearTips].map((t) => t.match(REF)?.[1]).filter((x, i, a): x is string => !!x && a.indexOf(x) === i);
    const noRef = (t: string) => t.replace(REF, "");
    const shuang = remedies.some((r) => r.zh.startsWith("向星、山星都是"));
    return {
      n: p.n, name: PALACE_NAME[p.n], dir: PALACE_DIR[p.n], run: p.run, mountain: p.mountain, water: p.water, year: yearStar[p.n],
      mountainStrength: ms, waterStrength: ws, tone, lines, yearLines, yearMarks: y, goodFor: res,
      // a remedy for the 年星 only is for this year; one that also covers a 山星/向星 (merged) stays long-term
      remedies: remedies.map((r) => ({ ...r, scope: (r.role === "年星" ? "year" : "long") as "year" | "long" })), pairTips: pairTips.map(noRef), yearTips: yearTips.map(noRef), yearPutAway,
      terms: `山星${p.mountain}（${ms}）向星${p.water}（${ws}）運星${p.run}；流年${yearStar[p.n]}；講義 pp.219-238${tipRefs.length ? "；星組 " + tipRefs.join("、") : ""}${shuang ? "；雙星 pp.104-105" : ""}`,
    };
  });

  const best = (key: "mountain" | "water") => palaces.filter((p) => p[key] === now).map((p) => p.dir);
  return {
    faceDeg: h.faceDeg, face: chart.face, sit: chart.sit, offset: Math.round(offset * 10) / 10, ti, period, nowPeriod: now, year: h.year,
    patterns: chart.patterns, centreFive: five, mountainFlight: chart.mountainFlight, waterFlight: chart.waterFlight,
    bestMoney: best("water"), bestPeople: best("mountain"),
    palaces, residents: residents.map((r) => ({ name: r.name, gua: r.gua, good: r.good, labels: r.labels, wealth: r.wealth })),
    // 九運大金龍 / 小金龍 by the CURRENT period (the 氣 follows the period, not the house's build year)
    dragon: goldenDragon(now, palaces),
    // 城門訣 by the CURRENT period and the house's 向; each gate notes a 5 in the house chart or this year's 5 there
    chengMen: (() => {
      const cm = chengMen(now, chart.face);
      return { ...cm, gates: cm.gates.map((g) => {
        const hp = palaces.find((x) => x.n === g.palace)!;
        return { ...g, houseFive: hp.mountain === 5 || hp.water === 5, yearFive: hp.year === 5 };
      }) };
    })(),
    zhengLing: zhengLing(now),
    // 三元納氣 by the CURRENT period (the 氣 of the time)
    naQi: sanYuanNaQi(now, h.year),
    // 龍門八局 (by the 坐) and 五鬼運財 (by the 向): fixed by the house, not by the period; each water spot notes a 5 in the 宅盤
    longMen: (() => {
      const lm = longMen(chart.face);
      return { ...lm, palaces: lm.palaces.map((x) => { const hp = palaces.find((q) => q.n === x.palace)!; return { ...x, houseFive: hp.mountain === 5 || hp.water === 5 }; }) };
    })(),
    wuGui: wuGui(chart.face),
    yearFacts: { taiSui: yo.taiSui, suiPo: yo.suiPo, sanSha: yo.sanSha, wuHuang: yo.wuHuang, annualCenter: annual.center },
  };
}
export type HouseReading = ReturnType<typeof houseReading>;

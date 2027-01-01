import { QIMEN_SYMBOLS } from "./qimenSymbols";
// 奇門解盤 (owner 2027-01-01): 問測者 + 問測事件, walked through the teacher's six steps (盤算 策劃 清局 定神 戰略 出擊;
// QIMEN_SIX_STEPS in qimenTools.ts). Every finding comes from a rule in the 預測班 handout 奇門預測2022 (page in `src`);
// the verdict and the 出擊 ranking are this site's own summary (labelled 本站綜合). AI only explains, never adds rules.
// Palace relations (p.225): compare the 五行 of the two palaces. Owner wording: 比合 (never 比和).
import { calculateQimenChart, PALACE_DIR, PALACE_EL, STEM_EL, KE, GEN, type QimenChart, type QimenMode } from "./qimenChart";
import type { Lang } from "./lang";

export type Rel = "比合" | "生" | "泄" | "克" | "被克"; // from the first palace's point of view: 生 = the other generates me
export interface Finding { tone: "good" | "bad" | "info"; zh: string; en: string; src: string }
export interface Role { key: string; zh: string; en: string; palace: number; symbol: string }
export interface Link { from: string; to: string; rel: Rel }
export interface ReadingStep { key: string; zh: string; en: string; introZh: string; introEn: string; findings: Finding[] }
export interface QimenReading {
  topic: string; roles: Role[]; links: Link[];
  verdict: { score: number; zh: string; en: string };
  steps: ReadingStep[];
  times?: { datetime: string; score: number; zh: string; en: string }[];
}

export const QIMEN_TOPICS: Record<string, { zh: string; en: string }> = {
  career: { zh: "事业", en: "Career" }, business: { zh: "生意求财", en: "Business & money" }, trade: { zh: "买卖", en: "Buying & selling" },
  debt: { zh: "收账放账", en: "Lending & debts" }, stock: { zh: "股票", en: "Stocks" }, lawsuit: { zh: "官司", en: "Lawsuit" },
  missing: { zh: "寻人", en: "Missing person" }, partner: { zh: "合伙", en: "Partnership" }, health: { zh: "健康", en: "Health" },
  love: { zh: "感情", en: "Love & marriage" }, pregnancy: { zh: "怀孕", en: "Pregnancy" }, lost: { zh: "失物", en: "Lost item" },
  study: { zh: "学业", en: "Study & exams" }, contest: { zh: "比赛", en: "Competition" }, travel: { zh: "出行", en: "Travel" },
  weather: { zh: "天气", en: "Weather" },
};

const el = (p: number) => PALACE_EL[p === 5 ? 2 : p];
export function relOf(a: number, b: number): Rel {
  const x = el(a), y = el(b);
  if (x === y) return "比合";
  if (GEN[y] === x) return "生";
  if (GEN[x] === y) return "泄";
  if (KE[x] === y) return "克";
  return "被克";
}
const at = (p: number) => (p === 5 ? 2 : p);
const lead = (c: QimenChart, gz: string) => (gz[0] === "甲" ? c.fuShouGan : gz[0]);
export function heavenPalace(c: QimenChart, stem: string): number {
  const p = c.palaces.find((x) => x.heaven === stem || x.heaven2 === stem);
  return p ? p.n : at(c.palaces.find((x) => x.earth === stem)?.n ?? 2);
}
const earthPalace = (c: QimenChart, stem: string) => at(c.palaces.find((x) => x.earth === stem)?.n ?? 2);
const doorPalace = (c: QimenChart, d: string) => c.palaces.find((x) => x.door === d)?.n ?? 2;
const godPalace = (c: QimenChart, g: string) => c.palaces.find((x) => x.god === g)?.n ?? 2;
const starPalace = (c: QimenChart, s: string) => c.palaces.find((x) => x.star === s || (s === "天禽" && x.heaven2))?.n ?? 2;
const BAD = ["空亡", "入墓", "擊刑", "門迫"] as const;
const BAD_EN: Record<string, string> = { 空亡: "comes to nothing (what is promised may not happen)", 入墓: "stuck, can't get going", 擊刑: "hurt or set back", 門迫: "under heavy pressure" };
/** 白話 for the four afflictions (owner 2027-01-01: 「add 大白话 to all explanation」); the term goes into the 術語 line. */
const BAD_ZH: Record<string, string> = { 空亡: "落空（说好的不一定兑现）", 入墓: "被困住，施展不开", 擊刑: "容易受挫、受伤", 門迫: "压力大、被逼着走" };
const badOf = (c: QimenChart, p: number) => c.palaces[p - 1].marks.filter((m) => (BAD as readonly string[]).includes(m));
const inner = (c: QimenChart, p: number) => (c.ju.yinYang === "陽遁" ? [1, 8, 3, 4] : [9, 2, 7, 6]).includes(p);
const F = (tone: Finding["tone"], zh: string, en: string, src: string): Finding => ({ tone, zh, en, src });

// relation sentences: [比合, 生 (B generates A), 泄 (A generates B), 克 (A controls B), 被克 (B controls A)]
type RelText = Record<Rel, [Finding["tone"], string, string, string?]>;
function relFinding(c: QimenChart, a: number, b: number, t: RelText, src: string): Finding {
  const [tone, zh, en, own] = t[relOf(a, b)];
  return F(tone, zh, en, own ?? src);
}
function badFinding(c: QimenChart, p: number, whoZh: string, whoEn: string, src: string, tone: Finding["tone"] = "bad"): Finding[] {
  const b = badOf(c, p);
  if (!b.length) return [];
  return [F(tone, `${whoZh}这一宫${b.map((x) => BAD_ZH[x]).join("，又")}：力量打折，事情不会太顺。`, `${whoEn}: ${b.map((x) => BAD_EN[x]).join("; ")}. Its strength is reduced and things won't run smoothly.`, `${src}；${b.join("、")}`)];
}

const ASK_THING: RelText = {
  比合: ["good", "你和这件事五行比合：能得到结果。", "You and the matter share the same element: you can get the result.", "預測 p.225"],
  生: ["good", "这件事生你：能得到结果。", "The matter supports you: you can get the result.", "預測 p.225"],
  泄: ["info", "你生这件事：要付出努力去实现。", "You feed the matter: it takes your effort to make it happen.", "預測 p.225"],
  克: ["info", "你克这件事：努力去做，能达到期望；但你对它也有抗拒。", "You control the matter: with effort you can reach your goal, though part of you resists it.", "預測 pp.225, 238"],
  被克: ["bad", "这件事克你：阻碍多，缺少支持，硬做会吃亏。", "The matter works against you: many obstacles and little support; forcing it will cost you.", "預測 pp.225, 238"],
};

type Ctx = { c: QimenChart; A: number; B: number; roles: Role[]; links: Link[]; f: Finding[]; person?: number };
const role = (x: Ctx, key: string, zh: string, en: string, palace: number, symbol: string) => x.roles.push({ key, zh, en, palace, symbol });
const link = (x: Ctx, from: string, to: string, a: number, b: number) => x.links.push({ from, to, rel: relOf(a, b) });

const TOPIC_RULES: Record<string, (x: Ctx) => void> = {
  career(x) {
    const k = doorPalace(x.c, "開"); role(x, "kai", "开门（工作单位）", "Open Door (your workplace)", k, "開"); link(x, "ask", "kai", x.A, k);
    x.f.push(relFinding(x.c, x.A, k, {
      比合: ["good", "你和工作单位比合：彼此合得来。", "You and your workplace are in step.", "預測 p.230"],
      生: ["good", "工作单位生你：单位对你满意。", "The workplace supports you: they are happy with you.", "預測 p.230"],
      泄: ["info", "你生工作单位：你对这份工作满意，付出多。", "You feed the workplace: you like the job and give a lot.", "預測 p.230"],
      克: ["info", "你克工作单位：你对这份工作有些厌倦。", "You control the workplace: you are getting tired of the job.", "預測 p.230"],
      被克: ["bad", "工作单位克你：单位不太想用你，或你会被调动。", "The workplace works against you: they may not want you, or you may be moved.", "預測 pp.230-231"],
    }, "預測 p.230"));
    if (badOf(x.c, k).includes("空亡")) x.f.push(F("bad", "开门落空亡：这件事一般难成。", "The Open Door is void: this usually doesn't come through.", "預測 p.228"));
    if (k === 8) x.f.push(F("bad", "开门在艮宫入墓：目前没有职位，或正在休假。", "The Open Door sits in its tomb: no position right now, or on leave.", "預測 p.228"));
    x.f.push(...badFinding(x.c, x.A, "你（日干）", "You", "預測 p.228"));
    const y = heavenPalace(x.c, lead(x.c, x.c.pillars.year));
    x.f.push(relFinding(x.c, x.A, y, {
      比合: ["good", "你和领导（年干）比合：关系不错。", "You and your boss get along.", "預測 p.230"],
      生: ["good", "领导（年干）生你：领导对你好。", "Your boss supports you.", "預測 p.230"],
      泄: ["info", "你生领导（年干）：你为领导付出多。", "You give a lot to your boss.", "預測 p.230"],
      克: ["info", "你克领导（年干）：你不太服管。", "You tend to push back against your boss.", "預測 p.230"],
      被克: ["bad", "领导（年干）克你：领导对你不满。", "Your boss is not happy with you.", "預測 p.230"],
    }, "預測 p.230"));
  },
  business(x) {
    const s = doorPalace(x.c, "生"), w = heavenPalace(x.c, "戊");
    role(x, "sheng", "生门（利润）", "Life Door (profit)", s, "生"); role(x, "wu", "戊（资本）", "Wu (capital)", w, "戊");
    link(x, "thing", "sheng", x.B, s); link(x, "thing", "wu", x.B, w);
    const r = relOf(x.B, s);
    x.f.push(({ 泄: F("good", "这件事生利润（生门）：一定可以获利。", "The matter feeds the profit: you will make money.", "預測 p.235"),
      比合: F("good", "这件事和利润（生门）比合：一定可以获利。", "The matter and the profit match: you will make money.", "預測 p.235"),
      克: F("info", "这件事克利润（生门）：可获小利。", "The matter controls the profit: a small profit.", "預測 p.235"),
      生: F("bad", "利润（生门）生这件事：倒贴经营，容易亏钱。", "The profit has to feed the matter: you may lose money running it.", "預測 p.235"),
      被克: F("bad", "利润（生门）克这件事：亏钱经营。", "The profit works against the matter: it runs at a loss.", "預測 p.235") } as Record<Rel, Finding>)[r]);
    const rw = relOf(x.B, w);
    x.f.push(rw === "泄" || rw === "比合" || rw === "克" ? F("good", "这件事和资本（戊）：能看到现金。", "You will see cash from it.", "預測 p.235") : F("bad", "资本（戊）反过来生或克这件事：现金不多。", "Capital has to feed or fights the matter: little cash comes in.", "預測 p.235"));
    if (s === w) x.f.push(F("good", "戊和生门同宫：生意前景好，适合推出计划。", "Capital and profit sit together: good prospects, a good time to launch.", "預測 p.237"));
    if (badOf(x.c, s).some((m) => m === "空亡" || m === "入墓") || badOf(x.c, w).some((m) => m === "空亡" || m === "入墓")) x.f.push(F("bad", "戊或生门逢空亡、入墓：财运前景偏弱，麻烦多。", "Capital or profit is void or stuck: weak prospects and lingering trouble.", "預測 p.237"));
    x.f.push(...badFinding(x.c, x.B, "这件事（时干）", "The matter", "預測 p.239"));
    x.f.push(F("info", `求财的方向：生门所在的${PALACE_DIR[s]}方。`, `Direction for money: ${dirEn(s)}, where the Life Door is.`, "預測 p.236"));
  },
  trade(x) {
    const s = doorPalace(x.c, "生"); role(x, "sheng", "生门（利润）", "Life Door (profit)", s, "生"); link(x, "thing", "sheng", x.B, s);
    x.f.push(relFinding(x.c, x.A, x.B, {
      比合: ["info", "卖：你和货比合，成交平稳。", "Selling: you and the goods are in step; a steady deal.", "預測 p.242"],
      生: ["bad", "卖：货生你，货恋人，不容易脱手。", "Selling: the goods cling to you; hard to sell.", "預測 p.242"],
      泄: ["bad", "卖：你生货，你舍不得卖，卖不出去。", "Selling: you are attached to the goods; they don't sell.", "預測 p.242"],
      克: ["info", "卖：你克货，想快卖但成交慢。", "Selling: you want to sell fast, but the deal is slow.", "預測 p.242"],
      被克: ["good", "卖：货克你，卖得快。", "Selling: the goods sell quickly.", "預測 p.242"],
    }, "預測 p.242"));
    const r = relOf(x.B, s);
    x.f.push(r === "泄" || r === "比合" ? F("good", "货生利润（生门）：可以获利。", "The goods feed the profit: there is money in it.", "預測 p.242") : F("bad", "货不生利润：利润有限。", "The goods don't feed the profit: limited gain.", "預測 p.242"));
    const g = x.c.palaces[x.B - 1].god;
    if (g === "玄武" || g === "騰蛇") x.f.push(F("bad", `买：货上乘${g}，小心假货、劣质货。`, "Buying: watch out for fakes or poor quality.", "預測 p.242"));
    if (g === "值符") x.f.push(F("good", "买：货上乘值符，真货、好货。", "Buying: genuine, high-quality goods.", "預測 p.242"));
  },
  debt(x) {
    const f = x.c.zhiFuPalace; const ty = tianYiPalace(x.c); const sh = doorPalace(x.c, "傷");
    role(x, "lender", "值符（放款人）", "Chief (the lender)", f, "值符"); role(x, "borrower", "天乙（借款人）", "Tian Yi (the borrower)", ty, "天乙"); role(x, "collector", "伤门（讨债人）", "Harm Door (the collector)", sh, "傷");
    link(x, "lender", "borrower", f, ty);
    x.f.push(relFinding(x.c, f, ty, {
      比合: ["info", "借款人和放款人比合：能还一部分。", "Borrower and lender are in step: part of it comes back.", "預測 p.285"],
      生: ["good", "借款人生放款人：会全部还。", "The borrower supports the lender: it will all be repaid.", "預測 p.285"],
      泄: ["bad", "放款人生借款人：不利要账。", "The lender feeds the borrower: collecting is hard.", "預測 p.285"],
      克: ["good", "放款人克借款人：有利要账。", "The lender has the upper hand: good for collecting.", "預測 p.285"],
      被克: ["bad", "借款人克放款人：借债不还。", "The borrower works against the lender: the money won't come back.", "預測 p.285"],
    }, "預測 p.285"));
    if (badOf(x.c, ty).includes("空亡")) x.f.push(F("bad", "借款人（天乙）落空亡：很难收回。", "The borrower is void: very hard to recover.", "預測 p.285"));
    if (x.c.fuYin.star || x.c.fuYin.door) x.f.push(F("info", "伏吟：还债慢，只能慢慢磨，不要吵。", "Standstill chart: repayment is slow; keep at it gently, don't fight.", "預測 p.285"));
    if (!inner(x.c, x.A) && !inner(x.c, x.B)) x.f.push(F("info", "日干、时干都在外盘：还债迟缓。", "Both you and the matter are in the outer ring: repayment is slow.", "預測 p.285"));
  },
  stock(x) {
    const s = doorPalace(x.c, "生"), w = heavenPalace(x.c, "戊");
    role(x, "sheng", "生门（利润）", "Life Door (profit)", s, "生"); role(x, "wu", "戊（资本）", "Wu (capital)", w, "戊"); link(x, "wu", "sheng", w, s);
    const r = relOf(w, s);
    x.f.push(({ 泄: F("good", "资本生利润：获利加倍。", "Capital feeds profit: double gains.", "預測 p.249"), 生: F("good", "利润生资本：获利加倍。", "Profit feeds capital: double gains.", "預測 p.249"),
      比合: F("good", "利润和资本比合：有小利。", "Profit and capital match: a small gain.", "預測 p.249"), 被克: F("bad", "利润克资本：会亏本金。", "Profit works against capital: you lose your stake.", "預測 p.249"),
      克: F("bad", "资本克利润（利润被制）：本钱容易耗光。", "Profit is held down: your capital drains away.", "預測 p.249") } as Record<Rel, Finding>)[r]);
    x.f.push(relFinding(x.c, x.A, x.B, { ...ASK_THING, 生: ["good", "大盘（时干）生你：你适合这次操作。", "The market supports you: this trade suits you.", "預測 p.249"] }, "預測 p.249"));
    if (x.c.palaces[w - 1].god === "玄武") x.f.push(F("info", "资本上乘玄武：偏投机、短线。", "Capital rides with the Tortoise: speculative, short-term.", "預測 p.249"));
    const g = x.c.palaces[x.B - 1].god;
    if (g === "騰蛇") x.f.push(F("bad", "大盘上乘腾蛇：消息多半不可靠。", "The market rides with the Snake: the news is unreliable.", "預測 p.249"));
    if (g === "白虎") x.f.push(F("bad", "大盘上乘白虎：大盘要下跌。", "The market rides with the Tiger: it is heading down.", "預測 p.249"));
    if (g === "九地") x.f.push(F("info", "大盘上乘九地：适合长线、慢慢来。", "The market rides with Earth: long-term and slow.", "預測 p.249"));
  },
  lawsuit(x) {
    const f = x.c.zhiFuPalace, ty = tianYiPalace(x.c), k = doorPalace(x.c, "開"), he = godPalace(x.c, "六合");
    role(x, "plaintiff", "值符（原告）", "Chief (plaintiff)", f, "值符"); role(x, "defendant", "天乙（被告）", "Tian Yi (defendant)", ty, "天乙"); role(x, "judge", "开门（法官）", "Open Door (judge)", k, "開");
    link(x, "plaintiff", "defendant", f, ty); link(x, "judge", "plaintiff", k, f);
    x.f.push(relFinding(x.c, f, ty, {
      比合: ["info", "原告和被告比合：可能和解。", "Plaintiff and defendant are in step: a settlement is possible.", "預測 p.279"],
      生: ["info", "被告生原告：被告可能主动求和。", "The defendant may offer to settle.", "預測 p.279"],
      泄: ["info", "原告生被告：原告可能主动求和。", "The plaintiff may offer to settle.", "預測 p.279"],
      克: ["good", "原告克被告：原告占上风。", "The plaintiff has the upper hand.", "預測 p.279"],
      被克: ["bad", "被告克原告：被告占上风。", "The defendant has the upper hand.", "預測 p.279"],
    }, "預測 p.279"));
    const rk = relOf(k, f), rt = relOf(k, ty);
    if (rk === "泄") x.f.push(F("info", "法官生原告：法官偏向原告。", "The judge leans toward the plaintiff.", "預測 p.279"));
    if (rt === "泄") x.f.push(F("info", "法官生被告：法官偏向被告。", "The judge leans toward the defendant.", "預測 p.279"));
    if (badOf(x.c, k).includes("入墓")) x.f.push(F("bad", "法官（开门）入墓：审得糊涂。", "The judge is stuck: the hearing may be muddled.", "預測 p.279"));
    if (badOf(x.c, k).includes("空亡")) x.f.push(F("bad", "法官（开门）落空亡：可能不受理。", "The judge is void: the case may not be heard.", "預測 p.279"));
    for (const d of ["驚", "景"]) if (badOf(x.c, doorPalace(x.c, d)).some((m) => m === "空亡" || m === "入墓")) x.f.push(F("info", `${d}门逢空或入墓：官司可能打不成。`, "One of the lawsuit doors is void or stuck: the case may not go ahead.", "預測 p.277"));
    if (badOf(x.c, he).includes("空亡")) x.f.push(F("bad", "证据（六合）落空亡：证据不足。", "The evidence is void: not enough proof.", "預測 p.279"));
  },
  missing(x) {
    const he = godPalace(x.c, "六合"); role(x, "liuhe", "六合（出走方向）", "Harmony (direction they left in)", he, "六合");
    const p = x.person ?? x.B;
    x.f.push(F("info", `出走方向：六合所在的${PALACE_DIR[he]}方。`, `They went toward ${dirEn(he)}, where Harmony is.`, "預測 p.268"));
    x.f.push(inner(x.c, p) ? F("info", "所找的人在内盘：不算远。", "They are in the inner ring: not far away.", "預測 p.268") : F("info", "所找的人在外盘：比较远。", "They are in the outer ring: further away.", "預測 p.268"));
    if (p === 2 || p === 8) x.f.push(F("info", "落坤、艮宫：极远。", "In the far corners: very far away.", "預測 p.268"));
    x.f.push(...badFinding(x.c, p, "所找的人", "The person", "預測 p.268"));
    if (badOf(x.c, p).includes("空亡")) x.f.push(F("info", `用神落空亡：看驿马方向（${PALACE_DIR[x.c.maPalace]}）；躲藏看杜门（${PALACE_DIR[doorPalace(x.c, "杜")]}）。`, `Void: look toward the Travel Horse (${dirEn(x.c.maPalace)}); for hiding, the Block Door (${dirEn(doorPalace(x.c, "杜"))}).`, "預測 p.268"));
  },
  partner(x) {
    x.f.push(relFinding(x.c, x.A, x.B, {
      比合: ["good", "你和合伙人比合：对双方都公平，互不猜忌。", "You and your partner are in step: fair to both, no suspicion.", "預測 p.245"],
      生: ["good", "合伙人生你：对你有利。", "Your partner supports you: it favours you.", "預測 p.245"],
      泄: ["info", "你生合伙人：对对方有利。", "You feed your partner: it favours them.", "預測 p.245"],
      克: ["info", "你克合伙人：你管得住对方，或你自己不太愿意。", "You have the upper hand, or you aren't keen yourself.", "預測 p.245"],
      被克: ["bad", "合伙人克你：你受制于对方，或对方不愿意。", "Your partner has the upper hand, or isn't willing.", "預測 p.245"],
    }, "預測 p.245"));
    if (badOf(x.c, x.A).includes("空亡") || badOf(x.c, x.B).includes("空亡")) x.f.push(F("bad", "日干或时干有一个落空亡：合作不成。", "One side is void: the partnership won't happen.", "預測 p.245"));
    if (x.c.palaces[x.A - 1].god === "玄武" || x.c.palaces[x.B - 1].god === "玄武") x.f.push(F("bad", "临玄武：必有反复。", "The Tortoise is there: expect back-and-forth.", "預測 p.245"));
    if (x.c.fanYin.star || x.c.fanYin.door || badOf(x.c, x.B).includes("入墓")) x.f.push(F("bad", "反吟或入墓：合作不成。", "Reversal or Tomb: the partnership won't happen.", "預測 p.245"));
  },
  health(x) {
    const r = starPalace(x.c, "天芮"), d = starPalace(x.c, "天心"), y = heavenPalace(x.c, "乙");
    role(x, "rui", "天芮（病）", "Rui star (the illness)", r, "天芮"); role(x, "xin", "天心（西医）", "Xin star (Western medicine)", d, "天心"); role(x, "yi", "乙（中医）", "Yi (Chinese medicine)", y, "乙");
    link(x, "ask", "rui", x.A, r);
    const b = badOf(x.c, r);
    x.f.push(b.length ? F("bad", `病星（天芮）所在宫有${b.join("、")}：确实有问题，要重视。`, "The illness star's palace is afflicted: there really is a problem; take it seriously.", "預測 p.257") : F("good", "病星（天芮）所在宫没有门迫、击刑、入墓、空亡：可能不是病。", "The illness star's palace is clean: it may not be an illness.", "預測 p.257"));
    x.f.push(F("info", `病的部位参考天芮所在的宫：${PALACE_PART[r]}。`, `Body area to check (palace of the illness star): ${PALACE_PART_EN[r]}.`, "預測 p.258"));
    const rd = x.c.palaces[r - 1].door;
    if (rd === "生") x.f.push(F("good", "病星逢生门：有生机。", "The illness star meets the Life Door: good chance of recovery.", "預測 p.258"));
    if (rd === "死") x.f.push(F("bad", "病星逢死门：病情较重。", "The illness star meets the Death Door: a serious condition.", "預測 p.258"));
    const ad = x.c.palaces[x.A - 1].door;
    if (ad === "生") x.f.push(F("good", "你（日干）逢生门：主活，能好。", "You meet the Life Door: you will recover.", "預測 p.258"));
    if (ad === "死") x.f.push(F("bad", "你（日干）逢死门：病难好。", "You meet the Death Door: hard to recover.", "預測 p.258"));
    if (x.c.fanYin.star || x.c.fanYin.door) x.f.push(F("info", "反吟：急性病，病情反复。", "Reversal chart: an acute, up-and-down illness.", "預測 p.258"));
    if (x.c.fuYin.star || x.c.fuYin.door) x.f.push(F("info", "伏吟：久病、慢性病，短期难好。", "Standstill chart: a long-term, chronic illness.", "預測 p.258"));
    const cure = [1, 2, 3, 4, 6, 7, 8, 9].find((p) => KE[el(p)] === el(r));
    if (cure) x.f.push(F("info", `就医方向：克病星宫的${PALACE_DIR[cure]}方为首选。`, `Where to seek treatment: ${dirEn(cure)}, the palace that controls the illness.`, "預測 p.257"));
  },
  love(x) {
    const yi = heavenPalace(x.c, "乙"), geng = heavenPalace(x.c, "庚"), he = godPalace(x.c, "六合");
    role(x, "woman", "乙（女方）", "Yi (the woman)", yi, "乙"); role(x, "man", "庚（男方）", "Geng (the man)", geng, "庚"); role(x, "liuhe", "六合（婚姻、媒人）", "Harmony (marriage, matchmaker)", he, "六合");
    link(x, "woman", "man", yi, geng);
    const r = relOf(yi, geng);
    x.f.push(r === "比合" || r === "生" || r === "泄" ? F("good", "乙（女）庚（男）相生或比合：感情和好；未婚可成。", "The woman and the man support each other: a good relationship; if single, it can happen.", "預測 p.255")
      : r === "克" ? F("bad", "乙克庚：女方嫌男方，难成或吵着要离。", "The woman pushes the man away: hard to work out.", "預測 pp.253, 255")
      : F("bad", "庚克乙：男方压女方，女方怕而不嫁。", "The man presses the woman: she holds back.", "預測 p.253"));
    if (yi === geng) x.f.push(F("good", "乙庚同宫：夫妻关系和好。", "The woman and man share a palace: a close couple.", "預測 p.255"));
    if (badOf(x.c, he).some((m) => m === "空亡" || m === "入墓")) x.f.push(F("bad", "六合空亡或入墓：没心思或没机会。", "Harmony is void or stuck: no interest or no chance.", "預測 p.253"));
    if (x.c.palaces.some((p) => (p.heaven === "丁" && p.earth === "壬") || (p.heaven === "壬" && p.earth === "丁"))) x.f.push(F("bad", "盘中有丁壬合：多有第三者。", "The chart has a Ding-Ren pair: a third party is likely.", "預測 p.255"));
    if (x.c.fuYin.star || x.c.fuYin.door || x.c.fanYin.star || x.c.fanYin.door) x.f.push(F("bad", "伏吟或反吟：主婚散。", "Standstill or reversal: the relationship tends to break up.", "預測 p.255"));
    const g = x.c.palaces[geng - 1].earth, y2 = x.c.palaces[yi - 1].earth;
    if (g === "丁") x.f.push(F("bad", "庚下临丁：男方多有第三者。", "Geng over Ding: the man may have someone else.", "預測 p.255"));
    if (y2 === "丙") x.f.push(F("bad", "乙下临丙：女方多有第三者。", "Yi over Bing: the woman may have someone else.", "預測 p.255"));
  },
  pregnancy(x) {
    const k = x.c.palaces[1]; role(x, "womb", "坤宫（子宫）", "Kun palace (the womb)", 2, "坤");
    const d = k.door;
    const t: Record<string, Finding> = { 開: F("good", "坤宫逢开门：可以怀孕。", "The womb palace has the Open Door: pregnancy is possible.", "預測 p.272"), 死: F("bad", "坤宫逢死门：很难怀孕。", "The womb palace has the Death Door: hard to conceive.", "預測 p.272"),
      杜: F("bad", "坤宫逢杜门：子宫受阻。", "The womb palace has the Block Door: something is blocked.", "預測 p.272"), 傷: F("bad", "坤宫逢伤门：子宫受伤。", "The womb palace has the Harm Door: possible damage.", "預測 p.272") };
    if (t[d]) x.f.push(t[d]);
    if (badOf(x.c, 2).some((m) => m === "空亡" || m === "入墓")) x.f.push(F("bad", "坤宫空亡或入墓：很难怀孕。", "The womb palace is void or stuck: hard to conceive.", "預測 p.272"));
    const r = relOf(x.A, x.B);
    x.f.push(r === "泄" || r === "比合" || r === "克" ? F("good", "日干与时干：能怀孕。", "Day and hour stems: pregnancy is possible.", "預測 p.272") : F("bad", "时干克日干：难怀孕。", "The hour stem controls the day stem: hard to conceive.", "預測 p.272"));
    if (x.c.palaces[1].heaven2) x.f.push(F("info", "天禽临坤宫：有双生的可能。", "The Qin star is in the womb palace: twins are possible.", "預測 p.273"));
  },
  lost(x) {
    x.f.push(relFinding(x.c, x.A, x.B, {
      比合: ["good", "你和失物比合：找得回。", "You and the item match: you'll find it.", "預測 p.265"],
      生: ["good", "失物生你：找得回。", "The item supports you: you'll find it.", "預測 p.266"],
      泄: ["info", "你生失物：要花力气找。", "You feed the item: it takes effort to find.", "預測 p.265"],
      克: ["good", "你克失物：可以找回。", "You control the item: it can be recovered.", "預測 p.265"],
      被克: ["bad", "失物克你：找不回。", "The item works against you: it won't come back.", "預測 p.265"],
    }, "預測 p.265"));
    if (x.A === x.B) x.f.push(F("good", "失物和你同宫：很快找回。", "The item is in your palace: you'll find it quickly.", "預測 p.265"));
    const ag = x.c.palaces[x.A - 1];
    if (ag.god === "騰蛇") x.f.push(F("good", "你上乘腾蛇：是自己忘了放哪，不是被偷，能找回。", "The Snake is with you: you just forgot where it is; it wasn't stolen.", "預測 p.265"));
    if (ag.earth === "辛") x.f.push(F("info", "你下临辛：是自己弄丢的，不是被偷。", "Xin is under you: you lost it yourself; it wasn't stolen.", "預測 p.265"));
    const bm = badOf(x.c, x.B);
    if (bm.includes("入墓")) x.f.push(F("good", "失物入墓：被人收起来了，能找回。", "The item is in a tomb: someone has put it away; it can be found.", "預測 p.265"));
    if (bm.includes("空亡") || bm.includes("擊刑")) x.f.push(F("bad", "失物落空亡或击刑：多半已被偷，找回机会小。", "The item is void or punished: probably stolen; slim chance.", "預測 p.266"));
    x.f.push(inner(x.c, x.A) && inner(x.c, x.B) ? F("good", "你和失物都在内盘：多半在家里或附近，马上找。", "Both in the inner ring: it's probably at or near home; look now.", "預測 p.266")
      : !inner(x.c, x.A) && !inner(x.c, x.B) ? F("bad", "你和失物都在外盘：可能已在很远的地方。", "Both in the outer ring: it may be far away.", "預測 p.266") : F("info", "一内一外：在中间距离。", "One inner, one outer: somewhere in between.", "預測 p.202"));
    x.f.push(x.c.palaces[x.c.zhiShiPalace - 1].god === "玄武" ? F("bad", "值使门临玄武：是失盗。", "The lead door meets the Tortoise: it was stolen.", "預測 p.265") : F("info", "值使门不临玄武：是自己迷失。", "The lead door is not with the Tortoise: it was mislaid.", "預測 p.265"));
    x.f.push(F("info", `找的方向：失物（时干）所在的${PALACE_DIR[x.B]}方。`, `Where to look: ${dirEn(x.B)}, where the item sits.`, "預測 p.265"));
  },
  study(x) {
    const y = heavenPalace(x.c, lead(x.c, x.c.pillars.year)), fu = starPalace(x.c, "天輔"), j = doorPalace(x.c, "景"), d = heavenPalace(x.c, "丁");
    const s = x.person ?? x.A;
    role(x, "school", "年干（学校）", "Year stem (the school)", y, "年"); role(x, "teacher", "天辅（老师）", "Fu star (the teacher)", fu, "天輔");
    link(x, "school", "student", y, s);
    if (relOf(s, y) === "生" || s === y) x.f.push(F("good", "学校生考生（或同宫比合）：必考取。", "The school supports the student: admission is likely.", "預測 p.261"));
    else x.f.push(F("info", "学校不生考生：要靠自己多努力。", "The school doesn't directly support the student: it depends on your own effort.", "預測 p.261"));
    if (relOf(s, fu) === "生") x.f.push(F("good", "老师（天辅）生考生：必考取。", "The teacher supports the student: admission is likely.", "預測 p.261"));
    if (relOf(s, x.c.zhiFuPalace) === "生") x.f.push(F("good", "考官（值符）生考生：必考取。", "The examiner supports the student: admission is likely.", "預測 p.261"));
    if (badOf(x.c, d).includes("空亡")) x.f.push(F("bad", "丁（文科）落空亡：文科偏弱。", "Ding (arts) is void: arts subjects are weaker.", "預測 p.261"));
    if (badOf(x.c, j).includes("空亡")) x.f.push(F("bad", "景门（理科）落空亡：理科偏弱。", "The View Door (science) is void: science subjects are weaker.", "預測 p.261"));
  },
  contest(x) {
    const hs = lead(x.c, x.c.pillars.hour);
    const host = earthPalace(x.c, hs), guest = heavenPalace(x.c, hs), gold = heavenPalace(x.c, "辛");
    role(x, "host", "地盘时干（主方）", "Hour stem below (home side)", host, "主"); role(x, "guest", "天盘时干（客方）", "Hour stem above (visitors)", guest, "客"); role(x, "gold", "辛（金牌）", "Xin (the gold medal)", gold, "辛");
    link(x, "host", "guest", host, guest);
    if (x.c.fuYin.star && x.c.fuYin.door) x.f.push(F("good", "大局伏吟：主方胜。", "Full standstill: the home side wins.", "預測 p.263"));
    if (x.c.fanYin.star && x.c.fanYin.door) x.f.push(F("bad", "大局反吟：客方胜。", "Full reversal: the visitors win.", "預測 p.263"));
    const r = relOf(host, guest);
    x.f.push(r === "克" ? F("good", "主方克客方：主方胜。", "Home controls visitors: home wins.", "預測 p.263") : r === "泄" ? F("bad", "主方生客方：客方胜。", "Home feeds visitors: visitors win.", "預測 p.263")
      : r === "被克" ? F("bad", "客方克主方：客方胜。", "Visitors control home: visitors win.", "預測 p.263") : r === "生" ? F("good", "客方生主方：主方胜。", "Visitors feed home: home wins.", "預測 p.263") : F("info", "主客比合：势均力敌。", "Evenly matched.", "預測 p.263"));
    const gh = relOf(gold, host), gg = relOf(gold, guest);
    if (gold === host || gh === "泄") x.f.push(F("good", "金牌（辛）生主方或同宫：主方胜。", "The medal favours the home side.", "預測 p.263"));
    if (gold === guest || gg === "泄") x.f.push(F("bad", "金牌（辛）生客方或同宫：客方胜。", "The medal favours the visitors.", "預測 p.263"));
  },
  travel(x) {
    x.f.push(relFinding(x.c, x.A, x.B, {
      比合: ["good", "行程和你比合：出行顺利。", "The trip and you are in step: it goes smoothly.", "預測 p.270"],
      生: ["good", "行程（时干）生你：出行大利。", "The trip supports you: a very good trip.", "預測 p.270"],
      泄: ["info", "你生行程：要多花精力。", "You feed the trip: it takes effort.", "預測 p.270"],
      克: ["info", "你克行程：能掌控，但要用力。", "You control the trip: manageable with effort.", "預測 p.270"],
      被克: ["bad", "行程（时干）克你：出行不顺。", "The trip works against you: it won't go smoothly.", "預測 p.270"],
    }, "預測 p.270"));
    const k = doorPalace(x.c, "開"), s = doorPalace(x.c, "傷"), j = doorPalace(x.c, "景");
    role(x, "plane", "开门（飞机）", "Open Door (flights)", k, "開"); role(x, "car", "伤门（车）", "Harm Door (by car)", s, "傷"); role(x, "road", "景门（道路）", "View Door (the road)", j, "景");
    if (relOf(x.A, k) === "生") x.f.push(F("good", "开门生你：可以坐飞机出行。", "The Open Door supports you: flying is fine.", "預測 p.270"));
    if (relOf(x.A, s) === "生") x.f.push(F("good", "伤门生你：可以坐车出行。", "The Harm Door supports you: going by car is fine.", "預測 p.270"));
    const rj = relOf(x.A, j);
    if (rj === "生" || rj === "比合") x.f.push(F("good", "景门生或比合你：途中平安。", "The road supports you: a safe journey.", "預測 p.270"));
    if (rj === "被克") x.f.push(F("bad", "景门克你：途中小心交通意外。", "The road works against you: take care on the way.", "預測 p.270"));
    if (x.c.fuYin.star || x.c.fuYin.door) x.f.push(F("bad", "伏吟局：忌出行。", "Standstill chart: better not to travel.", "預測 p.270"));
    if (badOf(x.c, x.A).includes("門迫")) x.f.push(F("bad", "你的宫有门迫：途中有不顺之事。", "Your palace has door pressure: expect hiccups.", "預測 p.270"));
    if (["乙", "丙", "丁"].includes(x.c.palaces[x.A - 1].heaven)) x.f.push(F("good", "你的宫有三奇：行者平安。", "A wonder stem sits with you: a safe traveller.", "預測 p.270"));
  },
  weather(x) {
    for (const st of ["天柱", "天蓬"]) {
      const p = starPalace(x.c, st), pl = x.c.palaces[p - 1]; role(x, st, st === "天柱" ? "天柱（雨师）" : "天蓬（水神）", st === "天柱" ? "Zhu star (rain)" : "Peng star (water)", p, st);
      const stems = [pl.heaven, pl.earth, pl.heaven2 ?? ""];
      const ren = stems.includes("壬"), gui = stems.includes("癸");
      if ((ren || gui) && [1, 3, 7].includes(p)) x.f.push(F("info", `${st}带${ren ? "壬" : "癸"}在${PALACE_DIR[p]}：有雨（${ren ? "大雨" : "小雨"}）。`, `${st === "天柱" ? "Zhu" : "Peng"} star with water in ${dirEn(p)}: rain (${ren ? "heavy" : "light"}).`, "預測 p.287"));
      else if (ren && gui) x.f.push(F("info", `${st}同带壬癸：有雨。`, "Rain star with both water stems: rain.", "預測 p.287"));
    }
    if (!x.f.length) x.f.push(F("info", "雨星不带壬癸：多半无雨。", "The rain stars carry no water stems: probably dry.", "預測 p.287"));
    const y = starPalace(x.c, "天英"); if (relOf(x.A, y) === "被克" || relOf(x.B, y) === "被克") x.f.push(F("info", "天英（火神）较强：偏晴热。", "The fire star is strong: sunny and hot.", "預測 p.287"));
  },
};

const PALACE_PART: Record<number, string> = { 1: "坎宫（肾、耳、泌尿）", 2: "坤宫（脾胃、腹）", 3: "震宫（肝、脚）", 4: "巽宫（大腿、气管）", 5: "中宫", 6: "乾宫（头）", 7: "兑宫（口、肺）", 8: "艮宫（手、背）", 9: "离宫（心脏、眼）" };
const PALACE_PART_EN: Record<number, string> = { 1: "kidneys, ears, urinary system", 2: "stomach and belly", 3: "liver and feet", 4: "thighs and airways", 5: "centre", 6: "head", 7: "mouth and lungs", 8: "hands and back", 9: "heart and eyes" };
const DIR_EN: Record<string, string> = { 北: "the north", 南: "the south", 東: "the east", 西: "the west", 東北: "the northeast", 東南: "the southeast", 西南: "the southwest", 西北: "the northwest", 中: "the centre" };
const dirEn = (p: number) => DIR_EN[PALACE_DIR[p]] ?? PALACE_DIR[p];
// 天乙 = the star whose home palace is where 值符 now sits (預測 p.279)
const STAR_HOME: Record<number, string> = { 1: "天蓬", 2: "天芮", 3: "天沖", 4: "天輔", 5: "天禽", 6: "天心", 7: "天柱", 8: "天任", 9: "天英" };
function tianYiPalace(c: QimenChart): number { return starPalace(c, STAR_HOME[c.zhiFuPalace]); }

function gzYearStem(birth: Date): string {
  const c = calculateQimenChart(birth);
  return c.pillars.year[0] === "甲" ? c.dunGan.year! : c.pillars.year[0];
}

/** The asker's 年命 on this chart (owner 2027-01-01: 「我不到我的命在哪个宫位」): birth-year 干支 by 立春, the stem used
 *  (a 甲 year hides under its 旬首 儀: 甲子戊 甲戌己 甲申庚 甲午辛 甲辰壬 甲寅癸), and the palace where it sits. */
export function natalOf(c: QimenChart, birth: Date) {
  const b = calculateQimenChart(birth);
  const yearGz = b.pillars.year, stem = gzYearStem(birth);
  return { yearGz, stem, hidden: yearGz[0] === "甲", palace: heavenPalace(c, stem) };
}

function scoreOf(f: Finding[]) { return f.reduce((s, x) => s + (x.tone === "good" ? 1 : x.tone === "bad" ? -1 : 0), 0); }

function core(c: QimenChart, topic: string, birth?: Date) {
  const A = heavenPalace(c, lead(c, c.pillars.day)), B = heavenPalace(c, lead(c, c.pillars.hour));
  const x: Ctx = { c, A, B, roles: [], links: [], f: [] };
  role(x, "ask", "问测者（日干）", "You (day stem)", A, lead(c, c.pillars.day));
  role(x, "thing", "问测事件（时干）", "The matter (hour stem)", B, lead(c, c.pillars.hour));
  if (birth) {
    const ys = gzYearStem(birth); x.person = heavenPalace(c, ys);
    role(x, "person", "你本人（年命）", "You in person (birth-year stem)", x.person, ys);
    if (topic === "study") role(x, "student", "考生（年命）", "The student (birth-year stem)", x.person, ys);
  } else if (topic === "study") role(x, "student", "考生（日干）", "The student (day stem)", A, lead(c, c.pillars.day));
  if (!["debt", "lawsuit", "contest", "weather", "health", "pregnancy"].includes(topic)) link(x, "ask", "thing", A, B);
  const base = ["business", "missing", "lawsuit", "debt", "weather", "contest", "pregnancy", "love", "health", "trade", "partner", "lost", "travel", "stock"].includes(topic) ? [] : [relFinding(c, A, B, ASK_THING, "預測 p.225")];
  x.f.push(...base);
  if (topic === "business") x.f.push(relFinding(c, A, B, ASK_THING, "預測 p.238"));
  TOPIC_RULES[topic](x);
  return x;
}

export function readQimen(c: QimenChart, topic: string, opts: { birth?: Date; scanFrom?: Date; mode?: QimenMode } = {}): QimenReading {
  const x = core(c, topic, opts.birth);
  const score = scoreOf(x.f);
  const verdict = score >= 2 ? { zh: "有利，可以去做", en: "Favourable: go ahead" } : score >= 0 ? { zh: "可以做，但要留意不利之处", en: "Possible, but mind the weak spots" } : { zh: "暂时不利，宜等待或换方法", en: "Not favourable for now: wait or change approach" };

  // ② 策劃 (plain words; 伏吟/反吟 read layer by layer so mixed charts don't contradict themselves)
  const plan: Finding[] = [F(score >= 2 ? "good" : score >= 0 ? "info" : "bad", `第一步的结论：${verdict.zh}。`, `From step one: ${verdict.en}.`, "本站綜合")];
  const hs = c.pillars[opts.mode ?? "hour"][0];
  plan.push("甲乙丙丁戊".includes(hs)
    ? F("info", "这个时辰对「先出手」的一方有利：有想法就主动去谈、去做，不要等。", "This hour favours whoever moves first: if you have a plan, go and make the first move.", "預測 p.199；五陽時利客")
    : F("info", "这个时辰对「先按兵不动」的一方有利：先别急，等对方先开口或先出招，你再回应。", "This hour favours whoever waits: don't rush; let the other side speak or act first, then respond.", "預測 p.199；五陰時利主"));
  // 九星 = the big picture (大環境), 八門 = people and the matter itself (人事), 天干 = the matter's own details (預測 p.209)
  const starStill = c.fuYin.star, starFast = c.fanYin.star, doorStill = c.fuYin.door, doorFast = c.fanYin.door;
  const layers: string[] = [], layersEn: string[] = [], terms: string[] = [];
  if (starStill) { layers.push("外面的大环境稳定，变化慢"); layersEn.push("the wider situation is steady and slow to change"); terms.push("九星伏吟"); }
  if (starFast) { layers.push("外面的大环境变化很快"); layersEn.push("the wider situation is changing fast"); terms.push("九星反吟"); }
  if (doorStill) { layers.push("跟这件事有关的人和位置不会变动"); layersEn.push("the people and positions involved won't change"); terms.push("八門伏吟"); }
  if (doorFast) { layers.push("跟这件事有关的人和位置会有变动"); layersEn.push("the people and positions involved are going to change"); terms.push("八門反吟"); }
  if (c.geju.includes("天干伏吟")) terms.push("天干伏吟"); if (c.geju.includes("天干反吟")) terms.push("天干反吟");
  if (layers.length) {
    // what you do follows the doors (人事); with no door signal, follow the stars
    const hold = doorStill || (!doorFast && starStill), move = doorFast || (!doorStill && starFast);
    const adviceZh = hold ? (starFast ? "外面再乱，你这边先守住现有的，别急着换人、换位置；等局势明朗再动。" : "宜守：事情会慢慢来，不必急着改变。")
      : move ? (starStill ? "大环境不变，但人事会动：机会来了要马上抓住。" : "宜快：事情来得快、变得也快，想做就马上去做。") : "";
    const adviceEn = hold ? (starFast ? "However unsettled things get outside, hold on to what you have; don't rush to change people or positions until the picture is clear." : "Hold steady: things will take their time; no need to force a change.")
      : move ? (starStill ? "The big picture stays, but people and roles will shift: when the chance comes, take it at once." : "Move quickly: things come fast and change fast; if you want to do it, do it now.") : "";
    plan.push(F(hold ? "info" : move ? "good" : "info", `${layers.join("；")}。${adviceZh}`, `${layersEn.join("; ")}. ${adviceEn}`, `預測 pp.202, 209；${terms.join("、")}；結論按八門（人事）為主，本站綜合`));
  }
  plan.push(inner(c, x.A) && inner(c, x.B)
    ? F("info", "你和这件事都在「内盘」：事情就在身边，进展会比较快。", "You and the matter are both in the inner ring: it's close at hand and will move fairly quickly.", "預測 p.202；內盤")
    : !inner(c, x.A) && !inner(c, x.B)
      ? F("info", "你和这件事都在「外盘」：事情离你比较远，需要比较长的时间。", "Both are in the outer ring: the matter is further away and will take longer.", "預測 p.202；外盤")
      : F("info", "你和这件事一个在内、一个在外：中间有距离，需要多一点时间和沟通。", "One is in the inner ring, one in the outer: there's distance between you, so allow more time and talking.", "預測 p.202；一內一外"));

  // ③ 清局: the role palaces that carry trouble, at most three (the teacher: move at most 3 palaces at once)
  const clear: Finding[] = [];
  const seen = new Set<number>();
  for (const r of x.roles) {
    if (seen.has(r.palace)) continue;
    const b = badOf(c, r.palace);
    if (b.length && clear.length < 3) { seen.add(r.palace); clear.push(F("bad", `${r.zh.replace(/（.*）/, "")}（${PALACE_DIR[r.palace]}方）${b.map((m) => BAD_ZH[m]).join("，又")}。这是要先处理的地方。`, `${r.en} (${dirEn(r.palace)}): ${b.map((m) => BAD_EN[m]).join("; ")}. Sort this out first.`, `預測 p.224；${c.palaces[r.palace - 1].name}宮 ${b.join("、")}`)); }
  }
  if (!clear.length) clear.push(F("good", "相关的宫位都没有卡住的地方，不需要先处理，可以直接进行。", "Nothing in the key palaces is blocked: no need to clear anything first.", "預測 p.224；無空亡、入墓、擊刑、門迫"));
  clear.push(F("info", "一次最多处理 3 个地方。用什么摆设去化解，之后会按奇门风水的规则补上。", "Deal with at most 3 spots at a time. Which objects to use as remedies will be added later from the Qimen feng shui rules.", "六步驟 · 清局"));

  // ④ 定神
  const natal: Finding[] = [];
  if (opts.birth && x.person) {
    const r = relOf(x.person, x.B);
    natal.push(F(r === "生" || r === "比合" ? "good" : r === "被克" ? "bad" : "info", ({ 生: "这件事生你本人（年命）：对你有利。", 比合: "这件事和你本人（年命）比合：合得来。", 泄: "你本人（年命）生这件事：要你付出。", 克: "你本人（年命）克这件事：靠努力。", 被克: "这件事克你本人（年命）：对你不利。" } as Record<Rel, string>)[r],
      ({ 生: "The matter supports you personally.", 比合: "The matter suits you personally.", 泄: "It takes your personal effort.", 克: "You can master it with effort.", 被克: "The matter works against you personally." } as Record<Rel, string>)[r], "預測 pp.224-225"));
    natal.push(...badFinding(c, x.person, "你本人（年命）", "You (birth-year stem)", "預測 p.224"));
    const n = calculateQimenChart(opts.birth);
    const np = n.palaces[heavenPalace(n, lead(n, n.pillars.day)) - 1];
    natal.push(F("info", `你自己的命盘里，代表你的位置在${PALACE_DIR[np.n]}方，带${np.door}门：${(QIMEN_SYMBOLS[np.door]?.zh ?? "").replace(/^[^：]*：/, "")}`, `In your own birth chart, your position is in ${dirEn(np.n)} with the ${np.door} door: ${QIMEN_SYMBOLS[np.door]?.en ?? ""}`, `奇門命理；日干落${np.name}宮，${np.star}、${np.door}門、${np.god}${np.geju.length ? "、" + np.geju.join("、") : ""}`));
  } else natal.push(F("info", "填上问测者的生辰，就能把这件事和你的命盘连起来看。", "Add the person's birth date to link this question to their own birth chart.", "六步驟 · 定神"));

  // ⑤ 戰略
  const strat: Finding[] = [];
  for (const r of x.roles) {
    const g = c.palaces[r.palace - 1].geju.filter((y) => !["門迫", "宮迫"].includes(y));
    for (const y of g) {
      const sym = QIMEN_SYMBOLS[y];
      const who = r.zh.replace(/（.*）/, "");
      strat.push(F(GOOD_GEJU.has(y) ? "good" : sym?.tone === "凶" ? "bad" : "info",
        `${who}这边：${sym ? sym.zh.replace(/^[^：]*：/, "") : y}`, `${r.en}: ${sym?.en ?? y}`, `策略 pp.194-225；${y}`));
    }
  }
  if (!strat.length) strat.push(F("info", "相关的宫位没有特别的好运或陷阱，照第一、二步的结论去做就好。", "No special luck or traps in the key palaces: just follow steps one and two.", "策略 pp.194-225"));
  strat.push(F("info", "兵家奇门的具体招数（怎么谈、怎么布局）之后会补上。", "The specific tactics from military Qimen will be added later.", "六步驟 · 戰略"));

  // ⑥ 出擊: the next 12 two-hour slots (24 hours), same question, best three (never a 五不遇時)
  const times: QimenReading["times"] = [];
  const from = opts.scanFrom ?? new Date();
  for (let i = 1; i <= 12; i++) {
    const t = new Date(from.getTime() + i * 2 * 3600 * 1000);
    const cc = calculateQimenChart(t);
    if (cc.geju.includes("五不遇時")) continue;
    const y = core(cc, topic, opts.birth);
    const s = scoreOf(y.f);
    const p = y.roles.find((r) => r.key === "thing")!.palace;
    times.push({ datetime: localIso(t), score: s, zh: `往${PALACE_DIR[p]}方去办最顺`, en: `best done towards ${dirEn(p)}` });
  }
  times.sort((a, b) => b.score - a.score || a.datetime.localeCompare(b.datetime));
  const best = times.slice(0, 3);
  const go: Finding[] = [F("info", "如果这件事可以挑时间，下面三个时辰做最顺；方向是那个时辰里「这件事」所在的方位，可以往那边去办，或坐着面向那边谈。", "If you can choose when to do it, these three hours go most smoothly; the direction is where the matter sits in that hour, so go that way or sit facing it.", `本站綜合：未來 24 小時逐時辰重算，按同樣規則計分（${best.map((t) => `${t.datetime.slice(11)} ${t.score >= 0 ? "+" : ""}${t.score}`).join("、")}）`)];

  return {
    topic, roles: x.roles, links: x.links, verdict: { score, ...verdict },
    steps: [
      { key: "pansuan", zh: "盘算", en: "Assess the odds", introZh: "先看这件事成不成、顺不顺。", introEn: "First: will it work out, and how smoothly?", findings: x.f },
      { key: "cehua", zh: "策划", en: "Plan", introZh: "决定怎么做：主动还是等待，快还是慢，远还是近。", introEn: "Decide how: move first or wait, fast or slow, near or far.", findings: plan },
      { key: "qingju", zh: "清局", en: "Clear the pattern", introZh: "找出卡住的地方，先处理掉再行动。", introEn: "Find what's blocking you and deal with it before you act.", findings: clear },
      { key: "dingshen", zh: "定神", en: "Ground in the birth chart", introZh: "把这件事和你自己连起来看：对你本人好不好。", introEn: "Link the matter to you personally: is it good for you?", findings: natal },
      { key: "zhanlue", zh: "战略", en: "Strategy", introZh: "看盘里有没有特别的好运或陷阱，决定用什么方法。", introEn: "Look for special luck or traps in the chart and choose your approach.", findings: strat },
      { key: "chuji", zh: "出击", en: "Execute", introZh: "挑一个更好的时间和方向去办。", introEn: "Pick a better time and direction to do it.", findings: go },
    ],
    times: best,
  };
}
const GOOD_GEJU = new Set(["青龍回首", "飛鳥跌穴", "玉女守門", "天遁", "地遁", "人遁", "神遁", "鬼遁", "風遁", "雲遁", "龍遁", "虎遁", "真詐", "休詐", "重詐", "天假", "地假", "人假", "神假", "鬼假", "權怡", "相佐", "乙奇得使", "丙奇得使", "丁奇得使", "奇遊祿位", "乙奇升殿", "丙奇升殿", "丁奇升殿", "乙奇旺相", "丙奇旺相", "丁奇旺相"]);
export { GOOD_GEJU };
const pad = (n: number) => String(n).padStart(2, "0");
function localIso(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }

/** Plain fact sheet for the 奇門 AI chat (the model explains these facts only). */
export function qimenFactSheet(c: QimenChart, r: QimenReading | null, lang: Lang, opts: { age?: number } = {}): string {
  const lines = [`盤：${c.mode} ${c.ju.yinYang}${c.ju.ju}局 ${c.ju.jieqi}${c.ju.yuan}`, `四柱：${c.pillars.year} ${c.pillars.month} ${c.pillars.day} ${c.pillars.hour}`,
    `值符 ${c.zhiFuStar}（${PALACE_DIR[c.zhiFuPalace]}），值使 ${c.zhiShiDoor}門（${PALACE_DIR[c.zhiShiPalace]}），空亡 ${c.kongWang}，驛馬 ${c.maXing}`,
    `格局：${c.geju.join("、") || "無"}`];
  for (const p of c.palaces) if (p.n !== 5) lines.push(`${p.name}宮（${p.dir}）：天盤${p.heaven}${p.heaven2 ?? ""} 地盤${p.earth} ${p.star} ${p.door}門 ${p.god}${p.marks.length ? " " + p.marks.join("、") : ""}${p.geju.length ? " 格局:" + p.geju.join("、") : ""}`);
  if (c.ming) {
    // 命盤 (owner 2027-01-01: 「how to have the 命宫分析」): tell the model what the 命 palace and age bands are
    const m = c.palaces[c.ming.palace - 1], mean = (k: string) => QIMEN_SYMBOLS[k]?.zh ?? "";
    lines.push("這是命盤：用出生那一刻排的盤，看這個人一生的底子（不是問一件事）。",
      `命宮（代表這個人本人，出生日干所在）＝${m.name}宮（${m.dir}）：天盤${m.heaven}${m.heaven2 ?? ""} 地盤${m.earth} ${m.star} ${m.door}門 ${m.god}${m.marks.length ? " " + m.marks.join("、") : ""}`,
      `命宮三樣的意思：${mean(m.star)}｜${mean(m.door)}｜${mean(m.god)}`,
      `年齡段（每宮管十年，看某個年紀就看那一宮）：${Object.entries(c.ming.ages).map(([n, a]) => `${a}歲 ${c.palaces[+n - 1].name}宮`).join("、")}`);
    if (opts.age) {
      const band = Object.entries(c.ming.ages).find(([, a]) => { const [lo, hi] = a.split("~").map(Number); return opts.age! >= lo && opts.age! <= hi; });
      if (band) { const b = c.palaces[+band[0] - 1]; lines.push(`現在虛歲 ${opts.age}，走在${b.name}宮（${band[1]}歲）這十年：${b.star} ${b.door}門 ${b.god}${b.marks.length ? " " + b.marks.join("、") : ""}；意思：${mean(b.star)}｜${mean(b.door)}｜${mean(b.god)}`); }
    }
  }
  if (r) {
    lines.push(`問測事件：${QIMEN_TOPICS[r.topic]?.zh}；結論（本站綜合）：${r.verdict.zh}`);
    for (const ro of r.roles) lines.push(`用神 ${ro.zh}：${PALACE_DIR[ro.palace]}`);
    for (const s of r.steps) for (const f of s.findings) lines.push(`【${s.zh}】${f.zh}`);
  }
  return lines.join("\n") + (lang === "en" ? "" : "");
}

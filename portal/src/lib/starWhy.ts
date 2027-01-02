// 「为什么要化／催」 (owner 2027-01-02: 「5号星代表病气灾气，但实际上会发生什么？尤其对这家人和住在这里的人…卧室/厨房/客厅/饭厅」).
// Fixed rules, no AI, own words (harsh book predictions softened). Sources, 人生贏家理氣風水班 2023 講義:
//  - star → family member and good / bad side p.112, body parts p.220 (and 頂級理氣 pp.15-16);
//  - 山星 = health, 向星 = money p.113; what stirs each p.117: 山星 by a bedroom, study, stove; 向星 by water, open doors, activity;
//    a store room or anything left alone keeps a star quiet (「不动使其安宁」);
//  - 五黃 pp.146, 204: set off by building work, a second bad year star, sharp shapes outside; 山星5 dislikes tall things, 向星5 water;
//  - 5 has no family member of its own (p.112 「無」): it hits whoever shares the palace (Day 4 recording, 四五 → 大女兒);
//  - resident's 命卦 element against the star pp.208-213, and Day 6 recording (土 / 金 people feel 二黑五黄 less, but still 化).
// Toilet and dining (short stays) are 本站综合 from the p.117 rule. Who sleeps where is not known, so people are always 「如果…」.
import type { HousePalace, HouseReading, HouseRemedy, RoomType } from "./api";
import { tr as trLang } from "./i18n";

/** the printed 风水报告 is Chinese only, whatever language the site is in */
let zhOnly = false;
export const whyInChinese = () => { zhOnly = true; };
const tr = (zh: string, en: string) => (zhOnly ? zh : trLang(zh, en));

type T2 = [string, string];
const WX: Record<number, string> = { 1: "水", 2: "土", 3: "木", 4: "木", 5: "土", 6: "金", 7: "金", 8: "土", 9: "火" };
const MAKES: Record<string, string> = { 水: "木", 木: "火", 火: "土", 土: "金", 金: "水" };
const BEATS: Record<string, string> = { 水: "火", 火: "金", 金: "木", 木: "土", 土: "水" };
const KIN: Record<number, T2> = {
  1: ["排行中间的儿子", "a middle son"], 2: ["母亲、女主人", "the mother or woman of the house"], 3: ["大儿子", "the eldest son"], 4: ["大女儿", "the eldest daughter"],
  6: ["父亲、男主人", "the father or man of the house"], 7: ["小女儿", "the youngest daughter"], 8: ["小儿子、年纪小的孩子", "the youngest son or small children"], 9: ["排行中间的女儿", "a middle daughter"],
};
const BODY: Record<number, T2> = {
  1: ["肾、膀胱、耳朵", "kidneys, bladder and ears"], 2: ["肠胃和腹部", "the stomach and belly"], 3: ["肝胆、腿脚", "the liver, legs and feet"], 4: ["胆、腰臀", "the gall bladder, hips and lower back"],
  5: ["肠胃、皮肤", "the stomach and skin"], 6: ["头、肺", "the head and lungs"], 7: ["口腔、喉咙、肺", "the mouth, throat and lungs"], 8: ["肠胃、手、鼻子和筋骨", "the stomach, hands, nose and joints"], 9: ["心脏、眼睛、血压", "the heart, eyes and blood pressure"],
};
const BAD: Record<number, { money: T2; health: T2 }> = {
  2: { money: ["钱财进得慢，容易为了看病或家事花钱", "money comes slowly and tends to go on medical or family costs"], health: ["容易没精神、闷闷不乐，肠胃不舒服，小病拖得久", "low energy and low mood, stomach trouble, small illnesses that linger"] },
  3: { money: ["容易跟人起争执、为合约或钱闹纠纷，因此破财", "arguments and disputes over contracts or money, and losses from them"], health: ["脾气变急、家人容易吵架，腿脚容易跌伤碰伤", "short tempers and quarrels at home, and knocks or falls to the legs"] },
  5: { money: ["做事阻碍多、好好的计划突然卡住，有意外的大笔花费，或惹上钱财纠纷、官司", "plans that stall for no clear reason, sudden large expenses, or disputes over money"], health: ["比较容易生病而且好得慢，睡不好、压力大、没精神，也要小心意外受伤", "falling ill more easily and recovering slowly, poor sleep, stress, tiredness and accidents"] },
  7: { money: ["容易被偷、被骗、借出去的钱收不回，或因为说话得罪人而破财", "theft, scams, loans not repaid, or losing out because of careless words"], health: ["喉咙、牙齿、咳嗽这类小毛病多，也要小心刀具和金属割伤", "sore throats, teeth and coughs, and cuts from knives or metal"] },
};
const GOOD: Record<number, { money: T2; health: T2 }> = {
  1: { money: ["有好点子、好名声和人缘，靠头脑赚钱", "good ideas, a good name and contacts that bring in money"], health: ["头脑清楚、读书专心，人缘好", "a clear head, good focus for study and good relationships"] },
  2: { money: ["利房地产和储蓄，财来得稳", "property and savings grow steadily"], health: ["肠胃好、体力稳，女主人得力", "good digestion and stamina, and a strong woman of the house"] },
  3: { money: ["行动力强，利创业", "drive and energy for starting things"], health: ["有冲劲、恢复得快", "vigour and quick recovery"] },
  4: { money: ["利文职、创作和名声", "writing, creative work and reputation do well"], health: ["心情舒畅，利读书考试", "a lighter mood and good study results"] },
  6: { money: ["有地位、有贵人，理财稳健", "status, helpful people and steady finances"], health: ["精神稳定、有威信", "steadiness and authority"] },
  7: { money: ["靠口才、沟通赚钱", "earning through speaking and communication"], health: ["开朗、会说话", "a cheerful, talkative home"] },
  8: { money: ["利房产和长远、稳定的生意", "property and long-term, stable business"], health: ["筋骨好、孩子健康", "strong joints and healthy children"] },
  9: { money: ["事业有名气、有升职和喜事，钱财来得快", "recognition, promotion, happy events and quick money"], health: ["精神好、心情开朗，家里喜事多", "good spirits, warmth and happy events at home"] },
};

export interface WhyLine { k: "what" | "who" | "room" | "people" | "when" | "result"; label: string; text: string }
const and = (a: string[]) => a.join(tr("、", ", "));
const SLEEP: RoomType[] = ["master", "bedroom", "kids"];

/** What one room does to this star: p.117 (what stirs a 山星 / 向星), worded for daily life. */
function roomLine(t: RoomType, star: number, good: boolean, hill: boolean, water: boolean): string | null {
  if (SLEEP.includes(t)) {
    const who = t === "kids" ? tr("孩子", "your child") : tr("睡在这里的人", "whoever sleeps here");
    if (hill) return good
      ? tr(`每晚睡七八个小时，${who}最能吸收这股好气：睡得好、精神足。`, `With seven or eight hours here every night, ${who} gains the most: better sleep and energy.`)
      : tr(`每晚睡七八个小时，影响最直接的就是${who}。先留意${BODY[star][0]}，还有睡得好不好${t === "kids" ? "、脾气和读书专不专心" : "、白天累不累"}。`, `With seven or eight hours here every night, ${who} feels it most. Watch ${BODY[star][1]}, sleep${t === "kids" ? ", mood and concentration" : " and daytime tiredness"}.`);
    return good
      ? tr("睡房安静，钱财这股好气用得不多；多开窗、白天多用这个房间，才带得动。", "A bedroom is quiet, so this money energy is little used; open the window and use the room by day.")
      : tr("睡觉主要受健康那颗星影响，这颗管钱财的星影响较小；但如果在房里工作、谈生意，就会带动它。", "Sleep is ruled by the health star, so this money star matters less here, unless you work or do business in the room.");
  }
  if (t === "kitchen") {
    if (good) return hill ? tr("天天开火煮食，会带动这股好气，对全家健康有帮助。", "Daily cooking stirs this good energy and helps the whole family's health.")
      : tr("灶火会让管钱财的星安静下来，好气发挥不多；厨房的窗多开一点。", "The stove quietens the money star, so open the kitchen window more.");
    if (!hill) return tr("灶能让这颗管钱财的星安静下来，影响较小；保持干净、不漏水就好。", "The stove keeps this money star quiet, so the effect is small; keep it clean and fix leaks.");
    if (WX[star] === "土") return tr(`每次开火都会带动它，而且火会生土，让它更强。吃的东西从这里出来，所以影响全家，先反映在${BODY[star][0]}。`, `Every time you cook it is stirred, and fire makes it stronger. The family's food comes from here, so everyone is affected, first in ${BODY[star][1]}.`);
    if (WX[star] === "木") return tr("开火会带动它，但火也正好泄掉它的力量，所以在厨房反而比较轻；留意煮饭时的口角。", "Cooking stirs it, but fire also drains it, so it is milder in a kitchen; watch for quarrels at mealtimes.");
    return tr(`每次开火都会带动它，火和它又相冲：全家留意${BODY[star][0]}，用刀用火要小心。`, `Every time you cook it is stirred, and fire clashes with it: watch ${BODY[star][1]}, and take care with knives and fire.`);
  }
  if (t === "living" || t === "dining") {
    const din = t === "dining";
    if (water) return good
      ? tr(din ? "常在这里吃饭、聊天，就能带动这股财气，全家受益。" : "全家常在这里走动、开窗、聊天，最能带动这股财气，全家受益。", din ? "Meals and talk here stir this money energy for everyone." : "People moving about, open windows and talk stir this money energy best, and everyone gains.")
      : tr(din ? "吃饭时间不长，影响比较轻；但如果常在这里工作、谈事情，就会带动它。" : "客厅人来人往、常开门窗，越热闹越带动它，影响的是全家的钱财和气氛。", din ? "Meals are short, so the effect is lighter, unless you often work or hold talks here." : "The busier the living room, the more it is stirred, affecting the whole family's money and mood.");
    return good
      ? tr("这股好气主要在睡觉、读书时吸收，这里用得较少；长坐的位置背后有实墙或高柜会更好。", "This energy is absorbed mostly through sleep and study; here, a solid wall or tall cabinet behind the seats helps.")
      : tr("这里走动多、不在这里睡觉，所以对健康的影响比睡房轻；不要长时间躺在这里睡。", "People move about and don't sleep here, so the health effect is lighter than in a bedroom; avoid sleeping here for long.");
  }
  if (t === "study") return good
    ? tr("读书、工作时间长，能直接用上这股好气。", "Long hours of study or work make direct use of this good energy.")
    : tr(hill ? "坐在这里的时间长，容易分心、疲倦、压力大。" : "在这里工作、谈生意，容易卡住或出错，重要决定换个地方做。", hill ? "Long hours here can bring distraction, tiredness and stress." : "Work done here stalls or goes wrong more easily; make important decisions elsewhere.");
  // 玄关 = 大门进来的第一关 (一眼斷 p.210): people pass through, nobody stays; the door stirs the money star
  if (t === "foyer") return water
    ? good ? tr("每天进出都经过这里，门一开就带动这股财气；保持明亮、宽敞、干净。", "Everyone passes here and the door stirs this money energy; keep it bright, open and clean.")
      : tr("每天开门进出都会带动它，影响钱财；保持明亮干净，鞋子收进柜里。", "Coming and going stirs it, which touches money; keep it bright and clean, with shoes put away.")
    : good ? tr("只是经过、不久留，对健康的好处用得不多。", "People only pass through, so the health benefit is small.")
      : tr("只是经过、不久留，对健康影响较轻；保持明亮、不堆杂物。", "People only pass through, so the health effect is light; keep it bright and uncluttered.");
  if (t === "toilet" || t === "store") return good
    ? water ? tr("很少在这里停留，这股财气用不上，有点可惜；有空多开门窗、多走动。", "Little time is spent here, so this money energy goes unused; air it and use it when you can.")
      : tr("很少在这里停留，好处不明显；放高而实的柜子在这里正好，能稳住这股好气。", "Little time is spent here, so the gain is small; tall, solid cabinets suit this spot and steady the energy.")
    : tr("停留时间短、少去动它，影响较小，凶星落在这里反而是好事；照样不要动工。", "Short stays leave it undisturbed, so the effect is small; a good place for a bad star. Still avoid building work.");
  return null;
}
const ROOM_NAME: Record<RoomType, T2> = {
  living: ["客厅", "Living room"], master: ["主人房", "Master bedroom"], bedroom: ["卧室", "Bedroom"], kids: ["小孩房", "Child's room"], kitchen: ["厨房", "Kitchen"],
  toilet: ["厕所", "Toilet"], study: ["书房", "Study"], altar: ["神台", "Altar"], dining: ["饭厅", "Dining room"], store: ["储藏室", "Store room"], foyer: ["玄关", "Entrance hall"],
};

/** One palace's reasons, without repeating 「做了有什么分别」 for a second remedy of the same kind. */
export function whyPalace(reading: HouseReading, p: HousePalace, r: HouseRemedy, rooms: RoomType[]): WhyLine[] {
  const first = p.remedies.find((x) => x.action === r.action && x.scope === "long") ?? p.remedies.find((x) => x.action === r.action);
  return whyRemedy(reading, p, r, rooms).filter((w) => w.k !== "result" || first === r);
}

/** The plain-words reasons behind one 化 / 催 line of a palace; `rooms` = what the member marked there (may be empty). */
export function whyRemedy(reading: HouseReading, p: HousePalace, r: HouseRemedy, rooms: RoomType[]): WhyLine[] {
  const s = r.star, good = r.action === "催", fx = (good ? GOOD : BAD)[s];
  if (!fx) return [];
  const long = r.scope === "long", year = r.role.includes("年星");
  // a 年星 speaks for both sides; a merged line (双星到向) too
  const water = r.role.includes("向星") || year || (long && p.water === s), hill = r.role.includes("山星") || year || (long && p.mountain === s);
  const out: WhyLine[] = [];
  const add = (k: WhyLine["k"], label: string, text: string) => out.push({ k, label, text });

  const parts = [water ? tr(`钱财：${fx.money[0]}`, `Money: ${fx.money[1]}`) : "", hill ? tr(`健康和家人：${fx.health[0]}`, `Health and family: ${fx.health[1]}`) : ""].filter(Boolean);
  add("what", good ? tr("催了有什么好", "What you gain") : tr("不化会怎样", "What can happen"), parts.join(tr("。", ". ")) + tr("。", "."));

  if (s === 5) {
    const mates = [...new Set(long ? [r.role.includes("山星") ? p.water : p.mountain] : [p.mountain, p.water])].filter((n) => KIN[n]);
    add("who", tr("谁比较有感", "Who feels it most"), mates.length
      ? tr(`5 本身不代表哪一位家人，它跟哪颗星在一起，就先影响那颗星代表的人：${mates.map((n) => `${n} 是${KIN[n][0]}（留意${BODY[n][0]}）`).join("；")}。`, `5 stands for no one in particular; it affects whoever the star beside it stands for: ${mates.map((n) => `${n} is ${KIN[n][1]} (watch ${BODY[n][1]})`).join("; ")}.`)
      : tr("5 不代表哪一位家人，常待在这里的人都会受影响。", "5 stands for no one in particular: anyone who spends time here is affected."));
  } else if (KIN[s]) {
    add("who", tr("谁比较有感", "Who feels it most"), tr(`这颗星代表${KIN[s][0]}${good ? "，这位家人受益最多" : `，这位家人要多留意${BODY[s][0]}`}。`, `This star stands for ${KIN[s][1]}, who ${good ? "gains the most" : `should watch ${BODY[s][1]}`}.`));
  }

  for (const t of [...new Set(rooms)]) {
    const x = roomLine(t, s, good, hill, water);
    if (x) add("room", tr(`${ROOM_NAME[t][0]}在这里`, `${ROOM_NAME[t][1]} here`), x);
  }

  const names = (f: (wx: string) => boolean) => reading.residents.filter((x) => WX[x.gua] && f(WX[x.gua])).map((x) => x.name);
  const w = WX[s];
  if (good) {
    const gain = names((g) => MAKES[w] === g || g === w);
    if (gain.length) add("people", tr("你家的人", "Your family"), tr(`如果常待在这里，${and(gain)}和这颗星合得来，好处更明显。`, `If they spend time here, ${and(gain)} will suit this star and gain more.`));
  } else {
    const hard = names((g) => BEATS[w] === g), tired = names((g) => MAKES[g] === w), mild = names((g) => MAKES[w] === g || g === w);
    const x = [hard.length ? tr(`${and(hard)}受影响较明显，尽量不要长时间睡或坐在这里`, `${and(hard)} would feel it more, so best not to sleep or sit here for long`) : "", tired.length ? tr(`${and(tired)}容易觉得累、被消耗`, `${and(tired)} may feel drained`) : "", mild.length ? tr(`${and(mild)}比较扛得住，但还是要化`, `${and(mild)} can cope better, but the remedy is still needed`) : ""].filter(Boolean);
    if (x.length) add("people", tr("你家的人", "Your family"), tr(`如果常待在这里：${x.join("；")}。`, `If they spend time here: ${x.join("; ")}.`));
  }

  // this year's box already says what not to do; only 五黃 needs the warning repeated
  if (!good && (long || s === 5)) {
    const again = long && (p.year === 5 || p.year === 2);
    const own = s === 5 ? [r.role.includes("山星") ? tr("放很高的柜子", "very tall furniture") : "", r.role.includes("向星") ? tr("放水", "water placed here") : ""].filter(Boolean) : [];
    add("when", tr("什么时候会发作", "What sets it off"), tr(`平时不一定有事。在这里敲打装修、屋外有尖角或直路冲过来${own.length ? `、${own.join("、")}` : ""}，或遇到不好的年星、月星，才容易发作。${again ? `今年年星 ${p.year} 也飞到这里，要特别小心。` : ""}`, `Often nothing happens. It is set off by drilling or renovation here, a sharp corner or straight road pointing in${own.length ? `, ${own.join(", ")}` : ""}, or a bad star visiting that year or month.${again ? ` This year's ${p.year} is here too, so take extra care.` : ""}`));
  }
  add("result", tr("做了有什么分别", "What the remedy does"), good
    ? tr("不催也不会有坏事，只是好运摆着没用上；催了，好处来得快一点、明显一点。", "Skipping it does no harm, the good luck just sits unused; with it, results come sooner and clearer.")
    : tr("是把它的力量泄掉、减轻，不是完全消失；少去动它、少久待，效果最好。", "It drains and softens the star, it doesn't remove it; leaving the spot undisturbed helps most."));
  return out;
}
export const WHY_TERMS: T2 = ["；为什么：六亲 p.112、器官 p.220、引动 p.117、五黄 pp.146、204、命卦生克 pp.208-213", ""];
export const WHY_NOTE: T2 = ["这些是传统风水的提醒，不代表一定会发生，也不是医学诊断；身体不舒服请看医生。", "These are traditional feng shui pointers, not predictions or medical advice; see a doctor if you feel unwell."];

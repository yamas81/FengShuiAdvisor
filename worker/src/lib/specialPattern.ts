// 變格 (special patterns) — 超越命運終極班 2023讲义 pp.88-94. p.88: 「八字取格局，若適合變格，就應先取變格
// 為格局，若無適合者，或變格不純而破格時，再以正格來取之。」 So when one of these matches, its 用神 replaces
// the 八分法 身強/身弱 用神 (p.49).
//
// Implemented: 專旺格 (p.89 table) and 從弱格 (p.92 table). 化氣格 is only named on p.88, with no
// conditions, so it is NOT detected (owner ruling 2026-12-05).
//
// Owner ruling 2026-12-05: a character that has 合化 (natalHeHua, 讲义 pp.61-71) counts as its NEW
// element in every condition below (e.g. 庚辰 乙酉 庚辰 辛巳: 乙庚化金, 辰酉化金, 巳酉化金 → 從革格).
// 地支 are read by their 本氣 only (p.88: 「地支只看本氣，中氣、餘氣不論」).
//
// How the table wording is read (each reading checked against the book's own 10 example charts,
// pp.90-94 — all 10 are detected; see the comments on each test):
//   專旺格 —
//     · 日干 is one of the listed stems and 月支 one of the listed branches (p.89 「月支一定須是」) — OR the
//       月支 completes a full 三合/三會 of the 日主 element, whose three branches then count as that
//       element. Needed for the book's own examples: 曲直 (p.90) has 月支辰 in 寅卯辰, 炎上 has 月支寅
//       in 寅午戌. Applied only here, not in natalHeHua (which still needs 月支引化 / 庫+透干).
//     · 「四柱地支須有」 the listed pair / 三合 / 三會: read as at least 2 地支 of the 日主 element after
//       合化 (each listed pair or group gives exactly that once it 化; 稼穡 「辰戌丑未四庫、土多為佳」 too).
//     · 「必要條件」 no 官殺 at all among the other 7 characters, after 合化.
//     · p.88 「七個…都是要來生旺命主」: at least 6 of the other 7 are 比劫/印 after 合化. The book's own
//       曲直 and 炎上 examples each carry one 食傷/財 character (丁, 庚), so one is tolerated.
//   (With these readings all 10 examples on pp.90-94 are detected as the book names them.)
//   從弱格 — 「日主无依」 (p.92). Owner ruling 2026-12-05 (假從): the table's 「無比劫、印星」 is the ideal
//   真從; a 天干 比劫/印 with no strong root (no 地支 of its element by 本氣, e.g. 庚 without 申酉, 乙
//   without 寅卯) is a 「紙老虎」 and does not stop 從 — 「看這個幫手在地支有沒有強根」. This is how the
//   book's own 從殺 (Bill Gates, 時干庚印) and 從勢 (周杰倫, 月干乙比肩) examples are 從格.
//     · 極弱 = no 比劫/印 among the 4 地支 after 合化 (so any 天干 helper is rootless), and at most ONE such
//       天干 helper (owner: 「天干雖然飄著一個印星或比肩」; allowing more would make ≈18% of all birth times
//       變格 instead of ≈13%, no longer 「全局氣勢極其偏枯」).
//     · The table's other 「無X」 (從殺 無食傷, 從兒 無官殺) are read the same way, for the 地支 (Gates' 年干乙
//       is a rootless 傷官).
//     · 從財／從殺／從兒: 月支 (after 合化) is 財／官殺／食傷 and at least 3 地支 are that element
//       (「月支跟年支、日支、時支形成三合或三會…四柱地支多X也算」). Their 「無X」 conditions are read for
//       the 地支 too (Bill Gates' 年干乙 is a 傷官 in a 從殺格). 從兒 also needs a 食傷 天干 and a 財
//       anywhere (「天干有食傷、全局要財星」).
//     · 從勢: 極弱 and the 月支 is one of 財／官殺／食傷, but none of the three above formed
//       (「財星、或官殺、或食傷全局非最旺」).
import { STEM_EL, BRANCH_EL, natalHeHua } from "./yongShen";
import { SAN_HE, SAN_HUI } from "./branchRelations";


type PosKey = "年" | "月" | "日" | "時";
interface Chart4 { year: string; month: string; day: string; hour: string }
type Rel = "比劫" | "印" | "食傷" | "財" | "官殺";

const NEXT: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" }; // 生
const CTRL: Record<string, string> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" }; // 克
const PREV: Record<string, string> = Object.fromEntries(Object.entries(NEXT).map(([k, v]) => [v, k]));
const CTRL_BY: Record<string, string> = Object.fromEntries(Object.entries(CTRL).map(([k, v]) => [v, k]));

/** The element that stands in relation `r` to the day-master element `dm`. */
export function relElement(r: Rel, dm: string): string {
  return r === "比劫" ? dm : r === "印" ? PREV[dm] : r === "食傷" ? NEXT[dm] : r === "財" ? CTRL[dm] : CTRL_BY[dm];
}
function relOf(el: string, dm: string): Rel {
  return el === dm ? "比劫" : el === PREV[dm] ? "印" : el === NEXT[dm] ? "食傷" : el === CTRL[dm] ? "財" : "官殺";
}
const REL_GODS: Record<Rel, string[]> = {
  比劫: ["比肩", "劫財"], 印: ["正印", "偏印"], 食傷: ["食神", "傷官"], 財: ["正財", "偏財"], 官殺: ["正官", "七殺"],
};

const ZHUAN_WANG: Record<string, { name: string; months: string; plain: string }> = {
  木: { name: "曲直格", months: "寅卯", plain: "木" },
  火: { name: "炎上格", months: "巳午", plain: "火" },
  土: { name: "稼穡格", months: "辰戌丑未", plain: "土" },
  金: { name: "從革格", months: "申酉", plain: "金" },
  水: { name: "潤下格", months: "亥子", plain: "水" },
};

export interface SpecialPattern {
  family: "專旺格" | "從弱格";
  name: string; // 從革格, 從財格 …
  /** Everyday label, e.g. 「從強（全盤金氣）」. */
  short: string;
  /** 用神 then 喜神, as elements (first = 首選). */
  usefulElements: string[];
  usefulGods: string[];
  /** 忌神 per the table, as elements. */
  avoidElements: string[];
  /** Why it matched, one line per condition (technical — admin/「術語」 lines only). */
  reasons: string[];
}

export function detectSpecialPattern(c: Chart4): SpecialPattern | null {
  const gz: Record<PosKey, string> = { 年: c.year, 月: c.month, 日: c.day, 時: c.hour };
  const hua = natalHeHua(c, { banHeOnTaken: true }); // owner: 化 counts fully here (see yongShen.ts)
  const dm = STEM_EL[gz["日"][0]];
  const stemEl = (p: PosKey) => hua.stems[p] ?? STEM_EL[gz[p][0]];
  const branchEl = (p: PosKey) => hua.branches[p] ?? BRANCH_EL[gz[p][1]];
  const otherStems = (["年", "月", "時"] as PosKey[]).map((p) => relOf(stemEl(p), dm));
  const branchPos: PosKey[] = ["年", "月", "日", "時"];
  const branches = branchPos.map((p) => relOf(branchEl(p), dm));
  const seven = [...otherStems, ...branches];
  const huaLine = hua.notes.length
    ? `合化：${hua.notes.map((n) => `${n.chars}${n.kind}化${n.element}`).join("、")}（化後按新五行計）`
    : null;
  const withHua = (r: string[]) => (huaLine ? [huaLine, ...r] : r);
  const count = (xs: Rel[], r: Rel) => xs.filter((x) => x === r).length;
  const monthBranch = gz["月"][1];

  // ---- 專旺格 (p.89)
  const zw = ZHUAN_WANG[dm];
  // A full 三會/三合 of the 日主 element that includes the 月支 (see the header note).
  const monthGroup = [...SAN_HUI, ...SAN_HE].find((g) => g.element === dm && g.group.includes(monthBranch) &&
    [...g.group].every((ch) => branchPos.some((p) => gz[p][1] === ch)));
  if (zw.months.includes(monthBranch) || monthGroup) {
    const zwBranches = branchPos.map((p, i) => (monthGroup?.group.includes(gz[p][1]) ? "比劫" : branches[i]));
    const zwSeven = [...otherStems, ...zwBranches];
    const support = zwSeven.filter((r) => r === "比劫" || r === "印").length;
    const sameBranches = count(zwBranches, "比劫");
    if (support >= 6 && count(zwSeven, "官殺") === 0 && sameBranches >= 2) {
      return {
        family: "專旺格", name: zw.name, short: `從強（全盤${zw.plain}氣）`,
        usefulElements: [dm, PREV[dm]], usefulGods: [...REL_GODS.比劫, ...REL_GODS.印], avoidElements: [CTRL_BY[dm]],
        reasons: withHua([
          `日主${gz["日"][0]}${dm}，生於${monthBranch}月${monthGroup && !zw.months.includes(monthBranch) ? `（月支在${monthGroup.group}${dm}局中）` : ""}`,
          `其餘七字中 ${support} 個生扶日主（比劫／印），沒有官殺`,
          `地支有 ${sameBranches} 個${dm}`,
        ]),
      };
    }
  }

  // ---- 從弱格 (p.92)
  const rootless = branches.every((r) => r !== "比劫" && r !== "印");
  const stemSupport = otherStems.filter((r) => r === "比劫" || r === "印").length;
  const monthRel = branches[1];
  if (!rootless || stemSupport > 1 || !["財", "官殺", "食傷"].includes(monthRel)) return null;
  const noneOf = branches; // where the table's 「無X」 is checked (假從, see the header)
  const base = [`日主${gz["日"][0]}${dm}地支無根（地支沒有比劫、印），天干生扶 ${stemSupport} 個${stemSupport ? "（無根，屬假從）" : ""}`, `月支${monthBranch}為${monthRel}`];
  if (monthRel === "財" && count(branches, "財") >= 3) {
    return {
      family: "從弱格", name: "從財格", short: "從弱（順從財星）",
      usefulElements: [relElement("財", dm), relElement("食傷", dm)], usefulGods: [...REL_GODS.財, ...REL_GODS.食傷],
      avoidElements: [dm, PREV[dm]], reasons: withHua([...base, `地支 ${count(branches, "財")} 個財星`]),
    };
  }
  if (monthRel === "官殺" && count(branches, "官殺") >= 3 && count(noneOf, "食傷") === 0) {
    return {
      family: "從弱格", name: "從殺格", short: "從弱（順從官殺）",
      usefulElements: [relElement("官殺", dm), relElement("財", dm)], usefulGods: [...REL_GODS.官殺, ...REL_GODS.財],
      avoidElements: [dm, PREV[dm]], reasons: withHua([...base, `地支 ${count(branches, "官殺")} 個官殺，沒有食傷`]),
    };
  }
  if (monthRel === "食傷" && count(branches, "食傷") >= 3 && otherStems.includes("食傷") && seven.includes("財") && count(noneOf, "官殺") === 0) {
    return {
      family: "從弱格", name: "從兒格", short: "從弱（順從食傷）",
      usefulElements: [relElement("食傷", dm), dm, relElement("財", dm)], usefulGods: [...REL_GODS.食傷, ...REL_GODS.比劫, ...REL_GODS.財],
      avoidElements: [relElement("官殺", dm), PREV[dm]], reasons: withHua([...base, `地支 ${count(branches, "食傷")} 個食傷，天干透食傷，局中有財`]),
    };
  }
  // 從勢: rank 財／官殺／食傷 by how many of the seven characters they hold (ties in the table's order).
  const order: Rel[] = (["財", "官殺", "食傷"] as Rel[]).sort((a, b) => count(seven, b) - count(seven, a));
  return {
    family: "從弱格", name: "從勢格", short: "從弱（順從大勢）",
    usefulElements: order.map((r) => relElement(r, dm)), usefulGods: order.flatMap((r) => REL_GODS[r]),
    avoidElements: [dm, PREV[dm]], reasons: withHua([...base, `財、官殺、食傷混雜，沒有單一最旺：${order.map((r) => `${r}${count(seven, r)}`).join("、")}`]),
  };
}

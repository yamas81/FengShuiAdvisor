// 流年總覽 — the 「对我来说」 card and the AI 白話解讀 (owner 2026-12-26).
//
// Owner rulings 2026-12-26:
//   - 世界局勢 / 經濟 / 投資方向 / 個人發展: AI + course content. The model gets the computed year facts plus course
//     excerpts retrieved for 九運 trends and the teacher's 「赤馬紅羊」 remarks (2026-27: 政局、時局、經濟不穩, but 「財富大交替
//     的時代，每個時代都有機會」). The course has nothing specific on 2027, so the model must say when it reasons from the
//     year's 五行 rather than from the excerpts, give no prices, dates or named stocks, and end with a 「僅供參考」 line.
//   - 春牛圖 / 芒神, 地母經, 六畜・耕種 (幾龍治水…): the course doesn't explain them; the AI explains them in plain words,
//     labelled as an AI explanation of traditional sayings.
//   - 「对我来说」: computed facts only (personYear), with an optional AI explanation of those facts.
// AI output is non-fatal: a model failure returns an error message only.
import type { Context } from "hono";
import type { Bindings } from "../types";
import type { AuthedUser } from "../lib/authMiddleware";
import { yearOverview, type YearOverview } from "../lib/yearOverview";
import { currentLiuNianYear } from "../lib/liuNian";
import { personYear, type PersonYear } from "../lib/personContext";
import { generateWithQwen, retrieveChunks, type RetrievedChunk } from "../lib/ragGenerate";
import { memberBirthOrder } from "../lib/baziChart";
import { ENGLISH_ANSWER, L, langOf } from "../lib/lang";

type Part = "world" | "folk" | "personal";
const PARTS: Part[] = ["world", "folk", "personal"];

interface MemberRow { id: number; name: string; birth_datetime: string; is_male: number; is_twin_second: number; birth_order: number | null }
export async function loadSelfOrMember(c: Context<{ Bindings: Bindings }>, memberId: number) {
  const user = c.get("user" as never) as AuthedUser;
  const m = await c.env.DB.prepare("SELECT id, name, birth_datetime, is_male, is_twin_second, birth_order FROM family_members WHERE id = ? AND user_id = ?")
    .bind(memberId, user.id)
    .first<MemberRow>();
  return m ? { name: m.name, birthDatetime: m.birth_datetime, isMale: !!m.is_male, birthOrder: memberBirthOrder(m) } : null;
}

const PALACE_DIR: Record<string, string> = { 坎: "北", 艮: "東北", 震: "東", 巽: "東南", 離: "南", 坤: "西南", 兌: "西", 乾: "西北" };

export function yearFacts(o: YearOverview): string[] {
  const fs = o.flyingStars;
  const n = o.chunNiu;
  return [
    `${o.year}年 ${o.yearGz}（${o.animal}年），納音${o.naYin}；立春 ${o.liChun}，立春八字 ${o.liChunChart.year} ${o.liChunChart.month} ${o.liChunChart.day} ${o.liChunChart.hour}`,
    `天干${o.yearGz[0]}、地支${o.yearGz[1]}；九運（2024–2043）當旺的是九紫離火`,
    `年大利${o.daLi}、不利${o.buLi}方；太歲在${o.taiSui.dir}（${o.taiSui.branch}），歲破在${o.suiPo.dir}（${o.suiPo.branch}），三煞在${o.sanSha.dir}方，戊己都天在${o.wuJiDuTian.dir}`,
    `流年飛星：中宮${fs.centerName}；${Object.entries(fs.palaces).map(([p, s]) => `${PALACE_DIR[p]}${s.name}`).join("、")}`,
    `五運六氣：${o.yunQi.ji}，歲${o.yunQi.element}${o.yunQi.excess ? "太過" : "不及"}，${o.yunQi.strong}氣偏旺；${o.yunQi.siTian}司天（上半年），${o.yunQi.zaiQuan}在泉（下半年）`,
    `重太歲的出生年柱：${o.zhongTaiSui.map((z) => `${z.ganzhi}（${z.years.join("、")}）`).join("、")}`,
    `節令：${o.dates.map((d) => `${d.name}${d.date.slice(5)}`).join("、")}；${o.almanac.join("、")}`,
    `春牛：牛頭${n.niu.head}、身${n.niu.body}、腹${n.niu.belly}、角耳尾${n.niu.hornEarTail}、脛${n.niu.shin}、蹄${n.niu.hoof}；${n.niu.tail}、${n.niu.mouth}；${n.niu.rope}；${n.niu.board}`,
    `芒神：${n.mangShen.age}，${n.mangShen.clothes}，${n.mangShen.hair}${n.mangShen.anEr ? `，${n.mangShen.anEr}` : ""}，${n.mangShen.shoes}，${n.mangShen.place}；${n.mangShen.whip}`,
    o.diMuJing ? `地母經：${o.diMuJing.poem.join("")} 卜曰：${o.diMuJing.bu.join("")}` : "地母經：本年未收錄",
  ];
}

export function personFacts(me: PersonYear): string[] {
  return [
    `稱呼：${me.name}；${me.guaName}`,
    `${me.year}年流年 ${me.yearGz}：天干${me.yearGz[0]}（${me.stemEl}）是他的${me.yearGod}，${me.stemUseful ? "屬用神" : "不屬用神"}；地支${me.yearGz[1]}（${me.branchEl}）${me.branchUseful ? "屬用神" : "不屬用神"}`,
    `用神五行：${me.useful.join("、") || "無"}（顏色：${me.colours.join("、")}）`,
    `太歲：${me.hits.length ? me.hits.map((h) => `${h.level}（${h.pillar}柱・${h.area}，${h.kind}）`).join("、") : "今年沒有犯太歲"}`,
    `吉方今年的飛星：${me.goodDirs.map((d) => `${d.dir}${d.label}・${d.star}`).join("、")}`,
    `凶方今年的飛星：${me.badDirs.map((d) => `${d.dir}${d.label}・${d.star}`).join("、")}`,
    `奇門命宮（${me.qimen.name}宮）在今年流年盤上：${me.qimen.year.star}、${me.qimen.year.door}門、${me.qimen.year.god}（命盤原本是 ${me.qimen.natal.star}、${me.qimen.natal.door}門、${me.qimen.natal.god}）`,
    `今年引動（特別有感應）的八宅方位：${[...me.goodDirs, ...me.badDirs].filter((d) => d.active).map((d) => `${d.dir}${d.label}`).join("、") || "無"}（吉方今年好處更明顯，凶方今年麻煩更明顯）`,
  ];
}

const COMMON = `
共同規則：
- 「年份資料」是已經算好的唯一答案，不可更改、增加或推算新的干支、方位、星曜、日期。
- 不要提到「軟件」「系統」「計算結果」「讲义」「課程」「老師」或任何書名、頁碼、資料編號。
- 使用繁體中文，語氣平實、正面，不要製造恐慌。分 3 至 5 個小標題（可加 emoji），全文約 700 字。`;

const WORLD_PROMPT = `你是一位用大白話講解流年的風水命理解說員，對象是一般人。
使用者會給你「年份資料」和幾段「參考內容」（風水命理課程對九運趨勢、這兩年時局的說法）。請寫這一年的白話解讀，依序包括：
① 世界局勢　② 經濟發展　③ 投資方向　④ 個人發展（一般人今年怎樣做比較好）。
要求：
- 先根據參考內容；參考內容沒有直接講到這一年時，要明說「從今年的五行和九運來看」，用年份資料裡的五行生剋、九運離火、飛星來聯想，不可假裝是有人預言過。
- 只講方向和趨勢，不可說具體價格、指數、日期、公司或股票名稱，不可保證結果。
- 最後一行固定寫：「以上是從流年五行和九運趨勢的聯想，僅供參考，不是投資建議。」${COMMON}`;

const FOLK_PROMPT = `你是一位用大白話講解傳統通書的解說員，對象是一般人。
使用者會給你「年份資料」，裡面有這一年的春牛圖、芒神、地母經、幾龍治水・幾牛耕田・幾日得金、伏天和霉雨日子、五運六氣。
請用白話說明：① 春牛各部位顏色與五行的關係、芒神的打扮和站位，傳統上代表這一年的什麼（農事早晚、雨水、年景）；
② 地母經詩句逐句的白話意思和它對收成、六畜、民生的說法；③ 幾龍治水、幾牛耕田、幾日得金的傳統說法；④ 五運六氣對今年天氣和健康的提醒。
- 這些都是傳統的說法，要用「傳統上認為」「民間說法」來講，不要說成一定會發生。
- 不知道的傳統含義不要亂編；不確定時就只解釋字面意思。
- 最後一行固定寫：「以上是對傳統通書說法的白話解釋，僅供參考。」${COMMON}`;

const PERSONAL_PROMPT = `你是一位親切的命理解說員。使用者會給你「年份資料」和「個人資料」（都已經算好）。
請用白話說明這一年對這個人代表什麼：流年天干地支和他用神的關係、犯不犯太歲和要注意的生活範疇、他的吉方今年飛到什麼星（哪個方位今年特別好用、哪個要小心）、哪些八宅方位今年被引動（特別有感應）、適合的顏色。
- 只能用個人資料和年份資料裡的事實，不可推算新的東西，不要預言具體事件或日期，不給醫療、投資、法律的確定建議。
- 直接對他說「你今年……」。最後一行以「一句話總結：」開頭。${COMMON}`;

export async function handleYearReading(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ year?: number; part?: string; member_id?: number }>();
  const year = body.year ?? currentLiuNianYear();
  if (!Number.isInteger(year) || year < 1925 || year > 2099) return c.json({ error: "year must be 1925-2099" }, 400);
  if (!PARTS.includes(body.part as Part)) return c.json({ error: "part must be world | folk | personal" }, 400);
  const o = yearOverview(year);
  const facts = yearFacts(o);
  let system = FOLK_PROMPT;
  let user = `年份資料：\n${facts.join("\n")}`;
  let citations: RetrievedChunk[] = [];

  if (body.part === "personal") {
    const p = Number.isInteger(body.member_id) ? await loadSelfOrMember(c, body.member_id!) : null;
    if (!p) return c.json({ error: "member not found" }, 404);
    system = PERSONAL_PROMPT;
    user += `\n\n個人資料：\n${personFacts(personYear(p, year)).join("\n")}`;
  } else if (body.part === "world") {
    system = WORLD_PROMPT;
    const queries = ["九运 离火 趋势 行业 财富 机会", "赤马红羊 时局 经济 不稳 财富大交替", `${o.yearGz}年 流年 运势 经济`];
    const seen = new Set<string>();
    for (const q of queries) {
      try {
        for (const ch of await retrieveChunks(c, q)) if (!seen.has(ch.id) && seen.size < 10) (seen.add(ch.id), citations.push(ch));
      } catch {
        // retrieval failure: answer from the year facts alone
      }
    }
    user += `\n\n參考內容：\n${citations.map((ch, i) => `[${i + 1}] ${ch.content.slice(0, 900)}`).join("\n\n") || "（無）"}`;
  }

  try {
    const text = await generateWithQwen(c, system + (langOf(c) === "en" ? ENGLISH_ANSWER + " Length: about 400-500 English words." : ""), user, 2200);
    if (!text.trim()) throw new Error("empty");
    return c.json({
      year,
      part: body.part,
      text,
      // Course · program · page of the excerpts used (a source line: admin-only once roles exist).
      citations: citations.map((ch) => ({ course: ch.course, program: ch.program, locator: ch.locator })),
    });
  } catch {
    return c.json({ error: "白話解讀暫時無法產生，請稍後再試。" }, 502);
  }
}

/** 流年總覽 「对我来说」: computed card for one member (no AI). */
export async function handleYearPerson(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ year?: number; member_id?: number }>();
  const year = body.year ?? currentLiuNianYear();
  if (!Number.isInteger(year) || year < 1925 || year > 2099) return c.json({ error: "year must be 1925-2099" }, 400);
  const p = Number.isInteger(body.member_id) ? await loadSelfOrMember(c, body.member_id!) : null;
  if (!p) return c.json({ error: "member not found" }, 404);
  return c.json(personYear(p, year));
}

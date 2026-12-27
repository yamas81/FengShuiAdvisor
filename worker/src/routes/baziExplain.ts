// 「AI 詳解」 — friendly, plain-language explanation of results the portal has ALREADY calculated.
//
// Owner requirement (2026-12-05): the AI only explains; it must not change, add to, or second-guess
// any result. Every calculation stays in the 讲义-based code (calculateDayMasterStrength, yongShen.ts,
// branchRelations.ts …). This handler recomputes the chart server-side (the client's numbers are
// never trusted or forwarded), turns the results into a fact sheet, and asks the model to explain
// exactly those facts. No 讲义 text is sent to the model — only computed results (constraint #2).
// Non-fatal like the other AI narratives: a model failure returns an error message, nothing else.
import type { Context } from "hono";
import type { Bindings } from "../types";
import { calculateBaziChart, birthOrderOf } from "../lib/baziChart";
import { calculateDayMasterStrength } from "../lib/baziComprehensive";
import { calculateGroupRelations, calculateAdjacentPillarRelations, calculateOtherPillarRelations } from "../lib/adjacentPillarRelations";
import { wuxingDistribution, analyzeYear, analyzeLuck } from "../lib/yearAnalysis";
import { calculateLuckCycles } from "../lib/luckCycles";
import { ganzhiBirthYear, luckForYear, yearAtAge, xuAge } from "../lib/ages";
import { taiSuiHits, taiSuiLabels } from "../lib/taiSui";
import { Solar } from "lunar-javascript";
import { generateWithQwen } from "../lib/ragGenerate";
import { personalityTypes } from "../lib/wuxingScore";
import { CAREER_ARCHETYPE_BY_GOD } from "../lib/wealthBazi";
import { ENGLISH_ANSWER, L, langOf } from "../lib/lang";

// Owner (2026-12-05): 白話詳解 is offered per page SECTION (① 我是誰 / ② 時機 / ③ 人生各領域), explaining
// everything shown in that section. The single-topic modes are kept for the API but unused by the portal.
type Topic = "yongshen" | "wealth" | "groups" | "year" | "luck" | "personality" | "section1" | "section2" | "section3";
const TOPICS: Topic[] = ["yongshen", "wealth", "groups", "year", "luck", "personality", "section1", "section2", "section3"];
const SECTION_DATA_MAX = 30000; // chars of the portal's already-computed section results
// Pillar → life area, same wording as the portal's 流年太岁 note.
const PILLAR_AREA: Record<string, string> = { 年: "社會、朋友、長輩", 月: "事業、同事、父母兄弟", 日: "自己與配偶", 時: "子女、下屬、投資" };

const STEM_EL: Record<string, string> = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
const BRANCH_EL: Record<string, string> = { 子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火", 午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水" };
const GEN: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CTRL: Record<string, string> = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" };
const keyOf = (m: Record<string, string>, v: string) => Object.keys(m).find((k) => m[k] === v)!;

const systemPrompt = (length: string) => `你是一位親切的八字解說員，對象是不懂命理的一般人。
使用者會給你一份「計算結果」，那是已經確定的唯一答案。你的工作只是用白話把這些結果「為什麼這樣」「代表什麼」解釋清楚。

必須遵守：
1. 絕對不可更改、增加、刪除或質疑任何結論（身強身弱、用神與其先後次序、合化或不化、財富五行、五行比例等）。結果怎麼寫，你就照著解釋。
2. 不可自行引入其他流派或書本的規則與條件（例如自己判斷「要透干才化」「要某月才化」），也不可另外推算用神。若計算結果沒給原因，就只解釋它代表的意義，不要編原因。
3. 可以用五行生剋（木生火、金剋木等）幫助說明，但結論必須與計算結果一致。
4. 不要提到「軟件」「系統」「程式」「計算結果」「讲义」「課程」「老師」或任何書名、頁碼，也不要提到資料裡的英文欄位名稱。直接對使用者說「你的八字……」。
5. 不要推算新的干支、大運、流年，不要預言具體事件或日期，不要給醫療、投資、法律的確定建議。
6. 使用繁體中文。分 2 至 6 個小標題（每個小標題前可加一個 emoji），多用生活化的比喻，語氣溫和正面。最後一行以「一句話總結：」開頭。全文約 ${length} 字。
7. 重點不是解釋術語的定義，而是說明這些結果「對這個人的八字代表什麼」、在生活上意味著什麼。非用術語不可時，緊接著用一句白話說明。`;

const POS_NAME: Record<string, string> = { 年: "年柱", 月: "月柱", 日: "日柱", 時: "時柱" };

export async function handleBaziExplain(c: Context<{ Bindings: Bindings }>) {
  const body = await c.req.json<{ birth_datetime?: string; is_male?: boolean; twin_second?: boolean; birth_order?: number; topic?: string; year?: number; data?: unknown; luck_ganzhi?: string }>();
  if (!body.birth_datetime || typeof body.is_male !== "boolean" || !TOPICS.includes(body.topic as Topic)) {
    return c.json({ error: "birth_datetime, is_male and topic (yongshen | wealth | groups | year) are required" }, 400);
  }
  if ((body.topic === "year" || body.topic === "section2") && !(Number.isInteger(body.year) && body.year! >= 1900 && body.year! <= 2200)) {
    return c.json({ error: "year is required for topic=year" }, 400);
  }
  const birthDt = new Date(body.birth_datetime);
  if (Number.isNaN(birthDt.getTime())) return c.json({ error: "invalid birth_datetime" }, 400);
  const topic = body.topic as Topic;
  const isSection = topic.startsWith("section");

  const chart = calculateBaziChart(birthDt, { birthOrder: birthOrderOf(body) });
  const st = calculateDayMasterStrength(chart);
  const dm = chart.day.stem;
  const dmEl = STEM_EL[dm];
  const pillars = (["year", "month", "day", "hour"] as const).map((k, i) => {
    const p = chart[k];
    return `${"年月日時"[i]}柱 ${p.stem}${p.branch}（天干${p.stem}=${STEM_EL[p.stem]}・${p.stemTenGod}；地支${p.branch}=${BRANCH_EL[p.branch]}）`;
  });
  const dist = wuxingDistribution(chart).map((w) => `${w.element}${w.percent}%`).join("、");
  const roles = `五行與日主的關係：${dmEl}＝比劫（自己、同伴、競爭者）；${keyOf(GEN, dmEl)}＝印（生我：靠山、學習）；${GEN[dmEl]}＝食傷（我生：才華、輸出）；${CTRL[dmEl]}＝財（我剋：錢財）；${keyOf(CTRL, dmEl)}＝官殺（剋我：規範、壓力、事業地位）`;
  const counted = st.breakdown.filter((b) => b.counted).map((b) => `${b.position}${b.god}`).join("、") || "無";
  const groups = calculateGroupRelations(chart).map((g) => {
    const hua = g.type !== "三刑全" && st.heHua.some((n) => n.level === "地支" && [...n.chars].sort().join("") === [...g.chars].sort().join(""));
    const huaText = g.type === "三刑全" ? "" : hua ? "；已合化，該五行力量加大並影響用神" : "；成局但不合化，五行屬性與用神判斷不變（各字仍按原本五行計算）";
    return `${g.detail}（位置：${g.positions.join("、")}${huaText}）`;
  });
  const heHua = st.heHua.map((n) => `${n.chars}${n.kind}化${n.element}（${n.positions.join("、")}）`);
  const rels = [...calculateAdjacentPillarRelations(chart), ...calculateOtherPillarRelations(chart)]
    .map((r) => {
      // A natal 合 only 化 when the 讲义 condition holds (st.heHua); say so, or the model assumes it 化s.
      const isHe = r.type === "天干合" || r.type === "地支六合";
      const huaDone = isHe && st.heHua.some((n) => [...n.chars].sort().join("") === [...r.detail.slice(0, 2)].sort().join(""));
      return `${r.pillars.split("").map((p) => POS_NAME[p] ?? p).join("與")}：${r.detail}${isHe ? (huaDone ? "（已合化）" : "（合而不化，五行不變）") : ""}`;
    });

  const facts: string[] = [
    `八字：${pillars.join("；")}`,
    `日主（代表本人）：${dm}${dmEl}；出生月令：${chart.month.branch}`,
    roles,
    st.specialPattern
      ? `格局強弱：屬於特殊格局「${st.specialPattern.name}」（${st.specialPattern.short}）。原因：${st.specialPattern.reasons.join("；")}。特殊格局要順著這股最強的力量走，不能用一般「身強就洩、身弱就補」的方法，所以用神以此為準`
      : `身強身弱：${st.category}（日主分數 ${st.score} 分，滿分 8，大於 4 為身強；幫身的位置：${counted}）`,
    `五行分配：${dist}`,
  ];
  if (topic === "yongshen" || topic === "wealth" || isSection) {
    facts.push(`天干用神（依先後次序）：${st.usefulElementsByStem.join("＞") || "無"}`);
    facts.push(`地支用神（依先後次序）：${st.usefulElementsByBranch.join("＞") || "無"}`);
    const all = new Set([...st.usefulElementsByStem, ...st.usefulElementsByBranch]);
    const ji = st.specialPattern ? st.specialPattern.avoidElements : ["木", "火", "土", "金", "水"].filter((e) => !all.has(e));
    facts.push(`不屬於用神的五行（忌神，不宜加強）：${ji.join("、") || "無"}`);
    if (heHua.length) facts.push(`本命合化：${heHua.join("、")}`);
  }
  if (topic === "wealth" || topic === "section1" || topic === "section3") {
    const wealthEl = CTRL[dmEl];
    const isUseful = st.usefulElementsByStem.includes(wealthEl) || st.usefulElementsByBranch.includes(wealthEl);
    const en = st.energies;
    facts.push(`財富能量：${en.wealth.element}（${en.wealth.family}）。${en.wealth.family === "比劫" ? "這個八字取身弱一方的用神，求財主要靠合作夥伴、朋友、同行一起做，而不是一個人硬拼" : "這個八字取身強一方的用神，求財靠發揮自己的力量去開拓、經營"}。本命固定，不隨流年改變。`);
    facts.push(`貴家康能量（貴人、家庭、健康）：${en.guiJiaKang.element}（${en.guiJiaKang.family}）。${en.guiJiaKang.family === "印星" ? "貴人、家庭和健康主要來自長輩、學習和身邊的支持" : "貴人、家庭和健康來自發揮才華、表達和付出"}。`);
    facts.push(`財星（日主${dmEl}所剋的五行）：${wealthEl}，${isUseful ? "屬於用神" : "不屬於用神"}。財星是「錢本身」（正財穩定收入、偏財機會財），財富能量是「怎樣去求財」，兩者不一定相同。`);
  }
  if (topic === "groups" || topic === "section1") {
    facts.push(`全局組合：${groups.join("；") || "無"}`);
    facts.push(`柱與柱之間的關係：${rels.join("；") || "無"}`);
    if (heHua.length) facts.push(`本命合化：${heHua.join("、")}`);
    facts.push(`天干用神：${st.usefulElementsByStem.join("＞") || "無"}；地支用神：${st.usefulElementsByBranch.join("＞") || "無"}`);
  }

  if (topic === "year" || topic === "section2") {
    // Same computation as handleLuckCycles' taiSuiByYear (tools.ts) — recomputed, not taken from the client.
    const year = body.year!;
    const natal = { year: chart.year.stem + chart.year.branch, month: chart.month.stem + chart.month.branch, day: chart.day.stem + chart.day.branch, hour: chart.hour.stem + chart.hour.branch };
    const gz = Solar.fromYmdHms(year, 6, 15, 12, 0, 0).getLunar().getEightChar().getYear();
    const { hits } = taiSuiHits(year, natal);
    const lcY = luckForYear(calculateLuckCycles(birthDt, body.is_male, 10, { birthOrder: birthOrderOf(body) }).pillars, year);
    const lc = lcY?.pillar;
    const a = analyzeYear(chart, st, gz, lcY ? { ganzhi: lcY.pillar.ganzhi, stemHalf: lcY.stemHalf } : null, hits.length, "always", body.is_male);
    if (!isSection) facts.push(`天干用神：${st.usefulElementsByStem.join("＞") || "無"}；地支用神：${st.usefulElementsByBranch.join("＞") || "無"}`);
    const ye = a.yearElements;
    const huaNote = (ch: string, plain: string, after: string) => (plain === after ? `${ch}=${plain}` : `${ch}本屬${plain}，這年因相合而化為${after}（按${after}看待）`);
    facts.push(`分析年份：${year}年（流年干支 ${gz}：天干${huaNote(gz[0], STEM_EL[gz[0]], ye.stem)}；地支${huaNote(gz[1], BRANCH_EL[gz[1]], ye.branch)}）${lc ? `；當時大運 ${lc.ganzhi}` : ""}`);
    const fav = (el: string) => (st.usefulElementsByStem.includes(el) || st.usefulElementsByBranch.includes(el) ? "用神（有利）" : "忌神（不利）");
    facts.push(`這年天干（按${ye.stem}）屬${fav(ye.stem)}；地支（按${ye.branch}）屬${fav(ye.branch)}`);
    facts.push(`太歲：${taiSuiLabels(hits).join("、") || "無太歲交涉"}`);
    facts.push(`健康提醒：${a.health.map((h) => `${h.name}（${h.detail}）`).join("；") || "無"}`);
    facts.push(`血光提醒：${a.bloodLight.join("、") || "無"}`);
    facts.push(`六親：${a.liuQin.join("、") || "無"}（父母兄弟看月柱、夫妻看日支、子女看時柱；「被合」＝有牽連或合作，「被沖」＝變動分離，「被刑」＝摩擦糾紛，「被害」＝暗中不和，「被剋」＝受壓辛苦）`);
    facts.push(`與本命四柱的互動：${a.relations.join("、") || "無"}（年柱＝${PILLAR_AREA.年}，月柱＝${PILLAR_AREA.月}，日柱＝${PILLAR_AREA.日}，時柱＝${PILLAR_AREA.時}）`);
    if (a.groups.length) facts.push(`這年形成的組合：${a.groups.join("、")}`);
    facts.push(`這年遇到的神煞：${a.shensha.join("、") || "無"}`);
  }

  // 五行人格 (owner 2026-12-23): the five scores (owner's sheet rule, wuxingScore.ts) and, for each 十神, the course's
  // traits from the 事業宮才能 table (wealthBazi.ts CAREER_ARCHETYPE_BY_GOD), so the model explains from computed facts.
  if (topic === "personality") {
    const pt = personalityTypes(chart);
    facts.push(`五行人格分數（五型合計 8 分）：${pt.map((t) => `${t.type} ${t.score} 分（${t.gods.map((g) => `${g.god} ${g.score}`).join("＋")}）`).join("；")}`);
    const top = Math.max(...pt.map((t) => t.score)), low = Math.min(...pt.map((t) => t.score));
    facts.push(`最突出：${pt.filter((t) => t.score === top).map((t) => t.type).join("、")}；最弱：${pt.filter((t) => t.score === low).map((t) => t.type).join("、")}`);
    facts.push(`各十神的特質：${Object.entries(CAREER_ARCHETYPE_BY_GOD).map(([g, a]) => `${g}＝${a.archetype}（${a.traits}；擅長${a.valueFocus}）`).join("；")}`);
  }

  if (topic === "luck") {
    // One 大運, recomputed here (the client only says which one).
    const gzBirthYear = ganzhiBirthYear(birthDt);
    const lc = calculateLuckCycles(birthDt, body.is_male, 8, { birthOrder: birthOrderOf(body) }).pillars.find((p) => p.ganzhi === body.luck_ganzhi);
    if (!lc) return c.json({ error: "luck_ganzhi is not one of this chart's 大運" }, 400);
    const y0 = lc.startYear;
    const la = analyzeLuck(chart, st, lc.ganzhi);
    const halfText = (h: typeof la.stem, label: string, from: number) =>
      `${label}（${from}–${from + 4}年，${h.char}）：${h.hua ? `${h.char}本屬${h.plainElement}，${h.hua}，所以按${h.element}看；` : `屬${h.element}；`}十神為${h.tenGod}；對你${h.favourable ? "有利（用神）" : "不利（忌神）"}`;
    facts.push(`天干用神：${st.usefulElementsByStem.join("＞") || "無"}；地支用神：${st.usefulElementsByBranch.join("＞") || "無"}`);
    facts.push(`大運：${lc.ganzhi}，${y0}–${y0 + 9}年（虛歲${xuAge(y0, gzBirthYear)}–${xuAge(y0 + 9, gzBirthYear)}歲）。大運十年中，天干管前五年，地支管後五年。`);
    facts.push(halfText(la.stem, "前五年", y0));
    facts.push(halfText(la.branch, "後五年", y0 + 5));
    facts.push(`十神運的意義：比肩運＝加強人脈；劫財運＝擴展圈子；食神運＝發揮才能；傷官運＝創新改革；正官運＝管理執行；七殺運＝開創行動；正財運＝理財管理；偏財運＝企劃商機；正印運＝進修學習；偏印運＝研究專業。若該十神對你不利，常見的負面情況：比肩＝破財、小人；劫財＝破財、桃花；食神＝沉迷、無能；傷官＝官非、是非；正官＝壓力、小是非；七殺＝官非、意外；正財＝破財、損名聲；偏財＝酒色、破大財；正印＝損名聲、憂鬱；偏印＝憂鬱、孤僻。`);
    facts.push(`六親：${la.liuQin.join("、") || "無"}（父母兄弟看月柱、夫妻看日支、子女看時柱；「被合」＝牽連或合作，「被沖」＝變動分離，「被刑」＝摩擦糾紛，「被害」＝暗中不和，「被剋」＝受壓辛苦）`);
    facts.push(`與本命四柱的互動：${la.relations.join("、") || "無"}（年柱＝${PILLAR_AREA.年}，月柱＝${PILLAR_AREA.月}，日柱＝${PILLAR_AREA.日}，時柱＝${PILLAR_AREA.時}）`);
    if (la.groups.length) facts.push(`這個大運形成的組合：${la.groups.join("、")}`);
    if (la.shakes) facts.push("這個大運同時沖動本命四柱（四柱搖動），十年間變動較多、健康要多留意。");
  }

  const question: Record<Topic, string> = {
    luck: "請用白話解釋：這個十年大運整體是怎樣的運勢，前五年和後五年各適合做什麼、要小心什麼，家人關係與生活哪些方面會受影響，以及可以怎樣把握。只解釋上面列出的內容。",
    year: "請用白話解釋：這一年整體要注意什麼（健康、安全、家人關係），哪些方面比較順，以及生活上可以怎樣做比較穩妥。只解釋上面列出的提醒，不要另外推算或預言具體事件。",
    yongshen: "請解釋：為什麼我是這個身強／身弱，用神為什麼是這些五行、為什麼是這個先後次序，以及其他五行為什麼不適合當主角；生活上可以怎樣借助用神。",
    wealth: "請解釋：我的「財富能量」、「貴家康能量」和「財星」各代表什麼、彼此有什麼不同，以及照這個八字，比較適合用什麼方式去求財。",
    section1: "這是「我是誰」部分（命局本身）。請把這部分所有結果串起來，用白話說明：我是怎樣的一個人（日主與日柱、性格、愛情／事業／財務／健康觀）、身強身弱代表什麼、用神、財富能量與貴家康能量對我意味著什麼、五行分配、柱與柱的關係和全局組合、十神格局與成敗關鍵、一生起伏的大致走向。重點是這些對我這個八字代表什麼，以及生活上可以怎樣做。",
    section2: "這是「時機」部分。請把這部分所有結果串起來，用白話說明：我的大運怎樣走、接下來幾年各年要注意什麼（太歲、健康、安全、家人）、今年的流年與各月重點，以及今年在感情婚姻、子女、事業行動、投資時機各方面的重點。資料裡 onlyIfPresent 的項目（凶局、空亡被觸動、伏吟反吟）只有在內容不是空的時候才提，空的就完全不要提到。重點是什麼時候順、什麼時候要小心，以及可以怎樣準備。不要另外推算資料以外的年份。",
    section3: "這是「人生各領域」部分，講的是一生的基本盤，不是某一年。請把這部分所有結果串起來，用白話說明：財富基因、事業才能、財庫、適合的投資類型、內心的恐懼與追求、子女宮、健康與受傷風險、貴人資源與貴人／驛馬／桃花／文昌。重點是每個領域對我代表什麼、要注意什麼、可以怎樣做。",
    personality: "請用白話解釋我的「五行人格」：五個類型（執行型、經營型、創作型、智慧型、管理型）的分數高低代表我是怎樣的人，最突出的類型是我的強項、在工作和生活上可以怎樣發揮，最弱的類型代表什麼、可以怎樣借助別人或方法去補足。每個類型的意思只根據它包含的兩個十神和上面列出的十神特質來說，不要加入資料以外的說法。",
    groups: "請解釋：我八字裡的全局組合（三合／三會／三刑等）是什麼意思、力量有多大，有沒有合化、對我有什麼影響；如有重要的柱與柱關係也簡單帶過。",
  };
  let sectionData = "";
  if (isSection && body.data !== undefined) {
    // The portal's own results for this section (the same API responses it displays, narratives stripped).
    // Only material to explain; the core facts above are recomputed here and take precedence.
    sectionData = JSON.stringify(body.data);
    if (sectionData.length > SECTION_DATA_MAX) sectionData = sectionData.slice(0, SECTION_DATA_MAX) + "…（已截斷）";
  }
  const userPrompt = `計算結果（已確定，不可更改）：\n- ${facts.join("\n- ")}` +
    (sectionData ? `\n\n這部分畫面上的其他結果（JSON，同樣已確定；若與上面重複，以上面為準）：\n${sectionData}` : "") +
    `\n\n${question[topic]}`;

  try {
    const en = langOf(c) === "en";
    const text = (await generateWithQwen(c, systemPrompt(isSection ? "900 至 1500" : "400 至 700") + (en ? ENGLISH_ANSWER + `
Length: about ${isSection ? "500-800" : "250-400"} English words.` : ""), userPrompt, isSection ? 4096 : 2048)).replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!text) return c.json({ error: L(langOf(c), "AI 暫時沒有回應，請稍後再試", "The AI didn't respond. Please try again in a moment.") }, 502);
    return c.json({ topic, text });
  } catch (err) {
    console.error("bazi-explain AI failed", err);
    return c.json({ error: L(langOf(c), "AI 詳解暫時無法使用，請稍後再試", "The plain-English explanation isn't available right now. Please try again later.") }, 502);
  }
}

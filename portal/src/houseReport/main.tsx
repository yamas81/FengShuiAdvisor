// 风水报告 page (owner 2027-01-02, preview Docs/previews/fengshui_house_report_pdf_2027-01-02.html, AI boxes added).
// 「我的房子」 「📄 生成报告」 opens house-report.html?house=ID&year=Y in a new tab (no birth data in the URL). The page loads the
// same data as 我的房子 (house, 宅盘 reading, plans, exterior catalog, this month's 好日子布局) and draws it with the page's own
// helpers (PlanStage, computeFit, roomChecks), so the report says exactly what the page says. Browser print-to-PDF, like the
// 八字报告 (iOS: 282 mm pages). 术语 lines are admin-only (membership plan): members get body.member, which hides .terms.
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "../index.css";
import "./houseReport.css";
import { zh } from "../lib/simplify";
import YearLayoutMap, { PlacementList, placements, yearCells, YEAR_MAP_TERMS } from "../components/YearLayoutMap";
import { WHY_NOTE, WHY_TERMS, whyInChinese, whyPalace } from "../lib/starWhy";
import { getUser } from "../lib/auth";
import {
  getExteriorCatalog, getHouseChart, getHouseReportAi, getMonthlyLayout, housePlanUrl, listHouses,
  type ExtBeastOpt, type ExtCombo, type ExteriorCatalog, type ExtItem, type ExtSide, type House, type HouseEnv, type HouseOverlay,
  type HousePalace, type HouseReading, type MonthlyLayout,
} from "../lib/api";
import {
  computeFit, DEFAULT_OVERLAY, FIT_ICON, FIT_WORD, GT_OTHER, GT_TEXT, gridPlaceOf, missingAt, queOf, patternPlain, PlanStage, ROOM_LABEL, roomChecks,
  roomsAt, SEAT_LABEL, seatGuoTang, seatView, spotInfo, type Fit, type Layers, type Split,
} from "../components/MyHouse";

whyInChinese();
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle("ios", isIOS);
document.documentElement.classList.remove("dark");

const z = (s: unknown) => zh(String(s ?? ""));
const DIR: Record<number, string> = { 1: "北", 2: "西南", 3: "东", 4: "东南", 5: "中", 6: "西北", 7: "西", 8: "东北", 9: "南" };
const NAME: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 5: "中", 6: "乾", 7: "兑", 8: "艮", 9: "离" };
const PAL_DEG: Record<number, number> = { 1: 0, 8: 45, 3: 90, 4: 135, 9: 180, 2: 225, 7: 270, 6: 315 };
const MT = ["子", "癸", "丑", "艮", "寅", "甲", "卯", "乙", "辰", "巽", "巳", "丙", "午", "丁", "未", "坤", "申", "庚", "酉", "辛", "戌", "乾", "亥", "壬"];
const palOfMt = (m: string) => { const d = MT.indexOf(m) * 15; return Number(Object.entries(PAL_DEG).reduce((b, [n, x]) => (Math.min(Math.abs(d - x), 360 - Math.abs(d - x)) < Math.min(Math.abs(d - PAL_DEG[+b]), 360 - Math.abs(d - PAL_DEG[+b])) ? n : b), "1")); };
const strongCls = (s: string) => (s === "旺" ? "wang" : s === "生" ? "sheng" : s === "五黃" ? "wu" : "");
const FIT_CLS: Record<Fit, string> = { ok: "ok", part: "mid", no: "no", ask: "ask" };
const TONE_CLS = { good: "ok", warn: "mid", bad: "no", info: "" } as const;
const TONE_ICON = { good: "✓", warn: "⚠", bad: "✗", info: "·" } as const;
const PLAN_LAYERS: Layers = { stars: true, year: false, sha: false, people: false, ring: true, lines: true, fix: false, dragon: false, wealth: false, gate: false, naqi: false, longmen: false, wugui: false, marks: true };
const noop = () => {};

/** PlanStage's `fade` is the picture's opacity (0 = invisible). Same strength as the 「户型图深浅」 slider on the page, but never too faint to print. */
const PLAN_OPACITY = Math.max(0.35, Number(localStorage.getItem("zgc_plan_fade") ?? 0.4) || 0.4);
interface Floor { id: number; name: string; overlay: HouseOverlay; planUrl: string | null }
interface Data { house: House; reading: HouseReading; floors: Floor[]; cat: ExteriorCatalog | null; ml: MonthlyLayout | null; split: Split }
type AiState = [string, string][] | "wait" | string;

/** pack items into pages by a rough text budget, so a long list never runs into the footer */
function paginate<T>(items: T[], weight: (t: T) => number, budget: number, firstBudget = budget): T[][] {
  const out: T[][] = [[]]; let used = 0;
  for (const it of items) {
    const w = weight(it), cap = out.length === 1 ? firstBudget : budget;
    if (used + w > cap && out[out.length - 1].length) { out.push([]); used = 0; }
    out[out.length - 1].push(it); used += w;
  }
  return out;
}

function Page({ children, cls, bare, head, no }: { children: React.ReactNode; cls?: string; bare?: boolean; head: string; no: number }) {
  return (
    <section className={"page " + (cls ?? "")}>
      {!bare && <div className="hd"><b>诸葛测 · 风水报告</b><span>{head}</span></div>}
      {children}
      {!bare && <div className="ft"><span>仅供参考，不能替代专业意见</span><span>{no}</span></div>}
    </section>
  );
}

function AiBox({ title, state }: { title: string; state: AiState }) {
  return (
    <div className="ai">
      <div className="badge">AI 白话解读 · 根据上面的计算结果写成，只解释、不另外推算</div>
      {state === "wait" ? <p className="ai-wait">{title}：AI 正在写（第一次约 30–60 秒）…</p>
        : typeof state === "string" ? <p className="err">{state}</p>
          : state.map(([h, t], i) => <div key={i}><h3>{z(h)}</h3><p>{z(t)}</p></div>)}
    </div>
  );
}

function Report({ d, aiOverview, aiSummary }: { d: Data; aiOverview: AiState; aiSummary: AiState }) {
  const { house, reading: R, floors, cat, ml, split } = d;
  const env: HouseEnv = house.overlay?.env ?? {};
  const main = floors[0];
  const P = (n: number) => R.palaces.find((x) => x.n === n) as HousePalace;
  const head = `${house.name || "我的房子"} · ${R.sit}山${R.face}向 · ${R.year} 流年版`;
  const fit = computeFit(R, main.overlay, split, env);
  const place = gridPlaceOf(R, main.overlay);
  const cells: (number | null)[] = Array(9).fill(null);
  Object.entries(place).forEach(([n, [c, r]]) => (cells[r * 3 + c] = Number(n)));
  const now = new Date();
  const generated = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  // rooms and 立极点 of every floor
  const roomRows = floors.flatMap((f) => [
    ...(f.overlay.rooms ?? []).map((r) => { const pal = spotInfo(R, f.overlay, r.x, r.y, split).palace; return { kind: "room" as const, floor: f.name, label: `${ROOM_LABEL[r.t][0]} ${ROOM_LABEL[r.t][1]}`, pal, checks: roomChecks(R, r, pal).map((c) => ({ tone: c.tone, zh: c.zh })) }; }),
    ...(f.overlay.seats ?? []).map((st) => {
      const pal = spotInfo(R, f.overlay, st.x, st.y, split).palace; const ops = f.overlay.openings ?? [];
      const mine = ops.filter((o) => o.id && st.ops.includes(o.id)).map((o) => ({ o, ...seatView(R, f.overlay, st, o) }));
      const checks: { tone: "good" | "warn" | "bad" | "info"; zh: string }[] = [];
      const p = P(pal); if (st.t === "bed" && p?.goodFor.length) checks.push({ tone: "good", zh: `对 ${p.goodFor.join("、")} 是吉方。` });
      mine.forEach((x) => checks.push({ tone: x.good ? "good" : "warn", zh: `${x.o.k === "door" ? "门" : "窗"}${x.o.out ? "（通屋外）" : "（通屋里）"}在${NAME[x.palace]} ${DIR[x.palace]}：${x.good ? "收到旺气" : "收到衰气"}` }));
      seatGuoTang(st, ops).forEach((g) => checks.push({ tone: g.kind === "龙" ? "good" : g.kind === "front" ? "info" : "warn", zh: (g.kind === "龙" || g.kind === "虎" ? GT_TEXT[st.t][g.kind] : GT_OTHER[g.kind])[0] }));
      if (!mine.length) checks.push({ tone: "info", zh: "还没选这个位置的门窗。" });
      return { kind: "seat" as const, floor: f.name, label: `◎ ${SEAT_LABEL[st.t][0]} ${SEAT_LABEL[st.t][1]}`, pal, checks };
    }),
  ]);
  const multi = floors.length > 1;

  // exterior, same rule as HouseExterior / the worker's evalExterior
  const beasts = env.beasts ?? {}, ext = new Set(env.ext ?? []);
  // 缺角 per floor; `que` = missing on any floor, `queFloor` = which floors (named only when the floors differ)
  const ques = floors.map((f) => queOf(env, f.id ? f.overlay : null)), que = [...new Set(ques.flat())];
  const queFloor = (n: number) => { const w = floors.filter((_, i) => ques[i].includes(n)).map((f) => f.name); return w.length === floors.length ? "" : `（${w.join("、")}）`; };
  const chosen = cat ? cat.sides.flatMap((s) => (beasts[s.side] ?? []).map((k) => s.opts.find((o) => o.key === k)).filter((o): o is ExtBeastOpt => !!o).map((o) => ({ s, o }))) : [];
  const combos: ExtCombo[] = cat ? cat.combos.filter((c) => (Object.keys(c.need) as ExtSide[]).every((sd) => (beasts[sd] ?? []).some((k) => c.need[sd]!.includes(k)))) : [];
  const items: ExtItem[] = cat ? cat.groups.flatMap((g) => g.items.filter((i) => ext.has(i.key))) : [];
  const QUE_WHO: Record<number, string> = { 6: "父亲、男主人", 2: "母亲、女主人", 3: "长子", 1: "次子", 8: "小儿子", 4: "长女", 9: "次女", 7: "小女儿" };

  // action lists
  const goneN = missingAt(R, floors.map((f) => f.overlay), split, ques), here = R.palaces.filter((p) => !goneN.includes(p.n));
  const longTodo = here.flatMap((p) => p.remedies.filter((m) => m.scope === "long").map((m) => ({ p, m })));
  const yearTodo = here.flatMap((p) => p.remedies.filter((m) => m.scope === "year").map((m) => ({ p, m })));
  const putAway = here.flatMap((p) => (p.yearPutAway ?? []).map((t) => ({ p, t })));
  const strengths = R.palaces.filter((p) => p.tone === "good" && p.n !== 5);
  const toFix = R.palaces.filter((p) => p.tone === "bad");

  // pages
  const pages: { node: React.ReactNode; cls?: string; bare?: boolean; toc?: string }[] = [];
  const add = (node: React.ReactNode, toc?: string, cls?: string, bare?: boolean) => pages.push({ node, toc, cls, bare });

  // 1 cover
  add(<div className="inner">
    <div className="brand">诸 葛 测</div>
    <div className="seal">风水<br />报告</div>
    <div className="t1">我的房子<br /><span>风水报告</span></div>
    <div className="who"><b>{house.name || "我的房子"}</b>{R.sit}山{R.face}向（{R.faceDeg}°）· {R.period}运房子{house.moveInYear ? `（${house.moveInYear} 年入伙）` : ""}<br />
      {R.residents.length ? `住的人：${R.residents.map((r) => r.name).join("、")} · ` : ""}{R.year} 流年版</div>
    <div className="stats"><div><b>{z(R.bestMoney.join("、")) || "—"}</b>最旺钱财</div><div><b>{z(R.bestPeople.join("、")) || "—"}</b>最旺人丁</div><div><b>{z(R.yearFacts.wuHuang.dir)}</b>今年五黄</div></div>
    <div className="foot">本报告根据你在「我的房子」填的朝向、入伙年份、户型图上的标记和住户生辰计算。<br />生成日期：{generated} · 仅供参考，不能替代专业意见。</div>
  </div>, undefined, "cover", true);

  // 2 contents + one-page summary + AI
  const tocIdx = pages.length;
  add(null, "一页看懂");

  const ovs = floors.map((f) => f.overlay), placeList = <PlacementList reading={R} floors={ovs} split={split} que={ques} zhOnly />;
  /** picture + swap notes + list fit one page up to 7 rows of text (8 rows touched the footer; a 常年 line makes its square taller); otherwise the list gets its own page */
  const yc = yearCells(R, ovs, split, ques);
  const mapLong = yc.reduce((a, c) => a + c.swaps.length + (c.long.length ? 0.5 + c.long.length / 2 : 0), 0) + Math.ceil(placements(R, ovs, split, ques).length / 2) > 7;
  // this year's simple picture (owner 2027-01-02), same component as the page
  add(<>
    <div className="kicker">{R.year} AT A GLANCE</div><div className="title">{R.year} 年布局<em>一图看懂</em></div>
    <p className="lead">只管今年：照图摆就好，{R.year + 1} 年立春（2 月 4 日前后）换掉。绿色是好星，红色要小心{multi ? `；每层楼都照同样的方位摆${que.length ? "，缺角的那一层就不用摆那一方" : ""}` : ""}。原因看后面「九个方位逐一看」。</p>
    <div className="ymap"><YearLayoutMap reading={R} floors={floors.map((f) => f.overlay)} split={split} que={ques} zhOnly />
      {!mapLong && <div style={{ marginTop: "4mm" }}>{placeList}</div>}</div>
    <div className="terms">{z(YEAR_MAP_TERMS)}</div>
  </>, `${R.year} 年布局 · 一图看懂`);
  if (mapLong) add(<><div className="kicker">{R.year} AT A GLANCE</div><div className="title">今年摆设<em>逐样看</em></div><div style={{ marginTop: "4mm" }}>{placeList}</div></>);
  // the same objects on each floor's plan
  floors.forEach((f, i) => f.planUrl && add(<>
    <div className="kicker">{R.year} ON YOUR PLAN</div><div className="title">今年摆设<em>放在哪里</em>{multi ? `（${f.name}）` : ""}</div>
    <p className="lead">深红色标签是今年要摆的东西，标在它该在的那一宫；放在这一宫里方便的位置就可以，不用刚好压在标签上。</p>
    <div className="plan"><PlanStage reading={R} planUrl={f.planUrl} fade={PLAN_OPACITY} overlay={f.overlay} setOverlay={noop} adjusting={false} autoFit={false} onFitted={noop} layers={{ ...PLAN_LAYERS, stars: false, items: true }}
      selected={null} onSelect={noop} split={split} mark={null} who={0} placing={null} sel={null} setSel={noop} linking={false} onCommit={noop} locked que={ques[i]} /></div>
  </>));

  // 3.. floor plans
  floors.forEach((f, i) => add(<>
    <div className="kicker">FLOOR PLAN</div><div className="title">户型图与<em>九宫</em>{multi ? `（${f.name}）` : ""}</div>
    <p className="lead">以户型图的中心（太极）为准分宫{split === "fan" ? "：按真实方位分成八个 45° 扇形，每格三个山" : "：按九宫格分"}。格子里是山星和向星；图上也标了你放的房间、门窗和立极点。</p>
    <div className="plan">{f.planUrl
      ? <PlanStage reading={R} planUrl={f.planUrl} fade={PLAN_OPACITY} overlay={f.overlay} setOverlay={noop} adjusting={false} autoFit={false} onFitted={noop} layers={PLAN_LAYERS}
          selected={null} onSelect={noop} split={split} mark={null} who={0} placing={null} sel={null} setSel={noop} linking={false} onCommit={noop} locked que={ques[i]} />
      : <p className="muted" style={{ padding: "20mm 0", textAlign: "center" }}>这一层还没有上传户型图。</p>}</div>
    <p className="muted" style={{ fontSize: "8.5pt", marginTop: "2mm" }}>房间 {(f.overlay.rooms ?? []).length} 个 · 门窗 {(f.overlay.openings ?? []).length} 个 · 立极点 {(f.overlay.seats ?? []).length} 个</p>
    <div className="terms">分宫：{split === "fan" ? "八卦扇形（放射，由太極起）" : "九宮格"}；24 山各 15°；{R.sit}山{R.face}向 {R.faceDeg}°{R.ti ? "，替卦" : "，下卦"}。</div>
  </>, i === 0 ? "户型图与九宫" : undefined));

  // flying-star chart
  add(<>
    <div className="kicker">FLYING STARS</div><div className="title">房子的<em>飞星盘</em></div>
    <p className="lead">每一格左边是「山星」（管人丁、健康），右边是「向星」（管钱财）。绿色数字 = 正当旺，浅绿 = 快要旺，红色 = 五黄。右下角蓝字是今年飞来的年星。九宫的方向和户型图一样。</p>
    <div className="nine">{cells.map((n, i) => n == null ? <div key={i} className="pc blank" /> : (() => { const p = P(n); return (
      <div key={i} className={"pc " + (p.tone === "info" ? "" : p.tone)}><div className="nm">{NAME[n]}<small>{DIR[n]}</small></div><div className="run">运 {p.run}</div>
        <div className="st"><span className={strongCls(p.mountainStrength)}>{p.mountain}<i>山星·人丁</i></span><span className={strongCls(p.waterStrength)}>{p.water}<i>向星·钱财</i></span></div>
        <div className="yr">今年 {p.year}</div></div>); })())}</div>
    <div className="sec">这个盘的特点</div>
    <div className="grid2">
      {/* 5 in the centre has its own card below, so its pattern isn't printed twice */}
      {R.patterns.filter((k) => !/吟$/.test(k)).map((k) => patternPlain(R, k)).filter(Boolean).slice(0, 4).map((x, i) => <div key={i} className="card"><p>{z(x![0])}</p></div>)}
      {R.centreFive && <div className="card"><h3 className={R.centreFive.exempt ? "ok" : "no"}>中宫有五黄（{R.centreFive.role === "向星" ? "钱财" : "健康"}）</h3>
        <p>{R.centreFive.exempt ? z(patternPlain(R, `${R.centreFive.role}反吟`)![0]) : "要做一次固定的化解：在房子中心埋一枚龙银，周围放 60 个铜钱，选庚日或辛日做（可用「择日」页）。做一次就好。"}</p></div>}
      <div className="card"><h3>最旺的位置</h3><p>钱财：{z(R.bestMoney.join("、")) || "没有当旺的向星"}；人丁健康：{z(R.bestPeople.join("、")) || "没有当旺的山星"}。</p></div>
    </div>
    <div className="terms">{R.patterns.join("、")}；山星{R.mountainFlight}飛、向星{R.waterFlight}飛；{R.period}運盤，現在 {R.nowPeriod} 運；講義 pp.89-95、104-105、160。</div>
  </>, "房子的飞星盘");

  // palaces, 3 per page
  const order = [1, 8, 3, 4, 9, 2, 7, 6, 5];
  /** 「为什么」 under each palace (owner 2027-01-02: 「不止在 portal，也要 update pdf 报告」): the page's own text (lib/starWhy.ts), rooms of every floor */
  const whyOf = (n: number) => { const p = P(n), rooms = floors.flatMap((f) => roomsAt(R, f.overlay, split, n));
    return p.remedies.map((m) => ({ m, lines: whyPalace(R, p, m, rooms).filter((w) => w.k !== "result") })).filter((x) => x.lines.length); };
  const pd = (n: number) => { const p = P(n); const lr = p.remedies.filter((m) => m.scope === "long"), yr = p.remedies.filter((m) => m.scope === "year"), why = whyOf(n); return (
    <div key={n} className="pd"><div className="top"><b>{NAME[n]} · {DIR[n]}</b>{que.includes(n) && <span className="tag r">{goneN.includes(n) ? "缺角 · 不用摆" : queFloor(n) ? `缺角${queFloor(n)}` : "缺角（一部分）"}</span>}{p.yearMarks.map((m) => <span key={m} className="tag r">今年{z(m)}</span>)}{p.goodFor.length > 0 && <span className="tag">对{p.goodFor.join("、")}好</span>}
      <span className="nums">山星 {p.mountain} · 向星 {p.water} · 今年 {p.year}</span></div>
      <div className="cols"><div><h4>长期 · 房子本身</h4>{p.lines.map((l, i) => <p key={i}>{z(l)}</p>)}<ul>{lr.map((m, i) => <li key={i}>{z(m.zh)}</li>)}{p.pairTips.map((t, i) => <li key={"t" + i}>{z(t)}</li>)}</ul></div>
        <div><h4>今年 · {R.year}</h4>{p.yearLines.map((l, i) => <p key={i}>{z(l)}</p>)}<ul>{yr.map((m, i) => <li key={i}><span className="tag y">今年</span>{z(m.zh)}</li>)}{p.yearTips.map((t, i) => <li key={"y" + i}>{z(t)}</li>)}{(p.yearPutAway ?? []).map((t, i) => <li key={"p" + i}>{z(t)}</li>)}</ul></div></div>
      {why.length > 0 && <div className="why"><h4>为什么 · 对你家的影响</h4>{why.map(({ m, lines }, i) => <p key={i}><b className={m.action === "化" ? "h" : "c"}>{m.scope === "year" ? "今年 " : ""}{z(m.role)} {m.star} 要{m.action}</b>{lines.map((w, k) => <React.Fragment key={k}><b>{w.label}：</b>{w.text}</React.Fragment>)}</p>)}</div>}
      <div className="terms">{p.terms}{z(why.length ? WHY_TERMS[0] : "")}</div></div>); };
  /** card height in mm, from the line counts (columns ~26 / 22 characters a line, the 「为什么」 rows ~54) */
  const palHeight = (n: number) => { const p = P(n); const ln = (t: string, c: number) => Math.ceil(t.length / c) * 4.75 + 1;
    const sum = (ts: string[], c: number) => ts.reduce((a, t) => a + ln(t, c), 5.5);
    const left = sum([...p.lines, ...p.remedies.filter((m) => m.scope === "long").map((m) => m.zh), ...p.pairTips], 26), right = sum([...p.yearLines, ...p.remedies.filter((m) => m.scope === "year").map((m) => "今年今" + m.zh), ...p.yearTips, ...(p.yearPutAway ?? [])], 22);
    const why = whyOf(n);
    return 26 + Math.max(left, right) + (why.length ? 8 + why.reduce((a, x) => a + ln("今年 向星 5 要化" + x.lines.map((w) => w.label + "：" + w.text).join(""), 54), 0) : 0); };
  paginate(order, palHeight, 246, 222).forEach((grp, i) => add(<>
    <div className="kicker">NINE PALACES</div><div className="title">九个方位<em>逐一看</em></div>
    {i === 0 && <p className="lead">每个方位分两栏：左边是房子本身的长期情况和摆法，右边只管今年，明年立春后要换。下面说明为什么要化或催、对你家的人和房间有什么影响。化解是减轻，不是完全消失；不催也不会有坏事。{WHY_NOTE[0]}</p>}
    {grp.map(pd)}
  </>, i === 0 ? "九个方位逐一看" : undefined));

  // fit overview
  const fitWeight = (r: (typeof fit.rows)[number]) => 120 + r.lines.map((l) => l[0]).join("").length + (fit.WHY[r.key]?.[0].length ?? 0) * 0.6;
  paginate(fit.rows, fitWeight, 2300, 1700).forEach((grp, i, all) => add(<>
    <div className="kicker">WHAT FITS</div><div className="title">哪些布局<em>适合这个家</em></div>
    {i === 0 && <p className="lead">不是每个布局都适合每个家。按你家的飞星盘、户型图上的门窗和房子外面的情况逐个标出：✅ 适合，⚠️ 部分适合，❌ 这家用不上，❓ 要先回答（在「我的房子」的布局总览里回答）。</p>}
    <table className="vt"><tbody><tr><th>布局</th><th>这个家</th><th>为什么 · 怎么做</th></tr>
      {grp.map((r) => <tr key={r.key}><td><b>{z(r.title[0])}</b></td><td className={"v " + FIT_CLS[r.fit]}>{FIT_ICON[r.fit]} {z(FIT_WORD[r.fit][0])}</td>
        <td>{r.lines.map((l, k) => <div key={k}>{z(l[0])}</div>)}{fit.WHY[r.key] && <div className="muted" style={{ fontSize: "8pt", marginTop: "1mm" }}>{z(fit.WHY[r.key][0])}</div>}</td></tr>)}</tbody></table>
    {i === all.length - 1 && <>
      <div className="sec">放水最好的位置</div>
      <div className="grid2">
        <div className="card"><h3 className="ok">推荐</h3><p>{fit.best.length ? fit.best.slice(0, 3).map((x) => `${z(fit.pname(x.n))}（${x.pro.join("、")}）${x.bed ? "，有睡房：水放在睡房外面" : ""}`).join("；") : "这个家没有一处完全适合放水的位置。"}</p></div>
        <div className="card"><h3 className="no">不要放水</h3><p>{fit.spots.filter((x) => x.con.length).slice(0, 4).map((x) => `${z(fit.pname(x.n))}（${x.con.join("、")}）`).join("；") || "—"}</p></div>
      </div>
      <div className="terms">本站綜合各布局的條件（不是課程的單一規則）；金龍 頂級理氣 pp.222-225；城門 理氣班 pp.176-183；正零神 九運創富 pp.127-129；三元納氣 頂級理氣 pp.4-17；龍門 pp.18-25；五鬼 講義 pp.3-9。</div>
    </>}
  </>, i === 0 ? "哪些布局适合这个家" : undefined));

  // dragon / gate / 正零神
  const dr = R.dragon, cm = R.chengMen, zl = R.zhengLing;
  add(<>
    <div className="kicker">LAYOUTS ①</div><div className="title">九运金龙 · <em>城门 · 正零神</em></div>
    <div className="sec">{dr.period}运金龙</div>
    <p>{dr.period}运的金龙在{DIR[dr.palace]}。金龙的位置见活水、或常开门窗，钱财来得快。不要放在睡房；有五黄的方位不放水；对面那一边保持安静。</p>
    <div className="grid2">{dr.spots.map((s, i) => <div key={i} className="card"><h3 className={s.ok ? "" : "no"}>{s.kind === "大金龍" ? "大金龙" : "小金龙"} · {s.mountain}山（{DIR[s.palace]}）</h3><p>{z(s.noteZh)}</p></div>)}</div>
    <div className="sec">城门诀</div>
    <div className="grid2">{cm.gates.map((g, i) => <div key={i} className="card"><h3>{g.kind} · {g.mountain}山（{DIR[g.palace]}）</h3>
      <p className={g.ok ? "ok" : "no"}>{g.ok ? `这一运可以用：在这条线开门、开窗或放水，把旺气引进来${g.houseFive ? "（宅盘这里有五黄，只用门窗）" : ""}${g.yearFive ? "；今年五黄到，明年立春后再动工" : ""}。` : "这一运用不上这个城门。"}</p></div>)}</div>
    <div className="sec">正神 · 零神</div>
    <div className="grid2"><div className="card"><h3>正神在{DIR[zl.zheng]}</h3><p>宜实、宜高：高柜、实墙，安静；不放水。</p></div><div className="card"><h3>零神在{DIR[zl.ling]}</h3><p>宜虚、宜水：开阔、见水、多活动。</p></div></div>
    <div className="terms">金龍訣：{dr.period}入中{dr.period % 2 ? "順" : "逆"}飛，五到{NAME[dr.palace]}（頂級理氣 pp.222-225）；城門 {cm.yuan}，{cm.gates.map((g) => `${g.kind}${NAME[g.palace]} 星${g.star}${g.forward ? "順" : "逆"}飛到${g.lands}`).join("、")}（理氣班 pp.176-183）；正零神 九運創富 pp.127-129。</div>
  </>, "金龙 · 城门 · 正零神");

  // 纳气 / 龙门 / 五鬼
  const nq = R.naQi, lm = R.longMen, wg = R.wuGui;
  add(<>
    <div className="kicker">LAYOUTS ②</div><div className="title">三元纳气 · <em>龙门八局 · 五鬼运财</em></div>
    <div className="sec">三元纳气（门窗收到的气）</div>
    <div className="grid2"><div className="card"><h3 className="ok">当运的方位：{nq.good.map((n) => DIR[n]).join("、")}</h3><p>这些方向的门窗多开，收好的气；这个布局用气，不靠放水。</p></div>
      <div className="card"><h3 className="no">失运的方位：{nq.bad.map((n) => DIR[n]).join("、")}</h3><p>这些方向的门窗少开、开小一点。</p></div></div>
    <div className="sec">龙门八局（房子外面的水和路）</div>
    <table className="vt"><tbody><tr><th>方位</th><th>要</th><th>意思</th></tr>
      {lm.palaces.map((x, i) => <tr key={i}><td className="nw"><b>{DIR[x.palace]}</b></td><td className={"v " + (x.want === "來" ? "ok" : "no")}>{x.want === "來" ? "宜来水" : "宜去水"}</td><td>{z(x.zh)}{x.houseFive ? "（宅盘这边有五黄，屋里不放水）" : ""}</td></tr>)}</tbody></table>
    <p style={{ fontSize: "9pt", marginTop: "2mm" }}>库池：{lm.kuChi.mountain}山，放聚宝盆或保险箱。</p>
    <div className="sec">五鬼运财</div>
    <div className="grid2"><div className="card"><h3>巨门 · 放水</h3><p>{wg.juMen.map((j) => `${j.mountain}山（${DIR[palOfMt(j.mountain)]}）`).join("、")}：流动的水景；马路、走廊、电梯或大门在这边也算。水只许来，不许流走。</p></div>
      <div className="card"><h3>来龙 · 放灯或灶</h3><p>{wg.dragon.map((j) => `${j.mountain}山（${DIR[palOfMt(j.mountain)]}）`).join("、")}：外面有高楼最好；没有就用灶，或会发热的灯。</p></div></div>
    <div className="terms">三元納氣 {nq.yuan}（頂級理氣 pp.4-17）；龍門八局 坐{lm.sit}（頂級理氣 pp.18-25）；五鬼 {wg.group}・{wg.pairName}（五鬼運財講義 pp.3-9）。</div>
  </>, "三元纳气 · 龙门八局 · 五鬼运财");

  // residents
  // six cards a page; the table goes after the last ones
  if (R.residents.length) paginate(R.residents, () => 1, 6).forEach((grp, gi, all) => add(<>
    <div className="kicker">RESIDENTS</div><div className="title">家人：<em>吉方、财位、财库</em></div>
    <p className="lead">床头、书桌、常坐的位置尽量朝自己的吉方。财位、禄位放聚宝盆或保险箱，不放水（水看飞星）。八字里已经有大财库的人，不用再补。</p>
    <div className="grid2 res">{grp.map((r, i) => <div key={i} className="card"><h3>{r.name} · 命卦 {r.gua}</h3>
      <p><b className="ok">吉方：</b>{r.good.map((n) => `${DIR[n]}（${z(r.labels[n])}）`).join("、")}</p>
      <p><b className="no">少用：</b>{Object.keys(r.labels).map(Number).filter((n) => !r.good.includes(n)).map((n) => `${DIR[n]}（${z(r.labels[n])}）`).join("、")}</p>
      <p><b>财位：</b>{r.wealth.cai.join("")} · <b>禄位：</b>{r.wealth.lu}</p>
      <p><b>大财库：</b>{r.wealth.ownVault.length ? `八字里已有（${r.wealth.ownVault.join("、")}），不用另外补` : r.wealth.vaults.map((v) => `${v.branch}，放${z(v.object)}`).join("；")}</p></div>)}</div>
    {gi === all.length - 1 && <><div className="sec">谁住哪里比较好</div>
    <table className="vt"><tbody><tr><th>方位</th><th>对谁好</th><th>方位</th><th>对谁好</th></tr>
      {[[1, 9], [8, 2], [3, 7], [4, 6]].map(([a, b]) => <tr key={a}><td><b>{NAME[a]} · {DIR[a]}</b></td><td>{P(a).goodFor.join("、") || "—"}</td><td><b>{NAME[b]} · {DIR[b]}</b></td><td>{P(b).goodFor.join("、") || "—"}</td></tr>)}</tbody></table>
    <div className="terms">八宅 命卦；財位 = 日主財的 24 山，祿位 = 日干祿（站長裁定 2026-12-30）；大財庫只在本命沒有時才補（辅导班問答）。</div></>}
  </>, gi === 0 ? "家人：吉方、财位、财库" : undefined));

  // rooms
  if (roomRows.length) paginate(roomRows, (r) => 90 + r.checks.map((c) => c.zh).join("").length, 2400, 2100).forEach((grp, i) => add(<>
    <div className="kicker">ROOMS</div><div className="title">房间<em>检查</em></div>
    {i === 0 && <p className="lead">按你在户型图上标的房间和立极点（床头、书桌、沙发主位、灶、神台）逐一检查。</p>}
    <table className="vt"><tbody><tr><th>{multi ? "楼层 · " : ""}房间</th><th>在哪一宫</th><th>结果</th></tr>
      {grp.map((r, k) => <tr key={k}><td><b>{multi ? `${r.floor} · ` : ""}{z(r.label)}</b></td><td className="nw">{r.pal === 5 ? "中宫" : `${NAME[r.pal]} ${DIR[r.pal]}`}</td>
        <td>{r.checks.map((c, j) => <div key={j} className={TONE_CLS[c.tone]}>{TONE_ICON[c.tone]} {z(c.zh)}</div>)}</td></tr>)}</tbody></table>
    <div className="terms">本站檢查（根據已建的規則）；星組 講義 pp.140-152；三元納氣 頂級理氣 pp.8、12-14；龍過堂／虎過堂 一眼斷 pp.226-283。</div>
  </>, i === 0 ? "房间检查" : undefined));

  // exterior
  if (chosen.length || items.length || que.length) add(<>
    <div className="kicker">OUTSIDE</div><div className="title">房子<em>外面</em></div>
    <p className="lead">站在屋里、面向房子的向：左手边是青龙，右手边是白虎，后面是玄武，前面是朱雀（明堂）。</p>
    <div className="grid2">{chosen.map((x, i) => <div key={i} className="card"><h3>{z(x.s.zh)}</h3><p><span className={"chip " + (x.o.tone === "good" ? "good" : x.o.tone === "bad" ? "bad" : x.o.tone === "warn" ? "warn" : "")}>{z(x.o.zh)}</span></p><p>{z(x.o.effZh)}</p>{x.o.fixZh && <p><b>怎么办：</b>{z(x.o.fixZh)}</p>}</div>)}</div>
    {combos.map((c) => <div key={c.key} className="well" style={{ marginTop: "3mm" }}><b>合起来看：{z(c.zh)}</b> — {z(c.effZh)}{c.fixZh ? ` 怎么办：${z(c.fixZh)}` : ""}</div>)}
    {(items.length > 0 || que.length > 0) && <><div className="sec">外面要注意的</div>
      <table className="vt"><tbody><tr><th>情况</th><th>影响</th><th>怎么办</th></tr>
        {items.filter((i) => i.key !== "quejiao").map((i) => <tr key={i.key}><td><b>{z(i.zh)}</b></td><td>{z(i.effZh)}</td><td>{i.fixZh ? z(i.fixZh) : "—"}</td></tr>)}
        {que.map((n) => <tr key={"q" + n}><td><b>缺角：{DIR[n]}{queFloor(n)}</b></td><td>对家里的{QUE_WHO[n] ?? "家人"}比较不利。</td><td>缺的那一角不用摆东西；改为催旺家里其他好的方位，或每个人自己的财位。</td></tr>)}</tbody></table></>}
    <div className="terms">{[...chosen.map((x) => x.o.ref), ...combos.map((c) => c.ref), ...items.map((i) => i.ref)].filter(Boolean).join("；")}</div>
  </>, "房子外面（居家外局）");

  // year
  const yf = R.yearFacts;
  add(<>
    <div className="kicker">{R.year}</div><div className="title">{R.year} 年<em>要注意的</em></div>
    <div className="grid3">
      <div className="card"><h3>太岁：{z(yf.taiSui.dir)}</h3><p>这一边今年不动土、不装修。</p></div>
      <div className="card"><h3>岁破：{z(yf.suiPo.dir)}</h3><p>对冲太岁，也不动土。</p></div>
      <div className="card"><h3>三煞：{z(yf.sanSha.dir)}</h3><p>不动土；座位不要背对这边。</p></div>
      <div className="card"><h3 className="no">五黄：{z(yf.wuHuang.dir)}</h3><p>放安忍水、铜钱或会响的金属风铃，少动这一区。</p></div>
      <div className="card"><h3>年星入中：{yf.annualCenter}</h3><p>看上面每一宫「今年」一栏。</p></div>
      <div className="card"><h3>明年立春</h3><p>所有标「今年」的摆设，{R.year + 1} 年立春（2 月 4 日前后）换掉。</p></div>
    </div>
    <div className="sec">今年的摆放清单</div>
    <ul className="check">{yearTodo.map(({ p, m }, i) => <li key={i}><b>{DIR[p.n]}：</b>{m.action === "催" ? "催旺" : "化解"}年星 {m.star}，放{z(m.objects)}</li>)}
      {putAway.map(({ p, t }, i) => <li key={"p" + i}><b>{DIR[p.n]}：</b>{z(t)}</li>)}</ul>
    {ml && ml.picks.length > 0 && <><div className="sec">每月好日子布局（{ml.year} 年 {ml.month} 月）</div>
      <div className="grid2">{ml.picks.slice(0, 2).map((k, i) => <div key={i} className="card"><h3>{k.date} {k.branch}时 · {z(k.dir)}</h3><p>{z(k.purposeZh)}</p><p><b>摆：</b>{k.items.map((x) => z(x.zh)).join("；")}</p></div>)}</div>
      <p className="muted" style={{ fontSize: "8.5pt", marginTop: "2mm" }}>布局大约摆两个星期，在那个时辰里摆好。每个月的日子在「我的房子」→「每月好日子布局」看。</p></>}
    <div className="terms">流年 {R.year}；太歲 {yf.taiSui.branch}、歲破 {yf.suiPo.branch}；每月布局日子為本站排序（老師的選日方法未公開）。</div>
  </>, `${R.year} 年要注意的`);

  // AI summary
  add(<>
    <div className="kicker">SUMMARY</div><div className="title">写给你的<em>白话总结</em></div>
    <p className="lead">下面这一页由 AI 根据这份报告的计算结果写成白话，只解释，不另外推算。</p>
    <AiBox title="白话总结" state={aiSummary} />
  </>, "白话总结");

  // actions
  add(<>
    <div className="kicker">ACTION LIST</div><div className="title">行动<em>清单</em></div>
    <p className="lead">做完一项就打勾。长期的摆设不用年年换；今年的，明年立春后换。动工、摆设开始的日子最好择日（可用「择日」页）。</p>
    <div className="grid2"><div><div className="sec">长期（一次做好）</div><ul className="check">{longTodo.map(({ p, m }, i) => <li key={i}><b>{p.n === 5 ? "中宫" : DIR[p.n]}：</b>{m.action === "催" ? "催旺" : "化解"}{m.role}{m.star}，{m.objects.startsWith("龙银") ? "" : "放"}{z(m.objects)}</li>)}</ul></div>
      <div><div className="sec">今年（{R.year}）</div><ul className="check">{yearTodo.map(({ p, m }, i) => <li key={i}><b>{p.n === 5 ? "中宫" : DIR[p.n]}：</b>{m.action === "催" ? "催旺" : "化解"}年星{m.star}，放{z(m.objects)}</li>)}</ul>
        {items.some((i) => i.fixZh) && <><div className="sec">房子外面</div><ul className="check">{items.filter((i) => i.fixZh).map((i) => <li key={i.key}>{z(i.fixZh)}</li>)}</ul></>}</div></div>
    <div className="well" style={{ marginTop: "auto" }}><b>提醒</b>：风水是帮助，不是保证。健康、法律、钱财的大事，请找相关的专业人士。</div>
  </>, "行动清单");

  // page 2 (needs the page numbers)
  const tocItems = pages.map((p, i) => ({ t: p.toc, no: i + 1 })).filter((x) => x.t && x.no > 2);
  pages[tocIdx] = { node: <>
    <div className="kicker">CONTENTS</div><div className="title">目录与<em>一页看懂</em></div>
    <ul className="toc">{tocItems.map((x) => <li key={x.no}>{x.t}<span>{x.no}</span></li>)}</ul>
    <div className="grid3" style={{ marginTop: "4mm" }}>
      <div className="card"><h3 className="ok">这个家的强项</h3>{strengths.length ? strengths.slice(0, 3).map((p) => <p key={p.n}>{DIR[p.n]}：{z(p.lines[0])}</p>) : <p>没有特别旺的方位，按每一宫的催旺做。</p>}</div>
      <div className="card"><h3 className="no">要先处理的</h3>{R.centreFive && !R.centreFive.exempt && <p>中宫五黄：做一次龙银铜钱化解。</p>}{toFix.filter((p) => p.n !== 5).slice(0, 3).map((p) => <p key={p.n}>{DIR[p.n]}：{z(p.lines[0])}</p>)}{!toFix.length && (!R.centreFive || R.centreFive.exempt) && <p>没有特别凶的方位。</p>}</div>
      <div className="card"><h3 className="mid">今年（{R.year}）</h3><p>五黄在{z(yf.wuHuang.dir)}，太岁在{z(yf.taiSui.dir)}，岁破在{z(yf.suiPo.dir)}，三煞在{z(yf.sanSha.dir)}：这几边不动土。</p></div>
    </div>
    <div style={{ marginTop: "4mm" }}><AiBox title="这个家的白话解读" state={aiOverview} /></div>
  </> };

  return <>{pages.map((p, i) => <Page key={i} cls={p.cls} bare={p.bare} head={head} no={i + 1}>{p.node}</Page>)}</>;
}

/** the 布局总览 and 房间检查 verdicts as plain text for the AI boxes (the worker adds the 宅盘 facts itself) */
function extraFacts(d: Data): string {
  const env: HouseEnv = d.house.overlay?.env ?? {};
  const f = computeFit(d.reading, d.floors[0].overlay, d.split, env);
  const out = f.rows.map((r) => `${r.title[0]}：${FIT_WORD[r.fit][0]}。${r.lines.map((l) => l[0]).join(" ")}`);
  if (f.best.length) out.push(`放水最好的位置：${f.best.slice(0, 3).map((x) => f.pname(x.n)).join("、")}。`);
  return out.join("\n");
}

function App() {
  const [d, setD] = useState<Data | null>(null);
  const [status, setStatus] = useState("正在计算…");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [ai, setAi] = useState<{ overview: AiState; summary: AiState }>({ overview: "wait", summary: "wait" });
  const admin = !!getUser()?.is_admin;

  useEffect(() => { document.body.className = role; }, [role]);
  useEffect(() => { if (admin) setRole("admin"); }, [admin]);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const id = Number(q.get("house")), year = Number(q.get("year")) || undefined;
    if (!id) { setStatus("请回到「我的房子」，点「生成报告」再打开。"); return; }
    (async () => {
      const hs = await listHouses();
      const house = hs.find((h) => h.id === id);
      if (!house) { setStatus("找不到这间房子。"); return; }
      const reading = await getHouseChart({ house_id: id, year });
      const base = { id: 0, name: house.levelName ?? "1楼", overlay: house.overlay ?? DEFAULT_OVERLAY, hasPlan: house.hasPlan };
      const lv = [base, ...(house.levels ?? []).map((l) => ({ id: l.id, name: l.name, overlay: l.overlay ?? DEFAULT_OVERLAY, hasPlan: l.hasPlan }))];
      const floors: Floor[] = await Promise.all(lv.map(async (l) => ({ id: l.id, name: l.name, overlay: l.overlay, planUrl: l.hasPlan ? await housePlanUrl(id, l.id || undefined) : null })));
      const now = new Date();
      const [cat, ml] = await Promise.all([getExteriorCatalog().catch(() => null), getMonthlyLayout(now.getFullYear(), now.getMonth() + 1).catch(() => null)]);
      const split: Split = localStorage.getItem("zgc_plan_split") === "grid" ? "grid" : "fan";
      const data: Data = { house, reading, floors, cat, ml, split };
      setD(data);
      document.title = `风水报告 · ${house.name || "我的房子"} · ${reading.year}`;
      setStatus("AI 白话段落生成中（第一次约 30–60 秒）…可以先浏览。");
      const extra = extraFacts(data);
      const fill = async (part: "overview" | "summary") => {
        try {
          const r = await getHouseReportAi(id, reading.year, part, extra);
          setAi((a) => ({ ...a, [part]: r.sections ?? zh(r.error ?? "AI 暂时无法生成这一段。") }));
          return !!r.sections;
        } catch {
          setAi((a) => ({ ...a, [part]: "AI 暂时无法生成这一段，请稍后重新打开报告。" }));
          return false;
        }
      };
      const ok = await Promise.all([fill("overview"), fill("summary")]);
      setStatus(ok.every(Boolean) ? (isIOS ? "已完成。点「打印」后，纸张选 A4；要存 PDF，就点打印窗口右上角的分享图标。" : "已完成，可以打印或存为 PDF（打印时选「A4」、边距「无」、勾选「背景图形」）。") : "部分 AI 段落没有生成，其余内容可以打印。");
    })().catch((e) => setStatus(e instanceof Error ? e.message : "报告生成失败"));
  }, []);

  const printReport = () => {
    let opened = false; const mark = () => { opened = true; };
    window.addEventListener("beforeprint", mark, { once: true });
    try { window.print(); } catch { /* hint below */ }
    setTimeout(() => { window.removeEventListener("beforeprint", mark); if (!opened) setStatus("打印窗口没有打开？请从浏览器菜单选「打印」（iPad／iPhone：分享 → 打印）。"); }, 1500);
  };

  return (
    <>
      <div className="bar">
        <span>风水报告</span>
        {admin && <span><button className={role === "member" ? "on" : ""} onClick={() => setRole("member")}>会员版</button> <button className={role === "admin" ? "on" : ""} onClick={() => setRole("admin")}>管理员版（显示术语）</button></span>}
        <button disabled={!d} onClick={printReport}>打印 / 存为 PDF</button>
        <span className="hint">{status}</span>
      </div>
      <div className="book">{d && <Report d={d} aiOverview={ai.overview} aiSummary={ai.summary} />}</div>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);

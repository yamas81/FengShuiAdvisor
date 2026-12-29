// @ts-nocheck — the page builder of the agreed A4 preview (Docs/previews/bazi_wealth_report_pdf_2026-12-29.html),
// kept as plain string templates so the printed report matches the preview. D = /api/tools/bazi-report (Simplified),
// M = the portal's plain-language maps (Simplified), O = { generated, label }.
// Owner rulings in it: no 月令择业 card until the 讲义 table is found; 健康 page marks the pillar the 流年 冲/刑s.
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 五行人格 AI box: [[heading, text], …], last heading 一句话总结. */
export function aiPersonalityHtml(arr) {
  return `<div class="ai">${(arr || []).map(([h, t]) => /一句话总结/.test(h) ? `<div class="ai1"><b>一句话总结：</b>${esc(t)}</div>` : `<h4>${esc(h)}</h4>${String(t).split("\n").map((x) => `<p>${esc(x)}</p>`).join("")}`).join("")}<div class="aif">以上由 AI 根据已算出的结果改写成白话，仅供参考；结论以上面的计算为准。</div></div>`;
}
/** 白话总结 page (no 术语 lines, owner). */
export function aiSummaryHtml(arr) {
  return (arr || []).map(([h, t]) => `<div><h3>${esc(h)}</h3>${String(t).split("\n").map((x) => `<p style="margin:0">${esc(x)}</p>`).join("")}</div>`).join("");
}

export function renderReport(D, M, O) {
  D = { ...D, label: esc(O.label) };
  const EL = { 甲:"木",乙:"木",丙:"火",丁:"火",戊:"土",己:"土",庚:"金",辛:"金",壬:"水",癸:"水",
    子:"水",丑:"土",寅:"木",卯:"木",辰:"土",巳:"火",午:"火",未:"土",申:"金",酉:"金",戌:"土",亥:"水" };
  const c = (ch) => `<span class="el-${EL[ch] || ""}">${ch}</span>`;
  const gz = (s) => [...s].map(c).join("");
  const P = Object.fromEntries(D.pillars.map((p) => [p.pos, p]));
  const dm = P["日"].stem, dmEl = EL[dm];
  const CTRL = { 木:"土", 火:"金", 土:"水", 金:"木", 水:"火" };
  const GEN = { 木:"火", 火:"土", 土:"金", 金:"水", 水:"木" };
  const caiEl = CTRL[dmEl];
  const LU = { 甲:"寅",乙:"卯",丙:"巳",丁:"午",戊:"巳",己:"午",庚:"申",辛:"酉",壬:"亥",癸:"子" };
  const MOUNTAINS = ["子","癸","丑","艮","寅","甲","卯","乙","辰","巽","巳","丙","午","丁","未","坤","申","庚","酉","辛","戌","乾","亥","壬"];
  // 本命财位 / 禄位 come from the worker (wealthVault.caiWei / luWei, teacher's rule, owner 2026-12-30), the same
  // values the portal's 财库 tile shows.
  const WV = D.wealth.wealthVault;
  const DIRZ = { N: "北", NE: "东北", E: "东", SE: "东南", S: "南", SW: "西南", W: "西", NW: "西北" };
  const caiMts = WV.caiWei.mountains.map((m) => m.mountain);
  const caiDirs = [...new Set(WV.caiWei.mountains.map((m) => DIRZ[m.compass]))].join("、");
  const luMt = WV.luWei.mountain;
  const ageNow = D.year - D.gzBirthYear + 1;
  const curLuck = [...D.luck].reverse().find((l) => l.startYear <= D.year);
  const useful = [...new Set([...(D.dms.usefulElementsByStem || []), ...(D.dms.usefulElementsByBranch || [])])];
  const sp = D.dms.specialPattern;
  const strengthPlain = sp ? sp.short.replace(/（.*/, "") + "（" + (sp.family === "专旺格" || /从强/.test(sp.short) ? "自身力量非常集中" : "顺势发挥") + "）" : (D.dms.category === "身强" ? "身强（自身力量足）" : "身弱（需要帮扶）");
  const ORDER = ["时", "日", "月", "年"];
  const SEP = "、";
  
  const pages = [];
  const toc = [];
  let pageNo = 0;
  const page = (body, opts = {}) => { pageNo++; if (opts.toc) toc.push([opts.toc, pageNo]);
    pages.push(`<section class="page ${opts.cls || ""}">${opts.bare ? "" : `<div class="hd"><b>诸葛测 · 八字报告</b><span>${D.label} · ${D.male ? "男" : "女"} · ${D.year} 流年版</span></div>`}${body}${opts.bare ? "" : `<div class="ft"><span>仅供参考，不能替代专业意见</span><span>${pageNo}</span></div>`}</section>`); };
  const note = (_t) => "";
  const aiBox = (arr) => `<div class="ai">${(arr || []).map(([h, t]) => h === "一句话总结" ? `<div class="ai1"><b>一句话总结：</b>${t}</div>` : `<h4>${h}</h4>${t.split("\n").map((x) => `<p>${x}</p>`).join("")}`).join("")}<div class="aif">以上由 AI 根据已算出的结果改写成白话，仅供参考；结论以上面的计算为准。</div></div>`;
  const ADV = M.ELEMENT_ADVICE_ZH, INDU = M.ELEMENT_INDUSTRIES_ZH, CSH = M.ELEMENT_COLOR_SHORT_ZH, DSH = M.ELEMENT_DIRECTION_SHORT_ZH;
  
  
  /* ---------- shared plain-language helpers (same wording as the portal) ---------- */
  const WHO = (pos, lv) => M.WHO_PLAIN_ZH[pos + lv] || pos + lv;
  function plainFamily(liuQin) {
    const by = new Map();
    for (const item of liuQin) { const [who, ...kinds] = item.split("被"); const k = kinds.join("、"); by.set(k, [...(by.get(k) || []), who]); }
    return [...by.entries()].map(([k, whos]) => ({ who: whos.join(SEP), text: k.split("、").map((x) => M.FAMILY_KIND_PLAIN_ZH[x] || x).join("；") }));
  }
  function plainAreas(relations) {
    const by = new Map();
    for (const r of relations) { const pos = r[0]; const kind = r.includes("暗合") ? "暗合" : r.slice(r.indexOf("被") + 1);
      const area = M.AREA_OF_POS_ZH[pos], t = M.AREA_KIND_PLAIN_ZH[kind]; if (!area || !t) continue;
      const l = by.get(area) || []; if (!l.includes(t)) l.push(t); by.set(area, l); }
    return [...by.entries()].map(([area, t]) => ({ area, text: t.join(SEP) }));
  }
  const famRows = (lq) => { const f = plainFamily(lq); return f.length ? f.map((x) => `<div><b>${x.who}</b>：${x.text}</div>`).join("") : "家人关系没有特别的变动提醒。"; };
  const areaRows = (rel) => plainAreas(rel).map((x) => `<div><b>${x.area}</b>：${x.text}</div>`).join("");
  
  /* 1 cover */
  page(`<div class="inner">
    <div class="brand">诸葛测</div>
    <div class="t1 serif">八字<br><span>报告</span></div>
    <div class="who"><b>${D.label}</b>
      ${D.male ? "男" : "女"} · 公历 ${D.solar.replace("T", " ").slice(0, 16)} · 农历 ${D.lunar} · 属${D.zodiac}<br>
      流年：${D.year} ${D.yearGz} · 今年 ${ageNow} 岁（虚岁）</div>
    <div class="pillars">${["年","月","日","时"].map((k) => `<div><small>${k}柱</small>${c(P[k].stem)}<br>${c(P[k].branch)}</div>`).join("")}</div>
    <div class="foot">生成于 ${O.generated}<br>本报告根据出生时间计算，内容仅供参考与自我了解，不构成投资、医疗或法律建议。</div>
  </div>`, { cls: "cover", bare: true });
  
  /* 2 contents (filled in at the end) */
  page(`<div class="kicker">CONTENTS</div><h1 class="title">目录</h1>
  <p class="lead">这份报告先告诉你「你是怎样的人」，再讲「你怎样赚钱、在哪里聚财」，然后是十年一换的大运、每一年的提醒和今年的方位，最后有一页 AI 白话总结。看不懂的词可以忽略，每一页都有白话解释。</p>
  <ol class="toc">%%TOC%%</ol>
  <div class="sec">怎样读这份报告</div>
  <div class="grid3">
    <div class="card"><h3>八字</h3><p>出生的年、月、日、时，各用一个天干和一个地支表示，一共八个字。它是这份报告所有结论的起点。</p></div>
    <div class="card"><h3>五行</h3><p>木、火、土、金、水五种能量。报告会看你的八字里哪种多、哪种少，多少决定了你的性格和需要补什么。</p></div>
    <div class="card"><h3>对你有帮助的五行</h3><p>能让你的八字更平衡的五行。颜色、方位、行业建议都从这里来。</p></div>
  </div>
  ${note("原报告用了 7 页做通用教学。这里压缩成 1 页白话说明。目录由程序按实际页数自动生成。")}`);
  
  /* 3 detailed chart */
  const HEAD = { 时: ["子女・晚辈・资产", "61–80岁・晚年运"], 日: ["自己・配偶", "41–60岁・中年运"], 月: ["父母・兄弟・事业", "21–40岁・青年运"], 年: ["祖辈・家族根基", "1–20岁・少年运"] };
  const SIDE = { 时: ["下属", "子女<br>下属"], 日: ["自己", "配偶"], 月: ["公司", "同事<br>父母<br>兄弟"], 年: ["社会", "朋友<br>祖辈"] };
  const STAGE_NOTE = { 时: "看事业・健康", 日: "看日主强弱", 月: "看月令", 年: "看健康" };
  const helps = (ch) => EL[ch] === dmEl || GEN[EL[ch]] === dmEl;
  const wxRel = (l, r) => { const a = EL[l], b = EL[r]; if (a === b) return { t: "比", d: "" }; if (GEN[a] === b) return { t: "生", d: "r" }; if (CTRL[a] === b) return { t: "克", d: "r" }; if (GEN[b] === a) return { t: "生", d: "l" }; return { t: "克", d: "l" }; };
  const REL_SHORT = (t) => { const s = t.replace(/^天干|^地支/, ""); return ({ 合: "合", 遥合: "遥合", 六合: "合", "三合(半合)": "半合", 拱合: "拱", 暗合: "暗合", 六冲: "冲", 六害: "害", 六破: "破", 三刑: "刑", 自刑: "刑", 子卯刑: "刑" })[s] || s; };
  const REL_CLS = (t) => /合/.test(t) ? "he" : /刑/.test(t) ? "xing" : "bad";
  const badge = (txt, cls) => `<span class="bdg ${cls}">${txt}</span>`;
  const chOf = (pos, lv) => lv === "干" ? P[pos].stem : P[pos].branch;
  const pairRels = (a, b, lv) => (D.relRaw || []).filter((r) => r.pillars === a + b && (lv === "干") === r.type.startsWith("天干"));
  const gapBadges = (a, b, lv) => { const rs = pairRels(a, b, lv); if (rs.length) return rs.map((r) => badge(REL_SHORT(r.type), REL_CLS(r.type))).join("");
    const w = wxRel(chOf(a, lv), chOf(b, lv)); return badge((w.d === "l" ? "◁" : "") + w.t + (w.d === "r" ? "▷" : ""), w.t === "生" ? "sheng" : w.t === "克" ? "ke" : "bi"); };
  const chart = (full) => { let h = `<div class="bz${full ? "" : " mini"}">`;
    ORDER.forEach((k, i) => { const p = P[k], col = i * 2 + 1, day = k === "日";
      const cell = (row, cls, inner) => `<div class="c ${cls}${day ? " day" : ""}" style="grid-column:${col};grid-row:${row}">${inner}</div>`;
      h += cell(1, "h", `<b>${k}柱・${day ? "日主" : p.god}</b>${full ? `<span>${HEAD[k][0]}</span><small>${HEAD[k][1]}</small>` : ""}`);
      const big = (ch) => `${!(day && ch === p.stem) && helps(ch) ? `<i class="bs">帮身</i>` : ""}<span class="ch el-${EL[ch]}">${ch}</span><em class="el-${EL[ch]}">${EL[ch]}</em>`;
      h += cell(2, "g", big(p.stem) + (full ? `<i class="sd">${SIDE[k][0]}</i>` : ""));
      h += cell(3, "g" + (full ? "" : " last"), big(p.branch) + (full ? `<i class="sd">${SIDE[k][1]}</i>` : ""));
      if (full) {
        h += cell(4, "r", `<div class="hid">${p.hidden.map((x) => `<span>${c(x.s)}<small>${x.g}</small></span>`).join("")}</div>`);
        h += cell(5, "r", `<span class="chip" style="margin:0">${p.stage}</span><small style="color:var(--muted);margin-top:.6mm">${STAGE_NOTE[k]}</small>`);
        h += cell(6, "r last", `<div style="line-height:1.2">${p.shensha.map((s) => `<span class="mk${(M.SHENSHA_YEAR_TONE[s] || (s === "禄神" ? "吉" : "")) === "吉" ? " g" : ""}">${s}</span>`).join("")}</div>`);
      } });
    for (let i = 0; i < 3; i++) { const a = ORDER[i], b = ORDER[i + 1], col = i * 2 + 2;
      h += `<div class="gap" style="grid-column:${col};grid-row:2">${gapBadges(a, b, "干")}</div><div class="gap" style="grid-column:${col};grid-row:3">${gapBadges(a, b, "支")}</div>`; }
    if (full) h += `<div class="side" style="grid-column:8;grid-row:2">表现性格</div><div class="side" style="grid-column:8;grid-row:3">内在性格</div>`;
    return h + "</div>"; };
  page(`<div class="kicker">CHART</div><h1 class="title">命盘总览</h1>
  <p class="lead">从右到左是年、月、日、时四柱。上面一行（天干）是你表现出来的样子，下面一行（地支）是你内在的性格。柱与柱之间的小标签，是两个字之间的关系，下一页用白话解释。</p>
  ${chart(true)}
  <div class="kv" style="margin-top:4mm">
    <div><span>日主</span>${c(dm)}${dmEl}</div><div><span>命宫</span>${gz(D.extras.mingGong)}</div><div><span>胎元</span>${gz(D.extras.taiYuan)}</div><div><span>胎息</span>${gz(D.extras.taiXi)}</div>
    <div><span>年空亡</span>${D.yearVoid.join("")}</div><div><span>日空亡</span>${D.dayVoid.join("")}</div><div><span>命卦</span>${D.personYear.guaName}</div><div><span>调候</span>${(D.dms.tiyao && D.dms.tiyao.stems || []).join("")}</div>
  </div>
  <div class="card" style="margin-top:3mm"><h3>一句话看你</h3>
    <p style="margin:0">你的日主是 <b>${c(dm)}${dmEl}</b>，${strengthPlain}。对你最有帮助的五行是 ${useful.map((e) => `<b class="el-${e}">${e}</b>`).join("、")}。命格是 <b>${D.pattern.name}</b>。</p>
    <div class="terms">${D.dms.category}；日主分数 ${D.dms.score} 分；${sp ? sp.name + "，" : ""}天干用神 ${(D.dms.usefulElementsByStem || []).join("")}，地支用神 ${(D.dms.usefulElementsByBranch || []).join("")}；命格取法：${D.pattern.method}</div>
  </div>
  ${note("与 portal「八字全解」同一画法：帮身标签、每个位置代表谁、柱间合/生/破/刑/害标签、藏干十神、十二长生、神煞（绿 = 吉星）。")}`, { toc: "命盘总览" });
  
  /* 4 relations */
  const good = [], watch = [];
  for (const r of D.relRaw || []) { const [a, b] = [...r.pillars]; const lv = r.type.startsWith("天干") ? "干" : "支";
    (/合/.test(r.type) ? good : watch).push({ b: badge(REL_SHORT(r.type), REL_CLS(r.type)), dist: r.distance,
      head: `<b>${WHO(a, lv)}</b> 与 <b>${WHO(b, lv)}</b> 之间`, text: M.RELATION_PLAIN_EXPLANATION_ZH[r.type] + (r.distance > 1 && !/遥合/.test(r.type) ? "（两个位置隔得远，影响较轻）" : ""),
      term: `${a}${lv}${chOf(a, lv)} × ${b}${lv}${chOf(b, lv)}：${r.detail}` }); }
  for (let i = 0; i < 3; i++) for (const lv of ["干", "支"]) { const a = ORDER[i], b = ORDER[i + 1]; if (pairRels(a, b, lv).length) continue;
    const w = wxRel(chOf(a, lv), chOf(b, lv)); const [g, t] = w.d === "l" ? [b, a] : [a, b];
    const item = { b: badge((w.d === "l" ? "◁" : "") + w.t + (w.d === "r" ? "▷" : ""), w.t === "生" ? "sheng" : w.t === "克" ? "ke" : "bi"), dist: 1,
      head: w.t === "比" ? `<b>${WHO(a, lv)}</b> 与 <b>${WHO(b, lv)}</b> 之间` : w.t === "生" ? `<b>${WHO(g, lv)}</b> 支持 <b>${WHO(t, lv)}</b>` : `<b>${WHO(g, lv)}</b> 管着 <b>${WHO(t, lv)}</b>`,
      text: M.WUXING_RELATION_EXPLANATION_ZH[w.t], term: `${g}${lv}${chOf(g, lv)}${EL[chOf(g, lv)]}${w.t}${t}${lv}${chOf(t, lv)}${EL[chOf(t, lv)]}` };
    (w.t === "克" ? watch : good).push(item); }
  const groupsTxt = (D.groups || []).map((g) => ({ b: badge(g.type.replace("局", ""), "he"), head: g.positions.map((p) => `<b>${WHO(p, "支")}</b>`).join("、"),
    text: `这几个位置连成一组「${g.element}局」，${g.element}的力量明显变强。${useful.includes(g.element) ? `${g.element}正是对你有帮助的五行，是加分。` : `${g.element}不是对你最有帮助的五行，要靠用神来平衡。`}`, term: g.detail }));
  const relList = (arr) => arr.length ? `<div class="rl2">${arr.sort((x, y) => x.dist - y.dist).map((x) => `<div class="b">${x.b}</div><div>${x.head}：${x.text.replace(/。$/, "")}。 <span class="terms il">${x.term}</span></div>`).join("")}</div>` : `<p style="color:var(--muted)">没有。</p>`;
  page(`<div class="kicker">RELATIONSHIPS</div><h1 class="title">四柱之间的关系</h1>
  <p class="lead">八字里每个位置都代表你生命中的某些人（见页底小表）。两个字之间「合」就是互相吸引、合作；「生」是支持；「冲、刑、害、破」是摩擦和变动。上一页命盘里柱与柱之间的小标签，就是下面这些关系。</p>
  <div class="sec">互相帮助的组合</div>${relList([...good])}
  ${groupsTxt.length ? `<div class="sec">连成一片的力量</div>${relList(groupsTxt.map((x) => ({ ...x, dist: 1 })))}` : ""}
  <div class="sec">要多留意的组合</div>${relList([...watch])}
  <div class="well" style="margin-top:auto;font-size:8.5pt;line-height:1.7"><b>每个位置代表谁：</b>${["年干","年支","月干","月支","日干","日支","时干","时支"].map((k) => `${k} = ${M.WHO_PLAIN_ZH[k]}`).join("；")}</div>
  ${note("文字沿用 portal 八字全解里点标签时出现的白话（RELATION_PLAIN_EXPLANATION、WHO_PLAIN），保证报告和网页说法一致。")}`, { toc: "四柱之间的关系" });
  
  /* 5 wuxing */
  const maxW = Math.max(...D.wuxing.map((w) => w.score));
  const maxG = Math.max(...D.tenGods.map((t) => t[1])) || 1;
  page(`<div class="kicker">FIVE ELEMENTS</div><h1 class="title">五行与日主强弱</h1>
  <p class="lead">八个字里每种五行占多少分（共 8 分）。分数越高，那种能量在你身上越明显。</p>
  <div class="grid2">
    <div class="card"><h3>五行分配</h3><div class="bars">${["木","火","土","金","水"].map((e) => { const w = D.wuxing.find((x) => x.element === e) || { score: 0, percent: 0 }; return `<div class="row"><b class="el-${e}">${e}</b><div class="track"><div class="fill bg-${e}" style="width:${w.score / maxW * 100}%"></div></div><span>${w.score}</span></div>`; }).join("")}</div>
      <div class="well" style="margin-top:3mm;display:flex;align-items:center;gap:4mm"><span class="big el-${dmEl}">${D.dms.score}</span><span style="font-size:9.5pt">日主分数（满分 8）<br><b>${strengthPlain}</b></span></div>
      <div class="terms">日主分数 = 日主五行 + 印星五行（含官杀生印加分）；4 分以上身强，6.5 以上从强。</div>
    </div>
    <div class="card"><h3>十神分数</h3><div class="bars">${D.tenGods.map(([g, s]) => `<div class="row"><span>${g}</span><div class="track"><div class="fill" style="width:${s / maxG * 100}%"></div></div><span>${s}</span></div>`).join("")}</div>
      <p style="font-size:9pt;color:var(--muted);margin-top:2mm">分数最高的三项，就是「金钱观与创富方式」那一页的主角。</p></div>
  </div>
  `, { toc: "五行与日主强弱" });
  const ysT = D.dms.usefulElementsByStem || [], ybT = D.dms.usefulElementsByBranch || [];
  const avoidEls = sp ? sp.avoidElements : ["木", "火", "土", "金", "水"].filter((e) => !useful.includes(e));
  const advCard = (e) => `<div class="card" style="border-color:#b9d1c0;background:#f4f8f5;padding:3mm 4mm"><h3 class="ok">宜・喜${e}</h3><ul class="adv">
    <li>颜色：${ADV[e].color}</li><li>方位：${ADV[e].direction}</li><li>幸运数字：${ADV[e].numbers}；吉时：${ADV[e].time}</li><li>较走运：${ADV[e].season}</li>
    <li>居家：${ADV[e].home}</li><li>运动：${ADV[e].sport}</li><li>适合行业：${INDU[e]}</li><li>健康多注意：${ADV[e].health}</li></ul></div>`;
  page(`<div class="kicker">FAVORABLE ELEMENTS</div><h1 class="title">对你有帮助的五行</h1>
  <p class="lead">${ysT.join() === ybT.join() ? "天干、地支用神" : "用神"}：<b>${useful.join("＞")}</b>。这些是对你有帮助的五行，日常多用它们的颜色、方位、数字等，可以借外力补运。</p>
  ${useful.length > 1 ? `<p><b style="color:var(--gold)">首选：${useful[0]}。</b>${sp ? `你的八字力量集中在一边，要顺着整盘最强的力量走，所以次序是${useful.join("＞")}。` : `次序按你出生的季节排出先后，越前面越优先。`}</p>` : ""}
  <div class="grid2" style="gap:3mm">${useful.map(advCard).join("")}</div>
  ${avoidEls.length ? `<div class="card" style="margin-top:3mm;border-color:#e7c1b9;background:#fbf1ee;padding:3mm 4mm"><h3 class="ng">少用・对你帮助不大的五行（${avoidEls.join("、")}）</h3><ul class="adv">
    <li>颜色：避免大面积使用${avoidEls.map((e) => CSH[e]).join("、")}（装潢、衣着、车子）</li><li>方位：睡房、办公桌朝向尽量不选${avoidEls.map((e) => DSH[e]).join("、")}方</li></ul></div>` : ""}
  <div class="terms">用神依讲义 p.49；排序依喜用提要 pp.76-80${sp ? "（从格依日主分数）" : ""}；建议依 pp.82-84；行业依 pp.147-148。</div>
  ${note("与 portal 八字全解「用神」说明同一内容（宜・喜X 卡片 + 少用）。")}`, { toc: "对你有帮助的五行" });
  
  
  /* 6 personality */
  const PORDER = ["执行型", "经营型", "创作型", "智慧型", "管理型"];
  const PPLAIN = { 执行型: "行动派：独立、果断，说做就做。", 经营型: "看得见机会和生意：爱交朋友、有竞争心，懂得让钱流动起来。", 创作型: "有创意、会表达：点子多、有手艺，也懂得把它展现出来。",
    智慧型: "爱思考、有学问：重学习，有见解，有专业知识。", 管理型: "有条理、负责任：能稳稳地管好人、规矩和钱。" };
  const PWORK = { 执行型: "适合要冲、要拍板、要自己扛结果的工作。", 经营型: "适合销售、生意、谈判和需要人脉的工作。", 创作型: "适合设计、内容、技术手艺和需要表现的工作。",
    智慧型: "适合研究、教学、顾问和需要专业的工作。", 管理型: "适合管理团队、财务、制度和需要稳定的工作。" };
  const pers = PORDER.map((t) => (D.personality || []).find((x) => x.type === t) || { type: t, score: 0, gods: [] });
  const ptop = [...pers].sort((a, b) => b.score - a.score).slice(0, 2);
  const S = Math.max(3, Math.ceil(Math.max(...pers.map((x) => x.score))));
  const pt = (i, v) => { const a = (-90 + i * 72) * Math.PI / 180, r = 34 * v / S; return [50 + r * Math.cos(a), 52 + r * Math.sin(a)]; };
  const radar = `<svg class="radar" viewBox="0 0 100 100" style="width:88mm;height:88mm">
    ${[...Array(S)].map((_, k) => `<polygon points="${PORDER.map((_, i) => pt(i, k + 1).join(",")).join(" ")}" fill="none" stroke="#e4dccd" stroke-width=".3" ${k + 1 < S ? 'stroke-dasharray="1 1"' : ""}/>`).join("")}
    ${PORDER.map((_, i) => `<line x1="50" y1="52" x2="${pt(i, S)[0]}" y2="${pt(i, S)[1]}" stroke="#e4dccd" stroke-width=".3"/>`).join("")}
    <polygon points="${pers.map((x, i) => pt(i, x.score).join(",")).join(" ")}" fill="rgba(173,138,70,.35)" stroke="#ad8a46" stroke-width=".7"/>
    ${pers.map((x, i) => `<circle cx="${pt(i, x.score)[0]}" cy="${pt(i, x.score)[1]}" r="${ptop.includes(x) ? 1.6 : 1}" fill="#ad8a46"/>`).join("")}
    ${pers.map((x, i) => { const [lx, ly] = pt(i, S * 1.28); return `<text x="${lx}" y="${ly}" text-anchor="middle" font-weight="${ptop.includes(x) ? 800 : 500}" fill="${ptop.includes(x) ? "#a6392c" : "#1d1813"}">${x.type}</text><text x="${lx}" y="${ly + 4.4}" text-anchor="middle" fill="#7a6f62">${x.score}</text>`; }).join("")}
  </svg>`;
  page(`<div class="kicker">PERSONALITY TYPES</div><h1 class="title">五行人格</h1>
  <p class="lead">把你八字里的十种性格力量分成五种类型（共 8 分）。分数高的类型，就是你做事最自然、最拿手的方式。你最突出的是 <b style="color:var(--seal)">${ptop.map((x) => `「${x.type}」`).join("和")}</b>。</p>
  <div style="display:grid;grid-template-columns:70mm 1fr;gap:4mm;align-items:center">
    <div style="text-align:center">${radar.replace("width:88mm;height:88mm", "width:70mm;height:70mm")}</div>
    <div>${pers.map((x) => `<div style="display:grid;grid-template-columns:15mm 22mm 1fr;gap:2mm;align-items:center;padding:1.2mm 0;border-bottom:.2mm dashed var(--line);font-size:8.6pt;line-height:1.45">
      <b${ptop.includes(x) ? ' style="color:var(--seal)"' : ""}>${x.type}</b>
      <div class="bars" style="margin:0"><div class="row" style="grid-template-columns:1fr 7mm;margin:0"><div class="track"><div class="fill" style="width:${x.score / 8 * 100}%"></div></div><span>${x.score}</span></div></div>
      <div>${PPLAIN[x.type]}<span class="terms il">${x.gods.map((g) => `${g.god} ${g.score}`).join("+")}</span></div></div>`).join("")}</div>
  </div>
  <div style="margin-top:3mm" id="ai-personality"><div class="ai"><p class="ai-wait">AI 白话解读生成中…</p></div></div>
  <div class="terms">执行型 = 比肩+七杀，经营型 = 劫财+偏财，创作型 = 伤官+食神，智慧型 = 正印+偏印，管理型 = 正财+正官；日干不计，月支 ×2，不论合化。</div>`, { toc: "五行人格" });
  
  
  /* 7 day master */
  const STEM_IMG = { 甲:"参天大树", 乙:"花草藤蔓", 丙:"太阳", 丁:"烛火灯光", 戊:"高山城墙", 己:"田园沃土", 庚:"刀剑矿石", 辛:"珠宝钻石", 壬:"江河大海", 癸:"雨露泉水" };
  const dp = D.dpp || {};
  const celeb = (dp.celebrities || []).map((x) => x.replace(/（.*$/, "").replace(/\s+[A-Za-z].*$/, "")).join("、");
  page(`<div class="kicker">CORE ELEMENT</div><h1 class="title">你的日主：<em>${dm}${dmEl}</em></h1>
  <div style="display:flex;gap:5mm;align-items:stretch">
    <div style="flex:0 0 40mm;border-radius:3mm;background:linear-gradient(150deg,#efe3c8,#d9c39a);display:grid;place-items:center;text-align:center;padding:3mm 0">
      <div><div class="big serif el-${dmEl}" style="font-size:52pt">${dm}</div><div style="font-size:10pt;margin-top:1mm">像${STEM_IMG[dm]}</div></div></div>
    <div style="flex:1;display:flex;flex-direction:column;gap:2.5mm">
      <div><b style="font-size:13pt;color:var(--gold)">${gz(P["日"].stem + P["日"].branch)} 日柱</b> <span style="font-size:9pt;color:var(--muted)">${dp.specialTitle || ""}</span></div>
      <div class="grid2" style="gap:3mm;flex:1">
        <div class="card" style="border-color:#b9d1c0;background:#f4f8f5;padding:3mm"><b class="ok" style="font-size:9pt">正面意象</b><p style="margin:1mm 0 0;font-size:9.5pt;font-weight:700">${dp.positiveImagery || ""}</p></div>
        <div class="card" style="border-color:#e7c1b9;background:#fbf1ee;padding:3mm"><b class="ng" style="font-size:9pt">负面意象</b><p style="margin:1mm 0 0;font-size:9.5pt;font-weight:700">${dp.negativeImagery || ""}</p></div>
      </div>
    </div>
  </div>
  <p style="font-size:9.3pt;line-height:1.7;margin-top:3.5mm">${dp.personality || ""}</p>
  <div class="grid2" style="gap:4mm">
    <div><b class="ok" style="font-size:9pt">正面特质</b><div style="margin-top:1mm">${(dp.positiveTraits || []).map((t) => `<span class="chip good">${t}</span>`).join("")}</div></div>
    <div><b class="ng" style="font-size:9pt">负面特质</b><div style="margin-top:1mm">${(dp.negativeTraits || []).map((t) => `<span class="chip bad">${t}</span>`).join("")}</div></div>
  </div>
  <div class="grid2" style="gap:2.5mm 5mm;margin-top:2.5mm;font-size:9.2pt;line-height:1.6">
    ${[["爱情观", dp.loveOutlook], ["事业观", dp.careerOutlook], ["财务观", dp.financeOutlook], ["健康观", dp.healthOutlook]].map(([k, v]) => `<div style="border-top:.2mm solid var(--line);padding-top:1.5mm"><span style="color:var(--muted);font-size:8.5pt">${k}</span><br><b>${v || "－"}</b></div>`).join("")}
  </div>
  ${celeb ? `<p style="font-size:9pt;margin-top:2.5mm;color:var(--muted)">同日柱的名人：<span style="color:var(--ink)">${celeb}</span></p>` : ""}
  <div class="terms">日柱直断：dayPillarProfiles（${dp.ganzhi || ""}）；十天干意象：21天创造财富 讲义 bzday4。</div>
  ${note("内容与 portal 八字全解「日柱直断」相同。英文版标题用 Core Element（不用 Day Master）。")}`, { toc: "你的日主" });
  
  
  /* 8 money style */
  const caiStems = ({ 木:["甲","乙"], 火:["丙","丁"], 土:["戊","己"], 金:["庚","辛"], 水:["壬","癸"] })[caiEl];
  const yang = ["甲","丙","戊","庚","壬"].includes(dm);
  const zheng = caiStems.find((s) => ["甲","丙","戊","庚","壬"].includes(s) !== yang);
  const pian = caiStems.find((s) => s !== zheng);
  const en = D.dms.energies || {};
  page(`<div class="kicker">MONEY</div><h1 class="title">你的赚钱模式</h1>
  <div style="display:flex;gap:4mm;align-items:stretch;margin-bottom:4mm">
    <div class="card" style="flex:1;text-align:center"><div class="big el-${caiEl}">${zheng}</div><b>正财</b><p style="font-size:9pt;margin:1mm 0 0">稳定的收入：薪水、长期生意</p></div>
    <div class="card" style="flex:1;text-align:center"><div class="big el-${caiEl}">${pian}</div><b>偏财</b><p style="font-size:9pt;margin:1mm 0 0">机会财：投资、副业、奖金</p></div>
    <div class="card" style="flex:2"><h3>一句话</h3><p>${dm}${dmEl}的财是<b class="el-${caiEl}">${caiEl}</b>（${dmEl}克${caiEl}）。${D.wealth.wealthDna.label}</p></div>
  </div>
  ${(() => { const w = en.wealth, g = en.guiJiaKang; if (!w) return "";
    const el = w.element, ok = useful.includes(el);
    const intro = w.family === "比劫" ? `你的财富能量是「${el}」——和你同一种五行的力量（朋友、伙伴、同行）。你的八字适合和合作伙伴、朋友、同行一起赚钱，借团队和人脉的力量，而不是一个人硬拼。`
      : `你的财富能量是「${el}」——就是你的财星。你本身有力量去开拓，自己经营、理财、做生意都适合，把力气用在能赚钱的事上最顺。`;
    const box = ok ? `<div class="lst g" style="margin:2mm 0"><b class="ok">宜：${el}也是你的用神，可放心借${el}的能量招财</b><div style="margin-top:1mm">怎样「借${el}」：</div><ul>${(M.ELEMENT_BORROW_ZH[el] || []).map((t) => `<li>${t}</li>`).join("")}<li>吉时：${ADV[el].time}，重要的事可安排在这段时间</li></ul><div style="margin-top:1mm">用${el}赚钱：适合行业：${INDU[el]}</div></div>`
      : `<div class="lst b" style="margin:2mm 0"><b class="ng">注意：${el}不是你的用神</b><ul><li>不宜刻意大量使用${CSH[el]}、${DSH[el]}方来「催财」</li><li>先补用神（${useful.join("、")}），自身底气够了才驾驭得住财</li></ul></div>`;
    const gp = g ? (g.family === "印星" ? `你的贵家康能量是「${g.element}」——生你、支持你的力量。你的贵人、家庭和健康，主要来自长辈、老师、学习和身边愿意支持你的人：多和他们保持往来、多学习充电，身心和家庭都会更稳。`
      : `你的贵家康能量是「${g.element}」——你发挥出来的才华和付出。你的贵人、家庭和健康，来自多表达、多分享、多照顾别人：把能力用出去，人缘和身心都会更好。`) : "";
    return `<div class="card" style="padding:3mm 4mm"><h3>财富能量：<span class="el-${el}">${el}</span></h3><p style="font-size:9.3pt;margin:0">${intro}</p>${box}
      <p style="font-size:9pt;color:#4b4239;margin:0">你的财星（钱本身）：${D.wealth.wealthDna.wealthElement}。正财是稳定收入、守得住的财；偏财是投资、副业、机会财。财富能量讲「怎样去求财」，财星讲「钱本身」，两者不一定相同。</p>
      <div class="terms">财富能量＝${w.family}。依用神取向：身强（或从弱）取财星，身弱（或从强）取比劫。</div></div>
    ${g ? `<div class="card" style="padding:3mm 4mm;margin-top:3mm"><h3>贵家康能量（贵人・家庭・健康）：<span class="el-${g.element}">${g.element}</span></h3><p style="font-size:9.3pt;margin:0">${gp}</p><p style="font-size:9.3pt;margin:1mm 0 0">生活中可以多借${g.element}的能量：${CSH[g.element]}，多往${DSH[g.element]}方。</p>
      <div class="terms">贵家康＝${g.family}。依用神取向：身强（或从弱）取食伤，身弱（或从强）取印星。</div></div>` : ""}`; })()}
  <div class="terms">财星 = 日主所克；财富能量/贵家康能量依 chartEnergies（老师 2027 报告）。</div>`, { toc: "你的赚钱模式" });
  
  /* 9 cai wei + lu wei */
  const R = 40, cx = 50, cy = 50;
  const compass = (hi, hiColor) => `<svg viewBox="0 0 100 100" style="width:44mm;height:44mm">
    <circle cx="50" cy="50" r="48" fill="#fff" stroke="#e4dccd" stroke-width=".6"/><circle cx="50" cy="50" r="30" fill="#fbf8f2" stroke="#e4dccd" stroke-width=".4"/>
    ${MOUNTAINS.map((m, i) => { const a = (i * 15 - 90) * Math.PI / 180, a1 = ((i - .5) * 15 - 90) * Math.PI / 180; const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      const on = hi.includes(m);
      return `<line x1="${cx + 30 * Math.cos(a1)}" y1="${cy + 30 * Math.sin(a1)}" x2="${cx + 48 * Math.cos(a1)}" y2="${cy + 48 * Math.sin(a1)}" stroke="#e4dccd" stroke-width=".4"/>
      ${on ? `<circle cx="${x}" cy="${y}" r="5.2" fill="${hiColor}"/>` : ""}<text x="${x}" y="${y + 2}" font-size="5.4" text-anchor="middle" fill="${on ? "#fff" : "#1d1813"}" font-weight="${on ? 700 : 400}">${m}</text>`; }).join("")}
    <text x="50" y="27" font-size="4.6" text-anchor="middle" fill="#7a6f62">北</text><text x="50" y="77" font-size="4.6" text-anchor="middle" fill="#7a6f62">南</text>
    <text x="76" y="51.5" font-size="4.6" text-anchor="middle" fill="#7a6f62">东</text><text x="24" y="51.5" font-size="4.6" text-anchor="middle" fill="#7a6f62">西</text>
    <circle cx="50" cy="50" r="1.6" fill="#a6392c"/></svg>`;
  page(`<div class="kicker">AT HOME</div><h1 class="title">财位与禄位</h1>
  <p class="lead">财位和禄位选一个布置就好，不分身强身弱。找到房子的中心点，再按指南针找到下面圈出的方位，在那里放保险箱或聚宝盆。</p>
  <div class="grid2">
    <div class="card" style="text-align:center"><h3>本命财位 · 引动财运</h3>${compass(caiMts, "#ad8a46")}
      <div>${caiMts.map((m) => `<span class="chip">${m}</span>`).join("")}</div><div style="font-size:9pt;font-weight:700;color:var(--gold)">${caiDirs}</div>
      <p style="font-size:9pt;margin-top:2mm">有助事业与收入：头脑更清楚，判断更准。</p></div>
    <div class="card" style="text-align:center"><h3>本命禄位 · 引动福气</h3>${compass([luMt], "#4b6b57")}
      <div><span class="chip good">${luMt}</span></div><div style="font-size:9pt;font-weight:700;color:var(--jade)">${DIRZ[WV.luWei.compass]}</div>
      <p style="font-size:9pt;margin-top:2mm">「禄」不只是钱，也包括福气和安稳。</p></div>
  </div>
  <div class="card" style="margin-top:3mm;padding:2.5mm 4mm;display:grid;grid-template-columns:1fr auto;gap:4mm;align-items:center">
    <div><h3 style="margin:0">大财库：帮你守住钱</h3><p style="font-size:9pt;margin:1mm 0 0">财位帮钱进来，财库帮钱留得住，两处都可以布置。财库的地方要保持整洁，不要堆杂物。</p></div>
    <div style="text-align:right">${WV.remedies.map((r) => `<div style="font-size:9.5pt"><b style="color:var(--gold)">${r.branch}・${DIRZ[r.compass]}</b>　${r.object}</div>`).join("")}</div>
  </div>
  <div class="sec">怎样在家里找到它</div>
  <div class="grid3">
    <div class="well"><b>① 量宅向</b><p style="font-size:9pt;margin:1mm 0 0">有地房产站在屋外面向房子量；公寓面向阳台或最大的窗量。</p></div>
    <div class="well"><b>② 找中心</b><p style="font-size:9pt;margin:1mm 0 0">平面图画成长方形，两条对角线的交点就是中心。</p></div>
    <div class="well"><b>③ 叠上罗盘</b><p style="font-size:9pt;margin:1mm 0 0">把上面的 24 山图按度数转好，叠在平面图上。</p></div>
  </div>
  <div class="terms">财位 = 日主之财（${WV.caiWei.element}）所属的 24 山（老师报告的规则，老板裁定 2026-12-30）；禄位 = ${dm}禄在${luMt}；大财库 = ${WV.majorVaultBranches.join("")}。土为财时（日主属木）暂取辰戌丑未，待确认。</div>
  <div class="grid2" style="margin-top:3mm;gap:4mm">
    <div class="card" style="padding:3mm 4mm"><h3>适合的投资类型</h3><p style="margin:0">比较适合你的资产类型是 <b style="color:var(--gold)">${D.wealth.investmentTiming.assetRecommendation.description}</b>（例如${D.wealth.investmentTiming.assetRecommendation.examples}），因为这和你命里财星的五行「${D.wealth.investmentTiming.wealthElement}」相符。</p></div>
    <div class="card" style="padding:3mm 4mm"><h3>恐惧／追求</h3>${D.wealth.fearPursuit.entries.map((e) => `<div style="font-size:9pt;line-height:1.55;margin-bottom:1.5mm"><b style="color:var(--gold)">${e.god}</b><br>怕：${e.fear}<br>求：${e.pursuit}</div>`).join("")}</div>
  </div>
  ${note("新功能：portal 目前没有「本命财位 / 禄位」，课程资料里也还没找到规则表。土为财时取哪几山待老板确认。")}`, { toc: "财位与禄位" });
  
  /* 10 gui ren */
  const ANIMAL = { 子:"鼠",丑:"牛",寅:"虎",卯:"兔",辰:"龙",巳:"蛇",午:"马",未:"羊",申:"猴",酉:"鸡",戌:"狗",亥:"猪" };
  const branches = D.pillars.map((p) => p.branch);
  const haveGui = D.guiRen.filter((b) => branches.includes(b));
  page(`<div class="kicker">HELPERS</div><h1 class="title">贵人在哪里</h1>
  <div class="grid2">
    <div class="card"><h3>你的天乙贵人</h3>
      <div style="display:flex;gap:4mm;margin:2mm 0 3mm">${D.guiRen.map((b) => `<div class="well" style="flex:1;text-align:center"><div class="big">${c(b)}</div>属${ANIMAL[b]}</div>`).join("")}</div>
      <p>遇到困难时最容易出手帮你的人。${haveGui.length ? `你的八字里已经有 ${haveGui.map(c).join("、")}，是带着贵人出生的。` : "你的八字里没有，但家人、同事、合伙人的八字里有，他们就能成为你的贵人。"}</p>
      <div class="terms">天乙贵人以日干${dm}查：${D.guiRen.join("、")}。</div></div>
    <div class="card"><h3>其他助力</h3>
      <p><span class="chip">文昌 ${c(D.wenChang)}</span> 学习、考试、写作的助力。</p>
      <p><span class="chip">驿马 ${c(D.yiMa)}</span> 走动、出差、换环境带来的机会。</p>
      <p><span class="chip">桃花 ${c(D.taoHua)}</span> 人缘与人脉。</p>
      <div class="terms">以年支/日支查神煞（老师「八字分析」软件规则）。</div></div>
  </div>
  <div class="sec">你命里的贵人类型</div>
  <div class="grid2">${(D.wealth.benefactorResources || []).map((b) => `<div class="card"><h3>${b.benefactorType}</h3><p>${b.description}</p><div class="terms">${b.pillar}柱 · ${b.starLabel}</div></div>`).join("") || `<div class="well">（无）</div>`}</div>`, { toc: "贵人在哪里" });
  
  /* 11 three stars */
  const groups = [
    { name: "财库星", set: "辰戌丑未", meaning: "守财、稳定、能存钱", inner: "适合把钱投资在自己身上：房产、家族生意。", outer: "可以在外地或海外发展、投资。", both: "本地外地都能发展，也可以两边投资。" },
    { name: "驿马星", set: "寅申巳亥", meaning: "走动、奔波、开拓", inner: "家乡马：先在家乡起步，再往外延伸。", outer: "外乡马：先在外地起步，再回家乡发展。", both: "从外地或家乡起步都理想。" },
    { name: "桃花星", set: "子午卯酉", meaning: "人缘、人脉、魅力", inner: "内桃花：对夫妻感情有帮助，家庭和谐。", outer: "外桃花：在外人缘好，人脉就是钱脉。", both: "家庭和外面的人际关系都好。" },
  ];
  const donut = (pct) => `<svg viewBox="0 0 42 42" style="width:24mm;height:24mm"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#efe7d8" stroke-width="5"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#ad8a46" stroke-width="5" stroke-dasharray="${pct} ${100 - pct}" stroke-dashoffset="25"/><text x="21" y="24" font-size="9" text-anchor="middle" font-weight="800" fill="#1d1813">${pct}%</text></svg>`;
  page(`<div class="kicker">WEALTH STARS</div><h1 class="title">三颗财富星</h1>
  <p class="lead">看你的四个地支里，各有几个属于这三组。每有一个算 25%，75% 以上算多。日柱、时柱算「内」，年柱、月柱算「外」。</p>
  ${groups.map((g) => { const hits = D.pillars.filter((p) => g.set.includes(p.branch)); const pct = hits.length * 25;
    const inn = hits.some((p) => p.pos === "日" || p.pos === "时"), out = hits.some((p) => p.pos === "年" || p.pos === "月");
    const verdict = !hits.length ? "你的八字里没有这颗星，可以借助大运、流年或身边的人。" : inn && out ? g.both : inn ? g.inner : g.outer;
    return `<div class="card" style="margin-bottom:3.5mm;display:grid;grid-template-columns:26mm 1fr 58mm;gap:4mm;align-items:center">
      ${donut(pct)}
      <div><h3>${g.name} <span style="font-weight:400;color:var(--muted);font-size:9pt">（${g.set}：${g.meaning}）</span></h3>
        <p style="margin:0">${verdict}</p><div class="terms">命中：${hits.map((p) => p.pos + "支" + p.branch).join("、") || "无"}</div></div>
      <div><div class="mini4">${["时","日","月","年"].map((k) => `<div class="${g.set.includes(P[k].branch) ? "hit" : ""}"><b>${P[k].branch}</b></div>`).join("")}</div><div class="io"><span>内</span><span>外</span></div></div>
    </div>`; }).join("")}
  ${note("portal 目前只有「财库」与地支性格，百分比和内外判断是新功能。")}`, { toc: "三颗财富星" });
  
  /* 12 career */
  const mEl = EL[P["月"].branch];
  const IND = { 木:"教育、出版、园艺、医药、服装、家具", 火:"餐饮、能源、电子、传媒、美容、演艺", 土:"房地产、建筑、农业、仓储、管理、中介", 金:"金融、机械、汽车、五金、法律、科技硬件", 水:"物流、贸易、旅游、水产、咨询、互联网" };
  const cp = D.wealth.careerPalace;
  page(`<div class="kicker">CAREER</div><h1 class="title">适合的行业</h1>
  <p class="lead">看对你有帮助的五行，找出最顺手的行业。已经在做的行业做得好，就不必换，只要发挥长处。</p>
  <div>
    <div class="card"><h3>按对你有帮助的五行</h3>${useful.map((e) => `<p><b class="el-${e}">${e}</b>：${INDU[e]}</p>`).join("")}<div class="terms">用神择业法</div></div>
  </div>
  <div class="sec">你的事业原型：${cp.archetype}</div>
  <div class="grid2">
    <div class="card"><p><b>看重：</b>${cp.valueFocus}</p><p><b>特质：</b>${cp.traits}</p><p><b>创造价值的方式：</b>${cp.valueCreationMethod}</p></div>
    <div class="card"><p><b>隐藏才能：</b></p><div>${(cp.hiddenTalents || []).map((t) => `<span class="chip">${t}</span>`).join("")}</div>
      <p style="margin-top:2mm"><b>适合：</b>${cp.businessType}（${cp.businessTypeMeta.risk}，${cp.businessTypeMeta.income}）</p></div>
  </div>
  <div class="terms">事业宫：月支本气十神 ${cp.monthMainQiGod}（财富八字）。</div>
  ${note("「月令择业」行业表是占位：portal 没有这张表，课程资料里也还没找到，需要老板指出讲义出处。")}`, { toc: "适合的行业" });
  
  /* 13 ten gods money */
  const TG_TXT = {
    比肩: ["自主、讲义气，先花再说", "展销会、销售、人力资源、组织活动"], 劫财: ["敢拼敢冲，花钱也快", "业务开拓、合伙生意、竞争型行业"],
    食神: ["享受生活，钱要花得开心", "餐饮、设计、文化、写作"], 伤官: ["聪明有主见，愿为想法投资", "品牌、营销、演讲、创意"],
    偏财: ["眼光好，敢抓机会", "投资、贸易、中介、销售"], 正财: ["务实谨慎，积少成多", "财务、管理、稳定经营"],
    七杀: ["果断，敢承担风险", "开拓市场、解决难题、执行"], 正官: ["守规矩，赚得稳最重要", "商业培训、管理团队、法律咨询、公关"],
    偏印: ["独特想法，重兴趣多于钱", "研究、技术、玄学、专业服务"], 正印: ["重内涵，精神满足多于物质", "教学、品牌、策略、研究、辅导、文字工作"],
  };
  const top3 = D.tenGods.slice(0, 3);
  page(`<div class="kicker">MONEY MINDSET</div><h1 class="title">你的金钱观与创富方式</h1>
  <p class="lead">你八字里分数最高的三种「性格力量」，决定你怎样看待钱、怎样赚钱。</p>
  ${top3.map(([g, s], i) => `<div class="card" style="margin-bottom:4mm;display:grid;grid-template-columns:30mm 1fr;gap:5mm">
    <div style="text-align:center;border-right:.3mm solid var(--line)"><div style="font-size:8pt;color:var(--muted)">第 ${i + 1} 名</div><div class="serif" style="font-size:26pt;font-weight:900;color:var(--gold)">${g}</div><div style="font-size:9pt">${s} 分</div></div>
    <div><p><b>金钱观：</b>${TG_TXT[g][0]}。</p><p><b>适合的创富领域：</b>${TG_TXT[g][1]}</p></div>
  </div>`).join("")}
  <div class="terms">十神分数：日干不计，月支 ×2，地支按藏干分配（共 8 分），不论合化（五行人格同法）。</div>`, { toc: "金钱观与创富方式" });
  
  /* health */
  const H = D.health || {}, LG = D.lifeGrid || [];
  const BODY_SHORT = { 年: "头颈", 月: "胸部", 日: "腰腹", 时: "下身・腿脚" };
  const GM = M.GRID_MARK_PLAIN_ZH;
  const bodyHit = new Map(); for (const r of ((D.years || [])[0] || { a: { relations: [] } }).a.relations) { const m = r.match(/^(.)支被(冲|刑)/); if (m) bodyHit.set(m[1], [...(bodyHit.get(m[1]) || []), m[2]]); }
  const upG = LG.filter((g) => g.mark && g.year >= D.year && g.year < D.year + 10);
  const markSvg = (m) => m === "cross" ? `<svg viewBox="0 0 20 20"><path d="M4 4 L16 16 M16 4 L4 16" stroke="#c0392b" stroke-width="2.6" stroke-linecap="round"/></svg>`
    : `<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.2" fill="none" stroke="#c0392b" stroke-width="${m === "thick" ? 3.2 : 1.3}"/></svg>`;
  const lgRows = []; for (let i = 0; i < LG.length; i += 15) lgRows.push(LG.slice(i, i + 15));
  page(`<div class="kicker">HEALTH</div><h1 class="title">健康</h1>
  <div class="grid2" style="gap:3mm">
    ${(H.riskFlags || []).length ? `<div class="lst b" style="margin:0"><b class="ng">需留意</b><div style="font-size:10pt;font-weight:700;margin-top:1mm">${H.riskFlags.join("、")}</div></div>` : ""}
    ${(H.healthyFlags || []).length ? `<div class="lst g" style="margin:0"><b class="ok">体质基础较佳</b><div style="font-size:10pt;font-weight:700;margin-top:1mm">${H.healthyFlags.join("、")}</div></div>` : ""}
  </div>
  ${H.fiveElementAdvice ? `<div class="card" style="margin-top:3mm;padding:3mm 4mm;border-color:#e2cfa5;background:#fffaf0"><h3>日主五行养生（${H.fiveElementAdvice.element}）</h3>
    <p style="font-size:9pt;margin:0"><span style="color:var(--muted)">情绪：</span>${H.fiveElementAdvice.emotion}　<span style="color:var(--muted)">宜食：</span>${H.fiveElementAdvice.foods}</p>
    <p style="font-size:9pt;margin:1mm 0 0"><span style="color:var(--muted)">需留意：</span>${H.fiveElementAdvice.ailments}</p></div>` : ""}
  <div class="sec">四柱对应的身体部位</div>
  <p style="font-size:9pt;color:#4b4239;margin:0 0 2mm">八字的四柱从上到下，对应身体从头到脚的四段：年柱是头颈，月柱是胸部，日柱是腰腹，时柱是下身和腿脚。哪一年冲到或刑到哪一柱，那一年就多留意那一段身体。${bodyHit.size ? `<b>${D.year}年</b>被冲、刑到的柱已标红。` : `<b>${D.year}年</b>没有冲、刑到你的四柱。`}</p>
  <div class="kv" style="grid-template-columns:repeat(4,1fr)">${(H.pillarBodyRegions || []).map((p) => { const k = bodyHit.get(p.pillar); return `<div style="font-size:8.3pt;line-height:1.5;${k ? "background:#f6e1dd;outline:.3mm solid #d99b8e" : ""}"><b style="color:${k ? "var(--seal)" : "var(--gold)"};font-size:8.8pt">${p.pillar}柱・${BODY_SHORT[p.pillar] || ""}</b><br>${p.region}${k ? `<div class="ng" style="font-weight:700;margin-top:.8mm">${D.year}年多留意这段身体</div><div class="terms il" style="margin:0">流年${D.years[0].gz}${k.map((x) => x + p.pillar + "支").join("、")}</div>` : ""}</div>`; }).join("")}</div>
  <div class="terms">讲义：终极班 p.374（四柱与身体）、p.373（健康七大凶局）；冲／刑到的柱标红＝老板裁定（2026-12-29）；养生：日主五行。</div>
  <div class="sec">一生健康关口（六十甲子）</div>
  <p style="font-size:9.3pt;margin:0 0 2mm">${upG.length ? `未来十年要多照顾身体的年份：${upG.map((g) => `<b class="${g.mark === "thin" ? "" : "ng"}">${g.year}年</b>（${GM[g.mark].label}）`).join("、")}` : "未来十年没有特别需要提防的健康关口。"}</p>
  <div class="lg">${lgRows.map((row) => [...row].reverse().map((g) => `<div class="${g.year === D.year ? "now" : ""}"><span class="age${g.mark ? " mk" : ""}">${g.age}${g.mark ? markSvg(g.mark) : ""}</span><span class="${g.stemUseful ? "red" : ""}">${g.ganzhi[0]}</span><span class="${g.branchUseful ? "red" : ""}">${g.ganzhi[1]}</span></div>`).join("")).join("")}</div>
  <div class="lgl"><span>数字＝虚岁（由右至左）</span><span><b class="red">红字</b>＝对你有利的五行</span>${["thin", "thick", "cross"].map((m) => `<span><i>${markSvg(m)}</i>${GM[m].label}</span>`).join("")}<span><i style="background:#fff1cf;border-radius:1mm"></i>今年</span></div>
  <div style="font-size:8pt;line-height:1.45;margin-top:1.5mm;color:#4b4239">${["thin", "thick", "cross"].map((m) => `<div><b>${GM[m].label}：</b>${GM[m].text}</div>`).join("")}<div style="color:var(--muted)">这是健康与压力的提醒，帮你提早安排休息和体检，并不是预测寿命。</div></div>
  <div class="terms">标记规则由老师六十甲子图拟合（本站）；健康关 = 七大凶局 pp.301-318。</div>`, { toc: "健康" });
  
  /* 14 luck cycles with plain explanations */
  const LA = D.luckA || [];
  const halfShort = (h) => h.favourable ? `<b class="ok">顺</b> ${h.tenGod}运：${(M.LUCK_GOD_GOOD_ZH[h.tenGod] || "").split("——")[0]}` : `<b class="ng">慎</b> ${h.tenGod}运：小心${M.LUCK_GOD_BAD_ZH[h.tenGod] || ""}`;
  const halfLong = (h) => (h.favourable ? `这五年<b class="ok">对你有利</b>，走「${h.tenGod}运」，适合${M.LUCK_GOD_GOOD_ZH[h.tenGod] || ""}。`
    : `这五年<b class="ng">对你较不利</b>，走「${h.tenGod}运」：仍可${M.LUCK_GOD_GOOD_ZH[h.tenGod] || ""}，但要小心${M.LUCK_GOD_BAD_ZH[h.tenGod] || ""}，凡事宜稳。`)
    + (h.hua ? `<span style="display:block;color:var(--muted)">（${h.char}${h.hua}，所以按「${h.tenGod}」来看。）</span>` : "");
  const curI = D.luck.indexOf(curLuck);
  const luckDetail = (i) => { const L = D.luck[i], A = LA[i] && LA[i].a; if (!A) return ""; const y0 = L.startYear; const areas = areaRows(A.relations);
    return `<div class="ycard" style="background:#fffaf0;border-color:#e2cfa5"><h3>${gz(L.gz)} 大运・${y0}–${y0 + 9}年（${L.age}–${L.age + 9}岁）这十年怎么走</h3><div class="yr">
      <span class="k">前5年</span><div><span style="color:var(--muted)">${y0}–${y0 + 4}年・${A.stem.char}　</span>${halfLong(A.stem)}</div>
      <span class="k">后5年</span><div><span style="color:var(--muted)">${y0 + 5}–${y0 + 9}年・${A.branch.char}　</span>${halfLong(A.branch)}</div>
      ${D.dayVoid.includes(L.gz[1]) ? `<span class="k">空亡</span><div>这步大运的地支「${L.gz[1]}」正好落在你的空亡，尤其后5年${M.VOID_PLAIN_ZH}。</div>` : ""}
      <span class="k">家人</span><div>${famRows(A.liuQin)}</div>
      ${areas ? `<span class="k">生活范围</span><div>${areas}</div>` : ""}
      ${A.groups.length || A.shakes ? `<span class="k">特别提醒</span><div>${A.groups.map((g) => { const el = (g.match(/[三会合]+(.)局/) || [])[1] || ""; return `<div>${g.includes("不成") ? `差一点组成${el}局，但力量不足，影响不大。` : `这十年和你的八字组成「${el}局」，${el}的力量明显变强。`}</div>`; }).join("")}${A.shakes ? "<div>这十年对你八字的各方面都有冲击，生活变动较多，健康要多留意。</div>" : ""}</div>` : ""}
    </div><div class="terms">前5年 ${A.stem.char}（${A.stem.originalTenGod}${A.stem.hua ? "→" + A.stem.tenGod : ""}・${A.stem.favourable ? "喜用" : "忌"}）、后5年 ${A.branch.char}（${A.branch.originalTenGod}${A.branch.hua ? "→" + A.branch.tenGod : ""}・${A.branch.favourable ? "喜用" : "忌"}）${[...A.liuQin, ...A.relations, ...A.groups].length ? "、" + [...A.liuQin, ...A.relations, ...A.groups].join("、") : ""}</div></div>`; };
  page(`<div class="kicker">LUCK CYCLES</div><h1 class="title">大运：人生的十年季节</h1>
  <p class="lead">大运每 10 年换一次。每步大运的上面一个字管前 5 年，下面一个字管后 5 年。「顺」= 这五年对你有利，「慎」= 这五年要稳一点。金框是你现在走的大运。</p>
  <div class="luck">${D.luck.map((l, i) => { const A = LA[i] && LA[i].a; return `<div class="${l === curLuck ? "now" : ""}">${l.age}–${l.age + 9}岁<b>${gz(l.gz)}</b>${l.god}<br><span style="color:var(--muted)">${l.startYear}年起</span>${A ? `<small>前<b style="display:inline;font-size:8pt" class="${A.stem.favourable ? "ok" : "ng"}">${A.stem.favourable ? "顺" : "慎"}</b>・后<b style="display:inline;font-size:8pt" class="${A.branch.favourable ? "ok" : "ng"}">${A.branch.favourable ? "顺" : "慎"}</b></small>` : ""}</div>`; }).join("")}</div>
  <table class="lt" style="margin-top:4mm"><tr><th style="width:27mm">大运</th><th>前 5 年</th><th>后 5 年</th></tr>
  ${D.luck.map((l, i) => { const A = LA[i] && LA[i].a; return A ? `<tr class="${l === curLuck ? "now" : ""}"><td><b>${gz(l.gz)}</b> ${l.age}–${l.age + 9}岁<br><span style="color:var(--muted)">${l.startYear}–${l.startYear + 9}</span></td><td>${halfShort(A.stem)}</td><td>${halfShort(A.branch)}</td></tr>` : ""; }).join("")}
  </table>
  <div class="sec">你现在这步大运</div>
  ${curI >= 0 ? luckDetail(curI) : ""}
  <div class="terms">起运按立春年计虚岁；大运天干管前五年、地支管后五年（讲义 p.252）；十神运好坏用语：21天创造财富 bzday20 p.12。</div>
  ${note("与 portal 点大运格子后出现的说明同一套白话。表格给每步大运一行摘要，下面只展开「现在这步」；如要每步都展开，会多 2 页。")}`, { toc: "大运：人生的十年季节" });
  
  /* 15–16 years and tai sui */
  const TSO = ["严重太岁", "重太岁", "犯太岁"];
  const tsLevel = (labels) => { const lv = labels.map((l) => l.split("（")[0].trim()); return TSO.find((o) => lv.includes(o)) || lv[0] || null; };
  const isVoidY = (y) => D.dayVoid.includes(y.gz[1]);
  const yN = (y) => y.a.health.length + y.a.bloodLight.length + (isVoidY(y) ? 1 : 0);
  const tone = (n) => M.SHENSHA_YEAR_TONE[n] || "中";
  const yChips = (y) => ({
    h: y.a.health.map((h) => `<span class="chip bad">${M.HEALTH_PLAIN_NAME_ZH[h.name] || h.name}</span>`).join(""),
    b: y.a.bloodLight.map((b) => `<span class="chip xing">${M.BLOOD_PLAIN_NAME_ZH[b] || b}</span>`).join(""),
    s: y.a.shensha.map((n) => `<span class="chip ${tone(n) === "吉" ? "good" : tone(n) === "凶" ? "bad" : ""}">${n}</span>`).join("") });
  const taiSuiRows = (y) => y.labels.length ? y.labels.map((l, i) => { const hit = y.hits[i]; const area = ((l.match(/・([^）]*)）/) || [])[1] || "").replace(/\//g, "、");
    return `<div><b class="ng">${l.split("（")[0]}</b>${area ? `：这年要多留意<b>${area}</b>方面` : ""}${hit ? `<div style="color:#4b4239">${M.TAI_SUI_PILLAR_NOTE_ZH[hit.natalPillar] || ""}</div>` : ""}</div>`; }).join("")
    : "这年没有犯太岁。";
  const yearMini = (y) => { const ch = yChips(y); const lv = tsLevel(y.labels); const fam = plainFamily(y.a.liuQin); const ar = plainAreas(y.a.relations);
    const area = y.labels.length ? ((y.labels[0].match(/・([^）]*)）/) || [])[1] || "").replace(/\//g, "、") : "";
    return `<div class="ycard"><h3>${y.year}年（${gz(y.gz)}）・${y.god} <span style="font-weight:400;font-size:8.5pt;color:${lv ? "var(--seal)" : "var(--muted)"}">${lv || "无太岁"}</span></h3><div class="yr">
      <span class="k">太岁</span><div>${lv ? `<b class="ng">${lv}</b>：多留意<b>${area}</b>方面` : "这年没有犯太岁。"}</div>
      <span class="k">提醒</span><div>${ch.h + ch.b || "身体和安全都较平稳。"}${isVoidY(y) ? `<span class="chip">空亡</span>` : ""}</div>
      <span class="k">家人</span><div>${fam.length ? fam.map((f) => `<b>${f.who}</b>：${f.text}`).join("<br>") : "没有特别的变动。"}</div>
      ${ar.length ? `<span class="k">生活范围</span><div>${ar.map((x) => `<b>${x.area}</b>：${x.text}`).join("；")}</div>` : ""}
      ${y.a.shensha.length ? `<span class="k">这年的星</span><div>${ch.s}</div>` : ""}
    </div><div class="terms">${[...y.a.health.map((h) => h.name), ...y.a.bloodLight, ...y.a.liuQin, ...y.a.relations, ...y.a.groups].join("、") || "－"}</div></div>`; };
  const yearCard = (y, full) => { const ch = yChips(y); const areas = areaRows(y.a.relations); const lv = tsLevel(y.labels);
    const goodN = y.a.shensha.filter((n) => tone(n) === "吉").length;
    const ex = (names, map, label) => full && names.length ? `<div class="ex">${[...new Set(names)].map((n) => `<b>${label(n)}</b>：${map[n] || ""}`).join("<br>")}</div>` : "";
    return `<div class="ycard"><h3>${y.year}年（${gz(y.gz)}）${full ? "这一年要注意什么" : ""} <span style="font-weight:400;font-size:8.5pt;color:${lv ? "var(--seal)" : "var(--muted)"}">${lv || "无太岁"}</span></h3><div class="yr">
      <span class="k">太岁</span><div>${taiSuiRows(y)}${y.temple && y.temple.length ? `<div style="color:var(--muted);font-size:8pt">以生肖来看：${y.temple.join("・")}太岁。</div>` : ""}</div>
      <span class="k">身体</span><div>${y.a.health.length ? `有 <b>${y.a.health.length}</b> 个健康提醒，这年要多照顾身体、避免过劳。<br>${ch.h}` : "没有特别的健康提醒。"}${ex(y.a.health.map((h) => h.name), M.YEAR_HEALTH_PLAIN_ZH, (n) => M.HEALTH_PLAIN_NAME_ZH[n] || n)}</div>
      <span class="k">安全</span><div>${y.a.bloodLight.length ? `有 <b>${y.a.bloodLight.length}</b> 个见血／意外提醒，开车、运动、动刀（手术）都要多小心：<br>${ch.b}` : "没有特别的意外或见血提醒。"}${ex(y.a.bloodLight, M.YEAR_BLOOD_PLAIN_ZH, (n) => M.BLOOD_PLAIN_NAME_ZH[n] || n)}</div>
      ${isVoidY(y) ? `<span class="k">空亡</span><div>这一年的地支「${y.gz[1]}」正好落在你的空亡：这年${M.VOID_PLAIN_ZH}。</div>` : ""}
      <span class="k">家人</span><div>${famRows(y.a.liuQin)}</div>
      ${areas ? `<span class="k">生活范围</span><div>${areas}</div>` : ""}
      ${y.a.shensha.length ? `<span class="k">这年的星</span><div>${goodN ? (goodN === y.a.shensha.length ? "有吉星帮忙。" : "有部分吉星帮忙。") + "<br>" : ""}${ch.s}${full ? `<div class="ex">${y.a.shensha.map((n) => M.YEAR_SHENSHA_PLAIN_ZH[n] || n).join("<br>")}</div>` : ""}</div>` : ""}
    </div><div class="terms">${[...y.a.health.map((h) => h.name), ...y.a.bloodLight, ...y.a.liuQin, ...y.a.relations, ...y.a.groups].join("、") || "－"}；流年十神 ${y.god}</div></div>`; };
  const Y = D.years || [];
  page(`<div class="kicker">THE YEAR AHEAD</div><h1 class="title">流年与太岁</h1>
  <p class="lead">每一年都有自己的能量。「犯太岁」是这一年和你的八字相冲，健康和运势容易起伏，轻重是：严重太岁 ＞ 重太岁 ＞ 犯太岁。下面先看 8 年一览，再详细说明今年。</p>
  <div class="ys">${Y.map((y) => { const lv = tsLevel(y.labels), n = yN(y); return `<div class="${lv ? "hit" : ""}" style="position:relative"><div class="yh">${y.year}・${y.god}</div><b>${gz(y.gz[0])}<br>${gz(y.gz[1])}</b>
    <div class="yhid">${y.hidden.map((h) => `<span>${c(h.stem)}<small>${h.tenGod}</small></span>`).join("")}</div>
    ${isVoidY(y) ? `<span class="vtag">空亡</span>` : ""}
    <div class="yf"><span class="${lv ? "ng" : ""}" style="${lv ? "" : "color:var(--muted)"}">${lv || "无太岁"}</span><br><span style="color:var(--gold)">${n ? n + "项提醒" : "较平稳"}</span></div></div>`; }).join("")}</div>
  <div class="sec">${Y[0].year} 年详细说明</div>
  ${yearCard(Y[0], true)}
  ${note("8 年一览与 portal「流年太岁」同一画法；PDF 只展开今年一年的说明。")}`, { toc: "流年与太岁" });
  
  
  
  /* 18 this year for you */
  const py = D.personYear;
  page(`<div class="kicker">YEAR AHEAD · FOR YOU</div><h1 class="title">${D.year} ${D.yearGz} 对你来说</h1>
  <div class="grid2">
    <div class="card"><h3>今年的能量</h3><p>流年天干 ${c(D.yearGz[0])}（${py.stemEl}）${py.stemUseful ? "<b class='ok'>对你有帮助</b>" : "<b class='ng'>要多留意</b>"}，地支 ${c(D.yearGz[1])}（${py.branchEl}）${py.branchUseful ? "<b class='ok'>对你有帮助</b>" : "<b class='ng'>要多留意</b>"}。</p>
      <p>今年你走 <b>${curLuck ? gz(curLuck.gz) : "-"}</b> 大运（${curLuck ? curLuck.age + "–" + (curLuck.age + 9) : ""} 岁）。</p>
      <div class="terms">流年十神：${py.yearGod}</div></div>
    <div class="card"><h3>幸运颜色</h3><div>${(py.colours || []).map((x) => `<span class="chip">${x}</span>`).join("")}</div>
      <h3 style="margin-top:3mm">今年要特别留意</h3><div>${(py.hits || []).map((h) => `<span class="chip bad">${typeof h === "string" ? h : (h.kind || h.level) + "（" + (h.level && h.kind ? h.level + "・" : "") + h.pillar + "柱：" + h.area + "）"}</span>`).join("") || "<span class='chip good'>没有冲太岁等大问题</span>"}</div></div>
  </div>
  <div class="sec">大财库冲年</div>
  ${(() => { const vc = D.vaultClash; if (!vc.vaults.length) return `<div class="well"><p style="margin:0">你的八字里没有大财库，不用特别等「冲开财库」的年份。</p></div>`;
    const cb = [...new Set(vc.vaults.map((v) => v.clashBranch))].join("、");
    return `<div class="card"><p style="margin:0">你的八字有大财库。遇到<b class="ng">${cb}</b>年，财库会被「冲开」，是比较容易动用、累积财富的年份；如果大运也同时冲开（★），力量更大。</p>
    <div class="vy">${vc.years.filter((y) => y.year >= D.year - 12).slice(0, 6).map((y) => `<div class="${y.year < D.year ? "past" : ""}"><b>${y.year}${y.withLuck ? " ★" : ""}</b><small>${y.ganzhi}・${y.age}岁</small></div>`).join("")}</div>
    ${vc.luck.length ? `<p style="margin:2mm 0 0"><b>大运冲开：</b>${vc.luck.map((l) => `${l.ganzhi}运（${l.fromYear}–${l.toYear}）`).join("、")}</p>` : ""}
    <div class="terms">大财库 ${vc.vaults.map((v) => `${v.branch}（${v.pillars.join("")}柱）`).join("、")}；${cb}冲库。大运地支管后五年。小财库有财，不需要冲。</div></div>`; })()}
  
  ${note("流年页沿用 portal「流年总览 → 对我来说」的数据；年份跟 YearPicker 一样可选今年/明年。")}`, { toc: `${D.year} 对你来说` });
  
  /* 19 directions (本命) */
  const all = [...py.goodDirs.map((d) => ({ ...d, good: 1 })), ...py.badDirs.map((d) => ({ ...d, good: 0 }))];
  const at = (dir) => all.find((d) => d.dir === dir);
  const cell = (dir) => { const d = at(dir); return `<div class="${d.good ? "good" : "bad"}">${dir}<b>${d.label}</b>${d.active ? `<span class="act">今年引动</span>` : ""}</div>`; };
  const DESC = { 生气:"最吉：活力、竞争力、财气", 延年:"大吉：人缘、婚姻、升职", 天医:"中吉：健康、减压、贵人", 伏位:"小吉：稳定、冷静、安心",
    祸害:"小凶：琐事多、易疲劳", 六煞:"中凶：心情低落、易犯错", 五鬼:"大凶：冲动、口舌、破财", 绝命:"最凶：情绪低落、意外" };
  page(`<div class="kicker">PROFILE TYPE · DIRECTIONS</div><h1 class="title">命卦：四吉方与四凶方</h1>
  <p class="lead">你是 <b>${py.guaName}</b>。这是一生不变的方位：床头、书桌、大门尽量朝吉方，凶方放储物或少用的东西。</p>
  <div style="display:grid;grid-template-columns:96mm 1fr;gap:6mm;align-items:start">
    <div class="nine">${cell("西北")}${cell("北")}${cell("东北")}${cell("西")}<div class="mid">中宫<b>${py.guaName.slice(0, 2)}</b></div>${cell("东")}${cell("西南")}${cell("南")}${cell("东南")}</div>
    <div>${["生气","延年","天医","伏位"].map((k) => `<p style="margin-bottom:1.6mm"><span class="chip good">${k}</span>${DESC[k]}</p>`).join("")}
      <div style="height:2mm"></div>${["祸害","六煞","五鬼","绝命"].map((k) => `<p style="margin-bottom:1.6mm"><span class="chip bad">${k}</span>${DESC[k]}</p>`).join("")}</div>
  </div>
  <p style="font-size:9pt;color:var(--muted);margin-top:3mm">「今年引动」= ${D.year} 年这个方位的力量会被带起来：吉方更值得用，凶方更要避开。下一页把今年的飞星叠上来，看今年每个方位实际好不好用。</p>
  <div class="terms">八宅命卦；应期：流年天干或地支（三合局）五行与该星相同即引动（老师 Momentum 2025-09）。</div>`, { toc: "命卦：四吉方与四凶方" });
  
  /* 20 this year's flying stars + combined */
  const yo = D.yo, fs = yo.flyingStars;
  const PN = (p) => ({ 干: "乾", 兑: "兌", 离: "離" })[p] || p;
  const PAL = ["乾", "坎", "艮", "兌", "中宮", "震", "坤", "離", "巽"];
  const PDIR = { 乾: "西北", 坎: "北", 艮: "东北", 兌: "西", 震: "东", 坤: "西南", 離: "南", 巽: "东南" };
  const BRANCH_PALACE = { 子: "坎", 丑: "艮", 寅: "艮", 卯: "震", 辰: "巽", 巳: "巽", 午: "離", 未: "坤", 申: "坤", 酉: "兌", 戌: "乾", 亥: "乾" };
  const GOOD_STAR = new Set([1, 4, 6, 8, 9]);
  const GOOD_LABEL = ["生气", "延年", "天医", "伏位"];
  const STAR_CN = ["", "一白", "二黑", "三碧", "四绿", "五黄", "六白", "七赤", "八白", "九紫"];
  const marks = {}; const addM = (p, label, bad = true) => (marks[p] = marks[p] || []).push({ label, bad });
  addM(BRANCH_PALACE[yo.taiSui.branch], "太岁"); addM(BRANCH_PALACE[yo.suiPo.branch], "岁破");
  addM(BRANCH_PALACE[yo.sanSha.jie], "劫煞"); addM(BRANCH_PALACE[yo.sanSha.zai], "灾煞"); addM(BRANCH_PALACE[yo.sanSha.sui], "岁煞");
  if (yo.wuHuang.palace !== "中宫") addM(PN(yo.wuHuang.palace), "五黄");
  addM(BRANCH_PALACE[yo.wuJiDuTian.wu], "戊都天"); addM(BRANCH_PALACE[yo.wuJiDuTian.ji], "己都天");
  addM(PN(yo.liShi.palace), "力士"); addM(PN(yo.canShi.palace), "蚕室"); addM(PN(yo.boShi.palace), "博士", false); addM(PN(yo.zouShu.palace), "奏书", false);
  const badCount = (p) => (marks[p] || []).filter((x) => x.bad).length;
  const starOf = (p) => p === "中宮" ? fs.center : fs.palaces[p].number;
  const mineOf = (p) => all.find((d) => d.dir === PDIR[p]);
  const verdictOf = (label, star, bad) => { const gs = GOOD_STAR.has(star);
    if (GOOD_LABEL.includes(label)) { if (gs) return bad ? { tone: "ok", text: "可用，别动土" } : { tone: "best", text: "★ 好用" };
      if (star === 5 || star === 2) return { tone: "warn", text: "可住，别动土" }; return { tone: "ok", text: star === 7 ? "可用，防破财" : "可用，防口舌" }; }
    if (!gs || bad >= 2) return { tone: "worst", text: "最要避开" }; return { tone: "warn", text: bad ? "一般，少动土" : "一般，少用" }; };
  const vOf = (p) => { const m = mineOf(p); return verdictOf(m.label, starOf(p), badCount(p)); };
  const dirsP = PAL.filter((p) => p !== "中宮");
  const bestList = dirsP.filter((p) => vOf(p).tone === "best").sort((a, b) => GOOD_LABEL.indexOf(mineOf(a).label) - GOOD_LABEL.indexOf(mineOf(b).label));
  const badList = dirsP.filter((p) => ["worst", "warn"].includes(vOf(p).tone)).sort((a, b) => (vOf(a).tone === "worst" ? 0 : 1) - (vOf(b).tone === "worst" ? 0 : 1));
  const why = (p) => { const m = mineOf(p); const ms = (marks[p] || []).filter((x) => x.bad).map((x) => x.label); return `你的${m.label}${m.active ? "（今年被引动）" : ""}・今年${STAR_CN[starOf(p)]}${ms.length ? "・" + ms.join("、") : ""}`; };
  const avoid = dirsP.filter((p) => badCount(p) > 0).sort((a, b) => badCount(b) - badCount(a));
  const start = yo.goodStars.filter((g) => PN(g.palace) !== "中宮" && g.palace !== "中宫" && badCount(PN(g.palace)) === 0);
  const fsCell = (p) => { const n = starOf(p), ctr = p === "中宮", ms = marks[p] || [];
    return `<div class="${ctr ? "ctr" : badCount(p) >= 2 ? "worst" : badCount(p) === 1 ? "warn" : "ok"}"><span>${ctr ? "中宫" : PDIR[p]}</span><b style="color:${ctr ? "var(--gold)" : GOOD_STAR.has(n) ? "var(--jade)" : "var(--seal)"}">${n}</b><span>${STAR_CN[n]}・${M.STAR_SHORT[n]}</span><span class="mks">${ms.slice(0, 2).map((x) => `<span class="mk${x.bad ? "" : " g"}">${x.label}</span>`).join("")}${ms.length > 2 ? `<span style="font-size:6.5pt;color:var(--muted)">+${ms.length - 2}</span>` : ""}</span></div>`; };
  const bothCell = (p) => { const n = starOf(p);
    if (p === "中宮") return `<div class="ctr"><span>中宫</span><b>${n}</b><span>${n === 9 ? "九运最旺" : STAR_CN[n]}</span></div>`;
    const m = mineOf(p), v = vOf(p);
    return `<div class="${v.tone}"><span>${PDIR[p]}</span><span style="white-space:nowrap"><span class="${GOOD_LABEL.includes(m.label) ? "ok" : "ng"}">${m.label}</span> ＋ <span class="${GOOD_STAR.has(n) ? "ok" : "ng"}">${n}${STAR_CN[n].slice(1)}</span></span><b style="font-size:10pt">${p === bestList[0] ? "★ 最好用" : v.text}</b><span class="mks">${m.active ? `<span class="act">今年引动</span>` : ""}</span></div>`; };
  page(`<div class="kicker">${D.year} · THIS YEAR'S STARS</div><h1 class="title">${D.year} 年的方位：流年飞星 × 你的命卦</h1>
  <p class="lead">每年九颗星换一次位置（中宫是${fs.centerName}）。左边是今年每个方位飞到的星（绿 = 吉星，红 = 要小心）；右边把它和你一生不变的八宅方位合起来，直接告诉你今年每个方位好不好用。</p>
  <div class="grid2" style="gap:5mm">
    <div><div style="font-weight:800;font-size:10.5pt;margin-bottom:1.6mm">① 今年飞星（每个人都一样）</div><div class="nine sm">${PAL.map(fsCell).join("")}</div></div>
    <div><div style="font-weight:800;font-size:10.5pt;margin-bottom:1.6mm">② 合起来（只看你）</div><div class="nine sm">${PAL.map(bothCell).join("")}</div></div>
  </div>
  <div style="margin-top:4mm">
  ${bestList.length ? `<div class="lst g"><b class="ok">今年对你最好用</b><ul>${bestList.map((p) => `<li>${PDIR[p]}：${why(p)} → ${M.LABEL_USE[mineOf(p).label] || ""}。</li>`).join("")}</ul></div>` : ""}
  ${badList.length ? `<div class="lst b"><b class="ng">今年对你要小心</b><ul>${badList.map((p) => `<li>${PDIR[p]}：${why(p)} → ${vOf(p).tone === "worst" ? "少睡、少坐，不要放重要的东西。" : vOf(p).text.replace("，", "；") + "。"}</li>`).join("")}</ul></div>` : ""}
  <div class="lst n"><b>装修、动土（每个人都一样）</b><div><span class="ng">不要从这些方位开始敲：</span>${avoid.map((p) => `${PDIR[p]}（${(marks[p] || []).filter((x) => x.bad).map((x) => x.label).join("、")}）`).join("；")}。
    ${avoid.some((p) => badCount(p) >= 2) ? `凶的叠在一起最要小心：${avoid.filter((p) => badCount(p) >= 2).map((p) => PDIR[p]).join("、")}，家里有老人家更要注意。` : ""}</div>
    ${start.length ? `<div><span class="ok">可以从这里开始：</span>${start.map((g) => `${g.dir}（${g.number}号星）`).join("、")}。</div>` : ""}
    <div style="font-size:8pt;color:var(--muted)">不是整个方位都不能动，而是不要从那里开始敲；只用水催财不受影响。</div></div>
  </div>
  <div class="terms">${fs.centerName}入中・太岁${yo.taiSui.branch}・岁破${yo.suiPo.branch}・三煞${yo.sanSha.jie}${yo.sanSha.zai}${yo.sanSha.sui}・戊己都天${yo.wuJiDuTian.wu}${yo.wuJiDuTian.jia}${yo.wuJiDuTian.ji}・力士${yo.liShi.dir}・蚕室${yo.canShi.dir}・博士${yo.boShi.dir}・奏书${yo.zouShu.dir}・格子评语＝八宅吉凶 × 飞星吉凶 × 神煞（本站综合）</div>
  ${note("与 portal「流年总览 → 方位」同一规则（verdictOf）：网页用按钮切换「本命 / 今年飞星 / 合起来」，PDF 不能点，所以本命放上一页，这一页并排放「今年飞星」和「合起来」。")}`, { toc: `${D.year} 年的方位` });
  
  /* 21 AI summary */
  page(`<div class="kicker">SUMMARY</div><h1 class="title">写给你的白话总结</h1>
  <p class="lead">整份报告最重要的几件事，这一页用最简单的话再说一遍，方便你记住，也方便和家人分享。</p>
  <div class="card" style="display:flex;flex-direction:column;gap:2.5mm" id="ai-summary"><p class="ai-wait">AI 白话总结生成中…</p></div>
  ${note("AI 总结规则：① 只用本报告已算出的结果，不新增结论；② 完全不出现术语（不说十神、用神、身强、太岁、八宅、飞星等，只说意思）；③ 本页不加「术语」行，会员版和管理员版一样；④ 导出时生成一次并存下来，同一份报告重印不会变。本页文字是预览示例，正式版由 AI 生成。")}`, { toc: "写给你的白话总结" });
  
  /* 22 end */
  page(`<div class="kicker">NOTES</div><h1 class="title">说明与免责</h1>
  <p>本报告由诸葛测根据你提供的出生日期与时间自动计算。出生时间不准确（特别是时辰）会影响结果。</p>
  <p>八字与风水是传统文化的参考工具，不能预测确定的未来，也不能代替医疗、法律、财务等专业意见。所有投资决定请咨询相关专业人士。</p>
  <p>报告中的「对你有帮助的五行」「颜色」「方位」是根据传统规则推算的建议，请按自身情况灵活使用。</p>
  <div class="sec">报告资料</div>
  <div class="well" style="font-size:9.5pt;line-height:1.9">姓名：${D.label}<br>性别：${D.male ? "男" : "女"}<br>公历：${D.solar.replace("T", " ").slice(0, 16)}<br>流年版本：${D.year} ${D.yearGz}<br>生成：诸葛测 · ${O.generated}</div>
  <div style="margin-top:auto;text-align:center;color:var(--muted);font-size:9pt"><div class="serif" style="font-size:20pt;color:var(--gold);font-weight:900">诸葛测</div>认识自己，顺势而为</div>`, { toc: "说明与免责" });
  
  const html = pages.join("").replace("%%TOC%%", toc.map(([t, n], i) => `<li>${i + 1}. ${t}<span>${n}</span></li>`).join(""));
  return { html, facts: reportFacts() };

  // Facts for the two AI boxes: only what the pages above already say, in plain words (no 十神 names).
  function reportFacts() {
    const persF = [
      `五行人格（五種類型合共 8 分）：`,
      ...pers.map((x) => `${x.type} ${x.score} 分：${PPLAIN[x.type]}${PWORK[x.type]}`),
      `最突出：${ptop.map((x) => x.type).join("、")}`,
    ].join("\n");
    const en = D.dms.energies || {};
    const halfTxt = (h) => `${h.favourable ? "對你有利" : "要穩一點"}，${h.favourable ? "適合" + (M.LUCK_GOD_GOOD_ZH[h.tenGod] || "") : "小心" + (M.LUCK_GOD_BAD_ZH[h.tenGod] || "")}`;
    const curA = curI >= 0 && LA[curI] ? LA[curI].a : null;
    const y0 = Y[0];
    const lines = [
      `性格類型：最突出的是 ${ptop.map((x) => `${x.type}（${PPLAIN[x.type]}）`).join("、")}；最弱的是 ${[...pers].sort((a, b) => a.score - b.score)[0].type}`,
      `日柱性格：${(dp.positiveTraits || []).join("、")}；要留意：${(dp.negativeTraits || []).join("、")}`,
      en.wealth ? (en.wealth.family === "比劫" ? "求財方式：和合作夥伴、朋友、同行一起賺錢，借團隊和人脈，不是一個人硬拼" : "求財方式：自己有力量去開拓，自己經營、理財、做生意都適合") : "",
      en.guiJiaKang ? (en.guiJiaKang.family === "印星" ? "貴人家庭健康：來自長輩、老師、學習和支持你的人" : "貴人家庭健康：來自多表達、多分享、多照顧別人") : "",
      `適合的資產：${D.wealth.investmentTiming.assetRecommendation.description}（例如${D.wealth.investmentTiming.assetRecommendation.examples}）`,
      `適合的行業：${useful.map((e) => INDU[e]).join("；")}`,
      `幸運顏色：${useful.map((e) => CSH[e]).join("、")}`,
      curA && curLuck ? `現在這十年（${curLuck.startYear}–${curLuck.startYear + 9} 年）：前五年（${curLuck.startYear}–${curLuck.startYear + 4}）${halfTxt(curA.stem)}；後五年（${curLuck.startYear + 5}–${curLuck.startYear + 9}）${halfTxt(curA.branch)}` : "",
      y0 ? `${y0.year} 年：${tsLevel(y0.labels) ? "這年和你的八字相衝，健康和運勢容易起伏" : "沒有和你的八字相衝"}；健康提醒 ${y0.a.health.length} 個；意外／見血提醒 ${y0.a.bloodLight.length} 個${bodyHit.size ? `；身體多留意：${[...bodyHit.keys()].map((k) => BODY_SHORT[k]).join("、")}` : ""}` : "",
      bestList.length ? `${D.year} 年家裡最好用的方位：${bestList.map((p) => `${PDIR[p]}（${M.LABEL_USE[mineOf(p).label] || ""}）`).join("、")}` : "",
      badList.length ? `${D.year} 年家裡要小心的方位：${badList.map((p) => `${PDIR[p]}（${vOf(p).tone === "worst" ? "最要避開，少睡少坐" : vOf(p).text}）`).join("、")}` : "",
      avoid.length ? `${D.year} 年裝修不要從這些方位開始：${avoid.map((p) => PDIR[p]).join("、")}` : "",
    ].filter(Boolean).join("\n");
    return { personality: persF, summary: lines };
  }
}

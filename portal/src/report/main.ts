// 八字报告 page (owner 2026-12-29, step 1: open in the browser, print to PDF; email later).
// 八字全解 「生成报告」 stores the request in localStorage (REPORT_REQ_KEY) and opens report.html in a new tab, so no
// birth data goes into the URL. The page fetches the computed results, renders the agreed A4 layout, then asks the
// worker for the two AI boxes (cached in D1, so a reprint shows the same text).
// 术语 lines are admin-only (membership plan): members get body.member, which hides .terms.
import "./report.css";
import { zh } from "../lib/simplify";
import { getUser } from "../lib/auth";
import { getBaziReport, getBaziReportAi, REPORT_REQ_KEY, type BaziReportRequest } from "../lib/api";
import * as BZ from "../components/BaziComprehensive";
import * as YO from "../components/YearOverview";
import { renderReport, aiPersonalityHtml, aiSummaryHtml } from "./template";

const MAP_NAMES_BZ = ["LUCK_GOD_GOOD_ZH", "LUCK_GOD_BAD_ZH", "HEALTH_PLAIN_NAME_ZH", "BLOOD_PLAIN_NAME_ZH", "FAMILY_KIND_PLAIN_ZH",
  "AREA_OF_POS_ZH", "AREA_KIND_PLAIN_ZH", "SHENSHA_YEAR_TONE", "YEAR_SHENSHA_PLAIN_ZH", "YEAR_HEALTH_PLAIN_ZH", "YEAR_BLOOD_PLAIN_ZH",
  "TAI_SUI_PILLAR_NOTE_ZH", "RELATION_PLAIN_EXPLANATION_ZH", "WHO_PLAIN_ZH", "VOID_PLAIN_ZH", "WUXING_RELATION_EXPLANATION_ZH",
  "ELEMENT_ADVICE_ZH", "ELEMENT_INDUSTRIES_ZH", "ELEMENT_BORROW_ZH", "ELEMENT_COLOR_SHORT_ZH", "ELEMENT_DIRECTION_SHORT_ZH",
  "GRID_MARK_PLAIN_ZH"] as const;
const MAP_NAMES_YO = ["LABEL_PLAIN", "LABEL_USE", "STAR_SHORT", "STAR_PLAIN", "DIR"] as const;

/** Traditional → Simplified for display. Data: values only (keys are field names). Maps: keys too (looked up by data values). */
function toZh(v: unknown, keys: boolean): unknown {
  if (typeof v === "string") return zh(v);
  if (Array.isArray(v)) return v.map((x) => toZh(x, keys));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [keys ? zh(k) : k, toZh(x, keys)]));
  return v;
}

const $ = (id: string) => document.getElementById(id)!;
const status = (t: string) => { $("status").textContent = t; };

/** iPadOS Safari calls itself a Mac, so touch points tell them apart. Every iOS browser prints through the same iOS sheet. */
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle("ios", isIOS);

function setRole(role: "admin" | "member") {
  document.body.className = role;
  $("bMember").classList.toggle("on", role === "member");
  $("bAdmin").classList.toggle("on", role === "admin");
}

/** Some browsers ignore print() without any error (home-screen apps, in-app browsers), so the button looked dead
 *  (owner 2026-12-30). If no print event follows the click, say how to print from the browser's own menu. */
function printReport() {
  let opened = false;
  const mark = () => { opened = true; };
  window.addEventListener("beforeprint", mark, { once: true });
  try { window.print(); } catch { /* the hint below covers it */ }
  setTimeout(() => {
    window.removeEventListener("beforeprint", mark);
    if (!opened) status("打印窗口没有打开？如果是从主屏幕图标打开的：请改用 Safari 打开 fs.stsys.co，登录后重新生成报告。已在浏览器里：从菜单选「打印」（iPad／iPhone：分享 → 打印）。");
  }, 1500);
}

const DONE = isIOS
  ? "已完成。点「打印」后，纸张选 A4；要存 PDF，就点打印窗口右上角的分享图标。"
  : "已完成，可以打印或存为 PDF（打印时选「A4」、边距「无」、勾选「背景图形」）。";

async function main() {
  const raw = localStorage.getItem(REPORT_REQ_KEY);
  if (!raw) { status("请回到「八字全解」，点「生成报告」再打开。"); return; }
  const req = JSON.parse(raw) as BaziReportRequest & { label: string };
  const user = getUser();
  if (user?.is_admin) {
    ($("roleBtns") as HTMLElement).hidden = false;
    $("bMember").onclick = () => setRole("member");
    $("bAdmin").onclick = () => setRole("admin");
    setRole("admin");
  }
  $("bPrint").onclick = printReport;

  const data = toZh(await getBaziReport(req), false);
  const maps: Record<string, unknown> = {};
  for (const n of MAP_NAMES_BZ) maps[n] = (BZ as Record<string, unknown>)[n];
  for (const n of MAP_NAMES_YO) maps[n] = (YO as Record<string, unknown>)[n];
  const now = new Date();
  const generated = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const { html, facts } = renderReport(data, toZh(maps, true), { generated, label: req.label || "（未命名）" });
  $("book").innerHTML = html;
  document.title = `八字报告 · ${req.label || ""} · ${req.year}`;
  ($("bPrint") as HTMLButtonElement).disabled = false;
  status("AI 白话段落生成中（第一次约 30–60 秒）…可以先浏览。");

  const fill = async (part: "personality" | "summary", id: string, render: (s: [string, string][]) => string) => {
    try {
      const r = await getBaziReportAi(part, facts[part]);
      const box = $(id);
      if (r.sections) box.innerHTML = render((toZh(r.sections, false) as [string, string][]));
      else box.innerHTML = `<p class="err">${zh(r.error ?? "AI 暂时无法生成这一段。")}</p>`;
      return !!r.sections;
    } catch {
      $(id).innerHTML = `<p class="err">AI 暂时无法生成这一段，请稍后重新打开报告。</p>`;
      return false;
    }
  };
  const ok = await Promise.all([
    fill("personality", "ai-personality", aiPersonalityHtml),
    fill("summary", "ai-summary", aiSummaryHtml),
  ]);
  status(ok.every(Boolean) ? DONE : "部分 AI 段落没有生成，其余内容可以打印。");
}

main().catch((e) => status(e instanceof Error ? e.message : "报告生成失败"));

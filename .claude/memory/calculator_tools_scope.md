---
name: calculator-tools-scope
description: Portal scope expanded beyond RAG chat to include calculator/report tools; reference sample folder and analytical frameworks captured
metadata:
  type: project
---

On 2026-07-09/10 the owner expanded FengShuiAdvisor's scope: it is not chat-only.
Alongside the RAG chat (grounded in course transcripts), the portal should include
structured **calculator/report tools** — e.g. 個人吉方 (personal auspicious directions),
八字終生報告 (BaZi lifetime report), 現時起卦 (hexagram casting) — modeled on an existing
paid app the owner subscribes to (four systems: 八字/风水/奇门/易经, each with
individually gated tools there; ours is invite-only so no gating needed).

**Progress as of 2026-07-10 (evening): 4 calculators built, all in `calculators/`.**
- `personal_directions.py` — 個人吉方, both halves (贵人/驿马/桃花/文昌 + the 8-direction
  compass chart) validated against real samples/photos, exact matches.
- `bazi_chart.py` — 八字圖表 (four pillars + Ten Gods), validated against 樣本A's chart.
- `bazi_luck_cycles.py` — 八字流年大運圖表, two parts: 大運 (major luck cycles, calculated
  per standard method but NOT yet cross-checked against a real example) + 流年太岁
  (yearly Tai Sui check — 值太岁/冲太岁/刑太岁/害太岁 — internally verified, answers the
  original "yearly 犯太歲 for family members" ask).
- `liuyao_casting.py` — all 4 易经 casting methods (現時/報數/電話/指定起卦), classical
  梅花易数 method, sanity-checked but not yet cross-checked against a real example.

**Parked, needs more research before building:** QiMen tools (奇门命盘 and the other
QiMen-system items) and the remaining advanced FengShui tools (玄空擇日飛星, 宅運風水).
(Update 2026-12-27: 通勝擇日 is built and live on the 「擇日」 tab, following the teacher's three steps with the
2027 通勝 吉日課 in D1; see CLAUDE.md → 擇日. 玄空擇日飛星 and 宅運風水 are still not built.)
The one QiMen sample checked (`03. 奇门盘/奇门命盘 樣本A 2023.pdf`) has a garbled/unreadable
text layer (font-encoding issue), so there's no way to validate against it, and QiMen
chart construction is meaningfully more complex than BaZi. Don't guess at these —
revisit once a readable reference turns up or the owner explicitly accepts building on
the classical formulas alone without a real-example check.

**八字終生報告 / 八字分析圖表 / 八字事業與財富報告書 also parked** — these are long
interpretive reports (15-16 pages of written analysis in the real samples), not
calculations. Needs an owner decision on how much interpretation to encode vs. keep
to structured facts before attempting.

**Progress update — 2026-07-17: most of the above is now built and live.** What
started as 4 separate calculators has consolidated into one comprehensive tab,
八字全解 (`BaziComprehensive.tsx` + `worker/src/lib/baziComprehensive.ts`), which now
covers most of what 八字終生報告/八字分析圖表 was scoped to be — structured facts, not
free-form interpretation: 個人資料 (name/age/day-master/財富能量/年空亡/日空亡/一白星命
坎卦 natal-gua badge), 八字圖表, 大運, 流年太岁, 流月運勢 (all as full pillar-breakdown
cards now, not simplified lists), 貴人/驛馬/桃花/文昌, 身強身弱, 日柱直斷, 十神格局,
七大凶局提示 (3 of 7 conditions), 神煞查詢, 感情婚姻應期分析, 空亡黃金組合, 反吟伏吟,
八字健康, 子女宮 — plus an AI-generated 运势解说 narrative grounded in retrieved course
excerpts. 財富八字 (`worker/src/lib/wealthBazi.ts`) covers what 八字事業與財富報告書 was
scoped to be: 財庫/大財庫 (with a 24-mountain compass SVG), 事業宮才能, 十天干財富基因,
恐懼/追求剖析, 五種貴人資源, 啟動流年好運, 投資時機分析 — also merged into 八字全解 as of
2026-07-17. Portal nav is down to 5 tabs (问答/個人吉方/易經起卦/八字全解/家庭成员) since
流年大運, 流年运势分析, and 財富八字 were folded in rather than kept as separate tabs.
Full change-by-change detail lives in `Docs/documentation.html`'s change log, not here
— this note just keeps this file from reading as stale to a future conversation.
One field remains genuinely unresolved: a "貴家康能量" label from an owner reference
screenshot has no known formula — flagged in documentation.html's Open Doubts table
rather than guessed at.

Separately: full-batch processing of all remaining course video/PDF/PPTX content
started 2026-07-10 (`pipeline/run_all.py`, running continuously) and the 36 encrypted
PDFs' passwords were supplied by the owner and wired into `pipeline/config.toml`
(gitignored) — `extract_pdf.py` now decrypts them automatically.

**First prototype target (agreed 2026-07-10): 個人吉方 (Personal Auspicious Directions).**
Chosen because real ground-truth samples exist to validate output against, not because
it's simplest — see [[reference_sample_folder]] below.

**Why:** the owner's own reference app plus real historical case-study output from
罗一鸣's practice (see reference folder) are the source of truth for what "correct"
output looks like — building calculators without checking against these samples risks
silently-wrong personal predictions, which matters more here than in generic RAG chat.

**Reference sample folder — read-only, same rule as all course material:**
`C:\Users\Yama\Google Drive\My Drive\00. Courses\99. 分析盘` (sibling to 羅一鳴, found
2026-07-10). Contains real sample reports for nearly every planned tool:
- `01. 八字盘` — 7 個人吉方 samples, 4 八字终身报告 samples, annual 流年运势分析,
  phone-number numerology ("Mobile No ... SIMBA.pdf")
- `02. 风水盘` — real property fengshui re-analyzed annually ([地址已移除]:
  2024/2025/2026), flying-star chart images
- `03. 奇门盘` — 奇门命盘 (Qimen natal charts), "周流神数" phone-number Qimen analysis
  with a companion video AND text transcript already provided
- `04. 测名` — name-auspiciousness testing, multiple name-spelling variants per person
- Individual named client folders with property photos/floor plans/report iterations

**New tool types discovered here, not in the original reference app:** phone-number
numerology (both BaZi/SIMBA-style and QiMen 周流神数-style) and 测名 (name testing).

**易经 (Yijing) added as a 5th knowledge topic.** Real source material already exists
inside the already-scoped `03. 奇门遁甲` crawl (a full `奇门易经` subfolder — 3 lecture
videos + 9 PDFs, already in `data/manifest.db`) — no extra crawling needed, just tag it
as its own topic when processed. See [[drive_sync]] for path history.

**The master's own analytical frameworks were also shared** — these should ground the
chat's *reasoning*, not just inform the tool roadmap:
- BaZi: his 13-step chart-analysis method (解讀日主 → 五行论命 → 十神排名 → ... →
  流年吉凶十神分解 → 建议行动机会)
- QiMen: his 6-method framework (盘算/策劃/清局/定神/戰略/出擊)
- FengShui: his topic taxonomy (风水布局 → 三元钩气/天龙八局/七星打劫/玄空六法, etc.)

**Progress update — 2026-07-28: 风水/奇門 now have their first live tools too.** Two new
portal tabs shipped: 風水鑑定 (`fengshuiTools.ts`/`FengShuiDivination.tsx` — 正零神水法,
三元納氣, a 22-item 風水小貼士合集 checklist) and 奇門排盤 (`qimenTools.ts`/`QimenTools.tsx`
— 驛馬星, 主客判斷, plus 六步驟框架/八神/九星/兵家奇門 reference content). Full from-scratch
奇門排盤 (值符值使/八神/八門/九星 construction from a date) and 风水's 玄空飛星排盤/城門訣/
天龍八局 are still NOT built — see `Docs/documentation.html`'s 2026-07-28 change-log entry
and the Open Doubts table for exactly why (missing/garbled tables, not a scheduling gap).
The old "QiMen chart construction is too complex to attempt" framing above is now out of
date — the construction METHOD was found fully specified with 2 real worked examples; only
the 局數 lookup table and a clean validation sample are still missing. `data/extracted/
奇门遁甲/命盘/` has 18 clean charts that may substitute for the garbled real samples in the
reference folder below — not yet byte-verified, a good next step.

**How to apply:** full detail lives in `PROJECT_BRIEF.md` §11 and
`Docs/documentation.html`'s handover "To-do: Calculator/Report Tools" block — read
those before resuming calculator work. Don't try to build every taxonomy leaf as a
tool at once; treat the taxonomy as a backlog. When building any calculator, check its
output against the real samples in the reference folder above before considering it
correct. When prompting the chat for BaZi/QiMen/FengShui questions, encode the
corresponding framework above rather than a generic analysis structure.

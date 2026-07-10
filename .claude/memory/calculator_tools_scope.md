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
- `02. 风水盘` — real property fengshui re-analyzed annually (204D Punggol Field:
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

**How to apply:** full detail lives in `PROJECT_BRIEF.md` §11 and
`Docs/documentation.html`'s handover "To-do: Calculator/Report Tools" block — read
those before resuming calculator work. Don't try to build every taxonomy leaf as a
tool at once; treat the taxonomy as a backlog. When building any calculator, check its
output against the real samples in the reference folder above before considering it
correct. When prompting the chat for BaZi/QiMen/FengShui questions, encode the
corresponding framework above rather than a generic analysis structure.

# FengShuiAdvisor — Project Brief & Architecture

> Handoff document for Claude Code. This captures all decisions made during planning.
> Owner: Dave (yamas81) | Repo: https://github.com/yamas81/FengShuiAdvisor.git
> Local project path: `C:\Users\Yama\Google Drive\My Drive\88.Source_Code\FengShuiAdvisor`
> (Drive sync path has moved twice — see [`.claude/memory/drive_sync.md`](.claude/memory/drive_sync.md) for history; verify before running anything.)

---

## 1. Project Goal

Build a **private, invite-only web portal with an AI chat bot** that answers questions grounded in the owner's purchased course materials on 风水 (fengshui), 八字 (bazi), 奇门 (qimen), and 易经 (yijing). Source materials (~404GB) consist of lecture video recordings and 讲义 (course handouts), which must be converted into a structured, searchable knowledge database.

**Access model (corrected 2026-07-09):** multi-user, not single-user. The owner will invite a small, trusted circle (family/friends) — similar to the Finance Advisor app's invite-code registration flow. Still closed and access-locked, not public sign-up. **Update 2026-12-05:** the owner plans paid public self-registration later. It will be one portal with role permissions: admins see sources and technical explanations, members see results only. This is deferred, and constraint #2 must be re-discussed before it is built (see CLAUDE.md and the documentation.html handover).

**Scope expansion (2026-07-09):** the portal is not chat-only. In addition to RAG chat, it should include structured **calculator/report tools** (e.g. personal auspicious directions, hexagram casting, BaZi lifetime reports) modeled on an existing paid app the owner subscribes to (four color-coded systems: 八字/风水/奇门/易经, each with individually gated tools). See §10 for the full feature backlog and the master's analytical frameworks that should ground both the chat's reasoning and the calculator roadmap.

This is a new subdomain on the existing StSys.co infrastructure (which already runs finance advisor and health advisor subdomains on Cloudflare, code on GitHub).

---

## 2. CRITICAL CONSTRAINTS — read before writing any code

1. **Source files are STRICTLY READ-ONLY.** These are the owner's ONLY copy. Never edit, rename, move, delete, or write back to any source file or source folder. All pipeline operations read a file, process a temporary local copy, and write output to a SEPARATE output location only.
2. **All source material is copyrighted** (paid courses). The processed content must NEVER be published, shared, committed to GitHub, or exposed publicly. The portal is invite-only, locked to a small trusted circle the owner personally admits — never open/public registration.
3. **No course content in the Git repo.** Only code, schema, and configuration go to GitHub. All data folders must be gitignored.
4. **Recommend to owner (pending):** make an independent backup of the 404GB source (second Drive account or external HDD) before running any large batch automation. Standard hygiene, not because the pipeline writes to source.

---

## 3. Source Data

| Item | Value |
|---|---|
| Google Drive path | `My Drive\00. Courses\羅一鳴` |
| **Local synced path (use this)** | `C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴` |
| Total size | ~404 GB |
| File types to ingest | video (`.mkv` etc.), PDF (some password-protected, some scanned/non-searchable), PPTX, images |
| Folder naming | Encodes structure, e.g. `人生赢家顶级理气风水班 $1997\人生贏家頂級理氣風水班\顶级理气风水班-Day2-AM-2-九星水法\五鬼布局.mkv` — course / day / session / topic are parseable from the path |
| Language | Chinese lectures (Mandarin/Cantonese mix possible), Traditional + Simplified Chinese in documents |
| Sample file verified | `顶级理气风水班-Day2-AM-2-九星水法/五鬼布局.mkv`, 6.78 GB, video/x-matroska |

**Key simplification:** because Google Drive is synced locally at `C:\Users\Yama\Google Drive\My Drive`, the crawler can walk the **local filesystem directly** — no Drive API download step needed.

**Caveat (resolved 2026-07-09):** the owner made a full local/offline copy of Drive, so sync is Mirror-like — files are fully present on disk, not streamed placeholders. Verified: the course folder now has 4,631 files / ~761GB on disk, which is larger than the original ~404GB estimate and no longer growing between checks, suggesting the sync is complete or effectively done. Re-verify file count is stable (not still climbing) before a full crawl.

**Mixed content warning:** source folders contain other unrelated files. Filtering strategy:
- Filter by extension: `.mkv .mp4 .avi .pdf .pptx .ppt .png .jpg .jpeg`
- Use folder path as relevance signal (files inside course/day/topic folders = relevant)
- Flag ambiguous files in the manifest for a cheap batch AI triage pass (read first slide / OCR thumbnail / PDF title page → keep/discard), NOT manual one-by-one review

---

## 4. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│ LOCAL / RENTED GPU (heavy batch processing, one-time-ish)   │
│                                                             │
│  C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴 (READ-ONLY)│
│        │                                                    │
│        ▼                                                    │
│  [1] Crawler → manifest (SQLite: source_files table)        │
│        │                                                    │
│        ▼                                                    │
│  [2] Queue + parallel workers                               │
│      ├─ Video:  ffmpeg audio extract → Whisper transcribe   │
│      │          + keyframe extract → vision model for       │
│      │            on-screen charts (flying star grids etc.) │
│      ├─ PDF:    decrypt (pikepdf/qpdf) → text extract or    │
│      │          PaddleOCR for scanned pages                 │
│      ├─ PPTX:   python-pptx text + slide image extract      │
│      └─ Images: PaddleOCR / vision description              │
│        │                                                    │
│        ▼                                                    │
│  [3] Chunker + metadata tagger (course/day/session/topic    │
│      parsed from folder path)                               │
│        │                                                    │
│        ▼                                                    │
│  [4] Embedder (multilingual, strong Chinese: BGE-M3)        │
│        │                                                    │
│        ▼ (push processed text + vectors only, ~a few GB)    │
├─────────────────────────────────────────────────────────────┤
│ CLOUDFLARE (existing StSys.co account)                      │
│                                                             │
│  D1        — chunks, metadata, full-text search             │
│  Vectorize — embeddings, similarity search                  │
│  R2        — (optional) extracted key images/diagrams       │
│  Workers   — retrieval API: hybrid search → Claude API      │
│              for grounded answers with citations            │
│  Pages     — portal frontend, e.g. fengshui.stsys.co        │
│  Auth      — invite-only; mechanism TBD (Access allowlist   │
│              vs. FA-Portal-style invite auth) — see §5      │
└─────────────────────────────────────────────────────────────┘

GitHub (private repo) — code, schema, config ONLY. No data.
```

---

## 5. Tech Stack Decisions (with rationale)

| Component | Choice | Why |
|---|---|---|
| Transcription | Whisper large-v3 (via `faster-whisper`) | Strong Chinese support, word-level timestamps; run locally or on rented GPU |
| GPU strategy | Rent burst (RunPod / Vast.ai / Lambda) for the full batch | ~150–300h of audio transcribes in ~1–2 days on an A100/4090 for roughly US$20–60 total; far faster than local CPU over weeks |
| Audio extract | ffmpeg (`-vn -acodec libmp3lame`) | Video never needs re-storing; audio is a few hundred MB per multi-GB video |
| OCR | PaddleOCR | Noticeably better than Tesseract for Traditional/Simplified Chinese |
| PDF decrypt | pikepdf / qpdf | Owner has the passwords; decrypt a temp copy only |
| PPTX | python-pptx | Text + notes + embedded image extraction |
| Embeddings | BGE-M3 | Open-source, multilingual, strong on Chinese, supports dense retrieval |
| Vector store | Cloudflare Vectorize | Native pairing with Workers; keeps stack in one vendor |
| Metadata/FTS | Cloudflare D1 (SQLite) | Data scale after processing is small (a few GB of text); hybrid search = Vectorize similarity + D1 keyword match (fengshui jargon needs exact-term match too) |
| Object storage | Cloudflare R2 (optional) | Extracted diagrams/keyframes; no egress fees |
| Backend | Cloudflare Workers | Retrieval API + answer generation on Workers AI (`@cf/qwen/qwen3.8-27b` since 2026-12-02, set in `worker/src/lib/ragGenerate.ts`). The original plan was the Claude API; switched 2026-07-10 to avoid a separate paid API. Workers AI retires models (one did 2026-11-20 and broke the portal), so check this model's catalog status if AI calls start failing. |
| Frontend | Cloudflare Pages | Same pattern as existing finance/health advisor subdomains |
| Auth | **Decided: app-level invite-code auth** (built; admin tab issues invites and manages members). Original open decision (2026-07-09): either Cloudflare Access (Zero Trust) with a multi-email allowlist, or app-level invite-code auth like the sibling Finance Advisor portal (`worker/src/routes/auth.ts` there — admin-issued invites, password + 2FA) | Access allowlist is simplest (no custom auth code) and fine for a small static circle; FA-Portal-style invite auth gives the owner self-service control to add/remove trusted users without a Cloudflare config change. Revisit once the trusted-circle size/turnover is clearer. |
| Local manifest/queue | SQLite file (gitignored) | Simple, resumable, no server needed during batch phase |

**Structured extraction note:** on-screen feng shui charts (e.g. 玄空飞星 flying star grids) should be captured as structured JSON where possible, e.g. `{"grid": [[8,1,6],[3,5,7],[4,9,2]]}`, not prose descriptions — far more useful for later analysis features.

---

## 6. Processing Strategy — "factory, not to-do list"

1. **Manifest first, process nothing.** Walk `C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴`, write every candidate file into `source_files` (path, size, ext, mtime, parsed course/day/session/topic, `status='pending'`). Review counts/uncertain items before any heavy processing.
2. **Queue + workers.** One worker function: claim next `pending` → copy/read → process → write output → `status='done'` → delete temp copy. Run N workers in parallel (ffmpeg/OCR parallelize well across cores). **Resumable:** crash at file 150 restarts at 150, not zero.
3. **Never store 404GB twice.** Stream: temp copy → extract audio/text → delete temp. Keep only transcripts/text/embeddings.
4. **Separate expensive from cheap passes.** Pass A: all audio extraction (local, fast). Pass B: all transcription (GPU burst). Pass C: chunk + embed (cheap, anywhere). QA a sample between passes.
5. **Pilot before full batch.** Run ONE day-folder (~5–10GB) end-to-end first. Validates path-parsing, Whisper accuracy on the teacher's speech, chunking, and schema — before committing GPU rental money.

---

## 7. Data Schema (draft)

### Local manifest (SQLite, batch phase)

```sql
CREATE TABLE source_files (
  id INTEGER PRIMARY KEY,
  rel_path TEXT UNIQUE NOT NULL,      -- relative to source root
  file_name TEXT NOT NULL,
  ext TEXT NOT NULL,
  size_bytes INTEGER,
  mtime TEXT,
  course TEXT,                        -- parsed from path
  day TEXT,                           -- e.g. 'Day2'
  session TEXT,                       -- e.g. 'AM-2'
  topic TEXT,                         -- e.g. '九星水法/五鬼布局'
  media_kind TEXT,                    -- video | pdf | pptx | image
  relevance TEXT DEFAULT 'auto',      -- auto | flagged | excluded
  status TEXT DEFAULT 'pending',      -- pending|processing|done|failed
  error TEXT,
  processed_at TEXT
);
```

### Chunk store (Cloudflare D1) — every chunk from any source shares this shape

```sql
CREATE TABLE chunks (
  id TEXT PRIMARY KEY,                -- uuid
  source_file_id INTEGER,
  source_rel_path TEXT,
  media_kind TEXT,                    -- video|pdf|pptx|image
  course TEXT, day TEXT, session TEXT, topic TEXT,
  locator TEXT,                       -- 'ts=00:41:23' or 'page=12' or 'slide=5'
  content TEXT NOT NULL,              -- transcript/OCR text chunk
  content_kind TEXT,                  -- speech|document|slide|diagram_json
  lang TEXT,
  created_at TEXT
);
-- plus an FTS5 virtual table on content for keyword search
-- vector for each chunk stored in Vectorize with id = chunks.id
```

---

## 8. Repo Structure (proposed)

```
FengShuiAdvisor/
├── PROJECT_BRIEF.md            # this file
├── .gitignore
├── pipeline/                   # local batch processing (Python)
│   ├── crawler.py              # walk source tree → manifest
│   ├── queue_worker.py         # claim/process/update loop
│   ├── extract_audio.py        # ffmpeg wrapper
│   ├── transcribe.py           # faster-whisper
│   ├── ocr_pdf.py              # pikepdf + PaddleOCR
│   ├── parse_pptx.py
│   ├── chunker.py
│   ├── embedder.py             # BGE-M3
│   ├── push_to_cloudflare.py   # load D1 + Vectorize
│   └── config.example.toml     # paths, passwords ref (real config gitignored)
├── schema/
│   ├── manifest.sql
│   └── d1.sql
├── worker/                     # Cloudflare Worker (retrieval API)
├── portal/                     # frontend (Pages)
└── data/                       # ALL GITIGNORED
    ├── manifest.db
    ├── audio_tmp/
    ├── transcripts/
    └── extracted/
```

### .gitignore (essentials)

```
data/
*.db
*.mp3
*.wav
*.mkv
*.mp4
transcripts/
extracted/
config.toml
.env
__pycache__/
*.pyc
node_modules/
.wrangler/
```

---

## 9. Environment Notes

- OS: Windows 11, VS Code, username `admin-d.lim`
- Google Drive for Desktop sync at `C:\Users\Yama\Google Drive\My Drive` (moved twice: originally `G:\My Drive`, briefly `C:\Users\Yama\My Drive`, now here — see [`.claude/memory/drive_sync.md`](.claude/memory/drive_sync.md))
- Owner has existing Cloudflare account (StSys.co + subdomains) and GitHub (`yamas81`)
- Prior pain point: Claude Code VS Code **extension** had recurring EPERM/corruption issues → prefer running Claude Code and long batch jobs from the **terminal**; edit in VS Code as usual
- Wrangler CLI: `npm install -g wrangler`, then `wrangler login` (links to existing CF account)
- **`npm install` fails inside `worker/` (2026-07-10)** — Google Drive's sync client fights with npm over rapidly-changing `node_modules` files (`ENOTEMPTY`/`EPERM`/`EBADF` errors, reproduced twice identically). Same root cause as the VS Code extension EPERM issue above — this whole project folder is inside actively-synced Drive storage. Workaround confirmed working: copy `package.json`/`tsconfig.json`/`src/` to a non-synced folder (e.g. the OS temp dir), `npm install` + `tsc --noEmit` there to verify the code, then delete the copy — `node_modules` itself is gitignored and disposable, only the source files matter. Do this for any future `worker/` dependency work rather than retrying `npm install` in place.

---

## 10. Phased Plan & Immediate Next Steps

**Phase 0 — Scaffold + pilot (start here)**
1. Verify Drive sync mode (Mirror vs Stream) and free space on the drive used for temp files
2. Write `crawler.py` + `manifest.sql`; run crawl of full source tree (read-only, fast) → review manifest counts by type/course
3. Pick one day-folder; run full pipeline on it: audio → transcribe (local `faster-whisper` is fine at pilot scale) → OCR any PDFs → chunk → inspect output quality manually
4. Iterate on path parsing + chunking rules based on pilot results

**Phase 1 — Full batch**
5. Pass A: extract all audio locally
6. Pass B: rent GPU, transcribe everything, pull transcripts back
7. Pass C: OCR all PDFs/PPTX/images; batch AI triage of flagged files
8. Chunk + embed everything (BGE-M3)

**Phase 2 — Cloud + portal**
9. `wrangler d1 create` + `wrangler vectorize create`; push chunks + vectors
10. Build Worker retrieval API (hybrid search → Claude API, answers cite course/day/topic/timestamp)
11. Build portal frontend on Pages at a new StSys.co subdomain; lock to an invite-only trusted circle (mechanism TBD — see §5 Auth)

**First task for Claude Code:** implement Phase 0 steps 1–2 (sync-mode check + crawler + manifest schema), then show manifest summary statistics before proceeding.

---

## 11. Calculator/Report Tools & Analytical Frameworks (added 2026-07-09)

The portal is not chat-only. The owner shared screenshots of an existing paid app they
subscribe to (credit/subscription-gated: LOCKED / EXPIRED / 剩餘次數 status per tool) as a
feature reference — four color-coded systems, each with several structured calculator/report
tools, not a chat interface:

**八字系统 (BaZi)** — 八字圖表, 八字分析圖表, 八字終生報告, 八字流年大運圖表, 八字事業與財富報告書
**风水系统 (FengShui)** — 個人吉方, 玄空擇日飛星, 宅運風水
**奇门系统 (QiMen)** — 三勝宮, 奇門學霸會, 奇門預測, 奇門全科, 奇門時盤PRO
**易經系统 (YiJing)** — 現時起卦, 報數起卦, 指定起卦, 電話起卦

**Decision (2026-07-09):** build these as real calculator/report tools *alongside* the RAG
chat, not instead of it. First tool to prototype: **個人吉方 (Personal Auspicious Directions)** —
chosen because real ground-truth example reports already exist in the course material
(`Docs`-adjacent pilot output, e.g. `个人吉方 Dave Lim.pdf`: name, birthdate/time, gender, 農曆,
生肖, 貴人, 驛馬, 桃花, 文昌, mapped to the 24-mountain compass) to validate the calculator's
output against. The rest of the list above is a backlog, not a simultaneous build.

**易经 (YiJing) added as a 5th knowledge topic.** Real source material already exists inside
the already-scoped `03. 奇门遁甲` crawl: a full `奇门易经` subfolder (3 lecture videos ~3-4h
each + 9 PDFs incl. `64卦.pdf`) — no extra crawling needed, just tag it as its own topic when
processed. There's also `05. Life Momentum/2025/丰盛人生讲义_易经六十四卦 yijing2025.pdf`
(currently in the encrypted-PDF backlog, see `Docs/encrypted_pdfs.md`).

**Status 2026-12-05 (八字全解):** cross-checked against the teacher's 八字终身报告 and 2026 流年
report for one real chart. The per-year 健康關/血光/六親/神煞 match in 22 of 24 years, and the 2
differences follow the 讲义. Added this round:
- per-大運 analysis
- 命宮/胎元/胎息
- 五行分配
- 虛歲 ages
- an AI 「白話詳解」 that only explains computed results in plain words (`worker/src/routes/baziExplain.ts`)

Later the same day (third pass), from the owner's comparisons with the teacher's software and reports:
- 變格 detection, 專旺格/從弱格 (`specialPattern.ts`, 讲义 pp.88-94)
- 五行分配 matching the teacher's scores
- 雙胞胎 second-born option (日柱 +1)
- the teacher's 六十甲子 lifetime grid (`lifeGrid.ts`), fitted to 10 of his reports
- 虛歲 by 干支 (立春) year, and the teacher's 大運 start years (`ages.ts`)

Calculation rules stay in code: `yearAnalysis.ts`, `yongShen.ts`, `branchRelations.ts`, `specialPattern.ts`, `lifeGrid.ts` and `ages.ts`. Details:
`Docs/documentation.html` → Handover.

### The master's own analytical frameworks (ground both chat reasoning and the tool roadmap)

The owner also shared 罗一鸣 (Louis Loh)'s own teaching frameworks — these should shape how
the AI chat *reasons* (e.g. answer a BaZi question by walking these actual steps, not a
generic template) and how future calculator tools get scoped:

**BaZi — 分析八字命盘步骤 (13-step chart analysis method):**
1. 解讀日主 (read the Day Master)
2. 五行论命 (five-element theory of fate)
3. 十神排名 1/2/3 性格 (rank Ten Gods 1st/2nd/3rd, personality)
4. 缺乏的十神性格 (missing Ten God traits)
5. 月令 事业/夫妻/小孩建议 (Month Order → career/spouse/children advice)
6. 解读神煞 (interpret Shensha)
7. 天干地支的合刑冲破害论六亲与外界关系 (stem-branch relations → family/external relationships)
8. 抓喜用神（金水木火土）(determine the favorable/useful element)
9. 本命有无用神，用神是否有力，调侯用神有没有出现 (is the useful god present/strong; climate-regulating god check)
10. 大运会合刑冲破害 (Major Luck cycle combinations/clashes)
11. 大运十神分解，建议行动 (Major Luck Ten God breakdown → recommended action)
12. 流年吉凶（五行吉凶）十神分解 (annual fortune, five-element luck, Ten God breakdown)
13. 建议行动机会 (recommended opportunities)

**QiMen — 奇门六法 (six-method framework):** 盘算 (scheming) → 策劃 (strategizing) →
清局 (clearing the board) → 定神 (stabilizing/determining the deity) → 戰略 (strategy) →
出擊 (attack/execute).

**FengShui — topic taxonomy** (from the course's own curriculum tree, useful for organizing
both the chat's knowledge navigation and future tool scoping): 一眼断 (instant judgment) ·
基本 (fundamentals) · 易经风水 · 9大基本格局 (9 basic patterns) · 九星特征/组合 (nine-star
traits/combinations) · 反吟伏吟/入囚/换天星 (advanced flying-star diagnostics) · 择日学 (date
selection) · 风水布局 (layout methods) → 三元钩气, 天龙八局, 七星打劫, 七星灯布阵, 正零神水法,
辅星/九星水法, 桃花水, 玄空六法.

**How to apply:** don't try to build a tool for every leaf above at once. Use this taxonomy as
the backlog/reference when scoping each new calculator, and encode the BaZi/QiMen frameworks
into the chat's system prompt so answers follow the master's actual method instead of a generic
one.

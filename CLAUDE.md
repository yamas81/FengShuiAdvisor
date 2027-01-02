# FengShuiAdvisor

## Introduction

FengShuiAdvisor (product brand: **诸葛测**) is a **private, invite-only web portal
with an AI chat bot** that answers questions grounded in the owner's purchased
course materials on 风水 (fengshui), 八字 (bazi), 奇门 (qimen), and 易经 (yijing).
~404GB of lecture video and 讲义 (course handouts) get converted into a structured,
searchable knowledge base, then served through a retrieval-augmented chat interface
on a new StSys.co subdomain (pattern shared with the sibling Finance Advisor and
Health Advisor apps).

**Scope (expanded 2026-07-09/10):** not chat-only — also includes structured
calculator/report tools (个人吉方, 八字终身报告, 现时起卦, etc.) modeled on an
existing app the owner uses, plus the course teacher's own analytical frameworks
that should ground the chat's reasoning. Full detail in `PROJECT_BRIEF.md` §11 and
[`.claude/memory/calculator_tools_scope.md`](.claude/memory/calculator_tools_scope.md).

**Access model (corrected 2026-07-09):** this is multi-user, not single-user —
the owner will invite a small, trusted circle (family/friends), similar to the
Finance Advisor app's invite-code registration. It is still a closed, access-locked
portal, NOT public sign-up — this matters for constraint #2 below, since the
source material stays copyrighted regardless of how many trusted users share it.

**Planned (owner decision 2026-12-05, deferred):** later, open to the public with
**paid self-registration**, extending today's member management. That means invite
codes plus `users.is_admin`/`is_suspended`/`access_expires_at` in
`worker/src/routes/auth.ts` and `admin.ts`. It stays **one portal with permissions**:
admins manage everything and see sources and technical explanations (讲义 page
refs, 「依讲义」/teacher wording, 「出處」 lines, rule notes). Members see plain-language
results only. Until it's built, keep every source or technical line in a separable UI element
so it can be role-gated. Before building paid public registration, raise
constraint #2 with the owner again: hiding attribution doesn't make course-derived
text non-copyrighted. Plan and build order: `Docs/documentation.html` → Handover →
Next steps (first item) and
[`.claude/memory/membership_permissions.md`](.claude/memory/membership_permissions.md).

The full architecture, tech-stack rationale, data schema, and phased plan live in
[`PROJECT_BRIEF.md`](PROJECT_BRIEF.md) — read it first for any implementation work.
This file covers only the constraints and conventions Claude Code must follow in
every session.

## CRITICAL CONSTRAINTS — never violate these

1. **Source files are STRICTLY READ-ONLY.** The course material folder has moved
   twice — originally `G:\My Drive\00. Courses\羅一鳴`, then (2026-07-05)
   `C:\Users\Yama\My Drive\00. Courses\羅一鳴`, and now (confirmed 2026-07-09)
   `C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴` — verify the current
   path before running anything, see
   [`.claude/memory/drive_sync.md`](.claude/memory/drive_sync.md)) is the owner's
   ONLY copy of paid course material. Never edit, rename, move, or delete anything
   under that path. Every pipeline step reads a file, works on a temp copy
   elsewhere, and writes output to a separate location.
2. **Copyrighted content must never leave the private pipeline.** No processed
   transcript, chunk, embedding-adjacent text, or extracted image derived from the
   course material may be committed to GitHub, published, or exposed outside the
   invite-only, access-locked portal (a small trusted circle, not public sign-up).
3. **No course content in git — code/schema/config only.** Anything under `data/`
   (manifest DB, transcripts, extracted text/images, audio temp files) must stay
   gitignored, per the `.gitignore` list in `PROJECT_BRIEF.md` §8.
4. **Recommend, don't assume, an independent backup of the 404GB source** before any
   large batch automation runs against it — pending owner action, not a pipeline
   responsibility.
5. **No personal data in git — ever** (owner rule 2026-12-05, after the history was scrubbed and
   force-pushed). Never write a real person's name, birth date or time (陽曆 or 農曆), address or
   phone number into any tracked file (code, comments, tests, docs, previews) or commit message.
   This covers the owner, family, friends and colleagues. Refer to charts by their labels (樣本A, 樣本B, …).
   The label → person map and birth data live only in `data/private/` (gitignored):
   `sample_labels.md`, plus `samples.json` for the calculators' self-tests (`calculators/_samples.py`).
   Before every commit, grep the staged diff for names and dates.

## Project structure

- `PROJECT_BRIEF.md` — architecture, tech stack decisions, data schema, phased plan.
  Source of truth for *how* the pipeline and portal are built.
- `.claude/memory/` — persistent memory (constraints, decisions, feedback) — see
  [`.claude/memory/MEMORY.md`](.claude/memory/MEMORY.md) for the index.
- `Docs/documentation.html` — human-readable project documentation (open in a
  browser). Contains a **Handover** section that is the continuity reference across
  conversations and developers. Note: this lives in the same `Docs/` folder as the
  topic-reference subfolders below (Windows folder names are case-insensitive, so
  a separate lowercase `docs/` collapses into this one — don't create it).
- `Docs/fengshui/`, `Docs/bazhi/`, `Docs/qimen/` — reference material folders
  (non-source-code notes by topic; check contents before treating as authoritative).
- `pipeline/`, `schema/`, `worker/`, `portal/`, `data/` — proposed structure per
  `PROJECT_BRIEF.md` §8; created as implementation begins (not all exist yet).

## Build & deploy (as of 2027-01-02)

- **Never `npm install` inside this repo.** It lives in a live-synced Google Drive
  folder, and Drive's sync corrupts `node_modules` mid-install (EPERM/EBUSY).
  - Worker: deps were installed in `C:\dev\fs-worker-modules` and robocopied into
    `worker/node_modules`.
  - Portal: there is no `portal/node_modules`. Copy `portal/` (minus `dist`) to
    `C:\dev\fs-portal-build`, run `npm install` / `npx tsc --noEmit` /
    `npx vite build` there, then copy the bumped `version.json` back. Each production
    build auto-increments the patch version.
- **Worker deploy:** run `npx wrangler deploy` from `worker/` (route `fs.stsys.co/api/*`).
- **Portal deploy:** run `npx wrangler pages deploy C:/dev/fs-portal-build/dist --project-name
  fengshui-advisor-portal --branch main` from `worker/`. Use `--branch main`, because that
  is the production branch; any other branch makes a preview deployment. Confirm by
  grepping the live JS bundle on https://fs.stsys.co for the new version number.
- **Deploys and pushes need the owner's explicit OK each time.** Claude Code's
  auto-mode blocks them otherwise.
- **Codespace (Linux) sessions:** the Windows paths above don't apply. Typecheck/build in a scratch copy outside the repo
  (rsync `worker/`/`portal/` without `node_modules`, `npm install` there), and copy the bumped `portal/version.json` back.
  Browser `wrangler login` times out here, so deploy with the API token stored as the Codespaces secret
  `FS_STSYS_CLOUDFLARE_IPAD_VSCODE` (expires 2027-12-16): `export CLOUDFLARE_API_TOKEN="$FS_STSYS_CLOUDFLARE_IPAD_VSCODE"` (if the
  shell lacks it, read it from `/workspaces/.codespaces/shared/user-secrets-envs.json`; never print it). The local branch here is `main`, not `master`.
  fs.stsys.co shows the codespace a bot check, so verify a portal deploy on https://fengshui-advisor-portal.pages.dev
  (it can serve the old version for a minute or so: compare every live file with `dist` until they match).
  **Run `git fetch` and pull before reading or answering anything:** the owner also works from Windows, and on 2026-12-30 the
  codespace copy was 25 commits behind. For visual checks here, run Playwright Chromium against the built `dist` with `/api/**` mocked
  from the worker's own handlers and a made-up birth date; WebKit does not start (missing system libraries).
- **If wrangler fails with "Failed to fetch auth token: 400",** the OAuth login has
  expired. The owner must run `npx wrangler login`, since it's interactive.
- **Git:** remote `origin` = GitHub `yamas81/FengShuiAdvisor`. Work on a `dev-YYYY-MM-DD` branch started from an
  up-to-date `main`, push it, and fast-forward `main` when the owner says to merge. On Windows the local branch may still be `master`
  (`git push origin master:main`; pull first). There is no Azure DevOps remote. The repo must be private: check with
  `gh repo view --json visibility`, and tell the owner if it is not.
- **Workers AI models get retired.** The chat model (`CHAT_MODEL` in
  `worker/src/lib/ragGenerate.ts`, currently `@cf/qwen/qwen3.8-27b`) was force-changed
  once already, after a deprecation on 2026-11-20 caused a 500 on 八字全解. If AI tabs
  break, check the model's page on developers.cloudflare.com first. AI narratives
  are deliberately non-fatal, so a model failure should blank only the narrative.
  It is a reasoning model and the reasoning counts against `max_tokens`: 问答 needs 4000 (1024 gave empty or cut
  answers, 2026-12-30); `generateWithQwen` retries an empty answer once with double the budget.
- **Visual checks without a login:** the live portal needs the owner's login, so
  render the component's real markup with the built CSS in headless Chromium
  (`%LOCALAPPDATA%\ms-playwright\chromium-*\chrome-win64\chrome.exe --headless
  --screenshot`), in both light and dark (`.dark` wrapper) themes.
  The harness at `C:\dev\fs-portal-build\hx` (not in git) fakes `fetch` and renders real components: build with
  `npx vite build hx --base ./ --outDir ../hxdist --emptyOutDir` (back up and restore `version.json` around it), serve
  `hxdist` with `python -m http.server 8765 --bind 127.0.0.1` in the same shell command as headless Chrome. Hashes:
  `#zh` Chinese (default English), `#light`, `#chat`, `#fam`, `#pillars`, `#bazi` (`#bazi-tap` taps a badge). 八字全解 data
  comes from `hx/bzall.json`, dumped for a made-up birth date via esbuild + `computeBaziComprehensive` (never real people).

## Calculation conventions (八字 tools)

- **Rules come from the course 讲义.** The teacher's own 排盤 PDFs are a cross-check only, never
  the rule source. Where the books are silent, ask the owner and record the ruling in the code
  comment and the handover.
- **干支 relations have ONE source:** `worker/src/lib/branchRelations.ts` (八字秘诀 pp.6-16 +
  讲义 pp.61-68). Import 合/沖/刑/害/破/暗合/半合/拱/三合/三會 from it, and never re-declare
  tables locally. Owner rulings: relations between non-adjacent pillars count but are weaker;
  暗合 is shown; 拱 (三合 pair without 子午卯酉) is a weak, latent 合. 天干五合 and 地支六合 between
  non-adjacent pillars are shown as 遙合 (never 化), as the teacher's software prints them (owner 2026-12-09).
- **身強身弱 = 日主分數 (owner ruling 2026-12-09, deliberate exception to the 讲义 八分法):** the teacher's
  software score. `helpScore` in `worker/src/lib/wuxingScore.ts` adds the 五行分配 score of the 日主's element
  plus its 印 element, out of 8. The 日干 counts, 地支 are split over their 藏干 (1 / 0.7+0.3 / 0.6+0.2+0.2), and a
  合化 character counts as its new element. Plus a 官殺 bonus (殺印相生 by row, decoded 2026-12-09 from 8 test reports
  the owner made on the teacher's platform; 39/39): a 官殺 天干 adds 1 if another 天干 is 印, and a 地支 whose 本氣 is
  官殺 adds that 本氣 weight if another 地支's 本氣 is 印 (`guanShaBonus`). The 五行分配 pie is unchanged. Above 4 is 身強, below 4 is 身弱, and exactly 4.0 uses the 讲义 月令
  tiebreak. It matches the teacher on all readable test charts. The teacher's report prints it as 「日主 X分」, and the
  portal shows it the same way. The old 7-position count is kept as `positionScore`, used only for the 日主極弱 flag.
- **用神:** `worker/src/lib/yongShen.ts`. 讲义 p.49 rules applied to the 身強/身弱 above, with 合化 exceptions
  (pp.61-71), ranked by 喜用提要 (pp.76-80).
- **流年/大運 analysis:** `worker/src/lib/yearAnalysis.ts` (`analyzeYear`, `analyzeLuck`,
  `wuxingDistribution`). A 合 brought by a 大運/流年/流月 always 化 (讲义 p.71); the 月令
  condition (pp.61-68) is for the natal chart only. 健康關 = the 7 大凶局 (pp.301-318), 血光
  pp.158/170, 大運 天干 = first 5 years and 地支 = last 5 (p.252). Conventions the books leave
  open follow the teacher's 八字终身报告: 22 of 24 years match. The 2 differences are deliberate
  讲义 choices (1984 搖動 via 破, p.302; 1988 飛刃, p.158). Re-run that comparison after any change.
- **胎次 (multiple births, owner 2026-12-28; replaces the 雙胞胎 checkbox):** `calculateBaziChart(birthDt, { birthOrder })` /
  `calculateLuckCycles(..., { birthOrder })` move the 日柱 forward birthOrder − 1 干支 (年/月/時 unchanged). Second-born = next
  干支, per the 超越命運八字班 辅导班 twins Q&A; 3rd = +2 and 4th = +3 are an owner ruling extending that rule (the course is silent;
  the teacher's software offers 三胞胎/四胞胎, not yet cross-checked). 神煞 stay keyed by the original 日柱. Endpoints take `birth_order`
  (1-4) via `birthOrderOf(body)`, still accepting the older `twin_second: true` (= 2); `family_members.birth_order` (with
  `is_twin_second` kept in sync) is read with `memberBirthOrder()`. Any new 八字 endpoint must pass it through. Portal: `BirthOrderPicker`.
- **Ages are 虛歲 by 干支 year** (owner rulings, as in the teacher's reports): year − 干支 birth year + 1,
  where the 干支 birth year is the 立春 year (a January birth counts from the previous year). A 大運 starts
  in the 立春 year of its exact 起運 date (lunar-javascript `getYun(…, 2).getStartSolar()`; 30/30 teacher
  reports, 2026-12-09). Each 大運 carries `startYear` (computed in `luckCycles.ts`); `luckForYear` reads it;
  responses carry `gzBirthYear`, and the portal never re-derives them.
- **六十甲子 grid:** `worker/src/lib/lifeGrid.ts` (marks fitted to 10 teacher grids; dataset in
  `data/grid_test/`). Re-run the fit after any change to `analyzeYear` 健康關. The course gives no
  thresholds, so the rule is fitted. 粗圈 = a marked year that also has 凶運 (owner ruling: an approximation).
  The grid is a health and stress reminder, not a lifespan prediction: the course has no 寿元 rule. Keep
  that note on the tile.
- **從強/從弱 (owner ruling 2026-12-09, the teacher's software):** by 日主分數 alone: ≥ 6.5 → 從強
  「以身弱取用神」, ≤ 1.8 → 從弱 「以身強取用神」 (his Dec-2025 reports: 6.6+ 從強, 6.4 身強, 1.6- 從弱, 2.0 身弱;
  the course transcript ties 特殊格局 to 1.x / 6-7.x / 8 分). `category` is then the side the 用神 come from
  (從強 → 身弱, 從弱 → 身強), so 用神, 忌神攻身 and the grid treat it as an ordinary chart (grid fit 811/900);
  `specialPattern` (name 從強格/從弱格) only carries the label. The 讲义 pp.88-94 structural check
  (`specialPattern.ts` `detectSpecialPattern`) is kept for reference but no longer decides anything.
  Owner ruling still in force for 合化 scoring: a 合化 character counts as its new element (`natalHeHua`).
  A 半合 between 年 and 時 never 化 (teacher's software, owner 2026-12-09).
- **用神:** ignore the teacher's 2026 report, which names 金火土. Keep the current calculation
  (owner ruling).
- **財富能量 / 貴家康能量 (owner OK 2026-12-09, teacher's 2027 report):** fixed for life (本命). On the
  身強 side of the 用神 (身強 or 從弱): 財富能量 = 財星, 貴家康 = 食傷. On the 身弱 side (身弱 or 從強): 財富能量 =
  比劫, 貴家康 = 印. `chartEnergies()` in `baziComprehensive.ts`. 調候 (讲义 喜用提要) is shown as info only;
  daily colour, direction and industry advice follows 用神 (the teacher's 小羅AI confirmed).
- **神煞 孤辰/寡宿 (owner ruling 2026-12-06):** key them by 年支, searched in the other three branches.
  男命 shows only 孤辰 and 女命 only 寡宿, as the teacher's software does. This is a deliberate exception
  to "rules come from the 讲义": 八字秘诀 p.75 keys them by 日支. It applies to the natal chart and 流年
  (`calculateShensha(chart, isMale)`, `branchShensha`).
- **All 神煞 follow the teacher's 「八字分析」 software (owner ruling 2026-12-09; 31 reports match except one 月德):**
  keyed stars also count on their own key pillar; 太極 by 年干 only; 金匱 by 年支 only; 紅艷 甲午/乙申; 流霞 女命 only
  (壬亥 癸寅); 隔角 = 喪門 = 日支+2; new 學士 (祿 of the 日干's 正印), 日血刃 (血刃 table by 日支), 龍德 (年支+7), natal 元辰;
  not shown: 天德合/月德合/天醫/陰陽煞/天赦貴/金神貴. Twins: keyed by the original 日柱. Rule list and data:
  comment above `calculateShensha`, `data/private/teacher_bazi_validation/`.
- **每日通勝 (daily calendar, 2026-12-09):** `worker/src/lib/dailyCalendar.ts`. The 本命 day type compares the day 干支 with the
  person's **年柱** both ways (rules decoded from the teacher's calendars; 樣本A 365/365, see the file header). On 節 days the
  month is the one in force at 12:00. The teacher's 吉/平/凶 hours are a fixed table per day pillar (same for everyone and every year; plus the hour that 沖 the 年支 is 凶; 3 samples, 2025 + 2027), but owner ruling 2026-12-28: keep our 通書 吉時, don't ship his table (the 通書 吉時 below are
  a different, labelled thing). Live since worker 3827cd81 / portal v1.0.90.
  Colours (owner 2026-12-16): the teacher's colour rule is not decoded, so the day shows OUR OWN colour (on-screen note, owner wording 2026-12-16: 「当天的五行，跟个人无关」)
  (`dayColours`: 大吉 = the element the day branch generates, 次吉 = the day branch, 小吉 = what 大吉 controls; matches the
  teacher on ~57-63% of 2025/2026 days), plus the person's fixed 用神 colours (same 用神 as 八字全解). Never present them as the teacher's.
  Live since worker d687a381 / portal v1.0.92.
  建除 / 黃道 / 良辰吉日 (owner 2026-12-16): general 通書 data from lunar-javascript (`tianShen`, `huangDao`, `goodHours` =
  黃道 時辰 minus the hour clashing the 年支), shown and labelled 通书一般说法, never as the teacher's (his 吉時 differ, e.g.
  12-22 未). Portal 「找良辰吉日」 (`GoodDaySearch.tsx`, merged into the 擇日 form 2026-12-20, owner: purposes other than
  安床/搬家/開市/上招牌 use it; 1-5 people: a day bad for anyone is dropped, 本命吉 = good for everyone, 吉時 = hours clashing nobody) filters the coming 1-12 months in the browser by purpose (宜 word present, not in 忌), 建除,
  黃道 and 本命 tags; 本命 冲/三杀/三刑 days are always excluded. Live since worker 9f5abd6d / portal v1.0.93. The teacher's 小羅AI only answers questions inside the 2026 大會報告: it won't explain calendar rules, so don't send it more.
- **通勝擇日 (owner 2026-12-17, course 基础择日学):** `worker/src/lib/dateSelection.ts`, endpoint `/api/tools/date-selection`, portal
  `DateSelection.tsx` (its own tab 「擇日」 in the 風水 menu group, owner 2026-12-17; not inside 每日通勝). Only for 安床/搬家/開市/上招牌 (嫁娶/安葬 must not use it, the course says).
  1-5 people; a day needs the purpose in the 通書 宜 (not 忌) and no bad item for anyone. Each person's 六十甲子本命 row is computed
  from the 年柱 (rules in the file header, checked against the owner's photo of the 通勝 table): 三合/六合, 堆/進 貴・長生・旺・祿・馬
  are good; 相沖, 三殺 (歲煞 only), 三刑 (either way, minus the 沖 branch), 箭刃 (羊刃 = 祿+1 and its 沖), 回頭貢殺 (辰戌丑未 only, when
  年/月/日/時 complete the group) are bad. This is stricter than the daily calendar's day types (decoded from the teacher's calendars,
  left unchanged: no 箭刃/進馬, 三刑 cancellation). The 坐山 吉日課 is now step ① (see 「擇日 = the teacher's three steps」);
  the general 通書 宜 is only the fallback for a 流年 whose book is not loaded. Not built: 玄空擇日.
  Live since worker d0d7efcc / portal v1.0.95 (找良辰吉日 moved onto the 擇日 tab in portal v1.0.98).
- **擇日 = the teacher's three steps (owner 2026-12-26, 基础择日学 Note.pptx slide 28 + lecture 2):** ① the yearly 通勝 吉日課:
  安床 / 移徙入宅 by the house's 坐山 (portal asks the 24 山; 艮/巽/坤/乾 by lean, 丑→北 寅→東 辰→東 巳→南 未→南 申→西 戌→西 亥→北),
  開市 / 豎招牌 one table (zuo 全); only the book's days and 吉時. ② 本命 per hour (below). ③ the day's general 通書 宜忌 shown.
  The book rows live in D1 `jike_days` / `jike_months` (migration `2026-12-26_jike_days.sql`), loaded from the private transcription
  `data/private/tongshu_YYYY/jike_YYYY.txt` with `pipeline/load_jike.py` — **never in git**. Validate every line first (日柱 / 農曆 /
  weekday vs lunar-javascript; 2027: 458 lines, 0 errors). 坐 on the year's 三煞 side (no book table) → 三合太歲 days (owner ruling; also for a 流年 whose book is not loaded, e.g. the weeks before 立春),
  still needing 通書 宜, skipping months whose 月三煞 is that 坐. A 流年 with no book loaded → general 宜, labelled. `selectDays` source
  = book | sanhe | general. **吉時 (owner 2026-12-26):** only the book's hours; each hour is judged as a full 四柱 with the month
  pillar in force at that hour (節 days: the book's 節前/節後 hours match the computed 節 time); 子時 = the day's own 00:00-00:59
  (owner, also in 每日通勝); 新婚安床 checkbox drops the bride's 埋兒時 (p.117: 子午卯酉女 忌丑, 寅申巳亥 忌申, 辰戌丑未 忌卯);
  the portal shows the book's 周堂 note (制 → 紅箋硃書 for 安床 / 三皇符 for 入宅) and 明星 (天賊日). 「其餘良時可自取」 is not
  used (the teacher's example keeps to the listed hours). **推荐星 (owner 2026-12-26, from the owner's ranking sheet; 本站排序, not a course rule):** per person +1 per good
  本命 item, −1 per 化解 bad item; 分 = sum; 1-5 stars by the average per person (≥2.5/2/1.5/1), at most ★2 if someone has no good
  item (`dayScore` in `DateSelection.tsx`). Owner: judge by stars only (分 shown only in the 術語 line, for audits); 按推荐 = stars,
  then date; ignore the sheet's 「本命」 column (day = own 干支). Results list: no cap (「再显示」 button); 范围 includes
  「过去12个月（核对用）」 (portal sends the worker's `from`; past 流年 have no book, so 三合太歲 / general). Live since worker
  74ec2232 / portal v1.0.113; 推荐星 etc. in worker ad185cd3 / portal v1.0.115. **Yearly maintenance:** transcribe the new 通勝's 吉日課 pages (2027 book: 安床 pp.117-118, 豎招牌 p.122,
  開市 p.123, 入宅 pp.127-129) before 立春, validate, `pipeline/load_jike.py`, load the SQL into D1 (owner OK). Not yet transcribed:
  出國 pp.121-122, 開光 p.126, 購車 p.130.
- **擇日 本命 bad items follow the 蔡炳圳 通書 p.113 notes (owner 2026-12-26, 「follow the book」):** each day is judged with
  each of its 12 hours as a 四柱; kept if one hour passes for everyone. 相沖 = 日/時 only; 三殺 = 日 and 時, 真三殺 (五虎遁 stem,
  甲子 → 辛未) never fixable, other 三殺 fixed by a 貴人; 三刑 = day only, fixed by 貴人/祿/六合/三合; 箭刃 only when both branches
  are in 年月日時 (箭刃全, the teacher agrees), fixed by 貴人 or a 合; 回頭貢殺 never fixable. `judge()` in `dateSelection.ts`.
  天干相沖 (e.g. 乙辛) is not a bad item: the book's 相沖 is by 地支 only, and the teacher picked a 庚子 day for a 甲子 person.
  结婚/订婚 were removed from the general 找良辰吉日 list (嫁娶 is chosen differently, teacher). Book 吉日課: built 2026-12-26 (step ①).
- **Current year = the 流年 by 立春 (owner 2026-12-26: 查询年份 defaults to the current year):** `currentLiuNianYear()` in
  `worker/src/lib/liuNian.ts` and `portal/src/lib/liuNian.ts` (立春 table to 2050). Use it for every default year (八字 查询年份,
  個人吉方 流年飛星, 风水鉴定, 问答 context, 流年總覽); never `new Date().getFullYear()` for a 流年. 每日通勝 is a calendar view and
  keeps the calendar year.
- **流年總覽 (owner 2026-12-26):** `worker/src/lib/yearOverview.ts`, `/api/tools/year-overview`, portal tab 「流年总览」 (常用). 太歲,
  歲破, 年三煞, 五黃, 戊己都天 (五虎遁), 力士/蠶室/博士/奏書, 大利/不利, 九宮 stars, 重太歲 by 年柱 (讲义 p.305), 五運六氣, 地母經
  (transcribed years only: 丁未), 伏/霉/社 dates. Checked against the 2027 通書 首頁 (all match; 末伏 scan unclear). `simplify()`
  turns a lone 乾 into 干: name palaces by direction in displayed text.
  Also 歲德/歲德合, 太歲 name (transcribed years only), 春牛芒神 「运色」 (`chunNiu()`: classical 春牛經 rules, every item
  matches 2027; 罨耳 not decoded, book years only). 「对我来说」 card = `personYear()` in `personContext.ts` (`/api/tools/year-person`,
  the 「这是我」 member). AI 白話解讀 (`routes/yearReading.ts`, `/api/tools/year-reading`, part world | folk | personal; owner
  2026-12-26): world = computed year facts + RAG course excerpts (九運, 赤馬紅羊), must say when it reasons from 五行 (no 2027 course
  content), no prices/dates/stocks, ends 「僅供參考，不是投資建議」; folk = AI explains 春牛/芒神/地母經/六畜 as traditional sayings;
  personal = computed facts only. Its citations are a source line (admin-gate later).
- **今年 / 明年 picker (owner 2026-12-26):** `portal/src/components/YearPicker.tsx` on 流年總覽, 八字全解 查询年份, 风水鉴定 and
  個人吉方 流年飛星 (fetches `/api/tools/annual-flying-stars`). Add it to any new year-based tool.
- **八宅 應期 (owner 2026-12-26, teacher's Momentum 2025-09 recording):** a 八宅 star is 「今年引動」 when the 流年 天干 or 地支 shares
  its 五行 (生氣/伏位 木, 延年/絕命 金, 天醫/禍害 土, 五鬼 火, 六煞 水). Owner ruling: a 地支 counts **only by its 三合 group** (申子辰 水,
  寅午戌 火, 巳酉丑 金, 亥卯未 木), so 辰戌丑未 never count as 土 and 天醫/禍害 are 引動 only in 戊/己 years. 2027 丁未 = 五鬼 + 生氣・伏位.
  `yingQi()` in `personContext.ts`; `personYear` dirs carry `active`. 流年總覽 layout (preview `Docs/previews/year_overview_layout_2026-12-26.html`):
  ① 今年对你 ② 方位 = one 九宮 with a switch 本命 / 今年飛星 / 合起來 (option C, equal-size boxes), with a per-square verdict (`verdictOf` in `YearOverview.tsx`, owner OK, labelled 本站综合,
  not a course rule) ③ 太歲 (general, 「不一定是你」) ④ 年景 ⑤ AI.
- **五行人格 (owner 2026-12-23, owner's spreadsheet):** `wuxingScore.ts` `personalityTypes`: 執行型 = 比肩+七殺, 經營型 = 劫財+偏財,
  創作型 = 傷官+食神, 智慧型 = 正印+偏印, 管理型 = 正財+正官; 十神 weights: 日干 not counted, 月支 ×2, other 天干 1, 地支 by 藏干 split
  (total 8). **No 合化**: every character keeps its own 十神 (a second owner sheet with 卯戌合/甲己合 matched 10/10 only without it).
  Not the 五行分配 weighting: don't merge them.
- **大財庫冲年 (owner 2026-12-23, course slide):** `wealthBazi.ts` `calculateVaultClash`: only if the natal chart has its 大財庫;
  流年 and 大運 (last 5 years) whose 地支 沖 it; 小財庫 needs no 沖, so it isn't listed.
- **问答 for a person (owner 2026-12-23):** `worker/src/lib/personContext.ts` builds the 「今天给你」 card, 4 suggested questions
  (fixed rules, owner: not AI) and a fact sheet from the existing calculators; `/api/chat` with `member_id` asks the model for a
  「【对你来说】」 section from those facts only (explains, never calculates). Default person = family member marked 「这是我」
  (`is_self`); threads store `member_id`. Portal `Chat.tsx`.
- **健康 四柱 body parts (owner 2026-12-29):** 讲义 p.374 maps 年/月/日/時柱 to head-neck / chest / belly-lower back / lower body-legs.
  Owner ruling (not in the 讲义): the pillar the 查询年份 流年 沖s or 刑s is marked red 「X年多留意這段身體」 (portal 八字全解 健康 tile and the report).
- **八字报告 (owner 2026-12-29/30):** 八字全解 「生成报告」 → `portal/report.html` (`src/report/`), data from `/api/tools/bazi-report`, AI boxes
  from `/api/tools/bazi-report-ai` (plain facts in, no 十神 names, cached in D1 `translations` lang `zh-report`). Browser print-to-PDF; email later.
  Layout = `Docs/previews/bazi_wealth_report_pdf_2026-12-29.html`. A new map used by the report must be exported from its component.
  **Printing (owner uses iPad Safari; confirmed 2026-12-30, portal v1.0.133):** iOS ignores `@page margin: 0`, adds its own margins, URL and page
  numbers and shrinks the page, so `main.ts` sets `html.ios` and `report.css` prints 282 mm pages (a 297 mm page spills onto a second sheet).
  Always 22 sheets: after any report change, check the sheet count and that no text reaches the footer, for desktop and for iOS (Chromium
  `page.pdf`: drop the `@page` rule, A4, scale .865, margins 14.3 / 14.1 / 34.7 / 14.1 mm), with a 甲 or 乙 日主 chart too (longest content).
  Lay out with grid, never CSS `columns` (iOS Safari did not restore them after printing). `print()` did nothing in the home-screen web app.
- **本命財位 / 祿位 (owner ruling 2026-12-30, teacher's 2022 report; the 讲义 has no table):** 財位 = the 24 山 of the 日主's 財
  element (辛 → 寅甲卯乙), 祿位 = the 日干's 祿; pick one, regardless of 身強身弱. Not the 大財庫 (where money is kept): show both.
  One source: `calculateWealthVault` `caiWei` / `luWei` (portal 財庫 tile + report). The three compass cards (財位 / 祿位 / 大財庫) are
  drawn by `portal/src/lib/wealthCorners.ts` for both, so they stay identical (owner 2026-12-30). 甲乙 (財 = 土) = 辰戌丑未 for now, still open.
  **大財庫 placement (owner OK 2026-12-30, course 辅导班 Q&A):** place something at the 大財庫 only if the natal chart has none (`ownVaults`);
  otherwise the 財位 (or 祿位) alone is enough. The money corner takes a safe or 聚寶盆, never water: water goes by the house's 飛星 (向星).
- **命宮:** month by 中氣, 15 − 月 − 時, stem by 五虎遁 (`baziChart.mingGong`, 31/31 teacher reports).
- **玄空飛星 宅盤 / 我的房子 (风水第1期, owner 2027-01-01):** `worker/src/lib/xuankongChart.ts` (人生贏家理氣風水班 2023 講義: 運盤 p.89,
  山/向星 pp.90-95, 逢五 p.93, 替星訣 p.239; a 5 is never replaced, p.249). Checked: p.240 六運 table 23/24 (1 book misprint), p.249 九運 兼盤
  16/16, both homework examples. 替卦 when the facing is more than 4.5° off the mountain's centre line (九六分法, owner ruling; the course is silent).
  `houseReading.ts` = per palace 白話 (strength p.219, star pairs in own words after pp.221-238, 流年 marks, residents' 八宅). Portal tab 「我的房子」
  (`MyHouse.tsx`): the 九宫 follows the floor plan with the 向 palace on the door side. Floor plans sit in the private R2 bucket `fengshui-floorplans`
  (binding `FLOORPLANS`, key plans/<user>/<house>) and are served only through the worker. D1 table `houses`.
  化解/催旺 per palace (`remedyOf` in `houseReading.ts`, 講義 pp.216-217): only 相生/相泄, never 相克 — a 旺/生 star is fed by the element
  that produces it, a 五黃 or failing 2/3/5/7 is drained by the element it produces; "avoid" = the element that works against that; a 催 that
  would feed a star being calmed in the same palace is dropped. Special-pair advice pp.140-152 (`PAIR_ADVICE`). Matches the owner's 2026 sheet.
  Floors (owner 2027-01-01; homework 「楼上一张，楼下一张」): the house row is the first floor (`level_name`), extra floors in D1 `house_levels`
  (max 4 floors, own plan + overlay, same 宅盤). The plan keeps its proportions; the overlay's `pts` = the 4 house corners (TL TR BR BL, %),
  the 九宫 is drawn bilinearly inside them and the 太極 / 24山 centre is where the diagonals cross (owner 2027-01-01). Storage control: a replaced plan overwrites the same R2 key, plans are shrunk in the browser
  (≤1800 px WebP), max 5 houses per member.
- **我的房子 round 3 (owner 2027-01-01):** palace panel splits 「长期 · 房子本身」 (`lines`, remedies `scope: "long"`, `pairTips`) from
  「今年 · 流年」 (`yearLines`, remedies `scope: "year"` = 年星 only, `yearTips`); the plan's remedy tags mark year ones 「今年·」. Plan split
  switch (localStorage `zgc_plan_split`): 九宫格 (by the walls, borders only near the compass) or 八卦扇形 (45° wedges from the 太極 by the
  real bearing, 3 mountains each, clipped to the house outline). 24山 ring/lines are indigo, the grid stays gold. 「问 AI」 =
  `/api/tools/house-chat` (`houseFacts` in `routes/houses.ts`: recomputed 宅盤 + remedies + this month's 好日子布局; explains, never calculates).
- **5 入中宮 and conflicts (owner 2027-01-01):** 向星/山星 5 in the centre (伏吟/反吟) must be 化 with the teacher's fixed remedy: a 龍銀
  plus 60 銅錢 buried at the 太極 centre, on a 庚 or 辛 day, permanent (理氣風水班 Day 4-3 recording). It is NOT needed when the chart
  is 全盤合十 (every palace 向星 or 山星 + 運星 = 10: new patterns 向星合十 / 山星合十, Day 5-1 「他的五被合十了」), or for the 8運
  艮坤 / 丑未 / 寅申 charts (「八運那幾個是特別格局，不用理」). `centreFive()` in `xuankongChart.ts`; reading field `centreFive`. Pattern text for page and report: always `patternPlain(reading, p)`
  (`MyHouse.tsx`), never `PATTERN_PLAIN` directly (it says 「必须化」 even for an exempt chart).
  Long-term vs this year: a long-term 催 whose element feeds a year star that must be 化 stays in the long-term list and the year box
  says to put it away until next 立春 (`yearPutAway`); a year 催 that clashes with a long-term 化 is dropped. Year star pairs
  (`yearTips`) are shown under 「今年星组」, not as 今年摆放.
- **九運大金龍 (owner 2027-01-01; 布局 order: 大金龍 → 城門訣/正零神 → 三元納氣 → 龍門八局/五鬼運財, then the 风水 PDF report):**
  `worker/src/lib/goldenDragon.ts`, returned as `dragon` by the house reading (by the CURRENT period). 金龍訣: period in the centre, odd
  forward / even backward, the palace where 5 lands (頂級理氣 pp.222-225, 九運創富 pp.147-151; 8/8 periods match). 九運 lines (Day 2
  PM-2 recording, homework p.19): 子 = 大金龍, 卯 巳 未 = 小金龍. Use living water or open door/window; not in a bedroom; no water on a
  palace with 5 (never 5 with 3/7); opposite side quieter. Portal: layer 「九运金龙」 (15° wedges) + `DragonCard`; also in 问 AI facts.
- **城門訣 + 正零神 (owner 2027-01-01):** `worker/src/lib/chengMen.ts`, reading fields `chengMen` / `zhengLing` (CURRENT period).
  城門 (理氣班 pp.176-183): the two palaces beside the 向 palace; fly its 運盤 star (direction = 陰陽 of the same-元龍 mountain in that
  star's trigram; a 5 uses the period's trigram, p.179); usable when the period star lands back there; use it on that palace's mountain of
  the 向's 元龍 (water, door or outer gate; the door is still chosen by the 宅盤 first). 正格 = 河圖 partner of the 向 palace. Checked:
  p.178-179 (9 periods), p.180, p.182, p.183. 正零神 (九運創富 pp.127-129): 正神 = the period's palace (九運 離, solid/tall, no water),
  零神 = the opposite (九運 坎, water/open). A usable gate on the 正神 palace → door only, no water. Portal layer 「城门・正零神」 +
  `GateCard`; 问 AI facts.
- **三元納氣 (owner 2027-01-01):** `worker/src/lib/naQi.ts`, reading field `naQi` (CURRENT period). 頂級理氣 pp.4-17: each direction
  carries its trigram's 氣 (坎1 坤2 震3 巽4 乾6 兌7 艮8 離9); 下元 6789 得運 / 1234 失運 (上元 the reverse, 5運 split at 1954); 得運 side:
  doors/windows open, no water; 失運 side: fewer openings, water good; 雙龍之氣 = 合十五 pairs 6+9, 7+8 (上元 合五 1+4, 2+3); 外氣
  (to the outside: career, money, stronger) vs 內氣 (inner doors: family, marriage); a room's 立極 = bed (heart), desk, main sofa
  seat, altar, stove. Meanings per 氣 from pp.15-16 in own words. Portal layer 「三元纳气」 (badge by each palace name) + `NaQiCard`;
  问 AI facts. The member does not mark doors/windows yet, so the card explains how to check each room.
- **門窗 on the plan (owner 2027-01-01):** 🚪/🪟 icons stored in the overlay JSON (`overlay.openings`: k door|window, out, x, y %;
  no migration); bearing from the 太極 → trigram → 三元納氣 good/weak, 雙龍之氣 check in `NaQiCard` (`openingInfo` in `MyHouse.tsx`).
  AI facts don't include the openings yet.
- **布局总览 (owner 2027-01-01: 「不是每个布局都适合每个家…可以清楚标记吗？」):** `FitCard` in `MyHouse.tsx`, first card under the plan:
  ✅ / ⚠️ / ❌ / ❓ per 布局 for THIS home (金龍 spots + rooms, 城門 usable, 正零神 vs 宅盘 5, 三元納氣 by the marked doors, 龍門 / 五鬼 by two
  questions about the outside stored as `overlay.env` {lm, wg} on the house row). 五鬼 巨門水 flowing away = ❌ (講義 p.3 只許來不許去);
  龍門 water from 天劫 = ❌. Plus 「放水最好的位置」: palaces several 布局 want water in, minus 正神 / 宅盘 5 / 三元納氣 得運 / 巨門水流走
  (本站综合, labelled). 城门 / 金龙 rows check the marked 门窗 (owner 2027-01-01 「庚山没有窗户呀」): a usable line with no opening says so; 城门 ✅ only if a door/window is on a usable line, ⚠️ if only water is possible, ❌ if no opening and no water allowed (正神 or 宅盘 5), ❓ if no openings are marked yet.
- **居家外局 (owner 2027-01-01, preview `Docs/previews/home_exterior_layout_2027-01-01.html`):** second tab on 我的房子 (「户型 · 宅盘」 /
  「居家外局」, localStorage `zgc_house_view`). `worker/src/lib/exterior.ts` = the catalogue (四獸 options per side, 20 combinations, 7 groups /
  86 outside items; 一眼斷頂級巒頭學 pp.52-77, 88-162, 164-203; remedies from 風水小貼士合集 居家外局), served by `/api/tools/exterior-catalog`;
  portal `HouseExterior.tsx` (① 四獸 picker, ② checklist, ③ summary). Left/right = standing inside facing the home's 向 (apartment: balcony or main window, 21天八字 讲义 p.12; 青龍 left); front options say 前面, not 门前. The 四獸 picker has 玄武 on top and 朱雀 below (big 宅向 arrow pointing down), so 青龍 sits in the RIGHT column and 白虎 in the left (owner 2027-01-01). Door 煞 items: in an apartment check both the entrance door and the balcony/windows.
  Answers in the house overlay `env` (`beasts`, `ext`, `que` = 缺角 palaces); `exteriorFacts` feeds 问 AI. Texts are own words, harsh
  predictions softened, a fix only where the course gives one; member text never says 课程/老师 (sources go in the 術語 line).
- **我的房子 page layout + water rule (owner 2027-01-01, round 2):** the plan column scrolls with the page; the RIGHT column is sticky with its
  own scroll and shows one panel (`Panel` in `MyHouse.tsx`): 布局总览 (rows folded to verdict + first line, tap to open) / 房间检查 / 每一宫, and
  turning a layer chip ON opens that layer's card there (✕ or turning it off closes it; tapping a palace toggles 每一宫). On phones
  (<1024 px) the opened card sits right under the layer chips. Marks are locked by default (localStorage `zgc_marks_lock`; placing unlocks,
  「✓ 完成并锁定」 locks): locked marks can be tapped but not dragged or deleted, and the plan lets the page scroll. Plan labels are
  de-cluttered after layout (`data-lbl` moved, `data-obst` = member-placed icons stay). 城门 / 金龙 water is NOT allowed on a 三元纳气
  得运 palace (「当运方进气吉，见水则凶」, owner's notes, 頂級理氣 pp.4-17), nor on 正神 / 宅盘 5: with no door/window on the line there,
  the gate is ❌ 这家用不上. 城门 water feature without an opening is otherwise fine (理氣班 p.182; Day 6 recording 「放一个 water feature」).
  The same rule is in the room checks and the 城门 card. 三元纳气 works with air, not water: never suggest water to block weak air (owner).
- **小太極 + 龍過堂 / 虎過堂 (owner 2027-01-01):** each 立極點 (`overlay.seats`) has a facing `f` (screen degrees, set with ↺ ↻; bed = toward
  the feet, desk/sofa = looking out, stove/altar = its front). `seatGuoTang`: looking out from the seat, a door on the RIGHT (開虎門, left
  wall longer) = 龍過堂 (good), on the LEFT = 虎過堂; a sofa goes by its outer door (一眼斷 pp.226-227 沙發, 236-237 神位, 260 床, 270-271 灶,
  282-283 書桌; meanings in own words, `GT_TEXT`). 布局总览 三元纳气 lists the whole home (大太極) and each seat's 小太極 + 龍/虎過堂. 鎖龍 /
  鎖虎 (which side touches a wall) is not built (we don't know the walls).
- **居家外局 layout + 问 AI (owner 2027-01-01, round 2):** same pattern as the plan tab: left = ① 四兽 picker + ② checklist (inputs only);
  right (sticky) = the explanation of what was just tapped (ON opens it, OFF closes it; summary chips open it too), ③ summary, and
  「问 AI：房子外面的格局」 (`HouseChat kind="ext"`, same `/api/tools/house-chat`, whose facts already include `exteriorFacts`). On phones
  the explanation floats at the bottom of the screen (max 45vh).
- **分宫 default = 八卦扇形 (owner 2027-01-01 「应该是以八卦为准是吗？」):** the course draws both (九宫格 as a square, used for 缺角 > 1/3,
  高级风水补习班; and 放射 from the 太極 with the 24 山, which the homework asks for). Anything placed on a mountain line (water, lamp,
  door, 金龍, 城門, 五鬼, 三元納氣) is measured by 放射, so the fan is the default; 九宫格 stays as an option.
- **Water and the 宅盘 stars (owner 2027-01-01):** a 旺/生 向星 is stirred by water, an open door and activity (講義 p.117, p.155): its
  催 text leads with water and never says 「不要放水」 (was: avoid the element that 克s the star, so 向星9 said no water). A 旺/生 山星
  wants 山 (高柜、实墙), so no water there: 布局总览 blocks 金龍 / 城門 / 巨門 / best-water spots on such a palace (`mtStrong`), as it does
  for 正神, 宅盘 5 and a 三元納氣 得運 palace.
- **五鬼運財 objects (owner 2027-01-01):** it is an application of 九星(龍)水法 (講義 p.3; p.4 = the owner's 輔星翻卦 table). 巨門 = water
  (a road, lift, corridor or the entrance door counts; indoors a flowing water feature, not in a bedroom); 五鬼 來龍 = a real hill/tall
  building (~200-300 ft), else a stove, else a lamp that gives off heat (TV / microwave don't count) (五鬼運財 recordings 1-2). Avoid palaces
  with the 宅盘's 5 (teacher: 避開二黑五黃; a lamp = fire feeds the 5), toilets; each spot is measured from the 太極 on its own.
- **房间标签 + 立极点 (owner 2027-01-01):** `overlay.rooms` {t, x, y} (主人房/卧室/孩子房/客厅/饭厅/厨房/厕所/书房) and `overlay.seats`
  {t, x, y, ops} (床头/书桌/沙发主位/灶台/神台; `ops` = ids of the openings of its room, picked on the plan). A room's palace follows the
  current 分宫 switch (九宫格 = the cell it sits in, inverse bilinear; 八卦扇形 = bearing from the 太極). `roomChecks` in `MyHouse.tsx`
  (本站检查 from the rules already built: 25/5 in bedrooms, 69/24/79 kitchen, 財位/金龍 not in the toilet, 旺向星 for living rooms,
  14/16 for kids/study, 流年 marks, residents' 八宅); a seat lists each linked opening's 三元納氣 seen from the seat (頂級理氣 pp.8, 12-14).
- **龍門八局 + 五鬼運財 (owner 2027-01-01):** `worker/src/lib/longMen.ts`, reading fields `longMen` (by the 坐) / `wuGui` (by the 向),
  fixed for the house (not the period). 龍門 (頂級理氣 pp.18-25 table, columns 兌坤離巽震艮坎乾, each value checked against the text;
  輔卦 = the p.25 table row (owner 2027-01-01; two palaces for 坐兌/坤/震, 坐艮 → 兌 with 地刑)): 先天/後天/賓/客/地刑/輔卦 = water in; 天劫 = water out; 案劫 = 明堂; 庫池
  mountain (聚寶盆 or water, Day 2 AM-1); 水口; 正/天/地曜煞 mountains (nothing sharp/odd). 五鬼 (五鬼運財講義 pp.3-9): 納甲 groups;
  巨門水 = the 向 group's 先天 partner group, 來龍 per the handout's 8 diagrams (向午 → 巨門 癸申子辰 matches the recording). Layers
  「龙门八局」 / 「五鬼运财」 + cards + 问 AI facts. The recording's 「庫池放癸」 for a 午向 home differs from the book (坎 → 坤); the book is used.
- **財位・祿位・大財庫 in 我的房子 (owner 2027-01-01):** each resident's `wealth` (house reading; `calculateWealthVault` with the member's
  birth order, same rules as the 八字 財庫 tile) drawn on the 24 山 (layer 「财位・财库」, a picker per resident) + `WealthCard`; 问 AI facts too.
- **风水报告 (owner 2027-01-02):** 我的房子 「📄 生成报告」 → `portal/house-report.html` (`src/houseReport/`), layout = `Docs/previews/fengshui_house_report_pdf_2027-01-02.html`.
  Reuses the 我的房子 logic (exports from `MyHouse.tsx`: `computeFit`, `roomChecks`, `PlanStage`, `gridPlaceOf`, …); never re-implement a rule in the report.
  AI boxes (总览 + 白话总结) from `/api/tools/house-report-ai` (`handleHouseReportAi` in `routes/houses.ts`: `houseFacts` + the portal's verdicts as `extra`;
  explains, never calculates; cached in D1 `translations` lang `zh-house-report`). Same print rules as the 八字报告 (iOS 282 mm); check the sheet
  count desktop + iOS and a two-floor house after any change (harness `C:\dev\fs-portal-build\hxr`, `#ios` / `#two`).
  双星到向 (理氣班 pp.104-105): a palace where 向星 and 山星 are both 旺/生 gets one 「有水也有山」 line (water near, something tall and solid further off).
- **Why a star needs 化 / 催 (owner 2027-01-02):** `portal/src/lib/starWhy.ts` (`whyPalace`), shown under each remedy when one palace is open in 每一宫.
  Fixed rules, no AI: star → family member p.112, body p.220, 山星 health / 向星 money p.113, what stirs each p.117 (bedroom, study, stove → 山星;
  water, doors, activity → 向星), 五黃 pp.146/204, resident's 命卦 vs the star pp.208-213. 5 has no family member: it affects whoever its partner star
  stands for (Day 4 recording). Who sleeps where is unknown, so write 「如果…」. Soften harsh predictions and keep the 「不是医学诊断」 note.
  The 风水报告 prints the same lines under each palace (`whyInChinese()`; rooms of all floors via `roomsAt`). `palHeight` in `houseReport/main.tsx` estimates
  each card in mm for the page breaks: re-calibrate it if card text or font size changes. Star numbers (`data-star`) move off icons inside their own palace.
- **今年一图 (owner 2027-01-02, the teacher's 2022 + 2027 流年佈局 sheets):** `portal/src/components/YearLayoutMap.tsx`, panel 「今年一图」 in 我的房子 and a page in the 风水报告
  (same component). Object goes by the year STAR: 1 流水, 2 铜钱, 3 红布, 4 书籍 + 水培植物, 5 铜钱, 6 印章, 7 注意门户, 8 流水 + 干净明亮, 9 干净明亮; 太歲/歲破/三煞/五黃 no renovation.
  本站综合: where the home's own rules forbid water or red, the object is swapped and the reason shown (「按你家调整过」). Front of the house at the bottom.
  **摆在你家哪里** (owner: 「所有摆设对比家里宫位」): `placements()` checks each object against the rooms marked in its palace (✓ / ✗ / ? not marked); flowing water never in a
  bedroom, toilet or kitchen (swapped); which furniture it goes on is everyday advice, not a course rule. Plan layer 「今年摆设」 (`layers.items`; hides the star numbers while open); report: one plan page per floor.
  **年星 2 = always 病符, 化 with metal (`yearStrength` in `houseReading.ts`)**, per those sheets; a 宅盤 2 stays 生氣 in 九運 (补习班 recording). Before, 年星 2 was 催 with red.
- **缺角 + 玄关 + still water (owner 2027-01-02):** 缺角 = `overlay.env.que`, set by 「▨ 标缺角」 on the plan or the 居家外局 checklist (same data, item `quejiao`); hatched
  and tapped as the plan is split: 九宫格 square or 八卦 wedge (the course allows both; one shared list).
  **Per floor:** the first floor's list is `env.que` on the house row; an extra floor keeps its own in its overlay's `env.que`, absent = same as the first floor (`queOf()`). `missingAt()` takes one list per floor: a palace counts
  as missing for the whole home only if every floor lacks it. The report names the floors; 问 AI gets `levelQue` (`routes/houses.ts`). `missingAt()` in `MyHouse.tsx`: a 缺角 palace with no room marked gets no objects, no water, no remedy tags (page, 今年一图, 布局总览, report); with a room
  marked only part is missing, so objects stay. Course advice: strengthen other good palaces / own 財位; a 財庫 in a 缺角 → the spouse's (創富營 Day 2, 21天 Day 19). Threshold kept at 1/3 (小貼士 p.36 says 2/3, recordings 1/2).
  `noWater()` (`YearLayoutMap.tsx`) and 布局总览 must agree: both also block a palace whose long-term 化 avoids 水. **Still water is not 流水:** 水培植物 is allowed on 得運 / 正神 palaces (补习班 recording, 2027 sheet), swapped for soil only on a
  宅盤 5 or a water-fearing star. 「常年」 items: 聚寶盆 on the 庫池 (no water), 觀音竹 6 stalks for 宅盤 1+4, 4 for 1+6 (合十). Plants and flowing water never in a bedroom; 安忍水, coins and a dry 聚寶盆 may be. Room type `foyer` 玄关.
  **宅盤 6+9 (火燒天門):** 化 with 土 (soil plant / ceramic), and a door already there may be used when 向星 9 is 旺; the 土 waits in a year with 年星 2 / 5 or a 年星 that avoids 土 (`yearPutAway`, 本站推理). 年星 5 / 2 on an outside door → the placement says it must be 化 (安忍水 or
  coins just inside the door). A metal wind chime is for the 5 star only (讲义 p.216): a year 5 = one year, not permanent; recordings disagree about hanging one at the front door.
- **安忍水 (owner question 2027-01-02, Day 4 + 高级风水补习班 recordings):** for 5 and 二黑: ceramic bowl, half coarse/sea salt, 阴阳水 (rain, or hot + cold), 6 (or 5) coins; still, so fine in
  a bedroom; no cupboard; top up when dry; no date needed. Not in a toilet (hang a bronze/metal piece). 7 = plain salt water without coins. Centre 5 = 龍銀 first, 安忍水 if it can't be buried. In all 5 remedy texts (owner OK 2027-01-02).
- **Year star vs long-term (owner question 2027-01-02, 坎 宅6/9 + 年5):** the year's 5 is always 化; meanwhile a 向星 that is normally 催 with water rests for that year (`yearPutAway`; 5 + moving water is the worst
  case in the recordings; 年星 3 the same, as water feeds it). A 宅盤 山星 5 next to a strong 向星 (outside the centre): 化 5 only, no water 催 at all. Year 2 on a 宅盤 3 = 斗牛煞 → red, not coins (p.145). A long-term 化 whose element the year star must not see is put away for the year. Checked by a sweep of
  24 facings × 3 periods × 9 years (5,832 palaces): no contradiction left. Repeat such a sweep after any change to the remedy rules.
- **每月好日子布局 (owner 2027-01-01, teacher's Life Momentum monthly 布局):** `worker/src/lib/monthlyLayout.ts`, `/api/tools/monthly-layout`,
  portal `MonthlyLayoutCard.tsx` under 我的房子 (📍 marks the palace on the plan). A short 奇門 布局 (about 2 weeks, set up inside the
  時辰, local time). Decoded rule (4/4 teacher samples: 2024-06-28 巳, 2025-01-19 午, 2025-01-22 辰, 2025-02-22 未): direction = the 時盤
  palace with 吉門 (開/生/休) + 天盤奇 (丙 in all four), skipping 空亡/入墓/擊刑/門迫 and 五不遇時; objects = the 奇門符號 handout objects
  of its 九星 / 八神 / 天盤干 (own words; 九天 = 飛機 講義 p.96; 勾陳 = hook, the teacher's choice). Day ranking is 本站综合 (his method is
  not public): top 2 days ≥4 days apart. How-to tips = Momentum Q&A in own words.
  **Round 2 (owner 2027-01-01, 5 more 2026 samples, 「完全和老师的 not match」):** given the teacher's date + 時辰 the rule is 9/9 (direction,
  objects, purpose); also skip 宮迫, any 時辰 incl. 亥/子 (子 = 00:00-00:59), objects as he chose them (九地 地球儀, 太陰 羽毛, 天任 大象,
  丁 蠟燭, 丙 鹽晶燈). His DAY choice is not decodable (150-200 candidates a month; 日盤/月盤/通書/weekday don't separate them;
  `data/private/teacher_qimen/monthly7.ts`), so the card has 「自己选日子」 (`layoutAt`, request `{date, branch}`) and labels our own
  dates as not his. The owner's subscription ended (no more teacher dates). Later idea (owner, not now): 奇門陰盤 (于城道 单宫奇门 course).
- **奇門排盤 (owner 2027-01-01):** `worker/src/lib/qimenChart.ts` (`calculateQimenChart`, `qimenJu`), returned as `chart` by
  `/api/tools/qimen`; portal `QimenChartView.tsx` on the 奇門排盤 tab. 轉盤 時盤 by the 講義 「奇門排盤8大步驟」 (高级奇門策略2023
  pp.346-372); 定局 by 置閏法 (the teacher: 「我们用的系统叫置闰法」, 預測班 Day 1). 冬至/夏至 上元 符頭 = 9 days before to 5 days
  after the solstice, otherwise 芒種/大雪 repeat (閏). 驛馬 by the hour branch for the 時盤 (預測班 奇門預測2022 p.207 「以時支計算」; p.358's day branch is for the 命盤), 空亡 = the hour's 旬空, 擊刑/入墓 on the 天盤干.
  Checked: both worked examples in the 講義, 16 teacher 命盤 PDFs (128/128 palaces) and 7 teacher 時盤 screenshots incl. the 置閏 case 2025-06-23 (芒種下元 after 夏至); scripts in `data/private/teacher_qimen/` (`compare.js`, `palaces.js`, `pro.js`). 解盤 rules: 預測班 奇門預測2022 pp.223-288 (用神 per topic). Not yet: the teacher's 命盤 extras (命宮,
  年齡段 per palace, 六親 labels, 納甲卦 ring, 格局 names beyond 伏吟/反吟) — find the course rule first. The portal sends the
  datetime-local string (wall-clock time), like the 八字 tools.
  **日/月/年盤** (`calculateQimenChart(dt, mode)`, decoded from the teacher's free site, 8/8 each): the same steps with that pillar as the
  lead; 日盤 局 = the day's 時盤 局; 年盤 陰遁 by 60-year 三元 of the 立春 year (1984-2043 陰七); 月盤 陰遁 by 5-year blocks (上 陰一, 中 陰七,
  下 陰四; only 下元 verified). **格局**: chart line + palace 格局 (高级奇門策略 pp.185-225); 「X奇旺相」 is the teacher-software label.
  **解盤** `qimenReading.ts` (16 topics, 預測班 pp.198-288, walked through the 六步骤; verdict score is 本站综合, labelled) and symbol notes
  `qimenSymbols.ts` (own words + page refs, never 讲义 text). Always write 比合 / 合, never 比和 (owner). `/api/tools/qimen-chat` = AI about
  one chart from a fact sheet only.
  **命盤 (owner 2027-01-01)** = `calculateQimenChart(birth, "hour", { ming: true })` (request `ming: true`; portal button 「排这个人的命盘」 in the
  问测者 box): 空亡 and 驛馬 by the DAY pillar, 「命」 = the 日干's 天盤 palace (甲 → 遁干), ages 1~10 at the 年支 palace then clockwise
  坎→艮→震→巽→離→坤→兌→乾, 10 years each. Decoded from the 16 teacher 命盤 PDFs: every palace matches (`data/private/teacher_qimen/mingcheck.ts`).
  The 問事 年命 (asker's birth-year stem, 甲 → 遁干, by 立春) is a different thing: `natalOf()`, returned as `natal`, framed on the chart
  as soon as a person is chosen. The teacher's 「命盤 vs 流年盤」 reads the 命 palace on the 流年 年盤 (= our 年盤; 2027 checked 9/9): built as `qimenYear()` in
  `personContext.ts` (`personYear().qimen`, also in the AI personal facts), card 「奇门：命盘 vs 流年盘」 in 流年總覽 (owner 2027-01-01;
  a private sample reproduces the teacher's 2027 report).
- **Two looks (owner 2026-12-20):** classic (light/dark, default) and the opt-in 「✦ 新版」 green look, each with its own 明亮/暗黑 (`lib/theme.ts` `zgc_style`, `zgc_green_theme`;
  新版 明亮 = new layout + classic light colours (owner): green colour overrides are scoped to `html.theme-green.dark`, `:not(.dark)` only sets `--g-*`;
  `html.theme-green` overrides in `index.css`, no per-component code). Layout per page via `g-page`/`g-shell`/`g-col`/`g-step`/`g-only` (`hidden` attr)/`c-only`
  classes, plus `g-grid`/`g-contents`/`g-c1`/`g-c2`/`g-span2` and shared `components/GLayout.tsx` (`StepHead`, `ScoreTile`) (擇日, 每日通勝, 八字全解 with ①②③ tabs `g-sec-off`; 個人吉方 uses the same layout in both looks (owner 2026-12-23: summary bar 命卦/最吉方/最要避開/中宮, ① 生辰 + ② 八字 | ③ 吉星 tiles, ④ 吉凶方 | ⑤ 飛星 identical 3×3 grids with lists; preview `Docs/previews/personal_directions_layout_2026-12-23.html`) with a simple
  四柱 table (天干 above 地支; the full 八字全解 table was too much there, owner); preview
  `Docs/previews/bazi_new_layout_2026-12-20.html`); classic must stay unchanged and 新版 must fit phones. New colour classes must look right in both; preview
  `Docs/previews/theme_dark_green_2026-12-20.html`.
- **中文 / English (owner 2026-12-28, for the public launch):** every screen string is written as `tr("中文", "English")`
  (`portal/src/lib/i18n.ts`; switch = 「EN / 中文」 button, localStorage `zgc_lang`, reloads the page). **The English must read
  naturally, not word for word** (owner): say what it means in everyday words; terms via `lib/glossary.ts` (portal) and
  `worker/src/lib/glossary.ts` (worker), e.g. 用神 = "helpful element", 生氣 = "Prosperity". Owner-set terms (2026-12-28): 命卦 = "Profile Type", e.g.
  "Profile Type: 1 (White Life Star · Kan)" everywhere (was "Life Destiny"; never "life gua"), 禍害 = "Harmful", 六煞 = "Disputes & Entanglements", 三煞 = Three Killings "(theft, disaster, injury,
  financial loss)", 歲破 = Year Breaker "(wealth loss, obstacles, illness)". 八字全解 profile (owner 2026-12-28): 空亡 = "Void", 命主 = "Core Element", 貴家康能量 = "Status/Family/Health Energy",
  天干/地支用神 = "Favorable Elements (Outer / visible)" / "(Inner / foundational)", 調候 = "Seasonal Adjustment", 日主分數 =
  "Score: 7.2 pts", 五行人格 = Executional (執行型), Business-oriented (經營型), Creative (創作型), Intellectual (智慧型), Managerial (管理型), 從強 = "Very Strong (Metal element exceptionally strong)"; fields as "Label: value" on one line,
  "Lunar Birth" shown; pillar side labels "Outer" / "Inner"; no "(Chinese count)" on ages.
  **English explanations carry no jargon** (owner 2026-12-29): say what it means for the person, naming people, e.g. "You work
  well together with your staff", not "Bing and Xin combine"; 用神 = "favorable element(s)" in all English text; 十神 role names (Peer, Rival, Authority, Pressure…) are not shown in
  English, only their plain meanings (`TEN_GOD_PLAIN_LABEL`); 命主 / 日主 = "Core Element". Technical
  names belong only in the Chinese 「術語」 line. English pillar chart follows the teacher's English chart: Chinese characters
  and relation badges stay, with pinyin + element/animal underneath and 2-letter 十神 codes (F RW EG HO DW IW DO SK DR IR, 命主 DM).
  「術語」 lines stay Chinese under a
  "Terms:" label. Requests carry `X-Lang`; the worker reads it with `langOf(c)` (`lib/lang.ts`) and AI prompts append
  `ENGLISH_ANSWER`. Any new screen text or worker sentence needs both languages. Done so far: app frame, login, 家庭成员,
  问答 (+ home card), 流年总覽, 八字全解 (its worker prose via `/api/tools/bazi-prose-en` + `localizeProse`). Still Chinese: 每日通勝, 個人吉方, 擇日
  (next, in that priority), then the rest. Course-derived prose (日柱直斷, the worker's 八字全解 paragraphs) gets English from
  the model, cached in D1 `translations` (`lib/translateCache.ts` `cachedEnglish` / `cachedEnglishStrings`, owner 2026-12-28),
  never as English tables in git. A new prose field must be added to `PROSE_KEYS` on both sides.
- **Portal text:** `simplify()` must wrap each child component's own JSX. Prefer
  tap-to-explain over always-on text (owner preference).
- **Explanations for members must be 白話** (owner): say what a result means *for this person's
  chart*, in friendly everyday words, not what the term means. Technical terms go only in a
  small, separable 「術語」 line, so they can be made admin-only later. A raw pattern name such as
  從兒格 is jargon: show a plain label (e.g. 從弱（順勢發揮才華）) and put the name in 術語.
- **八字 tap-to-explain** (`CellExplain` in `BaziComprehensive.tsx`) reads each natal 干/支 as WHO
  the position is × WHAT the character is to the 日主. WHO comes from `POSITION_REP` (讲义 四柱的代表 plus the
  owner's chart: 時支 子女・下屬, 月支 同事・父母・兄弟, 年支 朋友・祖輩). WHAT is the computed 十神 grouped into 5 plain
  families (`POSITION_PLAIN`). The panel also lists the character's computed 合/沖/刑/害/破 (`CellRelationList`). Name people
  in sentences with `WHO_PLAIN`, which has natural wording per position. Never build 「你的」 + an area (「你的社會」 confused
  the owner). Don't add extra readings the rules don't compute, e.g. 丙辛合 → 「晚年出名」.
- **「白話詳解」 (AI) only explains, never calculates.** `worker/src/routes/baziExplain.ts` recomputes
  the chart server-side and sends the model a fact sheet of computed results. The model must not
  change or add conclusions, bring in other schools' rules, or mention 讲义/courses/software.
  No 讲义 text is sent. Offered per section (① ② ③), per 流年 and per 大運. Model: the current
  Workers AI `CHAT_MODEL` (free tier). DeepSeek can replace it behind the same endpoint if the
  owner wants: key via `wrangler secret`, but member birth data would then leave Cloudflare.

## Handover discipline

`Docs/documentation.html` has a `#handover` section (Done / In progress / Next
steps / Change log). Whenever meaningful progress happens in a conversation — a
pipeline stage built, a decision made, a schema change, a pilot run completed —
**update that section** before ending the turn, so the next conversation (or
another contributor) can resume from it without re-deriving context. At the start
of a new conversation about this project, read that section first.

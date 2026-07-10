# 诸葛测 (Zhuge Ce) — Google Sites reference notes

Recorded 2026-07-10 from `https://sites.google.com/view/zhugece` while the owner
temporarily published it with link-sharing for this purpose. The owner may revert
sharing to restricted now — this file preserves what was captured.

**Site disclaimer (verbatim intent):** "THIS SITE IS ONLY FOR PERSONAL REFERENCE, NOT
FOR PUBLIC." Reinforces the existing constraint that none of this is meant to leave
the private circle — see `.claude/memory/critical_constraints.md`.

## Navigation structure — five sections, not four

1. **九运 (Nine Periods)** — annual forecasting (incl. 2024 predictions) and QiMen
   divination applications. **Not currently in our crawl scope** — corresponds to
   the `04. 九运` folder under 羅一鳴 that we haven't crawled yet (we scoped
   01/02/03/05 only). Flag for a scope decision.
2. **风水 (FengShui)** — landscape assessment, layout principles, water formations,
   一眼斷 (instant assessment), foundational principles, I Ching connection,
   nine-star analysis, 玄空六法 (XuanKong Six Methods) and other schools.
3. **八字 (BaZi)** — natal chart analysis: 十天干 (ten stems) through 十神 (ten gods),
   elemental strength, destiny patterns, health indicators, partnership
   compatibility, investment guidance.
4. **奇门遁甲 (QiMen Dunjia)** — symbolic systems (stems/trigrams/gates/stars/deities),
   six methodological applications incl. forecasting business transactions and
   real-estate evaluation, strategic positioning, tactical execution.
5. **六爻 (LiuYao)** — I Ching-based divination method, foundational teachings. This
   is the more precise name for what we'd been calling "易经系统/YiJing" generically —
   六爻 ("six lines") is the specific hexagram-casting divination method, matching
   the 现时起卦/报数起卦/指定起卦/电话起卦 tools already in our calculator backlog.

## Additional resources mentioned on the site
- Links to Google Drive lecture materials
- Multiple third-party divination software platforms (BaZi/QiMen/LiuYao tools)
- Links to external teaching platforms and ranking tools

## Full site map (recorded 2026-07-10, before unpublish)

Deeper navigation tree captured while briefly re-published:

- **九运**: `/九运` → `/九运/2024年运` → `/2024-预测`, `/2024-奇门`, `/影响因素`
- **风水**: `/风水/一眼斷` (11 sub-pages: 玄武后稳固性, 朱雀前开矿性, 青龙左圆融性, 白虎右破坏性,
  论水局, 架构, 植物, 外局, 内巒, 理气, 商业风水), `/风水/基本`, `/风水/易经风水`,
  `/风水/4大基本格局`, `/风水/风水布局` (8 sub-sections)
- **八字**: `/八字/基本`, `/八字/八字终极论命` (50+ child pages: heavenly stems, ten gods,
  five elements, life analysis)
- **奇门遁甲**: `/奇门遁甲/基本架构`, `/奇门遁甲/符号` (九宫八卦, 八门, 九星, 八神, 关键词),
  `/奇门遁甲/奇门六法` (6 methods, 40+ subsections), `/奇门遁甲/奇门易经` (64 hexagrams
  mapped), `/奇门遁甲/奇门阴盘于城道老师`
- **六爻**: `/六爻/六爻-基础`, `/六爻/相天六爻古法溯源班-链接`

**Important limitation:** the top-level section pages (九运/风水/六爻 successfully
fetched; 八字/奇门遁甲 URLs 404'd — likely a path-encoding mismatch, not re-attempted
given time pressure to unpublish) are themselves navigation indexes pointing at the
child pages above — they are NOT where the substantive teaching content lives. Real
content is in the 50+ (八字) and 40+ (奇门遁甲 六法) nested child pages, which weren't
individually fetched here. **This file is a structural map, not a full content
backup.** If a complete backup is needed later, re-publish briefly and use a proper
mirroring tool (`wget --mirror --convert-links --page-requisites <url>`, or a browser
extension like SingleFile) rather than page-by-page fetching.

Site also references external tools/platforms by other named practitioners
(方塘有课, 于城道) beyond 罗一鸣 — worth keeping in mind if any of that gets referenced
later, same "never expose names publicly" rule applies per this project's constraints.

## How to apply
- Rename "易经系统/YiJing" to **六爻 (LiuYao)** in the portal's tool taxonomy and UI
  for accuracy — update `PROJECT_BRIEF.md` §11 and the preview artifact next time
  either is touched.
- Decide whether to add `04. 九运` to the crawl scope (currently out of scope,
  alongside 06/07/etc. which the owner already excluded intentionally) — this one
  looks like it may have been an oversight rather than an intentional exclusion,
  since it's a core topic on the owner's own reference site.

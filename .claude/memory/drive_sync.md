---
name: drive-sync
description: Google Drive for Desktop local path has moved twice — now at C:\Users\Yama\Google Drive\My Drive
metadata:
  type: project
---

As of 2026-07-05, the owner switched Google Drive for Desktop away from the
virtual `G:\My Drive` mount to a local synced folder at
`C:\Users\Yama\My Drive` (confirmed: `G:\My Drive.lnk` is now a leftover shortcut
pointing at the new path; the real files, including a `.tmp.drivedownload` staging
folder, live under `C:\Users\Yama\My Drive`). The switch appears to correspond to
the owner making a full local/offline copy of Drive.

**Why it matters:** `PROJECT_BRIEF.md` §3 and §9 hard-code `G:\My Drive\...` as the
source paths and note an open caveat about Mirror vs Stream sync mode (streamed
placeholders would force one-file-at-a-time processing to avoid filling disk).
The move to a genuine local folder resolves that caveat in favor of Mirror-like
behavior (files are fully present locally, not streamed on demand) — but
`PROJECT_BRIEF.md` itself has not yet been edited to reflect the new path.

**How to apply:** before running the crawler or any pipeline step, verify the
current path to `00. Courses\羅一鳴` (it may have moved again) and update
`PROJECT_BRIEF.md` §3/§9 with the confirmed path rather than assuming `G:\`.
The full account re-sync triggered by this switch can take a long time (404GB+
across the whole Drive, not just this course folder) — don't assume all source
files are present immediately after the switch; verify file sizes look complete
before crawling.

**Update 2026-07-05 (later same day):** spot-checked the course folder —
only 13 real files / 1.09GB on disk vs. the ~404GB expected; a sampled `Video`
subfolder was empty except `desktop.ini`. Initially looked stalled (no
`.tmp.drivedownload` activity, no active download visible at that instant), but
the owner confirmed via the Drive desktop app UI that it's actively mid-sync:
"Syncing... 60,945 files, 9 minutes left" (account-wide, not just this course
folder). So the sync is progressing normally, just not finished — the earlier
"stalled" read was a false alarm from sampling between bursts. C: drive has
~558GB free, which is enough headroom.

**How to apply (updated):** don't re-run the crawler or trust file-size counts
in this folder until the Drive app's own sync UI reports idle/complete (check
"Sync activity" in the Drive app, not just filesystem heuristics — a quiet
moment in `.tmp.drivedownload` doesn't mean sync is done or stuck). Once it
reports complete, re-verify file counts/sizes against the expected ~404GB
before updating `PROJECT_BRIEF.md` §3/§9 paths or starting Phase 0.

**Update 2026-07-09: path moved AGAIN, sync now looks essentially complete.**
The project itself is now at `C:\Users\Yama\Google Drive\My Drive\88.Source_Code\FengShuiAdvisor`
(previously under `C:\Users\Yama\My Drive\...`), confirming Google Drive for
Desktop's local sync root moved a second time, to
`C:\Users\Yama\Google Drive\My Drive`. `C:\Users\Yama\My Drive` no longer
exists on disk. The course folder is confirmed present at
`C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴` with **4,631 files /
~761GB** — well past the earlier 13-files/1.09GB snapshot, and larger than
the original ~404GB estimate (the estimate was likely rough, or this count
includes files beyond the original scope). This strongly suggests the
account-wide resync from the 2026-07-05 switch is complete or nearly so, but
this was a single point-in-time measurement, not a Drive-UI-confirmed idle
state.

**How to apply (2026-07-09):** `PROJECT_BRIEF.md` §3/§5/§9 have been updated
to the new `C:\Users\Yama\Google Drive\My Drive\...` path. Before starting
Phase 0 (crawler), re-run a quick file count against this path a second time
(e.g. an hour apart) to confirm it's stable/not still climbing, and/or check
the Drive desktop app's sync UI directly, before trusting it as the final
count. Given the path has now moved twice in under a week, always verify the
path is still current before any pipeline run rather than assuming this memory
is still accurate.

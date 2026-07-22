---
name: preview-artifacts-policy
description: Owner wants every UI/design preview also saved as a static HTML file under Docs/previews/, not just published as a claude.ai Artifact
metadata:
  type: feedback
---

Whenever a preview/mockup is built for the owner to review before implementing a change
(e.g. a proposed reorder, a layout comparison, a design option) — save a copy of the
preview HTML under `Docs/previews/` in the project repo, in addition to (not instead of)
publishing it as a claude.ai Artifact.

**Why:** owner said "Remember this in memory. all preview pls save in Docs in html format"
— Artifacts are convenient for interactive review in the moment, but the owner wants a
durable, local copy that persists in the project itself and survives independent of the
Artifact platform/session.

**How to apply:** naming convention `Docs/previews/<topic>_<YYYY-MM-DD>.html` (e.g.
`bazi_reorder_preview_2026-07-19.html`, the first one created under this policy). The file
should be the same self-contained HTML written for the Artifact (inline CSS, no external
deps) — just copy it into place after publishing the Artifact. This applies to any future
preview, not only portal/BaziComprehensive-related ones.

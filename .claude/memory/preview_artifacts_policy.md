---
name: preview-artifacts-policy
description: Owner wants every UI/design preview saved ONLY as a static HTML file under Docs/previews/ — do not publish it as a claude.ai Artifact
metadata:
  type: feedback
---

Whenever a preview/mockup is built for the owner to review before implementing a change
(e.g. a proposed reorder, a layout comparison, a design option, a knowledge/scope catalog)
— save it as self-contained HTML (inline CSS, no external deps) under `Docs/previews/` in
the project repo. **Do not also call the Artifact tool.**

**Why:** originally (2026-07-19) the owner asked for previews to ALSO be saved locally,
in addition to publishing as an Artifact. On 2026-07-28 the owner corrected this further:
"pls stop creating the artifacts, I want it in preview in html format that store in Docs
folder" — i.e. the Artifact publish step itself is now unwanted, not just insufficient on
its own. The local HTML file is the deliverable; nothing needs a claude.ai link.

**How to apply:** naming convention `Docs/previews/<topic>_<YYYY-MM-DD>.html` (e.g.
`bazi_reorder_preview_2026-07-19.html`, `knowledge_extraction_catalog_2026-07-28.html`).
Write the file with the Write tool and stop there — do not call the Artifact tool for
project previews/mockups unless the owner explicitly asks for a shareable link again.

---
name: critical-constraints
description: Non-negotiable rules on source-file handling and copyrighted course material for FengShuiAdvisor
metadata:
  type: feedback
---

Never write to, rename, move, or delete anything under the source course-material
root (currently `C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴` — this path
has moved twice, originally `G:\My Drive\...`, briefly `C:\Users\Yama\My Drive\...`;
see [[drive_sync]] and always verify before running anything). Pipeline code only
reads a source file, works on a temp copy elsewhere, and writes output to a
separate location.

Never let processed course content (transcripts, chunks, extracted images) reach
GitHub or any public surface. The material is paid/copyrighted and the portal is
**invite-only, multi-user** (corrected 2026-07-09 — originally scoped as
single-user), locked to a small trusted circle (family/friends) the owner
personally admits — never open/public registration. Auth mechanism (Cloudflare
Access allowlist vs. app-level invite auth like the sibling Finance Advisor
portal) is still an open decision, see `PROJECT_BRIEF.md` §5.

**Why:** the source is the owner's only copy of ~404GB of paid course material
(风水/八字/奇门). Source-file loss is unrecoverable; copyright exposure is a legal
risk to the owner. These are stated as CRITICAL CONSTRAINTS in `PROJECT_BRIEF.md`
§2.

**How to apply:** before writing or approving any pipeline script (crawler,
extractor, transcriber, queue worker), confirm it only opens source files for
read and writes exclusively to `data/` (gitignored) or a temp path. Flag any diff
that touches the source root path with anything other than a read.

**Never expose the course teacher's real name (羅一鳴 / Louis Loh) anywhere in
user-facing product surfaces** (portal UI, chat responses, preview artifacts,
marketing copy) — corrected 2026-07-10 after an early portal-preview artifact
put "by 羅一鳴" in the brand subtitle and "内容源自羅一鳴老师课程" in a footer.

**Why:** the owner does not plan to publish the portal, but intends to share
it with close family, who may screenshot pages for personal use — an
unintentional leak of the teacher's name/course branding is a real risk the
owner explicitly flagged, distinct from the general course-copyright
constraint above. The product's own brand is **诸葛测** (Zhuge Ce / Zhuge Ce Zi)
— the owner's actual practice name, with a real logo at
`C:\Users\Yama\Google Drive\My Drive\00. Courses\诸葛测 Site\Images\zgcz_01.png`
(read-only, same rule as course material) and a Google Sites page at
`https://sites.google.com/view/zhugece` (not yet readable — requires Google
login; owner may publish it with link-sharing temporarily so it can be fetched
and recorded, then revert to restricted).

**How to apply:** when writing any chat prompt, UI copy, citation text, or
report template, refer to course/program titles generically if needed but
never surface the teacher's personal name. Use "诸葛测" as the product brand.
Citations can still reference internal program/course titles (e.g. "创富风水学习营")
since those are less personally-identifying than a name — this rule is
specifically about the teacher's name, not all course metadata.

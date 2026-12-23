# Membership roles & permission-gated sources (planned, deferred)

**Owner decision 2026-12-05.** The portal will later open to the public with **paid
self-registration**, extending the existing member management. Today that is invite
codes plus `users.is_admin`, `is_suspended` and `access_expires_at` (worker `routes/auth.ts`,
`routes/admin.ts`, portal Admin tab).

**One portal, permissions, not two portals:**
- **Admin:** all administration (members, invites, payments, permissions) and can view
  **sources and technical explanations**. That covers 讲义/八字秘诀 page refs, 「依讲义」 and
  teacher wording, 「出處：」 lines, 喜用提要 quotes, 合化 reasons and rule notes.
- **Members:** results only, plain language, with no technical explanation and no source.

**Priority:** correct calculations and UI/UX first. This work waits until the owner asks.

**Build order (suggested):**
1. Add a role or `can_view_sources` flag on `users`; return it from login and `/me`.
2. Add a portal auth context, plus a `<SourceNote>`/`<Technical>` wrapper that renders only for
   admins. Move every 「出處」 line, page ref and teacher reference into it.
3. Strip source refs server-side from worker-generated detail strings for non-admins.
4. Decide whether members see chat (RAG) citations.
5. Add paid public registration (payment provider, plans, expiry via `access_expires_at`).

**Until then:** keep source and technical text in separable elements so they're easy to gate.

**⚠️ Before step 5:** remind the owner that hiding attribution doesn't change that rules
and explanation text are derived from paid, copyrighted course material (CLAUDE.md
constraint #2; the 讲义 has a no-reproduction notice). The owner acknowledged this and
deferred it; get a decision, ideally with the teacher's permission, before public launch.

- 2026-12-23: 问答 now answers for a chosen family member (`personContext.ts`, 【对你来说】 box). Its citation chips
  (course · program · page) are source lines: gate them for admins when roles are built. The 对你来说 text itself is
  computed results in plain words, fine for members.

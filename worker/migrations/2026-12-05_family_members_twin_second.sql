-- 2026-12-05: 雙胞胎第二個出生 flag on saved family members (日柱 moves to the next 干支, see
-- worker/src/lib/baziChart.ts). Run ONCE on the remote D1 before deploying the worker that reads it:
--   npx wrangler d1 execute fengshui-advisor-db --remote --file=migrations/2026-12-05_family_members_twin_second.sql
ALTER TABLE family_members ADD COLUMN is_twin_second INTEGER NOT NULL DEFAULT 0;

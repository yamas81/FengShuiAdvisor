-- 2026-12-27: per-member feature access (owner: choose which tools each person can see).
-- JSON array of feature keys (worker/src/lib/features.ts); NULL = every feature, so existing accounts keep everything.
-- Run ONCE on the remote D1 BEFORE deploying the worker that reads it:
--   npx wrangler d1 execute fengshui-advisor-db --remote --file=migrations/2026-12-27_user_features.sql
ALTER TABLE users ADD COLUMN features TEXT;
-- Per-member cap on saved 家庭成员 (owner 2026-12-28, default 1). Admins are not capped. Existing rows above
-- the cap are kept; the member just can't add more until under it.
ALTER TABLE users ADD COLUMN max_members INTEGER NOT NULL DEFAULT 1;

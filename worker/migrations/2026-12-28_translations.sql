-- 2026-12-28: cached English translations (owner: 「AI translate + cache」 for course-derived prose such as 日柱直斷).
-- The worker asks the chat model once per text and keeps the result here, so no course-derived English goes into git.
-- Run ONCE on the remote D1 before deploying the worker that reads it:
--   npx wrangler d1 execute fengshui-advisor-db --remote --file=migrations/2026-12-28_translations.sql
CREATE TABLE IF NOT EXISTS translations (
  key TEXT PRIMARY KEY,        -- e.g. daypillar:甲子:v1:<hash of the Chinese>
  lang TEXT NOT NULL,          -- en
  body TEXT NOT NULL,          -- JSON, same shape as the Chinese fields sent
  model TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2026-12-23: 问答 for a person (owner). 「这是我」 flag on family members (the default person in 问答),
-- and the person a chat thread is about. Run ONCE on the remote D1 before deploying the worker that reads them:
--   npx wrangler d1 execute fengshui-advisor-db --remote --file=migrations/2026-12-23_chat_person.sql
ALTER TABLE family_members ADD COLUMN is_self INTEGER NOT NULL DEFAULT 0;
ALTER TABLE chat_threads ADD COLUMN member_id INTEGER;

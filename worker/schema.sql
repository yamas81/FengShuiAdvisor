-- Cloudflare D1 schema (draft) — mirrors the local schema/chunks.sql shape, adjusted
-- for what the crawl actually found (course/program, not the originally-planned
-- day/session/topic, since the real folder structure turned out far less regular
-- than PROJECT_BRIEF.md §7's original draft assumed).
--
-- NOT applied anywhere yet — no D1 database exists for this project. Apply with:
--   wrangler d1 execute <db-name> --remote --file=worker/schema.sql
-- only after `wrangler d1 create` has been run (owner's explicit go-ahead needed —
-- that creates a real, billable resource).

CREATE TABLE IF NOT EXISTS chunks (
  id              TEXT PRIMARY KEY,       -- uuid4, matches the local chunks.id
  source_file_id  INTEGER NOT NULL,       -- matches local manifest.db's source_files.id
  source_rel_path TEXT NOT NULL,
  course          TEXT NOT NULL,          -- 八字|风水|奇门遁甲|九运|Life Momentum
  program         TEXT,                   -- workshop/package folder name
  locator         TEXT,                   -- 'ts=00:41:23' | 'page=12' | 'slide=5'
  content         TEXT NOT NULL,
  content_kind    TEXT NOT NULL,          -- speech|document|slide
  lang            TEXT,
  created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chunks_course ON chunks(course);
CREATE INDEX IF NOT EXISTS idx_chunks_program ON chunks(program);

-- Keyword/full-text search companion to Vectorize's similarity search — fengshui/
-- bazi/qimen jargon often needs exact-term match, not just semantic similarity.
CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
  content,
  content='chunks',
  content_rowid='rowid'
);

-- Users / invite-only auth (mechanism still undecided — see PROJECT_BRIEF.md §5 and
-- the handover's Open Doubts table; this shape works for either Cloudflare Access
-- allowlist metadata or app-level invite auth, so it's not wasted either way).
CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  display_name    TEXT,
  is_admin        INTEGER NOT NULL DEFAULT 0,
  invited_by      INTEGER REFERENCES users(id),
  created_at      TEXT NOT NULL
);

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

-- Users / invite-only auth. Decided 2026-07-10: app-level invite-code system
-- (matching the sibling Finance Advisor portal's approach), not Cloudflare Access.
CREATE TABLE IF NOT EXISTS users (
  id                  INTEGER PRIMARY KEY,
  email               TEXT NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,       -- PBKDF2, see worker/src/lib/crypto.ts
  display_name        TEXT,
  is_admin            INTEGER NOT NULL DEFAULT 0,
  is_suspended        INTEGER NOT NULL DEFAULT 0,  -- admin-set kill switch, checked on every request
  access_expires_at   TEXT,                        -- admin-set account expiry (added 2026-07-20), distinct from session expiry
  features            TEXT,
  max_members         INTEGER NOT NULL DEFAULT 1,  -- 家庭成员 cap, admins exempt (added 2026-12-28)                        -- JSON array of feature keys, NULL = all (added 2026-12-27, migrations/)
  invited_by          INTEGER REFERENCES users(id),
  created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invite_codes (
  code            TEXT PRIMARY KEY,
  created_by      INTEGER REFERENCES users(id),
  used_by         INTEGER REFERENCES users(id),
  expires_at      TEXT,
  created_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token           TEXT PRIMARY KEY,    -- random 256-bit hex, sent as a Bearer token
  user_id         INTEGER NOT NULL REFERENCES users(id),
  created_at      TEXT NOT NULL,
  expires_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- Saved family-member birth profiles, so the calculator tools don't need the
-- birthday/time re-entered every time. Scoped per-user (added 2026-07-11).
CREATE TABLE IF NOT EXISTS family_members (
  id              INTEGER PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id),
  name            TEXT NOT NULL,
  birth_datetime  TEXT NOT NULL,       -- ISO string, local birth date+time as entered
  is_male         INTEGER NOT NULL,
  is_twin_second  INTEGER NOT NULL DEFAULT 0,  -- 雙胞胎第二個出生 (added 2026-12-05, migrations/)
  birth_order     INTEGER NOT NULL DEFAULT 1,  -- 胎次 1-4 (2026-12-28); 日柱 moves forward birth_order−1 干支
  sort_order      INTEGER NOT NULL DEFAULT 0,  -- user-controlled display order
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_family_members_user ON family_members(user_id);

-- Chat history (added 2026-07-17) — the 问答 tab previously kept messages in React state
-- only, lost on tab switch or reload. Each thread is a saved conversation; title auto-fills
-- from the first question (truncated) unless the user renames it. Bookmarking is a plain
-- boolean rather than a separate tags/groups table — the owner asked for "group/bookmark",
-- and a single pinned flag covers that without adding a second concept to manage.
CREATE TABLE IF NOT EXISTS chat_threads (
  id              INTEGER PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id),
  title           TEXT NOT NULL,
  bookmarked      INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_threads_user ON chat_threads(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id              INTEGER PRIMARY KEY,
  thread_id       INTEGER NOT NULL REFERENCES chat_threads(id),
  role            TEXT NOT NULL,       -- 'user' | 'assistant'
  content         TEXT NOT NULL,
  citations_json  TEXT,                -- JSON-serialized Citation[], assistant messages only
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(thread_id, created_at);

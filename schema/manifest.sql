-- Local batch-phase manifest. One row per source file discovered by pipeline/crawler.py.
-- Lives at data/manifest.db (gitignored) — never contains course content itself, only metadata.

CREATE TABLE IF NOT EXISTS source_files (
  id              INTEGER PRIMARY KEY,
  root_course     TEXT NOT NULL,        -- a COURSE_FOLDERS label in pipeline/common.py
  rel_path        TEXT NOT NULL,        -- path relative to the root_course folder, forward slashes
  program         TEXT,                 -- first path segment under root_course (workshop/package name)
  file_name       TEXT NOT NULL,
  ext             TEXT NOT NULL,        -- lowercased, '' if none on disk
  size_bytes       INTEGER,
  mtime           TEXT,
  depth           INTEGER NOT NULL,     -- number of path segments in rel_path
  day_guess       TEXT,                 -- best-effort regex match e.g. 'Day2' — NULL if not found, do not trust blindly
  media_kind      TEXT NOT NULL,        -- video|pdf|pptx|image|doc|sheet|audio|gdrive_link|system|other
  is_pdf_encrypted INTEGER,             -- NULL unless media_kind='pdf' and successfully opened; 0/1 otherwise
  relevance       TEXT NOT NULL DEFAULT 'auto',  -- auto|flagged|excluded
  flag_reason     TEXT,                 -- why relevance != 'auto', or a note worth human review
  status          TEXT NOT NULL DEFAULT 'pending', -- pending|processing|done|failed|skip
  error           TEXT,                 -- populated if the file couldn't be stat'd/opened
  crawled_at      TEXT NOT NULL,
  processed_at    TEXT,
  UNIQUE(root_course, rel_path)
);

CREATE INDEX IF NOT EXISTS idx_source_files_root_course ON source_files(root_course);
CREATE INDEX IF NOT EXISTS idx_source_files_media_kind  ON source_files(media_kind);
CREATE INDEX IF NOT EXISTS idx_source_files_relevance   ON source_files(relevance);
CREATE INDEX IF NOT EXISTS idx_source_files_status      ON source_files(status);

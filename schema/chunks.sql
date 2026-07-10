-- Local pilot chunk store, in the same SQLite file as the manifest (data/manifest.db).
-- Validates chunking/content quality before anything is pushed to Cloudflare D1/Vectorize.

CREATE TABLE IF NOT EXISTS chunks (
  id              TEXT PRIMARY KEY,     -- uuid4
  source_file_id  INTEGER NOT NULL REFERENCES source_files(id),
  seq             INTEGER NOT NULL,     -- order within the source file, starting at 0
  locator         TEXT,                 -- 'ts=00:41:23' (video) | 'page=12' (pdf) | 'slide=5' (pptx)
  content         TEXT NOT NULL,
  content_kind    TEXT NOT NULL,        -- speech|document|slide
  lang            TEXT,
  embedding       BLOB,                 -- float32 vector bytes (BGE-M3, 1024-dim), NULL until embedded
  embed_model     TEXT,                 -- e.g. 'BAAI/bge-m3' — lets us detect stale embeddings after a model change
  embedded_at     TEXT,
  created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chunks_source_file ON chunks(source_file_id);

#!/usr/bin/env python3
"""Embed chunks with BGE-M3 (dense vectors), stored locally for validation before any Cloudflare Vectorize push.

Uses FlagEmbedding (BAAI's own library), not sentence-transformers — the latter
segfaults during .encode() on this machine (reproduces even single-threaded, so
it's a real environment/library incompatibility, not a code bug). FlagEmbedding
loads and encodes BGE-M3 cleanly here (verified: 1024-dim output, no crash).
"""
import argparse
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

from common import DEFAULT_DB, get_conn

MODEL_NAME = "BAAI/bge-m3"
BATCH_SIZE = 16


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root-course", required=True)
    parser.add_argument("--program", required=True)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--model", default=MODEL_NAME)
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE)
    parser.add_argument("--limit", type=int, default=None, help="Cap number of chunks embedded (smoke test).")
    args = parser.parse_args()

    conn = get_conn(args.db)
    query = """SELECT c.id, c.content FROM chunks c
               JOIN source_files sf ON sf.id = c.source_file_id
               WHERE sf.root_course=? AND sf.program=?
                 AND (c.embedding IS NULL OR c.embed_model != ?)
               ORDER BY sf.rel_path, c.seq"""
    params = [args.root_course, args.program, args.model]
    if args.limit:
        query += " LIMIT ?"
        params.append(args.limit)
    rows = conn.execute(query, params).fetchall()

    if not rows:
        print("Nothing to embed — all matching chunks already have current embeddings.", file=sys.stderr)
        return

    print(f"Loading {args.model} ...")
    from FlagEmbedding import BGEM3FlagModel
    model = BGEM3FlagModel(args.model, use_fp16=False)

    ids = [r[0] for r in rows]
    texts = [r[1] for r in rows]
    now = datetime.now(timezone.utc).isoformat()
    dim = None

    for i in range(0, len(texts), args.batch_size):
        batch_ids = ids[i:i + args.batch_size]
        batch_texts = texts[i:i + args.batch_size]
        out = model.encode(batch_texts, return_dense=True, return_sparse=False, return_colbert_vecs=False)
        vecs = out["dense_vecs"]
        dim = vecs.shape[1]
        for cid, vec in zip(batch_ids, vecs):
            conn.execute(
                "UPDATE chunks SET embedding=?, embed_model=?, embedded_at=? WHERE id=?",
                (np.asarray(vec, dtype=np.float32).tobytes(), args.model, now, cid),
            )
        conn.commit()
        print(f"  embedded {min(i + args.batch_size, len(texts))}/{len(texts)}")

    print(f"Done. Embedded {len(texts)} chunks with {args.model} (dim={dim}).")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Local semantic search prototype over embedded chunks — proves the core retrieval
concept works (does a question actually find the right course content?) entirely
locally, before any Cloudflare Vectorize/D1 resources exist. Uses the same
FlagEmbedding model as pipeline/embedder.py so query vectors are comparable.

This is NOT the production retrieval path (that lives in worker/src/index.ts once
D1/Vectorize are provisioned) — it's a local stand-in to validate quality now.
"""
import argparse
from pathlib import Path

import numpy as np

from common import DEFAULT_DB, get_conn

_model = None


def get_model():
    global _model
    if _model is None:
        from FlagEmbedding import BGEM3FlagModel
        print("Loading BAAI/bge-m3 ...")
        _model = BGEM3FlagModel("BAAI/bge-m3", use_fp16=False)
    return _model


def embed_query(text: str) -> np.ndarray:
    out = get_model().encode([text], return_dense=True, return_sparse=False, return_colbert_vecs=False)
    return out["dense_vecs"][0]


def search(conn, query_vec: np.ndarray, top_k: int = 5):
    rows = conn.execute(
        """SELECT c.id, c.content, c.locator, c.content_kind, c.embedding,
                  sf.root_course, sf.program, sf.rel_path
           FROM chunks c JOIN source_files sf ON sf.id = c.source_file_id
           WHERE c.embedding IS NOT NULL"""
    ).fetchall()
    if not rows:
        return []

    scored = []
    for cid, content, locator, kind, emb_blob, course, program, rel_path in rows:
        vec = np.frombuffer(emb_blob, dtype=np.float32)
        score = float(np.dot(query_vec, vec))  # both already L2-normalized by BGE-M3
        scored.append((score, content, locator, kind, course, program, rel_path))

    scored.sort(key=lambda x: x[0], reverse=True)
    return scored[:top_k]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query", help="A question to test retrieval with, e.g. '沙发要靠墙吗'")
    parser.add_argument("--top-k", type=int, default=5)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    args = parser.parse_args()

    conn = get_conn(args.db)
    query_vec = embed_query(args.query)
    results = search(conn, query_vec, args.top_k)

    print(f"\nQuery: {args.query}\n")
    if not results:
        print("No embedded chunks found — run embedder.py first.")
    for i, (score, content, locator, kind, course, program, rel_path) in enumerate(results, 1):
        print(f"[{i}] score={score:.3f}  {course}/{program}  {kind}  {locator}")
        print(f"    {content[:120]}")
        print()

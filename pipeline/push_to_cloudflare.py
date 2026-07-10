#!/usr/bin/env python3
"""Export embedded chunks to Cloudflare-ready files (D1 SQL + Vectorize NDJSON), and optionally push them.

Requires the D1 database and Vectorize index to already exist — these have NOT been created yet
for this project (see PROJECT_BRIEF.md Phase 2 step 9):
  wrangler d1 create <db-name>
  wrangler vectorize create <index-name> --dimensions=1024 --metric=cosine

By default this only writes local export files under data/cloud_export/ (gitignored) — it never
touches Cloudflare unless --push is passed explicitly, since that creates/modifies state in the
owner's actual account.
"""
import argparse
import json
import struct
import subprocess
import sys
from pathlib import Path

from common import DEFAULT_DB, PROJECT_ROOT, get_conn

DEFAULT_OUT_DIR = PROJECT_ROOT / "data" / "cloud_export"


def sql_str(value) -> str:
    return "NULL" if value is None else "'" + str(value).replace("'", "''") + "'"


def export_scope(conn, root_course, program, out_dir: Path):
    rows = conn.execute(
        """SELECT c.id, c.source_file_id, c.seq, c.locator, c.content, c.content_kind, c.lang,
                  c.embedding, sf.root_course, sf.program, sf.rel_path
           FROM chunks c JOIN source_files sf ON sf.id = c.source_file_id
           WHERE sf.root_course=? AND sf.program=? AND c.embedding IS NOT NULL
           ORDER BY sf.rel_path, c.seq""",
        (root_course, program),
    ).fetchall()

    out_dir.mkdir(parents=True, exist_ok=True)
    sql_path = out_dir / "d1_insert.sql"
    ndjson_path = out_dir / "vectorize_upsert.ndjson"

    with sql_path.open("w", encoding="utf-8") as sqlf, ndjson_path.open("w", encoding="utf-8") as jf:
        for (cid, source_file_id, seq, locator, content, content_kind, lang, emb_blob,
             r_course, r_program, rel_path) in rows:
            sqlf.write(
                "INSERT INTO chunks (id, source_file_id, source_rel_path, course, program, "
                "locator, content, content_kind, lang, created_at) VALUES "
                f"({sql_str(cid)}, {source_file_id}, {sql_str(rel_path)}, {sql_str(r_course)}, "
                f"{sql_str(r_program)}, {sql_str(locator)}, {sql_str(content)}, "
                f"{sql_str(content_kind)}, {sql_str(lang)}, CURRENT_TIMESTAMP);\n"
            )
            vec = struct.unpack(f"{len(emb_blob) // 4}f", emb_blob)
            jf.write(json.dumps({
                "id": cid,
                "values": list(vec),
                "metadata": {"course": r_course, "program": r_program, "rel_path": rel_path,
                             "locator": locator, "content_kind": content_kind},
            }, ensure_ascii=False) + "\n")

    return len(rows), sql_path, ndjson_path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root-course", required=True)
    parser.add_argument("--program", required=True)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--push", action="store_true",
                         help="Actually run wrangler to push the exported files. Requires the D1 DB "
                              "and Vectorize index to already exist and wrangler to be logged in.")
    parser.add_argument("--d1-db", help="Wrangler D1 database name (required with --push).")
    parser.add_argument("--vectorize-index", help="Wrangler Vectorize index name (required with --push).")
    args = parser.parse_args()

    conn = get_conn(args.db)
    n, sql_path, ndjson_path = export_scope(conn, args.root_course, args.program, args.out_dir)
    if n == 0:
        print("No embedded chunks found for that scope — run embedder.py first.", file=sys.stderr)
        return
    print(f"Exported {n} chunks:")
    print(f"  D1 insert script  -> {sql_path}")
    print(f"  Vectorize NDJSON  -> {ndjson_path}")

    if not args.push:
        print("\n--push not passed — nothing sent to Cloudflare. Review the files above, then either "
              "pass --push --d1-db <name> --vectorize-index <name>, or run manually:")
        print(f"  wrangler d1 execute {args.d1_db or '<db>'} --remote --file={sql_path}")
        print(f"  wrangler vectorize insert {args.vectorize_index or '<index>'} --file={ndjson_path}")
        return

    if not args.d1_db or not args.vectorize_index:
        print("--push requires both --d1-db and --vectorize-index", file=sys.stderr)
        sys.exit(1)

    subprocess.run(["wrangler", "d1", "execute", args.d1_db, "--remote", f"--file={sql_path}"], check=True)
    subprocess.run(["wrangler", "vectorize", "insert", args.vectorize_index, f"--file={ndjson_path}"], check=True)
    print("Pushed to Cloudflare.")


if __name__ == "__main__":
    main()

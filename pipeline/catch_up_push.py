#!/usr/bin/env python3
"""One-off catch-up run (2026-07-19): embeds and pushes every chunk that has accumulated
locally since the last real push to production (2026-07-11, 673 chunks — discovered stale
while investigating whether 八字 processing was really complete). Loops every (root_course,
program) scope that still has unembedded chunks: embeds locally (embedder.py), then exports
and pushes both the D1 rows and the Vectorize vectors via push_to_cloudflare.py's --file= path.

Debugging history worth knowing before touching this again — three real bugs, found in
sequence by direct testing against production rather than guessing:
  1. subprocess.run(["npx", ...]) without shell=True can't resolve "npx" on Windows (only
     npx.cmd exists; no shell PATHEXT resolution via a direct CreateProcess call) — fixed by
     using "npx.cmd" explicitly everywhere below.
  2. A first push attempt (255 statements via `wrangler d1 execute --file=`) reported success
     but only ~3 rows actually landed. This looked like a wrangler file-parser bug and burned a
     lot of time on a workaround (building INSERT statements in-process and batching them into
     many small `--command` calls instead of --file=) — but that in turn hit its OWN failure
     mode: cmd.exe (which npx.cmd requires as an interpreter) reinterprets shell-special
     characters (&%<>^|") inside command-line ARGUMENTS, corrupting or truncating any batch
     whose content happened to contain one — and real text legitimately contains these ("Q&A",
     "AT&T", angle brackets in a quoted phrase, etc.), so no batch size was ever fully safe.
  3. Root-caused properly: a handful of PDFs extract as raw C0 control-byte garbage (a
     font-encoding failure on some scanned/embedded-font PDF, not our own extraction code's
     fault). That garbage is what broke the ORIGINAL --file= push, not file size or statement
     count — confirmed by re-testing --file= at every size up to 978 statements in one call
     with the garbage filtered out (see push_to_cloudflare.is_corrupted_extraction), and it
     landed every row correctly every time. So: filter the garbage, use plain --file=, done.
     The --command/batching code was a real detour, not the actual fix — removed.

Safe to re-run: embedder.py skips chunks that already have an embedding, D1 inserts use
INSERT OR IGNORE and Vectorize uses upsert, so a partial/interrupted run just means the next
run picks up the remaining unembedded chunks with no duplicate-key risk either side.
"""
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from common import DEFAULT_DB, PROJECT_ROOT, get_conn
from push_to_cloudflare import export_scope

PYTHON = str(PROJECT_ROOT / ".venv" / "Scripts" / "python.exe")
LOG_PATH = PROJECT_ROOT / "data" / "catch_up_push.log"
EXPORT_DIR = PROJECT_ROOT / "data" / "cloud_export"
D1_DB = "fengshui-advisor-db"
VECTORIZE_INDEX = "fengshui-advisor-chunks"
WORKER_DIR = PROJECT_ROOT / "worker"


def log(msg: str):
    line = f"[{datetime.now(timezone.utc).isoformat()}] {msg}"
    print(line, flush=True)
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def run(cmd, cwd=None) -> bool:
    try:
        result = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    except (OSError, ValueError) as e:
        # 2026-07-19: has fired for real before (npx not resolvable, and a chunk with a stray
        # embedded null byte) — see the module docstring. Log and move on rather than letting one
        # bad command kill every remaining scope.
        log(f"  FAILED ({' '.join(cmd[:2])}...): {e}")
        return False
    if result.returncode != 0:
        log(f"  FAILED ({' '.join(cmd[:2])}...): exit {result.returncode}")
        tail = "\n".join((result.stderr or result.stdout).strip().splitlines()[-15:])
        log(f"    tail:\n{tail}")
        return False
    return True


def d1_count(root_course: str, program: str) -> int | None:
    result = subprocess.run(
        ["npx.cmd", "wrangler", "d1", "execute", D1_DB, "--remote", "--command",
         f"SELECT COUNT(*) as cnt FROM chunks WHERE course='{root_course}' AND program='{program}'"],
        cwd=str(WORKER_DIR), capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if result.returncode != 0:
        return None
    import json as _json
    try:
        data = _json.loads(result.stdout[result.stdout.index("["):])
        return data[0]["results"][0]["cnt"]
    except Exception:
        return None


def main():
    conn = get_conn(DEFAULT_DB)
    scopes = conn.execute(
        """SELECT sf.root_course, sf.program, COUNT(*) as n
           FROM chunks ch JOIN source_files sf ON sf.id = ch.source_file_id
           WHERE ch.embedding IS NULL
           GROUP BY sf.root_course, sf.program
           ORDER BY sf.root_course, sf.program"""
    ).fetchall()

    log(f"Starting catch-up push over {len(scopes)} scopes.")
    for i, (root_course, program, n) in enumerate(scopes, 1):
        log(f"[{i}/{len(scopes)}] {root_course} / {program} ({n} chunks pending)")

        if not run([PYTHON, str(PROJECT_ROOT / "pipeline" / "embedder.py"),
                     "--root-course", root_course, "--program", program]):
            continue

        exported_n, sql_path, ndjson_path = export_scope(conn, root_course, program, EXPORT_DIR)
        if exported_n == 0:
            log("  SKIP push (0 embedded chunks for this scope — all filtered as corrupted, or embedding failed)")
            continue

        if not run(["npx.cmd", "wrangler", "d1", "execute", D1_DB, "--remote", f"--file={sql_path}"],
                    cwd=str(WORKER_DIR)):
            continue
        if not run(["npx.cmd", "wrangler", "vectorize", "upsert", VECTORIZE_INDEX, f"--file={ndjson_path}"],
                    cwd=str(WORKER_DIR)):
            continue

        actual = d1_count(root_course, program)
        if actual is not None and actual < exported_n:
            log(f"  WARNING: pushed {exported_n} rows but production only shows {actual} for this scope — check manually.")
        else:
            log(f"  Pushed {root_course} / {program} ({exported_n} chunks, verified {actual} in production).")

    log("Catch-up push complete.")
    n = conn.execute("SELECT COUNT(*) FROM chunks WHERE embedding IS NOT NULL").fetchone()[0]
    log(f"Total locally-embedded chunks now: {n}")


if __name__ == "__main__":
    main()

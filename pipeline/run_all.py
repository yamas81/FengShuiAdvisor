#!/usr/bin/env python3
"""Run the full pipeline (audio -> transcribe -> pdf/ocr -> pptx -> chunk) over every
program in the manifest. Safe to re-run any time — every stage skips files it has
already produced output for, so a crash or interruption just means re-running this
picks up where it left off (no lost work, no duplicate processing).

Each program is processed with its own subprocess calls; if one step fails for a
program, it's logged and the script moves on to the next program rather than
stopping the whole run.
"""
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from common import DEFAULT_DB, PROJECT_ROOT, get_conn, write_live_status

PYTHON = str(PROJECT_ROOT / ".venv" / "Scripts" / "python.exe")
LOG_PATH = PROJECT_ROOT / "data" / "run_all.log"


def log(msg: str):
    line = f"[{datetime.now(timezone.utc).isoformat()}] {msg}"
    print(line)
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(line + "\n")


def run_step(script: str, root_course: str, program: str, **extra_args) -> bool:
    cmd = [PYTHON, str(PROJECT_ROOT / "pipeline" / script),
           "--root-course", root_course, "--program", program]
    for k, v in extra_args.items():
        cmd += [f"--{k.replace('_', '-')}", str(v)]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if result.returncode != 0:
        log(f"  FAILED {script} for [{root_course}] {program} (exit {result.returncode})")
        tail = "\n".join(result.stderr.strip().splitlines()[-15:])
        log(f"    stderr tail:\n{tail}")
        return False
    return True


# Topic priority (2026-07-12, owner request): 八字/风水/奇门遁甲 are the courses the owner
# needs the chat/calculator features grounded in right now, so they go first regardless of
# alphabetical order. Everything not listed here (九运, Life Momentum, ...) keeps its default
# alphabetical order and sorts after all prioritized topics.
TOPIC_PRIORITY = {"八字": 0, "风水": 1, "奇门遁甲": 2}


def main():
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", nargs="+", metavar="LABEL",
                        help="Process only these root_course labels (default: all).")
    args = parser.parse_args()
    conn = get_conn(DEFAULT_DB)
    programs = conn.execute(
        """SELECT DISTINCT root_course, program FROM source_files
           WHERE program IS NOT NULL AND media_kind IN ('video','pdf','pptx')
           ORDER BY root_course, program"""
    ).fetchall()
    if args.only:
        programs = [p for p in programs if p[0] in args.only]
    programs.sort(key=lambda p: (TOPIC_PRIORITY.get(p[0], len(TOPIC_PRIORITY)), p[0], p[1]))

    log(f"Starting full run over {len(programs)} programs.")
    for i, (root_course, program) in enumerate(programs, 1):
        log(f"[{i}/{len(programs)}] {root_course} / {program}")
        write_live_status(current_program={"root_course": root_course, "program": program, "index": i, "total": len(programs)})

        run_step("extract_audio.py", root_course, program)
        run_step("transcribe.py", root_course, program, model="medium", device="cpu", compute_type="int8")
        run_step("extract_pdf.py", root_course, program)
        run_step("parse_pptx.py", root_course, program)
        run_step("chunker.py", root_course, program)

    log("Full run complete.")
    n = conn.execute("SELECT COUNT(*) FROM chunks").fetchone()[0]
    log(f"Total chunks in DB now: {n}")


if __name__ == "__main__":
    main()

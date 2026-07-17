#!/usr/bin/env python3
"""Quick progress check for the full pipeline run. Run any time:
    .venv/Scripts/python.exe pipeline/status.py

Shows two layers of progress per media kind:
  - "chunked" — fully done (has rows in the `chunks` table). This is what earlier
    versions of this script showed as the only number.
  - "extracted" — the earlier pipeline stage has produced raw output (transcript
    JSON for video, extracted-text JSON for pdf/pptx) but chunker.py hasn't run
    yet for that file's program. This can lag chunked by a lot for large
    multi-video programs, since run_all.py only calls chunker.py once per
    program, after every video in that program has been transcribed — so a
    26-video program shows 0 chunked (and 0% in the old single-number view)
    right up until the last video finishes, even though videos 1-25 were
    individually transcribed hours or days earlier.
"""
from pathlib import Path

from common import DEFAULT_DB, PROJECT_ROOT, get_conn

LOG_PATH = PROJECT_ROOT / "data" / "run_all.log"
TRANSCRIPTS_DIR = PROJECT_ROOT / "data" / "transcripts"
EXTRACTED_DIR = PROJECT_ROOT / "data" / "extracted"


def extracted_output_path(media_kind: str, root_course: str, rel_path: str) -> Path:
    base = TRANSCRIPTS_DIR if media_kind == "video" else EXTRACTED_DIR
    return (base / root_course / rel_path).with_suffix(".json")


def main():
    conn = get_conn(DEFAULT_DB)

    print("=== Videos ===")
    overall_total = overall_chunked = overall_extracted = 0
    for kind in ("video", "pdf", "pptx"):
        rows = conn.execute(
            "SELECT id, root_course, rel_path FROM source_files WHERE media_kind=?", (kind,)
        ).fetchall()
        total = len(rows)
        chunked_ids = {
            row[0]
            for row in conn.execute(
                """SELECT DISTINCT sf.id FROM source_files sf
                   JOIN chunks c ON c.source_file_id = sf.id WHERE sf.media_kind=?""",
                (kind,),
            )
        }
        extracted = sum(
            1 for (sid, root_course, rel_path) in rows if extracted_output_path(kind, root_course, rel_path).exists()
        )
        chunked = len(chunked_ids)
        overall_total += total
        overall_chunked += chunked
        overall_extracted += extracted
        print(
            f"  {kind:6s}: {chunked} / {total} chunked ({chunked / total:.1%})"
            f"  |  {extracted} / {total} extracted ({extracted / total:.1%}, raw output on disk, may not be chunked yet)"
        )
    print(
        f"  {'overall':6s}: {overall_chunked} / {overall_total} chunked ({overall_chunked / overall_total:.1%})"
        f"  |  {overall_extracted} / {overall_total} extracted ({overall_extracted / overall_total:.1%})"
    )

    print("\n=== By topic (video) ===")
    video_rows = conn.execute(
        "SELECT id, root_course, rel_path FROM source_files WHERE media_kind='video'"
    ).fetchall()
    chunked_video_ids = {
        row[0]
        for row in conn.execute(
            """SELECT DISTINCT sf.id FROM source_files sf
               JOIN chunks c ON c.source_file_id = sf.id WHERE sf.media_kind='video'"""
        )
    }
    by_topic = {}
    for sid, root_course, rel_path in video_rows:
        d = by_topic.setdefault(root_course, {"total": 0, "chunked": 0, "extracted": 0})
        d["total"] += 1
        if sid in chunked_video_ids:
            d["chunked"] += 1
        if extracted_output_path("video", root_course, rel_path).exists():
            d["extracted"] += 1
    for root_course in sorted(by_topic):
        d = by_topic[root_course]
        print(f"  {root_course:15s}: {d['chunked']} / {d['total']} chunked  |  {d['extracted']} / {d['total']} transcribed")

    print(f"\nTotal chunks in database: {conn.execute('SELECT COUNT(*) FROM chunks').fetchone()[0]}")

    print("\n=== In-progress program (if any) ===")
    if LOG_PATH.exists():
        lines = LOG_PATH.read_text(encoding="utf-8").splitlines()
        current = None
        for line in lines:
            if "] [" in line and "/" in line and "FAILED" not in line:
                current = line
        if current:
            # crude parse: "[timestamp] [i/N] root_course / program"
            try:
                rest = current.split("] ", 2)[-1]
                root_course, program = [s.strip() for s in rest.split("/", 1)]
                rows = conn.execute(
                    "SELECT id, rel_path FROM source_files WHERE root_course=? AND program=? AND media_kind='video'",
                    (root_course, program),
                ).fetchall()
                if rows:
                    done = sum(1 for _id, rel_path in rows if extracted_output_path("video", root_course, rel_path).exists())
                    print(f"  {root_course} / {program}: {done} / {len(rows)} videos transcribed so far")
                else:
                    print(f"  (currently on {root_course} / {program}, no video files in this program)")
            except Exception:
                print(f"  (couldn't parse current program from log line: {current})")
    else:
        print("  (no run_all.log yet)")

    if LOG_PATH.exists():
        lines = LOG_PATH.read_text(encoding="utf-8").splitlines()
        print(f"\n=== Last 10 lines of run_all.log ===")
        for line in lines[-10:]:
            print(" ", line)
    else:
        print("\n(no run_all.log yet)")


if __name__ == "__main__":
    main()

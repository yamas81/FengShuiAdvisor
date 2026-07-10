#!/usr/bin/env python3
"""Quick progress check for the full pipeline run. Run any time:
    .venv/Scripts/python.exe pipeline/status.py
"""
from common import DEFAULT_DB, PROJECT_ROOT, get_conn

LOG_PATH = PROJECT_ROOT / "data" / "run_all.log"


def main():
    conn = get_conn(DEFAULT_DB)

    print("=== Videos ===")
    for kind in ("video", "pdf", "pptx"):
        total = conn.execute("SELECT COUNT(*) FROM source_files WHERE media_kind=?", (kind,)).fetchone()[0]
        done = conn.execute(
            """SELECT COUNT(DISTINCT sf.id) FROM source_files sf
               JOIN chunks c ON c.source_file_id = sf.id WHERE sf.media_kind=?""",
            (kind,),
        ).fetchone()[0]
        print(f"  {kind:6s}: {done} / {total} done ({total - done} left)")

    print("\n=== By topic (video) ===")
    for row in conn.execute(
        """SELECT root_course,
                  COUNT(*) as total,
                  SUM(CASE WHEN EXISTS(SELECT 1 FROM chunks c WHERE c.source_file_id = sf.id) THEN 1 ELSE 0 END) as done
           FROM source_files sf
           WHERE media_kind='video'
           GROUP BY root_course ORDER BY root_course"""
    ):
        print(f"  {row[0]:15s}: {row[2] or 0} / {row[1]} done")

    print(f"\nTotal chunks in database: {conn.execute('SELECT COUNT(*) FROM chunks').fetchone()[0]}")

    if LOG_PATH.exists():
        lines = LOG_PATH.read_text(encoding="utf-8").splitlines()
        print(f"\n=== Last 10 lines of run_all.log ===")
        for line in lines[-10:]:
            print(" ", line)
    else:
        print("\n(no run_all.log yet)")


if __name__ == "__main__":
    main()

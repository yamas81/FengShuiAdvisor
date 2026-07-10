#!/usr/bin/env python3
"""Extract audio tracks from source videos (read-only) into data/audio_tmp/ via ffmpeg."""
import argparse
import shutil
import subprocess
import sys
from pathlib import Path

from common import DEFAULT_DB, DEFAULT_SOURCE_ROOT, PROJECT_ROOT, full_path, get_conn

DEFAULT_OUT_DIR = PROJECT_ROOT / "data" / "audio_tmp"


def find_ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    fallback = Path.home() / "AppData/Local/Microsoft/WinGet/Links/ffmpeg.exe"
    if fallback.exists():
        return str(fallback)
    raise FileNotFoundError("ffmpeg not found on PATH or in the WinGet Links folder")


def extract_audio(ffmpeg: str, video_path: Path, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [ffmpeg, "-y", "-i", str(video_path), "-vn", "-acodec", "libmp3lame", "-q:a", "4", str(out_path)],
        check=True, capture_output=True, text=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root-course", required=True)
    parser.add_argument("--program", required=True)
    parser.add_argument("--only-file", help="Restrict to a single rel_path (for quick smoke tests).")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCE_ROOT)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    args = parser.parse_args()

    ffmpeg = find_ffmpeg()
    conn = get_conn(args.db)
    if args.only_file:
        rows = conn.execute(
            "SELECT id, rel_path, size_bytes FROM source_files WHERE root_course=? AND program=? AND media_kind='video' AND rel_path=?",
            (args.root_course, args.program, args.only_file),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT id, rel_path, size_bytes FROM source_files WHERE root_course=? AND program=? AND media_kind='video' ORDER BY rel_path",
            (args.root_course, args.program),
        ).fetchall()
    if not rows:
        print("No video rows matched — check --root-course/--program against the manifest.", file=sys.stderr)
        return

    for source_file_id, rel_path, size_bytes in rows:
        src = full_path(args.root_course, rel_path, args.source_root)
        out = (args.out_dir / args.root_course / rel_path).with_suffix(".mp3")
        if out.exists():
            print(f"SKIP (exists): {out}")
            continue
        print(f"Extracting audio: {rel_path}  ({size_bytes/1048576:.0f} MB video)")
        try:
            extract_audio(ffmpeg, src, out)
        except subprocess.CalledProcessError as e:
            print(f"  FAILED: {e.stderr[-500:]}", file=sys.stderr)
            continue
        print(f"  -> {out}  ({out.stat().st_size/1048576:.1f} MB audio)")


if __name__ == "__main__":
    main()

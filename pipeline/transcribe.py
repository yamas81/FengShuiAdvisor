#!/usr/bin/env python3
"""Transcribe extracted audio with faster-whisper; writes JSON+TXT to data/transcripts/."""
import argparse
import json
import sys
from pathlib import Path

from common import DEFAULT_DB, PROJECT_ROOT, get_conn, write_live_status

DEFAULT_AUDIO_DIR = PROJECT_ROOT / "data" / "audio_tmp"
DEFAULT_OUT_DIR = PROJECT_ROOT / "data" / "transcripts"


def fmt_ts(seconds: float) -> str:
    h, rem = divmod(int(seconds), 3600)
    m, s = divmod(rem, 60)
    return f"{h:02d}:{m:02d}:{s:02d}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root-course", required=True)
    parser.add_argument("--program", required=True)
    parser.add_argument("--only-file", help="Restrict to a single rel_path (for quick smoke tests).")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--audio-dir", type=Path, default=DEFAULT_AUDIO_DIR)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--model", default="medium", help="faster-whisper model size (tiny/base/small/medium/large-v3)")
    parser.add_argument("--device", default="cuda", choices=["cuda", "cpu"])
    parser.add_argument("--compute-type", default="float16")
    parser.add_argument("--language", default="zh")
    args = parser.parse_args()

    from faster_whisper import WhisperModel
    print(f"Loading faster-whisper model={args.model} device={args.device} compute_type={args.compute_type} ...")
    try:
        model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
    except Exception as e:
        print(f"  GPU load failed ({e}); falling back to CPU int8", file=sys.stderr)
        model = WhisperModel(args.model, device="cpu", compute_type="int8")

    conn = get_conn(args.db)
    if args.only_file:
        rows = conn.execute(
            "SELECT id, rel_path FROM source_files WHERE root_course=? AND program=? AND media_kind='video' AND rel_path=?",
            (args.root_course, args.program, args.only_file),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT id, rel_path FROM source_files WHERE root_course=? AND program=? AND media_kind='video' ORDER BY rel_path",
            (args.root_course, args.program),
        ).fetchall()

    for source_file_id, rel_path in rows:
        audio_path = (args.audio_dir / args.root_course / rel_path).with_suffix(".mp3")
        if not audio_path.exists():
            print(f"SKIP (no audio yet — run extract_audio.py first): {rel_path}", file=sys.stderr)
            continue
        out_json = (args.out_dir / args.root_course / rel_path).with_suffix(".json")
        if out_json.exists():
            print(f"SKIP (already transcribed): {rel_path}")
            continue

        print(f"Transcribing: {rel_path}")
        write_live_status(current_step="transcribe",
                           current_file={"root_course": args.root_course, "program": args.program, "rel_path": rel_path})
        segments, info = model.transcribe(str(audio_path), language=args.language, vad_filter=True)
        seg_list = []
        full_text_parts = []
        for n, seg in enumerate(segments):
            seg_list.append({"start": seg.start, "end": seg.end, "text": seg.text.strip()})
            full_text_parts.append(seg.text.strip())
            if n % 20 == 0:
                print(f"  [{fmt_ts(seg.start)}] {seg.text.strip()}")

        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps({
            "source_file_id": source_file_id,
            "rel_path": rel_path,
            "language": info.language,
            "language_probability": info.language_probability,
            "duration": info.duration,
            "segments": seg_list,
        }, ensure_ascii=False, indent=2), encoding="utf-8")

        out_txt = out_json.with_suffix(".txt")
        out_txt.write_text("\n".join(full_text_parts), encoding="utf-8")
        print(f"  -> {out_json}  ({len(seg_list)} segments, {info.duration:.0f}s @ lang={info.language} p={info.language_probability:.2f})")
        write_live_status(current_file=None, last_completed={
            "root_course": args.root_course, "program": args.program, "rel_path": rel_path,
            "step": "transcribe", "detail": f"{len(seg_list)} segments, {info.duration:.0f}s",
        })


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Extract text + speaker notes from PPTX slides into data/extracted/."""
import argparse
import json
import sys
from pathlib import Path

from common import DEFAULT_DB, DEFAULT_SOURCE_ROOT, PROJECT_ROOT, full_path, get_conn, write_live_status

DEFAULT_OUT_DIR = PROJECT_ROOT / "data" / "extracted"


def extract_pptx(path: Path):
    from pptx import Presentation
    prs = Presentation(str(path))
    slides_out = []
    for i, slide in enumerate(prs.slides):
        texts = []
        for shape in slide.shapes:
            if shape.has_text_frame:
                t = shape.text_frame.text.strip()
                if t:
                    texts.append(t)
        notes = ""
        if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
            notes = slide.notes_slide.notes_text_frame.text.strip()
        slides_out.append({"slide": i + 1, "text": "\n".join(texts), "notes": notes})
    return slides_out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root-course", required=True)
    parser.add_argument("--program", required=True)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCE_ROOT)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    args = parser.parse_args()

    conn = get_conn(args.db)
    rows = conn.execute(
        "SELECT id, rel_path FROM source_files WHERE root_course=? AND program=? AND media_kind='pptx' ORDER BY rel_path",
        (args.root_course, args.program),
    ).fetchall()
    if not rows:
        print("No pptx rows matched.", file=sys.stderr)
        return

    for source_file_id, rel_path in rows:
        src = full_path(args.root_course, rel_path, args.source_root)
        # Append rather than replace the suffix (.pptx.json, not .json) — a bare .with_suffix(".json")
        # collides with extract_pdf.py's output whenever a same-named .pdf and .pptx both exist in the
        # same folder (found 2026-07-19: 樣本E.pdf/.pptx and 樣本F.pdf/.pptx both did, under 八字/Archive
        # — extract_pdf.py ran first and won the shared path, so this script's own "already extracted"
        # skip-check silently treated the PPTX as done despite never actually extracting it).
        out_json = Path(str(args.out_dir / args.root_course / rel_path) + ".json")
        if out_json.exists():
            print(f"SKIP (already extracted): {rel_path}")
            continue
        print(f"Extracting PPTX: {rel_path}")
        write_live_status(current_step="parse_pptx",
                           current_file={"root_course": args.root_course, "program": args.program, "rel_path": rel_path})
        try:
            slides = extract_pptx(src)
        except Exception as e:
            print(f"  FAILED: {e}", file=sys.stderr)
            continue
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps({
            "source_file_id": source_file_id, "rel_path": rel_path, "slides": slides,
        }, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"  -> {out_json}  ({len(slides)} slides)")
        write_live_status(current_file=None, last_completed={
            "root_course": args.root_course, "program": args.program, "rel_path": rel_path,
            "step": "parse_pptx", "detail": f"{len(slides)} slides",
        })


if __name__ == "__main__":
    main()

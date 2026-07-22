#!/usr/bin/env python3
"""Chunk transcripts/extracted text into the local `chunks` table for review before any cloud push."""
import argparse
import json
import re
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

from common import DEFAULT_DB, PROJECT_ROOT, get_conn

DEFAULT_TRANSCRIPTS_DIR = PROJECT_ROOT / "data" / "transcripts"
DEFAULT_EXTRACTED_DIR = PROJECT_ROOT / "data" / "extracted"

TARGET_CHARS = 600
SENTENCE_END = re.compile(r"([。!?\n])")


def fmt_ts(seconds: float) -> str:
    h, rem = divmod(int(seconds), 3600)
    m, s = divmod(rem, 60)
    return f"{h:02d}:{m:02d}:{s:02d}"


def chunk_segments(segments, target_chars=TARGET_CHARS):
    """Group whisper segments into ~target_chars chunks, tagged with the first segment's start time."""
    chunks = []
    buf, buf_start, buf_len = [], None, 0
    for seg in segments:
        if buf_start is None:
            buf_start = seg["start"]
        buf.append(seg["text"])
        buf_len += len(seg["text"])
        if buf_len >= target_chars:
            chunks.append((buf_start, "".join(buf)))
            buf, buf_start, buf_len = [], None, 0
    if buf:
        chunks.append((buf_start, "".join(buf)))
    return chunks


def split_sentences(text):
    """Split on 。!?\\n while keeping the original delimiter attached to its sentence,
    instead of discarding it and forcing a synthetic separator back in at merge time."""
    parts = SENTENCE_END.split(text)
    sentences, buf = [], ""
    for p in parts:
        buf += p
        if SENTENCE_END.fullmatch(p):
            if buf.strip():
                sentences.append(buf)
            buf = ""
    if buf.strip():
        sentences.append(buf)
    return sentences


def chunk_text(text, target_chars=TARGET_CHARS):
    """Fallback chunker for plain text (pdf/pptx): split on sentence boundaries, accumulate to target size."""
    chunks, buf = [], ""
    for sent in split_sentences(text):
        if len(buf) + len(sent) > target_chars and buf.strip():
            chunks.append(re.sub(r"\s+", " ", buf).strip())
            buf = sent
        else:
            buf += sent
    if buf.strip():
        chunks.append(re.sub(r"\s+", " ", buf).strip())
    return chunks


def insert_chunk(conn, source_file_id, seq, locator, content, content_kind, lang):
    conn.execute(
        """INSERT INTO chunks (id, source_file_id, seq, locator, content, content_kind, lang, created_at)
           VALUES (?,?,?,?,?,?,?,?)""",
        (str(uuid.uuid4()), source_file_id, seq, locator, content, content_kind, lang,
         datetime.now(timezone.utc).isoformat()),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root-course", required=True)
    parser.add_argument("--program", required=True)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--transcripts-dir", type=Path, default=DEFAULT_TRANSCRIPTS_DIR)
    parser.add_argument("--extracted-dir", type=Path, default=DEFAULT_EXTRACTED_DIR)
    args = parser.parse_args()

    conn = get_conn(args.db)
    rows = conn.execute(
        """SELECT id, rel_path, media_kind FROM source_files
           WHERE root_course=? AND program=? AND media_kind IN ('video','pdf','pptx')
           ORDER BY rel_path""",
        (args.root_course, args.program),
    ).fetchall()

    total_chunks = 0
    for source_file_id, rel_path, media_kind in rows:
        existing = conn.execute("SELECT COUNT(*) FROM chunks WHERE source_file_id=?", (source_file_id,)).fetchone()[0]
        if existing:
            print(f"SKIP (already chunked, {existing} chunks): {rel_path}")
            continue

        try:
            if media_kind == "video":
                src = (args.transcripts_dir / args.root_course / rel_path).with_suffix(".json")
                if not src.exists():
                    continue
                data = json.loads(src.read_text(encoding="utf-8"))
                for seq, (start, text) in enumerate(chunk_segments(data["segments"])):
                    insert_chunk(conn, source_file_id, seq, f"ts={fmt_ts(start)}", text, "speech", data.get("language"))
                    total_chunks += 1

            elif media_kind == "pdf":
                src = (args.extracted_dir / args.root_course / rel_path).with_suffix(".json")
                if not src.exists():
                    continue
                data = json.loads(src.read_text(encoding="utf-8"))
                seq = 0
                for page in data["pages"]:
                    for c in chunk_text(page["text"]):
                        insert_chunk(conn, source_file_id, seq, f"page={page['page']}", c, "document", "zh")
                        seq += 1
                        total_chunks += 1

            elif media_kind == "pptx":
                # Try the original bare-suffix path first (data/.../X.json — still how the vast
                # majority of already-extracted pptx files are named), falling back to the
                # appended-suffix path (X.pptx.json) that parse_pptx.py now writes to, specifically
                # to avoid colliding with a same-named .pdf's output at the bare path (found
                # 2026-07-19: 何建国.pdf/.pptx and 林丽冠.pdf/.pptx under 八字/Archive shared a path,
                # so the .pptx side was silently never actually extracted). Checking bare-path first
                # keeps every pre-existing extraction working without needing to re-extract anything.
                src = (args.extracted_dir / args.root_course / rel_path).with_suffix(".json")
                if not src.exists():
                    src = Path(str(args.extracted_dir / args.root_course / rel_path) + ".json")
                if not src.exists():
                    continue
                data = json.loads(src.read_text(encoding="utf-8"))
                if "slides" not in data:
                    # The bare path exists but holds a same-named .pdf's extraction (an
                    # already-collided file from before this fix) — use the disambiguated path.
                    alt = Path(str(args.extracted_dir / args.root_course / rel_path) + ".json")
                    if alt.exists():
                        data = json.loads(alt.read_text(encoding="utf-8"))
                seq = 0
                for slide in data["slides"]:
                    combined = (slide["text"] + "\n" + slide["notes"]).strip()
                    for c in chunk_text(combined):
                        insert_chunk(conn, source_file_id, seq, f"slide={slide['slide']}", c, "slide", "zh")
                        seq += 1
                        total_chunks += 1
        except Exception as e:
            # One malformed/unexpected file must not abort chunking for every other file in this
            # program — a prior version let this propagate, which silently blocked an entire
            # program's chunking, permanently, across multiple separate pipeline runs (discovered
            # 2026-07-19: 八字/Archive's chunker.py call had failed identically on 2026-07-14, -15,
            # and -18 for exactly this reason, and nothing after the bad file in rel_path order ever
            # got chunked in the meantime).
            conn.rollback()
            print(f"  FAILED (skipping this file, continuing): {rel_path}: {e}", file=sys.stderr)
            continue

        conn.commit()
        print(f"Chunked: {rel_path}")

    print(f"\nTotal new chunks this run: {total_chunks}")
    n = conn.execute("SELECT COUNT(*) FROM chunks").fetchone()[0]
    print(f"Total chunks in DB: {n}")


if __name__ == "__main__":
    main()

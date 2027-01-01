#!/usr/bin/env python3
"""Crawl the course source folders (read-only) and build/refresh the local manifest DB.

Never writes to anything under --source-root. Reads file metadata (and, for PDFs,
peeks at the header to detect password protection) and records it in data/manifest.db.
"""
import argparse
import os
import re
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None

from common import COURSE_FOLDERS, DEFAULT_SOURCE_ROOT

# folder name under source-root -> normalized root_course label (inverse of COURSE_FOLDERS)
TARGET_COURSES = {folder: label for label, folder in COURSE_FOLDERS.items()}

VIDEO_EXTS = {".mkv", ".mp4", ".avi", ".mov", ".m4v", ".webm"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".heic"}
PDF_EXTS = {".pdf"}
SLIDE_EXTS = {".pptx", ".ppt"}
DOC_EXTS = {".docx", ".doc"}
HTML_EXTS = {".html", ".htm"}
SHEET_EXTS = {".xlsx", ".xls", ".csv"}
AUDIO_EXTS = {".ogg", ".mp3", ".wav", ".m4a"}
GDRIVE_STUB_EXTS = {".gdoc", ".gsheet", ".gslides", ".gform", ".gdraw"}
SYSTEM_EXTS = {".ini", ".lnk", ".url", ".ds_store"}

# Owner's own admin paperwork mixed into course folders: recorded but never processed.
ADMIN_DOC_RE = re.compile(r"receipt|registration|certificate|invoice|top ?up", re.IGNORECASE)

DAY_RE = re.compile(r"day\s*[-_]?\s*0?(\d{1,2})", re.IGNORECASE)

MAGIC_SNIFFERS = [
    (b"\x89PNG\r\n\x1a\n", "image"),
    (b"\xff\xd8\xff", "image"),
    (b"GIF87a", "image"),
    (b"GIF89a", "image"),
    (b"%PDF-", "pdf"),
    (b"\x1a\x45\xdf\xa3", "video"),  # EBML header: mkv/webm
    (b"PK\x03\x04", "office_zip"),   # pptx/docx/xlsx are all zip containers
]


def sniff_kind(path: Path):
    """Best-effort magic-byte guess for files with no/unrecognized extension."""
    try:
        with open(path, "rb") as f:
            head = f.read(16)
    except OSError:
        return None
    for magic, kind in MAGIC_SNIFFERS:
        if head.startswith(magic):
            return kind
    if len(head) >= 8 and head[4:8] == b"ftyp":  # mp4/mov
        return "video"
    return None


def classify(ext: str, full_path: Path) -> str:
    if ext in VIDEO_EXTS:
        return "video"
    if ext in IMAGE_EXTS:
        return "image"
    if ext in PDF_EXTS:
        return "pdf"
    if ext in SLIDE_EXTS:
        return "pptx"
    if ext in DOC_EXTS:
        return "doc"
    if ext in HTML_EXTS:
        return "html"
    if ext in SHEET_EXTS:
        return "sheet"
    if ext in AUDIO_EXTS:
        return "audio"
    if ext in GDRIVE_STUB_EXTS:
        return "gdrive_link"
    if ext in SYSTEM_EXTS:
        return "system"
    sniffed = sniff_kind(full_path)
    if sniffed in ("image", "pdf", "video"):
        return sniffed
    return "other"  # includes ambiguous office_zip and anything unrecognized


def guess_day(rel_path: str):
    m = DAY_RE.search(rel_path)
    return f"Day{int(m.group(1))}" if m else None


def iter_files(course_root: Path, recursive: bool = True):
    def onerror(e):
        print(f"  WARN: cannot list {e.filename}: {e}", file=sys.stderr)

    if not recursive:
        for entry in sorted(course_root.iterdir()):
            if entry.is_file():
                yield entry
        return
    for dirpath, dirnames, filenames in os.walk(course_root, onerror=onerror):
        for fn in filenames:
            yield Path(dirpath) / fn


def crawl_course(conn, course_root: Path, root_course: str, pdf_check: bool, recursive: bool = True):
    rows_written = errors = 0
    now = datetime.now(timezone.utc).isoformat()

    for full_path in iter_files(course_root, recursive):
        rel_path = full_path.relative_to(course_root).as_posix()

        try:
            stat = full_path.stat()
            size_bytes = stat.st_size
            mtime = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat()
        except OSError as e:
            errors += 1
            conn.execute(
                """INSERT INTO source_files (root_course, rel_path, file_name, ext, depth,
                     media_kind, relevance, flag_reason, status, error, crawled_at)
                   VALUES (?, ?, ?, '', 0, 'other', 'flagged', 'stat_failed', 'failed', ?, ?)
                   ON CONFLICT(root_course, rel_path) DO UPDATE SET
                     error=excluded.error, status='failed', crawled_at=excluded.crawled_at""",
                (root_course, rel_path, full_path.name, str(e), now),
            )
            continue

        parts = rel_path.split("/")
        depth = len(parts)
        program = parts[0] if depth >= 1 else None
        ext = full_path.suffix.lower()
        media_kind = classify(ext, full_path)
        day_guess = guess_day(rel_path)

        relevance, flag_reason = "auto", None
        if media_kind == "gdrive_link":
            relevance, flag_reason = "excluded", "google_native_stub_no_local_content"
        elif media_kind == "system":
            relevance, flag_reason = "excluded", "system_file"
        elif ADMIN_DOC_RE.search(full_path.name):
            relevance, flag_reason = "excluded", "owner_admin_doc_not_course_content"
        elif media_kind == "other":
            relevance, flag_reason = "flagged", "unrecognized_type_needs_review"
        elif ext == "":
            flag_reason = "no_extension_on_disk"

        is_encrypted = None
        if media_kind == "pdf" and pdf_check and PdfReader is not None:
            try:
                is_encrypted = 1 if PdfReader(str(full_path)).is_encrypted else 0
            except Exception as e:
                relevance = "flagged"
                flag_reason = (flag_reason + "; " if flag_reason else "") + f"pdf_open_failed:{e}"
            else:
                if is_encrypted:
                    flag_reason = (flag_reason + "; " if flag_reason else "") + "pdf_password_protected"

        cur = conn.execute(
            """INSERT INTO source_files (root_course, rel_path, program, file_name, ext, size_bytes,
                 mtime, depth, day_guess, media_kind, is_pdf_encrypted, relevance, flag_reason,
                 status, crawled_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
               ON CONFLICT(root_course, rel_path) DO UPDATE SET
                 program=excluded.program, file_name=excluded.file_name, ext=excluded.ext,
                 size_bytes=excluded.size_bytes, mtime=excluded.mtime, depth=excluded.depth,
                 day_guess=excluded.day_guess, media_kind=excluded.media_kind,
                 is_pdf_encrypted=excluded.is_pdf_encrypted, relevance=excluded.relevance,
                 flag_reason=excluded.flag_reason, error=NULL, crawled_at=excluded.crawled_at""",
            (root_course, rel_path, program, full_path.name, ext, size_bytes, mtime, depth,
             day_guess, media_kind, is_encrypted, relevance, flag_reason, now),
        )
        rows_written += cur.rowcount

    return rows_written, errors


def print_summary(conn):
    print("\n=== Manifest summary ===")

    print("\nBy root_course:")
    for row in conn.execute(
        "SELECT root_course, COUNT(*), SUM(size_bytes)/1073741824.0 FROM source_files GROUP BY root_course ORDER BY root_course"
    ):
        print(f"  {row[0]:15s}  {row[1]:5d} files   {row[2] or 0:8.2f} GB")

    print("\nBy media_kind:")
    for row in conn.execute(
        "SELECT media_kind, COUNT(*), SUM(size_bytes)/1073741824.0 FROM source_files GROUP BY media_kind ORDER BY 2 DESC"
    ):
        print(f"  {row[0]:12s}  {row[1]:5d} files   {row[2] or 0:8.2f} GB")

    print("\nBy relevance:")
    for row in conn.execute("SELECT relevance, COUNT(*) FROM source_files GROUP BY relevance ORDER BY 2 DESC"):
        print(f"  {row[0]:10s}  {row[1]:5d} files")

    n_pdf = conn.execute("SELECT COUNT(*) FROM source_files WHERE media_kind='pdf'").fetchone()[0]
    n_encrypted = conn.execute("SELECT COUNT(*) FROM source_files WHERE is_pdf_encrypted = 1").fetchone()[0]
    print(f"\nPDFs: {n_pdf} total, {n_encrypted} password-protected")

    n_no_ext = conn.execute("SELECT COUNT(*) FROM source_files WHERE ext = ''").fetchone()[0]
    print(f"Files with no extension on disk: {n_no_ext}")

    n_failed = conn.execute("SELECT COUNT(*) FROM source_files WHERE status='failed'").fetchone()[0]
    if n_failed:
        print(f"\n{n_failed} files failed to stat — see rows with status='failed' for details")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCE_ROOT,
                         help="Parent folder containing the numbered course folders (READ-ONLY).")
    parser.add_argument("--db", type=Path,
                         default=Path(__file__).resolve().parent.parent / "data" / "manifest.db",
                         help="Path to the SQLite manifest DB (created if missing).")
    parser.add_argument("--schema", type=Path,
                         default=Path(__file__).resolve().parent.parent / "schema" / "manifest.sql")
    parser.add_argument("--no-pdf-check", action="store_true",
                         help="Skip opening PDFs to detect password protection (faster).")
    parser.add_argument("--only", nargs="+", metavar="LABEL",
                         help=f"Crawl only these root_course labels: {list(COURSE_FOLDERS)}")
    args = parser.parse_args()

    if PdfReader is None and not args.no_pdf_check:
        print("NOTE: pypdf not installed — PDF encryption checks will be skipped. "
              "Run: pip install -r pipeline/requirements.txt", file=sys.stderr)

    args.db.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(args.db)
    conn.executescript(args.schema.read_text(encoding="utf-8"))

    total_rows = total_errors = 0
    if args.only:
        unknown = set(args.only) - set(COURSE_FOLDERS)
        if unknown:
            parser.error(f"unknown labels {sorted(unknown)}; expected {list(COURSE_FOLDERS)}")
    for folder_name, root_course in TARGET_COURSES.items():
        if args.only and root_course not in args.only:
            continue
        course_root = args.source_root / folder_name
        if not course_root.exists():
            print(f"SKIP (not found): {course_root}", file=sys.stderr)
            continue
        print(f"Crawling {root_course}  ({course_root}) ...")
        # folder "" = the source root itself: only its loose files, not the course folders below it
        rows, errors = crawl_course(conn, course_root, root_course, pdf_check=not args.no_pdf_check,
                                    recursive=folder_name != "")
        conn.commit()
        total_rows += rows
        total_errors += errors
        print(f"  -> {rows} rows written, {errors} stat errors")

    print_summary(conn)
    print(f"\nTotal rows written this run: {total_rows}  |  stat errors: {total_errors}")
    conn.close()


if __name__ == "__main__":
    main()

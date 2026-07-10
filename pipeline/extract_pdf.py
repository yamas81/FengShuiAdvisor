#!/usr/bin/env python3
"""Extract text from PDFs — direct text layer where present, PaddleOCR fallback for scanned pages.

Skips PDFs flagged as password-protected in the manifest (see Docs/encrypted_pdfs.md —
revisit once passwords are supplied).

Note: PaddlePaddle's default CPU inference path (PIR executor + oneDNN) throws
"ConvertPirAttribute2RuntimeAttribute not support" on this machine — enable_mkldnn=False
and FLAGS_enable_pir_api=0 avoid it. Confirmed fine once GPU/rented-Linux inference is used.
"""
import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("FLAGS_enable_pir_api", "0")

from common import DEFAULT_DB, DEFAULT_SOURCE_ROOT, PROJECT_ROOT, full_path, get_conn

DEFAULT_OUT_DIR = PROJECT_ROOT / "data" / "extracted"
MIN_CHARS_PER_PAGE = 20  # below this, treat the page as scanned/needs OCR
OCR_ZOOM = 2.0

_ocr_engine = None


def get_ocr():
    global _ocr_engine
    if _ocr_engine is None:
        from paddleocr import PaddleOCR
        print("Loading PaddleOCR (Chinese) ...")
        _ocr_engine = PaddleOCR(use_textline_orientation=True, lang="ch", enable_mkldnn=False)
    return _ocr_engine


def ocr_page(page, tmp_dir: Path) -> str:
    import fitz  # PyMuPDF
    pix = page.get_pixmap(matrix=fitz.Matrix(OCR_ZOOM, OCR_ZOOM))
    tmp_path = tmp_dir / "page.png"
    pix.save(str(tmp_path))
    result = get_ocr().predict(str(tmp_path))
    lines = result[0].get("rec_texts", []) if result else []
    return "\n".join(lines)


def extract_pdf(path: Path, tmp_dir: Path):
    import fitz
    doc = fitz.open(path)
    pages_out = []
    for i, page in enumerate(doc):
        text = page.get_text().strip()
        method = "text_layer"
        if len(text) < MIN_CHARS_PER_PAGE:
            ocr_text = ocr_page(page, tmp_dir)
            if len(ocr_text) > len(text):
                text, method = ocr_text, "ocr"
        pages_out.append({"page": i + 1, "text": text, "method": method})
    doc.close()
    return pages_out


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
        """SELECT id, rel_path FROM source_files
           WHERE root_course=? AND program=? AND media_kind='pdf'
             AND (is_pdf_encrypted IS NULL OR is_pdf_encrypted=0)
           ORDER BY rel_path""",
        (args.root_course, args.program),
    ).fetchall()
    if not rows:
        print("No eligible (non-encrypted) PDF rows matched.", file=sys.stderr)
        return

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        for source_file_id, rel_path in rows:
            src = full_path(args.root_course, rel_path, args.source_root)
            out_json = (args.out_dir / args.root_course / rel_path).with_suffix(".json")
            if out_json.exists():
                print(f"SKIP (already extracted): {rel_path}")
                continue
            print(f"Extracting PDF: {rel_path}")
            try:
                pages = extract_pdf(src, tmp_dir)
            except Exception as e:
                print(f"  FAILED: {e}", file=sys.stderr)
                continue
            n_ocr = sum(1 for p in pages if p["method"] == "ocr")
            out_json.parent.mkdir(parents=True, exist_ok=True)
            out_json.write_text(json.dumps({
                "source_file_id": source_file_id, "rel_path": rel_path, "pages": pages,
            }, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"  -> {out_json}  ({len(pages)} pages, {n_ocr} via OCR)")


if __name__ == "__main__":
    main()

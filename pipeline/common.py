"""Shared constants/helpers for pipeline scripts. Source folders are READ-ONLY everywhere."""
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = PIPELINE_DIR.parent

DEFAULT_SOURCE_ROOT = Path(r"C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴")
DEFAULT_DB = PROJECT_ROOT / "data" / "manifest.db"
DEFAULT_MANIFEST_SCHEMA = PROJECT_ROOT / "schema" / "manifest.sql"
DEFAULT_CHUNKS_SCHEMA = PROJECT_ROOT / "schema" / "chunks.sql"

# root_course label (as stored in the manifest) -> folder name under DEFAULT_SOURCE_ROOT
COURSE_FOLDERS = {
    "八字": "01. 八字",
    "风水": "02. 风水",
    "奇门遁甲": "03. 奇门遁甲",
    "九运": "04. 九运",
    "Life Momentum": "05. Life Momentum",
    "手相面相": "06. 手相面相",
    "唤醒你内在的能量": "07. 唤醒你内在的能量",
    "财富与风水战略大会": "年度财富与风水战略大会",
    # Loose recordings sitting directly in the source root (crawled non-recursively).
    "未分类": "",
    # A different teacher (于城道), outside 羅一鳴: an absolute path, which `source_root / folder`
    # keeps as is. Owner 2027-01-02: 单宫奇门 (阴盘) only; kept local, not pushed to the chat index yet.
    "阴盘奇门": r"C:\Users\Yama\Google Drive\My Drive\00. Courses\于城道 奇门遁甲-阴盘\单宫奇门",
}
# Left out on purpose (owner's own admin files, no lectures): "Mandarin VIP" (receipts,
# membership notice) and "Signature" (VIP branding images).


def course_root(root_course: str, source_root: Path = DEFAULT_SOURCE_ROOT) -> Path:
    folder = COURSE_FOLDERS.get(root_course)
    if folder is None:
        raise ValueError(f"Unknown root_course {root_course!r}; expected one of {list(COURSE_FOLDERS)}")
    return source_root / folder


def full_path(root_course: str, rel_path: str, source_root: Path = DEFAULT_SOURCE_ROOT) -> Path:
    return course_root(root_course, source_root) / rel_path


def get_conn(db_path: Path = DEFAULT_DB, apply_schemas=(DEFAULT_MANIFEST_SCHEMA, DEFAULT_CHUNKS_SCHEMA)) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    for schema in apply_schemas:
        if schema and schema.exists():
            conn.executescript(schema.read_text(encoding="utf-8"))
    return conn


# Live status (2026-07-19, owner request: "would that be possible to auto update the handover
# status whenever there is video/pdf completed? As well as the current processing file.") — a
# small JSON+JS status file the pipeline scripts update as they work, read by
# Docs/documentation.html's live-status widget. JS rather than JSON so it works when the page is
# opened directly as a file:// URL — a <script src> tag loads fine there, but fetch()/XHR to a
# local file is blocked by browser CORS policy, so a plain JSON file wouldn't be readable by the
# page's own JS at all.
STATUS_JSON_PATH = PROJECT_ROOT / "data" / "pipeline_status.json"
STATUS_JS_PATH = PROJECT_ROOT / "data" / "pipeline_status.js"


def course_progress(db_path: Path = DEFAULT_DB) -> dict:
    """Per root_course: videos transcribed / total and PDFs extracted / total, by output-file
    existence (data/transcripts, data/extracted). Shown by the live-status boxes in
    Docs/content_overview_zh.html and Docs/documentation.html. Counts only, no course text."""
    out: dict = {}
    try:
        conn = sqlite3.connect(db_path)
        rows = conn.execute(
            """SELECT root_course, rel_path, media_kind FROM source_files
               WHERE media_kind IN ('video','pdf') AND COALESCE(relevance,'') != 'excluded'"""
        ).fetchall()
        conn.close()
        for rc, rel, kind in rows:
            d = out.setdefault(rc, {"video": [0, 0], "pdf": [0, 0]})
            base = PROJECT_ROOT / "data" / ("transcripts" if kind == "video" else "extracted") / rc
            d[kind][1] += 1
            if (base / rel).with_suffix(".json").exists() or (base / (rel + ".json")).exists():
                d[kind][0] += 1
    except Exception:
        return {}
    return out


def write_live_status(**fields):
    """Merge `fields` into the persisted status and rewrite both the JSON and JS mirrors.
    Call with whichever of current_program/current_step/current_file/last_completed changed —
    unspecified fields keep their previous value. Best-effort: never raises, since a status-file
    write glitch must never be allowed to interrupt real pipeline work."""
    try:
        existing = {}
        if STATUS_JSON_PATH.exists():
            existing = json.loads(STATUS_JSON_PATH.read_text(encoding="utf-8"))
        existing.update(fields)
        existing["updated_at"] = datetime.now(timezone.utc).isoformat()
        prog = course_progress()
        if prog:
            existing["progress"] = prog

        STATUS_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
        STATUS_JSON_PATH.write_text(json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8")
        STATUS_JS_PATH.write_text(
            "window.PIPELINE_STATUS = " + json.dumps(existing, ensure_ascii=False) + ";\n",
            encoding="utf-8",
        )
    except Exception:
        pass

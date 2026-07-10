"""Shared constants/helpers for pipeline scripts. Source folders are READ-ONLY everywhere."""
import sqlite3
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
}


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

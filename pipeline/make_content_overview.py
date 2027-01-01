#!/usr/bin/env python3
"""Refresh the generated parts of Docs/content_overview_zh.html (内容总览) from the manifest.

Writes only counts and course/program folder names, never course text, so the page can live in
git. Between the markers <!--GEN:summary-->…<!--/GEN:summary--> and <!--GEN:inventory-->…
<!--/GEN:inventory--> the page is rewritten; everything else in it is hand-written and kept.

"In 问答" (online) = the chunk id is in production D1. The id list is cached in
data/d1_chunk_ids.json (gitignored); --refresh-d1 re-reads it with wrangler (read-only query).
Usage:  python pipeline/make_content_overview.py [--refresh-d1]
"""
import argparse
import html
import json
import re
import subprocess
import sqlite3
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from common import COURSE_FOLDERS, DEFAULT_DB, PROJECT_ROOT

DOC = PROJECT_ROOT / "Docs" / "content_overview_zh.html"
D1_IDS = PROJECT_ROOT / "data" / "d1_chunk_ids.json"
WORKER = PROJECT_ROOT / "worker"

# kinds the pipeline turns into text today; images are recorded but not read yet
READ_KINDS = ("video", "pdf", "pptx")
KIND_ZH = {"video": "录影", "pdf": "讲义 PDF", "pptx": "PPT", "image": "截图/图片", "audio": "录音",
           "doc": "Word", "sheet": "表格", "html": "网页", "gdrive_link": "Google 云端文档"}
COURSE_NOTE = {
    "未分类": "直接放在 羅一鳴 根目录的单独录影",
    "财富与风水战略大会": "每年的大会（2022-2027）：录影、大会讲义、通勝月历、开工吉日",
}


def refresh_d1():
    out = subprocess.run(
        "npx wrangler d1 execute fengshui-advisor-db --remote --json --command \"select id from chunks\"",
        cwd=WORKER, capture_output=True, text=True, encoding="utf-8", shell=True, timeout=180)
    data = json.loads(out.stdout)
    D1_IDS.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


def online_ids():
    if not D1_IDS.exists():
        return set(), None
    data = json.loads(D1_IDS.read_text(encoding="utf-8"))
    when = datetime.fromtimestamp(D1_IDS.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
    return {r["id"] for r in data[0]["results"]}, when


def collect(conn, online):
    files = conn.execute(
        """SELECT id, root_course, COALESCE(program,''), media_kind, relevance, size_bytes
           FROM source_files WHERE relevance != 'excluded'""").fetchall()
    chunk_rows = conn.execute("SELECT id, source_file_id FROM chunks").fetchall()
    chunks_by_file = defaultdict(int)
    online_by_file = defaultdict(int)
    for cid, fid in chunk_rows:
        chunks_by_file[fid] += 1
        if cid in online:
            online_by_file[fid] += 1

    def blank():
        return {"kinds": defaultdict(lambda: [0, 0]), "chunks": 0, "online": 0, "gb": 0.0}

    # Loose files directly in a course folder are grouped, so no file name (which can carry a
    # person's name) reaches the page. Only for 未分类 are the files themselves the programs
    # (course recording titles).
    depth1 = {r[0] for r in conn.execute("SELECT id FROM source_files WHERE depth = 1")}
    courses = defaultdict(lambda: {"total": blank(), "programs": defaultdict(blank)})
    for fid, course, program, kind, _rel, size in files:
        if kind in ("system", "other"):
            continue
        if fid in depth1 and course != "未分类":
            program = "（课程文件夹根目录的单独文件）"
        for bucket in (courses[course]["total"], courses[course]["programs"][program]):
            k = bucket["kinds"][kind]
            k[0] += 1
            if chunks_by_file.get(fid):
                k[1] += 1
            bucket["chunks"] += chunks_by_file.get(fid, 0)
            bucket["online"] += online_by_file.get(fid, 0)
            bucket["gb"] += (size or 0) / 1e9
    return courses


def cell(kinds, kind):
    total, done = kinds.get(kind, [0, 0])
    if not total:
        return '<td class="na">—</td>'
    if kind not in READ_KINDS:
        return f'<td class="todo" title="还没读取">0 / {total}</td>'
    cls = "ok" if done == total else ("part" if done else "todo")
    return f'<td class="{cls}">{done} / {total}</td>'


def status_badge(b):
    read_total = sum(b["kinds"].get(k, [0, 0])[0] for k in READ_KINDS)
    read_done = sum(b["kinds"].get(k, [0, 0])[1] for k in READ_KINDS)
    if read_total == 0:
        return '<span class="badge grey">没有可读文字</span>'
    if read_done == 0:
        return '<span class="badge red">未读取</span>'
    if b["online"] == 0:
        return '<span class="badge amber">已读取・问答未上线</span>'
    if b["online"] < b["chunks"] or read_done < read_total:
        return '<span class="badge amber">部分可用</span>'
    return '<span class="badge green">问答可用</span>'


def pct(a, b):
    return f"{(100 * a / b):.0f}%" if b else "—"


COLS = ("video", "pdf", "pptx", "image")
HEAD = ("<tr><th>课程包 / 文件夹</th><th>状态</th><th>录影<br><small>已转写/总数</small></th>"
        "<th>讲义 PDF<br><small>已提取/总数</small></th><th>PPT</th><th>截图/图片<br><small>未读取</small></th>"
        "<th>文字片段</th><th>问答已上线</th><th>大小</th></tr>")


def row(name, b, strong=False):
    n = f"<b>{html.escape(name)}</b>" if strong else html.escape(name or "（根目录文件）")
    return (f"<tr><td class='name'>{n}</td><td>{status_badge(b)}</td>"
            + "".join(cell(b["kinds"], k) for k in COLS)
            + f"<td class='num'>{b['chunks']:,}</td>"
            + f"<td class='num'>{b['online']:,} <small>({pct(b['online'], b['chunks'])})</small></td>"
            + f"<td class='num'>{b['gb']:.1f} GB</td></tr>")


def render_inventory(courses):
    order = list(COURSE_FOLDERS)
    parts = []
    for course in sorted(courses, key=lambda c: order.index(c) if c in order else 99):
        c = courses[course]
        folder = COURSE_FOLDERS.get(course, course) or "羅一鳴（根目录）"
        note = COURSE_NOTE.get(course, "")
        other = {k: v for k, v in c["total"]["kinds"].items() if k not in COLS}
        other_txt = "、".join(f"{KIND_ZH.get(k, k)} {v[0]}" for k, v in sorted(other.items()))
        rows = "".join(row(p, b) for p, b in sorted(c["programs"].items()))
        parts.append(
            f"<details class='course'><summary>{status_badge(c['total'])} <b>{html.escape(folder)}</b>"
            f" <span class='muted'>· {len(c['programs'])} 个课程包 · {c['total']['chunks']:,} 片段"
            f" · 问答 {pct(c['total']['online'], c['total']['chunks'])}</span></summary>"
            + (f"<p class='muted'>{html.escape(note)}</p>" if note else "")
            + f"<div class='tw'><table class='inv'>{HEAD}{row('合计', c['total'], True)}{rows}</table></div>"
            + (f"<p class='muted'>其他文件（未读取）：{other_txt}</p>" if other_txt else "")
            + "</details>")
    return "\n".join(parts)


def render_summary(courses, when):
    tot = defaultdict(lambda: [0, 0])
    chunks = online = 0
    for c in courses.values():
        for k, v in c["total"]["kinds"].items():
            tot[k][0] += v[0]
            tot[k][1] += v[1]
        chunks += c["total"]["chunks"]
        online += c["total"]["online"]
    cards = [
        ("录影已转写", f"{tot['video'][1]} / {tot['video'][0]}", "Whisper 语音转文字"),
        ("讲义 PDF 已提取", f"{tot['pdf'][1]} / {tot['pdf'][0]}", "文字层 + OCR"),
        ("PPT 已提取", f"{tot['pptx'][1]} / {tot['pptx'][0]}", "投影片文字"),
        ("截图/图片", f"0 / {tot['image'][0]}", "还没读取（OCR 待做）"),
        ("文字片段（本地）", f"{chunks:,}", "可检索的小段落"),
        ("问答已上线", f"{online:,}", f"占 {pct(online, chunks)}，Cloudflare 向量库"),
    ]
    html_cards = "".join(
        f"<div class='card'><div class='k'>{k}</div><div class='v'>{v}</div><div class='s'>{s}</div></div>"
        for k, v, s in cards)
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M")
    return (f"<div class='cards'>{html_cards}</div><p class='muted'>数据生成于 {stamp}"
            f"（本地 manifest）；问答上线数据读取于 {when or '未读取'}。"
            "重新生成：<code>python pipeline/make_content_overview.py --refresh-d1</code></p>")


def replace_block(doc, name, content):
    pat = re.compile(rf"(<!--GEN:{name}-->).*?(<!--/GEN:{name}-->)", re.S)
    if not pat.search(doc):
        raise SystemExit(f"marker GEN:{name} missing in {DOC}")
    return pat.sub(lambda m: m.group(1) + "\n" + content + "\n" + m.group(2), doc)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--refresh-d1", action="store_true")
    args = ap.parse_args()
    if args.refresh_d1:
        refresh_d1()
    online, when = online_ids()
    conn = sqlite3.connect(DEFAULT_DB)
    courses = collect(conn, online)
    doc = DOC.read_text(encoding="utf-8")
    doc = replace_block(doc, "summary", render_summary(courses, when))
    doc = replace_block(doc, "inventory", render_inventory(courses))
    DOC.write_text(doc, encoding="utf-8")
    print(f"updated {DOC}")


if __name__ == "__main__":
    main()

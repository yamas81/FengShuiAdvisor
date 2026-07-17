"""One-off crawler for the owner's personal Google Sites reference (诸葛测 / zhugece),
briefly published public on 2026-07-14 specifically so this could run. Saves full HTML +
every referenced slide image locally under data/zhugece_site_mirror/ (gitignored — this is
copyrighted/private course-derived reference material, same category as everything else
under data/, never committed). See Docs/zhugece_site_notes.md for background: the site was
previously captured on 2026-07-10 but only the navigation shell, not real content or working
images (the CDN image links are session-signed and expire once the site is unpublished).

Usage: .venv/Scripts/python.exe pipeline/crawl_zhugece_site.py
"""
import hashlib
import re
import subprocess
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIRROR_SRC = ROOT / "sites.google.com" / "view" / "zhugece"
OUT_DIR = ROOT / "data" / "zhugece_site_mirror"
BASE_URL = "https://sites.google.com/view/zhugece"
IMG_RE = re.compile(r'src="(https://sites\.google\.com/sitesv-images-rt/[^"]+|https://lh3\.googleusercontent\.com/[^"]+)"')
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"


def curl_get_text(url: str) -> str | None:
    """Python's requests/ssl stack fails TLS against sites.google.com on this machine
    (SSLEOFError) while curl works fine — shell out to curl instead of debugging the
    Python SSL stack, since this is a one-off script."""
    try:
        result = subprocess.run(
            ["curl", "-s", "-L", "-A", UA, "--max-time", "30", url],
            capture_output=True, timeout=40,
        )
    except subprocess.TimeoutExpired:
        return None
    if result.returncode != 0:
        return None
    return result.stdout.decode("utf-8", errors="replace")


def curl_get_bytes(url: str) -> bytes | None:
    try:
        result = subprocess.run(
            ["curl", "-s", "-L", "-A", UA, "--max-time", "30", url],
            capture_output=True, timeout=40,
        )
    except subprocess.TimeoutExpired:
        return None
    if result.returncode != 0 or len(result.stdout) < 500:
        return None
    return result.stdout


def discover_pages() -> list[str]:
    """Relative URL paths, reusing the existing (stale) mirror's folder structure since the
    site's page tree hasn't changed since 2026-07-10."""
    pages = []
    for html_file in MIRROR_SRC.rglob("*.html"):
        rel = html_file.relative_to(MIRROR_SRC)
        rel_str = str(rel).replace("\\", "/")
        if rel_str.endswith(".html"):
            rel_str = rel_str[: -len(".html")]
        pages.append(rel_str)  # already percent-encoded from the folder names
    return sorted(set(pages))


def fetch_page(rel_path: str) -> str | None:
    url = f"{BASE_URL}/{rel_path}" if rel_path else BASE_URL
    html = curl_get_text(url)
    if not html:
        print("  [ERROR] fetch failed")
    return html


def download_images(html: str, out_dir: Path, seen_hashes: set[str]) -> int:
    out_dir.mkdir(parents=True, exist_ok=True)
    urls = IMG_RE.findall(html)
    count = 0
    for i, url in enumerate(dict.fromkeys(urls)):  # de-dup within page, preserve order
        # De-dup identical nav/logo images across pages via the stable URL path token
        # (before the trailing size suffix like =w1280), so we don't save hundreds of
        # copies of the same site-header image.
        token = url.split("/")[-1].split("=")[0]
        if token in seen_hashes:
            continue
        content = curl_get_bytes(url)
        if content is None:
            continue
        seen_hashes.add(token)
        ext = ".png" if content[:8] == b"\x89PNG\r\n\x1a\n" else ".jpg"
        (out_dir / f"img_{i:03d}{ext}").write_bytes(content)
        count += 1
    return count


def page_dir_name(rel_path: str) -> str:
    """Short, fixed-length directory name — deeply-nested percent-encoded Chinese path
    segments blew past Windows' MAX_PATH (WinError 206) on page 26/195. Use a short hash
    instead; the manifest below preserves the real (decoded) path per hash."""
    if not rel_path:
        return "_root"
    return hashlib.md5(rel_path.encode("utf-8")).hexdigest()[:16]


def already_done() -> set[str]:
    log_path = OUT_DIR / "_crawl_log.txt"
    if not log_path.exists():
        return set()
    done = set()
    for line in log_path.read_text(encoding="utf-8").splitlines():
        parts = line.split("\t")
        if parts and parts[0] == "OK" and len(parts) > 1:
            done.add(parts[1])
    return done


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pages = discover_pages()
    pages.insert(0, "")  # root page
    skip = already_done()
    print(f"Discovered {len(pages)} pages to crawl ({len(skip)} already done, resuming).")
    seen_hashes: set[str] = set()
    total_images = 0
    log_path = OUT_DIR / "_crawl_log.txt"
    manifest_path = OUT_DIR / "_manifest.tsv"
    with open(log_path, "a", encoding="utf-8") as log, open(manifest_path, "a", encoding="utf-8") as manifest:
        for idx, rel_path in enumerate(pages, 1):
            if rel_path in skip:
                continue
            decoded_label = urllib.parse.unquote(rel_path) or "(root)"
            print(f"[{idx}/{len(pages)}] {decoded_label}")
            html = fetch_page(rel_path)
            if html is None:
                log.write(f"FAILED\t{rel_path}\n")
                log.flush()
                continue
            dir_name = page_dir_name(rel_path)
            page_out_dir = OUT_DIR / dir_name
            page_out_dir.mkdir(parents=True, exist_ok=True)
            (page_out_dir / "page.html").write_text(html, encoding="utf-8")
            n_imgs = download_images(html, page_out_dir, seen_hashes)
            total_images += n_imgs
            print(f"    saved {n_imgs} new images (running total: {total_images})")
            log.write(f"OK\t{rel_path}\t{n_imgs} images\n")
            log.flush()
            manifest.write(f"{dir_name}\t{decoded_label}\n")
            manifest.flush()
            time.sleep(0.5)
    print(f"Done. {len(pages)} pages, {total_images} new images saved to {OUT_DIR}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""indexnow.py — notify IndexNow search engines (Bing, Yandex, Seznam,
Naver, Yep, …) when the NOVAPUB catalogue changes.

IndexNow is not supported by Google — Google learns about changes from
sitemap.xml (and tools/gsc_submit.py resubmits it via the Search Console
API when a service account secret is configured).

Usage (normally called from .github/workflows/sync-deploy.yml):
  python tools/indexnow.py plan --mode all  --out urls.txt
  python tools/indexnow.py plan --mode diff --out urls.txt
  python tools/indexnow.py submit --file urls.txt

plan runs in the build job (before deploy) and writes the URL list;
submit runs in the post-deploy job so search engines fetch the new build.
For a manual full submission:
  python tools/indexnow.py plan --mode all --out urls.txt
  python tools/indexnow.py submit --file urls.txt
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENDPOINT = "https://api.indexnow.org/indexnow"
UA = "NOVAPUB-IndexNow/1.0 (+https://nova-pub.github.io/web/)"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
MAX_BATCH = 10_000


def log(msg: str) -> None:
    print(f"[indexnow] {msg}", flush=True)


def site_url() -> str:
    cfg = ROOT / "assets" / "js" / "config.js"
    m = re.search(r'SITE_URL:\s*"([^"]+)"', cfg.read_text(encoding="utf-8"))
    if not m:
        raise SystemExit("config.js: SITE_URL missing")
    site = m.group(1).rstrip("/")
    if not site.startswith("https://") or re.search(r"YOUR-USERNAME|YOUR-REPO|example\.com|localhost", site):
        raise SystemExit(f"config.js: SITE_URL is not a live https URL ({site!r})")
    return site


def read_key() -> str:
    """Find the IndexNow key file (<key>.txt at repo root, content == key)."""
    keys: list[str] = []
    for p in sorted(ROOT.glob("*.txt")):
        if p.name == "robots.txt":
            continue
        if not re.fullmatch(r"[A-Za-z0-9-]{8,128}", p.stem):
            continue
        try:
            content = p.read_text(encoding="utf-8").strip()
        except OSError:
            continue
        if content == p.stem:
            keys.append(p.stem)
    if not keys:
        raise SystemExit(
            "IndexNow key file missing: add <key>.txt at the repo root "
            "(filename = key, file content = same key)"
        )
    if len(keys) > 1:
        raise SystemExit(f"multiple IndexNow key files found: {', '.join(keys)}")
    return keys[0]


def sitemap_urls(raw: bytes) -> list[str]:
    root = ET.fromstring(raw)
    if root.tag != "{http://www.sitemaps.org/schemas/sitemap/0.9}urlset":
        raise ValueError(f"unexpected sitemap root {root.tag}")
    out = []
    for u in root.findall("s:url", NS):
        loc = (u.findtext("s:loc", "", NS) or "").strip()
        if loc and loc not in out:
            out.append(loc)
    return out


def local_sitemap_urls() -> list[str]:
    return sitemap_urls((ROOT / "sitemap.xml").read_bytes())


def fetch_bytes(url: str, timeout: int = 30) -> bytes | None:
    req = urllib.request.Request(
        url, headers={"User-Agent": UA, "Cache-Control": "no-cache"}
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except Exception as exc:  # noqa: BLE001 — network failure is non-fatal
        log(f"warn: could not fetch {url}: {exc}")
        return None


def canon(obj) -> str:
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def diff_against_live(site: str, local_urls: list[str]) -> list[str]:
    """Return URLs added/removed/changed compared with the currently live site."""
    live_raw = fetch_bytes(f"{site}/sitemap.xml")
    if live_raw is None:
        log("live sitemap unavailable — falling back to full submission")
        return local_urls
    try:
        live_urls = sitemap_urls(live_raw)
    except Exception as exc:  # noqa: BLE001
        log(f"live sitemap unreadable ({exc}) — falling back to full submission")
        return local_urls

    local_set, live_set = set(local_urls), set(live_urls)
    changed: set[str] = set()
    changed.update(local_set - live_set)   # new URLs
    changed.update(live_set - local_set)   # removed URLs (recrawl → 404)

    local_cat = ROOT / "assets" / "data" / "catalog.json"
    live_cat_raw = fetch_bytes(f"{site}/assets/data/catalog.json")
    catalog_changed = bool(local_set ^ live_set)

    if local_cat.exists() and live_cat_raw is not None:
        try:
            a = json.loads(local_cat.read_text(encoding="utf-8"))
            b = json.loads(live_cat_raw.decode("utf-8"))
            pa = {p.get("slug"): p for p in a.get("products", []) if p.get("slug")}
            pb = {p.get("slug"): p for p in b.get("products", []) if p.get("slug")}
            added_p = set(pa) - set(pb)
            removed_p = set(pb) - set(pa)
            changed_p = {
                s for s in set(pa) & set(pb) if canon(pa[s]) != canon(pb[s])
            }
            for slug in changed_p:
                changed.add(f"{site}/product.html?slug={urllib.parse.quote(slug, safe='')}")
            # a product change also changes its category listing(s)
            for slug in changed_p | added_p | removed_p:
                p = pa.get(slug) or pb.get(slug) or {}
                cats = [p.get("categorySlug")] + list(p.get("pathSlugs") or [])
                for cs in cats:
                    if cs:
                        changed.add(
                            f"{site}/category.html?slug={urllib.parse.quote(str(cs), safe='')}"
                        )
            ca = {c.get("slug"): c for c in a.get("categories", []) if c.get("slug")}
            cb = {c.get("slug"): c for c in b.get("categories", []) if c.get("slug")}
            for slug in (set(ca) - set(cb)) | (set(cb) - set(ca)):
                changed.add(f"{site}/category.html?slug={urllib.parse.quote(slug, safe='')}")
            for slug in set(ca) & set(cb):
                if canon(ca[slug]) != canon(cb[slug]):
                    changed.add(f"{site}/category.html?slug={urllib.parse.quote(slug, safe='')}")
            if changed_p or added_p or removed_p or set(ca) != set(cb):
                catalog_changed = True
        except Exception as exc:  # noqa: BLE001
            log(f"warn: catalog comparison failed ({exc})")

    if catalog_changed:
        changed.add(f"{site}/")
        changed.add(f"{site}/products.html")

    # content.json drives the static pages' copy/counts
    live_content = fetch_bytes(f"{site}/assets/data/content.json")
    local_content = ROOT / "assets" / "data" / "content.json"
    if live_content is not None and local_content.exists():
        if live_content.strip() != local_content.read_bytes().strip():
            for u in local_urls:
                if "?" not in u:
                    changed.add(u)

    return sorted(changed)


def cmd_plan(args: argparse.Namespace) -> int:
    site = site_url()
    urls = local_sitemap_urls()
    if not urls:
        raise SystemExit("sitemap.xml has no URLs")
    bad = [u for u in urls if not u.startswith(site + "/")]
    if bad:
        raise SystemExit(f"sitemap has URLs outside {site}: {bad[:3]}")
    if args.mode == "diff":
        urls = diff_against_live(site, urls)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(urls) + ("\n" if urls else ""), encoding="utf-8")
    log(f"planned {len(urls)} URL(s) (mode={args.mode}) → {out}")
    for u in urls[:5]:
        log(f"  {u}")
    if len(urls) > 5:
        log(f"  … +{len(urls) - 5} more")
    return 0


def submit_batch(payload: dict) -> int:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    last = ""
    for attempt in range(1, 4):
        req = urllib.request.Request(
            ENDPOINT,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/json; charset=utf-8",
                "User-Agent": UA,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                status = r.status
                text = r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as exc:
            status = exc.code
            text = exc.read().decode("utf-8", "replace")
        except Exception as exc:  # noqa: BLE001
            status, text = 0, str(exc)
        if status in (200, 202):
            log(f"IndexNow accepted {len(payload['urlList'])} URL(s) — HTTP {status}")
            return 0
        last = f"HTTP {status}: {text[:300]}"
        log(f"attempt {attempt}/3 failed: {last}")
        if status == 429 or status >= 500:
            time.sleep(5 * attempt)
            continue
        break
    log(f"IndexNow submission failed: {last}")
    return 1


def cmd_submit(args: argparse.Namespace) -> int:
    site = site_url()
    key = read_key()
    key_file = ROOT / f"{key}.txt"
    if not key_file.exists():
        raise SystemExit(f"IndexNow key file not found: {key_file}")
    key_location = f"{site}/{key}.txt"
    host = urllib.parse.urlparse(site).netloc

    urls: list[str] = []
    if args.file:
        raw = Path(args.file).read_text(encoding="utf-8").splitlines()
    else:
        raw = local_sitemap_urls()
    for line in raw:
        u = line.strip()
        if u and u not in urls:
            urls.append(u)
    if not urls:
        log("nothing to submit (no changes)")
        return 0
    bad = [u for u in urls if not u.startswith(site + "/")]
    if bad:
        log(f"refusing to submit URLs outside {site}: {bad[:3]}")
        return 1

    log(f"submitting {len(urls)} URL(s) to {ENDPOINT} (host={host}, keyLocation={key_location})")
    for i in range(0, len(urls), MAX_BATCH):
        chunk = urls[i:i + MAX_BATCH]
        rc = submit_batch({
            "host": host,
            "key": key,
            "keyLocation": key_location,
            "urlList": chunk,
        })
        if rc:
            return rc
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="IndexNow planner/submitter for NOVAPUB")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p_plan = sub.add_parser("plan", help="write the URL list to submit")
    p_plan.add_argument("--mode", choices=["all", "diff"], default="all")
    p_plan.add_argument("--out", required=True)
    p_plan.set_defaults(func=cmd_plan)
    p_sub = sub.add_parser("submit", help="POST a URL list to IndexNow")
    p_sub.add_argument("--file", help="file with one URL per line (default: local sitemap)")
    p_sub.set_defaults(func=cmd_submit)
    args = ap.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())

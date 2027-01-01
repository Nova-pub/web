#!/usr/bin/env python3
"""
sync_catalog.py — FORBEST catalog synchronizer (stdlib only, no dependencies).

Pulls the live forbest.ma catalog (sitemap -> categories -> products ->
static content) and writes two deterministic JSON files:

    assets/data/catalog.json        categories + brands + products (full index)
    assets/data/catalog.lite.json   listing payload (no description/specs/attributes/url)
    assets/data/p/<slug>.json       product page bundle: {product, related[]}
    assets/data/content.json        home copy, FAQ, about, contact, catalogues, trends

Run:  python3 tools/sync_catalog.py [--quiet]
Used by: .github/workflows/sync-deploy.yml (daily cron + every push)
"""

from __future__ import annotations

import argparse
import html
import json
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE = "https://forbest.ma"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
WORKERS = 8
RETRIES = 3
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "assets" / "data"
IMG_DIR = ROOT / "assets" / "img" / "p"

# ---------------------------------------------------------------- fetching

_session_cache: dict[str, str] = {}


def fetch(url: str, timeout: int = 25) -> str:
    """Fetch a URL with retries. Returns '' on total failure."""
    if url in _session_cache:
        return _session_cache[url]
    last = ""
    for attempt in range(RETRIES):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": UA,
                    "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
                    "Accept-Language": "fr-MA,fr;q=0.9",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = resp.read().decode("utf-8", "replace")
            _session_cache[url] = body
            return body
        except Exception as exc:  # noqa: BLE001 — network soup
            last = str(exc)
            time.sleep(0.8 * (attempt + 1))
    print(f"  !! failed {url}: {last}", file=sys.stderr)
    return ""


def fetch_many(urls: list[str], what: str, quiet: bool = False) -> dict[str, str]:
    out: dict[str, str] = {}
    if not urls:
        return out
    if not quiet:
        print(f"  fetching {len(urls)} {what}…", flush=True)
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futs = {pool.submit(fetch, u): u for u in urls}
        done = 0
        for fut in as_completed(futs):
            u = futs[fut]
            body = fut.result()
            if body:
                out[u] = body
            done += 1
            if not quiet and done % 50 == 0:
                print(f"    {done}/{len(urls)}", flush=True)
    return out


# ------------------------------------------------------------ image mirror
#
# The published site must never expose the supplier: product photography is
# downloaded once into assets/img/p/ and the catalog points at the local
# files. Existing files are never re-fetched, so a daily sync only pulls
# what is new. On a hard failure the remote URL is kept as a last resort
# (the site stays alive) and the miss is reported.


def _variant_url(url: str, name: str) -> str:
    m = re.match(r"^(.*)_(original)(\.\w+)$", url)
    return f"{m.group(1)}_{name}{m.group(3)}" if m else url


def _fetch_binary(url: str) -> bytes:
    import shutil as _shutil
    import subprocess as _sp
    # spaces are legal in the catalog but not in a request target
    url = urllib.parse.quote(url, safe=":/?&=%#@+;,~")
    last = ""
    for attempt in range(RETRIES):
        if _shutil.which("curl"):
            try:
                res = _sp.run(
                    ["curl", "-4", "-fsSL", "--max-time", "25", "-A", UA,
                     "-e", BASE + "/", url],
                    capture_output=True, timeout=30,
                )
                if res.returncode == 0 and res.stdout:
                    return res.stdout
                last = res.stderr.decode("utf-8", "replace").strip() or "curl error"
            except Exception as exc:  # noqa: BLE001
                last = str(exc)
            time.sleep(0.5 * (attempt + 1))
            continue
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": UA,
                    "Referer": BASE + "/",
                    "Accept": "image/webp,image/*,*/*;q=0.8",
                },
            )
            with urllib.request.urlopen(req, timeout=40) as resp:
                data = resp.read()
            if data:
                return data
            last = "empty body"
        except Exception as exc:  # noqa: BLE001 — network soup
            last = str(exc)
            time.sleep(0.6 * (attempt + 1))
    raise RuntimeError(last)


def mirror_images(products: list[dict], log) -> None:
    """Download every product image locally and repoint the catalog."""
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    urls = sorted({u for p in products for u in p.get("images", []) if u})
    if not urls:
        return

    # already mirrored in an earlier run: keep as-is
    local_ok = {u for u in urls if u.startswith("assets/img/")}
    urls = [u for u in urls if u not in local_ok]
    if not urls and local_ok:
        log(f"   images: {len(local_ok)} product images served locally ✓")
        _ensure_sm_images(log)
        return

    def plan(u: str) -> tuple[str, list[tuple[str, str]]]:
        """(local base path in the catalog, [(variant url, file name)])"""
        key = hashlib.sha1(u.encode("utf-8")).hexdigest()[:16]
        m = re.match(r"^(.*)_(original)(\.\w+)$", u)
        if m:
            ext = m.group(3)
            names = [f"{key}_{v}{ext}" for v in ("original", "md", "thumb")]
            return (f"assets/img/p/{names[0]}",
                    [(_variant_url(u, v), n) for v, n in
                     zip(("original", "md", "thumb"), names)])
        ext = Path(urllib.parse.urlparse(u).path).suffix or ".webp"
        name = f"{key}{ext}"
        return (f"assets/img/p/{name}", [(u, name)])

    jobs: dict[str, list[tuple[str, str]]] = {}
    mapping: dict[str, str] = {u: u for u in local_ok}
    for u in urls:
        local, jobs_u = plan(u)
        mapping[u] = local
        jobs[u] = jobs_u

    todo: list[tuple[str, str]] = []          # (url, dest name)
    for u, jobs_u in jobs.items():
        for remote, name in jobs_u:
            dest = IMG_DIR / name
            if not (dest.exists() and dest.stat().st_size > 0):
                todo.append((remote, name))

    failed = 0
    if todo:
        log(f"   images: {len(todo)} file(s) to download "
            f"({len(urls)} products, {len(urls) * 3 - len(todo)} cached)")
        with ThreadPoolExecutor(max_workers=12) as pool:
            futs = {pool.submit(_fetch_binary, remote): name for remote, name in todo}
            done = 0
            for fut in as_completed(futs):
                name = futs[fut]
                try:
                    data = fut.result()
                    tmp = IMG_DIR / (name + ".part")
                    tmp.write_bytes(data)
                    tmp.replace(IMG_DIR / name)
                except Exception as exc:  # noqa: BLE001
                    failed += 1
                    print(f"  !! image {name}: {exc}", file=sys.stderr)
                done += 1
                if done % 100 == 0:
                    log(f"    {done}/{len(todo)}")

    # a variant that failed to download falls back to a copy of the original
    # (same picture, just heavier) so a page never shows a broken image
    import shutil
    for _, jobs_u in jobs.items():
        src = IMG_DIR / jobs_u[0][1]
        if not src.exists():
            continue
        for _, name in jobs_u[1:]:
            dest = IMG_DIR / name
            if not (dest.exists() and dest.stat().st_size > 0):
                shutil.copyfile(src, dest)

    # a URL only moves to the local mirror when every variant landed
    ok: set[str] = set(local_ok)
    for u, jobs_u in jobs.items():
        if all((IMG_DIR / n).exists() for _, n in jobs_u):
            ok.add(u)
    kept = 0
    for p in products:
        new = []
        for u in p.get("images", []):
            if u in ok:
                new.append(mapping[u])
            elif u:
                kept += 1
        p["images"] = new
    total = len(urls) + len(local_ok)
    log(f"   images: {total - kept}/{total} product images served locally"
        + (f", {kept} remote fallback(s), {failed} download error(s)"
           if kept or failed else " ✓"))
    _ensure_sm_images(log)


def _ensure_sm_images(log=None) -> None:
    """Derive the 400 px card/hero variant from the mirrored 600 px _md.

    Cards only display 160-320 CSS px, so `_md` (600 px) was 2-4x the
    needed pixels. `_sm` is generated locally (Pillow) — never fetched —
    and served through srcset; skipped cleanly when Pillow is absent.
    """
    try:
        from PIL import Image
    except Exception:  # noqa: BLE001 — Pillow is optional at sync time
        if log:
            log("   images: Pillow absent — skipped _sm variants")
        return
    made = 0
    for md in IMG_DIR.glob("*_md.webp"):
        dest = md.with_name(md.name[:-len("_md.webp")] + "_sm.webp")
        if dest.exists() and dest.stat().st_size > 0:
            continue
        try:
            with Image.open(md) as im:
                im = im.convert("RGBA").resize((400, 400), Image.LANCZOS)
                im.save(dest, "WEBP", quality=78, method=4)
            made += 1
        except Exception as exc:  # noqa: BLE001
            if log:
                log(f"   ! _sm variant failed for {md.name}: {exc}")
    if made and log:
        log(f"   images: {made} _sm.webp (400 px) generated")


# ---------------------------------------------------------------- parsing

def strip_tags(fragment: str) -> str:
    fragment = re.sub(r"<(script|style|svg)\b.*?</\1>", " ", fragment, flags=re.S | re.I)
    fragment = re.sub(r"<[^>]+>", " ", fragment)
    return re.sub(r"\s+", " ", html.unescape(fragment)).strip()


def meta_desc(page: str) -> str:
    m = re.search(r'<meta name="description" content="([^"]*)"', page)
    return html.unescape(m.group(1)).strip() if m else ""


def page_title(page: str) -> str:
    m = re.search(r"<title>([^<]*)</title>", page)
    return html.unescape(m.group(1)).strip() if m else ""


def ld_blocks(page: str) -> list[dict]:
    out = []
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', page, re.S):
        try:
            data = json.loads(m.group(1))
        except Exception:  # noqa: BLE001
            continue
        if isinstance(data, dict) and "@graph" in data:
            out.extend(n for n in data["@graph"] if isinstance(n, dict))
        elif isinstance(data, dict):
            out.append(data)
        elif isinstance(data, list):
            out.extend(x for x in data if isinstance(x, dict))
    return out


def breadcrumb_of(page: str) -> list[dict]:
    """Full breadcrumb path from JSON-LD (list of {name, slug, url})."""
    for node in ld_blocks(page):
        if node.get("@type") == "BreadcrumbList":
            items = []
            for it in node.get("itemListElement", []):
                name = strip_tags(str(it.get("name", "")))
                url = str(it.get("item", ""))
                slug = url.split("?")[0].rstrip("/")
                slug = slug.split("/")[-1] if slug else ""
                items.append({"name": name, "slug": slug, "url": url})
            return items
    return []


def media_images(page: str) -> list[str]:
    """Ordered, de-duplicated gallery image URLs for the MAIN product ONLY.

    Extracts the main product's RSC flight payload `\"images\":[...]` array
    (whose entries carry both \"id\" and \"url\"), ignoring the related-product
    `{\"url\":...}` arrays emitted later on the page for \"Produits similaires\".
    Falls back to JSON-LD Product.image, then og:image — never a global regex
    over the whole HTML document.
    """
    def _clean_url(u: str) -> str:
        return str(u or "").strip().rstrip("\\").rstrip("'")

    def _dedupe(cands: list[str]) -> list[str]:
        seen: dict[str, tuple[str, int]] = {}
        for u in cands:
            u = _clean_url(u)
            if not u or not re.search(r"\.(?:webp|jpe?g|png)(?:\?|$)", u, re.I):
                continue
            if "/category-icon/" in u:
                continue
            # strip query string only for identity check
            u_no_q = u.split("?")[0]
            base = re.sub(r"_(?:original|sm|md|thumb)(\.\w+)$", r"\1", u_no_q)
            rank = 2 if "_original." in u_no_q else (1 if not re.search(r"_(?:sm|md|thumb)\.", u_no_q) else 0)
            if base not in seen or rank > seen[base][1]:
                seen[base] = (u_no_q, rank)
        return [u for u, _ in seen.values()]

    # 1. Exact main-product RSC gallery array: {\"images\":[{\"id\":...,\"url\":...}, ...]}
    for m in re.finditer(r'\\"images\\":\[', page):
        i = m.end() - 1
        depth = 0
        j = i
        n = len(page)
        in_str = False
        esc_ch = False
        while j < n:
            c = page[j]
            if esc_ch:
                esc_ch = False
                j += 1
                continue
            # Note: quotes inside RSC payload are escaped as \"
            if c == "\\" and j + 1 < n and page[j + 1] == '"':
                in_str = not in_str
                j += 2
                continue
            if c == "\\" and in_str:
                esc_ch = True
                j += 1
                continue
            if not in_str:
                if c == "[":
                    depth += 1
                elif c == "]":
                    depth -= 1
                    if depth == 0:
                        raw = page[i:j + 1].replace('\\"', '"').replace("\\\\", "\\")
                        try:
                            arr = json.loads(raw)
                        except Exception:
                            arr = None
                        if isinstance(arr, list) and arr and isinstance(arr[0], dict) and "id" in arr[0] and arr[0].get("url"):
                            urls = _dedupe([it.get("url", "") for it in arr if isinstance(it, dict) and it.get("url")])
                            if urls:
                                return urls[:20]
                        break
            j += 1

    # 2. Fallback: JSON-LD Product.image (main product only)
    for node in ld_blocks(page):
        if node.get("@type") == "Product" and node.get("image"):
            im = node["image"]
            urls = _dedupe(im if isinstance(im, list) else [im])
            if urls:
                return urls[:20]

    # 3. Fallback: og:image (single primary photo)
    ogs = [html.unescape(m.group(1)) for m in re.finditer(
        r'<meta[^>]*property="og:image"[^>]*content="([^"]+)"', page, re.I)]
    if ogs:
        return _dedupe(ogs)[:20]
    return []


def parse_stock(page: str) -> bool:
    """Accurate stock status from the main product's RSC/JSON-LD payload."""
    m = re.search(r'\\"(?:stockStatus|availability)\\":\\"([A-Z_]+)\\"', page)
    if m:
        return m.group(1) == "IN_STOCK"
    for node in ld_blocks(page):
        if node.get("@type") == "Product":
            offers = node.get("offers")
            if isinstance(offers, dict) and offers.get("availability"):
                return "InStock" in str(offers["availability"])
    return "En stock" in page or "en stock" in page


def visible_text(page: str) -> str:
    page = re.sub(r"<script\b.*?</script>", " ", page, flags=re.S | re.I)
    page = re.sub(r"<style\b.*?</style>", " ", page, flags=re.S | re.I)
    page = re.sub(r"<[^>]+>", "\n", page)
    lines = [html.unescape(x).strip() for x in page.split("\n")]
    lines = [x for x in lines if x]
    out: list[str] = []
    for ln in lines:                      # collapse consecutive duplicates
        if not out or out[-1] != ln:
            out.append(ln)
    return "\n".join(out)


def text_between(text: str, start: str, end: str | None = None, limit: int = 4000) -> str:
    i = text.find(start)
    if i < 0:
        return ""
    seg = text[i + len(start):]
    if end:
        j = seg.find(end)
        if j > 0:
            seg = seg[:j]
    return seg[:limit].strip()


# ---------------------------------------------------------------- sitemap

def parse_sitemap() -> dict[str, list[str]]:
    xml = fetch(f"{BASE}/sitemap.xml")
    urls = re.findall(r"<loc>([^<]+)</loc>", xml)
    buckets: dict[str, list[str]] = {
        "produits": [], "categories": [], "brands": [], "tendances": [], "pages": [],
    }
    for u in urls:
        path = urllib.parse.unquote(u).replace(BASE, "").split("?")[0]
        if path.startswith("/produits/"):
            buckets["produits"].append(path)
        elif path.startswith("/categories/"):
            buckets["categories"].append(path)
        elif path.startswith("/brands/"):
            buckets["brands"].append(path)
        elif path.startswith("/tendances/"):
            buckets["tendances"].append(path)
        elif path and path != "/":
            buckets["pages"].append(path)
    for k in buckets:
        buckets[k] = sorted(set(buckets[k]))
    return buckets


# ---------------------------------------------------------------- products

def parse_specs(page: str) -> list[list[str]]:
    """Technical characteristics of a product page.

    The page renders a CARACTÉRISTIQUE / VALEUR table from its RSC flight
    payload, i.e. the table itself is not in the HTML — only its rows are, as
    escaped JSON: [\\"$\\",\\"tr\\",\\"<id>\\",{…,\\"children\\":[[\\"$\\",\\"td\\",…
    {\\"children\\":\\"<label>\\"}],[…,\\"children\\":\\"<value>\\"]]]}].
    Strings in that payload are escaped one level deeper than the document, so
    a closing quote is literally backslash+quote and \\uXXXX must be decoded.
    Returns [[label, value], …] (empty when the page has no such table).
    """
    pfx = '\\"children\\":\\"'

    def read_str(s: str, i: int) -> tuple[str, int]:
        out: list[str] = []
        i, n = i + 1, len(s)
        while i < n:
            c = s[i]
            if c == "\\":
                nxt = s[i + 1] if i + 1 < n else ""
                if nxt == '"':                       # closes the payload string
                    break
                if nxt == "\\":
                    if s[i + 2:i + 3] == '"':        # \" inside the value
                        out.append('"'); i += 3; continue
                    out.append("\\"); i += 2; continue
                if nxt == "u" and i + 6 <= n:
                    try:
                        out.append(chr(int(s[i + 2:i + 6], 16)))
                    except ValueError:
                        out.append(s[i + 2:i + 6])
                    i += 6; continue
                out.append({"n": "\n", "t": "\t", "r": "\r", "/": "/"}.get(nxt, nxt))
                i += 2; continue
            if c == '"':
                break
            out.append(c); i += 1
        return html.unescape("".join(out)).strip(), i

    def child(page: str, start: int) -> tuple[str | None, int]:
        p = page.find(pfx, start)
        if p == -1:
            return None, start
        return read_str(page, p + len(pfx) - 1)

    anchor = page.find(pfx + "Caractéristique" + '\\"')
    if anchor == -1:
        return []
    tbody = page.find('\\"tbody\\"', anchor)
    if tbody == -1:
        return []
    out: list[list[str]] = []
    pos = tbody
    while len(out) < 40:
        tr = page.find('\\"tr\\"', pos)
        if tr == -1:
            break
        label, e1 = child(page, tr)
        if label is None:
            break
        value, e2 = child(page, e1)
        if value is None:
            break
        nxt = page.find('\\"tr\\"', tr + 4)
        if nxt != -1 and nxt < e2:          # ran past this row → table ended
            break
        if '\\"thead\\"' in page[tr:tr + 400]:
            break
        if label not in ("Caractéristique", "Caractéristiques"):
            out.append([label, value])
        pos = e2
    return out


def _extract_variant_groups(page: str) -> list | None:
    """Read the product's `variantGroups` array from the embedded RSC payload.

    The page ships every option group (dropdown, pill, colour chips, buttons)
    as escaped JSON next to the rendered HTML; reading it keeps groups that
    are not rendered as <select> elements.
    """
    for marker in (r'variantGroups\":[', 'variantGroups":['):
        i = page.find(marker)
        if i == -1:
            continue
        start = i + len(marker) - 1
        depth = 0
        j = start
        while j < len(page):
            ch = page[j]
            if ch == "[":
                depth += 1
            elif ch == "]":
                depth -= 1
                if depth == 0:
                    break
            j += 1
        raw = page[start:j + 1]
        if marker.startswith("variantGroups\\"):
            raw = raw.replace("\\\\", "\x00").replace('\\"', '"').replace("\x00", "\\")
        try:
            data = json.loads(raw)
        except (TypeError, ValueError):
            continue
        if isinstance(data, list):
            return data
    return None


def parse_variants(page: str) -> dict[str, list[str]]:
    """Variant option lists of a product page (Couleur, Largeur, …).

    Reads every active group from the embedded `variantGroups` payload
    (dropdown, pill, colour swatch and button pickers alike). Falls back to
    <select aria-label="<group>"> elements when that payload is absent.
    Returns {group: [value, …]}.
    """
    out: dict[str, list[str]] = {}
    groups = _extract_variant_groups(page)
    if groups is not None:
        for g in groups:
            if not isinstance(g, dict) or g.get("isActive") is False:
                continue
            group = re.sub(r"\s+", " ", str(g.get("name") or "").strip())
            if not group:
                continue
            vals = []
            for v in g.get("values") or []:
                if not isinstance(v, dict) or v.get("isActive") is False:
                    continue
                val = re.sub(r"\s+", " ", str(v.get("label") or v.get("value") or "").strip())
                if val and val not in vals:
                    vals.append(val)
            if vals:
                out[group] = vals
        if out:
            return out
    for m in re.finditer(r'<select aria-label="([^"]+)"[^>]*>(.*?)</select>',
                         page, re.S):
        group = strip_tags(m.group(1)).strip()
        if not group:
            continue
        vals = []
        for o in re.finditer(r'<option[^>]*value="([^"]*)"[^>]*>(.*?)</option>',
                             m.group(2), re.S):
            if not o.group(1):            # placeholder: "Sélectionner couleur…"
                continue
            v = strip_tags(o.group(2)).strip()
            if v and v not in vals:
                vals.append(v)
        if vals:
            out[group] = vals
    return out


def parse_product(path: str, page: str) -> dict | None:
    prod = next((n for n in ld_blocks(page) if n.get("@type") == "Product"), None)
    if not prod:
        return None
    crumb = breadcrumb_of(page)
    cat_names = [c["name"] for c in crumb[1:-1]]          # drop "Accueil" & product
    cat_slugs = [c["slug"] for c in crumb[1:-1]]
    images = media_images(page)
    text = visible_text(page)
    stock = parse_stock(page)
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    name = strip_tags(str(prod.get("name", ""))) or (strip_tags(h1.group(1)) if h1 else "")
    desc = strip_tags(str(prod.get("description", ""))) or meta_desc(page)
    brand = ""
    b = prod.get("brand")
    if isinstance(b, dict):
        brand = str(b.get("name", "")).strip()
    elif isinstance(b, str):
        brand = b.strip()
    sku = str(prod.get("sku", "")).strip()
    # short attributes (chips like "Largeur", "Finition")
    attrs = []
    for m in re.finditer(r'aria-label="(Largeur|Finition|Coloris|Épaisseur|Matière|Format)"', page):
        if m.group(1) not in attrs:
            attrs.append(m.group(1))
    # related products shown on the page
    related = []
    for m in re.finditer(r'href="/produits/([a-z0-9\-]+)"', page):
        s = m.group(1)
        if s != path.split("/")[-1] and s not in related:
            related.append(s)
    return {
        "slug": path.split("/")[-1],
        "name": name,
        "brand": brand,
        "sku": sku,
        "category": cat_names[-1] if cat_names else str(prod.get("category", "")).strip(),
        "categorySlug": cat_slugs[-1] if cat_slugs else "",
        "path": cat_names,                     # breadcrumb labels (for filters)
        "pathSlugs": cat_slugs,
        "description": desc,
        "images": images[:20],
        "stock": stock,
        "attributes": attrs,
        "specs": parse_specs(page),
        "variants": parse_variants(page),
        "related": related[:8],
        "url": BASE + path,
    }


# ---------------------------------------------------------------- categories

def parse_category(path: str, page: str) -> dict:
    crumb = breadcrumb_of(page)
    names = [c["name"] for c in crumb]
    self_slug = path.split("/")[-1]
    # only /categories/ entries form the category ancestry
    cat_items = [c for c in crumb if "/categories/" in c.get("url", "")]
    parent = cat_items[-2]["slug"] if len(cat_items) >= 2 else ""
    level = max(0, len(cat_items) - 1)
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    name = strip_tags(h1.group(1)) if h1 else (cat_items[-1]["name"] if cat_items else self_slug)
    # product links + pagination fallback
    prods = sorted(set(re.findall(r'href="/produits/([a-z0-9\-]+)"', page)))
    count = len(prods)
    item_list = next((n for n in ld_blocks(page) if n.get("@type") == "ItemList"), None)
    declared = int(item_list.get("numberOfItems", 0) or 0) if item_list else 0
    page_no = 2
    while declared > count and page_no <= 12:
        more = fetch(f"{BASE}{path}?page={page_no}")
        if not more:
            break
        extra = set(re.findall(r'href="/produits/([a-z0-9\-]+)"', more))
        new = extra - set(prods)
        if not new:
            break
        prods = sorted(set(prods) | extra)
        count = len(prods)
        page_no += 1
    return {
        "slug": self_slug,
        "name": name,
        "parent": parent,
        "description": meta_desc(page),
        "products": prods,
        "count": count,
        "level": level,
    }


def parse_brand(path: str, page: str) -> dict:
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    return {
        "slug": path.split("/")[-1],
        "name": strip_tags(h1.group(1)) if h1 else path.split("/")[-1].upper(),
        "description": meta_desc(page),
        "products": sorted(set(re.findall(r'href="/produits/([a-z0-9\-]+)"', page))),
    }


# ---------------------------------------------------------------- content pages

def parse_home(page: str) -> dict:
    text = visible_text(page)
    tagline = ""
    m = re.search(r"Spécialiste de référence[^.\n]*\.", text)
    if m:
        tagline = m.group(0).strip()
    # "Pourquoi FORBEST ?" block: numbered 01..05 items
    why_raw = text_between(text, "Pourquoi FORBEST ?", "FORBEST, votre partenaire")
    why: list[dict] = []
    lines = [x.strip() for x in why_raw.split("\n") if x.strip()]
    i = 0
    while i < len(lines):
        if re.fullmatch(r"\d{2}", lines[i]):
            num = lines[i]
            title = lines[i + 1] if i + 1 < len(lines) else ""
            body = []
            j = i + 2
            while j < len(lines) and not re.fullmatch(r"\d{2}", lines[j]):
                body.append(lines[j])
                j += 1
            if title and not title.isdigit():
                why.append({"n": num, "title": title, "text": " ".join(body).strip()})
            i = j
        else:
            i += 1
    # sale products: "NAME\n-N%"
    sales: list[dict] = []
    for m in re.finditer(r"\n([^\n]{4,80})\n-(\d{1,2})%", text):
        sales.append({"name": m.group(1).strip(), "off": int(m.group(2))})
    # category cards: h3 name + following description
    cards = []
    for m in re.finditer(
        r'<h3 class="[^"]*text-(?:xs|sm) font-bold[^"]*">([^<]+)</h3>\s*'
        r'(?:<div[^>]*>|<p[^>]*>)\s*<p[^>]*>(.*?)</p>',
        page, re.S):
        cards.append({"name": html.unescape(m.group(1)).strip(), "text": strip_tags(m.group(2))})
    # newsletter / offers copy
    offers_copy = text_between(text, "OFFRES &", "NOS CATÉGORIES", 1200)
    brands = sorted(set(re.findall(r'/brands/([a-z0-9\-]+)', page)))
    phones = sorted(set(re.findall(r"\+212[\d ]{9,14}", text)))
    emails = sorted(set(re.findall(r"[\w.+-]+@[\w.-]+\.\w+", text)))
    addresses = [ln for ln in text.split("\n") if re.search(r"\b(Salé|Tanger)\b", ln) and re.search(r"\d", ln)]
    wa = sorted(set(re.findall(r"wa\.me/(\d{9,15})", page)))
    socials = sorted(set(re.findall(r'https://(?:www\.)?(?:facebook|instagram|linkedin)\.com/[^"\s<>]+', page)))
    # category icons: <a aria-label="Voir la catégorie NAME"> … <img src="/images/category/…svg">
    icons: dict[str, str] = {}
    for m in re.finditer(r'aria-label="Voir la catégorie ([^"]+)"(.*?)</a>', page, re.S):
        name = html.unescape(m.group(1)).strip()
        svg = re.search(r'src="(/images/category/[^"]+\.svg)"', m.group(2))
        if svg:
            icons[name] = BASE + svg.group(1)
    return {
        "tagline": tagline,
        "why": why[:6],
        "sales": sales[:12],
        "categoryCards": cards,
        "offersCopy": offers_copy,
        "categoryIcons": icons,
        "brands": brands,
        "phones": phones,
        "emails": emails,
        "addresses": addresses[:4],
        "whatsappLinks": wa,
        "socials": socials,
        "title": page_title(page),
    }


def parse_faq(page: str) -> list[dict]:
    for node in ld_blocks(page):
        if node.get("@type") == "FAQPage":
            out = []
            for q in node.get("mainEntity", []):
                out.append({
                    "q": strip_tags(str(q.get("name", ""))),
                    "a": strip_tags(str(q.get("acceptedAnswer", {}).get("text", ""))),
                })
            if out:
                return out
    # fallback: <details><summary>
    out = []
    for m in re.finditer(r"<summary[^>]*>(.*?)</summary>\s*(.*?)</details>", page, re.S | re.I):
        q, a = strip_tags(m.group(1)), strip_tags(m.group(2))
        if q and a:
            out.append({"q": q, "a": a})
    if out:
        return out
    # fallback: h3 + paragraph pairs
    text = visible_text(page)
    lines = text.split("\n")
    for i, ln in enumerate(lines):
        if ln.endswith("?") and i + 1 < len(lines):
            out.append({"q": ln, "a": lines[i + 1]})
    return out


def parse_article(path: str, page: str) -> dict:
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    body = visible_text(page)
    title = strip_tags(h1.group(1)) if h1 else page_title(page)
    # paragraphs after the title until the footer menu
    start = body.find(title)
    seg = body[start + len(title):] if start >= 0 else body
    stop = seg.find("MENU DU SITE")
    if stop > 0:
        seg = seg[:stop]
    paras = [p for p in seg.split("\n") if len(p) > 60][:40]
    date = ""
    m = re.search(r'"datePublished"\s*:\s*"([^"]+)"', page)
    if m:
        date = m.group(1)[:10]
    return {"slug": path.split("/")[-1], "title": title, "date": date,
            "excerpt": meta_desc(page), "paragraphs": paras}


def parse_catalogues(page: str) -> list[dict]:
    pdfs = re.findall(r'href="([^"]+\.pdf[^"]*)"[^>]*>(.*?)</a>', page, re.S | re.I)
    out = []
    seen = set()
    for href, label in pdfs:
        href = urllib.parse.urljoin(BASE, href).rstrip("\\").rstrip('"')
        if href in seen:
            continue
        seen.add(href)
        name = strip_tags(label).rstrip("\\").strip() or href.split("/")[-1]
        out.append({"url": href, "name": name})
    if not out:
        # cards with title + link inside
        for m in re.finditer(r'"(https?://[^"]+\.pdf[^"]*)"', page):
            u = m.group(1).rstrip("\\")
            if u not in seen:
                seen.add(u)
                out.append({"url": u, "name": u.split("/")[-1]})
    return out


def parse_contact(page: str) -> dict:
    text = visible_text(page)
    return {
        "phones": sorted(set(re.findall(r"\+212[\d ]{9,14}", text))),
        "emails": sorted(set(re.findall(r"[\w.+-]+@[\w.-]+\.\w+", text))),
        "addresses": [ln for ln in text.split("\n") if re.search(r"\d", ln) and re.search(r"(Av\.|Avenue|Rue|Lot|Hay|Bd)", ln, re.I)][:6],
        "whatsapp": sorted(set(re.findall(r"wa\.me/(\d{9,15})", page))),
    }


def parse_about(page: str) -> dict:
    text = visible_text(page)
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
    title = strip_tags(h1.group(1)) if h1 else "À propos"
    start = text.find(title)
    seg = text[start + len(title):] if start >= 0 else text
    stop = seg.find("MENU DU SITE")
    if stop > 0:
        seg = seg[:stop]
    paras = [p for p in seg.split("\n") if len(p) > 50][:30]
    return {"title": title, "excerpt": meta_desc(page), "paragraphs": paras}


# ---------------------------------------------------------------- main

def homepage_tabs(page: str) -> dict[str, str]:
    """Featured-products tabs embedded in the homepage RSC payload.
    Returns {slug: tab}; tab 'top-ventes' = the products professionals
    buy most (used to curate what shows first everywhere)."""
    i = page.find("featured_products")
    if i < 0:
        return {}
    win = page[i:i + 400000]
    pat = re.compile(r'\\"slug\\":\\"([\w-]+)\\"(?:(?!\\"slug\\").)*?\\"tab\\":\\"([\w-]+)\\"', re.S)
    out: dict[str, str] = {}
    for m in pat.finditer(win):
        out[m.group(1)] = m.group(2)
    return out


def image_hygiene(products):
    """Cards must never look like they show another product's photo.

    The source catalog reuses photos across items (and lists literal
    duplicates with '-copie' slugs). Two passes:
      1) drop a product when another product has the same normalized
         name AND they share imagery (same item listed twice);
      2) promote the most-unique image to position 0, so the card a
         visitor sees carries a photo nobody else uses when possible.
    Returns the cleaned list (same dicts, reordered images).
    """
    def img_key(u):
        return re.sub(r"_(original|sm|md|thumb)(\.\w+)?$", "", u.split("/")[-1])

    def norm_name(s):
        s = re.sub(r"[^\w\s]", " ", (s or "").lower(), flags=re.UNICODE)
        return re.sub(r"\s+", " ", s).strip()

    # --- pass 1: identical name + shared imagery = duplicate listing ---
    by_name, dropped = {}, set()
    for p in products:
        key = norm_name(p.get("name", ""))
        if not key:
            continue
        prev = by_name.get(key)
        if prev is None:
            by_name[key] = p
            continue
        sa = {img_key(u) for u in prev.get("images", [])}
        sb = {img_key(u) for u in p.get("images", [])}
        if sa & sb:                       # same photos → same product
            keep, lose = (prev, p) if len(sa) >= len(sb) else (p, prev)
            dropped.add(lose["slug"])
            by_name[key] = keep
    if dropped:
        products = [p for p in products if p["slug"] not in dropped]

    # --- pass 2: unique image first ---
    owner = {}
    for p in products:
        for u in p.get("images", []):
            owner.setdefault(img_key(u), set()).add(p["slug"])
    for p in products:
        imgs = p.get("images") or []
        if len(imgs) < 2:
            continue
        if len(owner[img_key(imgs[0])]) == 1:
            continue
        best_i, best_n = None, None
        for i, u in enumerate(imgs):
            n = len(owner[img_key(u)])
            if n == 1:
                best_i, best_n = i, 1
                break
            if best_n is None or n < best_n:
                best_i, best_n = i, n
        if best_i:
            p["images"] = [imgs[best_i]] + imgs[:best_i] + imgs[best_i + 1:]
    return products, dropped


# ------------------------------------------------- derived data payloads
# Browsers never need the marketing copy to draw a listing grid, and a
# product page only needs its own record. catalog.json stays the full
# index; two derived sets are emitted next to it and kept in sync by every
# code path that rewrites catalog.json (full sync + the partial modes).

LITE_DROP_FIELDS = ("description", "specs", "attributes", "url")


def lite_product(p: dict) -> dict:
    return {k: v for k, v in p.items() if k not in LITE_DROP_FIELDS}


def build_lite_catalog(catalog: dict) -> dict:
    return {**catalog, "products": [lite_product(p) for p in catalog["products"]]}


def _category_trees(catalog: dict) -> dict[str, set[str]]:
    kids: dict[str, list[str]] = {}
    for c in catalog["categories"]:
        kids.setdefault(c.get("parent") or "", []).append(c["slug"])

    def tree(root: str) -> set[str]:
        out: set[str] = set()
        stack = [root]
        while stack:
            s = stack.pop()
            if s in out:
                continue
            out.add(s)
            stack.extend(kids.get(s, []))
        return out

    return {c["slug"]: tree(c["slug"]) for c in catalog["categories"]}


def build_product_bundles(catalog: dict) -> dict[str, dict]:
    """One bundle per product page: the full product record plus up to 8
    related cards. Related slugs come first; below 4, the rest is filled
    from the same category subtree (the rule product.js used to compute
    client-side from the full catalog)."""
    products = catalog["products"]
    lite = {p["slug"]: lite_product(p) for p in products}
    trees = _category_trees(catalog)
    bundles: dict[str, dict] = {}
    for p in products:
        chosen: list[str] = []
        for s in p.get("related") or []:
            if s in lite and s != p["slug"] and s not in chosen:
                chosen.append(s)
        chosen = chosen[:8]
        if len(chosen) < 4:
            tree = trees.get(p.get("categorySlug", ""), {p.get("categorySlug", "")})
            seen = set(chosen) | {p["slug"]}
            for q in products:
                if len(chosen) >= 8:
                    break
                if q["categorySlug"] in tree and q["slug"] not in seen:
                    chosen.append(q["slug"])
                    seen.add(q["slug"])
        bundles[p["slug"]] = {"product": p, "related": [lite[s] for s in chosen[:8]]}
    return bundles


def write_derived_catalog(catalog: dict, log=None) -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    lite = build_lite_catalog(catalog)
    new = json.dumps(lite, ensure_ascii=False, separators=(",", ":"))
    dest = DATA / "catalog.lite.json"
    old = dest.read_text(encoding="utf-8") if dest.exists() else ""
    dest.write_text(new, encoding="utf-8")
    if log:
        log(f"   catalog.lite.json: {len(new):,} bytes"
            + (" (changed)" if new != old else " (unchanged)"))
    bundles = build_product_bundles(catalog)
    pdir = DATA / "p"
    pdir.mkdir(parents=True, exist_ok=True)
    changed = 0
    for slug, bundle in bundles.items():
        f = pdir / f"{slug}.json"
        payload = json.dumps(bundle, ensure_ascii=False, separators=(",", ":"))
        if not f.exists() or f.read_text(encoding="utf-8") != payload:
            f.write_text(payload, encoding="utf-8")
            changed += 1
    removed = 0
    for f in pdir.glob("*.json"):
        if f.stem not in bundles:
            f.unlink()
            removed += 1
    if log:
        log(f"   p/<slug>.json: {len(bundles)} files ({changed} changed"
            + (f", {removed} removed" if removed else "") + ")")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--quiet", action="store_true")
    ap.add_argument("--images-only", action="store_true",
                    help="retry/complete the local image mirror, then exit")
    ap.add_argument("--specs-only", action="store_true",
                    help="fetch product pages and merge their technical "
                         "characteristics and variant options (colours, "
                         "widths, …) into the existing catalog, then exit")
    ap.add_argument("--clean-media", action="store_true",
                    help="re-fetch product pages and replace images with ONLY "
                         "each product's own gallery (no related-product leaks), "
                         "update stock status, scrub raw SKUs, and prune broken "
                         "related slugs")
    a = ap.parse_args()
    q = a.quiet
    t0 = time.time()

    def log(msg: str) -> None:
        if not q:
            print(msg, flush=True)

    if a.clean_media:
        import shutil as _shutil
        import subprocess as _sp
        src = DATA / "catalog.json"
        if not src.exists():
            print("ERROR: run a full sync first", file=sys.stderr)
            return 1
        cat = json.loads(src.read_text(encoding="utf-8"))
        log("clean-media: fetching exact main-product galleries + stock")

        def _fast_fetch(url: str) -> str:
            if _shutil.which("curl"):
                try:
                    res = _sp.run(
                        ["curl", "-4", "-sSL", "--max-time", "20", "-A", UA, url],
                        capture_output=True, timeout=25,
                    )
                    if res.returncode == 0 and res.stdout:
                        return res.stdout.decode("utf-8", "replace")
                except Exception:
                    pass
            return fetch(url)

        urls = [f"{BASE}/produits/{p['slug']}" for p in cat["products"]]
        pages: dict[str, str] = {}
        with ThreadPoolExecutor(max_workers=12) as pool:
            futs = {pool.submit(_fast_fetch, u): u for u in urls}
            done = 0
            for fut in as_completed(futs):
                u = futs[fut]
                body = fut.result()
                if body:
                    pages[u] = body
                done += 1
                if not q and done % 50 == 0:
                    log(f"   fetched {done}/{len(urls)}")

        changed_imgs = missed = fixed_sku = fixed_stock = pruned_rel = 0
        valid_slugs = {p["slug"] for p in cat["products"]}
        for p in cat["products"]:
            old_sku = p.get("sku", "")
            if old_sku:
                new_sku = re.sub(r"(?:-COPY(?:-\d+)?)+$", "",
                                 re.sub(r"^FB(\d{2}-)", r"NP-\1", old_sku, flags=re.I),
                                 flags=re.I).strip()
                if new_sku != old_sku:
                    p["sku"] = new_sku
                    fixed_sku += 1
            if p.get("related"):
                clean_rel = [r for r in p["related"] if r in valid_slugs and r != p["slug"]]
                pruned_rel += len(p["related"]) - len(clean_rel)
                p["related"] = clean_rel
            page = pages.get(f"{BASE}/produits/{p['slug']}", "")
            if not page:
                missed += 1
                continue
            exact_imgs = media_images(page)
            if exact_imgs:
                if len(exact_imgs) != len(p.get("images", [])):
                    changed_imgs += 1
                p["images"] = exact_imgs
            new_stock = parse_stock(page)
            if new_stock != p.get("stock"):
                p["stock"] = new_stock
                fixed_stock += 1

        mirror_images(cat["products"], log)
        src.write_text(json.dumps(cat, ensure_ascii=False, separators=(",", ":")),
                       encoding="utf-8")
        write_derived_catalog(cat, log)
        log(f"   updated galleries={changed_imgs}, stock={fixed_stock}, "
            f"skus={fixed_sku}, pruned_related={pruned_rel}, missed={missed}")
        log(f"done in {time.time() - t0:.0f}s")
        return 0

    if a.specs_only:
        src = DATA / "catalog.json"
        if not src.exists():
            print("ERROR: run a full sync first", file=sys.stderr)
            return 1
        cat = json.loads(src.read_text(encoding="utf-8"))
        log("specs only")

        def src_url(slug: str) -> str:
            return f"{BASE}/produits/{slug}"

        pages = fetch_many([src_url(p["slug"]) for p in cat["products"]],
                           "product specs", q)
        filled = empty = missed = with_var = 0
        for p in cat["products"]:
            page = pages.get(src_url(p["slug"]), "")
            if not page:
                missed += 1
                continue
            p["specs"] = parse_specs(page)
            p["variants"] = parse_variants(page)
            if p["specs"]:
                filled += 1
            else:
                empty += 1
            if p["variants"]:
                with_var += 1
        src.write_text(json.dumps(cat, ensure_ascii=False, separators=(",", ":")),
                       encoding="utf-8")
        write_derived_catalog(cat, log)
        log(f"   {filled} products with characteristics, {empty} without, "
            f"{with_var} with variant options, {missed} page(s) not fetched")
        log(f"done in {time.time() - t0:.0f}s")
        return 0

    if a.images_only:
        src = DATA / "catalog.json"
        if not src.exists():
            print("ERROR: run a full sync first", file=sys.stderr)
            return 1
        cat = json.loads(src.read_text(encoding="utf-8"))
        log("image mirror only")
        mirror_images(cat["products"], log)
        src.write_text(json.dumps(cat, ensure_ascii=False, separators=(",", ":")),
                       encoding="utf-8")
        write_derived_catalog(cat, log)
        log(f"done in {time.time() - t0:.0f}s")
        return 0

    log("1/6 sitemap")
    sm = parse_sitemap()
    log(f"   {len(sm['produits'])} products, {len(sm['categories'])} categories, "
         f"{len(sm['brands'])} brands, {len(sm['tendances'])} articles")

    log("2/6 product pages")
    prod_pages = fetch_many([BASE + p for p in sm["produits"]], "products", q)
    products = []
    for path in sm["produits"]:
        page = prod_pages.get(BASE + path, "")
        if not page:
            continue
        parsed = parse_product(path, page)
        if parsed:
            products.append(parsed)
    log(f"   parsed {len(products)} products")

    log("3/6 category pages")
    cat_pages = fetch_many([BASE + p for p in sm["categories"]], "categories", q)
    categories = [parse_category(p, cat_pages[BASE + p]) for p in sm["categories"] if BASE + p in cat_pages]
    log(f"   parsed {len(categories)} categories")

    log("4/6 brands + articles")
    brand_pages = fetch_many([BASE + p for p in sm["brands"]], "brands", q)
    brands = [parse_brand(p, brand_pages[BASE + p]) for p in sm["brands"] if BASE + p in brand_pages]
    art_pages = fetch_many([BASE + p for p in sm["tendances"]], "articles", q)
    articles = [parse_article(p, art_pages[BASE + p]) for p in sm["tendances"] if BASE + p in art_pages]

    # brand pages list their products — backfill p.brand where empty
    _bmap = {}
    for b in brands:
        for s in b.get("products", []):
            _bmap.setdefault(s, b["name"])
    for p in products:
        if not p.get("brand") and p["slug"] in _bmap:
            p["brand"] = _bmap[p["slug"]]

    log("5/6 static content")
    static_paths = sorted(set(sm["pages"]) | {"/", "/faq", "/a-propos", "/contact", "/catalogues", "/produits", "/brands"})
    static_pages = fetch_many([BASE + p for p in static_paths], "static pages", q)

    home = parse_home(static_pages.get(BASE + "/", ""))
    faq = parse_faq(static_pages.get(BASE + "/faq", ""))
    about = parse_about(static_pages.get(BASE + "/a-propos", ""))
    contact = parse_contact(static_pages.get(BASE + "/contact", ""))
    catalogues = parse_catalogues(static_pages.get(BASE + "/catalogues", ""))

    # map homepage sale names -> product slugs (normalized match)
    def norm(s: str) -> str:
        s = s.lower()
        s = re.sub(r"[®™'\"]", "", s)
        s = re.sub(r"[^a-z0-9]+", " ", s)
        return " ".join(s.split())

    by_norm = {norm(p["name"]): p["slug"] for p in products}
    for s in home.get("sales", []):
        n = norm(s["name"])
        s["slug"] = by_norm.get(n, "")
        if not s["slug"]:
            for k, v in by_norm.items():
                if n in k or k in n:
                    s["slug"] = v
                    break
    home["sales"] = [s for s in home.get("sales", []) if s.get("slug")]

    # curated importance: homepage featured tabs ('top-ventes' = what
    # sign shops buy most) + current offers → pinned first everywhere
    tabs = homepage_tabs(static_pages.get(BASE + "/", ""))
    sales_slugs = {s["slug"] for s in home.get("sales", [])}
    for p in products:
        tab = tabs.get(p["slug"], "")
        p["important"] = bool(tab) or p["slug"] in sales_slugs
        p["rank"] = 0 if tab == "top-ventes" else (1 if tab else (2 if p["slug"] in sales_slugs else 3))
    n_top = sum(1 for p in products if p.get("rank") == 0)
    log(f"   {sum(1 for p in products if p['important'])} curated important "
         f"({n_top} top-ventes)")

    # attach official category icons to top-level categories
    icons = home.get("categoryIcons", {})
    icon_dir = ROOT / "assets" / "img" / "cat"
    icon_dir.mkdir(parents=True, exist_ok=True)
    for c in categories:
        if not c["parent"]:
            url = icons.get(c["name"], "")
            slug = c["slug"]
            local = f"assets/img/cat/{slug}.svg"
            if url:
                # download locally: the source sets Cross-Origin-Resource-Policy,
                # so hotlinking the SVG in <img> would be blocked by browsers
                svg = fetch(url)
                if svg and "<svg" in svg:
                    # recolour: source icons ship in the supplier's corporate
                    # blue — this site uses its own palette
                    svg = re.sub(r"#064b7d", "#ef8c00", svg, flags=re.I)
                    (icon_dir / f"{slug}.svg").write_text(svg, encoding="utf-8")
                    c["icon"] = local
                    continue
            c["icon"] = local if (icon_dir / f"{slug}.svg").exists() else ""

    # ---------------------------------------------------------------
    # Client-facing hygiene: the site is the broker's OWN brand.
    # Strip everything that would identify the supplier or let a
    # client contact them directly: name, phones, emails, addresses,
    # socials, wa.me links, source URLs. The brand name itself is
    # emitted as a {{BRAND}} token that api.js replaces with the
    # live brand from config.js (so a rename never needs a re-sync).
    # ---------------------------------------------------------------
    BRAND_TOKEN = "{{BRAND}}"
    URL_KEYS = {"images", "icon", "url", "pdf", "link", "src", "href"}
    DROP_KEYS = {"phones", "emails", "addresses", "wa", "socials",
                 "catalogues", "source", "contact", "categoryIcons"}
    PHONES = re.compile(r"\+212[\d\s().-]{7,}\d|(?<!\d)0[5-7](?:[\s.-]?\d{2}){4}(?!\d)")
    # pictographic emoji are banned site-wide (AGENTS §3) — strip them from data too
    EMOJI = re.compile("[\U0001F000-\U0001FAFF\U0001FA70-\U0001FAFF☀-➿⬀-⯿️]")
    EMAILS = re.compile(r"[\w.+-]+@[\w.-]+\.\w{2,}")
    WA_LINK = re.compile(r"https?://(?:www\.)?(?:wa\.me|api\.whatsapp\.com)/\S*", re.I)
    SOCIAL = re.compile(r"https?://(?:www\.)?(?:facebook|instagram|linkedin|youtube|tiktok)\.com/\S*", re.I)
    SRC_URL = re.compile(r"https?://(?:[\w-]+\.)?forbest\.ma/\S*", re.I)
    SRC_WORD = re.compile(r"\bFORBEST\b|\bForbest\b|\bforbest\b")

    def scrub(s: str) -> str:
        s = SRC_URL.sub("", s)      # supplier links first (else → token)
        s = WA_LINK.sub("", s)
        s = SOCIAL.sub("", s)
        s = SRC_WORD.sub(BRAND_TOKEN, s)
        s = PHONES.sub("", s)
        s = EMAILS.sub("", s)
        s = EMOJI.sub("", s)        # no pictographs in client-visible data
        s = re.sub(r"\bdepuis nos plateformes\s+à\s+Salé(?:\s+et\s+Tanger)?", "partout au Maroc", s)
        s = re.sub(r"\bSalé(?:\s+et\s+Tanger)?\b|\bTanger\b", "", s)
        s = re.sub(r"[ \t]{2,}", " ", s)
        s = re.sub(r"\s+([.,;:])", r"\1", s)
        return s.strip()

    def walk(node, key=""):
        if isinstance(node, dict):
            return {k: walk(v, k) for k, v in node.items() if k not in DROP_KEYS}
        if isinstance(node, list):
            return [walk(v, key) for v in node]
        if isinstance(node, str):
            return node if key in URL_KEYS else scrub(node)
        return node

    # product/category/brand links point at OUR pages, never the source;
    # rewrite supplier SKU prefix (FB26-) and strip raw -COPY suffixes
    for p in products:
        p["url"] = f"product.html?slug={p['slug']}"
        if p.get("sku"):
            p["sku"] = re.sub(r"(?:-COPY(?:-\d+)?)+$", "",
                              re.sub(r"^FB(\d{2}-)", r"NP-\1", p["sku"], flags=re.I),
                              flags=re.I).strip()
    for c in categories:
        if "url" in c:
            c["url"] = f"category.html?slug={c['slug']}"
    for b in brands:
        if "url" in b:
            b["url"] = f"products.html?brand={b['slug']}"

    home.pop("categoryIcons", None)

    # product photography is mirrored locally (no third-party host in the
    # published site) before the data is serialised
    products, dropped_slugs = image_hygiene(products)
    if dropped_slugs:
        log(f"   dropped {len(dropped_slugs)} duplicate product(s): "
            f"{', '.join(sorted(dropped_slugs))}")
    mirror_images(products, log)

    content = walk({
        "home": home,
        "faq": faq,
        "about": about,
        "articles": articles,
        "syncedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    })

    catalog = walk({
        "categories": sorted(categories, key=lambda c: (c["level"], c["name"].lower())),
        "brands": sorted(brands, key=lambda b: b["name"].lower()),
        "products": sorted(products, key=lambda p: p["name"].lower()),
        "syncedAt": content["syncedAt"],
    })

    log("6/6 writing JSON")
    DATA.mkdir(parents=True, exist_ok=True)
    for name, obj in (("catalog.json", catalog), ("content.json", content)):
        dest = DATA / name
        new = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        old = dest.read_text(encoding="utf-8") if dest.exists() else ""
        dest.write_text(new, encoding="utf-8")
        log(f"   {name}: {len(new):,} bytes" + (" (changed)" if new != old else " (unchanged)"))
    write_derived_catalog(catalog, log)

    # sitemap: static pages + every product & category URL (SEO)
    SITE = "https://nova-pub.github.io/web"   # ← tools/set_site_url.sh rewrites this
    today = time.strftime("%Y-%m-%d")
    urls = [
        ("", "daily", "1.0"),
        ("products.html", "daily", "0.9"),
        ("finder.html", "weekly", "0.8"),
        ("quote.html", "weekly", "0.8"),
        ("contact.html", "monthly", "0.7"),
        ("faq.html", "weekly", "0.6"),
        ("about.html", "monthly", "0.5"),
        ("catalogues.html", "weekly", "0.7"),
        ("tendances.html", "weekly", "0.6"),
    ] + [(f"product.html?slug={p['slug']}", "daily", "0.8") for p in products] \
      + [(f"category.html?slug={c['slug']}", "weekly", "0.6") for c in categories]
    smap = ['<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for path, freq, pri in urls:
        smap.append(f"  <url><loc>{SITE}/{path}</loc><lastmod>{today}</lastmod>"
                    f"<changefreq>{freq}</changefreq><priority>{pri}</priority></url>")
    smap.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(smap) + "\n", encoding="utf-8")
    log(f"   sitemap.xml: {len(urls)} urls")

    log(f"done in {time.time() - t0:.0f}s")
    if not products:
        print("ERROR: no products parsed — refusing to publish an empty catalog", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

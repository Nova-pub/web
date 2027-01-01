#!/usr/bin/env python3
"""check_site.py — structural + broker-leak lint for every page.

  python3 tools/check_site.py

Fails (exit 1) on: missing SEO tags, broken JSON-LD, supplier traces
(name / phones / addresses / socials / source URLs) in anything a
browser can load, or typed list numbering in the markup.
"""
import json
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BRAND = "NOVAPUB"

SUPPLIER_WORD = re.compile(r"\bforbest\b", re.I)
PHONE = re.compile(r"\+212[\d\s().-]{7,}\d|(?<!\d)0[5-7](?:[\s.-]?\d{2}){4}(?!\d)")
EMAIL = re.compile(r"[\w.+-]+@[\w.-]+\.\w{2,}(?!.*\.(?:webp|jpg|jpeg|png|svg))")
# sharer endpoints and ?text= links are ours, not a third party
SOCIAL = re.compile(r"https?://(?:www\.)?(?:facebook\.com/(?!sharer)|instagram\.com/|linkedin\.com/|youtube\.com/|tiktok\.com/)\S*", re.I)
WA_THIRD = re.compile(r"wa\.me/(?!212768533129)\d{8,}|api\.whatsapp\.com/(?:phone=(?!212768533129)\d|\?text=)", re.I)
MY_OWN_WA = re.compile(r"212768533129|212[\s.-]?768[\s.-]?533[\s.-]?129")
MY_OWN_EMAIL = re.compile(r"novapub\.ma@gmail\.com", re.I)
MY_OWN_IG = re.compile(
    r"https?://(?:www\.)?instagram\.com/nova_pub\.ma/?(?:\?[^\s\"'<>]*)?", re.I)
CITY = re.compile(r"\bSalé\b|\bTanger\b|(?<![\u0621-\u064A])سلا(?![\u0621-\u064A])|(?<![\u0621-\u064A])طنجة(?![\u0621-\u064A])", re.I)
SUPPLIER_SKU = re.compile(r"\bFB26-\d+|\bNP-26-\d+-COPY\b", re.I)
# pictographic emoji are banned everywhere client-visible (typographic
# glyphs like → ← ✕ ✓ ● are fine and fall outside these ranges)
EMOJI = re.compile(r"[\U0001F000-\U0001FAFF\u2600-\u26FF\u2700-\u27BF]")
EMOJI_OK = set("✓✕")

problems: list[str] = []


def fail(msg: str) -> None:
    problems.append(msg)


def check_page(path: Path) -> None:
    html = path.read_text(encoding="utf-8", errors="replace")
    name = path.name

    if not html.lower().startswith("<!doctype html>"):
        fail(f"{name}: missing doctype")
    if html.count("<h1") > 1:
        fail(f"{name}: {html.count('<h1')} <h1> tags")
    if "<title>" not in html or re.search(r"<title>\s*</title>", html):
        fail(f"{name}: missing <title>")
    if 'name="description"' not in html:
        fail(f"{name}: missing meta description")
    if 'rel="canonical"' not in html:
        fail(f"{name}: missing canonical")
    if 'property="og:image"' not in html:
        fail(f"{name}: missing og:image")
    if 'name="twitter:card"' not in html:
        fail(f"{name}: missing twitter:card")
    if re.search(r'<meta name="theme-color" content="#064b7d"', html):
        fail(f"{name}: stale theme colour")

    # every JSON-LD block must parse
    for i, m in enumerate(re.finditer(
            r'<script type="application/ld\+json">(.*?)</script>', html, re.S)):
        try:
            json.loads(m.group(1))
        except Exception as exc:  # noqa: BLE001
            fail(f"{name}: JSON-LD #{i + 1} does not parse ({exc})")

    # typed numbering / bullets in visible markup (numbering must be native)
    if re.search(r'>\s*(?:\d{1,2}\.\s|•\s)', html):
        fail(f"{name}: typed list numbering in markup")


def check_leaks(path: Path, text: str) -> None:
    # the client's own contact channels are the whole point of the site
    text = MY_OWN_WA.sub(" ", text)
    text = MY_OWN_EMAIL.sub(" ", text)
    text = MY_OWN_IG.sub(" ", text)
    # SVG path data is decimals, not phone numbers
    text = re.sub(r'\bd="[^"]*"', " ", text)
    # the image mirror may legitimately keep remote URLs only as a
    # last-resort fallback — that is a warning, everything else is a leak
    if SUPPLIER_WORD.search(text) and not path.name == "sync_catalog.py":
        # config.js / tools are not shipped to browsers
        if path.suffix in {".html", ".js", ".css", ".json", ".pdf"} and "tools/" not in str(path):
            fail(f"{path}: supplier name")
    for rx, label in ((PHONE, "phone number"), (SOCIAL, "social URL"),
                      (WA_THIRD, "third-party WhatsApp number"),
                      (CITY, "supplier city"),
                      (SUPPLIER_SKU, "supplier SKU / COPY suffix")):
        if rx.search(text) and path.name not in {"sync_catalog.py", "seo_head.py"}:
            fail(f"{path.relative_to(ROOT)}: {label} → {rx.search(text).group(0)[:60]!r}")
    if path.suffix in {".html", ".pdf"} and EMAIL.search(text):
        fail(f"{path}: e-mail address")


def check_sitemap_and_urls(pages: list[Path]) -> None:
    """Sitemap, robots and canonical URLs must all point at CONFIG.SITE_URL.

    The sitemap was once regenerated hourly with a placeholder host
    (YOUR-USERNAME.github.io/YOUR-REPO), which breaks Google Search Console
    ("Couldn't fetch" / type Unknown). Keep that from ever shipping again.
    """
    cfg = ROOT / "assets" / "js" / "config.js"
    m = re.search(r'SITE_URL:\s*"([^"]+)"', cfg.read_text(encoding="utf-8"))
    site = (m.group(1).rstrip("/") if m else "")
    if not re.match(r"^https://[^/\s]+", site):
        fail("config.js: SITE_URL missing or not an https URL")
        return
    if re.search(r"YOUR-USERNAME|YOUR-REPO|example\.com|localhost", site):
        fail(f"config.js: placeholder SITE_URL ({site})")

    # every page's canonical must live under the live site URL
    for p in pages:
        html = p.read_text(encoding="utf-8", errors="replace")
        cm = re.search(r'<link rel="canonical" href="([^"]+)"', html)
        if cm and not cm.group(1).startswith(f"{site}/"):
            fail(f"{p.name}: canonical outside SITE_URL ({cm.group(1)[:70]})")

    # sitemap.xml: well-formed, under SITE_URL, no placeholder host, unique
    sm = ROOT / "sitemap.xml"
    if not sm.exists():
        fail("sitemap.xml: missing")
        return
    raw = sm.read_text(encoding="utf-8")
    if re.search(r"YOUR-USERNAME|YOUR-REPO|example\.com|localhost", raw):
        fail("sitemap.xml: contains placeholder host")
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    try:
        root = ET.fromstring(raw)
    except Exception as exc:  # noqa: BLE001
        fail(f"sitemap.xml: invalid XML ({exc})")
        return
    if root.tag != "{http://www.sitemaps.org/schemas/sitemap/0.9}urlset":
        fail(f"sitemap.xml: unexpected root element {root.tag}")
        return
    urls = root.findall("s:url", ns)
    if not urls:
        fail("sitemap.xml: no <url> entries")
        return
    seen = set()
    for i, u in enumerate(urls, 1):
        loc = (u.findtext("s:loc", "", ns) or "").strip()
        if not loc.startswith(f"{site}/"):
            fail(f"sitemap.xml: url #{i} outside SITE_URL ({loc[:70]})")
        if re.search(r"\s|[<>\"'{}|\\^`]", loc):
            fail(f"sitemap.xml: url #{i} has unescaped characters ({loc[:70]})")
        if loc in seen:
            fail(f"sitemap.xml: duplicate url {loc[:70]}")
        seen.add(loc)
        lm = u.findtext("s:lastmod", "", ns)
        if lm and not re.fullmatch(r"\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2}))?", lm):
            fail(f"sitemap.xml: url #{i} invalid lastmod {lm!r}")

    # IndexNow key file: exactly one <key>.txt at the repo root, content = key
    keys = []
    for p in sorted(ROOT.glob("*.txt")):
        if p.name == "robots.txt" or not re.fullmatch(r"[A-Za-z0-9-]{8,128}", p.stem):
            continue
        if p.read_text(encoding="utf-8", errors="replace").strip() == p.stem:
            keys.append(p.stem)
    if len(keys) != 1:
        fail(f"IndexNow key file: expected one <key>.txt at repo root (found {len(keys)})")

    # robots.txt must advertise the same sitemap (and no placeholder host)
    rb = ROOT / "robots.txt"
    if not rb.exists():
        fail("robots.txt: missing")
    else:
        rtxt = rb.read_text(encoding="utf-8")
        if re.search(r"YOUR-USERNAME|YOUR-REPO", rtxt):
            fail("robots.txt: contains placeholder host")
        if f"Sitemap: {site}/sitemap.xml" not in rtxt.splitlines():
            fail(f"robots.txt: missing Sitemap: {site}/sitemap.xml")
    print(f"  sitemap.xml: {len(urls)} urls under {site} + robots.txt ✓")


def main() -> int:
    # Google Search Console token files are byte-exact by Google's rules —
    # they may not carry a doctype/title/SEO block, so exempt them here.
    gsc = re.compile(r"^google[0-9a-f]{16,}\.html$", re.I)
    pages = sorted(p for p in ROOT.glob("*.html") if not gsc.match(p.name))
    for p in pages:
        check_page(p)
    check_sitemap_and_urls(pages)

    # everything a browser can load
    targets = (list(ROOT.glob("*.html"))
               + list(ROOT.glob("*.txt")) + list(ROOT.glob("*.xml"))
               + [ROOT / "assets" / "js" / "config.js"]
               + list((ROOT / "assets" / "js").rglob("*.js"))
               + list((ROOT / "assets" / "css").rglob("*.css"))
               + [ROOT / "assets" / "data" / "content.json"])
    for p in targets:
        if not p.exists():
            continue
        check_leaks(p, p.read_text(encoding="utf-8", errors="replace"))

    # catalogue: image URLs must be local AND catalog.json must pass broker-leak checks
    cat = ROOT / "assets" / "data" / "catalog.json"
    if cat.exists():
        raw = cat.read_text(encoding="utf-8")
        check_leaks(cat, raw)
        remote = re.findall(r'"images":\["https?://[^"]+', raw)
        if remote:
            print(f"  warn: {len(remote)} product image(s) still remote "
                  f"(mirror fallback) — re-run tools/sync_catalog.py")
        for m in re.finditer(r'"(url|source)":\s*"([^"]*)"', raw):
            if "http" in m.group(2):
                fail(f"catalog.json: absolute {m.group(1)} → {m.group(2)}")

    # derived catalog payloads (listing lite index + per-product bundles):
    # same broker rules, and they must cover the full catalog
    lite = ROOT / "assets" / "data" / "catalog.lite.json"
    pdir = ROOT / "assets" / "data" / "p"
    if not lite.exists():
        fail("catalog.lite.json: missing (run tools/sync_catalog.py)")
    else:
        lraw = lite.read_text(encoding="utf-8")
        check_leaks(lite, lraw)
        if cat.exists():
            try:
                if len(json.loads(lraw).get("products", [])) != len(json.loads(raw).get("products", [])):
                    fail("catalog.lite.json: product count differs from catalog.json")
            except ValueError:
                fail("catalog.lite.json: invalid JSON")
    if not pdir.is_dir():
        fail("assets/data/p: missing (run tools/sync_catalog.py)")
    else:
        pfiles = sorted(pdir.glob("*.json"))
        if cat.exists():
            try:
                slugs = {p["slug"] for p in json.loads(raw).get("products", [])}
                missing = slugs - {f.stem for f in pfiles}
                if missing:
                    fail(f"assets/data/p: {len(missing)} product bundle(s) missing (e.g. {sorted(missing)[0]})")
            except ValueError:
                pass
        for f in pfiles:
            check_leaks(f, f.read_text(encoding="utf-8", errors="replace"))

    # shipped PDF: same broker-leak scan on its extracted text
    pdf = ROOT / "catalogue.pdf"
    if pdf.exists():
        tool = shutil.which("pdftotext")
        if not tool:
            print("  warn: pdftotext not found — catalogue.pdf leak scan skipped")
        else:
            try:
                extracted = subprocess.run([tool, str(pdf), "-"], capture_output=True,
                                           text=True, timeout=120).stdout
            except Exception as exc:  # noqa: BLE001
                fail(f"catalogue.pdf: cannot extract text ({exc})")
            else:
                check_leaks(pdf, extracted)
                for m in EMOJI.finditer(extracted):
                    if m.group(0) not in EMOJI_OK:
                        fail(f"catalogue.pdf: emoji {m.group(0)!r}")
                        break

    print(f"checked {len(pages)} pages + {len(targets)} assets"
          + (" + catalogue.pdf" if pdf.exists() else ""))
    if problems:
        print(f"PROBLEMS ({len(problems)}):")
        for p in problems:
            print("  ✗", p)
        return 1
    print("structural + broker-leak lint: PASS ✓")
    return 0


if __name__ == "__main__":
    sys.exit(main())

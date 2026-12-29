#!/usr/bin/env python3
"""ref_audit.py — reference-catalogue parity audit (build time only).

Compares the sommaire of the local supplier reference catalogue (the PDF we
mirror content from — never published, git-ignored) with what NOVAPUB actually
publishes: every family listed in the reference must have a counterpart among
our categories, groups or product names, otherwise the PDF would be thinner
than the catalogue it is modelled on.

Broker rule (AGENTS.md §1): this tool is build-time only, exactly like
tools/sync_catalog.py. It never ships, browsers never load it, and it only
reads the local reference file — no supplier name, URL or contact ever reaches
the published site or catalogue.

Run:
    python3 tools/ref_audit.py [reference.pdf | reference.txt]

Exit 0 = every reference family maps to something we publish.
Exit 1 = at least one family is missing (listed on stdout).
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "tools" / ".build"
DEFAULT_TXT = BUILD / "ref.txt"
CATALOG = ROOT / "assets" / "data" / "catalog.json"


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def reference_text(path: Path) -> str:
    """pdftotext -layout for a PDF, the file itself for a .txt."""
    if path.suffix.lower() == ".pdf":
        BUILD.mkdir(parents=True, exist_ok=True)
        out = subprocess.run(
            ["pdftotext", "-layout", str(path), "-"],
            capture_output=True, text=True, check=True,
        ).stdout
        DEFAULT_TXT.write_text(out, encoding="utf-8")
        return out
    return path.read_text(encoding="utf-8")


def sommaire(text: str) -> list[tuple[str, int]]:
    """Sommaire entries look like `Vinyle imprimable............05`.

    pdftotext -layout keeps the two columns on separate lines most of the
    time, but an entry may also follow another on the same line — the leader
    dots make the entry unambiguous either way, so match them unanchored.
    """
    seen: set[str] = set()
    out: list[tuple[str, int]] = []
    for m in re.finditer(r"([A-Za-zÀ-ÿ0-9®&'\- ]{3,50}?)\.{3,}\s*(\d{2})", text):
        name = m.group(1).strip().strip("|")
        if name and name not in seen:
            seen.add(name)
            out.append((name, int(m.group(2))))
    return out


def reference_sections(text: str) -> list[tuple[str, str, str]]:
    """Section headers of the sommaire, e.g. `PRODUITS LED 20 - 29`
    (some sections carry a single page instead of a range).

    The sommaire is two-column, so a line can hold two headers — search the
    sommaire pages without anchoring to line ends.
    """
    pages = [p for p in text.split("\f") if "SOMMAIRE" in p.upper()]
    scope = "\n".join(pages) if pages else text
    out, seen = [], set()
    for m in re.finditer(
            r"([A-ZÉÈÊÀÂÔÛÇ][A-ZÉÈÊÀÂÔÛÇ \-'’]{3,30}?)\s+(\d{2})"
            r"(?:\s*-\s*(\d{2}))?",
            scope):
        name = m.group(1).strip()
        if name not in seen:
            seen.add(name)
            out.append((name, m.group(2), m.group(3) or m.group(2)))
    return out


def index(cat: dict) -> tuple[list[str], list[str], list[str]]:
    """(strong evidence, weak evidence, root section names).

    Strong = things printed as titles: category/group names, product names,
    brands. Weak = product descriptions (published, but a match against a
    paragraph proves much less than a match against a name), so the audit
    tries strong first and labels any weak hit as such.
    """
    strong: list[str] = []
    weak: list[str] = []
    roots: list[str] = []

    def add(pool: list[str], s: str) -> None:
        n = norm(s)
        if n and n not in pool:
            pool.append(n)

    for p in cat["products"]:
        for part in (p.get("path") or []):
            add(strong, part)
        add(strong, p.get("name", ""))
        add(strong, p.get("brand", ""))
        add(weak, p.get("description", ""))
        r = norm((p.get("path") or [""])[0])
        if r and r not in roots:
            roots.append(r)
    for c in cat.get("categories", []):
        add(strong, c.get("name", ""))
    for b in cat.get("brands", []):
        add(strong, b.get("name", "") if isinstance(b, dict) else str(b))
    return strong, weak, roots


# words too generic to prove a family exists on their own (a "Supports
# d'impression" hit must not certify an unrelated "Supports" family)
GENERIC = {
    "support", "supports", "film", "films", "autre", "autres", "produit",
    "produits", "accessoire", "accessoires", "carte", "cartes", "consommable",
    "consommables", "nuancier", "matiere", "matieres", "special", "speciaux",
    "decorative", "decoratives", "pose", "gamme", "serie", "series",
}


def tokens(s: str) -> list[str]:
    return [t.rstrip("s") for t in norm(s).split() if len(t) >= 3]


def _tok_eq(t: str, x: str) -> bool:
    """Token-level match: equal, stem-prefix, or a shared 5-char stem.

    Plain substring matching fabricates evidence — `cob` ⊂ `alucobond`,
    `all` ⊂ `photocall` — so a token may only match as a whole word, as a
    prefix of a word (`films`/`film`, `speciales`/`special`), or through the
    first five characters (`special`/`speciaux` — French plurals diverge
    after the stem).
    """
    if t == x:
        return True
    if len(x) >= 3 and (t.startswith(x) or x.startswith(t)):
        return True
    return len(t) >= 5 and len(x) >= 5 and t[:5] == x[:5]


def _match(family: str, hay: list[str]) -> tuple[str | None, str]:
    """exact containment → strict-majority token overlap → a distinctive
    keyword. Ties prefer the most specific (shortest) published name."""
    nf, ft = norm(family), tokens(family)
    if not nf or not ft:
        return None, ""
    for h in hay:
        if nf in h:
            return h, "exact"
    scored: list[tuple[int, str]] = []
    for h in hay:
        ht = tokens(h)
        if not ht:
            continue
        n = sum(1 for t in ft if any(_tok_eq(t, x) for x in ht))
        if n:
            scored.append((n, h))
    for n, h in sorted(scored, key=lambda p: (-p[0], len(p[1]), p[1])):
        if n * 2 > len(ft):
            return h, "tokens"
    distinctive = [t for t in ft if len(t) >= 5 and t not in GENERIC]
    if distinctive:
        kw = [h for h in hay if any(d in h for d in distinctive)]
        if kw:
            return min(kw, key=len), "keyword"
    return None, ""


def best_match(family: str, strong: list[str], weak: list[str]) -> tuple[str | None, str]:
    hit, tier = _match(family, strong)
    if hit:
        return hit, tier
    hit, tier = _match(family, weak)
    if hit:
        # a description is published content, but say so — a match against a
        # paragraph proves much less than a match against a printed name
        return hit, "description"
    return None, ""


def short(s: str, n: int = 46) -> str:
    return s if len(s) <= n else s[: n - 1] + "…"


# editorial fallback: the reference's own wording for a section that our root
# names don't share any token with (checked against the roots we publish)
SECTION_SYNONYMS = {"produits led": "eclairage"}


def main() -> int:
    arg = sys.argv[1] if len(sys.argv) > 1 else None
    if arg:
        ref = Path(arg)
    else:
        pdfs = sorted(ROOT.glob("CATALOGUE-*_original.pdf"))
        ref = pdfs[0] if pdfs else DEFAULT_TXT
    if not ref.exists():
        print(f"ERROR: reference not found: {ref}", file=sys.stderr)
        return 2

    text = reference_text(ref)
    fams = sommaire(text)
    secs = reference_sections(text)
    cat = json.loads(CATALOG.read_text(encoding="utf-8"))
    strong, weak, roots = index(cat)

    print(f"reference: {ref.name}")
    print(f"  sections: {len(secs)}   sommaire families: {len(fams)}")
    print(f"  our site: {len(cat['products'])} products, "
          f"{len(cat.get('categories', []))} categories, {len(roots)} roots")

    missing: list[str] = []
    print("\nfamily → matched against")
    for name, page in fams:
        hit, tier = best_match(name, strong, weak)
        if hit:
            print(f"  p.{page:>2}  {name:<34} → {short(hit)}  [{tier}]")
        else:
            missing.append(name)
            print(f"  p.{page:>2}  {name:<34} → MISSING")

    print("\nreference sections → what we publish")
    for name, a, b in secs:
        hit, tier = _match(name, strong)
        if not hit:
            syn = SECTION_SYNONYMS.get(norm(name), "")
            root = next((r for r in roots if syn and syn in r), "")
            if root:
                hit, tier = root, "synonym"
        if not hit:
            hit, tier = best_match(name, [], weak)
        if hit:
            print(f"  {name:<24} {a}-{b}  → {short(hit)}  [{tier}]")
        else:
            missing.append(name)
            print(f"  {name:<24} {a}-{b}  → MISSING")

    print()
    if missing:
        print(f"FAIL — {len(missing)} reference famil(ies) with no counterpart: "
              f"{', '.join(missing)}")
        return 1
    print(f"PASS — all {len(fams)} families and {len(secs)} sections of the "
          "reference catalogue are represented in what we publish.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

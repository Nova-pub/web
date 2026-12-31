#!/usr/bin/env python3
"""build_cachet.py — cachet officiel NOVAPUB (tampon) + exports prêts à l'emploi.

Génère dans designs/kit_officiel/cachet/ :
  - cachet_novapub_50mm.svg / .pdf / .png            (rond Ø 50 mm, encre)
  - cachet_novapub_50mm_stamp.png                    (encre texturée, fond transparent)
  - cachet_novapub_50mm_ambre.svg / .pdf             (variante ambre, écran / papier)
  - cachet_novapub_rect_70x30.svg / .pdf / .png / _stamp.png
  - previews/cachet_apercu.png                       (planche de présentation)

Le texte est converti en courbes (aucune police requise à l'ouverture) ;
les mentions légales proviennent de company.json et restent des placeholders
entre crochets tant que les champs sont vides.

Usage (depuis la racine du dépôt) :
    python3 designs/kit_officiel/build_cachet.py
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
import pymupdf as fitz
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FONTS = ROOT / "designs" / "fonts"
OUT = HERE / "cachet"
PREV = OUT / "previews"

COMPANY = json.loads((HERE / "company.json").read_text(encoding="utf-8"))

INK = "#12141a"
AMBER = "#ef8c00"
AMBER_LIGHT = "#ff9f1c"
CREAM = "#f7f4ee"

SG7 = FONTS / "SpaceGrotesk-700.ttf"
SG6 = FONTS / "SpaceGrotesk-600.ttf"
I6 = FONTS / "Inter-600.ttf"
I5 = FONTS / "Inter-500.ttf"

# Logo ruban N + repère de coupe (coordonnées du viewBox 64 × 64 du favicon)
MARK_D = (
    "M16 49V15h9.5v34z "
    "M38.5 15H48v34h-9.5z "
    "M16 15h10.2L48 49H37.8z "
    "M37.8 49 48 49v-9.6z "
    "M16 15h10.2L29 20.5 25.5 29z "
    "M49 8h7v2h-7z "
    "M54 8h2v7h-2z"
)
MARK_BOX = (16.0, 8.0, 61.0, 49.0)  # x0, y0, x1, y1


# ---------------------------------------------------------------------------
# Texte vectoriel (courbes de glyphes)
# ---------------------------------------------------------------------------
class Face:
    """Police à taille donnée ; fournit largeurs et tracés de glyphes en unités XML."""

    def __init__(self, path: Path, size_mm: float):
        self.tt = TTFont(str(path))
        self.upm = self.tt["head"].unitsPerEm
        self.cmap = self.tt.getBestCmap()
        self.gs = self.tt.getGlyphSet()
        self.hmtx = self.tt["hmtx"]
        self.size = size_mm
        self.s = size_mm / self.upm
        self._d: dict[str, str] = {}

    def gname(self, ch: str) -> str:
        return self.cmap.get(ord(ch), self.cmap.get(ord(" ")))

    def adv(self, ch: str) -> float:
        return self.hmtx[self.gname(ch)][0] * self.s

    def width(self, text: str, tracking: float = 0.0) -> float:
        return sum(self.adv(c) for c in text) + tracking * max(0, len(text) - 1)

    def glyph_d(self, ch: str) -> str:
        if ch not in self._d:
            pen = SVGPathPen(self.gs, ntos=lambda v: f"{v:.1f}")
            self.gs[self.gname(ch)].draw(pen)
            self._d[ch] = pen.getCommands()
        return self._d[ch]


def fit_face(path: Path, text: str, base_size: float, tracking: float, max_w: float | None):
    """Réduit la taille (et le tracking proportionnellement) pour tenir dans max_w."""
    f = Face(path, base_size)
    w = f.width(text, tracking)
    if max_w is None or w <= max_w:
        return f, tracking
    s = base_size * max_w / w
    tr = tracking * max_w / w
    for _ in range(8):
        f = Face(path, s)
        w = f.width(text, tr)
        if w <= max_w + 0.01:
            break
        s *= max_w / w
        tr *= max_w / w
    return Face(path, s), tr


def line(svg: list[str], text: str, face: Face, x: float, y: float, *,
         tracking: float = 0.0, anchor: str = "start") -> float:
    w = face.width(text, tracking)
    if anchor == "middle":
        x -= w / 2
    elif anchor == "end":
        x -= w
    cur = x
    for ch in text:
        if ch != " ":
            d = face.glyph_d(ch)
            svg.append(
                f'<path transform="translate({cur:.3f} {y:.3f}) '
                f'scale({face.s:.6f} {-face.s:.6f})" d="{d}"/>'
            )
        cur += face.adv(ch) + tracking
    return w


def arc(svg: list[str], text: str, face: Face, cx: float, cy: float, r: float, *,
        top: bool = True, tracking: float = 0.0) -> tuple[float, float]:
    """Texte curviligne centré en haut (lisible à l'endroit) ou en bas (à l'endroit)."""
    w = face.width(text, tracking)
    delta = math.degrees(w / r)
    cur = 0.0
    for ch in text:
        if ch != " ":
            d = face.glyph_d(ch)
            if top:
                th = math.radians(-delta / 2 + math.degrees(cur / r))
                rot = math.degrees(th)
            else:
                th = math.radians(180 + delta / 2 - math.degrees(cur / r))
                rot = math.degrees(th) + 180
            px = cx + r * math.sin(th)
            py = cy - r * math.cos(th)
            svg.append(
                f'<path transform="translate({px:.3f} {py:.3f}) rotate({rot:.3f}) '
                f'scale({face.s:.6f} {-face.s:.6f})" d="{d}"/>'
            )
        cur += face.adv(ch) + tracking
    return w, delta


def mark(svg: list[str], cx: float, cy: float, height: float) -> float:
    x0, y0, x1, y1 = MARK_BOX
    k = height / (y1 - y0)
    tx = cx - (x0 + x1) / 2 * k
    ty = cy - (y0 + y1) / 2 * k
    svg.append(
        f'<path transform="translate({tx:.4f} {ty:.4f}) scale({k:.6f})" d="{MARK_D}"/>'
    )
    return (x1 - x0) * k


def diamond(svg: list[str], x: float, y: float, size: float = 1.15) -> None:
    h = size / 2
    svg.append(
        f'<rect x="{-h:.3f}" y="{-h:.3f}" width="{size:.3f}" height="{size:.3f}" '
        f'transform="translate({x:.3f} {y:.3f}) rotate(45)"/>'
    )


def legal_parts() -> list[tuple[str, str]]:
    """(label, valeur) — placeholder entre crochets si le champ est vide."""
    return [
        ("ICE", str(COMPANY.get("ice") or "").strip() or "[ICE]"),
        ("RC", str(COMPANY.get("rc") or "").strip() or "[RC]"),
        ("IF", str(COMPANY.get("if") or "").strip() or "[IF]"),
        ("Patente", str(COMPANY.get("patente") or "").strip() or "[Patente]"),
    ]


def legal_pair(parts: list[tuple[str, str]], sep: str = "   ·   ") -> str:
    return sep.join(f"{label} : {val}" for label, val in parts)


# ---------------------------------------------------------------------------
# Cachet rond Ø 50 mm
# ---------------------------------------------------------------------------
def svg_round(color: str = INK) -> str:
    S = 50.0
    cx = cy = 25.0
    body: list[str] = []

    # Anneaux
    body.append(f'<circle cx="{cx}" cy="{cy}" r="23.85" fill="none" stroke="{color}" stroke-width="1.0"/>')
    body.append(f'<circle cx="{cx}" cy="{cy}" r="16.3" fill="none" stroke="{color}" stroke-width="0.28"/>')

    # Arc haut : NOVAPUB
    f_top = Face(SG7, 4.5)
    arc(body, "NOVAPUB", f_top, cx, cy, 18.7, top=True, tracking=0.55)

    # Arc bas : tagline
    tag = COMPANY["tagline_fr"].upper()
    f_tag = Face(I6, 1.85)
    w_tag, delta_tag = arc(body, tag, f_tag, cx, cy, 22.5, top=False, tracking=0.12)

    # Losanges séparateurs (entre les deux arcs)
    for sx in (-1, 1):
        ang = math.radians(60 * sx)
        diamond(body, cx + 20.3 * math.sin(ang), cy - 20.3 * math.cos(ang), 1.2)

    # Blason central
    mark(body, cx, 17.6, 9.0)

    f_city = Face(SG6, 2.05)
    line(body, "FÈS · MAROC", f_city, cx, 26.3, tracking=0.42, anchor="middle")

    body.append(f'<rect x="{cx - 8.2}" y="28.9" width="16.4" height="0.26"/>')

    parts = legal_parts()
    l1 = legal_pair(parts[:2])
    l2 = legal_pair(parts[2:])
    for text, base_y, max_w in ((l1, 32.1, 25.5), (l2, 34.5, 25.5)):
        f_leg, tr = fit_face(I5, text, 1.65, 0.02, max_w)
        line(body, text, f_leg, cx, base_y, tracking=tr, anchor="middle")

    head = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}mm" height="{S}mm" '
        f'viewBox="0 0 {S} {S}" role="img" aria-label="Cachet NOVAPUB">'
    )
    return (
        head + "\n"
        + f'  <g fill="{color}">\n    ' + "\n    ".join(body) + "\n  </g>\n"
        + "</svg>\n"
    )


# ---------------------------------------------------------------------------
# Cachet rectangulaire 70 × 30 mm
# ---------------------------------------------------------------------------
def svg_rect(color: str = INK) -> str:
    W, H = 70.0, 30.0
    body: list[str] = []

    body.append(
        f'<rect x="1.15" y="1.15" width="{W - 2.3}" height="{H - 2.3}" rx="2.2" '
        f'fill="none" stroke="{color}" stroke-width="0.9"/>'
    )
    body.append(
        f'<rect x="2.6" y="2.6" width="{W - 5.2}" height="{H - 5.2}" rx="1.2" '
        f'fill="none" stroke="{color}" stroke-width="0.25"/>'
    )

    # Marque à gauche
    mark(body, 11.4, 15.0, 12.6)

    x0 = 20.6
    x1 = 66.2
    max_w = x1 - x0

    # Ligne 1 : NOVAPUB + FÈS · MAROC
    f_word = Face(SG7, 6.0)
    line(body, "NOVAPUB", f_word, x0, 11.4, tracking=0.12)
    f_city = Face(SG6, 1.85)
    line(body, "FÈS · MAROC", f_city, x1, 11.2, tracking=0.34, anchor="end")

    # Ligne 2 : tagline
    tag = COMPANY["tagline_fr"].upper()
    f_tag, tr = fit_face(I6, tag, 1.42, 0.14, max_w)
    line(body, tag, f_tag, x0, 15.4, tracking=tr)

    # Ligne 3 : contact
    contact = f"WhatsApp {COMPANY['phone']}   ·   {COMPANY['email']}"
    f_contact, tr = fit_face(I5, contact, 1.38, 0.02, max_w)
    line(body, contact, f_contact, x0, 19.2, tracking=tr)

    # Filet
    body.append(f'<rect x="{x0}" y="21.2" width="{max_w}" height="0.22"/>')

    # Ligne 4 : mentions légales
    legal = legal_pair(legal_parts())
    f_leg, tr = fit_face(I5, legal, 1.34, 0.02, max_w)
    line(body, legal, f_leg, x0, 24.6, tracking=tr)

    head = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" '
        f'viewBox="0 0 {W} {H}" role="img" aria-label="Cachet NOVAPUB rectangulaire">'
    )
    return (
        head + "\n"
        + f'  <g fill="{color}">\n    ' + "\n    ".join(body) + "\n  </g>\n"
        + "</svg>\n"
    )


# ---------------------------------------------------------------------------
# Exports (Inkscape : PDF vectoriel + PNG transparent)
# ---------------------------------------------------------------------------
def clean_pdf(path: Path, *, title: str, subject: str) -> None:
    """Métadonnées propres (aucune signature de bibliothèque de rendu)."""
    doc = fitz.open(path)
    doc.set_metadata({
        "title": title,
        "author": "NOVAPUB",
        "subject": subject,
        "creator": "NOVAPUB",
        "producer": "NOVAPUB",
        "keywords": "NOVAPUB, cachet, tampon, encre, Maroc",
    })
    tmp = path.with_suffix(".tmp.pdf")
    doc.save(tmp, garbage=4, deflate=True)
    doc.close()
    tmp.replace(path)


def inkscape(src: Path, dst: Path, *, dpi: int | None = None) -> None:
    cmd = ["inkscape", str(src), "--export-type=" + ("png" if dpi else "pdf"),
           f"--export-filename={dst}"]
    if dpi:
        cmd += [f"--export-dpi={dpi}", "--export-background-opacity=0"]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def stampify(src: Path, dst: Path, rgb: tuple[int, int, int], *, seed: int = 7) -> None:
    """Donne à un PNG transparent l'aspect d'une encre tamponnée (grain, densité)."""
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    alpha = np.asarray(im)[:, :, 3].astype(np.float32) / 255.0

    rng = np.random.default_rng(seed)

    def smooth_noise(radius: float) -> np.ndarray:
        n = rng.random((h, w), dtype=np.float32)
        img = Image.fromarray((n * 255).astype(np.uint8), "L").filter(
            ImageFilter.GaussianBlur(radius)
        )
        arr = np.asarray(img).astype(np.float32)
        lo, hi = arr.min(), arr.max()
        return (arr - lo) / max(hi - lo, 1e-6)

    broad = smooth_noise(w * 0.035)   # plaques d'encre
    mid = smooth_noise(w * 0.008)     # grain moyen
    fine = smooth_noise(w * 0.0018)   # micro-grain

    density = 0.76 + 0.24 * (0.55 * broad + 0.45 * mid)
    density *= 0.90 + 0.10 * fine
    # quelques manques nets, sans casser les traits fins
    gaps = (smooth_noise(w * 0.0025) > 0.94) & (fine < 0.42)
    density = np.where(gaps, density * 0.35, density)
    out_a = np.clip(alpha * density * 0.92, 0.0, 1.0)

    arr = np.zeros((h, w, 4), dtype=np.uint8)
    arr[:, :, 0], arr[:, :, 1], arr[:, :, 2] = rgb
    arr[:, :, 3] = (out_a * 255).astype(np.uint8)
    Image.fromarray(arr, "RGBA").save(dst, optimize=True)


# ---------------------------------------------------------------------------
# Planche de présentation
# ---------------------------------------------------------------------------
def preview_sheet(ink_png: Path, amber_png: Path, rect_png: Path, out: Path) -> None:
    W, H = 1900, 1520
    sheet = Image.new("RGB", (W, H), (247, 244, 238))
    d = ImageDraw.Draw(sheet)

    def f(name: str, size: int) -> ImageFont.FreeTypeFont:
        return ImageFont.truetype(str(FONTS / name), size)

    d.text((90, 66), "CACHET OFFICIEL NOVAPUB", font=f("SpaceGrotesk-700.ttf", 24), fill=(239, 140, 0))
    d.text((90, 102), "Tampon de l'entreprise — encre & ambre", font=f("SpaceGrotesk-700.ttf", 54), fill=(18, 20, 26))
    d.text((90, 176), "Rond Ø 50 mm et rectangulaire 70 × 30 mm · texte vectorisé · mentions légales depuis company.json",
           font=f("Inter-400.ttf", 22), fill=(60, 66, 80))

    def place(png: Path, cx: int, cy: int, px_per_mm: float) -> None:
        im = Image.open(png).convert("RGBA")
        w_mm = im.width / 600 * 25.4
        h_mm = im.height / 600 * 25.4
        size = (round(w_mm * px_per_mm), round(h_mm * px_per_mm))
        im = im.resize(size, Image.LANCZOS)
        sheet.paste(im, (cx - size[0] // 2, cy - size[1] // 2), im)

    f_cap = f("Inter-600.ttf", 23)

    # Rangée 1 : les deux ronds (Ø 50 mm)
    place(ink_png, 520, 560, 11.5)
    d.text((520, 884), "Encre — Ø 50 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")
    place(amber_png, 1380, 560, 11.5)
    d.text((1380, 884), "Ambre — Ø 50 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")

    # Rangée 2 : rectangulaire 70 × 30 mm
    place(rect_png, 950, 1140, 11.5)
    d.text((950, 1366), "Rectangulaire — 70 × 30 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")

    # Pied
    d.line((90, H - 96, W - 90, H - 96), fill=(230, 223, 211), width=2)
    d.text((90, H - 74), "NOVAPUB  ·  WhatsApp +212 768 533 129  ·  novapub.ma@gmail.com  ·  nova-pub.github.io/web",
           font=f("SpaceGrotesk-600.ttf", 22), fill=(18, 20, 26))
    sheet.save(out, optimize=True)


# ---------------------------------------------------------------------------
def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    PREV.mkdir(parents=True, exist_ok=True)

    # --- SVG sources --------------------------------------------------------
    round_ink = OUT / "cachet_novapub_50mm.svg"
    round_amber = OUT / "cachet_novapub_50mm_ambre.svg"
    rect_ink = OUT / "cachet_novapub_rect_70x30.svg"
    round_ink.write_text(svg_round(INK), encoding="utf-8")
    round_amber.write_text(svg_round(AMBER), encoding="utf-8")
    rect_ink.write_text(svg_rect(INK), encoding="utf-8")

    # --- PDF à taille réelle ------------------------------------------------
    for svg in (round_ink, round_amber, rect_ink):
        inkscape(svg, svg.with_suffix(".pdf"))
    clean_pdf(round_ink.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rond Ø 50 mm",
              subject="Cachet NOVAPUB (tampon) — encre #12141a, 50 × 50 mm")
    clean_pdf(round_amber.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rond Ø 50 mm (ambre)",
              subject="Cachet NOVAPUB (tampon) — variante ambre #ef8c00, 50 × 50 mm")
    clean_pdf(rect_ink.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rectangulaire 70 × 30 mm",
              subject="Cachet NOVAPUB (tampon) rectangulaire 70 × 30 mm, encre #12141a")

    # --- PNG nets 600 dpi ---------------------------------------------------
    for svg in (round_ink, round_amber, rect_ink):
        inkscape(svg, svg.with_suffix(".png"), dpi=600)

    # --- Encre tamponnée (PNG transparents) ---------------------------------
    ink_rgb = (18, 20, 26)
    round_stamp = OUT / "cachet_novapub_50mm_stamp.png"
    rect_stamp = OUT / "cachet_novapub_rect_70x30_stamp.png"
    stampify(OUT / "cachet_novapub_50mm.png", round_stamp, ink_rgb, seed=11)
    stampify(OUT / "cachet_novapub_rect_70x30.png", rect_stamp, ink_rgb, seed=23)

    preview_sheet(
        OUT / "cachet_novapub_50mm.png",
        OUT / "cachet_novapub_50mm_ambre.png",
        OUT / "cachet_novapub_rect_70x30.png",
        PREV / "cachet_apercu.png",
    )

    for p in sorted(OUT.rglob("*")):
        if p.is_file() and p.suffix in (".svg", ".pdf", ".png"):
            print(f"  ✓ {p.relative_to(HERE)} — {p.stat().st_size / 1024:.0f} Ko")


if __name__ == "__main__":
    main()

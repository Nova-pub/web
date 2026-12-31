#!/usr/bin/env python3
"""build_cachet.py — cachet officiel NOVAPUB (tampon) + exports prêts à l'emploi.

Génère dans designs/kit_officiel/cachet/ :
  - cachet_novapub_50mm.svg / .pdf / .png            (rond Ø 50 mm, encre & ambre)
  - cachet_novapub_50mm_encre.svg / .pdf / .png      (rond Ø 50 mm, 1 encre — tampon)
  - cachet_novapub_50mm_stamp.png                    (encre tamponnée, fond transparent)
  - cachet_novapub_rect_70x30.svg / .pdf / .png      (rectangulaire 70 × 30 mm, couleur)
  - cachet_novapub_rect_70x30_encre.svg / .pdf / .png
  - cachet_novapub_rect_70x30_stamp.png
  - previews/cachet_apercu.png                       (planche de présentation)

Le logo est le ruban « N » officiel (tuile encre, N crème, pli ambre, repère de
coupe). Le texte est converti en courbes (aucune police requise à l'ouverture).
Aucune mention légale (ICE, RC, IF, Patente) ni lien web n'est imprimé : le
cachet ne porte que l'identité et les coordonnées de contact.

Usage (depuis la racine du dépôt) :
    python3 designs/kit_officiel/build_cachet.py
"""
from __future__ import annotations

import json
import math
import subprocess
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
AMBER_FOLD = "#ffb84d"
CREAM = "#f7f4ee"

SG7 = FONTS / "SpaceGrotesk-700.ttf"
SG6 = FONTS / "SpaceGrotesk-600.ttf"
I6 = FONTS / "Inter-600.ttf"
I5 = FONTS / "Inter-500.ttf"

# Logo officiel NOVAPUB (viewBox 64 × 64 — même dessin que favicon.svg / ui.js)
TILE_R = 15
N_SIDES = [
    "M16 49V15h9.5v34z",
    "M38.5 15H48v34h-9.5z",
]
RIBBON_A = "M16 15h10.2L48 49H37.8z"
RIBBON_B = "M37.8 49 48 49v-9.6z"
RIBBON_FOLD = "M16 15h10.2L29 20.5 25.5 29z"
CROP_H = 'x="49" y="8" width="7" height="2" rx="1"'
CROP_V = 'x="54" y="8" width="2" height="7" rx="1"'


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
         tracking: float = 0.0, anchor: str = "start", fill: str | None = None) -> float:
    w = face.width(text, tracking)
    if anchor == "middle":
        x -= w / 2
    elif anchor == "end":
        x -= w
    if fill:
        svg.append(f'<g fill="{fill}">')
    cur = x
    for ch in text:
        if ch != " ":
            d = face.glyph_d(ch)
            svg.append(
                f'<path transform="translate({cur:.3f} {y:.3f}) '
                f'scale({face.s:.6f} {-face.s:.6f})" d="{d}"/>'
            )
        cur += face.adv(ch) + tracking
    if fill:
        svg.append("</g>")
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


def arc_runs(svg: list[str], runs: list[tuple[str, str]], face: Face, cx: float, cy: float,
             r: float, *, top: bool = True, tracking: float = 0.0) -> float:
    """Texte curviligne composé de plusieurs segments colorés."""
    text_all = "".join(t for t, _ in runs)
    w = face.width(text_all, tracking)
    delta = math.degrees(w / r)
    cur = 0.0
    for txt, fill in runs:
        svg.append(f'<g fill="{fill}">')
        for ch in txt:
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
        svg.append("</g>")
    return w


def diamond(svg: list[str], x: float, y: float, size: float, fill: str) -> None:
    h = size / 2
    svg.append(
        f'<rect x="{-h:.3f}" y="{-h:.3f}" width="{size:.3f}" height="{size:.3f}" '
        f'fill="{fill}" transform="translate({x:.3f} {y:.3f}) rotate(45)"/>'
    )


# ---------------------------------------------------------------------------
# Logo officiel (tuile ruban N)
# ---------------------------------------------------------------------------
def logo_tile(svg: list[str], x: float, y: float, size: float, *, color: bool = True,
              mask_id: str = "nock") -> None:
    """Tuile logo 64 × 64 mise à l'échelle, coin supérieur gauche en (x, y)."""
    k = size / 64.0
    if color:
        svg.append(
            f'<g transform="translate({x:.4f} {y:.4f}) scale({k:.6f})">'
            f'<rect width="64" height="64" rx="{TILE_R}" fill="{INK}"/>'
            + "".join(f'<path d="{d}" fill="{CREAM}"/>' for d in N_SIDES)
            + f'<path d="{RIBBON_A}" fill="{AMBER_LIGHT}"/>'
            + f'<path d="{RIBBON_B}" fill="{AMBER}"/>'
            + f'<path d="{RIBBON_FOLD}" fill="{AMBER_FOLD}"/>'
            + f'<rect {CROP_H} fill="{AMBER_LIGHT}"/>'
            + f'<rect {CROP_V} fill="{AMBER_LIGHT}"/>'
            + "</g>"
        )
    else:
        # 1 encre : la tuile est pleine, le N et le repère sont évidés (papier)
        knock = (
            "".join(f'<path d="{d}" fill="#000"/>' for d in N_SIDES)
            + f'<path d="{RIBBON_A}" fill="#000"/>'
            + f'<path d="{RIBBON_B}" fill="#000"/>'
            + f'<path d="{RIBBON_FOLD}" fill="#000"/>'
            + f'<rect {CROP_H} fill="#000"/>'
            + f'<rect {CROP_V} fill="#000"/>'
        )
        svg.append(
            f'<defs><mask id="{mask_id}" maskUnits="userSpaceOnUse" x="0" y="0" '
            f'width="64" height="64"><rect width="64" height="64" fill="#fff"/>{knock}</mask></defs>'
            f'<g transform="translate({x:.4f} {y:.4f}) scale({k:.6f})">'
            f'<rect width="64" height="64" rx="{TILE_R}" fill="{INK}" mask="url(#{mask_id})"/>'
            "</g>"
        )


# ---------------------------------------------------------------------------
# Cachet rond Ø 50 mm
# ---------------------------------------------------------------------------
def svg_round(color: bool = True) -> str:
    S = 50.0
    cx = cy = 25.0
    ink = INK
    accent = AMBER if color else INK
    accent_light = AMBER_LIGHT if color else INK
    body: list[str] = []

    # Anneaux (bande de texte 16,36 → 23,15 mm)
    body.append(f'<circle cx="{cx}" cy="{cy}" r="23.65" fill="none" stroke="{ink}" stroke-width="1.0"/>')
    body.append(f'<circle cx="{cx}" cy="{cy}" r="16.2" fill="none" stroke="{ink}" stroke-width="0.32"/>')

    # Arc haut : NOVAPUB
    f_top = Face(SG7, 5.75)
    if color:
        arc_runs(body, [("NOVA", INK), ("PUB", AMBER)], f_top, cx, cy, 17.74,
                 top=True, tracking=1.15)
    else:
        arc(body, "NOVAPUB", f_top, cx, cy, 17.74, top=True, tracking=1.15)

    # Arc bas : FÈS · MAROC
    f_city = Face(SG6, 2.7)
    arc(body, "FÈS · MAROC", f_city, cx, cy, 20.7, top=False, tracking=0.85)

    # Losanges séparateurs (3 h et 9 h)
    for sx in (-1, 1):
        diamond(body, cx + 19.72 * sx, cy, 1.25, accent)

    # Blason central
    tile = 12.8
    logo_tile(body, cx - tile / 2, 15.0, tile, color=color, mask_id="nock_round")

    # Filet + tagline sur deux lignes
    body.append(f'<rect x="{cx - 5.0}" y="29.7" width="10.0" height="0.30" fill="{accent}"/>')
    tag_lines = ["MATÉRIAUX PUBLICITAIRES", "& FOURNITURES D'IMPRESSION"]
    for text, base_y in zip(tag_lines, (32.4, 34.85)):
        f_tag, tr = fit_face(I6, text, 1.62, 0.16, 24.5)
        line(body, text, f_tag, cx, base_y, tracking=tr, anchor="middle", fill=ink)

    head = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}mm" height="{S}mm" '
        f'viewBox="0 0 {S} {S}" role="img" aria-label="Cachet NOVAPUB">'
    )
    return (
        head + "\n  " + "\n  ".join(body) + "\n</svg>\n"
    )


# ---------------------------------------------------------------------------
# Cachet rectangulaire 70 × 30 mm
# ---------------------------------------------------------------------------
def svg_rect(color: bool = True) -> str:
    W, H = 70.0, 30.0
    ink = INK
    accent = AMBER if color else INK
    body: list[str] = []

    body.append(
        f'<rect x="1.15" y="1.15" width="{W - 2.3}" height="{H - 2.3}" rx="2.3" '
        f'fill="none" stroke="{ink}" stroke-width="0.95"/>'
    )
    body.append(
        f'<rect x="2.55" y="2.55" width="{W - 5.1}" height="{H - 5.1}" rx="1.4" '
        f'fill="none" stroke="{ink}" stroke-width="0.25"/>'
    )

    # Logo à gauche
    tile = 14.8
    logo_tile(body, 6.2, 7.6, tile, color=color, mask_id="nock_rect")

    x0 = 25.0
    x1 = 65.8
    max_w = x1 - x0

    # Ligne 1 : wordmark
    f_word = Face(SG7, 6.3)
    if color:
        cur = line(body, "NOVA", f_word, x0, 10.5, tracking=0.22, fill=INK)
        line(body, "PUB", f_word, x0 + cur + 0.22, 10.5, tracking=0.22, fill=AMBER)
    else:
        line(body, "NOVAPUB", f_word, x0, 10.5, tracking=0.22, fill=ink)

    # Lignes 2-3 : tagline
    for text, base_y in (("MATÉRIAUX PUBLICITAIRES", 14.35),
                         ("& FOURNITURES D'IMPRESSION", 16.75)):
        f_tag, tr = fit_face(I6, text, 1.78, 0.22, max_w)
        line(body, text, f_tag, x0, base_y, tracking=tr, fill=ink)

    # Filet
    body.append(f'<rect x="{x0}" y="18.35" width="{max_w}" height="0.24" fill="{accent if color else ink}"/>')

    # Ligne 4 : contact WhatsApp / e-mail
    contact = f"WhatsApp {COMPANY['phone']}   ·   {COMPANY['email']}"
    f_contact, tr = fit_face(I5, contact, 1.62, 0.04, max_w)
    line(body, contact, f_contact, x0, 21.45, tracking=tr, fill=ink)

    # Ligne 5 : ville
    f_city = Face(SG6, 1.7)
    line(body, "FÈS · MAROC", f_city, x0, 24.35, tracking=0.65, fill=ink)

    head = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" '
        f'viewBox="0 0 {W} {H}" role="img" aria-label="Cachet NOVAPUB rectangulaire">'
    )
    return (
        head + "\n  " + "\n  ".join(body) + "\n</svg>\n"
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


def stampify(src: Path, dst: Path, *, seed: int = 7, strength: float = 0.93) -> None:
    """Donne à un PNG transparent l'aspect d'une encre tamponnée (grain, densité).

    Les couleurs du fichier source sont conservées ; seule l'opacité est modulée.
    """
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    arr = np.asarray(im).copy()
    alpha = arr[:, :, 3].astype(np.float32) / 255.0

    rng = np.random.default_rng(seed)

    def smooth_noise(radius: float) -> np.ndarray:
        n = rng.random((h, w), dtype=np.float32)
        img = Image.fromarray((n * 255).astype(np.uint8), "L").filter(
            ImageFilter.GaussianBlur(radius)
        )
        npx = np.asarray(img).astype(np.float32)
        lo, hi = npx.min(), npx.max()
        return (npx - lo) / max(hi - lo, 1e-6)

    broad = smooth_noise(w * 0.035)   # plaques d'encre
    mid = smooth_noise(w * 0.008)     # grain moyen
    fine = smooth_noise(w * 0.0018)   # micro-grain

    density = 0.78 + 0.22 * (0.55 * broad + 0.45 * mid)
    density *= 0.91 + 0.09 * fine
    # quelques manques nets, sans casser les traits fins
    gaps = (smooth_noise(w * 0.0025) > 0.945) & (fine < 0.42)
    density = np.where(gaps, density * 0.38, density)
    out_a = np.clip(alpha * density * strength, 0.0, 1.0)
    arr[:, :, 3] = (out_a * 255).astype(np.uint8)
    Image.fromarray(arr, "RGBA").save(dst, optimize=True)


# ---------------------------------------------------------------------------
# Planche de présentation
# ---------------------------------------------------------------------------
def preview_sheet(round_color: Path, round_mono: Path, rect_color: Path, rect_mono: Path,
                  out: Path) -> None:
    W, H = 1900, 1420
    sheet = Image.new("RGB", (W, H), (247, 244, 238))
    d = ImageDraw.Draw(sheet)

    def f(name: str, size: int) -> ImageFont.FreeTypeFont:
        return ImageFont.truetype(str(FONTS / name), size)

    d.text((90, 62), "CACHET OFFICIEL NOVAPUB", font=f("SpaceGrotesk-700.ttf", 24), fill=(239, 140, 0))
    d.text((90, 96), "Tampon de l'entreprise — encre & ambre", font=f("SpaceGrotesk-700.ttf", 54), fill=(18, 20, 26))
    d.text((90, 170), "Rond Ø 50 mm et rectangulaire 70 × 30 mm · texte vectorisé · fichier 1:1 prêt à imprimer",
           font=f("Inter-400.ttf", 22), fill=(60, 66, 80))

    def place(png: Path, cx: int, cy: int, px_per_mm: float) -> None:
        im = Image.open(png).convert("RGBA")
        w_mm = im.width / 600 * 25.4
        h_mm = im.height / 600 * 25.4
        size = (round(w_mm * px_per_mm), round(h_mm * px_per_mm))
        im = im.resize(size, Image.LANCZOS)
        sheet.paste(im, (cx - size[0] // 2, cy - size[1] // 2), im)

    f_cap = f("Inter-600.ttf", 22)

    # Rangée 1 : les deux ronds (Ø 50 mm)
    place(round_color, 520, 545, 11.0)
    d.text((520, 848), "Rond — encre & ambre · Ø 50 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")
    place(round_mono, 1380, 545, 11.0)
    d.text((1380, 848), "Rond — 1 encre (tampon) · Ø 50 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")

    # Rangée 2 : rectangulaires 70 × 30 mm
    place(rect_color, 520, 1090, 8.6)
    d.text((520, 1252), "Rectangulaire — encre & ambre · 70 × 30 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")
    place(rect_mono, 1380, 1090, 8.6)
    d.text((1380, 1252), "Rectangulaire — 1 encre · 70 × 30 mm", font=f_cap, fill=(18, 20, 26), anchor="ma")

    # Pied
    d.line((90, H - 100, W - 90, H - 100), fill=(230, 223, 211), width=2)
    d.text((90, H - 78), "NOVAPUB  ·  WhatsApp +212 768 533 129  ·  novapub.ma@gmail.com",
           font=f("SpaceGrotesk-600.ttf", 22), fill=(18, 20, 26))
    sheet.save(out, optimize=True)


# ---------------------------------------------------------------------------
def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    PREV.mkdir(parents=True, exist_ok=True)

    # --- SVG sources --------------------------------------------------------
    round_color = OUT / "cachet_novapub_50mm.svg"
    round_mono = OUT / "cachet_novapub_50mm_encre.svg"
    rect_color = OUT / "cachet_novapub_rect_70x30.svg"
    rect_mono = OUT / "cachet_novapub_rect_70x30_encre.svg"
    round_color.write_text(svg_round(True), encoding="utf-8")
    round_mono.write_text(svg_round(False), encoding="utf-8")
    rect_color.write_text(svg_rect(True), encoding="utf-8")
    rect_mono.write_text(svg_rect(False), encoding="utf-8")

    # --- PDF à taille réelle ------------------------------------------------
    for svg in (round_color, round_mono, rect_color, rect_mono):
        inkscape(svg, svg.with_suffix(".pdf"))
    clean_pdf(round_color.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rond Ø 50 mm",
              subject="Cachet NOVAPUB (tampon) — encre & ambre, 50 × 50 mm")
    clean_pdf(round_mono.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rond Ø 50 mm (1 encre)",
              subject="Cachet NOVAPUB (tampon) — 1 encre #12141a, 50 × 50 mm")
    clean_pdf(rect_color.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rectangulaire 70 × 30 mm",
              subject="Cachet NOVAPUB (tampon) rectangulaire — encre & ambre, 70 × 30 mm")
    clean_pdf(rect_mono.with_suffix(".pdf"),
              title="NOVAPUB — Cachet officiel rectangulaire 70 × 30 mm (1 encre)",
              subject="Cachet NOVAPUB (tampon) rectangulaire — 1 encre #12141a, 70 × 30 mm")

    # --- PNG nets 600 dpi ---------------------------------------------------
    for svg in (round_color, round_mono, rect_color, rect_mono):
        inkscape(svg, svg.with_suffix(".png"), dpi=600)

    # --- Encre tamponnée (PNG transparents, couleurs conservées) -----------
    stampify(OUT / "cachet_novapub_50mm.png", OUT / "cachet_novapub_50mm_stamp.png", seed=11)
    stampify(OUT / "cachet_novapub_rect_70x30.png", OUT / "cachet_novapub_rect_70x30_stamp.png", seed=23)

    preview_sheet(
        OUT / "cachet_novapub_50mm.png",
        OUT / "cachet_novapub_50mm_encre.png",
        OUT / "cachet_novapub_rect_70x30.png",
        OUT / "cachet_novapub_rect_70x30_encre.png",
        PREV / "cachet_apercu.png",
    )

    for p in sorted(OUT.rglob("*")):
        if p.is_file() and p.suffix in (".svg", ".pdf", ".png"):
            print(f"  ✓ {p.relative_to(HERE)} — {p.stat().st_size / 1024:.0f} Ko")


if __name__ == "__main__":
    main()

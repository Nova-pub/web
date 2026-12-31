#!/usr/bin/env python3
"""Finalise l'enseigne NOVAPUB : boîtes TrimBox/BleedBox, traits de coupe,
aperçus PNG (enseigne + mockup façade), SVG vectoriel et métadonnées propres.

Usage (depuis la racine du dépôt) :
    node designs/kit_officiel/build_enseigne.mjs
    python3 designs/kit_officiel/finalize_enseigne.py
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pymupdf as fitz
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
KIT = ROOT / "designs" / "kit_officiel"
OUT = KIT / "enseigne"
PREV = OUT / "previews"
BUILD = ROOT / "designs" / ".build" / "kit_officiel"
FONTS = ROOT / "designs" / "fonts"

MM = 72 / 25.4  # 1 mm en points PDF

TRIM_W, TRIM_H = 2000, 600
BLEED = 10
MARK_MARGIN = 10  # marge blanche extérieure pour les traits de coupe

RAW = BUILD / "enseigne_raw.pdf"
OUT_PDF = OUT / "enseigne_novapub_2000x600_print.pdf"
OUT_SVG = OUT / "enseigne_novapub_2000x600.svg"
PREV_PNG = PREV / "enseigne_apercu.png"
PREV_MOCKUP = PREV / "enseigne_mockup.png"


def draw_crop_marks(page: fitz.Page, trim: fitz.Rect, bleed: fitz.Rect) -> None:
    """Traits de coupe dans la marge blanche, alignés sur le format fini."""
    shape = page.new_shape()
    # horizontaux (à hauteur des bords haut/bas du format fini)
    for y in (trim.y0, trim.y1):
        shape.draw_line((0, y), (bleed.x0, y))
        shape.draw_line((bleed.x1, y), (page.rect.width, y))
    # verticaux (à x des bords gauche/droite du format fini)
    for x in (trim.x0, trim.x1):
        shape.draw_line((x, 0), (x, bleed.y0))
        shape.draw_line((x, bleed.y1), (x, page.rect.height))
    shape.finish(color=(0, 0, 0), width=0.5, closePath=False)
    shape.commit()


def build_mockup(flat_png: Path, out_png: Path) -> None:
    """Mockup simple : enseigne lumineuse sur mur encre, halo ambre, légende."""
    W, H = 1800, 1125
    top, bot = (28, 31, 38), (10, 12, 16)
    img = Image.new("RGB", (W, H), top)
    px = img.load()
    for y in range(H):
        t = y / (H - 1)
        c = tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3))
        for x in range(W):
            px[x, y] = c

    draw = ImageDraw.Draw(img)
    for y in range(0, H, 150):
        draw.line([(0, y), (W, y)], fill=(37, 40, 48), width=2)
    for x in range(0, W, 450):
        draw.line([(x, 0), (x, H)], fill=(22, 25, 31), width=2)

    sign = Image.open(flat_png).convert("RGB")
    sw = 1420
    sh = round(sw * sign.height / sign.width)
    sign = sign.resize((sw, sh), Image.LANCZOS)
    sx, sy = (W - sw) // 2, 250

    # halo lumineux additif autour de l'enseigne
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.rounded_rectangle([sx - 70, sy - 50, sx + sw + 70, sy + sh + 110],
                         radius=70, fill=(78, 48, 12))
    glow = glow.filter(ImageFilter.GaussianBlur(75))
    img = ImageChops.add(img, glow)

    # ombre portée
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([sx + 8, sy + 24, sx + sw + 8, sy + sh + 30],
                         radius=18, fill=(0, 0, 0, 210))
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")

    # cadre aluminium + affiche
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([sx - 9, sy - 9, sx + sw + 9, sy + sh + 9],
                           radius=14, fill=(44, 48, 57))
    img.paste(sign, (sx, sy))

    # légende basse discrète
    band_h = 74
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, H - band_h, W, H], fill=(10, 12, 16))
    try:
        f1 = ImageFont.truetype(str(FONTS / "SpaceGrotesk-700.ttf"), 22)
        f2 = ImageFont.truetype(str(FONTS / "Inter-400.ttf"), 17)
    except Exception:
        f1 = f2 = ImageFont.load_default()
    draw.rectangle([0, H - band_h, W, H - band_h + 3], fill=(255, 159, 28))
    draw.text((60, H - band_h + 22), "NOVAPUB", font=f1, fill=(247, 244, 238))
    draw.text((208, H - band_h + 26), "ENSEIGNE LUMINEUSE  ·  2000 × 600 mm  ·  FOND PERDU 10 mm",
              font=f2, fill=(197, 199, 207))
    img.save(out_png, quality=92)


def main() -> None:
    if not RAW.exists():
        raise SystemExit("enseigne_raw.pdf introuvable — lancer node designs/kit_officiel/build_enseigne.mjs")

    PREV.mkdir(parents=True, exist_ok=True)
    src = fitz.open(RAW)
    raw_page = src[0]

    outer_w = (TRIM_W + 2 * (BLEED + MARK_MARGIN)) * MM
    outer_h = (TRIM_H + 2 * (BLEED + MARK_MARGIN)) * MM
    doc = fitz.open()
    page = doc.new_page(width=outer_w, height=outer_h)
    page.draw_rect(page.rect, color=None, fill=(1, 1, 1))

    raw_w = (TRIM_W + 2 * BLEED) * MM
    raw_h = (TRIM_H + 2 * BLEED) * MM
    off = (BLEED + MARK_MARGIN) * MM
    page.show_pdf_page(fitz.Rect(off, off, off + raw_w, off + raw_h), src, 0)

    trim = fitz.Rect(
        (MARK_MARGIN + BLEED) * MM, (MARK_MARGIN + BLEED) * MM,
        (MARK_MARGIN + BLEED + TRIM_W) * MM, (MARK_MARGIN + BLEED + TRIM_H) * MM,
    )
    bleed = fitz.Rect(
        MARK_MARGIN * MM, MARK_MARGIN * MM,
        (MARK_MARGIN + TRIM_W + 2 * BLEED) * MM,
        (MARK_MARGIN + TRIM_H + 2 * BLEED) * MM,
    )
    page.set_mediabox(fitz.Rect(0, 0, outer_w, outer_h))
    page.set_bleedbox(bleed)
    page.set_trimbox(trim)

    draw_crop_marks(page, trim, bleed)

    doc.set_metadata({
        "title": "NOVAPUB — Enseigne de façade 2000 × 600 mm",
        "author": "NOVAPUB",
        "subject": "Enseigne NOVAPUB — fond perdu 10 mm, TrimBox 2000 × 600 mm",
        "creator": "NOVAPUB",
        "producer": "NOVAPUB",
        "keywords": "NOVAPUB, enseigne, signalétique, Fès, Ink & Amber",
    })
    doc.save(OUT_PDF, garbage=4, deflate=True)
    doc.close()

    # Aperçu recadré sur le format fini
    d = fitz.open(OUT_PDF)
    p = d[0]
    scale = 2000 / trim.width
    pix = p.get_pixmap(matrix=fitz.Matrix(scale, scale), clip=trim, alpha=False)
    pix.save(PREV_PNG)
    print(f"  ✓ aperçu -> {PREV_PNG.relative_to(ROOT)} ({pix.width} × {pix.height} px)")

    # SVG vectoriel (format fini, sans bleed ni traits)
    tmp = fitz.open()
    tp = tmp.new_page(width=TRIM_W * MM, height=TRIM_H * MM)
    tp.show_pdf_page(tp.rect, d, 0, clip=trim)
    tmp_pdf = BUILD / "enseigne_trim.pdf"
    tmp.save(tmp_pdf, garbage=4, deflate=True)
    tmp.close()
    subprocess.run(
        ["pdftocairo", "-svg", "-f", "1", "-l", "1", str(tmp_pdf), str(OUT_SVG)],
        check=True,
    )
    d.close()
    print(f"  ✓ SVG    -> {OUT_SVG.relative_to(ROOT)} ({OUT_SVG.stat().st_size / 1024:.0f} Ko)")

    build_mockup(PREV_PNG, PREV_MOCKUP)
    print(f"  ✓ mockup -> {PREV_MOCKUP.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

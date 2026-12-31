#!/usr/bin/env python3
"""NOVAPUB print design builder — two-sided A2 poster + 85x55 mm business card.

Builds editable PPTX files and print-ready PDFs from the NOVAPUB "Ink & Amber"
design system (assets/js/config.js, docs/DESIGN.md).  Run from the repo root:

    python3 designs/build_designs.py

Outputs (in designs/):
  novapub_affiche_2faces_A2.pptx        editable, 2 slides (Face A / Face B)
  novapub_affiche_2faces_A2_print.pdf   A2 + 3 mm bleed, crop marks, trim/bleed boxes
  novapub_carte_visite_85x55.pptx       editable, 2 slides (Recto / Verso)
  novapub_carte_visite_85x55_print.pdf  85x55 mm + 3 mm bleed, crop marks
  previews/                             PNG previews + presentation boards
"""
from __future__ import annotations

import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Mm, Pt

ROOT = Path(__file__).resolve().parent.parent
DESIGNS = ROOT / "designs"
BUILD = DESIGNS / ".build"
PREVIEWS = DESIGNS / "previews"
FONTS = DESIGNS / "fonts"
PYLIB = BUILD / "pylib"
for p in (BUILD, PREVIEWS):
    p.mkdir(parents=True, exist_ok=True)
if str(PYLIB) not in sys.path:
    sys.path.insert(0, str(PYLIB))

# ------------------------------------------------------------------ brand
INK = "12141a"
INK_2 = "1a1d26"
INK_3 = "232733"
CREAM = "f7f4ee"
WHITE = "ffffff"
AMBER = "ff9f1c"
AMBER_600 = "ef8c00"
AMBER_700 = "b45309"
AMBER_100 = "fff2dd"
LINE = "e6dfd3"
MUTED = "7a8090"
BODY = "3c4250"
BODY_LIGHT = "c9ced8"
META_DARK = "8d94a3"

SITE = "https://nova-pub.github.io/web/"
SITE_LABEL = "nova-pub.github.io/web"
WA_DISPLAY = "+212 768 533 129"
WA_DIGITS = "212768533129"
EMAIL = "novapub.ma@gmail.com"
WA_QR = f"https://wa.me/{WA_DIGITS}?text=Bonjour%20NOVAPUB%2C%20je%20souhaite%20un%20devis."

SG = "Space Grotesk"
INTER = "Inter"
TAJ = "Tajawal"

FONT_FILES = {
    (SG, 400): FONTS / "SpaceGrotesk-400.ttf",
    (SG, 500): FONTS / "SpaceGrotesk-500.ttf",
    (SG, 600): FONTS / "SpaceGrotesk-600.ttf",
    (SG, 700): FONTS / "SpaceGrotesk-700.ttf",
    (INTER, 400): FONTS / "Inter-400.ttf",
    (INTER, 500): FONTS / "Inter-500.ttf",
    (INTER, 600): FONTS / "Inter-600.ttf",
    (INTER, 700): FONTS / "Inter-700.ttf",
    (TAJ, 400): FONTS / "Tajawal-Regular.ttf",
    (TAJ, 500): FONTS / "Tajawal-Medium.ttf",
    (TAJ, 700): FONTS / "Tajawal-Bold.ttf",
    (TAJ, 800): FONTS / "Tajawal-ExtraBold.ttf",
}

ASSETS = ROOT / "assets" / "img" / "p"
IMG = {
    "alucobond": ASSETS / "91d7819952254a51_original.webp",
    "neon": ASSETS / "d1c404dde3e04cdd_original.webp",
    "acrylic": ASSETS / "985add9e2334536a_original.webp",
    "gold": ASSETS / "9ef805e226f889a6_original.webp",
    "copper": ASSETS / "764885ad35513710_original.webp",
    "oneway": ASSETS / "9e38479818eb4000_original.webp",
    "red": ASSETS / "7fa3fef8cb60d771_original.webp",
}
LOGO = BUILD / "logo_mark.png"


def hexrgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def rgb(h: str) -> RGBColor:
    return RGBColor(*hexrgb(h))


def rgba(h: str, a: int = 255) -> tuple[int, int, int, int]:
    return (*hexrgb(h), a)


# ------------------------------------------------------------------ text metrics
def text_width_mm(text: str, font: str, weight: int, size_pt: float, spc_pt: float = 0.0) -> float:
    f = ImageFont.truetype(str(FONT_FILES[(font, weight)]), int(round(size_pt * 4)))
    base = f.getlength(text) / 4 * 0.352778
    if spc_pt and len(text) > 1:
        base += spc_pt * (len(text) - 1) * 0.352778
    return base


# ------------------------------------------------------------------ pptx helpers
def set_alpha(shape, alpha: float) -> None:
    """alpha 0..1 on a solid-filled shape."""
    solid = shape._element.spPr.find(qn("a:solidFill"))
    if solid is None:
        return
    clr = solid[0]
    for old in clr.findall(qn("a:alpha")):
        clr.remove(old)
    a = clr.makeelement(qn("a:alpha"), {"val": str(int(round(alpha * 100000)))})
    clr.append(a)


def add_rect(slide, x, y, w, h, fill=None, line=None, radius=None, alpha=None, line_w=0.5, line_alpha=None):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, Mm(x), Mm(y), Mm(w), Mm(h))
    if radius:
        shp.adjustments[0] = min(0.5, radius / min(w, h))
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = rgb(fill)
        if alpha is not None:
            set_alpha(shp, alpha)
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = rgb(line)
        shp.line.width = Pt(line_w)
        if line_alpha is not None:
            # line alpha: find a:ln/a:solidFill/a:srgbClr
            ln = shp._element.spPr.find(qn("a:ln"))
            if ln is not None:
                sf = ln.find(qn("a:solidFill"))
                if sf is not None:
                    clr = sf[0]
                    a = clr.makeelement(qn("a:alpha"), {"val": str(int(round(line_alpha * 100000)))})
                    clr.append(a)
    shp.shadow.inherit = False
    style = shp._element.find(qn("p:style"))
    if style is not None:
        shp._element.remove(style)
    return shp


def add_line(slide, x1, y1, x2, y2, color, width_pt=0.6, alpha=None):
    ln = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Mm(x1), Mm(y1), Mm(x2), Mm(y2))
    ln.line.color.rgb = rgb(color)
    ln.line.width = Pt(width_pt)
    if alpha is not None:
        sf = ln._element.spPr.find(qn("a:ln")).find(qn("a:solidFill"))
        if sf is not None:
            clr = sf[0]
            clr.append(clr.makeelement(qn("a:alpha"), {"val": str(int(round(alpha * 100000)))}))
    ln.shadow.inherit = False
    style = ln._element.find(qn("p:style"))
    if style is not None:
        ln._element.remove(style)
    return ln


def add_text(slide, x, y, w, h, paras, anchor=MSO_ANCHOR.TOP, margins=(0, 0, 0, 0)):
    """paras: list of dicts {runs:[{text,font,size,bold,color,spc,weight,cs}], align, line_spacing, space_before, space_after, rtl}"""
    box = slide.shapes.add_textbox(Mm(x), Mm(y), Mm(w), Mm(h))
    tf = box.text_frame
    tf.clear()
    tf.word_wrap = True
    tf.auto_size = None
    tf.margin_left, tf.margin_right, tf.margin_top, tf.margin_bottom = (Mm(v) for v in margins)
    tf.vertical_anchor = anchor
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = para.get("align", PP_ALIGN.LEFT)
        if para.get("line_spacing") is not None:
            p.line_spacing = para["line_spacing"]
        p.space_before = Pt(para.get("space_before", 0))
        p.space_after = Pt(para.get("space_after", 0))
        if para.get("rtl"):
            p._p.get_or_add_pPr().set("rtl", "1")
        for run in para["runs"]:
            r = p.add_run()
            r.text = run["text"]
            r.font.name = run["font"]
            r.font.size = Pt(run["size"])
            r.font.bold = bool(run.get("bold", False))
            r.font.color.rgb = rgb(run["color"])
            rPr = r._r.get_or_add_rPr()
            if run.get("spc") is not None:
                rPr.set("spc", str(int(round(run["spc"] * 100))))
            if run.get("cs"):
                cs = rPr.makeelement(qn("a:cs"), {"typeface": run["font"]})
                rPr.append(cs)
            if run.get("lang"):
                rPr.set("lang", run["lang"])
    return box


def add_pill(slide, x, y, text, *, size=7.0, fill=INK, color=CREAM, line=None, h=7.5,
             pad_x=3.2, font=INTER, weight=700, spc=0.8, align_center=True, min_w=0.0, line_w=0.5):
    tw = text_width_mm(text, font, weight, size, spc)
    w = max(min_w, tw + 2 * pad_x)
    add_rect(slide, x, y, w, h, fill=fill, line=line, radius=h / 2, line_w=line_w)
    add_text(
        slide, x, y, w, h,
        [{"runs": [{"text": text, "font": font, "size": size, "bold": weight >= 600, "color": color, "spc": spc}],
          "align": PP_ALIGN.CENTER if align_center else PP_ALIGN.LEFT}],
        anchor=MSO_ANCHOR.MIDDLE, margins=(0, 0, 0, 0),
    )
    return w


# ------------------------------------------------------------------ raster helpers
def crop_cover(im: Image.Image, w: int, h: int, focus=(0.5, 0.5), zoom=1.0) -> Image.Image:
    iw, ih = im.size
    target = w / h
    src = iw / ih
    if src > target:
        ch = ih / zoom
        cw = ch * target
    else:
        cw = iw / zoom
        ch = cw / target
    cx, cy = focus[0] * iw, focus[1] * ih
    left = min(max(cx - cw / 2, 0), iw - cw)
    top = min(max(cy - ch / 2, 0), ih - ch)
    return im.crop((int(left), int(top), int(left + cw), int(top + ch))).resize((w, h), Image.LANCZOS)


def make_tile(src: Path, w_mm: float, h_mm: float, out: Path, *, radius_mm=6.0, dpi=200,
              focus=(0.5, 0.5), zoom=1.0, border=None, border_w_mm=0.6) -> Path:
    W, H = int(round(w_mm / 25.4 * dpi)), int(round(h_mm / 25.4 * dpi))
    im = crop_cover(Image.open(src).convert("RGB"), W, H, focus, zoom)
    R = max(1, int(round(radius_mm / 25.4 * dpi)))
    mask = Image.new("L", (W * 2, H * 2), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, W * 2 - 1, H * 2 - 1), radius=R * 2, fill=255)
    mask = mask.resize((W, H), Image.LANCZOS)
    tile = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    tile.paste(im, (0, 0), mask)
    if border:
        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        b = max(1, int(round(border_w_mm / 25.4 * dpi)))
        ImageDraw.Draw(overlay).rounded_rectangle((b // 2, b // 2, W - 1 - b // 2, H - 1 - b // 2),
                                                  radius=R, outline=border, width=b)
        overlay.putalpha(Image.composite(overlay.getchannel("A"), Image.new("L", (W, H), 0), mask))
        tile = Image.alpha_composite(tile, overlay)
    tile.save(out)
    return out


def make_bg(w_mm: float, h_mm: float, out: Path, *, base: str, dot_color: str, dot_alpha=14,
            dot_step=5.0, dot_radius=0.22, glows=(), dpi=150, radius_mm=None) -> Path:
    W, H = int(round(w_mm / 25.4 * dpi)), int(round(h_mm / 25.4 * dpi))
    arr = np.empty((H, W, 3), dtype=np.float32)
    arr[:] = hexrgb(base)
    if glows:
        sw, sh = max(2, W // 4), max(2, H // 4)
        ys, xs = np.mgrid[0:sh, 0:sw].astype(np.float32)
        xs = (xs + 0.5) / sw * w_mm
        ys = (ys + 0.5) / sh * h_mm
        for cx, cy, rad, color, strength in glows:
            d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2) / rad
            g = np.exp(-(d ** 2) * 2.6).astype(np.float32)
            g = np.clip(g - 0.02, 0, 1)
            g_img = Image.fromarray((g * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
            g_full = np.asarray(g_img, dtype=np.float32) / 255.0
            col = np.array(hexrgb(color), dtype=np.float32)
            arr += g_full[..., None] * col[None, None, :] * strength
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    im = Image.fromarray(arr, "RGB").convert("RGBA")
    # dot grid
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    col = rgba(dot_color, dot_alpha)
    r = max(1.0, dot_radius / 25.4 * dpi)
    step = dot_step / 25.4 * dpi
    n = int(max(W, H) / step) + 2
    for i in range(n + 1):
        for j in range(n + 1):
            x, y = i * step, j * step
            if -r <= x <= W + r and -r <= y <= H + r:
                d.ellipse((x - r, y - r, x + r, y + r), fill=col)
    im = Image.alpha_composite(im, overlay)
    if radius_mm:
        R = int(round(radius_mm / 25.4 * dpi))
        mask = Image.new("L", (W * 2, H * 2), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, W * 2 - 1, H * 2 - 1), radius=R * 2, fill=255)
        mask = mask.resize((W, H), Image.LANCZOS)
        im.putalpha(mask)
        im.save(out)
    else:
        im.convert("RGB").save(out, quality=93, subsampling=0)
    return out


def make_qr(url: str, out: Path, *, px=1200, fg=INK, bg=AMBER, radius_mm=None, size_mm=None, dpi=600) -> Path:
    """QR with rounded data modules + square finder patterns (kept square for reliable scanning)."""
    import qrcode
    from qrcode.constants import ERROR_CORRECT_H

    qr = qrcode.QRCode(error_correction=ERROR_CORRECT_H, border=4, box_size=1)
    qr.add_data(url)
    qr.make(fit=True)
    m = qr.get_matrix()
    n = len(m)
    im = Image.new("RGBA", (px, px), rgba(bg))
    d = ImageDraw.Draw(im)
    cell = px / n
    # get_matrix() includes the 4-module quiet zone on every side
    finders = [(4, 4), (4, n - 11), (n - 11, 4)]

    def in_finder(r, c):
        return any(fr <= r < fr + 7 and fc <= c < fc + 7 for fr, fc in finders)

    for r in range(n):
        for c in range(n):
            if m[r][c] and not in_finder(r, c):
                x0, y0 = c * cell, r * cell
                d.rounded_rectangle((x0 + cell * 0.06, y0 + cell * 0.06, x0 + cell * 0.94, y0 + cell * 0.94),
                                    radius=cell * 0.24, fill=rgba(fg))
    for fr, fc in finders:
        x0, y0 = fc * cell, fr * cell
        d.rectangle((x0, y0, x0 + 7 * cell - 1, y0 + 7 * cell - 1), fill=rgba(fg))
        d.rectangle((x0 + cell, y0 + cell, x0 + 6 * cell - 1, y0 + 6 * cell - 1), fill=rgba(bg))
        d.rectangle((x0 + 2 * cell, y0 + 2 * cell, x0 + 5 * cell - 1, y0 + 5 * cell - 1), fill=rgba(fg))
    if radius_mm:
        R = int(round(radius_mm / 25.4 * dpi))
        mask = Image.new("L", (px * 2, px * 2), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, px * 2 - 1, px * 2 - 1), radius=R * 2, fill=255)
        mask = mask.resize((px, px), Image.LANCZOS)
        im.putalpha(mask)
    im.save(out)
    return out


def prepare_assets():
    """Generate background plates, tiles, QR codes once (trim-independent)."""
    # logo
    if not LOGO.exists():
        subprocess.run(
            ["inkscape", str(ROOT / "favicon.svg"), "--export-type=png",
             f"--export-filename={LOGO}", "--export-width=1024"],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )

    # Poster tiles (200 dpi, generous source upscale)
    tiles = {
        "alucobond": (226, 160, dict(radius_mm=6, focus=(0.5, 0.45), border=rgba(WHITE, 42), border_w_mm=0.6)),
        "neon": (142, 76.5, dict(radius_mm=6, focus=(0.5, 0.45), border=rgba(AMBER, 220), border_w_mm=0.7)),
        "acrylic": (142, 76.5, dict(radius_mm=6, focus=(0.5, 0.55), border=rgba(WHITE, 42), border_w_mm=0.6)),
        "gold": (120.667, 103, dict(radius_mm=6, focus=(0.5, 0.5), border=rgba(WHITE, 42), border_w_mm=0.6)),
        "copper": (120.667, 103, dict(radius_mm=6, focus=(0.5, 0.5), border=rgba(WHITE, 42), border_w_mm=0.6)),
        "oneway": (120.667, 103, dict(radius_mm=6, focus=(0.5, 0.5), border=rgba(WHITE, 42), border_w_mm=0.6)),
    }
    for name, (w, h, kw) in tiles.items():
        make_tile(IMG[name], w, h, BUILD / f"poster_tile_{name}.png", dpi=200, **kw)

    # Card tiles (600 dpi)
    card_tiles = {
        "neon": (23.5, 13.0, dict(radius_mm=1.8, focus=(0.5, 0.45), border=rgba(AMBER, 220), border_w_mm=0.25)),
        "gold": (23.5, 13.0, dict(radius_mm=1.8, focus=(0.5, 0.5), border=rgba(WHITE, 38), border_w_mm=0.25)),
        "acrylic": (23.5, 13.0, dict(radius_mm=1.8, focus=(0.5, 0.55), border=rgba(WHITE, 38), border_w_mm=0.25)),
    }
    for name, (w, h, kw) in card_tiles.items():
        make_tile(IMG[name], w, h, BUILD / f"card_tile_{name}.png", dpi=600, **kw)

    # Face B photo strip (200 dpi)
    strip = {
        "neon": (88.75, 34.0, dict(radius_mm=4, focus=(0.5, 0.45), border=rgba(AMBER, 220), border_w_mm=0.5)),
        "alucobond": (88.75, 34.0, dict(radius_mm=4, focus=(0.5, 0.5), border=rgba(LINE, 255), border_w_mm=0.5)),
        "gold": (88.75, 34.0, dict(radius_mm=4, focus=(0.5, 0.5), border=rgba(LINE, 255), border_w_mm=0.5)),
        "acrylic": (88.75, 34.0, dict(radius_mm=4, focus=(0.5, 0.55), border=rgba(LINE, 255), border_w_mm=0.5)),
    }
    for name, (w, h, kw) in strip.items():
        make_tile(IMG[name], w, h, BUILD / f"strip_tile_{name}.png", dpi=200, **kw)

    # CTA panel plate (rounded ink panel with glow)
    make_bg(376, 140, BUILD / "panel_cta.png", base=INK, dot_color=WHITE, dot_alpha=13,
            dot_step=5.0, dot_radius=0.2,
            glows=[(345, 50, 190, AMBER, 0.22), (35, 140, 150, AMBER, 0.08)],
            dpi=200, radius_mm=6)

    # QR codes
    make_qr(WA_QR, BUILD / "qr_whatsapp.png", px=1200, fg=INK, bg=AMBER, radius_mm=4.0, dpi=600)
    make_qr(SITE, BUILD / "qr_site.png", px=1200, fg=INK, bg=AMBER, radius_mm=3.0, dpi=600)


# ------------------------------------------------------------------ poster
A2_W, A2_H = 420.0, 594.0


def build_poster(bleed: float = 0.0) -> Presentation:
    prs = Presentation()
    prs.slide_width = Mm(A2_W + 2 * bleed)
    prs.slide_height = Mm(A2_H + 2 * bleed)
    blank = prs.slide_layouts[6]
    o = bleed  # offset for all trim-relative coordinates

    # backgrounds per bleed size
    bg_a = BUILD / f"bg_poster_a_bleed{bleed:g}.jpg"
    bg_b = BUILD / f"bg_poster_b_bleed{bleed:g}.jpg"
    pw, ph = A2_W + 2 * bleed, A2_H + 2 * bleed
    make_bg(pw, ph, bg_a, base=INK, dot_color=WHITE, dot_alpha=14, dot_step=5.0, dot_radius=0.22,
            glows=[(360 + bleed, 45 + bleed, 270, AMBER, 0.21),
                   (10 + bleed, 590 + bleed, 240, AMBER, 0.11),
                   (185 + bleed, 175 + bleed, 210, AMBER, 0.045)], dpi=150)
    make_bg(pw, ph, bg_b, base=CREAM, dot_color=INK, dot_alpha=12, dot_step=5.0, dot_radius=0.22,
            glows=[(365 + bleed, 40 + bleed, 270, AMBER, 0.12),
                   (5 + bleed, 590 + bleed, 220, AMBER, 0.07)], dpi=150)

    # ============================================================ FACE A
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Face A — Faites briller votre marque")
    s.shapes.add_picture(str(bg_a), 0, 0, prs.slide_width, prs.slide_height)

    # header
    s.shapes.add_picture(str(LOGO), Mm(22 + o), Mm(18.5 + o), Mm(21), Mm(21))
    add_text(s, 48 + o, 19.0 + o, 120, 15, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 30, "bold": True, "color": CREAM, "spc": -0.5},
            {"text": "PUB", "font": SG, "size": 30, "bold": True, "color": AMBER, "spc": -0.5},
        ],
    }])
    add_text(s, 48.6 + o, 34.2 + o, 235, 6, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 7.0, "bold": True, "color": META_DARK, "spc": 1.35}],
    }])
    # top-right face pill
    face_w = text_width_mm("01 / 02  ·  MAROC", INTER, 700, 7.0, 1.2) + 2 * 4.0
    add_pill(s, 398 - face_w + o, 24.5 + o, "01 / 02  ·  MAROC", size=7.0, fill=INK_2, color=CREAM,
             line="3a4050", h=8.2, pad_x=4.0, spc=1.2, line_w=0.5)

    # kicker
    add_rect(s, 22 + o, 59.5 + o, 9.0, 1.6, fill=AMBER, radius=0.8)
    add_text(s, 35 + o, 56.2 + o, 330, 7, [{
        "runs": [{"text": "POUR LES PROS DE LA COMMUNICATION VISUELLE", "font": INTER, "size": 8.8,
                  "bold": True, "color": AMBER, "spc": 2.1}],
    }])

    # headline
    add_text(s, 21.2 + o, 64.5 + o, 378, 86, [
        {"runs": [{"text": "FAITES ", "font": SG, "size": 118, "bold": True, "color": CREAM, "spc": -2.2},
                  {"text": "BRILLER", "font": SG, "size": 118, "bold": True, "color": AMBER, "spc": -2.2}],
         "line_spacing": 0.88},
        {"runs": [{"text": "VOTRE MARQUE.", "font": SG, "size": 118, "bold": True, "color": CREAM, "spc": -2.2}],
         "line_spacing": 0.88},
    ])

    # subcopy left + Arabic right
    add_text(s, 22 + o, 157.5 + o, 238, 28, [{
        "runs": [{"text": "Supports souples & rigides, néon LED, plexiglas, films, colles et outillage : "
                          "tout ce qu'il faut pour passer de l'idée au visible.", "font": INTER,
                  "size": 14.0, "color": BODY_LIGHT}],
        "line_spacing": 1.36,
    }])
    add_text(s, 282 + o, 156.0 + o, 116, 12, [{
        "runs": [{"text": "شريكك في المواد الإشهارية", "font": TAJ, "size": 20, "bold": True, "color": AMBER, "cs": True, "lang": "ar-MA"}],
        "align": PP_ALIGN.RIGHT, "rtl": True,
    }])
    add_text(s, 282 + o, 168.5 + o, 116, 12, [{
        "runs": [{"text": "مواد إشهارية ومستلزمات الطباعة في المغرب", "font": TAJ, "size": 10.0, "bold": False, "color": BODY_LIGHT, "cs": True, "lang": "ar-MA"}],
        "align": PP_ALIGN.RIGHT, "rtl": True,
    }])

    # mosaic
    def tile(name, x, y, w, h, label, *, pill_fill=INK, pill_color=CREAM, pill_x_off=6.0, pill_y_off=6.5):
        s.shapes.add_picture(str(BUILD / f"poster_tile_{name}.png"), Mm(x + o), Mm(y + o), Mm(w), Mm(h))
        if label:
            add_pill(s, x + o + pill_x_off, y + o + h - 13.8 - (pill_y_off - 6.5), label, size=7.0,
                     fill=pill_fill, color=pill_color, h=7.4, pad_x=3.2, spc=0.8)

    my = 186.0
    tile("alucobond", 22, my, 226, 160, "SUPPORTS RIGIDES")
    tile("neon", 256, my, 142, 76.5, "ÉCLAIRAGE LED", pill_fill=AMBER, pill_color=INK)
    tile("acrylic", 256, my + 83.5, 142, 76.5, "PLEXIGLAS COULÉ")
    tile("gold", 22, my + 167, 120.667, 103, "FLEX MÉTALLISÉ")
    tile("copper", 149.667, my + 167, 120.667, 103, "FINITIONS CUIVRE")
    tile("oneway", 277.333, my + 167, 120.667, 103, "ONE WAY VISION")

    # stats row
    stats = [("252", "RÉFÉRENCES PRO"), ("8", "FAMILLES DE PRODUITS"), ("48 H", "POUR VOTRE DEVIS")]
    for i, (val, lab) in enumerate(stats):
        x = 22 + i * 80
        add_rect(s, x + o, 470 + o, 5.0, 1.6, fill=AMBER, radius=0.8)
        add_text(s, x + o, 475 + o, 76, 20, [{
            "runs": [{"text": val, "font": SG, "size": 34, "bold": True, "color": CREAM, "spc": -0.8}],
        }])
        add_text(s, x + o, 494.5 + o, 74, 14, [{
            "runs": [{"text": lab, "font": INTER, "size": 7.0, "bold": True, "color": META_DARK, "spc": 1.2}],
            "line_spacing": 1.1,
        }])
    add_line(s, 22 + o, 507.5 + o, 250 + o, 507.5 + o, "2e3340", 0.5)
    add_text(s, 22 + o, 513.0 + o, 240, 8, [{
        "runs": [{"text": "Un conseiller dédié vous répond sur WhatsApp en moins d'une heure.", "font": INTER,
                  "size": 9.2, "color": META_DARK}],
    }])

    # cream CTA card
    add_rect(s, 270 + o, 467 + o, 128, 85, fill=CREAM, radius=5)
    add_text(s, 282 + o, 476 + o, 104, 6, [{
        "runs": [{"text": "DEVIS GRATUIT  ·  RÉPONSE RAPIDE", "font": INTER, "size": 6.8, "bold": True,
                  "color": AMBER_700, "spc": 1.15}],
    }])
    add_text(s, 282 + o, 484.5 + o, 104, 12, [{
        "runs": [{"text": "Parlons de votre projet.", "font": SG, "size": 15.5, "bold": True, "color": INK, "spc": -0.2}],
    }])
    add_text(s, 282 + o, 497 + o, 108, 16, [{
        "runs": [{"text": WA_DISPLAY, "font": SG, "size": 20, "bold": True, "color": INK, "spc": -0.3}],
    }])
    add_text(s, 282 + o, 516 + o, 104, 14, [
        {"runs": [{"text": "WhatsApp · Devis sous 48 h", "font": INTER, "size": 7.8, "bold": True, "color": BODY}]},
        {"runs": [{"text": "Livraison partout au Maroc", "font": INTER, "size": 7.8, "color": "5b6270"}],
         "space_before": 1.5},
    ])
    add_text(s, 282 + o, 535.5 + o, 106, 8, [{
        "runs": [
            {"text": EMAIL, "font": INTER, "size": 7.2, "color": "5b6270"},
            {"text": "   ·   ", "font": INTER, "size": 7.2, "color": "9a9385"},
            {"text": SITE_LABEL, "font": INTER, "size": 7.2, "color": "5b6270"},
        ],
    }])
    # small amber arrow block in CTA
    add_rect(s, 372 + o, 477 + o, 16, 8.5, fill=AMBER, radius=4.25)
    add_text(s, 372 + o, 477 + o, 16, 8.5, [{
        "runs": [{"text": "→", "font": INTER, "size": 11, "bold": True, "color": INK}],
        "align": PP_ALIGN.CENTER,
    }], anchor=MSO_ANCHOR.MIDDLE)

    # bottom amber bar (extends through bleed)
    add_rect(s, -bleed, 570 + o, A2_W + 2 * bleed, 24 + bleed, fill=AMBER)
    add_text(s, 22 + o, 570 + o, 230, 24, [{
        "runs": [{"text": "DEVIS SOUS 48 H  ·  LIVRAISON PARTOUT AU MAROC", "font": INTER, "size": 8.4,
                  "bold": True, "color": INK, "spc": 1.0}],
    }], anchor=MSO_ANCHOR.MIDDLE)
    add_text(s, 250 + o, 570 + o, 148, 24, [{
        "runs": [{"text": SITE_LABEL.upper(), "font": INTER, "size": 8.4, "bold": True, "color": INK, "spc": 1.0}],
        "align": PP_ALIGN.RIGHT,
    }], anchor=MSO_ANCHOR.MIDDLE)

    # ============================================================ FACE B
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Face B — 8 familles, 252 références")
    s.shapes.add_picture(str(bg_b), 0, 0, prs.slide_width, prs.slide_height)

    # header (ink wordmark on cream)
    s.shapes.add_picture(str(LOGO), Mm(22 + o), Mm(18.5 + o), Mm(21), Mm(21))
    add_text(s, 48 + o, 19.0 + o, 120, 15, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 30, "bold": True, "color": INK, "spc": -0.5},
            {"text": "PUB", "font": SG, "size": 30, "bold": True, "color": AMBER_600, "spc": -0.5},
        ],
    }])
    add_text(s, 48.6 + o, 34.2 + o, 235, 6, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 7.0, "bold": True, "color": "6b6659", "spc": 1.35}],
    }])
    face_w = text_width_mm("02 / 02  ·  CATALOGUE & DEVIS", INTER, 700, 7.0, 1.2) + 2 * 4.0
    add_pill(s, 398 - face_w + o, 24.5 + o, "02 / 02  ·  CATALOGUE & DEVIS", size=7.0, fill=WHITE,
             color=INK, line=LINE, h=8.2, pad_x=4.0, spc=1.2, line_w=0.6)

    # kicker + headline
    add_rect(s, 22 + o, 59.5 + o, 9.0, 1.6, fill=AMBER_600, radius=0.8)
    add_text(s, 35 + o, 56.2 + o, 330, 7, [{
        "runs": [{"text": "LE CATALOGUE PROFESSIONNEL, EN UN COUP D'ŒIL", "font": INTER, "size": 8.8,
                  "bold": True, "color": AMBER_700, "spc": 2.1}],
    }])
    add_text(s, 21.2 + o, 63.0 + o, 378, 76, [
        {"runs": [{"text": "8 FAMILLES.", "font": SG, "size": 100, "bold": True, "color": INK, "spc": -2.0}],
         "line_spacing": 0.86},
        {"runs": [{"text": "252 RÉFÉRENCES.", "font": SG, "size": 100, "bold": True, "color": INK, "spc": -2.0}],
         "line_spacing": 0.86},
    ])
    add_text(s, 22 + o, 141.5 + o, 330, 20, [{
        "runs": [{"text": "Tout pour l'impression, la signalétique et l'éclairage LED — réuni chez un seul "
                          "fournisseur, livré partout au Maroc.", "font": INTER, "size": 12.5, "color": BODY}],
        "line_spacing": 1.3,
    }])

    # category cards
    cards = [
        ("01", "SUPPORTS SOUPLES", "Films adhésifs, bâches, vinyles de découpe, flex et transferts pour l'impression grand format."),
        ("02", "SUPPORTS RIGIDES", "Alucobond, Plexiglas, PVC, panneaux et plaques pour enseignes, agencement et lettres en relief."),
        ("03", "ÉCLAIRAGE & SOLUTIONS LED", "Néons flexibles, rubans, pixels, alimentations et contrôleurs pour enseignes et éclairage linéaire."),
        ("04", "SUPPORT PLV & PRÉSENTOIRS", "Présentoirs, affichage et solutions de présentation pour salons, points de vente et événements."),
        ("05", "COLLES & ADHÉSIFS", "Colles, mastics, silicones et rubans double face pour l'assemblage, la fixation et la finition."),
        ("06", "CONSOMMABLES", "Encres, films, toners et fournitures pour l'impression, le transfert, la sublimation et la découpe."),
        ("07", "OUTILLAGE & ÉQUIPEMENTS", "Machines et outils pour la pose, la découpe, le façonnage, le transfert à chaud et le CNC."),
        ("08", "ACCESSOIRES & DIVERS", "Fixations, pièces de rechange et fournitures complémentaires pour la production et la signalétique."),
    ]
    cw, ch, gap = 88.75, 66.0, 7.0
    gy0 = 160.0
    for idx, (num, name, desc) in enumerate(cards):
        col, row = idx % 4, idx // 4
        x = 22 + col * (cw + gap)
        y = gy0 + row * (ch + gap)
        add_rect(s, x + o, y + o, cw, ch, fill=WHITE, line=LINE, radius=4.0, line_w=0.6)
        add_text(s, x + 5.0 + o, y + 4.8 + o, 24, 5, [{
            "runs": [{"text": num, "font": SG, "size": 8.2, "bold": True, "color": AMBER_700, "spc": 0.8}],
        }])
        add_rect(s, x + cw - 9.0 + o, y + 5.6 + o, 3.6, 3.6, fill=AMBER, radius=1.0)
        add_text(s, x + 5.0 + o, y + 13.0 + o, cw - 10.0, 9, [{
            "runs": [{"text": name, "font": SG, "size": 10.8, "bold": True, "color": INK, "spc": -0.1}],
            "line_spacing": 0.96,
        }])
        add_text(s, x + 5.0 + o, y + 25.0 + o, cw - 10.0, 28, [{
            "runs": [{"text": desc, "font": INTER, "size": 8.2, "color": "5b6270"}],
            "line_spacing": 1.24,
        }])
        add_line(s, x + 5.0 + o, y + 55.5 + o, x + cw - 5.0 + o, y + 55.5 + o, LINE, 0.5)
        add_text(s, x + 5.0 + o, y + 58.2 + o, cw - 10.0, 5, [{
            "runs": [
                {"text": "DÉCOUVRIR", "font": INTER, "size": 6.2, "bold": True, "color": AMBER_700, "spc": 1.1},
                {"text": "   →", "font": INTER, "size": 7.0, "bold": True, "color": AMBER_700},
            ],
        }])

    # steps
    add_text(s, 22 + o, 316.5 + o, 250, 6, [{
        "runs": [{"text": "COMMENT ÇA MARCHE", "font": INTER, "size": 8.8, "bold": True, "color": AMBER_700, "spc": 2.1}],
    }])
    steps = [
        ("1", "Choisissez vos références", "Sur le site ou dans le catalogue PDF : ajoutez vos produits et quantités."),
        ("2", "Envoyez votre liste", "Sur WhatsApp, par message ou via le formulaire de devis."),
        ("3", "Recevez votre devis", "Sous 48 h : stock, tarif et délai. Livraison partout au Maroc."),
    ]
    for i, (num, title, desc) in enumerate(steps):
        x = 22 + i * (120.667 + 7.0)
        add_rect(s, x + o, 331.0 + o, 11.0, 11.0, fill=AMBER, radius=5.5)
        add_text(s, x + o, 331.0 + o, 11.0, 11.0, [{
            "runs": [{"text": num, "font": SG, "size": 13.0, "bold": True, "color": INK}],
            "align": PP_ALIGN.CENTER,
        }], anchor=MSO_ANCHOR.MIDDLE)
        add_text(s, x + 15.0 + o, 330.0 + o, 104, 9, [{
            "runs": [{"text": title, "font": SG, "size": 11.2, "bold": True, "color": INK, "spc": -0.1}],
        }])
        add_text(s, x + 15.0 + o, 339.8 + o, 102, 22, [{
            "runs": [{"text": desc, "font": INTER, "size": 7.9, "color": "5b6270"}],
            "line_spacing": 1.22,
        }])
    for i in range(2):
        x = 22 + i * 127.667 + 13.0
        add_line(s, x + o, 336.5 + o, 22 + (i + 1) * 127.667 - 4.5 + o, 336.5 + o, "d8cfc0", 0.8)

    # photo strip (4 curated product tiles)
    strip = ["neon", "alucobond", "gold", "acrylic"]
    for i, name in enumerate(strip):
        x = 22 + i * (88.75 + 7.0)
        s.shapes.add_picture(str(BUILD / f"strip_tile_{name}.png"), Mm(x + o), Mm(368 + o), Mm(88.75), Mm(34))

    # CTA panel
    s.shapes.add_picture(str(BUILD / "panel_cta.png"), Mm(22 + o), Mm(412 + o), Mm(376), Mm(140))
    add_text(s, 40 + o, 428 + o, 220, 6, [{
        "runs": [{"text": "DEVIS GRATUIT  ·  CONSEIL DÉDIÉ", "font": INTER, "size": 8.0, "bold": True,
                  "color": AMBER, "spc": 1.8}],
    }])
    add_text(s, 39 + o, 436 + o, 236, 38, [
        {"runs": [{"text": "ENVOYEZ VOTRE LISTE.", "font": SG, "size": 31, "bold": True, "color": CREAM, "spc": -0.6}],
         "line_spacing": 0.92},
        {"runs": [{"text": "ON S'OCCUPE DU RESTE.", "font": SG, "size": 31, "bold": True, "color": AMBER, "spc": -0.6}],
         "line_spacing": 0.92},
    ])
    add_text(s, 40 + o, 480 + o, 210, 22, [{
        "runs": [{"text": "Un conseiller dédié vous répond en moins d'une heure, du samedi au vendredi. "
                          "Devis sous 48 h et livraison partout au Maroc.", "font": INTER, "size": 10.0, "color": BODY_LIGHT}],
        "line_spacing": 1.3,
    }])
    add_text(s, 40 + o, 505 + o, 90, 6, [{
        "runs": [{"text": "WHATSAPP", "font": INTER, "size": 7.0, "bold": True, "color": AMBER, "spc": 1.4}],
    }])
    add_text(s, 40 + o, 510.5 + o, 180, 14, [{
        "runs": [{"text": WA_DISPLAY, "font": SG, "size": 20, "bold": True, "color": CREAM, "spc": -0.3}],
    }])
    add_text(s, 40 + o, 528 + o, 238, 10, [{
        "runs": [
            {"text": EMAIL, "font": INTER, "size": 8.8, "bold": True, "color": BODY_LIGHT},
            {"text": "   ·   ", "font": INTER, "size": 8.8, "color": "5b6270"},
            {"text": SITE_LABEL, "font": INTER, "size": 8.8, "bold": True, "color": BODY_LIGHT},
        ],
    }])
    # QR block
    add_rect(s, 296 + o, 426 + o, 76, 76, fill=AMBER, radius=5)
    s.shapes.add_picture(str(BUILD / "qr_whatsapp.png"), Mm(296 + o), Mm(426 + o), Mm(76), Mm(76))
    add_text(s, 288 + o, 507 + o, 92, 18, [{
        "runs": [{"text": "SCANNEZ POUR DEMANDER", "font": INTER, "size": 7.0, "bold": True, "color": CREAM, "spc": 1.0}],
        "align": PP_ALIGN.CENTER,
    }, {
        "runs": [{"text": "VOTRE DEVIS SUR WHATSAPP", "font": INTER, "size": 7.0, "bold": True, "color": CREAM, "spc": 1.0}],
        "align": PP_ALIGN.CENTER,
    }])
    add_text(s, 288 + o, 526 + o, 92, 8, [{
        "runs": [{"text": "Réponse en moins d'une heure", "font": INTER, "size": 7.2, "color": META_DARK}],
        "align": PP_ALIGN.CENTER,
    }])

    # bottom amber bar
    add_rect(s, -bleed, 570 + o, A2_W + 2 * bleed, 24 + bleed, fill=AMBER)
    add_text(s, 22 + o, 570 + o, 230, 24, [{
        "runs": [{"text": "DEVIS SOUS 48 H  ·  LIVRAISON PARTOUT AU MAROC", "font": INTER, "size": 8.4,
                  "bold": True, "color": INK, "spc": 1.0}],
    }], anchor=MSO_ANCHOR.MIDDLE)
    add_text(s, 250 + o, 570 + o, 148, 24, [{
        "runs": [{"text": SITE_LABEL.upper(), "font": INTER, "size": 8.4, "bold": True, "color": INK, "spc": 1.0}],
        "align": PP_ALIGN.RIGHT,
    }], anchor=MSO_ANCHOR.MIDDLE)

    return prs


# ------------------------------------------------------------------ business card
CARD_W, CARD_H = 85.0, 55.0


def build_card(bleed: float = 0.0) -> Presentation:
    prs = Presentation()
    prs.slide_width = Mm(CARD_W + 2 * bleed)
    prs.slide_height = Mm(CARD_H + 2 * bleed)
    blank = prs.slide_layouts[6]
    o = bleed
    cw, ch = CARD_W + 2 * bleed, CARD_H + 2 * bleed

    bg_f = BUILD / f"bg_card_front_bleed{bleed:g}.jpg"
    bg_b = BUILD / f"bg_card_back_bleed{bleed:g}.jpg"
    make_bg(cw, ch, bg_f, base=INK, dot_color=WHITE, dot_alpha=14, dot_step=3.4, dot_radius=0.14,
            glows=[(72 + bleed, 2 + bleed, 52, AMBER, 0.26), (5 + bleed, 58 + bleed, 40, AMBER, 0.13)], dpi=300)
    make_bg(cw, ch, bg_b, base=CREAM, dot_color=INK, dot_alpha=12, dot_step=3.4, dot_radius=0.14,
            glows=[(82 + bleed, 56 + bleed, 48, AMBER, 0.10)], dpi=300)

    # ============================================================ FRONT
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Recto — Faites briller votre marque")
    s.shapes.add_picture(str(bg_f), 0, 0, prs.slide_width, prs.slide_height)

    # header
    s.shapes.add_picture(str(LOGO), Mm(5.4 + o), Mm(5.2 + o), Mm(8.8), Mm(8.8))
    add_text(s, 15.2 + o, 5.1 + o, 36, 7, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 11.8, "bold": True, "color": CREAM, "spc": -0.25},
            {"text": "PUB", "font": SG, "size": 11.8, "bold": True, "color": AMBER, "spc": -0.25},
        ],
    }])
    add_text(s, 15.4 + o, 10.6 + o, 38, 4, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES · MAROC", "font": INTER, "size": 4.0, "bold": True,
                  "color": META_DARK, "spc": 0.55}],
    }])

    # headline
    add_text(s, 5.2 + o, 21.0 + o, 48, 16, [
        {"runs": [{"text": "FAITES BRILLER", "font": SG, "size": 14.6, "bold": True, "color": CREAM, "spc": -0.35}],
         "line_spacing": 0.9},
        {"runs": [{"text": "VOTRE MARQUE.", "font": SG, "size": 14.6, "bold": True, "color": AMBER, "spc": -0.35}],
         "line_spacing": 0.9},
    ])
    add_text(s, 5.4 + o, 37.2 + o, 47, 6, [{
        "runs": [{"text": "Matériaux publicitaires & fournitures d'impression", "font": INTER, "size": 5.2, "color": BODY_LIGHT}],
        "line_spacing": 1.2,
    }])
    add_text(s, 5.4 + o, 46.0 + o, 47, 4, [{
        "runs": [{"text": "DEVIS SOUS 48 H  ·  LIVRAISON PARTOUT AU MAROC", "font": INTER, "size": 4.2,
                  "bold": True, "color": AMBER, "spc": 0.5}],
    }])

    # right mosaic
    for name, y in (("neon", 5.4), ("gold", 21.0), ("acrylic", 36.6)):
        s.shapes.add_picture(str(BUILD / f"card_tile_{name}.png"), Mm(56.0 + o), Mm(y + o), Mm(23.5), Mm(13.0))

    # ============================================================ BACK
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Verso — Contacts & QR")
    s.shapes.add_picture(str(bg_b), 0, 0, prs.slide_width, prs.slide_height)

    # header
    s.shapes.add_picture(str(LOGO), Mm(5.4 + o), Mm(5.2 + o), Mm(8.2), Mm(8.2))
    add_text(s, 14.8 + o, 5.1 + o, 38, 7, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 11.8, "bold": True, "color": INK, "spc": -0.25},
            {"text": "PUB", "font": SG, "size": 11.8, "bold": True, "color": AMBER_600, "spc": -0.25},
        ],
    }])
    add_text(s, 15.0 + o, 10.6 + o, 50, 4, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER, "size": 3.6,
                  "bold": True, "color": "6b6659", "spc": 0.42}],
    }])
    pw = text_width_mm("DEVIS GRATUIT", INTER, 700, 4.4, 0.5) + 2 * 2.2
    add_pill(s, 79.6 - pw + o, 5.8 + o, "DEVIS GRATUIT", size=4.4, fill=AMBER, color=INK, h=4.6, pad_x=2.2, spc=0.5)
    add_line(s, 5.4 + o, 16.0 + o, 79.6 + o, 16.0 + o, LINE, 0.6)

    # contact block
    def contact(label, value, y, size=8.0, font=INTER, weight=700, color=INK):
        add_text(s, 5.4 + o, y + o, 48, 3.2, [{
            "runs": [{"text": label, "font": INTER, "size": 4.8, "bold": True, "color": AMBER_700, "spc": 0.75}],
        }])
        add_text(s, 5.4 + o, y + 3.2 + o, 50, 7, [{
            "runs": [{"text": value, "font": font, "size": size, "bold": weight >= 600, "color": color,
                      "spc": -0.15 if font == SG else 0.0}],
        }])

    contact("WHATSAPP", WA_DISPLAY, 19.2, size=10.4, font=SG)
    contact("EMAIL", EMAIL, 30.4, size=7.4, font=INTER)
    contact("SITE WEB", SITE_LABEL, 40.2, size=7.4, font=INTER)

    # QR block
    add_rect(s, 58.0 + o, 19.6 + o, 21.6, 21.6, fill=AMBER, radius=2.6)
    s.shapes.add_picture(str(BUILD / "qr_site.png"), Mm(58.0 + o), Mm(19.6 + o), Mm(21.6), Mm(21.6))
    add_text(s, 56.0 + o, 42.4 + o, 25.6, 7, [
        {"runs": [{"text": "SCANNEZ POUR OUVRIR", "font": INTER, "size": 4.3, "bold": True, "color": INK, "spc": 0.45}],
         "align": PP_ALIGN.CENTER},
        {"runs": [{"text": "LE CATALOGUE EN LIGNE", "font": INTER, "size": 4.3, "bold": True, "color": INK, "spc": 0.45}],
         "align": PP_ALIGN.CENTER},
    ])

    # bottom amber strip
    add_rect(s, -bleed, 51.8 + o, CARD_W + 2 * bleed, 3.2 + bleed, fill=AMBER)
    add_text(s, 5.4 + o, 51.8 + o, 50, 3.2, [{
        "runs": [{"text": "NOVAPUB  ·  CONSEIL DÉDIÉ  ·  RÉPONSE RAPIDE", "font": INTER, "size": 4.2,
                  "bold": True, "color": INK, "spc": 0.45}],
    }], anchor=MSO_ANCHOR.MIDDLE)
    add_text(s, 56.0 + o, 51.8 + o, 23.6, 3.2, [{
        "runs": [{"text": "DEVIS SOUS 48 H", "font": INTER, "size": 4.2, "bold": True, "color": INK, "spc": 0.45}],
        "align": PP_ALIGN.RIGHT,
    }], anchor=MSO_ANCHOR.MIDDLE)

    return prs


# ------------------------------------------------------------------ export helpers
def set_metadata(prs: Presentation, title: str, subject: str, keywords: str):
    cp = prs.core_properties
    cp.title = title
    cp.subject = subject
    cp.author = "NOVAPUB"
    cp.last_modified_by = "NOVAPUB"
    cp.comments = ""
    cp.keywords = keywords
    cp.category = "Print design"
    cp.revision = 1


def export_pdf(pptx_path: Path, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    profile = BUILD / "lo_profile"
    cmd = [
        "libreoffice", "--headless", f"-env:UserInstallation=file://{profile}",
        "--convert-to", "pdf", "--outdir", str(out_dir), str(pptx_path),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return out_dir / (pptx_path.stem + ".pdf")


def add_crop_marks(pdf_in: Path, pdf_out: Path, trim_w_mm: float, trim_h_mm: float, bleed_mm: float,
                   face_colors: list[str]):
    import fitz  # PyMuPDF

    doc = fitz.open(str(pdf_in))
    mm = 72 / 25.4
    b = bleed_mm * mm
    for i, page in enumerate(doc):
        W, H = page.rect.width, page.rect.height
        trim = fitz.Rect(b, b, W - b, H - b)
        page.set_trimbox(trim)
        page.set_bleedbox(fitz.Rect(0, 0, W, H))
        page.set_artbox(trim)
        color = hexrgb(face_colors[i % len(face_colors)])
        col = tuple(v / 255 for v in color)
        gap = 0.55 * mm  # stop short of the trim corner
        L = b - gap
        # top-left
        page.draw_line(fitz.Point(0, b), fitz.Point(L, b), color=col, width=0.3)
        page.draw_line(fitz.Point(b, 0), fitz.Point(b, L), color=col, width=0.3)
        # top-right
        page.draw_line(fitz.Point(W - L, b), fitz.Point(W, b), color=col, width=0.3)
        page.draw_line(fitz.Point(W - b, 0), fitz.Point(W - b, L), color=col, width=0.3)
        # bottom-left
        page.draw_line(fitz.Point(0, H - b), fitz.Point(L, H - b), color=col, width=0.3)
        page.draw_line(fitz.Point(b, H - L), fitz.Point(b, H), color=col, width=0.3)
        # bottom-right
        page.draw_line(fitz.Point(W - L, H - b), fitz.Point(W, H - b), color=col, width=0.3)
        page.draw_line(fitz.Point(W - b, H - L), fitz.Point(W - b, H), color=col, width=0.3)
    doc.save(str(pdf_out), garbage=4, deflate=True)
    doc.close()


def render_pdf_png(pdf: Path, out_prefix: Path, dpi: int = 72):
    subprocess.run(["pdftoppm", "-r", str(dpi), "-png", str(pdf), str(out_prefix)], check=True)
    return sorted(out_prefix.parent.glob(out_prefix.name + "-*.png"))


def main():
    prepare_assets()

    # ---- Poster (trim PPTX)
    poster = build_poster(0.0)
    set_metadata(poster, "NOVAPUB — Affiche double face A2", "Affiche recto-verso : Faites briller votre marque / 8 familles, 252 références",
                 "NOVAPUB, affiche, A2, recto-verso, matériaux publicitaires, impression, LED")
    poster_pptx = DESIGNS / "novapub_affiche_2faces_A2.pptx"
    poster.save(poster_pptx)

    # ---- Poster (bleed build -> print PDF)
    poster_b = build_poster(3.0)
    set_metadata(poster_b, "NOVAPUB — Affiche double face A2 (fond perdu 3 mm)",
                 "Affiche recto-verso A2 + 3 mm de fond perdu", "NOVAPUB, affiche, A2, impression")
    poster_b_pptx = BUILD / "novapub_affiche_2faces_A2_bleed.pptx"
    poster_b.save(poster_b_pptx)
    pdf_bleed = export_pdf(poster_b_pptx, BUILD / "pdf")
    poster_pdf = DESIGNS / "novapub_affiche_2faces_A2_print.pdf"
    add_crop_marks(pdf_bleed, poster_pdf, A2_W, A2_H, 3.0, [CREAM, INK])

    # ---- Card
    card = build_card(0.0)
    set_metadata(card, "NOVAPUB — Carte de visite 85 × 55 mm", "Carte de visite recto-verso : Faites briller votre marque / contacts & QR",
                 "NOVAPUB, carte de visite, 85x55, recto-verso, matériaux publicitaires")
    card_pptx = DESIGNS / "novapub_carte_visite_85x55.pptx"
    card.save(card_pptx)

    card_b = build_card(3.0)
    set_metadata(card_b, "NOVAPUB — Carte de visite 85 × 55 mm (fond perdu 3 mm)",
                 "Carte de visite 85 × 55 mm + 3 mm de fond perdu", "NOVAPUB, carte de visite")
    card_b_pptx = BUILD / "novapub_carte_visite_85x55_bleed.pptx"
    card_b.save(card_b_pptx)
    pdf_cb = export_pdf(card_b_pptx, BUILD / "pdf")
    card_pdf = DESIGNS / "novapub_carte_visite_85x55_print.pdf"
    add_crop_marks(pdf_cb, card_pdf, CARD_W, CARD_H, 3.0, [CREAM, INK])

    # ---- Previews from the trim PDFs (render bleed PDFs? use trim exports for clean edges)
    pdf_poster_trim = export_pdf(poster_pptx, BUILD / "pdf")
    pdf_card_trim = export_pdf(card_pptx, BUILD / "pdf")

    make_previews(pdf_poster_trim, pdf_card_trim)

    print("built:")
    for p in (poster_pptx, poster_pdf, card_pptx, card_pdf):
        print(f"  {p.relative_to(ROOT)}  ({p.stat().st_size/1024:.0f} Ko)")
    for p in sorted(PREVIEWS.glob("*.png")):
        print(f"  {p.relative_to(ROOT)}  ({p.stat().st_size/1024:.0f} Ko)")


# ------------------------------------------------------------------ previews
def render_page(pdf: Path, page: int, out_png: Path, width_px: int):
    """Rasterise one PDF page to PNG at an exact pixel width."""
    tmp = BUILD / "render"
    tmp.mkdir(parents=True, exist_ok=True)
    for old in tmp.glob("page-*.png"):
        old.unlink()
    subprocess.run(["pdftoppm", "-f", str(page), "-l", str(page), "-png", "-scale-to-x", str(width_px),
                    "-scale-to-y", "-1", str(pdf), str(tmp / "page")], check=True)
    src = sorted(tmp.glob("page-*.png"))[0]
    shutil.copyfile(src, out_png)
    return out_png


def rounded_mask(w, h, r):
    m = Image.new("L", (w * 2, h * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), radius=r * 2, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def paste_with_shadow(board: Image.Image, img: Image.Image, x: int, y: int, radius: int, shadow=True):
    mask = rounded_mask(img.width, img.height, radius)
    if shadow:
        pad = 48
        sh = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
        sil = Image.new("RGBA", img.size, (18, 20, 26, 0))
        sil.putalpha(mask.point(lambda v: int(v * 0.20)))
        sh.paste(sil, (pad, pad + 16), sil)
        sh = sh.filter(ImageFilter.GaussianBlur(16))
        board.alpha_composite(sh, (x - pad, y - pad))
    rgba_img = img.convert("RGBA")
    rgba_img.putalpha(mask)
    board.alpha_composite(rgba_img, (x, y))


def make_previews(pdf_poster_trim: Path, pdf_card_trim: Path):
    PREVIEWS.mkdir(parents=True, exist_ok=True)

    # ---- individual trimmed faces
    pa = render_page(pdf_poster_trim, 1, PREVIEWS / "affiche_face_A.png", 1654)
    pb = render_page(pdf_poster_trim, 2, PREVIEWS / "affiche_face_B.png", 1654)
    cr = render_page(pdf_card_trim, 1, PREVIEWS / "carte_recto.png", 2008)
    cv = render_page(pdf_card_trim, 2, PREVIEWS / "carte_verso.png", 2008)

    def bg_board(w, h):
        im = Image.new("RGB", (w, h), hexrgb(CREAM))
        arr = np.asarray(im).astype(np.float32)
        # soft amber glow top-right + subtle ink vignette bottom
        ys, xs = np.mgrid[0:h // 4, 0:w // 4].astype(np.float32)
        xs = (xs + 0.5) / (w // 4) * w
        ys = (ys + 0.5) / (h // 4) * h
        for cx, cy, rad, col, strength in [(w * 0.92, h * 0.05, w * 0.35, AMBER, 0.10),
                                           (w * 0.05, h * 1.0, w * 0.30, AMBER, 0.07)]:
            d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2) / rad
            g = np.clip(np.exp(-(d ** 2) * 2.6) - 0.02, 0, 1)
            gi = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
            gf = np.asarray(gi, dtype=np.float32) / 255.0
            arr += gf[..., None] * np.array(hexrgb(col), dtype=np.float32)[None, None, :] * strength
        arr = np.clip(arr, 0, 255).astype(np.uint8)
        board = Image.fromarray(arr, "RGB").convert("RGBA")
        # dot grid
        ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        step = 28
        for yy in range(0, h, step):
            for xx in range(0, w, step):
                d.ellipse((xx - 1.2, yy - 1.2, xx + 1.2, yy + 1.2), fill=rgba(INK, 20))
        return Image.alpha_composite(board, ov)

    def board_text(board, xy, text, font_path, size, color, spc=0, anchor="la"):
        f = ImageFont.truetype(str(font_path), size)
        d = ImageDraw.Draw(board)
        if spc:
            x, y = xy
            for ch in text:
                d.text((x, y), ch, font=f, fill=rgba(color), anchor=anchor)
                x += f.getlength(ch) + spc
        else:
            d.text(xy, text, font=f, fill=rgba(color), anchor=anchor)

    # ---- poster board
    BW, BH = 2400, 1560
    board = bg_board(BW, BH)
    board_text(board, (110, 72), "NOVA", FONT_FILES[(SG, 700)], 54, INK, spc=0)
    _w = ImageFont.truetype(str(FONT_FILES[(SG, 700)]), 54).getlength("NOVA")
    board_text(board, (110 + _w, 72), "PUB", FONT_FILES[(SG, 700)], 54, AMBER_600, spc=0)
    _sub_x = int(110 + _w + ImageFont.truetype(str(FONT_FILES[(SG, 700)]), 54).getlength("PUB") + 44)
    board_text(board, (_sub_x, 86), "AFFICHE A2  ·  RECTO / VERSO", FONT_FILES[(INTER, 700)], 24, AMBER_700, spc=5)
    board_text(board, (BW - 110, 96), "420 × 594 mm  ·  fond perdu 3 mm  ·  traits de coupe", FONT_FILES[(INTER, 400)], 22,
               "6b6659", anchor="ra")
    pw = 800
    ph = int(round(pw * A2_H / A2_W))
    gap = 120
    x0 = (BW - (2 * pw + gap)) // 2
    y0 = 200
    pa_img = Image.open(pa).convert("RGB").resize((pw, ph), Image.LANCZOS)
    pb_img = Image.open(pb).convert("RGB").resize((pw, ph), Image.LANCZOS)
    paste_with_shadow(board, pa_img, x0, y0, 6)
    paste_with_shadow(board, pb_img, x0 + pw + gap, y0, 6)
    board_text(board, (x0, y0 + ph + 34), "FACE A  —  ACCROCHE", FONT_FILES[(INTER, 700)], 22, INK, spc=4)
    board_text(board, (x0 + pw + gap, y0 + ph + 34), "FACE B  —  CATALOGUE & DEVIS", FONT_FILES[(INTER, 700)], 22, INK, spc=4)
    board.convert("RGB").save(PREVIEWS / "affiche_apercu_recto_verso.png", optimize=True)

    # ---- card board
    BW2, BH2 = 2400, 1180
    board = bg_board(BW2, BH2)
    board_text(board, (110, 72), "NOVA", FONT_FILES[(SG, 700)], 54, INK)
    _w = ImageFont.truetype(str(FONT_FILES[(SG, 700)]), 54).getlength("NOVA")
    board_text(board, (110 + _w, 72), "PUB", FONT_FILES[(SG, 700)], 54, AMBER_600)
    _sub_x = int(110 + _w + ImageFont.truetype(str(FONT_FILES[(SG, 700)]), 54).getlength("PUB") + 44)
    board_text(board, (_sub_x, 86), "CARTE DE VISITE  ·  RECTO / VERSO", FONT_FILES[(INTER, 700)], 24, AMBER_700, spc=5)
    board_text(board, (BW2 - 110, 96), "85 × 55 mm  ·  fond perdu 3 mm  ·  traits de coupe", FONT_FILES[(INTER, 400)], 22,
               "6b6659", anchor="ra")
    cw = 900
    chh = int(round(cw * CARD_H / CARD_W))
    gap2 = 140
    cx0 = (BW2 - (2 * cw + gap2)) // 2
    cy0 = 280
    cr_img = Image.open(cr).convert("RGB").resize((cw, chh), Image.LANCZOS)
    cv_img = Image.open(cv).convert("RGB").resize((cw, chh), Image.LANCZOS)
    paste_with_shadow(board, cr_img, cx0, cy0, 26)
    paste_with_shadow(board, cv_img, cx0 + cw + gap2, cy0, 26)
    board_text(board, (cx0, cy0 + chh + 48), "RECTO  —  MARQUE", FONT_FILES[(INTER, 700)], 22, INK, spc=4)
    board_text(board, (cx0 + cw + gap2, cy0 + chh + 48), "VERSO  —  CONTACTS & QR", FONT_FILES[(INTER, 700)], 22, INK, spc=4)
    board.convert("RGB").save(PREVIEWS / "carte_apercu_recto_verso.png", optimize=True)


if __name__ == "__main__":
    main()

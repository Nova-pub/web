#!/usr/bin/env python3
"""NOVAPUB — bi-fold brochure (2 panels, A4 folded to A5) + business card v2.

Brochure: one A4 landscape sheet (297 x 210 mm) folded once at 148.5 mm,
printed double-sided -> 4 pages:
  outside spread : left = back cover (page 4), right = front cover (page 1)
  inside spread  : left = page 2, right = page 3
Content keeps a 12 mm gutter from the fold and from the trim edges; only the
background crosses the fold.

Card: 85 x 55 mm, recto (ink + amber bilingual band) / verso (contacts with
WhatsApp / mail / globe icons, QR, bilingual slogan band).

Run from the repo root:
    python3 designs/build_brochure_card.py

Outputs (designs/):
  novapub_brochure_2volets_A5.pptx              editable, 2 slides (outside / inside)
  novapub_brochure_2volets_A5_print.pdf         303 x 216 mm (3 mm bleed), 2 pages,
                                                crop marks, fold marks, trim/bleed boxes
  novapub_carte_visite_85x55_pro.pptx           editable, 2 slides (recto / verso)
  novapub_carte_visite_85x55_pro_print.pdf      91 x 61 mm (3 mm bleed), 2 pages, crop marks
  previews/brochure_*.png                       spreads, 4-page board, fold guide
  previews/carte_pro_*.png                      recto, verso, board
"""
from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pptx import Presentation
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Mm

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_designs as bd  # noqa: E402

ROOT = bd.ROOT
DESIGNS = bd.DESIGNS
BUILD = bd.BUILD
PREVIEWS = bd.PREVIEWS
FONTS = bd.FONTS
FONT_FILES = bd.FONT_FILES
ICONS = BUILD / "icons"

INK = bd.INK
INK_2 = bd.INK_2
CREAM = bd.CREAM
WHITE = bd.WHITE
AMBER = bd.AMBER
AMBER_600 = bd.AMBER_600
AMBER_700 = bd.AMBER_700
LINE = bd.LINE
MUTED = bd.MUTED
BODY = bd.BODY
BODY_LIGHT = bd.BODY_LIGHT
META_DARK = bd.META_DARK
SG = bd.SG
INTER = bd.INTER
TAJ = bd.TAJ
SITE = bd.SITE
SITE_LABEL = bd.SITE_LABEL
WA_DISPLAY = bd.WA_DISPLAY
EMAIL = bd.EMAIL
WA_QR = bd.WA_QR
LOGO = bd.LOGO
IMG = bd.IMG

# ---------------------------------------------------------------- brochure geometry
BR_W, BR_H = 297.0, 210.0
PANEL = 148.5
FOLD = 148.5
BR_BLEED = 3.0
MX = 12.0                 # side margin inside each panel (and fold-safe gutter)
CW = PANEL - 2 * MX       # 124.5 mm content width per panel

# ---------------------------------------------------------------- card geometry
CARD_W, CARD_H = 85.0, 55.0
CARD_BLEED = 3.0


# ------------------------------------------------------------------ assets
# Contact glyphs: WhatsApp from Simple Icons (CC0); mail and globe are
# Material Design icons (Apache 2.0), rendered in the four palette colours.
ICON_PATHS = {
    "whatsapp": (
        "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164"
        "-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059"
        "-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371"
        "-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01"
        "-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 "
        "5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413"
        ".248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378"
        "l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 "
        "2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297"
        "A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654"
        "a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
    ),
    "mail": (
        "M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"
    ),
    "globe": (
        "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95"
        "c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82"
        "c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 "
        "0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08"
        "c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82"
        "c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68"
        "c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93"
        "-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z"
    ),
}
ICON_COLORS = {"ink": "#12141a", "amber": "#ff9f1c", "cream": "#f7f4ee", "white": "#ffffff"}


def ensure_icons():
    ICONS.mkdir(parents=True, exist_ok=True)
    for name, d in ICON_PATHS.items():
        for cname, hexv in ICON_COLORS.items():
            png = ICONS / f"ic_{name}_{cname}.png"
            if png.exists():
                continue
            svg = ICONS / f"ic_{name}_{cname}.svg"
            svg.write_text(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="512" height="512">'
                f'<path d="{d}" fill="{hexv}"/></svg>')
            subprocess.run(["inkscape", str(svg), "--export-type=png", f"--export-filename={png}",
                            "--export-width=512", "--export-background-opacity=0"], check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def ensure_logo():
    if not LOGO.exists():
        subprocess.run(["inkscape", str(ROOT / "favicon.svg"), "--export-type=png",
                        f"--export-filename={LOGO}", "--export-width=1024"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def prepare_assets():
    ensure_icons()
    ensure_logo()
    # QR codes (WhatsApp for the brochure, site for the card)
    bd.make_qr(WA_QR, BUILD / "qr_whatsapp.png", px=1200, fg=INK, bg=AMBER, radius_mm=3.2, dpi=600)
    bd.make_qr(SITE, BUILD / "qr_site.png", px=1200, fg=INK, bg=AMBER, radius_mm=3.0, dpi=600)

    # brochure backgrounds (continuous across both panels, 200 dpi)
    for bleed in (0.0, BR_BLEED):
        w, h = BR_W + 2 * bleed, BR_H + 2 * bleed
        b = bleed
        bd.make_bg(w, h, BUILD / f"bg_brochure_out_bleed{bleed:g}.jpg",
                   base=INK, dot_color=WHITE, dot_alpha=12, dot_step=5.0, dot_radius=0.22,
                   glows=[(286 + b, 16 + b, 140, AMBER, 0.24),
                          (176 + b, 192 + b, 130, AMBER, 0.08),
                          (10 + b, 198 + b, 120, AMBER, 0.10),
                          (62 + b, 8 + b, 100, AMBER, 0.05)],
                   dpi=200)
        bd.make_bg(w, h, BUILD / f"bg_brochure_in_bleed{bleed:g}.jpg",
                   base=CREAM, dot_color=INK, dot_alpha=11, dot_step=5.0, dot_radius=0.22,
                   glows=[(278 + b, 10 + b, 130, AMBER, 0.08),
                          (14 + b, 200 + b, 120, AMBER, 0.06),
                          (150 + b, 105 + b, 90, AMBER, 0.02)],
                   dpi=200)

    # brochure photo tiles (220 dpi)
    bd.make_tile(IMG["alucobond"], 124.5, 66.0, BUILD / "br_cover_hero.png", dpi=220,
                 radius_mm=4.0, focus=(0.5, 0.44), zoom=1.04,
                 border=bd.rgba(WHITE, 42), border_w_mm=0.45)
    bd.make_tile(IMG["alucobond"], 124.5, 65.0, BUILD / "br_product.png", dpi=220,
                 radius_mm=4.0, focus=(0.5, 0.50), zoom=1.0,
                 border=bd.rgba(LINE, 255), border_w_mm=0.45)

    # card backgrounds (300 dpi)
    for bleed in (0.0, CARD_BLEED):
        w, h = CARD_W + 2 * bleed, CARD_H + 2 * bleed
        b = bleed
        bd.make_bg(w, h, BUILD / f"bg_cardpro_front_bleed{bleed:g}.jpg",
                   base=INK, dot_color=WHITE, dot_alpha=13, dot_step=3.4, dot_radius=0.14,
                   glows=[(54 + b, 0 + b, 48, AMBER, 0.24), (4 + b, 56 + b, 38, AMBER, 0.12)],
                   dpi=300)
        bd.make_bg(w, h, BUILD / f"bg_cardpro_back_bleed{bleed:g}.jpg",
                   base=CREAM, dot_color=INK, dot_alpha=11, dot_step=3.4, dot_radius=0.14,
                   glows=[(82 + b, 54 + b, 46, AMBER, 0.10), (6 + b, 4 + b, 36, AMBER, 0.05)],
                   dpi=300)


# ------------------------------------------------------------------ helpers
def pill_right(slide, right_x, y, text, *, size=4.6, fill=INK_2, color=CREAM, line="3a4050",
               h=5.6, pad_x=2.4, spc=0.8, line_w=0.4):
    w = bd.text_width_mm(text, INTER, 700, size, spc) + 2 * pad_x
    bd.add_pill(slide, right_x - w, y, text, size=size, fill=fill, color=color, line=line,
                h=h, pad_x=pad_x, spc=spc, line_w=line_w)
    return w


def kicker(slide, x, y, text, *, color=AMBER, size=5.2, spc=1.4, bar=True, bar_color=None):
    if bar:
        bh = max(1.0, size * 0.21)
        bd.add_rect(slide, x, y + size * 0.3528 * 0.56, max(4.8, size * 1.0), bh,
                    fill=bar_color or color, radius=bh / 2)
    bd.add_text(slide, x + (size * 1.45 + 0.4 if bar else 0), y, 118, 4, [{
        "runs": [{"text": text, "font": INTER, "size": size, "bold": True, "color": color, "spc": spc}],
    }])


def icon_chip(slide, name, x, y, size, *, fill=AMBER, icon_color="ink", radius=None):
    r = radius if radius is not None else size * 0.27
    bd.add_rect(slide, x, y, size, size, fill=fill, radius=r)
    inset = size * 0.19
    slide.shapes.add_picture(str(ICONS / f"ic_{name}_{icon_color}.png"),
                             Mm(x + inset), Mm(y + inset), Mm(size - 2 * inset), Mm(size - 2 * inset))


def icon(slide, name, x, y, size, *, color=AMBER):
    slide.shapes.add_picture(str(ICONS / f"ic_{name}_{color}.png"),
                             Mm(x), Mm(y), Mm(size), Mm(size))


def footer(slide, x, right, o, *, dark=False, page=None):
    line_col = "2e3340" if dark else "d8d1c4"
    text_col = META_DARK if dark else "6b7280"
    bd.add_line(slide, x + o, 189.5 + o, right + o, 189.5 + o, line_col, 0.5)
    bd.add_text(slide, x + o, 192.2 + o, 108, 4, [{
        "runs": [{"text": "NOVAPUB  ·  MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION",
                  "font": INTER, "size": 4.0, "bold": True, "color": text_col, "spc": 0.55}],
    }])
    if page:
        bd.add_text(slide, x + o, 192.2 + o, right - x, 4, [{
            "runs": [{"text": page, "font": INTER, "size": 4.0, "bold": True, "color": text_col, "spc": 0.7}],
            "align": PP_ALIGN.RIGHT,
        }])


def arabic(slide, x, y, w, text, size, color, *, bold=True, align=PP_ALIGN.RIGHT, h=8, line_spacing=None):
    para = {
        "runs": [{"text": text, "font": TAJ, "size": size, "bold": bold, "color": color,
                  "cs": True, "lang": "ar-MA"}],
        "align": align, "rtl": True,
    }
    if line_spacing is not None:
        para["line_spacing"] = line_spacing
    bd.add_text(slide, x, y, w, h, [para])


# ------------------------------------------------------------------ brochure
def build_brochure(bleed: float = 0.0) -> Presentation:
    prs = Presentation()
    prs.slide_width = Mm(BR_W + 2 * bleed)
    prs.slide_height = Mm(BR_H + 2 * bleed)
    blank = prs.slide_layouts[6]
    o = bleed

    # ====================================================== SLIDE 1 — OUTSIDE
    # left panel = page 4 (back cover), right panel = page 1 (front cover)
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Extérieur — Dos (page 4) + Couverture (page 1)")
    s.shapes.add_picture(str(BUILD / f"bg_brochure_out_bleed{bleed:g}.jpg"), 0, 0,
                         prs.slide_width, prs.slide_height)

    # ---------------- PAGE 4 — BACK COVER (left panel)
    x, right = MX, PANEL - MX
    s.shapes.add_picture(str(LOGO), Mm(x + o), Mm(14.8 + o), Mm(8.8), Mm(8.8))
    bd.add_text(s, x + 10.4 + o, 14.0 + o, 60, 8, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 15, "bold": True, "color": CREAM, "spc": -0.3},
            {"text": "PUB", "font": SG, "size": 15, "bold": True, "color": AMBER, "spc": -0.3},
        ],
    }])
    bd.add_text(s, x + 10.6 + o, 22.4 + o, 80, 4, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 3.4, "bold": True, "color": META_DARK, "spc": 0.6}],
    }])
    pill_right(s, right + o, 15.2 + o, "04 / 04", size=4.6, fill=INK_2, color=CREAM,
               line="3a4050", h=5.6, pad_x=2.4, spc=0.8)

    kicker(s, x + o, 31.2 + o, "DEVIS GRATUIT  ·  CONSEIL DÉDIÉ", color=AMBER, size=5.2, spc=1.4)

    bd.add_text(s, x - 0.6 + o, 36.6 + o, 126, 20, [
        {"runs": [{"text": "ENVOYEZ VOTRE LISTE.", "font": SG, "size": 22, "bold": True,
                   "color": CREAM, "spc": -0.5}], "line_spacing": 0.9},
        {"runs": [{"text": "ON S'OCCUPE DU RESTE.", "font": SG, "size": 22, "bold": True,
                   "color": AMBER, "spc": -0.5}], "line_spacing": 0.9},
    ])
    arabic(s, x + o, 54.4 + o, CW, "أرسل قائمتك، ونحن نتكفل بالباقي", 11.0, AMBER)

    # WhatsApp QR
    bd.add_rect(s, x + o, 65.0 + o, 42.0, 42.0, fill=AMBER, radius=3.2)
    s.shapes.add_picture(str(BUILD / "qr_whatsapp.png"), Mm(x + o), Mm(65.0 + o), Mm(42.0), Mm(42.0))
    bd.add_text(s, x + o, 109.4 + o, 42.0, 8, [
        {"runs": [{"text": "SCANNEZ POUR DEMANDER", "font": INTER, "size": 3.8, "bold": True,
                   "color": CREAM, "spc": 0.6}], "align": PP_ALIGN.CENTER},
        {"runs": [{"text": "VOTRE DEVIS WHATSAPP", "font": INTER, "size": 3.8, "bold": True,
                   "color": CREAM, "spc": 0.6}], "align": PP_ALIGN.CENTER},
    ])

    # contact rows with icons
    cx = x + 46.5
    icon_chip(s, "whatsapp", cx + o, 65.0 + o, 7.4)
    bd.add_text(s, cx + 10.0 + o, 64.8 + o, 80, 4, [{
        "runs": [{"text": "WHATSAPP", "font": INTER, "size": 4.4, "bold": True, "color": AMBER, "spc": 0.9}],
    }])
    bd.add_text(s, cx + 10.0 + o, 68.2 + o, 80, 8, [{
        "runs": [{"text": WA_DISPLAY, "font": SG, "size": 12.0, "bold": True, "color": CREAM, "spc": -0.15}],
    }])

    icon_chip(s, "mail", cx + o, 79.2 + o, 7.4)
    bd.add_text(s, cx + 10.0 + o, 79.0 + o, 80, 4, [{
        "runs": [{"text": "EMAIL", "font": INTER, "size": 4.4, "bold": True, "color": AMBER, "spc": 0.9}],
    }])
    bd.add_text(s, cx + 10.0 + o, 82.4 + o, 80, 6, [{
        "runs": [{"text": EMAIL, "font": INTER, "size": 6.8, "bold": True, "color": BODY_LIGHT}],
    }])

    icon_chip(s, "globe", cx + o, 92.8 + o, 7.4)
    bd.add_text(s, cx + 10.0 + o, 92.6 + o, 80, 4, [{
        "runs": [{"text": "SITE WEB", "font": INTER, "size": 4.4, "bold": True, "color": AMBER, "spc": 0.9}],
    }])
    bd.add_text(s, cx + 10.0 + o, 96.0 + o, 80, 6, [{
        "runs": [{"text": SITE_LABEL, "font": INTER, "size": 6.8, "bold": True, "color": BODY_LIGHT}],
    }])
    bd.add_text(s, cx + o, 102.4 + o, 78, 5, [{
        "runs": [{"text": "Un conseiller dédié — réponse en moins d'une heure.", "font": INTER,
                  "size": 4.5, "color": META_DARK}],
    }])

    # amber 48 H block
    bd.add_rect(s, x + o, 118.0 + o, CW, 32.0, fill=AMBER, radius=4.5)
    bd.add_text(s, x + 6.5 + o, 120.2 + o, 55, 4, [{
        "runs": [{"text": "DEVIS GRATUIT", "font": INTER, "size": 4.4, "bold": True, "color": INK, "spc": 1.1}],
    }])
    bd.add_text(s, x + 6.0 + o, 124.2 + o, 55, 16, [{
        "runs": [{"text": "48 H", "font": SG, "size": 30, "bold": True, "color": INK, "spc": -0.7}],
    }])
    bd.add_text(s, x + 6.5 + o, 137.4 + o, 55, 4, [{
        "runs": [{"text": "POUR RECEVOIR VOTRE DEVIS", "font": INTER, "size": 4.2, "bold": True,
                  "color": INK, "spc": 0.9}],
    }])
    bd.add_line(s, 66.5 + o, 124.0 + o, 66.5 + o, 144.0 + o, INK, 0.6, alpha=0.28)
    bd.add_text(s, 72.0 + o, 123.6 + o, 62, 4, [{
        "runs": [{"text": "CONSEIL DÉDIÉ  ·  MAROC", "font": INTER, "size": 4.2, "bold": True,
                  "color": INK, "spc": 1.0}],
    }])
    bd.add_text(s, 72.0 + o, 127.4 + o, 60, 6, [{
        "runs": [{"text": "Livraison partout au Maroc", "font": SG, "size": 8.2, "bold": True,
                  "color": INK, "spc": -0.1}],
    }])
    arabic(s, 72.0 + o, 133.4 + o, 58.0, "توصيل في جميع أنحاء المغرب", 7.0, INK, h=5)
    bd.add_text(s, 72.0 + o, 140.8 + o, 62, 4, [{
        "runs": [{"text": "Disponible du samedi au vendredi", "font": INTER, "size": 4.8, "color": "3c4250"}],
    }])

    # 3 steps
    kicker(s, x + o, 154.0 + o, "COMMENT ÇA MARCHE", color=AMBER, size=4.6, spc=1.3)
    steps = [
        ("1", "Choisissez vos références", "Sur le site ou dans le catalogue."),
        ("2", "Envoyez votre liste", "Sur WhatsApp ou via le formulaire."),
        ("3", "Recevez votre devis", "Stock, tarif et délai confirmés."),
    ]
    for i, (num, title, desc) in enumerate(steps):
        cx2 = x + i * 41.5
        bd.add_rect(s, cx2 + o, 160.4 + o, 6.2, 6.2, fill=AMBER, radius=3.1)
        bd.add_text(s, cx2 + o, 160.4 + o, 6.2, 6.2, [{
            "runs": [{"text": num, "font": SG, "size": 7.6, "bold": True, "color": INK}],
            "align": PP_ALIGN.CENTER,
        }], anchor=MSO_ANCHOR.MIDDLE)
        bd.add_text(s, cx2 + o, 167.8 + o, 39, 5, [{
            "runs": [{"text": title, "font": SG, "size": 6.5, "bold": True, "color": CREAM, "spc": -0.1}],
        }])
        bd.add_text(s, cx2 + o, 172.0 + o, 38, 8, [{
            "runs": [{"text": desc, "font": INTER, "size": 4.5, "color": BODY_LIGHT}],
            "line_spacing": 1.15,
        }])

    footer(s, x, right, o, dark=True, page="04")

    # ---------------- PAGE 1 — FRONT COVER (right panel)
    ox = PANEL
    x, right = ox + MX, ox + PANEL - MX
    s.shapes.add_picture(str(LOGO), Mm(x + o), Mm(14.6 + o), Mm(9.8), Mm(9.8))
    bd.add_text(s, x + 11.4 + o, 13.8 + o, 70, 9, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 17, "bold": True, "color": CREAM, "spc": -0.35},
            {"text": "PUB", "font": SG, "size": 17, "bold": True, "color": AMBER, "spc": -0.35},
        ],
    }])
    bd.add_text(s, x + 11.7 + o, 23.2 + o, 95, 4, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 3.6, "bold": True, "color": META_DARK, "spc": 0.65}],
    }])
    pill_right(s, right + o, 15.0 + o, "DEVIS SOUS 48 H", size=4.8, fill=AMBER, color=INK,
               h=5.8, pad_x=2.6, spc=0.6)

    kicker(s, x + o, 31.2 + o, "POUR LES PROS DE LA COMMUNICATION VISUELLE", color=AMBER, size=5.4, spc=1.5)

    bd.add_text(s, x - 0.7 + o, 37.4 + o, 126, 32, [
        {"runs": [{"text": "FAITES BRILLER", "font": SG, "size": 42, "bold": True,
                   "color": CREAM, "spc": -0.9}], "line_spacing": 0.86},
        {"runs": [{"text": "VOTRE MARQUE.", "font": SG, "size": 42, "bold": True,
                   "color": AMBER, "spc": -0.9}], "line_spacing": 0.86},
    ])
    arabic(s, x + o, 66.8 + o, CW, "شريكك في المواد الإشهارية", 15.5, AMBER)
    arabic(s, x + o, 77.0 + o, CW, "مواد إشهارية ومستلزمات الطباعة في المغرب", 9.0, BODY_LIGHT, bold=False)

    s.shapes.add_picture(str(BUILD / "br_cover_hero.png"), Mm(x + o), Mm(86.0 + o), Mm(124.5), Mm(66.0))
    bd.add_pill(s, x + 4.8 + o, 90.8 + o, "À LA UNE", size=4.4, fill=AMBER, color=INK,
                h=5.0, pad_x=2.2, spc=0.6)
    bd.add_pill(s, x + 4.8 + o, 86.0 + 66.0 - 10.6 + o, "ALUCOBOND PLIABLE · 4 MM", size=4.6,
                fill=INK, color=CREAM, h=5.4, pad_x=2.4, spc=0.6)

    stats = [("252", "RÉFÉRENCES PRO"), ("8", "FAMILLES DE PRODUITS"), ("48 H", "POUR VOTRE DEVIS")]
    for i, (val, lab) in enumerate(stats):
        sx = x + i * 41.5
        bd.add_rect(s, sx + o, 157.6 + o, 3.8, 1.15, fill=AMBER, radius=0.57)
        bd.add_text(s, sx + o, 160.0 + o, 39, 12, [{
            "runs": [{"text": val, "font": SG, "size": 21, "bold": True, "color": CREAM, "spc": -0.5}],
        }])
        bd.add_text(s, sx + o, 172.2 + o, 39, 5, [{
            "runs": [{"text": lab, "font": INTER, "size": 4.6, "bold": True, "color": META_DARK, "spc": 0.75}],
        }])

    # cover footer: line + WhatsApp / e-mail / site with icons
    bd.add_line(s, x + o, 189.5 + o, right + o, 189.5 + o, "2e3340", 0.5)
    wa_lab_w = bd.text_width_mm("WHATSAPP  ", INTER, 700, 4.0, 0.4)
    wa_num_w = bd.text_width_mm(WA_DISPLAY, SG, 700, 6.0, -0.1)
    icon(s, "whatsapp", x + o, 191.9 + o, 3.6, color="amber")
    bd.add_text(s, x + 4.8 + o, 192.2 + o, wa_lab_w + wa_num_w + 2, 4, [{
        "runs": [
            {"text": "WHATSAPP  ", "font": INTER, "size": 4.0, "bold": True, "color": AMBER, "spc": 0.4},
            {"text": WA_DISPLAY, "font": SG, "size": 6.0, "bold": True, "color": CREAM, "spc": -0.1},
        ],
    }])
    em_x = x + 4.8 + wa_lab_w + wa_num_w + 6.0
    icon(s, "mail", em_x + o, 192.0 + o, 3.5, color="amber")
    bd.add_text(s, em_x + 4.4 + o, 192.3 + o, 30, 4, [{
        "runs": [{"text": EMAIL, "font": INTER, "size": 4.4, "color": BODY_LIGHT}],
    }])
    site_w = bd.text_width_mm(SITE_LABEL, INTER, 500, 4.4)
    icon(s, "globe", right - site_w - 4.4 + o, 191.9 + o, 3.5, color="amber")
    bd.add_text(s, right - site_w + o, 192.3 + o, site_w + 0.5, 4, [{
        "runs": [{"text": SITE_LABEL, "font": INTER, "size": 4.4, "color": BODY_LIGHT}],
    }])

    # ====================================================== SLIDE 2 — INSIDE
    # left panel = page 2, right panel = page 3
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Intérieur — Pages 2 et 3")
    s.shapes.add_picture(str(BUILD / f"bg_brochure_in_bleed{bleed:g}.jpg"), 0, 0,
                         prs.slide_width, prs.slide_height)

    # ---------------- PAGE 2 — CATALOGUE (left panel)
    x, right = MX, PANEL - MX
    kicker(s, x + o, 15.0 + o, "LE CATALOGUE PROFESSIONNEL", color=AMBER_700, size=5.2, spc=1.4)
    pill_right(s, right + o, 14.4 + o, "02 / 04", size=4.4, fill=WHITE, color=INK, line=LINE,
               h=5.2, pad_x=2.2, spc=0.7)

    bd.add_text(s, x - 0.6 + o, 21.4 + o, 126, 24, [
        {"runs": [{"text": "8 FAMILLES.", "font": SG, "size": 30, "bold": True, "color": INK, "spc": -0.6}],
         "line_spacing": 0.88},
        {"runs": [{"text": "252 RÉFÉRENCES.", "font": SG, "size": 30, "bold": True, "color": INK, "spc": -0.6}],
         "line_spacing": 0.88},
    ])
    bd.add_text(s, x + o, 45.0 + o, CW, 10, [{
        "runs": [{"text": "Tout pour l'impression, la signalétique et l'éclairage LED — réuni chez un seul "
                          "fournisseur, livré partout au Maroc.", "font": INTER, "size": 7.2, "color": BODY}],
        "line_spacing": 1.25,
    }])

    cards = [
        ("01", "SUPPORTS SOUPLES", "Films adhésifs, bâches, vinyles de découpe, flex et transferts grand format."),
        ("02", "SUPPORTS RIGIDES", "Alucobond, Plexiglas, PVC, panneaux et plaques pour enseignes et agencement."),
        ("03", "ÉCLAIRAGE & SOLUTIONS LED", "Néons flexibles, rubans, pixels, alimentations et contrôleurs."),
        ("04", "SUPPORT PLV & PRÉSENTOIRS", "Présentoirs, affichage et solutions pour salons et points de vente."),
        ("05", "COLLES & ADHÉSIFS", "Colles, mastics, silicones et rubans double face pour fixation et finition."),
        ("06", "CONSOMMABLES", "Encres, films, toners et fournitures pour l'impression et la découpe."),
        ("07", "OUTILLAGE & ÉQUIPEMENTS", "Machines et outils pour la pose, la découpe, le transfert à chaud et le CNC."),
        ("08", "ACCESSOIRES & DIVERS", "Fixations, pièces de rechange et fournitures complémentaires."),
    ]
    y0, rh = 56.8, 14.8
    for idx, (num, name, desc) in enumerate(cards):
        ry = y0 + idx * rh
        bd.add_text(s, x + o, ry + 3.2 + o, 10, 4, [{
            "runs": [{"text": num, "font": SG, "size": 7.0, "bold": True, "color": AMBER_700, "spc": 0.5}],
        }])
        bd.add_text(s, x + 10.2 + o, ry + 1.6 + o, CW - 10.2, 6, [{
            "runs": [{"text": name, "font": SG, "size": 8.5, "bold": True, "color": INK, "spc": -0.1}],
        }])
        bd.add_text(s, x + 10.2 + o, ry + 7.0 + o, CW - 10.2, 5, [{
            "runs": [{"text": desc, "font": INTER, "size": 6.3, "color": "5b6270"}],
        }])
        bd.add_line(s, x + o, ry + rh - 0.3 + o, right + o, ry + rh - 0.3 + o, LINE, 0.5)

    bd.add_text(s, x + o, 179.2 + o, 70, 4, [{
        "runs": [{"text": "DEVIS GRATUIT  ·  LIVRAISON PARTOUT AU MAROC", "font": INTER, "size": 4.1,
                  "bold": True, "color": BODY, "spc": 0.5}],
    }])
    arabic(s, x + o, 178.4 + o, CW, "تشكيلة كاملة لمحترفي الإشهار والطباعة", 7.4, AMBER_700)

    footer(s, x, right, o, dark=False, page="02")

    # ---------------- PAGE 3 — PRODUCT SPOTLIGHT (right panel)
    ox = PANEL
    x, right = ox + MX, ox + PANEL - MX
    kicker(s, x + o, 15.0 + o, "PRODUIT À LA UNE", color=AMBER_700, size=5.2, spc=1.4)
    pill_right(s, right + o, 14.4 + o, "03 / 04", size=4.4, fill=WHITE, color=INK, line=LINE,
               h=5.2, pad_x=2.2, spc=0.7)

    bd.add_text(s, x - 0.5 + o, 21.4 + o, 118, 12, [{
        "runs": [{"text": "ALUCOBOND PLIABLE.", "font": SG, "size": 24, "bold": True, "color": INK, "spc": -0.5}],
    }])
    bd.add_text(s, x + o, 34.2 + o, CW, 4, [{
        "runs": [{"text": "SUPPORTS RIGIDES  ·  PANNEAUX COMPOSITES ALUMINIUM – ACP", "font": INTER,
                  "size": 4.3, "bold": True, "color": AMBER_700, "spc": 0.8}],
    }])
    arabic(s, x + o, 38.8 + o, CW, "ألواح الألمنيوم المركبة للافتات والواجهات", 9.6, AMBER_700)

    s.shapes.add_picture(str(BUILD / "br_product.png"), Mm(x + o), Mm(47.4 + o), Mm(124.5), Mm(65.0))
    bd.add_pill(s, x + 4.8 + o, 47.4 + 65.0 - 10.6 + o, "ALUCOBOND PLIABLE · 4 MM", size=4.6,
                fill=INK, color=CREAM, h=5.4, pad_x=2.4, spc=0.6)

    bd.add_text(s, x + o, 116.6 + o, CW, 12, [{
        "runs": [{"text": "Deux parements en aluminium liés à un noyau central : un panneau léger, rigide et "
                          "très plan, pour enseignes, habillages muraux, stands et impression numérique.",
                  "font": INTER, "size": 6.9, "color": BODY}],
        "line_spacing": 1.26,
    }])

    specs = [
        (x, 129.4, "ÉPAISSEUR", "4 mm", SG, 8.4, True),
        (x + 64.0, 129.4, "STRUCTURE", "Aluminium / noyau composite / aluminium", INTER, 5.6, True),
        (x, 145.6, "FINITIONS", "Mat, brillant, brossé, métallique, faux bois, marbre", INTER, 5.3, True),
        (x + 64.0, 145.6, "FORMATS", "1,50 × 2 m  ·  1,50 × 4 m", SG, 6.4, True),
    ]
    for bx, by, lab, val, vfont, vsize, vbold in specs:
        bd.add_rect(s, bx + o, by + o, 60.5, 14.2, fill=WHITE, line=LINE, radius=2.8, line_w=0.5)
        bd.add_text(s, bx + 4.0 + o, by + 2.2 + o, 53, 4, [{
            "runs": [{"text": lab, "font": INTER, "size": 3.7, "bold": True, "color": AMBER_700, "spc": 0.8}],
        }])
        bd.add_text(s, bx + 4.0 + o, by + 5.6 + o, 53, 8, [{
            "runs": [{"text": val, "font": vfont, "size": vsize, "bold": vbold, "color": INK,
                      "spc": -0.1 if vfont == SG else 0.0}],
            "line_spacing": 1.08,
        }])

    cta = "DEMANDER UN DEVIS"
    bd.add_rect(s, x + o, 164.8 + o, 42.0, 8.2, fill=AMBER, radius=4.1)
    bd.add_text(s, x + o, 164.8 + o, 42.0, 8.2, [{
        "runs": [{"text": cta, "font": INTER, "size": 5.5, "bold": True, "color": INK, "spc": 0.7}],
        "align": PP_ALIGN.CENTER,
    }], anchor=MSO_ANCHOR.MIDDLE)
    bd.add_text(s, x + 47.0 + o, 166.2 + o, 78, 6, [{
        "runs": [{"text": "→   Devis gratuit · Réponse en moins d'une heure", "font": INTER,
                  "size": 5.0, "color": BODY}],
    }])

    arabic(s, x + o, 177.6 + o, CW, "ألواح متينة، خفيفة وسهلة التشكيل", 8.4, AMBER_700)
    bd.add_text(s, x + o, 178.6 + o, 40, 4, [{
        "runs": [{"text": "Réf. NP-26-0019", "font": INTER, "size": 4.0, "bold": True, "color": MUTED, "spc": 0.4}],
    }])

    footer(s, x, right, o, dark=False, page="03")

    return prs


# ------------------------------------------------------------------ business card
def build_card(bleed: float = 0.0) -> Presentation:
    prs = Presentation()
    prs.slide_width = Mm(CARD_W + 2 * bleed)
    prs.slide_height = Mm(CARD_H + 2 * bleed)
    blank = prs.slide_layouts[6]
    o = bleed

    # ====================================================== RECTO (ink)
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Recto — Accroche bilingue & chiffres clés")
    s.shapes.add_picture(str(BUILD / f"bg_cardpro_front_bleed{bleed:g}.jpg"), 0, 0,
                         prs.slide_width, prs.slide_height)

    # amber band, full height, right side
    bd.add_rect(s, 60.5 + o, 0, 24.5 + o, CARD_H + 2 * bleed, fill=AMBER)

    # Arabic slogan, stacked in the band
    band_x, band_w = 62.4, 20.7
    bd.add_text(s, band_x + o, 5.2 + o, band_w, 16, [
        {"runs": [{"text": "شريكك", "font": TAJ, "size": 10.0, "bold": True, "color": INK,
                   "cs": True, "lang": "ar-MA"}], "align": PP_ALIGN.CENTER, "rtl": True, "line_spacing": 0.94},
        {"runs": [{"text": "في المواد", "font": TAJ, "size": 10.0, "bold": True, "color": INK,
                   "cs": True, "lang": "ar-MA"}], "align": PP_ALIGN.CENTER, "rtl": True, "line_spacing": 0.94},
        {"runs": [{"text": "الإشهارية", "font": TAJ, "size": 10.0, "bold": True, "color": INK,
                   "cs": True, "lang": "ar-MA"}], "align": PP_ALIGN.CENTER, "rtl": True, "line_spacing": 0.94},
    ])
    bd.add_line(s, 64.8 + o, 19.2 + o, 80.8 + o, 19.2 + o, INK, 0.6, alpha=0.35)

    band_stats = [("48 H", "DEVIS SOUS", 20.6), ("252", "RÉFÉRENCES", 29.2), ("8", "FAMILLES", 37.8)]
    for val, lab, yy in band_stats:
        bd.add_text(s, band_x + o, yy + o, band_w, 8, [{
            "runs": [{"text": val, "font": SG, "size": 13.0, "bold": True, "color": INK, "spc": -0.3}],
            "align": PP_ALIGN.CENTER,
        }])
        bd.add_text(s, band_x + o, yy + 5.2 + o, band_w, 3, [{
            "runs": [{"text": lab, "font": INTER, "size": 3.5, "bold": True, "color": INK, "spc": 0.45}],
            "align": PP_ALIGN.CENTER,
        }])
    bd.add_line(s, 64.8 + o, 47.4 + o, 80.8 + o, 47.4 + o, INK, 0.5, alpha=0.3)
    bd.add_text(s, band_x + o, 49.0 + o, band_w, 4, [{
        "runs": [{"text": "NOVAPUB", "font": SG, "size": 3.8, "bold": True, "color": INK, "spc": 0.7}],
        "align": PP_ALIGN.CENTER,
    }])

    # left ink area
    s.shapes.add_picture(str(LOGO), Mm(5.2 + o), Mm(4.8 + o), Mm(8.6), Mm(8.6))
    bd.add_text(s, 14.9 + o, 4.4 + o, 44, 7, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 12, "bold": True, "color": CREAM, "spc": -0.25},
            {"text": "PUB", "font": SG, "size": 12, "bold": True, "color": AMBER, "spc": -0.25},
        ],
    }])
    bd.add_text(s, 15.1 + o, 10.2 + o, 44, 3, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES · MAROC", "font": INTER, "size": 3.6,
                  "bold": True, "color": META_DARK, "spc": 0.5}],
    }])
    kicker(s, 5.2 + o, 15.9 + o, "POUR LES PROS DE LA COMMUNICATION VISUELLE", color=AMBER,
           size=3.6, spc=0.4)

    bd.add_text(s, 5.0 + o, 20.4 + o, 54, 12, [
        {"runs": [{"text": "FAITES BRILLER", "font": SG, "size": 14.4, "bold": True,
                   "color": CREAM, "spc": -0.3}], "line_spacing": 0.88},
        {"runs": [{"text": "VOTRE MARQUE.", "font": SG, "size": 14.4, "bold": True,
                   "color": AMBER, "spc": -0.3}], "line_spacing": 0.88},
    ])
    bd.add_text(s, 5.3 + o, 31.6 + o, 52, 4, [{
        "runs": [{"text": "Matériaux publicitaires & fournitures d'impression", "font": INTER,
                  "size": 4.8, "color": BODY_LIGHT}],
    }])
    arabic(s, 5.2 + o, 34.6 + o, 52.4, "مواد إشهارية ومستلزمات الطباعة في المغرب", 5.2, BODY_LIGHT, bold=False)
    bd.add_line(s, 5.2 + o, 38.8 + o, 57.6 + o, 38.8 + o, AMBER_600, 0.5)

    bd.add_text(s, 5.2 + o, 40.2 + o, 53, 3, [{
        "runs": [{"text": "DEVIS GRATUIT  ·  CONSEIL DÉDIÉ  ·  LIVRAISON PARTOUT AU MAROC",
                  "font": INTER, "size": 3.6, "bold": True, "color": AMBER, "spc": 0.25}],
    }])

    # WhatsApp row with chip
    icon_chip(s, "whatsapp", 5.2 + o, 43.4 + o, 3.9)
    bd.add_text(s, 10.0 + o, 44.0 + o, 48, 5, [{
        "runs": [
            {"text": "WHATSAPP  ", "font": INTER, "size": 3.8, "bold": True, "color": AMBER, "spc": 0.4},
            {"text": WA_DISPLAY, "font": SG, "size": 7.2, "bold": True, "color": CREAM, "spc": -0.1},
        ],
    }])
    # email + site row with mini icons
    icon(s, "mail", 5.2 + o, 48.9 + o, 2.6, color="amber")
    bd.add_text(s, 8.4 + o, 48.6 + o, 25, 3, [{
        "runs": [{"text": EMAIL, "font": INTER, "size": 3.6, "color": BODY_LIGHT}],
    }])
    icon(s, "globe", 29.2 + o, 48.9 + o, 2.6, color="amber")
    bd.add_text(s, 32.4 + o, 48.6 + o, 26, 3, [{
        "runs": [{"text": SITE_LABEL, "font": INTER, "size": 3.6, "color": BODY_LIGHT}],
    }])

    # ====================================================== VERSO (cream)
    s = prs.slides.add_slide(blank)
    s._element.cSld.set("name", "Verso — Contacts, QR & slogans")
    s.shapes.add_picture(str(BUILD / f"bg_cardpro_back_bleed{bleed:g}.jpg"), 0, 0,
                         prs.slide_width, prs.slide_height)

    s.shapes.add_picture(str(LOGO), Mm(5.2 + o), Mm(4.8 + o), Mm(7.8), Mm(7.8))
    bd.add_text(s, 14.3 + o, 4.5 + o, 44, 7, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 10.8, "bold": True, "color": INK, "spc": -0.2},
            {"text": "PUB", "font": SG, "size": 10.8, "bold": True, "color": AMBER_600, "spc": -0.2},
        ],
    }])
    bd.add_text(s, 14.5 + o, 9.8 + o, 56, 3, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 3.2, "bold": True, "color": "6b6659", "spc": 0.35}],
    }])
    pill_right(s, 79.8 + o, 5.2 + o, "DEVIS GRATUIT", size=4.1, fill=AMBER, color=INK,
               h=4.4, pad_x=2.0, spc=0.5)
    bd.add_line(s, 5.2 + o, 14.4 + o, 79.8 + o, 14.4 + o, LINE, 0.6)

    # contacts with chips
    rows = [
        ("whatsapp", "WHATSAPP", WA_DISPLAY, 16.8, 9.8, SG, 19.8),
        ("mail", "EMAIL", EMAIL, 26.2, 6.2, INTER, 29.2),
        ("globe", "SITE WEB", SITE_LABEL, 34.8, 6.2, INTER, 37.8),
    ]
    for ic, lab, val, ry, vsize, vfont, vy in rows:
        icon_chip(s, ic, 5.2 + o, ry + o, 6.2)
        bd.add_text(s, 12.6 + o, ry - 0.2 + o, 42, 3, [{
            "runs": [{"text": lab, "font": INTER, "size": 3.7, "bold": True, "color": AMBER_700, "spc": 0.7}],
        }])
        bd.add_text(s, 12.6 + o, vy + o, 44, 6, [{
            "runs": [{"text": val, "font": vfont, "size": vsize, "bold": True, "color": INK,
                      "spc": -0.15 if vfont == SG else 0.0}],
        }])
    bd.add_text(s, 5.2 + o, 42.0 + o, 54, 3, [{
        "runs": [{"text": "Réponse en moins d'une heure · du samedi au vendredi", "font": INTER,
                  "size": 3.6, "color": "6b6659"}],
    }])

    # QR (site catalogue)
    bd.add_rect(s, 58.8 + o, 16.8 + o, 21.0, 21.0, fill=AMBER, radius=2.6)
    s.shapes.add_picture(str(BUILD / "qr_site.png"), Mm(58.8 + o), Mm(16.8 + o), Mm(21.0), Mm(21.0))
    bd.add_text(s, 56.5 + o, 38.4 + o, 25.6, 6, [
        {"runs": [{"text": "SCANNEZ POUR OUVRIR", "font": INTER, "size": 3.8, "bold": True,
                   "color": INK, "spc": 0.35}], "align": PP_ALIGN.CENTER},
        {"runs": [{"text": "LE CATALOGUE EN LIGNE", "font": INTER, "size": 3.8, "bold": True,
                   "color": INK, "spc": 0.35}], "align": PP_ALIGN.CENTER},
    ])
    arabic(s, 56.5 + o, 41.9 + o, 25.6, "امسح لفتح الكتالوج", 5.0, AMBER_700, align=PP_ALIGN.CENTER, h=4)

    # amber slogan band, full bleed bottom
    bd.add_rect(s, 0, 44.8 + o, CARD_W + 2 * bleed, 10.2 + bleed, fill=AMBER)
    bd.add_text(s, 5.2 + o, 48.5 + o, 42, 5, [{
        "runs": [{"text": "FAITES BRILLER VOTRE MARQUE.", "font": SG, "size": 5.0, "bold": True,
                  "color": INK, "spc": -0.1}],
    }])
    arabic(s, 5.2 + o, 47.7 + o, 74.6, "شريكك في المواد الإشهارية", 7.6, INK, h=6)

    return prs


# ------------------------------------------------------------------ print marks
def add_marks(pdf_in: Path, pdf_out: Path, trim_w: float, trim_h: float, bleed: float,
              folds: tuple[float, ...], mark_colors: list[str]):
    import fitz  # PyMuPDF

    doc = fitz.open(str(pdf_in))
    mm = 72 / 25.4
    b = bleed * mm
    for i, page in enumerate(doc):
        W, H = page.rect.width, page.rect.height
        trim = fitz.Rect(b, b, W - b, H - b)
        page.set_trimbox(trim)
        page.set_bleedbox(fitz.Rect(0, 0, W, H))
        page.set_artbox(trim)
        col = tuple(v / 255 for v in bd.hexrgb(mark_colors[i % len(mark_colors)]))
        gap = 0.55 * mm
        L = b - gap
        for x in (0, W):
            x1 = L if x == 0 else W - L
            page.draw_line(fitz.Point(x, b), fitz.Point(x1, b), color=col, width=0.3)
            page.draw_line(fitz.Point(x, H - b), fitz.Point(x1, H - b), color=col, width=0.3)
        for y in (0, H):
            y1 = L if y == 0 else H - L
            page.draw_line(fitz.Point(b, y), fitz.Point(b, y1), color=col, width=0.3)
            page.draw_line(fitz.Point(W - b, y), fitz.Point(W - b, y1), color=col, width=0.3)
        for fx in folds:
            x = (bleed + fx) * mm
            page.draw_line(fitz.Point(x, 0), fitz.Point(x, b - 0.2 * mm), color=col, width=0.35,
                           dashes="[1.2 1.2] 0")
            page.draw_line(fitz.Point(x, H - b + 0.2 * mm), fitz.Point(x, H), color=col, width=0.35,
                           dashes="[1.2 1.2] 0")
    doc.save(str(pdf_out), garbage=4, deflate=True)
    doc.close()


# ------------------------------------------------------------------ previews
def render_page(pdf: Path, page: int, out_png: Path, width_px: int, tmp_name: str):
    tmp = BUILD / tmp_name
    tmp.mkdir(parents=True, exist_ok=True)
    for old in tmp.glob("page-*.png"):
        old.unlink()
    subprocess.run(["pdftoppm", "-f", str(page), "-l", str(page), "-png",
                    "-scale-to-x", str(width_px), "-scale-to-y", "-1",
                    str(pdf), str(tmp / "page")], check=True)
    src = sorted(tmp.glob("page-*.png"))[0]
    shutil.copyfile(src, out_png)
    return Image.open(out_png).convert("RGB")


def _font(path, size):
    return ImageFont.truetype(str(path), size)


def _board_bg(w, h):
    arr = np.empty((h, w, 3), dtype=np.float32)
    arr[:] = bd.hexrgb(CREAM)
    ys, xs = np.mgrid[0:h // 4, 0:w // 4].astype(np.float32)
    xs = (xs + 0.5) / (w // 4) * w
    ys = (ys + 0.5) / (h // 4) * h
    for cx, cy, rad, col, strength in [(w * 0.92, h * 0.03, w * 0.30, AMBER, 0.10),
                                       (w * 0.04, h * 0.98, w * 0.26, AMBER, 0.06)]:
        d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2) / rad
        g = np.clip(np.exp(-(d ** 2) * 2.6) - 0.02, 0, 1)
        gi = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        gf = np.asarray(gi, dtype=np.float32) / 255.0
        arr += gf[..., None] * np.array(bd.hexrgb(col), dtype=np.float32)[None, None, :] * strength
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def _board_header(board, title, sub, w):
    d = ImageDraw.Draw(board)
    f_b = _font(FONT_FILES[(SG, 700)], 46)
    f_s = _font(FONT_FILES[(INTER, 700)], 22)
    f_r = _font(FONT_FILES[(INTER, 400)], 19)
    d.text((84, 46), "NOVA", font=f_b, fill=bd.rgba(INK))
    d.text((84 + f_b.getlength("NOVA"), 46), "PUB", font=f_b, fill=bd.rgba(AMBER_600))
    x = 84 + f_b.getlength("NOVAPUB") + 34
    d.text((x, 54), title, font=f_s, fill=bd.rgba(INK))
    d.text((84, 106), sub, font=f_r, fill=bd.rgba("6b6659"))
    d.line((84, 140, w - 84, 140), fill=bd.rgba("d8d1c4"), width=2)


def _paste_spread(board, img, x, y, width, shadow=True):
    h = int(round(width * img.height / img.width))
    img = img.resize((width, h), Image.LANCZOS)
    bd.paste_with_shadow(board, img, x, y, 8, shadow=shadow)
    return h


def make_brochure_previews(trim_pdf: Path):
    out = render_page(trim_pdf, 1, PREVIEWS / "brochure_exterieur.png", 2970, "render_br")
    ins = render_page(trim_pdf, 2, PREVIEWS / "brochure_interieur.png", 2970, "render_br")

    # ---- 4-page board (outside spread + inside spread, labelled)
    BW = 2200
    margin = 110
    sw = BW - 2 * margin
    sh = int(round(sw * BR_H / BR_W))
    label_h = 56
    gap = 54
    header_h = 170
    BH = header_h + label_h + sh + gap + label_h + sh + 90
    board = _board_bg(BW, BH)
    _board_header(board, "BROCHURE 2 VOLETS A5  ·  A4 PLIÉ EN DEUX",
                  "Extérieur : dos (page 4) + couverture (page 1)   ·   Intérieur : pages 2 et 3   ·   297 × 210 mm plié à 148,5 mm",
                  BW)
    d = ImageDraw.Draw(board)
    f_lab = _font(FONT_FILES[(INTER, 700)], 21)
    f_lab2 = _font(FONT_FILES[(INTER, 400)], 18)
    f_pg = _font(FONT_FILES[(SG, 700)], 21)

    def panel_label(x, y, w, big, small, accent=AMBER_600):
        d.rectangle((x, y + 4, x + 8, y + 30), fill=bd.rgba(accent))
        d.text((x + 20, y), big, font=f_lab, fill=bd.rgba(INK))
        d.text((x + 20 + f_lab.getlength(big) + 14, y + 3), small, font=f_lab2, fill=bd.rgba("6b6659"))

    # outside
    y = header_h
    panel_label(margin, y + 8, sw // 2, "PAGE 4 — DOS", "fin de lecture · contact & QR", accent=INK)
    panel_label(margin + sw // 2, y + 8, sw // 2, "PAGE 1 — COUVERTURE", "début · accroche & produit à la une")
    y += label_h
    _paste_spread(board, out, margin, y, sw)
    # fold tick between labels
    xf = margin + sw / 2
    d.line((xf, header_h + 14, xf, header_h + label_h - 8), fill=bd.rgba(INK), width=2)
    # inside
    y2 = y + sh + gap
    panel_label(margin, y2 + 8, sw // 2, "PAGE 2 — CATALOGUE", "8 familles · 252 références", accent=AMBER_600)
    panel_label(margin + sw // 2, y2 + 8, sw // 2, "PAGE 3 — PRODUIT À LA UNE", "Alucobond pliable")
    y2 += label_h
    _paste_spread(board, ins, margin, y2, sw)
    d.line((xf, y2 - label_h + 14, xf, y2 - 8), fill=bd.rgba(INK), width=2)

    board.convert("RGB").save(PREVIEWS / "brochure_apercu_4pages.png", optimize=True)

    # ---- fold guide (fold line + 12 mm safe zones on both spreads)
    GH = header_h + 26 + sh + 60 + sh + 80
    guide = _board_bg(BW, GH)
    _board_header(guide, "GUIDE DE PLIAGE  ·  BROCHURE 2 VOLETS",
                  "A4 297 × 210 mm  ·  1 pli central à 148,5 mm  ·  zones orange = 12 mm sans contenu  ·  seul le fond traverse le pli",
                  BW)
    for i, img in enumerate((out, ins)):
        yy = header_h + 26 + i * (sh + 60)
        _paste_spread(guide, img, margin, yy, sw, shadow=False)
    ov = Image.new("RGBA", (BW, GH), (0, 0, 0, 0))
    dd = ImageDraw.Draw(ov)
    px_per_mm = sw / BR_W
    safe = 12 * px_per_mm
    f_glab = _font(FONT_FILES[(INTER, 700)], 18)
    for i in range(2):
        yy = header_h + 26 + i * (sh + 60)
        xf = margin + sw / 2
        dd.rectangle((xf - safe, yy, xf + safe, yy + sh), fill=bd.rgba(AMBER, 46))
        step = 26
        for y0 in range(yy, yy + sh, step * 2):
            dd.line((xf, y0, xf, min(yy + sh, y0 + step)), fill=bd.rgba(INK, 225), width=4)
        lab = "EXTÉRIEUR — pages 4 + 1" if i == 0 else "INTÉRIEUR — pages 2 + 3"
        dd.text((margin, yy - 26), lab, font=f_glab, fill=bd.rgba(INK))
        dd.text((xf + 14, yy - 26), "PLI 148,5 mm", font=f_glab, fill=bd.rgba(AMBER_700))
    guide = Image.alpha_composite(guide, ov)
    guide.convert("RGB").save(PREVIEWS / "brochure_guide_pliage.png", optimize=True)


def make_card_previews(trim_pdf: Path):
    rec = render_page(trim_pdf, 1, PREVIEWS / "carte_pro_recto.png", 2008, "render_card")
    ver = render_page(trim_pdf, 2, PREVIEWS / "carte_pro_verso.png", 2008, "render_card")

    BW, BH = 2400, 1090
    board = _board_bg(BW, BH)
    _board_header(board, "CARTE DE VISITE  ·  85 × 55 mm",
                  "Recto : accroche bilingue + chiffres clés   ·   Verso : contacts avec icônes, QR catalogue, slogans FR / AR",
                  BW)
    cw = 1030
    ch = int(round(cw * CARD_H / CARD_W))
    gap = 96
    x0 = (BW - (2 * cw + gap)) // 2
    y0 = 205
    bd.paste_with_shadow(board, rec.resize((cw, ch), Image.LANCZOS), x0, y0, 14)
    bd.paste_with_shadow(board, ver.resize((cw, ch), Image.LANCZOS), x0 + cw + gap, y0, 14)
    d = ImageDraw.Draw(board)
    f_lab = _font(FONT_FILES[(INTER, 700)], 22)
    d.text((x0, y0 + ch + 40), "RECTO — ACCROCHE & CONTACT", font=f_lab, fill=bd.rgba(INK))
    d.text((x0 + cw + gap, y0 + ch + 40), "VERSO — CONTACTS, QR & SLOGANS", font=f_lab, fill=bd.rgba(INK))
    board.convert("RGB").save(PREVIEWS / "carte_pro_apercu.png", optimize=True)


# ------------------------------------------------------------------ main
def main():
    prepare_assets()

    # ---- Brochure trim PPTX
    br = build_brochure(0.0)
    bd.set_metadata(br, "NOVAPUB — Brochure 2 volets A5 (A4 plié en deux)",
                    "Brochure recto-verso 2 volets : couverture, catalogue, produit à la une, dos & contacts",
                    "NOVAPUB, brochure, dépliant, 2 volets, A5, A4, recto-verso, matériaux publicitaires")
    br_pptx = DESIGNS / "novapub_brochure_2volets_A5.pptx"
    br.save(br_pptx)

    # ---- Brochure bleed PPTX -> print PDF
    br_b = build_brochure(BR_BLEED)
    bd.set_metadata(br_b, "NOVAPUB — Brochure 2 volets A5 (fond perdu 3 mm)",
                    "Brochure 2 volets A5, recto-verso, 3 mm de fond perdu, pli central",
                    "NOVAPUB, brochure, 2 volets, A5, fond perdu")
    br_b_pptx = BUILD / "novapub_brochure_2volets_A5_bleed.pptx"
    br_b.save(br_b_pptx)
    pdf_br_bleed = bd.export_pdf(br_b_pptx, BUILD / "pdf")
    br_pdf = DESIGNS / "novapub_brochure_2volets_A5_print.pdf"
    add_marks(pdf_br_bleed, br_pdf, BR_W, BR_H, BR_BLEED, (FOLD,), [WHITE, INK])

    # ---- Card trim PPTX
    card = build_card(0.0)
    bd.set_metadata(card, "NOVAPUB — Carte de visite 85 × 55 mm (pro)",
                    "Carte de visite recto-verso bilingue : accroche, chiffres clés, contacts avec icônes, QR catalogue",
                    "NOVAPUB, carte de visite, 85x55, recto-verso, bilingue, matériaux publicitaires")
    card_pptx = DESIGNS / "novapub_carte_visite_85x55_pro.pptx"
    card.save(card_pptx)

    # ---- Card bleed PPTX -> print PDF
    card_b = build_card(CARD_BLEED)
    bd.set_metadata(card_b, "NOVAPUB — Carte de visite 85 × 55 mm (pro, fond perdu 3 mm)",
                    "Carte de visite 85 × 55 mm + 3 mm de fond perdu", "NOVAPUB, carte de visite, fond perdu")
    card_b_pptx = BUILD / "novapub_carte_visite_85x55_pro_bleed.pptx"
    card_b.save(card_b_pptx)
    pdf_card_bleed = bd.export_pdf(card_b_pptx, BUILD / "pdf")
    card_pdf = DESIGNS / "novapub_carte_visite_85x55_pro_print.pdf"
    add_marks(pdf_card_bleed, card_pdf, CARD_W, CARD_H, CARD_BLEED, (), [WHITE, INK])

    # ---- Trim PDFs for previews
    pdf_br_trim = bd.export_pdf(br_pptx, BUILD / "pdf")
    pdf_card_trim = bd.export_pdf(card_pptx, BUILD / "pdf")
    make_brochure_previews(pdf_br_trim)
    make_card_previews(pdf_card_trim)

    print("built:")
    for p in (br_pptx, br_pdf, card_pptx, card_pdf):
        print(f"  {p.relative_to(ROOT)}  ({p.stat().st_size / 1024:.0f} Ko)")
    for p in sorted(PREVIEWS.glob("brochure_*.png")) + sorted(PREVIEWS.glob("carte_pro_*.png")):
        print(f"  {p.relative_to(ROOT)}  ({p.stat().st_size / 1024:.0f} Ko)")


if __name__ == "__main__":
    main()

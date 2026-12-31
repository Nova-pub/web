#!/usr/bin/env python3
"""NOVAPUB — A2 landscape accordion-fold poster (3 panels).

One horizontal A2 sheet (594 x 420 mm) folded in 3 equal panels of 198 mm,
zig-zag (accordion).  Every piece of content stays inside its panel with a
10-14 mm gutter around each fold line; only the cream background crosses the
folds.

Outputs (designs/):
  novapub_affiche_accordion_3volets_A2.pptx        editable, 1 wide slide
  novapub_affiche_accordion_3volets_A2_print.pdf    600 x 426 mm (3 mm bleed),
                                                    crop marks + fold marks + boxes
  previews/accordion_*.png                          clean preview, fold guide,
                                                    individual panels
"""
from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE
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
SITE_LABEL = bd.SITE_LABEL
WA_DISPLAY = bd.WA_DISPLAY
EMAIL = bd.EMAIL
WA_QR = bd.WA_QR

SHEET_W, SHEET_H = 594.0, 420.0
PANEL_W = 198.0
FOLDS = (198.0, 396.0)
BLEED = 3.0

# content boxes (trim coordinates)
P1 = (22.0, 154.0)   # x, width  (inside ink card 10..188)
P2 = (212.0, 170.0)  # x, width  (fold-safe 14 mm both sides)
P3 = (418.0, 154.0)  # x, width  (inside ink card 406..584)


# ------------------------------------------------------------------ assets
def prepare_assets():
    if not bd.LOGO.exists():
        subprocess.run(["inkscape", str(ROOT / "favicon.svg"), "--export-type=png",
                        f"--export-filename={bd.LOGO}", "--export-width=1024"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    # cream background across the whole sheet (only background crosses folds)
    for bleed in (0.0, BLEED):
        bd.make_bg(
            SHEET_W + 2 * bleed, SHEET_H + 2 * bleed,
            BUILD / f"bg_accordion_bleed{bleed:g}.jpg",
            base=CREAM, dot_color=INK, dot_alpha=11, dot_step=5.0, dot_radius=0.22,
            glows=[(520 + bleed, 24 + bleed, 250, AMBER, 0.12),
                   (18 + bleed, 432 + bleed, 230, AMBER, 0.07),
                   (300 + bleed, 210 + bleed, 180, AMBER, 0.035)],
            dpi=200,
        )

    # ink cards for panels 1 and 3 (178 x 392, radius 8)
    bd.make_bg(174, 392, BUILD / "acc_panel1_ink.png", base=INK, dot_color=WHITE, dot_alpha=13,
               dot_step=5.0, dot_radius=0.22,
               glows=[(160, 30, 170, AMBER, 0.22), (14, 380, 150, AMBER, 0.10)],
               dpi=200, radius_mm=8)
    bd.make_bg(174, 392, BUILD / "acc_panel3_ink.png", base=INK, dot_color=WHITE, dot_alpha=13,
               dot_step=5.0, dot_radius=0.22,
               glows=[(162, 24, 170, AMBER, 0.23), (12, 372, 150, AMBER, 0.10)],
               dpi=200, radius_mm=8)

    tiles = {
        # panel 1
        "hero": ("alucobond", 154, 104, dict(radius_mm=5, focus=(0.5, 0.45), border=bd.rgba(WHITE, 42), border_w_mm=0.5)),
        "neon": ("neon", 74, 46, dict(radius_mm=4, focus=(0.5, 0.45), border=bd.rgba(AMBER, 220), border_w_mm=0.55)),
        "gold": ("gold", 74, 46, dict(radius_mm=4, focus=(0.5, 0.5), border=bd.rgba(WHITE, 42), border_w_mm=0.5)),
        # panel 2
        "acrylic": ("acrylic", 81.5, 48, dict(radius_mm=4, focus=(0.5, 0.55), border=bd.rgba(LINE, 255), border_w_mm=0.5)),
        "copper": ("copper", 81.5, 48, dict(radius_mm=4, focus=(0.5, 0.5), border=bd.rgba(LINE, 255), border_w_mm=0.5)),
        # panel 3
        "oneway": ("oneway", 154, 84, dict(radius_mm=5, focus=(0.5, 0.5), border=bd.rgba(WHITE, 42), border_w_mm=0.5)),
    }
    for name, (src, w, h, kw) in tiles.items():
        bd.make_tile(bd.IMG[src], w, h, BUILD / f"acc_tile_{name}.png", dpi=220, **kw)

    bd.make_qr(WA_QR, BUILD / "qr_whatsapp.png", px=1200, fg=INK, bg=AMBER, radius_mm=3.2, dpi=600)


# ------------------------------------------------------------------ helpers
def pill_right(slide, right_x, y, text, *, size=5.8, fill=INK_2, color=CREAM, line="3a4050", h=6.4,
               pad_x=2.8, spc=1.0, line_w=0.4):
    w = bd.text_width_mm(text, INTER, 700, size, spc) + 2 * pad_x
    bd.add_pill(slide, right_x - w, y, text, size=size, fill=fill, color=color, line=line,
                h=h, pad_x=pad_x, spc=spc, line_w=line_w)
    return w


def kicker(slide, x, y, w, text, color=AMBER, size=7.0, spc=1.8):
    bd.add_text(slide, x, y, w, 5, [{
        "runs": [{"text": text, "font": INTER, "size": size, "bold": True, "color": color, "spc": spc}],
    }])


def label(slide, x, y, w, text, color=AMBER, size=5.6, spc=1.0):
    bd.add_text(slide, x, y, w, 4, [{
        "runs": [{"text": text, "font": INTER, "size": size, "bold": True, "color": color, "spc": spc}],
    }])


# ------------------------------------------------------------------ build
def build_accordion(bleed: float = 0.0) -> Presentation:
    prs = Presentation()
    prs.slide_width = Mm(SHEET_W + 2 * bleed)
    prs.slide_height = Mm(SHEET_H + 2 * bleed)
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s._element.cSld.set("name", "Affiche accordéon A2 — 3 volets")
    o = bleed

    # background
    s.shapes.add_picture(str(BUILD / f"bg_accordion_bleed{bleed:g}.jpg"), 0, 0, prs.slide_width, prs.slide_height)

    # ink cards
    s.shapes.add_picture(str(BUILD / "acc_panel1_ink.png"), Mm(12 + o), Mm(14 + o), Mm(174), Mm(392))
    s.shapes.add_picture(str(BUILD / "acc_panel3_ink.png"), Mm(408 + o), Mm(14 + o), Mm(174), Mm(392))

    # ============================================================ PANEL 1
    x0, cw = P1
    x0 += o
    # header
    s.shapes.add_picture(str(bd.LOGO), Mm(22 + o), Mm(23.5 + o), Mm(13), Mm(13))
    bd.add_text(s, 38 + o, 23.0 + o, 100, 10, [{
        "runs": [
            {"text": "NOVA", "font": SG, "size": 18, "bold": True, "color": CREAM, "spc": -0.35},
            {"text": "PUB", "font": SG, "size": 18, "bold": True, "color": AMBER, "spc": -0.35},
        ],
    }])
    bd.add_text(s, 38.4 + o, 33.6 + o, 120, 4, [{
        "runs": [{"text": "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 4.2, "bold": True, "color": META_DARK, "spc": 0.8}],
    }])
    pill_right(s, 176 + o, 25.0 + o, "01 / 03  ·  MAROC", size=6.0)

    # kicker
    bd.add_rect(s, 22 + o, 52.0 + o, 7.5, 1.4, fill=AMBER, radius=0.7)
    kicker(s, 33 + o, 49.2 + o, 143, "POUR LES PROS DE LA COMMUNICATION VISUELLE")

    # headline (4 lines, 68 pt)
    bd.add_text(s, 21.2 + o, 58.5 + o, 158, 90, [
        {"runs": [{"text": "FAITES", "font": SG, "size": 60, "bold": True, "color": CREAM, "spc": -1.1}],
         "line_spacing": 0.84},
        {"runs": [{"text": "BRILLER", "font": SG, "size": 60, "bold": True, "color": AMBER, "spc": -1.1}],
         "line_spacing": 0.84},
        {"runs": [{"text": "VOTRE", "font": SG, "size": 60, "bold": True, "color": CREAM, "spc": -1.1}],
         "line_spacing": 0.84},
        {"runs": [{"text": "MARQUE.", "font": SG, "size": 60, "bold": True, "color": CREAM, "spc": -1.1}],
         "line_spacing": 0.84},
    ])

    # Arabic lines
    bd.add_text(s, 22 + o, 150.5 + o, 154, 12, [{
        "runs": [{"text": "شريكك في المواد الإشهارية", "font": TAJ, "size": 15.5, "bold": True,
                  "color": AMBER, "cs": True, "lang": "ar-MA"}],
        "align": PP_ALIGN.RIGHT, "rtl": True,
    }])
    bd.add_text(s, 22 + o, 162.5 + o, 154, 9, [{
        "runs": [{"text": "مواد إشهارية ومستلزمات الطباعة في المغرب", "font": TAJ, "size": 9.0,
                  "bold": False, "color": BODY_LIGHT, "cs": True, "lang": "ar-MA"}],
        "align": PP_ALIGN.RIGHT, "rtl": True,
    }])

    # hero photo
    s.shapes.add_picture(str(BUILD / "acc_tile_hero.png"), Mm(22 + o), Mm(176 + o), Mm(154), Mm(104))
    bd.add_pill(s, 28 + o, 176 + 104 - 12.8 + o, "SUPPORTS RIGIDES", size=6.0, fill=INK, color=CREAM,
                h=6.6, pad_x=2.8, spc=0.8)

    # two small tiles
    for name, x in (("neon", 22), ("gold", 102)):
        s.shapes.add_picture(str(BUILD / f"acc_tile_{name}.png"), Mm(x + o), Mm(286 + o), Mm(74), Mm(46))
    bd.add_pill(s, 28 + o, 286 + 46 - 12.8 + o, "ÉCLAIRAGE LED", size=6.0, fill=AMBER, color=INK,
                h=6.6, pad_x=2.8, spc=0.8)
    bd.add_pill(s, 108 + o, 286 + 46 - 12.8 + o, "FLEX MÉTALLISÉ", size=6.0, fill=INK, color=CREAM,
                h=6.6, pad_x=2.8, spc=0.8)

    # stats
    stats = [("252", "RÉFÉRENCES PRO"), ("8", "FAMILLES DE PRODUITS"), ("48 H", "POUR VOTRE DEVIS")]
    for i, (val, lab) in enumerate(stats):
        sx = 22 + i * 52
        bd.add_rect(s, sx + o, 340.0 + o, 4.2, 1.3, fill=AMBER, radius=0.65)
        bd.add_text(s, sx + o, 343.5 + o, 50, 12, [{
            "runs": [{"text": val, "font": SG, "size": 24, "bold": True, "color": CREAM, "spc": -0.6}],
        }])
        bd.add_text(s, sx + o, 357.5 + o, 50, 9, [{
            "runs": [{"text": lab, "font": INTER, "size": 6.0, "bold": True, "color": META_DARK, "spc": 0.9}],
        }])

    # CTA
    cta_text = "DEMANDER UN DEVIS"
    pw = bd.text_width_mm(cta_text, INTER, 700, 6.6, 0.8) + 2 * 3.4
    bd.add_rect(s, 22 + o, 371.5 + o, pw, 8.4, fill=AMBER, radius=4.2)
    bd.add_text(s, 22 + o, 371.5 + o, pw, 8.4, [{
        "runs": [{"text": cta_text, "font": INTER, "size": 6.6, "bold": True, "color": INK, "spc": 0.8}],
        "align": PP_ALIGN.CENTER,
    }], anchor=MSO_ANCHOR.MIDDLE)
    bd.add_text(s, 22 + pw + 5 + o, 373.0 + o, 140 - pw - 5, 7, [{
        "runs": [{"text": "→   Devis gratuit · Conseil dédié", "font": INTER, "size": 6.6, "color": BODY_LIGHT}],
    }])

    # footer
    bd.add_line(s, 22 + o, 388.5 + o, 176 + o, 388.5 + o, "2e3340", 0.5)
    bd.add_text(s, 22 + o, 392.0 + o, 154, 6, [{
        "runs": [{"text": "NOVAPUB  ·  MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 4.8, "bold": True, "color": META_DARK, "spc": 0.65}],
    }])

    # ============================================================ PANEL 2
    x0, cw = P2
    x0 += o
    pill_right(s, 382 + o, 25.0 + o, "02 / 03  ·  CATALOGUE", size=6.0, fill=WHITE, color=INK,
               line=LINE, line_w=0.5)
    kicker(s, x0, 25.8 + o, 145, "LE CATALOGUE PROFESSIONNEL, EN UN COUP D'ŒIL", color=AMBER_700)

    bd.add_text(s, x0 - 0.8 + o, 42.3 + o, 172, 44, [
        {"runs": [{"text": "8 FAMILLES.", "font": SG, "size": 54, "bold": True, "color": INK, "spc": -1.2}],
         "line_spacing": 0.88},
        {"runs": [{"text": "252 RÉFÉRENCES.", "font": SG, "size": 54, "bold": True, "color": INK, "spc": -1.2}],
         "line_spacing": 0.88},
    ])
    bd.add_text(s, x0 + o, 88.0 + o, 170, 12, [{
        "runs": [{"text": "Tout pour l'impression, la signalétique et l'éclairage LED — réuni chez un seul "
                          "fournisseur, livré partout au Maroc.", "font": INTER, "size": 8.5, "color": BODY}],
        "line_spacing": 1.28,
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
    cw2, ch2, gx, gy = 81.5, 36.0, 7.0, 6.5
    gy0 = 100.0
    for idx, (num, name, desc) in enumerate(cards):
        col, row = idx % 2, idx // 2
        cx = x0 + col * (cw2 + gx)
        cy = gy0 + row * (ch2 + gy)
        bd.add_rect(s, cx + o, cy + o, cw2, ch2, fill=WHITE, line=LINE, radius=3.5, line_w=0.55)
        bd.add_text(s, cx + 4.5 + o, cy + 3.4 + o, 24, 4, [{
            "runs": [{"text": num, "font": SG, "size": 5.8, "bold": True, "color": AMBER_700, "spc": 0.6}],
        }])
        bd.add_rect(s, cx + cw2 - 7.6 + o, cy + 4.2 + o, 3.0, 3.0, fill=AMBER, radius=0.8)
        bd.add_text(s, cx + 4.5 + o, cy + 9.2 + o, cw2 - 9.0, 7, [{
            "runs": [{"text": name, "font": SG, "size": 9.0, "bold": True, "color": INK, "spc": -0.1}],
        }])
        bd.add_text(s, cx + 4.5 + o, cy + 16.6 + o, cw2 - 9.0, 14, [{
            "runs": [{"text": desc, "font": INTER, "size": 7.2, "color": "5b6270"}],
            "line_spacing": 1.16,
        }])
        bd.add_text(s, cx + 4.5 + o, cy + 28.8 + o, cw2 - 9.0, 4, [{
            "runs": [
                {"text": "DÉCOUVRIR", "font": INTER, "size": 5.4, "bold": True, "color": AMBER_700, "spc": 0.9},
                {"text": "  →", "font": INTER, "size": 6.0, "bold": True, "color": AMBER_700},
            ],
        }])

    # photo strip
    s.shapes.add_picture(str(BUILD / "acc_tile_acrylic.png"), Mm(x0 + o), Mm(270.5 + o), Mm(81.5), Mm(48))
    s.shapes.add_picture(str(BUILD / "acc_tile_copper.png"), Mm(x0 + 88.5 + o), Mm(270.5 + o), Mm(81.5), Mm(48))
    bd.add_pill(s, x0 + 5 + o, 270.5 + 48 - 12.4 + o, "PLEXIGLAS COULÉ", size=5.8, fill=INK, color=CREAM,
                h=6.2, pad_x=2.6, spc=0.7)
    bd.add_pill(s, x0 + 93.5 + o, 270.5 + 48 - 12.4 + o, "FINITIONS CUIVRE", size=5.8, fill=INK, color=CREAM,
                h=6.2, pad_x=2.6, spc=0.7)

    # steps
    kicker(s, x0, 327.0 + o, 145, "COMMENT ÇA MARCHE", color=AMBER_700)
    steps = [
        ("1", "Choisissez vos références", "Sur le site ou dans le catalogue : ajoutez produits et quantités."),
        ("2", "Envoyez votre liste", "Sur WhatsApp, par message ou via le formulaire de devis."),
        ("3", "Recevez votre devis", "Stock, tarif et délai confirmés — puis livraison partout au Maroc."),
    ]
    for i, (num, title, desc) in enumerate(steps):
        sy = 337.5 + i * 19.5
        bd.add_rect(s, x0 + o, sy + o, 9.0, 9.0, fill=AMBER, radius=4.5)
        bd.add_text(s, x0 + o, sy + o, 9.0, 9.0, [{
            "runs": [{"text": num, "font": SG, "size": 11.0, "bold": True, "color": INK}],
            "align": PP_ALIGN.CENTER,
        }], anchor=MSO_ANCHOR.MIDDLE)
        bd.add_text(s, x0 + 12.5 + o, sy - 0.6 + o, 157, 7, [{
            "runs": [{"text": title, "font": SG, "size": 9.2, "bold": True, "color": INK, "spc": -0.1}],
        }])
        bd.add_text(s, x0 + 12.5 + o, sy + 4.8 + o, 157, 8, [{
            "runs": [{"text": desc, "font": INTER, "size": 7.3, "color": "5b6270"}],
        }])

    # footer (cream panel)
    bd.add_line(s, x0 + o, 388.5 + o, 382 + o, 388.5 + o, "d8d1c4", 0.5)
    bd.add_text(s, x0 + o, 392.0 + o, 170, 6, [{
        "runs": [{"text": "NOVAPUB  ·  MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 4.8, "bold": True, "color": "6b7280", "spc": 0.65}],
    }])

    # ============================================================ PANEL 3
    x0, cw = P3
    x0 += o
    pill_right(s, 572 + o, 25.0 + o, "03 / 03  ·  DEVIS")
    kicker(s, x0, 25.8 + o, 110, "CONTACT DIRECT  ·  WHATSAPP", color=AMBER)

    bd.add_text(s, x0 - 0.6 + o, 38.0 + o, 156, 26, [
        {"runs": [{"text": "ENVOYEZ VOTRE LISTE.", "font": SG, "size": 30, "bold": True, "color": CREAM, "spc": -0.6}],
         "line_spacing": 0.92},
        {"runs": [{"text": "ON S'OCCUPE DU RESTE.", "font": SG, "size": 30, "bold": True, "color": AMBER, "spc": -0.6}],
         "line_spacing": 0.92},
    ])
    bd.add_text(s, x0 + o, 64.0 + o, 154, 12, [{
        "runs": [{"text": "Un conseiller dédié vous répond en moins d'une heure.",
                  "font": INTER, "size": 8.0, "color": BODY_LIGHT}],
        "line_spacing": 1.3,
    }])

    # QR
    bd.add_rect(s, x0 + o, 88.0 + o, 58.0, 58.0, fill=AMBER, radius=4.0)
    s.shapes.add_picture(str(BUILD / "qr_whatsapp.png"), Mm(x0 + o), Mm(88.0 + o), Mm(58.0), Mm(58.0))
    bd.add_text(s, x0 + o, 149.0 + o, 58, 9, [{
        "runs": [{"text": "SCANNEZ POUR DEMANDER", "font": INTER, "size": 6.0, "bold": True, "color": CREAM, "spc": 0.8}],
        "align": PP_ALIGN.CENTER,
    }, {
        "runs": [{"text": "VOTRE DEVIS SUR WHATSAPP", "font": INTER, "size": 6.0, "bold": True, "color": CREAM, "spc": 0.8}],
        "align": PP_ALIGN.CENTER,
    }])
    # contact column
    cx = x0 + 66.0
    label(s, cx, 89.0 + o, 88, "WHATSAPP", size=6.2)
    bd.add_text(s, cx + o, 95.0 + o, 90, 10, [{
        "runs": [{"text": WA_DISPLAY, "font": SG, "size": 17, "bold": True, "color": CREAM, "spc": -0.25}],
    }])
    label(s, cx, 112.5 + o, 88, "EMAIL", size=6.2)
    bd.add_text(s, cx + o, 117.8 + o, 90, 6, [{
        "runs": [{"text": EMAIL, "font": INTER, "size": 8.4, "bold": True, "color": BODY_LIGHT}],
    }])
    label(s, cx, 129.5 + o, 88, "SITE WEB", size=6.2)
    bd.add_text(s, cx + o, 134.8 + o, 90, 6, [{
        "runs": [{"text": SITE_LABEL, "font": INTER, "size": 8.4, "bold": True, "color": BODY_LIGHT}],
    }])

    # photo
    s.shapes.add_picture(str(BUILD / "acc_tile_oneway.png"), Mm(x0 + o), Mm(176 + o), Mm(154), Mm(84))
    bd.add_pill(s, x0 + 6 + o, 176 + 84 - 12.8 + o, "ONE WAY VISION", size=6.0, fill=INK, color=CREAM,
                h=6.6, pad_x=2.8, spc=0.8)

    # amber CTA block
    bd.add_rect(s, x0 + o, 286.0 + o, 154, 78, fill=AMBER, radius=6)
    bd.add_text(s, x0 + 13 + o, 295.5 + o, 120, 5, [{
        "runs": [{"text": "DEVIS GRATUIT", "font": INTER, "size": 6.8, "bold": True, "color": INK, "spc": 1.4}],
    }])
    bd.add_text(s, x0 + 12.5 + o, 300.5 + o, 120, 26, [{
        "runs": [{"text": "48 H", "font": SG, "size": 54, "bold": True, "color": INK, "spc": -1.2}],
    }])
    bd.add_text(s, x0 + 13 + o, 325.5 + o, 122, 5, [{
        "runs": [{"text": "POUR RECEVOIR VOTRE DEVIS", "font": INTER, "size": 6.8, "bold": True, "color": INK, "spc": 1.2}],
    }])
    bd.add_text(s, x0 + 13 + o, 336.5 + o, 124, 6, [{
        "runs": [{"text": "Livraison partout au Maroc", "font": SG, "size": 8.8, "bold": True, "color": INK, "spc": -0.1}],
    }])
    bd.add_text(s, x0 + 13 + o, 348.0 + o, 124, 12, [{
        "runs": [{"text": "Disponible du samedi au vendredi.", "font": INTER,
                  "size": 6.8, "color": "3c4250"}],
        "line_spacing": 1.25,
    }])
    bd.add_rect(s, x0 + 154 - 32 + o, 296.0 + o, 21, 9, fill=INK, radius=4.5)
    bd.add_text(s, x0 + 154 - 32 + o, 296.0 + o, 21, 9, [{
        "runs": [{"text": "→", "font": INTER, "size": 11, "bold": True, "color": AMBER}],
        "align": PP_ALIGN.CENTER,
    }], anchor=MSO_ANCHOR.MIDDLE)

    # footer
    bd.add_line(s, x0 + o, 388.5 + o, 572 + o, 388.5 + o, "2e3340", 0.5)
    bd.add_text(s, x0 + o, 392.0 + o, 154, 6, [{
        "runs": [{"text": "NOVAPUB  ·  MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION", "font": INTER,
                  "size": 4.8, "bold": True, "color": META_DARK, "spc": 0.65}],
    }])

    return prs


# ------------------------------------------------------------------ print marks
def add_print_marks(pdf_in: Path, pdf_out: Path, trim_w: float, trim_h: float, bleed: float):
    import fitz  # PyMuPDF

    doc = fitz.open(str(pdf_in))
    mm = 72 / 25.4
    b = bleed * mm
    page = doc[0]
    W, H = page.rect.width, page.rect.height
    trim = fitz.Rect(b, b, W - b, H - b)
    page.set_trimbox(trim)
    page.set_bleedbox(fitz.Rect(0, 0, W, H))
    page.set_artbox(trim)
    ink = tuple(v / 255 for v in bd.hexrgb(INK))
    gap = 0.55 * mm
    L = b - gap
    for x in (0, W):
        x1 = L if x == 0 else W - L
        page.draw_line(fitz.Point(x, b), fitz.Point(x1, b), color=ink, width=0.3)
        page.draw_line(fitz.Point(x, H - b), fitz.Point(x1, H - b), color=ink, width=0.3)
    for y in (0, H):
        y1 = L if y == 0 else H - L
        page.draw_line(fitz.Point(b, y), fitz.Point(b, y1), color=ink, width=0.3)
        page.draw_line(fitz.Point(W - b, y), fitz.Point(W - b, y1), color=ink, width=0.3)
    # fold marks: short ticks in the bleed at each fold line
    for fx in FOLDS:
        x = (bleed + fx) * mm
        page.draw_line(fitz.Point(x, 0), fitz.Point(x, b - 0.2 * mm), color=ink, width=0.35, dashes="[1.2 1.2] 0")
        page.draw_line(fitz.Point(x, H - b + 0.2 * mm), fitz.Point(x, H), color=ink, width=0.35, dashes="[1.2 1.2] 0")
    doc.save(str(pdf_out), garbage=4, deflate=True)
    doc.close()


# ------------------------------------------------------------------ previews
def make_previews(trim_pdf: Path):
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    tmp = BUILD / "render_acc"
    tmp.mkdir(parents=True, exist_ok=True)
    for old in tmp.glob("sheet-*.png"):
        old.unlink()
    subprocess.run(["pdftoppm", "-png", "-scale-to-x", "2970", "-scale-to-y", "-1",
                    str(trim_pdf), str(tmp / "sheet")], check=True)
    src = sorted(tmp.glob("sheet-*.png"))[0]
    sheet = Image.open(src).convert("RGB")
    sheet.save(PREVIEWS / "accordion_apercu_3volets.png", optimize=True)

    W, H = sheet.size
    # individual panels
    for i in range(3):
        x0 = int(round(i * W / 3))
        x1 = int(round((i + 1) * W / 3))
        sheet.crop((x0, 0, x1, H)).save(PREVIEWS / f"accordion_panneau_{i + 1}.png", optimize=True)

    # fold guide: header band above the sheet (does not cover the artwork)
    BAND = 150
    guide = Image.new("RGBA", (W, H + BAND), bd.rgba(CREAM))
    guide.paste(sheet.convert("RGBA"), (0, BAND))
    overlay = Image.new("RGBA", (W, H + BAND), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    px_per_mm = W / SHEET_W
    safe = 12 * px_per_mm
    for fx in FOLDS:
        x = fx * px_per_mm
        d.rectangle((x - safe, BAND, x + safe, BAND + H), fill=bd.rgba(AMBER, 34))
        # dashed fold line
        step = 26
        for y in range(BAND, BAND + H, step * 2):
            d.line((x, y, x, min(BAND + H, y + step)), fill=bd.rgba(INK, 220), width=4)
    guide = Image.alpha_composite(guide, overlay)

    # header band
    strip = Image.new("RGBA", (W, BAND), bd.rgba(INK))
    guide.alpha_composite(strip, (0, 0))
    d = ImageDraw.Draw(guide)
    f_b = ImageFont.truetype(str(FONT_FILES[(SG, 700)]), 40)
    f_s = ImageFont.truetype(str(FONT_FILES[(INTER, 700)]), 22)
    f_r = ImageFont.truetype(str(FONT_FILES[(INTER, 400)]), 20)
    d.text((40, 24), "NOVA", font=f_b, fill=bd.rgba(CREAM))
    d.text((40 + f_b.getlength("NOVA"), 24), "PUB", font=f_b, fill=bd.rgba(AMBER))
    d.text((340, 28), "GUIDE DE PLIAGE  ·  AFFICHE ACCORDÉON 3 VOLETS", font=f_s, fill=bd.rgba(CREAM))
    d.text((340, 62), "A2 594 × 420 mm  ·  3 volets de 198 mm  ·  plis à 198 mm et 396 mm  ·  zones orange = 12 mm sans contenu",
           font=f_r, fill=bd.rgba(BODY_LIGHT))
    for i, fx in enumerate(FOLDS):
        x = fx * px_per_mm
        label = f"PLI {i + 1}"
        d.text((x - f_s.getlength(label) / 2, 104), label, font=f_s, fill=bd.rgba(AMBER))
    guide.convert("RGB").save(PREVIEWS / "accordion_guide_pliage.png", optimize=True)


def main():
    prepare_assets()

    # editable trim PPTX
    prs = build_accordion(0.0)
    bd.set_metadata(prs, "NOVAPUB — Affiche accordéon A2 (3 volets)",
                    "Affiche horizontale A2, pliage accordéon 3 volets : accroche / catalogue / devis",
                    "NOVAPUB, affiche, A2, accordéon, 3 volets, pliage, matériaux publicitaires")
    pptx_path = DESIGNS / "novapub_affiche_accordion_3volets_A2.pptx"
    prs.save(pptx_path)

    # bleed PPTX -> print PDF
    prs_b = build_accordion(BLEED)
    bd.set_metadata(prs_b, "NOVAPUB — Affiche accordéon A2 (3 volets, fond perdu 3 mm)",
                    "Affiche accordéon A2 3 volets + 3 mm de fond perdu", "NOVAPUB, affiche, A2, accordéon")
    bleed_pptx = BUILD / "novapub_affiche_accordion_3volets_A2_bleed.pptx"
    prs_b.save(bleed_pptx)
    pdf_bleed = bd.export_pdf(bleed_pptx, BUILD / "pdf")
    pdf_out = DESIGNS / "novapub_affiche_accordion_3volets_A2_print.pdf"
    add_print_marks(pdf_bleed, pdf_out, SHEET_W, SHEET_H, BLEED)

    # trim PDF for previews
    pdf_trim = bd.export_pdf(pptx_path, BUILD / "pdf")
    make_previews(pdf_trim)

    print("built:")
    for p in (pptx_path, pdf_out):
        print(f"  {p.relative_to(ROOT)}  ({p.stat().st_size / 1024:.0f} Ko)")
    for p in sorted(PREVIEWS.glob("accordion_*.png")):
        print(f"  {p.relative_to(ROOT)}  ({p.stat().st_size / 1024:.0f} Ko)")


if __name__ == "__main__":
    main()

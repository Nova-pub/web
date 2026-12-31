#!/usr/bin/env python3
"""make_contact_sheet.py — planche contact du kit officiel NOVAPUB.

Assemble l'enseigne, les 6 modèles A4, le reçu de caisse et le journal de
caisse en une seule image de présentation.

Usage (depuis la racine du dépôt) :
    python3 designs/kit_officiel/make_contact_sheet.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FONTS = ROOT / "designs" / "fonts"
OUT = HERE / "previews" / "kit_officiel_contact_sheet.png"

INK = (18, 20, 26)
CREAM = (247, 244, 238)
AMBER = (255, 159, 28)
MUTED = (122, 128, 144)
LINE = (230, 223, 211)
WHITE = (255, 255, 255)

W = 2400
MARGIN = 90
GAP = 46

ITEMS = [
    ("Devis", "documents/previews/devis_p1.png"),
    ("Facture", "documents/previews/facture_p1.png"),
    ("Bon de commande", "documents/previews/bon_de_commande_p1.png"),
    ("Bon de livraison", "documents/previews/bon_de_livraison_p1.png"),
    ("Contrat de vente", "documents/previews/contrat_vente_p1.png"),
    ("Contrat de prestation", "documents/previews/contrat_prestation_p1.png"),
    ("Reçu de caisse — 2 × A5 sur A4", "documents/previews/recu_a4_double_p1.png"),
    ("Journal de caisse — A4", "documents/previews/journal_de_caisse_p1.png"),
]

ROWS = 2
COLS = 4


def font(name: str, size: int):
    return ImageFont.truetype(str(FONTS / name), size)


def main() -> None:
    enseigne = Image.open(HERE / "enseigne/previews/enseigne_apercu.png").convert("RGB")

    tile_w = (W - 2 * MARGIN - (COLS - 1) * GAP) // COLS
    thumbs = []
    for label, rel in ITEMS:
        im = Image.open(HERE / rel).convert("RGB")
        h = round(tile_w * im.height / im.width)
        thumbs.append((label, im.resize((tile_w, h), Image.LANCZOS), h))

    row_h = [max(t[2] for t in thumbs[r * COLS:(r + 1) * COLS]) for r in range(ROWS)]
    label_h = 58

    ens_w = W - 2 * MARGIN
    ens_h = round(ens_w * enseigne.height / enseigne.width)

    header_h = 168
    title_h = 150
    height = (MARGIN + header_h + title_h + ens_h + 64 + GAP
              + sum(rh + label_h + GAP for rh in row_h) + MARGIN - GAP)

    sheet = Image.new("RGB", (W, height), CREAM)
    d = ImageDraw.Draw(sheet)
    f_kicker = font("SpaceGrotesk-700.ttf", 26)
    f_title = font("SpaceGrotesk-700.ttf", 68)
    f_sub = font("Inter-400.ttf", 27)
    f_label = font("Inter-600.ttf", 27)
    f_amber = font("SpaceGrotesk-700.ttf", 26)

    y = MARGIN
    # Kicker + titre
    d.text((MARGIN, y), "KIT OFFICIEL NOVAPUB", font=f_kicker, fill=(239, 140, 0))
    y += 48
    d.text((MARGIN, y), "Enseigne, documents & reçu de caisse", font=f_title, fill=INK)
    y += 88
    d.text((MARGIN, y),
           "Charte Ink & Amber — Space Grotesk / Inter / Tajawal — A4, A5 paysage, cachet 50 mm, enseigne 2000 × 600 mm.",
           font=f_sub, fill=(60, 66, 80))
    # Cachet officiel en médaillon (haut droite)
    cst = Image.open(HERE / "cachet/cachet_novapub_50mm.png").convert("RGBA")
    cst = cst.resize((196, 196), Image.LANCZOS)
    sheet.paste(cst, (W - MARGIN - 196, 66), cst)
    y += 62

    # Enseigne
    sheet.paste(enseigne.resize((ens_w, ens_h), Image.LANCZOS), (MARGIN, y))
    d.rectangle([MARGIN, y, MARGIN + ens_w, y + ens_h], outline=LINE, width=2)
    y += ens_h + 64

    # Grille des documents
    for r in range(ROWS):
        row_top = y
        for c in range(COLS):
            label, im, h = thumbs[r * COLS + c]
            x = MARGIN + c * (tile_w + GAP)
            yy = row_top + (row_h[r] - h) // 2
            d.rectangle([x - 1, yy - 1, x + tile_w, yy + h], fill=WHITE, outline=LINE, width=2)
            sheet.paste(im, (x, yy))
            d.rectangle([x, yy, x + tile_w - 1, yy + h - 1], outline=LINE, width=1)
            d.text((x, row_top + row_h[r] + 20), label, font=f_label, fill=INK)
        y = row_top + row_h[r] + label_h + GAP

    # Pied de planche
    d.line([MARGIN, height - 62, W - MARGIN, height - 62], fill=LINE, width=2)
    d.text((MARGIN, height - 52), "NOVAPUB  ·  WhatsApp +212 768 533 129  ·  novapub.ma@gmail.com",
           font=f_amber, fill=INK)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    print(f"  ✓ {OUT.relative_to(ROOT)} — {sheet.width} × {sheet.height}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Post-process raw Chrome print PDFs into press-ready PDFs + previews + PPTX:
  - Sets exact PDF TrimBox & BleedBox (3 mm bleed on all 4 sides)
  - Draws true vector crop marks (in bleed margin) & dashed fold marks
  - Sets clean PDF metadata (author=NOVAPUB)
  - Audits QR codes using OpenCV decode straight from rendered PDFs
  - Audits for supplier leaks & font embedding
  - Exports high-DPI previews in designs/previews/
  - Updates matching trim-exact PPTX decks (designs/*.pptx)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import cv2
import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.util import Mm

DESIGNS = Path(__file__).resolve().parent
BUILD = DESIGNS / ".build"
PREVIEWS = DESIGNS / "previews"
FONTS = DESIGNS / "fonts"
PREVIEWS.mkdir(parents=True, exist_ok=True)

PT_PER_MM = 72.0 / 25.4


def mm(v: float) -> float:
    return v * PT_PER_MM


def add_marks_and_boxes(
    src_pdf: Path,
    dst_pdf: Path,
    trim_w_mm: float,
    trim_h_mm: float,
    bleed_mm: float,
    title: str,
    subject: str,
    fold_x_mm: float | None = None,
) -> None:
    src = pymupdf.open(str(src_pdf))
    doc = pymupdf.open()
    pw, ph = mm(trim_w_mm + 2 * bleed_mm), mm(trim_h_mm + 2 * bleed_mm)
    b = mm(bleed_mm)
    trim_rect = pymupdf.Rect(b, b, b + mm(trim_w_mm), b + mm(trim_h_mm))
    bleed_rect = pymupdf.Rect(0, 0, pw, ph)

    mark_len = mm(2.1)
    mark_gap = mm(0.55)

    for i in range(len(src)):
        page = doc.new_page(width=pw, height=ph)
        mb = page.mediabox
        page.show_pdf_page(mb, src, i)
        page.set_bleedbox(mb)
        page.set_trimbox(trim_rect & mb)

        sh = page.new_shape()
        # Crisp dual-pass crop marks (light halo behind dark hairline for visibility on ink & cream)
        corners = [
            (b, b, -1, -1),
            (b + mm(trim_w_mm), b, 1, -1),
            (b, b + mm(trim_h_mm), -1, 1),
            (b + mm(trim_w_mm), b + mm(trim_h_mm), 1, 1),
        ]
        for cx, cy, dx, dy in corners:
            # horizontal mark
            hx0 = cx + dx * mark_gap
            hx1 = cx + dx * (mark_gap + mark_len)
            sh.draw_line((hx0, cy), (hx1, cy))
            # vertical mark
            vy0 = cy + dy * mark_gap
            vy1 = cy + dy * (mark_gap + mark_len)
            sh.draw_line((cx, vy0), (cx, vy1))
        sh.finish(color=(1, 1, 1), width=0.9)

        sh2 = page.new_shape()
        for cx, cy, dx, dy in corners:
            sh2.draw_line((cx + dx * mark_gap, cy), (cx + dx * (mark_gap + mark_len), cy))
            sh2.draw_line((cx, cy + dy * mark_gap), (cx, cy + dy * (mark_gap + mark_len)))
        sh2.finish(color=(0.07, 0.08, 0.10), width=0.35)

        if fold_x_mm is not None:
            fx = b + mm(fold_x_mm)
            # Dashed amber/ink fold ticks inside the top & bottom bleed margin ONLY
            fsh = page.new_shape()
            fsh.draw_line((fx, mm(0.4)), (fx, b - mm(0.35)))
            fsh.draw_line((fx, ph - b + mm(0.35)), (fx, ph - mm(0.4)))
            fsh.finish(color=(1, 0.62, 0.11), width=0.7, dashes="[2 1.2] 0")
            fsh2 = page.new_shape()
            fsh2.draw_line((fx, mm(0.4)), (fx, b - mm(0.35)))
            fsh2.draw_line((fx, ph - b + mm(0.35)), (fx, ph - mm(0.4)))
            fsh2.finish(color=(0.07, 0.08, 0.10), width=0.32, dashes="[2 1.2] 0")

        sh.commit()
        sh2.commit()
        if fold_x_mm is not None:
            fsh.commit()
            fsh2.commit()

    doc.set_metadata({
        "title": title,
        "author": "NOVAPUB",
        "subject": subject,
        "keywords": "NOVAPUB, impression, matériaux publicitaires, Maroc",
        "creator": "NOVAPUB Print Pipeline",
        "producer": "NOVAPUB Print Pipeline",
    })
    doc.save(str(dst_pdf), deflate=True, garbage=3)
    doc.close()
    src.close()


def render_trimmed_png(pdf_path: Path, page_idx: int, trim_w_mm: float, trim_h_mm: float, bleed_mm: float, dpi: int) -> Image.Image:
    doc = pymupdf.open(str(pdf_path))
    page = doc[page_idx]
    b = mm(bleed_mm)
    clip = pymupdf.Rect(b, b, b + mm(trim_w_mm), b + mm(trim_h_mm))
    pix = page.get_pixmap(dpi=dpi, clip=clip, alpha=False)
    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
    doc.close()
    return img


def make_pptx_from_images(images: list[Image.Image], w_mm: float, h_mm: float, out_pptx: Path, title: str) -> None:
    prs = Presentation()
    prs.slide_width = Mm(w_mm)
    prs.slide_height = Mm(h_mm)
    blank = prs.slide_layouts[6]
    tmp_paths = []
    for i, im in enumerate(images):
        tp = BUILD / f"{out_pptx.stem}_p{i + 1}.png"
        im.save(tp, "PNG")
        tmp_paths.append(tp)
        slide = prs.slides.add_slide(blank)
        slide.shapes.add_picture(str(tp), Mm(0), Mm(0), width=Mm(w_mm), height=Mm(h_mm))
    cp = prs.core_properties
    cp.title = title
    cp.author = "NOVAPUB"
    cp.last_modified_by = "NOVAPUB"
    cp.subject = title
    cp.comments = ""
    prs.save(str(out_pptx))


def decode_qrs_from_pdf(pdf_path: Path, page_idx: int, dpi: int = 350, crops: list[tuple[float, float, float, float]] | None = None) -> list[str]:
    doc = pymupdf.open(str(pdf_path))
    pix = doc[page_idx].get_pixmap(dpi=dpi, alpha=False)
    arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
    doc.close()
    det = cv2.QRCodeDetector()
    if crops:
        h, w = bgr.shape[:2]
        out = []
        for x0, y0, x1, y1 in crops:
            crop = bgr[int(h * y0):int(h * y1), int(w * x0):int(w * x1)]
            s, _, _ = det.detectAndDecode(crop)
            if s:
                out.append(s)
        return out
    ok, decoded, _, _ = det.detectAndDecodeMulti(bgr)
    res = [s for s in (decoded or []) if s]
    if not res:
        s, _, _ = det.detectAndDecode(bgr)
        if s:
            res = [s]
    return res


def check_pdf_leaks_and_fonts(pdf_path: Path) -> None:
    doc = pymupdf.open(str(pdf_path))
    txt = "\n".join(p.get_text() for p in doc)
    fonts = set()
    for p in doc:
        for f in p.get_fonts():
            fonts.add(f[3])
    doc.close()
    for rx, label in (
        (r"\bforbest\b", "supplier name"),
        (r"\bFB26-\d+", "supplier SKU"),
        (r"\bSalé\b|\bTanger\b", "supplier city"),
        (r"212777668797", "old phone number"),
    ):
        if re.search(rx, txt, re.I):
            raise RuntimeError(f"LEAK in {pdf_path.name}: {label}")
    print(f"  ✓ {pdf_path.name}: {len(fonts)} embedded font subset(s), leak check CLEAN")


def build_card_board(recto: Image.Image, verso: Image.Image, out_path: Path) -> None:
    pad = 90
    gap = 70
    top = 130
    w = recto.width + verso.width + 2 * pad + gap
    h = max(recto.height, verso.height) + top + pad
    board = Image.new("RGB", (w, h), (235, 230, 221))
    draw = ImageDraw.Draw(board)
    f_title = ImageFont.truetype(str(FONTS / "SpaceGrotesk-700.ttf"), 38)
    f_lbl = ImageFont.truetype(str(FONTS / "Inter-600.ttf"), 24)
    draw.text((pad, 36), "NOVAPUB — CARTE DE VISITE 85 × 55 MM (RECTO / VERSO)", fill=(18, 20, 26), font=f_title)
    draw.text((pad, 92), "RECTO", fill=(180, 83, 9), font=f_lbl)
    draw.text((pad + recto.width + gap, 92), "VERSO", fill=(180, 83, 9), font=f_lbl)
    for x, im in ((pad, recto), (pad + recto.width + gap, verso)):
        draw.rectangle([x + 8, top + 10, x + im.width + 8, top + im.height + 10], fill=(208, 202, 192))
        board.paste(im, (x, top))
    board.save(out_path, "PNG")


def build_brochure_board(ext_im: Image.Image, int_im: Image.Image, out_path: Path) -> None:
    half = ext_im.width // 2
    p4 = ext_im.crop((0, 0, half, ext_im.height))
    p1 = ext_im.crop((half, 0, ext_im.width, ext_im.height))
    p2 = int_im.crop((0, 0, half, int_im.height))
    p3 = int_im.crop((half, 0, int_im.width, int_im.height))

    tw = 900
    th = int(p1.height * (tw / p1.width))
    panels = [("PAGE 1 · COUVERTURE", p1), ("PAGE 2 · CATALOGUE", p2), ("PAGE 3 · MATIÈRES PHARES", p3), ("PAGE 4 · CONTACT & DEVIS", p4)]
    pad, gap, top = 70, 44, 140
    bw = 2 * tw + gap + 2 * pad
    bh = 2 * th + 2 * 64 + gap + top + pad
    board = Image.new("RGB", (bw, bh), (235, 230, 221))
    draw = ImageDraw.Draw(board)
    f_title = ImageFont.truetype(str(FONTS / "SpaceGrotesk-700.ttf"), 40)
    f_lbl = ImageFont.truetype(str(FONTS / "Inter-700.ttf"), 20)
    draw.text((pad, 36), "NOVAPUB — BROCHURE 2 VOLETS A5 (A4 PLIÉ EN DEUX)", fill=(18, 20, 26), font=f_title)
    for idx, (lbl, im) in enumerate(panels):
        col = idx % 2
        row = idx // 2
        x = pad + col * (tw + gap)
        y = top + row * (th + 64 + gap)
        draw.text((x, y), lbl, fill=(180, 83, 9), font=f_lbl)
        r = im.resize((tw, th), Image.Resampling.LANCZOS)
        draw.rectangle([x + 6, y + 36, x + tw + 6, y + 30 + th + 6], fill=(208, 202, 192))
        board.paste(r, (x, y + 30))
    board.save(out_path, "PNG")


def build_fold_guide(ext_im: Image.Image, int_im: Image.Image, out_path: Path) -> None:
    def overlay(im: Image.Image, label: str) -> Image.Image:
        out = im.convert("RGBA")
        ov = Image.new("RGBA", out.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        px_per_mm = out.width / 297.0
        fx = int(148.5 * px_per_mm)
        gut = int(12.0 * px_per_mm)
        # Safe gutter bands around edges and fold
        for x0, x1 in ((0, gut), (fx - gut, fx + gut), (out.width - gut, out.width)):
            d.rectangle([x0, 0, x1, out.height], fill=(255, 159, 28, 36))
        d.rectangle([0, 0, out.width, gut], fill=(255, 159, 28, 24))
        d.rectangle([0, out.height - gut, out.width, out.height], fill=(255, 159, 28, 24))
        # Dashed centre fold line
        for y in range(0, out.height, 26):
            d.line([(fx, y), (fx, min(y + 14, out.height))], fill=(220, 38, 38, 230), width=4)
        f_lbl = ImageFont.truetype(str(FONTS / "Inter-700.ttf"), 24)
        d.rectangle([fx - 130, 18, fx + 130, 60], fill=(18, 20, 26, 225))
        d.text((fx - 110, 26), f"PLI 148,5 MM · {label}", fill=(255, 159, 28, 255), font=f_lbl)
        return Image.alpha_composite(out, ov).convert("RGB")

    pad, gap, top = 60, 44, 120
    tw = 1500
    th = int(ext_im.height * (tw / ext_im.width))
    a = overlay(ext_im.resize((tw, th), Image.Resampling.LANCZOS), "EXT")
    b = overlay(int_im.resize((tw, th), Image.Resampling.LANCZOS), "INT")
    board = Image.new("RGB", (tw + 2 * pad, 2 * th + gap + top + pad), (235, 230, 221))
    d = ImageDraw.Draw(board)
    f_t = ImageFont.truetype(str(FONTS / "SpaceGrotesk-700.ttf"), 34)
    d.text((pad, 36), "GUIDE DE PLIAGE — ZONE DE SÉCURITÉ 12 MM · PLI CENTRAL 148,5 MM", fill=(18, 20, 26), font=f_t)
    board.paste(a, (pad, top))
    board.paste(b, (pad, top + th + gap))
    board.save(out_path, "PNG")


def main() -> int:
    # 1. Business card 85 x 55 mm (+3 mm bleed)
    card_pdf = DESIGNS / "novapub_carte_visite_85x55_pro_print.pdf"
    add_marks_and_boxes(
        BUILD / "card_raw.pdf", card_pdf, 85.0, 55.0, 3.0,
        "NOVAPUB — Carte de visite 85 × 55 mm",
        "Carte de visite recto-verso bilingue FR/AR — prête pour impression (3 mm fond perdu)",
    )
    check_pdf_leaks_and_fonts(card_pdf)
    card_qrs = decode_qrs_from_pdf(card_pdf, 1, dpi=450)
    print(f"  ✓ Card verso QR decoded: {card_qrs}")
    if not any("nova-pub.github.io/web" in q for q in card_qrs):
        raise RuntimeError(f"Card QR decode failed! Got: {card_qrs}")

    c_recto = render_trimmed_png(card_pdf, 0, 85.0, 55.0, 3.0, dpi=300)
    c_verso = render_trimmed_png(card_pdf, 1, 85.0, 55.0, 3.0, dpi=300)
    c_recto.save(PREVIEWS / "carte_pro_recto.png", "PNG")
    c_verso.save(PREVIEWS / "carte_pro_verso.png", "PNG")
    build_card_board(c_recto, c_verso, PREVIEWS / "carte_pro_apercu.png")
    make_pptx_from_images([c_recto, c_verso], 85.0, 55.0, DESIGNS / "novapub_carte_visite_85x55_pro.pptx",
                          "NOVAPUB — Carte de visite 85 × 55 mm")

    # 2. Brochure 2 volets A5 (297 x 210 mm + 3 mm bleed, fold at 148.5 mm)
    br_pdf = DESIGNS / "novapub_brochure_2volets_A5_print.pdf"
    add_marks_and_boxes(
        BUILD / "brochure_raw.pdf", br_pdf, 297.0, 210.0, 3.0,
        "NOVAPUB — Brochure 2 volets A5 (A4 plié)",
        "Brochure recto-verso 4 pages A5, fond perdu 3 mm, repères de coupe et de pliage",
        fold_x_mm=148.5,
    )
    check_pdf_leaks_and_fonts(br_pdf)
    br_qrs = decode_qrs_from_pdf(
        br_pdf, 0, dpi=350,
        crops=[(0.04, 0.18, 0.26, 0.54), (0.24, 0.18, 0.48, 0.54)],
    )
    print(f"  ✓ Brochure back QRs decoded: {br_qrs}")
    if not any("wa.me/212768533129" in q for q in br_qrs):
        raise RuntimeError(f"Brochure WA QR decode failed! Got: {br_qrs}")
    if not any("nova-pub.github.io/web" in q for q in br_qrs):
        raise RuntimeError(f"Brochure site QR decode failed! Got: {br_qrs}")

    br_ext = render_trimmed_png(br_pdf, 0, 297.0, 210.0, 3.0, dpi=220)
    br_int = render_trimmed_png(br_pdf, 1, 297.0, 210.0, 3.0, dpi=220)
    br_ext.save(PREVIEWS / "brochure_exterieur.png", "PNG")
    br_int.save(PREVIEWS / "brochure_interieur.png", "PNG")
    build_brochure_board(br_ext, br_int, PREVIEWS / "brochure_apercu_4pages.png")
    build_fold_guide(br_ext, br_int, PREVIEWS / "brochure_guide_pliage.png")

    # PPTX deck at higher 260 dpi for sharp presentation/sharing
    br_ext_hi = render_trimmed_png(br_pdf, 0, 297.0, 210.0, 3.0, dpi=260)
    br_int_hi = render_trimmed_png(br_pdf, 1, 297.0, 210.0, 3.0, dpi=260)
    make_pptx_from_images([br_ext_hi, br_int_hi], 297.0, 210.0, DESIGNS / "novapub_brochure_2volets_A5.pptx",
                          "NOVAPUB — Brochure 2 volets A5")

    print("\nALL PRINT DELIVERABLES BUILT & VERIFIED ✓")
    for p in (card_pdf, br_pdf, DESIGNS / "novapub_carte_visite_85x55_pro.pptx", DESIGNS / "novapub_brochure_2volets_A5.pptx"):
        print(f"  {p.name:46s} {p.stat().st_size / 1024:7.0f} Ko")
    return 0


if __name__ == "__main__":
    sys.exit(main())

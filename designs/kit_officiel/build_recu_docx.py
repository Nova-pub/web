#!/usr/bin/env python3
"""build_recu_docx.py — Reçu de caisse A5 paysage éditable (DOCX + PDF).

Complète les PDF Chrome (build_recu.mjs) par une version Word modifiable :
    designs/kit_officiel/documents/novapub_recu_de_caisse_a5_editable.docx
    designs/kit_officiel/documents/pdf/novapub_recu_de_caisse_a5_editable.pdf
    designs/kit_officiel/documents/previews/recu_a5_editable_p1.png

Usage (depuis la racine du dépôt) :
    python3 designs/kit_officiel/build_recu_docx.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import pymupdf as fitz  # noqa: E402
from docx.shared import Mm, Pt  # noqa: E402
from docx.enum.table import WD_ALIGN_VERTICAL  # noqa: E402

from docx_kit import (  # noqa: E402
    AMBER, ARABIC, BODY, COMPANY, CREAM, CREAM_ON_INK, DISPLAY, INK, INK2, LINE,
    MUTED, OxmlElement, PPR_ORDER_Q, WHITE, add_run, cell_bg, cell_borders, legal_line,
    cell_margins, cell_p, convert_pdf, finalize_docx, fmt_para, insert_ordered,
    p_border, qn, row_height, setup_document, table_borders, table_cell_margins,
    table_fixed,
)

DOCS = HERE / "documents"
PDFS = DOCS / "pdf"
PREVIEWS = DOCS / "previews"

CONTENT_W = 192.0  # 210 - 2 x 9 mm
RULE_COLOR = "C3BCAE"
RULE_INK = "2A2C33"
RULE_SOFT = "B9B1A2"


# ---------------------------------------------------------------------------
# Petits utilitaires
# ---------------------------------------------------------------------------
def p_shading(p, fill: str):
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill.lstrip("#").upper())
    insert_ordered(pPr, shd, PPR_ORDER_Q)


def rule_para(container, *, height_mm: float, color: str, width_pt: float = 0.4,
              first: bool = False, before: float = 0, after: float = 0):
    p = cell_p(container, first=True) if first else container.add_paragraph()
    fmt_para(p, line=Pt(max(2.0, height_mm * 2.8346)), before=before, after=after)
    add_run(p, " ", size=2, color=WHITE)
    p_border(p, bottom=(width_pt, color, 0))
    return p


def blank_cell(cell):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(cell, 0, 0, 0.2, 0)
    p = cell_p(cell, first=True, line=1.0)
    add_run(p, " ", size=2, color=WHITE)
    p_border(p, bottom=(0.5, RULE_COLOR, 0))
    return p


def label_run(p, text, *, size=5.9, color=MUTED, bold=True, letter=0.75):
    return add_run(p, text.upper(), font=BODY, size=size, bold=bold, color=color,
                   letter=letter)


# ---------------------------------------------------------------------------
# Bandeau d'en-tête
# ---------------------------------------------------------------------------
def recu_band(container, *, doc_type="REÇU DE CAISSE", subtitle="EXEMPLAIRE CLIENT"):
    t = container.add_table(rows=2, cols=3, width=Mm(CONTENT_W))
    table_fixed(t, [15.5, 121.5, 55.0], total_w=CONTENT_W)
    table_borders(t, {k: None for k in ("top", "left", "bottom", "right", "insideH", "insideV")})
    table_cell_margins(t, 0, 0, 0, 0)

    row, strip = t.rows
    row_height(row, 18.4)
    for c in row.cells:
        cell_bg(c, INK)
        cell_margins(c, 1.6, 2.2, 1.6, 2.2)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    c0 = row.cells[0]
    cell_margins(c0, 1.2, 0, 1.2, 0.4)
    p = cell_p(c0, first=True, align="center", line=1.0, left=1.6)
    from docx_kit import LOGO_CREAM
    p.add_run().add_picture(str(LOGO_CREAM), width=Mm(10.6))

    c1 = row.cells[1]
    p1 = cell_p(c1, first=True, line=0.9)
    add_run(p1, "NOVA", font=DISPLAY, size=16.5, bold=True, color=CREAM, letter=-0.35)
    add_run(p1, "PUB", font=DISPLAY, size=16.5, bold=True, color=AMBER, letter=-0.35)
    p2 = cell_p(c1, line=1.0, before=1.8)
    add_run(p2, "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION",
            font=BODY, size=5.7, bold=True, color=CREAM_ON_INK, letter=0.55)
    p3 = cell_p(c1, line=1.0, before=0.6)
    add_run(p3, COMPANY["tagline_ar"], font=ARABIC, size=6.6, color="FFCF85", rtl=True)

    c2 = row.cells[2]
    p4 = cell_p(c2, first=True, align="right", line=1.0)
    add_run(p4, doc_type, font=DISPLAY, size=14.2, bold=True, color=AMBER, letter=0.1)
    p5 = cell_p(c2, align="right", line=1.0, before=2.2)
    add_run(p5, subtitle, font=BODY, size=5.7, bold=True, color=CREAM_ON_INK, letter=0.7)

    strip.cells[2].merge(strip.cells[0])
    merged = strip.cells[0]
    cell_bg(merged, AMBER)
    cell_margins(merged, 0, 0, 0, 0)
    row_height(strip, 1.4, "exact")
    sp = cell_p(merged, first=True, line=1.0, after=0)
    add_run(sp, " ", font=BODY, size=1, color=AMBER)
    return t


# ---------------------------------------------------------------------------
# Pied de page (bande crème)
# ---------------------------------------------------------------------------
def recu_footer(doc):
    sec = doc.sections[0]
    sec.footer_distance = Mm(4.0)
    footer = sec.footer
    p = footer.paragraphs[0]
    for child in list(p._p):
        if child.tag != qn("w:pPr"):
            p._p.remove(child)
    fmt_para(p, tabs=[(CONTENT_W, "right")], before=1.6, after=1.6, line=1.0)
    add_run(p, "NOVAPUB", font=DISPLAY, size=6.4, bold=True, color=INK)
    contact = (f"   ·   WhatsApp {COMPANY['phone']}   ·   {COMPANY['email']}   ·   "
               f"{COMPANY['website'].replace('https://', '')}")
    add_run(p, contact, font=BODY, size=5.7, color=MUTED)
    add_run(p, "\t" + legal_line(empty="............"), font=BODY, size=5.7, color=MUTED)
    p_border(p, top=(0.5, LINE, 4))
    p_shading(p, CREAM)


# ---------------------------------------------------------------------------
# Corps du reçu
# ---------------------------------------------------------------------------
def build_recu() -> Path:
    doc = setup_document(210, 148.5, margins=(25.0, 10.5, 9, 9))
    sec = doc.sections[0]
    sec.header_distance = Mm(2.6)

    header = sec.header
    hp = header.paragraphs[0]
    fmt_para(hp, line=Pt(1), after=0)
    from docx_kit import style_run
    style_run(hp.add_run(""), size=1)
    recu_band(header)
    recu_footer(doc)

    # --- Ligne méta : N° / Date / Lieu -------------------------------------
    t = doc.add_table(rows=1, cols=8)
    table_fixed(t, [20.0, 34.0, 10.0, 11.0, 34.0, 10.0, 11.0, 34.0], total_w=CONTENT_W)
    table_borders(t, {k: None for k in ("top", "left", "bottom", "right", "insideH", "insideV")})
    table_cell_margins(t, 0, 0, 0, 0)
    row = t.rows[0]
    row_height(row, 8.4)
    cells = row.cells

    c = cells[0]
    c.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(c, 0, 0, 0.9, 2)
    pl = cell_p(c, first=True, line=1.0)
    label_run(pl, "N° de reçu")

    blank_cell(cells[1])

    c = cells[3]
    c.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(c, 0, 0, 0.9, 2)
    pl = cell_p(c, first=True, line=1.0)
    label_run(pl, "Date")

    blank_cell(cells[4])

    c = cells[6]
    c.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(c, 0, 0, 0.9, 2)
    pl = cell_p(c, first=True, line=1.0)
    label_run(pl, "Lieu")

    c = cells[7]
    c.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(c, 0, 0, 0.2, 0)
    pv = cell_p(c, first=True, line=1.0)
    add_run(pv, "Fès", font=DISPLAY, size=9.8, bold=True, color=INK)

    # --- Reçu de M. / Mme / Société ----------------------------------------
    def field_row(label_parts, *, label_w: float, before=0, height_mm=8.4,
                  blank_w: float | None = None):
        if before:
            sp = doc.add_paragraph()
            fmt_para(sp, line=Pt(before * 2.8346), after=0)
            style_run(sp.add_run(" "), size=1)
        ft = doc.add_table(rows=1, cols=2)
        bw = blank_w if blank_w is not None else CONTENT_W - label_w
        table_fixed(ft, [label_w, bw], total_w=CONTENT_W)
        table_borders(ft, {k: None for k in ("top", "left", "bottom", "right", "insideH", "insideV")})
        table_cell_margins(ft, 0, 0, 0, 0)
        r = ft.rows[0]
        row_height(r, height_mm)
        lc, bc = r.cells
        lc.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
        cell_margins(lc, 0, 0, 0.9, 3.0)
        lp = cell_p(lc, first=True, line=1.0)
        for text, fmt in label_parts:
            add_run(lp, text, **fmt)
        blank_cell(bc)
        return ft

    sp = doc.add_paragraph()
    fmt_para(sp, line=Pt(5.2 * 2.8346), after=0)
    style_run(sp.add_run(" "), size=1)

    label_std = dict(font=BODY, size=5.9, bold=True, color=MUTED, letter=0.75)
    field_row([("REÇU DE M. / MME / SOCIÉTÉ", label_std)], label_w=40.0, height_mm=8.8)

    # --- Panneau montant + mode de paiement --------------------------------
    sp = doc.add_paragraph()
    fmt_para(sp, line=Pt(5.0 * 2.8346), after=0)
    style_run(sp.add_run(" "), size=1)

    mt = doc.add_table(rows=1, cols=3)
    table_fixed(mt, [121.5, 5.0, 65.5], total_w=CONTENT_W)
    table_borders(mt, {k: None for k in ("top", "left", "bottom", "right", "insideH", "insideV")})
    table_cell_margins(mt, 0, 0, 0, 0)

    cream, gap, pay = mt.rows[0].cells
    cell_bg(cream, CREAM)
    cell_borders(cream, {"left": (4.2, AMBER)})
    cell_margins(cream, 3.8, 6.4, 3.6, 4.6)
    cream.vertical_alignment = WD_ALIGN_VERTICAL.TOP

    p = cell_p(cream, first=True, line=1.0)
    label_run(p, "Montant reçu (en chiffres)", color=INK2, size=6.0)

    amt = cream.add_table(rows=1, cols=2)
    table_fixed(amt, [90.0, 15.0], total_w=105.0)
    table_borders(amt, {k: None for k in ("top", "left", "bottom", "right", "insideH", "insideV")})
    table_cell_margins(amt, 0, 0, 0, 0)
    row_height(amt.rows[0], 10.8)
    ac, mc = amt.rows[0].cells
    ac.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(ac, 0, 0, 0.4, 0)
    ap = cell_p(ac, first=True, line=1.0)
    add_run(ap, " ", size=2, color=WHITE)
    p_border(ap, bottom=(0.75, RULE_INK, 0))
    mc.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(mc, 0, 0, 0.4, 0)
    mp = cell_p(mc, first=True, align="right", line=1.0)
    add_run(mp, "MAD", font=DISPLAY, size=12.8, bold=True, color=INK, letter=-0.2)

    p = cream.paragraphs[-1]
    fmt_para(p, before=4.4, line=1.0)
    label_run(p, "Arrêté à la somme de (en lettres)", color=INK2, size=6.0)

    rule_para(cream, height_mm=6.0, color=RULE_SOFT, width_pt=0.4, before=2.6)
    sep = cream.add_paragraph()
    fmt_para(sep, line=Pt(1), after=0)
    add_run(sep, " ", size=1, color=WHITE)
    rule_para(cream, height_mm=6.0, color=RULE_SOFT, width_pt=0.4, before=0.8)

    cell_borders(pay, {"top": (0.5, "DDD6C9"), "left": (0.5, "DDD6C9"),
                       "bottom": (0.5, "DDD6C9"), "right": (0.5, "DDD6C9")})
    cell_margins(pay, 4.0, 5.0, 3.6, 4.6)
    pay.vertical_alignment = WD_ALIGN_VERTICAL.TOP
    p = cell_p(pay, first=True, line=1.0)
    label_run(p, "Mode de paiement", color=INK2, size=6.0)
    modes = [
        [("□", dict(font=BODY, size=9.4, color=INK)), ("   Espèces", dict(font=BODY, size=8.4, color=INK))],
        [("□", dict(font=BODY, size=9.4, color=INK)),
         ("   Chèque n°  ", dict(font=BODY, size=8.4, color=INK)),
         ("..................", dict(font=BODY, size=8.4, color=MUTED))],
        [("□", dict(font=BODY, size=9.4, color=INK)), ("   Virement / transfert", dict(font=BODY, size=8.4, color=INK))],
        [("□", dict(font=BODY, size=9.4, color=INK)), ("   Carte bancaire", dict(font=BODY, size=8.4, color=INK))],
    ]
    for i, parts in enumerate(modes):
        pm = pay.add_paragraph()
        fmt_para(pm, before=(4.4 if i == 0 else 3.0), line=1.0)
        for text, fmt in parts:
            add_run(pm, text, **fmt)

    # --- Objet / Référence -------------------------------------------------
    soft = dict(font=BODY, size=5.9, bold=False, color="9AA0AD", letter=0.3)
    field_row(
        [("OBJET / RÉFÉRENCE  ", label_std), ("(devis, facture, bon de commande…)", soft)],
        label_w=67.0, before=5.2, height_mm=8.8,
    )

    # --- Fait à + signatures ----------------------------------------------
    sp = doc.add_paragraph()
    fmt_para(sp, line=Pt(5.2 * 2.8346), after=0)
    style_run(sp.add_run(" "), size=1)

    bt = doc.add_table(rows=1, cols=3)
    table_fixed(bt, [58.0, 60.0, 74.0], total_w=CONTENT_W)
    table_borders(bt, {k: None for k in ("top", "left", "bottom", "right", "insideH", "insideV")})
    table_cell_margins(bt, 0, 0, 0, 0)
    row_height(bt.rows[0], 21.5)
    fait, s1, s2 = bt.rows[0].cells

    fait.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(fait, 0, 0, 0, 6.0)
    pf = cell_p(fait, first=True, line=1.0)
    label_run(pf, "Fait à Fès, le")
    pr = fait.add_paragraph()
    fmt_para(pr, line=Pt(6.0 * 2.8346), after=0)
    add_run(pr, " ", size=2, color=WHITE)
    p_border(pr, bottom=(0.5, RULE_COLOR, 0))

    for cell, caption, right_pad in (
        (s1, "Le client", 8.0),
        (s2, "Pour NOVAPUB — cachet et signature", 0.0),
    ):
        cell.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
        cell_margins(cell, 0, 0, 0, right_pad)
        ps = cell_p(cell, first=True, line=1.0)
        add_run(ps, " ", size=2, color=WHITE)
        p_border(ps, bottom=(0.75, INK, 0))
        pc = cell.add_paragraph()
        fmt_para(pc, before=3.0, line=1.0)
        add_run(pc, caption, font=BODY, size=6.4, color=INK2)

    path = DOCS / "novapub_recu_de_caisse_a5_editable.docx"
    doc.save(str(path))
    finalize_docx(
        path,
        title="NOVAPUB — Reçu de caisse A5 (éditable)",
        subject="Reçu de caisse NOVAPUB — version Word éditable, A5 paysage",
        keywords="NOVAPUB, reçu de caisse, A5, éditable, Word, Maroc",
    )
    return path


def main() -> None:
    DOCS.mkdir(parents=True, exist_ok=True)
    PDFS.mkdir(parents=True, exist_ok=True)
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    docx_path = build_recu()
    pdf = convert_pdf(docx_path, PDFS)
    d = fitz.open(pdf)
    outs = []
    for i, page in enumerate(d):
        pix = page.get_pixmap(matrix=fitz.Matrix(2.25, 2.25), alpha=False)
        out = PREVIEWS / f"recu_a5_editable_p{i + 1}.png"
        pix.save(out)
        outs.append(out)
    n = len(d)
    d.close()
    print(f"  ✓ {docx_path.name} + {pdf.name} — {n} page(s) → {len(outs)} aperçu(s)")
    print("Terminé.")


if __name__ == "__main__":
    main()

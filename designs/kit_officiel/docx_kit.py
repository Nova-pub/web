#!/usr/bin/env python3
"""docx_kit.py — petites briques python-docx pour la charte NOVAPUB.

Tout est construit sur de vrais styles Word (Normal, Heading 1/2), de vrais
tableaux, des champs PAGE / NUMPAGES, et aucune signature de bibliothèque dans
les métadonnées. Utilisé par build_documents.py et build_recu.py.
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

from docx import Document
from docx.enum.table import WD_ALIGN_VERTICAL, WD_ROW_HEIGHT_RULE, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[2]
KIT = Path(__file__).resolve().parent
FONTS = ROOT / "designs" / "fonts"
ASSETS = KIT / "assets"
COMPANY = json.loads((KIT / "company.json").read_text(encoding="utf-8"))


def legal_line(sep="   ·   ", empty="[{label}]"):
    """Mentions légales : valeurs de company.json si renseignées, sinon placeholder."""
    parts = []
    for label, key in (("ICE", "ice"), ("RC", "rc"), ("IF", "if"), ("Patente", "patente")):
        val = str(COMPANY.get(key) or "").strip()
        parts.append(f"{label} : {val if val else empty.format(label=label)}")
    return sep.join(parts)

# --- Tokens Ink & Amber ------------------------------------------------------
INK = "12141A"
INK2 = "3C4250"
MUTED = "7A8090"
LINE = "E6DFD3"
LINE_SOFT = "EDE8DF"
CREAM = "F7F4EE"
CREAM_SOFT = "FBF9F5"
AMBER = "FF9F1C"
AMBER_600 = "EF8C00"
AMBER_TINT = "FFF2DD"
WHITE = "FFFFFF"
CREAM_ON_INK = "C9C5BC"
ARABIC_ON_INK = "FFCF85"
TOKEN = "8A6A3B"  # couleur des champs à compléter [comme ceci]

DISPLAY = "Space Grotesk"
BODY = "Inter"
ARABIC = "Tajawal"

MM = 72 / 25.4  # points par mm (contexte PDF)
CONTENT_W = 182  # mm utiles A4 (210 - 2 x 14)

LOGO_CREAM = ASSETS / "logo_mark_cream.png"
LOGO_TILE = ASSETS / "logo_novapub.png"

# --- Ordres des enfants XML (schéma OOXML) -----------------------------------
_D = "w:"

RPR_ORDER = [
    "rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike",
    "dstrike", "outline", "shadow", "emboss", "imprint", "noProof", "snapToGrid",
    "vanish", "webHidden", "color", "spacing", "w", "kern", "position", "sz",
    "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText", "vertAlign",
    "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath",
]
PPR_ORDER = [
    "pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl",
    "numPr", "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens",
    "kinsoku", "wordWrap", "overflowPunct", "topLinePunct", "autoSpaceDE",
    "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid", "spacing", "ind",
    "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc", "textDirection",
    "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr",
    "sectPr", "pPrChange",
]
TCPR_ORDER = [
    "cnfStyle", "tcW", "gridSpan", "hMerge", "vMerge", "tcBorders", "shd", "noWrap",
    "tcMar", "textDirection", "tcFitText", "vAlign", "hideMark",
]
TBLPR_ORDER = [
    "tblStyle", "tblpPr", "tblOverlap", "bidiVisual", "tblStyleRowBandSize",
    "tblStyleColBandSize", "tblW", "jc", "tblCellSpacing", "tblInd", "tblBorders",
    "shd", "tblLayout", "tblCellMar", "tblLook", "tblCaption", "tblDescription",
]
TRPR_ORDER = [
    "cnfStyle", "divId", "gridBefore", "gridAfter", "wBefore", "wAfter", "cantSplit",
    "trHeight", "tblHeader", "tblCellSpacing", "jc", "hidden",
]
PBDR_ORDER = ["top", "left", "bottom", "right", "between", "bar"]
TBLBORDERS_ORDER = ["top", "left", "bottom", "right", "insideH", "insideV"]


def _order(names: list[str]) -> list[str]:
    return [_D + n for n in names]


RPR_ORDER_Q = _order(RPR_ORDER)
PPR_ORDER_Q = _order(PPR_ORDER)
TCPR_ORDER_Q = _order(TCPR_ORDER)
TBLPR_ORDER_Q = _order(TBLPR_ORDER)
TRPR_ORDER_Q = _order(TRPR_ORDER)


def insert_ordered(parent, el, order: list[str]):
    """Insère `el` dans `parent` au bon rang (remplace l'élément existant)."""
    tag = el.tag
    name = "w:" + tag.split("}")[1]
    for child in list(parent):
        if child.tag == tag:
            parent.remove(child)
    idx = order.index(name) if name in order else len(order)
    for child in parent:
        cname = "w:" + child.tag.split("}")[1] if "}" in child.tag else child.tag
        cidx = order.index(cname) if cname in order else len(order)
        if cidx > idx:
            child.addprevious(el)
            return el
    parent.append(el)
    return el


def _rgb(hexcolor: str) -> RGBColor:
    return RGBColor.from_string(hexcolor.lstrip("#").upper())


# --- Runs & paragraphes ------------------------------------------------------
def style_run(run, *, font=BODY, size=9.5, bold=False, color=INK, italic=False,
              letter=0.0, rtl=False, underline=False):
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.underline = underline
    run.font.color.rgb = _rgb(color)
    rPr = run._r.get_or_add_rPr()
    rFonts = rPr.rFonts
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        insert_ordered(rPr, rFonts, RPR_ORDER_Q)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), font)
    if letter:
        sp = OxmlElement("w:spacing")
        sp.set(qn("w:val"), str(int(round(letter * 20))))
        insert_ordered(rPr, sp, RPR_ORDER_Q)
    if rtl:
        run.font.rtl = True
        szcs = OxmlElement("w:szCs")
        szcs.set(qn("w:val"), str(int(round(size * 2))))
        insert_ordered(rPr, szcs, RPR_ORDER_Q)
        if bold:
            bcs = OxmlElement("w:bCs")
            insert_ordered(rPr, bcs, RPR_ORDER_Q)
    return run


def add_run(p, text="", **kw):
    r = p.add_run(text)
    style_run(r, **kw)
    return r


ALIGN = {
    "left": WD_ALIGN_PARAGRAPH.LEFT,
    "center": WD_ALIGN_PARAGRAPH.CENTER,
    "right": WD_ALIGN_PARAGRAPH.RIGHT,
    "both": WD_ALIGN_PARAGRAPH.JUSTIFY,
    "justify": WD_ALIGN_PARAGRAPH.JUSTIFY,
}


def fmt_para(p, *, align="left", before=0, after=0, line=1.12, keep_next=False,
             keep_lines=False, left=0, right=0, first=0, page_break_before=False,
             tabs=None):
    pf = p.paragraph_format
    pf.alignment = ALIGN[align]
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    if line is not None:
        pf.line_spacing = line
    pf.keep_with_next = keep_next
    pf.keep_together = keep_lines
    pf.left_indent = Mm(left) if left else None
    pf.right_indent = Mm(right) if right else None
    if first:
        pf.first_line_indent = Mm(first)
    pf.page_break_before = page_break_before
    if tabs:
        for pos, kind in tabs:
            pf.tab_stops.add_tab_stop(Mm(pos), WD_TAB_ALIGNMENT.RIGHT if kind == "right" else WD_TAB_ALIGNMENT.LEFT)
    return p


def add_p(container, text=None, *, style=None, **kw):
    p = container.add_paragraph(style=style)
    pkw = {k: kw.pop(k) for k in list(kw) if k in (
        "align", "before", "after", "line", "keep_next", "keep_lines", "left",
        "right", "first", "page_break_before", "tabs")}
    fmt_para(p, **pkw)
    if text is not None:
        add_run(p, text, **kw)
    return p


def add_rich(container, parts, *, style=None, **kw):
    """parts = [(text, fmt_dict), ...] dans un même paragraphe."""
    p = add_p(container, None, style=style, **kw)
    for text, fmt in parts:
        add_run(p, text, **fmt)
    return p


def cell_clear(cell):
    p = cell.paragraphs[0]
    for child in list(p._p):
        if child.tag != qn("w:pPr"):
            p._p.remove(child)
    fmt_para(p, line=1.0)
    return p


def cell_p(cell, text=None, *, first=False, **kw):
    if first:
        p = cell_clear(cell)
        pkw = {k: kw.pop(k) for k in list(kw) if k in (
            "align", "before", "after", "line", "keep_next", "keep_lines", "left",
            "right", "first", "page_break_before", "tabs")}
        fmt_para(p, **pkw)
        if text is not None:
            add_run(p, text, **kw)
        return p
    return add_p(cell, text, **kw)


# --- Bordures / fonds / marges ----------------------------------------------
def p_border(p, *, left=None, bottom=None, top=None, right=None):
    """left/bottom/... = (epaisseur_pt, couleur, espace_pt)."""
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    specs = {"top": top, "left": left, "bottom": bottom, "right": right}
    for side in PBDR_ORDER:
        v = specs.get(side)
        if v:
            sz, color, space = v
            el = OxmlElement(f"w:{side}")
            el.set(qn("w:val"), "single")
            el.set(qn("w:sz"), str(max(2, int(round(sz * 8)))))
            el.set(qn("w:space"), str(int(space)))
            el.set(qn("w:color"), color)
            pBdr.append(el)
    insert_ordered(pPr, pBdr, PPR_ORDER_Q)


def cell_bg(cell, color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color.lstrip("#").upper())
    insert_ordered(tcPr, shd, TCPR_ORDER_Q)


def cell_margins(cell, top=1.4, left=1.8, bottom=1.4, right=1.8):
    tcPr = cell._tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for side, v in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(int(round(v * 56.6929))))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    insert_ordered(tcPr, mar, TCPR_ORDER_Q)


def cell_borders(cell, spec: dict):
    """spec = {côté: None | (epaisseur_pt, couleur)} pour top/left/bottom/right."""
    tcPr = cell._tc.get_or_add_tcPr()
    b = OxmlElement("w:tcBorders")
    for side in ("top", "left", "bottom", "right"):
        if side not in spec:
            continue
        v = spec[side]
        el = OxmlElement(f"w:{side}")
        if v is None:
            el.set(qn("w:val"), "nil")
        else:
            sz, color = v
            el.set(qn("w:val"), "single")
            el.set(qn("w:sz"), str(max(2, int(round(sz * 8)))))
            el.set(qn("w:space"), "0")
            el.set(qn("w:color"), color)
        b.append(el)
    insert_ordered(tcPr, b, TCPR_ORDER_Q)


def table_borders(table, spec: dict):
    """spec = {top/left/bottom/right/insideH/insideV: None | (pt, couleur)}."""
    tblPr = table._tbl.tblPr
    b = OxmlElement("w:tblBorders")
    for side in TBLBORDERS_ORDER:
        v = spec.get(side)
        el = OxmlElement(f"w:{side}")
        if v is None:
            el.set(qn("w:val"), "nil")
        else:
            sz, color = v
            el.set(qn("w:val"), "single")
            el.set(qn("w:sz"), str(max(2, int(round(sz * 8)))))
            el.set(qn("w:space"), "0")
            el.set(qn("w:color"), color)
        b.append(el)
    insert_ordered(tblPr, b, TBLPR_ORDER_Q)


def table_cell_margins(table, top=1.4, left=1.8, bottom=1.4, right=1.8):
    tblPr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for side, v in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(int(round(v * 56.6929))))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    insert_ordered(tblPr, mar, TBLPR_ORDER_Q)


def table_fixed(table, widths_mm: list[float], total_w: float | None = None):
    tblPr = table._tbl.tblPr
    table.autofit = False
    total = total_w if total_w is not None else sum(widths_mm)
    w = OxmlElement("w:tblW")
    w.set(qn("w:w"), str(int(round(total * 56.6929))))
    w.set(qn("w:type"), "dxa")
    insert_ordered(tblPr, w, TBLPR_ORDER_Q)
    ind = OxmlElement("w:tblInd")
    ind.set(qn("w:w"), "0")
    ind.set(qn("w:type"), "dxa")
    insert_ordered(tblPr, ind, TBLPR_ORDER_Q)
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    insert_ordered(tblPr, layout, TBLPR_ORDER_Q)
    for i, wm in enumerate(widths_mm):
        table.columns[i].width = Mm(wm)
    for row in table.rows:
        for i, cell in enumerate(row.cells):
            if i < len(widths_mm):
                cell.width = Mm(widths_mm[i])


def row_height(row, mm, rule="atLeast"):
    trPr = row._tr.get_or_add_trPr()
    h = OxmlElement("w:trHeight")
    h.set(qn("w:val"), str(int(round(mm * 56.6929))))
    h.set(qn("w:hRule"), "exact" if rule == "exact" else "atLeast")
    insert_ordered(trPr, h, TRPR_ORDER_Q)


def no_split(row):
    trPr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:cantSplit")
    insert_ordered(trPr, el, TRPR_ORDER_Q)


def table_header(row):
    trPr = row._tr.get_or_add_trPr()
    el = OxmlElement("w:tblHeader")
    insert_ordered(trPr, el, TRPR_ORDER_Q)


# --- Champs Word -------------------------------------------------------------
def add_field(p, instr, placeholder="1", **fmt):
    r1 = p.add_run()
    style_run(r1, **fmt)
    fc1 = OxmlElement("w:fldChar")
    fc1.set(qn("w:fldCharType"), "begin")
    r1._r.append(fc1)

    r2 = p.add_run()
    style_run(r2, **fmt)
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = f" {instr} "
    r2._r.append(it)

    r3 = p.add_run()
    style_run(r3, **fmt)
    fc2 = OxmlElement("w:fldChar")
    fc2.set(qn("w:fldCharType"), "separate")
    r3._r.append(fc2)

    add_run(p, placeholder, **fmt)

    r5 = p.add_run()
    style_run(r5, **fmt)
    fc3 = OxmlElement("w:fldChar")
    fc3.set(qn("w:fldCharType"), "end")
    r5._r.append(fc3)


# --- Styles du document ------------------------------------------------------
def set_style_font(style, *, font, size, bold=False, color=INK, italic=False):
    style.font.name = font
    style.font.size = Pt(size)
    style.font.bold = bold
    style.font.italic = italic
    style.font.color.rgb = _rgb(color)
    rPr = style.element.get_or_add_rPr()
    rFonts = rPr.rFonts
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        insert_ordered(rPr, rFonts, RPR_ORDER_Q)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), font)


def setup_document(page_w=210, page_h=297, margins=(31, 22, 14, 14)):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Mm(page_w)
    sec.page_height = Mm(page_h)
    sec.top_margin = Mm(margins[0])
    sec.bottom_margin = Mm(margins[1])
    sec.left_margin = Mm(margins[2])
    sec.right_margin = Mm(margins[3])
    sec.header_distance = Mm(8)
    sec.footer_distance = Mm(8)

    normal = doc.styles["Normal"]
    set_style_font(normal, font=BODY, size=9.5, color=INK)
    npf = normal.paragraph_format
    npf.space_before = Pt(0)
    npf.space_after = Pt(0)
    npf.line_spacing = 1.12

    h1 = doc.styles["Heading 1"]
    set_style_font(h1, font=DISPLAY, size=23, bold=True, color=INK)
    h1.paragraph_format.space_before = Pt(0)
    h1.paragraph_format.space_after = Pt(2)
    h1.paragraph_format.line_spacing = 0.98
    h1.paragraph_format.keep_with_next = True

    h2 = doc.styles["Heading 2"]
    set_style_font(h2, font=DISPLAY, size=9.8, bold=True, color=INK)
    h2.paragraph_format.space_before = Pt(9)
    h2.paragraph_format.space_after = Pt(3)
    h2.paragraph_format.keep_with_next = True
    h2.paragraph_format.line_spacing = 1.0

    # Langue française par défaut
    rpr_default = doc.styles.element.find(qn("w:docDefaults")).find(qn("w:rPrDefault")).find(qn("w:rPr"))
    lang = OxmlElement("w:lang")
    lang.set(qn("w:val"), "fr-FR")
    lang.set(qn("w:eastAsia"), "fr-FR")
    lang.set(qn("w:bidi"), "ar-MA")
    insert_ordered(rpr_default, lang, RPR_ORDER_Q)
    return doc


# --- En-tête / pied de page --------------------------------------------------
def _header_band_table(container, doc_type, subtitle, *, width_total=182):
    t = container.add_table(rows=2, cols=3, width=Mm(width_total))
    table_fixed(t, [15, 115, 52], total_w=width_total)
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 0, 0, 0, 0)

    row, strip = t.rows
    no_split(row)
    row_height(row, 18.4)
    for c in row.cells:
        cell_bg(c, INK)
        cell_margins(c, 1.6, 2.2, 1.6, 2.2)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    # logo
    c0 = row.cells[0]
    p = cell_p(c0, first=True, align="center", line=1.0)
    p.add_run().add_picture(str(LOGO_CREAM), width=Mm(10.6))
    cell_margins(c0, 1.2, 1.6, 1.2, 0.4)

    # wordmark + taglines
    c1 = row.cells[1]
    p1 = cell_p(c1, first=True, line=0.9)
    add_run(p1, "NOVA", font=DISPLAY, size=16.5, bold=True, color=CREAM, letter=-0.35)
    add_run(p1, "PUB", font=DISPLAY, size=16.5, bold=True, color=AMBER, letter=-0.35)
    p2 = cell_p(c1, line=1.0, before=1.8)
    add_run(p2, "MATÉRIAUX PUBLICITAIRES & FOURNITURES D'IMPRESSION",
            font=BODY, size=5.7, bold=True, color=CREAM_ON_INK, letter=0.55)
    p3 = cell_p(c1, line=1.0, before=0.6)
    add_run(p3, COMPANY["tagline_ar"], font=ARABIC, size=6.6, bold=False,
            color=ARABIC_ON_INK, rtl=True)

    # type de document
    c2 = row.cells[2]
    size = 18 if len(doc_type) <= 6 else (15.5 if len(doc_type) <= 8 else 11.2)
    text = doc_type.upper()
    if len(text) > 13:
        text = text.replace(" DE ", " DE\n")
        lines = text.split("\n")
    else:
        lines = [text]
    for i, line in enumerate(lines):
        p = cell_p(c2, first=(i == 0), align="right", line=1.02,
                   before=(0 if i == 0 else 0.4))
        add_run(p, line, font=DISPLAY, size=(size if i == 0 else size * 0.92),
                bold=True, color=AMBER, letter=0.2)
    if subtitle:
        p = cell_p(c2, align="right", line=1.0, before=2.0)
        add_run(p, subtitle.upper(), font=BODY, size=5.6, bold=True,
                color=CREAM_ON_INK, letter=0.65)

    # bande ambre
    strip.cells[2].merge(strip.cells[0])
    merged = strip.cells[0]
    cell_bg(merged, AMBER)
    cell_margins(merged, 0, 0, 0, 0)
    row_height(strip, 1.5, "exact")
    sp = cell_p(merged, first=True, line=1.0, after=0)
    add_run(sp, " ", font=BODY, size=1, color=AMBER)
    return t


def _compact_header(container, left_text, right_text):
    p0 = container.paragraphs[0]
    for child in list(p0._p):
        if child.tag != qn("w:pPr"):
            p0._p.remove(child)
    fmt_para(p0, tabs=[(CONTENT_W, "right")], after=0, line=1.0)
    add_run(p0, "NOVAPUB", font=DISPLAY, size=7.6, bold=True, color=INK)
    add_run(p0, "   ·   " + left_text, font=BODY, size=6.8, bold=True, color=INK2, letter=0.35)
    add_run(p0, "\t" + right_text, font=BODY, size=6.5, color=MUTED)
    p_border(p0, bottom=(0.75, INK, 4))
    # un second paragraphe vide pour la respiration
    p1 = add_p(container, "", size=1, after=0, line=1.0)


def _footer_content(container, *, hide_legal=False, extra_left=None):
    p0 = container.paragraphs[0]
    for child in list(p0._p):
        if child.tag != qn("w:pPr"):
            p0._p.remove(child)
    fmt_para(p0, tabs=[(CONTENT_W, "right")], after=1.2, line=1.05)
    add_run(p0, "NOVAPUB", font=DISPLAY, size=6.9, bold=True, color=INK)
    contact = (f"   ·   WhatsApp {COMPANY['phone']}   ·   {COMPANY['email']}   ·   "
               f"{COMPANY['website'].replace('https://', '')}")
    add_run(p0, contact, font=BODY, size=6.5, color=MUTED)
    add_run(p0, "\tPage ", font=BODY, size=6.5, color=MUTED)
    add_field(p0, "PAGE", "1", font=BODY, size=6.5, color=INK, bold=True)
    add_run(p0, " / ", font=BODY, size=6.5, color=MUTED)
    add_field(p0, "NUMPAGES", "1", font=BODY, size=6.5, color=INK, bold=True)
    p_border(p0, top=(0.75, LINE, 4))

    p1 = add_p(container, None, after=0, line=1.05)
    if extra_left:
        add_run(p1, extra_left, font=BODY, size=6.2, color=MUTED)
        add_run(p1, "   ·   ", font=BODY, size=6.2, color=MUTED)
    if not hide_legal:
        legal = (legal_line() + "   ·   " + str(COMPANY.get("address") or ""))
        add_run(p1, legal, font=BODY, size=6.2, color=MUTED)


def build_furniture(doc, *, doc_type, subtitle, compact_left, compact_right):
    sec = doc.sections[0]
    sec.different_first_page_header_footer = True

    first_h = sec.first_page_header
    # supprime le paragraphe par défaut au profit du bandeau
    h0 = first_h.paragraphs[0]
    fmt_para(h0, line=1.0)
    style_run(h0.add_run(""), size=1)
    _header_band_table(first_h, doc_type, subtitle)

    other_h = sec.header
    _compact_header(other_h, compact_left, compact_right)

    for footer in (sec.footer, sec.first_page_footer):
        _footer_content(footer)


# --- Cartes, tableaux, blocs réutilisables ----------------------------------
def spacer(doc, mm=3.0):
    p = doc.add_paragraph()
    fmt_para(p, line=1.0, after=0, before=0)
    style_run(p.add_run(" "), size=1)
    p.paragraph_format.line_spacing = Pt(max(1, mm * 2.8346))
    return p


def kicker_text(p, text, *, color=AMBER_600):
    add_run(p, text.upper(), font=DISPLAY, size=6.6, bold=True, color=color, letter=1.15)


def title_block(doc, *, kicker, title, subtitle, meta, title_size=22.5):
    """Titre à gauche, encadré méta crème à droite (N°, date, ...)."""
    t = doc.add_table(rows=1, cols=2)
    table_fixed(t, [116, 66], total_w=CONTENT_W)
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 0, 0, 0, 0)

    left, right = t.rows[0].cells
    left.vertical_alignment = WD_ALIGN_VERTICAL.BOTTOM
    cell_margins(left, 1.2, 0, 1.2, 5)

    pk = cell_p(left, first=True, after=2.5, line=1.0)
    kicker_text(pk, kicker)
    ph = left.add_paragraph(style="Heading 1")
    add_run(ph, title, font=DISPLAY, size=title_size, bold=True, color=INK, letter=-0.45)
    ps = cell_p(left, after=0, line=1.16)
    add_run(ps, subtitle, font=BODY, size=8.3, color=INK2)

    right.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    cell_bg(right, CREAM)
    cell_margins(right, 3.4, 4.0, 3.4, 4.0)
    for i, (label, value) in enumerate(meta):
        p = cell_p(right, first=(i == 0), tabs=[(58.0, "right")],
                   before=(0 if i == 0 else 2.1), line=1.05)
        add_run(p, label.upper(), font=BODY, size=5.9, bold=True, color=MUTED, letter=0.75)
        add_run(p, "\t", font=BODY, size=7.5)
        add_run(p, value, font=DISPLAY, size=8.1, bold=True, color=INK)
    return t


def section_label(doc, text, *, before=5.2, after=1.8):
    p = add_p(doc, None, before=before, after=after, keep_next=True, line=1.0)
    add_run(p, "▪ ", font=BODY, size=6.5, bold=True, color=AMBER)
    add_run(p, text.upper(), font=DISPLAY, size=6.6, bold=True, color=INK, letter=1.15)
    return p


def party_card(cell, *, kicker, title_parts, lines, footer_lines=None, kicker_color=AMBER_600):
    """Carte crème : sur-titre, titre (liste de (texte, fmt)), lignes."""
    cell_bg(cell, CREAM)
    cell_margins(cell, 3.2, 3.8, 3.2, 3.8)
    cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP

    p = cell_p(cell, first=True, line=1.0, after=2.0)
    kicker_text(p, kicker, color=kicker_color)
    pt = cell_p(cell, line=1.06, after=2.4)
    for text, fmt in title_parts:
        add_run(pt, text, **fmt)
    def _col(v):
        return TOKEN if v.strip().startswith("[") and v.strip().endswith("]") else INK

    for i, line in enumerate(lines):
        p = cell_p(cell, line=1.22, after=0.2)
        if isinstance(line, tuple):
            label, value = line
            add_run(p, label.upper(), font=BODY, size=5.9, bold=True, color=MUTED, letter=0.6)
            add_run(p, "  ", font=BODY, size=7.4)
            add_run(p, value, font=BODY, size=7.6, color=_col(value))
        else:
            add_run(p, line, font=BODY, size=7.6,
                    color=TOKEN if _col(line) == TOKEN else INK2)
    if footer_lines:
        p = cell_p(cell, before=2.2, line=1.15)
        add_run(p, footer_lines, font=BODY, size=6.3, color=MUTED)


def two_cards(doc, left_fn, right_fn, *, widths=(89, 4, 89), left_mm=0, before=0):
    t = doc.add_table(rows=1, cols=3)
    table_fixed(t, list(widths), total_w=sum(widths))
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 0, 0, 0, 0)
    no_split(t.rows[0])
    lc, mid, rc = t.rows[0].cells
    cell_margins(mid, 0, 0, 0, 0)
    left_fn(lc)
    right_fn(rc)
    return t


def items_table(doc, *, rows=5, cols=None, start_index=1, header=None,
                widths=None, row_mm=9.6, first_col_numbers=True, aligns=None):
    if cols is None:
        cols = len(widths)
    t = doc.add_table(rows=1 + rows, cols=cols)
    table_fixed(t, widths, total_w=sum(widths))
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 1.2, 1.8, 1.2, 1.8)

    hdr = t.rows[0]
    table_header(hdr)
    no_split(hdr)
    row_height(hdr, 7.4)
    for i, label in enumerate(header):
        c = hdr.cells[i]
        cell_bg(c, INK)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        if aligns is not None:
            align = aligns[i]
        else:
            align = "center" if i in (0, 3) else ("right" if i >= len(header) - 2 else "left")
        p = cell_p(c, first=True, align=align, line=1.0)
        add_run(p, label.upper(), font=DISPLAY, size=6.15, bold=True, color=CREAM, letter=0.5)

    for r in range(rows):
        row = t.rows[r + 1]
        no_split(row)
        row_height(row, row_mm)
        for i in range(cols):
            c = row.cells[i]
            c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            cell_borders(c, {"bottom": (0.5, LINE)})
            p = cell_p(c, first=True, line=1.0)
            if i == 0 and first_col_numbers:
                fmt_para(p, align="center")
                add_run(p, f"{start_index + r:02d}", font=DISPLAY, size=7.0, bold=True, color=MUTED)
    return t


def totals_table(doc, *, rows, ttc_label, ttc_value, width=74, label_w=45, value_w=29, total_note=None):
    """rows = [(label, value, style)] ; style: 'normal' | 'muted' | 'ttc'."""
    t = doc.add_table(rows=len(rows) + 1, cols=2)
    table_fixed(t, [label_w, value_w], total_w=width)
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 1.3, 2.6, 1.3, 2.6)
    for i, (label, value, style) in enumerate(rows):
        row = t.rows[i]
        no_split(row)
        row_height(row, 6.6)
        for j, txt in enumerate((label, value)):
            c = row.cells[j]
            c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            cell_borders(c, {"bottom": (0.5, LINE_SOFT)})
            p = cell_p(c, first=True, align="left" if j == 0 else "right", line=1.0)
            if style == "muted":
                add_run(p, txt, font=BODY, size=7.6, color=MUTED)
            else:
                add_run(p, txt, font=BODY, size=8.2, bold=(j == 0), color=INK2 if j == 0 else INK)
    # ligne TTC encre
    row = t.rows[-1]
    no_split(row)
    row_height(row, 10.2)
    for j, txt in enumerate((ttc_label, ttc_value)):
        c = row.cells[j]
        cell_bg(c, INK)
        cell_margins(c, 1.6, 2.6, 1.6, 2.6)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell_p(c, first=True, align="left" if j == 0 else "right", line=1.0)
        if j == 0:
            add_run(p, txt.upper(), font=DISPLAY, size=7.0, bold=True, color=CREAM, letter=0.9)
        else:
            add_run(p, txt, font=DISPLAY, size=10.4, bold=True, color=AMBER)
    return t


def _blank(cell, *, borders=True, height_mm=None):
    pass


def signature_boxes(doc, *, left_title, left_hint, right_title, right_hint, height=25.0,
                    left_stamp=None, right_stamp=None, stamp_mm=29.0):
    """Deux cases signature ; un cachet PNG peut remplacer le texte d'aide d'une case."""
    t = doc.add_table(rows=1, cols=2)
    table_fixed(t, [89, 89], total_w=178)
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 0, 0, 0, 0)
    row = t.rows[0]
    no_split(row)
    if not (left_stamp or right_stamp):
        row_height(row, height)
    for cell, title, hint, stamp in (
        (row.cells[0], left_title, left_hint, left_stamp),
        (row.cells[1], right_title, right_hint, right_stamp),
    ):
        if stamp:
            cell_margins(cell, 1.9, 3.4, 1.6, 3.4)
        else:
            cell_margins(cell, 2.8, 3.4, 2.8, 3.4)
        cell_borders(cell, {s: (0.5, LINE) for s in ("top", "left", "bottom", "right")})
        cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
        p = cell_p(cell, first=True, line=1.0, after=(0.6 if stamp else 1.5))
        kicker_text(p, title, color=AMBER_600)
        if stamp:
            pp = cell.add_paragraph()
            fmt_para(pp, align="center", before=0.2, after=0, line=1.0)
            pic_run = pp.add_run()
            pic_run.add_picture(str(stamp), width=Mm(stamp_mm))
            pic_run.font.size = Pt(1)
            # marque de paragraphe en 1 pt pour ne pas ajouter de hauteur de ligne
            pPr = pp._p.get_or_add_pPr()
            rPr = OxmlElement("w:rPr")
            sz = OxmlElement("w:sz"); sz.set(qn("w:val"), "2"); rPr.append(sz)
            szcs = OxmlElement("w:szCs"); szcs.set(qn("w:val"), "2"); rPr.append(szcs)
            pPr.append(rPr)
        else:
            p = cell_p(cell, line=1.05, after=0)
            add_run(p, hint, font=BODY, size=6.6, color=MUTED)
    return t


def sidebar_total(doc, *, left_builder, rows, ttc_label, ttc_value, left_w=103, gap_w=5, right_w=74):
    """Bloc gauche (conditions) + totaux à droite, alignés en haut."""
    t = doc.add_table(rows=1, cols=3)
    table_fixed(t, [left_w, gap_w, right_w], total_w=left_w + gap_w + right_w)
    table_borders(t, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(t, 0, 0, 0, 0)
    row = t.rows[0]
    no_split(row)
    lc, mid, rc = row.cells
    cell_margins(mid, 0, 0, 0, 0)
    left_builder(lc)
    rc.vertical_alignment = WD_ALIGN_VERTICAL.TOP
    cell_margins(rc, 0, 0, 0, 0)
    # retire le paragraphe initial vide de la cellule avant le sous-tableau
    lead = rc.paragraphs[0]._p
    if not lead.xpath(".//w:t"):
        lead.getparent().remove(lead)
    # sous-table des totaux
    sub = rc.add_table(rows=len(rows) + 1, cols=2)
    table_fixed(sub, [right_w - 29, 29], total_w=right_w)
    table_borders(sub, {k: None for k in TBLBORDERS_ORDER})
    table_cell_margins(sub, 1.3, 2.6, 1.3, 2.6)
    for i, (label, value, style) in enumerate(rows):
        r = sub.rows[i]
        no_split(r)
        row_height(r, 6.6)
        for j, txt in enumerate((label, value)):
            c = r.cells[j]
            c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            cell_borders(c, {"bottom": (0.5, LINE_SOFT)})
            p = cell_p(c, first=True, align="left" if j == 0 else "right", line=1.0)
            if style == "muted":
                add_run(p, txt, font=BODY, size=7.6, color=MUTED)
            else:
                add_run(p, txt, font=BODY, size=8.2, bold=(j == 0), color=INK2 if j == 0 else INK)
    r = sub.rows[-1]
    no_split(r)
    row_height(r, 10.2)
    for j, txt in enumerate((ttc_label, ttc_value)):
        c = r.cells[j]
        cell_bg(c, INK)
        cell_margins(c, 1.6, 2.6, 1.6, 2.6)
        c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell_p(c, first=True, align="left" if j == 0 else "right", line=1.0)
        if j == 0:
            add_run(p, txt.upper(), font=DISPLAY, size=7.0, bold=True, color=CREAM, letter=0.9)
        else:
            add_run(p, txt, font=DISPLAY, size=10.4, bold=True, color=AMBER)
    # le paragraphe de fin de cellule (obligatoire après un tableau) est réduit au minimum
    tail = rc.paragraphs[-1]
    if len(tail.runs) == 0:
        fmt_para(tail, line=1.0, after=0, before=0)
        style_run(tail.add_run(" "), size=1)
    return t


def conditions_block(cell, title, items, *, extra=None):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
    cell_margins(cell, 0, 0, 0, 2)
    p = cell_p(cell, first=True, line=1.0, after=2.6)
    kicker_text(p, title, color=INK)
    for it in items:
        p = cell_p(cell, line=1.22, after=1.6)
        add_run(p, "—  ", font=BODY, size=8.0, bold=True, color=AMBER_600)
        if isinstance(it, tuple):
            label, value = it
            add_run(p, label + " ", font=BODY, size=7.5, bold=True, color=INK2)
            add_run(p, value, font=BODY, size=7.5, color=INK2)
        else:
            add_run(p, it, font=BODY, size=7.5, color=INK2)
    if extra:
        extra(cell)
    return cell


def article_heading(doc, number, title, *, before=6.0):
    p = doc.add_paragraph(style="Heading 2")
    fmt_para(p, before=before, after=2.2, keep_next=True, line=1.0, left=3.2)
    p_border(p, left=(2.2, AMBER, 7))
    add_run(p, f"{number:02d}", font=DISPLAY, size=9.6, bold=True, color=AMBER_600)
    add_run(p, "   " + title.upper(), font=DISPLAY, size=9.4, bold=True, color=INK, letter=0.45)
    return p


def body(doc, text, *, after=2.9, size=9.0, color=INK2, align="both", before=0, line=1.25):
    p = add_p(doc, text, align=align, before=before, after=after, line=line)
    for r in p.runs:
        # re-style en gardant le texte
        style_run(r, font=BODY, size=size, color=color)
    return p


def body_regex_muted(doc, text, *, tokens=None, after=2.9, size=9.0, color=INK2,
                     align="both", before=0, line=1.25):
    """Paragraphe où les segments entre [ ] sont en couleur TOKEN."""
    import re as _re
    p = add_p(doc, None, align=align, before=before, after=after, line=line)
    parts = _re.split(r"(\[[^\]]+\])", text)
    for part in parts:
        if not part:
            continue
        if part.startswith("[") and part.endswith("]"):
            add_run(p, part, font=BODY, size=size, color=TOKEN)
        else:
            add_run(p, part, font=BODY, size=size, color=color)
    return p


# --- Finalisation (métadonnées, conversion PDF) -----------------------------
def finalize_docx(path: Path, *, title: str, subject: str, keywords: str, description: str = ""):
    """Métadonnées propres + app.xml sans signature de bibliothèque."""
    doc = Document(str(path))
    cp = doc.core_properties
    cp.title = title
    cp.subject = subject
    cp.author = "NOVAPUB"
    cp.last_modified_by = "NOVAPUB"
    cp.comments = ""
    cp.keywords = keywords
    cp.category = "Document commercial"
    cp.description = description or ""
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    cp.created = now
    cp.modified = now
    cp.revision = 1
    doc.save(str(path))

    # patch app.xml (Application / Company) et suppression du thumbnail
    tmp = path.with_suffix(".tmp.docx")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            name = item.filename
            data = zin.read(name)
            if name == "docProps/app.xml":
                txt = data.decode("utf-8")
                txt = re.sub(r"<Application>.*?</Application>", "<Application>NOVAPUB</Application>", txt)
                txt = re.sub(r"<Company>.*?</Company>", "<Company>NOVAPUB</Company>", txt)
                txt = re.sub(r"<Company/>", "<Company>NOVAPUB</Company>", txt)
                data = txt.encode("utf-8")
            if name == "docProps/thumbnail.jpeg":
                continue
            if name == "_rels/.rels":
                txt = data.decode("utf-8")
                txt = re.sub(r'<Relationship[^>]*metadata/thumbnail[^>]*/>', "", txt)
                data = txt.encode("utf-8")
            if name == "docProps/core.xml":
                data = data.replace(b"python-docx", b"NOVAPUB")
            zout.writestr(item, data)
    tmp.replace(path)


def convert_pdf(docx_path: Path, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["libreoffice", "--headless", "--convert-to", "pdf", "--outdir", str(out_dir), str(docx_path)],
        check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180,
    )
    return out_dir / (docx_path.stem + ".pdf")

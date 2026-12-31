#!/usr/bin/env python3
"""build_documents.py — kit de documents officiels NOVAPUB (DOCX + PDF).

Modèles A4 générés avec python-docx selon la charte « Ink & Amber » :
  - Devis
  - Bon de commande
  - Bon de livraison
  - Facture
  - Contrat de vente de matériaux
  - Contrat de prestation de services (enseigne, signalétique, impression)

Chaque DOCX est éditable ; le PDF est converti par LibreOffice.
Usage (depuis la racine du dépôt) :
    python3 designs/kit_officiel/build_documents.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import pymupdf as fitz  # noqa: E402

from docx_kit import (  # noqa: E402
    AMBER, AMBER_600, ARABIC, BODY, COMPANY, CREAM, CREAM_ON_INK, DISPLAY, INK,
    INK2, LINE, LINE_SOFT, MUTED, ROOT, TOKEN, WHITE, add_field, add_p, add_rich,
    add_run, article_heading, body, body_regex_muted, build_furniture, cell_bg,
    cell_borders, cell_margins, cell_p, conditions_block, convert_pdf, finalize_docx,
    items_table, legal_line, no_split, party_card, p_border, row_height, section_label,
    setup_document, sidebar_total, signature_boxes, spacer, table_borders,
    table_cell_margins, table_fixed, kicker_text, title_block, two_cards, fmt_para,
)
from docx.enum.table import WD_ALIGN_VERTICAL  # noqa: E402

DOCS = HERE / "documents"
PDFS = DOCS / "pdf"
PREVIEWS = DOCS / "previews"
STAMP = HERE / "cachet" / "cachet_novapub_50mm_stamp.png"


# ---------------------------------------------------------------------------
# Blocs communs
# ---------------------------------------------------------------------------
def emetteur_card(cell, kicker="ÉMETTEUR"):
    party_card(
        cell,
        kicker=kicker,
        title_parts=[
            ("NOVA", dict(font=DISPLAY, size=12.6, bold=True, color=INK, letter=-0.3)),
            ("PUB", dict(font=DISPLAY, size=12.6, bold=True, color=AMBER, letter=-0.3)),
        ],
        lines=[
            "Matériaux publicitaires & fournitures d'impression",
            "WhatsApp  " + COMPANY["phone"],
            COMPANY["email"] + "   ·   " + COMPANY["website"].replace("https://", ""),
            "[Adresse de l'entreprise — Fès]",
        ],
        footer_lines=legal_line(),
    )


def client_card(cell, kicker="CLIENT", extra_lines=None):
    lines = [
        ("Contact", "[Nom et prénom]"),
        ("Adresse", "[Adresse complète, ville]"),
        ("Téléphone", "[+212 …]"),
        ("E-mail", "[adresse@email]"),
        ("ICE", "[ICE du client]"),
    ]
    if extra_lines:
        lines.extend(extra_lines)
    party_card(
        cell,
        kicker=kicker,
        title_parts=[("[Raison sociale du client]",
                      dict(font=DISPLAY, size=10.2, bold=True, color=TOKEN))],
        lines=lines,
    )


def parties_block(doc, left_kicker="ÉMETTEUR", right_kicker="CLIENT",
                  client_extra=None, left_fn=None):
    spacer(doc, 2.8)
    two_cards(
        doc,
        left_fn or (lambda c: emetteur_card(c, left_kicker)),
        lambda c: client_card(c, right_kicker, client_extra),
    )


def items_section(doc, *, header, widths, rows, row_mm=9.6, aligns=None, label="Détail de l'offre",
                  note=None):
    section_label(doc, label, before=5.6, after=2.0)
    t = items_table(doc, rows=rows, header=header, widths=widths, row_mm=row_mm, aligns=aligns)
    if note:
        p = add_p(doc, note, size=6.6, color=MUTED, before=1.6, after=0, line=1.1)
    return t


def amount_note_builder(text_lines=None):
    def _build(cell):
        cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
        cell_margins(cell, 0, 0, 0, 2)
        first = cell.paragraphs[0]
        p = cell.add_paragraph() if (first.text or first.runs) else first
        fmt_para(p, line=1.24, after=2.0)
        add_run(p, "Montant en lettres : ", font=BODY, size=7.5, bold=True, color=INK2)
        add_run(p, "[montant en lettres]", font=BODY, size=7.5, color=TOKEN)
        add_run(p, " dirhams TTC.", font=BODY, size=7.5, color=INK2)
        for line in (text_lines or [
            "Tous les montants sont exprimés en dirhams marocains (MAD).",
        ]):
            pp = cell.add_paragraph()
            fmt_para(pp, line=1.2, after=1.2)
            add_run(pp, line, font=BODY, size=6.8, color=MUTED)
    return _build


def small_note(doc, text, *, before=2.2, after=0):
    return add_p(doc, text, size=6.5, color=MUTED, before=before, after=after, line=1.15)


def new_document(doc_type, subtitle, compact_left, compact_right):
    doc = setup_document()
    build_furniture(doc, doc_type=doc_type, subtitle=subtitle,
                    compact_left=compact_left, compact_right=compact_right)
    return doc


# ---------------------------------------------------------------------------
# 1. DEVIS
# ---------------------------------------------------------------------------
def build_devis() -> Path:
    doc = new_document("DEVIS", "Offre de prix", "Devis n° [DEV-2026-0001]",
                       "Proposition commerciale")
    title_block(
        doc,
        kicker="Proposition commerciale",
        title="Devis commercial",
        subtitle="Fourniture de matériaux publicitaires et de fournitures d'impression. "
                 "Merci pour votre demande : vous trouverez ci-dessous le détail de notre proposition.",
        meta=[
            ("N° de devis", "[DEV-2026-0001]"),
            ("Date d'émission", "[JJ/MM/AAAA]"),
            ("Valable jusqu'au", "[JJ/MM/AAAA]"),
        ],
    )
    parties_block(doc)

    items_section(
        doc,
        header=["N°", "Désignation", "Réf.", "Qté", "P.U. HT", "Total HT"],
        widths=[8, 78, 22, 14, 28, 32],
        rows=5,
        row_mm=9.2,
        label="Détail de l'offre",
        note="Tous les montants sont exprimés en dirhams marocains (MAD), hors taxes.",
    )

    spacer(doc, 2.6)
    sidebar_total(
        doc,
        left_builder=lambda c: conditions_block(
            c, "Conditions de l'offre",
            [
                ("Validité :", "30 jours à compter de la date d'émission."),
                ("Paiement :", "acompte de 50 % à la commande, solde à la livraison."),
                ("Délai :", "[délai] à compter de la validation du devis."),
                ("Livraison :", "partout au Maroc — [modalités / lieu]."),
                ("Prix :", "en dirhams marocains (MAD) ; TVA 20 % incluse dans le total TTC."),
            ],
            extra=amount_note_builder(["Le présent devis ne constitue pas une facture."]),
        ),
        rows=[
            ("Total HT", "[0,00]", "normal"),
            ("Remise", "[0,00]", "muted"),
            ("TVA 20 %", "[0,00]", "normal"),
        ],
        ttc_label="Total TTC",
        ttc_value="[0,00] MAD",
    )

    spacer(doc, 2.6)
    signature_boxes(
        doc,
        left_title="Bon pour accord — Le client",
        left_hint="Nom, date et signature, précédés de la mention « Lu et approuvé, bon pour accord ».",
        right_title="Pour NOVAPUB",
        right_hint="Cachet et signature.",
        height=36,
        right_stamp=STAMP,
    )
    small_note(doc, "Devis valable 30 jours. Toute commande est soumise à confirmation écrite de NOVAPUB.")

    path = DOCS / "novapub_devis_modele.docx"
    doc.save(str(path))
    finalize_docx(path,
                  title="NOVAPUB — Modèle de devis",
                  subject="Devis commercial — matériaux publicitaires et fournitures d'impression",
                  keywords="NOVAPUB, devis, modèle, matériaux publicitaires, impression, Maroc")
    return path


# ---------------------------------------------------------------------------
# 2. FACTURE
# ---------------------------------------------------------------------------
def build_facture() -> Path:
    doc = new_document("FACTURE", "Document comptable", "Facture n° [FAC-2026-0001]", "Original")
    title_block(
        doc,
        kicker="Document comptable",
        title="Facture",
        subtitle="Vente de matériaux publicitaires et de fournitures d'impression. "
                 "Merci d'indiquer le numéro de facture en référence de votre règlement.",
        meta=[
            ("N° de facture", "[FAC-2026-0001]"),
            ("Date d'émission", "[JJ/MM/AAAA]"),
            ("Échéance", "[JJ/MM/AAAA]"),
            ("Réf. devis", "[DEV-2026-0001]"),
        ],
    )
    parties_block(doc, right_kicker="CLIENT — FACTURÉ À")

    items_section(
        doc,
        header=["N°", "Désignation", "Réf.", "Qté", "P.U. HT", "Total HT"],
        widths=[8, 78, 22, 14, 28, 32],
        rows=5,
        row_mm=9.2,
        label="Détail de la facture",
        note="Tous les montants sont exprimés en dirhams marocains (MAD), hors taxes.",
    )

    spacer(doc, 2.6)
    sidebar_total(
        doc,
        left_builder=lambda c: conditions_block(
            c, "Modalités de règlement",
            [
                ("Virement :", "RIB [RIB bancaire] — [Nom de la banque]."),
                ("Chèque :", "à l'ordre de NOVAPUB."),
                ("Espèces :", "règlement possible sur demande."),
                ("Échéance :", "paiement au plus tard le [JJ/MM/AAAA]."),
            ],
            extra=lambda cell: _invoice_legal_note(cell),
        ),
        rows=[
            ("Total HT", "[0,00]", "normal"),
            ("Remise", "[0,00]", "muted"),
            ("TVA 20 %", "[0,00]", "normal"),
        ],
        ttc_label="Net à payer",
        ttc_value="[0,00] MAD",
    )

    spacer(doc, 2.6)
    signature_boxes(
        doc,
        left_title="Référence de paiement",
        left_hint="Indiquer le numéro de facture sur l'avis de virement ou au dos du chèque.",
        right_title="Pour NOVAPUB",
        right_hint="Cachet et signature.",
        height=36,
        right_stamp=STAMP,
    )
    small_note(doc, "Facture émise en un original. Conservez ce document pour vos archives comptables.")

    path = DOCS / "novapub_facture_modele.docx"
    doc.save(str(path))
    finalize_docx(path,
                  title="NOVAPUB — Modèle de facture",
                  subject="Facture — matériaux publicitaires et fournitures d'impression",
                  keywords="NOVAPUB, facture, modèle, matériaux publicitaires, impression, Maroc")
    return path


def _invoice_legal_note(cell):
    p = cell.add_paragraph()
    fmt_para(p, line=1.2, before=3.0, after=0)
    add_run(p, "En cas de retard de paiement, des pénalités et frais de recouvrement pourront "
               "être appliqués conformément à la réglementation en vigueur.",
            font=BODY, size=6.6, color=MUTED)


# ---------------------------------------------------------------------------
# 3. BON DE COMMANDE
# ---------------------------------------------------------------------------
def build_bon_commande() -> Path:
    doc = new_document("BON DE COMMANDE", "Commande client",
                       "Bon de commande n° [BC-2026-0001]", "Réf. devis [DEV-2026-0001]")
    title_block(
        doc,
        kicker="Commande client",
        title="Bon de commande",
        subtitle="Commande de matériaux publicitaires et de fournitures d'impression. "
                 "Le présent bon confirme la commande passée auprès de NOVAPUB.",
        meta=[
            ("N° de commande", "[BC-2026-0001]"),
            ("Date", "[JJ/MM/AAAA]"),
            ("Réf. devis", "[DEV-2026-0001]"),
            ("Livraison souhaitée", "[JJ/MM/AAAA]"),
        ],
    )
    parties_block(doc, left_kicker="FOURNISSEUR", right_kicker="CLIENT — ACHETEUR")

    items_section(
        doc,
        header=["N°", "Désignation", "Réf.", "Qté", "P.U. HT", "Total HT"],
        widths=[8, 78, 22, 14, 28, 32],
        rows=5,
        row_mm=9.2,
        label="Détail de la commande",
        note="Tous les montants sont exprimés en dirhams marocains (MAD), hors taxes.",
    )

    spacer(doc, 2.6)
    sidebar_total(
        doc,
        left_builder=lambda c: conditions_block(
            c, "Livraison & règlement",
            [
                ("Adresse de livraison :", "[adresse complète, ville]"),
                ("Délai souhaité :", "[délai] à compter de la validation."),
                ("Transport :", "[retrait sur place / livraison NOVAPUB / transporteur]."),
                ("Règlement :", "[virement / chèque / espèces] à [échéance]."),
                ("Référence :", "devis n° [DEV-2026-0001]."),
            ],
            extra=amount_note_builder(["La commande devient définitive après acceptation écrite de NOVAPUB."]),
        ),
        rows=[
            ("Total HT", "[0,00]", "normal"),
            ("Remise", "[0,00]", "muted"),
            ("TVA 20 %", "[0,00]", "normal"),
        ],
        ttc_label="Total TTC",
        ttc_value="[0,00] MAD",
    )

    spacer(doc, 2.6)
    signature_boxes(
        doc,
        left_title="Bon pour commande — Le client",
        left_hint="Nom, date et signature.",
        right_title="Acceptation — Pour NOVAPUB",
        right_hint="Cachet et signature.",
        height=36,
        right_stamp=STAMP,
    )
    small_note(doc, "Toute modification de la commande doit faire l'objet d'un accord écrit entre les parties.")

    path = DOCS / "novapub_bon_de_commande_modele.docx"
    doc.save(str(path))
    finalize_docx(path,
                  title="NOVAPUB — Modèle de bon de commande",
                  subject="Bon de commande — matériaux publicitaires et fournitures d'impression",
                  keywords="NOVAPUB, bon de commande, modèle, matériaux publicitaires, Maroc")
    return path


# ---------------------------------------------------------------------------
# 4. BON DE LIVRAISON
# ---------------------------------------------------------------------------
def build_bon_livraison() -> Path:
    doc = new_document("BON DE LIVRAISON", "Remise de marchandise",
                       "Bon de livraison n° [BL-2026-0001]", "Réf. commande [BC-2026-0001]")
    title_block(
        doc,
        kicker="Remise de marchandise",
        title="Bon de livraison",
        subtitle="Matériaux publicitaires et fournitures d'impression. "
                 "Ce bon accompagne la marchandise et ne vaut pas facture.",
        meta=[
            ("N° de bon", "[BL-2026-0001]"),
            ("Date de livraison", "[JJ/MM/AAAA]"),
            ("Réf. commande", "[BC-2026-0001]"),
            ("Réf. devis", "[DEV-2026-0001]"),
        ],
    )
    parties_block(doc, left_kicker="EXPÉDITEUR", right_kicker="DESTINATAIRE",
                  client_extra=[("Livraison", "[Adresse de livraison complète]"),
                                ("Sur place", "[Nom et téléphone du contact]")])

    items_section(
        doc,
        header=["N°", "Désignation", "Réf.", "Qté commandée", "Qté livrée", "Observations"],
        widths=[8, 72, 20, 24, 20, 38],
        rows=7,
        row_mm=7.1,
        aligns=["center", "left", "left", "center", "center", "left"],
        label="Marchandises livrées",
    )

    spacer(doc, 2.0)
    def left_reception(c):
        conditions_block(
            c, "Conditions de réception",
            [
                "Le destinataire vérifie la marchandise à la remise et signale toute réserve sur ce bon.",
                "La signature du présent bon vaut réception des quantités indiquées.",
                "Les réserves éventuelles doivent être confirmées par écrit dans les plus brefs délais.",
                "Ce bon de livraison ne vaut pas facture.",
            ],
        )
    def right_info(c):
        conditions_block(
            c, "Informations de transport",
            [
                ("Colis / palettes :", "[nombre]"),
                ("Poids / volume :", "[poids ou volume]"),
                ("Transporteur :", "[nom / véhicule]"),
                ("Heure de livraison :", "[HH:MM]"),
            ],
        )
    t = doc.add_table(rows=1, cols=3)
    table_fixed(t, [89, 4, 89], total_w=182)
    table_borders(t, {"top": None, "left": None, "bottom": None, "right": None,
                      "insideH": None, "insideV": None})
    table_cell_margins(t, 0, 0, 0, 0)
    no_split(t.rows[0])
    lc, mid, rc = t.rows[0].cells
    cell_margins(mid, 0, 0, 0, 0)
    left_reception(lc)
    right_info(rc)

    spacer(doc, 2.2)
    signature_boxes(
        doc,
        left_title="Le destinataire",
        left_hint="Nom, date et signature — « Marchandise reçue en bon état apparent ».",
        right_title="Le livreur — NOVAPUB",
        right_hint="Nom, date et signature.",
        height=36,
        right_stamp=STAMP,
    )
    small_note(doc, "Un exemplaire signé est remis au livreur. La facture est adressée séparément.")

    path = DOCS / "novapub_bon_de_livraison_modele.docx"
    doc.save(str(path))
    finalize_docx(path,
                  title="NOVAPUB — Modèle de bon de livraison",
                  subject="Bon de livraison — matériaux publicitaires et fournitures d'impression",
                  keywords="NOVAPUB, bon de livraison, modèle, matériaux publicitaires, Maroc")
    return path


# ---------------------------------------------------------------------------
# 5. CONTRAT DE VENTE DE MATÉRIAUX
# ---------------------------------------------------------------------------
def contract_signature_line(doc, text="Fait à [Fès], le [JJ/MM/AAAA], en deux exemplaires originaux."):
    p = add_p(doc, None, before=5.0, after=2.2, align="left", line=1.22)
    import re
    for part in re.split(r"(\[[^\]]+\])", text):
        if not part:
            continue
        if part.startswith("["):
            add_run(p, part, font=BODY, size=9.0, color=TOKEN)
        else:
            add_run(p, part, font=BODY, size=9.0, color=INK2)


def build_contrat_vente() -> Path:
    doc = new_document("CONTRAT", "Vente de matériaux",
                       "Contrat de vente n° [CV-2026-0001]", "Vente de matériaux")
    title_block(
        doc,
        kicker="Vente de matériaux",
        title="Contrat de vente",
        subtitle="Vente de matériaux publicitaires et de fournitures d'impression, "
                 "conclue entre NOVAPUB et son client.",
        meta=[
            ("N° de contrat", "[CV-2026-0001]"),
            ("Date", "[JJ/MM/AAAA]"),
            ("Lieu", "[Fès]"),
        ],
    )
    spacer(doc, 2.8)
    def vendeur(c):
        party_card(
            c, kicker="LE VENDEUR",
            title_parts=[
                ("NOVA", dict(font=DISPLAY, size=12.6, bold=True, color=INK, letter=-0.3)),
                ("PUB", dict(font=DISPLAY, size=12.6, bold=True, color=AMBER, letter=-0.3)),
            ],
            lines=[
                "Matériaux publicitaires & fournitures d'impression",
                ("Représenté par", "[Nom, qualité du représentant]"),
                "WhatsApp  " + COMPANY["phone"] + "   ·   " + COMPANY["email"],
                "[Adresse de l'entreprise — Fès]",
            ],
            footer_lines=legal_line(),
        )
    def acheteur(c):
        party_card(
            c, kicker="L'ACHETEUR",
            title_parts=[("[Raison sociale du client]",
                          dict(font=DISPLAY, size=10.2, bold=True, color=TOKEN))],
            lines=[
                ("Représenté par", "[Nom, qualité du représentant]"),
                ("Adresse", "[Adresse complète, ville]"),
                ("Téléphone", "[+212 …]"),
                ("E-mail", "[adresse@email]"),
                ("ICE", "[ICE du client]"),
            ],
        )
    two_cards(doc, vendeur, acheteur)
    spacer(doc, 2.0)
    body(doc, "Entre les soussignés, ci-après désignés ensemble « les Parties », il a été convenu "
              "ce qui suit :", after=0, size=9.0)

    article_heading(doc, 1, "Objet de la vente", before=8)
    body(doc, "Le Vendeur s'engage à vendre à l'Acheteur les matériaux et fournitures publicitaires "
              "décrits ci-dessous, conformément aux références, quantités et spécifications convenues :")
    items_table(doc, rows=4, header=["N°", "Désignation", "Réf.", "Qté", "P.U. HT", "Total HT"],
                widths=[8, 78, 22, 14, 28, 32], row_mm=8.8)
    spacer(doc, 2.0)
    sidebar_total(
        doc,
        left_builder=amount_note_builder([]),
        rows=[("Total HT", "[0,00]", "normal"), ("TVA 20 %", "[0,00]", "normal")],
        ttc_label="Total TTC", ttc_value="[0,00] MAD",
    )
    body(doc, "Le devis et le bon de commande acceptés par l'Acheteur font partie intégrante du présent "
              "contrat et précisent, le cas échéant, les caractéristiques techniques des produits.", before=2.4)

    article_heading(doc, 2, "Prix")
    body(doc, "Le prix de vente est celui indiqué à l'article 1. Il est exprimé en dirhams marocains "
              "(MAD) et s'entend toutes taxes comprises. Toute modification du périmètre, des quantités "
              "ou des spécifications fait l'objet d'un accord écrit et, le cas échéant, d'un devis "
              "complémentaire.")

    article_heading(doc, 3, "Modalités de paiement")
    body_regex_muted(doc,
                     "Un acompte de [50] % du prix TTC est versé à la commande. Le solde est payable "
                     "[à la livraison / à 30 jours à compter de la date de facture]. Le règlement "
                     "est effectué par [virement bancaire / chèque / espèces]. Les sommes non réglées "
                     "à l'échéance pourront porter intérêt au taux légal et justifier la suspension "
                     "des livraisons en cours, après mise en demeure écrite restée sans effet.")

    article_heading(doc, 4, "Délais et livraison")
    body_regex_muted(doc,
                     "La livraison est effectuée à [adresse de livraison] dans un délai indicatif de "
                     "[délai] à compter de la réception de l'acompte et de la confirmation de commande. "
                     "Le transfert des risques s'opère à la remise des marchandises entre les mains de "
                     "l'Acheteur ou du transporteur qu'il désigne. Les délais sont suspendus en cas de "
                     "force majeure ou d'attente d'informations ou de validations dues par l'Acheteur.")

    article_heading(doc, 5, "Réception et réserves")
    body_regex_muted(doc,
                     "L'Acheteur vérifie les marchandises à la livraison (quantités, références, état "
                     "apparent) et consigne ses réserves sur le bon de livraison. À défaut de réserve "
                     "écrite dans les [48] heures suivant la réception, la livraison est réputée conforme "
                     "en quantité et en état apparent. Les défauts cachés doivent être signalés par écrit "
                     "dans les [7] jours suivant leur découverte.")

    article_heading(doc, 6, "Garantie")
    body_regex_muted(doc,
                     "Le Vendeur garantit la conformité des marchandises au descriptif convenu. La "
                     "garantie couvre les défauts de fabrication ou de matière pendant [12] mois à "
                     "compter de la livraison. Elle ne couvre pas l'usure normale, les dommages résultant "
                     "d'une mauvaise utilisation, d'un stockage inadapté, d'une modification par "
                     "l'Acheteur ou d'un cas de force majeure. Les caractéristiques techniques des "
                     "produits sont celles communiquées au devis.")

    article_heading(doc, 7, "Annulation de commande")
    body(doc, "Toute annulation de commande après validation doit être notifiée par écrit. Elle peut "
              "donner lieu à la facturation des frais déjà engagés (approvisionnement, découpe, "
              "fabrication, livraison engagée) et, le cas échéant, à une indemnité convenue entre les "
              "Parties.")

    article_heading(doc, 8, "Force majeure")
    body(doc, "Aucune Partie ne peut être tenue responsable d'un manquement résultant d'un événement "
              "de force majeure au sens de la réglementation marocaine. La Partie concernée en informe "
              "l'autre sans délai ; ses obligations sont suspendues pendant la durée de l'événement, "
              "sans que le contrat ne soit résilié de plein droit.")

    article_heading(doc, 9, "Droit applicable et règlement des litiges")
    body_regex_muted(doc,
                     "Le présent contrat est régi par le droit marocain. En cas de difficulté, les Parties "
                     "s'efforcent d'abord de trouver une solution amiable. À défaut d'accord dans un délai "
                     "de [30] jours, le litige sera porté devant les tribunaux compétents de [Fès].")

    article_heading(doc, 10, "Dispositions générales")
    body(doc, "Le présent contrat, ensemble du devis et du bon de commande y annexés, constitue "
              "l'intégralité de l'accord des Parties et prévaut sur tout échange antérieur. Toute "
              "modification n'est valable que par écrit et signée des deux Parties. Si une clause était "
              "déclarée nulle, les autres clauses demeureraient en vigueur.")

    contract_signature_line(doc)
    signature_boxes(
        doc,
        left_title="Le vendeur — Pour NOVAPUB",
        left_hint="Cachet et signature.",
        right_title="L'acheteur",
        right_hint="Lu et approuvé, bon pour accord — nom, date et signature.",
        height=36,
        left_stamp=STAMP,
    )

    path = DOCS / "novapub_contrat_vente_modele.docx"
    doc.save(str(path))
    finalize_docx(path,
                  title="NOVAPUB — Modèle de contrat de vente de matériaux",
                  subject="Contrat de vente — matériaux publicitaires et fournitures d'impression",
                  keywords="NOVAPUB, contrat de vente, modèle, matériaux publicitaires, Maroc")
    return path


# ---------------------------------------------------------------------------
# 6. CONTRAT DE PRESTATION DE SERVICES
# ---------------------------------------------------------------------------
def build_contrat_prestation() -> Path:
    doc = new_document("CONTRAT", "Prestation de services",
                       "Contrat de prestation n° [CP-2026-0001]", "Prestation de services")
    title_block(
        doc,
        kicker="Prestation & signalétique",
        title="Contrat de prestation de services",
        title_size=19.0,
        subtitle="Conception, fabrication et pose de supports de communication : enseigne, "
                 "signalétique et impression grand format.",
        meta=[
            ("N° de contrat", "[CP-2026-0001]"),
            ("Date", "[JJ/MM/AAAA]"),
            ("Lieu", "[Fès]"),
        ],
    )
    spacer(doc, 2.8)
    def prestataire(c):
        party_card(
            c, kicker="LE PRESTATAIRE",
            title_parts=[
                ("NOVA", dict(font=DISPLAY, size=12.6, bold=True, color=INK, letter=-0.3)),
                ("PUB", dict(font=DISPLAY, size=12.6, bold=True, color=AMBER, letter=-0.3)),
            ],
            lines=[
                "Matériaux publicitaires & fournitures d'impression",
                ("Représenté par", "[Nom, qualité du représentant]"),
                "WhatsApp  " + COMPANY["phone"] + "   ·   " + COMPANY["email"],
                "[Adresse de l'entreprise — Fès]",
            ],
            footer_lines=legal_line(),
        )
    def client(c):
        party_card(
            c, kicker="LE CLIENT",
            title_parts=[("[Raison sociale du client]",
                          dict(font=DISPLAY, size=10.2, bold=True, color=TOKEN))],
            lines=[
                ("Représenté par", "[Nom, qualité du représentant]"),
                ("Adresse", "[Adresse complète, ville]"),
                ("Téléphone", "[+212 …]"),
                ("E-mail", "[adresse@email]"),
                ("ICE", "[ICE du client]"),
            ],
        )
    two_cards(doc, prestataire, client)
    spacer(doc, 2.0)
    body(doc, "Entre les soussignés, ci-après désignés ensemble « les Parties », il a été convenu "
              "ce qui suit :", after=0, size=9.0)

    article_heading(doc, 1, "Objet de la prestation", before=8)
    body(doc, "Le Prestataire s'engage à réaliser pour le Client les prestations de conception, de "
              "fabrication, de livraison et, le cas échéant, de pose décrites ci-dessous :")
    items_table(doc, rows=4,
                header=["N°", "Désignation", "Support / lieu", "Qté", "P.U. HT", "Total HT"],
                widths=[8, 70, 34, 12, 28, 30], row_mm=8.8,
                aligns=["center", "left", "left", "center", "right", "right"])
    spacer(doc, 2.0)
    sidebar_total(
        doc,
        left_builder=amount_note_builder(
            ["La prestation comprend la conception graphique, la fabrication, la livraison et la pose, "
             "conformément au descriptif et au bon à tirer validés par le Client."]),
        rows=[("Total HT", "[0,00]", "normal"), ("TVA 20 %", "[0,00]", "normal")],
        ttc_label="Total TTC", ttc_value="[0,00] MAD",
    )

    article_heading(doc, 2, "Prix et modalités de paiement")
    body_regex_muted(doc,
                     "Le prix de la prestation est fixé au montant TTC indiqué ci-dessus, en dirhams "
                     "marocains (MAD). Un acompte de [40] % est versé à la signature du présent contrat ; "
                     "le solde est payable [à la livraison / après la pose]. Tout travail, matériau ou "
                     "modification non prévu au présent contrat fait l'objet d'un devis complémentaire "
                     "validé par écrit par le Client avant exécution.")

    article_heading(doc, 3, "Délais d'exécution")
    body_regex_muted(doc,
                     "La prestation débute à compter de la réception de l'acompte et de l'ensemble des "
                     "éléments nécessaires : fichiers, contenus, choix de finitions, accès au site et, "
                     "le cas échéant, autorisations. Le délai indicatif d'exécution est de [délai] jours "
                     "ouvrés. Ce délai est suspendu en cas d'attente d'une validation, d'un contenu ou "
                     "d'une autorisation du Client, ou en cas de force majeure.")

    article_heading(doc, 4, "Obligations du Prestataire")
    body_regex_muted(doc,
                     "Le Prestataire exécute la prestation selon les règles de l'art et les "
                     "spécifications convenues. Il fournit des matériaux neufs et conformes au descriptif "
                     "et informe le Client de toute difficulté technique. La pose est réalisée par "
                     "[l'équipe du Prestataire / un installateur habilité], dans le respect des règles "
                     "de sécurité applicables.")

    article_heading(doc, 5, "Obligations du Client")
    body(doc, "Le Client fournit dans les délais les fichiers, textes, logos et informations "
              "nécessaires et garantit détenir les droits d'utilisation correspondants. Il assure au "
              "Prestataire un accès sûr au lieu d'intervention et obtient, lorsque la réglementation "
              "l'exige, les autorisations d'affichage ou d'installation. Il valide les maquettes et "
              "bons à tirer dans les délais convenus.")

    article_heading(doc, 6, "Validation des maquettes et bons à tirer")
    body(doc, "La validation écrite d'une maquette, d'un bon à tirer ou d'un plan de pose engage le "
              "Client. Toute modification demandée après validation peut entraîner des coûts et des "
              "délais supplémentaires, qui font l'objet d'un devis complémentaire.")

    article_heading(doc, 7, "Propriété intellectuelle")
    body(doc, "Les créations graphiques, maquettes et fichiers réalisés par le Prestataire restent sa "
              "propriété jusqu'au paiement intégral de la prestation. Après paiement intégral, le Client "
              "bénéficie d'un droit d'utilisation de ces créations pour l'exploitation de la prestation "
              "convenue, à l'exclusion de toute revente ou cession à un tiers sans accord écrit du "
              "Prestataire. Les fichiers sources sont remis au Client sur demande, dans les conditions "
              "convenues au devis.")

    article_heading(doc, 8, "Garantie")
    body_regex_muted(doc,
                     "Le Prestataire garantit la bonne exécution de la prestation et la conformité des "
                     "matériaux pendant [12] mois à compter de la réception. La garantie ne couvre pas "
                     "l'usure normale, le vandalisme, les intempéries exceptionnelles, une modification "
                     "par un tiers ou un usage non conforme. Elle ne couvre pas les supports, fichiers "
                     "ou installations fournis par le Client.")

    article_heading(doc, 9, "Réception")
    body_regex_muted(doc,
                     "La réception a lieu lors de la livraison et, le cas échéant, de la pose. Le Client "
                     "signale par écrit ses éventuelles réserves dans un délai de [7] jours à compter de "
                     "la réception. Passé ce délai, la prestation est réputée conforme en apparence. Les "
                     "défauts cachés sont signalés par écrit dans les [7] jours suivant leur découverte.")

    article_heading(doc, 10, "Force majeure")
    body(doc, "Aucune Partie ne peut être tenue responsable d'un manquement résultant d'un événement "
              "de force majeure au sens de la réglementation marocaine. La Partie concernée en informe "
              "l'autre sans délai ; ses obligations sont suspendues pendant la durée de l'événement, "
              "sans que le contrat ne soit résilié de plein droit.")

    article_heading(doc, 11, "Résiliation")
    body_regex_muted(doc,
                     "En cas de manquement grave d'une Partie à ses obligations, l'autre Partie peut "
                     "résilier le contrat [15] jours après une mise en demeure écrite restée sans effet. "
                     "Les prestations déjà réalisées et les frais engagés sont dus au prorata de leur "
                     "avancement.")

    article_heading(doc, 12, "Droit applicable et règlement des litiges")
    body_regex_muted(doc,
                     "Le présent contrat est régi par le droit marocain. En cas de difficulté, les Parties "
                     "s'efforcent d'abord de trouver une solution amiable. À défaut d'accord dans un délai "
                     "de [30] jours, le litige sera porté devant les tribunaux compétents de [Fès].")

    contract_signature_line(doc)
    signature_boxes(
        doc,
        left_title="Le prestataire — Pour NOVAPUB",
        left_hint="Cachet et signature.",
        right_title="Le client",
        right_hint="Lu et approuvé, bon pour accord — nom, date et signature.",
        height=36,
        left_stamp=STAMP,
    )

    path = DOCS / "novapub_contrat_prestation_modele.docx"
    doc.save(str(path))
    finalize_docx(path,
                  title="NOVAPUB — Modèle de contrat de prestation de services",
                  subject="Contrat de prestation — enseigne, signalétique et impression grand format",
                  keywords="NOVAPUB, contrat, prestation de services, enseigne, signalétique, Maroc")
    return path


# ---------------------------------------------------------------------------
# Rendu des aperçus PNG
# ---------------------------------------------------------------------------
def render_previews(pdf_path: Path, prefix: str, *, zoom: float = 1.55, max_pages: int = 4):
    PREVIEWS.mkdir(parents=True, exist_ok=True)
    d = fitz.open(pdf_path)
    outs = []
    for i, page in enumerate(d):
        if i >= max_pages:
            break
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
        out = PREVIEWS / f"{prefix}_p{i + 1}.png"
        pix.save(out)
        outs.append(out)
    n = len(d)
    d.close()
    return outs, n


def main():
    DOCS.mkdir(parents=True, exist_ok=True)
    PDFS.mkdir(parents=True, exist_ok=True)
    PREVIEWS.mkdir(parents=True, exist_ok=True)

    builders = [
        (build_devis, "devis"),
        (build_facture, "facture"),
        (build_bon_commande, "bon_de_commande"),
        (build_bon_livraison, "bon_de_livraison"),
        (build_contrat_vente, "contrat_vente"),
        (build_contrat_prestation, "contrat_prestation"),
    ]
    for fn, slug in builders:
        docx_path = fn()
        pdf = convert_pdf(docx_path, PDFS)
        outs, n = render_previews(pdf, slug)
        print(f"  ✓ {docx_path.name} + {pdf.name} — {n} page(s) → {len(outs)} aperçu(s)")
    print("Terminé.")


if __name__ == "__main__":
    main()

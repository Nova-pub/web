#!/usr/bin/env python3
"""Finalise les reçus et le journal de caisse : métadonnées propres + aperçus PNG.

Usage (depuis la racine du dépôt) :
    node designs/kit_officiel/build_recu.mjs
    python3 designs/kit_officiel/finalize_recu.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import pymupdf as fitz  # noqa: E402

from docx_kit import ROOT  # noqa: E402

KIT = HERE
BUILD = ROOT / "designs" / ".build" / "kit_officiel"
PDFS = KIT / "documents" / "pdf"
PREV = KIT / "documents" / "previews"
MM = 72 / 25.4

JOBS = [
    {
        "raw": "recu_a4_double_raw.pdf",
        "out": "novapub_recu_de_caisse_a4_double.pdf",
        "title": "NOVAPUB — Reçu de caisse (2 × A5 sur A4, prêt à imprimer)",
        "subject": "Reçu de caisse NOVAPUB — exemplaire client + souche sur une page A4",
        "keywords": "NOVAPUB, reçu de caisse, caisse, A5, A4, impression, Maroc",
        "zoom": 1.6,
        "preview": "recu_a4_double",
        "max_pages": 2,
    },
    {
        "raw": "recu_a5_raw.pdf",
        "out": "novapub_recu_de_caisse_a5.pdf",
        "title": "NOVAPUB — Reçu de caisse A5 (exemplaire client + souche)",
        "subject": "Reçu de caisse NOVAPUB au format A5 paysage",
        "keywords": "NOVAPUB, reçu de caisse, A5, impression, Maroc",
        "zoom": 2.1,
        "preview": "recu_a5",
        "max_pages": 2,
    },
    {
        "raw": "journal_caisse_raw.pdf",
        "out": "novapub_journal_de_caisse_a4.pdf",
        "title": "NOVAPUB — Journal de caisse A4",
        "subject": "Journal de caisse NOVAPUB — suivi des encaissements et décaissements",
        "keywords": "NOVAPUB, journal de caisse, comptabilité, trésorerie, Maroc",
        "zoom": 1.55,
        "preview": "journal_de_caisse",
        "max_pages": 1,
    },
]


def main() -> None:
    PDFS.mkdir(parents=True, exist_ok=True)
    PREV.mkdir(parents=True, exist_ok=True)
    for job in JOBS:
        raw = BUILD / job["raw"]
        if not raw.exists():
            raise SystemExit(f"{raw} introuvable — lancer node designs/kit_officiel/build_recu.mjs")
        doc = fitz.open(raw)
        doc.set_metadata({
            "title": job["title"],
            "author": "NOVAPUB",
            "subject": job["subject"],
            "creator": "NOVAPUB",
            "producer": "NOVAPUB",
            "keywords": job["keywords"],
        })
        out = PDFS / job["out"]
        doc.save(out, garbage=4, deflate=True)
        # vérification des dimensions
        sizes = []
        for i, page in enumerate(doc):
            sizes.append((round(page.rect.width / MM, 1), round(page.rect.height / MM, 1)))
            if i < job["max_pages"]:
                pix = page.get_pixmap(matrix=fitz.Matrix(job["zoom"], job["zoom"]), alpha=False)
                pix.save(PREV / f"{job['preview']}_p{i + 1}.png")
        n = len(doc)
        doc.close()
        print(f"  ✓ {out.name} — {n} page(s), {sizes}")
    print("Terminé.")


if __name__ == "__main__":
    main()

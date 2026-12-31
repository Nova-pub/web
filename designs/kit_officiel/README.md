# Kit officiel NOVAPUB — enseigne, documents & reçu de caisse

Ensemble « prêt à imprimer » construit sur la charte **Ink & Amber**
(`docs/DESIGN.md`) : crème `#f7f4ee`, encre `#12141a`, ambre `#ff9f1c` /
`#ef8c00`, Space Grotesk (titres), Inter (texte), Tajawal (arabe).

Planche de présentation : `previews/kit_officiel_contact_sheet.png`.

## 1. Enseigne de façade — 2000 × 600 mm

| Fichier | Contenu |
| --- | --- |
| `enseigne/enseigne_novapub_2000x600_print.pdf` | PDF 1:1 : MediaBox 2040 × 640 mm, BleedBox 2020 × 620 mm, TrimBox 2000 × 600 mm, fond perdu 10 mm, traits de coupe, polices sous-ensembles intégrées |
| `enseigne/enseigne_novapub_2000x600.svg` | Source vectorielle (texte converti en courbes) |
| `enseigne/enseigne_novapub_2000x600.html` | Source HTML (reconstruction / retouches) |
| `enseigne/previews/enseigne_apercu.png` | Aperçu à plat 2000 × 600 |
| `enseigne/previews/enseigne_mockup.png` | Simulation façade |

Contenu : logo ruban « N », wordmark NOVA / PUB, tagline FR + AR, carte crème
WhatsApp / e-mail / ville, mention « Livraison partout au Maroc ».
Zone de sécurité : aucun élément à moins de 40 mm du bord de coupe.

## 2. Documents officiels A4 (DOCX éditables + PDF)

| Modèle | DOCX | PDF | Pages |
| --- | --- | --- | --- |
| Devis | `documents/novapub_devis_modele.docx` | `documents/pdf/novapub_devis_modele.pdf` | 1 |
| Facture | `documents/novapub_facture_modele.docx` | `documents/pdf/novapub_facture_modele.pdf` | 1 |
| Bon de commande | `documents/novapub_bon_de_commande_modele.docx` | `documents/pdf/novapub_bon_de_commande_modele.pdf` | 1 |
| Bon de livraison | `documents/novapub_bon_de_livraison_modele.docx` | `documents/pdf/novapub_bon_de_livraison_modele.pdf` | 1 |
| Contrat de vente de matériaux | `documents/novapub_contrat_vente_modele.docx` | `documents/pdf/novapub_contrat_vente_modele.pdf` | 2 |
| Contrat de prestation de services | `documents/novapub_contrat_prestation_modele.docx` | `documents/pdf/novapub_contrat_prestation_modele.pdf` | 2 |

- Aperçus PNG de chaque page dans `documents/previews/`.
- En-tête encre / ambre, logo et taglines FR + AR ; pied de page contact
  (WhatsApp, e-mail, Fès, Maroc) + champ Word `PAGE / NUMPAGES` ; en-tête
  compact sur les pages suivantes des contrats.
- Aucun identifiant légal (ICE, RC, IF, Patente), aucune adresse précise et
  aucun lien vers le site n'apparaissent dans les documents remis au client.
- Styles Word réels (`Title`, `Heading 1`, `Heading 2`, `Normal`), tableaux
  natifs, cellules et blocs signatures.
- Métadonnées propres : auteur / titre / sujet `NOVAPUB`, aucun nom de
  bibliothèque dans les fichiers.

## 3. Reçu de caisse & journal de caisse (à imprimer)

| Fichier | Contenu |
| --- | --- |
| `documents/pdf/novapub_recu_de_caisse_a4_double.pdf` | 1 page A4 portrait : **2 reçus A5 paysage** (Exemplaire client en haut, Souche en bas), ligne de découpe pointillée au milieu |
| `documents/pdf/novapub_recu_de_caisse_a5.pdf` | 2 pages A5 paysage (client + souche), pour carnet ou demi-feuille |
| `documents/novapub_recu_de_caisse_a5_editable.docx` | Reçu A5 paysage **éditable dans Word** (1 page) |
| `documents/pdf/novapub_recu_de_caisse_a5_editable.pdf` | Conversion PDF du DOCX |
| `documents/pdf/novapub_journal_de_caisse_a4.pdf` | Journal de caisse A4 portrait, 20 lignes + report + totaux, signatures |
| `documents/previews/recu_*.png`, `journal_de_caisse_p1.png` | Aperçus |

Chaque reçu comporte : n° de reçu, date, lieu, bénéficiaire, montant en
chiffres (MAD) et en lettres, mode de paiement (espèces, chèque, virement,
carte), objet / référence, signatures client et NOVAPUB, pied de page contact
(WhatsApp, e-mail, Fès, Maroc).

## 4. Cachet officiel NOVAPUB (tampon)

| Fichier | Contenu |
| --- | --- |
| `cachet/cachet_novapub_50mm.svg` / `.pdf` / `.png` | Cachet rond Ø 50 mm, **encre & ambre** — logo ruban N officiel, NOVAPUB en arc, FÈS · MAROC en arc inférieur, tagline au centre. PDF 1:1, PNG 600 dpi transparent |
| `cachet/cachet_novapub_50mm_encre.svg` / `.pdf` / `.png` | Même cachet en **1 encre** (`#12141a`) : version à fournir au fabricant de tampon encreur |
| `cachet/cachet_novapub_50mm_stamp.png` | Cachet couleur avec rendu d'encre tamponnée (grain, densité, fond transparent) — utilisé dans les documents |
| `cachet/cachet_novapub_rect_70x30.svg` / `.pdf` / `.png` | Cachet rectangulaire 70 × 30 mm, encre & ambre : logo, NOVAPUB, tagline, WhatsApp / e-mail, FÈS · MAROC |
| `cachet/cachet_novapub_rect_70x30_encre.svg` / `.pdf` / `.png` | Version rectangulaire 1 encre (tampon) |
| `cachet/cachet_novapub_rect_70x30_stamp.png` | Rendu tamponné du rectangulaire |
| `cachet/previews/cachet_apercu.png` | Planche de présentation (rond et rectangulaire, couleur et 1 encre) |

Le cachet rond porte : **NOVAPUB** en arc supérieur (NOVA encre, PUB ambre),
le logo ruban N officiel (tuile encre, N crème, pli ambre, repère de coupe),
la tagline « Matériaux publicitaires & fournitures d'impression » sur deux
lignes, et **FÈS · MAROC** en arc inférieur.

- **Apposé dans les documents** : le cachet tamponné (`_stamp.png`, 29 mm)
  remplace le texte « Cachet et signature » dans le bloc **Pour NOVAPUB** des
  six modèles A4 (devis, facture, bon de commande, bon de livraison, contrats).
- **Reçu de caisse** : le reçu est un formulaire vierge à remplir et signer à
  la main ; le cachet physique (PDF 1:1) s'appose au moment de la remise.
- **Fabrication** : commander un tampon automatique rond Ø 50 mm (ou
  rectangulaire 70 × 30 mm) à partir du PDF 1:1 correspondant — la version
  « encre » (1 couleur) est celle à transmettre au fabricant.
- **Contenu** : aucun identifiant légal (ICE, RC, IF, Patente) ni lien web.
  Le cachet porte uniquement la marque, la tagline, la ville et les
  coordonnées de contact (WhatsApp / e-mail sur le rectangulaire).

## 5. Données centrales & champs à compléter

- `company.json` : marque, taglines FR / AR, ville (`Fès, Maroc`), téléphone /
  WhatsApp, e-mail, horaires de réponse. Aucun identifiant légal ni lien web
  n'y figure.
- Les documents remis au client ne portent **ni ICE, ni RC, ni IF, ni
  Patente, ni adresse précise, ni lien vers le site** : uniquement NOVAPUB,
  la ville, le WhatsApp et l'e-mail. Ne pas rajouter ces mentions.
- Les champs entre crochets des modèles (`[Raison sociale du client]`,
  `[DEV-2026-0001]`, `[JJ/MM/AAAA]`, `[0,00]`, `[montant en lettres]`,
  `[RIB bancaire]`…) se remplissent à l'usage dans le DOCX ; ils sont en
  couleur brune `#8A6A3B` pour les repérer.

## 6. Hypothèses & limites

- **TVA 20 %** retenue dans les modèles (taux normal au Maroc) ; à confirmer
  avec la comptabilité avant usage.
- Montants en dirhams marocains (MAD).
- Les contrats sont des **modèles types** : ils ne remplacent pas une relecture
  juridique avant signature (droit applicable, clauses de résiliation, litiges).
- Aucune mention légale (ICE, RC, IF, Patente) n'est imprimée : ces numéros
  ne sont pas utilisés sur les documents, le cachet et les reçus.
- Le cachet est un **cachet d'entreprise** (tampon) : il ne remplace pas la
  signature manuscrite du gérant, à apposer au-dessus ou à côté selon l'usage.
- NOVAPUB est un intermédiaire : aucun nom, contact ou lien d'un fournisseur
  amont n'apparaît dans les fichiers ; seul le numéro WhatsApp
  `+212 768 533 129` est utilisé. Ce positionnement n'apparaît jamais dans
  les documents clients (pas de mention de vente en ligne, de site web ou
  d'intermédiation).

## 7. Reconstruire les fichiers

Prérequis : Node (puppeteer-core via `tools/e2e/node_modules`), Chrome,
LibreOffice (`libreoffice --headless`), `pdftocairo`, Inkscape, Python 3 avec
`python-docx`, `pymupdf`, `Pillow`.

```bash
# Enseigne (Chrome → PDF → retouches PDF/métadonnées → SVG + aperçus)
node designs/kit_officiel/build_enseigne.mjs
python3 designs/kit_officiel/finalize_enseigne.py

# Cachet officiel (SVG → PDF/PNG Inkscape → encre tamponnée)
python3 designs/kit_officiel/build_cachet.py

# 6 modèles A4 (DOCX → PDF LibreOffice → aperçus PNG)
python3 designs/kit_officiel/build_documents.py

# Reçu (A4 double, A5) + journal de caisse (HTML → PDF Chrome → métadonnées + aperçus)
node designs/kit_officiel/build_recu.mjs
python3 designs/kit_officiel/finalize_recu.py

# Reçu A5 éditable (DOCX → PDF → aperçu)
python3 designs/kit_officiel/build_recu_docx.py

# Planche contact
python3 designs/kit_officiel/make_contact_sheet.py
```

## 8. Arborescence

```
designs/kit_officiel/
├── company.json                 données marque & contact
├── assets/                      logo (crème sur encre, couleur, marque)
├── cachet/                      cachet rond Ø 50 mm + rect. 70 × 30 mm (couleur, 1 encre, tampon)
│   └── previews/                planche de présentation du cachet
├── enseigne/                    PDF print + SVG + HTML + aperçus
├── documents/                   DOCX sources (dont reçu éditable)
│   ├── pdf/                     PDF prêts à imprimer / partager
│   └── previews/                aperçus PNG page par page
├── recu/                        sources HTML des reçus et du journal
├── previews/                    planche contact du kit
├── build_enseigne.mjs, finalize_enseigne.py
├── build_cachet.py, build_documents.py, docx_kit.py
├── build_recu.mjs, finalize_recu.py, build_recu_docx.py
└── make_contact_sheet.py
```

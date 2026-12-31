# NOVAPUB — Print designs

Built from the NOVAPUB "Ink & Amber" system (`docs/DESIGN.md`,
`assets/js/config.js`): cream `#f7f4ee`, ink `#12141a`, amber `#ff9f1c` /
`#ef8c00`, Space Grotesk (display), Inter (body), Tajawal (Arabic accents).

## Current deliverables

### 1. Brochure 2 volets A5 — A4 plié en deux (recto-verso)

One A4 landscape sheet (297 × 210 mm) folded once at 148.5 mm → A5 portrait
closed (148.5 × 210 mm). Printed double-sided, it gives 4 pages with a real
beginning (front cover) and end (back cover). Only the background crosses the
fold; content keeps a 12 mm gutter on both sides of the fold and from the trim.

| File | What it is |
| --- | --- |
| `novapub_brochure_2volets_A5.pptx` | Editable brochure, 2 slides at trim size (297 × 210 mm): Extérieur / Intérieur |
| `novapub_brochure_2volets_A5_print.pdf` | Print-ready PDF, 2 pages, 303 × 216 mm (trim + 3 mm bleed), crop marks, dashed fold marks, TrimBox/BleedBox set |
| `previews/brochure_exterieur.png` | Outside spread: page 4 (dos) + page 1 (couverture) |
| `previews/brochure_interieur.png` | Inside spread: page 2 + page 3 |
| `previews/brochure_apercu_4pages.png` | 4-page board with page labels |
| `previews/brochure_guide_pliage.png` | Fold guide: fold line + 12 mm safe zones |

**Imposition**

| Face | Left panel | Right panel |
| --- | --- | --- |
| Extérieur (slide 1) | Page 4 — dos / fin de lecture | Page 1 — couverture / début |
| Intérieur (slide 2) | Page 2 — catalogue | Page 3 — produit à la une |

**Page content**

1. **Page 1 — couverture (encre)** : logo + NOVAPUB, pastille "DEVIS SOUS 48 H",
   sur-titre "POUR LES PROS DE LA COMMUNICATION VISUELLE", titre "FAITES BRILLER /
   VOTRE MARQUE.", arabe `شريكك في المواد الإشهارية` +
   `مواد إشهارية ومستلزمات الطباعة في المغرب`, photo Alucobond avec pastilles
   "À LA UNE" / "ALUCOBOND PLIABLE · 4 MM", chiffres clés 252 / 8 / 48 H, pied
   de page avec icônes WhatsApp, e-mail et site.
2. **Page 2 — catalogue (crème)** : "8 FAMILLES. / 252 RÉFÉRENCES.", les 8
   familles (numéro, nom, description, séparateurs), ligne arabe
   `تشكيلة كاملة لمحترفي الإشهار والطباعة`, folio 02.
3. **Page 3 — produit à la une (crème)** : **Alucobond pliable** (réf. NP-26-0019,
   famille Supports rigides) — titre, catégorie "PANNEAUX COMPOSITES ALUMINIUM –
   ACP", arabe `ألواح الألمنيوم المركبة للافتات والواجهات`, photo, description,
   grille 2 × 2 (épaisseur 4 mm / structure / finitions / formats), bouton
   "DEMANDER UN DEVIS", arabe `ألواح متينة، خفيفة وسهلة التشكيل`, folio 03.
4. **Page 4 — dos (encre)** : "ENVOYEZ VOTRE LISTE. / ON S'OCCUPE DU RESTE.",
   arabe `أرسل قائمتك، ونحن نتكفل بالباقي`, QR WhatsApp 42 mm, lignes de contact
   avec pastilles icônes (WhatsApp, e-mail, site), bloc ambre "48 H" + "Livraison
   partout au Maroc" + `توصيل في جميع أنحاء المغرب`, parcours "COMMENT ÇA MARCHE"
   en 3 étapes, folio 04.

**Fold specification**

- **Format** : A4 horizontal 297 × 210 mm (trim), 1 pli central à 148,5 mm →
  A5 portrait fermé (148,5 × 210 mm), 2 volets de 148,5 mm.
- **Fond perdu** : 3 mm sur les 4 côtés → page PDF 303 × 216 mm.
- **Zone de sécurité** : aucun texte, photo ni bord de carte à moins de 12 mm
  d'un pli. Le contenu de chaque panneau tient dans x = 12 … 136,5 mm
  (124,5 mm de large) ; les fonds seuls traversent le pli.
- **Marques** : traits de coupe dans le fond perdu + traits de pli pointillés
  (haut et bas) à 148,5 mm du bord de coupe, soit 151,5 mm dans la page PDF.
- **Pliage** : un rainage/score avant pliage est recommandé pour un pli net.
- **Impression** : recto-verso, retournement sur le bord long (les deux faces
  sont imposées dans le même sens de lecture : extérieur = pages 4 + 1,
  intérieur = pages 2 + 3).

### 2. Carte de visite 85 × 55 mm — version « pro » (bilingue, recto-verso)

Redesign complet : l'espace est occupé sur les deux faces par des slogans et
des phrases en français et en arabe, et chaque coordonnée est accompagnée de
son icône (WhatsApp, e-mail, globe) — sur le recto comme sur le verso.

| File | What it is |
| --- | --- |
| `novapub_carte_visite_85x55_pro.pptx` | Editable card, 2 slides at trim size (85 × 55 mm): Recto / Verso |
| `novapub_carte_visite_85x55_pro_print.pdf` | Print-ready PDF, 2 pages, 91 × 61 mm (trim + 3 mm bleed), crop marks, TrimBox/BleedBox set |
| `previews/carte_pro_recto.png` | Recto preview |
| `previews/carte_pro_verso.png` | Verso preview |
| `previews/carte_pro_apercu.png` | Recto + verso board |

**Recto (encre + bande ambre pleine hauteur à droite)**

- Bande ambre : slogan arabe sur 3 lignes `شريكك` / `في المواد` / `الإشهارية`,
  filet, chiffres clés 48 H / 252 / 8, filet, "NOVAPUB".
- Zone encre : logo + NOVAPUB, sur-titre "POUR LES PROS DE LA COMMUNICATION
  VISUELLE", titre "FAITES BRILLER / VOTRE MARQUE.", "Matériaux publicitaires &
  fournitures d'impression", ligne arabe `مواد إشهارية ومستلزمات الطباعة في المغرب`,
  filet ambre, "DEVIS GRATUIT · CONSEIL DÉDIÉ · LIVRAISON PARTOUT AU MAROC",
  pastille icône WhatsApp + numéro, icônes e-mail et site avec leurs libellés.

**Verso (crème + bandeau ambre pleine largeur en bas)**

- En-tête logo + NOVAPUB + pastille "DEVIS GRATUIT".
- Trois lignes de contact avec pastilles icônes : WhatsApp, e-mail, site ;
  note "Réponse en moins d'une heure · du samedi au vendredi".
- QR catalogue (site) 21 mm + légende FR "SCANNEZ POUR OUVRIR / LE CATALOGUE EN
  LIGNE" + légende arabe `امسح لفتح الكتالوج`.
- Bandeau ambre : "FAITES BRILLER VOTRE MARQUE." + slogan arabe
  `شريكك في المواد الإشهارية`.

**Card specification** : 85 × 55 mm, 3 mm de fond perdu → page PDF 91 × 61 mm ;
aucun texte à moins de 3,7 mm du bord de coupe (marge de sécurité 3 mm
respectée) ;
icônes : WhatsApp (Simple Icons, CC0), e-mail et globe (Material Design icons,
Apache 2.0), rendues en PNG transparent 512 px (`designs/.build/icons/`).

### QR codes

| Placement | Target | Taille |
| --- | --- | --- |
| Brochure page 4 (dos) | `https://wa.me/212768533129?text=Bonjour%20NOVAPUB%2C%20je%20souhaite%20un%20devis.` | 42 mm |
| Carte verso | `https://nova-pub.github.io/web/` | 21 mm |

Error correction level H, 4-module quiet zone, rounded data modules and square
finder patterns. Both codes were decoded with OpenCV from the rendered print
PDFs (brochure page 1 at 300 dpi, card page 2 at 400 dpi).

## Earlier posters (not stored here)

The A2 accordion poster (3 volets) and the first two-sided poster + card v1 were
superseded by the brochure and the card v2; their files are not kept in the
repo. Both can be regenerated on demand from the same assets and fonts:

```bash
python3 designs/build_accordion.py   # Affiche accordéon A2, 3 volets
python3 designs/build_designs.py     # Affiche 2 faces A2 + carte v1
```

## Facts used (no invented claims)

- `252 références` = 252 products in `assets/data/catalog.json`; `8 familles` =
  8 root categories.
- Alucobond pliable = product `NP-26-0019`, catégorie "Panneaux composites
  aluminium - ACP" (Supports rigides) ; épaisseur 4 mm, structure aluminium /
  noyau composite / aluminium, finitions mat, brillant, brossé, métallique, faux
  bois, marbre, formats 1,50 × 2 m et 1,50 × 4 m — données du catalogue.
- `Devis sous 48 h`, `Livraison partout au Maroc`, `Un conseiller dédié`,
  `Réponse en moins d'une heure, du samedi au vendredi`, `Devis gratuit` — as
  stated on the site.
- WhatsApp: `+212 768 533 129` (`CONFIG.WHATSAPP = 212768533129`) — the only
  number used. E-mail: `novapub.ma@gmail.com`. Site:
  `https://nova-pub.github.io/web/`.
- Product photos are the site's own mirrored catalogue images; no upstream
  supplier name, logo, URL or contact appears anywhere.

## Print notes

- **Couleurs** : PDFs are RGB (LibreOffice export). For offset print, have the
  printer convert to CMYK with their house profile; the amber is `#ff9f1c`
  (Pantone 137 C is a close visual match, to be validated by the printer).
- **Papier (suggestions)** : brochure 150–170 g/m² couché mat ou satiné (pli
  net, éventuellement rainage) ; carte 350–400 g/m² couché mat avec pelliculage
  mat ou soft-touch.
- **Polices** : Space Grotesk 700, Inter 400/700, Tajawal 400/700 sont intégrées
  dans les PDF. Pour éditer les PPTX sur une autre machine, installer d'abord
  les TTFs de `designs/fonts/` (polices Google Fonts, licence SIL Open Font
  License 1.1 : Space Grotesk, Inter, Tajawal).
- **Icônes** : WhatsApp (Simple Icons, CC0), e-mail et globe (Material Design
  icons, Apache 2.0) — générées en PNG transparents par le script.
- **Images** : fonds brochure 200 dpi, photos 220 dpi, fonds carte 300 dpi,
  QR 600 dpi, logo 300 dpi.

## Rebuild

From the repo root:

```bash
python3 -m pip install -r designs/requirements.txt
python3 designs/build_brochure_card.py   # current brochure + card v2
```

`build_brochure_card.py` regenerates everything from scratch: backgrounds,
product tiles, QR codes, the contact icons and logo (via Inkscape), the editable
PPTX files, the print PDFs (LibreOffice export + PyMuPDF crop/fold marks) and
all brochure/card previews. `designs/.build/` is a throwaway working folder
(gitignored) and is recreated on every run.

Tools needed beyond the Python packages: LibreOffice, poppler (`pdftoppm`),
Inkscape. The earlier posters can be rebuilt with `build_accordion.py` /
`build_designs.py` on the same assets.

## Verification

- **Brochure PPTX** : 2 slides, 297 × 210 mm, metadata set (`title`, `subject`,
  `author` NOVAPUB, empty `comments`), no library strings, no supplier leaks.
- **Brochure print PDF** : 2 pages, 303 × 216 mm ; TrimBox 297 × 210 mm (3 mm
  bleed), BleedBox = page ; crop marks + dashed fold marks at 151.5 mm ; fonts
  embedded ; text layer within x = 11.4 … 285.0 mm of the trim (≥ 11.4 mm from
  trim edges, ≥ 11.3 mm from the fold for display glyph boxes — ink starts at
  12 mm).
- **Card PPTX** : 2 slides, 85 × 55 mm, metadata clean.
- **Card print PDF** : 2 pages, 91 × 61 mm ; TrimBox 85 × 55 mm ; crop marks ;
  fonts embedded ; all text ≥ 3.7 mm from the trim edges (3 mm safe margin).
- **QR** : WhatsApp QR decoded from the brochure print PDF page 1 (300 dpi) ;
  site QR decoded from the card print PDF page 2 (400 dpi).
- **Icons** : WhatsApp, e-mail and globe glyphs present on every contact block
  (brochure cover footer, brochure back cover, card recto, card verso).
- **Site gates pass** : `python3 tools/check_site.py` PASS,
  `node tools/check_i18n.mjs` PASS.

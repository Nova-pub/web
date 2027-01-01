# PLAN.md — work log (NOVAPUB)

Format: `[ ]` open · `[x]` done & verified · `[~]` partial.
Every task has an acceptance criterion. Tick only after verification.
Gates to run before commit: `AGENTS.md §6`.

---

## Round 16 — WhatsApp Business (profil + 64 fiches) & contacts e-mail / Instagram (2027-01-01)

### R16.1 Photo de profil et catalogue WhatsApp Business
- [x] Photo de profil 640 × 640 px rendue depuis `whatsapp.svg` (fond encre,
      ruban N crème/ambre, marge circulaire) → `assets/img/wa/whatsapp-profile.png`.
- [x] 64 photos produit 800 × 800 px (8 par catégorie racine), recadrées sur
      fond blanc depuis nos images catalogue → `assets/img/wa/<catégorie>-01…08.jpg`
      + `tools/.build/wa/manifest.json` (correspondance fichier → fiche produit).
- [x] `tools/build_wa_catalogue.py` génère `prospection/whatsapp_catalogue.csv`
      (UTF-8 BOM, séparateur `;`) et `docs/whatsapp-catalog.md` : nom, descriptions
      FR + AR (≤ 256 caractères, « Prix sur devis. » / « السعر حسب الطلب. »),
      photo locale + URL, 2 images alternatives `_md.webp`, lien fiche produit
      et lien catégorie. Aucun prix inventé, aucune donnée fournisseur.
- **Accept** : 64 fiches, 8 par catégorie, toutes les images et URL valides,
  descriptions FR/AR ≤ 256 caractères.

### R16.2 E-mail et Instagram sur le site et les supports de prospection
- [x] `assets/js/config.js` : `EMAIL`, `INSTAGRAM`, `INSTAGRAM_DISPLAY`
      (`novapub.ma@gmail.com`, `https://www.instagram.com/nova_pub.ma/`,
      `@nova_pub.ma`).
- [x] Pied de page (`ui.js`) : lien e-mail + Instagram avec icônes SVG ; carte
      dédiée sur `contact.html` (FR/AR via `i18n.js`) ; JSON-LD Organization
      (`email`, `sameAs`, `telephone`) ; meta contact mise à jour (`seo_head.py`).
- [x] `tools/check_site.py` + `tools/make_catalogue.mjs` : allowlist de notre
      propre e-mail et de notre propre Instagram (même principe que `MY_OWN_WA`),
      le scan des fuites fournisseur reste bloquant.
- [x] Catalogue PDF : e-mail + Instagram ajoutés au dos de couverture.
- [x] Prospection : bloc « Contact NOVAPUB » dans l'onglet `Synthèse` du classeur
      (liens cliquables), `prospection/README.md` mis à jour (contact + catalogue
      WhatsApp), `prospection/novapub_prospection_fes.xlsx` régénéré.
- [x] Print : carte de visite et brochure 2 volets A5 avec Instagram (recto,
      dos, couverture) ; `designs/kit_officiel/company.json` complété ;
      PDF/PPTX/aperçus régénérés.
- **Accept** : `check_site.py` PASS, `check_i18n.mjs` PASS, e2e 103/103,
  shots 20 + pied de page FR/AR/mobile contrôlés, catalogue PDF probe OK.

### R16.3 Bannière (photo de couverture) WhatsApp Business
- [x] `tools/build_wa_cover.mjs` rend la bannière 1211 × 681 px (16:9,
      format conseillé WhatsApp Business) en 2× puis la réduit en 1211 × 681 →
      `assets/img/wa/whatsapp-cover.png` (467 Ko, PNG).
- [x] Contenu : logo + nom NOVAPUB, slogans FR/AR, 8 tuiles produit (une par
      famille), chiffres clés (8 familles · 252 références · devis 48 h),
      WhatsApp, e-mail, Instagram, site, QR code catalogue et accroche
      « Envoyez votre liste. On s'occupe du reste. ».
- [x] Zone centrale inférieure laissée libre pour la photo de profil ronde
      superposée par WhatsApp (contacts à gauche, QR + CTA à droite).
- [x] `docs/whatsapp-catalog.md` et `prospection/README.md` documentent la
      bannière et la commande de régénération.
- **Accept** : PNG 1211 × 681 lisible, logo/contacts/8 produits présents,
  aucune donnée fournisseur, `check_site.py` PASS.

- **Verified 2027-01-01** : 64 JPG 800 × 800 + profil 640 × 640 (12,7 Ko) ;
  CSV 64 lignes / 12 colonnes, 0 image ou URL manquante, descriptions max
  164 car. FR / 150 car. AR ; `check_site.py` PASS (12 pages + 42 assets +
  catalogue.pdf), `check_i18n.mjs` PASS (226 clés), e2e 103/103,
  `tools/shots.mjs` 20 captures + footer FR/AR/mobile, `make_catalogue.mjs`
  → 62 pages / 11,1 Mo, probe OK + leak scan clean ; `build_print_pro` +
  `finalize_print` → carte 85 Ko, brochure 8,2 Mo, QR décodés, leak scan clean ;
  xlsx 4 onglets, bloc contact + liens, métadonnées propres ; AI detect sur
  la copie FR modifiée : **human / 0.054 / human_rate 0.907 / Turnitin 4,9 %** ;
  bannière `whatsapp-cover.png` 1211 × 681 (467 Ko), 8 familles + 4 contacts +
  QR catalogue, zone basse centrale libre pour l'avatar.

---

## Round 15 — Correctifs CLS / accessibilité des pages secondaires + Google Tag Manager (2027-01-01)

### R15.1 CLS & accessibilité (pages auditées après R14)
- [x] `html { scrollbar-gutter: stable }` (plus de décalage de 7 px à l'apparition
      de la barre de défilement) et `.filters-body` masqué jusqu'à `is-ready`
      → cartes produits desktop : CLS 0.2552 → 0.
- [x] `.content-pending` sur les blocs remplis depuis `content.json` (FAQ, À
      propos, Tendances) : visibles seulement après le premier rendu → CLS 0
      (0.19 / 0.61 / 0.34 auparavant). `content.json` (6 Ko gz) récupéré
      immédiatement au lieu d'attendre la porte LCP.
- [x] Hiérarchie des titres : colonnes de pied de page `h3` → `h2` (heading-order
      FAQ/404) ; contrastes `.prose a.btn`, `404` en `--amber-600` ; hauteur
      réservée pour `#pdfMeta` (catalogues : CLS 0.0119 → 0).
- **Accept** : CLS 0 sur home, product, products, category, about, faq,
  tendances, catalogues ; accessibilité 100 sur les 12 pages ; 404 SEO 66
  attendu (`noindex, follow`).

### R15.2 Google Tag Manager `GTM-NLGVSWS2`
- [x] `tools/seo_head.py` injecte de façon idempotente le bloc GTM dans le
      `<head>` + le `<noscript>` après `<body>` sur les 12 pages HTML (hors
      fichiers de vérification `google*.html`).
- [x] Bootstrap `dataLayer` / `gtag` inline ; `gtm.js` chargé après l'événement
      `load` (+ 3 s) ou au premier `pointerdown` / `keydown` / `touchstart`
      pour ne pas concurrencer le LCP mobile ; push `gtm.start` + `event:
      'gtm.js'` avant insertion du script. Le conteneur contient le tag Google
      `G-V02H0Q3LVD`.
- [x] Workflow : staging `_site` ne publie que le site client (`*.html` +
      `*.txt` — clé IndexNow et vérifications Google incluses —, favicon,
      sitemap, catalogue.pdf, og-cover, `.nojekyll`, `assets/`) ; installation
      de Pillow pour les variantes `_sm.webp`.
- **Accept** : `gtm.js?id=GTM-NLGVSWS2` demandé une fois (test navigateur),
  `dataLayer` initialisé, aucune requête GTM dans la fenêtre Lighthouse,
  `check_site.py` PASS, `check_i18n.mjs` PASS, e2e 103/103.

- **Verified 2027-01-01** : Lighthouse mobile r19/r20/r22 (serveur gzip local) —
  home 95–97, product 97, products 92–93, category 96, about 99, faq 99,
  tendances 98, 404 100 (SEO 66 attendu), contact 99, catalogues 97–99, quote 99,
  finder 100 ; accessibilité / bonnes pratiques 100 partout, CLS 0 (0.002 sur
  404). Les runs r19–r22 ont été faits sur une machine ~2,4× plus lente que
  r15 (`benchmarkIndex` 910 vs 2195) ; r15 mobile : home 100, product 97,
  products 96, category 96 ; desktop : home/product/products/category/contact
  100. Crawl réel : 428 pages (12 statiques + 165 catégories + 252 produits),
  0 erreur, 0 requête en échec, 165/165 produits à options rendus ; bundles
  252/252 identiques à `catalog.json`, 0 image manquante ; `node tools/shots.mjs`
  20 captures ; `catalogue.pdf` 62 pages, probe OK.

---

## Round 14 — Performance PSI mobile/desktop, catalogue allégé & bundles produit (2027-01-01)

### R14.1 Chemin critique, polices et en-tête/pied de page
- [x] Polices Inter + Space Grotesk auto-hébergées (`assets/fonts/*.woff2`,
      preload, `font-display: swap`), suppression du CSS Google Fonts et des
      preconnect externes.
- [x] `app.js` importé après le premier rendu (`requestAnimationFrame`),
      header/footer montés de façon différée ; `afterFirstLcp()` retarde les
      JSON de données ; images `srcset` `_sm` / `_md`, `fetchpriority="high"`
      sur la photo produit ; préremplissage FR statique (`tools/prefill_i18n.mjs`) ;
      contrastes, ordre des titres, tailles ≥ 12 px, hauteur réservée du header
      (96 px / 91 px) ; page contact statique.
- **Accept** : LCP < 2,5 s mobile, TBT ~0, CLS 0, scores ≥ 95.

### R14.2 Catalogue lite + bundles produit (252)
- [x] `tools/sync_catalog.py` émet `assets/data/catalog.lite.json` (sans
      `description`, `specs`, `attributes`, `url`, avec `related`, `rank`,
      `path`, `pathSlugs`, `variants`) et `assets/data/p/<slug>.json`
      (`{ product, related: [≤ 8 lite] }`) ; purge des bundles obsolètes,
      mise à jour dans tous les modes de sync.
- [x] `api.js` : `getCatalog()` charge le lite sur products/category/product/
      about/catalogues/quote/finder ; `getFullCatalog()` pour l'index de
      recherche ; `getProductBundle(slug)` pour la fiche produit.
- [x] `products.js` construit l'index complet à la demande ; `product.js`
      lit le bundle au lieu de `catalog.json` ; `ui.js` (getIndex) utilise le
      catalogue complet.
- [x] `tools/check_site.py` vérifie aussi `catalog.lite.json` et les 252
      bundles (mêmes slugs, nombre de produits).
- **Accept** : 252 bundles valides, aucun écart avec `catalog.json`, tous les
  choix produit toujours rendus, gates PASS.

- **Verified 2027-01-01** : `catalog.lite.json` 226 Ko (37 Ko gz) ; 252 bundles
  (615 o–2,6 Ko gz, médiane 1,35 Ko gz) identiques à `catalog.json` ;
  165 produits avec options, 236 groupes, 918 valeurs ; 252 × 4 images
  (`_original`, `_md`, `_sm`, `_thumb`) présentes ; e2e 103/103 ; Lighthouse
  mobile r15 : home 100, product 97, products 96, category 96, contact 100,
  catalogues 100, quote 100, finder 100 ; desktop : 100 partout ; `check_site.py`
  PASS ; `check_i18n.mjs` PASS.

---

## Round 13 — Catalogue : toutes les déclinaisons produit (couleurs, dimensions, …) (2026-12-31)

### R13.1 Parseur des variantes Forbest (défaut signalé par l'utilisateur)
- [x] `parse_variants()` lit le payload `variantGroups` embarqué dans chaque page
      produit (groupes `dropdown`, `pill`, `color`, `button`) au lieu des seuls
      `<select aria-label=…>` ; fallback `<select>` conservé. Les produits en
      pastilles (ex. « Badge inox » : 4 couleurs) et les groupes multiples
      (ex. « Plexiglass transparent PMMA » : Couleur 2 + Marque 3 + Épaisseur 9)
      n'étaient pas captés.
- [x] `sync_catalog.py --specs-only` régénère `assets/data/catalog.json` :
      79 → 165 produits avec options, 99 → 236 groupes, 550 → 918 valeurs.
- [x] `swatches.js` : libellés fournisseurs normalisés (Longeur / Longuer →
      Longueur, Dimenstion → Dimension, Langeur / Lareur → Largeur ou Longueur
      selon les valeurs, numbre aiments → Nombre d'aimants, etc.).
- **Accept** : comparaison des 252 pages produits Forbest avec `catalog.json` =
  identique (groupes + valeurs, 0 écart) ; configurateur rendu sur les 165
  produits concernés (tous groupes + toutes valeurs), 0 erreur console ;
  `specs` inchangées ; catalogue régénéré (probe OK).

- **Verified 2026-12-31** : 252/252 produits identiques à la source ; 165 produits
  avec options, 236 groupes, 918 valeurs ; audit DOM 165/165 (groupes + nombres
  d'options conformes, 0 erreur) ; `catalogue.pdf` 62 pages, probe OK ;
  e2e 103/103 ; `check_site.py` PASS ; `check_i18n.mjs` PASS (219 clés).

## Round 12 — Cachet professionnel (logo officiel) & documents sans mentions légales (2026-12-31)

### R12.1 Refonte du cachet NOVAPUB
- [x] Logo officiel ruban N (tuile encre, N crème, pli ambre, repère de coupe)
      à la place du tracé monochrome déformé ; composition rond Ø 50 mm
      (NOVAPUB en arc, tagline au centre, FÈS · MAROC en arc inférieur).
- [x] Déclinaisons couleur encre & ambre + 1 encre (tampon) pour le rond et
      le rectangulaire 70 × 30 mm ; suppression de la variante ambre seule et
      des mentions légales (ICE, RC, IF, Patente) et du lien web.
- **Accept** : aperçu inspecté, logo reconnaissable, aucun texte coupé,
  PDF 50 × 50 mm et 70 × 30 mm, 1 encre = N évidé dans la tuile.

### R12.2 Documents, reçus et enseigne sans mentions légales ni lien web
- [x] Suppression d'ICE / RC / IF / Patente (émetteur, client, pied de page,
      cachet, reçus, journal), de l'adresse placeholder et du lien
      `nova-pub.github.io/web` (documents, reçus, enseigne).
- [x] `company.json` réduit aux données de marque & contact ; pied de page
      « NOVAPUB · WhatsApp · e-mail · Fès, Maroc » + PAGE / NUMPAGES.
- [x] Cachet couleur tamponné (29 mm) dans les 6 modèles A4 ; 4 × 1 page,
      2 contrats × 2 pages ; reçus / journal / enseigne régénérés.
- **Accept** : aucun placeholder légal ni URL dans les PDF/DOCX clients ;
  conversion LibreOffice conforme ; métadonnées propres ; aperçus inspectés ;
  `check_site.py` PASS, `check_i18n.mjs` PASS.

- **Verified 2026-12-31**: 15 fichiers cachet (rond + rect., couleur, 1 encre,
  tampon) ; 7 DOCX + PDF sans mentions légales ni site ; reçus A4/A5/journal
  et enseigne régénérés ; `check_site.py` PASS, `check_i18n.mjs` PASS.

## Round 11 — Cachet officiel NOVAPUB & apposition sur les documents (2026-12-31)

### R11.1 Cachet (tampon) NOVAPUB
- [x] Cachet rond Ø 50 mm « Ink & Amber » : logo ruban N, NOVAPUB en arc,
      tagline en arc, FÈS · MAROC, mentions légales ICE/RC/IF/Patente depuis
      `company.json` (placeholders entre crochets tant que vides).
- [x] Déclinaisons : encre `#12141a` et ambre `#ef8c00` ; rectangulaire
      70 × 30 mm ; SVG vectoriel (texte en courbes), PDF 1:1, PNG 600 dpi
      transparent, PNG encre tamponnée.
- **Accept** : PDF ronds 50 × 50 mm et rect. 70 × 30 mm, rendu contrôlé
  (aucun texte coupé), placeholder lisible, planche `cachet/previews/cachet_apercu.png`.

### R11.2 Apposition sur les documents
- [x] Cachet tamponné (29 mm) dans le bloc « Pour NOVAPUB » des 6 modèles A4
      (facture, devis, bon de commande, bon de livraison, contrats).
- [x] Mise en page recalibrée pour tenir sur 1 page (facture, devis, bons) et
      2 pages (contrats) sans débordement après ajout du cachet.
- **Accept** : conversion LibreOffice 1 page / 2 pages conforme, aperçus
  inspectés, pied de page et mentions légales intacts, métadonnées propres.

- **Verified 2026-12-31**: cachet `designs/kit_officiel/cachet/` (11 fichiers +
  aperçu) ; PDF 50 × 50 mm et 70 × 30 mm ; 6 DOCX/PDF régénérés avec cachet
  (4 × 1 page, 2 contrats × 2 pages) ; `check_site.py` PASS, `check_i18n.mjs` PASS.

## Round 10 — Enseigne NOVAPUB + kit documents officiels & reçu de caisse (2026-12-31)

### R10.1 Enseigne de façade NOVAPUB (2000 × 600 mm)
- [x] Design « Ink & Amber » : logo ruban N, wordmark NOVA/PUB, tagline FR + AR,
      coordonnées WhatsApp / site, carte crème, fond perdu 10 mm, zone de sécurité.
- [x] Livrables : SVG vectoriel, PDF 1:1 avec TrimBox/BleedBox + traits de coupe,
      aperçu PNG, mockup façade.
- **Accept** : aucun texte coupé (contrôle visuel), police embedded, PDF 1 page
  aux bonnes dimensions (2040 × 640 mm MediaBox / 2000 × 600 mm TrimBox),
  fichier téléchargeable et SVG valide.

### R10.2 Kit documents officiels (DOCX éditables + PDF)
- [x] Modèles A4 : Devis, Bon de commande, Facture, Bon de livraison,
      Contrat de vente, Contrat de prestation de services.
- [x] Fichier `company.json` central (coordonnées réelles du site ; mentions
      légales ICE/RC/IF/Patente en champs à compléter, aucune invention).
- [x] En-tête/pied de page charte NOVAPUB (logo, Space Grotesk/Inter/Tajawal,
      encre #12141a, ambre #ff9f1c, crème #f7f4ee), tableaux de lignes, totaux,
      blocs signatures, pagination.
- **Accept** : chaque DOCX s'ouvre et se convertit en PDF (LibreOffice), aperçus
  inspectés (aucun débordement, arabe correct), PDF joints.

### R10.3 Reçu de caisse à imprimer
- [x] Design A5 paysage en double sur A4 portrait (Exemplaire client + Souche),
      ligne de découpe, champs montant en chiffres / lettres, mode de paiement,
      signatures ; version DOCX éditable A5.
- [x] PDF prêt à imprimer + aperçu PNG.
- **Accept** : 2 reçus complets sur 1 page A4, aucun chevauchement, texte lisible
  à l'impression, pied de page contact/mentions légales.

- **Verified 2026-12-31**: kit `designs/kit_officiel/` — enseigne PDF 1 page
  2040 × 640 mm (TrimBox 2000 × 600) + SVG 727 Ko + aperçus ; 6 DOCX A4
  convertis en PDF (4 × 1 page, 2 contrats × 2 pages), aperçus inspectés,
  métadonnées `NOVAPUB` sans signature de bibliothèque, `PAGE/NUMPAGES` dans
  les pieds de page ; reçu A4 double 1 page (2 × A5 + ligne de découpe), A5
  2 pages, reçu A5 éditable DOCX 1 page + PDF, journal de caisse A4 1 page ;
  planche contact `previews/kit_officiel_contact_sheet.png` ; `check_site.py`
  PASS et `check_i18n.mjs` PASS.

---

## Round 9 — exact product gallery images, stock accuracy, SKU scrubbing (2026-12-29)

### R9.1 Fix cross-product image contamination in `tools/sync_catalog.py`
- [x] **Cause**: `media_images(page)` regex-scraped every `media.forbest.ma` URL
      from the entire product HTML document — including the *Produits similaires*
      section! **153/252 products** (61%) carried leaked images from other
      products (e.g. `cable-electrique-rouge-noir-50-cuivre` showed 8 images
      instead of its real 3; `soudal-mastics-colles` showed 6+ instead of 1).
- [x] Fix:
      - Rewrite `media_images(page)` to parse **only** the main product's RSC
        `\"images\":[...]` array (items with `"id"` and `"url"`), falling back
        to JSON-LD `Product.image` → `og:image`, never global HTML scraping.
      - Parse exact `stock` from the main product's RSC `stockStatus`
        (`IN_STOCK` vs other), avoiding false positives from related products.
      - Add `--clean-media` mode (using fast `curl -4` fallback) to re-fetch all
        252 product pages and replace contaminated `images`, `stock`, raw
        `FB26-` / `-COPY` SKUs, and broken `related` slugs.
- **Accept**: `cable-electrique-rouge-noir-50-cuivre` has exactly 3 authentic
  images (`01-primary`, `02-detail`, `03-application`); `soudal-mastics-colles`
  has 1; `oracal-651-vinyle-de-decoupe` has 7; cross-product image leaks drop
  from 153 to genuine upstream-only overlaps; 0 missing files on disk.

### R9.2 Scrub raw supplier SKUs from `catalog.json` + enforce in `check_site.py`
- [x] **Cause**: `catalog.json` still contained **242** `FB26-` SKUs and **67**
      `-COPY` suffixes because `check_site.py` didn't scan `catalog.json` for
      leaks (only JS masked them with `cleanSku()`).
- [x] Fix: include `assets/data/catalog.json` in `check_site.py` leak scan and
      verify 0 `FB26-` / `-COPY` / supplier leaks remain in the JSON itself.
- **Accept**: `check_site.py` fails if `catalog.json` ever contains `FB26-` or
  `-COPY`, and passes cleanly after scrubbing.

### R9.3 Rebuild & deeply audit `catalogue.pdf`
- [x] Clear stale `tools/.build/pdfimg/` cache so every card renders the
      cleaned primary image; run `node tools/make_catalogue.mjs`; verify page
      count, probe, `qpdf` internal Sommaire links + external URIs, and render
      spot-check pages.
- **Accept**: PDF builds ≤12 MB, passes probe + `check_site.py`, internal
  Sommaire links intact, zero leaked/wrong images on audited pages.

- **Verified 2026-12-29**: `sync_catalog.py --clean-media` fetched 252/252 (0
  missed), mirrored 840/840 images locally (36 new), updated **176** galleries,
  fixed 1 stock (`vinyle-decoupe-holographique` → `Sur devis`), scrubbed **247**
  SKUs (**0** remaining `FB26-`/`-COPY`), pruned **13** broken `related` slugs;
  shared images dropped **149 → 17** (all 17 genuine sibling overlaps), **0**
  shared first images; `catalogue.pdf` rebuilt **11.0 Mo / 62 pp** (probe OK,
  `qpdf`: **186** internal `/Dest` → **55/55** targets, **252** site + **260**
  own `wa.me`, **0** third-party); `check_site.py` **PASS** (now scans
  `catalog.json`) · `check_i18n.mjs` **PASS** (217 keys) · `e2e.js` **80/80, 0
  console errors** (updated §14d to 7-image `oracal-651`). Visually inspected
  `cable50-desktop.png`, `soudal-desktop.png`, `pdf_p1-01.png`, `pdf_p7-07.png`.

---

## Round 8 — full product option configurator before command buttons (2026-12-29)

### R8.1 Unified interactive configurator for ALL product variant groups
- [x] **Cause**: 79/252 products carry real variant groups (Couleur, Largeur,
      Longueur, Diamètre, Dimensions, Épaisseur, Finition, Dos, Puissance,
      Tension, Modèle, Section, Taille, Marque, Circuit de contrôle…), including
      16 products with multiple groups (`ORACAL 651`, `ORAJET`, `Alucobond`,
      `Plexiglas PMMA`, `Cache-vis`, `Adaptateur 12V`, `Plaque ABS`…). Only
      `Couleur` was interactive, and it sat **after** `.pd-ctas`. Command
      buttons stayed clickable even with missing options.
- [x] Fix:
      - `swatches.js`: add `normalizeVariantLabel`, `getVariantGroups`,
        `getRequiredGroups`, `hasRequiredOptions` (logical group ordering,
        Color first, deduplication, auto-selected `fixed` single-value groups).
      - `cart.js`: store `{ slug, qty, color, colorBg, options }` keyed by
        `slug + color + sorted options` (migrates legacy & Round-6 entries).
      - `product.js`: place **`#pdConfig` BEFORE `.pd-ctas`**; render Color
        swatch picker first + pill selectors for every other option group +
        fixed badges for single-value groups + quantity stepper + live progress
        & missing-options indicator. **Disable** `#pdOrderWa`, `#pdQuoteLink`,
        and `#pdAddDevis` until ALL required option groups are selected.
        Remove duplicated variant rows from `.pd-specs`. Wrap `~RAL` swatch
        hints in `<bdi dir="ltr">` for Arabic RTL order.
      - `ui.js`: cards for any product with `hasRequiredOptions(p)` display
        « Choisir la couleur » / « Choisir les options » and redirect to
        `#pdConfig`; add subtle option summary on non-color configurable cards;
        render color + option chips in cart drawer.
      - `whatsapp.js` + `quote.js`: include every selected option and quantity
        in WhatsApp messages and quote form prefill/display.
      - `main.css`: fix `.footer-col` links to stack vertically.
      - `e2e.js`: spy on `wa.me` anchor in §6 (eliminates external redirect
        flakiness); full §15 tests for ORACAL, ORAJET, adaptateur-12v, VECTOR.
- **Accept**: `#pdConfig` sits visually and in DOM order before `.pd-ctas`;
  command buttons are truly disabled until every required option group is
  picked (including partial selection like ORACAL color-only without Largeur);
  single-value groups auto-select and travel with orders; all options persist
  into cart drawer, WhatsApp message, and `quote.html`; `check_site`,
  `check_i18n`, `e2e`, and visual QA at 1440px, 390px, and Arabic RTL pass.

- **Verified 2026-12-29**: `check_site.py` **PASS** (12 pages + 39 assets +
  `catalogue.pdf`) · `check_i18n.mjs` **PASS** (217 keys FR + AR) ·
  `tools/e2e/e2e.js` **80/80 passed, 0 failed, 0 console/page errors** ·
  screenshots inspected at 1440px FR (`ORACAL` locked/ready/cart, `ORAJET`,
  `Adaptateur 12v`, cards), 390px mobile, and Arabic RTL (`ORACAL`, `ORAJET`).

---

## Round 7 — PDF Sommaire links + always-visible desktop filters (2026-12-29)

### R7.1 Clickable internal links from Sommaire (and divider mini-TOCs) in PDF
- [x] Give every sheet in `tools/make_catalogue.mjs` an anchor `id="pg-${n}"`.
- [x] Turn every Sommaire colored section bar (`.tbar`), group row (`.trow`),
      nuancier row (`.trow.nu`), and divider mini-TOC row into `<a href="#pg-…">`
      so clicking any entry jumps directly to that section/group/nuancier page
      in the PDF viewer.
- **Accept**: rebuilt `catalogue.pdf` passes probe + `check_site.py`; `qpdf`
  audit confirms internal `/Dest` / `/GoTo` link annotations for every Sommaire
  bar and sub-entry (count matches expected links).

### R7.2 Products page: keep Catégories and Marque visible together on desktop
- [x] **Cause**: `#catFilters` had `max-height: 14.5rem; overflow-y: auto` only
      inside `@media (max-width: 720px)`. On desktop, all 43+ categories stacked
      to full height, pushing the **Marque** and **En stock** cards off-screen.
- [x] Fix: apply `max-height: 13.5rem; overflow-y: auto` to `#catFilters` (and
      `max-height: 12.5rem; overflow-y: auto` to `#brandFilters`) at all
      viewports so Catégories scrolls internally and Marque + En stock remain
      immediately visible underneath.
- **Accept**: at 1440×950 (and 1360×900), `#catFilters` scrolls internally and
  the Marque card sits directly beneath it (`br.top - f.top < 420px`); e2e
  passes; FR + AR screenshots inspected.

- **Verified 2026-12-29**: `catalogue.pdf` 11.2 Mo / 62 pages · probe OK
  (markers, 252 product names, leak scan clean) · `qpdf` audit: **186**
  internal `/Dest` links resolving cleanly to **55/55** named destinations (0
  missing), **252** site URIs, **260** `wa.me` URIs · `check_site.py` **PASS** ·
  `check_i18n.mjs` **PASS** (212 keys) · `e2e.js` **77/77, 0 console errors** ·
  `sommaire_p3-03.png`, `products-desktop.png`, `products-ar.png` inspected.

---

## Round 6 — mandatory color selection + product-page quantity (2026-12-29)

Also verifies and finishes the uncommitted nuancier / curated mosaic / SKU-hygiene batch.

### R6.1 Require color selection across all brands/products with color variants
- [x] **Cause**: `data-add-devis` on product cards and on `product.js` added
      multi-color products (including ORACAL 651 and VECTOR Tape-651 cutting
      vinyls, plus Alucobond, Plexiglas, Lexan, Flex, LED, etc.) straight to
      the devis cart with no color recorded.
- [x] Fix:
      - `cart.js`: store line items as `{ slug, qty, color, colorBg }` keyed by
        `slug::color` (backwards-compatible migration for legacy `{ slug: qty }`),
        allowing the same product in multiple colors.
      - `ui.js`: cards for products with `getColorSwatches(p)` render the devis
        action as « Choisir la couleur » and redirect to
        `product.html?slug=…&pickColor=1#pdSwatches` instead of adding without
        a color. Cart drawer displays each line's color swatch + label. Fixed
        malformed `palette` SVG path (`c.5.8 0 2-2 2z`).
      - `product.js`: when a product has color variants, **Ajouter au devis**,
        **Commander sur WhatsApp**, and **Demander un devis** all require a
        selected color — otherwise highlight `#pdSwatches` (`.is-required`),
        scroll to it, and toast `p.colorRequired`. Coming with `?pickColor=1`
        auto-scrolls and highlights the swatch picker. Toast wraps color+qty in
        Unicode LTR isolates (`\u2066…\u2069`) for Arabic RTL order.
      - `whatsapp.js`: `msgProduct` and `msgCart` include the selected color.
- **Accept**: clicking devis on ORACAL/VECTOR/other multi-color cards redirects
  to `#pdSwatches` with cart unchanged; on the product page, devis/WA/quote are
  blocked until a color is chosen; two different colors of the same vinyl become
  two distinct lines in cart, WhatsApp message, and `quote.html`.

### R6.2 Quantity selector on the product page
- [x] **Cause**: the product page had no quantity input; adding to devis always
      added qty 1 and WhatsApp/quote links carried no quantity.
- [x] Fix: add `.pd-qty-row` (`−` / numeric input `1–999` / `+`) in
      `product.js` inside `.pd-ctas`, wired to:
      - **Ajouter au devis** (`addToCart(slug, qty, { color, colorBg })`)
      - **Commander sur WhatsApp** (`msgProduct` prints `Quantité : N` / `الكمية: N`)
      - **Demander un devis** (`quote.html?product=…&color=…&qty=…` prefill).
- **Accept**: setting qty 3 on a product page adds qty 3 to cart, prints `× 3`
  in drawer/quote/`msgCart`, includes `Quantité : 3` in `msgProduct`, and
  prefills `#f_qty` on `quote.html`.

### R6.3 Verify uncommitted nuancier / SKU-hygiene / hero-mosaic work + gates
- [x] Run all mandatory gates (`check_site.py`, `check_i18n.mjs`, `e2e.js` incl.
      new §15 tests, `shots.mjs` inspected at 1440px, 390px, and Arabic RTL).
- [x] Update `docs/DESIGN.md` with mandatory-color and quantity patterns.
- [x] Visual QA extra fixes in `assets/css/main.css`:
      - Raised specificity on `.form-card.pdf-card` and `.form-card.wa-card`
        so `.form-card` no longer overrides dark ink cards to white; styled
        `.pdf-card .btn-primary` in amber and `.wa-card .btn-ghost` in white.
      - Added global `[hidden] { display: none !important; }` so `#prevBtn` and
        `#sendBtn` stay hidden on step 1 of `quote.html`.

- **Verified 2026-12-29**: `check_site.py` **PASS** (12 pages + 39 assets +
  `catalogue.pdf`) · `check_i18n.mjs` **PASS** (212 keys FR + AR) ·
  `tools/e2e/e2e.js` **76/76 passed, 0 failed, 0 console/page errors** ·
  `tools/shots.mjs` 20/20 + Round-6 state captures visually inspected at
  1440px, 390px, and Arabic RTL.

---

## Round 5 — user review batch (2026-12-29)

### R5.1 Product page: two share buttons for one action
- [x] **Cause**: the product share row renders `shareChip` (« Partager », whose
      popover already lists « Partager sur WhatsApp » as its **first** option,
      then Facebook / copy / native) **and** a separate standalone
      « Partager sur WhatsApp » anchor built by `waShare()` — two visible
      controls, one action.
- [x] Fix: remove the standalone anchor (line 128) and the now-unused
      `waShare()` helper from `assets/js/pages/product.js`. Keep the single
      `shareChip`; WhatsApp remains the first entry of its menu. The `share.wa`
      i18n key stays (still used by `ui.js` menu). The order CTA
      « Commander sur WhatsApp » (`data-wa='product'`, locked selector) is a
      different action and stays.
- **Accept**: the product page shows exactly one share control (« Partager »)
  and no visible « Partager sur WhatsApp » button; opening its menu still
  offers WhatsApp first; grid-card share overlays unchanged;
  `check_site` + `check_i18n` + e2e green; no orphaned i18n keys or dead code.

- **Verified 2026-12-29**: DOM probe — `.pd-share-row` holds exactly
  « Ajouter au devis » + « Partager » (`share-chip` ×1), 0 standalone
  « Partager sur WhatsApp » elements; menu opens with WhatsApp **first**
  (`wa.me/212768533129`, then Facebook, copy); order CTA
  « Commander sur WhatsApp » intact; 24 grid-card share overlays unchanged;
  `waShare()` gone, `share.wa` still used by the menu (no orphan key);
  OCR of the rendered `.pd-ctas` shows the four expected controls and no
  duplicate; `check_site` PASS · `check_i18n` 194 keys · e2e **62/62**,
  0 console errors · shots 20/20.

---

## Round 4 — user review batch (2026-12-28, 7 defects reported)

Investigation first (read-only probes), then code. Root cause recorded per item.

### R4.1 Menu drawer: scrim must never cover the panel
- [x] **Cause**: `.drawer-scrim` is a positioned sibling placed *after* `.drawer-panel`
      with `z-index:auto`, so it paints above the panel — hit-test at the panel centre
      returns `drawerScrim` and every `.drawer-nav .nav-link` click fails
      (`Node is covered by <div#drawerScrim>`).
- [x] Fix: `.drawer-panel { position: relative; z-index: 1 }`,
      `.drawer-scrim { z-index: 0 }` (scrim still receives clicks *outside* the panel).
- **Accept**: `document.elementFromPoint` at panel centre → a panel descendant, never
  `drawerScrim`; clicking a drawer nav link navigates; clicking the scrim outside the
  panel still closes the drawer; e2e §8 passes.

- **Verified 2026-12-29**: probe — panel centre resolves `nav-link` with the scrim
      beneath it, a drawer nav link navigates, outside scrim click still closes; e2e §14a
      green; mutation (scrim `z-index: 2`) → the assertion FAILs.

### R4.2 Devis cart drawer: same defect
- [x] **Cause**: identical pattern — `#cartScrim` covers `.cart-panel`
      (`#cartWa`, `.cart-line`, qty buttons all report "covered by `#cartScrim`").
- [x] Fix: `.cart-panel { position: relative; z-index: 1 }`, `.cart-scrim { z-index: 0 }`.
- **Accept**: `elementFromPoint` on `#cartWa`, `.cart-line` and a qty button returns those
  elements; e2e §11 (add 2 → badge → drawer → WhatsApp href) passes; scrim click closes.

- **Verified 2026-12-29**: hit stack at `#cartWa` = `cartWa → cartFoot → cart-panel →
      cartScrim`; qty buttons and lines reachable; e2e §11 + §14b green; mutation (scrim
      `z-index: 2`) → the assertion FAILs.

### R4.3 PC mega menu closes while the cursor travels to an item
- [x] **Cause**: `mouseleave` is bound to `.nav-bar`, but `.mega` is positioned at
      `top: calc(100% + 10px)` inside `.site-header` → a 6–19 px strip of bare header
      between the nav bar and the panel; crossing it fires `mouseleave` → menu hides
      mid-travel.
- [x] Fix: bind the close to `.site-header` (button + gap + panel are all inside it);
      keep Esc and outside-click closing.
- **Accept**: scripted pointer walk `#catBtn` → +2/6/12/20/34/50/80 px keeps the mega
  open at every step; leaving below the panel closes it; Esc closes; 0 console errors.

- **Verified 2026-12-29**: pointer walk `#catBtn` → +120 px keeps the mega open at
      every 6 px step (bridge `.mega-open` on), leaving below closes, Esc closes, 0 console
      errors; e2e §14c green; mutation (bridge removed) → travel assertion FAILs.

### R4.4 Product page: « Caractéristiques techniques »
- [x] **Cause**: the source renders a `CARACTÉRISTIQUE / VALEUR` table per product in its
      payload; `tools/sync_catalog.py` only captured the `attributes` chips (58/252), so
      the site shows the description alone.
- [x] Data: `parse_specs()` in `sync_catalog.py` + `--specs-only` merge mode →
      `specs: [[label, value], …]` (validated against Chrome's render on 3 products:
      7/7, 4/4, 8/8 rows). The same pass also captures the source's variant option
      lists (`parse_variants()` → `variants: {group: [value, …]}` — Couleur, Largeur,
      …), found while auditing the reference nuancier content: the colour data exists
      as text options on the source, so it is published as text too (79/252 products).
- [x] UI: `#pdSpecs` block right after the description — heading `p.specs`
      (FR « Caractéristiques techniques » / AR « الخصائص التقنية ») + label/value table;
      variant groups append as extra rows of the same table (first 8 values, then a
      neutral `… (+N)` — no new i18n keys, group names are catalog data like brands);
      block hidden when the product has neither specs nor variants; new i18n key
      `p.specs`.
- **Accept**: `--specs-only` adds `specs`/`variants` and changes no other catalog
  field (key diff); product page shows the table for a product that has one, hides it
  for a product that has neither, and shows variant rows for a product with only
  variants; `check_i18n` + e2e pass.

- **Verified 2026-12-29**: two `--specs-only` passes — key diff clean (252/252 products
      changed only by `specs`/`variants`; 237 with characteristics, 79 with variant options,
      15 with neither — re-fetching those 15 source pages confirms no table exists, not a
      parser miss); UI soudal 7 rows / adaptateur 2 variant rows / oracal 8 rows + `… (+49)` /
      gaine-thermoretractable none; AR RTL renders `الخصائص التقنية` with the table right-aligned
      — OCR of the AR capture caught bidi scrambling the values (`-40 °C…` → `C à +90 °C° 40-`),
      fixed with `<bdi>` isolation (char-x positions monotonic + OCR re-read clean);
      `check_i18n` 194 keys; e2e §14f green.

### R4.5 Zoom lens must stop over the ‹ › buttons
- [x] **Cause**: `pdMain` `pointermove` shows the loupe for any target, including
      `.pd-nav` — the lens covers the prev/next arrows and blocks image movement.
- [x] Fix: when `e.target.closest(".pd-nav")` → hide lens, drop `is-zooming`, return;
      lens returns when the pointer is back over the image.
- **Accept**: scripted pointer over `#pdPrev`/`#pdNext` → `#pdLens` hidden and
  `.pd-main` without `is-zooming`; clicking an arrow still changes the image; lens still
  works over the image.

- **Verified 2026-12-29**: fine-pointer probe — lens on over the image, off over
      `#pdPrev`/`#pdNext`, arrow click still switches the image, lens returns over the image;
      e2e §14d green; mutation (guard removed) → the assertion FAILs.

### R4.6 PDF: parity with the reference catalogue + real links
- [x] (a) **Technical content**: card meta line prints the product's characteristics
      (`SKU · label: value · …`, from `specs`, falling back to `attributes`).
- [x] (b) **Links**: every product card keeps its link to the website product page and
      gains a direct WhatsApp link (`wa.me/212768533129`, prefilled name + reference).
- [x] (c) **Reference audit**: diff the reference sommaire (44 pp, 48 families) against
      what we print; record the result below. Reference-only content that can be
      reproduced **without supplier identity or invented products** is added; supplier
      artwork (nuancier swatch pages) is deliberately excluded — broker rule
      (`AGENTS.md §1`), no supplier material published, no product we do not sell.
- **Accept**: `pdftotext` probe green (markers ordered, 252/252 names on their page,
  sommaire bars, leak scan, 0 emoji); link annotations verified on the built PDF
  (≥252 site links + 252 `wa.me` links); `check_site.py` PASS; ≤12 MB.

- **Verified 2026-12-29**: build 54 pages / 10.2 MB; probe green (markers ordered,
      252/252 names on their page, sommaire bars, leak scan, 0 emoji); `qpdf --qdf` audit:
      exactly 252 site + 252 `wa.me/212768533129` URI annotations, 0 others; `pdftotext`
      shows the new `SKU · label: value` meta lines; `tools/ref_audit.py` **PASS** — all 50
      sommaire families + 8 sections map to what we publish, each match tiered
      (exact/tokens/keyword/description); nuancier swatch artwork excluded (broker rule);
      `check_site` PDF scan PASS; mutation (wa link dropped) → annotation count 0,
      restored build back to 252/252.

### R4.7 Filters sidebar: categories and brands in separate cards
- [x] **Cause**: `#filters` is one card holding `#catFilters`, `#brandFilters` and the
      stock checkbox with identical `.filter-list` styling — brands read as one more
      row of the category list.
- [x] Fix: `.filters` becomes a sticky stack without chrome; each group gets its own
      `.filter-card` (surface + border + radius) with a `.filter-title` — categories
      card, **brands always in its own card**, stock card. Mobile accordion keeps
      `#filtersToggle`, `#filtersBody`, `#catFilters` ids and the 14.5 rem scroll cap.
- **Accept**: at 1440 px the sidebar shows distinct cards; `#brandFilters` and
  `#catFilters` never share a `.filter-card`; e2e §7 + §13 pass; RTL screenshot checked.

- **Verified 2026-12-29**: at 1440 px three distinct `.filter-card`s (Catégories 43,
      Marque 9, En stock), sidebar itself chromeless; brand facet filters (`?brand=3m` →
      1 produit) and category facet still work; e2e §7 + §13 + §14e green; mutation
      (brands card removed) → the assertion FAILs; RTL screenshot checked.

### R4.8 Documentation
- [x] `docs/DESIGN.md`: filters card pattern, product specs block, PDF card links —
      updated in the same commit as the code.

- **Verified 2026-12-29**: `docs/DESIGN.md` §6 (specs block + `<bdi>`), §7 (filter
      cards), §9 (card meta line, dual links, annotation audit, reference parity) updated —
      same commit as the code.

### R4.9 Regression tests for the seven reported defects
- [x] **Cause**: all seven defects shipped while `tools/e2e/e2e.js` was green — the
      suite never exercised scrim hit-testing, the cursor's travel path across the
      mega-menu gap, the lens over `.pd-nav`, or the filters card structure.
- [x] New e2e section 14 (locked selectors untouched, new ones only added):
      (a) open drawer → hit-test at panel centre resolves inside `#drawer`, a nav
      link inside the panel navigates; (b) open cart → hit-test at `#cartWa` resolves
      the button itself; (c) hover Catégories → walk the pointer down in steps to a
      mega item → `.mega` stays open at every step, closes on leave; (d) fine-pointer
      emulation → lens on over the image, off over `#pdPrev`/`#pdNext`, arrow click
      still switches the image; (e) `#catFilters` and `#brandFilters` in different
      `.filter-card`; (f) product with specs shows `.pd-specs` rows, product with
      neither specs nor variants shows none.
- **Accept**: `node tools/e2e/e2e.js` passes with the new section (all assertions,
  0 console errors); a deliberate revert of any Round-4 fix fails the corresponding
  assertion.

- **Verified 2026-12-29**: e2e §14 adds 15 assertions — suite now **62 passed,
      0 failed**, 0 console errors; `tools/.build/mutation_test.sh` reverted each of the
      seven fixes one at a time: **7/7 corresponding assertions FAIL under mutation, 0
      missed** (PDF wa.me 252 → 0 under mutation, restored build 252/252), and every file
      restored byte-for-byte before the final green run.

**Gates (all run before commit, 2026-12-29)**: `check_site` **PASS** (12 pages +
38 assets + catalogue.pdf) → `check_i18n` **PASS** (194 keys) → `e2e` **62/62**,
0 console errors → `shots` 20/20 regenerated and inspected → catalogue build +
probe **green** (54 pp, 10.2 MB, 252 site + 252 `wa.me` annotations) →
AI detect on assembled prose (32.7 k chars, 11 pages): **human**, ai_confidence
**0.045**, human_rate **0.814**.

---

## Round 3 — review batch (2026-12-28, user review)

### R3.1 Header & menu responsiveness
- [x] `nav-bar` background solid `--surface`, no `backdrop-filter` (remove line 220).
- [x] Drawer scrim flat color, no blur (line 341).
- [x] ≤980px: burger + drawer (already), but verify pill doesn't overflow: logo text
      truncates, search collapses to icon, WA button icon-only ≤720px.
- [x] ≥1200px: mega menu on category hover/focus (exists — verify visible & closes).
- **Accept**: screenshots at 1440 / 980 / 768 / 390 px all show a complete, non-clipped
  header; drawer opens/closes; 0 console errors; e2e selectors `#burger`, `#drawer`,
  `#drawerClose` untouched.

### R3.2 Emoji purge (client-visible)
- [x] Replace `💬 📁 🏷 ⚡ 🚚 🕐 ✅ 📦 🔗 📲 📱 📣 📐 📄 💡 💎 🎯 🎨 ⬇ ❓ ♻ 🧾 🧪 🧱 🧴 🧩 🛠 🖼`
      with inline SVG icons or typographic glyphs (→ ✕ − ● ✓ kept only if not emoji-painted;
      prefer SVG check).
- [x] Files: `assets/js/*.js`, `assets/js/pages/*.js`, `*.html`, `tools/make_catalogue.mjs`,
      OG/PDF outputs.
- **Accept**: emoji-range grep over `*.html` + `assets/js/**` returns 0 pictographs;
  screenshots visually clean; e2e + i18n gates pass.

### R3.3 Soldes (promotions) surfaced on site
- [x] `content.json home.sales` already holds 7 products with `off` % — render a dedicated
      **"Soldes / Promotions"** section on the homepage (grid of sale cards with `−X%`
      badges) and keep the existing offers rail.
- [x] Add sale badge on product detail page when slug ∈ sales.
- [x] i18n keys for FR/AR headings.
- **Accept**: homepage shows soldes section with % badges; badges appear on cards in rails;
  `check_i18n` passes; visual QA screenshot checked.

### R3.4 Wrong images on cards (data fix)
- [x] In `tools/sync_catalog.py` post-process: for each product whose 1st image is shared
      with another product, promote a **unique** image to position 0 (100 products fixable);
      drop the 78 `-copie` clone duplicates (dedupe by normalized name+images, keep one);
      for the 27 products with no unique image, keep as-is but the clone-dedupe removes
      most offenders.
- [x] Re-run sync, confirm mismatch count → ~0 with `tools/.build/audit_cards.mjs`.
- **Accept**: `node tools/.build/audit_cards.mjs` reports 0 MISMATCH; catalog counts
  consistent; site still passes gates.

### R3.5 Card layout: share button + stock status
- [x] Share chip: render as icon button in the actions row (no absolute overlay that can
      clip), menu opens upward with sufficient inset — never half-hidden.
- [x] Stock pill **always visible** on every card: `En stock` (green) / `Sur devis` (grey).
- [x] Brand + name as distinct sub-blocks inside the card body (brand pill, hairline,
      name) — "separate mark and product in sub-cards".
- **Accept**: at 1440px no card clips any control (screenshot); stock pill on all cards;
  selectors `p-card`, `p-card-name` unchanged.
- **Verified 2026-12-28**: header measured FR+AR at 1600/1440/1366/1280/1200 —
  nav 652/645 px, no overlap, nothing clipped, WA button always inside the
  viewport (the 10-link nav overflowed 1200 px by ~200 px; desktop nav is now
  the 7 primary destinations, secondary pages moved to the footer sitemap and
  the drawer). Mega menu opens/closes (Esc + outside click, 55 links, 0 errors).
  Emoji grep over `*.html` + `assets/js/**` → 0 pictographs (only →✕−● ✓…).
  Soldes: `#offers` + 12 `−X%` badges on home, 5 on products.html.
  `audit_cards` → 100 cards, **0 MISMATCH** (ownership = the image a card
  actually displays; all 252 first images are distinct).
  Cards: 34/34 stock pills + `＋ Devis` on home, share on every card.
  e2e **47/47**, i18n 194 keys, check_site PASS (incl. PDF scan), shots QA,
  AI detect **human / 0.051 / human 0.768 / Turnitin 4.6 %**.

### R3.6 Product gallery: prev/next + zoom lens
- [x] Prev/next arrow buttons overlay `.pd-main` (both edges), wrap-around, keyboard ←/→.
- [x] Zoom lens: circular loupe follows cursor over main image at 2.4× (desktop pointer
      only, disabled on touch).
- **Accept**: manual screenshot check + e2e `.pd-thumb`/`.pd-main` still pass.

### R3.7 Category filter UX on mobile
- [x] ≤720px: `#filters` collapses behind a toggle button; category list becomes an
      accordion per root; open list capped at ~4 visible rows with internal scroll.
- **Accept**: mobile screenshot shows collapsed bar; expanding shows scrollable list;
  `#catFilters .filter-item` clicks still filter (e2e passes).

### R3.8 Add-to-devis from cards (multi-product quote)
- [x] `cart.js` (new): `localStorage["np_cart"] = {slug: qty}`, header cart badge,
      toast on add.
- [x] Card button `＋ Devis` on every `p-card` + product detail page.
- [x] Cart drawer: line items (thumb/name/qty stepper/remove), empty state,
      "Envoyer la sélection par WhatsApp" (structured multi-product message) and
      "Continuer vers le formulaire" → `quote.html` preloaded.
- [x] `quote.html`: show selected items above `#quoteForm` (removable), include in
      WhatsApp message; keep `#step2`, `#sendBtn`, `#f_name` untouched.
- **Accept**: e2e extended with cart flow (add 2 products → badge=2 → drawer opens →
  WhatsApp href contains both); quote form still submits; i18n keys added.

### R3.9 Documentation
- [x] `AGENTS.md` (contract), `docs/DESIGN.md` (visual system), this file.

---

## Round 3b — PDF catalogue redesign

- [x] **Cover**: visual, not text-only — ink + dot grid, logo, title block, and a real
      product photo mosaic (6–8 catalog images, rounded, amber glow), WhatsApp/site bar.
- [x] **Sommaire page**: dot leaders + real page numbers (two-pass: probe `pdftotext`,
      rebuild), colored section bars, sub-entries indented.
- [x] **Colors**: section palette applied as spines + header bands (already in v1 — keep,
      verify contrast), brand amber accents on dividers.
- [x] **Human feel**: intro page ("Notre univers" — mission/domains/engagement), section
      divider pages with photo mosaic + mini-TOC, varied card layouts, page numbers in
      footer, `displayHeaderFooter` template.
- [x] **No supplier info** anywhere; `check_site.py` covers HTML — add a PDF text scan
      (pdftotext grep) to the audit.
- **Accept**: rendered pages 1/2/3/section dividers inspected; page numbers present;
  size ≤ ~12 MB; pdftotext leak scan clean; regenerate `og-cover.png` (may keep current).
- **Verified 2026-12-28**: 54 pages / 9.6 MB, probe green (54 pages, markers in
  order, all 252 product names on their assigned page, sommaire holds all 8
  section bars, leak scan clean, 0 emoji). Deterministic mm pagination +
  invisible `[[PG:n]]` markers make every page number known before render;
  footer is per-sheet (a `displayHeaderFooter` template cannot paint
  backgrounds on margin-0 full-bleed sheets). Sub-bar tints re-mixed to a
  12 % tint (the old one measured **1.26:1**), amber gets ink text, greys
  darkened — all AA. Sparse section-end pages now carry a WhatsApp **closer
  panel** (max void 176 → 56 mm). Card images fixed: `place-items:center` made
  the grid row content-sized so `height:100%` resolved against the photo's own
  aspect — all 252 images now fill exactly their 35 mm box (0 overflow).
  `check_site.py` gained the pdftotext leak + emoji scan. AI detect
  **human / 0.095 / Turnitin 8.6 %**.

---

## Round 2 (done 2026-12-28) — original design, SEO, sync, PDF
- [x] Full "Ink & Amber" rewrite, NOVAPUB brand, bilingual FR/AR.
- [x] SEO heads/JSON-LD/sitemap/robots/favicon (12 pages).
- [x] `tools/sync_catalog.py` — scrub, curation, sitemap, local image mirror (1,355 refs).
- [x] `tools/check_site.py` — leak/SEO gate wired into deploy workflow.
- [x] `tools/make_catalogue.mjs` — 24-page PDF + og-cover.
- [x] Gates: check_site PASS, i18n 176/176, e2e 33/33, shots QA, AI detect human/0.001.
- [x] Committed `2ace597`.

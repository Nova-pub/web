# DESIGN.md — NOVAPUB design system ("Ink & Amber")

Single source of truth for visuals. If you change a pattern here, change this
file in the same commit. Class names in `assets/css/main.css` are the API.

## 1. Tokens (top of `main.css`)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#f7f4ee` warm cream | page background |
| `--surface` | `#ffffff` | cards, panels |
| `--ink` | `#12141a` | headings, dark sections, primary buttons |
| `--ink-2` | `#3c4250` | body text |
| `--muted` | `#7a8090` | meta, captions |
| `--line` | `#e6dfd3` | borders (1.5px default) |
| `--amber` / `--amber-600` | `#ff9f1c` / `#ef8c00` | brand accent, hovers, kickers |
| `--amber-100` | `#fff2dd` | tinted chip backgrounds |
| `--ok` / `--danger` | green / red | stock states, validation |
| `--r-sm/r/r-lg/r-xl` | 8/14/20/28 px | radii |
| `--pill` | 999 px | buttons, chips, navbar |
| `--font-display` | Space Grotesk | headings, numbers, brand |
| `--font-body` | Inter (+ Tajawal Arabic) | text |
| `--sh-1/2/3` | shadows | elevation scale |

Spacing rhythm: 4/8 px base — `.5rem` inside components, `1.4–1.6rem`
component padding, `clamp(2rem,5vw,3.4rem)` section padding.

## 2. Typography scale

- Page `h1` (hero): `clamp(2.2rem, 5.5vw, 3.6rem)`, display font, `-0.03em`.
- Section `h2`: `clamp(1.5rem, 3vw, 2.2rem)`. Card `h3`: `.95–1.05rem`.
- Kicker: `.72rem`, uppercase, `letter-spacing:.12em`, amber-600.
- Arabic: `letter-spacing: 0` everywhere (`html[lang=ar]` overrides).

## 3. Header (responsive contract)

- **Structure**: `topbar` (info strip) → `nav-bar` (floating pill) → `mega`
  (desktop categories) / `search-panel` / `drawer` (mobile).
- **Background is solid** `--surface`, **never translucent/blur**
  (`backdrop-filter` is banned — it reads cheap on cheap screens).
- **Desktop nav = primary destinations only**: Accueil · Soldes · Catégories
  (mega) · Nos produits · Trouver un produit · Catalogues · FAQ. Secondary
  pages (Tendances, À propos, Contact) live in the **footer menu** (full
  sitemap) and in the **drawer**. Ten links do not fit a 1180 px container at
  1200 px — the WhatsApp CTA must never be pushed out of the viewport, so
  `.main-nav { min-width:0; overflow:hidden }` lets the nav yield first.
- Breakpoints: `>980px` full nav · `≤980px` burger + drawer · `≤720px`
  topbar collapses to WhatsApp number only, logo tagline hidden, WA button
  icon-only.
- Sticky always; `.is-stuck` deepens shadow on scroll. Drawer: solid panel,
  scrim = flat `rgba(18,20,26,.55)` (no blur), close button required,
  body scroll locked while open.
- Cart button (with count badge), search, and a compact `#langToggle` button
  (`AR` / `FR`, persisted in `localStorage["np_lang"]`, browser auto-detection
  remains default) sit in `.nav-actions` at every size.
- **Verified widths** (FR and AR): nav 652 px / 645 px — fits with margin at
  1600/1440/1366/1280/1200; nothing clipped, no overlap, 0 console errors.

## 4. Product card (`p-card`)

```
┌──────────────────────────────┐
│ image (4:3)                  │  ← sale badge −X% top-left (amber)
│              [share icon]    │  ← share = icon button, top-right overlay
│ [● En stock]                 │  ← stock pill always visible, bottom-left
├──────────────────────────────┤
│ [BRAND]   ← pill, amber tint │  ← brand = its own sub-card (pill)
│ ─────────────────────────    │
│ Product name (2 lines max)   │  ← name block, separated by hairline
│ SKU · category               │
├──────────────────────────────┤
│ [Prix sur devis] [WhatsApp]  │  ← primary action row
│ [＋ Ajouter au devis][share] │  ← secondary row — never clipped
└──────────────────────────────┘
```

- Actions live in **two rows**; the card must never clip a control
  (`overflow` is allowed only on the media area).
- Stock pill: green `En stock` / grey `Sur devis` — always shown.
- Sale badge appears wherever the product renders (home, catalog, category,
  search, rails) — driven by `home.sales` in `content.json`, one shared map.
- Every card carries `＋ Devis` (adds to the devis cart, qty 1). Products
  with color variants (`getColorSwatches(p)`) display « Choisir la couleur »
  instead and redirect to `product.html?slug=…&pickColor=1#pdSwatches` so no
  multi-color item can enter the devis without a chosen color.

## 5. Devis cart (`cart.js` + drawer)

- Storage: `localStorage["np_cart"] = { lineKey: { slug, qty, color, colorBg } }`
  (keyed by `slug::color` so multiple colors of the same product stay distinct;
  legacy `{ slug: qty }` entries migrate on read); badge count in header.
- Drawer: line items (thumb, name, brand, color swatch badge, qty stepper,
  remove), empty state, two actions — **Envoyer par WhatsApp** (structured
  message with colors and quantities via `whatsapp.js msgCart`) and
  **Formulaire de devis** (→ quote).
- Toast confirms every add. Cart survives navigation; no backend.

## 6. Product page (gallery + specs)

- Main image + thumbnail strip. **Prev/next arrow buttons** overlay the main
  image (both sides), keyboard ←/→ supported, wrap-around.
- **Zoom lens** (desktop pointer only): 236 px circle (`max(150px, min(236px,
  main width - 24px))`) follows the cursor over `.pd-main`, showing the
  letterbox-aware `object-fit: contain` image at 3×; disabled on touch/mobile.
  The lens **hides while the pointer is on `.pd-nav` or `.pd-full`** and
  returns over the image; the arrows keep switching images (R4.5).
- **Fullscreen lightbox (`.pd-lb`, `#pdLb`)**: the expand button (`.pd-full`,
  top-right of the main image) opens it on every device. On touch devices
  tapping the main image also opens it (desktop image click stays reserved
  for the lens). Full-screen dark overlay with the `original` image, counter
  pill (`n / total`, forced LTR in RTL pages), `X` close button (top-right,
  mirrored in RTL), and prev/next arrows mirrored in RTL. Gestures: swipe
  left/right = next/previous (mirrored in RTL), swipe up/down = close. Desktop:
  ←/→ keys, `Esc` closes, backdrop click closes, and a 300 px lens at 2.2×
  magnifies the photo under the cursor. Lightbox and main gallery stay in
  sync (index, thumbs, main image). Single-image products open without
  arrows/counter. `html.lb-open` locks page scroll while open.
- Thumbs and arrows stay in sync (active thumb = current index).
- **Unified product configurator (`#pdConfig`, rendered BEFORE `.pd-ctas`)**:
  every product with variant groups in `catalog.json` (79/252 products —
  `Couleur`, `Largeur`, `Longueur`, `Diamètre`, `Dimensions`, `Épaisseur`,
  `Finition`, `Dos`, `Puissance`, `Tension`, `Modèle`, `Section`, `Taille`,
  `Marque`, `Circuit de contrôle`…) shows a single structured configuration card
  above the command buttons (`assets/js/swatches.js → getVariantGroups()`):
  - Header with live progress badge (`0/N · N options requises` →
    `Prêt à commander`).
  - **Color swatches (`#pdSwatches`)** appear first when present (searchable
    grid, codes, `~RAL` hints).
  - Non-color multi-value groups render tactile `.opt-pill` buttons;
    single-value groups render pre-selected `.opt-pill.is-fixed` badges and
    automatically travel with every order/devis.
  - **Quantity selector (`.pd-qty-row`)** (`−` / `1–999` / `+`) and a live
    status/summary bar sit at the bottom of `#pdConfig` (standalone above
    `.pd-ctas` when a product has no variants).
  - **Command buttons lock until complete**: `#pdOrderWa`, `#pdQuoteLink`, and
    `#pdAddDevis` remain truly disabled (`disabled` / `aria-disabled="true"` /
    `.pd-ctas.is-locked`) until every required option group is selected.
    `shareChip` stays always enabled.
- **« Caractéristiques techniques »** (`.pd-specs`, directly after the
  description): a label/value table fed by `catalog.specs` only (variants now
  live in `#pdConfig` so nothing is duplicated). Every cell is wrapped in
  `<bdi>` so French/numeric values keep LTR order inside the RTL table.
  Omitted when a product has no `specs`.

## 7. Filters (catalog page)

- Desktop: `#filters` is a **borderless sticky stack** — each group lives in
  its own `.filter-card` (surface, 1.5px line, radius) topped by a
  `.filter-title`: **Catégories card, brands always in their own card**, then
  the stock card. The sidebar itself carries no chrome of its own, so the three
  cards read as separate objects (R4.7). Long lists scroll internally
  (`#catFilters` `max-height: 13.5rem`, `#brandFilters` `12.5rem`,
  `overflow-y: auto`, thin scrollbar) so **Catégories** and **Marque** remain
  visible together without scrolling past every category (R7.2).
- **Mobile (≤720px)**: `#filters` collapses into a toggle bar
  ("Filtres · 2 actifs"). Category list = accordion: each root row has a
  chevron that expands only its children; tapping the row still filters.
  The open list shows **~4 items then scrolls** (`max-height` ≈ 4 rows,
  `overflow-y:auto`). Same treatment for brands; the cards supply the visible
  borders in the collapsed panel too.

## 8. Badges, chips, buttons

- `badge-sale`: amber bg, ink text, `−X%`, display font.
- `chip`: cream bg, 1.5px line, pill. `chip.is-active`: ink bg, white.
- Buttons: `btn-primary` (ink), `btn-wa` (WhatsApp green, reserved for
  WhatsApp actions), `btn-ghost` (outline), `btn-light` (on dark).
  All ≥44px touch target on mobile.
- Icons: inline SVG, 1.5–2.2 stroke, `currentColor`. **No emoji** (AGENTS §3).

## 9. PDF catalogue (`tools/make_catalogue.mjs`)

Layout mirrors this site's system on A4:

1. **Cover — visual**: ink bg + dot grid, logo, title, tagline, pills,
   WhatsApp/site bar, and a **product photo mosaic** (real catalog images,
   rounded tiles, amber glow). No text-only covers.
2. **Intro page** ("Notre univers"): mission, domains, engagement, delivery —
   cream, editorial two-column, no supplier info.
3. **Sommaire**: two columns, **colored section bars** (name + page range),
   sub-entries with **dot leaders + page numbers** (two-pass render:
   probe pages with `pdftotext`, rebuild with real numbers). The probe
   asserts every section bar appears **on page 3 itself** — a clipped column
   used to hide a whole section while still passing a document-wide check.
4. **Section divider per root category**: category photo mosaic + color panel
   with mini-TOC + vertical color spine.
   5. **Grid & Nuancier pages**: color spine (rotated section name), section
      header band, **sub-category header bars**, product cards (image, brand,
      name, mini swatch strip for multi-color products, one meta line
      `SKU · label: value · …` with clean `NP-` SKU from `cleanSku()`).
      **Every card carries two links**: the image + body → the product page on
      our site, and an amber WhatsApp badge top-right → `wa.me/212768533129`.
      Sections with color-rich materials append **original vector Nuancier
      pages** built from `assets/js/swatches.js` (**SUPPORTS SOUPLES**:
      ORACAL® 651 57 colors + VECTOR® Tape-651 56 colors; **SUPPORTS RIGIDES**:
      Alucobond® 45 colors + Plexiglas®/Lexan™; **ÉCLAIRAGE LED**: Néon,
      Zigzag & Pixel LED) — pure CSS swatches, zero supplier artwork, listed
      in the Sommaire and divider mini-TOCs, each with a direct WhatsApp
      sample link. Section-end pages with real leftover space get a **closer
      panel** (ink + amber circle).
6. **Footer**: brand · site · WhatsApp · **page X / Y**, rendered **per
   sheet** in the markup. `displayHeaderFooter` cannot paint backgrounds with
   `@page{margin:0}` full-bleed sheets, so the footer is part of each sheet.

**Deterministic pagination + probe.** `@page{margin:0}` maps fixed 210×297 mm
sheets 1:1 to PDF pages; a mm budget (card 56 / pitch 60 / bar 9.5 / pad
13-15, opening page band 25, continuation 15) assigns every product its page
*before* rendering, so page numbers in the sommaire, the spine and the footer
are all known up front. Each sheet carries an invisible `[[PG:n]]` marker
(1 px, `rgba(0,0,0,0)` — extractable, never visible). After rendering the
build runs `pdftotext` and **fails loudly** unless: page count matches,
markers are in order, every one of the 252 product names is on its assigned
page, no supplier leak (own number stripped first — pdftotext interleaves
flex siblings), and no emoji. Link annotations are audited the same way
(`qpdf --qdf`): exactly 252 site links + 252 `wa.me` links, own number only.

**Reference parity.** `tools/ref_audit.py` (build time only, like the sync)
maps every sommaire family and section of the local reference catalogue onto
what we publish, tiering each match (exact name → tokens → keyword →
description) so a weak link is visible as such. Original vector Nuancier
pages are synthesized purely from our catalog's color variants and
`assets/js/swatches.js` — no supplier artwork is ever copied (broker rule,
AGENTS §1).

**Contrast (AA).** Amber `#ef8c00` fails white text → `--ct` (text on the
section color) is ink for amber, white otherwise. Sub-category bars use a
**12 % tint** of the section color with `--cd` (a darker step of the same
hue) — the original full-strength tint measured 1.26:1 and is gone. Kicker,
footer and caption greys were darkened to `#b45309` / `#6b6659` / `#6b7280`.

Section palette (white text, AA on all): teal `#0f766e`, indigo `#4338ca`,
forest `#15803d`, amber `#ef8c00`, sienna `#c2410c`, slate `#475569`,
bronze `#b45309`, plum `#a21caf`.

Images: pre-converted JPEGs in `tools/.build/pdfimg/` (DCT passthrough keeps
the file ≤ ~12 MB; never ship 55 MB of Flate PNGs).

## 10. Motion & accessibility

- `--ease` cubic-bezier, 0.15–0.25 s; `prefers-reduced-motion` disables
  transforms. Focus-visible: 3px amber outline. All controls keyboard
  reachable; `aria-expanded` on burger/categories/filters; images have `alt`.

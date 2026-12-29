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
- Cart button (with count badge) + search sit in `.nav-actions` at every size.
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
- Every card carries `＋ Devis` (adds to the devis cart, qty 1).

## 5. Devis cart (`cart.js` + drawer)

- Storage: `localStorage["np_cart"] = {slug: qty}`; badge count in header.
- Drawer: line items (thumb, name, brand, qty stepper, remove), empty state,
  two actions — **Envoyer par WhatsApp** (structured message with quantities
  via `whatsapp.js msgSelection(qtys)`) and **Formulaire de devis** (→ quote).
- Toast confirms every add. Cart survives navigation; no backend.

## 6. Product page (gallery + specs)

- Main image + thumbnail strip. **Prev/next arrow buttons** overlay the main
  image (both sides), keyboard ←/→ supported, wrap-around.
- **Zoom lens** (desktop pointer only): 170 px circle follows the cursor over
  `.pd-main`, showing the `original` image at 2.4×; disabled on touch/mobile.
  The lens **hides while the pointer is on `.pd-nav`** (the ‹ › arrows) and
  returns over the image; the arrows keep switching images (R4.5).
- Thumbs and arrows stay in sync (active thumb = current index).
- **« Caractéristiques techniques »** (`.pd-specs`, directly after the
  description): a label/value table fed by `catalog.specs`, merged by
  `tools/sync_catalog.py --specs-only`. Variant option lists captured from the
  source (Couleur, Largeur, puissance, …) append as rows of the same table —
  first 8 values, then a neutral `… (+N)`; group names are catalog data, not
  translated. Every cell is wrapped in `<bdi>` so French/numeric values keep
  LTR order inside the RTL table (without it, `-40 °C à +90 °C` scrambled to
  `C à +90 °C° 40-` on Arabic pages — caught by OCR of the AR capture). The
  block (heading key `p.specs`, FR/AR) is omitted entirely when a product has
  neither specs nor variants.

## 7. Filters (catalog page)

- Desktop: `#filters` is a **borderless sticky stack** — each group lives in
  its own `.filter-card` (surface, 1.5px line, radius) topped by a
  `.filter-title`: **Catégories card, brands always in their own card**, then
  the stock card. The sidebar itself carries no chrome of its own, so the three
  cards read as separate objects (R4.7).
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
5. **Grid pages**: color spine (rotated section name), section header band,
   **sub-category header bars**, product cards (image, brand, name, one meta
   line `SKU · label: value · …` drawn from `specs`, falling back to
   `attributes`). **Every card carries two links**: the image + body → the
   product page on our site, and an amber WhatsApp badge top-right (own glyph,
   no emoji) → `wa.me/212777668797` with name + reference pre-filled —
   siblings, never nested anchors (R4.6). Section color = palette below.
   Section-end pages with real leftover space get a **closer panel** (ink +
   amber circle, "Une référence précise ?" + WhatsApp CTA) sized to the exact
   void, so a greedy packer never leaves a half-empty page.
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
description) so a weak link is visible as such. The supplier's nuancier
swatch pages are deliberately **not** reproduced: no supplier artwork, no
product we do not sell (broker rule, AGENTS §1).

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

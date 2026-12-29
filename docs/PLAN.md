# PLAN.md — work log (NOVAPUB)

Format: `[ ]` open · `[x]` done & verified · `[~]` partial.
Every task has an acceptance criterion. Tick only after verification.
Gates to run before commit: `AGENTS.md §6`.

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
  (`wa.me/212777668797`, then Facebook, copy); order CTA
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
      gains a direct WhatsApp link (`wa.me/212777668797`, prefilled name + reference).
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
      exactly 252 site + 252 `wa.me/212777668797` URI annotations, 0 others; `pdftotext`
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

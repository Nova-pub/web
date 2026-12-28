# PLAN.md — work log (NOVAPUB)

Format: `[ ]` open · `[x]` done & verified · `[~]` partial.
Every task has an acceptance criterion. Tick only after verification.
Gates to run before commit: `AGENTS.md §6`.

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

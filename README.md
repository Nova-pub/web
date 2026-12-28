# MYBRAND — Revendeur officiel FORBEST (site vitrine complet)

A modular, bilingual (FR/AR), mobile-first website built from the FORBEST
catalog. **Every client action funnels to YOUR WhatsApp** — never to the
original site. The catalog re-syncs itself from the source **every day** and
re-publishes automatically on **free GitHub Pages hosting**.

---

## 1. The only file you edit: `assets/js/config.js`

```js
WHATSAPP: "212600000000",            // ← your number (digits only, 212 first)
WHATSAPP_DISPLAY: "+212 600 000 000", // ← how it's shown
BRAND: { name: "MYBRAND", ... },      // ← your brand name (header, title, footer)
DEFAULT_LOCALE: "auto",               // auto = Arabic browsers get RTL Arabic,
                                      //        everyone else gets French.
                                      // Set "ar" to force Arabic for everyone.
```

Everything else (buttons, forms, messages, footer, floating button) reads
these values. Change them → save → refresh. Done.

---

## 2. Preview locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## 3. Deploy free (one time, ~5 minutes)

1. Create a **public** GitHub repository (e.g. `mybrand-site`).
2. Push this folder:
   ```bash
   git init
   git add -A && git commit -m "site"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/mybrand-site.git
   git push -u origin main
   ```
3. GitHub → repo → **Settings → Pages → Source: GitHub Actions** (pick the
   "GitHub Actions" option — required once).
4. The workflow `.github/workflows/sync-deploy.yml` runs immediately:
   it re-scrapes the catalog and publishes. Your site appears at
   `https://YOUR-USERNAME.github.io/mybrand-site/`.
5. Replace `YOUR-USERNAME.github.io/YOUR-REPO` inside `robots.txt` and
   `sitemap.xml` with your real URL (2 lines each).

**That's it — no servers, no bills, ever.** GitHub Pages + Actions are free
for public repositories.

## 4. Automatic updates

| When | What happens |
|---|---|
| Every day 03:10 UTC | `tools/sync_catalog.py` re-reads forbest.ma (sitemap → categories → products → FAQ/offers/articles) and the site republishes with fresh data |
| Every push to `main` | same sync + republish |
| Manually | Actions tab → *sync-catalog-and-deploy* → *Run workflow* |

The sync is deterministic (sorted JSON), so unchanged data produces no diff.
It exits with an error if the source returns nothing, so a broken scrape can
never publish an empty catalog. Locally: `python3 tools/sync_catalog.py`
(Python 3.10+, standard library only — no pip install).

## 5. How clients reach you (conversion design)

- **Every product card** has a one-tap `💬 WhatsApp` button with a
  pre-written message (name, brand, ref, deep link).
- **Floating WhatsApp button** on all pages, contextual greeting per page.
- **Quote form** (`quote.html`, 2 steps, validated) → composes a structured
  message → opens WhatsApp. Supports `quote.html?product=slug` prefill.
- **Finder** (`finder.html`) — 4-question wizard → ranked selection → one
  WhatsApp message with the whole selection.
- **Newsletter / contact / FAQ CTAs** all open WhatsApp (no backend needed).
- No cart, no payment, no server: the site is a lead-generation machine.

## 6. Built-in algorithms

- **Search** (`assets/js/search.js`) — Arabic-aware normalization (tashkeel,
  alef/ta-marbuta variants, French accents), field-weighted scoring
  (sku > name > brand > category > path > description), prefix + typo-fuzzy
  matching, coverage bonus. Powers the header instant-search, the catalog
  page and the URL-synced `products.html?q=…`.
- **Recommendations** (`assets/js/recommend.js`) — a local affinity profile
  (viewed products, WhatsApp clicks weighted 2.5×, past searches) with a
  7-day half-life decay, category/brand weights, co-view ("often viewed
  together") links, and a curated cold start. Surfaces on
  `products.html` as "Recommandés pour vous" with reasons.
- **Finder** — answers map to category-slug prefixes; products score +2 per
  matched answer, +1 in stock, premium-brand adjustment.

All signals stay in the visitor's browser (`localStorage`) — nothing is
sent anywhere.

## 7. Language & RTL

- Auto-detect only: Arabic browsers receive the complete right-to-left site
  (UI strings translated, top-level category names in Arabic), everyone else
  receives French (the source language). **There is no language switcher or
  localization UI anywhere** — visitors never see it.
- Product names/refs stay in their original brand form (standard B2B
  practice in Morocco).
- RTL uses CSS logical properties, so the whole layout flips cleanly.

## 8. File map

```
index.html            home (hero, categories, featured, why, offers, trends)
products.html         full catalog: search + facets + recommendations
product.html?slug=    product detail (gallery, JSON-LD, WhatsApp CTAs)
category.html?slug=   category landing (subcats, subtree grid)
finder.html           4-step product finder wizard
quote.html            2-step RFQ → WhatsApp
contact.html / faq.html / about.html / catalogues.html / tendances.html
404.html
assets/css/main.css   design system (tokens → components → responsive → RTL)
assets/js/
  config.js           ← YOUR settings (WhatsApp + brand)
  i18n.js             FR/AR strings, auto locale, RTL
  api.js              catalog loader + indexes + image variants
  search.js           search engine
  recommend.js        recommendation + finder algorithms
  history.js          local visitor signals
  whatsapp.js         message templates + wa.me deep links
  ui.js               header / footer / cards / rails / helpers
  app.js              boot + page router
  pages/*.js          one module per page
assets/data/*.json    generated by the sync (do not edit by hand)
assets/img/cat/*.svg  official category icons (downloaded by the sync)
tools/sync_catalog.py catalog synchronizer (stdlib only)
tools/check_i18n.mjs  lint: every FR/AR string key used must exist
tools/e2e/e2e.js      browser test suite (npm i puppeteer-core, then node e2e.js)
.github/workflows/sync-deploy.yml   daily sync + free Pages deploy
```

## 9. Notes

- Product images are served from the source CDN
  (`media.forbest.ma`, immutable caching headers). A dead URL falls back
  through the variant chain and finally to a placeholder — never a broken
  icon.
- Content, brands and product data belong to FORBEST and are used under
  the reseller partnership; the reseller brand is presented as the site
  operator ("revendeur officiel FORBEST").
- To re-skin: edit the tokens at the top of `assets/css/main.css`
  (`--primary`, `--wa`, radii, fonts).

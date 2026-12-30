# NOVAPUB — site produits matériaux publicitaires (broker-ready)

A modular, bilingual (FR/AR), mobile-first e-catalogue with an **original
"Ink & Amber" design**, full **SEO** (structured data, sitemap, canonical, OG/Twitter)
and a **broker model**: every client action funnels to **YOUR WhatsApp**
(`+212 768 533 129`) — never to any third party. The catalogue re-syncs itself
**every day**, regenerates the **PDF catalogue + sitemap**, and republishes on
**free GitHub Pages hosting**.

> **Broker rule:** nothing on the published site names, links to, or exposes the
> upstream supplier — no name, no addresses, no phone numbers, no socials, no
> source URLs. The scraper is a *private* build-time pipeline only.

---

## 1. The only file you edit: `assets/js/config.js`

```js
WHATSAPP: "212768533129",              // ← your number (digits only, 212 first)
WHATSAPP_DISPLAY: "+212 768 533 129",  // ← how it's shown
BRAND: { name: "NOVAPUB", ... },       // ← your brand (header, title, footer, logo, PDF)
DEFAULT_LOCALE: "auto",                // auto = Arabic browsers get RTL Arabic,
                                       //        everyone else gets French.
SITE_URL: "https://…",                 // ← set once (see §3), then run
                                       //   bash tools/set_site_url.sh https://…
```

Everything else (buttons, forms, messages, footer, floating button, PDF
catalogue, JSON-LD) reads these values. Change them → save → refresh. Done.

## 2. Preview locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## 3. Deploy free + SEO launch (one time, ~10 minutes)

1. Create a **public** GitHub repository (e.g. `novapub-site`) and push:
   ```bash
   git init && git add -A && git commit -m "site"
   git branch -M main
   git remote add origin https://github.com/Nova-pub/web.git
   git push -u origin main
   ```
2. GitHub → repo → **Settings → Pages → Source: GitHub Actions** (once).
3. Workflow runs: sync → PDF catalogue → OG image → publish.
   Site: `https://nova-pub.github.io/web/`
4. Point every absolute URL at the live address (canonical, OG, JSON-LD,
   robots, sitemap, config):
   ```bash
   bash tools/set_site_url.sh https://nova-pub.github.io/web
   git add -A && git commit -m "site url" && git push
   ```
5. **Google Search Console** → *Add property* → *URL prefix* →
   `https://nova-pub.github.io/web/` → verify (HTML tag or
   DNS) → **Sitemaps** → submit `sitemap.xml`.
6. **Bing / Microsoft Webmaster Tools** → import from Google or verify →
   submit the same sitemap (Bing also feeds DuckDuckGo, Yahoo, Yandex).
7. IndexNow (instant indexing for Bing/Yandex/Seznam/Naver/Yep) — automated
   after every deploy (see *Automatic indexing* below). Manual full submission:
   ```bash
   python3 tools/indexnow.py plan --mode all --out urls.txt
   python3 tools/indexnow.py submit --file urls.txt
   ```
8. Optional but recommended: **Google Business Profile** (if you have a
   shop) and 3–5 backlinks (annuaire.ma, PagesJaunes.ma, LinkedIn).

## 4. Automatic updates

| When | What happens |
|---|---|
| Every day 03:10 UTC | re-reads the source catalog → scrubs it of any third-party contact data → flags the *most-used* products → rebuilds `sitemap.xml` (all product + category URLs) → rebuilds `catalogue.pdf` + `og-cover.png` → republishes |
| Every push to `main` | same pipeline |
| Manually | Actions → *sync-catalog-and-deploy* → *Run workflow* |

Locally:
```bash
python3 tools/sync_catalog.py      # data + sitemap + image mirror (Python 3.10+, stdlib only)
node tools/make_catalogue.mjs      # catalogue.pdf + og-cover.png (needs Chrome)
python3 tools/check_site.py        # SEO + broker-leak lint (must PASS)
node tools/check_i18n.mjs          # FR/AR key lint (must PASS)
```

## 5. How clients reach you (conversion design)

- **Every product card**: one-tap `WhatsApp` (name, brand, ref, deep link), `＋ Ajouter au devis` (local devis cart), **mini color swatches** for multi-color materials, and a share button (WhatsApp / Facebook / copy link / native share sheet).
- **Interactive color charts (nuanciers)** on product pages (ORACAL® 651, VECTOR® Tape-651, Alucobond®, Plexiglas®, Néon LED…) — searchable swatch grids that attach the chosen color directly to WhatsApp order & sample requests.
- **Floating WhatsApp button** on all pages, contextual greeting per page.
- **Contact page = WhatsApp only** — one number, one channel, no addresses.
- **Quote form** (2 steps, validated) → structured message → WhatsApp (preloaded from devis cart when items are added).
- **Finder** (4-question wizard) → ranked selection → one WhatsApp message.
- LocalStorage-only devis cart; no backend, no payment, no server: pure lead generation.

## 6. PDF catalogue (`catalogue.pdf`)

Built by `tools/make_catalogue.mjs` on every sync:

- cover (brand, curated mosaic, counts, WhatsApp) → intro page → **Sommaire** (colored bars, dot leaders, real page numbers) → **8 category sections** with dividers, product grids (dual links: website + WhatsApp), and **dedicated original vector Nuancier pages** (ORACAL® 651, VECTOR® Tape-651, Alucobond®, Plexiglas®/Lexan™, LED) → back page with WhatsApp CTA;
- **every product image and name is a clickable link** to `…/product.html?slug=…` on your site, plus a WhatsApp badge prefilled with clean reference;
- a running footer repeats brand + site + WhatsApp + `page X / Y` on every page;
- `catalogues.html` offers *Download* and *Open* buttons, interactive **nuancier preview cards**, the essentials grid, and the full category index.

## 7. SEO (what is built in)

- **Per-page** `<title>`, meta description, `rel=canonical`, `robots`,
  Open Graph + Twitter cards (1200×630 `og-cover.png`), theme-colour.
- **JSON-LD**: `WebSite` + `SearchAction`, `Organization`, `Store` (no address,
  no phone), `Product` + `Offer`, `BreadcrumbList` (product & category),
  `FAQPage`. Refresh page copy with `python3 tools/seo_head.py`.
- **sitemap.xml** — every static page *and every product & category URL* with
  `lastmod`, regenerated by the sync. `robots.txt` points at it.
- **Performance** — static JSON, no framework, lazy images, `content-visibility`,
  font preconnect, one CSS + one JS entry per page.
- IndexNow / GSC / Bing steps in §3.

### Automatic indexing (IndexNow + Google Search Console)

- **IndexNow** (Bing, Yandex, Seznam, Naver, Yep, …): after every successful
  Pages deploy the workflow submits URLs to `https://api.indexnow.org/indexnow`
  using the `<key>.txt` file at the repo root (`tools/indexnow.py`). Pushes and
  manual runs submit the whole catalogue; the hourly scheduled sync compares
  the fresh build against the live sitemap + catalog and submits only
  added/removed/changed product & category URLs (nothing when unchanged).
- **Google** does not participate in IndexNow, and its sitemap ping endpoint
  was retired in 2023. Submit
  `https://nova-pub.github.io/web/sitemap.xml` once in Search Console
  (property `https://nova-pub.github.io/web/`). For automatic sitemap
  resubmission when the site changes, create a Google Cloud service account
  with the *Google Search Console API* and *Site Verification API* enabled,
  then save the JSON key as the GitHub secret `GSC_SERVICE_ACCOUNT_JSON`.
  The workflow then runs `tools/gsc_submit.py` on changes. Google's Indexing
  API is limited to JobPosting/BroadcastEvent and must not be used for
  catalogue pages.

  **Service-account access:** since 2026-04-23 Search Console's "Add user"
  dialog rejects service-account emails with *"Failed to add user: email not
  found"* (Google-side bug). Grant ownership without the dialog instead:
  ```bash
  python3 tools/gsc_verify.py prepare --key key.json   # writes google<token>.html
  git add google*.html && git commit -m "seo: verify service account" && git push
  # wait until the file is live, then:
  python3 tools/gsc_verify.py finish --key key.json    # verify + sites.add + submit sitemap
  ```

## 8. Built-in algorithms

- **Search** (`search.js`) — Arabic-aware normalization (tashkeel, alef
  variants, French accents), field-weighted scoring (sku > name > brand >
  category > path > description), prefix + typo-fuzzy matching.
- **Recommendations** (`recommend.js`) — local affinity profile (views,
  WhatsApp clicks ×2.5, searches) with 7-day decay + curated cold start.
- **Curated importance** — the sync flags `important`/`rank` from the source
  homepage tabs (`top-ventes` = what sign shops buy most) so the *right*
  products appear first on the home rail, the catalog default sort and the PDF.
- All signals stay in `localStorage` — nothing is sent anywhere.

## 9. Language & RTL

Auto-detect only: Arabic browsers get the complete right-to-left site
(UI strings translated, top-level category names in Arabic), everyone else
gets French. **No language switcher anywhere.** Product names/refs keep their
original brand form (standard B2B practice in Morocco).

## 10. File map

```
index.html            home (hero+stats, bento categories, essentials, featured,
                      why, brands, offers, trends)
products.html         full catalog: search + facets + recommendations
product.html?slug=    detail (gallery, share, JSON-LD Product+Breadcrumb)
category.html?slug=   category landing (subcats, subtree grid, BreadcrumbList)
finder.html           4-step product finder wizard
quote.html            2-step RFQ → WhatsApp
contact.html          WhatsApp-only contact (+ quick form)
catalogues.html       download catalogue.pdf + essentials + category index
faq.html / about.html / tendances.html / 404.html
favicon.svg           custom NOVAPUB mark (also used in the header)
catalogue.pdf         generated product catalogue (all links → the site)
og-cover.png          generated 1200×630 social card
assets/css/main.css   "Ink & Amber" design system (tokens → components → print)
assets/js/  config.js ← your settings · i18n.js · api.js · search.js
            recommend.js · history.js · whatsapp.js · ui.js · app.js · pages/*
assets/data/*.json    generated by the sync (do not edit by hand)
assets/img/cat/*.svg  category icons (downloaded by the sync)
tools/sync_catalog.py catalog synchronizer + hygiene scrub + local image mirror + sitemap
tools/make_catalogue.mjs  catalogue.pdf + og-cover.png (puppeteer-core + Chrome)
tools/seo_head.py     idempotent SEO head rewrite for every page
tools/set_site_url.sh rewrites the base URL in all files at once
tools/check_site.py   lint: SEO tags + JSON-LD parse + broker-leak scan + sitemap/robots/key
tools/check_i18n.mjs  lint: every FR/AR key used must exist
tools/indexnow.py     IndexNow planner + submitter (Bing/Yandex/Seznam/Naver/…)
tools/gsc_submit.py   Google Search Console sitemap resubmit (optional secret)
tools/gsc_verify.py   grant the service account GSC ownership via Site Verification API
tools/shots.mjs       visual QA screenshots (desktop / mobile / Arabic)
tools/e2e/e2e.js      browser test suite (puppeteer-core)
.github/workflows/sync-deploy.yml   daily sync + build + Pages deploy
```

## 11. Notes

- Product images are **mirrored locally** into `assets/img/p/` by `tools/sync_catalog.py` so the published site never hotlinks or exposes the upstream supplier. A missing variant walks the `_original → _md → _thumb` chain and finally a placeholder.
- Interactive color charts and clean SKU normalization live in `assets/js/swatches.js`, shared by both the website and `tools/make_catalogue.mjs`.
- Re-skin: edit the tokens at the top of `assets/css/main.css`
  (`--ink`, `--amber`, `--bg`, radii, fonts) — the whole site follows.
- Swap the brand: change `BRAND.name` in `config.js` (header, footer, titles,
  JSON-LD, PDF) and `tools/seo_head.py` + `tools/make_catalogue.mjs` `BRAND`
  constants, then re-run `python3 tools/seo_head.py`.

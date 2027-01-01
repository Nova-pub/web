/* ============================================================
   api.js — loads the synced JSON once, builds fast lookups.
   ============================================================ */
import { CONFIG } from "./config.js";

let _catalog = null;
let _fullCatalog = null;
let _content = null;
const _pending = new Map();
const _bundles = new Map();

/* The sync writes the brand as a {{BRAND}} token so a rename never
   needs a re-fetch — resolve it here, once, from config.js. */
function brandify(node) {
  if (typeof node === "string") return node.replace(/\{\{BRAND\}\}/g, CONFIG.BRAND.name);
  if (Array.isArray(node)) return node.map(brandify);
  if (node && typeof node === "object") {
    for (const k of Object.keys(node)) node[k] = brandify(node[k]);
    return node;
  }
  return node;
}

/* The static HTML (hero, headings) is the LCP on most pages. Fetch the
   JSON bundles only after the browser has recorded that first LCP paint:
   starting a ~450 KB download inside the first paint window made the
   simulator treat it as critical for LCP and penalised mobile heavily. */
let _paintGate = null;
function afterFirstLcp() {
  if (_paintGate) return _paintGate;
  _paintGate = new Promise((resolve) => {
    let done = false, obs = null;
    const finish = () => {
      if (done) return;
      done = true;
      try { obs && obs.disconnect(); } catch { /* ignore */ }
      resolve();
    };
    if (typeof PerformanceObserver !== "undefined") {
      try {
        obs = new PerformanceObserver((list) => {
          if (list.getEntries().length) finish();
        });
        obs.observe({ type: "largest-contentful-paint", buffered: true });
      } catch { /* unsupported browser */ }
    }
    /* safety net: never block data on a background tab with no LCP */
    requestAnimationFrame(() => setTimeout(finish, 120));
    setTimeout(finish, 700);
  });
  return _paintGate;
}

function currentPage() {
  return (document.body && document.body.dataset.page) || "";
}

/* Listing pages and the product page do not need the marketing copy that
   makes catalog.json ~450 KB: the sync emits a lighter catalog.lite.json
   (everything except description/specs/attributes/url) and the product
   page gets its own tiny bundle (assets/data/p/<slug>.json). */
const LITE_CATALOG_PAGES = new Set([
  "product", "products", "category", "about", "catalogues", "quote", "finder",
]);

/* Pages whose hero / LCP content comes straight from the catalog cannot
   wait for the paint gate: start the JSON download as soon as the app
   boots (home keeps the gate so the static hero paints first). The
   product page also keeps the gate — its LCP is the product photo from
   the per-product bundle, the listing catalog only feeds the chrome. */
const EAGER_DATA_PAGES = new Set(["products", "category"]);

async function loadJSON(url, opts = {}) {
  if (_pending.has(url)) return _pending.get(url);
  const page = currentPage();
  const dataUrl = url.startsWith("assets/data/");
  const wait = dataUrl && !opts.eager && !EAGER_DATA_PAGES.has(page)
    ? afterFirstLcp() : Promise.resolve();
  const init = { cache: "no-cache" };
  if (opts.lowPriority) init.priority = "low";
  const p = wait
    .then(() => fetch(url, init))
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json();
    })
    .finally(() => _pending.delete(url));
  _pending.set(url, p);
  return p;
}

function buildCatalog(raw) {
  // roots = real level-0 categories (orphans keep their original parent
  // and level, so they never surface in nav but stay reachable by URL)
  raw.roots = raw.categories.filter((c) => c.level === 0);
  // brands as {name, slug} objects derived from actual products, so the
  // display name always matches the cards and ?brand= links resolve;
  // the URL slugs scraped from the source are kept for reference
  raw.rawBrands = raw.brands;
  const brandNames = [...new Set(raw.products.map((p) => p.brand).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fr"));
  raw.brands = brandNames.map((name) => ({ name, slug: slugify(name) }));
  const bySlug = new Map(raw.products.map((p) => [p.slug, p]));
  const byCategory = new Map();
  for (const p of raw.products) {
    if (!byCategory.has(p.categorySlug)) byCategory.set(p.categorySlug, []);
    byCategory.get(p.categorySlug).push(p);
  }
  const children = new Map(); // parent slug → subcategories
  for (const c of raw.categories) {
    const key = c.parent || "";
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(c);
  }
  const catBySlug = new Map(raw.categories.map((c) => [c.slug, c]));
  return { ...raw, bySlug, byCategory, children, catBySlug };
}

export async function getCatalog() {
  if (_catalog) return _catalog;
  const page = currentPage();
  const lite = LITE_CATALOG_PAGES.has(page);
  const raw = brandify(await loadJSON(
    lite ? "assets/data/catalog.lite.json" : "assets/data/catalog.json",
    // on the product page the listing catalog only feeds the header menus
    // and footer — keep it in the background behind the product photo
    { lowPriority: page === "product" },
  ));
  _catalog = buildCatalog(raw);
  return _catalog;
}

/** Full catalog (with descriptions/specs) for full-text search. Loaded
    on demand: listing pages start from the lite catalog. */
export async function getFullCatalog() {
  if (_fullCatalog) return _fullCatalog;
  if (_catalog && !LITE_CATALOG_PAGES.has(currentPage())) return _catalog;
  const raw = brandify(await loadJSON("assets/data/catalog.json", { eager: true }));
  _fullCatalog = buildCatalog(raw);
  return _fullCatalog;
}

/** One product page's payload: {product, related[]} (related cards already
    resolved by the sync, so the page never downloads the whole catalog). */
export async function getProductBundle(slug) {
  if (!slug) return null;
  if (_bundles.has(slug)) return _bundles.get(slug);
  const p = loadJSON(`assets/data/p/${encodeURIComponent(slug)}.json`, { eager: true })
    .then((raw) => brandify(raw))
    .catch(() => null);
  _bundles.set(slug, p);
  return p;
}

export async function getContent() {
  if (_content) return _content;
  /* content.json is tiny (~6 KB gz): always fetch it right away so pages
     whose sections come from it (FAQ, about, trends, contact) render with
     the first paint instead of waiting for the LCP gate */
  _content = brandify(await loadJSON("assets/data/content.json", { eager: true }));
  return _content;
}

/** Resolve a category slug to itself + all descendants (recursive). */
export function categoryTreeSlugs(catalog, slug) {
  const out = [slug];
  const walk = (s) => {
    for (const c of catalog.children.get(s) || []) {
      out.push(c.slug);
      walk(c.slug);
    }
  };
  walk(slug);
  return out;
}

/** URL/file-safe slug (shared by brand links and the brand facet). */
export function slugify(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")   // strip accents
    .replace(/[®™©]/g, "")                               // strip marks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Images: use the small variant for cards, original for detail. */
export function imgUrl(u, variant = "md") {
  if (!u) return "";
  u = u.replace(/ /g, "%20");                            // spaces are legal in HTML but not in fetch
  if (variant === "original") return u;
  const m = u.match(/^(.*)_(original)(\.\w+)$/);
  if (m) return `${m[1]}_${variant}${m[3]}`;   // _md / _thumb
  return u;
}

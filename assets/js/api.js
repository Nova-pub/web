/* ============================================================
   api.js — loads the synced JSON once, builds fast lookups.
   ============================================================ */
import { CONFIG } from "./config.js";

let _catalog = null;
let _content = null;
const _pending = new Map();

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

async function loadJSON(url) {
  if (_pending.has(url)) return _pending.get(url);
  const p = fetch(url, { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json();
    })
    .finally(() => _pending.delete(url));
  _pending.set(url, p);
  return p;
}

export async function getCatalog() {
  if (_catalog) return _catalog;
  const raw = brandify(await loadJSON("assets/data/catalog.json"));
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
  _catalog = { ...raw, bySlug, byCategory, children, catBySlug };
  return _catalog;
}

export async function getContent() {
  if (_content) return _content;
  _content = brandify(await loadJSON("assets/data/content.json"));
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

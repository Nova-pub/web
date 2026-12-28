/* ============================================================
   search.js — bilingual (AR/FR) instant search engine
   · normalizes Arabic (tashkeel, alef/ya variants) and French
     (accents) so "adhesif" == "adhésif" == "اللاصق" prefixes
   · field-weighted scoring: sku > name > brand > category >
     tags > description, with prefix and fuzzy (edit-distance)
     matching · builds one in-memory index for the whole catalog
   ============================================================ */

/** Normalize a string for matching (lowercase, no accents, unified Arabic). */
export function normalize(s) {
  if (!s) return "";
  let x = String(s).toLowerCase().normalize("NFD");
  x = x.replace(/[\u0300-\u036f]/g, "");    // strip latin accents
  x = x.replace(/[\u064B-\u0652\u0670]/g, "");
  x = x.replace(/\u0640/g, "");
  x = x.replace(/[أإآٱ]/g, "ا");
  x = x.replace(/\u0649/g, "ي");
  x = x.replace(/\u0629/g, "ه");
  x = x.replace(/[^\p{L}\p{N}]+/gu, " ");
  return x.trim();
}

function tokens(s) {
  const n = normalize(s);
  return n ? n.split(" ").filter((w) => w.length > 1) : [];
}

/** Damerau-free edit distance, capped (cheap fuzzy for typos). */
function editDistance(a, b, cap = 2) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > cap) return cap + 1;
    prev = cur;
  }
  return prev[b.length];
}

const W = { name: 10, brand: 6, category: 5, sku: 12, path: 4, desc: 1.2, tags: 3 };

/** Build the search index from catalog.json products. */
export function buildIndex(products) {
  const docs = products.map((p) => {
    const nameT = tokens(p.name);
    const brandT = tokens(p.brand);
    const catT = tokens([p.category, ...(p.path || [])].join(" "));
    const pathT = tokens((p.path || []).join(" "));
    const skuT = tokens(p.sku);
    const descT = new Set(tokens((p.description || "").slice(0, 600)));
    const nameSet = new Set(nameT);
    return {
      p,
      nameT, brandT, catT, pathT, skuT, descT, nameSet,
      hay: normalize([p.name, p.brand, p.category, (p.path || []).join(" "), p.sku].join(" ")),
      popular: (p.stock ? 2 : 0) + (p.related && p.related.length ? 1 : 0),
    };
  });
  // token → doc ids (for candidate pruning)
  const post = new Map();
  docs.forEach((d, id) => {
    const all = new Set([...d.nameT, ...d.brandT, ...d.catT, ...d.pathT, ...d.skuT]);
    all.forEach((tok) => {
      if (!post.has(tok)) post.set(tok, new Set());
      post.get(tok).add(id);
      // prefix postings: first 3 chars bucket
      const pre = tok.slice(0, 3);
      if (pre.length === 3) {
        if (!post.has("#" + pre)) post.set("#" + pre, new Set());
        post.get("#" + pre).add(id);
      }
    });
  });
  return { docs, post };
}

function scoreDoc(d, qTokens, rawQ) {
  let score = 0;
  const matched = new Set();
  for (const qt of qTokens) {
    let best = 0;
    // exact field matches
    if (d.skuT.includes(qt)) best = Math.max(best, W.sku * 2);
    if (d.nameSet.has(qt)) best = Math.max(best, W.name);
    else if (d.nameT.some((w) => w.startsWith(qt) && qt.length >= 2)) best = Math.max(best, W.name * 0.75);
    if (d.brandT.some((w) => w === qt || w.startsWith(qt))) best = Math.max(best, W.brand);
    if (d.catT.some((w) => w === qt || w.startsWith(qt))) best = Math.max(best, W.category);
    if (d.pathT.some((w) => w === qt)) best = Math.max(best, W.path);
    if (best === 0 && qt.length >= 4) {
      // fuzzy: typo tolerance on name/brand/category
      const cands = [...d.nameT, ...d.brandT, ...d.catT];
      for (const w of cands) {
        if (editDistance(qt, w, qt.length > 6 ? 2 : 1) <= (qt.length > 6 ? 2 : 1)) {
          best = Math.max(best, W.name * 0.55);
          break;
        }
      }
      if (best === 0 && d.descT.has(qt)) best = W.desc;
    }
    if (best > 0) { score += best; matched.add(qt); }
    else if (d.descT.has(qt)) { score += W.desc; matched.add(qt); }
  }
  if (score === 0) return 0;
  // coverage bonus: matching most of the query matters
  score *= 0.55 + 0.45 * (matched.size / qTokens.length);
  // phrase bonus
  if (qTokens.length > 1 && d.hay.includes(normalize(rawQ))) score *= 1.35;
  return score + d.popular * 0.4;
}

/**
 * Search the catalog.
 * @param {object} index   from buildIndex()
 * @param {string} query
 * @param {object} opts    {category, categoryTree, brand, stockOnly, sort, limit}
 * @returns {Array<{product, score}>}
 */
export function search(index, query, opts = {}) {
  const { category = "", brand = "", stockOnly = false, sort = "featured", limit = 60 } = opts;
  const qTokens = tokens(query);
  const pass = (p) =>
    (!category || p.categorySlug === category || (p.pathSlugs || []).includes(category)) &&
    (!brand || p.brand === brand) &&
    (!stockOnly || p.stock);

  if (!qTokens.length) {
    let all = index.docs.map((d) => d.p).filter(pass);
    all = sortList(all, sort);
    return all.slice(0, limit).map((p) => ({ product: p, score: 0 }));
  }

  // candidate pruning via postings, fallback = full scan (catalog is small)
  let candidates = null;
  for (const qt of qTokens) {
    const ids = new Set();
    const exact = index.post.get(qt);
    if (exact) exact.forEach((i) => ids.add(i));
    const pre = index.post.get("#" + qt.slice(0, 3));
    if (pre && qt.length >= 3) pre.forEach((i) => ids.add(i));
    if (ids.size) candidates = candidates ? candidates.filter((i) => ids.has(i)) : [...ids];
  }
  if (!candidates) candidates = index.docs.map((_, i) => i);

  const out = [];
  for (const i of candidates) {
    const d = index.docs[i];
    if (!pass(d.p)) continue;
    const s = scoreDoc(d, qTokens, query);
    if (s > 0) out.push({ product: d.p, score: s });
  }
  out.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  return out.slice(0, limit);
}

export function sortList(list, sort) {
  const l = [...list];
  if (sort === "name") l.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  else if (sort === "nameDesc") l.sort((a, b) => b.name.localeCompare(a.name, "fr"));
  else if (sort === "stock") l.sort((a, b) => (b.stock ? 1 : 0) - (a.stock ? 1 : 0) || a.name.localeCompare(b.name, "fr"));
  else l.sort((a, b) => (a.rank ?? 3) - (b.rank ?? 3) || (b.stock ? 1 : 0) - (a.stock ? 1 : 0) || (b.related?.length || 0) - (a.related?.length || 0) || a.name.localeCompare(b.name, "fr"));
  return l;
}

/** Instant-search dropdown rows: products + matching categories + brands. */
export function suggest(index, catalog, query, limit = 8) {
  const rows = [];
  const q = normalize(query);
  if (q.length < 2) return rows;
  const prods = search(index, query, { limit }).map((r) => ({ type: "product", product: r.product, score: r.score }));
  rows.push(...prods);
  if (rows.length < limit) {
    const cats = catalog.categories
      .filter((c) => normalize(c.name).includes(q))
      .slice(0, limit - rows.length)
      .map((c) => ({ type: "category", category: c, score: 5 }));
    rows.push(...cats);
  }
  if (rows.length < limit) {
    const brs = catalog.brands
      .filter((b) => normalize(b.name).includes(q))
      .slice(0, limit - rows.length)
      .map((b) => ({ type: "brand", brand: b, score: 4 }));
    rows.push(...brs);
  }
  rows.sort((a, b) => (b.score || 0) - (a.score || 0));
  return rows.slice(0, limit);
}

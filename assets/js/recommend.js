/* ============================================================
   recommend.js — "propose the product the customer is looking for"

   Signals (all local, from history.js):
     · viewed products            → category / brand affinity
     · WhatsApp clicks (intent)   → 2.5× weight of a view
     · recent searches            → pulled through the search index
   Weights decay exponentially (half-life 7 days), so the profile
   always reflects what the visitor wants *now*.

   score(p) = Σ categoryAffinity(path) · 0.65
            + Σ brandAffinity        · 0.30
            + co-viewed-with-recent  · 1.5
            + stock base             · 0.5
            − already-seen penalty   · 1.2
   ============================================================ */
import { CONFIG } from "./config.js";
import { getHistory } from "./history.js";
import { normalize, search as runSearch } from "./search.js";

const HALF_LIFE_DAYS = 7;

function decay(ts) {
  const ageDays = (Date.now() - ts) / 86400000;
  return Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
}

/** Build the visitor profile: category & brand affinity maps. */
export function buildProfile(catalog, index) {
  const hist = getHistory();
  const bySlug = catalog.bySlug;
  const cat = new Map();
  const brand = new Map();
  const seen = new Set();

  const bump = (map, key, w) => {
    if (!key) return;
    map.set(key, (map.get(key) || 0) + w);
  };

  for (const v of hist.views) {
    const p = bySlug.get(v.slug);
    if (!p) continue;
    seen.add(v.slug);
    const w = decay(v.ts);
    bump(cat, p.categorySlug, w);
    (p.pathSlugs || []).forEach((s, i) => bump(cat, s, w * (0.5 - i * 0.08)));
    bump(brand, p.brand, w * 0.5);
  }
  for (const v of hist.wa) {                       // strong intent
    const p = bySlug.get(v.slug);
    if (!p) continue;
    seen.add(v.slug);
    const w = decay(v.ts) * 2.5;
    bump(cat, p.categorySlug, w);
    (p.pathSlugs || []).forEach((s, i) => bump(cat, s, w * (0.5 - i * 0.08)));
    bump(brand, p.brand, w * 0.8);
  }
  // searches → categories via the search index (weight 0.6)
  for (const s of hist.searches) {
    const w = decay(s.ts) * 0.6;
    for (const r of runSearch(index, s.q, { limit: 5 })) {
      bump(cat, r.product.categorySlug, w);
      bump(brand, r.product.brand, w * 0.4);
    }
  }
  return { cat, brand, seen, hasHistory: seen.size > 0 || hist.searches.length > 0, hist };
}

/** Products "often viewed together": reverse map of related links. */
function buildCoView(catalog) {
  const map = new Map();
  for (const p of catalog.products) {
    for (const r of p.related || []) {
      if (!map.has(r)) map.set(r, new Set());
      map.get(r).add(p.slug);
    }
  }
  return map;
}

let _coView = null;

/**
 * Ranked recommendations.
 * @returns [{product, score, reason:{key,ref}}]
 */
export function recommend(catalog, index, opts = {}) {
  const { limit = CONFIG.RECOMMEND_LIMIT, exclude = [], coldStart = true } = opts;
  const profile = buildProfile(catalog, index);
  if (!_coView) _coView = buildCoView(catalog);
  const excl = new Set(exclude);
  const out = [];

  for (const p of catalog.products) {
    if (excl.has(p.slug)) continue;
    let score = 0;
    let reason = null;

    for (const [slug, w] of profile.cat) {
      if (!slug) continue;
      if (p.categorySlug === slug) score += w * 0.65;
      else if ((p.pathSlugs || []).includes(slug)) score += w * 0.45;
    }
    if (p.brand && profile.brand.has(p.brand)) {
      score += profile.brand.get(p.brand) * 0.30;
      if (!reason) reason = { key: "rec.brand", ref: p.brand };
    }
    // co-viewed with anything recently seen
    const co = _coView.get(p.slug);
    if (co) {
      for (const s of profile.seen) {
        if (co.has(s)) {
          score += 1.5;
          const ref = catalog.bySlug.get(s);
          if (ref && !reason) reason = { key: "rec.viewed", ref: ref.name };
          break;
        }
      }
    }
    if (p.stock) score += 0.5;
    if (profile.seen.has(p.slug)) score -= 1.2;

    if (score > 0) {
      if (!reason) reason = { key: "rec.trending", ref: "" };
      out.push({ product: p, score, reason });
    } else if (coldStart) {
      // no profile yet → curated cold start: in-stock + well-linked
      const cold = (p.stock ? 1 : 0) + Math.min(3, (p.related || []).length) * 0.3;
      if (cold > 0.9) out.push({ product: p, score: cold * 0.1, reason: { key: "rec.pick", ref: "" } });
    }
  }

  out.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  return out.slice(0, limit);
}

/* ------------------------------------------------------------
   finder — guided questionnaire → ranked selection
   Each answer maps to category-slug prefixes; products score
   +2 per matching answer set, +1 if in stock, +0.5 premium
   brand when "premium" requested.
   ------------------------------------------------------------ */
export const FINDER = [
  {
    key: "f.q1", options: [
      { key: "f.a1_1", cats: ["produit-led", "eclairage", "supports-rigides", "panneaux-composites", "neon-led"] },
      { key: "f.a1_2", cats: ["supports-souples", "baches-supports", "consommables-d-impression"] },
      { key: "f.a1_3", cats: ["support-souple-adhesifs", "vinyle", "materiaux-pour-lettres", "support-rigide-lettres", "adhesif"] },
      { key: "f.a1_4", cats: ["support-plv"] },
      { key: "f.a1_5", cats: ["produit-led", "eclairage", "neon-led", "rubans-led"] },
      { key: "f.a1_6", cats: ["colles", "consommables", "outillages", "outillage", "equipements"] },
    ],
  },
  {
    key: "f.q2", options: [
      { key: "f.a2_1", cats: ["supports-souples", "adhesif", "vinyle", "flex"] },
      { key: "f.a2_2", cats: ["supports-rigides", "panneaux-composites", "plexiglas", "pvc"] },
      { key: "f.a2_3", cats: ["textile", "tissu", "drapeau", "canvas"] },
      { key: "f.a2_4", cats: [] },
    ],
  },
  {
    key: "f.q3", options: [
      { key: "f.a3_1", cats: [] }, { key: "f.a3_2", cats: [] }, { key: "f.a3_3", cats: [] },
    ],
  },
  {
    key: "f.q4", options: [
      { key: "f.a4_1", cats: [], premium: false },
      { key: "f.a4_2", cats: [], premium: true },
      { key: "f.a4_3", cats: [], premium: null },
    ],
  },
];

const PREMIUM_BRANDS = ["ORACAL", "ORAJET", "3M", "VECTOR", "TEC7", "SOUDAL", "DEN-BRAVEN", "LUNIX", "MADREPERLA"];

export function finderRecommend(catalog, answers, limit = 12) {
  // answers: array of option indexes per question (or null)
  const sets = [];
  let premium = null;
  answers.forEach((optIdx, qi) => {
    const opt = FINDER[qi]?.options[optIdx];
    if (!opt) return;
    if (opt.cats.length) sets.push(opt.cats);
    if (opt.premium !== undefined && opt.premium !== null) premium = opt.premium;
  });

  const match = (p) => {
    const hay = [p.categorySlug, ...(p.pathSlugs || [])];
    return sets.some((set) => set.some((pre) => hay.some((h) => h.startsWith(pre) || h.includes(pre))));
  };

  const out = [];
  for (const p of catalog.products) {
    let hits = 0;
    const hay = [p.categorySlug, ...(p.pathSlugs || [])];
    for (const set of sets) {
      if (set.some((pre) => hay.some((h) => h.startsWith(pre) || h.includes(pre)))) hits++;
    }
    if (sets.length && hits === 0) continue;
    let score = hits * 2 + (p.stock ? 1 : 0);
    if (premium === true && PREMIUM_BRANDS.includes((p.brand || "").toUpperCase())) score += 1.5;
    if (premium === false && PREMIUM_BRANDS.includes((p.brand || "").toUpperCase())) score -= 0.5;
    out.push({ product: p, score, hits });
  }
  out.sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  return out.slice(0, limit);
}

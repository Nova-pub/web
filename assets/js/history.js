/* ============================================================
   history.js — what the visitor looked at / asked about.
   Stored locally (localStorage), never sent anywhere. Feeds
   the recommendation engine.
   ============================================================ */
import { CONFIG } from "./config.js";

const KEY = "mb_history_v1";
const MAX = 80;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { views: [], wa: [], searches: [] };
  } catch {
    return { views: [], wa: [], searches: [] };
  }
}
function save(h) {
  try { localStorage.setItem(KEY, JSON.stringify(h)); } catch { /* private mode */ }
}
function push(list, slug, cap) {
  const now = Date.now();
  const out = list.filter((x) => x.slug !== slug);
  out.unshift({ slug, ts: now });
  return out.slice(0, cap);
}

export function trackView(slug) {
  if (!slug) return;
  const h = load();
  h.views = push(h.views, slug, CONFIG.RECENT_VIEWS);
  save(h);
}

/** A WhatsApp click is a strong purchase intent signal. */
export function trackWa(slug) {
  if (!slug) return;
  const h = load();
  h.wa = push(h.wa, slug, 24);
  save(h);
}

export function trackSearch(q) {
  if (!q || q.trim().length < 3) return;
  const h = load();
  const key = q.trim().toLowerCase();
  h.searches = h.searches.filter((s) => s.q !== key);
  h.searches.unshift({ q: key, ts: Date.now() });
  h.searches = h.searches.slice(0, 20);
  save(h);
}

export function getHistory() {
  const h = load();
  return {
    views: h.views || [],
    wa: h.wa || [],
    searches: h.searches || [],
    recentSlugs: (h.views || []).map((v) => v.slug),
  };
}

export function clearHistory() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

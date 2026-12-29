/* ============================================================
   cart.js — the "devis cart": a localStorage selection of
   products the visitor wants priced together.
   Storage: localStorage["np_cart"] = {
     lineKey: { slug, qty, color?, colorBg?, options? }, …
   }
   Legacy { slug: qty } and Round-6 { slug, qty, color, colorBg }
   entries are migrated transparently on read.
   No backend, no payments — the cart only feeds WhatsApp /
   the quote form (AGENTS §5).
   ============================================================ */

const KEY = "np_cart";
const EVT = "np-cart-change";
const MAX_QTY = 999;

function clampQty(n) {
  const v = Math.floor(Number(n) || 0);
  return Math.max(0, Math.min(MAX_QTY, v));
}

function cleanOptions(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const label = String(k || "").trim();
    const val = String(v ?? "").trim();
    if (label && val) out[label] = val;
  }
  return out;
}

export function makeLineKey(slug, color = "", options = {}) {
  const parts = [String(slug || "").trim()];
  const c = String(color || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (c) parts.push(`color=${c}`);
  const opts = cleanOptions(options);
  for (const k of Object.keys(opts).sort((a, b) => a.localeCompare(b))) {
    parts.push(`${k.toLowerCase()}=${opts[k].toLowerCase().replace(/\s+/g, " ")}`);
  }
  return parts.join("::");
}

function normalizeEntry(key, val) {
  if (typeof val === "number") {
    const qty = clampQty(val);
    return qty > 0 ? { slug: key, qty, color: "", colorBg: "", options: {} } : null;
  }
  if (val && typeof val === "object" && val.slug) {
    const qty = clampQty(val.qty);
    if (qty <= 0) return null;
    return {
      slug: String(val.slug),
      qty,
      color: String(val.color || "").trim(),
      colorBg: String(val.colorBg || "").trim(),
      options: cleanOptions(val.options),
    };
  }
  return null;
}

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      const e = normalizeEntry(k, v);
      if (e) out[makeLineKey(e.slug, e.color, e.options)] = e;
    }
    return out;
  } catch { return {}; }
}

function write(cart) {
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(EVT));
}

/** { lineKey: { slug, qty, color, colorBg, options } } */
export function getCart() { return read(); }

/** Array of line items: [{ key, slug, qty, color, colorBg, options }, …] */
export function getCartLines() {
  return Object.entries(read()).map(([key, e]) => ({ key, ...e }));
}

/** True if any line in the cart matches this product slug. */
export function hasSlugInCart(slug) {
  return Object.values(read()).some((e) => e.slug === slug);
}

/** Total quantity in the cart for a given product slug (across variants). */
export function slugCartQty(slug) {
  return Object.values(read())
    .filter((e) => e.slug === slug)
    .reduce((n, e) => n + e.qty, 0);
}

/** Number of distinct lines (badge count). */
export function cartCount() { return Object.keys(read()).length; }

/** Total quantity of all lines. */
export function cartTotalQty() {
  return Object.values(read()).reduce((n, e) => n + (e.qty || 0), 0);
}

/** Add qty (default 1) with optional { color, colorBg, options }. Returns new qty for that line. */
export function addToCart(slug, qty = 1, opts = {}) {
  const cart = read();
  const color = String(opts.color || "").trim();
  const colorBg = String(opts.colorBg || "").trim();
  const options = cleanOptions(opts.options);
  const add = Math.max(1, clampQty(qty));
  const key = makeLineKey(slug, color, options);
  const prev = cart[key];
  const nextQty = clampQty((prev ? prev.qty : 0) + add);
  cart[key] = {
    slug,
    qty: nextQty,
    color: color || (prev ? prev.color : ""),
    colorBg: colorBg || (prev ? prev.colorBg : ""),
    options: Object.keys(options).length ? options : (prev ? prev.options : {}),
  };
  write(cart);
  return nextQty;
}

/** Set an explicit qty for a line key (0 removes the line). */
export function setQty(lineKey, qty) {
  const cart = read();
  if (!cart[lineKey]) return;
  const q = clampQty(qty);
  if (q <= 0) delete cart[lineKey];
  else cart[lineKey] = { ...cart[lineKey], qty: q };
  write(cart);
}

export function removeFromCart(lineKey) {
  const cart = read();
  delete cart[lineKey];
  write(cart);
}

export function clearCart() { write({}); }

/** Subscribe to cart changes (same tab). Returns an unsubscribe fn. */
export function onCartChange(cb) {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
}

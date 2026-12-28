/* ============================================================
   cart.js — the "devis cart": a localStorage selection of
   products the visitor wants priced together.
   Storage: localStorage["np_cart"] = { slug: qty, … }
   No backend, no payments — the cart only feeds WhatsApp /
   the quote form (AGENTS §5).
   ============================================================ */

const KEY = "np_cart";
const EVT = "np-cart-change";

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch { return {}; }
}

function write(cart) {
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent(EVT));
}

/** { slug: qty } */
export function getCart() { return read(); }

/** Number of distinct lines (badge count). */
export function cartCount() { return Object.keys(read()).length; }

/** Total quantity of all lines. */
export function cartTotalQty() {
  return Object.values(read()).reduce((n, q) => n + (q || 0), 0);
}

/** Add qty (default 1). Returns the new qty for that slug. */
export function addToCart(slug, qty = 1) {
  const cart = read();
  cart[slug] = Math.min(99, (cart[slug] || 0) + qty);
  write(cart);
  return cart[slug];
}

/** Set an explicit qty (0 removes the line). */
export function setQty(slug, qty) {
  const cart = read();
  if (qty <= 0) delete cart[slug];
  else cart[slug] = Math.min(99, qty);
  write(cart);
}

export function removeFromCart(slug) {
  const cart = read();
  delete cart[slug];
  write(cart);
}

export function clearCart() { write({}); }

/** Subscribe to cart changes (same tab). Returns an unsubscribe fn. */
export function onCartChange(cb) {
  window.addEventListener(EVT, cb);
  return () => window.removeEventListener(EVT, cb);
}

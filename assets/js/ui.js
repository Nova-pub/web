/* ============================================================
   ui.js — shared chrome: header (mega menu + instant search),
   footer, product cards, breadcrumbs, accordion, toast.
   Everything renders from the synced catalog, so structure is
   always consistent across pages and languages.
   ============================================================ */
import { CONFIG } from "./config.js";
import { t, isAr, setLocale, applyI18n, LOCALE, CATEGORY_AR } from "./i18n.js";
import { getCatalog, getFullCatalog, imgUrl, getContent } from "./api.js";
import { suggest } from "./search.js";
import { bindWa, openWa, msgGeneral, waLink, msgCart } from "./whatsapp.js";
import { getCart, getCartLines, hasSlugInCart, cartCount, addToCart, setQty, removeFromCart, clearCart, onCartChange } from "./cart.js";
import { getColorSwatches, getRequiredGroups, cleanSku } from "./swatches.js";
export { bindWa };   // re-export so pages can import it from either module
export { t } from "./i18n.js";
import { trackSearch } from "./history.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------------------------------------------------------------- header */

function logoMark() {
  return `<span class="logo-mark" aria-hidden="true">${LOGO_SVG}</span>`;
}

/* Custom NOVAPUB mark — folded geometric ribbon N + print crop mark.
   Same artwork is used in favicon.svg, so header and tab match. */
export const LOGO_SVG = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect width="64" height="64" rx="15" fill="#12141a"/>
  <path d="M16 49V15h9.5v34z" fill="#f7f4ee"/>
  <path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/>
  <path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/>
  <path d="M37.8 49 48 49v-9.6z" fill="#ef8c00"/>
  <path d="M16 15h10.2L29 20.5 25.5 29z" fill="#ffb84d"/>
  <rect x="49" y="8" width="7" height="2" rx="1" fill="#ff9f1c"/>
  <rect x="54" y="8" width="2" height="7" rx="1" fill="#ff9f1c"/>
</svg>`;

function brandWord() {
  const n = CONFIG.BRAND.name;
  if (n.length > 4 && n.toUpperCase() === "NOVAPUB") return `NOVA<em>PUB</em>`;
  return esc(n);
}

function navLink(href, key, page, extra = "") {
  const active = document.body.dataset.page === page ? " is-active" : "";
  return `<a class="nav-link${active}" href="${href}" ${extra}>${t(key)}</a>`;
}

/* ---------------------------------------------------------------- icons
   Inline SVG icon set (AGENTS §3: no pictographic emoji anywhere).
   Stroke inherits currentColor so icons adapt to their context. */

const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  chat: svg(`<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H9l-5 4v-4.9A8.5 8.5 0 1 1 21 11.5z"/>`),
  tag: svg(`<path d="M20.6 13.4 12 22l-9-9V4h9z"/><circle cx="7.5" cy="7.5" r="1.4"/>`),
  truck: svg(`<path d="M3 6.5h11v10H3z"/><path d="M14 10h3.6l3.4 3.4v3.1h-7z"/><circle cx="7" cy="18.4" r="1.9"/><circle cx="17.5" cy="18.4" r="1.9"/>`),
  bolt: svg(`<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>`),
  clock: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3.4 2.1"/>`),
  folder: svg(`<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`),
  link: svg(`<path d="M10 14a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 4.9L11.5 6.4"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 19.1l1.5-1.5"/>`),
  share: svg(`<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.8 7.3-4.2M8.4 13.2l7.3 4.2"/>`),
  refresh: svg(`<path d="M21 12a9 9 0 1 1-2.7-6.4"/><path d="M21 4v5h-5"/>`),
  check: svg(`<path d="m4 12.6 5.2 5.2L20 6.6"/>`),
  doc: svg(`<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h5"/>`),
  help: svg(`<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.6 2.6 0 1 1 3.5 2.5c-.8.4-1.1 1-1.1 1.9"/><path d="M12 16.7h.01"/>`),
  mail: svg(`<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.6 7 8.4 6 8.4-6"/>`),
  instagram: svg(`<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8h.01"/>`),
  search: svg(`<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>`),
  cart: svg(`<path d="M3 4h2.6l2.3 11h10l2.3-8H7"/><circle cx="9.5" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>`),
  cartPlus: svg(`<path d="M3 4h2.6l2.3 11h10l2.3-8H7"/><circle cx="9.5" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/><path d="M13 8.5v5M10.5 11h5"/>`),
  plus: svg(`<path d="M12 5v14M5 12h14"/>`),
  image: svg(`<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="m5 17 4.5-4.5L14 17l3-3 2 2"/>`),
  ruler: svg(`<path d="m3 16 13-13 5 5L8 21z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2"/>`),
  target: svg(`<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.4"/><path d="M12 12h.01"/>`),
  gem: svg(`<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3 7.5 9 12 21M15 3l1.5 6L12 21"/>`),
  megaphone: svg(`<path d="M12 12h.01"/><path d="M8.6 8.6a5 5 0 0 0 0 6.8M15.4 8.6a5 5 0 0 1 0 6.8M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>`),
  flask: svg(`<path d="M9 3h6M10 3v6l-5.4 8.8A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-3.2L14 9V3"/><path d="M7.6 15h8.8"/>`),
  timer: svg(`<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.4 1.4M9.5 2.5h5"/>`),
  cog: svg(`<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.2 2.2M16.3 16.3l2.2 2.2M18.5 5.5l-2.2 2.2M7.7 16.3l-2.2 2.2"/>`),
  brick: svg(`<rect x="3.5" y="6" width="17" height="5" rx="1"/><rect x="3.5" y="13" width="17" height="5" rx="1"/><path d="M12 6v5M8 13v5M16 13v5"/>`),
  palette: svg(`<path d="M12 21a9 9 0 1 1 9-9c0 2-1.5 3-3 3h-2a2.5 2.5 0 0 0-2 4c.5.8 0 2-2 2z"/><path d="M7.6 11.6h.01M10.4 7.4h.01M15 7.8h.01"/>`),
  bottle: svg(`<path d="M10 3h4v3l2 3v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3z"/><path d="M8 13h8"/>`),
  puzzle: svg(`<path d="M10 4.5a2 2 0 1 1 4 0H18v4a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H6v-4a2 2 0 1 0 0-4v-4h4z"/>`),
  receipt: svg(`<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>`),
  phone: svg(`<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>`),
  download: svg(`<path d="M12 4v11m0 0 4-4m-4 4-4-4"/><path d="M5 20h14"/>`),
  external: svg(`<path d="M8 16 16 8M9.5 8H16v6.5"/>`),
  percent: svg(`<path d="M19 5 5 19"/><circle cx="7.6" cy="7.6" r="2.4"/><circle cx="16.4" cy="16.4" r="2.4"/>`),
  sliders: svg(`<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>`),
  close: svg(`<path d="M6 6l12 12M18 6 6 18"/>`),
  expand: svg(`<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>`),
  send: svg(`<path d="M21 3 3 10.5l7 3 3 7z"/><path d="m10 13.5 11-10.5"/>`),
};

/** Image fallback used by inline onerror handlers (safe for HTML attrs). */
if (typeof window !== "undefined") {
  window.__icoFail = (img, html) => { if (img?.parentElement) img.parentElement.innerHTML = html || ""; };
}

/** Inline icon markup: <span class="ico">…svg…</span> (sized by CSS .ico svg). */
export function icon(name) {
  return `<span class="ico">${ICONS[name] || ""}</span>`;
}

export async function mountHeader() {
  /* Paint the chrome immediately (static shell); the catalog-dependent
     mega menu / category accordion fill in as soon as the data is ready.
     Waiting for the 450 KB catalog before showing the header delayed the
     nav and shifted the whole page down. */
  const catalogPromise = getCatalog();
  let catalog = null;

  const mega = `
    <div class="mega" id="mega" hidden>
      <div class="container mega-grid" id="megaGrid"></div>
    </div>`;

  const el = document.getElementById("site-header");
  if (!el) return;
  el.innerHTML = `
  <a class="skip-link" href="#main">${t("nav.home")}</a>
  <header class="site-header">
    <div class="topbar">
      <div class="container topbar-in">
        <span class="topbar-item">${icon("tag")} ${t("top.phone")}</span>
        <span class="topbar-item topbar-hide-sm">${icon("truck")} ${t("top.delivery")}</span>
        <span class="topbar-item topbar-hide-sm">${icon("bolt")} ${t("top.quote48")}</span>
        <span class="topbar-item topbar-hide-md">${icon("clock")} ${t("top.hours")}</span>
        <a class="topbar-item topbar-wa" href="${waLink(msgGeneral(""))}" target="_blank" rel="noopener">${icon("chat")} <bdi dir="ltr">${CONFIG.WHATSAPP_DISPLAY}</bdi></a>
      </div>
    </div>
    <div class="nav-bar">
      <div class="container nav-in">
        <button class="burger" id="burger" aria-label="${t("u.openMenu")}" aria-expanded="false">
          <span></span><span></span><span></span>
        </button>
        <a class="logo" href="index.html">
          ${logoMark()}
          <span class="logo-txt">
            <strong>${brandWord()}</strong>
            <small>${t("ftr.reseller")}</small>
          </span>
        </a>
        <nav class="main-nav" aria-label="Menu">
          ${navLink("index.html", "nav.home", "home")}
          <a class="nav-link nav-sale" href="index.html#offers">${t("nav.sales")}</a>
          <button class="nav-link nav-cat-btn" id="catBtn" aria-expanded="false" aria-controls="mega">
            ${t("nav.categories")} <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          ${navLink("products.html", "nav.products", "products")}
          ${navLink("finder.html", "nav.finder", "finder")}
          ${navLink("catalogues.html", "nav.catalogues", "catalogues")}
          ${navLink("faq.html", "nav.faq", "faq")}
        </nav>
        <div class="nav-actions">
          <button class="icon-btn lang-btn" id="langToggle" type="button" aria-label="${t("u.langCode")} — ${t("u.langSwitch")}" title="${t("u.langSwitch")}">${t("u.langCode")}</button>
          <button class="icon-btn cart-btn" id="cartBtn" aria-label="${t("cart.title")}" aria-expanded="false" aria-controls="cartDrawer">
            ${icon("cart")}<span class="cart-badge" id="cartBadge" hidden>0</span>
          </button>
          <button class="icon-btn" id="searchBtn" aria-label="${t("search.placeholder")}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          </button>
          <a class="btn btn-wa btn-sm" href="${waLink(msgGeneral(""))}" target="_blank" rel="noopener" data-wa="general" data-source="header" aria-label="${t("u.whatsapp")}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.13c-.25.7-1.44 1.33-1.99 1.41-.53.08-1.19.11-1.92-.12-.44-.14-1.01-.33-1.74-.64-3.08-1.33-5.09-4.44-5.24-4.64-.16-.2-1.27-1.69-1.27-3.22 0-1.53.8-2.28 1.09-2.59.29-.31.63-.38.84-.38h.6c.19 0 .46-.07.72.55.27.64.91 2.22.99 2.38.08.16.13.35.03.55-.11.21-.16.34-.31.52-.16.18-.33.4-.47.53-.16.16-.32.33-.14.63.18.31.81 1.34 1.74 2.17 1.19 1.07 2.2 1.4 2.51 1.56.31.16.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.42-.26.7-.15.29.11 1.81.86 2.12 1.01.31.16.52.23.6.36.07.13.07.76-.18 1.46z"/></svg>
            <span class="btn-wa-txt">${t("u.whatsapp")}</span>
          </a>
        </div>
      </div>
      ${mega}
      <div class="search-panel" id="searchPanel" hidden>
        <div class="container search-in">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="searchInput" autocomplete="off" placeholder="${t("search.placeholder")}" aria-label="${t("search.placeholder")}">
          <button class="icon-btn" id="searchClose" aria-label="${t("nav.close")}">✕</button>
          <div class="search-drop" id="searchDrop" hidden></div>
        </div>
      </div>
    </div>
    <div class="drawer" id="drawer" hidden>
      <div class="drawer-panel">
        <div class="drawer-head">
          <span class="logo">${logoMark()} <strong>${brandWord()}</strong></span>
          <button class="icon-btn" id="drawerClose" aria-label="${t("nav.close")}">✕</button>
        </div>
        <nav class="drawer-nav">
          ${navLink("index.html", "nav.home", "home")}
          ${navLink("products.html", "nav.products", "products")}
          <a class="nav-link nav-sale" href="index.html#offers">${t("nav.sales")}</a>
          ${navLink("finder.html", "nav.finder", "finder")}
          ${navLink("catalogues.html", "nav.catalogues", "catalogues")}
          ${navLink("tendances.html", "nav.trends", "trends")}
          ${navLink("faq.html", "nav.faq", "faq")}
          ${navLink("about.html", "nav.about", "about")}
          ${navLink("contact.html", "nav.contact", "contact")}
          ${navLink("quote.html", "nav.quote", "quote")}
        </nav>
        <div class="drawer-cats" id="drawerCats"></div>
        <a class="btn btn-wa btn-block" href="${waLink(msgGeneral(""))}" target="_blank" rel="noopener" data-wa="general" data-source="drawer">${icon("chat")} ${t("c.waCta")}</a>
      </div>
      <div class="drawer-scrim" id="drawerScrim"></div>
    </div>
    <div class="cart-drawer" id="cartDrawer" hidden>
      <div class="cart-panel" role="dialog" aria-label="${t("cart.title")}">
        <div class="cart-head">
          <strong>${icon("cart")} ${t("cart.title")} <span class="cart-count" id="cartCount"></span></strong>
          <button class="icon-btn" id="cartClose" aria-label="${t("nav.close")}">✕</button>
        </div>
        <div class="cart-body" id="cartBody"></div>
        <div class="cart-foot" id="cartFoot" hidden>
          <a class="btn btn-wa btn-block" id="cartWa" href="#" target="_blank" rel="noopener" data-wa="cart" data-source="cart">${icon("chat")} ${t("cart.sendWa")}</a>
          <a class="btn btn-ghost btn-block" id="cartQuote" href="quote.html">${t("cart.toQuote")}</a>
          <button class="cart-clear" id="cartClear">${t("cart.clear")}</button>
        </div>
      </div>
      <div class="cart-scrim" id="cartScrim"></div>
    </div>
  </header>`;

  applyI18n(el);

  /* Fill the catalog-driven menus without blocking the first paint. */
  catalogPromise.then((c) => {
    catalog = c;
    const roots = c.roots;
    const megaGrid = el.querySelector("#megaGrid");
    if (megaGrid) {
      megaGrid.innerHTML = roots.map((cat) => `
        <div class="mega-col">
          <a class="mega-title" href="category.html?slug=${encodeURIComponent(cat.slug)}">${esc(catName(cat))}</a>
          <ul class="mega-list">
            ${(c.children.get(cat.slug) || []).slice(0, 7).map((sub) =>
              `<li><a href="category.html?slug=${encodeURIComponent(sub.slug)}">${esc(sub.name)}</a></li>`).join("")}
          </ul>
        </div>`).join("") + `
        <div class="mega-col mega-all">
          <a class="btn btn-primary" href="products.html">${t("nav.allCategories")} <span class="dir-arrow" aria-hidden="true">→</span></a>
          <a class="btn btn-ghost" href="finder.html">${t("nav.finder")}</a>
        </div>`;
    }
    const drawerCats = el.querySelector("#drawerCats");
    if (drawerCats) {
      drawerCats.innerHTML = roots.map((cat) => `
        <details class="drawer-cat">
          <summary>${esc(catName(cat))}</summary>
          <div class="drawer-cat-list">
            <a href="category.html?slug=${encodeURIComponent(cat.slug)}">${t("cat.allProducts")} — ${esc(catName(cat))}</a>
            ${(c.children.get(cat.slug) || []).slice(0, 8).map((sub) =>
              `<a href="category.html?slug=${encodeURIComponent(sub.slug)}">${esc(sub.name)}</a>`).join("")}
          </div>
        </details>`).join("");
    }
  }).catch((err) => console.error("header menu failed:", err));

  /* --- compact language toggle (persists in localStorage["np_lang"]) --- */
  el.querySelector("#langToggle")?.addEventListener("click", () => {
    setLocale(isAr() ? "fr" : "ar");
  });

  /* --- behaviours --- */
  const megaEl = el.querySelector("#mega");
  const catBtn = el.querySelector("#catBtn");
  const headerEl = el.querySelector(".site-header");
  const openMega = (v) => {
    megaEl.hidden = !v;
    catBtn.setAttribute("aria-expanded", String(v));
    /* .mega-open grows an invisible 10px bridge under the header so the gap
       outside the header box doesn't count as "left the header" (R4.3) */
    headerEl.classList.toggle("mega-open", v);
  };
  catBtn.addEventListener("click", () => openMega(megaEl.hidden));
  /* close when the pointer really leaves the header — NOT on .nav-bar: the
     panel sits ~10px below the nav bar, so leaving the bar fired mouseleave
     while the cursor was still travelling towards an item (R4.3) */
  headerEl.addEventListener("mouseleave", () => openMega(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") openMega(false); });

  const drawer = el.querySelector("#drawer");
  const burger = el.querySelector("#burger");
  const setDrawer = (v) => {
    drawer.hidden = !v;
    burger.setAttribute("aria-expanded", String(v));
    document.body.classList.toggle("no-scroll", v);
  };
  burger.addEventListener("click", () => setDrawer(drawer.hidden));
  el.querySelector("#drawerClose").addEventListener("click", () => setDrawer(false));
  el.querySelector("#drawerScrim").addEventListener("click", () => setDrawer(false));

  /* --- instant search --- */
  const panel = el.querySelector("#searchPanel");
  const input = el.querySelector("#searchInput");
  const drop = el.querySelector("#searchDrop");
  const openSearch = (v) => {
    panel.hidden = !v;
    if (v) setTimeout(() => input.focus(), 30);
    else { drop.hidden = true; input.value = ""; }
  };
  el.querySelector("#searchBtn").addEventListener("click", () => openSearch(panel.hidden));
  el.querySelector("#searchClose").addEventListener("click", () => openSearch(false));

  let idx = null, idxCat = null;
  const getIndex = async () => {
    if (!idx) {
      const { buildIndex } = await import("./search.js");
      /* search ranks descriptions too: load the full catalog on demand
         (listing pages boot from the lighter catalog.lite.json) */
      idxCat = await getFullCatalog();
      idx = buildIndex(idxCat.products);
    }
    return idx;
  };
  const renderDrop = async () => {
    const q = input.value.trim();
    if (q.length < 2) { drop.hidden = true; return; }
    const index = await getIndex();
    const cat = idxCat || catalog || await catalogPromise;
    const rows = suggest(index, cat, q, CONFIG.SEARCH_SUGGESTIONS);
    if (!rows.length) {
      drop.innerHTML = `<div class="search-empty">${t("search.noResult")} “${esc(q)}”</div>`;
      drop.hidden = false;
      return;
    }
    drop.innerHTML = rows.map((r) => {
      if (r.type === "product") {
        const p = r.product;
        return `<a class="search-row" href="product.html?slug=${encodeURIComponent(p.slug)}" data-track="${esc(q)}">
          <img src="${imgUrl(p.images[0], "thumb")}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
          <span class="search-row-txt"><strong>${esc(p.name)}</strong><small>${esc(p.brand || p.category)}</small></span>
          <span class="search-row-cta">${t("u.viewProduct")}</span></a>`;
      }
      if (r.type === "category") {
        return `<a class="search-row" href="category.html?slug=${encodeURIComponent(r.category.slug)}" data-track="${esc(q)}">
          <span class="search-row-ico">${icon("folder")}</span>
          <span class="search-row-txt"><strong>${esc(r.category.name)}</strong><small>${t("nav.categories")}</small></span></a>`;
      }
      return `<a class="search-row" href="products.html?brand=${encodeURIComponent(r.brand.slug)}" data-track="${esc(q)}">
        <span class="search-row-ico">${icon("tag")}</span>
        <span class="search-row-txt"><strong>${esc(r.brand.name)}</strong><small>${t("p.brand")}</small></span></a>`;
    }).join("") + `<a class="search-all" href="products.html?q=${encodeURIComponent(q)}">${t("search.viewAll")} <span class="dir-arrow" aria-hidden="true">→</span></a>`;
    drop.hidden = false;
    drop.querySelectorAll("[data-track]").forEach((a) =>
      a.addEventListener("click", () => trackSearch(a.dataset.track)));
  };
  input.addEventListener("input", renderDrop);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const q = input.value.trim();
      if (q) { trackSearch(q); location.href = `products.html?q=${encodeURIComponent(q)}`; }
    }
    if (e.key === "Escape") openSearch(false);
  });
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !el.querySelector("#searchBtn").contains(e.target)) {
      openSearch(false);
    }
  });

  /* --- sales badges (shared by every card) --- */
  loadSales().then(() => syncDevisButtons(document));

  /* --- devis cart --- */
  const cartEl = el.querySelector("#cartDrawer");
  const cartBody = el.querySelector("#cartBody");
  const cartFoot = el.querySelector("#cartFoot");
  const cartBadge = el.querySelector("#cartBadge");
  const cartBtnEl = el.querySelector("#cartBtn");
  const cartCountEl = el.querySelector("#cartCount");

  const updateBadge = () => {
    const n = cartCount();
    cartBadge.hidden = n === 0;
    cartBadge.textContent = n > 9 ? "9+" : String(n);
    cartBtnEl.classList.toggle("is-empty", n === 0);
  };

  const renderCart = async () => {
    const cat = catalog || await catalogPromise;
    const lines = getCartLines()
      .map((l) => ({ ...l, p: cat.bySlug.get(l.slug) }))
      .filter((l) => l.p);
    if (!lines.length) {
      cartBody.innerHTML = `<div class="cart-empty">
        ${icon("cart")}<p>${t("cart.empty")}</p>
        <a class="btn btn-ghost btn-sm" href="products.html">${t("nav.products")}</a></div>`;
      cartFoot.hidden = true;
      cartCountEl.textContent = "";
      return;
    }
    cartCountEl.textContent = `(${lines.length})`;
    cartBody.innerHTML = lines.map(({ key, p, qty, color, colorBg, options }) => {
      const url = `product.html?slug=${encodeURIComponent(p.slug)}${(color || Object.keys(options || {}).length) ? "#pdConfig" : ""}`;
      const img = p.images?.length ? imgUrl(p.images[0], "thumb") : "";
      const colorRow = color
        ? `<span class="cart-line-color">${colorBg ? `<i class="sw-dot" style="background:${esc(colorBg)}"></i>` : ""}<bdi>${esc(color)}</bdi></span>`
        : "";
      const optPills = Object.entries(options || {})
        .filter(([, v]) => v && String(v).trim())
        .map(([k, v]) => `<span class="cart-opt-chip"><bdi>${esc(k)}: ${esc(v)}</bdi></span>`)
        .join("");
      const metaChips = (colorRow || optPills) ? `<div class="cart-line-opts">${colorRow}${optPills}</div>` : "";
      return `<div class="cart-line" data-key="${esc(key)}" data-slug="${esc(p.slug)}">
        <a class="cart-thumb" href="${url}">${img
          ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
          : `<span class="ico">${ICONS.image || ""}</span>`}</a>
        <div class="cart-line-txt">
          <a class="cart-line-name" href="${url}">${esc(p.name)}</a>
          <small>${esc(p.brand || p.category)}</small>
          ${metaChips}
          <div class="qty-step">
            <button type="button" data-qty="-1" aria-label="−">−</button>
            <span>${qty}</span>
            <button type="button" data-qty="1" aria-label="+">+</button>
          </div>
        </div>
        <button class="cart-rm" type="button" data-rm aria-label="${t("cart.remove")}">${ICONS.close ? icon("close") : "✕"}</button>
      </div>`;
    }).join("");
    cartFoot.hidden = false;
    const wa = cartFoot.querySelector("#cartWa");
    wa.href = waLink(msgCart(lines, t("cart.title")));
  };

  const setCartOpen = (v) => {
    cartEl.hidden = !v;
    cartBtnEl.setAttribute("aria-expanded", String(v));
    document.body.classList.toggle("no-scroll", v);
    if (v) renderCart();
  };
  cartBtnEl.addEventListener("click", () => setCartOpen(cartEl.hidden));
  el.querySelector("#cartClose").addEventListener("click", () => setCartOpen(false));
  el.querySelector("#cartScrim").addEventListener("click", () => setCartOpen(false));

  cartBody.addEventListener("click", (e) => {
    const line = e.target.closest(".cart-line");
    if (!line) return;
    const key = line.dataset.key || line.dataset.slug;
    if (e.target.closest("[data-rm]")) { removeFromCart(key); return; }
    const step = e.target.closest("[data-qty]");
    if (step) {
      const next = (getCart()[key]?.qty || 0) + Number(step.dataset.qty);
      setQty(key, next);
    }
  });
  el.querySelector("#cartClear").addEventListener("click", () => clearCart());

  /* "＋ Devis" buttons — cards & rails. Products with ANY required option
     group (colors, width, length, diameter, finish, power, etc.) redirect to
     the product configurator so no incomplete item enters devis. */
  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.("[data-add-devis]");
    if (!btn) return;
    e.preventDefault();
    const slug = btn.dataset.addDevis;
    if (btn.dataset.needsOptions === "1" || btn.dataset.needsColor === "1") {
      const msgKey = btn.dataset.needsColor === "1" && btn.dataset.needsNonColor !== "1"
        ? "p.colorRequired" : "p.optionsRequired";
      toast(t(msgKey));
      location.href = `product.html?slug=${encodeURIComponent(slug)}&pickOptions=1#pdConfig`;
      return;
    }
    addToCart(slug);
    toast(t("cart.added"));
    syncDevisButtons(document);
  });

  const refreshAll = () => {
    updateBadge();
    syncDevisButtons(document);
    if (!cartEl.hidden) renderCart();
  };
  onCartChange(refreshAll);
  updateBadge();

  bindWa(el);
}

/** Reflect cart state on every "＋ Devis" button inside root. */
export function syncDevisButtons(root = document) {
  root.querySelectorAll("[data-add-devis]").forEach((b) => {
    const on = hasSlugInCart(b.dataset.addDevis);
    b.classList.toggle("is-added", on);
    if (b.dataset.needsOptions === "1" || b.dataset.needsColor === "1") return;
    const lbl = b.querySelector(".devis-label") || b.querySelector("span:last-child");
    if (lbl) {
      lbl.textContent = on ? t("p.inDevis") : t("p.addDevis");
      b.setAttribute("aria-label", lbl.textContent); // label span is hidden on phones
    }
  });
}

/** Display name for a category (Arabic top-level translation when in AR). */
export function catName(c) {
  if (isAr() && !c.parent && CATEGORY_AR[c.slug]) return CATEGORY_AR[c.slug];
  return c.name;
}

/* ---------------------------------------------------------------- footer */

export async function mountFooter() {
  const catalog = await getCatalog();
  const roots = catalog.roots;
  const synced = catalog.syncedAt ? catalog.syncedAt.slice(0, 10) : "";
  const waHref = waLink(msgGeneral("footer"));

  const el = document.getElementById("site-footer");
  if (!el) return;
  el.innerHTML = `
  <footer class="site-footer">
    <div class="footer-wave" aria-hidden="true"></div>
    <div class="container footer-grid">
      <div class="footer-col footer-brand">
        <a class="logo" href="index.html">${logoMark()}
          <span class="logo-txt"><strong>${brandWord()}</strong><small>${t("ftr.reseller")}</small></span></a>
        <p class="footer-tag">${esc(CONFIG.BRAND.tagline[LOCALE.current] || CONFIG.BRAND.tagline.fr)}</p>
        <p class="footer-tag">${t("ftr.aboutShort")}</p>
      </div>
      <div class="footer-col">
        <h2>${t("ftr.menu")}</h2>
        <a href="index.html">${t("nav.home")}</a>
        <a href="products.html">${t("nav.products")}</a>
        <a href="finder.html">${t("nav.finder")}</a>
        <a href="quote.html">${t("nav.quote")}</a>
        <a href="catalogues.html">${t("nav.catalogues")}</a>
        <a href="index.html#offers">${t("nav.sales")}</a>
        <a href="faq.html">${t("nav.faq")}</a>
        <a href="tendances.html">${t("nav.trends")}</a>
        <a href="about.html">${t("nav.about")}</a>
        <a href="contact.html">${t("nav.contact")}</a>
      </div>
      <div class="footer-col">
        <h2>${t("ftr.categories")}</h2>
        ${roots.slice(0, 8).map((c) => `<a href="category.html?slug=${encodeURIComponent(c.slug)}">${esc(catName(c))}</a>`).join("")}
      </div>
      <div class="footer-col footer-contact">
        <h2>${t("ftr.contact")}</h2>
        <p class="footer-tag" style="margin-top:0">${t("ftr.contactNote")}</p>
        <div class="footer-cta-list">
          <a class="btn btn-wa btn-sm" href="${waHref}" target="_blank" rel="noopener" data-wa="general" data-source="footer">${icon("chat")} ${t("c.waCta")}</a>
          <a class="btn btn-ghost btn-sm" href="quote.html">${t("nav.quote")}</a>
        </div>
        <p class="meta-line" style="margin-top:.7rem;color:var(--amber)"><bdi dir="ltr">${esc(CONFIG.WHATSAPP_DISPLAY)}</bdi></p>
        <div class="footer-direct">
          <a href="mailto:${esc(CONFIG.EMAIL)}">${icon("mail")} <bdi dir="ltr">${esc(CONFIG.EMAIL)}</bdi></a>
          <a href="${esc(CONFIG.INSTAGRAM)}" target="_blank" rel="noopener">${icon("instagram")} <bdi dir="ltr">${esc(CONFIG.INSTAGRAM_DISPLAY)}</bdi></a>
        </div>
      </div>
    </div>
    <div class="footer-bottom">
      <div class="container footer-bottom-in">
        <span>© ${new Date().getFullYear()} ${esc(CONFIG.BRAND.name)} — ${t("ftr.rights")}</span>
        <span class="footer-legal">
          <a href="faq.html">${t("ftr.legal")}</a>
          <a href="faq.html">${t("ftr.privacy")}</a>
          <a href="faq.html">${t("ftr.terms")}</a>
        </span>
        <span class="footer-sync">${icon("refresh")} ${t("ftr.sourceNote")}${synced ? ` · ${t("ftr.synced")} ${synced}` : ""}</span>
      </div>
    </div>
  </footer>`;
  applyI18n(el);
  bindWa(el);
}

/* ---------------------------------------------------------------- cards */

/** Product card. opts: {badge, reason, lazy=true} */
export function productCard(p, opts = {}) {
  const eager = !!opts.eager;
  const priority = !!opts.priority;
  const imgLoad = `${eager ? 'loading="eager"' : 'loading="lazy"'}${priority ? ' fetchpriority="high"' : ""}`;
  const variants = (p.images || []).map((u) => imgUrl(u, "md")).filter(Boolean);
  const firstRaw = (p.images || [])[0] || "";
  const imgSm = firstRaw ? imgUrl(firstRaw, "sm") : "";
  const imgMd = firstRaw ? imgUrl(firstRaw, "md") : "";
  const responsive = imgSm && imgMd && imgSm !== imgMd;
  const cardSizes = opts.rail
    ? "(max-width: 720px) 78vw, 320px"
    : "(max-width: 720px) 46vw, (max-width: 1080px) 31vw, 300px";
  const alt = p.name;
  const badge = opts.badge || saleFor(p.slug);
  const sale = badge && badge.off ? `<span class="badge badge-sale">−${badge.off}%</span>` : "";
  /* stock pill is always visible: green "En stock" / grey "Sur devis" */
  const stock = p.stock
    ? `<span class="stock-pill stock-in">${icon("check")}${t("p.inStock")}</span>`
    : `<span class="stock-pill stock-out">${icon("clock")}${t("p.outStock")}</span>`;
  const reason = opts.reason
    ? `<span class="p-reason">${esc(reasonText(opts.reason))}</span>` : "";
  const sku = cleanSku(p.sku);
  const cs = getColorSwatches(p);
  const reqGroups = getRequiredGroups(p);
  const hasReq = reqGroups.length > 0;
  const nonColorReq = reqGroups.filter((g) => !g.isColor);
  const swatchStrip = cs
    ? `<div class="p-card-swatches" aria-label="${cs.count} ${t("p.colorsCount")}">
        <span class="sw-dots">${cs.swatches.slice(0, 6).map((sw) =>
          `<i class="sw-dot" style="background:${esc(sw.bg)}" title="${esc(sw.label)}"></i>`).join("")}</span>
        <span class="sw-more">${cs.count} ${t("p.colorsBadge")}</span>
      </div>` : "";
  const optStrip = nonColorReq.length
    ? `<div class="p-card-opts">${nonColorReq.slice(0, 3).map((g) =>
        `<span><bdi>${esc(g.label)} (${g.values.length})</bdi></span>`).join("")}</div>` : "";
  const headTag = p.brand
    ? `<span class="p-card-brand">${esc(p.brand)}</span>`
    : (p.category ? `<span class="p-card-cat">${esc(p.category)}</span>` : "");
  return `
  <article class="p-card" data-slug="${esc(p.slug)}">
    <a class="p-card-link" href="product.html?slug=${encodeURIComponent(p.slug)}">
      <div class="p-card-media">
        <img src="${esc(imgSm || variants[0] || "")}"${responsive ? ` srcset="${esc(imgSm)} 400w, ${esc(imgMd)} 600w" sizes="${cardSizes}"` : ""}
             width="600" height="600" data-fallbacks='${esc(JSON.stringify(variants.slice(1)))}'
             alt="${esc(alt)}" ${imgLoad} decoding="async" onerror="window.imgFail&&imgFail(this)">
        ${sale}
        <span class="p-card-share-slot">${shareChip(p, "share-overlay")}</span>
        ${stock}
      </div>
      <div class="p-card-body">
        <div class="p-card-head">
          ${headTag}
          <h2 class="p-card-name">${esc(p.name)}</h2>
        </div>
        ${(sku || (p.brand && p.category)) ? `<div class="p-card-meta">${
          sku ? `<bdi dir="ltr">${esc(sku)}</bdi>` : ""}${
          p.brand && p.category ? `<span>${esc(p.category)}</span>` : ""}</div>` : ""}
        ${swatchStrip}
        ${optStrip}
        ${reason}
      </div>
    </a>
    <div class="p-card-actions">
      <div class="p-card-row">
        <span class="price-chip" title="${t("p.askPrice")}">${t("p.askPrice")}</span>
        <button class="wa-chip" data-wa="product" data-intent="order"
          data-ctx='${esc(JSON.stringify({ slug: p.slug, name: p.name, brand: p.brand, sku: cleanSku(p.sku) }))}' aria-label="${t("p.orderWa")}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2z"/></svg>
          <span class="wa-label">${t("u.whatsapp")}</span>
        </button>
      </div>
      ${hasReq
        ? `<button class="devis-chip needs-color" data-add-devis="${esc(p.slug)}"
            data-needs-options="1" data-needs-color="${cs ? "1" : "0"}" data-needs-non-color="${nonColorReq.length ? "1" : "0"}"
            aria-label="${t(cs ? "p.chooseColor" : "p.chooseOptions")}">
            ${icon(cs ? "palette" : "sliders")}<span class="devis-label">${t(cs ? "p.chooseColor" : "p.chooseOptions")}</span>
          </button>`
        : `<button class="devis-chip" data-add-devis="${esc(p.slug)}" aria-label="${t("p.addDevis")}">
            ${icon("cartPlus")}<span class="devis-label">${t("p.addDevis")}</span>
          </button>`}
    </div>
  </article>`;
}

/* ---------------------------------------------------------------- sales
   Sale map is loaded once with the header chrome so every card (any page,
   any rail) shows the same −X% badge from content.json home.sales. */

let SALE_MAP = {};
export function saleFor(slug) { return SALE_MAP[slug] || null; }
async function loadSales() {
  try {
    const content = await getContent();
    const map = {};
    (content.home?.sales || []).forEach((s) => { map[s.slug] = { off: s.off }; });
    SALE_MAP = map;
  } catch { /* sales are optional */ }
}

/* ---------------------------------------------------------------- share */

const SHARE_ICON = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>`;

/** Share button markup — works on cards and on the product page. */
export function shareChip(p, extraClass = "") {
  const data = esc(JSON.stringify({ slug: p.slug, name: p.name }));
  return `<button class="share-chip ${extraClass}" data-share='${data}'
    aria-label="${t("share.btn")}" title="${t("share.btn")}">${SHARE_ICON}<span>${t("share.btn")}</span></button>`;
}

/** Canonical public URL of a product on THIS site. */
export function productUrl(slug) {
  const base = location.href.replace(/[^/]*$/, "");
  return `${base}product.html?slug=${encodeURIComponent(slug)}`;
}

let shareMenu = null;

function closeShare() {
  if (shareMenu) { shareMenu.remove(); shareMenu = null; }
}

/** Popover with WhatsApp / Facebook / copy-link / native share. */
export function openShare(p, anchor) {
  closeShare();
  const url = productUrl(p.slug);
  const shareText = `${p.name} — ${CONFIG.BRAND.name}\n${url}`;

  shareMenu = document.createElement("div");
  shareMenu.id = "shareMenu";
  shareMenu.className = "share-menu";
  shareMenu.setAttribute("role", "menu");
  shareMenu.innerHTML = `
    <a class="share-opt" role="menuitem" href="${waLink(shareText)}" target="_blank" rel="noopener">${icon("chat")} ${t("share.wa")}</a>
    <a class="share-opt" role="menuitem" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener"> f &nbsp;${t("share.fb")}</a>
    <button class="share-opt" role="menuitem" data-copy="1">${icon("link")} ${t("share.copy")}</button>
    ${typeof navigator !== "undefined" && navigator.share
      ? `<button class="share-opt" role="menuitem" data-native="1">${icon("share")} ${t("share.native")}</button>` : ""}`;
  document.body.appendChild(shareMenu);

  const r = (anchor || document.body).getBoundingClientRect();
  const w = 240;
  let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
  let top = r.bottom + 8;
  if (top + shareMenu.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - shareMenu.offsetHeight - 8);
  shareMenu.style.left = `${left}px`;
  shareMenu.style.top = `${top}px`;

  shareMenu.querySelector("[data-copy]").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(url); } catch { /* insecure context */ }
    toast(t("share.copied"));
    closeShare();
  });
  const nat = shareMenu.querySelector("[data-native]");
  if (nat) nat.addEventListener("click", () => {
    navigator.share({ title: p.name, text: `${CONFIG.BRAND.name} — ${p.name}`, url }).catch(() => {});
    closeShare();
  });

  setTimeout(() => {
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onEsc);
  }, 0);
}

function onDocClick(e) {
  if (shareMenu && !shareMenu.contains(e.target) && !e.target.closest?.("[data-share]")) closeShare();
}
function onEsc(e) { if (e.key === "Escape") closeShare(); }

/** Wire every share button inside a root (cards, product page, rails). */
export function bindShare(root = document) {
  root.querySelectorAll("[data-share]").forEach((btn) => {
    if (btn._shareBound) return;
    btn._shareBound = true;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      let p = {};
      try { p = JSON.parse(btn.dataset.share); } catch { /* ignore */ }
      openShare(p, btn);
    });
  });
}

function reasonText(r) {
  const map = {
    "rec.viewed": isAr() ? `لأنك شاهدت ${r.ref}` : `Vu : ${r.ref}`,
    "rec.brand": isAr() ? `من علامتك المفضلة ${r.ref}` : `Marque ${r.ref}`,
    "rec.trending": isAr() ? "الأكثر طلباً" : "Les plus demandés",
    "rec.pick": isAr() ? "اختيار المجموعة" : "Le choix de l'équipe",
  };
  return map[r.key] || "";
}

/** Image fallback chain: next variant → friendly placeholder. */
export function imgFail(img) {
  img.removeAttribute("srcset");
  img.removeAttribute("sizes");
  try {
    const fb = JSON.parse(img.dataset.fallbacks || "[]");
    if (fb.length) {
      img.dataset.fallbacks = JSON.stringify(fb.slice(1));
      img.src = fb[0];
      return;
    }
  } catch { /* fall through */ }
  img.style.display = "none";
  img.parentElement?.classList.add("no-img");
}
window.imgFail = imgFail;

export function renderGrid(container, products, opts = {}) {
  if (!products.length) {
    container.innerHTML = `<div class="empty">${opts.emptyHtml || `<p>${t("cat.empty")}</p>`}</div>`;
    return;
  }
  const isRail = !!container.classList?.contains("rail");
  const eagerCount = opts.eager || 0;
  container.innerHTML = products.map((x, i) => {
    const p = x.product || x;
    const eager = i < eagerCount;
    return productCard(p, {
      reason: x.reason, badge: opts.badges?.[p.slug], rail: isRail,
      eager, priority: eager && i === 0,
    });
  }).join("");
  bindWa(container);
  bindShare(container);
  syncDevisButtons(container);
}

/* ---------------------------------------------------------------- parts */

export function breadcrumbs(items) {
  const sep = LOCALE.dir === "rtl" ? "‹" : "›";
  return `<nav class="breadcrumbs" aria-label="breadcrumb">
    <a href="index.html">${t("p.breadcrumbHome")}</a>
    ${items.map((i) => `<span class="bc-sep">${sep}</span>${
      i.href ? `<a href="${i.href}">${esc(i.label)}</a>` : `<span aria-current="page">${esc(i.label)}</span>`
    }`).join("")}
  </nav>`;
}

export function sectionHead(kicker, title, sub = "", href = "", linkLabel = "") {
  return `<div class="section-head">
    <div>
      ${kicker ? `<span class="kicker">${esc(kicker)}</span>` : ""}
      <h2>${esc(title)}</h2>
      ${sub ? `<p class="section-sub">${esc(sub)}</p>` : ""}
    </div>
    ${href ? `<a class="head-link" href="${href}">${esc(linkLabel)} <span class="dir-arrow" aria-hidden="true">→</span></a>` : ""}
  </div>`;
}

export function toast(msg, ms = 2600) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.innerHTML = "<div></div>";
    document.body.appendChild(el);
  }
  const inner = el.firstElementChild || el;
  inner.textContent = msg;
  el.classList.add("is-show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("is-show"), ms);
}

export function skeleton(n = 8) {
  return Array.from({ length: n }, () => `
    <div class="p-card skel"><div class="p-card-media skel-bar" style="height:170px"></div>
    <div class="p-card-body"><div class="skel-bar" style="height:14px;width:40%"></div>
    <div class="skel-bar" style="height:18px;width:85%;margin-top:8px"></div>
    <div class="skel-bar" style="height:12px;width:60%;margin-top:8px"></div></div></div>`).join("");
}

/** Sticky floating WhatsApp button (site-wide conversion). */
export function mountFab() {
  if (document.getElementById("waFab")) return;
  const a = document.createElement("a");
  a.id = "waFab";
  a.className = "wa-fab";
  a.href = waLink(msgGeneral(document.title));
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("aria-label", isAr() ? "WhatsApp — راسلنا الآن" : "WhatsApp — Écrivez-nous");
  a.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.13c-.25.7-1.44 1.33-1.99 1.41-.53.08-1.19.11-1.92-.12-.44-.14-1.01-.33-1.74-.64-3.08-1.33-5.09-4.44-5.24-4.64-.16-.2-1.27-1.69-1.27-3.22 0-1.53.8-2.28 1.09-2.59.29-.31.63-.38.84-.38h.6c.19 0 .46-.07.72.55.27.64.91 2.22.99 2.38.08.16.13.35.03.55-.11.21-.16.34-.31.52-.16.18-.33.4-.47.53-.16.16-.32.33-.14.63.18.31.81 1.34 1.74 2.17 1.19 1.07 2.2 1.4 2.51 1.56.31.16.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.42-.26.7-.15.29.11 1.81.86 2.12 1.01.31.16.52.23.6.36.07.13.07.76-.18 1.46z"/></svg>
    <span class="wa-fab-txt">${isAr() ? "راسلنا الآن" : "Écrivez-nous"}</span>`;
  a.setAttribute("data-wa", "general");
  a.setAttribute("data-source", "fab");
  document.body.appendChild(a);
  bindWa(document.body);
}

/* ============================================================
   ui.js — shared chrome: header (mega menu + instant search),
   footer, product cards, breadcrumbs, accordion, toast.
   Everything renders from the synced catalog, so structure is
   always consistent across pages and languages.
   ============================================================ */
import { CONFIG } from "./config.js";
import { t, isAr, applyI18n, LOCALE, CATEGORY_AR } from "./i18n.js";
import { getCatalog, imgUrl } from "./api.js";
import { suggest } from "./search.js";
import { bindWa, openWa, msgGeneral, waLink } from "./whatsapp.js";
export { bindWa };   // re-export so pages can import it from either module
export { t } from "./i18n.js";
import { trackSearch } from "./history.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------------------------------------------------------------- header */

function logoMark() {
  return `<span class="logo-mark" aria-hidden="true">${LOGO_SVG}</span>`;
}

/* Custom NOVAPUB mark — geometric N with an amber spark.
   Same artwork is used in favicon.svg, so header and tab match. */
const LOGO_SVG = `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect width="48" height="48" rx="14" fill="#12141a"/>
  <path d="M13 35V13h5.4l11.2 13.1V13H35v22h-5.4L18.4 21.9V35z" fill="#ff9f1c"/>
  <circle cx="35.5" cy="13.5" r="3.2" fill="#f7f4ee"/>
</svg>`;

function navLink(href, key, page, extra = "") {
  const active = document.body.dataset.page === page ? " is-active" : "";
  return `<a class="nav-link${active}" href="${href}" ${extra}>${t(key)}</a>`;
}

export async function mountHeader() {
  const catalog = await getCatalog();
  const roots = catalog.roots;

  const mega = `
    <div class="mega" id="mega" hidden>
      <div class="container mega-grid">
        ${roots.map((c) => `
          <div class="mega-col">
            <a class="mega-title" href="category.html?slug=${encodeURIComponent(c.slug)}">${esc(catName(c))}</a>
            <ul class="mega-list">
              ${(catalog.children.get(c.slug) || []).slice(0, 7).map((s) =>
                `<li><a href="category.html?slug=${encodeURIComponent(s.slug)}">${esc(s.name)}</a></li>`).join("")}
            </ul>
          </div>`).join("")}
        <div class="mega-col mega-all">
          <a class="btn btn-primary" href="products.html">${t("nav.allCategories")} →</a>
          <a class="btn btn-ghost" href="finder.html">${t("nav.finder")}</a>
        </div>
      </div>
    </div>`;

  const catAccordion = roots.map((c) => `
    <details class="drawer-cat">
      <summary>${esc(catName(c))}</summary>
      <div class="drawer-cat-list">
        <a href="category.html?slug=${encodeURIComponent(c.slug)}">${t("cat.allProducts")} — ${esc(catName(c))}</a>
        ${(catalog.children.get(c.slug) || []).slice(0, 8).map((s) =>
          `<a href="category.html?slug=${encodeURIComponent(s.slug)}">${esc(s.name)}</a>`).join("")}
      </div>
    </details>`).join("");

  const el = document.getElementById("site-header");
  if (!el) return;
  el.innerHTML = `
  <a class="skip-link" href="#main">${t("nav.home")}</a>
  <header class="site-header">
    <div class="topbar">
      <div class="container topbar-in">
        <span class="topbar-item">🏷 ${t("top.phone")}</span>
        <span class="topbar-item topbar-hide-sm">🚚 ${t("top.delivery")}</span>
        <span class="topbar-item topbar-hide-sm">⚡ ${t("top.quote48")}</span>
        <span class="topbar-item topbar-hide-md">🕐 ${t("top.hours")}</span>
        <a class="topbar-item topbar-wa" href="${waLink(msgGeneral(""))}" target="_blank" rel="noopener">💬 ${CONFIG.WHATSAPP_DISPLAY}</a>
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
            <strong>${esc(CONFIG.BRAND.name)}</strong>
            <small>${t("ftr.reseller")}</small>
          </span>
        </a>
        <nav class="main-nav" aria-label="Menu">
          ${navLink("index.html", "nav.home", "home")}
          <button class="nav-link nav-cat-btn" id="catBtn" aria-expanded="false" aria-controls="mega">
            ${t("nav.categories")} <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m6 9 6 6 6-6"/></svg>
          </button>
          ${navLink("products.html", "nav.products", "products")}
          ${navLink("finder.html", "nav.finder", "finder")}
          ${navLink("catalogues.html", "nav.catalogues", "catalogues")}
          ${navLink("tendances.html", "nav.trends", "trends")}
          ${navLink("faq.html", "nav.faq", "faq")}
          ${navLink("about.html", "nav.about", "about")}
          ${navLink("contact.html", "nav.contact", "contact")}
        </nav>
        <div class="nav-actions">
          <button class="icon-btn" id="searchBtn" aria-label="${t("search.placeholder")}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          </button>
          <a class="btn btn-wa btn-sm" href="${waLink(msgGeneral(""))}" target="_blank" rel="noopener" data-wa="general" data-source="header">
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
          <span class="logo">${logoMark()} <strong>${esc(CONFIG.BRAND.name)}</strong></span>
          <button class="icon-btn" id="drawerClose" aria-label="${t("nav.close")}">✕</button>
        </div>
        <nav class="drawer-nav">
          ${navLink("index.html", "nav.home", "home")}
          ${navLink("products.html", "nav.products", "products")}
          ${navLink("finder.html", "nav.finder", "finder")}
          ${navLink("catalogues.html", "nav.catalogues", "catalogues")}
          ${navLink("tendances.html", "nav.trends", "trends")}
          ${navLink("faq.html", "nav.faq", "faq")}
          ${navLink("about.html", "nav.about", "about")}
          ${navLink("contact.html", "nav.contact", "contact")}
          ${navLink("quote.html", "nav.quote", "quote")}
        </nav>
        <div class="drawer-cats">${catAccordion}</div>
        <a class="btn btn-wa btn-block" href="${waLink(msgGeneral(""))}" target="_blank" rel="noopener" data-wa="general" data-source="drawer">💬 ${t("c.waCta")}</a>
      </div>
      <div class="drawer-scrim" id="drawerScrim"></div>
    </div>
  </header>`;

  applyI18n(el);

  /* --- behaviours --- */
  const megaEl = el.querySelector("#mega");
  const catBtn = el.querySelector("#catBtn");
  const openMega = (v) => {
    megaEl.hidden = !v;
    catBtn.setAttribute("aria-expanded", String(v));
  };
  catBtn.addEventListener("click", () => openMega(megaEl.hidden));
  el.querySelector(".nav-bar").addEventListener("mouseleave", () => openMega(false));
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

  let idx = null;
  const getIndex = async () => {
    if (!idx) {
      const { buildIndex } = await import("./search.js");
      idx = buildIndex(catalog.products);
    }
    return idx;
  };
  const renderDrop = async () => {
    const q = input.value.trim();
    if (q.length < 2) { drop.hidden = true; return; }
    const index = await getIndex();
    const rows = suggest(index, catalog, q, CONFIG.SEARCH_SUGGESTIONS);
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
          <span class="search-row-ico">📁</span>
          <span class="search-row-txt"><strong>${esc(r.category.name)}</strong><small>${t("nav.categories")}</small></span></a>`;
      }
      return `<a class="search-row" href="products.html?brand=${encodeURIComponent(r.brand.slug)}" data-track="${esc(q)}">
        <span class="search-row-ico">🏷</span>
        <span class="search-row-txt"><strong>${esc(r.brand.name)}</strong><small>${t("p.brand")}</small></span></a>`;
    }).join("") + `<a class="search-all" href="products.html?q=${encodeURIComponent(q)}">${t("search.viewAll")} →</a>`;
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

  bindWa(el);
}

function categoryAr(slug) {
  // lazily loaded to avoid circular import issues
  return null; // placeholder — Arabic category names handled in pages via CATEGORY_AR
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
          <span class="logo-txt"><strong>${esc(CONFIG.BRAND.name)}</strong><small>${t("ftr.reseller")}</small></span></a>
        <p class="footer-tag">${esc(CONFIG.BRAND.tagline[LOCALE.current] || CONFIG.BRAND.tagline.fr)}</p>
        <p class="footer-tag">${t("ftr.aboutShort")}</p>
      </div>
      <div class="footer-col">
        <h4>${t("ftr.menu")}</h4>
        <a href="index.html">${t("nav.home")}</a>
        <a href="products.html">${t("nav.products")}</a>
        <a href="finder.html">${t("nav.finder")}</a>
        <a href="quote.html">${t("nav.quote")}</a>
        <a href="catalogues.html">${t("nav.catalogues")}</a>
        <a href="faq.html">${t("nav.faq")}</a>
        <a href="about.html">${t("nav.about")}</a>
      </div>
      <div class="footer-col">
        <h4>${t("ftr.categories")}</h4>
        ${roots.slice(0, 8).map((c) => `<a href="category.html?slug=${encodeURIComponent(c.slug)}">${esc(c.name)}</a>`).join("")}
      </div>
      <div class="footer-col footer-contact">
        <h4>${t("ftr.contact")}</h4>
        <p class="footer-tag" style="margin-top:0">${t("ftr.waOnly")}</p>
        <div class="footer-cta-list">
          <a class="btn btn-wa btn-sm" href="${waHref}" target="_blank" rel="noopener" data-wa="general" data-source="footer">💬 ${t("c.waCta")}</a>
          <a class="btn btn-ghost btn-sm" href="quote.html">${t("nav.quote")}</a>
        </div>
        <p class="meta-line" style="margin-top:.7rem;color:var(--amber)">${esc(CONFIG.WHATSAPP_DISPLAY)}</p>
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
        <span class="footer-sync">♻ ${t("ftr.sourceNote")}${synced ? ` · ${t("ftr.synced")} ${synced}` : ""}</span>
      </div>
    </div>
  </footer>`;
  applyI18n(el);
  bindWa(el);
}

/* ---------------------------------------------------------------- cards */

/** Product card. opts: {badge, reason, lazy=true} */
export function productCard(p, opts = {}) {
  const variants = (p.images || []).map((u) => imgUrl(u, "md")).filter(Boolean);
  const alt = p.name;
  const sale = opts.badge && opts.badge.off ? `<span class="badge badge-sale">−${opts.badge.off}%</span>` : "";
  const stock = p.stock ? "" : `<span class="badge badge-soft">${t("p.outStock")}</span>`;
  const reason = opts.reason
    ? `<span class="p-reason">${esc(reasonText(opts.reason))}</span>` : "";
  return `
  <article class="p-card" data-slug="${esc(p.slug)}">
    <a class="p-card-link" href="product.html?slug=${encodeURIComponent(p.slug)}" aria-label="${esc(p.name)}">
      <div class="p-card-media">
        <img src="${esc(variants[0] || "")}" data-fallbacks='${esc(JSON.stringify(variants.slice(1)))}'
             alt="${esc(alt)}" loading="lazy" decoding="async" onerror="window.imgFail&&imgFail(this)">
        ${sale}${stock}
      </div>
      <div class="p-card-body">
        ${p.brand ? `<span class="p-card-brand">${esc(p.brand)}</span>` : ""}
        <h3 class="p-card-name">${esc(p.name)}</h3>
        <div class="p-card-meta">${p.sku ? `<span>${esc(p.sku)}</span>` : ""}<span>${esc(p.category)}</span></div>
        ${reason}
      </div>
    </a>
    <div class="p-card-actions">
      <span class="price-chip" title="${t("p.askPrice")}">${t("p.askPrice")}</span>
      <button class="wa-chip" data-wa="product" data-intent="order"
        data-ctx='${esc(JSON.stringify(p))}' aria-label="${t("p.orderWa")}">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2z"/></svg>
        ${t("u.whatsapp")}
      </button>
      ${shareChip(p)}
    </div>
  </article>`;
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
    <a class="share-opt" role="menuitem" href="${waLink(shareText)}" target="_blank" rel="noopener">💬 ${t("share.wa")}</a>
    <a class="share-opt" role="menuitem" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener"> f &nbsp;${t("share.fb")}</a>
    <button class="share-opt" role="menuitem" data-copy="1">🔗 ${t("share.copy")}</button>
    ${typeof navigator !== "undefined" && navigator.share
      ? `<button class="share-opt" role="menuitem" data-native="1">📲 ${t("share.native")}</button>` : ""}`;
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
  container.innerHTML = products.map((x) => {
    const p = x.product || x;
    return productCard(p, { reason: x.reason, badge: opts.badges?.[p.slug] });
  }).join("");
  bindWa(container);
  bindShare(container);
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
    ${href ? `<a class="head-link" href="${href}">${esc(linkLabel)} →</a>` : ""}
  </div>`;
}

export function toast(msg, ms = 2600) {
  let el = document.querySelector(".toast");
  if (!el) { el = document.createElement("div"); el.className = "toast"; document.body.appendChild(el); }
  el.textContent = msg;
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
  a.setAttribute("aria-label", "WhatsApp");
  a.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.13c-.25.7-1.44 1.33-1.99 1.41-.53.08-1.19.11-1.92-.12-.44-.14-1.01-.33-1.74-.64-3.08-1.33-5.09-4.44-5.24-4.64-.16-.2-1.27-1.69-1.27-3.22 0-1.53.8-2.28 1.09-2.59.29-.31.63-.38.84-.38h.6c.19 0 .46-.07.72.55.27.64.91 2.22.99 2.38.08.16.13.35.03.55-.11.21-.16.34-.31.52-.16.18-.33.4-.47.53-.16.16-.32.33-.14.63.18.31.81 1.34 1.74 2.17 1.19 1.07 2.2 1.4 2.51 1.56.31.16.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.42-.26.7-.15.29.11 1.81.86 2.12 1.01.31.16.52.23.6.36.07.13.07.76-.18 1.46z"/></svg>
    <span class="wa-fab-txt">${isAr() ? "راسلنا الآن" : "Écrivez-nous"}</span>`;
  a.setAttribute("data-wa", "general");
  a.setAttribute("data-source", "fab");
  document.body.appendChild(a);
  bindWa(document.body);
}

/* ============================================================
   app.js — entry point. Boots i18n, chrome, then the page
   module named by <body data-page="…">.
   ============================================================ */
import { initI18n, applyI18n, t } from "./i18n.js";
import { mountHeader, mountFooter, mountFab, bindShare } from "./ui.js";

const PAGES = {
  home: () => import("./pages/home.js"),
  products: () => import("./pages/products.js"),
  product: () => import("./pages/product.js"),
  category: () => import("./pages/category.js"),
  finder: () => import("./pages/finder.js"),
  quote: () => import("./pages/quote.js"),
  contact: () => import("./pages/contact.js"),
  faq: () => import("./pages/faq.js"),
  about: () => import("./pages/about.js"),
  catalogues: () => import("./pages/catalogues.js"),
  trends: () => import("./pages/trends.js"),
};

async function boot() {
  initI18n();
  applyI18n(document);          // static [data-i18n] strings first (no flash)
  document.body.classList.add("is-ready");

  const page = document.body.dataset.page || "home";

  try {
    await Promise.all([mountHeader(), mountFooter()]);
  } catch (err) {
    console.error("chrome failed:", err);
  }
  mountFab();

  try {
    const mod = await (PAGES[page] || PAGES.home)();
    await mod.init();
  } catch (err) {
    console.error(`page "${page}" failed:`, err);
    const main = document.getElementById("main");
    if (main) {
      main.innerHTML = `<div class="container section"><div class="empty">
        <p>${t("u.error")}</p>
        <a class="btn btn-primary" href="javascript:location.reload()">${t("u.retry")}</a>
      </div></div>`;
    }
  }

  // mark active nav link
  document.querySelectorAll(`.nav-link[href^="${location.pathname.split("/").pop() || "index.html"}"]`)
    .forEach((a) => a.classList.add("is-active"));

  // share buttons rendered by the page module (cards, product page)
  bindShare(document);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}

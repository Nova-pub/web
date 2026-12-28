/* products.js — the smart catalog:
   · instant search (AR/FR fuzzy) + URL-synced filters
   · category & brand facets with live counts
   · "recommended for you" rail driven by the affinity engine
   · recent views rail · pagination by 24 · every card has a
     one-tap WhatsApp order button                                */
import { getCatalog, categoryTreeSlugs, slugify } from "../api.js";
import { buildIndex, search as runSearch, sortList, normalize } from "../search.js";
import { recommend } from "../recommend.js";
import { getHistory, clearHistory, trackSearch, trackView } from "../history.js";
import { renderGrid, bindWa, catName, toast, t, icon } from "../ui.js";
import { applyI18n } from "../i18n.js";

const PAGE = 24;
let state = { q: "", cat: "", brand: "", stock: false, sort: "featured", shown: PAGE };
let index, catalog;

const $ = (id) => document.getElementById(id);

function readURL() {
  const p = new URLSearchParams(location.search);
  state.q = p.get("q") || "";
  state.cat = p.get("cat") || "";
  state.brand = p.get("brand") || "";
  if (state.brand) {
    // accept both the display name and the URL slug (?brand=orajet)
    const m = catalog.brands.find((b) => b.name === state.brand || b.slug === state.brand);
    if (m) state.brand = m.name;
  }
  state.stock = p.get("stock") === "1";
  state.sort = p.get("sort") || "featured";
}
function writeURL() {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (state.cat) p.set("cat", state.cat);
  if (state.brand) p.set("brand", slugify(state.brand));
  if (state.stock) p.set("stock", "1");
  if (state.sort !== "featured") p.set("sort", state.sort);
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

function currentResults() {
  const opts = {
    category: state.cat, brand: state.brand, stockOnly: state.stock,
    sort: state.sort, limit: 9999,
  };
  return runSearch(index, state.q, opts);
}

/* ------------------------------------------------------------ filters */
function filterCount() {
  return (state.cat ? 1 : 0) + (state.brand ? 1 : 0) + (state.stock ? 1 : 0);
}

function syncFilterBadge() {
  const badge = $("filtersBadge");
  if (!badge) return;
  const n = filterCount();
  badge.hidden = n === 0;
  badge.textContent = String(n);
}

function closeFiltersMobile() {
  const box = $("filters"), btn = $("filtersToggle");
  if (!box || !btn) return;
  if (window.matchMedia("(max-width: 720px)").matches) {
    box.classList.remove("is-open");
    btn.setAttribute("aria-expanded", "false");
  }
}

function renderFilters() {
  const catBox = $("catFilters");
  const roots = catalog.roots;
  const rows = [];
  rows.push(`<button class="filter-item ${state.cat ? "" : "is-active"}" data-cat="">
      <span>${t("cat.allCategories")}</span><span class="cnt">${catalog.products.length}</span></button>`);
  for (const r of roots) {
    const slugs = categoryTreeSlugs(catalog, r.slug);
    const n = catalog.products.filter((p) => slugs.includes(p.categorySlug)).length;
    const kids = [];
    for (const ch of catalog.children.get(r.slug) || []) {
      const cn = catalog.products.filter((p) => p.categorySlug === ch.slug).length;
      if (!cn) continue;
      kids.push(`<button class="filter-item ${state.cat === ch.slug ? "is-active" : ""}"
          data-cat="${ch.slug}" style="padding-inline-start:1.4em;font-size:.82rem">
          <span>${esc(ch.name)}</span><span class="cnt">${cn}</span></button>`);
    }
    rows.push(`<div class="filter-row">
      <button class="filter-item ${state.cat === r.slug ? "is-active" : ""}" data-cat="${r.slug}">
        <span>${esc(catName(r))}</span><span class="cnt">${n}</span></button>
      ${kids.length ? `<button class="filter-caret" data-tree="${esc(r.slug)}" aria-expanded="false"
          aria-label="${t("cat.showFilters")}">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
        </button>` : ""}
    </div>`);
    if (kids.length) rows.push(`<div class="filter-children" data-children="${esc(r.slug)}">${kids.join("")}</div>`);
  }
  catBox.innerHTML = rows.join("");

  /* caret expands only the children of that root (mobile accordion) */
  catBox.querySelectorAll("[data-tree]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const kids = catBox.querySelector(`[data-children="${btn.dataset.tree}"]`);
      if (!kids) return;
      const open = !kids.classList.contains("is-open");
      kids.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    }));

  catBox.querySelectorAll("[data-cat]").forEach((b) =>
    b.addEventListener("click", () => {
      state.cat = b.dataset.cat; state.shown = PAGE;
      closeFiltersMobile();
      update();
    }));

  const brandBox = $("brandFilters");
  const brands = [...new Set(catalog.products.map((p) => p.brand).filter(Boolean))].sort();
  const brows = [`<button class="filter-item ${state.brand ? "" : "is-active"}" data-brand="">
      <span>${t("cat.allBrands")}</span></button>`];
  for (const b of brands) {
    const n = catalog.products.filter((p) => p.brand === b).length;
    brows.push(`<button class="filter-item ${state.brand === b ? "is-active" : ""}" data-brand="${esc(b)}">
        <span>${esc(b)}</span><span class="cnt">${n}</span></button>`);
  }
  brandBox.innerHTML = brows.join("");
  brandBox.querySelectorAll("[data-brand]").forEach((b) =>
    b.addEventListener("click", () => {
      state.brand = b.dataset.brand; state.shown = PAGE;
      closeFiltersMobile();
      update();
    }));

  syncFilterBadge();
}

/* ------------------------------------------------------------ chips */
function renderChips() {
  const box = $("activeChips");
  const chips = [];
  if (state.q) chips.push({ k: "q", label: `${icon("search")} ${state.q}` });
  if (state.cat) {
    const c = catalog.catBySlug.get(state.cat);
    if (c) chips.push({ k: "cat", label: `${icon("folder")} ${catName(c)}` });
  }
  if (state.brand) chips.push({ k: "brand", label: `${icon("tag")} ${state.brand}` });
  if (state.stock) chips.push({ k: "stock", label: `${icon("check")} ${t("cat.inStockOnly")}` });
  box.innerHTML = chips.map((c) => `<button class="chip is-active" data-x="${c.k}">${esc(c.label)} ✕</button>`).join("");
  box.querySelectorAll("[data-x]").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.x;
      if (k === "q") { state.q = ""; $("qInput").value = ""; }
      if (k === "cat") state.cat = "";
      if (k === "brand") state.brand = "";
      if (k === "stock") { state.stock = false; $("stockOnly").checked = false; }
      state.shown = PAGE;
      update();
    }));
}

/* ------------------------------------------------------------ rails */
function renderRails() {
  const hist = getHistory();
  const recSection = $("recSection");
  const recentSection = $("recentSection");

  if (hist.views.length || hist.searches.length) {
    const recs = recommend(catalog, index, { limit: 10, exclude: [] });
    if (recs.length) {
      renderGrid($("recRail"), recs.slice(0, 10), {});
      recSection.hidden = false;
    }
  }
  const recent = hist.recentSlugs.map((s) => catalog.bySlug.get(s)).filter(Boolean);
  if (recent.length) {
    renderGrid($("recentRail"), recent.slice(0, 10), {});
    recentSection.hidden = false;
  }
  $("clearHistory")?.addEventListener("click", () => {
    clearHistory();
    recSection.hidden = true;
    recentSection.hidden = true;
    toast(t("u.clear") + " ✓");
  });
}

/* ------------------------------------------------------------ main */
function update() {
  writeURL();
  const res = currentResults();
  const total = res.length;
  const page = res.slice(0, state.shown);

  $("resultCount").innerHTML = `<strong>${total}</strong> ${t("cat.results")}${
    state.q ? ` ${t("search.in")} “${esc(state.q)}”` : ""}`;
  renderGrid($("grid"), page, {});
  $("moreBtn").hidden = total <= state.shown;
  renderChips();
  renderFilters();
  bindWa($("grid"));
}

export async function init() {
  catalog = await getCatalog();
  index = buildIndex(catalog.products);
  readURL();

  /* search input injected above the toolbar (URL-driven, instant) */
  const main = document.querySelector(".catalog-main");
  const input = document.createElement("input");
  input.type = "search";
  input.id = "qInput";
  input.style.cssText = "width:100%;padding:.8em 1em;border:1.5px solid var(--line);border-radius:999px;font-size:1rem;margin-bottom:1rem;font:inherit";
  input.placeholder = t("search.placeholder");
  input.value = state.q;
  input.setAttribute("aria-label", t("search.placeholder"));
  main.insertBefore(input, main.firstChild);

  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = input.value.trim();
      state.shown = PAGE;
      if (state.q.length >= 3) trackSearch(state.q);
      update();
    }, 220);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { state.q = input.value.trim(); trackSearch(state.q); update(); }
  });

  $("stockOnly").checked = state.stock;
  /* mobile: collapsible filter panel */
  const fToggle = $("filtersToggle"), fBox = $("filters");
  if (fToggle && fBox) {
    fToggle.addEventListener("click", () => {
      const open = !fBox.classList.contains("is-open");
      fBox.classList.toggle("is-open", open);
      fToggle.setAttribute("aria-expanded", String(open));
    });
  }
  $("stockOnly").addEventListener("change", (e) => { state.stock = e.target.checked; state.shown = PAGE; update(); });
  $("sortSel").value = state.sort;
  $("sortSel").addEventListener("change", (e) => { state.sort = e.target.value; state.shown = PAGE; update(); });
  $("clearBtn").addEventListener("click", () => {
    state = { q: "", cat: "", brand: "", stock: false, sort: "featured", shown: PAGE };
    input.value = ""; $("stockOnly").checked = false; $("sortSel").value = "featured";
    update();
  });
  $("moreBtn").addEventListener("click", () => { state.shown += PAGE; update(); });

  applyI18n(document);
  renderRails();
  update();

  // pre-select a product search coming from header (?q= already handled)
  // deep link support: /products.html?slug=… → jump to product
  const slug = new URLSearchParams(location.search).get("slug");
  if (slug) location.replace(`product.html?slug=${encodeURIComponent(slug)}`);
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* category.js — category landing: breadcrumb hierarchy,
   subcategory chips, subtree product grid with sorting.       */
import { getCatalog, categoryTreeSlugs } from "../api.js";
import { sortList } from "../search.js";
import { renderGrid, breadcrumbs, catName } from "../ui.js";
import { t } from "../i18n.js";

const $ = (id) => document.getElementById(id);
const PAGE = 24;
let shown = PAGE;
let list = [];
let sort = "featured";
let catalog;

export async function init() {
  catalog = await getCatalog();
  const slug = new URLSearchParams(location.search).get("slug");
  const cat = slug ? catalog.catBySlug.get(slug) : null;

  if (!cat) {
    $("catTitle").textContent = t("u.error");
    $("grid").innerHTML = `<div class="empty"><a class="btn btn-primary" href="products.html">${t("p.backCatalog")}</a></div>`;
    return;
  }

  document.title = `${cat.name} — Catalogue | MYBRAND`;

  /* ---- breadcrumb: walk parents up ---- */
  const chain = [];
  let cur = cat;
  while (cur) {
    chain.unshift(cur);
    cur = cur.parent ? catalog.catBySlug.get(cur.parent) : null;
  }
  const trail = [{ label: t("nav.products"), href: "products.html" }]
    .concat(chain.map((c, i) => ({
      label: catName(c),
      href: i === chain.length - 1 ? "" : `category.html?slug=${encodeURIComponent(c.slug)}`,
    })));
  $("crumbs").innerHTML = breadcrumbs(trail).replace(/^<nav[^>]*>|<\/nav>$/g, "");
  $("crumbs").querySelectorAll("a").forEach((a) => { a.style.color = "#a9d4f7"; });

  /* ---- title + description ---- */
  $("catTitle").textContent = catName(cat);
  $("catDesc").textContent = cat.description || "";

  /* ---- subcategory chips (children) ---- */
  const kids = catalog.children.get(cat.slug) || [];
  const box = $("subCats");
  const allSlugs = categoryTreeSlugs(catalog, cat.slug);
  const nAll = catalog.products.filter((p) => allSlugs.includes(p.categorySlug)).length;
  box.innerHTML = `<a class="chip is-active" href="?slug=${encodeURIComponent(cat.slug)}">${esc(catName(cat))} · ${nAll}</a>` +
    kids.map((k) => {
      const n = catalog.products.filter((p) => p.categorySlug === k.slug).length;
      return `<a class="chip" href="?slug=${encodeURIComponent(k.slug)}">${esc(k.name)} · ${n}</a>`;
    }).join("");

  /* ---- products in this subtree ---- */
  list = catalog.products.filter((p) => allSlugs.includes(p.categorySlug));
  render();

  $("sortSel").addEventListener("change", (e) => { sort = e.target.value; shown = PAGE; render(); });
  $("moreBtn").addEventListener("click", () => { shown += PAGE; render(); });
}

function render() {
  const sorted = sortList(list, sort);
  $("resultCount").innerHTML = `<strong>${sorted.length}</strong> ${t("cat.results")}`;
  renderGrid($("grid"), sorted.slice(0, shown), {});
  $("moreBtn").hidden = sorted.length <= shown;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

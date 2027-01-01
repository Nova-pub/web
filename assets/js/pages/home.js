/* home.js — hero mosaic, category cards, featured/offers rails,
   why-us, brands, trends. All data comes from the synced JSON. */
import { getCatalog, getContent, imgUrl } from "../api.js";
import { renderGrid, productCard, bindWa, catName, icon } from "../ui.js";
import { recommend } from "../recommend.js";
import { t, isAr, LOCALE } from "../i18n.js";

const CAT_ICON = {
  "supports-souples": "image", "supports-rigides": "brick", "support-plv-presentoirs": "tag",
  "eclairage-solutions-led": "bolt", "consommables": "palette", "outillages-equipements": "cog",
  "colles-adhesifs": "bottle", "accessoires-divers": "puzzle",
};

const AR_WHY = [
  { title: "رضا العملاء", text: "سنوات من الخبرة في خدمة عملائنا المحترفين" },
  { title: "جودة مضمونة", text: "منتجات مختارة لتلبي احتياجات المهنيين" },
  { title: "توصيل سريع", text: "توزيع وطني إلى جميع المدن المغربية" },
  { title: "خدمة ما بعد البيع", text: "دعم سريع يرافقك بعد كل عملية شراء" },
  { title: "ابتكار مستمر", text: "متابعة دائمة لأحدث التقنيات والمواد" },
];

export async function init() {
  const [catalog, content] = await Promise.all([getCatalog(), getContent()]);
  const home = content.home || {};

  /* ---- hero mosaic: 6 curated studio-grade product visuals ---- */
  const mosaic = document.getElementById("heroMosaic");
  if (mosaic) {
    const HERO_SLUGS = [
      "oracal-651-vinyle-de-decoupe",
      "alucobond-pliable",
      "plexiglass-colore-pmma",
      "flex-thermocollant-metallique",
      "neon-led-flexible",
      "plexiglas-effet-miroir-extrude",
    ];
    const picks = HERO_SLUGS
      .map((s) => catalog.bySlug.get(s))
      .filter((p) => p && p.images.length);
    if (picks.length < 6) {
      for (const p of catalog.products) {
        if (picks.length >= 6) break;
        if (p.images.length && !picks.includes(p)) picks.push(p);
      }
    }
    mosaic.innerHTML = picks.map((p) => {
      const sm = imgUrl(p.images[0], "sm");
      const md = imgUrl(p.images[0], "md");
      return `<a class="hm-tile" href="product.html?slug=${encodeURIComponent(p.slug)}" title="${esc(p.name)}">
        <img src="${esc(sm)}"${sm !== md ? ` srcset="${esc(sm)} 400w, ${esc(md)} 600w"` : ""} sizes="(max-width: 980px) 31vw, 160px"
             width="400" height="400" alt="${esc(p.name)}" loading="eager" decoding="async"
             onerror="this.parentElement.style.display='none'">
      </a>`;
    }).join("");
  }

  /* ---- stats strip (hero) ---- */
  const stats = document.getElementById("heroStats");
  if (stats) {
    const nProd = catalog.products.length;
    const nCat = catalog.categories.length;
    const nBrand = catalog.brands.length;
    const items = isAr()
      ? [[nProd, "منتجاً في المخزون"], [nCat, "قسماً واسعاً"], [nBrand, "علامة احترافية"], ["48h", "للعرض والتجهيز"]]
      : [[nProd, "références en stock"], [nCat, "catégories"], [nBrand, "marques pros"], ["48 h", "pour votre devis"]];
    stats.innerHTML = items.map(([b, s]) =>
      `<div class="stat"><b>${b}</b><span>${esc(s)}</span></div>`).join("");
  }

  /* ---- category cards ---- */
  const roots = catalog.roots;
  const cardText = (name) => {
    const hit = (home.categoryCards || []).find((c) =>
      c.name.toLowerCase() === name.toLowerCase() || c.name.includes(name.slice(0, 8)));
    return hit?.text || c_desc(name) || "";
  };
  const c_desc = (name) => catalog.categories.find((c) => c.name === name)?.description || "";
  const catGrid = document.getElementById("catGrid");
  if (catGrid) {
    catGrid.innerHTML = roots.map((c) => {
      const fallbackIco = icon(CAT_ICON[c.slug] || "folder");
      const catIco = c.icon
        ? `<img src="${esc(c.icon)}" alt="" style="width:30px;height:30px" onerror='window.__icoFail(this, ${JSON.stringify(fallbackIco)})'>`
        : fallbackIco;
      return `
      <a class="cat-card" href="category.html?slug=${encodeURIComponent(c.slug)}">
        <span class="cat-card-ico">${catIco}</span>
        <h3>${esc(catName(c))}</h3>
        <p>${esc(cardText(c.name))}</p>
        <span class="cat-count">${c.count} ${t("cat.results")} <span class="dir-arrow" aria-hidden="true">→</span></span>
      </a>`;
    }).join("");
  }

  /* ---- essentials: what sign shops buy most (curated in sync) ---- */
  const essRail = document.getElementById("essRail");
  if (essRail) {
    const ess = catalog.products
      .filter((p) => p.important)
      .sort((a, b) => (a.rank ?? 3) - (b.rank ?? 3))
      .slice(0, 12);
    if (ess.length) renderGrid(essRail, ess, {});
    else document.getElementById("essentials")?.remove();
  }

  /* ---- featured rail (recommendation engine, cold start) ---- */
  const featured = document.getElementById("featuredRail");
  if (featured) {
    const recs = recommend(catalog, window.__index || await buildIndex(catalog), { limit: 10 });
    renderGrid(featured, recs, {});
  }

  /* ---- why us ---- */
  const whyGrid = document.getElementById("whyGrid");
  if (whyGrid) {
    const items = (home.why || []).slice(0, 5);
    whyGrid.innerHTML = items.map((w, i) => `
      <div class="why-card">
        <div class="why-num">${w.n || String(i + 1).padStart(2, "0")}</div>
        <h3>${esc(isAr() && AR_WHY[i] ? AR_WHY[i].title : w.title)}</h3>
        <p>${esc(isAr() && AR_WHY[i] ? AR_WHY[i].text : w.text)}</p>
      </div>`).join("");
  }

  /* ---- brands ---- */
  const brandsRow = document.getElementById("brandsRow");
  if (brandsRow) {
    const names = catalog.brands.map((b) => b.name);
    brandsRow.innerHTML = names.map((n) =>
      `<a class="brand-pill" href="products.html?brand=${encodeURIComponent(brandSlug(catalog, n))}">${esc(n)}</a>`).join("");
  }

  /* ---- offers rail: sale products with % badges ---- */
  const offersRail = document.getElementById("offersRail");
  if (offersRail) {
    const sales = (home.sales || []).filter((s) => catalog.bySlug.has(s.slug));
    const badges = {};
    sales.forEach((s) => { badges[s.slug] = { off: s.off }; });
    const list = sales.map((s) => catalog.bySlug.get(s.slug));
    if (list.length) {
      renderGrid(offersRail, list, { badges });
    } else {
      offersRail.remove();
      document.getElementById("offers")?.remove();
    }
  }

  /* ---- trends ---- */
  const trendsGrid = document.getElementById("trendsGrid");
  if (trendsGrid) {
    const arts = (content.articles || []).slice(0, 3);
    trendsGrid.innerHTML = arts.map((a) => `
      <a class="article-card" href="tendances.html#${encodeURIComponent(a.slug)}">
        <span class="date">${esc(a.date || "")}</span>
        <h3>${esc(a.title)}</h3>
        <p>${esc((a.excerpt || "").slice(0, 150))}…</p>
        <span class="head-link">${t("sec.readMore")} <span class="dir-arrow" aria-hidden="true">→</span></span>
      </a>`).join("");
  }

  bindWa(document);
}

function brandSlug(catalog, name) {
  const b = catalog.brands.find((x) => x.name === name);
  return b ? b.slug : name;
}

async function buildIndex(catalog) {
  const { buildIndex } = await import("../search.js");
  window.__index = buildIndex(catalog.products);
  return window.__index;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

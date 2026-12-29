/* product.js — detail page: gallery, meta, WhatsApp CTAs,
   related products, view tracking (feeds recommendations),
   Product JSON-LD injected for SEO.                              */
import { getCatalog, imgUrl, categoryTreeSlugs } from "../api.js";
import { renderGrid, breadcrumbs, bindWa, bindShare, shareChip, productUrl, catName, toast, icon, saleFor, syncDevisButtons } from "../ui.js";
import { trackView } from "../history.js";
import { t, isAr } from "../i18n.js";
import { msgProduct, openWa } from "../whatsapp.js";
import { CONFIG } from "../config.js";

const $ = (id) => document.getElementById(id);

export async function init() {
  const catalog = await getCatalog();
  const slug = new URLSearchParams(location.search).get("slug");
  const p = slug ? catalog.bySlug.get(slug) : null;

  if (!p) {
    $("pd").innerHTML = `<div class="empty" style="grid-column:1/-1">
      <h2>${t("p.notFound")}</h2><p>${t("p.notFoundSub")}</p>
      <a class="btn btn-primary" href="products.html">${t("p.backCatalog")}</a></div>`;
    return;
  }
  trackView(p.slug);

  /* ---- breadcrumbs ---- */
  const trail = [{ label: t("nav.products"), href: "products.html" }];
  (p.path || []).forEach((label, i) => {
    const s = (p.pathSlugs || [])[i];
    trail.push({ label, href: s ? `category.html?slug=${encodeURIComponent(s)}` : "" });
  });
  trail.push({ label: p.name });
  $("crumbs").innerHTML = breadcrumbs(trail).replace(/^<nav[^>]*>|<\/nav>$/g, "");

  /* ---- gallery: thumbs + prev/next arrows + cursor zoom lens ---- */
  const imgs = p.images.length ? p.images : [""];
  const originals = imgs.map((u) => imgUrl(u, "original"));
  const arrow = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  $("pdGallery").innerHTML = `
    <div class="pd-main" id="pdMain">
      <img id="pdMainImg" src="${esc(originals[0])}" data-fallbacks='${esc(JSON.stringify(originals.slice(1)))}'
        alt="${esc(p.name)}" decoding="async" onerror="window.imgFail&&imgFail(this)">
      ${imgs.length > 1 ? `
        <button class="pd-nav pd-prev" id="pdPrev" aria-label="${t("p.prev")}">${arrow("m14.5 5-7 7 7 7")}</button>
        <button class="pd-nav pd-next" id="pdNext" aria-label="${t("p.next")}">${arrow("m9.5 5 7 7-7 7")}</button>` : ""}
      <div class="pd-lens" id="pdLens" hidden></div>
      <span class="pd-zoomhint">${icon("search")} ${t("p.zoomHint")}</span>
    </div>
    ${imgs.length > 1 ? `<div class="pd-thumbs">${imgs.map((u, i) => `
      <button class="pd-thumb ${i === 0 ? "is-active" : ""}" data-i="${i}" aria-label="${t("p.gallery")} ${i + 1}">
        <img src="${esc(imgUrl(u, "thumb"))}" alt="" loading="lazy" onerror="this.parentElement.style.display='none'">
      </button>`).join("")}</div>` : ""}`;

  let curIdx = 0;
  const showImage = (i) => {
    curIdx = (i + imgs.length) % imgs.length;
    $("pdMainImg").src = imgUrl(imgs[curIdx], "original");
    $("pdGallery").querySelectorAll(".pd-thumb").forEach((x, k) =>
      x.classList.toggle("is-active", k === curIdx));
  };
  $("pdGallery").querySelectorAll(".pd-thumb").forEach((b) =>
    b.addEventListener("click", () => showImage(+b.dataset.i)));
  const prev = $("pdPrev"), next = $("pdNext");
  if (prev) prev.addEventListener("click", () => showImage(curIdx - 1));
  if (next) next.addEventListener("click", () => showImage(curIdx + 1));
  document.addEventListener("keydown", (e) => {
    if (!prev || document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    if (e.key === "ArrowLeft") showImage(curIdx - 1);
    if (e.key === "ArrowRight") showImage(curIdx + 1);
  });

  /* zoom lens — desktop pointer only (mirrors a pro product page) */
  const pdMain = $("pdMain"), lens = $("pdLens"), pdImg = $("pdMainImg");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (pdMain && lens && fine) {
    const Z = 2.4, L = 156;
    pdMain.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      /* the loupe must never sit on the prev/next arrows: it covered them and
         blocked image navigation — hide it while the pointer is on a control */
      if (e.target && e.target.closest && e.target.closest(".pd-nav")) {
        lens.hidden = true;
        pdMain.classList.remove("is-zooming");
        return;
      }
      const r = pdMain.getBoundingClientRect();
      const x = Math.min(Math.max(e.clientX - r.left, 0), r.width);
      const y = Math.min(Math.max(e.clientY - r.top, 0), r.height);
      lens.hidden = false;
      lens.style.width = `${L}px`;
      lens.style.height = `${L}px`;
      lens.style.left = `${x - L / 2}px`;
      lens.style.top = `${y - L / 2}px`;
      lens.style.backgroundImage = `url("${pdImg.currentSrc || pdImg.src}")`;
      lens.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
      lens.style.backgroundPosition = `${-(x * Z - L / 2)}px ${-(y * Z - L / 2)}px`;
      pdMain.classList.add("is-zooming");
    });
    pdMain.addEventListener("pointerleave", () => {
      lens.hidden = true;
      pdMain.classList.remove("is-zooming");
    });
  }

  /* ---- info ---- */
  const catLink = p.categorySlug ? `category.html?slug=${encodeURIComponent(p.categorySlug)}` : "products.html";
  const sale = saleFor(p.slug);
  $("pdInfo").innerHTML = `
    ${p.brand ? `<span class="p-card-brand">${esc(p.brand)}</span>` : ""}
    <h1>${esc(p.name)}</h1>
    <div class="pd-meta">
      <span class="pd-stock ${p.stock ? "" : "out"}">${p.stock ? "● " + t("p.inStock") : "○ " + t("p.outStock")}</span>
      <a class="chip" href="${catLink}">${icon("folder")} ${esc(p.category)}</a>
      ${p.sku ? `<span class="chip">${t("p.sku")} : ${esc(p.sku)}</span>` : ""}
      ${(p.attributes || []).map((a) => `<span class="chip">${esc(a)}</span>`).join("")}
    </div>
    <div class="pd-price">
      <div><strong>${t("p.askPrice")}</strong><br><small style="color:var(--muted)">${t("sec.quoteSub").slice(0, 90)}…</small></div>
      ${sale ? `<span class="sale-tag sale-hot">−${sale.off}%</span>` : `<span class="sale-tag">${icon("bolt")} ${t("top.quote48")}</span>`}
    </div>
    <div class="pd-ctas">
      <button class="btn btn-wa btn-lg" data-wa="product" data-intent="order" data-ctx='${esc(JSON.stringify(p))}'>
        ${icon("chat")} ${t("p.orderWa")}</button>
      <a class="btn btn-primary btn-lg" href="quote.html?product=${encodeURIComponent(p.slug)}">${t("p.quote")}</a>
      <div class="row pd-share-row">
        <button class="btn btn-ghost btn-lg" data-add-devis="${esc(p.slug)}">${icon("plus")}<span class="devis-label">${t("p.addDevis")}</span></button>
        ${shareChip(p, "is-lg")}
        <a class="btn btn-ghost" href="${waShare(p)}" target="_blank" rel="noopener">${icon("chat")} ${t("share.wa")}</a>
      </div>
    </div>
    <h3 class="pd-h">${t("p.description")}</h3>
    <p class="pd-desc">${esc(p.description)}</p>
    ${(p.specs || []).length || Object.keys(p.variants || {}).length ? `<h3 class="pd-h">${t("p.specs")}</h3>
      <table class="pd-specs"><tbody>${[
        ...(p.specs || []).map(([k, v]) =>
          `<tr><th scope="row"><bdi>${esc(k)}</bdi></th><td><bdi>${esc(v)}</bdi></td></tr>`),
        ...Object.entries(p.variants || {}).map(([g, vals]) => {
          const shown = vals.slice(0, 8), rest = vals.length - shown.length;
          return `<tr><th scope="row"><bdi>${esc(g)}</bdi></th><td><bdi>${esc(shown.join(" · "))}` +
            (rest > 0 ? ` … (+${rest})` : "") + `</bdi></td></tr>`;
        }),
      ].join("")}</tbody></table>` : ""}`;

  /* ---- related: same category first, then co-viewed ---- */
  const relSlugs = (p.related || []).filter((s) => catalog.bySlug.has(s) && s !== p.slug);
  let related = relSlugs.map((s) => catalog.bySlug.get(s));
  if (related.length < 4) {
    const sameCat = catalog.products.filter((x) =>
      x.slug !== p.slug && categoryTreeSlugs(catalog, p.categorySlug).includes(x.categorySlug) &&
      !related.includes(x));
    related = related.concat(sameCat).slice(0, 8);
  }
  if (related.length) {
    renderGrid($("relatedGrid"), related.slice(0, 8), {});
    $("relatedSection").hidden = false;
  }
  syncDevisButtons(document);

  /* ---- SEO: real Product JSON-LD + breadcrumbs ---- */
  const pageUrl = productUrl(p.slug);
  const crumbs = [{ name: t("nav.home"), url: "index.html" },
    { name: t("nav.products"), url: "products.html" },
    ...(p.path || []).map((label, i) => ({
      name: label,
      url: p.pathSlugs?.[i] ? `category.html?slug=${encodeURIComponent(p.pathSlugs[i])}` : "products.html",
    })),
    { name: p.name }];
  const ld = document.createElement("script");
  ld.type = "application/ld+json";
  ld.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    description: (p.description || "").slice(0, 300),
    image: p.images.slice(0, 3),
    url: pageUrl,
    offers: { "@type": "Offer", priceCurrency: "MAD", availability: p.stock ? "https://schema.org/InStock" : "https://schema.org/PreOrder" },
  });
  document.head.appendChild(ld);

  const bc = document.createElement("script");
  bc.type = "application/ld+json";
  bc.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem", position: i + 1,
      name: c.name,
      item: new URL(c.url, pageUrl).href,
    })),
  });
  document.head.appendChild(bc);

  document.title = `${p.name}${p.brand ? " " + p.brand : ""} — ${CONFIG.BRAND.name}`;

  /* canonical + og:url follow the real product URL (slug in query) */
  const can = document.querySelector('link[rel="canonical"]');
  if (can) can.href = pageUrl;
  const ogUrl = document.querySelector('meta[property="og:url"]');
  if (ogUrl) ogUrl.setAttribute("content", pageUrl);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", document.title);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute("content", (p.description || "").slice(0, 200));

  bindWa($("pdInfo"));
  bindShare($("pdInfo"));
}

/** Pre-filled WhatsApp share link for this product. */
function waShare(p) {
  const msg = `${p.name} — ${CONFIG.BRAND.name}\n${productUrl(p.slug)}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

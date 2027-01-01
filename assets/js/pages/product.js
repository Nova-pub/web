/* product.js — detail page: gallery, meta, unified option
   configurator (color + all variants + qty) BEFORE command CTAs,
   buttons disabled until all required options are selected,
   WhatsApp CTAs, specs table, related products, JSON-LD.        */
import { getProductBundle, imgUrl } from "../api.js";
import { renderGrid, breadcrumbs, bindWa, bindShare, shareChip, productUrl, toast, icon, saleFor, syncDevisButtons } from "../ui.js";
import { trackView } from "../history.js";
import { t, isAr } from "../i18n.js";
import { getVariantGroups, cleanSku } from "../swatches.js";
import { addToCart, hasSlugInCart, onCartChange } from "../cart.js";
import { CONFIG } from "../config.js";

const $ = (id) => document.getElementById(id);

export async function init() {
  const slug = new URLSearchParams(location.search).get("slug");
  const bundle = await getProductBundle(slug);
  const p = bundle && bundle.product;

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
  const mids = imgs.map((u) => imgUrl(u, "md"));
  const smalls = imgs.map((u) => imgUrl(u, "sm"));
  const mainSizes = "(max-width: 720px) 92vw, 560px";
  const mainSrcset = (i) => {
    const sm = smalls[i], md = mids[i];
    return sm && md && sm !== md ? `${esc(sm)} 400w, ${esc(md)} 600w` : "";
  };
  const arrow = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  $("pdGallery").innerHTML = `
    <div class="pd-main" id="pdMain">
      <img id="pdMainImg" src="${esc(mids[0])}"${mainSrcset(0) ? ` srcset="${mainSrcset(0)}" sizes="${mainSizes}"` : ""} width="600" height="600" fetchpriority="high"
        data-fallbacks='${esc(JSON.stringify(mids.slice(1)))}'
        alt="${esc(p.name)}" decoding="async" onerror="window.imgFail&&imgFail(this)">
      ${imgs.length > 1 ? `
        <button class="pd-nav pd-prev" id="pdPrev" aria-label="${t("p.prev")}">${arrow("m14.5 5-7 7 7 7")}</button>
        <button class="pd-nav pd-next" id="pdNext" aria-label="${t("p.next")}">${arrow("m9.5 5 7 7-7 7")}</button>` : ""}
      <div class="pd-lens" id="pdLens" hidden></div>
      <span class="pd-zoomhint">${icon("search")} ${t("p.zoomHint")}</span>
      <button class="pd-full" id="pdFull" type="button" aria-label="${t("p.fullscreen")}">${icon("expand")}</button>
    </div>
    ${imgs.length > 1 ? `<div class="pd-thumbs">${imgs.map((u, i) => `
      <button class="pd-thumb ${i === 0 ? "is-active" : ""}" data-i="${i}" aria-label="${t("p.gallery")} ${i + 1}">
        <img src="${esc(imgUrl(u, "thumb"))}" width="150" height="150" alt="" loading="lazy" onerror="this.parentElement.style.display='none'">
      </button>`).join("")}</div>` : ""}`;

  let curIdx = 0;

  /* ---- fullscreen lightbox (tap image on touch, expand button anywhere) ---- */
  const lb = document.createElement("div");
  lb.className = "pd-lb"; lb.id = "pdLb"; lb.hidden = true;
  lb.tabIndex = -1;
  lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", t("p.gallery"));
  lb.innerHTML = `
    <button class="pd-lb-close" id="pdLbClose" type="button" aria-label="${t("nav.close")}">${icon("close")}</button>
    ${imgs.length > 1 ? `<button class="pd-lb-nav pd-lb-prev" id="pdLbPrev" type="button" aria-label="${t("p.prev")}">${arrow("m14.5 5-7 7 7 7")}</button>
    <button class="pd-lb-nav pd-lb-next" id="pdLbNext" type="button" aria-label="${t("p.next")}">${arrow("m9.5 5 7 7-7 7")}</button>` : ""}
    <img class="pd-lb-img" id="pdLbImg" alt="${esc(p.name)}" draggable="false" onerror="window.imgFail&&imgFail(this)">
    <div class="pd-lb-lens" id="pdLbLens" hidden></div>
    ${imgs.length > 1 ? `<span class="pd-lb-count" id="pdLbCount"></span>` : ""}`;
  document.body.appendChild(lb);
  const lbImg = $("pdLbImg"), lbLens = $("pdLbLens"), lbCount = $("pdLbCount");
  let lbOpener = null;

  const syncLb = () => {
    if (lb.hidden) return;
    const src = imgUrl(imgs[curIdx], "original");
    if (lbImg.getAttribute("src") !== src) lbImg.src = src;
    if (lbCount) lbCount.textContent = `${curIdx + 1} / ${imgs.length}`;
  };
  const openLb = () => {
    if (!lb.hidden) return;
    lbOpener = document.activeElement;
    lb.hidden = false;
    document.documentElement.classList.add("lb-open");
    lbImg.src = imgUrl(imgs[curIdx], "original");
    if (lbCount) lbCount.textContent = `${curIdx + 1} / ${imgs.length}`;
    // focus the dialog itself so no focus ring is painted on the close button
    lb.focus({ preventScroll: true });
  };
  const closeLb = () => {
    if (lb.hidden) return;
    lb.hidden = true;
    lbLens.hidden = true;
    document.documentElement.classList.remove("lb-open");
    if (lbOpener && lbOpener.focus) lbOpener.focus({ preventScroll: true });
  };

  const showImage = (i) => {
    curIdx = (i + imgs.length) % imgs.length;
    const mainImg = $("pdMainImg");
    mainImg.src = imgUrl(imgs[curIdx], "md");
    const ss = mainSrcset(curIdx);
    if (ss) { mainImg.setAttribute("srcset", ss); mainImg.setAttribute("sizes", mainSizes); }
    else { mainImg.removeAttribute("srcset"); mainImg.removeAttribute("sizes"); }
    $("pdGallery").querySelectorAll(".pd-thumb").forEach((x, k) =>
      x.classList.toggle("is-active", k === curIdx));
    syncLb();
  };
  $("pdGallery").querySelectorAll(".pd-thumb").forEach((b) =>
    b.addEventListener("click", () => showImage(+b.dataset.i)));
  const prev = $("pdPrev"), next = $("pdNext");
  if (prev) prev.addEventListener("click", () => showImage(curIdx - 1));
  if (next) next.addEventListener("click", () => showImage(curIdx + 1));
  document.addEventListener("keydown", (e) => {
    if (!prev || document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    if (e.key === "ArrowLeft") showImage(isAr() ? curIdx + 1 : curIdx - 1);
    if (e.key === "ArrowRight") showImage(isAr() ? curIdx - 1 : curIdx + 1);
  });

  $("pdFull").addEventListener("click", openLb);
  $("pdLbClose").addEventListener("click", closeLb);
  if ($("pdLbPrev")) $("pdLbPrev").addEventListener("click", () => showImage(curIdx - 1));
  if ($("pdLbNext")) $("pdLbNext").addEventListener("click", () => showImage(curIdx + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) closeLb(); });

  /* swipe: left/right = next/prev (mirrored in RTL), up/down = close */
  let touch0 = null;
  const swallowClick = () => {
    // a synthetic click a swipe may fire right after closing could land on
    // the page behind the lightbox and reopen it — swallow that one click
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    document.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", stop, true), 250);
  };
  lb.addEventListener("touchstart", (e) => {
    touch0 = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (!touch0) return;
    const t0 = e.changedTouches[0];
    const dx = t0.clientX - touch0.x, dy = t0.clientY - touch0.y;
    touch0 = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (Math.abs(dx) > 45 && imgs.length > 1) {
        const fwd = isAr() ? dx > 0 : dx < 0;
        showImage(curIdx + (fwd ? 1 : -1));
        swallowClick();
      }
    } else if (Math.abs(dy) > 60) {
      closeLb();
      swallowClick();
    }
  }, { passive: true });

  /* zoom lens — desktop pointer only (main image + lightbox) */
  const pdMain = $("pdMain"), lens = $("pdLens"), pdImg = $("pdMainImg");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  if (pdMain && lens && fine) {
    const Z = 3;
    let raf = 0, at = null;
    const draw = () => {
      raf = 0;
      const mr = pdMain.getBoundingClientRect();
      const ir = pdImg.getBoundingClientRect();
      const cs = getComputedStyle(pdImg);
      const padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
      const padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
      const boxW = ir.width - padL - padR, boxH = ir.height - padT - padB;
      const nw = pdImg.naturalWidth || boxW, nh = pdImg.naturalHeight || boxH;
      const s = Math.min(boxW / nw, boxH / nh);
      const dw = nw * s, dh = nh * s;
      /* drawn (object-fit: contain) image origin, in .pd-main coordinates */
      const offX = ir.left - mr.left + padL + (boxW - dw) / 2;
      const offY = ir.top - mr.top + padT + (boxH - dh) / 2;
      const px = clamp(at.x - offX, 0, dw), py = clamp(at.y - offY, 0, dh);
      const L = Math.max(150, Math.min(236, Math.round(mr.width - 24)));
      const lx = clamp(at.x, L / 2, Math.max(L / 2, mr.width - L / 2));
      const ly = clamp(at.y, L / 2, Math.max(L / 2, mr.height - L / 2));
      lens.hidden = false;
      lens.style.width = `${L}px`;
      lens.style.height = `${L}px`;
      lens.style.left = `${lx - L / 2}px`;
      lens.style.top = `${ly - L / 2}px`;
      lens.style.backgroundImage = `url("${imgUrl(imgs[curIdx], "original")}")`;
      lens.style.backgroundSize = `${dw * Z}px ${dh * Z}px`;
      lens.style.backgroundPosition = `${(at.x - (lx - L / 2)) - px * Z}px ${(at.y - (ly - L / 2)) - py * Z}px`;
      pdMain.classList.add("is-zooming");
    };
    pdMain.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      if (e.target && e.target.closest && e.target.closest(".pd-nav, .pd-full")) {
        lens.hidden = true;
        pdMain.classList.remove("is-zooming");
        return;
      }
      const mr = pdMain.getBoundingClientRect();
      at = { x: clamp(e.clientX - mr.left, 0, mr.width), y: clamp(e.clientY - mr.top, 0, mr.height) };
      if (!raf) raf = requestAnimationFrame(draw);
    });
    pdMain.addEventListener("pointerleave", () => {
      lens.hidden = true;
      pdMain.classList.remove("is-zooming");
    });
  }
  if (!fine) {
    pdMain.addEventListener("click", (e) => {
      if (e.target.closest(".pd-nav, .pd-full")) return;
      openLb();
    });
  }
  /* lightbox lens (desktop): magnify the fullscreen image under the cursor */
  if (fine) {
    const Z = 2.2;
    let raf = 0, at = null;
    const drawLb = () => {
      raf = 0;
      const r = lbImg.getBoundingClientRect();
      if (!r.width || !r.height) { lbLens.hidden = true; return; }
      lbLens.hidden = false;
      const D = lbLens.offsetWidth || 280;
      const cs = getComputedStyle(lbImg);
      const padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
      const padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
      /* content box = the photo itself (padding is the white frame) */
      const ix = r.left + padL, iy = r.top + padT;
      const iw = r.width - padL - padR, ih = r.height - padT - padB;
      const px = clamp(at.x - ix, 0, iw), py = clamp(at.y - iy, 0, ih);
      const lx = clamp(at.x, ix + D / 2, Math.max(ix + D / 2, ix + iw - D / 2));
      const ly = clamp(at.y, iy + D / 2, Math.max(iy + D / 2, iy + ih - D / 2));
      lbLens.style.left = `${lx - D / 2}px`;
      lbLens.style.top = `${ly - D / 2}px`;
      lbLens.style.backgroundImage = `url("${lbImg.currentSrc || lbImg.src}")`;
      lbLens.style.backgroundSize = `${iw * Z}px ${ih * Z}px`;
      lbLens.style.backgroundPosition = `${(at.x - (lx - D / 2)) - px * Z}px ${(at.y - (ly - D / 2)) - py * Z}px`;
    };
    lb.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      if (e.target !== lbImg) { lbLens.hidden = true; return; }
      at = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(drawLb);
    });
    lb.addEventListener("pointerleave", () => { lbLens.hidden = true; });
  }

  /* ---- product metadata & normalized option groups ---- */
  const catLink = p.categorySlug ? `category.html?slug=${encodeURIComponent(p.categorySlug)}` : "products.html";
  const sale = saleFor(p.slug);
  const sku = cleanSku(p.sku);
  const waCtx = { slug: p.slug, name: p.name, brand: p.brand, sku };

  const groups = getVariantGroups(p);
  const requiredGroups = groups.filter((g) => !g.fixed);
  const hasGroups = groups.length > 0;
  const hasRequired = requiredGroups.length > 0;

  /* initial selection state: auto-select single-value (fixed) groups */
  const selectedOptions = {};
  let activeColor = "";
  let activeColorBg = "";
  for (const g of groups) {
    if (g.fixed && !g.isColor) {
      selectedOptions[g.label] = g.values[0];
    }
  }

  const qtyBlockHtml = `
    <div class="pd-qty-row">
      <label for="pdQty">${t("p.qty")}</label>
      <div class="pd-qty">
        <button type="button" id="pdQtyDec" aria-label="${t("p.qtyDec")}">−</button>
        <input id="pdQty" type="number" min="1" max="999" step="1" value="1" inputmode="numeric">
        <button type="button" id="pdQtyInc" aria-label="${t("p.qtyInc")}">+</button>
      </div>
    </div>`;

  const renderGroupHtml = (g, idx) => {
    const stepNum = idx + 1;
    if (g.isColor) {
      return `
      <div class="cfg-group pd-swatches" id="pdSwatches" data-cfg-group="${idx}" data-required="1">
        <div class="cfg-group-head">
          <span class="cfg-step">${stepNum}</span>
          <strong class="cfg-label"><bdi>${esc(g.label)}</bdi></strong>
          <span class="sw-count">${g.values.length} ${t("p.colorsCount")}</span>
          <span class="cfg-state is-req" id="cfgState-${idx}">${t("p.required")}</span>
          <span class="cfg-chosen" id="cfgChosen-${idx}"></span>
        </div>
        ${g.values.length > 12 ? `<input type="search" class="sw-search" id="swSearch" placeholder="${t("p.colorSearch")}" aria-label="${t("p.colorSearch")}">` : ""}
        <div class="sw-selected" id="swSelected" hidden>
          <span class="sw-sel-dot" id="swSelDot"></span>
          <span>${t("p.selectedColor")} : <strong id="swSelName"></strong></span>
        </div>
        <div class="swatch-grid" id="swatchGrid">
          ${g.swatches.map((sw, sIdx) => `
            <button type="button" class="swatch-card" data-sw-idx="${sIdx}"
              aria-pressed="false"
              data-sw-q="${esc(`${sw.code} ${sw.label} ${sw.ral} ${sw.finish}`.toLowerCase())}"
              title="${esc([sw.code, sw.label, sw.finish, sw.ral].filter(Boolean).join(" · "))}">
              <span class="swatch-chip${sw.finish === "Transparent" ? " is-trans" : ""}" style="background:${esc(sw.bg)}">
                ${sw.code ? `<b class="${sw.darkText ? "dk" : "lt"}">${esc(sw.code)}</b>` : ""}
              </span>
              <span class="swatch-lbl">${esc(sw.label)}</span>
              ${(sw.ral || sw.finish) ? `<small>${sw.ral ? `<bdi dir="ltr">${esc(sw.ral)}</bdi>` : esc(sw.finish)}</small>` : ""}
            </button>`).join("")}
        </div>
        <p class="sw-empty" id="swEmpty" hidden>${t("p.noColorMatch")}</p>
      </div>`;
    }

    if (g.fixed) {
      return `
      <div class="cfg-group is-done" data-cfg-group="${idx}" data-required="0">
        <div class="cfg-group-head">
          <span class="cfg-step is-ok">${icon("check")}</span>
          <strong class="cfg-label"><bdi>${esc(g.label)}</bdi></strong>
          <span class="cfg-state is-fixed">${t("p.fixedOption")}</span>
          <span class="cfg-chosen"><bdi>${esc(g.values[0])}</bdi></span>
        </div>
        <div class="opt-pills">
          <span class="opt-pill is-active is-fixed"><bdi>${esc(g.values[0])}</bdi></span>
        </div>
      </div>`;
    }

    return `
      <div class="cfg-group" data-cfg-group="${idx}" data-required="1">
        <div class="cfg-group-head">
          <span class="cfg-step">${stepNum}</span>
          <strong class="cfg-label"><bdi>${esc(g.label)}</bdi></strong>
          <span class="cfg-state is-req" id="cfgState-${idx}">${t("p.required")}</span>
          <span class="cfg-chosen" id="cfgChosen-${idx}"></span>
        </div>
        <div class="opt-pills" role="group" aria-label="${esc(g.label)}">
          ${g.values.map((val, vIdx) => `
            <button type="button" class="opt-pill" data-opt-group="${idx}" data-opt-idx="${vIdx}" aria-pressed="false">
              <bdi>${esc(val)}</bdi>
            </button>`).join("")}
        </div>
      </div>`;
  };

  const configuratorHtml = hasGroups ? `
    <section class="pd-config" id="pdConfig" aria-label="${t("p.configureTitle")}">
      <div class="cfg-head">
        <div class="cfg-title-wrap">
          <span class="cfg-ico">${icon("sliders")}</span>
          <strong>${t("p.configureTitle")}</strong>
        </div>
        <span class="cfg-progress" id="cfgProgress"></span>
      </div>
      <div class="cfg-groups">
        ${groups.map(renderGroupHtml).join("")}
      </div>
      <div class="cfg-foot">
        ${qtyBlockHtml}
        <div class="cfg-status" id="pdConfigStatus" role="status" aria-live="polite"></div>
      </div>
    </section>` : qtyBlockHtml;

  const specsRows = (p.specs || []).map(([k, v]) =>
    `<tr><th scope="row"><bdi>${esc(k)}</bdi></th><td><bdi>${esc(v)}</bdi></td></tr>`).join("");

  $("pdInfo").innerHTML = `
    ${p.brand ? `<span class="p-card-brand">${esc(p.brand)}</span>` : ""}
    <h1>${esc(p.name)}</h1>
    <div class="pd-meta">
      <span class="pd-stock ${p.stock ? "" : "out"}">${p.stock ? "● " + t("p.inStock") : "○ " + t("p.outStock")}</span>
      <a class="chip" href="${catLink}">${icon("folder")} ${esc(p.category)}</a>
      ${sku ? `<span class="chip">${t("p.sku")} : <bdi dir="ltr">${esc(sku)}</bdi></span>` : ""}
      ${(p.attributes || []).map((a) => `<span class="chip">${esc(a)}</span>`).join("")}
    </div>
    <div class="pd-price">
      <div><strong>${t("p.askPrice")}</strong><br><small style="color:var(--muted);font-weight:500">${t("p.priceSub")}</small></div>
      ${sale ? `<span class="sale-tag sale-hot">−${sale.off}%</span>` : `<span class="sale-tag">${icon("bolt")} ${t("top.quote48")}</span>`}
    </div>
    ${configuratorHtml}
    <div class="pd-ctas${hasRequired ? " is-locked" : ""}" id="pdCtas">
      <button class="btn btn-wa btn-lg" id="pdOrderWa" data-wa="product" data-intent="order"
        data-ctx='${esc(JSON.stringify({ ...waCtx, _qty: 1, _selectedOptions: selectedOptions }))}'
        ${hasRequired ? 'disabled aria-disabled="true"' : ""}>
        ${icon("chat")} ${t("p.orderWa")}</button>
      <a class="btn btn-primary btn-lg${hasRequired ? " is-disabled" : ""}" id="pdQuoteLink"
        href="quote.html?product=${encodeURIComponent(p.slug)}&qty=1"
        ${hasRequired ? 'aria-disabled="true" tabindex="-1"' : ""}>${t("p.quote")}</a>
      <div class="row pd-share-row">
        <button class="btn btn-ghost btn-lg" id="pdAddDevis" data-product-devis="${esc(p.slug)}"
          aria-label="${t("p.addDevis")}"
          ${hasRequired ? 'disabled aria-disabled="true"' : ""}>${icon("cartPlus")}<span class="devis-label">${t("p.addDevis")}</span></button>
        ${shareChip(p, "is-lg")}
      </div>
    </div>
    <h2 class="pd-h">${t("p.description")}</h2>
    <p class="pd-desc">${esc(p.description)}</p>
    ${specsRows ? `<h2 class="pd-h">${t("p.specs")}</h2>
      <table class="pd-specs"><tbody>${specsRows}</tbody></table>` : ""}`;

  /* ---- configuration state, live progress & CTA locking ---- */
  const qtyInput = $("pdQty");
  const qtyDec = $("pdQtyDec");
  const qtyInc = $("pdQtyInc");
  const ctasBox = $("pdCtas");
  const orderBtn = $("pdOrderWa");
  const quoteLink = $("pdQuoteLink");
  const devisBtn = $("pdAddDevis");
  const progressEl = $("cfgProgress");
  const statusEl = $("pdConfigStatus");

  const readQty = () => {
    const raw = Math.floor(Number(qtyInput?.value) || 1);
    const q = Math.max(1, Math.min(999, raw));
    if (qtyInput) qtyInput.value = String(q);
    return q;
  };

  const missingGroups = () => requiredGroups.filter((g) =>
    g.isColor ? !activeColor : !selectedOptions[g.label]);

  const isComplete = () => missingGroups().length === 0;

  const setCommandButtonsEnabled = (enabled) => {
    ctasBox?.classList.toggle("is-locked", !enabled);
    if (orderBtn) {
      orderBtn.disabled = !enabled;
      orderBtn.setAttribute("aria-disabled", String(!enabled));
    }
    if (devisBtn) {
      devisBtn.disabled = !enabled;
      devisBtn.setAttribute("aria-disabled", String(!enabled));
    }
    if (quoteLink) {
      quoteLink.classList.toggle("is-disabled", !enabled);
      quoteLink.setAttribute("aria-disabled", String(!enabled));
      if (enabled) quoteLink.removeAttribute("tabindex");
      else quoteLink.setAttribute("tabindex", "-1");
    }
  };

  const syncProductState = () => {
    const q = readQty();
    const miss = missingGroups();
    const ready = miss.length === 0;
    const totalReq = requiredGroups.length;
    const doneReq = totalReq - miss.length;

    setCommandButtonsEnabled(ready);

    if (progressEl) {
      if (ready) {
        progressEl.className = "cfg-progress is-ready";
        progressEl.innerHTML = `${icon("check")} ${t("p.configReady")}`;
      } else {
        const rem = miss.length;
        progressEl.className = "cfg-progress is-pending";
        progressEl.textContent = `${doneReq}/${totalReq} · ${rem} ${rem === 1 ? t("p.configOneRemaining") : t("p.configRemaining")}`;
      }
    }

    if (statusEl) {
      if (ready) {
        const summary = [
          activeColor ? `\u2066${activeColor}\u2069` : "",
          ...Object.entries(selectedOptions).map(([k, v]) => `${k} : \u2066${v}\u2069`),
        ].filter(Boolean);
        statusEl.className = "cfg-status is-ready";
        statusEl.innerHTML = `${icon("check")} <span><strong>${t("p.configSummary")} :</strong> ${esc(summary.join(" · "))} <b>× ${q}</b></span>`;
      } else {
        statusEl.className = "cfg-status is-pending";
        statusEl.innerHTML = `<span><strong>${t("p.configMissing")} :</strong> ${esc(miss.map((g) => g.label).join(" · "))}</span>`;
      }
    }

    if (orderBtn) {
      const ctx = { ...waCtx, _qty: q, _selectedOptions: { ...selectedOptions } };
      if (activeColor) ctx._selectedColor = activeColor;
      orderBtn.dataset.ctx = JSON.stringify(ctx);
    }

    if (quoteLink) {
      const params = new URLSearchParams({ product: p.slug, qty: String(q) });
      if (activeColor) params.set("color", activeColor);
      if (Object.keys(selectedOptions).length) params.set("opts", JSON.stringify(selectedOptions));
      quoteLink.href = `quote.html?${params.toString()}`;
    }

    if (devisBtn) {
      const on = hasSlugInCart(p.slug);
      devisBtn.classList.toggle("is-added", on);
      const lbl = devisBtn.querySelector(".devis-label");
      if (lbl) {
        lbl.textContent = on && !hasRequired ? t("p.inDevis") : t("p.addDevis");
        devisBtn.setAttribute("aria-label", lbl.textContent); // label span is hidden on phones
      }
    }
  };

  const highlightMissing = () => {
    const miss = missingGroups();
    if (!miss.length) return true;
    let firstEl = null;
    groups.forEach((g, idx) => {
      const el = $("pdConfig")?.querySelector(`[data-cfg-group="${idx}"]`);
      const isMiss = miss.includes(g);
      el?.classList.toggle("is-required", isMiss);
      if (isMiss && !firstEl) firstEl = el;
    });
    firstEl?.scrollIntoView({ behavior: "smooth", block: "center" });
    toast(t("p.optionsRequired"));
    return false;
  };

  /* wire quantity stepper */
  qtyDec?.addEventListener("click", () => {
    if (qtyInput) qtyInput.value = String(Math.max(1, readQty() - 1));
    syncProductState();
  });
  qtyInc?.addEventListener("click", () => {
    if (qtyInput) qtyInput.value = String(Math.min(999, readQty() + 1));
    syncProductState();
  });
  qtyInput?.addEventListener("change", syncProductState);
  qtyInput?.addEventListener("input", () => {
    if (!qtyInput.value) return;
    syncProductState();
  });

  /* wire non-color option pills */
  groups.forEach((g, idx) => {
    if (g.isColor || g.fixed) return;
    const grpEl = $("pdConfig")?.querySelector(`[data-cfg-group="${idx}"]`);
    const stateBadge = $(`cfgState-${idx}`);
    const chosenEl = $(`cfgChosen-${idx}`);
    grpEl?.addEventListener("click", (e) => {
      const btn = e.target.closest(".opt-pill[data-opt-idx]");
      if (!btn) return;
      const val = g.values[Number(btn.dataset.optIdx)];
      if (!val) return;
      grpEl.querySelectorAll(".opt-pill").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      selectedOptions[g.label] = val;
      grpEl.classList.remove("is-required");
      grpEl.classList.add("is-done");
      const stepEl = grpEl.querySelector(".cfg-step");
      if (stepEl) { stepEl.classList.add("is-ok"); stepEl.innerHTML = icon("check"); }
      if (stateBadge) stateBadge.hidden = true;
      if (chosenEl) chosenEl.innerHTML = `<bdi>${esc(val)}</bdi>`;
      syncProductState();
    });
  });

  /* wire color swatch picker */
  const colorIdx = groups.findIndex((g) => g.isColor);
  if (colorIdx >= 0) {
    const colorGroup = groups[colorIdx];
    const swBox = $("pdSwatches");
    const grid = $("swatchGrid");
    const selBox = $("swSelected");
    const selDot = $("swSelDot");
    const selName = $("swSelName");
    const stateBadge = $(`cfgState-${colorIdx}`);
    const chosenEl = $(`cfgChosen-${colorIdx}`);
    const searchEl = $("swSearch");
    const emptyEl = $("swEmpty");

    grid?.addEventListener("click", (e) => {
      const card = e.target.closest(".swatch-card");
      if (!card) return;
      const sw = colorGroup.swatches[Number(card.dataset.swIdx)];
      if (!sw) return;
      grid.querySelectorAll(".swatch-card.is-active").forEach((el) => {
        el.classList.remove("is-active");
        el.setAttribute("aria-pressed", "false");
      });
      card.classList.add("is-active");
      card.setAttribute("aria-pressed", "true");
      const nice = [sw.code, sw.label].filter(Boolean).join(" — ");
      activeColor = nice;
      activeColorBg = sw.bg;
      selDot.style.background = sw.bg;
      selName.textContent = [nice, sw.ral || sw.finish].filter(Boolean).join(" · ");
      selBox.hidden = false;
      swBox?.classList.remove("is-required");
      swBox?.classList.add("is-done");
      const stepEl = swBox?.querySelector(".cfg-step");
      if (stepEl) { stepEl.classList.add("is-ok"); stepEl.innerHTML = icon("check"); }
      if (stateBadge) stateBadge.hidden = true;
      if (chosenEl) chosenEl.innerHTML = `<bdi>${esc(nice)}</bdi>`;
      syncProductState();
    });
    searchEl?.addEventListener("input", () => {
      const q = searchEl.value.trim().toLowerCase();
      let shown = 0;
      grid.querySelectorAll(".swatch-card").forEach((c) => {
        const hit = !q || (c.dataset.swQ || "").includes(q);
        c.hidden = !hit;
        if (hit) shown++;
      });
      if (emptyEl) emptyEl.hidden = shown > 0;
    });
  }

  /* wire command buttons (double-guarded with disabled state + JS check) */
  devisBtn?.addEventListener("click", () => {
    if (!highlightMissing()) return;
    const q = readQty();
    addToCart(p.slug, q, {
      color: activeColor,
      colorBg: activeColorBg,
      options: selectedOptions,
    });
    const parts = [
      activeColor,
      ...Object.values(selectedOptions),
    ].filter(Boolean);
    toast(parts.length
      ? `${t("cart.added")} : \u2066${parts.join(" · ")} × ${q}\u2069`
      : `${t("cart.added")} × ${q}`);
    syncProductState();
    syncDevisButtons(document);
  });

  orderBtn?.addEventListener("click", (e) => {
    syncProductState();
    if (!isComplete()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      highlightMissing();
    }
  }, true);

  quoteLink?.addEventListener("click", (e) => {
    syncProductState();
    if (!isComplete()) {
      e.preventDefault();
      highlightMissing();
    }
  });

  onCartChange(syncProductState);
  syncProductState();

  const qs = new URLSearchParams(location.search);
  if ((qs.get("pickOptions") === "1" || qs.get("pickColor") === "1") && hasRequired) {
    setTimeout(() => highlightMissing(), 180);
  }

  /* ---- related: resolved by the sync into the product bundle ---- */
  const related = (bundle.related || []).slice(0, 8);
  if (related.length) {
    renderGrid($("relatedGrid"), related, {});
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
    sku: sku,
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

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

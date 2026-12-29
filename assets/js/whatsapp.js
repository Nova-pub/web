/* ============================================================
   whatsapp.js — every client action funnels to YOUR WhatsApp.
   Builds wa.me links with pre-written, contextual messages.
   ============================================================ */
import { CONFIG } from "./config.js";
import { trackWa } from "./history.js";
import { isAr, t } from "./i18n.js";
import { cleanSku } from "./swatches.js";

export function waLink(message) {
  const base = `https://wa.me/${CONFIG.WHATSAPP}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

const sign = () => `\n\n— ${CONFIG.BRAND.name} (${CONFIG.WHATSAPP_DISPLAY})`;

/** Generic greeting from a page. */
export function msgGeneral(source) {
  const ar = isAr();
  return ar
    ? `السلام عليكم، أود الاستفسار عن منتجاتكم.${source ? `\nأنا من صفحة: ${source}` : ""}${sign()}`
    : `Bonjour, je souhaite avoir des informations sur vos produits.${source ? `\nJe vous écris depuis : ${source}` : ""}${sign()}`;
}

/** Product inquiry — includes name, ref, optional selected color, options, quantity and deep link. */
export function msgProduct(p, intent = "info", opts = {}) {
  const ar = isAr();
  const url = `${location.origin}${location.pathname.replace(/[^/]*$/, "")}product.html?slug=${p.slug}`;
  const sku = cleanSku(p.sku);
  const color = opts.color || p._selectedColor || "";
  const options = opts.options || p._selectedOptions || {};
  const optLines = Object.entries(options)
    .filter(([, v]) => v && String(v).trim())
    .map(([k, v]) => ar ? `• ${k}: ${v}` : `• ${k} : ${v}`);
  const qty = Math.max(0, Math.floor(Number(opts.qty ?? p._qty ?? 0) || 0));
  if (ar) {
    const head = intent === "sample"
      ? "السلام عليكم، أود طلب عيّنة من هذا المنتج:"
      : intent === "order"
        ? "السلام عليكم، أود طلب هذا المنتج:"
        : "السلام عليكم، أود معلومات حول هذا المنتج:";
    return [
      head,
      `• ${p.name}`,
      p.brand ? `• العلامة: ${p.brand}` : "",
      sku ? `• المرجع: ${sku}` : "",
      color ? `• اللون: ${color}` : "",
      ...optLines,
      qty > 0 ? `• الكمية: ${qty}` : "",
      `• الرابط: ${url}`,
      "",
      qty > 0 ? "الأبعاد أو ملاحظات إضافية:" : "الكمية/الأبعاد المطلوبة:",
      "",
    ].filter((x) => x !== "").join("\n") + sign();
  }
  const head = intent === "sample"
    ? "Bonjour, je souhaite demander un échantillon pour ce produit :"
    : intent === "order"
      ? "Bonjour, je souhaite commander ce produit :"
      : "Bonjour, je souhaite avoir des informations sur ce produit :";
  return [
    head,
    `• ${p.name}`,
    p.brand ? `• Marque : ${p.brand}` : "",
    sku ? `• Réf : ${sku}` : "",
    color ? `• Couleur : ${color}` : "",
    ...optLines,
    qty > 0 ? `• Quantité : ${qty}` : "",
    `• Lien : ${url}`,
    "",
    qty > 0 ? "Dimensions / précisions :" : "Quantité / dimensions souhaitées :",
    "",
  ].filter((x) => x !== "").join("\n") + sign();
}

/** Multi-product selection (finder results, cart-less quote). */
export function msgProducts(list, source, criteria) {
  const ar = isAr();
  const items = list.map((p, i) => {
    const sku = cleanSku(p.sku);
    return `${i + 1}. ${p.name}${sku ? ` (${sku})` : ""}`;
  }).join("\n");
  if (ar) {
    return `السلام عليكم، أود عرض ثمن لهذه المنتجات:\n${items}${source ? `\n\nالمصدر: ${source}` : ""}${criteria ? `\nمعايير البحث: ${criteria}` : ""}\n\nالكميات:\n${sign()}`;
  }
  return `Bonjour, je souhaite un devis pour ces produits :\n${items}${source ? `\n\nOrigine : ${source}` : ""}${criteria ? `\nCritères : ${criteria}` : ""}\n\nQuantités :\n${sign()}`;
}

/** Devis cart: several products with optional colors, options and quantities. */
export function msgCart(entries, source) {
  const ar = isAr();
  const items = entries.map((e, i) => {
    const sku = cleanSku(e.p.sku);
    const col = e.color ? (ar ? ` · اللون: ${e.color}` : ` · Couleur : ${e.color}`) : "";
    const opts = Object.entries(e.options || {})
      .filter(([, v]) => v && String(v).trim())
      .map(([k, v]) => ar ? ` · ${k}: ${v}` : ` · ${k} : ${v}`)
      .join("");
    return `${i + 1}. ${e.p.name}${sku ? ` (${sku})` : ""}${col}${opts}${e.qty > 0 ? ` × ${e.qty}` : ""}`;
  }).join("\n");
  if (ar) {
    return `السلام عليكم، أود عرض ثمن لهذه المنتجات:\n${items}${source ? `\n\nالمصدر: ${source}` : ""}\n\nالأبعاد أو ملاحظات إضافية:\n${sign()}`;
  }
  return `Bonjour, je souhaite un devis pour ces produits :\n${items}${source ? `\n\nOrigine: ${source}` : ""}\n\nDimensions / précisions :\n${sign()}`;
}

/** Structured RFQ from the quote form. */
export function msgQuote(fields) {
  const ar = isAr();
  const lines = ar
    ? ["السلام عليكم، طلب عرض ثمن:", ""]
    : ["Bonjour, demande de devis :", ""];
  const label = ar
    ? { name: "الاسم", company: "الشركة", phone: "الهاتف", city: "المدينة", interest: "المنتج", category: "القسم", qty: "الكمية/الأبعاد", deadline: "الأجل", message: "التفاصيل" }
    : { name: "Nom", company: "Société", phone: "Téléphone", city: "Ville", interest: "Produit", category: "Catégorie", qty: "Quantité / dimensions", deadline: "Délai", message: "Détails" };
  for (const [k, v] of Object.entries(fields)) {
    if (v && String(v).trim()) lines.push(`${label[k] || k} : ${v}`);
  }
  return lines.join("\n") + sign();
}

/** Newsletter / offers subscription. */
export function msgSubscribe() {
  return isAr()
    ? `السلام عليكم، أريد الاشتراك في قائمة العروض.${sign()}`
    : `Bonjour, je souhaite m'abonner à vos offres.${sign()}`;
}

/**
 * Open WhatsApp in a new tab and remember the intent for
 * the recommendation engine.
 */
export function openWa(message, slug = null) {
  if (slug) trackWa(slug);
  const a = document.createElement("a");
  a.href = waLink(message);
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  // keep the node until the new tab has committed its navigation
  setTimeout(() => a.remove(), 4000);
}

/** Attach a WhatsApp handler to any element ([data-wa="product|quote|…"]). */
export function bindWa(root = document) {
  root.querySelectorAll("[data-wa]").forEach((el) => {
    if (el._waBound) return;
    el._waBound = true;
    el.addEventListener("click", (e) => {
      const kind = el.dataset.wa;
      const ctx = el.dataset.ctx ? JSON.parse(el.dataset.ctx) : null;
      if (kind === "product" && ctx) { e.preventDefault(); openWa(msgProduct(ctx, el.dataset.intent || "info"), ctx.slug); }
      else if (kind === "products" && ctx) { e.preventDefault(); openWa(msgProducts(ctx, el.dataset.source || "")); }
      else if (kind === "subscribe") { e.preventDefault(); openWa(msgSubscribe()); }
      else if (kind === "general") { e.preventDefault(); openWa(msgGeneral(el.dataset.source || document.title)); }
      // "quote" kind is handled by quote page itself
    });
  });
}

export const waNumberDisplay = () => CONFIG.WHATSAPP_DISPLAY;
export const waT = t;

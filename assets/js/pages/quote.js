/* quote.js — 2-step RFQ → structured WhatsApp message.
   Supports ?product=slug prefill. No backend: the message is
   composed client-side and opened in WhatsApp.                */
import { getCatalog } from "../api.js";
import { cleanSku } from "../swatches.js";
import { openWa, msgQuote, msgCart, waNumberDisplay } from "../whatsapp.js";
import { getCartLines, removeFromCart, onCartChange } from "../cart.js";
import { t, isAr } from "../i18n.js";
import { toast, icon } from "../ui.js";

const $ = (id) => document.getElementById(id);
let step = 1;

function setStep(n) {
  step = n;
  $("step1").hidden = n !== 1;
  $("step2").hidden = n !== 2;
  $("stepTitle").textContent = n === 1 ? t("q.step1") : t("q.step2");
  $("stepTitle").setAttribute("data-i18n", n === 1 ? "q.step1" : "q.step2");
  $("prevBtn").hidden = n === 1;
  $("nextBtn").hidden = n === 2;
  $("sendBtn").hidden = n !== 2;
  $("steps").innerHTML = `<span class="step-dot ${n >= 1 ? "is-done is-now" : ""}"></span>
                          <span class="step-dot ${n >= 2 ? "is-done is-now" : ""}"></span>`;
}

function validateStep1() {
  let ok = true;
  const name = $("f_name");
  const phone = $("f_phone");
  [[name, name.value.trim().length >= 2], [phone, /^[+\d][\d\s\-()]{7,}$/.test(phone.value.trim())]]
    .forEach(([el, valid]) => {
      el.closest(".field").classList.toggle("has-error", !valid);
      if (!valid) ok = false;
    });
  return ok;
}

export async function init() {
  const catalog = await getCatalog();
  $("waTarget").innerHTML = `<bdi dir="ltr">${esc(waNumberDisplay())}</bdi>`;

  /* datalist with product names + category select */
  $("interestList").innerHTML = catalog.products.slice(0, 264)
    .map((p) => `<option value="${esc(p.name)}">`).join("");
  $("f_category").innerHTML = `<option value="">—</option>` +
    [...new Map(catalog.categories.map((c) => [c.name, c])).values()]
      .map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");

  /* ---- products selected in the devis cart (cards → quote) ---- */
  const selBox = $("cartSel");
  const cartLines = () => getCartLines()
    .map((l) => ({ ...l, p: catalog.bySlug.get(l.slug) }))
    .filter((l) => l.p);
  const renderSel = () => {
    const lines = cartLines();
    if (!lines.length) { selBox.hidden = true; selBox.innerHTML = ""; return; }
    selBox.hidden = false;
    selBox.innerHTML = `<div class="sel-head">${icon("cart")}<strong>${t("q.selected")}</strong>
        <span class="sel-count">${lines.length}</span></div>` +
      lines.map(({ key, p, qty, color, colorBg, options }) => {
        const optHtml = Object.entries(options || {})
          .filter(([, v]) => v && String(v).trim())
          .map(([k, v]) => ` <span class="sel-opt-chip"><bdi>${esc(k)}: ${esc(v)}</bdi></span>`)
          .join("");
        return `<div class="sel-line">
          <span class="sel-name">${esc(p.name)}${
            color ? ` <span class="sel-line-color">${colorBg ? `<i class="sw-dot" style="background:${esc(colorBg)}"></i>` : ""}<bdi>${esc(color)}</bdi></span>` : ""
          }${optHtml} <b>× ${qty}</b></span>
          <button type="button" class="sel-rm" data-rm="${esc(key)}"
            aria-label="${t("cart.remove")}">✕</button>
        </div>`;
      }).join("");
    selBox.querySelectorAll("[data-rm]").forEach((b) =>
      b.addEventListener("click", () => { removeFromCart(b.dataset.rm); renderSel(); }));
  };
  renderSel();
  onCartChange(renderSel);

  /* prefill from product page (supports optional color, options & qty) */
  const qs = new URLSearchParams(location.search);
  const pre = qs.get("product");
  const preColor = (qs.get("color") || "").trim();
  const preQty = (qs.get("qty") || "").trim();
  let preOpts = {};
  try {
    const raw = qs.get("opts");
    if (raw) preOpts = JSON.parse(raw) || {};
  } catch { preOpts = {}; }
  if (pre) {
    const p = catalog.bySlug.get(pre);
    if (p) {
      const optSummary = [
        preColor,
        ...Object.entries(preOpts).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
      ].filter(Boolean);
      $("f_interest").value = optSummary.length ? `${p.name} — ${optSummary.join(" · ")}` : p.name;
      $("f_category").value = p.category;
      $("f_qty").value = preQty || "";
      $("f_qty").placeholder = cleanSku(p.sku) || $("f_qty").placeholder;
      if (optSummary.length && !$("f_message").value.trim()) {
        const linesMsg = [];
        if (preColor) linesMsg.push(isAr() ? `اللون: ${preColor}` : `Couleur : ${preColor}`);
        for (const [k, v] of Object.entries(preOpts)) {
          if (v) linesMsg.push(isAr() ? `${k}: ${v}` : `${k} : ${v}`);
        }
        $("f_message").value = linesMsg.join("\n");
      }
      setStep(2);
    }
  } else {
    setStep(1);
  }

  $("nextBtn").addEventListener("click", () => {
    if (step === 1 && !validateStep1()) {
      toast(t("q.required"));
      return;
    }
    setStep(2);
    $("step2").scrollIntoView({ behavior: "smooth", block: "center" });
  });
  $("prevBtn").addEventListener("click", () => setStep(1));

  $("f_name").addEventListener("input", () => $("f_name").closest(".field").classList.remove("has-error"));
  $("f_phone").addEventListener("input", () => $("f_phone").closest(".field").classList.remove("has-error"));

  $("quoteForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateStep1()) { setStep(1); toast(t("q.required")); return; }
    const fields = {
      name: $("f_name").value.trim(),
      company: $("f_company").value.trim(),
      phone: $("f_phone").value.trim(),
      city: $("f_city").value.trim(),
      interest: $("f_interest").value.trim(),
      category: $("f_category").value,
      qty: $("f_qty").value.trim(),
      deadline: $("f_deadline").value.trim(),
      message: $("f_message").value.trim(),
    };
    const lines = cartLines();
    const msg = lines.length
      ? `${msgCart(lines, t("cart.title"))}\n\n${msgQuote(fields)}`
      : msgQuote(fields);
    openWa(msg);
    toast(isAr() ? "تم فتح واتساب ✓" : "WhatsApp ouvert ✓");
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

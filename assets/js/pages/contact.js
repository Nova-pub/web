/* contact.js — broker contact: WhatsApp is the ONE channel.
   No addresses, no landlines, no third-party details — the client
   always talks to us, never around us.                          */
import { openWa, waNumberDisplay, msgGeneral, waLink } from "../whatsapp.js";
import { CONFIG } from "../config.js";
import { t, isAr, applyI18n } from "../i18n.js";
import { toast, bindWa, icon } from "../ui.js";

const $ = (id) => document.getElementById(id);

export async function init() {
  const wa = waLink(msgGeneral("contact"));

  $("agencyGrid").innerHTML = `
    <div class="form-card wa-card" style="padding:1.7rem">
      <span class="kicker">WHATSAPP</span>
      <h3 style="font-size:1.3rem;margin:.4rem 0 .3rem">${t("c.oneLine")}</h3>
      <p class="meta-line" style="margin-bottom:1rem">${t("c.answer")}</p>
      <p class="wa-number"><bdi dir="ltr">${esc(CONFIG.WHATSAPP_DISPLAY)}</bdi></p>
      <div style="display:grid;gap:.5rem;margin-top:1rem">
        <a class="btn btn-wa btn-lg" href="${wa}" target="_blank" rel="noopener"
           data-wa="general" data-source="contact">${icon("chat")} ${t("c.waCta")}</a>
        <a class="btn btn-ghost" href="quote.html">${t("c.orderTitle")}</a>
      </div>
    </div>

    <div class="form-card" style="padding:1.7rem">
      <span class="kicker">${t("c.orderTitle")}</span>
      <h3 style="font-size:1.15rem;margin:.4rem 0 .5rem">${t("c.orderSub")}</h3>
      <ul class="check-list">
        <li>${icon("check")} ${isAr() ? "التوفر والأجل" : "Disponibilité et délai"}</li>
        <li>${icon("tag")} ${isAr() ? "الثمن حسب الكمية" : "Prix selon les quantités"}</li>
        <li>${icon("truck")} ${t("top.delivery")}</li>
        <li>${icon("receipt")} ${isAr() ? "فاتورة لكل طلب" : "Facture sur chaque commande"}</li>
      </ul>
      <a class="btn btn-primary btn-block" style="margin-top:1rem" href="${wa}" target="_blank"
         rel="noopener" data-wa="general" data-source="contact-price">${icon("bolt")} ${t("nav.quote")}</a>
    </div>

    <div class="form-card" style="padding:1.7rem">
      <span class="kicker">PDF</span>
      <h3 style="font-size:1.15rem;margin:.4rem 0 .5rem">${t("c.docsTitle")}</h3>
      <p class="meta-line">${t("c.docsSub")}</p>
      <div style="display:grid;gap:.5rem;margin-top:1rem">
        <a class="btn btn-ghost btn-block" href="catalogues.html">${icon("doc")} ${t("catl.title")}</a>
        <a class="btn btn-ghost btn-block" href="faq.html">${icon("help")} ${t("nav.faq")}</a>
      </div>
    </div>`;

  applyI18n($("agencyGrid"));
  bindWa($("agencyGrid"));

  $("quickForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("c_name"), phone = $("c_phone");
    let ok = true;
    [[name, name.value.trim().length >= 2], [phone, /^[+\d][\d\s\-()]{7,}$/.test(phone.value.trim())]]
      .forEach(([el, valid]) => { el.closest(".field").classList.toggle("has-error", !valid); if (!valid) ok = false; });
    if (!ok) { toast(t("q.required")); return; }
    const msg = isAr()
      ? `السلام عليكم\nالاسم: ${name.value.trim()}\nالهاتف: ${phone.value.trim()}\n${$("c_msg").value.trim() ? "الرسالة: " + $("c_msg").value.trim() : ""}`
      : `Bonjour\nNom : ${name.value.trim()}\nTéléphone : ${phone.value.trim()}${$("c_msg").value.trim() ? `\nMessage : ${$("c_msg").value.trim()}` : ""}`;
    openWa(msg);
    toast(isAr() ? "تم فتح واتساب ✓" : "WhatsApp ouvert ✓");
  });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

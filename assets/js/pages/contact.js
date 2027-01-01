/* contact.js — broker contact: WhatsApp is the ONE channel.
   No addresses, no landlines, no third-party details — the client
   always talks to us, never around us.                          */
import { openWa, waNumberDisplay, msgGeneral, waLink } from "../whatsapp.js";
import { CONFIG } from "../config.js";
import { t, isAr } from "../i18n.js";
import { toast, bindWa } from "../ui.js";

const $ = (id) => document.getElementById(id);

export async function init() {
  /* The three contact cards are static HTML (no layout shift); only their
     WhatsApp hrefs follow the active language. bindWa handles the clicks. */
  $("agencyGrid").querySelectorAll('[data-wa="general"]').forEach((a) => {
    a.href = waLink(msgGeneral(a.dataset.source || "contact"));
  });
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

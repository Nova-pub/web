/* contact.js — agency cards (Salé HQ, Tanger) with WhatsApp /
   maps actions + quick message form → WhatsApp.               */
import { getContent } from "../api.js";
import { openWa, waNumberDisplay, msgGeneral, waLink } from "../whatsapp.js";
import { t, isAr, applyI18n } from "../i18n.js";
import { toast, bindWa } from "../ui.js";

const $ = (id) => document.getElementById(id);

export async function init() {
  const content = await getContent();
  const home = content.home || {};
  const contact = content.contact || {};
  const addresses = home.addresses || [];
  const phones = contact.phones?.length ? contact.phones : (home.phones || []);
  const emails = home.emails || [];
  const hours = t("top.hours");

  const cities = [];
  addresses.forEach((a) => {
    if (/salé|sale/i.test(a)) cities.push({ city: "Salé", addr: a, hq: true });
    else if (/tanger/i.test(a)) cities.push({ city: "Tanger", addr: a, hq: false });
    else cities.push({ city: a.split(",").slice(-2)[0]?.trim() || "Maroc", addr: a, hq: false });
  });
  if (!cities.length) cities.push({ city: "Maroc", addr: addresses[0] || "", hq: true });

  $("agencyGrid").innerHTML = cities.map((c, i) => `
    <div class="form-card" style="padding:1.5rem">
      <span class="kicker">${c.hq ? t("c.hq") : t("c.agency")} ${c.city}</span>
      <h3 style="font-size:1.15rem">${c.city}${c.hq ? " ⭐" : ""}</h3>
      <p class="meta-line" style="min-height:3em">📍 ${esc(c.addr)}</p>
      <p class="meta-line">🕐 ${esc(hours)}</p>
      <div style="display:grid;gap:.5rem;margin-top:1rem">
        <a class="btn btn-wa" href="${waLink(msgGeneral(c.city))}" target="_blank" rel="noopener"
           data-wa="general" data-source="${esc(c.city)}">💬 ${t("c.waCta")}</a>
        <a class="btn btn-ghost" target="_blank" rel="noopener"
           href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.addr)}">🗺 ${t("c.showAddress")}</a>
        ${phones[i] ? `<a class="btn btn-ghost" href="tel:${phones[i].replace(/\s/g, "")}">📱 ${esc(phones[i])}</a>` : ""}
      </div>
    </div>`).join("") + `
    <div class="form-card" style="padding:1.5rem">
      <span class="kicker">EMAIL</span>
      <h3 style="font-size:1.15rem">${t("ftr.contact")}</h3>
      ${emails.map((e) => `<p class="meta-line">✉️ <a href="mailto:${esc(e)}" style="color:var(--primary)">${esc(e)}</a></p>`).join("") || ""}
      ${phones.map((p) => `<p class="meta-line">📱 <a href="${waLink(msgGeneral("contact"))}" target="_blank" rel="noopener" data-wa="general" data-source="contact" style="color:var(--primary)">${esc(p)}</a></p>`).join("")}
      <p class="meta-line" style="margin-top:.6rem"><strong>${t("q.waPreview")}</strong> ${waNumberDisplay()}</p>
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

/* catalogues.js — PDF catalogue cards (opens source PDF). */
import { getContent } from "../api.js";
import { t } from "../i18n.js";

export async function init() {
  const content = await getContent();
  const list = content.catalogues || [];
  const grid = document.getElementById("catlGrid");

  if (!list.length) {
    grid.innerHTML = `<div class="empty"><p>${t("catl.empty")}</p></div>`;
    return;
  }
  grid.innerHTML = list.map((c) => `
    <a class="form-card" href="${esc(c.url)}" target="_blank" rel="noopener"
       style="padding:1.6rem;display:grid;gap:.7rem;align-content:start">
      <span class="cat-card-ico">📄</span>
      <h3 style="margin:0">${esc(cleanName(c.name))}</h3>
      <p class="meta-line" style="margin:0">${t("catl.sub")}</p>
      <span class="btn btn-primary btn-sm" style="justify-self:start">${t("catl.open")} ↗</span>
    </a>`).join("");
}

function cleanName(n) {
  return n.replace(/_original\.pdf$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim() || "Catalogue";
}
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

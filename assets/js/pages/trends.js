/* trends.js — article accordion (synced from source blog). */
import { getContent } from "../api.js";
import { t } from "../i18n.js";

export async function init() {
  const content = await getContent();
  const arts = content.articles || [];
  const box = document.getElementById("articles");

  const pending = box.closest(".content-pending");
  if (!arts.length) {
    box.innerHTML = `<div class="empty"><p>${t("tr.empty")}</p></div>`;
    pending?.classList.remove("content-pending");
    return;
  }
  box.innerHTML = arts.map((a, i) => `
    <details class="acc-item" id="${esc(a.slug)}" ${i === 0 ? "open" : ""}>
      <summary>
        <span>${esc(a.title)}${a.date ? ` <small style="color:var(--muted);font-weight:500">· ${esc(a.date)}</small>` : ""}</span>
      </summary>
      <div class="acc-body prose" style="max-width:none">
        ${(a.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("") ||
          `<p>${esc(a.excerpt || "")}</p>`}
        <a class="btn btn-wa btn-sm" href="quote.html" style="margin-top:.6rem">${t("q.title")} <span class="dir-arrow" aria-hidden="true">→</span></a>
      </div>
    </details>`).join("");

  pending?.classList.remove("content-pending");

  /* open the article linked from the homepage */
  if (location.hash) {
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el) { el.open = true; el.scrollIntoView({ behavior: "smooth" }); }
  }
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

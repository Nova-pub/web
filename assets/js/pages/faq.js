/* faq.js — accordion from synced FAQ (JSON-LD FAQPage too). */
import { getContent } from "../api.js";
import { bindWa } from "../ui.js";

export async function init() {
  const content = await getContent();
  const faq = content.faq || [];
  const box = document.getElementById("faqList");

  box.innerHTML = faq.map((f, i) => `
    <details class="acc-item" ${i === 0 ? "open" : ""}>
      <summary>${esc(f.q)}</summary>
      <div class="acc-body">${esc(f.a)}</div>
    </details>`).join("") || `<div class="empty"><p>—</p></div>`;

  /* SEO */
  if (faq.length) {
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
    document.head.appendChild(ld);
  }
  bindWa(box);
  box.closest(".content-pending")?.classList.remove("content-pending");
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

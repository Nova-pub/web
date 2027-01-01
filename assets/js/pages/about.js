/* about.js — company story + why-us + brands. */
import { getContent, getCatalog } from "../api.js";
import { t, isAr } from "../i18n.js";

const AR_WHY = [
  { title: "رضا العملاء", text: "سنوات من الخبرة في خدمة عملائنا المحترفين" },
  { title: "جودة مضمونة", text: "منتجات مختارة لتلبي احتياجات المهنيين" },
  { title: "توصيل سريع", text: "توزيع وطني إلى جميع المدن المغربية" },
  { title: "خدمة ما بعد البيع", text: "دعم سريع يرافقك بعد كل عملية شراء" },
  { title: "ابتكار مستمر", text: "متابعة دائمة لأحدث التقنيات والمواد" },
];

export async function init() {
  const [content, catalog] = await Promise.all([getContent(), getCatalog()]);
  const about = content.about || {};
  const home = content.home || {};

  document.getElementById("aboutExcerpt").textContent = about.excerpt || home.tagline || "";
  document.getElementById("aboutProse").innerHTML =
    (about.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("") ||
    `<p>${esc(home.tagline || "")}</p>`;

  const items = (home.why || []).slice(0, 5);
  document.getElementById("whyGrid").innerHTML = items.map((w, i) => `
    <div class="why-card">
      <div class="why-num">${w.n || String(i + 1).padStart(2, "0")}</div>
      <h3>${esc(isAr() && AR_WHY[i] ? AR_WHY[i].title : w.title)}</h3>
      <p>${esc(isAr() && AR_WHY[i] ? AR_WHY[i].text : w.text)}</p>
    </div>`).join("");

  document.getElementById("brandsRow").innerHTML = catalog.brands
    .map((b) => `<a class="brand-pill" href="products.html?brand=${encodeURIComponent(b.slug)}">${esc(b.name)}</a>`)
    .join("");
  document.getElementById("aboutProse").closest(".content-pending")?.classList.remove("content-pending");
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

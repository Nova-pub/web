/* finder.js — 4-question wizard → ranked selection → one-tap
   WhatsApp quote for the whole selection.                     */
import { getCatalog } from "../api.js";
import { FINDER, finderRecommend } from "../recommend.js";
import { renderGrid, bindWa, toast, t, icon } from "../ui.js";
import { openWa, msgProducts } from "../whatsapp.js";
import { isAr } from "../i18n.js";

const $ = (id) => document.getElementById(id);
let step = 0;
let answers = [];
let results = [];
let catalog;

const OPT_ICON = ["target", "ruler", "timer", "gem", "megaphone", "flask"];

function renderSteps() {
  $("steps").innerHTML = FINDER.map((_, i) =>
    `<span class="step-dot ${i < step ? "is-done" : i === step ? "is-now" : ""}"></span>`).join("");
}

function renderStep() {
  renderSteps();
  const q = FINDER[step];
  const opts = q.options.map((o, i) => `
    <button class="opt-card ${answers[step] === i ? "is-picked" : ""}" data-opt="${i}">
      <span class="opt-ico">${icon(OPT_ICON[i]) || "•"}</span>
      <span>${t(o.key)}</span>
    </button>`).join("");

  $("wizard").innerHTML = `
    <div class="wizard-q">
      <span class="kicker">${t("f.step")} ${step + 1} ${t("f.of")} ${FINDER.length}</span>
      <h2>${t(q.key)}</h2>
      <div class="opt-grid">${opts}</div>
      <div class="wizard-nav">
        <button class="btn btn-ghost" id="prevBtn" ${step === 0 ? "hidden" : ""}><span class="dir-arrow" aria-hidden="true">←</span> ${t("f.back")}</button>
        <button class="btn btn-primary" id="nextBtn" ${answers[step] == null ? "disabled" : ""}>
          ${step === FINDER.length - 1 ? t("f.finish") : t("f.next") + ' <span class="dir-arrow" aria-hidden="true">→</span>'}</button>
      </div>
    </div>`;

  $("wizard").querySelectorAll("[data-opt]").forEach((b) =>
    b.addEventListener("click", () => {
      answers[step] = +b.dataset.opt;
      renderStep();
    }));
  $("prevBtn")?.addEventListener("click", () => { if (step > 0) { step--; renderStep(); } });
  $("nextBtn")?.addEventListener("click", () => {
    if (answers[step] == null) return;
    if (step < FINDER.length - 1) { step++; renderStep(); }
    else finish();
  });
}

function finish() {
  results = finderRecommend(catalog, answers, 12);
  $("resultSection").hidden = false;
  renderGrid($("resultGrid"), results.map((r) => ({ product: r.product, score: r.score })), {});
  bindWa($("resultGrid"));
  $("resultSection").scrollIntoView({ behavior: "smooth", block: "start" });
}

export async function init() {
  catalog = await getCatalog();
  answers = FINDER.map(() => null);
  step = 0;
  renderStep();

  $("restartBtn").addEventListener("click", () => {
    answers = FINDER.map(() => null);
    step = 0;
    $("resultSection").hidden = true;
    renderStep();
    document.querySelector(".form-card").scrollIntoView({ behavior: "smooth" });
  });

  $("waSelBtn").addEventListener("click", () => {
    if (!results.length) return;
    const list = results.slice(0, 8).map((r) => r.product);
    const picks = answers.map((a, i) => (a == null ? null : t(FINDER[i].options[a].key))).filter(Boolean);
    openWa(msgProducts(list, isAr() ? "المساعد الذكي" : "assistant produit", picks.join(" / ")));
  });
}

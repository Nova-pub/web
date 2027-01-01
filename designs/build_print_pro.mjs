/* ============================================================================
   build_print_pro.mjs — Studio-grade HTML/CSS/SVG -> PDF print renderer
   for NOVAPUB's Business Card (85×55 mm) and Bi-fold Brochure (A4 → A5).

   Produces raw bleed PDFs (with 3 mm bleed on all 4 sides) that
   designs/finalize_print.py upgrades with exact TrimBox/BleedBox,
   vector crop marks, dashed fold marks, metadata, QR decode audit,
   previews, and matching PPTX deliverables.

   Run from repo root:
     python3 designs/generate_qrs.py
     node designs/build_print_pro.mjs
     python3 designs/finalize_print.py
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DESIGNS = __dirname;
const BUILD = path.join(DESIGNS, ".build");
const require = createRequire(path.join(ROOT, "tools/e2e/package.json"));
const puppeteer = require("puppeteer-core");

const { CONFIG } = await import("../assets/js/config.js");
const { getColorSwatches } = await import("../assets/js/swatches.js");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/catalog.json"), "utf8"));
const prodBySlug = new Map(catalog.products.map((p) => [p.slug, p]));

const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/snap/bin/chromium"]
  .find((p) => fs.existsSync(p));
if (!CHROME) throw new Error("Chrome executable not found");

const BRAND = CONFIG.BRAND.name;
const WA_DISPLAY = CONFIG.WHATSAPP_DISPLAY;
const SITE_URL = CONFIG.SITE_URL.replace(/\/$/, "");
const SITE_LABEL = SITE_URL.replace(/^https?:\/\//, "");
const EMAIL = "novapub.ma@gmail.com";
const IG_HANDLE = "@nova_pub.ma";
const IG_URL = "https://www.instagram.com/nova_pub.ma/";
const TOTAL_REFS = catalog.products.length;
const TOTAL_BRANDS = catalog.brands.length;
const TOTAL_CATS = catalog.categories.filter((c) => !c.parent).length;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Root category counts straight from catalog.json */
const rootCounts = new Map();
for (const p of catalog.products) {
  const rs = (p.pathSlugs && p.pathSlugs[0]) || p.categorySlug || "";
  rootCounts.set(rs, (rootCounts.get(rs) || 0) + 1);
}

/* Vector brand emblem (folded ribbon N + print crop mark) */
const LOGO_SVG = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect width="64" height="64" rx="15" fill="#12141a"/>
  <path d="M16 49V15h9.5v34z" fill="#f7f4ee"/>
  <path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/>
  <path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/>
  <path d="M37.8 49 48 49v-9.6z" fill="#ef8c00"/>
  <path d="M16 15h10.2L29 20.5 25.5 29z" fill="#ffb84d"/>
  <rect x="49" y="8" width="7" height="2" rx="1" fill="#ff9f1c"/>
  <rect x="54" y="8" width="2" height="7" rx="1" fill="#ff9f1c"/>
</svg>`;

/* Subtle architectural logo glyph for dark-ink card watermark */
const LOGO_WATERMARK_SVG = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M16 49V15h9.5v34z" fill="#f7f4ee"/>
  <path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/>
  <path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/>
</svg>`;

/* Crisp minimal vector icons */
const ICO = {
  wa: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.2"/><path d="m3 6 9 6.6L21 6"/></svg>`,
  instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.1"/><path d="M17.3 6.7h.01"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4M12 2.8a14 14 0 0 1 0 18.4M12 2.8a14 14 0 0 0 0 18.4"/></svg>`,
  truck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5h11v10H3z"/><path d="M14 10h3.6l3.4 3.4v3.1h-7z"/><circle cx="7" cy="18.4" r="1.9"/><circle cx="17.5" cy="18.4" r="1.9"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.4 2.1"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H9l-5 4v-4.9A8.5 8.5 0 1 1 21 11.5z"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/></svg>`,
};

/* Load local TTF fonts directly via HTTP server URL */
const FONT_CSS = `
@font-face { font-family: "Space Grotesk"; font-weight: 400; src: url("/designs/fonts/SpaceGrotesk-400.ttf") format("truetype"); }
@font-face { font-family: "Space Grotesk"; font-weight: 500; src: url("/designs/fonts/SpaceGrotesk-500.ttf") format("truetype"); }
@font-face { font-family: "Space Grotesk"; font-weight: 600; src: url("/designs/fonts/SpaceGrotesk-600.ttf") format("truetype"); }
@font-face { font-family: "Space Grotesk"; font-weight: 700; src: url("/designs/fonts/SpaceGrotesk-700.ttf") format("truetype"); }
@font-face { font-family: "Inter"; font-weight: 400; src: url("/designs/fonts/Inter-400.ttf") format("truetype"); }
@font-face { font-family: "Inter"; font-weight: 500; src: url("/designs/fonts/Inter-500.ttf") format("truetype"); }
@font-face { font-family: "Inter"; font-weight: 600; src: url("/designs/fonts/Inter-600.ttf") format("truetype"); }
@font-face { font-family: "Inter"; font-weight: 700; src: url("/designs/fonts/Inter-700.ttf") format("truetype"); }
@font-face { font-family: "Tajawal"; font-weight: 400; src: url("/designs/fonts/Tajawal-Regular.ttf") format("truetype"); }
@font-face { font-family: "Tajawal"; font-weight: 500; src: url("/designs/fonts/Tajawal-Medium.ttf") format("truetype"); }
@font-face { font-family: "Tajawal"; font-weight: 700; src: url("/designs/fonts/Tajawal-Bold.ttf") format("truetype"); }
@font-face { font-family: "Tajawal"; font-weight: 800; src: url("/designs/fonts/Tajawal-ExtraBold.ttf") format("truetype"); }
`;

const imgOf = (slug) => {
  const p = prodBySlug.get(slug);
  return p && p.images && p.images[0] ? `/${p.images[0]}` : "";
};
const skuOf = (slug) => {
  const p = prodBySlug.get(slug);
  return p && p.sku ? p.sku : "";
};

const swatchStrip = (slug, indices = null, count = 14) => {
  const p = prodBySlug.get(slug);
  const cs = p ? getColorSwatches(p) : null;
  if (!cs) return "";
  const list = indices
    ? indices.map((i) => cs.swatches[i]).filter(Boolean)
    : cs.swatches.slice(0, count);
  return `<div class="sw-bar">${list.map((sw) =>
    `<i style="background:${esc(sw.bg)}"></i>`).join("")}</div>`;
};

const qrWaSvg = fs.readFileSync(path.join(BUILD, "qr_whatsapp.svg"), "utf8");
const qrSiteSvg = fs.readFileSync(path.join(BUILD, "qr_site.svg"), "utf8");

/* ============================================================================
   1. BUSINESS CARD — 85 × 55 mm (+ 3 mm bleed = 91 × 61 mm)
   ============================================================================ */
function cardHtml() {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${esc(BRAND)} — Carte de visite 85×55 mm</title>
<style>
${FONT_CSS}
@page { size: 91mm 61mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #12141a; font-family: "Inter", sans-serif;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
svg { display: block; }

.sheet {
  position: relative;
  width: 91mm; height: 61mm;
  overflow: hidden;
  page-break-after: always;
}
.sheet:last-child { page-break-after: auto; }
.trim {
  position: absolute;
  left: 3mm; top: 3mm;
  width: 85mm; height: 55mm;
}

/* ---------------- RECTO: architectural ink cover ---------------- */
.card-front {
  background:
    radial-gradient(62mm 44mm at 94% 8%, rgba(255, 159, 28, .20), transparent 68%),
    radial-gradient(48mm 36mm at 4% 96%, rgba(255, 159, 28, .09), transparent 72%),
    radial-gradient(rgba(255, 255, 255, .055) 0.22mm, transparent 0.3mm) 0 0 / 3.8mm 3.8mm,
    #12141a;
  color: #f7f4ee;
}
.front-edge {
  position: absolute; left: 0; right: 0; bottom: 0; height: 4.5mm;
  background: linear-gradient(90deg, #ef8c00 0%, #ff9f1c 55%, #ffb84d 100%);
}
.front-wm {
  position: absolute; right: 2mm; bottom: 5.5mm; width: 34mm; height: 34mm;
  opacity: 0.08; pointer-events: none;
}
.front-reg {
  position: absolute; right: 5.5mm; top: 5.2mm;
  width: 5.5mm; height: 5.5mm;
  border-top: 0.28mm solid rgba(255, 159, 28, .65);
  border-right: 0.28mm solid rgba(255, 159, 28, .65);
}
.front-in {
  position: relative; z-index: 2;
  width: 100%; height: 100%;
  padding: 6.8mm 6.8mm 6.2mm;
  display: flex; flex-direction: column; justify-content: space-between;
}
.front-brand {
  display: flex; align-items: center; gap: 3.4mm;
  margin-top: 3mm;
}
.front-logo {
  width: 12.2mm; height: 12.2mm; flex: none;
  border-radius: 2.8mm; overflow: hidden;
  box-shadow: 0 0 0 0.28mm rgba(255, 159, 28, .48);
}
.front-logo svg { width: 100%; height: 100%; }
.front-word {
  font-family: "Space Grotesk", sans-serif;
  font-size: 16.5pt; font-weight: 700; letter-spacing: -0.025em;
  line-height: 0.96; color: #f7f4ee;
}
.front-word em { font-style: normal; color: #ff9f1c; }
.front-sub-en {
  font-size: 5pt; font-weight: 600; letter-spacing: 0.2em;
  text-transform: uppercase; color: #aeb4c2; margin-top: 1.2mm;
}
.front-rule {
  width: 12mm; height: 0.7mm; border-radius: 1mm;
  background: #ff9f1c; margin: 2.8mm 0 2.4mm;
}
.front-tag-fr {
  font-family: "Space Grotesk", sans-serif;
  font-size: 8.6pt; font-weight: 600; line-height: 1.28;
  color: #f7f4ee; max-width: 60mm;
}
.front-tag-ar {
  font-family: "Tajawal", sans-serif; direction: rtl; text-align: left;
  font-size: 8.6pt; font-weight: 700; color: #ff9f1c;
  margin-top: 1.1mm;
}
.front-bottom {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 4.55pt; font-weight: 700; letter-spacing: 0.14em;
  text-transform: uppercase; color: #cfd3dd;
  padding-bottom: 1.2mm;
}
.front-bottom span.dot { color: #ff9f1c; margin: 0 1mm; }

/* ---------------- VERSO: precision cream contact card ---------------- */
.card-back {
  background:
    radial-gradient(rgba(18, 20, 26, .045) 0.18mm, transparent 0.26mm) 0 0 / 3.4mm 3.4mm,
    #faf8f4;
  color: #12141a;
}
.back-top-accent {
  position: absolute; left: 0; right: 0; top: 0; height: 4mm;
  background: #12141a;
}
.back-top-accent::after {
  content: ""; position: absolute; left: 0; bottom: 0; width: 32mm; height: 0.75mm;
  background: #ff9f1c;
}
.back-in {
  position: relative; z-index: 2;
  width: 100%; height: 100%;
  padding: 5.5mm 6mm 4.6mm;
  display: flex; flex-direction: column; justify-content: space-between;
}
.back-grid {
  display: flex; align-items: center; gap: 4.5mm;
  flex: 1;
}
.back-left { flex: 1; min-width: 0; }
.back-kicker {
  display: inline-flex; align-items: center; gap: 1.4mm;
  font-family: "Space Grotesk", sans-serif;
  font-size: 4.8pt; font-weight: 700; letter-spacing: 0.18em;
  text-transform: uppercase; color: #b45309;
}
.back-kicker::before {
  content: ""; width: 3.5mm; height: 0.6mm; border-radius: 1mm; background: #ff9f1c;
}
.back-title {
  font-family: "Space Grotesk", sans-serif;
  font-size: 11.4pt; font-weight: 700; letter-spacing: -0.02em;
  line-height: 1.08; color: #12141a; margin-top: 1.3mm;
}
.back-title em { font-style: normal; color: #ef8c00; }
.back-hr {
  height: 0.22mm; background: #ded7c9; margin: 2.8mm 0 2.5mm;
}
.c-rows { display: flex; flex-direction: column; gap: 2.15mm; }
.c-row { display: flex; align-items: center; gap: 2.1mm; }
.c-ico {
  width: 5.3mm; height: 5.3mm; flex: none;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  border: 0.25mm solid #d8d0c1;
  background: #ffffff; color: #12141a;
}
.c-ico.wa {
  background: #12141a; border-color: #12141a; color: #ff9f1c;
}
.c-ico svg { width: 2.85mm; height: 2.85mm; }
.c-txt { display: flex; flex-direction: column; min-width: 0; }
.c-lbl {
  font-size: 4.1pt; font-weight: 700; letter-spacing: 0.14em;
  text-transform: uppercase; color: #7a7366; line-height: 1;
}
.c-val {
  font-size: 6.8pt; font-weight: 600; color: #12141a;
  line-height: 1.2; margin-top: 0.35mm; white-space: nowrap;
}
.c-val.big {
  font-family: "Space Grotesk", sans-serif;
  font-size: 8.6pt; font-weight: 700; letter-spacing: -0.01em;
}

.back-right {
  width: 24.5mm; flex: none;
  display: flex; flex-direction: column; align-items: center;
}
.qr-card {
  width: 23.2mm; height: 23.2mm;
  padding: 1.35mm;
  background: #ffffff;
  border: 0.28mm solid #d5ccbc;
  border-radius: 2.1mm;
  position: relative;
}
.qr-card svg { width: 100%; height: 100%; }
.qr-cap-fr {
  font-family: "Space Grotesk", sans-serif;
  font-size: 4.5pt; font-weight: 700; letter-spacing: 0.11em;
  text-transform: uppercase; color: #12141a;
  text-align: center; margin-top: 1.5mm; line-height: 1.2;
}
.qr-cap-ar {
  font-family: "Tajawal", sans-serif; direction: rtl;
  font-size: 5.7pt; font-weight: 700; color: #b45309;
  text-align: center; margin-top: 0.35mm; line-height: 1;
}

.back-foot {
  display: flex; align-items: center; justify-content: space-between;
  border-top: 0.22mm solid #ded7c9;
  padding-top: 1.9mm;
  margin-top: 1.8mm;
}
.back-foot-fr {
  font-size: 4.7pt; font-weight: 600; color: #5f5a4f;
  letter-spacing: 0.03em;
}
.back-foot-ar {
  font-family: "Tajawal", sans-serif; direction: rtl;
  font-size: 6.2pt; font-weight: 700; color: #12141a; line-height: 1;
}
</style>
</head>
<body>

<!-- PAGE 1: RECTO -->
<section class="sheet card-front">
  <div class="front-wm">${LOGO_WATERMARK_SVG}</div>
  <div class="front-edge"></div>
  <div class="trim">
    <div class="front-reg"></div>
    <div class="front-in">
      <div class="front-brand">
        <div class="front-logo">${LOGO_SVG}</div>
        <div>
          <div class="front-word">NOVA<em>PUB</em></div>
          <div class="front-sub-en">Maroc · Pro &amp; Atelier</div>
        </div>
      </div>

      <div>
        <div class="front-rule"></div>
        <div class="front-tag-fr">Matériaux publicitaires &amp;<br>fournitures d'impression</div>
        <div class="front-tag-ar">شريكك في المواد الإشهارية</div>
      </div>

      <div class="front-bottom">
        <span>Signalétique<span class="dot">·</span>Grand format<span class="dot">·</span>LED<span class="dot">·</span>Devis 48 h</span>
      </div>
    </div>
  </div>
</section>

<!-- PAGE 2: VERSO -->
<section class="sheet card-back">
  <div class="back-top-accent"></div>
  <div class="trim">
    <div class="back-in">
      <div class="back-grid">
        <div class="back-left">
          <div class="back-kicker">Service commercial</div>
          <div class="back-title">Devis gratuit <em>sous 48 h.</em></div>
          <div class="back-hr"></div>
          <div class="c-rows">
            <div class="c-row">
              <span class="c-ico wa">${ICO.wa}</span>
              <div class="c-txt">
                <span class="c-lbl">WhatsApp direct</span>
                <span class="c-val big" dir="ltr">${esc(WA_DISPLAY)}</span>
              </div>
            </div>
            <div class="c-row">
              <span class="c-ico">${ICO.mail}</span>
              <div class="c-txt">
                <span class="c-lbl">E-mail</span>
                <span class="c-val">${esc(EMAIL)}</span>
              </div>
            </div>
            <div class="c-row">
              <span class="c-ico">${ICO.globe}</span>
              <div class="c-txt">
                <span class="c-lbl">Catalogue en ligne</span>
                <span class="c-val">${esc(SITE_LABEL)}</span>
                <span class="c-val" style="font-size:5.9pt;font-weight:600;color:#7a7366;margin-top:.2mm">Instagram ${esc(IG_HANDLE)}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="back-right">
          <div class="qr-card">${qrSiteSvg}</div>
          <div class="qr-cap-fr">Catalogue &amp; devis</div>
          <div class="qr-cap-ar">امسح للكتالوج</div>
        </div>
      </div>

      <div class="back-foot">
        <span class="back-foot-fr">Sam–Ven · 8h30–18h30 · Livraison partout au Maroc</span>
        <span class="back-foot-ar">مواد إشهارية وطباعة</span>
      </div>
    </div>
  </div>
</section>

</body>
</html>`;
}

/* ============================================================================
   2. BI-FOLD BROCHURE — A4 landscape (297 × 210 mm) folded at 148.5 mm → A5
      With 3 mm bleed = 303 × 216 mm
      Imposition:
        Sheet 1 (Extérieur): Left = Page 4 (Back) | Right = Page 1 (Cover)
        Sheet 2 (Intérieur): Left = Page 2 (Cat)  | Right = Page 3 (Flagships)
      Safe gutter: 12 mm from trim AND from fold (content width = 124.5 mm)
   ============================================================================ */
function brochureHtml() {
  const families = [
    { num: "01", name: "Éclairage & LED", slug: "eclairage-solutions-led", color: "#0f766e", img: imgOf("neon-led-flexible"),
      desc: "Néons flexibles, rubans, pixels, alimentations & contrôleurs." },
    { num: "02", name: "Outillage & équipements", slug: "outillages-equipements", color: "#475569", img: imgOf("cutter-plexiglas"),
      desc: "Outils de pose, découpe, transfert à chaud & CNC." },
    { num: "03", name: "Supports souples", slug: "supports-souples", color: "#ef8c00", img: imgOf("bche-backlit-imprimable"),
      desc: "Vinyles de découpe, adhésifs imprimables, bâches & flex." },
    { num: "04", name: "PLV & présentoirs", slug: "support-plv-presentoirs", color: "#4338ca", img: imgOf("cadre-clic-clac"),
      desc: "Roll-up, cadres clic-clac, photocall & porte-drapeaux." },
    { num: "05", name: "Consommables", slug: "consommables", color: "#a21caf", img: imgOf("encre-uv"),
      desc: "Encres UV, éco-solvant, DTF, sublimation & lames plotter." },
    { num: "06", name: "Supports rigides", slug: "supports-rigides", color: "#15803d", img: imgOf("alucobond-non-pliable"),
      desc: "Alucobond ACP, Plexiglas PMMA, PVC expansé & Lexan." },
    { num: "07", name: "Accessoires & divers", slug: "accessoires-divers", color: "#b45309", img: imgOf("cache-vis"),
      desc: "Entretoises, cache-vis, badges & pièces de finition." },
    { num: "08", name: "Colles & adhésifs", slug: "colles-adhesifs", color: "#c2410c", img: imgOf("den-braven-mastics-colles-hybrides-copie-mw6mhx8j"),
      desc: "Mastics hybrides, colles UV, fixations & double face." },
  ].map((f) => ({ ...f, count: rootCounts.get(f.slug) || 0 }));

  const brands = catalog.brands.map((b) => b.name).join("  ·  ");

  const coverMosaic = [
    { img: imgOf("oracal-651-vinyle-de-decoupe"), lbl: "ORACAL® 651" },
    { img: imgOf("alucobond-pliable"), lbl: "Alucobond® ACP" },
    { img: imgOf("plexiglass-colore-pmma"), lbl: "Plexiglas® PMMA" },
    { img: imgOf("neon-led-flexible"), lbl: "Néon LED Flex" },
  ];

  const oracalStrip = swatchStrip("oracal-651-vinyle-de-decoupe", [1, 2, 4, 6, 7, 10, 14, 16, 20, 21, 24, 31, 33, 36]);
  const aluStrip = swatchStrip("alucobond-pliable", [0, 2, 5, 8, 10, 11, 12, 13, 19, 21, 24, 26, 35, 40]);
  const pmmaStrip = swatchStrip("plexiglass-colore-pmma", [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 14, 15]);

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${esc(BRAND)} — Brochure 2 volets A5</title>
<style>
${FONT_CSS}
@page { size: 303mm 216mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #12141a; font-family: "Inter", sans-serif;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
svg { display: block; }
img { display: block; }

.sheet {
  position: relative;
  width: 303mm; height: 216mm;
  overflow: hidden;
  page-break-after: always;
}
.sheet:last-child { page-break-after: auto; }
.spread-out {
  background:
    radial-gradient(120mm 90mm at 96% 4%, rgba(255, 159, 28, .22), transparent 64%),
    radial-gradient(110mm 85mm at 4% 96%, rgba(255, 159, 28, .12), transparent 66%),
    radial-gradient(95mm 70mm at 48% 50%, rgba(255, 159, 28, .05), transparent 70%),
    radial-gradient(rgba(255, 255, 255, .048) 0.28mm, transparent 0.36mm) 0 0 / 5.2mm 5.2mm,
    #12141a;
  color: #f7f4ee;
}
.spread-in {
  background:
    radial-gradient(rgba(18, 20, 26, .035) 0.22mm, transparent 0.3mm) 0 0 / 5mm 5mm,
    #faf8f4;
  color: #12141a;
}
/* subtle vertical crease tint on inside spread only (visually grounds the fold) */
.fold-shade {
  position: absolute; left: 150.5mm; top: 0; bottom: 0; width: 2mm;
  background: linear-gradient(90deg, transparent, rgba(18, 20, 26, .045), transparent);
  pointer-events: none;
}
.spread-out .fold-shade {
  background: linear-gradient(90deg, transparent, rgba(0, 0, 0, .28), transparent);
}

/* panel safe areas: bleed=3mm, trim=0..297, fold=148.5, gutter=12mm */
.panel {
  position: absolute;
  top: 3mm; height: 210mm;
  width: 148.5mm;
  padding: 12mm 12mm 11mm;
  display: flex; flex-direction: column;
}
.panel.left { left: 3mm; }
.panel.right { left: 151.5mm; }

/* shared editorial atoms */
.kicker {
  display: inline-flex; align-items: center; gap: 2mm;
  font-family: "Space Grotesk", sans-serif;
  font-size: 6.2pt; font-weight: 700; letter-spacing: 0.19em;
  text-transform: uppercase; color: #b45309;
}
.kicker::before {
  content: ""; width: 5.5mm; height: 0.8mm; border-radius: 1mm; background: #ff9f1c;
}
.kicker.light { color: #ff9f1c; }

.run-head {
  display: flex; align-items: center; justify-content: space-between;
  padding-bottom: 3mm; border-bottom: 0.25mm solid #ded7c9;
  margin-bottom: 6mm;
}
.run-head .folio {
  font-family: "Space Grotesk", sans-serif;
  font-size: 7pt; font-weight: 700; letter-spacing: 0.14em; color: #7a7366;
}
.run-head.dark { border-bottom-color: rgba(255, 255, 255, .14); }
.run-head.dark .folio { color: #9da4b2; }

.brand-lockup { display: flex; align-items: center; gap: 2.8mm; }
.brand-lockup .lg {
  width: 9.5mm; height: 9.5mm; border-radius: 2.2mm; overflow: hidden;
  box-shadow: 0 0 0 0.25mm rgba(255, 159, 28, .42); flex: none;
}
.brand-lockup .lg svg { width: 100%; height: 100%; }
.brand-lockup .wd {
  font-family: "Space Grotesk", sans-serif;
  font-size: 13pt; font-weight: 700; letter-spacing: -0.02em; color: #f7f4ee; line-height: 1;
}
.brand-lockup .wd em { font-style: normal; color: #ff9f1c; }
.brand-lockup .tg {
  font-size: 4.7pt; font-weight: 600; letter-spacing: 0.16em;
  text-transform: uppercase; color: #9da4b2; margin-top: 0.8mm;
}

.p-foot {
  margin-top: auto;
  padding-top: 3mm;
  border-top: 0.22mm solid #ded7c9;
  display: flex; align-items: center; justify-content: space-between;
  font-size: 5.8pt; color: #6f695d; letter-spacing: 0.04em;
}
.p-foot b { font-family: "Space Grotesk", sans-serif; color: #12141a; font-weight: 700; }
.p-foot.dark { border-top-color: rgba(255, 255, 255, .14); color: #9da4b2; }
.p-foot.dark b { color: #f7f4ee; }

/* ---------------- PAGE 1: COVER (Extérieur Right) ---------------- */
.cv-top {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 10mm;
}
.cv-tag {
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.6pt; font-weight: 700; letter-spacing: 0.16em;
  text-transform: uppercase; color: #ff9f1c;
  border: 0.25mm solid rgba(255, 159, 28, .48);
  padding: 1.4mm 3mm; border-radius: 99mm;
}
.cv-title {
  font-family: "Space Grotesk", sans-serif;
  font-size: 27pt; font-weight: 700; line-height: 1.01;
  letter-spacing: -0.03em; color: #f7f4ee;
  margin-top: 3.5mm;
}
.cv-title em { font-style: normal; color: #ff9f1c; display: block; }
.cv-sub {
  margin-top: 4mm; font-size: 8.6pt; line-height: 1.48;
  color: #cfd3dd; max-width: 108mm;
}
.cv-ar {
  font-family: "Tajawal", sans-serif; direction: rtl; text-align: right;
  font-size: 9.8pt; font-weight: 700; color: #ff9f1c;
  margin-top: 2mm; align-self: flex-start;
}
.cv-mosaic {
  display: grid; grid-template-columns: 1fr 1fr; gap: 3.5mm;
  margin-top: 8.5mm;
}
.cv-tile {
  position: relative; height: 34.5mm;
  background: #ffffff; border-radius: 3mm; overflow: hidden;
  border: 0.35mm solid rgba(255, 159, 28, .35);
}
.cv-tile img { width: 100%; height: 100%; object-fit: cover; }
.cv-tile span {
  position: absolute; left: 2.2mm; bottom: 2mm;
  background: rgba(18, 20, 26, .84); color: #f7f4ee;
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.5pt; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; padding: 0.9mm 2.1mm; border-radius: 99mm;
  border: 0.2mm solid rgba(255, 159, 28, .45);
}
.cv-stats {
  display: grid; grid-template-columns: repeat(4, 1fr);
  margin-top: 7.5mm; padding-top: 4.5mm;
  border-top: 0.25mm solid rgba(255, 255, 255, .14);
}
.cv-stat { padding-right: 3mm; }
.cv-stat + .cv-stat { padding-left: 3.5mm; border-left: 0.22mm solid rgba(255, 255, 255, .14); }
.cv-stat b {
  font-family: "Space Grotesk", sans-serif;
  font-size: 16pt; font-weight: 700; color: #ff9f1c; line-height: 1; display: block;
}
.cv-stat span {
  font-size: 5.5pt; font-weight: 600; letter-spacing: 0.1em;
  text-transform: uppercase; color: #aeb4c2; display: block; margin-top: 1.1mm;
}
.cv-contacts {
  display: flex; align-items: center; justify-content: space-between;
  font-size: 6pt; color: #cfd3dd; width: 100%;
}
.cv-ci { display: inline-flex; align-items: center; gap: 1.4mm; }
.cv-ci svg { width: 3mm; height: 3mm; color: #ff9f1c; flex: none; }
.cv-ci b { color: #f7f4ee; font-weight: 700; }

/* ---------------- PAGE 4: BACK COVER (Extérieur Left) ---------------- */
.bk-title {
  font-family: "Space Grotesk", sans-serif;
  font-size: 21pt; font-weight: 700; line-height: 1.06;
  letter-spacing: -0.025em; color: #f7f4ee;
  margin-top: 3mm;
}
.bk-title em { font-style: normal; color: #ff9f1c; display: block; }
.bk-ar {
  font-family: "Tajawal", sans-serif; direction: rtl; text-align: right;
  font-size: 10.5pt; font-weight: 700; color: #ff9f1c;
  margin-top: 1.8mm; align-self: flex-start;
}
.bk-qrs {
  display: grid; grid-template-columns: 1fr 1fr; gap: 4mm;
  margin-top: 4.8mm;
  background: #ffffff; border-radius: 3.2mm;
  padding: 3.5mm 4mm;
  color: #12141a;
}
.bk-qr-item {
  display: flex; flex-direction: column; align-items: center; text-align: center;
}
.bk-qr-item + .bk-qr-item {
  border-left: 0.25mm solid #e5dfd3; padding-left: 4mm;
}
.bk-qr-box {
  width: 28mm; height: 28mm; padding: 1.1mm;
  border: 0.28mm solid #ddd6c7; border-radius: 2mm; background: #fff;
}
.bk-qr-box svg { width: 100%; height: 100%; }
.bk-qr-lbl {
  font-family: "Space Grotesk", sans-serif;
  font-size: 6.8pt; font-weight: 700; color: #12141a; margin-top: 1.8mm;
}
.bk-qr-sub {
  font-size: 5.3pt; color: #6c6659; margin-top: 0.4mm;
}
.bk-qr-ar {
  font-family: "Tajawal", sans-serif; direction: rtl;
  font-size: 6.5pt; font-weight: 700; color: #b45309; margin-top: 0.5mm;
}
.bk-dir {
  margin-top: 4.5mm; display: flex; flex-direction: column;
}
.bk-row {
  display: flex; align-items: center; gap: 3mm;
  padding: 2.35mm 0; border-bottom: 0.22mm solid rgba(255, 255, 255, .12);
}
.bk-row:first-child { border-top: 0.22mm solid rgba(255, 255, 255, .12); }
.bk-ico {
  width: 7.4mm; height: 7.4mm; border-radius: 50%; flex: none;
  display: flex; align-items: center; justify-content: center;
  border: 0.25mm solid rgba(255, 159, 28, .48); color: #ff9f1c;
}
.bk-ico.solid { background: #ff9f1c; border-color: #ff9f1c; color: #12141a; }
.bk-ico svg { width: 3.6mm; height: 3.6mm; }
.bk-meta { display: flex; flex-direction: column; flex: 1; }
.bk-lbl {
  font-size: 4.8pt; font-weight: 700; letter-spacing: 0.14em;
  text-transform: uppercase; color: #9da4b2;
}
.bk-val {
  font-family: "Space Grotesk", sans-serif;
  font-size: 9.2pt; font-weight: 700; color: #f7f4ee; line-height: 1.15; margin-top: 0.5mm;
}
.bk-val.sm { font-family: "Inter", sans-serif; font-size: 8.2pt; font-weight: 600; }
.bk-note { font-size: 5.7pt; color: #aeb4c2; text-align: right; max-width: 36mm; line-height: 1.3; }
.bk-note.ar { font-family: "Tajawal", sans-serif; direction: rtl; font-size: 7.4pt; color: #ff9f1c; font-weight: 700; }

.bk-steps {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 3.5mm;
  margin-top: 5mm;
}
.bk-step {
  border-top: 0.6mm solid #ff9f1c; padding-top: 2.3mm;
}
.bk-step .sn {
  font-family: "Space Grotesk", sans-serif;
  font-size: 7pt; font-weight: 700; color: #ff9f1c; letter-spacing: 0.1em;
}
.bk-step strong {
  display: block; font-family: "Space Grotesk", sans-serif;
  font-size: 7.6pt; color: #f7f4ee; margin-top: 0.8mm;
}
.bk-step p {
  font-size: 5.8pt; color: #aeb4c2; line-height: 1.35; margin-top: 0.7mm;
}

/* ---------------- PAGE 2: 8 FAMILIES GRID (Intérieur Left) ---------------- */
.in-title {
  font-family: "Space Grotesk", sans-serif;
  font-size: 21.5pt; font-weight: 700; line-height: 1.05;
  letter-spacing: -0.025em; color: #12141a;
}
.in-title em { font-style: normal; color: #ef8c00; }
.in-lead {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 4mm;
  margin-top: 2.6mm; margin-bottom: 5mm;
}
.in-lead p { font-size: 7.5pt; line-height: 1.45; color: #545047; max-width: 76mm; }
.in-lead .ar {
  font-family: "Tajawal", sans-serif; direction: rtl; text-align: right;
  font-size: 8.2pt; font-weight: 700; color: #b45309; flex: none;
}

.fam-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 2.8mm;
}
.fam-card {
  display: flex; gap: 2.6mm; align-items: stretch;
  background: #ffffff; border: 0.25mm solid #e2dbcf;
  border-radius: 2.4mm; padding: 2.15mm 2.3mm;
  position: relative; overflow: hidden;
  border-left: 1.15mm solid var(--fc);
  min-height: 22.8mm;
}
.fam-img {
  width: 18.5mm; height: 18.5mm; flex: none;
  background: #ffffff; border-radius: 1.6mm; overflow: hidden;
  border: 0.2mm solid #ece6db;
  display: flex; align-items: center; justify-content: center;
  align-self: center;
}
.fam-img img { width: 100%; height: 100%; object-fit: contain; padding: 0.5mm; }
.fam-body { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
.fam-top { display: flex; align-items: center; justify-content: space-between; gap: 1mm; }
.fam-num {
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.8pt; font-weight: 700; color: var(--fc); letter-spacing: 0.08em;
}
.fam-cnt {
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.4pt; font-weight: 700; color: #12141a;
  background: #f3efe7; padding: 0.5mm 1.8mm; border-radius: 99mm;
}
.fam-body h3 {
  font-family: "Space Grotesk", sans-serif;
  font-size: 7.4pt; font-weight: 700; color: #12141a; line-height: 1.15; margin-top: 0.6mm;
}
.fam-body p {
  font-size: 5.5pt; color: #645f55; line-height: 1.28; margin-top: 0.5mm;
}

.brands-band {
  margin-top: 4mm;
  background: #12141a; color: #f7f4ee;
  border-radius: 2.6mm; padding: 3.3mm 4.2mm;
}
.brands-band .bl {
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.2pt; font-weight: 700; letter-spacing: 0.17em;
  text-transform: uppercase; color: #ff9f1c; margin-bottom: 1.3mm;
}
.brands-band p {
  font-family: "Space Grotesk", sans-serif;
  font-size: 6.4pt; font-weight: 600; color: #e8eaf0; line-height: 1.48;
  letter-spacing: 0.04em;
}
.p2-commit {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 2.8mm;
  margin-top: 3.6mm;
}
.p2-cbox {
  background: #ffffff; border: 0.24mm solid #e2dbcf;
  border-radius: 2.2mm; padding: 2.5mm 2.7mm;
  border-top: 0.7mm solid #ff9f1c;
}
.p2-cbox b {
  display: block; font-family: "Space Grotesk", sans-serif;
  font-size: 8pt; font-weight: 700; color: #12141a;
}
.p2-cbox span {
  display: block; font-size: 5.25pt; color: #645f55; line-height: 1.3; margin-top: 0.45mm;
}

/* ---------------- PAGE 3: FLAGSHIPS & NUANCIERS (Intérieur Right) ---------------- */
.spot-list { display: flex; flex-direction: column; gap: 3.4mm; margin-top: 4.5mm; }
.spot {
  display: flex; gap: 3.6mm; align-items: stretch;
  background: #ffffff; border: 0.25mm solid #e2dbcf;
  border-radius: 2.8mm; padding: 3mm;
}
.spot-img {
  width: 26mm; height: 24.5mm; flex: none;
  border-radius: 2mm; overflow: hidden;
  border: 0.22mm solid #ece6db; background: #faf8f4;
}
.spot-img img { width: 100%; height: 100%; object-fit: cover; }
.spot-body { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }
.spot-k {
  display: flex; align-items: center; justify-content: space-between; gap: 2mm;
}
.spot-k span:first-child {
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.2pt; font-weight: 700; letter-spacing: 0.14em;
  text-transform: uppercase; color: #b45309;
}
.spot-ref {
  font-family: "Space Grotesk", sans-serif;
  font-size: 5.2pt; font-weight: 700; color: #6c6659;
}
.spot-body h3 {
  font-family: "Space Grotesk", sans-serif;
  font-size: 9.2pt; font-weight: 700; color: #12141a; line-height: 1.12; margin-top: 0.7mm;
}
.spot-specs {
  font-size: 6pt; color: #545047; line-height: 1.35; margin-top: 0.8mm;
}
.sw-bar {
  display: flex; height: 3.4mm; border-radius: 1mm; overflow: hidden;
  border: 0.2mm solid rgba(18, 20, 26, .16); margin-top: 1.8mm;
}
.sw-bar i { flex: 1; display: block; height: 100%; }
.spot-sw-note {
  font-size: 5pt; font-weight: 600; color: #756e62; margin-top: 0.8mm;
}

.why-head {
  font-family: "Space Grotesk", sans-serif;
  font-size: 6pt; font-weight: 700; letter-spacing: 0.17em;
  text-transform: uppercase; color: #12141a;
  margin-top: 5.8mm; margin-bottom: 2.6mm;
  display: flex; align-items: center; gap: 2mm;
}
.why-head::before {
  content: ""; width: 4.5mm; height: 0.75mm; border-radius: 1mm; background: #ff9f1c;
}
.why-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 2.8mm;
}
.why-card {
  background: #ffffff; border: 0.24mm solid #e2dbcf;
  border-radius: 2.2mm; padding: 2.7mm 3mm;
  display: flex; gap: 2.4mm; align-items: flex-start;
}
.why-ico {
  width: 6.4mm; height: 6.4mm; border-radius: 1.6mm; flex: none;
  background: #fff2dd; color: #b45309;
  display: flex; align-items: center; justify-content: center;
}
.why-ico svg { width: 3.5mm; height: 3.5mm; }
.why-card strong {
  display: block; font-family: "Space Grotesk", sans-serif;
  font-size: 7pt; font-weight: 700; color: #12141a; line-height: 1.15;
}
.why-card p {
  font-size: 5.45pt; color: #645f55; line-height: 1.32; margin-top: 0.5mm;
}

.p3-cta {
  margin-top: 4.8mm;
  background: linear-gradient(90deg, #ef8c00 0%, #ff9f1c 100%);
  color: #12141a; border-radius: 2.6mm;
  padding: 3.2mm 4.2mm;
  display: flex; align-items: center; justify-content: space-between; gap: 3mm;
}
.p3-cta strong {
  font-family: "Space Grotesk", sans-serif;
  font-size: 8.2pt; font-weight: 700; display: block; line-height: 1.1;
}
.p3-cta .ar-cta {
  font-family: "Tajawal", sans-serif; direction: rtl;
  font-size: 7.8pt; font-weight: 700; display: block; margin-top: 0.5mm;
}
.p3-cta .btn-pill {
  background: #12141a; color: #ff9f1c; direction: ltr;
  font-family: "Space Grotesk", sans-serif;
  font-size: 6.2pt; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; padding: 2mm 3.4mm; border-radius: 99mm;
  white-space: nowrap; flex: none; display: inline-block;
}
</style>
</head>
<body>

<!-- ==================== SHEET 1: EXTÉRIEUR (Page 4 + Page 1) ==================== -->
<section class="sheet spread-out">
  <div class="fold-shade"></div>

  <!-- LEFT: PAGE 4 — BACK COVER -->
  <div class="panel left">
    <div class="run-head dark">
      <div class="brand-lockup">
        <div class="lg">${LOGO_SVG}</div>
        <div>
          <div class="wd">NOVA<em>PUB</em></div>
          <div class="tg">Matériaux publicitaires</div>
        </div>
      </div>
      <span class="folio">04 / 04</span>
    </div>

    <span class="kicker light">Demande de devis · Commande</span>
    <h2 class="bk-title">Envoyez votre liste.<em>On s'occupe du reste.</em></h2>
    <div class="bk-ar">أرسل قائمتك، ونحن نتكفل بالباقي</div>

    <div class="bk-qrs">
      <div class="bk-qr-item">
        <div class="bk-qr-box">${qrWaSvg}</div>
        <div class="bk-qr-lbl">Devis WhatsApp</div>
        <div class="bk-qr-sub">Message pré-rempli</div>
        <div class="bk-qr-ar">اطلب عرض ثمن</div>
      </div>
      <div class="bk-qr-item">
        <div class="bk-qr-box">${qrSiteSvg}</div>
        <div class="bk-qr-lbl">Catalogue en ligne</div>
        <div class="bk-qr-sub">${TOTAL_REFS} fiches &amp; nuanciers</div>
        <div class="bk-qr-ar">تصفح الكتالوج</div>
      </div>
    </div>

    <div class="bk-dir">
      <div class="bk-row">
        <span class="bk-ico solid">${ICO.wa}</span>
        <div class="bk-meta">
          <span class="bk-lbl">WhatsApp direct</span>
          <span class="bk-val" dir="ltr">${esc(WA_DISPLAY)}</span>
        </div>
        <span class="bk-note">Réponse &lt; 1 h<br>Sam – Ven · 8h30–18h30</span>
      </div>
      <div class="bk-row">
        <span class="bk-ico">${ICO.mail}</span>
        <div class="bk-meta">
          <span class="bk-lbl">E-mail</span>
          <span class="bk-val sm">${esc(EMAIL)}</span>
        </div>
        <span class="bk-note">Demandes PDF &amp;<br>devis groupés</span>
      </div>
      <div class="bk-row">
        <span class="bk-ico">${ICO.globe}</span>
        <div class="bk-meta">
          <span class="bk-lbl">Site web</span>
          <span class="bk-val sm">${esc(SITE_LABEL)}</span>
        </div>
        <span class="bk-note">Recherche &amp; panier<br>de devis interactif</span>
      </div>
      <div class="bk-row">
        <span class="bk-ico">${ICO.instagram}</span>
        <div class="bk-meta">
          <span class="bk-lbl">Instagram</span>
          <span class="bk-val sm">${esc(IG_HANDLE)}</span>
        </div>
        <span class="bk-note">Nouveautés &amp;<br>coulisses d'atelier</span>
      </div>
      <div class="bk-row">
        <span class="bk-ico">${ICO.truck}</span>
        <div class="bk-meta">
          <span class="bk-lbl">Livraison nationale</span>
          <span class="bk-val sm">Partout au Maroc</span>
        </div>
        <span class="bk-note ar">توصيل لكل المغرب</span>
      </div>
    </div>

    <div class="bk-steps">
      <div class="bk-step">
        <span class="sn">01</span>
        <strong>Sélectionnez</strong>
        <p>Choisissez vos références, teintes et formats.</p>
      </div>
      <div class="bk-step">
        <span class="sn">02</span>
        <strong>Envoyez</strong>
        <p>Par WhatsApp ou via le formulaire du site.</p>
      </div>
      <div class="bk-step">
        <span class="sn">03</span>
        <strong>Recevez</strong>
        <p>Stock, délai et tarif confirmés sous 48 h.</p>
      </div>
    </div>

    <div class="p-foot dark">
      <span><b>${esc(BRAND)}</b> · Matériaux publicitaires &amp; impression</span>
      <span>04</span>
    </div>
  </div>

  <!-- RIGHT: PAGE 1 — FRONT COVER -->
  <div class="panel right">
    <div class="cv-top">
      <div class="brand-lockup">
        <div class="lg">${LOGO_SVG}</div>
        <div>
          <div class="wd">NOVA<em>PUB</em></div>
          <div class="tg">Maroc · Pro &amp; Atelier</div>
        </div>
      </div>
      <span class="cv-tag">Devis sous 48 h</span>
    </div>

    <span class="kicker light">Pour les pros de la communication visuelle</span>
    <h1 class="cv-title">MATÉRIAUX<em>PUBLICITAIRES</em>&amp; IMPRESSION.</h1>
    <p class="cv-sub">Supports souples et rigides, nuanciers professionnels, éclairage LED, encres, colles et outillage — livrés partout au Maroc.</p>
    <div class="cv-ar">شريكك في المواد الإشهارية ومستلزمات الطباعة</div>

    <div class="cv-mosaic">
      ${coverMosaic.map((m) => `
        <div class="cv-tile">
          <img src="${esc(m.img)}" alt="${esc(m.lbl)}">
          <span>${esc(m.lbl)}</span>
        </div>`).join("")}
    </div>

    <div class="cv-stats">
      <div class="cv-stat"><b>${TOTAL_REFS}</b><span>Références</span></div>
      <div class="cv-stat"><b>${TOTAL_CATS}</b><span>Familles pro</span></div>
      <div class="cv-stat"><b>${TOTAL_BRANDS}</b><span>Marques</span></div>
      <div class="cv-stat"><b>48 h</b><span>Devis gratuit</span></div>
    </div>

    <div class="p-foot dark">
      <div class="cv-contacts">
        <span class="cv-ci">${ICO.wa}<b dir="ltr">${esc(WA_DISPLAY)}</b></span>
        <span class="cv-ci">${ICO.mail}${esc(EMAIL)}</span>
        <span class="cv-ci">${ICO.globe}${esc(SITE_LABEL)}</span>
        <span class="cv-ci">${ICO.instagram}${esc(IG_HANDLE)}</span>
      </div>
    </div>
  </div>
</section>

<!-- ==================== SHEET 2: INTÉRIEUR (Page 2 + Page 3) ==================== -->
<section class="sheet spread-in">
  <div class="fold-shade"></div>

  <!-- LEFT: PAGE 2 — 8 FAMILIES -->
  <div class="panel left">
    <div class="run-head">
      <span class="kicker">Le catalogue complet</span>
      <span class="folio">02 / 04</span>
    </div>

    <h2 class="in-title">${TOTAL_CATS} familles. <em>${TOTAL_REFS} références.</em></h2>
    <div class="in-lead">
      <p>Tout ce dont les enseignistes, ateliers de signalétique et imprimeurs grand format ont besoin — structuré par famille et mis à jour avec notre stock.</p>
      <span class="ar">تشكيلة متكاملة للمهنيين</span>
    </div>

    <div class="fam-grid">
      ${families.map((f) => `
        <div class="fam-card" style="--fc:${f.color}">
          <div class="fam-img"><img src="${esc(f.img)}" alt="${esc(f.name)}"></div>
          <div class="fam-body">
            <div>
              <div class="fam-top">
                <span class="fam-num">${f.num}</span>
                <span class="fam-cnt">${f.count} réf.</span>
              </div>
              <h3>${esc(f.name)}</h3>
            </div>
            <p>${esc(f.desc)}</p>
          </div>
        </div>`).join("")}
    </div>

    <div class="brands-band">
      <div class="bl">${TOTAL_BRANDS} marques professionnelles distribuées</div>
      <p>${esc(brands)}</p>
    </div>

    <div class="p2-commit">
      <div class="p2-cbox"><b>Stock suivi</b><span>Disponibilités synchronisées sur nos ${TOTAL_REFS} fiches produits.</span></div>
      <div class="p2-cbox"><b>Tarifs pro</b><span>Prix adaptés selon la quantité, la teinte et le format choisi.</span></div>
      <div class="p2-cbox"><b>Maroc entier</b><span>Expédition rapide du colis unique à la commande d'atelier.</span></div>
    </div>

    <div class="p-foot">
      <span><b>${esc(BRAND)}</b> · Catalogue en ligne : ${esc(SITE_LABEL)}</span>
      <span>02</span>
    </div>
  </div>

  <!-- RIGHT: PAGE 3 — FLAGSHIP MATERIALS & WHY US -->
  <div class="panel right">
    <div class="run-head">
      <span class="kicker">Matières phares &amp; nuanciers</span>
      <span class="folio">03 / 04</span>
    </div>

    <h2 class="in-title">Les essentiels <em>d'atelier.</em></h2>

    <div class="spot-list">
      <div class="spot">
        <div class="spot-img"><img src="${esc(imgOf("oracal-651-vinyle-de-decoupe"))}" alt="ORACAL 651"></div>
        <div class="spot-body">
          <div>
            <div class="spot-k"><span>Vinyle de découpe</span><span class="spot-ref">${esc(skuOf("oracal-651-vinyle-de-decoupe"))}</span></div>
            <h3>ORACAL® 651 — 57 couleurs</h3>
            <p class="spot-specs">Film PVC calandré 70 µm · Adhésif permanent · Laizes 0,63 m &amp; 1,26 m · Usage extérieur jusqu'à 5 ans.</p>
          </div>
          <div>
            ${oracalStrip}
            <div class="spot-sw-note">Nuancier interactif disponible sur le site &amp; le PDF</div>
          </div>
        </div>
      </div>

      <div class="spot">
        <div class="spot-img"><img src="${esc(imgOf("alucobond-pliable"))}" alt="Alucobond pliable"></div>
        <div class="spot-body">
          <div>
            <div class="spot-k"><span>Panneaux ACP · Supports rigides</span><span class="spot-ref">${esc(skuOf("alucobond-pliable"))}</span></div>
            <h3>Alucobond® pliable — 4 mm</h3>
            <p class="spot-specs">Aluminium / noyau composite / aluminium · 1,50×2 m &amp; 1,50×4 m · Mat, brillant, brossé, miroir &amp; bois.</p>
          </div>
          <div>
            ${aluStrip}
            <div class="spot-sw-note">45 teintes architecturales pour enseignes &amp; façades</div>
          </div>
        </div>
      </div>

      <div class="spot">
        <div class="spot-img"><img src="${esc(imgOf("plexiglass-colore-pmma"))}" alt="Plexiglas PMMA"></div>
        <div class="spot-body">
          <div>
            <div class="spot-k"><span>PMMA Coulé · Signalétique</span><span class="spot-ref">${esc(skuOf("plexiglass-colore-pmma"))}</span></div>
            <h3>Plexiglas® coloré PMMA</h3>
            <p class="spot-specs">Épaisseur 3 mm · Castyplex, Madreperla &amp; Medglass · Translucide, opaque &amp; gamme miroir.</p>
          </div>
          <div>
            ${pmmaStrip}
            <div class="spot-sw-note">16 coloris coulés · Combinable avec Néon LED 12 teintes</div>
          </div>
        </div>
      </div>
    </div>

    <div class="why-head">Pourquoi choisir ${esc(BRAND)} ?</div>
    <div class="why-grid">
      <div class="why-card">
        <span class="why-ico">${ICO.clock}</span>
        <div>
          <strong>Devis sous 48 h</strong>
          <p>Confirmation stock, délai et tarif pro selon vos quantités.</p>
        </div>
      </div>
      <div class="why-card">
        <span class="why-ico">${ICO.layers}</span>
        <div>
          <strong>Options exactes</strong>
          <p>Sélection directe des teintes, largeurs, finitions &amp; puissances.</p>
        </div>
      </div>
      <div class="why-card">
        <span class="why-ico">${ICO.truck}</span>
        <div>
          <strong>Livraison Maroc</strong>
          <p>Du colis unique à la commande complète d'atelier.</p>
        </div>
      </div>
      <div class="why-card">
        <span class="why-ico">${ICO.chat}</span>
        <div>
          <strong>Conseiller dédié</strong>
          <p>Support rapide sur WhatsApp, du samedi au vendredi.</p>
        </div>
      </div>
    </div>

    <div class="p3-cta">
      <div>
        <strong>Prêt à chiffrer votre projet ?</strong>
        <span class="ar-cta">جودة مهنية وتوصيل سريع في جميع أنحاء المغرب</span>
      </div>
      <span class="btn-pill">Devis gratuit →</span>
    </div>

    <div class="p-foot">
      <span><b>${esc(BRAND)}</b> · Tous nos nuanciers sur ${esc(SITE_LABEL)}</span>
      <span>03</span>
    </div>
  </div>
</section>

</body>
</html>`;
}

/* ============================================================================
   SERVE & RENDER BOTH RAW BLEED PDFs
   ============================================================================ */
fs.mkdirSync(BUILD, { recursive: true });
const cardHtmlPath = path.join(BUILD, "card_pro.html");
const brochureHtmlPath = path.join(BUILD, "brochure_pro.html");
fs.writeFileSync(cardHtmlPath, cardHtml(), "utf8");
fs.writeFileSync(brochureHtmlPath, brochureHtml(), "utf8");

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".ttf": "font/ttf", ".json": "application/json",
};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
  const file = path.join(ROOT, rel || "index.html");
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end("not found"); return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
});

async function renderRawPdf(relHtml, outPdf, vw, vh) {
  const page = await browser.newPage();
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${PORT}/${relHtml}`, { waitUntil: "networkidle0", timeout: 60000 });
  await page.evaluate(() => Promise.all([...document.images].map((i) =>
    i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); }))));
  await page.evaluate(() => document.fonts ? document.fonts.ready : null);
  await page.pdf({
    path: outPdf,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", bottom: "0", left: "0", right: "0" },
  });
  await page.close();
  console.log(`  ✓ raw PDF -> ${path.basename(outPdf)} (${(fs.statSync(outPdf).size / 1024).toFixed(0)} Ko)`);
}

try {
  await renderRawPdf("designs/.build/card_pro.html", path.join(BUILD, "card_raw.pdf"), 680, 460);
  await renderRawPdf("designs/.build/brochure_pro.html", path.join(BUILD, "brochure_raw.pdf"), 1146, 816);
} finally {
  await browser.close();
  server.close();
}

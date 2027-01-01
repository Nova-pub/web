/* ============================================================
   make_catalogue.mjs — NOVAPUB catalogue PDF + OG cover (v2, DESIGN §9).

   Deterministic full-bleed A4 design: @page margin 0, one fixed
   210x297mm sheet per page, packed in JS with explicit mm budgets —
   so every page number is known BEFORE rendering:
     1  cover      visual: ink + dot grid, logo, photo mosaic, amber bar
     2  intro      "Notre univers" — editorial, cream
     3  sommaire   colored section bars, dot leaders, real page numbers
     4+ divider    per section: color panel + mini-TOC + photo mosaic
        grid pages color spine, section band, sub-category bars, cards
     last back     WhatsApp CTA

   After rendering a pdftotext probe VERIFIES: page count, per-page
   [[PG:n]] markers, every product name on its assigned page (no
   clipping / no drift), supplier leaks and pictographic emoji —
   the build fails loudly if anything mismatches.

   Images: pre-converted JPEGs in tools/.build/pdfimg/ (DCT passthrough
   keeps the file <= ~12 MB; auto-reconvert at lower quality if needed).
   Run: node tools/make_catalogue.mjs
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { getColorSwatches, cleanSku } from "../assets/js/swatches.js";

const require = createRequire(new URL("./e2e/package.json", import.meta.url));
const puppeteer = require("puppeteer-core");

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const OUT_PDF = path.join(ROOT, "catalogue.pdf");
const OUT_OG = path.join(ROOT, "og-cover.png");
const BUILD = path.join(ROOT, "tools", ".build");
const PDF_IMG = path.join(BUILD, "pdfimg");

const CHROME = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium-browser",
  "/usr/bin/chromium", "/snap/bin/chromium"].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error("no Chrome/Chromium found"); process.exit(1); }

/* ------------------------------------------------------------ brand config */
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/catalog.json"), "utf8"));
const cfgSrc = fs.readFileSync(path.join(ROOT, "assets/js/config.js"), "utf8");
const grab = (re, d) => (cfgSrc.match(re) || [])[1] || d;
const SITE = grab(/SITE_URL: *"([^"]+)"/, "https://YOUR-USERNAME.github.io/YOUR-REPO").replace(/\/$/, "");
const SITE_LABEL = /YOUR-USERNAME|YOUR-REPO/i.test(SITE) ? "Catalogue en ligne" : SITE;
const EMAIL = "novapub.ma@gmail.com";
const IG_HANDLE = "@nova_pub.ma";
const BRAND = grab(/BRAND:[\s\S]*?name:[\s]*"([^"]+)"/, "NOVAPUB");
const WA = grab(/WHATSAPP_DISPLAY: *"([^"]+)"/, "");
const WA_TEL = grab(/WHATSAPP: *"([^"]+)"/, "212768533129").replace(/\D/g, "");
const TAGLINE = grab(/tagline:[\s]*\{[\s]*fr:[\s]*"([^"]+)"/, "Matériaux publicitaires au Maroc");
const dateStr = new Date().toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric" });

const CURATED_COVER_SLUGS = [
  "oracal-651-vinyle-de-decoupe",
  "alucobond-pliable",
  "plexiglass-colore-pmma",
  "flex-thermocollant-metallique",
  "neon-led-flexible",
  "plexiglas-effet-miroir-extrude",
];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const LIG = { "ﬁ": "fi", "ﬂ": "fl", "ﬀ": "ff", "ﬃ": "ffi", "ﬄ": "ffl" };
const norm = (s) => String(s ?? "").replace(/\s+/g, " ")
  .replace(/[ﬁﬂﬀﬃﬄ]/g, (m) => LIG[m]).trim();

/* ------------------------------------------------------------ data model */
const children = new Map();
for (const c of catalog.categories) {
  children.set(c.parent || "", [...(children.get(c.parent || "") || []), c]);
}
const catName = new Map(catalog.categories.map((c) => [c.slug, c]));
const roots = catalog.categories.filter((c) => !c.parent);
const byCat = new Map();
for (const p of catalog.products) {
  if (!byCat.has(p.categorySlug)) byCat.set(p.categorySlug, []);
  byCat.get(p.categorySlug).push(p);
}
const rank = (p) => p.rank ?? 3;
const sortImp = (l) => [...l].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "fr"));

// pre-order walk: a group is any category node that has direct products
const groupsOf = (slug) => {
  const out = [];
  const walk = (s) => {
    const list = byCat.get(s) || [];
    if (list.length) out.push({ slug: s, name: catName.get(s)?.name || s, products: sortImp(list) });
    for (const k of children.get(s) || []) walk(k.slug);
  };
  walk(slug);
  return out;
};

/* ------------------------------------------------------------ section palette (DESIGN §9) */
const mixHex = (a, b, t) => {
  const px = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = px(a), B = px(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const PALETTE = [
  { hex: "#0f766e", onLight: "#0f766e" },
  { hex: "#4338ca", onLight: "#4338ca" },
  { hex: "#15803d", onLight: "#166534" },
  { hex: "#ef8c00", onLight: "#92400e" },
  { hex: "#c2410c", onLight: "#9a3412" },
  { hex: "#475569", onLight: "#475569" },
  { hex: "#b45309", onLight: "#92400e" },
  { hex: "#a21caf", onLight: "#a21caf" },
].map((p) => ({
  ...p,
  on: p.hex === "#ef8c00" ? "#12141a" : "#ffffff",   // text on the color (AA)
  tint: mixHex(p.hex, "#ffffff", 0.88),              // sub-bar bg (AA vs onLight)
  deep: mixHex(p.hex, "#12141a", 0.15),
}));

const sections = roots
  .map((r) => ({ id: r.slug, name: r.name, desc: (r.description || "").replace(/\{\{BRAND\}\}/g, BRAND), groups: groupsOf(r.slug) }))
  .map((s) => ({ ...s, products: s.groups.flatMap((g) => g.products) }))
  .filter((s) => s.products.length)
  .sort((a, b) => b.products.length - a.products.length || a.name.localeCompare(b.name, "fr"));
sections.forEach((s, i) => {
  Object.assign(s, PALETTE[i % PALETTE.length]);
  s.num = String(i + 1).padStart(2, "0");
  // synced category blurbs are a "Découvrez nos produits X chez Y Maroc."
  // template — replace with an editorial line for the section-opening band
  if (/^Découvrez nos produits .* chez .* Maroc\.?$/i.test(s.desc.trim()) || !s.desc) {
    s.desc = `${s.groups.length} groupes de produits, ${s.products.length} références — classés par usage, du consommable courant à l'équipement d'atelier.`;
  }
});

const REF = catalog.products.length;
const NB_CAT = catalog.categories.length;
const NB_BRAND = (catalog.brands || []).length;
const NB_GRP = sections.reduce((n, s) => n + s.groups.length, 0);

/* ------------------------------------------------------------ images */
/* Chrome embeds PNG/Flate losslessly (55 MB for a full catalogue) but
   passes JPEG through as DCT — cards point at pre-generated JPEGs. */
const jpgName = (localPath) => `${path.basename(localPath, path.extname(localPath))}.jpg`;
const cardSrc = (raw) => {
  if (!raw) return "";
  if (!raw.startsWith("assets/")) return raw;               // rare remote fallback
  const md = raw.replace("_original", "_md");
  const jpg = path.join(PDF_IMG, jpgName(md));
  return fs.existsSync(jpg) ? `/tools/.build/pdfimg/${jpgName(md)}` : `/${md}`;
};
// up to n distinct first-images, important products first, wraps if short
const imgsOf = (list, n) => {
  const uniq = [];
  const seen = new Set();
  for (const pass of [true, false]) {
    for (const p of list) {
      const u = (p.images || [])[0];
      if (!u || seen.has(u) || !!p.important !== pass) continue;
      seen.add(u); uniq.push(u);
    }
  }
  const out = [];
  for (let i = 0; uniq.length && out.length < n; i++) out.push(uniq[i % uniq.length]);
  return out;
};

/* ------------------------------------------------------------ nuancier definitions (original vector swatches) */
const prodBySlug = new Map(catalog.products.map((p) => [p.slug, p]));
const NUANCIER_PLANS = {
  "supports-souples": [
    {
      title: "Nuancier ORACAL® 651",
      subtitle: "Vinyle de découpe monomère calandré · 70 µm · Largeurs 0,63 m & 1,26 m",
      slugs: ["oracal-651-vinyle-de-decoupe"],
      perPage: 30,
      cols: 3,
      note: "Couleurs indicatives à l'écran et à l'impression — nuancier physique ou échantillon sur demande via WhatsApp.",
    },
    {
      title: "Nuancier VECTOR® Tape-651",
      subtitle: "Vinyle de découpe teinté masse · Codes couleur 323 à 394",
      slugs: ["vector-tape641-vinyle-de-decoupe-copie-muycfsxi"],
      perPage: 30,
      cols: 3,
      note: "Disponibilité des teintes confirmée par WhatsApp selon stock et laize souhaitée.",
    },
  ],
  "supports-rigides": [
    {
      title: "Nuancier Alucobond® (ACP)",
      subtitle: "Panneaux composites aluminium · Mat, brillant, métallisé, brossé, miroir & effet bois",
      slugs: ["alucobond-pliable"],
      perPage: 24,
      cols: 3,
      note: "Références 4 mm pliables & 3,7 mm non-pliables — demandez la disponibilité par code teinte.",
    },
    {
      title: "Nuanciers Plexiglas® & Lexan™",
      subtitle: "PMMA coulé coloré, PMMA effet miroir et polycarbonate Lexan™",
      multi: [
        { slug: "plexiglass-colore-pmma", heading: "Plexiglas Coulé coloré PMMA" },
        { slug: "plexiglas-effet-miroir-extrude", heading: "Plexiglas effet miroir extrudé" },
        { slug: "lexan", heading: "Lexan™ — teintes disponibles" },
      ],
      cols: 4,
      note: "Épaisseurs et formats sur demande. Échantillons disponibles pour validation colorimétrique.",
    },
  ],
  "eclairage-solutions-led": [
    {
      title: "Palette Éclairage LED",
      subtitle: "Couleurs de lumière disponibles pour néons flexibles, rubans et pixels LED",
      multi: [
        { slug: "neon-led-flexible", heading: "Néon LED flexible" },
        { slug: "ruban-led-zigzag-en-s-120-led", heading: "Ruban LED Zigzag en S 120 LED" },
        { slug: "pixel-led-couleur-standard", heading: "Pixel LED couleur standard" },
      ],
      cols: 4,
      note: "Rendu lumineux indicatif — consultez-nous pour choisir la température de couleur (K) adaptée à votre enseigne.",
    },
  ],
};

function buildNuancierSheets(sec) {
  const plans = NUANCIER_PLANS[sec.id] || [];
  const sheets = [];
  for (const plan of plans) {
    if (plan.multi) {
      const blocks = plan.multi
        .map((m) => {
          const p = prodBySlug.get(m.slug);
          const cs = p ? getColorSwatches(p) : null;
          if (!cs) return "";
          return { heading: m.heading, p, swatches: cs.swatches, count: cs.count };
        })
        .filter(Boolean);
      if (blocks.length) {
        sheets.push({ type: "multi", title: plan.title, subtitle: plan.subtitle, cols: plan.cols || 4, note: plan.note, blocks });
      }
      continue;
    }
    const p = prodBySlug.get(plan.slugs[0]);
    const cs = p ? getColorSwatches(p) : null;
    if (!cs) continue;
    const per = plan.perPage || 30;
    const totalParts = Math.ceil(cs.swatches.length / per);
    for (let i = 0; i < cs.swatches.length; i += per) {
      const part = Math.floor(i / per) + 1;
      sheets.push({
        type: "single",
        title: totalParts > 1 ? `${plan.title} (${part}/${totalParts})` : plan.title,
        tocTitle: plan.title,
        firstPart: part === 1,
        subtitle: plan.subtitle,
        cols: plan.cols || 3,
        note: plan.note,
        p,
        swatches: cs.swatches.slice(i, i + per),
        totalCount: cs.count,
      });
    }
  }
  return sheets;
}

/* ------------------------------------------------------------ deterministic pagination (mm) */
const CARD_H = 56;      // card height (35 img + 21 body)
const PITCH = 60;       // row pitch = CARD_H + 4mm gap
const BAR_H = 9.5;      // sub-category bar 7 + 2.5 margin
const PAD_T = 13, PAD_B = 15;
const BAND = 15;        // section band 12 + 3 gap
const BAND1 = 25;       // section-opening band 22 + 3 gap
const USABLE = 297 - PAD_T - PAD_B - BAND;    // 254 — 4 rows + bar fit (249.5)
const USABLE1 = 297 - PAD_T - PAD_B - BAND1;  // 244 — opening page holds 3 rows + bar

const FRONT = 3;        // cover, intro, sommaire
let pageNo = FRONT;
const prodPage = new Map();     // product slug -> printed page

for (const sec of sections) {
  sec.divider = ++pageNo;       // divider sheet
  sec.firstGrid = ++pageNo;     // first grid sheet (never shares the divider)
  sec.rows = [[]];              // rows per grid page
  sec.groupPage = new Map();    // group slug -> printed page
  let cursor = 0, gi = 0;
  for (const grp of sec.groups) {
    for (let r = 0; r * 3 < grp.products.length; r++) {
      const row = grp.products.slice(r * 3, r * 3 + 3);
      const cap = gi === 0 ? USABLE1 : USABLE;
      const need = (r === 0 ? BAR_H : 0) + PITCH;
      if (cursor + need > cap) { pageNo++; cursor = 0; gi++; sec.rows.push([]); }
      if (r === 0) sec.groupPage.set(grp.slug, pageNo);
      sec.rows[gi].push({ grp, row, bar: r === 0 });
      for (const p of row) prodPage.set(p.slug, pageNo);
      cursor += need;
    }
    sec.lastPage = pageNo;
  }
  // space left on the section's last grid page — a sparse end page gets a
  // closer panel instead of an empty half
  sec.endGi = gi;
  sec.endVoid = (gi === 0 ? USABLE1 : USABLE) - cursor;

  // append original vector Nuancier pages right at the end of the section
  sec.nuanciers = buildNuancierSheets(sec);
  sec.nuancierToc = [];
  for (const nu of sec.nuanciers) {
    nu.page = ++pageNo;
    if (nu.type === "multi") {
      sec.nuancierToc.push({ name: nu.title, page: nu.page });
    } else if (nu.firstPart) {
      sec.nuancierToc.push({ name: nu.tocTitle, page: nu.page });
    }
    sec.lastPage = pageNo;
  }
}
const TOTAL = pageNo + 1;       // + back cover

/* ------------------------------------------------------------ broker-leak patterns (mirror of check_site.py) */
/* pdftotext may interleave flex siblings around our own number
   ("+212 768 533" … "129") — strip the whole own-number span first,
   tolerating up to 60 chars of extraction noise, then any remnant of
   our unique digit prefix. */
const stripOwn = (t) => t
  .replace(/212[\s.-]*768[\s.-]*533[\s\S]{0,60}?129/g, " ")
  .replace(/212[\s.-]*768[\s.-]*533/g, " ")
  .replace(/novapub\.ma@gmail\.com/gi, " ")
  .replace(/(?:https?:\/\/)?(?:www\.)?instagram\.com\/nova_pub\.ma\/?(?:\?[^\s]*)?/gi, " ");
const LEAKS = [
  ["supplier name", /\bforbest\b/i],
  ["phone number", /\+212[\d\s().-]{7,}\d|(?<!\d)0[5-7](?:[\s.-]?\d{2}){4}(?!\d)/],
  ["e-mail address", /[\w.+-]+@[\w.-]+\.\w{2,}(?!.*\.(?:webp|jpg|jpeg|png|svg))/i],
  ["social URL", /https?:\/\/(?:www\.)?(?:facebook\.com\/(?!sharer)|instagram\.com\/|linkedin\.com\/|youtube\.com\/|tiktok\.com\/)\S*/i],
  ["third-party WhatsApp", /wa\.me\/(?!212768533129)\d{8,}|api\.whatsapp\.com\/(?:phone=(?!212768533129)\d|\?text=)/i],
  ["supplier city", /\bSalé\b|\bTanger\b|سلا|طنجة/i],
  ["supplier SKU prefix", /\bFB26-\d+/i],
  ["raw COPY SKU suffix", /\bNP-26-\d+-COPY\b/i],
];
const EMOJI_OK = new Set(["→", "←", "✕", "✓", "●", "…", "—", "·", "×", "°", "™", "©", "®"]);

/* ------------------------------------------------------------ markup */
const productUrl = (p) => `${SITE}/product.html?slug=${encodeURIComponent(p.slug)}`;
/* direct WhatsApp line for a product — same glyph the site uses (no emoji) */
const WA_GLYPH = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.13c-.25.7-1.44 1.33-1.99 1.41-.53.08-1.19.11-1.92-.12-.44-.14-1.01-.33-1.74-.64-3.08-1.33-5.09-4.44-5.24-4.64-.16-.2-1.27-1.69-1.27-3.22 0-1.53.8-2.28 1.09-2.59.29-.31.63-.38.84-.38h.6c.19 0 .46-.07.72.55.27.64.91 2.22.99 2.38.08.16.13.35.03.55-.11.21-.16.34-.31.52-.16.18-.33.4-.47.53-.16.16-.32.33-.14.63.18.31.81 1.34 1.74 2.17 1.19 1.07 2.2 1.4 2.51 1.56.31.16.49.13.67-.08.18-.21.77-.9.98-1.21.21-.31.42-.26.7-.15.29.11 1.81.86 2.12 1.01.31.16.52.23.6.36.07.13.07.76-.18 1.46z"/></svg>`;
const waProductUrl = (p) => {
  const sku = cleanSku(p.sku);
  return `https://wa.me/${WA_TEL}?text=${encodeURIComponent(
    `Bonjour, je souhaite un devis pour : ${p.name}${sku ? ` (réf. ${sku})` : ""} — ${productUrl(p)}`)}`;
};
const waSampleUrl = (p) => {
  const sku = cleanSku(p.sku);
  return `https://wa.me/${WA_TEL}?text=${encodeURIComponent(
    `Bonjour, je souhaite recevoir des informations / un échantillon couleur pour : ${p.name}${sku ? ` (réf. ${sku})` : ""} — ${productUrl(p)}`)}`;
};
const LOGO = (size) => `<svg viewBox="0 0 64 64" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="15" fill="#12141a" stroke="#ff9f1c" stroke-width="2"/><path d="M16 49V15h9.5v34z" fill="#f7f4ee"/><path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/><path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/><path d="M37.8 49 48 49v-9.6z" fill="#ef8c00"/><path d="M16 15h10.2L29 20.5 25.5 29z" fill="#ffb84d"/><rect x="49" y="8" width="7" height="2" rx="1" fill="#ff9f1c"/><rect x="54" y="8" width="2" height="7" rx="1" fill="#ff9f1c"/></svg>`;
const BRAND_N = BRAND.toUpperCase() === "NOVAPUB" ? `NOVA<i>PUB</i>` : `${esc(BRAND).slice(0, -1)}<i>${esc(BRAND).slice(-1)}</i>`;
const mk = (n) => `<span class="mk">[[PG:${n}]]</span>`;
const foot = (n, cls = "") => `<div class="foot ${cls}">
    <span><b>${esc(BRAND)}</b> · Catalogue produits · ${esc(SITE_LABEL)}</span>
    <span>WhatsApp ${esc(WA)} · page ${n} / ${TOTAL}</span>
  </div>`;

const card = (p) => {
  const img = (p.images || [])[0];
  const sku = cleanSku(p.sku);
  const cs = getColorSwatches(p);
  const tech = (p.specs || []).slice(0, 2).map(([k, v]) => `${k} : ${v}`);
  const meta = [sku, ...tech].filter(Boolean).join(" · ")
    || (p.attributes || []).slice(0, 2).filter(Boolean).join(" · ");
  const site = productUrl(p);
  const dotRow = cs
    ? `<span class="pc-sw">${cs.swatches.slice(0, 5).map((sw) =>
        `<i style="background:${esc(sw.bg)}"></i>`).join("")}<em>${cs.count} coul.</em></span>`
    : "";
  return `
  <div class="pc">
    <a class="pc-link" href="${esc(site)}">
      <div class="pc-img">${img ? `<img src="${esc(cardSrc(img))}" alt="${esc(p.name)}">` : `<span class="ph">${esc((p.name || "?").slice(0, 2))}</span>`}</div>
      <div class="pc-b">
        <span class="pc-brand${p.brand ? "" : " ghost"}">${p.brand ? esc(p.brand) : ""}</span>
        <span class="pc-name">${esc(p.name)}</span>
        ${dotRow}
        <span class="pc-sku">${esc(meta)}</span>
      </div>
    </a>
    <a class="pc-wa" href="${esc(waProductUrl(p))}" target="_blank" rel="noopener"
       aria-label="WhatsApp — ${esc(p.name)}">${WA_GLYPH}</a>
  </div>`;
};

/* ---- 1. cover ---- */
const coverSheet = () => {
  const curated = CURATED_COVER_SLUGS
    .map((s) => prodBySlug.get(s))
    .filter((p) => p && (p.images || []).length)
    .map((p) => p.images[0]);
  const mos = curated.length >= 6 ? curated.slice(0, 6) : imgsOf(catalog.products.filter((p) => p.important), 6);
  const totalNuanciers = sections.reduce((n, s) => n + s.nuanciers.length, 0);
  return `<section class="sheet cover" id="pg-1">
  <div class="cv-glow"></div>
  <div class="cv-head">${LOGO(44)}<span class="nm">${BRAND_N}</span><span class="cv-date">${esc(dateStr)}</span></div>
  <div class="cv-body">
    <div class="cv-txt">
      <h1>Catalogue produits<em>${esc(TAGLINE)}</em></h1>
      <p class="lead">Toute la gamme professionnelle — supports souples et rigides, nuanciers couleurs,
         éclairage LED, encres, colles et outillage — classée par famille. Chaque fiche renvoie à sa page sur notre site.</p>
      <div class="pills">
        <span class="pill amb">${REF} références</span>
        <span class="pill">${sections.length} familles</span>
        <span class="pill">${totalNuanciers} planches nuanciers</span>
        <span class="pill">Devis sous 48 h</span>
      </div>
    </div>
    <div class="cv-mos">${mos.map((u) => `<span class="tile"><img src="${esc(cardSrc(u))}" alt=""></span>`).join("")}</div>
  </div>
  <div class="cv-bar"><span>WhatsApp <b>${esc(WA)}</b></span><span>Devis sous 48 h · Livraison partout au Maroc</span><span>${esc(SITE_LABEL)}</span></div>
  ${mk(1)}
</section>`;
};

/* ---- 2. intro ---- */
const introSheet = () => {
  const strip = imgsOf(catalog.products.filter((p) => p.important), 3);
  const stats = [[REF, "références"], [sections.length, "familles"], [NB_GRP, "groupes"], [NB_BRAND, "marques"]];
  return `<section class="sheet plain" id="pg-2">
  <div class="in-pad">
    <span class="kicker">${esc(BRAND)} — Catalogue ${new Date().getFullYear()}</span>
    <h2>Notre univers</h2>
    <p class="ilead">${esc(BRAND)} fournit les matériaux publicitaires et les fournitures d'impression
       dont les enseignes, les ateliers et les fabricants de signalétique ont besoin au quotidien.
       Ce catalogue rassemble l'ensemble de nos familles, classées par usage.</p>
    <div class="icols">
      <div class="icol">
        <h3>Notre métier</h3>
        <p>Nous sélectionnons chaque référence pour sa qualité professionnelle et sa disponibilité :
           films et adhésifs, supports rigides et souples, éclairage LED, colles, consommables et
           outillage. Les fiches produits détaillent les caractéristiques, les dimensions et les
           compatibilités de chaque article.</p>
        <h3>Nos domaines</h3>
        <p>Huit familles couvrent le cycle complet de la signalétique et de l'impression — de
           l'impression sur support à la finition, du montage à l'éclairage. Vous y trouvez
           ${NB_GRP} groupes de produits et ${REF} références, du consommable courant à
           l'équipement d'atelier.</p>
      </div>
      <div class="icol">
        <h3>Notre engagement</h3>
        <p>Les disponibilités affichées sur nos fiches sont mises à jour chaque jour avec notre
           stock. Chaque nom et chaque image de ce catalogue renvoie à la fiche correspondante
           sur notre site, avec ses photos, ses détails et ses produits associés.</p>
        <h3>Devis &amp; livraison</h3>
        <p>Envoyez la référence et la quantité sur WhatsApp : nous confirmons le stock, le délai
           et le tarif sous 48 heures. Livraison partout au Maroc, du colis unique à la
           commande complète d'atelier.</p>
      </div>
    </div>
    <div class="istats">${stats.map(([n, l]) => `<div class="istat"><b>${n}</b><span>${l}</span></div>`).join("")}</div>
    <div class="istrip">${strip.map((u) => `<span class="tile"><img src="${esc(cardSrc(u))}" alt=""></span>`).join("")}</div>
  </div>
  ${foot(2)}
  ${mk(2)}
</section>`;
};

/* ---- 3. sommaire ---- */
const sommaireSheet = () => {
  const col = [[], []], cnt = [0, 0];
  for (const s of sections) {
    const i = cnt[0] <= cnt[1] ? 0 : 1;
    col[i].push(s);
    cnt[i] += s.groups.length + s.nuancierToc.length + 1;
  }
  const block = (s) => `
    <div class="tsec">
      <a class="tbar" href="#pg-${s.divider}" style="background:${s.hex};color:${s.on}"><span><b>${s.num}</b> ${esc(s.name)}</span><span>pp. ${s.divider}–${s.lastPage}</span></a>
      ${s.groups.map((g) => `<a class="trow" href="#pg-${s.groupPage.get(g.slug)}"><span class="tn">${esc(g.name)}</span><span class="ld"></span><span class="tp">${s.groupPage.get(g.slug)}</span></a>`).join("")}
      ${s.nuancierToc.map((nt) => `<a class="trow nu" href="#pg-${nt.page}"><span class="tn">${esc(nt.name)}</span><span class="ld"></span><span class="tp">${nt.page}</span></a>`).join("")}
    </div>`;
  return `<section class="sheet plain" id="pg-3">
  <div class="in-pad">
    <span class="kicker">${esc(BRAND)} — Catalogue produits</span>
    <h2>Sommaire</h2>
    <div class="tcols"><div class="tcol">${col[0].map(block).join("")}</div><div class="tcol">${col[1].map(block).join("")}</div></div>
  </div>
  ${foot(3)}
  ${mk(3)}
</section>`;
};

/* ---- 4. section divider ---- */
const dividerSheet = (s) => {
  const mos = imgsOf(s.products, 8);
  return `<section class="sheet div" id="pg-${s.divider}" style="--c:${s.hex};--ct:${s.on};--cd:${s.onLight};--tint:${s.tint}">
  <div class="dv-panel">
    <span class="dv-num">${s.num}</span>
    <h2>${esc(s.name)}</h2>
    <span class="dv-meta">${s.products.length} références · ${s.groups.length} groupes · pp. ${s.firstGrid}–${s.lastPage}</span>
    <div class="dv-toc">
      ${s.groups.map((g) => `<a class="trow light" href="#pg-${s.groupPage.get(g.slug)}"><span class="tn">${esc(g.name)}</span><span class="ld"></span><span class="tp">${s.groupPage.get(g.slug)}</span></a>`).join("")}
      ${s.nuancierToc.map((nt) => `<a class="trow light nu" href="#pg-${nt.page}"><span class="tn">${esc(nt.name)}</span><span class="ld"></span><span class="tp">${nt.page}</span></a>`).join("")}
    </div>
    <div class="dv-brand">${LOGO(24)}<span class="nm sm">${esc(BRAND)}</span></div>
  </div>
  <div class="dv-mos">${mos.map((u) => `<span class="tile"><img src="${esc(cardSrc(u))}" alt=""></span>`).join("")}</div>
  <div class="foot dv"><span></span><span>WhatsApp ${esc(WA)} · page ${s.divider} / ${TOTAL}</span></div>
  ${mk(s.divider)}
</section>`;
};

/* ---- 5. grid pages ---- */
/* section-end closer: fills the void a greedy packer leaves behind with a
   conversion panel (WhatsApp-first), sized to the exact space available */
const closerBlock = (voidMm) => {
  const h = Math.round(Math.min(voidMm - 16, 104) * 10) / 10;
  const bottom = Math.round(((voidMm - h) / 2) * 10) / 10;
  return `<div class="closer" style="height:${h}mm;bottom:${bottom}mm">
    <div class="cl-in">
      <span class="cl-k">Une référence précise ?</span>
      <p class="cl-t">Envoyez le nom, la photo ou le SKU : nous confirmons le stock,
         le délai et le tarif sous 48 heures.</p>
      <span class="cl-btn">WhatsApp ${esc(WA)}</span>
      <span class="cl-site">${esc(SITE_LABEL)}</span>
    </div>
  </div>`;
};

/* ---- 5b. original vector Nuancier sheet ---- */
const nuSwatchTile = (sw) => `
  <div class="nu-tile">
    <div class="nu-chip" style="background:${esc(sw.bg)}">
      ${sw.code ? `<span class="nu-code ${sw.darkText ? "dk" : "lt"}">${esc(sw.code)}</span>` : ""}
    </div>
    <div class="nu-meta">
      <strong>${esc(sw.label)}</strong>
      ${(sw.ral || sw.finish) ? `<span>${esc([sw.ral, sw.finish].filter(Boolean).join(" · "))}</span>` : ""}
    </div>
  </div>`;

const nuancierSheet = (s, nu) => {
  const sampleLink = nu.type === "single" ? waSampleUrl(nu.p) : waSampleUrl(nu.blocks[0].p);
  const body = nu.type === "single"
    ? `<div class="nu-grid cols-${nu.cols}">${nu.swatches.map(nuSwatchTile).join("")}</div>`
    : nu.blocks.map((b) => `
        <div class="nu-block">
          <div class="sub"><span>${esc(b.heading)}</span><span class="sn">${b.count} coul.</span></div>
          <div class="nu-grid cols-${nu.cols} compact">${b.swatches.map(nuSwatchTile).join("")}</div>
        </div>`).join("");
  return `<section class="sheet grid" id="pg-${nu.page}" style="--c:${s.hex};--ct:${s.on};--cd:${s.onLight};--tint:${s.tint}">
  <div class="spine"><span>${esc(BRAND)} · ${esc(s.name)}</span></div>
  <div class="gp nu-page">
    <div class="band big">
      <div class="bi"><h3>${esc(nu.title)}</h3><p>${esc(nu.subtitle)}</p></div>
      <a class="nu-wa" href="${esc(sampleLink)}" target="_blank" rel="noopener">${WA_GLYPH} Échantillon</a>
    </div>
    <div class="nu-body">${body}</div>
    <p class="nu-note">${esc(nu.note)}</p>
  </div>
  ${foot(nu.page)}
  ${mk(nu.page)}
</section>`;
};

const gridSheet = (s, gi) => {
  const n = s.firstGrid + gi;
  const band = gi === 0
    ? `<div class="band big"><div class="bi"><h3>${esc(s.name)}</h3>${s.desc ? `<p>${esc(s.desc)}</p>` : ""}</div><span class="bn">${s.products.length} références</span></div>`
    : `<div class="band"><h3>${esc(s.name)}</h3><span class="bn">${s.products.length} références</span></div>`;
  const body = s.rows[gi].map(({ grp, row, bar }) => `
    ${bar ? `<div class="sub"><span>${esc(grp.name)}</span><span class="sn">${grp.products.length} réf.</span></div>` : ""}
    <div class="grow">${row.map(card).join("")}</div>`).join("");
  const closer = gi === s.endGi && s.endVoid >= 55 ? closerBlock(s.endVoid) : "";
  return `<section class="sheet grid" id="pg-${n}" style="--c:${s.hex};--ct:${s.on};--cd:${s.onLight};--tint:${s.tint}">
  <div class="spine"><span>${esc(BRAND)} · ${esc(s.name)}</span></div>
  <div class="gp">
    ${band}
    <div class="rows">${body}</div>
    ${closer}
  </div>
  ${foot(n)}
  ${mk(n)}
</section>`;
};

/* ---- 6. back cover ---- */
const backSheet = () => `<section class="sheet back" id="pg-${TOTAL}">
  <div class="bk-in">
    ${LOGO(56)}<span class="nm big">${BRAND_N}</span>
    <h2>Un prix, une disponibilité, tout de suite</h2>
    <p>Envoyez la référence et la quantité : nous confirmons le stock, le délai et le tarif
       sous 48 heures. Livraison partout au Maroc.</p>
    <span class="bigbtn">WhatsApp ${esc(WA)}</span>
    <span class="bsite">${esc(SITE_LABEL)}</span>
    <span class="bmeta">${esc(EMAIL)} · Instagram ${esc(IG_HANDLE)}</span>
  </div>
  ${mk(TOTAL)}
</section>`;

/* ------------------------------------------------------------ CSS */
const CSS = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: Inter, system-ui, sans-serif; color: #12141a;
       -webkit-print-color-adjust: exact; print-color-adjust: exact; }
img { display: block; max-width: 100%; }
a { color: inherit; text-decoration: none; }

.sheet { position: relative; width: 210mm; height: 297mm; overflow: hidden;
         page-break-after: always; background: #f7f4ee; }
.sheet:last-child { page-break-after: auto; }
.mk { position: absolute; top: 0; left: 0; font-size: 1px; line-height: 1px;
      color: rgba(0, 0, 0, 0); }
.foot { position: absolute; left: 16mm; right: 16mm; bottom: 4.5mm; display: flex;
        justify-content: space-between; font-size: 7.4pt; color: #6b6659; }
.foot b { color: #12141a; font-family: "Space Grotesk", sans-serif; }
.foot.lt { color: rgba(255, 255, 255, .55); }
.foot.lt b { color: #fff; }
.foot.dv { left: 94mm; }
.kicker { font-size: 8pt; font-weight: 700; letter-spacing: .2em; text-transform: uppercase;
          color: #b45309; }
h2 { font-family: "Space Grotesk", sans-serif; font-size: 30px; letter-spacing: -.02em;
     color: #12141a; margin-top: 2.5mm; }

/* ---- cover ---- */
.cover { background: #12141a; color: #fff; }
.cv-glow { position: absolute; inset: 0;
  background: radial-gradient(700px 430px at 86% -8%, rgba(255, 159, 28, .26), transparent 60%),
              radial-gradient(560px 380px at -8% 108%, rgba(255, 159, 28, .14), transparent 60%),
              radial-gradient(rgba(255, 255, 255, .05) 1px, transparent 1.4px) 0 0 / 24px 24px; }
.cv-head { position: absolute; top: 15mm; left: 16mm; right: 16mm; display: flex;
           align-items: center; gap: 4mm; }
.nm { font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 21px;
      letter-spacing: -.02em; color: #fff; }
.nm i { font-style: normal; color: #ff9f1c; }
.cv-date { margin-left: auto; font-size: 8.5pt; color: #767d8d; }
.cv-body { position: absolute; left: 16mm; right: 16mm; top: 42mm; bottom: 22mm;
           display: flex; gap: 8mm; align-items: center; }
.cv-txt { flex: 1; }
.cv-txt h1 { font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 33px;
             line-height: 1.12; letter-spacing: -.03em; color: #fff; }
.cv-txt h1 em { display: block; font-style: normal; color: #ff9f1c; margin-top: 2.5mm; }
.lead { font-size: 10.5pt; line-height: 1.6; color: #aeb4c2; margin-top: 5mm; max-width: 88mm; }
.pills { display: flex; flex-wrap: wrap; gap: 2.5mm; margin-top: 7mm; }
.pill { font-size: 8pt; font-weight: 600; color: #cfd3dd; background: rgba(255, 255, 255, .07);
        border: .8pt solid rgba(255, 255, 255, .18); padding: 4px 10px; border-radius: 99px; }
.pill.amb { background: #ff9f1c; border-color: #ff9f1c; color: #12141a; font-weight: 700; }
.cv-mos { width: 76mm; flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 4mm; }
.tile { display: block; height: 39mm; border-radius: 3mm; overflow: hidden;
        border: .8pt solid rgba(255, 159, 28, .35); background: #1a1d26; }
.tile img { width: 100%; height: 100%; object-fit: cover; }
.cv-bar { position: absolute; left: 0; right: 0; bottom: 0; height: 16mm; background: #ff9f1c;
          color: #12141a; display: flex; align-items: center; justify-content: space-between;
          padding: 0 16mm; font-size: 8.5pt; font-weight: 600; }
.cv-bar span { white-space: nowrap; }
.cv-bar b { font-weight: 800; }

/* ---- plain pages (intro, sommaire) ---- */
.in-pad { position: absolute; left: 16mm; right: 16mm; top: 14mm; bottom: 15mm; }
.ilead { font-size: 11.5pt; line-height: 1.55; color: #4a505c; margin-top: 3.5mm;
         max-width: 176mm; }
.icols { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm 9mm; margin-top: 7mm; }
.icol h3 { font-family: "Space Grotesk", sans-serif; font-size: 11.5pt; color: #12141a;
           border-left: 2.5pt solid #ff9f1c; padding-left: 3mm; margin: 4.5mm 0 1.5mm; }
.icol h3:first-child { margin-top: 0; }
.icol p { font-size: 9.5pt; line-height: 1.62; color: #4a505c; }
.istats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3.5mm; margin-top: 9mm; }
.istat { background: #fff; border: .8pt solid #e6dfd3; border-radius: 2.5mm;
         padding: 3.5mm 4mm; display: grid; gap: 1mm; }
.istat b { font-family: "Space Grotesk", sans-serif; font-size: 17px; color: #12141a; }
.istat span { font-size: 7.5pt; font-weight: 600; letter-spacing: .1em;
              text-transform: uppercase; color: #6b6659; }
.istrip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin-top: 9mm; }
.istrip .tile { height: 46mm; border-color: #e6dfd3; background: #fff; }

/* ---- sommaire ---- */
.tcols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10mm; margin-top: 7mm; }
.tsec { margin-bottom: 3mm; break-inside: avoid; }
.tbar { height: 6mm; border-radius: 1.6mm; display: flex; align-items: center;
        justify-content: space-between; padding: 0 3mm; font-size: 8.5pt; font-weight: 700; }
.tbar b { font-family: "Space Grotesk", sans-serif; margin-right: 1.5mm; }
.trow { display: flex; align-items: flex-end; font-size: 7.8pt; color: #3c4250;
        padding: .5mm 0 .5mm 4mm; }
.tn { max-width: 74%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ld { flex: 1; border-bottom: 1px dotted #b6ae9e; margin: 0 2mm 1.4mm; }
.tp { font-weight: 700; color: #12141a; font-variant-numeric: tabular-nums; }

/* ---- divider ---- */
.dv-panel { position: absolute; left: 0; top: 0; bottom: 0; width: 86mm; background: var(--c);
            color: var(--ct); padding: 15mm 7mm 13mm 15mm; display: flex; flex-direction: column; }
.dv-num { font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 42px;
          line-height: 1; opacity: .65; }
.dv-panel h2 { color: var(--ct); font-size: 25px; margin-top: 3mm; }
.dv-meta { font-size: 8.5pt; margin-top: 2.5mm; }
.dv-toc { margin-top: 7mm; display: flex; flex-direction: column; gap: 1.1mm; flex: 1;
          overflow: hidden; }
.trow.light { color: var(--ct); font-size: 7.8pt; padding: .5mm 0; }
.trow.light .tn { max-width: 80%; }
.trow.light .ld { border-bottom-color: currentColor; opacity: .55; margin-bottom: 1.2mm; }
.trow.light .tp { color: var(--ct); }
.dv-brand { display: flex; align-items: center; gap: 3mm; margin-top: 4mm; }
.dv-brand .nm { color: var(--ct); font-size: 15px; }
.dv-mos { position: absolute; left: 94mm; right: 16mm; top: 15mm; bottom: 15mm;
          display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(4, 1fr);
          gap: 4mm; }
.dv-mos .tile { height: auto; border-color: rgba(0, 0, 0, .1); background: #fff; }

/* ---- grid pages ---- */
.spine { position: absolute; left: 0; top: 0; bottom: 0; width: 7mm; background: var(--c); }
.spine span { position: absolute; left: 50%; bottom: 14mm; transform: translateX(-50%) rotate(180deg);
              writing-mode: vertical-rl; font-family: "Space Grotesk", sans-serif; font-weight: 700;
              font-size: 7.5pt; letter-spacing: .16em; text-transform: uppercase; color: var(--ct);
              white-space: nowrap; }
.gp { position: absolute; left: 16mm; right: 16mm; top: 13mm; bottom: 15mm; }
.band { height: 12mm; background: var(--c); color: var(--ct); border-radius: 2mm;
        display: flex; align-items: center; justify-content: space-between;
        padding: 0 4mm; margin-bottom: 3mm; }
.band h3 { font-family: "Space Grotesk", sans-serif; font-size: 13px; letter-spacing: -.01em; }
.band.big { height: 22mm; align-items: center; }
.band.big .bi { display: grid; gap: 1.2mm; max-width: 150mm; }
.band.big p { font-size: 8.5pt; line-height: 1.45; }
.bn { font-size: 8pt; font-weight: 700; white-space: nowrap; }
.rows { display: flex; flex-direction: column; gap: 4mm; }
.sub { height: 7mm; margin-bottom: -1.5mm; background: var(--tint); color: var(--cd);
       border-left: 3px solid var(--c); border-radius: 0 1.5mm 1.5mm 0; display: flex;
       align-items: center; justify-content: space-between; padding: 0 3mm; font-size: 8.5pt; }
.sub span:first-child { font-weight: 700; }
.sn { font-weight: 700; }
.grow { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; }
.closer { position: absolute; left: 0; right: 0; background: #12141a; color: #f7f4ee;
          border-radius: 3mm; overflow: hidden; display: flex; align-items: center; }
.closer::after { content: ""; position: absolute; right: -16mm; top: -18mm;
                 width: 62mm; height: 62mm; border-radius: 50%;
                 background: #ff9f1c; opacity: .18; }
.cl-in { display: grid; gap: 2.6mm; padding: 0 10mm; max-width: 152mm; position: relative; }
.cl-k { font-size: 8pt; font-weight: 700; letter-spacing: .2em;
        text-transform: uppercase; color: #ff9f1c; }
.cl-t { font-size: 12.5px; line-height: 1.5; color: #efe9dd; }
.cl-btn { justify-self: start; background: #ff9f1c; color: #12141a; font-weight: 800;
          font-size: 11.5px; padding: 2.4mm 5.5mm; border-radius: 99mm; }
.cl-site { font-size: 8.5px; color: #9d978a; }
.pc { position: relative; height: 56mm; display: flex; flex-direction: column;
      background: #fff; border: .8pt solid #e6dfd3; border-radius: 2.5mm; overflow: hidden; }
/* the card holds two links: image+body → the product page on our site,
   badge → WhatsApp with the reference pre-filled (R4.6b) */
.pc-link { display: flex; flex-direction: column; flex: 1; min-height: 0;
           color: inherit; text-decoration: none; }
.pc-wa { position: absolute; top: 2mm; right: 2mm; z-index: 2;
         width: 7mm; height: 7mm; border-radius: 50%;
         display: grid; place-items: center;
         background: #ff9f1c; color: #12141a;
         border: .8pt solid rgba(18, 20, 26, .18); }
.pc-wa svg { width: 3.7mm; height: 3.7mm; display: block; }
.pc-img { height: 35mm; flex: none; background: #f7f4ee; position: relative; overflow: hidden; }
.pc-img img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; padding: 2.5mm; }
.ph { position: absolute; inset: 0; display: grid; place-items: center;
      font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 17px; color: #d8d0c2; }
.pc-b { flex: 1; display: flex; flex-direction: column; gap: .8mm; padding: 1.8mm 2.4mm;
        overflow: hidden; }
.pc-brand { font-family: "Space Grotesk", sans-serif; font-size: 6.5pt; font-weight: 700;
            letter-spacing: .1em; text-transform: uppercase; color: var(--cd); height: 3mm; }
.pc-brand.ghost { visibility: hidden; }
.pc-name { font-size: 8.5pt; font-weight: 600; line-height: 1.25; color: #12141a;
           display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
           overflow: hidden; }
.pc-sku { margin-top: auto; font-size: 6.8pt; color: #6b7280; white-space: nowrap;
          overflow: hidden; text-overflow: ellipsis; }
.pc-sw { display: flex; align-items: center; gap: .9mm; margin-top: .4mm; }
.pc-sw i { width: 2.6mm; height: 2.6mm; border-radius: 50%; display: block;
           border: .4pt solid rgba(18, 20, 26, .22); flex: none; }
.pc-sw em { font-style: normal; font-size: 5.9pt; font-weight: 700; color: #6b6659; margin-left: auto; }
.trow.nu .tn { font-weight: 700; color: #b45309; }
.trow.light.nu .tn { font-weight: 700; }

/* ---- nuancier sheets (original vector color charts) ---- */
.nu-page { display: flex; flex-direction: column; }
.nu-wa { display: inline-flex; align-items: center; gap: 1.8mm;
         background: #ff9f1c; color: #12141a; font-size: 7.5pt; font-weight: 800;
         padding: 1.8mm 3.6mm; border-radius: 99mm; white-space: nowrap; flex: none; }
.nu-wa svg { width: 3.4mm; height: 3.4mm; display: block; }
.nu-body { flex: 1; display: flex; flex-direction: column; gap: 3.5mm; overflow: hidden; }
.nu-block { display: flex; flex-direction: column; gap: 2mm; }
.nu-block .sub { margin-bottom: 0; }
.nu-grid { display: grid; gap: 2.6mm; align-content: start; }
.nu-grid.cols-3 { grid-template-columns: repeat(3, 1fr); }
.nu-grid.cols-4 { grid-template-columns: repeat(4, 1fr); gap: 2.2mm; }
.nu-tile { display: flex; flex-direction: column; background: #fff;
           border: .7pt solid #e6dfd3; border-radius: 2mm; overflow: hidden; }
.nu-chip { height: 13mm; position: relative; display: flex; align-items: flex-end;
           padding: 1mm 1.6mm; border-bottom: .6pt solid rgba(18, 20, 26, .08); }
.nu-grid.compact .nu-chip { height: 10.5mm; }
.nu-code { font-family: "Space Grotesk", sans-serif; font-size: 6.4pt; font-weight: 700;
           line-height: 1; padding: .5mm 1.2mm; border-radius: .8mm; }
.nu-code.dk { color: #12141a; background: rgba(255, 255, 255, .78); }
.nu-code.lt { color: #fff; background: rgba(18, 20, 26, .52); }
.nu-meta { padding: 1.1mm 1.8mm 1.3mm; display: flex; flex-direction: column; gap: .3mm; }
.nu-meta strong { font-size: 7.1pt; font-weight: 700; color: #12141a; line-height: 1.15;
                  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nu-meta span { font-size: 5.9pt; color: #6b6659; line-height: 1.1;
                white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nu-note { margin-top: 2mm; font-size: 6.8pt; color: #6b6659; font-style: italic;
           border-top: .7pt solid #e6dfd3; padding-top: 1.5mm; }

/* ---- back cover ---- */
.back { background: #12141a; color: #fff; display: grid; place-items: center; text-align: center; }
.bk-in { display: flex; flex-direction: column; align-items: center; gap: 5mm; max-width: 150mm; }
.nm.big { font-size: 25px; }
.back h2 { color: #fff; font-size: 31px; margin-top: 3mm; }
.back p { font-size: 11.5pt; line-height: 1.6; color: #aeb4c2; max-width: 132mm; }
.bigbtn { background: #ff9f1c; color: #12141a; font-family: "Space Grotesk", sans-serif;
          font-weight: 700; font-size: 14pt; padding: 11px 32px; border-radius: 99px;
          margin-top: 3mm; }
.bsite { color: #ff9f1c; font-size: 10.5pt; font-weight: 600; }
.bmeta { color: #cfd3dd; font-size: 9.5pt; font-weight: 500; }
`;

const buildHtml = () => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>${esc(BRAND)} — Catalogue produits</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
${coverSheet()}
${introSheet()}
${sommaireSheet()}
${sections.map((s) => dividerSheet(s) + s.rows.map((_, gi) => gridSheet(s, gi)).join("") + s.nuanciers.map((nu) => nuancierSheet(s, nu)).join("")).join("\n")}
${backSheet()}
</body></html>`;

/* ------------------------------------------------------------ serve + render */
fs.mkdirSync(BUILD, { recursive: true });
const pagePath = path.join(BUILD, "catalogue.html");

const MIME = { ".html": "text/html; charset=utf-8", ".json": "application/json",
  ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".pdf": "application/pdf" };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
  const file = path.join(ROOT, rel || "index.html");
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end("nope"); return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
});

async function genImages(quality, force) {
  fs.mkdirSync(PDF_IMG, { recursive: true });
  if (force) for (const f of fs.readdirSync(PDF_IMG)) {
    if (f.endsWith(".jpg")) fs.unlinkSync(path.join(PDF_IMG, f));
  }
  const sources = [...new Set(catalog.products
    .map((p) => (p.images || [])[0] || "")
    .filter((u) => u.startsWith("assets/"))
    .map((u) => u.replace("_original", "_md")))];
  const todo = sources.filter((u) => {
    const f = path.join(PDF_IMG, jpgName(u));
    return !(fs.existsSync(f) && fs.statSync(f).size > 0);
  });
  if (!todo.length) { console.log(`  ✓ print images cached (${sources.length})`); return; }
  const gen = await browser.newPage();
  await gen.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "domcontentloaded" });
  for (let i = 0; i < todo.length; i += 40) {
    const batch = todo.slice(i, i + 40);
    const out = await gen.evaluate(async (urls, q) => {
      const res = {};
      for (const u of urls) {
        try {
          const img = new Image();
          img.src = u;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext("2d").drawImage(img, 0, 0);
          res[u] = c.toDataURL("image/jpeg", q);
        } catch { res[u] = null; }
      }
      return res;
    }, batch, quality);
    for (const [u, d] of Object.entries(out)) {
      if (!d) continue;
      fs.writeFileSync(path.join(PDF_IMG, jpgName(u)),
        Buffer.from(d.slice(d.indexOf(",") + 1), "base64"));
    }
    process.stdout.write(`\r  ✓ print images ${Math.min(i + 40, todo.length)}/${todo.length}`);
  }
  console.log("");
  await gen.close();
}

async function renderPdf() {
  fs.writeFileSync(pagePath, buildHtml(), "utf8");
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${PORT}/tools/.build/catalogue.html`,
    { waitUntil: "networkidle2", timeout: 90000 }).catch(() => {});
  await page.evaluate(() => Promise.all([...document.images].map((i) =>
    i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); }))))
    .catch(() => {});
  await page.evaluate(() => document.fonts ? document.fonts.ready : null).catch(() => {});
  await page.pdf({ path: OUT_PDF, printBackground: true, preferCSSPageSize: true,
    margin: { top: "0", bottom: "0", left: "0", right: "0" } });
  await page.close();
}

/* ------------------------------------------------------------ pdftotext probe (audit) */
function probe() {
  const errors = [];
  let info = "", txt = "";
  try {
    info = execFileSync("pdfinfo", [OUT_PDF], { encoding: "utf8" });
    txt = execFileSync("pdftotext", [OUT_PDF, "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
  } catch (e) { return [`pdftotext/pdfinfo failed: ${e.message}`]; }

  const m = info.match(/Pages:\s+(\d+)/);
  const pages = m ? parseInt(m[1], 10) : -1;
  if (pages !== TOTAL) errors.push(`page count: pdfinfo says ${pages}, layout expects ${TOTAL}`);

  const parts = txt.split("\f");
  if (parts.length && !parts[parts.length - 1].trim()) parts.pop();
  if (parts.length !== TOTAL) {
    errors.push(`pdftotext split into ${parts.length} pages, expected ${TOTAL}`);
  } else {
    for (let n = 1; n <= TOTAL; n++) {
      if (!parts[n - 1].includes(`[[PG:${n}]]`)) errors.push(`marker [[PG:${n}]] missing on page ${n}`);
    }
    // every product name must appear on the page it was packed into (no clipping/drift)
    let miss = 0;
    for (const p of catalog.products) {
      const n = prodPage.get(p.slug);
      if (!n) { errors.push(`product never placed: ${p.slug}`); continue; }
      const hay = norm(parts[n - 1]);
      if (!hay.includes(norm(p.name).slice(0, 24))) {
        if (miss++ < 8) errors.push(`p.${n} missing name: ${p.name.slice(0, 50)}`);
      }
    }
    if (miss > 8) errors.push(`… and ${miss - 8} more missing product names`);
    // sommaire / divider integrity
    const all = norm(txt);
    for (const s of sections) {
      if (!all.includes(norm(s.name))) errors.push(`section name absent from text: ${s.name}`);
    }
    // every section bar must be ON the sommaire page (a clipped column
    // would otherwise hide a whole section from the TOC)
    if (parts.length >= 3) {
      const toc = norm(parts[2]);
      for (const s of sections) {
        if (!toc.includes(norm(s.name))) errors.push(`sommaire missing section bar: ${s.name}`);
      }
    }
  }

  // broker leaks (own WhatsApp number removed first — it is the point of the site)
  const scan = stripOwn(txt);
  for (const [label, rx] of LEAKS) {
    const hit = scan.match(rx);
    if (hit) errors.push(`supplier leak (${label}): ${JSON.stringify(hit[0].slice(0, 60))}`);
  }
  // pictographic emoji ban (typographic glyphs → ← ✕ ✓ ● are allowed)
  for (const ch of txt) {
    if (/\p{Extended_Pictographic}/u.test(ch) && !EMOJI_OK.has(ch)) {
      errors.push(`emoji in PDF text: ${JSON.stringify(ch)} (U+${ch.codePointAt(0).toString(16).toUpperCase()})`);
      break;
    }
  }
  return errors;
}

/* ------------------------------------------------------------ build */
try {
  await genImages(0.82, false);
  await renderPdf();
  let size = fs.statSync(OUT_PDF).size;
  if (size > 12.5 * 1024 * 1024) {
    console.log(`  … ${(size / 1024 / 1024).toFixed(1)} MB > 12 MB — re-converting images at 0.72`);
    await genImages(0.72, true);
    await renderPdf();
    size = fs.statSync(OUT_PDF).size;
  }
  console.log(`  ✓ catalogue.pdf — ${(size / 1024 / 1024).toFixed(1)} Mo, ${TOTAL} pages`);

  const errors = probe();
  if (errors.length) {
    console.error(`PROBE FAILED (${errors.length}):`);
    for (const e of errors) console.error("  ✗", e);
    process.exitCode = 1;
  } else {
    console.log(`  ✓ probe: ${TOTAL} pages, markers OK, ${REF} product names OK, leak scan clean`);
  }

  /* ---- OG cover 1200×630 ---- */
  const og = await browser.newPage();
  await og.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  const ogHtml = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
  <style>
    *{box-sizing:border-box;margin:0}
    body{width:1200px;height:630px;font-family:Inter,sans-serif;background:#12141a;color:#e8eaf0;
         position:relative;overflow:hidden;-webkit-print-color-adjust:exact}
    body::after{content:"";position:absolute;inset:0;
      background:radial-gradient(620px 380px at 88% -12%,rgba(255,159,28,.26),transparent 60%),
                 radial-gradient(520px 340px at -8% 112%,rgba(255,159,28,.14),transparent 60%),
                 radial-gradient(rgba(255,255,255,.05) 1px,transparent 1.4px) 0 0/26px 26px}
    .in{position:relative;z-index:1;padding:64px 72px;height:100%;display:flex;flex-direction:column;justify-content:space-between}
    .top{display:flex;align-items:center;gap:16px}
    .top svg{width:72px;height:72px}
    .nm{font-family:"Space Grotesk",sans-serif;font-weight:700;font-size:34px;color:#fff;letter-spacing:-.02em}
    .nm i{font-style:normal;color:#ff9f1c}
    h1{font-family:"Space Grotesk",sans-serif;font-size:58px;line-height:1.05;letter-spacing:-.03em;color:#fff;max-width:900px}
    h1 em{font-style:normal;color:#ff9f1c}
    .sub{font-size:23px;color:#aeb4c2;margin-top:22px;max-width:860px;line-height:1.5}
    .row{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
    .pill{font-size:19px;font-weight:600;color:#cfd3dd;background:rgba(255,255,255,.08);
          border:1.5px solid rgba(255,255,255,.16);padding:11px 26px;border-radius:99px}
    .pill.amb{background:#ff9f1c;border-color:#ff9f1c;color:#12141a;font-weight:700}
  </style></head><body><div class="in">
    <div class="top">
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="15" fill="#12141a" stroke="#ff9f1c" stroke-width="2"/><path d="M16 49V15h9.5v34z" fill="#f7f4ee"/><path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/><path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/><path d="M37.8 49 48 49v-9.6z" fill="#ef8c00"/><path d="M16 15h10.2L29 20.5 25.5 29z" fill="#ffb84d"/><rect x="49" y="8" width="7" height="2" rx="1" fill="#ff9f1c"/><rect x="54" y="8" width="2" height="7" rx="1" fill="#ff9f1c"/></svg>
      <span class="nm">${BRAND_N}</span>
    </div>
    <div>
      <h1>Matériaux publicitaires<br><em>& fournitures d'impression</em></h1>
      <p class="sub">${REF} références · ${NB_CAT} catégories · devis sur WhatsApp sous 48 h</p>
    </div>
    <div class="row">
      <span class="pill amb">WhatsApp ${esc(WA)}</span>
      <span class="pill">Livraison partout au Maroc</span>
    </div>
  </div></body></html>`;
  fs.writeFileSync(path.join(BUILD, "og.html"), ogHtml, "utf8");
  await og.goto(`http://127.0.0.1:${PORT}/tools/.build/og.html`, { waitUntil: "networkidle2", timeout: 30000 }).catch(() => {});
  await og.evaluate(() => document.fonts ? document.fonts.ready : null).catch(() => {});
  await og.screenshot({ path: OUT_OG });
  console.log(`  ✓ og-cover.png — ${(fs.statSync(OUT_OG).size / 1024).toFixed(0)} Ko`);
} finally {
  await browser.close();
  server.close();
}
console.log("brand assets done");

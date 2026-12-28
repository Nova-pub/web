/* ============================================================
   make_catalogue.mjs — brand assets built from the synced catalog:
     1. catalogue.pdf  — the downloadable product catalogue
        · cover with brand, WhatsApp and website
        · "essentiels des enseignes" spread (curated top sellers)
        · one section per category, products ordered by importance
        · EVERY image and EVERY product name links to the site page
     2. og-cover.png   — 1200×630 Open Graph / Twitter card
   Run:  node tools/make_catalogue.mjs
   Needs: node + Chrome/Chromium + tools/e2e/node_modules (puppeteer-core)
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(new URL("./e2e/package.json", import.meta.url));
const puppeteer = require("puppeteer-core");

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const OUT_PDF = path.join(ROOT, "catalogue.pdf");
const OUT_OG = path.join(ROOT, "og-cover.png");
const BUILD = path.join(ROOT, "tools", ".build");

const CHROME = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium-browser",
  "/snap/bin/chromium", "/usr/bin/chromium"].find((p) => p && fs.existsSync(p));
if (!CHROME) { console.error("no Chrome/Chromium found"); process.exit(1); }

/* ------------------------------------------------------------ inputs */
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/catalog.json"), "utf8"));
const cfgSrc = fs.readFileSync(path.join(ROOT, "assets/js/config.js"), "utf8");
const grab = (re, d) => (cfgSrc.match(re) || [])[1] || d;
const SITE = grab(/SITE_URL:\s*"([^"]+)"/, "https://YOUR-USERNAME.github.io/YOUR-REPO").replace(/\/$/, "");
const BRAND = grab(/BRAND:[\s\S]*?name:\s*"([^"]+)"/, "NOVAPUB");
const WA = grab(/WHATSAPP_DISPLAY:\s*"([^"]+)"/, "");
const TAGLINE = grab(/tagline:\s*\{\s*fr:\s*"([^"]+)"/, "Matériaux publicitaires au Maroc");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const children = new Map();
for (const c of catalog.categories) children.set(c.parent || "", [...(children.get(c.parent || "") || []), c]);
const roots = catalog.categories.filter((c) => c.level === 0);
const treeSlugs = (slug) => {
  const out = [slug];
  for (const k of children.get(slug) || []) out.push(...treeSlugs(k.slug));
  return out;
};
const byCat = new Map();
for (const p of catalog.products) {
  if (!byCat.has(p.categorySlug)) byCat.set(p.categorySlug, []);
  byCat.get(p.categorySlug).push(p);
}
const rank = (p) => p.rank ?? 3;
const sortImp = (list) => [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "fr"));

const essentials = sortImp(catalog.products.filter((p) => p.important)).slice(0, 24);
const dateStr = new Date().toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric" });

/* ------------------------------------------------------------ markup */
const productUrl = (p) => `${SITE}/product.html?slug=${encodeURIComponent(p.slug)}`;

/* Chrome embeds PNG/Flate images losslessly in PDFs (55 MB for a full
   catalogue) but passes JPEG through as DCT — so every card points at a
   pre-generated JPEG in tools/.build/pdfimg/ when one exists. */
const PDF_IMG = path.join(BUILD, "pdfimg");
const jpgName = (localPath) => `${path.basename(localPath, path.extname(localPath))}.jpg`;
const cardSrc = (raw) => {
  if (!raw) return "";
  if (!raw.startsWith("assets/")) return raw;              // rare remote fallback
  const md = raw.replace("_original", "_md");
  const jpg = path.join(PDF_IMG, jpgName(md));
  return fs.existsSync(jpg) ? `/tools/.build/pdfimg/${jpgName(md)}` : `/${md}`;
};

const card = (p) => {
  const img = cardSrc((p.images || [])[0] || "");
  return `
  <a class="pc" href="${esc(productUrl(p))}" target="_blank" rel="noopener">
    <div class="pc-img">${img ? `<img src="${esc(img)}" alt="${esc(p.name)}" loading="eager">` : `<span class="ph">${esc((p.name || "?").slice(0, 2))}</span>`}</div>
    <div class="pc-b">
      ${p.brand ? `<span class="pc-brand">${esc(p.brand)}</span>` : ""}
      <span class="pc-name">${esc(p.name)}</span>
      <span class="pc-meta">${esc([p.sku, p.category].filter(Boolean).join(" · "))}</span>
    </div>
  </a>`;
};

const section = (title, sub, list, first = false) => `
  <section class="sheet${first ? " first" : ""}">
    <header class="sh">
      <span class="sh-k">${BRAND}</span>
      <h2>${esc(title)}</h2>
      ${sub ? `<p>${esc(sub)}</p>` : ""}
      <span class="sh-n">${list.length} références</span>
    </header>
    <div class="grid">${list.map(card).join("")}</div>
  </section>`;

const catSections = () => roots.map((r) => {
  const slugs = new Set(treeSlugs(r.slug));
  const list = sortImp(catalog.products.filter((p) => slugs.has(p.categorySlug)));
  if (!list.length) return "";
  const kids = (children.get(r.slug) || []).length;
  return section(r.name, kids ? `${kids} sous-catégories · ${list.length} produits` : "", list);
}).join("");

const buildHtml = () => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>${esc(BRAND)} — Catalogue produits</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, system-ui, sans-serif; color: #3c4250;
         -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  a { color: inherit; text-decoration: none; }
  img { display: block; max-width: 100%; }

  /* running footer on every printed page */
  .runfoot { position: fixed; left: 0; right: 0; bottom: 0; height: 9mm;
             display: flex; align-items: center; justify-content: space-between;
             font-size: 7.5pt; color: #7a8090; border-top: .6pt solid #e6dfd3;
             padding: 0 10mm; background: #fff; }
  .runfoot b { color: #12141a; font-family: "Space Grotesk", sans-serif; }

  /* cover */
  .cover { page-break-after: always; height: 268mm; margin: -14mm -10mm 0; padding: 26mm 20mm 20mm;
           background: #12141a; color: #e8eaf0; position: relative; overflow: hidden; }
  .cover::after { content: ""; position: absolute; inset: 0;
    background: radial-gradient(700px 420px at 88% -10%, rgba(255,159,28,.22), transparent 60%),
                radial-gradient(600px 400px at -10% 110%, rgba(255,159,28,.12), transparent 60%); }
  .cover > * { position: relative; z-index: 1; }
  .mark { display: flex; align-items: center; gap: 12px; }
  .mark svg { width: 54px; height: 54px; }
  .mark .nm { font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 26px;
              color: #fff; letter-spacing: -.02em; }
  .mark .nm i { font-style: normal; color: #ff9f1c; }
  .cover h1 { font-family: "Space Grotesk", sans-serif; font-size: 46px; line-height: 1.06;
              color: #fff; letter-spacing: -.03em; margin: 34mm 0 0; max-width: 150mm; }
  .cover h1 em { font-style: normal; color: #ff9f1c; }
  .cover .lead { font-size: 13.5pt; color: #aeb4c2; max-width: 140mm; margin-top: 8mm; line-height: 1.55; }
  .pillrow { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 12mm; }
  .pill { font-size: 9pt; font-weight: 600; color: #cfd3dd; background: rgba(255,255,255,.07);
          border: .8pt solid rgba(255,255,255,.16); padding: 5px 12px; border-radius: 99px; }
  .pill.amb { background: #ff9f1c; border-color: #ff9f1c; color: #12141a; font-weight: 700; }
  .cover .meta { position: absolute; left: 20mm; right: 20mm; bottom: 18mm; display: flex;
                 justify-content: space-between; font-size: 9pt; color: #767d8d; z-index: 1; }
  .cover .meta b { color: #ff9f1c; }

  /* section sheets */
  .sheet { page-break-before: always; padding-top: 2mm; }
  .sheet.first { page-break-before: auto; }
  .sh { border-bottom: 1.6pt solid #12141a; padding-bottom: 5mm; margin-bottom: 6mm;
        display: grid; grid-template-columns: 1fr auto; align-items: end; gap: 2mm; }
  .sh-k { grid-column: 1 / -1; font-family: "Space Grotesk", sans-serif; font-size: 8pt;
          font-weight: 700; letter-spacing: .18em; text-transform: uppercase; color: #ef8c00; }
  .sh h2 { font-family: "Space Grotesk", sans-serif; font-size: 24px; margin: 0; color: #12141a;
           letter-spacing: -.02em; }
  .sh p { margin: 2mm 0 0; font-size: 9.5pt; color: #7a8090; }
  .sh-n { font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 10pt;
          background: #fff2dd; color: #7a4a00; padding: 4px 12px; border-radius: 99px; }

  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6mm 5mm; }
  .pc { display: block; break-inside: avoid; }
  .pc-img { aspect-ratio: 4/3; background: #f7f4ee; border: .8pt solid #e6dfd3;
            border-radius: 8px; overflow: hidden; display: grid; place-items: center; }
  .pc-img img { width: 100%; height: 100%; object-fit: contain; padding: 5px; }
  .ph { font-family: "Space Grotesk", sans-serif; font-weight: 700; font-size: 18pt; color: #d8d0c2; }
  .pc-b { display: grid; gap: 1.5mm; padding-top: 2.5mm; }
  .pc-brand { font-family: "Space Grotesk", sans-serif; font-size: 7pt; font-weight: 700;
              letter-spacing: .12em; text-transform: uppercase; color: #ef8c00; }
  .pc-name { font-size: 9pt; font-weight: 600; color: #12141a; line-height: 1.35; }
  .pc-meta { font-size: 7.5pt; color: #9aa0ad; }

  .back { page-break-before: always; margin: 0 -10mm; background: #12141a; color: #fff;
          padding: 30mm 20mm; text-align: center; }
  .back h2 { font-family: "Space Grotesk", sans-serif; font-size: 30px; color: #fff; margin: 0 0 6mm; }
  .back p { color: #aeb4c2; font-size: 12pt; max-width: 130mm; margin: 0 auto 10mm; line-height: 1.6; }
  .back .big { display: inline-block; background: #ff9f1c; color: #12141a; font-weight: 700;
               font-family: "Space Grotesk", sans-serif; font-size: 15pt; padding: 12px 34px;
               border-radius: 99px; }
  .back .site { display: block; margin-top: 8mm; color: #ff9f1c; font-size: 11pt; font-weight: 600; }
</style></head><body>

<div class="runfoot"><b>${esc(BRAND)}</b><span>Catalogue produits · ${esc(SITE)}</span><span>Devis · WhatsApp ${esc(WA)}</span></div>

<section class="cover">
  <div class="mark">
    <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="18" fill="#12141a" stroke="#ff9f1c" stroke-width="2"/><path d="M16 47V17h7l15.4 18V17h7.2v30h-7L23.2 29.2V47z" fill="#ff9f1c"/><circle cx="48" cy="18" r="4.4" fill="#f7f4ee"/></svg>
    <span class="nm">${esc(BRAND).slice(0, -1)}<i>${esc(BRAND).slice(-1)}</i></span>
  </div>
  <h1>Catalogue produits<br><em>${esc(TAGLINE)}</em></h1>
  <p class="lead">Toute la gamme professionnelle — supports, encres, éclairage, colles et outillage —
     classée par catégorie et par usage. Chaque image et chaque nom de produit renvoie directement
     à sa fiche sur notre site.</p>
  <div class="pillrow">
    <span class="pill amb">${catalog.products.length} références</span>
    <span class="pill">${catalog.categories.length} catégories</span>
    <span class="pill">${catalog.brands.length} marques</span>
    <span class="pill">${esc(dateStr)}</span>
  </div>
  <div class="meta">
    <span>WhatsApp <b>${esc(WA)}</b></span>
    <span>Devis sous 48 h · Livraison partout au Maroc</span>
  </div>
</section>

${section("Les essentiels des enseignes",
  "Les références les plus achetées par les ateliers de signalétique et d'impression.",
  essentials, true)}

${catSections()}

<section class="back">
  <h2>Un prix, une disponibilité, tout de suite</h2>
  <p>Envoyez la référence et la quantité : nous confirmons le stock, le délai et le tarif
     sous 48 heures. Livraison partout au Maroc.</p>
  <span class="big">💬 WhatsApp ${esc(WA)}</span>
  <span class="site">${esc(SITE)}</span>
</section>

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

try {
  /* ---- print-ready JPEGs (DCT passthrough keeps the PDF small) ---- */
  fs.mkdirSync(PDF_IMG, { recursive: true });
  const sources = [...new Set(catalog.products
    .map((p) => (p.images || [])[0] || "")
    .filter((u) => u.startsWith("assets/"))
    .map((u) => u.replace("_original", "_md")))];
  const todo = sources.filter((u) => {
    const f = path.join(PDF_IMG, jpgName(u));
    return !(fs.existsSync(f) && fs.statSync(f).size > 0);
  });
  if (todo.length) {
    const gen = await browser.newPage();
    await gen.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "domcontentloaded" });
    for (let i = 0; i < todo.length; i += 40) {
      const batch = todo.slice(i, i + 40);
      const out = await gen.evaluate(async (urls) => {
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
            res[u] = c.toDataURL("image/jpeg", 0.82);
          } catch { res[u] = null; }
        }
        return res;
      }, batch);
      for (const [u, d] of Object.entries(out)) {
        if (!d) continue;
        fs.writeFileSync(path.join(PDF_IMG, jpgName(u)),
          Buffer.from(d.slice(d.indexOf(",") + 1), "base64"));
      }
      process.stdout.write(`\r  ✓ print images ${Math.min(i + 40, todo.length)}/${todo.length}`);
    }
    console.log("");
    await gen.close();
  } else {
    console.log(`  ✓ print images cached (${sources.length})`);
  }

  /* ---- catalogue PDF ---- */
  fs.writeFileSync(pagePath, buildHtml(), "utf8");
  const page = await browser.newPage();
  await page.setViewport({ width: 1240, height: 1754, deviceScaleFactor: 1.5 });
  await page.goto(`http://127.0.0.1:${PORT}/tools/.build/catalogue.html`,
    { waitUntil: "networkidle2", timeout: 60000 }).catch(() => {});
  // give the product images a chance to decode, then continue regardless
  await page.evaluate(() => Promise.all([...document.images].map((i) =>
    i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 6000); }))))
    .catch(() => {});
  await page.evaluate(() => document.fonts ? document.fonts.ready : null).catch(() => {});
  await page.pdf({
    path: OUT_PDF, format: "A4", printBackground: true,
    margin: { top: "15mm", bottom: "14mm", left: "10mm", right: "10mm" },
    displayHeaderFooter: false,
  });
  const size = fs.statSync(OUT_PDF).size;
  console.log(`  ✓ catalogue.pdf — ${(size / 1024 / 1024).toFixed(1)} Mo`);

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
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="18" fill="#12141a" stroke="#ff9f1c" stroke-width="2.5"/><path d="M16 47V17h7l15.4 18V17h7.2v30h-7L23.2 29.2V47z" fill="#ff9f1c"/><circle cx="48" cy="18" r="4.4" fill="#f7f4ee"/></svg>
      <span class="nm">${esc(BRAND).slice(0, -1)}<i>${esc(BRAND).slice(-1)}</i></span>
    </div>
    <div>
      <h1>Matériaux publicitaires<br><em>& fournitures d'impression</em></h1>
      <p class="sub">${catalog.products.length} références · ${catalog.categories.length} catégories · devis sur WhatsApp sous 48 h</p>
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

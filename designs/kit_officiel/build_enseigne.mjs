/* ============================================================================
   build_enseigne.mjs — Enseigne de façade NOVAPUB (2000 × 600 mm, fond perdu 10 mm)

   Génére :
     designs/kit_officiel/enseigne/enseigne_novapub_2000x600.html   (source éditable)
     designs/.build/kit_officiel/enseigne_raw.pdf                     (PDF brut avec fond perdu)

   Étape suivante : python3 designs/kit_officiel/finalize_enseigne.py
   (TrimBox/BleedBox, traits de coupe, aperçus PNG, SVG vectoriel, métadonnées).

   Usage (depuis la racine du dépôt) :
     node designs/kit_officiel/build_enseigne.mjs
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const KIT = __dirname;
const BUILD = path.join(ROOT, "designs/.build/kit_officiel");
const require = createRequire(path.join(ROOT, "tools/e2e/package.json"));
const puppeteer = require("puppeteer-core");

const company = JSON.parse(fs.readFileSync(path.join(KIT, "company.json"), "utf8"));
const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/snap/bin/chromium"]
  .find((p) => fs.existsSync(p));
if (!CHROME) throw new Error("Chrome executable not found");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SITE_LABEL = company.website.replace(/^https?:\/\//, "").replace(/\/$/, "");

/* Logo ruban N + repère de coupe — sans le carré encre (fond encre déjà présent). */
const LOGO_PATHS = `
  <path d="M16 49V15h9.5v34z" fill="#f7f4ee"/>
  <path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/>
  <path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/>
  <path d="M37.8 49 48 49v-9.6z" fill="#ef8c00"/>
  <path d="M16 15h10.2L29 20.5 25.5 29z" fill="#ffb84d"/>
  <rect x="49" y="8" width="7" height="2" rx="1" fill="#ff9f1c"/>
  <rect x="54" y="8" width="2" height="7" rx="1" fill="#ff9f1c"/>`;

const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>NOVAPUB — Enseigne 2000 × 600 mm</title>
<style>
@font-face { font-family:"Space Grotesk"; font-weight:400; src:url("../../fonts/SpaceGrotesk-400.ttf") format("truetype"); }
@font-face { font-family:"Space Grotesk"; font-weight:500; src:url("../../fonts/SpaceGrotesk-500.ttf") format("truetype"); }
@font-face { font-family:"Space Grotesk"; font-weight:600; src:url("../../fonts/SpaceGrotesk-600.ttf") format("truetype"); }
@font-face { font-family:"Space Grotesk"; font-weight:700; src:url("../../fonts/SpaceGrotesk-700.ttf") format("truetype"); }
@font-face { font-family:"Inter"; font-weight:400; src:url("../../fonts/Inter-400.ttf") format("truetype"); }
@font-face { font-family:"Inter"; font-weight:500; src:url("../../fonts/Inter-500.ttf") format("truetype"); }
@font-face { font-family:"Inter"; font-weight:600; src:url("../../fonts/Inter-600.ttf") format("truetype"); }
@font-face { font-family:"Inter"; font-weight:700; src:url("../../fonts/Inter-700.ttf") format("truetype"); }
@font-face { font-family:"Tajawal"; font-weight:400; src:url("../../fonts/Tajawal-Regular.ttf") format("truetype"); }
@font-face { font-family:"Tajawal"; font-weight:500; src:url("../../fonts/Tajawal-Medium.ttf") format("truetype"); }
@font-face { font-family:"Tajawal"; font-weight:700; src:url("../../fonts/Tajawal-Bold.ttf") format("truetype"); }

@page { size: 2020mm 620mm; margin: 0; }
* { box-sizing: border-box; }
html, body { margin:0; padding:0; background:#12141a; -webkit-print-color-adjust:exact; print-color-adjust:exact; }

.bleed { position:relative; width:2020mm; height:620mm; overflow:hidden; background:#12141a; }
.sign {
  position:absolute; left:10mm; top:10mm; width:2000mm; height:600mm; overflow:hidden;
  background:#12141a; color:#f7f4ee;
  font-family:"Inter", sans-serif;
}
.sign::before {
  content:""; position:absolute; inset:0;
  background-image: radial-gradient(circle, rgba(247,244,238,.13) 1.05mm, rgba(247,244,238,0) 1.5mm);
  background-size: 34mm 34mm; background-position: 13mm 13mm;
}
.glow {
  position:absolute; right:-220mm; top:-330mm; width:980mm; height:980mm; border-radius:50%;
  background: radial-gradient(circle, rgba(255,159,28,.16) 0%, rgba(255,159,28,.05) 42%, rgba(255,159,28,0) 68%);
}
.crop { position:absolute; width:44mm; height:44mm; opacity:.8; }
.crop.tl { left:44mm; top:42mm; border-left:2.2mm solid #ff9f1c; border-top:2.2mm solid #ff9f1c; }
.crop.br { right:44mm; bottom:46mm; border-right:2.2mm solid #ff9f1c; border-bottom:2.2mm solid #ff9f1c; }

.brand {
  position:absolute; left:104mm; right:104mm; top:0; bottom:20mm;
  display:flex; align-items:center; gap:52mm;
}
.mark { flex:0 0 250mm; width:250mm; height:250mm; display:block; }

.mid { flex:1 1 auto; min-width:0; }
.kicker {
  display:flex; align-items:center; gap:16mm;
  font-family:"Space Grotesk"; font-weight:600; font-size:21.5mm; letter-spacing:.135em;
  color:#ff9f1c; text-transform:uppercase; margin-bottom:11mm; white-space:nowrap;
}
.kicker::before { content:""; width:30mm; height:3mm; background:#ff9f1c; display:block; flex:0 0 30mm; }
.wordmark {
  font-family:"Space Grotesk"; font-weight:700; font-size:198mm; line-height:.82;
  letter-spacing:-.034em; color:#f7f4ee; white-space:nowrap;
}
.wordmark em { font-style:normal; color:#ff9f1c; }
.tagline { margin-top:15mm; }
.tagline .fr {
  font-family:"Inter"; font-weight:600; font-size:31.5mm; letter-spacing:-.01em;
  color:#f7f4ee; white-space:nowrap;
}
.tagline .ar {
  font-family:"Tajawal"; font-weight:500; font-size:35mm; line-height:1.25;
  color:#ffcf85; margin-top:4mm; direction:rtl; text-align:left; white-space:nowrap;
}

.card {
  flex:0 0 386mm; width:386mm; height:392mm; background:#f7f4ee; color:#12141a;
  border-radius:24mm; padding:32mm 30mm 28mm; display:flex; flex-direction:column;
  box-shadow: inset 0 0 0 1.5mm rgba(18,20,26,.07);
}
.pill {
  align-self:flex-start; background:#ff9f1c; color:#12141a; border-radius:999mm;
  font-family:"Space Grotesk"; font-weight:700; font-size:20mm; letter-spacing:.055em;
  padding:8mm 16mm; line-height:1; white-space:nowrap;
}
.wa-label {
  font-family:"Inter"; font-weight:700; font-size:14.5mm; letter-spacing:.16em;
  color:#6b7280; text-transform:uppercase; margin-top:21mm;
}
.num {
  font-family:"Space Grotesk"; font-weight:700; font-size:58mm; line-height:.95;
  letter-spacing:-.022em; margin-top:5mm; color:#12141a;
}
.site {
  font-family:"Space Grotesk"; font-weight:600; font-size:22mm; letter-spacing:-.01em;
  margin-top:14mm; white-space:nowrap;
}
.mail { font-family:"Inter"; font-weight:500; font-size:20mm; color:#3c4250; margin-top:3.5mm; white-space:nowrap; }
.card .rule { width:58mm; height:3mm; background:#ff9f1c; margin:15mm 0 10mm; }
.ship {
  font-family:"Space Grotesk"; font-weight:700; font-size:18.5mm; letter-spacing:.045em;
  color:#12141a; white-space:nowrap;
}
.base { position:absolute; left:0; right:0; bottom:0; height:20mm; background:#ff9f1c; }
</style>
</head>
<body>
<div class="bleed">
  <div class="sign">
    <div class="glow"></div>
    <div class="crop tl"></div>
    <div class="crop br"></div>

    <div class="brand">
      <svg class="mark" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${LOGO_PATHS}</svg>
      <div class="mid">
        <div class="kicker">Pour les pros de la communication visuelle</div>
        <div class="wordmark">NOVA<em>PUB</em></div>
        <div class="tagline">
          <div class="fr">${esc(company.tagline_fr)}</div>
          <div class="ar" dir="rtl" lang="ar">${esc(company.tagline_ar)}</div>
        </div>
      </div>

      <div class="card">
        <div class="pill">DEVIS SOUS 48 H</div>
        <div class="wa-label">WhatsApp</div>
        <div class="num">+212 768<br>533 129</div>
        <div class="site">${esc(SITE_LABEL)}</div>
        <div class="mail">${esc(company.email)}</div>
        <div class="rule"></div>
        <div class="ship">LIVRAISON PARTOUT AU MAROC</div>
      </div>
    </div>

    <div class="base"></div>
  </div>
</div>
</body>
</html>`;

const outHtmlDir = path.join(KIT, "enseigne");
const outHtml = path.join(outHtmlDir, "enseigne_novapub_2000x600.html");
fs.mkdirSync(outHtmlDir, { recursive: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.writeFileSync(outHtml, html, "utf8");

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".ttf": "font/ttf",
  ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json",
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

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 520, deviceScaleFactor: 1 });
  const rel = path.relative(ROOT, outHtml).split(path.sep).join("/");
  await page.goto(`http://127.0.0.1:${PORT}/${rel}`, { waitUntil: "networkidle0", timeout: 90000 });
  await page.evaluate(() => document.fonts ? document.fonts.ready : null);
  const rawPdf = path.join(BUILD, "enseigne_raw.pdf");
  await page.pdf({
    path: rawPdf,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: "0", bottom: "0", left: "0", right: "0" },
  });
  await page.close();
  console.log(`  ✓ HTML -> ${path.relative(ROOT, outHtml)}`);
  console.log(`  ✓ raw PDF -> ${path.relative(ROOT, rawPdf)} (${(fs.statSync(rawPdf).size / 1024).toFixed(0)} Ko)`);
} finally {
  await browser.close();
  server.close();
}

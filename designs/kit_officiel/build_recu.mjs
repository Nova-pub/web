/* ============================================================================
   build_recu.mjs — Reçu de caisse NOVAPUB (A4 double + A5) et journal de caisse.

   Génére :
     designs/kit_officiel/recu/recu_de_caisse_a4_double.html
     designs/kit_officiel/recu/recu_de_caisse_a5.html
     designs/kit_officiel/recu/journal_de_caisse_a4.html
     designs/.build/kit_officiel/recu_a4_double_raw.pdf
     designs/.build/kit_officiel/recu_a5_raw.pdf
     designs/.build/kit_officiel/journal_caisse_raw.pdf

   Étape suivante : python3 designs/kit_officiel/finalize_recu.py
   (métadonnées propres, aperçus PNG).
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const KIT = __dirname;
const OUT = path.join(KIT, "recu");
const BUILD = path.join(ROOT, "designs/.build/kit_officiel");
const require = createRequire(path.join(ROOT, "tools/e2e/package.json"));
const puppeteer = require("puppeteer-core");

const company = JSON.parse(fs.readFileSync(path.join(KIT, "company.json"), "utf8"));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SITE_LABEL = company.website.replace(/^https?:\/\//, "").replace(/\/$/, "");
const LEGAL_TEXT = [["ICE", "ice"], ["RC", "rc"], ["IF", "if"], ["Patente", "patente"]]
  .map(([label, key]) => `${label} : ${String(company[key] || "").trim() || "............"}`)
  .join("  ·  ");

const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/snap/bin/chromium"]
  .find((p) => fs.existsSync(p));
if (!CHROME) throw new Error("Chrome executable not found");

/* --- Fontes (chemins depuis recu/ -> ../../fonts/) ------------------------ */
const FONTS = `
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
`;

const LOGO = `../assets/logo_mark_cream.png`;

/* --- Un reçu (A5 paysage) ------------------------------------------------- */
function receiptHtml(copy) {
  const isSouche = copy === "souche";
  const label = isSouche ? "Souche" : "Exemplaire client";
  return `
<section class="receipt ${isSouche ? "souche" : "client"}">
  <header class="band">
    <div class="brand">
      <img src="${LOGO}" alt="">
      <div>
        <div class="wordmark">NOVA<em>PUB</em></div>
        <div class="tag">Matériaux publicitaires &amp; fournitures d'impression</div>
        <div class="ar" dir="rtl" lang="ar">${esc(company.tagline_ar)}</div>
      </div>
    </div>
    <div class="doc-type">
      <h1>REÇU DE CAISSE</h1>
      <span class="copy">${label}</span>
    </div>
  </header>

  <div class="body">
    <div class="meta-row">
      <div class="meta-field"><span class="lab">N° de reçu</span><span class="blank w38"></span></div>
      <div class="meta-field"><span class="lab">Date</span><span class="blank w34"></span></div>
      <div class="meta-field"><span class="lab">Lieu</span><span class="val">Fès</span></div>
    </div>

    <div class="field big">
      <span class="lab">Reçu de M. / Mme / Société</span>
      <span class="blank fill"></span>
    </div>

    <div class="main">
      <div class="amount-panel">
        <div class="lab dark">Montant reçu (en chiffres)</div>
        <div class="amount-row">
          <span class="amount-line"></span>
          <span class="cur">MAD</span>
        </div>
        <div class="lab dark" style="margin-top:3.2mm">Arrêté à la somme de (en lettres)</div>
        <div class="letter-line"></div>
        <div class="letter-line"></div>
      </div>

      <div class="pay-panel">
        <div class="lab dark">Mode de paiement</div>
        <div class="pay"><span class="box"></span><span>Espèces</span></div>
        <div class="pay"><span class="box"></span><span>Chèque n°&nbsp;<span class="blank w22"></span></span></div>
        <div class="pay"><span class="box"></span><span>Virement / transfert</span></div>
        <div class="pay"><span class="box"></span><span>Carte bancaire</span></div>
      </div>
    </div>

    <div class="field big">
      <span class="lab">Objet / Référence <span class="lab-soft">(devis, facture, bon de commande…)</span></span>
      <span class="blank fill"></span>
    </div>

    <div class="bottom">
      <div class="fait">
        <span class="lab">Fait à Fès, le</span>
        <span class="blank w40"></span>
      </div>
      <div class="signs">
        <div class="sign">
          <div class="sigline"></div>
          <div class="sigcap">Le client</div>
        </div>
        <div class="sign">
          <div class="sigline"></div>
          <div class="sigcap">Pour NOVAPUB — cachet et signature</div>
        </div>
      </div>
    </div>
  </div>

  <footer class="recipt-foot">
    <span><b>NOVAPUB</b>&nbsp;&nbsp;·&nbsp;&nbsp;WhatsApp ${esc(company.phone)}&nbsp;&nbsp;·&nbsp;&nbsp;${esc(company.email)}&nbsp;&nbsp;·&nbsp;&nbsp;${esc(SITE_LABEL)}</span>
    <span>${esc(LEGAL_TEXT)}</span>
  </footer>
</section>`;
}

const RECEIPT_CSS = `
${FONTS}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background:#fff; color:#12141a; font-family:"Inter", sans-serif;
  -webkit-print-color-adjust:exact; print-color-adjust:exact; }
body { position:relative; }
.receipt {
  position:relative; width:210mm; overflow:hidden;
  background:#fff; display:flex; flex-direction:column;
}
.band {
  position:relative; flex:0 0 24.5mm; height:24.5mm; background:#12141a; color:#f7f4ee;
  display:flex; align-items:center; justify-content:space-between; padding:0 9mm 0.8mm;
}
.band::after { content:""; position:absolute; left:0; right:0; bottom:0; height:1.3mm; background:#ff9f1c; }
.brand { display:flex; align-items:center; gap:4mm; }
.brand img { width:12.2mm; height:12.2mm; display:block; }
.wordmark { font-family:"Space Grotesk"; font-weight:700; font-size:19.5pt; line-height:.88; letter-spacing:-.025em; }
.wordmark em { color:#ff9f1c; font-style:normal; }
.tag { font-size:5.35pt; font-weight:600; letter-spacing:.09em; text-transform:uppercase; color:#c9c5bc; margin-top:1.4mm; white-space:nowrap; }
.ar { font-family:"Tajawal"; font-size:6.8pt; color:#ffcf85; margin-top:.5mm; line-height:1.15; }
.doc-type { text-align:right; padding-top:.4mm; }
.doc-type h1 { font-family:"Space Grotesk"; font-weight:700; font-size:16.5pt; color:#ff9f1c; line-height:1; letter-spacing:.005em; }
.doc-type .copy {
  display:inline-block; margin-top:2mm; font-size:5.9pt; font-weight:700; letter-spacing:.13em;
  text-transform:uppercase; background:#ff9f1c; color:#12141a; padding:1.15mm 3mm 1.05mm; border-radius:99mm;
}
.receipt.souche .doc-type .copy { background:transparent; color:#f7f4ee; border:.25mm solid rgba(247,244,238,.65); padding:1mm 2.8mm .9mm; }

.body { flex:1 1 auto; padding:5mm 9mm 3.4mm; display:flex; flex-direction:column; justify-content:space-between; }

.lab { font-size:5.9pt; font-weight:700; letter-spacing:.09em; text-transform:uppercase; color:#7a8090; white-space:nowrap; }
.lab.dark { color:#3c4250; }
.lab-soft { font-weight:500; letter-spacing:.05em; color:#9aa0ad; text-transform:none; }
.blank { display:inline-block; border-bottom:.32mm solid #c3bcae; height:4.4mm; vertical-align:bottom; }
.blank.fill { flex:1 1 auto; width:auto; min-width:20mm; }
.blank.w22 { width:22mm; height:3.6mm; }
.blank.w34 { width:34mm; }
.blank.w38 { width:38mm; }
.blank.w40 { width:40mm; }
.val { font-family:"Space Grotesk"; font-weight:600; font-size:9.6pt; line-height:1; padding-bottom:.3mm; }

.meta-row { display:flex; align-items:flex-end; gap:9mm; }
.meta-field { display:flex; align-items:flex-end; gap:2.2mm; }
.meta-field .lab { padding-bottom:1.1mm; }

.field.big { display:flex; align-items:flex-end; gap:2.6mm; }
.field.big .lab { padding-bottom:1.2mm; }

.main { display:flex; gap:5mm; height:39.8mm; }
.amount-panel {
  position:relative; flex:1 1 auto; height:100%; background:#f7f4ee; border-radius:3.2mm;
  padding:3.6mm 4.6mm 3.4mm 6mm; display:flex; flex-direction:column;
}
.amount-panel::before {
  content:""; position:absolute; left:0; top:4.4mm; bottom:4.4mm; width:1.4mm; background:#ff9f1c; border-radius:2mm;
}
.amount-row { display:flex; align-items:flex-end; gap:2.5mm; margin-top:2.2mm; }
.amount-line { flex:1 1 auto; height:10.0mm; border-bottom:.5mm solid #2a2c33; }
.cur { font-family:"Space Grotesk"; font-weight:700; font-size:13pt; line-height:1; padding-bottom:.8mm; color:#12141a; }
.letter-line { border-bottom:.3mm solid #b9b1a2; height:5.9mm; margin-top:1.7mm; }

.pay-panel {
  flex:0 0 62mm; height:100%; border:.3mm solid #ddd6c9; border-radius:3.2mm;
  padding:3.6mm 4.6mm 3.2mm; display:flex; flex-direction:column; justify-content:space-between;
}
.pay { display:flex; align-items:center; gap:2.4mm; font-size:8.1pt; font-weight:500; color:#12141a; line-height:1.1; }
.pay .box { width:3.3mm; height:3.3mm; flex:0 0 3.3mm; border:.32mm solid #12141a; border-radius:.7mm; display:inline-block; }

.bottom { display:flex; align-items:flex-end; justify-content:space-between; gap:8mm; }
.fait { display:flex; align-items:flex-end; gap:2.2mm; padding-bottom:.4mm; }
.signs { display:flex; gap:8mm; }
.sign { width:57mm; }
.sigline { height:10.0mm; border-bottom:.34mm solid #12141a; }
.sigcap { margin-top:1.4mm; font-size:6.2pt; color:#3c4250; font-weight:500; }

.recipt-foot {
  flex:0 0 7.2mm; height:7.2mm; background:#f7f4ee; border-top:.28mm solid #e6dfd3;
  display:flex; align-items:center; justify-content:space-between; padding:0 9mm;
  font-size:5.55pt; color:#6f7584; letter-spacing:.005em; white-space:nowrap;
}
.recipt-foot b { font-family:"Space Grotesk"; color:#12141a; letter-spacing:.02em; }

.cutline { position:absolute; left:0; right:0; top:148.4mm; height:0; border-top:.3mm dashed #b9b2a6; z-index:5; }
`;

function receiptDoc({ size, copies, cutline }) {
  const title = size === "a4"
    ? "NOVAPUB — Reçu de caisse (2 × A5 sur A4)"
    : "NOVAPUB — Reçu de caisse A5";
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
@page { size: ${size === "a4" ? "210mm 297mm" : "210mm 148.5mm"}; margin: 0; }
${RECEIPT_CSS}
.receipt { height: ${size === "a4" ? "148.4mm" : "148.5mm"}; }
${size === "a5" ? ".receipt:first-of-type { break-after: page; page-break-after: always; }" : ""}
</style>
</head>
<body class="page-${size}">
${copies.map((c) => receiptHtml(c)).join("\n")}
${cutline ? '<div class="cutline"></div>' : ""}
</body>
</html>`;
}

/* --- Journal de caisse A4 portrait ---------------------------------------- */
function journalHtml() {
  const ROWS = 20;
  const rows = Array.from({ length: ROWS }, (_, i) => `
      <tr>
        <td class="c"></td>
        <td class="c"></td>
        <td></td>
        <td class="r"></td>
        <td class="r"></td>
        <td class="r"></td>
      </tr>`).join("");
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>NOVAPUB — Journal de caisse</title>
<style>
${FONTS}
@page { size: 210mm 297mm; margin: 0; }
* { box-sizing: border-box; margin:0; padding:0; }
html, body { background:#fff; color:#12141a; font-family:"Inter", sans-serif;
  -webkit-print-color-adjust:exact; print-color-adjust:exact; }
.page { width:210mm; height:297mm; padding:13mm 13mm 10mm; display:flex; flex-direction:column; overflow:hidden; }
.band { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; background:#12141a; color:#f7f4ee;
  border-radius:2.6mm; padding:4.2mm 6mm; position:relative; overflow:hidden; }
.band::after { content:""; position:absolute; left:0; right:0; bottom:0; height:1.1mm; background:#ff9f1c; }
.brand { display:flex; align-items:center; gap:3.2mm; }
.brand img { width:10.2mm; height:10.2mm; display:block; }
.wordmark { font-family:"Space Grotesk"; font-weight:700; font-size:15pt; line-height:.9; letter-spacing:-.02em; }
.wordmark em { color:#ff9f1c; font-style:normal; }
.band .sub { font-size:5.4pt; font-weight:600; letter-spacing:.08em; text-transform:uppercase; color:#c9c5bc; margin-top:1mm; }
.band .type { font-family:"Space Grotesk"; font-weight:700; font-size:12.5pt; color:#ff9f1c; letter-spacing:.01em; }

.head { flex:0 0 auto; margin-top:7mm; display:flex; align-items:flex-end; justify-content:space-between; }
.kicker { font-family:"Space Grotesk"; font-size:6.4pt; font-weight:700; letter-spacing:.12em; text-transform:uppercase; color:#ef8c00; }
h1 { font-family:"Space Grotesk"; font-weight:700; font-size:22pt; letter-spacing:-.02em; line-height:1; margin-top:1.6mm; }
.head .desc { font-size:8pt; color:#3c4250; margin-top:1.6mm; max-width:100mm; line-height:1.35; }
.meta-box { display:flex; gap:6mm; border:0.25mm solid #e6dfd3; background:#f7f4ee; border-radius:2.4mm; padding:3mm 4.2mm; }
.meta-box .m { min-width:28mm; }
.meta-box .lab { font-size:5.4pt; font-weight:700; letter-spacing:.09em; text-transform:uppercase; color:#7a8090; }
.meta-box .val { font-family:"Space Grotesk"; font-weight:600; font-size:8.4pt; margin-top:1.4mm; white-space:nowrap; }
.meta-box .val .line { display:inline-block; width:24mm; border-bottom:.28mm solid #b9b1a2; height:3.4mm; }

table { flex:0 0 auto; width:100%; border-collapse:collapse; margin-top:5.5mm; table-layout:fixed; }
col.c1 { width:21mm; } col.c2 { width:19mm; } col.c3 { width:67mm; }
col.c4 { width:26mm; } col.c5 { width:27mm; } col.c6 { width:24mm; }
thead th {
  background:#12141a; color:#f7f4ee; font-family:"Space Grotesk"; font-weight:700; font-size:6.6pt;
  letter-spacing:.07em; text-transform:uppercase; padding:2.6mm 2.2mm; text-align:left;
}
thead th.r { text-align:right; } thead th.c { text-align:center; }
tbody td { height:8.05mm; border-bottom:.22mm solid #ded8cc; padding:1mm 2.2mm; font-size:8pt; }
tbody tr.report td { background:#f7f4ee; font-weight:600; }
tbody tr.report td:first-child { font-family:"Space Grotesk"; font-size:6.6pt; text-transform:uppercase; letter-spacing:.07em; color:#3c4250; }
tbody td.r { text-align:right; } tbody td.c { text-align:center; }
tbody td.r, tbody td.c { font-family:"Space Grotesk"; color:#12141a; }
tfoot td { height:9.5mm; border-top:.5mm solid #12141a; font-size:8pt; padding:1.6mm 2.2mm; }
tfoot td.lbl { font-family:"Space Grotesk"; font-weight:700; font-size:6.8pt; letter-spacing:.08em; text-transform:uppercase; }
tfoot td.r { text-align:right; background:#f7f4ee; font-family:"Space Grotesk"; font-weight:700; }

.end { flex:0 0 auto; margin-top:auto; display:flex; align-items:flex-end; justify-content:space-between; gap:10mm; padding-top:6mm; }
.end .note { font-size:6.6pt; color:#7a8090; line-height:1.5; max-width:92mm; }
.end .note b { color:#12141a; font-family:"Space Grotesk"; font-size:7pt; letter-spacing:.02em; }
.sign { width:57mm; }
.sigline { height:13mm; border-bottom:.3mm solid #12141a; }
.sigcap { margin-top:1.4mm; font-size:6.2pt; color:#3c4250; font-weight:500; }
.foot { flex:0 0 auto; margin-top:4mm; padding-top:2.4mm; border-top:.25mm solid #e6dfd3; display:flex; justify-content:space-between;
  font-size:5.5pt; color:#7a8090; white-space:nowrap; }
.foot b { font-family:"Space Grotesk"; color:#12141a; }
</style>
</head>
<body>
<div class="page">
  <div class="band">
    <div class="brand">
      <img src="${LOGO}" alt="">
      <div>
        <div class="wordmark">NOVA<em>PUB</em></div>
        <div class="sub">Matériaux publicitaires &amp; fournitures d'impression</div>
      </div>
    </div>
    <div class="type">JOURNAL DE CAISSE</div>
  </div>

  <div class="head">
    <div>
      <div class="kicker">Suivi des encaissements &amp; décaissements</div>
      <h1>Journal de caisse</h1>
      <div class="desc">Registre chronologique des mouvements de caisse. Chaque ligne est justifiée par une pièce (reçu, facture, bon de livraison).</div>
    </div>
    <div class="meta-box">
      <div class="m"><div class="lab">Période</div><div class="val"><span class="line"></span></div></div>
      <div class="m"><div class="lab">Devise</div><div class="val">MAD</div></div>
    </div>
  </div>

  <table>
    <colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"></colgroup>
    <thead>
      <tr>
        <th class="c">Date</th>
        <th class="c">N° pièce</th>
        <th>Libellé</th>
        <th class="r">Encaissement</th>
        <th class="r">Décaissement</th>
        <th class="r">Solde</th>
      </tr>
    </thead>
    <tbody>
      <tr class="report"><td colspan="5">Report à nouveau</td><td class="r"></td></tr>
      ${rows}
    </tbody>
    <tfoot>
      <tr>
        <td class="lbl" colspan="3">Totaux de la période</td>
        <td class="r"></td>
        <td class="r"></td>
        <td class="r"></td>
      </tr>
    </tfoot>
  </table>

  <div class="end">
    <div class="note">
      <b>Arrêté le :</b> ......................................................<br>
      Le solde de caisse est arrêté à la somme de : ..............................................................<br>
      <span style="color:#9aa0ad">Pièces justificatives jointes : ............</span>
    </div>
    <div class="sign">
      <div class="sigline"></div>
      <div class="sigcap">Le gérant — cachet et signature</div>
    </div>
  </div>

  <div class="foot">
    <span><b>NOVAPUB</b>&nbsp;&nbsp;·&nbsp;&nbsp;WhatsApp ${esc(company.phone)}&nbsp;&nbsp;·&nbsp;&nbsp;${esc(company.email)}&nbsp;&nbsp;·&nbsp;&nbsp;${esc(SITE_LABEL)}</span>
    <span>${esc(LEGAL_TEXT)}</span>
  </div>
</div>
</body>
</html>`;
}

/* --- Écriture des sources + rendu Chrome ----------------------------------- */
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(BUILD, { recursive: true });

const files = [
  {
    name: "recu_de_caisse_a4_double.html",
    html: receiptDoc({ size: "a4", copies: ["client", "souche"], cutline: true }),
    pdf: "recu_a4_double_raw.pdf",
  },
  {
    name: "recu_de_caisse_a5.html",
    html: receiptDoc({ size: "a5", copies: ["client", "souche"], cutline: false }),
    pdf: "recu_a5_raw.pdf",
  },
  {
    name: "journal_de_caisse_a4.html",
    html: journalHtml(),
    pdf: "journal_caisse_raw.pdf",
  },
];
for (const f of files) fs.writeFileSync(path.join(OUT, f.name), f.html, "utf8");

const MIME = {
  ".html": "text/html; charset=utf-8", ".ttf": "font/ttf", ".png": "image/png",
  ".svg": "image/svg+xml", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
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
  for (const f of files) {
    const rel = path.relative(ROOT, path.join(OUT, f.name)).split(path.sep).join("/");
    await page.goto(`http://127.0.0.1:${PORT}/${rel}`, { waitUntil: "networkidle0", timeout: 90000 });
    await page.evaluate(() => document.fonts ? document.fonts.ready : null);
    const rawPdf = path.join(BUILD, f.pdf);
    await page.pdf({
      path: rawPdf,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", bottom: "0", left: "0", right: "0" },
    });
    console.log(`  ✓ ${f.name} → ${f.pdf} (${(fs.statSync(rawPdf).size / 1024).toFixed(0)} Ko)`);
  }
  await page.close();
} finally {
  await browser.close();
  server.close();
}

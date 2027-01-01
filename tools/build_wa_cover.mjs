#!/usr/bin/env node
/**
 * build_wa_cover.mjs — NOVAPUB WhatsApp Business cover / bannière.
 *
 * Renders the 1211 × 681 (16:9) cover photo for the WhatsApp Business profile:
 * logo, 8 product families (one product photo each), key figures and the four
 * contact channels (WhatsApp, e-mail, Instagram, website + QR).
 *
 * Layout keeps the bottom-centre free: WhatsApp centres the round profile
 * photo over the lower middle of the cover, so nothing essential sits there.
 *
 * Output:
 *   tools/.build/wa/whatsapp-cover@2x.png   (render 2422 × 1362)
 *   assets/img/wa/whatsapp-cover.png        (1211 × 681, final upload)
 *
 * Run: node tools/build_wa_cover.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "./e2e/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUILD = path.join(ROOT, "tools/.build/wa");
const OUT = path.join(ROOT, "assets/img/wa/whatsapp-cover.png");
const FONTS = path.join(ROOT, "designs/fonts");
const WA_DIR = path.join(ROOT, "assets/img/wa");
const fileUrl = (p) => pathToFileURL(p).href;

const cfgTxt = fs.readFileSync(path.join(ROOT, "assets/js/config.js"), "utf8");
const cfg = (key) => {
  const m = cfgTxt.match(new RegExp(`${key}:\\s*"([^"]+)"`));
  if (!m) throw new Error(`config.js: ${key} not found`);
  return m[1];
};
const WA_DISPLAY = cfg("WHATSAPP_DISPLAY");
const EMAIL = cfg("EMAIL");
const IG_DISPLAY = cfg("INSTAGRAM_DISPLAY");
const SITE_URL = cfg("SITE_URL").replace(/^https?:\/\//, "").replace(/\/$/, "");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/catalog.json"), "utf8"));
const REFS = catalog.products.length;

/* QR code linking to the catalogue (vector SVG from designs/.build). */
const QR_PATH = path.join(ROOT, "designs/.build/qr_site.svg");
if (!fs.existsSync(QR_PATH)) {
  const gen = spawnSync("python3", [path.join(ROOT, "designs/generate_qrs.py")], { stdio: "inherit" });
  if (gen.status !== 0) throw new Error("could not generate designs/.build/qr_site.svg");
}
const QR_SVG = fs.readFileSync(QR_PATH, "utf8").replace(/<\?xml[^>]*\?>\s*/, "");

const WA_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>`;
const MAIL_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2.2"/><path d="m3 6 9 6.6L21 6"/></svg>`;
const IG_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.1"/><path d="M17.3 6.7h.01"/></svg>`;
const GLOBE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4M12 2.8a14 14 0 0 1 0 18.4M12 2.8a14 14 0 0 0 0 18.4"/></svg>`;
const CLOCK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.4 2.1"/></svg>`;
const TRUCK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h11v10H3z"/><path d="M14 10h3.6l3.4 3.4v3.1h-7z"/><circle cx="7" cy="18.4" r="1.9"/><circle cx="17.5" cy="18.4" r="1.9"/></svg>`;

/* Sans fond : le N crème/ambre se pose directement sur l'encre de la bannière. */
const LOGO_MARK = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M16 49V15h9.5v34z" fill="#f7f4ee"/>
  <path d="M38.5 15H48v34h-9.5z" fill="#f7f4ee"/>
  <path d="M16 15h10.2L48 49H37.8z" fill="#ff9f1c"/>
  <path d="M37.8 49 48 49v-9.6z" fill="#ef8c00"/>
  <path d="M16 15h10.2L29 20.5 25.5 29z" fill="#ffb84d"/>
  <rect x="49" y="8" width="7" height="2" rx="1" fill="#ff9f1c"/>
  <rect x="54" y="8" width="2" height="7" rx="1" fill="#ff9f1c"/>
</svg>`;

const TILES = [
  { img: "supports-souples-02.jpg", cat: "Supports souples", sub: "Vinyles · bâches · canvas" },
  { img: "supports-rigides-02.jpg", cat: "Supports rigides", sub: "Plexiglas · Forex · alu" },
  { img: "support-plv-presentoirs-04.jpg", cat: "PLV & présentoirs", sub: "Roll-up · pop-up · cadres" },
  { img: "eclairage-solutions-led-01.jpg", cat: "Éclairage & LED", sub: "Néon · rubans · modules" },
  { img: "consommables-02.jpg", cat: "Consommables", sub: "Encres · films · mugs" },
  { img: "colles-adhesifs-05.jpg", cat: "Colles & adhésifs", sub: "Fix ALL · rubans · UV" },
  { img: "outillages-equipements-01.jpg", cat: "Outillages", sub: "Presses · pinces · cutters" },
  { img: "accessoires-divers-07.jpg", cat: "Accessoires", sub: "Badges · fixations · kits" },
];

const font = (family, weight, file) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url("${fileUrl(path.join(FONTS, file))}") format("truetype");}`;

const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>NOVAPUB — cover WhatsApp</title>
<style>
${font("Space Grotesk", 500, "SpaceGrotesk-500.ttf")}
${font("Space Grotesk", 600, "SpaceGrotesk-600.ttf")}
${font("Space Grotesk", 700, "SpaceGrotesk-700.ttf")}
${font("Inter", 400, "Inter-400.ttf")}
${font("Inter", 500, "Inter-500.ttf")}
${font("Inter", 600, "Inter-600.ttf")}
${font("Inter", 700, "Inter-700.ttf")}
${font("Tajawal", 500, "Tajawal-Medium.ttf")}
${font("Tajawal", 700, "Tajawal-Bold.ttf")}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1211px;height:681px;overflow:hidden;background:#12141a}
body{font-family:"Inter",sans-serif;color:#f7f4ee;-webkit-font-smoothing:antialiased}
.stage{
  position:relative;width:1211px;height:681px;padding:28px 34px 24px;
  display:flex;flex-direction:column;
  background:
    radial-gradient(520px 360px at 94% -10%, rgba(255,159,28,.30), transparent 68%),
    radial-gradient(500px 360px at -8% 108%, rgba(255,159,28,.13), transparent 70%),
    radial-gradient(420px 280px at 50% 112%, rgba(255,159,28,.08), transparent 72%),
    #12141a;
}
.stage:before{
  content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(rgba(255,255,255,.055) 0.7px, transparent 0.9px) 0 0/15px 15px;
}
.stage:after{
  content:"";position:absolute;right:-150px;top:-200px;width:560px;height:560px;pointer-events:none;
  border:1px solid rgba(255,159,28,.16);border-radius:50%;
  box-shadow:0 0 0 60px rgba(255,159,28,.035), 0 0 0 130px rgba(255,159,28,.02);
}

/* ---------- header ---------- */
.header{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;height:46px;flex:none}
.brand{display:flex;align-items:center;gap:11px}
.brand .mark{
  width:46px;height:46px;border-radius:12px;padding:6px;
  background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.14);
}
.brand .mark svg{width:100%;height:100%;display:block}
.brand .wd{font-family:"Space Grotesk";font-weight:700;font-size:31px;line-height:.92;letter-spacing:-.025em;color:#f7f4ee}
.brand .wd em{font-style:normal;color:#ff9f1c}
.brand .tg{font-size:8.4px;font-weight:600;letter-spacing:.17em;text-transform:uppercase;color:#9da4b2;margin-top:4px}
.pills{display:flex;gap:8px}
.pill{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:7px 12px;font-family:"Space Grotesk";font-size:11px;font-weight:700;letter-spacing:.01em;white-space:nowrap}
.pill svg{width:13px;height:13px}
.pill.amber{background:#ff9f1c;color:#12141a}
.pill.ghost{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.045);color:#e9ebf1}

/* ---------- main ---------- */
.main{position:relative;z-index:2;display:flex;gap:26px;flex:1;min-height:0;margin-top:14px}
.left{width:500px;flex:none;display:flex;flex-direction:column;min-height:0}
.kicker{display:flex;align-items:center;gap:8px;font-family:"Space Grotesk";font-weight:700;font-size:9px;letter-spacing:.17em;text-transform:uppercase;color:#ffb84d;margin-bottom:8px}
.kicker:before{content:"";width:18px;height:2px;border-radius:2px;background:#ff9f1c}
h1{font-family:"Space Grotesk";font-weight:700;font-size:46px;line-height:.94;letter-spacing:-.025em;color:#f7f4ee}
h1 .amber{color:#ff9f1c}
.ar{font-family:"Tajawal";font-weight:700;font-size:22px;line-height:1.3;color:#e9e3d7;direction:rtl;margin-top:9px}
.lede{font-size:12.2px;line-height:1.5;color:#c6cbd5;margin-top:8px;max-width:474px}
.stats{display:flex;margin-top:12px;padding:9px 0;border-top:1px solid rgba(255,255,255,.13);border-bottom:1px solid rgba(255,255,255,.13);max-width:470px}
.stat{flex:1;padding-left:13px;border-left:1px solid rgba(255,255,255,.13)}
.stat:first-child{padding-left:0;border-left:0}
.stat b{display:block;font-family:"Space Grotesk";font-weight:700;font-size:21px;line-height:1;letter-spacing:-.02em;color:#ff9f1c}
.stat span{display:block;font-size:7.6px;font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:#9da4b2;margin-top:4px}

.contact{
  width:360px;margin-top:auto;border-radius:14px;padding:10px 13px 7px;
  border:1px solid rgba(255,159,28,.34);
  background:linear-gradient(180deg, rgba(255,255,255,.065), rgba(255,255,255,.025));
}
.contact-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:7px;border-bottom:1px solid rgba(255,255,255,.11)}
.contact-head .lbl{font-family:"Space Grotesk";font-weight:700;font-size:8.4px;letter-spacing:.16em;text-transform:uppercase;color:#ffb84d}
.contact-head .note{display:inline-flex;align-items:center;gap:4px;font-size:7.8px;font-weight:600;color:#aeb4c2;letter-spacing:.01em}
.contact-head .note svg{width:10px;height:10px;color:#ff9f1c}
.c-row{display:flex;align-items:center;gap:9px;padding:6.5px 0;border-bottom:1px solid rgba(255,255,255,.085)}
.c-row:last-child{border-bottom:0;padding-bottom:4px}
.c-ico{
  width:28px;height:28px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;
  border:1px solid rgba(255,159,28,.5);color:#ff9f1c;
}
.c-ico.solid{background:#ff9f1c;border-color:#ff9f1c;color:#12141a}
.c-ico svg{width:13px;height:13px}
.c-meta{display:flex;flex-direction:column;min-width:0}
.c-lbl{font-size:7.2px;font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:#9da4b2;line-height:1.15}
.c-val{font-family:"Space Grotesk";font-weight:700;font-size:13.2px;line-height:1.22;color:#f7f4ee;letter-spacing:-.005em;white-space:nowrap}
.c-val.wa{font-size:15.6px}
.c-val.sm{font-family:"Inter";font-weight:600;font-size:12px;letter-spacing:0}

/* ---------- right / products ---------- */
.right{flex:1;min-width:0;display:flex;flex-direction:column}
.rhead{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:8px}
.rhead h2{font-family:"Space Grotesk";font-weight:700;font-size:15px;letter-spacing:.01em;color:#f7f4ee}
.rhead h2 em{font-style:normal;color:#ff9f1c}
.rhead .count{font-size:8.6px;font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:#9da4b2}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:11px}
.tile{
  background:#f7f4ee;border-radius:12px;padding:6px 6px 7px;min-width:0;position:relative;
  box-shadow:0 7px 18px rgba(0,0,0,.28);
}
.tile .ph{position:relative;width:100%;aspect-ratio:1/1;border-radius:8px;overflow:hidden;background:#fff}
.tile img{width:100%;height:100%;object-fit:cover;display:block}
.tile .num{
  position:absolute;top:5px;left:5px;border-radius:5px;padding:2px 5px;
  background:rgba(18,20,26,.92);color:#ff9f1c;
  font-family:"Space Grotesk";font-weight:700;font-size:8px;line-height:1.15;letter-spacing:.03em;
}
.tile .cat{
  margin-top:5px;font-family:"Space Grotesk";font-weight:700;font-size:9px;line-height:1.12;
  letter-spacing:.005em;text-transform:uppercase;color:#12141a;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
.tile .sub{
  margin-top:2px;font-size:7.7px;font-weight:500;line-height:1.2;color:#716b5f;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}

.cta-card{
  width:348px;margin-top:auto;margin-left:auto;border-radius:14px;padding:11px 13px;
  display:flex;align-items:center;gap:12px;background:#ff9f1c;color:#12141a;
  box-shadow:0 7px 18px rgba(0,0,0,.28);
}
.cta-card .qr{width:92px;height:92px;flex:none;background:#fff;border-radius:9px;padding:3px}
.cta-card .qr svg{width:100%;height:100%;display:block}
.cta-card .txt{display:flex;flex-direction:column;min-width:0}
.cta-card .kick{font-family:"Space Grotesk";font-weight:700;font-size:8px;letter-spacing:.15em;text-transform:uppercase;color:rgba(18,20,26,.68)}
.cta-card b{font-family:"Space Grotesk";font-weight:700;font-size:14.4px;line-height:1.08;letter-spacing:-.015em;margin-top:3px}
.cta-card .sub{font-size:8.8px;font-weight:600;color:rgba(18,20,26,.74);line-height:1.25;margin-top:5px}
.cta-card .wa{display:inline-flex;align-items:center;gap:4px;font-family:"Space Grotesk";font-weight:700;font-size:8.6px;letter-spacing:.02em;margin-top:5px}
.cta-card .wa svg{width:11px;height:11px}
</style></head>
<body>
<div class="stage">
  <header class="header">
    <div class="brand">
      <div class="mark">${LOGO_MARK}</div>
      <div>
        <div class="wd">NOVA<em>PUB</em></div>
        <div class="tg">Matériaux publicitaires &amp; impression</div>
      </div>
    </div>
    <div class="pills">
      <span class="pill amber">${CLOCK_ICON}Devis sous 48 h</span>
      <span class="pill ghost">${TRUCK_ICON}Livraison partout au Maroc</span>
    </div>
  </header>

  <div class="main">
    <section class="left">
      <div class="kicker">Pour les pros de la communication visuelle</div>
      <h1>MATÉRIAUX<br><span class="amber">PUBLICITAIRES</span><br>&amp; IMPRESSION.</h1>
      <div class="ar" dir="rtl" lang="ar">شريكك في المواد الإشهارية ومستلزمات الطباعة</div>
      <p class="lede">Supports souples et rigides, nuanciers professionnels, PLV, éclairage LED, encres, colles et outillage — livrés partout au Maroc.</p>

      <div class="stats">
        <div class="stat"><b>8</b><span>Familles</span></div>
        <div class="stat"><b>${REFS}</b><span>Références</span></div>
        <div class="stat"><b>48 h</b><span>Devis</span></div>
      </div>

      <div class="contact">
        <div class="contact-head">
          <span class="lbl">Contact direct</span>
          <span class="note">${CLOCK_ICON}Réponse &lt; 1 h · Sam – Ven</span>
        </div>
        <div class="c-row">
          <span class="c-ico solid">${WA_ICON}</span>
          <div class="c-meta"><span class="c-lbl">WhatsApp</span><span class="c-val wa" dir="ltr">${WA_DISPLAY}</span></div>
        </div>
        <div class="c-row">
          <span class="c-ico">${MAIL_ICON}</span>
          <div class="c-meta"><span class="c-lbl">E-mail</span><span class="c-val sm" dir="ltr">${EMAIL}</span></div>
        </div>
        <div class="c-row">
          <span class="c-ico">${IG_ICON}</span>
          <div class="c-meta"><span class="c-lbl">Instagram</span><span class="c-val sm" dir="ltr">${IG_DISPLAY}</span></div>
        </div>
        <div class="c-row">
          <span class="c-ico">${GLOBE_ICON}</span>
          <div class="c-meta"><span class="c-lbl">Catalogue en ligne</span><span class="c-val sm" dir="ltr">${SITE_URL}</span></div>
        </div>
      </div>
    </section>

    <section class="right">
      <div class="rhead">
        <h2>NOS <em>GAMMES</em></h2>
        <span class="count">8 familles · ${REFS} références</span>
      </div>
      <div class="grid">
        ${TILES.map((t, i) => `
        <div class="tile">
          <div class="ph">
            <img src="${fileUrl(path.join(WA_DIR, t.img))}" alt="">
            <span class="num">${String(i + 1).padStart(2, "0")}</span>
          </div>
          <div class="cat">${t.cat}</div>
          <div class="sub">${t.sub}</div>
        </div>`).join("")}
      </div>

      <div class="cta-card">
        <div class="qr">${QR_SVG}</div>
        <div class="txt">
          <span class="kick">Catalogue en ligne</span>
          <b>Envoyez votre liste.<br>On s'occupe du reste.</b>
          <span class="sub">${REFS} références · stock et tarif sous 48 h</span>
          <span class="wa">${WA_ICON}WhatsApp ${WA_DISPLAY}</span>
        </div>
      </div>
    </section>
  </div>
</div>
</body></html>`;

fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const htmlPath = path.join(BUILD, "cover.html");
fs.writeFileSync(htmlPath, html, "utf8");

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=fr-FR"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1211, height: 681, deviceScaleFactor: 2 });
await page.goto(fileUrl(htmlPath), { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(BUILD, "whatsapp-cover@2x.png"), type: "png" });
await browser.close();

/* Downscale the 2× render to the WhatsApp-recommended 1211 × 681. */
const py = `
from PIL import Image
im = Image.open(r"${path.join(BUILD, "whatsapp-cover@2x.png")}").convert("RGB")
im = im.resize((1211, 681), Image.LANCZOS)
im.save(r"${OUT}", optimize=True)
print("wrote", r"${OUT}", im.size)
`;
const r = spawnSync("python3", ["-c", py], { stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);

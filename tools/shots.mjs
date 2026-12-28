/* shots.mjs — visual QA screenshots (desktop / mobile / Arabic RTL).
   node tools/shots.mjs   →  tools/.build/shots/*.png
   Requires: python3 -m http.server 8899 (project root) + Chrome.   */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(new URL("./e2e/package.json", import.meta.url));
const puppeteer = require("puppeteer-core");

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);
const OUT = path.join(ROOT, "tools", ".build", "shots");
const BASE = process.env.BASE || "http://127.0.0.1:8899";
const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium-browser",
  "/snap/bin/chromium"].find((p) => fs.existsSync(p));

const VIEWS = [
  { name: "desktop", width: 1440, height: 950, dpr: 1 },
  { name: "mobile", width: 390, height: 844, dpr: 2 },
  { name: "ar", width: 1440, height: 950, dpr: 1, lang: "ar" },
];
const PAGES = [
  ["home", "index.html"],
  ["products", "products.html"],
  ["product", "product.html?slug=orajet"],
  ["category", "category.html?slug=supports-souples"],
  ["contact", "contact.html"],
  ["catalogues", "catalogues.html"],
  ["finder", "finder.html"],
  ["quote", "quote.html"],
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

let n = 0;
for (const v of VIEWS) {
  const page = await browser.newPage();
  await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.dpr });
  if (v.lang) {
    await page.setExtraHTTPHeaders({ "Accept-Language": "ar-MA,ar;q=0.9" });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, "languages", { get: () => ["ar"] });
      Object.defineProperty(navigator, "language", { get: () => "ar" });
    });
  }
  for (const [key, url] of PAGES) {
    // mobile: only the pages where layout risk is highest
    if (v.name === "mobile" && !["home", "product", "contact", "catalogues"].includes(key)) continue;
    try {
      await page.goto(`${BASE}/${url}`, { waitUntil: "networkidle2", timeout: 45000 });
      await new Promise((r) => setTimeout(r, 700));
      const file = path.join(OUT, `${key}-${v.name}.png`);
      await page.screenshot({ path: file });
      n++;
      console.log(`  ✓ ${path.basename(file)}`);
    } catch (e) {
      console.log(`  ✗ ${key}-${v.name}: ${String(e).slice(0, 90)}`);
    }
  }
  await page.close();
}
await browser.close();
console.log(`${n} screenshots → tools/.build/shots/`);

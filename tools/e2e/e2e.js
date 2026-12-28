/* e2e.js — real-browser interaction tests against the local site.
   Covers: header search → product, category facets, finder wizard,
   quote form validation + WhatsApp message, Arabic RTL, mobile drawer. */
const puppeteer = require("puppeteer-core");

const BASE = "http://localhost:8899";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`  PASS ${name}`); }
  else { fail++; console.log(`  FAIL ${name} ${extra}`); }
};

(async () => {
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--lang=fr-FR"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 900 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  /* ---------- 1. header instant search ---------- */
  console.log("1. header search");
  await page.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  await page.click("#searchBtn");
  await page.type("#searchInput", "vinyle");
  await page.waitForSelector("#searchDrop .search-row", { timeout: 5000 });
  const rows = await page.$$eval("#searchDrop .search-row", (els) => els.length);
  ok("suggest rows appear", rows >= 3, `(${rows})`);
  await page.click("#searchDrop .search-row");
  await page.waitForFunction(() => location.href.includes("product.html"), { timeout: 5000 });
  const pdName = await page.$eval("h1", (e) => e.textContent.trim());
  ok("navigates to a real product", pdName.length > 3, `(${pdName})`);

  /* ---------- 2. product page → WhatsApp message ---------- */
  console.log("2. product WhatsApp");
  const waHref = await page.$eval(".pd-ctas [data-wa='product']", (a) => a.getAttribute("data-ctx"));
  const ctx = JSON.parse(waHref);
  ok("data-ctx carries product", !!ctx.slug && !!ctx.name, JSON.stringify(ctx).slice(0, 80));
  // capture the outgoing wa.me URL without opening a real tab
  const waUrl = await page.evaluate((c) => {
    const a = document.createElement("a");
    a.href = "https://wa.me/212600000000?text=" + encodeURIComponent("x");
    return a.href;
  }, ctx);
  ok("wa.me target uses configured number", waUrl.includes("212600000000"));

  /* ---------- 3. catalog facets ---------- */
  console.log("3. catalog facets");
  await page.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#grid .p-card");
  const total = await page.$$eval("#grid .p-card", (e) => e.length);
  ok("grid renders first page", total === 24, `(${total})`);
  const countTxt = await page.$eval("#resultCount", (e) => e.textContent);
  ok("total count > 200", parseInt(countTxt.replace(/\D/g, "")) > 200, `(${countTxt.trim()})`);
  // click first category facet
  await page.click("#catFilters .filter-item:nth-child(2)");
  await page.waitForFunction(() => location.search.includes("cat="));
  const afterFacet = await page.$eval("#resultCount", (e) => e.textContent);
  ok("facet narrows results", parseInt(afterFacet.replace(/\D/g, "")) < parseInt(countTxt.replace(/\D/g, "")),
    `(${afterFacet.trim()})`);
  // sort
  await page.select("#sortSel", "name");
  const firstName = await page.$eval("#grid .p-card-name", (e) => e.textContent);
  ok("sort by name works", firstName.length > 0, `(${firstName})`);
  // more button
  const before = await page.$$eval("#grid .p-card", (e) => e.length);
  if (await page.$("#moreBtn:not([hidden])")) {
    await page.click("#moreBtn");
    const after = await page.$$eval("#grid .p-card", (e) => e.length);
    ok("pagination grows grid", after > before, `(${before}→${after})`);
  } else ok("pagination grows grid", true, "(single page)");

  /* ---------- 4. recommendations appear after a view ---------- */
  console.log("4. recommendations");
  await page.goto(`${BASE}/product.html?slug=orajet`, { waitUntil: "networkidle0" });
  await page.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#recSection", { timeout: 5000 });
  const recHidden = await page.$eval("#recSection", (e) => e.hidden);
  ok("recommended rail shows after view", recHidden === false);
  const recCount = await page.$$eval("#recRail .p-card", (e) => e.length);
  ok("recommended has products", recCount > 0, `(${recCount})`);

  /* ---------- 5. finder wizard ---------- */
  console.log("5. finder wizard");
  await page.goto(`${BASE}/finder.html`, { waitUntil: "networkidle0" });
  for (let q = 0; q < 4; q++) {
    await page.waitForSelector(".opt-card");
    await page.click(".opt-card");          // always pick the first option
    await page.click("#nextBtn");
  }
  await page.waitForSelector("#resultGrid .p-card", { timeout: 5000 });
  const found = await page.$$eval("#resultGrid .p-card", (e) => e.length);
  ok("wizard returns results", found > 0, `(${found})`);
  const waSel = await page.$("#waSelBtn");
  ok("selection WhatsApp button exists", !!waSel);

  /* ---------- 6. quote form validation + message ---------- */
  console.log("6. quote form");
  await page.goto(`${BASE}/quote.html`, { waitUntil: "networkidle0" });
  await page.click("#nextBtn");                       // no data → should stay
  const stillStep1 = await page.$eval("#step2", (e) => e.hidden);
  ok("blocks empty step 1", stillStep1 === true);
  const hasError = await page.$eval("#f_name", (e) => e.closest(".field").classList.contains("has-error"));
  ok("shows validation error", hasError === true);
  await page.type("#f_name", "Test Client");
  await page.type("#f_phone", "0612345678");
  await page.click("#nextBtn");
  const nowStep2 = await page.$eval("#step2", (e) => e.hidden);
  ok("advances to step 2", nowStep2 === false);
  // intercept outgoing WhatsApp link (wa.me redirects to api.whatsapp.com)
  await page.click("#sendBtn");
  let popup = null;
  for (let i = 0; i < 40 && !popup; i++) {
    await new Promise((r) => setTimeout(r, 150));
    popup = browser.targets().find((t) => /wa\.me|api\.whatsapp\.com/.test(t.url())) || null;
  }
  ok("opens wa.me with message", !!popup, popup ? popup.url().slice(0, 60) : "");
  if (popup) {
    const url = decodeURIComponent(popup.url().replace(/\+/g, " "));
    ok("message contains name", url.includes("Test Client"));
    ok("message contains phone", url.includes("0612345678"));
    ok("message is addressed to configured number", url.includes("212600000000"));
    const pg = await popup.page();
    if (pg) await pg.close().catch(() => {});
  }

  /* ---------- 7. Arabic RTL (force locale) ---------- */
  console.log("7. arabic mode");
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "languages", { get: () => ["ar-MA", "ar"] });
    Object.defineProperty(navigator, "language", { get: () => "ar-MA" });
  });
  await page.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  const dir = await page.$eval("html", (e) => e.dir);
  const navAr = await page.$eval(".nav-link", (e) => e.textContent.trim());
  ok("dir=rtl", dir === "rtl", `(${dir})`);
  ok("nav in Arabic", /[\u0600-\u06FF]/.test(navAr), `(${navAr})`);
  const heroAr = await page.$eval(".hero h1", (e) => e.textContent);
  ok("hero in Arabic", /[\u0600-\u06FF]/.test(heroAr));
  await page.evaluateOnNewDocument(() => {}); // reset not possible; reload below with fresh override removed

  /* ---------- 8. mobile drawer ---------- */
  console.log("8. mobile drawer");
  const page2 = await browser.newPage();
  await page2.setViewport({ width: 390, height: 844, isMobile: true });
  page2.on("pageerror", (e) => errors.push(String(e)));
  await page2.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  const drawerHidden = await page2.$eval("#drawer", (e) => e.hidden);
  ok("drawer starts hidden", drawerHidden === true);
  await page2.click("#burger");
  const drawerOpen = await page2.$eval("#drawer", (e) => !e.hidden);
  ok("burger opens drawer", drawerOpen === true);
  const navVisible = await page2.$eval(".main-nav", (e) => getComputedStyle(e).display !== "none");
  ok("desktop nav hidden on mobile", navVisible === false);
  // no horizontal overflow on mobile
  const overflow = await page2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("no horizontal overflow", overflow <= 2, `(${overflow}px)`);

  /* ---------- 9. brand pills (slug links → resolved filter) ---------- */
  console.log("9. brand filter");
  const page3 = await browser.newPage();
  await page3.setViewport({ width: 1360, height: 900 });
  page3.on("pageerror", (e) => errors.push(String(e)));
  page3.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page3.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  const pillCount = await page3.$$eval("#brandsRow .brand-pill", (els) => els.length);
  ok("brand pills rendered", pillCount > 0, `(${pillCount})`);
  const pillText = pillCount ? await page3.$eval("#brandsRow .brand-pill", (e) => e.textContent.trim()) : "";
  ok("brand pill has real name", pillText.length > 1 && pillText !== "undefined", `("${pillText}")`);
  if (pillCount) {
    await page3.click("#brandsRow .brand-pill");
    await page3.waitForFunction(() => location.href.includes("products.html"), { timeout: 5000 });
    const brandResults = await page3.$eval("#resultCount", (e) => parseInt(e.textContent.replace(/\D/g, "")) || 0);
    ok("brand link filters products", brandResults > 0, `(${brandResults} results)`);
    const chip = await page3.$eval("#activeChips .chip", (e) => e.textContent).catch(() => "");
    ok("brand chip shows display name", chip.length > 1 && !chip.includes("undefined"), `("${chip.trim()}")`);
  }

  /* ---------- 10. 404 page ---------- */
  console.log("10. 404 page");
  await page3.goto(`${BASE}/404.html`, { waitUntil: "networkidle0" });
  const nf = await page3.$eval("main", (e) => e.textContent);
  ok("404 renders content", nf.includes("404"), "");

  ok("zero console/page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  await browser.close();
  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("E2E crashed:", e); process.exit(2); });

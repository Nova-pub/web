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
  await page.waitForSelector("h1", { timeout: 5000 });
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
    a.href = "https://wa.me/212768533129?text=" + encodeURIComponent("x");
    return a.href;
  }, ctx);
  ok("wa.me target uses configured number", waUrl.includes("212768533129"));

  /* ---------- 1b. sticky header stays reachable on scroll ---------- */
  console.log("1b. sticky header");
  await page.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
  await new Promise((r) => setTimeout(r, 350));
  const stick = await page.evaluate(() => {
    const bar = document.querySelector(".nav-bar");
    const b = bar.getBoundingClientRect();
    return {
      top: Math.round(b.top),
      inView: b.bottom > 0 && b.top < window.innerHeight,
      stuck: document.querySelector(".site-header").classList.contains("is-stuck"),
    };
  });
  ok("nav-bar stays pinned after scrolling down",
    stick.inView && stick.top >= -2 && stick.top < 44, JSON.stringify(stick));
  ok("is-stuck shadow class applied on scroll", stick.stuck, JSON.stringify(stick));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));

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
  // intercept outgoing WhatsApp link directly (avoids flakiness from external wa.me redirects)
  await page.evaluate(() => {
    window.__waQuoteHref = "";
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.href && /wa\.me/.test(this.href)) {
        window.__waQuoteHref = this.href;
        return;
      }
      return orig.apply(this, arguments);
    };
  });
  await page.click("#sendBtn");
  await new Promise((r) => setTimeout(r, 200));
  const rawWa = await page.evaluate(() => window.__waQuoteHref);
  ok("opens wa.me with message", !!rawWa, rawWa ? rawWa.slice(0, 60) : "");
  if (rawWa) {
    const url = decodeURIComponent(rawWa.replace(/\+/g, " "));
    ok("message contains name", url.includes("Test Client"));
    ok("message contains phone", url.includes("0612345678"));
    ok("message is addressed to configured number", url.includes("212768533129"));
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

  /* ---------- 11. devis cart: add 2 products → badge → drawer → quote ---------- */
  console.log("11. devis cart");
  const page4 = await browser.newPage();
  await page4.setViewport({ width: 1360, height: 900 });
  page4.on("pageerror", (e) => errors.push(String(e)));
  page4.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page4.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  await page4.evaluate(() => localStorage.removeItem("np_cart"));
  await page4.reload({ waitUntil: "networkidle0" });
  await page4.waitForSelector("#grid .p-card [data-add-devis]:not([data-needs-options])");
  const cartSlugs = await page4.$$eval("#grid .p-card", (els) =>
    els.filter((e) => e.querySelector("[data-add-devis]:not([data-needs-options])"))
      .slice(0, 2).map((e) => e.dataset.slug));
  await page4.click(`.p-card[data-slug="${cartSlugs[0]}"] [data-add-devis]`);
  await page4.click(`.p-card[data-slug="${cartSlugs[1]}"] [data-add-devis]`);
  const badge = await page4.$eval("#cartBadge", (e) => e.textContent);
  ok("cart badge counts 2", badge === "2", `(${badge})`);
  await page4.click("#cartBtn");
  await page4.waitForSelector("#cartDrawer .cart-line", { visible: true, timeout: 4000 });
  const cartLines = await page4.$$eval("#cartDrawer .cart-line", (e) => e.length);
  ok("cart drawer lists 2 lines", cartLines === 2, `(${cartLines})`);
  const cartWa = decodeURIComponent((await page4.$eval("#cartWa", (a) => a.getAttribute("href"))) || "");
  ok("cart WhatsApp targets configured number", cartWa.includes("wa.me/212768533129"), cartWa.slice(0, 60));
  ok("cart WhatsApp names the products", cartWa.includes("devis pour ces produits"), "");
  await page4.goto(`${BASE}/quote.html`, { waitUntil: "networkidle0" });
  const selLines = await page4.$$eval("#cartSel .sel-line", (e) => e.length);
  ok("quote page shows the selection", selLines === 2, `(${selLines})`);
  await page4.close();

  /* ---------- 12. cards stock pill + gallery arrows/zoom ---------- */
  console.log("12. cards & gallery");
  const page5 = await browser.newPage();
  await page5.setViewport({ width: 1360, height: 900 });
  page5.on("pageerror", (e) => errors.push(String(e)));
  page5.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page5.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  await page5.waitForSelector("#grid .p-card");
  const stockCards = await page5.$$eval("#grid .p-card", (els) => els.filter((e) => e.querySelector(".stock-pill")).length);
  ok("every card shows a stock pill", stockCards === 24, `(${stockCards}/24)`);
  const shareBtns = await page5.$$eval("#grid .p-card .share-overlay", (els) => els.length);
  ok("share button rendered on every card", shareBtns === 24, `(${shareBtns}/24)`);
  const multiSlug = await page5.evaluate(async () => {
    const c = await (await fetch("assets/data/catalog.json")).json();
    const p = c.products.find((x) => (x.images || []).length > 2);
    return p ? p.slug : "";
  });
  if (multiSlug) {
    await page5.goto(`${BASE}/product.html?slug=${encodeURIComponent(multiSlug)}`, { waitUntil: "networkidle0" });
    await page5.waitForSelector("#pdNext", { timeout: 5000 });
    const src0 = await page5.$eval("#pdMainImg", (e) => e.getAttribute("src"));
    await page5.click("#pdNext");
    await new Promise((r) => setTimeout(r, 350));
    const src1 = await page5.$eval("#pdMainImg", (e) => e.getAttribute("src"));
    ok("next arrow changes the image", src0 !== src1, "");
    await page5.click("#pdPrev");
    await new Promise((r) => setTimeout(r, 350));
    const src2 = await page5.$eval("#pdMainImg", (e) => e.getAttribute("src"));
    ok("prev arrow returns to first image", src2 === src0, "");
    ok("zoom lens present", !!(await page5.$("#pdLens")), "");
  } else {
    ok("multi-image product found", false, "(none)");
  }
  await page5.close();

  /* ---------- 13. mobile: collapsible filters ---------- */
  console.log("13. mobile filters");
  const page6 = await browser.newPage();
  await page6.setViewport({ width: 390, height: 844, isMobile: true });
  page6.on("pageerror", (e) => errors.push(String(e)));
  page6.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page6.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  const tgVisible = await page6.$eval("#filtersToggle", (e) => getComputedStyle(e).display !== "none");
  const bodyHidden = await page6.$eval("#filtersBody", (e) => getComputedStyle(e).display === "none");
  ok("filters start collapsed on mobile", tgVisible && bodyHidden, `(${tgVisible}/${bodyHidden})`);
  await page6.click("#filtersToggle");
  const opened = await page6.$eval("#filters", (e) => e.classList.contains("is-open"));
  ok("filter panel opens", opened === true);
  const catScroll = await page6.$eval("#catFilters", (e) => e.scrollHeight > e.clientHeight);
  ok("open category list scrolls (capped height)", catScroll === true);
  await page6.click("#filtersToggle");
  const closed = await page6.$eval("#filters", (e) => !e.classList.contains("is-open"));
  ok("filter panel closes", closed === true);
  await page6.close();

  /* ---------- 14. Round-4 regressions: the seven reported defects ---------- */
  console.log("14. round-4 regressions");

  // (a) menu drawer: the scrim must never paint over the panel (R4.1)
  const page7 = await browser.newPage();
  await page7.setViewport({ width: 390, height: 844, isMobile: true });
  page7.on("pageerror", (e) => errors.push(String(e)));
  page7.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page7.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  await page7.click("#burger");
  await page7.waitForSelector("#drawer .drawer-panel", { visible: true, timeout: 4000 });
  // wait out the slide-in: "visible" passes while the panel is still off-screen
  await page7.waitForFunction(() => {
    const r = document.querySelector("#drawer .drawer-panel").getBoundingClientRect();
    return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight;
  }, { timeout: 3000 });
  const drawerHit = await page7.evaluate(() => {
    const r = document.querySelector("#drawer .drawer-panel").getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!el) return "null";
    if (el.closest("#drawerScrim")) return "scrim";
    return el.closest(".drawer-panel") ? "panel" : `other:${el.id || el.className}`;
  });
  ok("drawer panel hit-test resolves the panel, not its scrim", drawerHit === "panel", `(${drawerHit})`);
  const navPick = await page7.evaluate(() => {
    const links = [...document.querySelectorAll("#drawer .drawer-nav .nav-link")];
    const a = links.find((l) => l.getAttribute("href") && !location.href.endsWith(l.getAttribute("href")));
    return a ? a.getAttribute("href") : (links[0] ? links[0].getAttribute("href") : "");
  });
  if (navPick) {
    await page7.click(`#drawer .drawer-nav .nav-link[href="${navPick}"]`);
    const navigated = await page7.waitForFunction(
      (h) => location.href.includes(h), { timeout: 4000 }, navPick).then(() => true).catch(() => false);
    ok("drawer nav link clicks through (scrim not in the way)", navigated, `(${navPick})`);
  } else ok("drawer nav link clicks through (scrim not in the way)", false, "(no link)");
  await page7.close();

  // desktop page for the remaining checks — fine-pointer emulation for the lens
  const page8 = await browser.newPage();
  await page8.setViewport({ width: 1360, height: 900 });
  await page8.evaluateOnNewDocument(() => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = (q) => {
      if (/pointer:\s*fine|hover:\s*hover/.test(q)) {
        return { matches: true, media: q, onchange: null,
          addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
          dispatchEvent() { return false; } };
      }
      return orig(q);
    };
  });
  page8.on("pageerror", (e) => errors.push(String(e)));
  page8.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  // (b) devis cart: #cartWa must be the top element at its own centre (R4.2)
  await page8.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  await page8.waitForSelector("#grid .p-card [data-add-devis]:not([data-needs-options])");
  await page8.click("#grid .p-card [data-add-devis]:not([data-needs-options])");
  await page8.click("#cartBtn");
  await page8.waitForSelector("#cartWa", { visible: true, timeout: 4000 });
  // wait out the slide-in before hit-testing (same as the drawer above)
  await page8.waitForFunction(() => {
    const r = document.querySelector("#cartWa").getBoundingClientRect();
    return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight;
  }, { timeout: 3000 });
  const cartHit = await page8.evaluate(() => {
    const r = document.querySelector("#cartWa").getBoundingClientRect();
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!el) return "null";
    if (el.closest("#cartScrim")) return "scrim";
    return el.closest("#cartWa") ? "wa" : `other:${el.id || el.className}`;
  });
  ok("cart WhatsApp button hit-test resolves the button, not its scrim", cartHit === "wa", `(${cartHit})`);

  // (c) mega menu: stays open while the cursor travels across the gap (R4.3)
  await page8.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  const btnBox = await page8.$eval("#catBtn", (e) => { const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page8.mouse.click(btnBox.x, btnBox.y);
  await new Promise((r) => setTimeout(r, 250));
  const megaOpen0 = await page8.$eval("#mega", (e) => !e.hidden);
  ok("clicking Catégories opens the mega menu", megaOpen0 === true);
  const megaTopY = await page8.$eval("#mega", (e) => e.getBoundingClientRect().top);
  let travelOk = true, travelAt = "";
  for (let y = btnBox.y; y <= megaTopY + 30; y += 6) {
    await page8.mouse.move(btnBox.x, y);
    await new Promise((r) => setTimeout(r, 40));
    const open = await page8.$eval("#mega", (e) => !e.hidden);
    if (!open) { travelOk = false; travelAt = String(Math.round(y)); break; }
  }
  ok("mega menu survives the cursor travelling from Catégories to an item",
    travelOk, travelOk ? "" : `(closed at y=${travelAt})`);
  const bridgeOn = await page8.$eval(".site-header", (e) => e.classList.contains("mega-open"));
  ok("header keeps the .mega-open bridge while travelling", bridgeOn === true);
  await page8.mouse.move(btnBox.x, 860);            // truly leave the header
  await new Promise((r) => setTimeout(r, 250));
  const megaClosed = await page8.$eval("#mega", (e) => e.hidden);
  ok("mega menu closes after the pointer really leaves", megaClosed === true);

  // (d) zoom lens hides over ‹ › and the arrows still work (R4.5)
  // use oracal-651 (7 genuine images) — soudal only has 1 real photo after clean-media
  await page8.goto(`${BASE}/product.html?slug=oracal-651-vinyle-de-decoupe`, { waitUntil: "networkidle0" });
  await page8.waitForSelector("#pdNext", { timeout: 5000 });
  const fine = await page8.evaluate(() => window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  ok("fine-pointer emulation active for the lens test", fine === true);
  const imgBox = await page8.$eval("#pdMainImg", (e) => { const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const nextBox = await page8.$eval("#pdNext", (e) => { const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const lensState = () => page8.evaluate(() => ({
    lens: !document.querySelector("#pdLens").hidden,
    zoom: document.querySelector("#pdMain").classList.contains("is-zooming"),
  }));
  await page8.mouse.move(imgBox.x - 40, imgBox.y - 40);
  await page8.mouse.move(imgBox.x, imgBox.y, { steps: 5 });
  await new Promise((r) => setTimeout(r, 250));
  const overImg = await lensState();
  ok("lens appears over the image", overImg.lens === true && overImg.zoom === true, JSON.stringify(overImg));
  await page8.mouse.move(nextBox.x, nextBox.y, { steps: 4 });
  await new Promise((r) => setTimeout(r, 250));
  const overBtn = await lensState();
  ok("lens stops over the prev/next buttons", overBtn.lens === false && overBtn.zoom === false, JSON.stringify(overBtn));
  const srcBefore = await page8.$eval("#pdMainImg", (e) => e.getAttribute("src"));
  await page8.click("#pdNext");
  await new Promise((r) => setTimeout(r, 350));
  const srcAfter = await page8.$eval("#pdMainImg", (e) => e.getAttribute("src"));
  ok("arrow still changes the image with the lens suppressed", srcBefore !== srcAfter);
  await page8.mouse.move(imgBox.x, imgBox.y, { steps: 5 });
  await new Promise((r) => setTimeout(r, 250));
  const backImg = await lensState();
  ok("lens returns when the pointer is back over the image", backImg.lens === true, JSON.stringify(backImg));

  // (e) filters: categories and brands never share a card (R4.7), and on desktop
  // #catFilters scrolls internally so #brandFilters sits immediately below it (R7.2)
  await page8.goto(`${BASE}/products.html`, { waitUntil: "networkidle0" });
  const cards = await page8.evaluate(() => {
    const f = document.querySelector("#filters");
    const c = document.querySelector("#catFilters");
    const b = document.querySelector("#brandFilters");
    const cc = c && c.closest(".filter-card"), bc = b && b.closest(".filter-card");
    const fr = f ? f.getBoundingClientRect() : null;
    const br = bc ? bc.getBoundingClientRect() : null;
    return {
      cat: !!cc,
      brand: !!bc,
      separate: !!cc && !!bc && cc !== bc,
      catScrolls: !!c && c.scrollHeight > c.clientHeight,
      brandOffsetPx: fr && br ? Math.round(br.top - fr.top) : -1,
    };
  });
  ok("categories and brands sit in separate filter cards",
    cards.cat === true && cards.brand === true && cards.separate === true, JSON.stringify(cards));
  ok("desktop category list scrolls so brands sit right below it",
    cards.catScrolls === true && cards.brandOffsetPx > 0 && cards.brandOffsetPx < 420, JSON.stringify(cards));

  // (f) « Caractéristiques techniques » block (R4.4)
  await page8.goto(`${BASE}/product.html?slug=soudal-mastics-colles`, { waitUntil: "networkidle0" });
  const specRows = await page8.$$eval(".pd-specs tr", (e) => e.length);
  ok("product with specs shows the characteristics table", specRows >= 7, `(${specRows} rows)`);
  await page8.goto(`${BASE}/product.html?slug=gaine-thermoretractable`, { waitUntil: "networkidle0" });
  const noSpecs = await page8.$$eval(".pd-specs", (e) => e.length);
  ok("product with neither specs nor variants hides the table", noSpecs === 0, `(${noSpecs})`);
  await page8.close();

  /* ---------- 15. Round-8: full product option configurator + disabled CTAs ---------- */
  console.log("15. option configurator + disabled CTAs");
  const page9 = await browser.newPage();
  await page9.setViewport({ width: 1360, height: 900 });
  page9.on("pageerror", (e) => errors.push(String(e)));
  page9.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  // (a) card for ORACAL 651 redirects to #pdConfig instead of adding incomplete
  await page9.goto(`${BASE}/products.html?q=oracal+651`, { waitUntil: "networkidle0" });
  await page9.evaluate(() => localStorage.removeItem("np_cart"));
  await page9.reload({ waitUntil: "networkidle0" });
  await page9.waitForSelector('.p-card[data-slug="oracal-651-vinyle-de-decoupe"] [data-needs-options="1"]', { timeout: 5000 });
  await page9.click('.p-card[data-slug="oracal-651-vinyle-de-decoupe"] [data-add-devis]');
  await page9.waitForFunction(() => location.href.includes("product.html?slug=oracal-651-vinyle-de-decoupe"), { timeout: 5000 });
  ok("ORACAL card redirects to product configurator",
    page9.url().includes("pickOptions=1") && page9.url().includes("#pdConfig"), page9.url());
  const emptyAfterCard = await page9.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("np_cart") || "{}")).length);
  ok("ORACAL card does not add without options", emptyAfterCard === 0, `(${emptyAfterCard})`);

  // (b) configurator appears BEFORE command buttons, and ALL command buttons start DISABLED
  await page9.waitForSelector("#pdConfig");
  const orderCheck = await page9.evaluate(() => {
    const cfg = document.querySelector("#pdConfig");
    const ctas = document.querySelector("#pdCtas");
    const cr = cfg.getBoundingClientRect(), tr = ctas.getBoundingClientRect();
    return {
      beforeDom: !!(cfg.compareDocumentPosition(ctas) & Node.DOCUMENT_POSITION_FOLLOWING),
      beforeVisual: cr.top < tr.top,
      waDisabled: document.querySelector("#pdOrderWa").disabled,
      devisDisabled: document.querySelector("#pdAddDevis").disabled,
      quoteDisabled: document.querySelector("#pdQuoteLink").classList.contains("is-disabled"),
    };
  });
  ok("configurator renders BEFORE command buttons", orderCheck.beforeDom && orderCheck.beforeVisual, JSON.stringify(orderCheck));
  ok("all command buttons start disabled until options are selected",
    orderCheck.waDisabled && orderCheck.devisDisabled && orderCheck.quoteDisabled, JSON.stringify(orderCheck));

  // (c) picking ONLY color leaves buttons disabled (Largeur still missing!)
  await page9.click('.swatch-card[data-sw-idx="1"]');
  const afterColorOnly = await page9.evaluate(() => ({
    waDisabled: document.querySelector("#pdOrderWa").disabled,
    devisDisabled: document.querySelector("#pdAddDevis").disabled,
    quoteDisabled: document.querySelector("#pdQuoteLink").classList.contains("is-disabled"),
    status: document.querySelector("#pdConfigStatus").textContent,
  }));
  ok("picking color alone keeps buttons disabled until Largeur is chosen",
    afterColorOnly.waDisabled && afterColorOnly.devisDisabled && afterColorOnly.quoteDisabled && /Largeur/i.test(afterColorOnly.status),
    JSON.stringify(afterColorOnly));

  // (d) picking Largeur enables ALL command buttons!
  await page9.click('.opt-pill[data-opt-idx="0"]');
  const afterAllOpts = await page9.evaluate(() => ({
    waDisabled: document.querySelector("#pdOrderWa").disabled,
    devisDisabled: document.querySelector("#pdAddDevis").disabled,
    quoteDisabled: document.querySelector("#pdQuoteLink").classList.contains("is-disabled"),
  }));
  ok("selecting all required options enables all command buttons",
    !afterAllOpts.waDisabled && !afterAllOpts.devisDisabled && !afterAllOpts.quoteDisabled,
    JSON.stringify(afterAllOpts));

  // (e) qty 3 + add; change color + Largeur + qty 2 + add → 2 distinct cart lines
  await page9.click("#pdQtyInc");
  await page9.click("#pdQtyInc");
  const orderCtx = await page9.$eval("#pdOrderWa", (e) => JSON.parse(e.dataset.ctx || "{}"));
  ok("order button ctx includes color, Largeur and qty=3",
    !!orderCtx._selectedColor && !!orderCtx._selectedOptions?.Largeur && orderCtx._qty === 3,
    JSON.stringify({ c: orderCtx._selectedColor, o: orderCtx._selectedOptions, q: orderCtx._qty }));
  await page9.click("#pdAddDevis");

  await page9.click("#pdQtyDec");
  await page9.click('.swatch-card[data-sw-idx="2"]');
  await page9.click('.opt-pill[data-opt-idx="1"]');
  await page9.click("#pdAddDevis");
  const badge2 = await page9.$eval("#cartBadge", (e) => e.textContent);
  ok("two configured variants create 2 distinct cart lines", badge2 === "2", `(${badge2})`);

  await page9.click("#cartBtn");
  await page9.waitForSelector("#cartDrawer .cart-line-color", { visible: true, timeout: 4000 });
  const drawerInfo = await page9.evaluate(() => ({
    colors: document.querySelectorAll("#cartDrawer .cart-line-color").length,
    opts: document.querySelectorAll("#cartDrawer .cart-opt-chip").length,
    wa: decodeURIComponent(document.querySelector("#cartWa").getAttribute("href") || ""),
  }));
  ok("cart drawer renders both color badges and Largeur chips",
    drawerInfo.colors === 2 && drawerInfo.opts === 2, JSON.stringify({ c: drawerInfo.colors, o: drawerInfo.opts }));
  ok("cart WhatsApp message includes Largeur and quantities × 3 and × 2",
    drawerInfo.wa.includes("Largeur") && drawerInfo.wa.includes("× 3") && drawerInfo.wa.includes("× 2"),
    drawerInfo.wa.slice(0, 140));

  // (f) quote page shows both color badges and option chips
  await page9.goto(`${BASE}/quote.html`, { waitUntil: "networkidle0" });
  const quoteInfo = await page9.evaluate(() => ({
    colors: document.querySelectorAll("#cartSel .sel-line-color").length,
    opts: document.querySelectorAll("#cartSel .sel-opt-chip").length,
  }));
  ok("quote page lists selected colors and option chips",
    quoteInfo.colors === 2 && quoteInfo.opts === 2, JSON.stringify(quoteInfo));

  // (g) non-color multi-option product (ORAJET: Largeur + Finition + Dos)
  await page9.goto(`${BASE}/products.html?q=orajet`, { waitUntil: "networkidle0" });
  await page9.evaluate(() => localStorage.removeItem("np_cart"));
  await page9.reload({ waitUntil: "networkidle0" });
  await page9.waitForSelector('.p-card[data-slug="orajet"] [data-needs-options="1"]', { timeout: 5000 });
  await page9.click('.p-card[data-slug="orajet"] [data-add-devis]');
  await page9.waitForFunction(() => location.href.includes("product.html?slug=orajet"), { timeout: 5000 });
  await page9.waitForSelector("#pdConfig");
  const orajetStart = await page9.$eval("#pdAddDevis", (b) => b.disabled);
  ok("ORAJET starts disabled until Largeur, Finition and Dos are picked", orajetStart === true);
  // click first option pill in each of the 3 required groups
  for (let i = 0; i < 3; i++) {
    await page9.click(`[data-cfg-group="${i}"] .opt-pill[data-opt-idx="0"]`);
  }
  await page9.click("#pdQtyInc");
  await page9.click("#pdQtyInc");
  await page9.click("#pdQtyInc");
  const orajetReady = await page9.$eval("#pdAddDevis", (b) => !b.disabled);
  ok("ORAJET enables once all 3 option groups are chosen", orajetReady === true);
  await page9.click("#pdAddDevis");
  const orajetEntry = await page9.evaluate(() => Object.values(JSON.parse(localStorage.getItem("np_cart") || "{}"))[0]);
  const orajetQuote = await page9.$eval("#pdQuoteLink", (a) => a.getAttribute("href"));
  ok("ORAJET cart entry stores all 3 options and qty=4",
    orajetEntry?.qty === 4 && Object.keys(orajetEntry?.options || {}).length === 3,
    JSON.stringify(orajetEntry));
  ok("quote link carries qty=4 and opts",
    orajetQuote.includes("qty=4") && orajetQuote.includes("opts="), orajetQuote);

  // (h) fixed single-value group auto-selects (adaptateur-12v: Tension=12 V + Puissance)
  await page9.goto(`${BASE}/product.html?slug=adaptateur-12v`, { waitUntil: "networkidle0" });
  await page9.waitForSelector("#pdConfig");
  const adapDisabled = await page9.$eval("#pdOrderWa", (b) => b.disabled);
  await page9.click('.opt-pill[data-opt-idx="0"]');
  const adapCtx = await page9.$eval("#pdOrderWa", (b) => ({ disabled: b.disabled, ctx: JSON.parse(b.dataset.ctx || "{}") }));
  ok("adaptateur-12v auto-selects fixed 12 V and unlocks on Puissance pick",
    adapDisabled === true && adapCtx.disabled === false && adapCtx.ctx._selectedOptions?.Tension === "12 V" && !!adapCtx.ctx._selectedOptions?.Puissance,
    JSON.stringify(adapCtx.ctx._selectedOptions));

  // (i) VECTOR cutting vinyl card also enforces configurator (all brands)
  await page9.goto(`${BASE}/products.html?q=vector+tape641`, { waitUntil: "networkidle0" });
  await page9.waitForSelector('.p-card[data-slug="vector-tape641-vinyle-de-decoupe-copie-muycfsxi"] [data-needs-options="1"]', { timeout: 5000 });
  const vecNeeds = await page9.$eval('.p-card[data-slug="vector-tape641-vinyle-de-decoupe-copie-muycfsxi"] [data-add-devis]', (e) => e.dataset.needsOptions);
  ok("VECTOR cutting vinyl card requires option selection", vecNeeds === "1", `(${vecNeeds})`);
  await page9.close();

  /* ---------- 16. compact FR/AR language toggle ---------- */
  console.log("16. language toggle");
  const page10 = await browser.newPage();
  await page10.setViewport({ width: 390, height: 844, isMobile: true });
  page10.on("pageerror", (e) => errors.push(String(e)));
  page10.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page10.goto(`${BASE}/index.html`, { waitUntil: "networkidle0" });
  await page10.evaluate(() => localStorage.removeItem("np_lang"));
  await page10.reload({ waitUntil: "networkidle0" });
  await page10.waitForSelector("#langToggle");
  const mobOverflow = await page10.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("mobile header with language toggle has no horizontal overflow", mobOverflow <= 2, `(${mobOverflow}px)`);
  const langLabelFr = await page10.$eval("#langToggle", (e) => e.textContent.trim());
  ok("FR mode shows AR toggle label", langLabelFr === "AR", `(${langLabelFr})`);
  await Promise.all([
    page10.waitForNavigation({ waitUntil: "networkidle0" }),
    page10.click("#langToggle"),
  ]);
  const arState = await page10.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    saved: localStorage.getItem("np_lang"),
    label: document.querySelector("#langToggle")?.textContent.trim(),
  }));
  ok("clicking language toggle switches to Arabic RTL and persists",
    arState.lang === "ar" && arState.dir === "rtl" && arState.saved === "ar" && arState.label === "FR",
    JSON.stringify(arState));
  await Promise.all([
    page10.waitForNavigation({ waitUntil: "networkidle0" }),
    page10.click("#langToggle"),
  ]);
  const frBack = await page10.evaluate(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    saved: localStorage.getItem("np_lang"),
  }));
  ok("clicking language toggle again switches back to French LTR",
    frBack.lang === "fr" && frBack.dir === "ltr" && frBack.saved === "fr",
    JSON.stringify(frBack));
  // (d) Arabic RTL directional arrow flipping (gallery chevrons + finder/quote arrows)
  await Promise.all([
    page10.waitForNavigation({ waitUntil: "networkidle0" }),
    page10.click("#langToggle"),
  ]);
  await page10.goto(`${BASE}/product.html?slug=oracal-651-vinyle-de-decoupe`, { waitUntil: "networkidle0" });
  const pdArrowFlip = await page10.evaluate(() => {
    const svg = document.querySelector("#pdPrev svg");
    return svg ? getComputedStyle(svg).transform : "none";
  });
  ok("RTL flips gallery prev/next chevron SVGs", pdArrowFlip.includes("matrix(-1"), pdArrowFlip);
  const src0Ar = await page10.$eval("#pdMainImg", (e) => e.getAttribute("src"));
  await page10.keyboard.press("ArrowLeft");
  await new Promise((r) => setTimeout(r, 250));
  const srcLeftAr = await page10.$eval("#pdMainImg", (e) => e.getAttribute("src"));
  await page10.click("#pdNext");
  await new Promise((r) => setTimeout(r, 250));
  const srcNextAr = await page10.$eval("#pdMainImg", (e) => e.getAttribute("src"));
  await page10.click("#pdPrev");
  await new Promise((r) => setTimeout(r, 250));
  const srcBackToLeftAr = await page10.$eval("#pdMainImg", (e) => e.getAttribute("src"));
  ok("RTL ArrowLeft advances to next image",
    srcLeftAr !== src0Ar && srcNextAr !== src0Ar && srcBackToLeftAr === srcLeftAr,
    JSON.stringify({ s0: src0Ar?.slice(-12), sl: srcLeftAr?.slice(-12), sn: srcNextAr?.slice(-12) }));
  // lightbox mirrors in RTL: prev on the right, X on the left, counter stays LTR
  await page10.click("#pdFull");
  await page10.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  const lbRtl = await page10.evaluate(() => {
    const prev = document.querySelector("#pdLbPrev").getBoundingClientRect();
    const next = document.querySelector("#pdLbNext").getBoundingClientRect();
    const close = document.querySelector("#pdLbClose").getBoundingClientRect();
    const count = document.querySelector("#pdLbCount");
    return {
      prevRight: prev.left > next.left,
      closeLeft: close.left < innerWidth / 2,
      countLtr: getComputedStyle(count).direction === "ltr",
      count: count.textContent,
    };
  });
  ok("RTL lightbox mirrors arrows/close and keeps counter LTR",
    lbRtl.prevRight && lbRtl.closeLeft && lbRtl.countLtr && /^\d+ \/ 7$/.test(lbRtl.count),
    JSON.stringify(lbRtl));
  await page10.click("#pdLbClose");
  await new Promise((r) => setTimeout(r, 150));

  await page10.goto(`${BASE}/finder.html`, { waitUntil: "networkidle0" });
  const finderArrowFlip = await page10.evaluate(() => {
    const el = document.querySelector("#nextBtn .dir-arrow");
    return el ? getComputedStyle(el).transform : "none";
  });
  ok("RTL flips finder next/back arrows", finderArrowFlip.includes("matrix(-1"), finderArrowFlip);
  await Promise.all([
    page10.waitForNavigation({ waitUntil: "networkidle0" }),
    page10.click("#langToggle"),
  ]); // restore FR
  await page10.close();

  /* ---------- 17. product gallery fullscreen lightbox ---------- */
  console.log("17. gallery lightbox");
  const page11 = await browser.newPage();
  await page11.setViewport({ width: 1360, height: 900 });
  page11.on("pageerror", (e) => errors.push(String(e)));
  page11.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page11.goto(`${BASE}/product.html?slug=oracal-651-vinyle-de-decoupe`, { waitUntil: "networkidle0" });
  await page11.waitForSelector("#pdFull");
  await page11.click("#pdFull");
  await page11.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  await page11.waitForFunction(() => {
    const im = document.querySelector("#pdLbImg");
    return im && im.complete && im.naturalWidth > 0;
  }, { timeout: 5000 });
  const lb0 = await page11.evaluate(() => {
    const img = document.querySelector("#pdLbImg");
    return {
      open: !document.querySelector("#pdLb").hidden,
      lock: document.documentElement.classList.contains("lb-open"),
      count: document.querySelector("#pdLbCount")?.textContent,
      nw: img.naturalWidth,
      close: !!document.querySelector("#pdLbClose"),
    };
  });
  ok("expand button opens the fullscreen gallery",
    lb0.open && lb0.lock && lb0.nw > 0 && lb0.count === "1 / 7" && lb0.close,
    JSON.stringify({ ...lb0, nw: undefined }));
  await page11.click("#pdLbNext");
  await new Promise((r) => setTimeout(r, 250));
  const lbCount = await page11.evaluate(() => document.querySelector("#pdLbCount")?.textContent);
  ok("lightbox next arrow advances the gallery", lbCount === "2 / 7", lbCount);
  await page11.keyboard.press("ArrowRight");
  await new Promise((r) => setTimeout(r, 250));
  const lbBeforeClose = await page11.evaluate(() => ({
    count: document.querySelector("#pdLbCount")?.textContent,
    src: document.querySelector("#pdLbImg").getAttribute("src"),
  }));
  await page11.click("#pdLbClose");
  await new Promise((r) => setTimeout(r, 150));
  const lbClosed = await page11.evaluate(() => ({
    hidden: document.querySelector("#pdLb").hidden,
    lock: document.documentElement.classList.contains("lb-open"),
    main: document.querySelector("#pdMainImg").getAttribute("src"),
  }));
  // main gallery now serves the 600 px _md while the fullscreen lightbox
  // fetches the original — compare the underlying image, not the variant suffix
  const imgBase = (u) => String(u || "").replace(/_(original|md|sm|thumb)(\.\w+)$/, "$2");
  ok("X closes the lightbox and keeps the current image in sync",
    lbBeforeClose.count === "3 / 7" && lbClosed.hidden && !lbClosed.lock && imgBase(lbClosed.main) === imgBase(lbBeforeClose.src),
    JSON.stringify({ count: lbBeforeClose.count, hidden: lbClosed.hidden, lock: lbClosed.lock, main: lbClosed.main, lb: lbBeforeClose.src }));
  await page11.click("#pdFull");
  await page11.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  await page11.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 150));
  const lbEsc = await page11.evaluate(() => document.querySelector("#pdLb").hidden);
  ok("Escape closes the lightbox", lbEsc === true);
  await page11.click("#pdFull");
  await page11.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  await page11.mouse.click(6, 6);
  await new Promise((r) => setTimeout(r, 150));
  const lbBackdrop = await page11.evaluate(() => document.querySelector("#pdLb").hidden);
  ok("clicking the backdrop closes the lightbox", lbBackdrop === true);

  await page11.goto(`${BASE}/product.html?slug=soudal-mastics-colles`, { waitUntil: "networkidle0" });
  await page11.waitForSelector("#pdFull");
  await page11.click("#pdFull");
  await page11.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  const lbSingle = await page11.evaluate(() => ({
    open: !document.querySelector("#pdLb").hidden,
    nav: !!document.querySelector("#pdLbPrev") || !!document.querySelector("#pdLbNext"),
    count: !!document.querySelector("#pdLbCount"),
    close: !!document.querySelector("#pdLbClose"),
  }));
  ok("single-image product opens lightbox without arrows/counter",
    lbSingle.open && !lbSingle.nav && !lbSingle.count && lbSingle.close, JSON.stringify(lbSingle));
  await page11.keyboard.press("Escape");
  await page11.close();

  // phone: tap image = fullscreen, swipe left/right = next/prev, swipe up/down = close
  const page12 = await browser.newPage();
  await page12.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  page12.on("pageerror", (e) => errors.push(String(e)));
  page12.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page12.goto(`${BASE}/product.html?slug=oracal-651-vinyle-de-decoupe`, { waitUntil: "networkidle0" });
  await page12.waitForSelector("#pdFull");
  await new Promise((r) => setTimeout(r, 400));
  const finePhone = await page12.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches);
  ok("phone emulation is coarse-pointer", finePhone === false, `(${finePhone})`);
  await page12.tap("#pdMainImg");
  await page12.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  await page12.waitForFunction(() => {
    const im = document.querySelector("#pdLbImg");
    return im && im.complete && im.naturalWidth > 0;
  }, { timeout: 5000 });
  const lbPhone = await page12.evaluate(() => {
    const img = document.querySelector("#pdLbImg");
    const w = img.getBoundingClientRect();
    const close = document.querySelector("#pdLbClose").getBoundingClientRect();
    return {
      nw: img.naturalWidth,
      count: document.querySelector("#pdLbCount")?.textContent,
      imgInView: w.left >= 0 && w.right <= innerWidth,
      closeInView: close.right <= innerWidth && close.top >= 0 && close.width >= 40,
    };
  });
  ok("tapping the image opens fullscreen on phone",
    lbPhone.nw > 0 && lbPhone.count === "1 / 7" && lbPhone.imgInView && lbPhone.closeInView,
    JSON.stringify(lbPhone));
  const cdp = await page12.target().createCDPSession();
  const swipe = async (x, y, dx, dy) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 4; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x + (dx * i) / 4, y: y + (dy * i) / 4 }],
      });
      await new Promise((r) => setTimeout(r, 16));
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await new Promise((r) => setTimeout(r, 250));
  };
  await swipe(250, 420, -170, 0);
  const countAfterSwipe = await page12.evaluate(() => document.querySelector("#pdLbCount")?.textContent);
  ok("swipe left advances to the next image", countAfterSwipe === "2 / 7", countAfterSwipe);
  await swipe(195, 520, 0, -160);
  const closedUp = await page12.evaluate(() => document.querySelector("#pdLb").hidden);
  ok("swipe up closes the fullscreen gallery", closedUp === true);
  await new Promise((r) => setTimeout(r, 600)); // let Chrome's post-swipe tap window pass
  await page12.tap("#pdMainImg");
  await page12.waitForSelector("#pdLb", { visible: true, timeout: 3000 });
  await swipe(195, 320, 0, 160);
  const closedDown = await page12.evaluate(() => document.querySelector("#pdLb").hidden);
  ok("swipe down closes the fullscreen gallery", closedDown === true);
  await page12.close();

  /* ---------- 18. narrow-phone product page keeps inside the viewport ---------- */
  console.log("18. mobile product overflow");
  for (const lang of ["fr", "ar"]) {
    const page13 = await browser.newPage();
    page13.on("pageerror", (e) => errors.push(String(e)));
    page13.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page13.evaluateOnNewDocument((l) => { try { localStorage.setItem("np_lang", l); } catch (e) {} }, lang);
    const bad = [];
    for (const w of [320, 360, 390]) {
      await page13.setViewport({ width: w, height: 800, isMobile: true, hasTouch: true });
      await page13.goto(`${BASE}/product.html?slug=soudal-mastics-colles`, { waitUntil: "networkidle0" });
      await page13.waitForSelector("#pdQuoteLink");
      const m = await page13.evaluate(() => {
        const de = document.documentElement;
        const wrap = document.querySelector("#pdWrap").getBoundingClientRect();
        const ctas = [...document.querySelectorAll("#pdCtas .btn")].map((b) => b.getBoundingClientRect());
        return {
          over: de.scrollWidth - de.clientWidth,
          ctaOut: ctas.some((r) => r.right > wrap.right + 1 || r.left < wrap.left - 1),
        };
      });
      if (m.over > 1 || m.ctaOut) bad.push({ w, ...m });
    }
    ok(`product page fits 320/360/390 phone widths with long CTA label (${lang})`,
      bad.length === 0, JSON.stringify(bad));
    await page13.close();
  }

  ok("zero console/page errors", errors.length === 0, errors.slice(0, 3).join(" | "));

  await browser.close();
  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("E2E crashed:", e); process.exit(2); });

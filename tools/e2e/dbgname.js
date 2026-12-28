const puppeteer = require("puppeteer-core");
(async () => {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu"] });
  const page = await browser.newPage();
  await page.goto("http://localhost:8899/quote.html", { waitUntil: "networkidle0" });
  await page.type("#f_name", "Test Client");
  await page.type("#f_phone", "0612345678");
  await page.click("#nextBtn");
  await page.click("#sendBtn");
  let url = "";
  for (let i = 0; i < 40 && !url; i++) {
    await new Promise(r => setTimeout(r, 150));
    const t = browser.targets().find(t => /wa\.me|api\.whatsapp\.com/.test(t.url()));
    if (t) url = t.url();
  }
  const decoded = decodeURIComponent(url);
  console.log("RAW contains 'Test%20Client':", url.includes("Test%20Client"));
  console.log("RAW contains 'Test+Client':", url.includes("Test+Client"));
  console.log("DEC contains 'Test Client':", decoded.includes("Test Client"));
  console.log("DEC contains 'Test+Client':", decoded.includes("Test+Client"));
  const text = (url.split("text=")[1] || "").slice(0, 200);
  console.log("text param head:", text);
  await browser.close();
})();

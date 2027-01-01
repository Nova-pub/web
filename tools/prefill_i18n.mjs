#!/usr/bin/env node
/* prefill_i18n.mjs — bake the French default copy into static HTML.
 *
 * The pages ship empty [data-i18n] placeholders filled at runtime by app.js.
 * That made LCP wait for the whole module graph: baking the FR strings into
 * the HTML lets the browser paint immediately; app.js still applies the
 * active locale (FR or AR) on boot.
 *
 * Run after editing HTML or i18n.js:  node tools/prefill_i18n.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const i18nSrc = fs.readFileSync(path.join(ROOT, "assets/js/i18n.js"), "utf8");
const marker = "const STR = {";
const start = i18nSrc.indexOf(marker);
if (start === -1) throw new Error("STR table not found in i18n.js");
let i = i18nSrc.indexOf("{", start);
let depth = 0, end = -1, inStr = null, esc = false;
for (; i < i18nSrc.length; i++) {
  const c = i18nSrc[i];
  if (inStr) {
    if (esc) esc = false;
    else if (c === "\\") esc = true;
    else if (c === inStr) inStr = null;
    continue;
  }
  if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
  if (c === "{") depth++;
  else if (c === "}") { depth--; if (depth === 0) { end = i + 1; break; } }
}
if (end === -1) throw new Error("STR table did not terminate");
const literal = i18nSrc.slice(i18nSrc.indexOf("{", start), end);
const STR = Function(`return (${literal});`)();

const escHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fr = (key) => {
  const row = STR[key];
  if (!row) return null;
  return String(row[0]).replaceAll("@BRAND@", "NOVAPUB");
};

let pages = 0, keys = 0, unknown = new Set();
for (const file of fs.readdirSync(ROOT)) {
  if (!file.endsWith(".html")) continue;
  const full = path.join(ROOT, file);
  let html = fs.readFileSync(full, "utf8");
  const before = html;

  html = html.replace(/<([a-zA-Z][\w-]*)\b([^>]*\bdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g,
    (m, tag, attrs, key, inner) => {
      if (inner.includes("<")) return m; // keep nested icon/markup untouched
      const text = fr(key);
      if (text == null) { unknown.add(key); return m; }
      keys++;
      return `<${tag}${attrs}>${escHtml(text)}</${tag}>`;
    });
  if (html !== before) { fs.writeFileSync(full, html, "utf8"); pages++; }
}
console.log(`prefill_i18n: ${pages} page(s), ${keys} string(s) baked${unknown.size ? `, unknown keys: ${[...unknown].join(", ")}` : ""}`);

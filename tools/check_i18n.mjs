/* check_i18n.mjs — lint: every data-i18n / t("…") key used anywhere in
   the site must exist in the FR and AR dictionaries, with both strings
   non-empty. Run:  node tools/check_i18n.mjs   (exit 1 = problems)     */
import fs from "node:fs";
import path from "node:path";
import { t, LOCALE } from "../assets/js/i18n.js";

const ROOT = new URL("..", import.meta.url).pathname;
const used = new Set();

// HTML: data-i18n="key"
for (const f of fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"))) {
  const html = fs.readFileSync(path.join(ROOT, f), "utf8");
  for (const m of html.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
}

// JS: t("key") / t('key') and setAttribute("data-i18n", "key")
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".js")) {
      const js = fs.readFileSync(p, "utf8");
      for (const m of js.matchAll(/\bt\(\s*"([^"]+)"/g)) used.add(m[1]);
      for (const m of js.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(m[1]);
      for (const m of js.matchAll(/data-i18n["',\s]+["']([A-Za-z0-9_.]+)["']/g)) used.add(m[1]);
    }
  }
};
walk(path.join(ROOT, "assets/js"));

const problems = [];
for (const key of [...used].sort()) {
  LOCALE.current = "fr";
  const fr = t(key);
  LOCALE.current = "ar";
  const ar = t(key);
  if (fr === key) problems.push(`missing FR: ${key}`);
  else if (ar === key) problems.push(`missing AR: ${key}`);
  else {
    if (!fr.trim()) problems.push(`empty FR: ${key}`);
    if (!ar.trim()) problems.push(`empty AR: ${key}`);
  }
}
LOCALE.current = "fr";

console.log(`checked ${used.size} keys`);
if (problems.length) {
  console.log(`PROBLEMS (${problems.length}):`);
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log("all keys present in FR + AR ✓");

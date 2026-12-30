#!/usr/bin/env bash
# ============================================================
# set_site_url.sh — point every absolute URL on the site at your
# real address (canonical, Open Graph, JSON-LD, robots, sitemap,
# config.js).  Run ONCE after GitHub Pages is live:
#
#   bash tools/set_site_url.sh https://YOUR-USERNAME.github.io/YOUR-REPO
#
# Keep no trailing slash. Safe to re-run.
# ============================================================
set -euo pipefail

NEW="${1:-}"
[ -n "$NEW" ] || { echo "usage: bash tools/set_site_url.sh https://user.github.io/repo"; exit 1; }
NEW="${NEW%/}"

OLD="https://YOUR-USERNAME.github.io/YOUR-REPO"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FILES=(*.html robots.txt sitemap.xml assets/js/config.js tools/sync_catalog.py tools/seo_head.py)

n=0
for f in "${FILES[@]}"; do
  [ -f "$ROOT/$f" ] || continue
  if grep -q "$OLD" "$ROOT/$f"; then
    sed -i "s|$OLD|$NEW|g" "$ROOT/$f"
    echo "  ✓ $f"
    n=$((n+1))
  fi
done

echo "$n file(s) rewritten → $NEW"
echo "Next: commit, push, then submit $NEW/sitemap.xml in Google Search Console."

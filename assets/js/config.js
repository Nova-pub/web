/* ============================================================
   config.js — THE ONLY FILE YOU EDIT
   ------------------------------------------------------------
   1. WHATSAPP  : your number, digits only, country code first
                  (Morocco: 212 + operator + number, no "+")
   2. BRAND     : your brand shown in header/title/footer/logo
   3. SITE_URL  : your live URL (set once after GitHub Pages is up;
                  also run:  bash tools/set_site_url.sh https://…)
   Swap these values and the whole site follows.
   ============================================================ */

export const CONFIG = {
  /* ---------- YOUR WhatsApp (every CTA lands here) ---------- */
  WHATSAPP: "212768533129",              // ← your real number
  WHATSAPP_DISPLAY: "+212 768 533 129",  // ← human-readable form

  /* ---------- public contact (footer, contact page, JSON-LD) ---------- */
  EMAIL: "novapub.ma@gmail.com",
  INSTAGRAM: "https://www.instagram.com/nova_pub.ma/",
  INSTAGRAM_DISPLAY: "@nova_pub.ma",

  /* ---------- YOUR brand ---------- */
  BRAND: {
    name: "NOVAPUB",                     // ← your brand name
    tagline: {
      fr: "Matériaux publicitaires & fournitures d'impression au Maroc",
      ar: "مواد إشهارية ومستلزمات الطباعة في المغرب",
    },
    short: {
      fr: "Votre partenaire matériaux publicitaires",
      ar: "شريكك في المواد الإشهارية",
    },
  },

  /* ---------- your live URL (canonical / sitemap / JSON-LD) ----------
     Default = the documented GitHub Pages placeholder; replace both
     here and in robots.txt/sitemap.xml (tools/set_site_url.sh does
     all files at once). */
  SITE_URL: "https://nova-pub.github.io/web",

  /* ---------- source catalog (PRIVATE: used only by the daily sync
     pipeline in tools/sync_catalog.py — never shipped to browsers
     and never shown anywhere on the site) ---------- */
  // Catalog source URL lives in tools/sync_catalog.py (BASE).

  /* ---------- locale: auto-detect, NO visible switcher ----------
     ar browsers → full Arabic RTL, everyone else → French.
     Change DEFAULT_LOCALE to "ar" to force Arabic for everyone. */
  DEFAULT_LOCALE: "auto", // "auto" | "fr" | "ar"

  /* ---------- catalogue behaviour ---------- */
  RECENT_VIEWS: 24,        // how many viewed products to remember
  RECOMMEND_LIMIT: 8,      // products in "recommended for you" rails
  SEARCH_SUGGESTIONS: 8,   // instant-search dropdown rows
};

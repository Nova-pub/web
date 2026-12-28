/* ============================================================
   config.js — THE ONLY FILE YOU EDIT
   ------------------------------------------------------------
   1. WHATSAPP  : your number, digits only, country code first
                  (Morocco: 212 + operator + number, no "+")
   2. BRAND     : your reseller brand shown in header/title/footer
   Swap these two values and the whole site follows.
   ============================================================ */

export const CONFIG = {
  /* ---------- YOUR WhatsApp (every CTA lands here) ---------- */
  WHATSAPP: "212600000000",              // ← change to your real number
  WHATSAPP_DISPLAY: "+212 600 000 000",  // ← human-readable form

  /* ---------- YOUR brand ---------- */
  BRAND: {
    name: "MYBRAND",                     // ← your brand name
    tagline: {
      fr: "Revendeur officiel FORBEST — matériaux publicitaires & fournitures d'impression",
      ar: "موزّع رسمي لـ FORBEST — مواد إشهارية ومستلزمات الطباعة",
    },
    short: {
      fr: "Revendeur officiel FORBEST",
      ar: "موزّع رسمي FORBEST",
    },
  },

  /* ---------- source catalog (auto-synced daily) ---------- */
  CATALOG_SOURCE: "https://forbest.ma",

  /* ---------- locale: auto-detect, NO visible switcher ----------
     ar browsers → full Arabic RTL, everyone else → French.
     Change DEFAULT_LOCALE to "ar" to force Arabic for everyone. */
  DEFAULT_LOCALE: "auto", // "auto" | "fr" | "ar"

  /* ---------- catalogue behaviour ---------- */
  RECENT_VIEWS: 24,        // how many viewed products to remember
  RECOMMEND_LIMIT: 8,      // products in "recommended for you" rails
  SEARCH_SUGGESTIONS: 8,   // instant-search dropdown rows
};

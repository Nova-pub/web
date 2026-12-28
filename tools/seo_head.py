#!/usr/bin/env python3
"""seo_head.py — idempotent SEO head for every page.

Rewrites <title>, meta description, theme-colour, font stylesheet and
inserts the canonical + Open Graph + Twitter block before </head>.
Run once after editing page copy:  python3 tools/seo_head.py
The base URL placeholder https://YOUR-USERNAME.github.io/YOUR-REPO is
rewritten later by tools/set_site_url.sh.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://YOUR-USERNAME.github.io/YOUR-REPO"
BRAND = "NOVAPUB"
FONTS = ('<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700'
         '&family=Space+Grotesk:wght@500;600;700&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">')

PAGES = {
    "products.html": dict(
        title="NOS PRODUITS — catalogue matériaux publicitaires | NOVAPUB",
        desc="Catalogue complet : supports souples et rigides, PLV, éclairage LED, encres, colles et outillage. "
             "Filtres par catégorie, marque et disponibilité, devis WhatsApp.",
        path="products.html", og="website"),
    "category.html": dict(
        title="CATÉGORIE — tous les produits | NOVAPUB",
        desc="Tous les produits de la catégorie : références, images, disponibilité et demande de prix sur WhatsApp.",
        path="category.html", og="website"),
    "product.html": dict(
        title="PRODUIT — fiche et commande | NOVAPUB",
        desc="Fiche produit : caractéristiques, images, disponibilité et commande directe sur WhatsApp.",
        path="product.html", og="product"),
    "finder.html": dict(
        title="TROUVER UN PRODUIT en 30 secondes | NOVAPUB",
        desc="Décrivez votre besoin, l'assistant filtre le catalogue et prépare votre demande WhatsApp.",
        path="finder.html", og="website"),
    "quote.html": dict(
        title="DEVIS GRATUIT — réponse sous 48 h | NOVAPUB",
        desc="Demandez un devis personnalisé : quantités, dimensions, délai. Réponse chiffrée sous 48 heures.",
        path="quote.html", og="website"),
    "contact.html": dict(
        title="CONTACT — WhatsApp, réponse en moins d'une heure | NOVAPUB",
        desc="Une seule adresse pour nous joindre : WhatsApp. Réponse rapide, devis sous 48 h, "
             "livraison partout au Maroc.",
        path="contact.html", og="website"),
    "faq.html": dict(
        title="FAQ — commandes, prix, livraison | NOVAPUB",
        desc="Réponses aux questions fréquentes : commande, délais, livraison, paiement, retours et suivi.",
        path="faq.html", og="website"),
    "about.html": dict(
        title="À PROPOS — votre partenaire matériaux publicitaires | NOVAPUB",
        desc="Qui nous sommes, nos engagements qualité, notre logistique nationale et les marques que nous fournissons.",
        path="about.html", og="website"),
    "catalogues.html": dict(
        title="CATALOGUE PRODUITS PDF — toute la gamme | NOVAPUB",
        desc="Téléchargez le catalogue produits NOVAPUB en PDF : toutes les références classées par catégorie, "
             "images et liens cliquables vers le site.",
        path="catalogues.html", og="website"),
    "tendances.html": dict(
        title="TENDANCES & CONSEILS MÉTIER | NOVAPUB",
        desc="Guides pratiques sur les supports, les encres, le vinyle et l'éclairage pour enseignes et imprimeurs.",
        path="tendances.html", og="website"),
    "404.html": dict(
        title="Page introuvable | NOVAPUB",
        desc="Cette page n'existe pas. Retrouvez le catalogue complet des produits.",
        path="404.html", og="website", noindex=True),
}


def seo_block(cfg: dict) -> str:
    url = f"{BASE}/{cfg['path']}"
    img = f"{BASE}/og-cover.png"
    lines = [
        f'  <link rel="canonical" href="{url}">',
        '  <meta name="robots" content="noindex, follow">'
        if cfg.get("noindex") else '  <meta name="robots" content="index, follow, max-image-preview:large">',
        f'  <meta name="author" content="{BRAND}">',
        '  <meta property="og:type" content="%s">' % cfg["og"],
        f'  <meta property="og:site_name" content="{BRAND}">',
        f'  <meta property="og:title" content="{cfg["title"]}">',
        f'  <meta property="og:description" content="{cfg["desc"]}">',
        f'  <meta property="og:url" content="{url}">',
        f'  <meta property="og:image" content="{img}">',
        '  <meta property="og:locale" content="fr_MA">',
        '  <meta property="og:locale:alternate" content="ar_MA">',
        '  <meta name="twitter:card" content="summary_large_image">',
        f'  <meta name="twitter:title" content="{cfg["title"]}">',
        f'  <meta name="twitter:description" content="{cfg["desc"]}">',
        f'  <meta name="twitter:image" content="{img}">',
    ]
    return "\n".join(lines) + "\n"


def process(path: Path, cfg: dict) -> bool:
    html = path.read_text(encoding="utf-8")
    orig = html

    html = re.sub(r"<title>.*?</title>", f"<title>{cfg['title']}</title>", html, flags=re.S)
    html = re.sub(r'<meta name="description" content="[^"]*">',
                  f'<meta name="description" content="{cfg["desc"]}">', html)
    html = re.sub(r'<meta name="theme-color" content="[^"]*">',
                  '<meta name="theme-color" content="#12141a">', html)
    # font stylesheet → Space Grotesk + Inter + Tajawal
    html = re.sub(r'<link href="https://fonts\.googleapis\.com/css2\?[^"]*" rel="stylesheet">',
                  FONTS, html)
    if 'rel="canonical"' not in html:
        html = html.replace("</head>", seo_block(cfg) + "</head>", 1)

    if html != orig:
        path.write_text(html, encoding="utf-8")
        return True
    return False


def main() -> int:
    changed = 0
    for name, cfg in PAGES.items():
        p = ROOT / name
        if not p.exists():
            print(f"  skip (missing) {name}")
            continue
        if process(p, cfg):
            changed += 1
            print(f"  updated {name}")
    print(f"{changed}/{len(PAGES)} pages touched")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

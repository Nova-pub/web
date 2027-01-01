#!/usr/bin/env python3
"""
Construit le fichier Excel de prospection NOVAPUB — Fès (points de vente pub / impression / signalétique).

Sources (dans .build/, non versionné) :
  - geo.json / user_details.json : les 80 entrées de la liste initiale (fes pubs.docx), résolues et vérifiées sur Google Maps
  - new_cands_all.json / cand_details.json / near_cands.json / new_geo.json : ajouts Google Maps
  - osm_cands.json / osm_geo.json : compléments OpenStreetMap (à confirmer)

Sortie : novapub_prospection_fes.xlsx + .build/master_review.txt (contrôle)
"""
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

HERE = Path(__file__).resolve().parent
BUILD = HERE / ".build"
OUT = HERE / "novapub_prospection_fes.xlsx"
REVIEW = BUILD / "master_review.txt"

STADIUM = (34.0026379, -4.9701134)  # Stade du Complexe Sportif de Fès (Saiss)
TODAY = "01/01/2027"

# ----------------------------------------------------------------------------- palette NOVAPUB (Ink & Amber)
INK = "12141A"
CREAM = "F7F4EE"
AMBER = "FF9F1C"
AMBER_LIGHT = "FFE3B3"
CREAM_DARK = "EFE8DA"
GREY_LIGHT = "F2F2F2"
WHITE = "FFFFFF"
BLUE_LINK = "1F4E79"
GREY_TEXT = "666666"
RED_SOFT = "F8D7DA"

# ----------------------------------------------------------------------------- catégories -> type normalisé
TYPE = {
    "Imprimerie commerciale": "Imprimerie",
    "Imprimeur": "Imprimerie",
    "Imprimeur numérique": "Imprimerie",
    "Service d'impression numérique": "Imprimerie",
    "Imprimeur d'étiquettes personnalisées": "Imprimerie",
    "محل طباعة": "Imprimerie",
    "مطبعة": "Imprimerie",
    "طابعة رقمية": "Imprimerie",
    "خدمة طباعة رقمية": "Imprimerie",
    "خدمة الكتابة والطباعة": "Imprimerie",
    "Imprimerie spécialisée en sérigraphie": "Sérigraphie",
    "شركة الطباعة على المنسوجات والمواد": "Impression textile",
    "Boutique de t-shirts personnalisés": "Impression textile",
    "Société de flocage": "Impression textile",
    "Papeterie": "Papeterie",
    "Agence de publicité": "Agence pub",
    "Régie publicitaire": "Agence pub",
    "وكالة إعلانية": "Agence pub",
    "Agence de relations publiques": "Agence pub",
    "Agence de marketing": "Marketing / digital",
    "Service de marketing Internet": "Marketing / digital",
    "Concepteur de sites Web": "Marketing / digital",
    "Consultant en marketing": "Marketing / digital",
    "وكالة تسويق": "Marketing / digital",
    "Graphiste": "Design / graphisme",
    "Agence de design": "Design / graphisme",
    "مصمم رسومات": "Design / graphisme",
    "Magasin d'enseignes": "Enseignes / signalétique",
    "Magasin d'enseignes lumineuses": "Enseignes / signalétique",
    "Magasin de bannières publicitaires": "Enseignes / signalétique",
    "Boutique d'affiches": "Enseignes / signalétique",
    "Showroom": "Autre (showroom)",
    "Magasin d'ameublement et de décoration": "Autre (déco / mobilier)",
}

PRIORITY = {
    "Imprimerie": "A",
    "Sérigraphie": "A",
    "Impression textile": "A",
    "Enseignes / signalétique": "A",
    "Agence pub": "B",
    "Design / graphisme": "B",
    "Marketing / digital": "B",
    "Papeterie": "C",
    "Autre (showroom)": "C",
    "Autre (déco / mobilier)": "C",
}

TYPE_ORDER = [
    "Imprimerie", "Enseignes / signalétique", "Sérigraphie", "Impression textile",
    "Agence pub", "Design / graphisme", "Marketing / digital", "Papeterie",
    "Autre (showroom)", "Autre (déco / mobilier)",
]

# Cœur de cible « pub & impression » : on ne garde en tournée que les commerces qui impriment
# de la publicité ou produisent de la signalétique (et les agences/studios qui la commandent).
CORE_TYPES = {
    "Imprimerie", "Enseignes / signalétique", "Sérigraphie", "Impression textile",
    "Agence pub", "Design / graphisme",
}
# Catégories Google qui trahissent une activité copie / secrétariat / librairie sans vraie impression pub.
NON_PRINT_CATEGORIES = {
    "OSM : copyshop",
    "Prestataire fournissant des services de dactylographie",
    "Bibliothèque",
}
# Noms qui sentent la librairie / papeterie / copie alors que Google classe le commerce en imprimerie.
MIXED_NAME_PAT = re.compile(
    r"librair|lebrer|lebrir|papet|مكتبة|وراقة|قرطاس|cyber|copie|photocop|copy|كوبي|نسخ|كتاب|ecrivain", re.I
)
# Mot qui trahit une vraie activité d'impression (pour distinguer « Imprimerie Papeterie X » d'une simple librairie).
PRINT_NAME_PAT = re.compile(
    r"imprim|print|مطبعة|طابع|طباعة|typograph|offset|serigraph|sérigraph|reliure|façonnage|faconnage|"
    r"brochure|flyer|affiche|enseigne|signalet|textile|flocage|broderie|digital",
    re.I,
)


def annex_motif(r):
    """Motif de classement dans l'onglet « Hors cible »."""
    cat = r["category"] or ""
    if cat == "OSM : copyshop":
        return "Copie / photocopie (OSM)"
    if "dactylographie" in cat:
        return "Dactylographie / services administratifs"
    if cat == "Bibliothèque":
        return "Librairie / bibliothèque"
    if r["type"] == "Papeterie":
        return "Papeterie / librairie / cyber"
    if r["type"] == "Marketing / digital":
        return "Marketing / digital (web, SEO, réseaux)"
    if r["type"].startswith("Autre"):
        return "Déco / showroom (hors impression)"
    return r["type"] or "Hors cible"


# ----------------------------------------------------------------------------- utilitaires
def strip_accents(s):
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn")


def norm_key(s):
    return strip_accents((s or "").lower())


def clean_name(n):
    n = (n or "").strip()
    n = n.replace("\u200e", "").replace("\u200f", "")
    if n.startswith("|"):
        parts = [p.strip() for p in n.split("|") if p.strip()]
        if parts:
            n = parts[0]
    n = re.sub(r"\s+", " ", n).strip()
    if n.lower().startswith("imprimerie elité"):
        n = n
    return n


def fmt_phone(p):
    if not p:
        return ""
    p = str(p).strip().replace("\u200e", "").replace("\u200f", "")
    if p.startswith("+33"):
        d = re.sub(r"\D", "", p)
        if len(d) == 11:
            return f"+33 {d[2]} {d[3:5]} {d[5:7]} {d[7:9]} {d[9:11]}"
        return p
    d = re.sub(r"\D", "", p)
    if d.startswith("212"):
        d = "0" + d[3:]
    if len(d) == 10 and d.startswith("0"):
        return f"{d[0:2]} {d[2:4]} {d[4:6]} {d[6:8]} {d[8:10]}"
    if len(d) == 9 and d[0] in "5678":
        return f"0{d[0]} {d[1:3]} {d[3:5]} {d[5:7]} {d[7:9]}"
    return p


def parse_rating(r):
    if r is None or r == "":
        return None
    if isinstance(r, (int, float)):
        return float(r)
    m = re.search(r"(\d+[.,]\d+)", str(r))
    if m:
        try:
            return float(m.group(1).replace(",", "."))
        except ValueError:
            return None
    return None


def cid_url(ftid):
    if not ftid or ":" not in ftid:
        return None
    try:
        return "https://maps.google.com/?cid=" + str(int(ftid.split(":")[1], 16))
    except ValueError:
        return None


def dist_km(a, b):
    r = 6371.0
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def fmt_gps(lat, lng):
    return f"{lat:.5f}, {lng:.5f}"


def est_lines(text, width):
    """Estime le nombre de lignes d'un texte enveloppé dans une colonne de largeur donnée."""
    if text is None or text == "":
        return 1
    lines = 0
    for part in str(text).split("\n"):
        cur = 0
        n = 1
        for word in part.split(" "):
            wl = len(word) + 1
            if cur + wl > max(4, width):
                n += 1
                cur = wl
            else:
                cur += wl
        lines += n
    return max(1, lines)


# ----------------------------------------------------------------------------- zones (quartiers / hay)
def zone_of(name, address, osm, lat, lng):
    """Attribue un quartier de visite à partir d'OSM (suburb/neighbourhood) + mots-clés d'adresse + coordonnées."""
    a = norm_key((name or "") + " " + (address or ""))
    osm = osm or {}
    sub = norm_key(osm.get("suburb") or "")
    hood = norm_key(osm.get("neighbourhood") or "")
    city = norm_key(osm.get("city") or osm.get("town") or osm.get("village") or "")

    # communes hors Fès-ville
    if re.search(r"ras el ma|pole urbain", a):
        return "Hors Fès"
    if re.search(r"mekn[eè]s\s*(30100|50\d{3})", a):
        return "Hors Fès"
    if city and city not in ("fes", "fès", "fes-medina", "fès-médina"):
        if city in ("oulad tayeb", "ouled tayeb", "ain chkef", "aïn chkef", "ain chqef"):
            return "Périphérie"
        return "Hors Fès"

    # adresse explicite Aïn Chkef (OSM classe parfois le secteur en Saiss / Zouagha)
    if re.search(r"ain chk|chkef|chkaf|chqef|hay fadila|riad\s+(el\s+)?yass?mine|lotiss\.?\s*asmae|zahrat madaain", a) and lng < -5.004 and lat < 34.02:
        return "Aïn Chkef"

    if "medina" in sub or "jnan el ouard" in sub:
        return "Médina – Jnan El Ouard"
    if "mariniyine" in sub:
        return "El Mariniyine – Oued Fès"
    if "saiss" in sub:
        return "Saiss – Zohour"
    if "atlas" in sub:
        return "Hay Atlas – Lido"
    if "agdal" in sub:
        return "Agdal – Ville Nouvelle"
    if "zouagha" in sub:
        if sub.startswith("arrondissement"):
            # OSM rattache tout l'ouest à l'arrondissement de Zouagha, y compris la commune d'Aïn Chkef
            if lat >= 34.03:
                return "Zouagha – Bensouda – Merja"
            if lat < 34.015:
                return "Aïn Chkef" if lng > -5.04 else "Zouagha – Bensouda – Merja"
            return "Aïn Chkef" if lng > -5.03 else "Zouagha – Bensouda – Merja"
        return "Zouagha – Bensouda – Merja"

    # secours : mots-clés d'adresse
    if re.search(r"ain chk|chkef|chkaf|wifaq|asmae|karaouiyine|kraouiyen|quaraouiyine|fadila|zahrat madaain|madaain", a):
        return "Aïn Chkef"
    if re.search(r"jnan el ouard|jnen el ouard|medina|médina|bab ftouh|attarine|talaa|derb|batha|kissariat|tghat hadika|hadika", a):
        return "Médina – Jnan El Ouard"
    if re.search(r"oued f[eè]s|tghat|merja", a):
        return "El Mariniyine – Oued Fès"
    if re.search(r"bensouda|zouagha", a):
        return "Zouagha – Bensouda – Merja"
    if re.search(r"lido|atlas|joulane|joulane|sidi brahim|hay zaza|azzhar|adarrissa|adarissa", a):
        return "Hay Atlas – Lido"
    if re.search(r"ville nouvelle|\bvn\b|v\.n|agdal|dokkarat|chafchaouni|allal ben|zerktouni|hassan ii|mohammed v", a):
        return "Agdal – Ville Nouvelle"
    if re.search(r"saiss|zohour|narjis|sefrou|immouzer|immouzar", a):
        return "Saiss – Zohour"

    # dernier recours : centroïdes les plus proches
    centroids = {
        "Saiss – Zohour": (34.005, -4.978),
        "Aïn Chkef": (34.006, -5.012),
        "Hay Atlas – Lido": (34.031, -4.994),
        "Agdal – Ville Nouvelle": (34.038, -5.001),
        "El Mariniyine – Oued Fès": (34.057, -5.030),
        "Médina – Jnan El Ouard": (34.063, -4.980),
        "Zouagha – Bensouda – Merja": (34.018, -5.050),
    }
    return min(centroids, key=lambda z: dist_km((lat, lng), centroids[z]))


# ----------------------------------------------------------------------------- exclusions (ajouts écartés)
EXCLUDE_NEW = [
    # (motif, raison, détail)
    ("Boutique A louer", "Bruit", "Annonce de location d'un local — pas un commerce de pub/impression"),
    ("مستشار شركة اتومي", "Hors cible", "Marketing de réseau (Atomy) — pas un point de vente pub/impression"),
    ("ni3maatomy", "Hors cible", "Marketing de réseau (Atomy)"),
    ("فرع dxn", "Hors cible", "Point de vente DXN (vente directe) — pas pub/impression"),
    ("Prestigia", "Hors cible", "Boutique de vêtements pour hommes — catégorie Google erronée"),
    ("ZALAR FARMS", "Hors cible", "Société agricole (bureau) — pas une imprimerie de quartier"),
    ("Novapub", "Homonyme", "Imprimerie concurrente nommée « Novapub » — ne pas confondre avec NOVAPUB"),
    ("Logo Art School", "Hors cible", "École de design — pas un point de vente (partenaire possible)"),
    ("ترقيم لوحات", "Hors cible", "Numérotation de plaques d'immatriculation — pas pub/impression"),
    ("social services saas smma", "Douteuse", "Fiche sans enseigne identifiable (SaaS générique, adresse douteuse)"),
    ("prince héritier", "Fiche incomplète", "Nom = avenue (aucune enseigne, aucun téléphone)"),
    ("Rue Mohamed Benjelloun", "Fiche incomplète", "Nom = rue (aucune enseigne)"),
    ("Ayyad 1", "Fiche incomplète", "Nom générique, aucun téléphone, catégorie marketing"),
    ("Kun Awla", "Douteuse", "Agence nommée « Marrakech » avec code postal 40000 sur adresse Fès — fiche à croiser"),
    ("Mechouat Otman", "Fermé / doublon", "Définitivement fermé (Google) — doublon de « Tirage de plan Mechouat Otman » (ouvert)"),
    ("Mystudio", "Fermé", "Fermé temporairement (Google) — même adresse/tél. que Weboost"),
    ("ENSEIGNES MODERNES", "Fermé", "Définitivement fermé (Google) — fiche encore listée avec tél. 06 06 41 53 36 et Facebook"),
    ("InnovaPlus", "Fermé", "Fermé temporairement (Google) — agence de pub, à revoir plus tard"),
    ("Weboost", "Fermé / doublon", "Même adresse et téléphone que Mystudio (fermé temporairement) — fiche liée"),
    ("Viva Smart", "Hors cible", "Centre d'appel (catégorie Google) — pas pub/impression"),
    ("Wise Print Euro-MED", "Hors Fès", "Adresse « Meknès 30100 » / commune Sebaâ Rouadi (9,6 km du stade)"),
    ("Alpha Print Graphic", "Hors agglomération", "Pôle urbain Ras El Ma, 11,4 km du stade — hors agglomération proche"),
    ("Cîme CONCEPT", "Doublon", "Doublon de la liste initiale n°41 (même enseigne et téléphone ; adresse divergente)"),
    ("Fes4Media", "Doublon", "Même téléphone et adresse que 3 WAYS MEDIA — fusionné sous 3 WAYS MEDIA"),
    ("شركة شطيبة للخدمات", "Doublon", "Même enseigne que STE CHTIBA SERVICES SARL (fiche en arabe, 25 m) — fusionné"),
    ("Imag'in Creative", "Doublon probable", "Même adresse que L'UNICREATIVE (n°39) et téléphone de bestcreative (n°32) — fiche liée"),
]

# notes / points de vigilance sur la liste initiale (n° -> (à vérifier, remarque))
USER_FLAGS = {
    2: ("", "Adresse Google imprécise (« Fès 30080 ») — localiser sur place"),
    5: ("Oui", "Showroom déco/ameublement — pas une imprimerie"),
    6: ("", "Doublon : fiche n°55 retirée (même fiche)"),
    10: ("", "Téléphone France (+33) — agence événementielle"),
    16: ("", "Service d'impression et marketing (catégorie Google : agence de marketing)"),
    18: ("", "Adresse Google vague (« Fès ») — localiser sur place"),
    19: ("Oui", "« Academy » — formation/agence ?"),
    21: ("Oui", "Consulting (pas de boutique pub)"),
    25: ("Oui", "Boutique d'affiches (art / posters ?)"),
    27: ("", "Téléphone non renseigné sur Google"),
    28: ("Oui", "Relations publiques / presse"),
    36: ("", "Doublon : fiche n°53 retirée (même fiche)"),
    41: ("Oui", "Autre fiche Google « Cîme CONCEPT » (même tél.) à Aïn Chkef écartée comme doublon — adresse à confirmer"),
    43: ("Oui", "Magasin d'ameublement/déco (« Artis pub »)"),
    47: ("", "Montage vidéo, impression numérique, graphisme, marketing digital"),
    50: ("", "Commune d'Aïn Chkef (hors Fès urbain)"),
    52: ("", "Impression textile / DTF (catégorie Google : boutique de t-shirts)"),
    54: ("", "Téléphone non renseigné sur Google — « Aïn Chkef 30122 »"),
    64: ("", "Adresse Google imprécise (« Fès 30050 »)"),
    70: ("", "Téléphone non renseigné sur Google"),
}

# notes sur les ajouts (motif -> (à vérifier, remarque))
NEW_FLAGS = [
    ("Delta Pub", "", "Cluster : 4 enseignes au même point GPS (Delta Pub, Ziyad Print, Hatimox, edaoudiprint)"),
    ("Ziyad Print", "", "Cluster : 4 enseignes au même point GPS (Delta Pub, Ziyad Print, Hatimox, edaoudiprint)"),
    ("Hatimox", "", "Cluster : 4 enseignes au même point GPS (Delta Pub, Ziyad Print, Hatimox, edaoudiprint) — ouvert 24h/24"),
    ("edaoudiprint", "", "Cluster : 4 enseignes au même point GPS (Delta Pub, Ziyad Print, Hatimox, edaoudiprint)"),
    ("3 WAYS MEDIA", "", "Regroupe aussi la fiche Fes4Media (même tél./adresse) — cluster Rue Al Khalil"),
    ("CreaCom", "", "Cluster Rue Al Khalil (incubateur) : CreaCom, 3 WAYS MEDIA, Digital innovative solutions, 1GENUITY DIGITAL"),
    ("Digital innovative solutions", "", "Cluster Rue Al Khalil (incubateur) : CreaCom, 3 WAYS MEDIA, Digital innovative solutions, 1GENUITY DIGITAL"),
    ("1GENUITY DIGITAL", "", "Cluster Rue Al Khalil (incubateur) : CreaCom, 3 WAYS MEDIA, Digital innovative solutions, 1GENUITY DIGITAL"),
    ("Screenday", "", "Immeuble Al Youbia (Allal Ben Abdellah) : avec GUYENNE ÉTUDES, LAMARKETCOM, La Boîte"),
    ("GUYENNE ETUDES", "", "Immeuble Al Youbia (Allal Ben Abdellah) : avec Screenday, LAMARKETCOM, La Boîte"),
    ("LAMARKETCOM", "", "Immeuble Al Youbia (Allal Ben Abdellah) : avec Screenday, GUYENNE ÉTUDES, La Boîte"),
    ("La Boîte", "", "Immeuble Al Youbia (Allal Ben Abdellah) : avec Screenday, GUYENNE ÉTUDES, LAMARKETCOM"),
    ("Smart grafix", "", "Téléphone partagé avec Imprimerie Tarik (même propriétaire ?)"),
    ("IMPRIMERIE TARIK", "", "Téléphone partagé avec Smart grafix (même propriétaire ?)"),
    ("Appbox", "", "Téléphone partagé avec Screenday (autre adresse) — même propriétaire probable"),
    ("SIGN.DESIGN", "Oui", "À 1 m de FESI DESIGN (même adresse) — probablement la même enseigne (2 fiches Google)"),
    ("FESI DESIGN", "Oui", "À 1 m de SIGN.DESIGN (même adresse) — probablement la même enseigne (2 fiches Google)"),
    ("Imprimerie Papeterie Tariq", "", "Même téléphone que zorgane print (liste initiale n°57) — commerce probablement lié"),
    ("Bennouna Imprimerie Papeterie BMS Medina", "", "Même enseigne que Bennouna Multi Services (liste initiale n°66, Atlas)"),
    ("Souk Imprimeries", "", "À 8 m de Flyprint (n°6) — même galerie"),
    ("Olas print", "", "Nom proche d'ILIAS PRINT (n°73) — à vérifier"),
    ("Younes style", "Oui", "Boutique d'affiches sans téléphone — enseigne à confirmer"),
    ("Agence web", "Oui", "Nom générique — fiche à confirmer"),
    ("WebServices", "Oui", "Nom générique — même immeuble que CAD Digital Agency"),
    ("aspirants", "Oui", "Fiche sans catégorie précise"),
    ("Shad", "", "Adresse non renseignée sur Google"),
    ("Tadlaoui Point Com", "Oui", "Nom générique — à confirmer"),
    ("Diamant emballage", "", "Emballage / imprimerie"),
    ("Imprimerie Nationale", "", "Imprimerie publique — achats probablement centralisés"),
    ("Imprimerie karaouiyine fes shoow room", "", "Showroom d'Imprimerie karaouiyine (à 50 m de Fes Solprint, n°54)"),
    ("Dr Design", "", "À 23 m de DTF Print (n°52)"),
    ("Imprimerie Papeterie Al joulane", "", "À 22 m de Flyprint (n°6) — même rue"),
    ("Pixillia", "", "À 16 m de S.I.M (n°16)"),
    ("Sahih Pub", "", "Catégorie Google : imprimeur"),
    ("Design", "Oui", "Nom générique (graphiste, Rue 3) — à confirmer"),
    ("mastudio.ma", "Oui", "Services de vidéographie & photographie (catégorie Google : imprimeur) — activité d'impression à confirmer"),
    ("مكتبة جنان الخير", "", "Adresse Google mentionne « Bab Ftouh » mais GPS côté Saiss / Aïn Chkef — suivre le GPS"),
]

OSM_NOTES = {
    "Espace Service": "Homonyme proche de « Espace services » (Hay Tarik 2, à 440 m) — vérifier s'il s'agit de deux boutiques distinctes",
}

OSM_KEEP = [
    "Bureau pub lotis aziza",
    "2SGAD",
    "Ste fes Business imprimerie",
    "Espace services",
    "Espace Service",
    "Print multimedia",
    "Imprimerie axes",
    "Mrani print",
    "Impression slimani",
    "4 Objectif",
    "Impression super copie",
    "KB Copies",
    "Imprimerie Kp",
    "Imprimerie centre copie",
    "Jarkom Service",
    "Affichage publicitaire Euro Média",
]

OSM_TYPE = {"advertising_agency": "Agence pub", "copyshop": "Imprimerie", "stationery": "Papeterie", "graphic_design": "Design / graphisme"}


# ----------------------------------------------------------------------------- construction des lignes
def build():
    geo = json.loads((BUILD / "geo.json").read_text())
    udet = json.loads((BUILD / "user_details.json").read_text())
    new_cands = json.loads((BUILD / "new_cands_all.json").read_text())
    cdet = json.loads((BUILD / "cand_details.json").read_text())
    near = json.loads((BUILD / "near_cands.json").read_text())
    ngeo = json.loads((BUILD / "new_geo.json").read_text())
    osm_c = json.loads((BUILD / "osm_cands.json").read_text())
    osm_g = json.loads((BUILD / "osm_geo.json").read_text())

    main_rows = []
    excl_rows = []

    def make_row(**kw):
        base = dict(
            hay="", name="", type="", category="", address="", phone="", website="",
            rating=None, dist=0.0, lat=None, lng=None, maps="", source="",
            orig_no=None, flag="", remark="", cluster="",
        )
        base.update(kw)
        return base

    # ------------------------------------------------------------- liste initiale
    for i, e in enumerate(geo, 1):
        d = udet.get(str(i - 1)) or {}
        raw_cat = d.get("category")
        if not raw_cat and e.get("t15"):
            t = e["t15"]
            raw_cat = t[0] if isinstance(t, list) else t
        raw_cat = (raw_cat or "").replace("\u00a0", " ").strip()
        name = clean_name(d.get("h1") or e.get("raw_name"))
        typ = TYPE.get(raw_cat, "Autre")
        address = (d.get("address") or "").strip()
        phone = fmt_phone(d.get("phone"))
        rating = parse_rating(d.get("rating"))
        lat, lng = e.get("lat"), e.get("lng")
        maps = cid_url(e.get("ftid")) or e.get("short_url") or ""
        flag, remark = USER_FLAGS.get(i, ("", ""))
        dist = round(dist_km((lat, lng), STADIUM), 2) if lat is not None else None

        if i == 55:
            excl_rows.append(make_row(
                name=name, type=typ, category=raw_cat, address=address, phone=phone,
                hay=zone_of(name, address, e.get("geo"), lat, lng), dist=dist, lat=lat, lng=lng,
                maps=maps, source="Liste initiale", orig_no=i,
                flag="Doublon", remark="Doublon exact de la fiche n°6 (Flyprint — même nom, même téléphone, même adresse)",
            ))
            continue
        if i == 53:
            excl_rows.append(make_row(
                name=name, type=typ, category=raw_cat, address=address, phone=phone,
                hay=zone_of(name, address, e.get("geo"), lat, lng), dist=dist, lat=lat, lng=lng,
                maps=maps, source="Liste initiale", orig_no=i,
                flag="Doublon", remark="Doublon exact de la fiche n°36 (Sakura Pi print — même nom, même téléphone, même adresse)",
            ))
            continue
        if i == 79:
            excl_rows.append(make_row(
                name=name, type=typ, category=raw_cat, address=address, phone=phone,
                hay="Hors Fès", dist=dist, lat=lat, lng=lng, maps=maps, source="Liste initiale", orig_no=i,
                flag="Hors Fès", remark="Meknès (57 km du stade) — hors périmètre Fès",
            ))
            continue
        if i == 80:
            excl_rows.append(make_row(
                name=name, type=typ, category=raw_cat, address=address, phone=phone,
                hay="Hors Fès", dist=dist, lat=lat, lng=lng, maps=maps, source="Liste initiale", orig_no=i,
                flag="Hors Fès", remark="El-Hajeb (50 km du stade) — hors périmètre Fès",
            ))
            continue

        hay = zone_of(name, address, e.get("geo"), lat, lng)
        main_rows.append(make_row(
            hay=hay, name=name, type=typ, category=raw_cat, address=address, phone=phone,
            website=(d.get("website") or "").strip(), rating=rating, dist=dist, lat=lat, lng=lng,
            maps=maps, source="Liste initiale", orig_no=i, flag=flag, remark=remark,
        ))

    # ------------------------------------------------------------- ajouts Google Maps (new_cands + near)
    def ingest_google(cands, details=None, source_label="Google Maps"):
        nonlocal main_rows, excl_rows
        for idx, c in enumerate(cands):
            d = {}
            if details is not None:
                d = details.get(str(idx)) or {}
            valid = bool(d.get("h1"))
            name = clean_name(d.get("h1") if valid else c.get("name"))
            raw_cat = ((d.get("category") if valid and d.get("category") else c.get("category")) or "").replace("\u00a0", " ").strip()
            typ = TYPE.get(raw_cat) or c.get("type") or "Autre"
            address = ((d.get("address") if valid else None) or c.get("address") or "").strip()
            phone = fmt_phone((d.get("phone") if valid else None) or c.get("phone"))
            website = ((d.get("website") if valid else None) or c.get("website") or "").strip()
            rating = parse_rating(d.get("rating") if valid else c.get("rating"))
            lat, lng = c.get("lat"), c.get("lng")
            maps = cid_url(c.get("ftid")) or ""
            dist = round(dist_km((lat, lng), STADIUM), 2) if lat is not None else None
            hay = zone_of(name, address, ngeo.get(c.get("ftid"), {}).get("addr"), lat, lng)

            # exclusions (motifs stricts = égalité exacte ; les autres = inclusion)
            EXACT_ONLY = ("Novapub", "Fes4Media", "Cîme CONCEPT", "Weboost", "Mechouat Otman", "Viva Smart", "ENSEIGNES MODERNES")
            excl = None
            for pat, raison, detail in EXCLUDE_NEW:
                if pat.lower() == name.lower():
                    excl = (raison, detail)
                    break
                if pat not in EXACT_ONLY and pat.lower() in name.lower():
                    excl = (raison, detail)
                    break
            if excl:
                excl_rows.append(make_row(
                    name=name, type=typ, category=raw_cat, address=address, phone=phone,
                    hay=hay, dist=dist, lat=lat, lng=lng, maps=maps, source=source_label,
                    flag=excl[0], remark=excl[1],
                ))
                continue

            flag, remark = "", ""
            for pat, fl, rm in NEW_FLAGS:
                hit = (name.strip().lower() == pat.lower()) if pat in ("Agence web", "Design") else (pat.lower() in name.lower())
                if hit:
                    flag, remark = fl, rm
                    break
            main_rows.append(make_row(
                hay=hay, name=name, type=typ, category=raw_cat, address=address, phone=phone,
                website=website, rating=rating, dist=dist, lat=lat, lng=lng, maps=maps,
                source=source_label, orig_no=None, flag=flag, remark=remark,
            ))

    ingest_google(new_cands, cdet, "Google Maps (ajout)")
    ingest_google(near, None, "Google Maps (ajout)")

    # ------------------------------------------------------------- compléments OSM
    for o in osm_c:
        if o["name"] not in OSM_KEEP:
            continue
        typ = OSM_TYPE.get(o.get("osm_cat"), "Imprimerie")
        lat, lng = o["lat"], o["lng"]
        addr_parts = [p for p in (o.get("housenumber"), o.get("street")) if p]
        address = " ".join(addr_parts).strip()
        hay = zone_of(o["name"], address, osm_g.get(o["name"], {}).get("addr"), lat, lng)
        maps = f"https://www.google.com/maps/search/?api=1&query={lat:.6f},{lng:.6f}"
        main_rows.append(make_row(
            hay=hay, name=o["name"], type=typ, category=f"OSM : {o.get('osm_cat', '')}",
            address=address, phone=fmt_phone(o.get("phone")), website=(o.get("website") or "").strip(),
            rating=None, dist=round(dist_km((lat, lng), STADIUM), 2), lat=lat, lng=lng, maps=maps,
            source="OpenStreetMap (à confirmer)", orig_no=None, flag="Oui",
            remark=" · ".join(x for x in (
                OSM_NOTES.get(o["name"], ""),
                "Fiche OpenStreetMap — pas de fiche Google vérifiée (tél./horaires à confirmer)",
            ) if x),
        ))

    # ------------------------------------------------------------- cœur de cible / annexe
    # On ne garde en tournée que les vrais acteurs « pub & impression » (imprimeries, enseignes,
    # sérigraphie, textile, agences pub, design). Papeteries, librairies, cyber/copieurs et
    # agences web/marketing partent dans l'onglet « Hors cible ».
    core_rows, annex_rows = [], []
    for r in main_rows:
        is_core = r["type"] in CORE_TYPES and r["category"] not in NON_PRINT_CATEGORIES
        motif = None
        if is_core and r["type"] == "Imprimerie":
            nm = strip_accents(r["name"].lower())
            # « Imprimerie Papeterie X » ou « مطبعة ومكتبة » : double activité, on garde en tournée
            # (marquée « À vérifier »). Une librairie / papeterie / copie sans mot d'impression : annexe.
            if MIXED_NAME_PAT.search(nm) and not PRINT_NAME_PAT.search(nm):
                is_core = False
                motif = "Librairie / papeterie / copie (nom sans mention d'impression)"
        if is_core:
            core_rows.append(r)
        else:
            r["motif"] = motif or annex_motif(r)
            annex_rows.append(r)
    main_rows = core_rows

    # remarques communes
    for r in main_rows + annex_rows:
        if not r["address"]:
            r["address"] = "Adresse non renseignée (voir GPS)"
        if not r["phone"] and "Téléphone" not in r["remark"] and not r["source"].startswith("OpenStreetMap"):
            r["remark"] = (r["remark"] + " · " if r["remark"] else "") + "Téléphone non renseigné sur Google"

    # doubles activités « imprimerie + papeterie / librairie » restées dans la tournée : à vérifier
    for r in main_rows:
        if r["type"] == "Imprimerie" and MIXED_NAME_PAT.search(strip_accents(r["name"].lower())):
            if not r["flag"]:
                r["flag"] = "Oui"
            note = "Double activité imprimerie + papeterie / librairie — vérifier la part impression publicitaire"
            if note not in r["remark"]:
                r["remark"] = (r["remark"] + " · " if r["remark"] else "") + note

    # priorités (une fiche « À vérifier » passe en C)
    for r in main_rows:
        r["priority"] = "C" if r["flag"] else PRIORITY.get(r["type"], "C")

    # signaler les points GPS partagés par plusieurs fiches (coordonnées Google imprécises)
    coord_groups = defaultdict(list)
    for r in main_rows:
        if r["lat"] is not None:
            coord_groups[(round(r["lat"], 6), round(r["lng"], 6))].append(r)
    for rows in coord_groups.values():
        if len(rows) < 2:
            continue
        for r in rows:
            if "Cluster" in r["remark"] or "Point GPS partagé" in r["remark"]:
                continue
            others = [x["name"] for x in rows if x is not r]
            r["remark"] = (r["remark"] + " · " if r["remark"] else "") + (
                f"Point GPS partagé avec {len(others)} autre(s) fiche(s) ({', '.join(others[:3])}{'…' if len(others) > 3 else ''}) — coordonnées approximatives"
            )

    # ------------------------------------------------------------- ordre des quartiers
    by_hay = defaultdict(list)
    for r in main_rows:
        by_hay[r["hay"]].append(r)

    def median(vals):
        vals = sorted(vals)
        n = len(vals)
        return vals[n // 2] if n % 2 else round((vals[n // 2 - 1] + vals[n // 2]) / 2, 2)

    hay_stats = []
    for h, rows in by_hay.items():
        ds = [r["dist"] for r in rows if r["dist"] is not None]
        hay_stats.append((h, len(rows), median(ds), min(ds), max(ds)))
    non_periph = sorted([s for s in hay_stats if s[0] != "Périphérie"], key=lambda s: (s[2], s[0]))
    hay_order = [s[0] for s in non_periph]
    if "Périphérie" in by_hay:
        hay_order.append("Périphérie")
    # quartiers éventuellement restés hors tri (sécurité)
    for s in hay_stats:
        if s[0] not in hay_order:
            hay_order.append(s[0])

    hay_rank = {h: i for i, h in enumerate(hay_order)}
    main_rows.sort(key=lambda r: (hay_rank[r["hay"]], r["dist"] if r["dist"] is not None else 999, norm_key(r["name"])))
    for n, r in enumerate(main_rows, 1):
        r["no"] = n

    excl_rows.sort(key=lambda r: (r["flag"], r["orig_no"] or 999, norm_key(r["name"])))
    annex_rows.sort(key=lambda r: (hay_rank.get(r["hay"], 99), r["dist"] if r["dist"] is not None else 999, norm_key(r["name"])))
    for n, r in enumerate(annex_rows, 1):
        r["no"] = n

    # ------------------------------------------------------------- stats / review
    stats = dict(
        total_main=len(main_rows),
        total_annex=len(annex_rows),
        total_excl=len(excl_rows),
        hay_order=hay_order,
        hay_stats={s[0]: {"n": s[1], "median": s[2], "min": s[3], "max": s[4]} for s in hay_stats},
    )

    lines = []
    lines.append(f"TOTAL À VISITER : {len(main_rows)}  |  HORS CIBLE : {len(annex_rows)}  |  EXCLUS : {len(excl_rows)}")
    lines.append("")
    lines.append("== ORDRE DES QUARTIERS ==")
    for h in hay_order:
        rows = by_hay[h]
        ds = [r["dist"] for r in rows if r["dist"] is not None]
        lines.append(f"{h:30s} n={len(rows):3d}  méd={median(ds):5.2f}  min={min(ds):4.2f} max={max(ds):5.2f}  A={sum(1 for r in rows if r['priority']=='A')} B={sum(1 for r in rows if r['priority']=='B')} C={sum(1 for r in rows if r['priority']=='C')} àvérif={sum(1 for r in rows if r['flag'])}")
    lines.append("")
    lines.append("== RÉPARTITION PAR TYPE ==")
    tc = Counter(r["type"] for r in main_rows)
    for t in TYPE_ORDER:
        if tc.get(t):
            lines.append(f"{t:26s} {tc[t]:3d}  (priorité {PRIORITY.get(t, 'C')})")
    for t, n in tc.items():
        if t not in TYPE_ORDER:
            lines.append(f"{t:26s} {n:3d}")
    lines.append("")
    lines.append("== SOURCES ==")
    for s, n in Counter(r["source"] for r in main_rows).items():
        lines.append(f"{s:32s} {n:3d}")
    lines.append("")
    lines.append("== HORS CIBLE (par motif) ==")
    for s, n in Counter(r["motif"] for r in annex_rows).most_common():
        lines.append(f"{s:40s} {n:3d}")
    lines.append("")
    lines.append("== EXCLUSIONS ==")
    for s, n in Counter(r["flag"] for r in excl_rows).items():
        lines.append(f"{s:24s} {n:3d}")
    lines.append("")
    lines.append("== LISTE ORDONNÉE ==")
    for r in main_rows:
        lines.append(
            f"{r['no']:3d} | {r['priority']} | {r['hay'][:24]:24s} | {r['dist']:5.2f} | {r['type'][:22]:22s} | {r['name'][:40]:40s} | "
            f"{r['phone']:15s} | {('AV:' + r['flag']) if r['flag'] else '':6s} | {r['address'][:46]:46s} | {r['remark'][:60]}"
        )
    lines.append("")
    lines.append("== HORS CIBLE (liste) ==")
    for r in annex_rows:
        lines.append(
            f"{r['no']:3d} | {r['hay'][:24]:24s} | {r['dist']:5.2f} | {r['motif'][:32]:32s} | {r['name'][:42]:42s} | {r['phone']:15s}"
        )
    lines.append("")
    lines.append("== EXCLUS ==")
    for r in excl_rows:
        lines.append(f"{str(r['orig_no'] or '-'):>3s} | {r['flag']:22s} | {r['name'][:42]:42s} | {r['type'][:20]:20s} | {r['dist'] if r['dist'] is not None else '-':>5} | {r['remark']}")
    REVIEW.write_text("\n".join(lines), encoding="utf-8")
    (BUILD / "master_rows.json").write_text(json.dumps(
        {"main": main_rows, "annex": annex_rows, "excl": excl_rows, "hay_order": hay_order}, ensure_ascii=False, indent=1
    ), encoding="utf-8")

    return main_rows, annex_rows, excl_rows, hay_order, stats, by_hay, median


# ----------------------------------------------------------------------------- Excel
def build_workbook(main_rows, annex_rows, excl_rows, hay_order, stats, by_hay, median):
    wb = Workbook()
    thin = Side(style="thin", color="D9D4C7")
    med = Side(style="medium", color=AMBER)
    border_all = Border(left=thin, right=thin, top=thin, bottom=thin)

    def title_block(ws, ncols, title, subtitle):
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncols)
        c = ws.cell(row=1, column=1, value=title)
        c.font = Font(name="Calibri", size=15, bold=True, color=INK)
        c.alignment = Alignment(vertical="center")
        ws.row_dimensions[1].height = 24
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncols)
        c2 = ws.cell(row=2, column=1, value=subtitle)
        c2.font = Font(name="Calibri", size=9, italic=True, color=GREY_TEXT)
        c2.alignment = Alignment(vertical="center", wrap_text=True)
        ws.row_dimensions[2].height = 26

    def header_row(ws, row, headers, widths):
        for j, (h, w) in enumerate(zip(headers, widths), 1):
            c = ws.cell(row=row, column=j, value=h)
            c.font = Font(name="Calibri", size=10, bold=True, color=CREAM)
            c.fill = PatternFill("solid", fgColor=INK)
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = Border(left=Side(style="thin", color=INK), right=Side(style="thin", color=INK),
                              top=Side(style="thin", color=INK), bottom=med)
            ws.column_dimensions[get_column_letter(j)].width = w
        ws.row_dimensions[row].height = 30

    # ====================================================================== feuille À visiter
    ws = wb.active
    ws.title = "À visiter"
    headers = [
        "N°", "Priorité", "Quartier (Hay)", "Enseigne / Nom", "Type", "Catégorie Google",
        "Adresse", "Téléphone", "Site web", "Note Google", "Distance stade (km)", "GPS (lat, lng)",
        "Google Maps", "Source", "N° liste initiale", "À vérifier", "Remarque", "Visité", "Notes terrain",
    ]
    widths = [5, 8.5, 23, 34, 21, 23, 40, 15.5, 22, 8, 9.5, 18, 13.5, 21, 8.5, 8.5, 42, 7, 26]
    title_block(
        ws, len(headers),
        "NOVAPUB — Prospection Fès : imprimeries, publicité & signalétique",
        "Ordre de visite conseillé : quartier par quartier, en partant du Stade du Complexe Sportif de Fès (Saiss). "
        "Cœur de cible « pub & impression » : imprimeries, enseignes / signalétique, sérigraphie, impression textile, agences pub & design. "
        "Priorité A = production · B = agences & design · C = fiche à vérifier. "
        f"Papeteries, librairies, cyber/copieurs et agences web/marketing : onglet « Hors cible ». Mise à jour : {TODAY} — {len(main_rows)} fiches.",
    )
    header_row(ws, 4, headers, widths)

    hay_tints = ["FFFFFF", "FAF7F0"]
    cur_hay = None
    band = -1
    for i, r in enumerate(main_rows):
        row = 5 + i
        if r["hay"] != cur_hay:
            cur_hay = r["hay"]
            band += 1
        fill = PatternFill("solid", fgColor=hay_tints[band % 2])
        vals = [
            r["no"], r["priority"], r["hay"], r["name"], r["type"], r["category"],
            r["address"], r["phone"], "", r["rating"], r["dist"], fmt_gps(r["lat"], r["lng"]),
            "Ouvrir", r["source"], (r["orig_no"] if r["orig_no"] else ""), r["flag"], r["remark"], "", "",
        ]
        for j, v in enumerate(vals, 1):
            c = ws.cell(row=row, column=j, value=v)
            c.font = Font(name="Calibri", size=9.5, color=INK)
            c.fill = fill
            c.border = border_all
            c.alignment = Alignment(vertical="top", wrap_text=j in (3, 4, 5, 6, 7, 9, 14, 17))
            if j in (1, 2, 10, 11, 15, 16, 18):
                c.alignment = Alignment(horizontal="center", vertical="top")
        # priority badge
        pc = ws.cell(row=row, column=2)
        pc.font = Font(name="Calibri", size=10, bold=True, color=INK)
        pc.fill = PatternFill("solid", fgColor={"A": AMBER_LIGHT, "B": CREAM_DARK, "C": GREY_LIGHT}.get(r["priority"], GREY_LIGHT))
        # flag
        if r["flag"]:
            fc = ws.cell(row=row, column=16)
            fc.fill = PatternFill("solid", fgColor=AMBER_LIGHT)
            fc.font = Font(name="Calibri", size=9.5, bold=True, color=INK)
        # numbers
        if r["rating"] is not None:
            ws.cell(row=row, column=10).number_format = "0.0"
        if r["dist"] is not None:
            ws.cell(row=row, column=11).number_format = "0.00"
        # hyperlinks
        if r["website"]:
            wc = ws.cell(row=row, column=9)
            wc.value = re.sub(r"^https?://(www\.)?", "", r["website"]).rstrip("/")[:34]
            wc.hyperlink = r["website"]
            wc.font = Font(name="Calibri", size=9, color=BLUE_LINK, underline="single")
        if r["maps"]:
            mc = ws.cell(row=row, column=13)
            mc.hyperlink = r["maps"]
            mc.font = Font(name="Calibri", size=9, color=BLUE_LINK, underline="single")
        # thick top border when hay changes (visual grouping)
        if i > 0 and main_rows[i - 1]["hay"] != r["hay"]:
            for j in range(1, len(headers) + 1):
                cc = ws.cell(row=row, column=j)
                b = cc.border
                cc.border = Border(left=b.left, right=b.right, top=Side(style="medium", color=AMBER), bottom=b.bottom)

        # hauteur de ligne estimée (texte enveloppé)
        wrap_cols = {3: widths[2], 4: widths[3], 5: widths[4], 6: widths[5], 7: widths[6],
                     9: 22, 14: 21, 17: widths[16]}
        nl = max(est_lines(ws.cell(row=row, column=j).value, w) for j, w in wrap_cols.items())
        ws.row_dimensions[row].height = min(78, max(15.5, nl * 12.2 + 2.5))

    last = 4 + len(main_rows)
    ws.auto_filter.ref = f"A4:S{last}"
    ws.freeze_panes = "E5"
    ws.sheet_view.showGridLines = False
    dv = DataValidation(type="list", formula1='"Oui,Non"', allow_blank=True)
    dv.error = "Répondre Oui ou Non"
    dv.errorTitle = "Visité"
    ws.add_data_validation(dv)
    dv.add(f"R5:R{last}")

    # ====================================================================== feuille Hors cible (annexe)
    wsa = wb.create_sheet("Hors cible")
    headers_a = ["N°", "Nom", "Type", "Catégorie Google", "Adresse", "Téléphone", "Site web", "Quartier",
                 "Distance stade (km)", "Motif hors cible", "Remarque", "N° liste initiale", "Source", "Google Maps"]
    widths_a = [6, 36, 21, 24, 42, 15.5, 22, 23, 9.5, 30, 48, 8.5, 21, 12]
    title_block(
        wsa, len(headers_a),
        "Annexe — fiches hors cible : papeteries, librairies, copie et marketing digital",
        "Ces fiches ne correspondent pas au cœur de cible « pub & impression » (pas d'impression publicitaire identifiée) : "
        "elles ne figurent pas dans les tournées. Papeteries, librairies, cyber / photocopies, agences web / marketing, "
        "déco / showroom et entrées de la liste initiale hors cœur y sont conservées pour traçabilité. À revoir au cas par cas.",
    )
    header_row(wsa, 4, headers_a, widths_a)
    cur_hay = None
    band = -1
    for i, r in enumerate(annex_rows):
        row = 5 + i
        if r["hay"] != cur_hay:
            cur_hay = r["hay"]
            band += 1
        fill = PatternFill("solid", fgColor=hay_tints[band % 2])
        vals = [r["no"], r["name"], r["type"], r["category"], r["address"], r["phone"], "", r["hay"],
                r["dist"], r["motif"], r["remark"], r.get("orig_no"), r["source"], "Ouvrir" if r["maps"] else ""]
        for j, v in enumerate(vals, 1):
            c = wsa.cell(row=row, column=j, value=v)
            c.font = Font(name="Calibri", size=9.5, color=INK)
            c.fill = fill
            c.border = border_all
            c.alignment = Alignment(vertical="top", wrap_text=j in (2, 3, 4, 5, 7, 8, 10, 11))
            if j in (1, 9, 12, 14):
                c.alignment = Alignment(horizontal="center", vertical="top")
        wsa.cell(row=row, column=10).fill = PatternFill("solid", fgColor=GREY_LIGHT)
        if r["dist"] is not None:
            wsa.cell(row=row, column=9).number_format = "0.00"
        if r["website"]:
            wc = wsa.cell(row=row, column=7)
            wc.value = re.sub(r"^https?://(www\.)?", "", r["website"]).rstrip("/")[:34]
            wc.hyperlink = r["website"]
            wc.font = Font(name="Calibri", size=9, color=BLUE_LINK, underline="single")
        if r["maps"]:
            mc = wsa.cell(row=row, column=14)
            mc.hyperlink = r["maps"]
            mc.font = Font(name="Calibri", size=9, color=BLUE_LINK, underline="single")
        nl = max(est_lines(wsa.cell(row=row, column=j).value, widths_a[j - 1]) for j in (2, 3, 4, 5, 8, 10, 11))
        wsa.row_dimensions[row].height = min(78, max(15.5, nl * 12.2 + 2.5))
    wsa.auto_filter.ref = f"A4:N{4 + len(annex_rows)}"
    wsa.freeze_panes = "C5"
    wsa.sheet_view.showGridLines = False

    # ====================================================================== feuille Exclus
    ws2 = wb.create_sheet("Exclus")
    headers2 = ["Réf.", "Nom", "Type", "Catégorie Google", "Adresse", "Téléphone", "Quartier", "Distance stade (km)",
                "Raison d'exclusion", "Détail", "Source", "Google Maps"]
    widths2 = [8, 36, 21, 24, 42, 15.5, 23, 9.5, 18, 54, 21, 12]
    title_block(
        ws2, len(headers2),
        "Fiches écartées — doublons, hors Fès, bruit et fiches douteuses",
        "Chaque entrée retirée est conservée ici avec sa raison, pour traçabilité. Source : liste initiale (fes pubs.docx) et ajouts Google Maps.",
    )
    header_row(ws2, 4, headers2, widths2)
    for i, r in enumerate(excl_rows):
        row = 5 + i
        ref = f"N° {r['orig_no']}" if r["orig_no"] else "Ajout"
        vals = [ref, r["name"], r["type"], r["category"], r["address"], r["phone"],
                r["hay"], r["dist"], r["flag"], r["remark"], r["source"], "Ouvrir" if r["maps"] else ""]
        for j, v in enumerate(vals, 1):
            c = ws2.cell(row=row, column=j, value=v)
            c.font = Font(name="Calibri", size=9.5, color=INK)
            c.border = border_all
            c.alignment = Alignment(vertical="top", wrap_text=j in (2, 3, 4, 5, 7, 10))
            if j in (1, 8, 12):
                c.alignment = Alignment(horizontal="center", vertical="top")
        ws2.cell(row=row, column=9).fill = PatternFill("solid", fgColor=RED_SOFT)
        ws2.cell(row=row, column=9).font = Font(name="Calibri", size=9.5, bold=True, color=INK)
        if r["dist"] is not None:
            ws2.cell(row=row, column=8).number_format = "0.00"
        if r["maps"]:
            mc = ws2.cell(row=row, column=12)
            mc.hyperlink = r["maps"]
            mc.font = Font(name="Calibri", size=9, color=BLUE_LINK, underline="single")
        nl = max(est_lines(ws2.cell(row=row, column=j).value, widths2[j - 1]) for j in (2, 3, 4, 5, 7, 10))
        ws2.row_dimensions[row].height = min(78, max(15.5, nl * 12.2 + 2.5))
    ws2.auto_filter.ref = f"A4:L{4 + len(excl_rows)}"
    ws2.freeze_panes = "C5"
    ws2.sheet_view.showGridLines = False

    # ====================================================================== feuille Synthèse
    ws3 = wb.create_sheet("Synthèse")
    ws3.sheet_view.showGridLines = False
    for col, w in zip("ABCDEFGH", [46, 12, 12, 12, 12, 16, 16, 16]):
        ws3.column_dimensions[col].width = w
    title_block(
        ws3, 8,
        "NOVAPUB — Synthèse de la prospection Fès",
        f"Mise à jour : {TODAY} · Point de départ : Stade du Complexe Sportif de Fès (Saiss) — 34.002638, -4.970113 · "
        "Périmètre : Fès et périphérie proche (Aïn Chkef commune, Oulad Tayeb).",
    )

    def block_title(row, text):
        c = ws3.cell(row=row, column=1, value=text)
        c.font = Font(name="Calibri", size=11, bold=True, color=CREAM)
        c.fill = PatternFill("solid", fgColor=INK)
        c.alignment = Alignment(vertical="center")
        for j in range(2, 9):
            ws3.cell(row=row, column=j).fill = PatternFill("solid", fgColor=INK)
        ws3.row_dimensions[row].height = 20

    def label_val(row, label, value, bold_value=False):
        a = ws3.cell(row=row, column=1, value=label)
        a.font = Font(name="Calibri", size=10, color=INK)
        a.alignment = Alignment(vertical="center", wrap_text=True)
        b = ws3.cell(row=row, column=2, value=value)
        b.font = Font(name="Calibri", size=10, bold=bold_value, color=INK)
        b.alignment = Alignment(horizontal="left", vertical="center")
        b.border = Border(bottom=thin)
        a.border = Border(bottom=thin)
        return b

    r = 4
    block_title(r, "Contact NOVAPUB")
    r += 1
    contact_rows = [
        ("WhatsApp", "+212 768 533 129", "https://wa.me/212768533129"),
        ("E-mail", "novapub.ma@gmail.com", "mailto:novapub.ma@gmail.com"),
        ("Instagram", "@nova_pub.ma — https://www.instagram.com/nova_pub.ma/", "https://www.instagram.com/nova_pub.ma/"),
        ("Site", "https://nova-pub.github.io/web/", "https://nova-pub.github.io/web/"),
    ]
    for label, value, link in contact_rows:
        a = ws3.cell(row=r, column=1, value=label)
        a.font = Font(name="Calibri", size=10, bold=True, color=INK)
        a.alignment = Alignment(vertical="center")
        a.border = Border(bottom=thin)
        b = ws3.cell(row=r, column=2, value=value)
        b.font = Font(name="Calibri", size=10, color=BLUE_LINK if label != "WhatsApp" else INK)
        b.alignment = Alignment(horizontal="left", vertical="center")
        b.hyperlink = link
        b.border = Border(bottom=thin)
        ws3.merge_cells(start_row=r, start_column=2, end_row=r, end_column=8)
        r += 1
    r += 1
    block_title(r, "Chiffres clés")
    r += 1
    n_init = sum(1 for x in excl_rows if x["source"] == "Liste initiale")
    init_total = 80
    n_init_dup = sum(1 for x in excl_rows if x["source"] == "Liste initiale" and x["flag"] == "Doublon")
    n_init_hors = sum(1 for x in excl_rows if x["source"] == "Liste initiale" and x["flag"] == "Hors Fès")
    n_init_kept = init_total - n_init_dup - n_init_hors
    n_init_annex = sum(1 for x in annex_rows if x["source"] == "Liste initiale")
    n_init_main = n_init_kept - n_init_annex
    n_google = sum(1 for x in main_rows if x["source"].startswith("Google Maps"))
    n_osm_kept = sum(1 for x in main_rows if x["source"].startswith("OpenStreetMap"))
    n_excl_other = len(excl_rows) - n_init
    kpis = [
        ("Entrées de la liste initiale (fes pubs.docx)", init_total),
        ("— doublons retirés", n_init_dup),
        ("— hors Fès retirés", n_init_hors),
        ("= entrées initiales retenues", n_init_kept),
        ("— dont basculées dans « Hors cible » (hors cœur pub & impression)", n_init_annex),
        ("= entrées initiales dans « À visiter »", n_init_main),
        ("Ajouts cœur de cible — Google Maps", n_google),
        ("Ajouts cœur de cible — OpenStreetMap (à confirmer)", n_osm_kept),
        ("TOTAL À VISITER (cœur pub & impression)", len(main_rows)),
        ("dont priorité A (production : imprimerie, enseignes, sérigraphie, textile)", sum(1 for x in main_rows if x["priority"] == "A")),
        ("dont priorité B (agences pub, design)", sum(1 for x in main_rows if x["priority"] == "B")),
        ("dont priorité C (fiches à vérifier)", sum(1 for x in main_rows if x["priority"] == "C")),
        ("dont « À vérifier »", sum(1 for x in main_rows if x["flag"])),
        ("Annexe « Hors cible » (papeteries, librairies, copie, digital…)", len(annex_rows)),
        ("Fiches écartées (doublons, hors Fès, bruit)", len(excl_rows)),
    ]
    for lab, val in kpis:
        label_val(r, lab, val, bold_value=(lab.startswith("TOTAL") or lab.startswith("=")))
        r += 1

    # quartiers
    r += 1
    block_title(r, "Répartition par quartier — ordre de visite conseillé (du plus proche du stade au plus loin)")
    r += 1
    hdr = ["Quartier (Hay)", "Fiches", "Priorité A", "Priorité B", "Priorité C", "À vérifier",
           "Distance médiane (km)", "Distance min–max (km)"]
    for j, h in enumerate(hdr, 1):
        c = ws3.cell(row=r, column=j, value=h)
        c.font = Font(name="Calibri", size=9.5, bold=True, color=INK)
        c.fill = PatternFill("solid", fgColor=CREAM_DARK)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = border_all
    ws3.row_dimensions[r].height = 28
    r += 1
    for rank, h in enumerate(hay_order, 1):
        rows = by_hay[h]
        ds = [x["dist"] for x in rows if x["dist"] is not None]
        vals = [
            f"{rank}. {h}", len(rows),
            sum(1 for x in rows if x["priority"] == "A"),
            sum(1 for x in rows if x["priority"] == "B"),
            sum(1 for x in rows if x["priority"] == "C"),
            sum(1 for x in rows if x["flag"]),
            median(ds), f"{min(ds):.2f} – {max(ds):.2f}",
        ]
        for j, v in enumerate(vals, 1):
            c = ws3.cell(row=r, column=j, value=v)
            c.font = Font(name="Calibri", size=9.5, color=INK)
            c.border = border_all
            c.alignment = Alignment(horizontal="left" if j == 1 else "center", vertical="center")
        ws3.cell(row=r, column=1).font = Font(name="Calibri", size=9.5, bold=True, color=INK)
        ws3.cell(row=r, column=7).number_format = "0.00"
        r += 1

    # types
    r += 1
    block_title(r, "Répartition par type de point de vente")
    r += 1
    for j, h in enumerate(["Type", "Fiches", "Priorité (type)", "Part"], 1):
        c = ws3.cell(row=r, column=j, value=h)
        c.font = Font(name="Calibri", size=9.5, bold=True, color=INK)
        c.fill = PatternFill("solid", fgColor=CREAM_DARK)
        c.border = border_all
        c.alignment = Alignment(horizontal="center" if j > 1 else "left", vertical="center")
    r += 1
    tc = Counter(x["type"] for x in main_rows)
    total = len(main_rows)
    for t in TYPE_ORDER + [t for t in tc if t not in TYPE_ORDER]:
        if not tc.get(t):
            continue
        vals = [t, tc[t], PRIORITY.get(t, "C"), tc[t] / total if total else 0]
        for j, v in enumerate(vals, 1):
            c = ws3.cell(row=r, column=j, value=v)
            c.font = Font(name="Calibri", size=9.5, color=INK)
            c.border = border_all
            c.alignment = Alignment(horizontal="left" if j == 1 else "center", vertical="center")
        ws3.cell(row=r, column=4).number_format = "0%"
        r += 1
    c = ws3.cell(row=r, column=1, value="Priorité indicative par type ; une fiche marquée « À vérifier » est classée en priorité C.")
    c.font = Font(name="Calibri", size=8.5, italic=True, color=GREY_TEXT)
    r += 1

    # sources
    r += 1
    block_title(r, "Origine des fiches")
    r += 1
    for s, n in Counter(x["source"] for x in main_rows).most_common():
        label_val(r, s, n)
        r += 1

    # hors cible
    r += 1
    block_title(r, "Hors cible — répartition par motif (détail dans l'onglet « Hors cible »)")
    r += 1
    for s, n in Counter(x["motif"] for x in annex_rows).most_common():
        label_val(r, s, n)
        r += 1

    # exclusions
    r += 1
    block_title(r, "Exclusions (détail dans l'onglet « Exclus »)")
    r += 1
    for s, n in Counter(x["flag"] for x in excl_rows).most_common():
        label_val(r, s, n)
        r += 1

    # méthode
    r += 1
    block_title(r, "Méthode & limites")
    r += 1
    notes = [
        "1. Les 80 entrées de « fes pubs.docx » ont été ouvertes une par une sur Google Maps (catégorie, adresse, téléphone, statut, note).",
        "2. Doublons retirés : n°55 = n°6 (Flyprint) et n°53 = n°36 (Sakura Pi print). Hors Fès : n°79 (Meknès) et n°80 (El-Hajeb).",
        "3. Ajouts : recherches Google Maps en français et en arabe (imprimerie, imprimeur, agence de publicité, enseignes, sérigraphie, textile, marketing, graphisme, papeterie, photocopie, objets pub, stands…), puis vérification des catégories et exclusion du bruit (MLM, locations, vêtements…).",
        "4. Compléments OpenStreetMap : uniquement les fiches sans équivalent Google, marquées « à confirmer » (pas de téléphone/horaires vérifiés).",
        "5. Distances : vol d'oiseau (Haversine) depuis le Stade du Complexe Sportif de Fès (Saiss). L'ordre de visite est donné par quartier, du plus proche au plus loin, puis par distance croissante dans chaque quartier.",
        "6. Les quartiers sont indicatifs (croisement limites OSM et adresses Google) : à ajuster selon la réalité du terrain.",
        "7. Onglet « À visiter » = cœur de cible « pub & impression » uniquement : imprimeries, enseignes / signalétique, sérigraphie, impression textile, agences de publicité, studios de design. Les papeteries, librairies, cyber / photocopies et agences web / marketing digital sont basculés dans l'onglet « Hors cible » (pas de tournée).",
        "8. Les 4 entrées de la liste initiale hors cœur (showroom, déco, marketing) sont basculées dans l'onglet « Hors cible » avec leur n° initial, tout comme 8 ajouts Google nommés librairie / papeterie / copie sans mention d'impression.",
        "9. Les doubles activités « Imprimerie Papeterie X » / « مطبعة ومكتبة » restent dans « À visiter » mais sont marquées « À vérifier » (priorité C) : vérifier la part réelle d'impression publicitaire.",
        "10. Une fiche marquée « À vérifier » (enseigne douteuse, doublon probable, fiche OpenStreetMap non recoupée) est classée en priorité C : à confirmer rapidement avant d'y consacrer une tournée.",
        "11. Plusieurs commerces partageant le même point GPS Google (El Andalous, Delta Pub, etc.) sont signalés dans la colonne Remarque : leurs coordonnées sont approximatives.",
    ]
    for n in notes:
        c = ws3.cell(row=r, column=1, value=n)
        ws3.merge_cells(start_row=r, start_column=1, end_row=r, end_column=8)
        c.font = Font(name="Calibri", size=9, color=GREY_TEXT)
        c.alignment = Alignment(vertical="top", wrap_text=True)
        ws3.row_dimensions[r].height = 26
        r += 1

    # impression (paysage, ajusté à la largeur)
    for sh in wb.worksheets:
        sh.page_setup.orientation = "landscape"
        sh.page_setup.fitToWidth = 1
        sh.page_setup.fitToHeight = 0
        sh.sheet_properties.pageSetUpPr.fitToPage = True
        sh.print_options.horizontalCentered = True
    ws.print_title_rows = "4:4"

    wb.properties.creator = "NOVAPUB"
    wb.properties.lastModifiedBy = "NOVAPUB"
    wb.properties.title = "NOVAPUB — Prospection Fès : imprimeries, publicité & signalétique"
    wb.properties.subject = "Liste de prospection terrain — Fès (quartier par quartier depuis le stade)"
    wb.properties.description = (
        f"{n_init_main} entrées de la liste initiale + {len(main_rows) - n_init_main} ajouts ciblés pub & impression "
        f"({len(main_rows)} à visiter) — {len(annex_rows)} fiches hors cible en annexe — mise à jour {TODAY}"
    )
    wb.save(OUT)
    sanitize_xlsx(OUT)


def sanitize_xlsx(path):
    """Retire la signature de la bibliothèque openpyxl du paquet (docProps/app.xml)."""
    import zipfile
    tmp = path.with_suffix(".tmp.xlsx")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == "docProps/app.xml":
                data = data.replace(b"Microsoft Excel Compatible / Openpyxl 3.1.5", b"Microsoft Excel")
                data = data.replace(b"Openpyxl 3.1.5", b"Microsoft Excel")
                data = re.sub(rb"<AppVersion>[^<]*</AppVersion>", b"<AppVersion>16.0300</AppVersion>", data)
            zout.writestr(item, data)
    tmp.replace(path)


def main():
    main_rows, annex_rows, excl_rows, hay_order, stats, by_hay, median = build()
    build_workbook(main_rows, annex_rows, excl_rows, hay_order, stats, by_hay, median)
    print(f"OK — {len(main_rows)} fiches à visiter, {len(annex_rows)} hors cible, {len(excl_rows)} exclues -> {OUT}")
    print("Quartiers :", " → ".join(hay_order))
    print("Review :", REVIEW)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Build the ready-to-paste WhatsApp Business catalogue deliverables.

Inputs (read-only):
  - tools/.build/wa/manifest.json  (64 curated 800x800 JPGs, slug + source image index)
  - assets/data/p/<slug>.json       (our product records)

Outputs:
  - docs/whatsapp-catalog.md        (copy/paste guide, FR + AR)
  - prospection/whatsapp_catalogue.csv  (UTF-8 BOM, ';' separated)

The 64 photos and the 640x640 profile PNG already live in assets/img/wa/.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "tools/.build/wa/manifest.json"
OUT_MD = ROOT / "docs/whatsapp-catalog.md"
OUT_CSV = ROOT / "prospection/whatsapp_catalogue.csv"
SITE = "https://nova-pub.github.io/web/"
IMG_BASE = SITE + "assets/img/wa/"
PROFILE_IMG = IMG_BASE + "whatsapp-profile.png"

CATS = {
    "supports-souples": ("Supports souples", "الدعامات اللينة",
                         "Vinyles, bâches, canvas, films spéciaux",
                         "فينيل، بشوت، قماش، أفلام خاصة"),
    "supports-rigides": ("Supports rigides", "الدعامات الصلبة",
                         "Plexiglas, PVC, aluminium composite, polycarbonate",
                         "بلكسيغلاس، PVC، ألمنيوم مركب، بولي كربونات"),
    "support-plv-presentoirs": ("PLV & présentoirs", "دعامات العرض",
                                "Roll-ups, stands, cadres, trophées",
                                "رول أب، ستاندات، إطارات، كؤوس"),
    "eclairage-solutions-led": ("Éclairage & LED", "الإضاءة و LED",
                                "Néons, rubans, modules, pixels",
                                "نيون، شرائط، وحدات، بكسل"),
    "consommables": ("Consommables", "المستهلكات",
                     "Encres, cartes PVC, mugs, films",
                     "أحبار، بطاقات PVC، أكواب، أفلام"),
    "colles-adhesifs": ("Colles & adhésifs", "اللواصق والغراء",
                        "Fixation, montage, rubans double face",
                        "تثبيت، تركيب، شرائط مزدوجة"),
    "outillages-equipements": ("Outillages & équipements", "العُدد والتجهيزات",
                               "Presses, pinces, cutters, plieuses",
                               "مكابس، كماشات، قواطع، آلات ثني"),
    "accessoires-divers": ("Accessoires & divers", "الملحقات ومتفرقات",
                           "Fixations, badges, entretoises",
                           "تثبيتات، شارات، فواصل"),
}

# Short FR / AR descriptions, each written to fit WhatsApp's 256-character limit.
# "Prix sur devis." / "السعر حسب الطلب." is appended automatically if absent.
DESC = {
    # ---------------- supports souples
    "orajet": (
        "Vinyle adhésif imprimable ORAJET en rouleaux de 50 m, largeurs 105 à 160 cm, finitions mat, brillant ou transparent, dos blanc, gris ou transparent.",
        "فينيل لاصق قابل للطباعة ORAJET، لفائف 50 م وعرض 105 إلى 160 سم، تشطيب مطفي أو لامع أو شفاف، ظهر أبيض أو رمادي أو شفاف.",
    ),
    "oracal-651-vinyle-de-decoupe": (
        "Vinyle de découpe ORACAL 651, épaisseur 70 µm, adhésif permanent, liner siliconé 137 g/m². Largeurs 0,63 et 1,26 m, plusieurs coloris.",
        "فينيل قص ORACAL 651 بسماكة 70 ميكرون ولاصق دائم وبطانة سيليكونية 137 غ/م²، عرض 0,63 أو 1,26 م بعدة ألوان.",
    ),
    "bche-enduite-de-pvc-imprimable": (
        "Bâche enduite 440 g/m² en 50 m, largeurs de 50 à 320 cm, finitions brillante ou mate, compatible solvant, éco-solvant et latex.",
        "باشة مغطاة 440 غ/م²، لفائف 50 م بعرض 50 إلى 320 سم، تشطيب لامع أو مطفي، متوافقة مع أحبار المذيب والإيكو سولفنت واللاتكس.",
    ),
    "canvas-coton-imprimable": (
        "Canvas poly-coton 360 g/m² imprimable, finition recto blanc mat, rouleaux de 40 m en 110 ou 152 cm, encres aqueuses et éco-solvant.",
        "قماش كانفاس بولي-قطن 360 غ/م² قابل للطباعة، وجه أبيض مطفي، لفائف 40 م بعرض 110 أو 152 سم، لأحبار الماء والإيكو سولفنت.",
    ),
    "one-way-vision-microperfor": (
        "One Way Vision perforé 40 % (1,5 mm), film 160 µm à adhésif permanent, largeurs 0,98 à 1,52 m, pour vitrines et surfaces vitrées.",
        "فيلم One Way Vision مثقب 40٪ (1,5 مم) بسماكة 160 ميكرون ولاصق دائم، عرض 0,98 إلى 1,52 م، لواجهات المحلات والزجاج.",
    ),
    "flex-thermocollant-metallique": (
        "Flex thermocollant métallisé (doré ou argenté), 50–80 µm, découpe plotter en miroir, pose 150–170 °C pendant 10 à 17 secondes.",
        "فليكس حراري معدني (ذهبي أو فضي) 50–80 ميكرون، قص بالبلوتر بالمرآة، كي 150–170 °م لمدة 10 إلى 17 ثانية.",
    ),
    "film-pvc-backlit": (
        "Film PVC Backlit 180 g/m², finition mate, rouleaux de 100 m en largeurs 0,9 à 2,2 m, pour impressions rétroéclairées.",
        "فيلم PVC Backlit بوزن 180 غ/م² وتشطيب مطفي، لفائف 100 م بعرض 0,9 إلى 2,2 م للطباعة المضيئة من الخلف.",
    ),
    "film-magnetique": (
        "Film magnétique imprimable, finition mate, 1 m × 30 m, épaisseurs 300, 500 ou 800 µm, plage de température -20 à 50 °C.",
        "فيلم مغناطيسي قابل للطباعة، تشطيب مطفي، مقاس 1 × 30 م، سماكة 300 أو 500 أو 800 ميكرون، يتحمل من -20 إلى 50 °م.",
    ),
    # ---------------- supports rigides
    "alucobond-pliable": (
        "Panneau composite aluminium pliable 4 mm, finitions mat, brillant, brossé, métallique ou faux bois, formats 1,5 × 2 m et 1,5 × 4 m.",
        "لوح ألمنيوم مركب قابل للطي بسماكة 4 مم، تشطيب مطفي أو لامع أو مصقول أو معدني أو خشبي، مقاس 1,5 × 2 م و1,5 × 4 م.",
    ),
    "plexiglass-colore-pmma": (
        "Plexiglas coulé PMMA coloré, 3 mm, transparent ou translucide, surface lisse et brillante, large choix de teintes et de marques.",
        "بلكسيغلاس مصبوب PMMA ملون بسماكة 3 مم، شفاف أو نصف شفاف، سطح أملس ولامع، تشكيلة واسعة من الألوان والعلامات.",
    ),
    "plexiglas-extrude": (
        "Plexiglas extrudé de 2 à 10 mm, plaques 2050 × 3050 mm, coloris opal ou transparent, découpe aux dimensions possibles.",
        "بلكسيغلاس مبثوق من 2 إلى 10 مم، ألواح 2050 × 3050 مم، لون أوبال أو شفاف، مع إمكانية القص حسب المقاس.",
    ),
    "lexan": (
        "Polycarbonate Lexan en 6 ou 10 mm, format 2,1 × 5,8 m ou sur mesure, transparent, blanc, sablé, bleu, vert ou bronze.",
        "بولي كربونات Lexan بسماكة 6 أو 10 مم، مقاس 2,1 × 5,8 م أو حسب الطلب، شفاف أو أبيض أو مصنفر أو أزرق أو أخضر أو برونزي.",
    ),
    "forex-pvc": (
        "Plaque Forex PVC expansé blanc mat, épaisseur 3 à 30 mm, format 2050 × 3050 mm, surface lisse adaptée à l'impression.",
        "لوح Forex PVC رغوي أبيض مطفي، سماكة 3 إلى 30 مم، مقاس 2050 × 3050 مم، سطح أملس مناسب للطباعة.",
    ),
    "plaque-effet-marbre": (
        "Plaque effet marbre en PVC rigide, environ 3 mm, format 1220 × 2800 mm, finition haute brillance pour la décoration.",
        "لوح تأثير الرخام من PVC الصلب بسماكة حوالي 3 مم، مقاس 1220 × 2800 مم، تشطيب لامع عالي للديكور.",
    ),
    "plexiglas-miroir-infini": (
        "Plexiglas miroir infini 2,5 mm, plaque 1,22 × 2,44 m, finition miroir argenté pour enseignes et habillage décoratif.",
        "بلكسيغلاس مرآة لا نهائية بسماكة 2,5 مم، لوح 1,22 × 2,44 م، تشطيب مرآة فضي للواجهات والتغليف الديكوري.",
    ),
    "plexiglass-transparent-pmma": (
        "Plexiglas coulé PMMA transparent/cristal, 3 à 20 mm, surface lisse et brillante, transmission lumineuse jusqu'à environ 92 %.",
        "بلكسيغلاس مصبوب PMMA شفاف/كريستال من 3 إلى 20 مم، سطح أملس ولامع، نفاذية ضوء تصل إلى نحو 92٪.",
    ),
    # ---------------- PLV
    "roll-up-standard": (
        "Roll-Up Standard 85 × 200 cm (aussi 120 et 150 cm), bâche imprimable, housse de transport incluse.",
        "رول أب ستاندرد 85 × 200 سم (أيضاً 120 و150 سم)، مع حافظة نقل.",
    ),
    "roll-up-luxe": (
        "Roll-Up Luxe 85 × 200 cm, bâche 440 g ou papier plastifié, housse de transport renforcée.",
        "رول أب فاخر 85 × 200 سم، باشة 440 غ أو ورق مغلف، مع حافظة نقل مقواة.",
    ),
    "x-banner-stand": (
        "X-Banner Standard 60 × 160 à 120 × 200 cm, toile PVC 340 g ou Jet Tex, 4 œillets métalliques, housse matelassée.",
        "إكس بانر ستاندرد من 60 × 160 إلى 120 × 200 سم، قماش PVC 340 غ أو Jet Tex، 4 حلقات معدنية وحافظة مبطنة.",
    ),
    "pop-up": (
        "Stand Pop-Up 2 × 3 m ou 3 × 3 m, structure dépliante avec sac de transport.",
        "ستاند Pop-Up بمقاس 2 × 3 م أو 3 × 3 م، هيكل قابل للطي مع حقيبة نقل.",
    ),
    "photocall": (
        "Photocall personnalisable 244 × 244 cm ou 244 × 300 cm, livré avec sac de transport.",
        "فوتوكول قابل للتخصيص بمقاس 244 × 244 سم أو 244 × 300 سم، مع حقيبة نقل.",
    ),
    "porte-affiche-sur-pied": (
        "Porte-affiche sur pied réglable de 90 à 135 cm, portrait ou paysage, formats A4/A3, finitions argentée ou noire.",
        "حامل ملصقات على قدم قابل للتعديل من 90 إلى 135 سم، عمودي أو أفقي، مقاسات A4/A3، فضي أو أسود.",
    ),
    "cadre-clic-clac": (
        "Cadre clic-clac à ouverture rapide, portrait ou paysage, fixation murale ou sur pied, formats A5 à A0.",
        "إطار كليك-كلاك بفتح سريع، عمودي أو أفقي، تثبيت على الحائط أو على قدم، مقاسات A5 إلى A0.",
    ),
    "trophee-cristal": (
        "Trophée cristal personnalisable par gravure laser 2D/3D ou sablage, présenté en coffret.",
        "كأس كريستال قابل للتخصيص بالنقش بالليزر 2D/3D أو بالسفع، معبأ في علبة هدايا.",
    ),
    # ---------------- LED
    "neon-led-flexible": (
        "Néon LED flexible 12 V IP65, découpe 1 cm, blanc froid, blanc chaud, jaune doré et autres teintes, pour enseignes et décorations.",
        "نيون LED مرن 12 فولت IP65، قص كل 1 سم، أبيض بارد أو دافئ أو أصفر ذهبي وألوان أخرى للإشارات والديكور.",
    ),
    "ruban-led-silicone-220-v": (
        "Ruban LED COB 220 V, 12 W/m, IP65, rouleau de 100 m, blanc froid 6500 K, 4000 K, 3000 K ou doré.",
        "شريط LED COB 220 فولت، 12 واط/م، IP65، لفافة 100 م، أبيض بارد 6500 ك أو 4000 ك أو 3000 ك أو ذهبي.",
    ),
    "module-led-lunix-3-points": (
        "Module LED 3 points LUNIX, SMD2835, 12 V DC, 1,8 W, IP65, plusieurs couleurs pour enseignes lumineuses.",
        "وحدة LED ثلاث نقاط LUNIX، SMD2835، 12 فولت، 1,8 واط، IP65، بعدة ألوان للوحات المضيئة.",
    ),
    "module-led-serie-p-copie-mvpunu6t": (
        "Module LED RGB 5 V DC, angle 160° × 140°, IP65 extérieur, rafraîchissement ≥ 1 920 Hz, pas P10 à P2,5.",
        "وحدة LED RGB 5 فولت، زاوية 160° × 140°، IP65 للخارج، تردد ≥ 1920 هرتز، بدءاً من P10 إلى P2,5.",
    ),
    "guirlande-led-rgb-220-v-wireless": (
        "Guirlande LED RGB 220 V, 12 W/m, IP67, rouleau de 100 m pour façades et décors lumineux.",
        "سلسلة LED RGB 220 فولت، 12 واط/م، IP67، لفافة 100 م للواجهات والديكور المضيء.",
    ),
    "cabinet-led-outdoor": (
        "Cabinet LED extérieur 96 × 96 cm, panneaux assemblés, montage mural, maintenance avant ou arrière, ventilateur et fixations.",
        "كابينة LED خارجية 96 × 96 سم، ألواح مجمعة، تثبيت حائطي، صيانة من الأمام أو الخلف، مروحة ومسامير.",
    ),
    "pixel-led-multicolore": (
        "Pixel LED full color 12 V DC, 0,3 W, Ø 12 mm, IP65, pour écrans et animations lumineuses.",
        "بكسل LED كامل الألوان 12 فولت، 0,3 واط، قطر 12 مم، IP65، للشاشات والعروض الضوئية.",
    ),
    "ruban-led-cob-12-v": (
        "Ruban LED COB 12 V, 280 à 320 LED/m, 20 W/m, pas de coupe 1 cm, blanc froid, 4000 K, 3000 K ou doré.",
        "شريط LED COB 12 فولت، 280 إلى 320 LED/م، 20 واط/م، قص كل 1 سم، أبيض بارد أو 4000 ك أو 3000 ك أو ذهبي.",
    ),
    # ---------------- consommables
    "encre-dtf": (
        "Encre DTF en bidons de 1 L, séchage rapide, pour textiles, cuir et imprimantes Epson L1800/L805, 5 couleurs dont blanc.",
        "حبر DTF في عبوات 1 لتر، جفاف سريع، للأقمشة والجلد وطابعات Epson L1800/L805، 5 ألوان منها الأبيض.",
    ),
    "encre-galaxy": (
        "Encre éco-solvant GALAXY pour têtes DX5, pigmentaire, caisse de 20 L, durée d'utilisation 1 an.",
        "حبر إيكو سولفنت GALAXY لرؤوس DX5، صبغي، صندوق 20 لتر، مدة صلاحية سنة.",
    ),
    "encre-de-sublimation-compatible-epson": (
        "Encre de sublimation compatible Epson (SC-F500, L13…), cyan, magenta, jaune, noir, en 100 ou 127 ml.",
        "حبر تسامي متوافق مع Epson (SC-F500، L13…)، سماوي وأرجواني وأصفر وأسود، 100 أو 127 مل.",
    ),
    "carte-pvc": (
        "Carte PVC format CR80 (85,6 × 54 mm), 0,76 mm, finition mate, compatible imprimantes à cartes et jet d'encre.",
        "بطاقة PVC بمقاس CR80 (85,6 × 54 مم)، سماكة 0,76 مم، تشطيب مطفي، متوافقة مع طابعات البطاقات والحبر النافث.",
    ),
    "mug-de-sublimation": (
        "Mug de sublimation blanc, revêtement polyester, 180–200 °C pendant 150–180 s, plusieurs versions (magique, intérieur coloré).",
        "كوب تسامي أبيض بطبقة بوليستر، 180–200 °م لمدة 150–180 ثانية، بعدة إصدارات (سحري أو بداخل ملون).",
    ),
    "film-de-lamination": (
        "Film de lamination brillant en 32 cm de largeur, pour protection et finition des impressions.",
        "فيلم تغليف لامع بعرض 32 سم لحماية الطباعة وتحسين مظهرها.",
    ),
    "oeillets-metalliques": (
        "Œillets métalliques argentés Ø 10 ou 12 mm, pour presses manuelles, conditionnements de 500 ou 1 000 pièces.",
        "حلقات معدنية فضية قطر 10 أو 12 مم للصحافات اليدوية، عبوات 500 أو 1000 قطعة.",
    ),
    "film-dtf": (
        "Film DTF 75 à 100 µm, mat ou brillant, transfert 140–160 °C pendant 15–20 s, rouleaux de 30 ou 60 cm.",
        "فيلم DTF سماكة 75 إلى 100 ميكرون، مطفي أو لامع، كبس 140–160 °م لمدة 15–20 ثانية، لفائف 30 أو 60 سم.",
    ),
    # ---------------- colles
    "colle-uv": (
        "Colle UV en flacon de 100 ml, liquide transparent incolore, polymérisation 1 000 mJ/cm², viscosité 500–1 500 mPa·s.",
        "غراء UV في قارورة 100 مل، سائل شفاف عديم اللون، تصلب 1000 ميلي جول/سم²، لزوجة 500–1500 mPa·s.",
    ),
    "badge-copie-mwcdw28x": (
        "Résine époxy transparente bicomposant A + B pour collage et enrobage, séchage solide et transparent.",
        "راتنج إيبوكسي شفاف ثنائي المكون A + B للصق والتغليف، يجف صلباً وشفافاً.",
    ),
    "soudal-mastics-colles-copie-mw6bvek0": (
        "Colle de montage SOUDAL Fix ALL Turbo, sans solvant, adhère PVC, métal, bois, verre et béton, prise 20–30 min, blanc, transparent ou noir.",
        "غراء تركيب SOUDAL Fix ALL Turbo خالٍ من المذيبات، يلصق PVC والمعادن والخشب والزجاج والخرسانة، جفاف 20–30 دقيقة، أبيض أو شفاف أو أسود.",
    ),
    "soudal-mitre-kit": (
        "Mitre Kit SOUDAL cyanoacrylate + activateur, temps ouvert ~4 s, séchage ~1 min, 50 g + 200 ml ou 100 g + 400 ml.",
        "Mitre Kit من SOUDAL سيانوأكريلات مع منشط، زمن مفتوح ~4 ثوانٍ، جفاف ~دقيقة، عبوات 50 غ + 200 مل أو 100 غ + 400 مل.",
    ),
    "ruban-adhesif-double-face-copie-mw6iissb": (
        "Ruban adhésif double face 3M, 19 mm × 33 m (longueurs 5 à 50 m), tenue de -20 à +90 °C.",
        "شريط لاصق مزدوج الوجه 3M، 19 مم × 33 م (أطوال 5 إلى 50 م)، يتحمل من -20 إلى +90 °م.",
    ),
    "ruban-adhesif-double-face": (
        "Ruban adhésif double face transparent, largeurs 10, 15 ou 20 mm, rouleaux de 50 m, tenue de -20 à +90 °C.",
        "شريط لاصق مزدوج الوجه شفاف، عرض 10 أو 15 أو 20 مم، لفائف 50 م، يتحمل من -20 إلى +90 °م.",
    ),
    "den-braven-mastics-colles-hybrides-copie-mw6mhx8j": (
        "Colle de montage DEN BRAVEN High Tack, polymère hybride, cartouche de 290 ml, blanc ou noir, intérieur et extérieur.",
        "غراء تركيب DEN BRAVEN High Tack، بوليمر هجين، خرطوش 290 مل، أبيض أو أسود، للداخل والخارج.",
    ),
    "soudal-mastics-colles-copie-mw6bvek0-copie-mw6gez51": (
        "Colle de montage SOUDAL Fix ALL High Tack en cartouche, forte adhérence sur la plupart des supports, blanc ou noir.",
        "غراء تركيب SOUDAL Fix ALL High Tack في خرطوش، التصاق قوي على معظم الأسطح، أبيض أو أسود.",
    ),
    # ---------------- outillage
    "presse-a-chaud-5-en-1": (
        "Presse à chaud 5-en-1, plateau 38 × 38 cm, 0–250 °C, minuterie 0–999 s, écran numérique, environ 22,7 kg.",
        "مكبس حراري 5 في 1، سطح 38 × 38 سم، 0–250 °م، مؤقت 0–999 ثانية، شاشة رقمية، وزن ~22,7 كغ.",
    ),
    "presse-a-chaud": (
        "Presse à chaud plate jusqu'à 250 °C, minuterie 0–999 s, formats 40 × 40, 40 × 60 ou 60 × 80 cm.",
        "مكبس حراري مسطح حتى 250 °م، مؤقت 0–999 ثانية، مقاسات 40 × 40 أو 40 × 60 أو 60 × 80 سم.",
    ),
    "presse-a-oeillets-semi-automatique": (
        "Presse à œillets semi-automatique, 60 poses/min, œillets de 4 à 12 mm, 440 × 380 × 330 mm, 9,5 kg.",
        "مكبس حلقات نصف أوتوماتيكي، 60 عملية/دقيقة، حلقات من 4 إلى 12 مم، 440 × 380 × 330 مم، 9,5 كغ.",
    ),
    "pince-a-oeillets": (
        "Pince à œillets manuelle de 15 cm, 140 g, compatible œillets plastique et métal.",
        "كماشة حلقات يدوية 15 سم، 140 غ، متوافقة مع الحلقات البلاستيكية والمعدنية.",
    ),
    "machine-de-decoupe-de-cartes-pvc": (
        "Machine de découpe de cartes PVC au format CR80 (85,6 × 54 mm), coins arrondis, lame acier trempé, manuelle.",
        "آلة قص بطاقات PVC بمقاس CR80 (85,6 × 54 مم)، زوايا مستديرة، شفرة فولاذ مقسى، يدوية.",
    ),
    "plieuse-manuelle-pour-lettres-en-plexiglas": (
        "Plieuse manuelle pour lettres en Plexiglas, jusqu'à 3 mm, plaque 100 × 50 × 2 mm, chauffe 200 °C, 220 V.",
        "آلة ثني يدوية لحروف البلكسيغلاس حتى 3 مم، لوح 100 × 50 × 2 مم، تسخين 200 °م، 220 فولت.",
    ),
    "cutter-plexiglas": (
        "Cutter Plexiglas 15,2 cm, poignée plastique et lame acier haute teneur en carbone pour coupes droites.",
        "قاطع بلكسيغلاس 15,2 سم، مقبض بلاستيكي وشفرة فولاذ عالي الكربون للقص المستقيم.",
    ),
    "rouleau-de-soudage-pour-bache": (
        "Rouleau de soudage à main pour bâches, environ 40 × 32 mm, couleur rouge.",
        "أسطوانة لحام يدوية للبشوت، حوالي 40 × 32 مم، لون أحمر.",
    ),
    # ---------------- accessoires
    "kit-de-suspension": (
        "Kit de suspension avec câble Ø 2 mm et longueur 1 m pour affichage suspendu.",
        "طقم تعليق بكابل قطر 2 مم وطول 1 م للعرض المعلق.",
    ),
    "aimant-pour-badge": (
        "Aimant pour badge, fermeture magnétique 2 ou 3 aimants, dimensions 13 × 30 mm ou 13 × 45 mm, argent ou noir.",
        "مغناطيس للشارة، إغلاق مغناطيسي بمغناطيسين أو ثلاثة، مقاس 13 × 30 مم أو 13 × 45 مم، فضي أو أسود.",
    ),
    "badge-copie-mwcdw28x-copie-mwcdw794": (
        "Badge rond à épingle pour porte-nom et badges événementiels.",
        "شارة مستديرة بدبوس للاسم والمناسبات.",
    ),
    "entretoise-pour-fixations-murales": (
        "Entretoise pour fixation murale, à visser ou à coller, inox, boîte de 250 pièces, Ø 12, 16 ou 19 mm.",
        "فاصل للتثبيت الحائطي، بالبراغي أو باللصق، إينوكس، علبة 250 قطعة، قطر 12 أو 16 أو 19 مم.",
    ),
    "ruban-adhesif-decoratif": (
        "Ruban adhésif décoratif doré ou argenté miroir, largeur 10 à 50 mm, rouleaux de 50 m.",
        "شريط لاصق ديكوري ذهبي أو فضي مرآة، عرض 10 إلى 50 مم، لفائف 50 م.",
    ),
    "support-d-etagere": (
        "Support d'étagère pour plaque de 4 à 8 mm, perçage 8 mm, fixation par vis, écartement du mur 25 mm, Ø 18 mm.",
        "حامل رف للألواح من 4 إلى 8 مم، ثقب 8 مم، تثبيت بالبراغي، مسافة عن الحائط 25 مم، قطر 18 مم.",
    ),
    "badge-copie-mw3xc6x7": (
        "Badge inox 25 × 75 mm, épaisseur 0,5 à 1 mm, finitions doré, argenté ou bleu miroir.",
        "شارة إينوكس 25 × 75 مم، سماكة 0,5 إلى 1 مم، تشطيب ذهبي أو فضي أو أزرق مرآة.",
    ),
    "cache-vis-copie-mw3vy169": (
        "Cache-vis inox Ø 12 à 24 mm, protège les fixations et empêche l'accès non autorisé.",
        "غطاء براغي إينوكس قطر 12 إلى 24 مم، يحمي التثبيت ويمنع العبث.",
    ),
}

FR_PRICE = "Prix sur devis."
AR_PRICE = "السعر حسب الطلب."


def with_price(text: str, suffix: str) -> str:
    text = " ".join(text.split())
    if suffix not in text and suffix.rstrip(".") not in text:
        text = f"{text.rstrip('. ')}. {suffix}" if suffix == FR_PRICE else f"{text.rstrip('. ')}. {suffix}"
    return text


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    rows = []
    missing = []
    for root, items in manifest.items():
        for it in items:
            slug = it["slug"]
            if slug not in DESC:
                missing.append(slug)
                continue
            rec = json.loads((ROOT / "assets/data/p" / f"{slug}.json").read_text(encoding="utf-8"))
            p = rec["product"]
            fr = with_price(DESC[slug][0], FR_PRICE)
            ar = with_price(DESC[slug][1], AR_PRICE)
            for label, txt in (("FR", fr), ("AR", ar)):
                if len(txt) > 256:
                    raise SystemExit(f"Description too long ({len(txt)}/{256}) {slug} {label}: {txt}")
            imgs = p.get("images") or []
            src_i = int(it.get("src_img", 0))
            others = [im for i, im in enumerate(imgs) if i != src_i]
            alts = [SITE + im.replace("_original.webp", "_md.webp") for im in others[:2]]
            rows.append({
                "root": root,
                "slug": slug,
                "name": p["name"],
                "file": it["file"],
                "fr": fr,
                "ar": ar,
                "product_url": SITE + "product.html?slug=" + slug,
                "image_url": IMG_BASE + it["file"],
                "alt_urls": alts,
                "category_url": SITE + "category.html?slug=" + root,
                "local_image": f"assets/img/wa/{it['file']}",
            })
    if missing:
        raise SystemExit(f"Missing descriptions: {missing}")

    # CSV — ready for Excel / Google Sheets
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    with OUT_CSV.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh, delimiter=";", quoting=csv.QUOTE_ALL)
        w.writerow([
            "Catégorie", "القسم", "Produit", "Description FR", "Description AR",
            "Prix", "Photo (fichier local)", "Image (URL)",
            "Image alternative 1", "Image alternative 2",
            "Lien produit", "Lien catégorie",
        ])
        for r in rows:
            fr_cat, ar_cat = CATS[r["root"]][:2]
            alts = r["alt_urls"] + [""] * (2 - len(r["alt_urls"]))
            w.writerow([
                fr_cat, ar_cat, r["name"], r["fr"], r["ar"], "",
                r["local_image"], r["image_url"], alts[0], alts[1],
                r["product_url"], r["category_url"],
            ])

    # Markdown guide
    md = []
    md.append("# Catalogue WhatsApp Business — NOVAPUB\n")
    md.append(f"Contenu prêt à copier dans WhatsApp Business : **{len(rows)} produits** répartis en "
              f"**{len(manifest)} catégories**, 8 par catégorie. Photos 800 × 800 px, descriptions FR + AR "
              "de moins de 256 caractères, liens vers les fiches du site. Aucun prix n'est affiché : "
              "chaque description se termine par « Prix sur devis. » / « السعر حسب الطلب. »\n")
    md.append("## À faire une fois\n")
    md.append("1. **Photo de profil professionnelle (640 × 640 px)** : téléverser "
              f"`assets/img/wa/whatsapp-profile.png` (ou son URL une fois le site déployé : {PROFILE_IMG})."
              " Fond encre, ruban « N » crème et ambre, marge de sécurité circulaire respectée.\n")
    md.append("2. **Profil professionnel** : nom `NOVAPUB`, catégorie `Fournisseur de matériaux publicitaires`, "
              "site `https://nova-pub.github.io/web/`, e-mail `novapub.ma@gmail.com`, Instagram `@nova_pub.ma`, "
              f"WhatsApp `+212 768 533 129`. Horaires et zone de livraison (« Livraison partout au Maroc ») à compléter.\n")
    md.append("3. **Catalogue** : créer un article par produit (nom = nom du produit, photo = fichier JPG, "
              "description = texte FR ou AR, lien = fiche produit). Laisser le champ prix vide si l'application "
              "l'autorise, ou indiquer « Sur devis » ; le prix ne doit pas être inventé.\n")
    md.append("4. Les deux images alternatives de chaque fiche sont déjà en ligne : elles servent pour les messages "
              "et les relances dans la conversation (WhatsApp Business n'affiche qu'une photo par article). "
              "Le CSV `prospection/whatsapp_catalogue.csv` reprend tout le tableau (UTF-8, séparateur `;`).\n")
    md.append("## Fichiers\n")
    md.append("- `assets/img/wa/whatsapp-profile.png` — photo de profil 640 × 640\n"
              "- `assets/img/wa/<catégorie>-01.jpg` … `-08.jpg` — 64 photos produit 800 × 800\n"
              "- `prospection/whatsapp_catalogue.csv` — tableau complet (catégorie, produit, FR, AR, liens, images)\n")
    md.append("## Catégories du site\n")
    md.append("| Catégorie | Catégorie (AR) | Lien | Produits |")
    md.append("|---|---|---|---:|")
    for root, items in manifest.items():
        fr_cat, ar_cat = CATS[root][:2]
        md.append(f"| {fr_cat} | {ar_cat} | {SITE}category.html?slug={root} | {len(items)} |")
    md.append("")
    for root, items in manifest.items():
        fr_cat, ar_cat, fr_sub, ar_sub = CATS[root]
        md.append(f"## {fr_cat} — {ar_cat}\n")
        md.append(f"*{fr_sub}* · {fr_sub and ar_sub}\n")
        md.append(f"Lien catégorie : {SITE}category.html?slug={root}\n")
        for r in rows:
            if r["root"] != root:
                continue
            md.append(f"### {r['name']}\n")
            md.append(f"- **Photo** : `{r['local_image']}` — {r['image_url']}")
            md.append(f"- **Lien produit** : {r['product_url']}")
            if r["alt_urls"]:
                md.append("- **Images alternatives** : " + " · ".join(r["alt_urls"]))
            md.append(f"- **Description FR** ({len(r['fr'])} car.) : {r['fr']}")
            md.append(f"- **Description AR** ({len(r['ar'])} car.) : {r['ar']}")
            md.append("")
    OUT_MD.write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"wrote {OUT_MD.relative_to(ROOT)} ({OUT_MD.stat().st_size} bytes)")
    print(f"wrote {OUT_CSV.relative_to(ROOT)} ({OUT_CSV.stat().st_size} bytes)")
    print(f"{len(rows)} products, max FR {max(len(r['fr']) for r in rows)}, max AR {max(len(r['ar']) for r in rows)}")


if __name__ == "__main__":
    main()

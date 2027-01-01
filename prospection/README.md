# NOVAPUB — Prospection Fès

Liste de prospection terrain des commerces de **publicité, impression et signalétique** à Fès, constituée à partir des 80 entrées de `fes pubs.docx` (vérifiées une par une sur Google Maps) et complétée par une recherche systématique dans toute la ville.

- **Fichier principal :** `novapub_prospection_fes.xlsx` (4 onglets : `À visiter`, `Hors cible`, `Exclus`, `Synthèse`)
- **Mise à jour :** 01/01/2027
- **Point de départ des tournées :** Stade du Complexe Sportif de Fès (Saiss) — `34.002638, -4.970113`
- **Contenu :** **194 fiches à visiter** (cœur pub & impression), **133 fiches hors cible** (annexe, sans tournée), **30 fiches écartées** (motif dans l'onglet `Exclus`)

## Contact NOVAPUB (sur le terrain)

- **WhatsApp :** +212 768 533 129 — `https://wa.me/212768533129`
- **E-mail :** novapub.ma@gmail.com
- **Instagram :** @nova_pub.ma — `https://www.instagram.com/nova_pub.ma/`
- **Site / catalogue :** `https://nova-pub.github.io/web/`

Le bloc contact est repris dans l'onglet `Synthèse` du classeur.

## Catalogue WhatsApp Business

- **`whatsapp_catalogue.csv`** : 64 produits (8 par catégorie) prêts à copier dans WhatsApp Business — nom, description FR et AR (≤ 256 caractères, « Prix sur devis. »), photo locale et URL, 2 images alternatives, lien fiche produit et lien catégorie. Séparateur `;`, encodage UTF-8 avec BOM (Excel / Google Sheets).
- **Photos :** `../assets/img/wa/` — 64 photos produit 800 × 800 px + `whatsapp-profile.png` (640 × 640 px, photo de profil professionnelle) + `whatsapp-cover.png` (1211 × 681 px, bannière de couverture avec logo, familles, contacts et QR catalogue).
- **Guide complet :** `../docs/whatsapp-catalog.md` (mode d'emploi, textes à copier, liens directs).

## Ordre de visite (quartier par quartier)

Les quartiers sont classés du plus proche au plus loin du stade (distance médiane). Dans chaque quartier, les fiches sont triées par distance croissante : on peut dérouler la liste sans revenir en arrière.

| # | Quartier (hay) | Fiches | Distance min–max | Médiane |
|---|----------------|-------:|------------------|--------:|
| 1 | Saiss – Zohour | 32 | 0,30 – 2,55 km | 1,38 km |
| 2 | Hay Atlas – Lido | 46 | 2,40 – 4,60 km | 3,92 km |
| 3 | Aïn Chkef | 22 | 3,23 – 6,20 km | 4,15 km |
| 4 | Agdal – Ville Nouvelle | 54 | 4,29 – 7,00 km | 4,92 km |
| 5 | Médina – Jnan El Ouard | 11 | 5,05 – 6,97 km | 6,42 km |
| 6 | Zouagha – Bensouda – Merja | 14 | 6,07 – 8,78 km | 7,58 km |
| 7 | El Mariniyine – Oued Fès | 12 | 7,67 – 9,25 km | 8,15 km |
| 8 | Périphérie (Oulad Tayeb / commune d'Aïn Chkef) | 3 | 4,91 – 7,38 km | 5,08 km |

La **Périphérie** est classée en dernier malgré sa distance : c'est une excroissance (Oulad Tayeb au sud, Aïn Chkef rural).

Les quartiers sont indicatifs (croisement des limites OpenStreetMap, des adresses Google et des coordonnées) : à ajuster si le terrain montre une meilleure limite.

## Lire l'onglet `À visiter`

Cœur de cible uniquement : **imprimeries, enseignes / signalétique, sérigraphie, impression textile, agences de publicité et studios de design**.

| Colonne | Usage |
|---------|-------|
| N° | Ordre de visite conseillé |
| Priorité | **A** = production (imprimerie, enseignes, sérigraphie, impression textile) · **B** = agences pub, design · **C** = fiche **à vérifier** |
| Quartier (Hay) | Quartier de la tournée |
| Enseigne / Nom | Nom du commerce (fiche Google ou OSM) |
| Type | Type normalisé (Imprimerie, Enseignes / signalétique, Sérigraphie, Impression textile, Agence pub, Design / graphisme) |
| Catégorie Google | Catégorie brute de la fiche Google (utile pour juger) |
| Adresse / Téléphone / Site web | Coordonnées de la fiche ; le site web est cliquable |
| Note Google | Note moyenne quand elle existe |
| Distance stade (km) | Distance à vol d'oiseau (Haversine) depuis le stade |
| GPS (lat, lng) | À coller dans Google Maps si le lien ne suffit pas |
| Google Maps | Lien cliquable vers la fiche / le point |
| Source | `Liste initiale`, `Google Maps (ajout)` ou `OpenStreetMap (à confirmer)` |
| N° liste initiale | Numéro dans `fes pubs.docx` (pour retrouver l'entrée d'origine) |
| À vérifier | **Oui** = enseigne douteuse, doublon probable, fiche OSM non recoupée ou double activité imprimerie + papeterie → classée en priorité C |
| Remarque | Alertes terrain : adresse imprécise, téléphone partagé, point GPS commun à plusieurs commerces, etc. |
| Visité | Liste déroulante `Oui` / `Non` |
| Notes terrain | Libre (contact pris, tarifs, besoin, suite à donner) |

Les lignes sont alternées par quartier (fond crème / blanc) et séparées par un filet ambre ; la ligne d'en-tête reste figée, ainsi que les quatre premières colonnes.

**Répartition :** 124 fiches en priorité A, 48 en B, 22 en C (dont 22 marquées « À vérifier »).
**Types :** 121 Imprimerie · 50 Agence pub · 8 Enseignes / signalétique · 7 Design / graphisme · 5 Sérigraphie · 3 Impression textile.
**Sources :** 119 ajouts Google Maps · 72 entrées de la liste initiale · 3 compléments OpenStreetMap (à confirmer).

## Onglet `Hors cible` (annexe, sans tournée)

Ces fiches ne correspondent pas au cœur de cible « pub & impression » : elles ne figurent pas dans les tournées mais restent disponibles, triées par quartier et distance, avec leur motif.

| Motif hors cible | Fiches |
|------------------|-------:|
| Marketing / digital (web, SEO, réseaux) | 74 |
| Papeterie / librairie / cyber | 33 |
| Copie / photocopie (OSM) | 13 |
| Librairie / papeterie / copie (nom sans mention d'impression) | 8 |
| Dactylographie / services administratifs | 2 |
| Déco / showroom (hors impression) | 2 |
| Librairie / bibliothèque | 1 |
| **Total** | **133** |

Colonnes : `N°`, `Nom`, `Type`, `Catégorie Google`, `Adresse`, `Téléphone`, `Site web`, `Quartier`, `Distance stade (km)`, `Motif hors cible`, `Remarque`, `N° liste initiale`, `Source`, `Google Maps`. Les 4 entrées de la liste initiale qui y ont été basculées (showroom, déco, marketing) gardent leur numéro d'origine.

## Comment la liste a été construite

1. **Liste initiale (80 entrées)** : chaque entrée a été ouverte sur Google Maps pour relever la catégorie, l'adresse, le téléphone, le statut et la note.
   - Doublons retirés : n° 55 = n° 6 (Flyprint) et n° 53 = n° 36 (Sakura Pi print).
   - Hors Fès retirés : n° 79 (Meknès, 57 km) et n° 80 (El-Hajeb, 50 km).
   - **76 entrées retenues**, dont 4 hors cœur (showroom, déco, agences marketing) basculées dans l'onglet `Hors cible` → **72 dans `À visiter`**.
2. **Ajouts Google Maps (235 fiches)** : recherches en français et en arabe (imprimerie, imprimeur, agence de publicité, enseignes, sérigraphie, textile, marketing, graphisme, papeterie, photocopie, objets publicitaires, stands, néon, grand format…), puis filtrage par catégorie et par zone (Fès et périphérie proche), exclusion des doublons et du bruit (locations, marketing de réseau, vêtements, fermes, centres d'appel, etc.). **119 retenus dans `À visiter`, 116 en annexe.**
3. **Compléments OpenStreetMap (16 fiches)** : uniquement des commerces sans équivalent Google, marqués *à confirmer* (téléphone/horaires non vérifiés). 3 dans `À visiter`, 13 copyshops en annexe.
4. **Tri cœur / hors cible** : seuls les types pub & impression (hors catégories copie / dactylographie / bibliothèque) restent dans `À visiter`. Les papeteries, librairies, cyber / photocopies, agences web / marketing et showrooms / déco partent dans `Hors cible`. Cas particuliers :
   - 8 ajouts Google nommés librairie / papeterie / copie sans mention d'impression (lebreriazarhounfes, lebririe si moustafa, مكتبة جنان الخير, LAARCOPY, Papeterie EL ASR, Yahya Copie, photocopie.online, مكتبة خدمات رشيد) sont basculés en annexe ;
   - 8 fiches « Imprimerie Papeterie X » / « مطبعة ومكتبة » (double activité) restent dans `À visiter` mais sont marquées **À vérifier** (priorité C) ;
   - `mastudio.ma` (vidéographie / photographie, catégorie Google imprimeur) est également marquée **À vérifier**.
5. **Exclusions (30 fiches)** : toutes conservées dans l'onglet `Exclus` avec leur motif — 8 hors cible, 5 doublons, 3 fermés, 3 fiches incomplètes, 3 hors Fès, 2 douteuses, 2 fermés/doublons, 1 bruit, 1 doublon probable, 1 homonyme (« Novapub », à ne pas confondre avec NOVAPUB), 1 hors agglomération (Ras El Ma).

## Limites connues

- Données Google Maps / OpenStreetMap relevées le 31/12/2026 : une fermeture ou un changement de numéro depuis cette date n'est pas reflété. Les statuts « définitivement fermé » / « fermé temporairement » ont été écartés, mais les fiches sans statut vérifié ne sont pas garanties ouvertes.
- 19 fiches de `À visiter` n'ont pas de téléphone visible sur Google (signalé dans `Remarque`) ; 34 ont un site web ou une page Facebook/Instagram.
- Le tri cœur / hors cible s'appuie sur la catégorie Google et, pour les noms ambigus, sur le nom du commerce : une fiche mal classée reste retrouvable dans l'onglet `Hors cible` (ou signalée `À vérifier` si elle est restée dans `À visiter`).
- Certains commerces partagent le même point GPS Google (El Andalous, Delta Pub, etc.) : coordonnées approximatives, signalées dans `Remarque`.
- Les quartiers sont approximatifs ; la distance est à vol d'oiseau (pas l'itinéraire réel).
- Volontairement hors cœur de cible (onglet `Hors cible`) : papeteries, librairies, cyber / photocopies, agences web / marketing digital, showrooms / déco. Également non retenus : agences événementielles, photographes, écoles — hors cible NOVAPUB (matières et consommables pour la pub, l'impression et la signalétique).

## Utilisation sur le terrain

1. Ouvrir `novapub_prospection_fes.xlsx` (Excel, LibreOffice ou Google Sheets).
2. Se placer sur le quartier du jour, suivre la colonne `N°`.
3. Cliquer sur `Ouvrir` (Google Maps) pour l'itinéraire ; en cas de doute, utiliser `GPS`.
4. Cocher `Visité` (`Oui`) et noter le compte-rendu dans `Notes terrain`.
5. Les fiches `À vérifier` (priorité C) sont à confirmer rapidement (appel ou coup d'œil) avant de leur consacrer un déplacement.

## Régénérer le fichier

```bash
python3 prospection/build_prospection.py
python3 tools/build_wa_catalogue.py   # régénère le CSV + docs/whatsapp-catalog.md
```

Le script (`prospection/build_prospection.py`, Python + openpyxl) relit les données brutes stockées dans `prospection/.build/` (non versionné : réponses Google Maps, coordonnées et géocodage OSM) et réécrit `novapub_prospection_fes.xlsx` ainsi qu'un contrôle texte `prospection/.build/master_review.txt`. Sans le dossier `.build/`, le script ne peut pas tourner : les données brutes ne sont pas commitées pour ne pas alourdir le dépôt.

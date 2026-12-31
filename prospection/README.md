# NOVAPUB — Prospection Fès

Liste de prospection terrain des commerces de **publicité, impression et signalétique** à Fès, constituée à partir des 80 entrées de `fes pubs.docx` (vérifiées une par une sur Google Maps) et complétée par une recherche systématique dans toute la ville.

- **Fichier principal :** `novapub_prospection_fes.xlsx` (3 onglets : `À visiter`, `Exclus`, `Synthèse`)
- **Mise à jour :** 31/12/2026
- **Point de départ des tournées :** Stade du Complexe Sportif de Fès (Saiss) — `34.002638, -4.970113`
- **Contenu :** **327 fiches à visiter**, **30 fiches écartées** (conservées avec leur motif dans l'onglet `Exclus`)

## Ordre de visite (quartier par quartier)

Les quartiers sont classés du plus proche au plus loin du stade (distance médiane). Dans chaque quartier, les fiches sont triées par distance croissante : on peut dérouler la liste sans revenir en arrière.

| # | Quartier (hay) | Fiches | Distance min–max | Médiane |
|---|----------------|-------:|------------------|--------:|
| 1 | Saiss – Zohour | 52 | 0,30 – 3,55 km | 1,46 km |
| 2 | Hay Atlas – Lido | 80 | 2,40 – 4,60 km | 3,93 km |
| 3 | Aïn Chkef | 40 | 3,23 – 6,20 km | 4,12 km |
| 4 | Agdal – Ville Nouvelle | 99 | 4,29 – 7,00 km | 4,89 km |
| 5 | Médina – Jnan El Ouard | 15 | 5,05 – 7,08 km | 6,42 km |
| 6 | Zouagha – Bensouda – Merja | 20 | 6,07 – 8,78 km | 7,56 km |
| 7 | El Mariniyine – Oued Fès | 17 | 7,48 – 9,25 km | 8,15 km |
| 8 | Périphérie (Oulad Tayeb / commune d'Aïn Chkef) | 4 | 4,91 – 7,38 km | 6,12 km |

La **Périphérie** est classée en dernier malgré sa distance : c'est une excroissance (Oulad Tayeb au sud, Aïn Chkef rural).

Les quartiers sont indicatifs (croisement des limites OpenStreetMap, des adresses Google et des coordonnées) : à ajuster si le terrain montre une meilleure limite.

## Lire l'onglet `À visiter`

| Colonne | Usage |
|---------|-------|
| N° | Ordre de visite conseillé |
| Priorité | **A** = production (imprimerie, enseignes, sérigraphie, impression textile) · **B** = agences pub, design, marketing/digital · **C** = papeterie, autre, ou fiche **à vérifier** |
| Quartier (Hay) | Quartier de la tournée |
| Enseigne / Nom | Nom du commerce (fiche Google ou OSM) |
| Type | Type normalisé (Imprimerie, Enseignes / signalétique, Sérigraphie, Impression textile, Agence pub, Design / graphisme, Marketing / digital, Papeterie, Autre) |
| Catégorie Google | Catégorie brute de la fiche Google (utile pour juger) |
| Adresse / Téléphone / Site web | Coordonnées de la fiche ; le site web est cliquable |
| Note Google | Note moyenne quand elle existe |
| Distance stade (km) | Distance à vol d'oiseau (Haversine) depuis le stade |
| GPS (lat, lng) | À coller dans Google Maps si le lien ne suffit pas |
| Google Maps | Lien cliquable vers la fiche / le point |
| Source | `Liste initiale`, `Google Maps (ajout)` ou `OpenStreetMap (à confirmer)` |
| N° liste initiale | Numéro dans `fes pubs.docx` (pour retrouver l'entrée d'origine) |
| À vérifier | **Oui** = enseigne douteuse, doublon probable ou fiche OSM non recoupée → classée en priorité C |
| Remarque | Alertes terrain : adresse imprécise, téléphone partagé, point GPS commun à plusieurs commerces, etc. |
| Visité | Liste déroulante `Oui` / `Non` |
| Notes terrain | Libre (contact pris, tarifs, besoin, suite à donner) |

Les lignes sont alternées par quartier (fond crème / blanc) et séparées par un filet ambre ; la ligne d'en-tête reste figée, ainsi que les quatre premières colonnes.

## Comment la liste a été construite

1. **Liste initiale (80 entrées)** : chaque entrée a été ouverte sur Google Maps pour relever la catégorie, l'adresse, le téléphone, le statut et la note.
   - Doublons retirés : n° 55 = n° 6 (Flyprint) et n° 53 = n° 36 (Sakura Pi print).
   - Hors Fès retirés : n° 79 (Meknès, 57 km) et n° 80 (El-Hajeb, 50 km).
   - **76 entrées retenues.**
2. **Ajouts Google Maps (235 fiches)** : recherches en français et en arabe (imprimerie, imprimeur, agence de publicité, enseignes, sérigraphie, textile, marketing, graphisme, papeterie, photocopie, objets publicitaires, stands, néon, grand format…), puis filtrage par catégorie et par zone (Fès et périphérie proche), exclusion des doublons et du bruit (locations, marketing de réseau, vêtements, fermes, centres d'appel, etc.).
3. **Compléments OpenStreetMap (16 fiches)** : uniquement des commerces sans équivalent Google, marqués *à confirmer* (téléphone/horaires non vérifiés).
4. **Exclusions (30 fiches)** : toutes conservées dans l'onglet `Exclus` avec leur motif — 8 hors cible, 5 doublons, 3 fermés, 3 fiches incomplètes, 3 hors Fès, 2 douteuses, 2 fermés/doublons, 1 bruit, 1 doublon probable, 1 homonyme (« Novapub », à ne pas confondre avec NOVAPUB), 1 hors agglomération (Ras El Ma).

**Répartition par priorité :** 144 en A, 119 en B, 64 en C (dont 31 fiches « À vérifier »).

## Limites connues

- Données Google Maps / OpenStreetMap relevées le 31/12/2026 : une fermeture ou un changement de numéro depuis cette date n'est pas reflété. Les statuts « définitivement fermé » / « fermé temporairement » ont été écartés, mais les fiches sans statut vérifié ne sont pas garanties ouvertes.
- 40 fiches n'ont pas de téléphone visible sur Google (signalé dans `Remarque`) ; 71 ont un site web ou une page Facebook/Instagram.
- Certains commerces partagent le même point GPS Google (El Andalous, Delta Pub, etc.) : coordonnées approximatives, signalées dans `Remarque`.
- Les quartiers sont approximatifs ; la distance est à vol d'oiseau (pas l'itinéraire réel).
- Volontairement non retenus : librairies, agences événementielles, magasins de meubles/déco, photographes, écoles — hors cœur de cible NOVAPUB (matières et consommables pour la pub, l'impression et la signalétique).

## Utilisation sur le terrain

1. Ouvrir `novapub_prospection_fes.xlsx` (Excel, LibreOffice ou Google Sheets).
2. Se placer sur le quartier du jour, suivre la colonne `N°`.
3. Cliquer sur `Ouvrir` (Google Maps) pour l'itinéraire ; en cas de doute, utiliser `GPS`.
4. Cocher `Visité` (`Oui`) et noter le compte-rendu dans `Notes terrain`.
5. Les fiches `À vérifier` (priorité C) sont à confirmer rapidement (appel ou coup d'œil) avant de leur consacrer un déplacement.

## Régénérer le fichier

```bash
python3 prospection/build_prospection.py
```

Le script (`prospection/build_prospection.py`, Python + openpyxl) relit les données brutes stockées dans `prospection/.build/` (non versionné : réponses Google Maps, coordonnées et géocodage OSM) et réécrit `novapub_prospection_fes.xlsx` ainsi qu'un contrôle texte `prospection/.build/master_review.txt`. Sans le dossier `.build/`, le script ne peut pas tourner : les données brutes ne sont pas commitées pour ne pas alourdir le dépôt.

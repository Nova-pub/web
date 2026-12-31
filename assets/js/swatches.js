/* ============================================================
   swatches.js — single source of truth for material colors &
   finishes across the website AND the generated PDF catalogue.
   Pure vector/CSS color definitions (no supplier artwork).
   ============================================================ */

/* Exact industry-standard palette for ORACAL® 651 cutting vinyl
   keyed by normalized French catalog label -> [code, hex, ral, finish, bg?]. */
const ORACAL_651 = {
  "transparent":    ["000", "#f4f5f7", "", "Transparent",
                     "repeating-conic-gradient(#d8dce2 0% 25%, #ffffff 0% 50%) 0 0 / 10px 10px"],
  "blanc":          ["010", "#f9f9f6", "~RAL 9003", ""],
  "creme":          ["023", "#f4dfa8", "", ""],
  "jaune or":       ["020", "#f3a300", "", ""],
  "jaune signal":   ["019", "#d89000", "", ""],
  "jaune":          ["021", "#f8b400", "~RAL 1023", ""],
  "jaune cadmium":  ["022", "#ffd000", "", ""],
  "jaune soufre":   ["025", "#f2ec1f", "~RAL 1016", ""],
  "orange rouge":   ["047", "#d32818", "", ""],
  "orange vif":     ["034", "#f25800", "", ""],
  "orange clair":   ["036", "#ea4e1b", "", ""],
  "orange pastel":  ["035", "#f03d1d", "", ""],
  "rouge clair":    ["032", "#cb181d", "", ""],
  "rouge":          ["031", "#a90f18", "", ""],
  "rouge fonce":    ["030", "#8d0f18", "", ""],
  "rouge pourpre":  ["026", "#5e151a", "", ""],
  "bourgogne":      ["312", "#69191c", "", ""],
  "rose":           ["041", "#c52b7d", "", ""],
  "rose clair":     ["045", "#e787b3", "", ""],
  "pourpre":        ["404", "#3d2770", "", ""],
  "violet":         ["040", "#4d235d", "", ""],
  "lavande":        ["043", "#8173ae", "~RAL 4005", ""],
  "lilas":          ["042", "#c3a9d0", "", ""],
  "bleu haut mer":  ["562", "#0f1e3f", "", ""],
  "bleu acier":     ["518", "#0c1430", "", ""],
  "bleu fonce":     ["050", "#111f4c", "~RAL 5013", ""],
  "bleu cobalt":    ["065", "#1c2d6e", "~RAL 5002", ""],
  "bleu royal":     ["049", "#10316f", "", ""],
  "bleu brillant":  ["086", "#234a94", "", ""],
  "bleu":           ["067", "#18478a", "", ""],
  "bleu gentiane":  ["051", "#004e92", "", ""],
  "gentiane":       ["098", "#005aa8", "", ""],
  "bleu azur":      ["052", "#0069b4", "~RAL 5015", ""],
  "bleu ciel":      ["084", "#0078bf", "", ""],
  "bleu clair":     ["053", "#0b8ac9", "", ""],
  "bleu pale":      ["056", "#31a5da", "", ""],
  "bleu turquoise": ["066", "#008f99", "~RAL 5018", ""],
  "turquoise":      ["054", "#009f96", "", ""],
  "menthe":         ["055", "#4fc1b0", "", ""],
  "vert foret":     ["613", "#0f5b3a", "", ""],
  "vert fonce":     ["060", "#083c28", "~RAL 6005", ""],
  "vert":           ["061", "#007b42", "", ""],
  "herbe":          ["068", "#008239", "", ""],
  "vert clair":     ["062", "#009a44", "", ""],
  "vert jaune":     ["064", "#4ea82a", "~RAL 6018", ""],
  "vert tilleul":   ["063", "#7db62b", "", ""],
  "brun":           ["080", "#452113", "", ""],
  "brun noisette":  ["083", "#a2431e", "~RAL 8011", ""],
  "brun clair":     ["081", "#b08b65", "", ""],
  "beige":          ["082", "#dfd0b6", "", ""],
  "noir":           ["070", "#111317", "~RAL 9005", ""],
  "gris fonce":     ["073", "#494d51", "~RAL 7043", ""],
  "gris":           ["071", "#6c7276", "~RAL 7005", ""],
  "telegris":       ["076", "#8c9196", "~RAL 7045", ""],
  "gris moyen":     ["074", "#989da2", "~RAL 7042", ""],
  "gris clair":     ["072", "#c8ccd0", "~RAL 7035", ""],
  "gris argent":    ["090", "#a6acb2", "~RAL 9006", "Métallisé",
                     "linear-gradient(135deg, #c9ced4 0%, #8f969e 42%, #dfe4e8 68%, #9aa1a9 100%)"],
  "or":             ["091", "#c5a03a", "", "Métallisé",
                     "linear-gradient(135deg, #ebd07a 0%, #a57d24 45%, #f0d780 70%, #b1882c 100%)"],
  "cuivre":         ["092", "#9e632b", "", "Métallisé",
                     "linear-gradient(135deg, #d89b63 0%, #7d4718 45%, #dea269 70%, #8e5420 100%)"],
};

/* Vector Tape-651 coded colors (codes extracted from catalog variants) */
const VECTOR_CODES = {
  "323": "#f5e4bc", "324": "#dfceb2", "325": "#f0a9c1", "326": "#d54386",
  "327": "#c71d76", "328": "#007c86", "329": "#b59ad1", "330": "#b38d6a",
  "331": "#945f39", "397": "#4b2618", "333": "#6a341e", "334": "#dc2e16",
  "335": "#e03c22", "336": "#d61e21", "337": "#b2151f", "338": "#9d121a",
  "391": "#be1622", "339": "#741219", "340": "#c8ccd0", "341": "#8e9399",
  "342": "#484d53", "343": "#8e6eb0", "344": "#ffdf1a", "345": "#ffc600",
  "346": "#f8b300", "347": "#f2da3d", "390": "#ffca18", "348": "#f3a200",
  "349": "#f46400", "389": "#f28141", "350": "#ff5500", "351": "#dd3a18",
  "352": "#4ec3b0", "353": "#3fa4d9", "354": "#0076ba", "355": "#0058a8",
  "356": "#0b54b4", "357": "#004e96", "358": "#004684", "359": "#11336c",
  "385": "#1d60aa", "360": "#12214f", "361": "#0c1532", "384": "#1b8e3e",
  "362": "#78b82a", "363": "#009845", "364": "#00843d", "365": "#50b848",
  "366": "#007840", "367": "#0f5939", "368": "#093c28", "369": "#f9f9f7",
  "370M": "#1a1c20", "370": "#0e1014",
  "393": "#aeb4ba", "394": "#c8a33e",
};

/* Alucobond ACP architectural palette (codes match catalog variants) */
const ALUCOBOND_CODES = {
  "9901l":  ["#f8f8f5", "Mat", "Blanc mat"],
  "9901g":  ["#ffffff", "Brillant", "Blanc brillant"],
  "9965":   ["#f1eed8", "", "Beige"],
  "ts9903": ["#9d8e7e", "", "Beige quartz"],
  "9906":   ["#b9bec4", "Métallisé", "Gris argenté"],
  "9905":   ["#a7aeb5", "Métallisé", "Gris métallique"],
  "9903":   ["#c4beaa", "Métallisé", "Champagne argenté"],
  "9914":   ["#5d646b", "", "Gris gendarme"],
  "9938":   ["#6d6d6e", "Métallisé", "Gris antique"],
  "9952":   ["#17191d", "Mat", "Noir mat"],
  "9952g":  ["#0a0c10", "Brillant", "Noir brillant"],
  "9911":   ["#be8360", "Métallisé", "Cuivre métallisé"],
  "9912":   ["#c5a846", "Métallisé", "Doré métallisé"],
  "9947":   ["#9d7a36", "Métallisé", "Doré métallisé foncé"],
  "9920":   ["#f3b81f", "Mat", "Jaune"],
  "9925":   ["#ee7d23", "", "Jaune moutarde"],
  "9923":   ["#eb5e28", "Mat", "Orange mat"],
  "9923g":  ["#f15a24", "Brillant", "Orange brillant"],
  "9926":   ["#cf2427", "Mat", "Rouge mat"],
  "9926g":  ["#d71920", "Brillant", "Rouge brillant"],
  "9953":   ["#6d1421", "", "Rouge bordeaux"],
  "9956":   ["#df0059", "", "Rose fuchsia"],
  "9922":   ["#5d2776", "", "Violet"],
  "9908":   ["#009992", "", "Turquoise"],
  "9950":   ["#6b8ba4", "Métallisé", "Bleu silver"],
  "9916":   ["#0074bc", "", "Bleu télécom"],
  "9919":   ["#184a98", "", "Bleu pur"],
  "9957":   ["#4eb2e6", "", "Bleu ciel"],
  "9928":   ["#0c2a63", "Mat", "Bleu foncé mat"],
  "9928g":  ["#092154", "Brillant", "Bleu foncé brillant"],
  "9924":   ["#00673e", "", "Vert foncé"],
  "9921":   ["#008b43", "", "Vert"],
  "9959":   ["#52b85b", "", "Vert grass"],
  "9961":   ["#bdd867", "", "Vert pistache"],
  "9954":   ["#4c2d1f", "", "Marron chocolat"],
  "9988":   ["#c47c54", "Miroir", "Miroir cuivre"],
  "9986":   ["#c2a052", "Miroir", "Miroir doré"],
  "9985":   ["#b9c1c9", "Miroir", "Miroir argenté"],
  "9932":   ["#d1b249", "Brossé", "Doré brossé"],
  "9931":   ["#c7cbd0", "Brossé", "Argenté brossé"],
  "m1205":  ["#7d5334", "Bois", "Effet bois M1205"],
  "m1242":  ["#694326", "Bois", "Effet bois M1242"],
  "m135":   ["#52321e", "Bois", "Effet bois M135"],
  "8032-1": ["#8d623f", "Bois", "Effet bois 8032-1"],
};

/* Clean display labels for raw catalog typos */
const LABEL_FIXES = {
  "birge 9965": "Beige 9965",
  "gris chamagne 9903": "Gris champagne 9903",
  "dore mitallise 9912": "Doré métallisé 9912",
  "cuivre metallise 9911": "Cuivre métallisé 9911",
  "dore metallise fonce 9947": "Doré métallisé foncé 9947",
  "jaune mutard 9925": "Jaune moutarde 9925",
  "turqoise 9908": "Turquoise 9908",
  "bleu pure 9919": "Bleu pur 9919",
  "bleu fonce brillant 9928g": "Bleu foncé brillant 9928G",
  "bleu fonce mat 9928": "Bleu foncé mat 9928",
  "quartze ts9903": "Beige quartz TS9903",
  "rose fushai 9956": "Rose fuchsia 9956",
  "marron coffe 9988": "Marron café 9988",
  "miroir dore 9986": "Miroir doré 9986",
  "miroir argente 9985": "Miroir argenté 9985",
  "dore brosse 9932": "Doré brossé 9932",
  "argente brosse 9931": "Argenté brossé 9931",
  "bleu haut mer": "Bleu haute mer",
  "rose fushai": "Rose fuchsia",
  "rose bibi": "Rose bébé",
  "vert pharmaceie": "Vert pharmacie",
  "biege": "Beige",
  "jauen mutard": "Jaune moutarde",
  "bordeuax": "Bordeaux",
  "335 proppy red": "335 Poppy Red",
  "347 wax yelllow": "347 Wax Yellow",
  "367 froest green": "367 Forest Green",
  "dore miroir": "Doré miroir",
  "dore satine": "Doré satiné",
};

/* Generic French/English color dictionary for LED, Plexiglas, Lexan, ACP, etc. */
const GENERIC_COLORS = [
  ["blanc froid", "#eef6ff"],
  ["blanc chaud", "#ffebc2"],
  ["blanc mat", "#f5f5f2"],
  ["blanc brillant", "#ffffff"],
  ["blanc", "#f7f7f4"],
  ["noir mat", "#1b1d22"],
  ["noir brillant", "#090b0f"],
  ["noir", "#13151a"],
  ["transparent", "#f4f5f7"],
  ["incolore", "#f4f5f7"],
  ["sable", "#dde2e6"],
  ["creme", "#f4dfa8"],
  ["beige quartz", "#a59684"],
  ["beige", "#e3d6be"],
  ["champagne argente", "#c6c0ad"],
  ["champagne", "#d6c8a8"],
  ["gris argente", "#b5bcc2"],
  ["gris metallique", "#a3aab2"],
  ["gris antique", "#6e7073"],
  ["gris fonce", "#4a4f55"],
  ["gris clair", "#c8cdd2"],
  ["gris moyen", "#969ba0"],
  ["telegris", "#8c9196"],
  ["gris", "#7a8086"],
  ["argent brosse", "#c6cacf"],
  ["argente", "#bec4ca"],
  ["argent", "#bec4ca"],
  ["miroir cuivre", "#c67f58"],
  ["miroir or", "#c7a24f"],
  ["miroir dore", "#c7a24f"],
  ["miroir argent", "#bcc3cb"],
  ["dore miroir", "#c7a24f"],
  ["dore brosse", "#d1b249"],
  ["dore metallique", "#c3a443"],
  ["dore satine", "#ccb058"],
  ["dore", "#caa33d"],
  ["or", "#c9a23b"],
  ["bronze metallique", "#7f6346"],
  ["bronze", "#7d5d3d"],
  ["cuivre metallique", "#b87850"],
  ["cuivre", "#b06c40"],
  ["bois", "#734a2d"],
  ["marron chocolat", "#4c2d1f"],
  ["marron", "#5c3621"],
  ["brun noisette", "#a2431e"],
  ["brun clair", "#b08b65"],
  ["brun", "#4f2618"],
  ["jaune citron", "#f4ec2c"],
  ["jaune dore", "#f2ae18"],
  ["jaune moutarde", "#d99b1e"],
  ["jaune mat", "#efbb28"],
  ["jaune brillant", "#f9c518"],
  ["jaune", "#f6be00"],
  ["orange rose", "#ff6d5e"],
  ["orange mat", "#e85d26"],
  ["orange brillant", "#f45d20"],
  ["orange", "#f26419"],
  ["red rose", "#e3346f"],
  ["mars green", "#0d7f63"],
  ["bordeaux", "#6c1421"],
  ["rouge mat", "#cc2226"],
  ["rouge brillant", "#d71920"],
  ["rouge", "#c91c22"],
  ["rose fuchsia", "#df0063"],
  ["rose bebe", "#f2adc2"],
  ["rose", "#e06c9f"],
  ["mauve", "#7c4aa8"],
  ["violet", "#5b2a82"],
  ["bleu aqua", "#009996"],
  ["bleu ciel", "#48b0e8"],
  ["bleu clair", "#1480c9"],
  ["bleu pur", "#174b9a"],
  ["bleu fonce mat", "#0e2b60"],
  ["bleu fonce brillant", "#0a204d"],
  ["bleu fonce", "#122f6b"],
  ["bleu", "#1654a8"],
  ["vert pharmacie", "#00a651"],
  ["vert pistache", "#a8cf45"],
  ["vert clair", "#4cb852"],
  ["vert fonce", "#095432"],
  ["pistache", "#b4d35e"],
  ["vert", "#008542"],
  ["rgb", "#e84855"],
  ["full color", "#8a4fff"],
];

/* Normalize for dictionary lookups */
function norm(s) {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9/\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isLight(hex) {
  const m = String(hex || "").match(/^#([0-9a-f]{6})$/i);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

function finishCss(hex, finish) {
  if (finish === "Transparent") {
    return "repeating-conic-gradient(#d8dce2 0% 25%, #ffffff 0% 50%) 0 0 / 10px 10px";
  }
  if (finish === "Miroir") {
    return `linear-gradient(125deg, #fff 0%, ${hex} 28%, ${hex} 58%, rgba(255,255,255,.72) 74%, ${hex} 100%)`;
  }
  if (finish === "Brossé") {
    return `repeating-linear-gradient(90deg, ${hex} 0px, ${hex} 2px, rgba(255,255,255,.22) 2px, rgba(255,255,255,.22) 3px)`;
  }
  if (finish === "Métallisé") {
    return `linear-gradient(135deg, rgba(255,255,255,.42) 0%, ${hex} 38%, rgba(0,0,0,.18) 70%, ${hex} 100%)`;
  }
  if (finish === "Bois") {
    return `repeating-linear-gradient(10deg, ${hex} 0px, ${hex} 4px, rgba(24,10,2,.24) 4px, rgba(24,10,2,.24) 6px)`;
  }
  if (finish === "Brillant") {
    return `linear-gradient(140deg, rgba(255,255,255,.26) 0%, ${hex} 42%, ${hex} 100%)`;
  }
  return hex;
}

function fixLabel(raw) {
  const n = norm(raw);
  if (LABEL_FIXES[n]) return LABEL_FIXES[n];
  return String(raw ?? "").trim().replace(/\s+/g, " ");
}

/** Check if a variant group key represents colors. */
export function isColorGroup(groupName) {
  return /^(couleur|couleurs|coloris|color|colors)$/i.test(String(groupName || "").trim());
}

/** Resolve one catalog color string into rich swatch metadata. */
export function resolveSwatch(rawLabel, productSlug = "") {
  const raw = String(rawLabel ?? "").trim();
  const n = norm(raw);
  const slug = String(productSlug || "").toLowerCase();

  /* 1. ORACAL 651 exact match */
  if (slug.includes("oracal") && ORACAL_651[n]) {
    const [code, hex, ral, finish, bgOverride] = ORACAL_651[n];
    return {
      raw,
      label: fixLabel(raw),
      code,
      hex,
      bg: bgOverride || finishCss(hex, finish),
      finish,
      ral,
      darkText: isLight(hex),
    };
  }

  /* 2. VECTOR Tape-651 coded match ("323 Cream", "370M Black Matt", ...) */
  const vm = raw.match(/^\s*(\d{3}[A-Z]?)\s+(.+)$/);
  if (vm && VECTOR_CODES[vm[1]]) {
    const code = vm[1];
    const hex = VECTOR_CODES[code];
    const label = fixLabel(raw).replace(/^\d{3}[A-Z]?\s+/, "");
    const finish = code === "394" || code === "393" ? "Métallisé"
      : /matt/i.test(raw) ? "Mat" : /gloss/i.test(raw) ? "Brillant" : "";
    return {
      raw,
      label,
      code,
      hex,
      bg: finishCss(hex, finish),
      finish,
      ral: "",
      darkText: isLight(hex),
    };
  }

  /* 3. Alucobond coded match ("Blanc mat 9901l", "effet bois m135", ...) */
  if (slug.includes("alucobond")) {
    const am = n.match(/\b(ts9903|8032-1|99\d{2}[lg]?|m\d{3,4})\b/);
    if (am && ALUCOBOND_CODES[am[1]]) {
      const codeKey = am[1];
      const [hex, finish, nice] = ALUCOBOND_CODES[codeKey];
      const isCoffee = n.includes("coffe");
      const finalHex = isCoffee ? "#5a3d2d" : hex;
      const finalFinish = isCoffee ? "Métallisé" : finish;
      const label = isCoffee ? "Marron café" : nice;
      return {
        raw,
        label,
        code: codeKey.toUpperCase(),
        hex: finalHex,
        bg: finishCss(finalHex, finalFinish),
        finish: finalFinish,
        ral: "",
        darkText: isLight(finalHex),
      };
    }
  }

  /* 4. Dual-tone ABS strips ("blanc/ rouge", "noir/blanc") */
  if (n.includes("/")) {
    const [a, b] = n.split("/").map((x) => x.trim());
    const lookup = (part) => (GENERIC_COLORS.find(([k]) => part === k) || ["", "#cbd5e1"])[1];
    const ha = lookup(a), hb = lookup(b);
    return {
      raw,
      label: raw.replace(/\s*\/\s*/g, " / "),
      code: "",
      hex: ha,
      bg: `linear-gradient(135deg, ${ha} 0% 50%, ${hb} 50% 100%)`,
      finish: "Bicolore",
      ral: "",
      darkText: isLight(ha),
    };
  }

  /* 5. Special multicolor LED modes */
  if (n === "rgb") {
    return {
      raw, label: "RGB", code: "", hex: "#e84855",
      bg: "linear-gradient(90deg, #ff2a2a 0%, #22c55e 50%, #2563eb 100%)",
      finish: "Multicolore", ral: "", darkText: false,
    };
  }
  if (n === "full color") {
    return {
      raw, label: "Full Color", code: "", hex: "#8a4fff",
      bg: "linear-gradient(90deg, #ff3b30 0%, #ffcc00 28%, #34c759 55%, #007aff 80%, #af52de 100%)",
      finish: "Pixel", ral: "", darkText: false,
    };
  }

  /* 6. Generic fallback */
  let hex = "#d5cfc4";
  let finish = "";
  if (/miroir/.test(n)) finish = "Miroir";
  else if (/brosse/.test(n)) finish = "Brossé";
  else if (/metall/.test(n) || n === "or" || n === "cuivre" || n === "argente") finish = "Métallisé";
  else if (/bois/.test(n)) finish = "Bois";
  else if (/transparent|incolore/.test(n)) finish = "Transparent";
  else if (/brillant/.test(n)) finish = "Brillant";
  else if (/mat\b/.test(n)) finish = "Mat";

  for (const [k, v] of GENERIC_COLORS) {
    if (n === k || n.includes(k)) { hex = v; break; }
  }
  return {
    raw,
    label: fixLabel(raw),
    code: "",
    hex,
    bg: finishCss(hex, finish),
    finish,
    ral: "",
    darkText: isLight(hex),
  };
}

/** Extract resolved color swatches for a product (or null if none). */
export function getColorSwatches(product) {
  const vars = product?.variants || {};
  const group = Object.keys(vars).find(isColorGroup);
  if (!group) return null;
  const list = vars[group];
  if (!Array.isArray(list) || list.length < 2) return null;
  return {
    group,
    count: list.length,
    swatches: list.map((v) => resolveSwatch(v, product.slug)),
  };
}

/** Quick helper for cards/badges. */
export function hasColorSwatches(product) {
  return !!getColorSwatches(product);
}

/* Normalized French display labels for raw catalog variant keys. */
const VARIANT_LABELS = {
  couleur: "Couleur",
  couleurs: "Couleur",
  diametre: "Diamètre",
  dimension: "Dimension",
  dimensions: "Dimensions",
  format: "Format",
  largeur: "Largeur",
  longueur: "Longueur",
  epaisseur: "Épaisseur",
  finition: "Finition",
  "version / finition": "Finition",
  dos: "Dos",
  tension: "Tension",
  puissance: "Puissance",
  modele: "Modèle",
  "modele - pitch pixel": "Modèle / Pitch pixel",
  marque: "Marque",
  section: "Section",
  taille: "Taille",
  "taille de matrice": "Taille de matrice",
  "type de meche": "Type de mèche",
  "circuit de controle": "Circuit de contrôle",
  /* supplier typos seen in the catalog (Longeur, Langeur, Dimenstion, …) */
  longeur: "Longueur",
  longuer: "Longueur",
  dimenstion: "Dimension",
  "numbre aiments": "Nombre d'aimants",
  "densite led": "Densité LED",
  "type dos": "Dos",
  angle: "Angle",
  reference: "Référence",
  conditionnement: "Conditionnement",
  type: "Type",
  profil: "Profil",
  hauteur: "Hauteur",
  fermete: "Fermeté",
};

const VARIANT_ORDER = [
  "couleur",
  "marque",
  "modele",
  "modele - pitch pixel",
  "finition",
  "dos",
  "type",
  "type de meche",
  "circuit de controle",
  "dimensions",
  "dimension",
  "format",
  "largeur",
  "longueur",
  "diametre",
  "epaisseur",
  "taille",
  "taille de matrice",
  "section",
  "angle",
  "tension",
  "puissance",
  "densite led",
  "conditionnement",
  "reference",
  "hauteur",
  "fermete",
  "profil",
];

/** Clean display label for any variant group key. */
export function normalizeVariantLabel(rawKey, values) {
  const s = String(rawKey ?? "").trim().replace(/\s+/g, " ");
  const k = norm(s);
  if (VARIANT_LABELS[k]) return VARIANT_LABELS[k];
  /* "Langeur"/"Lareur" is a supplier typo for largeur or longueur: tell
     them apart from the values (metres = length, mm/cm = width). */
  if (k === "langeur" || k === "lareur") {
    const vals = Array.isArray(values) ? values.map((v) => String(v ?? "").trim()) : [];
    const byLength = vals.length > 0 && vals.every((v) => /^\d+(?:[.,]\d+)?\s*m$/i.test(v));
    return byLength ? "Longueur" : "Largeur";
  }
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}

function variantRank(rawKey, isColor, values) {
  if (isColor) return 0;
  const label = normalizeVariantLabel(rawKey, values);
  const idx = VARIANT_ORDER.indexOf(norm(label));
  return idx === -1 ? 99 : idx + 1;
}

/**
 * Return all product option groups in a logical configuration order.
 * Color swatches come first; single-value groups are marked `fixed: true`
 * (auto-selected on the product page); multi-value groups require a choice.
 */
export function getVariantGroups(product) {
  const vars = product?.variants || {};
  const entries = Object.entries(vars);
  if (!entries.length) return [];

  const groups = [];
  const seenLabels = new Set();

  for (const [rawKey, rawVals] of entries) {
    if (!Array.isArray(rawVals) || !rawVals.length) continue;
    const seenVals = new Set();
    const values = [];
    for (const v of rawVals) {
      const txt = String(v ?? "").trim().replace(/\s+/g, " ");
      const key = txt.toLowerCase();
      if (!txt || seenVals.has(key)) continue;
      seenVals.add(key);
      values.push(txt);
    }
    if (!values.length) continue;

    const isColor = isColorGroup(rawKey) && values.length >= 2;
    const label = normalizeVariantLabel(rawKey, values);
    const labelNorm = norm(label);
    if (seenLabels.has(labelNorm)) continue;
    seenLabels.add(labelNorm);

    const group = {
      key: rawKey,
      label,
      isColor,
      values,
      fixed: values.length === 1,
      rank: variantRank(rawKey, isColor, values),
    };
    if (isColor) {
      group.swatches = values.map((v) => resolveSwatch(v, product.slug));
    }
    groups.push(group);
  }

  return groups.sort((a, b) => a.rank - b.rank);
}

/** Variant groups with >= 2 choices (user MUST select one before ordering). */
export function getRequiredGroups(product) {
  return getVariantGroups(product).filter((g) => !g.fixed);
}

/** True when a product has at least one required option group (color or non-color). */
export function hasRequiredOptions(product) {
  return getRequiredGroups(product).length > 0;
}

/** Clean up supplier SKU prefix and ugly "-COPY" suffixes for display. */
export function cleanSku(rawSku) {
  const s = String(rawSku || "").trim();
  if (!s) return "";
  return s
    .replace(/^FB(\d{2}-)/i, "NP-$1")
    .replace(/(?:-COPY(?:-\d+)?)+$/i, "")
    .trim();
}

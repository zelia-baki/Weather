// Règles de la DDS (EUDR / TRACES V3), sorties de l'ancien EUDRSubmitForm pour
// être partagées par les étapes et testées. Les règles côté serveur restent la
// référence : /api/eudr/validate les applique sans rien envoyer à TRACES.

// Repli si /api/eudr/config ne répond pas : un opérateur hors UE (UG) ne déclare qu'en IMPORT
export const DEFAULT_ACTIVITY_TYPES = ['IMPORT'];
export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR',
  'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL',
  'PT', 'RO', 'SE', 'SI', 'SK', 'XI',
];
export const QUALIFIERS = [
  'ASV', 'ASVX', 'CCT', 'CEN', 'CTM', 'DAP', 'DHS', 'DTN', 'DTNE', 'DTNF',
  'DTNG', 'DTNL', 'DTNM', 'DTNR', 'DTNS', 'DTNZ', 'ENP', 'EUR', 'GFI', 'GRM',
  'GRT', 'HLT', 'HMT', 'KAC', 'KCC', 'KCL', 'KGM', 'KGMA', 'KGME', 'KGMG',
  'KGMP', 'KGMS', 'KGMT', 'KLT', 'KMA', 'KMT', 'KNI', 'KNS', 'KPH', 'KPO',
  'KPP', 'KSD', 'KSH', 'KUR', 'LPA', 'LTR', 'LTRA', 'MIL', 'MPR', 'MTK',
  'MTQ', 'MTQC', 'MTR', 'MWH', 'NAR', 'NARB', 'NCL', 'NPR', 'TJO', 'TNE',
  'TNEE', 'TNEI', 'TNEJ', 'TNEK', 'TNEM', 'TNER', 'TNEZ', 'WAT',
];

// Opérateur figé : toujours Agriyields (affiché en lecture seule)
export const OPERATOR = {
  identifierType: 'eori', identifierValue: 'HRUG000004679',
  name: 'AGRIYIELDS ENTERPRISES UG SMC LTD',
  country: 'UG', address: 'T2 Building, Papaya Rise',
  email: 'lwetutb@agriyields.com', phone: '0783130358',
};

export const EMPTY_FORM = {
  internalReferenceNumber: '',
  activityType: '',
  borderCrossCountry: '',
  comment: '',
  descriptionOfGoods: '',
  hsHeading: '',
  geoLocationConfidential: false,
  goodsMeasure: { volume: '', netWeight: '', supplementaryUnit: '', supplementaryUnitQualifier: '' },
  speciesInfo: { scientificName: '', commonName: '' },
  producers: [{ country: '', name: '' }],
  operator: OPERATOR,
  countryOfActivity: '',
};

export const hsDigits = (code) => String(code || '').replace(/\D/g, '');

// Codes HS déclarables (verdicts TRACES stockés par hscode_sync.py) : les sous-positions
// à 6 chiffres acceptées d'abord (TRACES refuse p. ex. 0901 mais accepte 090111), puis le
// code de l'Annexe I s'il est accepté.
export const hsOptions = (h) => {
  if (!h) return [];
  const d = hsDigits(h.code);
  const opts = [];
  (h.subheadings || []).forEach((sub) => {
    if (sub.code !== d && sub.traces_valid !== false) opts.push({ code: sub.code, label: sub.description || '' });
  });
  if (h.traces_valid !== false) opts.push({ code: d.slice(0, 6), label: d.length < 6 ? 'as listed in Annex I' : h.description });
  return opts;
};

// Unité supplémentaire imposée par la Nomenclature combinée (même règle que le backend)
const SUPPLEMENTARY_UNIT_BY_HS = {
  4011: 'NAR', 4012: 'NAR', 4013: 'NAR',
  4403: 'MTQ', 4406: 'MTQ', 4408: 'MTQ', 4410: 'MTQ', 4411: 'MTQ', 4412: 'MTQ', 4413: 'MTQ',
  4704: 'KSD',
};
const NO_SUPPLEMENTARY_UNIT_CHAPTERS = ['02', '09', '12', '15', '16', '18', '23'];
const NO_SUPPLEMENTARY_UNIT_HEADINGS = ['0102', '4407'];
/** 'none' → pas d'unité ; 'NAR' / 'MTQ' / 'KSD' → imposée ; null → libre */
export const supplementaryRule = (hs) => {
  const d = hsDigits(hs);
  if (d.length < 2) return null;
  if (NO_SUPPLEMENTARY_UNIT_CHAPTERS.includes(d.slice(0, 2)) || NO_SUPPLEMENTARY_UNIT_HEADINGS.includes(d.slice(0, 4))) return 'none';
  return SUPPLEMENTARY_UNIT_BY_HS[d.slice(0, 4)] || null;
};
export const SUPPLEMENTARY_HINT = { MTQ: 'Volume in cubic metres (m³)', NAR: 'Number of items / heads', KSD: 'Kilograms of 90 % dry substance' };

/** GeoJSON collé ou importé : { value, features, error } */
export const parseGeojson = (text) => {
  if (!String(text || '').trim()) return { value: null, features: 0, error: 'Paste a GeoJSON or import a file.' };
  try {
    const value = JSON.parse(text);
    const features = value?.type === 'FeatureCollection' ? (value.features || []).length : value?.type ? 1 : 0;
    if (!features) return { value, features, error: 'The GeoJSON has no feature.' };
    return { value, features, error: '' };
  } catch {
    return { value: null, features: 0, error: 'Invalid JSON — check the syntax.' };
  }
};

/** Polygones / points d'un ensemble de producteurs du lot */
export const plotCounts = (producers = []) => producers.reduce((acc, p) => {
  (p.geojson?.features || []).forEach((f) => {
    const t = f.geometry?.type || '';
    if (t.includes('Polygon')) acc.polygons += 1; else if (t.includes('Point')) acc.points += 1;
  });
  return acc;
}, { polygons: 0, points: 0 });

/**
 * Champs manquants par étape (0 statement, 1 goods, 2 producers & plots), avec la
 * même logique que l'ancien formulaire. ctx : { hsBase, lotProducers, mode, geojsonText }.
 */
export const missingByStep = (f, { hsBase, lotProducers, mode, geojsonText }) => {
  const s0 = [], s1 = [], s2 = [];
  if (!f.internalReferenceNumber.trim()) s0.push('Internal reference');
  if (!f.activityType) s0.push('Activity type');
  if (!f.countryOfActivity) s0.push('Country of activity');

  if (!f.descriptionOfGoods.trim()) s1.push('Description of goods');
  if (!hsBase) s1.push('HS heading');
  else if (!hsDigits(f.hsHeading)) s1.push(`HS code to declare for heading ${hsBase}`);
  if (!(Number(f.goodsMeasure.netWeight) > 0)) s1.push('Net weight (kg)');
  const rule = supplementaryRule(f.hsHeading);
  const g = f.goodsMeasure;
  if (rule && rule !== 'none' && !(Number(g.supplementaryUnit) > 0)) s1.push(`Supplementary unit in ${rule}`);
  if (!rule && g.supplementaryUnit && !g.supplementaryUnitQualifier) s1.push('Unit qualifier');

  if (!f.producers[0].country) s2.push('Producer country');
  if (mode === 'lot') {
    if (!lotProducers?.length) s2.push('Plots of the farms (load them)');
  } else {
    if (!f.producers[0].name.trim()) s2.push('Producer name');
    if (parseGeojson(geojsonText).error) s2.push('GeoJSON of the plots');
  }
  return [s0, s1, s2];
};

/** Statut TRACES → teinte du badge */
export const STATUS_TONE = {
  AVAILABLE: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  SUBMITTED: 'bg-sky-50 text-sky-800 ring-sky-200',
  AMENDED: 'bg-amber-50 text-amber-800 ring-amber-200',
  WITHDRAWN: 'bg-slate-100 text-slate-600 ring-slate-200',
  REJECTED: 'bg-red-50 text-red-800 ring-red-200',
  CANCELLED: 'bg-slate-100 text-slate-600 ring-slate-200',
};

/** Ligne de l'historique (GET /api/eudr/) → formulaire (modifier ou dupliquer) */
export const formFromHistory = (row) => {
  let producers = [];
  try { producers = JSON.parse(row.producers_json || '[]') || []; } catch { producers = []; }
  const first = producers[0] || {};
  return {
    form: {
      ...EMPTY_FORM,
      internalReferenceNumber: row.internal_reference_number || '',
      activityType: row.activity_type || '',
      borderCrossCountry: row.border_cross_country || '',
      countryOfActivity: row.country_of_activity || '',
      comment: row.comment || '',
      geoLocationConfidential: !!row.geo_location_confidential,
      descriptionOfGoods: row.description_of_goods || '',
      hsHeading: hsDigits(row.hs_heading),
      goodsMeasure: {
        volume: row.volume ?? '', netWeight: row.net_weight ?? '',
        supplementaryUnit: row.supplementary_unit ?? '', supplementaryUnitQualifier: row.supplementary_unit_qualifier ?? '',
      },
      speciesInfo: { scientificName: row.scientific_name || '', commonName: row.common_name || '' },
      producers: [{ country: first.country || '', name: producers.length === 1 ? (first.name || '') : '' }],
    },
    // Fermes du lot à recharger (leurs polygones ne sont pas gardés en base)
    farms: producers.filter((p) => p.farm_id).map((p) => ({ id: p.farm_id, name: p.name })),
  };
};

// Identifiant DDS = UUID de 36 caractères (TRACES refuse toute autre valeur : « UuidType »)
export const DDS_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isDdsId = (v) => DDS_ID_RE.test(String(v || '').trim());
/** Recherche TRACES : un UUID → identifiant DDS, sinon → référence interne */
export const lookupKind = (v) => (isDdsId(v) ? 'dds' : 'ref');

/** Aide de la colonne de droite, par étape de la nouvelle DDS */
export const STEP_HELP = [
  { title: 'What TRACES needs', points: [
    'Internal reference: your own code for this shipment (e.g. container or contract number). Keep it unique — it is how you find the statement later.',
    'Activity type: Import is the only one allowed for an operator outside the EU.',
    'Country of activity: the EU country where the goods are placed on the market (buyer\'s country).',
  ] },
  { title: 'Choosing the HS code', points: [
    'Choose the Annex I heading of the product, then the 6-digit code TRACES accepts (e.g. 0901 → 090111 for green coffee).',
    'Net weight: the whole shipment in kg, from the packing list or the weighbridge ticket.',
    'Scientific and common names are optional but help the authorities.',
  ] },
  { title: 'Where the plots come from', points: [
    'Farms of a lot: pick the farms (or a whole cooperative) that supplied the container. Their drawn polygons are used; farms without one are sent as a point.',
    'One producer + GeoJSON: export the plots from your GIS or a GPS app as GeoJSON (longitude, latitude).',
  ] },
  { title: 'Before you submit', points: [
    'Run “Check now”: it applies the TRACES rules without sending anything.',
    'After submitting, open My statements and use “Check in TRACES” to get the reference number and verification code to give your buyer.',
  ] },
];

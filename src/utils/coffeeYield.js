// Espacement et rendement annuel estimé du café (kg de café vert par an).
// Tous les chiffres agronomiques sont ici : modifier ce fichier pour les ajuster.
//
// Espacement conseillé et rendement par arbre : UCDA (Uganda Coffee Development Authority).
//   Robusta 3 × 3 m, 0,55–1,1 kg/arbre/an ; Arabica 2,4 × 2,4 m, 0,31–1 kg/arbre/an (café vert).
export const COFFEE = {
  robusta: { label: 'Robusta', spacing: 3, perTree: [0.55, 1.1] },
  arabica: { label: 'Arabica', spacing: 2.4, perTree: [0.31, 1] },
};

// HYPOTHÈSE (pas de courbe UCDA publiée trouvée) : part du plein rendement selon l'âge en années.
// Rien avant 3 ans, plein rendement à partir de 5 ans.
const AGE_SHARE = [0, 0, 0, 0.35, 0.7];
export const ageShare = (age) => (age < 0 ? 0 : AGE_SHARE[age] ?? 1);

export const SPACING_MIN = 0.5;
export const SPACING_MAX = 10;
const DENSE_RATIO = 1.25; // au-delà : plus serré que l'espacement conseillé

const positive = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

export const isCoffee = (cropName) => /coffee|café/i.test(cropName || '');
/** 'robusta' | 'arabica' ; null pour une autre culture ou un mélange (« Coffee Robusta+Arabica »). */
export const coffeeType = (cropName) => {
  if (!isCoffee(cropName)) return null;
  const found = Object.keys(COFFEE).filter((t) => cropName.toLowerCase().includes(t));
  return found.length === 1 ? found[0] : null;
};

/** Vide accepté ; sinon entre 0,5 et 10 m. */
export const spacingValid = (v) => v === '' || v == null || (Number(v) >= SPACING_MIN && Number(v) <= SPACING_MAX);

/**
 * Estimation pour un enregistrement farm data. null si la culture n'est pas du Robusta / Arabica,
 * ou s'il manque à la fois la surface et le nombre d'arbres.
 * Le nombre d'arbres saisi prime sur celui calculé (surface ÷ espacement).
 */
export const estimateCoffee = (record, cropName, { year = new Date().getFullYear(), years = 5 } = {}) => {
  const type = coffeeType(cropName);
  if (!type) return null;
  const ref = COFFEE[type];
  const area = positive(record.tilled_land_size);
  const row = positive(record.row_spacing_m);
  const tree = positive(record.tree_spacing_m);
  const spacingKnown = Boolean(row && tree);
  const spacing = spacingKnown ? [row, tree] : [ref.spacing, ref.spacing];
  const counted = positive(record.number_of_tree);
  const trees = counted ?? (area ? Math.round((area * 10000) / (spacing[0] * spacing[1])) : null);
  if (!trees) return null;

  // Densité réelle si arbres et surface sont connus, sinon celle de l'espacement saisi
  const density = counted && area ? counted / area : spacingKnown ? 10000 / (row * tree) : null;
  const planted = record.planting_date ? new Date(record.planting_date).getFullYear() : NaN;
  const ageKnown = Number.isFinite(planted);
  const inYear = (y) => {
    const share = ageKnown ? ageShare(y - planted) : 1;
    const [low, high] = ref.perTree.map((kg) => Math.round(trees * kg * share));
    return { year: y, low, high, mid: Math.round((low + high) / 2) };
  };
  return {
    type, ref, trees, counted: Boolean(counted), spacing, spacingKnown, ageKnown,
    treesPerHa: density && Math.round(density),
    dense: Boolean(density && density > DENSE_RATIO * (10000 / ref.spacing ** 2)),
    current: inYear(year),
    // Sans date de plantation, toutes les années seraient identiques
    projection: ageKnown ? Array.from({ length: years }, (_, i) => inYear(year + i)) : [],
  };
};

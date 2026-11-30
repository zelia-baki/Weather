// =============================================================================
//  src/components/Shop/geo.js — producing countries and where to put them
//
//  Shared by the landing globe and Our story. Names as they may come from the
//  database (English or French) all point to the same entry.
// =============================================================================

// Producing countries the globe knows how to place.
export const COUNTRIES = [
  ['Ethiopia', 9.1, 40.5, ['ethiopie']], ['Kenya', 0.0, 37.9, []], ['Uganda', 1.4, 32.3, ['ouganda']],
  ['Rwanda', -1.9, 29.9, []], ['Burundi', -3.4, 29.9, []], ['Tanzania', -6.4, 34.9, ['tanzanie', 'united republic of tanzania']],
  ['DR Congo', -2.9, 23.7, ['rdc', 'drc', 'democratic republic of the congo', 'republique democratique du congo']],
  ['Congo', -0.7, 15.8, ['republic of the congo', 'congo-brazzaville']],
  ['Cameroon', 5.7, 12.4, ['cameroun']], ["Côte d'Ivoire", 7.5, -5.5, ['ivory coast', "cote d'ivoire"]],
  ['Ghana', 7.9, -1.0, []], ['Nigeria', 9.1, 8.7, []], ['Togo', 8.6, 0.8, []], ['Benin', 9.3, 2.3, ['benin']],
  ['Burkina Faso', 12.2, -1.6, []], ['Mali', 17.6, -4.0, []], ['Senegal', 14.5, -14.5, ['senegal']],
  ['Guinea', 9.9, -9.7, ['guinee']], ['Sierra Leone', 8.5, -11.8, []], ['Liberia', 6.4, -9.4, []],
  ['Chad', 15.5, 18.7, ['tchad']], ['Sudan', 12.9, 30.2, ['soudan']], ['Mozambique', -18.7, 35.5, []],
  ['Madagascar', -18.8, 46.9, []], ['Malawi', -13.3, 34.3, []], ['Zambia', -13.1, 27.8, ['zambie']],
  ['Zimbabwe', -19.0, 29.2, []], ['Brazil', -14.2, -51.9, ['bresil']], ['Colombia', 4.6, -74.3, ['colombie']],
  ['Peru', -9.2, -75.0, ['perou']], ['Ecuador', -1.8, -78.2, ['equateur']], ['Bolivia', -16.3, -63.6, ['bolivie']],
  ['Venezuela', 6.4, -66.6, []], ['Honduras', 15.2, -86.2, []], ['Guatemala', 15.8, -90.2, []],
  ['El Salvador', 13.8, -88.9, ['salvador']], ['Nicaragua', 12.9, -85.2, []], ['Costa Rica', 9.7, -83.8, []],
  ['Panama', 8.5, -80.8, []], ['Mexico', 23.6, -102.6, ['mexique']], ['Jamaica', 18.1, -77.3, ['jamaique']],
  ['Dominican Republic', 18.7, -70.2, ['republique dominicaine']], ['Yemen', 15.6, 48.5, []],
  ['India', 20.6, 79.0, ['inde']], ['Sri Lanka', 7.9, 80.8, []], ['Vietnam', 14.1, 108.3, ['viet nam']],
  ['Laos', 19.9, 102.5, []], ['Thailand', 15.9, 100.9, ['thailande']], ['Indonesia', -2.5, 118.0, ['indonesie']],
  ['Philippines', 12.9, 121.8, []], ['Papua New Guinea', -6.3, 143.9, ['papouasie-nouvelle-guinee', 'png']],
];

export const normalize = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const COUNTRY_INDEX = new Map();
COUNTRIES.forEach(([name, lat, lng, aliases]) => {
  [name, ...aliases].forEach(a => COUNTRY_INDEX.set(normalize(a), { name, lat, lng }));
});


/** "Uganda", "Ouganda", "UG"… → { name, lat, lng } or null. */
export const placeOf = (country) => COUNTRY_INDEX.get(normalize(country)) ?? null;

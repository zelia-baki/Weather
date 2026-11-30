// src/utils/region.js
// ─────────────────────────────────────────────────────────────────────────────
//  Prix régionaux côté front.
//  · Le pays de livraison est mémorisé (localStorage « nk_country »), sinon
//    deviné depuis la langue du navigateur, sinon UG.
//  · Les régions et leurs coefficients viennent de /api/pricing/regions
//    (chargés une seule fois pour toute l'application).
//  · priceFor() applique EXACTEMENT le même calcul et le même arrondi que le
//    serveur (app/utils/pricing.py). Le serveur recalcule de toute façon le
//    prix au paiement : le front ne fait qu'afficher.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState, useCallback } from 'react';
import axiosInstance from '../axiosInstance';

const STORAGE_KEY = 'nk_country';
const DEFAULT_COUNTRY = 'UG';

// Tous les codes pays ISO 3166-1 alpha-2 (+ XK Kosovo).
const ALL_CODES = (
  'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ ' +
  'CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET ' +
  'FI FJ FM FO FR GA GB GD GE GG GH GI GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IM ' +
  'IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU ' +
  'LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR ' +
  'NZ OM PA PE PG PH PK PL PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL ' +
  'SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA ' +
  'VC VE VN VU WS XK YE YT ZA ZM ZW'
).split(' ');

let displayNames = null;
try {
  displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch { /* vieux navigateur : on affiche le code */ }

export const countryName = (code) => {
  if (!code) return '';
  if (code === 'XK') return 'Kosovo';
  try { return displayNames?.of(code) || code; } catch { return code; }
};

// [{ code: 'UG', name: 'Uganda' }, …] trié par nom
export const COUNTRIES = ALL_CODES
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name));

export const detectCountry = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && ALL_CODES.includes(saved)) return saved;
  } catch { /* stockage indisponible */ }
  const langs = navigator.languages || [navigator.language || ''];
  for (const lang of langs) {
    const region = (lang.split('-')[1] || '').toUpperCase();
    if (ALL_CODES.includes(region)) return region;
  }
  return DEFAULT_COUNTRY;
};

export const saveCountry = (code) => {
  try { localStorage.setItem(STORAGE_KEY, code); } catch { /* ignore */ }
};

// ── Chargement unique des régions ────────────────────────────────────────────
let regionsPromise = null;
export const loadRegions = (force = false) => {
  if (!regionsPromise || force) {
    regionsPromise = axiosInstance
      .get('/api/pricing/regions')
      .then((res) => res.data)
      .catch(() => {
        regionsPromise = null;                 // on réessaiera plus tard
        return { regions: [], fallback_region: 'rest_of_world', no_decimal_currencies: [] };
      });
  }
  return regionsPromise;
};

const regionOf = (data, country) => {
  if (!data?.regions?.length || !country) return null;
  return (
    data.regions.find((r) => r.countries && r.countries.includes(country)) ||
    data.regions.find((r) => r.code === data.fallback_region) ||
    null
  );
};

const roundPrice = (amount, currency, data) => {
  const noDecimals = (data?.no_decimal_currencies || ['UGX', 'KES', 'TZS', 'RWF'])
    .includes((currency || '').toUpperCase());
  return noDecimals ? Math.round(amount) : Math.round(amount * 100) / 100;
};

// ── Hook ────────────────────────────────────────────────────────────────────
//   const { country, setCountry, region, priceFor } = useRegionalPricing();
//   priceFor(product.price, product.currency)  → prix pour ce pays
export const useRegionalPricing = () => {
  const [country, setCountryState] = useState(detectCountry);
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    loadRegions().then((d) => { if (alive) setData(d); });
    return () => { alive = false; };
  }, []);

  // Every component using this hook follows the same country: changing it in
  // the shop's selector updates the cards, the cart and the summary at once.
  useEffect(() => {
    const onChange = (e) => setCountryState(e.detail);
    window.addEventListener(COUNTRY_EVENT, onChange);
    return () => window.removeEventListener(COUNTRY_EVENT, onChange);
  }, []);

  const setCountry = useCallback((code) => {
    saveCountry(code);
    setCountryState(code);
    window.dispatchEvent(new CustomEvent(COUNTRY_EVENT, { detail: code }));
  }, []);

  const region = useMemo(() => regionOf(data, country), [data, country]);
  const multiplier = region ? Number(region.multiplier) : 1;

  const priceFor = useCallback(
    (base, currency) => {
      if (base === null || base === undefined || base === '') return null;
      return roundPrice(Number(base) * multiplier, currency, data);
    },
    [multiplier, data]
  );

  return { country, setCountry, region, multiplier, priceFor, ready: !!data };
};

// Petit sélecteur réutilisable : <CountrySelect value={country} onChange={setCountry} />
export const countryOptions = COUNTRIES;

// ── Devise d'affichage selon le pays ─────────────────────────────────────────
//   France → EUR, United States → USD, United Kingdom → GBP, Uganda → UGX…
//   Les pays absents de la table voient l'USD.
const COUNTRY_EVENT = 'nk-country-change';

const EURO_COUNTRIES = 'AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES AD MC SM VA ME XK'.split(' ');
const XOF_COUNTRIES = 'BJ BF CI GW ML NE SN TG'.split(' ');
const XAF_COUNTRIES = 'CM CF TD CG GQ GA'.split(' ');
const CURRENCY_BY_COUNTRY = {
  US: 'USD', GB: 'GBP', CH: 'CHF', LI: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CN: 'CNY',
  IN: 'INR', AE: 'AED', SA: 'SAR', SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF',
  RO: 'RON', TR: 'TRY', ZA: 'ZAR', NG: 'NGN', GH: 'GHS', EG: 'EGP', MA: 'MAD', UG: 'UGX', KE: 'KES',
  TZ: 'TZS', RW: 'RWF', BI: 'BIF', ET: 'ETB', CD: 'CDF', BR: 'BRL', MX: 'MXN', SG: 'SGD', HK: 'HKD', KR: 'KRW',
};

export const currencyForCountry = (code) => {
  if (EURO_COUNTRIES.includes(code)) return 'EUR';
  if (XOF_COUNTRIES.includes(code)) return 'XOF';
  if (XAF_COUNTRIES.includes(code)) return 'XAF';
  return CURRENCY_BY_COUNTRY[code] || 'USD';
};

// Devises sans décimales (même liste que le serveur, app/utils/fx.py).
const ZERO_DECIMAL = ['UGX', 'JPY', 'KRW', 'XOF', 'XAF', 'RWF', 'BIF', 'CLP', 'VND', 'GNF', 'KMF', 'DJF', 'PYG', 'VUV', 'XPF', 'ISK',
  'KES', 'TZS'];
const roundIn = (amount, currency) =>
  (ZERO_DECIMAL.includes(currency) ? Math.round(amount) : Math.round(amount * 100) / 100);

// Taux du jour, chargés une seule fois : GET /api/pricing/fx-rates (même source
// et même cache que les paiements côté serveur).
let ratesPromise = null;
export const loadRates = () => {
  if (!ratesPromise) {
    ratesPromise = axiosInstance
      .get('/api/pricing/fx-rates', { params: { base: 'USD' } })
      .then((res) => res.data)
      .catch(() => { ratesPromise = null; return null; });   // sans taux : on affiche la devise d'origine
  }
  return ratesPromise;
};

// ── Hook : prix régional, dans la devise du pays de livraison ───────────────
//   const { local, displayCurrency } = useLocalPrice();
//   local(product.price, product.currency)
//     → { amount, currency, converted, original, originalCurrency }
//   converted = false tant que les taux ne sont pas chargés (ou si la devise
//   est déjà la bonne) : on montre alors le prix d'origine, rien ne casse.
export const useLocalPrice = () => {
  const pricing = useRegionalPricing();
  const [fx, setFx] = useState(null);

  useEffect(() => {
    let alive = true;
    loadRates().then((d) => { if (alive) setFx(d); });
    return () => { alive = false; };
  }, []);

  const displayCurrency = currencyForCountry(pricing.country);
  const { priceFor } = pricing;

  const local = useCallback((base, currency) => {
    const regional = priceFor(base, currency);
    if (regional === null) return null;
    const from = (currency || '').toUpperCase();
    const rates = fx?.rates;
    const original = { original: regional, originalCurrency: from };
    if (!rates || from === displayCurrency || !rates[from] || !rates[displayCurrency]) {
      return { amount: regional, currency: from, converted: false, ...original };
    }
    const amount = roundIn((regional / rates[from]) * rates[displayCurrency], displayCurrency);
    return { amount, currency: displayCurrency, converted: true, ...original };
  }, [priceFor, fx, displayCurrency]);

  return { ...pricing, displayCurrency, local, ratesDate: fx?.date || null };
};
// =============================================================================
//  src/components/Shop/storefront.js — the one look of every public page
//
//  Landing, shop, product, checkout, auctions, receipts: they all import their
//  colours, fonts and navigation from here, so the site reads as one place.
//  Change a colour here and every page follows.
//
//  Two palettes, one per domain (see brand.js):
//    · Nkusu — warm white, deep brown (never black), forest green.
//    · 2tume — the exchange: off-white, night navy, signal orange. No green:
//              green is Nkusu's colour, and the two sites must not look alike.
//
//  The token NAMES stay the same for both (GREEN = "primary accent", BROWN =
//  "secondary accent", FOREST = "the dark band"), so no page needs to know
//  which domain it is on.
// =============================================================================
import { BRAND } from '../../brand';

const TUME = BRAND.key === '2tume';

const NKUSU_THEME = {
  BG: '#f8f5ef',             // page background, warm white
  WHITE: '#ffffff',          // cards
  CREAM: '#fbf8f2',
  SAND: '#f4f3f0',           // image wells, skeletons: a neutral off-white, never beige
  INK: '#2b1e15',            // text: deep brown
  BROWN: '#8a5a35',          // eyebrows, active states, lot prices
  BROWN_HOVER: '#734a2b',
  GREEN: '#2f5d3a',          // primary actions, accents
  GREEN_HOVER: '#264d30',
  FOREST: '#1f3a2a',         // the rare dark band
  RUST: '#a8642a',           // warnings, low stock, errors (amber brown, not red)
  BORDER: 'rgba(43,30,21,0.12)',
  MUTED: 'rgba(43,30,21,0.62)',
  FAINT: 'rgba(43,30,21,0.42)',
  GREEN_TINT: 'rgba(47,93,58,0.08)',
  BROWN_TINT: 'rgba(43,30,21,0.045)',
};

const TUME_THEME = {
  BG: '#f4f2ed',             // page background, cool off-white
  WHITE: '#ffffff',
  CREAM: '#faf9f6',
  SAND: '#ecebe6',
  INK: '#0b1b2b',            // text: night navy
  BROWN: '#5b7a99',          // secondary accent: steel blue
  BROWN_HOVER: '#4a6680',
  GREEN: '#d24e0c',          // primary accent: signal orange (white text stays readable)
  GREEN_HOVER: '#b5420a',
  FOREST: '#0b1b2b',         // the dark band: night navy
  RUST: '#b45309',
  BORDER: 'rgba(11,27,43,0.12)',
  MUTED: 'rgba(11,27,43,0.64)',
  FAINT: 'rgba(11,27,43,0.44)',
  GREEN_TINT: 'rgba(210,78,12,0.08)',
  BROWN_TINT: 'rgba(11,27,43,0.045)',
};

const T = TUME ? TUME_THEME : NKUSU_THEME;

// ── Colours ──────────────────────────────────────────────────────────────────
export const {
  BG, WHITE, CREAM, SAND, INK, BROWN, BROWN_HOVER, GREEN, GREEN_HOVER, FOREST, RUST,
  BORDER, MUTED, FAINT, GREEN_TINT, BROWN_TINT,
} = T;
export const LIVE = GREEN;                // live auction: the site's accent, never red
export const LINE = BORDER;
export const LIVE_TINT = TUME ? 'rgba(210,78,12,0.1)' : 'rgba(47,93,58,0.1)';

// Tints of the accent, for focus rings, hover borders, light fills: accent(0.1).
const ACCENT_RGB = TUME ? '210,78,12' : '47,93,58';
export const accent = (alpha) => `rgba(${ACCENT_RGB},${alpha})`;

// "It's valid / paid / active". Nkusu: its green. 2tume: a "verified" blue —
// orange would read as a warning, and green belongs to Nkusu.
export const SUCCESS = TUME ? '#1e5a8a' : GREEN;
const SUCCESS_RGB = TUME ? '30,90,138' : '47,93,58';
export const success = (alpha) => `rgba(${SUCCESS_RGB},${alpha})`;

// Former names, kept so older pages keep compiling.
export const CLAY = BROWN;

// ── Type ─────────────────────────────────────────────────────────────────────
// 2tume: a wide grotesk for titles instead of the Nkusu serif.
export const sans = { fontFamily: TUME ? "'Inter', sans-serif" : "'Epilogue', sans-serif" };
export const serif = { fontFamily: TUME ? "'Space Grotesk', sans-serif" : "'Cormorant Garamond', serif" };
export const mono = { fontFamily: "'JetBrains Mono', monospace" };

export const FONTS_URL = TUME
  ? 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap'
  : 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=Epilogue:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap';

export const EASE = 'cubic-bezier(.22,1,.36,1)';

// ── Navigation shared by the landing header, the shop header and the footer ─
// Nkusu (boss, 2026-12-08): only Shop and Auctions, plus Wholesale (business
// buyers) in the place of Verify. "Our story" moves to the footer.
export const STORE_NAV = TUME ? [
  { to: '/shop', label: 'Shop', end: true },
  { to: '/auctions', label: 'Auctions' },
  { to: '/otc', label: 'OTC' }, { to: '/membership', label: 'Membership' },
  { to: '/verify', label: 'Verify' },
  { to: '/shop/ourstory', label: 'Our story' },
] : [
  { to: '/shop', label: 'Shop', end: true },
  { to: '/auctions', label: 'Auctions' },
  { to: '/wholesale', label: 'Wholesale' },
];

/** One line that says what this storefront is, per domain. */
export const STORE_BLURB = BRAND.key === '2tume'
  ? 'A commodity exchange for traceable lots: shop, live auctions and certified warehouse receipts.'
  : 'Coffee, cocoa and more, whose plot of origin is mapped, checked against the 2020 canopy and documented for EUDR.';

// ── Formatting ───────────────────────────────────────────────────────────────

/** Big amounts read better without cents: 45,000 UGX, but 8.40 USD. */
export const fmtPrice = (n) => {
  const v = Number(n || 0);
  return v.toLocaleString('en-US', v >= 1000
    ? { maximumFractionDigits: 0 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/** "1000kg" → "1,000 kg", "kg" stays "kg". */
export const fmtUnit = (unit) => String(unit ?? '').trim()
  .replace(/^(\d+)\s*([a-zA-Z]+)$/, (_, n, u) => `${Number(n).toLocaleString('en-US')} ${u}`);

export const fmtQty = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

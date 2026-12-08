import React, { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import { useLocalPrice, COUNTRIES } from '../../utils/region';
import { BRAND } from '../../brand';
import LotCard from './LotCard';
import PageHeader from './PageHeader';
import { IS_TUME, usePolling, useFavorites, isNew, ageMs, clockTime } from './live';
import { INK, BROWN, RUST, BORDER, MUTED, FAINT, WHITE, sans, serif, EASE, plural } from './storefront';

// =============================================================================
//  src/components/Shop/ShopPage.jsx — the catalogue
//
//  · Stock status comes from the SERVER (`product.stock_status`), not
//    recomputed here: one rule, not two implementations that drift apart.
//  · A single lot shows its total first (handled by LotCard).
//  · REGIONAL PRICES: cards show the price for the chosen delivery country
//    ("Prices for delivery to …", remembered across the site).
//  · /shop?category=<id> (from the landing page) opens on that category.
// =============================================================================

const COPY = BRAND.key === '2tume'
  ? { eyebrow: 'The shop', title: 'Traceable lots,', accent: 'ready to ship.',
      lede: 'Every commodity on the exchange, graded and stored in certified warehouses. Pick a category or browse them all.' }
  : { eyebrow: 'The shop', title: 'Every lot,', accent: 'traced to its plot.',
      lede: 'Coffee, cocoa and more from farms verified against deforestation. The premium pays for the proof.' };

const Chip = ({ active, onClick, children }) => (
  <button type="button" role="tab" aria-selected={active} onClick={onClick}
    style={{ ...sans, fontSize: 13, fontWeight: 500, padding: '9px 18px', borderRadius: 100, cursor: 'pointer',
      whiteSpace: 'nowrap', border: `1px solid ${active ? BROWN : BORDER}`,
      background: active ? BROWN : 'transparent', color: active ? '#fff' : MUTED, transition: `all .3s ${EASE}` }}>
    {children}
  </button>
);

const ShopPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);   // id, not name
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { country, setCountry, displayCurrency, ratesDate } = useLocalPrice();
  const [saved] = useFavorites();
  const firstLoad = useRef(true);

  // Read on arrival, then (2tume) silently again every minute: new lots and
  // stock changes appear without a reload. The URL category is read once.
  const updatedAt = usePolling(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        axiosInstance.get('/api/ecommerce/products'),
        axiosInstance.get('/api/ecommerce/categories'),
      ]);
      setProducts(prodRes.data ?? []);
      setCategories(catRes.data ?? []);
      setError('');
      if (firstLoad.current) {
        const wanted = searchParams.get('category');
        const match = (catRes.data ?? []).find(c => String(c.id) === wanted);
        if (match) setActiveCategory(match.id);
        else if (wanted === 'saved' && IS_TUME) setActiveCategory('saved');   // from the account menu
      }
    } catch {
      // A failed refresh keeps what is on screen; only the first load shows an error.
      if (firstLoad.current) setError('The catalogue could not be loaded. Please try again shortly.');
    } finally {
      firstLoad.current = false;
      setLoading(false);
    }
  }, IS_TUME ? 60000 : 24 * 3600 * 1000);

  const nameOf = useMemo(() => {
    const map = new Map(categories.map(c => [String(c.id), c.name]));
    return (p) => map.get(String(p.category_id)) ?? p.category ?? null;
  }, [categories]);

  // Only categories that actually have lots get a chip.
  const chips = categories.filter(c => products.some(p => String(p.category_id) === String(c.id)));

  // Filter by id, not name: two categories with the same name never mix.
  const savedCount = products.filter(p => saved.includes(p.id)).length;
  const byFilter = activeCategory === 'saved'
    ? products.filter(p => saved.includes(p.id))
    : activeCategory
      ? products.filter(p => String(p.category_id) === String(activeCategory))
      : products;
  // 2tume: newest lots first, so what just arrived is what visitors see.
  const filtered = IS_TUME ? [...byFilter].sort((a, b) => ageMs(a.date_created) - ageMs(b.date_created)) : byFilter;
  const newThisWeek = products.filter(p => isNew(p.date_created)).length;

  return (
    <div>
      <PageHeader {...COPY} />

      {/* ── Toolbar: categories + delivery country ───────────────────── */}
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '28px 24px 0',
        display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div role="tablist" aria-label="Filter by category" className="shop-chips"
          style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, maxWidth: '100%' }}>
          <Chip active={!activeCategory} onClick={() => setActiveCategory(null)}>All</Chip>
          {chips.map(cat => (
            <Chip key={cat.id} active={String(activeCategory) === String(cat.id)} onClick={() => setActiveCategory(cat.id)}>
              {cat.name}
            </Chip>
          ))}
          {IS_TUME && savedCount > 0 && (
            <Chip active={activeCategory === 'saved'} onClick={() => setActiveCategory('saved')}>♥ Saved ({savedCount})</Chip>
          )}
        </div>

        <label style={{ ...sans, fontSize: 12.5, color: MUTED, display: 'flex', alignItems: 'center', gap: 10 }}>
          Prices for delivery to
          <select value={country} onChange={e => setCountry(e.target.value)}
            style={{ ...sans, fontSize: 13, padding: '9px 14px', borderRadius: 100, maxWidth: 220, cursor: 'pointer',
              border: `1px solid ${BORDER}`, background: WHITE, color: INK, outline: 'none' }}>
            {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <span style={{ ...sans, fontSize: 12, fontWeight: 600, color: INK, padding: '6px 11px', borderRadius: 100,
            border: `1px solid ${BORDER}`, background: WHITE }}>{displayCurrency}</span>
        </label>
      </div>

      {/* ── Description of the chosen category (written in the admin) ─── */}
      {(() => {
        const cat = categories.find(c => String(c.id) === String(activeCategory));
        const text = cat?.description?.trim();
        return text ? (
          <div style={{ maxWidth: 1180, margin: '0 auto', padding: '22px 24px 0' }}>
            <p style={{ ...serif, fontSize: 22, lineHeight: 1.45, color: INK, margin: 0, maxWidth: 760 }}>
              <span style={{ ...sans, fontSize: 11, fontWeight: 600, letterSpacing: 2, textTransform: 'uppercase', color: BROWN, display: 'block', marginBottom: 6 }}>
                {cat.name}
              </span>
              {text}
            </p>
          </div>
        ) : null;
      })()}

      {/* ── Grid ─────────────────────────────────────────────────────── */}
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '28px 24px 110px' }}>
        {!loading && !error && (
          <div style={{ ...sans, fontSize: 13, color: FAINT, marginBottom: 20, display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              {plural(filtered.length, 'lot')}
              {IS_TUME && newThisWeek > 0 && <span className="live-new">{newThisWeek} new this week</span>}
              {IS_TUME && updatedAt && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <span className="live-dot" aria-hidden="true" /> Live · updated {clockTime(updatedAt)}
                </span>
              )}
            </span>
            {ratesDate && <span>Prices in {displayCurrency} at today’s exchange rate</span>}
          </div>
        )}

        {loading && <p style={{ ...sans, color: FAINT }} aria-busy="true">Loading lots…</p>}
        {!loading && error && <p style={{ ...sans, color: RUST }}>{error}</p>}
        {!loading && !error && filtered.length === 0 && (
          <div style={{ padding: '60px 0', textAlign: 'center' }}>
            <p style={{ ...serif, fontSize: 28, color: INK, margin: '0 0 8px' }}>
              {activeCategory === 'saved' ? 'No saved lots yet.' : 'Nothing here yet.'}
            </p>
            <p style={{ ...sans, fontSize: 14, color: MUTED, margin: 0 }}>
              {activeCategory === 'saved' ? 'Tap the heart on a lot to keep it here.' : 'New lots arrive with every harvest.'}
            </p>
          </div>
        )}

        <div style={{ display: 'grid', gap: 22, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
          {filtered.map((product, i) => (
            <LotCard key={product.id} lot={product} index={i % 4}
              crop={nameOf(product)} showBadge={!activeCategory} />
          ))}
        </div>
      </div>

      <style>{'.shop-chips::-webkit-scrollbar { display: none; }'}</style>
    </div>
  );
};

export default ShopPage;

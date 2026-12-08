import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  WHITE, SAND, INK, BROWN, GREEN, RUST, BORDER, MUTED,
  sans, serif, mono, EASE, fmtPrice, fmtUnit, fmtQty,
} from './storefront';
import { useLocalPrice } from '../../utils/region';
import { Heart } from 'lucide-react';
import { accent } from './storefront';
import { IS_TUME, isNew, useFavorites, useTilt } from './live';
// =============================================================================
//  src/components/Shop/LotCard.jsx — the product card, everywhere
//
//  Used by the landing page and the shop grid, so a lot looks the same
//  wherever a buyer meets it.
//
//  · square photo, or a drawn placeholder when there is none (or it fails)
//  · origin · category, name on two lines max, price at the bottom
//  · single lots show their total first: that is the figure that commits
//  · stock and deforestation-free status as small pills on the photo
// =============================================================================

const useReveal = (delay, enabled) => {
  const ref = useRef(null);
  const [shown, setShown] = useState(!enabled);
  useEffect(() => {
    if (!enabled) return undefined;
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); observer.disconnect(); }
    }, { threshold: 0.12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return [ref, {
    opacity: shown ? 1 : 0,
    transform: shown ? 'none' : 'translateY(24px)',
    transition: `opacity 1s ${EASE} ${delay}ms, transform 1s ${EASE} ${delay}ms`,
  }];
};

/** Shown when a lot has no photo, or its photo fails to load. */
export const LotPlaceholder = ({ crop, origin }) => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', gap: 14, textAlign: 'center', padding: 24,
    background: 'radial-gradient(ellipse 80% 60% at 50% 35%, #ffffff 0%, #f6f5f2 60%, #efeeea 100%)' }}>
    <svg width="54" height="54" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M32 58C32 58 10 46 10 26C10 14 20 6 32 6C44 6 54 14 54 26C54 46 32 58 32 58Z"
        stroke={BROWN} strokeOpacity=".45" strokeWidth="1.6" />
      <path d="M32 12V56M32 24L22 18M32 32L20 26M32 40L22 36M32 24L42 18M32 32L44 26M32 40L42 36"
        stroke={GREEN} strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
    <div>
      <div style={{ ...serif, fontStyle: 'italic', fontSize: 22, color: 'rgba(43,30,21,0.55)', lineHeight: 1.1 }}>
        {crop || 'Single origin'}
      </div>
      {origin && (
        <div style={{ ...mono, fontSize: 10, letterSpacing: 2, color: 'rgba(43,30,21,0.4)', textTransform: 'uppercase', marginTop: 6 }}>
          {origin}
        </div>
      )}
    </div>
  </div>
);

const Pill = ({ children, tone = 'light' }) => {
  const tones = {
    light: { background: 'rgba(251,248,242,0.94)', color: INK },
    green: { background: 'rgba(251,248,242,0.94)', color: GREEN },
    brown: { background: BROWN, color: '#fff' },
    rust: { background: RUST, color: '#fff' },
    dark: { background: 'rgba(43,30,21,0.78)', color: '#fff' },
  };
  return (
    <span style={{ ...sans, fontSize: 11, fontWeight: 600, padding: '5px 11px', borderRadius: 100,
      backdropFilter: 'blur(6px)', whiteSpace: 'nowrap', ...tones[tone] }}>
      {children}
    </span>
  );
};

/**
 * @param lot        product from /api/ecommerce/products
 * @param crop       category name to show (optional)
 * @param showBadge  put the category as a pill on the photo instead of the text line
 * @param unitPrice  fallback price per unit; normally the card computes the buyer's own
 *                   price itself (regional coefficient + currency of their country)
 * @param index      position in its row, for the staggered reveal
 * @param reveal     fade in when scrolled into view
 */
const LotCard = ({ lot, crop, showBadge = false, unitPrice, index = 0, reveal: animate = true }) => {
  const [hover, setHover] = useState(false);
  const [broken, setBroken] = useState(false);
  const [ref, reveal] = useReveal(index * 80, animate);

  const image = !broken && lot.images?.[0];
  const isOut = lot.stock_status === 'out';
  const isLow = lot.stock_status === 'low';
  const isLot = lot.sale_mode === 'lot';
  // Price for the buyer's country, in the buyer's currency (France → EUR…).
  const { local } = useLocalPrice();
  const lp = local(lot.price, lot.currency);
  const price = lp ? lp.amount : (unitPrice ?? Number(lot.price));
  const cur = lp ? lp.currency : lot.currency;
  const lotTotal = Number(lot.stock_qty || 0) * price;

  // 2tume extras: NEW badge, save heart, tilt towards the mouse.
  const [saved, toggleSave] = useFavorites();
  const tilt = useTilt(4);
  const isSaved = saved.includes(lot.id);
  const fresh = IS_TUME && isNew(lot.date_created);

  const card = (
    <Link ref={IS_TUME ? undefined : ref} to={`/shop/${lot.id}`}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      style={{ ...(IS_TUME ? {} : reveal), textDecoration: 'none', display: 'flex', flexDirection: 'column', height: IS_TUME ? '100%' : undefined,
        background: WHITE, borderRadius: 16, overflow: 'hidden',
        opacity: IS_TUME ? (isOut ? 0.6 : 1) : (isOut ? reveal.opacity * 0.6 : reveal.opacity),
        border: `1px solid ${hover ? accent(0.35) : BORDER}`,
        boxShadow: hover ? '0 20px 44px rgba(43,30,21,0.09)' : '0 1px 2px rgba(43,30,21,0.03)',
        transform: IS_TUME ? undefined : (hover ? 'translateY(-4px)' : reveal.transform),
        transition: IS_TUME ? `border-color .4s ease, box-shadow .5s ${EASE}` : `${reveal.transition}, border-color .4s ease, box-shadow .5s ${EASE}` }}>

      <div style={{ position: 'relative', aspectRatio: '1 / 1', overflow: 'hidden', background: SAND }}>
        {image ? (
          <img src={image} alt={lot.name} loading="lazy" onError={() => setBroken(true)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
              filter: isOut ? 'grayscale(0.6)' : 'none',
              transform: hover ? 'scale(1.05)' : 'none', transition: `transform 1.4s ${EASE}` }}/>
        ) : (
          <LotPlaceholder crop={crop} origin={lot.origin_country} />
        )}

        <div style={{ position: 'absolute', top: 12, left: 12, right: IS_TUME ? (fresh ? 108 : 56) : 12, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {showBadge && crop && image && <Pill>{crop}</Pill>}
          {isLot && !isOut && <Pill tone="brown">Single lot</Pill>}
          {/* No "Deforestation-free" pill on the card (boss, 2026-12-08): it stays on the lot page. */}
        </div>

        {(isOut || isLow) && (
          <div style={{ position: 'absolute', bottom: 12, left: 12 }}>
            {isOut
              ? <Pill tone="dark">{isLot ? 'Sold' : 'Out of stock'}</Pill>
              : <Pill tone="rust">Only {fmtQty(lot.stock_qty)} {lot.unit} left</Pill>}
          </div>
        )}
      </div>

      <div style={{ padding: '18px 20px 20px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ ...mono, fontSize: 10, letterSpacing: 1.8, color: BROWN, textTransform: 'uppercase', marginBottom: 8 }}>
          {[lot.origin_country, showBadge && image ? null : crop].filter(Boolean).join(' · ') || 'Single origin'}
        </div>
        <h3 style={{ ...serif, fontSize: 23, color: INK, fontWeight: 500, margin: 0, lineHeight: 1.15,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {lot.name}
        </h3>
        {(lot.process_method || lot.varietal) && (
          <div style={{ ...sans, fontSize: 12, color: MUTED, marginTop: 6 }}>
            {[lot.process_method, lot.varietal].filter(Boolean).join(' · ')}
          </div>
        )}

        <div style={{ marginTop: 'auto', paddingTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          {isLot ? (
            <div>
              <div style={{ whiteSpace: 'nowrap' }}>
                <span style={{ ...sans, fontSize: 17, fontWeight: 600, color: BROWN }}>{fmtPrice(lotTotal)}</span>
                <span style={{ ...sans, fontSize: 12, color: MUTED }}> {cur}</span>
              </div>
              <div style={{ ...sans, fontSize: 11.5, color: MUTED, marginTop: 2 }}>
                {fmtQty(lot.stock_qty)} {lot.unit} × {fmtPrice(price)}
              </div>
            </div>
          ) : (
            <div style={{ whiteSpace: 'nowrap' }}>
              <span style={{ ...sans, fontSize: 17, fontWeight: 600, color: INK }}>{fmtPrice(price)}</span>
              <span style={{ ...sans, fontSize: 12, color: MUTED }}> {cur} / {fmtUnit(lot.unit)}</span>
            </div>
          )}
          <span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14,
            background: hover ? GREEN : 'transparent', color: hover ? '#fff' : INK,
            border: `1px solid ${hover ? GREEN : BORDER}`, transition: `all .35s ${EASE}` }}>→</span>
        </div>
      </div>
    </Link>
  );

  if (!IS_TUME) return card;

  // The heart sits beside the link, not inside it: a button inside a link is invalid HTML.
  return (
    <div ref={ref} style={{ ...reveal, position: 'relative' }}>
      <div {...tilt.handlers} style={{ height: '100%', transform: `${tilt.transform}${hover ? ' translateY(-4px)' : ''}`,
        transition: tilt.transition, transformStyle: 'preserve-3d', position: 'relative' }}>
        {card}
        <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 6, alignItems: 'center', zIndex: 2 }}>
          {fresh && <span className="live-new">New</span>}
          <button type="button" onClick={() => toggleSave(lot.id)} aria-pressed={isSaved}
            aria-label={isSaved ? `Remove ${lot.name} from saved lots` : `Save ${lot.name}`}
            className={`live-heart${isSaved ? ' live-heart-on' : ''}`}>
            <Heart size={16} strokeWidth={2} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default LotCard;

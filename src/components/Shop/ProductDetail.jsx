import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import { useCart } from '../../context/CartContext';
import { SpecStrip, TastingNotes, StoryBlocks, ProofPanel } from './ProductStory';
import Swal from 'sweetalert2';
import { useLocalPrice, COUNTRIES } from '../../utils/region';
import { LotPlaceholder } from './LotCard';
import FromThePlot from './FromThePlot';
import QualitySheet from './QualitySheet';
import { Heart } from 'lucide-react';
import { IS_TUME, isNew, timeAgo, useFavorites, RiseText, useArrived } from './live';
import {
  BG, WHITE, SAND, INK, BROWN, GREEN, GREEN_HOVER, RUST, BORDER, MUTED, FAINT, GREEN_TINT, BROWN_TINT,
  sans, serif, mono, EASE, fmtPrice, fmtUnit, fmtQty,
} from './storefront';

// =============================================================================
//  src/components/Shop/ProductDetail.jsx — the product page
//
//  Left: the photos (sticky on desktop). Right: what it is, then one white
//  purchase card. The card changes shape with the sale mode:
//    'unit'   → number of items          ("3 bags")
//    'weight' → kg, with minimum and step ("12.5 kg at 50 $/kg")
//    'lot'    → one button, all or nothing ("Take this lot · 12 kg")
//
//  Subscription: a product sold by the kilo offers "One-time / Subscribe";
//  subscribing goes to /shop/subscribe/:id instead of the cart.
//
//  Regional prices: the price shown depends on the delivery country chosen.
//  The server recomputes the same price at payment.
// =============================================================================

const FREQUENCIES = [1, 2, 3, 4];
const everyLabel = (w) => (w === 1 ? 'every week' : `every ${w} weeks`);

// Same rule as Subscription.is_subscribable on the server.
const isSubscribable = (p) =>
  p && p.sale_mode === 'weight' && p.unit === 'kg' && !p.is_auction_only;

const Label = ({ children }) => (
  <div style={{ ...sans, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: FAINT, marginBottom: 10 }}>
    {children}
  </div>
);

// ── Purchase pieces ──────────────────────────────────────────────────────────

const QuantityPicker = ({ product, quantity, setQuantity }) => {
  const { min_order_qty: min, order_step: step, stock_qty: stock, unit } = product;
  const isWeight = product.sale_mode === 'weight';

  const clamp = (v) => {
    if (Number.isNaN(v)) return min;
    const steps = Math.round((v - min) / step);
    const snapped = min + steps * step;
    return Math.min(stock, Math.max(min, Number(snapped.toFixed(3))));
  };

  const stepBtn = {
    width: 44, height: 44, background: 'none', border: 'none', color: INK, cursor: 'pointer', fontSize: 18,
  };

  return (
    <div style={{ marginBottom: 22 }}>
      <Label>Quantity</Label>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${BORDER}`, borderRadius: 100, background: BG }}>
          <button onClick={() => setQuantity(clamp(quantity - step))} aria-label="Decrease quantity" style={stepBtn}>−</button>
          <input
            type="number" value={quantity} min={min} max={stock} step={step}
            onChange={e => setQuantity(Number(e.target.value))}
            onBlur={e => setQuantity(clamp(Number(e.target.value)))}
            aria-label={`Quantity in ${unit}`}
            className="pd-qty"
            style={{ ...sans, width: 64, textAlign: 'center', fontSize: 15, fontWeight: 600,
              border: 'none', outline: 'none', background: 'transparent', color: INK }}
          />
          <span style={{ ...sans, fontSize: 13, color: MUTED }}>{unit}</span>
          <button onClick={() => setQuantity(clamp(quantity + step))} aria-label="Increase quantity" style={stepBtn}>+</button>
        </div>
        <span style={{ ...sans, fontSize: 12.5, color: FAINT }}>{fmtQty(stock)} {unit} available</span>
      </div>
      {isWeight && (min > 1 || step > 1) && (
        <p style={{ ...sans, fontSize: 12, color: FAINT, margin: '10px 0 0' }}>
          Orders from {fmtQty(min)} {unit}, in steps of {fmtQty(step)} {unit}.
        </p>
      )}
    </div>
  );
};

const LotSummary = ({ product, unitPrice, currency }) => (
  <div style={{ background: BROWN_TINT, borderRadius: 14, padding: '16px 18px', marginBottom: 22,
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
    <div>
      <div style={{ ...sans, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: BROWN, marginBottom: 4 }}>
        Sold as one lot
      </div>
      <div style={{ ...sans, fontSize: 14, color: INK }}>
        {fmtQty(product.stock_qty)} {product.unit} × {fmtPrice(unitPrice)} {currency}
      </div>
    </div>
    <span style={{ ...sans, fontSize: 12, color: MUTED, textAlign: 'right' }}>All or nothing</span>
  </div>
);

/** Segmented control: one-time purchase or subscription. */
const PurchaseMode = ({ mode, setMode, weeks, setWeeks }) => {
  const seg = (active) => ({
    ...sans, flex: 1, padding: '11px 12px', borderRadius: 100, fontSize: 13, fontWeight: 600,
    cursor: 'pointer', border: 'none',
    background: active ? WHITE : 'transparent', color: active ? INK : MUTED,
    boxShadow: active ? '0 1px 3px rgba(43,30,21,0.12)' : 'none', transition: `all .3s ${EASE}`,
  });
  const chip = (active) => ({
    ...sans, padding: '8px 14px', borderRadius: 100, fontSize: 12.5, fontWeight: 500, cursor: 'pointer',
    border: `1px solid ${active ? GREEN : BORDER}`, background: active ? GREEN_TINT : 'transparent',
    color: active ? GREEN : MUTED,
  });

  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 100, background: 'rgba(43,30,21,0.06)' }}>
        <button type="button" style={seg(mode === 'once')} onClick={() => setMode('once')}>One-time</button>
        <button type="button" style={seg(mode === 'subscribe')} onClick={() => setMode('subscribe')}>Subscribe</button>
      </div>

      {mode === 'subscribe' && (
        <div style={{ marginTop: 14 }}>
          <Label>Deliver</Label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {FREQUENCIES.map(w => (
              <button key={w} type="button" style={chip(weeks === w)} onClick={() => setWeeks(w)}>
                {w === 1 ? 'Every week' : `Every ${w} weeks`}
              </button>
            ))}
          </div>
          <p style={{ ...sans, fontSize: 12.5, color: MUTED, margin: '12px 0 0', lineHeight: 1.6 }}>
            You pay the first delivery now, then each one when it is ready, by SMS payment link.
            Pause or cancel anytime.
          </p>
        </div>
      )}
    </div>
  );
};

const Reassurance = () => (
  <div style={{ display: 'grid', gap: 10, marginTop: 22, paddingTop: 20, borderTop: `1px solid ${BORDER}` }}>
    {[
      ['M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11Z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', 'Traced to the plot it grew on'],
      ['M3 7h18v10H3z M3 10h18', 'Mobile Money, card or Google Pay'],
      ['M3 7h11v9H3z M14 10h4l3 3v3h-7z M7 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z M17 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z', 'We call you to arrange delivery'],
    ].map(([d, text]) => (
      <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 12, ...sans, fontSize: 13, color: MUTED }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
        {text}
      </div>
    ))}
  </div>
);

// ── Gallery ──────────────────────────────────────────────────────────────────
const Gallery = ({ product, isOut, crop }) => {
  const [active, setActive] = useState(0);
  const [broken, setBroken] = useState({});
  const images = (product.images ?? []).filter((_, i) => !broken[i]);
  const current = images[active] ?? images[0];

  useEffect(() => { setActive(0); }, [product.id]);

  return (
    <div className="pd-gallery">
      <div style={{ position: 'relative', aspectRatio: '1', background: SAND, borderRadius: 22, overflow: 'hidden' }}>
        {current ? (
          <img src={current} alt={product.name}
            onError={() => setBroken(b => ({ ...b, [product.images.indexOf(current)]: true }))}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
              filter: isOut ? 'grayscale(0.6)' : 'none' }} />
        ) : (
          <LotPlaceholder crop={crop} origin={product.origin_country} />
        )}
        <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {product.sale_mode === 'lot' && !isOut && (
            <span style={{ ...sans, fontSize: 12, fontWeight: 600, padding: '6px 13px', borderRadius: 100, background: BROWN, color: '#fff' }}>
              Single lot
            </span>
          )}
          {product.is_deforestation_free && (
            <span style={{ ...sans, fontSize: 12, fontWeight: 600, padding: '6px 13px', borderRadius: 100,
              background: 'rgba(251,248,242,0.94)', color: GREEN }}>
              ✓ Deforestation-free
            </span>
          )}
        </div>
      </div>

      {images.length > 1 && (
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          {images.map((url, i) => (
            <button key={url} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`}
              style={{ width: 72, height: 72, borderRadius: 12, overflow: 'hidden', padding: 0, cursor: 'pointer',
                background: SAND, border: `2px solid ${i === active ? BROWN : 'transparent'}`,
                opacity: i === active ? 1 : 0.7, transition: 'all .25s ease' }}>
              <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────

/** 2tume: when the lot was listed, and a button to save it (same list as the hearts on the cards). */
const TumeLotMeta = ({ product }) => {
  const [saved, toggleSave] = useFavorites();
  const on = saved.includes(product.id);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', margin: '-4px 0 18px' }}>
      <button type="button" onClick={() => toggleSave(product.id)} aria-pressed={on}
        style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600,
          padding: '8px 14px', borderRadius: 100, border: `1px solid ${on ? '#d24e0c' : BORDER}`,
          background: on ? 'rgba(210,78,12,0.08)' : 'transparent', color: on ? '#d24e0c' : INK, transition: 'all .25s ease' }}>
        <Heart size={15} fill={on ? 'currentColor' : 'none'} className={on ? 'live-heart-on' : undefined} />
        {on ? 'Saved' : 'Save this lot'}
      </button>
      {product.date_created && (
        <span style={{ ...sans, fontSize: 12.5, color: MUTED }}>Listed {timeAgo(product.date_created)}</span>
      )}
    </div>
  );
};

/** Rises when it first appears, i.e. once the lot has loaded. */
const RisingName = ({ text }) => <RiseText text={text} play={useArrived(80)} />;

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('once');     // 'once' | 'subscribe'
  const [weeks, setWeeks] = useState(2);
  const [hoverCta, setHoverCta] = useState(false);
  const { country, setCountry, local } = useLocalPrice();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setMode('once');
    axiosInstance.get(`/api/ecommerce/products/${id}`)
      .then(res => {
        if (cancelled) return;
        setProduct(res.data);
        setQuantity(res.data.min_order_qty || 1);
      })
      .catch(() => !cancelled && setProduct(null))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [id]);

  const handleAddToCart = () => {
    const qty = product.sale_mode === 'lot' ? product.stock_qty : quantity;
    addItem(product, qty);
    Swal.fire({
      icon: 'success', iconColor: GREEN,
      title: product.sale_mode === 'lot' ? 'Lot added to your cart' : 'Added to your cart',
      showCancelButton: true,
      confirmButtonText: 'View cart', cancelButtonText: 'Keep shopping',
      confirmButtonColor: GREEN, cancelButtonColor: '#b9ab97',
    }).then(r => { if (r.isConfirmed) navigate('/shop/checkout'); });
  };

  const handleSubscribe = () => {
    navigate(`/shop/subscribe/${product.id}?qty=${quantity}&weeks=${weeks}&country=${country}`);
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '48px 24px' }} aria-busy="true">
        <div className="pd-grid">
          <div style={{ aspectRatio: '1', borderRadius: 22, background: SAND, animation: 'pdPulse 1.4s ease-in-out infinite' }} />
          <div>
            {[40, 70, 90, 60].map((w, i) => (
              <div key={i} style={{ height: i === 1 ? 44 : 14, width: `${w}%`, borderRadius: 8, background: SAND,
                marginBottom: 18, animation: 'pdPulse 1.4s ease-in-out infinite' }} />
            ))}
          </div>
        </div>
        <style>{STYLES}</style>
      </div>
    );
  }

  if (!product) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}>
        <p style={{ ...serif, fontSize: 30, color: INK, margin: 0 }}>This product is no longer listed.</p>
        <Link to="/shop" style={{ ...sans, fontSize: 14, color: GREEN, fontWeight: 600, textDecoration: 'none' }}>
          Browse available lots →
        </Link>
      </div>
    );
  }

  const isOut = product.stock_status === 'out';
  const isLow = product.stock_status === 'low';
  const isLot = product.sale_mode === 'lot';
  const canSubscribe = isSubscribable(product) && !isOut;
  const subscribing = canSubscribe && mode === 'subscribe';
  // Price for the chosen delivery country (same computation as the server).
  // Shown in the buyer's currency (France → EUR…); the order itself is placed in
  // the lot's currency and the server recomputes the amount at payment.
  const lp = local(product.price, product.currency);
  const unitPrice = lp ? lp.amount : Number(product.price);
  const cur = lp ? lp.currency : product.currency;
  const lotTotal = Number(product.stock_qty || 0) * unitPrice;
  const lineTotal = isLot ? lotTotal : quantity * unitPrice;
  const crop = product.category_name || product.category;

  return (
    <div style={{ padding: '32px 24px 110px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" style={{ ...sans, fontSize: 13, color: FAINT, marginBottom: 28, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/shop" className="pd-crumb" style={{ color: MUTED, textDecoration: 'none' }}>Shop</Link>
          {crop && <><span>/</span><span>{crop}</span></>}
          <span>/</span><span style={{ color: INK }}>{product.name}</span>
        </nav>

        <div className="pd-grid">
          <Gallery product={product} isOut={isOut} crop={crop} />

          <div>
            <div style={{ ...mono, fontSize: 10.5, letterSpacing: 2.4, color: BROWN, textTransform: 'uppercase', marginBottom: 14,
              display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {[product.origin_country, crop].filter(Boolean).join(' · ') || 'Single origin'}
              {IS_TUME && isNew(product.date_created) && <span className="live-new">New</span>}
            </div>
            <h1 style={{ ...serif, fontSize: 'clamp(36px, 4.4vw, 54px)', lineHeight: 1.02, color: INK,
              fontWeight: IS_TUME ? 600 : 500, letterSpacing: IS_TUME ? '-0.025em' : 0, margin: '0 0 18px' }}>
              {IS_TUME ? <RisingName text={product.name} /> : product.name}
            </h1>
            {IS_TUME && <TumeLotMeta product={product} />}
            {product.description && (
              <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.75, color: MUTED, margin: 0 }}>{product.description}</p>
            )}

            <SpecStrip product={product} />
            <TastingNotes notes={product.tasting_notes} />

            {product.certification_labels?.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '20px 0 0' }}>
                {product.certification_labels.map(label => (
                  <span key={label} style={{ ...sans, fontSize: 12, padding: '6px 13px', borderRadius: 100,
                    background: GREEN_TINT, color: GREEN }}>
                    {label}
                  </span>
                ))}
              </div>
            )}

            {/* ── Purchase card ─────────────────────────────────────── */}
            <div style={{ marginTop: 30, background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22,
              padding: 'clamp(22px, 3vw, 30px)', boxShadow: '0 24px 50px rgba(43,30,21,0.06)' }}>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 22 }}>
                <div>
                  <span style={{ ...sans, fontSize: 32, fontWeight: 600, color: INK, letterSpacing: -0.5 }}>{fmtPrice(unitPrice)}</span>
                  <span style={{ ...sans, fontSize: 14, color: MUTED }}> {cur} / {fmtUnit(product.unit)}</span>
                </div>
                <label style={{ ...sans, fontSize: 12, color: FAINT, display: 'flex', alignItems: 'center', gap: 8 }}>
                  Deliver to
                  <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Delivery country"
                    style={{ ...sans, fontSize: 12.5, padding: '7px 12px', borderRadius: 100, maxWidth: 170, cursor: 'pointer',
                      border: `1px solid ${BORDER}`, background: BG, color: INK, outline: 'none' }}>
                    {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </label>
              </div>
              {lp?.converted && (
                <p style={{ ...sans, fontSize: 12, color: FAINT, margin: '-14px 0 20px', lineHeight: 1.6 }}>
                  At today’s exchange rate. The lot is priced at {fmtPrice(lp.original)} {lp.originalCurrency} / {fmtUnit(product.unit)}.
                </p>
              )}

              {canSubscribe && <PurchaseMode mode={mode} setMode={setMode} weeks={weeks} setWeeks={setWeeks} />}
              {!isOut && isLot && <LotSummary product={product} unitPrice={unitPrice} currency={cur} />}
              {!isOut && !isLot && <QuantityPicker product={product} quantity={quantity} setQuantity={setQuantity} />}

              {isLow && !isLot && (
                <p style={{ ...sans, fontSize: 13, color: RUST, margin: '0 0 16px', fontWeight: 500 }}>
                  Only {fmtQty(product.stock_qty)} {product.unit} left.
                </p>
              )}
              {isOut && (
                <p style={{ ...sans, fontSize: 14, color: MUTED, margin: '0 0 18px', lineHeight: 1.6 }}>
                  {isLot ? 'This lot has been sold.' : 'This product is sold out.'} More lots from the
                  same origin arrive with every harvest.
                </p>
              )}

              <button
                onClick={subscribing ? handleSubscribe : handleAddToCart}
                disabled={isOut}
                onMouseEnter={() => setHoverCta(true)} onMouseLeave={() => setHoverCta(false)}
                style={{
                  ...sans, width: '100%', padding: '17px 20px', borderRadius: 100, border: 'none',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
                  background: isOut ? 'rgba(43,30,21,0.08)' : hoverCta ? GREEN_HOVER : GREEN,
                  color: isOut ? FAINT : '#fff', fontWeight: 600, fontSize: 15,
                  cursor: isOut ? 'not-allowed' : 'pointer', transition: `background .3s ${EASE}`,
                }}>
                <span>
                  {isOut ? 'Sold out' : subscribing ? 'Subscribe' : isLot ? 'Take this lot' : 'Add to cart'}
                </span>
                {!isOut && (
                  <span style={{ fontWeight: 500, opacity: 0.9 }}>
                    {fmtPrice(lineTotal)} {cur}{subscribing ? ` ${everyLabel(weeks)}` : ''}
                  </span>
                )}
              </button>

              {!subscribing && (
                <Link to="/shop/checkout" className="pd-crumb" style={{ ...sans, display: 'block', textAlign: 'center',
                  textDecoration: 'none', fontSize: 13, color: MUTED, marginTop: 14 }}>
                  View cart →
                </Link>
              )}

              <Reassurance />
            </div>

            <ProofPanel traceability={product.traceability} />
          </div>
        </div>

        {product.quality && (
          <QualitySheet quality={product.quality} showReceiptLink
            style={{ maxWidth: 980, margin: '56px auto 0' }} />
        )}

        <FromThePlot product={product} crop={crop} />

        <div style={{ maxWidth: 760, margin: '40px auto 0' }}>
          <StoryBlocks product={product} />
        </div>
      </div>

      <style>{STYLES}</style>
    </div>
  );
};

const STYLES = `
  .pd-grid { display: grid; grid-template-columns: 1.05fr 1fr; gap: clamp(32px, 5vw, 72px); align-items: start; }
  .pd-gallery { position: sticky; top: 96px; }
  .pd-crumb:hover { color: ${INK} !important; }
  .pd-qty::-webkit-outer-spin-button, .pd-qty::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .pd-qty { -moz-appearance: textfield; }
  @keyframes pdPulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
  @media (max-width: 900px) {
    .pd-grid { grid-template-columns: 1fr; }
    .pd-gallery { position: static; }
  }
`;

export default ProductDetail;

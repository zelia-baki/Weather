import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import { SpecStrip, TastingNotes, StoryBlocks, ProofPanel } from '../Shop/ProductStory';
import { LotPlaceholder } from '../Shop/LotCard';
import FromThePlot from '../Shop/FromThePlot';
import PaymentModal from '../Payment/PaymentModal';
import { orderPaymentProvider } from '../Payment/paymentProviders';
import {
  BG, WHITE, SAND, INK, GREEN, GREEN_HOVER, CLAY, BORDER, MUTED, FAINT, GREEN_TINT, BROWN_TINT,
  EASE, mono, sans, serif,
} from '../Shop/storefront';

// =============================================================================
//  src/components/Auction/LotDetail.jsx
//
//  Route: /auction/lot/:id
//
//  Same layout as a product page — photos left (sticky), the lot right — but
//  the purchase card becomes a live bidding card: current price, countdown on
//  the SERVER clock, quick-bid chips, and an anonymised history that animates
//  as new bids land.
//
//  The story (specs, tasting notes, grower, plot, proof) is written once on
//  the product and reused here as on the shop.
// =============================================================================

const POLL_MS = 5000;

const fmt = (n, d = 2) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: 3 });

const Label = ({ children }) => (
  <div style={{ ...sans, fontSize: 12, color: FAINT, marginBottom: 8 }}>{children}</div>
);

// ── Countdown, on the server clock ───────────────────────────────────────────
const useRemaining = (endsAt, offsetMs) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  if (!endsAt) return null;
  return Math.max(0, new Date(endsAt).getTime() - (Date.now() + offsetMs));
};

const Countdown = ({ endsAt, offsetMs }) => {
  const remaining = useRemaining(endsAt, offsetMs);
  if (remaining == null) return <span style={{ ...sans, fontSize: 15, color: FAINT }}>n/a</span>;
  if (remaining === 0) return <span style={{ ...sans, fontSize: 22, fontWeight: 600, color: FAINT }}>Closed</span>;

  const s = Math.floor(remaining / 1000);
  const parts = [[Math.floor(s / 86400), 'd'], [Math.floor((s % 86400) / 3600), 'h'], [Math.floor((s % 3600) / 60), 'm'], [s % 60, 's']]
    .filter(([v, u], i, all) => v > 0 || u === 's' || u === 'm' || all.slice(0, i).some(([x]) => x > 0));
  const urgent = remaining < 5 * 60 * 1000;

  return (
    <span style={{ display: 'inline-flex', gap: 6, alignItems: 'baseline' }}>
      {parts.map(([v, u]) => (
        <span key={u} style={{ display: 'inline-flex', alignItems: 'baseline' }}>
          <span key={`${u}-${v}`} className="ld-digit" style={{ ...sans, fontSize: 28, fontWeight: 600, letterSpacing: -0.5,
            color: urgent ? CLAY : INK, fontVariantNumeric: 'tabular-nums' }}>
            {String(v).padStart(2, '0')}
          </span>
          <span style={{ ...sans, fontSize: 13, color: FAINT, marginLeft: 2 }}>{u}</span>
        </span>
      ))}
    </span>
  );
};

// ── Bidding card ─────────────────────────────────────────────────────────────
// ── Lot remporté : payer sur place (Mobile Money ou carte) ───────────────────
const WonLotPanel = ({ order, onPaid }) => {
  const [open, setOpen] = useState(false);
  const provider = useMemo(() => orderPaymentProvider(order.id), [order.id]);
  const paid = !['pending', 'payment_failed'].includes(order.status);
  const due = order.payment_due_at ? new Date(order.payment_due_at) : null;
  const late = due && due < new Date();
  return (
    <div style={{ marginTop: 18, padding: '20px 22px', borderRadius: 18, background: paid ? GREEN_TINT : WHITE,
      border: `1px solid ${paid ? 'transparent' : GREEN}` }}>
      <p style={{ ...sans, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: GREEN, margin: '0 0 6px', fontWeight: 700 }}>
        {paid ? 'Paid · thank you' : 'You won this lot'}
      </p>
      <p style={{ ...serif, fontSize: 28, color: INK, margin: '0 0 6px', fontWeight: 600 }}>
        {fmt(order.total_amount)} {order.currency}
      </p>
      {!paid && due && (
        <p style={{ ...sans, fontSize: 13.5, color: late ? '#b42318' : MUTED, margin: '0 0 16px' }}>
          {late ? 'Payment deadline passed on ' : 'Pay before '}
          {due.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          {late ? '. Pay now to keep the lot.' : ' to keep the lot.'}
        </p>
      )}
      {paid ? (
        <Link to="/shop/orders" style={{ ...sans, fontSize: 14, color: GREEN, fontWeight: 600, textDecoration: 'none' }}>See my orders →</Link>
      ) : (
        <>
          <button type="button" onClick={() => setOpen(true)}
            style={{ ...sans, width: '100%', padding: '15px 20px', borderRadius: 100, border: 'none', background: GREEN,
              color: '#fff', fontWeight: 600, fontSize: 15, cursor: 'pointer' }}>
            Pay now · {fmt(order.total_amount)} {order.currency}
          </button>
          <p style={{ ...sans, fontSize: 12, color: FAINT, textAlign: 'center', margin: '10px 0 0' }}>
            Mobile Money (MTN, Airtel) or card
          </p>
          <PaymentModal variant="storefront" isOpen={open} onClose={() => { setOpen(false); onPaid(); }}
            title={`Auction lot · order #${order.id}`}
            prices={{ [order.currency]: order.total_amount }} defaultCurrency={order.currency}
            provider={provider} onSuccess={onPaid} />
        </>
      )}
    </div>
  );
};

const BidPanel = ({ lot, myStatus, onPlaced }) => {
  const [mode, setMode] = useState('manual');   // 'manual' | 'auto'
  const [amount, setAmount] = useState(lot.next_min_bid);
  const [busy, setBusy] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => { setAmount(lot.next_min_bid); }, [lot.next_min_bid]);

  const isAuto = mode === 'auto';
  const leading = myStatus?.is_leading;
  const canBid = myStatus?.can_bid ?? false;
  const total = Number(amount || 0) * lot.weight_kg;
  const step = Number(lot.min_increment) || 0.1;
  const tooLow = Number(amount) < lot.next_min_bid;
  const disabled = busy || !canBid || tooLow;

  const submit = async () => {
    setBusy(true);
    try {
      const url = isAuto
        ? `/api/auction/lots/${lot.id}/autobid`
        : `/api/auction/lots/${lot.id}/bid`;
      const body = isAuto
        ? { max_amount_per_kg: Number(amount) }
        : { amount_per_kg: Number(amount) };
      const res = await axiosInstance.post(url, body);

      Swal.fire({
        icon: res.data?.is_leading ? 'success' : 'info',
        iconColor: res.data?.is_leading ? GREEN : CLAY,
        title: res.data?.is_leading ? 'You are the highest bidder' : 'Bid placed',
        text: res.data?.is_leading
          ? (res.data?.extended ? 'Bidding was extended. Someone can still respond.' : undefined)
          : 'A higher automatic bid is already in place on this lot.',
        timer: res.data?.is_leading && !res.data?.extended ? 1800 : undefined,
        showConfirmButton: !res.data?.is_leading || res.data?.extended,
        confirmButtonColor: GREEN,
      });
      onPlaced();
    } catch (err) {
      const status = err.response?.status;
      Swal.fire({
        icon: status === 402 || status === 403 ? 'warning' : 'error',
        iconColor: CLAY,
        title: status === 402 || status === 403 ? 'Bidding not available' : 'Bid rejected',
        text: err.response?.data?.msg || 'Your bid could not be placed.',
        confirmButtonColor: GREEN,
      });
    } finally {
      setBusy(false);
    }
  };

  if (!lot.is_open && myStatus?.won_order) {
    return <WonLotPanel order={myStatus.won_order} onPaid={onPlaced} />;
  }

  if (!lot.is_open) {
    return (
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginTop: 18, padding: '18px 20px', borderRadius: 16, background: BROWN_TINT }}>
        <span style={{ fontSize: 16, color: CLAY }}>✓</span>
        <p style={{ ...sans, fontSize: 15, color: INK, margin: 0, lineHeight: 1.6 }}>
          {lot.status === 'sold' || lot.status === 'awaiting_payment'
            ? 'This lot has been awarded.'
            : lot.status === 'unsold'
              ? 'This lot did not meet its reserve.'
              : 'Bidding has closed on this lot.'}
        </p>
      </div>
    );
  }

  const seg = (active) => ({
    ...sans, flex: 1, padding: '11px 12px', borderRadius: 100, fontSize: 13, fontWeight: 600, cursor: 'pointer', border: 'none',
    background: active ? WHITE : 'transparent', color: active ? INK : MUTED,
    boxShadow: active ? '0 1px 3px rgba(43,30,21,0.12)' : 'none', transition: `all .3s ${EASE}`,
  });

  // Quick choices: the minimum, then one and two increments above it.
  const quick = [0, 1, 2].map(k => Number((lot.next_min_bid + k * step).toFixed(3)));

  return (
    <div style={{ marginTop: 18 }}>
      {leading && (
        <div className="ld-leading" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderRadius: 14,
          background: GREEN_TINT, color: GREEN, ...sans, fontSize: 13.5, fontWeight: 600, marginBottom: 16 }}>
          <span style={{ width: 22, height: 22, borderRadius: '50%', background: GREEN, color: '#fff', display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>✓</span>
          You are currently the highest bidder
        </div>
      )}

      {!canBid && (
        <div style={{ padding: '14px 16px', borderRadius: 14, background: BROWN_TINT, marginBottom: 16, ...sans, fontSize: 13.5,
          lineHeight: 1.6, color: INK }}>
          Register for this auction to bid.{' '}
          <Link to={`/auction/${lot.auction_slug || ''}#register`} style={{ color: GREEN, fontWeight: 600, textDecoration: 'none' }}>
            Go to registration →
          </Link>
        </div>
      )}

      {/* Two different gestures, not two settings of the same one: a bid
          commits an exact amount; automatic bidding commits a ceiling. */}
      <div style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 100, background: 'rgba(43,30,21,0.06)', marginBottom: 18 }}>
        <button type="button" style={seg(!isAuto)} onClick={() => setMode('manual')}>Place a bid</button>
        <button type="button" style={seg(isAuto)} onClick={() => setMode('auto')}>Automatic bidding</button>
      </div>

      <Label>
        {isAuto
          ? 'Your maximum per kilo: we only commit what is needed to keep you in the lead.'
          : `Your bid per kilo (minimum ${fmt(lot.next_min_bid)} ${lot.currency})`}
      </Label>

      <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${tooLow ? CLAY : BORDER}`, borderRadius: 100, background: BG }}>
        <button type="button" aria-label="Lower" onClick={() => setAmount(a => Math.max(lot.next_min_bid, Number((Number(a) - step).toFixed(3))))}
          style={{ width: 48, height: 50, border: 'none', background: 'none', fontSize: 18, color: INK, cursor: 'pointer' }}>−</button>
        <input type="number" value={amount} step={lot.min_increment} min={lot.next_min_bid}
          onChange={e => setAmount(e.target.value)}
          aria-label={isAuto ? 'Maximum price per kilo' : 'Price per kilo'}
          className="ld-amount"
          style={{ ...sans, flex: 1, minWidth: 0, textAlign: 'center', fontSize: 20, fontWeight: 600, border: 'none',
            outline: 'none', background: 'transparent', color: INK }}/>
        <span style={{ ...sans, fontSize: 13, color: MUTED }}>{lot.currency}/kg</span>
        <button type="button" aria-label="Raise" onClick={() => setAmount(a => Number((Number(a) + step).toFixed(3)))}
          style={{ width: 48, height: 50, border: 'none', background: 'none', fontSize: 18, color: INK, cursor: 'pointer' }}>+</button>
      </div>

      {!isAuto && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          {quick.map((q, i) => {
            const active = Number(amount) === q;
            return (
              <button key={q} type="button" onClick={() => setAmount(q)}
                style={{ ...sans, fontSize: 12.5, fontWeight: 500, padding: '7px 13px', borderRadius: 100, cursor: 'pointer',
                  border: `1px solid ${active ? GREEN : BORDER}`, background: active ? GREEN_TINT : 'transparent',
                  color: active ? GREEN : MUTED }}>
                {i === 0 ? 'Minimum' : `+${i} step${i > 1 ? 's' : ''}`} · {fmt(q)}
              </button>
            );
          })}
        </div>
      )}

      <button onClick={submit} disabled={disabled}
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        style={{
          ...sans, width: '100%', marginTop: 18, padding: '17px 20px', borderRadius: 100, border: 'none',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, fontWeight: 600, fontSize: 15,
          background: disabled ? 'rgba(43,30,21,0.08)' : hover ? GREEN_HOVER : GREEN,
          color: disabled ? FAINT : '#fff', cursor: disabled ? 'not-allowed' : 'pointer', transition: `background .3s ${EASE}`,
        }}>
        <span>{busy ? 'Sending…' : isAuto ? 'Set my maximum' : 'Place bid'}</span>
        <span style={{ fontWeight: 500, opacity: 0.9 }}>{fmt(total)} {lot.currency}</span>
      </button>
      <p style={{ ...sans, fontSize: 12, color: FAINT, textAlign: 'center', margin: '10px 0 0' }}>
        {fmt(lot.weight_kg)} kg × {fmt(amount)} {lot.currency}/kg
      </p>

      {myStatus?.autobid && (
        <p style={{ ...sans, fontSize: 12.5, color: MUTED, margin: '14px 0 0' }}>
          Your automatic maximum: <strong style={{ color: INK }}>{fmt(myStatus.autobid.max_amount_per_kg)} {lot.currency}/kg</strong>. It can only be raised.
        </p>
      )}
      {myStatus?.registration?.bid_limit != null && (
        <p style={{ ...sans, fontSize: 12.5, color: MUTED, margin: '8px 0 0' }}>
          {fmt(myStatus.registration.remaining_limit)} {lot.currency} left of your bidding limit.
        </p>
      )}
    </div>
  );
};

// ── History ──────────────────────────────────────────────────────────────────
const BidHistory = ({ bids, currency }) => {
  if (!bids?.length) {
    return (
      <div style={{ padding: '36px 24px', textAlign: 'center', borderRadius: 22, background: WHITE, border: `1px solid ${BORDER}` }}>
        <p style={{ ...serif, fontSize: 24, color: INK, margin: '0 0 6px' }}>No bids yet.</p>
        <p style={{ ...sans, fontSize: 14, color: MUTED, margin: 0 }}>The first one sets the pace.</p>
      </div>
    );
  }

  return (
    <div style={{ borderRadius: 22, background: WHITE, border: `1px solid ${BORDER}`, padding: '8px 24px' }}>
      {bids.map((bid, i) => (
        // The amount is public, the identity is not — that is the rule in a
        // blind sale, and the server already enforces it.
        <div key={bid.id} className={i === 0 ? 'ld-new' : ''} style={{ display: 'grid', gridTemplateColumns: '18px 1fr auto',
          gap: 14, alignItems: 'center', padding: '14px 0', borderTop: i === 0 ? 'none' : `1px solid ${BORDER}` }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', justifySelf: 'center',
            background: i === 0 ? GREEN : 'rgba(43,30,21,0.18)', boxShadow: i === 0 ? `0 0 0 4px ${GREEN_TINT}` : 'none' }} />
          <div>
            <div style={{ ...sans, fontSize: 14, color: INK, fontWeight: i === 0 ? 600 : 400 }}>
              {bid.bidder}{i === 0 && <span style={{ ...sans, fontSize: 11.5, color: GREEN, marginLeft: 8 }}>Leading</span>}
            </div>
            <div style={{ ...sans, fontSize: 12, color: FAINT, marginTop: 2 }}>
              {new Date(bid.date_created + 'Z').toLocaleString('en-US', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {bid.is_auto && ' · automatic'}
            </div>
          </div>
          <div style={{ ...sans, fontSize: 15, fontWeight: i === 0 ? 600 : 400, color: i === 0 ? GREEN : MUTED, whiteSpace: 'nowrap' }}>
            {fmt(bid.amount_per_kg)} <span style={{ fontSize: 12, fontWeight: 400 }}>{currency}/kg</span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Gallery ──────────────────────────────────────────────────────────────────
const Gallery = ({ lot, product }) => {
  const [active, setActive] = useState(0);
  const [broken, setBroken] = useState({});
  const images = (product?.images ?? []).filter((_, i) => !broken[i]);
  const current = images[active] ?? images[0];

  return (
    <div className="ld-gallery">
      <div style={{ position: 'relative', aspectRatio: '1', background: SAND, borderRadius: 22, overflow: 'hidden' }}>
        {current ? (
          <img src={current} alt={lot.name}
            onError={() => setBroken(b => ({ ...b, [product.images.indexOf(current)]: true }))}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}/>
        ) : (
          <LotPlaceholder crop={product?.category} origin={product?.origin_country} />
        )}
        <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ ...sans, fontSize: 12, fontWeight: 600, padding: '6px 13px', borderRadius: 100, background: CLAY, color: '#fff' }}>
            Lot {lot.lot_number}
          </span>
          {product?.is_deforestation_free && (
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
              style={{ width: 72, height: 72, borderRadius: 12, overflow: 'hidden', padding: 0, cursor: 'pointer', background: SAND,
                border: `2px solid ${i === active ? CLAY : 'transparent'}`, opacity: i === active ? 1 : 0.7 }}>
              <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────
const LotDetail = () => {
  const { id } = useParams();
  const [lot, setLot] = useState(null);
  const [myStatus, setMyStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const offsetRef = useRef(0);

  const load = useCallback(async (withSpinner = false) => {
    if (withSpinner) setLoading(true);
    try {
      const { data } = await axiosInstance.get(`/api/auction/lots/${id}`);
      setLot(data);
      // Server clock: a badly set browser would otherwise show "closed" on a
      // lot still open, or the reverse — which is worse.
      if (data.server_time) {
        offsetRef.current = new Date(data.server_time + 'Z').getTime() - Date.now();
      }
    } catch {
      setLot(null);
    } finally {
      if (withSpinner) setLoading(false);
    }
  }, [id]);

  const loadMyStatus = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get(`/api/auction/lots/${id}/my-status`);
      setMyStatus(data);
    } catch {
      // 401 is expected when the visitor is not signed in: not an error.
      setMyStatus(null);
    }
  }, [id]);

  useEffect(() => {
    load(true);
    loadMyStatus();
    const t = setInterval(() => { load(); loadMyStatus(); }, POLL_MS);
    return () => clearInterval(t);
  }, [load, loadMyStatus]);

  // The price pops when a new bid lands.
  const currentPrice = lot ? (lot.current_price_per_kg ?? lot.starting_price_per_kg) : null;
  const previous = useRef(currentPrice);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (currentPrice == null || previous.current === currentPrice) return undefined;
    const first = previous.current == null;
    previous.current = currentPrice;
    if (first) return undefined;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1600);
    return () => clearTimeout(t);
  }, [currentPrice]);

  const refresh = () => { load(); loadMyStatus(); };

  if (loading) {
    return (
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '48px 24px' }} aria-busy="true">
        <div className="ld-grid">
          <div style={{ aspectRatio: '1', borderRadius: 22, background: SAND, animation: 'ldPulse 1.4s ease-in-out infinite' }} />
          <div>{[40, 70, 100, 60].map((w, i) => (
            <div key={i} style={{ height: i === 2 ? 160 : i === 1 ? 44 : 14, width: `${w}%`, borderRadius: 12, background: SAND,
              marginBottom: 18, animation: 'ldPulse 1.4s ease-in-out infinite' }} />
          ))}</div>
        </div>
        <style>{STYLES}</style>
      </div>
    );
  }

  if (!lot) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}>
        <p style={{ ...serif, fontSize: 30, color: INK, margin: 0 }}>This lot no longer exists.</p>
        <Link to="/auctions" style={{ ...sans, fontSize: 14, color: GREEN, fontWeight: 600, textDecoration: 'none' }}>
          See all auctions →
        </Link>
      </div>
    );
  }

  const product = lot.product;
  const hasBids = lot.bid_count > 0;

  return (
    <div style={{ padding: '32px 24px 110px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>

        <nav aria-label="Breadcrumb" style={{ ...sans, fontSize: 13, color: FAINT, marginBottom: 28, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/auctions" className="ld-crumb" style={{ color: MUTED, textDecoration: 'none' }}>Auctions</Link>
          {lot.auction_slug && (
            <><span>/</span><Link to={`/auction/${lot.auction_slug}`} className="ld-crumb" style={{ color: MUTED, textDecoration: 'none' }}>The sale</Link></>
          )}
          <span>/</span><span style={{ color: INK }}>Lot {lot.lot_number}</span>
        </nav>

        <div className="ld-grid">
          <Gallery lot={lot} product={product} />

          <div>
            <div style={{ ...mono, fontSize: 10.5, letterSpacing: 2.4, color: CLAY, textTransform: 'uppercase', marginBottom: 14 }}>
              {[product?.origin_country, product?.process_method, product?.varietal].filter(Boolean).join(' · ') || `Lot ${lot.lot_number}`}
            </div>
            <h1 style={{ ...serif, fontSize: 'clamp(36px, 4.4vw, 54px)', lineHeight: 1.02, color: INK, fontWeight: 500, margin: '0 0 24px' }}>
              {lot.name}
            </h1>

            {/* ── The bidding card ─────────────────────────────────────── */}
            <div style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22, padding: 'clamp(22px, 3vw, 30px)',
              boxShadow: '0 24px 50px rgba(43,30,21,0.06)' }}>

              {/* Current price and time left side by side: the only two facts that decide a bid. */}
              <div className="ld-facts" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 20, paddingBottom: 20,
                borderBottom: `1px solid ${BORDER}` }}>
                <div>
                  <Label>{hasBids ? 'Current bid' : 'Opening price'}</Label>
                  <div key={currentPrice} className={flash ? 'ld-bump' : ''} style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                    <span style={{ ...sans, fontSize: 38, fontWeight: 600, letterSpacing: -1, lineHeight: 1, color: flash ? GREEN : INK,
                      transition: 'color 1.2s ease' }}>
                      {fmt(currentPrice)}
                    </span>
                    <span style={{ ...sans, fontSize: 14, color: MUTED }}>{lot.currency}/kg</span>
                  </div>
                  <div style={{ ...sans, fontSize: 13, color: CLAY, marginTop: 8 }}>{fmt(lot.current_total)} {lot.currency} for the lot</div>
                </div>
                <div>
                  <Label>{lot.is_open ? 'Time left' : 'Status'}</Label>
                  <Countdown endsAt={lot.ends_at} offsetMs={offsetRef.current} />
                  <div style={{ ...sans, fontSize: 13, color: MUTED, marginTop: 8 }}>
                    {lot.bid_count} {lot.bid_count === 1 ? 'bid' : 'bids'} · {fmt(lot.weight_kg, 0)} kg
                  </div>
                </div>
              </div>

              <BidPanel lot={lot} myStatus={myStatus} onPlaced={refresh} />
            </div>

            {product && (
              <>
                <SpecStrip product={product} />
                <TastingNotes notes={product.tasting_notes} />
                <ProofPanel traceability={product.traceability} />
              </>
            )}
          </div>
        </div>

        {/* ── History ──────────────────────────────────────────────── */}
        <section style={{ marginTop: 72 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 22 }}>
            <div>
              <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color: CLAY, marginBottom: 12 }}>
                Bidding history
              </div>
              <h2 style={{ ...serif, fontSize: 'clamp(30px, 3.6vw, 44px)', lineHeight: 1, color: INK, fontWeight: 500, margin: 0 }}>
                Every bid, <em style={{ color: GREEN }}>as it happened.</em>
              </h2>
            </div>
            <span style={{ ...sans, fontSize: 13, color: MUTED }}>Bidders stay anonymous</span>
          </div>
          <BidHistory bids={lot.bids} currency={lot.currency} />
        </section>

        {product && <FromThePlot product={product} crop={product.category} />}

        {product && (
          <div style={{ maxWidth: 760, margin: '40px auto 0' }}>
            <StoryBlocks product={product} />
          </div>
        )}
      </div>

      <style>{STYLES}</style>
    </div>
  );
};

const STYLES = `
  .ld-grid { display: grid; grid-template-columns: 1.05fr 1fr; gap: clamp(32px, 5vw, 72px); align-items: start; }
  .ld-gallery { position: sticky; top: 96px; }
  .ld-crumb:hover { color: ${INK} !important; }
  .ld-amount::-webkit-outer-spin-button, .ld-amount::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .ld-amount { -moz-appearance: textfield; }
  .ld-digit { display: inline-block; animation: ldTick .45s ${EASE}; }
  .ld-bump { animation: ldBump .9s ${EASE}; transform-origin: left center; }
  .ld-new { animation: ldIn .7s ${EASE}; }
  .ld-leading { animation: ldIn .6s ${EASE}; }
  @keyframes ldTick { from { opacity: 0; transform: translateY(-35%); } to { opacity: 1; transform: none; } }
  @keyframes ldBump { 0% { transform: scale(1); } 30% { transform: scale(1.08); } 100% { transform: scale(1); } }
  @keyframes ldIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
  @keyframes ldPulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
  @media (max-width: 900px) {
    .ld-grid { grid-template-columns: 1fr; }
    .ld-gallery { position: static; }
  }
  @media (max-width: 480px) {
    .ld-facts { grid-template-columns: 1fr !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ld-digit, .ld-bump, .ld-new, .ld-leading { animation: none !important; }
  }
`;

export default LotDetail;

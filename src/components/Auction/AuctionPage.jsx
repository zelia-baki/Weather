import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import AuctionAccessPanel from './AuctionAccessPanel';
import {
  BG, INK, GREEN, GREEN_HOVER, CLAY, SAND, BORDER, MUTED, FAINT, LIVE, BROWN_TINT, GREEN_TINT, EASE, mono, sans, serif,
} from '../Shop/storefront';

import { accent } from '../Shop/storefront';
// =============================================================================
//  src/components/Auction/AuctionPage.jsx — nouveau fichier
//
//  Route : /auction/:slug
//
//  Le compte à rebours se cale sur l'horloge du SERVEUR, pas sur celle du
//  navigateur. Une machine mal réglée afficherait sinon « clos » sur un lot
//  encore ouvert — ou l'inverse, ce qui est pire.
//
//  Rafraîchissement toutes les 5 s sur un endpoint léger. Un websocket
//  n'apporterait rien tant qu'une vente ne dépasse pas quelques dizaines de
//  participants simultanés.
// =============================================================================



const POLL_MS = 5000;

const fmt = (n, d = 2) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: 3 });

// ── Compte à rebours ─────────────────────────────────────────────────────────
const Countdown = ({ endsAt, offsetMs }) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  if (!endsAt) return null;
  const remaining = new Date(endsAt).getTime() - (Date.now() + offsetMs);
  if (remaining <= 0) return <span style={{ ...mono, fontSize: 12, color: 'rgba(43,30,21,0.4)' }}>Closed</span>;

  const s = Math.floor(remaining / 1000);
  const parts = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600),
                 Math.floor((s % 3600) / 60), s % 60];
  const urgent = remaining < 5 * 60 * 1000;
  const text = parts[0] > 0
    ? `${parts[0]}d ${parts[1]}h`
    : `${String(parts[1]).padStart(2, '0')}:${String(parts[2]).padStart(2, '0')}:${String(parts[3]).padStart(2, '0')}`;

  return (
    <span style={{ ...mono, fontSize: 12.5, color: urgent ? CLAY : 'rgba(43,30,21,0.55)',
      fontWeight: urgent ? 700 : 400 }}>
      {text}
    </span>
  );
};

// ── Cartouches de statistiques ───────────────────────────────────────────────
const StatCard = ({ value, label, accent }) => (
  <div style={{ background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 18,
    padding: '24px 22px', boxShadow: '0 18px 40px rgba(43,30,21,0.08)' }}>
    <div style={{ ...sans, fontSize: 26, fontWeight: 600, color: accent || INK, lineHeight: 1.1, letterSpacing: -0.3 }}>{value}</div>
    <div style={{ ...sans, fontSize: 12.5, color: 'rgba(43,30,21,0.5)', marginTop: 8 }}>
      {label}
    </div>
  </div>
);

const fmtDay = (iso) => iso
  ? new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
  : 'n/a';

// ── Formulaire d'enchère ─────────────────────────────────────────────────────
const BidForm = ({ lot, mode, onDone, onCancel }) => {
  const [amount, setAmount] = useState(lot.next_min_bid);
  const [busy, setBusy] = useState(false);
  const isAuto = mode === 'auto';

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

      const leading = res.data?.is_leading;
      Swal.fire({
        icon: leading ? 'success' : 'info',
        title: leading ? 'You are the highest bidder' : 'Bid placed',
        text: leading
          ? undefined
          : 'A higher automatic bid is already in place on this lot.',
        timer: leading ? 1800 : undefined,
        showConfirmButton: !leading,
      });
      onDone(res.data.lot);
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Bid rejected',
        text: err.response?.data?.msg || "Your bid could not be placed.",
      });
    } finally {
      setBusy(false);
    }
  };

  const total = Number(amount || 0) * lot.weight_kg;

  return (
    <div style={{ background: SAND, borderRadius: 16, padding: '20px 22px', marginTop: 12 }}>
      <div style={{ ...sans, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase',
        color: GREEN, marginBottom: 10 }}>
        {isAuto ? 'Automatic bidding' : 'Place a bid'}
      </div>

      <p style={{ ...sans, fontSize: 13, color: 'rgba(43,30,21,0.6)', marginBottom: 14 }}>
        {isAuto
          ? "Set the most you are willing to pay per kilo. We only commit the minimum needed to keep you in the lead."
          : `Minimum ${fmt(lot.next_min_bid)} ${lot.currency}/kg.`}
      </p>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          type="number" value={amount} step={lot.min_increment} min={lot.next_min_bid}
          onChange={e => setAmount(e.target.value)}
          aria-label={isAuto ? 'Maximum price per kilo' : 'Price per kilo'}
          style={{ ...mono, width: 130, padding: '11px 14px', borderRadius: 100,
            border: `1px solid ${BORDER}`, background: '#fff', color: INK, fontSize: 15 }}
        />
        <span style={{ ...sans, fontSize: 13, color: 'rgba(43,30,21,0.5)' }}>
          {lot.currency}/kg
        </span>
        <span style={{ ...mono, fontSize: 13, color: CLAY, marginLeft: 'auto' }}>
          = {fmt(total)} {lot.currency}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
        <button onClick={submit} disabled={busy || Number(amount) < lot.next_min_bid}
          style={{ ...sans, flex: 1, padding: '12px', borderRadius: 100, border: 'none',
            background: busy ? accent(0.5) : GREEN, color: BG,
            fontWeight: 700, fontSize: 13.5, cursor: busy ? 'wait' : 'pointer' }}>
          {busy ? 'Sending…' : isAuto ? 'Set my maximum' : 'Place bid'}
        </button>
        <button onClick={onCancel}
          style={{ ...sans, padding: '12px 20px', borderRadius: 100,
            border: `1px solid ${BORDER}`, background: 'transparent',
            color: 'rgba(43,30,21,0.6)', fontSize: 13.5, cursor: 'pointer' }}>
          Cancel
        </button>
      </div>
    </div>
  );
};

// ── Ligne de lot ─────────────────────────────────────────────────────────────
const LotRow = ({ lot, offsetMs, onUpdate, canBid }) => {
  const [mode, setMode] = useState(null);   // null | 'manual' | 'auto'
  // Un lot ouvert mais sur lequel on n'a pas le droit d'enchérir reste
  // consultable : le bouton est désactivé, pas masqué.
  const enabled = lot.is_open && canBid;
  const price = lot.current_price_per_kg ?? lot.starting_price_per_kg;

  // A new bid lands: the row glows green and the price pops, so a live
  // auction feels live.
  const previous = useRef(price);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (previous.current === price) return undefined;
    previous.current = price;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1600);
    return () => clearTimeout(t);
  }, [price]);

  return (
    <div className="ap-row" style={{ padding: '18px 22px', borderTop: `1px solid ${BORDER}`,
      background: flash ? accent(0.09) : 'transparent' }}>
      <div style={{ display: 'grid', gap: 16, alignItems: 'center',
        gridTemplateColumns: 'minmax(180px, 2.2fr) repeat(4, minmax(80px, 1fr)) auto' }}>

        <div>
          <Link to={`/auction/lot/${lot.id}`}
            style={{ ...serif, fontSize: 19, color: INK, textDecoration: 'none' }}>
            {lot.lot_number}. {lot.name}
          </Link>
          <div style={{ ...sans, fontSize: 11, color: 'rgba(43,30,21,0.45)', marginTop: 3 }}>
            {[lot.origin_country, lot.process_method, lot.varietal].filter(Boolean).join(' · ')}
          </div>
        </div>

        <div style={{ ...mono, fontSize: 13, color: 'rgba(43,30,21,0.65)' }}>
          {fmt(lot.weight_kg, 2)} kg
        </div>

        <div key={price} className={flash ? 'ap-bump' : ''} style={{ ...mono, fontSize: 14, color: INK, display: 'inline-block' }}>
          {fmt(price)} <span style={{ fontSize: 11, color: 'rgba(43,30,21,0.45)' }}>/kg</span>
        </div>

        <div style={{ ...mono, fontSize: 13, color: lot.bid_count ? GREEN : 'rgba(43,30,21,0.35)' }}>
          {lot.bid_count} {lot.bid_count === 1 ? 'bid' : 'bids'}
        </div>

        <div>
          <div style={{ ...mono, fontSize: 14, color: CLAY }}>{fmt(lot.current_total)}</div>
          <Countdown endsAt={lot.ends_at} offsetMs={offsetMs} />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setMode(mode === 'manual' ? null : 'manual')}
            disabled={!enabled}
            style={{ ...sans, fontSize: 12.5, fontWeight: 700, padding: '9px 18px',
              borderRadius: 100, border: 'none', color: enabled ? BG : 'rgba(43,30,21,0.35)',
              background: enabled ? GREEN : 'rgba(43,30,21,0.08)',
              cursor: enabled ? 'pointer' : 'not-allowed' }}>
            Bid
          </button>
          <button onClick={() => setMode(mode === 'auto' ? null : 'auto')}
            disabled={!enabled}
            style={{ ...sans, fontSize: 12.5, padding: '9px 16px', borderRadius: 100,
              border: `1px solid ${enabled ? BORDER : 'transparent'}`,
              background: 'transparent',
              color: enabled ? 'rgba(43,30,21,0.65)' : 'rgba(43,30,21,0.3)',
              cursor: enabled ? 'pointer' : 'not-allowed' }}>
            Auto
          </button>
        </div>
      </div>

      {mode && (
        <BidForm lot={lot} mode={mode}
          onDone={(updated) => { setMode(null); onUpdate(updated); }}
          onCancel={() => setMode(null)} />
      )}
    </div>
  );
};

// ── Hero pieces ──────────────────────────────────────────────────────────────

/** Fades its children in when scrolled into view. */
const Reveal = ({ children, delay = 0 }) => {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(22px)',
      transition: `opacity .9s ${EASE} ${delay}ms, transform .9s ${EASE} ${delay}ms` }}>
      {children}
    </div>
  );
};

const StatusPill = ({ live, closed, ended }) => {
  const look = live
    ? { label: 'Live now', color: LIVE, bg: GREEN_TINT }
    : closed
      ? { label: 'Auction closed', color: FAINT, bg: 'rgba(43,30,21,0.06)' }
      : ended
        ? { label: 'Bidding ended', color: CLAY, bg: BROWN_TINT }
        : { label: 'Opening soon', color: CLAY, bg: BROWN_TINT };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...sans, fontSize: 11.5, fontWeight: 600,
      letterSpacing: 1.4, textTransform: 'uppercase', padding: '7px 14px', borderRadius: 100, background: look.bg, color: look.color }}>
      <span className={live ? 'ap-dot' : ''} style={{ width: 7, height: 7, borderRadius: '50%', background: look.color }} />
      {look.label}
    </span>
  );
};

/** Days · hours · minutes · seconds, each digit sliding in as it changes. */
const BigCountdown = ({ label, target, offsetMs, live }) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  if (!target) return null;
  const remaining = Math.max(0, new Date(target).getTime() - (Date.now() + offsetMs));
  const s = Math.floor(remaining / 1000);
  const parts = [
    [Math.floor(s / 86400), 'Days'], [Math.floor((s % 86400) / 3600), 'Hours'],
    [Math.floor((s % 3600) / 60), 'Min'], [s % 60, 'Sec'],
  ];
  const urgent = live && remaining < 5 * 60 * 1000;

  return (
    <div>
      <div style={{ ...mono, fontSize: 10.5, letterSpacing: 2.6, textTransform: 'uppercase', color: CLAY, marginBottom: 14 }}>
        {remaining === 0 ? (live ? 'Closing…' : 'Opening…') : label}
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {parts.map(([value, unit]) => {
          const text = String(value).padStart(2, '0');
          return (
            <div key={unit} style={{ minWidth: 76, padding: '14px 10px 12px', borderRadius: 16, textAlign: 'center',
              background: '#fff', border: `1px solid ${BORDER}`, boxShadow: '0 10px 24px rgba(43,30,21,0.06)' }}>
              <div style={{ ...sans, fontSize: 34, fontWeight: 600, lineHeight: 1, color: urgent ? CLAY : INK,
                fontVariantNumeric: 'tabular-nums', overflow: 'hidden', height: 36 }}>
                {text.split('').map((d, i) => <span key={`${i}-${d}`} className="ap-digit">{d}</span>)}
              </div>
              <div style={{ ...sans, fontSize: 11, color: FAINT, marginTop: 6 }}>{unit}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** How much of the sale has elapsed, as a moving striped bar. */
const SaleProgress = ({ startsAt, endsAt, offsetMs }) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick(n => n + 1), 5000);
    return () => clearInterval(t);
  }, []);
  if (!startsAt || !endsAt) return null;
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  const pct = Math.min(100, Math.max(0, ((Date.now() + offsetMs - start) / (end - start)) * 100));
  return (
    <div style={{ marginTop: 18, maxWidth: 360 }}>
      <div style={{ height: 6, borderRadius: 6, background: 'rgba(43,30,21,0.08)', overflow: 'hidden' }}>
        <div className="ap-stripes" style={{ height: '100%', width: `${pct}%`, borderRadius: 6, background: GREEN,
          transition: `width 1s ${EASE}` }} />
      </div>
      <div style={{ ...sans, fontSize: 12, color: FAINT, marginTop: 8 }}>{Math.round(pct)}% of the sale elapsed</div>
    </div>
  );
};

/** The lot to put forward: the most bid-on, else the first. */
const pickFeatured = (lots) => [...lots].sort((x, y) => (y.bid_count ?? 0) - (x.bid_count ?? 0))[0];

/**
 * Right-hand side of the hero. With a cover photo: the photo, slowly zooming.
 * Without one: the featured lot itself, with its live price — more useful
 * than a decorative placeholder.
 */
const SaleVisual = ({ auction, lots, live }) => {
  const featured = pickFeatured(lots);
  const shell = {
    position: 'relative', borderRadius: 26, overflow: 'hidden', minHeight: 380,
    background: 'radial-gradient(ellipse 90% 80% at 80% 0%, #ffffff 0%, #f6f5f2 55%, #efeeea 100%)',
    boxShadow: '0 40px 80px rgba(43,30,21,0.12)', border: `1px solid ${BORDER}`,
  };

  if (auction.cover_image) {
    return (
      <div className="ap-up" style={{ ...shell, animationDelay: '.2s', aspectRatio: '4 / 3.4', minHeight: 0 }}>
        <img src={auction.cover_image} alt="" className="ap-kenburns"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <span style={{ position: 'absolute', left: 18, bottom: 18, ...sans, fontSize: 12, fontWeight: 600, padding: '7px 13px',
          borderRadius: 100, background: 'rgba(251,248,242,0.94)', color: INK }}>
          {lots.length} {lots.length === 1 ? 'lot' : 'lots'} · priced in {auction.currency}/kg
        </span>
      </div>
    );
  }

  if (!featured) {
    return (
      <div className="ap-up" style={{ ...shell, animationDelay: '.2s', display: 'flex', alignItems: 'center', justifyContent: 'center',
        textAlign: 'center', padding: 32 }}>
        <div>
          <div style={{ ...serif, fontStyle: 'italic', fontSize: 30, color: 'rgba(43,30,21,0.6)' }}>Lots coming soon</div>
          <div style={{ ...sans, fontSize: 14, color: MUTED, marginTop: 8 }}>The catalogue is published before bidding opens.</div>
        </div>
      </div>
    );
  }

  const price = featured.current_price_per_kg ?? featured.starting_price_per_kg;
  const hasBid = (featured.bid_count ?? 0) > 0;

  return (
    <Link to={`/auction/lot/${featured.id}`} className="ap-up ap-featured"
      style={{ ...shell, animationDelay: '.2s', display: 'flex', flexDirection: 'column', textDecoration: 'none',
        padding: 'clamp(26px, 3vw, 36px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <span style={{ ...mono, fontSize: 10.5, letterSpacing: 2.6, textTransform: 'uppercase', color: CLAY }}>
          {lots.length > 1 ? 'Featured lot' : 'On the block'} · Lot {featured.lot_number}
        </span>
        {live && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, ...sans, fontSize: 12, color: GREEN, fontWeight: 600 }}>
            <span className="ap-dot" style={{ width: 7, height: 7, borderRadius: '50%', background: GREEN }} /> Live
          </span>
        )}
      </div>

      <h3 style={{ ...serif, fontSize: 'clamp(30px, 3vw, 40px)', lineHeight: 1.05, color: INK, fontWeight: 500, margin: '18px 0 6px' }}>
        {featured.name}
      </h3>
      <div style={{ ...sans, fontSize: 13.5, color: MUTED }}>
        {[featured.origin_country, featured.process_method, featured.varietal].filter(Boolean).join(' · ') || 'Single origin'}
      </div>

      <div style={{ marginTop: 'auto', paddingTop: 30 }}>
        <div style={{ ...sans, fontSize: 12.5, color: FAINT, marginBottom: 6 }}>{hasBid ? 'Current bid' : 'Starting price'}</div>
        <div key={price} className="ap-bump-in" style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ ...sans, fontSize: 'clamp(40px, 4.4vw, 56px)', fontWeight: 600, color: INK, letterSpacing: -1, lineHeight: 1 }}>
            {fmt(price)}
          </span>
          <span style={{ ...sans, fontSize: 15, color: MUTED }}>{featured.currency || auction.currency}/kg</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 24, paddingTop: 18,
          borderTop: `1px solid ${BORDER}` }}>
          {[
            [`${fmt(featured.weight_kg, 0)} kg`, 'Weight'],
            [featured.bid_count ?? 0, (featured.bid_count ?? 0) === 1 ? 'Bid' : 'Bids'],
            [fmt(featured.current_total), `Total ${featured.currency || auction.currency}`],
          ].map(([v, l]) => (
            <div key={l}>
              <div style={{ ...sans, fontSize: 17, fontWeight: 600, color: INK }}>{v}</div>
              <div style={{ ...sans, fontSize: 12, color: FAINT, marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>

        <div style={{ ...sans, fontSize: 13.5, fontWeight: 600, color: GREEN, marginTop: 22 }}>View this lot →</div>
      </div>
    </Link>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────
const AuctionPage = () => {
  const { slug } = useParams();
  const [auction, setAuction] = useState(null);
  const [lots, setLots] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registration, setRegistration] = useState(null);
  const offsetRef = useRef(0);   // horloge serveur − horloge navigateur

  const syncOffset = (serverTime) => {
    if (serverTime) offsetRef.current = new Date(serverTime + 'Z').getTime() - Date.now();
  };

  const refresh = useCallback(async (auctionId) => {
    try {
      const { data } = await axiosInstance.get(`/api/auction/auctions/${auctionId}/lots`);
      setLots(data.lots);
      setStats(data.stats);
      syncOffset(data.server_time);
    } catch {
      /* réseau instable : on garde l'affichage précédent, le prochain tour réessaiera */
    }
  }, []);

  useEffect(() => {
    let timer;
    axiosInstance.get(`/api/auction/auctions/${slug}`)
      .then(({ data }) => {
        setAuction(data);
        setLots(data.lots || []);
        setStats(data.stats);
        timer = setInterval(() => refresh(data.id), POLL_MS);

        // L'inscription n'existe que pour un utilisateur connecté ; un 401 ici
        // est normal et ne doit pas casser l'affichage de la vente.
        if (data.access_mode !== 'open') {
          axiosInstance.get(`/api/auction/auctions/${data.id}/registration`)
            .then(r => setRegistration(r.data.registration || null))
            .catch(() => setRegistration(null));
        }
      })
      .catch(() => setAuction(null))
      .finally(() => setLoading(false));
    return () => clearInterval(timer);
  }, [slug, refresh]);

  const applyLotUpdate = (updated) => {
    setLots(ls => ls.map(l => (l.id === updated.id ? { ...l, ...updated } : l)));
    // Une enchère consomme du plafond : on relit l'inscription pour que la
    // jauge reflète immédiatement l'exposition engagée.
    if (auction && auction.access_mode !== 'open') {
      axiosInstance.get(`/api/auction/auctions/${auction.id}/registration`)
        .then(r => setRegistration(r.data.registration || null))
        .catch(() => {});
    }
  };

  const canBid = auction
    ? (auction.access_mode === 'open' || Boolean(registration?.can_bid))
    : false;

  if (loading) return <div style={{ background: BG, minHeight: '100vh' }} aria-busy="true" />;

  if (!auction) {
    return (
      <div style={{ background: BG, minHeight: '100vh', display: 'flex',
        alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ ...serif, fontSize: 24, color: INK }}>This auction is not open to the public.</p>
      </div>
    );
  }

  // The backend may still say "live" after the closing time (until someone
  // closes the sale). Past the closing time, the page says so instead of
  // showing a frozen 00:00:00:00.
  const ended = Boolean(auction.ends_at) && Date.now() + offsetRef.current > new Date(auction.ends_at).getTime();
  const live = (Boolean(auction.is_live) || auction.status === 'live') && !ended;
  const closed = auction.status === 'closed';
  const awaitingResults = ended && !closed;
  const hasBids = (stats?.total_bids ?? 0) > 0;

  return (
    <div style={{ background: BG, minHeight: '100vh', overflowX: 'clip' }}>

      {/* ── Hero: light, like every storefront page ─────────────────── */}
      <header style={{ position: 'relative', padding: 'clamp(36px, 5vw, 64px) 24px clamp(48px, 6vw, 80px)' }}>
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
          background: 'radial-gradient(ellipse 55% 70% at 85% 25%, rgba(226,183,124,0.2), transparent 65%)' }} />

        <div className="ap-hero" style={{ position: 'relative', maxWidth: 1160, margin: '0 auto' }}>
          <div>
            <Link to="/auctions" className="ap-back ap-up" style={{ ...sans, fontSize: 13, color: MUTED, textDecoration: 'none',
              display: 'inline-block', marginBottom: 26 }}>
              ← All auctions
            </Link>

            <div className="ap-up" style={{ animationDelay: '.05s', marginBottom: 20 }}>
              <StatusPill live={live} closed={closed} ended={awaitingResults} />
            </div>

            <h1 className="ap-up" style={{ ...serif, animationDelay: '.12s', fontSize: 'clamp(42px, 5.6vw, 76px)', lineHeight: 1,
              color: INK, fontWeight: 500, margin: 0 }}>
              {auction.name}
            </h1>
            {auction.subtitle && (
              <p className="ap-up" style={{ ...sans, animationDelay: '.2s', fontSize: 16, lineHeight: 1.7, color: MUTED,
                margin: '18px 0 0', maxWidth: 520 }}>
                {auction.subtitle}
              </p>
            )}

            {(closed || awaitingResults) && (
              <div className="ap-up" style={{ animationDelay: '.28s', marginTop: 30, display: 'flex', gap: 14,
                alignItems: 'flex-start', padding: '18px 20px', borderRadius: 16, background: '#fff',
                border: `1px solid ${BORDER}`, maxWidth: 460 }}>
                <span style={{ width: 36, height: 36, borderRadius: '50%', flexShrink: 0, display: 'inline-flex',
                  alignItems: 'center', justifyContent: 'center', background: BROWN_TINT, color: CLAY, fontSize: 16 }}>✓</span>
                <div>
                  <div style={{ ...sans, fontSize: 15, fontWeight: 600, color: INK }}>
                    Bidding closed on {fmtDay(auction.ends_at)}
                  </div>
                  <div style={{ ...sans, fontSize: 13.5, color: MUTED, marginTop: 4, lineHeight: 1.6 }}>
                    {closed ? 'Final prices are shown below.' : 'Results are being confirmed. Final prices will appear below.'}
                  </div>
                </div>
              </div>
            )}

            {!closed && !awaitingResults && (
              <div className="ap-up" style={{ animationDelay: '.28s', marginTop: 34 }}>
                <BigCountdown
                  label={live ? 'Hammer falls in' : 'Bidding opens in'}
                  target={live ? auction.ends_at : auction.starts_at}
                  offsetMs={offsetRef.current}
                  live={live} />
                {live && <SaleProgress startsAt={auction.starts_at} endsAt={auction.ends_at} offsetMs={offsetRef.current} />}
              </div>
            )}

            <div className="ap-up" style={{ animationDelay: '.36s', display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 32 }}>
              <a href="#lots" className="ap-btn-solid" style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 10,
                padding: '14px 26px', borderRadius: 100, background: GREEN, color: '#fff', fontSize: 14, fontWeight: 600,
                textDecoration: 'none' }}>
                {live ? 'Bid on the lots' : closed || awaitingResults ? 'See the results' : 'Preview the lots'} <span>↓</span>
              </a>
              {auction.access_mode !== 'open' && !registration?.can_bid && !closed && !awaitingResults && (
                <a href="#register" className="ap-btn-ghost" style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 10,
                  padding: '14px 26px', borderRadius: 100, border: `1px solid ${BORDER}`, color: INK, fontSize: 14,
                  fontWeight: 600, textDecoration: 'none' }}>
                  Register to bid
                </a>
              )}
            </div>
          </div>

          <SaleVisual auction={auction} lots={lots} live={live} />
        </div>
      </header>

      {/* ── Key figures ──────────────────────────────────────────────────
          Before any bid, market figures are all zero and say nothing: show
          what a buyer needs to plan instead (lots, dates, deposit). */}
      <div className="ap-stats" style={{ maxWidth: 1160, margin: '0 auto', padding: '0 24px',
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {(hasBids || closed || awaitingResults ? [
          [stats?.total_bids ?? 0, 'Bids placed'],
          [`${fmt(stats?.total_value)} ${auction.currency}`, 'Total value'],
          [fmt(stats?.weighted_average_per_kg), `Average ${auction.currency}/kg`],
          [fmt(stats?.highest_lot_price_per_kg), `Highest lot ${auction.currency}/kg`, CLAY],
        ] : [
          [lots.length, lots.length === 1 ? 'Lot on offer' : 'Lots on offer'],
          [fmtDay(auction.starts_at), 'Bidding opens'],
          [fmtDay(auction.ends_at), 'Bidding closes'],
          auction.access_mode === 'deposit'
            ? [`${fmt(auction.deposit_amount)} ${auction.currency}`, 'Refundable deposit', CLAY]
            : ['Open', 'No deposit needed', CLAY],
        ]).map(([value, label, accent], i) => (
          <Reveal key={label} delay={i * 80}>
            <StatCard value={value} label={label} accent={accent} />
          </Reveal>
        ))}
      </div>

      {/* ── Access: registration and deposit ─────────────────────────── */}
      <div id="register" style={{ maxWidth: 1160, margin: '0 auto', padding: '0 24px', scrollMarginTop: 100 }}>
        <Reveal>
          <AuctionAccessPanel auction={auction} registration={registration}
            onChange={setRegistration} />
        </Reveal>
      </div>

      {/* ── Lots ─────────────────────────────────────────────────────── */}
      <section id="lots" style={{ maxWidth: 1160, margin: '0 auto', padding: '40px 24px 110px', scrollMarginTop: 90 }}>
        <Reveal>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
            <div>
              <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color: CLAY, marginBottom: 12 }}>
                On the block
              </div>
              <h2 style={{ ...serif, fontSize: 'clamp(32px, 4vw, 48px)', color: INK, fontWeight: 500, margin: 0, lineHeight: 1 }}>
                The lots
              </h2>
            </div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...sans, fontSize: 13, color: MUTED }}>
              <span className={live ? 'ap-dot' : ''} style={{ width: 7, height: 7, borderRadius: '50%', background: live ? LIVE : FAINT }} />
              {lots.length} {lots.length === 1 ? 'lot' : 'lots'}{live ? ' · prices update live' : ''}
            </span>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div style={{ background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 22, overflow: 'hidden',
            boxShadow: '0 18px 40px rgba(43,30,21,0.05)' }}>
            <div className="ap-head" style={{ ...sans, fontSize: 11.5, color: FAINT, padding: '14px 22px', display: 'grid', gap: 16,
              gridTemplateColumns: 'minmax(180px, 2.2fr) repeat(4, minmax(80px, 1fr)) auto', background: SAND }}>
              <span>Lot</span><span>Weight</span><span>Price</span><span>Bids</span><span>Total · time left</span><span />
            </div>

            {lots.length === 0 && (
              <div style={{ ...sans, padding: '48px 22px', textAlign: 'center', color: MUTED, borderTop: `1px solid ${BORDER}` }}>
                Lots for this auction will be published shortly.
              </div>
            )}

            {lots.map(lot => (
              <LotRow key={lot.id} lot={lot} offsetMs={offsetRef.current}
                onUpdate={applyLotUpdate} canBid={canBid} />
            ))}
          </div>
        </Reveal>
      </section>

      <style>{PAGE_STYLES}</style>
    </div>
  );
};

const PAGE_STYLES = `
  .ap-hero { display: grid; grid-template-columns: 1.1fr 1fr; gap: clamp(32px, 5vw, 72px); align-items: center; }
  .ap-up { opacity: 0; animation: apUp .9s ${EASE} forwards; }
  .ap-back:hover { color: ${INK} !important; }
  .ap-btn-solid { transition: background .3s ease, transform .3s ${EASE}; }
  .ap-btn-solid:hover { background: ${GREEN_HOVER} !important; transform: translateY(-2px); }
  .ap-btn-ghost { transition: background .3s ease; }
  .ap-btn-ghost:hover { background: rgba(43,30,21,0.04); }
  .ap-dot { animation: apPulse 1.4s ease-in-out infinite; }
  .ap-digit { display: inline-block; animation: apTick .5s ${EASE}; }
  .ap-kenburns { animation: apZoom 22s ease-in-out infinite alternate; }
  .ap-ring { position: absolute; left: 50%; top: 50%; border-radius: 50%; border: 1.5px solid rgba(138,90,53,0.35);
    transform: translate(-50%, -50%); animation: apRing 4.5s ${EASE} infinite; }
  .ap-row { transition: background 1.4s ease; }
  .ap-featured { transition: transform .5s ${EASE}, box-shadow .5s ${EASE}; }
  .ap-featured:hover { transform: translateY(-4px); box-shadow: 0 50px 90px rgba(43,30,21,0.16) !important; }
  .ap-bump-in { animation: apTick .6s ${EASE}; }
  .ap-bump { animation: apBump .9s ${EASE}; }
  .ap-stripes { background-image: linear-gradient(45deg, rgba(255,255,255,.25) 25%, transparent 25%, transparent 50%,
    rgba(255,255,255,.25) 50%, rgba(255,255,255,.25) 75%, transparent 75%); background-size: 18px 18px;
    animation: apStripes 1.2s linear infinite; }
  @keyframes apUp { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
  @keyframes apPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.75); } }
  @keyframes apTick { from { opacity: 0; transform: translateY(-40%); } to { opacity: 1; transform: none; } }
  @keyframes apZoom { from { transform: scale(1); } to { transform: scale(1.1); } }
  @keyframes apRing { 0% { width: 60px; height: 60px; opacity: .9; } 100% { width: 420px; height: 420px; opacity: 0; } }
  @keyframes apBump { 0% { transform: scale(1); } 30% { transform: scale(1.18); color: ${GREEN}; } 100% { transform: scale(1); } }
  @keyframes apStripes { from { background-position: 0 0; } to { background-position: 18px 0; } }
  @media (max-width: 900px) {
    .ap-hero { grid-template-columns: 1fr; }
    .ap-stats { grid-template-columns: repeat(2, 1fr) !important; }
    .ap-head { display: none !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ap-up, .ap-digit, .ap-kenburns, .ap-ring, .ap-bump, .ap-dot, .ap-stripes { animation: none !important; opacity: 1 !important; }
  }
`;

export default AuctionPage;

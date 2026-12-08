import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import PageHeader from '../Shop/PageHeader';
import { IS_TUME } from '../Shop/live';
import {
  WHITE, INK, BROWN, GREEN, LIVE, BORDER, MUTED, FAINT, BROWN_TINT, GREEN_TINT,
  sans, serif, mono, EASE, fmtPrice, plural,
} from '../Shop/storefront';

import { accent } from '../Shop/storefront';
// =============================================================================
//  src/components/Auction/AuctionsIndex.jsx
//
//  Route: /auctions (plural, so it never clashes with /auction/:slug)
//
//  The entry point of the module: without it, a sale is only reachable by
//  knowing its slug. Live sales first, then upcoming, then closed.
// =============================================================================

const fmtDate = (iso) => iso
  ? new Date(iso).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
  : '';

const STATE = {
  live:   { label: 'Live now',     color: LIVE,  bg: GREEN_TINT, dot: true },
  draft:  { label: 'Opening soon', color: BROWN, bg: BROWN_TINT },
  closed: { label: 'Closed',       color: FAINT, bg: 'rgba(43,30,21,0.06)' },
};

/** "2d 4h", "3h 12m", "8m" — enough to create urgency without a ticking clock. */
const timeLeft = (iso, now) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m`;
};

const Stat = ({ value, label, color = INK }) => (
  <div>
    <div style={{ ...sans, fontSize: 18, fontWeight: 600, color }}>{value}</div>
    <div style={{ ...sans, fontSize: 11.5, color: FAINT, marginTop: 2 }}>{label}</div>
  </div>
);

const AuctionCard = ({ a, now }) => {
  const [hover, setHover] = useState(false);
  const ended = a.status === 'live' && a.ends_at && new Date(a.ends_at).getTime() <= now;
  const state = ended ? { label: 'Bidding ended', color: BROWN, bg: BROWN_TINT } : (STATE[a.status] || STATE.draft);
  const left = ended ? null : a.status === 'live' ? timeLeft(a.ends_at, now) : a.status === 'draft' ? timeLeft(a.starts_at, now) : null;

  return (
    <Link to={`/auction/${a.slug}`} className="auction-card"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      style={{ display: 'grid', gridTemplateColumns: '300px 1fr', textDecoration: 'none',
        background: WHITE, borderRadius: 18, overflow: 'hidden',
        border: `1px solid ${hover ? accent(0.35) : BORDER}`,
        boxShadow: hover ? '0 22px 48px rgba(43,30,21,0.09)' : '0 1px 2px rgba(43,30,21,0.03)',
        transform: hover ? 'translateY(-3px)' : 'none',
        opacity: a.status === 'closed' ? 0.75 : 1,
        transition: `all .5s ${EASE}` }}>

      <div className="auction-card-media" style={{ position: 'relative', minHeight: 220, overflow: 'hidden',
        background: 'radial-gradient(ellipse 80% 60% at 50% 35%, #ffffff 0%, #f6f5f2 60%, #efeeea 100%)' }}>
        {a.cover_image ? (
          <img src={a.cover_image} alt="" loading="lazy"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
              transform: hover ? 'scale(1.05)' : 'none', transition: `transform 1.4s ${EASE}` }} />
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            ...serif, fontStyle: 'italic', fontSize: 26, color: 'rgba(43,30,21,0.4)' }}>
            Lot auction
          </div>
        )}
      </div>

      <div style={{ padding: 'clamp(22px, 3vw, 32px)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, ...sans, fontSize: 11, fontWeight: 600,
            letterSpacing: 1.2, textTransform: 'uppercase', padding: '5px 12px', borderRadius: 100,
            background: state.bg, color: state.color }}>
            {state.dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: LIVE, animation: 'aiPulse 1.4s ease-in-out infinite' }} />}
            {state.label}
          </span>
          <span style={{ ...sans, fontSize: 12.5, color: FAINT }}>
            {fmtDate(a.starts_at)} to {fmtDate(a.ends_at)}
          </span>
        </div>

        <h2 style={{ ...serif, fontSize: 'clamp(26px, 3vw, 34px)', color: INK, fontWeight: 500, margin: '0 0 8px', lineHeight: 1.08 }}>
          {a.name}
        </h2>
        {a.subtitle && (
          <p style={{ ...sans, fontSize: 14.5, lineHeight: 1.65, color: MUTED, margin: 0, maxWidth: 560 }}>{a.subtitle}</p>
        )}

        <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 'auto', paddingTop: 24 }}>
          <Stat value={a.stats?.lot_count ?? 0} label="lots" />
          <Stat value={a.stats?.total_bids ?? 0} label="bids placed" />
          {a.stats?.highest_lot_price_per_kg > 0 && (
            <Stat value={fmtPrice(a.stats.highest_lot_price_per_kg)} label={`top ${a.currency}/kg`} color={BROWN} />
          )}
          {left && <Stat value={left} label={a.status === 'live' ? 'left to bid' : 'until opening'} color={a.status === 'live' ? LIVE : INK} />}

          <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            {a.access_mode === 'deposit' && (
              <span style={{ ...sans, fontSize: 11.5, color: BROWN, padding: '6px 12px', borderRadius: 100, background: BROWN_TINT }}>
                Deposit required
              </span>
            )}
            <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: '50%', display: 'inline-flex',
              alignItems: 'center', justifyContent: 'center', fontSize: 15,
              background: hover ? GREEN : 'transparent', color: hover ? '#fff' : INK,
              border: `1px solid ${hover ? GREEN : BORDER}`, transition: `all .35s ${EASE}` }}>→</span>
          </span>
        </div>
      </div>
    </Link>
  );
};

const HowItWorks = () => (
  <div className="auction-steps" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 48 }}>
    {[
      ['01', 'Get verified once', 'Create your buyer profile: company or individual. We check it once.', '/buyers'],
      ['02', 'Register in one click', 'Verified buyers join any sale instantly. Some sales ask for a refundable deposit.'],
      ['03', 'Bid live', 'Prices move in real time. Highest bid at the close wins the lot.'],
    ].map(([n, t, d, to]) => (
      <div key={n} style={{ padding: '22px 22px 24px', borderRadius: 14, background: GREEN_TINT }}>
        <div style={{ ...mono, fontSize: 11, color: GREEN, marginBottom: 12 }}>{n}</div>
        <div style={{ ...serif, fontSize: 23, color: INK, lineHeight: 1.1, marginBottom: 6 }}>{t}</div>
        <div style={{ ...sans, fontSize: 13.5, color: MUTED, lineHeight: 1.6 }}>{d}</div>
        {to && <Link to={to} style={{ ...sans, display: 'inline-block', marginTop: 10, fontSize: 13, fontWeight: 600, color: GREEN }}>Become a verified buyer →</Link>}
      </div>
    ))}
  </div>
);

const AuctionsIndex = () => {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const load = (first) => axiosInstance.get('/api/auction/auctions')
      .then(r => setAuctions(r.data ?? []))
      .catch(() => { if (first) setAuctions([]); })      // a failed refresh keeps what is shown
      .finally(() => setLoading(false));
    load(true);
    // Clock for the countdowns, and (2tume) a fresh read of the sales every minute.
    let ticks = 0;
    const timer = setInterval(() => {
      setNow(Date.now());
      ticks += 1;
      if (IS_TUME && ticks % 2 === 0 && !document.hidden) load(false);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Live sales first: that is where something is happening.
  const rank = s => (s === 'live' ? 0 : s === 'draft' ? 1 : 2);
  const sorted = [...auctions].sort((a, b) => rank(a.status) - rank(b.status));
  const liveCount = auctions.filter(a => a.status === 'live' && (!a.ends_at || new Date(a.ends_at).getTime() > now)).length;

  return (
    <div>
      <PageHeader
        eyebrow="Lot auctions"
        title="The lots that earn"
        accent="their own price."
        lede="A handful of exceptional lots each season are set apart and sold to the highest bidder. What a buyer pays goes back to the farm."
        aside={liveCount > 0 && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, ...sans, fontSize: 13, color: INK,
            padding: '10px 18px', borderRadius: 100, background: WHITE, border: `1px solid ${BORDER}` }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: LIVE, animation: 'aiPulse 1.4s ease-in-out infinite' }} />
            {plural(liveCount, 'sale')} live now
          </span>
        )}
      />

      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '44px 24px 110px' }}>
        <HowItWorks />

        {loading && <p style={{ ...sans, color: FAINT }} aria-busy="true">Loading auctions…</p>}

        {!loading && sorted.length === 0 && (
          <div style={{ textAlign: 'center', padding: '56px 24px', borderRadius: 18, background: WHITE, border: `1px solid ${BORDER}` }}>
            <p style={{ ...serif, fontSize: 28, color: INK, margin: '0 0 8px' }}>No auction is open right now.</p>
            <p style={{ ...sans, fontSize: 14, color: MUTED, margin: '0 0 22px' }}>The next sale follows the harvest.</p>
            <Link to="/shop" style={{ ...sans, fontSize: 13.5, color: GREEN, fontWeight: 600, textDecoration: 'none' }}>
              Browse lots at a fixed price →
            </Link>
          </div>
        )}

        <div style={{ display: 'grid', gap: 18 }}>
          {sorted.map(a => <AuctionCard key={a.id} a={a} now={now} />)}
        </div>
      </div>

      <style>{`
        @keyframes aiPulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
        @media (max-width: 760px) {
          .auction-card { grid-template-columns: 1fr !important; }
          .auction-card-media { min-height: 180px !important; }
          .auction-steps { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};

export default AuctionsIndex;

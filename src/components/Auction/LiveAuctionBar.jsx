import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import { FOREST, sans, mono, EASE, fmtPrice, plural } from '../Shop/storefront';

// =============================================================================
//  src/components/Auction/LiveAuctionBar.jsx — the live-sale ribbon
//
//  A thin forest-green band at the very top of every storefront page while a
//  sale is open. It cycles through the sale's lots with their current price,
//  so the auction is one click away from anywhere on the site.
//
//  · nothing is rendered when no sale is live
//  · hidden on that sale's own pages (the visitor is already there)
//  · can be dismissed for the rest of the browser session
// =============================================================================

const AUCTIONS_POLL_MS = 60000;
const LOTS_POLL_MS = 20000;
const ROTATE_MS = 4500;
const DISMISS_KEY = 'live_bar_dismissed';
const CREAM = '#fbf8f2';
const GLOW = '#e2b77c';

const timeLeft = (iso, now) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
};

const LiveAuctionBar = () => {
  const { pathname } = useLocation();
  const [auction, setAuction] = useState(null);
  const [lots, setLots] = useState([]);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
  });

  // Which sale is live?
  useEffect(() => {
    if (dismissed) return undefined;
    let stopped = false;
    const load = () => axiosInstance.get('/api/auction/auctions')
      .then(r => { if (!stopped) setAuction((r.data ?? []).find(a => a.status === 'live' && (!a.ends_at || new Date(a.ends_at).getTime() > Date.now())) ?? null); })
      .catch(() => {});
    load();
    const timer = setInterval(load, AUCTIONS_POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [dismissed]);

  // Its lots, with live prices.
  useEffect(() => {
    if (!auction) { setLots([]); return undefined; }
    let stopped = false;
    const load = () => axiosInstance.get(`/api/auction/auctions/${auction.id}/lots`)
      .then(r => { if (!stopped) setLots((r.data?.lots ?? []).filter(l => l.is_open !== false)); })
      .catch(() => {});
    load();
    const timer = setInterval(load, LOTS_POLL_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [auction]);

  // Cycle through the lots, and keep the countdown fresh.
  useEffect(() => {
    const timer = setInterval(() => {
      setIndex(i => i + 1);
      setNow(Date.now());
    }, ROTATE_MS);
    return () => clearInterval(timer);
  }, []);

  const onSalePage = auction && (pathname === `/auction/${auction.slug}` || pathname.startsWith('/auction/lot/'));
  if (dismissed || !auction || onSalePage) return null;

  const lot = lots.length ? lots[index % lots.length] : null;
  const price = lot ? (lot.current_price_per_kg ?? lot.starting_price_per_kg) : null;
  const left = timeLeft(lot?.ends_at || auction.ends_at, now);

  const dismiss = () => {
    setDismissed(true);
    try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage unavailable */ }
  };

  return (
    <div role="region" aria-label="Live auction" style={{ background: FOREST, color: CREAM, position: 'relative' }}>
      <Link to={`/auction/${auction.slug}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14,
        maxWidth: 1180, margin: '0 auto', padding: '9px 52px', textDecoration: 'none', color: CREAM, ...sans, fontSize: 13,
        whiteSpace: 'nowrap', overflow: 'hidden' }}>

        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 11,
          letterSpacing: 1.6, textTransform: 'uppercase', flexShrink: 0 }}>
          <span className="lab-dot" style={{ width: 7, height: 7, borderRadius: '50%', background: GLOW }} />
          Live auction
        </span>

        <span className="lab-sep" style={{ opacity: 0.35 }}>|</span>

        {lot ? (
          <span key={lot.id} className="lab-lot" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, overflow: 'hidden', minWidth: 0 }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ opacity: 0.6 }}>Lot {lot.lot_number}</span> {lot.name}
            </span>
            {price != null && (
              <span style={{ ...mono, color: GLOW, flexShrink: 0 }}>{fmtPrice(price)} {lot.currency}/kg</span>
            )}
            <span className="lab-extra" style={{ opacity: 0.6, flexShrink: 0 }}>{plural(lot.bid_count ?? 0, 'bid')}</span>
          </span>
        ) : (
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{auction.name}</span>
        )}

        {left && (
          <span className="lab-extra" style={{ opacity: 0.6, flexShrink: 0 }}>· ends in {left}</span>
        )}

        <span style={{ flexShrink: 0, fontWeight: 600, color: GLOW }}>Bid now →</span>
      </Link>

      <button type="button" onClick={dismiss} aria-label="Hide the live auction bar"
        style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', width: 28, height: 28,
          border: 'none', borderRadius: '50%', background: 'transparent', color: CREAM, opacity: 0.6,
          cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>
        ×
      </button>

      <style>{`
        .lab-dot { animation: labPulse 1.4s ease-in-out infinite; }
        .lab-lot { animation: labIn .6s ${EASE}; }
        @keyframes labPulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
        @keyframes labIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @media (max-width: 640px) {
          .lab-extra, .lab-sep { display: none; }
        }
      `}</style>
    </div>
  );
};

export default LiveAuctionBar;

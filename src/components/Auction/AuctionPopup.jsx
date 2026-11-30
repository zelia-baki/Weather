// ── AUCTION POPUP ─────────────────────────────────────────────────────────────
// src/components/Auction/AuctionPopup.jsx — mounted by ShopLayout on 2tume
//
// Announces the next (or running) auction with a countdown, the way specialty
// auction houses do: emblem, name, "starts in" countdown, and the start time in
// the buyers' main time zones. Shown once per auction per browser session,
// never on the auction pages themselves (they already show it).
//
// Auction times are stored and compared in UTC by the backend (Auction.is_live
// uses datetime.utcnow()), so a date without a zone is read as UTC here.
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Gavel, X, ArrowRight } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { BRAND } from '../../brand';

const AMBER = '#ffb072';
const ORANGE = '#d24e0c';
const NAVY = '#0b1b2b';
const SEEN_KEY = (id, phase) => `tm_auction_popup_${id}_${phase}`;
const ZONES = [['London', 'Europe/London'], ['UTC', 'UTC'], ['New York', 'America/New_York'], ['Kampala', 'Africa/Kampala']];
const SHOW_WITHIN_DAYS = 30;          // announce a sale up to a month ahead

/** "2026-12-01T13:00:00" (UTC, no zone) -> Date. Zoned strings are kept as is. */
const utc = (iso) => (iso ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`) : null);

const pickAuction = (list) => {
  const now = Date.now();
  const live = list.find(a => a.status === 'live' && utc(a.ends_at) > now);
  if (live) return { auction: live, phase: 'live', target: utc(live.ends_at) };
  const next = list
    .filter(a => a.status !== 'closed' && a.status !== 'cancelled' && utc(a.starts_at) > now
      && utc(a.starts_at) - now < SHOW_WITHIN_DAYS * 86400000)
    .sort((a, b) => utc(a.starts_at) - utc(b.starts_at))[0];
  return next ? { auction: next, phase: 'upcoming', target: utc(next.starts_at) } : null;
};

const useCountdown = (target) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const diff = Math.max(0, (target?.getTime() || 0) - now);
  return {
    days: Math.floor(diff / 86400000), hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60, seconds: Math.floor(diff / 1000) % 60, done: diff === 0,
  };
};

const Box = ({ value, label }) => (
  <div className="ap-box">
    <div key={value} className="ap-num">{String(value).padStart(2, '0')}</div>
    <div className="ap-unit">{label}</div>
  </div>
);

const AuctionPopup = () => {
  const { pathname } = useLocation();
  const [pick, setPick] = useState(null);
  const [open, setOpen] = useState(false);
  const onAuctionPage = pathname.startsWith('/auction');

  useEffect(() => {
    if (onAuctionPage) return undefined;
    let timer;
    axiosInstance.get('/api/auction/auctions').then(res => {
      const p = pickAuction(Array.isArray(res.data) ? res.data : []);
      if (!p || sessionStorage.getItem(SEEN_KEY(p.auction.id, p.phase))) return;
      setPick(p);
      timer = setTimeout(() => setOpen(true), 1500);
    }).catch(() => {});
    return () => clearTimeout(timer);
  }, [onAuctionPage]);

  const close = () => {
    if (pick) sessionStorage.setItem(SEEN_KEY(pick.auction.id, pick.phase), '1');
    setOpen(false);
  };
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cd = useCountdown(pick?.target);
  if (!pick || !open || onAuctionPage) return null;
  const { auction: a, phase, target } = pick;
  const live = phase === 'live';
  const day = target.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const times = ZONES.map(([label, tz]) =>
    `${target.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz })} ${label}`).join(' · ');

  return (
    <div className="ap-bg" onClick={close} role="presentation">
      <div className="ap-card" role="dialog" aria-modal="true" aria-label={`${a.name}: auction ${live ? 'live now' : 'starting soon'}`}
        onClick={e => e.stopPropagation()}>
        <div className="ap-glow" aria-hidden="true" />
        <button type="button" className="ap-close" onClick={close} aria-label="Close"><X size={16} /></button>

        <div className="ap-emblem">
          {a.cover_image ? <img src={a.cover_image} alt="" /> : (
            <div className="ap-emblem-inner">
              <Gavel size={34} strokeWidth={1.6} color={AMBER} />
              <span>{BRAND.name}<br />Auctions</span>
            </div>
          )}
        </div>

        <div className="ap-eyebrow">{BRAND.name} auction{live ? <span className="ap-live"><i /> Live now</span> : null}</div>
        <h2 className="ap-title">{a.name}</h2>
        {a.subtitle && <p className="ap-sub">{a.subtitle}</p>}
        <div className="ap-rule" aria-hidden="true" />

        <div className="ap-label">{live ? 'Bidding closes in' : 'Auction starts in'}</div>
        <div className="ap-count" aria-live="off">
          <Box value={cd.days} label="Days" />
          <Box value={cd.hours} label="Hrs" />
          <Box value={cd.minutes} label="Min" />
          <Box value={cd.seconds} label="Sec" />
        </div>

        <div className="ap-when">
          <b>{day}</b>
          <span>{times}</span>
        </div>
        {(a.stats?.lot_count > 0 || a.access_mode === 'deposit') && (
          <div className="ap-meta">
            {a.stats?.lot_count > 0 && `${a.stats.lot_count} lot${a.stats.lot_count > 1 ? 's' : ''}`}
            {a.stats?.lot_count > 0 && a.access_mode === 'deposit' ? ' · ' : ''}
            {a.access_mode === 'deposit' && 'Refundable deposit to bid'}
          </div>
        )}

        <div className="ap-actions">
          <Link to={`/auction/${a.slug}`} className="ap-btn" onClick={close}>
            {live ? 'Enter the sale' : 'Preview the lots'} <ArrowRight size={16} />
          </Link>
          <button type="button" className="ap-later" onClick={close}>Maybe later</button>
        </div>
      </div>

      <style>{`
        .ap-bg { position: fixed; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center; padding: 20px;
          background: rgba(5,12,20,0.6); backdrop-filter: blur(4px); animation: apFade .35s ease; }
        .ap-card { position: relative; overflow: hidden; width: min(440px, 100%); text-align: center; color: #fff;
          background: radial-gradient(120% 90% at 50% 0%, #17304a 0%, ${NAVY} 58%, #060f19 100%);
          border: 1px solid rgba(255,255,255,0.12); border-top: 2px solid ${AMBER}; border-radius: 22px;
          padding: 30px 26px 24px; box-shadow: 0 40px 100px rgba(0,0,0,0.5); animation: apIn .5s cubic-bezier(.22,1,.36,1); }
        .ap-glow { position: absolute; width: 360px; height: 360px; left: 50%; top: -200px; margin-left: -180px; border-radius: 50%;
          background: radial-gradient(circle, rgba(210,78,12,0.35), transparent 65%); pointer-events: none; }
        .ap-close { all: unset; position: absolute; top: 14px; right: 14px; width: 30px; height: 30px; border-radius: 50%; cursor: pointer;
          display: flex; align-items: center; justify-content: center; background: rgba(255,255,255,0.1); color: #fff; z-index: 2; }
        .ap-close:hover { background: rgba(255,255,255,0.2); }
        .ap-emblem { position: relative; width: 116px; height: 116px; margin: 0 auto 18px; border-radius: 50%; padding: 4px;
          background: conic-gradient(from 200deg, ${AMBER}, ${ORANGE}, ${AMBER}); box-shadow: 0 10px 34px rgba(210,78,12,0.35); }
        .ap-emblem img, .ap-emblem-inner { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; }
        .ap-emblem-inner { background: ${NAVY}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
        .ap-emblem-inner span { font-family: 'Space Grotesk', sans-serif; font-size: 11.5px; font-weight: 700; letter-spacing: .5px; line-height: 1.15; color: #fff; }
        .ap-eyebrow { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap;
          font-family: 'JetBrains Mono', monospace; font-size: 11px; letter-spacing: 2.4px; text-transform: uppercase; color: ${AMBER}; }
        .ap-live { display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 100px; letter-spacing: 1px;
          background: rgba(210,78,12,0.25); color: #fff; }
        .ap-live i { width: 7px; height: 7px; border-radius: 50%; background: #ff6b2b; animation: apPulse 1.3s ease-in-out infinite; }
        .ap-title { position: relative; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: clamp(26px, 6vw, 32px);
          letter-spacing: -0.02em; line-height: 1.1; margin: 10px 0 0; }
        .ap-sub { font-family: 'Inter', sans-serif; font-size: 14px; color: rgba(255,255,255,0.7); margin: 6px 0 0; }
        .ap-rule { width: 54px; height: 2px; margin: 16px auto 18px; border-radius: 2px; background: linear-gradient(90deg, ${AMBER}, ${ORANGE}); }
        .ap-label { font-family: 'JetBrains Mono', monospace; font-size: 11px; letter-spacing: 2.2px; text-transform: uppercase; color: rgba(255,255,255,0.75); }
        .ap-count { display: flex; justify-content: center; gap: 8px; margin: 12px 0 18px; }
        .ap-box { width: 66px; padding: 10px 0 8px; border-radius: 12px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); }
        .ap-num { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 28px; line-height: 1; color: #fff;
          font-variant-numeric: tabular-nums; animation: apTick .35s cubic-bezier(.22,1,.36,1); }
        .ap-unit { font-family: 'JetBrains Mono', monospace; font-size: 9.5px; letter-spacing: 1.6px; text-transform: uppercase; color: rgba(255,255,255,0.55); margin-top: 6px; }
        .ap-when { display: flex; flex-direction: column; gap: 4px; font-family: 'Inter', sans-serif; }
        .ap-when b { font-size: 14px; color: #fff; }
        .ap-when span { font-size: 12.5px; color: rgba(255,255,255,0.7); line-height: 1.5; }
        .ap-meta { font-family: 'Inter', sans-serif; font-size: 12.5px; color: ${AMBER}; margin-top: 10px; }
        .ap-actions { display: flex; flex-direction: column; align-items: center; gap: 6px; margin-top: 20px; }
        .ap-btn { display: inline-flex; align-items: center; gap: 8px; padding: 13px 24px; border-radius: 10px; background: ${ORANGE}; color: #fff;
          font-family: 'Inter', sans-serif; font-size: 14.5px; font-weight: 600; text-decoration: none; transition: transform .2s ease, background .2s ease; }
        .ap-btn:hover { background: #b5420a; transform: translateY(-1px); }
        .ap-later { all: unset; cursor: pointer; font-family: 'Inter', sans-serif; font-size: 13px; color: rgba(255,255,255,0.6); padding: 6px 10px; }
        .ap-later:hover { color: #fff; }
        @keyframes apFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes apIn { from { opacity: 0; transform: translateY(18px) scale(.97); } to { opacity: 1; transform: none; } }
        @keyframes apTick { from { transform: translateY(-6px); opacity: .3; } to { transform: none; opacity: 1; } }
        @keyframes apPulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
        @media (max-width: 400px) { .ap-box { width: 58px; } .ap-num { font-size: 24px; } }
        @media (prefers-reduced-motion: reduce) { .ap-bg, .ap-card, .ap-num, .ap-live i { animation: none; } }
      `}</style>
    </div>
  );
};

export default AuctionPopup;

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { BRAND } from '../../brand';
import { EASE, mono, sans } from './storefront';

// =============================================================================
//  src/components/Shop/live.jsx — what makes the 2tume storefront feel alive
//
//  Shared by the landing, the shop, the auctions and every page in ShopLayout:
//
//    · TradeNetwork   animated background of linked trading nodes (canvas)
//    · RiseText       a title whose words rise one after the other
//    · Tilt / useTilt cards that lean towards the mouse
//    · useFavorites   lots saved in this browser, in sync across the page
//    · isNew/timeAgo  "NEW" badges and "5 min ago"
//    · usePolling     re-read data every minute while the tab is visible
//    · ActivityFeed   real recent listings and bids, one small card at a time
//
//  Everything respects "reduce motion" and pauses when off screen.
// =============================================================================

export const IS_TUME = BRAND.key === '2tume';

const AMBER = '#ffb072';
const LINE_NAVY = 'rgba(255,255,255,0.12)';
export const NEW_DAYS = 7;

// ── Environment ──────────────────────────────────────────────────────────────
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Mouse effects (tilt, magnet) only with a real pointer and motion allowed. */
export const finePointer = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches && !prefersReducedMotion();

// ── Time ─────────────────────────────────────────────────────────────────────
export const ageMs = (iso) => (iso ? Date.now() - new Date(iso).getTime() : Infinity);
export const isNew = (iso) => ageMs(iso) < NEW_DAYS * 86400000;
export const timeAgo = (iso) => {
  const s = Math.max(0, Math.floor(ageMs(iso) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
};
export const clockTime = (date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Re-renders every `every` ms (clocks, "x min ago"). */
export const useNow = (every = 1000) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
};

/**
 * Calls `load` now, then every `ms` while the tab is visible, and again when
 * the visitor comes back to the tab. Returns the time of the last call.
 */
export const usePolling = (load, ms = 60000) => {
  const [updatedAt, setUpdatedAt] = useState(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let alive = true;
    const run = async () => {
      try { await loadRef.current(); } finally { if (alive) setUpdatedAt(new Date()); }
    };
    run();
    const timer = setInterval(() => { if (!document.hidden) run(); }, ms);
    const onVisible = () => { if (!document.hidden) run(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [ms]);
  return updatedAt;
};

// ── Saved lots (one store for the whole page, synced across tabs) ────────────
const FAVORITES_KEY = 'tm_saved_lots';
const favListeners = new Set();
const readFavorites = () => {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]'); } catch { return []; }
};

export const useFavorites = () => {
  const [ids, setIds] = useState(readFavorites);
  useEffect(() => {
    const sync = () => setIds(readFavorites());
    favListeners.add(sync);
    window.addEventListener('storage', sync);
    return () => { favListeners.delete(sync); window.removeEventListener('storage', sync); };
  }, []);
  const toggle = useCallback((id) => {
    const current = readFavorites();
    const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
    try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    favListeners.forEach(fn => fn());
  }, []);
  return [ids, toggle];
};

// ── Tilt ─────────────────────────────────────────────────────────────────────
/** Returns handlers and a transform that lean an element towards the mouse. */
export const useTilt = (max = 5) => {
  const [t, setT] = useState({ rx: 0, ry: 0 });
  const onMouseMove = (e) => {
    if (!finePointer()) return;
    const r = e.currentTarget.getBoundingClientRect();
    setT({ ry: ((e.clientX - r.left) / r.width - 0.5) * 2 * max, rx: -((e.clientY - r.top) / r.height - 0.5) * 2 * max });
  };
  const onMouseLeave = () => setT({ rx: 0, ry: 0 });
  const moving = t.rx !== 0 || t.ry !== 0;
  return {
    handlers: { onMouseMove, onMouseLeave },
    transform: `perspective(900px) rotateX(${t.rx}deg) rotateY(${t.ry}deg)`,
    transition: `transform ${moving ? '.12s' : '.6s'} ${EASE}`,
  };
};

export const Tilt = ({ children, max = 5, style }) => {
  const tilt = useTilt(max);
  return (
    <div {...tilt.handlers} style={{ ...style, transform: tilt.transform, transition: tilt.transition, transformStyle: 'preserve-3d' }}>
      {children}
    </div>
  );
};

// ── RiseText ─────────────────────────────────────────────────────────────────
/** Words rise into place one after the other once `play` is true. */
export const RiseText = ({ text, play, startIndex = 0, step = 80, delay = 100 }) => (
  <>
    {String(text).split(' ').map((word, k) => (
      <span key={k} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.08em' }}>
        <span style={{ display: 'inline-block', transform: play ? 'none' : 'translateY(110%)',
          transition: `transform 1s ${EASE} ${delay + (startIndex + k) * step}ms` }}>
          {word}&nbsp;
        </span>
      </span>
    ))}
  </>
);

/** True one frame after mount: lets CSS transitions play on arrival. */
export const useArrived = (ms = 50) => {
  const [arrived, setArrived] = useState(false);
  useEffect(() => { const t = setTimeout(() => setArrived(true), ms); return () => clearTimeout(t); }, [ms]);
  return arrived;
};

// ── TradeNetwork ─────────────────────────────────────────────────────────────
/**
 * Trading nodes drifting and linking up, with orange pulses running along the
 * links. Canvas; paused off screen and in hidden tabs; one still frame for
 * reduced motion. `density` scales the number of nodes.
 */
export const TradeNetwork = ({ className = 'live-network', density = 1 }) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const still = prefersReducedMotion();
    let width = 0, height = 0, frame = 0, visible = true;
    let nodes = [], pulses = [];
    const LINK = 150;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth; height = canvas.clientHeight;
      canvas.width = width * dpr; canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(64, Math.max(18, ((width * height) / 24000) * density)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.26, vy: (Math.random() - 0.5) * 0.26,
        r: Math.random() * 1.5 + 0.8, hot: Math.random() < 0.14,
      }));
      pulses = [];
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const a = nodes[i], b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            ctx.strokeStyle = `rgba(255,255,255,${(1 - d / LINK) * 0.12})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      pulses.forEach(p => {
        const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 10);
        glow.addColorStop(0, 'rgba(255,140,60,0.9)'); glow.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      });
      nodes.forEach(n => {
        ctx.fillStyle = n.hot ? 'rgba(255,150,80,0.95)' : 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.arc(n.x, n.y, n.hot ? n.r + 0.8 : n.r, 0, Math.PI * 2); ctx.fill();
      });
    };

    const step = () => {
      if (visible && !document.hidden) {
        nodes.forEach(n => {
          n.x += n.vx; n.y += n.vy;
          if (n.x < -20) n.x = width + 20; if (n.x > width + 20) n.x = -20;
          if (n.y < -20) n.y = height + 20; if (n.y > height + 20) n.y = -20;
        });
        if (pulses.length < 6 && Math.random() < 0.05) {
          const a = nodes[Math.floor(Math.random() * nodes.length)];
          const b = nodes.find(n => n !== a && Math.hypot(a.x - n.x, a.y - n.y) < LINK);
          if (b) pulses.push({ a, b, t: 0, speed: 0.012 + Math.random() * 0.014 });
        }
        pulses.forEach(p => { p.t += p.speed; });
        pulses = pulses.filter(p => p.t < 1);
        draw();
      }
      frame = requestAnimationFrame(step);
    };

    resize();
    if (still) draw(); else frame = requestAnimationFrame(step);
    const ro = new ResizeObserver(() => { resize(); if (still) draw(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); };
  }, [density]);
  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
};

// ── Activity feed ────────────────────────────────────────────────────────────
// Real events only: lots listed in the last 30 days, the sale running now,
// and what changes while the visitor is on the site (a new lot, a new bid).
// Mounted once in ShopLayout, so it follows the visitor from page to page;
// what has been shown is remembered for the session, so nothing repeats.
const FEED_CLOSED = 'tm_feed_closed';
const FEED_SEEN = 'tm_feed_seen';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const readSeen = () => {
  try { return new Set(JSON.parse(sessionStorage.getItem(FEED_SEEN) || '[]')); } catch { return new Set(); }
};

export const ActivityFeed = () => {
  const [closed, setClosed] = useState(() => sessionStorage.getItem(FEED_CLOSED) === '1');
  const [events, setEvents] = useState([]);
  const [current, setCurrent] = useState(null);
  const [visible, setVisible] = useState(false);
  const seenRef = useRef(readSeen());
  const prevRef = useRef({ lotIds: null, bids: new Map() });
  const liveRef = useRef([]);
  useNow(30000);                                    // keep "x min ago" fresh

  usePolling(async () => {
    if (closed) return;
    const [prod, auc] = await Promise.allSettled([
      axiosInstance.get('/api/ecommerce/products'),
      axiosInstance.get('/api/auction/auctions'),
    ]);
    const lots = prod.status === 'fulfilled' && Array.isArray(prod.value.data) ? prod.value.data : [];
    const sales = auc.status === 'fulfilled' && Array.isArray(auc.value.data) ? auc.value.data : [];

    // Changes since the last read become live events.
    const fresh = [];
    if (prod.status === 'fulfilled') {
      if (prevRef.current.lotIds) {
        lots.filter(l => !prevRef.current.lotIds.has(l.id)).forEach(l => fresh.push({
          id: `listed-${l.id}`, live: true, title: 'Just listed', time: l.date_created || new Date().toISOString(),
          body: `${l.name}${l.origin_country ? ` · ${l.origin_country}` : ''}`, to: `/shop/${l.id}`,
        }));
      }
      prevRef.current.lotIds = new Set(lots.map(l => l.id));
    }
    sales.forEach(s => {
      const bids = s.stats?.total_bids ?? 0;
      const before = prevRef.current.bids.get(s.id);
      if (before !== undefined && bids > before) {
        fresh.push({ id: `bid-${s.id}-${bids}`, live: true, title: 'New bid', time: new Date().toISOString(),
          body: `${s.name} · ${plural(bids, 'bid')} so far`, to: `/auction/${s.slug}` });
      }
      prevRef.current.bids.set(s.id, bids);
    });
    liveRef.current = [...fresh, ...liveRef.current].slice(0, 10);

    const recent = lots
      .filter(l => ageMs(l.date_created) < 30 * 86400000)
      .sort((a, b) => ageMs(a.date_created) - ageMs(b.date_created))
      .slice(0, 5)
      .map(l => ({ id: `recent-${l.id}`, title: 'New lot listed', time: l.date_created,
        body: `${l.name}${l.origin_country ? ` · ${l.origin_country}` : ''}`, to: `/shop/${l.id}` }));
    const running = sales
      .filter(s => s.status === 'live' && ageMs(s.ends_at) < 0)
      .map(s => ({ id: `live-${s.id}`, title: 'Auction live now', body: s.name, to: `/auction/${s.slug}` }));
    setEvents([...liveRef.current, ...running, ...recent]);
  }, 60000);

  // Show the next unseen event (live ones first), 6 s on screen, 4 s apart.
  useEffect(() => {
    if (closed || visible) return undefined;
    const next = events.find(e => e.live && !seenRef.current.has(e.id)) ?? events.find(e => !seenRef.current.has(e.id));
    if (!next) return undefined;
    const timer = setTimeout(() => {
      seenRef.current.add(next.id);
      try { sessionStorage.setItem(FEED_SEEN, JSON.stringify([...seenRef.current])); } catch { /* ignore */ }
      setCurrent(next); setVisible(true);
    }, next.live ? 800 : 4000);
    return () => clearTimeout(timer);
  }, [events, visible, closed]);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => setVisible(false), 6000);
    return () => clearTimeout(timer);
  }, [visible, current]);

  if (closed || !current) return null;
  const close = () => { sessionStorage.setItem(FEED_CLOSED, '1'); setClosed(true); };

  return (
    <div className="live-feed" role="status" aria-live="polite"
      style={{ opacity: visible ? 1 : 0, transform: visible ? 'none' : 'translateY(16px)', pointerEvents: visible ? 'auto' : 'none' }}>
      <span className="live-feed-icon"><Sparkles size={16} /></span>
      <Link to={current.to} style={{ textDecoration: 'none', color: 'inherit', flex: 1, minWidth: 0 }}>
        <div style={{ ...mono, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: AMBER }}>
          {current.title}{current.time ? ` · ${timeAgo(current.time)}` : ''}
        </div>
        <div style={{ ...sans, fontSize: 13.5, fontWeight: 500, color: '#fff', marginTop: 3,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {current.body}
        </div>
      </Link>
      <button type="button" onClick={close} aria-label="Hide activity" className="live-feed-close"><X size={14} /></button>
    </div>
  );
};

/** Styles shared by the live components; rendered once by ShopLayout. */
export const LIVE_CSS = `
  .live-network { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .live-feed { position: fixed; left: 20px; bottom: 20px; z-index: 35; width: min(340px, calc(100vw - 40px));
    display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 14px; border-radius: 14px;
    background: rgba(11,27,43,0.94); border: 1px solid ${LINE_NAVY}; backdrop-filter: blur(10px);
    box-shadow: 0 20px 44px rgba(0,0,0,0.3); transition: opacity .5s ${EASE}, transform .5s ${EASE}; }
  .live-feed-icon { width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
    background: rgba(210,78,12,0.18); color: ${AMBER}; }
  .live-feed-close { all: unset; cursor: pointer; color: rgba(255,255,255,0.5); padding: 6px; border-radius: 6px; display: inline-flex; }
  .live-feed-close:hover { color: #fff; background: rgba(255,255,255,0.08); }
  .live-new { font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase;
    padding: 5px 9px; border-radius: 100px; background: #d24e0c; color: #fff; box-shadow: 0 4px 14px rgba(210,78,12,0.4);
    animation: livePop .5s ${EASE}; white-space: nowrap; }
  .live-heart { width: 34px; height: 34px; border-radius: 50%; border: none; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center;
    background: rgba(255,255,255,0.94); color: #0b1b2b; box-shadow: 0 4px 14px rgba(11,27,43,0.15);
    transition: transform .25s ${EASE}, color .25s ease; }
  .live-heart:hover { transform: scale(1.1); }
  .live-heart-on { color: #d24e0c; animation: liveHeart .45s ${EASE}; }
  .live-dot { width: 7px; height: 7px; border-radius: 50%; background: #d24e0c; display: inline-block; flex-shrink: 0;
    box-shadow: 0 0 0 3px rgba(210,78,12,0.25); animation: livePulse 1.4s ease-in-out infinite; }
  .live-page { animation: livePage .6s ${EASE}; }
  @keyframes livePop { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes liveHeart { 0% { transform: scale(1); } 40% { transform: scale(1.3); } 100% { transform: scale(1); } }
  @keyframes livePulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  @keyframes livePage { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @keyframes liveDrift { from { transform: translate(0, 0) scale(1); } to { transform: translate(-120px, 60px) scale(1.15); } }
  @media (max-width: 760px) { .live-feed { left: 12px; right: 12px; bottom: 12px; width: auto; } }
  @media (prefers-reduced-motion: reduce) {
    .live-page, .live-new, .live-heart-on, .live-dot { animation: none; }
  }
`;

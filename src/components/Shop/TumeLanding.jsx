import React, { useEffect, useMemo, useRef, useState, useCallback, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Coffee, Wheat, Droplets, Nut, Apple, Flame, Sprout, Package,
  Warehouse, BadgeCheck, Gavel, ScanLine, ArrowRight, Quote,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import LotCard from './LotCard';
import { normalize, COUNTRY_INDEX } from './geo';
import { useFavorites } from './live';
import {
  BG as PAPER, WHITE, INK, BROWN as STEEL, GREEN as ORANGE, GREEN_HOVER as ORANGE_HOVER,
  FOREST as NAVY, LINE, MUTED, sans, serif, mono, EASE,
} from './storefront';

// The globe is heavy: it is only downloaded when its section comes near.
const Globe = lazy(() => import('react-globe.gl'));

// =============================================================================
//  src/components/Shop/TumeLanding.jsx — the 2tume.com landing
//
//  2tume is an exchange, not a coffee shop: the page sells the MARKET (every
//  commodity, graded, on record), never one crop. Nkusu keeps ShopLanding.
//
//    1. Hero          — split-flap market board, trade network, price curve
//    2. Ticker        — the price band
//    3. How it works  — Deposit → Grade → Trade, filled in as you scroll
//    4. Warehouse     — photo band with parallax
//    5. Commodities   — every shop category, grouped by family
//    6. Origins       — the globe
//    7. Lots          — what is in the shop now (NEW badge, saved lots)
//    8. Auctions      — the live (or next) sale and its countdown
//    9. Voices        — testimonials and partners (hidden until filled in)
//   10. Verify        — check a warehouse receipt
//   11. Call to action
//   +   Activity feed — real recent listings and bids, bottom left
//
//  The page is LIVE: catalogue and auctions are re-read every minute, and the
//  board, ticker, lots and activity feed follow. Nothing is invented: every
//  event shown comes from the database.
//
//  Colours come from storefront.js (2tume palette: navy, signal orange, no
//  green). Adding a commodity needs no code: create the category in the admin.
// =============================================================================

// ── Tokens local to the dark bands ───────────────────────────────────────────
const NAVY_2 = '#12283d';
const ON_NAVY = 'rgba(255,255,255,0.68)';
const LINE_NAVY = 'rgba(255,255,255,0.12)';
const AMBER = '#ffb072';                   // orange, lightened for text on navy
const STEEL_LIGHT = '#7f9bb8';             // quiet text on navy ("SOON")

const REFRESH_MS = 60000;                  // how often the live data is re-read
const NEW_DAYS = 7;                        // a lot is "NEW" for this many days

// ── Testimonials and partners ────────────────────────────────────────────────
// Left empty on purpose: only REAL quotes and REAL partners belong here.
// The section stays hidden until at least one entry is added.
//   TESTIMONIALS: { quote: '…', name: 'Jane Doe', role: 'Cooperative manager, Mbale' }
//   PARTNERS:     { name: 'Partner name', logo: '/partners/partner.svg' }  (files in public/partners)
const TESTIMONIALS = [];
const PARTNERS = [];

// ── Commodity families: how a category name maps to an icon and a group ─────
// Order matters: the first family whose keyword matches wins.
const FAMILIES = [
  { key: 'coffee', label: 'Coffee, cocoa & tea', icon: Coffee,
    words: ['coffee', 'cafe', 'arabica', 'robusta', 'cocoa', 'cacao', 'tea', 'the '] },
  { key: 'oilseeds', label: 'Oilseeds & oils', icon: Droplets,
    words: ['soy', 'soja', 'sesame', 'sunflower', 'tournesol', 'palm', 'palme', 'shea', 'karite', 'groundnut', 'peanut', 'arachide', 'oil', 'huile'] },
  { key: 'grains', label: 'Grains & pulses', icon: Wheat,
    words: ['maize', 'mais', 'corn', 'rice', 'riz', 'wheat', 'ble ', 'sorghum', 'sorgho', 'millet', 'bean', 'haricot', 'lentil', 'pea ', 'grain', 'cereal'] },
  { key: 'nuts', label: 'Nuts', icon: Nut,
    words: ['cashew', 'cajou', 'anacarde', 'macadamia', 'almond', 'nut', 'noix'] },
  { key: 'fruits', label: 'Fruits', icon: Apple,
    words: ['avocado', 'avocat', 'mango', 'mangue', 'banana', 'banane', 'pineapple', 'ananas', 'fruit', 'citrus', 'orange'] },
  { key: 'spices', label: 'Spices', icon: Flame,
    words: ['vanilla', 'vanille', 'pepper', 'poivre', 'ginger', 'gingembre', 'clove', 'girofle', 'spice', 'epice', 'cinnamon', 'cannelle', 'chili', 'piment'] },
  { key: 'fibres', label: 'Fibres & rubber', icon: Sprout,
    words: ['cotton', 'coton', 'rubber', 'caoutchouc', 'hevea', 'sisal', 'jute'] },
];
const OTHER = { key: 'other', label: 'And more', icon: Package, words: [] };

const familyOf = (name) => {
  const n = ` ${normalize(name)} `;
  return FAMILIES.find(f => f.words.some(w => n.includes(w))) ?? OTHER;
};

// ── Photos (public/story/2tume, free Pexels licence) ─────────────────────────
// One honest photo per family. Fruits and fibres have none yet: their cards
// keep the icon header rather than show a photo of something else.
const PHOTOS = {
  warehouse: { src: '/story/2tume/warehouse.jpg', alt: 'Stacked jute sacks in a warehouse, each stamped with its lot number' },
  coffee: { src: '/story/coffee-cherries.jpg', alt: 'Ripe coffee cherries on the branch' },
  cocoa: { src: '/story/2tume/cocoa.jpg', alt: 'Cocoa beans drying in the sun' },
  grains: { src: '/story/2tume/maize.jpg', alt: 'Maize cobs drying on the ground' },
  nuts: { src: '/story/2tume/cashew.jpg', alt: 'Raw cashew kernels' },
  oilseeds: { src: '/story/2tume/sesame.jpg', alt: 'A bowl of sesame seeds' },
  market: { src: '/story/2tume/market.jpg', alt: 'Open sacks of grains, pulses and spices at a market' },
};

const photoFor = (name) => {
  const n = ` ${normalize(name)} `;
  if (n.includes('cocoa') || n.includes('cacao')) return PHOTOS.cocoa;
  const key = familyOf(name).key;
  if (key === 'coffee') return PHOTOS.coffee;
  if (key === 'grains') return PHOTOS.grains;
  if (key === 'nuts') return PHOTOS.nuts;
  if (key === 'oilseeds') return PHOTOS.oilseeds;
  if (key === 'spices' || key === 'other') return PHOTOS.market;
  return null;
};

// Shown on the board only when the database has no commodity at all yet.
const FALLBACK_BOARD = ['Cocoa', 'Coffee', 'Maize', 'Soybean', 'Sesame', 'Cashew', 'Shea', 'Rice'];

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmtMoney = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtBoard = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 0 : 2 });
const pad = (n) => String(n).padStart(2, '0');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Mouse effects (tilt, magnet) only with a real pointer and motion allowed.
const finePointer = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches && !prefersReducedMotion();

const ageMs = (iso) => (iso ? Date.now() - new Date(iso).getTime() : Infinity);
const isNew = (iso) => ageMs(iso) < NEW_DAYS * 86400000;
const clock = (date) => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Fades and lifts an element in the first time it enters the viewport. */
const useReveal = (delay = 0) => {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); observer.disconnect(); }
    }, { threshold: 0.15 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, {
    opacity: shown ? 1 : 0,
    transform: shown ? 'none' : 'translateY(24px)',
    transition: `opacity .9s ${EASE} ${delay}ms, transform .9s ${EASE} ${delay}ms`,
  }];
};

/** True once the element is within `margin` of the viewport — stays true. */
const useNear = (margin = '400px') => {
  const ref = useRef(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); observer.disconnect(); }
    }, { rootMargin: margin });
    observer.observe(node);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, near];
};

const useSize = () => {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
};

/** 0 when the element's top reaches the bottom of the screen, 1 when its bottom leaves the top. */
const useScrollProgress = () => {
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const node = ref.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      const vh = window.innerHeight;
      setProgress(clamp01((vh - r.top) / (vh + r.height)));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return [ref, progress];
};

/** Ticks every second (for clocks and "x min ago"). */
const useNow = (every = 1000) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
};

const useCountdown = (target) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [target]);
  if (!target) return null;
  const diff = Math.max(0, new Date(target).getTime() - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
    done: diff === 0,
  };
};

/** Counts from 0 to `value` once `play` is true (numbers only). */
const CountUp = ({ value, play, duration = 1600 }) => {
  const [shown, setShown] = useState(0);
  const numeric = typeof value === 'number';
  useEffect(() => {
    if (!numeric || !play) return undefined;
    if (prefersReducedMotion()) { setShown(value); return undefined; }
    let frame;
    const from = 0;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, play, duration, numeric]);
  return <>{numeric ? shown : value}</>;
};

// ── Small building blocks ────────────────────────────────────────────────────
/**
 * tone="light" on paper, tone="night" on the navy bands.
 * Magnetic: with a mouse, the button leans a little towards the cursor.
 */
const Button = ({ children, to, onClick, variant = 'solid', tone = 'light' }) => {
  const [hover, setHover] = useState(false);
  const [pull, setPull] = useState({ x: 0, y: 0 });
  const solid = variant === 'solid';
  const night = tone === 'night';

  const onMove = (e) => {
    if (!finePointer()) return;
    const r = e.currentTarget.getBoundingClientRect();
    setPull({ x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.3 });
  };
  const style = {
    ...sans, display: 'inline-flex', alignItems: 'center', gap: 10,
    padding: '15px 26px', borderRadius: 10, cursor: 'pointer',
    fontSize: 14, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap',
    border: solid ? 'none' : `1px solid ${night ? 'rgba(255,255,255,0.3)' : 'rgba(11,27,43,0.22)'}`,
    background: solid
      ? (hover ? ORANGE_HOVER : ORANGE)
      : (hover ? (night ? 'rgba(255,255,255,0.08)' : 'rgba(11,27,43,0.05)') : 'transparent'),
    color: solid || night ? '#fff' : INK,
    boxShadow: solid && hover ? '0 12px 30px rgba(210,78,12,0.35)' : 'none',
    transform: `translate(${pull.x}px, ${pull.y}px)`,
    transition: `background .3s ${EASE}, box-shadow .3s ${EASE}, transform ${hover ? '.15s' : '.5s'} ${EASE}`,
  };
  const handlers = {
    onMouseEnter: () => setHover(true), onMouseMove: onMove,
    onMouseLeave: () => { setHover(false); setPull({ x: 0, y: 0 }); },
    onFocus: () => setHover(true), onBlur: () => setHover(false),
  };
  const arrow = (
    <ArrowRight size={16} aria-hidden="true"
      style={{ transform: hover ? 'translateX(3px)' : 'none', transition: `transform .3s ${EASE}` }} />
  );
  return to
    ? <Link to={to} style={style} {...handlers}>{children}{arrow}</Link>
    : <button type="submit" onClick={onClick} style={style} {...handlers}>{children}{arrow}</button>;
};

const Eyebrow = ({ children, color = ORANGE, style }) => (
  <div style={{ ...mono, fontSize: 11, fontWeight: 500, letterSpacing: 2.6, textTransform: 'uppercase',
    color, marginBottom: 18, ...style }}>
    {children}
  </div>
);

const Title = ({ children, color = INK, size = 'clamp(34px, 4.6vw, 60px)', style }) => (
  <h2 style={{ ...serif, fontSize: size, lineHeight: 1.02, fontWeight: 600, letterSpacing: '-0.025em',
    color, margin: 0, ...style }}>
    {children}
  </h2>
);

const Hi = ({ children, color = ORANGE }) => <span style={{ color }}>{children}</span>;

/** Tilts its child a few degrees towards the mouse. */
const Tilt = ({ children, max = 5, style }) => {
  const [t, setT] = useState({ rx: 0, ry: 0 });
  const onMove = (e) => {
    if (!finePointer()) return;
    const r = e.currentTarget.getBoundingClientRect();
    setT({ ry: ((e.clientX - r.left) / r.width - 0.5) * 2 * max, rx: -((e.clientY - r.top) / r.height - 0.5) * 2 * max });
  };
  return (
    <div onMouseMove={onMove} onMouseLeave={() => setT({ rx: 0, ry: 0 })}
      style={{ ...style, transform: `perspective(900px) rotateX(${t.rx}deg) rotateY(${t.ry}deg)`,
        transition: `transform ${t.rx || t.ry ? '.12s' : '.6s'} ${EASE}`, transformStyle: 'preserve-3d' }}>
      {children}
    </div>
  );
};

// ── 1. Hero ──────────────────────────────────────────────────────────────────
const FLAP_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** A fixed-width row of flap cells that shuffles into each new text. */
const FlapText = ({ text, length, align = 'left', color = '#fff' }) => {
  const target = useMemo(() => {
    const t = String(text ?? '').toUpperCase().slice(0, length);
    return align === 'right' ? t.padStart(length, ' ') : t.padEnd(length, ' ');
  }, [text, length, align]);
  const [shown, setShown] = useState(target);

  useEffect(() => {
    if (prefersReducedMotion()) { setShown(target); return undefined; }
    let tick = 0;
    const timer = setInterval(() => {
      tick += 1;
      let settled = true;
      const next = target.split('').map((ch, i) => {
        if (tick >= 3 + i * 0.7 || ch === ' ') return ch;
        settled = false;
        return FLAP_CHARS[Math.floor(Math.random() * FLAP_CHARS.length)];
      }).join('');
      setShown(next);
      if (settled) clearInterval(timer);
    }, 55);
    return () => clearInterval(timer);
  }, [target]);

  return (
    <span className="tm-flap" aria-label={text} style={{ color }}>
      {shown.split('').map((ch, i) => (
        <span key={`${i}-${ch}`} className={`tm-cell${ch === ' ' ? ' tm-cell-empty' : ''}`} aria-hidden="true">
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </span>
  );
};

const BOARD_ROWS = 5;

const BoardClock = () => {
  const now = useNow();
  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{clock(now)}</span>;
};

const MarketBoard = ({ items }) => {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (items.length <= BOARD_ROWS) return undefined;
    const timer = setInterval(() => setOffset(o => (o + 1) % items.length), 3600);
    return () => clearInterval(timer);
  }, [items.length]);

  const rows = Array.from({ length: Math.min(BOARD_ROWS, items.length) }, (_, i) => items[(offset + i) % items.length]);
  // The name column is as wide as the longest name, between 8 and 13 cells.
  const nameLen = Math.max(8, Math.min(13, Math.max(0, ...items.map(it => String(it.name).length))));
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase();

  return (
    <div className="tm-board" role="table" aria-label="Commodities on 2tume" style={{ '--name-len': nameLen }}>
      <div aria-hidden="true" className="tm-scan" />
      <div className="tm-board-head" role="row">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fff' }}>
          <span className="tm-dot" aria-hidden="true" /> Market board
        </span>
        <span>{today} · <BoardClock /></span>
      </div>
      <div className="tm-board-cols" role="row">
        <span>Commodity</span><span>Origin</span><span style={{ textAlign: 'right' }}>From</span>
      </div>
      {rows.map((row, i) => {
        const priced = row.price !== null;
        return (
          <div key={i} className={`tm-board-row${priced ? ' tm-row-priced' : ''}`} role="row">
            <FlapText text={row.name} length={nameLen} color={priced ? '#fff' : 'rgba(255,255,255,0.78)'} />
            <FlapText text={row.origin || ''} length={3} color={STEEL_LIGHT} />
            <span style={{ textAlign: 'right' }}>
              <FlapText text={priced ? fmtBoard(row.price) : 'SOON'} length={6} align="right"
                color={priced ? AMBER : STEEL_LIGHT} />
            </span>
          </div>
        );
      })}
      <div className="tm-board-foot">
        <span>Lowest listed price per unit</span>
        <Link to="/shop" style={{ color: AMBER, textDecoration: 'none' }}>All lots →</Link>
      </div>
    </div>
  );
};

/**
 * The hero's living background: trading nodes drifting and linking up, a few
 * orange pulses travelling between them. Paused off screen and in hidden tabs;
 * a still frame for reduced motion. Faded on the left, behind the title.
 */
const TradeNetwork = () => {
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
      const count = Math.round(Math.min(64, Math.max(26, (width * height) / 24000)));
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
  }, []);
  return <canvas ref={canvasRef} aria-hidden="true" className="tm-network" />;
};

// A price curve that draws itself under the board, on a loop.
const PRICE_PATH = (() => {
  let y = 150; const pts = [];
  let seed = 7;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let x = 0; x <= 1200; x += 24) {
    y = Math.max(40, Math.min(190, y + (rand() - 0.52) * 38));
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return pts;
})();

const PriceCurve = () => (
  <svg aria-hidden="true" className="tm-curve" viewBox="0 0 1200 220" preserveAspectRatio="none">
    <defs>
      <linearGradient id="tmCurveFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="rgba(210,78,12,0.3)" />
        <stop offset="100%" stopColor="rgba(210,78,12,0)" />
      </linearGradient>
    </defs>
    <polygon className="tm-curve-fill" points={`0,220 ${PRICE_PATH.join(' ')} 1200,220`} fill="url(#tmCurveFill)" />
    <polyline className="tm-curve-line" points={PRICE_PATH.join(' ')} fill="none" stroke="#ff8a3d" strokeWidth="2"
      vectorEffect="non-scaling-stroke" pathLength="1" />
  </svg>
);

/** Title that rises word by word; one line per entry. */
const RiseTitle = ({ lines, play }) => {
  let index = 0;
  return (
    <h1 className="tm-hero-title" style={{ ...serif, fontWeight: 700, margin: 0 }}>
      {lines.map((line, li) => (
        <span key={li} className="tm-title-line" style={{ color: line.color }}>
          {line.text.split(' ').map((word) => {
            const i = index++;
            return (
              <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.08em' }}>
                <span style={{ display: 'inline-block', transform: play ? 'none' : 'translateY(110%)',
                  transition: `transform 1s ${EASE} ${120 + i * 90}ms` }}>
                  {word}&nbsp;
                </span>
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
};

const Hero = ({ boardItems, stats, updatedAt }) => {
  const [ready, setReady] = useState(false);
  const heroRef = useRef(null);
  const boardRef = useRef(null);
  useEffect(() => { const t = setTimeout(() => setReady(true), 60); return () => clearTimeout(t); }, []);
  const fade = (delay) => ({
    opacity: ready ? 1 : 0, transform: ready ? 'none' : 'translateY(18px)',
    transition: `opacity .9s ${EASE} ${delay}ms, transform .9s ${EASE} ${delay}ms`,
  });

  // Depth: the board leans towards the mouse and the glow follows it.
  // Written straight to the DOM — no re-render on every mouse move.
  const onMove = (e) => {
    if (!finePointer() || !heroRef.current) return;
    const r = heroRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    heroRef.current.style.setProperty('--gx', `${x * 100}%`);
    heroRef.current.style.setProperty('--gy', `${y * 100}%`);
    if (boardRef.current) {
      boardRef.current.style.transform = `perspective(1400px) rotateY(${(x - 0.5) * 10}deg) rotateX(${-(y - 0.5) * 8}deg)`;
    }
  };
  const onLeave = () => {
    if (boardRef.current) boardRef.current.style.transform = 'perspective(1400px) rotateY(-4deg) rotateX(2deg)';
  };

  return (
    <section ref={heroRef} className="tm-hero" onMouseMove={onMove} onMouseLeave={onLeave}>
      <div aria-hidden="true" className="tm-grid-bg tm-grid-pan" />
      <TradeNetwork />
      <div aria-hidden="true" className="tm-glow" />
      <div aria-hidden="true" className="tm-cursor-glow" />

      <div className="tm-hero-inner">
        <div className="tm-hero-grid">
          <div>
            <div style={fade(0)}><Eyebrow color={AMBER}>Certified commodity exchange</Eyebrow></div>
            <RiseTitle play={ready} lines={[
              { text: 'Every commodity.' },
              { text: 'One certified market.', color: AMBER },
            ]} />
            <p style={{ ...sans, ...fade(320), fontSize: 'clamp(15.5px, 1.25vw, 18px)', lineHeight: 1.65, color: ON_NAVY,
              margin: '26px 0 34px', maxWidth: 520 }}>
              Grains, oilseeds, nuts, coffee, cocoa, spices and more, stored in certified warehouses,
              graded on arrival and traded in the open, at a fixed price or at auction.
            </p>
            <div style={{ ...fade(420), display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Button to="/shop">Browse lots</Button>
              <Button to="/auctions" variant="outline" tone="night">Live auctions</Button>
            </div>
          </div>

          <div className="tm-board-wrap" style={fade(260)}>
            <PriceCurve />
            <div ref={boardRef} className="tm-board-tilt">
              <MarketBoard items={boardItems} />
            </div>
          </div>
        </div>

        <div className="tm-stats" style={fade(560)}>
          {stats.map(s => (
            <div key={s.label} className="tm-stat">
              <div style={{ ...serif, fontSize: 'clamp(26px, 2.6vw, 38px)', fontWeight: 600, letterSpacing: '-0.02em',
                lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                <CountUp value={s.value} play={ready} />
              </div>
              <div style={{ ...sans, fontSize: 12.5, color: ON_NAVY, marginTop: 8 }}>{s.label}</div>
            </div>
          ))}
          <div className="tm-live">
            <span className="tm-dot" aria-hidden="true" />
            Live data{updatedAt ? ` · updated ${clock(updatedAt).slice(0, 5)}` : ''}
          </div>
        </div>
      </div>
    </section>
  );
};

// ── 2. Ticker ────────────────────────────────────────────────────────────────
const Ticker = ({ items }) => {
  if (items.length === 0) return null;
  const base = [];
  while (base.length < 10) base.push(...items);
  const strip = [...base, ...base];
  return (
    <div className="tm-ticker" aria-hidden="true">
      <div className="tm-ticker-track">
        {strip.map((it, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '0 28px', whiteSpace: 'nowrap' }}>
            <span style={{ fontWeight: 700 }}>{String(it.name).toUpperCase()}</span>
            {it.price !== null
              ? <span>from {fmtMoney(it.price)} {it.currency}{it.unit ? `/${it.unit}` : ''}</span>
              : <span style={{ opacity: 0.75 }}>next harvest</span>}
            <span style={{ opacity: 0.5 }}>◆</span>
          </span>
        ))}
      </div>
    </div>
  );
};

// ── 3. How it works ──────────────────────────────────────────────────────────
const STEPS = [
  { icon: Warehouse, title: 'Deposit', body: 'Farmers and cooperatives bring their lot to a certified warehouse and receive a warehouse receipt.' },
  { icon: BadgeCheck, title: 'Grade', body: 'Every lot is sampled, measured and graded. The quality results are attached to its receipt.' },
  { icon: Gavel, title: 'Trade', body: 'Sell at a fixed price in the shop or put the lot up for auction. Buyers see the grade before they pay.' },
];

const Step = ({ step, index, active }) => {
  const Icon = step.icon;
  return (
    <div className="tm-step" style={{ borderColor: active ? 'rgba(210,78,12,0.35)' : LINE,
      boxShadow: active ? '0 18px 40px rgba(11,27,43,0.07)' : 'none', transition: `all .6s ${EASE}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 34 }}>
        <span style={{ width: 52, height: 52, borderRadius: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          background: active ? ORANGE : 'rgba(210,78,12,0.1)', color: active ? '#fff' : ORANGE,
          transform: active ? 'scale(1.06)' : 'none', transition: `all .6s ${EASE}` }}>
          <Icon size={24} strokeWidth={1.8} />
        </span>
        <span style={{ ...mono, fontSize: 44, fontWeight: 700, lineHeight: 1,
          color: active ? 'rgba(210,78,12,0.22)' : 'rgba(11,27,43,0.08)', transition: 'color .6s ease' }}>{pad(index + 1)}</span>
      </div>
      <h3 style={{ ...serif, fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em', color: INK, margin: '0 0 10px' }}>{step.title}</h3>
      <p style={{ ...sans, fontSize: 15, lineHeight: 1.65, color: MUTED, margin: 0 }}>{step.body}</p>
    </div>
  );
};

const HowItWorks = () => {
  const [ref, reveal] = useReveal();
  const [trackRef, progress] = useScrollProgress();
  // The orange line fills while the steps cross the middle of the screen.
  const fill = prefersReducedMotion() ? 1 : clamp01((progress - 0.25) / 0.35);
  return (
    <section id="how" style={{ background: PAPER, padding: 'clamp(90px, 11vw, 140px) 24px' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div ref={ref} style={{ ...reveal, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
          gap: 28, flexWrap: 'wrap', marginBottom: 48 }}>
          <div style={{ maxWidth: 640 }}>
            <Eyebrow>How 2tume works</Eyebrow>
            <Title>From the warehouse floor to the buyer, <Hi>in three steps.</Hi></Title>
          </div>
          <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.7, color: MUTED, margin: 0, maxWidth: 380 }}>
            The same process for every commodity: one receipt per lot, one grade, one open market.
          </p>
        </div>

        <div ref={trackRef}>
          <div className="tm-track" aria-hidden="true">
            <span style={{ width: `${fill * 100}%` }} />
          </div>
          <div className="tm-steps">
            {STEPS.map((s, i) => <Step key={s.title} step={s} index={i} active={fill >= i / 2 - 0.001 && fill > 0} />)}
          </div>
        </div>
      </div>
    </section>
  );
};

// ── 4. Warehouse photo band ──────────────────────────────────────────────────
const WarehouseBand = () => {
  const [ref, reveal] = useReveal();
  const [bandRef, progress] = useScrollProgress();
  const shift = prefersReducedMotion() ? 0 : (progress - 0.5) * -90;
  return (
    <section ref={bandRef} className="tm-band" aria-label="Certified warehouses">
      <img src={PHOTOS.warehouse.src} alt={PHOTOS.warehouse.alt} loading="lazy" className="tm-band-img"
        style={{ transform: `translateY(${shift}px) scale(1.18)` }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0,
        background: 'linear-gradient(90deg, rgba(11,27,43,0.92) 0%, rgba(11,27,43,0.7) 45%, rgba(11,27,43,0.15) 100%)' }} />
      <div ref={ref} style={{ ...reveal, position: 'relative', maxWidth: 1240, margin: '0 auto', width: '100%', color: '#fff' }}>
        <Eyebrow color={AMBER}>Certified warehouses</Eyebrow>
        <Title color="#fff" size="clamp(34px, 5vw, 68px)" style={{ maxWidth: 640 }}>
          Every sack has a number. <Hi color={AMBER}>Every number has a record.</Hi>
        </Title>
        <p style={{ ...sans, fontSize: 16, lineHeight: 1.7, color: ON_NAVY, margin: '22px 0 0', maxWidth: 460 }}>
          A lot enters the warehouse, gets its receipt and its grade. From then on,
          anyone can check what it is, where it is and who owns it.
        </p>
      </div>
    </section>
  );
};

// ── 5. Commodities ───────────────────────────────────────────────────────────
const CommodityCard = ({ cat, index }) => {
  const [hover, setHover] = useState(false);
  const [ref, reveal] = useReveal((index % 4) * 70);
  const family = familyOf(cat.name);
  const Icon = family.icon;
  const photo = photoFor(cat.name);
  return (
    <div ref={ref} style={reveal}>
      <Tilt max={4}>
        <Link to={`/shop?category=${cat.id}`}
          onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
          onFocus={() => setHover(true)} onBlur={() => setHover(false)}
          style={{
            textDecoration: 'none', display: 'flex', flexDirection: 'column', overflow: 'hidden',
            borderRadius: 16, minHeight: 200, height: '100%',
            background: hover ? NAVY : WHITE, color: hover ? '#fff' : INK,
            border: `1px solid ${hover ? NAVY : LINE}`,
            boxShadow: hover ? '0 24px 48px rgba(11,27,43,0.18)' : 'none',
            transition: `background .35s ease, color .35s ease, border-color .35s ease, box-shadow .4s ${EASE}`,
          }}>
          <div style={{ position: 'relative', height: 150, overflow: 'hidden', background: NAVY_2 }}>
            {photo ? (
              <img src={photo.src} alt={photo.alt} loading="lazy"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
                  transform: hover ? 'scale(1.07)' : 'scale(1.01)', transition: `transform 1.2s ${EASE}` }} />
            ) : (
              <Icon aria-hidden="true" size={120} strokeWidth={1}
                style={{ position: 'absolute', right: -14, bottom: -22, color: 'rgba(255,255,255,0.1)' }} />
            )}
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0,
              background: 'linear-gradient(180deg, rgba(11,27,43,0.05) 30%, rgba(11,27,43,0.55) 100%)' }} />
            <span style={{ position: 'absolute', top: 12, left: 12, width: 38, height: 38, borderRadius: 10,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              background: hover ? ORANGE : 'rgba(255,255,255,0.94)', color: hover ? '#fff' : ORANGE, transition: 'all .35s ease' }}>
              <Icon size={19} strokeWidth={1.8} />
            </span>
            {cat.newLots > 0 && <span className="tm-new" style={{ position: 'absolute', top: 14, right: 12 }}>{cat.newLots} new</span>}
            <span style={{ position: 'absolute', left: 14, bottom: 12, ...mono, fontSize: 10.5, letterSpacing: 1.2,
              textTransform: 'uppercase', color: '#fff' }}>
              {family.label}
            </span>
          </div>

          <div style={{ padding: '20px 22px 22px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
            <h3 style={{ ...serif, fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', margin: 0, lineHeight: 1.08 }}>{cat.name}</h3>
            <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
              <span style={{ ...sans, fontSize: 12.5, color: hover ? ON_NAVY : MUTED }}>
                {cat.lots === 0 ? 'Next harvest' : `${plural(cat.lots, 'lot')}${cat.origins ? ` · ${plural(cat.origins, 'origin')}` : ''}`}
              </span>
              {cat.from !== null && (
                <span style={{ ...mono, fontSize: 13, whiteSpace: 'nowrap', color: hover ? AMBER : INK }}>
                  {fmtMoney(cat.from)} <span style={{ fontSize: 10.5, opacity: 0.7 }}>{cat.currency}/{cat.unit}</span>
                </span>
              )}
            </div>
          </div>
        </Link>
      </Tilt>
    </div>
  );
};

const Commodities = ({ categories }) => {
  const [ref, reveal] = useReveal();
  const [showAll, setShowAll] = useState(false);
  const LIMIT = 8;
  const shown = showAll ? categories : categories.slice(0, LIMIT);
  const present = new Set(categories.map(c => familyOf(c.name).key));

  return (
    <section id="commodities" style={{ background: WHITE, padding: 'clamp(90px, 11vw, 140px) 24px', borderTop: `1px solid ${LINE}` }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div ref={ref} style={{ ...reveal, marginBottom: 40 }}>
          <Eyebrow>What we trade</Eyebrow>
          <Title>Not just coffee and cocoa. <Hi>Everything farms grow.</Hi></Title>
        </div>

        <div className="tm-families" role="list" aria-label="Commodity families">
          {[...FAMILIES, OTHER].map(f => {
            const Icon = f.icon;
            const on = present.has(f.key);
            return (
              <span key={f.key} role="listitem" className="tm-chip" style={{ ...sans,
                border: `1px solid ${on ? 'rgba(210,78,12,0.35)' : LINE}`,
                background: on ? 'rgba(210,78,12,0.07)' : 'transparent', color: on ? INK : MUTED }}>
                <Icon size={16} strokeWidth={1.8} color={on ? ORANGE : STEEL} /> {f.label}
              </span>
            );
          })}
        </div>

        {categories.length > 0 && (
          <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', marginTop: 44 }}>
            {shown.map((cat, i) => <CommodityCard key={cat.id} cat={cat} index={i} />)}
          </div>
        )}

        {categories.length > LIMIT && (
          <div style={{ textAlign: 'center', marginTop: 36 }}>
            <button type="button" onClick={() => setShowAll(s => !s)}
              style={{ ...sans, fontSize: 14, fontWeight: 600, color: ORANGE, background: 'none', border: 'none',
                cursor: 'pointer', borderBottom: '1.5px solid rgba(210,78,12,0.4)', paddingBottom: 3 }}>
              {showAll ? 'Show less' : `Show all ${categories.length} commodities`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

// ── 6. Origins globe ─────────────────────────────────────────────────────────
// Night-navy globe, dotted land, orange origins with arcs to the big markets.
const MARKETS = [
  { name: 'London', lat: 51.5, lng: -0.12 },
  { name: 'New York', lat: 40.7, lng: -74.0 },
  { name: 'Shanghai', lat: 31.2, lng: 121.5 },
  { name: 'Dubai', lat: 25.2, lng: 55.3 },
];
const nearestMarket = (o) => MARKETS.reduce((best, m) =>
  (Math.hypot(m.lat - o.lat, m.lng - o.lng) < Math.hypot(best.lat - o.lat, best.lng - o.lng) ? m : best), MARKETS[0]);

const OriginsGlobe = ({ lots, categoryName }) => {
  const [sectionRef, near] = useNear();
  const [boxRef, size] = useSize();
  const [ref, reveal] = useReveal();
  const globeRef = useRef(null);
  const [active, setActive] = useState(null);
  const [countries, setCountries] = useState([]);

  useEffect(() => {
    if (!near) return;
    fetch('/globe/countries.json')
      .then(r => r.json())
      .then(d => setCountries(d.features ?? []))
      .catch(() => setCountries([]));
  }, [near]);

  const oceanUrl = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 2;
    const ctx = c.getContext('2d');
    ctx.fillStyle = NAVY_2;
    ctx.fillRect(0, 0, 4, 2);
    return c.toDataURL();
  }, []);

  const origins = useMemo(() => {
    const byCountry = new Map();
    lots.forEach(lot => {
      const place = COUNTRY_INDEX.get(normalize(lot.origin_country));
      if (!place) return;
      const entry = byCountry.get(place.name) ?? { ...place, lots: 0, crops: new Set(), from: null, currency: lot.currency, unit: lot.unit };
      entry.lots += 1;
      const crop = categoryName(lot);
      if (crop) entry.crops.add(crop);
      const price = Number(lot.price);
      if (price > 0 && (entry.from === null || price < entry.from)) {
        entry.from = price; entry.currency = lot.currency; entry.unit = lot.unit;
      }
      byCountry.set(place.name, entry);
    });
    return [...byCountry.values()].map(o => ({ ...o, crops: [...o.crops] })).sort((a, b) => b.lots - a.lots);
  }, [lots, categoryName]);

  const arcs = useMemo(() => origins.map(o => {
    const m = nearestMarket(o);
    return { startLat: o.lat, startLng: o.lng, endLat: m.lat, endLng: m.lng };
  }), [origins]);

  const originNames = useMemo(() => new Set(origins.map(o => o.name)), [origins]);
  const isOrigin = useCallback(
    (f) => originNames.has(COUNTRY_INDEX.get(normalize(f.properties?.name))?.name),
    [originNames],
  );
  const points = useMemo(() => [...origins, ...MARKETS.map(m => ({ ...m, market: true }))], [origins]);

  const focus = useCallback((origin) => {
    setActive(origin);
    const globe = globeRef.current;
    if (!globe) return;
    globe.controls().autoRotate = !origin;
    if (origin) globe.pointOfView({ lat: origin.lat - 8, lng: origin.lng, altitude: 1.9 }, 1200);
  }, []);

  const onGlobeReady = useCallback(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const controls = globe.controls();
    controls.autoRotate = !prefersReducedMotion();
    controls.autoRotateSpeed = 0.5;
    controls.enableZoom = false;
    globe.pointOfView({ lat: 4, lng: 25, altitude: 2.3 }, 0);
  }, []);

  const tooltip = (d) => {
    const box = 'font:12px Inter,sans-serif;padding:8px 12px;background:#fff;color:#0b1b2b;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.3)';
    if (d.market) return `<div style="${box}">${d.name} · consuming market</div>`;
    return `<div style="${box}"><b style="font-family:'Space Grotesk',sans-serif;font-size:15px">${d.name}</b><br/>`
      + `${plural(d.lots, 'lot')}${d.from !== null ? ` · from ${fmtMoney(d.from)} ${d.currency}/${d.unit}` : ''}</div>`;
  };

  return (
    <section id="origins" ref={sectionRef} style={{ background: NAVY, color: '#fff', padding: 'clamp(90px, 11vw, 140px) 24px',
      overflow: 'hidden', position: 'relative' }}>
      <div aria-hidden="true" className="tm-grid-bg" />
      <div className="tm-globe-grid" style={{ position: 'relative', maxWidth: 1240, margin: '0 auto' }}>
        <div ref={ref} style={reveal}>
          <Eyebrow color={AMBER}>Origins</Eyebrow>
          <Title color="#fff">Every lot has <Hi color={AMBER}>an address.</Hi></Title>
          <p style={{ ...sans, fontSize: 16, lineHeight: 1.7, color: ON_NAVY, margin: '22px 0 34px', maxWidth: 440 }}>
            Each orange point is a country our lots come from; the arcs run to the markets that buy them.
            Pick a country to see what it trades and the price it starts at.
          </p>

          {origins.length === 0 ? (
            <p style={{ ...sans, fontSize: 14, color: ON_NAVY }}>Origins appear here as new lots arrive.</p>
          ) : (
            <div role="list" style={{ borderTop: `1px solid ${LINE_NAVY}`, maxWidth: 460 }}>
              {origins.slice(0, 6).map(o => {
                const on = active?.name === o.name;
                return (
                  <button key={o.name} type="button" role="listitem" onClick={() => focus(on ? null : o)}
                    style={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer',
                      display: 'grid', gridTemplateColumns: '10px 1fr auto', alignItems: 'center', gap: 14,
                      padding: '15px 8px', borderBottom: `1px solid ${LINE_NAVY}`,
                      background: on ? 'rgba(255,255,255,0.06)' : 'transparent', transition: 'background .3s ease' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: ORANGE,
                      boxShadow: on ? '0 0 0 5px rgba(210,78,12,0.3)' : 'none', transition: 'box-shadow .3s ease' }} />
                    <span>
                      <span style={{ ...serif, fontSize: 20, fontWeight: 600, display: 'block', lineHeight: 1.15 }}>{o.name}</span>
                      <span style={{ ...sans, fontSize: 12.5, color: ON_NAVY }}>
                        {o.crops.length ? `${o.crops.slice(0, 3).join(' · ')}${o.crops.length > 3 ? ' …' : ''} · ` : ''}{plural(o.lots, 'lot')}
                      </span>
                    </span>
                    {o.from !== null && (
                      <span style={{ textAlign: 'right' }}>
                        <span style={{ ...sans, fontSize: 10.5, color: ON_NAVY, display: 'block' }}>from</span>
                        <span style={{ ...mono, fontSize: 14, color: AMBER }}>{fmtMoney(o.from)}</span>
                        <span style={{ ...mono, fontSize: 10.5, color: ON_NAVY }}> {o.currency}/{o.unit}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div ref={boxRef} className="tm-globe-box" style={{ position: 'relative', aspectRatio: '1 / 1', width: '100%' }}>
          <div aria-hidden="true" style={{ position: 'absolute', inset: '8%', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(210,78,12,0.18), transparent 70%)', filter: 'blur(34px)' }} />
          {near && size.width > 0 && (
            <Suspense fallback={null}>
              <Globe
                ref={globeRef}
                width={size.width}
                height={size.height || size.width}
                backgroundColor="rgba(0,0,0,0)"
                globeImageUrl={oceanUrl}
                showAtmosphere
                atmosphereColor="#5b7a99"
                atmosphereAltitude={0.16}

                hexPolygonsData={countries}
                hexPolygonResolution={3}
                hexPolygonMargin={0.4}
                hexPolygonUseDots
                hexPolygonAltitude={f => (isOrigin(f) ? 0.012 : 0.004)}
                hexPolygonColor={f => (isOrigin(f) ? '#ff8a3d' : 'rgba(255,255,255,0.32)')}
                onGlobeReady={onGlobeReady}

                pointsData={points}
                pointLat="lat"
                pointLng="lng"
                pointColor={d => (d.market ? '#ffffff' : '#ff8a3d')}
                pointAltitude={d => (d.market ? 0.01 : 0.02 + Math.min(d.lots, 10) * 0.012)}
                pointRadius={d => (d.market ? 0.35 : active?.name === d.name ? 0.9 : 0.6)}
                pointLabel={tooltip}
                onPointClick={d => !d.market && focus(d)}

                ringsData={origins}
                ringLat="lat"
                ringLng="lng"
                ringColor={() => t => `rgba(255,138,61,${1 - t})`}
                ringMaxRadius={3.2}
                ringPropagationSpeed={1.3}
                ringRepeatPeriod={1600}

                arcsData={arcs}
                arcColor={() => ['rgba(255,138,61,0.95)', 'rgba(255,255,255,0.55)']}
                arcStroke={0.4}
                arcAltitudeAutoScale={0.4}
                arcDashLength={0.4}
                arcDashGap={0.6}
                arcDashAnimateTime={3200}
              />
            </Suspense>
          )}
        </div>
      </div>
    </section>
  );
};

// ── 7. Lots ──────────────────────────────────────────────────────────────────
const Lots = ({ lots, categories, categoryName }) => {
  const [filter, setFilter] = useState('all');
  const [saved] = useFavorites();
  const [ref, reveal] = useReveal();
  const tabs = categories.filter(c => c.lots > 0);
  const savedCount = lots.filter(l => saved.includes(l.id)).length;
  const filtered = filter === 'all' ? lots
    : filter === 'saved' ? lots.filter(l => saved.includes(l.id))
      : lots.filter(l => String(l.category_id) === String(filter));
  // Newest first, so fresh lots are the first thing visitors see.
  const ordered = [...filtered].sort((a, b) => ageMs(a.date_created) - ageMs(b.date_created));

  const tabList = [{ id: 'all', name: 'All' }, ...tabs];
  if (savedCount > 0) tabList.push({ id: 'saved', name: `♥ Saved (${savedCount})` });

  return (
    <section id="lots" style={{ background: PAPER, padding: 'clamp(90px, 11vw, 140px) 24px' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div ref={ref} style={{ ...reveal, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
          gap: 24, flexWrap: 'wrap', marginBottom: 36 }}>
          <div>
            <Eyebrow>On the market</Eyebrow>
            <Title>Available now.</Title>
          </div>
          <Button to={filter === 'all' || filter === 'saved' ? '/shop' : `/shop?category=${filter}`} variant="outline">See all lots</Button>
        </div>

        {tabList.length > 1 && (
          <div role="tablist" aria-label="Filter lots" className="tm-tabs">
            {tabList.map(c => {
              const on = String(filter) === String(c.id);
              return (
                <button key={c.id} type="button" role="tab" aria-selected={on} onClick={() => setFilter(c.id)}
                  style={{ ...sans, fontSize: 13.5, fontWeight: 500, padding: '9px 18px', borderRadius: 100, cursor: 'pointer',
                    whiteSpace: 'nowrap', border: `1px solid ${on ? INK : LINE}`,
                    background: on ? INK : 'transparent', color: on ? '#fff' : MUTED, transition: `all .3s ${EASE}` }}>
                  {c.name}
                </button>
              );
            })}
          </div>
        )}

        {ordered.length === 0 ? (
          <p style={{ ...serif, fontSize: 26, fontWeight: 500, color: INK, padding: '30px 0' }}>
            {filter === 'saved' ? 'No saved lots yet. Tap the heart on a lot to keep it here.' : 'New lots arrive with every harvest.'}
          </p>
        ) : (
          <div className="tm-lot-grid">
            {ordered.slice(0, ordered.length >= 8 ? 8 : 4).map((lot, i) => (
              <LotCard key={lot.id} lot={lot} index={i % 4} crop={categoryName(lot)} showBadge={filter === 'all'} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

// ── 8. Auctions ──────────────────────────────────────────────────────────────
const CountBlock = ({ value, label }) => (
  <div style={{ textAlign: 'center', minWidth: 62 }}>
    <div key={value} className="tm-count tm-count-tick">{pad(value)}</div>
    <div style={{ ...mono, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: ON_NAVY, marginTop: 10 }}>{label}</div>
  </div>
);

const Auctions = ({ auction }) => {
  const [ref, reveal] = useReveal();
  const [cardRef, cardReveal] = useReveal(150);
  const live = auction?.status === 'live';
  const countdown = useCountdown(auction ? (live ? auction.ends_at : auction.starts_at) : null);

  return (
    <section id="auctions" style={{ background: NAVY, color: '#fff', padding: 'clamp(90px, 11vw, 140px) 24px', position: 'relative', overflow: 'hidden' }}>
      <div aria-hidden="true" className="tm-grid-bg" />
      <div className="tm-two" style={{ position: 'relative', maxWidth: 1240, margin: '0 auto' }}>
        <div ref={ref} style={reveal}>
          <Eyebrow color={AMBER}>Auctions</Eyebrow>
          <Title color="#fff">The best lots don’t get a price. <Hi color={AMBER}>They get bids.</Hi></Title>
          <p style={{ ...sans, fontSize: 16, lineHeight: 1.7, color: ON_NAVY, margin: '24px 0 0', maxWidth: 460 }}>
            Graded lots go under the hammer in timed sales. Every bid is public, every result is on record.
          </p>
        </div>

        <div ref={cardRef} style={cardReveal}>
          <Tilt max={3}>
            <div style={{ borderRadius: 20, background: NAVY_2, border: `1px solid ${LINE_NAVY}`, padding: 'clamp(26px, 3vw, 40px)' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...mono, fontSize: 11, fontWeight: 500,
                letterSpacing: 1.6, textTransform: 'uppercase', color: AMBER, marginBottom: 18 }}>
                <span className="tm-dot" style={{ animationPlayState: live ? 'running' : 'paused' }} />
                {live ? 'Live now' : auction ? 'Opening soon' : 'Between sales'}
              </div>
              <h3 style={{ ...serif, fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 8px', lineHeight: 1.08 }}>
                {auction?.name ?? 'The next sale'}
              </h3>
              <p style={{ ...sans, fontSize: 14.5, color: ON_NAVY, margin: 0, lineHeight: 1.6 }}>
                {auction?.subtitle ?? (auction ? '' : 'The next sale is announced here as soon as its lots are graded.')}
              </p>

              {countdown && !countdown.done && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'clamp(4px, 1.4vw, 12px)', margin: '32px 0 8px' }}>
                  <CountBlock value={countdown.days} label="Days" />
                  <span className="tm-count tm-count-sep">:</span>
                  <CountBlock value={countdown.hours} label="Hrs" />
                  <span className="tm-count tm-count-sep">:</span>
                  <CountBlock value={countdown.minutes} label="Min" />
                  <span className="tm-count tm-count-sep">:</span>
                  <CountBlock value={countdown.seconds} label="Sec" />
                </div>
              )}

              {auction && (
                <div style={{ ...sans, fontSize: 13.5, color: ON_NAVY, margin: '24px 0 28px' }}>
                  {plural(auction.stats?.lot_count ?? 0, 'lot')} · {plural(auction.stats?.total_bids ?? 0, 'bid')}
                  {auction.access_mode === 'deposit' ? ' · deposit required' : ''}
                </div>
              )}
              <div style={{ marginTop: auction ? 0 : 28 }}>
                <Button to={auction ? `/auction/${auction.slug}` : '/auctions'} tone="night">
                  {live ? 'Enter the sale' : auction ? 'Preview the lots' : 'See past sales'}
                </Button>
              </div>
            </div>
          </Tilt>
        </div>
      </div>
    </section>
  );
};

// ── 9. Voices: testimonials and partners (hidden until filled in) ────────────
const Voices = () => {
  const [ref, reveal] = useReveal();
  if (TESTIMONIALS.length === 0 && PARTNERS.length === 0) return null;
  return (
    <section style={{ background: WHITE, padding: 'clamp(90px, 11vw, 140px) 24px', borderTop: `1px solid ${LINE}` }}>
      <div ref={ref} style={{ ...reveal, maxWidth: 1240, margin: '0 auto' }}>
        {TESTIMONIALS.length > 0 && (
          <>
            <Eyebrow>They trade on 2tume</Eyebrow>
            <Title style={{ marginBottom: 44 }}>Farmers and buyers, <Hi>on the record.</Hi></Title>
            <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
              {TESTIMONIALS.map((t, i) => (
                <figure key={i} className="tm-quote">
                  <Quote size={26} color={ORANGE} aria-hidden="true" />
                  <blockquote style={{ ...serif, fontSize: 21, lineHeight: 1.35, fontWeight: 500, color: INK, margin: '18px 0 24px' }}>
                    {t.quote}
                  </blockquote>
                  <figcaption style={{ ...sans, fontSize: 13.5, color: MUTED }}>
                    <b style={{ color: INK }}>{t.name}</b>{t.role ? ` · ${t.role}` : ''}
                  </figcaption>
                </figure>
              ))}
            </div>
          </>
        )}
        {PARTNERS.length > 0 && (
          <div style={{ marginTop: TESTIMONIALS.length ? 72 : 0 }}>
            <div style={{ ...mono, fontSize: 11, letterSpacing: 2.4, textTransform: 'uppercase', color: MUTED, textAlign: 'center', marginBottom: 28 }}>
              Working with
            </div>
            <div className="tm-partners">
              {PARTNERS.map(p => <img key={p.name} src={p.logo} alt={p.name} loading="lazy" />)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

// ── 10. Verify a receipt ─────────────────────────────────────────────────────
const Verify = () => {
  const navigate = useNavigate();
  const [serial, setSerial] = useState('');
  const [ref, reveal] = useReveal();
  const submit = (e) => {
    e.preventDefault();
    const clean = serial.trim().toUpperCase();
    if (clean) navigate(`/verify/${encodeURIComponent(clean)}`);
  };
  return (
    <section style={{ background: PAPER, padding: 'clamp(90px, 11vw, 140px) 24px' }}>
      <div ref={ref} className="tm-receipt" style={reveal}>
        <div>
          <Eyebrow>Warehouse receipts</Eyebrow>
          <Title size="clamp(28px, 3.4vw, 44px)">Holding a receipt? <Hi>Check it in seconds.</Hi></Title>
          <p style={{ ...sans, fontSize: 15, lineHeight: 1.7, color: MUTED, margin: '18px 0 0', maxWidth: 440 }}>
            Every 2tume receipt has a public page: the lot, its warehouse, its grade and its quality results.
          </p>
        </div>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label htmlFor="tm-serial" style={{ ...mono, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: MUTED,
            display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScanLine size={15} /> Receipt number
          </label>
          <input id="tm-serial" value={serial} onChange={e => setSerial(e.target.value)} placeholder="WR-00012"
            style={{ ...mono, padding: '18px 20px', borderRadius: 12, border: `1.5px solid ${LINE}`, fontSize: 20,
              letterSpacing: 2, color: INK, background: WHITE, outline: 'none', textTransform: 'uppercase' }}
            className="tm-input" />
          <Button onClick={submit}>Verify receipt</Button>
        </form>
      </div>
    </section>
  );
};

// ── 11. Call to action ───────────────────────────────────────────────────────
const FinalCta = () => {
  const [ref, reveal] = useReveal();
  return (
    <section style={{ background: ORANGE, color: '#fff', padding: 'clamp(80px, 10vw, 120px) 24px' }}>
      <div ref={ref} style={{ ...reveal, maxWidth: 1240, margin: '0 auto', display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-end', gap: 32, flexWrap: 'wrap' }}>
        <Title color="#fff" size="clamp(36px, 5vw, 68px)" style={{ maxWidth: 760 }}>
          Selling or buying commodities? Trade them on record.
        </Title>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/signup" className="tm-cta-solid">Create an account <ArrowRight size={16} /></Link>
          <Link to="/contactus" className="tm-cta-ghost">Talk to us</Link>
        </div>
      </div>
    </section>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────
const TumeLanding = () => {
  const [lots, setLots] = useState([]);
  const [rawCategories, setRawCategories] = useState([]);
  const [crops, setCrops] = useState([]);
  const [auction, setAuction] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const prevRef = useRef({ lotIds: null, bids: null });

  // Catalogue and auctions: read now, then again every minute while the tab is visible.
  const load = useCallback(async () => {
    const [prod, cats, auc] = await Promise.allSettled([
      axiosInstance.get('/api/ecommerce/products'),
      axiosInstance.get('/api/ecommerce/categories'),
      axiosInstance.get('/api/auction/auctions'),
    ]);
    const nextLots = prod.status === 'fulfilled' && Array.isArray(prod.value.data) ? prod.value.data : null;
    const list = auc.status === 'fulfilled' && Array.isArray(auc.value.data) ? auc.value.data : null;
    const featured = list ? (list.find(a => a.status === 'live') ?? list.find(a => a.status === 'draft') ?? null) : undefined;

    // What changed since the last read becomes a live event.
    const events = [];
    if (nextLots) {
      const ids = new Set(nextLots.map(l => l.id));
      if (prevRef.current.lotIds) {
        nextLots.filter(l => !prevRef.current.lotIds.has(l.id)).forEach(l => events.push({
          id: `listed-${l.id}`, live: true, title: 'Just listed', time: l.date_created || new Date().toISOString(),
          body: `${l.name}${l.origin_country ? ` · ${l.origin_country}` : ''}`, to: `/shop/${l.id}`,
        }));
      }
      prevRef.current.lotIds = ids;
      setLots(nextLots);
    }
    if (featured !== undefined) {
      const bids = featured?.stats?.total_bids ?? null;
      if (featured && prevRef.current.bids !== null && bids > prevRef.current.bids) {
        events.push({
          id: `bid-${featured.id}-${bids}`, live: true, title: 'New bid', time: new Date().toISOString(),
          body: `${featured.name} · ${plural(bids, 'bid')} so far`, to: `/auction/${featured.slug}`,
        });
      }
      prevRef.current.bids = bids;
      setAuction(featured);
    }
    if (cats.status === 'fulfilled' && Array.isArray(cats.value.data)) setRawCategories(cats.value.data);
    setUpdatedAt(new Date());
  }, []);

  useEffect(() => {
    load();
    // Commodities known to the exchange, even without a lot in the shop yet.
    axiosInstance.get('/api/crop/')
      .then(res => setCrops(Array.isArray(res.data?.crops) ? res.data.crops : []))
      .catch(() => setCrops([]));
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [load]);

  // Categories enriched with live numbers; the busiest first.
  const categories = useMemo(() => rawCategories.map(cat => {
    const mine = lots.filter(l => String(l.category_id) === String(cat.id));
    const priced = mine.filter(l => Number(l.price) > 0).sort((a, b) => Number(a.price) - Number(b.price));
    const originCounts = new Map();
    mine.forEach(l => l.origin_country && originCounts.set(l.origin_country, (originCounts.get(l.origin_country) ?? 0) + 1));
    const topOrigin = [...originCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return {
      ...cat,
      lots: mine.length,
      newLots: mine.filter(l => isNew(l.date_created)).length,
      origins: originCounts.size,
      topOrigin,
      from: priced.length ? Number(priced[0].price) : null,
      currency: priced[0]?.currency,
      unit: priced[0]?.unit,
    };
  }).sort((a, b) => b.lots - a.lots), [rawCategories, lots]);

  const categoryName = useCallback((lot) => {
    const cat = rawCategories.find(c => String(c.id) === String(lot.category_id));
    return cat?.name ?? lot.category ?? null;
  }, [rawCategories]);

  // Board and ticker: priced shop categories first, then every other known
  // commodity (crop table) as "next harvest". No duplicates by name.
  const marketItems = useMemo(() => {
    const items = [];
    const seen = new Set();
    const add = (item) => {
      const key = normalize(item.name);
      if (!key || seen.has(key)) return;
      seen.add(key);
      items.push(item);
    };
    categories.forEach(c => add({
      name: c.name, price: c.from, currency: c.currency, unit: c.unit,
      origin: c.topOrigin ? normalize(c.topOrigin).slice(0, 3) : null,
    }));
    crops.forEach(c => add({ name: c.name, price: null }));
    if (items.length === 0) FALLBACK_BOARD.forEach(name => add({ name, price: null }));
    return items.sort((a, b) => (a.price === null) - (b.price === null));
  }, [categories, crops]);

  const stats = useMemo(() => {
    const origins = new Set(lots.map(l => l.origin_country).filter(Boolean)).size;
    return [
      { value: lots.length, label: lots.length === 1 ? 'lot on the market' : 'lots on the market' },
      { value: marketItems.length, label: 'commodities' },
      { value: origins, label: origins === 1 ? 'country of origin' : 'countries of origin' },
    ];
  }, [lots, marketItems.length]);

  return (
    <div style={{ background: PAPER, color: INK, overflowX: 'clip' }}>
      <Hero boardItems={marketItems} stats={stats} updatedAt={updatedAt} />
      <Ticker items={marketItems} />
      <HowItWorks />
      <WarehouseBand />
      <Commodities categories={categories} />
      <OriginsGlobe lots={lots} categoryName={categoryName} />
      <Lots lots={lots} categories={categories} categoryName={categoryName} />
      <Auctions auction={auction} />
      <Voices />
      <Verify />
      <FinalCta />

      <style>{`
        html { scroll-behavior: smooth; }

        /* ── Hero ── */
        .tm-hero { position: relative; overflow: hidden; background: ${NAVY}; color: #fff;
          min-height: 100vh; min-height: 100svh; display: flex; --gx: 75%; --gy: 20%; }
        .tm-hero-inner { position: relative; z-index: 2; width: 100%; min-width: 0; max-width: 1240px; margin: 0 auto;
          padding: clamp(104px, 12vh, 132px) 24px 28px; display: flex; flex-direction: column; }
        .tm-hero-grid { flex: 1; display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
          gap: clamp(36px, 4.5vw, 72px); align-items: center; }
        .tm-hero-title { font-size: clamp(38px, 4.1vw, 60px); line-height: 1.02; letter-spacing: -0.035em; }
        .tm-title-line { display: block; white-space: nowrap; }
        .tm-grid-bg { position: absolute; inset: 0; pointer-events: none; opacity: .5;
          background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
          background-size: 56px 56px;
          mask-image: radial-gradient(ellipse 80% 70% at 60% 40%, #000 30%, transparent 80%);
          -webkit-mask-image: radial-gradient(ellipse 80% 70% at 60% 40%, #000 30%, transparent 80%); }
        .tm-grid-pan { animation: tmPan 40s linear infinite; }
        .tm-network { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
          mask-image: linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.3) 38%, #000 68%);
          -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(0,0,0,0.3) 38%, #000 68%); }
        .tm-glow { position: absolute; width: 760px; height: 760px; right: -220px; top: -280px; border-radius: 50%; pointer-events: none;
          background: radial-gradient(circle, rgba(210,78,12,0.3), transparent 65%); filter: blur(20px);
          animation: tmDrift 14s ease-in-out infinite alternate; }
        .tm-cursor-glow { position: absolute; inset: 0; pointer-events: none;
          background: radial-gradient(420px circle at var(--gx) var(--gy), rgba(255,138,61,0.09), transparent 70%);
          transition: background .2s linear; }

        .tm-board-wrap { position: relative; min-width: 0; container-type: inline-size; }
        .tm-board-tilt { position: relative; z-index: 1; transform: perspective(1400px) rotateY(-4deg) rotateX(2deg);
          transition: transform .6s ${EASE}; transform-style: preserve-3d; }
        .tm-curve { position: absolute; left: -35%; right: -12%; bottom: -70px; height: 210px; pointer-events: none; opacity: .55; z-index: 0; }
        .tm-curve-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: tmDraw 7s ease-in-out infinite;
          filter: drop-shadow(0 0 6px rgba(255,138,61,0.7)); }
        .tm-curve-fill { opacity: 0; animation: tmFill 7s ease-in-out infinite; }

        .tm-board { --cell: min(23px, calc((100cqw - 86px) / (var(--name-len) + 9))); position: relative; overflow: hidden;
          background: rgba(9,21,34,0.92); border: 1px solid ${LINE_NAVY}; border-radius: 18px; padding: 18px;
          box-shadow: 0 40px 80px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.06); backdrop-filter: blur(6px); }
        .tm-scan { position: absolute; left: 0; right: 0; top: 0; height: 70px; pointer-events: none;
          background: linear-gradient(180deg, transparent, rgba(255,138,61,0.07), transparent);
          animation: tmScan 5.5s linear infinite; }
        .tm-board-head, .tm-board-foot { display: flex; justify-content: space-between; align-items: center; gap: 12px;
          font-family: 'JetBrains Mono', monospace; font-size: 10.5px; letter-spacing: 1.6px; text-transform: uppercase; color: ${ON_NAVY}; }
        .tm-board-head { padding: 4px 6px 16px; }
        .tm-board-foot { padding: 16px 6px 2px; text-transform: none; letter-spacing: .3px; font-size: 11.5px; }
        .tm-board-cols, .tm-board-row { display: grid; grid-template-columns: auto auto 1fr; gap: 14px; align-items: center; }
        .tm-board-cols { font-family: 'JetBrains Mono', monospace; font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase;
          color: rgba(255,255,255,0.4); padding: 0 8px 10px; border-bottom: 1px solid ${LINE_NAVY}; }
        .tm-board-cols span:nth-child(1) { width: calc(var(--name-len) * var(--cell)); }
        .tm-board-cols span:nth-child(2) { width: calc(3 * var(--cell)); }
        .tm-board-row { padding: 9px 8px; border-bottom: 1px solid rgba(255,255,255,0.05); position: relative; }
        .tm-row-priced { background: linear-gradient(90deg, rgba(210,78,12,0.12), transparent 60%); }
        .tm-row-priced::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 8px; width: 2px; background: ${ORANGE}; border-radius: 2px; }
        .tm-flap { display: inline-flex; gap: 2px; font-family: 'JetBrains Mono', monospace; font-weight: 700; }
        .tm-cell { display: inline-flex; align-items: center; justify-content: center;
          width: calc(var(--cell) - 2px); height: calc(var(--cell) * 1.38); font-size: calc(var(--cell) * 0.66);
          border-radius: 3px; position: relative;
          background: linear-gradient(180deg, #17304a 0 49.5%, #0f2337 50.5% 100%);
          box-shadow: inset 0 -1px 0 rgba(0,0,0,0.4); animation: tmFlap .16s ease-out; }
        .tm-cell::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: rgba(0,0,0,0.55); }
        .tm-cell-empty { background: linear-gradient(180deg, rgba(23,48,74,0.45) 0 49.5%, rgba(15,35,55,0.45) 50.5% 100%); }
        .tm-dot { width: 7px; height: 7px; border-radius: 50%; background: ${ORANGE}; display: inline-block; flex-shrink: 0;
          box-shadow: 0 0 0 3px rgba(210,78,12,0.25); animation: tmPulse 1.4s ease-in-out infinite; }

        .tm-stats { display: flex; align-items: flex-end; gap: clamp(28px, 4.5vw, 72px); margin-top: clamp(28px, 5vh, 56px);
          padding-top: 22px; border-top: 1px solid ${LINE_NAVY}; flex-wrap: wrap; }
        .tm-live { margin-left: auto; display: inline-flex; align-items: center; gap: 8px;
          font-family: 'JetBrains Mono', monospace; font-size: 11px; letter-spacing: .4px; color: ${ON_NAVY}; }

        /* ── Ticker ── */
        .tm-ticker { background: ${ORANGE}; color: #fff; overflow: hidden; padding: 15px 0;
          font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: .4px; }
        .tm-ticker-track { display: inline-flex; animation: tmTicker 60s linear infinite; }
        .tm-ticker:hover .tm-ticker-track { animation-play-state: paused; }

        /* ── Steps ── */
        .tm-track { height: 3px; border-radius: 3px; background: rgba(11,27,43,0.08); margin-bottom: 22px; overflow: hidden; }
        .tm-track span { display: block; height: 100%; background: linear-gradient(90deg, ${ORANGE}, #ff8a3d);
          border-radius: 3px; transition: width .25s linear; box-shadow: 0 0 12px rgba(210,78,12,0.5); }
        .tm-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .tm-step { background: ${WHITE}; border: 1px solid ${LINE}; border-radius: 18px; padding: clamp(26px, 3vw, 36px); }

        /* ── Band, chips, globe, two columns ── */
        .tm-band { position: relative; overflow: hidden; background: ${NAVY}; min-height: min(78vh, 720px);
          display: flex; align-items: center; padding: clamp(90px, 11vw, 140px) 24px; }
        .tm-band-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; will-change: transform; }
        .tm-families { display: flex; gap: 8px; flex-wrap: wrap; }
        .tm-chip { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 100px;
          font-size: 13.5px; font-weight: 500; white-space: nowrap; transition: transform .3s ${EASE}; }
        .tm-chip:hover { transform: translateY(-2px); }
        .tm-globe-grid { display: grid; grid-template-columns: 1fr 1.2fr; gap: clamp(32px, 5vw, 72px); align-items: center; }
        .tm-two { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(36px, 5vw, 80px); align-items: center; }

        /* ── Lots ── */
        .tm-tabs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; margin-bottom: 36px; }
        .tm-tabs::-webkit-scrollbar { display: none; }
        .tm-lot-grid { display: grid; gap: 22px; grid-template-columns: repeat(4, 1fr); }
        .tm-new { font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase;
          padding: 5px 9px; border-radius: 100px; background: ${ORANGE}; color: #fff; box-shadow: 0 4px 14px rgba(210,78,12,0.4);
          animation: tmPop .5s ${EASE}; }

        /* ── Auctions ── */
        .tm-count { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: clamp(32px, 4vw, 52px);
          line-height: 1; color: ${AMBER}; font-variant-numeric: tabular-nums; }
        .tm-count-tick { animation: tmTick .4s ${EASE}; }
        .tm-count-sep { color: rgba(255,255,255,0.25); }

        /* ── Voices ── */
        .tm-quote { margin: 0; background: ${PAPER}; border: 1px solid ${LINE}; border-radius: 18px; padding: 30px; }
        .tm-partners { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: clamp(28px, 5vw, 64px); }
        .tm-partners img { height: 36px; width: auto; filter: grayscale(1); opacity: .6; transition: all .3s ease; }
        .tm-partners img:hover { filter: none; opacity: 1; }

        /* ── Verify, CTA ── */
        .tm-receipt { max-width: 1240px; margin: 0 auto; display: grid; grid-template-columns: 1.2fr 1fr; gap: clamp(32px, 5vw, 72px);
          align-items: center; background: ${WHITE}; border: 1.5px dashed rgba(11,27,43,0.22); border-radius: 22px;
          padding: clamp(28px, 4.5vw, 60px); }
        .tm-input:focus { border-color: ${ORANGE} !important; box-shadow: 0 0 0 4px rgba(210,78,12,0.12); }
        .tm-cta-solid, .tm-cta-ghost { font-family: 'Inter', sans-serif; display: inline-flex; align-items: center; gap: 10px;
          padding: 15px 26px; border-radius: 10px; font-size: 14px; font-weight: 600; text-decoration: none; white-space: nowrap;
          transition: all .3s ${EASE}; }
        .tm-cta-solid { background: ${NAVY}; color: #fff; }
        .tm-cta-solid:hover { background: #000; transform: translateY(-2px); }
        .tm-cta-ghost { border: 1px solid rgba(255,255,255,0.5); color: #fff; }
        .tm-cta-ghost:hover { background: rgba(255,255,255,0.12); }

        /* ── Keyframes ── */
        @keyframes tmFlap { from { transform: rotateX(-80deg); opacity: .4; } to { transform: none; opacity: 1; } }
        @keyframes tmPulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
        @keyframes tmTicker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @keyframes tmPan { from { background-position: 0 0, 0 0; } to { background-position: 56px 56px, 56px 56px; } }
        @keyframes tmDrift { from { transform: translate(0, 0) scale(1); } to { transform: translate(-120px, 80px) scale(1.15); } }
        @keyframes tmDraw { 0% { stroke-dashoffset: 1; } 55%, 80% { stroke-dashoffset: 0; opacity: 1; } 100% { stroke-dashoffset: 0; opacity: 0; } }
        @keyframes tmFill { 0%, 30% { opacity: 0; } 60%, 80% { opacity: 1; } 100% { opacity: 0; } }
        @keyframes tmScan { from { transform: translateY(-70px); } to { transform: translateY(520px); } }
        @keyframes tmPop { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes tmTick { from { transform: translateY(-8px); opacity: .3; } to { transform: none; opacity: 1; } }

        /* ── Responsive ── */
        @media (max-width: 1020px) {
          .tm-hero-grid, .tm-two, .tm-receipt, .tm-globe-grid { grid-template-columns: minmax(0, 1fr); }
          .tm-globe-box { max-width: 560px; margin: 0 auto; }
          .tm-lot-grid { grid-template-columns: repeat(2, 1fr); }
          .tm-title-line { white-space: normal; }
          .tm-hero-title { font-size: clamp(38px, 7vw, 60px); }
          .tm-hero { min-height: 0; }
          .tm-hero-grid { flex: none; }
          .tm-board-tilt { transform: none !important; }
          .tm-network { mask-image: none; -webkit-mask-image: none; opacity: .6; }
        }
        @media (max-width: 760px) {
          .tm-steps { grid-template-columns: 1fr; }
          .tm-track { display: none; }
          .tm-board { --cell: min(19px, calc((100cqw - 56px) / (var(--name-len) + 9))); padding: 14px 10px; }
          .tm-board-cols, .tm-board-row { gap: 8px; }
          .tm-live { margin-left: 0; width: 100%; }
        }
        @media (max-width: 520px) {
          .tm-lot-grid { grid-template-columns: 1fr; }
                  }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
          .tm-ticker-track, .tm-scan { animation: none; }
          .tm-curve-line { animation: none; stroke-dashoffset: 0; }
          .tm-curve-fill { animation: none; opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default TumeLanding;

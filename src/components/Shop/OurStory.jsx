import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../brand';
import {
  BG, INK, BROWN, GREEN, GREEN_HOVER, BORDER, MUTED, FAINT,
  sans, serif, mono, EASE,
} from './storefront';
import { PHOTOS, FullBleed, Credit } from './StoryPhotos';
import { MapPin, Scale, BadgeCheck, QrCode as QrIcon, Gavel, Check, ArrowRight, ScanLine } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { IS_TUME, TradeNetwork, usePolling } from './live';
import { QrCode } from '../Receipt/VerifyExtras';

import { accent } from './storefront';
// =============================================================================
//  src/components/Shop/OurStory.jsx — Our story, as a magazine article
//
//  Pure typography: a masthead, a standfirst, long-form chapters, one large
//  pull quote, a strip of key facts and a closing call. No images, no
//  drawings, and nothing pulled from the catalogue, so the page reads the
//  same whatever products are online.
//
//  The text says only what the platform already states elsewhere (mapping,
//  2020 canopy check, EUDR, warehouses, receipts, auctions). No names, dates
//  or figures are invented. Edit ARTICLE below to change the words.
// =============================================================================

const ARTICLE = BRAND.key === '2tume'
  ? {
      headline: ['Every lot', 'deserves a record.'],
      standfirst: 'Why we built an exchange where farm lots are stored, graded and sold in the open, and what that changes for the people who grow them and the people who buy them.',
      chapters: [
        {
          title: 'A harvest that disappears',
          body: [
            'For most farmers, a harvest leaves the farm and vanishes into a chain of middlemen. The weight is estimated at the roadside. The quality is argued over in a language of rumours. The price is decided far away, by people who never saw the lot.',
            'Nothing about this is anyone’s fault in particular. It is what happens when a harvest has no record: whoever holds the information holds the price.',
          ],
        },
        {
          title: 'A home, a grade and a receipt',
          body: [
            'We give every lot an address. It starts on a mapped farm, and its coordinates travel with it. It is weighed and sampled in a certified warehouse, stored under seal, and graded on what can be measured (moisture, defects, size) rather than on what can be claimed.',
            'Then it is issued a warehouse receipt. The receipt carries its own QR code, so anyone, anywhere, can check that the goods exist, where they are kept, and who holds them.',
          ],
        },
        {
          title: 'Sold in the open',
          body: [
            'A lot with a record can be sold to anyone who can read it. In our shop, at a fixed price. At auction, when a lot is good enough to earn more than the going rate.',
            'Either way, the price is set in public, against a record both sides can see. The difference goes back to the farm that grew it.',
          ],
        },
        {
          title: 'What it means for you',
          body: [
            'If you buy, you know what you are getting before you pay for it: where it grew, how it was graded, where it is stored. If you grow, your harvest finally speaks for itself.',
          ],
        },
      ],
      quoteAfter: 1,
      quote: 'When a lot has a record, the buyer stops guessing and the farmer knows what the harvest is worth.',
      facts: [
        ['One receipt', 'for every lot in the warehouse'],
        ['A QR code', 'on every receipt, open to anyone'],
        ['Two ways', 'to sell: fixed price or auction'],
      ],
      closing: ['Every lot on the exchange', 'carries its record.'],
      band: ['Mapped', 'Weighed', 'Graded', 'Receipted', 'Sold in the open'],
    }
  : {
      headline: ['Before it was a harvest,', 'it was a forest.'],
      standfirst: 'Why we built a shop where every coffee, every cocoa bean and every crop comes with proof of the land it grew on, and why that proof is worth paying for.',
      chapters: [
        {
          title: 'A cup with no past',
          body: [
            'Most of what we drink and eat arrives without a past. Somewhere between the farm and the shelf, a lot is mixed with others, its origin dissolves, and no one can say where it really came from, or what growing it cost the forest next door.',
            'Coffee and cocoa are among the leading drivers of imported deforestation. Across steep hillsides and forest-edge farmland, cash crops have long eaten into standing forest, hectare by hectare, usually with no record proving it either way.',
          ],
        },
        {
          title: 'The rule that changed the question',
          body: [
            'The EU Deforestation Regulation changed what a buyer is allowed not to know. It now asks, for every lot entering the European market, for geolocated and verifiable proof that the land it grew on was not cleared after 2020.',
            'We chose to apply that standard where it matters most: not at the port, but at the plot.',
          ],
        },
        {
          title: 'What we do, plot by plot',
          body: [
            'Before the first harvest, each farm is mapped point by point. Satellite imagery of the plot is compared with the 2020 tree-cover baseline; if forest was lost after that date, the lot does not enter the shop.',
            'At harvest, quality, weight and date are recorded as the lot leaves the farm, by the people who grew it. A due-diligence statement is filed. The lot travels; its record stays on file, and it is what stands behind the stamp on every product page.',
          ],
        },
        {
          title: 'What it means for you',
          body: [
            'When you buy from us, you are not buying a promise. You are buying a lot whose origin can be checked, from a farmer who can finally prove what they protected, and be paid for it.',
            'That proof has a cost. It is why our lots are worth more than an ordinary bag, and why the rarest of them go to auction.',
          ],
        },
      ],
      quoteAfter: 1,
      quote: 'A farmer who protects their forest should be able to prove it, and be paid for it.',
      facts: [
        ['100%', 'of lots geolocated before harvest'],
        ['2020', 'the forest baseline every plot is checked against'],
        ['0 ha', 'of forest lost on verified plots'],
      ],
      closing: ['Every lot in the shop', 'carries this story.'],
      band: ['Mapped', 'Checked from space', 'Logged at harvest', 'Filed', 'Kept on record'],
    };

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

// 2tume: grotesk titles, no italics. Nkusu keeps its serif italics.
const ITALIC = IS_TUME ? 'normal' : 'italic';
const AMBER = '#ffb072';
const NAVY = '#0b1b2b';
const PAPER_BG = '#f4f2ed';
const STEEL_TONE = '#5b7a99';

// Photos: 2tume shows the whole market (warehouse, grains, nuts, cocoa,
// oilseeds); Nkusu keeps its coffee and forest story.
const PEXELS = (src, alt, credit = '') => ({ src, alt, credit, source: 'Pexels' });
const STORY_PHOTOS = IS_TUME
  ? {
      opening: PEXELS('/story/2tume/market.jpg', 'Open sacks of grains, pulses and spices at a market'),
      pairA: [PEXELS('/story/2tume/maize.jpg', 'Maize cobs drying on the ground'),
        PEXELS('/story/2tume/cocoa.jpg', 'Cocoa beans drying in the sun', 'Loannes Marc')],
      pairACaptions: ['Maize, drying in the sun.', 'Cocoa beans, a few hills away.'],
      wide: PEXELS('/story/2tume/warehouse.jpg', 'Stacked jute sacks in a warehouse, each with its lot number', 'Christian Dala'),
      wideCaption: 'Stored under seal. Every sack has a number.',
      pairB: [PEXELS('/story/2tume/cashew.jpg', 'Raw cashew kernels', 'Nikita Belokhonov'),
        PEXELS('/story/2tume/sesame.jpg', 'A bowl of sesame seeds')],
      pairBCaptions: ['Graded on what can be measured.', 'Sold to anyone who can read the record.'],
    }
  : {
      opening: PHOTOS.hillside,
      pairA: [PHOTOS.cherries, PHOTOS.cocoa],
      pairACaptions: ['Coffee cherries, ripening on the branch.', 'Cocoa pods, a few hills away.'],
      wide: PHOTOS.hands,
      wideCaption: 'Picked by hand, one cherry at a time.',
      pairB: [PHOTOS.bucket, PHOTOS.drying],
      pairBCaptions: ['The day’s harvest.', 'Dried slowly, on raised beds.'],
    };

// ── 2tume: the life of a lot (sticky, scroll-driven) ─────────────────────────
const JOURNEY = [
  { icon: MapPin, title: 'Mapped', body: 'The farm is mapped. Its coordinates travel with every lot it produces.', field: ['Origin', 'Farm mapped'] },
  { icon: Scale, title: 'Weighed', body: 'At the warehouse gate the lot is weighed and sampled, in front of the depositor.', field: ['Weight', 'Recorded at the gate'] },
  { icon: BadgeCheck, title: 'Graded', body: 'Moisture, defects, size: measured, not claimed. The grade follows from the numbers.', field: ['Grade', 'Assigned from measurements'] },
  { icon: QrIcon, title: 'Receipted', body: 'A warehouse receipt is issued, with its own QR code that anyone can check.', field: ['Receipt', 'Issued, with QR code'] },
  { icon: Gavel, title: 'Sold in the open', body: 'Fixed price in the shop, or at auction. The record goes with the lot.', field: ['Market', 'Listed in the open'] },
];

const LotJourney = () => {
  const ref = useRef(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let frame;
    const update = () => {
      const node = ref.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      setP(Math.max(0, Math.min(1, -r.top / Math.max(r.height - window.innerHeight, 1))));
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  const active = Math.min(JOURNEY.length - 1, Math.floor(p * JOURNEY.length * 0.999));

  return (
    <section ref={ref} className="os-journey" style={{ height: `${JOURNEY.length * 50 + 40}vh`, position: 'relative', margin: '40px 0' }}>
      <div className="os-journey-sticky">
        <div className="os-journey-grid">
          <div>
            <div style={{ ...mono, fontSize: 11, letterSpacing: 2.6, textTransform: 'uppercase', color: GREEN, marginBottom: 14 }}>The life of a lot</div>
            <h2 style={{ ...serif, fontSize: 'clamp(28px, 3vw, 40px)', lineHeight: 1.05, fontWeight: 600, letterSpacing: '-0.025em', color: INK, margin: '0 0 28px' }}>
              Five steps, <span style={{ color: GREEN }}>one record.</span>
            </h2>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, position: 'relative' }}>
              <span aria-hidden="true" className="os-rail"><span style={{ height: `${p * 100}%` }} /></span>
              {JOURNEY.map((step, i) => {
                const Icon = step.icon;
                const on = i <= active;
                const now = i === active;
                return (
                  <li key={step.title} style={{ display: 'flex', alignItems: 'flex-start', gap: 16, padding: '0 0 18px' }}>
                    {/* Only the current step is solid; done steps are a pale tint, upcoming ones a thin outline */}
                    <span style={{ width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      position: 'relative', zIndex: 1, transition: `all .5s ${EASE}`,
                      background: now ? GREEN : on ? 'rgba(210,78,12,0.08)' : PAPER_BG,
                      color: now ? '#fff' : on ? GREEN : FAINT,
                      border: `1px solid ${now ? GREEN : on ? 'rgba(210,78,12,0.18)' : BORDER}` }}>
                      <Icon size={16} strokeWidth={1.8} />
                    </span>
                    <span style={{ paddingTop: 6 }}>
                      <span style={{ ...sans, fontSize: 15.5, fontWeight: now ? 600 : 500, color: on ? INK : FAINT, display: 'block', lineHeight: 1.3,
                        transition: 'color .4s ease' }}>{step.title}</span>
                      <span style={{ ...sans, fontSize: 13.5, lineHeight: 1.6, color: MUTED, display: 'block', maxHeight: now ? 70 : 0, overflow: 'hidden',
                        opacity: now ? 1 : 0, marginTop: now ? 4 : 0, maxWidth: 380, transition: `all .5s ${EASE}` }}>{step.body}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* The receipt fills in as the lot moves along */}
          <div className="os-receipt" aria-hidden="true">
            <div className="os-receipt-head">
              <span>Warehouse receipt</span>
              <span style={{ color: active >= 3 ? GREEN : FAINT, transition: 'color .4s ease' }}>{active >= 3 ? 'Issued' : 'In progress'}</span>
            </div>
            {JOURNEY.map((step, i) => (
              <div key={step.title} className="os-receipt-row" style={{ opacity: i <= active ? 1 : 0.35 }}>
                <span style={{ ...mono, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: FAINT }}>{step.field[0]}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...sans, fontSize: 13.5, color: i <= active ? INK : FAINT }}>
                  {i <= active ? step.field[1] : 'Pending'}
                  <span className="os-check" style={{ transform: i <= active ? 'scale(1)' : 'scale(0)',
                    color: i === active ? GREEN : STEEL_TONE, borderColor: i === active ? 'rgba(210,78,12,0.35)' : 'rgba(11,27,43,0.15)' }}>
                    <Check size={10} strokeWidth={2.5} />
                  </span>
                </span>
              </div>
            ))}
            <div className="os-receipt-qr" style={{ opacity: active >= 3 ? 1 : 0, transform: active >= 3 ? 'none' : 'scale(.85)' }}>
              <QrCode value={`${window.location.origin}/verify`} size={76} label="Receipt QR code" />
              <div>
                <div style={{ ...sans, fontSize: 13, fontWeight: 600, color: INK }}>Scan to verify</div>
                <div style={{ ...sans, fontSize: 12.5, color: MUTED, marginTop: 2, lineHeight: 1.5 }}>Opens the live record in the register.</div>
                <Link to="/verify" style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 12.5, fontWeight: 600, color: GREEN, textDecoration: 'none' }}>
                  <ScanLine size={14} /> Verify a receipt
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── 2tume: today on the exchange (live numbers, nothing invented) ────────────
const LiveCount = ({ value, play }) => {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!play) return undefined;
    let frame; const t0 = performance.now();
    const step = (now) => { const t = Math.min(1, (now - t0) / 1400); setN(Math.round(value * (1 - Math.pow(1 - t, 3)))); if (t < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, play]);
  return <>{n}</>;
};

const LiveToday = () => {
  const [ref, seen] = useSeen(0.3);
  const [data, setData] = useState(null);
  usePolling(async () => {
    const [prod, cats] = await Promise.allSettled([
      axiosInstance.get('/api/ecommerce/products'), axiosInstance.get('/api/ecommerce/categories'),
    ]);
    const lots = prod.status === 'fulfilled' && Array.isArray(prod.value.data) ? prod.value.data : [];
    const categories = cats.status === 'fulfilled' && Array.isArray(cats.value.data) ? cats.value.data : [];
    setData({
      lots: lots.length,
      commodities: categories.filter(c => lots.some(l => String(l.category_id) === String(c.id))).length,
      origins: new Set(lots.map(l => l.origin_country).filter(Boolean)).size,
    });
  }, 60000);
  const items = data ? [
    [data.lots, data.lots === 1 ? 'lot on the market' : 'lots on the market'],
    [data.commodities, data.commodities === 1 ? 'commodity listed' : 'commodities listed'],
    [data.origins, data.origins === 1 ? 'country of origin' : 'countries of origin'],
  ] : [];
  return (
    <section ref={ref} className="os-live" style={{ display: data ? 'block' : 'none' }}>
      <TradeNetwork className="live-network os-live-network" density={0.6} />
      <div style={{ position: 'relative', maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9, ...mono, fontSize: 11, letterSpacing: 2.4, textTransform: 'uppercase', color: AMBER, marginBottom: 26 }}>
          <span className="live-dot" aria-hidden="true" /> Today on {BRAND.name}
        </div>
        <div className="os-facts" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 28 }}>
          {items.map(([value, label]) => (
            <div key={label} style={{ borderTop: '1px solid rgba(255,255,255,0.18)', paddingTop: 20 }}>
              <div style={{ ...serif, fontSize: 'clamp(46px, 5.4vw, 74px)', fontWeight: 600, letterSpacing: '-0.03em', lineHeight: 1, color: '#fff' }}>
                <LiveCount value={value} play={seen} />
              </div>
              <div style={{ ...sans, fontSize: 14.5, color: 'rgba(255,255,255,0.7)', marginTop: 10 }}>{label}</div>
            </div>
          ))}
        </div>
        <Link to="/shop" className="os-live-link">See what is on the market <ArrowRight size={16} /></Link>
      </div>
    </section>
  );
};

const readingMinutes = () => {
  const words = [ARTICLE.standfirst, ...ARTICLE.chapters.flatMap(c => c.body), ARTICLE.quote].join(' ').split(/\s+/).length;
  return Math.max(1, Math.round(words / 220));
};

const useSeen = (threshold = 0.2) => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(node);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen];
};

const Reveal = ({ children, delay = 0, style }) => {
  const [ref, seen] = useSeen(0.15);
  return (
    <div ref={ref} style={{ ...style, opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(20px)',
      transition: `opacity 1s ${EASE} ${delay}ms, transform 1s ${EASE} ${delay}ms` }}>
      {children}
    </div>
  );
};

/** A thin green line at the top of the page that fills as you read. */
const ReadingProgress = ({ target }) => {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let frame;
    const update = () => {
      const node = target.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setPct(Math.max(0, Math.min(1, -r.top / Math.max(total, 1))));
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); };
  }, [target]);
  return (
    <div aria-hidden="true" style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 3, zIndex: 60, pointerEvents: 'none' }}>
      <div style={{ height: '100%', width: `${pct * 100}%`, background: GREEN, transition: 'width .1s linear' }} />
    </div>
  );
};

/** 0 → 1 while an element travels from `start` to `end` (fractions of the viewport height). */
const useElementProgress = (start = 0.9, end = 0.35) => {
  const ref = useRef(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let frame;
    const update = () => {
      const node = ref.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      const vh = window.innerHeight;
      const from = vh * start;              // element top reaches this line → 0
      const to = vh * end - r.height;       // element bottom reaches this line → 1
      setP(Math.max(0, Math.min(1, (from - r.top) / Math.max(from - to, 1))));
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, [start, end]);
  return [ref, p];
};

/** A paragraph whose words light up one by one as you read down the page. */
const ScrollWords = ({ text, className, style }) => {
  const [ref, p] = useElementProgress(0.88, 0.5);
  const words = text.split(' ');
  const lit = p * (words.length + 4);
  return (
    <p ref={ref} className={className} style={style}>
      {words.map((w, i) => (
        <span key={i} style={{ opacity: Math.max(0.16, Math.min(1, lit - i)), transition: 'opacity .25s linear' }}>
          {w}{i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
};

/** "100%" counts from 0, "2020" rolls up from 1990, "0 ha" stays — text-only values are left alone. */
const CountValue = ({ value, play }) => {
  const m = String(value).match(/^(\d+)(.*)$/);
  const target = m ? Number(m[1]) : null;
  const from = target != null && target > 1000 ? target - 30 : 0;
  const [n, setN] = useState(from);
  useEffect(() => {
    if (!play || target == null) return undefined;
    let frame;
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 1600);
      setN(Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [play, target, from]);
  if (target == null) return <>{value}</>;
  return <>{n}{m[2]}</>;
};

/** A band of key words that slides sideways as you scroll. */
const KeywordBand = () => {
  const [ref, p] = useElementProgress(1, 0);
  const items = [...ARTICLE.band, ...ARTICLE.band, ...ARTICLE.band];
  return (
    <div ref={ref} aria-hidden="true" style={{ overflow: 'hidden', margin: '110px 0 30px', padding: '22px 0',
      borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}` }}>
      <div style={{ display: 'flex', gap: 48, width: 'max-content', transform: `translateX(${-p * 40}%)`, willChange: 'transform' }}>
        {items.map((w, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 48, whiteSpace: 'nowrap',
            ...serif, fontSize: 'clamp(30px, 4vw, 52px)', fontStyle: i % 2 && !IS_TUME ? 'italic' : 'normal', fontWeight: IS_TUME ? 600 : 400, color: i % 2 ? GREEN : INK }}>
            {w}<span style={{ fontSize: 20, color: BROWN }}>✦</span>
          </span>
        ))}
      </div>
    </div>
  );
};

/** Chapter index on the left margin, following the reader. Desktop only. */
const ChapterIndex = ({ active }) => (
  <nav aria-label="Chapters" className="os-index" style={{ position: 'fixed', left: 'clamp(16px, 3vw, 44px)', top: '50%',
    transform: 'translateY(-50%)', zIndex: 5, display: 'flex', flexDirection: 'column', gap: 14 }}>
    {ARTICLE.chapters.map((c, i) => {
      const on = i === active;
      return (
        <a key={c.title} href={`#chapter-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
          <span style={IS_TUME
            ? { width: on ? 10 : 6, height: on ? 10 : 6, borderRadius: '50%', background: on ? GREEN : 'rgba(11,27,43,0.25)',
                boxShadow: on ? '0 0 0 4px rgba(210,78,12,0.18)' : 'none', transition: `all .5s ${EASE}` }
            : { width: on ? 28 : 12, height: 1.5, background: on ? GREEN : 'rgba(43,30,21,0.25)', transition: `all .5s ${EASE}` }} />
          <span style={{ ...mono, fontSize: 10.5, letterSpacing: 1.5, color: on ? GREEN : FAINT, transition: 'color .4s ease' }}>
            {ROMAN[i]}
          </span>
          <span style={{ ...sans, fontSize: 12, color: INK, opacity: on ? 1 : 0, transform: on ? 'none' : 'translateX(-6px)',
            transition: `all .5s ${EASE}`, whiteSpace: 'nowrap' }}>
            {c.title}
          </span>
        </a>
      );
    })}
  </nav>
);

/** Two photos side by side, at different heights, drifting at different speeds. */
const PhotoPair = ({ left, right, captions = [] }) => {
  const [ref, p] = useElementProgress(1, 0);
  const tile = (photo, i) => (
    <figure key={photo.src} style={{ margin: 0, marginTop: i === 1 ? 'clamp(40px, 8vw, 120px)' : 0 }}>
      <div style={{ position: 'relative', aspectRatio: i === 0 ? '4 / 5' : '4 / 3', borderRadius: 18, overflow: 'hidden' }}>
        <img src={photo.src} alt={photo.alt} loading="lazy"
          style={{ position: 'absolute', left: 0, top: '-8%', width: '100%', height: '116%', objectFit: 'cover',
            transform: `translateY(${(p - 0.5) * (i === 0 ? -8 : 8)}%)`, willChange: 'transform' }} />
      </div>
      {captions[i] && (
        <figcaption style={{ ...serif, fontStyle: ITALIC, fontSize: 19, color: MUTED, marginTop: 14 }}>{captions[i]}</figcaption>
      )}
      <Credit photo={photo} style={{ marginTop: 4 }} />
    </figure>
  );
  return (
    <Reveal>
      <div ref={ref} className="os-pair" style={{ maxWidth: 1080, margin: '96px auto', padding: '0 24px', display: 'grid',
        gridTemplateColumns: '1fr 1.25fr', gap: 'clamp(16px, 3vw, 36px)', alignItems: 'start' }}>
        {tile(left, 0)}
        {tile(right, 1)}
      </div>
    </Reveal>
  );
};

// ── Masthead ─────────────────────────────────────────────────────────────────
const Masthead = () => {
  if (IS_TUME) return <TumeMasthead />;
  return <ClassicMasthead />;
};

/** 2tume: a night-navy opening with the live trade network. */
const TumeMasthead = () => {
  const [play, setPlay] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPlay(true), 120); return () => clearTimeout(t); }, []);
  const last = ARTICLE.headline.length - 1;
  return (
    <header className="os-tume-mast">
      <div aria-hidden="true" className="os-grid" />
      <TradeNetwork className="live-network os-mast-network" density={0.8} />
      <div aria-hidden="true" className="os-glow" />
      <div style={{ position: 'relative', maxWidth: 1100, margin: '0 auto', textAlign: 'center' }}>
        <div style={{ ...mono, fontSize: 11, letterSpacing: 2.8, textTransform: 'uppercase', color: AMBER, marginBottom: 26,
          opacity: play ? 1 : 0, transition: 'opacity 1s ease .1s' }}>
          Our story
        </div>
        <h1 style={{ ...serif, fontSize: 'clamp(46px, 7.4vw, 108px)', lineHeight: 0.98, fontWeight: 700, letterSpacing: '-0.04em', color: '#fff', margin: 0 }}>
          {ARTICLE.headline.map((line, i) => (
            <span key={line} style={{ display: 'block', overflow: 'hidden', paddingBottom: '0.06em' }}>
              <span style={{ display: 'block', transform: play ? 'none' : 'translateY(105%)', transition: `transform 1.2s ${EASE} ${0.2 + i * 0.16}s`,
                color: i === last ? AMBER : '#fff' }}>{line}</span>
            </span>
          ))}
        </h1>
        <div style={{ opacity: play ? 1 : 0, transform: play ? 'none' : 'translateY(10px)', transition: `all 1s ${EASE} .7s` }}>
          <p style={{ ...sans, fontSize: 'clamp(17px, 1.6vw, 21px)', lineHeight: 1.65, color: 'rgba(255,255,255,0.75)', maxWidth: 720, margin: '32px auto 0' }}>
            {ARTICLE.standfirst}
          </p>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, marginTop: 32, ...sans, fontSize: 13, color: 'rgba(255,255,255,0.55)',
          opacity: play ? 1 : 0, transition: 'opacity 1s ease 1s' }}>
          <span>By the {BRAND.name} team</span>
          <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'rgba(255,255,255,0.4)' }} />
          <span>{readingMinutes()} min read</span>
        </div>
        <div className="os-steps-strip" style={{ opacity: play ? 1 : 0, transition: 'opacity 1s ease 1.2s' }} aria-hidden="true">
          {ARTICLE.band.map((w, i) => (
            <React.Fragment key={w}>
              <span>{w}</span>
              {i < ARTICLE.band.length - 1 && <span className="os-strip-link"><span style={{ animationDelay: `${i * 0.5}s` }} /></span>}
            </React.Fragment>
          ))}
        </div>
      </div>
    </header>
  );
};

const ClassicMasthead = () => {
  const [play, setPlay] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPlay(true), 120); return () => clearTimeout(t); }, []);
  const last = ARTICLE.headline.length - 1;

  return (
    <header style={{ padding: 'clamp(64px, 10vw, 140px) 24px clamp(48px, 7vw, 88px)', textAlign: 'center' }}>
      <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color: BROWN, marginBottom: 28,
        opacity: play ? 1 : 0, transition: 'opacity 1s ease .1s' }}>
        Our story
      </div>
      <h1 style={{ ...serif, fontSize: 'clamp(48px, 8vw, 116px)', lineHeight: 0.96, color: INK, fontWeight: 500, margin: '0 auto', maxWidth: 1100 }}>
        {ARTICLE.headline.map((line, i) => (
          <span key={line} style={{ display: 'block', overflow: 'hidden', paddingBottom: '0.05em' }}>
            <span style={{ display: 'block', transform: play ? 'none' : 'translateY(105%)',
              transition: `transform 1.2s ${EASE} ${0.2 + i * 0.16}s`,
              fontStyle: i === last ? 'italic' : 'normal', color: i === last ? GREEN : INK }}>
              {line}
            </span>
          </span>
        ))}
      </h1>
      <div style={{ opacity: play ? 1 : 0, transform: play ? 'none' : 'translateY(10px)', transition: `all 1s ${EASE} .7s` }}>
        <ScrollWords text={ARTICLE.standfirst}
          style={{ ...serif, fontSize: 'clamp(21px, 2.2vw, 27px)', lineHeight: 1.5, color: INK, maxWidth: 720, margin: '36px auto 0' }} />
      </div>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, marginTop: 36, ...sans, fontSize: 13, color: FAINT,
        opacity: play ? 1 : 0, transition: 'opacity 1s ease 1s' }}>
        <span>By the {BRAND.name} team</span>
        <span style={{ width: 4, height: 4, borderRadius: '50%', background: FAINT }} />
        <span>{readingMinutes()} min read</span>
      </div>
    </header>
  );
};

// ── Body ─────────────────────────────────────────────────────────────────────
const Chapter = ({ chapter, index, onActive }) => {
  const [ref, p] = useElementProgress(0.6, 0.4);
  useEffect(() => { if (p > 0 && p < 1) onActive(index); }, [p, index, onActive]);

  return (
    <section ref={ref} id={`chapter-${index}`} style={{ position: 'relative', margin: '0 auto', maxWidth: 720, padding: '0 24px',
      scrollMarginTop: 90 }}>
      {/* The chapter number, huge and faint, drifting behind the title */}
      <span aria-hidden="true" style={{ position: 'absolute', right: -40, top: 20, ...serif, fontStyle: ITALIC, fontSize: 'clamp(160px, 20vw, 280px)',
        lineHeight: 1, color: accent(0.06), transform: `translateY(${(0.5 - p) * 80}px)`, pointerEvents: 'none', userSelect: 'none' }}>
        {ROMAN[index]}
      </span>

      <Reveal>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, margin: '72px 0 22px' }}>
          <span style={{ ...mono, fontSize: 12, color: BROWN }}>Chapter {ROMAN[index]}</span>
          <span style={{ flex: 1, height: 1, background: BORDER, transformOrigin: 'left',
            transform: `scaleX(${Math.min(1, p * 3)})` }} />
        </div>
        <h2 style={{ position: 'relative', ...serif, fontSize: 'clamp(32px, 3.6vw, 46px)', lineHeight: 1.05, color: INK, fontWeight: 500, margin: '0 0 26px' }}>
          {chapter.title}
        </h2>
      </Reveal>

      {chapter.body.map((text, i) => (
        <ScrollWords key={i} text={text} className={index === 0 && i === 0 ? 'os-dropcap' : ''}
          style={{ position: 'relative', ...serif, fontSize: 'clamp(20px, 1.9vw, 23px)', lineHeight: 1.7, color: INK, margin: '0 0 24px' }} />
      ))}
    </section>
  );
};

const PullQuote = () => {
  const [ref, seen] = useSeen(0.4);
  const words = ARTICLE.quote.split(' ');
  return (
    <figure ref={ref} style={{ maxWidth: 1000, margin: '96px auto', padding: '56px 24px', textAlign: 'center',
      borderTop: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}` }}>
      <blockquote style={{ ...serif, fontStyle: ITALIC, fontWeight: IS_TUME ? 600 : 400, letterSpacing: IS_TUME ? '-0.02em' : 0,
        fontSize: 'clamp(32px, 4.4vw, 58px)', lineHeight: 1.18, color: GREEN, margin: 0 }}>
        {words.map((w, i) => (
          <span key={i} style={{ display: 'inline-block', opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(14px)',
            filter: seen ? 'none' : 'blur(4px)', transition: `all .8s ${EASE} ${i * 70}ms` }}>
            {i === 0 ? '“' : ''}{w}{i === words.length - 1 ? '”' : ''}&nbsp;
          </span>
        ))}
      </blockquote>
    </figure>
  );
};

const Facts = () => {
  const [ref, seen] = useSeen(0.35);
  return (
  <section ref={ref} style={{ maxWidth: 1000, margin: '110px auto 0', padding: '0 24px' }}>
    <div className="os-facts" style={{ display: 'grid', gridTemplateColumns: `repeat(${ARTICLE.facts.length}, 1fr)`, gap: 28 }}>
      {ARTICLE.facts.map(([value, label], i) => (
        <Reveal key={label} delay={i * 110}>
          <div style={{ borderTop: `2px solid ${i === 0 ? GREEN : BORDER}`, paddingTop: 22 }}>
            <div style={{ ...serif, fontSize: 'clamp(44px, 5vw, 68px)', lineHeight: 1, color: i === 0 ? GREEN : INK }}>
              <CountValue value={value} play={seen} />
            </div>
            <div style={{ ...sans, fontSize: 14.5, lineHeight: 1.6, color: MUTED, marginTop: 12 }}>{label}</div>
          </div>
        </Reveal>
      ))}
    </div>
  </section>
  );
};

const Closing = () => (
  <section style={{ padding: 'clamp(110px, 13vw, 170px) 24px clamp(90px, 11vw, 140px)', textAlign: 'center' }}>
    <Reveal>
      <div style={{ ...serif, fontSize: 28, color: BROWN, marginBottom: 30 }}>❧</div>
      <h2 style={{ ...serif, fontSize: 'clamp(40px, 5.6vw, 78px)', lineHeight: 1, color: INK, fontWeight: 500, margin: '0 0 36px' }}>
        {ARTICLE.closing[0]} <em style={{ color: GREEN, fontStyle: ITALIC }}>{ARTICLE.closing[1]}</em>
      </h2>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/shop" className="os-solid" style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '15px 28px',
          borderRadius: 100, background: GREEN, color: '#fff', fontSize: 14.5, fontWeight: 600, textDecoration: 'none' }}>
          Browse the shop →
        </Link>
        <Link to="/auctions" className="os-ghost" style={{ ...sans, display: 'inline-flex', alignItems: 'center', padding: '15px 28px',
          borderRadius: 100, border: `1px solid ${BORDER}`, color: INK, fontSize: 14.5, fontWeight: 600, textDecoration: 'none' }}>
          See the auctions
        </Link>
        {IS_TUME && (
          <Link to="/verify" className="os-ghost" style={{ ...sans, display: 'inline-flex', alignItems: 'center', padding: '15px 28px',
            borderRadius: 100, border: `1px solid ${BORDER}`, color: INK, fontSize: 14.5, fontWeight: 600, textDecoration: 'none' }}>
            Verify a receipt
          </Link>
        )}
      </div>
    </Reveal>
  </section>
);

// ── 2tume styles ─────────────────────────────────────────────────────────────
const OS_TUME_CSS = `
  .os-tume-mast { position: relative; overflow: hidden; background: ${NAVY}; padding: clamp(80px, 11vw, 150px) 24px clamp(64px, 8vw, 110px); }
  .os-grid { position: absolute; inset: 0; pointer-events: none; opacity: .45;
    background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
    background-size: 56px 56px; animation: osPan 40s linear infinite;
    mask-image: radial-gradient(ellipse 80% 80% at 50% 40%, #000 30%, transparent 80%);
    -webkit-mask-image: radial-gradient(ellipse 80% 80% at 50% 40%, #000 30%, transparent 80%); }
  .os-mast-network { mask-image: radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0.25), #000 80%);
    -webkit-mask-image: radial-gradient(ellipse 70% 70% at 50% 50%, rgba(0,0,0,0.25), #000 80%); }
  .os-glow { position: absolute; width: 720px; height: 720px; left: 50%; top: -360px; margin-left: -360px; border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, rgba(210,78,12,0.32), transparent 65%); filter: blur(24px); animation: liveDrift 14s ease-in-out infinite alternate; }
  .os-steps-strip { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 12px; margin-top: 46px;
    font-family: 'JetBrains Mono', monospace; font-size: 11.5px; letter-spacing: 1.6px; text-transform: uppercase; color: rgba(255,255,255,0.8); }
  .os-strip-link { position: relative; width: 44px; height: 1px; background: rgba(255,255,255,0.22); overflow: hidden; }
  .os-strip-link span { position: absolute; top: -1px; left: -12px; width: 12px; height: 3px; border-radius: 2px; background: #ff8a3d;
    box-shadow: 0 0 8px #ff8a3d; animation: osRun 2.5s linear infinite; }

  .os-journey-sticky { position: sticky; top: 80px; height: calc(100vh - 100px); display: flex; align-items: center; padding: 0 24px; }
  .os-journey-grid { max-width: 1080px; width: 100%; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.95fr);
    gap: clamp(32px, 6vw, 90px); align-items: center; }
  .os-rail { position: absolute; left: 16.5px; top: 10px; bottom: 28px; width: 1px; background: rgba(11,27,43,0.1); }
  .os-rail span { position: absolute; left: 0; top: 0; width: 100%; background: ${GREEN}; opacity: .55; transition: height .15s linear; }
  .os-receipt { background: #fff; border: 1px solid ${BORDER}; border-radius: 18px; padding: 22px 24px; box-shadow: 0 12px 32px rgba(11,27,43,0.05); }
  .os-receipt-head { display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 11px; letter-spacing: 1.6px;
    text-transform: uppercase; color: ${MUTED}; padding-bottom: 14px; margin-bottom: 6px; border-bottom: 1.5px dashed ${BORDER}; }
  .os-receipt-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(11,27,43,0.05);
    transition: opacity .5s ${EASE}; }
  .os-check { width: 16px; height: 16px; border-radius: 50%; border: 1px solid; display: inline-flex; align-items: center; justify-content: center;
    transition: transform .4s ${EASE}, color .4s ease, border-color .4s ease; }
  .os-receipt-qr { display: flex; gap: 16px; align-items: center; margin-top: 14px; padding-top: 16px;
    transition: opacity .6s ${EASE}, transform .6s ${EASE}; }

  .os-live { position: relative; overflow: hidden; background: ${NAVY}; padding: clamp(70px, 9vw, 110px) 24px; margin-top: 110px; }
  .os-live-network { opacity: .8; }
  .os-live-link { display: inline-flex; align-items: center; gap: 8px; margin-top: 40px; font-family: 'Inter', sans-serif; font-size: 14.5px; font-weight: 600;
    color: ${AMBER}; text-decoration: none; transition: gap .3s ${EASE}; }
  .os-live-link:hover { gap: 12px; }

  @keyframes osPan { from { background-position: 0 0, 0 0; } to { background-position: 56px 56px, 56px 56px; } }
  @keyframes osRun { from { left: -12px; } to { left: 44px; } }
  @media (max-width: 860px) {
    .os-journey { height: auto !important; }
    .os-journey-sticky { position: static; height: auto; padding: 40px 24px; }
    .os-journey-grid { grid-template-columns: 1fr; }
    .os-strip-link { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .os-grid, .os-glow, .os-strip-link span { animation: none; } }
`;

// ── Page ─────────────────────────────────────────────────────────────────────
const OurStory = () => {
  const articleRef = useRef(null);
  const [active, setActive] = useState(0);
  const onActive = useCallback((i) => setActive(i), []);

  return (
    <div style={{ background: BG }}>
      {!IS_TUME && <ReadingProgress target={articleRef} />}
      <ChapterIndex active={active} />
      <article ref={articleRef}>
        <Masthead />
        <FullBleed photo={STORY_PHOTOS.opening} caption={IS_TUME ? 'Every lot starts somewhere real.' : 'It always starts on a hillside.'} />
        {ARTICLE.chapters.map((chapter, i) => (
          <React.Fragment key={chapter.title}>
            <Chapter chapter={chapter} index={i} onActive={onActive} />
            {i === 0 && (
              <PhotoPair left={STORY_PHOTOS.pairA[0]} right={STORY_PHOTOS.pairA[1]} captions={STORY_PHOTOS.pairACaptions} />
            )}
            {i === ARTICLE.quoteAfter && <PullQuote />}
            {i === ARTICLE.quoteAfter && IS_TUME && <LotJourney />}
            {i === 2 && <FullBleed photo={STORY_PHOTOS.wide} caption={STORY_PHOTOS.wideCaption} height="78vh" />}
            {i === 3 && <KeywordBand />}
          </React.Fragment>
        ))}
        <PhotoPair left={STORY_PHOTOS.pairB[0]} right={STORY_PHOTOS.pairB[1]} captions={STORY_PHOTOS.pairBCaptions} />
        <Facts />
        {IS_TUME && <LiveToday />}
        <Closing />
      </article>

      <style>{`
        .os-dropcap::first-letter { float: left; font-size: 4.2em; line-height: .8; padding: .08em .12em 0 0; color: ${GREEN}; font-style: ${ITALIC}; }
        .os-solid { transition: background .3s ease, transform .3s ${EASE}; }
        .os-solid:hover { background: ${GREEN_HOVER} !important; transform: translateY(-2px); }
        .os-ghost { transition: background .3s ease; }
        .os-ghost:hover { background: rgba(43,30,21,0.04); }
        @media (max-width: 1240px) { .os-index { display: none !important; } }
        ${IS_TUME ? OS_TUME_CSS : ''}
        @media (max-width: 760px) {
          .os-facts { grid-template-columns: 1fr !important; }
          .os-pair { grid-template-columns: 1fr !important; }
          .os-pair figure { margin-top: 0 !important; }
        }
      `}</style>
    </div>
  );
};

export default OurStory;

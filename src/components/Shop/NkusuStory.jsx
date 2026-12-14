import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BG, INK, BROWN, GREEN, GREEN_HOVER, BORDER, MUTED, SAND,
  sans, serif, mono, EASE,
} from './storefront';
import { PHOTOS, Credit } from './StoryPhotos';

// =============================================================================
//  src/components/Shop/NkusuStory.jsx — Our story, Nkusu only (/shop/ourstory)
//
//  2tume tells its story as a magazine article (OurStory.jsx). Nkusu shows it
//  instead: the journey of one lot, from a mapped plot to a cup. While the
//  visitor scrolls the five steps, the drawing on the right builds up: the
//  plot outline, the satellite check against 2020, the harvest record, the
//  filed statement, the product page.
//
//  Only what the platform already states (mapping, 2020 baseline, EUDR due
//  diligence, records). No names, dates or figures are invented.
// =============================================================================

const STEPS = [
  {
    key: 'mapped', label: 'Mapped',
    title: 'Mapped, point by point',
    text: 'Before the first harvest, the farm is walked and mapped point by point. Its outline, not just a pin on a map, is what the rest of the record hangs on.',
  },
  {
    key: 'checked', label: 'Checked from space',
    title: 'Checked from space',
    text: 'Satellite imagery of the plot is compared with the 2020 tree-cover baseline. If forest was lost after that date, the lot does not enter the shop.',
  },
  {
    key: 'logged', label: 'Logged at harvest',
    title: 'Logged at harvest',
    text: 'Weight, quality and date are recorded as the lot leaves the farm, by the people who grew it.',
  },
  {
    key: 'filed', label: 'Filed',
    title: 'Filed, and kept on record',
    text: 'A due-diligence statement is filed, as the EU Deforestation Regulation asks. The lot travels; its record stays on file.',
  },
  {
    key: 'cup', label: 'In your cup',
    title: 'In your cup, with its past',
    text: 'That record is what stands behind the stamp on every product page. You are not buying a promise: you are buying a lot whose origin can be checked.',
  },
];

const WHY = [
  {
    title: 'A cup with no past',
    text: 'Most of what we drink and eat arrives without a past. Somewhere between the farm and the shelf, lots are mixed, origins dissolve, and no one can say what growing them cost the forest next door.',
  },
  {
    title: 'The rule that changed the question',
    text: 'The EU Deforestation Regulation asks, for every lot entering Europe, for geolocated proof that its land was not cleared after 2020. We apply that standard where it matters most: not at the port, but at the plot.',
  },
];

const PEOPLE = [
  [PHOTOS.hands, 'Picked by hand, one cherry at a time.'],
  [PHOTOS.bucket, 'The day’s harvest.'],
  [PHOTOS.drying, 'Dried slowly, on raised beds.'],
  [PHOTOS.cherries, 'Coffee cherries, ripening on the branch.'],
  [PHOTOS.cocoa, 'Cocoa pods, a few hills away.'],
];

const FACTS = [
  ['100%', 'of lots geolocated before harvest'],
  ['2020', 'the forest baseline every plot is checked against'],
  ['0 ha', 'of forest lost on verified plots'],
];

// ── Helpers ──────────────────────────────────────────────────────────────────
const useSeen = (threshold = 0.3) => {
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
  const [ref, seen] = useSeen(0.2);
  return (
    <div ref={ref} style={{ opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(22px)',
      transition: `opacity 1s ${EASE} ${delay}ms, transform 1s ${EASE} ${delay}ms`, ...style }}>
      {children}
    </div>
  );
};

const Eyebrow = ({ children, color = BROWN }) => (
  <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color, marginBottom: 18 }}>{children}</div>
);

// ── The drawing that builds up with the steps ────────────────────────────────
// One plot outline, reused by every layer.
const PLOT = 'M112 128 L196 96 L282 118 L304 196 L268 268 L176 288 L118 240 L96 178 Z';
const POINTS = [[112, 128], [196, 96], [282, 118], [304, 196], [268, 268], [176, 288], [118, 240], [96, 178]];
// Satellite "pixels" inside the plot's bounding box; the ones outside are dimmed by the clip.
const PIXELS = Array.from({ length: 11 * 10 }, (_, i) => [92 + (i % 11) * 20, 92 + Math.floor(i / 11) * 20, (i * 37) % 5]);
const PIXEL_GREENS = ['#2f5d3a', '#3b6e45', '#4c7d52', '#2a5433', '#5a8a5c'];

const Stage = ({ step }) => {
  const on = (i) => step >= i;            // layer already reached
  const now = (i) => step === i;          // layer being explained right now
  const fade = (visible, delay = 0) => ({ opacity: visible ? 1 : 0, transition: `opacity .8s ${EASE} ${delay}ms` });
  // The drawing exists several times on the page (one per step on phones): each copy needs its own ids,
  // or the browser uses the first, hidden one and the satellite grid is no longer cut to the plot.
  const uid = useId().replace(/:/g, '');
  const clip = `ns-plot-${uid}`, scan = `ns-scan-${uid}`;
  // Step 5 puts the product in front: the harvest record and the statement step back.
  const record = (i) => on(i) && step < 4;

  return (
    <div className="ns-stage" role="img"
      aria-label={`Illustration: ${STEPS.slice(0, step + 1).map(s => s.label).join(', ')}`}>
      <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden="true">
        <defs>
          <clipPath id={clip}><path d={PLOT} /></clipPath>
          <linearGradient id={scan} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity=".55" />
          </linearGradient>
        </defs>

        {/* Hillside contour lines: the land before any record */}
        {[0, 1, 2, 3, 4, 5, 6].map(i => (
          <path key={i} d={`M-20 ${70 + i * 46} C 90 ${40 + i * 46}, 180 ${110 + i * 46}, 420 ${60 + i * 46}`}
            fill="none" stroke={BROWN} strokeOpacity=".13" strokeWidth="1" />
        ))}

        {/* 2 · satellite pixels, clipped to the plot */}
        <g clipPath={`url(#${clip})`} style={fade(on(1))}>
          {PIXELS.map(([x, y, c], i) => (
            <rect key={i} x={x} y={y} width="19" height="19" fill={PIXEL_GREENS[c]} />
          ))}
          {now(1) && <rect className="ns-scanline" x="80" y="80" width="240" height="40" fill={`url(#${scan})`} />}
        </g>

        {/* 1 · the outline, drawn, then its GPS points */}
        <path d={PLOT} pathLength="1" fill={on(1) ? 'none' : 'rgba(47,93,58,0.07)'} stroke={GREEN} strokeWidth="2.5"
          strokeLinejoin="round" strokeDasharray="1" style={{ strokeDashoffset: on(0) ? 0 : 1, transition: `stroke-dashoffset 1.8s ${EASE}, fill .6s ease` }} />
        {POINTS.map(([x, y], i) => (
          <g key={i} style={fade(on(0), 300 + i * 140)}>
            <circle cx={x} cy={y} r="9" fill={GREEN} fillOpacity=".15" />
            <circle cx={x} cy={y} r="4" fill="#fff" stroke={GREEN} strokeWidth="2" />
          </g>
        ))}
        <g style={fade(now(0), 1400)}>
          <rect x="110" y="318" width="180" height="26" rx="13" fill="#fff" stroke={BORDER} />
          <text x="200" y="335" textAnchor="middle" fontSize="10" fill={INK} fontFamily="JetBrains Mono, monospace" letterSpacing=".6">
            8 GPS POINTS · 1 PLOT
          </text>
        </g>

        {/* 2 · 2020 versus today, and the verdict */}
        <g style={fade(now(1), 500)}>
          <rect x="20" y="22" width="92" height="24" rx="12" fill="#fff" stroke={BORDER} />
          <text x="66" y="38" textAnchor="middle" fontSize="10" fill={MUTED} fontFamily="JetBrains Mono, monospace">2020 BASELINE</text>
          <rect x="288" y="22" width="92" height="24" rx="12" fill="#fff" stroke={BORDER} />
          <text x="334" y="38" textAnchor="middle" fontSize="10" fill={MUTED} fontFamily="JetBrains Mono, monospace">TODAY</text>
          <path d="M114 34 H286" stroke={BROWN} strokeOpacity=".35" strokeDasharray="3 5" />
          <rect x="102" y="318" width="196" height="28" rx="14" fill={GREEN} />
          <text x="200" y="336" textAnchor="middle" fontSize="11" fill="#fff" fontFamily="Epilogue, sans-serif" fontWeight="600">
            ✓ No forest lost after 2020
          </text>
        </g>
      </svg>

      {/* 3 · harvest record, 4 · filed statement, 5 · product page: HTML cards over the drawing */}
      <div className="ns-card ns-card-harvest" style={{ ...fade(record(2)), transform: record(2) ? 'none' : 'translateY(18px)' }}>
        <div className="ns-card-head">Harvest record</div>
        {['Farm and plot', 'Weight', 'Quality', 'Harvest date', 'Recorded by the grower'].map((row, i) => (
          <div key={row} className="ns-row" style={fade(on(2), 200 + i * 160)}>
            <span>{row}</span><span style={{ color: GREEN }}>✓</span>
          </div>
        ))}
      </div>

      <div className="ns-card ns-card-filed" style={{ ...fade(record(3)), transform: record(3) ? 'rotate(-2deg)' : 'rotate(-2deg) translateY(18px)' }}>
        <div className="ns-card-head">Due-diligence statement</div>
        <div className="ns-lines"><span /><span /><span style={{ width: '60%' }} /></div>
        <div className="ns-stamp" style={{ transform: on(3) ? 'rotate(-12deg) scale(1)' : 'rotate(-12deg) scale(1.6)', opacity: on(3) ? 1 : 0 }}>
          Filed · EUDR
        </div>
      </div>

      <div className="ns-card ns-card-cup" style={{ ...fade(on(4)), transform: on(4) ? 'none' : 'translateY(18px)' }}>
        <img src={PHOTOS.cherries.src} alt="" />
        <div style={{ padding: '12px 14px' }}>
          <div style={{ ...mono, fontSize: 9.5, letterSpacing: 1.6, color: BROWN, textTransform: 'uppercase' }}>Single origin</div>
          <div style={{ ...serif, fontSize: 19, color: INK, lineHeight: 1.1, margin: '4px 0 8px' }}>Your next bag</div>
          <span className="ns-pill">Traced to its plot</span>
        </div>
      </div>
    </div>
  );
};

// ── Sections ─────────────────────────────────────────────────────────────────
const Hero = () => {
  const [play, setPlay] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPlay(true), 120); return () => clearTimeout(t); }, []);
  const show = (d) => ({ opacity: play ? 1 : 0, transform: play ? 'none' : 'translateY(16px)', transition: `all 1.1s ${EASE} ${d}s` });
  return (
    <header className="ns-hero">
      <img src={PHOTOS.hillside.src} alt={PHOTOS.hillside.alt} className="ns-hero-img" />
      <div className="ns-hero-shade" aria-hidden="true" />
      <div style={{ position: 'relative', maxWidth: 1180, margin: '0 auto', padding: '0 24px', width: '100%' }}>
        <div style={show(0.1)}><Eyebrow color="#e2c79a">Our story</Eyebrow></div>
        <h1 style={{ ...serif, fontSize: 'clamp(46px, 7.4vw, 104px)', lineHeight: 0.98, fontWeight: 500, color: '#fff', margin: 0, maxWidth: 900 }}>
          <span style={{ display: 'block', ...show(0.25) }}>Before it was a harvest,</span>
          <span style={{ display: 'block', fontStyle: 'italic', color: '#cfe3c4', ...show(0.4) }}>it was a forest.</span>
        </h1>
        <p style={{ ...sans, fontSize: 'clamp(16px, 1.5vw, 19px)', lineHeight: 1.65, color: 'rgba(255,255,255,0.82)', maxWidth: 620, margin: '28px 0 0', ...show(0.6) }}>
          Every coffee and cocoa lot in our shop comes with proof of the land it grew on. Follow one, from a mapped plot to your cup.
        </p>
        <a href="#journey" className="ns-hero-cue" style={show(0.8)}>
          Follow a lot <span aria-hidden="true">↓</span>
        </a>
      </div>
      <Credit photo={PHOTOS.hillside} light style={{ position: 'absolute', right: 20, bottom: 14 }} />
    </header>
  );
};

const Why = () => (
  <section style={{ maxWidth: 1180, margin: '0 auto', padding: 'clamp(80px, 10vw, 130px) 24px clamp(40px, 6vw, 70px)' }}>
    <div className="ns-why">
      {WHY.map((w, i) => (
        <Reveal key={w.title} delay={i * 120}>
          <div style={{ ...mono, fontSize: 12, color: BROWN, marginBottom: 14 }}>{String(i + 1).padStart(2, '0')}</div>
          <h2 style={{ ...serif, fontSize: 'clamp(30px, 3.2vw, 42px)', lineHeight: 1.08, color: INK, fontWeight: 500, margin: '0 0 18px' }}>{w.title}</h2>
          <p style={{ ...sans, fontSize: 16.5, lineHeight: 1.75, color: MUTED, margin: 0 }}>{w.text}</p>
        </Reveal>
      ))}
    </div>
  </section>
);

const Journey = () => {
  const [step, setStep] = useState(0);
  const refs = useRef([]);
  // The active step is the one whose middle is closest to the middle of the screen.
  useEffect(() => {
    let frame;
    const update = () => {
      const mid = window.innerHeight / 2;
      let best = 0, bestDist = Infinity;
      refs.current.forEach((n, i) => {
        if (!n) return;
        const r = n.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestDist) { best = i; bestDist = d; }
      });
      setStep(best);
    };
    const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);

  return (
    <section id="journey" style={{ scrollMarginTop: 70 }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '40px 24px 0' }}>
        <Eyebrow>The journey of one lot</Eyebrow>
        <h2 style={{ ...serif, fontSize: 'clamp(36px, 4.6vw, 62px)', lineHeight: 1.02, color: INK, fontWeight: 500, margin: 0, maxWidth: 760 }}>
          Five steps between a hillside <em style={{ color: GREEN }}>and your cup.</em>
        </h2>
      </div>

      <div className="ns-journey">
        <div className="ns-steps">
          {STEPS.map((s, i) => (
            <div key={s.key} ref={n => { refs.current[i] = n; }} data-step={i} className="ns-step"
              style={{ opacity: step === i ? 1 : 0.35 }}>
              {/* On small screens the drawing sits with each step instead of beside them. */}
              <div className="ns-stage-inline"><Stage step={i} /></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                <span className="ns-num" style={{ background: step >= i ? GREEN : 'transparent', color: step >= i ? '#fff' : GREEN }}>{i + 1}</span>
                <span style={{ ...mono, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: BROWN }}>{s.label}</span>
              </div>
              <h3 style={{ ...serif, fontSize: 'clamp(28px, 2.8vw, 38px)', lineHeight: 1.08, color: INK, fontWeight: 500, margin: '0 0 14px' }}>{s.title}</h3>
              <p style={{ ...sans, fontSize: 17, lineHeight: 1.75, color: MUTED, margin: 0, maxWidth: 460 }}>{s.text}</p>
            </div>
          ))}
        </div>
        <div className="ns-sticky">
          <Stage step={step} />
          <div className="ns-dots" aria-hidden="true">
            {STEPS.map((s, i) => <span key={s.key} style={{ background: step >= i ? GREEN : BORDER, width: step === i ? 26 : 8 }} />)}
          </div>
        </div>
      </div>
    </section>
  );
};

const People = () => (
  <section style={{ padding: 'clamp(70px, 9vw, 120px) 0 0' }}>
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: '0 24px 34px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap' }}>
      <div>
        <Eyebrow>Behind every record</Eyebrow>
        <h2 style={{ ...serif, fontSize: 'clamp(34px, 4vw, 54px)', lineHeight: 1.04, color: INK, fontWeight: 500, margin: 0 }}>
          The people <em style={{ color: GREEN }}>who grew it.</em>
        </h2>
      </div>
      <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.7, color: MUTED, margin: 0, maxWidth: 420 }}>
        A farmer who protects their forest should be able to prove it, and be paid for it. That proof is why our lots are worth more than an ordinary bag.
      </p>
    </div>
    <div className="ns-people">
      {PEOPLE.map(([photo, caption], i) => (
        <Reveal key={photo.src} delay={i * 90}>
          <figure style={{ margin: 0 }}>
            <div className="ns-people-img"><img src={photo.src} alt={photo.alt} loading="lazy" /></div>
            <figcaption style={{ ...serif, fontStyle: 'italic', fontSize: 18, color: INK, marginTop: 12 }}>{caption}</figcaption>
            <Credit photo={photo} style={{ marginTop: 4 }} />
          </figure>
        </Reveal>
      ))}
    </div>
  </section>
);

const Facts = () => (
  <section style={{ maxWidth: 1180, margin: '0 auto', padding: 'clamp(90px, 11vw, 140px) 24px 0' }}>
    <div className="ns-facts">
      {FACTS.map(([value, label], i) => (
        <Reveal key={label} delay={i * 110}>
          <div style={{ borderTop: `2px solid ${i === 0 ? GREEN : BORDER}`, paddingTop: 22 }}>
            <div style={{ ...serif, fontSize: 'clamp(46px, 5vw, 70px)', lineHeight: 1, color: i === 0 ? GREEN : INK }}>{value}</div>
            <div style={{ ...sans, fontSize: 14.5, lineHeight: 1.6, color: MUTED, marginTop: 12 }}>{label}</div>
          </div>
        </Reveal>
      ))}
    </div>
  </section>
);

const Closing = () => (
  <section style={{ padding: 'clamp(100px, 12vw, 160px) 24px clamp(90px, 11vw, 140px)', textAlign: 'center' }}>
    <Reveal>
      <h2 style={{ ...serif, fontSize: 'clamp(40px, 5.6vw, 76px)', lineHeight: 1, color: INK, fontWeight: 500, margin: '0 0 18px' }}>
        Every lot in the shop <em style={{ color: GREEN }}>carries this record.</em>
      </h2>
      <p style={{ ...sans, fontSize: 16, color: MUTED, margin: '0 auto 36px', maxWidth: 520, lineHeight: 1.7 }}>
        Open any product page: the plot, the check and the record are there.
      </p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/shop" className="ns-solid">Browse the shop →</Link>
        <Link to="/auctions" className="ns-ghost">See the auctions</Link>
        <Link to="/wholesale" className="ns-ghost">Buying for a business?</Link>
      </div>
    </Reveal>
  </section>
);

// ── Page ─────────────────────────────────────────────────────────────────────
const NkusuStory = () => (
  <div style={{ background: BG }}>
    <Hero />
    <Why />
    <Journey />
    <People />
    <Facts />
    <Closing />
    <style>{`
      .ns-hero { position: relative; min-height: min(88vh, 820px); display: flex; align-items: flex-end; overflow: hidden;
        padding: 140px 0 clamp(60px, 9vh, 100px); }
      .ns-hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: nsSettle 2.4s ${EASE} both; }
      .ns-hero-shade { position: absolute; inset: 0;
        background: linear-gradient(180deg, rgba(18,28,20,0.25) 0%, rgba(18,28,20,0.15) 35%, rgba(18,28,20,0.78) 100%); }
      .ns-hero-cue { display: inline-flex; gap: 10px; align-items: center; margin-top: 36px; padding: 13px 24px; border-radius: 100px;
        background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.35); color: #fff; text-decoration: none;
        font-family: 'Epilogue', sans-serif; font-size: 14px; font-weight: 600; backdrop-filter: blur(6px); }
      .ns-hero-cue:hover { background: rgba(255,255,255,0.24); }
      .ns-hero-cue span { display: inline-block; animation: nsBob 1.8s ease-in-out infinite; }

      .ns-why { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(32px, 6vw, 90px); }

      .ns-journey { max-width: 1180px; margin: 0 auto; padding: 0 24px; display: grid;
        grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr); gap: clamp(32px, 6vw, 90px); }
      .ns-step { min-height: 78vh; display: flex; flex-direction: column; justify-content: center; transition: opacity .6s ${EASE}; }
      .ns-step:first-child { min-height: 70vh; }
      .ns-num { width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid ${GREEN}; display: inline-flex; align-items: center;
        justify-content: center; font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 500; transition: all .5s ${EASE}; }
      .ns-sticky { position: sticky; top: 90px; height: calc(100vh - 120px); max-height: 640px; align-self: start;
        display: flex; flex-direction: column; justify-content: center; margin-top: 8vh; }
      .ns-stage { position: relative; width: 100%; aspect-ratio: 1 / 1; max-height: 560px; border-radius: 28px; overflow: hidden;
        background: radial-gradient(ellipse 80% 70% at 50% 40%, #fffdf8 0%, ${SAND} 100%); border: 1px solid ${BORDER}; }
      .ns-stage-inline { display: none; }
      .ns-dots { display: flex; gap: 6px; justify-content: center; margin-top: 18px; }
      .ns-dots span { height: 8px; border-radius: 4px; transition: all .5s ${EASE}; }
      .ns-scanline { animation: nsScan 2.4s linear infinite; }

      .ns-card { position: absolute; background: #fff; border: 1px solid ${BORDER}; border-radius: 16px;
        box-shadow: 0 18px 40px rgba(43,30,21,0.12); transition: opacity .8s ${EASE}, transform .8s ${EASE}; }
      .ns-card-head { font-family: 'JetBrains Mono', monospace; font-size: 9.5px; letter-spacing: 1.6px; text-transform: uppercase;
        color: ${MUTED}; padding-bottom: 8px; margin-bottom: 4px; border-bottom: 1.5px dashed ${BORDER}; }
      .ns-card-harvest { right: 5%; bottom: 6%; width: 46%; padding: 14px 16px; }
      .ns-row { display: flex; justify-content: space-between; font-family: 'Epilogue', sans-serif; font-size: 12.5px; color: ${INK};
        padding: 6px 0; border-bottom: 1px solid rgba(43,30,21,0.05); }
      .ns-card-filed { left: 5%; top: 7%; width: 40%; padding: 14px 16px 18px; }
      .ns-lines span { display: block; height: 6px; border-radius: 3px; background: rgba(43,30,21,0.08); margin-top: 9px; }
      .ns-stamp { position: absolute; right: -10px; bottom: -14px; padding: 6px 10px; border: 2px solid ${GREEN}; border-radius: 8px;
        color: ${GREEN}; background: rgba(255,255,255,0.92); font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700;
        letter-spacing: 1.4px; text-transform: uppercase; transition: transform .5s cubic-bezier(.34,1.56,.64,1) .4s, opacity .3s ease .4s; }
      .ns-card-cup { right: 6%; top: 12%; width: 42%; overflow: hidden; }
      .ns-card-cup img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
      .ns-pill { display: inline-block; font-family: 'Epilogue', sans-serif; font-size: 11px; font-weight: 600; padding: 4px 10px;
        border-radius: 100px; background: rgba(47,93,58,0.1); color: ${GREEN}; }

      .ns-people { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 18px; padding: 0 24px; max-width: 1400px; margin: 0 auto; }
      .ns-people-img { overflow: hidden; border-radius: 18px; aspect-ratio: 3 / 4; background: ${SAND}; }
      .ns-people-img img { width: 100%; height: 100%; object-fit: cover; transition: transform 1.2s ${EASE}; }
      .ns-people-img:hover img { transform: scale(1.05); }
      .ns-people > div:nth-child(even) { margin-top: 48px; }

      .ns-facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; }
      .ns-solid, .ns-ghost { display: inline-flex; align-items: center; padding: 15px 28px; border-radius: 100px; font-family: 'Epilogue', sans-serif;
        font-size: 14.5px; font-weight: 600; text-decoration: none; transition: background .3s ease, transform .3s ${EASE}; }
      .ns-solid { background: ${GREEN}; color: #fff; }
      .ns-solid:hover { background: ${GREEN_HOVER}; transform: translateY(-2px); }
      .ns-ghost { border: 1px solid ${BORDER}; color: ${INK}; }
      .ns-ghost:hover { background: rgba(43,30,21,0.04); }

      @keyframes nsSettle { from { transform: scale(1.08); } to { transform: scale(1); } }
      @keyframes nsBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(4px); } }
      @keyframes nsScan { from { transform: translateY(-40px); } to { transform: translateY(240px); } }

      @media (max-width: 900px) {
        .ns-why, .ns-facts { grid-template-columns: 1fr; }
        .ns-journey { grid-template-columns: 1fr; }
        .ns-sticky { display: none; }
        .ns-stage-inline { display: block; margin-bottom: 26px; }
        .ns-step, .ns-step:first-child { min-height: 0; padding: 40px 0; opacity: 1 !important; }
        .ns-people { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ns-people > div:nth-child(even) { margin-top: 0; }
      }
      @media (prefers-reduced-motion: reduce) {
        .ns-hero-img, .ns-hero-cue span, .ns-scanline { animation: none; }
      }
    `}</style>
  </div>
);

export default NkusuStory;

import React from 'react';
import { INK, BROWN, GREEN, BORDER, MUTED, FOREST, sans, serif, mono, EASE } from './storefront';
import { IS_TUME, RiseText, TradeNetwork, useArrived } from './live';

/**
 * The opening block of a storefront page (shop, auctions…), so every page
 * starts the same way: eyebrow, title with an accent, one short line.
 *
 *   <PageHeader eyebrow="Shop" title="Every lot," accent="traced to its plot." lede="…" aside={…} />
 *
 * Nkusu: light, serif, italic accent.
 * 2tume: a night-navy band with the live trade network, the title rising word
 *        by word and an orange accent — the same world as the landing page.
 */
const AMBER = '#ffb072';
const ON_NAVY = 'rgba(255,255,255,0.7)';

const TumeHeader = ({ eyebrow, title, accent, lede, aside, children }) => {
  const arrived = useArrived();
  const titleWords = String(title || '').split(' ').length;
  const fade = (delay) => ({
    opacity: arrived ? 1 : 0, transform: arrived ? 'none' : 'translateY(14px)',
    transition: `opacity .8s ${EASE} ${delay}ms, transform .8s ${EASE} ${delay}ms`,
  });
  return (
    <section style={{ position: 'relative', overflow: 'hidden', background: FOREST, color: '#fff',
      padding: 'clamp(64px, 9vw, 110px) 24px clamp(44px, 6vw, 72px)' }}>
      <div aria-hidden="true" className="ph-grid" />
      <TradeNetwork className="live-network ph-network" density={0.8} />
      <div aria-hidden="true" className="ph-glow" />

      <div style={{ position: 'relative', maxWidth: 1180, margin: '0 auto', display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-end', gap: 32, flexWrap: 'wrap' }}>
        <div style={{ maxWidth: 720 }}>
          {eyebrow && (
            <div style={{ ...mono, ...fade(0), fontSize: 11, fontWeight: 500, letterSpacing: 2.6, textTransform: 'uppercase',
              color: AMBER, marginBottom: 18 }}>
              {eyebrow}
            </div>
          )}
          <h1 style={{ ...serif, fontSize: 'clamp(38px, 5.2vw, 68px)', lineHeight: 1.02, fontWeight: 700,
            letterSpacing: '-0.03em', margin: 0 }}>
            <RiseText text={title} play={arrived} />
            {accent && <span style={{ color: AMBER }}><RiseText text={accent} play={arrived} startIndex={titleWords} /></span>}
          </h1>
          {lede && (
            <p style={{ ...sans, ...fade(350), fontSize: 16, lineHeight: 1.7, color: ON_NAVY, margin: '20px 0 0', maxWidth: 560 }}>{lede}</p>
          )}
          {children}
        </div>
        {aside && <div style={fade(450)}>{aside}</div>}
      </div>

      <style>{`
        .ph-grid { position: absolute; inset: 0; pointer-events: none; opacity: .45;
          background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
          background-size: 56px 56px; animation: phPan 40s linear infinite;
          mask-image: radial-gradient(ellipse 80% 90% at 70% 30%, #000 30%, transparent 80%);
          -webkit-mask-image: radial-gradient(ellipse 80% 90% at 70% 30%, #000 30%, transparent 80%); }
        .ph-network { mask-image: linear-gradient(90deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.3) 40%, #000 75%);
          -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.3) 40%, #000 75%); }
        .ph-glow { position: absolute; width: 620px; height: 620px; right: -180px; top: -300px; border-radius: 50%; pointer-events: none;
          background: radial-gradient(circle, rgba(210,78,12,0.3), transparent 65%); filter: blur(20px);
          animation: liveDrift 14s ease-in-out infinite alternate; }
        @keyframes phPan { from { background-position: 0 0, 0 0; } to { background-position: 56px 56px, 56px 56px; } }
        @media (prefers-reduced-motion: reduce) { .ph-grid, .ph-glow { animation: none; } }
      `}</style>
    </section>
  );
};

const PageHeader = (props) => {
  if (IS_TUME) return <TumeHeader {...props} />;
  const { eyebrow, title, accent, lede, aside, children } = props;
  return (
    <section style={{ padding: 'clamp(56px, 8vw, 96px) 24px clamp(36px, 5vw, 56px)', borderBottom: `1px solid ${BORDER}` }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-end', gap: 32, flexWrap: 'wrap' }}>
        <div style={{ maxWidth: 680 }}>
          {eyebrow && (
            <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color: BROWN, marginBottom: 18 }}>
              {eyebrow}
            </div>
          )}
          <h1 style={{ ...serif, fontSize: 'clamp(40px, 5.6vw, 72px)', lineHeight: 1, color: INK, fontWeight: 500, margin: 0 }}>
            {title} {accent && <em style={{ color: GREEN }}>{accent}</em>}
          </h1>
          {lede && (
            <p style={{ ...sans, fontSize: 16, lineHeight: 1.7, color: MUTED, margin: '20px 0 0', maxWidth: 540 }}>{lede}</p>
          )}
          {children}
        </div>
        {aside && <div>{aside}</div>}
      </div>
    </section>
  );
};

export default PageHeader;

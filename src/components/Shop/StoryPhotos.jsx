import { BRAND } from '../../brand';
import React, { useEffect, useRef, useState } from 'react';
import { FAINT, sans, serif, EASE } from './storefront';

// =============================================================================
//  src/components/Shop/StoryPhotos.jsx — the photo library of the storefront
//
//  Photos from Unsplash (free Unsplash License), served from /public/story.
//  They illustrate the work in general; they are NOT pictures of our own
//  farms, which is why each one carries a credit. To use your own photos,
//  replace the files in /public/story (same names) and drop the credits.
//
//  Used by the landing page and Our story.
// =============================================================================

export const PHOTOS = {
  hillside: { src: '/story/hillside.jpg', alt: 'Rows of coffee in flower on a hillside, forest behind', credit: 'PROJETO CAFÉ GATO-MOURISCO' },
  valley: { src: '/story/valley.jpg', alt: 'A green valley of coffee and shade trees', credit: 'Reiseuhu' },
  cherries: { src: '/story/coffee-cherries.jpg', alt: 'Ripe coffee cherries on the branch', credit: 'Quang Nguyen Vinh' },
  cocoa: { src: '/story/cocoa-pods.jpg', alt: 'Ripe cocoa pods on a branch', credit: 'Aleksandar Popovski' },
  hands: { src: '/story/harvest-hands.jpg', alt: 'Hands picking ripe coffee cherries', credit: 'Felipe Osorio' },
  drying: { src: '/story/drying-beds.jpg', alt: 'Coffee drying on raised wooden beds', credit: 'David Maillard' },
  bucket: { src: '/story/farmer-bucket.jpg', alt: 'A bucket of freshly picked coffee cherries', credit: 'Candes J' },
};

const norm = (s) => ` ${String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')} `;

/** The photo that honestly matches a crop name, or null (never a coffee photo on sesame). */
export const photoForCrop = (name) => {
  const n = norm(name);
  if (n.includes('cocoa') || n.includes('cacao')) return PHOTOS.cocoa;
  if (n.includes('robusta')) return PHOTOS.bucket;
  if (n.includes('arabica')) return PHOTOS.hands;
  if (n.includes('coffee') || n.includes('cafe')) return PHOTOS.cherries;
  return null;
};

/** 0 → 1 while an element travels from `start` to `end` (fractions of the viewport height). */
export const useElementProgress = (start = 0.9, end = 0.35) => {
  const ref = useRef(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let frame;
    const update = () => {
      const node = ref.current;
      if (!node) return;
      const r = node.getBoundingClientRect();
      const vh = window.innerHeight;
      const from = vh * start;
      const to = vh * end - r.height;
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

export const Credit = ({ photo, style, light = false }) => (
  <div style={{ ...sans, fontSize: 11, color: light ? 'rgba(251,248,242,0.7)' : FAINT, ...style }}>
    Photo: {[photo.credit, photo.source || 'Unsplash'].filter(Boolean).join(' / ')}
  </div>
);

/** Edge-to-edge photo that slowly settles as it scrolls past (parallax + zoom out). */
export const FullBleed = ({ photo, caption, eyebrow, height = '86vh', margin = '96px 0' }) => {
  const [ref, p] = useElementProgress(1.1, -0.1);
  const shown = p > 0.25;
  return (
    <figure ref={ref} style={{ margin, position: 'relative' }}>
      <div style={{ position: 'relative', height, minHeight: 420, overflow: 'hidden' }}>
        <img src={photo.src} alt={photo.alt} loading="lazy"
          style={{ position: 'absolute', left: 0, top: '-10%', width: '100%', height: '120%', objectFit: 'cover',
            transform: `translateY(${(p - 0.5) * -12}%) scale(${1.14 - p * 0.14})`, willChange: 'transform' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0,
          background: 'linear-gradient(180deg, rgba(248,245,239,0.25) 0%, transparent 18%, transparent 62%, rgba(20,30,22,0.5) 100%)' }} />
        {caption && (
          <figcaption style={{ position: 'absolute', left: 'clamp(24px, 6vw, 96px)', bottom: 'clamp(24px, 5vh, 56px)', maxWidth: 620,
            opacity: shown ? 1 : 0, transform: shown ? 'none' : 'translateY(16px)', transition: `all 1s ${EASE}` }}>
            {eyebrow && (
              <div style={{ ...sans, fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', color: '#e2b77c', marginBottom: 12,
                fontFamily: "'JetBrains Mono', monospace" }}>
                {eyebrow}
              </div>
            )}
            <div style={{ ...serif, fontStyle: BRAND.key === '2tume' ? 'normal' : 'italic', fontWeight: BRAND.key === '2tume' ? 600 : 400,
              letterSpacing: BRAND.key === '2tume' ? '-0.02em' : 0, fontSize: 'clamp(26px, 3.2vw, 44px)', lineHeight: 1.15, color: '#fbf8f2',
              textShadow: '0 2px 18px rgba(0,0,0,0.35)' }}>
              {caption}
            </div>
          </figcaption>
        )}
        <Credit photo={photo} light style={{ position: 'absolute', right: 16, bottom: 12 }} />
      </div>
    </figure>
  );
};

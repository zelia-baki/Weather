import React from 'react';
import PlotMap, { parseLatLng, parseRing } from './PlotMap';
import {
  WHITE, INK, BROWN, GREEN, BORDER, MUTED, FAINT, GREEN_TINT,
  sans, serif, mono,
} from './storefront';

// =============================================================================
//  src/components/Shop/FromThePlot.jsx — "Meet the grower" + "See the plot"
//
//  The two things a buyer can't get from a spec sheet: who grew this lot,
//  and the piece of land it came from, seen from above.
//
//  Data used (all optional — each half hides itself when it has nothing):
//    product.farmer_name                       → grower's name
//    product.farmer_photo | traceability.farmer_photo  → portrait (if the backend adds it)
//    product.farmer_quote | traceability.farmer_quote  → a sentence in their words
//    product.harvest_year, product.altitude_m
//    traceability.farm_name, subcounty, country
//    traceability.geolocation ("lat,lng")      → the satellite view
//    traceability.polygon | boundary | geojson → the plot outline, when available
//    traceability.forest_cover_2020, tree_cover_loss, eudr_compliance_assessment
// =============================================================================

const Eyebrow = ({ children, color = BROWN }) => (
  <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color, marginBottom: 14 }}>
    {children}
  </div>
);

const initials = (name) => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

/** Long assessment strings are cut to their first clause for the chips. */
const short = (v) => String(v).split(/[.;(]/)[0].trim().slice(0, 48);

const Grower = ({ product, t, crop }) => {
  const name = product.farmer_name;
  const photo = product.farmer_photo || t.farmer_photo;
  const quote = product.farmer_quote || t.farmer_quote;
  const place = [t.subcounty, t.country || product.origin_country].filter(Boolean).join(', ');
  const facts = [
    ['Farm', t.farm_name],
    ['Region', place],
    ['Harvest', product.harvest_year],
    ['Altitude', product.altitude_m ? `${Number(product.altitude_m).toLocaleString('en-US')} m` : null],
  ].filter(([, v]) => v);

  return (
    <div style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22, padding: 'clamp(24px, 3vw, 34px)',
      display: 'flex', flexDirection: 'column' }}>
      <Eyebrow>Meet the grower</Eyebrow>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 20 }}>
        {photo ? (
          <img src={photo} alt={name || 'Grower'} style={{ width: 76, height: 76, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
        ) : (
          <span aria-hidden="true" style={{ width: 76, height: 76, borderRadius: '50%', flexShrink: 0, display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center', background: GREEN_TINT, color: GREEN, ...serif, fontSize: 30 }}>
            {name ? initials(name) : '✿'}
          </span>
        )}
        <div>
          <h3 style={{ ...serif, fontSize: 32, lineHeight: 1.05, color: INK, fontWeight: 500, margin: 0 }}>
            {name || t.farm_name || 'Our partner farm'}
          </h3>
          <div style={{ ...sans, fontSize: 13.5, color: MUTED, marginTop: 4 }}>
            {crop ? `Grows ${crop.toLowerCase()}` : 'Grower'}{place ? ` in ${place}` : ''}
          </div>
        </div>
      </div>

      {quote ? (
        <blockquote style={{ ...serif, fontStyle: 'italic', fontSize: 22, lineHeight: 1.45, color: INK, margin: '0 0 22px',
          paddingLeft: 18, borderLeft: `2px solid ${GREEN}` }}>
          “{quote}”
        </blockquote>
      ) : (
        <p style={{ ...sans, fontSize: 14.5, lineHeight: 1.7, color: MUTED, margin: '0 0 22px' }}>
          This lot comes from one identified farm, not a blend of unknown sources. Its boundary is mapped
          and its forest checked before it is allowed into the shop.
        </p>
      )}

      {facts.length > 0 && (
        <div style={{ marginTop: 'auto', borderTop: `1px solid ${BORDER}` }}>
          {facts.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '11px 0', borderBottom: `1px solid ${BORDER}` }}>
              <span style={{ ...sans, fontSize: 13, color: FAINT }}>{k}</span>
              <span style={{ ...sans, fontSize: 13, color: INK, textAlign: 'right' }}>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ThePlot = ({ t, point, ring }) => {
  const chips = [
    ['Forest cover 2020', t.forest_cover_2020],
    ['Tree cover loss', t.tree_cover_loss],
    ['EUDR', t.eudr_compliance_assessment],
  ].filter(([, v]) => v);

  return (
    <div style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22, padding: 'clamp(18px, 2.4vw, 24px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap',
        padding: '6px 6px 18px' }}>
        <div>
          <Eyebrow color={GREEN}>See the plot</Eyebrow>
          <h3 style={{ ...serif, fontSize: 28, lineHeight: 1.05, color: INK, fontWeight: 500, margin: 0 }}>
            {t.farm_name || 'Where this lot grew'}
          </h3>
        </div>
        {point && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}`} target="_blank" rel="noreferrer"
            style={{ ...sans, fontSize: 13, color: GREEN, fontWeight: 600, textDecoration: 'none' }}>
            Open in Maps ↗
          </a>
        )}
      </div>

      <PlotMap point={point} ring={ring} height={380} />

      {chips.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '16px 6px 4px' }}>
          {chips.map(([k, v]) => (
            <span key={k} style={{ ...sans, fontSize: 12, padding: '6px 12px', borderRadius: 100, background: GREEN_TINT, color: GREEN }}>
              <span style={{ opacity: 0.75 }}>{k}:</span> {short(v)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const FromThePlot = ({ product, crop }) => {
  const t = product.traceability || {};
  const point = parseLatLng(t.geolocation);
  const ring = parseRing(t.polygon || t.boundary || t.geojson);
  const hasPlot = Boolean(point || ring);
  const hasGrower = Boolean(product.farmer_name || t.farm_name);

  if (!hasPlot && !hasGrower) return null;

  return (
    <section style={{ marginTop: 72 }}>
      <div style={{ marginBottom: 28 }}>
        <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color: BROWN, marginBottom: 14 }}>
          From the plot
        </div>
        <h2 style={{ ...serif, fontSize: 'clamp(32px, 4vw, 50px)', lineHeight: 1.02, color: INK, fontWeight: 500, margin: 0 }}>
          A real farm, <em style={{ color: GREEN }}>a real place.</em>
        </h2>
      </div>
      <div className="ftp-grid" style={{ display: 'grid', gap: 20,
        gridTemplateColumns: hasPlot && hasGrower ? 'minmax(0, 1fr) minmax(0, 1.35fr)' : '1fr' }}>
        {hasGrower && <Grower product={product} t={t} crop={crop} />}
        {hasPlot && <ThePlot t={t} point={point} ring={ring} />}
      </div>
      <style>{'@media (max-width: 900px) { .ftp-grid { grid-template-columns: 1fr !important; } }'}</style>
    </section>
  );
};

export default FromThePlot;

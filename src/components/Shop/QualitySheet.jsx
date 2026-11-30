import React from 'react';
import { Link } from 'react-router-dom';
import { INK, GREEN, RUST, BORDER, MUTED, FAINT, WHITE, sans, serif, mono } from './storefront';

// =============================================================================
//  src/components/Shop/QualitySheet.jsx: grade and quality measured at reception
//
//  The same sheet on the product page and on the verified receipt: each value
//  (moisture, defects, screen size…) next to the acceptance limit of the
//  standard, so a buyer can judge the lot the way the trade does.
//
//  `quality` comes from WarehouseReceipt.quality_dict() on the server:
//    { serial, commodity, grade, grade_description, measured_at,
//      measurements: [{ name, unit, value, min, max, within }] }
// =============================================================================

const num = (v) => Number(v).toLocaleString('en-US', { maximumFractionDigits: 3 });

/** "11.8%", "71 kg/hl", "Yes" */
const withUnit = (value, unit) => {
  if (value == null || value === '') return 'n/a';
  if (typeof value !== 'number') return String(value);
  if (!unit) return num(value);
  return unit === '%' ? `${num(value)}%` : `${num(value)} ${unit}`;
};

/** "max 13%", "min 21%", "0–100%" */
const limitText = ({ min, max, unit }) => {
  if (min != null && max != null) return `${num(min)}–${withUnit(max, unit)}`;
  if (max != null) return `max ${withUnit(max, unit)}`;
  if (min != null) return `min ${withUnit(min, unit)}`;
  return '';
};

/** Thin gauge for "max" limits: how much of the allowance this lot uses. */
const Gauge = ({ value, max, within }) => {
  if (typeof value !== 'number' || max == null || max <= 0) return null;
  const pct = Math.max(2, Math.min(100, (value / max) * 100));
  return (
    <div aria-hidden="true" style={{ height: 3, borderRadius: 3, background: 'rgba(43,30,21,0.08)', marginTop: 8 }}>
      <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: within === false ? RUST : GREEN }} />
    </div>
  );
};

const QualitySheet = ({ quality, showReceiptLink = false, style }) => {
  if (!quality) return null;
  const rows = quality.measurements || [];
  const measuredOn = quality.measured_at
    ? new Date(quality.measured_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  return (
    <section style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22, padding: '26px 28px', ...style }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap',
        paddingBottom: 18, borderBottom: `1px solid ${BORDER}` }}>
        <div>
          <div style={{ ...sans, fontSize: 11.5, fontWeight: 600, letterSpacing: 1.6, textTransform: 'uppercase', color: MUTED }}>
            Quality at reception
          </div>
          <div style={{ ...serif, fontSize: 34, lineHeight: 1.05, color: INK, marginTop: 6 }}>
            {quality.grade || 'Ungraded'}
          </div>
          {quality.grade_description && (
            <div style={{ ...sans, fontSize: 13, color: MUTED, marginTop: 4, maxWidth: 460 }}>{quality.grade_description}</div>
          )}
        </div>
        <div style={{ ...sans, fontSize: 12.5, color: FAINT, textAlign: 'right', lineHeight: 1.6 }}>
          {measuredOn && <div>Measured on {measuredOn}</div>}
          {quality.serial && (showReceiptLink ? (
            <Link to={`/verify/${encodeURIComponent(quality.serial)}`}
              style={{ ...mono, fontSize: 12, color: GREEN, textDecoration: 'none' }}>
              Warehouse receipt {quality.serial} ↗
            </Link>
          ) : (
            <div style={{ ...mono, fontSize: 12 }}>Warehouse receipt {quality.serial}</div>
          ))}
        </div>
      </div>

      {rows.length ? (
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '18px 28px', margin: '20px 0 0' }}>
          {rows.map((m, i) => (
            <div key={`${m.name}-${i}`}>
              <dt style={{ ...sans, fontSize: 12.5, color: MUTED, marginBottom: 4 }}>{m.name}</dt>
              <dd style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ ...sans, fontSize: 19, fontWeight: 600, color: m.within === false ? RUST : INK }}>
                  {withUnit(m.value, m.unit)}
                </span>
                {limitText(m) && <span style={{ ...sans, fontSize: 12, color: FAINT }}>{limitText(m)}</span>}
              </dd>
              <Gauge value={m.value} max={m.min == null ? m.max : null} within={m.within} />
            </div>
          ))}
        </dl>
      ) : (
        <p style={{ ...sans, fontSize: 13.5, color: MUTED, margin: '18px 0 0' }}>
          No measurement was recorded at reception.
        </p>
      )}

      <p style={{ ...sans, fontSize: 12, color: FAINT, margin: '20px 0 0', lineHeight: 1.6 }}>
        Measured by the warehouse when the lot was deposited. Limits are the acceptance limits of the standard for this commodity.
      </p>
    </section>
  );
};

export default QualitySheet;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sans, mono, EASE } from './storefront';

import { FOREST } from './storefront';
// =============================================================================
//  src/components/Shop/PlotMap.jsx — a satellite view of one plot
//
//  No map library and no API key: satellite tiles are laid out by hand in a
//  grid (Web Mercator maths below) and the plot is drawn on top in SVG.
//  Light enough to sit on every product page.
//
//  Accepts a point ("lat,lng" as stored in Farm.geolocation) and, when the
//  backend provides one, the plot boundary (GeoJSON Polygon or [[lng,lat]…]).
// =============================================================================

const TILE = 256;
const tileUrl = (z, x, y) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const MIN_ZOOM = 5;
const MAX_ZOOM = 18;
const POINT_ZOOM = 16;
const GLOW = '#e2b77c';

/** Lat/lng → world pixel at zoom z (Web Mercator). */
const project = (lat, lng, z) => {
  const scale = TILE * 2 ** z;
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
};

/** "0.3476, 32.5825" (or an object) → { lat, lng }, or null. */
export const parseLatLng = (value) => {
  if (!value) return null;
  if (typeof value === 'object' && value.lat != null) {
    return { lat: Number(value.lat), lng: Number(value.lng ?? value.lon) };
  }
  const m = String(value).match(/(-?\d+(?:\.\d+)?)[\s,;]+(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
};

/** GeoJSON Polygon / Feature / [[lng,lat]…] → [{ lat, lng }…], or null. */
export const parseRing = (value) => {
  if (!value) return null;
  let v = value;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch { return null; }
  }
  if (v.type === 'Feature') v = v.geometry;
  if (v?.type === 'Polygon') v = v.coordinates?.[0];
  if (v?.type === 'MultiPolygon') v = v.coordinates?.[0]?.[0];
  if (!Array.isArray(v) || v.length < 3) return null;
  const ring = v.map(p => (Array.isArray(p) ? { lng: Number(p[0]), lat: Number(p[1]) } : parseLatLng(p))).filter(Boolean);
  return ring.length >= 3 ? ring : null;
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

const ZoomButton = ({ onClick, label, children, disabled }) => (
  <button type="button" onClick={onClick} aria-label={label} disabled={disabled}
    style={{ width: 34, height: 34, border: 'none', cursor: disabled ? 'default' : 'pointer', fontSize: 18,
      background: 'rgba(251,248,242,0.94)', color: disabled ? 'rgba(43,30,21,0.3)' : '#2b1e15' }}>
    {children}
  </button>
);

const PlotMap = ({ point, ring, height = 360, initialZoom, controls = true, radius = 18 }) => {
  const [boxRef, { width }] = useSize();
  const [userZoom, setUserZoom] = useState(null);

  // Centre and starting zoom: fit the boundary when there is one.
  const { center, fitZoom } = useMemo(() => {
    if (ring) {
      const lats = ring.map(p => p.lat);
      const lngs = ring.map(p => p.lng);
      const c = { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 };
      let z = MAX_ZOOM;
      for (; z > MIN_ZOOM; z--) {
        const a = project(Math.max(...lats), Math.min(...lngs), z);
        const b = project(Math.min(...lats), Math.max(...lngs), z);
        if (Math.abs(b.x - a.x) < (width || 600) * 0.6 && Math.abs(b.y - a.y) < height * 0.6) break;
      }
      return { center: c, fitZoom: z };
    }
    return { center: point, fitZoom: POINT_ZOOM };
  }, [ring, point, width, height]);

  const z = userZoom ?? initialZoom ?? fitZoom;

  const view = useMemo(() => {
    if (!center || !width) return null;
    const c = project(center.lat, center.lng, z);
    const left = c.x - width / 2;
    const top = c.y - height / 2;
    const max = 2 ** z;
    const tiles = [];
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + width) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
        if (ty < 0 || ty >= max) continue;
        const wx = ((tx % max) + max) % max;   // wrap around the date line
        tiles.push({ key: `${z}-${tx}-${ty}`, src: tileUrl(z, wx, ty), x: tx * TILE - left, y: ty * TILE - top });
      }
    }
    const toScreen = (p) => {
      const w = project(p.lat, p.lng, z);
      return { x: w.x - left, y: w.y - top };
    };
    return { tiles, toScreen };
  }, [center, width, height, z]);

  if (!center) return null;

  const pin = view && point ? view.toScreen(point) : null;
  const path = view && ring
    ? ring.map((p, i) => { const s = view.toScreen(p); return `${i ? 'L' : 'M'}${s.x.toFixed(1)},${s.y.toFixed(1)}`; }).join(' ') + ' Z'
    : null;

  return (
    <div ref={boxRef} style={{ position: 'relative', height, overflow: 'hidden', borderRadius: radius, background: FOREST }}>
      {view?.tiles.map(t => (
        <img key={t.key} src={t.src} alt="" draggable={false} loading="lazy"
          style={{ position: 'absolute', left: t.x, top: t.y, width: TILE, height: TILE, userSelect: 'none' }} />
      ))}

      {/* Soft vignette so the plot reads first */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, transparent 45%, rgba(20,30,22,0.45) 100%)' }} />

      {path && (
        <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
          <path d={path} fill="rgba(226,183,124,0.22)" stroke={GLOW} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      )}

      {pin && !path && (
        <div aria-hidden="true" style={{ position: 'absolute', left: pin.x, top: pin.y, transform: 'translate(-50%,-50%)' }}>
          <span className="pm-pulse" style={{ position: 'absolute', left: '50%', top: '50%', width: 90, height: 90,
            marginLeft: -45, marginTop: -45, borderRadius: '50%', border: `2px solid ${GLOW}` }} />
          <span style={{ display: 'block', width: 16, height: 16, borderRadius: '50%', background: GLOW,
            border: '3px solid #fbf8f2', boxShadow: '0 2px 10px rgba(0,0,0,0.4)' }} />
        </div>
      )}

      {controls && <div style={{ position: 'absolute', right: 12, bottom: 12, display: 'flex', flexDirection: 'column',
        borderRadius: 10, overflow: 'hidden', boxShadow: '0 4px 14px rgba(0,0,0,0.25)' }}>
        <ZoomButton label="Zoom in" disabled={z >= MAX_ZOOM} onClick={() => setUserZoom(Math.min(MAX_ZOOM, z + 1))}>+</ZoomButton>
        <span style={{ height: 1, background: 'rgba(43,30,21,0.12)' }} />
        <ZoomButton label="Zoom out" disabled={z <= MIN_ZOOM} onClick={() => setUserZoom(Math.max(MIN_ZOOM, z - 1))}>−</ZoomButton>
      </div>}

      <span style={{ position: 'absolute', left: 10, bottom: 8, ...sans, fontSize: 10, color: 'rgba(255,255,255,0.75)',
        textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>
        Imagery © Esri, Maxar
      </span>
      {point && controls && (
        <span style={{ position: 'absolute', left: 12, top: 12, ...mono, fontSize: 11, color: '#fbf8f2',
          padding: '5px 10px', borderRadius: 100, background: 'rgba(20,30,22,0.55)', backdropFilter: 'blur(6px)' }}>
          {point.lat.toFixed(4)}, {point.lng.toFixed(4)}
        </span>
      )}

      <style>{`
        .pm-pulse { animation: pmPulse 2.4s ${EASE} infinite; }
        @keyframes pmPulse { 0% { transform: scale(.2); opacity: 1; } 100% { transform: scale(1); opacity: 0; } }
      `}</style>
    </div>
  );
};

export default PlotMap;

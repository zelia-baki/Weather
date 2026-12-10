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

/** World pixel at zoom z → lat/lng (inverse of project). */
const unproject = (x, y, z) => {
  const scale = TILE * 2 ** z;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng };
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

/** Is { lat, lng } inside the ring [{ lat, lng }…]? (ray casting) */
export const insideRing = (pt, ring) => {
  if (!pt || !ring) return null;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]; const b = ring[j];
    if ((a.lat > pt.lat) !== (b.lat > pt.lat)
      && pt.lng < ((b.lng - a.lng) * (pt.lat - a.lat)) / (b.lat - a.lat) + a.lng) inside = !inside;
  }
  return inside;
};

/** Centre of a ring (mean of its vertices, the closing vertex counted once). */
export const ringCenter = (ring) => {
  if (!ring?.length) return null;
  const last = ring[ring.length - 1];
  const pts = ring.length > 1 && last.lat === ring[0].lat && last.lng === ring[0].lng ? ring.slice(0, -1) : ring;
  return { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length };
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

// points (optional): several numbered pins [{ lat, lng, label? }], e.g. the farms of a receipt.
// rings (optional): several boundaries at once, e.g. the plots of the farms of a receipt.
// pinInRing (optional): also show the point's pin over the boundary (e.g. a tree inside its forest).
const PlotMap = ({ point, ring, rings, points, pinInRing = false, height = 360, initialZoom, controls = true, radius = 18 }) => {
  const [boxRef, { width }] = useSize();
  const [userZoom, setUserZoom] = useState(null);
  const [userCenter, setUserCenter] = useState(null);   // after a drag
  const drag = useRef(null);
  const many = points?.length > 1 ? points : null;
  if (!point && points?.length === 1) point = points[0];
  const outlines = useMemo(() => [ring, ...(rings || [])].filter(r => r?.length >= 3), [ring, rings]);

  // Centre and starting zoom: fit the boundaries and the pins when there are some.
  const { center: fitCenter, fitZoom } = useMemo(() => {
    const all = [...outlines.flat(), ...(many || []), ...(outlines.length && pinInRing && point ? [point] : [])];
    const box = all.length > 1 ? all : null;
    if (box) {
      const lats = box.map(p => p.lat);
      const lngs = box.map(p => p.lng);
      const c = { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 };
      let z = MAX_ZOOM;
      for (; z > MIN_ZOOM; z--) {
        const a = project(Math.max(...lats), Math.min(...lngs), z);
        const b = project(Math.min(...lats), Math.max(...lngs), z);
        if (Math.abs(b.x - a.x) < (width || 600) * 0.6 && Math.abs(b.y - a.y) < height * 0.6) break;
      }
      return { center: c, fitZoom: outlines.length ? z : Math.min(z, POINT_ZOOM) };
    }
    return { center: point, fitZoom: POINT_ZOOM };
  }, [outlines, many, point, pinInRing, width, height]);

  const z = userZoom ?? initialZoom ?? fitZoom;
  const center = userCenter || fitCenter;
  const moved = userCenter != null || userZoom != null;

  // Drag to move the map, wheel / double-click to zoom (only with the controls)
  const onPointerDown = (e) => {
    if (!controls || !center || e.button > 0 || e.target.closest('button')) return;
    const c = project(center.lat, center.lng, z);
    drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, z };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    setUserCenter(unproject(d.cx - (e.clientX - d.x), d.cy - (e.clientY - d.y), d.z));
  };
  const onPointerUp = () => { drag.current = null; };
  const zoomBy = (step) => setUserZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + step)));
  useEffect(() => {
    const node = boxRef.current;
    if (!node || !controls) return undefined;
    const onWheel = (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1 : -1); };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }); // eslint-disable-line react-hooks/exhaustive-deps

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
  const paths = view ? outlines.map(r =>
    r.map((p, i) => { const s = view.toScreen(p); return `${i ? 'L' : 'M'}${s.x.toFixed(1)},${s.y.toFixed(1)}`; }).join(' ') + ' Z') : [];
  const path = paths.length > 0;

  return (
    <div ref={boxRef}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onDoubleClick={controls ? () => zoomBy(1) : undefined}
      style={{ position: 'relative', height, overflow: 'hidden', borderRadius: radius, background: FOREST,
        cursor: controls ? (drag.current ? 'grabbing' : 'grab') : undefined, touchAction: controls ? 'none' : undefined, userSelect: 'none' }}>
      {view?.tiles.map(t => (
        <img key={t.key} src={t.src} alt="" draggable={false} loading="lazy"
          style={{ position: 'absolute', left: t.x, top: t.y, width: TILE, height: TILE, userSelect: 'none' }} />
      ))}

      {/* Soft vignette so the plot reads first */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, transparent 45%, rgba(20,30,22,0.45) 100%)' }} />

      {path && (
        <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden="true">
          {paths.map((d, i) => <path key={i} d={d} fill="rgba(226,183,124,0.22)" stroke={GLOW} strokeWidth="2.2" strokeLinejoin="round" />)}
        </svg>
      )}

      {view && many && many.map((p, i) => {
        const s = view.toScreen(p);
        return (
          <div key={i} title={p.label} style={{ position: 'absolute', left: s.x, top: s.y, transform: 'translate(-50%,-50%)',
            width: 22, height: 22, borderRadius: '50%', background: GLOW, border: '2px solid #fbf8f2',
            boxShadow: '0 2px 8px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            ...sans, fontSize: 11, fontWeight: 700, color: '#2b1e15' }}>
            {i + 1}
          </div>
        );
      })}

      {pin && (!path || pinInRing) && !many && (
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
        {moved && <>
          <span style={{ height: 1, background: 'rgba(43,30,21,0.12)' }} />
          <ZoomButton label="Back to the start view" onClick={() => { setUserCenter(null); setUserZoom(null); }}>⟲</ZoomButton>
        </>}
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

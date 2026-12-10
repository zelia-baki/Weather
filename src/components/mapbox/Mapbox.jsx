import { useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import * as turf from "@turf/turf";
import useMapbox from "../../hooks/useMapbox";
import axiosInstance from "../../axiosInstance";

// ─────────────────────────────────────────────────────────────────────────────
// Live preview layer helpers — completely isolated from MapboxDraw layers
// ─────────────────────────────────────────────────────────────────────────────
const SRC  = "mp-prev";
const FILL = "mp-prev-fill";
const LINE = "mp-prev-line";
const DOTS = "mp-prev-dots";
const LBLS = "mp-prev-labels";

function ensureLayers(map) {
  if (map.getSource(SRC)) return;
  map.addSource(SRC, {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  map.addLayer({
    id: FILL, type: "fill", source: SRC,
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "fill-color": "#22c55e", "fill-opacity": 0.18 },
  });
  map.addLayer({
    id: LINE, type: "line", source: SRC,
    paint: { "line-color": "#4ade80", "line-width": 2.5, "line-dasharray": [4, 2] },
  });
  map.addLayer({
    id: DOTS, type: "circle", source: SRC,
    filter: ["==", ["geometry-type"], "Point"],
    paint: {
      "circle-color": ["case", ["get", "sel"], "#f59e0b", "#22c55e"],
      "circle-radius": ["case", ["get", "sel"], 10, 7],
      "circle-stroke-width": 2.5, "circle-stroke-color": "#fff",
    },
  });
  map.addLayer({
    id: LBLS, type: "symbol", source: SRC,
    filter: ["==", ["geometry-type"], "Point"],
    layout: {
      "text-field": ["get", "n"], "text-size": 10,
      "text-font": ["DIN Offc Pro Bold", "Arial Unicode MS Bold"],
      "text-allow-overlap": true,
    },
    paint: { "text-color": "#fff" },
  });
}

// Rebuild preview: numbered vertices + line (2 pts) or closed polygon (3+)
function pushPreview(map, pts, sel = null) {
  if (!map) return;
  const run = () => {
    ensureLayers(map);
    const features = [];
    pts.forEach((pt, i) =>
      features.push({
        type: "Feature",
        properties: { n: String(i + 1), sel: i === sel },
        geometry: { type: "Point", coordinates: pt },
      })
    );
    if (pts.length === 2) {
      features.push({ type: "Feature", properties: {},
        geometry: { type: "LineString", coordinates: pts } });
    } else if (pts.length >= 3) {
      const ring = [...pts];
      const [fx, fy] = ring[0];
      const [lx, ly] = ring[ring.length - 1];
      if (fx !== lx || fy !== ly) ring.push([fx, fy]); // visual auto-close
      features.push({ type: "Feature", properties: {},
        geometry: { type: "Polygon", coordinates: [ring] } });
    }
    map.getSource(SRC)?.setData({ type: "FeatureCollection", features });
  };
  // isStyleLoaded() est faux tant que des tuiles chargent : on essaie, sinon au prochain "idle"
  try { run(); } catch (_) { map.once("idle", () => { try { run(); } catch (__) { /* carte fermée */ } }); }
}

function wipePreview(map) {
  try { map?.getSource(SRC)?.setData({ type: "FeatureCollection", features: [] }); } catch (_) { /* style pas prêt */ }
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────
const Toast = ({ notification, onDismiss }) => {
  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(onDismiss, 3500);
    return () => clearTimeout(t);
  }, [notification, onDismiss]);
  if (!notification) return null;
  const ok = notification.type === "success";
  return (
    <div style={{
      position: "absolute", top: 20, right: 20, zIndex: 50,
      display: "flex", alignItems: "center", gap: 10,
      padding: "12px 18px", borderRadius: 10,
      background: ok ? "linear-gradient(135deg,#14532d,#166534)"
                     : "linear-gradient(135deg,#7f1d1d,#991b1b)",
      border: `1px solid ${ok ? "#22c55e55" : "#ef444455"}`,
      boxShadow: `0 8px 32px ${ok ? "#22c55e30" : "#ef444430"}`,
      color: "#fff", fontFamily: "'DM Sans',sans-serif",
      fontSize: 13, fontWeight: 500, maxWidth: 280,
      animation: "toastIn .25s cubic-bezier(.22,1,.36,1)",
    }}>
      <span style={{ fontSize: 16 }}>{ok ? "✓" : "✕"}</span>
      <span>{notification.message}</span>
      <button onClick={onDismiss} style={{
        marginLeft: "auto", background: "none", border: "none",
        color: "rgba(255,255,255,.5)", cursor: "pointer", fontSize: 16, padding: 0,
      }}>×</button>
    </div>
  );
};

const CoordRow = ({ index, coord, onRemove, onFocus, isAutoClose: hl, active, draggable }) => {
  const isAutoClose = hl && !active;
  hl = hl || active;
  return (
  <div onClick={onFocus} role={onFocus ? "button" : undefined} tabIndex={onFocus ? 0 : undefined}
    draggable={draggable || undefined}
    onDragStart={draggable ? (e => { e.dataTransfer.setData("text/x-point-index", String(index)); e.dataTransfer.effectAllowed = "move"; }) : undefined}
    aria-pressed={onFocus ? Boolean(active) : undefined}
    onKeyDown={e => { if (onFocus && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onFocus(); } }}
    title={onFocus ? (active ? "Click on the map to move this point · Esc to cancel" : "Drag onto the map, or click then click on the map, to move it") : undefined}
    style={{
    cursor: draggable ? "grab" : onFocus ? "pointer" : "default",
    display: "flex", alignItems: "center", gap: 8,
    padding: "6px 10px", borderRadius: 6, marginBottom: 4,
    background: hl ? "rgba(234,179,8,.07)" : "rgba(34,197,94,.06)",
    border: `1px solid ${hl ? "rgba(234,179,8,.25)" : "rgba(34,197,94,.15)"}`,
  }}>
    <span style={{
      width: 20, height: 20, borderRadius: "50%", flexShrink: 0,
      background: hl ? "rgba(234,179,8,.2)" : "rgba(34,197,94,.2)",
      border: `1px solid ${hl ? "rgba(234,179,8,.4)" : "rgba(34,197,94,.4)"}`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 9, fontWeight: 700,
      color: hl ? "#fbbf24" : "#4ade80",
      fontFamily: "'DM Mono',monospace",
    }}>
      {isAutoClose ? "↩" : index + 1}
    </span>
    <span style={{
      flex: 1, fontFamily: "'DM Mono',monospace", fontSize: 11,
      color: hl ? "#fde68a" : "#a3e4b0",
    }}>
      {parseFloat(coord[0]).toFixed(6)}, {parseFloat(coord[1]).toFixed(6)}
      {isAutoClose && (
        <span style={{ marginLeft: 6, fontSize: 9, color: "#fbbf24" }}>(auto-close)</span>
      )}
    </span>
    {!isAutoClose && (
      <button onClick={e => { e.stopPropagation(); onRemove(index); }}
        title={`Delete point ${index + 1}`} aria-label={`Delete point ${index + 1}`}
        style={{ background: "none", border: "none", color: "rgba(239,68,68,.5)",
          cursor: "pointer", fontSize: 14, padding: "0 2px", lineHeight: 1 }}
        onMouseEnter={e => (e.target.style.color = "#ef4444")}
        onMouseLeave={e => (e.target.style.color = "rgba(239,68,68,.5)")}
      >×</button>
    )}
  </div>
  );
};

const NumInput = ({ label, value, onChange, placeholder }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    <label style={{
      fontSize: 10, fontWeight: 600, letterSpacing: "0.1em",
      textTransform: "uppercase", color: "rgba(163,228,176,.6)",
      fontFamily: "'DM Sans',sans-serif",
    }}>{label}</label>
    <input
      type="number" step="any" value={value}
      onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{
        background: "rgba(255,255,255,.04)", border: "1px solid rgba(34,197,94,.2)",
        borderRadius: 8, padding: "9px 12px", color: "#e2f5e8",
        fontFamily: "'DM Mono',monospace", fontSize: 13, outline: "none",
        width: "100%", boxSizing: "border-box",
        transition: "border-color .2s, box-shadow .2s",
      }}
      onFocus={e => {
        e.target.style.borderColor = "rgba(34,197,94,.6)";
        e.target.style.boxShadow = "0 0 0 3px rgba(34,197,94,.1)";
      }}
      onBlur={e => {
        e.target.style.borderColor = "rgba(34,197,94,.2)";
        e.target.style.boxShadow = "none";
      }}
    />
  </div>
);

// Anneau ouvert (sans point de fermeture), sans doublons consécutifs
const openRing = (coords) => {
  const ring = (coords || []).map(c => [Number(c[0]), Number(c[1])])
    .filter((c, i, a) => i === 0 || c[0] !== a[i - 1][0] || c[1] !== a[i - 1][1]);
  if (ring.length >= 2) {
    const [f, l] = [ring[0], ring[ring.length - 1]];
    if (f[0] === l[0] && f[1] === l[1]) ring.pop();
  }
  return ring;
};
const closedRing = (pts) => [...pts, pts[0]];
const sameRing = (a, b) => a.length === b.length && a.every((p, i) => p[0] === b[i][0] && p[1] === b[i][1]);
const ringArea = (pts) => {
  if (pts.length < 3) return null;
  try {
    return Math.round(turf.area({ type: "Feature", geometry: { type: "Polygon", coordinates: [closedRing(pts)] } }));
  } catch { return null; }
};

// geolocation de la ferme : "lat,lng" (ex. "0.72, 31.73") ; inversé si visiblement "lng,lat"
const parseGeolocation = (geo) => {
  const [a, b] = String(geo || "").split(",").map(s => parseFloat(s));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.abs(a) > 90 ? [a, b] : [b, a]; // → [lng, lat]
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
// Props facultatives : pour l'afficher dans une autre page (ex. détail d'une ferme dans Farms)
// onSaved (optionnel) : appelé avec le contour [[lng, lat]…] une fois enregistré (ex. formulaire Edit farm)
const MapboxExample = ({ ownerId, ownerType, geolocation: geoProp, height, onSaved } = {}) => {
  const location    = useLocation();
  const owner_id    = ownerId ?? location.state?.owner_id;
  const owner_type  = ownerType ?? location.state?.owner_type;
  const geolocation = geoProp ?? location.state?.geolocation;

  const [longitude, latitude] = (parseGeolocation(geolocation) || [32.5825, 0.3476]).map(String);

  // Une seule liste de sommets pour les deux modes : changer de mode ne perd rien
  const [pts,       setPts]       = useState([]);   // anneau ouvert [[lng, lat], ...]
  const [savedPts,  setSavedPts]  = useState([]);   // dernier contour enregistré
  const [history,   setHistory]   = useState([]);   // pour Annuler
  const [loading,   setLoading]   = useState(Boolean(owner_type && owner_id));
  const [lngInput,  setLngInput]  = useState("");
  const [latInput,  setLatInput]  = useState("");

  const [mode,         setMode]         = useState("draw");
  const [notification, setNotification] = useState(null);
  const [panelOpen,    setPanelOpen]    = useState(true);
  const [saving,       setSaving]       = useState(false);

  // refs lues par les écouteurs Mapbox (enregistrés une seule fois)
  const modeRef   = useRef("draw");
  const ptsRef    = useRef([]);
  const sketchRef = useRef([]);   // clics d'un tracé pas encore fermé
  // Point choisi dans la liste : le prochain clic sur la carte le déplace là
  const [moving, setMovingState] = useState(null);
  const movingRef = useRef(null);
  const setMoving = (i) => { movingRef.current = i; setMovingState(i); };
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { ptsRef.current = pts; }, [pts]);

  const { mapContainerRef, mapRef, drawRef } = useMapbox({ longitude, latitude, onPlaceSelect: () => {} });

  // Le conteneur peut changer de taille après la création de la carte (panneau qui s'élargit,
  // tiroir Edit farm) : la carte se remesure, sinon elle ne se dessine que dans un coin
  useEffect(() => {
    const node = mapContainerRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => mapRef.current?.resize());
    ro.observe(node);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // map.loaded() redevient faux pendant le chargement des tuiles : on retient le 1er "load"
  const readyRef = useRef({ map: null, queue: [] });
  const whenMapReady = (fn) => {
    const map = mapRef.current;
    if (!map) return;
    const r = readyRef.current;
    if (r.map !== map) { r.map = map; r.ready = false; r.queue = []; map.once("load", () => {
      if (r.map !== map) return;
      r.ready = true; r.queue.splice(0).forEach(f => f(map));
    }); }
    if (r.ready || map._loaded) { r.ready = true; fn(map); } else r.queue.push(fn);
  };

  // Met le contour dans l'outil de dessin, sommets prêts à être déplacés / supprimés
  const loadIntoDraw = (ring) => whenMapReady((map) => {
    const draw = drawRef.current;
    if (!draw) return;
    sketchRef.current = [];
    draw.deleteAll();
    if (ring.length >= 3) {
      wipePreview(map);
      const [id] = draw.add({ type: "Feature", properties: {},
        geometry: { type: "Polygon", coordinates: [closedRing(ring)] } });
      draw.changeMode("direct_select", { featureId: id });
    } else {
      pushPreview(map, ring); // 1–2 points gardés en aperçu
      draw.changeMode("draw_polygon");
    }
  });

  // Tout changement passe ici : historique + carte synchronisée
  const commit = (next, { syncDraw = true } = {}) => {
    const prev = ptsRef.current;
    if (sameRing(prev, next)) return;
    setHistory(h => [...h.slice(-49), prev]);
    setMoving(null);
    ptsRef.current = next;
    setPts(next);
    if (modeRef.current === "draw" && syncDraw) loadIntoDraw(next);
  };

  const fitTo = (ring, duration = 0) => {
    const map = mapRef.current;
    if (!map || !ring.length) return;
    if (ring.length === 1) { map.jumpTo({ center: ring[0], zoom: 16 }); return; }
    const bounds = ring.reduce((b, c) => b.extend(c), new mapboxgl.LngLatBounds(ring[0], ring[0]));
    map.fitBounds(bounds, {
      padding: { top: 60, bottom: 60, left: panelOpen ? 340 : 80, right: 60 },
      duration, maxZoom: 18,
    });
  };

  // ── Contour existant : affiché tout de suite, en mode édition ──────────────
  useEffect(() => {
    if (!owner_type || !owner_id) return;
    let alive = true;
    axiosInstance.get(`/api/points/getbyownerid/${owner_type}/${owner_id}`)
      .then(({ data }) => {
        if (!alive) return;
        const ring = openRing([...(data.points || [])]
          .sort((a, b) => a.id - b.id)
          .map(p => [p.longitude, p.latitude]));
        ptsRef.current = ring;
        setPts(ring); setSavedPts(ring); setHistory([]);
        if (ring.length) {
          whenMapReady(() => fitTo(ring));
          loadIntoDraw(ring);
        } else {
          whenMapReady(map => map.jumpTo({ center: [Number(longitude), Number(latitude)], zoom: 15 }));
        }
      })
      .catch(() => alive && setNotification({ type: "error", message: "Could not load the current boundary." }))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [owner_type, owner_id]);

  // ── Écouteurs de l'outil de dessin ─────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const draw = () => drawRef.current;
    const polygonOf = (e) => e.features?.find(f => f.geometry?.type === "Polygon");

    const onCreate = (e) => {
      const f = polygonOf(e);
      if (!f) return;
      sketchRef.current = [];
      if (modeRef.current !== "draw") { modeRef.current = "draw"; setMode("draw"); }
      // un seul contour : le nouveau remplace l'ancien
      draw().getAll().features.filter(x => x.id !== f.id).forEach(x => draw().delete(x.id));
      wipePreview(map);
      commit(openRing(f.geometry.coordinates[0]), { syncDraw: false });
      setTimeout(() => { try { draw().changeMode("direct_select", { featureId: f.id }); } catch (_) {} }, 0);
    };
    const onUpdate = (e) => {
      const f = polygonOf(e);
      if (f) commit(openRing(f.geometry.coordinates[0]), { syncDraw: false });
    };
    const onDelete = () => {
      if (modeRef.current !== "draw") return;
      if (!draw().getAll().features.length) {
        commit([], { syncDraw: false });
        setTimeout(() => { try { draw().changeMode("draw_polygon"); } catch (_) {} }, 0);
      }
    };
    // Un clic sur le contour ouvre directement l'édition des sommets
    // et un clic à côté ne le désélectionne pas : les poignées restent visibles
    const onSelection = (e) => {
      if (modeRef.current !== "draw" || draw().getMode() !== "simple_select") return;
      const target = e.features?.length === 1 ? e.features[0]
        : !e.features?.length && draw().getAll().features.length === 1 ? draw().getAll().features[0] : null;
      if (!target) return;
      setTimeout(() => {
        // le contour a pu être remplacé entre-temps (déplacement d'un point, annuler…)
        if (draw().getMode() !== "simple_select" || !draw().get(target.id)) return;
        try { draw().changeMode("direct_select", { featureId: target.id }); } catch (_) {}
      }, 0);
    };
    const onClick = (e) => {
      const mi = movingRef.current;
      if (mi != null && ptsRef.current[mi]) {
        commit(ptsRef.current.map((p, i) => (i === mi ? [e.lngLat.lng, e.lngLat.lat] : p)));
        return;
      }
      if (modeRef.current === "draw" && draw()?.getMode() === "draw_polygon") {
        sketchRef.current = [...sketchRef.current, [e.lngLat.lng, e.lngLat.lat]];
      }
    };
    const onModeChange = (e) => { if (e.mode !== "draw_polygon") sketchRef.current = []; };

    // Mode manuel : les points numérotés se déplacent à la souris / au doigt
    const dotAt = (e) => {
      if (modeRef.current !== "manual" || !map.getLayer(DOTS)) return null;
      const f = map.queryRenderedFeatures(e.point, { layers: [DOTS] })[0];
      return f ? Number(f.properties.n) - 1 : null;
    };
    const onDotDown = (e) => {
      const idx = dotAt(e);
      if (idx == null || (e.originalEvent?.touches?.length ?? 1) !== 1) return;
      e.preventDefault(); // pas de déplacement de la carte pendant le glisser
      let temp = ptsRef.current;
      map.getCanvas().style.cursor = "grabbing";
      const move = (ev) => {
        temp = temp.map((p, i) => (i === idx ? [ev.lngLat.lng, ev.lngLat.lat] : p));
        pushPreview(map, temp, idx);
      };
      const up = () => {
        map.off("mousemove", move); map.off("touchmove", move);
        map.getCanvas().style.cursor = "";
        if (temp !== ptsRef.current) commit(temp);
      };
      map.on("mousemove", move); map.on("touchmove", move);
      map.once("mouseup", up); map.once("touchend", up);
    };
    const onHover = (e) => {
      if (modeRef.current !== "manual" || movingRef.current != null) return;
      map.getCanvas().style.cursor = dotAt(e) != null ? "grab" : "";
    };

    map.on("draw.create", onCreate);
    map.on("draw.update", onUpdate);
    map.on("draw.delete", onDelete);
    map.on("draw.selectionchange", onSelection);
    map.on("draw.modechange", onModeChange);
    map.on("click", onClick);
    map.on("mousedown", onDotDown);
    map.on("touchstart", onDotDown);
    map.on("mousemove", onHover);
    return () => {
      map.off("mousedown", onDotDown);
      map.off("touchstart", onDotDown);
      map.off("mousemove", onHover);
      map.off("draw.create", onCreate);
      map.off("draw.update", onUpdate);
      map.off("draw.delete", onDelete);
      map.off("draw.selectionchange", onSelection);
      map.off("draw.modechange", onModeChange);
      map.off("click", onClick);
    };
  }, []);

  // ── Derived values ─────────────────────────────────────────────────────────
  const activePts   = pts;
  const isValid     = pts.length >= 3;
  const dirty       = !sameRing(pts, savedPts);
  const displayArea = ringArea(pts);
  const savedArea   = ringArea(savedPts);

  // ── Aperçu en mode manuel ──────────────────────────────────────────────────
  useEffect(() => {
    if (mode === "manual") pushPreview(mapRef.current, pts, moving);
  }, [pts, mode, moving]);

  // Curseur en croix tant qu'un point attend sa nouvelle place
  useEffect(() => {
    const canvas = mapRef.current?.getCanvas();
    if (canvas) canvas.style.cursor = moving != null ? "crosshair" : "";
  }, [moving]);

  // ── Changement de mode : on garde le travail en cours ──────────────────────
  const switchMode = (next) => {
    if (next === mode) return;
    const map  = mapRef.current;
    const draw = drawRef.current;
    modeRef.current = next;
    setMoving(null);

    if (next === "manual") {
      // un tracé commencé mais pas fermé devient la liste de points
      const sketch = sketchRef.current;
      if (sketch.length && pts.length < 3) commit(openRing(sketch), { syncDraw: false });
      sketchRef.current = [];
      try { draw?.deleteAll(); draw?.changeMode("simple_select"); } catch (_) {}
      pushPreview(map, ptsRef.current);
    } else {
      loadIntoDraw(ptsRef.current);
    }
    setMode(next);
  };

  // ── Add coordinate ─────────────────────────────────────────────────────────
  const handleAddCoordinate = () => {
    const lng = parseFloat(lngInput);
    const lat = parseFloat(latInput);

    if (isNaN(lng) || isNaN(lat)) {
      setNotification({ type: "error", message: "Enter valid numeric coordinates." });
      return;
    }
    if (lng < -180 || lng > 180) {
      setNotification({ type: "error", message: "Longitude must be −180 → 180." });
      return;
    }
    if (lat < -90 || lat > 90) {
      setNotification({ type: "error", message: "Latitude must be −90 → 90." });
      return;
    }

    const newPts = [...pts, [lng, lat]];
    commit(newPts);
    setLngInput(""); setLatInput("");
    fitTo(newPts, 900);
  };

  const handleRemovePoint = (idx) => {
    const next = pts.filter((_, i) => i !== idx);
    commit(next);
    if (next.length < 3 && mode === "draw") {
      setNotification({ type: "error", message: "Less than 3 points: add points or draw a new shape." });
    }
  };

  // Ligne de la liste lâchée sur la carte : le point va là
  const handleDropOnMap = (e) => {
    const idx = parseInt(e.dataTransfer.getData("text/x-point-index"), 10);
    const map = mapRef.current;
    if (!map || Number.isNaN(idx) || !pts[idx]) return;
    e.preventDefault();
    const r = map.getCanvasContainer().getBoundingClientRect();
    const { lng, lat } = map.unproject([e.clientX - r.left, e.clientY - r.top]);
    commit(pts.map((p, i) => (i === idx ? [lng, lat] : p)));
  };

  // Clic sur une coordonnée : on la sélectionne (re-clic = annuler), la carte la montre
  const selectPoint = (idx) => {
    const map = mapRef.current;
    if (moving === idx) { setMoving(null); if (mode === "draw") loadIntoDraw(pts); return; }
    setMoving(idx);
    if (map && !map.getBounds().contains(pts[idx])) map.easeTo({ center: pts[idx], duration: 500 });
    if (mode === "draw" && pts.length >= 3) {
      const f = drawRef.current?.getAll().features[0];
      try { if (f) drawRef.current.changeMode("direct_select", { featureId: f.id, coordPath: `0.${idx}` }); } catch (_) {}
    }
  };

  const handleUndo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    ptsRef.current = prev;
    setPts(prev);
    if (mode === "draw") loadIntoDraw(prev);
  };

  const handleReset = () => {
    commit(savedPts);
    fitTo(savedPts, 600);
  };

  const handleClear = () => {
    commit([]);
    setNotification({ type: "success", message: "Points cleared — Undo brings them back." });
  };

  // Ctrl+Z = Annuler (sauf pendant la saisie dans un champ)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && movingRef.current != null) { setMoving(null); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.target.closest?.("input,textarea")) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ── Save : une seule requête qui remplace tout le contour ──────────────────
  const handleValidate = async () => {
    if (!isValid) {
      setNotification({ type: "error", message: "At least 3 points required." });
      return;
    }
    if (!owner_type || !owner_id) {
      setNotification({ type: "error", message: "No farm selected." });
      return;
    }
    setSaving(true);
    try {
      await axiosInstance.put(`/api/points/polygon/${owner_type}/${owner_id}`, {
        coordinates: closedRing(pts),
      });
      setSavedPts(pts);
      setNotification({ type: "success", message: `Boundary saved (${pts.length} points).` });
      onSaved?.(closedRing(pts));
    } catch (err) {
      setNotification({
        type: "error",
        message: err.response?.data?.error || err.response?.data?.message || err.message || "Save failed.",
      });
    } finally {
      setSaving(false);
    }
  };

  const kbd = { background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.12)",
    borderRadius: 3, padding: "1px 4px", fontSize: 10 };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && mode === "manual") handleAddCoordinate();
  };

  const canSave = isValid && dirty && !saving && !loading;
  const saveBtn = {
    width: "100%", padding: "11px 0", borderRadius: 9, border: "none",
    background: canSave
      ? "linear-gradient(135deg,#16a34a,#15803d)"
      : "rgba(255,255,255,.06)",
    color: canSave ? "#fff" : "rgba(255,255,255,.3)",
    fontFamily: "'DM Sans',sans-serif", fontWeight: 600, fontSize: 13,
    cursor: canSave ? "pointer" : "not-allowed", transition: "all .2s",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    boxShadow: canSave ? "0 4px 16px rgba(22,163,74,.35)" : "none",
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet"/>
      <style>{`
        @keyframes toastIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:none} }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(6px)}  to{opacity:1;transform:none} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        .sc::-webkit-scrollbar{width:4px}
        .sc::-webkit-scrollbar-track{background:transparent}
        .sc::-webkit-scrollbar-thumb{background:rgba(34,197,94,.25);border-radius:4px}
      `}</style>

      <div style={{ position: "relative", width: "100%", height: height || "100vh" }}>

        {/* Map */}
        <div ref={mapContainerRef} style={{ position: "absolute", inset: 0 }}
          onDragOver={e => { if (e.dataTransfer.types.includes("text/x-point-index")) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
          onDrop={handleDropOnMap}/>

        {/* Point en attente de sa nouvelle place */}
        {moving != null && (
          <div role="status" style={{
            position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 30,
            display: "flex", alignItems: "center", gap: 10, padding: "8px 8px 8px 14px",
            borderRadius: 999, background: "rgba(8,22,14,.92)", border: "1px solid rgba(245,158,11,.5)",
            color: "#fde68a", fontFamily: "'DM Sans',sans-serif", fontSize: 12.5, fontWeight: 500,
            boxShadow: "0 8px 24px rgba(0,0,0,.35)", whiteSpace: "nowrap",
          }}>
            <span style={{ width: 20, height: 20, borderRadius: "50%", background: "#f59e0b", color: "#1c1917",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700,
              fontFamily: "'DM Mono',monospace" }}>{moving + 1}</span>
            Click on the map to move point {moving + 1} there
            <button onClick={() => { setMoving(null); if (mode === "draw") loadIntoDraw(pts); }} style={{
              minHeight: 28, padding: "0 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,.2)",
              background: "transparent", color: "#fff", cursor: "pointer", fontSize: 12,
            }}>Cancel (Esc)</button>
          </div>
        )}

        {/* Toast */}
        <Toast notification={notification} onDismiss={() => setNotification(null)}/>

        {/* ── Side panel ────────────────────────────────────────────────────── */}
        <div style={{
          position: "absolute", top: 16, left: 16, zIndex: 20,
          width: panelOpen ? 304 : 48, overflow: "hidden",
          // jamais plus haut que la carte : le contenu défile, le bouton reste visible
          maxHeight: "calc(100% - 32px)", display: "flex", flexDirection: "column",
          background: "rgba(8,22,14,.90)", backdropFilter: "blur(20px)",
          borderRadius: 14, border: "1px solid rgba(34,197,94,.18)",
          boxShadow: "0 20px 60px rgba(0,0,0,.5)",
          transition: "width .3s cubic-bezier(.22,1,.36,1)",
          fontFamily: "'DM Sans',sans-serif",
        }}>

          {/* Toggle */}
          <button onClick={() => setPanelOpen(o => !o)} style={{
            position: "absolute", top: 12, right: 12, zIndex: 5,
            width: 26, height: 26, borderRadius: 6,
            background: "rgba(34,197,94,.1)", border: "1px solid rgba(34,197,94,.2)",
            color: "#4ade80", cursor: "pointer", display: "flex",
            alignItems: "center", justifyContent: "center", fontSize: 14,
          }}>
            {panelOpen ? "‹" : "›"}
          </button>

          {/* Collapsed */}
          {!panelOpen && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center",
              padding: "14px 0 10px", gap: 12 }}>
              <div style={{ width: 28, height: 28, background: "rgba(34,197,94,.15)",
                borderRadius: 8, display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 14 }}>📍</div>
              {activePts.length > 0 && (
                <div style={{ width: 22, height: 22, borderRadius: "50%",
                  background: "#16a34a", color: "#fff", fontSize: 10, fontWeight: 700,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "'DM Mono',monospace" }}>
                  {activePts.length}
                </div>
              )}
            </div>
          )}

          {/* Expanded */}
          {panelOpen && (
            <div className="sc" style={{ padding: "16px 16px 0", animation: "fadeIn .2s ease",
              overflowY: "auto", minHeight: 0, flex: 1, display: "flex", flexDirection: "column" }}>

              {/* Header */}
              <div style={{ marginBottom: 16, paddingRight: 32 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%",
                    background: "#22c55e", boxShadow: "0 0 8px #22c55e" }}/>
                  <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.12em",
                    textTransform: "uppercase", color: "#4ade80" }}>
                    Boundary Editor
                  </span>
                </div>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700,
                  color: "#e2f5e8", lineHeight: 1.25, letterSpacing: "-0.01em" }}>
                  {savedPts.length ? "Edit Farm Polygon" : "Define Farm Polygon"}
                </h3>
              </div>

              {/* Mode tabs */}
              <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,.04)",
                borderRadius: 9, padding: 3, marginBottom: 14,
                border: "1px solid rgba(255,255,255,.06)" }}>
                {[
                  { id: "draw",   icon: "🖊",  label: "Draw on map"  },
                  { id: "manual", icon: "⌨",   label: "Enter coords" },
                ].map(({ id, icon, label }) => (
                  <button key={id} onClick={() => switchMode(id)} style={{
                    flex: 1, padding: "7px 6px", borderRadius: 7, border: "none",
                    background: mode === id ? "rgba(34,197,94,.18)" : "transparent",
                    color: mode === id ? "#4ade80" : "rgba(255,255,255,.35)",
                    fontFamily: "'DM Sans',sans-serif", fontSize: 11.5,
                    fontWeight: mode === id ? 600 : 400, cursor: "pointer",
                    transition: "all .15s",
                  }}>
                    {icon}  {label}
                  </button>
                ))}
              </div>

              {/* Draw hint */}
              {mode === "draw" && (
                <div style={{ background: "rgba(34,197,94,.06)",
                  border: "1px solid rgba(34,197,94,.15)", borderRadius: 8,
                  padding: "9px 12px", marginBottom: 14,
                  fontSize: 12, color: "rgba(163,228,176,.75)", lineHeight: 1.5 }}>
                  {loading ? "Loading the current boundary…" : pts.length >= 3 ? (
                    <>
                      <strong style={{ color: "#4ade80" }}>Drag</strong> a point to move it ·
                      drag a <strong style={{ color: "#4ade80" }}>middle dot</strong> to add one ·
                      click a point then <kbd style={kbd}>Del</kbd> or 🗑 to delete it.
                      Or click a point in the list, then click on the map to move it there.
                    </>
                  ) : (
                    <>
                      Click on the map to place each corner, then click the
                      <strong style={{ color: "#4ade80" }}> first point</strong> to close the polygon.
                      {pts.length > 0 && " Your manual points are kept: add more in Enter coords, or draw a new shape."}
                    </>
                  )}
                </div>
              )}

              {/* Manual inputs */}
              {mode === "manual" && (
                <div style={{ marginBottom: 14 }} onKeyDown={onKeyDown}>
                  <div style={{ background: "rgba(59,130,246,.07)",
                    border: "1px solid rgba(59,130,246,.15)", borderRadius: 8,
                    padding: "8px 10px", marginBottom: 10,
                    fontSize: 11.5, color: "rgba(147,197,253,.75)", lineHeight: 1.5 }}>
                    Type each corner, then <kbd style={kbd}>Enter</kbd>. Drag the numbered points on the map to adjust them.
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <NumInput label="Longitude" value={lngInput} onChange={setLngInput}
                      placeholder="32.5825"/>
                    <NumInput label="Latitude"  value={latInput} onChange={setLatInput}
                      placeholder="0.3476"/>
                  </div>
                  <button onClick={handleAddCoordinate} style={{
                    marginTop: 8, width: "100%", padding: "8px 0", borderRadius: 8,
                    border: "1px solid rgba(34,197,94,.3)", background: "rgba(34,197,94,.1)",
                    color: "#4ade80", fontFamily: "'DM Sans',sans-serif",
                    fontWeight: 600, fontSize: 12.5, cursor: "pointer",
                  }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(34,197,94,.2)"}
                    onMouseLeave={e => e.currentTarget.style.background = "rgba(34,197,94,.1)"}
                  >
                    ＋ Add Point
                  </button>
                </div>
              )}

              {/* Divider */}
              <div style={{ height: 1, background: "rgba(34,197,94,.1)", marginBottom: 12 }}/>

              {/* Points header + count */}
              <div style={{ display: "flex", alignItems: "center",
                justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em",
                  textTransform: "uppercase", color: "rgba(163,228,176,.5)" }}>
                  Points
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{
                    padding: "2px 8px", borderRadius: 20,
                    fontFamily: "'DM Mono',monospace", fontSize: 11, fontWeight: 700,
                    background: isValid ? "rgba(34,197,94,.2)" : "rgba(255,255,255,.06)",
                    border: `1px solid ${isValid ? "rgba(34,197,94,.35)" : "rgba(255,255,255,.08)"}`,
                    color: isValid ? "#4ade80" : "rgba(255,255,255,.3)",
                  }}>
                    {activePts.length} / 3+
                  </span>

                </div>
              </div>

              {/* Undo / reset / clear */}
              <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                {[
                  { label: "↶ Undo", title: "Undo last change (Ctrl+Z)", onClick: handleUndo, enabled: history.length > 0 },
                  { label: "⟲ Saved", title: "Go back to the saved boundary", onClick: handleReset, enabled: dirty && savedPts.length > 0 },
                  { label: "Clear", title: "Remove all points (Undo brings them back)", onClick: handleClear, enabled: pts.length > 0, danger: true },
                ].map(b => (
                  <button key={b.label} onClick={b.onClick} disabled={!b.enabled} title={b.title} style={{
                    flex: 1, minHeight: 30, borderRadius: 7, fontFamily: "'DM Sans',sans-serif",
                    fontSize: 11.5, fontWeight: 600, cursor: b.enabled ? "pointer" : "not-allowed",
                    background: "transparent", opacity: b.enabled ? 1 : .35,
                    border: `1px solid ${b.danger ? "rgba(239,68,68,.3)" : "rgba(34,197,94,.25)"}`,
                    color: b.danger ? "#f87171" : "#86efac",
                  }}>{b.label}</button>
                ))}
              </div>

              {/* Points list */}
              <div className="sc" style={{ flex: "1 1 auto", minHeight: 76, maxHeight: 260, overflowY: "auto", marginBottom: 12 }}>
                {activePts.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "20px 0",
                    color: "rgba(255,255,255,.2)", fontSize: 12, fontStyle: "italic" }}>
                    No points yet
                  </div>
                ) : (
                  <>
                    {activePts.map((coord, i) => (
                      <CoordRow key={i} index={i} coord={coord}
                        onRemove={handleRemovePoint} onFocus={() => selectPoint(i)} active={moving === i} draggable
                        isAutoClose={false}/>
                    ))}
                  </>
                )}
              </div>

              {/* Progress hint */}
              {activePts.length > 0 && !isValid && (
                <div style={{ marginBottom: 10, fontSize: 11.5,
                  color: "rgba(251,191,36,.7)", display: "flex",
                  alignItems: "center", gap: 5 }}>
                  <span>⚠</span>
                  <span>
                    {3 - activePts.length} more point{3 - activePts.length !== 1 ? "s" : ""} needed
                  </span>
                </div>
              )}

              <div style={{ position: "sticky", bottom: 0, margin: "0 -16px", padding: "10px 16px 14px",
                background: "rgba(8,22,14,.97)", borderTop: "1px solid rgba(34,197,94,.12)" }}>
              {displayArea != null && (
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 8 }}>
                  <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.1em",
                    textTransform: "uppercase", color: "rgba(74,222,128,.6)" }}>Area</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "#4ade80",
                    fontFamily: "'DM Mono',monospace" }}>{(displayArea / 10000).toFixed(2)}</span>
                  <span style={{ fontSize: 11, color: "rgba(255,255,255,.45)" }}>
                    ha{savedArea != null && dirty ? ` · was ${(savedArea / 10000).toFixed(2)}` : ` · ${displayArea.toLocaleString()} m²`}
                  </span>
                </div>
              )}
              {dirty && !loading && (
                <div role="status" style={{ marginBottom: 8, fontSize: 11.5, color: "#fbbf24",
                  display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#fbbf24" }}/>
                  Unsaved changes
                </div>
              )}

              {/* Save */}
              <button style={saveBtn} onClick={handleValidate}
                disabled={!canSave}
                onMouseEnter={e => {
                  if (canSave) {
                    e.currentTarget.style.background = "linear-gradient(135deg,#15803d,#166534)";
                    e.currentTarget.style.boxShadow = "0 6px 24px rgba(22,163,74,.5)";
                  }
                }}
                onMouseLeave={e => {
                  if (canSave) {
                    e.currentTarget.style.background = "linear-gradient(135deg,#16a34a,#15803d)";
                    e.currentTarget.style.boxShadow = "0 4px 16px rgba(22,163,74,.35)";
                  }
                }}>
                {saving ? (
                  <>
                    <span style={{ width: 12, height: 12,
                      border: "2px solid rgba(255,255,255,.3)", borderTopColor: "#fff",
                      borderRadius: "50%", display: "inline-block",
                      animation: "spin .7s linear infinite" }}/>
                    Saving…
                  </>
                ) : (
                  <><span>✓</span> {!dirty && savedPts.length ? "Saved" : savedPts.length ? "Update Boundary" : "Save Boundary"}</>
                )}
              </button>

              <p style={{ marginTop: 8, marginBottom: 0, fontSize: 10.5,
                color: "rgba(255,255,255,.2)", textAlign: "center", lineHeight: 1.4 }}>
                {owner_type && owner_id
                  ? `Attaching to ${owner_type} #${owner_id}`
                  : "No entity — navigate from Farm Manager"}
              </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default MapboxExample;
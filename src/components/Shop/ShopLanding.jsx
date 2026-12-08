import React, { useEffect, useRef, useState, useCallback, useMemo, lazy, Suspense } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BRAND } from '../../brand';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import axiosInstance from '../../axiosInstance';
import LotCard from './LotCard';
import { PHOTOS, FullBleed, photoForCrop } from './StoryPhotos';
import { normalize, COUNTRY_INDEX } from './geo';
import {
  BG as PAPER, WHITE, CREAM, INK, BROWN, GREEN, GREEN_HOVER, FOREST, LINE, MUTED,
  sans, serif, mono, EASE,
} from './storefront';

// The globe is heavy: it is only downloaded when its section comes near.
const Globe = lazy(() => import('react-globe.gl'));

// =============================================================================
//  src/components/Shop/ShopLanding.jsx — landing for a multi-commodity house
//
//  Warm white page in brown and green; the globe sits on a forest-green band.
//
//    1. Hero        — one studio-lit object that becomes cherry → green bean
//                     → roasted bean → cup as you scroll
//    2. What we trade — one card per shop category, built from the database
//    3. Globe       — where the lots grow and the price they start at
//    4. Auctions    — the live (or next) sale and its countdown
//    5. Lots        — the shop, filterable by category
//
//  Adding a new crop needs no code: create the category in the admin and it
//  appears here. CROP_COPY only gives known crops a nicer one-line description.
// =============================================================================

// ── 1. Tokens ────────────────────────────────────────────────────────────────
// Colours and type come from the shared storefront theme, so the landing and
// the shop can never drift apart. Only the globe's own colours live here.
const OCEAN = '#28503a';             // the globe itself
const GLOW = '#e2b77c';              // origins on the globe
const LINE_NIGHT = 'rgba(251,248,242,0.14)';
const MUTED_NIGHT = 'rgba(251,248,242,0.7)';

const STAGES = [
  { key: 'cherry', eyebrow: '01 · On the branch', title: 'It begins as a fruit.',
    body: 'Picked by hand at peak ripeness, one cherry at a time.' },
  { key: 'green', eyebrow: '02 · After the wash', title: 'Inside, two green seeds.',
    body: 'Fermented, dried on raised beds, measured before it is allowed to travel.' },
  { key: 'roast', eyebrow: '03 · Under the heat', title: 'Twelve minutes change everything.',
    body: 'Sugars caramelise and a thousand aromas wake up.' },
  { key: 'cup', eyebrow: '04 · In your cup', title: 'And the forest is still standing.',
    body: 'No land cleared, every lot documented. That is the whole promise.' },
];

// One-line descriptions for crops we recognise by name (English or French).
// Anything else falls back to a neutral line — no code change needed.
const CROP_COPY = [
  [['arabica'], 'Bright, sweet and layered. Grown high and slow.'],
  [['robusta', 'canephora'], 'Bold body, thick crema. Grown low and strong.'],
  [['coffee', 'cafe'], 'Green and roasted coffee from mapped farms.'],
  [['cocoa', 'cacao'], 'Shade-grown and slowly fermented. The soul of fine chocolate.'],
  [['cashew', 'cajou', 'anacarde'], 'Raw cashew nuts, sorted and graded at origin.'],
  [['sesame'], 'Clean, natural sesame seed, ready for export.'],
  [['shea', 'karite'], 'Shea kernels and butter from the savannah belt.'],
  [['vanilla', 'vanille'], 'Cured vanilla beans, slow-dried for aroma.'],
  [['tea', 'the '], 'Leaf tea from highland estates.'],
  [['pepper', 'poivre', 'spice', 'epice', 'ginger', 'gingembre', 'clove', 'girofle'], 'Whole spices, sun-dried and cleaned.'],
  [['rice', 'riz', 'maize', 'mais', 'corn', 'soy', 'soja', 'wheat', 'ble', 'sorghum', 'sorgho', 'millet', 'bean', 'haricot'], 'Graded grain, stored in certified warehouses.'],
  [['cotton', 'coton'], 'Lint cotton, graded by staple length.'],
  [['palm', 'palme'], 'Palm oil and kernels from traceable plantations.'],
  [['rubber', 'caoutchouc', 'hevea'], 'Natural rubber, traced to the plantation.'],
  [['honey', 'miel'], 'Raw honey from forest beekeepers.'],
];
const DEFAULT_COPY = 'Traceable lots, documented from field to warehouse.';

const cropCopy = (name) => {
  const n = ` ${normalize(name)} `;
  return CROP_COPY.find(([keys]) => keys.some(k => n.includes(k)))?.[1] ?? DEFAULT_COPY;
};

// The two exchanges where coffee and cocoa are priced.
const MARKETS = [
  { name: 'London', lat: 51.5, lng: -0.12 },
  { name: 'New York', lat: 40.7, lng: -74.0 },
];

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const fmtMoney = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const qualityTier = () => {
  if (typeof window === 'undefined') return 'low';
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'static';
  const cores = navigator.hardwareConcurrency || 4;
  if (window.innerWidth < 760 || cores <= 4) return 'low';
  return 'high';
};

// ── 2. The four objects ──────────────────────────────────────────────────────

const buildCherry = () => {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xc4241c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12,
      sheen: 0.5, sheenColor: new THREE.Color(0xff8a7a),
    }),
  );
  body.scale.set(1, 1.12, 1);
  group.add(body);

  const dimple = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x5a1109, roughness: 0.8 }),
  );
  dimple.position.set(0, -1.08, 0);
  group.add(dimple);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 0.75, 10),
    new THREE.MeshStandardMaterial({ color: 0x4c6b2a, roughness: 0.75 }),
  );
  stem.position.set(0.05, 1.42, 0);
  stem.rotation.z = 0.22;
  group.add(stem);

  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0x3f7a36, roughness: 0.6, side: THREE.DoubleSide }),
  );
  leaf.scale.set(1, 0.08, 0.45);
  leaf.position.set(0.42, 1.68, 0);
  leaf.rotation.set(0, 0.4, -0.5);
  group.add(leaf);
  return group;
};

const buildBean = (roasted) => {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 48),
    roasted
      ? new THREE.MeshPhysicalMaterial({ color: 0x4a2612, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.4 })
      : new THREE.MeshPhysicalMaterial({ color: 0x9bab62, roughness: 0.62, clearcoat: 0.18 }),
  );
  body.scale.set(1, 1.32, 0.68);
  group.add(body);

  const cut = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.1, 10, 40, Math.PI * 1.1),
    new THREE.MeshStandardMaterial({ color: roasted ? 0x2a1407 : 0x6f7f45, roughness: 0.9 }),
  );
  cut.scale.set(1, 1.5, 0.3);
  cut.position.z = 0.62;
  cut.rotation.z = Math.PI / 2 - 0.55;
  group.add(cut);
  const cutBack = cut.clone();
  cutBack.position.z = -0.62;
  group.add(cutBack);
  return group;
};

const buildCup = () => {
  const group = new THREE.Group();
  const profile = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    profile.push(new THREE.Vector2(0.52 + Math.pow(t, 1.5) * 0.62, t * 1.5 - 0.75));
  }
  profile.push(new THREE.Vector2(1.08, 0.78));
  profile.push(new THREE.Vector2(1.0, 0.74));
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    profile.push(new THREE.Vector2((0.52 + Math.pow(t, 1.5) * 0.62) - 0.07, t * 1.5 - 0.72));
  }
  const ceramic = new THREE.MeshPhysicalMaterial({
    color: 0xfbfaf7, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.15, side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 64), ceramic));

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.5, 0.1, 64), ceramic);
  saucer.position.y = -0.82;
  group.add(saucer);

  const liquid = new THREE.Mesh(
    new THREE.CircleGeometry(1.02, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x331a0c, roughness: 0.08, metalness: 0.15, clearcoat: 1 }),
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.58;
  group.add(liquid);

  const crema = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 1.01, 64),
    new THREE.MeshStandardMaterial({ color: 0xb98a4f, roughness: 0.8, transparent: true, opacity: 0.85 }),
  );
  crema.rotation.x = -Math.PI / 2;
  crema.position.y = 0.585;
  group.add(crema);
  return group;
};

const buildSteam = (count) => {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 1.6;
    positions[i * 3 + 1] = Math.random() * 3;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
    seeds[i] = Math.random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(150,150,145,0.45)');
  g.addColorStop(1, 'rgba(150,150,145,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.34, map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0, depthWrite: false,
  }));
  points.userData.seeds = seeds;
  return points;
};

// ── 3. Hero scene ────────────────────────────────────────────────────────────
const useProductScene = (mountRef, progressRef, onReady) => {
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const tier = qualityTier();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(0, 0.2, 8.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier === 'low' ? 1.4 : 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    // Soft daylight studio.
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const key = new THREE.DirectionalLight(0xfff8ee, 2.2);
    key.position.set(4, 6, 5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xe6eeff, 0.8);
    fill.position.set(-6, 1, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.5);
    rim.position.set(-2, 3, -6);
    scene.add(rim);

    const pivot = new THREE.Group();
    scene.add(pivot);
    const objects = [buildCherry(), buildBean(false), buildBean(true), buildCup()];
    objects.forEach((object, i) => {
      object.visible = i === 0;
      object.traverse(child => {
        if (child.material) {
          child.material.transparent = true;
          child.userData.baseOpacity = child.material.opacity ?? 1;
        }
      });
      pivot.add(object);
    });

    // Contact shadow.
    const sc = document.createElement('canvas');
    sc.width = sc.height = 128;
    const sx = sc.getContext('2d');
    const sg = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
    sg.addColorStop(0, 'rgba(43,30,21,0.32)');
    sg.addColorStop(1, 'rgba(43,30,21,0)');
    sx.fillStyle = sg;
    sx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -2.1;
    shadow.scale.setScalar(0.55);
    scene.add(shadow);

    const steam = buildSteam(tier === 'low' ? 50 : 110);
    steam.position.y = 1.2;
    scene.add(steam);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!mount.clientWidth) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Pause rendering while the hero is off screen.
    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(mount);

    const clock = new THREE.Clock();
    let frame;
    let elapsed = 0;
    let smoothed = 0;
    let intro = 0;
    let announced = false;

    const setOpacity = (object, value) => {
      object.traverse(child => {
        if (child.material) child.material.opacity = (child.userData.baseOpacity ?? 1) * value;
      });
    };

    const render = () => {
      frame = requestAnimationFrame(render);
      const delta = Math.min(clock.getDelta(), 0.05);
      if (!visible) return;
      try {
        elapsed += delta;
        intro = Math.min(1, intro + delta / 1.8);
        const introEase = 1 - Math.pow(1 - intro, 3);
        if (!announced && intro > 0.2) { announced = true; onReady?.(); }

        smoothed = lerp(smoothed, progressRef.current, 0.08);
        pointer.x = lerp(pointer.x, pointer.tx, 0.05);
        pointer.y = lerp(pointer.y, pointer.ty, 0.05);

        const position = clamp01(smoothed) * (STAGES.length - 1);
        const stage = Math.min(STAGES.length - 1, Math.floor(position));
        const blend = clamp01(position - stage);
        const next = Math.min(STAGES.length - 1, stage + 1);

        objects.forEach((object, i) => {
          let v = 0;
          if (i === stage) v = 1 - blend;
          else if (i === next && next !== stage) v = blend;
          object.visible = v > 0.01;
          if (!object.visible) return;
          setOpacity(object, v * introEase);
          object.scale.setScalar(lerp(0.72, 1, v) * lerp(0.86, 1, introEase) * (i === 3 ? 0.95 : 1));
          object.position.y = (1 - v) * (i === stage ? -0.35 : 0.35);
        });

        pivot.rotation.y = elapsed * 0.3 + pointer.x * 0.35;
        pivot.rotation.x = -0.08 + pointer.y * 0.14;
        pivot.position.y = Math.sin(elapsed * 0.9) * 0.08 + lerp(1.6, 0, introEase);
        shadow.material.opacity = 0.9 * introEase;

        const steamStrength = stage === 3 ? 1 : (next === 3 ? blend : 0);
        steam.material.opacity = lerp(steam.material.opacity, steamStrength * 0.5, 0.05);
        if (steam.material.opacity > 0.01) {
          const arr = steam.geometry.attributes.position.array;
          const seeds = steam.userData.seeds;
          for (let i = 0; i < seeds.length; i++) {
            arr[i * 3 + 1] += (0.45 + (i % 4) * 0.1) * delta;
            arr[i * 3] += Math.sin(elapsed * 1.2 + seeds[i]) * 0.003;
            if (arr[i * 3 + 1] > 3.2) arr[i * 3 + 1] = 0;
          }
          steam.geometry.attributes.position.needsUpdate = true;
        }

        camera.position.z = lerp(9.6, 8.4, introEase);
        renderer.render(scene, camera);
      } catch (err) {
        console.error('[ShopLanding] render failed:', err);
        cancelAnimationFrame(frame);
        onReady?.();
      }
    };

    if (tier === 'static') {
      objects.forEach(o => setOpacity(o, 1));
      renderer.render(scene, camera);
      onReady?.();
    } else {
      render();
    }

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      scene.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(m => { m.map?.dispose(); m.dispose(); });
        }
      });
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, [mountRef, progressRef, onReady]);
};

// ── 4. Hooks & atoms ─────────────────────────────────────────────────────────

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
    transition: `opacity 1s ${EASE} ${delay}ms, transform 1s ${EASE} ${delay}ms`,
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

const RevealTitle = ({ text, play, style, accentFrom = Infinity }) => (
  <h1 style={{ ...style, margin: 0 }}>
    {text.split(' ').map((word, i) => (
      <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.06em' }}>
        <span style={{
          display: 'inline-block',
          transform: play ? 'none' : 'translateY(110%)',
          transition: `transform 1s ${EASE} ${i * 70}ms`,
          fontStyle: i >= accentFrom ? 'italic' : 'normal',
          color: i >= accentFrom ? GREEN : undefined,
        }}>
          {word}&nbsp;
        </span>
      </span>
    ))}
  </h1>
);

/** tone="light" for paper backgrounds, tone="night" for the dark band. */
const Button = ({ children, onClick, to, variant = 'solid', tone = 'light' }) => {
  const [hover, setHover] = useState(false);
  const solid = variant === 'solid';
  const night = tone === 'night';
  const style = {
    ...sans, display: 'inline-flex', alignItems: 'center', gap: 10,
    padding: '14px 26px', borderRadius: 100, cursor: 'pointer',
    fontSize: 13.5, fontWeight: 600, letterSpacing: 0.3, textDecoration: 'none', whiteSpace: 'nowrap',
    border: solid ? 'none' : `1px solid ${night ? 'rgba(255,255,255,0.28)' : 'rgba(43,30,21,0.2)'}`,
    background: solid
      ? (night ? (hover ? '#fff' : CREAM) : (hover ? GREEN_HOVER : GREEN))
      : (hover ? (night ? 'rgba(255,255,255,0.07)' : 'rgba(43,30,21,0.04)') : 'transparent'),
    color: solid ? (night ? INK : '#fff') : (night ? '#fff' : INK),
    transition: `all .35s ${EASE}`,
  };
  const handlers = {
    onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false),
    onFocus: () => setHover(true), onBlur: () => setHover(false),
  };
  const arrow = <span style={{ transform: hover ? 'translateX(3px)' : 'none', transition: `transform .35s ${EASE}` }}>→</span>;
  return to
    ? <Link to={to} style={style} {...handlers}>{children}{arrow}</Link>
    : <button type="submit" onClick={onClick} style={style} {...handlers}>{children}{arrow}</button>;
};

const Eyebrow = ({ children, color = BROWN, style }) => (
  <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color, marginBottom: 18, ...style }}>
    {children}
  </div>
);

const SectionTitle = ({ children, color = INK, style }) => (
  <h2 style={{ ...serif, fontSize: 'clamp(38px, 5vw, 64px)', lineHeight: 1.02, fontWeight: 500, color, margin: 0, ...style }}>
    {children}
  </h2>
);

const Accent = ({ children, color = GREEN }) => <em style={{ color }}>{children}</em>;

// ── 5. Sections ──────────────────────────────────────────────────────────────

/** One card per shop category, with live numbers from the catalogue. */
const CategoryCard = ({ cat, index }) => {
  const [hover, setHover] = useState(false);
  const [ref, reveal] = useReveal((index % 4) * 70);
  const empty = cat.lots === 0;
  const photo = photoForCrop(cat.name);

  return (
    <Link ref={ref} to={`/shop?category=${cat.id}`}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      style={{
        ...reveal, textDecoration: 'none', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        borderRadius: 18, background: WHITE,
        border: `1px solid ${hover ? 'rgba(47,93,58,0.4)' : LINE}`,
        boxShadow: hover ? '0 22px 44px rgba(43,30,21,0.1)' : '0 1px 2px rgba(43,30,21,0.03)',
        transform: hover ? 'translateY(-4px)' : reveal.transform,
        transition: `${reveal.transition}, border-color .4s ease, box-shadow .5s ${EASE}`,
      }}>
      {/* Header: the crop's photo when we have an honest one, a quiet tint otherwise */}
      <div style={{ position: 'relative', height: 170, overflow: 'hidden',
        background: 'radial-gradient(ellipse 90% 90% at 30% 20%, #ffffff 0%, #f6f5f2 60%, #efeeea 100%)' }}>
        {photo ? (
          <img src={photo.src} alt={photo.alt} loading="lazy"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
              transform: hover ? 'scale(1.07)' : 'scale(1.01)', transition: `transform 1.4s ${EASE}` }} />
        ) : (
          <span aria-hidden="true" style={{ position: 'absolute', right: 18, bottom: -18, ...serif, fontStyle: 'italic',
            fontSize: 120, lineHeight: 1, color: 'rgba(138,90,53,0.16)' }}>
            {cat.name?.[0]}
          </span>
        )}
        <span style={{ position: 'absolute', top: 14, left: 14, ...mono, fontSize: 10.5, padding: '4px 10px', borderRadius: 100,
          background: 'rgba(251,248,242,0.92)', color: hover ? GREEN : BROWN, transition: 'color .3s ease' }}>
          {pad(index + 1)}
        </span>
      </div>

      <div style={{ padding: '22px 24px 22px', display: 'flex', flexDirection: 'column', flex: 1 }}>
        <h3 style={{ ...serif, fontSize: 30, lineHeight: 1.05, fontWeight: 500, color: INK, margin: '0 0 8px' }}>{cat.name}</h3>
        <p style={{ ...sans, fontSize: 13.5, lineHeight: 1.6, color: MUTED, margin: 0 }}>{cat.description?.trim() || cropCopy(cat.name)}</p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12,
          marginTop: 'auto', paddingTop: 18 }}>
          <span style={{ ...sans, fontSize: 12, color: MUTED }}>
            {empty ? 'Next harvest' : `${plural(cat.lots, 'lot')}${cat.origins ? ` · ${plural(cat.origins, 'origin')}` : ''}`}
          </span>
          {cat.from !== null && (
            <span style={{ ...mono, fontSize: 12.5, color: INK, whiteSpace: 'nowrap' }}>
              <span style={{ ...sans, fontSize: 11, color: MUTED }}>from </span>{fmtMoney(cat.from)}
              <span style={{ fontSize: 10.5, color: MUTED }}> {cat.currency}/{cat.unit}</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};

/** A doorway to Our story: one photo, one sentence, one link. */
const StoryTeaser = () => {
  const [ref, reveal] = useReveal();
  const [hover, setHover] = useState(false);
  const tume = BRAND.key === '2tume';
  return (
    <section style={{ background: PAPER, padding: '0 24px 140px' }}>
      <Link ref={ref} to="/shop/ourstory" className="cl-story"
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        style={{ ...reveal, maxWidth: 1180, margin: '0 auto', display: 'grid', gridTemplateColumns: '1.1fr 1fr', textDecoration: 'none',
          borderRadius: 26, overflow: 'hidden', background: WHITE, border: `1px solid ${LINE}`,
          boxShadow: hover ? '0 34px 70px rgba(43,30,21,0.12)' : '0 1px 2px rgba(43,30,21,0.03)',
          transition: `${reveal.transition}, box-shadow .5s ${EASE}` }}>
        <div style={{ position: 'relative', minHeight: 420, overflow: 'hidden' }}>
          <img src={PHOTOS.valley.src} alt={PHOTOS.valley.alt} loading="lazy"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
              transform: hover ? 'scale(1.06)' : 'scale(1)', transition: `transform 1.6s ${EASE}` }} />
        </div>
        <div style={{ padding: 'clamp(32px, 5vw, 64px)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <Eyebrow>Our story</Eyebrow>
          <h2 style={{ ...serif, fontSize: 'clamp(36px, 4.2vw, 56px)', lineHeight: 1.02, color: INK, fontWeight: 500, margin: '0 0 20px' }}>
            {tume ? <>Every lot <Accent>deserves a record.</Accent></> : <>Before it was a harvest, <Accent>it was a forest.</Accent></>}
          </h2>
          <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.75, color: MUTED, margin: '0 0 28px', maxWidth: 420 }}>
            {tume
              ? 'Why we built an exchange where farm lots are stored, graded and sold in the open.'
              : 'Why every lot we sell comes with proof of the land it grew on — and why that proof is worth paying for.'}
          </p>
          <span style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 14.5, fontWeight: 600, color: GREEN }}>
            Read our story <span style={{ transform: hover ? 'translateX(4px)' : 'none', transition: `transform .35s ${EASE}` }}>→</span>
          </span>
        </div>
      </Link>
    </section>
  );
};

const WhatWeTrade = ({ categories }) => {
  const [ref, reveal] = useReveal();
  const [showAll, setShowAll] = useState(false);
  const LIMIT = 8;
  const shown = showAll ? categories : categories.slice(0, LIMIT);

  if (categories.length === 0) return null;

  return (
    <section id="trade" style={{ background: PAPER, padding: '140px 24px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <div ref={ref} style={{ ...reveal, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
          gap: 28, flexWrap: 'wrap', marginBottom: 52 }}>
          <div>
            <Eyebrow>What we trade</Eyebrow>
            <SectionTitle>{plural(categories.length, 'harvest')}, <Accent>one standard.</Accent></SectionTitle>
          </div>
          <p style={{ ...sans, fontSize: 15, lineHeight: 1.7, color: MUTED, margin: 0, maxWidth: 380 }}>
            From coffee and cocoa to everything else our farmers grow — every lot is documented the same way.
          </p>
        </div>

        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
          {shown.map((cat, i) => <CategoryCard key={cat.id} cat={cat} index={i} />)}
        </div>

        {categories.length > LIMIT && (
          <div style={{ textAlign: 'center', marginTop: 36 }}>
            <button type="button" onClick={() => setShowAll(s => !s)}
              style={{ ...sans, fontSize: 13.5, fontWeight: 600, color: GREEN, background: 'none', border: 'none',
                cursor: 'pointer', borderBottom: '1px solid rgba(47,93,58,0.35)', paddingBottom: 3 }}>
              {showAll ? 'Show less' : `Show all ${categories.length} categories`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

/** Where the lots grow, and the price they start from. */
const OriginsGlobe = ({ lots, categoryName }) => {
  const [sectionRef, near] = useNear();
  const [boxRef, size] = useSize();
  const [ref, reveal] = useReveal();
  const globeRef = useRef(null);
  const [active, setActive] = useState(null);
  const [countries, setCountries] = useState([]);

  // Country shapes for the dotted land, fetched with the globe.
  useEffect(() => {
    if (!near) return;
    fetch('/globe/countries.json')
      .then(r => r.json())
      .then(d => setCountries(d.features ?? []))
      .catch(() => setCountries([]));
  }, [near]);

  // A flat ocean colour, as a tiny image the globe can wrap.
  const oceanUrl = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 2;
    const ctx = c.getContext('2d');
    ctx.fillStyle = OCEAN;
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
    return [...byCountry.values()]
      .map(o => ({ ...o, crops: [...o.crops] }))
      .sort((a, b) => b.lots - a.lots);
  }, [lots, categoryName]);

  // Each origin ships to the closer of the two exchanges.
  const arcs = useMemo(() => origins.map(o => {
    const market = o.lng < -30 ? MARKETS[1] : MARKETS[0];
    return { startLat: o.lat, startLng: o.lng, endLat: market.lat, endLng: market.lng };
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
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
    controls.enableZoom = false;        // never hijack the page scroll
    globe.pointOfView({ lat: 6, lng: 10, altitude: 2.3 }, 0);
  }, []);

  const tooltip = (d) => {
    const box = 'font:12px Epilogue,sans-serif;padding:8px 12px;background:#fbf8f2;color:#2b1e15;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25)';
    if (d.market) return `<div style="${box}">${d.name} exchange</div>`;
    return `<div style="${box}"><b style="font-family:'Cormorant Garamond',serif;font-size:17px;font-weight:500">${d.name}</b><br/>`
      + `${plural(d.lots, 'lot')}${d.from !== null ? ` · from ${fmtMoney(d.from)} ${d.currency}/${d.unit}` : ''}</div>`;
  };

  return (
    <section id="origins" ref={sectionRef} style={{ background: FOREST, color: CREAM, padding: '140px 24px', overflow: 'hidden' }}>
      <div className="cl-globe-grid" style={{ maxWidth: 1180, margin: '0 auto', display: 'grid',
        gridTemplateColumns: '1fr 1.25fr', gap: 'clamp(32px, 5vw, 72px)', alignItems: 'center' }}>

        <div ref={ref} style={reveal}>
          <Eyebrow color={GLOW}>Origins</Eyebrow>
          <SectionTitle color={CREAM}>Every lot has <Accent color={GLOW}>an address.</Accent></SectionTitle>
          <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.75, color: MUTED_NIGHT, margin: '22px 0 34px', maxWidth: 420 }}>
            Each point is a country our lots come from, mapped down to the plot. Pick one to see
            what grows there and the price it starts at.
          </p>

          {origins.length === 0 ? (
            <p style={{ ...sans, fontSize: 14, color: MUTED_NIGHT }}>Origins appear here as new lots arrive.</p>
          ) : (
            <div role="list" style={{ borderTop: `1px solid ${LINE_NIGHT}`, maxWidth: 440 }}>
              {origins.slice(0, 6).map(o => {
                const on = active?.name === o.name;
                return (
                  <button key={o.name} type="button" role="listitem" onClick={() => focus(on ? null : o)}
                    style={{ all: 'unset', boxSizing: 'border-box', width: '100%', cursor: 'pointer',
                      display: 'grid', gridTemplateColumns: '10px 1fr auto', alignItems: 'center', gap: 14,
                      padding: '15px 6px', borderBottom: `1px solid ${LINE_NIGHT}`,
                      background: on ? 'rgba(251,248,242,0.06)' : 'transparent', transition: 'background .3s ease' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: GLOW,
                      boxShadow: on ? `0 0 0 4px ${GLOW}40` : 'none', transition: 'box-shadow .3s ease' }} />
                    <span>
                      <span style={{ ...serif, fontSize: 22, color: CREAM, display: 'block', lineHeight: 1.1 }}>{o.name}</span>
                      <span style={{ ...sans, fontSize: 12, color: MUTED_NIGHT }}>
                        {o.crops.length ? `${o.crops.slice(0, 3).join(' · ')}${o.crops.length > 3 ? ' …' : ''} · ` : ''}{plural(o.lots, 'lot')}
                      </span>
                    </span>
                    {o.from !== null && (
                      <span style={{ textAlign: 'right' }}>
                        <span style={{ ...sans, fontSize: 10.5, color: MUTED_NIGHT, display: 'block' }}>from</span>
                        <span style={{ ...mono, fontSize: 14, color: CREAM }}>{fmtMoney(o.from)}</span>
                        <span style={{ ...mono, fontSize: 10.5, color: MUTED_NIGHT }}> {o.currency}/{o.unit}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div ref={boxRef} className="cl-globe-box" style={{ position: 'relative', aspectRatio: '1 / 1', width: '100%' }}>
          <div aria-hidden="true" style={{ position: 'absolute', inset: '10%', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(226,183,124,0.14), transparent 70%)', filter: 'blur(30px)' }} />
          {near && size.width > 0 && (
            <Suspense fallback={null}>
              <Globe
                ref={globeRef}
                width={size.width}
                height={size.height || size.width}
                backgroundColor="rgba(0,0,0,0)"
                globeImageUrl={oceanUrl}
                showAtmosphere
                atmosphereColor="#d9e8cf"
                atmosphereAltitude={0.14}

                hexPolygonsData={countries}
                hexPolygonResolution={3}
                hexPolygonMargin={0.4}
                hexPolygonUseDots
                hexPolygonAltitude={f => (isOrigin(f) ? 0.012 : 0.004)}
                hexPolygonColor={f => (isOrigin(f) ? GLOW : 'rgba(251,248,242,0.42)')}
                onGlobeReady={onGlobeReady}

                pointsData={points}
                pointLat="lat"
                pointLng="lng"
                pointColor={d => (d.market ? CREAM : GLOW)}
                pointAltitude={d => (d.market ? 0.01 : 0.02 + Math.min(d.lots, 10) * 0.012)}
                pointRadius={d => (d.market ? 0.35 : active?.name === d.name ? 0.9 : 0.6)}
                pointLabel={tooltip}
                onPointClick={d => !d.market && focus(d)}

                ringsData={origins}
                ringLat="lat"
                ringLng="lng"
                ringColor={() => t => `rgba(226,183,124,${1 - t})`}
                ringMaxRadius={3}
                ringPropagationSpeed={1.2}
                ringRepeatPeriod={1800}

                arcsData={arcs}
                arcColor={() => ['rgba(226,183,124,0.9)', 'rgba(251,248,242,0.5)']}
                arcStroke={0.35}
                arcAltitudeAutoScale={0.35}
                arcDashLength={0.35}
                arcDashGap={0.65}
                arcDashAnimateTime={3800}
              />
            </Suspense>
          )}
        </div>
      </div>
    </section>
  );
};

const CountBlock = ({ value, label }) => (
  <div style={{ textAlign: 'center', minWidth: 54 }}>
    <div style={{ ...mono, fontSize: 'clamp(30px, 3.6vw, 44px)', color: INK, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
      {pad(value)}
    </div>
    <div style={{ ...sans, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: MUTED, marginTop: 8 }}>{label}</div>
  </div>
);

const AuctionHouse = ({ auction }) => {
  const [ref, reveal] = useReveal();
  const [cardRef, cardReveal] = useReveal(150);
  const live = auction?.status === 'live';
  const countdown = useCountdown(auction ? (live ? auction.ends_at : auction.starts_at) : null);

  return (
    <section id="auctions" style={{ background: PAPER, padding: '140px 24px' }}>
      <div className="cl-auction-grid" style={{ maxWidth: 1180, margin: '0 auto', display: 'grid',
        gridTemplateColumns: '1fr 1fr', gap: 'clamp(32px, 5vw, 80px)', alignItems: 'center' }}>

        <div ref={ref} style={reveal}>
          <Eyebrow>The auction house</Eyebrow>
          <SectionTitle>Our rarest lots don’t get a price tag. <Accent>They get a paddle.</Accent></SectionTitle>
          <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.75, color: MUTED, margin: '22px 0 0', maxWidth: 440 }}>
            A few exceptional lots each season go to the highest bidder — and what you pay goes back to the farm.
          </p>
        </div>

        <div ref={cardRef} style={{ ...cardReveal, borderRadius: 20, background: WHITE, border: `1px solid ${LINE}`,
          boxShadow: '0 30px 60px rgba(43,30,21,0.07)', padding: 'clamp(26px, 3vw, 38px)' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...sans, fontSize: 11, fontWeight: 600,
            letterSpacing: 1.4, textTransform: 'uppercase', color: GREEN, marginBottom: 18 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: GREEN,
              animation: live ? 'clPulse 1.4s ease-in-out infinite' : 'none' }} />
            {live ? 'Live now' : auction ? 'Opening soon' : 'Between seasons'}
          </div>
          <h3 style={{ ...serif, fontSize: 32, color: INK, fontWeight: 500, margin: '0 0 6px', lineHeight: 1.08 }}>
            {auction?.name ?? 'The next harvest sale'}
          </h3>
          {(auction?.subtitle || !auction) && (
            <p style={{ ...sans, fontSize: 14, color: MUTED, margin: 0, lineHeight: 1.6 }}>
              {auction?.subtitle ?? 'The next sale opens after the harvest.'}
            </p>
          )}

          {countdown && !countdown.done && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'clamp(6px, 1.6vw, 14px)', margin: '30px 0 6px' }}>
              <CountBlock value={countdown.days} label="Days" />
              <span style={{ ...mono, fontSize: 30, color: 'rgba(43,30,21,0.2)' }}>:</span>
              <CountBlock value={countdown.hours} label="Hrs" />
              <span style={{ ...mono, fontSize: 30, color: 'rgba(43,30,21,0.2)' }}>:</span>
              <CountBlock value={countdown.minutes} label="Min" />
              <span style={{ ...mono, fontSize: 30, color: 'rgba(43,30,21,0.2)' }}>:</span>
              <CountBlock value={countdown.seconds} label="Sec" />
            </div>
          )}

          {auction && (
            <div style={{ ...sans, fontSize: 13, color: MUTED, margin: '22px 0 28px' }}>
              {plural(auction.stats?.lot_count ?? 0, 'lot')} · {plural(auction.stats?.total_bids ?? 0, 'bid')}
              {auction.access_mode === 'deposit' ? ' · deposit required' : ''}
            </div>
          )}
          <div style={{ marginTop: auction ? 0 : 28 }}>
            <Button to={auction ? `/auction/${auction.slug}` : '/auctions'}>
              {live ? 'Enter the sale' : auction ? 'Preview the lots' : 'See past sales'}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

const Lots = ({ lots, categories, categoryName }) => {
  const [filter, setFilter] = useState('all');
  const [ref, reveal] = useReveal();
  const tabs = categories.filter(c => c.lots > 0);
  const filtered = filter === 'all' ? lots : lots.filter(l => String(l.category_id) === String(filter));

  return (
    <section id="shop" style={{ padding: '40px 24px 140px', background: PAPER }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', paddingTop: 120, borderTop: `1px solid ${LINE}` }}>
        <div ref={ref} style={{ ...reveal, marginBottom: 44 }}>
          <Eyebrow>In the shop</Eyebrow>
          <SectionTitle>Available now.</SectionTitle>
        </div>

        {tabs.length > 1 && (
          <div role="tablist" aria-label="Filter lots" className="cl-tabs"
            style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6, marginBottom: 40 }}>
            {[{ id: 'all', name: 'All' }, ...tabs].map(c => {
              const on = String(filter) === String(c.id);
              return (
                <button key={c.id} type="button" role="tab" aria-selected={on} onClick={() => setFilter(c.id)}
                  style={{ ...sans, fontSize: 13, fontWeight: 500, padding: '9px 18px', borderRadius: 100, cursor: 'pointer',
                    whiteSpace: 'nowrap', border: `1px solid ${on ? BROWN : LINE}`,
                    background: on ? BROWN : 'transparent', color: on ? '#fff' : MUTED, transition: `all .3s ${EASE}` }}>
                  {c.name}
                </button>
              );
            })}
          </div>
        )}

        {filtered.length === 0 ? (
          <p style={{ ...serif, fontSize: 26, color: INK, padding: '30px 0' }}>New lots arrive with every harvest.</p>
        ) : (
          // Full rows only: 4 lots, or 8 when there are enough — never one orphan card.
          <div className="cl-lot-grid" style={{ display: 'grid', gap: 22, gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {filtered.slice(0, filtered.length >= 8 ? 8 : 4).map((lot, i) => (
              <LotCard key={lot.id} lot={lot} index={i % 4} crop={categoryName(lot)} showBadge={filter === 'all'} />
            ))}
          </div>
        )}

        <div style={{ marginTop: 64, display: 'flex', justifyContent: 'center' }}>
          <Button to={filter === 'all' ? '/shop' : `/shop?category=${filter}`}>See everything in the shop</Button>
        </div>
      </div>
    </section>
  );
};

/** "Verify a receipt" field: leads to the public /verify/<number> page. */
const VerifyReceiptBox = () => {
  const navigate = useNavigate();
  const [serial, setSerial] = useState('');
  const [ref, reveal] = useReveal();
  const submit = (e) => {
    e.preventDefault();
    const clean = serial.trim().toUpperCase();
    if (clean) navigate(`/verify/${encodeURIComponent(clean)}`);
  };
  return (
    <section ref={ref} style={{ ...reveal, padding: '0 24px 140px', background: PAPER }}>
      <div style={{ maxWidth: 640, margin: '0 auto', textAlign: 'center', paddingTop: 100, borderTop: `1px solid ${LINE}` }}>
        <Eyebrow>Warehouse receipts</Eyebrow>
        <h2 style={{ ...serif, fontSize: 'clamp(28px, 3.6vw, 42px)', color: INK, fontWeight: 500, margin: '0 0 26px', lineHeight: 1.1 }}>
          Holding a receipt? Check it in seconds.
        </h2>
        <form onSubmit={submit} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <input value={serial} onChange={e => setSerial(e.target.value)} placeholder="e.g. WR-00012" aria-label="Receipt number"
            style={{ ...mono, flex: 1, minWidth: 200, padding: '14px 20px', borderRadius: 100, border: `1px solid ${LINE}`,
              fontSize: 15, color: INK, background: WHITE, outline: 'none', textTransform: 'uppercase' }}/>
          <Button onClick={submit}>Verify</Button>
        </form>
      </div>
    </section>
  );
};

// ── 6. Page ──────────────────────────────────────────────────────────────────
const ShopLanding = () => {
  const mountRef = useRef(null);
  const progressRef = useRef(0);
  const sceneRef = useRef(null);

  const [lots, setLots] = useState([]);
  const [rawCategories, setRawCategories] = useState([]);
  const [auction, setAuction] = useState(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  const handleReady = useCallback(() => setReady(true), []);
  useProductScene(mountRef, progressRef, handleReady);

  useEffect(() => {
    axiosInstance.get('/api/ecommerce/products')
      .then(res => setLots(Array.isArray(res.data) ? res.data : []))
      .catch(() => setLots([]));
    axiosInstance.get('/api/ecommerce/categories')
      .then(res => setRawCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => setRawCategories([]));
    // Feature the live sale first, otherwise the next one.
    axiosInstance.get('/api/auction/auctions')
      .then(res => {
        const list = Array.isArray(res.data) ? res.data : [];
        setAuction(list.find(a => a.status === 'live') ?? list.find(a => a.status === 'draft') ?? null);
      })
      .catch(() => setAuction(null));
  }, []);

  // Categories enriched with live numbers; the busiest first.
  const categories = useMemo(() => rawCategories.map(cat => {
    const mine = lots.filter(l => String(l.category_id) === String(cat.id));
    const priced = mine.filter(l => Number(l.price) > 0).sort((a, b) => Number(a.price) - Number(b.price));
    return {
      ...cat,
      lots: mine.length,
      origins: new Set(mine.map(l => l.origin_country).filter(Boolean)).size,
      from: priced.length ? Number(priced[0].price) : null,
      currency: priced[0]?.currency,
      unit: priced[0]?.unit,
    };
  }).sort((a, b) => b.lots - a.lots), [rawCategories, lots]);

  const categoryName = useCallback((lot) => {
    const cat = rawCategories.find(c => String(c.id) === String(lot.category_id));
    return cat?.name ?? lot.category ?? null;
  }, [rawCategories]);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 4000);   // never a blank screen
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const node = sceneRef.current;
      if (!node) return;
      const travel = node.offsetHeight - window.innerHeight;
      const value = clamp01(-node.getBoundingClientRect().top / Math.max(travel, 1));
      progressRef.current = value;
      setProgress(value);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const stageIndex = Math.min(STAGES.length - 1, Math.round(clamp01(progress) * (STAGES.length - 1)));
  const stage = STAGES[stageIndex];
  return (
    <div style={{ background: PAPER, color: INK, overflowX: 'clip' }}>

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section ref={sceneRef} style={{ height: '360vh', position: 'relative' }}>
        <div style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden' }}>
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
            background: 'radial-gradient(ellipse 50% 55% at 50% 45%, #ffffff 0%, rgba(248,245,239,0) 70%)' }}/>
          <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} aria-hidden="true" />
          <div className="cl-hero-fade" aria-hidden="true" />

          {/* Opening curtain */}
          <div style={{ position: 'absolute', inset: 0, zIndex: 8, background: PAPER,
            opacity: ready ? 0 : 1, pointerEvents: ready ? 'none' : 'auto', transition: 'opacity 1.3s ease',
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ ...serif, fontSize: 32, fontStyle: 'italic', color: INK }}>{BRAND.name}</span>
          </div>



          <div className="cl-hero-copy" style={{ position: 'absolute', zIndex: 4 }}>
            <div style={{ opacity: 1 - clamp01(progress * 6), pointerEvents: progress > 0.1 ? 'none' : 'auto' }}>
              <Eyebrow style={{ opacity: ready ? 1 : 0, transition: 'opacity .8s ease .5s' }}>
                Coffee · Cocoa · And much more
              </Eyebrow>
              <RevealTitle
                text="Every harvest has an origin. Ours has proof."
                play={ready}
                accentFrom={5}
                style={{ ...serif, fontSize: 'clamp(44px, 5.4vw, 82px)', lineHeight: 0.98, color: INK, fontWeight: 500 }}
              />
              <p style={{ ...sans, fontSize: 16, lineHeight: 1.7, color: MUTED, margin: '24px 0 32px', maxWidth: 400,
                opacity: ready ? 1 : 0, transition: 'opacity .9s ease .9s' }}>
                Traceable agricultural commodities, each lot mapped to the plot it grew on.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', opacity: ready ? 1 : 0, transition: 'opacity .9s ease 1.1s' }}>
                <Button to="/shop">Shop now</Button>
                <Button to="/auctions" variant="outline">Auctions</Button>
              </div>
            </div>

            <div key={stage.key} style={{ position: 'absolute', top: 0, left: 0, width: '100%',
              opacity: clamp01((progress - 0.06) * 8), pointerEvents: 'none', animation: `clFadeUp .8s ${EASE}` }}>
              <Eyebrow>{stage.eyebrow}</Eyebrow>
              <h2 style={{ ...serif, fontSize: 'clamp(36px, 4.2vw, 60px)', lineHeight: 1.02, color: INK, fontWeight: 500, margin: 0 }}>
                {stage.title}
              </h2>
              <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.7, color: MUTED, margin: '18px 0 0', maxWidth: 380 }}>
                {stage.body}
              </p>
            </div>
          </div>

          {/* Stage marks */}
          <div className="cl-rail" style={{ position: 'absolute', right: 'clamp(24px, 4vw, 54px)', top: '50%',
            transform: 'translateY(-50%)', zIndex: 4, display: 'flex', flexDirection: 'column', gap: 12,
            opacity: ready ? 1 : 0, transition: 'opacity 1s ease 1.2s' }}>
            {STAGES.map((s, i) => (
              <span key={s.key} style={{ width: 2, height: i === stageIndex ? 34 : 12, borderRadius: 2,
                background: i === stageIndex ? GREEN : 'rgba(43,30,21,0.18)', transition: `all .5s ${EASE}` }} />
            ))}
          </div>

          <div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', zIndex: 4,
            width: 1, height: 40, background: LINE, overflow: 'hidden',
            opacity: ready ? 1 - clamp01(progress * 8) : 0, transition: 'opacity .8s ease 1.4s' }} aria-hidden="true">
            <span style={{ position: 'absolute', left: 0, width: 1, height: 14, background: GREEN, animation: 'clDrip 1.8s ease-in-out infinite' }} />
          </div>
        </div>
      </section>

      <FullBleed photo={PHOTOS.hands} margin="0"
        eyebrow={BRAND.key === '2tume' ? 'Traceable lots' : 'Traced to the plot'}
        caption="Picked by hand, one cherry at a time — and every lot keeps the address of the farm it came from." />
      <WhatWeTrade categories={categories} />
      <OriginsGlobe lots={lots} categoryName={categoryName} />
      <AuctionHouse auction={auction} />
      <Lots lots={lots} categories={categories} categoryName={categoryName} />
      {BRAND.key === '2tume' && <VerifyReceiptBox />}
      <StoryTeaser />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=Epilogue:wght@400;500;600&family=JetBrains+Mono:wght@400&display=swap');
        html { scroll-behavior: smooth; }

        .cl-hero-copy { left: clamp(24px, 5vw, 72px); top: 50%; transform: translateY(-50%); max-width: 460px; }
        .cl-hero-fade { display: none; }
        .cl-link { transition: color .3s ease; }
        .cl-link:hover { color: ${INK} !important; }
        .cl-tabs::-webkit-scrollbar { display: none; }

        @keyframes clFadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        @keyframes clPulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
        @keyframes clDrip { 0% { top: -14px; } 100% { top: 40px; } }

        @media (max-width: 960px) {
          .cl-auction-grid, .cl-globe-grid { grid-template-columns: 1fr !important; }
          .cl-globe-box { max-width: 560px; margin: 0 auto; }
          .cl-lot-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .cl-story { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 520px) {
          .cl-lot-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 860px) {
          .cl-hero-copy { top: auto; bottom: 80px; left: 22px; right: 22px; transform: none; max-width: none; }
          .cl-hero-fade { display: block; position: absolute; left: 0; right: 0; bottom: 0; height: 65%; pointer-events: none; z-index: 3;
            background: linear-gradient(180deg, rgba(248,245,239,0), rgba(248,245,239,0.95) 60%); }
          .cl-nav-links, .cl-rail { display: none !important; }
          .cl-live-pill { top: 84px !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; scroll-behavior: auto !important; }
        }
      `}</style>
    </div>
  );
};

export default ShopLanding;

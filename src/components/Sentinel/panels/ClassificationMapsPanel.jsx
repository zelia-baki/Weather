import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { Bar } from "react-chartjs-2";
import { Satellite, RefreshCw, Loader2, Play, Pause, History } from "lucide-react";
import axiosInstance from "../../../axiosInstance";
import { CLASS_INDICES, CLASS_LABELS, META } from "../constants";

const LATEST = "latest";
const PLAY_STEP_MS = 1600;

// Années proposées (le serveur renvoie la même liste dans `years`)
const defaultYears = () => {
  const y = new Date().getFullYear();
  return [y - 4, y - 3, y - 2, y - 1, y];
};

/** Légende : part de chaque classe (et écart avec une autre année quand on compare). */
// Part de chaque zone : `pct` du serveur, sinon calculée depuis les surfaces
const withShares = (classes = []) => {
  const total = classes.reduce((s, c) => s + (Number(c.area_km2) || 0), 0);
  return classes.map(c => ({
    ...c, pct: c.pct ?? (total > 0 ? (Number(c.area_km2) || 0) / total * 100 : 0),
  }));
};

function ClassLegend({ result, compare, compareLabel }) {
  const prevPct = (label) => withShares(compare?.classes).find(c => c.label === label)?.pct;
  return (
    <div className="space-y-2.5">
      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <span>Zone</span>
        <span>Share · km²</span>
      </div>
      {withShares(result.classes).map(c => {
        const prev = prevPct(c.label);
        const delta = prev != null ? c.pct - prev : null;
        return (
          <div key={c.label}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-3 shrink-0 ring-1 ring-black/10" style={{ backgroundColor: c.color }} />
                <span className="truncate text-slate-700">{c.label}</span>
              </span>
              <span className="shrink-0 font-mono text-slate-600">
                <span className="font-semibold text-slate-900">{c.pct.toFixed(0)}%</span>
                <span className="text-slate-400"> · {c.area_km2}</span>
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden bg-slate-100">
                <div className="h-full transition-[width] duration-500" style={{ width: `${c.pct}%`, background: c.color }} />
              </div>
              {delta != null && Math.abs(delta) >= 0.5 && (
                <span className={`w-14 shrink-0 text-right font-mono text-[10px] ${delta > 0 ? "text-emerald-700" : "text-rose-700"}`}
                  title={`Change since ${compareLabel}`}>
                  {delta > 0 ? "+" : ""}{delta.toFixed(0)} pts
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Carte de classification de l'indice actif. Une frise d'années fait changer la carte :
 * « Latest » = dernier mois, une année = la même saison (3 mois) cette année-là.
 * ▶ fait défiler les 5 ans ; le graphique montre la part de chaque zone par année.
 * NDRE n'existe que pour la classification : il se choisit ici sans changer l'indice actif.
 */
export default function ClassificationMapsPanel({
  entityId, entityType = "farm",
  isGuest = false, geojson = null, phone = null,
  activeIndex = "ndvi", onSelect = null,
}) {
  const [results, setResults] = useState({});   // clé "idx|année"
  const [errors, setErrors] = useState({});
  const [pending, setPending] = useState({});
  const [override, setOverride] = useState(null); // 'ndre' uniquement
  const [period, setPeriod] = useState(LATEST);
  const [playing, setPlaying] = useState(false);
  const [years, setYears] = useState(defaultYears);
  const requested = useRef(new Set());

  // Un nouvel indice choisi dans le tableau de bord reprend la main sur NDRE
  useEffect(() => { setOverride(null); }, [activeIndex]);

  const shown = override || (CLASS_INDICES.includes(activeIndex) ? activeIndex : "ndvi");
  const canFetch = isGuest ? Boolean(geojson && phone) : Boolean(entityId);
  const keyOf = (idx, p) => `${idx}|${p}`;

  const fetchOne = useCallback(async (idx, p) => {
    if (!canFetch) return;
    const key = keyOf(idx, p);
    const year = p === LATEST ? undefined : p;
    setPending(s => ({ ...s, [key]: true }));
    setErrors(e => { const n = { ...e }; delete n[key]; return n; });
    try {
      const resp = isGuest
        ? await axiosInstance.post(`/api/sentinel/guest/classification/${idx}`, { geojson, phone, ...(year ? { year } : {}) })
        : await axiosInstance.get(`/api/sentinel/${entityType}/${entityId}/classification/${idx}`,
            ...(year ? [{ params: { year } }] : []));
      setResults(r => ({ ...r, [key]: resp.data }));
      if (Array.isArray(resp.data?.years) && resp.data.years.length) setYears(resp.data.years);
    } catch (e) {
      setErrors(er => ({ ...er, [key]: e.response?.data?.error || "Classification failed" }));
    } finally {
      setPending(s => ({ ...s, [key]: false }));
    }
  }, [canFetch, entityId, entityType, isGuest, geojson, phone]);

  // Charge une carte une seule fois (le serveur garde aussi les années passées en cache)
  const ensure = useCallback((idx, p) => {
    const key = keyOf(idx, p);
    if (!canFetch || requested.current.has(key)) return;
    requested.current.add(key);
    fetchOne(idx, p);
  }, [canFetch, fetchOne]);

  // Changement de ferme : on vide le cache
  useEffect(() => {
    requested.current = new Set();
    setResults({}); setErrors({}); setPeriod(LATEST); setPlaying(false);
  }, [entityId, entityType, geojson]);

  useEffect(() => { ensure(shown, period); }, [shown, period, ensure]);

  // Mode évolution : toutes les années de l'indice affiché, pour le graphique
  const evolution = period !== LATEST;
  useEffect(() => {
    if (evolution) years.forEach(y => ensure(shown, y));
  }, [evolution, shown, years, ensure]);

  const key = keyOf(shown, period);
  const result = results[key];
  const err = errors[key];

  // Lecture : on passe à l'année suivante une fois la carte affichée
  useEffect(() => {
    if (!playing || !evolution || pending[key] || (!result && !err)) return undefined;
    const i = years.indexOf(period);
    if (i >= years.length - 1) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setPeriod(years[i + 1]), PLAY_STEP_MS);
    return () => clearTimeout(t);
  }, [playing, evolution, period, years, result, err, pending, key]);

  const play = () => {
    if (playing) { setPlaying(false); return; }
    if (!evolution || period === years[years.length - 1]) setPeriod(years[0]);
    setPlaying(true);
  };

  const choose = (idx) => {
    if (META[idx] && onSelect) { setOverride(null); onSelect(idx); }
    else setOverride(idx === activeIndex ? null : idx);
  };

  // Dernière carte affichée de cet indice : gardée sous le chargement de la suivante
  const lastShown = useRef(null);
  if (result) lastShown.current = { key, result };
  const display = result || (lastShown.current?.key.startsWith(`${shown}|`) ? lastShown.current.result : null);
  const loading = Boolean(pending[key]) || (!result && !err);

  // Fondu enchaîné : la carte précédente reste dessous pendant que la nouvelle apparaît
  const src = display?.image_base64 ? `data:image/png;base64,${display.image_base64}` : null;
  const framesRef = useRef({ prev: null, current: null });
  if (src && framesRef.current.current !== src) framesRef.current = { prev: framesRef.current.current, current: src };
  const frames = framesRef.current;
  const [shownSrc, setShownSrc] = useState(null); // image entièrement apparue

  const color = META[shown]?.color || "#65a30d";
  const firstYear = years.find(y => results[keyOf(shown, y)] && !results[keyOf(shown, y)].no_data);
  const compare = evolution && firstYear && firstYear !== period ? results[keyOf(shown, firstYear)] : null;

  const chartData = useMemo(() => {
    if (!evolution) return null;
    const rows = years.map(y => results[keyOf(shown, y)]);
    const ref = rows.find(r => r?.classes?.length);
    if (!ref) return null;
    return {
      labels: years.map(String),
      datasets: ref.classes.map(c => ({
        label: c.label,
        data: rows.map(r => (r && !r.no_data ? withShares(r.classes).find(x => x.label === c.label)?.pct ?? 0 : null)),
        backgroundColor: c.color,
        borderColor: "#ffffff",
        borderWidth: 1,
        })),
    };
  }, [evolution, years, results, shown]);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_e, els) => { if (els[0]) { setPlaying(false); setPeriod(years[els[0].index]); } },
    plugins: {
      legend: { position: "bottom", labels: { color: "#475569", font: { size: 10 }, boxWidth: 10, usePointStyle: true } },
      tooltip: {
        backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderWidth: 1,
        titleColor: "#0f172a", bodyColor: "#334155", padding: 10,
        callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y?.toFixed(1) ?? "—"}%` },
      },
    },
    scales: {
      x: { stacked: true, ticks: { color: "#475569", font: { size: 11 } }, grid: { display: false } },
      y: {
        stacked: true, max: 100, ticks: { color: "#64748b", font: { size: 10 }, callback: v => `${v}%` },
        grid: { color: "#e2e8f0" },
      },
    },
  };

  const loadedYears = years.filter(y => results[keyOf(shown, y)] || errors[keyOf(shown, y)]).length;

  const periodBtn = (p, label) => {
    const on = period === p;
    const k = keyOf(shown, p);
    return (
      <button
        key={p} type="button" aria-pressed={on}
        onClick={() => { setPlaying(false); setPeriod(p); }}
        className={`relative shrink-0  px-3 py-1.5 text-xs font-semibold transition-colors
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600
          ${on ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900"}`}
      >
        {label}
        {pending[k] && <Loader2 size={10} className="absolute right-0.5 top-0.5 animate-spin text-slate-400" aria-hidden="true" />}
        {results[k]?.no_data && <span className="ml-1 text-amber-600" title="No cloud-free image">·</span>}
      </button>
    );
  };

  return (
    <div className="overflow-hidden border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-5 sm:px-6">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Satellite size={16} className="text-emerald-600" />
            Plant Health Classification — <span style={{ color }}>{CLASS_LABELS[shown]}</span>
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Zone map of the selected index. Pick a year to see the same season in the past,
            or press play to watch it change over 5 years.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchOne(shown, period)}
          disabled={pending[key]}
          className="flex items-center gap-1.5  border border-slate-200 px-3 py-1.5 text-sm text-slate-600
                     transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
        >
          {pending[key] ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          Refresh
        </button>
      </div>

      {/* Indice de la carte : suit l'indice actif, NDRE en plus */}
      <div className="flex gap-1.5 overflow-x-auto px-4 pb-1 pt-4 sm:px-6">
        {CLASS_INDICES.map(idx => {
          const on = idx === shown;
          const c = META[idx]?.color || "#65a30d";
          return (
            <button
              key={idx} type="button" onClick={() => choose(idx)} aria-pressed={on}
              className={`shrink-0  border px-3 py-1 text-xs font-semibold transition-colors
                ${on ? "text-slate-900" : "border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-800"}`}
              style={on ? { borderColor: c, background: c + "1f" } : undefined}
            >
              {CLASS_LABELS[idx]}
            </button>
          );
        })}
      </div>

      {/* Frise des années : la carte change selon la période choisie */}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-6">
        <div role="group" aria-label="Period" className="flex max-w-full gap-0.5 overflow-x-auto bg-slate-100 p-1">
          {periodBtn(LATEST, "Latest")}
          {years.map(y => periodBtn(y, String(y)))}
        </div>
        <button
          type="button" onClick={play}
          aria-label={playing ? "Pause the 5-year evolution" : "Play the 5-year evolution"}
          className="flex h-9 items-center gap-1.5  bg-emerald-700 px-3 text-xs font-semibold text-white
                     transition-colors hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? "Pause" : "5-year evolution"}
        </button>
      </div>

      <div className="p-4 sm:p-6">
        {err && !display ? (
          <div className="border border-amber-200 bg-amber-50 p-4">
            <p className="mb-1 text-sm font-bold text-amber-900">{CLASS_LABELS[shown]} · {period === LATEST ? "Latest" : period}</p>
            <p className="text-xs text-amber-800">{err}</p>
          </div>
        ) : !display ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 border border-slate-200 bg-slate-50 p-6">
            <Loader2 size={20} className="animate-spin" style={{ color }} />
            <p className="text-xs text-slate-500">Loading {CLASS_LABELS[shown]} map…</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
            <div className="relative overflow-hidden border border-slate-200 bg-slate-50">
              {frames.prev && frames.prev !== shownSrc && (
                <img src={frames.prev} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full" />
              )}
              <img
                key={frames.current || "empty"}
                src={frames.current || src || undefined}
                alt={`${CLASS_LABELS[shown]} classification map`}
                onLoad={() => setShownSrc(frames.current)}
                className={`relative w-full transition-opacity duration-700 ease-in-out motion-reduce:transition-none
                  ${shownSrc === frames.current || !frames.prev ? "opacity-100" : "opacity-0"}`}
              />
              {loading && <span aria-hidden="true" className="absolute inset-0 bg-white/30 transition-opacity" />}
              <span className="absolute left-3 top-3 bg-white/90 px-2.5 py-1 text-xs font-bold text-slate-900 shadow-sm ring-1 ring-slate-200">
                {period === LATEST ? "Latest" : period}
                <span className="ml-1.5 font-normal text-slate-500">{display.period?.from} → {display.period?.to}</span>
              </span>
              {loading && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex items-center gap-2 bg-white/90 px-3 py-1.5 text-xs text-slate-600 shadow-sm">
                    <Loader2 size={14} className="animate-spin" /> Loading {period === LATEST ? "latest" : period}…
                  </span>
                </span>
              )}
              {err && result == null && !loading && (
                <span className="absolute inset-x-3 bottom-3 bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">{err}</span>
              )}
              {result?.no_data && !loading && (
                <span className="absolute inset-x-3 bottom-3 bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                  No cloud-free Sentinel-2 image for this season.
                </span>
              )}
            </div>

            <div className="border border-slate-200 bg-white p-4">
              <ClassLegend result={display} compare={compare} compareLabel={firstYear} />
              {compare && (
                <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                  Change in points since {firstYear}, same season.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Évolution : part de chaque zone, année par année (cliquer une barre affiche sa carte) */}
        {evolution && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <History size={14} className="text-emerald-600" /> Zone shares over 5 years
              </h4>
              {loadedYears < years.length && (
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Loader2 size={12} className="animate-spin" /> {loadedYears}/{years.length} years loaded
                </span>
              )}
            </div>
            <div className="h-56 sm:h-64">
              {chartData
                ? <Bar data={chartData} options={chartOptions} />
                : <div className="flex h-full items-center justify-center text-xs text-slate-500">Loading years…</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

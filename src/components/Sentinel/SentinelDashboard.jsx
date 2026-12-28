import React, { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useLocation } from "react-router-dom";
import { Line } from "react-chartjs-2";
import {
  Leaf, Droplets, Flame, Satellite, RefreshCw, Zap,
  Download, Activity, BarChart2, AlertTriangle, Database, Loader2,
} from "lucide-react";
import axiosInstance from "../../axiosInstance";
import { downloadPdfFile } from "../Guest/utils/pdfDownload";

import "./config/chartSetup"; // effets de bord : mapboxgl.accessToken + ChartJS.register
import { META } from "./constants";
import { buildChartData, CHART_OPTIONS } from "./utils/chartBuilders";

import Spinner from "./panels/Spinner";
import TierBadge from "./panels/TierBadge";
import OutOfBoundsAlert from "./panels/OutOfBoundsAlert";
import IndexCard from "./panels/IndexCard";
import LTVPanel from "./panels/LTVPanel";
import YearlyPolygonMapGrid from "./panels/YearlyPolygonMapGrid";
import ClassificationMapsPanel from "./panels/ClassificationMapsPanel";
import YieldAnalysisPanel from "./panels/YieldAnalysisPanel";
import IndexGaugePanel from "./panels/IndexGaugePanel";
import SeasonalNdviRainfallPanel from "./panels/SeasonalNdviRainfallPanel";
import CropPredictionPanel from "./panels/CropPredictionPanel";
import SoilCarbonPanel from "./panels/SoilCarbonPanel";
import TreeCO2Panel from "./panels/TreeCO2Panel";
import ForestAreaChangePanel from "./panels/ForestAreaChangePanel";
import ForestTreeCountPanel from "./panels/ForestTreeCountPanel";
import IndexPicker from "./panels/IndexPicker";
import WeeklyTrendPanel from "./panels/WeeklyTrendPanel";
import useActiveIndex from "./utils/useActiveIndex";
import { CollapsibleCard } from "../Eudr/dds/ddsViews";

/**
 * Tableau de bord satellite, partagé par « Satellite index » et « Imagery » :
 * mêmes données, même sélecteur d'indice, mêmes panneaux.
 *  - variant="index"   : cartes d'indice, courbe + prévision, tableaux, LTV, rendement,
 *                        classification, carbone du sol, prédiction de culture (forêt : surface, CO₂)
 *  - variant="imagery" : vue image — indice actif, jauges, saison vs pluie, LTV, rendement,
 *                        tendance hebdomadaire, classification
 */
export default function SentinelDashboard({ entityType = 'farm', mode = 'account', geojson = null, phone = null, initialData = null, farmInfo = null, entityId: entityIdProp = null, stickyTop = null, variant = 'index' }) {
  const params = useParams();
  const location = useLocation();
  const isGuest = mode === 'guest';
  const isImagery = variant === 'imagery';
  // Barre collante : sous l'en-tête de l'application (h-16), sauf en invité (pas d'en-tête)
  const stickyClass = stickyTop || (isGuest ? 'top-0' : 'top-16');

  const rawId = entityIdProp || params.farmId || params.forestId || location.state?.farmId || location.state?.forestId || null;
  const entityId = (rawId && rawId !== 'undefined' && rawId !== 'null') ? String(rawId).trim() : null;
  const type = isGuest ? 'farm' : (entityType || (params.forestId ? 'forest' : 'farm'));


  const [data, setData] = useState(isGuest && initialData ? initialData : null);
  const [loading, setLoading] = useState(!(isGuest && initialData));
  const [error, setError] = useState(null);
  const [active, setActive] = useActiveIndex();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);

  const [ltvLoading, setLtvLoading] = useState(false);
  const ltvParamsRef = useRef({});

  const fetchData = useCallback(async (extraParams = {}) => {

    if (isGuest) {
      if (!geojson || !phone) { setError('Missing polygon or phone'); setLoading(false); return; }
      setLoading(true); setError(null);
      try {
        const resp = await axiosInstance.post('/api/sentinel/guest/sat-index', {
          geojson, phone, ...ltvParamsRef.current, ...extraParams,
        });
        setData(resp.data);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load satellite data');
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!entityId) { setError('No entity ID'); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const url = type === 'forest' ? `/api/sentinel/forest/${entityId}/sat-index` : `/api/sentinel/farm/${entityId}/sat-index`;
      const resp = await axiosInstance.get(url, { params: { ...ltvParamsRef.current, ...extraParams } });
      setData(resp.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load satellite data');
    } finally {
      setLoading(false);
    }
  }, [entityId, type, isGuest, geojson, phone]);


  useEffect(() => {
    if (isGuest && initialData) return; // déjà chargé par useReports, pas de double appel
    fetchData();
  }, [fetchData]);

  const handleLTVUpdate = useCallback((p) => {
    const apiParams = {
      loan_amount: p.loan_amount ?? undefined,
      yield_t_per_ha: p.yield_t_per_ha ?? 1.5,
      price_per_t: p.price_per_t ?? 500,
      ...(p.hist_yield_1 != null ? { hist_yield_1: p.hist_yield_1 } : {}),
      ...(p.hist_yield_2 != null ? { hist_yield_2: p.hist_yield_2 } : {}),
    };
    ltvParamsRef.current = apiParams;
    setLtvLoading(true);
    if (isGuest) {
      axiosInstance.post('/api/sentinel/guest/sat-index', { geojson, phone, ...apiParams })
        .then(r => setData(r.data))
        .catch(e => setError(e.response?.data?.error || 'LTV calculation failed'))
        .finally(() => setLtvLoading(false));
      return;
    }
    const url = type === 'forest' ? `/api/sentinel/forest/${entityId}/sat-index` : `/api/sentinel/farm/${entityId}/sat-index`;
    axiosInstance.get(url, { params: apiParams })
      .then(r => setData(r.data))
      .catch(e => setError(e.response?.data?.error || 'LTV calculation failed'))
      .finally(() => setLtvLoading(false));
  }, [entityId, type, isGuest, geojson, phone]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      // Guest : même rapport que l'écran, relu depuis le cache guest côté serveur.
      const resp = isGuest
        ? await axiosInstance.post(
            '/api/sentinel/guest/sat-index/pdf',
            { geojson, phone, farm_info: farmInfo || undefined, ...ltvParamsRef.current },
            { responseType: 'blob' },
          )
        : await axiosInstance.get(
            `/api/sentinel/farm/${entityId}/sat-index/pdf`,
            { params: ltvParamsRef.current, responseType: 'blob' },
          );
      const name = `Satellite_Index_Report_${isGuest ? (farmInfo?.farm_id || 'guest') : entityId}`;
      await downloadPdfFile(new Blob([resp.data], { type: 'application/pdf' }), `${name}.pdf`);
    } catch {
      setExportError('PDF export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <Spinner />;

  if (error || !data) return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50">
      <div className="bg-white border border-slate-200 p-8 max-w-sm text-center">
        <Satellite size={48} className="text-slate-700 mx-auto mb-4" />
        <h2 className="text-slate-900 font-bold text-lg mb-2">Satellite Data Unavailable</h2>
        <p className="text-slate-600 text-sm mb-4">{error || 'No data returned'}</p>
        <button onClick={() => fetchData()}
          className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 text-sm font-semibold transition-colors">
          Retry
        </button>
      </div>
    </div>
  );

  const history = data.history || [];
  const forecast = data.forecast || {};
  const groups = [
    { title: 'Vegetation', Icon: Leaf, keys: ['ndvi', 'evi', 'savi'] },
    { title: 'Water & Drought', Icon: Droplets, keys: ['ndmi', 'ndwi', 'nmdi'] },
    { title: 'Fire & Soil', Icon: Flame, keys: ['nbr', 'bsi'] },
  ];

  return (
    <div className="light-panel min-h-screen bg-slate-50 text-slate-900">
      <div className={`sticky ${stickyClass} z-20 bg-white/90 backdrop-blur border-b border-slate-200`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex min-w-0 items-center gap-3">
            <div className="w-8 h-8 bg-emerald-100 flex items-center justify-center">
              <Satellite size={16} className="text-emerald-600" />
            </div>
            <div>
              <p className="font-bold text-slate-900 text-sm leading-tight">{data.name}</p>
              <p className="text-xs text-slate-500">
                Sentinel-2 · {data.period?.from} → {data.period?.to}
              </p>
            </div>
          </div>

          <div className="flex gap-2 flex-wrap">
            {data?.from_cache && (
              <span className="flex items-center gap-1 text-xs text-slate-500 border border-slate-200 px-2 py-1">
                <Database size={11} /> Cached
                {data.cache_stale && (
                  <span className="text-amber-600 flex items-center gap-0.5 ml-1">
                    <AlertTriangle size={10} /> stale
                  </span>
                )}
                {data.cache_updated_at && (
                  <span className="ml-1">· {data.cache_updated_at.substring(0, 10)}</span>
                )}
              </span>
            )}
            <button
              onClick={() => fetchData({ refresh: true })}
              className="flex items-center gap-1.5 border border-slate-300 text-slate-600 hover:text-slate-900
                         text-sm px-3 py-1.5  transition-colors">
              <RefreshCw size={13} /> Fresh
            </button>
            <button
              onClick={() => fetchData()}
              className="flex items-center gap-1.5 border border-slate-200 text-slate-500 hover:text-slate-800
                         text-sm px-3 py-1.5  transition-colors">
              <Zap size={13} /> Cache
            </button>
            {type === 'farm' && !isImagery && (
              <button
                onClick={() => { setExportError(null); handleExportPdf(); }}
                disabled={exporting}
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50
                           text-white text-sm px-4 py-1.5  transition-colors font-medium">
                {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                {exporting ? 'Generating…' : isGuest ? 'Download PDF' : 'PDF'}
              </button>
            )}
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-2">
          <IndexPicker data={data} active={active} onChange={setActive} />
          <p className="text-[11px] text-slate-500 mt-1">
            All charts, tables and calculations below use <span className="font-semibold" style={{ color: META[active].color }}>{META[active].label} · {META[active].full}</span>
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-6">
        {exportError && (
          <p role="alert" className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-2">
            <AlertTriangle size={14} /> {exportError}
          </p>
        )}
        <OutOfBoundsAlert items={data.out_of_bounds} />

        {/* Imagery : l'indice actif en tête ; Satellite index : toutes les cartes d'indice */}
        {isImagery && <IndexCard idx={active} data={data} active />}
        {!isImagery && groups.map(({ title, Icon: GIcon, keys }) => (
          <div key={title}>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <GIcon size={12} /> {title}
            </p>
            <div className={`grid gap-3 grid-cols-1 min-[420px]:grid-cols-2 ${keys.length === 2 ? '' : 'lg:grid-cols-3'}`}>
              {keys.map(idx => (
                <IndexCard
                  key={idx} idx={idx} data={data}
                  active={active === idx}
                  onClick={() => setActive(idx)}
                />
              ))}
            </div>
          </div>
        ))}
        <IndexGaugePanel data={data} activeIndex={active} onSelect={setActive} />
        {type === 'farm' && (
          <SeasonalNdviRainfallPanel
            entityId={entityId} entityType={type}
            isGuest={isGuest} geojson={geojson} phone={phone}
            activeIndex={active} onIndexChange={setActive}
          />
        )}

        {!isImagery && (
          <>
        <div className="bg-white border p-4 sm:p-5 transition-colors" style={{ borderColor: META[active].color + '55' }}>
          <div className="mb-1">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              {React.createElement(META[active].Icon, { size: 16, style: { color: META[active].color } })}
              {META[active].full}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              5-year history · dashed = 1-year ML forecast (Prophet) · shaded = 80% confidence interval
            </p>
          </div>
          <div className="flex flex-wrap gap-2 mb-4 mt-2">
            {(data.tiers_meta?.[active] || []).map(t => (
              <span key={t.label} className="text-xs px-2 py-0.5 font-medium"
                style={{ background: t.color + '22', color: t.color, border: `1px solid ${t.color}44` }}>
                {t.label}
              </span>
            ))}
          </div>
          <div className="h-64 sm:h-72">
            <Line
              data={buildChartData(active, history, forecast[active] || [])}
              options={CHART_OPTIONS}
            />
          </div>
        </div>

        {/* Tableaux détaillés : repliés par défaut (choix mémorisé) */}
        <CollapsibleCard id="sat-forecast" flat defaultOpen={false} icon={Activity} title="1-Year Forecast — All Indices">
          <div className="overflow-x-auto -mx-4 -mb-4 border-t border-slate-200" role="region" aria-label="1-year forecast">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3">Quarter</th>
                  {Object.entries(META).map(([idx, m]) => (
                    <th key={idx} scope="col" className={`px-2 py-2 text-center font-semibold ${idx === active ? 'bg-emerald-50/70' : ''}`}>
                      <button type="button" onClick={() => setActive(idx)} aria-pressed={idx === active}
                        className={`mx-auto flex items-center justify-center gap-1  px-2 py-1 transition-colors ${idx === active ? 'text-slate-900' : 'hover:text-slate-800'}`}>
                        <m.Icon size={11} style={{ color: m.color }} /> {m.label}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(forecast.ndvi || []).map((fc, i) => (
                  <tr key={i} className="border-t border-slate-200 hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3 font-mono text-slate-700">{fc.quarter}</td>
                    {Object.keys(META).map(idx => {
                      const f = forecast[idx]?.[i];
                      if (!f) return (
                        <td key={idx} className={`px-4 py-3 text-center text-slate-500 ${idx === active ? 'bg-emerald-50/70' : ''}`}>—</td>
                      );
                      return (
                        <td key={idx} className={`px-4 py-3 text-center ${idx === active ? 'bg-emerald-50/70' : 'opacity-70'}`}>
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-bold" style={{ color: META[idx].color }}>
                              {f.value.toFixed(4)}
                            </span>
                            <TierBadge tier={f.tier} />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {!(forecast.ndvi?.length) && (
                  <tr>
                    <td colSpan={9} className="px-5 py-6 text-center text-slate-500 text-sm">
                      No forecast data — install Prophet: <code className="text-slate-600">pip install prophet</code>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CollapsibleCard>

        <CollapsibleCard id="sat-history" flat defaultOpen={false} icon={BarChart2} title="Historical Data — 5 Years">
          <div className="overflow-x-auto max-h-72 overflow-y-auto -mx-4 -mb-4 border-t border-slate-200" role="region" aria-label="5-year history">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-white">
                <tr className="text-left uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-2">Date</th>
                  {Object.entries(META).map(([idx, m]) => (
                    <th key={idx} scope="col" className={`px-2 py-1.5 text-center font-semibold ${idx === active ? 'bg-slate-100' : ''}`}>
                      <button type="button" onClick={() => setActive(idx)} aria-pressed={idx === active}
                        className={`mx-auto flex items-center justify-center gap-1  px-2 py-1 transition-colors ${idx === active ? 'text-slate-900' : 'hover:text-slate-800'}`}>
                        <m.Icon size={10} style={{ color: m.color }} /> {m.label}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((row, i) => (
                  <tr key={i} className="border-t border-slate-200 hover:bg-slate-50">
                    <td className="px-5 py-2 font-mono text-slate-600">{row.date}</td>
                    {Object.keys(META).map(idx => {
                      const d = row[idx];
                      return (
                        <td key={idx} className={`px-4 py-2 text-center ${idx === active ? 'bg-emerald-50/70' : 'opacity-70'}`}>
                          {d?.value != null ? (
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="font-semibold" style={{ color: d.tier?.color }}>
                                {d.value.toFixed(4)}
                              </span>
                              {d.raw != null && d.raw !== d.value && (
                                <span className="text-orange-600 font-mono" style={{ fontSize: '9px' }}>
                                  raw {d.raw.toFixed(4)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CollapsibleCard>
          </>
        )}

        {/* ✅ LTV and Yield Analysis work for guest polygons too — handleLTVUpdate
            already has a guest branch (POST /api/sentinel/guest/sat-index). */}
        {type === 'farm' && (
          <LTVPanel
            ltv={data.ltv}
            onUpdate={handleLTVUpdate}
            ltvLoading={ltvLoading}
            activeIndex={active}
          />
        )}

        {type === 'farm' && (
          <YieldAnalysisPanel
            history={history}
            forecast={forecast}
            ltv={data.ltv}
            activeIndex={active}
            onCalibrate={(calibParams) => handleLTVUpdate({
              loan_amount: data.ltv?.loan_amount_usd ?? null,
              yield_t_per_ha: data.ltv?.yield_t_per_ha ?? 1.5,
              price_per_t: data.ltv?.price_per_t ?? 500,
              ...calibParams,
            })}
          />
        )}

        {isImagery && (type === 'farm' || type === 'forest') && !isGuest && (
          <WeeklyTrendPanel entityId={entityId} entityType={type} activeIndex={active} />
        )}

        {/* {(type === 'farm' || type === 'forest') && !isGuest && (
          <YearlyPolygonMapGrid
            entityId={entityId}
            entityType={type}
            history={history}
            activeIndex={active}
          />
        )} */}

        {(type === 'farm' || type === 'forest') && (
          <ClassificationMapsPanel
            entityId={entityId}
            entityType={type}
            isGuest={isGuest}
            geojson={geojson}
            phone={phone}
            activeIndex={active}
            onSelect={setActive}
          />
        )}
        {!isImagery && (
          <>
        {type === 'farm' && (
          <SoilCarbonPanel
            entityId={entityId} entityType={type}
            isGuest={isGuest} geojson={geojson} phone={phone}
          />
        )}
        {type === 'farm' && (
          <CropPredictionPanel
            entityId={entityId} entityType={type}
            isAdmin={!isGuest /* ton flag user.is_admin */}
            isGuest={isGuest} geojson={geojson} phone={phone}
          />
        )}
        {type === 'forest' && !isGuest && (
          <>
            <ForestTreeCountPanel entityId={entityId} />
            <ForestAreaChangePanel entityId={entityId} />
          </>
        )}
        {type === 'forest' && !isGuest && (
          <TreeCO2Panel entityId={entityId} entityType={type} />
        )}
          </>
        )}

        <p className="text-center text-xs text-slate-500 pb-4">
          Sentinel-2 L2A · Statistical API · Max cloud cover 30% · Quarterly aggregation
          {!isImagery && ' · Forecast: Prophet ML · 80% confidence interval'}
        </p>
      </div>
    </div>
  );
}
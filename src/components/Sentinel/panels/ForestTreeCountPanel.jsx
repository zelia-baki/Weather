import { useEffect, useState } from "react";
import { Loader2, TreePine } from "lucide-react";
import axiosInstance from "../../../axiosInstance";

/**
 * ForestTreeCountPanel
 * ─────────────────────────────────────────────────────────────────────────
 * Nombre d'arbres d'une forêt : houppiers visibles sur la carte de canopée
 * gratuite (~1 m), parcelles d'inventaire, arbres enregistrés, et calcul par
 * espacement pour une plantation. Lancé à la demande (lecture de la carte lente).
 *
 * Backend : GET /api/gfw/forest/<forest_id>/tree-count
 */
const n = (v, digits = 0) => (v == null ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: digits }));

const Figure = ({ title, value, children }) => (
  <div className="border border-slate-200 bg-slate-50 p-4">
    <p className="text-xs text-slate-600 uppercase">{title}</p>
    <p className="text-2xl font-black text-emerald-700 tabular-nums">{value}</p>
    <div className="text-xs text-slate-600 mt-1 space-y-1">{children}</div>
  </div>
);

// Au-delà, plantations et coupes récentes faussent trop le comptage
const OLD_IMAGE_YEARS = 3;
const yearsSince = (date) => (Date.now() - Date.parse(date)) / (365.25 * 24 * 3600 * 1000);

const inputCls = "w-24 border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900";

export default function ForestTreeCountPanel({ entityId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [spacing, setSpacing] = useState({ rows: "", trees: "" });

  useEffect(() => { setData(null); setError(null); setSpacing({ rows: "", trees: "" }); }, [entityId]);

  const count = async () => {
    setLoading(true); setError(null);
    try {
      const r = await axiosInstance.get(`/api/gfw/forest/${entityId}/tree-count`);
      setData(r.data);
    } catch (e) {
      setError(e.response?.data?.error || "The trees could not be counted. Try again later.");
    } finally {
      setLoading(false);
    }
  };

  const crowns = data?.crowns;
  const oldImage = crowns?.image_date && yearsSince(crowns.image_date) > OLD_IMAGE_YEARS;
  // Surface entière : la canopée de la carte peut dater d'avant la plantation
  const plantedHa = data?.area_ha;
  const a = Number(spacing.rows), b = Number(spacing.trees);
  const planted = plantedHa && a >= 0.5 && b >= 0.5 ? Math.round((plantedHa * 10000) / (a * b)) : null;

  return (
    <section aria-label="Tree count" className="bg-white border border-slate-200 overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <TreePine size={16} className="text-emerald-700" /> Tree count
          </h3>
          <p className="text-xs text-slate-500 mt-1">From the canopy height map, your inventory plots and planting spacing</p>
        </div>
        <button type="button" onClick={count} disabled={loading}
          className="flex items-center gap-2 bg-emerald-700 text-white text-sm px-3 py-1.5 hover:bg-emerald-800 disabled:opacity-60">
          {loading && <Loader2 size={13} className="animate-spin" />}
          {loading ? "Counting…" : data ? "Count again" : "Count trees"}
        </button>
      </div>

      <div className="p-6 space-y-4">
        {!data && !loading && !error && <p className="text-sm text-slate-600">Start the count to read the canopy map inside this forest. It can take up to a minute the first time.</p>}
        {loading && <p role="status" className="text-sm text-slate-600">Reading the canopy map…</p>}
        {error && !loading && <p role="alert" className="text-sm text-orange-700">{error}</p>}

        {data && !loading && !error && (
          <>
            {data.crowns_error && <p role="alert" className="text-sm text-orange-700">{data.crowns_error}</p>}
            {oldImage && (
              <p role="note" className="border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                The satellite image dates from {crowns.image_date.slice(0, 4)}. Trees planted or cut since then are not counted: for a recent plantation, use the planting spacing or inventory plots.
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {crowns && (
                <Figure title="Tree crowns visible from above" value={n(crowns.count)}>
                  <p>Between {n(crowns.low)} and {n(crowns.high)}, depending on crown size · {n(crowns.per_ha, 1)} per ha</p>
                  <p>Trees of {crowns.min_height_m} m or more. This is a minimum: smaller trees under the canopy are hidden, and close crowns are counted as one.</p>
                </Figure>
              )}
              <Figure title="From inventory plots" value={data.inventory ? n(data.inventory.count) : "—"}>
                {data.inventory
                  ? <p>{n(data.inventory.trees_measured)} trees measured in {data.inventory.plots} plot(s), {n(data.inventory.per_ha)} per ha, applied to {n(data.area_ha, 2)} ha</p>
                  : <p>No plot measured in this forest. Add one in Forest calibration to estimate all the trees, including the hidden ones.</p>}
              </Figure>
              <Figure title="From planting spacing" value={n(planted)}>
                <p>For a planted forest, enter the spacing in metres:</p>
                <div className="flex gap-3">
                  <label>Between rows<input type="number" min="0.5" step="any" value={spacing.rows} className={`${inputCls} block`}
                    onChange={(e) => setSpacing({ ...spacing, rows: e.target.value })} /></label>
                  <label>Between trees<input type="number" min="0.5" step="any" value={spacing.trees} className={`${inputCls} block`}
                    onChange={(e) => setSpacing({ ...spacing, trees: e.target.value })} /></label>
                </div>
                <p>Trees planted on {n(plantedHa, 2)} ha (the whole forest), before thinning and losses.</p>
              </Figure>
            </div>
            <p className="text-xs text-slate-600">
              {crowns && <>Canopy covers {n(crowns.canopy_cover_pct, 1)}% of the forest{crowns.mean_canopy_height_m != null && <>, {n(crowns.mean_canopy_height_m, 1)} m high on average</>}. </>}
              {n(data.registered_trees)} tree(s) registered one by one.
            </p>
            {crowns && (
              <p className="text-xs text-slate-500">
                {crowns.source}. {crowns.image_date ? `Satellite image of ${crowns.image_date}: later planting or felling is not included.` : "Image date not available."}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

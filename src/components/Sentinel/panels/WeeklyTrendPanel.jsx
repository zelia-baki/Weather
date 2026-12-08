import { useState, useEffect, useCallback } from "react";
import { Line } from "react-chartjs-2";
import { Loader2, RefreshCw, CalendarClock } from "lucide-react";
import axiosInstance from "../../../axiosInstance";
import { META } from "../constants";

const WINDOW_OPTIONS = [
  { label: "3 months", weeks: 13 },
  { label: "6 months", weeks: 26 },
  { label: "12 months", weeks: 52 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Chart.js plugin: draws a greyed-out band behind each week with no usable
// Sentinel-2 image (too cloudy). Makes the difference between "low value"
// and "no data" visually unambiguous — the two must never look the same.
// ─────────────────────────────────────────────────────────────────────────────
const noDataBandsPlugin = {
  id: "noDataBands",
  beforeDraw(chart, _args, opts) {
    const { hasData } = opts || {};
    if (!hasData?.length) return;
    const { ctx, chartArea, scales } = chart;
    if (!chartArea) return;
    const xScale = scales.x;
    const n = hasData.length;

    ctx.save();
    hasData.forEach((has, i) => {
      if (has) return;
      const center = xScale.getPixelForValue(i);
      const prevCenter = i > 0 ? xScale.getPixelForValue(i - 1) : center;
      const nextCenter = i < n - 1 ? xScale.getPixelForValue(i + 1) : center;
      const left = i === 0 ? chartArea.left : (prevCenter + center) / 2;
      const right = i === n - 1 ? chartArea.right : (center + nextCenter) / 2;

      ctx.fillStyle = "rgba(100, 116, 139, 0.10)"; // slate-500 @ 10%
      ctx.fillRect(left, chartArea.top, right - left, chartArea.bottom - chartArea.top);

      // Light diagonal hatching to reinforce readability in print/PDF
      ctx.strokeStyle = "rgba(100, 116, 139, 0.18)";
      ctx.lineWidth = 1;
      const step = 8;
      for (let x = left - (chartArea.bottom - chartArea.top); x < right; x += step) {
        ctx.beginPath();
        ctx.moveTo(Math.max(x, left), chartArea.bottom);
        ctx.lineTo(Math.min(x + (chartArea.bottom - chartArea.top), right), chartArea.top);
        ctx.stroke();
      }
    });
    ctx.restore();
  },
};

export default function WeeklyTrendPanel({ entityId, entityType = "farm", activeIndex = "ndvi" }) {
  const [weeks, setWeeks] = useState(13);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const fetchData = useCallback(async (w) => {
    if (!entityId) return;
    setLoading(true);
    setError(null);
    try {
      const url = entityType === "forest"
        ? `/api/sentinel/forest/${entityId}/weekly-trend`
        : `/api/sentinel/farm/${entityId}/weekly-trend`;
      const { data } = await axiosInstance.get(url, { params: { weeks: w } });
      setData(data);
    } catch (e) {
      setError(e.response?.data?.error || "Failed to load weekly trend");
    } finally {
      setLoading(false);
    }
  }, [entityId, entityType]);

  useEffect(() => { fetchData(weeks); }, [fetchData, weeks]);

  const meta = META[activeIndex] || META.ndvi;
  const history = data?.history || [];
  const hasData = history.map(h => h[activeIndex]?.value != null);

  // Dernière semaine avec image exploitable et variation par rapport à la précédente
  const withValue = history.filter(h => h[activeIndex]?.value != null);
  const latest = withValue[withValue.length - 1];
  const previous = withValue[withValue.length - 2];
  const delta = latest && previous ? latest[activeIndex].value - previous[activeIndex].value : null;

  const shownIndices = showAll
    ? [...Object.keys(META).filter(k => k !== activeIndex), activeIndex] // l'actif dessiné au-dessus
    : [activeIndex];

  const chartData = data && {
    labels: history.map(h => h.date),
    datasets: shownIndices.map(idx => {
      const on = idx === activeIndex;
      return {
        label: META[idx].label,
        data: history.map(h => h[idx]?.value ?? null),
        borderColor: on ? META[idx].color : META[idx].color + "66",
        backgroundColor: on ? META[idx].fill : "transparent",
        fill: on,
        borderWidth: on ? 3 : 1.25,
        tension: 0.35,
        pointRadius: on ? 4 : 0,
        pointHoverRadius: on ? 6 : 3,
        pointBackgroundColor: META[idx].color,
        spanGaps: true,
      };
    }),
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        display: showAll, position: "top",
        labels: { color: "#475569", font: { size: 10 }, boxWidth: 12, padding: 10, usePointStyle: true },
      },
      tooltip: {
        backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderWidth: 1,
        titleColor: "#475569", bodyColor: "#e2e8f0",
        callbacks: {
          label: ctx => {
            if (ctx.parsed.y == null) return null; // avoid showing "null" in the tooltip
            return ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(4)}`;
          },
        },
      },
      noDataBands: { hasData },
    },
    scales: {
      x: { ticks: { color: "#64748b", font: { size: 9 }, maxRotation: 45 }, grid: { color: "#e2e8f0" } },
      y: {
        ticks: { color: "#64748b", font: { size: 10 } }, grid: { color: "#e2e8f0" },
        title: { display: true, text: meta.label, color: meta.color, font: { size: 11, weight: "600" } },
      },
    },
  };

  const missingCount = hasData.filter(h => !h).length;

  return (
    <div className="bg-white border border-slate-200 overflow-hidden">
      <div className="px-4 sm:px-6 py-5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <CalendarClock size={16} className="text-emerald-600" />
            Weekly Trend — <span style={{ color: meta.color }}>{meta.label}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Weekly aggregation (~5-day Sentinel-2 revisit), for spotting recent
            stress before it shows up in the quarterly forecast.
            {data?.period && (
              <span className="ml-1 text-slate-500">
                · {data.period.from} → {data.period.to}
              </span>
            )}
            {data?.weeks_with_data != null && (
              <span className="ml-1 text-amber-600">
                · {data.weeks_with_data}/{data.weeks} weeks with usable imagery
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-slate-200 overflow-hidden">
            {WINDOW_OPTIONS.map(opt => (
              <button
                key={opt.weeks}
                type="button"
                onClick={() => setWeeks(opt.weeks)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors
                  ${weeks === opt.weeks
                    ? "bg-emerald-700 text-white"
                    : "bg-transparent text-slate-600 hover:text-slate-900"}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowAll(v => !v)}
            aria-pressed={showAll}
            className={`px-3 py-1.5 text-xs font-medium  border transition-colors
              ${showAll ? "border-slate-400 text-slate-900 bg-slate-100" : "border-slate-200 text-slate-600 hover:text-slate-900"}`}
          >
            {showAll ? "Only " + meta.label : "Compare all"}
          </button>
          <button
            type="button"
            onClick={() => fetchData(weeks)}
            disabled={loading}
            aria-label="Refresh weekly trend"
            className="flex items-center gap-1.5 border border-slate-200 text-slate-600 hover:text-slate-900
                       text-sm px-3 py-1.5  transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          </button>
        </div>
      </div>

      <div className="p-3 sm:p-6">
        {loading && !data && (
          <div className="h-72 flex items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 size={16} className="animate-spin" /> Loading weekly data…
          </div>
        )}
        {error && (
          <div className="border border-orange-200 bg-orange-50 p-4">
            <p className="text-orange-700 text-sm">{error}</p>
          </div>
        )}
        {chartData && !error && (
          <>
            {latest && (
              <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">Latest week · {latest.date}</p>
                  <p className="text-2xl font-black" style={{ color: meta.color }}>
                    {latest[activeIndex].value.toFixed(4)}
                  </p>
                </div>
                {delta != null && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">vs previous week</p>
                    <p className={`text-base font-bold ${delta >= 0 ? "text-emerald-600" : "text-orange-700"}`}>
                      {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(4)}
                    </p>
                  </div>
                )}
                {latest[activeIndex].tier && (
                  <span className="text-xs font-bold px-2 py-0.5"
                    style={{
                      background: latest[activeIndex].tier.color + "22",
                      color: latest[activeIndex].tier.color,
                      border: `1px solid ${latest[activeIndex].tier.color}44`,
                    }}>
                    {latest[activeIndex].tier.label}
                  </span>
                )}
              </div>
            )}
            <div className="h-64 sm:h-72">
              <Line data={chartData} options={chartOptions} plugins={[noDataBandsPlugin]} />
            </div>
            {missingCount > 0 && (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <span
                  className="inline-block w-4 h-3 shrink-0"
                  style={{
                    background: "repeating-linear-gradient(135deg, rgba(100,116,139,0.25) 0 3px, transparent 3px 6px)",
                    border: "1px solid rgba(100,116,139,0.3)",
                  }}
                />
                No usable Sentinel-2 imagery that week (cloud cover &gt; 30%) —
                {" "}{missingCount} of {weeks} weeks affected
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

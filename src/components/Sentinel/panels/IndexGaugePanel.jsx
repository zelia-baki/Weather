import { Gauge } from "lucide-react";
import { META } from "../constants";
import GaugeCard from "./GaugeCard";

export default function IndexGaugePanel({ data, activeIndex = null, onSelect = null }) {
  const history = data?.history || [];
  const last = history[history.length - 1];

  if (!last) return null;

  return (
    <div className="bg-white border border-slate-200 overflow-hidden" role="region" aria-label="Index gauges">
      <div className="px-4 sm:px-6 py-5 border-b border-slate-200">
        <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
          <Gauge size={16} className="text-emerald-600" />
          Index Gauges — Latest Reading
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Snapshot of {last.date} · the needle shows where the value sits within
          each index's natural physical range.
          {onSelect && " Click a gauge to analyse that index."}
        </p>
      </div>
      <div className="p-4 sm:p-6 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {Object.keys(META).map(idx => (
          <GaugeCard
            key={idx}
            idx={idx}
            value={last[idx]?.value}
            raw={last[idx]?.raw}
            tier={last[idx]?.tier}
            active={activeIndex === idx}
            onClick={onSelect ? () => onSelect(idx) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

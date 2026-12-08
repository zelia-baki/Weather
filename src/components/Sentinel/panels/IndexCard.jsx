import { AlertTriangle } from "lucide-react";
import { META } from "../constants";
import TierBadge from "./TierBadge";

export default function IndexCard({ idx, data, active, onClick }) {
  const meta = META[idx];
  const { Icon } = meta;
  const history = data?.history || [];
  const last = history[history.length - 1];
  const val = last?.[idx]?.value;
  const tier = last?.[idx]?.tier;
  const rawVal = last?.[idx]?.raw;
  const forecast = data?.forecast?.[idx]?.[0];

  const Root = onClick ? 'button' : 'div';

  return (
    <Root {...(onClick ? { type: 'button', onClick, 'aria-pressed': active } : {})}
      className={`text-left  p-3 sm:p-4 border transition-all duration-200 w-full min-w-0
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500
        ${active
          ? 'shadow-lg'
          : 'border-slate-200 bg-white hover:border-slate-400'}`}
      style={active ? {
        borderColor: meta.color,
        background: meta.color + '18',
        boxShadow: `0 0 20px ${meta.color}30`,
      } : {}}>

      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div className="flex min-w-0 items-center gap-2">
          <Icon size={18} className="shrink-0" style={{ color: meta.color }} />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm">{meta.label}</p>
            <p className="text-xs text-slate-500 leading-tight">{meta.full}</p>
          </div>
        </div>
        {tier && <TierBadge tier={tier} />}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2 mt-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Current</p>
          <p className="text-xl sm:text-2xl font-black" style={{ color: meta.color }}>
            {val != null ? val.toFixed(4) : '—'}
          </p>
          {rawVal != null && rawVal !== val && (
            <p className="text-xs text-orange-700 font-mono mt-0.5 flex items-center gap-1">
              <AlertTriangle size={10} />
              raw: {rawVal.toFixed(4)}
            </p>
          )}
        </div>
        {forecast && (
          <div className="sm:text-right">
            <p className="text-xs text-slate-500 uppercase tracking-wide">Next Qtr</p>
            <p className="text-base sm:text-lg font-bold text-slate-700">{forecast.value.toFixed(4)}</p>
            <TierBadge tier={forecast.tier} />
          </div>
        )}
      </div>
    </Root>
  );
}
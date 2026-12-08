import { META } from "../constants";

/**
 * Sélecteur de l'indice actif : une puce par indice avec sa dernière valeur.
 * Défile horizontalement sur mobile ; tous les panneaux suivent l'indice choisi.
 */
export default function IndexPicker({ data, active, onChange }) {
  const history = data?.history || [];
  const last = history[history.length - 1];

  return (
    <div role="tablist" aria-label="Active index"
      className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1">
      {Object.entries(META).map(([idx, m]) => {
        const on = idx === active;
        const value = last?.[idx]?.value;
        const tier = last?.[idx]?.tier;
        return (
          <button
            key={idx} type="button" role="tab" aria-selected={on}
            onClick={() => onChange(idx)}
            title={m.full}
            className={`flex shrink-0 snap-start items-center gap-2  border px-3 py-1.5 text-left
              transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500
              ${on ? "" : "border-slate-200 bg-white hover:border-slate-400"}`}
            style={on ? { borderColor: m.color, background: m.color + "26", boxShadow: `0 0 12px ${m.color}33` } : undefined}
          >
            <m.Icon size={14} style={{ color: m.color }} aria-hidden="true" />
            <span className="leading-tight">
              <span className={`block text-xs font-bold ${on ? "text-slate-900" : "text-slate-700"}`}>{m.label}</span>
              <span className="block font-mono text-[11px]" style={{ color: tier?.color || "#94a3b8" }}>
                {value != null ? value.toFixed(3) : "—"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Rendement annuel estimé du café : arbres, fourchette kg/an, années suivantes et hypothèses.
import React from 'react';
import { Coffee } from 'lucide-react';
import { COFFEE, coffeeType, estimateCoffee, isCoffee } from '../../utils/coffeeYield';

const n = (v) => Number(v).toLocaleString('en-US');
const range = (e) => (e.high === 0 ? 'No harvest yet' : `${n(e.low)} – ${n(e.high)} kg`);

export const CoffeeYieldCard = ({ record, cropName, onUse }) => {
  if (!isCoffee(cropName)) return null;
  const est = estimateCoffee(record, cropName);
  if (!est) {
    // Pas d'aide à la saisie en simple lecture
    if (!onUse) return null;
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-600">
        {coffeeType(cropName) ? 'Enter the land size or the number of trees to estimate the yield per year.'
          : 'The yield per year can only be estimated for Robusta or Arabica: record each one separately.'}
      </p>
    );
  }
  const { ref, current } = est;
  return (
    <section aria-label="Estimated coffee yield" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-slate-700">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="inline-flex items-center gap-1.5 font-semibold text-slate-900"><Coffee aria-hidden="true" size={14} /> Estimated yield {current.year}</p>
        <p className="text-sm font-bold tabular-nums text-slate-900">{range(current)}</p>
      </div>
      <p>
        {n(est.trees)} trees {est.counted ? '(recorded)' : `(from land size at ${est.spacing[0]} × ${est.spacing[1]} m)`}
        {est.treesPerHa ? ` · ${n(est.treesPerHa)} trees/ha` : ''}
      </p>
      {!est.counted && !est.spacingKnown && <p>Spacing not recorded: the recommended {ref.spacing} × {ref.spacing} m is assumed.</p>}
      {est.dense && <p className="font-medium text-amber-900">Closer than the recommended {ref.spacing} × {ref.spacing} m: each tree may give less, so this estimate can be too high.</p>}
      {est.projection.length > 0 && (
        <table className="w-full tabular-nums">
          <caption className="sr-only">Estimated yield per year</caption>
          <tbody>
            {est.projection.slice(1).map((y) => (
              <tr key={y.year} className="border-t border-amber-200/70">
                <th scope="row" className="py-1 text-left font-medium">{y.year}</th>
                <td className="py-1 text-right">{range(y)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-slate-500">
        Green coffee, whole year (all seasons). Based on {ref.perTree[0]}–{ref.perTree[1]} kg per {COFFEE[est.type].label} tree (UCDA);{' '}
        {est.ageKnown ? 'first harvest assumed 3 years after planting, full yield from year 5.' : 'no planting date, so trees are assumed fully grown.'}
      </p>
      {onUse && current.mid > 0 && (
        <button type="button" onClick={() => onUse(current.mid)} className="font-semibold text-emerald-800 hover:underline">
          Use {n(current.mid)} kg as expected yield
        </button>
      )}
    </section>
  );
};

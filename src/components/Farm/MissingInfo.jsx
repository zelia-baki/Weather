// Ce qui manque dans un enregistrement farm data, avec son effet, et comment le compléter.
import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { COFFEE, coffeeType, isCoffee } from '../../utils/coffeeYield';

/** Valeur réellement saisie : ni vide, ni 0, ni « unspecified » (valeurs par défaut du serveur). */
export const filled = (v) => v != null && v !== '' && v !== 'unspecified' && Number(v) !== 0;

/** { blocking, other } : ce qui empêche l'estimation du café, puis le reste. */
export const missingInfo = (d, cropName) => {
  const blocking = [], other = [];
  const coffee = isCoffee(cropName);
  const type = coffeeType(cropName);
  const noSize = !filled(d.tilled_land_size) && !filled(d.number_of_tree);
  if (coffee && !type) blocking.push('Coffee type: record Robusta and Arabica separately, each with its own land size.');
  if (noSize) (coffee ? blocking : other).push(coffee ? 'Land size or number of trees.' : 'Land size.');
  if (!filled(d.planting_date)) other.push(type ? 'Planting date: without it, the trees are assumed fully grown.' : 'Planting date.');
  if (type && !filled(d.number_of_tree) && !(filled(d.row_spacing_m) && filled(d.tree_spacing_m))) {
    other.push(`Spacing between trees: without it, ${COFFEE[type].spacing} × ${COFFEE[type].spacing} m is assumed.`);
  }
  if (!filled(d.destination_country)) other.push('Destination country.');
  return { blocking, other, noSize };
};

export const MissingInfo = ({ record, cropName, gpsArea, onComplete }) => {
  const { blocking, other, noSize } = missingInfo(record, cropName);
  if (!blocking.length && !other.length) return null;
  const btn = 'inline-flex min-h-[32px] items-center rounded-lg border px-2.5 font-semibold';
  return (
    <section aria-label={`Missing information for ${cropName}`}
      className={`mt-2 space-y-1.5 rounded-xl border p-3 text-xs text-slate-700 ${blocking.length ? 'border-red-200 bg-red-50/60' : 'border-slate-200 bg-slate-50'}`}>
      <p className={`flex items-center gap-1.5 font-semibold ${blocking.length ? 'text-red-800' : 'text-slate-800'}`}>
        <AlertTriangle aria-hidden="true" size={14} className="shrink-0" />
        {blocking.length ? 'The yield cannot be estimated. Missing:' : 'Missing information'}
      </p>
      <ul className="list-disc space-y-0.5 pl-5">
        {blocking.map((m) => <li key={m} className="font-medium text-red-800">{m}</li>)}
        {other.map((m) => <li key={m}>{m}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={() => onComplete()} className={`${btn} border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800`}>Complete this record</button>
        {noSize && gpsArea > 0 && (
          <button type="button" onClick={() => onComplete({ tilled_land_size: String(gpsArea) })}
            className={`${btn} border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}>Use the GPS boundary: {gpsArea} ha</button>
        )}
      </div>
      {noSize && gpsArea > 0 && <p className="text-slate-500">The boundary can include land without this crop: check the size before saving.</p>}
    </section>
  );
};

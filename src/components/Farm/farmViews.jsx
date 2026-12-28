// Vues « outils » de la page Farms (colonne du milieu) :
// carte de toutes les fermes, données de toutes les fermes, certificats EUDR.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Calendar } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { SearchField, EmptyState, Pagination } from '../ui/nk';
import MapViewAll from '../mapbox/MapViewAll';
import UserStatsCertificate from '../Eudr/UserStatsCertificate';
import { estimateCoffee } from '../../utils/coffeeYield';

const fmtDate = (d) => { if (!d) return '—'; const t = Date.parse(d); return isNaN(t) ? String(d) : new Date(t).toISOString().slice(0, 10); };
const shown = (v) => v != null && v !== '' && v !== 'unspecified' && Number(v) !== 0;

/** Rendement annuel estimé (café Robusta / Arabica seulement). */
const EstimatedYield = ({ record, cropName }) => {
  const e = estimateCoffee(record, cropName);
  if (!e) return <span className="text-slate-400">—</span>;
  return e.current.high === 0 ? 'No harvest yet' : `${e.current.low.toLocaleString('en-US')} – ${e.current.high.toLocaleString('en-US')}`;
};

/** Carte de toutes les fermes, à la hauteur de la colonne. */
export const FarmsMapView = () => (
  <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
    <MapViewAll ownerType="farmer" height="calc(100vh - 13rem)" />
  </div>
);

/** Données de toutes les fermes (48 000+ lignes : pagination et recherche côté serveur). */
export const AllFarmDataView = ({ onOpenFarm }) => {
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [crops, setCrops] = useState([]);
  const timer = useRef(null);

  useEffect(() => { axiosInstance.get('/api/crop/').then((r) => setCrops(r.data?.crops || [])).catch(() => {}); }, []);
  const cropName = useMemo(() => (id) => crops.find((c) => c.id === Number(id))?.name || `Crop #${id}`, [crops]);

  useEffect(() => {
    let alive = true;
    setBusy(true);
    axiosInstance.get('/api/farmdata/', { params: { page, per_page: perPage, ...(query ? { search: query } : {}) } })
      .then((r) => { if (!alive) return; setRows(r.data?.farmdata_list || []); setTotal(r.data?.total || 0); setTotalPages(r.data?.total_pages || 1); setError(''); })
      .catch((e) => { if (alive) { setRows([]); setError(`Could not load farm data (${e.response?.status || 'network'}).`); } })
      .finally(() => alive && setBusy(false));
    return () => { alive = false; };
  }, [page, perPage, query]);

  const onSearch = (e) => {
    const v = e.target.value;
    setSearch(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setPage(1); setQuery(v.trim()); }, 350);
  };

  return (
    <div>
      <div className="mb-4 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <SearchField id="all-farmdata-search" value={search} onChange={onSearch} onClear={() => { setSearch(''); setPage(1); setQuery(''); }}
          busy={busy} label="Search farm data" placeholder="Search by farmer name, farm ID or destination country…" />
        <p className="text-xs text-slate-500">Crops recorded on every farm. Click a row to open the farm on the right and add or edit its data there.</p>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {rows === null ? (
        <div aria-busy="true" className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
          <Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700"/> Loading…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title={query ? 'Nothing matches your search' : 'No farm data yet'} text={query ? 'Try another farmer name or farm ID.' : 'Open a farm and add its crop data in the Data tab.'} />
      ) : (
        <div aria-busy={busy} className={`overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm transition-opacity ${busy ? 'opacity-60' : ''}`}>
          <table className="nk-table whitespace-nowrap">
            <thead>
              <tr>
                <th scope="col">Farm</th>
                <th scope="col">Crop</th>
                <th scope="col">Planted</th>
                <th scope="col">Harvest</th>
                <th scope="col" className="text-right">Land (ha)</th>
                <th scope="col" className="text-right" title="Coffee only: green coffee for this year, from trees, spacing and age">Est. kg/year</th>
                <th scope="col" className="text-right">Expected</th>
                <th scope="col" className="text-right">Actual</th>
                <th scope="col">Destination</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} tabIndex={0} className="cursor-pointer" aria-label={`Open ${d.farm_name || d.farm_id} — ${cropName(d.crop_id)}`}
                  onClick={() => onOpenFarm(d.farm_id)} onKeyDown={(e) => { if (e.key === 'Enter') onOpenFarm(d.farm_id); }}>
                  <td>
                    <p className="font-semibold text-slate-900">{d.farm_name || '—'}</p>
                    <p className="font-mono text-xs text-slate-500">{d.farm_id}</p>
                  </td>
                  <td>{cropName(d.crop_id)}{d.season != null && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">S{d.season}</span>}</td>
                  <td><span className="inline-flex items-center gap-1"><Calendar aria-hidden="true" size={12} className="text-slate-400"/>{fmtDate(d.planting_date)}</span></td>
                  <td>{d.harvest_date ? fmtDate(d.harvest_date) : <span className="text-slate-400">—</span>}</td>
                  <td className="text-right tabular-nums">{shown(d.tilled_land_size) ? d.tilled_land_size : <span className="text-slate-400">—</span>}</td>
                  <td className="text-right tabular-nums"><EstimatedYield record={d} cropName={cropName(d.crop_id)} /></td>
                  <td className="text-right tabular-nums">{shown(d.expected_yield) ? d.expected_yield : <span className="text-slate-400">—</span>}</td>
                  <td className="text-right tabular-nums">{shown(d.actual_yield) ? d.actual_yield : <span className="text-slate-400">—</span>}</td>
                  <td>{shown(d.destination_country) ? d.destination_country : <span className="text-slate-400">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows && rows.length > 0 && (
        <Pagination page={page} totalPages={totalPages} total={total} perPage={perPage}
          onPage={setPage} onPerPage={(n) => { setPerPage(n); setPage(1); }} noun="records" />
      )}
    </div>
  );
};

export const CERT_TYPES = [
  { key: 'all', label: 'All farms', dot: 'bg-slate-400' },
  { key: 'compliant', label: 'Compliant', dot: 'bg-emerald-500' },
  { key: 'likely_compliant', label: 'Likely compliant', dot: 'bg-amber-400' },
  { key: 'not_compliant', label: 'Not compliant', dot: 'bg-red-500' },
];

/** Certificats EUDR (même composant que la page dédiée), type choisi par boutons. */
export const CertificatesView = ({ type, onType }) => (
  <div>
    <div role="group" aria-label="Certificate type" className="mb-4 flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
      {CERT_TYPES.map(({ key, label, dot }) => (
        <button key={key} type="button" aria-pressed={type === key} onClick={() => onType(key)}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors ${
            type === key ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${type === key ? 'bg-white' : dot}`} /> {label}
        </button>
      ))}
    </div>
    <UserStatsCertificate key={type} certificateType={type} embedded />
  </div>
);

// Détail d'une ferme (colonne droite de la page Farms) : onglets
// Overview · Data · Map · Reports · Satellite. Même principe que le détail des cultures.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { Link } from 'react-router-dom';
import {
  IdCard, ClipboardList, Map, BarChart2, Satellite, Loader2, PenLine, Download, Leaf, Radio,
  Phone, MapPin, Users, Calendar, ExternalLink, Plus, Pencil, Trash2, Check,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { area as turfArea } from '@turf/turf';
import { CoffeeYieldCard } from './CoffeeYieldCard';
import { MissingInfo, filled } from './MissingInfo';
import { COFFEE, SPACING_MAX, SPACING_MIN, coffeeType, isCoffee, spacingValid } from '../../utils/coffeeYield';

export const FARM_TABS = [
  { key: 'overview', label: 'Overview', Icon: IdCard },
  { key: 'data', label: 'Data', Icon: ClipboardList },
  { key: 'map', label: 'Map', Icon: Map },
  { key: 'reports', label: 'Reports', Icon: BarChart2 },
  { key: 'satellite', label: 'Satellite', Icon: Satellite },
];

const fmtDate = (d) => { if (!d) return '—'; const t = Date.parse(d); return isNaN(t) ? String(d) : new Date(t).toISOString().slice(0, 10); };

const Row = ({ icon: Icon, label, children }) => (
  <div className="flex items-start gap-3 py-2.5">
    <Icon aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-slate-400" />
    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-0.5 break-words text-sm text-slate-900">{children || <span className="text-slate-400">—</span>}</div>
    </div>
  </div>
);

/** Grande action (lien interne ou bouton) avec icône et description. */
const Action = ({ icon: Icon, title, text, to, state, onClick }) => {
  const cls = 'group flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600';
  const inner = (
    <>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
        <Icon aria-hidden="true" size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-slate-900 group-hover:text-emerald-900">{title}</span>
        <span className="block text-xs text-slate-600">{text}</span>
      </span>
      <ExternalLink aria-hidden="true" size={14} className="mt-1 shrink-0 text-slate-400" />
    </>
  );
  return to ? <Link to={to} state={state} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>;
};

const OverviewTab = ({ farm, groupName, districtName }) => (
  <div className="divide-y divide-slate-100">
    <Row icon={IdCard} label="National ID (NIN)">{farm.cin && <span className="font-mono">{farm.cin}</span>}</Row>
    <Row icon={IdCard} label="Government ID">{farm.government_id && <span className="font-mono">{farm.government_id}</span>}</Row>
    <Row icon={Phone} label="Phone">
      {[farm.phonenumber1 || farm.phonenumber, farm.phonenumber2].filter(Boolean).join(' · ')}
    </Row>
    <Row icon={Users} label="Gender">{farm.gender && <span className="capitalize">{farm.gender}</span>}</Row>
    <Row icon={Users} label="Cooperative">{groupName}</Row>
    <Row icon={MapPin} label="Location">{[farm.subcounty, districtName].filter(Boolean).join(' · ')}</Row>
    <Row icon={MapPin} label="Geolocation (lat, lon)">{farm.geolocation && <span className="font-mono">{farm.geolocation}</span>}</Row>
  </div>
);

// Champs d'un enregistrement « farm data » (même modèle que l'ancienne page Farm Data)
const EMPTY_DATA = {
  crop_id: '', planting_date: '', harvest_date: '', tilled_land_size: '', number_of_tree: '',
  row_spacing_m: '', tree_spacing_m: '',
  land_type: '', season: '', expected_yield: '', actual_yield: '', destination_country: '',
  quality: '', quantity: '', channel_partner: '', customer_name: '', hs_code: '',
};
const dateInput = (d) => { if (!d) return ''; const t = Date.parse(d); return isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10); };
const inputCls = 'h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15';
const F = ({ label, children, wide }) => (
  <label className={`flex flex-col gap-1 text-xs font-semibold text-slate-700 ${wide ? 'col-span-2' : ''}`}>{label}{children}</label>
);

/** Formulaire d'ajout / modification d'un enregistrement (dans l'onglet Data). */
const DataForm = ({ initial, crops, countries, onCancel, onSave }) => {
  const [form, setForm] = useState({ ...EMPTY_DATA, ...initial });
  const [more, setMore] = useState(Boolean(initial?.quality || initial?.quantity || initial?.channel_partner || initial?.customer_name || initial?.hs_code));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const cropName = crops.find((c) => c.id === Number(form.crop_id))?.name || '';
  const coffee = isCoffee(cropName);
  const advised = COFFEE[coffeeType(cropName)]?.spacing;
  const submit = async (e) => {
    e.preventDefault();
    if (!form.crop_id) { setError('Choose the crop.'); return; }
    if (form.planting_date && form.harvest_date && form.harvest_date < form.planting_date) { setError('The harvest date is before the planting date.'); return; }
    if (coffee && !(spacingValid(form.row_spacing_m) && spacingValid(form.tree_spacing_m))) { setError(`Spacing must be between ${SPACING_MIN} and ${SPACING_MAX} metres.`); return; }
    setSaving(true); setError('');
    const ok = await onSave(form);
    setSaving(false);
    if (ok !== true) setError(ok || 'Could not save.');
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
      <div className="grid grid-cols-2 gap-2">
        <F label="Crop *" wide>
          <select value={form.crop_id} onChange={set('crop_id')} className={inputCls} aria-invalid={error === 'Choose the crop.'}>
            <option value="">Choose a crop…</option>
            {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </F>
        <F label="Planting date"><input type="date" value={form.planting_date} onChange={set('planting_date')} className={inputCls} /></F>
        <F label="Harvest date"><input type="date" value={form.harvest_date} onChange={set('harvest_date')} className={inputCls} /></F>
        <F label="Land size (ha)"><input type="number" min="0" step="any" value={form.tilled_land_size} onChange={set('tilled_land_size')} className={inputCls} /></F>
        <F label="Number of trees"><input type="number" min="0" step="1" value={form.number_of_tree} onChange={set('number_of_tree')} className={inputCls} /></F>
        {coffee && (
          <>
            <F label="Between rows (m)"><input type="number" min={SPACING_MIN} max={SPACING_MAX} step="any" value={form.row_spacing_m} onChange={set('row_spacing_m')} placeholder={advised ? `Advised: ${advised}` : ''} className={inputCls} /></F>
            <F label="Between trees (m)"><input type="number" min={SPACING_MIN} max={SPACING_MAX} step="any" value={form.tree_spacing_m} onChange={set('tree_spacing_m')} placeholder={advised ? `Advised: ${advised}` : ''} className={inputCls} /></F>
            <div className="col-span-2">
              <CoffeeYieldCard record={form} cropName={cropName} onUse={(kg) => setForm({ ...form, expected_yield: String(kg) })} />
            </div>
          </>
        )}
        <F label="Expected yield"><input type="number" min="0" step="any" value={form.expected_yield} onChange={set('expected_yield')} className={inputCls} /></F>
        <F label="Actual yield"><input type="number" min="0" step="any" value={form.actual_yield} onChange={set('actual_yield')} className={inputCls} /></F>
        <F label="Season"><input type="number" min="1" step="1" value={form.season} onChange={set('season')} placeholder="1" className={inputCls} /></F>
        <F label="Land type"><input value={form.land_type} onChange={set('land_type')} placeholder="e.g. Owned, Rented" className={inputCls} /></F>
        <F label="Destination country" wide>
          <select value={form.destination_country} onChange={set('destination_country')} className={inputCls}>
            <option value="">—</option>
            {countries.map((c) => <option key={c.id ?? c.nom_en_gb} value={c.nom_en_gb}>{c.nom_en_gb}</option>)}
          </select>
        </F>
      </div>
      <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more}
        className="text-xs font-semibold text-emerald-800 hover:underline">{more ? 'Fewer fields' : 'More fields (quality, quantity, buyer, HS code)'}</button>
      {more && (
        <div className="grid grid-cols-2 gap-2">
          <F label="Quality"><input value={form.quality} onChange={set('quality')} placeholder="e.g. Grade A" className={inputCls} /></F>
          <F label="Quantity"><input type="number" min="0" step="1" value={form.quantity} onChange={set('quantity')} className={inputCls} /></F>
          <F label="Channel partner"><input value={form.channel_partner} onChange={set('channel_partner')} className={inputCls} /></F>
          <F label="Customer"><input value={form.customer_name} onChange={set('customer_name')} className={inputCls} /></F>
          <F label="HS code" wide><input value={form.hs_code} onChange={set('hs_code')} maxLength={10} placeholder="e.g. 090111" className={inputCls} /></F>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
          {saving ? <Loader2 aria-hidden="true" size={15} className="animate-spin"/> : <Check aria-hidden="true" size={15}/>} {initial?.id ? 'Save changes' : 'Add data'}
        </button>
        <button type="button" onClick={onCancel}
          className="inline-flex min-h-[36px] items-center rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
      </div>
    </form>
  );
};

/** Onglet Data : cultures de la ferme, avec ajout / modification / suppression sur place. */
const DataTab = ({ farm, crops, cropName }) => {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);      // 'new' | id | null
  const [prefill, setPrefill] = useState({});         // valeurs proposées à l'ouverture du formulaire
  const [countries, setCountries] = useState([]);
  const [gpsArea, setGpsArea] = useState(null);       // ha, depuis le contour ; null si aucun
  const load = useCallback(async () => {
    try {
      const r = await axiosInstance.get('/api/farmdata/', { params: { farm_id: farm.id } });
      setRows(Array.isArray(r.data) ? r.data : (r.data?.farmdata_list || r.data?.data || []));
      setError('');
    } catch (e) { setRows([]); setError(`Could not load the farm data (${e.response?.status || 'network'}).`); }
  }, [farm.id]);
  useEffect(() => { setRows(null); setEditing(null); load(); }, [load]);
  useEffect(() => { axiosInstance.get('/api/pays/').then((r) => setCountries(r.data?.pays || [])).catch(() => {}); }, []);

  const needsSize = Boolean(rows?.some((d) => !filled(d.tilled_land_size) && !filled(d.number_of_tree)));
  useEffect(() => {
    if (!needsSize) return undefined;
    let alive = true;
    axiosInstance.get(`/api/farm/${encodeURIComponent(farm.id)}/export/polygon`)
      .then((r) => { const ha = turfArea(r.data.geojson) / 10000; if (alive && ha > 0) setGpsArea(Number(ha.toFixed(2))); })
      .catch(() => {});   // pas de contour : rien à proposer
    return () => { alive = false; };
  }, [needsSize, farm.id]);
  const edit = (id, values = {}) => { setPrefill(values); setEditing(id); };

  const save = async (form) => {
    const payload = { ...form, farm_id: farm.id };
    try {
      if (form.id) await axiosInstance.put(`/api/farmdata/${form.id}/edit`, payload);
      else await axiosInstance.post('/api/farmdata/create', payload);
      setEditing(null); await load(); return true;
    } catch (e) { return e.response?.data?.msg || e.message; }
  };
  const remove = async (d) => {
    const ok = (await Swal.fire({ title: `Delete the ${cropName(d.crop_id)} record?`, text: 'This cannot be undone.', icon: 'warning',
      showCancelButton: true, confirmButtonColor: '#dc2626', confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' } })).isConfirmed;
    if (!ok) return;
    try { await axiosInstance.delete(`/api/farmdata/${d.id}/delete`); await load(); }
    catch (e) { setError(e.response?.data?.msg || 'Could not delete this record.'); }
  };
  const toForm = (d) => ({
    ...Object.fromEntries(Object.keys(EMPTY_DATA).map((k) => [k, filled(d[k]) ? d[k] : ''])),
    id: d.id, planting_date: dateInput(d.planting_date), harvest_date: dateInput(d.harvest_date),
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-600">Crops grown on this farm: planting, harvest and yields.</p>
        {editing !== 'new' && (
          <button type="button" onClick={() => setEditing('new')}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800">
            <Plus aria-hidden="true" size={15}/> Add data
          </button>
        )}
      </div>
      {editing === 'new' && <DataForm crops={crops} countries={countries} onCancel={() => setEditing(null)} onSave={save} />}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {rows === null ? (
        <div aria-busy="true" className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600"><Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700"/> Loading…</div>
      ) : rows.length === 0 && editing !== 'new' ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">No crop data recorded for this farm yet.</p>
      ) : rows.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {rows.map((d) => editing === d.id ? (
            <li key={d.id} className="p-2">
              <DataForm initial={{ ...toForm(d), ...prefill }} crops={crops} countries={countries} onCancel={() => setEditing(null)} onSave={save} />
            </li>
          ) : (
            <li key={d.id} className="group px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{cropName(d.crop_id)}</span>
                <span className="flex items-center gap-1">
                  {d.season != null && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">Season {d.season}</span>}
                  <button type="button" onClick={() => edit(d.id)} aria-label={`Edit the ${cropName(d.crop_id)} record`} title="Edit"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Pencil size={14}/></button>
                  <button type="button" onClick={() => remove(d)} aria-label={`Delete the ${cropName(d.crop_id)} record`} title="Delete"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={14}/></button>
                </span>
              </div>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                {d.planting_date && <span className="inline-flex items-center gap-1"><Calendar aria-hidden="true" size={12}/> Planted {fmtDate(d.planting_date)}</span>}
                {d.harvest_date && <span>Harvest {fmtDate(d.harvest_date)}</span>}
                {Number(d.tilled_land_size) > 0 && <span>{d.tilled_land_size} ha</span>}
                {Number(d.number_of_tree) > 0 && <span>{d.number_of_tree} trees</span>}
                {Number(d.row_spacing_m) > 0 && Number(d.tree_spacing_m) > 0 && <span>Spacing {d.row_spacing_m} × {d.tree_spacing_m} m</span>}
                {Number(d.expected_yield) > 0 && <span>Expected {d.expected_yield}</span>}
                {Number(d.actual_yield) > 0 && <span>Actual {d.actual_yield}</span>}
                {filled(d.destination_country) && <span>→ {d.destination_country}</span>}
              </p>
              <div className="mt-2 empty:hidden"><CoffeeYieldCard record={d} cropName={cropName(d.crop_id)} /></div>
              {crops.length > 0 && <MissingInfo record={d} cropName={cropName(d.crop_id)} gpsArea={gpsArea} onComplete={(values) => edit(d.id, values)} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Panneau complet : onglets + contenu (l'en-tête est rendu par la page). */
export const FarmProperties = ({ farm, tab, onTab, groupName, districtName, onExportPolygon, onOpenTool }) => {
  const [crops, setCrops] = useState([]);
  useEffect(() => { axiosInstance.get('/api/crop/').then((r) => setCrops(r.data?.crops || [])).catch(() => {}); }, []);
  const cropName = useMemo(() => (id) => crops.find((c) => c.id === Number(id))?.name || `Crop #${id}`, [crops]);
  const geo = { owner_id: farm.id, owner_type: 'farmer', geolocation: farm.geolocation };
  // Dans la page Farms, l'outil s'affiche au milieu ; ailleurs, lien vers sa page
  const tool = (view, to, state) => (onOpenTool ? { onClick: () => onOpenTool(view) } : { to, state });
  return (
    <>
      <div role="tablist" aria-label={`${farm.name} details`} className="grid grid-cols-5 border-b border-slate-200 px-2">
        {FARM_TABS.map(({ key, label, Icon }) => {
          const active = tab === key;
          return (
            <button key={key} type="button" role="tab" id={`ftab-${key}`} aria-selected={active} aria-controls={`fpanel-${key}`}
              tabIndex={active ? 0 : -1} onClick={() => onTab(key)}
              onKeyDown={(e) => {
                const i = FARM_TABS.findIndex((t) => t.key === key);
                const go = (n) => { onTab(n); document.getElementById(`ftab-${n}`)?.focus(); };
                if (e.key === 'ArrowRight') go(FARM_TABS[(i + 1) % FARM_TABS.length].key);
                if (e.key === 'ArrowLeft') go(FARM_TABS[(i - 1 + FARM_TABS.length) % FARM_TABS.length].key);
              }}
              className={`-mb-px flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 border-b-2 px-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 ${
                active ? 'border-emerald-700 text-emerald-900' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
              <Icon aria-hidden="true" size={16}/>
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`fpanel-${tab}`} aria-labelledby={`ftab-${tab}`} className="p-5">
        {tab === 'overview' && <OverviewTab farm={farm} groupName={groupName} districtName={districtName} />}
        {tab === 'data' && <DataTab key={farm.id} farm={farm} crops={crops} cropName={cropName} />}
        {tab === 'map' && (
          <div className="space-y-2.5">
            <Action icon={Map} title="Open on the map" text="See the farm boundary and its surroundings." {...tool('farm-map', '/mapview', geo)} />
            <Action icon={PenLine} title="Draw or edit the polygon" text="Trace the farm boundary on satellite imagery." {...tool('farm-draw', '/mapbox', geo)} />
            <Action icon={Download} title="Export the polygon" text="Download the boundary as GeoJSON." onClick={onExportPolygon} />
          </div>
        )}
        {tab === 'reports' && (
          <div className="space-y-2.5">
            <Action icon={BarChart2} title="EUDR report" text="Deforestation-free compliance for this farm." {...tool('farm-eudr', '/reportfarmer', { farmId: farm.id })} />
            <Action icon={Leaf} title="Carbon report" text="Carbon stock and emissions of this farm." {...tool('farm-carbon', '/reportcarbon', { farmId: farm.id })} />
          </div>
        )}
        {tab === 'satellite' && (
          <div className="space-y-2.5">
            <Action icon={Radio} title="Satellite index" text="NDVI and other vegetation indices over time." {...tool('farm-sentinel', `/sentinel/farm/${farm.id}`, { farmId: farm.id })} />
            <Action icon={Satellite} title="Imagery" text="Recent satellite images of the farm." {...tool('farm-imagery', `/imagery/farm/${farm.id}`, { farmId: farm.id })} />
          </div>
        )}
      </div>
    </>
  );
};

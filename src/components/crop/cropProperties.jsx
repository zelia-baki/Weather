// Propriétés d'une culture : onglets Varieties | Grades | HS codes | Kc | Irrigation.
// Utilisé par le panneau latéral de CropManager (clic sur une carte).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import { jwtDecode } from 'jwt-decode';
import {
  Plus, Trash2, Loader2, Wheat, Award, FileCheck2, Leaf, Droplets,
  Lock, ExternalLink, Pencil, ArrowUp, ArrowDown,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { Button, formatNumber } from '../ui/nk';

// ── Utilitaires ─────────────────────────────────────────────────────────────
const isAdminUser = () => {
  try { return !!jwtDecode(localStorage.getItem('token') || '').sub?.is_admin; } catch { return false; }
};
const toast = (title, icon = 'success') =>
  Swal.fire({ toast: true, position: 'bottom-end', icon, title, timer: 2000, showConfirmButton: false });
const errMsg = (e) => e.response?.data?.message || e.response?.data?.msg || e.message || 'Something went wrong.';
const confirmDelete = async (what) => (await Swal.fire({
  title: `Delete ${what}?`, text: 'This cannot be undone.', icon: 'warning', showCancelButton: true,
  confirmButtonColor: '#dc2626', confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' },
})).isConfirmed;
// getbycrop renvoie 404 quand la liste est vide : on le traite comme « aucun élément »
const getList = async (url, key) => {
  try { const r = await axiosInstance.get(url); return r.data?.[key] ?? []; }
  catch (e) { if (e.response?.status === 404) return []; throw e; }
};

const inputCls = 'h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15';
const iconBtn = (danger) =>
  `inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-40 ${
    danger ? 'text-slate-500 hover:bg-red-50 hover:text-red-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'}`;

const TABS = [
  { key: 'varieties',  label: 'Varieties',  Icon: Wheat },
  { key: 'grades',     label: 'Grades',     Icon: Award },
  { key: 'hscodes',    label: 'HS codes',   Icon: FileCheck2 },
  { key: 'kc',         label: 'Kc',         Icon: Leaf },
  { key: 'irrigation', label: 'Irrigation', Icon: Droplets },
];

/** Texte modifiable sur place (Entrée enregistre, Échap annule). */
const InlineEdit = ({ value, onSave, type = 'text', label, className = '', children }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  useEffect(() => { if (!editing) setDraft(value ?? ''); }, [value, editing]);
  const commit = async () => {
    const v = String(draft).trim();
    if (v && v !== String(value ?? '')) { if ((await onSave(v)) === false) return; }
    setEditing(false);
  };
  if (editing) {
    return (
      <input autoFocus type={type} step={type === 'number' ? '0.01' : undefined} value={draft} aria-label={label}
        onChange={(e) => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') setEditing(false); }}
        className={`${inputCls} h-9 ${type === 'number' ? 'w-28' : 'max-w-xs'}`} />
    );
  }
  return (
    <button type="button" onClick={() => setEditing(true)} title={`Edit ${label.toLowerCase()}`}
      className={`group inline-flex items-center gap-1.5 rounded-md px-1 -mx-1 text-left transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${className}`}>
      {children ?? value}
      <Pencil aria-hidden="true" size={13} className="text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      <span className="sr-only">Edit {label.toLowerCase()}</span>
    </button>
  );
};

/** Lien vers l'ancienne page complète (recherche sur toutes les cultures). */
const FullPage = ({ to, label = 'Open full page' }) => (
  <Link to={to} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded">
    {label} <ExternalLink aria-hidden="true" size={13}/>
  </Link>
);

/** Bloc commun d'un onglet : formulaire d'ajout + liste. */
const TabShell = ({ title, hint, form, locked, children, footer }) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        {hint && <p className="text-sm text-slate-600">{hint}</p>}
      </div>
      {footer}
    </div>
    {locked ? (
      <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
        <Lock aria-hidden="true" size={14}/> Only administrators can add or change these.
      </p>
    ) : form}
    {children}
  </div>
);

const Row = ({ children, onDelete, deleteLabel }) => (
  <li className="flex items-center gap-3 px-4 py-3">
    <div className="min-w-0 flex-1">{children}</div>
    {onDelete && (
      <button type="button" onClick={onDelete} aria-label={deleteLabel} title="Delete" className={iconBtn(true)}>
        <Trash2 size={16}/>
      </button>
    )}
  </li>
);
const ListBox = ({ items, empty, children }) => (
  items.length === 0
    ? <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">{empty}</p>
    : <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">{children}</ul>
);

// ── Onglets ─────────────────────────────────────────────────────────────────
const VarietiesTab = ({ crop, isAdmin, onCount }) => {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    const list = await getList(`/api/crop-variety/?crop_id=${crop.id}`, 'varieties');
    setItems(list); onCount(list.length);
  }, [crop.id, onCount]);
  useEffect(() => { setItems(null); load().catch((e) => { setItems([]); toast(`Could not load this list (${e.response?.status || 'network'})`, 'error'); }); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast('Enter the variety name', 'error'); return; }
    setSaving(true);
    try {
      await axiosInstance.post('/api/crop-variety/create', { crop_id: crop.id, name: form.name.trim(), description: form.description.trim() });
      setForm({ name: '', description: '' }); await load(); toast('Variety added');
    } catch (er) { toast(errMsg(er), 'error'); } finally { setSaving(false); }
  };
  const save = async (v, patch) => {
    try {
      await axiosInstance.put(`/api/crop-variety/${v.id}/edit`, { crop_id: crop.id, name: v.name, description: v.description || '', ...patch });
      await load(); toast('Saved'); return true;
    } catch (er) { toast(errMsg(er), 'error'); return false; }
  };
  const remove = async (v) => {
    if (!(await confirmDelete(`variety "${v.name}"`))) return;
    try { await axiosInstance.delete(`/api/crop-variety/${v.id}/delete`); await load(); toast('Variety deleted'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };

  return (
    <TabShell title="Varieties" hint={`Varieties of ${crop.name}, used in stamps, receipts and grades.`} locked={!isAdmin}
      footer={<FullPage to="/varietymanager" label="All varieties" />}
      form={(
        <form onSubmit={add} className="grid grid-cols-2 gap-2 [&>button]:col-span-2">
          <label htmlFor="new-variety" className="sr-only">New variety name</label>
          <input id="new-variety" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Variety name, e.g. Robusta clone 1" className={inputCls} />
          <label htmlFor="new-variety-desc" className="sr-only">Description (optional)</label>
          <input id="new-variety-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description (optional)" className={inputCls} />
          <Button type="submit" icon={saving ? Loader2 : Plus} disabled={saving}>Add</Button>
        </form>
      )}>
      {items === null ? <Spinner/> : (
        <ListBox items={items} empty="No varieties yet.">
          {items.map((v) => (
            <Row key={v.id} onDelete={isAdmin ? () => remove(v) : null} deleteLabel={`Delete variety ${v.name}`}>
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin
                  ? <InlineEdit value={v.name} label="Variety name" onSave={(n) => save(v, { name: n })} className="font-semibold text-slate-900" />
                  : <span className="font-semibold text-slate-900">{v.name}</span>}
                {isAdmin ? (
                  <button type="button" onClick={() => save(v, { is_active: !v.is_active })} aria-pressed={v.is_active}
                    title={v.is_active ? 'Click to deactivate' : 'Click to activate'}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset transition-colors ${
                      v.is_active ? 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100' : 'bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200'}`}>
                    {v.is_active ? 'Active' : 'Inactive'}
                  </button>
                ) : !v.is_active && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">Inactive</span>}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {isAdmin
                  ? <InlineEdit value={v.description || ''} label="Description" onSave={(d) => save(v, { description: d })}>
                      {v.description || <span className="italic text-slate-400">Add a description</span>}
                    </InlineEdit>
                  : v.description}
              </div>
            </Row>
          ))}
        </ListBox>
      )}
    </TabShell>
  );
};

const GradesTab = ({ crop, isAdmin, onCount }) => {
  const [items, setItems] = useState(null);
  const [varieties, setVarieties] = useState([]);
  const [form, setForm] = useState({ grade_value: '', variety_id: '', description: '' });
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    // Tous les grades de la culture, y compris ceux propres à une variété
    // (getbycrop ne renvoie que les grades « applicables » sans variété)
    const list = await getList(`/api/grade/?crop_id=${crop.id}`, 'grades');
    list.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);
    setItems(list); onCount(list.length);
  }, [crop.id, onCount]);
  useEffect(() => {
    setItems(null); load().catch((e) => { setItems([]); toast(`Could not load this list (${e.response?.status || 'network'})`, 'error'); });
    getList(`/api/crop-variety/?crop_id=${crop.id}`, 'varieties').then(setVarieties).catch(() => {});
  }, [load, crop.id]);

  const payload = (g, patch) => ({
    crop_id: crop.id, grade_value: g.grade_value, description: g.description || '',
    variety_id: g.variety_id ?? null, sort_order: g.sort_order ?? 0, ...patch,
  });
  const add = async (e) => {
    e.preventDefault();
    if (!form.grade_value.trim()) { toast('Enter the grade', 'error'); return; }
    setSaving(true);
    try {
      const next = Math.max(0, ...(items || []).map((g) => g.sort_order ?? 0)) + 1;
      await axiosInstance.post('/api/grade/create', { crop_id: crop.id, ...form, variety_id: form.variety_id || null, sort_order: next });
      setForm({ grade_value: '', variety_id: form.variety_id, description: '' }); await load(); toast('Grade added');
    } catch (er) { toast(errMsg(er), 'error'); } finally { setSaving(false); }
  };
  const save = async (g, patch) => {
    try { await axiosInstance.put(`/api/grade/${g.id}/edit`, payload(g, patch)); await load(); toast('Saved'); return true; }
    catch (er) { toast(errMsg(er), 'error'); return false; }
  };
  // Priorité : échange l'ordre avec le grade voisin (numérotation 1..n réécrite au besoin)
  const move = async (i, dir) => {
    const list = items.slice();
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    setItems(list);
    try {
      await Promise.all(list.map((g, k) => (g.sort_order === k + 1 ? null
        : axiosInstance.put(`/api/grade/${g.id}/edit`, payload(g, { sort_order: k + 1 })))).filter(Boolean));
      await load();
    } catch (er) { toast(errMsg(er), 'error'); await load(); }
  };
  const remove = async (g) => {
    if (!(await confirmDelete(`grade "${g.grade_value}"`))) return;
    try { await axiosInstance.delete(`/api/grade/${g.id}/delete`); await load(); toast('Grade deleted'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };

  return (
    <TabShell title="Grades" hint="Quality grades, from best (1) to lowest. Use the arrows to change the order. Leave the variety on “All varieties” for a grade that applies to every variety." locked={!isAdmin}
      footer={<FullPage to="/grademanager" label="All grades" />}
      form={(
        <form onSubmit={add} className="grid grid-cols-2 gap-2 [&>button]:col-span-2">
          <label className="sr-only" htmlFor="new-grade">Grade</label>
          <input id="new-grade" value={form.grade_value} onChange={(e) => setForm({ ...form, grade_value: e.target.value })} placeholder="Grade, e.g. A1, Premium" className={inputCls} />
          <label className="sr-only" htmlFor="new-grade-variety">Variety</label>
          <select id="new-grade-variety" value={form.variety_id} onChange={(e) => setForm({ ...form, variety_id: e.target.value })} className={inputCls}>
            <option value="">All varieties</option>
            {varieties.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          <label className="sr-only" htmlFor="new-grade-desc">Description (optional)</label>
          <input id="new-grade-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description (optional)" className={inputCls} />
          <Button type="submit" icon={saving ? Loader2 : Plus} disabled={saving}>Add</Button>
        </form>
      )}>
      {items === null ? <Spinner/> : (
        <ListBox items={items} empty="No grades yet.">
          {items.map((g, i) => (
            <Row key={g.id} onDelete={isAdmin ? () => remove(g) : null} deleteLabel={`Delete grade ${g.grade_value}`}>
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <span className="flex flex-col">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${g.grade_value} up`}
                      className="flex h-5 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"><ArrowUp size={13}/></button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${g.grade_value} down`}
                      className="flex h-5 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"><ArrowDown size={13}/></button>
                  </span>
                )}
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold tabular-nums text-slate-600" title="Priority">{i + 1}</span>
                {isAdmin
                  ? <InlineEdit value={g.grade_value} label="Grade" onSave={(v) => save(g, { grade_value: v })} className="font-semibold text-slate-900" />
                  : <span className="font-semibold text-slate-900">{g.grade_value}</span>}
                {isAdmin ? (
                  <select value={g.variety_id ?? ''} aria-label={`Variety of grade ${g.grade_value}`}
                    onChange={(e) => save(g, { variety_id: e.target.value || null })}
                    className="h-7 rounded-full border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20">
                    <option value="">All varieties</option>
                    {varieties.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                ) : <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{g.variety_name || 'All varieties'}</span>}
              </div>
              <div className={`mt-0.5 text-xs text-slate-500 ${isAdmin ? 'ml-[4.25rem]' : 'ml-8'}`}>
                {isAdmin
                  ? <InlineEdit value={g.description || ''} label="Description" onSave={(d) => save(g, { description: d })}>
                      {g.description || <span className="italic text-slate-400">Add a description</span>}
                    </InlineEdit>
                  : g.description}
              </div>
            </Row>
          ))}
        </ListBox>
      )}
    </TabShell>
  );
};

const HSCodesTab = ({ crop, onCount }) => {
  const [linked, setLinked] = useState(null);
  const [all, setAll] = useState([]);
  const [pick, setPick] = useState('');
  const load = useCallback(async () => {
    const list = await getList(`/api/hscode/getbycrop/${crop.id}`, 'hscodes');
    setLinked(list); onCount(list.length);
  }, [crop.id, onCount]);
  useEffect(() => {
    setLinked(null); load().catch((e) => { setLinked([]); toast(`Could not load this list (${e.response?.status || 'network'})`, 'error'); });
    axiosInstance.get('/api/hscode/').then((r) => setAll(r.data.hscodes || [])).catch(() => {});
  }, [load]);
  const linkedIds = new Set((linked || []).map((h) => h.id));
  const link = async (e) => {
    e.preventDefault();
    if (!pick) { toast('Choose an HS code to link', 'error'); return; }
    try { await axiosInstance.post(`/api/hscode/${pick}/link/${crop.id}`); setPick(''); await load(); toast('HS code linked'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };
  const unlink = async (h) => {
    try { await axiosInstance.delete(`/api/hscode/${h.id}/unlink/${crop.id}`); await load(); toast('HS code removed'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };
  return (
    <TabShell title="HS codes" hint="Customs codes declared for this crop in EUDR due diligence statements."
      footer={<Link to="/hscodemanager" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline">Manage all HS codes <ExternalLink aria-hidden="true" size={13}/></Link>}
      form={(
        <form onSubmit={link} className="flex gap-2">
          <label className="sr-only" htmlFor="link-hs">HS code to link</label>
          <select id="link-hs" value={pick} onChange={(e) => setPick(e.target.value)} className={inputCls}>
            <option value="">Choose an HS code to link…</option>
            {all.filter((h) => !linkedIds.has(h.id)).map((h) => (
              <option key={h.id} value={h.id}>{h.code} — {h.eudr_commodity} · {h.description.slice(0, 70)}</option>
            ))}
          </select>
          <Button type="submit" icon={Plus}>Link</Button>
        </form>
      )}>
      {linked === null ? <Spinner/> : (
        <ListBox items={linked} empty="No HS code linked: this crop cannot be declared in a DDS yet.">
          {linked.map((h) => (
            <Row key={h.id} onDelete={() => unlink(h)} deleteLabel={`Unlink HS code ${h.code}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-slate-900">{h.code}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{h.eudr_commodity}</span>
                {h.traces_valid === true && <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">Accepted by TRACES</span>}
                {h.traces_valid === false && <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">Refused by TRACES</span>}
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{h.description}</p>
            </Row>
          ))}
        </ListBox>
      )}
    </TabShell>
  );
};

// Mêmes valeurs que l'ancienne page (données existantes) ; tout autre nom = stade personnalisé
const KC_STAGES = [
  { value: 'Initial', label: 'Initial' }, { value: 'Mid', label: 'Mid-season' },
  { value: 'Late', label: 'Late-season' }, { value: 'End', label: 'End' },
];
const KcTab = ({ crop, onCount }) => {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState({ stage: 'Initial', custom: '', kc_value: '' });
  const load = useCallback(async () => {
    const list = await getList(`/api/kc/getbycrop/${crop.id}`, 'kc_value');
    setItems(list); onCount(list.length);
  }, [crop.id, onCount]);
  useEffect(() => { setItems(null); load().catch((e) => { setItems([]); toast(`Could not load this list (${e.response?.status || 'network'})`, 'error'); }); }, [load]);
  const stageName = form.stage === 'Custom' ? form.custom.trim() : form.stage;
  const valid = stageName && Number(form.kc_value) > 0;
  const add = async (e) => {
    e.preventDefault();
    if (!stageName) { toast('Enter the stage name', 'error'); return; }
    if (!(Number(form.kc_value) > 0)) { toast('Kc must be greater than 0', 'error'); return; }
    try { await axiosInstance.post('/api/kc/create', { crop_id: crop.id, stage: stageName, kc_value: Number(form.kc_value) }); setForm({ ...form, custom: '', kc_value: '' }); await load(); toast('Kc added'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };
  const save = async (k, patch) => {
    const next = { crop_id: crop.id, stage: k.stage, kc_value: k.kc_value, ...patch };
    if (!(Number(next.kc_value) > 0)) { toast('Kc must be greater than 0', 'error'); return false; }
    if (!String(next.stage).trim()) { toast('Enter a stage name', 'error'); return false; }
    try { await axiosInstance.put(`/api/kc/${k.id}/edit`, { ...next, kc_value: Number(next.kc_value) }); await load(); toast('Saved'); return true; }
    catch (er) { toast(errMsg(er), 'error'); return false; }
  };
  const remove = async (k) => {
    if (!(await confirmDelete(`the ${k.stage} Kc`))) return;
    try { await axiosInstance.delete(`/api/kc/${k.id}/delete`); await load(); toast('Kc deleted'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };
  const label = (st) => KC_STAGES.find((x) => x.value === st)?.label || st;
  return (
    <TabShell title="Crop coefficients (Kc)" hint="Kc by growth stage: crop water need = Kc × reference evapotranspiration (ET₀)."
      footer={<FullPage to="/cropcoefficientmanager" label="All Kc values" />}
      form={(
        <form onSubmit={add} className="grid grid-cols-2 gap-2 [&>button]:col-span-2">
          <label className="sr-only" htmlFor="kc-stage">Growth stage</label>
          <select id="kc-stage" value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} className={inputCls}>
            {KC_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            <option value="Custom">Custom stage…</option>
          </select>
          {form.stage === 'Custom' ? (
            <>
              <label className="sr-only" htmlFor="kc-custom">Custom stage name</label>
              <input id="kc-custom" value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value })} placeholder="Stage name" className={inputCls} />
            </>
          ) : null}
          <label className="sr-only" htmlFor="kc-value">Kc value</label>
          <input id="kc-value" type="number" step="0.01" min="0" value={form.kc_value} onChange={(e) => setForm({ ...form, kc_value: e.target.value })} placeholder="Kc, e.g. 0.85" className={inputCls} />
          <Button type="submit" icon={Plus}>Add</Button>
        </form>
      )}>
      {items === null ? <Spinner/> : (
        <ListBox items={items} empty="No Kc values yet.">
          {items.map((k) => (
            <Row key={k.id} onDelete={() => remove(k)} deleteLabel={`Delete ${k.stage} Kc`}>
              <div className="flex items-center justify-between gap-3">
                <InlineEdit value={k.stage} label="Stage" onSave={(v) => save(k, { stage: v })} className="font-medium text-slate-800">
                  {label(k.stage)}
                </InlineEdit>
                <InlineEdit value={k.kc_value} type="number" label="Kc value" onSave={(v) => save(k, { kc_value: v })} className="font-bold tabular-nums text-slate-900" />
              </div>
            </Row>
          ))}
        </ListBox>
      )}
    </TabShell>
  );
};

const IrrigationTab = ({ crop, onCount }) => {
  const [items, setItems] = useState(null);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ farm_id: '', irrigation_date: today, water_applied: '', method: '' });
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    const list = await getList(`/api/irrigation/getbycrop/${crop.id}`, 'irrigation');
    list.sort((a, b) => String(b.irrigation_date).localeCompare(String(a.irrigation_date)));
    setItems(list); onCount(list.length);
  }, [crop.id, onCount]);
  useEffect(() => { setItems(null); load().catch((e) => { setItems([]); toast(`Could not load this list (${e.response?.status || 'network'})`, 'error'); }); }, [load]);
  const valid = form.farm_id.trim() && form.irrigation_date && Number(form.water_applied) > 0 && form.method.trim();
  const add = async (e) => {
    e.preventDefault();
    if (!valid) { toast('Farm, date, water and method are required', 'error'); return; }
    setSaving(true);
    try {
      await axiosInstance.post('/api/irrigation/create', { crop_id: crop.id, ...form, farm_id: form.farm_id.trim(), method: form.method.trim() });
      setForm({ ...form, water_applied: '' }); await load(); toast('Irrigation logged');
    } catch (er) { toast(errMsg(er), 'error'); } finally { setSaving(false); }
  };
  const save = async (r, patch) => {
    const d = String(r.irrigation_date || '');
    const date = /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : (isNaN(Date.parse(d)) ? d : new Date(d).toISOString().slice(0, 10));
    try {
      await axiosInstance.put(`/api/irrigation/${r.id}/edit`, { crop_id: crop.id, farm_id: r.farm_id, irrigation_date: date, water_applied: r.water_applied, method: r.method, ...patch });
      await load(); toast('Saved'); return true;
    } catch (er) { toast(errMsg(er), 'error'); return false; }
  };
  const remove = async (r) => {
    if (!(await confirmDelete('this irrigation record'))) return;
    try { await axiosInstance.delete(`/api/irrigation/${r.id}/delete`); await load(); toast('Record deleted'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };
  const total = (items || []).reduce((s, r) => s + (Number(r.water_applied) || 0), 0);
  const fmtDate = (d) => { const t = Date.parse(d); return isNaN(t) ? String(d) : new Date(t).toISOString().slice(0, 10); };
  return (
    <TabShell title="Irrigation" hint={items?.length ? `${formatNumber(items.length)} events · ${formatNumber(Math.round(total))} L applied in total.` : 'Irrigation events logged on farms growing this crop.'}
      footer={<FullPage to="/irrigationmanager" label="All irrigation" />}
      form={(
        <form onSubmit={add} className="grid grid-cols-2 gap-2 [&>button]:col-span-2">
          <label className="sr-only" htmlFor="irr-farm">Farm ID</label>
          <input id="irr-farm" value={form.farm_id} onChange={(e) => setForm({ ...form, farm_id: e.target.value })} placeholder="Farm ID, e.g. WAK0001" className={inputCls} />
          <label className="sr-only" htmlFor="irr-date">Irrigation date</label>
          <input id="irr-date" type="date" value={form.irrigation_date} onChange={(e) => setForm({ ...form, irrigation_date: e.target.value })} className={inputCls} />
          <label className="sr-only" htmlFor="irr-water">Water applied (L)</label>
          <input id="irr-water" type="number" min="0" step="any" value={form.water_applied} onChange={(e) => setForm({ ...form, water_applied: e.target.value })} placeholder="Water (L)" className={inputCls} />
          <label className="sr-only" htmlFor="irr-method">Irrigation method</label>
          <input id="irr-method" list="irr-methods" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} placeholder="Method: Drip, Sprinkler…" className={inputCls} />
          <datalist id="irr-methods"><option value="Drip"/><option value="Sprinkler"/><option value="Flood"/><option value="Furrow"/><option value="Manual"/></datalist>
          <Button type="submit" icon={saving ? Loader2 : Plus} disabled={saving}>Log</Button>
        </form>
      )}>
      {items === null ? <Spinner/> : (
        <ListBox items={items} empty="No irrigation logged for this crop.">
          {items.slice(0, 100).map((r) => (
            <Row key={r.id} onDelete={() => remove(r)} deleteLabel="Delete irrigation record">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="font-semibold tabular-nums text-slate-900">{fmtDate(r.irrigation_date)}</span>
                <span className="text-slate-700">Farm #{r.farm_id}</span>
                <span className="inline-flex items-center gap-1 tabular-nums text-slate-700">
                  <InlineEdit value={r.water_applied} type="number" label="Water applied" onSave={(v) => save(r, { water_applied: v })} className="font-semibold">
                    {r.water_applied} L
                  </InlineEdit>
                </span>
                <InlineEdit value={r.method} label="Method" onSave={(v) => save(r, { method: v })} className="text-xs font-medium text-sky-800">
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5">{r.method}</span>
                </InlineEdit>
              </div>
            </Row>
          ))}
        </ListBox>
      )}
    </TabShell>
  );
};

const Spinner = () => (
  <div aria-busy="true" className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
    <Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700"/> Loading…
  </div>
);

// ── Onglets + panneau ───────────────────────────────────────────────────────
export { TABS, InlineEdit };

/** Onglets des propriétés d'une culture (barre d'onglets + contenu). */
export const CropProperties = ({ crop, tab, onTab, onCounts }) => {
  const isAdmin = useMemo(isAdminUser, []);
  const [counts, setCounts] = useState({});
  useEffect(() => { setCounts({}); }, [crop.id]);
  useEffect(() => { onCounts?.(crop.id, counts); }, [counts]); // eslint-disable-line react-hooks/exhaustive-deps
  const onCount = useCallback((k) => (n) => setCounts((c) => (c[k] === n ? c : { ...c, [k]: n })), []);
  const setters = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, onCount(t.key)])), [onCount]);
  return (
    <>
      <div role="tablist" aria-label={`${crop.name} properties`} className="grid grid-cols-5 border-b border-slate-200 px-2">
        {TABS.map(({ key, label, Icon }) => {
          const active = tab === key;
          return (
            <button key={key} type="button" role="tab" id={`tab-${key}`} aria-selected={active} aria-controls={`panel-${key}`}
              tabIndex={active ? 0 : -1} onClick={() => onTab(key)}
              onKeyDown={(e) => {
                const i = TABS.findIndex((t) => t.key === key);
                const go = (n) => { onTab(n); document.getElementById(`tab-${n}`)?.focus(); };
                if (e.key === 'ArrowRight') go(TABS[(i + 1) % TABS.length].key);
                if (e.key === 'ArrowLeft') go(TABS[(i - 1 + TABS.length) % TABS.length].key);
              }}
              className={`-mb-px flex min-h-[56px] min-w-0 flex-col items-center justify-center gap-1 border-b-2 px-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 ${
                active ? 'border-emerald-700 text-emerald-900' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
              <span className="flex items-center gap-1">
                <Icon aria-hidden="true" size={16}/>
                {counts[key] !== undefined && (
                  <span className={`rounded-full px-1.5 text-[11px] leading-4 tabular-nums ${active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600'}`}>{counts[key]}</span>
                )}
              </span>
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="p-5">
        {tab === 'varieties'  && <VarietiesTab  key={crop.id} crop={crop} isAdmin={isAdmin} onCount={setters.varieties} />}
        {tab === 'grades'     && <GradesTab     key={crop.id} crop={crop} isAdmin={isAdmin} onCount={setters.grades} />}
        {tab === 'hscodes'    && <HSCodesTab    key={crop.id} crop={crop} onCount={setters.hscodes} />}
        {tab === 'kc'         && <KcTab         key={crop.id} crop={crop} onCount={setters.kc} />}
        {tab === 'irrigation' && <IrrigationTab key={crop.id} crop={crop} onCount={setters.irrigation} />}
      </div>
    </>
  );
};

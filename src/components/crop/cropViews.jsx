// Vues « toutes cultures » de la page Crops (colonne du milieu) :
// Varieties · Grades · HS codes · Kc · Irrigation. Remplacent les pages dédiées
// (VarietyManager, GradeManager, HSCodeManager, CropCoefficientManager, IrrigationManager).
// Un clic sur une ligne affiche la culture concernée dans le détail à droite, sur le bon onglet.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { jwtDecode } from 'jwt-decode';
import { Trash2, Loader2, Plus, Pencil, X, Check } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { Button, SearchField, EmptyState, Pagination, formatNumber } from '../ui/nk';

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
const iconBtn = 'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600';
const inputCls = 'h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15';
const fmtDate = (d) => { const t = Date.parse(d); return isNaN(t) ? String(d ?? '') : new Date(t).toISOString().slice(0, 10); };

/** Charge une liste (GET url → data[key]) ; recharge via reload(). */
const useList = (url, key) => {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    try { const r = await axiosInstance.get(url); setItems(r.data?.[key] ?? []); setError(''); }
    catch (e) { setItems([]); setError(`Could not load this list (${e.response?.status || 'network'}).`); }
  }, [url, key]);
  useEffect(() => { reload(); }, [reload]);
  return [items, reload, error];
};

/**
 * Cadre commun : recherche, filtres optionnels, tableau paginé, vide / chargement.
 * columns : [{ label, align, render(row) }] ; onRow(row) : clic sur la ligne.
 */
const ListView = ({ id, items, error, placeholder, match, columns, onRow, rowLabel, toolbar, empty, noun }) => {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const filtered = useMemo(() => (items || []).filter((r) => !q.trim() || match(r, q.trim().toLowerCase())), [items, q, match]);
  useEffect(() => { setPage(1); }, [q, perPage]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safe = Math.min(page, totalPages);
  const rows = filtered.slice((safe - 1) * perPage, safe * perPage);
  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <SearchField id={`${id}-search`} value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} label={placeholder} placeholder={placeholder} />
        {toolbar}
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {items === null ? (
        <div aria-busy="true" className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
          <Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700"/> Loading…
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title={q ? 'Nothing matches your search' : empty.title} text={q ? 'Try another word.' : empty.text} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="nk-table">
            <thead>
              <tr>{columns.map((c) => <th key={c.label} scope="col" className={c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? 'cursor-pointer' : ''}
                  tabIndex={onRow ? 0 : undefined} aria-label={onRow ? rowLabel?.(r) : undefined}
                  onKeyDown={onRow ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onRow(r); } : undefined}>
                  {columns.map((c) => (
                    <td key={c.label} className={c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''}
                      onClick={c.stop ? (e) => e.stopPropagation() : undefined}>
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {items && filtered.length > 0 && (
        <Pagination page={safe} totalPages={totalPages} total={filtered.length} perPage={perPage}
          onPage={setPage} onPerPage={setPerPage} perPageOptions={[10, 25, 50, 100]} noun={noun} />
      )}
    </div>
  );
};

/** Bouton « New … » + formulaire d'ajout (culture pré-remplie avec celle sélectionnée à droite). */
const AddForm = ({ label, crops, cropId, setCropId, onSubmit, saving, children, locked }) => {
  const [open, setOpen] = useState(false);
  if (locked) return <p className="text-xs text-slate-500">Only administrators can add these.</p>;
  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span />
        <Button icon={Plus} onClick={() => setOpen(true)} className="min-h-[36px]">{label}</Button>
      </div>
    );
  }
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await onSubmit()) setOpen(false); }}
      className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 sm:grid-cols-2 xl:grid-cols-4">
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
        Crop *
        <select value={cropId} onChange={(e) => setCropId(e.target.value)} className={inputCls}>
          <option value="">Choose a crop…</option>
          {crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {children}
      <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-4">
        <Button type="submit" icon={saving ? Loader2 : Check} disabled={saving}>{saving ? 'Saving…' : label.replace(/^New/, 'Add')}</Button>
        <Button variant="secondary" icon={X} onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
};
const LabeledInput = ({ label, ...props }) => (
  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
    {label}
    <input {...props} className={inputCls} />
  </label>
);

const Hint = ({ children }) => <p className="text-xs text-slate-500">{children}</p>;
const Pill = ({ children, tone = 'slate' }) => {
  const t = { slate: 'bg-slate-100 text-slate-700', emerald: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200',
    red: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200', sky: 'bg-sky-50 text-sky-800' }[tone];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
};

const useAdd = (defaultCropId) => {
  const [cropId, setCropId] = useState(defaultCropId ? String(defaultCropId) : '');
  useEffect(() => { if (defaultCropId) setCropId(String(defaultCropId)); }, [defaultCropId]);
  const [saving, setSaving] = useState(false);
  return { cropId, setCropId, saving, setSaving };
};
const need = (ok, msg) => { if (!ok) toast(msg, 'error'); return ok; };

// ── Varieties ───────────────────────────────────────────────────────────────
export const VarietiesView = ({ cropName, onOpen, onChanged, crops = [], defaultCropId }) => {
  const isAdmin = useMemo(isAdminUser, []);
  const [items, reload, error] = useList('/api/crop-variety/', 'varieties');
  const add = useAdd(defaultCropId);
  const [form, setForm] = useState({ name: '', description: '' });
  const create = async () => {
    if (!need(add.cropId, 'Choose a crop') || !need(form.name.trim(), 'Enter the variety name')) return false;
    add.setSaving(true);
    try {
      await axiosInstance.post('/api/crop-variety/create', { crop_id: Number(add.cropId), name: form.name.trim(), description: form.description.trim() });
      setForm({ name: '', description: '' }); await reload(); onChanged?.(); toast('Variety added'); return true;
    } catch (e) { toast(errMsg(e), 'error'); return false; } finally { add.setSaving(false); }
  };
  const toggle = async (v) => {
    try { await axiosInstance.put(`/api/crop-variety/${v.id}/edit`, { crop_id: v.crop_id, name: v.name, description: v.description || '', is_active: !v.is_active }); await reload(); toast('Saved'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  const remove = async (v) => {
    if (!(await confirmDelete(`variety "${v.name}"`))) return;
    try { await axiosInstance.delete(`/api/crop-variety/${v.id}/delete`); await reload(); onChanged?.(); toast('Variety deleted'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  return (
    <ListView id="all-varieties" items={items} error={error} noun="varieties" placeholder="Search a variety or crop…"
      match={(v, q) => `${v.name} ${v.crop_name || cropName(v.crop_id)} ${v.description || ''}`.toLowerCase().includes(q)}
      toolbar={(
        <>
          <AddForm label="New variety" crops={crops} {...add} onSubmit={create} locked={!isAdmin}>
            <LabeledInput label="Variety name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Robusta clone 1" />
            <LabeledInput label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" />
          </AddForm>
          <Hint>Click a row to open its crop on the right and edit it there.</Hint>
        </>
      )}
      empty={{ title: 'No varieties yet', text: 'Open a crop and add its varieties in the panel on the right.' }}
      onRow={(v) => onOpen(v.crop_id, 'varieties')} rowLabel={(v) => `Open ${v.crop_name || cropName(v.crop_id)} — variety ${v.name}`}
      columns={[
        { label: 'Variety', render: (v) => <span className="font-semibold text-slate-900">{v.name}</span> },
        { label: 'Crop', render: (v) => v.crop_name || cropName(v.crop_id) },
        { label: 'Description', render: (v) => <span className="line-clamp-1 max-w-md text-slate-600">{v.description || '—'}</span> },
        { label: 'Status', stop: true, render: (v) => isAdmin
          ? <button type="button" onClick={() => toggle(v)} aria-pressed={v.is_active} title={v.is_active ? 'Click to deactivate' : 'Click to activate'}>
              <Pill tone={v.is_active ? 'emerald' : 'slate'}>{v.is_active ? 'Active' : 'Inactive'}</Pill>
            </button>
          : <Pill tone={v.is_active ? 'emerald' : 'slate'}>{v.is_active ? 'Active' : 'Inactive'}</Pill> },
        { label: 'Actions', align: 'right', stop: true, render: (v) => isAdmin &&
          <button type="button" onClick={() => remove(v)} aria-label={`Delete variety ${v.name}`} title="Delete" className={iconBtn}><Trash2 size={15}/></button> },
      ]} />
  );
};

// ── Grades ──────────────────────────────────────────────────────────────────
export const GradesView = ({ cropName, onOpen, onChanged, crops = [], defaultCropId }) => {
  const isAdmin = useMemo(isAdminUser, []);
  const [items, reload, error] = useList('/api/grade/', 'grades');
  const add = useAdd(defaultCropId);
  const [form, setForm] = useState({ grade_value: '', variety_id: '', description: '' });
  const [varieties, setVarieties] = useState([]);
  useEffect(() => {
    setForm((f) => ({ ...f, variety_id: '' }));
    if (!add.cropId) { setVarieties([]); return; }
    axiosInstance.get(`/api/crop-variety/?crop_id=${add.cropId}`).then((r) => setVarieties(r.data?.varieties || [])).catch(() => setVarieties([]));
  }, [add.cropId]);
  const create = async () => {
    if (!need(add.cropId, 'Choose a crop') || !need(form.grade_value.trim(), 'Enter the grade')) return false;
    add.setSaving(true);
    try {
      const next = Math.max(0, ...(items || []).filter((g) => String(g.crop_id) === String(add.cropId)).map((g) => g.sort_order ?? 0)) + 1;
      await axiosInstance.post('/api/grade/create', { crop_id: Number(add.cropId), grade_value: form.grade_value.trim(),
        variety_id: form.variety_id || null, description: form.description.trim(), sort_order: next });
      setForm({ grade_value: '', variety_id: form.variety_id, description: '' }); await reload(); onChanged?.(); toast('Grade added'); return true;
    } catch (e) { toast(errMsg(e), 'error'); return false; } finally { add.setSaving(false); }
  };
  const sorted = useMemo(() => items && [...items].sort((a, b) =>
    String(a.crop_name || cropName(a.crop_id)).localeCompare(String(b.crop_name || cropName(b.crop_id))) || (a.sort_order ?? 0) - (b.sort_order ?? 0)), [items, cropName]);
  const remove = async (g) => {
    if (!(await confirmDelete(`grade "${g.grade_value}"`))) return;
    try { await axiosInstance.delete(`/api/grade/${g.id}/delete`); await reload(); onChanged?.(); toast('Grade deleted'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  return (
    <ListView id="all-grades" items={sorted} error={error} noun="grades" placeholder="Search a grade, variety or crop…"
      match={(g, q) => `${g.grade_value} ${g.variety_name || ''} ${g.crop_name || cropName(g.crop_id)} ${g.description || ''}`.toLowerCase().includes(q)}
      toolbar={(
        <>
          <AddForm label="New grade" crops={crops} {...add} onSubmit={create} locked={!isAdmin}>
            <LabeledInput label="Grade *" value={form.grade_value} onChange={(e) => setForm({ ...form, grade_value: e.target.value })} placeholder="e.g. A1, Premium" />
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
              Variety
              <select value={form.variety_id} onChange={(e) => setForm({ ...form, variety_id: e.target.value })} className={inputCls}>
                <option value="">All varieties</option>
                {varieties.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </label>
            <LabeledInput label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" />
          </AddForm>
          <Hint>Click a row to open its crop on the right: reorder grades or change their variety there.</Hint>
        </>
      )}
      empty={{ title: 'No grades yet', text: 'Open a crop and add its grades in the panel on the right.' }}
      onRow={(g) => onOpen(g.crop_id, 'grades')} rowLabel={(g) => `Open ${g.crop_name || cropName(g.crop_id)} — grade ${g.grade_value}`}
      columns={[
        { label: 'Grade', render: (g) => <span className="font-semibold text-slate-900">{g.grade_value}</span> },
        { label: 'Crop', render: (g) => g.crop_name || cropName(g.crop_id) },
        { label: 'Variety', render: (g) => <Pill>{g.variety_name || 'All varieties'}</Pill> },
        { label: 'Priority', align: 'center', render: (g) => <span className="tabular-nums">{g.sort_order ?? 0}</span> },
        { label: 'Description', render: (g) => <span className="line-clamp-1 max-w-sm text-slate-600">{g.description || '—'}</span> },
        { label: 'Actions', align: 'right', stop: true, render: (g) => isAdmin &&
          <button type="button" onClick={() => remove(g)} aria-label={`Delete grade ${g.grade_value}`} title="Delete" className={iconBtn}><Trash2 size={15}/></button> },
      ]} />
  );
};

// ── HS codes (catalogue global + cultures liées) ────────────────────────────
const COMMODITIES = ['Cattle', 'Cocoa', 'Coffee', 'Oil palm', 'Rubber', 'Soya', 'Wood'];
const EMPTY_HS = { code: '', description: '', eudr_commodity: '', is_ex_code: false };
export const HSCodesView = ({ cropName, onOpen, onChanged }) => {
  const [items, reload, error] = useList('/api/hscode/', 'hscodes');
  const [form, setForm] = useState(EMPTY_HS);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [commodity, setCommodity] = useState('');
  const [saving, setSaving] = useState(false);
  const shown = useMemo(() => items && items.filter((h) => !commodity || h.eudr_commodity === commodity), [items, commodity]);
  const start = (h) => { setEditing(h?.id || null); setForm(h ? { code: h.code, description: h.description, eudr_commodity: h.eudr_commodity, is_ex_code: h.is_ex_code } : EMPTY_HS); setOpen(true); };
  const cancel = () => { setOpen(false); setEditing(null); setForm(EMPTY_HS); };
  const save = async (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.description.trim() || !form.eudr_commodity) { toast('Code, description and commodity are required', 'error'); return; }
    setSaving(true);
    try {
      if (editing) await axiosInstance.put(`/api/hscode/${editing}/edit`, form);
      else await axiosInstance.post('/api/hscode/create', form);
      await reload(); cancel(); toast(editing ? 'HS code updated' : 'HS code created');
    } catch (er) { toast(errMsg(er), 'error'); } finally { setSaving(false); }
  };
  const remove = async (h) => {
    if (!(await confirmDelete(`HS code ${h.code}`))) return;
    try { await axiosInstance.delete(`/api/hscode/${h.id}/delete`); await reload(); onChanged?.(); toast('HS code deleted'); }
    catch (er) { toast(errMsg(er), 'error'); }
  };
  const chip = (c, active, onClick) => (
    <button key={c} type="button" aria-pressed={active} onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${active ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}>{c}</button>
  );
  return (
    <ListView id="all-hscodes" items={shown} error={error} noun="HS codes" placeholder="Search a code or description…"
      match={(h, q) => `${h.code} ${h.description} ${h.eudr_commodity}`.toLowerCase().includes(q)}
      empty={{ title: 'No HS codes', text: 'Add the customs codes declared in EUDR statements.' }}
      toolbar={(
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Commodity</span>
            {chip('All', !commodity, () => setCommodity(''))}
            {COMMODITIES.map((c) => chip(c, commodity === c, () => setCommodity(c)))}
            <span className="flex-1" />
            {!open && <Button icon={Plus} onClick={() => start(null)} className="min-h-[36px]">New HS code</Button>}
          </div>
          {open && (
            <form onSubmit={save} className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 sm:grid-cols-[160px_1fr]">
              <label className="sr-only" htmlFor="hs-code">HS code</label>
              <input id="hs-code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Code, e.g. 1801" className={inputCls} />
              <label className="sr-only" htmlFor="hs-desc">Description</label>
              <input id="hs-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description, e.g. Cocoa beans, whole or broken" className={inputCls} />
              <div className="flex flex-wrap items-center gap-1.5 sm:col-span-2" role="group" aria-label="EUDR commodity">
                <span className="mr-1 text-xs font-semibold text-slate-700">EUDR commodity *</span>
                {COMMODITIES.map((c) => chip(c, form.eudr_commodity === c, () => setForm({ ...form, eudr_commodity: c })))}
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input type="checkbox" checked={form.is_ex_code} onChange={(e) => setForm({ ...form, is_ex_code: e.target.checked })} />
                “ex” code (only part of the heading is covered by the EUDR)
              </label>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" icon={saving ? Loader2 : Check} disabled={saving}>{editing ? 'Save changes' : 'Create HS code'}</Button>
                <Button variant="secondary" icon={X} onClick={cancel}>Cancel</Button>
              </div>
            </form>
          )}
        </>
      )}
      columns={[
        { label: 'Code', render: (h) => <span className="font-mono font-semibold text-slate-900">{h.is_ex_code ? 'ex ' : ''}{h.code}</span> },
        { label: 'Commodity', render: (h) => <Pill>{h.eudr_commodity}</Pill> },
        { label: 'Description', render: (h) => <span className="line-clamp-1 max-w-md text-slate-600">{h.description}</span> },
        { label: 'TRACES', render: (h) => h.traces_valid === true ? <Pill tone="emerald">Accepted</Pill> : h.traces_valid === false ? <Pill tone="red">Refused</Pill> : <span className="text-slate-400">—</span> },
        { label: 'Linked crops', stop: true, render: (h) => (h.crop_ids || []).length ? (
            <span className="flex flex-wrap gap-1">
              {h.crop_ids.map((id) => (
                <button key={id} type="button" onClick={() => onOpen(id, 'hscodes')} title="Open this crop"
                  className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100">{cropName(id)}</button>
              ))}
            </span>) : <span className="text-xs text-slate-400">None — link it from a crop</span> },
        { label: 'Actions', align: 'right', stop: true, render: (h) => (
            <span className="inline-flex gap-0.5">
              <button type="button" onClick={() => start(h)} aria-label={`Edit HS code ${h.code}`} title="Edit"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"><Pencil size={15}/></button>
              <button type="button" onClick={() => remove(h)} aria-label={`Delete HS code ${h.code}`} title="Delete" className={iconBtn}><Trash2 size={15}/></button>
            </span>) },
      ]} />
  );
};

// ── Kc ──────────────────────────────────────────────────────────────────────
const STAGE_LABEL = { Initial: 'Initial', Mid: 'Mid-season', Late: 'Late-season', End: 'End' };
export const KcView = ({ cropName, onOpen, onChanged, crops = [], defaultCropId }) => {
  const [items, reload, error] = useList('/api/kc/', 'coefficients');
  const add = useAdd(defaultCropId);
  const [form, setForm] = useState({ stage: 'Initial', custom: '', kc_value: '' });
  const create = async () => {
    const stage = form.stage === 'Custom' ? form.custom.trim() : form.stage;
    if (!need(add.cropId, 'Choose a crop') || !need(stage, 'Enter the stage name') || !need(Number(form.kc_value) > 0, 'Kc must be greater than 0')) return false;
    add.setSaving(true);
    try {
      await axiosInstance.post('/api/kc/create', { crop_id: Number(add.cropId), stage, kc_value: Number(form.kc_value) });
      setForm({ ...form, custom: '', kc_value: '' }); await reload(); onChanged?.(); toast('Kc added'); return true;
    } catch (e) { toast(errMsg(e), 'error'); return false; } finally { add.setSaving(false); }
  };
  const remove = async (k) => {
    if (!(await confirmDelete(`the ${k.stage} Kc of ${cropName(k.crop_id)}`))) return;
    try { await axiosInstance.delete(`/api/kc/${k.id}/delete`); await reload(); onChanged?.(); toast('Kc deleted'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  return (
    <ListView id="all-kc" items={items} error={error} noun="Kc values" placeholder="Search a crop or growth stage…"
      match={(k, q) => `${cropName(k.crop_id)} ${k.stage} ${STAGE_LABEL[k.stage] || ''}`.toLowerCase().includes(q)}
      toolbar={(
        <>
          <AddForm label="New Kc value" crops={crops} {...add} onSubmit={create}>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
              Growth stage *
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} className={inputCls}>
                {Object.entries(STAGE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                <option value="Custom">Custom stage…</option>
              </select>
            </label>
            {form.stage === 'Custom' && <LabeledInput label="Stage name *" value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value })} />}
            <LabeledInput label="Kc *" type="number" step="0.01" min="0" value={form.kc_value} onChange={(e) => setForm({ ...form, kc_value: e.target.value })} placeholder="e.g. 0.85" />
          </AddForm>
          <Hint>Kc by growth stage: crop water need = Kc × reference evapotranspiration (ET₀). Click a row to edit it on the right.</Hint>
        </>
      )}
      empty={{ title: 'No Kc values yet', text: 'Open a crop and add Kc values in the panel on the right.' }}
      onRow={(k) => onOpen(k.crop_id, 'kc')} rowLabel={(k) => `Open ${cropName(k.crop_id)} — ${k.stage} Kc`}
      columns={[
        { label: 'Crop', render: (k) => <span className="font-semibold text-slate-900">{cropName(k.crop_id)}</span> },
        { label: 'Growth stage', render: (k) => STAGE_LABEL[k.stage] || k.stage },
        { label: 'Kc', align: 'right', render: (k) => <span className="font-bold tabular-nums text-slate-900">{k.kc_value}</span> },
        { label: 'Actions', align: 'right', stop: true, render: (k) =>
          <button type="button" onClick={() => remove(k)} aria-label={`Delete ${k.stage} Kc of ${cropName(k.crop_id)}`} title="Delete" className={iconBtn}><Trash2 size={15}/></button> },
      ]} />
  );
};

// ── Irrigation ──────────────────────────────────────────────────────────────
export const IrrigationView = ({ cropName, onOpen, onChanged, crops = [], defaultCropId }) => {
  const [items, reload, error] = useList('/api/irrigation/', 'irrigation');
  const add = useAdd(defaultCropId);
  const [form, setForm] = useState({ farm_id: '', irrigation_date: new Date().toISOString().slice(0, 10), water_applied: '', method: '' });
  const create = async () => {
    if (!need(add.cropId, 'Choose a crop') || !need(form.farm_id.trim(), 'Enter the farm ID') || !need(form.irrigation_date, 'Choose the date')
      || !need(Number(form.water_applied) > 0, 'Water applied must be greater than 0') || !need(form.method.trim(), 'Enter the method')) return false;
    add.setSaving(true);
    try {
      await axiosInstance.post('/api/irrigation/create', { crop_id: Number(add.cropId), ...form, farm_id: form.farm_id.trim(), method: form.method.trim() });
      setForm({ ...form, water_applied: '' }); await reload(); onChanged?.(); toast('Irrigation logged'); return true;
    } catch (e) { toast(errMsg(e), 'error'); return false; } finally { add.setSaving(false); }
  };
  const sorted = useMemo(() => items && [...items].sort((a, b) => String(fmtDate(b.irrigation_date)).localeCompare(String(fmtDate(a.irrigation_date)))), [items]);
  const total = (items || []).reduce((s, r) => s + (Number(r.water_applied) || 0), 0);
  const remove = async (r) => {
    if (!(await confirmDelete('this irrigation record'))) return;
    try { await axiosInstance.delete(`/api/irrigation/${r.id}/delete`); await reload(); onChanged?.(); toast('Record deleted'); }
    catch (e) { toast(errMsg(e), 'error'); }
  };
  return (
    <ListView id="all-irrigation" items={sorted} error={error} noun="irrigation records" placeholder="Search a crop, farm or method…"
      match={(r, q) => `${cropName(r.crop_id)} ${r.farm_id} ${r.method} ${fmtDate(r.irrigation_date)}`.toLowerCase().includes(q)}
      toolbar={(
        <>
          <AddForm label="New irrigation record" crops={crops} {...add} onSubmit={create}>
            <LabeledInput label="Farm ID *" value={form.farm_id} onChange={(e) => setForm({ ...form, farm_id: e.target.value })} placeholder="e.g. WAK0001" />
            <LabeledInput label="Date *" type="date" value={form.irrigation_date} onChange={(e) => setForm({ ...form, irrigation_date: e.target.value })} />
            <LabeledInput label="Water applied (L) *" type="number" min="0" step="any" value={form.water_applied} onChange={(e) => setForm({ ...form, water_applied: e.target.value })} />
            <LabeledInput label="Method *" list="irr-methods-all" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} placeholder="Drip, Sprinkler…" />
            <datalist id="irr-methods-all"><option value="Drip"/><option value="Sprinkler"/><option value="Flood"/><option value="Furrow"/><option value="Manual"/></datalist>
          </AddForm>
          <Hint>{items?.length ? `${formatNumber(items.length)} events · ${formatNumber(Math.round(total))} L applied in total. ` : ''}Click a row to edit irrigation for that crop on the right.</Hint>
        </>
      )}
      empty={{ title: 'No irrigation logged', text: 'Open a crop and log irrigation in the panel on the right.' }}
      onRow={(r) => onOpen(r.crop_id, 'irrigation')} rowLabel={(r) => `Open ${cropName(r.crop_id)} — irrigation of ${fmtDate(r.irrigation_date)}`}
      columns={[
        { label: 'Date', render: (r) => <span className="font-semibold tabular-nums text-slate-900">{fmtDate(r.irrigation_date)}</span> },
        { label: 'Crop', render: (r) => cropName(r.crop_id) },
        { label: 'Farm', render: (r) => `#${r.farm_id}` },
        { label: 'Water (L)', align: 'right', render: (r) => <span className="tabular-nums">{formatNumber(r.water_applied)}</span> },
        { label: 'Method', render: (r) => <Pill tone="sky">{r.method}</Pill> },
        { label: 'Actions', align: 'right', stop: true, render: (r) =>
          <button type="button" onClick={() => remove(r)} aria-label="Delete irrigation record" title="Delete" className={iconBtn}><Trash2 size={15}/></button> },
      ]} />
  );
};

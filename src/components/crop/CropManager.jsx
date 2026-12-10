import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import {
  Sprout, Plus, Edit2, Trash2, X, Check, Loader2, AlertTriangle,
  LayoutGrid, Rows3, Wheat, Award, FileCheck2, Droplets, Leaf, ChevronRight, ChevronDown, Keyboard,
  PanelLeftClose, PanelLeftOpen, PanelRightOpen, Tags, Wrench,
} from 'lucide-react';
import { PageHeader, Button, SearchField, EmptyState, RowActions, Pagination, formatNumber } from '../ui/nk';
import { CropProperties, TABS } from './cropProperties';
import { VarietiesView, GradesView, HSCodesView, KcView, IrrigationView } from './cropViews';

const EMPTY_FORM = { name: '', weight: '', category_id: '' };
const VIEW_KEY = 'nk_crop_view';
const PANEL_KEY = 'nk_crop_panel';           // colonne gauche : 'open' | 'rail'
const SECTIONS_KEY = 'nk_crop_sections';     // sections dépliées

const readJSON = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };

/** Section dépliable de la colonne gauche (en-tête = bouton, état mémorisé). */
const Section = ({ id, title, icon: Icon, badge, open, onToggle, children }) => (
  <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
    <h2>
      <button type="button" id={`${id}-header`} aria-expanded={open} aria-controls={`${id}-panel`} onClick={onToggle}
        className="flex w-full items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-sm font-bold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
        <Icon aria-hidden="true" size={16} className="text-emerald-700" />
        <span className="flex-1">{title}</span>
        {badge}
        <ChevronDown aria-hidden="true" size={16} className={`text-slate-400 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
    </h2>
    <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-header`} hidden={!open} className="border-t border-slate-100 p-2">
      {children}
    </div>
  </div>
);

const fieldCls = (err) =>
  `w-full h-10 rounded-xl border bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors
   focus:ring-4 ${err ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : 'border-slate-300 hover:border-slate-400 focus:border-emerald-600 focus:ring-emerald-600/15'}`;

const Field = ({ id, label, required, error, children }) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-semibold text-slate-800">
      {label}{required && <span className="text-red-600"> *</span>}
    </label>
    {children}
    {error && <p id={`${id}-error`} className="flex items-center gap-1 text-xs text-red-700"><AlertTriangle aria-hidden="true" size={12}/>{error}</p>}
  </div>
);

/** Valeur éditable sur place : clic → champ ; Entrée enregistre, Échap annule, perte du focus enregistre. */
const InlineEdit = ({ value, onSave, type = 'text', label, display, className = '' }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!editing) setDraft(value ?? ''); }, [value, editing]);

  const commit = async () => {
    const v = String(draft).trim();
    if (!v || v === String(value ?? '')) { setEditing(false); return; }
    setSaving(true);
    const ok = await onSave(v);
    setSaving(false);
    if (ok !== false) setEditing(false);
  };

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1">
        <input autoFocus type={type} step={type === 'number' ? '0.01' : undefined} value={draft} aria-label={label}
          onChange={(e) => setDraft(e.target.value)} onBlur={commit} disabled={saving}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') setEditing(false); }}
          className={`h-8 rounded-lg border border-emerald-500 bg-white px-2 text-sm text-slate-900 outline-none ring-4 ring-emerald-600/15 ${type === 'number' ? 'w-24' : 'w-full min-w-0'}`} />
        {saving && <Loader2 aria-hidden="true" size={14} className="animate-spin text-emerald-700" />}
      </span>
    );
  }
  return (
    <button type="button" onClick={() => setEditing(true)} title={`Click to edit ${label.toLowerCase()}`}
      className={`-mx-1 rounded-md px-1 text-left decoration-slate-300 decoration-dashed underline-offset-4 transition-colors hover:bg-emerald-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${className}`}>
      {display ?? value}
      <span className="sr-only"> — edit {label.toLowerCase()}</span>
    </button>
  );
};

const CropManager = () => {
  const [crops,       setCrops]       = useState([]);
  const [categories,  setCategories]  = useState([]);
  const [formData,    setFormData]    = useState(EMPTY_FORM);
  const [formErrors,  setFormErrors]  = useState({});
  const [editingId,   setEditingId]   = useState(null);
  const [drawerOpen,  setDrawerOpen]  = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [search,      setSearch]      = useState('');
  const [catFilter,   setCatFilter]   = useState('all');
  const [globalError, setGlobalError] = useState('');
  const [loading,     setLoading]     = useState(true);
  const [view,        setView]        = useState(() => localStorage.getItem(VIEW_KEY) || 'grid');
  // Ajout rapide (colonne de gauche)
  const [quick,       setQuick]       = useState(EMPTY_FORM);
  const [quickErrors, setQuickErrors] = useState({});
  const [quickSaving, setQuickSaving] = useState(false);
  const quickNameRef = useRef(null);
  const [panel,    setPanel]    = useState(() => localStorage.getItem(PANEL_KEY) || 'open');
  const [sections, setSections] = useState(() => readJSON(SECTIONS_KEY, { quick: true, cats: true, tools: false }));
  const toggleSection = (k) => setSections(s => ({ ...s, [k]: !s[k] }));
  useEffect(() => { localStorage.setItem(PANEL_KEY, panel); }, [panel]);
  useEffect(() => { localStorage.setItem(SECTIONS_KEY, JSON.stringify(sections)); }, [sections]);
  // Ouvre la colonne + la section demandée (focus sur l'ajout rapide)
  const openSection = (k) => {
    setPanel('open');
    setSections(s => ({ ...s, [k]: true }));
    if (k === 'quick') setTimeout(() => quickNameRef.current?.focus(), 50);
  };
  // Propriétés (variétés, grades, HS, Kc, irrigation) : compteurs par culture + panneau latéral
  const [propCounts, setPropCounts] = useState({});
  const [params, setParams] = useSearchParams();
  const propsCropId = Number(params.get('crop')) || null;
  const propsTab = TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : 'varieties';
  // Sélectionner une culture garde l'onglet ouvert (ex. comparer les grades de plusieurs cultures)
  // Colonne droite (grand écran) : 'open' ou 'rail' (barre d'icônes), mémorisé
  const [detailPanel, setDetailPanel] = useState(() => localStorage.getItem('nk_crop_detail') || 'open');
  useEffect(() => { localStorage.setItem('nk_crop_detail', detailPanel); }, [detailPanel]);
  // Sélectionner une culture rouvre le détail et garde l'onglet ouvert
  const openProps = (crop, tab) => {
    setDetailPanel('open');
    setQuery({ crop: String(crop.id), tab: tab || propsTab });
  };
  // Croix : réduit la colonne sur grand écran, ferme le panneau par-dessus sinon
  const closeDetail = () => (window.innerWidth >= 1280 ? setDetailPanel('rail') : closeProps());
  const closeProps = () => setQuery({ crop: null, tab: null });
  // Met à jour l'URL sans perdre les autres paramètres (view, crop, tab)
  const setQuery = (patch) => {
    const next = Object.fromEntries(params.entries());
    Object.entries(patch).forEach(([k, v]) => { if (v == null) delete next[k]; else next[k] = v; });
    setParams(next, { replace: true });
  };
  // Vue du milieu : la liste des cultures ou une liste « toutes cultures »
  const VIEWS = [{ key: 'crops', label: 'Crops', Icon: Sprout }, ...TABS];
  const midView = VIEWS.some(v => v.key === params.get('view')) ? params.get('view') : 'crops';
  const setMidView = (v) => setQuery({ view: v === 'crops' ? null : v });
  const fetchCrops = useCallback(async () => {
    try { const r = await axiosInstance.get('/api/crop/'); setCrops(r.data.crops ?? []); }
    catch { setGlobalError('Error fetching crops.'); }
    finally { setLoading(false); }
  }, []);

  const fetchCategories = useCallback(async () => {
    try { const r = await axiosInstance.get('/api/producecategory/'); setCategories(r.data.categories ?? r.data ?? []); }
    catch { /* categories optional */ }
  }, []);

  // Compteurs de propriétés pour toutes les cultures (une requête par type)
  const fetchPropCounts = useCallback(async () => {
    const safe = (url, key) => axiosInstance.get(url).then(r => r.data?.[key] ?? []).catch(() => null);
    const [vars, grades, kc, irr, hs] = await Promise.all([
      safe('/api/crop-variety/', 'varieties'), safe('/api/grade/', 'grades'), safe('/api/kc/', 'coefficients'),
      safe('/api/irrigation/', 'irrigation'), safe('/api/hscode/', 'hscodes'),
    ]);
    const m = {};
    const add = (cropId, k) => { if (cropId == null) return; (m[cropId] ||= {})[k] = ((m[cropId] || {})[k] || 0) + 1; };
    vars?.forEach(v => add(v.crop_id, 'varieties'));
    grades?.forEach(g => add(g.crop_id, 'grades'));
    kc?.forEach(k => add(k.crop_id, 'kc'));
    irr?.forEach(i => add(i.crop_id, 'irrigation'));
    hs?.forEach(h => (h.crop_ids || []).forEach(id => add(id, 'hscodes')));
    m.__failed = { grades: grades === null, varieties: vars === null, kc: kc === null, irrigation: irr === null, hscodes: hs === null };
    setPropCounts(m);
  }, []);

  useEffect(() => { fetchCrops(); fetchCategories(); fetchPropCounts(); }, [fetchCrops, fetchCategories, fetchPropCounts]);
  // Le panneau tient ses compteurs à jour : on les reporte sur la carte
  const syncCounts = useCallback((cropId, counts) => {
    if (!Object.keys(counts).length) return;
    setPropCounts(m => ({ ...m, [cropId]: { ...(m[cropId] || {}), ...counts } }));
  }, []);
  const propsCrop = crops.find(c => c.id === propsCropId) || null;
  const [catPicker, setCatPicker] = useState(false);
  useEffect(() => { setCatPicker(false); }, [propsCropId]);
  useEffect(() => {
    if (!propsCropId && crops.length && window.innerWidth >= 1280) setQuery({ crop: String(crops[0].id), tab: propsTab });
  }, [crops]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!propsCrop) return;
    const onKey = (e) => { if (e.key === 'Escape' && window.innerWidth < 1280 && !['input', 'select', 'textarea'].includes((e.target.tagName || '').toLowerCase())) closeProps(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [propsCrop]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { localStorage.setItem(VIEW_KEY, view); }, [view]);

  // Raccourcis : « / » recherche, « n » ajout rapide (hors champs de saisie)
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || e.metaKey || e.ctrlKey || e.altKey || drawerOpen || (propsCropId && window.innerWidth < 1280)) return;
      if (e.key === '/') { e.preventDefault(); document.getElementById('crop-search')?.focus(); }
      if (e.key === 'n') { e.preventDefault(); openSection('quick'); }
      if (e.key === '[') { e.preventDefault(); setPanel(p => (p === 'open' ? 'rail' : 'open')); }
      if (e.key === ']') { e.preventDefault(); setDetailPanel(p => (p === 'open' ? 'rail' : 'open')); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, propsCropId]);

  const catName = useCallback((crop) =>
    categories.find(c => c.id === crop.category_id || c.id === parseInt(crop.category_id))?.name, [categories]);

  const validate = (d) => {
    const e = {};
    if (!String(d.name).trim()) e.name = 'Enter the crop name';
    if (d.weight === '' || d.weight === null) e.weight = 'Enter the weight in kg';
    else if (!(Number(d.weight) > 0)) e.weight = 'The weight must be greater than 0';
    return e;
  };

  const toast = (title) => Swal.fire({ toast: true, position: 'bottom-end', icon: 'success', title,
    timer: 1800, showConfirmButton: false });

  const saveCrop = async (id, data) => {
    if (id) await axiosInstance.put(`/api/crop/${id}/edit`, data);
    else    await axiosInstance.post('/api/crop/create', data);
  };

  // 1. Ajout rapide
  const handleQuickAdd = async (ev) => {
    ev.preventDefault();
    const errs = validate(quick);
    setQuickErrors(errs);
    if (Object.keys(errs).length) return;
    setQuickSaving(true);
    try {
      await saveCrop(null, quick);
      await fetchCrops();
      toast(`"${quick.name}" added`);
      setQuick(q => ({ ...EMPTY_FORM, category_id: q.category_id }));   // garde la catégorie pour enchaîner
      quickNameRef.current?.focus();
    } catch (err) {
      setQuickErrors({ name: err.response?.data?.message || 'Could not add the crop.' });
    } finally { setQuickSaving(false); }
  };

  // 2. Édition sur place (nom, poids)
  const saveField = async (crop, field, value) => {
    const next = { name: crop.name, weight: crop.weight, category_id: crop.category_id ?? '', [field]: value };
    const errs = validate(next);
    if (errs[field]) { Swal.fire({ toast: true, position: 'bottom-end', icon: 'error', title: errs[field], timer: 2500, showConfirmButton: false }); return false; }
    try {
      await saveCrop(crop.id, next);
      setCrops(cs => cs.map(c => (c.id === crop.id ? { ...c, [field]: value } : c)));
      toast('Saved');
      return true;
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || err.message, customClass: { popup: 'rounded-2xl' } });
      return false;
    }
  };

  // 3. Panneau d'édition complet
  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const errs = validate(formData);
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setSubmitting(true);
    try {
      await saveCrop(editingId, formData);
      await fetchCrops(); closeDrawer();
      toast(editingId ? 'Crop updated' : 'Crop created');
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || err.message, customClass: { popup: 'rounded-2xl' } });
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id, name) => {
    const r = await Swal.fire({ title: `Delete "${name}"?`, text: 'This cannot be undone.', icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#dc2626', confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' } });
    if (!r.isConfirmed) return;
    try { await axiosInstance.delete(`/api/crop/${id}/delete`); setCrops(cs => cs.filter(c => c.id !== id)); toast(`"${name}" deleted`); }
    catch { setGlobalError('Error deleting crop.'); }
  };

  const openCreate  = () => { setFormData(EMPTY_FORM); setEditingId(null); setFormErrors({}); setDrawerOpen(true); };
  const openEdit    = (c) => { setFormData({ name: c.name, weight: c.weight, category_id: c.category_id ?? '' }); setEditingId(c.id); setFormErrors({}); setDrawerOpen(true); };
  const closeDrawer = () => { setDrawerOpen(false); setFormData(EMPTY_FORM); setEditingId(null); setFormErrors({}); };

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') closeDrawer(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // Filtres
  const counts = useMemo(() => {
    const m = {};
    crops.forEach(c => { const k = String(c.category_id ?? 'none'); m[k] = (m[k] || 0) + 1; });
    return m;
  }, [crops]);
  // Gestion des catégories (avant : page Categories du menu Farm)
  const [newCat, setNewCat] = useState('');
  const [renamingCat, setRenamingCat] = useState(null);   // id en cours de renommage
  const [catDraft, setCatDraft] = useState('');
  const catErr = (e) => e.response?.data?.msg || e.response?.data?.message || 'Could not save the category.';
  const addCategory = async (e) => {
    e.preventDefault();
    const name = newCat.trim();
    if (!name) return;
    try { await axiosInstance.post('/api/producecategory/create', { name }); setNewCat(''); await fetchCategories(); toast(`Category "${name}" created`); }
    catch (er) { Swal.fire({ toast: true, position: 'bottom-end', icon: 'error', title: catErr(er), timer: 2500, showConfirmButton: false }); }
  };
  const renameCategory = async (c) => {
    const name = catDraft.trim();
    setRenamingCat(null);
    if (!name || name === c.name) return;
    try { await axiosInstance.put(`/api/producecategory/${c.id}/edit`, { name }); await fetchCategories(); toast('Category renamed'); }
    catch (er) { Swal.fire({ toast: true, position: 'bottom-end', icon: 'error', title: catErr(er), timer: 2500, showConfirmButton: false }); }
  };
  const deleteCategory = async (c) => {
    const r = await Swal.fire({ title: `Delete category "${c.name}"?`, text: 'This cannot be undone.', icon: 'warning', showCancelButton: true,
      confirmButtonColor: '#dc2626', confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' } });
    if (!r.isConfirmed) return;
    try {
      await axiosInstance.delete(`/api/producecategory/${c.id}/delete`);
      if (catFilter === String(c.id)) setCatFilter('all');
      await fetchCategories(); toast('Category deleted');
    } catch (er) { Swal.fire({ toast: true, position: 'bottom-end', icon: 'error', title: catErr(er), timer: 2500, showConfirmButton: false }); }
  };

  /** Ligne de catégorie : filtre au clic ; renommer / supprimer au survol ou au clavier. */
  const catRow = (c) => {
    const key = String(c.id);
    const n = counts[key] || 0;
    if (renamingCat === c.id) {
      return (
        <div key={key} className="px-1 py-1">
          <label htmlFor={`cat-rename-${c.id}`} className="sr-only">Rename category {c.name}</label>
          <input id={`cat-rename-${c.id}`} autoFocus value={catDraft} onChange={(e) => setCatDraft(e.target.value)}
            onBlur={() => renameCategory(c)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); renameCategory(c); } if (e.key === 'Escape') setRenamingCat(null); }}
            className={fieldCls(false) + ' h-9'} />
        </div>
      );
    }
    return (
      <div key={key} className="group flex items-center gap-0.5">
        <div className="min-w-0 flex-1">{catChip(key, c.name, n)}</div>
        <button type="button" onClick={() => { setRenamingCat(c.id); setCatDraft(c.name); }} aria-label={`Rename category ${c.name}`} title="Rename"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-slate-800 focus-visible:opacity-100 group-hover:opacity-100">
          <Edit2 size={14}/>
        </button>
        <button type="button" onClick={() => deleteCategory(c)} disabled={n > 0}
          aria-label={`Delete category ${c.name}`} title={n > 0 ? `Used by ${n} crop${n > 1 ? 's' : ''}: move them first` : 'Delete'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-700 focus-visible:opacity-100 group-hover:opacity-100 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-300">
          <Trash2 size={14}/>
        </button>
      </div>
    );
  };

  const catChip = (key, label, n) => {
    const active = catFilter === key;
    return (
      <button key={key} type="button" aria-pressed={active} onClick={() => setCatFilter(key)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
          active ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50'}`}>
        <span className="truncate">{label}</span>
        <span className={`rounded-full px-2 text-xs tabular-nums ${active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600'}`}>{n}</span>
      </button>
    );
  };
  const q = search.trim().toLowerCase();
  const filtered = crops.filter(c =>
    (catFilter === 'all' || String(c.category_id ?? 'none') === catFilter) &&
    (!q || c.name?.toLowerCase().includes(q) || catName(c)?.toLowerCase().includes(q)));

  // Pagination (côté client) : revient à la page 1 quand la recherche ou le filtre change
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(() => Number(localStorage.getItem('nk_crop_per_page')) || 27);
  useEffect(() => { localStorage.setItem('nk_crop_per_page', String(perPage)); }, [perPage]);
  useEffect(() => { setPage(1); }, [search, catFilter, perPage]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const menu = (crop) => [
    ...TABS.map(t => ({ icon: t.Icon, label: t.label, onClick: () => openProps(crop, t.key) })),
    { icon: Edit2, label: 'Edit name, weight, category', onClick: () => openEdit(crop) },
    { icon: Trash2, label: 'Delete crop', danger: true, onClick: () => handleDelete(crop.id, crop.name) },
  ];

  // Puces « 2 varieties · 1 grade · HS 1 · Kc 4 » : un clic ouvre l'onglet correspondant
  const PROP_LABELS = { varieties: 'var.', grades: 'grades', hscodes: 'HS', kc: 'Kc', irrigation: 'irrig.' };
  const propChips = (crop, compact = false) => (
    <div className={compact ? 'grid grid-cols-5 gap-0.5' : 'flex flex-wrap gap-1'}>
      {TABS.map(({ key, label, Icon }) => {
        const n = propCounts[crop.id]?.[key] || 0;
        const failed = propCounts.__failed?.[key];
        const warn = key === 'hscodes' && !n && !failed;
        const tone = warn ? 'bg-amber-50 text-amber-800 ring-amber-200 hover:bg-amber-100'
          : n ? 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'
          : 'bg-white text-slate-500 ring-slate-200 hover:bg-slate-50 hover:text-slate-700';
        return (
          <button key={key} type="button" onClick={(e) => { e.stopPropagation(); openProps(crop, key); }}
            title={warn ? 'No HS code: this crop cannot be declared in a DDS' : `${label}: ${failed ? 'unknown' : n}`}
            aria-label={`${failed ? 'Unknown number of' : n} ${label} for ${crop.name}`}
            className={`${compact
              ? 'flex h-9 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] leading-none'
              : 'inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px]'} font-semibold tabular-nums ring-1 ring-inset transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${tone}`}>
            <Icon aria-hidden="true" size={11}/> {failed ? '?' : n}{!compact && <span className="hidden 2xl:inline"> {PROP_LABELS[key]}</span>}
          </button>
        );
      })}
    </div>
  );

  const segBtn = (active) =>
    `inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
      active ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`;

  // Détail de la culture choisie (colonne droite sur grand écran, panneau par-dessus sinon)
  const detail = propsCrop && (
    <>
          <div className="flex shrink-0 items-start gap-4 border-b border-slate-200 px-5 py-4">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-lg font-bold uppercase text-white">{propsCrop.name?.[0]}</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-slate-900">
                <InlineEdit value={propsCrop.name} label="Name" onSave={(v) => saveField(propsCrop, 'name', v)} />
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1">Weight
                  <InlineEdit value={propsCrop.weight} type="number" label="Weight" onSave={(v) => saveField(propsCrop, 'weight', v)}
                    display={<b className="tabular-nums text-slate-900">{propsCrop.weight} kg</b>} />
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                {/* Catégorie : badge + « Change » (évite un changement par un simple clic involontaire) */}
                <span className="inline-flex items-center gap-1.5">
                  <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white">{catName(propsCrop) || 'No category'}</span>
                  <button type="button" onClick={() => setCatPicker(o => !o)} aria-expanded={catPicker}
                    className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                    {catPicker ? 'Cancel' : 'Change'}
                  </button>
                </span>
                {catPicker && (
                  <span className="flex w-full flex-wrap gap-1 rounded-lg bg-slate-50 p-2" role="group" aria-label="Choose a new category">
                    {categories.filter(c => String(c.id) !== String(propsCrop.category_id)).map(c => (
                      <button key={c.id} type="button"
                        onClick={async () => {
                          const ok = (await Swal.fire({ title: `Move "${propsCrop.name}" to ${c.name}?`, icon: 'question', showCancelButton: true,
                            confirmButtonText: 'Change category', confirmButtonColor: '#047857', customClass: { popup: 'rounded-2xl' } })).isConfirmed;
                          if (ok && await saveField(propsCrop, 'category_id', c.id)) setCatPicker(false);
                        }}
                        className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 transition-colors hover:bg-emerald-50 hover:text-emerald-900 hover:ring-emerald-300">
                        {c.name}
                      </button>
                    ))}
                  </span>
                )}
              </div>
            </div>
            <button type="button" onClick={closeDetail} aria-label="Hide details" title="Hide details  ( ] )"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"><X size={18}/></button>
          </div>
          <div className="nk-scroll min-h-0 flex-1 overflow-y-auto">
            <CropProperties crop={propsCrop} tab={propsTab} onTab={(t) => setQuery({ crop: String(propsCrop.id), tab: t })} onCounts={syncCounts} />
          </div>
    </>
  );

  return (
    // Grand écran : le titre ne couvre que le panneau et les cartes ; le détail (3e colonne) monte en haut
    <div className={`light-panel grid gap-y-5 lg:h-[calc(100vh-6.25rem)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-5 lg:gap-y-0 ${
        panel === 'rail'
          ? (detailPanel === 'rail' ? 'lg:grid-cols-[60px_minmax(0,1fr)_60px] xl:grid-cols-[60px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[60px_minmax(0,1fr)_340px] xl:grid-cols-[60px_minmax(0,1fr)_440px]')
          : (detailPanel === 'rail' ? 'lg:grid-cols-[220px_minmax(0,1fr)_60px] xl:grid-cols-[260px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[220px_minmax(0,1fr)_340px] xl:grid-cols-[260px_minmax(0,1fr)_440px]')}`}>
      <div className="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-start-1">
        <PageHeader icon={Sprout} eyebrow="Farm" title="Crops"
          subtitle={`${formatNumber(crops.length)} crops · click a crop to see and edit its details on the right`}
          actions={<Button icon={Plus} onClick={() => openSection('quick')}>New crop</Button>} />
      </div>
        {/* ── Colonne gauche : sections dépliables, ou barre d'icônes quand elle est réduite ── */}
        {panel === 'rail' ? (
          <aside aria-label="Crop panel (collapsed)" className="hidden lg:col-start-1 lg:row-start-2 lg:block lg:self-start">
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              {[
                { k: 'expand', Icon: PanelLeftOpen, label: 'Show panel  ( [ )', onClick: () => setPanel('open') },
                { k: 'quick', Icon: Plus, label: 'Quick add  ( N )', onClick: () => openSection('quick') },
                { k: 'cats', Icon: Tags, label: 'Categories', onClick: () => openSection('cats') },
                { k: 'tools', Icon: Wrench, label: 'Crop tools', onClick: () => openSection('tools') },
              ].map(({ k, Icon, label, onClick }) => (
                <button key={k} type="button" onClick={onClick} aria-label={label} title={label}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    k === 'expand' ? 'text-slate-600 hover:bg-slate-100' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                  <Icon aria-hidden="true" size={18} />
                </button>
              ))}
              {catFilter !== 'all' && <span className="mt-1 h-2 w-2 rounded-full bg-emerald-600" title="A category filter is active" />}
            </div>
          </aside>
        ) : (
          <aside aria-label="Crop panel" className="nk-scroll space-y-3 lg:col-start-1 lg:row-start-2 lg:h-full lg:overflow-y-auto lg:pb-2 lg:pr-1">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Panel</p>
              <button type="button" onClick={() => setPanel('rail')} title="Hide panel  ( [ )"
                className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 lg:inline-flex">
                <PanelLeftClose aria-hidden="true" size={15}/> Hide
              </button>
            </div>

            <Section id="sec-quick" title="Quick add" icon={Plus} open={sections.quick} onToggle={() => toggleSection('quick')}
              badge={<kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-medium text-slate-500" title="Press N">N</kbd>}>
              <form onSubmit={handleQuickAdd} noValidate className="space-y-3 p-2">
                <Field id="quick-name" label="Crop name" required error={quickErrors.name}>
                  <input ref={quickNameRef} id="quick-name" value={quick.name} placeholder="e.g. Cocoa"
                    aria-invalid={!!quickErrors.name} aria-describedby={quickErrors.name ? 'quick-name-error' : undefined}
                    onChange={e => setQuick({ ...quick, name: e.target.value })} className={fieldCls(quickErrors.name)} />
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field id="quick-weight" label="Weight (kg)" required error={quickErrors.weight}>
                    <input id="quick-weight" type="number" step="0.01" min="0" value={quick.weight} placeholder="50"
                      aria-invalid={!!quickErrors.weight} aria-describedby={quickErrors.weight ? 'quick-weight-error' : undefined}
                      onChange={e => setQuick({ ...quick, weight: e.target.value })} className={fieldCls(quickErrors.weight)} />
                  </Field>
                  <Field id="quick-cat" label="Category">
                    <select id="quick-cat" value={quick.category_id} onChange={e => setQuick({ ...quick, category_id: e.target.value })}
                      className={fieldCls(false)}>
                      <option value="">None</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </Field>
                </div>
                <Button type="submit" icon={quickSaving ? Loader2 : Plus} disabled={quickSaving} className="w-full">
                  {quickSaving ? 'Adding…' : 'Add crop'}
                </Button>
              </form>
            </Section>

            <Section id="sec-cats" title="Categories" icon={Tags} open={sections.cats} onToggle={() => toggleSection('cats')}
              badge={catFilter !== 'all' && <span className="rounded-full bg-emerald-100 px-2 text-xs font-semibold text-emerald-900">filtered</span>}>
              <nav aria-label="Filter by category">
                {catChip('all', 'All crops', crops.length)}
                {categories.map(catRow)}
                {counts.none ? catChip('none', 'No category', counts.none) : null}
              </nav>
              <form onSubmit={addCategory} className="mt-2 flex gap-1.5 border-t border-slate-100 px-1 pt-2">
                <label htmlFor="new-category" className="sr-only">New category name</label>
                <input id="new-category" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="New category…"
                  className={fieldCls(false) + ' h-9'} />
                <button type="submit" disabled={!newCat.trim()} aria-label="Create category" title="Create category"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white transition-colors hover:bg-emerald-800 disabled:opacity-40">
                  <Plus size={16}/>
                </button>
              </form>
            </Section>

            <Section id="sec-tools" title="Crop tools" icon={Wrench} open={sections.tools} onToggle={() => toggleSection('tools')}
              badge={midView !== 'crops' && <span className="rounded-full bg-emerald-100 px-2 text-xs font-semibold text-emerald-900">{VIEWS.find(v => v.key === midView)?.label}</span>}>
              <nav aria-label="Crop tools">
                {VIEWS.map(({ key, label, Icon }) => {
                  const active = midView === key;
                  const total = key === 'crops' ? crops.length
                    : Object.entries(propCounts).reduce((sum, [id, c]) => (id === '__failed' ? sum : sum + (c?.[key] || 0)), 0);
                  return (
                    <button key={key} type="button" aria-current={active ? 'page' : undefined} onClick={() => setMidView(key)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        active ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'}`}>
                      <Icon aria-hidden="true" size={16} className="text-emerald-700" />
                      <span className="flex-1">{key === 'crops' ? 'All crops' : key === 'kc' ? 'Crop coefficients (Kc)' : label}</span>
                      {key !== 'hscodes' && (
                        <span className={`rounded-full px-2 text-xs tabular-nums ${active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-600'}`}>{formatNumber(total)}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </Section>
          </aside>
        )}

        {/* ── Colonne droite : recherche + cultures ── */}
        <section aria-label="Crops" className="nk-scroll min-w-0 lg:col-start-2 lg:row-start-2 lg:h-full lg:overflow-y-auto lg:pr-1">
          {midView === 'crops' && (
            <>
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
            <div className="flex-1">
              <SearchField id="crop-search" value={search} onChange={e => setSearch(e.target.value)} onClear={() => setSearch('')}
                label="Search crops" placeholder="Search by crop or category…  ( / )" />
            </div>
            {catFilter !== 'all' && (
              <button type="button" onClick={() => setCatFilter('all')} aria-label="Remove category filter"
                className="inline-flex h-10 items-center gap-2 self-start rounded-xl bg-emerald-50 px-3 text-sm font-semibold text-emerald-900 ring-1 ring-inset ring-emerald-200 transition-colors hover:bg-emerald-100 sm:self-auto">
                {catFilter === 'none' ? 'No category' : (categories.find(c => String(c.id) === catFilter)?.name || 'Category')}
                <X aria-hidden="true" size={14}/>
              </button>
            )}
            <div role="group" aria-label="Display" className="inline-flex self-start rounded-xl bg-slate-100 p-1 sm:self-auto">
              <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={segBtn(view === 'grid')}>
                <LayoutGrid aria-hidden="true" size={15}/> Cards
              </button>
              <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')} className={segBtn(view === 'table')}>
                <Rows3 aria-hidden="true" size={15}/> Table
              </button>
            </div>
          </div>

          {globalError && (
            <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <AlertTriangle aria-hidden="true" size={15}/> {globalError}
              <button type="button" aria-label="Dismiss" onClick={() => setGlobalError('')} className="ml-auto rounded p-1"><X size={15}/></button>
            </div>
          )}

          {loading ? (
            <div aria-busy="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[116px] animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={Sprout}
              title={search || catFilter !== 'all' ? 'No crop matches these filters' : 'No crops yet'}
              text={search || catFilter !== 'all' ? 'Try another name, or show all categories.' : 'Use Quick add on the left to add your first crop.'}
              action={(search || catFilter !== 'all') && <Button variant="secondary" onClick={() => { setSearch(''); setCatFilter('all'); }}>Clear filters</Button>} />
          ) : view === 'grid' ? (
            <ul className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))' }}>
              {pageItems.map(crop => (
                <li key={crop.id} onClick={() => openProps(crop)}
                  className={`group relative flex min-w-0 cursor-pointer flex-col rounded-xl border p-2.5 shadow-sm transition-colors focus-within:z-30 ${
                    propsCropId === crop.id ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-600/25' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60'}`}>
                  {/* Ligne 1 : initiale + menu */}
                  <div className="flex items-start justify-between gap-1">
                    <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold uppercase ring-1 ring-inset transition-colors ${
                      propsCropId === crop.id ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-emerald-50 text-emerald-800 ring-emerald-100'}`}>
                      {crop.name?.[0] || 'C'}
                    </span>
                    <div className="nk-icon-menu relative z-10 -mr-1 -mt-1 shrink-0 focus-within:z-40" onClick={(e) => e.stopPropagation()}>
                      <RowActions label={`More actions for ${crop.name}`} menu={menu(crop)} />
                    </div>
                  </div>
                  {/* Ligne 2 : nom (bouton principal de la carte, couvre toute la carte pour le clavier), catégorie · poids */}
                  <div className="mt-2 min-w-0">
                    <button type="button" onClick={(e) => { e.stopPropagation(); openProps(crop); }} aria-current={propsCropId === crop.id ? 'true' : undefined}
                      className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-emerald-600">
                      {crop.name}
                    </button>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-xs text-slate-500">
                      <span className="min-w-0 truncate">{catName(crop) || 'No category'}</span>
                      <span className="whitespace-nowrap font-bold tabular-nums text-slate-900">{crop.weight}<span className="ml-0.5 font-medium text-slate-500">kg</span></span>
                    </div>
                  </div>
                  {/* Ligne 3 : propriétés (un clic ouvre l'onglet) */}
                  <div className="relative z-10 mt-2 border-t border-slate-100 pt-2" onClick={(e) => e.stopPropagation()}>{propChips(crop, true)}</div>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => openSection('quick')}
                  className="flex h-full min-h-[132px] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-600 transition-colors hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20">
                  <Plus aria-hidden="true" size={18}/> Add a crop
                </button>
              </li>
            </ul>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="nk-table whitespace-nowrap">
                <thead>
                  <tr>
                    <th scope="col">Crop</th>
                    <th scope="col">Category</th>
                    <th scope="col" className="text-right">Weight (kg)</th>
                    {TABS.map(t => <th key={t.key} scope="col" className="text-center">{t.label}</th>)}
                    <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map(crop => (
                    <tr key={crop.id} onClick={() => openProps(crop)}
                      className={`cursor-pointer ${propsCropId === crop.id ? '!bg-emerald-50' : ''}`}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold uppercase ring-1 ring-inset ${
                            propsCropId === crop.id ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-emerald-50 text-emerald-800 ring-emerald-100'}`}>
                            {crop.name?.[0] || 'C'}
                          </span>
                          <button type="button" onClick={(e) => { e.stopPropagation(); openProps(crop); }} aria-current={propsCropId === crop.id ? 'true' : undefined}
                            className="whitespace-nowrap rounded text-left font-semibold text-slate-900 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                            {crop.name}
                          </button>
                        </div>
                      </td>
                      <td>{catName(crop)
                        ? <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{catName(crop)}</span>
                        : <span className="text-slate-400">—</span>}</td>
                      <td className="text-right tabular-nums">{crop.weight}</td>
                      {TABS.map(({ key, label }) => {
                        const n = propCounts[crop.id]?.[key] || 0;
                        const failed = propCounts.__failed?.[key];
                        const warn = key === 'hscodes' && !n && !failed;
                        return (
                          <td key={key} className="text-center">
                            <button type="button" onClick={(e) => { e.stopPropagation(); openProps(crop, key); }}
                              aria-label={`${failed ? 'Unknown number of' : n} ${label} for ${crop.name} — open`}
                              title={warn ? 'No HS code: this crop cannot be declared in a DDS' : `Open ${label}`}
                              className={`inline-flex h-7 min-w-[2.25rem] items-center justify-center rounded-lg px-2 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                                warn ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : n ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'}`}>
                              {failed ? '?' : n}
                            </button>
                          </td>
                        );
                      })}
                      <td className="text-right" onClick={(e) => e.stopPropagation()}><RowActions label={`More actions for ${crop.name}`} menu={menu(crop)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filtered.length > 0 && (
            <Pagination page={safePage} totalPages={totalPages} total={filtered.length} perPage={perPage}
              onPage={setPage} onPerPage={setPerPage} perPageOptions={[9, 18, 27, 54]} noun="crops" />
          )}

            </>
          )}
          {midView !== 'crops' && (() => {
            const props = {
              cropName: (id) => crops.find(c => c.id === Number(id))?.name || `Crop #${id}`,
              onOpen: (id, tab) => { const c = crops.find(x => x.id === Number(id)); if (c) openProps(c, tab); },
              onChanged: fetchPropCounts,
              crops, defaultCropId: propsCropId,
            };
            return { varieties: <VarietiesView {...props}/>, grades: <GradesView {...props}/>, hscodes: <HSCodesView {...props}/>,
                     kc: <KcView {...props}/>, irrigation: <IrrigationView {...props}/> }[midView];
          })()}

          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <Keyboard aria-hidden="true" size={14}/> Shortcuts: <kbd className="rounded border border-slate-200 bg-white px-1">/</kbd> search ·
            <kbd className="rounded border border-slate-200 bg-white px-1">N</kbd> quick add · <kbd className="rounded border border-slate-200 bg-white px-1">[</kbd> <kbd className="rounded border border-slate-200 bg-white px-1">]</kbd> show / hide side panels · <kbd className="rounded border border-slate-200 bg-white px-1">Enter</kbd> save ·
            <kbd className="rounded border border-slate-200 bg-white px-1">Esc</kbd> cancel
          </p>
        </section>

        {/* ── Colonne droite : détail fixe de la culture choisie ── */}
        {detailPanel === 'rail' ? (
          <aside aria-label="Crop details (collapsed)" className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:self-start">
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              <button type="button" onClick={() => setDetailPanel('open')} aria-label="Show details  ( ] )" title="Show details  ( ] )"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                <PanelRightOpen aria-hidden="true" size={18}/>
              </button>
              {propsCrop && (
                <>
                  <span aria-hidden="true" title={propsCrop.name}
                    className="my-1 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-sm font-bold uppercase text-white">{propsCrop.name?.[0]}</span>
                  {TABS.map(({ key, label, Icon }) => {
                    const n = propCounts[propsCrop.id]?.[key];
                    return (
                      <button key={key} type="button" onClick={() => openProps(propsCrop, key)}
                        aria-label={`${label} of ${propsCrop.name}${n !== undefined ? ` (${n})` : ''}`} title={`${label}${n !== undefined ? ` (${n})` : ''}`}
                        className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                          key === propsTab ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-100'}`}>
                        <Icon aria-hidden="true" size={18}/>
                        {n ? <span className="absolute right-0.5 top-0.5 min-w-[16px] rounded-full bg-emerald-700 px-1 text-[10px] font-bold leading-4 text-white">{n}</span> : null}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </aside>
        ) : (
        <aside aria-label="Crop details" className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:h-full lg:min-h-0">
          <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {propsCrop ? (
              <div className="flex min-h-0 flex-1 flex-col">{detail}</div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Sprout aria-hidden="true" size={22}/></span>
                <p className="font-semibold text-slate-900">Choose a crop</p>
                <p className="mt-1 text-sm text-slate-600">Click a card to see its varieties, grades, HS codes, Kc and irrigation here.</p>
              </div>
            )}
          </div>
        </aside>
        )}

      {/* ── Petits écrans : le détail s'ouvre par-dessus ── */}
      {propsCrop && <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={closeProps}/>}
      {propsCrop && (
        <div role="dialog" aria-modal="true" aria-label={`${propsCrop.name} properties`}
          className="fixed right-0 top-0 z-50 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl light-panel nk-font lg:hidden">
          {detail}
        </div>
      )}

      {/* ── Panneau d'édition complet ── */}
      {drawerOpen && <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm" onClick={closeDrawer}/>}
      <div role="dialog" aria-modal="true" aria-labelledby="crop-drawer-title" aria-hidden={!drawerOpen}
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300 ease-out light-panel nk-font ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-5">
          <div>
            <h2 id="crop-drawer-title" className="text-lg font-bold text-slate-900">{editingId ? 'Edit crop' : 'New crop'}</h2>
            <p className="mt-0.5 text-sm text-slate-600">{editingId ? 'Update the crop details' : 'Register a new crop'}</p>
          </div>
          <button type="button" onClick={closeDrawer} aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"><X size={18}/></button>
        </div>
        {drawerOpen && (
          <form id="crop-form" onSubmit={handleSubmit} noValidate className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <Field id="crop-name" label="Crop name" required error={formErrors.name}>
              <input id="crop-name" autoFocus type="text" placeholder="e.g. Cocoa" value={formData.name}
                aria-invalid={!!formErrors.name} aria-describedby={formErrors.name ? 'crop-name-error' : undefined}
                onChange={e => setFormData({ ...formData, name: e.target.value })} className={fieldCls(formErrors.name)}/>
            </Field>
            <Field id="crop-weight" label="Weight (kg)" required error={formErrors.weight}>
              <input id="crop-weight" type="number" step="0.01" min="0" placeholder="e.g. 50" value={formData.weight}
                aria-invalid={!!formErrors.weight} aria-describedby={formErrors.weight ? 'crop-weight-error' : undefined}
                onChange={e => setFormData({ ...formData, weight: e.target.value })} className={fieldCls(formErrors.weight)}/>
            </Field>
            <Field id="crop-category" label="Category">
              <select id="crop-category" value={formData.category_id} onChange={e => setFormData({ ...formData, category_id: e.target.value })} className={fieldCls(false)}>
                <option value="">No category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </form>
        )}
        <div className="flex shrink-0 gap-3 border-t border-slate-200 bg-white px-6 py-4">
          <Button variant="secondary" onClick={closeDrawer} className="flex-1">Cancel</Button>
          <Button type="submit" form="crop-form" icon={submitting ? Loader2 : Check} disabled={submitting} className="flex-1">
            {submitting ? 'Saving…' : editingId ? 'Save changes' : 'Create crop'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CropManager;

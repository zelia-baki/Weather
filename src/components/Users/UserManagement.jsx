import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import { PERMISSIONS_CONFIG, DEFAULT_PERMISSIONS, actionKey } from './permissionsConfig';
import {
  Users as UsersIcon, UserPlus, ShieldCheck, Pencil, Trash2, BarChart3, X, Plus, Filter,
  LayoutGrid, Rows3, PanelLeftClose, PanelLeftOpen, PanelRightOpen, Keyboard, Mail, Phone, Building2, CalendarDays, Check,
} from 'lucide-react';
import { PageHeader, Button, RowActions, EmptyState, ListSkeleton, SearchField, Section, Pagination, formatNumber } from '../ui/nk';

// Même organisation que la page Farms : panneau à gauche (actions, filtres), liste au milieu,
// détail de l'utilisateur choisi à droite (droits modifiables sur place), formulaire en tiroir.

const USER_TYPES = [
  { value: 'farmer', label: 'Farmer' },
  { value: 'forest', label: 'Forest' },
  { value: 'weather', label: 'Weather' },
  { value: 'admin', label: 'Admin' },
];
const typeLabel = (t) => USER_TYPES.find((x) => x.value === t)?.label || t || '—';

const EMPTY_FORM = {
  username: '', email: '', password: '', phonenumber: '',
  company_name: '', user_type: '', is_admin: false,
  has_access_wbii: false, permissions: { ...DEFAULT_PERMISSIONS },
};

const readJSON = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const fmtDate = (d) => {
  if (!d) return '—';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? String(d) : t.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
const countEnabled = (user) => PERMISSIONS_CONFIG.filter((p) => (user.permissions || {})[p.key]).length;

// ─── Interrupteur accessible ─────────────────────────────────────────────────
const Toggle = ({ checked, onToggle, label, disabled }) => (
  <button type="button" role="switch" aria-checked={!!checked} aria-label={label} onClick={onToggle} disabled={disabled}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200
      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 disabled:cursor-wait disabled:opacity-60
      ${checked ? 'bg-emerald-600' : 'bg-slate-300'}`}>
    <span aria-hidden="true" className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
  </button>
);

/** Une ligne « module » : icône, nom, description, interrupteur ; children = ses actions. */
const PermissionRow = ({ perm, enabled, onToggle, busy, who, children }) => {
  const { label, Icon, description } = perm;
  return (
    <li className={`rounded-xl border transition-colors ${enabled ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
          <Icon size={14} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{label}</span>
          {description && <span className="block truncate text-xs text-slate-500" title={description}>{description}</span>}
        </span>
        <Toggle checked={enabled} onToggle={onToggle} disabled={busy} label={`${label} for ${who}`} />
      </div>
      {children}
    </li>
  );
};

// Module : !!perms[m] ; action : permise tant qu'elle n'est pas décochée (même règle que le serveur)
const isOn = (perms, key) => (String(key).includes('.') ? (perms || {})[key] !== false : !!(perms || {})[key]);

/** Un module et, quand il est activé, chacune de ses actions (droits détaillés). */
const ModuleAccess = ({ perm, perms, onToggle, busyKey, who }) => {
  const on = isOn(perms, perm.key);
  const actions = perm.actions || [];
  const allowed = actions.filter((a) => isOn(perms, actionKey(perm.key, a.key))).length;
  return (
    <PermissionRow perm={{ ...perm, description: on && actions.length ? `${allowed} of ${actions.length} actions allowed` : perm.description }}
      who={who} enabled={on} busy={busyKey === perm.key} onToggle={() => onToggle(perm.key)}>
      {on && actions.length > 0 && (
        <ul aria-label={`${perm.label} actions`} className="space-y-0.5 border-t border-emerald-100 px-3 py-2">
          {actions.map((a) => {
            const key = actionKey(perm.key, a.key);
            const checked = isOn(perms, key);
            return (
              <li key={key} className="flex items-center gap-3 rounded-lg py-1 pl-11">
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${checked ? 'font-medium text-slate-900' : 'text-slate-500 line-through decoration-slate-300'}`}>{a.label}</span>
                  {a.description && <span className="block truncate text-xs text-slate-500" title={a.description}>{a.description}</span>}
                </span>
                <Toggle checked={checked} onToggle={() => onToggle(key)} disabled={busyKey === key} label={`${perm.label}: ${a.label} for ${who}`} />
              </li>
            );
          })}
        </ul>
      )}
    </PermissionRow>
  );
};

// ─── Tiroir création / modification ─────────────────────────────────────────
const inputCls = (err) => `h-10 w-full rounded-xl border bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:ring-4 ${
  err ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-600/15'}`;

const Field = ({ id, label, required, hint, error, children }) => (
  <div>
    <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
      {label}{required && <span aria-hidden="true" className="ml-0.5 text-red-600">*</span>}
    </label>
    {children}
    {error ? <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>
      : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
  </div>
);

const UserFormDrawer = ({ open, user, onClose, onSaved }) => {
  const editing = !!user;
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const firstRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(user ? {
      username: user.username || '', email: user.email || '', password: '',
      phonenumber: user.phonenumber || '', company_name: user.company_name || '',
      user_type: user.user_type || '', is_admin: !!user.is_admin, has_access_wbii: !!user.has_access_wbii,
      permissions: { ...DEFAULT_PERMISSIONS, ...(user.permissions || {}) },
    } : EMPTY_FORM);
    setTimeout(() => firstRef.current?.focus(), 50);
  }, [open, user]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const set = (name, value) => { setForm((p) => ({ ...p, [name]: value })); setErrors((p) => ({ ...p, [name]: undefined })); };
  const onInput = (e) => set(e.target.name, e.target.value);
  // Tout activer / désactiver : modules et chacune de leurs actions
  const setAll = (value) => setForm((p) => ({ ...p, permissions: Object.fromEntries(PERMISSIONS_CONFIG.flatMap((x) =>
    [[x.key, value], ...(x.actions || []).map((a) => [actionKey(x.key, a.key), value])])) }));

  const validate = () => {
    const e = {};
    if (!form.username.trim()) e.username = 'Enter a username.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email address, e.g. name@company.com.';
    if (!editing && form.password.length < 6) e.password = 'Use at least 6 characters.';
    if (!form.phonenumber.trim()) e.phonenumber = 'Enter a phone number.';
    if (!form.user_type) e.user_type = 'Choose an account type.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      const { data } = editing
        ? await axiosInstance.put(`/api/users/${user.id}/edit`, form)
        : await axiosInstance.post('/api/users/create', form);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
        title: editing ? `${form.username} updated` : `${form.username} created` });
      onSaved?.(editing ? user.id : (data?.id ?? data?.user?.id));
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.msg || err.response?.data?.error;
      Swal.fire({ title: 'Could not save the user', text: msg || 'Check the fields and try again.', icon: 'error' });
    } finally { setSaving(false); }
  };

  const enabled = PERMISSIONS_CONFIG.filter((p) => form.permissions[p.key]).length;

  return createPortal(
    <>
      <div className="fixed inset-0 z-[60] bg-slate-900/30" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="user-drawer-title"
        className="light-panel nk-font fixed right-0 top-0 z-[61] flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="user-drawer-title" className="text-lg font-bold text-slate-900">{editing ? `Edit ${user.username}` : 'Create user'}</h2>
            <p className="text-sm text-slate-600">{editing ? 'Change the account, its role and the modules it can use.' : 'New account, its role and the modules it can use.'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
            <X aria-hidden="true" size={18} />
          </button>
        </div>

        <form id="user-form" onSubmit={submit} noValidate className="nk-scroll flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <fieldset className="space-y-4">
            <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-700">1 · Account</legend>
            <Field id="u-username" label="Username" required error={errors.username}>
              <input ref={firstRef} id="u-username" name="username" autoComplete="off" value={form.username} onChange={onInput}
                aria-invalid={!!errors.username} aria-describedby={errors.username ? 'u-username-err' : undefined} className={inputCls(errors.username)} />
            </Field>
            <Field id="u-email" label="Email" required error={errors.email}>
              <input id="u-email" name="email" type="email" autoComplete="off" value={form.email} onChange={onInput} placeholder="name@company.com"
                aria-invalid={!!errors.email} aria-describedby={errors.email ? 'u-email-err' : undefined} className={inputCls(errors.email)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="u-password" label={editing ? 'New password' : 'Password'} required={!editing} error={errors.password}
                hint={editing ? 'Leave empty to keep the current one.' : 'At least 6 characters.'}>
                <input id="u-password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={onInput}
                  aria-invalid={!!errors.password} aria-describedby={errors.password ? 'u-password-err' : undefined} className={inputCls(errors.password)} />
              </Field>
              <Field id="u-phone" label="Phone" required error={errors.phonenumber}>
                <input id="u-phone" name="phonenumber" type="tel" autoComplete="off" value={form.phonenumber} onChange={onInput} placeholder="2567…"
                  aria-invalid={!!errors.phonenumber} aria-describedby={errors.phonenumber ? 'u-phone-err' : undefined} className={inputCls(errors.phonenumber)} />
              </Field>
            </div>
            <Field id="u-company" label="Company">
              <input id="u-company" name="company_name" autoComplete="off" value={form.company_name} onChange={onInput} className={inputCls(false)} />
            </Field>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-700">2 · Role</legend>
            <Field id="u-type" label="Account type" required error={errors.user_type}>
              <select id="u-type" name="user_type" value={form.user_type} onChange={onInput}
                aria-invalid={!!errors.user_type} aria-describedby={errors.user_type ? 'u-type-err' : undefined} className={inputCls(errors.user_type)}>
                <option value="">Choose a type</option>
                {USER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </Field>
            <ul className="space-y-2">
              <PermissionRow who={form.username || 'this user'} enabled={form.is_admin} onToggle={() => set('is_admin', !form.is_admin)}
                perm={{ label: 'Administrator', Icon: ShieldCheck, description: 'Sees every account and every farm' }} />
              <PermissionRow who={form.username || 'this user'} enabled={form.has_access_wbii} onToggle={() => set('has_access_wbii', !form.has_access_wbii)}
                perm={{ label: 'WBII', Icon: BarChart3, description: 'Weather-based index insurance module' }} />
            </ul>
          </fieldset>

          <fieldset>
            <div className="mb-3 flex items-center justify-between">
              <legend className="text-xs font-bold uppercase tracking-wider text-emerald-700">3 · Modules ({enabled}/{PERMISSIONS_CONFIG.length})</legend>
              <span className="flex gap-1">
                <button type="button" onClick={() => setAll(true)} className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">Enable all</button>
                <button type="button" onClick={() => setAll(false)} className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">Disable all</button>
              </span>
            </div>
            <ul className="space-y-2">
              {PERMISSIONS_CONFIG.map((p) => (
                <ModuleAccess key={p.key} perm={p} perms={form.permissions} who={form.username || 'this user'}
                  onToggle={(key) => setForm((f) => ({ ...f, permissions: { ...f.permissions, [key]: !isOn(f.permissions, key) } }))} />
              ))}
            </ul>
          </fieldset>
        </form>

        <div className="flex gap-3 border-t border-slate-200 px-6 py-4">
          <Button variant="secondary" type="button" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" form="user-form" icon={Check} disabled={saving} className="flex-1">
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create user'}
          </Button>
        </div>
      </div>
    </>,
    document.body,
  );
};

// ═════════════════════════════════════════════════════════════════════════════
const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');      // '' | admin | wbii | <permission key>
  const [busyKey, setBusyKey] = useState(null);          // interrupteur en cours d'enregistrement
  const [drawer, setDrawer] = useState({ open: false, user: null });

  const [view, setView] = useState(() => localStorage.getItem('nk_user_view') || 'grid');
  const [panel, setPanel] = useState(() => localStorage.getItem('nk_user_panel') || 'open');
  const [detailPanel, setDetailPanel] = useState(() => localStorage.getItem('nk_user_detail') || 'open');
  const [sections, setSections] = useState(() => readJSON('nk_user_sections', { actions: true, filters: true }));
  useEffect(() => { localStorage.setItem('nk_user_view', view); }, [view]);
  useEffect(() => { localStorage.setItem('nk_user_panel', panel); }, [panel]);
  useEffect(() => { localStorage.setItem('nk_user_detail', detailPanel); }, [detailPanel]);
  useEffect(() => { localStorage.setItem('nk_user_sections', JSON.stringify(sections)); }, [sections]);
  const toggleSection = (k) => setSections((s) => ({ ...s, [k]: !s[k] }));
  const openSection = (k) => { setPanel('open'); setSections((s) => ({ ...s, [k]: true })); };

  // Utilisateur choisi dans l'URL (?user=12) : lien partageable, retour arrière
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('user');
  const selectUser = (id) => {
    setDetailPanel('open');
    setParams((p) => { const n = new URLSearchParams(p); if (id == null) n.delete('user'); else n.set('user', String(id)); return n; }, { replace: true });
  };
  const selected = users.find((u) => String(u.id) === String(selectedId)) || null;
  const closeDetail = () => (window.innerWidth >= 1024 ? setDetailPanel('rail') : selectUser(null));

  const searchRef = useRef(null);
  const openCreate = () => setDrawer({ open: true, user: null });

  const fetchUsers = async () => {
    try {
      const { data } = await axiosInstance.get('/api/users/');
      setUsers(Array.isArray(data) ? data.filter(Boolean) : []);
    } catch (err) {
      console.error('Fetch users error:', err);
    } finally { setLoading(false); }
  };
  useEffect(() => { fetchUsers(); }, []);

  // Grand écran : le premier utilisateur est ouvert à droite s'il n'y en a pas
  useEffect(() => {
    if (!selectedId && users.length && window.innerWidth >= 1280) selectUser(users[0].id);
  }, [users]); // eslint-disable-line react-hooks/exhaustive-deps

  // Raccourcis : / recherche · N nouvel utilisateur · [ ] panneaux
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable || drawer.open) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.querySelector('input')?.focus(); }
      if (e.key === 'n') { e.preventDefault(); openCreate(); }
      if (e.key === '[') setPanel((p) => (p === 'open' ? 'rail' : 'open'));
      if (e.key === ']') setDetailPanel((p) => (p === 'open' ? 'rail' : 'open'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer.open]);

  // ─── Changements immédiats (depuis le détail) ──────────────────────────────
  const patchUser = (id, patch) => setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));

  const toggleWbii = async (user) => {
    const value = !user.has_access_wbii;
    setBusyKey('wbii');
    try {
      await axiosInstance.put(`/api/users/${user.id}/edit`, { ...user, has_access_wbii: value });
      patchUser(user.id, { has_access_wbii: value });
    } catch {
      Swal.fire({ title: 'Error', text: 'Could not update WBII access.', icon: 'error' });
    } finally { setBusyKey(null); }
  };

  const togglePermission = async (user, key) => {
    const current = user.permissions || {};
    const perms = { ...DEFAULT_PERMISSIONS, ...current, [key]: !isOn(current, key) };
    setBusyKey(key);
    try {
      await axiosInstance.patch(`/api/users/${user.id}/update-permissions`, { permissions: perms });
      patchUser(user.id, { permissions: perms });
      // Jeton de l'admin rafraîchi pour voir l'état à jour ; l'utilisateur concerné l'aura à sa prochaine navigation
      axiosInstance.post('/api/token/refresh').then(({ data }) => {
        if (data.token) localStorage.setItem('token', data.token);
      }).catch(() => {});
    } catch {
      Swal.fire({ title: 'Error', text: 'Could not update permissions.', icon: 'error' });
    } finally { setBusyKey(null); }
  };

  const deleteUser = async (user) => {
    const r = await Swal.fire({
      title: `Delete ${user.username}?`, text: 'The account is removed for good. This cannot be undone.',
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Delete', cancelButtonText: 'Keep', confirmButtonColor: '#b91c1c',
    });
    if (!r.isConfirmed) return;
    try {
      await axiosInstance.delete(`/api/users/${user.id}/delete`);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      if (String(user.id) === String(selectedId)) selectUser(null);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `${user.username} deleted`, showConfirmButton: false, timer: 2500 });
    } catch {
      Swal.fire({ title: 'Error', text: 'Could not delete the user.', icon: 'error' });
    }
  };

  // ─── Filtres ───────────────────────────────────────────────────────────────
  const q = search.trim().toLowerCase();
  const shown = useMemo(() => users.filter((u) => {
    if (typeFilter && u.user_type !== typeFilter) return false;
    if (roleFilter === 'admin' && !u.is_admin) return false;
    if (roleFilter === 'wbii' && !u.has_access_wbii) return false;
    if (roleFilter && !['admin', 'wbii'].includes(roleFilter) && !(u.permissions || {})[roleFilter]) return false;
    return !q || [u.username, u.email, u.user_type, u.company_name, u.phonenumber].some((v) => String(v || '').toLowerCase().includes(q));
  }), [users, typeFilter, roleFilter, q]);
  const activeFilters = (typeFilter ? 1 : 0) + (roleFilter ? 1 : 0);

  // Pagination (côté client : la liste arrive en une fois)
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(() => Number(localStorage.getItem('nk_user_per_page')) || 24);
  useEffect(() => { localStorage.setItem('nk_user_per_page', String(perPage)); }, [perPage]);
  useEffect(() => { setPage(1); }, [q, typeFilter, roleFilter, perPage]);
  const totalPages = Math.max(1, Math.ceil(shown.length / perPage));
  const curPage = Math.min(page, totalPages);
  const pageUsers = shown.slice((curPage - 1) * perPage, curPage * perPage);
  const listRef = useRef(null);
  const goPage = (n) => { setPage(n); listRef.current?.scrollTo?.({ top: 0 }); };
  // Utilisateur ouvert par lien (?user=) : on affiche sa page
  useEffect(() => {
    const i = shown.findIndex((u) => String(u.id) === String(selectedId));
    if (i >= 0) setPage(Math.floor(i / perPage) + 1);
  }, [users.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (fn) => users.filter(fn).length;

  const filterBtn = (active, onClick, label, n) => (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
        active ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50'}`}>
      <span className="truncate">{label}</span>
      <span className="ml-2 rounded-full bg-slate-100 px-2 text-xs font-semibold tabular-nums text-slate-600">{n}</span>
    </button>
  );

  const menuFor = (user) => [
    { icon: Pencil, label: 'Edit user', onClick: () => setDrawer({ open: true, user }) },
    { icon: Trash2, label: 'Delete user', danger: true, onClick: () => deleteUser(user) },
  ];

  const Avatar = ({ user, size = 'h-10 w-10 text-sm' }) => (
    <span aria-hidden="true" className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-emerald-50 font-bold uppercase text-emerald-800 ring-1 ring-inset ring-emerald-100`}>
      {(user.username || user.email || '?')[0]}
    </span>
  );
  const Badges = ({ user }) => (
    <>
      {user.is_admin && (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
          <ShieldCheck aria-hidden="true" className="h-3 w-3" /> Admin
        </span>
      )}
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{typeLabel(user.user_type)}</span>
    </>
  );

  // ─── Détail de l'utilisateur choisi ──────────────────────────────────────────
  const detail = selected && (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
        <Avatar user={selected} size="h-12 w-12 text-lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-slate-900">{selected.username}</h2>
          <div className="mt-1 flex flex-wrap gap-1.5"><Badges user={selected} /></div>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" icon={Pencil} onClick={() => setDrawer({ open: true, user: selected })} className="min-h-[36px] px-3">Edit</Button>
            <Button variant="secondary" icon={Trash2} onClick={() => deleteUser(selected)} className="min-h-[36px] px-3 text-red-700 hover:bg-red-50">Delete</Button>
          </div>
        </div>
        <button type="button" onClick={closeDetail} aria-label="Close details" title="Close details  ( ] )"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <X aria-hidden="true" size={18} />
        </button>
      </div>

      <div className="nk-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <dl className="space-y-3">
          {[
            { Icon: Mail, label: 'Email', value: selected.email },
            { Icon: Phone, label: 'Phone', value: selected.phonenumber },
            { Icon: Building2, label: 'Company', value: selected.company_name },
            { Icon: CalendarDays, label: 'Created', value: fmtDate(selected.date_created) },
          ].map(({ Icon, label, value }) => (
            <div key={label} className="flex items-start gap-3">
              <Icon aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="break-words text-sm text-slate-900">{value || '—'}</dd>
              </div>
            </div>
          ))}
        </dl>

        <section aria-labelledby="ud-access">
          <h3 id="ud-access" className="mb-1 text-sm font-bold text-slate-900">Access</h3>
          <p className="mb-3 text-xs text-slate-500">Changes are saved as soon as you switch them. The user sees them at their next page load.</p>
          <ul className="space-y-2">
            <PermissionRow who={selected.username} enabled={selected.has_access_wbii} busy={busyKey === 'wbii'} onToggle={() => toggleWbii(selected)}
              perm={{ label: 'WBII', Icon: BarChart3, description: 'Weather-based index insurance module' }} />
            {PERMISSIONS_CONFIG.map((p) => (
              <ModuleAccess key={p.key} perm={p} perms={selected.permissions} who={selected.username}
                busyKey={busyKey} onToggle={(key) => togglePermission(selected, key)} />
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Administrator role: change it with Edit.</p>
        </section>
      </div>
    </div>
  );

  const cols = panel === 'rail'
    ? (detailPanel === 'rail' ? 'lg:grid-cols-[60px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[60px_minmax(0,1fr)_340px] xl:grid-cols-[60px_minmax(0,1fr)_400px]')
    : (detailPanel === 'rail' ? 'lg:grid-cols-[220px_minmax(0,1fr)_60px] xl:grid-cols-[250px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[220px_minmax(0,1fr)_340px] xl:grid-cols-[250px_minmax(0,1fr)_400px]');
  const showMobileDetail = !!selected && typeof window !== 'undefined' && window.innerWidth < 1024;

  return (
    // Grand écran : le titre ne couvre que le panneau et la liste ; le détail (3e colonne) monte en haut
    <div className={`light-panel grid gap-y-5 lg:h-[calc(100vh-6.25rem)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-5 lg:gap-y-0 ${cols}`}>
      <div className="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-start-1">
        <PageHeader icon={UsersIcon} eyebrow="Admin" title="Users"
          subtitle={`${formatNumber(users.length)} accounts · click a user to see and change their access on the right`} />
      </div>

      {/* ── Gauche : actions et filtres, ou barre d'icônes ── */}
      {panel === 'rail' ? (
        <aside aria-label="User panel (collapsed)" className="hidden lg:col-start-1 lg:row-start-2 lg:block lg:self-start">
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            {[
              { k: 'expand', Icon: PanelLeftOpen, label: 'Show panel  ( [ )', onClick: () => setPanel('open') },
              { k: 'new', Icon: UserPlus, label: 'Create user  ( N )', onClick: openCreate },
              { k: 'filters', Icon: Filter, label: 'Filters', onClick: () => openSection('filters') },
            ].map(({ k, Icon, label, onClick }) => (
              <button key={k} type="button" onClick={onClick} aria-label={label} title={label}
                className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  k === 'expand' ? 'text-slate-600 hover:bg-slate-100' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                <Icon aria-hidden="true" size={18} />
              </button>
            ))}
            {activeFilters > 0 && <span className="mt-1 h-2 w-2 rounded-full bg-emerald-600" title="A filter is active" />}
          </div>
        </aside>
      ) : (
        <aside aria-label="User panel" className="nk-scroll space-y-3 lg:col-start-1 lg:row-start-2 lg:h-full lg:overflow-y-auto lg:pr-1">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Panel</p>
            <button type="button" onClick={() => setPanel('rail')} title="Hide panel  ( [ )"
              className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex">
              <PanelLeftClose aria-hidden="true" size={15} /> Hide
            </button>
          </div>

          <Section id="usec-actions" title="Quick actions" icon={Plus} open={sections.actions} onToggle={() => toggleSection('actions')}>
            <div className="p-1"><Button icon={UserPlus} onClick={openCreate} className="w-full">Create user</Button></div>
          </Section>

          <Section id="usec-filters" title="Filters" icon={Filter} open={sections.filters} onToggle={() => toggleSection('filters')}
            badge={activeFilters > 0 && <span className="rounded-full bg-emerald-600 px-2 text-xs font-bold text-white">{activeFilters}</span>}>
            <div className="space-y-3 p-1">
              <div>
                <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Account type</p>
                {filterBtn(!typeFilter, () => setTypeFilter(''), 'All types', users.length)}
                {USER_TYPES.map((t) => filterBtn(typeFilter === t.value, () => setTypeFilter(typeFilter === t.value ? '' : t.value), t.label, count((u) => u.user_type === t.value)))}
              </div>
              <div>
                <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Access</p>
                {filterBtn(roleFilter === 'admin', () => setRoleFilter(roleFilter === 'admin' ? '' : 'admin'), 'Administrators', count((u) => u.is_admin))}
                {filterBtn(roleFilter === 'wbii', () => setRoleFilter(roleFilter === 'wbii' ? '' : 'wbii'), 'WBII', count((u) => u.has_access_wbii))}
                {PERMISSIONS_CONFIG.map((p) => filterBtn(roleFilter === p.key, () => setRoleFilter(roleFilter === p.key ? '' : p.key), p.label, count((u) => (u.permissions || {})[p.key])))}
              </div>
              {activeFilters > 0 && (
                <button type="button" onClick={() => { setTypeFilter(''); setRoleFilter(''); }}
                  className="w-full rounded-lg px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">Clear filters</button>
              )}
            </div>
          </Section>
        </aside>
      )}

      {/* ── Milieu : la liste ── */}
      <section ref={listRef} aria-label="Users" className="nk-scroll min-w-0 lg:col-start-2 lg:row-start-2 lg:h-full lg:overflow-y-auto lg:pr-1">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div ref={searchRef} className="min-w-[220px] flex-1">
            <SearchField id="user-search" label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')}
              placeholder="Search by name, email, phone or company…  ( / )" />
          </div>
          <div role="group" aria-label="View" className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {[{ k: 'grid', Icon: LayoutGrid, label: 'Cards' }, { k: 'table', Icon: Rows3, label: 'Table' }].map(({ k, Icon, label }) => (
              <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${view === k ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'}`}>
                <Icon aria-hidden="true" size={15} /> {label}
              </button>
            ))}
          </div>
        </div>

        {(q || activeFilters > 0) && !loading && (
          <p className="mb-3 text-sm text-slate-600" aria-live="polite">{shown.length} of {users.length} users</p>
        )}

        {loading ? <ListSkeleton rows={6} /> : shown.length === 0 ? (
          <EmptyState icon={UsersIcon} title={q || activeFilters ? 'No user matches' : 'No users yet'}
            text={q || activeFilters ? 'Try another name, or clear the filters.' : 'Create the first account to get started.'}
            action={q || activeFilters
              ? <Button variant="secondary" onClick={() => { setSearch(''); setTypeFilter(''); setRoleFilter(''); }}>Clear search and filters</Button>
              : <Button icon={UserPlus} onClick={openCreate}>Create user</Button>} />
        ) : view === 'table' ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">User</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3">Company</th>
                  <th scope="col" className="px-4 py-3 text-right">Modules</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageUsers.map((u) => {
                  const active = String(u.id) === String(selectedId);
                  return (
                    <tr key={u.id} onClick={() => selectUser(u.id)} aria-selected={active}
                      className={`cursor-pointer transition-colors ${active ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3">
                        <button type="button" onClick={(e) => { e.stopPropagation(); selectUser(u.id); }} className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                          <span className="block font-semibold text-slate-900">{u.username}{u.is_admin && <ShieldCheck aria-label="Admin" className="ml-1 inline h-3.5 w-3.5 text-amber-600" />}</span>
                          <span className="block text-xs text-slate-500">{u.email}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{typeLabel(u.user_type)}</td>
                      <td className="px-4 py-3 text-slate-700">{u.company_name || '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">{countEnabled(u)}{u.has_access_wbii ? ' + WBII' : ''}</td>
                      <td className="px-2 py-2" onClick={(e) => e.stopPropagation()}>
                        <RowActions label={`More actions for ${u.username}`} menu={menuFor(u)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          // Petites cartes, comme la page Farms
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {pageUsers.map((u) => {
              const active = String(u.id) === String(selectedId);
              const n = countEnabled(u);
              return (
                <li key={u.id} onClick={() => selectUser(u.id)}
                  className={`group relative flex min-w-0 cursor-pointer flex-col rounded-xl border p-2.5 shadow-sm transition-colors focus-within:z-30 ${
                    active ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-600/25' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60'}`}>
                  <div className="flex items-start justify-between gap-1">
                    <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold uppercase ring-1 ring-inset ${
                      active ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-emerald-50 text-emerald-800 ring-emerald-100'}`}>{(u.username || u.email || '?')[0]}</span>
                    <div className="nk-icon-menu relative z-10 -mr-1 -mt-1 shrink-0 focus-within:z-40" onClick={(e) => e.stopPropagation()}>
                      <RowActions label={`More actions for ${u.username}`} menu={menuFor(u)} />
                    </div>
                  </div>
                  <div className="mt-2 min-w-0">
                    <button type="button" onClick={(e) => { e.stopPropagation(); selectUser(u.id); }} aria-current={active ? 'true' : undefined}
                      className="flex max-w-full items-center gap-1 truncate text-left text-sm font-semibold text-slate-900 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-emerald-600">
                      <span className="truncate">{u.username}</span>
                      {u.is_admin && <ShieldCheck aria-label="Admin" className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                    </button>
                    <p className="truncate text-xs text-slate-500" title={u.email}>{u.email}</p>
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 truncate border-t border-slate-100 pt-2 text-xs text-slate-600">
                    <span className="truncate">{typeLabel(u.user_type)}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="truncate">{n ? `${n} module${n > 1 ? 's' : ''}` : 'No modules'}{u.has_access_wbii ? ' + WBII' : ''}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && shown.length > 0 && (
          <div>
            <Pagination page={curPage} totalPages={totalPages} total={shown.length} perPage={perPage}
              onPage={goPage} onPerPage={setPerPage} perPageOptions={[12, 24, 48, 96]} noun="users" />
          </div>
        )}

        <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Keyboard aria-hidden="true" size={14} /> Shortcuts: <kbd className="rounded border border-slate-200 bg-white px-1">/</kbd> search ·
          <kbd className="rounded border border-slate-200 bg-white px-1">N</kbd> new user ·
          <kbd className="rounded border border-slate-200 bg-white px-1">[</kbd> <kbd className="rounded border border-slate-200 bg-white px-1">]</kbd> show / hide side panels
        </p>
      </section>

      {/* ── Droite : détail de l'utilisateur choisi, ou barre d'icônes ── */}
      {detailPanel === 'rail' ? (
        <aside aria-label="User details (collapsed)" className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:self-start">
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            <button type="button" onClick={() => setDetailPanel('open')} aria-label="Show details  ( ] )" title="Show details  ( ] )"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100">
              <PanelRightOpen aria-hidden="true" size={18} />
            </button>
            {selected && <span title={selected.username} className="my-1"><Avatar user={selected} size="h-9 w-9 text-sm" /></span>}
          </div>
        </aside>
      ) : (
        <aside aria-label="User details" className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:h-full lg:min-h-0">
          <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {selected ? detail : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UsersIcon aria-hidden="true" size={22} /></span>
                <p className="font-semibold text-slate-900">Choose a user</p>
                <p className="mt-1 text-sm text-slate-600">Click a user to see their details and switch their modules on or off here.</p>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ── Petits écrans : le détail s'ouvre par-dessus ── */}
      {showMobileDetail && <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => selectUser(null)} />}
      {showMobileDetail && (
        <div role="dialog" aria-modal="true" aria-label={`${selected.username} details`}
          className="light-panel nk-font fixed right-0 top-0 z-50 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl lg:hidden">
          {detail}
        </div>
      )}

      <UserFormDrawer open={drawer.open} user={drawer.user} onClose={() => setDrawer({ open: false, user: null })}
        onSaved={(id) => { fetchUsers(); if (id != null) selectUser(id); }} />
    </div>
  );
};

export default UserManagement;

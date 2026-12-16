import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import {
  Tag, Plus, Filter, PanelLeftClose, PanelLeftOpen, PanelRightOpen, X, Check, Pencil, Trash2, Copy,
  AlertTriangle, Receipt, KeyRound, BarChart3, MapPin, HelpCircle, Users as UsersIcon, Smartphone, Store,
  BadgeCheck, CircleDollarSign, Clock, Keyboard,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { PageHeader, Button, RowActions, EmptyState, ListSkeleton, SearchField, Section, Pagination, Badge, formatNumber } from '../ui/nk';
import { CollapsibleCard } from '../Eudr/dds/ddsViews';
import { accessTerms, formatPrice } from '../../hooks/usePaidFeature';

// =============================================================================
//  Features — les fonctionnalités payantes et leurs paiements.
//  Même organisation que Users / Farms : panneau à gauche (actions, chiffres,
//  filtres), liste au milieu (fonctionnalités ou paiements), détail à droite,
//  formulaires en tiroir.
//
//  La liste vient du catalogue du backend (/api/feature/catalog) : une
//  fonctionnalité que l'app utilise mais qui n'a pas de prix apparaît en tête,
//  « Set price » pré-remplit le prix suggéré.
// =============================================================================

const CURRENCIES = ['UGX', 'USD', 'EUR', 'KES', 'TZS', 'RWF', 'GBP', 'ZAR'];
const AUDIENCE = {
  account: { label: 'Signed-in users', Icon: UsersIcon, hint: 'Access is tied to the account.' },
  guest:   { label: 'Guests', Icon: Smartphone, hint: 'No account: access is tied to the phone number.' },
  receipt: { label: 'Per receipt (2tume)', Icon: Store, hint: 'No account: one payment opens one warehouse receipt.' },
};
const PAY_STATUS = {
  success: { label: 'Paid', tone: 'emerald' },
  pending: { label: 'Pending', tone: 'amber' },
  failed:  { label: 'Failed', tone: 'red' },
};
const METHOD = { mobile_money: 'Mobile Money', dpo: 'Card / DPO', cybersource: 'Card' };

const readJSON = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const fmtDate = (d, withTime = false) => {
  if (!d) return '—';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? String(d) : t.toLocaleString(undefined, withTime
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' });
};
const revenueText = (rev) => {
  const parts = Object.entries(rev || {}).map(([c, a]) => formatPrice(a, c));
  return parts.length ? parts.join(' + ') : '—';
};
const mainPrice = (f) => {
  const cur = f.default_currency && f.prices?.[f.default_currency] != null ? f.default_currency : Object.keys(f.prices || {})[0];
  return cur ? formatPrice(f.prices[cur], cur) : null;
};
const isActive = (a) => a.payment_status === 'success'
  && (!a.access_expires_at || new Date(a.access_expires_at) > new Date())
  && (a.usage_left == null || a.usage_left > 0);
const featureState = (f) => (!f.in_catalog ? 'unused' : f.priced ? 'priced' : 'unpriced');

// ─── Champs ──────────────────────────────────────────────────────────────────
const inputCls = (err) => `h-10 w-full rounded-xl border bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition-colors focus:ring-4 ${
  err ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-600/15'}`;

const Field = ({ id, label, required, hint, error, children }) => (
  <div>
    <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
      {label}{required && <span aria-hidden="true" className="ml-0.5 text-red-600">*</span>}
    </label>
    {children}
    {error ? <p role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>
      : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
  </div>
);

/** Tiroir latéral commun aux deux formulaires. */
const Drawer = ({ open, title, subtitle, onClose, formId, saving, submitLabel, children }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <>
      <div className="fixed inset-0 z-[60] bg-slate-900/30" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title}
        className="light-panel nk-font fixed right-0 top-0 z-[61] flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        <div className="nk-scroll flex-1 overflow-y-auto px-6 py-5">{children}</div>
        <div className="flex gap-3 border-t border-slate-200 px-6 py-4">
          <Button variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" form={formId} icon={Check} disabled={saving} className="flex-1">{saving ? 'Saving…' : submitLabel}</Button>
        </div>
      </div>
    </>,
    document.body,
  );
};

// ─── Tiroir : prix d'une fonctionnalité ─────────────────────────────────────
const priceRows = (prices) => Object.entries(prices || {}).map(([currency, amount]) => ({ currency, amount: String(amount) }));

const FeatureDrawer = ({ open, feature, catalog, onClose, onSaved }) => {
  const editing = !!feature?.id;
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    // Fonctionnalité du catalogue sans prix : on part du prix suggéré
    const base = feature?.id ? feature : { ...(feature || {}), ...(feature?.suggested || {}) };
    setForm({
      feature_name: base.feature_name || '',
      description: base.description || '',
      duration_days: base.duration_days ?? '',
      usage_limit: base.usage_limit ?? '',
      prices: priceRows(base.prices).length ? priceRows(base.prices) : [{ currency: 'UGX', amount: '' }],
      default_currency: base.default_currency || Object.keys(base.prices || {})[0] || 'UGX',
    });
  }, [open, feature]);

  if (!open || !form) return null;
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const setRow = (i, k, v) => set('prices', form.prices.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const entry = catalog.find((c) => c.feature_name === form.feature_name);
  const unpriced = catalog.filter((c) => c.in_catalog && !c.priced);
  const usedCurrencies = form.prices.map((r) => r.currency);
  const validRows = form.prices.filter((r) => r.currency && r.amount !== '' && Number(r.amount) >= 0);
  const preview = { duration_days: Number(form.duration_days) || null, usage_limit: Number(form.usage_limit) || null };
  const defaultRow = validRows.find((r) => r.currency === form.default_currency) || validRows[0];

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!/^[a-z0-9_]+$/.test(form.feature_name)) e.feature_name = 'Use lowercase letters, digits and _ only, e.g. reportcarbon.';
    if (!validRows.length) e.prices = 'Enter at least one price.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload = {
      feature_name: form.feature_name,
      description: form.description || null,
      duration_days: form.duration_days === '' ? null : Number(form.duration_days),
      usage_limit: form.usage_limit === '' ? null : Number(form.usage_limit),
      prices: Object.fromEntries(validRows.map((r) => [r.currency, Number(r.amount)])),
      default_currency: validRows.some((r) => r.currency === form.default_currency) ? form.default_currency : validRows[0].currency,
    };
    setSaving(true);
    try {
      if (editing) await axiosInstance.put(`/api/feature/price/${feature.id}/edit`, payload);
      else await axiosInstance.post('/api/feature/price/create', payload);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
        title: `${entry?.label || form.feature_name} ${editing ? 'updated' : 'priced'}` });
      onSaved(form.feature_name);
      onClose();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Could not save the price', text: err.response?.data?.error || 'Check the fields and try again.' });
    } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} formId="feature-form" saving={saving}
      title={editing ? `Edit ${feature.label || feature.feature_name}` : 'Set a price'}
      subtitle="What the customer pays, and what the payment gives them."
      submitLabel={editing ? 'Save changes' : 'Save the price'}>
      <form id="feature-form" onSubmit={submit} noValidate className="space-y-6">
        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-700">1 · Feature</legend>
          {editing ? (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm"><span className="font-semibold text-slate-900">{feature.label}</span>
              <span className="ml-2 font-mono text-xs text-slate-500">{feature.feature_name}</span></p>
          ) : (
            <Field id="f-key" label="Feature" required error={errors.feature_name}
              hint={entry ? entry.description : 'Pick one the app already uses. A new key only works once a page asks for it.'}>
              <input id="f-key" list="f-keys" className={`${inputCls(errors.feature_name)} font-mono`} value={form.feature_name}
                onChange={(e) => {
                  const key = e.target.value.trim();
                  const c = catalog.find((x) => x.feature_name === key);
                  if (c && !c.priced) {
                    setForm((f) => ({ ...f, feature_name: key, description: c.description || '',
                      duration_days: c.suggested?.duration_days ?? '', usage_limit: c.suggested?.usage_limit ?? '',
                      prices: priceRows(c.suggested?.prices).length ? priceRows(c.suggested.prices) : f.prices }));
                  } else set('feature_name', key);
                }} placeholder="e.g. reportcarbon" />
              <datalist id="f-keys">{unpriced.map((c) => <option key={c.feature_name} value={c.feature_name}>{c.label}</option>)}</datalist>
            </Field>
          )}
          <Field id="f-desc" label="Description" hint="Shown to admins; customers see the feature name.">
            <input id="f-desc" className={inputCls(false)} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-700">2 · Price</legend>
          <p className="text-xs text-slate-500">Mobile Money always charges in UGX: without a UGX price, the default price is converted at today&apos;s rate.</p>
          {form.prices.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <select aria-label={`Currency ${i + 1}`} className={`${inputCls(false)} w-28`} value={row.currency} onChange={(e) => setRow(i, 'currency', e.target.value)}>
                {CURRENCIES.filter((c) => c === row.currency || !usedCurrencies.includes(c)).map((c) => <option key={c}>{c}</option>)}
              </select>
              <input aria-label={`Price in ${row.currency}`} type="number" min="0" step="any" className={inputCls(errors.prices)}
                value={row.amount} onChange={(e) => setRow(i, 'amount', e.target.value)} placeholder="0" />
              <label className="flex shrink-0 items-center gap-1 text-xs text-slate-600" title="Price shown first">
                <input type="radio" name="f-default" checked={form.default_currency === row.currency} onChange={() => set('default_currency', row.currency)} /> Default
              </label>
              <button type="button" aria-label={`Remove ${row.currency}`} disabled={form.prices.length === 1}
                onClick={() => set('prices', form.prices.filter((_, j) => j !== i))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30">
                <Trash2 aria-hidden="true" size={15} />
              </button>
            </div>
          ))}
          {errors.prices && <p role="alert" className="text-xs font-medium text-red-700">{errors.prices}</p>}
          {form.prices.length < CURRENCIES.length && (
            <button type="button" onClick={() => set('prices', [...form.prices, { currency: CURRENCIES.find((c) => !usedCurrencies.includes(c)), amount: '' }])}
              className="text-sm font-semibold text-emerald-800 hover:underline">+ Add a currency</button>
          )}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-700">3 · What one payment gives</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="f-days" label="Access (days)" hint="Empty = never expires.">
              <input id="f-days" type="number" min="1" className={inputCls(false)} value={form.duration_days} onChange={(e) => set('duration_days', e.target.value)} />
            </Field>
            <Field id="f-uses" label="Uses" hint="Empty = unlimited during the access.">
              <input id="f-uses" type="number" min="1" className={inputCls(false)} value={form.usage_limit} onChange={(e) => set('usage_limit', e.target.value)} />
            </Field>
          </div>
        </fieldset>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">The customer sees</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{defaultRow ? formatPrice(defaultRow.amount, defaultRow.currency) : '—'}</p>
          <p className="text-sm text-emerald-800">{accessTerms(preview) || 'Unlimited access'}</p>
        </div>
      </form>
    </Drawer>
  );
};

// ─── Tiroir : accès accordé / paiement enregistré à la main ─────────────────
const AccessDrawer = ({ open, access, featureName, catalog, users, onClose, onSaved }) => {
  const editing = !!access?.id;
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(access?.id ? {
      who: access.user_id ? 'account' : 'guest',
      feature_name: access.feature_name, user_id: access.user_id || '', guest_phone_number: access.guest_phone_number || '',
      txn_id: access.txn_id, payment_status: access.payment_status || 'pending',
      access_expires_at: access.access_expires_at ? access.access_expires_at.slice(0, 10) : '',
      usage_left: access.usage_left ?? '', amount: access.amount ?? '', currency: access.currency || 'UGX',
    } : {
      who: 'account', feature_name: featureName || '', user_id: '', guest_phone_number: '',
      txn_id: `MANUAL-${Date.now()}`, payment_status: 'success', access_expires_at: '', usage_left: '', amount: '', currency: 'UGX',
    });
  }, [open, access, featureName]);

  if (!open || !form) return null;
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const feature = catalog.find((c) => c.feature_name === form.feature_name);

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!form.feature_name) e.feature_name = 'Choose a feature.';
    if (form.who === 'account' && !form.user_id) e.user_id = 'Choose the account.';
    if (form.who === 'guest' && form.guest_phone_number.replace(/\D/g, '').length < 9) e.guest_phone_number = 'Enter the phone number with its country code.';
    if (!form.txn_id.trim()) e.txn_id = 'Enter a reference.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const payload = {
      feature_name: form.feature_name, txn_id: form.txn_id.trim(), payment_status: form.payment_status,
      user_id: form.who === 'account' ? Number(form.user_id) : null,
      guest_phone_number: form.who === 'guest' ? form.guest_phone_number.replace(/\D/g, '') : null,
      access_expires_at: form.access_expires_at || (editing ? '' : null),
      usage_left: form.usage_left === '' ? (editing ? '' : null) : Number(form.usage_left),
      amount: form.amount === '' ? null : Number(form.amount), currency: form.currency,
    };
    setSaving(true);
    try {
      if (editing) await axiosInstance.put(`/api/feature/access/${access.id}/edit`, payload);
      else await axiosInstance.post('/api/feature/access/create', payload);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
        title: editing ? 'Payment updated' : 'Access granted' });
      onSaved();
      onClose();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Could not save', text: err.response?.data?.error || 'Check the fields and try again.' });
    } finally { setSaving(false); }
  };

  return (
    <Drawer open={open} onClose={onClose} formId="access-form" saving={saving}
      title={editing ? 'Edit payment' : 'Grant access'}
      subtitle={editing ? `Reference ${access.txn_id}` : 'For a payment received outside the app, or a free access.'}
      submitLabel={editing ? 'Save changes' : 'Grant access'}>
      <form id="access-form" onSubmit={submit} noValidate className="space-y-5">
        <Field id="a-feature" label="Feature" required error={errors.feature_name}>
          <select id="a-feature" className={inputCls(errors.feature_name)} value={form.feature_name} onChange={(e) => set('feature_name', e.target.value)}>
            <option value="">Choose a feature</option>
            {catalog.map((c) => <option key={c.feature_name} value={c.feature_name}>{c.label}{c.priced ? '' : ' (not priced)'}</option>)}
          </select>
        </Field>

        <div role="radiogroup" aria-label="Who" className="flex rounded-xl border border-slate-200 p-1">
          {[['account', 'An account'], ['guest', 'A phone number']].map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={form.who === k} onClick={() => set('who', k)}
              className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold ${form.who === k ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
          ))}
        </div>
        {form.who === 'account' ? (
          <Field id="a-user" label="Account" required error={errors.user_id}>
            <select id="a-user" className={inputCls(errors.user_id)} value={form.user_id} onChange={(e) => set('user_id', e.target.value)}>
              <option value="">Choose an account</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.username}{u.email ? ` · ${u.email}` : ''}</option>)}
            </select>
          </Field>
        ) : (
          <Field id="a-phone" label="Phone number" required error={errors.guest_phone_number} hint="As the guest pays with it, e.g. 256772123456.">
            <input id="a-phone" type="tel" className={inputCls(errors.guest_phone_number)} value={form.guest_phone_number} onChange={(e) => set('guest_phone_number', e.target.value)} />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="a-status" label="Status">
            <select id="a-status" className={inputCls(false)} value={form.payment_status} onChange={(e) => set('payment_status', e.target.value)}>
              {Object.entries(PAY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field id="a-txn" label="Reference" required error={errors.txn_id}>
            <input id="a-txn" className={`${inputCls(errors.txn_id)} font-mono`} value={form.txn_id} onChange={(e) => set('txn_id', e.target.value)} />
          </Field>
          <Field id="a-amount" label="Amount received">
            <input id="a-amount" type="number" min="0" step="any" className={inputCls(false)} value={form.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0 for a free access" />
          </Field>
          <Field id="a-cur" label="Currency">
            <select id="a-cur" className={inputCls(false)} value={form.currency} onChange={(e) => set('currency', e.target.value)}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field id="a-exp" label="Access until" hint={!editing && feature?.duration_days ? `Empty = ${feature.duration_days} days, as the feature.` : 'Empty = no end date.'}>
            <input id="a-exp" type="date" className={inputCls(false)} value={form.access_expires_at} onChange={(e) => set('access_expires_at', e.target.value)} />
          </Field>
          <Field id="a-uses" label="Uses left" hint={!editing && feature?.usage_limit ? `Empty = ${feature.usage_limit}, as the feature.` : 'Empty = unlimited.'}>
            <input id="a-uses" type="number" min="0" className={inputCls(false)} value={form.usage_left} onChange={(e) => set('usage_left', e.target.value)} />
          </Field>
        </div>
      </form>
    </Drawer>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
const FeatureManager = () => {
  const [catalog, setCatalog] = useState([]);
  const [accesses, setAccesses] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');      // priced | unpriced | unused
  const [audienceFilter, setAudienceFilter] = useState('');
  const [payStatus, setPayStatus] = useState('');
  const [payFeature, setPayFeature] = useState('');
  const [featureDrawer, setFeatureDrawer] = useState({ open: false, feature: null });
  const [accessDrawer, setAccessDrawer] = useState({ open: false, access: null, featureName: '' });

  const [panel, setPanel] = useState(() => localStorage.getItem('nk_feat_panel') || 'open');
  const [detailPanel, setDetailPanel] = useState(() => localStorage.getItem('nk_feat_detail') || 'open');
  const [sections, setSections] = useState(() => readJSON('nk_feat_sections', { actions: true, overview: true, filters: true }));
  useEffect(() => { localStorage.setItem('nk_feat_panel', panel); }, [panel]);
  useEffect(() => { localStorage.setItem('nk_feat_detail', detailPanel); }, [detailPanel]);
  useEffect(() => { localStorage.setItem('nk_feat_sections', JSON.stringify(sections)); }, [sections]);
  const toggleSection = (k) => setSections((s) => ({ ...s, [k]: !s[k] }));

  // Onglet et sélection dans l'URL : ?tab=payments&payment=12 / ?feature=qrexport
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'payments' ? 'payments' : 'features';
  const selectedFeature = params.get('feature');
  const selectedPayment = params.get('payment');
  const setQuery = (patch) => {
    setDetailPanel('open');
    setParams((p) => {
      const n = new URLSearchParams(p);
      Object.entries(patch).forEach(([k, v]) => (v == null ? n.delete(k) : n.set(k, String(v))));
      return n;
    }, { replace: true });
  };
  const setTab = (t) => setQuery({ tab: t === 'payments' ? 'payments' : null });
  const selectFeature = (name) => setQuery({ feature: name, payment: null });
  const selectPayment = (id) => setQuery({ payment: id, feature: null });

  const load = async () => {
    try {
      const [cat, acc] = await Promise.all([axiosInstance.get('/api/feature/catalog'), axiosInstance.get('/api/feature/access/')]);
      setCatalog(Array.isArray(cat.data) ? cat.data : []);
      setAccesses(Array.isArray(acc.data) ? acc.data : []);
    } catch {
      Swal.fire({ icon: 'error', title: 'Could not load the features', text: 'Please reload the page.' });
    } finally { setLoading(false); }
  };
  useEffect(() => {
    load();
    axiosInstance.get('/api/users/').then(({ data }) => setUsers(Array.isArray(data) ? data.filter(Boolean) : [])).catch(() => {});
  }, []);

  const searchRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || featureDrawer.open || accessDrawer.open) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.querySelector('input')?.focus(); }
      if (e.key === 'n') { e.preventDefault(); setFeatureDrawer({ open: true, feature: null }); }
      if (e.key === '[') setPanel((p) => (p === 'open' ? 'rail' : 'open'));
      if (e.key === ']') setDetailPanel((p) => (p === 'open' ? 'rail' : 'open'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [featureDrawer.open, accessDrawer.open]);

  const userName = (id) => users.find((u) => u.id === id)?.username;
  const whoText = (a) => (a.user_id ? (userName(a.user_id) || `Account #${a.user_id}`) : a.guest_phone_number || '—');
  const labelOf = (name) => catalog.find((c) => c.feature_name === name)?.label || name;

  // ─── Chiffres ──────────────────────────────────────────────────────────────
  const unpriced = catalog.filter((f) => featureState(f) === 'unpriced');
  const totals = useMemo(() => {
    const revenue = {};
    let paid = 0; let active = 0; let pending = 0;
    catalog.forEach((f) => {
      paid += f.stats.paid; active += f.stats.active; pending += f.stats.pending;
      Object.entries(f.stats.revenue).forEach(([c, a]) => { revenue[c] = (revenue[c] || 0) + a; });
    });
    return { revenue, paid, active, pending };
  }, [catalog]);

  // ─── Listes filtrées ───────────────────────────────────────────────────────
  const q = search.trim().toLowerCase();
  const order = { unpriced: 0, priced: 1, unused: 2 };
  const shownFeatures = useMemo(() => catalog
    .filter((f) => (!stateFilter || featureState(f) === stateFilter) && (!audienceFilter || f.audience === audienceFilter))
    .filter((f) => !q || [f.label, f.feature_name, f.description].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => order[featureState(a)] - order[featureState(b)]), [catalog, stateFilter, audienceFilter, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownPayments = useMemo(() => accesses
    .filter((a) => (!payStatus || a.payment_status === payStatus) && (!payFeature || a.feature_name === payFeature))
    .filter((a) => !q || [a.txn_id, a.guest_phone_number, a.narrative, a.feature_name, userName(a.user_id)]
      .some((v) => String(v || '').toLowerCase().includes(q))), [accesses, payStatus, payFeature, q, users]); // eslint-disable-line react-hooks/exhaustive-deps

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  useEffect(() => { setPage(1); }, [q, payStatus, payFeature, perPage, tab]);
  const totalPages = Math.max(1, Math.ceil(shownPayments.length / perPage));
  const curPage = Math.min(page, totalPages);
  const pagePayments = shownPayments.slice((curPage - 1) * perPage, curPage * perPage);
  const activeFilters = tab === 'features' ? (stateFilter ? 1 : 0) + (audienceFilter ? 1 : 0) : (payStatus ? 1 : 0) + (payFeature ? 1 : 0);
  const clearFilters = () => { setStateFilter(''); setAudienceFilter(''); setPayStatus(''); setPayFeature(''); };

  // ─── Actions ───────────────────────────────────────────────────────────────
  const deleteFeature = async (f) => {
    const r = await Swal.fire({
      title: `Remove the price of ${f.label}?`,
      text: 'Customers will no longer be able to pay for it. Past payments are kept.',
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Remove', cancelButtonText: 'Keep', confirmButtonColor: '#b91c1c',
    });
    if (!r.isConfirmed) return;
    try {
      await axiosInstance.delete(`/api/feature/price/${f.id}/delete`);
      load();
    } catch { Swal.fire({ icon: 'error', title: 'Could not remove the price' }); }
  };
  const deletePayment = async (a) => {
    const r = await Swal.fire({
      title: 'Delete this payment record?', text: `${labelOf(a.feature_name)} · ${a.txn_id}. The access it gives ends now. This cannot be undone.`,
      icon: 'warning', showCancelButton: true, confirmButtonText: 'Delete', cancelButtonText: 'Keep', confirmButtonColor: '#b91c1c',
    });
    if (!r.isConfirmed) return;
    try {
      await axiosInstance.delete(`/api/feature/access/${a.id}/delete`);
      if (String(a.id) === selectedPayment) selectPayment(null);
      load();
    } catch { Swal.fire({ icon: 'error', title: 'Could not delete the payment' }); }
  };
  const markPaid = async (a) => {
    try {
      await axiosInstance.put(`/api/feature/access/${a.id}/edit`, { payment_status: 'success' });
      load();
    } catch { Swal.fire({ icon: 'error', title: 'Could not update the payment' }); }
  };
  const copy = (text) => navigator.clipboard?.writeText(text).then(() => Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Copied', showConfirmButton: false, timer: 1200 }));
  const openPrice = (f) => setFeatureDrawer({ open: true, feature: f });

  const featureMenu = (f) => (f.priced ? [
    { icon: Pencil, label: 'Edit price', onClick: () => openPrice(f) },
    { icon: KeyRound, label: 'Grant access', onClick: () => setAccessDrawer({ open: true, access: null, featureName: f.feature_name }) },
    { icon: Trash2, label: 'Remove price', danger: true, onClick: () => deleteFeature(f) },
  ] : [{ icon: CircleDollarSign, label: 'Set price', onClick: () => openPrice(f) }]);

  const filterBtn = (active, onClick, label, n) => (
    <button key={label} type="button" onClick={onClick} aria-pressed={active}
      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
        active ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50'}`}>
      <span className="truncate">{label}</span>
      {n != null && <span className="ml-2 rounded-full bg-slate-100 px-2 text-xs font-semibold tabular-nums text-slate-600">{n}</span>}
    </button>
  );
  const StateBadge = ({ f }) => {
    const s = featureState(f);
    return s === 'priced' ? <Badge tone="emerald"><BadgeCheck aria-hidden="true" size={12} /> On sale</Badge>
      : s === 'unpriced' ? <Badge tone="amber"><AlertTriangle aria-hidden="true" size={12} /> Not priced</Badge>
        : <Badge tone="slate">Not used by the app</Badge>;
  };

  // ─── Détail : fonctionnalité ───────────────────────────────────────────────
  const feature = catalog.find((f) => f.feature_name === selectedFeature) || null;
  const payment = accesses.find((a) => String(a.id) === String(selectedPayment)) || null;
  const featurePayments = feature ? accesses.filter((a) => a.feature_name === feature.feature_name).slice(0, 6) : [];

  const featureDetail = feature && (
    <>
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Tag aria-hidden="true" size={20} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-slate-900">{feature.label}</h2>
          <button type="button" onClick={() => copy(feature.feature_name)} title="Copy the key"
            className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-slate-500 hover:text-slate-800">
            {feature.feature_name} <Copy aria-hidden="true" size={11} />
          </button>
          <div className="mt-2 flex flex-wrap gap-1.5"><StateBadge f={feature} />
            {feature.audience && <Badge tone="sky">{AUDIENCE[feature.audience]?.label}</Badge>}</div>
        </div>
        <button type="button" onClick={() => (window.innerWidth >= 1024 ? setDetailPanel('rail') : selectFeature(null))} aria-label="Close details"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><X aria-hidden="true" size={18} /></button>
      </div>
      <div className="nk-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {feature.description && <p className="px-1 text-sm text-slate-600">{feature.description}</p>}

        <CollapsibleCard id="feat-price" title="Price" icon={CircleDollarSign}
          actions={feature.priced && <Button variant="ghost" icon={Pencil} onClick={() => openPrice(feature)} className="min-h-[32px] px-2 text-xs">Edit</Button>}>
          {feature.priced ? (
            <>
              <div className="flex flex-wrap gap-2">
                {Object.entries(feature.prices).map(([c, a]) => (
                  <span key={c} className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${c === feature.default_currency ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-800'}`}>
                    {formatPrice(a, c)}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm text-slate-700"><span className="font-semibold">One payment gives:</span> {accessTerms(feature) || 'unlimited access'}</p>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-amber-800">{feature.in_catalog
                ? 'The app asks for this payment, but no price is set: customers cannot pay for it yet.'
                : 'No page of the app asks for this payment.'}</p>
              {feature.suggested && (
                <p className="text-sm text-slate-600">Suggested: <strong>{Object.entries(feature.suggested.prices).map(([c, a]) => formatPrice(a, c)).join(' or ')}</strong>
                  {accessTerms(feature.suggested) ? ` · ${accessTerms(feature.suggested)}` : ''}</p>
              )}
              <Button icon={CircleDollarSign} onClick={() => openPrice(feature)} className="w-full">Set price</Button>
            </div>
          )}
        </CollapsibleCard>

        <CollapsibleCard id="feat-stats" title="Sales" icon={BarChart3}>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[['Revenue', revenueText(feature.stats.revenue)], ['Paid', formatNumber(feature.stats.paid)],
              ['Active accesses', formatNumber(feature.stats.active)], ['Pending / failed', `${feature.stats.pending} / ${feature.stats.failed}`],
              ['Last payment', fmtDate(feature.stats.last_paid_at)]].map(([k, v]) => (
              <div key={k}><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>
            ))}
          </dl>
        </CollapsibleCard>

        {feature.where?.length > 0 && (
          <CollapsibleCard id="feat-where" title="Where customers pay" icon={MapPin}>
            <ul className="space-y-1.5">
              {feature.where.map((w) => (
                <li key={w.label}><Link to={w.path} className="text-sm font-medium text-emerald-800 hover:underline">{w.label}</Link>
                  <span className="ml-2 font-mono text-xs text-slate-400">{w.path}</span></li>
              ))}
            </ul>
            {feature.audience && <p className="mt-2 text-xs text-slate-500">{AUDIENCE[feature.audience]?.hint}</p>}
          </CollapsibleCard>
        )}

        <CollapsibleCard id="feat-payments" title="Latest payments" icon={Receipt}
          badge={<span className="rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-600">{feature.stats.payments}</span>}
          actions={<Button variant="ghost" icon={KeyRound} onClick={() => setAccessDrawer({ open: true, access: null, featureName: feature.feature_name })} className="min-h-[32px] px-2 text-xs">Grant</Button>}>
          {featurePayments.length ? (
            <ul className="divide-y divide-slate-100">
              {featurePayments.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => { setQuery({ tab: 'payments', payment: a.id, feature: null }); }}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left text-sm hover:bg-slate-50">
                    <span className="min-w-0"><span className="block truncate font-medium text-slate-900">{whoText(a)}</span>
                      <span className="block text-xs text-slate-500">{fmtDate(a.created_at)}</span></span>
                    <Badge tone={PAY_STATUS[a.payment_status]?.tone || 'slate'}>{a.amount != null ? formatPrice(a.amount, a.currency) : PAY_STATUS[a.payment_status]?.label || a.payment_status}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">No payment yet.</p>}
        </CollapsibleCard>
      </div>
    </>
  );

  // ─── Détail : paiement ─────────────────────────────────────────────────────
  const paymentDetail = payment && (
    <>
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Receipt aria-hidden="true" size={20} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-slate-900">{payment.amount != null ? formatPrice(payment.amount, payment.currency) : 'Payment'}</h2>
          <p className="text-sm text-slate-600">{labelOf(payment.feature_name)}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={PAY_STATUS[payment.payment_status]?.tone || 'slate'}>{PAY_STATUS[payment.payment_status]?.label || payment.payment_status}</Badge>
            {isActive(payment) && <Badge tone="sky">Access open</Badge>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {payment.payment_status !== 'success' && <Button icon={Check} onClick={() => markPaid(payment)} className="min-h-[36px] px-3">Mark as paid</Button>}
            <Button variant="secondary" icon={Pencil} onClick={() => setAccessDrawer({ open: true, access: payment })} className="min-h-[36px] px-3">Edit</Button>
            <Button variant="secondary" icon={Trash2} onClick={() => deletePayment(payment)} className="min-h-[36px] px-3 text-red-700 hover:bg-red-50">Delete</Button>
          </div>
        </div>
        <button type="button" onClick={() => (window.innerWidth >= 1024 ? setDetailPanel('rail') : selectPayment(null))} aria-label="Close details"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><X aria-hidden="true" size={18} /></button>
      </div>
      <div className="nk-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {payment.narrative && <p className="mb-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{payment.narrative}</p>}
        <dl className="space-y-3 text-sm">
          {[['Paid by', whoText(payment)], ['Method', METHOD[payment.payment_method] || payment.payment_method || '—'],
            ['Date', fmtDate(payment.created_at, true)], ['Access until', payment.access_expires_at ? fmtDate(payment.access_expires_at) : 'No end date'],
            ['Uses left', payment.usage_left == null ? 'Unlimited' : payment.usage_left]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-900">{v}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3">
            <dt className="text-slate-500">Reference</dt>
            <dd><button type="button" onClick={() => copy(payment.txn_id)} className="inline-flex items-center gap-1 break-all font-mono text-xs text-slate-700 hover:text-slate-900">
              {payment.txn_id} <Copy aria-hidden="true" size={11} /></button></dd>
          </div>
        </dl>
        <button type="button" onClick={() => setQuery({ tab: null, feature: payment.feature_name, payment: null })}
          className="mt-5 text-sm font-semibold text-emerald-800 hover:underline">See {labelOf(payment.feature_name)} →</button>
      </div>
    </>
  );

  // Rien de choisi : l'aide (comment ça marche, comment ajouter une fonctionnalité)
  const help = (
    <div className="nk-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      <CollapsibleCard id="feat-help-how" title="How paid features work" icon={HelpCircle}>
        <ol className="list-decimal space-y-1.5 pl-4 text-sm text-slate-700">
          <li>A page of the app asks for a payment before an action (a report, a PDF, a receipt detail).</li>
          <li>The customer pays there, by Mobile Money (MTN, Airtel) or card.</li>
          <li>The payment opens an access: for a number of <strong>days</strong>, and/or a number of <strong>uses</strong>.</li>
          <li>Administrators never pay.</li>
        </ol>
      </CollapsibleCard>
      <CollapsibleCard id="feat-help-new" title="A feature shows “Not priced”?" icon={AlertTriangle}>
        <p className="text-sm text-slate-700">The app already asks for it, but customers cannot pay until it has a price. Click it, then <strong>Set price</strong>: the suggested price is filled in for you.</p>
      </CollapsibleCard>
      <CollapsibleCard id="feat-help-dev" title="Adding a new paid feature (developers)" icon={Tag} defaultOpen={false}>
        <ol className="list-decimal space-y-1.5 pl-4 text-sm text-slate-700">
          <li>Backend: one entry in <code className="text-xs">app/utils/paid_features.py</code> (key, label, where, suggested price).</li>
          <li>Front: the key in <code className="text-xs">Payment/paidFeatures.js</code>, then <code className="text-xs">usePaidFeature(PAID.X)</code> on the button, or <code className="text-xs">feature=&#123;PAID.X&#125;</code> on a report panel.</li>
          <li>Here: it appears as “Not priced”. Set its price.</li>
        </ol>
      </CollapsibleCard>
      <CollapsibleCard id="feat-help-grant" title="Payment received outside the app?" icon={KeyRound} defaultOpen={false}>
        <p className="text-sm text-slate-700">Use <strong>Grant access</strong>: choose the account or phone number, the days and uses of the feature are filled in for you.</p>
      </CollapsibleCard>
    </div>
  );

  const detail = tab === 'payments' ? (paymentDetail || null) : (featureDetail || null);
  const cols = panel === 'rail'
    ? (detailPanel === 'rail' ? 'lg:grid-cols-[60px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[60px_minmax(0,1fr)_340px] xl:grid-cols-[60px_minmax(0,1fr)_400px]')
    : (detailPanel === 'rail' ? 'lg:grid-cols-[220px_minmax(0,1fr)_60px] xl:grid-cols-[250px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[220px_minmax(0,1fr)_340px] xl:grid-cols-[250px_minmax(0,1fr)_400px]');
  const showMobileDetail = !!detail && typeof window !== 'undefined' && window.innerWidth < 1024;

  return (
    <div className={`light-panel grid gap-y-5 lg:h-[calc(100vh-6.25rem)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-x-5 lg:gap-y-0 ${cols}`}>
      <div className="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-start-1">
        <PageHeader icon={Tag} eyebrow="Admin" title="Paid features"
          subtitle={`${catalog.filter((f) => f.priced).length} on sale · ${formatNumber(totals.paid)} payments · click a feature or a payment to see it on the right`} />
      </div>

      {/* ── Gauche ── */}
      {panel === 'rail' ? (
        <aside aria-label="Feature panel (collapsed)" className="hidden lg:col-start-1 lg:row-start-2 lg:block lg:self-start">
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            {[{ k: 'expand', Icon: PanelLeftOpen, label: 'Show panel  ( [ )', onClick: () => setPanel('open') },
              { k: 'price', Icon: CircleDollarSign, label: 'Set a price  ( N )', onClick: () => setFeatureDrawer({ open: true, feature: null }) },
              { k: 'grant', Icon: KeyRound, label: 'Grant access', onClick: () => setAccessDrawer({ open: true, access: null, featureName: '' }) },
              { k: 'filters', Icon: Filter, label: 'Filters', onClick: () => { setPanel('open'); setSections((s) => ({ ...s, filters: true })); } },
            ].map(({ k, Icon, label, onClick }) => (
              <button key={k} type="button" onClick={onClick} aria-label={label} title={label}
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${k === 'expand' ? 'text-slate-600 hover:bg-slate-100' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                <Icon aria-hidden="true" size={18} />
              </button>
            ))}
          </div>
        </aside>
      ) : (
        <aside aria-label="Feature panel" className="nk-scroll space-y-3 lg:col-start-1 lg:row-start-2 lg:h-full lg:overflow-y-auto lg:pr-1">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Panel</p>
            <button type="button" onClick={() => setPanel('rail')} title="Hide panel  ( [ )"
              className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 lg:inline-flex">
              <PanelLeftClose aria-hidden="true" size={15} /> Hide
            </button>
          </div>

          <Section id="fsec-actions" title="Quick actions" icon={Plus} open={sections.actions} onToggle={() => toggleSection('actions')}>
            <div className="space-y-2 p-1">
              <Button icon={CircleDollarSign} onClick={() => setFeatureDrawer({ open: true, feature: null })} className="w-full">Set a price</Button>
              <Button variant="secondary" icon={KeyRound} onClick={() => setAccessDrawer({ open: true, access: null, featureName: '' })} className="w-full">Grant access</Button>
            </div>
          </Section>

          <Section id="fsec-overview" title="Overview" icon={BarChart3} open={sections.overview} onToggle={() => toggleSection('overview')}>
            <dl className="space-y-2.5 p-2 text-sm">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Revenue</dt><dd className="font-bold text-slate-900">{revenueText(totals.revenue)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Paid payments</dt><dd className="font-semibold tabular-nums">{formatNumber(totals.paid)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Open accesses</dt><dd className="font-semibold tabular-nums">{formatNumber(totals.active)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-600">Pending</dt><dd className="font-semibold tabular-nums">{formatNumber(totals.pending)}</dd></div>
            </dl>
          </Section>

          <Section id="fsec-filters" title="Filters" icon={Filter} open={sections.filters} onToggle={() => toggleSection('filters')}
            badge={activeFilters > 0 && <span className="rounded-full bg-emerald-600 px-2 text-xs font-bold text-white">{activeFilters}</span>}>
            <div className="space-y-3 p-1">
              {tab === 'features' ? (
                <>
                  <div>
                    <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
                    {filterBtn(!stateFilter, () => setStateFilter(''), 'All', catalog.length)}
                    {[['priced', 'On sale'], ['unpriced', 'Not priced'], ['unused', 'Not used by the app']].map(([k, l]) =>
                      filterBtn(stateFilter === k, () => setStateFilter(stateFilter === k ? '' : k), l, catalog.filter((f) => featureState(f) === k).length))}
                  </div>
                  <div>
                    <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Who pays</p>
                    {Object.entries(AUDIENCE).map(([k, a]) =>
                      filterBtn(audienceFilter === k, () => setAudienceFilter(audienceFilter === k ? '' : k), a.label, catalog.filter((f) => f.audience === k).length))}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</p>
                    {filterBtn(!payStatus, () => setPayStatus(''), 'All', accesses.length)}
                    {Object.entries(PAY_STATUS).map(([k, s]) =>
                      filterBtn(payStatus === k, () => setPayStatus(payStatus === k ? '' : k), s.label, accesses.filter((a) => a.payment_status === k).length))}
                  </div>
                  <div>
                    <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Feature</p>
                    {catalog.filter((f) => f.stats.payments > 0).map((f) =>
                      filterBtn(payFeature === f.feature_name, () => setPayFeature(payFeature === f.feature_name ? '' : f.feature_name), f.label, f.stats.payments))}
                  </div>
                </>
              )}
              {activeFilters > 0 && <button type="button" onClick={clearFilters} className="w-full rounded-lg px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">Clear filters</button>}
            </div>
          </Section>
        </aside>
      )}

      {/* ── Milieu ── */}
      <section aria-label={tab === 'features' ? 'Features' : 'Payments'} className="nk-scroll min-w-0 lg:col-start-2 lg:row-start-2 lg:h-full lg:overflow-y-auto lg:pr-1">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="View" className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {[['features', 'Features', Tag, catalog.length], ['payments', 'Payments', Receipt, accesses.length]].map(([k, label, Icon, n]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === k ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'}`}>
                <Icon aria-hidden="true" size={15} /> {label} <span className="text-xs font-medium text-slate-500">{n}</span>
              </button>
            ))}
          </div>
          <div ref={searchRef} className="min-w-[220px] flex-1">
            <SearchField id="feat-search" label="Search" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')}
              placeholder={tab === 'features' ? 'Search a feature…  ( / )' : 'Search by reference, phone, account…  ( / )'} />
          </div>
        </div>

        {tab === 'features' && unpriced.length > 0 && !stateFilter && (
          <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <p className="flex-1"><strong>{unpriced.length} paid {unpriced.length === 1 ? 'feature has' : 'features have'} no price</strong>: customers cannot pay for {unpriced.length === 1 ? 'it' : 'them'}.
              {' '}{unpriced.map((f) => f.label).join(', ')}.</p>
            <Button variant="secondary" onClick={() => openPrice(unpriced[0])} className="min-h-[36px] shrink-0 px-3">Set price</Button>
          </div>
        )}

        {loading ? <ListSkeleton rows={6} /> : tab === 'features' ? (
          shownFeatures.length === 0 ? (
            <EmptyState icon={Tag} title="No feature matches" text="Try another word, or clear the filters."
              action={<Button variant="secondary" onClick={() => { setSearch(''); clearFilters(); }}>Clear search and filters</Button>} />
          ) : (
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {shownFeatures.map((f) => {
                const active = f.feature_name === selectedFeature;
                const s = featureState(f);
                const AIcon = AUDIENCE[f.audience]?.Icon || Tag;
                return (
                  <li key={f.feature_name} onClick={() => selectFeature(f.feature_name)}
                    className={`group relative flex min-w-0 cursor-pointer flex-col rounded-xl border p-3 shadow-sm transition-colors focus-within:z-30 ${
                      active ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-600/25'
                        : s === 'unpriced' ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400' : 'border-slate-200 bg-white hover:border-emerald-300'}`}>
                    <div className="flex items-start justify-between gap-1">
                      <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${s === 'priced' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><AIcon size={15} /></span>
                      <div className="relative z-10 -mr-1 -mt-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <RowActions label={`More actions for ${f.label}`} menu={featureMenu(f)} />
                      </div>
                    </div>
                    <button type="button" onClick={(e) => { e.stopPropagation(); selectFeature(f.feature_name); }} aria-current={active ? 'true' : undefined}
                      className="mt-2 truncate text-left text-sm font-semibold text-slate-900 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">
                      {f.label}
                    </button>
                    <p className="truncate font-mono text-xs text-slate-500">{f.feature_name}</p>
                    <div className="mt-2 flex items-end justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-slate-900">{mainPrice(f) || '—'}</p>
                        <p className="truncate text-xs text-slate-500">{f.priced ? (accessTerms(f) || 'Unlimited access') : 'Customers cannot pay yet'}</p>
                      </div>
                      <div className="text-right">
                        <StateBadge f={f} />
                        {f.stats.paid > 0 && <p className="mt-1 text-xs text-slate-500">{f.stats.paid} paid</p>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : shownPayments.length === 0 ? (
          <EmptyState icon={Receipt} title={q || activeFilters ? 'No payment matches' : 'No payment yet'}
            text={q || activeFilters ? 'Try another reference, or clear the filters.' : 'Payments appear here as soon as a customer pays.'} />
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3">Feature</th>
                    <th scope="col" className="px-4 py-3">Paid by</th>
                    <th scope="col" className="px-4 py-3 text-right">Amount</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagePayments.map((a) => {
                    const active = String(a.id) === String(selectedPayment);
                    return (
                      <tr key={a.id} onClick={() => selectPayment(a.id)} aria-selected={active}
                        className={`cursor-pointer ${active ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}`}>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">{fmtDate(a.created_at)}</td>
                        <td className="px-4 py-3">
                          <button type="button" onClick={(e) => { e.stopPropagation(); selectPayment(a.id); }} className="text-left font-semibold text-slate-900">{labelOf(a.feature_name)}</button>
                          <span className="block text-xs text-slate-500">{METHOD[a.payment_method] || a.payment_method}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{whoText(a)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900">{a.amount != null ? formatPrice(a.amount, a.currency) : '—'}</td>
                        <td className="px-4 py-3">
                          <Badge tone={PAY_STATUS[a.payment_status]?.tone || 'slate'}>{PAY_STATUS[a.payment_status]?.label || a.payment_status}</Badge>
                          {isActive(a) && <Clock aria-label="Access open" className="ml-1.5 inline h-3.5 w-3.5 text-sky-600" />}
                        </td>
                        <td className="px-2 py-2" onClick={(e) => e.stopPropagation()}>
                          <RowActions label={`More actions for ${a.txn_id}`} menu={[
                            ...(a.payment_status !== 'success' ? [{ icon: Check, label: 'Mark as paid', onClick: () => markPaid(a) }] : []),
                            { icon: Pencil, label: 'Edit', onClick: () => setAccessDrawer({ open: true, access: a }) },
                            { icon: Trash2, label: 'Delete', danger: true, onClick: () => deletePayment(a) },
                          ]} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={curPage} totalPages={totalPages} total={shownPayments.length} perPage={perPage}
              onPage={setPage} onPerPage={setPerPage} perPageOptions={[25, 50, 100]} noun="payments" />
          </>
        )}

        <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Keyboard aria-hidden="true" size={14} /> Shortcuts: <kbd className="rounded border border-slate-200 bg-white px-1">/</kbd> search ·
          <kbd className="rounded border border-slate-200 bg-white px-1">N</kbd> set a price ·
          <kbd className="rounded border border-slate-200 bg-white px-1">[</kbd> <kbd className="rounded border border-slate-200 bg-white px-1">]</kbd> side panels
        </p>
      </section>

      {/* ── Droite ── */}
      {detailPanel === 'rail' ? (
        <aside aria-label="Details (collapsed)" className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:self-start">
          <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            <button type="button" onClick={() => setDetailPanel('open')} aria-label="Show details  ( ] )" title="Show details  ( ] )"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"><PanelRightOpen aria-hidden="true" size={18} /></button>
          </div>
        </aside>
      ) : (
        <aside aria-label="Details" className="hidden lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:h-full lg:min-h-0">
          <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50 shadow-sm">
            {detail || help}
          </div>
        </aside>
      )}

      {showMobileDetail && <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setQuery({ feature: null, payment: null })} />}
      {showMobileDetail && (
        <div role="dialog" aria-modal="true" aria-label="Details" className="light-panel nk-font fixed right-0 top-0 z-50 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl lg:hidden">
          {detail}
        </div>
      )}

      <FeatureDrawer open={featureDrawer.open} feature={featureDrawer.feature} catalog={catalog}
        onClose={() => setFeatureDrawer({ open: false, feature: null })}
        onSaved={(name) => { load(); selectFeature(name); }} />
      <AccessDrawer open={accessDrawer.open} access={accessDrawer.access} featureName={accessDrawer.featureName}
        catalog={catalog} users={users} onClose={() => setAccessDrawer({ open: false, access: null, featureName: '' })} onSaved={load} />
    </div>
  );
};

export default FeatureManager;

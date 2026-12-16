import React, { useEffect, useMemo, useState } from 'react';
import { ShoppingBag, ExternalLink, RotateCcw, Clock, HelpCircle } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { PageHeader, Button, EmptyState, ListSkeleton, Badge } from '../ui/nk';
import { formatPrice } from '../../hooks/usePaidFeature';

// =============================================================================
//  /mypurchases — « Mes achats » : tout ce que l'utilisateur a payé (rapports,
//  export, soumission DDS…), ce qu'il en reste, et un bouton pour le rouvrir.
//  Tant que l'accès est ouvert, rouvrir la page ne coûte rien de plus.
// =============================================================================

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const METHOD = { mobile_money: 'Mobile Money', dpo: 'Card / DPO', cybersource: 'Card' };

const stateOf = (p) => {
  if (p.active) return { key: 'open', label: 'Open', tone: 'emerald' };
  if (p.status === 'pending') return { key: 'pending', label: 'Being confirmed', tone: 'amber' };
  if (p.status === 'failed') return { key: 'failed', label: 'Not paid', tone: 'red' };
  if (p.status === 'success' && p.usage_left === 0) return { key: 'used', label: 'All uses taken', tone: 'slate' };
  if (p.status === 'success') return { key: 'expired', label: 'Expired', tone: 'slate' };
  return { key: 'other', label: p.status || '—', tone: 'slate' };
};

const PurchaseCard = ({ p }) => {
  const st = stateOf(p);
  const reopen = st.key === 'open';
  const again = ['expired', 'used', 'failed'].includes(st.key);
  return (
    <li className={`flex flex-col rounded-2xl border bg-white p-4 shadow-sm ${reopen ? 'border-emerald-200' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">{p.label}</h3>
          <p className="text-xs text-slate-500">
            Paid {fmtDate(p.created_at)}{p.amount != null ? ` · ${formatPrice(p.amount, p.currency)}` : ''}{p.payment_method ? ` · ${METHOD[p.payment_method] || p.payment_method}` : ''}
          </p>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>

      {p.status === 'success' && (
        <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
          <div><dt className="text-xs text-slate-500">Access until</dt><dd className="font-semibold text-slate-900">{p.expires ? fmtDate(p.expires) : 'No end date'}</dd></div>
          <div><dt className="text-xs text-slate-500">Uses left</dt><dd className="font-semibold text-slate-900">{p.usage_left == null ? 'Unlimited' : p.usage_left}</dd></div>
        </dl>
      )}
      {st.key === 'pending' && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-amber-800"><Clock aria-hidden="true" size={14} /> The operator has not confirmed this payment yet.</p>
      )}

      {p.where?.length > 0 && (reopen || again) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {p.where.map((w) => (
            <Button key={w.path} variant={reopen ? 'primary' : 'secondary'} icon={reopen ? ExternalLink : RotateCcw} to={w.path} className="min-h-[36px] px-3">
              {reopen ? `Open · ${w.label}` : `Buy again · ${w.label}`}
            </Button>
          ))}
        </div>
      )}
      <p className="mt-3 truncate font-mono text-[11px] text-slate-400" title={p.txn_id}>Ref. {p.txn_id}</p>
    </li>
  );
};

const MyPurchases = () => {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [show, setShow] = useState('all');   // all | open

  useEffect(() => {
    axiosInstance.get('/api/payments/my-access')
      .then((res) => setItems(Array.isArray(res.data) ? res.data : []))
      .catch(() => setError('Your purchases could not be loaded. Please reload the page.'));
  }, []);

  const open = useMemo(() => (items || []).filter((p) => p.active), [items]);
  const shown = show === 'open' ? open : (items || []);

  return (
    <div className="light-panel mx-auto max-w-5xl space-y-5">
      <PageHeader icon={ShoppingBag} eyebrow="Account" title="My purchases"
        subtitle="Everything you paid for. While an access is open, open it again here: you do not pay twice." />

      <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-sm text-sky-950">
        <HelpCircle aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-sky-700" />
        <p>Click <strong>Open</strong> to go back to what you bought. Each new report or download uses one of your uses;
          a report you already generated opens again for free for 7 days on this device.</p>
      </div>

      {items && items.length > 0 && (
        <div role="tablist" aria-label="Show" className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {[['all', `All (${items.length})`], ['open', `Open (${open.length})`]].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={show === k} onClick={() => setShow(k)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${show === k ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>
          ))}
        </div>
      )}

      {error ? <p className="text-sm text-red-700">{error}</p>
        : !items ? <ListSkeleton rows={4} />
          : shown.length === 0 ? (
            <EmptyState icon={ShoppingBag} title={show === 'open' ? 'No open access' : 'No purchase yet'}
              text="When you pay for a report or a download, it appears here so you can open it again." />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {shown.map((p) => <PurchaseCard key={p.id ?? p.txn_id} p={p} />)}
            </ul>
          )}
    </div>
  );
};

export default MyPurchases;

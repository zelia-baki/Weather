// ── OTC MANAGER (admin) ───────────────────────────────────────────────────────
// src/components/Otc/OtcManager.jsx — route /2tume/otc (menu Exchange → OTC contracts)
//
// Settle OTC contracts: confirm the payment (reference) to transfer the
// receipt to the buyer, cancel a contract, or mark it defaulted (sanction).
// Open negotiations are listed read-only.
import React, { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import axiosInstance from '../../axiosInstance';
import { Handshake, Loader2, CheckCircle2, XCircle, Ban, Clock, AlertTriangle, FileText } from 'lucide-react';

const FILTERS = [['awaiting_payment', 'Awaiting payment'], ['overdue', 'Overdue'], ['settled', 'Settled'],
  ['cancelled', 'Cancelled'], ['defaulted', 'Defaulted'], ['', 'All']];
const STATUS_CLS = {
  awaiting_payment: 'bg-amber-50 text-amber-700 border-amber-200', settled: 'bg-sky-50 text-sky-700 border-sky-200',
  cancelled: 'bg-gray-100 text-gray-600 border-gray-200', defaulted: 'bg-red-50 text-red-700 border-red-200',
};
const fmtKg = (kg) => { const n = Number(kg || 0); return n >= 1000 ? `${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 })} t` : `${n.toLocaleString('en-US')} kg`; };
const fmtMoney = (v, c) => `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${c || ''}`.trim();
const fmtDT = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'n/a');

const OtcManager = () => {
  const [overview, setOverview] = useState(null);
  const [contracts, setContracts] = useState([]);
  const [offers, setOffers] = useState([]);
  const [filter, setFilter] = useState('awaiting_payment');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, ct, of] = await Promise.all([
        axiosInstance.get('/api/otc/admin/overview'),
        axiosInstance.get('/api/otc/admin/contracts', { params: filter ? { status: filter } : {} }),
        axiosInstance.get('/api/otc/admin/offers', { params: { status: 'pending' } }),
      ]);
      setOverview(ov.data); setContracts(ct.data || []); setOffers(of.data || []);
    } catch { /* shown as empty */ } finally { setLoading(false); }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const act = async (c, path, body, ok) => {
    setBusy(c.id);
    try {
      const res = await axiosInstance.post(`/api/otc/admin/contracts/${c.id}/${path}`, body);
      Swal.fire({ icon: 'success', title: ok || res.data.msg, text: ok ? res.data.msg : undefined });
      load();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Action failed', text: err.response?.data?.msg || err.message });
    } finally { setBusy(null); }
  };
  const settle = async (c) => {
    const r = await Swal.fire({
      title: `Payment received for ${c.number}?`,
      html: `<p style="font-size:14px;margin:0 0 10px">${fmtMoney(c.total_amount, c.currency)} from <b>${c.buyer_name}</b>.<br/>
        ${fmtKg(c.quantity_kg)} of receipt <b>${c.receipt_serial}</b> will be transferred to the buyer under a new receipt.</p>`,
      input: 'text', inputPlaceholder: 'Payment reference (bank or mobile money transaction)',
      inputValidator: v => (!v?.trim() ? 'The payment reference is required' : undefined),
      showCancelButton: true, confirmButtonText: 'Confirm and transfer',
    });
    if (r.isConfirmed) act(c, 'settle', { payment_reference: r.value }, 'Contract settled');
  };
  const cancel = async (c) => {
    const r = await Swal.fire({ title: `Cancel ${c.number}?`, text: 'The reserved quantity becomes available again.', input: 'text',
      inputPlaceholder: 'Reason (both parties will see it)', inputValidator: v => (!v?.trim() ? 'A reason is required' : undefined),
      showCancelButton: true, confirmButtonText: 'Cancel contract' });
    if (r.isConfirmed) act(c, 'cancel', { reason: r.value });
  };
  const markDefault = async (c) => {
    const r = await Swal.fire({ title: `Mark ${c.number} as defaulted?`, icon: 'warning',
      text: `${c.buyer_name} did not pay. The contract ends and the buyer is blocked from OTC and auctions for a period.`,
      input: 'text', inputPlaceholder: 'Note (optional)', showCancelButton: true, confirmButtonText: 'Mark defaulted', confirmButtonColor: '#dc2626' });
    if (r.isConfirmed) act(c, 'default', { note: r.value });
  };

  const k = overview?.contracts || {};
  const cards = [
    ['Awaiting payment', k.awaiting_payment || 0, 'text-amber-700'],
    ['Overdue', overview?.overdue || 0, 'text-red-700'],
    ['Settled', k.settled || 0, 'text-sky-700'],
    ['Open negotiations', overview?.open_offers || 0, 'text-gray-800'],
    ['Open buy requests', overview?.open_requests || 0, 'text-gray-800'],
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-orange-50/20 p-4 sm:p-6 light-panel">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-5">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Handshake size={22} className="text-orange-600" /> OTC contracts</h1>
        <p className="text-sm text-gray-400 mt-0.5">
          Spot deals between verified members. Confirm a payment to transfer the receipt to the buyer.
          {overview && <> Commission: {(overview.commission_rate * 100).toFixed(2)} %.</>}
          {overview?.settled_value && Object.keys(overview.settled_value).length > 0 && <> Settled so far: {Object.entries(overview.settled_value).map(([c, v]) => fmtMoney(v, c)).join(' · ')}.</>}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        {cards.map(([label, n, cls]) => (
          <div key={label} className="bg-white rounded-2xl border border-gray-100 p-4">
            <div className={`text-2xl font-bold ${cls}`}>{n}</div>
            <div className="text-xs text-gray-500 mt-1">{label}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
        {FILTERS.map(([key, label]) => (
          <button key={key || 'all'} onClick={() => setFilter(key)}
            className={`whitespace-nowrap text-sm font-medium px-3.5 py-2 rounded-xl border ${filter === key ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? <div className="flex justify-center py-14"><Loader2 className="animate-spin text-gray-400" /></div> : contracts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-500">No contract here.</div>
      ) : (
        <div className="space-y-3">
          {contracts.map(c => (
            <div key={c.id} className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-5 ${c.is_overdue ? 'border-red-300' : 'border-gray-100'}`}>
              <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-800">{c.number}</span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_CLS[c.status] || ''}`}>{c.status.replace('_', ' ')}</span>
                    {c.is_overdue && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-red-600 text-white border-red-600 inline-flex items-center gap-1"><AlertTriangle size={11} /> Overdue</span>}
                  </div>
                  <div className="text-sm text-gray-700 mt-1">
                    <b>{c.seller_name}</b> → <b>{c.buyer_name}</b> · {fmtKg(c.quantity_kg)} of {c.commodity}{c.grade ? ` grade ${c.grade}` : ''} at {fmtMoney(c.price_per_kg, c.currency)}/kg
                  </div>
                  <div className="text-xs text-gray-500 mt-1 flex gap-3 flex-wrap">
                    <span><FileText size={12} className="inline -mt-0.5" /> Receipt {c.receipt_serial} · {c.warehouse_name}</span>
                    <span><Clock size={12} className="inline -mt-0.5" /> Agreed {fmtDT(c.accepted_at)} · due {fmtDT(c.payment_due_at)}</span>
                    {c.new_receipt_serial && <span className="text-sky-700">Transferred under {c.new_receipt_serial} · ref {c.payment_reference}</span>}
                    {c.cancel_reason && <span>Note: {c.cancel_reason}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-start lg:items-end gap-2">
                  <div className="text-lg font-bold text-gray-800">{fmtMoney(c.total_amount, c.currency)}</div>
                  {c.commission_amount > 0 && <div className="text-xs text-gray-500">Commission {fmtMoney(c.commission_amount, c.currency)} · seller gets {fmtMoney(c.net_to_seller, c.currency)}</div>}
                  {c.status === 'awaiting_payment' && (
                    <div className="flex gap-2 flex-wrap">
                      <button disabled={busy === c.id} onClick={() => settle(c)} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"><CheckCircle2 size={15} /> Payment received</button>
                      <button disabled={busy === c.id} onClick={() => cancel(c)} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50"><XCircle size={15} /> Cancel</button>
                      <button disabled={busy === c.id} onClick={() => markDefault(c)} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50"><Ban size={15} /> Defaulted</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="text-lg font-bold text-gray-800 mt-8 mb-3">Open negotiations</h2>
      {offers.length === 0 ? <div className="bg-white rounded-2xl border border-gray-100 p-6 text-sm text-gray-500">None right now.</div> : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wider text-gray-400">
              <th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Seller</th><th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Terms</th><th className="px-4 py-3">Waiting for</th><th className="px-4 py-3">Last move</th></tr></thead>
            <tbody>
              {offers.map(o => (
                <tr key={o.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 font-mono">{o.receipt?.serial}</td>
                  <td className="px-4 py-3">{o.seller_name}</td>
                  <td className="px-4 py-3">{o.buyer_name}</td>
                  <td className="px-4 py-3">{fmtKg(o.quantity_kg)} at {fmtMoney(o.price_per_kg, o.currency)}/kg</td>
                  <td className="px-4 py-3">{o.turn === 'buyer' ? o.buyer_name : o.seller_name}</td>
                  <td className="px-4 py-3 text-gray-500">{fmtDT(o.date_updated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default OtcManager;

// ── OTC MARKET (members) ──────────────────────────────────────────────────────
// src/components/Otc/OtcPage.jsx — route /otc (2tume storefront)
//
// Over-the-counter trading between verified members, V1: spot deals on goods
// already in a certified warehouse (a receipt).
//   Buy requests  · publish what you want, or answer someone's request with a receipt
//   Negotiations  · offers and counter-offers, turn by turn, full history
//   Contracts     · born when an offer is accepted; printable
//   My receipts   · what you hold, what is free to trade
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, X, Loader2, ArrowRight, Check, RotateCcw, Ban, Clock, FileText, Printer, Handshake,
  Package, ScrollText, Warehouse, Lock, AlertTriangle, MessageSquare,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import PageHeader from '../Shop/PageHeader';
import {
  BG, WHITE, INK, MUTED, FAINT, BORDER, GREEN as ACCENT, GREEN_HOVER as ACCENT_HOVER, FOREST as NAVY, sans, serif, mono, EASE,
} from '../Shop/storefront';

const fmtKg = (kg) => {
  const n = Number(kg || 0);
  return n >= 1000 ? `${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 })} t` : `${n.toLocaleString('en-US')} kg`;
};
const fmtMoney = (v, cur) => `${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${cur || ''}`.trim();
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const errMsg = (e, d) => e?.response?.data?.msg || d;

const STATUS = {
  open: ['Open', '#1e5a8a'], expired: ['Expired', '#b45309'], closed: ['Closed', MUTED], cancelled: ['Cancelled', MUTED],
  pending: ['Negotiating', '#b45309'], accepted: ['Agreed', '#1e5a8a'], rejected: ['Rejected', '#b42318'], withdrawn: ['Withdrawn', MUTED],
  awaiting_payment: ['Awaiting payment', '#b45309'], settled: ['Settled', '#1e5a8a'], defaulted: ['Defaulted', '#b42318'],
};
const Status = ({ s, overdue }) => {
  const [label, color] = overdue ? ['Payment overdue', '#b42318'] : (STATUS[s] || [s, MUTED]);
  return <span className="otc-status" style={{ color, borderColor: `${color}40`, background: `${color}10` }}>{label}</span>;
};
const ACTION_LABEL = { offer: 'offered', counter: 'countered', accept: 'accepted', reject: 'rejected', withdraw: 'withdrew' };

const Modal = ({ title, onClose, children }) => (
  <div className="otc-modal-bg" onClick={onClose}>
    <div className="otc-modal" onClick={e => e.stopPropagation()} role="dialog" aria-label={title}>
      <div className="otc-modal-head">
        <h3 style={{ ...serif, fontSize: 21, fontWeight: 600, margin: 0, color: INK }}>{title}</h3>
        <button type="button" className="otc-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      {children}
    </div>
  </div>
);
const Field = ({ label, hint, children, wide }) => (
  <label className={`otc-field${wide ? ' otc-wide' : ''}`}>
    <span className="otc-label">{label}</span>{children}{hint && <span className="otc-hint">{hint}</span>}
  </label>
);

// ── New buy request ──────────────────────────────────────────────────────────
const RequestForm = ({ crops, onDone, onClose }) => {
  const [f, setF] = useState({ crop_id: '', grade_id: '', quantity_t: '', price_per_kg: '', currency: 'UGX', delivery_location: '', payment_days: 3, expires_days: 14, notes: '' });
  const [grades, setGrades] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }));
  useEffect(() => {
    setGrades([]);
    if (!f.crop_id) return;
    axiosInstance.get(`/api/grade/getbycrop/${f.crop_id}`).then(r => setGrades(r.data.grades || [])).catch(() => setGrades([]));
  }, [f.crop_id]);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await axiosInstance.post('/api/otc/requests', { ...f, quantity_kg: Number(f.quantity_t) * 1000 });
      onDone(res.data.msg);
    } catch (err) { setError(errMsg(err, 'Could not publish the request')); } finally { setBusy(false); }
  };
  return (
    <Modal title="New buy request" onClose={onClose}>
      <form onSubmit={submit} className="otc-grid">
        <Field label="Commodity">
          <select className="otc-input" value={f.crop_id} onChange={set('crop_id')} required>
            <option value="">Choose…</option>{crops.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Grade" hint="Leave empty for any grade">
          <select className="otc-input" value={f.grade_id} onChange={set('grade_id')} disabled={!grades.length}>
            <option value="">Any grade</option>{grades.map(g => <option key={g.id} value={g.id}>{g.grade_value}</option>)}
          </select>
        </Field>
        <Field label="Quantity (tonnes)"><input className="otc-input" type="number" min="0.001" step="0.001" value={f.quantity_t} onChange={set('quantity_t')} required /></Field>
        <Field label="Target price per kg" hint="Optional: sellers can still propose theirs">
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="otc-input" type="number" min="0" step="0.01" value={f.price_per_kg} onChange={set('price_per_kg')} />
            <select className="otc-input" style={{ width: 96 }} value={f.currency} onChange={set('currency')}>{['UGX', 'USD', 'KES', 'TZS', 'RWF', 'EUR'].map(c => <option key={c}>{c}</option>)}</select>
          </div>
        </Field>
        <Field label="Delivery or collection place" wide><input className="otc-input" value={f.delivery_location} onChange={set('delivery_location')} placeholder="e.g. Kampala, or collection at the warehouse" /></Field>
        <Field label="Payment within (days)"><input className="otc-input" type="number" min="1" max="30" value={f.payment_days} onChange={set('payment_days')} /></Field>
        <Field label="Request open for (days)"><input className="otc-input" type="number" min="1" max="90" value={f.expires_days} onChange={set('expires_days')} /></Field>
        <Field label="Notes" wide><textarea className="otc-input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        {error && <div className="otc-error otc-wide">{error}</div>}
        <div className="otc-wide otc-actions"><button type="button" className="otc-btn otc-ghost" onClick={onClose}>Cancel</button>
          <button className="otc-btn otc-solid" disabled={busy}>{busy ? 'Publishing…' : 'Publish request'}</button></div>
      </form>
    </Modal>
  );
};

// ── Offer: answer a request with a receipt, or direct offer on a receipt ─────
const OfferForm = ({ request, receipts, onDone, onClose }) => {
  const usable = request ? receipts.filter(r => r.crop_id === request.crop_id && r.available_kg > 0) : [];
  const [f, setF] = useState({ receipt_id: usable[0]?.id || '', receipt_serial: '', quantity_t: request ? Math.min((request.quantity_kg - request.contracted_kg) / 1000, (usable[0]?.available_kg || 0) / 1000) || '' : '',
    price_per_kg: request?.price_per_kg || '', payment_days: 3, note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    const body = { quantity_kg: Number(f.quantity_t) * 1000, price_per_kg: f.price_per_kg, note: f.note };
    if (request) Object.assign(body, { request_id: request.id, receipt_id: f.receipt_id });
    else Object.assign(body, { receipt_serial: f.receipt_serial, payment_days: f.payment_days });
    try { const res = await axiosInstance.post('/api/otc/offers', body); onDone(res.data.msg); }
    catch (err) { setError(errMsg(err, 'Could not send the offer')); } finally { setBusy(false); }
  };
  return (
    <Modal title={request ? `Offer on ${request.number}` : 'Offer on a receipt'} onClose={onClose}>
      {request && (
        <p className="otc-sub">{request.buyer_name} wants {fmtKg(request.quantity_kg - request.contracted_kg)} of {request.commodity}{request.grade ? ` grade ${request.grade}` : ''}
          {request.price_per_kg ? `, target ${fmtMoney(request.price_per_kg, request.currency)}/kg` : ''}.</p>
      )}
      {request && usable.length === 0 ? (
        <div className="otc-empty-sm">You hold no {request.commodity} receipt with free quantity. Receipts appear in <b>My receipts</b> once a warehouse issues them to your account.</div>
      ) : (
        <form onSubmit={submit} className="otc-grid">
          {request ? (
            <Field label="Your receipt" wide>
              <select className="otc-input" value={f.receipt_id} onChange={set('receipt_id')} required>
                {usable.map(r => <option key={r.id} value={r.id}>{r.serial} · {r.commodity}{r.grade ? ` grade ${r.grade}` : ''} · {fmtKg(r.available_kg)} free · {r.warehouse_name}</option>)}
              </select>
            </Field>
          ) : (
            <Field label="Receipt number" hint="Printed on the receipt, or shown on the lot page (e.g. WR-00012)" wide>
              <input className="otc-input" value={f.receipt_serial} onChange={set('receipt_serial')} placeholder="WR-00012" required style={{ textTransform: 'uppercase', fontFamily: 'JetBrains Mono, monospace' }} />
            </Field>
          )}
          <Field label="Quantity (tonnes)"><input className="otc-input" type="number" min="0.001" step="0.001" value={f.quantity_t} onChange={set('quantity_t')} required /></Field>
          <Field label={`Price per kg${request ? ` (${request.currency})` : ''}`}><input className="otc-input" type="number" min="0.01" step="0.01" value={f.price_per_kg} onChange={set('price_per_kg')} required /></Field>
          {!request && <Field label="Payment within (days)"><input className="otc-input" type="number" min="1" max="30" value={f.payment_days} onChange={set('payment_days')} /></Field>}
          <Field label="Message" wide><input className="otc-input" value={f.note} onChange={set('note')} placeholder="Optional" /></Field>
          {Number(f.quantity_t) > 0 && Number(f.price_per_kg) > 0 && (
            <div className="otc-total otc-wide">Total {fmtMoney(Number(f.quantity_t) * 1000 * Number(f.price_per_kg), request?.currency)}</div>
          )}
          {error && <div className="otc-error otc-wide">{error}</div>}
          <div className="otc-wide otc-actions"><button type="button" className="otc-btn otc-ghost" onClick={onClose}>Cancel</button>
            <button className="otc-btn otc-solid" disabled={busy}>{busy ? 'Sending…' : 'Send offer'}</button></div>
        </form>
      )}
    </Modal>
  );
};

// ── One negotiation ──────────────────────────────────────────────────────────
const Negotiation = ({ o, onChanged }) => {
  const [counter, setCounter] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const myTurn = o.status === 'pending' && o.turn === o.my_side;
  const other = o.my_side === 'buyer' ? o.seller_name : o.buyer_name;
  const act = async (path, body) => {
    setBusy(true); setError('');
    try { const res = await axiosInstance.post(`/api/otc/offers/${o.id}/${path}`, body || {}); onChanged(res.data.msg); setCounter(null); }
    catch (err) { setError(errMsg(err, 'Action failed')); } finally { setBusy(false); }
  };
  return (
    <div className={`otc-card${myTurn ? ' otc-myturn' : ''}`}>
      <div className="otc-card-head">
        <div>
          <div style={{ ...sans, fontWeight: 600, fontSize: 15.5, color: INK }}>
            {o.receipt?.commodity}{o.receipt?.grade ? ` · grade ${o.receipt.grade}` : ''} <span style={{ ...mono, fontSize: 12, color: FAINT }}>{o.receipt?.serial}</span>
          </div>
          <div style={{ ...sans, fontSize: 13, color: MUTED, marginTop: 3 }}>
            You {o.my_side === 'buyer' ? 'buy from' : 'sell to'} <b style={{ color: INK }}>{other}</b> · {o.receipt?.warehouse}{o.request_number ? ` · for ${o.request_number}` : ''}
          </div>
        </div>
        <Status s={o.status} />
      </div>
      <div className="otc-terms">
        <div><span>Quantity</span>{fmtKg(o.quantity_kg)}</div>
        <div><span>Price</span>{fmtMoney(o.price_per_kg, o.currency)}/kg</div>
        <div><span>Total</span><b>{fmtMoney(o.total_amount, o.currency)}</b></div>
        <div><span>Payment</span>within {o.payment_days} day{o.payment_days > 1 ? 's' : ''}</div>
      </div>
      <ol className="otc-timeline">
        {o.events.map(e => (
          <li key={e.id}>
            <span className={`otc-dot otc-dot-${e.side}`} />
            <span><b>{e.side === o.my_side ? 'You' : (e.side === 'buyer' ? o.buyer_name : o.seller_name)}</b> {ACTION_LABEL[e.action] || e.action}
              {e.price_per_kg != null && ['offer', 'counter'].includes(e.action) ? ` ${fmtKg(e.quantity_kg)} at ${fmtMoney(e.price_per_kg, o.currency)}/kg` : ''}
              {e.note ? <span className="otc-note"><MessageSquare size={12} /> {e.note}</span> : null}
            </span>
            <span className="otc-when">{fmtDateTime(e.created_at)}</span>
          </li>
        ))}
      </ol>
      {o.status === 'pending' && (
        <div className="otc-turn">
          {myTurn ? <><Clock size={14} /> Your turn to answer</> : <><Clock size={14} /> Waiting for {other}</>}
        </div>
      )}
      {counter && (
        <div className="otc-counter">
          <Field label="Quantity (tonnes)"><input className="otc-input" type="number" min="0.001" step="0.001" value={counter.quantity_t} onChange={e => setCounter(c => ({ ...c, quantity_t: e.target.value }))} /></Field>
          <Field label={`Price per kg (${o.currency})`}><input className="otc-input" type="number" min="0.01" step="0.01" value={counter.price_per_kg} onChange={e => setCounter(c => ({ ...c, price_per_kg: e.target.value }))} /></Field>
          <Field label="Message" wide><input className="otc-input" value={counter.note} onChange={e => setCounter(c => ({ ...c, note: e.target.value }))} /></Field>
        </div>
      )}
      {error && <div className="otc-error" style={{ marginTop: 12 }}>{error}</div>}
      <div className="otc-actions" style={{ marginTop: 14 }}>
        {myTurn && !counter && <>
          <button className="otc-btn otc-solid" disabled={busy} onClick={() => act('accept')}><Check size={15} /> Accept {fmtMoney(o.total_amount, o.currency)}</button>
          <button className="otc-btn otc-ghost" disabled={busy} onClick={() => setCounter({ quantity_t: o.quantity_kg / 1000, price_per_kg: o.price_per_kg, note: '' })}><RotateCcw size={15} /> Counter</button>
          <button className="otc-btn otc-danger" disabled={busy} onClick={() => act('reject')}><X size={15} /> Reject</button>
        </>}
        {counter && <>
          <button className="otc-btn otc-solid" disabled={busy} onClick={() => act('counter', { quantity_kg: Number(counter.quantity_t) * 1000, price_per_kg: counter.price_per_kg, note: counter.note })}>Send counter-offer</button>
          <button className="otc-btn otc-ghost" onClick={() => setCounter(null)}>Cancel</button>
        </>}
        {o.status === 'pending' && !myTurn && <button className="otc-btn otc-ghost" disabled={busy} onClick={() => act('withdraw')}><Ban size={15} /> Withdraw my offer</button>}
        {o.contract_number && <span style={{ ...sans, fontSize: 13.5, color: MUTED }}><FileText size={14} className="otc-inline-icon" /> Contract {o.contract_number}</span>}
      </div>
    </div>
  );
};

// ── Contract (card + printable sheet) ────────────────────────────────────────
const ContractSheet = ({ c, onClose }) => (
  <Modal title={`Contract ${c.number}`} onClose={onClose}>
    <div className="otc-sheet" id="otc-print">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <div style={{ ...serif, fontSize: 22, fontWeight: 700, color: INK }}>OTC spot contract {c.number}</div>
        <Status s={c.status} overdue={c.is_overdue} />
      </div>
      <p className="otc-sub" style={{ marginTop: 6 }}>Agreed on {fmtDateTime(c.accepted_at)} on the 2tume exchange, between verified members.</p>
      <div className="otc-terms otc-terms-sheet">
        <div><span>Seller</span>{c.seller_name}</div>
        <div><span>Buyer</span>{c.buyer_name}</div>
        <div><span>Goods</span>{c.commodity}{c.grade ? `, grade ${c.grade}` : ''}</div>
        <div><span>Warehouse receipt</span><b style={{ ...mono }}>{c.receipt_serial}</b> · {c.warehouse_name}</div>
        <div><span>Quantity</span>{fmtKg(c.quantity_kg)}</div>
        <div><span>Price</span>{fmtMoney(c.price_per_kg, c.currency)} per kg</div>
        <div><span>Total</span><b>{fmtMoney(c.total_amount, c.currency)}</b></div>
        {c.commission_amount > 0 && <div><span>2tume commission</span>{fmtMoney(c.commission_amount, c.currency)} ({(c.commission_rate * 100).toFixed(2)} %)</div>}
        <div><span>Payment due</span>{fmtDateTime(c.payment_due_at)}</div>
        {c.new_receipt_serial && <div><span>Transferred under</span><b style={{ ...mono }}>{c.new_receipt_serial}</b> on {fmtDate(c.settled_at)}</div>}
        {c.cancel_reason && <div><span>Note</span>{c.cancel_reason}</div>}
      </div>
      <p className="otc-fine">
        The goods are held in the warehouse named above under the receipt shown. The quantity is reserved for the buyer until the payment is confirmed;
        2tume then transfers it to the buyer under a new warehouse receipt with the same grade and quality results. If the payment is not received by the
        due date, the contract may be cancelled and the buyer sanctioned. Governed by the 2tume <Link to="/terms">Terms and Conditions</Link>.
      </p>
    </div>
    <div className="otc-actions" style={{ marginTop: 16 }}>
      <button className="otc-btn otc-ghost" onClick={() => window.print()}><Printer size={15} /> Print or save as PDF</button>
    </div>
  </Modal>
);

// ── Page ─────────────────────────────────────────────────────────────────────
const TABS = [['requests', 'Buy requests', Package], ['offers', 'Negotiations', Handshake], ['contracts', 'Contracts', ScrollText], ['receipts', 'My receipts', Warehouse]];

const OtcPage = () => {
  const [state, setState] = useState({ loading: true });
  // ?tab=offers opens a tab directly (links from notifications, the admin, emails).
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') || 'requests');
  const [requests, setRequests] = useState([]);
  const [offers, setOffers] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [crops, setCrops] = useState([]);
  const [modal, setModal] = useState(null);     // {kind:'request'} | {kind:'offer', request?} | {kind:'contract', c}
  const [toast, setToast] = useState('');
  const [cropFilter, setCropFilter] = useState('');

  const load = useCallback(async () => {
    if (!localStorage.getItem('token')) { setState({ loading: false, auth: false }); return; }
    try {
      const me = (await axiosInstance.get('/api/otc/me')).data;
      if (!me.eligible) { setState({ loading: false, auth: true, eligible: false, reason: me.reason }); return; }
      const [rq, of, ct, rc] = await Promise.all([
        axiosInstance.get('/api/otc/requests'), axiosInstance.get('/api/otc/offers'),
        axiosInstance.get('/api/otc/contracts'), axiosInstance.get('/api/otc/receipts/mine'),
      ]);
      setRequests(rq.data || []); setOffers(of.data || []); setContracts(ct.data || []); setReceipts(rc.data || []);
      setState({ loading: false, auth: true, eligible: true, me });
    } catch (err) {
      if ([401, 422].includes(err.response?.status)) setState({ loading: false, auth: false });
      else setState({ loading: false, auth: true, eligible: false, reason: errMsg(err, 'Could not load the OTC market.') });
    }
  }, []);
  useEffect(() => { load(); axiosInstance.get('/api/crop/').then(r => setCrops(r.data.crops || [])).catch(() => {}); }, [load]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);

  const done = (msg) => { setModal(null); setToast(msg); load(); };
  const myTurnCount = offers.filter(o => o.status === 'pending' && o.turn === o.my_side).length;
  const dueCount = contracts.filter(c => c.status === 'awaiting_payment').length;
  const shownRequests = useMemo(() => (cropFilter ? requests.filter(r => String(r.crop_id) === String(cropFilter)) : requests), [requests, cropFilter]);

  const header = <PageHeader eyebrow="OTC market" title="Negotiate" accent="large lots."
    lede="Buy and sell graded lots directly between verified members: publish a request, make an offer on a warehouse receipt, agree on a price." />;

  if (state.loading) return <div style={{ background: BG }}>{header}<div className="otc-wrap" style={{ textAlign: 'center' }}><Loader2 className="animate-spin" color={FAINT} /></div><style>{OTC_CSS}</style></div>;
  if (!state.auth || !state.eligible) {
    return (
      <div style={{ background: BG }}>{header}
        <div className="otc-wrap">
          <div className="otc-card" style={{ maxWidth: 620, margin: '0 auto', textAlign: 'center', padding: 36 }}>
            <Lock size={26} color={ACCENT} style={{ display: 'block', margin: '0 auto 12px' }} />
            <h2 style={{ ...serif, fontSize: 26, fontWeight: 600, color: INK, margin: '0 0 8px' }}>For verified members</h2>
            <p className="otc-sub" style={{ margin: '0 auto 22px', maxWidth: 440 }}>
              {state.auth ? state.reason : 'OTC trading is open to verified 2tume members. Sign in, or apply for membership.'}
            </p>
            <div className="otc-actions" style={{ justifyContent: 'center' }}>
              {!state.auth && <Link className="otc-btn otc-ghost" to="/login?next=/otc">Sign in</Link>}
              <Link className="otc-btn otc-solid" to="/membership">Membership <ArrowRight size={15} /></Link>
            </div>
          </div>
        </div>
        <style>{OTC_CSS}</style>
      </div>
    );
  }

  return (
    <div style={{ background: BG }}>
      {header}
      <div className="otc-wrap">
        <div className="otc-tabs" role="tablist">
          {TABS.map(([key, label, Icon]) => {
            const badge = key === 'offers' ? myTurnCount : key === 'contracts' ? dueCount : 0;
            return (
              <button key={key} role="tab" aria-selected={tab === key} className={`otc-tab${tab === key ? ' on' : ''}`} onClick={() => setTab(key)}>
                <Icon size={16} /> {label}{badge > 0 && <span className="otc-badge">{badge}</span>}
              </button>
            );
          })}
        </div>

        {tab === 'requests' && (
          <>
            <div className="otc-bar">
              <select className="otc-input" style={{ maxWidth: 240 }} value={cropFilter} onChange={e => setCropFilter(e.target.value)}>
                <option value="">All commodities</option>{crops.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button className="otc-btn otc-solid" onClick={() => setModal({ kind: 'request' })}><Plus size={16} /> New buy request</button>
            </div>
            {shownRequests.length === 0 ? <div className="otc-empty">No open buy request. Publish yours: sellers holding matching receipts will make offers.</div> : (
              <div className="otc-list">
                {shownRequests.map(r => (
                  <div key={r.id} className="otc-card">
                    <div className="otc-card-head">
                      <div>
                        <div style={{ ...sans, fontWeight: 600, fontSize: 15.5, color: INK }}>
                          {fmtKg(r.quantity_kg)} of {r.commodity}{r.grade ? ` · grade ${r.grade}` : ''} <span style={{ ...mono, fontSize: 12, color: FAINT }}>{r.number}</span>
                        </div>
                        <div style={{ ...sans, fontSize: 13, color: MUTED, marginTop: 3 }}>
                          {r.is_mine ? 'Your request' : r.buyer_name}{r.delivery_location ? ` · ${r.delivery_location}` : ''} · payment within {r.payment_days} days · open until {fmtDate(r.expires_at)}
                        </div>
                      </div>
                      <Status s={r.status} />
                    </div>
                    <div className="otc-terms">
                      <div><span>Target price</span>{r.price_per_kg ? `${fmtMoney(r.price_per_kg, r.currency)}/kg` : 'Open to offers'}</div>
                      <div><span>Already contracted</span>{fmtKg(r.contracted_kg)}</div>
                      {r.notes && <div style={{ gridColumn: '1 / -1' }}><span>Notes</span>{r.notes}</div>}
                    </div>
                    <div className="otc-actions" style={{ marginTop: 14 }}>
                      {r.is_mine
                        ? <button className="otc-btn otc-ghost" onClick={async () => { try { const res = await axiosInstance.post(`/api/otc/requests/${r.id}/cancel`); done(res.data.msg); } catch (e) { setToast(errMsg(e, 'Could not cancel')); } }}><Ban size={15} /> Cancel request</button>
                        : <button className="otc-btn otc-solid" onClick={() => setModal({ kind: 'offer', request: r })}>Make an offer <ArrowRight size={15} /></button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'offers' && (
          <>
            <div className="otc-bar">
              <span className="otc-sub" style={{ margin: 0 }}>Seen a lot you want? Make an offer on its warehouse receipt.</span>
              <button className="otc-btn otc-solid" onClick={() => setModal({ kind: 'offer' })}><Plus size={16} /> Offer on a receipt</button>
            </div>
            {offers.length === 0 ? <div className="otc-empty">No negotiation yet.</div> : (
              <div className="otc-list">{offers.map(o => <Negotiation key={o.id} o={o} onChanged={done} />)}</div>
            )}
          </>
        )}

        {tab === 'contracts' && (contracts.length === 0 ? <div className="otc-empty">Contracts appear here when an offer is accepted.</div> : (
          <div className="otc-list">
            {contracts.map(c => (
              <div key={c.id} className="otc-card">
                <div className="otc-card-head">
                  <div>
                    <div style={{ ...sans, fontWeight: 600, fontSize: 15.5, color: INK }}>{c.number} · {fmtKg(c.quantity_kg)} of {c.commodity}{c.grade ? ` grade ${c.grade}` : ''}</div>
                    <div style={{ ...sans, fontSize: 13, color: MUTED, marginTop: 3 }}>
                      You {c.my_side === 'buyer' ? `buy from ${c.seller_name}` : `sell to ${c.buyer_name}`} · {fmtMoney(c.total_amount, c.currency)}
                    </div>
                  </div>
                  <Status s={c.status} overdue={c.is_overdue} />
                </div>
                {c.status === 'awaiting_payment' && (
                  <div className={`otc-turn${c.is_overdue ? ' otc-overdue' : ''}`}>
                    {c.is_overdue ? <AlertTriangle size={14} /> : <Clock size={14} />}
                    {c.my_side === 'buyer' ? `Pay ${fmtMoney(c.total_amount, c.currency)} by ${fmtDateTime(c.payment_due_at)}. 2tume confirms the payment and transfers the receipt to you.`
                      : `Payment expected by ${fmtDateTime(c.payment_due_at)}. The quantity stays reserved for the buyer until then.`}
                  </div>
                )}
                {c.status === 'settled' && <div className="otc-turn otc-ok"><Check size={14} /> Transferred under receipt {c.new_receipt_serial} on {fmtDate(c.settled_at)}</div>}
                <div className="otc-actions" style={{ marginTop: 12 }}>
                  <button className="otc-btn otc-ghost" onClick={() => setModal({ kind: 'contract', c })}><FileText size={15} /> View contract</button>
                </div>
              </div>
            ))}
          </div>
        ))}

        {tab === 'receipts' && (receipts.length === 0 ? (
          <div className="otc-empty">No warehouse receipt in your name yet. A certified warehouse issues it when you deposit goods; ask them to link it to this account.</div>
        ) : (
          <div className="otc-table-wrap">
            <table className="otc-table">
              <thead><tr><th>Receipt</th><th>Commodity</th><th>Warehouse</th><th>Held</th><th>Reserved</th><th>Free to trade</th></tr></thead>
              <tbody>
                {receipts.map(r => (
                  <tr key={r.id}>
                    <td style={{ ...mono }}>{r.serial}</td>
                    <td>{r.commodity}{r.grade ? ` · ${r.grade}` : ''}</td>
                    <td>{r.warehouse_name}</td>
                    <td>{fmtKg(r.remaining_weight_kg)}</td>
                    <td>{r.reserved_kg ? fmtKg(r.reserved_kg) : ''}</td>
                    <td><b>{fmtKg(r.available_kg)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {modal?.kind === 'request' && <RequestForm crops={crops} onDone={done} onClose={() => setModal(null)} />}
      {modal?.kind === 'offer' && <OfferForm request={modal.request} receipts={receipts} onDone={done} onClose={() => setModal(null)} />}
      {modal?.kind === 'contract' && <ContractSheet c={modal.c} onClose={() => setModal(null)} />}
      {toast && <div className="otc-toast" role="status">{toast}</div>}
      <style>{OTC_CSS}</style>
    </div>
  );
};

const OTC_CSS = `
  .otc-wrap { max-width: 1080px; margin: 0 auto; padding: clamp(32px, 5vw, 56px) 24px 110px; }
  .otc-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 22px; }
  .otc-tab { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 100px; border: 1px solid ${BORDER}; background: transparent;
    color: ${MUTED}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 500; cursor: pointer; transition: all .2s ${EASE}; }
  .otc-tab.on { background: ${NAVY}; border-color: ${NAVY}; color: #fff; }
  .otc-badge { min-width: 19px; height: 19px; padding: 0 6px; border-radius: 100px; background: ${ACCENT}; color: #fff; font-size: 11px; font-weight: 700;
    display: inline-flex; align-items: center; justify-content: center; }
  .otc-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
  .otc-list { display: grid; gap: 12px; }
  .otc-card { background: ${WHITE}; border: 1px solid ${BORDER}; border-radius: 16px; padding: 20px; }
  .otc-myturn { border-color: rgba(210,78,12,0.45); box-shadow: 0 0 0 3px rgba(210,78,12,0.08); }
  .otc-card-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
  .otc-status { font-family: 'Inter', sans-serif; font-size: 11.5px; font-weight: 700; padding: 4px 10px; border-radius: 100px; border: 1px solid; white-space: nowrap; }
  .otc-terms { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid ${BORDER}; }
  .otc-terms > div { font-family: 'Inter', sans-serif; font-size: 14px; color: ${INK}; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .otc-terms span { font-family: 'JetBrains Mono', monospace; font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; color: ${FAINT}; }
  .otc-terms-sheet { grid-template-columns: 1fr 1fr; }
  .otc-timeline { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 8px; }
  .otc-timeline li { display: grid; grid-template-columns: 12px 1fr auto; gap: 10px; align-items: baseline; font-family: 'Inter', sans-serif; font-size: 13.5px; color: ${INK}; }
  .otc-dot { width: 8px; height: 8px; border-radius: 50%; transform: translateY(-1px); }
  .otc-dot-buyer { background: #1e5a8a; } .otc-dot-seller { background: ${ACCENT}; } .otc-dot-admin { background: ${MUTED}; }
  .otc-note { display: block; color: ${MUTED}; font-size: 12.5px; margin-top: 2px; }
  .otc-note svg, .otc-inline-icon { display: inline-block !important; vertical-align: -2px; }
  .otc-when { font-size: 12px; color: ${FAINT}; white-space: nowrap; }
  .otc-turn { display: flex; gap: 8px; align-items: center; margin-top: 14px; padding: 10px 12px; border-radius: 10px; background: rgba(180,83,9,0.07);
    font-family: 'Inter', sans-serif; font-size: 13.5px; color: ${INK}; }
  .otc-overdue { background: rgba(180,35,24,0.08); }
  .otc-ok { background: rgba(30,90,138,0.08); }
  .otc-counter { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; padding: 14px; border-radius: 12px; background: ${BG}; }
  .otc-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .otc-btn { display: inline-flex; align-items: center; gap: 7px; padding: 10px 16px; border-radius: 10px; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600;
    cursor: pointer; border: 1px solid transparent; text-decoration: none; transition: all .2s ${EASE}; white-space: nowrap; }
  .otc-btn:disabled { opacity: .5; cursor: not-allowed; }
  .otc-solid { background: ${ACCENT}; color: #fff; } .otc-solid:hover:not(:disabled) { background: ${ACCENT_HOVER}; }
  .otc-ghost { background: transparent; color: ${INK}; border-color: ${BORDER}; } .otc-ghost:hover:not(:disabled) { border-color: ${INK}; }
  .otc-danger { background: transparent; color: #b42318; border-color: rgba(180,35,24,0.3); } .otc-danger:hover:not(:disabled) { background: rgba(180,35,24,0.06); }
  .otc-empty { background: ${WHITE}; border: 1px dashed rgba(11,27,43,0.2); border-radius: 16px; padding: 36px; text-align: center; font-family: 'Inter', sans-serif; font-size: 14.5px; color: ${MUTED}; }
  .otc-empty-sm { font-family: 'Inter', sans-serif; font-size: 14px; color: ${MUTED}; background: ${BG}; border-radius: 12px; padding: 16px; line-height: 1.6; }
  .otc-sub { font-family: 'Inter', sans-serif; font-size: 14px; color: ${MUTED}; line-height: 1.6; margin: 0 0 16px; }
  .otc-table-wrap { background: ${WHITE}; border: 1px solid ${BORDER}; border-radius: 16px; overflow-x: auto; }
  .otc-table { width: 100%; border-collapse: collapse; font-family: 'Inter', sans-serif; font-size: 14px; color: ${INK}; }
  .otc-table th { text-align: left; font-family: 'JetBrains Mono', monospace; font-size: 10.5px; letter-spacing: 1.2px; text-transform: uppercase; color: ${FAINT};
    font-weight: 500; padding: 14px 16px; border-bottom: 1px solid ${BORDER}; }
  .otc-table td { padding: 13px 16px; border-bottom: 1px solid rgba(11,27,43,0.06); white-space: nowrap; }
  .otc-modal-bg { position: fixed; inset: 0; z-index: 60; background: rgba(11,27,43,0.5); backdrop-filter: blur(3px); display: flex; align-items: flex-start;
    justify-content: center; padding: 6vh 16px; overflow-y: auto; }
  .otc-modal { background: ${WHITE}; border-radius: 18px; width: min(640px, 100%); padding: 22px 24px 24px; box-shadow: 0 30px 80px rgba(0,0,0,0.3); }
  .otc-modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
  .otc-icon { all: unset; cursor: pointer; padding: 6px; border-radius: 8px; color: ${MUTED}; display: inline-flex; } .otc-icon:hover { background: ${BG}; }
  .otc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .otc-wide { grid-column: 1 / -1; }
  .otc-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .otc-label { font-family: 'Inter', sans-serif; font-size: 12.5px; font-weight: 600; color: ${INK}; }
  .otc-hint { font-family: 'Inter', sans-serif; font-size: 12px; color: ${FAINT}; }
  .otc-input { font-family: 'Inter', sans-serif; font-size: 14px; padding: 10px 12px; border-radius: 10px; border: 1px solid ${BORDER}; background: #fff; color: ${INK};
    outline: none; width: 100%; box-sizing: border-box; }
  .otc-input:focus { border-color: ${ACCENT}; box-shadow: 0 0 0 3px rgba(210,78,12,0.12); }
  .otc-total { font-family: 'Inter', sans-serif; font-size: 15px; font-weight: 600; color: ${INK}; background: ${BG}; border-radius: 10px; padding: 10px 12px; }
  .otc-error { font-family: 'Inter', sans-serif; font-size: 13.5px; color: #b42318; background: rgba(180,35,24,0.06); border-radius: 10px; padding: 10px 12px; }
  .otc-sheet { border: 1px solid ${BORDER}; border-radius: 14px; padding: 20px; }
  .otc-fine { font-family: 'Inter', sans-serif; font-size: 12.5px; color: ${MUTED}; line-height: 1.6; margin: 16px 0 0; }
  .otc-toast { position: fixed; right: 20px; bottom: 20px; z-index: 70; background: ${NAVY}; color: #fff; font-family: 'Inter', sans-serif; font-size: 14px;
    padding: 12px 16px; border-radius: 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.3); max-width: 360px; }
  @media (max-width: 760px) {
    .otc-terms { grid-template-columns: 1fr 1fr; }
    .otc-grid, .otc-counter, .otc-terms-sheet { grid-template-columns: 1fr; }
  }
  @media print {
    body * { visibility: hidden !important; }
    #otc-print, #otc-print * { visibility: visible !important; }
    #otc-print { position: absolute; left: 0; top: 0; width: 100%; border: none; }
  }
`;

export default OtcPage;

// ── MEMBERSHIP MANAGER ────────────────────────────────────────────────────────
// src/components/Membership/MembershipManager.jsx
// Route : /2tume/members   (menu Exchange → Members)
//
// Review exchange membership applications: KYC profile, documents, verification,
// approval with a validity period, rejection, suspension, directory listing.
// Same vocabulary and look as the Bidders tab of the Auction Manager, so admins
// already know how it works.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import axiosInstance from '../../axiosInstance';
import {
  Users, Search, Loader2, ChevronDown, ChevronUp, FileText, Eye, Check, X, ShieldCheck,
  ShieldAlert, Ban, RotateCcw, Globe, EyeOff, Download, AlertTriangle, Building2, User as UserIcon, Warehouse,
} from 'lucide-react';

const STATUS_STYLES = {
  draft:     { cls: 'bg-gray-100 text-gray-600 border-gray-200',        label: 'Draft' },
  submitted: { cls: 'bg-amber-50 text-amber-700 border-amber-200',      label: 'To review' },
  approved:  { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Approved' },
  rejected:  { cls: 'bg-red-50 text-red-700 border-red-200',            label: 'Rejected' },
  suspended: { cls: 'bg-red-100 text-red-800 border-red-300',           label: 'Suspended' },
  expired:   { cls: 'bg-orange-50 text-orange-700 border-orange-200',   label: 'Expired' },
};
const VERIF_STYLES = {
  verified:   { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Verified' },
  pending:    { cls: 'bg-amber-50 text-amber-700 border-amber-200',       label: 'Docs to review' },
  failed:     { cls: 'bg-red-50 text-red-700 border-red-200',             label: 'Check failed' },
  unverified: { cls: 'bg-gray-100 text-gray-500 border-gray-200',         label: 'Unverified' },
};
const DOC_STYLES = {
  pending:  'bg-amber-50 text-amber-700 border-amber-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};
const FILTERS = [
  ['to_review', 'To review'], ['submitted', 'Submitted'], ['approved', 'Approved'],
  ['rejected', 'Rejected'], ['suspended', 'Suspended'], ['expired', 'Expired'], ['draft', 'Drafts'], ['all', 'All'],
];

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'n/a');
const fmtSize = (b) => (b == null ? '' : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const Badge = ({ cls, children }) => (
  <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${cls}`}>{children}</span>
);
const Fact = ({ label, value }) => (
  <div>
    <div className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">{label}</div>
    <div className="text-sm text-gray-800 mt-0.5 break-words">{value || <span className="text-gray-300">n/a</span>}</div>
  </div>
);

// ── One member card ──────────────────────────────────────────────────────────
const MemberCard = ({ m, categories, warehouses, onChanged }) => {
  const [open, setOpen] = useState(m.status === 'submitted');
  const [busy, setBusy] = useState(false);
  const status = STATUS_STYLES[m.status] || STATUS_STYLES.draft;
  const verif = VERIF_STYLES[m.verification_status] || VERIF_STYLES.unverified;
  const completeness = m.profile_completeness ?? 0;
  const atRisk = m.status === 'approved' && m.verification_status !== 'verified';
  const pendingDocs = (m.documents || []).filter(d => d.status === 'pending').length;
  const docLabel = (t) => categories?.doc_types?.[t] || t;

  const act = async (request, successTitle) => {
    setBusy(true);
    try {
      const res = await request();
      onChanged(res.data?.member);
      Swal.fire({ icon: 'success', title: successTitle || res.data?.msg, timer: 1500, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Action failed', text: err.response?.data?.msg || err.message });
    } finally { setBusy(false); }
  };
  const base = `/api/membership/admin/members/${m.id}`;

  const verify = async () => {
    const r = await Swal.fire({
      title: `Verify ${m.legal_name || m.company_name || m.contact_name}?`,
      html: `Registration number: <strong>${m.registration_number || 'n/a'}</strong><br/>Country: <strong>${m.country_of_incorporation || 'n/a'}</strong>`,
      input: 'radio', inputValue: 'verified',
      inputOptions: { verified: 'Verified: documents check out', failed: 'Failed: details do not match', pending: 'Pending: waiting on documents' },
      showCancelButton: true, confirmButtonText: 'Save',
    });
    if (r.isConfirmed) act(() => axiosInstance.post(`${base}/verify`, { status: r.value }));
  };

  const approve = async () => {
    const r = await Swal.fire({
      title: `Approve ${m.company_name || m.contact_name || m.username}?`,
      html: `${m.verification_status !== 'verified' ? '<p style="color:#b45309;font-size:13px;margin:0 0 10px">This profile is not verified yet.</p>' : ''}
        <label style="display:block;font-size:13px;text-align:left;margin-bottom:4px">Validity (months, 0 = no expiry)</label>
        <input id="mm-months" type="number" min="0" value="12" class="swal2-input" style="margin:0 0 12px;width:100%">
        <label style="display:flex;gap:8px;align-items:center;font-size:13px"><input id="mm-dir" type="checkbox" ${m.show_in_directory ? 'checked' : ''}> Show in the public directory</label>`,
      showCancelButton: true, confirmButtonText: 'Approve',
      preConfirm: () => ({ valid_months: document.getElementById('mm-months').value, show_in_directory: document.getElementById('mm-dir').checked }),
    });
    if (r.isConfirmed) act(() => axiosInstance.post(`${base}/approve`, { ...r.value, force: m.status === 'draft' }));
  };

  const withReason = async (title, endpoint, okText) => {
    const r = await Swal.fire({ title, input: 'textarea', inputPlaceholder: 'Reason (visible to the member)',
      inputValidator: v => (!v?.trim() ? 'A reason is required' : undefined), showCancelButton: true, confirmButtonText: okText });
    if (r.isConfirmed) act(() => axiosInstance.post(`${base}/${endpoint}`, { note: r.value }));
  };

  const viewDoc = async (doc) => {
    try {
      const res = await axiosInstance.get(`/api/membership/admin/documents/${doc.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Could not open the document', text: err.response?.data?.msg || err.message });
    }
  };
  const reviewDoc = async (doc, status) => {
    let note;
    if (status === 'rejected') {
      const r = await Swal.fire({ title: 'Reject this document?', input: 'text', inputPlaceholder: 'Reason (visible to the member)',
        inputValidator: v => (!v?.trim() ? 'A reason is required' : undefined), showCancelButton: true, confirmButtonText: 'Reject' });
      if (!r.isConfirmed) return;
      note = r.value;
    }
    act(() => axiosInstance.post(`/api/membership/admin/documents/${doc.id}/review`, { status, note }), `Document ${status}`);
  };

  return (
    <div className={`bg-white rounded-2xl border shadow-sm transition-all ${m.is_blocked ? 'border-red-300' : 'border-gray-100'}`}>
      {/* Summary row */}
      <button type="button" onClick={() => setOpen(o => !o)} className="w-full text-left p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
            {m.entity_type === 'individual' ? <UserIcon size={18} /> : <Building2 size={18} />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-gray-800 truncate">{m.company_name || m.legal_name || m.contact_name || m.username}</span>
              {m.member_number && <span className="text-xs font-mono text-gray-400">{m.member_number}</span>}
            </div>
            <div className="text-xs text-gray-500 mt-0.5 flex gap-2 flex-wrap">
              <span>{m.category_label}</span><span>·</span><span>{m.country_of_incorporation || 'No country'}</span>
              <span>·</span><span>@{m.username}</span>
              {m.source === 'auction_import' && <><span>·</span><span className="text-sky-600">Imported from auctions</span></>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {m.is_blocked && <Badge cls="bg-red-600 text-white border-red-600"><Ban size={11} /> Sanctioned</Badge>}
          {atRisk && <Badge cls="bg-orange-50 text-orange-700 border-orange-200"><AlertTriangle size={11} /> Approved, not verified</Badge>}
          {pendingDocs > 0 && <Badge cls="bg-amber-50 text-amber-700 border-amber-200"><FileText size={11} /> {pendingDocs} doc{pendingDocs > 1 ? 's' : ''} to check</Badge>}
          <Badge cls={verif.cls}>{verif.label}</Badge>
          <Badge cls={status.cls}>{status.label}</Badge>
          <div className="w-24 hidden md:block" title={`${completeness}% complete`}>
            <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${completeness}%`,
                background: completeness >= 80 ? '#16803c' : completeness >= 50 ? '#d97706' : '#dc2626' }} />
            </div>
            <div className="text-[10px] text-gray-400 mt-1 text-right">{completeness}% complete</div>
          </div>
          {open ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-gray-100 p-4 sm:p-5 space-y-5">
          {m.admin_note && (
            <div className="text-sm bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-gray-700">
              <span className="font-semibold">Note: </span>{m.admin_note}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Fact label="Legal name" value={m.legal_name} />
            <Fact label="Trading name" value={m.company_name} />
            <Fact label="Registration no." value={m.registration_number} />
            <Fact label="Tax ID" value={m.tax_id} />
            <Fact label="Country" value={m.country_of_incorporation} />
            <Fact label="Address" value={m.business_address} />
            <Fact label="Website" value={m.website} />
            <Fact label="Entity" value={m.entity_type === 'individual' ? 'Individual' : 'Company'} />
            <Fact label="Representative" value={[m.contact_name, m.contact_role].filter(Boolean).join(', ')} />
            <Fact label="Phone" value={m.contact_phone} />
            <Fact label="Email" value={m.contact_email} />
            <Fact label="Account" value={`${m.username} (${m.user_email || 'no email'})`} />
            <Fact label="Years in business" value={m.years_in_business} />
            <Fact label="Annual volume" value={m.annual_volume_kg != null ? `${Number(m.annual_volume_kg).toLocaleString('en-US')} kg` : null} />
            <Fact label="Commodities" value={(m.commodities || []).join(', ')} />
            <Fact label="Warehouse" value={m.store ? `${m.store.name}${m.store.code ? ` (${m.store.code})` : ''}${m.store.is_certified ? ' · certified' : ' · not certified'}` : null} />
            <Fact label="Submitted" value={fmtDate(m.submitted_at)} />
            <Fact label="Approved" value={fmtDate(m.approved_at)} />
            <Fact label="Valid until" value={m.valid_until ? fmtDate(m.valid_until) : (m.status === 'approved' ? 'No expiry' : null)} />
            <Fact label="Directory" value={m.show_in_directory ? 'Listed' : 'Hidden'} />
          </div>
          {m.description && <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3">{m.description}</p>}

          {/* Warehouse operators: which warehouse they run (shown in the public directory) */}
          {m.category === 'warehouse_operator' && (
            <div className="rounded-xl border border-gray-200 p-4">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Warehouse size={14} /> Warehouse operated
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <select value={m.store_id || ''} disabled={busy}
                  onChange={e => act(() => axiosInstance.post(`${base}/warehouse`, { store_id: e.target.value || null }))}
                  className="flex-1 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none focus:ring-2 focus:ring-orange-300">
                  <option value="">No warehouse linked</option>
                  {(warehouses || []).map(w => (
                    <option key={w.id} value={w.id}>
                      {w.code ? `${w.code} · ` : ''}{w.name}, {w.district || w.location}{w.is_certified ? ' (certified)' : ' (not certified)'}
                    </option>
                  ))}
                </select>
                <Link to="/2tume/warehouses" className="text-sm font-medium text-orange-700 hover:underline whitespace-nowrap">
                  Create or certify a warehouse →
                </Link>
              </div>
              {m.store && !m.store.is_certified && (
                <p className="text-xs text-amber-700 mt-2">This warehouse is not certified yet: it cannot issue receipts until it is.</p>
              )}
            </div>
          )}

          {/* Documents */}
          <div>
            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Documents</div>
            {(m.missing_docs || []).length > 0 && (
              <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
                Missing: {m.missing_docs.map(docLabel).join(', ')}
              </div>
            )}
            {(m.documents || []).length === 0 ? (
              <p className="text-sm text-gray-400">No document uploaded.</p>
            ) : (
              <div className="space-y-2">
                {m.documents.map(d => (
                  <div key={d.id} className="flex flex-col sm:flex-row sm:items-center gap-2 border border-gray-100 rounded-xl px-3 py-2.5">
                    <FileText size={16} className="text-gray-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-800">{d.doc_label}</div>
                      <div className="text-xs text-gray-400 truncate">{d.original_name} · {fmtSize(d.size_bytes)} · {fmtDate(d.uploaded_at)}
                        {d.review_note ? ` · ${d.review_note}` : ''}</div>
                    </div>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${DOC_STYLES[d.status]}`}>{d.status}</span>
                    <div className="flex gap-1.5">
                      <button onClick={() => viewDoc(d)} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50"><Eye size={13} /> View</button>
                      {d.status !== 'accepted' && <button disabled={busy} onClick={() => reviewDoc(d, 'accepted')} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"><Check size={13} /> Accept</button>}
                      {d.status !== 'rejected' && <button disabled={busy} onClick={() => reviewDoc(d, 'rejected')} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"><X size={13} /> Reject</button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sanctions from auctions */}
          {(m.sanctions || []).length > 0 && (
            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Auction sanctions</div>
              <div className="space-y-1.5">
                {m.sanctions.map(s => (
                  <div key={s.id} className={`text-sm rounded-lg px-3 py-2 border ${s.is_active ? 'bg-red-50 border-red-200 text-red-800' : 'bg-gray-50 border-gray-200 text-gray-500'}`}>
                    <span className="font-semibold">{s.reason.replace('_', ' ')}</span>
                    {s.note ? `: ${s.note}` : ''} · {fmtDate(s.date_created)}
                    {s.blocked_until ? ` · until ${fmtDate(s.blocked_until)}` : s.is_active ? ' · permanent' : ''}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button disabled={busy} onClick={verify} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-sky-200 text-sky-700 bg-sky-50 hover:bg-sky-100">
              <ShieldCheck size={15} /> Verification
            </button>
            {['submitted', 'rejected', 'draft', 'expired'].includes(m.status) && (
              <button disabled={busy} onClick={approve} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">
                <Check size={15} /> {m.status === 'expired' ? 'Renew' : 'Approve'}
              </button>
            )}
            {['submitted', 'draft'].includes(m.status) && (
              <button disabled={busy} onClick={() => withReason('Reject this application?', 'reject', 'Reject')} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50">
                <X size={15} /> Reject
              </button>
            )}
            {m.status === 'approved' && (
              <button disabled={busy} onClick={() => withReason('Suspend this membership?', 'suspend', 'Suspend')} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50">
                <ShieldAlert size={15} /> Suspend
              </button>
            )}
            {m.status === 'suspended' && (
              <button disabled={busy} onClick={() => act(() => axiosInstance.post(`${base}/reinstate`))} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                <RotateCcw size={15} /> Reinstate
              </button>
            )}
            <button disabled={busy} onClick={() => act(() => axiosInstance.post(`${base}/directory`, { show_in_directory: !m.show_in_directory }))}
              className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50">
              {m.show_in_directory ? <><EyeOff size={15} /> Hide from directory</> : <><Globe size={15} /> Show in directory</>}
            </button>
            {busy && <Loader2 size={18} className="animate-spin text-gray-400 self-center" />}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────
const MembershipManager = () => {
  const [members, setMembers] = useState([]);
  const [counts, setCounts] = useState({});
  const [categories, setCategories] = useState(null);
  const [warehouses, setWarehouses] = useState([]);
  const [filter, setFilter] = useState('to_review');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = {};
      if (filter !== 'all' && filter !== 'to_review') params.status = filter;
      if (category) params.category = category;
      if (query.trim()) params.q = query.trim();
      const res = await axiosInstance.get('/api/membership/admin/members', { params });
      let list = res.data.members || [];
      if (filter === 'to_review') {
        list = list.filter(m => m.status === 'submitted' || (m.status !== 'draft' && (m.documents || []).some(d => d.status === 'pending')));
      }
      setMembers(list);
      setCounts(res.data.counts || {});
    } catch (err) {
      setError(err.response?.data?.msg || 'Could not load members.');
    } finally { setLoading(false); }
  }, [filter, category, query]);

  useEffect(() => {
    axiosInstance.get('/api/membership/categories').then(r => setCategories(r.data)).catch(() => {});
    axiosInstance.get('/api/store/', { params: { store_type: 'warehouse', per_page: 100 } })
      .then(r => setWarehouses(r.data.stores ?? [])).catch(() => setWarehouses([]));
  }, []);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const onChanged = (updated) => {
    if (!updated) { load(); return; }
    setMembers(list => list.map(m => (m.id === updated.id ? updated : m)));
    axiosInstance.get('/api/membership/admin/members', { params: { status: '__none__' } })
      .then(r => setCounts(r.data.counts || {})).catch(() => {});
  };

  const importAuctions = async () => {
    const r = await Swal.fire({
      title: 'Import auction bidders?',
      text: 'Creates a membership application (Buyer / Trader) for every user registered to an auction who has no membership yet. Nothing is approved automatically.',
      icon: 'question', showCancelButton: true, confirmButtonText: 'Import',
    });
    if (!r.isConfirmed) return;
    try {
      const res = await axiosInstance.post('/api/membership/admin/import-auctions');
      Swal.fire({ icon: 'success', title: res.data.msg });
      load();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Import failed', text: err.response?.data?.msg || err.message });
    }
  };

  const catOptions = useMemo(() => categories?.categories || [], [categories]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-orange-50/20 p-4 sm:p-6 light-panel">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><Users size={22} className="text-orange-600" /> Members</h1>
            <p className="text-sm text-gray-400 mt-0.5">Exchange membership: one verified profile per member, valid for every auction.</p>
          </div>
          <button onClick={importAuctions} className="inline-flex items-center gap-1.5 text-sm font-medium px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700">
            <Download size={15} /> Import auction bidders
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
        {FILTERS.map(([key, label]) => {
          const n = key === 'all' ? Object.entries(counts).filter(([k]) => k !== 'to_review').reduce((a, [, v]) => a + v, 0) : counts[key];
          const on = filter === key;
          return (
            <button key={key} onClick={() => setFilter(key)}
              className={`whitespace-nowrap text-sm font-medium px-3.5 py-2 rounded-xl border transition-colors ${on ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
              {label}{n != null && <span className={`ml-1.5 text-xs ${on ? 'text-white/70' : 'text-gray-400'}`}>{n}</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, registration no., member no., email…"
            className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-orange-300" />
        </div>
        <select value={category} onChange={e => setCategory(e.target.value)}
          className="sm:w-60 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm bg-white outline-none focus:ring-2 focus:ring-orange-300">
          <option value="">All categories</option>
          {catOptions.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl mb-4">{error}</div>}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-gray-400" /></div>
      ) : members.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
          <Users size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500 font-medium">No member here</p>
          <p className="text-sm text-gray-400 mt-1">Applications appear as soon as they are submitted.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {members.map(m => <MemberCard key={m.id} m={m} categories={categories} warehouses={warehouses} onChanged={onChanged} />)}
        </div>
      )}
    </div>
  );
};

export default MembershipManager;

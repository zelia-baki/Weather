// Vues « outils » de la page DDS (colonne du milieu) : historique, recherche dans
// TRACES, vérification d'une DDS, connexion TRACES (admin), et le résumé de droite.
import React, { useMemo, useState } from 'react';
import {
  Search, RefreshCw, Trash2, Copy, PencilLine, FilePlus2, Loader2, CheckCircle2, XCircle,
  ShieldCheck, Fingerprint, Hash, Eye, FileSearch, CircleHelp, Layers, MapPin, Scale, Globe2,
} from 'lucide-react';
import { RowActions, EmptyState, SearchField, Button } from '../../ui/nk';
import InputField from '../../Qr/Component/InputField';
import SoapResponseDisplay from '../SoapResponseDisplay';
import { STATUS_TONE, hsDigits, plotCounts } from './ddsRules';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const fmtDate = (d) => { const t = Date.parse(d); return isNaN(t) ? '—' : new Date(t).toISOString().slice(0, 10); };

export const StatusBadge = ({ status }) => (
  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
    STATUS_TONE[String(status || '').toUpperCase()] || 'bg-slate-50 text-slate-700 ring-slate-200'}`}>
    {status ? String(status).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : 'Not checked'}
  </span>
);

/** Copie dans le presse-papier avec un retour visible */
export const CopyButton = ({ value, label = 'Copy' }) => {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={`${label} ${value}`} title={label}
      onClick={() => { navigator.clipboard?.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
      {done ? <CheckCircle2 aria-hidden="true" size={14} className="text-emerald-600" /> : <Copy aria-hidden="true" size={14} />}
    </button>
  );
};

// ── Historique ────────────────────────────────────────────────────────────────
export const HistoryView = ({ rows, loading, error, busyId, onRefreshList, onCheck, onAmend, onDuplicate, onRetract, onVerify }) => {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows || [];
    return (rows || []).filter((r) => [r.internal_reference_number, r.dds_identifier, r.reference_number, r.hs_heading, r.description_of_goods, r.status]
      .some((v) => String(v || '').toLowerCase().includes(t)));
  }, [rows, q]);

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap items-end gap-3 !p-3`}>
        <div className="min-w-[240px] flex-1">
          <SearchField id="dds-history-search" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')}
            label="Search statements" placeholder="Search by reference, DDS ID, HS code, goods or status…" />
        </div>
        <Button variant="secondary" icon={RefreshCw} onClick={onRefreshList} disabled={loading}>Refresh</Button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {rows === null || loading ? (
        <div aria-busy="true" className={`${card} flex items-center justify-center gap-2 py-16 text-sm text-slate-600`}>
          <Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700" /> Loading statements…
        </div>
      ) : shown.length === 0 ? (
        <EmptyState icon={FileSearch} title={q ? 'No statement matches your search' : 'No statement yet'}
          text={q ? 'Try another reference or DDS ID.' : 'Statements you submit to TRACES appear here.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => {
            let producers = [];
            try { producers = JSON.parse(r.producers_json || '[]') || []; } catch { producers = []; }
            const busy = busyId === r.dds_identifier;
            return (
              <li key={r.id} className={`${card} !p-4`} aria-busy={busy}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{r.internal_reference_number}</p>
                      <StatusBadge status={r.status} />
                      {busy && <Loader2 aria-label="Working" size={14} className="animate-spin text-emerald-700" />}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {r.description_of_goods || 'Goods not described'} · HS {hsDigits(r.hs_heading) || '—'}
                      {r.net_weight ? ` · ${Number(r.net_weight).toLocaleString()} kg` : ''}
                    </p>
                  </div>
                  <RowActions label={`Actions for ${r.internal_reference_number}`}
                    primary={[
                      { icon: RefreshCw, label: 'Check in TRACES', onClick: () => onCheck(r) },
                      { icon: PencilLine, label: 'Amend', onClick: () => onAmend(r) },
                    ]}
                    menu={[
                      { icon: FilePlus2, label: 'Duplicate as a new statement', onClick: () => onDuplicate(r) },
                      ...(r.reference_number && r.verification_code ? [{ icon: Eye, label: 'Verify (reference + code)', onClick: () => onVerify(r) }] : []),
                      { icon: Trash2, label: 'Retract from TRACES', danger: true, onClick: () => onRetract(r) },
                    ]} />
                </div>
                <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-4">
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-slate-500">DDS identifier</dt>
                    <dd className="flex items-center gap-1 font-mono text-xs text-slate-800">
                      <span className="truncate">{r.dds_identifier || '—'}</span>{r.dds_identifier && <CopyButton value={r.dds_identifier} label="Copy DDS ID" />}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Reference · verification</dt>
                    <dd className="flex items-center gap-1 font-mono text-xs text-slate-800">
                      {r.reference_number ? <>{r.reference_number} · {r.verification_code || '—'}<CopyButton value={`${r.reference_number} ${r.verification_code || ''}`.trim()} label="Copy reference and code" /></>
                        : <span className="font-sans text-slate-500">Check in TRACES to get them</span>}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Producers</dt>
                    <dd className="text-slate-800">{producers.length || '—'}{producers.length ? ` · ${[...new Set(producers.map((p) => p.country).filter(Boolean))].join(', ')}` : ''}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Submitted · status date</dt>
                    <dd className="text-slate-800 tabular-nums">{fmtDate(r.created_at)} · {fmtDate(r.status_date)}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

// ── Recherche dans TRACES ─────────────────────────────────────────────────────
export const LookupView = ({ loading, onByRef, onByDds }) => {
  const [ref, setRef] = useState('');
  const [dds, setDds] = useState('');
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <form className={card} onSubmit={(e) => { e.preventDefault(); if (ref.trim()) onByRef(ref.trim()); }}>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Hash aria-hidden="true" size={16} className="text-emerald-700" /> By internal reference</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">Every statement TRACES holds under the reference you gave it. Statuses are saved in the history.</p>
        <InputField label="Internal reference" name="lookup-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. AGY-2026-014" />
        <Button type="submit" className="mt-4" icon={loading === 'byRef' ? Loader2 : Search} disabled={!ref.trim() || !!loading}>
          {loading === 'byRef' ? 'Searching…' : 'Search TRACES'}
        </Button>
      </form>
      <form className={card} onSubmit={(e) => { e.preventDefault(); if (dds.trim()) onByDds(dds.trim()); }}>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Fingerprint aria-hidden="true" size={16} className="text-emerald-700" /> By DDS identifier</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">Status, reference number and verification code of one statement.</p>
        <InputField label="DDS identifier" name="lookup-dds" value={dds} onChange={(e) => setDds(e.target.value)} placeholder="e.g. 3f2b…-…" />
        <Button type="submit" className="mt-4" icon={loading === 'byDds' ? Loader2 : Search} disabled={!dds.trim() || !!loading}>
          {loading === 'byDds' ? 'Searching…' : 'Search TRACES'}
        </Button>
      </form>
    </div>
  );
};

// ── Vérification (référence + code, fonctionnalité payante) ───────────────────
export const VerifyView = ({ reference, code, onReference, onCode, loading, onVerify }) => (
  <form className={`${card} max-w-2xl`} onSubmit={(e) => { e.preventDefault(); onVerify(); }}>
    <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><ShieldCheck aria-hidden="true" size={16} className="text-emerald-700" /> Verify a statement</h2>
    <p className="mt-1 mb-4 text-sm text-slate-600">
      The reference number and verification code printed on a DDS — yours or a supplier's. The result and a printable statement appear on the right.
    </p>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <InputField label="Reference number" name="verify-ref" value={reference} onChange={(e) => onReference(e.target.value)} required placeholder="e.g. 26UGXXXXXXXX" />
      <InputField label="Verification code" name="verify-code" value={code} onChange={(e) => onCode(e.target.value)} required placeholder="e.g. ABCD1234" />
    </div>
    <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><CircleHelp aria-hidden="true" size={13} /> Verification is a paid feature: you confirm the payment before the search.</p>
    <Button type="submit" className="mt-4" icon={loading === 'verify' ? Loader2 : Eye} disabled={!reference.trim() || !code.trim() || !!loading}>
      {loading === 'verify' ? 'Verifying…' : 'Verify statement'}
    </Button>
  </form>
);

// ── Connexion TRACES (admin) ──────────────────────────────────────────────────
const Mark = ({ ok }) => (ok == null ? <span className="text-slate-400">—</span>
  : ok ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 aria-hidden="true" size={14} /> Matches</span>
    : <span className="inline-flex items-center gap-1 text-red-700"><XCircle aria-hidden="true" size={14} /> Differs</span>);

export const ConnectionView = ({ data, loading, onCheck }) => {
  const [dds, setDds] = useState('');
  const sent = data?.sent_in_envelope || {};
  return (
    <div className="space-y-4">
      <form className={card} onSubmit={(e) => { e.preventDefault(); onCheck(dds.trim()); }}>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Globe2 aria-hidden="true" size={16} className="text-emerald-700" /> TRACES connection</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">The web-service account used to talk to TRACES. Add a DDS identifier to check which operator TRACES attached it to.</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[260px] flex-1"><InputField label="DDS identifier (optional)" name="identity-dds" value={dds} onChange={(e) => setDds(e.target.value)} /></div>
          <Button type="submit" icon={loading === 'identity' ? Loader2 : ShieldCheck} disabled={!!loading}>{loading === 'identity' ? 'Checking…' : 'Check connection'}</Button>
        </div>
      </form>
      {data?.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{typeof data.error === 'string' ? data.error : data.error.error || 'Check failed.'}</p>}
      {data?.sent_in_envelope && (
        <div className={card}>
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Sent with every request</h3>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {[['Web-service user', sent.ws_username, sent.ws_username_source], ['Auth key', '••••••', sent.auth_key_source],
              ['Client ID', sent.web_service_client_id], ['Endpoint', sent.endpoint]].map(([k, v, src]) => (
              <div key={k} className="min-w-0"><dt className="text-xs font-medium text-slate-500">{k}</dt>
                <dd className="break-all font-mono text-xs text-slate-800">{v || '—'}{src ? <span className="ml-1 font-sans text-slate-500">({src})</span> : null}</dd></div>
            ))}
          </dl>
          {String(sent.endpoint || '').includes('acceptance')
            ? <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">Acceptance (test) environment of TRACES.</p>
            : <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Production TRACES: statements submitted here are real legal declarations.</p>}
        </div>
      )}
      {data?.match && (
        <div className={card}>
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Operator in TRACES for this DDS</h3>
          <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-medium text-slate-500">Name</dt><dd><Mark ok={data.match.name_matches} /></dd></div>
            {Object.entries(data.match.identifiers || {}).map(([k, ok]) => (
              <div key={k}><dt className="text-xs font-medium uppercase text-slate-500">{k}</dt><dd><Mark ok={ok} /></dd></div>
            ))}
          </dl>
        </div>
      )}
      {data?.traces_error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">TRACES: {data.traces_error.faultstring || JSON.stringify(data.traces_error)}</p>}
    </div>
  );
};

// ── Panneau de droite : résumé de la DDS en cours + dernière réponse TRACES ────
const Row = ({ icon: Icon, label, value, ok }) => (
  <div className="flex items-start gap-3 py-2">
    <Icon aria-hidden="true" size={15} className={`mt-0.5 shrink-0 ${ok === false ? 'text-amber-500' : 'text-emerald-700'}`} />
    <div className="min-w-0 flex-1">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`break-words text-sm ${value ? 'text-slate-900' : 'text-slate-400'}`}>{value || 'Not filled yet'}</p>
    </div>
  </div>
);

export const DdsSummary = ({ form, hsBase, mode, lotProducers, geojsonFeatures, amendId, response, verifyRef, verifyCode, showPreview, onClearResponse, onOpenHistory }) => {
  const counts = plotCounts(lotProducers || []);
  const producers = mode === 'lot' ? (lotProducers?.length || 0) : (form.producers[0].name ? 1 : 0);
  const plots = mode === 'lot' ? counts.polygons + counts.points : geojsonFeatures;
  return (
    <div className="space-y-4">
      {response && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900">TRACES response</h3>
            <div className="flex items-center gap-1">
              {response.ddsIdentifier && <Button variant="secondary" onClick={onOpenHistory}>Open history</Button>}
              <button type="button" onClick={onClearResponse} aria-label="Close the response"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><XCircle aria-hidden="true" size={16} /></button>
            </div>
          </div>
          {response.ddsIdentifier && (
            <div className="mx-4 mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900"><CheckCircle2 aria-hidden="true" size={16} /> {amendId ? 'Statement amended' : 'Statement submitted'}</p>
              <p className="mt-1 flex items-center gap-1 font-mono text-xs text-emerald-900">{response.ddsIdentifier}<CopyButton value={response.ddsIdentifier} label="Copy DDS ID" /></p>
              <p className="mt-1 text-xs text-emerald-800">TRACES gives the reference number and verification code once it has processed it — use “Check in TRACES” in the history.</p>
            </div>
          )}
          <div className="p-4 text-sm"><SoapResponseDisplay data={response} referenceNumber={verifyRef} verificationCode={verifyCode} showPreview={showPreview} /></div>
        </div>
      )}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">This statement</h3>
          {amendId && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">Amending</span>}
        </div>
        <div className="divide-y divide-slate-100">
          <Row icon={Hash} label="Internal reference" value={form.internalReferenceNumber} />
          <Row icon={Globe2} label="Activity · country" value={form.activityType && `${form.activityType} · ${form.countryOfActivity || '—'}${form.borderCrossCountry ? ` (enters via ${form.borderCrossCountry})` : ''}`} />
          <Row icon={Layers} label="Goods · HS code" value={form.descriptionOfGoods && `${form.descriptionOfGoods} · ${hsDigits(form.hsHeading) || hsBase || '—'}`} />
          <Row icon={Scale} label="Net weight" value={Number(form.goodsMeasure.netWeight) > 0 ? `${Number(form.goodsMeasure.netWeight).toLocaleString()} kg` : ''} />
          <Row icon={MapPin} label="Producers · plots" ok={producers > 0 && plots > 0}
            value={producers ? `${producers} producer${producers > 1 ? 's' : ''} · ${plots} plot${plots === 1 ? '' : 's'}${mode === 'lot' && counts.points ? ` (${counts.points} as points)` : ''}` : ''} />
        </div>
        {form.geoLocationConfidential && <p className="mt-2 text-xs text-slate-600">Geolocation marked confidential.</p>}
      </div>
    </div>
  );
};

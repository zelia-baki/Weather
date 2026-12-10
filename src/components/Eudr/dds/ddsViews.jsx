// Vues « outils » de la page DDS (colonne du milieu) : historique, recherche dans
// TRACES, vérification d'une DDS, connexion TRACES (admin), et le résumé de droite.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Search, RefreshCw, Trash2, Copy, PencilLine, FilePlus2, Loader2, CheckCircle2, XCircle,
  ShieldCheck, Fingerprint, Hash, Eye, FileSearch, CircleHelp, Layers, MapPin, Scale, Globe2, ChevronDown, History,
} from 'lucide-react';
import { RowActions, EmptyState, SearchField, Button } from '../../ui/nk';
import InputField from '../../Qr/Component/InputField';
import SoapResponseDisplay from '../SoapResponseDisplay';
import { STATUS_TONE, hsDigits, plotCounts, isDdsId, lookupKind, STEP_HELP } from './ddsRules';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

/**
 * Bloc du panneau de droite qui se déroule / s'enroule sur son titre (état mémorisé par bloc,
 * comme les sections du panneau gauche). actions : boutons à côté du titre (restent visibles).
 */
// flat : coins carrés (page satellite)
export const CollapsibleCard = ({ id, title, icon: Icon, badge, actions, tone = 'white', defaultOpen = true, flat = false, children }) => {
  const key = `nk_dds_card_${id}`;
  const [open, setOpen] = useState(() => { const v = localStorage.getItem(key); return v == null ? defaultOpen : v === '1'; });
  useEffect(() => { localStorage.setItem(key, open ? '1' : '0'); }, [key, open]);
  const sky = tone === 'sky';
  return (
    <section className={`${flat ? '' : 'rounded-2xl '}border shadow-sm ${sky ? 'border-sky-200 bg-sky-50/60' : 'border-slate-200 bg-white'}`}>
      <div className="flex items-center gap-1 pr-2">
        <button type="button" aria-expanded={open} aria-controls={`${key}-body`} onClick={() => setOpen((o) => !o)}
          className={`flex min-h-[44px] flex-1 items-center gap-2 ${flat ? '' : 'rounded-2xl '}px-4 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${sky ? 'text-sky-950' : 'text-slate-900'}`}>
          {Icon && <Icon aria-hidden="true" size={15} className={sky ? '' : 'text-emerald-700'} />}
          <span className="flex-1">{title}</span>
          {badge}
          <ChevronDown aria-hidden="true" size={16} className={`shrink-0 text-slate-500 transition-transform duration-200 motion-reduce:transition-none ${open ? '' : '-rotate-90'}`} />
        </button>
        {actions}
      </div>
      {open && <div id={`${key}-body`} className="px-4 pb-4">{children}</div>}
    </section>
  );
};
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
export const HistoryView = ({ rows, loading, error, busyId, onRefreshList, onCheck, onAmend, onDuplicate, onRetract, onVerify, selectedId, onSelect }) => {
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
              // Cliquer une DDS affiche tous ses détails à droite (sans changer de page)
              <li key={r.id} aria-busy={busy} tabIndex={0} aria-current={selectedId === r.id ? 'true' : undefined}
                aria-label={`${r.internal_reference_number} — show details`}
                onClick={(e) => { if (!e.target.closest('button,a,[role="menu"]')) onSelect?.(r); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onSelect?.(r); }}
                className={`${card} !p-4 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  selectedId === r.id ? 'border-emerald-500 ring-1 ring-emerald-500' : 'hover:border-slate-300'}`}>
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
                      ...(onAmend ? [{ icon: PencilLine, label: 'Amend', onClick: () => onAmend(r) }] : []),
                    ]}
                    menu={[
                      ...(onDuplicate ? [{ icon: FilePlus2, label: 'Duplicate as a new statement', onClick: () => onDuplicate(r) }] : []),
                      ...(r.reference_number && r.verification_code ? [{ icon: Eye, label: 'Verify (reference + code)', onClick: () => onVerify(r) }] : []),
                      ...(onRetract ? [{ icon: Trash2, label: 'Retract from TRACES', danger: true, onClick: () => onRetract(r) }] : []),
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
const errorText = (e) => (typeof e === 'string' ? e : e?.error || e?.msg || 'TRACES did not answer.');
const hintOf = (e) => (typeof e === 'object' ? e?.hint || e?.detail : null);

/** Une DDS renvoyée par TRACES (recherche par référence ou par identifiant) */
const StatementCard = ({ s, onUseForVerify, onCheckId }) => {
  const ref = s.referenceNumber;
  const code = s.verificationCode || s.verificationNumber;
  return (
    <li className={`${card} !p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">{s.internalReferenceNumber || 'Statement'}</p>
            <StatusBadge status={s.status} />
          </div>
          {s.date && <p className="mt-0.5 text-xs text-slate-500">Status since {fmtDate(s.date)}{s.updatedBy ? ` · by ${s.updatedBy}` : ''}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {ref && code && <Button variant="secondary" icon={ShieldCheck} onClick={() => onUseForVerify(ref, code)}>Verify</Button>}
          {s.identifier && onCheckId && <Button variant="secondary" icon={RefreshCw} onClick={() => onCheckId(s.identifier)}>Details</Button>}
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <div className="min-w-0"><dt className="text-xs font-medium text-slate-500">DDS identifier</dt>
          <dd className="flex items-center gap-1 font-mono text-xs text-slate-800"><span className="truncate">{s.identifier || '—'}</span>{s.identifier && <CopyButton value={s.identifier} label="Copy DDS ID" />}</dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Reference number</dt>
          <dd className="flex items-center gap-1 font-mono text-xs text-slate-800">{ref || '—'}{ref && <CopyButton value={ref} label="Copy reference number" />}</dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Verification code</dt>
          <dd className="flex items-center gap-1 font-mono text-xs text-slate-800">{code || '—'}{code && <CopyButton value={code} label="Copy verification code" />}</dd></div>
      </dl>
      {s.rejectionReason && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">Rejected: {s.rejectionReason}</p>}
    </li>
  );
};

/**
 * Une seule recherche : un identifiant DDS (UUID) est reconnu tout seul, le reste est
 * cherché comme référence interne. Un identifiant mal formé n'est jamais envoyé à TRACES.
 * query / kind / result / error viennent de la page (le panneau de droite peut les remplir).
 */
export const LookupView = ({ query, onQuery, kind, onKind, loading, result, error, onSearch, onUseForVerify }) => {
  const [tried, setTried] = useState(false);
  const detected = lookupKind(query);
  const bad = kind === 'dds' && query.trim() && !isDdsId(query);
  const submit = (e) => {
    e.preventDefault(); setTried(true);
    if (!query.trim() || bad) return;
    onSearch(query.trim(), kind);
  };
  const statements = result?.kind === 'ref' ? (result.data?.statements || []) : result?.kind === 'dds' && result.data ? [result.data] : null;

  return (
    <div className="space-y-4">
      <form className={card} onSubmit={submit} noValidate>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><FileSearch aria-hidden="true" size={16} className="text-emerald-700" /> Find a statement in TRACES</h2>
        <p className="mt-1 text-sm text-slate-600">Type your internal reference, or paste a DDS identifier. Pick one of your statements on the right to fill it in.</p>

        <div role="radiogroup" aria-label="Search by" className="mt-4 inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
          {[['ref', Hash, 'Internal reference'], ['dds', Fingerprint, 'DDS identifier']].map(([k, Icon, l]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => onKind(k)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                kind === k ? 'bg-white text-emerald-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
              <Icon aria-hidden="true" size={14} /> {l}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-start gap-3">
          <div className="min-w-[260px] flex-1">
            <label htmlFor="dds-lookup" className="sr-only">{kind === 'dds' ? 'DDS identifier' : 'Internal reference'}</label>
            <div className="relative">
              <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input id="dds-lookup" value={query} autoComplete="off" spellCheck={false}
                onChange={(e) => { onQuery(e.target.value); const k = lookupKind(e.target.value); if (e.target.value.trim()) onKind(k); }}
                aria-invalid={(tried && !query.trim()) || bad || undefined} aria-describedby="dds-lookup-help"
                placeholder={kind === 'dds' ? '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d' : 'e.g. AGY-2026-014'}
                className={`block w-full min-h-[48px] rounded-xl border bg-white pl-10 pr-3.5 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 ${
                  bad || (tried && !query.trim()) ? 'border-red-400' : 'border-slate-300 focus:border-emerald-600'} ${kind === 'dds' ? 'font-mono' : ''}`} />
            </div>
            <p id="dds-lookup-help" className={`mt-1.5 text-xs ${bad || (tried && !query.trim()) ? 'font-medium text-red-700' : 'text-slate-500'}`}>
              {tried && !query.trim() ? 'Type a reference or a DDS identifier.'
                : bad ? 'A DDS identifier has 36 characters (8-4-4-4-12), like 3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d. To search with your own code, choose “Internal reference”.'
                  : query.trim() && detected === 'dds' ? 'Recognised as a DDS identifier.'
                    : kind === 'ref' ? 'Your own reference, as typed when the statement was submitted (exact match).' : 'The 36-character identifier TRACES gave the statement.'}
            </p>
          </div>
          <Button type="submit" icon={loading ? Loader2 : Search} disabled={loading} className="min-h-[48px]">{loading ? 'Searching…' : 'Search'}</Button>
        </div>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <p className="flex items-center gap-2 font-semibold"><XCircle aria-hidden="true" size={16} /> {errorText(error)}</p>
          {hintOf(error) && <p className="mt-1">{hintOf(error)}</p>}
        </div>
      )}
      {statements && (statements.length === 0
        ? <EmptyState icon={FileSearch} title="TRACES has no statement for this search" text="Check the spelling: the internal reference must match exactly." />
        : (
          <section aria-label="Results">
            <p className="mb-2 text-sm font-medium text-slate-700">{statements.length} statement{statements.length > 1 ? 's' : ''} in TRACES</p>
            <ul className="space-y-3">
              {statements.map((st, i) => (
                <StatementCard key={st.identifier || i} s={st} onUseForVerify={onUseForVerify}
                  onCheckId={result.kind === 'ref' ? (id) => { onQuery(id); onKind('dds'); onSearch(id, 'dds'); } : null} />
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
};

/** Colonne de droite pour Search / Verify : où trouver les infos + ses DDS à réutiliser */
export const DdsHelper = ({ view, history, onPick }) => {
  const [q, setQ] = useState('');
  const rows = (history || []).filter((r) => (view === 'verify' ? r.reference_number && r.verification_code : true))
    .filter((r) => !q.trim() || [r.internal_reference_number, r.dds_identifier, r.reference_number].some((v) => String(v || '').toLowerCase().includes(q.trim().toLowerCase())));
  const guide = view === 'verify'
    ? [['Your own statements', 'TRACES gives the reference number and the verification code once it accepts a statement. They are listed below and in My statements (use “Check in TRACES” if they are missing).'],
      ['A supplier\'s statement', 'Ask your supplier: both codes are on their DDS document and in their TRACES account.'],
      ['On the DDS PDF', 'Printed at the top of every statement downloaded from TRACES.']]
    : [['Internal reference', 'The code you typed in step 1 of the statement (e.g. a container or contract number).'],
      ['DDS identifier', 'The 36-character code TRACES returns after a submission. Copy it from My statements or from the submission result.']];
  return (
    <div className="space-y-4">
      <CollapsibleCard id={`${view}-guide`} icon={CircleHelp} title={`Where to find ${view === 'verify' ? 'these codes' : 'what to type'}`}>
        <dl className="space-y-2 text-sm">
          {guide.map(([t, d]) => <div key={t}><dt className="font-medium text-slate-800">{t}</dt><dd className="text-slate-600">{d}</dd></div>)}
        </dl>
      </CollapsibleCard>
      <CollapsibleCard id={`${view}-mine`} icon={FileSearch} title={view === 'verify' ? 'Use one of your statements' : 'Search one of your statements'}
        badge={history && <span className="rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-700 tabular-nums">{rows.length}</span>}>
        <input aria-label="Filter your statements" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…"
          className="mt-2 block w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30" />
        {history === null ? <p className="mt-3 text-sm text-slate-500">Loading…</p>
          : rows.length === 0 ? <p className="mt-3 text-sm text-slate-500">{view === 'verify' ? 'None of your statements has its codes yet.' : 'No statement yet.'}</p>
            : (
              <ul className="nk-scroll mt-2 max-h-[calc(100vh-26rem)] divide-y divide-slate-100 overflow-y-auto">
                {rows.map((r) => (
                  <li key={r.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-medium text-slate-900">{r.internal_reference_number}</p>
                      <StatusBadge status={r.status} />
                    </div>
                    {view === 'verify' ? (
                      <button type="button" onClick={() => onPick({ reference: r.reference_number, code: r.verification_code })}
                        className="mt-1.5 inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100">
                        Use <span className="font-mono">{r.reference_number} · {r.verification_code}</span>
                      </button>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => onPick({ query: r.internal_reference_number, kind: 'ref' })}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                          <Hash aria-hidden="true" size={12} /> By reference
                        </button>
                        {r.dds_identifier && (
                          <button type="button" onClick={() => onPick({ query: r.dds_identifier, kind: 'dds' })}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                            <Fingerprint aria-hidden="true" size={12} /> By DDS ID
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
      </CollapsibleCard>
    </div>
  );
};

/** Aide de l'étape en cours (sous le résumé de la nouvelle DDS) */
export const StepHelp = ({ step }) => {
  const h = STEP_HELP[step];
  if (!h) return null;
  return (
    <CollapsibleCard id="step-help" tone="sky" icon={CircleHelp} title={h.title}>
      <ul className="list-disc space-y-1.5 pl-5 text-sm text-sky-950/90">{h.points.map((p) => <li key={p}>{p}</li>)}</ul>
    </CollapsibleCard>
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
      <form className={card} noValidate onSubmit={(e) => { e.preventDefault(); if (dds.trim() && !isDdsId(dds)) return; onCheck(dds.trim()); }}>
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Globe2 aria-hidden="true" size={16} className="text-emerald-700" /> TRACES connection</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">The web-service account used to talk to TRACES. Add a DDS identifier to check which operator TRACES attached it to.</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[260px] flex-1"><InputField label="DDS identifier (optional)" name="identity-dds" value={dds} onChange={(e) => setDds(e.target.value)}
            hint={dds.trim() && !isDdsId(dds) ? 'Not a DDS identifier: 36 characters, like 3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d.' : undefined} hintTone="warn" /></div>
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
          {data.match.name_matches == null && Object.values(data.match.identifiers || {}).every((v) => v == null) && (
            <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              TRACES did not return the operator for this statement, so nothing can be compared. This is normal for statements TRACES has already accepted.
            </p>
          )}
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
const ListIcon = Layers;

/** Panneau de droite de l'historique : tout ce qu'on sait d'une DDS, avec ses actions */
export const StatementDetails = ({ row, response, onClearResponse, busy, onCheck, onAmend, onDuplicate, onVerify, onRetract }) => {
  let producers = [];
  try { producers = JSON.parse(row?.producers_json || '[]') || []; } catch { producers = []; }
  const responseCard = response && (
    <CollapsibleCard id="response" icon={FileSearch} title="TRACES response"
      actions={<button type="button" onClick={onClearResponse} aria-label="Close the response"
        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><XCircle aria-hidden="true" size={16} /></button>}>
      <div className="text-sm"><SoapResponseDisplay data={response} /></div>
    </CollapsibleCard>
  );
  if (!row) {
    return (
      <div className="space-y-4">
        {responseCard}
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          <FileSearch aria-hidden="true" size={22} className="mx-auto mb-2 text-slate-400" />
          Click a statement to see everything about it here: codes for your buyer, goods, producers and actions.
        </div>
      </div>
    );
  }
  const Item = ({ k, v, mono, copy }) => (
    <div className="min-w-0"><dt className="text-xs font-medium text-slate-500">{k}</dt>
      <dd className={`flex items-center gap-1 text-sm text-slate-900 ${mono ? 'font-mono text-xs' : ''}`}>
        <span className="min-w-0 break-all">{v || <span className="font-sans text-slate-400">—</span>}</span>{copy && v && <CopyButton value={v} label={`Copy ${k}`} />}
      </dd></div>
  );
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-base font-semibold text-slate-900">{row.internal_reference_number}</p><StatusBadge status={row.status} />
          {busy && <Loader2 aria-label="Working" size={14} className="animate-spin text-emerald-700" />}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" icon={RefreshCw} onClick={() => onCheck(row)} disabled={busy}>Check in TRACES</Button>
          {onAmend && <Button variant="secondary" icon={PencilLine} onClick={() => onAmend(row)}>Amend</Button>}
          {onDuplicate && <Button variant="secondary" icon={FilePlus2} onClick={() => onDuplicate(row)}>Duplicate</Button>}
          {row.reference_number && row.verification_code && <Button variant="secondary" icon={Eye} onClick={() => onVerify(row)}>Verify</Button>}
          {onRetract && <Button variant="secondary" icon={Trash2} onClick={() => onRetract(row)} className="!text-red-700">Retract</Button>}
        </div>
      </div>
      {responseCard}
      <CollapsibleCard id="details-codes" icon={ShieldCheck} title="Codes for your buyer">
        <p className="mb-2 text-xs text-slate-600">Give the reference number and verification code to your buyer: they need them for their own statement and for customs.</p>
        <dl className="space-y-2">
          <Item k="Reference number" v={row.reference_number} mono copy />
          <Item k="Verification code" v={row.verification_code} mono copy />
          <Item k="DDS identifier" v={row.dds_identifier} mono copy />
        </dl>
        {!row.reference_number && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Not received yet — use “Check in TRACES” above.</p>}
      </CollapsibleCard>
      <CollapsibleCard id="details-goods" icon={Layers} title="Goods">
        <dl className="grid grid-cols-2 gap-2">
          <div className="col-span-2"><Item k="Description" v={row.description_of_goods} /></div>
          <Item k="HS code" v={hsDigits(row.hs_heading)} mono />
          <Item k="Net weight" v={row.net_weight ? `${Number(row.net_weight).toLocaleString()} kg` : ''} />
          {row.supplementary_unit && <Item k="Supplementary unit" v={`${row.supplementary_unit} ${row.supplementary_unit_qualifier || ''}`} />}
          <Item k="Activity" v={row.activity_type && `${row.activity_type} · ${row.country_of_activity || '—'}`} />
          {(row.scientific_name || row.common_name) && <div className="col-span-2"><Item k="Species" v={[row.scientific_name, row.common_name && `(${row.common_name})`].filter(Boolean).join(' ')} /></div>}
        </dl>
      </CollapsibleCard>
      <CollapsibleCard id="details-producers" icon={MapPin} title="Producers"
        badge={<span className="rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-700 tabular-nums">{producers.length}</span>}>
        {producers.length === 0 ? <p className="text-sm text-slate-500">No producer saved for this statement.</p> : (
          <ul className="nk-scroll max-h-48 divide-y divide-slate-100 overflow-y-auto text-sm">
            {producers.map((p, i) => (
              <li key={p.farm_id || i} className="flex items-center justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate text-slate-900">{p.name || '—'} {p.farm_id && <span className="font-mono text-xs text-slate-500">{p.farm_id}</span>}</span>
                <span className="shrink-0 text-xs text-slate-600">{p.country}</span>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleCard>
      <CollapsibleCard id="details-dates" icon={History} title="Dates" defaultOpen={false}>
        <dl className="grid grid-cols-2 gap-2">
          <Item k="Submitted" v={fmtDate(row.created_at)} />
          <Item k="Status date" v={fmtDate(row.status_date)} />
          <Item k="Last change" v={fmtDate(row.updated_at)} />
          <Item k="Geolocation" v={row.geo_location_confidential ? 'Confidential' : 'Visible downstream'} />
        </dl>
      </CollapsibleCard>
    </div>
  );
};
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
        <CollapsibleCard id="response" icon={FileSearch} title="TRACES response"
          actions={<>
            {response.ddsIdentifier && <Button variant="secondary" onClick={onOpenHistory}>Open history</Button>}
            <button type="button" onClick={onClearResponse} aria-label="Close the response"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"><XCircle aria-hidden="true" size={16} /></button>
          </>}>
          {response.ddsIdentifier && (
            <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-900"><CheckCircle2 aria-hidden="true" size={16} /> {amendId ? 'Statement amended' : 'Statement submitted'}</p>
              <p className="mt-1 flex items-center gap-1 font-mono text-xs text-emerald-900">{response.ddsIdentifier}<CopyButton value={response.ddsIdentifier} label="Copy DDS ID" /></p>
              <p className="mt-1 text-xs text-emerald-800">TRACES gives the reference number and verification code once it has processed it — use “Check in TRACES” in the history.</p>
            </div>
          )}
          <div className="text-sm"><SoapResponseDisplay data={response} referenceNumber={verifyRef} verificationCode={verifyCode} showPreview={showPreview} /></div>
        </CollapsibleCard>
      )}
      <CollapsibleCard id="summary" icon={ListIcon} title="This statement"
        badge={amendId && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">Amending</span>}>
        <div className="divide-y divide-slate-100">
          <Row icon={Hash} label="Internal reference" value={form.internalReferenceNumber} />
          <Row icon={Globe2} label="Activity · country" value={form.activityType && `${form.activityType} · ${form.countryOfActivity || '—'}${form.borderCrossCountry ? ` (enters via ${form.borderCrossCountry})` : ''}`} />
          <Row icon={Layers} label="Goods · HS code" value={form.descriptionOfGoods && `${form.descriptionOfGoods} · ${hsDigits(form.hsHeading) || hsBase || '—'}`} />
          <Row icon={Scale} label="Net weight" value={Number(form.goodsMeasure.netWeight) > 0 ? `${Number(form.goodsMeasure.netWeight).toLocaleString()} kg` : ''} />
          <Row icon={MapPin} label="Producers · plots" ok={producers > 0 && plots > 0}
            value={producers ? `${producers} producer${producers > 1 ? 's' : ''} · ${plots} plot${plots === 1 ? '' : 's'}${mode === 'lot' && counts.points ? ` (${counts.points} as points)` : ''}` : ''} />
        </div>
        {form.geoLocationConfidential && <p className="mt-2 text-xs text-slate-600">Geolocation marked confidential.</p>}
      </CollapsibleCard>
    </div>
  );
};

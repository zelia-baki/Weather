// Page DDS (EUDR — déclarations de diligence raisonnée envoyées à TRACES).
// Même disposition que Digital Trace (StampWorkspace réutilisé) :
//   gauche  : nouvelle DDS (étapes), historique, recherche TRACES, vérification, connexion (admin)
//   milieu  : l'étape ou l'outil choisi
//   droite  : résumé de la DDS en cours + dernière réponse de TRACES
// Toutes les opérations du backend /api/eudr sont accessibles : validate (sans envoi), submit,
// amend, retract, info par référence interne / identifiant DDS / référence + code, identity-check.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { jwtDecode } from 'jwt-decode';
import { canDo } from '../Users/permissionsConfig';
import {
  FileText, FilePlus2, History, Search, ShieldCheck, Globe2, Send, RefreshCw, Upload, X, Plus,
  Loader2, AlertTriangle, CheckCircle2, Layers, MapPin, PencilLine, Lock, ListChecks, FileJson,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { SendPaymentModal } from '../Payment/SendPaymentModal';
import FarmSelect, { farmLabel } from '../common/FarmSelect';
import StampWorkspace, { StampFormCard } from '../Qr/Component/StampWorkspace';
import FormNavigation from '../Qr/Component/FormNavigation';
import InputField from '../Qr/Component/InputField';
import SelectField from '../Qr/Component/SelectField';
import { Button } from '../ui/nk';
import {
  DEFAULT_ACTIVITY_TYPES, EU_COUNTRIES, QUALIFIERS, OPERATOR, EMPTY_FORM, hsDigits, hsOptions,
  supplementaryRule, SUPPLEMENTARY_HINT, parseGeojson, plotCounts, missingByStep, formFromHistory,
} from './dds/ddsRules';
import { HistoryView, LookupView, VerifyView, ConnectionView, DdsSummary, DdsHelper, StepHelp, StatementDetails } from './dds/ddsViews';

const STEP_NAMES = ['Statement', 'Goods', 'Producers & plots', 'Review & submit'];
const isAdminToken = () => {
  try { return Boolean(jwtDecode(localStorage.getItem('token') || '')?.sub?.is_admin); } catch { return false; }
};
const errorOf = (err) => err.response?.data || err.message;
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

const EUDRManager = () => {
  const [params, setParams] = useSearchParams();
  const [isAdmin] = useState(isAdminToken);
  // Droits détaillés du module DDS (réglés dans Users) ; le serveur les vérifie aussi
  const [allow] = useState(() => ({
    view: canDo('eudr_dds.view'), submit: canDo('eudr_dds.submit'),
    amend: canDo('eudr_dds.amend'), retract: canDo('eudr_dds.retract'),
  }));
  const VIEWS = [
    ...(allow.submit || allow.amend ? ['new'] : []),
    ...(allow.view ? ['history', 'lookup'] : []),
    'verify', ...(isAdmin ? ['connection'] : []),
  ];
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : VIEWS[0];
  const setView = (v) => setParams(v === VIEWS[0] ? {} : { view: v }, { replace: true });

  // ── Formulaire ────────────────────────────────────────────────────────────
  const [form, setForm] = useState(EMPTY_FORM);
  const [step, setStep] = useState(0);
  const [hsBase, setHsBase] = useState('');
  const [mode, setMode] = useState('lot');            // 'lot' (fermes) | 'geojson' (un producteur + fichier)
  const [geojsonText, setGeojsonText] = useState('');
  const [amendId, setAmendId] = useState('');          // DDS en cours de modification
  const [check, setCheck] = useState(null);            // résultat de /validate
  // Lot de fermes
  const [lotFarms, setLotFarms] = useState([]);
  const [lotGroup, setLotGroup] = useState('');
  const [lotProducers, setLotProducers] = useState(null);
  const [lotInfo, setLotInfo] = useState(null);
  const [lotError, setLotError] = useState('');
  // Données de référence
  const [countries, setCountries] = useState([]);
  const [hscodes, setHscodes] = useState([]);
  const [groups, setGroups] = useState([]);
  const [activityTypes, setActivityTypes] = useState(DEFAULT_ACTIVITY_TYPES);
  const [refMaxLength, setRefMaxLength] = useState(50);
  // Réponses TRACES, historique, outils
  const [loading, setLoading] = useState('');
  const [response, setResponse] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [identity, setIdentity] = useState(null);
  // Recherche TRACES (au milieu) — le panneau de droite peut remplir la recherche
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupKindSel, setLookupKindSel] = useState('ref');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);   // DDS choisie dans l'historique
  const [sentId, setSentId] = useState('');             // DDS envoyée depuis ce formulaire (empêche un 2e envoi)

  useEffect(() => {
    axiosInstance.get('/api/pays/').then((r) => setCountries(r.data.pays || [])).catch(() => {});
    axiosInstance.get('/api/hscode/').then((r) => setHscodes(r.data.hscodes || [])).catch(() => {});
    axiosInstance.get('/api/farmergroup/').then((r) => setGroups(Array.isArray(r.data) ? r.data : r.data?.farmergroups || [])).catch(() => {});
    axiosInstance.get('/api/eudr/config').then((r) => {
      if (r.data?.activityTypes?.length) setActivityTypes(r.data.activityTypes);
      if (r.data?.internalReferenceMaxLength) setRefMaxLength(r.data.internalReferenceMaxLength);
    }).catch(() => {});
  }, []);

  const loadHistory = useCallback(() => {
    if (!allow.view) { setHistory([]); return Promise.resolve(); }
    setHistoryError('');
    return axiosInstance.get('/api/eudr/')
      .then((r) => setHistory(r.data?.statements || []))
      .catch((e) => { setHistory([]); setHistoryError(`Could not load the statements (${e.response?.status || 'network'}).`); });
  }, [allow.view]);
  useEffect(() => { loadHistory(); }, [loadHistory]);

  // ── Champs ────────────────────────────────────────────────────────────────
  const onChange = (e) => {
    const { name, value } = e.target;
    setCheck(null);
    if (name.startsWith('producers.')) {
      const k = name.split('.')[1];
      setForm((p) => ({ ...p, producers: [{ ...p.producers[0], [k]: value }] }));
    } else if (name.includes('.')) {
      const [a, b] = name.split('.');
      setForm((p) => ({ ...p, [a]: { ...p[a], [b]: value } }));
    } else setForm((p) => ({ ...p, [name]: value }));
  };

  const selectedHs = hscodes.find((h) => h.code === hsBase);
  const hsChoices = hsOptions(selectedHs);
  const suppRule = supplementaryRule(form.hsHeading || hsBase);
  const onHsBase = (e) => {
    const code = e.target.value;
    setHsBase(code); setCheck(null);
    const opts = hsOptions(hscodes.find((h) => h.code === code));
    setForm((p) => ({ ...p, hsHeading: opts.length ? opts[0].code : '' }));
  };
  // Unité supplémentaire alignée sur le code HS
  useEffect(() => {
    setForm((p) => {
      const g = p.goodsMeasure;
      const next = suppRule === 'none' ? { ...g, supplementaryUnit: '', supplementaryUnitQualifier: '' }
        : suppRule ? { ...g, supplementaryUnitQualifier: suppRule } : g;
      return next.supplementaryUnit === g.supplementaryUnit && next.supplementaryUnitQualifier === g.supplementaryUnitQualifier ? p : { ...p, goodsMeasure: next };
    });
  }, [suppRule]);
  // Code HS d'une DDS rechargée → position de l'Annexe I correspondante
  useEffect(() => {
    if (hsBase || !form.hsHeading || !hscodes.length) return;
    const h = hscodes.find((x) => hsOptions(x).some((o) => o.code === form.hsHeading));
    if (h) setHsBase(h.code);
  }, [form.hsHeading, hscodes, hsBase]);

  // ── Lot de fermes ─────────────────────────────────────────────────────────
  const loadLot = async (farms = lotFarms, group = lotGroup) => {
    if (!farms.length && !group) { setLotError('Add farms or choose a farmer group.'); return; }
    setLoading('lot'); setLotError(''); setCheck(null);
    try {
      const { data } = await axiosInstance.post('/api/eudr/farms-geojson', { farm_ids: farms.map((f) => f.id), farmergroup_id: group || undefined });
      const producers = data.producers || [];
      setLotInfo(data);
      setLotProducers(producers.length ? producers : null);
      if (!producers.length) setLotError('None of these farms has a polygon or a valid location.');
    } catch (err) {
      setLotError(err.response?.data?.error || err.message);
    } finally { setLoading(''); }
  };
  const clearLot = () => { setLotFarms([]); setLotGroup(''); setLotProducers(null); setLotInfo(null); setLotError(''); setCheck(null); };

  const geo = parseGeojson(geojsonText);
  const importGeojson = (file) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = (ev) => { try { setGeojsonText(JSON.stringify(JSON.parse(ev.target.result), null, 2)); } catch { setGeojsonText(String(ev.target.result)); } setCheck(null); };
    r.readAsText(file);
  };

  // ── Charge utile envoyée au backend ───────────────────────────────────────
  const payload = () => {
    if (mode === 'lot' && lotProducers) {
      return {
        statement: { ...form, operator: OPERATOR, producers: lotProducers.map((p) => ({ country: form.producers[0].country, name: p.name, farm_id: p.farm_id, geojson: p.geojson })) },
        geojson: { type: 'FeatureCollection', features: lotProducers.flatMap((p) => p.geojson.features) },
      };
    }
    return { statement: { ...form, operator: OPERATOR }, geojson: geo.value };
  };

  const missing = missingByStep(form, { hsBase, lotProducers, mode, geojsonText });
  const allMissing = missing.flat();
  const stepValid = step < 3 ? missing[step].length === 0 : allMissing.length === 0;

  // ── TRACES ────────────────────────────────────────────────────────────────
  const run = async (key, fn, { preview = false } = {}) => {
    setLoading(key); setShowPreview(preview);
    try { const r = await fn(); setResponse(r.data); return r.data; }
    catch (err) { setResponse({ error: errorOf(err) }); return null; }
    finally { setLoading(''); }
  };

  const validateWithTraces = async () => {
    setLoading('validate');
    try { const { data } = await axiosInstance.post('/api/eudr/validate', payload()); setCheck(data); }
    catch (err) { setCheck({ valid: false, errors: [String(err.response?.data?.error || err.message)] }); }
    finally { setLoading(''); }
  };

  // Confirmation (avant que le bouton passe en « Submitting… »)
  const confirmSubmit = async () => {
    const amending = !!amendId;
    const ok = await Swal.fire({
      icon: 'warning',
      title: amending ? 'Amend this statement in TRACES?' : 'Submit this statement to TRACES?',
      html: `<p style="text-align:left">This sends a <b>legal Due Diligence Statement</b> to the EU TRACES system (production).</p>
             <ul style="text-align:left;margin-top:8px;font-size:14px">
               <li>Reference: <b>${form.internalReferenceNumber}</b></li>
               <li>HS ${hsDigits(form.hsHeading)} · ${Number(form.goodsMeasure.netWeight).toLocaleString()} kg</li>
               <li>${mode === 'lot' ? `${lotProducers?.length || 0} producers (farms of the lot)` : `Producer: ${form.producers[0].name}`}</li>
               ${amending ? `<li>Replaces DDS <code>${amendId}</code></li>` : ''}
             </ul>`,
      showCancelButton: true, confirmButtonText: amending ? 'Amend in TRACES' : 'Submit to TRACES', cancelButtonText: 'Not yet',
      confirmButtonColor: amending ? '#d97706' : '#047857', focusCancel: true,
    });
    return ok.isConfirmed;
  };
  const submit = async () => {
    if (allMissing.length) return;
    const data = await run(amendId ? 'amend' : 'submit', () => (amendId
      ? axiosInstance.post('/api/eudr/amend', { ...payload(), ddsIdentifier: amendId })
      : axiosInstance.post('/api/eudr/submit', payload())));
    if (data?.ddsIdentifier || data?.status === 200) { setSentId(data.ddsIdentifier || amendId || 'sent'); loadHistory(); }
  };

  // ── Historique : actions ──────────────────────────────────────────────────
  const loadIntoForm = async (row, asAmend) => {
    const { form: f, farms } = formFromHistory(row);
    setForm(asAmend ? f : { ...f, internalReferenceNumber: '' });
    setHsBase(''); setCheck(null); setResponse(null); setGeojsonText('');
    setAmendId(asAmend ? row.dds_identifier : '');
    setSentId('');
    setStep(0); setView('new');
    clearLot();
    if (farms.length) { setMode('lot'); setLotFarms(farms); await loadLot(farms, ''); }
    else setMode('geojson');
  };
  const checkInTraces = async (row) => {
    setSelectedId(row.id);
    setBusyId(row.dds_identifier);
    await run('byDds', () => axiosInstance.get(`/api/eudr/info/by-dds-id/${encodeURIComponent(row.dds_identifier)}`));
    setBusyId(''); loadHistory();
  };
  const retract = async (row) => {
    const ok = await Swal.fire({
      icon: 'warning', title: 'Retract this statement?',
      html: `DDS <code>${row.dds_identifier}</code> (${row.internal_reference_number}) will be withdrawn from TRACES. This cannot be undone, and TRACES refuses it once the statement is used in a customs declaration.`,
      showCancelButton: true, confirmButtonText: 'Retract', cancelButtonText: 'Keep it', confirmButtonColor: '#b91c1c', focusCancel: true,
    });
    if (!ok.isConfirmed) return;
    setBusyId(row.dds_identifier);
    await run('retract', () => axiosInstance.delete(`/api/eudr/retract/${encodeURIComponent(row.dds_identifier)}`));
    setBusyId(''); loadHistory();
  };
  const verifyFromRow = (row) => { setVerifyRef(row.reference_number); setVerifyCode(row.verification_code); setView('verify'); };
  const searchTraces = async (q, kind) => {
    setLoading('lookup'); setLookupError(null); setLookupResult(null);
    try {
      const url = kind === 'dds' ? `/api/eudr/info/by-dds-id/${encodeURIComponent(q)}` : `/api/eudr/info/by-internal-ref/${encodeURIComponent(q)}`;
      const { data } = await axiosInstance.get(url);
      if (data?.error) setLookupError(data); else setLookupResult({ kind, data });
      loadHistory();
    } catch (err) { setLookupError(errorOf(err)); }
    finally { setLoading(''); }
  };

  const newStatement = () => {
    setSentId('');
    setForm(EMPTY_FORM); setHsBase(''); setStep(0); setAmendId(''); setCheck(null); setResponse(null);
    setGeojsonText(''); clearLot(); setMode('lot'); setView('new');
  };

  // ── Disposition ───────────────────────────────────────────────────────────
  // Actions sur un DDS : seulement celles permises (bouton absent sinon)
  const rowActions = {
    onAmend: allow.amend ? (r) => loadIntoForm(r, true) : undefined,
    onDuplicate: allow.submit ? (r) => loadIntoForm(r, false) : undefined,
    onRetract: allow.retract ? retract : undefined,
  };
  const navItems = [
    ...(VIEWS.includes('new') ? [{ key: 'new', label: amendId ? 'Amend statement' : 'New statement', Icon: amendId ? PencilLine : FilePlus2, onClick: () => setView('new') }] : []),
    ...(allow.view ? [
      { key: 'history', label: 'My statements', Icon: History, onClick: () => setView('history'), badge: history?.length ?? undefined },
      { key: 'lookup', label: 'Search TRACES', Icon: Search, onClick: () => setView('lookup') },
    ] : []),
    { key: 'verify', label: 'Verify a statement', Icon: ShieldCheck, onClick: () => setView('verify') },
    ...(isAdmin ? [{ key: 'connection', label: 'TRACES connection', Icon: Globe2, onClick: () => setView('connection') }] : []),
  ];
  const titles = { new: amendId ? 'Amend a statement' : 'New due diligence statement', history: 'My statements', lookup: 'Search TRACES', verify: 'Verify a statement', connection: 'TRACES connection' };

  const counts = plotCounts(lotProducers || []);
  const stepTitle = ['Statement', 'Goods', 'Producers and plots', 'Review and submit'][step];

  return (
    <>
      <StampWorkspace type={view} title={titles[view]} eyebrow="EUDR · DDS" icon={FileText}
        navTitle="Due diligence" navIcon={ListChecks} navItems={navItems} storageKey="nk_dds" previewTitle={view === 'lookup' || view === 'verify' ? 'Help' : view === 'history' ? 'Details' : 'Summary'}
        subtitle={view === 'new' ? `Step ${step + 1} of 4 · ${STEP_NAMES[step]}${amendId ? ` · amending ${amendId.slice(0, 8)}…` : ''}` : 'EU Regulation 2023/1115 — statements in TRACES'}
        stepNames={view === 'new' ? STEP_NAMES : []} currentStep={step} onStep={setStep} hasReceipt={!!response}
        panelExtra={view === 'new' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <Button variant="secondary" icon={X} className="w-full" onClick={newStatement}>Start over</Button>
          </div>
        )}
        preview={view === 'history' ? (
          <StatementDetails row={(history || []).find((r) => r.id === selectedId)} response={response} onClearResponse={() => setResponse(null)}
            busy={!!busyId} onCheck={checkInTraces} {...rowActions} onVerify={verifyFromRow} />
        ) : view === 'lookup' || view === 'verify' ? (
          <DdsHelper view={view} history={history} onPick={(p) => {
            if (view === 'verify') { setVerifyRef(p.reference); setVerifyCode(p.code); }
            else { setLookupQuery(p.query); setLookupKindSel(p.kind); searchTraces(p.query, p.kind); }
          }} />
        ) : (
          <>
          <DdsSummary form={form} hsBase={hsBase} mode={mode} lotProducers={lotProducers} geojsonFeatures={geo.features}
            amendId={amendId} response={response} verifyRef={verifyRef} verifyCode={verifyCode} showPreview={showPreview}
            onClearResponse={() => setResponse(null)} onOpenHistory={() => setView('history')} />
          {view === 'new' && <div className="mt-4"><StepHelp step={step} /></div>}
          </>
        )}>

        {view === 'history' && (
          <HistoryView rows={history} loading={history === null} error={historyError} busyId={busyId} onRefreshList={loadHistory}
            onCheck={checkInTraces} {...rowActions} onVerify={verifyFromRow} selectedId={selectedId} onSelect={(r) => setSelectedId(r.id)} />
        )}
        {view === 'lookup' && (
          <LookupView query={lookupQuery} onQuery={setLookupQuery} kind={lookupKindSel} onKind={setLookupKindSel}
            loading={loading === 'lookup'} result={lookupResult} error={lookupError} onSearch={searchTraces}
            onUseForVerify={(ref, code) => { setVerifyRef(ref); setVerifyCode(code); setView('verify'); }} />
        )}
        {view === 'verify' && (
          <VerifyView reference={verifyRef} code={verifyCode} onReference={setVerifyRef} onCode={setVerifyCode} loading={loading}
            onVerify={() => setPayOpen(true)} />
        )}
        {view === 'connection' && isAdmin && (
          <ConnectionView data={identity} loading={loading} onCheck={async (dds) => {
            setLoading('identity');
            try { const { data } = await axiosInstance.get('/api/eudr/identity-check', { params: dds ? { dds_id: dds } : {} }); setIdentity(data); }
            catch (err) { setIdentity({ error: errorOf(err) }); }
            finally { setLoading(''); }
          }} />
        )}

        {view === 'new' && !allow.submit && !amendId && (
          <div role="status" className={`${card} text-sm text-slate-700`}>
            <p className="font-semibold text-slate-900">Your account can amend statements, not submit new ones.</p>
            <p className="mt-1">Open a statement in My statements and choose Amend.</p>
            {allow.view && <Button variant="secondary" icon={History} className="mt-3" onClick={() => setView('history')}>Open My statements</Button>}
          </div>
        )}

        {view === 'new' && (allow.submit || amendId) && (
          <StampFormCard eyebrow={`Step ${step + 1} of 4`} title={stepTitle}>
            {amendId && (
              <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <PencilLine aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-amber-600" />
                <p>You are amending DDS <span className="font-mono text-xs">{amendId}</span>. Submitting replaces its content in TRACES.
                  {mode === 'geojson' && !geojsonText && ' Its plots are not stored here: import its GeoJSON again in step 3.'}
                  <button type="button" onClick={newStatement} className="ml-1 font-semibold underline underline-offset-2">Start a new one instead</button></p>
              </div>
            )}

            {/* Étape 1 — la déclaration */}
            {step === 0 && (
              <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
                <InputField label="Internal reference" name="internalReferenceNumber" value={form.internalReferenceNumber} onChange={onChange} required
                  placeholder="e.g. AGY-2026-014" hint={`Your own reference, ${refMaxLength} characters max. Used to find the statement later.`} />
                <SelectField label="Activity type" name="activityType" value={form.activityType} onChange={onChange} required
                  options={activityTypes.map((t) => ({ value: t, label: t.charAt(0) + t.slice(1).toLowerCase() }))}
                  hint={activityTypes.length === 1 ? 'The only activity your TRACES account allows.' : undefined} />
                <SelectField label="Country of activity" name="countryOfActivity" value={form.countryOfActivity} onChange={onChange} required
                  options={EU_COUNTRIES.map((c) => ({ value: c, label: c }))} hint="EU country where the goods are placed on the market." />
                <SelectField label="Border cross country" name="borderCrossCountry" value={form.borderCrossCountry} onChange={onChange}
                  options={EU_COUNTRIES.map((c) => ({ value: c, label: c }))} hint="EU country where the goods enter, if different." />
                <div className="md:col-span-2">
                  <InputField label="Comment" name="comment" value={form.comment} onChange={onChange} placeholder="Optional — visible to the competent authorities" />
                </div>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 md:col-span-2">
                  <input type="checkbox" checked={form.geoLocationConfidential}
                    onChange={() => setForm((p) => ({ ...p, geoLocationConfidential: !p.geoLocationConfidential }))}
                    className="mt-0.5 h-5 w-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600" />
                  <span><span className="block text-sm font-medium text-slate-900">Keep the geolocation confidential</span>
                    <span className="text-xs text-slate-600">Downstream operators will not see the plots of this statement.</span></span>
                </label>
              </div>
            )}

            {/* Étape 2 — marchandises */}
            {step === 1 && (
              <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
                <InputField label="Description of goods" name="descriptionOfGoods" value={form.descriptionOfGoods} onChange={onChange} required placeholder="e.g. Green Robusta coffee beans" />
                <SelectField label="HS heading" name="hsBase" value={hsBase} onChange={onHsBase} required
                  options={hscodes.map((h) => ({ value: h.code, label: `${h.code} — ${h.description}` }))} placeholder="Choose the HS heading (Annex I)" />
                {hsBase && hsChoices.length > 1 && (
                  <SelectField label="HS code to declare" name="hsHeading" value={form.hsHeading} onChange={onChange} required
                    options={hsChoices.map((o) => ({ value: o.code, label: `${o.code} — ${o.label}` }))} hint="Only codes accepted by TRACES are listed." />
                )}
                {hsBase && hsChoices.length === 0 && (
                  <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 md:col-span-2">
                    <AlertTriangle aria-hidden="true" size={16} className="mt-0.5 shrink-0" /> HS code {hsBase} is not accepted by TRACES. Choose another heading.
                  </p>
                )}
                <InputField label="Net weight (kg)" name="goodsMeasure.netWeight" type="number" value={form.goodsMeasure.netWeight} onChange={onChange} required placeholder="0.00"
                  hint="Total of the whole lot." />
                {suppRule === 'none' ? (
                  <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600 md:col-span-2">
                    <Lock aria-hidden="true" size={14} className="mt-0.5 shrink-0" /> No supplementary unit for this HS code — only the net weight is declared.
                  </div>
                ) : (
                  <>
                    <InputField label={`Supplementary unit${suppRule ? ` (${suppRule})` : ''}`} name="goodsMeasure.supplementaryUnit" type="number"
                      value={form.goodsMeasure.supplementaryUnit} onChange={onChange} required={!!suppRule} placeholder="0" hint={SUPPLEMENTARY_HINT[suppRule]} />
                    {suppRule
                      ? <InputField label="Unit qualifier" name="goodsMeasure.supplementaryUnitQualifier" value={suppRule} readOnly hint="Imposed by the EU Combined Nomenclature." />
                      : <SelectField label="Unit qualifier" name="goodsMeasure.supplementaryUnitQualifier" value={form.goodsMeasure.supplementaryUnitQualifier} onChange={onChange}
                          options={QUALIFIERS.map((q) => ({ value: q, label: q }))} hint="Required only with a supplementary unit." />}
                  </>
                )}
                <InputField label="Scientific name" name="speciesInfo.scientificName" value={form.speciesInfo.scientificName} onChange={onChange} placeholder="e.g. Coffea canephora" />
                <InputField label="Common name" name="speciesInfo.commonName" value={form.speciesInfo.commonName} onChange={onChange} placeholder="e.g. Robusta coffee" />
              </div>
            )}

            {/* Étape 3 — producteurs et parcelles */}
            {step === 2 && (
              <div className="space-y-5">
                <SelectField label="Producer country" name="producers.country" value={form.producers[0].country} onChange={onChange} required
                  options={countries.map((c) => ({ value: c.alpha2, label: c.nom_en_gb }))} placeholder="Choose the country of production" />

                <div role="radiogroup" aria-label="Where do the plots come from?" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[['lot', Layers, 'Farms of a lot', 'A container from several farmers: one producer per farm, each with its own plots.'],
                    ['geojson', FileJson, 'One producer + GeoJSON', 'Paste or import the plots of a single producer.']].map(([k, Icon, t, d]) => (
                    <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => { setMode(k); setCheck(null); }}
                      className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        mode === k ? 'border-emerald-600 bg-emerald-50/60 ring-1 ring-emerald-600' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                      <Icon aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-emerald-700" />
                      <span><span className="block text-sm font-semibold text-slate-900">{t}</span><span className="text-xs text-slate-600">{d}</span></span>
                    </button>
                  ))}
                </div>

                {mode === 'lot' ? (
                  <section aria-label="Farms of the lot" className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                    <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
                      <div>
                        <label htmlFor="dds-add-farm" className="mb-1.5 block text-sm font-medium text-slate-800">Add a farm</label>
                        <FarmSelect key={lotFarms.length} id="dds-add-farm" value="" onChange={(_e, farm) => { if (farm) { setLotFarms((l) => (l.some((f) => f.id === farm.id) ? l : [...l, farm])); setLotProducers(null); } }}
                          inputClassName="block w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-16 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30" />
                        <p className="mt-1.5 text-xs text-slate-500">Search by farmer name, farm ID or NIN.</p>
                      </div>
                      <SelectField label="Or every farm of a cooperative" name="dds-lot-group" value={lotGroup}
                        onChange={(e) => { setLotGroup(e.target.value); setLotProducers(null); }}
                        options={groups.map((g) => ({ value: g.id, label: g.name }))} placeholder="No cooperative" />
                    </div>
                    {lotFarms.length > 0 && (
                      <ul aria-label="Farms added" className="flex flex-wrap gap-2">
                        {lotFarms.map((f) => (
                          <li key={f.id} className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white py-1 pl-3 pr-1 text-xs font-medium text-emerald-900">
                            {farmLabel(f)}
                            <button type="button" aria-label={`Remove ${f.name || f.id}`} onClick={() => { setLotFarms((l) => l.filter((x) => x.id !== f.id)); setLotProducers(null); }}
                              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-emerald-50"><X aria-hidden="true" size={12} /></button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button icon={loading === 'lot' ? Loader2 : Plus} onClick={() => loadLot()} disabled={loading === 'lot' || (!lotFarms.length && !lotGroup)}>
                        {loading === 'lot' ? 'Loading plots…' : lotProducers ? 'Reload the plots' : 'Load the plots'}
                      </Button>
                      {(lotFarms.length > 0 || lotGroup || lotProducers) && <Button variant="secondary" icon={X} onClick={clearLot}>Clear the lot</Button>}
                    </div>
                    {lotError && <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-red-700"><AlertTriangle aria-hidden="true" size={14} /> {lotError}</p>}
                    {lotProducers && (
                      <div className="rounded-xl border border-emerald-200 bg-white">
                        <p className="flex items-center gap-2 border-b border-emerald-100 px-4 py-2.5 text-sm font-semibold text-emerald-900">
                          <CheckCircle2 aria-hidden="true" size={16} /> {lotProducers.length} producers · {counts.polygons} polygons · {counts.points} points
                        </p>
                        {counts.points > 0 && <p className="px-4 pt-2 text-xs text-slate-600">Farms without a drawn polygon are sent as their centre point (accepted up to 4 ha).</p>}
                        <ul className="nk-scroll max-h-56 divide-y divide-slate-100 overflow-y-auto px-4 text-sm">
                          {lotProducers.map((p) => {
                            const poly = (p.geojson?.features || []).some((f) => String(f.geometry?.type).includes('Polygon'));
                            return (
                              <li key={p.farm_id || p.name} className="flex items-center justify-between gap-3 py-2">
                                <span className="min-w-0 truncate text-slate-900">{p.name} <span className="font-mono text-xs text-slate-500">{p.farm_id}</span></span>
                                <span className={`inline-flex shrink-0 items-center gap-1 text-xs ${poly ? 'text-emerald-700' : 'text-amber-700'}`}>
                                  <MapPin aria-hidden="true" size={12} /> {poly ? 'Polygon' : 'Point'}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                    {lotInfo?.skipped?.length > 0 && (
                      <p className="flex items-start gap-1.5 text-xs text-amber-800"><AlertTriangle aria-hidden="true" size={13} className="mt-0.5 shrink-0" />
                        Not included: {lotInfo.skipped.map((s) => `${s.name || s.farm_id} (${s.reason})`).join(', ')}</p>
                    )}
                  </section>
                ) : (
                  <section aria-label="One producer and its plots" className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                    <InputField label="Producer name" name="producers.name" value={form.producers[0].name} onChange={onChange} required placeholder="Producer or company name" />
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label htmlFor="dds-geojson" className="text-sm font-medium text-slate-800">Plots (GeoJSON) <span aria-hidden="true" className="text-red-600">*</span></label>
                        <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 focus-within:ring-2 focus-within:ring-emerald-600">
                          <Upload aria-hidden="true" size={14} /> Import a file
                          <input type="file" accept=".json,.geojson" className="sr-only" onChange={(e) => importGeojson(e.target.files[0])} />
                        </label>
                      </div>
                      <textarea id="dds-geojson" rows={8} value={geojsonText} required onChange={(e) => { setGeojsonText(e.target.value); setCheck(null); }}
                        aria-invalid={!!geojsonText && !!geo.error} aria-describedby="dds-geojson-help"
                        placeholder='{"type": "FeatureCollection", "features": [ … ]}'
                        className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 font-mono text-xs text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 ${
                          geojsonText && geo.error ? 'border-red-400' : 'border-slate-300 focus:border-emerald-600'}`} />
                      <p id="dds-geojson-help" className={`mt-1.5 text-xs ${geojsonText && geo.error ? 'font-medium text-red-700' : geo.features ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {geojsonText ? (geo.error || `${geo.features} feature${geo.features > 1 ? 's' : ''} read.`) : 'Polygons (or points up to 4 ha) in WGS 84 longitude / latitude.'}
                      </p>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Étape 4 — relecture, contrôle TRACES, envoi */}
            {step === 3 && (
              <div className="space-y-5">
                {allMissing.length > 0 ? (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                    <p className="flex items-center gap-2 font-semibold"><AlertTriangle aria-hidden="true" size={16} /> Some information is missing</p>
                    <ul className="mt-2 space-y-1">
                      {missing.map((list, i) => list.map((m) => (
                        <li key={`${i}-${m}`} className="flex items-center justify-between gap-3">
                          <span>{m}</span>
                          <button type="button" onClick={() => setStep(i)} className="font-semibold underline underline-offset-2">Go to {STEP_NAMES[i]}</button>
                        </li>
                      )))}
                    </ul>
                  </div>
                ) : (
                  <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
                    <CheckCircle2 aria-hidden="true" size={16} /> Everything required is filled in. Check it with the TRACES rules, then submit.
                  </p>
                )}

                <dl className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {[
                    [0, 'Statement', [form.internalReferenceNumber, form.activityType && `${form.activityType} · ${form.countryOfActivity}`, form.comment && `“${form.comment}”`]],
                    [1, 'Goods', [form.descriptionOfGoods, form.hsHeading && `HS ${hsDigits(form.hsHeading)}`, Number(form.goodsMeasure.netWeight) > 0 && `${Number(form.goodsMeasure.netWeight).toLocaleString()} kg`,
                      form.goodsMeasure.supplementaryUnit && `${form.goodsMeasure.supplementaryUnit} ${form.goodsMeasure.supplementaryUnitQualifier}`]],
                    [2, 'Producers & plots', [form.producers[0].country, mode === 'lot' ? (lotProducers ? `${lotProducers.length} farms · ${counts.polygons} polygons · ${counts.points} points` : '') : `${form.producers[0].name || ''} · ${geo.features} features`]],
                  ].map(([i, t, lines]) => (
                    <div key={t} className={card + ' !p-4'}>
                      <div className="mb-1 flex items-center justify-between">
                        <dt className="text-sm font-semibold text-slate-900">{t}</dt>
                        <button type="button" onClick={() => setStep(i)} className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
                          <PencilLine aria-hidden="true" size={12} /> Edit
                        </button>
                      </div>
                      <dd className="space-y-0.5 text-sm text-slate-700">{lines.filter(Boolean).map((l) => <p key={l}>{l}</p>)}</dd>
                    </div>
                  ))}
                  <div className={card + ' !p-4'}>
                    <dt className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Lock aria-hidden="true" size={13} /> Operator</dt>
                    <dd className="space-y-0.5 text-sm text-slate-700"><p>{OPERATOR.name}</p><p className="font-mono text-xs">EORI {OPERATOR.identifierValue}</p><p>{OPERATOR.address}, {OPERATOR.country}</p></dd>
                  </div>
                </dl>

                <div className={card + ' !p-4'}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Check with the TRACES rules</p>
                      <p className="text-xs text-slate-600">Same checks as the submission (HS code, plots, producers) — nothing is sent to TRACES.</p>
                    </div>
                    <Button variant="secondary" icon={loading === 'validate' ? Loader2 : ListChecks} onClick={validateWithTraces} disabled={!!loading || allMissing.length > 0}>
                      {loading === 'validate' ? 'Checking…' : 'Check now'}
                    </Button>
                  </div>
                  {check && (check.valid
                    ? <p role="status" className="mt-3 flex items-center gap-2 text-sm font-medium text-emerald-800"><CheckCircle2 aria-hidden="true" size={16} /> Ready: TRACES rules are met.</p>
                    : (
                      <ul role="alert" className="mt-3 space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                        {(check.errors || []).map((e) => <li key={e} className="flex items-start gap-2"><AlertTriangle aria-hidden="true" size={14} className="mt-0.5 shrink-0" />{e}</li>)}
                      </ul>
                    ))}
                </div>
              </div>
            )}

            {sentId && step === 3 ? (
              <div role="status" className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><CheckCircle2 aria-hidden="true" size={16} />
                  {amendId ? 'Amended in TRACES.' : 'Submitted to TRACES.'} It is in My statements.</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" icon={History} onClick={() => setView('history')}>Open My statements</Button>
                  <Button icon={FilePlus2} onClick={newStatement}>New statement</Button>
                </div>
              </div>
            ) : (
            <FormNavigation currentStep={step} totalSteps={4} isStepValid={stepValid}
              onPrevStep={() => setStep((s) => Math.max(0, s - 1))} onNextStep={() => setStep((s) => Math.min(3, s + 1))}
              onSubmit={submit} confirmSubmit={confirmSubmit} submitLabel={amendId ? 'Amend in TRACES' : 'Submit to TRACES'} busyLabel={amendId ? 'Amending…' : 'Submitting…'}
              SubmitIcon={amendId ? RefreshCw : Send} submitTone={amendId ? 'amber' : 'emerald'} />
            )}
          </StampFormCard>
        )}
      </StampWorkspace>

      {payOpen && (
        <SendPaymentModal isOpen={payOpen} onClose={() => setPayOpen(false)} featureName="eudrsubmission"
          onPaymentSuccess={() => {
            setPayOpen(false);
            run('verify', () => axiosInstance.post('/api/eudr/info/by-ref-verification', { reference: verifyRef, verification: verifyCode }), { preview: true });
          }} />
      )}
    </>
  );
};

export default EUDRManager;

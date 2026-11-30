// ── PUBLIC RECEIPT VERIFICATION ───────────────────────────────────────────────
// Where the QR code on a warehouse receipt lands. No account, no token.
//
// ★ MODIFIÉ — deux niveaux :
//   · GRATUIT : authentique ou non, statut, marchandise, entrepôt.
//   · PAYANT  : grade, mesures, poids, déposant, fermes d'origine. Le paiement
//               (Mobile Money ou DPO) débloque CE reçu pour la durée configurée
//               dans l'écran Features (FeaturePrice 'receipt_verification').
//   La clé d'accès est gardée dans ce navigateur : revenir ne fait pas repayer.
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Search, Loader2, Lock } from 'lucide-react';
import PaymentModal from '../Payment/PaymentModal';
import { clearPaymentReturn } from '../../utils/paymentReturn';
import { BG, INK, GREEN, CLAY, RUST, mono, sans, serif } from '../Shop/storefront';
import QrScanner, { canScanQr } from './QrScanner';
import QualitySheet from '../Shop/QualitySheet';

import { SUCCESS, accent, success } from '../Shop/storefront';
import { IS_TUME } from '../Shop/live';
import { VerifyHero, VerifyGuide, ShareReceipt, NotFoundHelp } from './VerifyExtras';
/**
 * Where to send what the visitor typed or scanned:
 *   a link containing /trace/… or /verify/…  → that page
 *   a long code (the QR hash)                 → /trace/<code>
 *   anything else (WR-00012…)                 → /verify/<NUMBER>
 */
const routeFor = (raw) => {
  const v = String(raw || '').trim();
  if (!v) return null;
  const link = v.match(/\/(trace|verify)\/([^/?#\s]+)/i);
  if (link) {
    const kind = link[1].toLowerCase();
    return `/${kind}/${kind === 'verify' ? decodeURIComponent(link[2]).toUpperCase() : link[2]}`;
  }
  if (/^[A-Za-z0-9_-]{20,}$/.test(v) && !/^WR-/i.test(v)) return `/trace/${v}`;
  return `/verify/${encodeURIComponent(v.toUpperCase())}`;
};

// Deliberately NOT axiosInstance: this page must work for someone who has never
// signed in, and the instance attaches a token and may redirect on 401.
const API = import.meta.env.VITE_API_BASE_URL || '';



const fmtDay = (iso) => (iso
  ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  : null);

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });

const STATUS_META = {
  issued:             { label: 'Valid: goods held',      tone: 'ok' },
  pledged:            { label: 'Pledged as collateral',   tone: 'warn' },
  partially_released: { label: 'Partially released',      tone: 'warn' },
  released:           { label: 'Released: goods collected', tone: 'off' },
  sold:               { label: 'Sold',                    tone: 'off' },
  cancelled:          { label: 'Cancelled',               tone: 'bad' },
};

const TONES = {
  ok:   { bg: success(0.08),  border: SUCCESS, color: SUCCESS },
  warn: { bg: 'rgba(138,90,53,0.1)',  border: CLAY,  color: CLAY },
  off:  { bg: 'rgba(43,30,21,0.06)',   border: 'rgba(43,30,21,0.25)', color: 'rgba(43,30,21,0.6)' },
  bad:  { bg: 'rgba(160,59,46,0.08)',  border: RUST,  color: RUST },
};

// ── Clé d'accès payée, par reçu, dans ce navigateur ──────────────────────────
const keyName = (serial) => `wrv_access_${serial}`;
const loadKey = (serial) => { try { return localStorage.getItem(keyName(serial)); } catch { return null; } };
const saveKey = (serial, key) => { try { localStorage.setItem(keyName(serial), key); } catch { /* indisponible */ } };
const dropKey = (serial) => { try { localStorage.removeItem(keyName(serial)); } catch { /* indisponible */ } };

const readPaidParam = () => {
  const params = new URLSearchParams(window.location.search);
  const paid = params.get('paid');
  if (paid || params.get('payment')) window.history.replaceState(null, '', window.location.pathname);
  return paid;
};

// ── Provider pour PaymentModal : paiement rattaché à CE reçu ─────────────────
const receiptVerificationProvider = (serial, onKey) => {
  const start = async (payment_method, { phone, email, currency }) => {
    const { data } = await axios.post(`${API}/api/receipts/verify/${encodeURIComponent(serial)}/pay`,
      { payment_method, phone_number: phone, email, currency });
    if (!data?.success) throw new Error(data?.error || 'Payment could not be started');
    onKey(data.access_key);
    return data;
  };
  return {
    mobileMoneyCurrencies: ['UGX'],
    async startMobileMoney(args) {
      const data = await start('mobile_money', args);
      return { ref: data.txn_id, message: data.msg };
    },
    async checkMobileMoney(txnId) {
      return (await axios.get(`${API}/api/payments/status/${encodeURIComponent(txnId)}`)).data?.status;
    },
    async startCard(args) {
      const data = await start('dpo', args);
      return { url: data.payment_url, ref: data.trans_token };
    },
    async checkCard(token) {
      return (await axios.get(`${API}/api/payments/dpo/verify/${encodeURIComponent(token)}`)).data?.status;
    },
  };
};

/** A seal that draws itself: circle, then the check. */
const Seal = ({ color, ok }) => (
  <div style={{ position: 'relative', width: 104, height: 104, flexShrink: 0 }} aria-hidden="true">
    <span className="rv-ring" style={{ borderColor: color }} />
    <svg width="104" height="104" viewBox="0 0 112 112">
      <circle cx="56" cy="56" r="50" fill={success(0.06)} />
      <circle cx="56" cy="56" r="50" fill="none" stroke={color} strokeWidth="2.5" className="rv-draw-circle" />
      {ok
        ? <path d="M36 57 L50 71 L77 42" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="rv-draw-check" />
        : <path d="M40 40 L72 72 M72 40 L40 72" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" className="rv-draw-check" />}
    </svg>
  </div>
);

const Chip = ({ children, tone }) => (
  <span style={{ ...mono, fontSize: 12, padding: '6px 12px', borderRadius: 100,
    background: tone ? tone.bg : '#fff', color: tone ? tone.color : INK,
    border: tone ? 'none' : '1px solid rgba(43,30,21,0.14)' }}>
    {children}
  </span>
);

const Panel = ({ eyebrow, title, children, delay = 0 }) => (
  <section className="rv-in" style={{ animationDelay: `${delay}ms`, background: '#fff', border: '1px solid rgba(43,30,21,0.12)',
    borderRadius: 22, padding: 'clamp(20px, 3vw, 28px)' }}>
    <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: 'uppercase', color: CLAY, marginBottom: 8 }}>{eyebrow}</div>
    <h3 style={{ ...serif, fontSize: 26, lineHeight: 1.1, color: INK, fontWeight: 500, margin: '0 0 16px' }}>{title}</h3>
    {children}
  </section>
);

const Facts = ({ rows }) => {
  const shown = rows.filter(([, v]) => v);
  if (!shown.length) return null;
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '14px 20px', margin: 0 }}>
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt style={{ ...sans, fontSize: 12, color: 'rgba(43,30,21,0.45)', marginBottom: 3 }}>{k}</dt>
          <dd style={{ ...sans, fontSize: 15, fontWeight: 500, color: INK, margin: 0 }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
};

/** Reads a free-text EUDR assessment as compliant / not compliant / unknown. */
const complianceTone = (text) => {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  if (/non[- ]?compliant|not compliant|high risk|deforest/.test(t)) return 'bad';
  if (/compliant|low risk|no risk|negligible/.test(t)) return 'ok';
  return 'warn';
};

const Badge = ({ tone, children }) => {
  const look = {
    ok:   { color: SUCCESS, border: success(0.35) },
    warn: { color: CLAY,  border: 'rgba(138,90,53,0.35)' },
    bad:  { color: RUST,  border: 'rgba(168,100,42,0.4)' },
    none: { color: 'rgba(43,30,21,0.5)', border: 'rgba(43,30,21,0.15)' },
  }[tone || 'none'];
  return (
    <span style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600,
      padding: '6px 12px', borderRadius: 100, background: '#fff', color: look.color, border: `1px solid ${look.border}` }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: look.color }} />
      {children}
    </span>
  );
};

/** EUDR status of the whole lot (coffee, cocoa…): public, names no farm. */
const EudrLine = ({ eudr }) => {
  const { status, farms_total: total, farms_compliant: ok } = eudr;
  const [tone, label] = {
    compliant:     ['ok',  'EUDR compliant'],
    not_compliant: ['bad', 'Not EUDR compliant'],
    pending:       [null,  'EUDR assessment pending'],
  }[status] || [null, 'EUDR assessment pending'];
  const note = total
    ? `${ok} of ${total} farm${total > 1 ? 's' : ''} of origin assessed compliant`
    : 'No farm of origin recorded yet';
  return (
    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(43,30,21,0.1)' }}>
      <Badge tone={tone}>{label}</Badge>
      <p style={{ ...sans, fontSize: 12.5, color: 'rgba(43,30,21,0.5)', margin: '8px 0 0' }}>
        {note} · EU Regulation 2023/1115
      </p>
    </div>
  );
};

/** One farm of origin: ID, location, compliance, carbon. */
const FarmTrace = ({ farm }) => {
  const loc = farm.location || {};
  const place = [loc.subcounty, loc.district, loc.country].filter(Boolean).join(', ');
  const gps = String(loc.geolocation || '').match(/(-?\d+(?:\.\d+)?)[\s,;]+(-?\d+(?:\.\d+)?)/);
  const tone = complianceTone(farm.compliance);
  const net = farm.carbon_net_co2e_t;
  const hasCarbon = farm.carbon_stock_co2e_t != null || net != null;

  return (
    <article style={{ border: '1px solid rgba(43,30,21,0.12)', borderRadius: 18, padding: '18px 20px', background: '#fff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ ...mono, fontSize: 17, color: INK, fontWeight: 600, letterSpacing: 0.3 }}>{farm.farm_id}</div>
        </div>
        <Badge tone={tone}>{farm.compliance || 'Compliance not assessed yet'}</Badge>
      </div>

      <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px 20px', margin: 0 }}>
        <div>
          <dt style={{ ...sans, fontSize: 12, color: 'rgba(43,30,21,0.45)', marginBottom: 3 }}>Location</dt>
          <dd style={{ ...sans, fontSize: 14.5, fontWeight: 500, color: INK, margin: 0 }}>{place || 'n/a'}</dd>
          {gps && (
            <a href={`https://www.openstreetmap.org/?mlat=${gps[1]}&mlon=${gps[2]}#map=15/${gps[1]}/${gps[2]}`}
              target="_blank" rel="noopener noreferrer"
              style={{ ...mono, fontSize: 12, color: GREEN, textDecoration: 'none', display: 'inline-block', marginTop: 4 }}>
              {Number(gps[1]).toFixed(5)}, {Number(gps[2]).toFixed(5)} ↗
            </a>
          )}
        </div>
        <div>
          <dt style={{ ...sans, fontSize: 12, color: 'rgba(43,30,21,0.45)', marginBottom: 3 }}>Carbon stock</dt>
          <dd style={{ ...sans, fontSize: 14.5, fontWeight: 500, color: INK, margin: 0 }}>
            {farm.carbon_stock_co2e_t != null ? `${fmt(farm.carbon_stock_co2e_t)} t CO₂e` : 'n/a'}
          </dd>
        </div>
        <div>
          <dt style={{ ...sans, fontSize: 12, color: 'rgba(43,30,21,0.45)', marginBottom: 6 }}>Carbon balance</dt>
          <dd style={{ margin: 0 }}>
            {net != null ? (
              net < 0
                ? <Badge tone="ok">Carbon sink · {fmt(Math.abs(net))} t CO₂e/yr removed</Badge>
                : <Badge tone="warn">Net emitter · {fmt(net)} t CO₂e/yr</Badge>
            ) : <Badge>Not assessed yet</Badge>}
          </dd>
        </div>
      </dl>
      {!hasCarbon && (
        <p style={{ ...sans, fontSize: 12, color: 'rgba(43,30,21,0.45)', margin: '12px 0 0' }}>
          Carbon figures appear once a carbon assessment has been recorded for this farm.
        </p>
      )}
    </article>
  );
};

const ReceiptVerify = () => {
  const { serial: serialParam } = useParams();
  const navigate = useNavigate();
  const [serial, setSerial] = useState(serialParam || '');
  const [state, setState] = useState({ status: serialParam ? 'loading' : 'idle', data: null, error: '' });
  const [detail, setDetail] = useState(null);
  const [detailState, setDetailState] = useState('idle'); // idle | loading | confirming | error
  const [detailError, setDetailError] = useState('');
  const [paying, setPaying] = useState(false);
  const [paidParam] = useState(readPaidParam);
  const [scanning, setScanning] = useState(false);
  const scanSupported = useMemo(canScanQr, []);
  const onScanned = useCallback((value) => {
    setScanning(false);
    const to = routeFor(value);
    if (to) navigate(to);
  }, [navigate]);

  const current = (serialParam || '').trim().toUpperCase();

  const lookup = useCallback(async (value) => {
    const clean = (value || '').trim().toUpperCase();
    if (!clean) return;
    setState({ status: 'loading', data: null, error: '' });
    setDetail(null); setDetailState('idle'); setDetailError('');
    try {
      const { data } = await axios.get(`${API}/api/receipts/verify/${encodeURIComponent(clean)}`);
      setState({ status: 'found', data, error: '' });
    } catch (err) {
      setState({
        status: 'notfound', data: null,
        error: err.response?.data?.message || 'This receipt could not be verified.',
      });
    }
  }, []);

  // Détail payant. retries : utile juste après un paiement, le temps que le
  // statut passe à « success ».
  const loadDetail = useCallback(async (clean, key, retries = 0) => {
    if (!key) return;
    setDetailState(retries ? 'confirming' : 'loading');
    for (let i = 0; i <= retries; i += 1) {
      try {
        const { data } = await axios.get(
          `${API}/api/receipts/verify/${encodeURIComponent(clean)}/detail`, { params: { key } });
        setDetail(data); setDetailState('idle'); setDetailError('');
        return;
      } catch (err) {
        const code = err.response?.status;
        if (code === 402 && i < retries) { await new Promise(r => setTimeout(r, 4000)); continue; }
        if (code === 403 || code === 410) dropKey(clean);
        setDetailState(code === 402 && retries ? 'error' : 'idle');
        setDetailError(code === 410 ? 'Your access to this receipt has expired.'
          : code === 402 && retries ? 'The payment is not confirmed yet. Please try again in a moment.'
            : '');
        return;
      }
    }
  }, []);

  useEffect(() => {
    if (!current) return;
    lookup(current);
    if (paidParam) {
      // Retour de DPO : on confirme le paiement, puis on charge le détail.
      clearPaymentReturn();
      saveKey(current, paidParam);
      axios.get(`${API}/api/payments/dpo/verify/${encodeURIComponent(paidParam)}`).catch(() => {});
      loadDetail(current, paidParam, 20);
    } else {
      loadDetail(current, loadKey(current));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  const provider = useMemo(
    () => receiptVerificationProvider(current, (key) => saveKey(current, key)),
    [current],
  );

  const submit = (e) => {
    e.preventDefault();
    const to = routeFor(serial);
    if (to) navigate(to);              // keeps the address shareable
  };

  const data = state.data;
  const meta = data ? (STATUS_META[data.status] || { label: data.status, tone: 'off' }) : null;
  const tone = meta ? TONES[meta.tone] : null;
  const canBuy = data?.detail_prices && Object.keys(data.detail_prices).length > 0;
  const priceLabel = canBuy
    ? `${fmt(data.detail_prices[data.detail_currency] ?? Object.values(data.detail_prices)[0])} ${
        data.detail_prices[data.detail_currency] != null ? data.detail_currency : Object.keys(data.detail_prices)[0]}`
    : null;

  return (
    <div style={{ background: BG, minHeight: '70vh', padding: IS_TUME ? '0 0 100px' : '72px 20px 100px' }}>
      {/* 2tume: navy opening with search, camera scan and an example receipt */}
      {IS_TUME && (
        <VerifyHero serial={serial} setSerial={setSerial} onSubmit={submit} onScan={() => setScanning(true)}
          scanSupported={scanSupported} compact={state.status !== 'idle'} />
      )}
      <div style={{ maxWidth: IS_TUME && state.status === 'idle' ? 1180 : 900, margin: '0 auto',
        padding: IS_TUME ? 'clamp(32px, 5vw, 56px) 20px 0' : 0 }}>

        {!IS_TUME && <>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, color: CLAY,
            textTransform: 'uppercase', marginBottom: 14 }}>Verification</div>
          <h1 style={{ ...serif, fontSize: 'clamp(36px, 5vw, 54px)', color: INK, lineHeight: 1, fontWeight: 500, margin: 0 }}>
            Is it <em style={{ color: GREEN }}>genuine?</em>
          </h1>
          <p style={{ ...sans, fontSize: 15, color: 'rgba(43,30,21,0.62)', margin: '14px auto 0', maxWidth: 440, lineHeight: 1.6 }}>
            Scan the QR code on a receipt or a bag, or type its number. You will see where the goods come
            from and where they are kept. No account needed.
          </p>
        </div>

        {/* Search */}
        <form onSubmit={submit} style={{ display: 'flex', gap: 10, maxWidth: 680, margin: '0 auto 36px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)',
              color: 'rgba(43,30,21,0.35)' }}><Search size={16}/></span>
            <input value={serial} onChange={e => setSerial(e.target.value)}
              placeholder="Receipt number or code, e.g. WR-00001"
              style={{ ...mono, width: '100%', padding: '14px 16px 14px 42px', borderRadius: 100,
                border: '1px solid rgba(43,30,21,0.14)', fontSize: 15, color: INK,
                background: '#fff', outline: 'none' }}/>
          </div>
          {scanSupported && (
            <button type="button" onClick={() => setScanning(true)} aria-label="Scan a QR code with the camera"
              style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 8, padding: '14px 18px', borderRadius: 100,
                border: '1px solid rgba(43,30,21,0.14)', background: '#fff', color: INK, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8" />
              </svg>
              Scan
            </button>
          )}
          <button type="submit" style={{ ...sans, padding: '14px 26px', borderRadius: 100,
            border: 'none', background: GREEN, color: BG, fontSize: 14, fontWeight: 700,
            cursor: 'pointer' }}>
            Verify
          </button>
        </form>
        </>}

        {scanning && <QrScanner onResult={onScanned} onClose={() => setScanning(false)} />}

        {/* Loading */}
        {state.status === 'loading' && (
          <div style={{ textAlign: 'center', padding: '50px 0', color: 'rgba(43,30,21,0.5)' }}>
            <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto' }}/>
            <p style={{ ...sans, fontSize: 14, marginTop: 12 }}>Checking the register…</p>
          </div>
        )}

        {/* Not found */}
        {state.status === 'notfound' && (
          <div role="alert" className="rv-in" style={{ maxWidth: 560, margin: '40px auto 0', textAlign: 'center' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', margin: '0 auto 20px', display: 'flex', alignItems: 'center',
              justifyContent: 'center', background: 'rgba(168,100,42,0.1)', color: RUST, ...serif, fontSize: 34 }}>!</div>
            <h2 style={{ ...serif, fontSize: 'clamp(30px, 4vw, 42px)', color: INK, fontWeight: 500, margin: '0 0 12px' }}>Not verified</h2>
            <p style={{ ...sans, fontSize: 15, lineHeight: 1.7, color: 'rgba(43,30,21,0.65)', margin: 0 }}>
              {state.error} Check the number printed on the document. If it is correct and this page
              still shows nothing, do not accept the receipt as proof of goods.
            </p>
          </div>
        )}
        {state.status === 'notfound' && IS_TUME && (
          <NotFoundHelp onScan={() => setScanning(true)} scanSupported={scanSupported} />
        )}

        {/* Found */}
        {state.status === 'found' && data && (
          <div style={{ display: 'grid', gap: 20 }}>
            {/* Seal + status */}
            <header className="rv-in rv-hero" style={{ display: 'flex', gap: 'clamp(20px, 4vw, 36px)', alignItems: 'center',
              padding: 'clamp(24px, 4vw, 40px)', borderRadius: 26, background: '#fff', border: '1px solid rgba(43,30,21,0.12)',
              boxShadow: '0 30px 70px rgba(43,30,21,0.07)' }}>
              <Seal color={tone.color} ok={meta.tone !== 'bad'} />
              <div style={{ minWidth: 0 }}>
                <div style={{ ...sans, fontSize: 12, fontWeight: 600, letterSpacing: 1.4, textTransform: 'uppercase', color: SUCCESS, marginBottom: 10 }}>
                  ✓ Genuine receipt
                </div>
                <h2 style={{ ...serif, fontSize: 'clamp(32px, 4.4vw, 52px)', lineHeight: 1, color: INK, fontWeight: 500, margin: 0 }}>
                  {meta.label}
                </h2>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                  <Chip>{data.serial}</Chip>
                  {data.commodity && <Chip>{data.commodity}{data.variety ? ` · ${data.variety}` : ''}</Chip>}
                  <Chip tone={tone}>{meta.tone === 'ok' ? 'Goods in the warehouse' : meta.label}</Chip>
                </div>
              </div>
            </header>

            {/* The receipt's life */}
            <ol className="rv-in rv-chain" style={{ animationDelay: '200ms', listStyle: 'none', margin: '10px 0 0', padding: '0 4px',
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              {[
                ['Deposited', fmtDay(data.received_at) || 'Received'],
                ['Stored', [data.warehouse, data.country].filter(Boolean).join(' · ') || 'Certified warehouse'],
                ['Checked just now', `${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · read from the register`],
              ].map(([title, text], i) => (
                <li key={title} style={{ position: 'relative', paddingTop: 34 }}>
                  {i < 2 && <span className="rv-link" aria-hidden="true" style={{ position: 'absolute', top: 11, left: 26, right: -12, height: 2,
                    background: `linear-gradient(90deg, ${GREEN}, ${CLAY})`, transformOrigin: 'left', animationDelay: `${500 + i * 220}ms` }} />}
                  <span className="rv-dot" aria-hidden="true" style={{ position: 'absolute', top: 0, left: 0, width: 24, height: 24, borderRadius: '50%',
                    background: i === 2 ? tone.color : GREEN, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    ...mono, fontSize: 10.5, boxShadow: `0 0 0 5px ${accent(0.08)}`, animationDelay: `${350 + i * 220}ms` }}>{i + 1}</span>
                  <div style={{ ...serif, fontSize: 21, color: INK, lineHeight: 1.15 }}>{title}</div>
                  <div style={{ ...sans, fontSize: 13, color: 'rgba(43,30,21,0.6)', marginTop: 4, lineHeight: 1.5 }}>{text}</div>
                </li>
              ))}
            </ol>

            <div className="rv-two" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
              <Panel eyebrow="Where it is kept" title={data.warehouse || 'Warehouse'} delay={300}>
                <Facts rows={[['Code', data.warehouse_code], ['Country', data.country]]} />
              </Panel>
              <Panel eyebrow="What it holds" title={data.commodity || 'Goods'} delay={360}>
                <Facts rows={[
                  ['Variety', data.variety],
                  ['Received on', fmtDay(data.received_at)],
                ]} />
                {data.eudr?.applies && <EudrLine eudr={data.eudr} />}
              </Panel>
            </div>

            {data.quality && (
              <div className="rv-in" style={{ animationDelay: '400ms' }}>
                <QualitySheet quality={data.quality} />
              </div>
            )}

            {/* ── Paid detail: the farms of origin, and only what matters for each ── */}
            {detail ? (
              <>
                <Panel eyebrow="EUDR traceability"
                  title={detail.farms?.length ? `Farms of origin (${detail.farms.length})` : 'Farms of origin'} delay={420}>
                  {detail.farms?.length ? (
                    <div style={{ display: 'grid', gap: 12 }}>
                      {detail.farms.map((f, i) => <FarmTrace key={`${f.farm_id}-${i}`} farm={f} />)}
                    </div>
                  ) : (
                    <p style={{ ...sans, fontSize: 14, color: 'rgba(43,30,21,0.55)', margin: 0 }}>
                      No farm of origin is recorded on this receipt.
                    </p>
                  )}
                </Panel>

                {detail.access_expires_at && (
                  <p style={{ ...sans, fontSize: 12.5, color: 'rgba(43,30,21,0.45)', textAlign: 'center', margin: 0 }}>
                    Full details unlocked on this browser until {fmtDay(detail.access_expires_at)}.
                  </p>
                )}
              </>
            ) : (
              <section className="rv-in" style={{ animationDelay: '420ms', position: 'relative', overflow: 'hidden', borderRadius: 22,
                padding: 'clamp(24px, 3.4vw, 36px)', background: 'radial-gradient(ellipse 80% 120% at 100% 0%, rgba(226,183,124,0.22), transparent 60%), #fff',
                border: '1px solid rgba(43,30,21,0.12)' }}>
                <div className="rv-two" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 24, alignItems: 'center' }}>
                  <div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...sans, fontSize: 12, fontWeight: 600,
                      letterSpacing: 1.2, textTransform: 'uppercase', color: CLAY, marginBottom: 12 }}>
                      <Lock size={14}/> Full details
                    </div>
                    <h3 style={{ ...serif, fontSize: 30, lineHeight: 1.08, color: INK, fontWeight: 500, margin: '0 0 12px' }}>
                      See everything behind <em style={{ color: GREEN }}>this receipt.</em>
                    </h3>
                    <ul style={{ ...sans, fontSize: 14, lineHeight: 1.9, color: 'rgba(43,30,21,0.65)', margin: 0, paddingLeft: 18 }}>
                      <li>Each farm of origin: ID and location</li>
                      <li>EUDR compliance status</li>
                      <li>Carbon stock of the farm</li>
                      <li>Carbon balance: sink or net emitter</li>
                    </ul>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    {(detailState === 'loading' || detailState === 'confirming') ? (
                      <p style={{ ...sans, fontSize: 14, color: 'rgba(43,30,21,0.6)', margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Loader2 size={15} className="animate-spin"/>
                        {detailState === 'confirming' ? 'Confirming your payment…' : 'Loading…'}
                      </p>
                    ) : canBuy ? (
                      <>
                        <div style={{ ...sans, fontSize: 30, fontWeight: 600, color: INK, letterSpacing: -0.5 }}>{priceLabel}</div>
                        <div style={{ ...sans, fontSize: 12.5, color: 'rgba(43,30,21,0.5)', margin: '4px 0 16px' }}>
                          {data.detail_duration_days ? `Access for ${data.detail_duration_days} days on this browser` : 'One-time access on this browser'}
                        </div>
                        <button type="button" onClick={() => setPaying(true)} className="rv-pay"
                          style={{ ...sans, width: '100%', padding: '15px 22px', borderRadius: 100, border: 'none',
                            background: GREEN, color: '#fff', fontSize: 14.5, fontWeight: 600, cursor: 'pointer' }}>
                          Unlock full details →
                        </button>
                      </>
                    ) : (
                      <p style={{ ...sans, fontSize: 14, color: 'rgba(43,30,21,0.5)', margin: 0 }}>Detailed verification is not available yet.</p>
                    )}
                    {detailError && <p style={{ ...sans, fontSize: 12.5, color: RUST, margin: '12px 0 0' }}>{detailError}</p>}
                  </div>
                </div>
              </section>
            )}

            {IS_TUME && <ShareReceipt serial={data.serial} commodity={data.commodity} />}

            <p style={{ ...sans, fontSize: 12.5, lineHeight: 1.7, color: 'rgba(43,30,21,0.45)', textAlign: 'center', margin: '8px 0 0' }}>
              This page reads the warehouse register directly. Prices and the depositor's account are never public.
            </p>
          </div>
        )}

        {/* Idle */}
        {state.status === 'idle' && IS_TUME && <VerifyGuide />}
        {state.status === 'idle' && !IS_TUME && (
          <p style={{ ...sans, fontSize: 14, lineHeight: 1.7, color: 'rgba(43,30,21,0.5)',
            textAlign: 'center', marginTop: 30 }}>
            Enter the number printed on a warehouse receipt to check that it is genuine
            and that the goods are still held.
          </p>
        )}
      </div>

      <style>{`
        .rv-in { opacity: 0; animation: rvIn .9s cubic-bezier(.22,1,.36,1) forwards; }
        .rv-draw-circle { stroke-dasharray: 315; stroke-dashoffset: 315; transform: rotate(-90deg); transform-origin: center;
          animation: rvDraw 1.1s cubic-bezier(.22,1,.36,1) .2s forwards; }
        .rv-draw-check { stroke-dasharray: 100; stroke-dashoffset: 100; animation: rvDraw .7s cubic-bezier(.22,1,.36,1) 1s forwards; }
        .rv-ring { position: absolute; inset: 6px; border-radius: 50%; border: 2px solid; opacity: 0; animation: rvRing 2.6s ease-out 1.4s infinite; }
        .rv-dot { opacity: 0; transform: scale(.4); animation: rvPop .5s cubic-bezier(.22,1,.36,1) forwards; }
        .rv-link { transform: scaleX(0); animation: rvGrow .6s cubic-bezier(.22,1,.36,1) forwards; }
        .rv-pay { transition: background .3s ease, transform .3s ease; }
        .rv-pay:hover { background: #264d30 !important; transform: translateY(-2px); }
        @keyframes rvIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
        @keyframes rvDraw { to { stroke-dashoffset: 0; } }
        @keyframes rvRing { 0% { transform: scale(1); opacity: .6; } 100% { transform: scale(1.35); opacity: 0; } }
        @keyframes rvPop { to { opacity: 1; transform: none; } }
        @keyframes rvGrow { to { transform: scaleX(1); } }
        @media (max-width: 760px) {
          .rv-two, .rv-stats, .rv-chain { grid-template-columns: 1fr !important; }
          .rv-link { display: none; }
          .rv-hero { flex-direction: column; align-items: flex-start !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .rv-in, .rv-dot, .rv-link { animation: none !important; opacity: 1 !important; transform: none !important; }
          .rv-draw-circle, .rv-draw-check { animation: none !important; stroke-dashoffset: 0 !important; }
          .rv-ring { animation: none !important; }
        }
      `}</style>

      {data && canBuy && (
        <PaymentModal variant="storefront"
          isOpen={paying}
          onClose={() => setPaying(false)}
          title={`Receipt ${data.serial} · full details`}
          note={data.detail_duration_days ? `Access for ${data.detail_duration_days} days on this browser` : undefined}
          prices={data.detail_prices}
          defaultCurrency={data.detail_currency}
          returnPath={`/verify/${data.serial}`}
          provider={provider}
          onSuccess={() => { setPaying(false); loadDetail(current, loadKey(current), 5); }}
        />
      )}
    </div>
  );
};

export default ReceiptVerify;
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import PaymentModal from '../Payment/PaymentModal';
import { receiptVerificationProvider } from '../Payment/paymentProviders';
import {
  WHITE, INK, GREEN, GREEN_HOVER, BORDER, MUTED, FAINT, BROWN_TINT, RUST,
  SUCCESS, success, sans, serif, mono, fmtPrice, fmtQty,
} from './storefront';

// =============================================================================
//  /verify et /verify/:serial — vérifier un reçu d'entrepôt (2tume).
//    · gratuit : le reçu existe, son statut, la marchandise, l'entrepôt, l'EUDR
//    · payant  : grade, poids, déposant, fermes d'origine — débloqué sur place
//      par Mobile Money ou carte ; la clé d'accès est gardée dans ce navigateur.
// =============================================================================

const keyOf = (serial) => `nk_receipt_key_${serial}`;
const readKey = (serial) => { try { return localStorage.getItem(keyOf(serial)); } catch { return null; } };
const saveKey = (serial, key) => { try { localStorage.setItem(keyOf(serial), key); } catch { /* ignore */ } };

const STATUS = {
  issued:            { label: 'Valid · goods in store', tone: 'ok' },
  partially_released:{ label: 'Valid · partly released', tone: 'ok' },
  released:          { label: 'Fully released', tone: 'muted' },
  cancelled:         { label: 'Cancelled', tone: 'bad' },
};
const EUDR = {
  compliant:     { label: 'EUDR compliant', tone: 'ok' },
  not_compliant: { label: 'Not EUDR compliant', tone: 'bad' },
  pending:       { label: 'EUDR check pending', tone: 'muted' },
};
const toneStyle = (tone) => (tone === 'ok' ? { background: success(0.1), color: SUCCESS }
  : tone === 'bad' ? { background: 'rgba(180,35,24,0.08)', color: '#b42318' }
    : { background: BROWN_TINT, color: MUTED });

const Pill = ({ tone, children }) => (
  <span style={{ ...sans, ...toneStyle(tone), display: 'inline-block', padding: '5px 12px', borderRadius: 100, fontSize: 12.5, fontWeight: 600 }}>
    {children}
  </span>
);

const Row = ({ label, children }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '11px 0', borderBottom: `1px solid ${BORDER}` }}>
    <span style={{ ...sans, fontSize: 14, color: MUTED }}>{label}</span>
    <span style={{ ...sans, fontSize: 14, color: INK, fontWeight: 600, textAlign: 'right' }}>{children ?? '—'}</span>
  </div>
);

const Card = ({ children, style }) => (
  <section style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 20, padding: '24px 26px', ...style }}>{children}</section>
);

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null);

// ── Recherche ────────────────────────────────────────────────────────────────
const SearchBox = ({ initial = '' }) => {
  const navigate = useNavigate();
  const [serial, setSerial] = useState(initial);
  const submit = (e) => {
    e.preventDefault();
    const clean = serial.trim().toUpperCase();
    if (clean) navigate(`/verify/${encodeURIComponent(clean)}`);
  };
  return (
    <form onSubmit={submit} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      <input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="e.g. WR-00012" aria-label="Receipt number"
        style={{ ...mono, flex: 1, minWidth: 200, padding: '14px 20px', borderRadius: 100, border: `1px solid ${BORDER}`,
          fontSize: 15, color: INK, background: WHITE, outline: 'none', textTransform: 'uppercase' }} />
      <button type="submit" style={{ ...sans, padding: '14px 28px', borderRadius: 100, border: 'none', background: GREEN,
        color: '#fff', fontWeight: 600, fontSize: 15, cursor: 'pointer' }}>Verify</button>
    </form>
  );
};

// ── Détail payant ────────────────────────────────────────────────────────────
const Unlock = ({ summary, onPay }) => {
  const prices = summary.detail_prices;
  const currency = summary.detail_currency && prices?.[summary.detail_currency] != null
    ? summary.detail_currency : prices && Object.keys(prices)[0];
  if (!prices || !currency) {
    return <p style={{ ...sans, fontSize: 14, color: MUTED, margin: 0 }}>The detailed verification is not available yet.</p>;
  }
  const perks = ['Grade and every quality measurement', 'Net, released and remaining weight', 'Depositor', 'Farms of origin with their EUDR status'];
  return (
    <div>
      <p style={{ ...sans, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: FAINT, margin: '0 0 6px' }}>Full verification</p>
      <p style={{ ...serif, fontSize: 30, color: INK, margin: '0 0 4px', fontWeight: 600 }}>{fmtPrice(prices[currency])} {currency}</p>
      {summary.detail_duration_days && (
        <p style={{ ...sans, fontSize: 13, color: MUTED, margin: '0 0 16px' }}>Access to this receipt for {summary.detail_duration_days} days</p>
      )}
      <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px' }}>
        {perks.map((p) => (
          <li key={p} style={{ ...sans, fontSize: 14, color: INK, padding: '5px 0', display: 'flex', gap: 10 }}>
            <span style={{ color: SUCCESS, fontWeight: 700 }}>✓</span>{p}
          </li>
        ))}
      </ul>
      <button type="button" onClick={onPay}
        onMouseEnter={(e) => { e.currentTarget.style.background = GREEN_HOVER; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = GREEN; }}
        style={{ ...sans, width: '100%', padding: '15px 20px', borderRadius: 100, border: 'none', background: GREEN,
          color: '#fff', fontWeight: 600, fontSize: 15, cursor: 'pointer' }}>
        🔒 See the full details · {fmtPrice(prices[currency])} {currency}
      </button>
      <p style={{ ...sans, fontSize: 12, color: FAINT, textAlign: 'center', margin: '12px 0 0' }}>
        Mobile Money (MTN, Airtel) or card · no account needed
      </p>
    </div>
  );
};

const Detail = ({ detail }) => (
  <div>
    <p style={{ ...sans, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', color: SUCCESS, margin: '0 0 8px', fontWeight: 600 }}>
      Full verification{detail.access_expires_at ? ` · until ${fmtDate(detail.access_expires_at)}` : ''}
    </p>
    <Row label="Grade">{detail.grade}</Row>
    <Row label="Net weight">{fmtQty(detail.net_weight_kg)} kg</Row>
    <Row label="Released">{fmtQty(detail.released_weight_kg)} kg</Row>
    <Row label="Remaining in store">{fmtQty(detail.remaining_weight_kg)} kg</Row>
    <Row label="Depositor">{detail.depositor}{detail.depositor_type ? ` (${String(detail.depositor_type).replace(/_/g, ' ')})` : ''}</Row>
    {detail.quality?.length > 0 && (
      <>
        <h3 style={{ ...sans, fontSize: 14, color: INK, margin: '22px 0 4px' }}>Quality measured at reception</h3>
        {detail.quality.map((q) => <Row key={q.id || q.name} label={q.name}>{q.value}{q.unit ? ` ${q.unit}` : ''}</Row>)}
      </>
    )}
    {detail.farms?.length > 0 && (
      <>
        <h3 style={{ ...sans, fontSize: 14, color: INK, margin: '22px 0 4px' }}>Farms of origin ({detail.farms.length})</h3>
        {detail.farms.map((f) => (
          <Row key={f.farm_id} label={<span style={mono}>{f.farm_id}</span>}>
            {[f.location?.subcounty, f.location?.district, f.location?.country].filter(Boolean).join(', ') || '—'}
            {f.compliance ? ` · ${f.compliance}` : ''}
          </Row>
        ))}
      </>
    )}
  </div>
);

// ── Page ─────────────────────────────────────────────────────────────────────
const ReceiptVerify = () => {
  const { serial: raw } = useParams();
  const serial = (raw || '').trim().toUpperCase();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailNote, setDetailNote] = useState(null);
  const [payOpen, setPayOpen] = useState(false);

  useEffect(() => {
    setSummary(null); setError(null); setDetail(null); setDetailNote(null);
    if (!serial) return;
    axiosInstance.get(`/api/receipts/verify/${encodeURIComponent(serial)}`)
      .then((res) => setSummary(res.data))
      .catch((err) => setError(err.response?.status === 404
        ? 'No receipt with this number. Check it and try again: a receipt that cannot be found may be fake.'
        : 'The receipt could not be checked right now. Please try again.'));
  }, [serial]);

  const loadDetail = useCallback(async (key = readKey(serial)) => {
    if (!key) return;
    try {
      const res = await axiosInstance.get(`/api/receipts/verify/${encodeURIComponent(serial)}/detail`, { params: { key } });
      setDetail(res.data); setDetailNote(null);
    } catch (err) {
      const s = err.response?.status;
      setDetailNote(s === 410 ? 'Your access to this receipt has expired.'
        : s === 402 ? 'Your payment is not confirmed yet.' : null);
    }
  }, [serial]);

  useEffect(() => { if (summary?.valid) loadDetail(); }, [summary, loadDetail]);

  const provider = useMemo(() => receiptVerificationProvider(serial, (key) => saveKey(serial, key)), [serial]);
  const status = STATUS[summary?.status] || { label: summary?.status, tone: 'muted' };
  const eudr = summary?.eudr;

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '56px 20px 120px' }}>
      <p style={{ ...sans, fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', color: FAINT, margin: '0 0 10px' }}>Warehouse receipts</p>
      <h1 style={{ ...serif, fontSize: 'clamp(30px, 4vw, 44px)', color: INK, margin: '0 0 22px', lineHeight: 1.1, fontWeight: 600 }}>
        {serial ? <>Receipt <span style={mono}>{serial}</span></> : 'Check a warehouse receipt'}
      </h1>
      <div style={{ marginBottom: 28 }}><SearchBox key={serial} initial={serial} /></div>

      {!serial && (
        <p style={{ ...sans, fontSize: 15, color: MUTED, lineHeight: 1.7 }}>
          Enter the number printed on the receipt, or scan its QR code. Checking that a receipt is genuine is free.
        </p>
      )}

      {error && (
        <Card style={{ borderColor: 'rgba(180,35,24,0.3)' }}>
          <p style={{ ...sans, fontSize: 15, color: '#b42318', margin: 0, fontWeight: 600 }}>✗ {error}</p>
        </Card>
      )}

      {serial && !error && !summary && <p style={{ ...sans, color: MUTED }}>Checking the receipt…</p>}

      {summary?.valid && (
        <div style={{ display: 'grid', gap: 18 }}>
          <Card>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <Pill tone="ok">✓ Genuine receipt</Pill>
              <Pill tone={status.tone}>{status.label}</Pill>
              {eudr?.applies && <Pill tone={EUDR[eudr.status]?.tone}>{EUDR[eudr.status]?.label}</Pill>}
            </div>
            <Row label="Commodity">{[summary.commodity, summary.variety].filter(Boolean).join(' · ')}</Row>
            <Row label="Warehouse">{summary.warehouse}{summary.warehouse_code ? ` (${summary.warehouse_code})` : ''}</Row>
            <Row label="Country">{summary.country}</Row>
            <Row label="Received">{fmtDate(summary.received_at)}</Row>
            {eudr?.applies && eudr.farms_total > 0 && (
              <Row label="Farms checked for EUDR">{eudr.farms_compliant} / {eudr.farms_total}</Row>
            )}
          </Card>

          <Card>
            {detail ? <Detail detail={detail} /> : (
              <>
                {detailNote && <p style={{ ...sans, fontSize: 13.5, color: RUST, margin: '0 0 14px' }}>{detailNote}</p>}
                <Unlock summary={summary} onPay={() => setPayOpen(true)} />
              </>
            )}
          </Card>
        </div>
      )}

      {summary?.detail_prices && (
        <PaymentModal variant="storefront"
          isOpen={payOpen}
          onClose={() => setPayOpen(false)}
          title={`Receipt ${serial} · full verification`}
          prices={summary.detail_prices}
          defaultCurrency={summary.detail_currency}
          note={summary.detail_duration_days ? `Access for ${summary.detail_duration_days} days` : null}
          provider={provider}
          onSuccess={() => loadDetail()}
        />
      )}
    </div>
  );
};

export default ReceiptVerify;

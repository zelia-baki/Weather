import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCodeStyling from 'qr-code-styling';
import {
  Search, ScanLine, Link2, Copy, Check, Share2, Download, Printer, ShieldCheck, Database, BadgeCheck,
  ArrowRight, Warehouse, Gavel, MessageCircle, Keyboard,
} from 'lucide-react';
import { FOREST as NAVY, INK, MUTED, BORDER, WHITE, GREEN as ORANGE, sans, serif, mono, EASE } from '../Shop/storefront';
import { RiseText, TradeNetwork, useArrived } from '../Shop/live';

// =============================================================================
//  src/components/Receipt/VerifyExtras.jsx — the 2tume side of /verify
//
//    · VerifyHero    navy opening: search, camera scan, and an example receipt
//                    whose QR code is being "scanned" (compact once a receipt shows)
//    · VerifyGuide   how verification works + useful links (no receipt yet)
//    · ShareReceipt  the receipt's own QR code, copy / share / download / print
//    · NotFoundHelp  what to try when a number is not in the register
//
//  QR codes are drawn with qr-code-styling (already a project dependency).
// =============================================================================

const AMBER = '#ffb072';
const ON_NAVY = 'rgba(255,255,255,0.7)';

/** The public address of a receipt's verification page. */
export const verifyUrl = (serial) =>
  `${window.location.origin}/verify/${encodeURIComponent(String(serial || '').toUpperCase())}`;

const qrOptions = (value, size, color) => ({
  width: size, height: size, type: 'svg', data: value, margin: 0,
  qrOptions: { errorCorrectionLevel: 'M' },
  dotsOptions: { color, type: 'rounded' },
  cornersSquareOptions: { color: ORANGE, type: 'extra-rounded' },
  cornersDotOptions: { color: ORANGE, type: 'dot' },
  backgroundOptions: { color: 'transparent' },
});

/** A styled QR code: rounded dots, orange finder corners. */
export const QrCode = ({ value, size = 180, color = NAVY, label }) => {
  const boxRef = useRef(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !value) return undefined;
    box.innerHTML = '';
    new QRCodeStyling(qrOptions(value, size, color)).append(box);
    return () => { box.innerHTML = ''; };
  }, [value, size, color]);
  return <div ref={boxRef} role="img" aria-label={label || `QR code for ${value}`} style={{ width: size, height: size, lineHeight: 0 }} />;
};

/** Saves the QR code as a PNG (white background, for printing on documents). */
const downloadQr = (value, name) => {
  const qr = new QRCodeStyling({ ...qrOptions(value, 1024, NAVY), type: 'canvas', margin: 48,
    backgroundOptions: { color: '#ffffff' } });
  qr.download({ name, extension: 'png' });
};

// ── Hero ─────────────────────────────────────────────────────────────────────
const ExampleReceipt = () => (
  <div className="vx-receipt" aria-hidden="true">
    <div className="vx-receipt-head">
      <span>Warehouse receipt</span>
    </div>
    <div className="vx-receipt-body">
      <div className="vx-qr-frame">
        <QrCode value={`${window.location.origin}/verify`} size={150} label="QR code of a 2tume receipt" />
        <span className="vx-laser" />
        <span className="vx-corner vx-tl" /><span className="vx-corner vx-tr" />
        <span className="vx-corner vx-bl" /><span className="vx-corner vx-br" />
      </div>
      <div className="vx-lines">
        <div className="vx-line" style={{ width: '70%' }} />
        <div className="vx-line" style={{ width: '90%' }} />
        <div className="vx-line" style={{ width: '55%' }} />
        <div className="vx-stamp"><ShieldCheck size={14} /> Verifiable</div>
      </div>
    </div>
  </div>
);

export const VerifyHero = ({ serial, setSerial, onSubmit, onScan, scanSupported, compact }) => {
  const arrived = useArrived();
  const fade = (d) => ({ opacity: arrived ? 1 : 0, transform: arrived ? 'none' : 'translateY(14px)',
    transition: `opacity .8s ${EASE} ${d}ms, transform .8s ${EASE} ${d}ms` });

  const form = (
    <form onSubmit={onSubmit} className="vx-form" style={fade(compact ? 100 : 380)}>
      <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
        <span style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'rgba(11,27,43,0.4)' }}>
          <Search size={17} />
        </span>
        <input value={serial} onChange={e => setSerial(e.target.value)} aria-label="Receipt number or link"
          placeholder="Receipt number or link, e.g. WR-00001" className="vx-input" />
      </div>
      {scanSupported && (
        <button type="button" onClick={onScan} className="vx-btn vx-btn-ghost" aria-label="Scan a QR code with the camera">
          <ScanLine size={17} /> Scan QR
        </button>
      )}
      <button type="submit" className="vx-btn vx-btn-solid">Verify <ArrowRight size={16} /></button>
    </form>
  );

  return (
    <section className={`vx-hero${compact ? ' vx-hero-compact' : ''}`}>
      <div aria-hidden="true" className="vx-grid" />
      <TradeNetwork className="live-network vx-network" density={0.7} />
      <div aria-hidden="true" className="vx-glow" />

      <div className="vx-hero-inner">
        <div style={{ minWidth: 0 }}>
          <div style={{ ...mono, ...fade(0), fontSize: 11, letterSpacing: 2.6, textTransform: 'uppercase', color: AMBER, marginBottom: 16 }}>
            Receipt verification
          </div>
          <h1 style={{ ...serif, fontSize: compact ? 'clamp(30px, 3.6vw, 44px)' : 'clamp(38px, 5vw, 66px)', lineHeight: 1.02,
            fontWeight: 700, letterSpacing: '-0.03em', color: '#fff', margin: 0 }}>
            <RiseText text="Is it genuine?" play={arrived} />
            {!compact && <span style={{ color: AMBER, display: 'block' }}><RiseText text="Check in seconds." play={arrived} startIndex={3} /></span>}
          </h1>
          {!compact && (
            <p style={{ ...sans, ...fade(260), fontSize: 16.5, lineHeight: 1.7, color: ON_NAVY, margin: '20px 0 30px', maxWidth: 520 }}>
              Every 2tume warehouse receipt carries a QR code. Scan it, open its link or type its number:
              the register tells you at once whether it is real and whether the goods are still held. No account needed.
            </p>
          )}
          <div style={{ marginTop: compact ? 22 : 0 }}>{form}</div>
          {!compact && (
            <div className="vx-ways" style={fade(500)}>
              <span><ScanLine size={15} /> Scan the QR code</span>
              <span><Link2 size={15} /> Open the link on the receipt</span>
              <span><Keyboard size={15} /> Type the number</span>
            </div>
          )}
        </div>
        {!compact && <div style={fade(300)}><ExampleReceipt /></div>}
      </div>
      <style>{VX_CSS}</style>
    </section>
  );
};

// ── Guide (no receipt yet) ───────────────────────────────────────────────────
const STEPS = [
  { icon: ScanLine, title: 'Scan or type', body: 'Point your phone at the QR code on the receipt or the bag, or type the receipt number.' },
  { icon: Database, title: 'We read the register', body: 'The page checks the warehouse register directly, not a copy or a PDF.' },
  { icon: BadgeCheck, title: 'You see the truth', body: 'Genuine or not, where the goods are kept, their grade and quality results.' },
];

const LINKS = [
  { to: '/shop', icon: Warehouse, title: 'Browse graded lots', body: 'Every lot in the shop is backed by a receipt.' },
  { to: '/auctions', icon: Gavel, title: 'Live auctions', body: 'Bid on lots whose grade you can check here.' },
  { to: '/contactus', icon: MessageCircle, title: 'Issue receipts with 2tume', body: 'Warehouses and cooperatives: put a QR on every receipt.' },
];

export const VerifyGuide = () => (
  <div style={{ display: 'grid', gap: 22 }}>
    <div className="vx-steps">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        return (
          <div key={s.title} className="vx-step rv-in" style={{ animationDelay: `${120 + i * 120}ms` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
              <span className="vx-step-icon"><Icon size={21} strokeWidth={1.8} /></span>
              <span style={{ ...mono, fontSize: 30, fontWeight: 700, color: 'rgba(11,27,43,0.08)' }}>{String(i + 1).padStart(2, '0')}</span>
            </div>
            <h3 style={{ ...serif, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: INK, margin: '0 0 8px' }}>{s.title}</h3>
            <p style={{ ...sans, fontSize: 14, lineHeight: 1.65, color: MUTED, margin: 0 }}>{s.body}</p>
          </div>
        );
      })}
    </div>

    <div className="vx-links rv-in" style={{ animationDelay: '420ms' }}>
      {LINKS.map(l => {
        const Icon = l.icon;
        return (
          <Link key={l.to} to={l.to} className="vx-link">
            <span className="vx-link-icon"><Icon size={18} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ ...sans, fontSize: 14.5, fontWeight: 600, color: INK, display: 'block' }}>{l.title}</span>
              <span style={{ ...sans, fontSize: 12.5, color: MUTED }}>{l.body}</span>
            </span>
            <ArrowRight size={16} className="vx-link-arrow" />
          </Link>
        );
      })}
    </div>
  </div>
);

// ── Share a receipt that was found ───────────────────────────────────────────
export const ShareReceipt = ({ serial, commodity }) => {
  const url = verifyUrl(serial);
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { window.prompt('Copy this link:', url); }
  };
  const share = () => navigator.share({ title: `Receipt ${serial}`, text: `Check warehouse receipt ${serial}${commodity ? ` (${commodity})` : ''} on 2tume`, url })
    .catch(() => { /* closed by the user */ });

  return (
    <section className="vx-share rv-in" style={{ animationDelay: '460ms' }}>
      <div className="vx-share-qr">
        <QrCode value={url} size={168} label={`QR code for receipt ${serial}`} />
        <div style={{ ...mono, fontSize: 11, letterSpacing: 1.6, color: MUTED, marginTop: 12, textAlign: 'center' }}>{serial}</div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ ...mono, fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase', color: ORANGE, marginBottom: 10 }}>Share this receipt</div>
        <h3 style={{ ...serif, fontSize: 'clamp(24px, 2.6vw, 30px)', fontWeight: 600, letterSpacing: '-0.02em', color: INK, margin: '0 0 8px', lineHeight: 1.1 }}>
          Let a buyer or a bank check it themselves.
        </h3>
        <p style={{ ...sans, fontSize: 14, lineHeight: 1.65, color: MUTED, margin: '0 0 16px', maxWidth: 440 }}>
          This QR code and this link always open the live record of receipt {serial}, never a copy that can be edited.
        </p>
        <div className="vx-url">
          <Link2 size={15} style={{ flexShrink: 0, color: MUTED }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url}</span>
        </div>
        <div className="vx-actions">
          <button type="button" onClick={copy} className="vx-act vx-act-main">
            {copied ? <><Check size={16} /> Link copied</> : <><Copy size={16} /> Copy link</>}
          </button>
          {canShare && <button type="button" onClick={share} className="vx-act"><Share2 size={16} /> Share</button>}
          <button type="button" onClick={() => downloadQr(url, `2tume-receipt-${serial}`)} className="vx-act"><Download size={16} /> Download QR</button>
          <button type="button" onClick={() => window.print()} className="vx-act"><Printer size={16} /> Print</button>
        </div>
      </div>
    </section>
  );
};

// ── Not found ────────────────────────────────────────────────────────────────
export const NotFoundHelp = ({ onScan, scanSupported }) => (
  <div className="vx-help rv-in" style={{ animationDelay: '200ms' }}>
    {scanSupported && (
      <button type="button" onClick={onScan} className="vx-link" style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit' }}>
        <span className="vx-link-icon"><ScanLine size={18} /></span>
        <span style={{ flex: 1 }}>
          <span style={{ ...sans, fontSize: 14.5, fontWeight: 600, color: INK, display: 'block' }}>Scan the QR code instead</span>
          <span style={{ ...sans, fontSize: 12.5, color: MUTED }}>It avoids typing mistakes (0 and O, 1 and I).</span>
        </span>
      </button>
    )}
    <div className="vx-link" style={{ cursor: 'default' }}>
      <span className="vx-link-icon"><Keyboard size={18} /></span>
      <span style={{ flex: 1 }}>
        <span style={{ ...sans, fontSize: 14.5, fontWeight: 600, color: INK, display: 'block' }}>Check the format</span>
        <span style={{ ...sans, fontSize: 12.5, color: MUTED }}>Receipt numbers look like WR-00012, printed at the top of the receipt.</span>
      </span>
    </div>
    <Link to="/contactus" className="vx-link">
      <span className="vx-link-icon"><MessageCircle size={18} /></span>
      <span style={{ flex: 1 }}>
        <span style={{ ...sans, fontSize: 14.5, fontWeight: 600, color: INK, display: 'block' }}>Report a suspicious receipt</span>
        <span style={{ ...sans, fontSize: 12.5, color: MUTED }}>Tell us where you got it. We will check with the warehouse.</span>
      </span>
      <ArrowRight size={16} className="vx-link-arrow" />
    </Link>
  </div>
);

// ── Styles ───────────────────────────────────────────────────────────────────
const VX_CSS = `
  .vx-hero { position: relative; overflow: hidden; background: ${NAVY}; color: #fff;
    padding: clamp(64px, 8vw, 104px) 24px clamp(56px, 7vw, 90px); }
  .vx-hero-compact { padding: clamp(44px, 5vw, 64px) 24px clamp(36px, 4vw, 52px); }
  .vx-hero-inner { position: relative; z-index: 2; max-width: 1180px; margin: 0 auto; display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: clamp(32px, 5vw, 80px); align-items: center; }
  .vx-hero-compact .vx-hero-inner { grid-template-columns: minmax(0, 1fr); max-width: 900px; }
  .vx-grid { position: absolute; inset: 0; pointer-events: none; opacity: .45;
    background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
    background-size: 56px 56px; animation: vxPan 40s linear infinite;
    mask-image: radial-gradient(ellipse 80% 90% at 70% 40%, #000 30%, transparent 80%);
    -webkit-mask-image: radial-gradient(ellipse 80% 90% at 70% 40%, #000 30%, transparent 80%); }
  .vx-network { mask-image: linear-gradient(90deg, rgba(0,0,0,0.15), rgba(0,0,0,0.3) 40%, #000 75%);
    -webkit-mask-image: linear-gradient(90deg, rgba(0,0,0,0.15), rgba(0,0,0,0.3) 40%, #000 75%); }
  .vx-glow { position: absolute; width: 620px; height: 620px; right: -160px; top: -260px; border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, rgba(210,78,12,0.3), transparent 65%); filter: blur(20px); animation: liveDrift 14s ease-in-out infinite alternate; }

  .vx-form { display: flex; gap: 10px; flex-wrap: wrap; max-width: 640px; }
  .vx-input { font-family: 'JetBrains Mono', monospace; width: 100%; padding: 16px 18px 16px 46px; border-radius: 12px; border: 1.5px solid transparent;
    font-size: 15px; color: ${INK}; background: #fff; outline: none; box-sizing: border-box; transition: box-shadow .25s ease, border-color .25s ease; }
  .vx-input:focus { border-color: ${ORANGE}; box-shadow: 0 0 0 4px rgba(210,78,12,0.25); }
  .vx-btn { font-family: 'Inter', sans-serif; display: inline-flex; align-items: center; gap: 8px; padding: 15px 22px; border-radius: 12px;
    font-size: 14.5px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: all .25s ${EASE}; }
  .vx-btn-solid { border: none; background: ${ORANGE}; color: #fff; }
  .vx-btn-solid:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(210,78,12,0.4); }
  .vx-btn-ghost { border: 1.5px solid rgba(255,255,255,0.3); background: rgba(255,255,255,0.06); color: #fff; }
  .vx-btn-ghost:hover { background: rgba(255,255,255,0.14); }
  .vx-ways { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 22px; font-family: 'Inter', sans-serif; font-size: 13px; color: ${ON_NAVY}; }
  .vx-ways span { display: inline-flex; align-items: center; gap: 7px; }
  .vx-ways svg { color: ${AMBER}; }

  .vx-receipt { background: #fff; color: ${INK}; border-radius: 18px; padding: 20px; max-width: 400px; margin-left: auto;
    box-shadow: 0 40px 80px rgba(0,0,0,0.4); transform: rotate(2.5deg); animation: vxFloat 6s ease-in-out infinite; }
  .vx-receipt-head { display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 10.5px;
    letter-spacing: 1.6px; text-transform: uppercase; color: ${MUTED}; padding-bottom: 14px; border-bottom: 1.5px dashed ${BORDER}; margin-bottom: 18px; }
  .vx-receipt-body { display: flex; gap: 18px; align-items: center; }
  .vx-qr-frame { position: relative; padding: 12px; border-radius: 12px; background: #fff; flex-shrink: 0; overflow: hidden; }
  .vx-laser { position: absolute; left: 6px; right: 6px; height: 2px; top: 10px; border-radius: 2px;
    background: ${ORANGE}; box-shadow: 0 0 14px 3px rgba(210,78,12,0.55); animation: vxLaser 2.6s ease-in-out infinite; }
  .vx-corner { position: absolute; width: 18px; height: 18px; border: 3px solid ${ORANGE}; }
  .vx-tl { top: 0; left: 0; border-right: none; border-bottom: none; border-radius: 8px 0 0 0; }
  .vx-tr { top: 0; right: 0; border-left: none; border-bottom: none; border-radius: 0 8px 0 0; }
  .vx-bl { bottom: 0; left: 0; border-right: none; border-top: none; border-radius: 0 0 0 8px; }
  .vx-br { bottom: 0; right: 0; border-left: none; border-top: none; border-radius: 0 0 8px 0; }
  .vx-lines { flex: 1; display: grid; gap: 10px; }
  .vx-line { height: 9px; border-radius: 5px; background: rgba(11,27,43,0.08); }
  .vx-stamp { margin-top: 8px; display: inline-flex; align-items: center; gap: 6px; justify-self: start; padding: 6px 10px; border-radius: 100px;
    font-family: 'Inter', sans-serif; font-size: 11.5px; font-weight: 700; color: #1e5a8a; background: rgba(30,90,138,0.1);
    animation: vxStamp 2.6s ease-in-out infinite; }

  .vx-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .vx-step { background: ${WHITE}; border: 1px solid ${BORDER}; border-radius: 18px; padding: 24px; }
  .vx-step-icon { width: 46px; height: 46px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center;
    background: rgba(210,78,12,0.1); color: ${ORANGE}; }
  .vx-links, .vx-help { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .vx-help { max-width: 900px; margin: 26px auto 0; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
  .vx-link { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 14px; text-decoration: none;
    background: ${WHITE}; border: 1px solid ${BORDER}; transition: all .3s ${EASE}; }
  a.vx-link:hover, button.vx-link:hover { border-color: rgba(210,78,12,0.4); transform: translateY(-2px); box-shadow: 0 14px 30px rgba(11,27,43,0.08); }
  .vx-link-icon { width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
    background: rgba(11,27,43,0.05); color: ${INK}; }
  .vx-link-arrow { color: ${MUTED}; transition: transform .3s ${EASE}, color .3s ease; flex-shrink: 0; }
  .vx-link:hover .vx-link-arrow { transform: translateX(3px); color: ${ORANGE}; }

  .vx-share { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: clamp(22px, 4vw, 40px); align-items: center;
    padding: clamp(22px, 3.4vw, 34px); border-radius: 22px; background: ${WHITE}; border: 1px solid ${BORDER}; }
  .vx-share-qr { padding: 16px; border-radius: 16px; border: 1.5px dashed rgba(11,27,43,0.2); background: #fff; }
  .vx-url { display: flex; align-items: center; gap: 8px; padding: 11px 14px; border-radius: 10px; background: rgba(11,27,43,0.04);
    font-family: 'JetBrains Mono', monospace; font-size: 12.5px; color: ${INK}; margin-bottom: 14px; min-width: 0; }
  .vx-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .vx-act { font-family: 'Inter', sans-serif; display: inline-flex; align-items: center; gap: 7px; padding: 11px 16px; border-radius: 10px;
    font-size: 13.5px; font-weight: 600; cursor: pointer; border: 1px solid ${BORDER}; background: transparent; color: ${INK}; transition: all .25s ${EASE}; }
  .vx-act:hover { border-color: ${INK}; transform: translateY(-1px); }
  .vx-act-main { background: ${NAVY}; border-color: ${NAVY}; color: #fff; }
  .vx-act-main:hover { background: #000; }

  @keyframes vxPan { from { background-position: 0 0, 0 0; } to { background-position: 56px 56px, 56px 56px; } }
  @keyframes vxLaser { 0%, 100% { top: 10px; } 50% { top: calc(100% - 12px); } }
  @keyframes vxFloat { 0%, 100% { transform: rotate(2.5deg) translateY(0); } 50% { transform: rotate(1.5deg) translateY(-10px); } }
  @keyframes vxStamp { 0%, 60% { opacity: .35; transform: scale(.94); } 75%, 100% { opacity: 1; transform: none; } }

  @media (max-width: 900px) {
    .vx-hero-inner { grid-template-columns: minmax(0, 1fr); }
    .vx-receipt { margin: 8px auto 0; }
    .vx-steps, .vx-links, .vx-help { grid-template-columns: 1fr; }
  }
  @media (max-width: 620px) {
    .vx-share { grid-template-columns: 1fr; justify-items: start; }
  }
  @media print {
    .vx-actions, .live-feed, header { display: none !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    .vx-grid, .vx-glow, .vx-laser, .vx-receipt, .vx-stamp { animation: none !important; }
  }
`;


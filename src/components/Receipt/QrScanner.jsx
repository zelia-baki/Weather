import React, { useEffect, useRef, useState } from 'react';
import { INK, GREEN, MUTED, sans, serif, EASE } from '../Shop/storefront';

import { FOREST } from '../Shop/storefront';
// =============================================================================
//  src/components/Receipt/QrScanner.jsx — scan a receipt's QR with the camera
//
//  Uses the browser's built-in BarcodeDetector (Chrome / Edge / Android):
//  no library to download. Where it is missing (Safari, Firefox), the button
//  is simply not shown — and the phone's own camera app opens the QR link
//  directly anyway.
// =============================================================================

export const canScanQr = () =>
  typeof window !== 'undefined' && 'BarcodeDetector' in window && Boolean(navigator.mediaDevices?.getUserMedia);

const QrScanner = ({ onResult, onClose }) => {
  const videoRef = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream;
    let frame;
    let stopped = false;

    const start = async () => {
      try {
        // eslint-disable-next-line no-undef
        const detector = new BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        const video = videoRef.current;
        if (!video || stopped) return;
        video.srcObject = stream;
        await video.play();

        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await detector.detect(video);
            if (codes[0]?.rawValue) { onResult(codes[0].rawValue); return; }
          } catch { /* a frame that cannot be read: try the next one */ }
          frame = requestAnimationFrame(tick);
        };
        tick();
      } catch (err) {
        setError(err?.name === 'NotAllowedError'
          ? 'Camera access was refused. Allow it in your browser settings, or type the number instead.'
          : 'The camera could not be started on this device. Type the number instead.');
      }
    };
    start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [onResult]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Scan a QR code" onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(31,58,42,0.82)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 420, background: '#fbf8f2', borderRadius: 24,
        padding: 24, boxShadow: '0 40px 80px rgba(0,0,0,0.3)', animation: `qsIn .5s ${EASE}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ ...serif, fontSize: 26, color: INK, fontWeight: 500, margin: 0 }}>Scan the QR code</h2>
          <button type="button" onClick={onClose} aria-label="Close"
            style={{ border: 'none', background: 'none', fontSize: 24, color: MUTED, cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>

        {error ? (
          <p style={{ ...sans, fontSize: 14.5, color: MUTED, lineHeight: 1.6, margin: 0 }}>{error}</p>
        ) : (
          <div style={{ position: 'relative', aspectRatio: '1', borderRadius: 18, overflow: 'hidden', background: FOREST }}>
            <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            {/* Viewfinder */}
            <div aria-hidden="true" style={{ position: 'absolute', inset: '16%', borderRadius: 18,
              boxShadow: '0 0 0 999px rgba(31,58,42,0.45)', border: `2px solid ${GREEN}` }}>
              <span className="qs-line" />
            </div>
          </div>
        )}
        <p style={{ ...sans, fontSize: 13, color: MUTED, textAlign: 'center', margin: '14px 0 0' }}>
          Hold the receipt’s QR code inside the frame.
        </p>
      </div>
      <style>{`
        .qs-line { position: absolute; left: 8%; right: 8%; height: 2px; background: #e2b77c; box-shadow: 0 0 12px #e2b77c;
          animation: qsScan 2s ease-in-out infinite alternate; }
        @keyframes qsScan { from { top: 8%; } to { top: 92%; } }
        @keyframes qsIn { from { opacity: 0; transform: translateY(16px) scale(.98); } to { opacity: 1; transform: none; } }
      `}</style>
    </div>
  );
};

export default QrScanner;

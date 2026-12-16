import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../axiosInstance';
import PaymentModal from '../Payment/PaymentModal';
import { orderPaymentProvider } from '../Payment/paymentProviders';
import {
  WHITE, INK, GREEN, GREEN_HOVER, BORDER, MUTED, FAINT, BROWN_TINT, RUST,
  SUCCESS, success, sans, serif, mono, fmtPrice, fmtQty, fmtUnit,
} from './storefront';

// =============================================================================
//  /shop/orders — mes commandes : boutique et lots remportés aux enchères.
//  Une commande en attente (ou dont le paiement a échoué) se paie ici, par
//  Mobile Money ou carte, sans repasser par le panier. ?pay=<id> ouvre le
//  paiement de cette commande directement (lien « Pay now » d'un lot gagné).
// =============================================================================

const STATUS = {
  pending:        { label: 'Awaiting payment', tone: 'due' },
  payment_failed: { label: 'Payment not completed', tone: 'due' },
  paid:           { label: 'Paid', tone: 'ok' },
  shipped:        { label: 'Shipped', tone: 'ok' },
  delivered:      { label: 'Delivered', tone: 'ok' },
  cancelled:      { label: 'Cancelled', tone: 'muted' },
  refunded:       { label: 'Refunded', tone: 'muted' },
};
const PAYABLE = new Set(['pending', 'payment_failed']);

const pillStyle = (tone) => ({
  ...sans, display: 'inline-block', padding: '4px 11px', borderRadius: 100, fontSize: 12, fontWeight: 600,
  ...(tone === 'ok' ? { background: success(0.1), color: SUCCESS }
    : tone === 'due' ? { background: 'rgba(180,83,9,0.1)', color: RUST }
      : { background: BROWN_TINT, color: MUTED }),
});

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

const OrderCard = ({ order, onPay }) => {
  const st = STATUS[order.status] || { label: order.status, tone: 'muted' };
  const fromAuction = order.items?.some((i) => i.auction_lot_id);
  const payable = PAYABLE.has(order.status);
  return (
    <article style={{ background: WHITE, border: `1px solid ${payable ? 'rgba(180,83,9,0.35)' : BORDER}`, borderRadius: 20, padding: '20px 22px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <span style={{ ...mono, fontSize: 13, color: FAINT }}>#{order.id}</span>
          <span style={{ ...sans, fontSize: 13, color: MUTED, marginLeft: 10 }}>{fmtDate(order.date_created)}</span>
          {fromAuction && <span style={{ ...sans, fontSize: 12, color: MUTED, marginLeft: 10 }}>· Auction lot</span>}
        </div>
        <span style={pillStyle(st.tone)}>{st.label}</span>
      </div>

      {(order.items || []).map((it) => (
        <div key={it.id} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: '8px 0' }}>
          {it.product_image
            ? <img src={it.product_image} alt="" style={{ width: 48, height: 48, borderRadius: 12, objectFit: 'cover' }} />
            : <span style={{ width: 48, height: 48, borderRadius: 12, background: BROWN_TINT, flexShrink: 0 }} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ ...sans, fontSize: 14.5, color: INK, fontWeight: 600 }}>{it.product_name}</div>
            <div style={{ ...sans, fontSize: 13, color: MUTED }}>
              {fmtQty(it.quantity)} {fmtUnit(it.unit)} × {fmtPrice(it.unit_price)} {order.currency}
            </div>
          </div>
          {it.auction_lot_id && (
            <Link to={`/auction/lot/${it.auction_lot_id}`} style={{ ...sans, fontSize: 13, color: GREEN, textDecoration: 'none' }}>View lot</Link>
          )}
        </div>
      ))}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        borderTop: `1px solid ${BORDER}`, marginTop: 10, paddingTop: 14 }}>
        <div>
          <span style={{ ...sans, fontSize: 13, color: MUTED }}>Total </span>
          <span style={{ ...serif, fontSize: 22, color: INK, fontWeight: 600 }}>{fmtPrice(order.total_amount)} {order.currency}</span>
        </div>
        {payable && (
          <button type="button" onClick={() => onPay(order)}
            onMouseEnter={(e) => { e.currentTarget.style.background = GREEN_HOVER; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = GREEN; }}
            style={{ ...sans, padding: '12px 24px', borderRadius: 100, border: 'none', background: GREEN, color: '#fff',
              fontWeight: 600, fontSize: 14.5, cursor: 'pointer' }}>
            {order.status === 'payment_failed' ? 'Try paying again' : 'Pay now'} · {fmtPrice(order.total_amount)} {order.currency}
          </button>
        )}
      </div>
    </article>
  );
};

const MyOrders = () => {
  const loggedIn = !!localStorage.getItem('token');
  const [params, setParams] = useSearchParams();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);
  const [paying, setPaying] = useState(null);

  const load = useCallback(() => {
    if (!loggedIn) return;
    axiosInstance.get('/api/ecommerce/orders/mine')
      .then((res) => setOrders(Array.isArray(res.data) ? res.data : []))
      .catch(() => setError('Your orders could not be loaded. Please try again.'));
  }, [loggedIn]);
  useEffect(load, [load]);

  // ?pay=<id> : ouvre directement le paiement de cette commande
  useEffect(() => {
    const id = params.get('pay');
    if (!id || !orders) return;
    const order = orders.find((o) => String(o.id) === id && PAYABLE.has(o.status));
    if (order) setPaying(order);
    params.delete('pay'); setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  const provider = useMemo(() => (paying ? orderPaymentProvider(paying.id) : null), [paying]);
  const due = (orders || []).filter((o) => PAYABLE.has(o.status));

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '56px 20px 120px' }}>
      <p style={{ ...sans, fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', color: FAINT, margin: '0 0 10px' }}>Your account</p>
      <h1 style={{ ...serif, fontSize: 'clamp(30px, 4vw, 44px)', color: INK, margin: '0 0 8px', lineHeight: 1.1, fontWeight: 600 }}>My orders</h1>
      <p style={{ ...sans, fontSize: 15, color: MUTED, margin: '0 0 30px' }}>Shop orders and the auction lots you won, in one place.</p>

      {!loggedIn && (
        <p style={{ ...sans, fontSize: 15, color: INK }}>
          <Link to="/login" state={{ from: '/shop/orders' }} style={{ color: GREEN, fontWeight: 600 }}>Sign in</Link> to see your orders.
        </p>
      )}
      {error && <p style={{ ...sans, color: '#b42318' }}>{error}</p>}
      {loggedIn && !orders && !error && <p style={{ ...sans, color: MUTED }}>Loading your orders…</p>}
      {orders && orders.length === 0 && (
        <p style={{ ...sans, fontSize: 15, color: MUTED }}>
          No order yet. <Link to="/shop" style={{ color: GREEN, fontWeight: 600 }}>Browse the shop</Link>
        </p>
      )}

      {due.length > 0 && (
        <div style={{ ...sans, fontSize: 14, color: RUST, background: 'rgba(180,83,9,0.08)', borderRadius: 14, padding: '12px 16px', marginBottom: 18 }}>
          {due.length === 1 ? '1 order is' : `${due.length} orders are`} waiting for payment.
          Won auction lots must be paid before their deadline.
        </div>
      )}

      <div style={{ display: 'grid', gap: 16 }}>
        {(orders || []).map((o) => <OrderCard key={o.id} order={o} onPay={setPaying} />)}
      </div>

      {paying && (
        <PaymentModal variant="storefront"
          isOpen={!!paying}
          onClose={() => { setPaying(null); load(); }}
          title={`Order #${paying.id}`}
          prices={{ [paying.currency]: paying.total_amount }}
          defaultCurrency={paying.currency}
          provider={provider}
          onSuccess={load}
        />
      )}
    </div>
  );
};

export default MyOrders;

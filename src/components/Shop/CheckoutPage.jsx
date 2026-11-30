import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import PaymentModal from '../Payment/PaymentModal';
import { shopCheckoutProvider } from '../Payment/paymentProviders';
import axiosInstance from '../../axiosInstance';
import { clearPaymentReturn } from '../../utils/paymentReturn';
import { useRegionalPricing, useLocalPrice, COUNTRIES } from '../../utils/region';
import { BRAND } from '../../brand';
import { LotPlaceholder } from './LotCard';
import {
  BG, WHITE, SAND, INK, BROWN, GREEN, GREEN_HOVER, RUST, BORDER, MUTED, FAINT, BROWN_TINT, GREEN_TINT,
  sans, serif, mono, EASE, fmtPrice, fmtUnit, fmtQty, plural,
} from './storefront';

import { accent } from './storefront';
// Paiement par carte : DPO s'ouvre dans cet onglet puis revient ici
// (?paid=<token> ou ?payment=cancelled) — plus d'onglet à retrouver.
const CHECKOUT_PATH = '/shop/checkout';
const FORM_KEY = 'shop_checkout_form';
const PAID_SCOPE_KEY = 'shop_checkout_paid_currency';   // '' = whole cart
const RESUME_POLL_MS = 4000;
const RESUME_MAX_MS = 3 * 60 * 1000;

const readReturn = () => {
  const params = new URLSearchParams(window.location.search);
  const paid = params.get('paid');
  const cancelled = params.get('payment') === 'cancelled';
  if (paid || cancelled) window.history.replaceState(null, '', window.location.pathname);
  return paid ? { token: paid } : cancelled ? { cancelled: true } : null;
};

// =============================================================================
//  src/components/Shop/CheckoutPage.jsx — the cart and checkout
//
//  Layout: on the left, "1 · Your items" then "2 · Delivery details"; on the
//  right, a sticky summary with the total and the pay button.
//
//  · + / − move by one STEP of the product (cart increment/decrement), never
//    by one unit: on a 5 kg-step bulk lot, "+1" made a quantity the server
//    refused.
//  · A single lot is frozen: no + or −, only "Remove".
//  · A mixed-currency cart is blocked HERE, before the form is filled in.
//  · REGIONAL PRICES: the cart keeps BASE prices. This page shows the price
//    for the delivery country (same computation as the server) and sends
//    shipping_country at checkout. The server recomputes the amount charged.
// =============================================================================

const fmt = (n, min = 0) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: min, maximumFractionDigits: 3 });

const labelStyle = {
  ...sans, fontSize: 12, fontWeight: 500, color: MUTED, marginBottom: 7, display: 'block',
};

const inputStyle = {
  ...sans, width: '100%', padding: '13px 16px', borderRadius: 12, outline: 'none',
  border: `1px solid ${BORDER}`, fontSize: 14.5, color: INK, background: WHITE,
  transition: 'border-color .2s ease, box-shadow .2s ease, background .2s ease',
};

const stepBtn = (enabled) => ({
  ...sans, width: 34, height: 34, background: 'none', border: 'none', fontSize: 16,
  color: enabled ? INK : 'rgba(43,30,21,0.25)', cursor: enabled ? 'pointer' : 'not-allowed',
});

const Card = ({ step, title, children, aside }) => (
  <section style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22, overflow: 'hidden' }}>
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
      padding: '20px 24px', borderBottom: `1px solid ${BORDER}` }}>
      <h2 style={{ ...serif, fontSize: 24, color: INK, fontWeight: 500, margin: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ ...mono, fontSize: 11, width: 26, height: 26, borderRadius: '50%', display: 'inline-flex',
          alignItems: 'center', justifyContent: 'center', background: GREEN_TINT, color: GREEN }}>{step}</span>
        {title}
      </h2>
      {aside}
    </header>
    {children}
  </section>
);

const Field = ({ label, error, children }) => (
  <div>
    <label style={labelStyle}>{label}</label>
    {children}
    {error && <p style={{ ...sans, color: RUST, fontSize: 12, margin: '6px 0 0' }}>{error}</p>}
  </div>
);

/** A centred message page: thank-you, confirming, empty cart. */
const Message = ({ icon, title, children, action }) => (
  <div style={{ minHeight: '62vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '60px 24px' }}>
    <div style={{ maxWidth: 480, textAlign: 'center' }}>
      {icon}
      <h1 style={{ ...serif, fontSize: 'clamp(32px, 4vw, 44px)', color: INK, fontWeight: 500, margin: '22px 0 12px', lineHeight: 1.05 }}>
        {title}
      </h1>
      <div style={{ ...sans, fontSize: 15, color: MUTED, lineHeight: 1.7 }}>{children}</div>
      {action && <div style={{ marginTop: 28 }}>{action}</div>}
    </div>
  </div>
);

const PrimaryLink = ({ to, children }) => (
  <Link to={to} style={{ ...sans, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '14px 26px',
    borderRadius: 100, background: GREEN, color: '#fff', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
    {children} <span>→</span>
  </Link>
);

const IconCircle = ({ children, tone = GREEN }) => (
  <div style={{ width: 68, height: 68, borderRadius: '50%', margin: '0 auto', display: 'flex', alignItems: 'center',
    justifyContent: 'center', background: tone === GREEN ? GREEN_TINT : BROWN_TINT }}>
    {children}
  </div>
);

/** "1 × 1,000 kg" when the unit is itself a quantity, "4 kg" otherwise. */
const qtyLabel = (qty, unit) => (/^\d/.test(String(unit ?? '').trim())
  ? `${fmtQty(qty)} × ${fmtUnit(unit)}`
  : `${fmtQty(qty)} ${unit ?? ''}`.trim());

// ── One cart line ────────────────────────────────────────────────────────────
const CartLine = ({ item, first, unitPrice }) => {
  const { increment, decrement, removeItem, canIncrease, canDecrease } = useCart();
  const { local } = useLocalPrice();
  const lp = local(item.price, item.currency);
  const [broken, setBroken] = useState(false);
  const isLot = item.sale_mode === 'lot';
  const lineTotal = unitPrice * item.quantity;

  return (
    <div className="co-line" style={{ display: 'grid', gridTemplateColumns: '84px 1fr auto', gap: 18, alignItems: 'center',
      padding: '20px 24px', borderTop: first ? 'none' : `1px solid ${BORDER}` }}>

      <div style={{ position: 'relative', width: 84, height: 84, borderRadius: 14, background: SAND, overflow: 'hidden' }}>
        {item.image && !broken
          ? <img src={item.image} alt={item.name} onError={() => setBroken(true)}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
          : <div style={{ transform: 'scale(0.55)', transformOrigin: 'center', position: 'absolute', inset: '-40%' }}>
              <LotPlaceholder />
            </div>}
      </div>

      <div style={{ minWidth: 0 }}>
        <div style={{ ...serif, fontSize: 21, color: INK, lineHeight: 1.15, marginBottom: 4,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.name}
        </div>
        <div style={{ ...sans, fontSize: 12.5, color: FAINT, marginBottom: 12 }}>
          {lp?.converted ? `${fmtPrice(lp.amount)} ${lp.currency}` : `${fmtPrice(unitPrice)} ${item.currency}`} / {fmtUnit(item.unit)}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          {isLot ? (
            // A lot cannot be split: show what it is, not a picker that suggests half of it.
            <span style={{ ...sans, fontSize: 11.5, fontWeight: 600, padding: '6px 12px', borderRadius: 100,
              background: BROWN_TINT, color: BROWN }}>
              Whole lot · {qtyLabel(item.quantity, item.unit)}
            </span>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${BORDER}`, borderRadius: 100, background: WHITE }}>
              <button onClick={() => decrement(item.product_id)} disabled={!canDecrease(item)}
                aria-label="Decrease quantity" style={stepBtn(canDecrease(item))}>−</button>
              <span style={{ ...sans, fontSize: 13, fontWeight: 600, padding: '0 8px', color: INK, minWidth: 54, textAlign: 'center', whiteSpace: 'nowrap' }}>
                {qtyLabel(item.quantity, item.unit)}
              </span>
              <button onClick={() => increment(item.product_id)} disabled={!canIncrease(item)}
                aria-label="Increase quantity" style={stepBtn(canIncrease(item))}>+</button>
            </div>
          )}
          <button onClick={() => removeItem(item.product_id)} className="co-remove"
            style={{ ...sans, fontSize: 12.5, color: FAINT, background: 'none', border: 'none', cursor: 'pointer',
              padding: 0, textDecoration: 'underline', textUnderlineOffset: 3 }}>
            Remove
          </button>
        </div>

        {item.order_step > 1 && !isLot && (
          <p style={{ ...sans, fontSize: 11.5, color: FAINT, margin: '8px 0 0' }}>
            Sold in steps of {qtyLabel(item.order_step, item.unit)}.
          </p>
        )}
      </div>

      <div style={{ ...sans, fontSize: 16, fontWeight: 600, color: INK, whiteSpace: 'nowrap', textAlign: 'right' }}>
        {lp?.converted ? fmtPrice(lp.amount * item.quantity) : fmtPrice(lineTotal)}
        <div style={{ fontSize: 11.5, fontWeight: 400, color: FAINT }}>{lp?.converted ? lp.currency : item.currency}</div>
        {lp?.converted && (
          <div style={{ fontSize: 11, fontWeight: 400, color: FAINT, marginTop: 2 }}>{fmtPrice(lineTotal)} {item.currency}</div>
        )}
      </div>
    </div>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────
const CheckoutPage = () => {
  const { items, currency, currencies, hasMixedCurrency, clearCart, removeItem } = useCart();

  // A mixed cart is paid one currency at a time: the buyer picks which one
  // now, and the other lines stay in the cart for the next order.
  const [payCurrency, setPayCurrency] = useState(null);
  const activeCurrency = hasMixedCurrency
    ? (currencies.includes(payCurrency) ? payCurrency : currencies[0])
    : currency;
  const payItems = useMemo(
    () => (hasMixedCurrency ? items.filter(i => i.currency === activeCurrency) : items),
    [items, hasMixedCurrency, activeCurrency]);
  const laterItems = hasMixedCurrency ? items.filter(i => i.currency !== activeCurrency) : [];
  const { country, setCountry, region, priceFor } = useRegionalPricing();
  const { local, displayCurrency } = useLocalPrice();

  // Prix du pays de livraison, ligne par ligne, et total correspondant.
  const unitPriceOf = (item) => priceFor(item.price, item.currency) ?? item.price;
  const totalAmount = useMemo(
    () => Math.round(payItems.reduce((sum, i) => sum + unitPriceOf(i) * i.quantity, 0) * 100) / 100,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payItems, priceFor]
  );
  // Le formulaire survit à l'aller-retour chez DPO (paiement annulé → rien à ressaisir).
  const [form, setForm] = useState(() => {
    try {
      return { guest_name: '', email: '', phone_number: '', shipping_address: '',
               ...JSON.parse(sessionStorage.getItem(FORM_KEY) || '{}') };
    } catch {
      return { guest_name: '', email: '', phone_number: '', shipping_address: '' };
    }
  });
  const [errors, setErrors] = useState({});
  const [paying, setPaying] = useState(false);
  const [paidTotal, setPaidTotal] = useState(null);
  const [paidPhone, setPaidPhone] = useState(null);
  const [paymentReturn] = useState(readReturn);
  const [resumeStatus, setResumeStatus] = useState(
    paymentReturn?.token ? 'confirming' : paymentReturn?.cancelled ? 'cancelled' : null);

  useEffect(() => {
    try { sessionStorage.setItem(FORM_KEY, JSON.stringify(form)); } catch { /* stockage indisponible */ }
  }, [form]);

  // Once paid, empty the cart — or, for a partial (one-currency) payment, only
  // the lines of that currency. The scope survives the round trip to DPO.
  const settlePaid = () => {
    let scope = '';
    try { scope = sessionStorage.getItem(PAID_SCOPE_KEY) || ''; sessionStorage.removeItem(PAID_SCOPE_KEY); } catch { /* stockage indisponible */ }
    if (scope) items.filter(i => i.currency === scope).forEach(i => removeItem(i.product_id));
    else clearCart();
  };

  // Retour de DPO : on confirme le paiement puis on affiche le remerciement.
  useEffect(() => {
    if (!paymentReturn?.token) return;
    let stopped = false;
    const started = Date.now();
    const check = async () => {
      if (stopped) return;
      let data = null;
      try {
        data = (await axiosInstance.get(`/api/ecommerce/checkout/verify/${paymentReturn.token}`)).data;
      } catch (err) {
        console.warn('[Checkout] payment check failed, retrying', err);
      }
      if (stopped) return;
      if (data?.status === 'paid') {
        clearPaymentReturn();
        const order = data.order || {};
        setPaidTotal(`${fmt(order.total_amount ?? totalAmount, 2)} ${order.currency || currency}`);
        setPaidPhone(order.guest_phone || form.phone_number);
        settlePaid();
        try { sessionStorage.removeItem(FORM_KEY); } catch { /* stockage indisponible */ }
        setResumeStatus(null);
      } else if (data?.status === 'failed') {
        clearPaymentReturn();
        setResumeStatus('failed');
      } else if (Date.now() - started > RESUME_MAX_MS) {
        setResumeStatus('timeout');
      } else {
        setTimeout(check, RESUME_POLL_MS);
      }
    };
    check();
    return () => { stopped = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validate = () => {
    const e = {};
    if (!form.guest_name.trim())       e.guest_name = 'Name is required';
    if (!form.phone_number.trim())     e.phone_number = 'Phone number is required';
    if (!form.shipping_address.trim()) e.shipping_address = 'Shipping address is required';
    return e;
  };

  // Les mêmes moyens de paiement que les rapports invités (Mobile Money,
  // carte/DPO, Google Pay test) via le composant commun. Chaque tentative crée
  // la commande côté serveur, au prix recalculé par lui.
  const provider = useMemo(() => shopCheckoutProvider({
    items: payItems.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
    guest_name: form.guest_name,
    email: form.email,
    shipping_address: form.shipping_address,
    shipping_country: country,
  }), [payItems, form, country]);

  const handleSubmit = () => {
    if (payItems.length === 0) return;

    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    try { sessionStorage.setItem(PAID_SCOPE_KEY, hasMixedCurrency ? activeCurrency : ''); } catch { /* stockage indisponible */ }
    setPaying(true);
  };

  // Le panier n'est vidé qu'une fois le paiement confirmé : en cas d'abandon
  // l'acheteur retrouve sa commande intacte.
  const handlePaid = () => {
    setPaidTotal(`${fmt(totalAmount, 2)} ${activeCurrency}`);
    setPaidPhone(form.phone_number);
    settlePaid();
    try { sessionStorage.removeItem(FORM_KEY); } catch { /* stockage indisponible */ }
  };

  if (paidTotal) {
    return (
      <Message
        icon={<IconCircle><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></IconCircle>}
        title="Thank you for your order."
        action={<PrimaryLink to="/shop">Back to the shop</PrimaryLink>}>
        Your payment of <strong style={{ color: INK }}>{paidTotal}</strong> is confirmed. We&apos;ll contact you
        on <strong style={{ color: INK }}>{paidPhone || form.phone_number}</strong> to arrange delivery.
      </Message>
    );
  }

  if (resumeStatus === 'confirming') {
    return (
      <Message
        icon={<IconCircle><span className="co-spinner" /></IconCircle>}
        title="Confirming your payment…">
        DPO is confirming your payment. This page updates by itself, please keep it open.
        <style>{STYLES}</style>
      </Message>
    );
  }

  if (items.length === 0) {
    return (
      <Message
        icon={<IconCircle tone={BROWN}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={BROWN} strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg></IconCircle>}
        title="Your cart is empty."
        action={<PrimaryLink to="/shop">Browse the shop</PrimaryLink>}>
        Every lot in the shop is traced to the plot it grew on. Find one you like and it will wait for you here.
      </Message>
    );
  }

  const canPay = payItems.length > 0;
  // The amount charged is in the lots' currency; this is its value in the
  // buyer's own currency, for reference only.
  const localTotal = (() => {
    if (activeCurrency === displayCurrency || payItems.length === 0) return null;
    let sum = 0;
    for (const i of payItems) {
      const lp = local(i.price, i.currency);
      if (!lp?.converted) return null;
      sum += lp.amount * i.quantity;
    }
    return sum;
  })();
  const totalQty = items.length;

  return (
    <div style={{ padding: '36px 24px 110px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>

        <Link to="/shop" className="co-back" style={{ ...sans, fontSize: 13, color: MUTED, textDecoration: 'none', display: 'inline-block', marginBottom: 22 }}>
          ← Continue shopping
        </Link>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20, flexWrap: 'wrap', marginBottom: 36 }}>
          <h1 style={{ ...serif, fontSize: 'clamp(40px, 5vw, 62px)', color: INK, fontWeight: 500, margin: 0, lineHeight: 1 }}>
            Your <em style={{ color: GREEN }}>cart.</em>
          </h1>
          {/* Where the buyer is in the journey */}
          <ol aria-label="Checkout steps" style={{ display: 'flex', gap: 10, listStyle: 'none', margin: 0, padding: 0, ...sans, fontSize: 12.5 }}>
            {['Cart', 'Delivery', 'Payment'].map((s, i) => (
              <li key={s} style={{ display: 'flex', alignItems: 'center', gap: 10, color: i < 2 ? INK : FAINT }}>
                <span style={{ width: 22, height: 22, borderRadius: '50%', display: 'inline-flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 11, fontWeight: 600,
                  background: i < 2 ? GREEN : 'transparent', color: i < 2 ? '#fff' : FAINT,
                  border: i < 2 ? 'none' : `1px solid ${BORDER}` }}>{i + 1}</span>
                {s}
                {i < 2 && <span style={{ width: 22, height: 1, background: BORDER }} />}
              </li>
            ))}
          </ol>
        </div>

        {resumeStatus && (
          <div style={{ ...sans, fontSize: 13.5, lineHeight: 1.55, padding: '14px 18px', borderRadius: 14, marginBottom: 24,
            background: WHITE, border: `1px solid ${BORDER}`,
            borderLeft: `3px solid ${resumeStatus === 'cancelled' ? BROWN : RUST}`, color: INK }}>
            {resumeStatus === 'cancelled' && 'Payment cancelled: nothing was charged. Your cart is unchanged, you can try again.'}
            {resumeStatus === 'failed' && 'The payment was declined or cancelled. No money was taken. You can try again.'}
            {resumeStatus === 'timeout' && 'DPO has not confirmed your payment yet. If you were charged, we will contact you; otherwise you can try again.'}
          </div>
        )}

        {/* The block comes BEFORE the form, not after filling it in. */}
        {hasMixedCurrency && (
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', background: WHITE, border: `1px solid ${BORDER}`,
            borderRadius: 18, padding: '16px 20px', marginBottom: 24 }}>
            <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'inline-flex',
              alignItems: 'center', justifyContent: 'center', border: `1.5px solid ${RUST}`, color: RUST, ...serif, fontSize: 15, fontStyle: 'italic' }}>i</span>
            <div>
              <div style={{ ...sans, fontSize: 14, fontWeight: 600, color: INK, marginBottom: 2 }}>Your cart is in {currencies.join(' and ')}</div>
              <p style={{ ...sans, fontSize: 13.5, color: MUTED, margin: 0, lineHeight: 1.6 }}>
                Each order is paid in one currency. Pay one part now: the rest stays in your cart for a second order.
              </p>
            </div>
          </div>
        )}

        <div className="co-grid">
          <div style={{ display: 'grid', gap: 20 }}>
            <Card step="1" title="Your items" aside={<span style={{ ...sans, fontSize: 13, color: FAINT }}>{plural(totalQty, 'item')}</span>}>
              {items.map((item, i) => (
                <CartLine key={item.product_id} item={item} first={i === 0} unitPrice={unitPriceOf(item)} />
              ))}
            </Card>

            <Card step="2" title="Delivery details">
              <div className="co-form" style={{ padding: 24, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
                <Field label="Full name *" error={errors.guest_name}>
                  <input className="co-input" style={inputStyle} value={form.guest_name} placeholder="Jane Doe" autoComplete="name"
                    onChange={e => setForm({ ...form, guest_name: e.target.value })}/>
                </Field>
                <Field label="Phone number *" error={errors.phone_number}>
                  <input className="co-input" style={inputStyle} value={form.phone_number} placeholder="+256 7XX XXX XXX" autoComplete="tel"
                    onChange={e => setForm({ ...form, phone_number: e.target.value })}/>
                </Field>
                <Field label="Email (optional)">
                  <input className="co-input" style={inputStyle} type="email" value={form.email} placeholder="jane@example.com" autoComplete="email"
                    onChange={e => setForm({ ...form, email: e.target.value })}/>
                </Field>
                <Field label="Delivery country *">
                  <select className="co-input" style={{ ...inputStyle, cursor: 'pointer' }} value={country} onChange={e => setCountry(e.target.value)}>
                    {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </Field>
                <div style={{ gridColumn: '1 / -1' }}>
                  <Field label="Shipping address *" error={errors.shipping_address}>
                    <textarea className="co-input" rows={3} style={{ ...inputStyle, resize: 'none' }} value={form.shipping_address}
                      placeholder="Street, city, district" autoComplete="street-address"
                      onChange={e => setForm({ ...form, shipping_address: e.target.value })}/>
                  </Field>
                </div>
              </div>
            </Card>
          </div>

          {/* ── Summary ─────────────────────────────────────────────── */}
          <aside className="co-summary">
            <div style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 22, padding: 26,
              boxShadow: '0 24px 50px rgba(43,30,21,0.06)' }}>
              <h2 style={{ ...serif, fontSize: 24, color: INK, fontWeight: 500, margin: '0 0 18px' }}>Summary</h2>

              <div style={{ display: 'grid', gap: 10, ...sans, fontSize: 13.5, color: MUTED }}>
                {items.map(i => (
                  <div key={i.product_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.name}</span>
                    <span style={{ color: INK, whiteSpace: 'nowrap' }}>{fmtPrice(unitPriceOf(i) * i.quantity)} <span style={{ color: FAINT, fontSize: 12 }}>{i.currency}</span></span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Delivery</span><span>Arranged by phone</span>
                </div>
              </div>

              {hasMixedCurrency ? (
                // Two currencies cannot be added up: one subtotal each, and no grand total.
                <div style={{ margin: '20px 0 22px', paddingTop: 18, borderTop: `1px solid ${BORDER}`, display: 'grid', gap: 8 }}>
                  {currencies.map(cur => (
                    <div key={cur} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                      <span style={{ ...sans, fontSize: 13.5, color: MUTED }}>Subtotal in {cur}</span>
                      <span>
                        <span style={{ ...sans, fontSize: 20, fontWeight: 600, color: INK }}>
                          {fmtPrice(items.filter(i => i.currency === cur).reduce((sum, i) => sum + unitPriceOf(i) * i.quantity, 0))}
                        </span>
                        <span style={{ ...sans, fontSize: 12.5, color: MUTED }}> {cur}</span>
                      </span>
                    </div>
                  ))}
                  <div style={{ marginTop: 10 }}>
                    <div style={{ ...sans, fontSize: 12, color: FAINT, marginBottom: 8 }}>Pay now in</div>
                    <div role="radiogroup" aria-label="Currency to pay now" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 100,
                      border: `1px solid ${BORDER}` }}>
                      {currencies.map(cur => {
                        const on = cur === activeCurrency;
                        return (
                          <button key={cur} type="button" role="radio" aria-checked={on} onClick={() => setPayCurrency(cur)}
                            style={{ ...sans, flex: 1, padding: '9px 10px', borderRadius: 100, border: 'none', cursor: 'pointer',
                              fontSize: 13, fontWeight: 600, background: on ? GREEN : 'transparent', color: on ? '#fff' : MUTED,
                              transition: `all .3s ${EASE}` }}>
                            {cur}
                          </button>
                        );
                      })}
                    </div>
                    {laterItems.length > 0 && (
                      <p style={{ ...sans, fontSize: 12, color: FAINT, margin: '10px 0 0', lineHeight: 1.6 }}>
                        {plural(laterItems.length, 'item')} in {laterItems[0].currency} will stay in your cart.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12,
                  margin: '20px 0 22px', paddingTop: 18, borderTop: `1px solid ${BORDER}` }}>
                  <span style={{ ...sans, fontSize: 14, color: INK, fontWeight: 500 }}>Total</span>
                  <span>
                    <span style={{ ...sans, fontSize: 28, fontWeight: 600, color: INK, letterSpacing: -0.5 }}>{fmtPrice(totalAmount)}</span>
                    <span style={{ ...sans, fontSize: 13, color: MUTED }}> {currency}</span>
                  </span>
                </div>
              )}
              {localTotal != null && (
                <p style={{ ...sans, fontSize: 12.5, color: MUTED, margin: '-12px 0 18px', textAlign: 'right' }}>
                  ≈ {fmtPrice(localTotal)} {displayCurrency} at today’s rate
                </p>
              )}
              {region && (
                <p style={{ ...sans, fontSize: 12, color: FAINT, margin: '-12px 0 18px' }}>Prices for delivery to {region.name}.</p>
              )}

              <button onClick={handleSubmit} disabled={!canPay} className={canPay ? 'co-pay' : ''}
                style={{
                  ...sans, width: '100%', padding: '16px', borderRadius: 100, border: 'none',
                  background: canPay ? GREEN : 'rgba(43,30,21,0.1)', color: canPay ? '#fff' : FAINT,
                  fontWeight: 600, fontSize: 15, cursor: canPay ? 'pointer' : 'not-allowed', transition: `background .3s ${EASE}`,
                }}>
                {hasMixedCurrency
                  ? `Pay the ${activeCurrency} items · ${fmtPrice(totalAmount)} ${activeCurrency} →`
                  : 'Continue to payment →'}
              </button>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
                {['Mobile Money', 'Card', 'Google Pay'].map(m => (
                  <span key={m} style={{ ...sans, fontSize: 11.5, color: MUTED, padding: '5px 11px', borderRadius: 100, background: WHITE, border: `1px solid ${BORDER}` }}>{m}</span>
                ))}
              </div>
              <p style={{ ...sans, fontSize: 12, color: FAINT, textAlign: 'center', margin: '14px 0 0', lineHeight: 1.6 }}>
                Secure payment on the next step. Nothing is charged until you confirm.
              </p>
              <p style={{ ...sans, fontSize: 12, color: FAINT, textAlign: 'center', margin: '8px 0 0', lineHeight: 1.6 }}>
                By paying you agree to our <Link to="/terms" style={{ color: MUTED }}>Terms and Conditions</Link> and
                {' '}<Link to="/privacy" style={{ color: MUTED }}>Privacy Policy</Link>.
              </p>
            </div>
          </aside>
        </div>
      </div>

      <PaymentModal variant="storefront"
        isOpen={paying}
        onClose={() => setPaying(false)}
        title={`${BRAND.name} order · ${payItems.length} item${payItems.length > 1 ? 's' : ''}`}
        prices={{ [activeCurrency]: totalAmount }}
        defaultCurrency={activeCurrency}
        returnPath={CHECKOUT_PATH}
        phone={form.phone_number}
        email={form.email}
        provider={provider}
        onSuccess={handlePaid}
      />

      <style>{STYLES}</style>
    </div>
  );
};

const STYLES = `
  .co-grid { display: grid; grid-template-columns: 1fr 380px; gap: 28px; align-items: start; }
  .co-summary { position: sticky; top: 96px; }
  .co-input:focus { border-color: ${GREEN} !important; background: ${WHITE} !important; box-shadow: 0 0 0 3px ${accent(0.12)}; }
  .co-pay:hover { background: ${GREEN_HOVER} !important; }
  .co-remove:hover { color: ${RUST} !important; }
  .co-back:hover { color: ${INK} !important; }
  .co-spinner { width: 26px; height: 26px; border-radius: 50%; border: 2.5px solid ${accent(0.2)}; border-top-color: ${GREEN};
    animation: coSpin .9s linear infinite; }
  @keyframes coSpin { to { transform: rotate(360deg); } }
  @media (max-width: 960px) {
    .co-grid { grid-template-columns: 1fr; }
    .co-summary { position: static; }
  }
  @media (max-width: 600px) {
    .co-form { grid-template-columns: 1fr !important; }
    .co-line { grid-template-columns: 64px 1fr !important; }
    .co-line > :last-child { grid-column: 2; text-align: left !important; }
  }
`;

export default CheckoutPage;

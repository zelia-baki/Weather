// =============================================================================
//  WholesalePage — src/components/Shop/WholesalePage.jsx
//  Route: /wholesale (Nkusu storefront, in the place of the old "Verify" link)
//
//  An enquiry form for business buyers: roasters, cafés, importers, retailers,
//  manufacturers… They do not buy through the shop cart; they tell us who they
//  are and what they need, and we come back to them with an offer.
//
//  Sent with EmailJS through the same service and template as the Nkusu
//  contact form (components/main/ContactUs.jsx: phone, email, message), so it
//  lands in the same inbox with no backend change. The whole enquiry goes in
//  the "message" field, one line per answer.
// =============================================================================
import React, { useState } from 'react';
import emailjs from 'emailjs-com';
import PageHeader from './PageHeader';
import { COUNTRIES } from '../../utils/region';
import {
  INK, BROWN, GREEN, GREEN_HOVER, RUST, BORDER, MUTED, FAINT, WHITE, CREAM, GREEN_TINT,
  sans, serif, mono, EASE, accent,
} from './storefront';

// Same EmailJS service and template as ContactUs.jsx.
const EMAILJS = { service: 'service_3xq2aks', template: 'template_waiira7', key: 'Pt5g2EHR_AEyDF5NC' };

const BUYER_TYPES = [
  'Coffee roaster', 'Café, restaurant or hotel', 'Importer or distributor', 'Retailer or grocery',
  'Chocolate or food manufacturer', 'Office or corporate gifts', 'Other',
];
const PRODUCTS = ['Green coffee', 'Roasted coffee', 'Cocoa beans', 'Other commodities'];
const VOLUMES = ['Less than 100 kg', '100 to 500 kg', '500 kg to 1 tonne', '1 to 5 tonnes', 'More than 5 tonnes', 'Not sure yet'];
const FREQUENCIES = ['One-off order', 'Monthly', 'Quarterly', 'Each harvest'];

const EMPTY = {
  business: '', contact: '', email: '', phone: '', country: '', city: '', website: '',
  type: '', products: [], volume: '', frequency: '', message: '', company_site: '',   // company_site = honeypot
};

const PROMISES = [
  ['Traced to the plot', 'Every lot keeps the address of the farm it came from, mapped and checked against the 2020 canopy.'],
  ['EUDR documentation', 'Due diligence statements and plot maps ready for your importer or your own compliance file.'],
  ['Volume pricing', 'Prices set on your volume and delivery country, with samples before the first order.'],
];

const label = { ...sans, fontSize: 12.5, fontWeight: 600, color: INK, display: 'block', marginBottom: 8 };
const input = (bad) => ({
  ...sans, width: '100%', boxSizing: 'border-box', fontSize: 15, color: INK, background: WHITE,
  padding: '13px 16px', borderRadius: 12, border: `1px solid ${bad ? RUST : BORDER}`, outline: 'none',
  transition: `border-color .2s ${EASE}, box-shadow .2s ${EASE}`,
});

const Field = ({ name, title, required, error, hint, children }) => (
  <div>
    <label htmlFor={name} style={label}>{title}{required && <span style={{ color: RUST }}> *</span>}</label>
    {children}
    {error ? <p style={{ ...sans, fontSize: 12, color: RUST, margin: '6px 0 0' }}>{error}</p>
      : hint ? <p style={{ ...sans, fontSize: 12, color: FAINT, margin: '6px 0 0' }}>{hint}</p> : null}
  </div>
);

const Choice = ({ active, onClick, children }) => (
  <button type="button" onClick={onClick} aria-pressed={active}
    style={{ ...sans, fontSize: 13.5, fontWeight: 500, padding: '10px 16px', borderRadius: 100, cursor: 'pointer',
      border: `1px solid ${active ? BROWN : BORDER}`, background: active ? BROWN : WHITE, color: active ? '#fff' : MUTED,
      transition: `all .25s ${EASE}` }}>
    {children}
  </button>
);

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

const WholesalePage = () => {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');     // idle | sending | sent | failed
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));
  const toggleProduct = (p) => setForm(f => ({
    ...f, products: f.products.includes(p) ? f.products.filter(x => x !== p) : [...f.products, p],
  }));

  const validate = () => {
    const e = {};
    if (!form.business.trim()) e.business = 'Your business name';
    if (!form.contact.trim()) e.contact = 'Who should we talk to?';
    if (!isEmail(form.email)) e.email = 'A valid email address';
    if (form.phone.replace(/\D/g, '').length < 7) e.phone = 'A phone number we can call';
    if (!form.country) e.country = 'Where should we deliver?';
    if (!form.type) e.type = 'Pick the closest one';
    if (form.products.length === 0) e.products = 'Pick at least one';
    if (!form.volume) e.volume = 'A rough idea is enough';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (form.company_site) { setStatus('sent'); return; }            // a bot filled the hidden field
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      document.getElementById(Object.keys(e)[0])?.focus();
      return;
    }
    const country = COUNTRIES.find(c => c.code === form.country)?.name || form.country;
    const message = [
      'WHOLESALE ENQUIRY (nkusu.com/wholesale)',
      '',
      `Business: ${form.business}`,
      `Type of buyer: ${form.type}`,
      `Contact: ${form.contact}`,
      `Email: ${form.email}`,
      `Phone: ${form.phone}`,
      `Delivery: ${[form.city, country].filter(Boolean).join(', ')}`,
      form.website ? `Website / social: ${form.website}` : null,
      '',
      `Interested in: ${form.products.join(', ')}`,
      `Volume per order: ${form.volume}`,
      form.frequency ? `Frequency: ${form.frequency}` : null,
      '',
      form.message ? `Message:\n${form.message}` : null,
    ].filter(line => line !== null).join('\n');

    setStatus('sending');
    try {
      await emailjs.send(EMAILJS.service, EMAILJS.template,
        { phone: form.phone, email: form.email, message }, EMAILJS.key);
      setStatus('sent');
      setForm(EMPTY);
    } catch {
      setStatus('failed');
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Wholesale" title="Buying for a business?" accent="Let's talk volume."
        lede="Roasters, cafés, importers, retailers and manufacturers: tell us what you need and we will come back with an offer, samples and the paperwork." />

      <div className="ws-grid" style={{ maxWidth: 1180, margin: '0 auto', padding: '56px 24px 120px' }}>
        {/* ── Why buy wholesale from Nkusu ─────────────────────────────── */}
        <aside>
          <div style={{ ...mono, fontSize: 11, letterSpacing: 2.4, textTransform: 'uppercase', color: BROWN, marginBottom: 22 }}>
            What you get
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 26 }}>
            {PROMISES.map(([title, text], i) => (
              <li key={title} style={{ display: 'grid', gridTemplateColumns: '34px 1fr', gap: 12 }}>
                <span style={{ ...mono, fontSize: 12, color: GREEN, paddingTop: 6 }}>0{i + 1}</span>
                <div>
                  <h3 style={{ ...serif, fontSize: 26, fontWeight: 500, color: INK, margin: '0 0 6px', lineHeight: 1.1 }}>{title}</h3>
                  <p style={{ ...sans, fontSize: 14, lineHeight: 1.65, color: MUTED, margin: 0 }}>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p style={{ ...sans, fontSize: 13, lineHeight: 1.6, color: FAINT, marginTop: 34 }}>
            Buying a few bags for yourself? The <a href="/shop" style={{ color: GREEN }}>shop</a> is quicker.
          </p>
        </aside>

        {/* ── The form ─────────────────────────────────────────────────── */}
        <section style={{ background: CREAM, border: `1px solid ${BORDER}`, borderRadius: 22, padding: 'clamp(22px, 4vw, 40px)' }}>
          {status === 'sent' ? (
            <div role="status" style={{ textAlign: 'center', padding: '48px 8px' }}>
              <div aria-hidden="true" style={{ width: 54, height: 54, borderRadius: '50%', margin: '0 auto 18px', background: GREEN_TINT,
                color: GREEN, display: 'grid', placeItems: 'center', fontSize: 24 }}>✓</div>
              <h2 style={{ ...serif, fontSize: 34, fontWeight: 500, color: INK, margin: '0 0 10px' }}>Thank you, we have it.</h2>
              <p style={{ ...sans, fontSize: 15, lineHeight: 1.65, color: MUTED, margin: '0 auto 26px', maxWidth: 420 }}>
                We will answer by email within two working days, usually with a price list and a sample offer.
              </p>
              <button type="button" onClick={() => setStatus('idle')} className="ws-ghost">Send another enquiry</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 22 }}>
              <h2 style={{ ...serif, fontSize: 32, fontWeight: 500, color: INK, margin: 0 }}>Wholesale enquiry</h2>

              {/* Hidden from people; bots fill it in. */}
              <input type="text" name="company_site" value={form.company_site} onChange={set('company_site')}
                tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />

              <div className="ws-two">
                <Field name="business" title="Business name" required error={errors.business}>
                  <input id="business" value={form.business} onChange={set('business')} style={input(errors.business)} autoComplete="organization" />
                </Field>
                <Field name="contact" title="Your name" required error={errors.contact}>
                  <input id="contact" value={form.contact} onChange={set('contact')} style={input(errors.contact)} autoComplete="name" />
                </Field>
              </div>

              <div className="ws-two">
                <Field name="email" title="Email" required error={errors.email}>
                  <input id="email" type="email" value={form.email} onChange={set('email')} style={input(errors.email)}
                    placeholder="name@business.com" autoComplete="email" />
                </Field>
                <Field name="phone" title="Phone or WhatsApp" required error={errors.phone}>
                  <input id="phone" type="tel" value={form.phone} onChange={set('phone')} style={input(errors.phone)}
                    placeholder="+44 20 …" autoComplete="tel" />
                </Field>
              </div>

              <div className="ws-two">
                <Field name="country" title="Delivery country" required error={errors.country}>
                  <select id="country" value={form.country} onChange={set('country')} style={{ ...input(errors.country), cursor: 'pointer' }}>
                    <option value="">Choose…</option>
                    {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </select>
                </Field>
                <Field name="city" title="City">
                  <input id="city" value={form.city} onChange={set('city')} style={input(false)} autoComplete="address-level2" />
                </Field>
              </div>

              <Field name="type" title="What kind of business are you?" required error={errors.type}>
                <div id="type" tabIndex={-1} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {BUYER_TYPES.map(t => (
                    <Choice key={t} active={form.type === t} onClick={() => setForm(f => ({ ...f, type: t }))}>{t}</Choice>
                  ))}
                </div>
              </Field>

              <Field name="products" title="What are you looking for?" required error={errors.products} hint="Pick all that apply.">
                <div id="products" tabIndex={-1} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {PRODUCTS.map(p => (
                    <Choice key={p} active={form.products.includes(p)} onClick={() => toggleProduct(p)}>{p}</Choice>
                  ))}
                </div>
              </Field>

              <div className="ws-two">
                <Field name="volume" title="Volume per order" required error={errors.volume}>
                  <select id="volume" value={form.volume} onChange={set('volume')} style={{ ...input(errors.volume), cursor: 'pointer' }}>
                    <option value="">Choose…</option>
                    {VOLUMES.map(v => <option key={v}>{v}</option>)}
                  </select>
                </Field>
                <Field name="frequency" title="How often?">
                  <select id="frequency" value={form.frequency} onChange={set('frequency')} style={{ ...input(false), cursor: 'pointer' }}>
                    <option value="">Choose…</option>
                    {FREQUENCIES.map(v => <option key={v}>{v}</option>)}
                  </select>
                </Field>
              </div>

              <Field name="website" title="Website or social page">
                <input id="website" value={form.website} onChange={set('website')} style={input(false)} placeholder="https://" autoComplete="url" />
              </Field>

              <Field name="message" title="Anything else?" hint="Origins, processing, roast profile, certifications, delivery date…">
                <textarea id="message" rows={4} value={form.message} onChange={set('message')} style={{ ...input(false), resize: 'vertical' }} />
              </Field>

              {status === 'failed' && (
                <p role="alert" style={{ ...sans, fontSize: 13.5, color: RUST, margin: 0 }}>
                  The enquiry could not be sent. Check your connection and try again, or use the contact page.
                </p>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <button type="submit" disabled={status === 'sending'} className="ws-send">
                  {status === 'sending' ? 'Sending…' : 'Send enquiry'}
                </button>
                <span style={{ ...sans, fontSize: 12.5, color: FAINT }}>We answer within two working days.</span>
              </div>
            </form>
          )}
        </section>
      </div>

      <style>{`
        .ws-grid { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.2fr); gap: clamp(32px, 6vw, 80px); align-items: start; }
        .ws-two { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .ws-grid input:focus, .ws-grid select:focus, .ws-grid textarea:focus { border-color: ${GREEN} !important; box-shadow: 0 0 0 3px ${accent(0.12)}; }
        .ws-send { font-family: 'Epilogue', sans-serif; font-size: 14.5px; font-weight: 600; color: #fff; background: ${GREEN};
          border: 0; border-radius: 100px; padding: 15px 30px; cursor: pointer; transition: background .25s ${EASE}; }
        .ws-send:hover { background: ${GREEN_HOVER}; }
        .ws-send:disabled { opacity: .6; cursor: wait; }
        .ws-ghost { font-family: 'Epilogue', sans-serif; font-size: 14px; font-weight: 600; color: ${INK}; background: transparent;
          border: 1px solid ${BORDER}; border-radius: 100px; padding: 12px 24px; cursor: pointer; }
        @media (max-width: 860px) { .ws-grid { grid-template-columns: 1fr; } }
        @media (max-width: 560px) { .ws-two { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
};

export default WholesalePage;

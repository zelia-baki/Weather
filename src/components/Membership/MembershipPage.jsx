// ── NKUSU BUYERS (public) ─────────────────────────────────────────────────────
// src/components/Membership/MembershipPage.jsx
//
//   /buyers         what a verified buyer profile is, buyer types, documents
//   /buyers/apply   the application, filled in by the buyer themselves
//
// A buyer applies ONCE (profile + ID, plus the company registration for a
// business), an admin verifies it in Exchange → Members, then the buyer
// registers for any auction in one click (AuctionAccessPanel). Individuals are
// welcome. Buyer types and documents come from /api/membership/categories, so
// changing them in the backend is enough. No public directory of buyers.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2, User as UserIcon, FileText, Upload, Trash2, Check, CheckCircle2, Clock, XCircle,
  ArrowRight, ArrowLeft, Loader2, Users, Globe, AlertTriangle, Lock, Coffee, Store,
} from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import PageHeader from '../Shop/PageHeader';
import {
  BG, WHITE, INK, MUTED, FAINT, BORDER, GREEN as ACCENT, GREEN_HOVER as ACCENT_HOVER, FOREST as NAVY,
  sans, serif, mono, EASE,
} from '../Shop/storefront';

// What a verified buyer gets, per buyer type. Kept to what Nkusu really does today.
const COMMON = [
  'Register for any auction in one click, without filling in the form again',
  'Your profile is checked once by our team, then trusted for every sale',
];
const BENEFITS = {
  individual: [...COMMON, 'Bid in your own name on rare micro-lots, no company needed'],
  roaster: [...COMMON, 'Lots traced to the plot, with the EUDR file your importer asks for'],
  importer: [...COMMON, 'Due diligence statements and plot maps ready for your compliance file'],
  cafe: [...COMMON, 'Coffees with a story your customers can read, farm by farm'],
  retailer: [...COMMON, 'Traceable lots to sell under your own shelf label'],
  trader: [...COMMON, 'Fixed-price lots in the shop and rare lots at auction'],
};
const CAT_ICONS = { individual: UserIcon, roaster: Coffee, importer: Globe, cafe: Coffee, retailer: Store, trader: Users };

const hasToken = () => !!localStorage.getItem('token');
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

const Btn = ({ children, onClick, to, variant = 'solid', disabled, type = 'button', icon = true }) => {
  const cls = `mb-btn ${variant === 'solid' ? 'mb-btn-solid' : 'mb-btn-ghost'}`;
  const inner = <>{children}{icon && <ArrowRight size={16} />}</>;
  return to
    ? <Link to={to} className={cls}>{inner}</Link>
    : <button type={type} onClick={onClick} disabled={disabled} className={cls}>{inner}</button>;
};

// ═══════════════════════════════════════════════════════════════════════════
//  /membership
// ═══════════════════════════════════════════════════════════════════════════
const STEPS = [
  ['Create an account', 'A free Nkusu account, in one minute.'],
  ['Tell us who you are', 'Your buyer type, your details and an ID (plus your company registration for a business).'],
  ['We verify', 'Our team checks your documents, usually within two working days.'],
  ['Bid in one click', 'Register for any auction with your verified profile.'],
];

export const MembershipPage = () => {
  const [cats, setCats] = useState([]);
  const [active, setActive] = useState(null);

  useEffect(() => {
    axiosInstance.get('/api/membership/categories').then(r => {
      setCats(r.data.categories || []);
      setActive(a => a || r.data.categories?.[0]?.key || null);
    }).catch(() => {});
  }, []);

  const cat = cats.find(c => c.key === active);

  return (
    <div style={{ background: BG }}>
      <PageHeader eyebrow="Buyers" title="One profile," accent="every auction."
        lede="Roasters, importers, cafés, retailers and coffee lovers: get verified once, then bid on any Nkusu auction in one click." />

      <div className="mb-wrap">
        {/* How it works */}
        <ol className="mb-steps">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <span className="mb-step-n">{String(i + 1).padStart(2, '0')}</span>
              <div style={{ ...sans, fontWeight: 600, fontSize: 15, color: INK }}>{t}</div>
              <div style={{ ...sans, fontSize: 13.5, color: MUTED, marginTop: 4, lineHeight: 1.55 }}>{d}</div>
            </li>
          ))}
        </ol>

        {/* Categories */}
        <section style={{ marginTop: 64 }}>
          <div style={{ ...mono, fontSize: 11, letterSpacing: 2.4, textTransform: 'uppercase', color: ACCENT, marginBottom: 12 }}>Buyer types</div>
          <h2 style={{ ...serif, fontSize: 'clamp(28px, 3.4vw, 42px)', fontWeight: 600, letterSpacing: '-0.025em', color: INK, margin: '0 0 26px' }}>
            Which one are you?
          </h2>
          <div className="mb-tabs" role="tablist">
            {cats.map(c => {
              const Icon = CAT_ICONS[c.key] || Users;
              const on = c.key === active;
              return (
                <button key={c.key} role="tab" aria-selected={on} onClick={() => setActive(c.key)} className={`mb-tab${on ? ' mb-tab-on' : ''}`}>
                  <Icon size={16} /> {c.label}
                </button>
              );
            })}
          </div>

          {cat && (
            <div key={cat.key} className="mb-panel live-page">
              <div>
                <h3 style={{ ...serif, fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em', color: INK, margin: '0 0 10px' }}>{cat.label}</h3>
                <p style={{ ...sans, fontSize: 15.5, lineHeight: 1.7, color: MUTED, margin: '0 0 22px' }}>{cat.description}</p>
                <div className="mb-label">What you get</div>
                <ul className="mb-list">
                  {(BENEFITS[cat.key] || []).map(b => <li key={b}><Check size={16} color={ACCENT} /> {b}</li>)}
                </ul>
                <div style={{ marginTop: 26, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <Btn to={`/buyers/apply?category=${cat.key}`}>Apply as {cat.label.toLowerCase()}</Btn>
                </div>
              </div>
              <div className="mb-req">
                <div className="mb-label">Documents required</div>
                <ul className="mb-docs">
                  {cat.required_docs.map(d => <li key={d.type}><FileText size={15} /> {d.label}</li>)}
                  {cat.required_docs_company.map(d => <li key={d.type}><FileText size={15} /> {d.label} <span className="mb-tag">companies</span></li>)}
                </ul>
                {cat.optional_docs.length > 0 && (
                  <>
                    <div className="mb-label" style={{ marginTop: 18 }}>Optional</div>
                    <ul className="mb-docs mb-docs-opt">
                      {cat.optional_docs.map(d => <li key={d.type}><FileText size={15} /> {d.label}</li>)}
                    </ul>
                  </>
                )}
                <div style={{ ...sans, fontSize: 12.5, color: FAINT, marginTop: 18, lineHeight: 1.6 }}>
                  Open to: {cat.entity_types.map(t => (t === 'company' ? 'companies and organisations' : 'individuals')).join(' and ')}.
                  PDF or image files, 10 MB maximum each. Documents are only seen by our review team.
                </div>
              </div>
            </div>
          )}
        </section>

        <div style={{ marginTop: 56, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <Btn to="/buyers/apply">Become a verified buyer</Btn>
          <Btn to="/auctions" variant="ghost">See the auctions</Btn>
        </div>
      </div>
      <style>{MB_CSS}</style>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
//  /membership/apply
// ═══════════════════════════════════════════════════════════════════════════
const FORM_STEPS = ['Buyer type', 'Profile', 'Contact', 'Documents', 'Review'];

const Field = ({ label, required, hint, children, wide }) => (
  <label className={`mb-field${wide ? ' mb-wide' : ''}`}>
    <span className="mb-field-label">{label}{required && <b style={{ color: ACCENT }}> *</b>}</span>
    {children}
    {hint && <span className="mb-hint">{hint}</span>}
  </label>
);

/** Create a buyer account inline, or send the visitor to sign in and come back. */
const AuthGate = ({ onAuthed, next }) => {
  const [form, setForm] = useState({ username: '', email: '', phonenumber: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const res = await axiosInstance.post('/api/signup', { ...form, user_type: 'buyer' });
      localStorage.setItem('token', res.data.token);
      onAuthed();
    } catch (err) {
      setError(err.response?.data?.msg || 'The account could not be created. Please try again.');
    } finally { setBusy(false); }
  };
  return (
    <div className="mb-card" style={{ maxWidth: 560, margin: '0 auto' }}>
      <Lock size={22} color={ACCENT} />
      <h2 style={{ ...serif, fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', color: INK, margin: '12px 0 6px' }}>First, your account</h2>
      <p style={{ ...sans, fontSize: 14.5, color: MUTED, margin: '0 0 20px', lineHeight: 1.6 }}>
        Your application is linked to an account, so you can save it and come back to it.
        Already registered? <Link to={`/login?next=${encodeURIComponent(next)}`} style={{ color: ACCENT, fontWeight: 600 }}>Sign in</Link>.
      </p>
      <form onSubmit={submit} className="mb-grid">
        <Field label="Your name" required wide><input className="mb-input" value={form.username} onChange={set('username')} required autoComplete="name" /></Field>
        <Field label="Email" required><input className="mb-input" type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></Field>
        <Field label="Phone"><input className="mb-input" value={form.phonenumber} onChange={set('phonenumber')} placeholder="+256…" autoComplete="tel" /></Field>
        <Field label="Password" required hint="8 characters minimum" wide>
          <input className="mb-input" type="password" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" />
        </Field>
        {error && <div className="mb-error mb-wide">{error}</div>}
        <div className="mb-wide" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ ...sans, fontSize: 12.5, color: FAINT }}>
            By creating an account you accept our <Link to="/terms" style={{ color: MUTED }}>Terms</Link> and <Link to="/privacy" style={{ color: MUTED }}>Privacy Policy</Link>.
          </span>
          <Btn type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create my account'}</Btn>
        </div>
      </form>
    </div>
  );
};

/** What the applicant sees once the application has left draft. */
const StatusView = ({ m }) => {
  const look = {
    submitted: { Icon: Clock, color: '#b45309', title: 'Application under review', text: `Submitted on ${fmtDate(m.submitted_at)}. Our team is checking your documents; you will see the decision here.` },
    approved: { Icon: CheckCircle2, color: ACCENT, title: 'You are a verified buyer', text: (m.valid_until ? `Valid until ${fmtDate(m.valid_until)}. ` : '') + 'On any auction page, register in one click with your profile.' },
    expired: { Icon: AlertTriangle, color: '#b45309', title: 'Buyer profile expired', text: `Your profile expired on ${fmtDate(m.valid_until)}. Contact us to renew it.` },
    suspended: { Icon: XCircle, color: '#b42318', title: 'Buyer profile suspended', text: m.admin_note || 'Please contact us.' },
  }[m.status] || { Icon: Clock, color: MUTED, title: m.status, text: '' };
  const { Icon } = look;
  return (
    <div className="mb-card" style={{ maxWidth: 720, margin: '0 auto' }}>
      <Icon size={34} color={look.color} />
      <h2 style={{ ...serif, fontSize: 30, fontWeight: 600, letterSpacing: '-0.02em', color: INK, margin: '14px 0 8px' }}>{look.title}</h2>
      <p style={{ ...sans, fontSize: 15, color: MUTED, margin: 0, lineHeight: 1.6 }}>{look.text}</p>
      <div className="mb-summary" style={{ marginTop: 24 }}>
        <div><span>Buyer type</span>{m.category_label}</div>
        <div><span>Name</span>{m.company_name || m.legal_name || m.contact_name}</div>
        {m.member_number && <div><span>Buyer number</span><b style={{ ...mono }}>{m.member_number}</b></div>}
        <div><span>Verification</span>{m.is_verified ? 'Verified' : 'In progress'}</div>
      </div>
      {m.status === 'approved' && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 24 }}>
          <Btn to="/auctions">See the auctions</Btn>
          <Btn to="/shop" variant="ghost">Browse the shop</Btn>
        </div>
      )}
      <p style={{ ...sans, fontSize: 13, color: FAINT, marginTop: 22 }}>
        Need to change something? <Link to="/contactus" style={{ color: ACCENT }}>Contact us</Link>.
      </p>
    </div>
  );
};

export const MembershipApply = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [authed, setAuthed] = useState(hasToken());
  const [cats, setCats] = useState([]);
  const [m, setM] = useState(null);            // the saved application
  const [form, setForm] = useState({ category: params.get('category') || '', entity_type: 'company' });
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(null);
  const topRef = useRef(null);
  const next = `/buyers/apply${params.get('category') ? `?category=${params.get('category')}` : ''}`;

  const fromMembership = (x) => ({
    ...x, commodities: (x.commodities || []).join(', '),
    years_in_business: x.years_in_business ?? '', annual_volume_kg: x.annual_volume_kg ?? '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [c, me] = await Promise.all([axiosInstance.get('/api/membership/categories'), axiosInstance.get('/api/membership/me')]);
      setCats(c.data.categories || []);
      const mm = me.data.membership;
      if (mm) { setM(mm); setForm(fromMembership(mm)); }
    } catch (err) {
      if ([401, 422].includes(err.response?.status)) setAuthed(false);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (authed) load(); else setLoading(false); }, [authed, load]);
  useEffect(() => { topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [step]);

  const cat = cats.find(c => c.key === form.category);
  const isCompany = form.entity_type === 'company';
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async (goNext = true) => {
    setBusy(true); setError('');
    try {
      const res = await axiosInstance.post('/api/membership/me', form);
      setM(res.data.membership);
      setForm(fromMembership(res.data.membership));
      if (goNext) setStep(s => Math.min(s + 1, FORM_STEPS.length - 1));
    } catch (err) {
      setError(err.response?.data?.msg || 'Could not save. Please try again.');
    } finally { setBusy(false); }
  };

  const upload = async (docType, file) => {
    if (!file) return;
    setBusy(true); setError('');
    const fd = new FormData();
    fd.append('doc_type', docType);
    fd.append('file', file);
    try {
      const res = await axiosInstance.post('/api/membership/me/documents', fd);
      setM(res.data.membership);
    } catch (err) {
      setError(err.response?.data?.msg || 'Upload failed. Please try again.');
    } finally { setBusy(false); }
  };
  const removeDoc = async (id) => {
    setBusy(true);
    try { const res = await axiosInstance.delete(`/api/membership/me/documents/${id}`); setM(res.data.membership); }
    catch (err) { setError(err.response?.data?.msg || 'Could not remove the document.'); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    setBusy(true); setError(''); setMissing(null);
    try {
      const res = await axiosInstance.post('/api/membership/me/submit');
      setM(res.data.membership);
    } catch (err) {
      setError(err.response?.data?.msg || 'Could not submit.');
      if (err.response?.data?.missing_fields || err.response?.data?.missing_docs) {
        setMissing({ fields: err.response.data.missing_fields || [], docs: err.response.data.missing_docs || [] });
      }
    } finally { setBusy(false); }
  };

  const docRows = useMemo(() => {
    if (!cat) return [];
    const req = [...cat.required_docs, ...(isCompany ? cat.required_docs_company : [])].map(d => ({ ...d, required: true }));
    return [...req, ...cat.optional_docs.map(d => ({ ...d, required: false }))];
  }, [cat, isCompany]);
  const docOf = (type) => (m?.documents || []).find(d => d.doc_type === type);

  // ── Render ──
  const header = (
    <PageHeader eyebrow="Buyers" title="Your buyer" accent="profile."
      lede="Fill it in at your own pace: every step is saved and you can come back later." />
  );

  if (!authed) {
    return <div style={{ background: BG }}>{header}<div className="mb-wrap"><AuthGate next={next} onAuthed={() => setAuthed(true)} /></div><style>{MB_CSS}</style></div>;
  }
  if (loading) {
    return <div style={{ background: BG }}>{header}<div className="mb-wrap" style={{ textAlign: 'center' }}><Loader2 className="animate-spin" color={FAINT} /></div><style>{MB_CSS}</style></div>;
  }
  if (m && ['submitted', 'approved', 'expired', 'suspended'].includes(m.status)) {
    return <div style={{ background: BG }}>{header}<div className="mb-wrap"><StatusView m={m} /></div><style>{MB_CSS}</style></div>;
  }

  return (
    <div style={{ background: BG }}>
      {header}
      <div className="mb-wrap" ref={topRef} style={{ scrollMarginTop: 90 }}>
        {m?.status === 'rejected' && (
          <div className="mb-banner mb-banner-bad">
            <XCircle size={18} /> <div><b>Your application was not accepted.</b> {m.admin_note} Correct it below and submit it again.</div>
          </div>
        )}

        {/* Stepper */}
        <ol className="mb-stepper">
          {FORM_STEPS.map((s, i) => (
            <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>
              <button type="button" disabled={!m && i > 0} onClick={() => setStep(i)}>
                <span>{i < step ? <Check size={13} /> : i + 1}</span>{s}
              </button>
            </li>
          ))}
        </ol>

        <div className="mb-card">
          {/* 1. Category */}
          {step === 0 && (
            <>
              <h2 className="mb-h2">What kind of buyer are you?</h2>
              <div className="mb-cats">
                {cats.map(c => (
                  <button key={c.key} type="button" onClick={() => setForm(f => ({ ...f, category: c.key, entity_type: c.entity_types.includes(f.entity_type) ? f.entity_type : c.entity_types[0] }))}
                    className={`mb-cat${form.category === c.key ? ' on' : ''}`}>
                    <span style={{ ...sans, fontWeight: 600, fontSize: 15, color: INK }}>{c.label}</span>
                    <span style={{ ...sans, fontSize: 13, color: MUTED, lineHeight: 1.5, marginTop: 4 }}>{c.description}</span>
                    {form.category === c.key && <CheckCircle2 size={18} color={ACCENT} className="mb-cat-check" />}
                  </button>
                ))}
              </div>
              {cat && cat.entity_types.length > 1 && (
                <div style={{ marginTop: 22 }}>
                  <div className="mb-field-label" style={{ marginBottom: 10 }}>You are applying as</div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {cat.entity_types.map(t => (
                      <button key={t} type="button" onClick={() => setForm(f => ({ ...f, entity_type: t }))} className={`mb-pill${form.entity_type === t ? ' on' : ''}`}>
                        {t === 'company' ? <><Building2 size={15} /> A company or organisation</> : <><UserIcon size={15} /> An individual</>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* 2. Organisation */}
          {step === 1 && (
            <>
              <h2 className="mb-h2">{isCompany ? 'About your organisation' : 'About you'}</h2>
              <div className="mb-grid">
                {isCompany && <>
                  <Field label="Trading name" required><input className="mb-input" value={form.company_name || ''} onChange={set('company_name')} /></Field>
                  <Field label="Registered legal name" required hint="As written on your certificate of incorporation"><input className="mb-input" value={form.legal_name || ''} onChange={set('legal_name')} /></Field>
                  <Field label="Registration number" required><input className="mb-input" value={form.registration_number || ''} onChange={set('registration_number')} /></Field>
                  <Field label="Tax ID (TIN)"><input className="mb-input" value={form.tax_id || ''} onChange={set('tax_id')} /></Field>
                </>}
                <Field label="Country" required><input className="mb-input" value={form.country_of_incorporation || ''} onChange={set('country_of_incorporation')} /></Field>
                <Field label="Website"><input className="mb-input" value={form.website || ''} onChange={set('website')} placeholder="https://" /></Field>
                <Field label="Address" wide><input className="mb-input" value={form.business_address || ''} onChange={set('business_address')} /></Field>
                <Field label="What you buy" hint="Separated by commas, e.g. Green coffee, Cocoa, Specialty micro-lots" wide>
                  <input className="mb-input" value={form.commodities || ''} onChange={set('commodities')} />
                </Field>
                <Field label="Years in business"><input className="mb-input" type="number" min="0" value={form.years_in_business} onChange={set('years_in_business')} /></Field>
                <Field label="Annual volume (kg)"><input className="mb-input" type="number" min="0" value={form.annual_volume_kg} onChange={set('annual_volume_kg')} /></Field>
                <Field label="Short description" wide><textarea className="mb-input" rows={3} value={form.description || ''} onChange={set('description')} /></Field>
              </div>
            </>
          )}

          {/* 3. Representative */}
          {step === 2 && (
            <>
              <h2 className="mb-h2">{isCompany ? 'Authorised representative' : 'Your contact details'}</h2>
              <p className="mb-sub">{isCompany ? 'The person who can commit your business at an auction.' : 'How our team can reach you.'}</p>
              <div className="mb-grid">
                <Field label="Full name" required><input className="mb-input" value={form.contact_name || ''} onChange={set('contact_name')} /></Field>
                {isCompany && <Field label="Position"><input className="mb-input" value={form.contact_role || ''} onChange={set('contact_role')} placeholder="Director, manager…" /></Field>}
                <Field label="Phone" required><input className="mb-input" value={form.contact_phone || ''} onChange={set('contact_phone')} placeholder="+256…" /></Field>
                <Field label="Email" required><input className="mb-input" type="email" value={form.contact_email || ''} onChange={set('contact_email')} /></Field>
              </div>
            </>
          )}

          {/* 4. Documents */}
          {step === 3 && (
            <>
              <h2 className="mb-h2">Supporting documents</h2>
              <p className="mb-sub">PDF or image, 10 MB maximum each. Only our review team can see them.</p>
              <div style={{ display: 'grid', gap: 10 }}>
                {docRows.map(d => {
                  const doc = docOf(d.type);
                  return (
                    <div key={d.type} className={`mb-doc${doc ? ' has' : ''}${doc?.status === 'rejected' ? ' bad' : ''}`}>
                      <FileText size={18} color={doc ? ACCENT : FAINT} style={{ flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ ...sans, fontSize: 14.5, fontWeight: 600, color: INK }}>
                          {d.label} {d.required ? <b style={{ color: ACCENT }}>*</b> : <span className="mb-tag">optional</span>}
                        </div>
                        <div style={{ ...sans, fontSize: 12.5, color: doc?.status === 'rejected' ? '#b42318' : MUTED, marginTop: 2 }}>
                          {doc ? (doc.status === 'rejected' ? `Rejected: ${doc.review_note || 'please upload a new file'}` : `${doc.original_name} · ${doc.status === 'accepted' ? 'accepted' : 'uploaded'}`) : 'Not uploaded yet'}
                        </div>
                      </div>
                      <label className="mb-upload">
                        <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" disabled={busy}
                          onChange={e => { upload(d.type, e.target.files?.[0]); e.target.value = ''; }} />
                        <Upload size={14} /> {doc ? 'Replace' : 'Upload'}
                      </label>
                      {doc && doc.status !== 'accepted' && (
                        <button type="button" className="mb-icon-btn" onClick={() => removeDoc(doc.id)} disabled={busy} aria-label={`Remove ${d.label}`}><Trash2 size={15} /></button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* 5. Review */}
          {step === 4 && m && (
            <>
              <h2 className="mb-h2">Review and submit</h2>
              <div className="mb-summary">
                <div><span>Buyer type</span>{m.category_label} ({m.entity_type === 'company' ? 'company' : 'individual'})</div>
                <div><span>Name</span>{m.company_name || m.legal_name || m.contact_name || 'n/a'}</div>
                {m.entity_type === 'company' && <div><span>Registration</span>{m.registration_number || 'n/a'}</div>}
                <div><span>Country</span>{m.country_of_incorporation || 'n/a'}</div>
                <div><span>Representative</span>{[m.contact_name, m.contact_phone, m.contact_email].filter(Boolean).join(' · ') || 'n/a'}</div>
                <div><span>Documents</span>{(m.documents || []).length} uploaded</div>
              </div>
              <div className="mb-progress"><span style={{ width: `${m.profile_completeness}%` }} /></div>
              <div style={{ ...sans, fontSize: 12.5, color: MUTED, marginTop: 6 }}>{m.profile_completeness}% complete</div>
              {(m.missing_fields.length > 0 || m.missing_docs.length > 0 || missing) && (
                <div className="mb-banner" style={{ marginTop: 18 }}>
                  <AlertTriangle size={18} />
                  <div>
                    <b>Still missing before you can submit:</b>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {(missing?.fields || m.missing_fields).map(f => <li key={f}>{f}</li>)}
                      {(missing?.docs || m.missing_docs.map(t => docRows.find(d => d.type === t)?.label || t)).map(d => <li key={d}>{d}</li>)}
                    </ul>
                  </div>
                </div>
              )}
              <p style={{ ...sans, fontSize: 13, color: FAINT, marginTop: 18, lineHeight: 1.6 }}>
                By submitting, you confirm the information is accurate and accept our <Link to="/terms" style={{ color: MUTED }}>Terms and Conditions</Link>.
              </p>
            </>
          )}

          {error && <div className="mb-error" style={{ marginTop: 18 }}>{error}</div>}

          {/* Navigation */}
          <div className="mb-nav">
            {step > 0
              ? <button type="button" className="mb-btn mb-btn-ghost" onClick={() => setStep(s => s - 1)} disabled={busy}><ArrowLeft size={16} /> Back</button>
              : <button type="button" className="mb-btn mb-btn-ghost" onClick={() => navigate('/buyers')}><ArrowLeft size={16} /> Buyers</button>}
            {step < 3 && <Btn onClick={() => save(true)} disabled={busy || !form.category}>{busy ? 'Saving…' : 'Save and continue'}</Btn>}
            {step === 3 && <Btn onClick={() => setStep(4)} disabled={busy}>Continue</Btn>}
            {step === 4 && <Btn onClick={submit} disabled={busy}>{busy ? 'Submitting…' : 'Send for verification'}</Btn>}
          </div>
        </div>
      </div>
      <style>{MB_CSS}</style>
    </div>
  );
};

// ── Styles ───────────────────────────────────────────────────────────────────
const MB_CSS = `
  .mb-wrap { max-width: 1120px; margin: 0 auto; padding: clamp(40px, 6vw, 72px) 24px 110px; }
  .mb-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
  .mb-steps li { background: ${WHITE}; border: 1px solid ${BORDER}; border-radius: 16px; padding: 20px; }
  .mb-step-n { display: inline-block; font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; color: ${ACCENT}; margin-bottom: 10px; }
  .mb-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
  .mb-tab { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 100px; border: 1px solid ${BORDER};
    background: transparent; color: ${MUTED}; font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 500; cursor: pointer; transition: all .25s ${EASE}; }
  .mb-tab:hover { border-color: rgba(11,27,43,0.3); color: ${INK}; }
  .mb-tab-on { background: ${NAVY}; border-color: ${NAVY}; color: #fff; }
  .mb-panel { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: clamp(24px, 4vw, 56px); background: ${WHITE};
    border: 1px solid ${BORDER}; border-radius: 20px; padding: clamp(24px, 3.5vw, 40px); }
  .mb-label { font-family: 'JetBrains Mono', monospace; font-size: 10.5px; letter-spacing: 1.8px; text-transform: uppercase; color: ${FAINT}; margin-bottom: 12px; }
  .mb-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .mb-list li { display: flex; gap: 10px; align-items: flex-start; font-family: 'Inter', sans-serif; font-size: 14.5px; line-height: 1.5; color: ${INK}; }
  .mb-list svg { flex-shrink: 0; margin-top: 2px; }
  .mb-req { background: ${BG}; border-radius: 16px; padding: 22px; }
  .mb-docs { list-style: none; margin: 0; padding: 0; display: grid; gap: 9px; }
  .mb-docs li { display: flex; gap: 9px; align-items: center; font-family: 'Inter', sans-serif; font-size: 14px; color: ${INK}; flex-wrap: wrap; }
  .mb-docs svg { color: ${ACCENT}; flex-shrink: 0; }
  .mb-docs-opt li { color: ${MUTED}; }
  .mb-docs-opt svg { color: ${FAINT}; }
  .mb-tag { font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500; color: ${MUTED}; background: rgba(11,27,43,0.06); padding: 2px 8px; border-radius: 100px; }
  .mb-select { font-family: 'Inter', sans-serif; font-size: 14px; padding: 10px 14px; border-radius: 10px; border: 1px solid ${BORDER}; background: ${WHITE}; color: ${INK}; }
  .mb-empty { background: ${WHITE}; border: 1px dashed rgba(11,27,43,0.2); border-radius: 18px; padding: 44px; text-align: center; }
  .mb-dir { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; }
  .mb-member { background: ${WHITE}; border: 1px solid ${BORDER}; border-radius: 16px; padding: 20px; height: 100%; }
  .mb-wh { margin-top: 12px; padding: 10px 12px; border-radius: 10px; background: ${BG}; }
  .mb-cert { display: inline-flex; align-items: center; gap: 3px; font-size: 10.5px; font-weight: 700; color: #1e5a8a; background: rgba(30,90,138,0.1); padding: 2px 7px; border-radius: 100px; }
  .mb-chip { font-family: 'Inter', sans-serif; font-size: 11.5px; padding: 3px 9px; border-radius: 100px; background: rgba(210,78,12,0.08); color: ${INK}; }

  .mb-btn { font-family: 'Inter', sans-serif; display: inline-flex; align-items: center; gap: 8px; padding: 13px 22px; border-radius: 10px; font-size: 14.5px;
    font-weight: 600; cursor: pointer; text-decoration: none; border: 1px solid transparent; transition: all .25s ${EASE}; white-space: nowrap; }
  .mb-btn:disabled { opacity: .5; cursor: not-allowed; }
  .mb-btn-solid { background: ${ACCENT}; color: #fff; }
  .mb-btn-solid:hover:not(:disabled) { background: ${ACCENT_HOVER}; transform: translateY(-1px); }
  .mb-btn-ghost { background: transparent; color: ${INK}; border-color: ${BORDER}; }
  .mb-btn-ghost:hover:not(:disabled) { border-color: ${INK}; }

  .mb-card { background: ${WHITE}; border: 1px solid ${BORDER}; border-radius: 20px; padding: clamp(22px, 3.5vw, 40px); }
  .mb-h2 { font-family: 'Space Grotesk', sans-serif; font-size: clamp(22px, 2.4vw, 28px); font-weight: 600; letter-spacing: -0.02em; color: ${INK}; margin: 0 0 18px; }
  .mb-sub { font-family: 'Inter', sans-serif; font-size: 14px; color: ${MUTED}; margin: -10px 0 18px; }
  .mb-stepper { list-style: none; display: flex; gap: 6px; margin: 0 0 18px; padding: 0; overflow-x: auto; }
  .mb-stepper button { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px 8px 8px; border-radius: 100px;
    font-family: 'Inter', sans-serif; font-size: 13.5px; color: ${MUTED}; white-space: nowrap; }
  .mb-stepper button:disabled { cursor: not-allowed; opacity: .5; }
  .mb-stepper span { width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
    font-size: 12px; font-weight: 700; background: rgba(11,27,43,0.06); color: ${MUTED}; }
  .mb-stepper li.on button { background: ${WHITE}; color: ${INK}; font-weight: 600; box-shadow: 0 0 0 1px ${BORDER}; }
  .mb-stepper li.on span { background: ${ACCENT}; color: #fff; }
  .mb-stepper li.done span { background: rgba(210,78,12,0.12); color: ${ACCENT}; }
  .mb-cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
  .mb-cat { all: unset; box-sizing: border-box; cursor: pointer; position: relative; display: flex; flex-direction: column; padding: 18px; border-radius: 14px;
    border: 1.5px solid ${BORDER}; transition: all .2s ease; }
  .mb-cat:hover { border-color: rgba(11,27,43,0.3); }
  .mb-cat.on { border-color: ${ACCENT}; background: rgba(210,78,12,0.04); }
  .mb-cat-check { position: absolute; top: 14px; right: 14px; }
  .mb-pill { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 10px; border: 1.5px solid ${BORDER}; background: transparent;
    font-family: 'Inter', sans-serif; font-size: 14px; color: ${INK}; cursor: pointer; }
  .mb-pill.on { border-color: ${ACCENT}; background: rgba(210,78,12,0.05); }
  .mb-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .mb-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .mb-wide { grid-column: 1 / -1; }
  .mb-field-label { font-family: 'Inter', sans-serif; font-size: 12.5px; font-weight: 600; color: ${INK}; }
  .mb-hint { font-family: 'Inter', sans-serif; font-size: 12px; color: ${FAINT}; }
  .mb-input { font-family: 'Inter', sans-serif; font-size: 14.5px; padding: 11px 13px; border-radius: 10px; border: 1px solid ${BORDER}; background: #fff;
    color: ${INK}; outline: none; width: 100%; box-sizing: border-box; transition: border-color .2s ease, box-shadow .2s ease; resize: vertical; }
  .mb-input:focus { border-color: ${ACCENT}; box-shadow: 0 0 0 3px rgba(210,78,12,0.12); }
  .mb-check { display: flex; gap: 10px; align-items: flex-start; font-family: 'Inter', sans-serif; font-size: 13.5px; color: ${MUTED}; line-height: 1.5; }
  .mb-check input { margin-top: 3px; accent-color: ${ACCENT}; }
  .mb-doc { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 12px; border: 1px dashed rgba(11,27,43,0.2); }
  .mb-doc.has { border-style: solid; border-color: rgba(210,78,12,0.3); background: rgba(210,78,12,0.03); }
  .mb-doc.bad { border-color: rgba(180,35,24,0.4); background: rgba(180,35,24,0.04); }
  .mb-upload { display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 8px; border: 1px solid ${BORDER}; background: #fff;
    font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 600; color: ${INK}; cursor: pointer; white-space: nowrap; }
  .mb-upload:hover { border-color: ${INK}; }
  .mb-upload input { display: none; }
  .mb-icon-btn { all: unset; cursor: pointer; padding: 8px; border-radius: 8px; color: ${MUTED}; display: inline-flex; }
  .mb-icon-btn:hover { background: rgba(180,35,24,0.08); color: #b42318; }
  .mb-summary { display: grid; gap: 0; border: 1px solid ${BORDER}; border-radius: 14px; overflow: hidden; }
  .mb-summary > div { display: flex; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid ${BORDER};
    font-family: 'Inter', sans-serif; font-size: 14px; color: ${INK}; text-align: right; }
  .mb-summary > div:last-child { border-bottom: none; }
  .mb-summary span { color: ${MUTED}; text-align: left; }
  .mb-progress { height: 6px; border-radius: 6px; background: rgba(11,27,43,0.08); overflow: hidden; margin-top: 20px; }
  .mb-progress span { display: block; height: 100%; background: ${ACCENT}; border-radius: 6px; transition: width .5s ${EASE}; }
  .mb-banner { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border-radius: 12px; background: rgba(180,83,9,0.07);
    border: 1px solid rgba(180,83,9,0.25); color: ${INK}; font-family: 'Inter', sans-serif; font-size: 14px; line-height: 1.55; margin-bottom: 18px; }
  .mb-banner svg { flex-shrink: 0; color: #b45309; margin-top: 1px; }
  .mb-banner-bad { background: rgba(180,35,24,0.06); border-color: rgba(180,35,24,0.25); }
  .mb-banner-bad svg { color: #b42318; }
  .mb-error { font-family: 'Inter', sans-serif; font-size: 13.5px; color: #b42318; background: rgba(180,35,24,0.06); border-radius: 10px; padding: 10px 14px; }
  .mb-nav { display: flex; justify-content: space-between; gap: 12px; margin-top: 28px; padding-top: 22px; border-top: 1px solid ${BORDER}; flex-wrap: wrap; }

  @media (max-width: 860px) {
    .mb-steps { grid-template-columns: 1fr 1fr; }
    .mb-panel { grid-template-columns: 1fr; }
  }
  @media (max-width: 560px) {
    .mb-steps, .mb-grid { grid-template-columns: 1fr; }
    .mb-doc { flex-wrap: wrap; }
  }
`;

export default MembershipPage;

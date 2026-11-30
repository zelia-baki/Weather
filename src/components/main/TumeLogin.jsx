// ── 2TUME SIGN IN ─────────────────────────────────────────────────────────────
// src/components/main/TumeLogin.jsx — /login on 2tume (Nkusu keeps Login.jsx)
//
// Same accounts as Nkusu (one backend, one database); only the door changes.
// After signing in, each profile lands where it works:
//   ?next=…  → that page (internal paths only)
//   admin    → the 2tume back office (Exchange: warehouses, receipts, members, OTC)
//   member   → the OTC market
//   others   → membership (apply, or see the application)
import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import axiosInstance from '../../axiosInstance';
import { TradeNetwork } from '../Shop/live';

const ORANGE = '#d24e0c';
const NAVY = '#0b1b2b';

const getErrorMessage = (error) => {
  if (!error.response) return 'Cannot reach the server. Check your internet connection and try again.';
  if (error.response.status === 401) return 'Incorrect email or password.';
  return `Something went wrong on our side (error ${error.response.status}). Please try again in a moment.`;
};

/** The identity Flask-JWT-Extended put in the token: {id, is_admin, user_type, …}. */
export const tokenIdentity = (token) => {
  try {
    const sub = jwtDecode(token)?.sub;
    return typeof sub === 'object' && sub ? sub : { id: sub };
  } catch { return null; }
};

/** Where a freshly signed-in user should go. */
export const homeFor = async (identity) => {
  if (identity?.is_admin) return '/2tume/dashboard';
  try {
    const me = (await axiosInstance.get('/api/otc/me')).data;
    if (me.eligible) return '/otc';
  } catch { /* not a member yet */ }
  return '/membership/apply';
};

const TumeLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sessionExpired = params.get('session') === 'expired';
  const nextParam = params.get('next') || '';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : null;

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true); setError('');
    try {
      const res = await axiosInstance.post('/api/login', { email, password });
      localStorage.setItem('token', res.data.token);
      window.dispatchEvent(new Event('tm-auth'));
      navigate(next || await homeFor(tokenIdentity(res.data.token)));
    } catch (err) {
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div className="tl-page">
      <div aria-hidden="true" className="tl-grid" />
      <TradeNetwork className="live-network" density={0.9} />
      <div aria-hidden="true" className="tl-glow" />

      <Link to="/" className="tl-brand" aria-label="2tume home">
        <img src="/2tume-icon.svg" alt="" width="34" height="34" /> 2tume
      </Link>

      <div className="tl-card">
        <div className="tl-eyebrow">Commodity exchange</div>
        <h1 className="tl-title">Sign in</h1>
        <p className="tl-sub">Members, buyers and administrators use the same sign-in.</p>

        {sessionExpired && !error && (
          <div className="tl-note" role="status"><AlertCircle size={16} /> Your session has expired. Please sign in again.</div>
        )}

        <form onSubmit={submit} className="tl-form">
          <label className="tl-field">
            <span>Email address</span>
            <div className="tl-input-wrap">
              <Mail size={17} className="tl-icon" />
              <input type="email" autoComplete="email" placeholder="name@company.com" required
                value={email} onChange={e => setEmail(e.target.value)} className="tl-input" />
            </div>
          </label>
          <label className="tl-field">
            <span>Password</span>
            <div className="tl-input-wrap">
              <Lock size={17} className="tl-icon" />
              <input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" required
                value={password} onChange={e => setPassword(e.target.value)} className="tl-input" style={{ paddingRight: 44 }} />
              <button type="button" className="tl-eye" onClick={() => setShow(v => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          {error && <div className="tl-error" role="alert"><AlertCircle size={16} /> {error}</div>}
          <button type="submit" className="tl-btn" disabled={loading}>
            {loading ? <><Loader2 size={17} className="animate-spin" /> Signing in…</> : <>Sign in <ArrowRight size={17} /></>}
          </button>
        </form>

        <div className="tl-foot">
          <span>No account yet?</span>
          <Link to="/membership/apply">Create an account and apply for membership</Link>
        </div>
        <div className="tl-foot tl-foot-small">
          <Link to="/">Back to the site</Link>
          <span>·</span>
          <Link to="/contactus">Need help?</Link>
        </div>
      </div>

      <style>{`
        .tl-page { position: relative; min-height: 100vh; overflow: hidden; background: ${NAVY}; display: flex; align-items: center;
          justify-content: center; padding: 96px 20px 48px; font-family: 'Inter', sans-serif; }
        .tl-grid { position: absolute; inset: 0; pointer-events: none; opacity: .45;
          background-image: linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
          background-size: 56px 56px; mask-image: radial-gradient(ellipse 70% 70% at 50% 45%, #000 30%, transparent 80%);
          -webkit-mask-image: radial-gradient(ellipse 70% 70% at 50% 45%, #000 30%, transparent 80%); }
        .tl-glow { position: absolute; width: 700px; height: 700px; left: 50%; top: -380px; margin-left: -350px; border-radius: 50%; pointer-events: none;
          background: radial-gradient(circle, rgba(210,78,12,0.32), transparent 65%); filter: blur(24px); }
        .tl-brand { position: absolute; top: 24px; left: 28px; z-index: 2; display: inline-flex; align-items: center; gap: 10px; color: #fff;
          text-decoration: none; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 24px; letter-spacing: -0.5px; }
        .tl-card { position: relative; z-index: 2; width: min(440px, 100%); background: #fff; border-radius: 22px; padding: 34px 32px 26px;
          box-shadow: 0 40px 100px rgba(0,0,0,0.45); border-top: 3px solid ${ORANGE}; }
        .tl-eyebrow { font-family: 'JetBrains Mono', monospace; font-size: 11px; letter-spacing: 2.4px; text-transform: uppercase; color: ${ORANGE}; }
        .tl-title { font-family: 'Space Grotesk', sans-serif; font-size: 32px; font-weight: 700; letter-spacing: -0.03em; color: ${NAVY}; margin: 8px 0 4px; }
        .tl-sub { font-size: 14px; color: rgba(11,27,43,0.62); margin: 0 0 22px; }
        .tl-note, .tl-error { display: flex; gap: 8px; align-items: flex-start; font-size: 13.5px; border-radius: 10px; padding: 10px 12px; margin-bottom: 16px; }
        .tl-note { background: rgba(180,83,9,0.08); color: #92400e; }
        .tl-error { background: rgba(180,35,24,0.07); color: #b42318; margin: 0; }
        .tl-note svg, .tl-error svg { flex-shrink: 0; margin-top: 1px; }
        .tl-form { display: grid; gap: 16px; }
        .tl-field { display: grid; gap: 6px; }
        .tl-field > span { font-size: 13px; font-weight: 600; color: ${NAVY}; }
        .tl-input-wrap { position: relative; }
        .tl-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: rgba(11,27,43,0.4); }
        .tl-input { width: 100%; box-sizing: border-box; height: 48px; padding: 0 14px 0 42px; border-radius: 11px; border: 1px solid rgba(11,27,43,0.15);
          font-size: 15px; color: ${NAVY}; outline: none; transition: border-color .2s ease, box-shadow .2s ease; background: #fff; }
        .tl-input:focus { border-color: ${ORANGE}; box-shadow: 0 0 0 3px rgba(210,78,12,0.14); }
        .tl-eye { all: unset; cursor: pointer; position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: rgba(11,27,43,0.5);
          padding: 4px; display: inline-flex; border-radius: 6px; }
        .tl-eye:hover { color: ${NAVY}; }
        .tl-btn { height: 50px; border: none; border-radius: 11px; background: ${ORANGE}; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: background .2s ease, transform .2s ease; margin-top: 4px; }
        .tl-btn:hover:not(:disabled) { background: #b5420a; transform: translateY(-1px); }
        .tl-btn:disabled { opacity: .6; cursor: not-allowed; }
        .tl-foot { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; font-size: 13.5px; color: rgba(11,27,43,0.62); margin-top: 20px; text-align: center; }
        .tl-foot a { color: ${ORANGE}; font-weight: 600; text-decoration: none; }
        .tl-foot a:hover { text-decoration: underline; }
        .tl-foot-small { margin-top: 10px; font-size: 12.5px; }
        .tl-foot-small a { color: rgba(11,27,43,0.62); font-weight: 500; }
        .live-network { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
        .tl-brand img, .tl-icon, .tl-btn svg, .tl-eye svg { display: inline-block; }
      `}</style>
    </div>
  );
};

export default TumeLogin;

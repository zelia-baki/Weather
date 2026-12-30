import React, { useState } from 'react';
import axiosInstance from '../../axiosInstance';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Mail, Lock, Eye, EyeOff, AlertCircle, Clock, Loader2, ArrowRight,
  Satellite, ShieldCheck, Sprout, Warehouse, BadgeCheck, Gavel,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BRAND, IS_TUME } from '../../brand';

const getErrorMessage = (error) => {
  if (!error.response) {
    return 'Cannot reach the server. Check your internet connection and try again.';
  }
  if (error.response.status === 401) {
    return 'Incorrect email or password.';
  }
  if (error.response.status === 429) {
    return error.response.data?.msg || 'Too many sign-in attempts. Please try again in 15 minutes.';
  }
  return `Something went wrong on our side (error ${error.response.status}). Please try again in a moment.`;
};

// Arguments affichés à gauche, selon la marque (nkusu.com / 2tume.com)
const HIGHLIGHTS = IS_TUME
  ? [
      { Icon: Warehouse,  title: 'Warehouse receipts', text: 'Every deposit recorded, graded and traceable.' },
      { Icon: BadgeCheck, title: 'Verified quality',   text: 'Grades and varieties checked at intake.' },
      { Icon: Gavel,      title: 'Open market',        text: 'Auctions and sales on one exchange.' },
    ]
  : [
      { Icon: ShieldCheck, title: 'EUDR compliance',     text: 'Due diligence statements sent straight to TRACES.' },
      { Icon: Satellite,   title: 'Satellite monitoring', text: 'Deforestation and crop health checked from space.' },
      { Icon: Sprout,      title: 'Farm to export',       text: 'Every farm, plot and lot traceable to its origin.' },
    ];

const HEADLINE = IS_TUME ? 'The commodity exchange you can verify.' : 'Traceability from farm to export.';

// Motif discret de courbes de niveau (SVG inline, aucune image à charger)
const Contours = () => (
  <svg aria-hidden="true" className="absolute inset-0 h-full w-full opacity-[0.12]" preserveAspectRatio="none" viewBox="0 0 800 800">
    {Array.from({ length: 14 }, (_, i) => (
      <path key={i} fill="none" stroke="currentColor" strokeWidth="1.2"
        d={`M-50 ${120 + i * 48} C 150 ${60 + i * 48}, 300 ${200 + i * 48}, 450 ${130 + i * 48} S 750 ${60 + i * 48}, 900 ${150 + i * 48}`} />
    ))}
  </svg>
);

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('session') === 'expired';
  // Where to go after signing in (e.g. /membership/apply). Internal paths only:
  // never an absolute URL, so the link cannot send users to another site.
  const nextParam = searchParams.get('next') || '';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : null;
  const reduceMotion = useReducedMotion();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const response = await axiosInstance.post('/api/login', { email, password });
      localStorage.setItem('token', response.data.token);
      navigate(next || BRAND.home);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setLoading(false);
    }
  };

  const enter = (delay = 0) => reduceMotion
    ? {}
    : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, ease: 'easeOut', delay } };

  const inputClass =
    'peer w-full h-12 pl-11 pr-4 rounded-xl border border-slate-300 bg-white text-base text-slate-900 ' +
    'placeholder-slate-400 outline-none transition-colors duration-150 ' +
    'hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15 ' +
    'aria-[invalid=true]:border-red-400';
  const iconClass =
    'pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-400 transition-colors peer-focus:text-emerald-700';

  return (
    <div className="nk-font min-h-screen bg-slate-50 lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">

      {/* ── Panneau de marque (desktop) ── */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-800 text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <span className="text-emerald-200"><Contours /></span>
        <div aria-hidden="true" className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-teal-300/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 shadow-lg shadow-emerald-950/30">
            <img src="/parrotlogo.svg" alt="" className="h-7 w-7 object-contain" />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight">{BRAND.name}</p>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-200/80">{BRAND.tagline}</p>
          </div>
        </div>

        <motion.div className="relative max-w-lg" {...enter(0.05)}>
          <h2 className="text-4xl font-bold leading-[1.15] tracking-tight xl:text-5xl">{HEADLINE}</h2>
          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/15">
                  <Icon aria-hidden="true" className="h-5 w-5 text-emerald-200" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-emerald-100/75">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </motion.div>

        <p className="relative text-xs text-emerald-100/60">© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
      </aside>

      {/* ── Formulaire ── */}
      <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 lg:min-h-0">
        <motion.div className="w-full max-w-[400px]" {...enter(0.1)}>
          {/* Logo mobile */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-900 shadow-md">
              <img src="/parrotlogo.svg" alt="" className="h-7 w-7 object-contain brightness-0 invert" />
            </span>
            <div>
              <p className="text-lg font-bold tracking-tight text-slate-900">{BRAND.name}</p>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-700">{BRAND.tagline}</p>
            </div>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-2 text-[15px] text-slate-600">Sign in to your {BRAND.name} account.</p>

          {sessionExpired && !errorMessage && (
            <div role="status" className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <Clock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate={false}>
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-800">Email address</label>
              <div className="relative">
                <input
                  type="email" id="email" name="email" autoComplete="email" inputMode="email"
                  placeholder="name@company.com" required autoFocus
                  aria-invalid={!!errorMessage}
                  aria-describedby={errorMessage ? 'login-error' : undefined}
                  className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)}
                />
                <Mail aria-hidden="true" className={iconClass} />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-800">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'} id="password" name="password"
                  autoComplete="current-password" placeholder="Your password" required
                  aria-invalid={!!errorMessage}
                  aria-describedby={errorMessage ? 'login-error' : undefined}
                  className={`${inputClass} pr-12`} value={password} onChange={(e) => setPassword(e.target.value)}
                />
                <Lock aria-hidden="true" className={iconClass} />
                <button
                  type="button" onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div id="login-error" role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit" disabled={loading} aria-busy={loading}
              className="group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 text-base font-semibold text-white shadow-sm shadow-emerald-900/20 transition-colors duration-150 hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/30 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <><Loader2 aria-hidden="true" className="h-[18px] w-[18px] animate-spin" /> Signing in…</>
              ) : (
                <>Sign in <ArrowRight aria-hidden="true" className="h-[18px] w-[18px] transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" /></>
              )}
            </button>
          </form>

          <div className="mt-8 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-600">
            No account yet?{' '}
            <a href="mailto:lwetutb@gmail.com" className="font-semibold text-emerald-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded">
              Contact us to register
            </a>
            <span className="mt-1 block text-slate-500">Forgot your password? Write to the same address.</span>
          </div>
        </motion.div>
      </main>
    </div>
  );
};

export default Login;

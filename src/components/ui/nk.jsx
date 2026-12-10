// Composants UI communs de Nkusu (pages hors Weather / Exchange / E-commerce).
// Palette : émeraude (marque) + neutres slate. Icônes : lucide-react.
import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

const cx = (...c) => c.filter(Boolean).join(' ');

/** En-tête de page : titre, sous-titre, icône et actions à droite. */
// En-tête compact sur une ligne : rubrique / titre · sous-titre, les actions à droite
// (avant : trois lignes et une grande marge, qui laissaient un bandeau vide en haut des pages).
export const PageHeader = ({ icon: Icon, title, subtitle, actions, eyebrow }) => (
  <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {Icon && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
          <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
        </span>
      )}
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
            {eyebrow}<span aria-hidden="true" className="ml-2 text-slate-300">/</span>
          </p>
        )}
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-600"><span aria-hidden="true" className="mr-2 text-slate-300">·</span>{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/** Carte blanche à bord fin. */
export const Card = ({ className, children, as: As = 'div', ...rest }) => (
  <As className={cx('rounded-2xl border border-slate-200 bg-white shadow-sm', className)} {...rest}>{children}</As>
);

const BTN = {
  primary:   'bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm',
  secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50',
  ghost:     'text-slate-700 hover:bg-slate-100',
  danger:    'bg-red-600 text-white hover:bg-red-700 shadow-sm',
};

/** Bouton ; passe `to` pour un lien interne. */
export const Button = ({ variant = 'primary', icon: Icon, children, className, to, ...rest }) => {
  const cls = cx(
    'inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold',
    'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/25',
    'disabled:cursor-not-allowed disabled:opacity-60', BTN[variant], className);
  const inner = <>{Icon && <Icon aria-hidden="true" className="h-4 w-4" />}{children}</>;
  return to ? <Link to={to} className={cls} {...rest}>{inner}</Link> : <button type="button" className={cls} {...rest}>{inner}</button>;
};

/** Indicateur chiffré. */
export const StatCard = ({ icon: Icon, label, value, hint, tone = 'emerald', onClick }) => {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700', sky: 'bg-sky-50 text-sky-700',
    amber: 'bg-amber-50 text-amber-700', violet: 'bg-violet-50 text-violet-700', slate: 'bg-slate-100 text-slate-700',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick}
      className={cx('flex w-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm',
        onClick && 'cursor-pointer transition-colors hover:border-emerald-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20')}>
      {Icon && (
        <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', tones[tone])}>
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-600">{label}</p>
        <p className="text-2xl font-bold tabular-nums tracking-tight text-slate-900">{value}</p>
        {hint && <p className="mt-0.5 truncate text-xs text-slate-500">{hint}</p>}
      </div>
    </Tag>
  );
};

/** État vide : icône, message et action éventuelle. */
export const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
    {Icon && (
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Icon aria-hidden="true" className="h-6 w-6" />
      </span>
    )}
    <p className="font-semibold text-slate-900">{title}</p>
    {text && <p className="mt-1 max-w-sm text-sm text-slate-600">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

/** Badge de statut. */
export const Badge = ({ tone = 'slate', children }) => {
  const tones = {
    slate: 'bg-slate-100 text-slate-700', emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200', red: 'bg-red-50 text-red-700 ring-red-200',
    sky: 'bg-sky-50 text-sky-800 ring-sky-200',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-transparent', tones[tone])}>{children}</span>;
};

/**
 * Actions d'une ligne : quelques actions visibles + le reste dans un menu « More ».
 * Item : { label, icon, to, state, onClick, danger }  — `to` = lien interne.
 * Menu accessible : Échap ferme, flèches haut/bas, clic extérieur ferme.
 */
export const RowActions = ({ primary = [], menu = [], label = 'More actions' }) => {
  const [open, setOpen] = React.useState(false);
  const boxRef = React.useRef(null);
  const btnRef = React.useRef(null);
  const itemsRef = React.useRef([]);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    itemsRef.current[0]?.focus();
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const onMenuKey = (e) => {
    const items = itemsRef.current.filter(Boolean);
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  };

  const chip = 'inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600';
  const renderItem = ({ label: l, icon: Icon, to, state, onClick }, cls, extra = {}) => {
    const inner = <>{Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}{l}</>;
    return to
      ? <Link key={l} to={to} state={state} className={cls} {...extra}>{inner}</Link>
      : <button key={l} type="button" onClick={onClick} className={cls} {...extra}>{inner}</button>;
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
      {primary.map((a) => renderItem(a, chip))}
      {menu.length > 0 && (
        <div ref={boxRef} className="relative">
          <button ref={btnRef} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label}
            onClick={() => setOpen((o) => !o)}
            className={`${chip} px-2.5`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
            <span className="sr-only sm:not-sr-only">More</span>
          </button>
          {open && (
            <div role="menu" onKeyDown={onMenuKey}
              className="absolute right-0 z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
              {menu.map((a, i) => renderItem(
                { ...a, onClick: a.onClick && (() => { setOpen(false); a.onClick(); }) },
                `flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm font-medium focus-visible:outline-none ${
                  a.danger ? 'text-red-700 hover:bg-red-50 focus:bg-red-50 border-t border-slate-100'
                           : 'text-slate-700 hover:bg-slate-50 focus:bg-slate-50'}`,
                { role: 'menuitem', tabIndex: -1, ref: (el) => { itemsRef.current[i] = el; } },
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

/** Pages visibles : 1 … 4 5 [6] 7 8 … 8965 */
const pageWindow = (page, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => set.add(p));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((p) => set.add(p));
  const pages = [...set].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  return pages.flatMap((p, i) => (i && p - pages[i - 1] > 1 ? ['…', p] : [p]));
};

/**
 * Pagination : « Showing 1–25 of 53,787 », lignes par page, numéros de page
 * avec ellipses et saut direct à une page (utile avec des milliers de pages).
 */
export const Pagination = ({ page, totalPages, total, perPage, onPage, onPerPage, perPageOptions = [10, 25, 50, 100], noun = 'items' }) => {
  const [jump, setJump] = React.useState('');
  if (!total) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  const btn = 'inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-40';
  const go = (e) => {
    e.preventDefault();
    const n = parseInt(jump, 10);
    if (n >= 1 && n <= totalPages) { onPage(n); setJump(''); }
  };
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
        <span aria-live="polite">Showing <b className="font-semibold text-slate-900">{fmt(from)}–{fmt(to)}</b> of <b className="font-semibold text-slate-900">{fmt(total)}</b> {noun}</span>
        {onPerPage && (
          <label className="inline-flex items-center gap-2">
            Rows
            <select value={perPage} onChange={(e) => onPerPage(Number(e.target.value))}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20">
              {perPageOptions.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" className={`${btn} text-slate-700 hover:bg-slate-100`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          {pageWindow(page, totalPages).map((p, i) => p === '…'
            ? <span key={`e${i}`} className="px-1 text-sm text-slate-400" aria-hidden="true">…</span>
            : <button key={p} type="button" onClick={() => onPage(p)} aria-current={p === page ? 'page' : undefined}
                className={`${btn} tabular-nums ${p === page ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>{fmt(p)}</button>)}
          <button type="button" className={`${btn} text-slate-700 hover:bg-slate-100`} disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6"/></svg>
          </button>
          {totalPages > 7 && (
            <form onSubmit={go} className="ml-2 flex items-center gap-1.5 text-sm text-slate-600">
              <label htmlFor="page-jump">Go to</label>
              <input id="page-jump" type="number" min={1} max={totalPages} value={jump} onChange={(e) => setJump(e.target.value)}
                placeholder={String(page)}
                className="h-9 w-20 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
            </form>
          )}
        </div>
      )}
    </nav>
  );
};

/** Lignes fantômes pendant le chargement (garde la mise en page stable). */
export const ListSkeleton = ({ rows = 6 }) => (
  <div aria-busy="true" aria-label="Loading" className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-4">
        <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-100" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-1/3 animate-pulse rounded bg-slate-100" />
          <div className="h-3 w-1/5 animate-pulse rounded bg-slate-100" />
        </div>
        <div className="hidden h-8 w-64 animate-pulse rounded-lg bg-slate-100 md:block" />
      </div>
    ))}
  </div>
);

/** Champ de recherche avec icône, état « recherche en cours » et bouton d'effacement. */
export const SearchField = ({ id, value, onChange, onClear, placeholder, busy, label = 'Search' }) => (
  <div className="relative">
    <label htmlFor={id} className="sr-only">{label}</label>
    <span aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
      {busy
        ? <span className="block h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-emerald-600" />
        : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>}
    </span>
    <input id={id} type="search" value={value} onChange={onChange} placeholder={placeholder}
      className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-11 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15" />
    {value && (
      <button type="button" onClick={onClear} aria-label="Clear search"
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    )}
  </div>
);

export { fmt as formatNumber };

/** Section dépliable d'une colonne latérale (Farms, Crops, Users). */
export const Section = ({ id, title, icon: Icon, badge, open, onToggle, children }) => (
  <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
    <h2>
      <button type="button" id={`${id}-header`} aria-expanded={open} aria-controls={`${id}-panel`} onClick={onToggle}
        className="flex w-full items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-sm font-bold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
        <Icon aria-hidden="true" size={16} className="text-emerald-700" />
        <span className="flex-1">{title}</span>
        {badge}
        <ChevronDown aria-hidden="true" size={16} className={`text-slate-400 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
    </h2>
    <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-header`} hidden={!open} className="border-t border-slate-100 p-2">
      {children}
    </div>
  </div>
);


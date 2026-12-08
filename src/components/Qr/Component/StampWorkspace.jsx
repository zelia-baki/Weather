// Mise en page commune des 4 pages Digital Trace (Produce, Conservation, Export, Fertilizer),
// sur le modèle des pages Crops et Farms : la page tient dans l'écran (dès 1024 px),
// le panneau gauche (types de tampons + étapes) et l'aperçu du reçu à droite se replient en icônes,
// le formulaire défile seul au milieu.
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wheat, TreePine, Ship, FlaskConical, Check, ListChecks, Stamp,
  PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, QrCode,
} from 'lucide-react';
import { PageHeader } from '../../ui/nk';
import StepIndicator from './StepIndicator';
import { FormFeedbackContext } from './formFeedback';

export const STAMP_TYPES = [
  { key: 'produce',      to: '/qrproduce',      label: 'Produce stamps',             short: 'Produce',      Icon: Wheat },
  { key: 'conservation', to: '/qrconservation', label: 'Forest conservation stamps', short: 'Conservation', Icon: TreePine },
  { key: 'export',       to: '/qrexport',       label: 'Export stamps',              short: 'Export',       Icon: Ship },
  { key: 'fertilizer',   to: '/qrfertilizer',   label: 'Fertilizer stamps',          short: 'Fertilizer',   Icon: FlaskConical },
];

const usePersisted = (key, initial) => {
  const [v, setV] = useState(() => localStorage.getItem(key) || initial);
  useEffect(() => { localStorage.setItem(key, v); }, [key, v]);
  return [v, setV];
};

const railBtn = 'flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600';

/**
 * type        : clé de STAMP_TYPES (page active)
 * title       : titre de la page
 * stepNames   : noms des étapes ; currentStep : index ; onStep(i) : revenir à une étape déjà faite
 * hasReceipt  : un reçu est généré (pastille sur l'icône de l'aperçu replié)
 * children    : le formulaire (étape courante + navigation)
 * preview     : l'aperçu du reçu (ReceiptPreview)
 *
 * Réutilisable pour d'autres pages (ex. DDS) — props optionnelles :
 * eyebrow, icon, navTitle, navIcon, navItems [{ key, label, short, Icon, to? | onClick?, badge? }],
 * storageKey (mémorise les panneaux), previewTitle, panelExtra (bloc en bas du panneau gauche).
 * Sans stepNames (ou liste vide), la section « Steps » n'est pas affichée.
 */
const NavEntry = ({ item, className, children, ...rest }) => (item.to
  ? <Link to={item.to} className={className} {...rest}>{children}</Link>
  : <button type="button" onClick={item.onClick} className={`${className} w-full text-left`} {...rest}>{children}</button>);

const StampWorkspace = ({
  type, title, subtitle, stepNames = [], currentStep = 0, onStep, hasReceipt, children, preview,
  eyebrow = 'Digital Trace', icon, navTitle = 'Stamp type', navIcon: NavIcon = Stamp, navItems = STAMP_TYPES,
  storageKey = 'nk_stamp', previewTitle = 'Receipt preview', panelExtra,
}) => {
  const [panel, setPanel] = usePersisted(`${storageKey}_panel`, 'open');
  const [side, setSide] = usePersisted(storageKey === 'nk_stamp' ? 'nk_stamp_preview' : `${storageKey}_preview`, 'open');
  const current = navItems.find((t) => t.key === type) || navItems[0];
  const HeaderIcon = icon || current?.Icon;
  const hasSteps = stepNames.length > 0;

  // Raccourcis [ et ] : replier / déplier les panneaux (comme Crops et Farms)
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable) return;
      if (e.key === '[') setPanel((p) => (p === 'open' ? 'rail' : 'open'));
      if (e.key === ']') setSide((p) => (p === 'open' ? 'rail' : 'open'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPanel, setSide]);

  const cols = panel === 'rail'
    ? (side === 'rail' ? 'lg:grid-cols-[60px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[60px_minmax(0,1fr)_380px] xl:grid-cols-[60px_minmax(0,1fr)_460px]')
    : (side === 'rail' ? 'lg:grid-cols-[220px_minmax(0,1fr)_60px] xl:grid-cols-[250px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[220px_minmax(0,1fr)_380px] xl:grid-cols-[250px_minmax(0,1fr)_460px]');

  return (
    <div className="light-panel lg:flex lg:h-[calc(100vh-6.25rem)] lg:flex-col">
      <PageHeader icon={HeaderIcon} eyebrow={eyebrow} title={title}
        subtitle={subtitle || (hasSteps ? `Step ${currentStep + 1} of ${stepNames.length} · ${stepNames[currentStep] || ''}` : undefined)} />

      {/* Petits écrans : étapes en ligne au-dessus du formulaire */}
      {hasSteps && <div className="lg:hidden"><StepIndicator currentStep={currentStep} totalSteps={stepNames.length} stepNames={stepNames} /></div>}

      <div className={`grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)] ${cols}`}>
        {/* ── Gauche : types de tampons et étapes ── */}
        {panel === 'rail' ? (
          <aside aria-label={`${eyebrow} panel (collapsed)`} className="hidden lg:block lg:self-start">
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
              <button type="button" className={railBtn} aria-label="Show the panel" title="Show the panel ( [ )" onClick={() => setPanel('open')}>
                <PanelLeftOpen aria-hidden="true" size={18} />
              </button>
              {navItems.map((item) => (
                <NavEntry key={item.key} item={item} aria-label={item.label} title={item.label} aria-current={item.key === type ? 'page' : undefined}
                  className={`${railBtn} ${item.key === type ? 'bg-emerald-50 text-emerald-800' : ''}`}>
                  <item.Icon aria-hidden="true" size={18} />
                </NavEntry>
              ))}
            </div>
          </aside>
        ) : (
          <aside aria-label={`${eyebrow} panel`} className="nk-scroll hidden space-y-3 lg:block lg:h-full lg:overflow-y-auto lg:pr-1">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Panel</p>
              <button type="button" onClick={() => setPanel('rail')} aria-label="Hide the panel" title="Hide the panel ( [ )"
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                <PanelLeftClose aria-hidden="true" size={14} /> Hide
              </button>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
              <h2 className="flex items-center gap-2 px-2 py-1.5 text-sm font-semibold text-slate-900">
                <NavIcon aria-hidden="true" size={15} className="text-emerald-700" /> {navTitle}
              </h2>
              <nav aria-label={navTitle} className="space-y-0.5">
                {navItems.map((item) => (
                  <NavEntry key={item.key} item={item} aria-current={item.key === type ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                      item.key === type ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'}`}>
                    <item.Icon aria-hidden="true" size={16} className="text-emerald-700" />
                    <span className="flex-1">{item.short || item.label}</span>
                    {item.badge != null && <span className="rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-700 tabular-nums">{item.badge}</span>}
                  </NavEntry>
                ))}
              </nav>
            </section>

            {hasSteps && (
            <section className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
              <h2 className="flex items-center gap-2 px-2 py-1.5 text-sm font-semibold text-slate-900">
                <ListChecks aria-hidden="true" size={15} className="text-emerald-700" /> Steps
              </h2>
              <ol className="space-y-0.5">
                {stepNames.map((name, i) => {
                  const done = i < currentStep;
                  const active = i === currentStep;
                  return (
                    <li key={name}>
                      <button type="button" disabled={!done} onClick={() => onStep?.(i)}
                        aria-current={active ? 'step' : undefined}
                        title={done ? `Go back to ${name}` : undefined}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                          active ? 'bg-emerald-50 font-semibold text-emerald-900'
                          : done ? 'text-slate-700 hover:bg-slate-50' : 'cursor-default text-slate-400'}`}>
                        <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          done ? 'bg-emerald-600 text-white' : active ? 'bg-white text-emerald-800 ring-2 ring-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                          {done ? <Check size={13} /> : i + 1}
                        </span>
                        {name}
                        {done && <span className="sr-only"> (done)</span>}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
            )}
            {panelExtra}
          </aside>
        )}

        {/* ── Milieu : le formulaire ── */}
        <section aria-label="Form" className="nk-scroll min-w-0 lg:h-full lg:overflow-y-auto lg:pr-1">
          {children}
        </section>

        {/* ── Droite : aperçu du reçu ── */}
        {side === 'rail' ? (
          <aside aria-label={`${previewTitle} (collapsed)`} className="hidden lg:block lg:self-start">
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
              <button type="button" className={railBtn} aria-label={`Show the ${previewTitle.toLowerCase()}`} title={`Show the ${previewTitle.toLowerCase()} ( ] )`} onClick={() => setSide('open')}>
                <PanelRightOpen aria-hidden="true" size={18} />
              </button>
              <button type="button" className={`${railBtn} relative`} aria-label={hasReceipt ? `${previewTitle.replace(/ preview$/i, '')} ready — show it` : previewTitle} onClick={() => setSide('open')}>
                <QrCode aria-hidden="true" size={18} />
                {hasReceipt && <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500" />}
              </button>
            </div>
          </aside>
        ) : (
          <aside aria-label={previewTitle} className="min-w-0 lg:flex lg:h-full lg:min-h-0 lg:flex-col">
            <div className="mb-2 hidden items-center justify-between px-1 lg:flex">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{previewTitle}</p>
              <button type="button" onClick={() => setSide('rail')} aria-label="Hide the preview" title="Hide the preview ( ] )"
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
                Hide <PanelRightClose aria-hidden="true" size={14} />
              </button>
            </div>
            <div className="nk-scroll lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">{preview}</div>
          </aside>
        )}
      </div>
    </div>
  );
};

/** Carte du formulaire : titre de l'étape + contenu ; porte l'affichage des erreurs (FormNavigation). */
export const StampFormCard = ({ title, eyebrow, children }) => {
  const [showErrors, setShowErrors] = useState(false);
  const value = useMemo(() => ({ showErrors, setShowErrors }), [showErrors]);
  return (
    <FormFeedbackContext.Provider value={value}>
      <form data-stamp-form noValidate onSubmit={(e) => e.preventDefault()}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {(eyebrow || title) && (
          <header className="mb-6">
            {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">{eyebrow}</p>}
            {title && <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{title}</h2>}
          </header>
        )}
        {children}
      </form>
    </FormFeedbackContext.Provider>
  );
};

export default StampWorkspace;

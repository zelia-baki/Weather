import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, AlertCircle, Loader2, QrCode } from "lucide-react";
import { useFormFeedback } from "./formFeedback";

/**
 * Barre « Previous / Next » collée en bas du formulaire.
 * « Next » reste cliquable : si l'étape est incomplète, les champs manquants passent
 * en rouge, le premier reçoit le focus et le nombre restant est annoncé.
 */
const FormNavigation = ({
  currentStep, totalSteps, onPrevStep, onNextStep, onSubmit, isStepValid,
  // Bouton final (par défaut : tampons Digital Trace)
  submitLabel = "Generate QR & receipt", busyLabel = "Generating…", SubmitIcon = QrCode, submitTone = "emerald",
  // Confirmation avant l'envoi (ex. DDS) : async () => bool ; le bouton ne passe en « busy » qu'après
  confirmSubmit,
}) => {
  const { setShowErrors } = useFormFeedback();
  const [missing, setMissing] = useState(0);
  const [busy, setBusy] = useState(false);
  const barRef = useRef(null);
  const last = currentStep >= totalSteps - 1;

  // Nouvelle étape : on repart sans erreurs affichées
  useEffect(() => { setShowErrors(false); setMissing(0); }, [currentStep, setShowErrors]);
  useEffect(() => { if (isStepValid) setMissing(0); }, [isStepValid]);

  const flagMissing = () => {
    setShowErrors(true);
    const form = barRef.current?.closest("[data-stamp-form]") || document;
    const empty = [...form.querySelectorAll("input[required], select[required]")].filter((el) => !el.value);
    setMissing(empty.length || 1);
    // Après le rendu des erreurs : focus sur le premier champ manquant
    setTimeout(() => {
      const first = empty[0] || form.querySelector('[aria-invalid="true"]');
      first?.scrollIntoView?.({ block: "center", behavior: "smooth" });
      first?.focus({ preventScroll: true });
    }, 0);
  };

  const next = () => (isStepValid ? onNextStep() : flagMissing());
  const submit = async () => {
    if (!isStepValid) return flagMissing();
    if (confirmSubmit && !(await confirmSubmit())) return;
    setBusy(true);
    try { await onSubmit(); } finally { setBusy(false); }
  };

  return (
    <div ref={barRef} className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-8 rounded-b-2xl border-t border-slate-200 bg-white/95 px-6 py-4 backdrop-blur">
      <p role="status" aria-live="polite"
        className={missing ? "mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800" : "sr-only"}>
        {missing > 0 && <><AlertCircle aria-hidden="true" size={15} className="shrink-0" />
          {missing === 1 ? "1 required field is missing." : `${missing} required fields are missing.`} They are highlighted in red.</>}
      </p>

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onPrevStep} disabled={currentStep === 0}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-40">
          <ChevronLeft aria-hidden="true" size={18} /> Previous
        </button>

        <span className="text-xs font-medium text-slate-500 tabular-nums">Step {currentStep + 1} of {totalSteps}</span>

        {!last ? (
          <button type="button" onClick={next} aria-disabled={!isStepValid || undefined}
            className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
              isStepValid ? "bg-emerald-700 hover:bg-emerald-800" : "bg-emerald-700/60 hover:bg-emerald-700/70"}`}>
            Next <ChevronRight aria-hidden="true" size={18} />
          </button>
        ) : (
          <button type="button" onClick={submit} disabled={busy} aria-disabled={!isStepValid || undefined}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-wait ${
              submitTone === "amber"
                ? (isStepValid ? "bg-amber-600 hover:bg-amber-700" : "bg-amber-600/60 hover:bg-amber-600/70")
                : (isStepValid ? "bg-emerald-700 hover:bg-emerald-800" : "bg-emerald-700/60 hover:bg-emerald-700/70")}`}>
            {busy ? <Loader2 aria-hidden="true" size={16} className="animate-spin" /> : <SubmitIcon aria-hidden="true" size={16} />}
            {busy ? busyLabel : submitLabel}
          </button>
        )}
      </div>
    </div>
  );
};

export default FormNavigation;

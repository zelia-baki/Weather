import React from "react";
import { AlertCircle, Lock } from "lucide-react";
import { useFormFeedback, fieldBase, fieldTone } from "./formFeedback";

/**
 * Champ texte / nombre / date des formulaires Digital Trace.
 * readOnly  : valeur calculée (affichée « Auto », non modifiable)
 * hint      : aide sous le champ ; hintTone : 'muted' | 'ok' | 'warn'
 * showError : force l'affichage de l'erreur (sinon : après une tentative de « Next »)
 */
const HINT_TONE = { muted: "text-slate-500", ok: "text-emerald-700", warn: "text-amber-700" };

const InputField = ({
  label, name, type = "text", value, onChange, required, readOnly = false,
  placeholder, showError = false, hint, hintTone = "muted",
}) => {
  const { showErrors } = useFormFeedback();
  const invalid = (showError || showErrors) && required && !readOnly && !value;
  const describedBy = invalid ? `${name}-error` : hint ? `${name}-hint` : undefined;

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
        {label}
        {required && !readOnly && <span aria-hidden="true" className="text-red-600">*</span>}
        {required && !readOnly && <span className="sr-only">(required)</span>}
        {readOnly && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            <Lock aria-hidden="true" size={10} /> Auto
          </span>
        )}
      </label>
      <input
        type={type} id={name} name={name} value={value} onChange={onChange}
        required={required && !readOnly} readOnly={readOnly} placeholder={placeholder}
        aria-invalid={invalid || undefined} aria-describedby={describedBy}
        inputMode={type === "number" ? "decimal" : undefined}
        className={`${fieldBase} ${fieldTone({ readOnly, invalid })} ${type === "number" ? "tabular-nums" : ""}`}
      />
      {invalid ? (
        <p id={`${name}-error`} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700">
          <AlertCircle aria-hidden="true" size={13} /> {label} is required.
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className={`mt-1.5 text-xs ${HINT_TONE[hintTone] || HINT_TONE.muted}`}>{hint}</p>
      ) : null}
    </div>
  );
};

export default InputField;

import React from "react";
import { AlertCircle, ChevronDown, Lock } from "lucide-react";
import { useFormFeedback, fieldBase, fieldTone } from "./formFeedback";

const HINT_TONE = { muted: "text-slate-500", ok: "text-emerald-700", warn: "text-amber-700" };

/** Liste déroulante des formulaires Digital Trace (mêmes états que InputField). */
const SelectField = ({
  label, name, value, options, onChange, required, disabled = false,
  placeholder, showError = false, hint, hintTone = "muted",
}) => {
  const { showErrors } = useFormFeedback();
  const invalid = (showError || showErrors) && required && !disabled && !value;
  const describedBy = invalid ? `${name}-error` : hint ? `${name}-hint` : undefined;

  return (
    <div>
      <label htmlFor={name} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
        {label}
        {required && !disabled && <span aria-hidden="true" className="text-red-600">*</span>}
        {required && !disabled && <span className="sr-only">(required)</span>}
        {disabled && value && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            <Lock aria-hidden="true" size={10} /> Auto
          </span>
        )}
      </label>
      <div className="relative">
        <select
          id={name} name={name} value={value} onChange={onChange}
          required={required && !disabled} disabled={disabled}
          aria-invalid={invalid || undefined} aria-describedby={describedBy}
          className={`${fieldBase} ${fieldTone({ readOnly: disabled, invalid })} appearance-none pr-10`}
        >
          <option value="">{placeholder || `Select ${String(label || "").toLowerCase()}`}</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500" />
      </div>
      {invalid ? (
        <p id={`${name}-error`} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700">
          <AlertCircle aria-hidden="true" size={13} /> Choose the {String(label || "").toLowerCase()}.
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className={`mt-1.5 text-xs ${HINT_TONE[hintTone] || HINT_TONE.muted}`}>{hint}</p>
      ) : null}
    </div>
  );
};

export default SelectField;

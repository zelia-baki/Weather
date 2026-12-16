import React from "react";
import { Lock, Smartphone, CreditCard, ShieldCheck, Check } from "lucide-react";

// =============================================================================
// PaywallCard — ce qu'on obtient, combien, et un seul bouton pour payer.
// Affichée à la place d'un contenu payant (rapport PDF…), branchée sur
// usePaidFeature :
//
//   <PaywallCard paid={paid} title="Carbon Report" action="Generate the report"
//     perks={["PDF ready to share", "Carbon stock and CO₂ estimate"]} onPay={() => paid.run(go)} />
// =============================================================================

const PaywallCard = ({ paid, title, description, perks = [], action = "Unlock", onPay }) => {
  const terms = paid.terms;
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <div className="bg-gradient-to-br from-emerald-50 via-white to-white px-6 pt-6 pb-5 text-center">
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Lock size={22} aria-hidden="true" />
        </span>
        <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
        <p className="mt-4 text-3xl font-bold tracking-tight text-gray-900">
          {paid.priceLabel || <span className="text-base font-medium text-gray-400">Loading price…</span>}
        </p>
        {terms && <p className="mt-1 text-xs font-medium text-emerald-700">{terms}</p>}
      </div>

      <div className="px-6 pb-6 pt-4">
        {perks.length > 0 && (
          <ul className="mb-5 space-y-2 text-sm text-gray-700">
            {perks.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}

        <button type="button" onClick={onPay} disabled={paid.loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-wait disabled:bg-emerald-300">
          <Lock size={16} aria-hidden="true" />
          {paid.priceLabel ? `${action} · ${paid.priceLabel}` : action}
        </button>

        <div className="mt-4 flex items-center justify-center gap-4 text-xs text-gray-500">
          <span className="flex items-center gap-1"><Smartphone size={14} aria-hidden="true" /> MTN · Airtel</span>
          <span className="flex items-center gap-1"><CreditCard size={14} aria-hidden="true" /> Visa · Mastercard</span>
          <span className="flex items-center gap-1"><ShieldCheck size={14} aria-hidden="true" /> Secure</span>
        </div>
      </div>
    </div>
  );
};

export default PaywallCard;

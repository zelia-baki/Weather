import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import usePaidFeature from "../../hooks/usePaidFeature";
import PaywallCard from "../Payment/PaywallCard";

// Libellés lisibles des fonctionnalités payantes (même liste que le backend)
const FEATURE_TITLES = {
  reportfarmer: "EUDR Compliance Report",
  reportcarbon: "Carbon Report",
  qrexport: "Export stamps",
  eudrsubmission: "EUDR Submission",
};

// Page d'arrivée de FeatureRoute quand la fonctionnalité n'est pas payée :
// ce qu'on obtient, le prix, et le paiement sur place.
export default function PaymentRequired() {
  const navigate = useNavigate();
  const location = useLocation();
  const featureName = location.state?.featureName || null;
  const title = FEATURE_TITLES[featureName] || "This feature";
  const paid = usePaidFeature(featureName, { title, countUse: false }); // FeatureRoute consomme à l'arrivée

  const goOn = () => navigate(location.state?.from || `/${featureName || ""}`, { replace: true });

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-md">
        <button type="button" onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
        {featureName ? (
          <PaywallCard
            paid={paid}
            title={title}
            description="This feature is paid. Pay once and it opens right away."
            action="Pay and continue"
            onPay={() => paid.run(goOn)}
          />
        ) : (
          <p className="text-center text-gray-600">This feature requires payment.</p>
        )}
      </div>
      {paid.modal}
    </div>
  );
}

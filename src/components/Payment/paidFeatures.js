// =============================================================================
//  Clés des fonctionnalités payantes — les mêmes que le catalogue du backend
//  (farm_management : app/utils/paid_features.py, qui a le libellé, la
//  description et le prix suggéré). Utiliser ces constantes plutôt qu'une
//  chaîne tapée à la main : une faute de frappe rendrait l'action impayable.
//
//  Nouveau produit payant : une entrée dans le catalogue du backend, sa clé
//  ici, puis usePaidFeature(PAID.X) / <BackendPdfPanel feature={PAID.X}> ;
//  le prix se fixe dans l'écran Features (/featuresManager).
// =============================================================================
export const PAID = {
  FARM_REPORT: "reportfarmer",
  CARBON_REPORT: "reportcarbon",
  QR_EXPORT: "qrexport",
  EUDR_SUBMISSION: "eudrsubmission",
  GUEST_EUDR_REPORT: "reporteudrguest",
  GUEST_CARBON_REPORT: "reportcarbonguest",
  GUEST_NDVI_REPORT: "reportndviguest",
  RECEIPT_VERIFICATION: "receipt_verification",
};

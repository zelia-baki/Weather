// Modes de paiement des tampons Digital Trace (Produce, Fertilizer) : une seule liste.
// Elle suit les paiements que la plateforme accepte aujourd'hui (Mobile Money MTN / Airtel,
// carte via DPO), plus les règlements faits hors plateforme entre acheteur et fermier
// (espèces, virement, crédit, acompte).
export const PAYMENT_TYPES = [
  { value: "cash",          label: "Cash" },
  { value: "mobile_money",  label: "Mobile Money (MTN / Airtel)" },
  { value: "card",          label: "Card (Visa / Mastercard)" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "credit",        label: "Credit (pay later)" },
  { value: "down_payment",  label: "Down payment (part now, rest later)" },
];

// Anciennes valeurs encore présentes dans des reçus déjà imprimés
const LEGACY = { mobilemoney: "mobile_money", visa: "card" };

/** Crédit ou acompte : il reste un solde dû. */
export const isOnCredit = (type) => type === "credit" || type === "down_payment";

/** Valeur enregistrée → libellé lisible (« bank_transfer » → « Bank transfer »). */
export const paymentLabel = (value) => {
  if (!value) return "";
  const v = LEGACY[value] || value;
  return PAYMENT_TYPES.find((p) => p.value === v)?.label || String(value).replace(/_/g, " ");
};

/** Un acompte a-t-il été saisi ? */
const downPaymentOf = (data) => parseFloat(data.down_payment_amount) || 0;

/** Acompte et solde à afficher : crédit / acompte, ou un acompte saisi avec n'importe quel mode. */
export const hasBalance = (data) => isOnCredit(data.payment_type) || downPaymentOf(data) > 0;

/** Solde dû : montant − acompte (jamais négatif) dès qu'il y a crédit ou acompte, 0 sinon. */
export const balanceOf = (total, data) =>
  (hasBalance(data) ? Math.max(0, total - downPaymentOf(data)) : 0).toFixed(2);

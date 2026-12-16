// ── Numéro Mobile Money (Ouganda) ───────────────────────────────────────────
// « 0772 123 456 », « +256 772… » ou « 772123456 » → « 256772123456 ».
export const normalizePhone = (value) => {
  const d = String(value || "").replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) return `256${d.slice(1)}`;
  if (d.length === 9 && d.startsWith("7")) return `256${d}`;
  return d;
};

// Préfixes des opérateurs ougandais (après 256)
const OPERATORS = [
  { name: "MTN MoMo", prefixes: ["76", "77", "78", "79", "31", "39"], cls: "bg-yellow-100 text-yellow-900 border-yellow-300" },
  { name: "Airtel Money", prefixes: ["70", "74", "75", "20"], cls: "bg-red-50 text-red-700 border-red-200" },
];
export const operatorOf = (phone) => {
  const d = normalizePhone(phone);
  if (!d.startsWith("256") || d.length < 5) return null;
  return OPERATORS.find((o) => o.prefixes.includes(d.slice(3, 5))) || null;
};

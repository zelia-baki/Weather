import React, { useCallback, useEffect, useRef, useState } from "react";
import axiosInstance from "../axiosInstance";
import { isCurrentUserAdmin } from "./useFeatureAccess";
import { SendPaymentModal } from "../components/Payment/SendPaymentModal";

// =============================================================================
// usePaidFeature — paiement « sur le bouton » d'une fonctionnalité payante.
//
// La page reste visible ; seule l'action payante (générer un rapport,
// télécharger les reçus…) demande à payer, sur place :
//
//   const paid = usePaidFeature("qrexport");
//   <button onClick={() => paid.run(download)}>{paid.locked ? `Pay ${paid.priceLabel}` : "Download"}</button>
//   {paid.modal}
//
//   status : 'loading' | 'free' (admin, pas de feature) | 'access' (déjà payé) | 'locked'
//   run(action)  : admin → action ; accès → consomme 1 usage puis action ;
//                  sinon ouvre le paiement, et lance l'action une fois payé.
//   consume()    : consomme 1 usage (true si autorisé).
// =============================================================================

let priceCache = null; // une seule requête /api/feature/price/ pour toute la page

const loadPrices = () => {
  if (!priceCache) {
    priceCache = axiosInstance.get("/api/feature/price/")
      .then((res) => (Array.isArray(res.data) ? res.data : []))
      .catch(() => { priceCache = null; return []; });
  }
  return priceCache;
};

export const formatPrice = (amount, currency) =>
  amount == null ? null
    : `${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${currency}`;

/** Ce que le paiement donne : « 30 days · 10 uses ». */
export const accessTerms = (info) => {
  if (!info) return null;
  const parts = [];
  if (info.duration_days) parts.push(`${info.duration_days} day${info.duration_days === 1 ? "" : "s"} of access`);
  if (info.usage_limit) parts.push(info.usage_limit === 1 ? "1 use" : `${info.usage_limit} uses`);
  return parts.join(" · ") || null;
};

/** Ce qui reste d'un achat ouvert. */
export const includedText = (purchase) => {
  const parts = ['Included in your purchase'];
  if (purchase?.usage_left != null) parts.push(`${purchase.usage_left} use${purchase.usage_left === 1 ? '' : 's'} left`);
  if (purchase?.expires) {
    parts.push(`until ${new Date(purchase.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`);
  }
  return parts.join(' · ');
};

// countUse : false quand l'usage est compté ailleurs : par la page d'arrivée
// (FeatureRoute) ou par le serveur à la génération (rapports, export) — appeler
// alors `refresh()` après coup pour mettre à jour les usages restants.
export default function usePaidFeature(featureName, { title, countUse = true } = {}) {
  const admin = isCurrentUserAdmin();
  const active = !!featureName && !admin;
  const [status, setStatus] = useState(active ? "loading" : "free");
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(null);   // l'achat en cours : usages restants, fin
  const pending = useRef(null);

  // Déjà payé : on retrouve l'achat ouvert pour dire ce qu'il reste
  const loadCurrent = useCallback(() => {
    if (!active || !localStorage.getItem('token')) return;
    axiosInstance.get('/api/payments/my-access')
      .then((res) => setCurrent((Array.isArray(res.data) ? res.data : [])
        .find((a) => a.feature === featureName && a.active) || null))
      .catch(() => {});
  }, [active, featureName]);
  useEffect(() => { if (status === 'access') loadCurrent(); }, [status, loadCurrent]);

  useEffect(() => {
    if (!active) { setStatus("free"); return undefined; }
    let alive = true;
    setStatus("loading");
    loadPrices().then((list) => alive && setInfo(list.find((f) => f.feature_name === featureName) || null));
    axiosInstance.get(`/api/payments/access/${featureName}`)
      .then((res) => alive && setStatus(res.data?.access ? "access" : "locked"))
      .catch(() => alive && setStatus("locked"));
    return () => { alive = false; };
  }, [featureName, active]);

  // Après une génération comptée par le serveur : accès encore ouvert ? usages restants ?
  const refresh = useCallback(() => {
    if (!active) return;
    axiosInstance.get(`/api/payments/access/${featureName}`)
      .then((res) => setStatus(res.data?.access ? "access" : "locked"))
      .catch(() => {});
    loadCurrent();
  }, [active, featureName, loadCurrent]);

  const consume = useCallback(async () => {
    if (!active || !countUse) return true;
    try {
      const res = await axiosInstance.post(`/api/payments/consume/${featureName}`);
      loadCurrent();
      return res.data?.success === true;
    } catch {
      setStatus("locked");   // plus d'usage ou accès expiré
      return false;
    }
  }, [active, featureName, countUse, loadCurrent]);

  const run = useCallback(async (action) => {
    if (!active) return action?.();
    if (status === "access" && (await consume())) return action?.();
    pending.current = action || null;
    setOpen(true);
    return undefined;
  }, [active, status, consume]);

  const onPaid = async () => {
    setStatus("access");
    const action = pending.current;
    pending.current = null;
    if (action && (await consume())) action();
  };

  const prices = info?.prices || {};
  const currency = info?.default_currency && prices[info.default_currency] != null
    ? info.default_currency : Object.keys(prices)[0];

  return {
    status,
    loading: status === "loading",
    locked: status === "locked",
    free: status === "free",
    info,
    price: currency ? prices[currency] : null,
    currency,
    priceLabel: currency ? formatPrice(prices[currency], currency) : null,
    terms: accessTerms(info),
    current,
    // « Included in your purchase · 8 uses left · until 15 Jan 2027 »
    includedText: status === 'access' ? includedText(current) : null,
    run,
    consume,
    refresh,
    pay: (action) => { pending.current = action || null; setOpen(true); },
    modal: active ? (
      <SendPaymentModal
        isOpen={open}
        onClose={() => { setOpen(false); pending.current = null; }}
        featureName={featureName}
        title={title}
        guest={false}
        onPaymentSuccess={onPaid}
      />
    ) : null,
  };
}

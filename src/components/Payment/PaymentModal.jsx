import React, { useEffect, useRef, useState } from "react";
import { rememberPaymentReturn } from "../../utils/paymentReturn";
import axiosInstance from "../../axiosInstance";
import { Dialog } from "@headlessui/react";
import { motion } from "framer-motion";
import { showCybersourceCheckout, cybersourceErrorText } from "./cybersourceCheckout";
import { IS_TUME } from "../../brand";
import { normalizePhone, operatorOf } from "./phone";

// =============================================================================
//  PaymentModal — LE composant de paiement de toute l'application.
//
//  Il ne connaît ni les rapports, ni la boutique : tout ce qui est propre à
//  un produit passe par un « provider » (voir paymentProviders.js).
//
//    <PaymentModal
//      isOpen={open}
//      onClose={() => setOpen(false)}
//      title="Carbon Report"                 // ce que l'on achète
//      prices={{ UGX: 50000, USD: 14 }}      // montant par devise
//      defaultCurrency="UGX"
//      note="Access for 30 days"             // optionnel
//      phone="256772000000"                  // pré-rempli (optionnel)
//      lockPhone                             // ne pas laisser le modifier
//      provider={featurePaymentProvider({ featureName: "reportcarbonguest" })}
//      onSuccess={({ method, ref }) => …}
//    />
//
//  Un provider expose, pour chaque méthode qu'il supporte :
//    startMobileMoney({ phone, currency }) → { ref, message? }
//    checkMobileMoney(ref)                 → 'paid' | 'pending' | 'failed'
//    startCard({ phone, email, currency }) → { url, ref }
//    checkCard(ref)                        → 'paid' | 'pending' | 'failed'
//    mobileMoneyCurrencies                 → devises acceptées par Mobile Money
//    cybersourceInfo()                     → { enabled, test_mode, currencies }
//    quoteCybersource(currency)            → montant dans cette devise
//    startCybersource({ phone, currency }) → { captureContext, txnId }
//    completeCybersource({ txnId, token, email }) → { status, error }
//  Une méthode dont les fonctions manquent n'est simplement pas proposée.
// =============================================================================

const MOBILE_POLL_MS = 5000;
const MOBILE_MAX_MS = 3 * 60 * 1000;      // l'invite USSD expire bien avant
const CARD_POLL_MS = 10000;               // minimum 8 s (anti-429 DPO)
const CARD_MAX_MS = 5 * 60 * 60 * 1000;   // certains moyens DPO sont lents

// Référence lisible d'une transaction, quelle que soit la forme renvoyée par le provider.
const referenceOf = (ref) =>
  typeof ref === "string" || typeof ref === "number" ? String(ref)
    : ref?.txnId || ref?.transToken || ref?.token || null;

const CURRENCY_LABELS = {
  UGX: "🇺🇬 UGX - Ugandan Shilling",
  USD: "🇺🇸 USD - US Dollar",
  KES: "🇰🇪 KES - Kenyan Shilling",
  TZS: "🇹🇿 TZS - Tanzanian Shilling",
  ZAR: "🇿🇦 ZAR - South African Rand",
  GBP: "🇬🇧 GBP - British Pound",
  EUR: "🇪🇺 EUR - Euro",
  CHF: "🇨🇭 CHF - Swiss Franc",
  CAD: "🇨🇦 CAD - Canadian Dollar",
  AUD: "🇦🇺 AUD - Australian Dollar",
  JPY: "🇯🇵 JPY - Japanese Yen",
  CNY: "🇨🇳 CNY - Chinese Yuan",
  AED: "🇦🇪 AED - UAE Dirham",
  INR: "🇮🇳 INR - Indian Rupee",
  RWF: "🇷🇼 RWF - Rwandan Franc",
  XOF: "XOF - West African CFA Franc",
  XAF: "XAF - Central African CFA Franc",
  NGN: "🇳🇬 NGN - Nigerian Naira",
  GHS: "🇬🇭 GHS - Ghanaian Cedi",
  MAD: "🇲🇦 MAD - Moroccan Dirham",
};

// Conteneurs où Cybersource Unified Checkout dessine son formulaire carte.
const CYBS_SELECTION = "cybs-payment-selection";
const CYBS_SCREEN = "cybs-payment-screen";

const formatAmount = (amount, currency) =>
  `${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${currency}`;

// Un statut renvoyé par le provider, quelle que soit sa forme.
const normalizeStatus = (s) => {
  const v = String(s || "").toLowerCase();
  if (v === "paid" || v.includes("success") || v.includes("confirmed")) return "paid";
  if (v.includes("fail") || v.includes("reject") || v.includes("declin")) return "failed";
  return "pending";
};

// Dernier numéro / e-mail utilisés, pour ne pas les retaper à chaque paiement
const CONTACT_KEY = "nk_pay_contact";
const savedContact = () => {
  try { return JSON.parse(localStorage.getItem(CONTACT_KEY)) || {}; } catch { return {}; }
};
const saveContact = (phone, email) => {
  try { localStorage.setItem(CONTACT_KEY, JSON.stringify({ phone, email })); } catch { /* stockage indisponible */ }
};

const errorText = (err) => err?.response?.data?.error || err?.message || "Something went wrong.";

// ── Icônes ───────────────────────────────────────────────────────────────────
const Icon = ({ d, className = "w-6 h-6" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
  </svg>
);
const PHONE = "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z";
const CARD = "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z";
const LOCK = "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z";
const BACK = "M15 19l-7-7 7-7";
const CHEVRON = "M9 5l7 7-7 7";
const CHECK = "M5 13l4 4L19 7";
const CROSS = "M6 18L18 6M6 6l12 12";

const Spinner = ({ className = "h-5 w-5" }) => (
  <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

// ── Petites briques ─────────────────────────────────────────────────────────
const Steps = ({ current }) => {
  const labels = ["Method", "Details", "Confirm"];
  return (
    <ol className="flex items-center gap-2 mb-5 text-xs">
      {labels.map((label, i) => {
        const state = i < current ? "done" : i === current ? "active" : "todo";
        return (
          <li key={label} className="flex items-center gap-2 flex-1">
            <span className={`flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 ${
              state === "done" ? "bg-green-600 text-white"
                : state === "active" ? "bg-gray-900 text-white"
                  : "bg-gray-200 text-gray-500"}`}>
              {state === "done" ? "✓" : i + 1}
            </span>
            <span className={state === "todo" ? "text-gray-400" : "text-gray-800 font-medium"}>{label}</span>
            {i < labels.length - 1 && <span className="flex-1 h-px bg-gray-200" />}
          </li>
        );
      })}
    </ol>
  );
};

const HowItWorks = ({ steps }) => (
  <ol className="mb-4 space-y-1.5 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">
    {steps.map((s, i) => (
      <li key={i} className="flex gap-2">
        <span className="font-semibold text-gray-400">{i + 1}.</span>
        <span>{s}</span>
      </li>
    ))}
  </ol>
);

const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-gray-500 mt-1">{hint}</span>}
  </label>
);

// Couleurs explicites : la modale s'ouvre aussi dans la boutique, dont le thème
// sombre donne un texte presque blanc — le numéro devenait illisible sur fond blanc.
const inputCls = "w-full p-2.5 bg-white text-gray-900 placeholder-gray-400 text-base font-medium tracking-wide border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 disabled:bg-gray-100 disabled:text-gray-700";

const BackLink = ({ onClick }) => (
  <button type="button" onClick={onClick}
    className="mb-3 text-sm text-gray-500 hover:text-gray-800 flex items-center">
    <Icon d={BACK} className="w-4 h-4 mr-1" /> Choose another method
  </button>
);

// ── Vérification en cours (façon « Verifying payment ») ─────────────────────
// Un anneau compte les secondes jusqu'à la prochaine vérification ; chaque
// tentative est visible, la référence se copie, « Check now » n'attend pas.
const VerifyRing = ({ seconds, fraction, checking }) => {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto w-28 h-28">
      <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" className="pm-ring-track" stroke="#e5e7eb" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
          className="pm-ring" stroke="#16a34a"
          strokeDasharray={c} strokeDashoffset={c * (1 - fraction)}
          style={{ transition: checking ? "none" : "stroke-dashoffset .25s linear" }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {checking
          ? <Spinner className="h-8 w-8 text-gray-400" />
          : <span className="pm-count text-4xl font-bold text-gray-900 tabular-nums">{seconds}</span>}
      </div>
    </div>
  );
};

const CopyRef = ({ value }) => {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  const copy = () => {
    navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };
  return (
    <p className="text-xs text-gray-500 break-all">
      Transaction ID: <span className="font-mono text-gray-700">{value}</span>{" "}
      <button type="button" onClick={copy} className="underline hover:text-gray-800">{copied ? "Copied" : "Copy"}</button>
    </p>
  );
};

// ── Habillage boutique ───────────────────────────────────────────────────────
// Appliqué seulement avec variant="storefront" (panier, abonnements, reçus) :
// les mêmes couleurs, polices et arrondis que le reste de la boutique. Les
// autres écrans de la plateforme gardent l'apparence par défaut. Sur 2tume,
// les mêmes règles prennent le bleu nuit et l'orange de la marque.
const SKIN_TOKENS = IS_TUME
  ? { ink: "#0b1b2b", inkRgb: "11,27,43", accent: "#d24e0c", accentDark: "#b5420a", accentRgb: "210,78,12",
      warm: "#b42318", warmRgb: "180,35,24", cream: "#f4f6f9", glowRgb: "210,78,12",
      body: "'Inter', sans-serif", title: "'Space Grotesk', sans-serif", titleWeight: 700, titleSize: "24px" }
  : { ink: "#2b1e15", inkRgb: "43,30,21", accent: "#2f5d3a", accentDark: "#264d30", accentRgb: "47,93,58",
      warm: "#a8642a", warmRgb: "168,100,42", cream: "#f6f5f2", glowRgb: "226,183,124",
      body: "'Epilogue', sans-serif", title: "'Cormorant Garamond', serif", titleWeight: 500, titleSize: "26px" };

const skinCss = (t) => `
  .pm-store .pm-ring { stroke: ${t.accent} !important; }
  .pm-store .pm-ring-track { stroke: rgba(${t.inkRgb},0.08) !important; }
  .pm-store .pm-count { color: ${t.ink} !important; }
  .pm-store .border-green-100 { border-color: rgba(${t.accentRgb},0.18) !important; }
` + STOREFRONT_SKIN_BASE
  .replaceAll("#2b1e15", t.ink).replaceAll("43,30,21", t.inkRgb)
  .replaceAll("#2f5d3a", t.accent).replaceAll("#264d30", t.accentDark).replaceAll("47,93,58", t.accentRgb)
  .replaceAll("#a8642a", t.warm).replaceAll("168,100,42", t.warmRgb)
  .replaceAll("#f6f5f2", t.cream).replaceAll("226,183,124", t.glowRgb)
  .replace("font-family: 'Epilogue', sans-serif", `font-family: ${t.body}`)
  .replace("font-family: 'Cormorant Garamond', serif; font-size: 26px; font-weight: 500",
    `font-family: ${t.title}; font-size: ${t.titleSize}; font-weight: ${t.titleWeight}`);

const STOREFRONT_SKIN_BASE = `
  .pm-store { background: #ffffff !important; border-radius: 26px !important; font-family: 'Epilogue', sans-serif;
    box-shadow: 0 40px 90px rgba(43,30,21,0.25) !important; }
  .pm-store .pm-head { background: radial-gradient(ellipse 80% 120% at 100% 0%, rgba(226,183,124,0.25), transparent 60%), #f6f5f2 !important;
    color: #2b1e15 !important; padding: 26px 26px 22px !important; border-bottom: 1px solid rgba(43,30,21,0.1); }
  .pm-store .pm-head p, .pm-store .pm-head button { color: rgba(43,30,21,0.55) !important; }
  .pm-store .pm-head button:hover { color: #2b1e15 !important; }
  .pm-store .pm-title { color: #2b1e15 !important; font-family: 'Cormorant Garamond', serif; font-size: 26px; font-weight: 500; line-height: 1.1; }
  .pm-store .pm-head .pm-amount { color: #2b1e15 !important; font-weight: 600; letter-spacing: -0.5px; }
  .pm-store .p-6 { padding: 26px !important; }

  .pm-store .bg-green-600, .pm-store .bg-blue-600, .pm-store .bg-gray-900:not(.pm-head) { background: #2f5d3a !important; }
  .pm-store button.bg-green-600, .pm-store button.bg-blue-600, .pm-store button.bg-gray-900 { border-radius: 999px !important; padding-top: 15px; padding-bottom: 15px; }
  .pm-store button.bg-green-600:hover:not(:disabled), .pm-store button.bg-blue-600:hover:not(:disabled), .pm-store button.bg-gray-900:hover { background: #264d30 !important; }
  .pm-store button:disabled.bg-green-600, .pm-store button:disabled.bg-blue-600 { background: rgba(43,30,21,0.1) !important; color: rgba(43,30,21,0.42) !important; }

  .pm-store .text-gray-900, .pm-store .text-gray-800 { color: #2b1e15 !important; }
  .pm-store .text-gray-700, .pm-store .text-gray-600, .pm-store .text-gray-500 { color: rgba(43,30,21,0.62) !important; }
  .pm-store .text-gray-400 { color: rgba(43,30,21,0.42) !important; }
  .pm-store .border-gray-200, .pm-store .border-gray-300 { border-color: rgba(43,30,21,0.12) !important; }
  .pm-store .bg-gray-50, .pm-store .bg-gray-100 { background: #f6f5f2 !important; }
  .pm-store .bg-gray-200 { background: rgba(43,30,21,0.1) !important; }

  .pm-store .rounded-xl { border-radius: 16px !important; }
  .pm-store button.rounded-xl.border { background: #fff; }
  .pm-store button.rounded-xl.border:hover:not(:disabled) { border-color: #2f5d3a !important; background: rgba(47,93,58,0.05) !important; }

  .pm-store .bg-green-50, .pm-store .bg-green-100 { background: rgba(47,93,58,0.08) !important; }
  .pm-store .text-green-600 { color: #2f5d3a !important; }
  .pm-store .text-blue-600 { color: #2f5d3a !important; }
  .pm-store .bg-red-50 { background: rgba(168,100,42,0.06) !important; }
  .pm-store .bg-red-100 { background: rgba(168,100,42,0.12) !important; }
  .pm-store .text-red-600 { color: #a8642a !important; }
  .pm-store .border-red-200 { border-color: rgba(168,100,42,0.3) !important; }
  .pm-store .bg-yellow-100, .pm-store .bg-yellow-50 { background: rgba(138,90,53,0.1) !important; }
  .pm-store .text-yellow-800 { color: #8a5a35 !important; }

  .pm-store input, .pm-store select { border-radius: 12px !important; padding: 12px 14px !important; background: #fff !important;
    color: #2b1e15 !important; border-color: rgba(43,30,21,0.15) !important; }
  .pm-store input:focus, .pm-store select:focus { border-color: #2f5d3a !important; box-shadow: 0 0 0 3px rgba(47,93,58,0.14) !important; }
`;
const STOREFRONT_SKIN = skinCss(SKIN_TOKENS);

// =============================================================================
const NO_PRICES = {};

export default function PaymentModal({
  isOpen,
  onClose,
  title,
  prices: priceMap,      // null/undefined = prix en cours de chargement
  defaultCurrency,
  note,
  phone: initialPhone = "",
  email: initialEmail = "",
  lockPhone = false,
  provider = {},
  onSuccess,
  returnPath = null,     // carte : DPO s'ouvre dans cet onglet puis y revient (voir utils/paymentReturn)
  afterNote = null,      // ligne sous le reçu : où retrouver l'achat plus tard
  variant = "default",   // "storefront" : habillage boutique (crème, marron, vert) — voir STOREFRONT_SKIN
}) {
  const store = variant === "storefront";
  const prices = priceMap || NO_PRICES;
  const startPhone = initialPhone || (lockPhone ? "" : savedContact().phone || "");
  const startEmail = initialEmail || savedContact().email || "";
  // step : 'method' | 'details' | 'waiting' | 'success' | 'failed'
  const [step, setStep] = useState("method");
  const [method, setMethod] = useState(null);         // 'mobile' | 'card' | 'cybersource'
  const [phone, setPhone] = useState(startPhone);
  const [email, setEmail] = useState(startEmail);
  const [paidWith, setPaidWith] = useState(null);     // récapitulatif affiché après paiement
  const [currency, setCurrency] = useState(defaultCurrency || Object.keys(prices)[0] || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [cardUrl, setCardUrl] = useState(null);
  const timer = useRef(null);

  // ── Carte Cybersource ──
  const [cybs, setCybs] = useState(null);                 // { enabled, test_mode, currencies }
  const [cybsCurrency, setCybsCurrency] = useState("USD");
  const [cybsQuote, setCybsQuote] = useState(null);       // { currency, amount } | { currency, error }
  const [cybsSession, setCybsSession] = useState(null);   // { captureContext, txnId }

  useEffect(() => {
    if (!isOpen || !provider.cybersourceInfo) return;
    let alive = true;
    provider.cybersourceInfo()
      .then((info) => {
        if (!alive) return;
        setCybs(info);
        const list = info?.currencies || [];
        setCybsCurrency(list.includes(currency) ? currency : list.includes("USD") ? "USD" : list[0]);
      })
      .catch(() => alive && setCybs({ enabled: false }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !cybs?.enabled || !cybsCurrency) return;
    if (prices[cybsCurrency] != null) { setCybsQuote({ currency: cybsCurrency, amount: prices[cybsCurrency] }); return; }
    let alive = true;
    setCybsQuote(null);
    provider.quoteCybersource(cybsCurrency)
      .then((amount) => alive && setCybsQuote({ currency: cybsCurrency, amount }))
      .catch(() => alive && setCybsQuote({ currency: cybsCurrency, error: true }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, cybs?.enabled, cybsCurrency, prices[cybsCurrency]]);

  const cybsAmount = cybsQuote && cybsQuote.currency === cybsCurrency && !cybsQuote.error ? cybsQuote.amount : null;

  const currencies = Object.keys(prices);
  const mobileCurrencies = provider.mobileMoneyCurrencies || ["UGX"];
  // Mobile Money (IO) ne prélève qu'en UGX : prix UGX s'il existe, sinon le
  // prix (ex. USD) converti au taux du jour par le backend, comme au prélèvement.
  const pricedMobile = mobileCurrencies.includes(currency)
    ? currency
    : mobileCurrencies.find((c) => prices[c] != null);
  const mobileCurrency = pricedMobile || mobileCurrencies[0];
  const quoteBase = defaultCurrency && prices[defaultCurrency] != null ? defaultCurrency : currency;
  const [quote, setQuote] = useState(null);   // { base, price, amount } | { base, price, error }

  useEffect(() => {
    if (!isOpen || pricedMobile || prices[quoteBase] == null) return;
    const price = prices[quoteBase];
    if (quote && quote.base === quoteBase && quote.price === price) return;
    axiosInstance.get("/api/payments/fx/ugx", { params: { amount: price, currency: quoteBase } })
      .then((res) => setQuote({ base: quoteBase, price, amount: res.data.amount }))
      .catch(() => setQuote({ base: quoteBase, price, error: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pricedMobile, quoteBase, prices[quoteBase]]);

  const quoteReady = quote && quote.base === quoteBase && quote.price === prices[quoteBase];
  const mobileAmount = pricedMobile
    ? prices[pricedMobile]
    : (quoteReady && !quote.error ? quote.amount : null);

  // ── Vérification : une tentative toutes les `every` ms, visible à l'écran ──
  const pollCfg = useRef(null);            // { check, ref, every, maxMs, timeoutMessage, started }
  const checkingRef = useRef(false);
  const [reference, setReference] = useState(null);
  const [attempts, setAttempts] = useState(0);
  const [nextAt, setNextAt] = useState(0);
  const [checking, setChecking] = useState(false);
  const [now, setNow] = useState(Date.now());

  const stopPolling = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // Réinitialise à chaque ouverture ; coupe le polling à la fermeture.
  useEffect(() => {
    if (isOpen) {
      setStep("method"); setMethod(null); setMessage(""); setCardUrl(null); setBusy(false);
      setPhone(startPhone); setEmail(startEmail); setCybsSession(null); setPaidWith(null);
      setReference(null); setAttempts(0); setChecking(false);
    }
    return () => { stopPolling(); pollCfg.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (defaultCurrency) setCurrency(defaultCurrency);
    else if (!prices[currency] && currencies.length) setCurrency(currencies[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultCurrency, currencies.join(",")]);

  useEffect(() => stopPolling, []);

  // ── Méthodes disponibles ────────────────────────────────────────────────
  const methods = [
    provider.startMobileMoney && {
      key: "mobile",
      icon: PHONE,
      title: "Mobile Money",
      text: "MTN or Airtel. A payment request pops up on your phone: just enter your PIN.",
      recommended: true,
      disabledReason: mobileAmount != null ? null
        : (pricedMobile || quoteReady || prices[quoteBase] == null)
          ? "Not available right now. Please use Card or Mobile Money (DPO)."
          : "Loading today's UGX rate…",
    },
    provider.startCard && {
      key: "card",
      icon: CARD,
      title: "Card or Mobile Money (DPO)",
      text: returnPath
        ? "Visa, Mastercard or mobile money on DPO's secure page. You come back here automatically."
        : "Visa, Mastercard or mobile money on DPO's secure page, opened in a new tab.",
    },
    provider.startCybersource && cybs?.enabled && {
      key: "cybersource",
      icon: CARD,
      title: "Card in USD, EUR or another currency",
      text: "Visa, Mastercard or Amex. The secure card form opens right here.",
      badge: cybs.test_mode ? "Test" : null,
    },
  ].filter(Boolean);

  const amountFor = (m) => (m === "mobile" ? mobileAmount : m === "cybersource" ? cybsAmount : prices[currency]);
  const currencyFor = (m) => (m === "mobile" ? mobileCurrency : m === "cybersource" ? cybsCurrency : currency);
  const shownAmount = method ? amountFor(method) : prices[currency];
  const shownCurrency = method ? currencyFor(method) : currency;

  // ── Polling commun aux deux passerelles ─────────────────────────────────
  const schedule = (ms) => {
    stopPolling();
    setNextAt(Date.now() + ms);
    timer.current = setTimeout(runCheck, ms);
  };

  const runCheck = async () => {
    const cfg = pollCfg.current;
    if (!cfg || checkingRef.current) return;
    stopPolling();
    checkingRef.current = true;
    setChecking(true);
    let status = "pending";
    try {
      status = normalizeStatus(await cfg.check(cfg.ref));
    } catch (err) {
      // Une erreur réseau ponctuelle n'est pas un échec de paiement.
      console.warn("[PaymentModal] status check failed, retrying", err);
    }
    checkingRef.current = false;
    if (pollCfg.current !== cfg) return;   // fermé ou relancé entre-temps
    setChecking(false);
    setAttempts((n) => n + 1);

    if (status === "paid") {
      pollCfg.current = null;
      setPaidWith({ method, amount: amountFor(method), currency: currencyFor(method), ref: referenceOf(cfg.ref) });
      setStep("success");
      onSuccess?.({ method, ref: cfg.ref });
    } else if (status === "failed") {
      pollCfg.current = null;
      setMessage("The payment was declined or cancelled. No money was taken.");
      setStep("failed");
    } else if (Date.now() - cfg.started >= cfg.maxMs) {
      // Pas d'échec : l'argent a peut-être été pris. On garde la référence
      // et l'utilisateur peut relancer la vérification.
      setMessage(cfg.timeoutMessage);
      setStep("pending");
    } else {
      schedule(cfg.every);
    }
  };

  const poll = (check, ref, every, maxMs, timeoutMessage) => {
    pollCfg.current = { check, ref, every, maxMs, timeoutMessage, started: Date.now() };
    setReference(referenceOf(ref));
    setAttempts(0);
    setChecking(false);
    schedule(every);
  };

  const checkNow = () => { if (!checkingRef.current) runCheck(); };

  // « Check again » après le délai : on repart pour un nouveau cycle.
  const resumePolling = () => {
    const cfg = pollCfg.current;
    if (!cfg) return;
    cfg.started = Date.now();
    setMessage("");
    setStep("waiting");
    runCheck();
  };

  // L'anneau avance à l'écran entre deux tentatives.
  useEffect(() => {
    if (step !== "waiting") return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [step]);

  const cfgEvery = pollCfg.current?.every || 1;
  const remainingMs = Math.max(0, nextAt - now);
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const ringFraction = checking ? 1 : remainingMs / cfgEvery;

  const startMobile = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage("");
    const number = lockPhone ? phone : normalizePhone(phone);
    setPhone(number);
    try {
      const { ref, message: msg } = await provider.startMobileMoney({ phone: number, email, currency: mobileCurrency });
      if (!lockPhone) saveContact(number, email);
      setMessage(msg || "");
      setStep("waiting");
      poll(provider.checkMobileMoney, ref, MOBILE_POLL_MS, MOBILE_MAX_MS,
        "We didn't receive a confirmation in time. If money was taken, contact support; otherwise try again.");
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const startCard = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage("");
    try {
      const { url, ref } = await provider.startCard({ phone, email, currency });
      if (!lockPhone) saveContact(phone, email);
      if (returnPath) {
        // Même onglet : au retour, /payment/success renvoie à returnPath, qui
        // vérifie le paiement et génère le rapport lui-même.
        rememberPaymentReturn(ref, returnPath);
        window.location.assign(url);
        return;
      }
      setCardUrl(url);
      // Bloqué par le navigateur ? Pas grave : le lien reste affiché.
      window.open(url, "_blank");
      setStep("waiting");
      poll(provider.checkCard, ref, CARD_POLL_MS, CARD_MAX_MS,
        "Your payment is still being processed. You'll be notified once it is confirmed.");
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const startCybersource = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage("");
    try {
      const session = await provider.startCybersource({ phone, currency: cybsCurrency });
      setCybsSession(session);
      setStep("cardform");   // les conteneurs s'affichent, puis l'effet ci-dessous lance le formulaire
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  // Formulaire carte Cybersource : affiché une fois les conteneurs dans le DOM.
  // cybsRun = txn en cours ; changer d'étape ne l'annule pas (le passage à
  // « waiting » doit laisser la confirmation se terminer), revenir aux
  // méthodes ou fermer, si.
  const cybsRun = useRef(null);
  useEffect(() => { if (!isOpen || !cybsSession) cybsRun.current = null; }, [isOpen, cybsSession]);
  useEffect(() => {
    if (step !== "cardform" || !cybsSession || cybsRun.current === cybsSession.txnId) return;
    const run = cybsSession.txnId;
    cybsRun.current = run;
    const alive = () => cybsRun.current === run;
    (async () => {
      let token;
      try {
        token = await showCybersourceCheckout(cybsSession.captureContext, {
          paymentSelection: `#${CYBS_SELECTION}`, paymentScreen: `#${CYBS_SCREEN}`,
        });
      } catch (err) {
        if (!alive()) return;
        setMessage(cybersourceErrorText(err));
        setStep("failed");
        return;
      }
      if (!alive()) return;
      setStep("waiting");
      const { status, error } = await provider.completeCybersource({ txnId: run, token, email });
      if (!alive()) return;
      const s = normalizeStatus(status);
      if (s === "paid") {
        setPaidWith({ method: "cybersource", amount: cybsAmount, currency: cybsCurrency, ref: run });
        setStep("success");
        onSuccess?.({ method: "cybersource", ref: run });
      } else {
        setMessage(error || (s === "pending"
          ? "Your payment is under review. Access opens once it is approved."
          : "The payment was declined. No money was taken."));
        setStep("failed");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, cybsSession]);

  const chooseMethod = (key) => { setMethod(key); setMessage(""); setStep("details"); };
  const backToMethods = () => { stopPolling(); pollCfg.current = null; setMethod(null); setMessage(""); setCybsSession(null); setStep("method"); };

  // Pendant l'attente, un clic hors du modal ne doit pas tout annuler.
  const handleDialogClose = () => { if (step !== "waiting" && step !== "pending") onClose?.(); };

  // Annuler pendant l'attente : si la demande est déjà approuvée sur le
  // téléphone, l'argent part quand même. On le dit avant d'abandonner le suivi.
  const cancelWaiting = () => {
    const ok = window.confirm(
      "Stop checking this payment?\n\nIf you have already approved it, the money may still be taken. " +
      "Keep this window open until it is confirmed, or note the transaction ID for support."
    );
    if (ok) backToMethods();
  };

  const stepIndex = { method: 0, details: 1, cardform: 2, waiting: 2, pending: 2, success: 3, failed: 2 }[step];
  const phoneValid = phone.replace(/\D/g, "").length >= 9;
  const operator = operatorOf(phone);
  const METHOD_NAMES = { mobile: "Mobile Money", card: "Card / DPO", cybersource: "Card" };

  // ── Rendu ───────────────────────────────────────────────────────────────
  return (
    <Dialog open={isOpen} onClose={handleDialogClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/40" aria-hidden="true"
        style={store ? { background: "rgba(43,30,21,0.42)", backdropFilter: "blur(6px)" } : undefined} />
      <div className="fixed inset-0 flex items-center justify-center p-4 overflow-y-auto">
        <Dialog.Panel
          as={motion.div}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          className={`bg-white rounded-2xl w-full max-w-md shadow-xl relative overflow-hidden${store ? " pm-store" : ""}`}
        >
          {store && <style>{STOREFRONT_SKIN}</style>}
          {/* En-tête : ce qu'on paie et combien, toujours visible */}
          <div className="pm-head bg-gray-900 text-white px-6 pt-5 pb-4">
            <button onClick={step === "waiting" || step === "pending" ? cancelWaiting : onClose} aria-label="Close"
              className="absolute top-4 right-4 text-white/60 hover:text-white">
              <Icon d={CROSS} />
            </button>
            <p className="text-[11px] uppercase tracking-widest text-white/50">You are paying for</p>
            <Dialog.Title className="pm-title text-lg font-semibold pr-8">{title}</Dialog.Title>
            {shownAmount != null ? (
              <p className="pm-amount text-3xl font-bold mt-2">{formatAmount(shownAmount, shownCurrency)}</p>
            ) : (
              <p className="text-sm text-yellow-300 mt-2">
                {!priceMap ? "Loading price…" : currencies.length
                  ? "No price is configured for this currency."
                  : "Pricing is not configured yet. Please contact support."}
              </p>
            )}
            {note && <p className="text-xs text-white/60 mt-1">{note}</p>}
          </div>

          <div className="p-6">
            {step !== "success" && <Steps current={stepIndex} />}

            {/* ── 1. Choix de la méthode ──────────────────────────────── */}
            {step === "method" && (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">How would you like to pay?</p>
                {methods.map((m) => {
                  const disabled = !!m.disabledReason;
                  return (
                    <button key={m.key} type="button" disabled={disabled}
                      onClick={() => chooseMethod(m.key)}
                      className={`w-full flex items-center gap-3 text-left p-4 rounded-xl border transition ${
                        disabled ? "border-gray-200 bg-gray-50 cursor-not-allowed opacity-60"
                          : "border-gray-200 hover:border-green-500 hover:bg-green-50"}`}>
                      <span className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700 shrink-0">
                        <Icon d={m.icon} className="w-5 h-5" />
                      </span>
                      <span className="flex-1">
                        <span className="flex items-center gap-2 font-semibold text-gray-900">
                          <span>{m.title}</span>
                          {m.recommended && !disabled && (
                            <span className="text-[10px] uppercase bg-green-100 text-green-800 px-1.5 py-0.5 rounded">Fastest</span>
                          )}
                          {m.badge && (
                            <span className="text-[10px] uppercase bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded">
                              {m.badge}
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-gray-500 mt-0.5">{m.disabledReason || m.text}</span>
                      </span>
                      {!disabled && amountFor(m.key) != null && (
                        <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">{formatAmount(amountFor(m.key), currencyFor(m.key))}</span>
                      )}
                      {!disabled && <Icon d={CHEVRON} className="w-4 h-4 text-gray-400" />}
                    </button>
                  );
                })}
                <p className="pt-1 flex items-center justify-center gap-1.5 text-xs text-gray-400">
                  <Icon d={LOCK} className="w-3.5 h-3.5" /> Secure payment · you only pay once it is confirmed
                </p>
              </div>
            )}

            {/* ── 2a. Mobile Money ────────────────────────────────────── */}
            {step === "details" && method === "mobile" && (
              <form onSubmit={startMobile} className="space-y-4">
                <BackLink onClick={backToMethods} />
                <HowItWorks steps={[
                  "Check the phone number below.",
                  "Tap “Send request”: a prompt appears on that phone.",
                  "Enter your Mobile Money PIN to approve. This page updates by itself.",
                ]} />
                <Field label="Mobile Money number" hint="MTN or Airtel, e.g. 0772 123 456 or 256772123456">
                  <div className="relative">
                    <input type="tel" inputMode="tel" autoComplete="tel" className={`${inputCls} pr-28`} value={phone} required
                      placeholder="0772 123 456" disabled={lockPhone || busy}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={() => !lockPhone && setPhone((p) => normalizePhone(p) || p)} />
                    {operator && (
                      <span className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-md border px-2 py-0.5 text-xs font-semibold ${operator.cls}`}>
                        {operator.name}
                      </span>
                    )}
                  </div>
                </Field>
                {message && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{message}</p>}
                <button type="submit" disabled={busy || !phoneValid || amountFor("mobile") == null}
                  className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2">
                  {busy ? <><Spinner /> Sending request…</> : `Send request · ${formatAmount(amountFor("mobile") ?? 0, mobileCurrency)}`}
                </button>
              </form>
            )}

            {/* ── 2b. Carte / DPO ─────────────────────────────────────── */}
            {step === "details" && method === "card" && (
              <form onSubmit={startCard} className="space-y-4">
                <BackLink onClick={backToMethods} />
                <HowItWorks steps={[
                  "Tap “Continue to secure payment”: DPO opens in a new tab.",
                  "Pay with your card or mobile money there.",
                  "Come back to this tab: it confirms automatically.",
                ]} />
                {!lockPhone && (
                  <Field label="Phone number">
                    <input type="tel" className={inputCls} value={phone} required
                      placeholder="+256XXXXXXXXX" disabled={busy}
                      onChange={(e) => setPhone(e.target.value)} />
                  </Field>
                )}
                <Field label="Email (optional)" hint="For your payment receipt.">
                  <input type="email" className={inputCls} value={email} placeholder="you@email.com"
                    disabled={busy} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                {currencies.length > 1 && (
                  <Field label="Currency">
                    <select className={inputCls} value={currency} disabled={busy}
                      onChange={(e) => setCurrency(e.target.value)}>
                      {currencies.map((c) => <option key={c} value={c}>{CURRENCY_LABELS[c] || c}</option>)}
                    </select>
                  </Field>
                )}
                {message && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{message}</p>}
                <button type="submit" disabled={busy || prices[currency] == null || (!lockPhone && !phone)}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2">
                  {busy ? <><Spinner /> Opening payment page…</> : <><Icon d={LOCK} className="w-5 h-5" /> Continue to secure payment</>}
                </button>
                <p className="text-xs text-gray-400 text-center">Secure payment powered by DPO Pay</p>
              </form>
            )}

            {/* ── 2c. Carte Cybersource (toutes devises) ──────────────── */}
            {step === "details" && method === "cybersource" && (
              <form onSubmit={startCybersource} className="space-y-4">
                <BackLink onClick={backToMethods} />
                {cybs?.test_mode && (
                  <p className="text-sm text-yellow-800 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    🧪 <strong>Test mode</strong> (admins only): use a Cybersource test card such as
                    4111 1111 1111 1111. No real card is charged.
                  </p>
                )}
                <HowItWorks steps={[
                  "Choose the currency you want to pay in.",
                  "Tap “Continue”: the secure card form appears here.",
                  "Enter your card: this page confirms automatically.",
                ]} />
                <Field label="Currency" hint={prices[cybsCurrency] == null && cybsAmount != null ? "Converted at today's exchange rate." : null}>
                  <select className={inputCls} value={cybsCurrency} disabled={busy}
                    onChange={(e) => setCybsCurrency(e.target.value)}>
                    {(cybs?.currencies || []).map((c) => <option key={c} value={c}>{CURRENCY_LABELS[c] || c}</option>)}
                  </select>
                </Field>
                {!lockPhone && (
                  <Field label="Phone number">
                    <input type="tel" className={inputCls} value={phone} required
                      placeholder="+256XXXXXXXXX" disabled={busy}
                      onChange={(e) => setPhone(e.target.value)} />
                  </Field>
                )}
                <Field label="Email (optional)" hint="For your payment receipt.">
                  <input type="email" className={inputCls} value={email} placeholder="you@email.com"
                    disabled={busy} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                {cybsQuote?.error && cybsQuote.currency === cybsCurrency && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">
                    No price is available in {cybsCurrency} right now. Please choose another currency.
                  </p>
                )}
                {message && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{message}</p>}
                <button type="submit" disabled={busy || cybsAmount == null || (!lockPhone && !phone)}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2">
                  {busy ? <><Spinner /> Preparing secure form…</>
                    : cybsAmount == null ? <><Spinner /> Loading price…</>
                      : <><Icon d={LOCK} className="w-5 h-5" /> Continue · {formatAmount(cybsAmount, cybsCurrency)}</>}
                </button>
                <p className="text-xs text-gray-400 text-center">Secure card payment powered by Cybersource (Visa)</p>
              </form>
            )}

            {step === "cardform" && (
              <div className="space-y-3">
                <BackLink onClick={backToMethods} />
                <p className="text-sm text-gray-600">
                  Enter your card details below. You pay <strong>{formatAmount(cybsAmount ?? 0, cybsCurrency)}</strong>.
                </p>
                <div id={CYBS_SELECTION} />
                <div id={CYBS_SCREEN} className="min-h-[120px]" />
              </div>
            )}

            {/* ── 3. Attente de confirmation ──────────────────────────── */}
            {step === "waiting" && method !== "cybersource" && (
              <div className="text-center space-y-4" aria-live="polite">
                <p className="font-semibold text-gray-900">
                  {method === "mobile" ? "Check your phone" : "Complete the payment in the new tab"}
                </p>
                <p className="text-sm text-gray-600">
                  {method === "mobile"
                    ? <>We sent a payment request to <strong>{phone}</strong>. Enter your Mobile Money PIN to approve it.</>
                    : <>Keep this page open: it updates as soon as DPO confirms the payment. Some methods can take a while.</>}
                </p>

                <VerifyRing seconds={secondsLeft} fraction={ringFraction} checking={checking} />
                <p className="text-sm text-gray-500">
                  {checking ? "Checking payment status…"
                    : <>Checking payment status in <strong className="text-gray-800">{secondsLeft}</strong> second{secondsLeft === 1 ? "" : "s"}</>}
                </p>

                <div className="rounded-xl bg-green-50 border border-green-100 p-3 text-left space-y-1">
                  <p className="text-sm text-gray-700 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-green-600 animate-pulse shrink-0" />
                    {attempts === 0 ? "Waiting for the operator's confirmation…"
                      : `Payment is still processing. Checking again… (check ${attempts})`}
                  </p>
                  <CopyRef value={reference} />
                </div>

                {method === "card" && cardUrl && (
                  <a href={cardUrl} target="_blank" rel="noreferrer" className="inline-block text-sm text-blue-600 underline">
                    The page didn&apos;t open? Open the payment page
                  </a>
                )}
                {message && <p className="text-xs text-gray-500">{message}</p>}

                <button type="button" onClick={checkNow} disabled={checking}
                  className="w-full border border-gray-300 rounded-xl py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-50">
                  {checking ? "Checking…" : "I've paid, check now"}
                </button>
                <button type="button" onClick={cancelWaiting}
                  className="text-sm text-gray-500 hover:text-gray-800 underline">
                  Cancel and choose another method
                </button>
                <p className="text-xs text-gray-400">An approved payment cannot be cancelled from here.</p>
              </div>
            )}

            {/* ── 3b. Toujours pas de réponse après le délai ──────────── */}
            {step === "pending" && (
              <div className="text-center space-y-4">
                <div className="mx-auto w-14 h-14 rounded-full bg-yellow-100 text-yellow-800 flex items-center justify-center text-2xl font-bold">!</div>
                <p className="font-semibold text-gray-900">No confirmation yet</p>
                <p className="text-sm text-gray-600">
                  {message || "The operator has not confirmed the payment yet."} If money was taken from your
                  account, it will be confirmed when we check again. Keep the transaction ID below.
                </p>
                <div className="rounded-xl bg-gray-50 p-3"><CopyRef value={reference} /></div>
                <button type="button" onClick={resumePolling}
                  className="w-full bg-gray-900 text-white py-3 rounded-xl font-semibold">
                  Check again
                </button>
                <button type="button" onClick={cancelWaiting}
                  className="text-sm text-gray-500 hover:text-gray-800 underline">
                  Choose another method
                </button>
              </div>
            )}

            {step === "waiting" && method === "cybersource" && (
              <div className="text-center space-y-4">
                <div className="mx-auto w-14 h-14 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                  <Spinner className="h-7 w-7" />
                </div>
                {method === "cybersource" ? (
                  <>
                    <p className="font-semibold text-gray-900">Confirming your payment…</p>
                    <p className="text-sm text-gray-600">This only takes a few seconds. Please don&apos;t close this window.</p>
                  </>
                ) : method === "mobile" ? (
                  <>
                    <p className="font-semibold text-gray-900">Check your phone</p>
                    <p className="text-sm text-gray-600">
                      We sent a payment request to <strong>{phone}</strong>.
                      Enter your Mobile Money PIN to approve it.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-gray-900">Complete the payment in the new tab</p>
                    <p className="text-sm text-gray-600">
                      Keep this page open: it updates as soon as DPO confirms the payment.
                      Some methods can take a while.
                    </p>
                    {cardUrl && (
                      <a href={cardUrl} target="_blank" rel="noreferrer"
                        className="inline-block text-sm text-blue-600 underline">
                        The page didn&apos;t open? Open the payment page
                      </a>
                    )}
                  </>
                )}
                {message && <p className="text-xs text-gray-500">{message}</p>}
                <button type="button" onClick={backToMethods}
                  className="text-sm text-gray-500 hover:text-gray-800 underline">
                  Cancel and choose another method
                </button>
              </div>
            )}

            {/* ── Résultats ───────────────────────────────────────────── */}
            {step === "success" && (
              <div className="text-center space-y-3 py-2">
                <div className="mx-auto w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center">
                  <Icon d={CHECK} className="w-8 h-8" />
                </div>
                <p className="font-semibold text-gray-900 text-lg">Payment received</p>
                <p className="text-sm text-gray-600">Thank you! Your payment is confirmed.</p>
                {paidWith && (
                  <dl className="rounded-xl bg-gray-50 p-3 text-sm text-left grid grid-cols-2 gap-y-1">
                    <dt className="text-gray-500">Paid for</dt><dd className="text-right font-medium text-gray-900">{title}</dd>
                    {paidWith.amount != null && (<>
                      <dt className="text-gray-500">Amount</dt>
                      <dd className="text-right font-medium text-gray-900">{formatAmount(paidWith.amount, paidWith.currency)}</dd>
                    </>)}
                    <dt className="text-gray-500">Method</dt><dd className="text-right font-medium text-gray-900">{METHOD_NAMES[paidWith.method] || paidWith.method}</dd>
                    {paidWith.ref && (<>
                      <dt className="text-gray-500">Reference</dt>
                      <dd className="text-right font-mono text-xs text-gray-700 break-all">{paidWith.ref}</dd>
                    </>)}
                  </dl>
                )}
                {afterNote && <p className="text-xs text-gray-500">{afterNote}</p>}
                <button type="button" onClick={onClose}
                  className="w-full bg-gray-900 text-white py-3 rounded-xl font-semibold">
                  Continue
                </button>
              </div>
            )}

            {step === "failed" && (
              <div className="text-center space-y-4">
                <div className="mx-auto w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                  <Icon d={CROSS} className="w-8 h-8" />
                </div>
                <p className="font-semibold text-gray-900">Payment not completed</p>
                <p className="text-sm text-gray-600">{message}</p>
                <button type="button" onClick={() => { setMessage(""); setStep("details"); }}
                  className="w-full bg-gray-900 text-white py-3 rounded-xl font-semibold">
                  Try again
                </button>
                <button type="button" onClick={backToMethods}
                  className="text-sm text-gray-500 hover:text-gray-800 underline">
                  Choose another method
                </button>
              </div>
            )}
          </div>
        </Dialog.Panel>
      </div>
    </Dialog>
  );
}

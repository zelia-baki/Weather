import { useCallback, useEffect, useMemo, useState } from "react";

// Brouillon d'un tampon Digital Trace, gardé dans le navigateur (localStorage) :
// changer d'onglet (Produce → Export…), recharger la page ou un clic de trop
// ne fait plus perdre la saisie. « Start over » (reset) l'efface.
const keyOf = (type) => `nk_stamp_draft_${type}`;

const read = (type) => {
  try { return JSON.parse(localStorage.getItem(keyOf(type))) || null; } catch { return null; }
};

/** Un brouillon a-t-il été saisi pour ce type ? (pastille dans le menu des types) */
export const hasStampDraft = (type) => {
  const d = read(type);
  return !!d && Object.values(d.formData || {}).some((v) => v !== "" && v != null);
};

/**
 * initials : { formData, farmBlocks, currentStep, qrData, traceHashes, … }
 * Renvoie [draft, setters, reset, restored] ; setters.<clé> s'utilise comme un setState.
 */
export default function useStampDraft(type, initials) {
  const [restored] = useState(() => hasStampDraft(type));
  const [draft, setDraft] = useState(() => ({ ...initials, ...(read(type) || {}) }));

  useEffect(() => {
    try { localStorage.setItem(keyOf(type), JSON.stringify(draft)); } catch { /* stockage plein ou indisponible */ }
  }, [type, draft]);

  const names = Object.keys(initials).join(",");
  const setters = useMemo(() => Object.fromEntries(Object.keys(initials).map((name) => [
    name,
    (u) => setDraft((d) => ({ ...d, [name]: typeof u === "function" ? u(d[name]) : u })),
  ])), [names]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = useCallback(() => {
    try { localStorage.removeItem(keyOf(type)); } catch { /* ignore */ }
    setDraft(initials);
  }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  return [draft, setters, reset, restored];
}

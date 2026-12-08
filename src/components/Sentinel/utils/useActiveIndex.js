import { useCallback, useState } from "react";
import { META } from "../constants";

const KEY = "nk.sentinel.activeIndex";

// Indice actif partagé par Satellite index et Imagery : le choix est gardé
// d'une page à l'autre (et d'une visite à l'autre) via localStorage.
export default function useActiveIndex(initial = "ndvi") {
  const [active, setActiveState] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY);
      return saved && META[saved] ? saved : initial;
    } catch {
      return initial;
    }
  });

  const setActive = useCallback((idx) => {
    if (!META[idx]) return;
    setActiveState(idx);
    try { localStorage.setItem(KEY, idx); } catch { /* stockage indisponible */ }
  }, []);

  return [active, setActive];
}

import React, { useState } from "react";
import { Crosshair, Loader2 } from "lucide-react";
import axiosInstance from "../../../axiosInstance";
import { ringCenter } from "../../Shop/PlotMap";

/**
 * Point de la ferme hors de son contour : le ramène au centre du contour
 * (même calcul que Create farm quand on dessine le polygone) et l'enregistre
 * dans la fiche de la ferme. onDone() relit la ferme dans le formulaire.
 */
const AlignFarmPoint = ({ farmId, ring, onDone, compact = false }) => {
  const [state, setState] = useState("idle");   // idle | saving | error
  const c = ringCenter(ring);
  if (!farmId || !c) return null;
  const geolocation = `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`;

  const align = async () => {
    setState("saving");
    try {
      await axiosInstance.post(`/api/farm/${encodeURIComponent(farmId)}/update`, { geolocation });
      setState("idle");
      await onDone?.(geolocation);
    } catch { setState("error"); }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={align} disabled={state === "saving"}
        title={`Save ${geolocation} (centre of the farm outline) as the farm's coordinates`}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-60 ${
          compact ? "px-2 py-0.5 text-[11px]" : "min-h-[36px] px-3 text-sm"}`}>
        {state === "saving" ? <Loader2 aria-hidden="true" size={compact ? 11 : 14} className="animate-spin" />
          : <Crosshair aria-hidden="true" size={compact ? 11 : 14} />}
        Align the point on the outline
      </button>
      {state === "error" && <span role="alert" className="text-xs font-medium text-red-700">Could not save — try Edit farm.</span>}
    </span>
  );
};

export default AlignFarmPoint;

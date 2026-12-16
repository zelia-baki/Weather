import React from "react";
import { MapPin } from "lucide-react";
import { traceUrl } from "./downloadReceiptsPdf";
import { hasBalance, paymentLabel } from "./paymentTypes";
import { useFarmRings, useFarmerGroups, groupName } from "./farmKeys";
import AlignFarmPoint from "./AlignFarmPoint";
import { forgetFarmRing } from "./farmKeys";
import axiosInstance from "../../../axiosInstance";
// Même formulaire que la page Farms : corriger une ferme depuis l'aperçu
import FarmFormDrawer from "../../Farm/FarmFormDrawer";
import { PenLine } from "lucide-react";
import PlotMap, { parseLatLng, insideRing } from "../../Shop/PlotMap";

const RECEIPT_TEXT = {
  produce: "Digital receipt for produce transaction",
  fertilizer: "Digital receipt for agro-input transaction",
  export: "Digital receipt for export lot",
  conservation: "Digital receipt for tree cutting (conservation)",
};

/**
 * ReceiptPreview — aperçu du reçu (panneau de droite des pages Digital Trace).
 * Avec formData (+ farmBlocks) : fermes par leur nom, leurs coordonnées et une carte
 * pour vérifier les positions (fermes, lieu du lot Export, GPS Conservation).
 */
const ReceiptPreview = ({
  qrData,
  onDownloadPDF,
  isDownloading,
  downloadError = null,
  traceHashes = [],
  formData   = null,
  farmBlocks = null,
  formType   = null,
  districts  = [],   // pour afficher le nom du district au lieu de son id
  ring       = null, // contour à dessiner (Conservation : la forêt) [{ lat, lng }…]
  ringLabel  = "",
  onFarmReload = null, // (index) => relit la ferme après l'alignement de son point
  downloadPrice = null, // export payant pas encore payé : « 1,000 UGX » sur le bouton
  downloadTerms = null, // ce que donne le paiement : « 10 days of access »
  downloadIncluded = null, // déjà payé : « Included in your purchase · 3 uses left »
}) => {
  const districtName = (id) => districts.find((d) => String(d.id) === String(id))?.name || id;

  // ── Fermes saisies ────────────────────────────────────────
  const farmsTable = React.useMemo(() => {
    if (!formData || !farmBlocks) return [];
    return farmBlocks
      .map((_, i) => ({
        index:    i + 1,
        id:       formData[`farm_${i}_id`]      || "",
        name:     formData[`farm_${i}_name`]    || "",
        group:    formData[`farm_${i}_farmergroup`],
        phone:    formData[`farm_${i}_phone`]   || "",
        district: districtName(formData[`farm_${i}_district`] || ""),
        point:    parseLatLng(formData[`farm_${i}_geolocation`]),
        qty:      parseFloat(formData[`farm_${i}_qty`]) || 0,
      }))
      .filter((f) => f.id);
  }, [formData, farmBlocks, districts]); // eslint-disable-line react-hooks/exhaustive-deps

  const totalQty = farmsTable.reduce((s, f) => s + f.qty, 0);
  const farmerGroups = useFarmerGroups();

  // Contours des fermes (Farms) : dessinés sur la carte ; le point de la ferme doit tomber dedans
  const farmRings = useFarmRings(farmsTable.map((f) => f.id));
  const [focusId, setFocusId] = React.useState(null);   // une ferme agrandie sur la carte
  const [editing, setEditing] = React.useState(null);   // { farm, index, focus } ouverte dans le formulaire Farms
  const editFarm = async (f, focus) => {
    try {
      const { data } = await axiosInstance.get(`/api/farm/${encodeURIComponent(f.id)}`);
      if (data?.data) setEditing({ farm: data.data, index: f.index - 1, focus });
    } catch { /* fiche indisponible */ }
  };
  const afterEdit = () => {
    forgetFarmRing(editing.farm.id);
    return onFarmReload?.(editing.index);
  };
  const editBtn = (f, focus) => (
    <button type="button" onClick={() => editFarm(f, focus)} title="Edit this farm (same form as the Farms page)"
      className="ml-1 inline-flex items-center gap-1 rounded px-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
      <PenLine aria-hidden="true" size={11} /> Edit farm
    </button>
  );
  const outlines = [ring, ...farmsTable.map((f) => farmRings[f.id])].filter(Boolean);
  const farmNote = (f) => {
    const r = farmRings[f.id];
    if (r === undefined) return "";
    if (!r) return " · no outline on record";
    return f.point && insideRing(f.point, r) === false ? " · point outside its outline" : " · outline shown";
  };

  // ── Points à vérifier sur la carte ────────────────────────
  const mapPoints = React.useMemo(() => {
    const pts = farmsTable.filter((f) => f.point).map((f) => ({ ...f.point, id: f.id, label: `${f.index}. ${f.name || f.id}` }));
    const extra = formType === "conservation" ? formData?.gps_coordinates : formType === "export" ? formData?.geolocation : null;
    const p = parseLatLng(extra);
    if (p && !pts.some((q) => Math.abs(q.lat - p.lat) < 1e-6 && Math.abs(q.lng - p.lng) < 1e-6)) {
      pts.push({ ...p, label: formType === "conservation" ? "Cutting site" : "Lot geolocation" });
    }
    return pts;
  }, [farmsTable, formData, formType]);
  const badGps = formType === "conservation" && formData?.gps_coordinates && !parseLatLng(formData.gps_coordinates);
  const outside = ring && mapPoints.length === 1 && insideRing(mapPoints[0], ring) === false;

  const mapCard = (mapPoints.length > 0 || badGps || outlines.length > 0) && (
    <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
        <MapPin aria-hidden="true" size={15} className="text-emerald-700" /> Check the location{mapPoints.length > 1 ? "s" : ""}
      </h3>
      {(mapPoints.length > 0 || outlines.length > 0) && (() => {
        const focus = focusId && farmsTable.find((x) => x.id === focusId);
        return focus ? (
          <PlotMap key={`f-${focus.id}`} point={focus.point} rings={[farmRings[focus.id]].filter(Boolean)} pinInRing height={220} radius={12} />
        ) : (
          <PlotMap key={`all-${outlines.length}`} points={mapPoints} rings={outlines} pinInRing height={220} radius={12} />
        );
      })()}
      {focusId && (
        <button type="button" onClick={() => setFocusId(null)}
          className="mt-2 text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:no-underline">
          ← Show all locations
        </button>
      )}
      {ring && ringLabel && <p className="mt-2 text-xs text-slate-600">Outline: {ringLabel}</p>}
      {outside && (
        <p role="alert" className="mt-2 text-xs font-medium text-amber-700">
          This point is outside the forest boundary — check the GPS coordinates.
        </p>
      )}
      {(mapPoints.length > 1 || farmsTable.length > 0) && (
        <ol aria-label="Locations — click a farm to zoom on it" className="mt-2 space-y-0.5 text-xs text-slate-600">
          {mapPoints.map((p) => {
            const f = farmsTable.find((x) => x.id === p.id);
            const note = f ? farmNote(f) : "";
            return (
              <li key={p.label}>
                {f ? (
                  <button type="button" onClick={() => setFocusId(f.id)} title="Zoom on this farm"
                    className={`text-left hover:underline ${focusId === f.id ? "font-semibold text-emerald-800" : ""}`}>{p.label}</button>
                ) : p.label} — <span className="tabular-nums">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span>
                {note && <span className={note.includes("outside") ? "font-medium text-amber-700" : "text-slate-500"}>{note}</span>}
                {f && editBtn(f, note.includes("no outline") ? "geolocation" : undefined)}
                {f && note.includes("outside") && (
                  <div className="mt-1">
                    <AlignFarmPoint compact farmId={f.id} ring={farmRings[f.id]} onDone={() => onFarmReload?.(f.index - 1)} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {badGps && (
        <p role="alert" className="mt-2 text-xs font-medium text-amber-700">
          GPS coordinates not understood: write them as “latitude, longitude”, e.g. 0.3476, 32.5825.
        </p>
      )}
    </div>
  );

  // ── Empty state (original) ────────────────────────────────
  if (!qrData && farmsTable.length === 0 && !mapCard) {
    return (
      <div className="bg-white p-8 rounded-xl shadow-lg text-center">
        <div className="w-32 h-32 mx-auto mb-4 bg-gray-100 rounded-lg flex items-center justify-center">
          <div className="w-16 h-16 border-2 border-dashed border-gray-300 rounded animate-pulse"></div>
        </div>
        <h3 className="text-lg font-medium text-gray-600 mb-2">
          Receipt Preview
        </h3>
        <p className="text-gray-400">
          Complete the form to generate your QR code and digital receipt
        </p>
      </div>
    );
  }

  return (
    <>
      {mapCard}

      {/* ── Tableau dynamique fermes (nouveau, affiché dès qu'une ferme est saisie) ── */}
      {farmsTable.length > 0 && (
        <div className="bg-white p-4 rounded-lg shadow-lg border mb-4">
          <h3 className="text-base font-semibold text-teal-700 mb-3">
            Farms Contribution ({farmsTable.length})
            {totalQty > 0 && (
              <span className="ml-2 text-sm font-normal text-gray-500">
                — Total: <strong className="text-teal-700">{totalQty.toFixed(2)} kg</strong>
              </span>
            )}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-400 text-xs uppercase border-b">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Farm</th>
                  <th className="pb-2">District</th>
                  {totalQty > 0 && <th className="pb-2 text-right">Qty (kg)</th>}
                </tr>
              </thead>
              <tbody>
                {farmsTable.map((f) => (
                  <tr key={f.index} className="border-t border-gray-50">
                    <td className="py-1.5 text-gray-400 text-xs">{f.index}</td>
                    <td className="py-1.5 pr-2">
                      <div className="font-semibold text-teal-700">{f.name || f.id}</div>
                      <div className="text-xs text-gray-500">
                        {f.name ? f.id : ""}{f.name && f.phone ? " · " : ""}{f.phone}
                      </div>
                      {f.group !== undefined && (
                        <div className="text-xs text-gray-500">{groupName(farmerGroups, f.group) || "No farmer group"}</div>
                      )}
                      <div className={`text-xs tabular-nums ${f.point ? "text-gray-500" : "text-amber-700"}`}>
                        {f.point ? `${f.point.lat.toFixed(5)}, ${f.point.lng.toFixed(5)}` : "No coordinates on record"}
                        {!f.point && editBtn(f, "geolocation")}
                      </div>
                    </td>
                    <td className="py-1.5 text-gray-600">{f.district || "—"}</td>
                    {totalQty > 0 && (
                      <td className="py-1.5 text-right font-semibold">
                        {f.qty > 0 ? `${f.qty.toFixed(2)} kg` : "—"}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {farmsTable.length > 1 && totalQty > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-teal-200 bg-teal-50">
                    <td colSpan={3} className="py-1.5 text-xs font-bold text-teal-700">Total</td>
                    <td className="py-1.5 text-right text-xs font-bold text-teal-700">
                      {totalQty.toFixed(2)} kg
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Résumé prix si disponible */}
          {formData && (
            <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2 text-sm">
              {formType === "produce" && (
                <>
                  <div className="text-gray-500">Total Weight</div>
                  <div className="text-right font-semibold text-teal-700">{formData.produce_weight || "—"} kg</div>
                  <div className="text-gray-500">Price / kg</div>
                  <div className="text-right font-semibold">{formData.price_per_kg || "—"} UGX</div>
                  <div className="text-gray-500 font-semibold">Total Value</div>
                  <div className="text-right font-bold text-teal-700">{formData.total_value || "—"} UGX</div>
                  <div className="text-gray-500">Payment Type</div>
                  <div className="text-right font-semibold">{paymentLabel(formData.payment_type) || "—"}</div>
                  {hasBalance(formData) && (
                    <>
                      <div className="text-gray-500">Down Payment</div>
                      <div className="text-right font-semibold">{formData.down_payment_amount || "0"} UGX</div>
                      <div className="text-gray-500">Balance</div>
                      <div className="text-right font-semibold text-amber-600">{formData.balance || "—"} UGX</div>
                    </>
                  )}
                </>
              )}
              {formType === "fertilizer" && (
                <>
                  <div className="text-gray-500">Total Weight</div>
                  <div className="text-right font-semibold text-teal-700">{formData.agroinput_weight || "—"} kg</div>
                  <div className="text-gray-500">Price / kg</div>
                  <div className="text-right font-semibold">{formData.price_per_kg || "—"} UGX</div>
                  <div className="text-gray-500 font-semibold">Total Price</div>
                  <div className="text-right font-bold text-teal-700">{formData.total_price || "—"} UGX</div>
                  <div className="text-gray-500">Payment Type</div>
                  <div className="text-right font-semibold">{paymentLabel(formData.payment_type) || "—"}</div>
                  {hasBalance(formData) && (
                    <>
                      <div className="text-gray-500">Down Payment</div>
                      <div className="text-right font-semibold">{formData.down_payment_amount || "0"} UGX</div>
                      <div className="text-gray-500">Balance</div>
                      <div className="text-right font-semibold text-amber-600">{formData.balance || "—"} UGX</div>
                    </>
                  )}
                </>
              )}
              {formType === "export" && (
                <>
                  <div className="text-gray-500">Total Weight</div>
                  <div className="text-right font-semibold text-teal-700">{formData.produce_weight || "—"} kg</div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── REÇU ORIGINAL (inchangé) ─────────────────────────── */}
      {qrData && (
        <>
          <div id="receipt" className="bg-white p-6 rounded-lg shadow-lg border">
            <div className="text-center mb-4">
              <img
                src="https://www.nkusu.com/parrotlogo.png"
                alt="Logo"
                className="w-16 h-16 mx-auto mb-2"
              />
              <h2 className="text-xl font-bold text-teal-700">NKUSU DIGITAL STAMPS</h2>
              <p className="text-gray-600">{RECEIPT_TEXT[formType] || "Digital receipt"}</p>
            </div>
            <div className="text-center mb-4">
              {traceHashes.length > 0 ? (
                <>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(traceUrl(traceHashes[0]))}`}
                    alt="QR code of receipt 1"
                    className="mx-auto border rounded"
                  />
                  <p className="mt-2 text-xs text-gray-500">QR of receipt 1, as printed: a short link to its public page</p>
                </>
              ) : (
                <div className="mx-auto w-[200px] h-[200px] border-2 border-dashed border-teal-200 rounded flex items-center justify-center p-4">
                  <p className="text-xs text-gray-500">
                    Each printed QR is a short link to a public page with all the data below,
                    so it stays easy to scan. Download the PDF to create them.
                  </p>
                </div>
              )}
            </div>
            <pre className="text-xs bg-gray-50 p-3 rounded border overflow-auto max-h-40">
              {qrData}
            </pre>
          </div>

          <button
            onClick={onDownloadPDF}
            className={`w-full mt-4 text-white px-6 py-3 rounded-lg shadow transition-colors ${
              isDownloading ? 'bg-indigo-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
            disabled={isDownloading}
          >
            {isDownloading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating...
              </span>
            ) : downloadPrice ? (
              <span className="flex items-center justify-center gap-2">
                <svg aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Pay {downloadPrice} &amp; download PDF
              </span>
            ) : (
              "Download PDF"
            )}
          </button>
          {downloadIncluded && !downloadPrice && (
            <p className="mt-2 text-center text-xs font-medium text-emerald-700">✓ {downloadIncluded}</p>
          )}
          {downloadPrice && !isDownloading && (
            <p className="mt-2 text-center text-xs text-gray-500">
              Mobile Money (MTN, Airtel) or card{downloadTerms ? ` · ${downloadTerms}` : ""}
            </p>
          )}
          {downloadError && (
            <p className="mt-2 text-sm text-red-600" role="alert">{downloadError}</p>
          )}
          {traceHashes.length > 0 && (
            <div className="mt-4 bg-white p-4 rounded-lg shadow border">
              <h3 className="text-sm font-semibold text-teal-700 mb-2">
                Public pages ({traceHashes.length})
              </h3>
              <ul className="max-h-48 overflow-auto text-sm space-y-1">
                {traceHashes.map((h, i) => (
                  <li key={h}>
                    <a href={traceUrl(h)} target="_blank" rel="noopener noreferrer"
                       className="text-indigo-600 hover:underline">
                      Receipt {i + 1} — /trace/{h.slice(0, 8)}…
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {editing && (
        <FarmFormDrawer open farm={editing.farm} focus={editing.focus} districts={districts.length ? districts : undefined}
          onClose={() => setEditing(null)} onSaved={afterEdit} onBoundarySaved={afterEdit} />
      )}
    </>
  );
};

export default ReceiptPreview;
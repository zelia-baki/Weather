import { useState } from "react";
import useStampDraft from "./useStampDraft";
import { removeFarmKeys, fetchFarmDetails, clearFarmDetails } from "./farmKeys";
import { downloadReceiptsPdf } from "./downloadReceiptsPdf";

const NEW_FARM = { id: "", props: {} };

/**
 * Logique commune des pages Digital Trace (Produce, Fertilizer, Export, Conservation) :
 * brouillon gardé (useStampDraft), fermes (ajout / retrait / fiche), entrepôt, validation
 * d'une étape, génération du reçu et PDF.
 *
 * recompute(data, farmBlocks) → champs calculés ; recomputeOn : champs qui les déclenchent
 * (les quantités farm_<i>_qty les déclenchent toujours).
 * onFarmDetails(details, index, formData) → champs en plus à remplir depuis la fiche de la ferme.
 */
export default function useStampForm(type, {
  initialForm = {}, recompute = () => ({}), recomputeOn = [], stores = [], onFarmDetails,
} = {}) {
  const [draft, set, resetDraft, restored] = useStampDraft(type, {
    formData: initialForm, farmBlocks: [NEW_FARM], currentStep: 0, qrData: null, traceHashes: [],
  });
  const { formData, farmBlocks, currentStep, qrData, traceHashes } = draft;
  const { formData: setFormData, farmBlocks: setFarmBlocks, currentStep: setCurrentStep,
          qrData: setQrData, traceHashes: setTraceHashes } = set;
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);

  const withTotals = (data, blocks) => ({ ...data, ...recompute(data, blocks) });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      return /^farm_\d+_qty$/.test(name) || recomputeOn.includes(name) ? withTotals(next, farmBlocks) : next;
    });
  };

  // Ferme choisie : son ID, puis téléphone, district, nom et coordonnées depuis sa fiche
  const handleFarmChange = async (e, index) => {
    const farmId = e.target.value;
    setFormData((prev) => withTotals({ ...prev, ...clearFarmDetails(index), [`farm_${index}_id`]: farmId }, farmBlocks));
    setFarmBlocks((prev) => prev.map((f, i) => (i === index ? { ...f, id: farmId } : f)));
    if (!farmId) return;
    try {
      const details = await fetchFarmDetails(farmId, index);
      if (!details) return;
      const extra = (await onFarmDetails?.(details, index, formData)) || {};
      // Ignore une réponse arrivée après qu'on a changé de ferme
      setFormData((prev) => (prev[`farm_${index}_id`] === farmId ? withTotals({ ...prev, ...details, ...extra }, farmBlocks) : prev));
    } catch { /* fiche indisponible : les champs restent modifiables à la main */ }
  };

  // Relit la fiche d'une ferme (après une modification : coordonnées alignées, Edit farm)
  const reloadFarm = (index) => handleFarmChange({ target: { value: formData[`farm_${index}_id`] } }, index);

  const addFarmBlock = () => setFarmBlocks((prev) => [...prev, NEW_FARM]);
  const removeFarmBlock = (index) => {
    if (farmBlocks.length <= 1) return;
    const next = farmBlocks.filter((_, i) => i !== index);
    setFarmBlocks(next);
    setFormData((prev) => withTotals(removeFarmKeys(prev, index), next));
  };

  // Entrepôt choisi par son nom : store_id et store_name remplis ensemble
  const handleStoreChange = (e, by = "id") => {
    const value = e.target.value;
    const store = stores.find((s) => (by === "id" ? String(s.id) === String(value) : s.name === value));
    setFormData((prev) => (store
      ? { ...prev, store_id: store.id, store_name: store.name }
      : { ...prev, store_id: "", store_name: "" }));
  };

  const isStepValid = (step) => (step?.fields || []).every((field) => (field.type === "group"
    ? field.fields.every((sub) => !sub.required || formData[sub.name])
    : !field.required || field.readOnly || field.disabled || formData[field.name]));

  const generate = (text) => { setTraceHashes([]); setQrData(text); };

  const downloadPdf = async ({ base = formData, description, filename }) => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      setTraceHashes(await downloadReceiptsPdf({ base, description, filename, qrType: type }));
    } catch (err) { setDownloadError(err.message); }
    finally { setIsDownloading(false); }
  };

  const reset = () => { resetDraft(); setDownloadError(null); };

  return {
    formData, setFormData, farmBlocks, currentStep, setCurrentStep, qrData, traceHashes,
    isDownloading, downloadError, restored,
    handleChange, handleFarmChange, reloadFarm, addFarmBlock, removeFarmBlock, handleStoreChange,
    isStepValid, generate, downloadPdf, reset,
  };
}

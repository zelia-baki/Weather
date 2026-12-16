import React, { useState, useEffect, useMemo } from "react";
import axiosInstance from "../../../axiosInstance";
import StampWorkspace, { StampFormCard } from "../Component/StampWorkspace";
import { AlertTriangle } from "lucide-react";
import FormNavigation from "../Component/FormNavigation";
import FormStep from "../Component/FormStep";
import ReceiptPreview from "../Component/ReceiptPreview";
import usePaidFeature from "../../../hooks/usePaidFeature";
import { PAID } from "../../Payment/paidFeatures";
import useStampForm from "../Component/useStampForm";
import { useFarmerGroups, lotGroups } from "../Component/farmKeys";
import { createExportFormSteps, exportStepNames } from "../Component/exportStepsConfig";

// ✅ Same hook as ProduceQrPage & FertilizerQrPage — handles pagination automatically
import useFetchData from "../../Qr/Produce/useFetchData";

// ─── Auto-computation ──────────────────────────────────────────────────────────
const recompute = (data, blocks) => {
  const totalWeight = blocks.reduce(
    (sum, _, i) => sum + (parseFloat(data[`farm_${i}_qty`]) || 0),
    0
  );
  return { produce_weight: totalWeight.toFixed(2) };
};

// Position du navigateur : seulement si la première ferme n'a pas de coordonnées
const browserPosition = () => new Promise((resolve) => {
  if (!navigator.geolocation) return resolve("");
  navigator.geolocation.getCurrentPosition(
    (pos) => resolve(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`),
    () => resolve(""),
    { enableHighAccuracy: true, timeout: 6000 }
  );
});

const ExportDigitalStamps = () => {
  const [categorys, setCategory] = useState([]);
  const [cropGrades, setCropGrades] = useState([]);

  // Fermes : plus de liste complète (50 000+), FarmBlock cherche côté serveur (FarmSelect)
  const districts = useFetchData("/api/district/", "districts");
  const countries = useFetchData("/api/pays/", "pays");
  const stores = useFetchData("/api/store/", "stores");
  const crops = useFetchData("/api/crop/", "crops");
  // ✅ HS Code — même backend que la soumission EUDR (DDS), plus de liste
  // codée en dur par type de café.
  const hscodes = useFetchData("/api/hscode/", "hscodes");

  // Groupements : liste partagée (le groupement de chaque ferme vient de sa fiche)
  const farmerGroups = useFarmerGroups();
  useEffect(() => {
    axiosInstance.get("/api/producecategory/")
      .then(r => setCategory(r.data.categories || []))
      .catch(() => { });
  }, []);

  const f = useStampForm("export", {
    recompute, stores,
    // Fiche de la ferme : la 1re ferme donne la géolocalisation du lot
    onFarmDetails: async (details, index, data) => {
      const extra = {};
      if (index === 0 || !data.geolocation) {
        extra.geolocation = details[`farm_${index}_geolocation`] || (index === 0 ? await browserPosition() : "");
      }
      return extra;
    },
  });
  const { formData, setFormData, farmBlocks, currentStep, setCurrentStep, qrData } = f;

  // Groupement(s) du lot, recalculés quand les fermes, leurs poids ou la liste changent
  const lot = lotGroups(formData, farmBlocks, farmerGroups);
  useEffect(() => {
    if (lot.farmergroup_id !== String(formData.farmergroup_id ?? "") || lot.farmergroup_name !== (formData.farmergroup_name || "")) {
      setFormData(prev => ({ ...prev, ...lotGroups(prev, farmBlocks, farmerGroups) }));
    }
  }, [lot.farmergroup_id, lot.farmergroup_name]); // eslint-disable-line react-hooks/exhaustive-deps

  // Crops de la catégorie choisie ; grades du crop (rechargés aussi pour un brouillon repris)
  const filteredCrops = useMemo(
    () => crops.filter(c => c.category_id?.toString() === formData.crop_category?.toString()),
    [crops, formData.crop_category]
  );
  useEffect(() => {
    setCropGrades([]);
    if (!formData.crop) return;
    axiosInstance.get(`/api/grade/getbycrop/${formData.crop}`)
      .then(r => setCropGrades(r.data.grades || []))
      .catch(() => setCropGrades([]));
  }, [formData.crop]);

  // Build form steps
  const formSteps = createExportFormSteps(
    farmBlocks,
    Array.isArray(farmerGroups) ? farmerGroups : [],
    districts,
    categorys,
    filteredCrops,
    cropGrades,
    stores,
    countries,
    formData.coffeeType,
    hscodes
  );

  // ── Change handler : les listes dépendantes se vident, les noms suivent les ID ──
  const nameOf = (list, id) => list.find(x => String(x.id) === String(id))?.name || "";
  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "crop_category")
      setFormData(prev => ({ ...prev, crop_category: value, crop_category_name: nameOf(categorys, value), crop: "", crop_name: "", crop_grade: "" }));
    else if (name === "crop")
      setFormData(prev => ({ ...prev, crop: value, crop_name: nameOf(filteredCrops, value), crop_grade: "" }));
    else if (name === "coffeeType")
      setFormData(prev => ({ ...prev, coffeeType: value, hscode: "" }));
    else f.handleChange(e);
  };

  // ── Weight warning ─────────────────────────────────────────────────────────
  const PRODUCT_STEP = 2;
  const weightMissing = currentStep === PRODUCT_STEP &&
    (!formData.produce_weight || parseFloat(formData.produce_weight) === 0);

  // ── QR generation ──────────────────────────────────────────────────────────
  const generateQrData = (data) => {
    const farmsList = farmBlocks
      .map((_, i) => ({
        id: data[`farm_${i}_id`] || "",
        name: data[`farm_${i}_name`] || "",
        phone: data[`farm_${i}_phone`] || "",
        district: nameOf(districts, data[`farm_${i}_district`]) || data[`farm_${i}_district`] || "",
        qty: data[`farm_${i}_qty`] || "0",
      }))
      .filter(f => f.id);

    return [
      `Farms: ${farmsList.map(f => `${f.name ? `${f.name} ` : ""}www.nkusu.com/farmmanager/${f.id}`).join(", ")}`,
      `Phones: ${farmsList.map(f => f.phone).join(", ")}`,
      `Districts: ${farmsList.map(f => f.district).join(", ")}`,
      `Weights (kg): ${farmsList.map(f => f.qty).join(", ")}`,
      `Total Weight: ${data.produce_weight} kg`,
      `Farmer Group(s): ${data.farmergroup_name || data.farmergroup_id}`,
      `Destination: ${data.destination_country}`,
      `CP: ${data.channel_partner}`,
      `ECN: ${data.end_customer_name}`,
      `Store Name: ${data.store_name}`,
      `Crop Category: ${data.crop_category_name || data.crop_category}`,
      `Crop: ${data.crop_name || data.crop}`,
      `Grade: ${data.crop_grade || "N/A"}`,
      `Coffee Type: ${data.coffeeType}`,
      `HS Code: ${data.hscode}`,
      `Season: ${data.season}`,
      `Geolocation: ${data.geolocation}`,
      `Country Origin: ${data.country_of_origin}`,
      `Transaction Date: ${data.timestamp}`,
    ].join("\n");
  };

  const handleSubmit = () => f.generate(generateQrData(formData));
  // Export payant (feature « qrexport ») : on paie sur le bouton, le PDF part ensuite
  // Le serveur compte un usage par PDF (402 sans accès) : on relit ensuite
  // l'accès pour afficher les usages restants, ou le prix s'il n'en reste plus.
  const paid = usePaidFeature(PAID.QR_EXPORT, { title: "Export stamps (PDF receipts)", countUse: false });
  const handleDownloadPDF = () => paid.run(() => f.downloadPdf({
    description: "Digital receipt for export transaction.",
    filename: (n) => `export_receipts_${n}.pdf`,
  }).finally(() => paid.refresh()));

  return (
    <StampWorkspace type="export" title="Export stamps" stepNames={exportStepNames}
      currentStep={currentStep} onStep={setCurrentStep} hasReceipt={!!qrData}
      preview={
        <ReceiptPreview
          qrData={qrData}
          onDownloadPDF={handleDownloadPDF}
          isDownloading={f.isDownloading}
          downloadPrice={paid.locked ? paid.priceLabel : null}
          downloadTerms={paid.terms}
          downloadIncluded={paid.includedText}
          downloadError={f.downloadError}
          traceHashes={f.traceHashes}
          formData={formData}
          farmBlocks={farmBlocks}
          districts={districts}
          onFarmReload={f.reloadFarm}
          formType="export"
        />
      }>
      <StampFormCard eyebrow={`Step ${currentStep + 1} of ${formSteps.length}`} title={formSteps[currentStep]?.title}
        onReset={f.reset} restored={f.restored}>

              {/* Weight warning */}
              {weightMissing && (
                <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <AlertTriangle aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">Farm quantities not filled</p>
                    <p className="text-xs mt-0.5 text-amber-700">
                      Go back to <strong>Step 1 — Farm & Group</strong> and enter the
                      <strong> Weight contributed (kg)</strong> for each farm.
                      The total produce weight will be auto-computed.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(0)}
                      className="mt-2 inline-flex min-h-[32px] items-center text-sm font-semibold text-amber-900 underline underline-offset-2 hover:no-underline"
                    >
                      ← Go back to Farm step
                    </button>
                  </div>
                </div>
              )}

              <FormStep
                step={formSteps[currentStep]}
                formData={formData}
                onChange={handleChange}
                onStoreChange={f.handleStoreChange}
                farmBlocks={farmBlocks}
                onAddFarm={f.addFarmBlock}
                onRemoveFarm={f.removeFarmBlock}
                onFarmChange={f.handleFarmChange}
                districts={districts}
                showFarmQty={currentStep === 0}
                farmQtyLabel="Weight contributed (kg)"
                farmQtyKey="qty"
              />

              <FormNavigation
                currentStep={currentStep}
                totalSteps={formSteps.length}
                onPrevStep={() => setCurrentStep(s => s - 1)}
                onNextStep={() => setCurrentStep(s => s + 1)}
                onSubmit={handleSubmit}
                isStepValid={f.isStepValid(formSteps[currentStep])}
              />
      </StampFormCard>
      {paid.modal}
    </StampWorkspace>
  );
};

export default ExportDigitalStamps;
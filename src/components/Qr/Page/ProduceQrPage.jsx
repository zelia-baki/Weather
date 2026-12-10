import React, { useState, useEffect } from "react";
import axiosInstance from "../../../axiosInstance";
import StampWorkspace, { StampFormCard } from "../Component/StampWorkspace";
import { AlertTriangle } from "lucide-react";
import FormNavigation from "../Component/FormNavigation";
import FormStep       from "../Component/FormStep";
import ReceiptPreview from "../Component/ReceiptPreview";
import useStampForm   from "../Component/useStampForm";
import { balanceOf }  from "../Component/paymentTypes";
import { createFormSteps, stepNames } from "../Component/formStepsConfig";
import useFetchData from "../../Qr/Produce/useFetchData";

const recompute = (data, blocks) => {
  const totalWeight = blocks.reduce(
    (sum, _, i) => sum + (parseFloat(data[`farm_${i}_qty`]) || 0), 0
  );
  const total = totalWeight * (parseFloat(data.price_per_kg) || 0);
  return {
    produce_weight: totalWeight.toFixed(2),
    total_value:    total.toFixed(2),
    // Solde = montant − acompte (dû seulement en Credit / Down payment)
    balance:        balanceOf(total, data),
  };
};

const GenerateQrCodeAndReceipt = () => {
  const [crops,  setCrops]  = useState([]);
  const [grades, setGrades] = useState([]);

  // Fermes : plus de liste complète (50 000+), FarmBlock cherche côté serveur (FarmSelect)
  const districts         = useFetchData("/api/district/",        "districts");
  const countries         = useFetchData("/api/pays/",            "pays");
  const stores            = useFetchData("/api/store/",           "stores");
  const produceCategories = useFetchData("/api/producecategory/", "categories");

  const f = useStampForm("produce", {
    recompute, recomputeOn: ["price_per_kg", "payment_type", "down_payment_amount"], stores,
  });
  const { formData, setFormData, farmBlocks, currentStep, setCurrentStep, qrData } = f;

  const formSteps = createFormSteps(farmBlocks, countries, produceCategories, crops, grades, stores);

  // Listes dépendantes : rechargées aussi pour un brouillon repris (changement d'onglet)
  const categoryId = produceCategories.find((c) => c.name === formData.produceCategory)?.id;
  useEffect(() => {
    setCrops([]);
    if (!categoryId) return;
    axiosInstance.get(`/api/crop/getbycat/${categoryId}`)
      .then((res) => setCrops(res.data.status === "success" ? res.data.crops : []))
      .catch(() => setCrops([]));
  }, [categoryId]);

  useEffect(() => {
    setGrades([]);
    if (!formData.crop_id) return;
    axiosInstance.get(`/api/grade/getbycrop/${formData.crop_id}`)
      .then((res) => setGrades(res.data.status === "success" ? res.data.grades : []))
      .catch(() => setGrades([]));
  }, [formData.crop_id]);

  // Catégorie → vide crop et grade ; crop → vide grade (le nom du crop suit, pour le reçu)
  const handleCategoryChange = (e) => {
    const produceCategory = typeof e === "string" ? e : e?.target?.value;
    setFormData((prev) => ({ ...prev, produceCategory, crop_id: "", crop_name: "", Crop_grade: "" }));
  };
  const handleCropChange = (e) => {
    const crop_id = e.target.value;
    const crop_name = crops.find((c) => String(c.id) === crop_id)?.name || "";
    setFormData((prev) => ({ ...prev, crop_id, crop_name, Crop_grade: "" }));
  };

  const TRANSACTION_STEP = 2;
  const weightMissing = currentStep === TRANSACTION_STEP &&
    (!formData.produce_weight || parseFloat(formData.produce_weight) === 0);

  const handleSubmit = () => f.generate(JSON.stringify(formData, null, 2));
  const handleDownloadPDF = () => f.downloadPdf({
    base: JSON.parse(qrData),
    description: "Digital receipt for produce transaction.",
    filename: (n) => `receipts_${n}_batches.pdf`,
  });

  return (
    <StampWorkspace type="produce" title="Produce stamps" stepNames={stepNames}
      currentStep={currentStep} onStep={setCurrentStep} hasReceipt={!!qrData}
      preview={
        <ReceiptPreview
          qrData={qrData}
          onDownloadPDF={handleDownloadPDF}
          isDownloading={f.isDownloading}
          downloadError={f.downloadError}
          traceHashes={f.traceHashes}
          formData={formData}
          farmBlocks={farmBlocks}
          districts={districts}
          onFarmReload={f.reloadFarm}
          formType="produce"
        />
      }>
      <StampFormCard eyebrow={`Step ${currentStep + 1} of ${formSteps.length}`} title={formSteps[currentStep]?.title}
        onReset={f.reset} restored={f.restored}>

              {weightMissing && (
                <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <AlertTriangle aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">Farm quantities not filled</p>
                    <p className="text-xs mt-0.5 text-amber-700">
                      Go back to <strong>Step 1 — Farms</strong> and enter the
                      <strong> Weight contributed (kg)</strong> for each farm.
                    </p>
                    <button type="button" onClick={() => setCurrentStep(0)}
                      className="mt-2 inline-flex min-h-[32px] items-center text-sm font-semibold text-amber-900 underline underline-offset-2 hover:no-underline">
                      ← Go back to Farms step
                    </button>
                  </div>
                </div>
              )}

              <FormStep
                step={formSteps[currentStep]}
                formData={formData}
                onChange={f.handleChange}
                onCategoryChange={handleCategoryChange}
                onCropChange={handleCropChange}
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
                onPrevStep={() => setCurrentStep((s) => s - 1)}
                onNextStep={() => setCurrentStep((s) => s + 1)}
                onSubmit={handleSubmit}
                isStepValid={f.isStepValid(formSteps[currentStep])}
              />
      </StampFormCard>
    </StampWorkspace>
  );
};

export default GenerateQrCodeAndReceipt;

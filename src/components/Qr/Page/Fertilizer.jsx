import React from "react";
import StampWorkspace, { StampFormCard } from "../Component/StampWorkspace";
import { AlertTriangle } from "lucide-react";
import FormNavigation from "../Component/FormNavigation";
import FormStep       from "../Component/FormStep";
import ReceiptPreview from "../Component/ReceiptPreview";
import useStampForm   from "../Component/useStampForm";
import { balanceOf, paymentLabel } from "../Component/paymentTypes";
import { createFertilizerFormSteps, fertilizerStepNames } from "../Component/fertilizerStepsConfig";
import useFetchData from "../../Qr/Produce/useFetchData";

const recompute = (data, blocks) => {
  const totalWeight = blocks.reduce(
    (sum, _, i) => sum + (parseFloat(data[`farm_${i}_qty`]) || 0), 0
  );
  const total = totalWeight * (parseFloat(data.price_per_kg) || 0);
  return {
    agroinput_weight: totalWeight.toFixed(2),
    total_price:      total.toFixed(2),
    balance:          balanceOf(total, data),
  };
};

const FertilizerQrPage = () => {
  // Fermes : plus de liste complète (50 000+), FarmBlock cherche côté serveur (FarmSelect)
  const districts = useFetchData("/api/district/", "districts");
  const stores    = useFetchData("/api/store/",    "stores");

  const f = useStampForm("fertilizer", {
    recompute, recomputeOn: ["price_per_kg", "payment_type", "down_payment_amount"], stores,
  });
  const { formData, setFormData, farmBlocks, currentStep, setCurrentStep, qrData } = f;

  const formSteps = createFertilizerFormSteps(farmBlocks, stores, formData.agroInputType, formData.agroInputCategory);

  // Type → vide catégorie et niveau ; catégorie → vide le niveau
  const handleFormChange = (e) => {
    const { name, value } = e.target;
    if (name === "agroInputType")
      setFormData((prev) => ({ ...prev, agroInputType: value, agroInputCategory: "", agroInputSubCategory: "" }));
    else if (name === "agroInputCategory")
      setFormData((prev) => ({ ...prev, agroInputCategory: value, agroInputSubCategory: "" }));
    else f.handleChange(e);
  };

  const PRODUCT_STEP  = 2;
  const weightMissing = currentStep === PRODUCT_STEP &&
    (!formData.agroinput_weight || parseFloat(formData.agroinput_weight) === 0);

  const generateQrData = (data) => {
    const farmsList = farmBlocks
      .map((_, i) => ({ id: data[`farm_${i}_id`] || "", name: data[`farm_${i}_name`] || "", phone: data[`farm_${i}_phone`] || "",
                        district: data[`farm_${i}_district`] || "", qty: data[`farm_${i}_qty`] || "0" }))
      .filter(f => f.id);
    return [
      `Farms: ${farmsList.map(f => (f.name ? `${f.name} (${f.id})` : f.id)).join(", ")}`,
      `Phones: ${farmsList.map(f => f.phone).join(", ")}`,
      `Districts: ${farmsList.map(f => districts.find(d => String(d.id) === String(f.district))?.name || f.district).join(", ")}`,
      `Quantities (kg): ${farmsList.map(f => f.qty).join(", ")}`,
      `Batch: ${data.batch_number}`,
      `Type: ${data.agroInputType}`,
      data.agroInputType === "Fertilizer" ? `Category: ${data.agroInputCategory} - ${data.agroInputSubCategory}` : "",
      `Application Date: ${data.application_date}`,
      `Rate: ${data.application_rate}`,
      `Total Weight: ${data.agroinput_weight} kg`,
      `Price/Kg: ${data.price_per_kg} UGX`,
      `Total: ${data.total_price} UGX`,
      `Store: ${data.store_name}`,
      `Transaction Date: ${data.transaction_date}`,
      `Payment: ${paymentLabel(data.payment_type)}`,
      data.down_payment_amount ? `Down payment: ${data.down_payment_amount} UGX · Balance: ${data.balance} UGX` : "",
    ].filter(Boolean).join("\n");
  };

  const handleSubmit = () => f.generate(generateQrData(formData));
  const handleDownloadPDF = () => f.downloadPdf({
    description: "Digital receipt for fertilizer transaction.",
    filename: (n) => `fertilizer_receipts_${n}_batches.pdf`,
  });

  return (
    <StampWorkspace type="fertilizer" title="Fertilizer stamps" stepNames={fertilizerStepNames}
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
          formType="fertilizer"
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
                      <strong> Quantity applied (kg)</strong> for each farm.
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
                onChange={handleFormChange}
                onStoreChange={f.handleStoreChange}
                farmBlocks={farmBlocks}
                onAddFarm={f.addFarmBlock}
                onRemoveFarm={f.removeFarmBlock}
                onFarmChange={f.handleFarmChange}
                districts={districts}
                showFarmQty={currentStep === 0}
                farmQtyLabel="Quantity applied (kg)"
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

export default FertilizerQrPage;
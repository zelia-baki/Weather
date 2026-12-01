import React, { useState, useEffect, useCallback } from "react";
import axiosInstance from "../../../axiosInstance";
import StampWorkspace, { StampFormCard } from "../Component/StampWorkspace";
import { AlertTriangle } from "lucide-react";
import FormNavigation from "../Component/FormNavigation";
import FormStep from "../Component/FormStep";
import ReceiptPreview from "../Component/ReceiptPreview";
import { downloadReceiptsPdf } from "../Component/downloadReceiptsPdf";
import { removeFarmKeys } from "../Component/farmKeys";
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

const ExportDigitalStamps = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState({
    farm_id: "", farmergroup_id: "", district_name: "", country_of_origin: "",
    crop_category: "", crop_grade: "", crop: "", produce_weight: "",
    batch_number: "", harvest_date: "", timestamp: "", geolocation: "",
    store_name: "", season: "", destination_country: "", channel_partner: "",
    end_customer_name: "", coffeeType: "", hscode: "", store_id: "",
  });
  const [farmBlocks, setFarmBlocks] = useState([{ id: "", props: {} }]);
  const [categorys, setCategory] = useState([]);
  const [filteredCrops, setFilteredCrops] = useState([]);
  const [cropGrades, setCropGrades] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);
  const [traceHashes,   setTraceHashes]   = useState([]);
  const [error, setError] = useState(null);

  // Fermes : plus de liste complète (50 000+), FarmBlock cherche côté serveur (FarmSelect)
  const districts = useFetchData("/api/district/", "districts");
  const countries = useFetchData("/api/pays/", "pays");
  const stores = useFetchData("/api/store/", "stores");
  const crops = useFetchData("/api/crop/", "crops");
  // ✅ HS Code — même backend que la soumission EUDR (DDS), plus de liste
  // codée en dur par type de café.
  const hscodes = useFetchData("/api/hscode/", "hscodes");

  // farmerGroups & categories — APIs return array/object directly, fetched separately
  const [farmerGroups, setFarmerGroups] = useState([]);
  useEffect(() => {
    axiosInstance.get("/api/farmergroup/")
      .then(r => setFarmerGroups(Array.isArray(r.data) ? r.data : r.data.farmergroups || []))
      .catch(() => { });
    axiosInstance.get("/api/producecategory/")
      .then(r => setCategory(r.data.categories || []))
      .catch(() => { });
  }, []);
  // Géolocalisation : celle de la ferme choisie (handleFarmChange), plus la position du
  // navigateur au chargement — elle donnait la position de l'agent, pas celle de la ferme.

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

  // Recompute on farmBlocks count change
  useEffect(() => {
    setFormData(prev => ({ ...prev, ...recompute(prev, farmBlocks) }));
  }, [farmBlocks.length]);

  // ── Change handler ─────────────────────────────────────────────────────────
  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      if (name.includes("_qty")) return { ...next, ...recompute(next, farmBlocks) };
      if (name === "coffeeType") return { ...next, hscode: "" };
      return next;
    });
    if (name === "crop_category") handleCategoryChange(value);
    else if (name === "crop") handleCropChange(value);
  }, [farmBlocks]); // eslint-disable-line

  const handleCategoryChange = (selectedCatId) => {
    const filtered = crops.filter(c => c.category_id?.toString() === selectedCatId?.toString());
    setFilteredCrops(filtered);
    setFormData(prev => ({ ...prev, crop_category: selectedCatId, crop: "", crop_grade: "" }));
    setCropGrades([]);
  };

  const handleCropChange = (cropId) => {
    setFormData(prev => ({ ...prev, crop: cropId, crop_grade: "" }));
    if (cropId) {
      axiosInstance.get(`/api/grade/getbycrop/${cropId}`)
        .then(r => setCropGrades(r.data.grades || []))
        .catch(() => setCropGrades([]));
    } else {
      setCropGrades([]);
    }
  };

  const handleStoreChange = (e, type) => {
    const value = e.target.value;
    const store = type === "id"
      ? stores.find(s => s.id?.toString() === value)
      : stores.find(s => s.name === value);
    if (store) {
      setFormData(prev => ({ ...prev, store_id: store.id, store_name: store.name }));
    } else {
      setFormData(prev => ({ ...prev, [type === "id" ? "store_id" : "store_name"]: value }));
    }
  };

  // ── Farm auto-fill ─────────────────────────────────────────────────────────
  const handleFarmChange = async (e, index) => {
    const farm_id = e.target.value;

    setFormData(prev => {
      const next = { ...prev, [`farm_${index}_id`]: farm_id };
      return { ...next, ...recompute(next, farmBlocks) };
    });
    setFarmBlocks(prev => prev.map((f, i) => i === index ? { ...f, id: farm_id } : f));

    if (farm_id) {
      try {
        const res = await axiosInstance.get(`/api/farm/${farm_id}`);
        if (res.data.status === "success") {
          const p = res.data.data;

          // ── Géolocation : DB en priorité, GPS en fallback ──────────────
          let geoValue = p.geolocation || "";

          if (!geoValue && index === 0) {
            // Seulement pour la première ferme sélectionnée
            geoValue = await new Promise((resolve) => {
              if (!navigator.geolocation) return resolve("");
              navigator.geolocation.getCurrentPosition(
                (pos) => resolve(`${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`),
                () => resolve(""),
                { enableHighAccuracy: true, timeout: 6000 }
              );
            });
          }

          setFormData(prev => ({
            ...prev,
            [`farm_${index}_phone`]: p.phonenumber1 || p.phonenumber2 || "",
            [`farm_${index}_district`]: p.district_id || "",
            // ── Ne remplace la géolocation que si : c'est la 1ère ferme
            // OU le champ est encore vide (évite d'écraser une saisie manuelle)
            ...(index === 0 || !prev.geolocation
              ? { geolocation: geoValue }
              : {}),
          }));
        }
      } catch { /* ignore */ }
    }
  };

  const addFarmBlock = () => setFarmBlocks(prev => [...prev, { id: "", props: {} }]);
  const removeFarmBlock = (index) => {
    if (farmBlocks.length <= 1) return;
    const next = farmBlocks.filter((_, i) => i !== index);
    setFarmBlocks(next);
    setFormData(prev => {
      const d = removeFarmKeys(prev, index);
      return { ...d, ...recompute(d, next) };
    });
  };

  // ── Validation ─────────────────────────────────────────────────────────────
  const isStepValid = () => {
    const fields = formSteps[currentStep]?.fields || [];
    for (const field of fields) {
      if (field.type === "group") {
        for (const sub of field.fields) {
          if (sub.required && !formData[sub.name]) return false;
        }
      } else {
        if (field.required && !field.readOnly && !formData[field.name]) return false;
      }
    }
    return true;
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
        phone: data[`farm_${i}_phone`] || "",
        district: data[`farm_${i}_district`] || "",
        qty: data[`farm_${i}_qty`] || "0",
      }))
      .filter(f => f.id);

    return [
      `Farms: ${farmsList.map(f => `www.nkusu.com/farmmanager/${f.id}`).join(", ")}`,
      `Phones: ${farmsList.map(f => f.phone).join(", ")}`,
      `Districts: ${farmsList.map(f => f.district).join(", ")}`,
      `Weights (kg): ${farmsList.map(f => f.qty).join(", ")}`,
      `Total Weight: ${data.produce_weight} kg`,
      `Farmer Group: ${data.farmergroup_id}`,
      `Destination: ${data.destination_country}`,
      `CP: ${data.channel_partner}`,
      `ECN: ${data.end_customer_name}`,
      `Store Name: ${data.store_name}`,
      `Crop Category: ${data.crop_category}`,
      `Grade: ${data.crop_grade || "N/A"}`,
      `Coffee Type: ${data.coffeeType}`,
      `HS Code: ${data.hscode}`,
      `Season: ${data.season}`,
      `Geolocation: ${data.geolocation}`,
      `Country Origin: ${data.country_of_origin}`,
      `Transaction Date: ${data.timestamp}`,
    ].join("\n");
  };

  const handleSubmit = () => { setTraceHashes([]); setQrData(generateQrData(formData)); };

  // ── PDF download ────────────────────────────────────────────────────────────
  const handleDownloadPDF = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const hashes = await downloadReceiptsPdf({
        base: formData,
        description: "Digital receipt for export transaction.",
        filename: n => `export_receipts_${n}.pdf`,
        qrType: "export",
      });
      setTraceHashes(hashes);
    } catch (err) { setDownloadError(err.message); }
    finally { setIsDownloading(false); }
  };

  return (
    <StampWorkspace type="export" title="Export stamps" stepNames={exportStepNames}
      currentStep={currentStep} onStep={setCurrentStep} hasReceipt={!!qrData}
      preview={
        <ReceiptPreview
          qrData={qrData}
          onDownloadPDF={handleDownloadPDF}
          isDownloading={isDownloading}
          downloadError={downloadError}
          traceHashes={traceHashes}
          formData={formData}
          farmBlocks={farmBlocks}
          districts={districts}
          formType="export"
        />
      }>
      <StampFormCard eyebrow={`Step ${currentStep + 1} of ${formSteps.length}`} title={formSteps[currentStep]?.title}>

              {error && (
                <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  {error}
                </div>
              )}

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
                onCategoryChange={handleCategoryChange}
                onStoreChange={handleStoreChange}
                farmBlocks={farmBlocks}
                onAddFarm={addFarmBlock}
                onRemoveFarm={removeFarmBlock}
                onFarmChange={handleFarmChange}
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
                isStepValid={isStepValid()}
              />
      </StampFormCard>
    </StampWorkspace>
  );
};

export default ExportDigitalStamps;
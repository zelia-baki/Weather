import React, { useEffect, useState } from "react";
import axiosInstance from "../../../axiosInstance";
import { parseRing, ringCenter } from "../../Shop/PlotMap";
import StampWorkspace, { StampFormCard } from "../Component/StampWorkspace";
import FormNavigation from "../Component/FormNavigation";
import FormStep       from "../Component/FormStep";
import ReceiptPreview from "../Component/ReceiptPreview";
import useStampForm   from "../Component/useStampForm";
import { createConservationFormSteps, conservationStepNames } from "../Component/conservationStepsConfig";
import useFetchData from "../../Qr/Produce/useFetchData";

const ConservationQrPage = () => {
  const forests = useFetchData("/api/forest/", "forests");
  const f = useStampForm("conservation");
  const { formData, setFormData, currentStep, setCurrentStep, qrData } = f;
  const forestId = formData.forest_id || "";

  // Ce que la forêt a déjà dans Forests : son contour (points enregistrés) et ses arbres
  const [ring, setRing] = useState(null);
  const [trees, setTrees] = useState([]);
  useEffect(() => {
    setRing(null);
    setTrees([]);
    if (!forestId) return undefined;
    let alive = true;
    axiosInstance.get(`/api/forest/${forestId}/export/polygon`)
      .then((r) => alive && setRing(parseRing(r.data?.geojson?.features?.[0])))
      .catch(() => {});            // moins de 3 points : pas de contour
    (async () => {
      const all = [];
      for (let page = 1, pages = 1; page <= pages && page <= 50; page++) {
        const { data } = await axiosInstance.get("/api/tree/", { params: { forest_id: forestId, page } });
        all.push(...(data.trees || []));
        pages = data.total_pages || 1;
      }
      if (alive) setTrees(all);
    })().catch(() => {});
    return () => { alive = false; };
  }, [forestId]);

  // Sans arbre choisi ni saisie, le GPS prend le centre de la forêt
  useEffect(() => {
    const c = ringCenter(ring);
    if (c && (!formData.gps_coordinates || formData.gps_source === "forest")) {
      setFormData((prev) => ({ ...prev, gps_coordinates: `${c.lat.toFixed(6)}, ${c.lng.toFixed(6)}`, gps_source: "forest" }));
    }
  }, [ring]); // eslint-disable-line react-hooks/exhaustive-deps

  const formSteps = createConservationFormSteps(forests, trees, forestId);

  const handleChange = (e) => {
    const { name, value } = e.target;
    // Forêt choisie par son nom : forest_id + forest_name ; l'arbre et le GPS automatique repartent de zéro
    if (name === "forest_id") {
      const forest = forests.find((x) => String(x.id) === value);
      setFormData((prev) => ({
        ...prev,
        forest_id: value,
        forest_name: forest?.name || "",
        tree_id: "", tree_name: "",
        tree_type: prev.tree_type || forest?.tree_type || "",
        ...(prev.gps_source ? { gps_coordinates: "", gps_source: "" } : {}),
      }));
    // Arbre enregistré : ses coordonnées, sa hauteur, son diamètre et son type
    } else if (name === "tree_id") {
      const t = trees.find((x) => String(x.id) === value);
      setFormData((prev) => (t ? {
        ...prev,
        tree_id: value, tree_name: t.name,
        tree_type: t.type || prev.tree_type,
        height: t.height ?? prev.height,
        diameter: t.diameter ?? prev.diameter,
        date_cutting: t.date_cut || prev.date_cutting,
        ...(t.point ? { gps_coordinates: `${Number(t.point.latitude).toFixed(6)}, ${Number(t.point.longitude).toFixed(6)}`, gps_source: "tree" } : {}),
      } : { ...prev, tree_id: "", tree_name: "" }));
    } else if (name === "gps_coordinates") {
      setFormData((prev) => ({ ...prev, gps_coordinates: value, gps_source: "" }));   // saisie à la main
    } else f.handleChange(e);
  };

  const generateQrData = (data) => `
Forest Name: ${data.forest_name}
Forest ID: ${data.forest_id}
${data.tree_name ? `Tree: ${data.tree_name}
` : ""}Tree Type: ${data.tree_type}
Date of Cutting: ${data.date_cutting}
GPS: ${data.gps_coordinates}
Height: ${data.height}m
Diameter: ${data.diameter}cm
Batch: ${data.batch_number}
  `.trim();

  const handleSubmit = () => f.generate(generateQrData(formData));
  const handleDownloadPDF = () => f.downloadPdf({
    description: "Digital receipt for tree cutting conservation.",
    filename: (n) => `conservation_receipts_${n}_batches.pdf`,
  });

  return (
    <StampWorkspace type="conservation" title="Forest conservation stamps" stepNames={conservationStepNames}
      currentStep={currentStep} onStep={setCurrentStep} hasReceipt={!!qrData}
      preview={
        <ReceiptPreview
          qrData={qrData}
          onDownloadPDF={handleDownloadPDF}
          isDownloading={f.isDownloading}
          downloadError={f.downloadError}
          traceHashes={f.traceHashes}
          formData={formData}
          formType="conservation"
          ring={ring}
          ringLabel={ring ? `${formData.forest_name} (forest boundary)` : ""}
        />
      }>
      <StampFormCard eyebrow={`Step ${currentStep + 1} of ${formSteps.length}`} title={formSteps[currentStep]?.title}
        onReset={f.reset} restored={f.restored}>

              <FormStep
                step={formSteps[currentStep]}
                formData={formData}
                onChange={handleChange}
                farmBlocks={[]}
                districts={[]}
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

export default ConservationQrPage;

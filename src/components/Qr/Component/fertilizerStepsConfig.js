import { PAYMENT_TYPES } from "./paymentTypes";
import { storeField } from "./formStepsConfig";

// Fertilizer QR form steps configuration
export const createFertilizerFormSteps = (farmBlocks, stores, agroInputType, agroInputCategory) => [
  {
    title: "Farm Information",
    fields: farmBlocks.map((farm, index) => ({
      type: "group",
      label: `Farm #${index + 1}`,
      fields: [
        { type: "select", name: `farm_${index}_id`,       label: "Farm ID",      required: true  },
        { type: "text",   name: `farm_${index}_phone`,    label: "Phone Number", required: false },
        { type: "select", name: `farm_${index}_district`, label: "District",     required: false },
        // Quantité de la ferme (poids / quantité appliquée) : requise dès l'étape 1
        { type: "number", name: `farm_${index}_qty`,      label: "Quantity",     required: true  },
      ],
    })),
  },
  {
    title: "AgroInput Information",
    fields: [
      { type: "text",   name: "batch_number",    label: "Batch Number (receipts to print, max 100)",           required: true },
      { type: "select", name: "agroInputType",   label: "AgroInput Type",         required: true,
        options: [{ value: "Fertilizer", label: "Fertilizer" }, { value: "Pesticide", label: "Pesticide" }] },
      ...(agroInputType === "Fertilizer" ? [
        { type: "select", name: "agroInputCategory", label: "AgroInput Category", required: true,
          options: [{ value: "Chemical", label: "Chemical" }, { value: "Organic", label: "Organic" }] },
      ] : []),
      ...(agroInputType === "Fertilizer" && agroInputCategory ? [
        { type: "select", name: "agroInputSubCategory", label: "AgroInput Level", required: true,
          options: [1,2,3,4].map((l) => ({ value: `${agroInputCategory} Level ${l}`, label: `${agroInputCategory} Level ${l}` })) },
      ] : []),
      { type: "date",   name: "application_date", label: "Application Date",           required: true },
      { type: "number", name: "application_rate", label: "Application Rate (kg/Acre)", required: true },
    ],
  },
  {
    title: "Product Details",
    fields: [
      { type: "number", name: "agroinput_weight", label: "Total AgroInput Weight (kg)", readOnly: true,
        placeholder: "Auto-computed — fill farm quantities in step 1" },
      { type: "number", name: "price_per_kg",     label: "Price / Kg (UGX)",            required: true },
      { type: "number", name: "total_price",      label: "Total Price (UGX)",           readOnly: true,
        placeholder: "Auto-computed: weight × price" },
    ],
  },
  {
    title: "Store & Transaction Information",
    fields: [
      { type: "select", name: "payment_type", label: "Payment Type", required: true, options: PAYMENT_TYPES },
      storeField(stores),
      { type: "date",   name: "transaction_date", label: "Transaction Date", required: true },
      { type: "number", name: "down_payment_amount", label: "Down Payment (UGX)", required: false,
        placeholder: "Amount paid now — Balance = Total − Down Payment" },
      { type: "number", name: "balance", label: "Balance (UGX)", readOnly: true,
        placeholder: "Auto-computed: Total Price − Down Payment" },
    ],
  },
];

export const fertilizerStepNames = ["Farms", "AgroInput", "Product", "Store & Transaction"];
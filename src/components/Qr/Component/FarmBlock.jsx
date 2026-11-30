import React, { useRef } from "react";
import InputField  from "./InputField";
import SelectField from "./SelectField";
import FarmSelect  from "../../common/FarmSelect";
import { Check, Plus, Trash2, AlertCircle } from "lucide-react";
import { useFormFeedback, fieldBase, fieldTone } from "./formFeedback";

/**
 * FarmBlock
 *
 * Logique :
 *  - phone    → TOUJOURS éditable (auto-rempli = valeur pré-renseignée modifiable)
 *  - district → disabled seulement si une valeur a été auto-remplie depuis la ferme
 *               Si la ferme n'a pas de district → select reste actif pour saisie manuelle
 */
const FarmBlock = ({
  index,
  formData,
  onChange,
  onFarmChange,
  onAddFarm,
  onRemoveFarm,
  districts,
  isLastBlock,
  canRemove,
  showQty  = false,
  qtyLabel = "Weight (kg)",
  qtyKey   = "qty",
}) => {
  // Ref pour tracker si le phone a été auto-rempli (pour afficher le badge)
  const autoFilledPhone    = useRef(false);
  const autoFilledDistrict = useRef(false);

  const { showErrors } = useFormFeedback();
  const farmSelected = !!formData[`farm_${index}_id`];
  const hasDistrict  = farmSelected && !!formData[`farm_${index}_district`];

  const handleFarmSelect = (e) => {
    // Réinitialise les refs au changement de ferme
    autoFilledPhone.current    = false;
    autoFilledDistrict.current = false;

    if (onFarmChange) {
      // Marque les champs comme auto-remplis après la sélection
      const promise = onFarmChange(e, index);
      if (promise && promise.then) {
        promise.then(() => {
          autoFilledPhone.current    = true;
          autoFilledDistrict.current = true;
        });
      } else {
        autoFilledPhone.current    = true;
        autoFilledDistrict.current = true;
      }
    } else {
      onChange(e);
    }
  };

  const phoneKey = `farm_${index}_phone`;
  const phoneHint = !farmSelected ? "Filled in when you choose the farm."
    : formData[phoneKey] ? "From the farm record — you can change it." : "No phone on record — add one if you have it.";
  const farmMissing = showErrors && !farmSelected;

  return (
    <section aria-labelledby={`farm-${index}-title`} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 id={`farm-${index}-title`} className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span aria-hidden="true" className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
            farmSelected ? "bg-emerald-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-300"}`}>
            {farmSelected ? <Check size={13} /> : index + 1}
          </span>
          Farm {index + 1}
          {farmSelected && <span className="sr-only">(selected)</span>}
        </h3>
        {canRemove && (
          <button type="button" onClick={() => onRemoveFarm(index)} aria-label={`Remove farm ${index + 1}`}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600">
            <Trash2 aria-hidden="true" size={14} /> Remove
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
        {/* Ferme — recherche serveur (50 000+ fermes) */}
        <div className="md:col-span-2">
          <label htmlFor={`farm_${index}_id`} className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
            Farm <span aria-hidden="true" className="text-red-600">*</span><span className="sr-only">(required)</span>
          </label>
          <FarmSelect
            id={`farm_${index}_id`}
            name={`farm_${index}_id`}
            value={formData[`farm_${index}_id`] || ""}
            onChange={handleFarmSelect}
            required
            inputClassName={`${fieldBase} ${fieldTone({ invalid: farmMissing })} pr-16`}
          />
          {farmMissing ? (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700">
              <AlertCircle aria-hidden="true" size={13} /> Choose the farm.
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500">Search by farmer name, farm ID or NIN.</p>
          )}
        </div>

        {/* Téléphone : toujours modifiable */}
        <InputField
          label="Phone number"
          name={phoneKey}
          type="tel"
          value={formData[phoneKey] || ""}
          onChange={onChange}
          placeholder="e.g. 256 700 000 000"
          hint={phoneHint}
          hintTone={farmSelected ? (formData[phoneKey] ? "ok" : "warn") : "muted"}
        />

        {/* District : verrouillé s'il vient de la ferme, à choisir sinon */}
        <SelectField
          label="District"
          name={`farm_${index}_district`}
          value={formData[`farm_${index}_district`] || ""}
          onChange={onChange}
          options={districts.map((d) => ({ value: d.id, label: d.name }))}
          disabled={hasDistrict || !farmSelected}
          placeholder={farmSelected && !hasDistrict ? "Choose the district" : "Filled in from the farm"}
          hint={farmSelected && !hasDistrict ? "No district on record — choose it." : undefined}
          hintTone="warn"
        />

        {/* Quantité par ferme */}
        {showQty && (
          <InputField
            label={qtyLabel}
            name={`farm_${index}_${qtyKey}`}
            type="number"
            value={formData[`farm_${index}_${qtyKey}`] || ""}
            onChange={onChange}
            required
            placeholder="0.00"
          />
        )}
      </div>

      {isLastBlock && (
        <button type="button" onClick={onAddFarm}
          className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white text-sm font-semibold text-emerald-800 transition-colors hover:border-emerald-600 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <Plus aria-hidden="true" size={16} /> Add another farm
        </button>
      )}
    </section>
  );
};

export default FarmBlock;
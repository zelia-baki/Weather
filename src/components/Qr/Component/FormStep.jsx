import React from "react";
import InputField from "./InputField";
import SelectField from "./SelectField";
import FarmBlock from "./FarmBlock";

const FormStep = ({
  step,
  formData,
  onChange,
  onCategoryChange,
  onCropChange,       // ← NEW
  onStoreChange,
  farmBlocks,
  onAddFarm,
  onRemoveFarm,
  onFarmChange,
  districts,
  showFarmQty  = false,
  farmQtyLabel = "Weight (kg)",
  farmQtyKey   = "qty",
}) => {
  const renderField = (field) => {
    let customOnChange = onChange;

    if      (field.name === "produceCategory") customOnChange = onCategoryChange;
    else if (field.name === "crop_id")         customOnChange = onCropChange;       // ← NEW
    else if (field.name === "store_id")        customOnChange = (e) => onStoreChange?.(e, "id");
    else if (field.name === "store_name")      customOnChange = (e) => onStoreChange?.(e, "name");

    if (field.type === "select") {
      return (
        <SelectField
          key={field.name}
          label={field.label}
          name={field.name}
          value={formData[field.name] || ""}
          onChange={customOnChange}
          options={field.options || []}
          required={field.required}
          disabled={field.disabled}
          placeholder={field.placeholder}
        />
      );
    }

    return (
      <InputField
        key={field.name}
        label={field.label}
        type={field.type || "text"}
        name={field.name}
        value={formData[field.name] || ""}
        onChange={field.readOnly ? undefined : onChange}
        required={field.required}
        readOnly={field.readOnly}
        placeholder={field.placeholder}
      />
    );
  };

  // Toutes les cases dans une seule grille (2 colonnes dès md) ; les blocs (fermes, groupes) en pleine largeur
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
      {step.fields.map((field, index) => (
        field.type === "group" ? (
          field.label?.includes("Farm") ? (
            index === 0 && (
              <div key={index} className="space-y-4 md:col-span-2">
                {farmBlocks.map((farm, farmIndex) => (
                  <FarmBlock
                    key={farmIndex}
                    index={farmIndex}
                    formData={formData}
                    onChange={onChange}
                    onFarmChange={onFarmChange}
                    onAddFarm={onAddFarm}
                    onRemoveFarm={onRemoveFarm}
                    districts={districts}
                    isLastBlock={farmIndex === farmBlocks.length - 1}
                    canRemove={farmBlocks.length > 1}
                    showQty={showFarmQty}
                    qtyLabel={farmQtyLabel}
                    qtyKey={farmQtyKey}
                  />
                ))}
              </div>
            )
          ) : (
            <fieldset key={index} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 md:col-span-2">
              <legend className="px-1 text-sm font-semibold text-slate-900">{field.label}</legend>
              <div className="grid grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-2">
                {field.fields.map(renderField)}
              </div>
            </fieldset>
          )
        ) : (
          <div key={index} className={field.type === "textarea" || field.wide ? "md:col-span-2" : ""}>
            {renderField(field)}
          </div>
        )
      ))}
    </div>
  );
};

export default FormStep;

import React, { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../common/FarmSelect', () => ({
  default: ({ id, name, value, onChange, required, inputClassName }) => (
    <input id={id} name={name} value={value} required={required} className={inputClassName}
      onChange={(e) => onChange({ target: { name, value: e.target.value } })} />
  ),
}));
import InputField from './InputField';
import SelectField from './SelectField';
import FormStep from './FormStep';
import FormNavigation from './FormNavigation';
import { StampFormCard } from './StampWorkspace';

const STEP = {
  title: 'Product',
  fields: [
    { name: 'price_per_kg', label: 'Price per kg', type: 'number', required: true },
    { name: 'currency', label: 'Currency', type: 'select', required: true, options: [{ value: 'UGX', label: 'UGX' }] },
    { name: 'total_value', label: 'Total value', readOnly: true },
  ],
};

/** Une étape complète comme dans les pages : carte + champs + navigation. */
const Harness = ({ step = STEP, onNext = vi.fn(), onSubmit = vi.fn(), totalSteps = 3, initial = {} }) => {
  const [data, setData] = useState(initial);
  const valid = step.fields.every((f) => !f.required || f.readOnly || data[f.name]);
  return (
    <MemoryRouter>
      <StampFormCard eyebrow="Step 2 of 3" title={step.title}>
        <FormStep step={step} formData={data} onChange={(e) => setData((d) => ({ ...d, [e.target.name]: e.target.value }))}
          farmBlocks={[]} districts={[]} />
        <FormNavigation currentStep={totalSteps === 1 ? 0 : 1} totalSteps={totalSteps} onPrevStep={vi.fn()}
          onNextStep={onNext} onSubmit={onSubmit} isStepValid={valid} />
      </StampFormCard>
    </MemoryRouter>
  );
};

describe('Digital Trace form fields', () => {
  it('labels required fields for screen readers and marks computed ones Auto', () => {
    render(<InputField label="Total value" name="t" value="12" readOnly />);
    expect(screen.getByText('Auto')).toBeInTheDocument();
    render(<InputField label="Price" name="p" value="" required />);
    expect(screen.getByLabelText(/Price/)).toBeRequired();
    expect(screen.getByText('(required)')).toBeInTheDocument();
  });

  it('shows the error under the field and links it with aria-describedby', () => {
    render(<SelectField label="Currency" name="c" value="" options={[]} required showError />);
    const select = screen.getByLabelText(/Currency/);
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAttribute('aria-describedby', 'c-error');
    expect(screen.getByText('Choose the currency.')).toBeInTheDocument();
  });
});

describe('Digital Trace step navigation', () => {
  it('no red fields before the first try, then highlights what is missing on Next', async () => {
    const onNext = vi.fn();
    render(<Harness onNext={onNext} />);
    expect(screen.queryByText('Price per kg is required.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(onNext).not.toHaveBeenCalled();
    expect(await screen.findByText('Price per kg is required.')).toBeInTheDocument();
    expect(screen.getByText('Choose the currency.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('2 required fields are missing.');
    await waitFor(() => expect(screen.getByLabelText(/Price per kg/)).toHaveFocus());
  });

  it('errors go away as fields are filled, and Next works once the step is complete', async () => {
    const onNext = vi.fn();
    render(<Harness onNext={onNext} />);
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.change(screen.getByLabelText(/Price per kg/), { target: { value: '3000' } });
    expect(screen.queryByText('Price per kg is required.')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Currency/), { target: { value: 'UGX' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('shows the step and a loading state while the receipt is generated', async () => {
    let finish;
    const onSubmit = vi.fn(() => new Promise((r) => { finish = r; }));
    render(<Harness totalSteps={1} onSubmit={onSubmit} initial={{ price_per_kg: '1', currency: 'UGX' }} />);
    expect(screen.getByText('Step 2 of 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Generate QR & receipt/ }));
    expect(await screen.findByRole('button', { name: /Generating/ })).toBeDisabled();
    finish();
    expect(await screen.findByRole('button', { name: /Generate QR & receipt/ })).toBeEnabled();
  });
});

describe('Farm block', () => {
  const FARM_STEP = { title: 'Farms', fields: [{ type: 'group', label: 'Farm Information', fields: [] }] };
  it('asks for the farm, then adds and removes farms', () => {
    const onAdd = vi.fn(); const onRemove = vi.fn();
    render(
      <StampFormCard title="Farms">
        <FormStep step={FARM_STEP} formData={{ farm_1_id: 'B0001', farm_1_district: '' }} onChange={vi.fn()}
          farmBlocks={[{}, {}]} onAddFarm={onAdd} onRemoveFarm={onRemove} districts={[{ id: 1, name: 'Abim' }]} showFarmQty />
      </StampFormCard>);
    expect(screen.getByRole('heading', { name: /Farm 2 \(selected\)/ })).toBeInTheDocument();
    expect(screen.getByText('No district on record — choose it.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove farm 1' }));
    fireEvent.click(screen.getByRole('button', { name: /Add another farm/ }));
    expect(onRemove).toHaveBeenCalledWith(0);
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button', { name: /Add another farm/ })).toHaveLength(1);
  });
});

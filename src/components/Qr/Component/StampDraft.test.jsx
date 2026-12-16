import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import useStampForm from './useStampForm';
import { StampFormCard } from './StampWorkspace';
import ReceiptPreview from './ReceiptPreview';
import { paymentLabel, balanceOf, PAYMENT_TYPES } from './paymentTypes';
import { hasStampDraft } from './useStampDraft';

vi.mock('../../../axiosInstance', () => ({
  default: { get: vi.fn(async () => ({ data: { status: 'success', data: {
    name: 'Kato Farm', phonenumber1: '256700000000', district_id: 3, geolocation: '0.3476, 32.5825' } } })) },
}));

beforeEach(() => localStorage.clear());
// jsdom n'a pas ResizeObserver (utilisé par PlotMap)
globalThis.ResizeObserver ??= class { observe() {} disconnect() {} };

/** Un formulaire minimal branché sur useStampForm, comme les pages. */
const Page = () => {
  const f = useStampForm('produce', { recompute: (d, b) => ({ produce_weight: String(b.reduce((s, _, i) => s + (Number(d[`farm_${i}_qty`]) || 0), 0)) }) });
  return (
    <StampFormCard title="Farms" onReset={f.reset} restored={f.restored}>
      <input aria-label="Price" name="price_per_kg" value={f.formData.price_per_kg || ''} onChange={f.handleChange} />
      <input aria-label="Qty" name="farm_0_qty" value={f.formData.farm_0_qty || ''} onChange={f.handleChange} />
      <button type="button" onClick={() => f.handleFarmChange({ target: { value: 'KAT001' } }, 0)}>Pick farm</button>
      <output aria-label="weight">{f.formData.produce_weight}</output>
      <output aria-label="farm">{f.formData.farm_0_name} {f.formData.farm_0_geolocation}</output>
      <button type="button" onClick={() => f.setCurrentStep(2)}>Go</button>
      <output aria-label="step">{f.currentStep}</output>
    </StampFormCard>
  );
};

describe('Digital Trace draft', () => {
  it('keeps the entries when you leave the page (tab change) and come back', () => {
    const { unmount } = render(<Page />);
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '3000' } });
    fireEvent.change(screen.getByLabelText('Qty'), { target: { value: '40' } });
    fireEvent.click(screen.getByText('Go'));
    unmount();
    expect(hasStampDraft('produce')).toBe(true);

    render(<Page />);
    expect(screen.getByLabelText('Price')).toHaveValue('3000');
    expect(screen.getByLabelText('weight')).toHaveTextContent('40');
    expect(screen.getByLabelText('step')).toHaveTextContent('2');
    expect(screen.getByText(/Your entries were kept/)).toBeInTheDocument();
  });

  it('Start over asks first, Keep changes nothing, Clear empties the form', () => {
    render(<Page />);
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '3000' } });
    fireEvent.click(screen.getByRole('button', { name: /Start over/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(screen.getByLabelText('Price')).toHaveValue('3000');
    fireEvent.click(screen.getByRole('button', { name: /Start over/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByLabelText('Price')).toHaveValue('');
    expect(hasStampDraft('produce')).toBe(false);
  });

  it('fills the farm name and coordinates from the farm record', async () => {
    render(<Page />);
    await act(async () => { fireEvent.click(screen.getByText('Pick farm')); });
    expect(screen.getByLabelText('farm')).toHaveTextContent('Kato Farm 0.3476, 32.5825');
  });
});

describe('Payment types', () => {
  it('has the platform methods and reads old receipts', () => {
    expect(PAYMENT_TYPES.map((p) => p.value)).toEqual(expect.arrayContaining(['cash', 'mobile_money', 'card', 'credit']));
    expect(paymentLabel('mobilemoney')).toBe('Mobile Money (MTN / Airtel)');
    expect(paymentLabel('visa')).toBe('Card (Visa / Mastercard)');
    expect(balanceOf(1000, { payment_type: 'down_payment', down_payment_amount: '300' })).toBe('700.00');
    expect(balanceOf(1000, { payment_type: 'cash', down_payment_amount: '300' })).toBe('700.00');
    expect(balanceOf(1000, { payment_type: 'cash' })).toBe('0.00');
    expect(balanceOf(1000, { payment_type: 'credit' })).toBe('1000.00');
    expect(balanceOf(1000, { payment_type: 'credit', down_payment_amount: '1500' })).toBe('0.00');
  });
});

describe('Receipt preview', () => {
  it('shows farms by name with their coordinates, and a map to check them', () => {
    render(<ReceiptPreview qrData={null} formType="produce" farmBlocks={[{}, {}]} districts={[{ id: 3, name: 'Abim' }]}
      formData={{ farm_0_id: 'KAT001', farm_0_name: 'Kato Farm', farm_0_district: 3, farm_0_geolocation: '0.3476, 32.5825', farm_0_qty: '40',
        farm_1_id: 'BAB002', farm_1_qty: '10', payment_type: 'mobile_money' }} />);
    expect(screen.getByText('Kato Farm')).toBeInTheDocument();
    expect(screen.getByText('Abim')).toBeInTheDocument();
    expect(screen.getByText('No coordinates on record')).toBeInTheDocument();
    expect(screen.getByText(/Check the location/)).toBeInTheDocument();
    expect(screen.getByText('Mobile Money (MTN / Airtel)')).toBeInTheDocument();
  });
});

describe('Forest boundary check', () => {
  it('tells whether a GPS point is inside the forest, and finds its centre', async () => {
    const { insideRing, ringCenter } = await import('../../Shop/PlotMap');
    const ring = [{ lat: 0, lng: 0 }, { lat: 0, lng: 2 }, { lat: 2, lng: 2 }, { lat: 2, lng: 0 }, { lat: 0, lng: 0 }];
    expect(insideRing({ lat: 1, lng: 1 }, ring)).toBe(true);
    expect(insideRing({ lat: 3, lng: 1 }, ring)).toBe(false);
    expect(ringCenter(ring)).toEqual({ lat: 1, lng: 1 });
  });
});

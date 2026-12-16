import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import usePaidFeature from './usePaidFeature';
import { normalizePhone, operatorOf } from '../components/Payment/phone';
import axiosInstance from '../axiosInstance';

vi.mock('../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
// La vraie modale est testée à part : ici, un bouton « payé » suffit
vi.mock('../components/Payment/SendPaymentModal', () => ({
  SendPaymentModal: ({ isOpen, onPaymentSuccess }) => (isOpen ? <button onClick={onPaymentSuccess}>simulate paid</button> : null),
}));

const PRICES = [{ feature_name: 'qrexport', default_currency: 'UGX', duration_days: 10, usage_limit: null, prices: { UGX: 1000, USD: 5 } }];

const mockApi = ({ access }) => {
  axiosInstance.get.mockImplementation(async (url) => (url.startsWith('/api/feature/price')
    ? { data: PRICES } : { data: { access } }));
  axiosInstance.post.mockResolvedValue({ data: { success: true } });
};

const Page = ({ action }) => {
  const paid = usePaidFeature('qrexport');
  return (
    <>
      <button onClick={() => paid.run(action)}>{paid.locked ? `Pay ${paid.priceLabel}` : 'Download'}</button>
      <span data-testid="terms">{paid.terms}</span>
      {paid.modal}
    </>
  );
};

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('usePaidFeature', () => {
  it('not paid yet: shows the price, asks to pay, then runs the action and counts one use', async () => {
    mockApi({ access: false });
    const action = vi.fn();
    render(<Page action={action} />);
    await screen.findByText('Pay 1,000 UGX');
    expect(screen.getByTestId('terms')).toHaveTextContent('10 days of access');

    fireEvent.click(screen.getByText('Pay 1,000 UGX'));
    expect(action).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByText('simulate paid')); });
    expect(axiosInstance.post).toHaveBeenCalledWith('/api/payments/consume/qrexport');
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('already paid: runs right away and counts one use', async () => {
    mockApi({ access: true });
    const action = vi.fn();
    render(<Page action={action} />);
    await waitFor(() => expect(screen.getByText('Download')).toBeInTheDocument());
    await act(async () => { fireEvent.click(screen.getByText('Download')); });
    expect(axiosInstance.post).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('simulate paid')).not.toBeInTheDocument();
  });

  it('uses exhausted: asks to pay again instead of running', async () => {
    mockApi({ access: true });
    axiosInstance.post.mockRejectedValue({ response: { status: 403 } });
    const action = vi.fn();
    render(<Page action={action} />);
    await waitFor(() => expect(screen.getByText('Download')).toBeInTheDocument());
    await act(async () => { fireEvent.click(screen.getByText('Download')); });
    expect(action).not.toHaveBeenCalled();
    expect(screen.getByText('simulate paid')).toBeInTheDocument();
  });
});

describe('Mobile Money number', () => {
  it('accepts local formats and finds the operator', () => {
    expect(normalizePhone('0772 123 456')).toBe('256772123456');
    expect(normalizePhone('+256 701 234 567')).toBe('256701234567');
    expect(normalizePhone('772123456')).toBe('256772123456');
    expect(operatorOf('0772123456')?.name).toBe('MTN MoMo');
    expect(operatorOf('256752123456')?.name).toBe('Airtel Money');
    expect(operatorOf('254712345678')).toBeNull();
  });
});

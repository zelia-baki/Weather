import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import BackendPdfPanel from './BackendPdfPanel';
import axiosInstance from '../../axiosInstance';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../Guest/components/PdfViewer.jsx', () => ({ default: () => <div>pdf shown</div> }));
vi.mock('../Payment/SendPaymentModal', () => ({
  SendPaymentModal: ({ isOpen, onPaymentSuccess }) => (isOpen ? <button onClick={onPaymentSuccess}>simulate paid</button> : null),
}));

globalThis.URL.createObjectURL ??= () => 'blob:pdf';
globalThis.URL.revokeObjectURL ??= () => {};

const mockApi = (access) => {
  axiosInstance.get.mockImplementation(async (url) => (url.startsWith('/api/feature/price')
    ? { data: [{ feature_name: 'reportcarbon', default_currency: 'UGX', prices: { UGX: 1000 } }] }
    : { data: { access } }));
  axiosInstance.post.mockResolvedValue({ data: { success: true } });
};

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('Paid report panel', () => {
  it('not paid: shows what it costs and generates only after payment', async () => {
    mockApi(false);
    const fetchPdf = vi.fn(async () => ({ data: 'x', headers: {} }));
    render(<BackendPdfPanel fetchPdf={fetchPdf} title="Carbon" feature="reportcarbon"
      paywall={{ perks: ['Carbon stock'] }} />);

    const pay = await screen.findByRole('button', { name: /Generate the report · 1,000 UGX/ });
    expect(screen.getByText('Carbon stock')).toBeInTheDocument();
    expect(fetchPdf).not.toHaveBeenCalled();

    fireEvent.click(pay);
    await act(async () => { fireEvent.click(screen.getByText('simulate paid')); });
    await screen.findByText('pdf shown');
    expect(fetchPdf).toHaveBeenCalledTimes(1);
    expect(axiosInstance.post).toHaveBeenCalledWith('/api/payments/consume/reportcarbon');
  });

  it('already paid: generates directly, counting one use', async () => {
    mockApi(true);
    const fetchPdf = vi.fn(async () => ({ data: 'x', headers: {} }));
    render(<BackendPdfPanel fetchPdf={fetchPdf} title="Carbon" feature="reportcarbon" />);
    await screen.findByText('pdf shown');
    expect(axiosInstance.post).toHaveBeenCalledTimes(1);
    expect(fetchPdf).toHaveBeenCalledTimes(1);
  });

  it('free report (no feature): unchanged', async () => {
    const fetchPdf = vi.fn(async () => ({ data: 'x', headers: {} }));
    render(<BackendPdfPanel fetchPdf={fetchPdf} title="Free" />);
    await waitFor(() => expect(fetchPdf).toHaveBeenCalledTimes(1));
    expect(axiosInstance.get).not.toHaveBeenCalled();
  });
});

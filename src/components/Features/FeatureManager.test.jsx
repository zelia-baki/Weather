import React from 'react';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import axiosInstance from '../../axiosInstance';
import FeatureManager from './FeatureManager';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(async () => ({ isConfirmed: true })) } }));

const stats = (over = {}) => ({ payments: 0, paid: 0, pending: 0, failed: 0, revenue: {}, active: 0, last_paid_at: null, ...over });
const CATALOG = [
  { id: 5, feature_name: 'qrexport', label: 'Export stamps (PDF receipts)', priced: true, in_catalog: true, audience: 'account',
    prices: { UGX: 1000, USD: 5 }, default_currency: 'UGX', duration_days: 30, usage_limit: null,
    where: [{ label: 'Digital Trace › Export', path: '/qrexport' }], stats: stats({ payments: 2, paid: 2, revenue: { UGX: 2000 }, active: 1 }) },
  { id: null, feature_name: 'receipt_verification', label: 'Warehouse Receipt Verification', priced: false, in_catalog: true, audience: 'receipt',
    prices: {}, description: 'Full detail of one warehouse receipt.', where: [{ label: '2tume › Verify a receipt', path: '/verify' }],
    suggested: { duration_days: 30, usage_limit: null, prices: { UGX: 10000, USD: 3 } }, stats: stats() },
];
const ACCESS = [
  { id: 1, feature_name: 'qrexport', txn_id: 'TX-1', payment_status: 'success', payment_method: 'mobile_money', amount: 1000, currency: 'UGX', user_id: 3, created_at: '2026-12-10T10:00:00' },
  { id: 2, feature_name: 'qrexport', txn_id: 'TX-2', payment_status: 'pending', payment_method: 'dpo', amount: 1000, currency: 'UGX', guest_phone_number: '256772000000', created_at: '2026-12-11T10:00:00' },
];

beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  axiosInstance.get.mockImplementation(async (url) => ({
    data: url.includes('catalog') ? CATALOG : url.includes('access') ? ACCESS : [{ id: 3, username: 'kato' }],
  }));
  axiosInstance.post.mockResolvedValue({ data: {} });
  axiosInstance.put.mockResolvedValue({ data: {} });
});

const renderPage = (path = '/featuresManager') => render(<MemoryRouter initialEntries={[path]}><FeatureManager /></MemoryRouter>);

describe('Paid features screen', () => {
  it('lists the catalogue and flags a feature the app uses but nobody priced', async () => {
    renderPage();
    expect(await screen.findByText('Export stamps (PDF receipts)')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 paid feature has no price');
    expect(screen.getAllByText('Not priced').length).toBeGreaterThan(0);
    expect(screen.getByText('2,000 UGX')).toBeInTheDocument();   // revenue, left panel
  });

  it('"Set price" opens the drawer filled with the suggested price, and saves it', async () => {
    renderPage();
    await screen.findByText('Export stamps (PDF receipts)');
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Set price' }));
    const dialog = screen.getByRole('dialog', { name: 'Set a price' });
    expect(within(dialog).getByLabelText('Price in UGX')).toHaveValue(10000);
    expect(within(dialog).getByText('30 days of access')).toBeInTheDocument();

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save the price' })); });
    expect(axiosInstance.post).toHaveBeenCalledWith('/api/feature/price/create', expect.objectContaining({
      feature_name: 'receipt_verification', prices: { UGX: 10000, USD: 3 }, duration_days: 30, default_currency: 'UGX',
    }));
  });

  it('a selected feature shows its price, sales and where customers pay', async () => {
    renderPage('/featuresManager?feature=qrexport');
    const panel = await screen.findByRole('complementary', { name: 'Details' });
    expect(await within(panel).findByText('Digital Trace › Export')).toBeInTheDocument();
    expect(within(panel).getByText('30 days of access', { exact: false })).toBeInTheDocument();
    expect(within(panel).getByText('kato')).toBeInTheDocument();     // latest payments, by account name
  });

  it('payments tab: a pending payment can be marked as paid', async () => {
    renderPage('/featuresManager?tab=payments&payment=2');
    const panel = await screen.findByRole('complementary', { name: 'Details' });
    await act(async () => { fireEvent.click(await within(panel).findByRole('button', { name: 'Mark as paid' })); });
    expect(axiosInstance.put).toHaveBeenCalledWith('/api/feature/access/2/edit', { payment_status: 'success' });
  });
});

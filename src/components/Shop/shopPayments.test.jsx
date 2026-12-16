import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import axiosInstance from '../../axiosInstance';
import ReceiptVerify from './ReceiptVerify';
import MyOrders from './MyOrders';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
// La modale de paiement est testée à part : on vérifie qu'elle s'ouvre, pour quoi et combien
vi.mock('../Payment/PaymentModal', () => ({
  default: ({ isOpen, title, prices }) => (isOpen ? <div role="dialog">{title} · {JSON.stringify(prices)}</div> : null),
}));

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

const at = (path, element, route) => render(
  <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>);

const SUMMARY = {
  valid: true, serial: 'WR-00012', status: 'issued', warehouse: 'Kampala Store', commodity: 'Coffee',
  eudr: { applies: true, status: 'compliant', farms_total: 2, farms_compliant: 2 },
  detail_prices: { UGX: 20000 }, detail_currency: 'UGX', detail_duration_days: 30,
};

describe('Receipt verification (2tume)', () => {
  it('free part says the receipt is genuine; the full detail is paid on the spot', async () => {
    axiosInstance.get.mockResolvedValue({ data: SUMMARY });
    at('/verify/wr-00012', <ReceiptVerify />, '/verify/:serial');
    expect(await screen.findByText('✓ Genuine receipt')).toBeInTheDocument();
    expect(screen.getByText('EUDR compliant')).toBeInTheDocument();
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/receipts/verify/WR-00012');

    fireEvent.click(screen.getByRole('button', { name: /See the full details · 20,000 UGX/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Receipt WR-00012 · full verification');
  });

  it('a paid key kept in this browser shows the detail directly', async () => {
    localStorage.setItem('nk_receipt_key_WR-00012', 'WRV-WR-00012-1');
    axiosInstance.get.mockImplementation(async (url) => (url.endsWith('/detail')
      ? { data: { ...SUMMARY, grade: 'AA', net_weight_kg: 1200, released_weight_kg: 0, remaining_weight_kg: 1200,
        depositor: 'Kato Coop', quality: [], farms: [] } }
      : { data: SUMMARY }));
    at('/verify/WR-00012', <ReceiptVerify />, '/verify/:serial');
    expect(await screen.findByText('AA')).toBeInTheDocument();
    expect(screen.getByText('Kato Coop')).toBeInTheDocument();
  });

  it('an unknown number is flagged', async () => {
    axiosInstance.get.mockRejectedValue({ response: { status: 404 } });
    at('/verify/WR-99999', <ReceiptVerify />, '/verify/:serial');
    expect(await screen.findByText(/No receipt with this number/)).toBeInTheDocument();
  });
});

describe('My orders', () => {
  it('an unpaid won lot can be paid from the list', async () => {
    localStorage.setItem('token', 'x');
    axiosInstance.get.mockResolvedValue({ data: [
      { id: 7, status: 'pending', total_amount: 450, currency: 'USD', date_created: '2026-12-10T10:00:00',
        items: [{ id: 1, product_name: 'Lot 3 · Bugisu AA', quantity: 90, unit: 'kg', unit_price: 5, auction_lot_id: 3 }] },
      { id: 6, status: 'paid', total_amount: 30, currency: 'USD', items: [] },
    ] });
    at('/shop/orders', <MyOrders />, '/shop/orders');
    expect(await screen.findByText('1 order is', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pay now · 450\.00 USD/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Order #7');
  });

  it('asks to sign in when logged out', () => {
    at('/shop/orders', <MyOrders />, '/shop/orders');
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(axiosInstance.get).not.toHaveBeenCalled();
  });
});

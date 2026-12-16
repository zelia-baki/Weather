import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import axiosInstance from '../../axiosInstance';
import MyPurchases from './MyPurchases';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn() } }));

const ROWS = [
  { id: 1, feature: 'reportcarbon', label: 'Carbon Report', status: 'success', active: true, usage_left: 2,
    expires: '2027-01-15T00:00:00', amount: 1000, currency: 'UGX', txn_id: 'P1', where: [{ label: 'Carbon report', path: '/reportcarbon' }] },
  { id: 2, feature: 'qrexport', label: 'Export stamps', status: 'success', active: false, usage_left: null,
    expires: '2026-11-01T00:00:00', txn_id: 'P2', where: [{ label: 'Digital Trace › Export', path: '/qrexport' }] },
];

describe('My purchases', () => {
  it('an open purchase can be opened again; an expired one can be bought again', async () => {
    axiosInstance.get.mockResolvedValue({ data: ROWS });
    render(<MemoryRouter><MyPurchases /></MemoryRouter>);
    const open = (await screen.findByText('Carbon Report')).closest('li');
    expect(within(open).getByText('Open')).toBeInTheDocument();
    expect(within(open).getByText('2')).toBeInTheDocument();
    expect(within(open).getByRole('link', { name: /Open · Carbon report/ })).toHaveAttribute('href', '/reportcarbon');
    const old = screen.getByText('Export stamps').closest('li');
    expect(within(old).getByText('Expired')).toBeInTheDocument();
    expect(within(old).getByRole('link', { name: /Buy again/ })).toHaveAttribute('href', '/qrexport');
  });
});

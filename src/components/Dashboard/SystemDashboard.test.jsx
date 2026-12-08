import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn() } }));
vi.mock('react-chartjs-2', () => ({ Line: () => <div data-testid="chart" /> }));
vi.mock('../mapbox/MapViewAll', () => ({ default: () => <div>MAP</div> }));
vi.mock('../Eudr/SoapResponseDisplay', () => ({ default: () => null }));
import axiosInstance from '../../axiosInstance';
import SystemDashboard, { humanize } from './SystemDashboard';

const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const BASE = {
  months,
  farms: { total: 53787, new_30d: 120, with_polygon: 53224, by_cooperative: [{ label: 'Cawodisa', count: 5206 }], by_district: [], by_gender: [], monthly: [0, 0, 0, 0, 53474, 0] },
  farm_data: { records: 48050, tilled_ha: 27728.6, expected_yield: 1, actual_yield: 1, by_crop: [{ label: 'Coffee Robusta', count: 39226 }] },
  eudr_farms: { reports: 39, compliance: { compliant: 17, likely_compliant: 12, not_compliant: 10, unknown: 0 } },
  forests: { total: 22, trees: 34, reports: 10, compliance: { compliant: 0, likely_compliant: 1, not_compliant: 9, unknown: 0 }, by_tree_type: [], tree_species: [], monthly: [0, 0, 0, 0, 0, 0] },
  qr: { total: 151, new_30d: 0, by_type: [], monthly: [0, 0, 5, 0, 0, 0] },
  dds: { total: 8, by_status: [{ label: 'AVAILABLE', count: 8 }], net_weight_kg: 19400, monthly: [0, 0, 0, 0, 0, 0] },
  certificates: { total: 7, by_type: [], avg_compliance: 3.2 }, warehouse: { receipts: 0, net_kg: 0, by_status: [] }, stores: { total: 3, certified: 1 },
  recent: { farms: [{ id: 'B0001', label: 'Isiah Namanya', date: '2026-11-17' }], dds: [{ id: 'x', label: 'WLO', status: 'AVAILABLE', date: '2026-10-28' }], qr: [], forests: [] },
};
const ADMIN = { ...BASE, scope: 'all', users: { total: 525, new_30d: 508, admins: 2, by_type: [{ label: 'farmer', count: 519 }] },
  reference: { cooperatives: 527, districts: 130, crops: 19, varieties: 0, grades: 15, hs_codes: 77 },
  payments: { paid: 95, pending: 41, revenue: [{ currency: 'UGX', amount: 33000 }], by_feature: [{ label: 'reporteudrguest', count: 35 }], by_method: [] },
  commerce: { orders: 0, orders_by_status: [], paid_revenue: [], auctions: [], subscriptions: [] } };

const renderAt = (data, path = '/userDash') => {
  axiosInstance.get.mockResolvedValue({ data });
  return render(<MemoryRouter initialEntries={[path]}><SystemDashboard /></MemoryRouter>);
};
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('System dashboard', () => {
  it('shows the key figures of the whole system in one call', async () => {
    renderAt(ADMIN);
    expect(await screen.findByText('53,787')).toBeInTheDocument();
    expect(screen.getAllByText('151').length).toBeGreaterThan(0);
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/dashboard/overview');
    expect(screen.getByText('Dashboard · whole system')).toBeInTheDocument();
    expect(screen.getAllByTestId('chart')).toHaveLength(4); // une courbe par indicateur
    expect(screen.getByRole('link', { name: 'Isiah Namanya' })).toHaveAttribute('href', '/farmmanager?farm=B0001');
  });

  it('switches section from the panel and shows the admin-only sections', async () => {
    renderAt(ADMIN);
    const nav = await screen.findByRole('navigation', { name: 'Sections' });
    expect(within(nav).getByRole('button', { name: /Farms & crops 54k/ })).toBeInTheDocument();
    fireEvent.click(within(nav).getByRole('button', { name: /Payments & sales/ }));
    expect(await screen.findByText('EUDR report (guest)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CSV/ })).toBeInTheDocument();
  });

  it('a non-admin account only sees its own data, without admin sections', async () => {
    renderAt({ ...BASE, scope: 'mine' });
    expect(await screen.findByText('Dashboard · your data')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(within(nav).queryByRole('button', { name: /Payments & sales/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /CSV/ })).not.toBeInTheDocument();
  });

  it('a section that failed on the server is flagged, the rest still shows', async () => {
    renderAt({ ...ADMIN, qr: { error: 'Unknown column' } }, '/userDash?view=trace');
    expect(await screen.findByText(/This part is unavailable right now: Unknown column/)).toBeInTheDocument();
  });

  it('labels technical feature names', () => {
    expect(humanize([{ label: 'mobile_money', count: 1 }, { label: 'some_thing', count: 2 }]).map((r) => r.label)).toEqual(['Mobile Money', 'some thing']);
  });
});

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: false })) } }));
// Outils lourds (cartes, rapports) : remplacés par un simple repère
vi.mock('../mapbox/MapView.jsx', () => ({ default: () => <div>MAP TOOL</div> }));
vi.mock('../mapbox/Mapbox.jsx', () => ({ default: () => <div>DRAW TOOL</div> }));
vi.mock('../mapbox/PolygonDrawer.jsx', () => ({ default: () => null }));
vi.mock('../gfw/FarmReport.jsx', () => ({ default: () => <div>EUDR TOOL</div> }));
vi.mock('../gfw/CarbonReport.jsx', () => ({ default: () => <div>CARBON TOOL</div> }));
vi.mock('../Farmergroup/FarmerGroup.jsx', () => ({ default: () => null }));
vi.mock('./farmViews', () => ({
  FarmsMapView: () => null, AllFarmDataView: () => null, CertificatesView: () => null,
  CERT_TYPES: [{ key: 'all' }],
}));
// Satellite index et Imagery : le même tableau de bord, seule la variante change
vi.mock('../Sentinel/SentinelDashboard.jsx', () => ({
  default: ({ entityId, stickyTop, variant = 'index' }) => (
    <div data-testid={variant === 'imagery' ? 'imagery' : 'sentinel'} data-sticky={stickyTop}>{variant} {entityId}</div>
  ),
}));

import axiosInstance from '../../axiosInstance';
import FarmManager from './FarmManager';

const FARM = { id: 'F1', name: 'Isiah Namanya', geolocation: '0.38, 33.34', subcounty: 'Abim' };

let location;
const Spy = () => { location = useLocation(); return null; };
const renderAt = (url) => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes><Route path="/farm" element={<><FarmManager /><Spy /></>} /></Routes>
  </MemoryRouter>,
);
const detailDialog = () => screen.queryByRole('dialog', { name: `${FARM.name} details` });

beforeEach(() => {
  // Téléphone en portrait
  window.innerWidth = 390;
  Element.prototype.scrollIntoView = vi.fn();
  axiosInstance.get.mockImplementation((url) => Promise.resolve({
    data: url.startsWith('/api/farm/?') ? { farms: [FARM], total_pages: 1, total_farms: 1 }
      : url === '/api/farm/F1' ? { data: FARM }
      : url === '/api/farmergroup/' ? []
      : url === '/api/district/' ? { districts: [] }
      : url === '/api/pays/' ? { pays: [] }
      : {},
  }));
});

describe('FarmManager on a phone (portrait)', () => {
  it('opens the farm details over the list', async () => {
    renderAt('/farm?farm=F1&tab=overview');
    expect(await screen.findByRole('dialog', { name: `${FARM.name} details` })).toBeInTheDocument();
  });

  it.each([
    ['farm-sentinel', 'sentinel'],
    ['farm-imagery', 'imagery'],
  ])('does not cover the %s tool with the details panel', async (view, testId) => {
    renderAt(`/farm?farm=F1&tab=satellite&view=${view}`);
    const tool = await screen.findByTestId(testId);
    expect(tool).toHaveTextContent('F1');
    expect(detailDialog()).toBeNull();
    // Barre d'indices collante : sous l'en-tête sur mobile, en haut de la colonne sur grand écran
    expect(tool).toHaveAttribute('data-sticky', 'top-16 lg:top-0');
    // L'outil est amené à l'écran (il est sous le panneau de gauche)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('« Farm details » goes back to the details panel, keeping the farm', async () => {
    renderAt('/farm?farm=F1&tab=satellite&view=farm-sentinel');
    await screen.findByTestId('sentinel');
    fireEvent.click(screen.getByRole('button', { name: /Farm details/ }));
    expect(await screen.findByRole('dialog', { name: `${FARM.name} details` })).toBeInTheDocument();
    expect(new URLSearchParams(location.search).get('farm')).toBe('F1');
    expect(screen.queryByTestId('sentinel')).toBeNull();
  });
});

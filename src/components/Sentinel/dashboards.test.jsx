import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('./config/chartSetup', () => ({}));
vi.mock('react-chartjs-2', () => ({
  Line: ({ data }) => (
    <div data-testid="line" data-labels={data.datasets.map(d => d.label).join(',')} />
  ),
  Bar: () => <div data-testid="bar" />,
}));
// Panneaux sans rapport avec l'indice actif, ou testés à part (panels.test.jsx)
vi.mock('./panels/SeasonalNdviRainfallPanel', () => ({
  default: ({ activeIndex }) => <div data-testid="seasonal">{activeIndex}</div>,
}));
vi.mock('./panels/SoilCarbonPanel', () => ({ default: () => null }));
vi.mock('./panels/CropPredictionPanel', () => ({ default: () => null }));
vi.mock('./panels/ForestAreaChangePanel', () => ({ default: () => null }));
vi.mock('./panels/TreeCO2Panel', () => ({ default: () => null }));

import axiosInstance from '../../axiosInstance';
import { META } from './constants';
import SentinelDashboard from './SentinelDashboard';

const tier = { label: 'Good', color: '#22c55e' };
const row = (date, base) => ({
  date, ...Object.fromEntries(Object.keys(META).map((k, i) => [k, { value: base + i / 100, tier }])),
});
const indexLtv = (factor) => ({
  factor, adjusted_yield_t_ha: factor * 2, estimated_crop_value_usd: 1000 * factor,
  ltv_ratio_pct: Math.round(factor * 100), insurance_premium_pct: 3, color: '#0284c7',
});
const SAT = {
  name: 'Farm F1', period: { from: '2021-12-01', to: '2026-11-30' },
  history: [row('2025-09-30', 0.4), row('2026-09-30', 0.5)],
  forecast: Object.fromEntries(Object.keys(META).map(k => [k, [{ quarter: '2027-Q1', value: 0.6, tier }]])),
  tiers_meta: {},
  ltv: {
    area_ha: 2, loan_amount_usd: 500, yield_t_per_ha: 1.5, price_per_t: 500,
    indices: { ndvi: indexLtv(0.81), ndmi: indexLtv(0.42) },
    regression: {},
  },
};
const CLASSIF = { image_base64: 'AAAA', period: {}, classes: [{ label: 'Healthy', color: '#0f0', area_km2: 1 }] };
const WEEKLY = { weeks: 13, history: [{ date: '2026-11-30', ...row('x', 0.3) }] };

beforeEach(() => {
  axiosInstance.get.mockImplementation((url) => Promise.resolve({
    data: url.includes('/classification/') ? CLASSIF
      : url.includes('/weekly-trend') ? WEEKLY
      : SAT,
  }));
});

// Valeur affichée dans la carte « Prod. Factor (…) » du panneau LTV
const ltvFactor = (label) => screen.getByText(label).parentElement;

const classifCalls = () => axiosInstance.get.mock.calls.map(c => c[0]).filter(u => u.includes('/classification/'));

describe('SentinelDashboard — everything follows the clicked index', () => {
  const renderDash = () => render(
    <MemoryRouter><SentinelDashboard entityType="farm" entityId="F1" /></MemoryRouter>,
  );

  it('opens on NDVI and loads a single classification map', async () => {
    renderDash();
    expect(await screen.findByRole('heading', { name: 'Vegetation Health' })).toBeInTheDocument();
    expect(ltvFactor('Prod. Factor (NDVI)')).toHaveTextContent('0.8100');
    await waitFor(() => expect(classifCalls()).toEqual(['/api/sentinel/farm/F1/classification/ndvi']));
  });

  it('clicking NDMI in the picker recalculates every panel on NDMI', async () => {
    renderDash();
    await screen.findByRole('heading', { name: 'Vegetation Health' });
    fireEvent.click(screen.getByRole('tab', { name: /NDMI/ }));

    // Courbe principale, LTV, rendement, panneau saisonnier, classification
    expect(screen.getByRole('heading', { name: 'Moisture Index' })).toBeInTheDocument();
    expect(ltvFactor('Prod. Factor (NDMI)')).toHaveTextContent('0.4200');
    expect(screen.getByTestId('seasonal')).toHaveTextContent('ndmi');
    expect(screen.getByText(/predictive modelling based on the/)).toHaveTextContent('NDMI');
    await waitFor(() => expect(classifCalls()).toContain('/api/sentinel/farm/F1/classification/ndmi'));

    // Gardé pour la prochaine visite (et pour Imagery)
    expect(localStorage.getItem('nk.sentinel.activeIndex')).toBe('ndmi');
  });

  it('a gauge, a card or a table column change the index too', async () => {
    renderDash();
    await screen.findByRole('heading', { name: 'Vegetation Health' });
    const gauges = screen.getByRole('region', { name: 'Index gauges' });

    fireEvent.click(within(gauges).getByRole('button', { name: /BSI/ }));
    expect(screen.getByRole('heading', { name: 'Bare Soil Index' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /EVI\s*Enhanced Vegetation/ }));
    expect(screen.getByRole('heading', { name: 'Enhanced Vegetation' })).toBeInTheDocument();

    // Tableau replié par défaut : on l'ouvre
    expect(screen.queryByRole('region', { name: '1-year forecast' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /1-Year Forecast — All Indices/ }));
    const forecastTable = screen.getByRole('region', { name: '1-year forecast' });
    fireEvent.click(within(forecastTable).getByRole('button', { name: 'NBR' }));
    expect(screen.getByRole('heading', { name: 'Burn Ratio' })).toBeInTheDocument();
    expect(within(forecastTable).getByRole('button', { name: 'NBR' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps the forecast and history tables rolled up until opened', async () => {
    renderDash();
    await screen.findByRole('heading', { name: 'Vegetation Health' });
    const forecastBtn = screen.getByRole('button', { name: /1-Year Forecast — All Indices/ });
    const historyBtn = screen.getByRole('button', { name: /Historical Data — 5 Years/ });
    expect(forecastBtn).toHaveAttribute('aria-expanded', 'false');
    expect(historyBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: '5-year history' })).toBeNull();
    fireEvent.click(historyBtn);
    expect(screen.getByRole('region', { name: '5-year history' })).toHaveTextContent('2026-09-30');
  });

  it('reopens on the index chosen last time', async () => {
    localStorage.setItem('nk.sentinel.activeIndex', 'savi');
    renderDash();
    expect(await screen.findByRole('heading', { name: 'Soil Adjusted Vegetation' })).toBeInTheDocument();
  });

  it('places the sticky bar under the app header, or at the top for guests', async () => {
    const { container, unmount } = renderDash();
    await screen.findByRole('heading', { name: 'Vegetation Health' });
    expect(container.querySelector('.sticky')).toHaveClass('top-16');
    unmount();

    axiosInstance.post.mockResolvedValue({ data: SAT });
    const guest = render(
      <MemoryRouter><SentinelDashboard mode="guest" geojson={{ type: 'Polygon' }} phone="256700000000" initialData={SAT} /></MemoryRouter>,
    );
    expect(guest.container.querySelector('.sticky')).toHaveClass('top-0');
  });
});

describe('Imagery (same dashboard, variant="imagery") — index picker drives every panel', () => {
  const renderImagery = () => render(
    <MemoryRouter><SentinelDashboard variant="imagery" entityType="farm" entityId="F1" /></MemoryRouter>,
  );

  it('has an index picker (it was stuck on NDVI before)', async () => {
    renderImagery();
    expect(await screen.findAllByRole('tab')).toHaveLength(Object.keys(META).length);
    expect(screen.getByRole('tab', { name: /NDVI/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('clicking NDMI moves LTV, yield, seasonal, weekly trend and classification to NDMI', async () => {
    renderImagery();
    await screen.findAllByRole('tab');
    fireEvent.click(screen.getByRole('tab', { name: /NDMI/ }));

    expect(ltvFactor('Prod. Factor (NDMI)')).toHaveTextContent('0.4200');
    expect(screen.getByTestId('seasonal')).toHaveTextContent('ndmi');
    expect(await screen.findByRole('heading', { name: /Weekly Trend — NDMI/ })).toBeInTheDocument();
    await waitFor(() => expect(classifCalls()).toContain('/api/sentinel/farm/F1/classification/ndmi'));
    // Carte de l'indice actif en tête de page
    expect(screen.getAllByText('Moisture Index').length).toBeGreaterThan(0);
  });

  it('shares the chosen index with Satellite index', async () => {
    localStorage.setItem('nk.sentinel.activeIndex', 'nbr');
    renderImagery();
    await screen.findAllByRole('tab');
    expect(screen.getByRole('tab', { name: /NBR/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('takes the sticky offset given by the page that embeds it', async () => {
    const { container } = render(
      <MemoryRouter><SentinelDashboard variant="imagery" entityType="farm" entityId="F1" stickyTop="top-16 lg:top-0" /></MemoryRouter>,
    );
    await screen.findAllByRole('tab');
    expect(container.querySelector('.sticky')).toHaveClass('top-16', 'lg:top-0');
  });
});

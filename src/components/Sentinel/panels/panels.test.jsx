import React from 'react';
import { render, screen, fireEvent, waitFor, renderHook, act } from '@testing-library/react';

vi.mock('../../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
// Graphiques : on garde seulement les séries envoyées, pour vérifier l'indice suivi
vi.mock('react-chartjs-2', () => ({
  Line: ({ data }) => (
    <div data-testid="line" data-labels={data.datasets.map(d => d.label).join(',')} />
  ),
  // Barres empilées de l'évolution : une série par zone, une valeur par année
  Bar: ({ data }) => (
    <div data-testid="bar" data-years={data.labels.join(',')}
      data-series={data.datasets.map(d => `${d.label}:${d.data.join('/')}`).join(';')} />
  ),
}));
vi.mock('recharts', () => {
  const Box = ({ children }) => <div>{children}</div>;
  const Nothing = () => null;
  return {
    ComposedChart: Box, ResponsiveContainer: Box,
    Line: ({ dataKey }) => <div data-testid="rline" data-key={dataKey} />,
    Bar: Nothing, XAxis: Nothing, YAxis: Nothing, CartesianGrid: Nothing, Tooltip: Nothing, Legend: Nothing,
  };
});

import axiosInstance from '../../../axiosInstance';
import { META } from '../constants';
import useActiveIndex from '../utils/useActiveIndex';
import IndexPicker from './IndexPicker';
import IndexGaugePanel from './IndexGaugePanel';
import WeeklyTrendPanel from './WeeklyTrendPanel';
import SeasonalNdviRainfallPanel from './SeasonalNdviRainfallPanel';
import ClassificationMapsPanel from './ClassificationMapsPanel';

const tier = { label: 'Good', color: '#22c55e' };
const row = (date, base) => ({
  date, ...Object.fromEntries(Object.keys(META).map((k, i) => [k, { value: base + i / 100, tier }])),
});
const DATA = { history: [row('2026-06-30', 0.4), row('2026-09-30', 0.5)] };

const CLASSIF = {
  image_base64: 'AAAA', period: { from: '2026-09-01', to: '2026-11-30' },
  classes: [
    { label: 'Healthy', color: '#16a34a', area_km2: 0.03 },
    { label: 'Needs attention', color: '#dc2626', area_km2: 0.01 },
  ],
};

describe('useActiveIndex', () => {
  it('starts on NDVI, remembers the choice and ignores unknown indices', () => {
    const { result } = renderHook(() => useActiveIndex());
    expect(result.current[0]).toBe('ndvi');
    act(() => result.current[1]('ndmi'));
    expect(result.current[0]).toBe('ndmi');
    expect(localStorage.getItem('nk.sentinel.activeIndex')).toBe('ndmi');
    act(() => result.current[1]('foo'));
    expect(result.current[0]).toBe('ndmi');
  });

  it('reopens on the index chosen last time (shared by Satellite index and Imagery)', () => {
    localStorage.setItem('nk.sentinel.activeIndex', 'bsi');
    const { result } = renderHook(() => useActiveIndex());
    expect(result.current[0]).toBe('bsi');
  });

  it('falls back to NDVI when the stored value is not an index', () => {
    localStorage.setItem('nk.sentinel.activeIndex', 'ndre');
    const { result } = renderHook(() => useActiveIndex());
    expect(result.current[0]).toBe('ndvi');
  });
});

describe('IndexPicker', () => {
  it('lists every index with its latest value and reports the click', () => {
    const onChange = vi.fn();
    render(<IndexPicker data={DATA} active="ndvi" onChange={onChange} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(Object.keys(META).length);
    expect(screen.getByRole('tab', { name: /NDVI/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /NDVI/ })).toHaveTextContent('0.500');
    fireEvent.click(screen.getByRole('tab', { name: /NDMI/ }));
    expect(onChange).toHaveBeenCalledWith('ndmi');
  });
});

describe('IndexGaugePanel', () => {
  it('marks the active gauge and selects an index on click', () => {
    const onSelect = vi.fn();
    render(<IndexGaugePanel data={DATA} activeIndex="evi" onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: /EVI/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /NDVI/ })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: /NBR/ }));
    expect(onSelect).toHaveBeenCalledWith('nbr');
  });

  it('stays read-only without onSelect', () => {
    render(<IndexGaugePanel data={DATA} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('WeeklyTrendPanel', () => {
  beforeEach(() => {
    axiosInstance.get.mockResolvedValue({
      data: {
        weeks: 13, weeks_with_data: 2, period: { from: '2026-09-01', to: '2026-11-30' },
        history: [
          { date: '2026-11-16', ndmi: { value: 0.2, tier } },
          { date: '2026-11-23', ndmi: { value: null } },
          { date: '2026-11-30', ndmi: { value: 0.25, tier } },
        ],
      },
    });
  });

  it('draws only the active index, with its latest reading and weekly change', async () => {
    render(<WeeklyTrendPanel entityId="F1" activeIndex="ndmi" />);
    await waitFor(() => expect(screen.getByTestId('line')).toHaveAttribute('data-labels', 'NDMI'));
    expect(screen.getByRole('heading', { name: /Weekly Trend — NDMI/ })).toBeInTheDocument();
    expect(screen.getByText('0.2500')).toBeInTheDocument();
    expect(screen.getByText(/▲ 0.0500/)).toBeInTheDocument();
    expect(screen.getByText(/1 of 13 weeks affected/)).toBeInTheDocument();
  });

  it('can compare every index, the active one drawn last (on top)', async () => {
    render(<WeeklyTrendPanel entityId="F1" activeIndex="ndmi" />);
    await screen.findByTestId('line');
    fireEvent.click(screen.getByRole('button', { name: 'Compare all' }));
    const labels = screen.getByTestId('line').getAttribute('data-labels').split(',');
    expect(labels).toHaveLength(Object.keys(META).length);
    expect(labels[labels.length - 1]).toBe('NDMI');
  });
});

describe('SeasonalNdviRainfallPanel', () => {
  beforeEach(() => {
    axiosInstance.get.mockResolvedValue({
      data: { period: { from: '2026-01-01', to: '2026-11-30' }, history: [{ date: '2026-10-01', ndvi: { value: 0.5 }, nbr: { value: 0.3 } }] },
    });
  });

  it('follows the dashboard index and sends a new choice back up', async () => {
    const onIndexChange = vi.fn();
    render(<SeasonalNdviRainfallPanel entityId="F1" activeIndex="nbr" onIndexChange={onIndexChange} />);
    expect(screen.getByRole('heading', { name: /Seasonal NBR vs Rainfall/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('rline')).toHaveAttribute('data-key', 'nbr'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Index' }), { target: { value: 'savi' } });
    expect(onIndexChange).toHaveBeenCalledWith('savi');
  });

  it('keeps its own choice when used alone', async () => {
    render(<SeasonalNdviRainfallPanel entityId="F1" />);
    await screen.findByTestId('rline');
    fireEvent.change(screen.getByRole('combobox', { name: 'Index' }), { target: { value: 'nbr' } });
    expect(screen.getByRole('heading', { name: /Seasonal NBR vs Rainfall/ })).toBeInTheDocument();
    expect(screen.getByTestId('rline')).toHaveAttribute('data-key', 'nbr');
  });
});

describe('ClassificationMapsPanel', () => {
  const YEARS = [2022, 2023, 2024, 2025, 2026];
  // Part de la zone « Healthy » selon l'année demandée (dernier mois : 75 %)
  const HEALTHY = { 2022: 40, 2023: 55, 2024: 60, 2025: 70, 2026: 80 };
  const classif = (year) => {
    const h = year ? HEALTHY[year] : 75;
    return {
      ...CLASSIF, year: year ?? null, years: YEARS,
      period: year ? { from: `${year}-09-01`, to: `${year}-11-30` } : CLASSIF.period,
      classes: [
        { label: 'Healthy', color: '#16a34a', area_km2: h / 100, pct: h },
        { label: 'Needs attention', color: '#dc2626', area_km2: (100 - h) / 100, pct: 100 - h },
      ],
    };
  };
  beforeEach(() => {
    axiosInstance.get.mockImplementation((_url, cfg) => Promise.resolve({ data: classif(cfg?.params?.year) }));
  });
  const calls = () => axiosInstance.get.mock.calls.map(([url, cfg]) => (cfg?.params?.year ? `${url}?year=${cfg.params.year}` : url));
  const mapBadge = () => screen.getByAltText(/classification map/).parentElement;

  it('loads only the latest map of the active index, with zone shares', async () => {
    render(<ClassificationMapsPanel entityId="F1" activeIndex="ndmi" onSelect={vi.fn()} />);
    expect(await screen.findByAltText('NDMI classification map')).toBeInTheDocument();
    expect(calls()).toEqual(['/api/sentinel/farm/F1/classification/ndmi']);
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.queryByTestId('bar')).toBeNull();
  });

  it('follows the active index and reuses maps already loaded', async () => {
    const { rerender } = render(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={vi.fn()} />);
    await screen.findByAltText('NDVI classification map');
    rerender(<ClassificationMapsPanel entityId="F1" activeIndex="evi" onSelect={vi.fn()} />);
    await screen.findByAltText('EVI classification map');
    rerender(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={vi.fn()} />);
    await screen.findByAltText('NDVI classification map');
    expect(calls()).toEqual([
      '/api/sentinel/farm/F1/classification/ndvi',
      '/api/sentinel/farm/F1/classification/evi',
    ]);
  });

  it('picking a year changes the map, loads the 5 years and charts their zone shares', async () => {
    render(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={vi.fn()} />);
    await screen.findByAltText('NDVI classification map');
    fireEvent.click(screen.getByRole('button', { name: '2023' }));

    await waitFor(() => expect(mapBadge()).toHaveTextContent('2023-09-01 → 2023-11-30'));
    expect(screen.getByRole('button', { name: '2023' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('55%')).toBeInTheDocument();
    // Écart avec la première année (2022 : 40 %)
    expect(screen.getByText('+15 pts')).toBeInTheDocument();
    expect(screen.getByText('-15 pts')).toBeInTheDocument();

    await waitFor(() => expect(calls()).toHaveLength(1 + YEARS.length));
    YEARS.forEach(y => expect(calls()).toContain(`/api/sentinel/farm/F1/classification/ndvi?year=${y}`));
    const bar = await screen.findByTestId('bar');
    expect(bar).toHaveAttribute('data-years', YEARS.join(','));
    expect(bar.getAttribute('data-series')).toContain('Healthy:40/55/60/70/80');
  });

  it('play walks through the years, one map after the other', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={vi.fn()} />);
      await screen.findByAltText('NDVI classification map');
      fireEvent.click(screen.getByRole('button', { name: /Play the 5-year evolution/ }));
      await waitFor(() => expect(mapBadge()).toHaveTextContent('2022-09-01'));
      for (const y of [2023, 2024, 2025, 2026]) {
        await act(async () => { vi.advanceTimersByTime(1700); });
        await waitFor(() => expect(mapBadge()).toHaveTextContent(`${y}-09-01`));
      }
      // Arrivé à la dernière année : la lecture s'arrête
      await waitFor(() => expect(screen.getByRole('button', { name: /Play the 5-year evolution/ })).toBeInTheDocument());
    } finally {
      vi.useRealTimers();
    }
  });

  it('changes the dashboard index from its chips, NDRE stays local', async () => {
    const onSelect = vi.fn();
    render(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={onSelect} />);
    await screen.findByAltText('NDVI classification map');
    fireEvent.click(screen.getByRole('button', { name: 'BSI' }));
    expect(onSelect).toHaveBeenCalledWith('bsi');
    fireEvent.click(screen.getByRole('button', { name: 'NDRE' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(await screen.findByAltText('NDRE classification map')).toBeInTheDocument();
  });

  it('sends the year in the body for guests', async () => {
    axiosInstance.post.mockImplementation((_url, body) => Promise.resolve({ data: classif(body.year) }));
    render(<ClassificationMapsPanel isGuest geojson={{ type: 'Polygon' }} phone="256700000000" activeIndex="ndvi" />);
    await screen.findByAltText('NDVI classification map');
    fireEvent.click(screen.getByRole('button', { name: '2025' }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith(
      '/api/sentinel/guest/classification/ndvi', { geojson: { type: 'Polygon' }, phone: '256700000000', year: 2025 }));
  });

  it('says when a season has no cloud-free image', async () => {
    axiosInstance.get.mockImplementation((_url, cfg) => Promise.resolve({
      data: cfg?.params?.year === 2024 ? { ...classif(2024), no_data: true } : classif(cfg?.params?.year),
    }));
    render(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={vi.fn()} />);
    await screen.findByAltText('NDVI classification map');
    fireEvent.click(screen.getByRole('button', { name: '2024' }));
    expect(await screen.findByText(/No cloud-free Sentinel-2 image for this season/)).toBeInTheDocument();
  });

  it('shows the error of the active index only', async () => {
    axiosInstance.get.mockRejectedValue({ response: { data: { error: 'No cloud-free image' } } });
    render(<ClassificationMapsPanel entityId="F1" activeIndex="ndvi" onSelect={vi.fn()} />);
    expect(await screen.findByText('No cloud-free image')).toBeInTheDocument();
  });
});

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('../../../axiosInstance', () => ({ default: { get: vi.fn() } }));
import axiosInstance from '../../../axiosInstance';
import ForestTreeCountPanel from './ForestTreeCountPanel';

const DATA = {
  area_ha: 10, registered_trees: 3, crowns_error: null,
  crowns: { low: 300, count: 1360, high: 1500, per_ha: 136, area_ha: 10, canopy_area_ha: 9, canopy_cover_pct: 90,
    mean_canopy_height_m: 21.4, min_height_m: 5, image_date: '2019-12-19', source: 'Canopy height map' },
  inventory: { plots: 2, trees_measured: 80, per_ha: 800, count: 8000 },
};

describe('ForestTreeCountPanel', () => {
  beforeEach(() => axiosInstance.get.mockReset());

  it('counts on demand and shows the three estimates', async () => {
    axiosInstance.get.mockResolvedValue({ data: DATA });
    render(<ForestTreeCountPanel entityId={7} />);
    expect(axiosInstance.get).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Count trees' }));
    expect(await screen.findByText('1,360')).toBeInTheDocument();
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/gfw/forest/7/tree-count');
    expect(screen.getByText('8,000')).toBeInTheDocument();
    expect(screen.getByText(/2019-12-19/)).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('dates from 2019');
    fireEvent.change(screen.getByLabelText('Between rows'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Between trees'), { target: { value: '3' } });
    expect(screen.getByText('11,111')).toBeInTheDocument(); // 10 ha entiers, pas la canopée
  });

  it('keeps the other figures when the map is unavailable', async () => {
    axiosInstance.get.mockResolvedValue({ data: { ...DATA, crowns: null, crowns_error: 'Map unavailable' } });
    render(<ForestTreeCountPanel entityId={7} />);
    fireEvent.click(screen.getByRole('button', { name: 'Count trees' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Map unavailable');
    expect(screen.getByText('8,000')).toBeInTheDocument();
  });
});

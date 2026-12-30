import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: true })) } }));
import axiosInstance from '../../axiosInstance';
import { FarmProperties } from './farmDetail';
import { waitFor, within } from '@testing-library/react';

const FARM = { id: 'B0001', name: 'Isiah Namanya', cin: 'CM123', phonenumber1: '256700000000', gender: 'male',
  subcounty: 'Abim', geolocation: '0.38, 33.34', farmergroup_id: 1, district_id: 2 };

beforeEach(() => {
  axiosInstance.get.mockImplementation((url) => Promise.resolve(
    url === '/api/crop/' ? { data: { crops: [{ id: 3, name: 'Coffee Arabica' }, { id: 4, name: 'Cocoa' }] } }
    : url === '/api/pays/' ? { data: { pays: [{ id: 1, nom_en_gb: 'Netherlands' }] } }
    // Le backend renvoie les dates au format HTTP (jsonify)
    : { data: { farmdata_list: [{ id: 9, crop_id: 3, season: 1, planting_date: 'Sun, 01 Mar 2026 00:00:00 GMT', tilled_land_size: 1.5 }] } }));
  axiosInstance.post.mockResolvedValue({ data: {} });
  axiosInstance.put.mockResolvedValue({ data: {} });
  axiosInstance.delete.mockResolvedValue({ data: {} });
});

const renderTab = (tab, onTab = vi.fn()) => render(
  <MemoryRouter>
    <FarmProperties farm={FARM} tab={tab} onTab={onTab} groupName="Buikwe Cocoa" districtName="Kampala" onExportPolygon={vi.fn()} />
  </MemoryRouter>,
);

describe('FarmProperties (farm detail on the right)', () => {
  it('shows the identity, contact and location on Overview', () => {
    renderTab('overview');
    expect(screen.getByText('CM123')).toBeInTheDocument();
    expect(screen.getByText('256700000000')).toBeInTheDocument();
    expect(screen.getByText('Buikwe Cocoa')).toBeInTheDocument();
    expect(screen.getByText('Abim · Kampala')).toBeInTheDocument();
  });

  it('loads the crop data of the farm (farmdata_list) on Data', async () => {
    renderTab('data');
    expect(await screen.findByText('Coffee Arabica')).toBeInTheDocument();
    expect(screen.getByText('Season 1')).toBeInTheDocument();
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/farmdata/', { params: { farm_id: 'B0001' } });
  });

  it('links the reports of this farm', () => {
    renderTab('reports');
    expect(screen.getByRole('link', { name: /EUDR report/ })).toHaveAttribute('href', '/reportfarmer');
    expect(screen.getByRole('link', { name: /Carbon report/ })).toHaveAttribute('href', '/reportcarbon');
  });

  it('changes tab on click and with the arrow keys', () => {
    const onTab = vi.fn();
    renderTab('overview', onTab);
    fireEvent.click(screen.getByRole('tab', { name: 'Map' }));
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Overview' }), { key: 'ArrowLeft' });
    expect(onTab.mock.calls.map((c) => c[0])).toEqual(['map', 'satellite']);
  });

  it('adds a crop record for this farm from the Data tab', async () => {
    renderTab('data');
    await screen.findByText('Coffee Arabica');
    fireEvent.click(screen.getByRole('button', { name: 'Add data' }));
    const form = screen.getByRole('button', { name: /^Add data$/ }).closest('form') || document.querySelector('form');
    fireEvent.change(within(form).getByLabelText('Crop *'), { target: { value: '4' } });
    fireEvent.change(within(form).getByLabelText('Planting date'), { target: { value: '2026-04-10' } });
    fireEvent.change(within(form).getByLabelText('Land size (ha)'), { target: { value: '2.5' } });
    fireEvent.submit(form);
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/farmdata/create',
      expect.objectContaining({ farm_id: 'B0001', crop_id: '4', planting_date: '2026-04-10', tilled_land_size: '2.5' })));
  });

  it('refuses a record without crop or with harvest before planting', async () => {
    renderTab('data');
    await screen.findByText('Coffee Arabica');
    fireEvent.click(screen.getByRole('button', { name: 'Add data' }));
    const form = document.querySelector('form');
    fireEvent.submit(form);
    expect(await screen.findByText('Choose the crop.')).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Crop *'), { target: { value: '3' } });
    fireEvent.change(within(form).getByLabelText('Planting date'), { target: { value: '2026-05-01' } });
    fireEvent.change(within(form).getByLabelText('Harvest date'), { target: { value: '2026-04-01' } });
    fireEvent.submit(form);
    expect(await screen.findByText('The harvest date is before the planting date.')).toBeInTheDocument();
    expect(axiosInstance.post).not.toHaveBeenCalled();
  });

  it('edits a record with the dates converted for the date fields', async () => {
    renderTab('data');
    await screen.findByText('Coffee Arabica');
    fireEvent.click(screen.getByRole('button', { name: 'Edit the Coffee Arabica record' }));
    const form = document.querySelector('form');
    expect(within(form).getByLabelText('Planting date')).toHaveValue('2026-03-01');
    fireEvent.change(within(form).getByLabelText('Actual yield'), { target: { value: '900' } });
    fireEvent.submit(form);
    await waitFor(() => expect(axiosInstance.put).toHaveBeenCalledWith('/api/farmdata/9/edit',
      expect.objectContaining({ farm_id: 'B0001', planting_date: '2026-03-01', actual_yield: '900' })));
  });

  it('estimates the coffee yield from the spacing and saves both', async () => {
    renderTab('data');
    await screen.findByText('Coffee Arabica');
    fireEvent.click(screen.getByRole('button', { name: 'Add data' }));
    const form = document.querySelector('form');
    const fill = (label, value) => fireEvent.change(within(form).getByLabelText(label), { target: { value } });
    fill('Crop *', '4');
    expect(within(form).queryByLabelText('Between rows (m)')).toBeNull(); // cacao : pas d'espacement café
    fill('Crop *', '3');
    fill('Land size (ha)', '1');
    fill('Between rows (m)', '300');
    fill('Between trees (m)', '2');
    fireEvent.submit(form);
    expect(await screen.findByText('Spacing must be between 0.5 and 10 metres.')).toBeInTheDocument();
    fill('Between rows (m)', '2.5');
    expect(within(form).getByText(/2,000 trees \(from land size at 2.5 × 2 m\)/)).toBeInTheDocument();
    fireEvent.click(within(form).getByRole('button', { name: 'Use 1,310 kg as expected yield' }));
    fireEvent.submit(form);
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/farmdata/create',
      expect.objectContaining({ row_spacing_m: '2.5', tree_spacing_m: '2', expected_yield: '1310' })));
  });

  it('says what is missing instead of "unspecified", and offers the GPS area', async () => {
    const base = axiosInstance.get.getMockImplementation();
    const ring = [[32, 0], [32.001, 0], [32.001, 0.001], [32, 0.001], [32, 0]];
    axiosInstance.get.mockImplementation((url) => (
      url === '/api/farm/B0001/export/polygon' ? Promise.resolve({ data: { geojson: { type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: [[ring]] } } } })
      : url === '/api/farmdata/' ? Promise.resolve({ data: { farmdata_list: [{ id: 9, crop_id: 3, season: 1, planting_date: null, tilled_land_size: 0, number_of_tree: 0, land_type: 'unspecified', destination_country: 'unspecified' }] } })
      : base(url)));
    renderTab('data');
    const box = await screen.findByRole('region', { name: 'Missing information for Coffee Arabica' });
    expect(box).toHaveTextContent('The yield cannot be estimated');
    expect(box).toHaveTextContent('Land size or number of trees.');
    expect(box).toHaveTextContent('Planting date');
    expect(box).toHaveTextContent('Destination country.');
    expect(screen.queryByText(/unspecified/)).toBeNull();
    fireEvent.click(await within(box).findByRole('button', { name: /Use the GPS boundary: 1\.2\d ha/ }));
    const form = document.querySelector('form');
    expect(within(form).getByLabelText('Land size (ha)').value).toMatch(/^1\.2\d$/);
    expect(within(form).getByLabelText('Land type')).toHaveValue('');
    expect(axiosInstance.put).not.toHaveBeenCalled(); // rien n'est enregistré sans validation
  });

  it('deletes a record after confirmation', async () => {
    renderTab('data');
    await screen.findByText('Coffee Arabica');
    fireEvent.click(screen.getByRole('button', { name: 'Delete the Coffee Arabica record' }));
    await waitFor(() => expect(axiosInstance.delete).toHaveBeenCalledWith('/api/farmdata/9/delete'));
  });

  it('opens the map, report and satellite tools in the middle of the Farms page', () => {
    const onOpenTool = vi.fn();
    const { rerender } = render(
      <MemoryRouter><FarmProperties farm={FARM} tab="map" onTab={vi.fn()} onOpenTool={onOpenTool} onExportPolygon={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Open on the map/ }));
    fireEvent.click(screen.getByRole('button', { name: /Draw or edit the polygon/ }));
    rerender(<MemoryRouter><FarmProperties farm={FARM} tab="reports" onTab={vi.fn()} onOpenTool={onOpenTool} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /EUDR report/ }));
    rerender(<MemoryRouter><FarmProperties farm={FARM} tab="satellite" onTab={vi.fn()} onOpenTool={onOpenTool} /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Imagery/ }));
    expect(onOpenTool.mock.calls.map((c) => c[0])).toEqual(['farm-map', 'farm-draw', 'farm-eudr', 'farm-imagery']);
  });
});

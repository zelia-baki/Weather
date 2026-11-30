import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { fakeToken } from '../../test/setup';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: true })) } }));

import axiosInstance from '../../axiosInstance';
import CropManager from './CropManager';

const CROPS = [
  { id: 1, name: 'Coffee Arabica', weight: 1, category_id: 1 },
  { id: 2, name: 'Coffee Robusta', weight: 1, category_id: 1 },
];
const GRADES = [
  { id: 1, crop_id: 1, grade_value: 'Bugisu AA', sort_order: 1 },
  { id: 2, crop_id: 2, grade_value: 'Screen 18', sort_order: 1 },
];

const api = (url) => {
  if (url === '/api/crop/') return { data: { crops: CROPS } };
  if (url === '/api/producecategory/') return { data: { categories: [{ id: 1, name: 'Coffee' }] } };
  if (url.startsWith('/api/grade/?crop_id=')) {
    const id = Number(url.split('=')[1]);
    return { data: { grades: GRADES.filter((g) => g.crop_id === id) } };
  }
  if (url === '/api/grade/') return { data: { grades: GRADES } };
  if (url.startsWith('/api/crop-variety/')) return { data: { varieties: [] } };
  if (url.startsWith('/api/kc/')) return { data: { coefficients: [] } };
  if (url.startsWith('/api/irrigation/')) return { data: { irrigation: [] } };
  if (url.startsWith('/api/hscode/')) return { data: { hscodes: [] } };
  return { data: {} };
};

const Where = () => { const l = useLocation(); return <output data-testid="url">{l.search}</output>; };
const renderPage = (search) => render(
  <MemoryRouter initialEntries={[`/cropmanage${search}`]}>
    <Routes><Route path="/cropmanage" element={<><CropManager /><Where /></>} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  localStorage.setItem('token', fakeToken({ id: 1, is_admin: true }));
  localStorage.setItem('nk_crop_view', 'grid');
  axiosInstance.get.mockImplementation((url) => Promise.resolve(api(url)));
  window.innerWidth = 1600;                                  // grand écran : détail fixe à droite
});

const details = () => screen.getByRole('complementary', { name: 'Crop details' });

describe('CropManager', () => {
  it('selects a crop by clicking its card and keeps the open tab', async () => {
    renderPage('?crop=1&tab=grades');
    expect(await within(details()).findByText('Bugisu AA')).toBeInTheDocument();

    // Clic sur la carte (pas sur un bouton précis)
    fireEvent.click(screen.getByRole('button', { name: 'Coffee Robusta' }).closest('li'));

    await waitFor(() => expect(screen.getByTestId('url').textContent).toContain('crop=2'));
    expect(screen.getByTestId('url').textContent).toContain('tab=grades');
    expect(await within(details()).findByText('Screen 18')).toBeInTheDocument();
  });

  it('collapses the detail column to icons and reopens it on a tab', async () => {
    renderPage('?crop=2&tab=varieties');
    await within(details()).findByText('Coffee Robusta');
    fireEvent.click(within(details()).getByRole('button', { name: 'Hide details' }));

    const rail = screen.getByRole('complementary', { name: 'Crop details (collapsed)' });
    fireEvent.click(within(rail).getByRole('button', { name: /^Grades of Coffee Robusta/ }));

    await waitFor(() => expect(screen.getByTestId('url').textContent).toContain('tab=grades'));
    expect(await within(details()).findByText('Screen 18')).toBeInTheDocument();
  });

  it('shows the all-crops grade list in the middle from Crop tools', async () => {
    renderPage('?crop=1&tab=varieties');
    await screen.findByRole('button', { name: 'Coffee Robusta' });
    // La section « Crop tools » est pliée par défaut : on la déplie, puis on choisit Grades
    fireEvent.click(screen.getByRole('button', { name: /^Crop tools/ }));
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Crop tools' })).getByRole('button', { name: /^Grades/ }));
    await waitFor(() => expect(screen.getByTestId('url').textContent).toContain('view=grades'));
    const middle = screen.getByRole('region', { name: 'Crops' });
    expect(await within(middle).findByText('Screen 18')).toBeInTheDocument();
    expect(within(middle).getByText('Bugisu AA')).toBeInTheDocument();
  });
});

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { fakeToken } from '../../test/setup';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: true })) } }));

import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import { VarietiesView, GradesView, HSCodesView } from './cropViews';

const crops = [{ id: 1, name: 'Coffee Arabica' }, { id: 2, name: 'Coffee Robusta' }];
const cropName = (id) => crops.find((c) => c.id === Number(id))?.name;
const VARIETIES = [
  { id: 10, crop_id: 1, crop_name: 'Coffee Arabica', name: 'SL28', description: 'Kenyan', is_active: true },
  { id: 11, crop_id: 2, crop_name: 'Coffee Robusta', name: 'Clone 1', description: '', is_active: false },
];

const asAdmin = () => localStorage.setItem('token', fakeToken({ id: 1, is_admin: true }));

describe('VarietiesView (middle list)', () => {
  beforeEach(() => {
    axiosInstance.get.mockResolvedValue({ data: { varieties: VARIETIES } });
    axiosInstance.post.mockResolvedValue({ data: {} });
  });

  it('lists every variety with its crop and status', async () => {
    asAdmin();
    render(<VarietiesView crops={crops} cropName={cropName} onOpen={vi.fn()} />);
    expect(await screen.findByText('SL28')).toBeInTheDocument();
    expect(screen.getByText('Clone 1')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('filters with the search box', async () => {
    asAdmin();
    render(<VarietiesView crops={crops} cropName={cropName} onOpen={vi.fn()} />);
    await screen.findByText('SL28');
    fireEvent.change(screen.getByLabelText('Search a variety or crop…'), { target: { value: 'robusta' } });
    expect(screen.queryByText('SL28')).not.toBeInTheDocument();
    expect(screen.getByText('Clone 1')).toBeInTheDocument();
  });

  it('opens the crop on the right when a row is clicked', async () => {
    asAdmin();
    const onOpen = vi.fn();
    render(<VarietiesView crops={crops} cropName={cropName} onOpen={onOpen} />);
    fireEvent.click(await screen.findByText('SL28'));
    expect(onOpen).toHaveBeenCalledWith(1, 'varieties');
  });

  it('adds a variety to the selected crop with the "New variety" button', async () => {
    asAdmin();
    const onChanged = vi.fn();
    render(<VarietiesView crops={crops} cropName={cropName} onOpen={vi.fn()} onChanged={onChanged} defaultCropId={2} />);
    await screen.findByText('SL28');
    fireEvent.click(screen.getByRole('button', { name: 'New variety' }));
    expect(screen.getByLabelText('Crop *')).toHaveValue('2');            // culture sélectionnée à droite
    fireEvent.change(screen.getByLabelText('Variety name *'), { target: { value: '  Clone 2 ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add variety' }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/crop-variety/create',
      { crop_id: 2, name: 'Clone 2', description: '' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('does not send a variety without a name', async () => {
    asAdmin();
    render(<VarietiesView crops={crops} cropName={cropName} onOpen={vi.fn()} defaultCropId={1} />);
    await screen.findByText('SL28');
    fireEvent.click(screen.getByRole('button', { name: 'New variety' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add variety' }));
    await waitFor(() => expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({ title: 'Enter the variety name' })));
    expect(axiosInstance.post).not.toHaveBeenCalled();
  });

  it('hides add and delete from non-admins', async () => {
    localStorage.setItem('token', fakeToken({ id: 2, is_admin: false }));
    render(<VarietiesView crops={crops} cropName={cropName} onOpen={vi.fn()} />);
    await screen.findByText('SL28');
    expect(screen.queryByRole('button', { name: 'New variety' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete variety/ })).not.toBeInTheDocument();
  });
});

describe('GradesView (middle list)', () => {
  it('sends the variety and the next priority when adding a grade', async () => {
    asAdmin();
    axiosInstance.get.mockImplementation((url) => Promise.resolve(
      url.startsWith('/api/grade/')
        ? { data: { grades: [{ id: 1, crop_id: 1, grade_value: 'AA', sort_order: 3, variety_name: null }] } }
        : { data: { varieties: [VARIETIES[0]] } }));
    axiosInstance.post.mockResolvedValue({ data: {} });
    render(<GradesView crops={crops} cropName={cropName} onOpen={vi.fn()} defaultCropId={1} />);
    await screen.findByText('AA');
    fireEvent.click(screen.getByRole('button', { name: 'New grade' }));
    await screen.findByRole('option', { name: 'SL28' });
    fireEvent.change(screen.getByLabelText('Grade *'), { target: { value: 'AB' } });
    fireEvent.change(screen.getByLabelText('Variety'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add grade' }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/grade/create',
      { crop_id: 1, grade_value: 'AB', variety_id: '10', description: '', sort_order: 4 }));
  });
});

describe('HSCodesView (catalogue)', () => {
  it('creates a code with a commodity chosen by button', async () => {
    asAdmin();
    axiosInstance.get.mockResolvedValue({ data: { hscodes: [] } });
    axiosInstance.post.mockResolvedValue({ data: { id: 5 } });
    render(<HSCodesView crops={crops} cropName={cropName} onOpen={vi.fn()} />);
    await screen.findByText('No HS codes');
    fireEvent.click(screen.getByRole('button', { name: 'New HS code' }));
    fireEvent.change(screen.getByLabelText('HS code'), { target: { value: '0901' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Coffee' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Coffee' }).at(-1));   // puce de la commodité (formulaire)
    fireEvent.click(screen.getByRole('button', { name: 'Create HS code' }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/hscode/create',
      { code: '0901', description: 'Coffee', eudr_commodity: 'Coffee', is_ex_code: false }));
  });
});

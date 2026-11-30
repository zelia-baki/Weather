import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: false })) } }));
import axiosInstance from '../../axiosInstance';
import FarmerGroupManager from './FarmerGroup';

const GROUPS = [{ id: 7, name: 'Buikwe Cocoa', description: 'Cocoa growers' }, { id: 8, name: 'Abim Coffee' }];

beforeEach(() => {
  vi.clearAllMocks();
  axiosInstance.get.mockResolvedValue({ data: GROUPS });
});

const renderIt = (props) => render(<MemoryRouter><FarmerGroupManager {...props} /></MemoryRouter>);

describe('FarmerGroupManager', () => {
  it('keeps its page title when used as a page', async () => {
    renderIt();
    expect(await screen.findAllByText('Buikwe Cocoa')).not.toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Cooperatives' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Farms/ })).not.toBeInTheDocument();
  });

  it('embedded in Farm Manager: no page title, a Farms button and a refresh after load', async () => {
    const onOpenGroup = vi.fn();
    const onChanged = vi.fn();
    renderIt({ embedded: true, onOpenGroup, onChanged });
    await screen.findAllByText('Buikwe Cocoa');
    expect(screen.queryByRole('heading', { name: 'Cooperatives' })).not.toBeInTheDocument();
    expect(screen.getByText('2 cooperatives (farmer groups)')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^Farms/ })[0]);
    expect(onOpenGroup).toHaveBeenCalledWith(GROUPS[0]);
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });
});

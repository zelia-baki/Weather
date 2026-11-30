import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { fakeToken } from '../../test/setup';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: false })) } }));
vi.mock('../Payment/SendPaymentModal', () => ({ SendPaymentModal: () => null }));
vi.mock('./SoapResponseDisplay', () => ({ default: ({ data }) => <pre>{JSON.stringify(data)}</pre> }));
vi.mock('../common/FarmSelect', () => ({ default: () => <input aria-label="farm search" />, farmLabel: (f) => f.name }));
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import EUDRManager from './EUDRSubmitForm';

const HISTORY = [{
  id: 1, internal_reference_number: 'AGY-7', dds_identifier: 'dds-777', status: 'AVAILABLE', hs_heading: '090111',
  description_of_goods: 'Coffee', net_weight: 1000, reference_number: '26UGREF', verification_code: 'CODE1',
  activity_type: 'IMPORT', country_of_activity: 'NL', producers_json: JSON.stringify([{ country: 'UG', name: 'Coop' }]),
  created_at: '2026-11-30T10:00:00',
}];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem('token', fakeToken({ id: 1, is_admin: true }));
  axiosInstance.get.mockImplementation((url) => Promise.resolve({ data:
    url === '/api/eudr/' ? { statements: HISTORY }
    : url === '/api/eudr/config' ? { activityTypes: ['IMPORT'], internalReferenceMaxLength: 50 }
    : url === '/api/hscode/' ? { hscodes: [{ id: 1, code: '0901', description: 'Coffee', traces_valid: false, subheadings: [{ code: '090111', description: 'Not roasted' }] }] }
    : url === '/api/pays/' ? { pays: [{ id: 1, alpha2: 'UG', nom_en_gb: 'Uganda' }] }
    : url.startsWith('/api/eudr/info/by-dds-id/') ? { status: 'AVAILABLE' }
    : [] }));
  axiosInstance.post.mockResolvedValue({ data: { valid: true, errors: [] } });
  axiosInstance.delete.mockResolvedValue({ data: { status: 200 } });
});

const renderAt = (path = '/EUDRSubmission') => render(<MemoryRouter initialEntries={[path]}><EUDRManager /></MemoryRouter>);

describe('DDS page', () => {
  it('opens on a 4-step new statement with every TRACES tool in the panel', async () => {
    renderAt();
    expect(screen.getByRole('heading', { name: 'New due diligence statement' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Due diligence' });
    ['New statement', 'My statements', 'Search TRACES', 'Verify a statement', 'TRACES connection']
      .forEach((n) => expect(within(nav).getByRole('button', { name: new RegExp(n) })).toBeInTheDocument());
    expect(await within(nav).findByText('1')).toBeInTheDocument(); // nombre de DDS dans l'historique
  });

  it('blocks Next until the statement step is filled', async () => {
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByText('Internal reference is required.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Internal reference/), { target: { value: 'AGY-1' } });
    fireEvent.change(screen.getByLabelText(/Activity type/), { target: { value: 'IMPORT' } });
    fireEvent.change(screen.getByLabelText(/Country of activity/), { target: { value: 'NL' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(await screen.findByRole('heading', { name: 'Goods' })).toBeInTheDocument();
  });

  it('history: checks a statement in TRACES, and asks before retracting', async () => {
    renderAt('/EUDRSubmission?view=history');
    expect(await screen.findByText('AGY-7')).toBeInTheDocument();
    expect(screen.getByText(/26UGREF · CODE1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Check in TRACES/ }));
    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith('/api/eudr/info/by-dds-id/dds-777'));
    fireEvent.click(screen.getByRole('button', { name: /Actions for AGY-7/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Retract from TRACES/ }));
    await waitFor(() => expect(Swal.fire).toHaveBeenCalled());
    expect(axiosInstance.delete).not.toHaveBeenCalled(); // refusé dans la confirmation
  });

  it('history: Amend reloads the statement in amend mode', async () => {
    renderAt('/EUDRSubmission?view=history');
    fireEvent.click(await screen.findByRole('button', { name: /^Amend$/ }));
    expect(await screen.findByRole('heading', { name: 'Amend a statement' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Internal reference/)).toHaveValue('AGY-7');
    expect(screen.getAllByText('dds-777').length).toBeGreaterThan(0);
  });

  it('search TRACES by DDS identifier shows the response on the right', async () => {
    renderAt('/EUDRSubmission?view=lookup');
    fireEvent.change(screen.getByLabelText('DDS identifier'), { target: { value: 'dds-abc' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Search TRACES/ }).at(-1));
    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith('/api/eudr/info/by-dds-id/dds-abc'));
    expect(await screen.findByText('TRACES response')).toBeInTheDocument();
  });

  it('hides the TRACES connection tool from non-admins', () => {
    localStorage.setItem('token', fakeToken({ id: 2, is_admin: false }));
    renderAt();
    expect(screen.queryByRole('button', { name: /TRACES connection/ })).not.toBeInTheDocument();
  });
});

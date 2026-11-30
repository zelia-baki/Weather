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

  it('search TRACES: recognises a DDS identifier and shows the result in the middle', async () => {
    renderAt('/EUDRSubmission?view=lookup');
    const box = screen.getByRole('textbox', { name: /Internal reference/ });
    fireEvent.change(box, { target: { value: '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d' } });
    expect(screen.getByText('Recognised as a DDS identifier.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /DDS identifier/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('button', { name: /^Search$/ }));
    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith('/api/eudr/info/by-dds-id/3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d'));
    expect(await screen.findByText('1 statement in TRACES')).toBeInTheDocument();
  });

  it('search TRACES: never sends a malformed DDS identifier (TRACES UuidType error)', async () => {
    renderAt('/EUDRSubmission?view=lookup');
    fireEvent.click(screen.getByRole('radio', { name: /DDS identifier/ }));
    fireEvent.change(screen.getByRole('textbox', { name: /DDS identifier/ }), { target: { value: 'test' } });
    // le texte « test » n'est pas un UUID : la recherche repasse en référence interne
    fireEvent.click(screen.getByRole('radio', { name: /DDS identifier/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Search$/ }));
    expect(screen.getByText(/A DDS identifier has 36 characters/)).toBeInTheDocument();
    expect(axiosInstance.get).not.toHaveBeenCalledWith(expect.stringContaining('/by-dds-id/test'));
  });

  it('the right panel fills the search and the verification with your statements', async () => {
    renderAt('/EUDRSubmission?view=lookup');
    fireEvent.click(await screen.findByRole('button', { name: /By reference/ }));
    await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith('/api/eudr/info/by-internal-ref/AGY-7'));
    expect(screen.getByText(/Where to find what to type/)).toBeInTheDocument();
  });

  it('verify: the right panel explains where the codes are and fills them', async () => {
    renderAt('/EUDRSubmission?view=verify');
    expect(screen.getByText(/Where to find these codes/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /Use 26UGREF · CODE1/ }));
    expect(screen.getByLabelText(/Reference number/)).toHaveValue('26UGREF');
    expect(screen.getByLabelText(/Verification code/)).toHaveValue('CODE1');
  });

  it('new statement: help for the current step on the right', () => {
    renderAt();
    expect(screen.getByText('What TRACES needs')).toBeInTheDocument();
  });

  it('hides the TRACES connection tool from non-admins', () => {
    localStorage.setItem('token', fakeToken({ id: 2, is_admin: false }));
    renderAt();
    expect(screen.queryByRole('button', { name: /TRACES connection/ })).not.toBeInTheDocument();
  });
});

describe('DDS history details on the right', () => {
  it('clicking a statement shows its codes, goods and producers without leaving the page', async () => {
    localStorage.setItem('token', fakeToken({ id: 1, is_admin: true }));
    render(<MemoryRouter initialEntries={['/EUDRSubmission?view=history']}><EUDRManager /></MemoryRouter>);
    expect(await screen.findByText(/Click a statement to see everything/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('listitem', { name: /AGY-7 — show details/ }));
    expect(screen.getByRole('button', { name: /Codes for your buyer/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copy Reference number 26UGREF/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Producers/ })).toHaveTextContent('1');
    expect(screen.getByText('Coop')).toBeInTheDocument();
  });
});

describe('TRACES connection', () => {
  it('explains when TRACES returns no operator instead of showing dashes only', async () => {
    localStorage.setItem('token', fakeToken({ id: 1, is_admin: true }));
    axiosInstance.get.mockImplementation((url) => Promise.resolve({ data: url === '/api/eudr/identity-check'
      ? { sent_in_envelope: { endpoint: 'https://eudr.webcloud.ec.europa.eu/x' }, match: { name_matches: null, identifiers: { eori: null } } }
      : url === '/api/eudr/' ? { statements: [] } : [] }));
    render(<MemoryRouter initialEntries={['/EUDRSubmission?view=connection']}><EUDRManager /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Check connection/ }));
    expect(await screen.findByText(/TRACES did not return the operator/)).toBeInTheDocument();
    expect(screen.getByText(/Production TRACES/)).toBeInTheDocument();
  });
});

describe('DDS submission', () => {
  it('asks first, submits once, then locks the button (no double submission)', async () => {
    localStorage.setItem('token', fakeToken({ id: 1, is_admin: true }));
    Swal.fire.mockResolvedValueOnce({ isConfirmed: true });
    axiosInstance.post.mockImplementation((url) => Promise.resolve({ data: url === '/api/eudr/submit' ? { status: 200, ddsIdentifier: 'b7476d95-0b22-4bf4-868c-2ef20113db53' } : { valid: true, errors: [] } }));
    render(<MemoryRouter initialEntries={['/EUDRSubmission']}><EUDRManager /></MemoryRouter>);
    const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill(/Internal reference/, 'AGY-1'); fill(/Activity type/, 'IMPORT'); fill(/Country of activity/, 'NL');
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fill(/Description of goods/, 'Coffee');
    await screen.findByRole('option', { name: /0901 — Coffee/ });
    fill(/HS heading/, '0901'); fill(/Net weight/, '1000');
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await screen.findByRole('option', { name: 'Uganda' });
    fill(/Producer country/, 'UG');
    fireEvent.click(screen.getByRole('radio', { name: /One producer \+ GeoJSON/ }));
    fill(/Producer name/, 'Coop');
    fireEvent.change(screen.getByLabelText(/Plots \(GeoJSON\)/), { target: { value: '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Polygon","coordinates":[]}}]}' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Submit to TRACES/ }));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/eudr/submit', expect.objectContaining({
      statement: expect.objectContaining({ internalReferenceNumber: 'AGY-1', hsHeading: '090111' }) })));
    expect(Swal.fire).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Submitted to TRACES\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Submit to TRACES/ })).not.toBeInTheDocument();
  });
});

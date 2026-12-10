import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { fakeToken } from '../../test/setup';

vi.mock('../../axiosInstance', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({ isConfirmed: true })) } }));

import axiosInstance from '../../axiosInstance';
import UserManagement from './UserManagement';

const USERS = [
  { id: 1, username: 'alice', email: 'alice@coop.ug', user_type: 'farmer', is_admin: false, has_access_wbii: false, permissions: { store: true }, company_name: 'Bulkwe Cocoa', phonenumber: '256700000001' },
  { id: 2, username: 'bob', email: 'bob@nkusu.com', user_type: 'admin', is_admin: true, has_access_wbii: true, permissions: {}, phonenumber: '256700000002' },
];

const Where = () => { const l = useLocation(); return <output data-testid="url">{l.search}</output>; };
const renderPage = (search = '') => render(
  <MemoryRouter initialEntries={[`/usermanager${search}`]}>
    <Routes><Route path="/usermanager" element={<><UserManagement /><Where /></>} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('token', fakeToken({ id: 9, is_admin: true }));
  vi.clearAllMocks();
  axiosInstance.get.mockResolvedValue({ data: USERS.map((u) => ({ ...u, permissions: { ...u.permissions } })) });
  axiosInstance.patch.mockResolvedValue({ data: {} });
  axiosInstance.post.mockResolvedValue({ data: {} });
  axiosInstance.put.mockResolvedValue({ data: {} });
  axiosInstance.delete.mockResolvedValue({ data: {} });
});

describe('Users — same workspace as Farms', () => {
  it('opens the clicked user on the right with their details and access', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'alice' }));
    expect(screen.getByTestId('url').textContent).toBe('?user=1');
    const panel = screen.getByRole('complementary', { name: 'User details' });
    expect(within(panel).getByText('alice@coop.ug')).toBeInTheDocument();
    expect(within(panel).getByText('Bulkwe Cocoa')).toBeInTheDocument();
    expect(within(panel).getByRole('switch', { name: /^Store \/ Products for alice/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('switches a module on from the detail and saves it right away', async () => {
    renderPage('?user=1');
    const panel = await screen.findByRole('complementary', { name: 'User details' });
    const sw = within(panel).getByRole('switch', { name: /Farmer Group for alice/ });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    await waitFor(() => expect(axiosInstance.patch).toHaveBeenCalledWith('/api/users/1/update-permissions',
      { permissions: expect.objectContaining({ farmergroup: true, store: true }) }));
    await waitFor(() => expect(within(panel).getByRole('switch', { name: /Farmer Group for alice/ })).toHaveAttribute('aria-checked', 'true'));
  });

  it('filters by account type and by access', async () => {
    renderPage();
    await screen.findByRole('button', { name: 'alice' });
    fireEvent.click(screen.getByRole('button', { name: /^Administrators/ }));
    expect(screen.queryByRole('button', { name: 'alice' })).toBeNull();
    expect(screen.getByRole('button', { name: /^bob/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    fireEvent.click(screen.getByRole('button', { name: /^Farmer\s*1$/ }));
    expect(screen.getByRole('button', { name: 'alice' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^bob/ })).toBeNull();
  });

  it('checks the create form before sending it', async () => {
    renderPage();
    await screen.findByRole('button', { name: 'alice' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Create user' })[0]);
    const dialog = screen.getByRole('dialog', { name: 'Create user' });
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Create user' }).at(-1));
    expect(await within(dialog).findByText('Enter a username.')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose an account type.')).toBeInTheDocument();
    expect(axiosInstance.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Username/), { target: { value: 'carol' } });
    fireEvent.change(within(dialog).getByLabelText(/Email/), { target: { value: 'carol@coop.ug' } });
    fireEvent.change(within(dialog).getByLabelText(/^Password/), { target: { value: 'secret12' } });
    fireEvent.change(within(dialog).getByLabelText(/Phone/), { target: { value: '256700000003' } });
    fireEvent.change(within(dialog).getByLabelText(/Account type/), { target: { value: 'farmer' } });
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Create user' }).at(-1));
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith('/api/users/create',
      expect.objectContaining({ username: 'carol', email: 'carol@coop.ug', user_type: 'farmer' })));
  });

  it('pages the list and opens the page of a user given in the link', async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, username: `user${i + 1}`, email: `u${i + 1}@x.ug`, user_type: 'farmer', permissions: {} }));
    axiosInstance.get.mockResolvedValue({ data: many });
    localStorage.setItem('nk_user_per_page', '12');
    renderPage('?user=27');
    expect(await screen.findByRole('button', { name: 'user27' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'user1' })).toBeNull();
    expect(screen.getByText(/25.*30.*of.*30|25–30/)).toBeInTheDocument();
  });

  it('shows the actions of an enabled module and turns one off', async () => {
    axiosInstance.get.mockResolvedValue({ data: [{ id: 5, username: 'dds', email: 'd@x.ug', user_type: 'farmer', permissions: { eudr_dds: true } }] });
    renderPage('?user=5');
    const panel = await screen.findByRole('complementary', { name: 'User details' });
    const amend = within(panel).getByRole('switch', { name: /EUDR DDS Submission: Amend statements for dds/ });
    expect(amend).toHaveAttribute('aria-checked', 'true');           // not set yet = allowed
    fireEvent.click(amend);
    await waitFor(() => expect(axiosInstance.patch).toHaveBeenCalledWith('/api/users/5/update-permissions',
      { permissions: expect.objectContaining({ eudr_dds: true, 'eudr_dds.amend': false }) }));
    expect(within(panel).getByText('3 of 4 actions allowed')).toBeInTheDocument();
    // module off: its actions are not listed
    expect(within(panel).queryByRole('switch', { name: /Produce stamps/ })).toBeNull();
  });
});

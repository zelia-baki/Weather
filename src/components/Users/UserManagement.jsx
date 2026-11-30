import React, { useState, useEffect } from 'react';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import { PERMISSIONS_CONFIG, DEFAULT_PERMISSIONS } from './permissionsConfig';
import { Users as UsersIcon, UserPlus, Search, ShieldCheck, Pencil, Trash2, BarChart3, X } from 'lucide-react';
import { PageHeader, Button, RowActions, EmptyState } from '../ui/nk';

// ─── Toggle switch ────────────────────────────────────────────────────────────
const Toggle = ({ checked, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent
      transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-green-400
      ${checked ? 'bg-green-500' : 'bg-gray-300'}`}
  >
    <span
      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200
        ${checked ? 'translate-x-4' : 'translate-x-0'}`}
    />
  </button>
);

// ─── Quick permissions management modal ──────────────────────────────────────
const PermissionsModal = ({ user, onClose, onToggle }) => {
  if (!user) return null;
  const perms = user.permissions || {};
  const enabledCount = PERMISSIONS_CONFIG.filter((p) => perms[p.key]).length;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-[60] bg-black bg-opacity-60"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-[360px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-green-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-800">
              Permissions — <span className="text-green-700">{user.username}</span>
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {enabledCount} module{enabledCount !== 1 ? 's' : ''} enabled
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 transition"
          >
            ×
          </button>
        </div>

        {/* Permission list */}
        <div className="p-4 space-y-2">
          {PERMISSIONS_CONFIG.map(({ key, label, Icon, description }) => {
            const enabled = !!perms[key];
            return (
              <div
                key={key}
                className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
                  enabled ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-lg ${enabled ? 'bg-green-100 text-green-600' : 'bg-gray-200 text-gray-400'}`}>
                    <Icon size={15} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{label}</p>
                    <p className="text-xs text-gray-400">{description}</p>
                  </div>
                </div>
                <Toggle checked={enabled} onToggle={() => onToggle(user, key)} />
              </div>
            );
          })}
        </div>

        <div className="px-4 pb-4">
          <button
            onClick={onClose}
            className="w-full py-2 rounded-xl bg-gray-100 text-gray-600 text-sm font-medium hover:bg-gray-200 transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// UserManagement
// ═════════════════════════════════════════════════════════════════════════════
const UserManagement = () => {
  const [userQuery, setUserQuery] = useState('');
  const [users, setUsers]         = useState([]);
  const [userForm, setUserForm]   = useState({
    username: '', email: '', password: '', phonenumber: '',
    company_name: '', user_type: '', is_admin: false,
    has_access_wbii: false, permissions: { ...DEFAULT_PERMISSIONS },
  });
  const [editing, setEditing]         = useState(false);
  const [editingId, setEditingId]     = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [permTarget, setPermTarget]   = useState(null);

  // ─── Fetch ────────────────────────────────────────────────────────────────
  const fetchUsers = async () => {
    try {
      const { data } = await axiosInstance.get('/api/users/');
      setUsers(data);
    } catch (err) {
      console.error('Fetch users error:', err);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  // ─── Handlers ─────────────────────────────────────────────────────────────
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setUserForm((prev) => ({ ...prev, [name]: value }));
  };

  const handlePermissionToggle = (key) => {
    setUserForm((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, [key]: !prev.permissions[key] },
    }));
  };

  const setAllPermissions = (value) => {
    setUserForm((prev) => ({
      ...prev,
      permissions: Object.fromEntries(PERMISSIONS_CONFIG.map((p) => [p.key, value])),
    }));
  };

  // ─── Submit ───────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await axiosInstance.put(`/api/users/${editingId}/edit`, userForm);
      } else {
        await axiosInstance.post('/api/users/create', userForm);
      }
      resetForm();
      Swal.fire({
        title: 'Success!',
        text: editing ? 'User updated successfully!' : 'User created successfully!',
        icon: 'success',
        confirmButtonText: 'OK',
      });
      fetchUsers();
    } catch (err) {
      console.error('Submit error:', err);
      Swal.fire({ title: 'Error', text: 'Something went wrong.', icon: 'error' });
    }
  };

  // ─── Delete ───────────────────────────────────────────────────────────────
  const handleDelete = async (userId) => {
    const result = await Swal.fire({
      title: 'Are you sure?', text: 'This action cannot be undone!',
      icon: 'warning', showCancelButton: true,
      confirmButtonText: 'Delete', cancelButtonText: 'Cancel',
    });
    if (result.isConfirmed) {
      try {
        await axiosInstance.delete(`/api/users/${userId}/delete`);
        setUsers((prev) => prev.filter((u) => u.id !== userId));
        Swal.fire({ title: 'Deleted!', icon: 'success' });
      } catch (err) { console.error(err); }
    }
  };

  // ─── Edit ─────────────────────────────────────────────────────────────────
  const handleEditClick = (user) => {
    setEditing(true);
    setEditingId(user.id);
    setUserForm({
      username:        user.username,
      email:           user.email,
      password:        '',
      phonenumber:     user.phonenumber    || '',
      company_name:    user.company_name   || '',
      user_type:       user.user_type,
      is_admin:        user.is_admin,
      has_access_wbii: user.has_access_wbii || false,
      permissions:     { ...DEFAULT_PERMISSIONS, ...(user.permissions || {}) },
    });
    setIsModalOpen(true);
  };

  // ─── Quick WBII toggle ────────────────────────────────────────────────────
  const handleToggleWbii = async (user) => {
    const newValue = !user.has_access_wbii;
    try {
      await axiosInstance.put(`/api/users/${user.id}/edit`, { ...user, has_access_wbii: newValue });
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, has_access_wbii: newValue } : u));
      Swal.fire({
        toast: true, position: 'top-end', icon: 'success',
        title: newValue ? `WBII enabled for ${user.username}` : `WBII disabled for ${user.username}`,
        showConfirmButton: false, timer: 2500, timerProgressBar: true,
      });
    } catch (err) {
      Swal.fire({ title: 'Error', text: 'Could not update WBII access.', icon: 'error' });
    }
  };

  // ─── Quick permission toggle ──────────────────────────────────────────────
  const handleQuickPermToggle = async (user, key) => {
    const current  = user.permissions || {};
    const newPerms = { ...DEFAULT_PERMISSIONS, ...current, [key]: !current[key] };
    try {
      await axiosInstance.patch(`/api/users/${user.id}/update-permissions`, { permissions: newPerms });
      const updatedUser = { ...user, permissions: newPerms };
      setUsers((prev) => prev.map((u) => u.id === user.id ? updatedUser : u));
      setPermTarget(updatedUser);

      // ── Force admin token refresh so it sees the up-to-date DB state ───────
      // The target user will get a fresh token on their next navigation
      axiosInstance.post('/api/token/refresh').then(({ data }) => {
        if (data.token) localStorage.setItem('token', data.token);
      }).catch(() => {});

    } catch (err) {
      Swal.fire({ title: 'Error', text: 'Could not update permissions.', icon: 'error' });
    }
  };

  // ─── Reset form ───────────────────────────────────────────────────────────
  const resetForm = () => {
    setEditing(false);
    setEditingId(null);
    setUserForm({
      username: '', email: '', password: '', phonenumber: '',
      company_name: '', user_type: '', is_admin: false,
      has_access_wbii: false, permissions: { ...DEFAULT_PERMISSIONS },
    });
    setIsModalOpen(false);
  };

  const countEnabled = (user) =>
    PERMISSIONS_CONFIG.filter((p) => (user.permissions || {})[p.key]).length;

  // ─── Render ───────────────────────────────────────────────────────────────
  const q = userQuery.trim().toLowerCase();
  const shownUsers = users.filter(Boolean).filter((u) => !q ||
    [u.username, u.email, u.user_type, u.company_name].some((v) => String(v || '').toLowerCase().includes(q)));

  return (
    <div>
      <PageHeader icon={UsersIcon} title="Users"
        subtitle={`${users.filter(Boolean).length} accounts · permissions and module access`}
        actions={<Button icon={UserPlus} onClick={() => setIsModalOpen(true)}>Create user</Button>} />

      <div className="relative mb-4 max-w-md">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <label htmlFor="user-search" className="sr-only">Search users</label>
        <input id="user-search" type="search" value={userQuery} onChange={(e) => setUserQuery(e.target.value)}
          placeholder="Search by name, email or type…"
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15" />
        {userQuery && (
          <button type="button" aria-label="Clear search" onClick={() => setUserQuery('')}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* ── Create / Edit modal ─────────────────────────────────────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white p-6 rounded-xl shadow-2xl w-[500px] max-h-[92vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-5 text-gray-800">
              {editing ? 'Edit User' : 'Create User'}
            </h3>

            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <input type="text" name="username" placeholder="Username"
                  value={userForm.username} onChange={handleInputChange}
                  className="border border-gray-300 p-2 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400 col-span-2" required />
                <input type="email" name="email" placeholder="Email"
                  value={userForm.email} onChange={handleInputChange}
                  className="border border-gray-300 p-2 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400 col-span-2" required />
                <input type="password" name="password"
                  placeholder={editing ? 'New password (leave blank to keep)' : 'Password'}
                  value={userForm.password} onChange={handleInputChange}
                  className="border border-gray-300 p-2 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400"
                  required={!editing} />
                <input type="text" name="phonenumber" placeholder="Phone Number"
                  value={userForm.phonenumber} onChange={handleInputChange}
                  className="border border-gray-300 p-2 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400" required />
                <input type="text" name="company_name" placeholder="Company Name"
                  value={userForm.company_name} onChange={handleInputChange}
                  className="border border-gray-300 p-2 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400 col-span-2" />
                <select name="user_type" value={userForm.user_type} onChange={handleInputChange}
                  className="border border-gray-300 p-2 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-blue-400 col-span-2" required>
                  <option value="">Select User Type</option>
                  <option value="farmer">Farmer</option>
                  <option value="forest">Forest</option>
                  <option value="weather">Weather</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {/* is_admin */}
              <label className="flex items-center mb-3 gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={userForm.is_admin}
                  onChange={(e) => setUserForm((p) => ({ ...p, is_admin: e.target.checked }))}
                  className="w-4 h-4 accent-blue-600" />
                <span className="text-sm font-medium text-gray-700">Administrator</span>
              </label>

              {/* WBII */}
              <label className="flex items-center mb-4 gap-2 p-3 bg-purple-50 border border-purple-200 rounded-xl cursor-pointer hover:bg-purple-100 transition select-none">
                <input type="checkbox" checked={userForm.has_access_wbii}
                  onChange={(e) => setUserForm((p) => ({ ...p, has_access_wbii: e.target.checked }))}
                  className="w-4 h-4 accent-purple-600" />
                <span className="text-sm font-semibold text-purple-800">WBII Module Access</span>
              </label>

              {/* ── Module Permissions ──────────────────────────────────────── */}
              <div className="mb-5">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-gray-700">Module Permissions</h4>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setAllPermissions(true)}
                      className="text-xs text-green-600 hover:text-green-800 hover:underline font-medium">
                      Enable all
                    </button>
                    <span className="text-gray-300">|</span>
                    <button type="button" onClick={() => setAllPermissions(false)}
                      className="text-xs text-red-500 hover:text-red-700 hover:underline font-medium">
                      Disable all
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                  {PERMISSIONS_CONFIG.map(({ key, label, Icon, description }) => (
                    <div key={key}
                      className={`flex items-center justify-between p-2.5 rounded-lg border transition-colors select-none ${
                        userForm.permissions[key] ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`flex items-center justify-center w-8 h-8 rounded-lg ${
                          userForm.permissions[key] ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
                        }`}>
                          <Icon size={15} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">{label}</p>
                          <p className="text-xs text-gray-400">{description}</p>
                        </div>
                      </div>
                      <Toggle checked={userForm.permissions[key]} onToggle={() => handlePermissionToggle(key)} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={resetForm}
                  className="bg-gray-200 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-300 transition text-sm font-medium">
                  {editing ? 'Cancel' : 'Close'}
                </button>
                <button type="submit"
                  className="bg-emerald-700 text-white py-2 px-5 rounded-xl hover:bg-emerald-800 transition text-sm font-semibold">
                  {editing ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Quick Permissions Modal ─────────────────────────────────────────── */}
      <PermissionsModal
        user={permTarget}
        onClose={() => setPermTarget(null)}
        onToggle={handleQuickPermToggle}
      />

      {/* ── User list ───────────────────────────────────────────────────────── */}
      {shownUsers.length === 0 ? (
        <EmptyState icon={UsersIcon} title={q ? 'No user matches your search' : 'No users yet'}
          text={q ? 'Try another name, email or account type.' : 'Create the first account to get started.'} />
      ) : (
      <ul className="space-y-2.5">
        {shownUsers.map((user) => {
          const enabled = countEnabled(user);
          return (
            <li key={user.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-emerald-200 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold uppercase text-emerald-800 ring-1 ring-inset ring-emerald-100">
                    {(user.username || user.email || '?')[0]}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-bold text-slate-900">{user.username}</p>
                      {user.is_admin && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                          <ShieldCheck aria-hidden="true" className="h-3 w-3" /> Admin
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">{user.user_type}</span>
                    </div>
                    <p className="truncate text-sm text-slate-600">{user.email}</p>
                    {user.company_name && <p className="mt-0.5 text-xs text-slate-500">{user.company_name}</p>}

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {user.has_access_wbii && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800 ring-1 ring-inset ring-violet-200">
                          <BarChart3 aria-hidden="true" className="h-3 w-3" /> WBII
                        </span>
                      )}
                      {PERMISSIONS_CONFIG.map(({ key, label, Icon }) =>
                        (user.permissions || {})[key] ? (
                          <span key={key} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
                            <Icon size={11} aria-hidden="true" /> {label}
                          </span>
                        ) : null
                      )}
                      {enabled === 0 && !user.has_access_wbii && (
                        <span className="text-xs text-slate-500">No modules enabled</span>
                      )}
                    </div>
                  </div>
                </div>

                <RowActions
                  label={`More actions for ${user.username}`}
                  primary={[{ icon: ShieldCheck, label: enabled ? `Permissions (${enabled})` : 'Permissions', onClick: () => setPermTarget(user) }]}
                  menu={[
                    { icon: BarChart3, label: user.has_access_wbii ? 'Turn WBII off' : 'Turn WBII on', onClick: () => handleToggleWbii(user) },
                    { icon: Pencil, label: 'Edit user', onClick: () => handleEditClick(user) },
                    { icon: Trash2, label: 'Delete user', danger: true, onClick: () => handleDelete(user.id) },
                  ]} />
              </div>
            </li>
          );
        })}
      </ul>
      )}
    </div>
  );
};

export default UserManagement;
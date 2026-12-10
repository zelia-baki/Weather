import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { canDo } from '../Users/permissionsConfig';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import { jwtDecode } from 'jwt-decode';
import {
  Users, Plus, Edit2, Trash2, Search, X, AlertTriangle,
  Loader2, Check, ChevronLeft, ChevronRight, Lightbulb, UserCog, Tractor, Sprout,
} from 'lucide-react';
import { PageHeader, Button, RowActions, Pagination, SearchField, EmptyState, formatNumber } from '../ui/nk';

const EMPTY_FORM = { name: '', description: '' };

const getIsAdmin = () => {
  try {
    const token = localStorage.getItem('token');
    return token ? Boolean(jwtDecode(token)?.sub?.is_admin) : false;
  } catch { return false; }
};

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const inputCls = (err) =>
  `w-full border rounded-xl px-3.5 py-2.5 text-sm transition-all outline-none
   bg-white text-gray-800 placeholder-gray-400
   focus:ring-2 focus:border-transparent
   ${err ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-400 hover:border-gray-300'}`;

const Field = ({ label, required, error, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1">
      {label}{required && <span className="text-red-400">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-500 flex items-center gap-1"><AlertTriangle size={11}/>{error}</p>}
  </div>
);

/**
 * Coopératives (farmer groups).
 * embedded    : affiché au milieu de la page Farms (en-tête compact, sans titre de page)
 * onOpenGroup : (group) => void — bouton « Farms » qui ouvre les fermes de la coopérative
 * onChanged   : appelé après une création / modification / suppression (rafraîchir les filtres)
 */
const FarmerGroupManager = ({ embedded = false, onOpenGroup, onChanged } = {}) => {
  const [groups,      setGroups]      = useState([]);
  const [formData,    setFormData]    = useState(EMPTY_FORM);
  const [formErrors,  setFormErrors]  = useState({});
  const [editingId,   setEditingId]   = useState(null);
  const [drawerOpen,  setDrawerOpen]  = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [search,      setSearch]      = useState('');
  const [globalError, setGlobalError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage,     setPerPage]     = useState(25);
  const [loading,     setLoading]     = useState(true);

  const changedRef = React.useRef(onChanged);
  changedRef.current = onChanged;
  const fetchGroups = useCallback(async () => {
    try {
      const r = await axiosInstance.get('/api/farmergroup/');
      setGroups(r.data ?? []);
      changedRef.current?.();
    } catch { setGlobalError('Error fetching farmer groups.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchGroups(); }, [fetchGroups]);

  const validate = () => {
    const e = {};
    if (!formData.name.trim())        e.name        = 'Group name is required';
    if (!formData.description.trim()) e.description = 'Description is required';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setSubmitting(true);
    try {
      if (editingId) await axiosInstance.put(`/api/farmergroup/${editingId}`, formData);
      else           await axiosInstance.post('/api/farmergroup/create', formData);
      await fetchGroups();
      closeDrawer();
      Swal.fire({ icon: 'success', title: editingId ? 'Group updated!' : 'Group created!',
        text: `"${formData.name}" saved.`, timer: 2000, showConfirmButton: false,
        customClass: { popup: 'rounded-2xl' } });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.message || err.message || 'Could not save.',
        customClass: { popup: 'rounded-2xl' } });
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id, name) => {
    const r = await Swal.fire({ title: `Delete "${name}"?`,
      text: 'Farms linked to this group will lose their group assignment.',
      icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444',
      confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' } });
    if (!r.isConfirmed) return;
    try {
      await axiosInstance.delete(`/api/farmergroup/${id}`);
      setGroups(g => g.filter(x => x.id !== id));
    } catch { setGlobalError('Error deleting group.'); }
  };

  // ── Admin : rattacher la coopérative (et ses fermes) à un autre compte ──
  const isAdmin = useMemo(getIsAdmin, []);
  // Droits détaillés du module (réglés dans Users) ; le serveur les vérifie aussi
  const allow = useMemo(() => ({
    create: canDo('farmergroup.create'), edit: canDo('farmergroup.edit'),
    delete: canDo('farmergroup.delete'), assign: isAdmin && canDo('farmergroup.assign'),
  }), [isAdmin]);
  const [users, setUsers] = useState(null);

  const handleAssign = async (fg) => {
    let list = users;
    if (!list) {
      try {
        const r = await axiosInstance.get('/api/users/');
        list = (r.data ?? []).slice().sort((a, b) => a.username.localeCompare(b.username));
        setUsers(list);
      } catch { setGlobalError('Error loading accounts.'); return; }
    }
    const options = list.map(u =>
      `<option value="${escapeHtml(u.username)}">${escapeHtml(u.company_name || u.email)}</option>`).join('');
    const r = await Swal.fire({
      title: `Assign "${escapeHtml(fg.name)}"`,
      html: `<p style="font-size:14px;color:#6b7280;margin-bottom:12px">
               The cooperative and its ${fg.farm_count ?? 0} farm(s) will move to the chosen account.
               Current account: <b>${escapeHtml(fg.owner_username || 'none')}</b></p>
             <input id="assign-user" list="assign-users" class="swal2-input" style="width:85%"
                    placeholder="Type a username…" autocomplete="off">
             <datalist id="assign-users">${options}</datalist>`,
      showCancelButton: true, confirmButtonText: 'Assign', confirmButtonColor: '#059669',
      customClass: { popup: 'rounded-2xl' },
      preConfirm: () => {
        const name = document.getElementById('assign-user').value.trim();
        const user = list.find(u => u.username === name);
        if (!user) { Swal.showValidationMessage('Choose an account from the list'); return false; }
        return user;
      },
    });
    if (!r.isConfirmed) return;
    try {
      const res = await axiosInstance.put(`/api/farmergroup/${fg.id}/assign`, { user_id: r.value.id });
      setGroups(gs => gs.map(g => (g.id === fg.id ? { ...g, ...res.data.farmer_group } : g)));
      Swal.fire({ icon: 'success', title: 'Assigned', text: res.data.msg, timer: 2500,
        showConfirmButton: false, customClass: { popup: 'rounded-2xl' } });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.msg || 'Could not assign.',
        customClass: { popup: 'rounded-2xl' } });
    }
  };

  const openCreate  = () => { setFormData(EMPTY_FORM); setEditingId(null); setFormErrors({}); setDrawerOpen(true); };
  const openEdit    = (fg) => { setFormData({ name: fg.name ?? '', description: fg.description ?? '' }); setEditingId(fg.id); setFormErrors({}); setDrawerOpen(true); };
  const closeDrawer = () => { setDrawerOpen(false); setFormData(EMPTY_FORM); setEditingId(null); setFormErrors({}); };

  // Filtered + paginated (client-side — groups are few)
  const filtered   = groups.filter(fg =>
    fg.name?.toLowerCase().includes(search.toLowerCase()) ||
    fg.description?.toLowerCase().includes(search.toLowerCase()) ||
    fg.owner_username?.toLowerCase().includes(search.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated  = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  const handleSearchChange = (e) => { setSearch(e.target.value); setCurrentPage(1); };

  const groupMenu = (fg) => [
    ...(allow.edit ? [{ icon: Edit2, label: 'Edit cooperative', onClick: () => openEdit(fg) }] : []),
    ...(allow.delete ? [{ icon: Trash2, label: 'Delete cooperative', danger: true, onClick: () => handleDelete(fg.id, fg.name) }] : []),
  ];

  return (
    <div className="light-panel">
      {embedded ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">
            {search
              ? `${formatNumber(filtered.length)} result${filtered.length !== 1 ? 's' : ''} for "${search}"`
              : `${formatNumber(groups.length)} cooperatives (farmer groups)`}
          </p>
          {allow.create && <Button icon={Plus} onClick={openCreate}>New cooperative</Button>}
        </div>
      ) : (
        <PageHeader icon={Users} eyebrow="Farm" title="Cooperatives"
          subtitle={search
            ? `${formatNumber(filtered.length)} result${filtered.length !== 1 ? 's' : ''} for "${search}"`
            : `${formatNumber(groups.length)} farmer groups registered`}
          actions={allow.create && <Button icon={Plus} onClick={openCreate}>New cooperative</Button>} />
      )}

      <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SearchField id="group-search" value={search} onChange={handleSearchChange}
          onClear={() => { setSearch(''); setCurrentPage(1); }} label="Search cooperatives"
          placeholder={isAdmin ? 'Search by name, description or account…' : 'Search by name or description…'} />
      </div>

      {globalError && (
        <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle aria-hidden="true" size={15}/> {globalError}
          <button type="button" aria-label="Dismiss" onClick={() => setGlobalError('')} className="ml-auto rounded p-1 text-red-500 hover:text-red-700"><X size={15}/></button>
        </div>
      )}

      {loading ? (
        <div aria-busy="true" className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
          <Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700"/> Loading cooperatives…
        </div>
      ) : paginated.length === 0 ? (
        <EmptyState icon={Users}
          title={search ? 'No cooperative matches your search' : 'No cooperatives yet'}
          text={search ? 'Try another name or account.' : 'Create your first cooperative, then assign farms to it.'}
          action={search ? <Button variant="secondary" onClick={() => { setSearch(''); setCurrentPage(1); }}>Clear search</Button>
                         : allow.create ? <Button icon={Plus} onClick={openCreate}>New cooperative</Button> : null} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="nk-table hidden md:table">
            <thead>
              <tr>
                <th scope="col">Cooperative</th>
                {isAdmin && <th scope="col" className="text-right">Farms</th>}
                {isAdmin && <th scope="col">Account</th>}
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((fg) => (
                <tr key={fg.id}>
                  <td>
                    <div className="flex items-start gap-3">
                      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold uppercase text-emerald-800 ring-1 ring-inset ring-emerald-100">
                        {fg.name?.[0] || 'G'}
                      </span>
                      <div className="min-w-0 max-w-xl">
                        <p className="font-semibold text-slate-900">{fg.name}</p>
                        {fg.description && <p className="line-clamp-1 text-xs text-slate-500">{fg.description}</p>}
                      </div>
                    </div>
                  </td>
                  {isAdmin && <td className="text-right font-semibold tabular-nums text-slate-900">{formatNumber(fg.farm_count ?? 0)}</td>}
                  {isAdmin && (
                    <td>{fg.owner_username
                      ? <span className="inline-flex items-center gap-1.5 text-slate-700"><UserCog aria-hidden="true" size={13} className="text-slate-400"/>{fg.owner_username}</span>
                      : <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">No account</span>}
                    </td>
                  )}
                  <td className="text-right">
                    <RowActions label={`More actions for ${fg.name}`}
                      primary={[
                        ...(onOpenGroup ? [{ icon: Sprout, label: 'Farms', onClick: () => onOpenGroup(fg) }] : []),
                        ...(allow.assign ? [{ icon: UserCog, label: 'Assign', onClick: () => handleAssign(fg) }] : []),
                      ]}
                      menu={groupMenu(fg)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-slate-100 md:hidden">
            {paginated.map((fg) => (
              <li key={fg.id} className="p-4">
                <p className="font-semibold text-slate-900">{fg.name}</p>
                {fg.description && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{fg.description}</p>}
                {isAdmin && (
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><Tractor aria-hidden="true" size={12}/> {formatNumber(fg.farm_count ?? 0)} farms</span>
                    <span className="inline-flex items-center gap-1"><UserCog aria-hidden="true" size={12}/> {fg.owner_username || 'no account'}</span>
                  </p>
                )}
                <div className="mt-3">
                  <RowActions label={`More actions for ${fg.name}`}
                    primary={[
                      ...(onOpenGroup ? [{ icon: Sprout, label: 'Farms', onClick: () => onOpenGroup(fg) }] : []),
                      ...(allow.assign ? [{ icon: UserCog, label: 'Assign', onClick: () => handleAssign(fg) }] : []),
                    ]}
                    menu={groupMenu(fg)} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Pagination page={currentPage} totalPages={totalPages} total={filtered.length} perPage={perPage}
        onPage={(p) => { setCurrentPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        onPerPage={(n) => { setPerPage(n); setCurrentPage(1); }} noun="cooperatives" />

      {/* Drawer backdrop */}
      {drawerOpen && <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm" onClick={closeDrawer}/>}

      {/* Drawer */}
      <div className={`fixed top-0 right-0 h-full z-50 w-full max-w-md bg-white shadow-2xl
                       flex flex-col transition-transform duration-300 ease-out light-panel
                       ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              {editingId ? <Edit2 size={18} className="text-yellow-500"/> : <Plus size={18} className="text-emerald-600"/>}
              {editingId ? 'Edit Cooperative' : 'New Cooperative'}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {editingId ? 'Update the cooperative details' : 'Fill in the details to create a new cooperative'}
            </p>
          </div>
          <button onClick={closeDrawer} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18}/>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          <Field label="Group Name" required error={formErrors.name}>
            <input type="text" placeholder="e.g. Abim North Cocoa Cooperative"
              value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
              className={inputCls(formErrors.name)}/>
          </Field>
          <Field label="Description" required error={formErrors.description}>
            <textarea placeholder="Brief description of this cooperative group…"
              value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}
              rows={4} className={inputCls(formErrors.description) + ' resize-none'}/>
          </Field>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <p className="font-semibold text-emerald-700 text-sm flex items-center gap-2 mb-1">
              <Lightbulb size={15}/> About Cooperatives
            </p>
            <p className="text-xs text-emerald-600 leading-relaxed">
              Cooperatives group farmers together for collective management. Once created, assign farms to this group from the Farm Manager.
            </p>
          </div>
          <div className="h-4"/>
        </form>

        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex gap-3">
          <button type="button" onClick={closeDrawer}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={submitting}
            className={`flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-semibold transition-all flex items-center justify-center gap-2
              ${submitting ? 'bg-emerald-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 shadow-sm'}`}>
            {submitting
              ? <><Loader2 size={15} className="animate-spin"/> Saving…</>
              : <><Check size={15}/> {editingId ? 'Update Group' : 'Create Group'}</>}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FarmerGroupManager;
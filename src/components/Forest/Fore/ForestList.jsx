import React, { useState, useEffect, useRef, useCallback } from 'react';
import Swal from 'sweetalert2';
import axiosInstance from '../../../axiosInstance';
import { RowActions, Pagination, ListSkeleton, SearchField, EmptyState, Button } from '../../ui/nk';
import {
  TreePine, Map, PenLine, BarChart2, Leaf, Edit2, Trash2,
  Check, Download, Radio,
} from 'lucide-react';

const ForestList = () => {
  const [forests,         setForests]         = useState([]);
  const [currentPage,     setCurrentPage]     = useState(1);
  const [totalPages,      setTotalPages]      = useState(1);
  const [total,           setTotal]           = useState(0);
  const [perPage,         setPerPage]         = useState(25);
  const [search,          setSearch]          = useState('');
  const [searching,       setSearching]       = useState(false);
  const [loading,         setLoading]         = useState(true);
  const [editingForestId, setEditingForestId] = useState(null);
  const [editedForest,    setEditedForest]    = useState({});
  const searchTimer = useRef(null);

  const fetchForests = useCallback(async (page, term = search, size = perPage) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, per_page: size });
      if (term.trim()) params.set('search', term.trim());
      const response = await axiosInstance.get(`/api/forest/?${params}`);
      const list = response.data.forests || [];
      setForests(list);
      setTotalPages(response.data.total_pages || 1);
      // total_forests : backend à jour ; sinon estimation à partir des pages
      setTotal(response.data.total_forests ?? list.length);
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'Failed to fetch forests.', customClass: { popup: 'rounded-2xl' } });
    } finally {
      setLoading(false); setSearching(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perPage]);

  useEffect(() => { fetchForests(currentPage, search, perPage); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentPage, perPage]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val); setSearching(true);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setCurrentPage(1); fetchForests(1, val); }, 350);
  };
  const clearSearch = () => { setSearch(''); setCurrentPage(1); fetchForests(1, ''); };

  const handleEditClick = (forest) => {
    setEditingForestId(forest.id);
    setEditedForest({ ...forest });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditedForest((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveClick = async () => {
    try {
      const response = await axiosInstance.post(`/api/forest/${editingForestId}/update`, {
        name: editedForest.name,
        tree_type: editedForest.tree_type,
      });

      if (response.data.success) {
        setForests((prev) => prev.map((f) => (f.id === editingForestId ? editedForest : f)));
        setEditingForestId(null);
        Swal.fire({ icon: 'success', title: 'Forest updated!', timer: 1800, showConfirmButton: false, customClass: { popup: 'rounded-2xl' } });
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: 'Failed to update the forest.', customClass: { popup: 'rounded-2xl' } });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'An error occurred while updating the forest.', customClass: { popup: 'rounded-2xl' } });
    }
  };

  const handleDelete = async (forestId, forestName) => {
    const result = await Swal.fire({
      title: `Delete "${forestName}"?`, text: 'This action cannot be undone.',
      icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444',
      confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' },
    });
    if (!result.isConfirmed) return;

    try {
      const response = await axiosInstance.post(`/api/forest/${forestId}/delete`);
      if (response.data.success) {
        setForests((prev) => prev.filter((f) => f.id !== forestId));
        Swal.fire({ icon: 'success', title: 'Deleted!', timer: 1800, showConfirmButton: false, customClass: { popup: 'rounded-2xl' } });
      } else {
        Swal.fire({ icon: 'error', title: 'Error', text: 'Failed to delete the forest.', customClass: { popup: 'rounded-2xl' } });
      }
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'An error occurred while deleting the forest.', customClass: { popup: 'rounded-2xl' } });
    }
  };

  const handleExportPolygon = async (forest) => {
    try {
      const r = await axiosInstance.get(`/api/forest/${forest.id}/export/polygon`);
      const { geojson } = r.data;

      const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url;
      a.download = `forest_${forest.id}_polygon.geojson`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Export failed',
        text: err.response?.data?.message || 'Could not export polygon for this forest.',
        customClass: { popup: 'rounded-2xl' },
      });
    }
  };

  // Actions d'une forêt : 3 visibles, le reste dans « More »
  const forestPrimary = (forest) => [
    { icon: Map, label: 'Map', to: '/mapview', state: { owner_id: forest.id, owner_type: 'forest' } },
    { icon: BarChart2, label: 'Report', to: '/reportforest', state: { forestId: forest.id } },
    { icon: Leaf, label: 'Carbon', to: '/reportcarbonforest', state: { forestId: forest.id } },
  ];
  const forestMenu = (forest) => [
    { icon: PenLine, label: 'Draw polygon', to: '/mapbox', state: { owner_id: forest.id, owner_type: 'forest' } },
    { icon: Radio, label: 'Satellite index', to: `/sentinel/forest/${forest.id}`, state: { forestId: forest.id } },
    { icon: Radio, label: 'Imagery', to: `/imagery/forest/${forest.id}`, state: { forestId: forest.id } },
    { icon: Download, label: 'Export polygon', onClick: () => handleExportPolygon(forest) },
    { icon: Edit2, label: 'Edit forest', onClick: () => handleEditClick(forest) },
    { icon: Trash2, label: 'Delete forest', danger: true, onClick: () => handleDelete(forest.id, forest.name) },
  ];

  const editCls = 'h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20';

  const editRow = (forest) => editingForestId === forest.id;
  const actions = (forest) => editRow(forest) ? (
    <div className="flex justify-end gap-1.5">
      <Button icon={Check} onClick={handleSaveClick} className="min-h-[36px] px-3">Save</Button>
      <Button variant="secondary" onClick={() => setEditingForestId(null)} className="min-h-[36px] px-3">Cancel</Button>
    </div>
  ) : (
    <RowActions primary={forestPrimary(forest)} menu={forestMenu(forest)} label={`More actions for ${forest.name}`} />
  );

  const nameCell = (forest) => editRow(forest) ? (
    <div className="flex flex-col gap-2 sm:flex-row">
      <label className="sr-only" htmlFor={`forest-name-${forest.id}`}>Forest name</label>
      <input id={`forest-name-${forest.id}`} name="name" value={editedForest.name || ''} onChange={handleInputChange} className={editCls} />
      <label className="sr-only" htmlFor={`forest-type-${forest.id}`}>Tree type</label>
      <input id={`forest-type-${forest.id}`} name="tree_type" value={editedForest.tree_type || ''} onChange={handleInputChange} className={editCls} />
    </div>
  ) : (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
        <TreePine size={16} />
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold text-slate-900">{forest.name}</p>
        <p className="font-mono text-xs text-slate-500">#{forest.id}</p>
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <SearchField id="forest-search" value={search} onChange={handleSearchChange} onClear={clearSearch}
          busy={searching} label="Search forests" placeholder="Search by forest name or tree type…" />
      </div>

      {loading && forests.length === 0 ? (
        <ListSkeleton rows={6} />
      ) : forests.length === 0 ? (
        <EmptyState icon={TreePine}
          title={search ? 'No forest matches your search' : 'No forests yet'}
          text={search ? 'Try another name or tree type.' : 'Create your first forest, or bulk import boundaries.'}
          action={search ? <Button variant="secondary" onClick={clearSearch}>Clear search</Button> : null} />
      ) : (
        <div aria-busy={loading} className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <table className="nk-table hidden md:table">
            <thead>
              <tr>
                <th scope="col">Forest</th>
                <th scope="col">Tree type</th>
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {forests.map((forest) => (
                <tr key={forest.id}>
                  <td colSpan={editRow(forest) ? 2 : 1}>{nameCell(forest)}</td>
                  {!editRow(forest) && (
                    <td>
                      {forest.tree_type
                        ? <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{forest.tree_type}</span>
                        : <span className="text-slate-400">—</span>}
                    </td>
                  )}
                  <td className="text-right">{actions(forest)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-slate-100 md:hidden">
            {forests.map((forest) => (
              <li key={forest.id} className="p-4">
                {nameCell(forest)}
                {!editRow(forest) && forest.tree_type && <p className="ml-12 mt-1 text-sm text-slate-600">{forest.tree_type}</p>}
                <div className="mt-3">{actions(forest)}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Pagination page={currentPage} totalPages={totalPages} total={total} perPage={perPage}
        onPage={(p) => { setCurrentPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        onPerPage={(n) => { setPerPage(n); setCurrentPage(1); }} noun="forests" />
    </div>
  );
};

export default ForestList;

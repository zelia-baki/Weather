// components/TreeManagement/TreeManagement.jsx
import React, { useState, useEffect } from 'react';
import { Trees, Plus, List, Map as MapIcon, Upload, Search, Filter, Download, Leaf } from 'lucide-react';
import Swal from 'sweetalert2';
import 'mapbox-gl/dist/mapbox-gl.css';

import { useTreeData } from './hooks/useTreeData';
import { useMapbox } from './hooks/useMapbox';
import { treeService } from './services/treeService';
import { calculateCO2 } from './utils/treeCO2Calc';

import { PageHeader, Button } from '../../ui/nk';
import TreeForm from './TreeForm';
import TreeList from './TreeList';
import BulkImportModal from './BulkImportModal';
import TreeStats from './TreeStats';
import SearchModal from './SearchModal';
import CO2ReportModal from './CO2ReportModal';

const TreeManagement = () => {
  const [selectedForest, setSelectedForest] = useState('all');
  const [viewMode, setViewMode] = useState('map');
  const [isAddingTree, setIsAddingTree] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingTree, setEditingTree] = useState(null);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showCO2Report, setShowCO2Report] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    type: '',
    forest_id: '',
    height: '',
    diameter: '',
    date_planted: '',
    date_cut: '',
    latitude: '',
    longitude: ''
  });

  const {
    trees,
    allTreesForMap,
    forests,
    stats,
    currentPage,
    totalPages,
    totalTrees,
    setCurrentPage,
    refreshData
  } = useTreeData(viewMode, selectedForest);

  const handleMapClick = (lngLat) => {
    if (isAddingTree) {
      setFormData(prev => ({
        ...prev,
        latitude: lngLat.lat.toFixed(6),
        longitude: lngLat.lng.toFixed(6)
      }));
      setShowForm(true);
      setIsAddingTree(false);
      addTemporaryMarker(lngLat.lng, lngLat.lat);
    }
  };

  const { mapContainer, updateMarkers, flyTo, addTemporaryMarker } = useMapbox(handleMapClick, allTreesForMap);

  useEffect(() => {
    if (viewMode === 'map' && allTreesForMap.length > 0) {
      const filteredTrees = selectedForest === 'all'
        ? allTreesForMap
        : allTreesForMap.filter(t => t.forest_id === parseInt(selectedForest));

      updateMarkers(filteredTrees, handleTreeClick, handleEditTree, handleDeleteTree);
    }
  }, [allTreesForMap, selectedForest, viewMode, updateMarkers]);

  const resetForm = () => {
    setFormData({
      name: '',
      type: '',
      forest_id: '',
      height: '',
      diameter: '',
      date_planted: '',
      date_cut: '',
      latitude: '',
      longitude: ''
    });
  };

  const handleTreeClick = (tree) => {
    const { agb, co2 } = calculateCO2(tree.diameter, tree.height);

    Swal.fire({
      title: tree.name,
      html: `
        <div style="text-align: left;">
          <p><strong>Type:</strong> ${tree.type || 'N/A'}</p>
          <p><strong>Forest:</strong> ${tree.forest_name || 'N/A'}</p>
          <p><strong>Height:</strong> ${tree.height}m</p>
          <p><strong>Diameter:</strong> ${tree.diameter}cm</p>
          <p><strong>AGB:</strong> <span style="color: #047857; font-weight: 600;">${agb} kg</span></p>
          <p><strong>tCO₂e:</strong> <span style="color: #2563eb; font-weight: 600;">${co2}</span></p>
          <p><strong>Planted:</strong> ${tree.date_planted || 'Unknown'}</p>
          ${tree.date_cut ? `<p><strong>Cut:</strong> ${tree.date_cut}</p>` : ''}
          <p><strong>Location:</strong> ${tree.point?.latitude}, ${tree.point?.longitude}</p>
        </div>
      `,
      icon: 'info',
      confirmButtonColor: '#059669'
    });
  };

  const handleEditTree = (tree) => {
    setEditingTree(tree);
    setFormData({
      name: tree.name,
      type: tree.type || '',
      forest_id: tree.forest_id,
      height: tree.height,
      diameter: tree.diameter,
      date_planted: tree.date_planted?.split('T')[0] || '',
      date_cut: tree.date_cut?.split('T')[0] || '',
      latitude: tree.point?.latitude || '',
      longitude: tree.point?.longitude || ''
    });
    setShowForm(true);
  };

  const handleDeleteTree = async (treeId) => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: "This tree will be permanently deleted!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, delete it!'
    });

    if (result.isConfirmed) {
      try {
        await treeService.deleteTree(treeId);
        Swal.fire('Deleted!', 'Tree has been deleted.', 'success');
        refreshData();
      } catch (error) {
        Swal.fire('Error', 'Failed to delete tree', 'error');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingTree) {
        await treeService.updateTree(editingTree.id, formData);
        Swal.fire('Success', 'Tree updated successfully!', 'success');
      } else {
        await treeService.createTree(formData);
        Swal.fire('Success', 'Tree added successfully!', 'success');
      }
      setShowForm(false);
      setEditingTree(null);
      resetForm();
      refreshData();
    } catch (error) {
      Swal.fire('Error', error.response?.data?.error || 'Failed to save tree', 'error');
    }
  };

  const handleBulkImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const response = await treeService.bulkImport(file);
      const { success, errors, skipped, details } = response.data;

      let resultHtml = `
        <div style="text-align: left; padding: 10px;">
          <div style="display: flex; justify-content: space-around; margin-bottom: 20px; font-size: 18px;">
            <div style="text-align: center;">
              <div style="font-size: 32px; font-weight: bold; color: #059669;">${success}</div>
              <div style="color: #6b7280;">Created</div>
            </div>
            <div style="text-align: center;">
              <div style="font-size: 32px; font-weight: bold; color: #f59e0b;">${skipped}</div>
              <div style="color: #6b7280;">Skipped</div>
            </div>
            <div style="text-align: center;">
              <div style="font-size: 32px; font-weight: bold; color: #dc2626;">${errors}</div>
              <div style="color: #6b7280;">Errors</div>
            </div>
          </div>
      `;

      if (details && details.length > 0) {
        resultHtml += '<div style="max-height: 300px; overflow-y: auto; border-top: 1px solid #e5e7eb; padding-top: 15px;">';
        details.forEach(d => {
          if (d.status === 'created') {
            resultHtml += `
              <div style="padding: 8px; margin-bottom: 8px; background: #d1fae5; border-left: 3px solid #059669; border-radius: 4px;">
                <strong style="color: #065f46;">Row ${d.row}: ${d.name}</strong>
                <div style="font-size: 12px; color: #047857;">✓ Tree created successfully</div>
              </div>
            `;
          } else if (d.status === 'skipped') {
            resultHtml += `
              <div style="padding: 8px; margin-bottom: 8px; background: #fef3c7; border-left: 3px solid #f59e0b; border-radius: 4px;">
                <strong style="color: #92400e;">Row ${d.row}: ${d.name}</strong>
                <div style="font-size: 12px; color: #b45309;">⊗ ${d.reason}</div>
              </div>
            `;
          } else if (d.error) {
            resultHtml += `
              <div style="padding: 8px; margin-bottom: 8px; background: #fee2e2; border-left: 3px solid #dc2626; border-radius: 4px;">
                <strong style="color: #991b1b;">Row ${d.row}: ${d.name || 'N/A'}</strong>
                <div style="font-size: 12px; color: #b91c1c;">✗ ${d.error}</div>
              </div>
            `;
          }
        });
        resultHtml += '</div>';
      }

      resultHtml += '</div>';

      Swal.fire({
        title: 'Import Complete',
        html: resultHtml,
        icon: errors > 0 ? 'warning' : 'success',
        confirmButtonColor: '#059669',
        width: '600px'
      });

      setShowBulkImport(false);
      refreshData();
    } catch (error) {
      Swal.fire('Error', error.response?.data?.msg || 'Failed to import trees', 'error');
    }

    e.target.value = '';
  };
  const handleExportTreePoints = async () => {
    try {
      const response = await treeService.exportTreePoints(selectedForest);
      const { geojson, total_exported, skipped, forest_name } = response.data;

      if (!total_exported) {
        Swal.fire({
          icon: 'info',
          title: 'No tree points to export',
          text: 'No tree with a valid location was found.',
        });
        return;
      }

      const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = selectedForest === 'all'
        ? `all_tree_points_${date}.geojson`
        : `${(forest_name || 'forest').replace(/\s+/g, '_')}_tree_points_${date}.geojson`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      Swal.fire({
        icon: 'success',
        title: 'Export complete',
        text: skipped?.length
          ? `${total_exported} tree point(s) exported. ${skipped.length} skipped (missing point).`
          : `${total_exported} tree point(s) exported.`,
        timer: 3000,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire('Error', error.response?.data?.message || 'Failed to export tree points', 'error');
    }
  };

  const downloadTemplate = () => {
    const template = `name,type,forest_id,latitude,longitude,height,diameter,date_planted,date_cut
Example Tree 1,Oak,1,-18.8792,47.5079,15.5,45.2,2023-01-15,
Example Tree 2,Pine,1,-18.8800,47.5100,12.3,38.7,2023-02-20,2024-01-10
Example Tree 3,Eucalyptus,2,-18.8750,47.5050,18.2,52.1,2022-11-30,`;

    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tree_import_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleSearch = async (query, type) => {
    try {
      if (type === 'coordinates') {
        const [lat, lng] = query.split(',').map(s => parseFloat(s.trim()));
        if (isNaN(lat) || isNaN(lng)) {
          throw new Error('Invalid coordinates');
        }
        flyTo(lng, lat);
      } else {
        const MAPBOX_TOKEN = 'pk.eyJ1IjoidHNpbWlqYWx5IiwiYSI6ImNsejdjNXpqdDA1ZzMybHM1YnU4aWpyaDcifQ.CSQsCZwMF2CYgE-idCz08Q';
        const data = await treeService.geocodeAddress(query, MAPBOX_TOKEN);
        if (data.features && data.features.length > 0) {
          const [lng, lat] = data.features[0].center;
          flyTo(lng, lat);
        } else {
          Swal.fire('Not Found', 'Location not found', 'warning');
        }
      }
      setShowSearch(false);
    } catch (error) {
      Swal.fire('Error', 'Invalid search query', 'error');
    }
  };

  const handleLocateTree = (tree) => {
    if (tree.point) {
      setViewMode('map');
      setTimeout(() => {
        flyTo(tree.point.longitude, tree.point.latitude);
      }, 100);
    }
  };

  const forestName = forests.find(f => String(f.id) === String(selectedForest))?.name;
  const startAddTree = () => {
    setIsAddingTree(true);
    setViewMode('map');
    Swal.fire({ title: 'Click on the map', text: 'Click where the new tree stands to place it.', icon: 'info', timer: 3000 });
  };
  const segBtn = (active) =>
    `inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
      active ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`;

  return (
    <div>
      <PageHeader icon={Trees} eyebrow="Forest" title="Trees"
        subtitle="Individual trees, their growth and the CO₂ they store"
        actions={<>
          <Button variant="secondary" icon={Search} onClick={() => setShowSearch(true)}>Find a place</Button>
          <Button variant="secondary" icon={Download} onClick={handleExportTreePoints}>Export points</Button>
          <Button variant="secondary" icon={Upload} onClick={() => setShowBulkImport(true)}>Import CSV</Button>
          <Button icon={Plus} onClick={startAddTree}>Add tree</Button>
        </>} />

      {stats && <div className="mb-4"><TreeStats stats={stats} totalTrees={totalTrees} /></div>}

      {/* Contrôles : vue, forêt, rapport CO2 */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div role="group" aria-label="View" className="inline-flex rounded-xl bg-slate-100 p-1">
            <button type="button" aria-pressed={viewMode === 'map'} onClick={() => setViewMode('map')} className={segBtn(viewMode === 'map')}>
              <MapIcon aria-hidden="true" className="h-4 w-4" /> Map
            </button>
            <button type="button" aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')} className={segBtn(viewMode === 'list')}>
              <List aria-hidden="true" className="h-4 w-4" /> List
            </button>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <Filter aria-hidden="true" className="h-4 w-4 text-slate-500" />
            <span className="sr-only sm:not-sr-only">Forest</span>
            <select value={selectedForest} onChange={(e) => setSelectedForest(e.target.value)}
              className="h-10 min-w-[220px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15">
              <option value="all">All forests</option>
              {forests.map(forest => <option key={forest.id} value={forest.id}>{forest.name}</option>)}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-3">
          {selectedForest === 'all' && (
            <p className="text-xs text-slate-500">Choose a forest to get its CO₂ report.</p>
          )}
          <Button variant="secondary" icon={Leaf} onClick={() => setShowCO2Report(true)} disabled={selectedForest === 'all'}
            title={selectedForest === 'all' ? 'Select a specific forest first' : `CO₂ report for ${forestName || 'this forest'}`}>
            CO₂ report
          </Button>
        </div>
      </div>

      {isAddingTree && viewMode === 'map' && (
        <div role="status" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
          <span>Click on the map to place the new tree.</span>
          <button type="button" onClick={() => setIsAddingTree(false)} className="rounded-lg px-2 py-1 font-semibold hover:bg-emerald-100">Cancel</button>
        </div>
      )}

      {/* Carte / liste */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div ref={mapContainer} className="h-[65vh] min-h-[420px] w-full"
          style={{ display: viewMode === 'map' ? 'block' : 'none' }} />
        {viewMode === 'list' && (
          <TreeList
            trees={trees}
            onEdit={handleEditTree}
            onDelete={handleDeleteTree}
            onLocate={handleLocateTree}
            currentPage={currentPage}
            totalPages={totalPages}
            totalTrees={totalTrees}
            onPageChange={setCurrentPage}
          />
        )}
      </div>

      {/* Modals */}
      {showForm && (
        <TreeForm
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
          onCancel={() => {
            setShowForm(false);
            setEditingTree(null);
            resetForm();
          }}
          forests={forests}
          isEditing={!!editingTree}
        />
      )}

      {showSearch && (
        <SearchModal
          onClose={() => setShowSearch(false)}
          onSearch={handleSearch}
        />
      )}

      {showBulkImport && (
        <BulkImportModal
          onClose={() => setShowBulkImport(false)}
          onImport={handleBulkImport}
          onDownloadTemplate={downloadTemplate}
        />
      )}

      {showCO2Report && (
        <CO2ReportModal
          forestId={selectedForest}
          forestName={forests.find(f => f.id === parseInt(selectedForest))?.name}
          onClose={() => setShowCO2Report(false)}
        />
      )}
    </div>
  );
};

export default TreeManagement;
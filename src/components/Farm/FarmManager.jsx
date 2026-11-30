import React, { useEffect, useState, useCallback, useRef } from 'react';
import axiosInstance from '../../axiosInstance';
import { RowActions, PageHeader, Button, Pagination, ListSkeleton, SearchField, EmptyState, formatNumber } from '../ui/nk';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import Papa from 'papaparse';
import * as turf from '@turf/turf';
import {
  Sprout, Search, Map, PenLine, ClipboardList, BarChart2,
  Leaf, Radio, Trash2, Plus, Edit2, Upload, FolderOpen,
  ChevronLeft, ChevronRight, AlertTriangle, X, Check,
  Loader2, Wheat, Award, MapPin, ChevronDown, ChevronUp,
  Download,
} from 'lucide-react';
import PolygonDrawer from '../mapbox/PolygonDrawer.jsx';

const EMPTY_FORM = {
  name: '', subcounty: '', district_id: '', farmergroup_id: '',
  geolocation: '', phonenumber1: '', phonenumber2: '', gender: '', cin: '',
  government_id: '', // ★ NOUVEAU — identifiant officiel délivré par une autorité, optionnel
};

const inputCls = (err) =>
  `w-full border rounded-xl px-3.5 py-2.5 text-sm transition-all outline-none
   bg-white text-gray-800 placeholder-gray-400
   focus:ring-2 focus:border-transparent
   ${err ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-400 hover:border-gray-300'}`;

const selectCls = (err) =>
  `w-full border rounded-xl px-3.5 py-2.5 text-sm transition-all outline-none
   bg-white text-gray-800
   focus:ring-2 focus:border-transparent
   ${err ? 'border-red-300 focus:ring-red-300' : 'border-gray-200 focus:ring-emerald-400 hover:border-gray-300'}`;

const Field = ({ label, required, error, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1">
      {label}{required && <span className="text-red-400">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-500 flex items-center gap-1"><AlertTriangle size={11} />{error}</p>}
  </div>
);

const FarmManager = () => {
  const [farms, setFarms] = useState([]);
  const [countriesList, setCountriesList] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [farmerGroups, setFarmerGroups] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [currentFarmId, setCurrentFarmId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFarms, setTotalFarms] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [csvFile, setCsvFile] = useState(null);
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [perPage, setPerPage] = useState(25);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef(null);

  // ── NEW : carte intégrée ──────────────────────────────────────────────────
  const [showMap, setShowMap] = useState(false);
  const [drawnPolygon, setDrawnPolygon] = useState(null);   // GeoJSON complet

  const searchTimer = useRef(null);

  const fetchFarms = useCallback(async (page, searchTerm = '', size = perPage) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, per_page: size });
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      const r = await axiosInstance.get(`/api/farm/?${params}`);
      setFarms(r.data.farms ?? []);
      setTotalPages(r.data.total_pages ?? 1);
      setTotalFarms(r.data.total_farms ?? r.data.farms?.length ?? 0);
    } catch { setGlobalError('Error fetching farms.'); }
    finally { setSearching(false); setLoading(false); }
  }, [perPage]);

  // Listes du formulaire : une seule fois (avant : rechargées à chaque page)
  useEffect(() => {
    axiosInstance.get('/api/district/').then(r => setDistricts(r.data.districts ?? [])).catch(() => { });
    axiosInstance.get('/api/farmergroup/').then(r => setFarmerGroups(r.data ?? [])).catch(() => { });
    axiosInstance.get('/api/pays/').then(r => setCountriesList(r.data.pays ?? [])).catch(() => { });
  }, []);

  useEffect(() => {
    fetchFarms(currentPage, search, perPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, perPage]);

  const goToPage = (p) => { setCurrentPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const changePerPage = (n) => { setPerPage(n); setCurrentPage(1); };

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearch(val);
    setSearching(true);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setCurrentPage(1); fetchFarms(1, val); }, 400);
  };
  const clearSearch = () => { setSearch(''); setCurrentPage(1); fetchFarms(1, ''); };

  // ── Callback appelé par PolygonDrawer à chaque modification ──────────────
  const handlePolygonChange = useCallback((geojson) => {
    setDrawnPolygon(geojson);

    if (!geojson) {
      // L'utilisateur a supprimé le polygone → on vide geolocation
      setFormData(prev => ({ ...prev, geolocation: '' }));
      return;
    }

    // Calcule le centroïde du polygone dessiné et remplit le champ geolocation
    try {
      const center = turf.centroid(geojson);
      const [lng, lat] = center.geometry.coordinates;
      setFormData(prev => ({
        ...prev,
        geolocation: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      }));
      // Efface l'erreur geolocation si elle était affichée
      setFormErrors(prev => ({ ...prev, geolocation: undefined }));
    } catch (err) {
      console.error('Centroid error:', err);
    }
  }, []);

  const validate = () => {
    const e = {};
    if (!formData.name.trim()) e.name = 'Farm name is required';
    if (!formData.subcounty) e.subcounty = 'Destination country is required';
    if (!formData.district_id) e.district_id = 'District is required';
    if (!formData.farmergroup_id) e.farmergroup_id = 'Farmer group is required';
    if (!formData.geolocation.trim()) e.geolocation = 'Geolocation is required';
    else {
      const parts = formData.geolocation.trim().split(',');
      if (parts.length !== 2 || parts.some(p => isNaN(parseFloat(p.trim()))))
        e.geolocation = 'Format: latitude, longitude  (e.g. 0.3136, 32.5811)';
    }
    if (!formData.gender) e.gender = 'Gender is required';
    if (!formData.cin.trim()) e.cin = 'National ID is required';
    // government_id est optionnel : aucune validation requise
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setSubmitting(true); setFormErrors({});

    // Inclure le polygone GeoJSON dans le payload si disponible
    const payload = { ...formData };
    if (drawnPolygon) payload.polygon_geojson = JSON.stringify(drawnPolygon);

    try {
      if (currentFarmId) await axiosInstance.post(`/api/farm/${currentFarmId}/update`, payload);
      else await axiosInstance.post('/api/farm/create', payload);
      await fetchFarms(currentPage, search);
      closeDrawer();
      Swal.fire({
        icon: 'success', title: currentFarmId ? 'Farm updated!' : 'Farm created!',
        text: `"${formData.name}" saved.`, timer: 2000, showConfirmButton: false, customClass: { popup: 'rounded-2xl' }
      });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.msg || err.message || 'Could not save.', customClass: { popup: 'rounded-2xl' } });
    } finally { setSubmitting(false); }
  };

  const handleEdit = (farm) => {
    setFormData({
      name: farm.name ?? '', subcounty: farm.subcounty ?? '', district_id: farm.district_id ?? '',
      farmergroup_id: farm.farmergroup_id ?? '', geolocation: farm.geolocation ?? '',
      phonenumber1: farm.phonenumber1 ?? farm.phonenumber ?? '', phonenumber2: farm.phonenumber2 ?? '',
      gender: farm.gender ?? '', cin: farm.cin ?? '',
      government_id: farm.government_id ?? '', // ★ NOUVEAU
    });
    setCurrentFarmId(farm.id);
    setFormErrors({});
    setShowMap(false);
    setDrawnPolygon(null);
    setDrawerOpen(true);
  };

  const handleDelete = async (farmId, farmName) => {
    const r = await Swal.fire({
      title: `Delete "${farmName}"?`, text: 'Cannot be undone.',
      icon: 'warning', showCancelButton: true, confirmButtonColor: '#ef4444',
      confirmButtonText: 'Delete', customClass: { popup: 'rounded-2xl' }
    });
    if (!r.isConfirmed) return;
    try {
      await axiosInstance.post(`/api/farm/${farmId}/delete`);
      await fetchFarms(currentPage, search);
    } catch { setGlobalError('Error deleting farm.'); }
  };

  const openDrawer = () => {
    setFormData(EMPTY_FORM);
    setCurrentFarmId(null);
    setFormErrors({});
    setShowMap(false);
    setDrawnPolygon(null);
    setDrawerOpen(true);
  };
  const closeDrawer = () => {
    setDrawerOpen(false);
    setFormData(EMPTY_FORM);
    setCurrentFarmId(null);
    setFormErrors({});
    setShowMap(false);
    setDrawnPolygon(null);
  };

  // ── Bulk upload : détecte CSV (lignes seules) vs GeoJSON (lignes + polygone) ──
  const handleBulkUpload = () => {
    if (!csvFile) { Swal.fire('Error!', 'Select a file first.', 'error'); return; }

    const isGeojson = /\.(geojson|json)$/i.test(csvFile.name);

    if (isGeojson) {
      const formData = new FormData();
      formData.append('file', csvFile);

      Swal.fire({
        title: 'Importing Farms...',
        html: 'Processing your GeoJSON file (farms + boundaries)...',
        allowOutsideClick: false,
        customClass: { popup: 'rounded-2xl' },
        didOpen: () => Swal.showLoading(),
      });

      axiosInstance.post('/api/farm/bulk-create-geojson', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
        .then((r) => {
          const { success, errors, skipped } = r.data;
          Swal.fire({
            icon: success > 0 ? 'success' : (skipped > 0 ? 'info' : 'error'),
            title: 'Import complete',
            text: `${success} created, ${skipped} skipped, ${errors} error(s).`,
            customClass: { popup: 'rounded-2xl' },
          });
          setCsvFile(null);
          fetchFarms(currentPage, search);
        })
        .catch((err) => {
          Swal.fire({
            icon: 'error', title: 'Error',
            text: err.response?.data?.msg || 'Upload failed.',
            customClass: { popup: 'rounded-2xl' },
          });
        });
      return;
    }

    // ── Chemin CSV existant (pas de polygone), inchangé ──
    Papa.parse(csvFile, {
      header: true, skipEmptyLines: true,
      complete: async (result) => {
        if (result.errors.length) { Swal.fire('Error!', 'Invalid CSV.', 'error'); return; }
        try {
          await axiosInstance.post('/api/farm/bulk_create', result.data);
          Swal.fire('Success!', 'Farms uploaded!', 'success');
          setCsvFile(null);
          fetchFarms(currentPage, search);
        } catch (err) { Swal.fire('Error!', err.response?.data?.message || 'Upload failed.', 'error'); }
      },
    });
  };

  const handleExportPolygons = async () => {
    try {
      const r = await axiosInstance.get('/api/farm/export/polygons');
      const { geojson, total_exported, skipped } = r.data;

      if (!total_exported) {
        Swal.fire({
          icon: 'info', title: 'No polygons to export',
          text: 'No farm currently has a saved boundary.', customClass: { popup: 'rounded-2xl' }
        });
        return;
      }

      // Ajout de la superficie (ha) dans les properties via Turf
      geojson.features = geojson.features.map((f) => ({
        ...f,
        properties: {
          ...f.properties,
          area_ha: Number((turf.area(f) / 10000).toFixed(4)),
        },
      }));

      const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `farms_polygons_export_${date}.geojson`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      Swal.fire({
        icon: 'success',
        title: 'Export complete',
        text: skipped?.length
          ? `${total_exported} polygon(s) exported. ${skipped.length} farm(s) skipped (no boundary).`
          : `${total_exported} polygon(s) exported.`,
        timer: 3000, showConfirmButton: false, customClass: { popup: 'rounded-2xl' },
      });
    } catch (err) {
      Swal.fire({
        icon: 'error', title: 'Export failed',
        text: err.response?.data?.message || err.message || 'Could not export polygons.',
        customClass: { popup: 'rounded-2xl' }
      });
    }
  };
  const handleExportFarmPolygon = async (farm) => {
    try {
      const r = await axiosInstance.get(`/api/farm/${farm.id}/export/polygon`);
      const { geojson } = r.data;

      const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${farm.id}_polygon.geojson`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Export failed',
        text: err.response?.data?.message || err.message || 'Could not export polygon for this farm.',
        customClass: { popup: 'rounded-2xl' },
      });
    }
  };

  // Actions d'une ferme : 3 visibles, le reste dans « More »
  const farmPrimary = (farm) => [
    { icon: Map, label: 'Map', to: '/mapview', state: { owner_id: farm.id, owner_type: 'farmer', geolocation: farm.geolocation } },
    { icon: ClipboardList, label: 'Data', to: '/farmdatamanager', state: { farmId: farm.id } },
    { icon: BarChart2, label: 'EUDR Report', to: '/reportfarmer', state: { farmId: farm.id } },
  ];
  const farmMenu = (farm) => [
    { icon: PenLine, label: 'Draw polygon', to: '/mapbox', state: { owner_id: farm.id, owner_type: 'farmer', geolocation: farm.geolocation } },
    { icon: Leaf, label: 'Carbon report', to: '/reportcarbon', state: { farmId: farm.id } },
    { icon: Radio, label: 'Satellite index', to: `/sentinel/farm/${farm.id}`, state: { farmId: farm.id } },
    { icon: Radio, label: 'Imagery', to: `/imagery/farm/${farm.id}`, state: { farmId: farm.id } },
    { icon: Download, label: 'Export polygon', onClick: () => handleExportFarmPolygon(farm) },
    { icon: Edit2, label: 'Edit farm', onClick: () => handleEdit(farm) },
    { icon: Trash2, label: 'Delete farm', danger: true, onClick: () => handleDelete(farm.id, farm.name) },
  ];

  const CERTS = [
    { label: 'All farms', state: 'all', dot: 'bg-slate-400' },
    { label: 'Compliant', state: 'compliant', dot: 'bg-emerald-500' },
    { label: 'Likely compliant', state: 'likely_compliant', dot: 'bg-amber-400' },
    { label: 'Not compliant', state: 'not_compliant', dot: 'bg-red-500' },
  ];

  return (
    <div className="light-panel">
      <PageHeader icon={Sprout} eyebrow="Farm" title="Farms"
        subtitle={search
          ? `${formatNumber(totalFarms)} result${totalFarms !== 1 ? 's' : ''} for "${search}"`
          : `${formatNumber(totalFarms)} farms registered`}
        actions={<>
          <Button variant="secondary" icon={Map} to="/mapviewall" state={{ owner_type: 'farmer' }}>View on map</Button>
          <Button variant="secondary" icon={Download} onClick={handleExportPolygons}>Export polygons</Button>
          <Button icon={Plus} onClick={openDrawer}>Create farm</Button>
        </>} />

      {/* Barre d'outils : recherche, import, certificats EUDR */}
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex-1">
            <SearchField id="farm-search" value={search} onChange={handleSearchChange} onClear={clearSearch}
              busy={searching} label="Search farms" placeholder="Search by farmer name, farm ID, NIN or location…" />
          </div>
          {/* accept étendu : .csv (lignes seules) ou .geojson/.json (lignes + polygone) */}
          <input ref={fileInputRef} type="file" accept=".csv,.geojson,.json" className="hidden" id="csvUpload"
            onChange={e => setCsvFile(e.target.files[0] || null)} />
          {csvFile ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-1 pl-3 pr-1">
              <FolderOpen aria-hidden="true" size={15} className="shrink-0 text-emerald-700" />
              <span className="max-w-[180px] truncate text-sm font-medium text-emerald-900" title={csvFile.name}>{csvFile.name}</span>
              <Button icon={Upload} onClick={handleBulkUpload} className="min-h-[36px] px-3">Import</Button>
              <button type="button" aria-label="Remove selected file"
                onClick={() => { setCsvFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-100">
                <X size={16} />
              </button>
            </div>
          ) : (
            <Button variant="secondary" icon={Upload} onClick={() => fileInputRef.current?.click()}
              title="CSV (farms only) or GeoJSON (farms with boundaries)">
              Import CSV / GeoJSON
            </Button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <Award aria-hidden="true" size={13} /> EUDR certificates
          </span>
          {CERTS.map(({ label, state, dot }) => (
            <Link key={state} to="/stats-certificate" state={{ certificateType: state }}
              className="inline-flex min-h-[32px] items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} /> {label}
            </Link>
          ))}
        </div>
      </div>

      {globalError && (
        <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle aria-hidden="true" size={15} /> {globalError}
          <button type="button" aria-label="Dismiss" onClick={() => setGlobalError('')} className="ml-auto rounded p-1 text-red-500 hover:text-red-700"><X size={15} /></button>
        </div>
      )}

      {/* Liste des fermes */}
      {loading && farms.length === 0 ? (
        <ListSkeleton rows={Math.min(perPage, 8)} />
      ) : farms.length === 0 ? (
        <EmptyState icon={Wheat}
          title={search ? 'No farm matches your search' : 'No farms yet'}
          text={search ? 'Try another name, farm ID or NIN.' : 'Create your first farm or import a CSV / GeoJSON file.'}
          action={search ? <Button variant="secondary" onClick={clearSearch}>Clear search</Button>
                         : <Button icon={Plus} onClick={openDrawer}>Create farm</Button>} />
      ) : (
        <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-opacity ${loading ? 'opacity-60' : ''}`}
          aria-busy={loading}>
          {/* Ordinateur : tableau */}
          <table className="nk-table hidden md:table">
            <thead>
              <tr>
                <th scope="col">Farmer</th>
                <th scope="col">Location</th>
                <th scope="col">Contact</th>
                <th scope="col">IDs</th>
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {farms.map((farm) => (
                <tr key={farm.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold uppercase text-emerald-800 ring-1 ring-inset ring-emerald-100">
                        {farm.name?.[0] || 'F'}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{farm.name}</p>
                        <p className="font-mono text-xs text-slate-500">{farm.id}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {farm.subcounty
                      ? <span className="inline-flex items-center gap-1.5 text-slate-700"><MapPin aria-hidden="true" size={13} className="text-slate-400" />{farm.subcounty}</span>
                      : <span className="text-slate-400">—</span>}
                  </td>
                  <td>
                    <p className="text-slate-700">{farm.phonenumber || farm.phonenumber1 || <span className="text-slate-400">—</span>}</p>
                    {farm.gender && <p className="text-xs capitalize text-slate-500">{farm.gender}</p>}
                  </td>
                  <td>
                    {farm.cin && <p className="font-mono text-xs text-slate-700">NIN {farm.cin}</p>}
                    {farm.government_id && <p className="font-mono text-xs text-sky-800">Gov {farm.government_id}</p>}
                    {!farm.cin && !farm.government_id && <span className="text-slate-400">—</span>}
                  </td>
                  <td className="text-right">
                    <RowActions primary={farmPrimary(farm)} menu={farmMenu(farm)} label={`More actions for ${farm.name}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile : cartes */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {farms.map((farm) => (
              <li key={farm.id} className="p-4">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-sm font-bold uppercase text-emerald-800 ring-1 ring-inset ring-emerald-100">
                    {farm.name?.[0] || 'F'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{farm.name}</p>
                    <p className="font-mono text-xs text-slate-500">{farm.id}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {[farm.subcounty, farm.phonenumber || farm.phonenumber1, farm.gender].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <RowActions primary={farmPrimary(farm)} menu={farmMenu(farm)} label={`More actions for ${farm.name}`} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Pagination page={currentPage} totalPages={totalPages} total={totalFarms} perPage={perPage}
        onPage={goToPage} onPerPage={changePerPage} noun="farms" />

      {/* Drawer backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={showMap ? undefined : closeDrawer}  // bloquer la fermeture quand la carte est ouverte
        />
      )}

      {/* ── DRAWER ──────────────────────────────────────────────────────────── */}
      <div className={`fixed top-0 right-0 h-full z-50 flex flex-col transition-all duration-300 ease-out light-panel
                       bg-white shadow-2xl
                       ${showMap ? 'w-full max-w-5xl' : 'w-full max-w-lg'}
                       ${drawerOpen ? 'translate-x-0' : 'translate-x-full'}`}>

        {/* Header du drawer */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              {currentFarmId ? <Edit2 size={18} className="text-yellow-500" /> : <Plus size={18} className="text-emerald-600" />}
              {currentFarmId ? 'Edit Farm' : 'New Farm'}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {currentFarmId ? 'Update farm details below' : 'Fill in the details to register a new farm'}
            </p>
          </div>
          <button onClick={closeDrawer} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Corps du drawer : formulaire + carte côte à côte si carte ouverte */}
        <div className={`flex-1 overflow-hidden flex ${showMap ? 'flex-row' : 'flex-col'}`}>

          {/* ── Formulaire ── */}
          <form onSubmit={handleSubmit} className={`overflow-y-auto px-6 py-5 space-y-5 ${showMap ? 'w-96 flex-shrink-0 border-r border-gray-100' : 'flex-1'}`}>

            {/* 1 — Identity */}
            <div>
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold">1</span>
                Farm Identity
              </p>
              <div className="space-y-4">
                <Field label="Farm Name" required error={formErrors.name}>
                  <input type="text" placeholder="e.g. Namanya Farm" value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })} className={inputCls(formErrors.name)} />
                </Field>
                <Field label="National ID (NIN)" required error={formErrors.cin}>
                  <input type="text" placeholder="e.g. CM1234567890" value={formData.cin}
                    onChange={e => setFormData({ ...formData, cin: e.target.value })} className={inputCls(formErrors.cin)} />
                </Field>

                {/* ★ NOUVEAU — Government-issued ID (optionnel, distinct du farm_id interne et du CIN) */}
                <Field label="Government-issued ID (optional)">
                  <input
                    type="text"
                    placeholder="e.g. GOV-2026-000123"
                    value={formData.government_id}
                    onChange={e => setFormData({ ...formData, government_id: e.target.value })}
                    className={inputCls(false)}
                  />
                  <p className="text-xs text-gray-400">
                    Official ID assigned by the relevant authority — used for external system integration.
                  </p>
                </Field>

                <Field label="Gender" required error={formErrors.gender}>
                  <select value={formData.gender} onChange={e => setFormData({ ...formData, gender: e.target.value })} className={selectCls(formErrors.gender)}>
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </Field>
              </div>
            </div>
            <div className="border-t border-gray-100" />

            {/* 2 — Location */}
            <div>
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold">2</span>
                Location
              </p>
              <div className="space-y-4">
                <Field label="Destination Country" required error={formErrors.subcounty}>
                  <select value={formData.subcounty} onChange={e => setFormData({ ...formData, subcounty: e.target.value })} className={selectCls(formErrors.subcounty)}>
                    <option value="">Select country</option>
                    {countriesList.map(c => <option key={c.nom_en_gb} value={c.nom_en_gb}>{c.nom_en_gb} / {c.nom_fr_fr}</option>)}
                  </select>
                </Field>
                <Field label="District" required error={formErrors.district_id}>
                  <select value={formData.district_id} onChange={e => setFormData({ ...formData, district_id: e.target.value })} className={selectCls(formErrors.district_id)}>
                    <option value="">Select district</option>
                    {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </Field>

                {/* Geolocation + bouton carte ─────────────────────────────── */}
                <Field label="Geolocation" required error={formErrors.geolocation}>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="latitude, longitude  →  0.3136, 32.5811"
                      value={formData.geolocation}
                      onChange={e => setFormData({ ...formData, geolocation: e.target.value })}
                      className={`${inputCls(formErrors.geolocation)} flex-1`}
                    />
                    {/* ── Bouton toggle carte ── */}
                    <button
                      type="button"
                      onClick={() => setShowMap(v => !v)}
                      title={showMap ? 'Close map' : 'Draw polygon on map'}
                      className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-semibold transition-all
                        ${showMap
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                        }`}
                    >
                      <MapPin size={15} />
                      {showMap ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                  </div>

                  {/* Indicateur polygone dessiné */}
                  {drawnPolygon && (
                    <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mt-1">
                      <Check size={13} className="text-emerald-600" />
                      Polygon drawn —{' '}
                      {drawnPolygon.geometry.coordinates[0].length - 1} vertices ·{' '}
                      {(turf.area(drawnPolygon) / 10000).toFixed(2)} ha
                    </div>
                  )}

                  <p className="text-xs text-gray-400">
                    Saisie manuelle <code className="bg-gray-100 px-1 rounded text-gray-600">lat, lon</code> ou utilisez le bouton{' '}
                    <MapPin size={11} className="inline" /> pour dessiner.
                  </p>
                </Field>
              </div>
            </div>
            <div className="border-t border-gray-100" />

            {/* 3 — Group & Contact */}
            <div>
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold">3</span>
                Group & Contact
              </p>
              <div className="space-y-4">
                <Field label="Farmer Group" required error={formErrors.farmergroup_id}>
                  <select value={formData.farmergroup_id} onChange={e => setFormData({ ...formData, farmergroup_id: e.target.value })} className={selectCls(formErrors.farmergroup_id)}>
                    <option value="">Select group</option>
                    {farmerGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Phone 1">
                    <input type="tel" placeholder="+256…" value={formData.phonenumber1}
                      onChange={e => setFormData({ ...formData, phonenumber1: e.target.value })} className={inputCls(false)} />
                  </Field>
                  <Field label="Phone 2">
                    <input type="tel" placeholder="+256…" value={formData.phonenumber2}
                      onChange={e => setFormData({ ...formData, phonenumber2: e.target.value })} className={inputCls(false)} />
                  </Field>
                </div>
              </div>
            </div>
            <div className="h-4" />
          </form>

          {/* ── Carte intégrée (visible uniquement si showMap) ── */}
          {showMap && (
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* En-tête de la zone carte */}
              <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-100 flex-shrink-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                  <MapPin size={15} className="text-emerald-600" />
                  Draw Farm Polygon
                </div>
                <div className="text-xs text-gray-400">
                  {drawnPolygon
                    ? `✅ Polygon ready — centroid auto-filled in geolocation`
                    : 'Draw or use point mode to define the farm boundary'}
                </div>
              </div>

              {/* PolygonDrawer occupe tout l'espace restant */}
              <div className="flex-1 overflow-hidden">
                <PolygonDrawer
                  onChange={handlePolygonChange}
                  fullscreen={false}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer du drawer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex gap-3">
          <button type="button" onClick={closeDrawer}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-medium transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={submitting}
            className={`flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-semibold transition-all flex items-center justify-center gap-2
              ${submitting ? 'bg-emerald-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 shadow-sm'}`}>
            {submitting
              ? <><Loader2 size={15} className="animate-spin" /> Saving…</>
              : <><Check size={15} /> {currentFarmId ? 'Update Farm' : 'Create Farm'}</>}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FarmManager;
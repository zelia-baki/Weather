import React, { useEffect, useState, useCallback, useRef } from 'react';
import axiosInstance from '../../axiosInstance';
import { RowActions, PageHeader, Button, Pagination, ListSkeleton, SearchField, EmptyState, formatNumber } from '../ui/nk';
import { Link, useSearchParams } from 'react-router-dom';
import { FarmProperties, FARM_TABS } from './farmDetail';
import { FarmsMapView, AllFarmDataView, CertificatesView, CERT_TYPES } from './farmViews';
// Outils d'une ferme réutilisés tels quels (mêmes composants que leurs pages dédiées)
import MapView from '../mapbox/MapView.jsx';
import MapboxExample from '../mapbox/Mapbox.jsx';
import FarmReport from '../gfw/FarmReport.jsx';
import CarbonReport from '../gfw/CarbonReport.jsx';
import SentinelDashboard from '../Sentinel/SentinelDashboard.jsx';
import Swal from 'sweetalert2';
import Papa from 'papaparse';
import * as turf from '@turf/turf';
import {
  Sprout, Search, Map, PenLine, ClipboardList, BarChart2,
  Leaf, Radio, Trash2, Plus, Edit2, Upload, FolderOpen,
  ChevronLeft, ChevronRight, AlertTriangle, X, Check,
  Loader2, Wheat, Award, MapPin, ChevronDown, ChevronUp,
  Download,
  LayoutGrid, Rows3, PanelLeftClose, PanelLeftOpen, PanelRightOpen, Filter, Wrench, Keyboard, Users,
} from 'lucide-react';
import { jwtDecode } from 'jwt-decode';
// Coopératives : même composant que l'ancienne page /farmergroup, intégré au milieu
import FarmerGroupManager from '../Farmergroup/FarmerGroup.jsx';

/** Accès aux coopératives : admin ou permission « farmergroup » (comme l'ancien menu). */
const canManageGroups = () => {
  try {
    const sub = jwtDecode(localStorage.getItem('token') || '')?.sub || {};
    return Boolean(sub.is_admin || sub.permissions?.farmergroup);
  } catch { return false; }
};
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

const readJSON = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };

/** Section dépliable de la colonne gauche (même principe que la page Crops). */
const Section = ({ id, title, icon: Icon, badge, open, onToggle, children }) => (
  <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
    <h2>
      <button type="button" id={`${id}-header`} aria-expanded={open} aria-controls={`${id}-panel`} onClick={onToggle}
        className="flex w-full items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-sm font-bold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
        <Icon aria-hidden="true" size={16} className="text-emerald-700" />
        <span className="flex-1">{title}</span>
        {badge}
        <ChevronDown aria-hidden="true" size={16} className={`text-slate-400 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
    </h2>
    <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-header`} hidden={!open} className="border-t border-slate-100 p-2">
      {children}
    </div>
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
  const [perPage, setPerPage] = useState(() => Number(localStorage.getItem('nk_farm_per_page')) || 24);
  // Filtres (colonne gauche) envoyés au serveur
  const [groupFilter, setGroupFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [districtQuery, setDistrictQuery] = useState('');
  // Disposition : colonnes repliables, vue cartes / tableau (mémorisées)
  const [view, setView] = useState(() => localStorage.getItem('nk_farm_view') || 'grid');
  const [panel, setPanel] = useState(() => localStorage.getItem('nk_farm_panel') || 'open');
  const [detailPanel, setDetailPanel] = useState(() => localStorage.getItem('nk_farm_detail') || 'open');
  const [sections, setSections] = useState(() => readJSON('nk_farm_sections', { actions: true, filters: true, tools: false }));
  useEffect(() => { localStorage.setItem('nk_farm_view', view); }, [view]);
  useEffect(() => { localStorage.setItem('nk_farm_panel', panel); }, [panel]);
  useEffect(() => { localStorage.setItem('nk_farm_detail', detailPanel); }, [detailPanel]);
  useEffect(() => { localStorage.setItem('nk_farm_sections', JSON.stringify(sections)); }, [sections]);
  useEffect(() => { localStorage.setItem('nk_farm_per_page', String(perPage)); }, [perPage]);
  const toggleSection = (k) => setSections(st => ({ ...st, [k]: !st[k] }));
  const openSection = (k) => { setPanel('open'); setSections(st => ({ ...st, [k]: true })); };
  // Ferme sélectionnée : dans l'URL (?farm=…&tab=…), garde l'onglet en changeant de ferme
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('farm') || null;
  const farmTab = FARM_TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : 'overview';
  const setQuery = (patch) => {
    const next = Object.fromEntries(params.entries());
    Object.entries(patch).forEach(([k, v]) => { if (v == null) delete next[k]; else next[k] = v; });
    setParams(next, { replace: true });
  };
  const [selectedFarm, setSelectedFarm] = useState(null);
  // Vue du milieu (outils de la colonne gauche) : fermes, carte, données, certificats
  // Outils de la ferme choisie, affichés au milieu (boutons des onglets Map / Reports / Satellite)
  const FARM_TOOLS = {
    'farm-map': 'Map', 'farm-draw': 'Draw polygon', 'farm-eudr': 'EUDR report',
    'farm-carbon': 'Carbon report', 'farm-sentinel': 'Satellite index', 'farm-imagery': 'Imagery',
  };
  const [canGroups] = useState(canManageGroups);
  const MID_VIEWS = ['farms', 'map', 'data', 'certificates', ...(canGroups ? ['groups'] : []), ...Object.keys(FARM_TOOLS)];
  const midView = MID_VIEWS.includes(params.get('view')) ? params.get('view') : 'farms';
  const certType = CERT_TYPES.some(c => c.key === params.get('cert')) ? params.get('cert') : 'all';
  const setMidView = (v, extra = {}) => setQuery({ view: v === 'farms' ? null : v, cert: v === 'certificates' ? (extra.cert || certType) : null });
  const selectFarm = (farm) => { setDetailPanel('open'); setSelectedFarm(farm); setQuery({ farm: farm.id, tab: farmTab }); };
  // Ouvre la ferme sur un onglet précis (ex. « Data » depuis le menu d'une ligne)
  const openFarmTab = (farm, tab) => { setDetailPanel('open'); setSelectedFarm(farm); setQuery({ farm: farm.id, tab }); };
  const showMobileDetail = Boolean(selectedFarm) && !FARM_TOOLS[midView];
  // Petits écrans : l'outil est sous le panneau de gauche, on l'amène à l'écran
  const toolOpen = Boolean(selectedFarm) && Boolean(FARM_TOOLS[midView]);
  useEffect(() => {
    if (toolOpen && window.innerWidth < 1024) {
      document.querySelector('section[aria-label="Farms"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [toolOpen, midView]);
  const closeDetail = () => (window.innerWidth >= 1280 ? setDetailPanel('rail') : setQuery({ farm: null, tab: null }));
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef(null);

  // ── NEW : carte intégrée ──────────────────────────────────────────────────
  const [showMap, setShowMap] = useState(false);
  const [drawnPolygon, setDrawnPolygon] = useState(null);   // GeoJSON complet

  const searchTimer = useRef(null);

  const fetchFarms = useCallback(async (page, searchTerm = '', size = perPage) => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page, per_page: size });
      if (searchTerm.trim()) q.set('search', searchTerm.trim());
      if (groupFilter) q.set('farmergroup_id', groupFilter);
      if (districtFilter) q.set('district_id', districtFilter);
      const r = await axiosInstance.get(`/api/farm/?${q}`);
      setFarms(r.data.farms ?? []);
      setTotalPages(r.data.total_pages ?? 1);
      setTotalFarms(r.data.total_farms ?? r.data.farms?.length ?? 0);
    } catch { setGlobalError('Error fetching farms.'); }
    finally { setSearching(false); setLoading(false); }
  }, [perPage, groupFilter, districtFilter]);

  const refreshGroups = useCallback(() => {
    axiosInstance.get('/api/farmergroup/').then(r => setFarmerGroups(r.data ?? [])).catch(() => { });
  }, []);
  // Listes du formulaire : une seule fois (avant : rechargées à chaque page)
  useEffect(() => {
    axiosInstance.get('/api/district/').then(r => setDistricts(r.data.districts ?? [])).catch(() => { });
    refreshGroups();
    axiosInstance.get('/api/pays/').then(r => setCountriesList(r.data.pays ?? [])).catch(() => { });
  }, []);

  useEffect(() => {
    fetchFarms(currentPage, search, perPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, perPage, groupFilter, districtFilter]);
  useEffect(() => { setCurrentPage(1); }, [groupFilter, districtFilter]);

  // Ferme choisie : prise dans la page affichée, sinon chargée (lien direct, autre page)
  useEffect(() => {
    if (!selectedId) { setSelectedFarm(null); return; }
    const inPage = farms.find(f => f.id === selectedId);
    if (inPage) { setSelectedFarm(inPage); return; }
    if (selectedFarm?.id === selectedId) return;
    axiosInstance.get(`/api/farm/${encodeURIComponent(selectedId)}`)
      .then(r => setSelectedFarm(r.data?.data || null)).catch(() => setSelectedFarm(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, farms]);
  // Grand écran : première ferme affichée par défaut
  useEffect(() => {
    if (!selectedId && farms.length && window.innerWidth >= 1280) setQuery({ farm: farms[0].id, tab: farmTab });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farms]);

  // Raccourcis : « / » recherche, « n » nouvelle ferme, « [ » et « ] » colonnes
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey || drawerOpen) return;
      if (e.key === '/') { e.preventDefault(); document.getElementById('farm-search')?.focus(); }
      if (e.key === 'n') { e.preventDefault(); openDrawer(); }
      if (e.key === '[') { e.preventDefault(); setPanel(p => (p === 'open' ? 'rail' : 'open')); }
      if (e.key === ']') { e.preventDefault(); setDetailPanel(p => (p === 'open' ? 'rail' : 'open')); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  const goToPage = (p) => { setCurrentPage(p); document.querySelector('section[aria-label="Farms"]')?.scrollTo({ top: 0, behavior: 'smooth' }); };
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
    { icon: ClipboardList, label: 'Data', onClick: () => openFarmTab(farm, 'data') },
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

  const groupName = (id) => farmerGroups.find(g => String(g.id) === String(id))?.name;
  const districtName = (id) => districts.find(d => String(d.id) === String(id))?.name;
  const segBtn = (active) =>
    `inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
      active ? 'bg-white text-emerald-800 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'}`;
  const filterRow = (active, label, onClick, key) => (
    <button key={key} type="button" aria-pressed={active} onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
        active ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50'}`}>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {active && <X aria-hidden="true" size={13} className="shrink-0 text-emerald-700" />}
    </button>
  );
  const shownGroups = farmerGroups.filter(g => !groupQuery.trim() || g.name?.toLowerCase().includes(groupQuery.trim().toLowerCase())).slice(0, 40);
  const shownDistricts = districts.filter(d => !districtQuery.trim() || d.name?.toLowerCase().includes(districtQuery.trim().toLowerCase())).slice(0, 40);
  const activeFilters = (groupFilter ? 1 : 0) + (districtFilter ? 1 : 0);

  // Détail de la ferme choisie (colonne droite sur grand écran, panneau par-dessus sinon)
  const detail = selectedFarm && (
    <>
      <div className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4">
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-lg font-bold uppercase text-white">{selectedFarm.name?.[0] || 'F'}</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-slate-900">{selectedFarm.name}</h2>
          <p className="font-mono text-xs text-slate-500">{selectedFarm.id}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button variant="secondary" icon={Edit2} onClick={() => handleEdit(selectedFarm)} className="min-h-[32px] px-2.5 text-xs">Edit</Button>
            <Button variant="ghost" icon={Trash2} onClick={() => handleDelete(selectedFarm.id, selectedFarm.name)} className="min-h-[32px] px-2.5 text-xs text-red-700 hover:bg-red-50">Delete</Button>
          </div>
        </div>
        <button type="button" onClick={closeDetail} aria-label="Hide details" title="Hide details  ( ] )"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"><X size={18}/></button>
      </div>
      <div className="nk-scroll min-h-0 flex-1 overflow-y-auto">
        <FarmProperties farm={selectedFarm} tab={farmTab} onTab={(t) => setQuery({ farm: selectedFarm.id, tab: t })}
          groupName={groupName(selectedFarm.farmergroup_id)} districtName={districtName(selectedFarm.district_id)}
          onExportPolygon={() => handleExportFarmPolygon(selectedFarm)} onOpenTool={(v) => setMidView(v)} />
      </div>
    </>
  );

  return (
    <div className="light-panel lg:flex lg:h-[calc(100vh-6.25rem)] lg:flex-col">
      <PageHeader icon={Sprout} eyebrow="Farm" title="Farms"
        subtitle={`${formatNumber(totalFarms)} ${search || activeFilters ? 'matching farms' : 'farms registered'} · click a farm to see its details on the right`}
        actions={<Button icon={Plus} onClick={openDrawer}>Create farm</Button>} />

      <div className={`grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)] ${
        panel === 'rail'
          ? (detailPanel === 'rail' ? 'lg:grid-cols-[60px_minmax(0,1fr)_60px] xl:grid-cols-[60px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[60px_minmax(0,1fr)_340px] xl:grid-cols-[60px_minmax(0,1fr)_420px]')
          : (detailPanel === 'rail' ? 'lg:grid-cols-[220px_minmax(0,1fr)_60px] xl:grid-cols-[260px_minmax(0,1fr)_60px]' : 'lg:grid-cols-[220px_minmax(0,1fr)_340px] xl:grid-cols-[260px_minmax(0,1fr)_420px]')}`}>

        {/* ── Colonne gauche : sections dépliables, ou barre d'icônes ── */}
        {panel === 'rail' ? (
          <aside aria-label="Farm panel (collapsed)" className="hidden lg:block lg:self-start">
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              {[
                { k: 'expand', Icon: PanelLeftOpen, label: 'Show panel  ( [ )', onClick: () => setPanel('open') },
                { k: 'actions', Icon: Plus, label: 'Quick actions', onClick: () => openSection('actions') },
                { k: 'filters', Icon: Filter, label: 'Filters', onClick: () => openSection('filters') },
                { k: 'tools', Icon: Wrench, label: 'Farm tools', onClick: () => openSection('tools') },
              ].map(({ k, Icon, label, onClick }) => (
                <button key={k} type="button" onClick={onClick} aria-label={label} title={label}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    k === 'expand' ? 'text-slate-600 hover:bg-slate-100' : 'text-emerald-700 hover:bg-emerald-50'}`}>
                  <Icon aria-hidden="true" size={18} />
                </button>
              ))}
              {activeFilters > 0 && <span className="mt-1 h-2 w-2 rounded-full bg-emerald-600" title="A filter is active" />}
            </div>
          </aside>
        ) : (
          <aside aria-label="Farm panel" className="nk-scroll space-y-3 lg:self-start lg:h-full lg:overflow-y-auto lg:pr-1">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Panel</p>
              <button type="button" onClick={() => setPanel('rail')} title="Hide panel  ( [ )"
                className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:inline-flex">
                <PanelLeftClose aria-hidden="true" size={15}/> Hide
              </button>
            </div>

            <Section id="fsec-actions" title="Quick actions" icon={Plus} open={sections.actions} onToggle={() => toggleSection('actions')}>
              <div className="space-y-2 p-1">
                <Button icon={Plus} onClick={openDrawer} className="w-full">Create farm</Button>
                {/* accept étendu : .csv (lignes seules) ou .geojson/.json (lignes + polygone) */}
                <input ref={fileInputRef} type="file" accept=".csv,.geojson,.json" className="hidden" id="csvUpload"
                  onChange={e => setCsvFile(e.target.files[0] || null)} />
                {csvFile ? (
                  <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium text-emerald-900" title={csvFile.name}>
                      <FolderOpen aria-hidden="true" size={15} className="shrink-0"/> {csvFile.name}
                    </p>
                    <div className="flex gap-1.5">
                      <Button icon={Upload} onClick={handleBulkUpload} className="min-h-[36px] flex-1 px-3">Import</Button>
                      <Button variant="secondary" onClick={() => { setCsvFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="min-h-[36px] px-3">Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="secondary" icon={Upload} onClick={() => fileInputRef.current?.click()} className="w-full"
                    title="CSV (farms only) or GeoJSON (farms with boundaries)">Import CSV / GeoJSON</Button>
                )}
              </div>
            </Section>

            <Section id="fsec-filters" title="Filters" icon={Filter} open={sections.filters} onToggle={() => toggleSection('filters')}
              badge={activeFilters > 0 && <span className="rounded-full bg-emerald-100 px-2 text-xs font-semibold text-emerald-900">{activeFilters}</span>}>
              <div className="space-y-3 p-1">
                <div>
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Cooperative</p>
                  <label htmlFor="group-filter-search" className="sr-only">Search a cooperative</label>
                  <input id="group-filter-search" value={groupQuery} onChange={e => setGroupQuery(e.target.value)} placeholder="Search a cooperative…"
                    className="mb-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                  <div className="nk-scroll max-h-44 overflow-y-auto">
                    {groupFilter && !shownGroups.some(g => String(g.id) === String(groupFilter)) &&
                      filterRow(true, groupName(groupFilter) || `#${groupFilter}`, () => setGroupFilter(''), 'sel')}
                    {shownGroups.map(g => filterRow(String(g.id) === String(groupFilter), g.name,
                      () => setGroupFilter(String(g.id) === String(groupFilter) ? '' : String(g.id)), g.id))}
                    {shownGroups.length === 0 && <p className="px-3 py-2 text-xs text-slate-500">No cooperative matches.</p>}
                  </div>
                </div>
                <div>
                  <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">District</p>
                  <label htmlFor="district-filter-search" className="sr-only">Search a district</label>
                  <input id="district-filter-search" value={districtQuery} onChange={e => setDistrictQuery(e.target.value)} placeholder="Search a district…"
                    className="mb-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20" />
                  <div className="nk-scroll max-h-44 overflow-y-auto">
                    {shownDistricts.map(d => filterRow(String(d.id) === String(districtFilter), d.name,
                      () => setDistrictFilter(String(d.id) === String(districtFilter) ? '' : String(d.id)), d.id))}
                    {shownDistricts.length === 0 && <p className="px-3 py-2 text-xs text-slate-500">No district matches.</p>}
                  </div>
                </div>
              </div>
            </Section>

            <Section id="fsec-tools" title="Farm tools" icon={Wrench} open={sections.tools} onToggle={() => toggleSection('tools')}
              badge={midView !== 'farms' && <span className="rounded-full bg-emerald-100 px-2 text-xs font-semibold text-emerald-900">{{ map: 'Map', data: 'Data', certificates: 'EUDR', groups: 'Cooperatives', ...FARM_TOOLS }[midView]}</span>}>
              <nav aria-label="Farm tools" className="space-y-0.5">
                {[
                  { key: 'farms', label: 'All farms', Icon: Sprout },
                  { key: 'map', label: 'Map of all farms', Icon: Map },
                  { key: 'data', label: 'All farm data', Icon: ClipboardList },
                  { key: 'certificates', label: 'EUDR certificates', Icon: Award },
                  ...(canGroups ? [{ key: 'groups', label: 'Cooperatives', Icon: Users }] : []),
                ].map(({ key, label, Icon }) => {
                  const active = midView === key;
                  return (
                    <button key={key} type="button" aria-current={active ? 'page' : undefined} onClick={() => setMidView(key)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        active ? 'bg-emerald-50 font-semibold text-emerald-900' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'}`}>
                      <Icon aria-hidden="true" size={16} className="text-emerald-700"/> <span className="flex-1">{label}</span>
                    </button>
                  );
                })}
                {midView === 'certificates' && (
                  <div className="ml-7 space-y-0.5 border-l border-slate-200 pl-2">
                    {CERT_TYPES.map(({ key, label, dot }) => (
                      <button key={key} type="button" aria-pressed={certType === key} onClick={() => setMidView('certificates', { cert: key })}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${certType === key ? 'font-semibold text-emerald-900' : 'text-slate-600 hover:text-slate-900'}`}>
                        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} /> {label}
                      </button>
                    ))}
                  </div>
                )}
                <div className="my-1 border-t border-slate-100" />
                <button type="button" onClick={handleExportPolygons}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900">
                  <Download aria-hidden="true" size={16} className="text-emerald-700"/> <span className="flex-1">Export all polygons</span>
                </button>
              </nav>
            </Section>
          </aside>
        )}

        {/* ── Milieu : recherche + fermes ── */}
        <section aria-label="Farms" className="nk-scroll min-w-0 lg:h-full lg:overflow-y-auto lg:pr-1">
          {FARM_TOOLS[midView] && (
            selectedFarm ? (
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
                  <button type="button" onClick={() => setMidView('farms')}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
                    ← <span className="lg:hidden">Farm details</span><span className="hidden lg:inline">All farms</span>
                  </button>
                  <span aria-hidden="true" className="text-slate-300">/</span>
                  <span className="truncate text-sm font-semibold text-slate-900">{selectedFarm.name}</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">{FARM_TOOLS[midView]}</span>
                </div>
                <div key={`${midView}-${selectedFarm.id}`} className="overflow-clip rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {midView === 'farm-map' && <MapView ownerId={selectedFarm.id} ownerType="farmer" geolocation={selectedFarm.geolocation} height="calc(100vh - 14rem)" />}
                  {midView === 'farm-draw' && <MapboxExample ownerId={selectedFarm.id} ownerType="farmer" geolocation={selectedFarm.geolocation} height="calc(100vh - 14rem)" />}
                  {midView === 'farm-eudr' && <FarmReport farmId={selectedFarm.id} />}
                  {midView === 'farm-carbon' && <CarbonReport farmId={selectedFarm.id} />}
                  {midView === 'farm-sentinel' && <SentinelDashboard entityType="farm" entityId={selectedFarm.id} stickyTop="top-16 lg:top-0" />}
                  {midView === 'farm-imagery' && <SentinelDashboard variant="imagery" entityType="farm" entityId={selectedFarm.id} stickyTop="top-16 lg:top-0" />}
                </div>
              </div>
            ) : (
              <EmptyState title="Choose a farm" text="Pick a farm in the list to open this tool."
                action={<Button variant="secondary" onClick={() => setMidView('farms')}>All farms</Button>} />
            )
          )}
          {midView === 'map' && <FarmsMapView />}
          {midView === 'data' && <AllFarmDataView onOpenFarm={(id) => { setDetailPanel('open'); setQuery({ farm: id, tab: 'data' }); }} />}
          {midView === 'groups' && (
            <FarmerGroupManager embedded onChanged={refreshGroups}
              onOpenGroup={(g) => { setGroupFilter(String(g.id)); setMidView('farms'); }} />
          )}
          {midView === 'certificates' && <CertificatesView type={certType} onType={(t) => setMidView('certificates', { cert: t })} />}
          {midView === 'farms' && (
            <>
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
            <div className="flex-1">
              <SearchField id="farm-search" value={search} onChange={handleSearchChange} onClear={clearSearch}
                busy={searching} label="Search farms" placeholder="Search by farmer name, farm ID, NIN or location…  ( / )" />
            </div>
            <div role="group" aria-label="Display" className="inline-flex self-start rounded-xl bg-slate-100 p-1 sm:self-auto">
              <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={segBtn(view === 'grid')}>
                <LayoutGrid aria-hidden="true" size={15}/> Cards
              </button>
              <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')} className={segBtn(view === 'table')}>
                <Rows3 aria-hidden="true" size={15}/> Table
              </button>
            </div>
          </div>

          {activeFilters > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {groupFilter && (
                <button type="button" onClick={() => setGroupFilter('')} aria-label="Remove cooperative filter"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100">
                  {groupName(groupFilter) || 'Cooperative'} <X aria-hidden="true" size={12}/>
                </button>
              )}
              {districtFilter && (
                <button type="button" onClick={() => setDistrictFilter('')} aria-label="Remove district filter"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100">
                  {districtName(districtFilter) || 'District'} <X aria-hidden="true" size={12}/>
                </button>
              )}
            </div>
          )}

          {globalError && (
            <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <AlertTriangle aria-hidden="true" size={15} /> {globalError}
              <button type="button" aria-label="Dismiss" onClick={() => setGlobalError('')} className="ml-auto rounded p-1 text-red-500 hover:text-red-700"><X size={15} /></button>
            </div>
          )}

          {loading && farms.length === 0 ? (
            <ListSkeleton rows={8} />
          ) : farms.length === 0 ? (
            <EmptyState icon={Wheat}
              title={search || activeFilters ? 'No farm matches' : 'No farms yet'}
              text={search || activeFilters ? 'Try another name, farm ID or NIN, or remove a filter.' : 'Create your first farm or import a CSV / GeoJSON file.'}
              action={search || activeFilters
                ? <Button variant="secondary" onClick={() => { clearSearch(); setGroupFilter(''); setDistrictFilter(''); }}>Clear search and filters</Button>
                : <Button icon={Plus} onClick={openDrawer}>Create farm</Button>} />
          ) : view === 'grid' ? (
            <ul aria-busy={loading} className={`grid gap-2.5 transition-opacity ${loading ? 'opacity-60' : ''}`} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
              {farms.map(farm => {
                const active = selectedId === farm.id;
                return (
                  <li key={farm.id} onClick={() => selectFarm(farm)}
                    className={`group relative flex min-w-0 cursor-pointer flex-col rounded-xl border p-2.5 shadow-sm transition-colors focus-within:z-30 ${
                      active ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-600/25' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60'}`}>
                    <div className="flex items-start justify-between gap-1">
                      <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold uppercase ring-1 ring-inset ${
                        active ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-emerald-50 text-emerald-800 ring-emerald-100'}`}>{farm.name?.[0] || 'F'}</span>
                      <div className="nk-icon-menu relative z-10 -mr-1 -mt-1 shrink-0 focus-within:z-40" onClick={(e) => e.stopPropagation()}>
                        <RowActions label={`More actions for ${farm.name}`} menu={farmMenu(farm)} />
                      </div>
                    </div>
                    <div className="mt-2 min-w-0">
                      <button type="button" onClick={(e) => { e.stopPropagation(); selectFarm(farm); }} aria-current={active ? 'true' : undefined}
                        className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-emerald-600">
                        {farm.name}
                      </button>
                      <p className="truncate font-mono text-xs text-slate-500">{farm.id}</p>
                    </div>
                    <p className="mt-2 flex items-center gap-1 truncate border-t border-slate-100 pt-2 text-xs text-slate-600">
                      <MapPin aria-hidden="true" size={12} className="shrink-0 text-slate-400"/>
                      <span className="truncate">{[farm.subcounty, districtName(farm.district_id)].filter(Boolean).join(' · ') || '—'}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div aria-busy={loading} className={`overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm transition-opacity ${loading ? 'opacity-60' : ''}`}>
              <table className="nk-table whitespace-nowrap">
                <thead>
                  <tr>
                    <th scope="col">Farmer</th>
                    <th scope="col">Location</th>
                    <th scope="col">Cooperative</th>
                    <th scope="col">Contact</th>
                    <th scope="col">IDs</th>
                    <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {farms.map((farm) => (
                    <tr key={farm.id} onClick={() => selectFarm(farm)} className={`cursor-pointer ${selectedId === farm.id ? '!bg-emerald-50' : ''}`}>
                      <td>
                        <div className="flex items-center gap-3">
                          <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold uppercase ring-1 ring-inset ${
                            selectedId === farm.id ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-emerald-50 text-emerald-800 ring-emerald-100'}`}>{farm.name?.[0] || 'F'}</span>
                          <div className="min-w-0">
                            <button type="button" onClick={(e) => { e.stopPropagation(); selectFarm(farm); }} aria-current={selectedId === farm.id ? 'true' : undefined}
                              className="rounded text-left font-semibold text-slate-900 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">{farm.name}</button>
                            <p className="font-mono text-xs text-slate-500">{farm.id}</p>
                          </div>
                        </div>
                      </td>
                      <td>{[farm.subcounty, districtName(farm.district_id)].filter(Boolean).join(' · ') || <span className="text-slate-400">—</span>}</td>
                      <td>{groupName(farm.farmergroup_id) || <span className="text-slate-400">—</span>}</td>
                      <td>
                        <p className="text-slate-700">{farm.phonenumber1 || farm.phonenumber || <span className="text-slate-400">—</span>}</p>
                        {farm.gender && <p className="text-xs capitalize text-slate-500">{farm.gender}</p>}
                      </td>
                      <td>
                        {farm.cin && <p className="font-mono text-xs text-slate-700">NIN {farm.cin}</p>}
                        {farm.government_id && <p className="font-mono text-xs text-sky-800">Gov {farm.government_id}</p>}
                        {!farm.cin && !farm.government_id && <span className="text-slate-400">—</span>}
                      </td>
                      <td className="text-right" onClick={(e) => e.stopPropagation()}>
                        <RowActions primary={farmPrimary(farm)} menu={farmMenu(farm)} label={`More actions for ${farm.name}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pagination page={currentPage} totalPages={totalPages} total={totalFarms} perPage={perPage}
            onPage={goToPage} onPerPage={changePerPage} perPageOptions={[12, 24, 48, 96]} noun="farms" />

            </>
          )}

          <p className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Keyboard aria-hidden="true" size={14}/> Shortcuts: <kbd className="rounded border border-slate-200 bg-white px-1">/</kbd> search ·
            <kbd className="rounded border border-slate-200 bg-white px-1">N</kbd> new farm ·
            <kbd className="rounded border border-slate-200 bg-white px-1">[</kbd> <kbd className="rounded border border-slate-200 bg-white px-1">]</kbd> show / hide side panels
          </p>
        </section>

        {/* ── Colonne droite : détail fixe de la ferme choisie, ou barre d'icônes ── */}
        {detailPanel === 'rail' ? (
          <aside aria-label="Farm details (collapsed)" className="hidden lg:block lg:self-start">
            <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              <button type="button" onClick={() => setDetailPanel('open')} aria-label="Show details  ( ] )" title="Show details  ( ] )"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100">
                <PanelRightOpen aria-hidden="true" size={18}/>
              </button>
              {selectedFarm && (
                <>
                  <span aria-hidden="true" title={selectedFarm.name}
                    className="my-1 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-sm font-bold uppercase text-white">{selectedFarm.name?.[0]}</span>
                  {FARM_TABS.map(({ key, label, Icon }) => (
                    <button key={key} type="button" onClick={() => { setDetailPanel('open'); setQuery({ farm: selectedFarm.id, tab: key }); }}
                      aria-label={`${label} of ${selectedFarm.name}`} title={label}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                        key === farmTab ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-100'}`}>
                      <Icon aria-hidden="true" size={18}/>
                    </button>
                  ))}
                </>
              )}
            </div>
          </aside>
        ) : (
          <aside aria-label="Farm details" className="hidden lg:block lg:h-full lg:min-h-0">
            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {selectedFarm ? (
                <div className="flex min-h-0 flex-1 flex-col">{detail}</div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Sprout aria-hidden="true" size={22}/></span>
                  <p className="font-semibold text-slate-900">Choose a farm</p>
                  <p className="mt-1 text-sm text-slate-600">Click a farm to see its details, crop data, map, reports and satellite views here.</p>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* ── Petits écrans : le détail s'ouvre par-dessus ──
          Pas quand un outil de la ferme (carte, rapports, satellite…) est ouvert au milieu :
          sinon le panneau le recouvre ; « ← Farm details » le rouvre. */}
      {showMobileDetail && <div className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden" onClick={() => setQuery({ farm: null, tab: null })}/>}
      {showMobileDetail && (
        <div role="dialog" aria-modal="true" aria-label={`${selectedFarm.name} details`}
          className="fixed right-0 top-0 z-50 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl light-panel nk-font lg:hidden">
          {detail}
        </div>
      )}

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
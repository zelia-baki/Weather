// Formulaire d'une ferme (création / modification), avec le dessin du polygone.
// Partagé par la page Farms et les tampons Digital Trace (compléter une ferme
// sans coordonnées sans quitter le tampon) : un seul formulaire, pas de copie.
import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axiosInstance from '../../axiosInstance';
import Swal from 'sweetalert2';
import * as turf from '@turf/turf';
import { AlertTriangle, Check, ChevronDown, ChevronUp, Edit2, Loader2, MapPin, Plus, X } from 'lucide-react';
import PolygonDrawer from '../mapbox/PolygonDrawer.jsx';
// Ferme existante : même éditeur de contour que l'outil « Draw polygon » de Farms (contour chargé, modifiable)
import MapboxExample from '../mapbox/Mapbox.jsx';

export const EMPTY_FORM = {
  name: '', subcounty: '', district_id: '', farmergroup_id: '',
  geolocation: '', phonenumber1: '', phonenumber2: '', gender: '', cin: '',
  government_id: '', // ★ identifiant officiel délivré par une autorité, optionnel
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

const formFromFarm = (farm) => (farm ? {
  name: farm.name ?? '', subcounty: farm.subcounty ?? '', district_id: farm.district_id ?? '',
  farmergroup_id: farm.farmergroup_id ?? '', geolocation: farm.geolocation ?? '',
  phonenumber1: farm.phonenumber1 ?? farm.phonenumber ?? '', phonenumber2: farm.phonenumber2 ?? '',
  gender: farm.gender ?? '', cin: farm.cin ?? '',
  government_id: farm.government_id ?? '',
} : EMPTY_FORM);

// Listes chargées une fois si la page ne les donne pas
const useList = (given, url, pick) => {
  const [list, setList] = useState(given || []);
  useEffect(() => {
    if (given) { setList(given); return; }
    axiosInstance.get(url).then((r) => setList(pick(r.data) ?? [])).catch(() => {});
  }, [given, url]); // eslint-disable-line react-hooks/exhaustive-deps
  return list;
};

/**
 * open, onClose
 * farm      : la ferme à modifier (objet de /api/farm/…), null pour en créer une
 * onSaved(formData, farmId) : appelé après l'enregistrement
 * focus     : 'geolocation' ouvre directement la carte pour dessiner la parcelle
 * onBoundarySaved()       : le contour d'une ferme existante a été enregistré (et son point recentré)
 * countriesList, districts, farmerGroups : optionnels (chargés sinon)
 */
const FarmFormDrawer = ({ open, farm = null, onClose, onSaved, onBoundarySaved, focus, countriesList: countriesProp, districts: districtsProp, farmerGroups: groupsProp }) => {
  const countriesList = useList(countriesProp, '/api/pays/', (d) => d.pays);
  const districts = useList(districtsProp, '/api/district/', (d) => d.districts);
  const farmerGroups = useList(groupsProp, '/api/farmergroup/', (d) => (Array.isArray(d) ? d : d.farmergroups));
  const currentFarmId = farm?.id || null;

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [drawnPolygon, setDrawnPolygon] = useState(null);   // GeoJSON complet
  const [boundaryNote, setBoundaryNote] = useState('');

  // Contour d'une ferme existante enregistré par l'éditeur : le point de la ferme passe au centre
  const handleBoundarySaved = async (ring) => {
    try {
      const [lng, lat] = turf.centroid(turf.polygon([ring])).geometry.coordinates;
      const geolocation = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      await axiosInstance.post(`/api/farm/${encodeURIComponent(currentFarmId)}/update`, { geolocation });
      setFormData(prev => ({ ...prev, geolocation }));
      setFormErrors(prev => ({ ...prev, geolocation: undefined }));
      setBoundaryNote(`Outline saved — the farm's point is now its centre (${geolocation}).`);
    } catch {
      setBoundaryNote('Outline saved, but the farm point could not be updated — check Geolocation and click Update Farm.');
    }
    await onBoundarySaved?.();
  };

  // À chaque ouverture : la ferme choisie (ou un formulaire vide)
  useEffect(() => {
    if (!open) return;
    setFormData(formFromFarm(farm));
    setFormErrors({});
    setShowMap(focus === 'geolocation');
    setDrawnPolygon(null);
    setBoundaryNote('');
  }, [open, farm]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!String(formData.cin).trim()) e.cin = 'National ID is required';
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
      else {
        const { data } = await axiosInstance.post('/api/farm/create', payload);
        // Le serveur ignore polygon_geojson : le contour dessiné est enregistré à part
        if (drawnPolygon && data?.farm_id) {
          await axiosInstance.put(`/api/points/polygon/farmer/${encodeURIComponent(data.farm_id)}`, {
            coordinates: drawnPolygon.geometry.coordinates[0],
          });
        }
      }
      await onSaved?.(payload, currentFarmId);
      onClose();
      Swal.fire({
        icon: 'success', title: currentFarmId ? 'Farm updated!' : 'Farm created!',
        text: `"${formData.name}" saved.`, timer: 2000, showConfirmButton: false, customClass: { popup: 'rounded-2xl' }
      });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.response?.data?.msg || err.message || 'Could not save.', customClass: { popup: 'rounded-2xl' } });
    } finally { setSubmitting(false); }
  };

  // Portail : le tiroir peut être ouvert depuis un autre formulaire (tampon Digital Trace)
  return createPortal(
    <>
      {/* Drawer backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={showMap ? undefined : onClose}  // bloquer la fermeture quand la carte est ouverte
        />
      )}

      {/* ── DRAWER ──────────────────────────────────────────────────────────── */}
      <div className={`fixed top-0 right-0 h-full z-50 flex flex-col transition-all duration-300 ease-out light-panel
                       bg-white shadow-2xl
                       ${showMap ? 'w-full max-w-5xl' : 'w-full max-w-lg'}
                       ${open ? 'translate-x-0' : 'translate-x-full'}`}>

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
          <button type="button" aria-label="Close" onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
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
                  {boundaryNote && (
                    <div role="status" className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mt-1">
                      <Check size={13} className="text-emerald-600" /> {boundaryNote}
                    </div>
                  )}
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
                  {currentFarmId ? 'Edit Farm Outline' : 'Draw Farm Polygon'}
                </div>
                <div className="text-xs text-gray-400">
                  {currentFarmId
                    ? 'Move or delete the points, then save the outline'
                    : drawnPolygon
                      ? `✅ Polygon ready — centroid auto-filled in geolocation`
                      : 'Draw or use point mode to define the farm boundary'}
                </div>
              </div>

              {/* PolygonDrawer occupe tout l'espace restant */}
              <div className="flex-1 overflow-hidden">
                {currentFarmId ? (
                  <MapboxExample ownerId={currentFarmId} ownerType="farmer"
                    geolocation={formData.geolocation || farm?.geolocation} height="100%"
                    onSaved={handleBoundarySaved} />
                ) : (
                  <PolygonDrawer
                    onChange={handlePolygonChange}
                    fullscreen={false}
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer du drawer */}
        <div className="flex-shrink-0 px-6 py-4 border-t border-gray-100 bg-white flex gap-3">
          <button type="button" onClick={onClose}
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
    </>,
    document.body,
  );
};

export default FarmFormDrawer;

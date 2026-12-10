// ─────────────────────────────────────────────────────────────────────────────
// permissionsConfig.jsx
// Fichier à placer dans : src/components/Users/permissionsConfig.jsx
// Utilise react-icons/fa (déjà installé dans le projet)
// ─────────────────────────────────────────────────────────────────────────────

import { jwtDecode } from 'jwt-decode';
import { FaUsers } from 'react-icons/fa';
import { FaStore } from 'react-icons/fa';
import { FaCloudSun } from 'react-icons/fa';
import { FaWater } from 'react-icons/fa';
import { FaSatelliteDish } from 'react-icons/fa';
import { FaChartBar } from 'react-icons/fa';
import { FaQrcode } from 'react-icons/fa';
import { FaFileContract } from 'react-icons/fa';

export const PERMISSIONS_CONFIG = [
  {
    key: 'farmergroup',
    label: 'Farmer Group',
    Icon: FaUsers,
    description: 'Cooperatives (farmer groups)',
    actions: [
      { key: 'create', label: 'Create groups' },
      { key: 'edit',   label: 'Edit groups' },
      { key: 'delete', label: 'Delete groups' },
      { key: 'assign', label: 'Assign a group to an account' },
    ],
  },
  {
    key: 'store',
    label: 'Store / Products',
    Icon: FaStore,
    description: 'Stores and their products',
    actions: [
      { key: 'stores',   label: 'Manage stores', description: 'Create, edit and delete stores' },
      { key: 'products', label: 'Manage products', description: 'Create, edit and delete products' },
    ],
  },
  {
    key: 'weather_dashboard',
    label: 'Weather Dashboard',
    Icon: FaCloudSun,
    description: 'Weather dashboards, solar and weather maps',
    actions: [
      { key: 'map',     label: 'Map weather' },
      { key: 'history', label: 'Weather history' },
      { key: 'alerts',  label: 'Anomaly alerts & alert messaging' },
      { key: 'solar',   label: 'Weather & solar' },
    ],
  },
  {
    key: 'water_advisory',
    label: 'Water Advisory',
    Icon: FaWater,
    description: 'Irrigation and water advisory maps',
  },
  {
    key: 'sentinel',
    label: 'Sentinel / NDVI',
    Icon: FaSatelliteDish,
    description: 'Satellite indices (NDVI…) from Sentinel Hub',
  },
  {
    key: 'imagery',
    label: 'Sentinel imagery',
    Icon: FaSatelliteDish,
    description: 'True-colour satellite images from Sentinel Hub',
  },
  {
    key: 'reports',
    label: 'Reports (Farm / Carbon / Forest)',
    Icon: FaChartBar,
    description: 'GFW farm, carbon and forest reports',
    actions: [
      { key: 'farm',   label: 'Farm reports (EUDR)' },
      { key: 'forest', label: 'Forest reports' },
      { key: 'carbon', label: 'Carbon reports' },
    ],
  },
  {
    key: 'qr',
    label: 'Digital Trace (QR stamps)',
    Icon: FaQrcode,
    description: 'Traceability stamps and their QR codes',
    actions: [
      { key: 'produce',      label: 'Produce stamps' },
      { key: 'conservation', label: 'Forest conservation stamps' },
      { key: 'export',       label: 'Export stamps' },
      { key: 'fertilizer',   label: 'Fertilizer stamps' },
      { key: 'dashboard',    label: 'Stamp dashboard' },
    ],
  },
  {
    key: 'eudr_dds',
    label: 'EUDR DDS Submission',
    Icon: FaFileContract,
    description: 'EUDR due diligence statements in TRACES',
    actions: [
      { key: 'view',    label: 'See statements', description: 'My statements, search and check in TRACES' },
      { key: 'submit',  label: 'Submit new statements', description: 'Publish a new DDS to TRACES (and duplicate one)' },
      { key: 'amend',   label: 'Amend statements', description: 'Change a DDS already in TRACES' },
      { key: 'retract', label: 'Retract statements', description: 'Withdraw a DDS from TRACES' },
    ],
  },
];

/** Objet permissions avec toutes les clés à false — valeur par défaut */
export const DEFAULT_PERMISSIONS = Object.fromEntries(
  PERMISSIONS_CONFIG.map((p) => [p.key, false])
);

// ─── Droits détaillés : module + actions ─────────────────────────────────────
// Stockés dans le même JSON : { eudr_dds: true, 'eudr_dds.amend': false }.
// Règle (identique au serveur, app/utils/permissions.py) : un admin peut tout ;
// sinon le module doit être activé et l'action ne doit pas être décochée (false).
// Une action jamais réglée est donc permise : les comptes existants gardent tout.

export const actionKey = (module, action) => `${module}.${action}`;

/** perms peut-il faire key ('module' ou 'module.action') ? */
export const can = (perms, key, isAdmin = false) => {
  if (isAdmin) return true;
  const p = perms || {};
  const [module, action] = String(key).split('.');
  if (!p[module]) return false;
  return !action || p[key] !== false;
};

/** Droits du compte connecté (lus dans le jeton). */
export const currentAccess = () => {
  try {
    const sub = jwtDecode(localStorage.getItem('token') || '')?.sub || {};
    return { perms: sub.permissions || {}, isAdmin: Boolean(sub.is_admin) };
  } catch { return { perms: {}, isAdmin: false }; }
};

/** canDo('eudr_dds.amend') pour le compte connecté. */
export const canDo = (key) => { const { perms, isAdmin } = currentAccess(); return can(perms, key, isAdmin); };

/** Libellé lisible d'une clé : « EUDR DDS Submission › Amend statements ». */
export const permissionLabel = (key) => {
  const [module, action] = String(key).split('.');
  const m = PERMISSIONS_CONFIG.find((p) => p.key === module);
  if (!m) return key;
  const a = action && (m.actions || []).find((x) => x.key === action);
  return a ? `${m.label} › ${a.label}` : m.label;
};
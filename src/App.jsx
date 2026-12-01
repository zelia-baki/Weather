import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

// ─── Theme ───────────────────────────────────────────────────────────────────
import ThemeProvider from "./components/ThemeProvider";

// ─── Route guards ─────────────────────────────────────────────────────────────
import ProtectedRoute from './ProtectedRoute.jsx';
import FeatureRoute from './FeatureRoute.jsx';
import { BRAND, isPathAllowed } from './brand.js';

// ─── Layout ───────────────────────────────────────────────────────────────────
import Layout from './components/Layout/Layout.jsx';
import SectionFutur from './components/Layout/SectionFutur.jsx';

// ─── Public pages ─────────────────────────────────────────────────────────────
import Landing from './components/main/Landing.jsx';
import Landipage from './components/main/Landipage.jsx';
import Login from './components/main/Login.jsx';
import Home from './components/main/Home.jsx';
import ContactUs from './components/main/ContactUs.jsx';
import SignUp from './components/main/SignUp.jsx';
import BarNav from './components/main/BarNav.jsx';
import PaymentRequired from './components/main/PaymentRequired.jsx';

// ─── Payment ──────────────────────────────────────────────────────────────────
import PaymentSuccess from './components/Payment/PaymentSuccess.jsx';
import { PaymentCancelled } from './components/Payment/PaymentCancelled.jsx';
import { PaymentError } from './components/Payment/PaymentError.jsx';

// ─── Guest / EUDR ─────────────────────────────────────────────────────────────
import EUDRSubmitForm from './components/Eudr/EUDRSubmitForm.jsx';
import UserCertificate from './components/Eudr/UserStatsCertificate.jsx';
import EUDRSubmitFormForGuest from './components/Guest/EUDRSubmitFormForGuest.jsx';

// ─── Dashboard ────────────────────────────────────────────────────────────────
import UserDash from './components/Dashboard/UserDashBoard.jsx';
import SystemDashboard from './components/Dashboard/SystemDashboard.jsx';
import AlertMessaging from './components/Dashboard/AlertMessaging.jsx';
import WBIIDashboard from './components/Dashboard/WBIIDashboard.jsx';

// ─── Maps ─────────────────────────────────────────────────────────────────────
import MapboxExample from './components/mapbox/Mapbox.jsx';
import MapView from './components/mapbox/MapView.jsx';
import MapViewAll from './components/mapbox/MapViewAll.jsx';
import WaterAdvisory from './components/mapbox/WaterAdvisory.jsx';
import WeathearMapFarm from './components/mapbox/WeatherMapFarm.jsx';
import WeatherDashboard from './components/mapbox/WeatherDasboard.jsx';
import TestMap from './components/mapbox/Test.jsx';
import LocationAdvisory from './components/mapbox/LocationAdvisory.jsx';

// ─── Weather ──────────────────────────────────────────────────────────────────
import WeatherAndSolar from './components/Weather/WeatherAndSolar.jsx';

// ─── Graphs ───────────────────────────────────────────────────────────────────
import Graph from './components/Graph/Graph.jsx';
import GraphCGD from './components/Graph/GraphCGD.jsx';
import GraphPest from './components/Graph/GraphPest.jsx';
import WeatherHistory from './components/Graph/WeatherHistory.jsx';
import Onemonth from './components/Graph/Cgd1mois.jsx';
import PlantingDate from './components/Graph/PlantationDate.jsx';
import Threemonth from './components/Graph/Cgdthree.jsx';

// ─── Farm ─────────────────────────────────────────────────────────────────────
import FarmManager from './components/Farm/FarmManager.jsx';
import FarmDataRedirect from './components/Farm/FarmDataRedirect.jsx';
import Create from './components/Farm/Create.jsx';
import Farmdata from './components/Farm/Farmdata.jsx';

// ─── Crops ────────────────────────────────────────────────────────────────────
import Tabcrop from './components/crop/tabcrop.jsx';
import CropManager from './components/crop/CropManager.jsx';
import CropEdit from './components/crop/CropEdit.jsx';
import StoreProductManager from './components/store/StoreProductManager.jsx';

// ─── Forest ───────────────────────────────────────────────────────────────────
import ForestPage from './components/Forest/Fore/ForestPage.jsx';
import ForestPoint from './components/Forest/Point/ForestPoint.jsx';
import ForestTree from './components/Forest/Tree/ForestTree.jsx';
import TreeManagement from './components/Forest/TreeManagement/TreeManagement.jsx';
import ForestReport from './components/gfw/Reportgen2Forest.jsx';
import CarbonReportForest from './components/gfw/CarbonReportForest.jsx';

// ─── Reports / GFW ────────────────────────────────────────────────────────────
import FarmReport from './components/gfw/FarmReport.jsx';
import CarbonReport from './components/gfw/CarbonReport.jsx';

// ─── Sentinel Hub ─────────────────────────────────────────────────────────────
import SentinelDashboard from './components/Sentinel/SentinelDashboard.jsx';
import ImageryDashboard from './components/Sentinel/ImageryDashboard.jsx'

// ─── Districts ────────────────────────────────────────────────────────────────
import CreateDistrict from './components/District/CreateDistrict.jsx';
import DistrictView from './components/District/DistrictView.jsx';
import DistrictList from './components/District/DistrictList.jsx';
import DistrictEdit from './components/District/DistrictEdit.jsx';

// ─── QR ───────────────────────────────────────────────────────────────────────
import QR from './components/Qr/qr.jsx';
import Produce from './components/Qr/Page/ProduceQrPage.jsx';
import Conservation from './components/Qr/Page/Conservation.jsx';
import Export from './components/Qr/Page/ExportDigitalStamps.jsx';
import Fertilizer from './components/Qr/Page/Fertilizer.jsx';
import QrDashboard from './components/Qr/Page/QrDashboard.jsx';
import QrTrace from './components/Qr/Page/QrTrace.jsx';
// ─── Users ────────────────────────────────────────────────────────────────────
import CreateUsers from './components/Users/CreateUsers.jsx';
import UserManagement from './components/Users/UserManagement.jsx';
import AgentExport from './components/Users/AgentExport.jsx';

// ─── Misc ─────────────────────────────────────────────────────────────────────
import Card from './components/Card/Card.jsx';
import Cardex from './components/Card/Cardex.jsx';
import CategoryManager from './components/Category/CategoryManager.jsx';
import FeatureManager from './components/Features/FeatureManager.jsx';
import CropCalibration from './components/crop/CropCalibration.jsx';
import ForestCalibration from './components/Forest/Calibration/ForestCalibration.jsx';

// ─── Blog ─────────────────────────────────────────────────────────────────────
import BlogAdmin from './components/Blog/BlogAdmin.jsx';
import BlogPublic from './components/Blog/BlogPublic.jsx';

// ─── Shop ─────────────────────────────────────────────────────────────────────
import AuctionsIndex from './components/Auction/AuctionsIndex.jsx';
import AuctionPage from './components/Auction/AuctionPage.jsx';
import AuctionManager from './components/Auction/AuctionManager.jsx';
import LotDetail from './components/Auction/LotDetail.jsx';


// ─── Ecommerce ─────────────────────────────────────────────────────────────────────

import EcoProductManager from './components/Ecommerce/EcoProductManager.jsx';
import CheckoutPage from './components/Shop/CheckoutPage.jsx';
import ShopLayout from './components/Shop/ShopLayout.jsx';
import ShopPage from './components/Shop/ShopPage.jsx';
import ProductDetail from './components/Shop/ProductDetail.jsx';
import OurStory from './components/Shop/OurStory.jsx';
import SalesDashboard from './components/Ecommerce/SalesDashboard.jsx';
import SoldProductsDashboard from './components/Ecommerce/SoldProductsDashboard.jsx';
import OrderManager from './components/Ecommerce/OrderManager.jsx';
import CustomerManager from './components/Ecommerce/CustomerManager.jsx';

//2TUME
import VarietyManager from './components/crop/VarietyManager.jsx';
import ShopLanding from './components/Shop/ShopLanding.jsx';
import TumeLanding from './components/Shop/TumeLanding.jsx';
import LegalPage from './components/Shop/LegalPage.jsx';
import TumeLogin from './components/main/TumeLogin.jsx';
import QualityManager from './components/crop/QualityManager.jsx';


//RECEIPTS
import ReceiptReception from './components/Receipt/ReceiptReception.jsx';
import ReceiptManager from './components/Receipt/ReceiptManager.jsx';
import ReceiptVerify from './components/Receipt/ReceiptVerify.jsx';
import WarehouseDashboard from './components/Receipt/WarehouseDashboard.jsx';
import WarehouseManager from './components/Receipt/WarehouseManager.jsx';
import MembershipManager from './components/Membership/MembershipManager.jsx';
import { MembershipPage, MembershipApply } from './components/Membership/MembershipPage.jsx';
import OtcPage from './components/Otc/OtcPage.jsx';
import OtcManager from './components/Otc/OtcManager.jsx';


import SubscribeCheckout from './components/Shop/SubscribeCheckout.jsx';
import MySubscription from './components/Shop/MySubscription.jsx';
import SubscriptionManager from './components/Ecommerce/SubscriptionManager.jsx';
// PAYS //////
import PriceRegionManager from './components/Ecommerce/PriceRegionManager';

// =============================================================================
// GUARD : AccessDeniedScreen — composant partagé pour tous les refus d'accès
// =============================================================================
const AccessDeniedScreen = ({ title, subtitle, details }) => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    minHeight: '100vh', background: '#050c06',
  }}>
    <div style={{
      background: 'rgba(255,255,255,0.04)', padding: 40, borderRadius: 16,
      maxWidth: 420, textAlign: 'center', border: '1px solid rgba(255,255,255,0.07)',
    }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
      <h2 style={{
        fontFamily: "'Cormorant Garamond', serif", fontSize: 28,
        color: '#e8f0e9', marginBottom: 12,
      }}>
        {title}
      </h2>
      <p style={{
        fontFamily: "'Epilogue', sans-serif", fontSize: 14,
        color: 'rgba(232,240,233,0.5)', marginBottom: 8,
      }}>
        {subtitle}
      </p>
      {details && (
        <p style={{
          fontFamily: "'Epilogue', sans-serif", fontSize: 13,
          color: 'rgba(232,240,233,0.4)', marginBottom: 24,
        }}>
          {details}
        </p>
      )}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
        <button
          onClick={() => window.history.back()}
          style={{
            padding: '10px 20px', borderRadius: 100,
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#e8f0e9', cursor: 'pointer',
            fontFamily: "'Epilogue', sans-serif",
          }}
        >
          Retour
        </button>
        <button
          onClick={() => window.location.href = '/home'}
          style={{
            padding: '10px 20px', borderRadius: 100,
            background: '#22c55e', border: 'none',
            color: '#050c06', fontWeight: 700, cursor: 'pointer',
            fontFamily: "'Epilogue', sans-serif",
          }}
        >
          Accueil
        </button>
      </div>
    </div>
  </div>
);

// =============================================================================
// GUARD : UserTypeRoute
// allowedRoles     : string[]  → rôles autorisés
// requireWbii      : bool      → accès conditionnel au module WBII
// requirePermission: string|null → clé de permission modulaire (JSON permissions)
// =============================================================================
const PERMISSION_LABELS = {
  farmergroup: 'Farmer Group',
  store: 'Store / Produits',
  weather_dashboard: 'Weather Dashboard',
  water_advisory: 'Water Advisory',
  sentinel: 'Sentinel / NDVI',
  reports: 'Rapports',
  qr: 'Module QR Code',
  eudr_dds: 'EUDR DDS Submission',
};

const UserTypeRoute = ({ children, allowedRoles, requireWbii = false, requirePermission = null }) => {
  const token = localStorage.getItem('token');
  if (!token) return <Navigate to="/login" replace />;

  try {
    const { sub } = jwtDecode(token);
    const userType = sub?.user_type || '';
    const isAdmin = sub?.is_admin || false;
    const hasAccessWbii = sub?.has_access_wbii || false;
    const permissions = sub?.permissions || {};

    // ── Cas WBII ─────────────────────────────────────────────────────────────
    if (requireWbii && !isAdmin && !hasAccessWbii) {
      return (
        <AccessDeniedScreen
          title="Restricted Access"
          subtitle="You do not have access to the WBII module."
          details="Please contact your administrator."
        />
      );
    }

    // ── Cas permission modulaire ──────────────────────────────────────────────
    if (requirePermission && !isAdmin && !permissions[requirePermission]) {
      return (
        <AccessDeniedScreen
          title="Module non activé"
          subtitle={`Le module « ${PERMISSION_LABELS[requirePermission] ?? requirePermission} » n'est pas activé sur votre compte.`}
          details="Contactez votre administrateur pour obtenir l'accès."
        />
      );
    }

    // ── Vérification du rôle ─────────────────────────────────────────────────
    // ROLES.ADMIN / WAREHOUSE (['admin']) : seul le flag is_admin compte ; un
    // user_type 'admin' sans is_admin ne doit pas ouvrir les pages d'administration.
    const adminRoute = allowedRoles.length === 1 && allowedRoles[0] === 'admin';
    if (isAdmin || (!adminRoute && allowedRoles.includes(userType))) return children;

    return (
      <AccessDeniedScreen
        title="Accès Réservé"
        subtitle={`Fonctionnalité réservée aux rôles : ${allowedRoles.join(', ')}`}
        details={`Votre rôle : ${userType || 'Non défini'}`}
      />
    );
  } catch {
    localStorage.removeItem('token');
    return <Navigate to="/login" replace />;
  }
};

// =============================================================================
// PAID FEATURES — centralisés ici pour éviter les fautes de frappe
// =============================================================================
export const PAID_FEATURES = {};

// =============================================================================
// RÔLES — centralisés
// =============================================================================
const ROLES = {
  ALL: ['admin', 'weather', 'farmer', 'forest'],
  FARM: ['admin', 'farmer'],
  FOREST: ['admin', 'forest'],
  WEATHER: ['admin', 'weather', 'farmer'],
  ADMIN: ['admin'],
  // Pas encore de user_type 'warehouse' côté backend : admin seulement.
  WAREHOUSE: ['admin'],
};

// =============================================================================
// ROUTE DEFINITIONS
// roles            : string[]     → rôles autorisés (UserTypeRoute)
// adminOnly        : bool         → ProtectedRoute admin uniquement
// requireWbii      : bool         → accès conditionnel WBII
// requirePermission: string|null  → clé permission JSON (ex: 'farmergroup')
// feature          : string       → active FeatureRoute (paiement)
// =============================================================================
const layoutRoutes = [
  // ── Weather ──────────────────────────────────────────────────────────────
  { path: '/wateradvisory', component: <WaterAdvisory />, roles: ROLES.WEATHER, permission: 'water_advisory' },
  { path: '/weathermapfarm', component: <WeathearMapFarm />, roles: ROLES.WEATHER, permission: 'weather_dashboard' },
  { path: '/weatherhistory', component: <WeatherHistory />, roles: ROLES.WEATHER, permission: 'weather_dashboard' },
  { path: '/weatherdas', component: <WeatherDashboard />, roles: ROLES.WEATHER, permission: 'weather_dashboard' },
  { path: '/weatherandsolar', component: <WeatherAndSolar />, roles: ROLES.WEATHER, permission: 'weather_dashboard' },

  // ── Farm ─────────────────────────────────────────────────────────────────
  { path: '/farmmanager', component: <FarmManager />, roles: ROLES.FARM },
  { path: '/farmdatamanager', component: <FarmDataRedirect />, roles: ROLES.FARM },   // intégré à Farms (onglet Data)
  { path: '/createfarm', component: <Create />, roles: ROLES.FARM },
  { path: '/farmdata', component: <Farmdata />, roles: ROLES.FARM },
  // Coopératives intégrées à Farm Manager (?view=groups) ; l'ancienne adresse y mène
  { path: '/farmergroup', component: <Navigate replace to="/farmmanager?view=groups" />, roles: ROLES.FARM, permission: 'farmergroup' },
  { path: '/tabcrop', component: <Tabcrop />, roles: ROLES.FARM },
  { path: '/cropmanage', component: <CropManager />, roles: ROLES.FARM },   // page Crops : cartes + propriétés (variétés, grades, HS, Kc, irrigation)
  { path: '/cropmanager', component: <CropManager />, roles: ROLES.FARM },
  { path: '/cropedit/:id', component: <CropEdit />, roles: ROLES.FARM },
  { path: '/irrigationmanager', component: <Navigate to="/cropmanage?view=irrigation" replace />, roles: ROLES.FARM },   // intégré à la page Crops
  { path: '/cropcoefficientmanager', component: <Navigate to="/cropmanage?view=kc" replace />, roles: ROLES.FARM },
  { path: '/grademanager', component: <Navigate to="/cropmanage?view=grades" replace />, roles: ROLES.FARM },
  { path: '/varietymanager', component: <Navigate to="/cropmanage?view=varieties" replace />, roles: ROLES.FARM },
  { path: '/hscodemanager', component: <Navigate to="/cropmanage?view=hscodes" replace />, roles: ROLES.FARM },
  { path: '/storeProductManager', component: <StoreProductManager />, roles: ROLES.FARM, permission: 'store' },

  // ── Forest ───────────────────────────────────────────────────────────────
  { path: '/forestpage', component: <ForestPage />, roles: ROLES.FOREST },
  { path: '/forestpoint', component: <ForestPoint />, roles: ROLES.FOREST },
  { path: '/foresttree', component: <ForestTree />, roles: ROLES.FOREST },
  { path: '/treemanager', component: <TreeManagement />, roles: ROLES.FOREST },
  { path: '/reportforest', component: <ForestReport />, roles: ROLES.FOREST, permission: 'reports' },
  { path: '/reportcarbonforest', component: <CarbonReportForest />, roles: ROLES.FOREST, permission: 'reports' },

  // ── Shared ───────────────────────────────────────────────────────────────
  { path: '/graph', component: <Graph />, roles: ROLES.ALL },
  { path: '/graphpest', component: <GraphPest />, roles: ROLES.ALL },
  { path: '/graphcgd', component: <GraphCGD />, roles: ROLES.ALL },
  { path: '/onemonth', component: <Onemonth />, roles: ROLES.ALL },
  { path: '/plantingdate', component: <PlantingDate />, roles: ROLES.ALL },
  { path: '/threemonth', component: <Threemonth />, roles: ROLES.ALL },
  { path: '/card', component: <Card />, roles: ROLES.ALL },
  { path: '/cardex', component: <Cardex />, roles: ROLES.ALL },
  { path: '/mapbox', component: <MapboxExample />, roles: ROLES.ALL },
  { path: '/mapview', component: <MapView />, roles: ROLES.ALL },
  { path: '/mapviewall', component: <MapViewAll />, roles: ROLES.ALL },

  // Districts
  { path: '/district', component: <CreateDistrict />, roles: ROLES.ALL },
  { path: '/districts/:id/view', component: <DistrictView />, roles: ROLES.ALL },
  { path: '/districts', component: <DistrictList />, roles: ROLES.ALL },
  { path: '/districts/:id/edit', component: <DistrictEdit />, roles: ROLES.ALL },

  // QR
  { path: '/qr', component: <QR />, roles: ROLES.ALL, permission: 'qr' },
  { path: '/qrproduce', component: <Produce />, roles: ROLES.ALL, permission: 'qr' },
  { path: '/qrconservation', component: <Conservation />, roles: ROLES.ALL, permission: 'qr' },
  { path: '/qrfertilizer', component: <Fertilizer />, roles: ROLES.ALL, permission: 'qr' },
  { path: '/qrexport', component: <Export />, roles: ROLES.ALL, permission: 'qr' },
  { path: '/qrdashboard', component: <QrDashboard />, roles: ROLES.ALL, permission: 'qr' },

  // Reports
  { path: '/reportfarmer', component: <FarmReport />, roles: ROLES.ALL, permission: 'reports' },
  { path: '/reportcarbon', component: <CarbonReport />, roles: ROLES.ALL, permission: 'reports' },

  // Sentinel
  { path: '/sentinel/farm/:farmId', component: <SentinelDashboard entityType="farm" />, roles: ROLES.FARM, permission: 'sentinel' },
  { path: '/sentinel/forest/:forestId', component: <SentinelDashboard entityType="forest" />, roles: ROLES.FOREST, permission: 'sentinel' },
  { path: '/imagery/farm/:farmId', component: <ImageryDashboard entityType="farm" />, roles: ROLES.FARM, permission: 'imagery' },
  { path: '/imagery/forest/:forestId', component: <ImageryDashboard entityType="forest" />, roles: ROLES.FOREST, permission: 'imagery' },

  // Users
  { path: '/createUsers', component: <CreateUsers />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/usermanager', component: <UserManagement />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/agentexport', component: <AgentExport />, roles: ROLES.ADMIN, adminOnly: true },

  // Blog
  { path: '/blogadmin', component: <BlogAdmin />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/blogpublic', component: <BlogPublic />, roles: ROLES.ALL },

  // Category
  { path: '/categorymanager', component: <CategoryManager />, roles: ROLES.ALL },

  // Dashboard
  // Dashboard de tout le système (vue d'ensemble /api/dashboard/overview) ; l'ancien reste accessible
  { path: '/userDash', component: <SystemDashboard />, roles: ROLES.ALL },
  { path: '/userDash/classic', component: <UserDash />, roles: ROLES.ALL },
  { path: '/alertmessage', component: <AlertMessaging />, roles: ROLES.ALL },

  // EUDR
  { path: '/EUDRSubmission', component: <EUDRSubmitForm />, roles: ROLES.ALL, permission: 'eudr_dds' },
  { path: '/stats-certificate', component: <UserCertificate />, roles: ROLES.ALL },

  // Admin only
  { path: '/featuresManager', component: <FeatureManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/cropcalibration', component: <CropCalibration />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/forestcalibration', component: <ForestCalibration />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/locationadvisory', component: <LocationAdvisory />, roles: ROLES.ADMIN, adminOnly: true },

  // WBII
  { path: '/wbiidashboard', component: <WBIIDashboard />, roles: ROLES.ALL, requireWbii: true },
  //Ecommerce
  { path: '/ecoshopmanager', component: <EcoProductManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/auctionmanager', component: <AuctionManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/salesdashboard', component: <SalesDashboard />,        roles: ROLES.ADMIN, adminOnly: true },
  { path: '/soldproducts',   component: <SoldProductsDashboard />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/ordermanager', component: <OrderManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/customermanager', component: <CustomerManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/qualitymanager', component: <QualityManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/receipts/new', component: <ReceiptReception />, roles: ROLES.WAREHOUSE },
  { path: '/receipts',     component: <ReceiptManager />,   roles: ROLES.WAREHOUSE },
  { path: '/receipts/new', component: <ReceiptReception />, roles: ROLES.WAREHOUSE },
  { path: '/warehousedashboard', component: <WarehouseDashboard />, roles: ROLES.WAREHOUSE },
    // ── 2tume — commodity exchange ──
  { path: '/2tume/receipts',      component: <ReceiptManager />,      roles: ROLES.WAREHOUSE },
  { path: '/2tume/receipts/new',  component: <ReceiptReception />,    roles: ROLES.WAREHOUSE },
  { path: '/2tume/dashboard',     component: <WarehouseDashboard />,  roles: ROLES.WAREHOUSE },
  { path: '/2tume/quality',       component: <QualityManager />,      roles: ROLES.ADMIN, adminOnly: true },
  { path: '/2tume/varieties',     component: <VarietyManager />,      roles: ROLES.FARM },
  { path: '/2tume/warehouses', component: <WarehouseManager />, roles: ROLES.WAREHOUSE },
  { path: '/2tume/members',    component: <MembershipManager />, roles: ROLES.ADMIN, adminOnly: true },
  { path: '/2tume/otc',        component: <OtcManager />,        roles: ROLES.ADMIN, adminOnly: true },


    { path: '/subscriptionmanager', component: <SubscriptionManager />, roles: ROLES.ADMIN, adminOnly: true },

];

// =============================================================================
// GUARD : BrandGate
// Une route hors du périmètre du domaine courant (cf. brand.js) renvoie à
// l'accueil de la marque. Sur nkusu.com tout passe.
// =============================================================================
const BrandGate = ({ children }) => {
  const { pathname } = useLocation();
  if (pathname !== '/' && !isPathAllowed(pathname)) {
    return <Navigate to={BRAND.home} replace />;
  }
  return children;
};

// =============================================================================
// APP
// =============================================================================
function App() {
  return (
    <BrowserRouter>
      <ThemeProvider />
      <BrandGate>
      <Routes>
        {/* ── Routes publiques ── */}
{/* ── Routes publiques ── */}
        {/* On 2tume.com "/" is the storefront landing (inside ShopLayout, below). */}
        {!BRAND.landingIsShop && <Route path="/" element={<Landipage />} />}
        <Route path="/landipage"              element={<Landing />} />
        <Route path="/login"                  element={BRAND.key === '2tume' ? <TumeLogin /> : <Login />} />
        <Route path="/contactus"              element={<ContactUs />} />
        <Route path="/signup"                 element={<SignUp />} />
        <Route path="/barnav"                 element={<BarNav />} />
        <Route path="/payment-required"       element={<PaymentRequired />} />
        <Route path="/EUDRSubmissionForGuest" element={<EUDRSubmitFormForGuest />} />
        <Route path="/sectionfutur"           element={<SectionFutur />} />
        <Route path="/test"                   element={<TestMap />} />

        {/* ── Payment callbacks ── */}
        <Route path="/payment/success"   element={<PaymentSuccess />} />
        <Route path="/payment/cancelled" element={<PaymentCancelled />} />
        <Route path="/payment/error"     element={<PaymentError />} />
        {/* Storefront landing: same header, cart and footer as the shop. */}
        <Route element={<ShopLayout />}>
          {/* 2tume has its own landing (the exchange); Nkusu keeps ShopLanding. */}
          <Route path="/welcome" element={BRAND.key === '2tume' ? <TumeLanding /> : <ShopLanding />} />
          {BRAND.landingIsShop && <Route path="/" element={BRAND.key === '2tume' ? <TumeLanding /> : <ShopLanding />} />}
          {/* Legal pages, linked from the storefront footer */}
          <Route path="/privacy" element={<LegalPage doc="privacy" />} />
          <Route path="/terms" element={<LegalPage doc="terms" />} />
          {/* Exchange membership: overview and application (filled in by the applicant) */}
          {BRAND.key === '2tume' && <Route path="/membership" element={<MembershipPage />} />}
          {BRAND.key === '2tume' && <Route path="/membership/apply" element={<MembershipApply />} />}
          {/* OTC market: negotiated spot deals between verified members (2tume only, like membership) */}
          {BRAND.key === '2tume' && <Route path="/otc" element={<OtcPage />} />}
        </Route>

        {/* ── Boutique et enchères : même coquille ── */}
        <Route path="/shop" element={<ShopLayout />}>
          <Route index element={<ShopPage />} />
          <Route path=":id" element={<ProductDetail />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="ourstory" element={<OurStory />} />
          <Route path="payment/success"   element={<PaymentSuccess />} />
          <Route path="payment/cancelled" element={<PaymentCancelled />} />
          <Route path="payment/error"     element={<PaymentError />} />
          <Route path="subscribe/:id" element={<SubscribeCheckout />} />
          <Route path="subscription/:token" element={<MySubscription />} />
        </Route>

        <Route element={<ShopLayout />}>
          <Route path="/auctions"        element={<AuctionsIndex />} />
          <Route path="/auction/lot/:id" element={<LotDetail />} />
          <Route path="/auction/:slug"   element={<AuctionPage />} />
          
        </Route>

        {/* Retours DPO de caution : pages de transit, sans navigation */}
        <Route path="/auction/deposit/success"   element={<PaymentSuccess />} />
        <Route path="/auction/deposit/cancelled" element={<PaymentCancelled />} />
        <Route path="/auction/deposit/error"     element={<PaymentError />} />

                {/* ── Pour 2TUME ── */}

        <Route element={<ShopLayout />}>
          <Route path="/verify"         element={<ReceiptVerify />} />
          <Route path="/verify/:serial" element={<ReceiptVerify />} />
          {/* Public page of a QR receipt: the printed QR only holds this link */}
          <Route path="/trace/:hash"    element={<QrTrace />} />
        </Route>
        {/*Price region */}
        <Route path="/priceregions" element={<PriceRegionManager />} />
        {/* ── Home protégé ── */}
        <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        

        {/* ── Routes protégées avec rôles + permissions ── */}
        {layoutRoutes.map(({
          path,
          component,
          roles,
          adminOnly = false,
          feature,
          requireWbii = false,
          permission = null,
        }) => (
          <Route
            key={path}
            path={path}
            element={
              <ProtectedRoute adminOnly={adminOnly}>
                <UserTypeRoute
                  allowedRoles={roles}
                  requireWbii={requireWbii}
                  requirePermission={permission}
                >
                  {feature ? (
                    <FeatureRoute feature={feature}>
                      <Layout>{component}</Layout>
                    </FeatureRoute>
                  ) : (
                    <Layout>{component}</Layout>
                  )}
                </UserTypeRoute>
              </ProtectedRoute>
            }
          />
        ))}
      </Routes>
      </BrandGate>
    </BrowserRouter>
  );
}

export default App;
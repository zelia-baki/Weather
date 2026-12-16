import React, { useEffect, useState, useMemo, useRef } from "react";
import { can } from "../Users/permissionsConfig";
import { Link, useLocation } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import { MdManageAccounts, MdDashboard, MdHistory, MdOutlineWaterDrop,
         MdOutlineWbSunny, MdOutlineWarningAmber, MdOutlineSms,
         MdOutlineShoppingCart, MdOutlineGavel } from "react-icons/md";  // ← MdOutlineShoppingCart added
import { FiLogOut, FiMenu, FiX, FiChevronDown } from "react-icons/fi";
import { FaTree, FaCloudSun, FaQrcode, FaFileContract, FaCrown, FaUser } from "react-icons/fa";
import { TbPlant2, TbMap2, TbChartBar, TbTag, TbPackages } from "react-icons/tb";
import { RiPlantLine, RiMapPinLine } from "react-icons/ri";
import { BsCalendarDate, BsShop , BsGlobe } from "react-icons/bs";
import { GiFarmer, GiForestCamp, GiWheat } from "react-icons/gi";
import { LuTreePine, LuScanLine } from "react-icons/lu";
import parrot from "../img/parrot.jpg";
import { BRAND, isMenuVisible, isPathAllowed } from "../../brand";

// ─── Role badge config ────────────────────────────────────────
const ROLE_META = {
  weather: { Icon: FaCloudSun,  label: "Weather", color: "bg-sky-100 text-sky-700" },
  farmer:  { Icon: GiFarmer,    label: "Farmer",  color: "bg-emerald-100 text-emerald-700" },
  forest:  { Icon: LuTreePine,  label: "Forest",  color: "bg-green-100 text-green-700" },
  admin:   { Icon: FaCrown,     label: "Admin",   color: "bg-amber-100 text-amber-700" },
};

// ─── Nav menu definitions ─────────────────────────────────────
// permissions: JSON object from JWT (sub.permissions), e.g.:
// { farmergroup: true, store: true, weather_dashboard: true, water_advisory: false, sentinel: true, ... }
const buildMenus = (isAdmin, role, permissions = {}, hasWbii = false) => {
  const isFarmer = isAdmin || role === "farmer";
  const isForest = isAdmin || role === "forest";
  const isAll    = isAdmin || ["weather", "farmer", "forest"].includes(role);

  // ── Weather modular permissions ─────────────────────────────
  const weatherPerms = {
    weather_dashboard: isAdmin || !!permissions.weather_dashboard,
    water_advisory:    isAdmin || !!permissions.water_advisory,
  };

  const isWeather =
    isAdmin ||
    role === "weather" ||
    Object.values(weatherPerms).some(Boolean);

  // ── Farm modular permissions ────────────────────────────────
  const hasStore        = isAdmin || !!permissions.store;
  const hasEudrDds      = isAdmin || !!permissions.eudr_dds;

  return [
    {
      id: "forest", label: "Forest", Icon: LuTreePine,
      show: isForest,
      items: [
        { label: "Forest Data",  href: "/forestpage",  Icon: GiForestCamp },
        { label: "Tree Manager", href: "/treemanager", Icon: FaTree },
        ...(isAdmin ? [{ label: "Forest Calibration", href: "/forestcalibration", Icon: LuTreePine }] : []),
      ],
    },
    {
      id: "farm", label: "Farm", Icon: GiFarmer,
      show: isFarmer,
      items: [
        // Farmer Group : les coopératives se gèrent dans Farm Manager (outil « Cooperatives »)
        { label: "Farm Manager",  href: "/farmmanager",         Icon: RiPlantLine },
        // Crop : variétés, grades, catégories, codes HS, Kc et irrigation se gèrent dans la page Crops
        { label: "Crop",          href: "/cropmanage",          Icon: GiWheat },
        { label: "District",      href: "/district",            Icon: TbMap2 },
        { label: "View All",      href: "/mapviewall",          Icon: RiMapPinLine, state: { owner_type: "farmer" } },
        ...(hasStore ? [{ label: "Store", href: "/storeProductManager", Icon: BsShop }] : []),
      ],
    },
    {
      id: "digital", label: "Digital Trace", Icon: LuScanLine,
      show: isAll && can(permissions, "qr", isAdmin),
      items: [
        { label: "Produce Stamps",             href: "/qrproduce",      Icon: FaQrcode,   perm: "qr.produce" },
        { label: "Forest Conservation Stamps", href: "/qrconservation", Icon: FaTree,     perm: "qr.conservation" },
        { label: "Export Stamps",              href: "/qrexport",       Icon: LuScanLine, perm: "qr.export" },
        { label: "Fertilizer Stamps",          href: "/qrfertilizer",   Icon: TbPlant2,   perm: "qr.fertilizer" },
      ].filter((i) => can(permissions, i.perm, isAdmin)),
    },
    {
      id: "ecommerce", label: "E-commerce", Icon: BsShop,
      show: isAdmin,
      items: [
        { label: "Sales",                href: "/salesdashboard", Icon: TbChartBar },
        { label: "Products sold",        href: "/soldproducts",   Icon: TbPackages },
        { label: "Product Manager",      href: "/ecoshopmanager", Icon: MdOutlineShoppingCart },
        { label: "Shop (customer view)", href: "/shop",           Icon: BsShop },
        { label: "Auctions (public)",    href: "/auctions",       Icon: MdOutlineGavel },
        { label: "Auction Manager",      href: "/auctionmanager", Icon: MdOutlineGavel },
        { label: "Orders", href: "/ordermanager", Icon: TbPackages },
        { label: "Subscriptions", href: "/subscriptionmanager", Icon: BsCalendarDate },
        { label: "Regional prices", href: "/priceregions", Icon: BsGlobe },
        { label: "Buyers", href: "/customermanager", Icon: TbPackages },

      ],
    },
        {
      id: "exchange", label: "Exchange", Icon: TbPackages,
      show: isAdmin,
      items: [
        { label: "Quality & Grades",    href: "/2tume/quality",    Icon: TbTag },
        { label: "Varieties",           href: "/2tume/varieties",  Icon: TbPlant2 },
        { label: "Buyers (verification)", href: "/2tume/members", Icon: MdManageAccounts },
            ],
    },
    {
      id: "weather", label: "Weather", Icon: FaCloudSun,
      show: isWeather,
      items: [
        ...(can(permissions, "weather_dashboard.map", isAdmin) ? [{ label: "Map Weather", href: "/weathermapfarm", Icon: TbMap2 }] : []),
        ...(can(permissions, "weather_dashboard.history", isAdmin) ? [{ label: "Weather History", href: "/weatherhistory", Icon: MdHistory }] : []),
        { label: "HDD & CDD",         href: "/onemonth",          Icon: MdOutlineWbSunny },
        { label: "GDD for Pest",      href: "/graphpest",         Icon: TbChartBar },
        { label: "Planting Date",     href: "/plantingdate",      Icon: BsCalendarDate },
        ...(can(permissions, "weather_dashboard.alerts", isAdmin) ? [
          { label: "Anomaly Alert",   href: "/weatherdas",        Icon: MdOutlineWarningAmber },
          { label: "Alert Messaging", href: "/alertmessage",      Icon: MdOutlineSms },
        ] : []),
        ...(weatherPerms.water_advisory ? [
          { label: "Water Advisory",  href: "/wateradvisory",     Icon: MdOutlineWaterDrop },
        ] : []),
        ...(isAdmin ? [{ label: "Location Advisory", href: "/locationadvisory",  Icon: RiMapPinLine }] : []),
      ],
    },
    {
      id: "dashboard", label: "Dashboard", Icon: MdDashboard,
      show: isAll,
      items: [
        { label: "Dashboard",      href: "/userDash",      Icon: MdDashboard },
        { label: "My purchases",   href: "/mypurchases",   Icon: TbTag },
        ...(isAdmin || hasWbii ? [{ label: "WBII Dashboard", href: "/wbiidashboard", Icon: TbChartBar }] : []),
        ...(isAdmin ? [{ label: "Admin Blog", href: "/blogadmin", Icon: FaFileContract }] : []),
        { label: "Public Blog",    href: "/blogpublic",    Icon: FaFileContract },
      ],
    },
    {
      id: "eudr", label: "DDS", Icon: FaFileContract,
      show: hasEudrDds,
      items: [
        { label: "DDS Submission", href: "/EUDRSubmission", Icon: FaFileContract },
      ],
    },
    {
      // A dropdown rather than loose header links: on a laptop the loose links
      // were pushed off-screen by the menus, so admins could not reach Features.
      id: "admin", label: "Admin", Icon: FaCrown,
      show: isAdmin,
      items: [
        { label: "Users",         href: "/usermanager",     Icon: MdManageAccounts },
        { label: "Features",      href: "/featuresManager", Icon: TbTag },
        { label: "Crop calibration", href: "/cropcalibration", Icon: TbPlant2 },
        { label: "Forest calibration", href: "/forestcalibration", Icon: LuTreePine },
        { label: "Agents export", href: "/agentexport",     Icon: MdManageAccounts },
      ],
    },
  ]
    // Sur 2tume.com : seuls les blocs et les liens du périmètre de la marque.
    .filter((m) => m.show && isMenuVisible(m.id))
    .map((m) => ({ ...m, items: m.items.filter((i) => isPathAllowed(i.href)) }))
    .filter((m) => m.items.length > 0);
};

// ─── Desktop dropdown ─────────────────────────────────────────
const DesktopDropdown = ({ menu, active, onEnter, onLeave }) => {
  const location = useLocation();
  const isActive = menu.items.some((i) => i.href === location.pathname);

  return (
    <div
      className="relative"
      onMouseEnter={() => onEnter(menu.id)}
      onMouseLeave={() => onLeave(menu.id)}
    >
      <button
        onClick={() => onEnter(menu.id)}
        aria-expanded={active}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium
          transition-all duration-200
          ${isActive
            ? "bg-white/20 text-white"
            : "text-white/85 hover:text-white hover:bg-white/10"}`}
      >
        <menu.Icon className="hidden 2xl:block text-base shrink-0" />
        <span className="whitespace-nowrap">{menu.label}</span>
        <FiChevronDown
          className={`text-xs transition-transform duration-200 ${active ? "rotate-180" : ""}`}
        />
      </button>

      {active && (
        <div
          className={`dropdown absolute top-full ${menu.id === "admin" ? "right-0" : "left-0"} mt-1 w-56 bg-white rounded-xl
                     shadow-2xl border border-gray-100 overflow-hidden z-50`}
          style={{ animation: "fadeInDown 0.15s ease" }}
        >
          {menu.items.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              state={item.state}
              className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors duration-150
                ${location.pathname === item.href
                  ? "bg-teal-50 text-teal-700 font-semibold"
                  : "text-gray-600 hover:bg-teal-50 hover:text-teal-700"}`}
            >
              <item.Icon className="text-base shrink-0 opacity-60" />
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Mobile accordion ─────────────────────────────────────────
const MobileAccordion = ({ menu, open, onToggle, onNavigate }) => {
  const location = useLocation();
  return (
    <div className="border-b border-white/10 last:border-0">
      <button
        onClick={() => onToggle(menu.id)}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-4 py-3 min-h-[44px] text-white/90 text-sm font-medium"
      >
        <span className="flex items-center gap-2.5">
          <menu.Icon className="text-base opacity-80" />
          {menu.label}
        </span>
        <FiChevronDown
          className={`text-xs transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="bg-white/5 pb-1">
          {menu.items.map((item) => (
            <Link
              key={item.href}
              to={item.href}
              state={item.state}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 px-6 py-3 text-sm transition-colors
                ${location.pathname === item.href
                  ? "text-teal-300 font-semibold"
                  : "text-white/65 hover:text-white"}`}
            >
              <item.Icon className="text-base shrink-0 opacity-60" />
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── 2tume colours for every admin page ───────────────────────
// The admin pages are written with Nkusu's Tailwind greens and teals (hundreds
// of classes over ~30 pages). On 2tume, inside .tm-admin only, the BRAND uses
// of those colours become orange and navy: solid action buttons, teal accents,
// focus rings. Light green status badges ("Paid", "Verified") stay green: there
// green means "OK", not "Nkusu".
const ORANGE = "#d24e0c", ORANGE_DARK = "#b5420a", ORANGE_TINT = "#fdf1ea", ORANGE_LINE = "rgba(210,78,12,0.35)";
const solid = ["emerald-600", "green-600", "teal-600", "teal-500", "emerald-500"];
const solidHover = ["emerald-700", "green-700", "teal-700", "teal-800", "emerald-800", "green-800"];
const TUME_ADMIN_CSS = `
  ${solid.map(c => `.tm-admin .bg-${c}`).join(", ")} { background-color: ${ORANGE} !important; }
  ${solidHover.map(c => `.tm-admin .bg-${c}, .tm-admin .hover\\:bg-${c}:hover`).join(", ")} { background-color: ${ORANGE_DARK} !important; }
  .tm-admin .text-teal-600, .tm-admin .text-teal-700, .tm-admin .text-teal-800,
  .tm-admin .hover\\:text-teal-700:hover, .tm-admin .hover\\:text-teal-800:hover { color: ${ORANGE_DARK} !important; }
  .tm-admin .bg-teal-50, .tm-admin .hover\\:bg-teal-50:hover, .tm-admin .bg-teal-100 { background-color: ${ORANGE_TINT} !important; }
  .tm-admin .border-teal-200, .tm-admin .border-teal-300, .tm-admin .border-teal-500, .tm-admin .border-teal-600,
  .tm-admin .border-emerald-600, .tm-admin .border-green-600 { border-color: ${ORANGE_LINE} !important; }
  .tm-admin .focus\\:ring-emerald-400:focus, .tm-admin .focus\\:ring-emerald-500:focus, .tm-admin .focus\\:ring-green-500:focus,
  .tm-admin .focus\\:ring-green-400:focus, .tm-admin .focus\\:ring-teal-400:focus, .tm-admin .focus\\:ring-teal-500:focus {
    --tw-ring-color: rgba(210,78,12,0.45) !important; }
  .tm-admin .focus\\:border-teal-500:focus, .tm-admin .focus\\:border-emerald-500:focus, .tm-admin .focus\\:border-teal-600:focus {
    border-color: ${ORANGE} !important; }
  .tm-admin .accent-emerald-600, .tm-admin input[type="checkbox"], .tm-admin input[type="radio"] { accent-color: ${ORANGE}; }
`;

// Pages hors du style « nk-ui » : Weather, Exchange et E-commerce gardent le leur.
const LEGACY_UI_PATHS = [
  '/weathermapfarm', '/weatherhistory', '/weatherdas', '/weatherandsolar', '/wateradvisory',
  '/locationadvisory', '/alertmessage', '/onemonth', '/threemonth', '/graph', '/graphpest',
  '/graphcgd', '/plantingdate',
  '/2tume', '/receipts', '/warehousedashboard',
  '/salesdashboard', '/soldproducts', '/ecoshopmanager', '/shop', '/auctions', '/auction',
  '/auctionmanager', '/ordermanager', '/subscriptionmanager', '/priceregions', '/customermanager',
];
const usesNkUi = (pathname) =>
  !LEGACY_UI_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'));

// ─── Main Layout ──────────────────────────────────────────────
// 2tume back office: navy and orange instead of Nkusu's teal (see TUME_ADMIN_CSS).
const TUME = BRAND.key === "2tume";

const Layout = ({ children }) => {
  const [userRole,       setUserRole]       = useState(null);
  const [isAdmin,        setIsAdmin]        = useState(false);
  const [permissions,    setPermissions]    = useState({});
  const [hasWbii,        setHasWbii]        = useState(false);
  const [openMenu,       setOpenMenu]       = useState(null);
  const [mobileOpen,     setMobileOpen]     = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(null);
  const hoverTimeout = useRef(null);
  const location = useLocation();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const decoded = jwtDecode(token);
        setUserRole(decoded.sub?.user_type || "");
        setIsAdmin(decoded.sub?.is_admin   || false);
        setPermissions(decoded.sub?.permissions || {});
        setHasWbii(!!decoded.sub?.has_access_wbii);
      } catch {
        localStorage.removeItem("token");
      }
    }
  }, []);

  const menus = useMemo(
    () => buildMenus(isAdmin, userRole, permissions, hasWbii),
    [isAdmin, userRole, permissions, hasWbii]
  );

  const handleEnter = (id) => {
    clearTimeout(hoverTimeout.current);
    setOpenMenu(id);
  };
  const handleLeave = () => {
    hoverTimeout.current = setTimeout(() => setOpenMenu(null), 180);
  };

  const handleLogOut = () => {
    localStorage.removeItem("token");
    sessionStorage.clear();
    window.location.href = "/login";
  };

  const meta     = isAdmin ? ROLE_META.admin : (ROLE_META[userRole] || { Icon: FaUser, label: userRole || "User", color: "bg-gray-100 text-gray-600" });
  const RoleIcon = meta.Icon;

  return (
    <div className={`bg-gray-50 min-h-screen${TUME ? " tm-admin" : ""}`}>

      {/* ══ HEADER ═══════════════════════════════════════════════ */}
      <header className={`sticky top-0 z-50 shadow-lg nk-font ${TUME
        ? "bg-gradient-to-r from-[#0b1b2b] via-[#12283d] to-[#0b1b2b] border-b-2 border-[#d24e0c]"
        : "bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-800"}`}>
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

          {/* Logo */}
          <Link to={BRAND.home} className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-white/30
                            group-hover:ring-white/60 transition-all duration-300 shadow-md">
              <img src={parrot} alt={BRAND.name} className="w-full h-full object-cover" />
            </div>
            <span className={`text-white font-bold text-lg tracking-tight transition-colors duration-200
                             ${TUME ? "group-hover:text-[#ffb072]" : "group-hover:text-teal-200"}`}>
              {BRAND.name}
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden xl:flex items-center gap-0.5 flex-1 min-w-0 justify-center">
            {menus.map((menu) => (
              <DesktopDropdown
                key={menu.id}
                menu={menu}
                active={openMenu === menu.id}
                onEnter={handleEnter}
                onLeave={handleLeave}
              />
            ))}
          </nav>

          {/* Desktop right */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            {(userRole || isAdmin) && (
              <span className={`hidden 2xl:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${meta.color}`}>
                <RoleIcon className="text-sm" />
                {meta.label}
              </span>
            )}
            {TUME && (
              <Link to="/" className="flex items-center gap-1.5 text-white/80 hover:text-white text-sm font-medium px-3 py-1.5
                                      rounded-lg transition-all duration-200 hover:bg-white/10">
                View site
              </Link>
            )}
            <button
              onClick={handleLogOut}
              className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white
                         text-sm font-medium px-3 py-1.5 rounded-lg transition-all duration-200
                         border border-white/20 hover:border-white/40"
            >
              <FiLogOut />
              <span>Log Out</span>
            </button>
          </div>

          {/* Mobile right */}
          <div className="flex xl:hidden items-center gap-2">
            {(userRole || isAdmin) && (
              <span className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${meta.color}`}>
                <RoleIcon className="text-sm" />
                <span className="hidden sm:inline">{meta.label}</span>
              </span>
            )}
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="text-white p-2.5 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <FiX size={22} /> : <FiMenu size={22} />}
            </button>
          </div>
        </div>

        {/* ══ MOBILE DRAWER ════════════════════════════════════════ */}
        {mobileOpen && (
          <div className={`xl:hidden border-t border-white/10 backdrop-blur-sm max-h-[80vh] overflow-y-auto
                          ${TUME ? "bg-[#0b1b2b]" : "bg-teal-800/97"}`}>
            {(userRole || isAdmin) && (
              <div className="px-4 py-3 border-b border-white/10">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${meta.color}`}>
                  <RoleIcon className="text-sm" />
                  {meta.label}
                </span>
              </div>
            )}

            {menus.map((menu) => (
              <MobileAccordion
                key={menu.id}
                menu={menu}
                open={mobileExpanded === menu.id}
                onToggle={(id) => setMobileExpanded((v) => (v === id ? null : id))}
                onNavigate={() => { setMobileOpen(false); setMobileExpanded(null); }}
              />
            ))}


            <div className="px-4 py-3 border-t border-white/10">
              <button
                onClick={handleLogOut}
                className="w-full flex items-center justify-center gap-2 bg-white/10
                           hover:bg-white/20 text-white text-sm font-medium px-4 py-2.5
                           rounded-lg transition-all border border-white/20"
              >
                <FiLogOut /> Log Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ══ PAGE CONTENT ═════════════════════════════════════════ */}
      <main className={usesNkUi(location.pathname)
        ? 'nk-ui w-full px-4 sm:px-6 lg:px-8 pt-3 pb-6'      // pleine largeur, peu de marge en haut
        : 'max-w-screen-2xl mx-auto px-4 sm:px-6 py-6'}>
        {children}
      </main>

      <style>{`
        ${TUME ? TUME_ADMIN_CSS : ""}
        @keyframes fadeInDown {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default Layout;
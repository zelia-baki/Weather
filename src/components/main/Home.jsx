import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import {
  TreePine, Sprout, QrCode, CloudSun, LayoutDashboard, FileCheck2,
  Users, Lock, ArrowRight, Map, ScanLine,
} from 'lucide-react';
import Layout from '../Layout/Layout';

const readUser = () => {
  try {
    const sub = jwtDecode(localStorage.getItem('token') || '').sub || {};
    return {
      role: sub.user_type || '',
      isAdmin: !!sub.is_admin,
      permissions: sub.permissions || {},
    };
  } catch {
    return { role: '', isAdmin: false, permissions: {} };
  }
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const HomePage = () => {
  const { role, isAdmin, permissions } = useMemo(readUser, []);
  const can = (...roles) => isAdmin || roles.includes(role);

  // Mêmes règles d'accès que le menu (Layout.jsx) et les routes (App.jsx)
  const modules = [
    { Icon: Sprout,          title: 'Farms',          text: 'Farmers, plots, crops and farmer groups.',          to: '/farmmanager',    open: can('farmer'),                         cta: 'Manage farms' },
    { Icon: TreePine,        title: 'Forests',        text: 'Forest areas, trees and carbon stock.',            to: '/forestpage',     open: can('forest'),                         cta: 'Manage forests' },
    { Icon: QrCode,          title: 'Digital Trace',  text: 'Produce, export and fertilizer stamps with QR codes.', to: '/qrproduce',  open: can('weather', 'farmer', 'forest'),    cta: 'Create a stamp' },
    { Icon: FileCheck2,      title: 'EUDR statements', text: 'Due diligence statements sent to TRACES.',        to: '/EUDRSubmission', open: isAdmin || !!permissions.eudr_dds,    cta: 'Open DDS' },
    { Icon: LayoutDashboard, title: 'Dashboard',      text: 'Key figures across farms, forests and users.',     to: '/userDash',       open: can('weather', 'farmer', 'forest'),    cta: 'View dashboard' },
    { Icon: CloudSun,        title: 'Weather',        text: 'Forecasts, history and alerts for your farms.',    to: '/weathermapfarm', open: can('weather', 'farmer'),              cta: 'View weather' },
  ];

  const quick = [
    { Icon: Map,       label: 'Map of all farms', to: '/mapviewall', open: can('farmer') },
    { Icon: ScanLine,  label: 'Export stamp',     to: '/qrexport',   open: can('weather', 'farmer', 'forest') },
    { Icon: Users,     label: 'Users',            to: '/usermanager', open: isAdmin },
  ].filter(q => q.open);

  return (
    <Layout>
      <div className="nk-font">
        <section className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-700 px-6 py-8 text-white sm:px-10 sm:py-10">
          <div aria-hidden="true" className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
          <p className="relative text-sm font-medium text-emerald-100/80">{greeting()}</p>
          <h1 className="relative mt-1 text-3xl font-bold tracking-tight sm:text-4xl">What would you like to work on?</h1>
          <p className="relative mt-2 max-w-xl text-[15px] text-emerald-50/80">
            Pick a module below. Locked modules are not enabled on your account.
          </p>
          {quick.length > 0 && (
            <div className="relative mt-6 flex flex-wrap gap-2">
              {quick.map(({ Icon, label, to }) => (
                <Link key={to} to={to}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold ring-1 ring-inset ring-white/20 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
                  <Icon aria-hidden="true" className="h-4 w-4" /> {label}
                </Link>
              ))}
            </div>
          )}
        </section>

        <h2 className="mb-4 text-lg font-bold tracking-tight text-slate-900">Modules</h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map(({ Icon, title, text, to, open, cta }) => (
            <li key={title}>
              {open ? (
                <Link to={to}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-colors duration-150 hover:border-emerald-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-600/20">
                  <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <p className="text-base font-bold text-slate-900">{title}</p>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-600">{text}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                    {cta}
                    <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" />
                  </span>
                </Link>
              ) : (
                <div aria-disabled="true"
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-slate-50 p-6">
                  <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                    <Icon aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <p className="text-base font-bold text-slate-500">{title}</p>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-500">{text}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
                    <Lock aria-hidden="true" className="h-4 w-4" /> Not enabled on your account
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>

        <p className="mt-8 text-sm text-slate-600">
          Need access to another module?{' '}
          <a href="mailto:nkusu@agriyields.com" className="font-semibold text-emerald-800 underline-offset-2 hover:underline">Contact your administrator</a>.
        </p>
      </div>
    </Layout>
  );
};

export default HomePage;

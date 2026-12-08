// Dashboard de tout le système (GET /api/dashboard/overview en un appel).
// Même disposition que Crops / Farms / Digital Trace / DDS (StampWorkspace réutilisé) :
//   gauche  : domaines (vue d'ensemble, fermes, forêts, Digital Trace, DDS & EUDR, ventes, comptes, carte)
//   milieu  : chiffres clés, tendances 6 mois et répartitions du domaine choisi
//   droite  : derniers ajouts, raccourcis, exports (admin) — blocs repliables
// Un compte non admin voit ses propres données (le backend filtre).
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard, Sprout, TreePine, QrCode, FileText, Wallet, Users, Map, RefreshCw, Loader2,
  AlertTriangle, Download, Plus, Layers, ShieldCheck, Warehouse, Award, Store, Database,
} from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler } from 'chart.js';
import { Line } from 'react-chartjs-2';
import axiosInstance from '../../axiosInstance';
import StampWorkspace from '../Qr/Component/StampWorkspace';
import { CollapsibleCard } from '../Eudr/dds/ddsViews';
import { StatCard, Button, formatNumber } from '../ui/nk';
import MapViewAll from '../mapbox/MapViewAll';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const fmt = (n) => (n == null ? '—' : formatNumber(Math.round(Number(n) * 10) / 10));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const monthLabel = (k) => new Date(`${k}-01T00:00:00`).toLocaleString('en', { month: 'short' });
const fmtDate = (d) => { const t = Date.parse(d); return isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10); };

// Noms techniques des fonctions payantes → libellés lisibles
const FEATURE_LABELS = {
  reporteudrguest: 'EUDR report (guest)', reportcarbonguest: 'Carbon report (guest)', reportndviguest: 'Satellite index (guest)',
  eudrsubmission: 'DDS verification', reportcarbon: 'Carbon report', reportfarmer: 'EUDR farm report', reportforest: 'EUDR forest report',
  mobile_money: 'Mobile Money', dpo: 'Card (DPO)', cybersource: 'Card (Cybersource)',
};
export const humanize = (rows = []) => rows.map((r) => ({ ...r, label: FEATURE_LABELS[r.label] || r.label.replace(/_/g, ' ') }));

/** Répartition lisible (texte + barre), meilleure qu'un camembert pour 8 valeurs */
export const Breakdown = ({ title, rows = [], unit = '', tone = 'emerald', empty = 'No data yet.' }) => {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((s, r) => s + r.count, 0);
  const bar = { emerald: 'bg-emerald-600', sky: 'bg-sky-600', amber: 'bg-amber-500', violet: 'bg-violet-600', slate: 'bg-slate-500' }[tone];
  return (
    <section className={card}>
      <h3 className="mb-3 text-sm font-semibold text-slate-900">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-slate-500">{empty}</p> : (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-slate-700">{r.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-slate-900">{fmt(r.count)}{unit}
                  <span className="ml-1.5 text-xs font-normal text-slate-500">{pct(r.count, total)}%</span></span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100" aria-hidden="true">
                <div className={`h-1.5 rounded-full ${bar}`} style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/** Conformité EUDR : 4 segments + légende chiffrée (pas seulement la couleur) */
const Compliance = ({ title, data = {}, reports }) => {
  const parts = [['compliant', 'Compliant', 'bg-emerald-600'], ['likely_compliant', 'Likely compliant', 'bg-amber-400'],
    ['not_compliant', 'Not compliant', 'bg-red-600'], ['unknown', 'Unknown', 'bg-slate-300']];
  const total = parts.reduce((s, [k]) => s + (data[k] || 0), 0);
  return (
    <section className={card}>
      <div className="mb-3 flex items-baseline justify-between"><h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="text-xs text-slate-500">{fmt(reports)} reports</span></div>
      {total === 0 ? <p className="text-sm text-slate-500">No report yet.</p> : (
        <>
          <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img"
            aria-label={parts.map(([k, l]) => `${l} ${data[k] || 0}`).join(', ')}>
            {parts.map(([k, , c]) => (data[k] ? <div key={k} className={c} style={{ width: `${pct(data[k], total)}%` }} /> : null))}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            {parts.map(([k, l, c]) => (
              <div key={k} className="flex items-center gap-2"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${c}`} />
                <dt className="text-slate-600">{l}</dt><dd className="ml-auto font-semibold tabular-nums text-slate-900">{fmt(data[k] || 0)}</dd></div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
};

/** Tendance des 6 derniers mois (une ou plusieurs séries) */
const Trend = ({ title, months = [], series = [], height = 'h-52', total }) => (
  <section className={card}>
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {total != null && <span className="text-xs text-slate-500 tabular-nums">{fmt(total)} in 6 months</span>}
    </div>
    <div className={height}>
      <Line options={{ maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: series.length > 1, position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f1f5f9' } }, x: { grid: { display: false } } } }}
        data={{ labels: months.map(monthLabel), datasets: series.map((s) => ({
          label: s.label, data: s.data, borderColor: s.color, backgroundColor: `${s.color}22`, fill: series.length === 1, tension: 0.35, pointRadius: 3,
        })) }} />
    </div>
    <p className="sr-only">{series.map((s) => `${s.label}: ${s.data.join(', ')}`).join('. ')}</p>
  </section>
);

const Stats = ({ items }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
    {items.filter(Boolean).map((it) => <StatCard key={it.label} {...it} value={fmt(it.value)} />)}
  </div>
);

const SectionError = ({ s }) => (s?.error
  ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">This part is unavailable right now: {s.error}</p> : null);

const SystemDashboard = () => {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const load = useCallback(() => {
    setLoading(true); setError('');
    axiosInstance.get('/api/dashboard/overview')
      .then((r) => setData(r.data))
      .catch((e) => setError(`Could not load the dashboard (${e.response?.status || 'network'}).`))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const admin = data?.scope === 'all';
  const SECTIONS = [
    { key: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { key: 'farms', label: 'Farms & crops', Icon: Sprout, badge: data?.farms?.total },
    { key: 'forests', label: 'Forests & trees', Icon: TreePine, badge: data?.forests?.total },
    { key: 'trace', label: 'Digital Trace', Icon: QrCode, badge: data?.qr?.total },
    { key: 'eudr', label: 'DDS & EUDR', Icon: FileText, badge: data?.dds?.total },
    ...(admin ? [{ key: 'sales', label: 'Payments & sales', Icon: Wallet }, { key: 'accounts', label: 'Accounts & reference', Icon: Users }] : []),
    { key: 'map', label: 'Map', Icon: Map },
  ];
  const view = SECTIONS.some((s) => s.key === params.get('view')) ? params.get('view') : 'overview';
  const setView = (v) => setParams(v === 'overview' ? {} : { view: v }, { replace: true });
  const compact = (n) => (n == null ? undefined : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : n);
  const navItems = SECTIONS.map((s) => ({ ...s, badge: compact(s.badge), onClick: () => setView(s.key) }));

  const exportFile = async (kind) => {
    setExporting(kind);
    try {
      const res = await axiosInstance.get(`/api/dashboard/admin/export/${kind}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a'); a.href = url; a.download = `nkusu_report_${new Date().toISOString().slice(0, 10)}.${kind}`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch { setError(`${kind.toUpperCase()} export failed.`); }
    finally { setExporting(''); }
  };

  const d = data || {};
  const f = d.farms || {}; const fd = d.farm_data || {}; const fo = d.forests || {}; const qr = d.qr || {}; const dds = d.dds || {};
  const months = d.months || [];

  // ── Colonne de droite ───────────────────────────────────────────────────────
  const recentList = (rows, to, empty) => (rows?.length ? (
    <ul className="divide-y divide-slate-100">
      {rows.map((r) => (
        <li key={`${r.id}`} className="flex items-center justify-between gap-2 py-2 text-sm">
          <Link to={to(r)} className="min-w-0 truncate text-slate-900 hover:text-emerald-800 hover:underline">{r.label || r.id}</Link>
          <span className="shrink-0 text-xs text-slate-500">{r.status ? `${r.status.toLowerCase()} · ` : ''}{fmtDate(r.date)}</span>
        </li>
      ))}
    </ul>
  ) : <p className="text-sm text-slate-500">{empty}</p>);
  const side = (
    <div className="space-y-4">
      <CollapsibleCard id="dash-shortcuts" icon={Plus} title="Quick actions">
        <div className="grid grid-cols-2 gap-2">
          {[['/farmmanager', 'Farms', Sprout], ['/forestpage', 'Forests', TreePine], ['/qrproduce', 'Produce stamp', QrCode],
            ['/EUDRSubmission', 'New DDS', FileText], ['/cropmanage', 'Crops', Layers], ['/farmmanager?view=certificates', 'Certificates', Award]].map(([to, l, Icon]) => (
            <Link key={to} to={to} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900">
              <Icon aria-hidden="true" size={15} className="text-emerald-700" /> {l}
            </Link>
          ))}
        </div>
      </CollapsibleCard>
      <CollapsibleCard id="dash-recent-farms" icon={Sprout} title="Latest farms">{recentList(d.recent?.farms, (r) => `/farmmanager?farm=${encodeURIComponent(r.id)}`, 'No farm yet.')}</CollapsibleCard>
      <CollapsibleCard id="dash-recent-dds" icon={FileText} title="Latest DDS">{recentList(d.recent?.dds, () => '/EUDRSubmission?view=history', 'No statement yet.')}</CollapsibleCard>
      <CollapsibleCard id="dash-recent-qr" icon={QrCode} title="Latest stamps" defaultOpen={false}>{recentList(d.recent?.qr, (r) => `/trace/${r.id}`, 'No stamp yet.')}</CollapsibleCard>
      <CollapsibleCard id="dash-recent-forests" icon={TreePine} title="Latest forests" defaultOpen={false}>{recentList(d.recent?.forests, () => '/forestpage', 'No forest yet.')}</CollapsibleCard>
      {admin && (
        <CollapsibleCard id="dash-export" icon={Download} title="Reports">
          <p className="mb-3 text-sm text-slate-600">Every metric of the system, for your records or a meeting.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={exporting === 'csv' ? Loader2 : Download} onClick={() => exportFile('csv')} disabled={!!exporting}>CSV</Button>
            <Button variant="secondary" icon={exporting === 'pdf' ? Loader2 : Download} onClick={() => exportFile('pdf')} disabled={!!exporting}>PDF</Button>
          </div>
        </CollapsibleCard>
      )}
    </div>
  );

  // ── Contenu du milieu ───────────────────────────────────────────────────────
  const polygonPct = pct(f.with_polygon, f.total);
  const sections = {
    overview: (
      <div className="space-y-5">
        <Stats items={[
          { icon: Sprout, label: 'Farms', value: f.total, hint: `${fmt(f.new_30d)} added in 30 days`, tone: 'emerald', onClick: () => setView('farms') },
          { icon: TreePine, label: 'Forests · trees', value: fo.total, hint: `${fmt(fo.trees)} trees recorded`, tone: 'emerald', onClick: () => setView('forests') },
          { icon: QrCode, label: 'Digital Trace stamps', value: qr.total, hint: `${fmt(qr.new_30d)} in 30 days`, tone: 'sky', onClick: () => setView('trace') },
          { icon: FileText, label: 'DDS in TRACES', value: dds.total, hint: `${fmt(dds.net_weight_kg)} kg declared`, tone: 'violet', onClick: () => setView('eudr') },
        ]} />
        {/* Une courbe par indicateur : chacun sa propre échelle (un import de 50 000 fermes écrasait les autres) */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-4">
          {[['Farms added', f.monthly, '#047857'], ['Stamps', qr.monthly, '#0284c7'], ['DDS', dds.monthly, '#7c3aed'], ['Forests added', fo.monthly, '#d97706']].map(([t, m, c]) => (
            <Trend key={t} title={t} months={months} height="h-32" total={(m || []).reduce((a, b) => a + b, 0)} series={[{ label: t, data: m || [], color: c }]} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Compliance title="EUDR compliance of farms" data={d.eudr_farms?.compliance} reports={d.eudr_farms?.reports} />
          <Compliance title="EUDR compliance of forests" data={fo.compliance} reports={fo.reports} />
          <Breakdown title="Farms by cooperative" rows={f.by_cooperative} />
          <Breakdown title="Crops recorded" rows={fd.by_crop} tone="amber" unit=" rec." />
        </div>
        {admin && (
          <Stats items={[
            { icon: Users, label: 'Accounts', value: d.users?.total, hint: `${fmt(d.users?.new_30d)} new in 30 days`, tone: 'slate', onClick: () => setView('accounts') },
            { icon: Wallet, label: 'Paid features', value: d.payments?.paid, hint: (d.payments?.revenue || []).map((r) => `${fmt(r.amount)} ${r.currency}`).join(' · ') || 'No payment yet', tone: 'amber', onClick: () => setView('sales') },
            { icon: Award, label: 'EUDR certificates', value: d.certificates?.total, hint: `${fmt(d.certificates?.avg_compliance)} % average compliance`, tone: 'emerald' },
            { icon: Warehouse, label: 'Warehouse receipts', value: d.warehouse?.receipts, hint: `${fmt(d.warehouse?.net_kg)} kg stored`, tone: 'sky' },
          ]} />
        )}
      </div>
    ),
    farms: (
      <div className="space-y-5">
        <SectionError s={f} /><SectionError s={fd} />
        <Stats items={[
          { icon: Sprout, label: 'Farms', value: f.total, hint: `${fmt(f.new_30d)} added in 30 days`, tone: 'emerald' },
          { icon: Map, label: 'With a GPS polygon', value: f.with_polygon, hint: `${polygonPct} % of farms — needed for EUDR`, tone: polygonPct < 80 ? 'amber' : 'emerald' },
          { icon: Database, label: 'Crop records', value: fd.records, hint: `${fmt(fd.tilled_ha)} ha tilled`, tone: 'sky' },
          { icon: Layers, label: 'Harvest (actual / expected)', value: fd.actual_yield, hint: `of ${fmt(fd.expected_yield)} expected`, tone: 'violet' },
        ]} />
        <Trend title="Farms added — last 6 months" months={months} series={[{ label: 'Farms', data: f.monthly || [], color: '#047857' }]} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Breakdown title="By cooperative" rows={f.by_cooperative} />
          <Breakdown title="By district" rows={f.by_district} tone="sky" />
          <Breakdown title="Crops recorded" rows={fd.by_crop} tone="amber" />
          <Breakdown title="Farmers by gender" rows={f.by_gender} tone="violet" />
        </div>
        <Compliance title="EUDR compliance of farms" data={d.eudr_farms?.compliance} reports={d.eudr_farms?.reports} />
      </div>
    ),
    forests: (
      <div className="space-y-5">
        <SectionError s={fo} />
        <Stats items={[
          { icon: TreePine, label: 'Forests', value: fo.total, tone: 'emerald' },
          { icon: TreePine, label: 'Trees recorded', value: fo.trees, tone: 'emerald' },
          { icon: ShieldCheck, label: 'EUDR reports', value: fo.reports, tone: 'sky' },
        ]} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Breakdown title="Forests by type" rows={fo.by_tree_type} />
          <Breakdown title="Tree species" rows={fo.tree_species} tone="amber" />
        </div>
        <Compliance title="EUDR compliance of forests" data={fo.compliance} reports={fo.reports} />
        <Trend title="Forests added — last 6 months" months={months} series={[{ label: 'Forests', data: fo.monthly || [], color: '#d97706' }]} />
      </div>
    ),
    trace: (
      <div className="space-y-5">
        <SectionError s={qr} />
        <Stats items={[
          { icon: QrCode, label: 'Stamps generated', value: qr.total, hint: `${fmt(qr.new_30d)} in 30 days`, tone: 'sky' },
          { icon: Warehouse, label: 'Warehouse receipts', value: d.warehouse?.receipts, hint: `${fmt(d.warehouse?.net_kg)} kg net`, tone: 'emerald' },
          { icon: Store, label: 'Stores', value: d.stores?.total, hint: `${fmt(d.stores?.certified)} certified`, tone: 'slate' },
        ]} />
        <Trend title="Stamps — last 6 months" months={months} series={[{ label: 'Stamps', data: qr.monthly || [], color: '#0284c7' }]} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Breakdown title="Stamps by type" rows={qr.by_type} tone="sky" />
          <Breakdown title="Warehouse receipts by status" rows={d.warehouse?.by_status} tone="emerald" empty="No warehouse receipt yet." />
        </div>
      </div>
    ),
    eudr: (
      <div className="space-y-5">
        <SectionError s={dds} />
        <Stats items={[
          { icon: FileText, label: 'DDS submitted', value: dds.total, tone: 'violet' },
          { icon: Layers, label: 'Net weight declared', value: dds.net_weight_kg, hint: 'kg, all statements', tone: 'sky' },
          { icon: Award, label: 'EUDR certificates', value: d.certificates?.total, hint: `${fmt(d.certificates?.avg_compliance)} % average compliance`, tone: 'emerald' },
          { icon: ShieldCheck, label: 'Farm EUDR reports', value: d.eudr_farms?.reports, tone: 'slate' },
        ]} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Breakdown title="DDS by TRACES status" rows={dds.by_status} tone="violet" empty="No statement yet." />
          <Breakdown title="Certificates by type" rows={d.certificates?.by_type} empty="No certificate yet." />
          <Compliance title="Farms" data={d.eudr_farms?.compliance} reports={d.eudr_farms?.reports} />
          <Compliance title="Forests" data={fo.compliance} reports={fo.reports} />
        </div>
        <Trend title="DDS — last 6 months" months={months} series={[{ label: 'DDS', data: dds.monthly || [], color: '#7c3aed' }]} />
      </div>
    ),
    sales: admin && (
      <div className="space-y-5">
        <SectionError s={d.payments} /><SectionError s={d.commerce} />
        <Stats items={[
          { icon: Wallet, label: 'Paid features', value: d.payments?.paid, hint: `${fmt(d.payments?.pending)} pending`, tone: 'amber' },
          ...(d.payments?.revenue || []).map((r) => ({ icon: Wallet, label: `Revenue ${r.currency}`, value: r.amount, tone: 'emerald' })),
          { icon: Store, label: 'Shop orders', value: d.commerce?.orders, hint: (d.commerce?.paid_revenue || []).map((r) => `${fmt(r.amount)} ${r.currency} paid`).join(' · '), tone: 'sky' },
        ]} />
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Breakdown title="Paid features" rows={humanize(d.payments?.by_feature)} tone="amber" />
          <Breakdown title="Payment methods" rows={humanize(d.payments?.by_method)} tone="slate" />
          <Breakdown title="Shop orders by status" rows={d.commerce?.orders_by_status} tone="sky" empty="No order yet." />
          <Breakdown title="Auctions by status" rows={d.commerce?.auctions} tone="violet" empty="No auction yet." />
          <Breakdown title="Subscriptions by status" rows={d.commerce?.subscriptions} empty="No subscription yet." />
        </div>
      </div>
    ),
    accounts: admin && (
      <div className="space-y-5">
        <SectionError s={d.users} />
        <Stats items={[
          { icon: Users, label: 'Accounts', value: d.users?.total, hint: `${fmt(d.users?.new_30d)} new in 30 days · ${fmt(d.users?.admins)} admins`, tone: 'slate' },
          { icon: Users, label: 'Cooperatives', value: d.reference?.cooperatives, tone: 'emerald' },
          { icon: Map, label: 'Districts', value: d.reference?.districts, tone: 'sky' },
          { icon: Layers, label: 'Crops · grades', value: d.reference?.crops, hint: `${fmt(d.reference?.grades)} grades · ${fmt(d.reference?.hs_codes)} HS codes`, tone: 'amber' },
        ]} />
        <Breakdown title="Accounts by type" rows={d.users?.by_type} tone="slate" />
      </div>
    ),
    map: (
      <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
        <MapViewAll ownerType="farmer" height="calc(100vh - 13rem)" />
      </div>
    ),
  };

  return (
    <StampWorkspace type={view} title={SECTIONS.find((s) => s.key === view)?.label === 'Overview' ? 'Dashboard' : SECTIONS.find((s) => s.key === view)?.label}
      eyebrow={!data ? 'Dashboard' : admin ? 'Dashboard · whole system' : 'Dashboard · your data'} icon={LayoutDashboard}
      subtitle={data ? `Updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${admin ? '' : ' — only what your account created'}` : 'Loading…'}
      navTitle="Sections" navIcon={LayoutDashboard} navItems={navItems} storageKey="nk_dash" previewTitle="Activity"
      panelExtra={(
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <Button variant="secondary" icon={loading ? Loader2 : RefreshCw} className="w-full" onClick={load} disabled={loading}>Refresh</Button>
        </div>
      )}
      preview={side}>
      {error && <p role="alert" className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><AlertTriangle aria-hidden="true" size={16} /> {error}</p>}
      {!data && !error ? (
        <div aria-busy="true" className={`${card} flex items-center justify-center gap-2 py-24 text-sm text-slate-600`}>
          <Loader2 aria-hidden="true" size={16} className="animate-spin text-emerald-700" /> Loading the dashboard…
        </div>
      ) : data && sections[view]}
    </StampWorkspace>
  );
};

export default SystemDashboard;

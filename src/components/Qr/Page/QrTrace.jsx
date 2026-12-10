// ── PUBLIC QR TRACEABILITY PAGE ──────────────────────────────────────────────
// Farmer phone numbers are shown in full (client request); CIN / national ID never.
// Where a printed QR receipt lands (/trace/<hash>). The QR holds only this short
// link, so it stays easy to scan; every detail (farms, crops, grade, warehouse)
// is served here by GET /api/qrcode/public/<hash>. No account, no token.
//
// Layout (storefront look, inside ShopLayout):
//   1. A "Verified" seal that draws itself, with the product and batch
//   2. The traceability chain: farms → harvest → warehouse → receipt
//   3. Origin farms, each with its satellite view when it has coordinates
//   4. Product, forest, transaction details, warehouse
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { BRAND } from "../../../brand";
import PlotMap, { parseLatLng } from "../../Shop/PlotMap";
import { paymentLabel } from "../Component/paymentTypes";
import {
  BG, WHITE, INK, BROWN, GREEN, RUST, BORDER, MUTED, FAINT, GREEN_TINT, BROWN_TINT,
  sans, serif, mono, EASE,
} from "../../Shop/storefront";

// Deliberately NOT axiosInstance: it attaches a token and may redirect on 401.
const API = import.meta.env.VITE_API_BASE_URL || "";

const TYPE_LABEL = {
  produce: "Produce transaction",
  fertilizer: "Agro-input transaction",
  conservation: "Tree cutting (conservation)",
  export: "Export lot",
};

const LABELS = {
  produce_weight: "Total weight", agroinput_weight: "Total weight",
  price_per_kg: "Price per kg", total_value: "Total value", total_price: "Total price",
  down_payment_amount: "Down payment", balance: "Balance", payment_type: "Payment",
  season: "Season", country_of_origin: "Country of origin", transaction_date: "Transaction date",
  destination_country: "Destination", channel_partner: "Channel partner",
  end_customer_name: "End customer", farmergroup_id: "Farmer group", farmergroup_name: "Farmer group", coffeeType: "Coffee type",
  hscode: "HS code", geolocation: "Geolocation", agroInputType: "Agro-input type",
  agroInputCategory: "Category", agroInputSubCategory: "Level",
  application_date: "Application date", application_rate: "Application rate (kg/acre)",
  forest_name: "Forest", tree_name: "Tree", tree_type: "Tree type", date_cutting: "Date of cutting",
  gps_coordinates: "GPS", height: "Height (m)", diameter: "Diameter (cm)",
};
// Already shown in a dedicated card
const SHOWN_ELSEWHERE = new Set([
  "batch_number", "produceCategory", "crop_category", "crop", "Crop_grade", "crop_grade",
  "store_name", "forest_id", "crop_name", "crop_category_name", "tree_id", "gps_source",
]);
const MONEY = new Set(["price_per_kg", "total_value", "total_price", "down_payment_amount", "balance"]);
const WEIGHT = new Set(["produce_weight", "agroinput_weight"]);

const humanize = (k) =>
  LABELS[k] || k.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^\w/, (c) => c.toUpperCase());

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : v;
};
function date(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
const formatValue = (k, v) => {
  if (MONEY.has(k)) return `${num(v)} UGX`;
  if (WEIGHT.has(k)) return `${num(v)} kg`;
  if (k === "payment_type") return paymentLabel(v);
  if (/date|cutting/i.test(k)) return date(v) || String(v);
  return String(v);
};

// ── Building blocks ──────────────────────────────────────────────────────────
const Eyebrow = ({ children, color = BROWN, style }) => (
  <div style={{ ...mono, fontSize: 10.5, letterSpacing: 3, textTransform: "uppercase", color, marginBottom: 14, ...style }}>
    {children}
  </div>
);

const Card = ({ eyebrow, title, aside, children, delay = 0 }) => (
  <section className="qt-in" style={{ animationDelay: `${delay}ms`, background: WHITE, border: `1px solid ${BORDER}`,
    borderRadius: 22, padding: "clamp(22px, 3vw, 32px)" }}>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 20 }}>
      <div>
        {eyebrow && <Eyebrow style={{ marginBottom: 8 }}>{eyebrow}</Eyebrow>}
        <h2 style={{ ...serif, fontSize: 28, lineHeight: 1.08, color: INK, fontWeight: 500, margin: 0 }}>{title}</h2>
      </div>
      {aside}
    </header>
    {children}
  </section>
);

const Field = ({ label, children, wide }) =>
  children === null || children === undefined || children === "" ? null : (
    <div style={{ minWidth: 0, gridColumn: wide ? "1 / -1" : "auto" }}>
      <dt style={{ ...sans, fontSize: 12, color: FAINT, marginBottom: 3 }}>{label}</dt>
      <dd style={{ ...sans, fontSize: 15, fontWeight: 500, color: INK, margin: 0, wordBreak: "break-word" }}>{children}</dd>
    </div>
  );

const Grid = ({ children }) => (
  <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "16px 24px", margin: 0 }}>
    {children}
  </dl>
);

const Pill = ({ children, tone = "green" }) => (
  <span style={{ ...sans, display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600,
    padding: "6px 12px", borderRadius: 100, whiteSpace: "nowrap",
    background: tone === "green" ? GREEN_TINT : BROWN_TINT, color: tone === "green" ? GREEN : BROWN }}>
    {children}
  </span>
);

const linkStyle = { color: GREEN, fontWeight: 600, textDecoration: "none" };

// ── 1. The seal ──────────────────────────────────────────────────────────────
const Seal = () => (
  <div style={{ position: "relative", width: 112, height: 112, flexShrink: 0 }} aria-hidden="true">
    <span className="qt-ring" />
    <svg width="112" height="112" viewBox="0 0 112 112">
      <circle cx="56" cy="56" r="50" fill={GREEN_TINT} />
      <circle cx="56" cy="56" r="50" fill="none" stroke={GREEN} strokeWidth="2.5" className="qt-draw-circle" />
      <path d="M36 57 L50 71 L77 42" fill="none" stroke={GREEN} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
        className="qt-draw-check" />
    </svg>
  </div>
);

// ── 2. The chain ─────────────────────────────────────────────────────────────
const Chain = ({ data }) => {
  const d = data.details || {};
  const farms = data.farms || [];
  const districts = [...new Set(farms.map(f => f.district).filter(Boolean))];
  const steps = [
    farms.length > 0 && {
      title: farms.length === 1 ? "Grown on one farm" : `Grown on ${farms.length} farms`,
      text: districts.length ? districts.join(", ") : farms[0]?.country || "Registered farms",
    },
    (d.transaction_date || d.season) && {
      title: data.type === "export" ? "Lot assembled" : "Harvest recorded",
      text: [date(d.transaction_date), d.season && `Season ${d.season}`].filter(Boolean).join(" · "),
    },
    data.store && {
      title: data.store.certified ? "Stored in a certified warehouse" : "Stored",
      text: [data.store.name, data.store.district || data.store.location].filter(Boolean).join(" · "),
    },
    d.destination_country && { title: "Shipped", text: `To ${d.destination_country}` },
    { title: "Receipt issued", text: [date(data.issued_at), data.issuer && `by ${data.issuer}`].filter(Boolean).join(" · ") || "This record" },
  ].filter(Boolean);

  return (
    <section className="qt-in" style={{ animationDelay: "250ms", margin: "8px 0 4px" }}>
      <Eyebrow>The traceability chain</Eyebrow>
      <ol className="qt-chain" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid",
        gridTemplateColumns: `repeat(${steps.length}, 1fr)`, gap: 12, position: "relative" }}>
        {steps.map((s, i) => (
          <li key={s.title} style={{ position: "relative", paddingTop: 34 }}>
            {/* connector to the next step */}
            {i < steps.length - 1 && (
              <span className="qt-link" aria-hidden="true" style={{ position: "absolute", top: 11, left: 26, right: -12, height: 2,
                background: `linear-gradient(90deg, ${GREEN}, ${BROWN})`, transformOrigin: "left",
                animationDelay: `${450 + i * 220}ms` }} />
            )}
            <span className="qt-dot" aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, width: 24, height: 24,
              borderRadius: "50%", background: GREEN, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
              ...mono, fontSize: 10.5, boxShadow: `0 0 0 5px ${GREEN_TINT}`, animationDelay: `${300 + i * 220}ms` }}>
              {i + 1}
            </span>
            <div style={{ ...serif, fontSize: 21, lineHeight: 1.15, color: INK }}>{s.title}</div>
            <div style={{ ...sans, fontSize: 13, color: MUTED, marginTop: 4, lineHeight: 1.5 }}>{s.text}</div>
          </li>
        ))}
      </ol>
    </section>
  );
};

// ── 3. Farms ─────────────────────────────────────────────────────────────────
const FarmCard = ({ farm, index }) => {
  const point = parseLatLng(farm.geolocation);
  return (
    <article style={{ border: `1px solid ${BORDER}`, borderRadius: 18, overflow: "hidden", background: BG }}>
      <div className="qt-farm" style={{ display: "grid", gridTemplateColumns: point ? "1fr 1fr" : "1fr" }}>
        <div style={{ padding: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...sans, fontSize: 12, color: FAINT }}>Farm {index + 1}</div>
              <h3 style={{ ...serif, fontSize: 25, lineHeight: 1.1, color: INK, fontWeight: 500, margin: "2px 0" }}>
                {farm.name || "Farm not found in the registry"}
              </h3>
              <div style={{ ...mono, fontSize: 11.5, color: FAINT }}>{farm.farm_id}</div>
            </div>
            {farm.quantity_kg ? <Pill>{num(farm.quantity_kg)} kg</Pill> : null}
          </div>

          {!farm.unknown && (
            <div style={{ marginTop: 18 }}>
              <Grid>
                <Field label="District">{[farm.district, farm.region].filter(Boolean).join(", ") || null}</Field>
                <Field label="Sub-county">{farm.subcounty}</Field>
                <Field label="Farmer group">{farm.farmer_group}</Field>
                <Field label="Country">{farm.country}</Field>
                <Field label="Gender">{farm.gender}</Field>
                <Field label="Phone">
                  {farm.phone && (
                    <a href={`tel:${farm.phone.replace(/[^\d+]/g, "")}`} style={{ ...linkStyle, ...mono, fontSize: 14 }}>{farm.phone}</a>
                  )}
                </Field>
                <Field label="Geolocation" wide>
                  {farm.geolocation && (point ? (
                    <a href={`https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}#map=15/${point.lat}/${point.lng}`}
                      target="_blank" rel="noopener noreferrer" style={{ ...linkStyle, ...mono, fontSize: 13.5 }}>
                      {farm.geolocation} ↗<span className="qt-sr">(opens a map in a new tab)</span>
                    </a>
                  ) : farm.geolocation)}
                </Field>
              </Grid>
            </div>
          )}
        </div>
        {point && (
          <div style={{ position: "relative" }}>
            <PlotMap point={point} height={320} radius={0} />
          </div>
        )}
      </div>

      {farm.crops?.length > 0 && (
        <div style={{ padding: "0 22px 22px" }}>
          <div style={{ ...sans, fontSize: 12, color: FAINT, margin: "4px 0 10px" }}>Crops recorded on this farm</div>
          <div style={{ display: "grid", gap: 10 }}>
            {farm.crops.map((c, i) => (
              <div key={i} style={{ background: WHITE, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "14px 16px" }}>
                <div style={{ ...serif, fontSize: 20, color: INK, marginBottom: 10 }}>
                  {c.crop || "Crop"}
                  {c.season ? <span style={{ ...sans, fontSize: 12.5, color: FAINT }}> · Season {c.season}</span> : null}
                </div>
                <Grid>
                  <Field label="Land type">{c.land_type}</Field>
                  <Field label="Tilled land">{c.tilled_land_size != null ? `${num(c.tilled_land_size)} acres` : null}</Field>
                  <Field label="Planted">{date(c.planting_date)}</Field>
                  <Field label="Harvested">{date(c.harvest_date)}</Field>
                  <Field label="Expected yield">{c.expected_yield != null ? `${num(c.expected_yield)} kg` : null}</Field>
                  <Field label="Actual yield">{c.actual_yield != null ? `${num(c.actual_yield)} kg` : null}</Field>
                  <Field label="Quality">{c.quality}</Field>
                  <Field label="Trees">{c.number_of_trees != null ? num(c.number_of_trees) : null}</Field>
                  <Field label="HS code">{c.hs_code}</Field>
                </Grid>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
};

// ── Page ─────────────────────────────────────────────────────────────────────
export default function QrTrace() {
  const { hash } = useParams();
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    let alive = true;
    setState({ loading: true, data: null, error: null });
    axios.get(`${API}/api/qrcode/public/${encodeURIComponent(hash || "")}`)
      .then((r) => alive && setState({ loading: false, data: r.data, error: null }))
      .catch((e) => alive && setState({
        loading: false, data: null,
        error: e.response?.data?.error || `We could not reach ${BRAND.name}. Check your connection and try again.`,
      }));
    return () => { alive = false; };
  }, [hash]);

  const { loading, data, error } = state;
  const details = data
    ? Object.entries(data.details || {}).filter(([k, v]) => !SHOWN_ELSEWHERE.has(k) && typeof v !== "object"
        // le nom du groupement remplace son ID quand le reçu l'a
        && !(k === "farmergroup_id" && data.details.farmergroup_name))
    : [];

  return (
    <div style={{ padding: "clamp(32px, 5vw, 64px) 24px 110px" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>

        {loading && (
          <div role="status" style={{ minHeight: "50vh", display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", gap: 16 }}>
            <span className="qt-spinner" aria-hidden="true" />
            <p style={{ ...sans, color: MUTED, margin: 0 }}>Checking the register…</p>
          </div>
        )}

        {error && (
          <div role="alert" className="qt-in" style={{ maxWidth: 560, margin: "8vh auto 0", textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", margin: "0 auto 20px", display: "flex", alignItems: "center",
              justifyContent: "center", background: BROWN_TINT, color: RUST, fontSize: 30 }}>?</div>
            <h1 style={{ ...serif, fontSize: "clamp(32px, 4vw, 44px)", color: INK, fontWeight: 500, margin: "0 0 12px" }}>
              Record not found
            </h1>
            <p style={{ ...sans, fontSize: 15, color: MUTED, lineHeight: 1.7, margin: "0 0 8px" }}>{error}</p>
            <p style={{ ...sans, fontSize: 14, color: FAINT, lineHeight: 1.7, margin: "0 0 26px" }}>
              If this QR is printed on a receipt, the receipt may not have been issued through {BRAND.name}.
            </p>
            <Link to="/verify" style={linkStyle}>Try another code →</Link>
          </div>
        )}

        {data && (
          <div style={{ display: "grid", gap: 20 }}>
            {/* 1. Seal + identity */}
            <header className="qt-in qt-hero" style={{ display: "flex", gap: "clamp(20px, 4vw, 40px)", alignItems: "center",
              padding: "clamp(26px, 4vw, 44px)", borderRadius: 26, background: WHITE, border: `1px solid ${BORDER}`,
              boxShadow: "0 30px 70px rgba(43,30,21,0.07)" }}>
              <Seal />
              <div style={{ minWidth: 0 }}>
                <div style={{ ...sans, fontSize: 12, fontWeight: 600, letterSpacing: 1.4, textTransform: "uppercase", color: GREEN, marginBottom: 10 }}>
                  ✓ Verified on {BRAND.name}
                </div>
                <h1 style={{ ...serif, fontSize: "clamp(36px, 5vw, 60px)", lineHeight: 1, color: INK, fontWeight: 500, margin: 0 }}>
                  {data.product?.crop || TYPE_LABEL[data.type] || "Digital receipt"}
                  {data.product?.grade ? <em style={{ color: GREEN }}> · Grade {data.product.grade}</em> : null}
                </h1>
                <p style={{ ...sans, fontSize: 15, color: MUTED, margin: "10px 0 18px" }}>{data.description || TYPE_LABEL[data.type]}</p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Pill tone="brown">Batch No. {data.batch_number || "n/a"}</Pill>
                  <Pill tone="brown">Issued {date(data.issued_at) || "n/a"}</Pill>
                  {data.issuer && <Pill tone="brown">By {data.issuer}</Pill>}
                </div>
              </div>
            </header>

            {/* 2. Chain */}
            <div style={{ padding: "18px 4px 6px" }}><Chain data={data} /></div>

            {/* 3. Farms */}
            {data.farms?.length > 0 && (
              <Card eyebrow="Where it comes from" title={data.farms.length === 1 ? "Origin farm" : `Origin farms (${data.farms.length})`} delay={350}>
                <div style={{ display: "grid", gap: 14 }}>
                  {data.farms.map((f, i) => <FarmCard key={`${f.farm_id}-${i}`} farm={f} index={i} />)}
                </div>
              </Card>
            )}

            <div className="qt-two" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, alignItems: "start" }}>
              {(data.product?.crop || data.product?.category || data.product?.grade) && (
                <Card eyebrow="What it is" title="Product" delay={420}>
                  <Grid>
                    <Field label="Category">{data.product.category}</Field>
                    <Field label="Crop">{data.product.crop}</Field>
                    <Field label="Variety">{data.product.variety}</Field>
                    <Field label="Grade">{data.product.grade}</Field>
                    <Field label="Grade description" wide>{data.product.grade_description}</Field>
                  </Grid>
                </Card>
              )}

              {data.store && (
                <Card eyebrow="Where it is kept" title={data.store.name || "Warehouse"} delay={480}
                  aside={data.store.certified ? <Pill>✓ Certified</Pill> : null}>
                  <Grid>
                    <Field label="Code">{data.store.code && <span style={mono}>{data.store.code}</span>}</Field>
                    <Field label="Location">{data.store.location}</Field>
                    <Field label="District">{data.store.district}</Field>
                    <Field label="Country">{data.store.country}</Field>
                    <Field label="Type">{data.store.type}</Field>
                    <Field label="Phone">{data.store.phone && <a href={`tel:${data.store.phone}`} style={linkStyle}>{data.store.phone}</a>}</Field>
                    <Field label="Email" wide>{data.store.email && <a href={`mailto:${data.store.email}`} style={{ ...linkStyle, wordBreak: "break-all" }}>{data.store.email}</a>}</Field>
                  </Grid>
                </Card>
              )}

              {data.forest && (
                <Card eyebrow="Conservation" title={data.forest.name || "Forest"} delay={520}>
                  <Grid>
                    <Field label="Tree type">{data.forest.tree_type}</Field>
                    <Field label="Country">{data.forest.country}</Field>
                  </Grid>
                </Card>
              )}
            </div>

            {details.length > 0 && (
              <Card eyebrow="The record" title="Transaction details" delay={560}>
                <Grid>
                  {details.map(([k, v]) => <Field key={k} label={humanize(k)}>{formatValue(k, v)}</Field>)}
                </Grid>
              </Card>
            )}

            <footer style={{ textAlign: "center", padding: "18px 0 0" }}>
              <div style={{ ...sans, fontSize: 12, color: FAINT }}>Record</div>
              <div style={{ ...mono, fontSize: 12, color: MUTED, wordBreak: "break-all", margin: "4px auto 14px", maxWidth: 560 }}>{data.hash}</div>
              <Link to="/verify" style={{ ...linkStyle, fontSize: 14 }}>Verify another code →</Link>
            </footer>
          </div>
        )}
      </div>

      <style>{`
        .qt-in { opacity: 0; animation: qtIn .9s ${EASE} forwards; }
        .qt-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
        .qt-draw-circle { stroke-dasharray: 315; stroke-dashoffset: 315; transform: rotate(-90deg); transform-origin: center;
          animation: qtDraw 1.1s ${EASE} .2s forwards; }
        .qt-draw-check { stroke-dasharray: 70; stroke-dashoffset: 70; animation: qtDraw .7s ${EASE} 1s forwards; }
        .qt-ring { position: absolute; inset: 6px; border-radius: 50%; border: 2px solid ${GREEN};
          animation: qtRing 2.6s ${EASE} 1.4s infinite; opacity: 0; }
        .qt-dot { opacity: 0; transform: scale(.4); animation: qtPop .5s ${EASE} forwards; }
        .qt-link { transform: scaleX(0); animation: qtGrow .6s ${EASE} forwards; }
        .qt-spinner { width: 34px; height: 34px; border-radius: 50%; border: 3px solid ${GREEN_TINT}; border-top-color: ${GREEN};
          animation: qtSpin .9s linear infinite; }
        @keyframes qtIn { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
        @keyframes qtDraw { to { stroke-dashoffset: 0; } }
        @keyframes qtRing { 0% { transform: scale(1); opacity: .6; } 100% { transform: scale(1.35); opacity: 0; } }
        @keyframes qtPop { to { opacity: 1; transform: none; } }
        @keyframes qtGrow { to { transform: scaleX(1); } }
        @keyframes qtSpin { to { transform: rotate(360deg); } }
        @media (max-width: 820px) {
          .qt-chain { grid-template-columns: 1fr !important; gap: 18px !important; }
          .qt-link { display: none; }
          .qt-two, .qt-farm { grid-template-columns: 1fr !important; }
          .qt-hero { flex-direction: column; align-items: flex-start !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .qt-in, .qt-dot, .qt-link { animation: none !important; opacity: 1 !important; transform: none !important; }
          .qt-draw-circle, .qt-draw-check { animation: none !important; stroke-dashoffset: 0 !important; }
          .qt-ring { animation: none !important; }
        }
      `}</style>
    </div>
  );
}

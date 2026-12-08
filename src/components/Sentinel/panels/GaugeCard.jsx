import { META, INDEX_RANGE } from "../constants";

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

export default function GaugeCard({ idx, value, tier, raw, active = false, onClick }) {
  const meta = META[idx];
  const [min, max] = INDEX_RANGE[idx] || [-1, 1];
  const hasValue = value != null;
  const clamped = hasValue ? Math.max(min, Math.min(max, value)) : min;
  const fraction = hasValue ? (clamped - min) / (max - min) : 0;

  const cx = 100, cy = 100, r = 80;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - fraction);

  const needleAngle = 180 - fraction * 180; // 180° = min (gauche), 0° = max (droite)
  const needleTip = polarToCartesian(cx, cy, r - 18, needleAngle);

  const color = tier?.color || meta.color;
  const { Icon } = meta;

  const Root = onClick ? "button" : "div";

  return (
    <Root
      {...(onClick ? { type: "button", onClick, "aria-pressed": active } : {})}
      className={` border bg-slate-50 p-3 sm:p-4 flex flex-col items-center w-full min-w-0 transition-colors
        ${onClick ? "cursor-pointer hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500" : ""}
        ${active ? "" : "border-slate-200"}`}
      style={active ? { borderColor: meta.color, background: meta.color + "14", boxShadow: `0 0 16px ${meta.color}26` } : undefined}
    >
      <div className="flex items-center gap-2 mb-1 self-start w-full">
        <Icon size={14} style={{ color: meta.color }} />
        <span className="text-xs font-bold text-slate-700">{meta.label}</span>
        {active && (
          <span className="ml-auto text-[9px] font-bold uppercase tracking-wider" style={{ color: meta.color }}>Active</span>
        )}
      </div>

      <svg viewBox="0 0 200 115" className="w-full max-w-[180px]">
        {/* Piste de fond */}
        <path
          d={`M 20 100 A ${r} ${r} 0 0 1 180 100`}
          fill="none" stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round"
        />
        {/* Arc de valeur */}
        {hasValue && (
          <path
            d={`M 20 100 A ${r} ${r} 0 0 1 180 100`}
            fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 0.6s ease, stroke 0.6s ease" }}
          />
        )}
        {/* Aiguille */}
        {hasValue && (
          <line
            x1={cx} y1={cy} x2={needleTip.x} y2={needleTip.y}
            stroke="#334155" strokeWidth="3" strokeLinecap="round"
            style={{ transition: "all 0.6s ease" }}
          />
        )}
        <circle cx={cx} cy={cy} r="6" fill="#334155" />

        {/* Repères min / max */}
        <text x="20" y="112" fontSize="9" fill="#64748b" textAnchor="middle">{min}</text>
        <text x="180" y="112" fontSize="9" fill="#64748b" textAnchor="middle">{max}</text>
      </svg>

      <div className="text-center -mt-2">
        <p className="text-xl font-black" style={{ color }}>
          {hasValue ? value.toFixed(4) : "—"}
        </p>
        {tier && (
          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5"
            style={{ background: color + "22", color, border: `1px solid ${color}44` }}>
            {tier.label}
          </span>
        )}
        {raw != null && raw !== value && (
          <p className="text-[10px] text-orange-700 font-mono mt-1">raw: {raw.toFixed(4)}</p>
        )}
      </div>
    </Root>
  );
}
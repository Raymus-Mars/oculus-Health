import { useId } from 'react';

interface RingItem {
  value: number;
  goal: number;
  color: string;
  trackColor: string;
  icon: 'steps' | 'food' | 'active' | 'kick' | 'water' | 'baby' | 'moon';
}

export function ConcentricTripleRings({
  rings,
  size = 132,
}: {
  rings: [RingItem, RingItem, RingItem];
  size?: number;
}) {
  const center = size / 2;
  const radii = [54, 40, 26];
  const strokeWidth = 10.5;
  // Open horseshoe arc: 270 deg sweep starting at 135 deg
  const startAngleDeg = 135;
  const maxSweepDeg = 270;

  const describeArc = (r: number, startDeg: number, endDeg: number) => {
    const startRad = (startDeg * Math.PI) / 180;
    const endRad = (endDeg * Math.PI) / 180;
    const x1 = center + r * Math.cos(startRad);
    const y1 = center + r * Math.sin(startRad);
    const x2 = center + r * Math.cos(endRad);
    const y2 = center + r * Math.sin(endRad);
    const largeArcFlag = endDeg - startDeg <= 180 ? 0 : 1;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArcFlag} 1 ${x2} ${y2}`;
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0 overflow-visible"
      role="img"
      aria-label="Daily concentric progress rings"
    >
      {rings.map((ring, idx) => {
        const r = radii[idx];
        const pct = Math.max(0.06, Math.min(1, ring.value / Math.max(ring.goal, 1)));
        const trackEnd = startAngleDeg + maxSweepDeg;
        const fillEnd = startAngleDeg + maxSweepDeg * pct;
        const headRad = (startAngleDeg * Math.PI) / 180;
        const hx = center + r * Math.cos(headRad);
        const hy = center + r * Math.sin(headRad);

        return (
          <g key={idx}>
            <path
              d={describeArc(r, startAngleDeg, trackEnd)}
              fill="none"
              stroke={ring.trackColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            <path
              d={describeArc(r, startAngleDeg, fillEnd)}
              fill="none"
              stroke={ring.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            {/* Tiny dot seated at track head for tactile clarity */}
            <circle cx={hx} cy={hy} r="3" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
        );
      })}
    </svg>
  );
}

/* Oversized faint corner watermarks for solid vibrant bento cards */
export function BentoWatermark({
  variant,
}: {
  variant:
    | 'stethoscope'
    | 'route'
    | 'viewfinder'
    | 'heart_bump'
    | 'baby_bottle'
    | 'shield_rx'
    | 'thermometer'
    | 'chart'
    | 'dumbbell'
    | 'stopwatch';
}) {
  const cls = 'pointer-events-none absolute -bottom-3 -right-3 h-28 w-28 text-white/15 select-none';
  if (variant === 'dumbbell') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <g transform="rotate(-28 60 60)">
          <rect x="16" y="42" width="12" height="36" rx="5" fill="currentColor" />
          <rect x="30" y="34" width="12" height="52" rx="5" fill="currentColor" />
          <rect x="42" y="54" width="36" height="12" rx="4" fill="currentColor" />
          <rect x="78" y="34" width="12" height="52" rx="5" fill="currentColor" />
          <rect x="92" y="42" width="12" height="36" rx="5" fill="currentColor" />
        </g>
      </svg>
    );
  }
  if (variant === 'stopwatch') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="pointer-events-none absolute -bottom-4 -right-4 h-36 w-36 text-white/[0.15] select-none">
        <circle cx="60" cy="68" r="36" stroke="currentColor" strokeWidth="9" />
        <path d="M48 20h24M60 20v12M88 38l8-8M60 68V48M60 68l14 10" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (variant === 'stethoscope') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className="pointer-events-none absolute -bottom-4 -right-4 h-36 w-36 text-white/[0.15]">
        <path d="M36 22v28c0 14 11 25 25 25s25-11 25-25V22" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
        <path d="M61 75v12c0 11 9 20 20 20h10" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
        <circle cx="96" cy="107" r="10" fill="currentColor" />
        <path d="M61 30v24M49 42h24" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'route') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <circle cx="28" cy="84" r="18" stroke="currentColor" strokeWidth="8" />
        <circle cx="92" cy="84" r="18" stroke="currentColor" strokeWidth="8" />
        <path d="M28 84l26-34h24l14 34M54 50l-8-14h16" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (variant === 'viewfinder') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <path d="M22 42V28a6 6 0 016-6h14M98 42V28a6 6 0 00-6-6H78M22 78v14a6 6 0 006 6h14M98 78v14a6 6 0 01-6 6H78" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
        <circle cx="60" cy="60" r="19" stroke="currentColor" strokeWidth="8" />
        <circle cx="60" cy="60" r="7" fill="currentColor" />
      </svg>
    );
  }
  if (variant === 'heart_bump') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <path d="M60 98S20 74 20 44c0-13 10-23 23-23 8 0 14 4 17 10 3-6 9-10 17-10 13 0 23 10 23 23 0 30-40 54-40 54z" stroke="currentColor" strokeWidth="9" strokeLinejoin="round" />
      </svg>
    );
  }
  if (variant === 'baby_bottle') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <rect x="38" y="38" width="44" height="64" rx="14" stroke="currentColor" strokeWidth="8" />
        <path d="M46 38V26a6 6 0 016-6h16a6 6 0 016 6v12" stroke="currentColor" strokeWidth="8" />
        <path d="M48 62h16M48 78h12" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'thermometer') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <path d="M48 70V30a12 12 0 1124 0v40a22 22 0 11-24 0z" stroke="currentColor" strokeWidth="8" />
        <circle cx="60" cy="86" r="10" fill="currentColor" />
      </svg>
    );
  }
  if (variant === 'shield_rx') {
    return (
      <svg viewBox="0 0 120 120" fill="none" className={cls}>
        <path d="M60 16l36 14v30c0 24-15 39-36 46-21-7-36-22-36-46V30l36-14z" stroke="currentColor" strokeWidth="8" strokeLinejoin="round" />
        <path d="M60 44v28M46 58h28" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" fill="none" className={cls}>
      <path d="M22 92h76M32 76V52M54 76V34M76 76V46M96 76V26" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}

/* Soft pastel mini-illustrations tucked along the bottom of 2-column white vitals tiles */
export function MetricWatermark({
  type,
}: {
  type: 'ecg' | 'weight_area' | 'runner' | 'sleep_moon' | 'spo2_drop' | 'stress_calm' | 'hrv_plus' | 'diet_bars';
}) {
  const gradId = useId();
  if (type === 'ecg') {
    return (
      <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
        <path
          d="M0 32h32l8-10 8 18 10-30 10 34 8-16 8 4h32l8-7 8 11 10-16 10 12h28"
          fill="none"
          stroke="#F472B6"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.55"
        />
        <circle cx="152" cy="18" r="10" fill="#FCE7F3" />
        <path d="M152 22s-5-3-5-6a2.8 2.8 0 015-1.7A2.8 2.8 0 01157 16c0 3-5 6-5 6z" fill="#EC4899" fillOpacity="0.7" />
      </svg>
    );
  }
  if (type === 'weight_area') {
    return (
      <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C5CFA" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7C5CFA" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d="M0 34 Q 30 22 60 28 T 120 18 T 180 20 L 180 48 L 0 48 Z" fill={`url(#${gradId})`} />
        <path d="M0 34 Q 30 22 60 28 T 120 18 T 180 20" fill="none" stroke="#7C5CFA" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="150" cy="20" r="4" fill="#7C5CFA" />
      </svg>
    );
  }
  if (type === 'runner') {
    return (
      <svg viewBox="0 0 90 56" className="h-12 w-20" aria-hidden="true">
        <ellipse cx="46" cy="48" rx="34" ry="8" fill="#DCFCE7" />
        <circle cx="52" cy="14" r="5" fill="#129A4E" fillOpacity="0.5" />
        <path d="M40 24l10-3 8 8-6 10 10 9M46 30l-9 9-10-2" stroke="#129A4E" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.55" fill="none" />
      </svg>
    );
  }
  if (type === 'sleep_moon') {
    return (
      <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
        <path d="M0 36 Q 45 20 90 30 T 180 26 L 180 48 L 0 48 Z" fill="#EDE9FE" />
        <path d="M138 14a10 10 0 1012 12 8 8 0 11-12-12z" fill="#7C5CFA" fillOpacity="0.6" />
        <circle cx="122" cy="18" r="2" fill="#A78BFA" />
        <circle cx="158" cy="12" r="1.5" fill="#A78BFA" />
      </svg>
    );
  }
  if (type === 'spo2_drop') {
    return (
      <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
        <path d="M0 34 Q 40 30 78 24 T 156 26 T 180 22" fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeOpacity="0.55" strokeLinecap="round" />
        <path d="M150 10c6 8 10 13 10 18a10 10 0 11-20 0c0-5 4-10 10-18z" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.8" strokeOpacity="0.7" />
      </svg>
    );
  }
  if (type === 'stress_calm') {
    return (
      <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
        <circle cx="148" cy="30" r="22" fill="#F3E8FF" />
        <circle cx="148" cy="30" r="14" fill="#E9D5FF" />
        <circle cx="143" cy="27" r="1.8" fill="#7C5CFA" />
        <circle cx="153" cy="27" r="1.8" fill="#7C5CFA" />
        <path d="M142 33q6 5 12 0" fill="none" stroke="#7C5CFA" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'hrv_plus') {
    return (
      <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
        <path d="M0 34 Q 35 28 65 20 T 128 24 T 180 14" fill="none" stroke="#FB7185" strokeWidth="2.2" strokeOpacity="0.6" strokeLinecap="round" />
        <circle cx="148" cy="26" r="12" fill="#FFE4E6" />
        <path d="M148 21v10M143 26h10" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 48" className="h-12 w-full" aria-hidden="true">
      <rect x="18" y="20" width="16" height="24" rx="5" fill="#FDE68A" />
      <rect x="44" y="12" width="16" height="32" rx="5" fill="#86EFAC" />
      <rect x="70" y="24" width="16" height="20" rx="5" fill="#BAE6FD" />
      <rect x="96" y="16" width="16" height="28" rx="5" fill="#DDD6FE" />
      <rect x="122" y="26" width="16" height="18" rx="5" fill="#FECDD3" />
    </svg>
  );
}

/* Flat vector illustration for the contextual nudge banner */
export function NudgePlateIllustration() {
  return (
    <svg viewBox="0 0 72 58" className="h-14 w-16 shrink-0" aria-hidden="true">
      <ellipse cx="36" cy="40" rx="28" ry="12" fill="#FFF2E2" />
      <circle cx="36" cy="30" r="21" fill="#FFFFFF" stroke="#EEF1F5" strokeWidth="2" />
      <circle cx="36" cy="30" r="15" fill="#FEF3C7" />
      <path d="M24 30a12 12 0 0114-11v11z" fill="#129A4E" fillOpacity="0.8" />
      <path d="M38 19a12 12 0 0110 11H38z" fill="#FF8A2B" fillOpacity="0.85" />
      <circle cx="32" cy="37" r="5" fill="#7C5CFA" fillOpacity="0.7" />
      <circle cx="44" cy="36" r="4" fill="#EF4444" fillOpacity="0.65" />
    </svg>
  );
}

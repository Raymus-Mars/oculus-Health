import { useState } from 'react';
import type { LabBiomarker, NutritionRiskDigest, WorkoutSplit } from '../types/oculus';

export function NutritionTrendChart({ digest }: { digest: NutritionRiskDigest }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const series = digest.daily_series;
  const w = 520;
  const h = 180;
  const padX = 36;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const maxCarb = Math.max(...series.map((d) => d.carbsG), 360);
  const toX = (i: number) => padX + (i / Math.max(series.length - 1, 1)) * innerW;
  const toY = (val: number, max: number) => padY + innerH - (val / max) * innerH;

  const carbPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(d.carbsG, maxCarb)}`).join(' ');
  const protPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(d.proteinG, 160)}`).join(' ');
  const sodPath = series.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(d.sodiumMg, 3500)}`).join(' ');
  const active = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
        <div className="flex flex-wrap items-center gap-4 font-semibold">
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#FF8A2B]" /> Carbs (g)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-[#129A4E]" /> Protein (g)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-[#EF4444]" /> Sodium (mg)
          </span>
        </div>
        <span className="tabular-nums font-bold text-[#111827]">
          {active.day}: {active.carbsG}g C · {active.proteinG}g P · {active.sodiumMg}mg Na · {active.waterL}L
        </span>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full cursor-crosshair" role="img" aria-label="Rolling nutritional trend curve">
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padY + innerH - innerH * ratio;
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="#111827"
                strokeOpacity="0.07"
                strokeDasharray="3 4"
              />
            );
          })}
          <path d={carbPath} fill="none" stroke="#FF8A2B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d={protPath} fill="none" stroke="#129A4E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d={sodPath} fill="none" stroke="#EF4444" strokeWidth="1.7" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />
          {series.map((d, i) => {
            const cx = toX(i);
            const isSel = hoveredIdx === i;
            return (
              <g key={d.day} onMouseEnter={() => setHoveredIdx(i)} onMouseLeave={() => setHoveredIdx(null)}>
                <rect x={cx - innerW / (series.length * 2)} y={0} width={innerW / series.length} height={h} fill="transparent" />
                {isSel && (
                  <line x1={cx} y1={padY} x2={cx} y2={h - padY} stroke="#111827" strokeOpacity="0.16" strokeWidth="1" />
                )}
                <circle cx={cx} cy={toY(d.carbsG, maxCarb)} r={isSel ? 5 : 3.2} fill="#FF8A2B" />
                <circle cx={cx} cy={toY(d.proteinG, 160)} r={isSel ? 5 : 3.2} fill="#129A4E" />
                <text x={cx} y={h - 4} textAnchor="middle" fontSize="10" fill="#6B7280" className="font-mono-data">
                  {d.day}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function RunRouteMap({
  points,
  activeKm,
  totalKm = 10,
  colorMode = 'pace',
  coordsLabel = '6.4474° N, 3.4582° E · Lekki–Ikoyi Bridge',
  progressPct,
  compact = false,
}: {
  points: Array<{ x: number; y: number; elev: number }>;
  activeKm: number | null;
  totalKm?: number;
  colorMode?: 'pace' | 'hr' | 'elev';
  coordsLabel?: string;
  progressPct?: number;
  compact?: boolean;
}) {
  const safePts = points.length >= 2 ? points : [{ x: 24, y: 120, elev: 4 }, { x: 300, y: 90, elev: 12 }];
  const pathData = safePts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const ratio =
    typeof progressPct === 'number'
      ? Math.max(0, Math.min(1, progressPct))
      : activeKm !== null
      ? Math.max(0, Math.min(1, activeKm / Math.max(totalKm, 1)))
      : 0.35;
  const highlightIdx = Math.min(Math.round(ratio * (safePts.length - 1)), safePts.length - 1);
  const pt = safePts[highlightIdx] || safePts[0];
  const progressPath = safePts
    .slice(0, highlightIdx + 1)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const gradColors =
    colorMode === 'hr'
      ? ['#29A3F6', '#FF8A2B', '#EF4444']
      : colorMode === 'elev'
      ? ['#129A4E', '#7C5CFA', '#29A3F6']
      : ['#129A4E', '#FF8A2B', '#7C5CFA'];

  return (
    <div className="relative overflow-hidden rounded-[22px] border border-[#E5EDF5] bg-[#EEF6FC]">
      <svg
        viewBox="0 0 340 185"
        className={compact ? 'h-28 w-full' : 'h-56 w-full'}
        role="img"
        aria-label="GPS route trace"
      >
        <defs>
          <linearGradient id={`routeGrad_${colorMode}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={gradColors[0]} />
            <stop offset="55%" stopColor={gradColors[1]} />
            <stop offset="100%" stopColor={gradColors[2]} />
          </linearGradient>
        </defs>
        <path d="M 0 112 Q 95 96 175 110 T 340 100 L 340 185 L 0 185 Z" fill="#29A3F6" fillOpacity="0.11" />
        <path d="M 0 38 Q 120 56 210 34 T 340 44 L 340 0 L 0 0 Z" fill="#129A4E" fillOpacity="0.06" />
        {[35, 75, 115, 155].map((y) => (
          <line key={y} x1="0" y1={y} x2={340} y2={y} stroke="#1E3A5F" strokeOpacity="0.05" />
        ))}
        {[55, 115, 175, 235, 295].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2={185} stroke="#1E3A5F" strokeOpacity="0.05" />
        ))}
        {typeof progressPct === 'number' ? (
          <>
            <path d={pathData} fill="none" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="4" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={progressPath} fill="none" stroke={`url(#routeGrad_${colorMode})`} strokeOpacity="0.22" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d={progressPath} fill="none" stroke={`url(#routeGrad_${colorMode})`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <path d={pathData} fill="none" stroke={`url(#routeGrad_${colorMode})`} strokeOpacity="0.2" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d={pathData} fill="none" stroke={`url(#routeGrad_${colorMode})`} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        <circle cx={safePts[0].x} cy={safePts[0].y} r="5.5" fill="#129A4E" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx={safePts[safePts.length - 1].x} cy={safePts[safePts.length - 1].y} r="4.5" fill="#14181F" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx={pt.x} cy={pt.y} r="10" fill={gradColors[1]} fillOpacity="0.24" />
        <circle cx={pt.x} cy={pt.y} r="5" fill={gradColors[1]} stroke="#FFFFFF" strokeWidth="2" />
        {!compact && (
          <>
            <text x={14} y={20} fontSize="10" fill="#334155" opacity="0.85" className="font-mono-data">
              {coordsLabel}
            </text>
            <text x={14} y={175} fontSize="10" fill="#475569" opacity="0.85" className="font-mono-data">
              Elev +{pt.elev}m · Auto-pause verified
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

export function PaceElevationChart({
  splits,
  activeKm,
  onSelectKm,
}: {
  splits: WorkoutSplit[];
  activeKm: number | null;
  onSelectKm: (km: number | null) => void;
}) {
  const maxSec = Math.max(...splits.map((s) => s.pace_sec), 340) + 12;
  const minSec = Math.min(...splits.map((s) => s.pace_sec), 285) - 12;

  return (
    <div
      className="grid gap-1.5 pt-2"
      style={{ gridTemplateColumns: `repeat(${Math.max(splits.length, 1)}, minmax(0, 1fr))` }}
    >
      {splits.map((s) => {
        const speedNorm = Math.max(0.24, Math.min(1, (maxSec - s.pace_sec) / Math.max(maxSec - minSec, 1)));
        const heightPct = Math.round(speedNorm * 100);
        const isActive = activeKm === s.km;
        return (
          <button
            key={s.km}
            type="button"
            onMouseEnter={() => onSelectKm(s.km)}
            onMouseLeave={() => onSelectKm(null)}
            onClick={() => onSelectKm(isActive ? null : s.km)}
            className="group flex flex-col items-center gap-1.5 focus-visible:outline-none"
            aria-label={`Kilometer ${s.km}, pace ${s.pace_per_km}`}
          >
            <span className={`tabular-nums text-[10px] font-bold transition-opacity ${isActive ? 'text-[#7C5CFA] opacity-100' : 'text-[#6B7280] opacity-0 group-hover:opacity-100'}`}>
              {s.pace_per_km}
            </span>
            <div className="flex h-28 w-full items-end rounded-lg bg-[#F3F4F6] p-0.5">
              <div
                style={{ height: `${heightPct}%` }}
                className={`w-full rounded-[6px] transition-colors ${
                  isActive
                    ? 'bg-[#7C5CFA]'
                    : s.pace_sec <= 308
                    ? 'bg-[#129A4E]'
                    : 'bg-[#FF8A2B]/85 group-hover:bg-[#FF8A2B]'
                }`}
              />
            </div>
            <span className="tabular-nums text-[11px] font-semibold text-[#6B7280]">K{s.km}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ElevationProfileChart({
  points,
}: {
  points: Array<{ x: number; y: number; elev: number }>;
}) {
  const w = 440;
  const h = 112;
  const px = 18;
  const py = 14;
  const iw = w - px * 2;
  const ih = h - py * 2;
  const maxElev = Math.max(...points.map((p) => p.elev), 20);
  const minElev = Math.min(...points.map((p) => p.elev), 0);
  const toX = (i: number) => px + (i / Math.max(points.length - 1, 1)) * iw;
  const toY = (e: number) => py + ih - ((e - minElev) / Math.max(maxElev - minElev, 1)) * ih;
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(p.elev)}`).join(' ');
  const area = `${line} L ${toX(points.length - 1)} ${h - py} L ${px} ${h - py} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-28 w-full" role="img" aria-label="Elevation profile">
      <defs>
        <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#129A4E" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#129A4E" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#elevFill)" />
      <path d={line} fill="none" stroke="#129A4E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <text x={px} y={11} fontSize="9.5" fill="#6B7280" className="font-mono-data">
        Peak {maxElev}m · Min {minElev}m
      </text>
    </svg>
  );
}

export function SleepPerformanceChart({
  data,
}: {
  data: Array<{ day: string; sleepHrs: number; readiness: number; paceScore: number }>;
}) {
  const w = 460;
  const h = 148;
  const px = 28;
  const py = 18;
  const iw = w - px * 2;
  const ih = h - py * 2;
  const colW = iw / Math.max(data.length, 1);
  const toX = (i: number) => px + i * colW + colW / 2;
  const toSleepY = (hrs: number) => py + ih - (Math.min(hrs, 9) / 9) * ih;
  const toPerfY = (score: number) => py + ih - ((Math.max(40, Math.min(100, score)) - 40) / 60) * ih;

  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toPerfY(d.paceScore)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full" role="img" aria-label="Sleep hours versus run pace performance">
      {[0.25, 0.5, 0.75].map((r) => (
        <line key={r} x1={px} y1={py + ih * r} x2={w - px} y2={py + ih * r} stroke="#111827" strokeOpacity="0.06" strokeDasharray="3 4" />
      ))}
      {data.map((d, i) => {
        const y = toSleepY(d.sleepHrs);
        return (
          <g key={d.day}>
            <rect
              x={toX(i) - 11}
              y={y}
              width={22}
              height={Math.max(6, py + ih - y)}
              rx={7}
              fill="#DDD6FE"
            />
            <text x={toX(i)} y={h - 2} textAnchor="middle" fontSize="10" fill="#6B7280" className="font-mono-data">
              {d.day}
            </text>
          </g>
        );
      })}
      <path d={line} fill="none" stroke="#FF8A2B" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => (
        <circle key={d.day} cx={toX(i)} cy={toPerfY(d.paceScore)} r="4" fill="#FF8A2B" stroke="#FFFFFF" strokeWidth="1.6" />
      ))}
    </svg>
  );
}

export function Vo2TrendChart({
  data,
}: {
  data: Array<{ label: string; vo2: number }>;
}) {
  const w = 280;
  const h = 84;
  const px = 14;
  const py = 12;
  const iw = w - px * 2;
  const ih = h - py * 2;
  const min = Math.min(...data.map((d) => d.vo2)) - 0.5;
  const max = Math.max(...data.map((d) => d.vo2)) + 0.5;
  const toX = (i: number) => px + (i / Math.max(data.length - 1, 1)) * iw;
  const toY = (v: number) => py + ih - ((v - min) / Math.max(max - min, 0.1)) * ih;
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(d.vo2)}`).join(' ');
  const area = `${line} L ${toX(data.length - 1)} ${h - py} L ${px} ${h - py} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full" role="img" aria-label="VO2 max 6-week trend">
      <defs>
        <linearGradient id="vo2Fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7C5CFA" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#7C5CFA" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#vo2Fill)" />
      <path d={line} fill="none" stroke="#7C5CFA" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => (
        <circle key={d.label} cx={toX(i)} cy={toY(d.vo2)} r="3" fill="#7C5CFA" />
      ))}
    </svg>
  );
}

export function WhoGrowthChart({
  data,
}: {
  data: Array<{ week: number; p3: number; p15: number; p50: number; p85: number; p97: number; baby: number }>;
}) {
  const w = 440;
  const h = 165;
  const px = 32;
  const py = 18;
  const iw = w - px * 2;
  const ih = h - py * 2;
  const toX = (wk: number) => px + (wk / 9) * iw;
  const toY = (kg: number) => py + ih - ((kg - 2) / 6) * ih;

  const line = (key: 'p3' | 'p15' | 'p50' | 'p85' | 'p97' | 'baby') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(d.week)} ${toY(d[key])}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-44 w-full" role="img" aria-label="WHO infant weight percentile curve">
      <path d={line('p97')} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="3 3" strokeWidth="1" />
      <path d={line('p85')} fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
      <path d={line('p50')} fill="none" stroke="#00D4AA" strokeOpacity="0.65" strokeWidth="1.4" strokeDasharray="4 3" />
      <path d={line('p15')} fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
      <path d={line('p3')} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="3 3" strokeWidth="1" />
      <path d={line('baby')} fill="none" stroke="#EC4899" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d) => (
        <g key={d.week}>
          <circle cx={toX(d.week)} cy={toY(d.baby)} r="3.4" fill="#EC4899" />
          <text x={toX(d.week)} y={h - 3} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.6" className="font-mono-data">
            W{d.week}
          </text>
        </g>
      ))}
      <text x={w - px} y={toY(7.2) - 4} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.55" className="font-mono-data">P97</text>
      <text x={w - px} y={toY(5.7) + 11} textAnchor="end" fontSize="9" fill="#00D4AA" className="font-mono-data">P50</text>
      <text x={w - px} y={toY(5.9) - 8} textAnchor="end" fontSize="9.5" fill="#EC4899" className="font-mono-data">Baby Tobi (5.9 kg)</text>
    </svg>
  );
}

export function BiomarkerSparkline({ marker }: { marker: LabBiomarker }) {
  const vals = marker.history.map((h) => h.value);
  const min = Math.min(...vals) * 0.92;
  const max = Math.max(...vals) * 1.08;
  const w = 132;
  const h = 36;
  const color = marker.status === 'optimal' ? '#00D4AA' : marker.status === 'watch' ? '#F5A623' : '#FF4757';
  const pts = vals
    .map((v, i) => {
      const x = 6 + (i / Math.max(vals.length - 1, 1)) * (w - 12);
      const y = h - 6 - ((v - min) / Math.max(max - min, 0.1)) * (h - 12);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-32" aria-label={`${marker.marker} trend`}>
      <path d={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => {
        const x = 6 + (i / Math.max(vals.length - 1, 1)) * (w - 12);
        const y = h - 6 - ((v - min) / Math.max(max - min, 0.1)) * (h - 12);
        return <circle key={i} cx={x} cy={y} r="2.6" fill={color} />;
      })}
    </svg>
  );
}

export function VitalsSparkChart({
  data,
}: {
  data: Array<{ day: string; hr: number; hrv: number; sysBp: number; diaBp: number; tempC: number; spo2: number }>;
}) {
  const w = 440;
  const h = 118;
  const px = 28;
  const py = 14;
  const iw = w - px * 2;
  const ih = h - py * 2;
  const toX = (i: number) => px + (i / Math.max(data.length - 1, 1)) * iw;
  const sysPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${py + ih - ((d.sysBp - 95) / 45) * ih}`).join(' ');
  const hrPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${py + ih - ((d.hr - 40) / 40) * ih}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-28 w-full" role="img" aria-label="7-day blood pressure and resting heart rate trend">
      <line x1={px} y1={py + ih * 0.5} x2={w - px} y2={py + ih * 0.5} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 4" />
      <path d={sysPath} fill="none" stroke="#6366F1" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d={hrPath} fill="none" stroke="#00D4AA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => (
        <text key={d.day} x={toX(i)} y={h - 2} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.6" className="font-mono-data">
          {d.day.replace('Dec ', 'D')}
        </text>
      ))}
    </svg>
  );
}

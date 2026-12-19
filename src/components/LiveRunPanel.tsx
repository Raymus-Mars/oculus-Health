import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  MapPin,
  Pause,
  Play,
  Radio,
  Square,
} from 'lucide-react';
import {
  SAVED_WORKOUT_ROUTES,
  type SavedWorkoutRoute,
} from '../data/seedData';
import type { WorkoutSplit, WorkoutTelemetry } from '../types/oculus';
import { RunRouteMap } from './Charts';

function formatClock(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatPace(secPerKm: number): string {
  const safe = Math.max(180, Math.min(720, Math.round(secPerKm)));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

interface GpsCoord {
  lat: number;
  lng: number;
  elev?: number;
  timestamp?: number;
}

function haversineKm(a: GpsCoord, b: GpsCoord): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

function projectGpsToRoutePoints(coords: GpsCoord[]): Array<{ x: number; y: number; elev: number }> {
  if (coords.length < 2) return [];
  const lats = coords.map((c) => c.lat);
  const lngs = coords.map((c) => c.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(maxLat - minLat, 0.0005);
  const lngSpan = Math.max(maxLng - minLng, 0.0005);
  const padX = 34;
  const padY = 30;
  const innerW = 340 - padX * 2;
  const innerH = 185 - padY * 2;

  return coords.map((c) => ({
    x: Number((padX + ((c.lng - minLng) / lngSpan) * innerW).toFixed(1)),
    y: Number((padY + innerH - ((c.lat - minLat) / latSpan) * innerH).toFixed(1)),
    elev: Math.round(c.elev ?? 8),
  }));
}

interface LiveRunPanelProps {
  preselectedRoute: SavedWorkoutRoute;
  beaconActive: boolean;
  onToggleBeacon: () => void;
  onFinishWorkout: (workout: WorkoutTelemetry) => void;
}

export function LiveRunPanel({
  preselectedRoute,
  beaconActive,
  onToggleBeacon,
  onFinishWorkout,
}: LiveRunPanelProps) {
  const [sport, setSport] = useState<'run' | 'walk' | 'ride'>(preselectedRoute.sport);
  const [route, setRoute] = useState<SavedWorkoutRoute>(preselectedRoute);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [hrBpm, setHrBpm] = useState(118);
  const [cadence, setCadence] = useState(170);
  const [laps, setLaps] = useState<WorkoutSplit[]>([]);
  const [gpsStatus, setGpsStatus] = useState<'ready' | 'searching' | 'live' | 'sim' | 'denied'>('ready');
  const [gpsAccuracyM, setGpsAccuracyM] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<GpsCoord[]>([]);
  const [currentCoord, setCurrentCoord] = useState<GpsCoord | null>(null);
  const [copiedBeacon, setCopiedBeacon] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lastLapDistRef = useRef(0);
  const lastLapSecRef = useRef(0);
  const lastGpsFixRef = useRef<GpsCoord | null>(null);
  const realGpsMovedAtRef = useRef<number>(0);
  const elevGainRef = useRef(0);

  useEffect(() => {
    setRoute(preselectedRoute);
    setSport(preselectedRoute.sport);
  }, [preselectedRoute]);

  const requestGpsLock = () => {
    setGpsError(null);
    if (!('geolocation' in navigator)) {
      setGpsStatus('sim');
      setGpsError('Geolocation is not supported in this browser; using demo route pace.');
      return;
    }
    setGpsStatus('searching');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const fix: GpsCoord = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          elev: typeof pos.coords.altitude === 'number' ? pos.coords.altitude : 8,
          timestamp: pos.timestamp,
        };
        setCurrentCoord(fix);
        setGpsAccuracyM(Math.round(pos.coords.accuracy));
        setGpsStatus('live');
        if (running) {
          lastGpsFixRef.current = fix;
          setGpsCoords((prev) => (prev.length === 0 ? [fix] : prev));
        }
      },
      (err) => {
        setGpsStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'sim');
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'GPS permission blocked. Allow location access in your browser bar to record a real trace.'
            : 'Weak GPS signal indoors. Demo route pace remains ready.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  useEffect(() => {
    if (!running) {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    if ('geolocation' in navigator) {
      setGpsStatus((prev) => (prev === 'live' ? 'live' : 'searching'));
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const fix: GpsCoord = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            elev: typeof pos.coords.altitude === 'number' ? pos.coords.altitude : 8,
            timestamp: pos.timestamp,
          };
          setCurrentCoord(fix);
          setGpsAccuracyM(Math.round(pos.coords.accuracy));
          setGpsStatus('live');
          setGpsError(null);

          const prev = lastGpsFixRef.current;
          if (!prev) {
            lastGpsFixRef.current = fix;
            setGpsCoords([fix]);
            return;
          }

          const deltaKm = haversineKm(prev, fix);
          // Filter GPS jitter (< 3m) and unrealistic teleports (> 250m per update)
          if (deltaKm >= 0.003 && deltaKm <= 0.25) {
            lastGpsFixRef.current = fix;
            realGpsMovedAtRef.current = Date.now();
            setDistanceKm((d) => d + deltaKm);
            if (typeof fix.elev === 'number' && typeof prev.elev === 'number' && fix.elev > prev.elev) {
              elevGainRef.current += fix.elev - prev.elev;
            }
            setGpsCoords((arr) => (arr.length > 600 ? [...arr.slice(-599), fix] : [...arr, fix]));
          }
        },
        (err) => {
          setGpsStatus((prev) => (prev === 'live' ? 'live' : err.code === err.PERMISSION_DENIED ? 'denied' : 'sim'));
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 8000 }
      );
    } else {
      setGpsStatus('sim');
    }

    const paceSecBase = sport === 'ride' ? 124 : sport === 'walk' ? 490 : 316;
    const speedKmPerSec = 1 / paceSecBase;

    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      // Use simulated outdoor pace only if real GPS hasn't delivered a movement delta in the last 6s
      const gpsMovingRecently = Date.now() - realGpsMovedAtRef.current < 6000;
      if (!gpsMovingRecently) {
        setDistanceKm((prev) => prev + speedKmPerSec * (0.94 + Math.random() * 0.14));
      }
      setHrBpm((prev) => {
        const target = sport === 'ride' ? 148 : sport === 'walk' ? 116 : 156;
        return Math.round(prev + (target - prev) * 0.12 + (Math.random() - 0.5) * 4);
      });
      setCadence(
        sport === 'ride'
          ? 86 + Math.round((Math.random() - 0.5) * 6)
          : sport === 'walk'
          ? 122 + Math.round((Math.random() - 0.5) * 6)
          : 174 + Math.round((Math.random() - 0.5) * 6)
      );
    }, 1000);

    return () => {
      window.clearInterval(id);
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [running, sport]);

  const liveProjectedPoints = projectGpsToRoutePoints(gpsCoords);
  const displayedRoutePoints = liveProjectedPoints.length >= 2 ? liveProjectedPoints : route.points;
  const displayedCoordsLabel = currentCoord
    ? `${formatCoords(currentCoord.lat, currentCoord.lng)}${gpsAccuracyM !== null ? ` · ±${gpsAccuracyM}m` : ''}`
    : route.coordsLabel;

  const currentPaceSec =
    distanceKm > 0.02
      ? elapsedSec / distanceKm
      : sport === 'ride'
      ? 124
      : sport === 'walk'
      ? 490
      : 316;
  const progressPct = Math.min(1, distanceKm / Math.max(route.distanceKm, 0.5));

  const recordLap = () => {
    const lapDist = Math.max(0.01, distanceKm - lastLapDistRef.current);
    const lapTime = Math.max(1, elapsedSec - lastLapSecRef.current);
    const paceSec = Math.round(lapTime / lapDist);
    lastLapDistRef.current = distanceKm;
    lastLapSecRef.current = elapsedSec;
    setLaps((prev) => [
      ...prev,
      {
        km: prev.length + 1,
        pace_per_km: formatPace(paceSec),
        pace_sec: paceSec,
        avg_hr: hrBpm,
        elev_delta_m: Math.round((Math.random() - 0.35) * 14),
        cadence_spm: cadence,
      },
    ]);
  };

  const handleFinish = () => {
    setRunning(false);
    const finalDist = Math.max(0.15, Number(distanceKm.toFixed(2)));
    const finalTime = Math.max(60, elapsedSec);
    const avgPaceSec = Math.round(finalTime / finalDist);
    const generatedSplits: WorkoutSplit[] =
      laps.length > 0
        ? laps
        : [
            {
              km: 1,
              pace_per_km: formatPace(avgPaceSec),
              pace_sec: avgPaceSec,
              avg_hr: hrBpm,
              elev_delta_m: Math.round(elevGainRef.current || route.elevationGainM * 0.4),
              cadence_spm: cadence,
            },
          ];

    const kcalEst = Math.round(finalDist * (sport === 'ride' ? 32 : sport === 'walk' ? 52 : 68));
    const saved: WorkoutTelemetry = {
      workout_id: `wk_live_${Date.now()}`,
      profile_id: 'adaeze',
      sport: sport === 'ride' ? 'ride' : 'run',
      title: `${sport === 'ride' ? 'Live Ride' : sport === 'walk' ? 'Recovery Walk' : 'Live Run'} — ${
        liveProjectedPoints.length >= 2 ? 'GPS Trace' : route.name.split(' ')[0]
      }`,
      route_name: liveProjectedPoints.length >= 2 ? 'Live GPS Route' : route.name,
      recorded_at: new Date().toISOString(),
      distance_km: finalDist,
      moving_time_sec: finalTime,
      elapsed_time_sec: finalTime,
      avg_pace_per_km: formatPace(avgPaceSec),
      avg_hr_bpm: hrBpm,
      max_hr_bpm: Math.min(194, hrBpm + 11),
      elevation_gain_m: Math.max(4, Math.round(elevGainRef.current || route.elevationGainM * Math.max(0.1, progressPct))),
      avg_cadence_spm: cadence,
      relative_effort: Math.max(18, Math.round(finalTime / 35)),
      vo2_max_estimate: 47.4,
      recovery_readiness_pct: 79,
      pr_badges: [
        ...(finalDist >= 5 ? ['Fresh Live Finish'] : ['Streak Kept']),
        ...(gpsCoords.length >= 2 ? ['Real GPS Trace'] : []),
      ],
      hr_zones: [
        { zone: 'Z1 Recovery', range: '< 128 bpm', pct: 12, minutes: 1, color: '#64748B' },
        { zone: 'Z2 Aerobic Base', range: '128–146 bpm', pct: 34, minutes: 2, color: '#129A4E' },
        { zone: 'Z3 Tempo', range: '147–161 bpm', pct: 38, minutes: 2, color: '#7C5CFA' },
        { zone: 'Z4 Threshold', range: '162–173 bpm', pct: 16, minutes: 1, color: '#FF8A2B' },
      ],
      splits: generatedSplits,
      route_points: displayedRoutePoints,
      sleep_overlay_hours: 7.3,
      safety_beacon_active: beaconActive,
      gps_coords: gpsCoords.length > 0 ? gpsCoords : currentCoord ? [currentCoord] : undefined,
      gps_label: displayedCoordsLabel,
      calories_kcal: kcalEst,
    };

    onFinishWorkout(saved);
    setElapsedSec(0);
    setDistanceKm(0);
    setLaps([]);
    setGpsCoords([]);
    lastLapDistRef.current = 0;
    lastLapSecRef.current = 0;
    lastGpsFixRef.current = null;
    elevGainRef.current = 0;
    setGpsStatus(currentCoord ? 'live' : 'ready');
  };

  const copyBeaconUrl = async () => {
    const link = `https://oculus.health/beacon/live-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Clipboard may be restricted in sandboxed frames
    }
    setCopiedBeacon(true);
    window.setTimeout(() => setCopiedBeacon(false), 2600);
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <section className="bento-card space-y-5 rounded-[24px] p-5 sm:p-6 xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-full border border-[#EEF1F5] bg-[#F7F8FA] p-1">
            {(['run', 'walk', 'ride'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSport(s)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition-colors ${
                  sport === s ? 'bg-[#14181F] text-white' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={requestGpsLock}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                gpsStatus === 'live'
                  ? 'bg-[#ECFDF5] text-[#129A4E]'
                  : gpsStatus === 'denied'
                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                  : gpsStatus === 'searching'
                  ? 'bg-[#FFF7ED] text-[#D9680B]'
                  : 'bg-[#EEF6FC] text-[#2563EB] hover:bg-[#DBEAFE]'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              {gpsStatus === 'live'
                ? gpsCoords.length >= 2
                  ? `GPS Locked (${gpsCoords.length} pts)`
                  : `GPS Locked${gpsAccuracyM !== null ? ` ±${gpsAccuracyM}m` : ''}`
                : gpsStatus === 'searching'
                ? 'Locking GPS...'
                : gpsStatus === 'denied'
                ? 'Enable GPS'
                : gpsStatus === 'sim'
                ? 'Retry GPS (Demo)'
                : 'Enable GPS'}
            </button>
            <button
              type="button"
              onClick={onToggleBeacon}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                beaconActive ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#F3F4F6] text-[#4B5563]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {beaconActive ? 'Beacon Live' : 'Safety Beacon'}
            </button>
          </div>
        </div>

        {gpsError && (
          <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2 text-[11px] font-semibold text-[#B45309]">
            {gpsError}
          </div>
        )}

        <RunRouteMap
          points={displayedRoutePoints}
          activeKm={null}
          totalKm={Math.max(route.distanceKm, distanceKm)}
          colorMode={sport === 'ride' ? 'elev' : 'pace'}
          coordsLabel={displayedCoordsLabel}
          progressPct={liveProjectedPoints.length >= 2 ? 1 : progressPct}
        />

        {/* Sunlit numeric cockpit */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[#F7F8FA] p-3.5">
            <p className="text-[11px] font-semibold text-[#6B7280]">Elapsed</p>
            <p className="tabular-nums mt-0.5 text-2xl font-extrabold text-[#111827]">
              {formatClock(elapsedSec)}
            </p>
          </div>
          <div className="rounded-2xl bg-[#ECFDF5] p-3.5">
            <p className="text-[11px] font-semibold text-[#129A4E]">Distance</p>
            <p className="tabular-nums mt-0.5 text-2xl font-extrabold text-[#111827]">
              {distanceKm.toFixed(2)} <span className="text-xs font-semibold text-[#6B7280]">km</span>
            </p>
          </div>
          <div className="rounded-2xl bg-[#FFF7ED] p-3.5">
            <p className="text-[11px] font-semibold text-[#D9680B]">
              {sport === 'ride' ? 'Avg Speed' : 'Live Pace'}
            </p>
            <p className="tabular-nums mt-0.5 text-2xl font-extrabold text-[#111827]">
              {sport === 'ride'
                ? `${((distanceKm / Math.max(elapsedSec, 1)) * 3600).toFixed(1)}`
                : formatPace(currentPaceSec)}{' '}
              <span className="text-xs font-semibold text-[#6B7280]">
                {sport === 'ride' ? 'km/h' : '/km'}
              </span>
            </p>
          </div>
          <div className="rounded-2xl bg-[#F5F3FF] p-3.5">
            <p className="text-[11px] font-semibold text-[#7C5CFA]">Heart Rate</p>
            <p className="tabular-nums mt-0.5 text-2xl font-extrabold text-[#111827]">
              {hrBpm} <span className="text-xs font-semibold text-[#6B7280]">bpm</span>
            </p>
          </div>
        </div>

        {/* Thumb-friendly giant pill controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`flex flex-1 min-w-[140px] items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-92 ${
              running ? 'bg-[#FF8A2B]' : 'bg-[#129A4E]'
            }`}
          >
            {running ? <Pause className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5" />}
            {running ? 'Pause' : elapsedSec > 0 ? 'Resume' : 'Start Session'}
          </button>

          <button
            type="button"
            disabled={elapsedSec === 0}
            onClick={recordLap}
            className="flex items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-5 py-3.5 text-sm font-bold text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-45"
          >
            <Flag className="h-4 w-4 text-[#7C5CFA]" /> Lap
          </button>

          <button
            type="button"
            disabled={elapsedSec === 0}
            onClick={handleFinish}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[#14181F] px-5 py-3.5 text-sm font-bold text-white disabled:opacity-45"
          >
            <Square className="h-3.5 w-3.5" /> Finish &amp; Save
          </button>
        </div>
      </section>

      <div className="flex flex-col gap-5 xl:col-span-5">
        <section className="bento-card space-y-3 rounded-[24px] p-5">
          <h3 className="text-base font-bold text-[#111827]">Select Route Guide</h3>
          <div className="space-y-2">
            {SAVED_WORKOUT_ROUTES.map((rt) => (
              <button
                key={rt.id}
                type="button"
                onClick={() => {
                  setRoute(rt);
                  setSport(rt.sport);
                }}
                className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                  route.id === rt.id
                    ? 'border-[#129A4E] bg-[#ECFDF5]'
                    : 'border-[#EEF1F5] bg-[#F9FAFB] hover:bg-[#F3F4F6]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#111827]">{rt.name}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    {rt.distanceKm} km · +{rt.elevationGainM}m · {rt.estPaceLabel}
                  </p>
                </div>
                <span className="ml-2 shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#129A4E] shadow-sm">
                  {rt.sport}
                </span>
              </button>
            ))}
          </div>
        </section>

        {beaconActive && (
          <section className="bento-card space-y-2.5 rounded-[24px] border-[#FECACA] bg-[#FEF2F2]/60 p-5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#DC2626]">
                <Radio className="h-3.5 w-3.5" /> Live Safety Beacon Active
              </p>
              <button
                type="button"
                onClick={() => void copyBeaconUrl()}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#DC2626] shadow-sm"
              >
                {copiedBeacon ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedBeacon ? 'Copied' : 'Copy link'}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#7F1D1D]">
              Trusted contacts can view your route progress and battery status. Medical vault records are never included.
            </p>
          </section>
        )}

        <section className="bento-card space-y-3 rounded-[24px] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#111827]">Live Laps ({laps.length})</h3>
            <span className="tabular-nums text-xs text-[#6B7280]">
              Cadence {cadence} {sport === 'ride' ? 'rpm' : 'spm'}
            </span>
          </div>
          {laps.length === 0 ? (
            <p className="rounded-2xl bg-[#F7F8FA] p-4 text-center text-xs text-[#6B7280]">
              Tap <span className="font-bold text-[#111827]">Lap</span> during a session to record splits.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF1F5] text-xs tabular-nums">
              {laps.map((l) => (
                <div key={l.km} className="flex items-center justify-between py-2">
                  <span className="font-bold text-[#111827]">Lap {l.km}</span>
                  <span className="font-semibold text-[#129A4E]">{l.pace_per_km} /km</span>
                  <span className="text-[#6B7280]">{l.avg_hr} bpm</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

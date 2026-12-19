import { useEffect, useState } from 'react';
import {
  Award,
  Download,
  Dumbbell,
  Footprints,
  Heart,
  Map as MapIcon,
  Moon,
  Play,
  Radio,
  Share2,
  Shield,
  Timer,
  TrendingUp,
} from 'lucide-react';
import {
  INITIAL_STRENGTH_EXERCISES,
  RECENT_WORKOUTS,
  SAVED_WORKOUT_ROUTES,
  SLEEP_PERF_SERIES,
  VO2_TREND_SERIES,
  type SavedWorkoutRoute,
} from '../data/seedData';
import type { StrengthExercise, WorkoutTelemetry } from '../types/oculus';
import {
  ElevationProfileChart,
  PaceElevationChart,
  RunRouteMap,
  SleepPerformanceChart,
  Vo2TrendChart,
} from './Charts';
import { BentoWatermark, ConcentricTripleRings } from './SunlitGraphics';
import { LiveRunPanel } from './LiveRunPanel';
import { StrengthConsolePanel } from './StrengthConsolePanel';
import { ShareRunCardModal } from './ShareRunCardModal';
import { buildGpxExport, WEARABLE_BRIDGES } from '../services/nativeBridges';

type ActivityTab = 'overview' | 'live' | 'routes' | 'strength';

const WORKOUTS_STORAGE_KEY = 'oculus_saved_workouts_v1';
const ROUTE_FAVS_STORAGE_KEY = 'oculus_favorite_routes_v1';

function loadStoredWorkouts(): WorkoutTelemetry[] {
  try {
    const raw = window.localStorage.getItem(WORKOUTS_STORAGE_KEY);
    if (!raw) return RECENT_WORKOUTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : RECENT_WORKOUTS;
  } catch {
    return RECENT_WORKOUTS;
  }
}

function loadRouteFavs(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(ROUTE_FAVS_STORAGE_KEY);
    if (!raw) return { rt_lekki_10k: true, rt_vi_waterfront: true };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : { rt_lekki_10k: true };
  } catch {
    return { rt_lekki_10k: true };
  }
}

export function ActivityView() {
  const [subTab, setSubTab] = useState<ActivityTab>('overview');
  const [workouts, setWorkouts] = useState<WorkoutTelemetry[]>(() => loadStoredWorkouts());
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string>(RECENT_WORKOUTS[0].workout_id);
  const [activeKm, setActiveKm] = useState<number | null>(null);
  const [mapColorMode, setMapColorMode] = useState<'pace' | 'hr' | 'elev'>('pace');
  const [beaconActive, setBeaconActive] = useState(false);
  const [selectedBridgeIdx, setSelectedBridgeIdx] = useState(0);
  const [preselectedRoute, setPreselectedRoute] = useState<SavedWorkoutRoute>(SAVED_WORKOUT_ROUTES[0]);
  const [routeFavs, setRouteFavs] = useState<Record<string, boolean>>(() => loadRouteFavs());
  const [exercises, setExercises] = useState<StrengthExercise[]>(INITIAL_STRENGTH_EXERCISES);
  const [toast, setToast] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const w = workouts.find((item) => item.workout_id === selectedWorkoutId) || workouts[0];
  const bridge = WEARABLE_BRIDGES[selectedBridgeIdx];

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKOUTS_STORAGE_KEY, JSON.stringify(workouts.slice(0, 12)));
    } catch {
      // If a captured base64 photo exceeds localStorage quota, persist workouts without photo blobs
      try {
        const light = workouts.slice(0, 12).map(({ photo_url: _p, ...rest }) => rest);
        window.localStorage.setItem(WORKOUTS_STORAGE_KEY, JSON.stringify(light));
      } catch {
        // ignore storage errors
      }
    }
  }, [workouts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROUTE_FAVS_STORAGE_KEY, JSON.stringify(routeFavs));
    } catch {
      // ignore storage errors
    }
  }, [routeFavs]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3600);
  };

  const weeklyKm = workouts.reduce((sum, item) => sum + item.distance_km, 0) + 23.18;
  const totalMinutesToday = Math.round(w.moving_time_sec / 60);

  const handleDownloadGpx = (title: string, pts: Array<{ x: number; y: number; elev: number }>) => {
    const gpx = buildGpxExport(title, pts);
    const blob = new Blob([gpx], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.gpx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported GPX route for ${title}.`);
  };

  const handleFinishLiveWorkout = (saved: WorkoutTelemetry) => {
    setWorkouts((prev) => [saved, ...prev]);
    setSelectedWorkoutId(saved.workout_id);
    setSubTab('overview');
    setShareModalOpen(true);
    showToast(`Saved ${saved.title} (${saved.distance_km.toFixed(2)} km). Ready to share!`);
  };

  const handleUpdateWorkoutPhoto = (workoutId: string, photoUrl: string | undefined) => {
    setWorkouts((prev) =>
      prev.map((item) => (item.workout_id === workoutId ? { ...item, photo_url: photoUrl } : item))
    );
  };

  const handleSaveStrengthSession = (volumeKg: number, setsDone: number) => {
    const session: WorkoutTelemetry = {
      ...workouts[0],
      workout_id: `wk_gym_${Date.now()}`,
      sport: 'strength',
      title: `Gym Strength — ${volumeKg.toLocaleString()} kg`,
      route_name: 'Indoor Strength Floor',
      recorded_at: new Date().toISOString(),
      distance_km: 0,
      moving_time_sec: Math.max(900, setsDone * 180),
      elapsed_time_sec: Math.max(900, setsDone * 210),
      avg_pace_per_km: `${setsDone} sets`,
      avg_hr_bpm: 124,
      max_hr_bpm: 152,
      elevation_gain_m: 0,
      avg_cadence_spm: 0,
      relative_effort: Math.min(180, Math.round(volumeKg / 28)),
      pr_badges: ['Strength Streak Kept'],
    };
    setWorkouts((prev) => [session, ...prev]);
    setSelectedWorkoutId(session.workout_id);
    setSubTab('overview');
    showToast(`Logged strength session (${setsDone} sets · ${volumeKg.toLocaleString()} kg).`);
  };

  const toggleRouteFav = (id: string) => {
    setRouteFavs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6 pb-6">
      {toast && (
        <div className="rounded-2xl border border-[#129A4E]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-bold text-[#129A4E]">
          {toast}
        </div>
      )}

      {/* Band 1: Sunlit Athletic Header + Concentric Activity Rings */}
      <section className="wash-athletic -mx-4 px-4 pt-5 pb-5 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-[28px] lg:border lg:border-[#EEF1F5] lg:px-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#129A4E]">
              <Shield className="h-3.5 w-3.5" /> Isolated from Medical Vault shares
            </p>
            <h1 className="mt-0.5 text-2xl font-bold text-[#111827]">Runs &amp; Workouts</h1>
          </div>

          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full border border-[#EEF1F5] bg-white p-1 shadow-sm">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'live', label: 'Live Tracker' },
                { id: 'routes', label: 'Routes' },
                { id: 'strength', label: 'Gym' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  subTab === t.id ? 'bg-[#14181F] text-white' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-9">
          <ConcentricTripleRings
            size={128}
            rings={[
              { value: weeklyKm, goal: 45, color: '#FF8A2B', trackColor: '#FFEDD5', icon: 'steps' },
              { value: totalMinutesToday, goal: 60, color: '#84CC16', trackColor: '#ECFCCB', icon: 'active' },
              { value: w.recovery_readiness_pct, goal: 100, color: '#38BDF8', trackColor: '#E0F2FE', icon: 'moon' },
            ]}
          />

          <div className="grid w-full flex-1 grid-cols-1 gap-3 sm:max-w-md">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF8A2B]" />
                <span className="text-sm font-medium text-[#4B5563]">Weekly distance</span>
              </div>
              <p className="tabular-nums text-right">
                <span className="text-lg font-bold text-[#111827]">{weeklyKm.toFixed(1)}</span>{' '}
                <span className="text-xs font-medium text-[#6B7280]">/ 45 km</span>
              </p>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#84CC16]" />
                <span className="text-sm font-medium text-[#4B5563]">Session duration</span>
              </div>
              <p className="tabular-nums text-right">
                <span className="text-lg font-bold text-[#111827]">{totalMinutesToday}</span>{' '}
                <span className="text-xs font-medium text-[#6B7280]">/ 60 min</span>
              </p>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
                <span className="text-sm font-medium text-[#4B5563]">Recovery readiness</span>
              </div>
              <p className="tabular-nums text-right">
                <span className="text-lg font-bold text-[#111827]">{w.recovery_readiness_pct}</span>{' '}
                <span className="text-xs font-medium text-[#6B7280]">/ 100</span>
              </p>
            </div>
          </div>

          <div className="hidden lg:block lg:max-w-[210px] lg:border-l lg:border-[#E5E7EB]/80 lg:pl-6">
            <p className="text-xs font-semibold text-[#6B7280]">Connected watch</p>
            <p className="mt-1 text-sm font-bold text-[#111827]">{bridge.deviceLabel}</p>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {bridge.lastSyncedLabel} · HRV {bridge.hrvMs} ms
            </p>
          </div>
        </div>
      </section>

      {/* Band 2: Signature Sunlit Asymmetric Bento Hero */}
      {subTab === 'overview' && (
        <section aria-label="Workout quick launchers" className="grid grid-cols-2 gap-3.5 sm:gap-4">
          <button
            type="button"
            onClick={() => setSubTab('live')}
            className="bento-card-hover relative row-span-2 flex min-h-[196px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#129A4E] p-5 text-left text-white shadow-[0_10px_28px_rgba(17,24,39,0.08)] sm:p-6"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <Timer className="h-5 w-5 text-white" strokeWidth={2.2} />
            </span>
            <div className="relative z-10 mt-6">
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Start Live Run</h2>
              <p className="mt-1 text-xs font-medium text-white/90 sm:text-sm">
                GPS trace, laps &amp; safety beacon
              </p>
            </div>
            <BentoWatermark variant="stopwatch" />
          </button>

          <button
            type="button"
            onClick={() => setSubTab('strength')}
            className="bento-card-hover relative flex min-h-[92px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#FF8A2B] p-4 text-left text-white shadow-[0_10px_24px_rgba(17,24,39,0.07)] sm:p-5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <Dumbbell className="h-4.5 w-4.5 text-white" strokeWidth={2.2} />
            </span>
            <div className="relative z-10 mt-2">
              <h2 className="text-base font-bold sm:text-lg">Gym Console</h2>
              <p className="text-[11px] font-medium text-white/90 sm:text-xs">
                Sets, reps, weight &amp; rest timer
              </p>
            </div>
            <BentoWatermark variant="dumbbell" />
          </button>

          <button
            type="button"
            onClick={() => setSubTab('routes')}
            className="bento-card-hover relative flex min-h-[92px] flex-col justify-between overflow-hidden rounded-[22px] bg-[#7C5CFA] p-4 text-left text-white shadow-[0_10px_24px_rgba(17,24,39,0.07)] sm:p-5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <MapIcon className="h-4.5 w-4.5 text-white" strokeWidth={2.2} />
            </span>
            <div className="relative z-10 mt-2">
              <h2 className="text-base font-bold sm:text-lg">Saved Routes</h2>
              <p className="text-[11px] font-medium text-white/90 sm:text-xs">
                {SAVED_WORKOUT_ROUTES.length} Lagos segments &amp; GPX
              </p>
            </div>
            <BentoWatermark variant="route" />
          </button>
        </section>
      )}

      {/* Wearable Bridges Strip */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {WEARABLE_BRIDGES.map((b, idx) => (
          <button
            key={b.platform}
            type="button"
            onClick={() => setSelectedBridgeIdx(idx)}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              selectedBridgeIdx === idx
                ? 'border-[#129A4E] bg-[#ECFDF5] text-[#129A4E]'
                : 'border-[#EEF1F5] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
            }`}
          >
            {b.platform}
          </button>
        ))}
        <span className="ml-auto hidden text-xs text-[#6B7280] md:inline">
          {bridge.connected ? `Live · ${bridge.heartRateBpm} bpm` : 'Standby'} · {bridge.deviceLabel}
        </span>
      </div>

      {subTab === 'live' && (
        <LiveRunPanel
          preselectedRoute={preselectedRoute}
          beaconActive={beaconActive}
          onToggleBeacon={() => setBeaconActive((v) => !v)}
          onFinishWorkout={handleFinishLiveWorkout}
        />
      )}

      {subTab === 'strength' && (
        <StrengthConsolePanel
          exercises={exercises}
          onChangeExercises={setExercises}
          onSaveSession={handleSaveStrengthSession}
        />
      )}

      {subTab === 'routes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#111827]">Saved Routes &amp; PR Segments</h2>
            <span className="text-xs font-semibold text-[#6B7280]">
              {Object.values(routeFavs).filter(Boolean).length} pinned
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {SAVED_WORKOUT_ROUTES.map((rt) => {
              const isFav = Boolean(routeFavs[rt.id]);
              return (
                <article
                  key={rt.id}
                  className="bento-card bento-card-hover flex flex-col justify-between gap-4 rounded-[24px] p-4 sm:p-5"
                >
                  <div className="space-y-3">
                    <div className="relative">
                      <RunRouteMap
                        points={rt.points}
                        activeKm={null}
                        totalKm={rt.distanceKm}
                        colorMode={rt.sport === 'ride' ? 'elev' : 'pace'}
                        compact
                      />
                      <button
                        type="button"
                        onClick={() => toggleRouteFav(rt.id)}
                        aria-label={isFav ? `Remove ${rt.name} from favorites` : `Save ${rt.name}`}
                        className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm"
                      >
                        <Heart
                          className={`h-4 w-4 ${isFav ? 'fill-[#EC5B8A] text-[#EC5B8A]' : 'text-[#6B7280]'}`}
                        />
                      </button>
                      <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#129A4E] shadow-sm">
                        <Award className="h-3 w-3" /> {rt.prBadge}
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-[#6B7280]">
                        {rt.area} · {rt.sport.toUpperCase()}
                      </p>
                      <h3 className="mt-0.5 text-base font-bold text-[#111827]">{rt.name}</h3>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F7F8FA] p-3 text-center text-xs">
                      <div>
                        <p className="text-[10px] text-[#6B7280]">Distance</p>
                        <p className="tabular-nums font-bold text-[#111827]">{rt.distanceKm} km</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#6B7280]">Elevation</p>
                        <p className="tabular-nums font-bold text-[#111827]">+{rt.elevationGainM} m</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#6B7280]">Avg Pace</p>
                        <p className="tabular-nums font-bold text-[#111827]">{rt.estPaceLabel}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPreselectedRoute(rt);
                        setSubTab('live');
                      }}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#129A4E] py-2.5 text-xs font-bold text-white"
                    >
                      <Play className="h-3.5 w-3.5" /> Run Route
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadGpx(rt.name, rt.points)}
                      className="flex items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB]"
                    >
                      <Download className="h-3.5 w-3.5" /> GPX
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'overview' && (
        <>
          {/* Recent Session Selector Strip */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {workouts.map((session) => (
              <button
                key={session.workout_id}
                type="button"
                onClick={() => {
                  setSelectedWorkoutId(session.workout_id);
                  setActiveKm(null);
                }}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  session.workout_id === w.workout_id
                    ? 'border-[#FF8A2B] bg-[#FFF7ED] text-[#D9680B]'
                    : 'border-[#EEF1F5] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                {session.title}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left Main GPS Card */}
            <section className="bento-card space-y-5 rounded-[24px] p-5 sm:p-6 xl:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#6B7280]">
                    {w.route_name} · Sleep {w.sleep_overlay_hours}h
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-[#111827]">{w.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBeaconActive((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      beaconActive
                        ? 'bg-[#FEE2E2] text-[#DC2626]'
                        : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    {beaconActive ? 'Beacon On' : 'Safety Beacon'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadGpx(w.title, w.route_points)}
                    className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB]"
                  >
                    <Download className="h-3.5 w-3.5" /> GPX
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareModalOpen(true)}
                    className="flex items-center gap-1.5 rounded-full bg-[#FC4C02] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-92"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share Card
                  </button>
                </div>
              </div>

              {/* Map Color Mode Switcher */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#6B7280]">Route color overlay</span>
                <div className="flex items-center gap-1 rounded-full bg-[#F3F4F6] p-0.5">
                  {(
                    [
                      { id: 'pace', label: 'Pace' },
                      { id: 'hr', label: 'Heart Rate' },
                      { id: 'elev', label: 'Elevation' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMapColorMode(m.id)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                        mapColorMode === m.id ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <RunRouteMap
                points={w.route_points}
                activeKm={activeKm}
                totalKm={Math.max(w.distance_km, 1)}
                colorMode={mapColorMode}
              />

              {/* PR Badges Shelf */}
              {w.pr_badges.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {w.pr_badges.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-[11px] font-bold text-[#129A4E]"
                    >
                      <Award className="h-3.5 w-3.5" /> {badge}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 border-y border-[#EEF1F5] py-4 sm:grid-cols-5">
                {[
                  { k: 'Distance', v: w.distance_km > 0 ? `${w.distance_km.toFixed(2)} km` : 'Indoor' },
                  { k: 'Avg Pace', v: w.avg_pace_per_km },
                  { k: 'Avg / Max HR', v: `${w.avg_hr_bpm}/${w.max_hr_bpm}` },
                  { k: 'Elev Gain', v: `+${w.elevation_gain_m} m` },
                  { k: 'Cadence', v: w.avg_cadence_spm > 0 ? `${w.avg_cadence_spm} spm` : '—' },
                ].map((stat) => (
                  <div key={stat.k}>
                    <p className="text-[11px] font-medium text-[#6B7280]">{stat.k}</p>
                    <p className="tabular-nums mt-0.5 text-base font-extrabold text-[#111827]">{stat.v}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6B7280]">
                  <span className="font-semibold text-[#111827]">Per-km pace splits</span>
                  <span className="tabular-nums">
                    Relative Effort <strong className="text-[#111827]">{w.relative_effort}</strong> · Readiness{' '}
                    <strong className="text-[#129A4E]">{w.recovery_readiness_pct}%</strong>
                  </span>
                </div>
                <PaceElevationChart splits={w.splits} activeKm={activeKm} onSelectKm={setActiveKm} />
              </div>

              <div className="border-t border-[#EEF1F5] pt-4">
                <p className="mb-1 text-xs font-semibold text-[#111827]">Elevation profile</p>
                <ElevationProfileChart points={w.route_points} />
              </div>
            </section>

            {/* Right Column: HR Zones, Splits, Sleep Overlay & VO2 Trend */}
            <div className="flex flex-col gap-5 xl:col-span-5">
              <section className="bento-card rounded-[24px] p-5">
                <h3 className="text-base font-bold text-[#111827]">Heart-Rate Zones</h3>
                <div className="mt-4 space-y-3">
                  {w.hr_zones.map((z) => (
                    <div key={z.zone} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#374151]">{z.zone}</span>
                        <span className="tabular-nums text-[#6B7280]">{z.minutes}m ({z.pct}%)</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                        <div className="h-full rounded-full" style={{ width: `${z.pct}%`, backgroundColor: z.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bento-card space-y-2 rounded-[24px] p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7C5CFA]">
                      <Moon className="h-3.5 w-3.5" /> Sleep → Performance
                    </p>
                    <h3 className="text-base font-bold text-[#111827]">7-Day Overlay</h3>
                  </div>
                  <span className="rounded-full bg-[#F5F3FF] px-2.5 py-1 text-[11px] font-bold text-[#7C5CFA]">
                    +12% pace after &gt;7h
                  </span>
                </div>
                <SleepPerformanceChart data={SLEEP_PERF_SERIES} />
                <div className="flex items-center justify-center gap-5 text-[11px] font-semibold text-[#6B7280]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded bg-[#DDD6FE]" /> Sleep hrs
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1 w-4 rounded-full bg-[#FF8A2B]" /> Pace score
                  </span>
                </div>
              </section>

              <section className="bento-card space-y-2 rounded-[24px] p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#129A4E]">
                      <TrendingUp className="h-3.5 w-3.5" /> 6-Week Aerobic Trend
                    </p>
                    <h3 className="text-base font-bold text-[#111827]">
                      VO₂ Max <span className="tabular-nums text-[#7C5CFA]">{w.vo2_max_estimate}</span>
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-[#129A4E]">+2.0 ↑</span>
                </div>
                <Vo2TrendChart data={VO2_TREND_SERIES} />
              </section>

              <section className="bento-card rounded-[24px] p-5">
                <h3 className="text-base font-bold text-[#111827]">Split Table</h3>
                <div className="mt-3 max-h-56 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EEF1F5] text-[#6B7280]">
                      <tr>
                        <th className="py-2 font-semibold">KM</th>
                        <th className="py-2 font-semibold">Pace</th>
                        <th className="py-2 font-semibold">HR</th>
                        <th className="py-2 text-right font-semibold">Elev</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6] tabular-nums">
                      {w.splits.map((s) => (
                        <tr
                          key={s.km}
                          onMouseEnter={() => setActiveKm(s.km)}
                          onMouseLeave={() => setActiveKm(null)}
                          onClick={() => setActiveKm(activeKm === s.km ? null : s.km)}
                          className={`cursor-pointer ${activeKm === s.km ? 'bg-[#FFF7ED]' : 'hover:bg-[#F9FAFB]'}`}
                        >
                          <td className="py-2 font-bold text-[#111827]">{s.km}</td>
                          <td className="py-2 text-[#374151]">{s.pace_per_km}</td>
                          <td className="py-2 text-[#6B7280]">{s.avg_hr} bpm</td>
                          <td className="py-2 text-right text-[#6B7280]">
                            {s.elev_delta_m > 0 ? `+${s.elev_delta_m}` : s.elev_delta_m} m
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </div>
        </>
      )}

      <ShareRunCardModal
        open={shareModalOpen}
        workout={w}
        onClose={() => setShareModalOpen(false)}
        onUpdatePhoto={handleUpdateWorkoutPhoto}
      />
    </div>
  );
}

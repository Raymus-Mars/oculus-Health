import type { WorkoutTelemetry } from '../types/oculus';

export type RunQuoteTone = 'Uplifting' | 'Playful' | 'Minimal';
export type RunTag = 'pr_day' | 'tempo' | 'long_run' | 'recovery' | 'streak';

export interface CuratedRunQuote {
  text: string;
  tag: RunTag;
  tone: RunQuoteTone;
}

export const CURATED_RUN_QUOTES: CuratedRunQuote[] = [
  // PR Day
  { text: 'You just proved your old ceiling was only a warm-up floor.', tag: 'pr_day', tone: 'Uplifting' },
  { text: 'New personal best, same quiet grit—proud of every stride today.', tag: 'pr_day', tone: 'Uplifting' },
  { text: 'Legs said maybe. Clock said definitely.', tag: 'pr_day', tone: 'Playful' },
  { text: 'Warning: pace may cause sudden smiling at red lights.', tag: 'pr_day', tone: 'Playful' },
  { text: 'Faster than yesterday.', tag: 'pr_day', tone: 'Minimal' },
  // Tempo
  { text: 'Comfortably uncomfortable—where steady stamina gets forged.', tag: 'tempo', tone: 'Uplifting' },
  { text: 'Rhythm locked, breath steady, mind quiet. That is tempo magic.', tag: 'tempo', tone: 'Uplifting' },
  { text: 'Running late to nothing, still arriving ahead of schedule.', tag: 'tempo', tone: 'Playful' },
  { text: 'Heart rate up. Excuses down.', tag: 'tempo', tone: 'Minimal' },
  // Long Run
  { text: 'Miles earned one patient step at a time—your future self thanks you.', tag: 'long_run', tone: 'Uplifting' },
  { text: 'Distance builds more than lungs; it builds quiet confidence.', tag: 'long_run', tone: 'Uplifting' },
  { text: 'Long run complete. Officially fueled by sunrise and stubbornness.', tag: 'long_run', tone: 'Playful' },
  { text: 'Earned the big plate after this one.', tag: 'long_run', tone: 'Playful' },
  { text: 'Long miles. Calm mind.', tag: 'long_run', tone: 'Minimal' },
  // Recovery
  { text: 'Easy miles are where yesterday’s hard work turns into real fitness.', tag: 'recovery', tone: 'Uplifting' },
  { text: 'Fresh air, loose shoulders, zero ego. Recovery wins.', tag: 'recovery', tone: 'Uplifting' },
  { text: 'Taking the scenic route on purpose today.', tag: 'recovery', tone: 'Playful' },
  { text: 'Easy pace. Full tank.', tag: 'recovery', tone: 'Minimal' },
  // Streak
  { text: 'Lacing up on ordinary mornings is the real superpower.', tag: 'streak', tone: 'Uplifting' },
  { text: 'Showing up beats waiting for the perfect day every single week.', tag: 'streak', tone: 'Uplifting' },
  { text: 'GPS locked, playlist rolling, streak intact.', tag: 'streak', tone: 'Playful' },
  { text: 'Still showing up.', tag: 'streak', tone: 'Minimal' },
];

export interface RunCardStats {
  distanceKm: number;
  movingTimeLabel: string;
  avgPaceLabel: string;
  avgHr: number;
  maxHr: number;
  elevGainM: number;
  cadenceSpm: number;
  caloriesKcal: number;
  relativeEffort: number;
  sportLabel: string;
  runTag: RunTag;
  badgeLabel: string;
}

export function formatRunDuration(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function deriveRunCardStats(workout: WorkoutTelemetry): RunCardStats {
  const dist = Number(workout.distance_km || 0);
  const caloriesKcal =
    workout.calories_kcal ??
    Math.max(
      45,
      Math.round(
        dist > 0
          ? dist * (workout.sport === 'ride' ? 32 : 68)
          : (workout.moving_time_sec / 60) * 8.2
      )
    );

  const hasPr = workout.pr_badges.some((b) => /pr|best|record/i.test(b));
  let runTag: RunTag = 'streak';
  let badgeLabel = workout.pr_badges[0] || 'Streak Kept';

  if (hasPr) {
    runTag = 'pr_day';
  } else if (dist >= 10) {
    runTag = 'long_run';
    badgeLabel = workout.pr_badges[0] || 'Long Run';
  } else if (workout.avg_hr_bpm >= 154) {
    runTag = 'tempo';
    badgeLabel = workout.pr_badges[0] || 'Tempo Effort';
  } else if (workout.avg_hr_bpm <= 136) {
    runTag = 'recovery';
    badgeLabel = workout.pr_badges[0] || 'Recovery Pace';
  }

  const sportLabel =
    workout.sport === 'ride'
      ? 'RIDE'
      : workout.sport === 'strength'
      ? 'STRENGTH'
      : 'RUN';

  return {
    distanceKm: dist,
    movingTimeLabel: formatRunDuration(workout.moving_time_sec),
    avgPaceLabel: workout.avg_pace_per_km || '—',
    avgHr: workout.avg_hr_bpm,
    maxHr: workout.max_hr_bpm,
    elevGainM: workout.elevation_gain_m,
    cadenceSpm: workout.avg_cadence_spm,
    caloriesKcal,
    relativeEffort: workout.relative_effort,
    sportLabel,
    runTag,
    badgeLabel,
  };
}

export function pickRunQuote(tag: RunTag, tone: RunQuoteTone, exclude?: string): string {
  const exact = CURATED_RUN_QUOTES.filter((q) => q.tag === tag && q.tone === tone && q.text !== exclude);
  const sameTone = CURATED_RUN_QUOTES.filter((q) => q.tone === tone && q.text !== exclude);
  const pool = exact.length > 0 ? exact : sameTone.length > 0 ? sameTone : CURATED_RUN_QUOTES;
  return pool[Math.floor(Math.random() * pool.length)].text;
}

export interface ExportedRunCardRecord {
  id: string;
  workoutId: string;
  title: string;
  distanceKm: number;
  pace: string;
  mode: 'social' | 'report';
  exportedAt: string;
}

const RUN_HISTORY_KEY = 'oculus_run_card_history_v1';

export function loadRunCardHistory(): ExportedRunCardRecord[] {
  try {
    const raw = window.localStorage.getItem(RUN_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRunCardExport(
  entry: Omit<ExportedRunCardRecord, 'id' | 'exportedAt'>
): ExportedRunCardRecord[] {
  const next: ExportedRunCardRecord[] = [
    {
      ...entry,
      id: `rc_${Date.now()}`,
      exportedAt: new Date().toISOString(),
    },
    ...loadRunCardHistory(),
  ].slice(0, 20);
  try {
    window.localStorage.setItem(RUN_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

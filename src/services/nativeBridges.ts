/**
 * Native bridge adapter contracts for Oculus Health.
 * In production Android/iOS builds (Flutter or React Native Expo native modules),
 * these adapters route directly to Health Connect, HealthKit, BLE GATT, and exact OS alarms.
 * In the responsive web preview, they provide realistic telemetry state and local persistence.
 */

export interface WearableBridgeSnapshot {
  platform: 'Health Connect (Android)' | 'HealthKit (iOS)' | 'BLE Chest Strap Fallback';
  deviceLabel: string;
  connected: boolean;
  lastSyncedLabel: string;
  heartRateBpm: number;
  restingHrBpm: number;
  hrvMs: number;
  spo2Pct: number;
  steps: number;
  sleepHours: number;
  activeMinutes: number;
  readinessPct: number;
}

export const WEARABLE_BRIDGES: WearableBridgeSnapshot[] = [
  {
    platform: 'Health Connect (Android)',
    deviceLabel: 'Galaxy Watch 7 · Wear OS',
    connected: true,
    lastSyncedLabel: '2 min ago',
    heartRateBpm: 62,
    restingHrBpm: 52,
    hrvMs: 64,
    spo2Pct: 98,
    steps: 8420,
    sleepHours: 7.3,
    activeMinutes: 58,
    readinessPct: 81,
  },
  {
    platform: 'HealthKit (iOS)',
    deviceLabel: 'Apple Watch Series 10',
    connected: true,
    lastSyncedLabel: '4 min ago',
    heartRateBpm: 63,
    restingHrBpm: 53,
    hrvMs: 62,
    spo2Pct: 98,
    steps: 8395,
    sleepHours: 7.2,
    activeMinutes: 56,
    readinessPct: 79,
  },
  {
    platform: 'BLE Chest Strap Fallback',
    deviceLabel: 'Polar H10 GATT 0x180D',
    connected: false,
    lastSyncedLabel: 'Standby (workout only)',
    heartRateBpm: 0,
    restingHrBpm: 52,
    hrvMs: 64,
    spo2Pct: 98,
    steps: 0,
    sleepHours: 0,
    activeMinutes: 0,
    readinessPct: 81,
  },
];

export const OFFLINE_QUEUE_KEY = 'oculus_offline_event_queue_v1';

export interface QueuedOfflineEvent {
  id: string;
  type: 'meal' | 'workout' | 'rx_confirm' | 'triage_draft' | 'newborn_log';
  label: string;
  queuedAt: string;
  payloadSummary: string;
}

export function loadOfflineQueue(): QueuedOfflineEvent[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(items: QueuedOfflineEvent[]): void {
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Storage quota or private mode fallback
  }
}

export function enqueueOfflineEvent(item: Omit<QueuedOfflineEvent, 'id' | 'queuedAt'>): QueuedOfflineEvent[] {
  const next: QueuedOfflineEvent[] = [
    {
      ...item,
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      queuedAt: new Date().toISOString(),
    },
    ...loadOfflineQueue(),
  ];
  saveOfflineQueue(next);
  return next;
}

export function buildGpxExport(title: string, points: Array<{ x: number; y: number; elev: number }>): string {
  const baseLat = 6.4474;
  const baseLon = 3.4582;
  const trkpts = points
    .map((pt, idx) => {
      const lat = (baseLat + (160 - pt.y) * 0.00028).toFixed(6);
      const lon = (baseLon + pt.x * 0.00032).toFixed(6);
      const t = new Date(Date.now() - (points.length - idx) * 240000).toISOString();
      return `      <trkpt lat="${lat}" lon="${lon}"><ele>${pt.elev}</ele><time>${t}</time></trkpt>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Oculus Health">
  <trk>
    <name>${title.replace(/[<>&]/g, '')}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
}

export function triggerNativeAlarmPreview(drugName: string, strength: string): void {
  // Play a gentle Web Audio double-chime to demonstrate the audible hard-alarm concept safely.
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.22 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.22);
    });
  } catch {
    // Ignore autoplay restriction
  }
  void drugName;
  void strength;
}

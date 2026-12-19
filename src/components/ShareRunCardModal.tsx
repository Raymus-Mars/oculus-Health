import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  MapPin,
  RefreshCw,
  Share2,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { WorkoutTelemetry } from '../types/oculus';
import {
  deriveRunCardStats,
  loadRunCardHistory,
  pickRunQuote,
  recordRunCardExport,
  type ExportedRunCardRecord,
  type RunQuoteTone,
} from '../data/runQuotes';
import {
  canvasToPngFile,
  triggerDownloadFromCanvas,
} from '../lib/mealCardCanvas';
import {
  renderRunReportCard,
  renderRunSocialCard,
  type RunMetricToggles,
} from '../lib/runCardCanvas';

interface ShareRunCardModalProps {
  open: boolean;
  workout: WorkoutTelemetry;
  runnerName?: string;
  initialMode?: 'social' | 'report';
  onClose: () => void;
  onUpdatePhoto?: (workoutId: string, photoUrl: string | undefined) => void;
}

const WHATSAPP_RUN_HINT_KEY = 'oculus_wa_run_status_hint_seen';

function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

export function ShareRunCardModal({
  open,
  workout,
  runnerName = 'Oculus Runner',
  initialMode = 'social',
  onClose,
  onUpdatePhoto,
}: ShareRunCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCaptureRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<'social' | 'report'>(initialMode);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(workout.photo_url);
  const [coordsLabel, setCoordsLabel] = useState<string | undefined>(workout.gps_label);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Live camera capture state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');

  const stats = useMemo(() => deriveRunCardStats(workout), [workout]);

  // Social card customization
  const [tone, setTone] = useState<RunQuoteTone>('Uplifting');
  const [quote, setQuote] = useState<string>(() => pickRunQuote(stats.runTag, 'Uplifting'));
  const [aiQuoteLoading, setAiQuoteLoading] = useState(false);
  const [placement, setPlacement] = useState<'Center' | 'Bottom' | 'Split'>('Split');
  const [schematicStyle, setSchematicStyle] = useState<'route' | 'elev' | 'both'>('both');
  const [routeColorMode, setRouteColorMode] = useState<'pace' | 'hr' | 'elev'>('pace');
  const [showGrid, setShowGrid] = useState(true);
  const [showCoords, setShowCoords] = useState(true);
  const [scrimOpacity, setScrimOpacity] = useState(0.54);
  const [zoom, setZoom] = useState(1.0);
  const [metrics, setMetrics] = useState<RunMetricToggles>({
    pace: true,
    time: true,
    hr: true,
    elevation: true,
    cadence: true,
    calories: true,
    effort: false,
    splits: true,
  });

  // Report mode customization
  const [reportTheme, setReportTheme] = useState<'dark' | 'light'>('light');
  const [includeName, setIncludeName] = useState(true);
  const [notes, setNotes] = useState('');

  // Feedback & history
  const [toast, setToast] = useState<string | null>(null);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [showWaHint, setShowWaHint] = useState(() => {
    try {
      return !window.localStorage.getItem(WHATSAPP_RUN_HINT_KEY);
    } catch {
      return true;
    }
  });
  const [exportHistory, setExportHistory] = useState<ExportedRunCardRecord[]>(() =>
    loadRunCardHistory()
  );

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setMode(initialMode);
    setPhotoUrl(workout.photo_url);
    setCoordsLabel(workout.gps_label || '6.4474° N, 3.4582° E');
    setQuote(pickRunQuote(stats.runTag, tone));
    setExportHistory(loadRunCardHistory());
  }, [open, workout.workout_id, initialMode, stats.runTag, stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Live HTML5 Canvas render
  useEffect(() => {
    if (!open || !canvasRef.current || cameraActive) return;
    const canvas = canvasRef.current;

    const run = async () => {
      if (mode === 'social') {
        await renderRunSocialCard(canvas, {
          workout,
          stats,
          photoUrl,
          coordsLabel,
          showCoords,
          showGrid,
          schematicStyle,
          routeColorMode,
          quote,
          placement,
          scrimOpacity,
          zoom,
          metrics,
        });
      } else {
        await renderRunReportCard(canvas, {
          workout,
          stats,
          photoUrl,
          coordsLabel,
          theme: reportTheme,
          includeName,
          runnerName,
          routeColorMode,
          notes,
        });
      }
    };
    void run();
  }, [
    open,
    cameraActive,
    mode,
    workout,
    stats,
    photoUrl,
    coordsLabel,
    showCoords,
    showGrid,
    schematicStyle,
    routeColorMode,
    quote,
    placement,
    scrimOpacity,
    zoom,
    metrics,
    reportTheme,
    includeName,
    runnerName,
    notes,
  ]);

  if (!open) return null;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4500);
  };

  const applyPhoto = (dataUrl: string) => {
    setPhotoUrl(dataUrl);
    onUpdatePhoto?.(workout.workout_id, dataUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyPhoto(reader.result);
        notify('Running photo applied to your card.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const startCamera = async (requestedFacing: 'user' | 'environment' = facingMode) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      nativeCaptureRef.current?.click();
      return;
    }
    stopCamera();
    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1080 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setFacingMode(requestedFacing);
      setCameraActive(true);
    } catch {
      notify('Camera permission denied or unavailable. Use Upload photo instead.');
    } finally {
      setCameraStarting(false);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = video.videoWidth;
    offscreen.height = video.videoHeight;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    if (facingMode === 'user') {
      ctx.translate(offscreen.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
    const dataUrl = offscreen.toDataURL('image/jpeg', 0.9);
    applyPhoto(dataUrl);
    stopCamera();
    notify('Photo snapped and overlaid with your route map!');
  };

  const handleAttachCurrentGps = () => {
    if (!('geolocation' in navigator)) {
      notify('GPS is not supported in this browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const label = formatCoords(pos.coords.latitude, pos.coords.longitude);
        setCoordsLabel(label);
        setShowCoords(true);
        setGpsLoading(false);
        notify(`Stamped live GPS: ${label}`);
      },
      () => {
        setGpsLoading(false);
        notify('Location permission blocked or weak signal.');
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 8000 }
    );
  };

  const fileDate = (workout.recorded_at || new Date().toISOString()).slice(0, 10);
  const filename =
    mode === 'social'
      ? `oculus-health-run-${fileDate}.png`
      : `oculus-health-run-report-${fileDate}.png`;

  const saveExportLog = () => {
    const next = recordRunCardExport({
      workoutId: workout.workout_id,
      title: workout.title,
      distanceKm: stats.distanceKm,
      pace: stats.avgPaceLabel,
      mode,
    });
    setExportHistory(next);
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    triggerDownloadFromCanvas(canvasRef.current, filename);
    saveExportLog();
    notify(`Saved ${filename} (${mode === 'social' ? '1080×1920' : '1080×1350'} PNG).`);
  };

  const handleCopyQuote = async () => {
    try {
      await navigator.clipboard.writeText(quote);
    } catch {
      // clipboard blocked in sandbox
    }
    setCopiedQuote(true);
    window.setTimeout(() => setCopiedQuote(false), 2200);
  };

  const handleShare = async (kind: 'whatsapp' | 'report') => {
    if (!canvasRef.current) return;
    const pngFile = await canvasToPngFile(canvasRef.current, filename);
    saveExportLog();

    if (kind === 'whatsapp' && showWaHint) {
      try {
        window.localStorage.setItem(WHATSAPP_RUN_HINT_KEY, '1');
      } catch {
        // ignore
      }
      setShowWaHint(false);
    }

    const shareText =
      kind === 'whatsapp'
        ? `${workout.title} · ${stats.distanceKm.toFixed(2)} km in ${stats.movingTimeLabel} (${stats.avgPaceLabel} pace)\n“${quote}” — Oculus Health`
        : `Oculus Health Run Log\nWorkout: ${workout.title} (${workout.route_name})\nDistance: ${stats.distanceKm.toFixed(2)} km · Time: ${stats.movingTimeLabel} · Pace: ${stats.avgPaceLabel} · Avg HR: ${stats.avgHr} bpm · Elev: +${stats.elevGainM}m${
            notes.trim() ? `\nNotes: ${notes.trim()}` : ''
          }`;

    const navWithShare = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    if (
      pngFile &&
      typeof navWithShare.share === 'function' &&
      (!navWithShare.canShare || navWithShare.canShare({ files: [pngFile] }))
    ) {
      try {
        await navWithShare.share({
          files: [pngFile],
          title: kind === 'whatsapp' ? 'Oculus Health Run Story Card' : 'Oculus Health Run Report',
          text: shareText,
        });
        notify(kind === 'whatsapp' ? 'Shared via system sheet.' : 'Run report shared.');
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    triggerDownloadFromCanvas(canvasRef.current, filename);
    notify(
      kind === 'whatsapp'
        ? 'Saved! Open WhatsApp → Status to post your run card.'
        : 'Report PNG saved! Share it with your coach or running club.'
    );
  };

  const handleGenerateAiQuote = async () => {
    setAiQuoteLoading(true);
    try {
      const resp = await fetch('/api/run-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: workout.title,
          distanceKm: stats.distanceKm,
          pace: stats.avgPaceLabel,
          duration: stats.movingTimeLabel,
          elevGainM: stats.elevGainM,
          tone,
          runTag: stats.runTag,
        }),
      });
      if (!resp.ok) throw new Error('fallback');
      const data = await resp.json();
      if (typeof data.quote === 'string' && data.quote.trim()) {
        setQuote(data.quote.trim());
        notify('Fresh AI quote tailored to your run.');
      } else {
        throw new Error('empty');
      }
    } catch {
      setQuote(pickRunQuote(stats.runTag, tone, quote));
      notify('Loaded curated quote (AI offline fallback).');
    } finally {
      setAiQuoteLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Share or download run card"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={nativeCaptureRef}
        type="file"
        accept="image/*"
        capture="user"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-[#2A2A2E] bg-[#0F0F10] text-white shadow-2xl">
        {/* Top Modal Header + Mode Switcher */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#141416] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FC4C02]/20 text-[#FC4C02]">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">Share &amp; Export Run Card</h2>
              <p className="text-[11px] text-white/60">
                {mode === 'social' ? '9:16 Story · 1080×1920 PNG' : '4:5 Run Telemetry · 1080×1350 PNG'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-full bg-white/10 p-1">
            <button
              type="button"
              onClick={() => setMode('social')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                mode === 'social' ? 'bg-[#FC4C02] text-white' : 'text-white/70 hover:text-white'
              }`}
            >
              Social / Status
            </button>
            <button
              type="button"
              onClick={() => setMode('report')}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                mode === 'report' ? 'bg-[#2DD4BF] text-[#0F0F10]' : 'text-white/70 hover:text-white'
              }`}
            >
              Run Report
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close share run modal"
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left Canvas Preview / Live Camera Column */}
          <div className="flex flex-col items-center justify-start gap-3 lg:col-span-6">
            <div className="relative flex w-full justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#1A1A1C] p-3">
              {cameraActive ? (
                <div className="relative aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-xl bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                  />
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                    <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-bold text-[#2DD4BF] backdrop-blur-sm">
                      Live runner cam
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void startCamera(facingMode === 'user' ? 'environment' : 'user')}
                        aria-label="Flip camera"
                        className="rounded-full bg-black/60 p-1.5 text-white backdrop-blur-sm hover:bg-black/80"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        aria-label="Close camera"
                        className="rounded-full bg-black/60 p-1.5 text-white backdrop-blur-sm hover:bg-black/80"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="absolute inset-x-0 bottom-4 flex justify-center">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      aria-label="Snap running photo"
                      className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-[#FC4C02]/90 shadow-lg active:scale-95"
                    >
                      <span className="h-10 w-10 rounded-full bg-white" />
                    </button>
                  </div>
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  className={
                    mode === 'social'
                      ? 'h-auto max-h-[540px] w-auto max-w-full rounded-xl shadow-2xl'
                      : 'h-auto max-h-[520px] w-auto max-w-full rounded-xl shadow-2xl'
                  }
                />
              )}
            </div>

            {/* Runner Photo & GPS Actions directly under preview */}
            <div className="grid w-full grid-cols-3 gap-2">
              <button
                type="button"
                disabled={cameraStarting}
                onClick={() => (cameraActive ? capturePhoto() : void startCamera(facingMode))}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[#FC4C02]/20 py-2 text-[11px] font-bold text-[#FC4C02] ring-1 ring-[#FC4C02]/40 hover:bg-[#FC4C02]/30 disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                {cameraActive ? 'Snap Photo' : cameraStarting ? 'Starting...' : 'Take Photo'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-full bg-white/10 py-2 text-[11px] font-bold text-white hover:bg-white/20"
              >
                <Upload className="h-3.5 w-3.5" /> Upload
              </button>
              <button
                type="button"
                disabled={gpsLoading}
                onClick={handleAttachCurrentGps}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[#2DD4BF]/15 py-2 text-[11px] font-bold text-[#2DD4BF] ring-1 ring-[#2DD4BF]/40 hover:bg-[#2DD4BF]/25 disabled:opacity-50"
              >
                <MapPin className="h-3.5 w-3.5" /> {gpsLoading ? 'Locating...' : 'Stamp GPS'}
              </button>
            </div>

            {photoUrl && (
              <button
                type="button"
                onClick={() => {
                  setPhotoUrl(undefined);
                  onUpdatePhoto?.(workout.workout_id, undefined);
                  notify('Photo removed — showing dark topographic map backdrop.');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/55 hover:text-white"
              >
                <Trash2 className="h-3 w-3" /> Use dark topo map backdrop instead
              </button>
            )}

            {toast && (
              <div className="w-full rounded-xl border border-[#2DD4BF]/40 bg-[#2DD4BF]/15 px-3.5 py-2 text-center text-xs font-semibold text-[#2DD4BF]">
                {toast}
              </div>
            )}
          </div>

          {/* Right Customization + Actions Column */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-6">
            <div className="space-y-4">
              {/* Route Schematic Color Mode */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                  Map Schematic Color
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'pace', label: 'Pace Gradient' },
                      { id: 'hr', label: 'Heart Rate' },
                      { id: 'elev', label: 'Elevation' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRouteColorMode(opt.id)}
                      className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                        routeColorMode === opt.id
                          ? 'bg-white text-[#0F0F10]'
                          : 'bg-[#1A1A1C] text-white/70 hover:bg-white/15'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'social' ? (
                <>
                  {/* Placement & Schematic Style */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                        Overlay Placement
                      </p>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#1A1A1C] p-1">
                        {(['Center', 'Bottom', 'Split'] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setPlacement(p)}
                            className={`rounded-lg py-1.5 text-[11px] font-bold ${
                              placement === p ? 'bg-[#FC4C02] text-white' : 'text-white/65'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                        Map Graphic
                      </p>
                      <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#1A1A1C] p-1">
                        {(
                          [
                            { id: 'route', label: 'Route' },
                            { id: 'elev', label: 'Elev' },
                            { id: 'both', label: 'Both' },
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setSchematicStyle(g.id)}
                            className={`rounded-lg py-1.5 text-[11px] font-bold ${
                              schematicStyle === g.id
                                ? 'bg-[#2DD4BF] text-[#0F0F10]'
                                : 'text-white/65'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Photo Zoom & Scrim Depth */}
                  <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#1A1A1C] p-3.5 text-xs">
                    <label className="space-y-1.5">
                      <span className="flex justify-between text-white/75">
                        <span>Photo Zoom</span>
                        <span className="tabular-nums font-bold">{zoom.toFixed(2)}×</span>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={1.8}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-[#FC4C02]"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="flex justify-between text-white/75">
                        <span>Scrim Depth</span>
                        <span className="tabular-nums font-bold">
                          {Math.round(scrimOpacity * 100)}%
                        </span>
                      </span>
                      <input
                        type="range"
                        min={0.25}
                        max={0.85}
                        step={0.05}
                        value={scrimOpacity}
                        onChange={(e) => setScrimOpacity(Number(e.target.value))}
                        className="w-full accent-[#2DD4BF]"
                      />
                    </label>
                  </div>

                  {/* Schematic Extras Toggles */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowGrid((v) => !v)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                        showGrid
                          ? 'bg-[#2DD4BF]/20 text-[#2DD4BF] ring-1 ring-[#2DD4BF]/50'
                          : 'bg-[#1A1A1C] text-white/45'
                      }`}
                    >
                      Map Grid &amp; Compass
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCoords((v) => !v)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                        showCoords
                          ? 'bg-[#2DD4BF]/20 text-[#2DD4BF] ring-1 ring-[#2DD4BF]/50'
                          : 'bg-[#1A1A1C] text-white/45'
                      }`}
                    >
                      GPS Coordinates
                    </button>
                  </div>

                  {/* Metric Visibility Chips */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Visible Run Details
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(metrics) as Array<keyof RunMetricToggles>).map((key) => {
                        const on = metrics[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setMetrics((prev) => ({ ...prev, [key]: !prev[key] }))}
                            className={`rounded-full px-3 py-1 text-xs font-bold capitalize transition-colors ${
                              on
                                ? 'bg-[#FC4C02]/20 text-[#FC4C02] ring-1 ring-[#FC4C02]/50'
                                : 'bg-[#1A1A1C] text-white/45'
                            }`}
                          >
                            {key}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quote Tone + Editor + Shuffle + AI Quote */}
                  <div className="space-y-2 rounded-2xl bg-[#1A1A1C] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 rounded-full bg-black/40 p-0.5">
                        {(['Uplifting', 'Playful', 'Minimal'] as RunQuoteTone[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setTone(t);
                              setQuote(pickRunQuote(stats.runTag, t, quote));
                            }}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              tone === t ? 'bg-[#FC4C02] text-white' : 'text-white/60'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuote(pickRunQuote(stats.runTag, tone, quote))}
                          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/20"
                        >
                          <Shuffle className="h-3 w-3" /> Shuffle
                        </button>
                        <button
                          type="button"
                          disabled={aiQuoteLoading}
                          onClick={() => void handleGenerateAiQuote()}
                          className="inline-flex items-center gap-1 rounded-full bg-[#2DD4BF]/20 px-2.5 py-1 text-[11px] font-bold text-[#2DD4BF] hover:bg-[#2DD4BF]/30 disabled:opacity-50"
                        >
                          <Sparkles className="h-3 w-3" /> {aiQuoteLoading ? '...' : 'AI Quote'}
                        </button>
                      </div>
                    </div>

                    <textarea
                      value={quote}
                      onChange={(e) => setQuote(e.target.value)}
                      rows={2}
                      aria-label="Edit motivational run quote"
                      className="w-full rounded-xl border border-white/10 bg-[#0F0F10] px-3 py-2 text-xs italic text-white focus:border-[#2DD4BF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyQuote()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/70 hover:text-white"
                    >
                      {copiedQuote ? (
                        <Check className="h-3 w-3 text-[#2DD4BF]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedQuote ? 'Quote copied' : 'Copy Quote'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Card Style
                    </p>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#1A1A1C] p-1">
                      <button
                        type="button"
                        onClick={() => setReportTheme('light')}
                        className={`rounded-lg py-1.5 text-xs font-bold ${
                          reportTheme === 'light' ? 'bg-white text-[#111827]' : 'text-white/65'
                        }`}
                      >
                        Light Print
                      </button>
                      <button
                        type="button"
                        onClick={() => setReportTheme('dark')}
                        className={`rounded-lg py-1.5 text-xs font-bold ${
                          reportTheme === 'dark'
                            ? 'bg-[#2DD4BF] text-[#0F0F10]'
                            : 'text-white/65'
                        }`}
                      >
                        Dark
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-2xl bg-[#1A1A1C] p-3.5 text-xs">
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="font-semibold text-white/85">
                        Include Athlete Name ({runnerName})
                      </span>
                      <input
                        type="checkbox"
                        checked={includeName}
                        onChange={(e) => setIncludeName(e.target.checked)}
                        className="h-4 w-4 accent-[#2DD4BF]"
                      />
                    </label>
                    <div className="flex items-center justify-between text-[11px] text-white/65">
                      <span>GPS Coordinate Stamp</span>
                      <span className="font-mono text-[#2DD4BF]">{coordsLabel || 'Not set'}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Athlete Notes (effort, weather, fuel)
                    </p>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                      placeholder="e.g., Negative split last 2 km, humid sunrise along the bridge..."
                      className="w-full rounded-xl border border-white/10 bg-[#1A1A1C] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#2DD4BF] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Local Export History */}
              {exportHistory.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#141416] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                    Recent Saved Run Cards ({exportHistory.length})
                  </p>
                  <div className="mt-1.5 max-h-20 space-y-1 overflow-y-auto text-[11px] text-white/70">
                    {exportHistory.slice(0, 3).map((rec) => (
                      <div key={rec.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {rec.title} ({rec.mode === 'report' ? 'Report' : 'Story'})
                        </span>
                        <span className="shrink-0 tabular-nums text-white/45">
                          {rec.distanceKm.toFixed(2)} km
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Primary Export Action Buttons */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              {mode === 'social' && showWaHint && (
                <p className="text-center text-[11px] font-medium text-[#2DD4BF]">
                  Tip: Select WhatsApp → My Status to post your run card.
                </p>
              )}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={cameraActive}
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 py-3 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-45"
                >
                  <Download className="h-4 w-4" /> Download Picture
                </button>
                {mode === 'social' ? (
                  <button
                    type="button"
                    disabled={cameraActive}
                    onClick={() => void handleShare('whatsapp')}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#FC4C02] py-3 text-xs font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-45"
                  >
                    <Share2 className="h-4 w-4" /> Post to WhatsApp Status
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={cameraActive}
                    onClick={() => void handleShare('report')}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#2DD4BF] py-3 text-xs font-bold text-[#0F0F10] shadow-sm hover:opacity-95 disabled:opacity-45"
                  >
                    <Share2 className="h-4 w-4" /> Share Run Report
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

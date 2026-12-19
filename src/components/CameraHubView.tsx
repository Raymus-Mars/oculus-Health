import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, FileText, RefreshCw, Share2, Upload, X } from 'lucide-react';
import { ASSET_PATHS, INITIAL_MEALS, LAB_BIOMARKERS } from '../data/seedData';
import type { LabBiomarker, LifeStageMode, MealLog, PrescriptionEntry } from '../types/oculus';
import { BiomarkerSparkline } from './Charts';
import { ShareMealCardModal } from './ShareMealCardModal';

export type CameraMode = 'meal' | 'rx' | 'lab' | 'symptom';

interface CameraHubViewProps {
  profileId: string;
  lifeStage: LifeStageMode;
  initialMode?: CameraMode;
  isOffline: boolean;
  onSaveMeal: (meal: MealLog) => void;
  onAddPrescription: (rx: PrescriptionEntry) => void;
  onQueueOffline: (item: { type: 'meal' | 'rx_confirm' | 'triage_draft'; label: string; payloadSummary: string }) => void;
  onSendSymptomToTriage: (photoUrl: string, note: string) => void;
}

const MODE_CONFIG: Record<CameraMode, { img: string; note: string }> = {
  meal: {
    img: ASSET_PATHS.jollofMeal,
    note: 'Smoky party jollof rice, fried dodo plantain, grilled chicken thigh, and efo riro',
  },
  rx: {
    img: ASSET_PATHS.handwrittenRx,
    note: 'Handwritten note: Amoxicillin 500mg TDS x 7 days, Ferrous Sulfate 200mg OD x 1 month',
  },
  lab: {
    img: ASSET_PATHS.labReport,
    note: 'CBC and metabolic blood panel printout',
  },
  symptom: {
    img: ASSET_PATHS.skinRash,
    note: 'Mildly itchy pink localized rash on inner forearm, started 3 days ago',
  },
};

export function CameraHubView({
  profileId,
  lifeStage,
  initialMode = 'meal',
  isOffline,
  onSaveMeal,
  onAddPrescription,
  onQueueOffline,
  onSendSymptomToTriage,
}: CameraHubViewProps) {
  const [mode, setMode] = useState<CameraMode>(initialMode);
  const [previewUrl, setPreviewUrl] = useState<string>(MODE_CONFIG[initialMode].img);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [note, setNote] = useState(MODE_CONFIG[initialMode].note);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [mealResult, setMealResult] = useState<MealLog | null>(null);
  const [shareMeal, setShareMeal] = useState<MealLog | null>(null);
  const [rxResults, setRxResults] = useState<PrescriptionEntry[]>([]);
  const [rxConfirmedMap, setRxConfirmedMap] = useState<Record<string, boolean>>({});
  const [labResults, setLabResults] = useState<LabBiomarker[]>(LAB_BIOMARKERS);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCaptureRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = facingMode) => {
      setError(null);
      setSuccessMsg(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        // Fall back to mobile native camera input if getUserMedia is unavailable
        nativeCaptureRef.current?.click();
        return;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setCameraStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setFacingMode(requestedFacing);
        setCameraActive(true);
      } catch (err) {
        const name = (err as { name?: string })?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setError('Camera permission denied. Allow camera access in your browser, or use Upload.');
        } else {
          setError('No live camera available here. You can still upload a photo or use your phone camera.');
        }
        setCameraActive(false);
      } finally {
        setCameraStarting(false);
      }
    },
    [facingMode]
  );

  // Attach MediaStream once the <video> mounts
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  // Always stop camera tracks on unmount so hardware indicator turns off
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setUploadedDataUrl(dataUrl);
    setPreviewUrl(dataUrl);
    setError(null);
    stopCamera();
    setSuccessMsg(
      mode === 'meal'
        ? 'Photo captured! Tap "Analyze & Log Meal" or open "Share / Download Card" after scanning.'
        : 'Photo captured! Ready to analyze.'
    );
  };

  const flipCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    void startCamera(nextFacing);
  };

  const switchMode = (next: CameraMode) => {
    stopCamera();
    setMode(next);
    setError(null);
    setSuccessMsg(null);
    setUploadedDataUrl(null);
    setPreviewUrl(MODE_CONFIG[next].img);
    setNote(MODE_CONFIG[next].note);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        if (file.type.startsWith('image/')) setPreviewUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const runAnalysis = async () => {
    setError(null);
    setSuccessMsg(null);

    if (mode === 'symptom') {
      onSendSymptomToTriage(previewUrl, note);
      return;
    }

    if (isOffline) {
      onQueueOffline({
        type: mode === 'meal' ? 'meal' : mode === 'rx' ? 'rx_confirm' : 'triage_draft',
        label: `Offline ${mode.toUpperCase()} capture queued`,
        payloadSummary: note.slice(0, 90),
      });
      setSuccessMsg('Offline mode: saved securely to local queue for sync on reconnect.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'meal') {
        const resp = await fetch('/api/analyze-meal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: uploadedDataUrl || undefined,
            description: note,
            profileId,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data?.error || 'Meal analysis failed.');
        const meal: MealLog = { ...data, image_url: previewUrl };
        setMealResult(meal);
        onSaveMeal(meal);
        setSuccessMsg('Meal logged into your rolling 7/14/30-day nutrition ledger.');
      } else if (mode === 'rx') {
        const resp = await fetch('/api/parse-rx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: uploadedDataUrl || undefined,
            rxText: note,
            isPregnant: lifeStage === 'pregnancy',
            profileId,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data?.error || 'Prescription OCR failed.');
        setRxResults(Array.isArray(data.medications) ? data.medications : []);
        setSuccessMsg('Draft parsed. Confirm exact dose before any hard alarm can activate.');
      } else if (mode === 'lab') {
        const resp = await fetch('/api/parse-lab', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: uploadedDataUrl || undefined,
            labText: note,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data?.error || 'Lab parsing failed.');
        const parsed: LabBiomarker[] = (data.biomarkers || []).map((b: Omit<LabBiomarker, 'history'>) => ({
          ...b,
          history: [
            { date: 'Prev', value: Number((b.value * 0.96).toFixed(1)) },
            { date: 'Now', value: b.value },
          ],
        }));
        if (parsed.length > 0) setLabResults(parsed);
        setSuccessMsg('Biomarkers extracted into plain-language trend cards.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze capture.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Clean Bright Camera Viewfinder with Bottom Pill Mode Selector */}
        <section className="bento-card space-y-4 rounded-[24px] p-4 sm:p-5 xl:col-span-6">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[20px] bg-[#14181F]">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                />
                {/* Top camera controls */}
                <div className="absolute inset-x-0 top-3 flex items-center justify-between px-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md">
                    <span className="h-2 w-2 rounded-full bg-[#EF4444]" /> Live {mode} camera
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={flipCamera}
                      aria-label="Switch front or rear camera"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      aria-label="Close live camera"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {/* Center-bottom tactile shutter button */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 to-transparent" />
                <div className="absolute inset-x-0 bottom-4 flex justify-center">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    aria-label="Take photo"
                    className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white/25 shadow-xl backdrop-blur-sm transition-transform active:scale-90"
                  >
                    <span className="h-12 w-12 rounded-full bg-white" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <img
                  src={previewUrl}
                  alt={`${mode} capture preview`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/55 to-transparent" />
                {/* Quick live camera button in top-right corner */}
                <button
                  type="button"
                  disabled={cameraStarting}
                  onClick={() => void startCamera(facingMode)}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1.5 text-xs font-bold text-[#111827] shadow-md backdrop-blur-md transition-opacity hover:bg-white disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5 text-[#129A4E]" />
                  {cameraStarting ? 'Opening...' : 'Take Photo'}
                </button>
                {/* Bottom rounded white mode-selector pills overlaid cleanly */}
                <div className="absolute inset-x-0 bottom-3 flex justify-center px-3">
                  <div className="flex items-center gap-1 rounded-full bg-white/95 p-1 shadow-lg backdrop-blur-md">
                    {(
                      [
                        { id: 'meal', label: 'Meal' },
                        { id: 'rx', label: 'Rx' },
                        { id: 'lab', label: 'Lab' },
                        { id: 'symptom', label: 'Symptom' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => switchMode(tab.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                          mode === tab.id ? 'bg-[#14181F] text-white' : 'text-[#4B5563] hover:text-[#111827]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            aria-label="Context note"
            className="w-full rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#129A4E] focus:bg-white focus:outline-none"
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={nativeCaptureRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={runAnalysis}
              disabled={loading || cameraActive}
              className="flex flex-1 min-w-[160px] items-center justify-center gap-2 rounded-full bg-[#129A4E] px-5 py-3 text-sm font-bold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              {loading
                ? 'Analyzing...'
                : mode === 'symptom'
                ? 'Attach to Triage'
                : mode === 'meal'
                ? 'Analyze & Log Meal'
                : mode === 'rx'
                ? 'Parse Rx Draft'
                : 'Extract Lab Results'}
            </button>
            <button
              type="button"
              disabled={cameraStarting}
              onClick={() => (cameraActive ? capturePhoto() : void startCamera(facingMode))}
              className={`flex items-center gap-1.5 rounded-full px-4 py-3 text-sm font-bold transition-colors disabled:opacity-50 ${
                cameraActive
                  ? 'bg-[#FC4C02] text-white'
                  : 'border border-[#129A4E]/30 bg-[#ECFDF5] text-[#129A4E] hover:bg-[#DCFCE7]'
              }`}
            >
              <Camera className="h-4 w-4" />
              {cameraActive ? 'Snap' : cameraStarting ? 'Opening...' : 'Live Cam'}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-3 text-sm font-bold text-[#111827] hover:bg-[#F9FAFB]"
            >
              <Upload className="h-4 w-4" /> Upload
            </button>
          </div>

          {error && (
            <p className="rounded-2xl border border-[#EF4444]/30 bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}
          {successMsg && (
            <p className="flex items-center gap-2 rounded-2xl border border-[#129A4E]/25 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#129A4E]">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {successMsg}
            </p>
          )}
        </section>

        {/* Structured Daylight Result Card */}
        <section className="bento-card space-y-4 rounded-[24px] p-5 sm:p-6 xl:col-span-6">
          <h2 className="text-lg font-bold text-[#111827]">
            {mode === 'meal'
              ? 'Macro & Micronutrient Estimate'
              : mode === 'rx'
              ? 'Human Verification Sheet'
              : mode === 'lab'
              ? 'Color-Coded Biomarkers'
              : 'Symptom Photo Handoff'}
          </h2>

          {mode === 'meal' &&
            (mealResult ? (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-[#129A4E]">
                    {mealResult.estimated_mass_g} g · {Math.round(mealResult.confidence * 100)}% confidence
                  </p>
                  <h3 className="text-base font-bold text-[#111827]">{mealResult.dish_name}</h3>
                </div>
                <div className="grid grid-cols-4 gap-3 border-y border-[#EEF1F5] py-3 tabular-nums">
                  <div><p className="text-[11px] text-[#6B7280]">Kcal</p><p className="font-extrabold text-[#111827]">{mealResult.macros.calories_kcal}</p></div>
                  <div><p className="text-[11px] text-[#6B7280]">Carbs</p><p className="font-extrabold text-[#D9680B]">{mealResult.macros.carbs_g}g</p></div>
                  <div><p className="text-[11px] text-[#6B7280]">Protein</p><p className="font-extrabold text-[#129A4E]">{mealResult.macros.protein_g}g</p></div>
                  <div><p className="text-[11px] text-[#6B7280]">Sodium</p><p className="font-extrabold text-[#EF4444]">{mealResult.micronutrients.sodiumMg}mg</p></div>
                </div>
                <div className="space-y-1 text-xs text-[#4B5563]">
                  <p className="font-bold text-[#111827]">Cultural food swaps</p>
                  {mealResult.cultural_food_swaps.map((s, i) => (
                    <p key={i}>• {s}</p>
                  ))}
                </div>
                <p className="text-[11px] text-[#6B7280]">{mealResult.clinical_disclaimer}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShareMeal(mealResult)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#14181F] px-5 py-2.5 text-xs font-bold text-white hover:opacity-92"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#FC4C02]" /> Share / Download Card
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[#6B7280]">
                  Deep literacy for West African &amp; Nigerian meals (jollof, efo riro, beans, swallows, dodo, suya) plus global dishes. Tap &ldquo;Analyze &amp; Log Meal&rdquo; to extract macros and micronutrients.
                </p>
                <button
                  type="button"
                  onClick={() => setShareMeal({ ...INITIAL_MEALS[0], image_url: previewUrl })}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB]"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#FC4C02]" /> Preview Sample Share Card
                </button>
              </div>
            ))}

          {mode === 'rx' &&
            (rxResults.length > 0 ? (
              <div className="space-y-3">
                {rxResults.map((rx) => (
                  <div key={rx.rx_id} className="space-y-2.5 rounded-2xl border border-[#FF8A2B]/40 bg-[#FFF7ED] p-4 text-xs">
                    <div className="flex justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#111827]">
                        {rx.drug_name} {rx.strength_value} {rx.dosage_unit}
                      </h3>
                      <span className="font-bold text-[#D9680B]">OCR {Math.round(rx.ocr_confidence * 100)}%</span>
                    </div>
                    <p className="text-[#4B5563]">{rx.frequency_label} · {rx.duration_days} days</p>
                    {rx.lookalike_warning && (
                      <p className="flex items-start gap-1.5 text-[#9A3412]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF8A2B]" /> {rx.lookalike_warning}
                      </p>
                    )}
                    <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#111827]">
                      <input
                        type="checkbox"
                        checked={Boolean(rxConfirmedMap[rx.rx_id])}
                        onChange={(e) => setRxConfirmedMap((m) => ({ ...m, [rx.rx_id]: e.target.checked }))}
                        className="h-4 w-4 accent-[#129A4E]"
                      />
                      Confirmed exact drug name, unit ({rx.dosage_unit}), and schedule.
                    </label>
                    <button
                      type="button"
                      disabled={!rxConfirmedMap[rx.rx_id]}
                      onClick={() => {
                        onAddPrescription({ ...rx, human_verified: true, verified_at: new Date().toISOString() });
                        setRxResults((prev) => prev.filter((item) => item.rx_id !== rx.rx_id));
                        setSuccessMsg(`${rx.drug_name} verified and armed.`);
                      }}
                      className="rounded-full bg-[#129A4E] px-4 py-2 font-bold text-white disabled:opacity-40"
                    >
                      Save &amp; Arm Alarm
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#6B7280]">
                Handwritten prescriptions cannot auto-activate alarms. Tap &ldquo;Parse Rx Draft&rdquo; to inspect look-alikes, decimal hazards (mg vs mcg), and confirm before scheduling.
              </p>
            ))}

          {mode === 'lab' && (
            <div className="divide-y divide-[#EEF1F5]">
              {labResults.map((b) => (
                <div key={b.marker} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                  <div className="space-y-0.5">
                    <div className="flex items-baseline gap-2">
                      <h3 className="text-sm font-bold text-[#111827]">{b.marker}</h3>
                      <span className="tabular-nums text-sm font-extrabold text-[#111827]">
                        {b.value} <span className="text-xs font-medium text-[#6B7280]">{b.unit}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280]">Ref: {b.referenceRange} · {b.status}</p>
                    <p className="text-xs text-[#4B5563]">{b.plainExplainer}</p>
                  </div>
                  <BiomarkerSparkline marker={b} />
                </div>
              ))}
            </div>
          )}

          {mode === 'symptom' && (
            <div className="space-y-2.5 text-sm text-[#4B5563]">
              <p className="flex items-center gap-2 font-bold text-[#111827]">
                <FileText className="h-4 w-4 text-[#7C5CFA]" /> Medical Vault Only
              </p>
              <p>
                Tap &ldquo;Attach to Triage&rdquo; to send this photo into the voice interviewer and expiring PIN-protected WhatsApp doctor link. Unrelated workouts and routes are never attached.
              </p>
            </div>
          )}
        </section>
      </div>

      {shareMeal && (
        <ShareMealCardModal
          open={Boolean(shareMeal)}
          meal={shareMeal}
          allMeals={mealResult ? [mealResult, ...INITIAL_MEALS] : INITIAL_MEALS}
          onClose={() => setShareMeal(null)}
        />
      )}
    </div>
  );
}

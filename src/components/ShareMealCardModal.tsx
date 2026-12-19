import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Flag,
  Printer,
  Share2,
  Shuffle,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import type { MealLog } from '../types/oculus';
import {
  deriveMealNutritionExtras,
  inferMealCategory,
  loadMealCardHistory,
  pickMealQuote,
  recordMealCardExport,
  type ExportedMealCardRecord,
  type MealCategory,
  type QuoteTone,
} from '../data/mealQuotes';
import {
  canvasToPngFile,
  renderDoctorReportCard,
  renderSocialStoryCard,
  triggerDownloadFromCanvas,
  type SocialMetricToggles,
} from '../lib/mealCardCanvas';

interface ShareMealCardModalProps {
  open: boolean;
  meal: MealLog;
  allMeals?: MealLog[];
  patientName?: string;
  initialMode?: 'social' | 'doctor';
  onClose: () => void;
}

const WHATSAPP_HINT_KEY = 'oculus_wa_status_hint_seen';

export function ShareMealCardModal({
  open,
  meal,
  allMeals = [],
  patientName = 'Oculus User',
  initialMode = 'social',
  onClose,
}: ShareMealCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'social' | 'doctor'>(initialMode);
  const [category, setCategory] = useState<MealCategory>(() => inferMealCategory(meal.captured_at));

  const extras = useMemo(() => deriveMealNutritionExtras(meal), [meal]);

  // Social / Status customization state
  const [tone, setTone] = useState<QuoteTone>('Uplifting');
  const [quote, setQuote] = useState<string>(() => pickMealQuote(extras.mealTag, 'Uplifting'));
  const [aiQuoteLoading, setAiQuoteLoading] = useState(false);
  const [placement, setPlacement] = useState<'Center' | 'Bottom' | 'Split'>('Bottom');
  const [scrimOpacity, setScrimOpacity] = useState(0.56);
  const [zoom, setZoom] = useState(1.0);
  const [graphicStyle, setGraphicStyle] = useState<'bar' | 'ring'>('bar');
  const [metrics, setMetrics] = useState<SocialMetricToggles>({
    protein: true,
    carbs: true,
    fat: true,
    fiber: true,
    sodium: true,
    sugar: true,
  });

  // Doctor Report customization state
  const [docTheme, setDocTheme] = useState<'dark' | 'light'>('light');
  const [includeName, setIncludeName] = useState(true);
  const [includeRollingTotals, setIncludeRollingTotals] = useState(true);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [flaggedForDoctor, setFlaggedForDoctor] = useState(false);
  const [showWeeklySummary, setShowWeeklySummary] = useState(false);

  // Action feedback
  const [toast, setToast] = useState<string | null>(null);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [showWaHint, setShowWaHint] = useState(() => {
    try {
      return !window.localStorage.getItem(WHATSAPP_HINT_KEY);
    } catch {
      return true;
    }
  });
  const [exportHistory, setExportHistory] = useState<ExportedMealCardRecord[]>(() => loadMealCardHistory());

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setCategory(inferMealCategory(meal.captured_at));
    setQuote(pickMealQuote(extras.mealTag, tone));
    setShowWeeklySummary(false);
    setExportHistory(loadMealCardHistory());
  }, [open, meal.meal_id, initialMode, extras.mealTag]);

  const rollingCalories = useMemo(() => {
    const list = allMeals.length > 0 ? allMeals : [meal];
    return list.reduce((sum, m) => sum + Math.round(m.macros.calories_kcal * (m.portion_multiplier || 1)), 0);
  }, [allMeals, meal]);

  const rollingSodiumMg = useMemo(() => {
    const list = allMeals.length > 0 ? allMeals : [meal];
    return list.reduce((sum, m) => sum + Math.round(m.micronutrients.sodiumMg * (m.portion_multiplier || 1)), 0);
  }, [allMeals, meal]);

  // Re-render high-DPI HTML5 canvas live whenever controls change
  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    let cancelled = false;

    const run = async () => {
      if (mode === 'social') {
        await renderSocialStoryCard(canvas, {
          meal,
          extras,
          category,
          quote,
          placement,
          scrimOpacity,
          zoom,
          graphicStyle,
          dailyCalorieGoal: 2100,
          metrics,
        });
      } else {
        await renderDoctorReportCard(canvas, {
          meal,
          extras,
          category,
          theme: docTheme,
          includeName,
          patientName,
          clinicalNotes,
          includeRollingTotals,
          rollingCalories,
          rollingSodiumMg,
        });
      }
      void cancelled;
    };
    void run();

    return () => {
      cancelled = true;
    };
  }, [
    open,
    mode,
    meal,
    extras,
    category,
    quote,
    placement,
    scrimOpacity,
    zoom,
    graphicStyle,
    metrics,
    docTheme,
    includeName,
    patientName,
    clinicalNotes,
    includeRollingTotals,
    rollingCalories,
    rollingSodiumMg,
  ]);

  if (!open) return null;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 4500);
  };

  const fileDate = (meal.captured_at || new Date().toISOString()).slice(0, 10);
  const filename =
    mode === 'social'
      ? `oculus-health-meal-${fileDate}.png`
      : `oculus-health-doctor-meal-${fileDate}.png`;

  const saveExportLog = () => {
    const next = recordMealCardExport({
      mealId: meal.meal_id,
      dishName: meal.dish_name,
      calories: extras.calories,
      mode,
      flaggedForDoctor,
      notes: clinicalNotes.slice(0, 160),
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

  const handleShare = async (kind: 'whatsapp' | 'doctor') => {
    if (!canvasRef.current) return;
    const pngFile = await canvasToPngFile(canvasRef.current, filename);
    saveExportLog();

    if (kind === 'whatsapp' && showWaHint) {
      try {
        window.localStorage.setItem(WHATSAPP_HINT_KEY, '1');
      } catch {
        // ignore
      }
      setShowWaHint(false);
    }

    const flagSummary = extras.flags.map((f) => f.label).join(', ');
    const shareText =
      kind === 'whatsapp'
        ? `${meal.dish_name} · ${extras.calories} kcal (${extras.proteinG}g P / ${extras.carbsG}g C / ${extras.fatG}g F)\n“${quote}” — Oculus Health`
        : `Oculus Health Meal Report\nMeal: ${meal.dish_name} (${category})\nEnergy: ${extras.calories} kcal · Protein: ${extras.proteinG}g · Carbs: ${extras.carbsG}g · Sodium: ${extras.sodiumMg}mg · Sugar (est.): ${extras.sugarG}g${
            flagSummary ? `\nFlags: ${flagSummary}` : ''
          }${clinicalNotes.trim() ? `\nNotes: ${clinicalNotes.trim()}` : ''}\n(AI-estimated from photo scan; not a substitute for clinical measurement.)`;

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
          title: kind === 'whatsapp' ? 'Oculus Health Meal Card' : 'Oculus Health Clinical Meal Report',
          text: shareText,
        });
        notify(kind === 'whatsapp' ? 'Shared via system sheet.' : 'Doctor report shared.');
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    // Graceful desktop/webview fallback: auto-download PNG + helpful instruction toast
    triggerDownloadFromCanvas(canvasRef.current, filename);
    if (kind === 'whatsapp') {
      notify('Saved! Open WhatsApp → Status to upload.');
    } else {
      notify('Report PNG saved! Attach it to WhatsApp or email for your doctor.');
    }
  };

  const handleGenerateAiQuote = async () => {
    setAiQuoteLoading(true);
    try {
      const resp = await fetch('/api/meal-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dishName: meal.dish_name,
          calories: extras.calories,
          proteinG: extras.proteinG,
          carbsG: extras.carbsG,
          fiberG: extras.fiberG,
          sodiumMg: extras.sodiumMg,
          tone,
          mealTag: extras.mealTag,
        }),
      });
      if (!resp.ok) throw new Error('fallback');
      const data = await resp.json();
      if (typeof data.quote === 'string' && data.quote.trim()) {
        setQuote(data.quote.trim());
        notify('Fresh AI quote tailored to this meal.');
      } else {
        throw new Error('empty');
      }
    } catch {
      setQuote(pickMealQuote(extras.mealTag, tone, quote));
      notify('Loaded curated quote (AI offline fallback).');
    } finally {
      setAiQuoteLoading(false);
    }
  };

  const summaryList = allMeals.length > 0 ? allMeals : [meal];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Share or download meal card"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-[#2A2A2E] bg-[#0F0F10] text-white shadow-2xl">
        {/* Top Modal Header + Mode Switcher */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#141416] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FC4C02]/20 text-[#FC4C02]">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">Share &amp; Export Meal Card</h2>
              <p className="text-[11px] text-white/60">
                {mode === 'social' ? '9:16 Story · 1080×1920 PNG' : '4:5 Clinician Report · 1080×1350 PNG'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-full bg-white/10 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('social');
                setShowWeeklySummary(false);
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                mode === 'social' ? 'bg-[#FC4C02] text-white' : 'text-white/70 hover:text-white'
              }`}
            >
              Social / Status
            </button>
            <button
              type="button"
              onClick={() => setMode('doctor')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                mode === 'doctor' ? 'bg-[#2DD4BF] text-[#0F0F10]' : 'text-white/70 hover:text-white'
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" /> Doctor Report
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left Canvas Preview Column */}
          <div className="flex flex-col items-center justify-start gap-3 lg:col-span-6">
            {showWeeklySummary ? (
              <div className="w-full rounded-2xl bg-white p-5 text-[#111827]">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#0F766E]">OCULUS HEALTH · MULTI-MEAL SUMMARY</p>
                    <h3 className="text-base font-bold">Doctor Nutrition Log ({summaryList.length} meals)</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#14181F] px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / PDF
                  </button>
                </div>
                <div className="mt-3 max-h-[380px] divide-y divide-[#F3F4F6] overflow-y-auto text-xs">
                  {summaryList.map((m) => {
                    const ex = deriveMealNutritionExtras(m);
                    return (
                      <div key={m.meal_id} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#111827]">{m.dish_name}</p>
                          <p className="text-[11px] text-[#6B7280]">
                            {inferMealCategory(m.captured_at)} · {ex.proteinG}g P · {ex.carbsG}g C · {ex.sodiumMg}mg Na
                          </p>
                        </div>
                        <span className="shrink-0 font-extrabold tabular-nums text-[#FC4C02]">
                          {ex.calories} kcal
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 border-t border-[#E5E7EB] pt-2 text-[10px] text-[#6B7280]">
                  AI-estimated nutrition values from photo scan; not a substitute for clinical measurement.
                </p>
              </div>
            ) : (
              <div className="flex w-full justify-center rounded-2xl border border-white/10 bg-[#1A1A1C] p-3">
                <canvas
                  ref={canvasRef}
                  className={
                    mode === 'social'
                      ? 'h-auto max-h-[540px] w-auto max-w-full rounded-xl shadow-2xl'
                      : 'h-auto max-h-[520px] w-auto max-w-full rounded-xl shadow-2xl'
                  }
                />
              </div>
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
              {/* Shared Meal Category Selector */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Meal Category</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Breakfast', 'Lunch', 'Dinner', 'Snack'] as MealCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                        category === cat
                          ? 'bg-white text-[#0F0F10]'
                          : 'bg-[#1A1A1C] text-white/70 hover:bg-white/15'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'social' ? (
                <>
                  {/* Placement & Graphic Style */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Overlay Placement</p>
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
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Visual Graphic</p>
                      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#1A1A1C] p-1">
                        <button
                          type="button"
                          onClick={() => setGraphicStyle('bar')}
                          className={`rounded-lg py-1.5 text-[11px] font-bold ${
                            graphicStyle === 'bar' ? 'bg-[#2DD4BF] text-[#0F0F10]' : 'text-white/65'
                          }`}
                        >
                          Macro Bar
                        </button>
                        <button
                          type="button"
                          onClick={() => setGraphicStyle('ring')}
                          className={`rounded-lg py-1.5 text-[11px] font-bold ${
                            graphicStyle === 'ring' ? 'bg-[#2DD4BF] text-[#0F0F10]' : 'text-white/65'
                          }`}
                        >
                          Budget Ring
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Photo Zoom & Scrim Opacity */}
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
                        <span className="tabular-nums font-bold">{Math.round(scrimOpacity * 100)}%</span>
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

                  {/* Metric Visibility Chips */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Visible Nutrients</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(metrics) as Array<keyof SocialMetricToggles>).map((key) => {
                        const on = metrics[key];
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setMetrics((prev) => ({ ...prev, [key]: !prev[key] }))}
                            className={`rounded-full px-3 py-1 text-xs font-bold capitalize transition-colors ${
                              on
                                ? 'bg-[#2DD4BF]/20 text-[#2DD4BF] ring-1 ring-[#2DD4BF]/50'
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
                        {(['Uplifting', 'Playful', 'Minimal'] as QuoteTone[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setTone(t);
                              setQuote(pickMealQuote(extras.mealTag, t, quote));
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
                          onClick={() => setQuote(pickMealQuote(extras.mealTag, tone, quote))}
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
                      aria-label="Edit motivational quote"
                      className="w-full rounded-xl border border-white/10 bg-[#0F0F10] px-3 py-2 text-xs italic text-white focus:border-[#2DD4BF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyQuote()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/70 hover:text-white"
                    >
                      {copiedQuote ? <Check className="h-3 w-3 text-[#2DD4BF]" /> : <Copy className="h-3 w-3" />}
                      {copiedQuote ? 'Quote copied' : 'Copy Quote'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Doctor Report Theme & Privacy */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Card Style</p>
                      <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#1A1A1C] p-1">
                        <button
                          type="button"
                          onClick={() => setDocTheme('light')}
                          className={`rounded-lg py-1.5 text-xs font-bold ${
                            docTheme === 'light' ? 'bg-white text-[#111827]' : 'text-white/65'
                          }`}
                        >
                          Light Print
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocTheme('dark')}
                          className={`rounded-lg py-1.5 text-xs font-bold ${
                            docTheme === 'dark' ? 'bg-[#2DD4BF] text-[#0F0F10]' : 'text-white/65'
                          }`}
                        >
                          Dark
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">Summary</p>
                      <button
                        type="button"
                        onClick={() => setShowWeeklySummary((v) => !v)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1A1A1C] py-2 text-xs font-bold text-[#2DD4BF] hover:bg-white/15"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {showWeeklySummary ? 'Back to Card' : 'Multi-Meal Log'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-2xl bg-[#1A1A1C] p-3.5 text-xs">
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="font-semibold text-white/85">Include Patient Name ({patientName})</span>
                      <input
                        type="checkbox"
                        checked={includeName}
                        onChange={(e) => setIncludeName(e.target.checked)}
                        className="h-4 w-4 accent-[#2DD4BF]"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="font-semibold text-white/85">Include Rolling Daily Calories &amp; Sodium</span>
                      <input
                        type="checkbox"
                        checked={includeRollingTotals}
                        onChange={(e) => setIncludeRollingTotals(e.target.checked)}
                        className="h-4 w-4 accent-[#2DD4BF]"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#FC4C02]">
                        <Flag className="h-3.5 w-3.5" /> Flag this meal for doctor review
                      </span>
                      <input
                        type="checkbox"
                        checked={flaggedForDoctor}
                        onChange={(e) => setFlaggedForDoctor(e.target.checked)}
                        className="h-4 w-4 accent-[#FC4C02]"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Clinical Notes (symptoms, hunger, med timing)
                    </p>
                    <textarea
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      rows={3}
                      placeholder="e.g., Ate 30 min after Ferrous Sulfate; mild bloating 1h later..."
                      className="w-full rounded-xl border border-white/10 bg-[#1A1A1C] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#2DD4BF] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {/* Local Export History Strip */}
              {exportHistory.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#141416] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                    Recent Saved Cards ({exportHistory.length})
                  </p>
                  <div className="mt-1.5 max-h-20 space-y-1 overflow-y-auto text-[11px] text-white/70">
                    {exportHistory.slice(0, 3).map((rec) => (
                      <div key={rec.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {rec.flaggedForDoctor ? '🚩 ' : ''}
                          {rec.dishName} ({rec.mode === 'doctor' ? 'Doctor' : 'Story'})
                        </span>
                        <span className="shrink-0 tabular-nums text-white/45">{rec.calories} kcal</span>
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
                  Tip: Select WhatsApp → My Status to post your card.
                </p>
              )}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 py-3 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Download className="h-4 w-4" /> Download Picture
                </button>
                {mode === 'social' ? (
                  <button
                    type="button"
                    onClick={() => void handleShare('whatsapp')}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#FC4C02] py-3 text-xs font-bold text-white shadow-sm hover:opacity-95"
                  >
                    <Share2 className="h-4 w-4" /> Post to WhatsApp Status
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleShare('doctor')}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#2DD4BF] py-3 text-xs font-bold text-[#0F0F10] shadow-sm hover:opacity-95"
                  >
                    <Stethoscope className="h-4 w-4" /> Send to Doctor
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

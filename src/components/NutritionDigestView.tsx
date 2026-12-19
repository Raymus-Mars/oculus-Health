import { useState } from 'react';
import { Mail, Share2, Sparkles } from 'lucide-react';
import { ASSET_PATHS, NUTRITION_DIGEST_BY_WINDOW } from '../data/seedData';
import type { MealLog } from '../types/oculus';
import { NutritionTrendChart } from './Charts';
import { ShareMealCardModal } from './ShareMealCardModal';

interface NutritionDigestViewProps {
  meals: MealLog[];
  onUpdatePortion: (mealId: string, mult: number) => void;
  onScanMeal: () => void;
}

export function NutritionDigestView({
  meals,
  onUpdatePortion,
  onScanMeal,
}: NutritionDigestViewProps) {
  const [windowDays, setWindowDays] = useState<7 | 14 | 30>(14);
  const [showEmail, setShowEmail] = useState(false);
  const [shareMeal, setShareMeal] = useState<MealLog | null>(null);

  const digest = NUTRITION_DIGEST_BY_WINDOW[windowDays];
  const latestMeal = meals[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#129A4E]">Rolling Epidemiological Ledger</p>
          <h1 className="mt-0.5 text-2xl font-bold text-[#111827]">Nutrition Rate Digest</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-full border border-[#EEF1F5] bg-white p-1 shadow-sm">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setWindowDays(days)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  windowDays === days ? 'bg-[#14181F] text-white' : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {days}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowEmail((v) => !v)}
            className="flex items-center gap-1.5 rounded-full border border-[#EEF1F5] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] shadow-sm hover:bg-[#F9FAFB]"
          >
            <Mail className="h-3.5 w-3.5 text-[#FF8A2B]" />
            {showEmail ? 'Hide Email' : 'Email Preview'}
          </button>
        </div>
      </div>

      {/* Main Trend Card */}
      <section className="bento-card rounded-[24px] p-5 sm:p-6">
        <NutritionTrendChart digest={digest} />

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#EEF1F5] pt-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-[#6B7280]">Carb / Protein</p>
            <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#111827]">
              {digest.avg_carb_pct}% / {digest.avg_protein_pct}%
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7280]">Avg Sodium</p>
            <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#EF4444]">
              {digest.avg_sodium_mg.toLocaleString()} <span className="text-xs font-medium text-[#6B7280]">mg</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7280]">Avg Iron</p>
            <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#D9680B]">
              {digest.avg_iron_mg} <span className="text-xs font-medium text-[#6B7280]">mg</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B7280]">Hydration</p>
            <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#29A3F6]">
              {digest.avg_hydration_l} <span className="text-xs font-medium text-[#6B7280]">L/d</span>
            </p>
          </div>
        </div>
      </section>

      {showEmail && (
        <section className="bento-card rounded-[22px] bg-[#FFF9F2] p-5 text-sm">
          <p className="text-xs font-bold text-[#D9680B]">
            Weekly Digest Email Preview → {digest.email_recipient_masked}
          </p>
          <p className="mt-1.5 font-semibold text-[#111827]">
            Subject: Your {digest.window_days}-day Oculus Nutrition Pattern Brief
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
            Avg carbs {digest.avg_carb_pct}%, protein {digest.avg_protein_pct}%, sodium {digest.avg_sodium_mg} mg/day. Small swaps like pairing rice or swallow with beans (ewa oloyin), ugwu, or grilled mackerel lift protein &amp; iron steadily. {digest.disclaimer}
          </p>
        </section>
      )}

      {/* Pattern Alert Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {digest.signals.map((sig) => (
          <article key={sig.signal_id} className="bento-card flex flex-col justify-between gap-3 rounded-[22px] p-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    sig.severity === 'elevated'
                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                      : sig.severity === 'watch'
                      ? 'bg-[#FFF7ED] text-[#D9680B]'
                      : 'bg-[#ECFDF5] text-[#129A4E]'
                  }`}
                >
                  {sig.severity === 'elevated' ? 'Elevated pattern' : sig.severity === 'watch' ? 'Watch' : 'Optimal'}
                </span>
                <span className="text-xs font-medium text-[#6B7280]">{sig.evidence_window_days}d window</span>
              </div>
              <h2 className="text-base font-bold text-[#111827]">{sig.pattern_label}</h2>
              <p className="tabular-nums text-xs font-semibold text-[#4B5563]">{sig.metric_summary}</p>
              <p className="text-xs leading-relaxed text-[#6B7280]">{sig.clinical_followup}</p>
            </div>
            <div className="rounded-xl bg-[#F7F8FA] p-3 text-xs text-[#374151]">
              <span className="font-bold text-[#129A4E]">Local swap: </span>
              {sig.recommended_swaps[0]}
            </div>
          </article>
        ))}
      </div>

      {/* Latest Logged Nigerian Meal Card */}
      {latestMeal && (
        <section className="bento-card flex flex-col gap-4 rounded-[24px] p-5 sm:flex-row">
          <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-[18px] sm:w-52">
            <img
              src={latestMeal.image_url || ASSET_PATHS.jollofMeal}
              alt={latestMeal.dish_name}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#129A4E]">
                Latest Logged Plate · {Math.round(latestMeal.confidence * 100)}% confidence
              </p>
              <h3 className="mt-0.5 text-lg font-bold text-[#111827]">{latestMeal.dish_name}</h3>
              <p className="tabular-nums mt-1 text-xs font-medium text-[#4B5563]">
                {Math.round(latestMeal.macros.calories_kcal * latestMeal.portion_multiplier)} kcal ·{' '}
                {Math.round(latestMeal.macros.carbs_g * latestMeal.portion_multiplier)} g carbs ·{' '}
                {(latestMeal.macros.protein_g * latestMeal.portion_multiplier).toFixed(1)} g protein ·{' '}
                {Math.round(latestMeal.micronutrients.sodiumMg * latestMeal.portion_multiplier)} mg sodium
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6B7280]">Portion:</span>
              {[0.75, 1, 1.25, 1.5].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdatePortion(latestMeal.meal_id, m)}
                  className={`rounded-full px-3 py-1 tabular-nums text-xs font-bold transition-colors ${
                    latestMeal.portion_multiplier === m
                      ? 'bg-[#14181F] text-white'
                      : 'border border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
                  }`}
                >
                  {m}×
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShareMeal(latestMeal)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#14181F] px-4 py-1.5 text-xs font-bold text-white"
              >
                <Share2 className="h-3.5 w-3.5 text-[#FC4C02]" /> Share / Download Card
              </button>
              <button
                type="button"
                onClick={onScanMeal}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#129A4E] px-4 py-1.5 text-xs font-bold text-white"
              >
                <Sparkles className="h-3.5 w-3.5" /> Snap another meal
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Diet History Feed — Share any previously logged meal */}
      {meals.length > 1 && (
        <section className="bento-card space-y-3 rounded-[24px] p-5">
          <h2 className="text-base font-bold text-[#111827]">Logged Meals History</h2>
          <div className="divide-y divide-[#EEF1F5]">
            {meals.map((m) => (
              <div key={m.meal_id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={m.image_url || ASSET_PATHS.jollofMeal}
                    alt={m.dish_name}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#111827]">{m.dish_name}</p>
                    <p className="tabular-nums text-xs text-[#6B7280]">
                      {Math.round(m.macros.calories_kcal * (m.portion_multiplier || 1))} kcal ·{' '}
                      {Math.round(m.macros.protein_g * (m.portion_multiplier || 1))}g P ·{' '}
                      {Math.round(m.micronutrients.sodiumMg * (m.portion_multiplier || 1))}mg Na
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShareMeal(m)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB]"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#FC4C02]" /> Share Card
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-center text-[11px] text-[#6B7280]">{digest.disclaimer}</p>

      {shareMeal && (
        <ShareMealCardModal
          open={Boolean(shareMeal)}
          meal={shareMeal}
          allMeals={meals}
          onClose={() => setShareMeal(null)}
        />
      )}
    </div>
  );
}

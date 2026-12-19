import type { MealLog } from '../types/oculus';

export type QuoteTone = 'Uplifting' | 'Playful' | 'Minimal';
export type MealCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
export type MealTag =
  | 'balanced'
  | 'high_protein'
  | 'low_sodium'
  | 'light_meal'
  | 'treat_day'
  | 'general';

export interface CuratedQuote {
  text: string;
  tag: MealTag;
  tone: QuoteTone;
}

export const CURATED_MEAL_QUOTES: CuratedQuote[] = [
  // Balanced
  { text: 'Good fuel builds steady energy—one colorful plate at a time.', tag: 'balanced', tone: 'Uplifting' },
  { text: 'Color on the plate, balance in the body, calm in the afternoon.', tag: 'balanced', tone: 'Uplifting' },
  { text: 'Real food, real rhythm. This plate just understood the assignment.', tag: 'balanced', tone: 'Playful' },
  { text: 'Balanced macros, happy mood—keep that quiet streak alive.', tag: 'balanced', tone: 'Playful' },
  { text: 'Steady fuel. Clear mind.', tag: 'balanced', tone: 'Minimal' },
  // High Protein
  { text: 'Every gram of protein is a quiet vote for tomorrow’s strength.', tag: 'high_protein', tone: 'Uplifting' },
  { text: 'Strong choices add up fast—your recovery is smiling right now.', tag: 'high_protein', tone: 'Uplifting' },
  { text: 'Protein check passed with flying colors. Muscles say thank you.', tag: 'high_protein', tone: 'Playful' },
  { text: 'Built for miles, lifts, and long days ahead.', tag: 'high_protein', tone: 'Playful' },
  { text: 'Built strong, bite by bite.', tag: 'high_protein', tone: 'Minimal' },
  // Low Sodium
  { text: 'Light on salt, big on flavor—your heart notices the kindness.', tag: 'low_sodium', tone: 'Uplifting' },
  { text: 'Fresh seasoning wins every time. Keep your blood pressure breezy.', tag: 'low_sodium', tone: 'Uplifting' },
  { text: 'All the taste, none of the sodium hangover.', tag: 'low_sodium', tone: 'Playful' },
  { text: 'Low sodium. High care.', tag: 'low_sodium', tone: 'Minimal' },
  // Light Meal
  { text: 'Simple, nourishing, and right on time for how you want to feel.', tag: 'light_meal', tone: 'Uplifting' },
  { text: 'Gentle energy keeps the rest of the day feeling effortless.', tag: 'light_meal', tone: 'Uplifting' },
  { text: 'Light plate, bright pace—zero post-lunch nap needed.', tag: 'light_meal', tone: 'Playful' },
  { text: 'Clean fuel, light stride.', tag: 'light_meal', tone: 'Minimal' },
  // Treat Day
  { text: 'Joy belongs on the menu too. Consistency beats perfection every week.', tag: 'treat_day', tone: 'Uplifting' },
  { text: 'Savor the flavor, log it honestly, and carry on smiling.', tag: 'treat_day', tone: 'Uplifting' },
  { text: 'Soul fed. Tomorrow we lace up and cruise.', tag: 'treat_day', tone: 'Playful' },
  { text: 'Enjoyed mindfully. Logged honestly.', tag: 'treat_day', tone: 'Minimal' },
  // General
  { text: 'Showing up to log your plate is half the win—keep going.', tag: 'general', tone: 'Uplifting' },
  { text: 'Small mindful moments turn into lifelong health habits.', tag: 'general', tone: 'Uplifting' },
  { text: 'Fed, hydrated, and paying attention—already ahead of yesterday.', tag: 'general', tone: 'Playful' },
  { text: 'Nourish. Track. Thrive.', tag: 'general', tone: 'Minimal' },
];

export interface MealNutritionExtras {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  saturatedFatG: number;
  fiberG: number;
  sodiumMg: number;
  sugarG: number;
  ironMg: number;
  potassiumMg: number;
  folateMcg: number;
  mealTag: MealTag;
  scoreLabel: string;
  flags: Array<{ label: string; severity: 'ok' | 'watch' }>;
}

export function deriveMealNutritionExtras(meal: MealLog): MealNutritionExtras {
  const mult = meal.portion_multiplier || 1;
  const calories = Math.round(meal.macros.calories_kcal * mult);
  const proteinG = Math.round(meal.macros.protein_g * mult);
  const carbsG = Math.round(meal.macros.carbs_g * mult);
  const fatG = Math.round(meal.macros.fat_g * mult);
  const fiberG = Math.round(meal.macros.fiber_g * mult);
  const sodiumMg = Math.round(meal.micronutrients.sodiumMg * mult);
  const ironMg = Number((meal.micronutrients.ironMg * mult).toFixed(1));
  const potassiumMg = Math.round(meal.micronutrients.potassiumMg * mult);
  const folateMcg = Math.round(meal.micronutrients.folateMcg * mult);

  // Estimate sugar & saturated fat deterministically when not explicitly stored on MealLog
  const dishLower = meal.dish_name.toLowerCase();
  const sugarRatio = dishLower.includes('plantain') || dishLower.includes('dodo') || dishLower.includes('smoothie') || dishLower.includes('juice') ? 0.16 : 0.08;
  const sugarG = Math.max(1, Math.round(carbsG * sugarRatio));
  const saturatedFatG = Math.max(1, Math.round(fatG * 0.28));

  const flags: Array<{ label: string; severity: 'ok' | 'watch' }> = [];
  if (sodiumMg >= 900) flags.push({ label: 'High Sodium Watch', severity: 'watch' });
  else if (sodiumMg <= 450) flags.push({ label: 'Low Sodium', severity: 'ok' });

  if (proteinG >= 30) flags.push({ label: 'High Protein', severity: 'ok' });
  if (sugarG <= 10) flags.push({ label: 'Low Sugar', severity: 'ok' });
  else if (sugarG >= 24) flags.push({ label: 'Higher Sugar', severity: 'watch' });

  if (fiberG >= 7) flags.push({ label: 'High Fiber', severity: 'ok' });
  if (carbsG > 0 && proteinG / Math.max(carbsG, 1) < 0.22) {
    flags.push({ label: 'Carb-Forward Ratio', severity: 'watch' });
  }

  let mealTag: MealTag = 'balanced';
  let scoreLabel = 'Balanced';
  if (proteinG >= 32 && proteinG >= carbsG * 0.28) {
    mealTag = 'high_protein';
    scoreLabel = 'High Protein';
  } else if (sodiumMg <= 450) {
    mealTag = 'low_sodium';
    scoreLabel = 'Low Sodium';
  } else if (calories <= 420) {
    mealTag = 'light_meal';
    scoreLabel = 'Light Meal';
  } else if (calories >= 950 || sodiumMg >= 1200) {
    mealTag = 'treat_day';
    scoreLabel = 'Hearty Plate';
  }

  return {
    calories,
    proteinG,
    carbsG,
    fatG,
    saturatedFatG,
    fiberG,
    sodiumMg,
    sugarG,
    ironMg,
    potassiumMg,
    folateMcg,
    mealTag,
    scoreLabel,
    flags,
  };
}

export function inferMealCategory(isoDate: string): MealCategory {
  const d = new Date(isoDate);
  const hour = Number.isNaN(d.getTime()) ? 12 : d.getHours();
  if (hour >= 5 && hour < 11) return 'Breakfast';
  if (hour >= 11 && hour < 16) return 'Lunch';
  if (hour >= 16 && hour < 21) return 'Dinner';
  return 'Snack';
}

export function pickMealQuote(tag: MealTag, tone: QuoteTone, exclude?: string): string {
  const exact = CURATED_MEAL_QUOTES.filter((q) => q.tag === tag && q.tone === tone && q.text !== exclude);
  const sameTone = CURATED_MEAL_QUOTES.filter((q) => q.tone === tone && q.text !== exclude);
  const pool = exact.length > 0 ? exact : sameTone.length > 0 ? sameTone : CURATED_MEAL_QUOTES;
  return pool[Math.floor(Math.random() * pool.length)].text;
}

// Local persistence for exported meal cards & doctor-flagged meal logs
export interface ExportedMealCardRecord {
  id: string;
  mealId: string;
  dishName: string;
  calories: number;
  mode: 'social' | 'doctor';
  flaggedForDoctor: boolean;
  notes: string;
  exportedAt: string;
}

const HISTORY_KEY = 'oculus_meal_card_history_v1';

export function loadMealCardHistory(): ExportedMealCardRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordMealCardExport(entry: Omit<ExportedMealCardRecord, 'id' | 'exportedAt'>): ExportedMealCardRecord[] {
  const next: ExportedMealCardRecord[] = [
    {
      ...entry,
      id: `mc_${Date.now()}`,
      exportedAt: new Date().toISOString(),
    },
    ...loadMealCardHistory(),
  ].slice(0, 20);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

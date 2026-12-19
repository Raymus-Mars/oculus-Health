import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  clampNumber,
  clampString,
  safeJsonString,
  sanitizeId,
  sanitizeSafeUrl,
  sanitizeStringList,
} from './validation';
import type {
  LifeStageMode,
  MealComponent,
  MealLog,
  NewbornEvent,
  PregnancyState,
  PrescriptionEntry,
} from '../types/oculus';

export interface StoredProfileSettings {
  activeMemberId: string;
  lifeStage: LifeStageMode;
  favoriteIds: string[];
  displayName: string;
  sampleSeeded: boolean;
}

export interface UserCloudBundle {
  settings: StoredProfileSettings | null;
  meals: MealLog[];
  prescriptions: PrescriptionEntry[];
  pregnancy: PregnancyState | null;
  newbornEvents: NewbornEvent[];
}

const VALID_STAGES: LifeStageMode[] = [
  'wellness',
  'athletic',
  'chronic',
  'pregnancy',
  'postpartum',
];

function mealToDoc(uid: string, meal: MealLog, includeCreatedAt: boolean) {
  const safeId = sanitizeId(meal.meal_id, 'meal');
  return {
    ownerId: uid,
    mealId: safeId,
    profileId: sanitizeId(meal.profile_id || 'adaeze', 'prof'),
    capturedAt: clampString(meal.captured_at || new Date().toISOString(), 40),
    cuisineContext: meal.cuisine_context,
    dishName: clampString(meal.dish_name || 'Logged Meal', 140) || 'Logged Meal',
    imageUrl: sanitizeSafeUrl(meal.image_url),
    portionMultiplier: clampNumber(meal.portion_multiplier, 0.25, 5, 1),
    estimatedMassG: clampNumber(meal.estimated_mass_g, 0, 5000, 0),
    confidence: clampNumber(meal.confidence, 0, 1, 0.8),
    caloriesKcal: clampNumber(meal.macros?.calories_kcal, 0, 10000, 0),
    carbsG: clampNumber(meal.macros?.carbs_g, 0, 2000, 0),
    proteinG: clampNumber(meal.macros?.protein_g, 0, 1000, 0),
    fatG: clampNumber(meal.macros?.fat_g, 0, 1000, 0),
    fiberG: clampNumber(meal.macros?.fiber_g, 0, 500, 0),
    hydrationMl: clampNumber(meal.hydration_ml_estimate, 0, 5000, 0),
    ironMg: clampNumber(meal.micronutrients?.ironMg, 0, 500, 0),
    sodiumMg: clampNumber(meal.micronutrients?.sodiumMg, 0, 20000, 0),
    potassiumMg: clampNumber(meal.micronutrients?.potassiumMg, 0, 20000, 0),
    calciumMg: clampNumber(meal.micronutrients?.calciumMg, 0, 10000, 0),
    zincMg: clampNumber(meal.micronutrients?.zincMg, 0, 500, 0),
    folateMcg: clampNumber(meal.micronutrients?.folateMcg, 0, 10000, 0),
    vitaminAMcg: clampNumber(meal.micronutrients?.vitaminAMcg, 0, 20000, 0),
    vitaminCMg: clampNumber(meal.micronutrients?.vitaminCMg, 0, 10000, 0),
    vitaminDMcg: clampNumber(meal.micronutrients?.vitaminDMcg, 0, 1000, 0),
    vitaminB12Mcg: clampNumber(meal.micronutrients?.vitaminB12Mcg, 0, 1000, 0),
    componentsJson: safeJsonString(meal.components || [], 4000),
    flags: sanitizeStringList(meal.dietary_pattern_flags, 12, 160),
    swaps: sanitizeStringList(meal.cultural_food_swaps, 12, 200),
    clinicalDisclaimer: clampString(meal.clinical_disclaimer, 400),
    ...(includeCreatedAt ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  };
}

function docToMeal(data: Record<string, unknown>): MealLog {
  let components: MealComponent[] = [];
  if (typeof data.componentsJson === 'string') {
    try {
      const parsed = JSON.parse(data.componentsJson);
      if (Array.isArray(parsed)) components = parsed as MealComponent[];
    } catch {
      components = [];
    }
  }
  return {
    meal_id: String(data.mealId || ''),
    profile_id: String(data.profileId || 'adaeze'),
    captured_at: String(data.capturedAt || new Date().toISOString()),
    cuisine_context:
      data.cuisineContext === 'global' || data.cuisineContext === 'mixed'
        ? data.cuisineContext
        : 'west_african_nigerian',
    dish_name: String(data.dishName || 'Meal'),
    image_url: data.imageUrl ? String(data.imageUrl) : undefined,
    portion_multiplier: Number(data.portionMultiplier || 1),
    estimated_mass_g: Number(data.estimatedMassG || 0),
    confidence: Number(data.confidence || 0.8),
    components,
    macros: {
      calories_kcal: Number(data.caloriesKcal || 0),
      carbs_g: Number(data.carbsG || 0),
      protein_g: Number(data.proteinG || 0),
      fat_g: Number(data.fatG || 0),
      fiber_g: Number(data.fiberG || 0),
    },
    micronutrients: {
      ironMg: Number(data.ironMg || 0),
      sodiumMg: Number(data.sodiumMg || 0),
      potassiumMg: Number(data.potassiumMg || 0),
      calciumMg: Number(data.calciumMg || 0),
      zincMg: Number(data.zincMg || 0),
      folateMcg: Number(data.folateMcg || 0),
      vitaminAMcg: Number(data.vitaminAMcg || 0),
      vitaminCMg: Number(data.vitaminCMg || 0),
      vitaminDMcg: Number(data.vitaminDMcg || 0),
      vitaminB12Mcg: Number(data.vitaminB12Mcg || 0),
    },
    hydration_ml_estimate: Number(data.hydrationMl || 0),
    dietary_pattern_flags: Array.isArray(data.flags) ? data.flags.map(String) : [],
    cultural_food_swaps: Array.isArray(data.swaps) ? data.swaps.map(String) : [],
    clinical_disclaimer: String(data.clinicalDisclaimer || ''),
  };
}

function rxToDoc(uid: string, rx: PrescriptionEntry, includeCreatedAt: boolean) {
  const safeId = sanitizeId(rx.rx_id, 'rx');
  return {
    ownerId: uid,
    rxId: safeId,
    profileId: sanitizeId(rx.profile_id || 'adaeze', 'prof'),
    drugName: clampString(rx.drug_name || 'Medication', 140) || 'Medication',
    strengthValue: clampString(rx.strength_value || '1', 40) || '1',
    dosageUnit: rx.dosage_unit,
    route: rx.route,
    frequencyCode: clampString(rx.frequency_code, 24),
    frequencyLabel: clampString(rx.frequency_label, 120),
    durationDays: clampNumber(rx.duration_days, 1, 365, 7),
    remainingDoses: clampNumber(rx.remaining_doses, 0, 1000, 0),
    totalDoses: clampNumber(rx.total_doses, 1, 1000, 1),
    timingRules: sanitizeStringList(rx.timing_rules, 10, 160),
    foodInteractions: sanitizeStringList(rx.food_interactions, 10, 160),
    pregnancySafetyCategory: rx.pregnancy_safety_category,
    pregnancySafetyNote: clampString(rx.pregnancy_safety_note, 400),
    lookalikeWarning: clampString(rx.lookalike_warning, 300),
    ocrConfidence: clampNumber(rx.ocr_confidence, 0, 1, 0.8),
    humanVerified: Boolean(rx.human_verified),
    verifiedAt: clampString(rx.verified_at, 40),
    alarmEngine: rx.alarm_engine,
    nextDoseTime: clampString(rx.next_dose_time, 80),
    adherence7dPct: clampNumber(rx.adherence_7d_pct, 0, 100, 100),
    lastAction: rx.last_action || 'none',
    sourceImageUrl: sanitizeSafeUrl(rx.source_image_url),
    ...(includeCreatedAt ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  };
}

function docToRx(data: Record<string, unknown>): PrescriptionEntry {
  const last = String(data.lastAction || 'none');
  return {
    rx_id: String(data.rxId || ''),
    profile_id: String(data.profileId || 'adaeze'),
    drug_name: String(data.drugName || ''),
    strength_value: String(data.strengthValue || ''),
    dosage_unit: (['mg', 'mcg', 'g', 'mL', 'IU', 'drops'].includes(String(data.dosageUnit))
      ? data.dosageUnit
      : 'mg') as PrescriptionEntry['dosage_unit'],
    route: (['oral', 'topical', 'inhaled', 'ophthalmic', 'sublingual'].includes(String(data.route))
      ? data.route
      : 'oral') as PrescriptionEntry['route'],
    frequency_code: String(data.frequencyCode || ''),
    frequency_label: String(data.frequencyLabel || ''),
    duration_days: Number(data.durationDays || 7),
    remaining_doses: Number(data.remainingDoses || 0),
    total_doses: Number(data.totalDoses || 1),
    timing_rules: Array.isArray(data.timingRules) ? data.timingRules.map(String) : [],
    food_interactions: Array.isArray(data.foodInteractions) ? data.foodInteractions.map(String) : [],
    pregnancy_safety_category: (
      ['compatible', 'caution_consult_ob', 'avoid', 'unknown'].includes(
        String(data.pregnancySafetyCategory)
      )
        ? data.pregnancySafetyCategory
        : 'unknown'
    ) as PrescriptionEntry['pregnancy_safety_category'],
    pregnancy_safety_note: String(data.pregnancySafetyNote || ''),
    lookalike_warning: data.lookalikeWarning ? String(data.lookalikeWarning) : undefined,
    ocr_confidence: Number(data.ocrConfidence || 0.8),
    human_verified: Boolean(data.humanVerified),
    verified_at: data.verifiedAt ? String(data.verifiedAt) : undefined,
    alarm_engine: (
      ['android_set_alarm_clock', 'ios_critical_alert', 'web_alarm_preview'].includes(
        String(data.alarmEngine)
      )
        ? data.alarmEngine
        : 'web_alarm_preview'
    ) as PrescriptionEntry['alarm_engine'],
    next_dose_time: String(data.nextDoseTime || ''),
    adherence_7d_pct: Number(data.adherence7dPct || 100),
    last_action:
      last === 'taken' || last === 'snoozed' || last === 'skipped' ? last : null,
    source_image_url: data.sourceImageUrl ? String(data.sourceImageUrl) : undefined,
  };
}

function newbornToDoc(uid: string, ev: NewbornEvent) {
  const safeId = sanitizeId(ev.event_id, 'nb');
  return {
    ownerId: uid,
    eventId: safeId,
    babyProfileId: sanitizeId(ev.baby_profile_id || 'tobi', 'baby'),
    babyAgeWeeks: clampNumber(ev.baby_age_weeks, 0, 260, 9),
    eventType: ev.event_type,
    timestampIso: clampString(ev.timestamp || new Date().toISOString(), 40),
    side: ev.side || 'none',
    durationMin: clampNumber(ev.duration_min, 0, 600, 0),
    volumeMl: clampNumber(ev.volume_ml, 0, 1000, 0),
    diaperStatus: ev.diaper_status || 'none',
    tempC: clampNumber(ev.temp_c, 0, 45, 0),
    feverEscalationTriggered: Boolean(ev.fever_escalation_triggered),
    notes: clampString(ev.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function docToNewborn(data: Record<string, unknown>): NewbornEvent {
  const side = String(data.side || 'none');
  const diaper = String(data.diaperStatus || 'none');
  const temp = Number(data.tempC || 0);
  return {
    event_id: String(data.eventId || ''),
    baby_profile_id: String(data.babyProfileId || 'tobi'),
    baby_age_weeks: Number(data.babyAgeWeeks || 9),
    event_type: (data.eventType as NewbornEvent['event_type']) || 'diaper',
    timestamp: String(data.timestampIso || new Date().toISOString()),
    side: side === 'left' || side === 'right' || side === 'both' ? side : undefined,
    duration_min: Number(data.durationMin || 0) > 0 ? Number(data.durationMin) : undefined,
    volume_ml: Number(data.volumeMl || 0) > 0 ? Number(data.volumeMl) : undefined,
    diaper_status:
      diaper === 'wet' || diaper === 'dirty' || diaper === 'mixed' || diaper === 'dry'
        ? diaper
        : undefined,
    temp_c: temp > 0 ? temp : undefined,
    fever_escalation_triggered: Boolean(data.feverEscalationTriggered),
    notes: String(data.notes || ''),
  };
}

function pregnancyToDoc(uid: string, state: PregnancyState, includeCreatedAt: boolean) {
  return {
    ownerId: uid,
    profileId: sanitizeId(state.profile_id || 'adaeze', 'prof'),
    gestationalWeek: clampNumber(state.gestational_week, 1, 44, 28),
    gestationalDay: clampNumber(state.gestational_day, 0, 6, 0),
    trimester: clampNumber(state.trimester, 1, 3, 3),
    dueDate: clampString(state.due_date, 40),
    fetalSizeComparison: clampString(state.fetal_size_comparison, 120),
    milestoneNote: clampString(state.milestone_note, 300),
    kickCountToday: clampNumber(state.kick_count_today, 0, 200, 0),
    kickGoal: clampNumber(state.kick_goal, 1, 50, 10),
    lastKickAt: clampString(state.last_kick_at, 40),
    preeclampsiaAlert: Boolean(state.preeclampsia_alert),
    bpReadingsJson: safeJsonString(state.bp_readings || [], 4000),
    contractionsJson: safeJsonString(state.contraction_log || [], 4000),
    targetsJson: safeJsonString(state.daily_targets || {}, 1500),
    ...(includeCreatedAt ? { createdAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  };
}

function docToPregnancy(data: Record<string, unknown>, fallback: PregnancyState): PregnancyState {
  let bpReadings = fallback.bp_readings;
  let contractions = fallback.contraction_log;
  let targets = fallback.daily_targets;
  try {
    if (typeof data.bpReadingsJson === 'string') {
      const p = JSON.parse(data.bpReadingsJson);
      if (Array.isArray(p)) bpReadings = p;
    }
    if (typeof data.contractionsJson === 'string') {
      const p = JSON.parse(data.contractionsJson);
      if (Array.isArray(p)) contractions = p;
    }
    if (typeof data.targetsJson === 'string') {
      const p = JSON.parse(data.targetsJson);
      if (p && typeof p === 'object' && p.folate_mcg) targets = p;
    }
  } catch {
    // keep fallback parsed slices
  }
  return {
    profile_id: String(data.profileId || fallback.profile_id),
    gestational_week: Number(data.gestationalWeek || fallback.gestational_week),
    gestational_day: Number(data.gestationalDay ?? fallback.gestational_day),
    trimester: (Number(data.trimester) === 1 || Number(data.trimester) === 2
      ? Number(data.trimester)
      : 3) as 1 | 2 | 3,
    due_date: String(data.dueDate || fallback.due_date),
    fetal_size_comparison: String(data.fetalSizeComparison || fallback.fetal_size_comparison),
    milestone_note: String(data.milestoneNote || fallback.milestone_note),
    daily_targets: targets,
    kick_count_today: Number(data.kickCountToday ?? fallback.kick_count_today),
    kick_goal: Number(data.kickGoal || fallback.kick_goal),
    last_kick_at: data.lastKickAt ? String(data.lastKickAt) : undefined,
    bp_readings: bpReadings,
    contraction_log: contractions,
    preeclampsia_alert: Boolean(data.preeclampsiaAlert),
  };
}

export async function loadUserCloudBundle(
  uid: string,
  pregnancyFallback: PregnancyState
): Promise<UserCloudBundle> {
  const settingsPath = `users/${uid}/profile/settings`;
  const mealsPath = `users/${uid}/meals`;
  const rxPath = `users/${uid}/prescriptions`;
  const pregPath = `users/${uid}/pregnancy/state`;
  const newbornPath = `users/${uid}/newbornEvents`;

  const [settingsSnap, mealsSnap, rxSnap, pregSnap, newbornSnap] = await Promise.all([
    getDoc(doc(db, 'users', uid, 'profile', 'settings')).catch((e) =>
      handleFirestoreError(e, OperationType.GET, settingsPath)
    ),
    getDocs(query(collection(db, 'users', uid, 'meals'), orderBy('createdAt', 'desc'), limit(60))).catch(
      (e) => handleFirestoreError(e, OperationType.LIST, mealsPath)
    ),
    getDocs(
      query(collection(db, 'users', uid, 'prescriptions'), orderBy('createdAt', 'desc'), limit(50))
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, rxPath)),
    getDoc(doc(db, 'users', uid, 'pregnancy', 'state')).catch((e) =>
      handleFirestoreError(e, OperationType.GET, pregPath)
    ),
    getDocs(
      query(collection(db, 'users', uid, 'newbornEvents'), orderBy('createdAt', 'desc'), limit(80))
    ).catch((e) => handleFirestoreError(e, OperationType.LIST, newbornPath)),
  ]);

  let settings: StoredProfileSettings | null = null;
  if (settingsSnap.exists()) {
    const d = settingsSnap.data();
    const rawStage = String(d.lifeStage || 'wellness') as LifeStageMode;
    settings = {
      activeMemberId: String(d.activeMemberId || 'adaeze'),
      lifeStage: VALID_STAGES.includes(rawStage) ? rawStage : 'wellness',
      favoriteIds: Array.isArray(d.favoriteIds) ? d.favoriteIds.map(String) : [],
      displayName: String(d.displayName || ''),
      sampleSeeded: Boolean(d.sampleSeeded),
    };
  }

  return {
    settings,
    meals: mealsSnap.docs.map((d) => docToMeal(d.data())),
    prescriptions: rxSnap.docs.map((d) => docToRx(d.data())),
    pregnancy: pregSnap.exists() ? docToPregnancy(pregSnap.data(), pregnancyFallback) : null,
    newbornEvents: newbornSnap.docs.map((d) => docToNewborn(d.data())),
  };
}

export async function saveUserSettings(
  uid: string,
  settings: StoredProfileSettings,
  email?: string | null
): Promise<void> {
  const ref = doc(db, 'users', uid, 'profile', 'settings');
  const path = `users/${uid}/profile/settings`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        activeMemberId: sanitizeId(settings.activeMemberId, 'prof'),
        lifeStage: settings.lifeStage,
        favoriteIds: sanitizeStringList(settings.favoriteIds, 30, 64),
        displayName: clampString(settings.displayName, 80),
        sampleSeeded: Boolean(settings.sampleSeeded),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        activeMemberId: sanitizeId(settings.activeMemberId, 'prof'),
        lifeStage: settings.lifeStage,
        favoriteIds: sanitizeStringList(settings.favoriteIds, 30, 64),
        displayName: clampString(settings.displayName, 80),
        sampleSeeded: Boolean(settings.sampleSeeded),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (email !== undefined) {
      const privRef = doc(db, 'users', uid, 'private', 'info');
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          ownerId: uid,
          email: clampString(email || '', 160),
          bloodGroup: 'O+',
          allergies: ['Penicillin'],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveMealToCloud(uid: string, meal: MealLog): Promise<void> {
  const safeId = sanitizeId(meal.meal_id, 'meal');
  const path = `users/${uid}/meals/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'meals', safeId), mealToDoc(uid, meal, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMealPortionInCloud(
  uid: string,
  mealId: string,
  multiplier: number
): Promise<void> {
  const safeId = sanitizeId(mealId, 'meal');
  const path = `users/${uid}/meals/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'meals', safeId), {
      portionMultiplier: clampNumber(multiplier, 0.25, 5, 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePrescriptionToCloud(uid: string, rx: PrescriptionEntry): Promise<void> {
  const safeId = sanitizeId(rx.rx_id, 'rx');
  const path = `users/${uid}/prescriptions/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'prescriptions', safeId), rxToDoc(uid, rx, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePrescriptionInCloud(
  uid: string,
  rx: PrescriptionEntry
): Promise<void> {
  const safeId = sanitizeId(rx.rx_id, 'rx');
  const path = `users/${uid}/prescriptions/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'prescriptions', safeId), {
      humanVerified: Boolean(rx.human_verified),
      verifiedAt: clampString(rx.verified_at, 40),
      nextDoseTime: clampString(rx.next_dose_time, 80),
      lastAction: rx.last_action || 'none',
      remainingDoses: clampNumber(rx.remaining_doses, 0, 1000, 0),
      adherence7dPct: clampNumber(rx.adherence_7d_pct, 0, 100, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePregnancyToCloud(uid: string, state: PregnancyState): Promise<void> {
  const ref = doc(db, 'users', uid, 'pregnancy', 'state');
  const path = `users/${uid}/pregnancy/state`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        kickCountToday: clampNumber(state.kick_count_today, 0, 200, 0),
        lastKickAt: clampString(state.last_kick_at, 40),
        preeclampsiaAlert: Boolean(state.preeclampsia_alert),
        bpReadingsJson: safeJsonString(state.bp_readings || [], 4000),
        contractionsJson: safeJsonString(state.contraction_log || [], 4000),
        targetsJson: safeJsonString(state.daily_targets || {}, 1500),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, pregnancyToDoc(uid, state, true));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveNewbornEventToCloud(uid: string, ev: NewbornEvent): Promise<void> {
  const safeId = sanitizeId(ev.event_id, 'nb');
  const path = `users/${uid}/newbornEvents/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'newbornEvents', safeId), newbornToDoc(uid, ev));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveTriageLogToCloud(
  uid: string,
  entry: {
    tokenId: string;
    expiresAt: string;
    ttlHours: 24 | 48 | 72;
    chiefComplaint: string;
  }
): Promise<void> {
  const safeId = sanitizeId(entry.tokenId, 'tri');
  const path = `users/${uid}/triageLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'triageLogs', safeId), {
      ownerId: uid,
      tokenId: safeId,
      expiresAt: clampString(entry.expiresAt, 40),
      ttlHours: entry.ttlHours,
      chiefComplaint: clampString(entry.chiefComplaint, 300),
      privacyScope: 'medical_vault_only',
      revoked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function importStarterSampleData(
  uid: string,
  params: {
    email?: string | null;
    settings: StoredProfileSettings;
    meals: MealLog[];
    prescriptions: PrescriptionEntry[];
    pregnancy: PregnancyState;
    newbornEvents: NewbornEvent[];
  }
): Promise<void> {
  const path = `users/${uid}/batch_seed`;
  try {
    const batch = writeBatch(db);
    const settingsRef = doc(db, 'users', uid, 'profile', 'settings');
    batch.set(settingsRef, {
      ownerId: uid,
      activeMemberId: sanitizeId(params.settings.activeMemberId, 'prof'),
      lifeStage: params.settings.lifeStage,
      favoriteIds: sanitizeStringList(params.settings.favoriteIds, 30, 64),
      displayName: clampString(params.settings.displayName, 80),
      sampleSeeded: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const privRef = doc(db, 'users', uid, 'private', 'info');
    batch.set(privRef, {
      ownerId: uid,
      email: clampString(params.email || '', 160),
      bloodGroup: 'O+',
      allergies: ['Penicillin'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const m of params.meals) {
      const id = sanitizeId(m.meal_id, 'meal');
      batch.set(doc(db, 'users', uid, 'meals', id), mealToDoc(uid, m, true));
    }
    for (const rx of params.prescriptions) {
      const id = sanitizeId(rx.rx_id, 'rx');
      batch.set(doc(db, 'users', uid, 'prescriptions', id), rxToDoc(uid, rx, true));
    }
    batch.set(doc(db, 'users', uid, 'pregnancy', 'state'), pregnancyToDoc(uid, params.pregnancy, true));
    for (const ev of params.newbornEvents) {
      const id = sanitizeId(ev.event_id, 'nb');
      batch.set(doc(db, 'users', uid, 'newbornEvents', id), newbornToDoc(uid, ev));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

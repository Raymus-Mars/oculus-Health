export type LifeStageMode =
  | 'wellness'
  | 'athletic'
  | 'chronic'
  | 'pregnancy'
  | 'postpartum';

export type PrivacyDomain = 'medical_vault' | 'nutrition_biometric' | 'activity_social';

export type NavSection = 'cockpit' | 'activity' | 'camera' | 'triage' | 'family';

export interface FamilyMember {
  id: string;
  name: string;
  relationship: 'self' | 'newborn' | 'elderly_parent';
  ageLabel: string;
  lifeStage: LifeStageMode;
  avatarUrl?: string;
  initials: string;
  bloodGroup: string;
  allergies: string[];
  activeConditions: string[];
  permissionsLabel: string;
}

export interface MealComponent {
  name: string;
  cuisineOrigin: string;
  portionGrams: number;
  caloriesKcal: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  fiberG: number;
}

export interface MicronutrientProfile {
  ironMg: number;
  sodiumMg: number;
  potassiumMg: number;
  calciumMg: number;
  zincMg: number;
  folateMcg: number;
  vitaminAMcg: number;
  vitaminCMg: number;
  vitaminDMcg: number;
  vitaminB12Mcg: number;
}

export interface MealLog {
  meal_id: string;
  profile_id: string;
  captured_at: string;
  cuisine_context: 'west_african_nigerian' | 'global' | 'mixed';
  dish_name: string;
  image_url?: string;
  portion_multiplier: number;
  estimated_mass_g: number;
  confidence: number;
  components: MealComponent[];
  macros: {
    calories_kcal: number;
    carbs_g: number;
    protein_g: number;
    fat_g: number;
    fiber_g: number;
  };
  micronutrients: MicronutrientProfile;
  hydration_ml_estimate: number;
  dietary_pattern_flags: string[];
  cultural_food_swaps: string[];
  clinical_disclaimer: string;
  offline_queued?: boolean;
}

export interface NutritionRiskSignal {
  signal_id: string;
  category:
    | 'protein_energy_ratio'
    | 'excess_protein_hydration'
    | 'iron_folate_gap'
    | 'sodium_hypertension_strain'
    | 'refined_carb_glycemic'
    | 'under_hydration';
  severity: 'optimal' | 'watch' | 'elevated';
  pattern_label: string;
  metric_summary: string;
  evidence_window_days: 7 | 14 | 30;
  recommended_swaps: string[];
  clinical_followup: string;
}

export interface NutritionRiskDigest {
  digest_id: string;
  profile_id: string;
  window_days: 7 | 14 | 30;
  generated_at: string;
  delivery_channels: Array<'in_app' | 'email'>;
  email_recipient_masked: string;
  avg_daily_kcal: number;
  avg_carb_pct: number;
  avg_protein_pct: number;
  avg_fat_pct: number;
  avg_sodium_mg: number;
  avg_iron_mg: number;
  avg_hydration_l: number;
  signals: NutritionRiskSignal[];
  daily_series: Array<{
    day: string;
    carbsG: number;
    proteinG: number;
    fatG: number;
    sodiumMg: number;
    ironMg: number;
    waterL: number;
  }>;
  disclaimer: string;
}

export interface PrescriptionEntry {
  rx_id: string;
  profile_id: string;
  drug_name: string;
  strength_value: string;
  dosage_unit: 'mg' | 'mcg' | 'g' | 'mL' | 'IU' | 'drops';
  route: 'oral' | 'topical' | 'inhaled' | 'ophthalmic' | 'sublingual';
  frequency_code: string;
  frequency_label: string;
  duration_days: number;
  remaining_doses: number;
  total_doses: number;
  timing_rules: string[];
  food_interactions: string[];
  pregnancy_safety_category: 'compatible' | 'caution_consult_ob' | 'avoid' | 'unknown';
  pregnancy_safety_note: string;
  lookalike_warning?: string;
  ocr_confidence: number;
  human_verified: boolean;
  verified_at?: string;
  alarm_engine: 'android_set_alarm_clock' | 'ios_critical_alert' | 'web_alarm_preview';
  next_dose_time: string;
  adherence_7d_pct: number;
  last_action?: 'taken' | 'snoozed' | 'skipped' | null;
  source_image_url?: string;
}

export interface RedFlagResult {
  is_emergency: boolean;
  severity: 'none' | 'urgent_same_day' | 'immediate_emergency';
  matched_triggers: string[];
  bypass_async_triage: boolean;
  action_headline: string;
  action_instructions: string[];
  emergency_numbers: Array<{ region: string; number: string }>;
  evaluated_at: string;
}

export interface TriageAuditEntry {
  audit_id: string;
  event: 'created' | 'pin_verified' | 'pin_failed' | 'viewed' | 'revoked' | 'expired_blocked';
  timestamp: string;
  actor_label: string;
  channel: string;
  ip_region: string;
}

export interface TriageDossierToken {
  token_id: string;
  share_url: string;
  whatsapp_url: string;
  pin_protected: boolean;
  expires_at: string;
  ttl_hours: 24 | 48 | 72;
  revoked: boolean;
  failed_attempts: number;
  privacy_scope: 'medical_vault_only';
  excluded_layers: Array<'activity_social' | 'gps_routes' | 'club_challenges'>;
  patient_summary: {
    display_name: string;
    age_label: string;
    life_stage: LifeStageMode;
    blood_group: string;
    allergies: string[];
  };
  chief_complaint: string;
  soap_narrative: {
    subjective: string;
    objective: string;
    assessment_summary: string;
    plan_questions_for_md: string[];
  };
  vitals_7d: Array<{ day: string; hr: number; hrv: number; sysBp: number; diaBp: number; tempC: number; spo2: number }>;
  home_measurements: {
    bp: string;
    tempC: string;
    bloodGlucose: string;
  };
  rx_adherence_pct: number;
  active_meds: Array<{ name: string; strength: string; verified: boolean; adherencePct: number }>;
  nutrition_flags: string[];
  photos: Array<{ label: string; url: string; capturedAt: string }>;
  audit_log: TriageAuditEntry[];
}

export interface WorkoutSplit {
  km: number;
  pace_per_km: string;
  pace_sec: number;
  avg_hr: number;
  elev_delta_m: number;
  cadence_spm: number;
}

export interface WorkoutTelemetry {
  workout_id: string;
  profile_id: string;
  sport: 'run' | 'ride' | 'strength';
  title: string;
  route_name: string;
  recorded_at: string;
  distance_km: number;
  moving_time_sec: number;
  elapsed_time_sec: number;
  avg_pace_per_km: string;
  avg_hr_bpm: number;
  max_hr_bpm: number;
  elevation_gain_m: number;
  avg_cadence_spm: number;
  relative_effort: number;
  vo2_max_estimate: number;
  recovery_readiness_pct: number;
  pr_badges: string[];
  hr_zones: Array<{ zone: string; range: string; pct: number; minutes: number; color: string }>;
  splits: WorkoutSplit[];
  route_points: Array<{ x: number; y: number; elev: number }>;
  sleep_overlay_hours: number;
  safety_beacon_active: boolean;
  photo_url?: string;
  gps_coords?: Array<{ lat: number; lng: number; elev?: number; timestamp?: number }>;
  gps_label?: string;
  calories_kcal?: number;
}

export interface StrengthExercise {
  id: string;
  name: string;
  muscleGroup: string;
  sets: Array<{ set: number; reps: number; weightKg: number; done: boolean }>;
}

export interface PregnancyState {
  profile_id: string;
  gestational_week: number;
  gestational_day: number;
  trimester: 1 | 2 | 3;
  due_date: string;
  fetal_size_comparison: string;
  milestone_note: string;
  daily_targets: {
    folate_mcg: { current: number; target: number };
    iron_mg: { current: number; target: number };
    calcium_mg: { current: number; target: number };
    dha_mg: { current: number; target: number };
    hydration_l: { current: number; target: number };
  };
  kick_count_today: number;
  kick_goal: number;
  last_kick_at?: string;
  contraction_log: Array<{ id: string; startedAt: string; durationSec: number; intervalMin: number }>;
  bp_readings: Array<{ date: string; sys: number; dia: number; swelling: 'none' | 'mild' | 'severe'; headache: boolean }>;
  preeclampsia_alert: boolean;
}

export interface NewbornEvent {
  event_id: string;
  baby_profile_id: string;
  baby_age_weeks: number;
  event_type: 'feed_breast' | 'feed_formula' | 'diaper' | 'sleep' | 'temperature' | 'immunization' | 'mood_checkin';
  timestamp: string;
  side?: 'left' | 'right' | 'both';
  duration_min?: number;
  volume_ml?: number;
  diaper_status?: 'wet' | 'dirty' | 'mixed' | 'dry';
  temp_c?: number;
  fever_escalation_triggered?: boolean;
  notes: string;
  offline_queued?: boolean;
}

export interface LabBiomarker {
  marker: string;
  value: number;
  unit: string;
  referenceRange: string;
  status: 'optimal' | 'watch' | 'elevated';
  plainExplainer: string;
  history: Array<{ date: string; value: number }>;
}

export interface HealthTwinCorrelation {
  id: string;
  title: string;
  hypothesis: string;
  confidenceLabel: 'Moderate correlation' | 'Strong recurring pattern' | 'Preliminary observation';
  timeframe: string;
  signalsInvolved: string[];
  actionableStep: string;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  profileId: string;
  privacyDomain: PrivacyDomain;
  category: 'vitals' | 'meal' | 'workout' | 'medication' | 'triage' | 'lab' | 'maternal' | 'newborn';
  title: string;
  detail: string;
  signal: 'teal' | 'amber' | 'coral' | 'indigo' | 'rose';
  offlineQueued?: boolean;
}

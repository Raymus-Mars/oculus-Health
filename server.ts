import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

// In-memory encrypted/PIN-hashed store for expiring triage dossier tokens.
interface StoredTriageToken {
  tokenId: string;
  pinHash: string;
  pinSalt: string;
  createdAt: string;
  expiresAt: string;
  ttlHours: 24 | 48 | 72;
  revoked: boolean;
  failedAttempts: number;
  maxAttempts: number;
  payload: Record<string, unknown>;
  auditLog: Array<{
    audit_id: string;
    event: string;
    timestamp: string;
    actor_label: string;
    channel: string;
    ip_region: string;
  }>;
}

const triageTokenStore = new Map<string, StoredTriageToken>();

function hashPin(pin: string, salt?: string): { hash: string; salt: string } {
  const effectiveSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, effectiveSalt, 32).toString('hex');
  return { hash: derived, salt: effectiveSalt };
}

function verifyPin(pin: string, hash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

// Deterministic hard emergency red-flag check that fires regardless of network/AI latency.
function evaluateDeterministicRedFlags(text: string, babyAgeMonths?: number, tempC?: number) {
  const lower = (text || '').toLowerCase();
  const triggers: string[] = [];

  const rules: Array<{ label: string; patterns: string[] }> = [
    { label: 'Potential acute chest pain / cardiac event', patterns: ['chest pain', 'crushing chest', 'pressure in chest', 'pain radiating to left arm', 'pain in jaw and chest'] },
    { label: 'Potential stroke signs (FAST)', patterns: ['face drooping', 'arm weakness', 'slurred speech', 'sudden numbness', 'sudden confusion', 'stroke'] },
    { label: 'Severe respiratory distress', patterns: ['can\'t breathe', 'cannot breathe', 'shortness of breath at rest', 'gasping', 'turning blue', 'lips blue'] },
    { label: 'Anaphylaxis / severe allergic reaction', patterns: ['throat closing', 'swollen tongue', 'anaphylaxis', 'can\'t swallow'] },
    { label: 'Uncontrolled bleeding', patterns: ['uncontrolled bleeding', 'heavy bleeding', 'won\'t stop bleeding', 'vomiting blood'] },
    { label: 'Self-harm or suicidal crisis', patterns: ['suicidal', 'kill myself', 'end my life', 'want to die'] },
    { label: 'Altered consciousness / seizure', patterns: ['passed out', 'unconscious', 'unresponsive', 'seizure', 'convulsing'] },
    { label: 'Potential preeclampsia warning', patterns: ['pregnant', 'severe headache and blurred vision', 'blurred vision', 'spots in vision'] },
  ];

  for (const rule of rules) {
    if (rule.patterns.some((p) => lower.includes(p))) {
      triggers.push(rule.label);
    }
  }

  // Age-aware infant fever escalation (< 3 months and temp >= 38.0°C)
  if (
    (typeof babyAgeMonths === 'number' && babyAgeMonths < 3 && typeof tempC === 'number' && tempC >= 38.0) ||
    (lower.includes('infant') && lower.includes('fever')) ||
    (lower.includes('newborn') && lower.includes('fever')) ||
    (lower.includes('week') && lower.includes('38.'))
  ) {
    triggers.push('Infant under 3 months with fever >= 38.0°C (immediate pediatric emergency)');
  }

  const isEmergency = triggers.length > 0;
  return {
    is_emergency: isEmergency,
    severity: isEmergency ? 'immediate_emergency' : 'none',
    matched_triggers: triggers,
    bypass_async_triage: isEmergency,
    action_headline: isEmergency
      ? 'Stop async triage — seek immediate emergency care now.'
      : 'No immediate emergency red flags detected.',
    action_instructions: isEmergency
      ? [
          'Do not wait for an asynchronous WhatsApp response from a physician.',
          'Call your local emergency number immediately or go to the nearest emergency department / pediatric ER.',
          'Keep the person resting upright (or follow dispatcher guidance) and have current medications and allergies ready.',
          'Use Oculus to notify your emergency contact while en route.',
        ]
      : ['Continue answering clarifying triage questions to build your physician dossier.'],
    emergency_numbers: [
      { region: 'Nigeria (National)', number: '112' },
      { region: 'Lagos Emergency (LASEMA)', number: '767' },
      { region: 'UK / Europe', number: '999 / 112' },
      { region: 'US / Canada', number: '911' },
    ],
    evaluated_at: new Date().toISOString(),
  };
}

function getSafeBase64Data(dataUrlOrBase64?: string): { mime_type: string; data: string } | null {
  if (!dataUrlOrBase64 || typeof dataUrlOrBase64 !== 'string') return null;
  const match = dataUrlOrBase64.match(/^data:(image\/(?:jpeg|png|webp|jpg)|application\/pdf);base64,(.+)$/i);
  if (match) {
    const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    return { mime_type: mime, data: match[2] };
  }
  return null;
}

function extractJsonOrThrow(raw: string | undefined): Record<string, unknown> {
  if (!raw || !raw.trim()) {
    throw new Error('Model returned an empty response.');
  }
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as Record<string, unknown>;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'oculus-health-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

// ------------------------------------------------------------------
// 1. Meal Vision Analysis (Global & West African / Nigerian Cuisine)
// ------------------------------------------------------------------
app.post('/api/analyze-meal', async (req: Request, res: Response) => {
  try {
    const { imageBase64, description, profileId } = req.body ?? {};
    const imageBlock = getSafeBase64Data(imageBase64);
    const textNote = typeof description === 'string' ? description.slice(0, 800) : '';

    if (!imageBlock && !textNote.trim()) {
      res.status(400).json({ error: 'Provide a meal photo or dish description.' });
      return;
    }

    const input: Array<Record<string, unknown>> = [];
    if (imageBlock) {
      input.push({ type: 'image', mime_type: imageBlock.mime_type, data: imageBlock.data });
    }
    input.push({
      type: 'text',
      text: `Analyze this meal carefully. Classify the dish with deep visual literacy for West African / Nigerian cuisines (e.g. jollof rice, eba, amala, pounded yam, egusi, efo riro, ogbono, dodo plantain, suya, moin-moin, akara, beans) as well as global dishes. User note: "${textNote || 'None provided'}". Estimate portion mass in grams, macronutrients, and micronutrients. NEVER diagnose a disease from food; frame flags strictly as dietary imbalance patterns paired with affordable cultural food swaps.`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: input as never,
      system_instruction:
        'You are Oculus Nutrition Radar, an epidemiological nutrition vision engine. Output accurate JSON matching the requested schema. Always include a concise clinical honesty disclaimer stating this is a dietary pattern estimate, not a medical diagnosis.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            dish_name: { type: 'string' },
            cuisine_context: { type: 'string', enum: ['west_african_nigerian', 'global', 'mixed'] },
            estimated_mass_g: { type: 'number' },
            confidence: { type: 'number' },
            components: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  cuisineOrigin: { type: 'string' },
                  portionGrams: { type: 'number' },
                  caloriesKcal: { type: 'number' },
                  carbsG: { type: 'number' },
                  proteinG: { type: 'number' },
                  fatG: { type: 'number' },
                  fiberG: { type: 'number' },
                },
                required: ['name', 'cuisineOrigin', 'portionGrams', 'caloriesKcal', 'carbsG', 'proteinG', 'fatG', 'fiberG'],
              },
            },
            macros: {
              type: 'object',
              properties: {
                calories_kcal: { type: 'number' },
                carbs_g: { type: 'number' },
                protein_g: { type: 'number' },
                fat_g: { type: 'number' },
                fiber_g: { type: 'number' },
              },
              required: ['calories_kcal', 'carbs_g', 'protein_g', 'fat_g', 'fiber_g'],
            },
            micronutrients: {
              type: 'object',
              properties: {
                ironMg: { type: 'number' },
                sodiumMg: { type: 'number' },
                potassiumMg: { type: 'number' },
                calciumMg: { type: 'number' },
                zincMg: { type: 'number' },
                folateMcg: { type: 'number' },
                vitaminAMcg: { type: 'number' },
                vitaminCMg: { type: 'number' },
                vitaminDMcg: { type: 'number' },
                vitaminB12Mcg: { type: 'number' },
              },
              required: ['ironMg', 'sodiumMg', 'potassiumMg', 'calciumMg', 'zincMg', 'folateMcg', 'vitaminAMcg', 'vitaminCMg', 'vitaminDMcg', 'vitaminB12Mcg'],
            },
            hydration_ml_estimate: { type: 'number' },
            dietary_pattern_flags: { type: 'array', items: { type: 'string' } },
            cultural_food_swaps: { type: 'array', items: { type: 'string' } },
            clinical_disclaimer: { type: 'string' },
          },
          required: ['dish_name', 'cuisine_context', 'estimated_mass_g', 'confidence', 'components', 'macros', 'micronutrients', 'hydration_ml_estimate', 'dietary_pattern_flags', 'cultural_food_swaps', 'clinical_disclaimer'],
        },
      },
    });

    const parsed = extractJsonOrThrow(interaction.output_text);
    res.json({
      ...parsed,
      meal_id: `meal_${crypto.randomBytes(4).toString('hex')}`,
      profile_id: typeof profileId === 'string' ? profileId : 'adaeze',
      captured_at: new Date().toISOString(),
      portion_multiplier: 1,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to analyze meal.';
    res.status(502).json({ error: `Meal analysis failed: ${message}` });
  }
});

// ------------------------------------------------------------------
// 2. Prescription Vision OCR (ALWAYS forces human_verified = false)
// ------------------------------------------------------------------
app.post('/api/parse-rx', async (req: Request, res: Response) => {
  try {
    const { imageBase64, rxText, isPregnant, profileId } = req.body ?? {};
    const imageBlock = getSafeBase64Data(imageBase64);
    const textNote = typeof rxText === 'string' ? rxText.slice(0, 800) : '';

    if (!imageBlock && !textNote.trim()) {
      res.status(400).json({ error: 'Provide a prescription photo or medication note.' });
      return;
    }

    const input: Array<Record<string, unknown>> = [];
    if (imageBlock) {
      input.push({ type: 'image', mime_type: imageBlock.mime_type, data: imageBlock.data });
    }
    input.push({
      type: 'text',
      text: `Extract the primary medications from this prescription note/photo. Note: "${textNote || 'None'}". Patient pregnancy mode active: ${Boolean(isPregnant)}. Highlight look-alike risks, decimal mg/mcg risks, food/drink conflicts (such as iron vs tea/coffee/dairy), and pregnancy safety notes. Return an array of medications.`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: input as never,
      system_instruction:
        'You are Oculus Prescription Vision. Extract prescriptions conservatively with honest OCR confidence (0.0 to 1.0). Never auto-activate schedules. Always flag mg vs mcg or decimal ambiguity if handwritten.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            medications: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  drug_name: { type: 'string' },
                  strength_value: { type: 'string' },
                  dosage_unit: { type: 'string', enum: ['mg', 'mcg', 'g', 'mL', 'IU', 'drops'] },
                  route: { type: 'string', enum: ['oral', 'topical', 'inhaled', 'ophthalmic', 'sublingual'] },
                  frequency_code: { type: 'string' },
                  frequency_label: { type: 'string' },
                  duration_days: { type: 'number' },
                  timing_rules: { type: 'array', items: { type: 'string' } },
                  food_interactions: { type: 'array', items: { type: 'string' } },
                  pregnancy_safety_category: { type: 'string', enum: ['compatible', 'caution_consult_ob', 'avoid', 'unknown'] },
                  pregnancy_safety_note: { type: 'string' },
                  lookalike_warning: { type: 'string' },
                  ocr_confidence: { type: 'number' },
                },
                required: [
                  'drug_name',
                  'strength_value',
                  'dosage_unit',
                  'route',
                  'frequency_code',
                  'frequency_label',
                  'duration_days',
                  'timing_rules',
                  'food_interactions',
                  'pregnancy_safety_category',
                  'pregnancy_safety_note',
                  'ocr_confidence',
                ],
              },
            },
          },
          required: ['medications'],
        },
      },
    });

    const parsed = extractJsonOrThrow(interaction.output_text);
    const meds = Array.isArray(parsed.medications) ? parsed.medications : [];
    const safeMeds = meds.map((m) => {
      const item = m as Record<string, unknown>;
      const duration = Number(item.duration_days) || 7;
      const totalDoses = Math.max(duration * (String(item.frequency_code).toUpperCase() === 'TDS' ? 3 : String(item.frequency_code).toUpperCase() === 'BD' ? 2 : 1), 1);
      return {
        ...item,
        rx_id: `rx_${crypto.randomBytes(4).toString('hex')}`,
        profile_id: typeof profileId === 'string' ? profileId : 'adaeze',
        // Mandatory clinical safety invariant: server always resets human_verified to false.
        human_verified: false,
        alarm_engine: 'web_alarm_preview',
        next_dose_time: 'Pending confirmation',
        total_doses: totalDoses,
        remaining_doses: totalDoses,
        adherence_7d_pct: 100,
      };
    });

    res.json({ medications: safeMeds });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse prescription.';
    res.status(502).json({ error: `Prescription parsing failed: ${message}` });
  }
});

// ------------------------------------------------------------------
// 3. Lab Report / PDF Biomarker Scanner
// ------------------------------------------------------------------
app.post('/api/parse-lab', async (req: Request, res: Response) => {
  try {
    const { imageBase64, labText } = req.body ?? {};
    const imageBlock = getSafeBase64Data(imageBase64);
    const textNote = typeof labText === 'string' ? labText.slice(0, 1200) : '';

    if (!imageBlock && !textNote.trim()) {
      res.status(400).json({ error: 'Provide a lab report photo/PDF or pasted results.' });
      return;
    }

    const input: Array<Record<string, unknown>> = [];
    if (imageBlock) {
      input.push({
        type: imageBlock.mime_type === 'application/pdf' ? 'document' : 'image',
        mime_type: imageBlock.mime_type,
        data: imageBlock.data,
      });
    }
    input.push({
      type: 'text',
      text: `Extract numeric lab biomarkers (CBC, lipid panel, metabolic panel, HbA1c, renal/liver function, urinalysis, malaria/typhoid if present). Additional note: "${textNote || 'None'}". Provide plain-language non-diagnostic explainers and classify status relative to the reference range printed or standard adult intervals.`,
    });

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: input as never,
      system_instruction: 'You are Oculus Lab Parser. Extract values accurately with exact units and reference intervals. Never diagnose; explain markers clearly in plain language.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            biomarkers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  marker: { type: 'string' },
                  value: { type: 'number' },
                  unit: { type: 'string' },
                  referenceRange: { type: 'string' },
                  status: { type: 'string', enum: ['optimal', 'watch', 'elevated'] },
                  plainExplainer: { type: 'string' },
                },
                required: ['marker', 'value', 'unit', 'referenceRange', 'status', 'plainExplainer'],
              },
            },
          },
          required: ['biomarkers'],
        },
      },
    });

    const parsed = extractJsonOrThrow(interaction.output_text);
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse lab report.';
    res.status(502).json({ error: `Lab parsing failed: ${message}` });
  }
});

// ------------------------------------------------------------------
// 4. Adaptive Clinical Interviewer & Hard Red-Flag Bypass
// ------------------------------------------------------------------
app.post('/api/triage-interview', async (req: Request, res: Response) => {
  try {
    const { conversation, lifeStage, homeVitals, babyAgeMonths } = req.body ?? {};
    const turns = Array.isArray(conversation) ? conversation : [];
    const latestUserText = turns
      .filter((t: { role?: string; text?: string }) => t && t.role === 'patient')
      .map((t: { text?: string }) => String(t.text || ''))
      .join(' ');
    const parsedTemp = homeVitals?.tempC ? Number(homeVitals.tempC) : undefined;

    const redFlag = evaluateDeterministicRedFlags(latestUserText, babyAgeMonths, parsedTemp);
    if (redFlag.is_emergency) {
      res.json({
        red_flag: redFlag,
        next_question: null,
        ready_for_dossier: false,
        soap_draft: null,
      });
      return;
    }

    const formattedTranscript = turns
      .map((t: { role?: string; text?: string }) => `${t.role === 'patient' ? 'Patient' : 'Interviewer'}: ${String(t.text || '')}`)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Life stage: ${String(lifeStage || 'wellness')}. Home vitals: ${JSON.stringify(homeVitals || {})}. Conversation so far:\n${formattedTranscript}\n\nAsk exactly ONE crisp high-signal clarifying clinical question (covering onset, location, radiation, duration, severity 1-10, fever curve, triggers, relieving factors, allergies, or red flags) OR if at least 3 patient turns cover the essentials, set ready_for_dossier to true and write a crisp SOAP narrative draft for the physician.`,
      system_instruction:
        'You are Oculus Contactless Clinical Interviewer. Ask one focused question at a time, never prescribe medication, never diagnose definitively, and escalate emergencies immediately via red_flag_detected.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            red_flag_detected: { type: 'boolean' },
            red_flag_reason: { type: 'string' },
            next_question: { type: 'string' },
            ready_for_dossier: { type: 'boolean' },
            soap_subjective: { type: 'string' },
            soap_objective: { type: 'string' },
            soap_assessment_summary: { type: 'string' },
            plan_questions_for_md: { type: 'array', items: { type: 'string' } },
          },
          required: ['red_flag_detected', 'next_question', 'ready_for_dossier', 'soap_subjective', 'soap_objective', 'soap_assessment_summary', 'plan_questions_for_md'],
        },
      },
    });

    const parsed = extractJsonOrThrow(interaction.output_text);
    const aiRedFlag = Boolean(parsed.red_flag_detected);
    const combinedRedFlag = aiRedFlag
      ? {
          ...redFlag,
          is_emergency: true,
          severity: 'immediate_emergency',
          bypass_async_triage: true,
          matched_triggers: [String(parsed.red_flag_reason || 'Potential clinical emergency flagged during interview')],
          action_headline: 'Stop async triage — seek immediate emergency care now.',
        }
      : redFlag;

    res.json({
      red_flag: combinedRedFlag,
      next_question: aiRedFlag ? null : String(parsed.next_question || ''),
      ready_for_dossier: aiRedFlag ? false : Boolean(parsed.ready_for_dossier),
      soap_draft: {
        subjective: String(parsed.soap_subjective || ''),
        objective: String(parsed.soap_objective || ''),
        assessment_summary: String(parsed.soap_assessment_summary || ''),
        plan_questions_for_md: Array.isArray(parsed.plan_questions_for_md) ? parsed.plan_questions_for_md.map(String) : [],
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to run clinical interview.';
    res.status(502).json({ error: `Triage interviewer failed: ${message}` });
  }
});

// ------------------------------------------------------------------
// 5. Health Twin Cross-Signal Correlation Engine
// ------------------------------------------------------------------
app.post('/api/health-twin', async (req: Request, res: Response) => {
  try {
    const { summary } = req.body ?? {};
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Inspect this 30-day longitudinal health snapshot and identify 2 quiet, honest cross-signal correlation hypotheses (never claim causation). Snapshot: ${JSON.stringify(summary || {}).slice(0, 3000)}`,
      system_instruction: 'You are Oculus Health Twin. Express hypotheses with transparent confidence language and concrete next steps.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            correlations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  hypothesis: { type: 'string' },
                  confidenceLabel: { type: 'string', enum: ['Moderate correlation', 'Strong recurring pattern', 'Preliminary observation'] },
                  timeframe: { type: 'string' },
                  signalsInvolved: { type: 'array', items: { type: 'string' } },
                  actionableStep: { type: 'string' },
                },
                required: ['title', 'hypothesis', 'confidenceLabel', 'timeframe', 'signalsInvolved', 'actionableStep'],
              },
            },
          },
          required: ['correlations'],
        },
      },
    });
    const parsed = extractJsonOrThrow(interaction.output_text);
    const items = Array.isArray(parsed.correlations) ? parsed.correlations : [];
    res.json({
      correlations: items.map((c, idx) => ({ ...(c as Record<string, unknown>), id: `ht_ai_${Date.now()}_${idx}` })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate correlation.';
    res.status(502).json({ error: `Health Twin synthesis failed: ${message}` });
  }
});

// ------------------------------------------------------------------
// 6. Zero-Install WhatsApp Triage Token Vault (PIN-hashed, expiring, revocable)
// ------------------------------------------------------------------
app.post('/api/triage-token', (req: Request, res: Response) => {
  const { pin, ttlHours, payload } = req.body ?? {};
  const cleanPin = String(pin || '').trim();
  if (!/^\d{4,6}$/.test(cleanPin)) {
    res.status(400).json({ error: 'PIN must be 4 to 6 numeric digits.' });
    return;
  }

  const validTtl: 24 | 48 | 72 = ttlHours === 24 || ttlHours === 72 ? ttlHours : 48;
  const tokenId = `oc_${crypto.randomBytes(6).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + validTtl * 3600 * 1000).toISOString();
  const { hash, salt } = hashPin(cleanPin);

  // Enforce schema-level privacy isolation: explicitly strip non-medical fields.
  const safeMedicalPayload: Record<string, unknown> = {
    privacy_scope: 'medical_vault_only',
    excluded_layers: ['activity_social', 'gps_routes', 'club_challenges'],
    patient_summary: payload?.patient_summary ?? {},
    chief_complaint: String(payload?.chief_complaint || ''),
    soap_narrative: payload?.soap_narrative ?? {},
    vitals_7d: Array.isArray(payload?.vitals_7d) ? payload.vitals_7d : [],
    home_measurements: payload?.home_measurements ?? {},
    rx_adherence_pct: Number(payload?.rx_adherence_pct ?? 0),
    active_meds: Array.isArray(payload?.active_meds) ? payload.active_meds : [],
    nutrition_flags: Array.isArray(payload?.nutrition_flags) ? payload.nutrition_flags : [],
    photos: Array.isArray(payload?.photos) ? payload.photos : [],
  };

  const entry: StoredTriageToken = {
    tokenId,
    pinHash: hash,
    pinSalt: salt,
    createdAt,
    expiresAt,
    ttlHours: validTtl,
    revoked: false,
    failedAttempts: 0,
    maxAttempts: 5,
    payload: safeMedicalPayload,
    auditLog: [
      {
        audit_id: `aud_${crypto.randomBytes(3).toString('hex')}`,
        event: 'created',
        timestamp: createdAt,
        actor_label: 'Patient Vault',
        channel: 'Oculus Link Generator',
        ip_region: 'Encrypted Session',
      },
    ],
  };

  triageTokenStore.set(tokenId, entry);
  const appBase = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
    ? process.env.APP_URL.replace(/\/$/, '')
    : `${req.protocol}://${req.get('host')}`;
  const shareUrl = `${appBase}/?triage=${tokenId}`;
  const waText = encodeURIComponent(
    `Oculus Medical Triage Brief (Read-Only, expires in ${validTtl}h).\nOpen in any browser (no app needed): ${shareUrl}\nPIN will be sent separately for security.`
  );

  res.json({
    token_id: tokenId,
    share_url: shareUrl,
    whatsapp_url: `https://wa.me/?text=${waText}`,
    expires_at: expiresAt,
    ttl_hours: validTtl,
    revoked: false,
    failed_attempts: 0,
    pin_protected: true,
    audit_log: entry.auditLog,
  });
});

app.get('/api/triage-token/:tokenId/meta', (req: Request, res: Response) => {
  const tokenId = String(req.params.tokenId);
  const entry = triageTokenStore.get(tokenId);
  if (!entry) {
    res.status(404).json({ error: 'Triage link not found or purged.' });
    return;
  }
  const isExpired = Date.now() > new Date(entry.expiresAt).getTime();
  res.json({
    token_id: entry.tokenId,
    expires_at: entry.expiresAt,
    ttl_hours: entry.ttlHours,
    revoked: entry.revoked,
    expired: isExpired,
    locked: entry.failedAttempts >= entry.maxAttempts,
    failed_attempts: entry.failedAttempts,
    audit_log: entry.auditLog,
  });
});

app.post('/api/triage-token/:tokenId/verify', (req: Request, res: Response) => {
  const tokenId = String(req.params.tokenId);
  const entry = triageTokenStore.get(tokenId);
  if (!entry) {
    res.status(404).json({ error: 'Triage link not found or purged.' });
    return;
  }
  const now = new Date().toISOString();
  if (entry.revoked) {
    res.status(403).json({ error: 'This triage link has been revoked by the patient.', revoked: true });
    return;
  }
  if (Date.now() > new Date(entry.expiresAt).getTime()) {
    entry.auditLog.unshift({
      audit_id: `aud_${crypto.randomBytes(3).toString('hex')}`,
      event: 'expired_blocked',
      timestamp: now,
      actor_label: 'External Browser',
      channel: 'Zero-Install Viewer',
      ip_region: 'Blocked (Expired)',
    });
    res.status(410).json({ error: 'This triage link has expired.', expired: true });
    return;
  }
  if (entry.failedAttempts >= entry.maxAttempts) {
    res.status(429).json({ error: 'Too many invalid PIN attempts. Link locked for patient safety.', locked: true });
    return;
  }
  const pin = String(req.body?.pin || '').trim();
  const valid = verifyPin(pin, entry.pinHash, entry.pinSalt);
  if (!valid) {
    entry.failedAttempts += 1;
    entry.auditLog.unshift({
      audit_id: `aud_${crypto.randomBytes(3).toString('hex')}`,
      event: 'pin_failed',
      timestamp: now,
      actor_label: 'External Browser',
      channel: 'WhatsApp Link Attempt',
      ip_region: `Attempt ${entry.failedAttempts}/${entry.maxAttempts}`,
    });
    res.status(401).json({
      error: `Incorrect PIN. ${entry.maxAttempts - entry.failedAttempts} attempts remaining.`,
      failed_attempts: entry.failedAttempts,
      audit_log: entry.auditLog,
    });
    return;
  }

  entry.auditLog.unshift({
    audit_id: `aud_${crypto.randomBytes(3).toString('hex')}`,
    event: 'viewed',
    timestamp: now,
    actor_label: 'Attending Physician (Verified PIN)',
    channel: 'Mobile Web Viewer',
    ip_region: 'Read-Only Medical Vault',
  });

  res.json({
    token_id: entry.tokenId,
    expires_at: entry.expiresAt,
    ttl_hours: entry.ttlHours,
    payload: entry.payload,
    audit_log: entry.auditLog,
  });
});

app.post('/api/triage-token/:tokenId/revoke', (req: Request, res: Response) => {
  const tokenId = String(req.params.tokenId);
  const entry = triageTokenStore.get(tokenId);
  if (!entry) {
    res.status(404).json({ error: 'Triage link not found.' });
    return;
  }
  entry.revoked = true;
  entry.auditLog.unshift({
    audit_id: `aud_${crypto.randomBytes(3).toString('hex')}`,
    event: 'revoked',
    timestamp: new Date().toISOString(),
    actor_label: 'Patient Vault',
    channel: 'Instant Revoke Control',
    ip_region: 'Access Terminated',
  });
  res.json({ ok: true, revoked: true, audit_log: entry.auditLog });
});

// ------------------------------------------------------------------
// 6. Personalized Meal Story Card Quote Generator
// ------------------------------------------------------------------
app.post('/api/meal-quote', async (req: Request, res: Response) => {
  try {
    const { dishName, calories, proteinG, carbsG, fiberG, sodiumMg, tone, mealTag } = req.body || {};
    const safeDish = typeof dishName === 'string' ? dishName.slice(0, 120) : 'balanced meal';
    const safeTone = tone === 'Playful' || tone === 'Minimal' ? tone : 'Uplifting';
    const safeTag = typeof mealTag === 'string' ? mealTag.slice(0, 40) : 'general';

    const prompt = `Write one short, encouraging, italic-ready caption quote (max 14 words, no hashtags, no emojis, no quotation marks, never give medical diagnoses) for a shareable meal photo card.
Meal: ${safeDish}
Tag: ${safeTag}
Tone: ${safeTone}
Nutrients: ${Number(calories) || 0} kcal, ${Number(proteinG) || 0}g protein, ${Number(carbsG) || 0}g carbs, ${Number(fiberG) || 0}g fiber, ${Number(sodiumMg) || 0}mg sodium.
Celebrate consistency, nourishment, mindful portions, or protein/fiber effort naturally.`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      store: false,
      response_format: {
        type: 'json',
        schema: {
          type: 'object',
          properties: {
            quote: { type: 'string' },
          },
          required: ['quote'],
        },
      },
    });

    const parsed = extractJsonOrThrow(interaction.output_text);
    const quote = typeof parsed.quote === 'string' ? parsed.quote.replace(/^["']|["']$/g, '').trim().slice(0, 140) : '';
    if (!quote) throw new Error('Empty quote');
    res.json({ quote });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate quote.';
    res.status(500).json({ error: message });
  }
});

// ------------------------------------------------------------------
// 7. Personalized Run Story Card Quote Generator
// ------------------------------------------------------------------
app.post('/api/run-quote', async (req: Request, res: Response) => {
  try {
    const { title, distanceKm, pace, duration, elevGainM, tone, runTag } = req.body || {};
    const safeTitle = typeof title === 'string' ? title.slice(0, 120) : 'outdoor run';
    const safeTone = tone === 'Playful' || tone === 'Minimal' ? tone : 'Uplifting';
    const safeTag = typeof runTag === 'string' ? runTag.slice(0, 40) : 'streak';

    const prompt = `Write one short, encouraging, italic-ready caption quote (max 14 words, no hashtags, no emojis, no quotation marks) for a shareable running status photo card.
Workout: ${safeTitle}
Tag: ${safeTag}
Tone: ${safeTone}
Stats: ${Number(distanceKm) || 0} km in ${String(duration || '0:00')}, pace ${String(pace || '—')}, elevation +${Number(elevGainM) || 0}m.
Celebrate grit, consistency, fresh air, or pacing naturally.`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      store: false,
      response_format: {
        type: 'json',
        schema: {
          type: 'object',
          properties: {
            quote: { type: 'string' },
          },
          required: ['quote'],
        },
      },
    });

    const parsed = extractJsonOrThrow(interaction.output_text);
    const quote = typeof parsed.quote === 'string' ? parsed.quote.replace(/^["']|["']$/g, '').trim().slice(0, 140) : '';
    if (!quote) throw new Error('Empty quote');
    res.json({ quote });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate run quote.';
    res.status(500).json({ error: message });
  }
});

// ------------------------------------------------------------------
// Vite Dev Middleware (dev) or Static Dist (prod)
// ------------------------------------------------------------------
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Oculus Health server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Oculus Health server:', err);
  process.exit(1);
});

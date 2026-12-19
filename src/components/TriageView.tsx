import { useState } from 'react';
import {
  AlertOctagon,
  ExternalLink,
  Lock,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ASSET_PATHS, DEFAULT_DOSSIER_SEED } from '../data/seedData';
import type {
  FamilyMember,
  LifeStageMode,
  PrescriptionEntry,
  RedFlagResult,
  TriageAuditEntry,
  TriageDossierToken,
} from '../types/oculus';

interface InterviewTurn {
  role: 'patient' | 'interviewer';
  text: string;
}

interface TriageViewProps {
  activeMember: FamilyMember;
  lifeStage: LifeStageMode;
  prescriptions: PrescriptionEntry[];
  attachedPhotoUrl?: string;
  attachedNote?: string;
  isOffline: boolean;
  onOpenDoctorViewer: (tokenId: string, demoPin?: string) => void;
  onTokenCreated: (dossier: TriageDossierToken) => void;
}

export function TriageView({
  activeMember,
  lifeStage,
  prescriptions,
  attachedPhotoUrl,
  attachedNote,
  isOffline,
  onOpenDoctorViewer,
  onTokenCreated,
}: TriageViewProps) {
  const [turns, setTurns] = useState<InterviewTurn[]>([
    {
      role: 'interviewer',
      text: 'Describe your main symptom, when it started, and any fever, pain level (1–10), or new triggers.',
    },
  ]);
  const [draftInput, setDraftInput] = useState(
    attachedNote || 'Mildly itchy pink patch on right inner forearm for 3 days after switching laundry detergent. No fever.'
  );
  const [homeVitals, setHomeVitals] = useState({ bp: '118/76', tempC: '36.8', bloodGlucose: '88' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [redFlag, setRedFlag] = useState<RedFlagResult | null>(null);
  const [listening, setListening] = useState(false);
  const [soapDraft, setSoapDraft] = useState(DEFAULT_DOSSIER_SEED.soap_narrative);
  const [pin, setPin] = useState('2480');
  const [ttlHours, setTtlHours] = useState<24 | 48 | 72>(48);
  const [createdToken, setCreatedToken] = useState<TriageDossierToken | null>(null);
  const [auditLog, setAuditLog] = useState<TriageAuditEntry[]>(DEFAULT_DOSSIER_SEED.audit_log);
  const [tokenCreating, setTokenCreating] = useState(false);

  const photoUrl = attachedPhotoUrl || ASSET_PATHS.skinRash;

  const submitTurn = async (textOverride?: string, babyAgeMonths?: number, tempOverride?: string) => {
    const message = (textOverride ?? draftInput).trim();
    if (!message) return;
    setError(null);
    const nextTurns: InterviewTurn[] = [...turns, { role: 'patient', text: message }];
    setTurns(nextTurns);
    if (!textOverride) setDraftInput('');

    const lower = message.toLowerCase();
    const numericTemp = Number(tempOverride ?? homeVitals.tempC);
    if (
      lower.includes('crushing chest pain') ||
      lower.includes('chest pain') ||
      lower.includes("can't breathe") ||
      (typeof babyAgeMonths === 'number' && babyAgeMonths < 3 && numericTemp >= 38.0) ||
      (lower.includes('infant') && lower.includes('fever'))
    ) {
      setRedFlag({
        is_emergency: true,
        severity: 'immediate_emergency',
        matched_triggers: [
          typeof babyAgeMonths === 'number' && babyAgeMonths < 3 && numericTemp >= 38.0
            ? `Infant (${Math.round(babyAgeMonths * 4.3)} weeks) with fever ${numericTemp.toFixed(1)}°C`
            : 'Potential acute emergency symptom detected',
        ],
        bypass_async_triage: true,
        action_headline: 'Stop async triage — seek immediate emergency care now.',
        action_instructions: [
          'Do not wait for an asynchronous WhatsApp reply.',
          'Call emergency services or go straight to the nearest emergency department / pediatric ER.',
          'Bring active medications, allergy list, and onset time.',
        ],
        emergency_numbers: [
          { region: 'Nigeria (National)', number: '112' },
          { region: 'Lagos Emergency', number: '767' },
          { region: 'UK / EU', number: '999 / 112' },
          { region: 'US / Canada', number: '911' },
        ],
        evaluated_at: new Date().toISOString(),
      });
      return;
    }

    if (isOffline) {
      setTurns((prev) => [
        ...prev,
        {
          role: 'interviewer',
          text: 'Offline mode: saved locally. Reconnect to complete adaptive questions or generate the WhatsApp link.',
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/triage-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation: nextTurns,
          lifeStage,
          homeVitals: { ...homeVitals, tempC: tempOverride ?? homeVitals.tempC },
          babyAgeMonths: activeMember.relationship === 'newborn' ? 2.1 : babyAgeMonths,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Could not process triage turn.');
      if (data.red_flag?.is_emergency) {
        setRedFlag(data.red_flag);
        return;
      }
      if (data.soap_draft?.subjective) {
        setSoapDraft({
          subjective: data.soap_draft.subjective,
          objective: data.soap_draft.objective || soapDraft.objective,
          assessment_summary: data.soap_draft.assessment_summary || soapDraft.assessment_summary,
          plan_questions_for_md:
            data.soap_draft.plan_questions_for_md?.length > 0
              ? data.soap_draft.plan_questions_for_md
              : soapDraft.plan_questions_for_md,
        });
      }
      setTurns((prev) => [
        ...prev,
        {
          role: 'interviewer',
          text: data.ready_for_dossier
            ? 'Thank you. Your one-screen SOAP physician dossier is ready for PIN-protected WhatsApp sharing.'
            : data.next_question || 'Any known medication allergies or worsening symptoms?',
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach clinical interviewer.');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceDictation = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice dictation is unavailable in this browser. Please type your symptom directly.');
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = 'en-NG';
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript;
        if (transcript) setDraftInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setError('Could not start microphone dictation.');
    }
  };

  const handleGenerateToken = async () => {
    setError(null);
    if (!/^\d{4,6}$/.test(pin.trim())) {
      setError('Enter a 4 to 6 digit numeric PIN for doctor access.');
      return;
    }
    setTokenCreating(true);
    try {
      const memberMeds = prescriptions.filter((p) => p.profile_id === activeMember.id);
      const medSummary = (memberMeds.length > 0 ? memberMeds : prescriptions.slice(0, 2)).map((m) => ({
        name: m.drug_name,
        strength: `${m.strength_value} ${m.dosage_unit} ${m.frequency_code}`,
        verified: m.human_verified,
        adherencePct: m.adherence_7d_pct,
      }));
      const avgAdherence =
        medSummary.length > 0
          ? Math.round(medSummary.reduce((sum, m) => sum + m.adherencePct, 0) / medSummary.length)
          : 100;

      const payload = {
        privacy_scope: 'medical_vault_only',
        excluded_layers: ['activity_social', 'gps_routes', 'club_challenges'],
        patient_summary: {
          display_name: activeMember.name,
          age_label: activeMember.ageLabel,
          life_stage: lifeStage,
          blood_group: activeMember.bloodGroup,
          allergies: activeMember.allergies,
        },
        chief_complaint: turns.find((t) => t.role === 'patient')?.text || DEFAULT_DOSSIER_SEED.chief_complaint,
        soap_narrative: soapDraft,
        vitals_7d: DEFAULT_DOSSIER_SEED.vitals_7d,
        home_measurements: {
          bp: `${homeVitals.bp} mmHg`,
          tempC: `${homeVitals.tempC} °C`,
          bloodGlucose: `${homeVitals.bloodGlucose} mg/dL`,
        },
        rx_adherence_pct: avgAdherence,
        active_meds: medSummary,
        nutrition_flags: DEFAULT_DOSSIER_SEED.nutrition_flags,
        photos: [{ label: 'Attached clinical symptom photo', url: photoUrl, capturedAt: new Date().toLocaleString() }],
      };

      const resp = await fetch('/api/triage-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pin.trim(), ttlHours, payload }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Could not create triage token.');

      const fullToken: TriageDossierToken = {
        ...payload,
        privacy_scope: 'medical_vault_only',
        excluded_layers: ['activity_social', 'gps_routes', 'club_challenges'],
        token_id: data.token_id,
        share_url: data.share_url,
        whatsapp_url: data.whatsapp_url,
        pin_protected: true,
        expires_at: data.expires_at,
        ttl_hours: data.ttl_hours,
        revoked: false,
        failed_attempts: 0,
        audit_log: data.audit_log || [],
      };
      setCreatedToken(fullToken);
      setAuditLog(fullToken.audit_log);
      onTokenCreated(fullToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate secure triage link.');
    } finally {
      setTokenCreating(false);
    }
  };

  const handleRevoke = async () => {
    if (!createdToken) return;
    try {
      const resp = await fetch(`/api/triage-token/${createdToken.token_id}/revoke`, { method: 'POST' });
      const data = await resp.json();
      if (resp.ok) {
        setCreatedToken((prev) => (prev ? { ...prev, revoked: true } : null));
        if (Array.isArray(data.audit_log)) setAuditLog(data.audit_log);
      }
    } catch {
      setError('Unable to revoke link right now.');
    }
  };

  // Clinical Coral Hard Emergency Red-Flag Bypass
  if (redFlag?.is_emergency) {
    return (
      <section className="mx-auto max-w-2xl space-y-5 rounded-[26px] border border-[#EF4444]/40 bg-[#FEF2F2] p-6 shadow-sm sm:p-7">
        <div className="flex items-start gap-3">
          <AlertOctagon className="mt-0.5 h-7 w-7 shrink-0 text-[#EF4444]" />
          <div>
            <p className="text-xs font-bold text-[#DC2626]">
              Emergency Red-Flag Bypass · Async Triage Halted
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#111827]">
              {redFlag.action_headline}
            </h2>
          </div>
        </div>
        <div className="space-y-1.5 border-y border-[#EF4444]/20 py-3.5 text-sm text-[#7F1D1D]">
          {redFlag.matched_triggers.map((t, i) => (
            <p key={i} className="font-semibold">• {t}</p>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {redFlag.emergency_numbers.map((em) => (
            <div key={em.region} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
              <span className="text-xs font-medium text-[#4B5563]">{em.region}</span>
              <span className="flex items-center gap-1.5 tabular-nums text-base font-extrabold text-[#EF4444]">
                <PhoneCall className="h-4 w-4" /> {em.number}
              </span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRedFlag(null)}
          className="rounded-full border border-[#FCA5A5] bg-white px-4 py-2 text-xs font-bold text-[#DC2626]"
        >
          Return to Triage (Dismiss Test)
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => submitTurn('Severe crushing chest pain radiating to left arm for 15 minutes')}
          className="rounded-full bg-[#FEF2F2] px-3.5 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-[#FEE2E2]"
        >
          Test Chest Pain Alert
        </button>
        <button
          type="button"
          onClick={() => submitTurn('9-week infant has fever 38.6°C and poor feeding', 2.1, '38.6')}
          className="rounded-full bg-[#FEF2F2] px-3.5 py-1.5 text-xs font-bold text-[#DC2626] hover:bg-[#FEE2E2]"
        >
          Test Infant Fever Alert
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Adaptive Interviewer */}
        <section className="bento-card flex flex-col gap-4 rounded-[24px] p-5 sm:p-6 xl:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#111827]">Contactless AI Interview</h2>
              <p className="text-xs text-[#6B7280]">
                {activeMember.name} ({activeMember.ageLabel}) · Allergies: {activeMember.allergies.join(', ')}
              </p>
            </div>
            <img
              src={photoUrl}
              alt="Attached symptom"
              referrerPolicy="no-referrer"
              className="h-14 w-16 shrink-0 rounded-2xl border border-[#EEF1F5] object-cover"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5 border-y border-[#EEF1F5] py-3">
            <div>
              <label className="text-[11px] font-semibold text-[#6B7280]" htmlFor="s-bp">BP (mmHg)</label>
              <input
                id="s-bp"
                value={homeVitals.bp}
                onChange={(e) => setHomeVitals((v) => ({ ...v, bp: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 tabular-nums text-xs font-bold text-[#111827]"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#6B7280]" htmlFor="s-temp">Temp (°C)</label>
              <input
                id="s-temp"
                value={homeVitals.tempC}
                onChange={(e) => setHomeVitals((v) => ({ ...v, tempC: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 tabular-nums text-xs font-bold text-[#111827]"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#6B7280]" htmlFor="s-bg">Glucose</label>
              <input
                id="s-bg"
                value={homeVitals.bloodGlucose}
                onChange={(e) => setHomeVitals((v) => ({ ...v, bloodGlucose: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 tabular-nums text-xs font-bold text-[#111827]"
              />
            </div>
          </div>

          <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
            {turns.map((t, idx) => (
              <div
                key={idx}
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  t.role === 'interviewer'
                    ? 'bg-[#F7F8FA] text-[#111827]'
                    : 'ml-6 bg-[#ECFDF5] text-[#064E3B]'
                }`}
              >
                <p className="mb-0.5 text-[11px] font-bold text-[#6B7280]">
                  {t.role === 'interviewer' ? 'Oculus Guide' : activeMember.name}
                </p>
                {t.text}
              </div>
            ))}
          </div>

          {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceDictation}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors ${
                listening
                  ? 'border-[#EF4444] bg-[#FEF2F2] text-[#EF4444]'
                  : 'border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
              }`}
              aria-label="Toggle voice dictation"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={draftInput}
              onChange={(e) => setDraftInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitTurn();
              }}
              placeholder="Speak or type symptom details..."
              className="h-11 flex-1 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-4 text-sm text-[#111827] focus:border-[#129A4E] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => submitTurn()}
              disabled={loading}
              className="flex h-11 items-center gap-1.5 rounded-full bg-[#129A4E] px-5 text-sm font-bold text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {loading ? '...' : 'Send'}
            </button>
          </div>
        </section>

        {/* WhatsApp Share & Audit Log */}
        <section className="bento-card space-y-4 rounded-[24px] p-5 sm:p-6 xl:col-span-5">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#129A4E]">
              <ShieldCheck className="h-3.5 w-3.5" /> Medical Vault Only
            </p>
            <h2 className="mt-0.5 text-lg font-bold text-[#111827]">WhatsApp Doctor Link</h2>
            <p className="text-xs text-[#6B7280]">
              GPS routes and club info are automatically excluded.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pin-s" className="block text-xs font-semibold text-[#6B7280]">PIN (4–6 digits)</label>
              <input
                id="pin-s"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 tabular-nums text-sm font-bold text-[#111827]"
              />
            </div>
            <div>
              <label htmlFor="ttl-s" className="block text-xs font-semibold text-[#6B7280]">Expiry</label>
              <select
                id="ttl-s"
                value={ttlHours}
                onChange={(e) => setTtlHours(Number(e.target.value) as 24 | 48 | 72)}
                className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-sm font-semibold text-[#111827]"
              >
                <option value={24}>24 hours</option>
                <option value={48}>48 hours</option>
                <option value={72}>72 hours</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateToken}
            disabled={tokenCreating}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#129A4E] py-3 text-sm font-bold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {tokenCreating ? 'Creating Link...' : 'Create PIN-Protected Link'}
          </button>

          {createdToken && (
            <div className="space-y-3 rounded-2xl bg-[#F7F8FA] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-data font-bold text-[#111827]">{createdToken.token_id}</span>
                <span className={createdToken.revoked ? 'font-bold text-[#EF4444]' : 'font-bold text-[#129A4E]'}>
                  {createdToken.revoked ? 'Revoked' : `${createdToken.ttl_hours}h active`}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDoctorViewer(createdToken.token_id, pin)}
                  className="flex items-center gap-1 rounded-full bg-[#14181F] px-3.5 py-1.5 font-bold text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open Doctor View
                </button>
                <a
                  href={createdToken.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-[#129A4E] px-3.5 py-1.5 font-bold text-white"
                >
                  WhatsApp
                </a>
                {!createdToken.revoked && (
                  <button
                    type="button"
                    onClick={handleRevoke}
                    className="flex items-center gap-1 rounded-full bg-[#FEF2F2] px-3 py-1.5 font-bold text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Revoke
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-[#EEF1F5] pt-3">
            <h3 className="text-xs font-bold text-[#111827]">Access Audit Log</h3>
            <div className="max-h-36 divide-y divide-[#F3F4F6] overflow-y-auto text-xs">
              {auditLog.map((e) => (
                <div key={e.audit_id} className="flex justify-between py-2">
                  <span className="font-medium text-[#374151]">{e.event.replace(/_/g, ' ')} · {e.actor_label}</span>
                  <span className="tabular-nums text-[#6B7280]">
                    {new Date(e.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

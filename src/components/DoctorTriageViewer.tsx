import { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { DEFAULT_DOSSIER_SEED } from '../data/seedData';
import type { TriageDossierToken } from '../types/oculus';
import { VitalsSparkChart } from './Charts';

interface DoctorTriageViewerProps {
  tokenId: string;
  hintPin?: string;
  onExit: () => void;
}

/**
 * Zero-Install Physician Triage Viewer.
 * Forced Daylight Clinical surface (#F6F8FA) for rapid mobile readability on patchy 3G/4G networks.
 */
export function DoctorTriageViewer({ tokenId, hintPin, onExit }: DoctorTriageViewerProps) {
  const [pinInput, setPinInput] = useState(hintPin || '');
  const [unlockedDossier, setUnlockedDossier] = useState<TriageDossierToken | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    setError(null);
    if (!pinInput.trim()) {
      setError('Enter the patient PIN sent separately.');
      return;
    }

    if (tokenId === 'oc_demo_preview') {
      if (pinInput.trim() === '2480') {
        setUnlockedDossier(DEFAULT_DOSSIER_SEED);
      } else {
        setError('Invalid demo PIN. Use 2480 for this preview.');
      }
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch(`/api/triage-token/${tokenId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Unable to verify PIN.');
      }
      setUnlockedDossier({
        ...DEFAULT_DOSSIER_SEED,
        ...data.payload,
        token_id: data.token_id,
        expires_at: data.expires_at,
        ttl_hours: data.ttl_hours,
        audit_log: data.audit_log || [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] px-4 py-8 text-[#0F172A]">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Oculus
          </button>
          <span className="font-mono-data text-[11px] text-slate-500">
            Read-Only Clinical Link · {tokenId}
          </span>
        </div>

        {!unlockedDossier ? (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <div className="flex items-center gap-2.5 text-slate-900">
              <Lock className="h-5 w-5 text-[#6366F1]" />
              <h1 className="font-display text-xl font-semibold">Oculus Physician Brief</h1>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              Zero-install mobile view. Enter the numeric PIN provided by the patient to decrypt this expiring Medical Vault summary. Every unlock attempt is recorded in the patient&apos;s access log.
            </p>
            <div className="space-y-2">
              <label htmlFor="md-pin" className="block text-xs font-medium text-slate-700">
                Patient Access PIN
              </label>
              <input
                id="md-pin"
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleVerify();
                }}
                placeholder="4–6 digits"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono-data text-base tracking-widest text-slate-900 focus:border-[#6366F1] focus:outline-none"
              />
            </div>
            {error && (
              <p className="rounded-lg border border-[#FF4757]/40 bg-[#FF4757]/10 px-3 py-2 text-xs text-[#C62838]">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={handleVerify}
              disabled={loading}
              className="w-full rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Unlock Clinical Dossier'}
            </button>
            <p className="text-[11px] text-slate-500">
              Privacy scope: Medical Vault only. GPS workouts, pace splits, and social clubs are excluded.
            </p>
          </section>
        ) : (
          <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-[#007B62]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Medical Vault Only · Activity &amp; Social Layers Excluded
                </p>
                <h1 className="mt-1 font-display text-2xl font-semibold text-slate-900">
                  {unlockedDossier.patient_summary.display_name}
                </h1>
                <p className="text-xs text-slate-600">
                  {unlockedDossier.patient_summary.age_label} · Blood group {unlockedDossier.patient_summary.blood_group} · Life stage: {unlockedDossier.patient_summary.life_stage}
                </p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <p className="font-semibold text-[#C62838]">
                  Allergies: {unlockedDossier.patient_summary.allergies.join(', ')}
                </p>
                <p className="font-mono-data mt-0.5">
                  Rx adherence: {unlockedDossier.rx_adherence_pct}%
                </p>
              </div>
            </header>

            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chief Complaint</h2>
              <p className="text-sm font-medium text-slate-900">{unlockedDossier.chief_complaint}</p>
            </section>

            <section className="grid grid-cols-3 gap-3 rounded-xl bg-[#F6F8FA] p-3.5 text-xs">
              <div><p className="text-slate-500">Home BP</p><p className="font-mono-data mt-0.5 font-semibold">{unlockedDossier.home_measurements.bp}</p></div>
              <div><p className="text-slate-500">Temperature</p><p className="font-mono-data mt-0.5 font-semibold">{unlockedDossier.home_measurements.tempC}</p></div>
              <div><p className="text-slate-500">Blood Glucose</p><p className="font-mono-data mt-0.5 font-semibold">{unlockedDossier.home_measurements.bloodGlucose}</p></div>
            </section>

            <section className="space-y-3 border-t border-slate-200 pt-4 text-sm">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Structured SOAP Summary</h2>
              <div>
                <span className="font-semibold text-slate-900">Subjective: </span>
                <span className="text-slate-700">{unlockedDossier.soap_narrative.subjective}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Objective: </span>
                <span className="text-slate-700">{unlockedDossier.soap_narrative.objective}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Assessment Context: </span>
                <span className="text-slate-700">{unlockedDossier.soap_narrative.assessment_summary}</span>
              </div>
            </section>

            {unlockedDossier.photos?.length > 0 && (
              <section className="space-y-2 border-t border-slate-200 pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Attached Photo</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {unlockedDossier.photos.map((p, i) => (
                    <figure key={i} className="overflow-hidden rounded-xl border border-slate-200">
                      <img src={p.url} alt={p.label} referrerPolicy="no-referrer" className="aspect-[4/3] w-full object-cover" />
                      <figcaption className="px-3 py-2 text-[11px] text-slate-600">{p.label} · {p.capturedAt}</figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2 border-t border-slate-200 pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                7-Day Wearable Trend (Systolic BP / Resting HR)
              </h2>
              <VitalsSparkChart data={unlockedDossier.vitals_7d} />
            </section>

            <section className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2">
              <div className="space-y-1.5">
                <h2 className="font-semibold uppercase tracking-wide text-slate-500">Active Medications</h2>
                {unlockedDossier.active_meds.map((m, i) => (
                  <p key={i} className="text-slate-700">
                    {m.name} {m.strength} — {m.adherencePct}% ({m.verified ? 'verified' : 'unverified draft'})
                  </p>
                ))}
              </div>
              <div className="space-y-1.5">
                <h2 className="font-semibold uppercase tracking-wide text-slate-500">Nutrition Risk Signals</h2>
                {unlockedDossier.nutrition_flags.map((f, i) => (
                  <p key={i} className="text-slate-700">• {f}</p>
                ))}
              </div>
            </section>

            <section className="space-y-1.5 border-t border-slate-200 pt-4 text-xs">
              <h2 className="font-semibold uppercase tracking-wide text-slate-500">Patient Questions for Physician</h2>
              {unlockedDossier.soap_narrative.plan_questions_for_md.map((q, i) => (
                <p key={i} className="text-slate-800">{i + 1}. {q}</p>
              ))}
            </section>
          </article>
        )}
      </div>
    </div>
  );
}

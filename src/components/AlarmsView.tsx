import { useState } from 'react';
import { AlertTriangle, BellRing, Check, Clock, Volume2 } from 'lucide-react';
import { triggerNativeAlarmPreview } from '../services/nativeBridges';
import type { LifeStageMode, PrescriptionEntry } from '../types/oculus';

interface AlarmsViewProps {
  prescriptions: PrescriptionEntry[];
  lifeStage: LifeStageMode;
  onVerifyRx: (rxId: string) => void;
  onRxAction: (rxId: string, action: 'taken' | 'snoozed' | 'skipped') => void;
  onScanRx: () => void;
}

export function AlarmsView({
  prescriptions,
  lifeStage,
  onVerifyRx,
  onRxAction,
  onScanRx,
}: AlarmsViewProps) {
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [exactMode, setExactMode] = useState<Record<string, boolean>>({
    rx_amox_01: true,
    rx_fe_02: true,
    rx_aml_03: true,
  });
  const [toast, setToast] = useState<string | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#129A4E]">Unmissable Hard Alarm Engine</p>
          <h1 className="mt-0.5 text-2xl font-bold text-[#111827]">Medications &amp; Alarms</h1>
        </div>
        <button
          type="button"
          onClick={onScanRx}
          className="rounded-full bg-[#129A4E] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-92"
        >
          + Scan Prescription
        </button>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FF8A2B]/40 bg-[#FFF7ED] px-4 py-3 text-xs font-medium text-[#9A3412]">
          <span className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[#FF8A2B]" /> {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="font-bold">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {prescriptions.map((rx) => {
          const verified = rx.human_verified;
          const exactOn = exactMode[rx.rx_id] ?? true;
          const pctLeft = Math.round((rx.remaining_doses / Math.max(rx.total_doses, 1)) * 100);

          return (
            <article key={rx.rx_id} className="bento-card flex flex-col justify-between gap-4 rounded-[24px] p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#111827]">
                      {rx.drug_name} <span className="tabular-nums text-base font-semibold text-[#4B5563]">{rx.strength_value} {rx.dosage_unit}</span>
                    </h2>
                    <p className="text-xs text-[#6B7280]">{rx.frequency_label} · {rx.route}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      verified ? 'bg-[#ECFDF5] text-[#129A4E]' : 'bg-[#FFF7ED] text-[#D9680B]'
                    }`}
                  >
                    {verified ? 'Armed' : 'Verify Req.'}
                  </span>
                </div>

                {lifeStage === 'pregnancy' && (
                  <p className="rounded-xl bg-[#FFF0F4] px-3 py-2 text-xs font-medium text-[#C83769]">
                    Pregnancy safety ({rx.pregnancy_safety_category.replace(/_/g, ' ')}): {rx.pregnancy_safety_note}
                  </p>
                )}

                {/* Exact OS Alarm Toggle */}
                <div className="flex items-center justify-between rounded-xl bg-[#F7F8FA] px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#111827]">Exact Alarm Mode</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {rx.alarm_engine === 'android_set_alarm_clock'
                        ? 'Android AlarmManager.setAlarmClock'
                        : 'iOS Critical / Time-Sensitive Alert'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExactMode((m) => ({ ...m, [rx.rx_id]: !exactOn }))}
                    className={`h-7 w-12 rounded-full p-0.5 transition-colors ${exactOn ? 'bg-[#129A4E]' : 'bg-[#D1D5DB]'}`}
                    aria-label="Toggle exact alarm mode"
                  >
                    <span
                      className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                        exactOn ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Food/Timing Nudge */}
                <p className="text-xs leading-relaxed text-[#4B5563]">
                  <span className="font-semibold text-[#111827]">Timing: </span>
                  {rx.food_interactions[0] || rx.timing_rules[0]}
                </p>

                {/* Refill Countdown Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-medium text-[#6B7280]">
                    <span>Refill countdown</span>
                    <span className="tabular-nums">{rx.remaining_doses}/{rx.total_doses} doses left · {rx.adherence_7d_pct}% adherence</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
                    <div
                      className={`h-full rounded-full ${rx.remaining_doses < 10 ? 'bg-[#FF8A2B]' : 'bg-[#129A4E]'}`}
                      style={{ width: `${Math.max(8, pctLeft)}%` }}
                    />
                  </div>
                </div>
              </div>

              {!verified ? (
                <div className="space-y-2.5 rounded-2xl border border-[#FF8A2B]/40 bg-[#FFF7ED] p-3.5 text-xs">
                  <p className="flex items-start gap-2 text-[#9A3412]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF8A2B]" />
                    <span>
                      OCR confidence {Math.round(rx.ocr_confidence * 100)}%. {rx.lookalike_warning || 'Confirm strength (mg vs mcg) before enabling alarms.'}
                    </span>
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-[#111827]">
                    <input
                      type="checkbox"
                      checked={Boolean(checks[rx.rx_id])}
                      onChange={(e) => setChecks((c) => ({ ...c, [rx.rx_id]: e.target.checked }))}
                      className="h-4 w-4 accent-[#129A4E]"
                    />
                    I confirm {rx.drug_name} {rx.strength_value} {rx.dosage_unit} ({rx.frequency_code}) matches my slip.
                  </label>
                  <button
                    type="button"
                    disabled={!checks[rx.rx_id]}
                    onClick={() => onVerifyRx(rx.rx_id)}
                    className="w-full rounded-full bg-[#129A4E] py-2.5 text-xs font-bold text-white disabled:opacity-40"
                  >
                    Confirm Exact Dose &amp; Arm Alarm
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onRxAction(rx.rx_id, 'taken')}
                    className={`flex items-center justify-center gap-1 rounded-full py-2.5 text-xs font-bold transition-colors ${
                      rx.last_action === 'taken'
                        ? 'bg-[#129A4E] text-white'
                        : 'bg-[#ECFDF5] text-[#129A4E] hover:bg-[#D1FAE5]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" /> Taken
                  </button>
                  <button
                    type="button"
                    onClick={() => onRxAction(rx.rx_id, 'snoozed')}
                    className="flex items-center justify-center gap-1 rounded-full bg-[#F3F4F6] py-2.5 text-xs font-bold text-[#374151] hover:bg-[#E5E7EB]"
                  >
                    <Clock className="h-3.5 w-3.5" /> Snooze
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerNativeAlarmPreview(rx.drug_name, `${rx.strength_value} ${rx.dosage_unit}`);
                      setToast(`Played audible hard-alarm preview for ${rx.drug_name} ${rx.strength_value} ${rx.dosage_unit}.`);
                    }}
                    className="flex items-center justify-center gap-1 rounded-full bg-[#FFF7ED] py-2.5 text-xs font-bold text-[#D9680B] hover:bg-[#FFEDD5]"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Test Ring
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

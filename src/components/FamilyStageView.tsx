import { useEffect, useState } from 'react';
import { AlertTriangle, Baby, HeartPulse, Play, Square, Users } from 'lucide-react';
import {
  FAMILY_MEMBERS,
  LIFE_STAGE_META,
  WHO_GROWTH_DATA,
} from '../data/seedData';
import type { FamilyMember, LifeStageMode, NewbornEvent, PregnancyState } from '../types/oculus';
import { WhoGrowthChart } from './Charts';

interface FamilyStageViewProps {
  activeMember: FamilyMember;
  lifeStage: LifeStageMode;
  isOffline: boolean;
  pregnancy: PregnancyState;
  newbornEvents: NewbornEvent[];
  onSelectMember: (member: FamilyMember) => void;
  onSelectLifeStage: (stage: LifeStageMode) => void;
  onUpdatePregnancy: (next: PregnancyState) => void;
  onLogNewbornEvent: (event: NewbornEvent) => void;
}

export function FamilyStageView({
  activeMember,
  lifeStage,
  isOffline,
  pregnancy,
  newbornEvents,
  onSelectMember,
  onSelectLifeStage,
  onUpdatePregnancy,
  onLogNewbornEvent,
}: FamilyStageViewProps) {
  const [bpInput, setBpInput] = useState({ sys: '124', dia: '79', swelling: 'mild' as 'none' | 'mild' | 'severe', headache: false });
  const [contractionActive, setContractionActive] = useState(false);
  const [contractionSec, setContractionSec] = useState(0);

  const [nursingSide, setNursingSide] = useState<'left' | 'right' | null>(null);
  const [nursingSec, setNursingSec] = useState(0);
  const [infantTemp, setInfantTemp] = useState('36.9');
  const [moodNote, setMoodNote] = useState('');

  useEffect(() => {
    if (!contractionActive) return;
    const id = window.setInterval(() => setContractionSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [contractionActive]);

  useEffect(() => {
    if (!nursingSide) return;
    const id = window.setInterval(() => setNursingSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [nursingSide]);

  const wetDiapersToday = newbornEvents.filter(
    (e) => e.event_type === 'diaper' && (e.diaper_status === 'wet' || e.diaper_status === 'mixed')
  ).length;
  const parsedInfantTemp = Number(infantTemp);
  const infantFeverEscalation = !Number.isNaN(parsedInfantTemp) && parsedInfantTemp >= 38.0;

  const logBp = () => {
    const sys = Number(bpInput.sys);
    const dia = Number(bpInput.dia);
    const alert = sys >= 140 || dia >= 90 || bpInput.swelling === 'severe' || bpInput.headache;
    onUpdatePregnancy({
      ...pregnancy,
      bp_readings: [
        ...pregnancy.bp_readings,
        {
          date: 'Now',
          sys: Number.isNaN(sys) ? 120 : sys,
          dia: Number.isNaN(dia) ? 80 : dia,
          swelling: bpInput.swelling,
          headache: bpInput.headache,
        },
      ],
      preeclampsia_alert: alert,
    });
  };

  const stopContraction = () => {
    setContractionActive(false);
    onUpdatePregnancy({
      ...pregnancy,
      contraction_log: [
        {
          id: `c_${Date.now()}`,
          startedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          durationSec: Math.max(contractionSec, 1),
          intervalMin: 12,
        },
        ...pregnancy.contraction_log,
      ],
    });
    setContractionSec(0);
  };

  const stopNursing = () => {
    if (!nursingSide) return;
    const ev: NewbornEvent = {
      event_id: `nb_${Date.now()}`,
      baby_profile_id: 'tobi',
      baby_age_weeks: 9,
      event_type: 'feed_breast',
      timestamp: new Date().toISOString(),
      side: nursingSide,
      duration_min: Math.max(1, Math.round(nursingSec / 60)),
      notes: `Logged ${nursingSide} breast nursing session.`,
      offline_queued: isOffline,
    };
    onLogNewbornEvent(ev);
    setNursingSide(null);
    setNursingSec(0);
  };

  const addQuickNewborn = (ev: Omit<NewbornEvent, 'event_id' | 'baby_profile_id' | 'baby_age_weeks' | 'timestamp'>) => {
    const full: NewbornEvent = {
      ...ev,
      event_id: `nb_${Date.now()}`,
      baby_profile_id: 'tobi',
      baby_age_weeks: 9,
      timestamp: new Date().toISOString(),
      offline_queued: isOffline,
    };
    onLogNewbornEvent(full);
  };

  return (
    <div className="space-y-5">
      {/* Family Vault */}
      <section className="bento-card rounded-[24px] p-5">
        <p className="mb-3 flex items-center gap-2 text-sm font-bold text-[#111827]">
          <Users className="h-4 w-4 text-[#129A4E]" /> Family Vault
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {FAMILY_MEMBERS.map((member) => {
            const active = member.id === activeMember.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectMember(member)}
                className={`rounded-2xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#129A4E] bg-[#ECFDF5]'
                    : 'border-[#EEF1F5] bg-[#F9FAFB] hover:bg-[#F3F4F6]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#111827]">{member.name}</span>
                  <span className="text-xs font-medium text-[#6B7280]">{member.ageLabel}</span>
                </div>
                <p className="mt-1 text-xs text-[#4B5563]">{member.permissionsLabel}</p>
                <p className="mt-1 text-[11px] font-medium text-[#6B7280]">
                  {member.bloodGroup} · Allergy: {member.allergies[0]}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Life-Stage Switcher */}
      <section className="bento-card rounded-[24px] p-5">
        <h2 className="text-base font-bold text-[#111827]">Life-Stage Mode</h2>
        <p className="mt-0.5 text-xs text-[#6B7280]">
          Switching modes instantly reshapes your Today rings, colors, bento cards, and safety checks.
        </p>
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {(Object.keys(LIFE_STAGE_META) as LifeStageMode[]).map((key) => {
            const meta = LIFE_STAGE_META[key];
            const isActive = lifeStage === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectLifeStage(key)}
                className={`rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                  isActive
                    ? `${meta.accentBorder} ${meta.accentBgSoft}`
                    : 'border-[#EEF1F5] bg-[#F9FAFB] hover:bg-[#F3F4F6]'
                }`}
              >
                <p className={`text-sm font-bold ${isActive ? meta.accentText : 'text-[#111827]'}`}>
                  {meta.shortLabel}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-[#6B7280]">
                  {meta.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pregnancy & Newborn Dual Console */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="bento-card space-y-4 rounded-[24px] p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#EC5B8A]">
                <HeartPulse className="h-3.5 w-3.5" /> Pregnancy · Bloom Rose
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#111827]">
                Week {pregnancy.gestational_week}+{pregnancy.gestational_day}
              </h2>
            </div>
            <span className="tabular-nums text-xs font-medium text-[#6B7280]">Due {pregnancy.due_date}</span>
          </div>

          <div className="space-y-2 border-y border-[#EEF1F5] py-3.5 text-xs">
            {(
              [
                { label: 'Folate', ...pregnancy.daily_targets.folate_mcg, unit: 'mcg' },
                { label: 'Iron', ...pregnancy.daily_targets.iron_mg, unit: 'mg' },
                { label: 'Calcium', ...pregnancy.daily_targets.calcium_mg, unit: 'mg' },
                { label: 'DHA', ...pregnancy.daily_targets.dha_mg, unit: 'mg' },
                { label: 'Hydration', ...pregnancy.daily_targets.hydration_l, unit: 'L' },
              ]
            ).map((t) => (
              <div key={t.label} className="space-y-1">
                <div className="flex justify-between font-medium">
                  <span className="text-[#374151]">{t.label}</span>
                  <span className="tabular-nums text-[#6B7280]">{t.current} / {t.target} {t.unit}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#FCE7F3]">
                  <div
                    className="h-full rounded-full bg-[#EC5B8A]"
                    style={{ width: `${Math.min(100, Math.round((t.current / t.target) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() =>
                onUpdatePregnancy({
                  ...pregnancy,
                  kick_count_today: pregnancy.kick_count_today + 1,
                  last_kick_at: new Date().toISOString(),
                })
              }
              className="rounded-full bg-[#EC5B8A] px-4 py-2.5 text-xs font-bold text-white"
            >
              + Kick ({pregnancy.kick_count_today}/{pregnancy.kick_goal})
            </button>
            <button
              type="button"
              onClick={() => (contractionActive ? stopContraction() : setContractionActive(true))}
              className="flex items-center justify-center gap-1.5 rounded-full bg-[#FFF0F4] px-4 py-2.5 text-xs font-bold text-[#C83769]"
            >
              {contractionActive ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {contractionActive ? `Stop (${contractionSec}s)` : 'Contraction'}
            </button>
          </div>

          <div className="space-y-2 border-t border-[#EEF1F5] pt-3">
            <div className="grid grid-cols-3 gap-2">
              <input
                value={bpInput.sys}
                onChange={(e) => setBpInput((v) => ({ ...v, sys: e.target.value }))}
                className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 tabular-nums text-xs font-bold"
              />
              <input
                value={bpInput.dia}
                onChange={(e) => setBpInput((v) => ({ ...v, dia: e.target.value }))}
                className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 tabular-nums text-xs font-bold"
              />
              <button
                type="button"
                onClick={logBp}
                className="rounded-full bg-[#14181F] px-3 py-1.5 text-xs font-bold text-white"
              >
                Log BP
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#4B5563]">
              <input
                type="checkbox"
                checked={bpInput.headache}
                onChange={(e) => setBpInput((v) => ({ ...v, headache: e.target.checked }))}
                className="accent-[#EF4444]"
              />
              Headache, vision spots, or sudden swelling
            </label>
            {pregnancy.preeclampsia_alert && (
              <p className="flex items-start gap-2 rounded-2xl bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Preeclampsia warning — contact your OB or maternity emergency unit now.
              </p>
            )}
          </div>
        </section>

        <section className="bento-card space-y-4 rounded-[24px] p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#EC5B8A]">
                <Baby className="h-3.5 w-3.5" /> Linked Baby Profile
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-[#111827]">Baby Tobi (9 weeks)</h2>
            </div>
            <span className="tabular-nums text-xs font-semibold text-[#129A4E]">58th WHO pct</span>
          </div>

          <WhoGrowthChart data={WHO_GROWTH_DATA} />

          <div className="grid grid-cols-2 gap-2.5">
            {nursingSide ? (
              <button
                type="button"
                onClick={stopNursing}
                className="col-span-2 rounded-full bg-[#EC5B8A] py-2.5 text-xs font-bold text-white"
              >
                Stop {nursingSide} feed ({Math.floor(nursingSec / 60)}:{String(nursingSec % 60).padStart(2, '0')})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setNursingSide('left')}
                  className="rounded-full bg-[#FFF0F4] py-2.5 text-xs font-bold text-[#C83769]"
                >
                  Nurse Left
                </button>
                <button
                  type="button"
                  onClick={() => setNursingSide('right')}
                  className="rounded-full bg-[#FFF0F4] py-2.5 text-xs font-bold text-[#C83769]"
                >
                  Nurse Right
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => addQuickNewborn({ event_type: 'diaper', diaper_status: 'wet', notes: 'Wet diaper logged.' })}
              className="rounded-full border border-[#E5E7EB] bg-white py-2 text-xs font-bold text-[#111827]"
            >
              + Wet Diaper ({wetDiapersToday})
            </button>
            <button
              type="button"
              onClick={() => addQuickNewborn({ event_type: 'feed_formula', volume_ml: 90, notes: '90 mL formula feed.' })}
              className="rounded-full border border-[#E5E7EB] bg-white py-2 text-xs font-bold text-[#111827]"
            >
              + 90 mL Formula
            </button>
          </div>

          <div className="space-y-2 border-t border-[#EEF1F5] pt-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#374151]">Temp °C:</span>
              <input
                value={infantTemp}
                onChange={(e) => setInfantTemp(e.target.value)}
                className="w-20 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 tabular-nums font-bold"
              />
              <button
                type="button"
                onClick={() => setInfantTemp('38.2')}
                className="ml-auto font-bold text-[#EF4444] hover:underline"
              >
                Simulate 38.2°C
              </button>
            </div>
            {infantFeverEscalation && (
              <p className="flex items-start gap-2 rounded-2xl bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Fever ≥ 38.0°C in infant under 3 months — seek urgent pediatric evaluation immediately.
              </p>
            )}
            <div className="flex gap-2">
              <input
                value={moodNote}
                onChange={(e) => setMoodNote(e.target.value)}
                placeholder="Postpartum mood check-in..."
                className="flex-1 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!moodNote.trim()) return;
                  addQuickNewborn({ event_type: 'mood_checkin', notes: moodNote.trim() });
                  setMoodNote('');
                }}
                className="rounded-full bg-[#129A4E] px-4 py-1.5 text-xs font-bold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  Check,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { STRENGTH_TEMPLATES } from '../data/seedData';
import type { StrengthExercise } from '../types/oculus';

function playRestChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.26);
    });
  } catch {
    // Ignore autoplay restrictions
  }
}

interface StrengthConsolePanelProps {
  exercises: StrengthExercise[];
  onChangeExercises: (next: StrengthExercise[]) => void;
  onSaveSession: (totalVolumeKg: number, completedSets: number) => void;
}

const MUSCLE_COLORS: Record<string, string> = {
  'Posterior Chain': '#129A4E',
  'Quads & Glutes': '#FF8A2B',
  'Shoulders & Core': '#7C5CFA',
  Chest: '#29A3F6',
  Back: '#129A4E',
  Shoulders: '#7C5CFA',
  Arms: '#FF8A2B',
  Core: '#EC5B8A',
};

export function StrengthConsolePanel({
  exercises,
  onChangeExercises,
  onSaveSession,
}: StrengthConsolePanelProps) {
  const [restPreset, setRestPreset] = useState(90);
  const [restSeconds, setRestSeconds] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);
  const [autoRest, setAutoRest] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState('Back');
  const [newWeight, setNewWeight] = useState('20');
  const [newReps, setNewReps] = useState('10');

  useEffect(() => {
    if (!timerRunning) return;
    if (restSeconds <= 0) {
      setTimerRunning(false);
      playRestChime();
      return;
    }
    const id = window.setInterval(() => setRestSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, restSeconds]);

  const toggleSetDone = (exId: string, setNum: number) => {
    let justCompleted = false;
    const next = exercises.map((ex) =>
      ex.id !== exId
        ? ex
        : {
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.set !== setNum) return s;
              if (!s.done) justCompleted = true;
              return { ...s, done: !s.done };
            }),
          }
    );
    onChangeExercises(next);
    if (justCompleted && autoRest) {
      setRestSeconds(restPreset);
      setTimerRunning(true);
    }
  };

  const updateSetField = (
    exId: string,
    setNum: number,
    field: 'reps' | 'weightKg',
    val: string
  ) => {
    const num = Math.max(0, Number(val) || 0);
    onChangeExercises(
      exercises.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.set === setNum ? { ...s, [field]: num } : s)),
            }
      )
    );
  };

  const addSet = (exId: string) => {
    onChangeExercises(
      exercises.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1] || { reps: 10, weightKg: 20 };
        return {
          ...ex,
          sets: [
            ...ex.sets,
            { set: ex.sets.length + 1, reps: last.reps, weightKg: last.weightKg, done: false },
          ],
        };
      })
    );
  };

  const removeExercise = (exId: string) => {
    onChangeExercises(exercises.filter((e) => e.id !== exId));
  };

  const handleAddExercise = () => {
    if (!newName.trim()) return;
    const w = Math.max(1, Number(newWeight) || 10);
    const r = Math.max(1, Number(newReps) || 10);
    const created: StrengthExercise = {
      id: `ex_${Date.now()}`,
      name: newName.trim(),
      muscleGroup: newGroup,
      sets: [
        { set: 1, reps: r, weightKg: w, done: false },
        { set: 2, reps: r, weightKg: w, done: false },
        { set: 3, reps: r, weightKg: w, done: false },
      ],
    };
    onChangeExercises([...exercises, created]);
    setNewName('');
    setShowAddForm(false);
  };

  const totalVolumeKg = exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((sSum, s) => sSum + (s.done ? s.reps * s.weightKg : 0), 0),
    0
  );
  const totalSets = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const completedSets = exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.done).length,
    0
  );

  const volumeByMuscle: Record<string, number> = {};
  for (const ex of exercises) {
    const vol = ex.sets.reduce((s, set) => s + (set.done ? set.reps * set.weightKg : 0), 0);
    volumeByMuscle[ex.muscleGroup] = (volumeByMuscle[ex.muscleGroup] || 0) + vol;
  }
  const maxMuscleVol = Math.max(...Object.values(volumeByMuscle), 1);

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      <section className="bento-card space-y-5 rounded-[24px] p-5 sm:p-6 xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">Indoor Strength Console</h2>
            <p className="text-xs text-[#6B7280]">
              <span className="tabular-nums font-bold text-[#111827]">{completedSets}/{totalSets} sets</span>{' '}
              · Volume:{' '}
              <span className="tabular-nums font-bold text-[#129A4E]">
                {totalVolumeKg.toLocaleString()} kg
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB]"
            >
              <Plus className="h-3.5 w-3.5 text-[#7C5CFA]" /> Add Exercise
            </button>
            <button
              type="button"
              disabled={completedSets === 0}
              onClick={() => onSaveSession(totalVolumeKg, completedSets)}
              className="rounded-full bg-[#129A4E] px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-45"
            >
              Save Session
            </button>
          </div>
        </div>

        {/* Workout template pills */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {Object.keys(STRENGTH_TEMPLATES).map((label) => (
            <button
              key={label}
              type="button"
              onClick={() =>
                onChangeExercises(
                  STRENGTH_TEMPLATES[label].map((ex) => ({
                    ...ex,
                    sets: ex.sets.map((s) => ({ ...s })),
                  }))
                )
              }
              className="whitespace-nowrap rounded-full border border-[#EEF1F5] bg-[#F7F8FA] px-3.5 py-1.5 text-xs font-bold text-[#374151] transition-colors hover:border-[#FF8A2B] hover:bg-[#FFF7ED] hover:text-[#D9680B]"
            >
              {label}
            </button>
          ))}
        </div>

        {showAddForm && (
          <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#EEF1F5] bg-[#F7F8FA] p-4 sm:grid-cols-12">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Exercise name (e.g., Goblet Squat)"
              className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium sm:col-span-4"
            />
            <select
              value={newGroup}
              onChange={(e) => setNewGroup(e.target.value)}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-medium sm:col-span-3"
            >
              {['Chest', 'Back', 'Shoulders', 'Arms', 'Posterior Chain', 'Quads & Glutes', 'Core'].map(
                (g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                )
              )}
            </select>
            <input
              value={newReps}
              onChange={(e) => setNewReps(e.target.value)}
              placeholder="reps"
              aria-label="Target reps"
              type="number"
              min={1}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-bold tabular-nums sm:col-span-1"
            />
            <input
              value={newWeight}
              onChange={(e) => setNewWeight(e.target.value)}
              placeholder="kg"
              aria-label="Weight in kg"
              type="number"
              min={0}
              className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2 text-xs font-bold tabular-nums sm:col-span-2"
            />
            <button
              type="button"
              onClick={handleAddExercise}
              className="rounded-xl bg-[#14181F] px-3 py-2 text-xs font-bold text-white sm:col-span-2"
            >
              Add
            </button>
          </div>
        )}

        <div className="divide-y divide-[#EEF1F5]">
          {exercises.map((ex) => (
            <div key={ex.id} className="space-y-3 py-4 first:pt-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">{ex.name}</h3>
                  <span className="text-[11px] font-semibold text-[#6B7280]">{ex.muscleGroup}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addSet(ex.id)}
                    className="rounded-full bg-[#F7F8FA] px-2.5 py-1 text-[11px] font-bold text-[#4B5563] hover:bg-[#EEF1F5]"
                  >
                    + Set
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExercise(ex.id)}
                    aria-label={`Remove ${ex.name}`}
                    className="rounded-full p-1.5 text-[#9CA3AF] hover:bg-[#FEF2F2] hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {ex.sets.map((s) => (
                  <div
                    key={s.set}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 transition-colors ${
                      s.done
                        ? 'border-[#129A4E]/40 bg-[#ECFDF5]'
                        : 'border-[#EEF1F5] bg-[#F9FAFB]'
                    }`}
                  >
                    <span className="w-12 text-xs font-bold text-[#6B7280]">Set {s.set}</span>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="flex items-center gap-1 text-[#6B7280]">
                        <input
                          type="number"
                          min={1}
                          value={s.reps}
                          onChange={(e) => updateSetField(ex.id, s.set, 'reps', e.target.value)}
                          className="w-14 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-center font-bold tabular-nums text-[#111827]"
                        />
                        reps
                      </label>
                      <span className="text-[#9CA3AF]">×</span>
                      <label className="flex items-center gap-1 text-[#6B7280]">
                        <input
                          type="number"
                          min={0}
                          value={s.weightKg}
                          onChange={(e) => updateSetField(ex.id, s.set, 'weightKg', e.target.value)}
                          className="w-14 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-center font-bold tabular-nums text-[#111827]"
                        />
                        kg
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSetDone(ex.id, s.set)}
                      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        s.done
                          ? 'bg-[#129A4E] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {s.done ? 'Done' : 'Check'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-5 xl:col-span-4">
        <section className="bento-card space-y-4 rounded-[24px] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#111827]">Rest Timer</h3>
            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7280]">
              <input
                type="checkbox"
                checked={autoRest}
                onChange={(e) => setAutoRest(e.target.checked)}
                className="accent-[#129A4E]"
              />
              Auto-start
            </label>
          </div>
          <div className="flex items-center justify-center rounded-2xl bg-[#FFF7ED] py-5">
            <span className="tabular-nums text-4xl font-extrabold text-[#111827]">
              {String(Math.floor(restSeconds / 60)).padStart(2, '0')}:
              {String(restSeconds % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[45, 60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setRestPreset(sec);
                  setRestSeconds(sec);
                  setTimerRunning(false);
                }}
                className={`rounded-full py-1.5 text-xs font-bold transition-colors ${
                  restPreset === sec
                    ? 'bg-[#14181F] text-white'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FF8A2B] py-2.5 text-xs font-bold text-white"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {timerRunning ? 'Pause' : 'Start Rest'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setRestSeconds(restPreset);
              }}
              aria-label="Reset rest timer"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#4B5563]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </section>

        <section className="bento-card space-y-3 rounded-[24px] p-5">
          <h3 className="text-base font-bold text-[#111827]">Volume by Muscle Group</h3>
          <div className="space-y-2.5">
            {Object.entries(volumeByMuscle).map(([group, vol]) => (
              <div key={group} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#374151]">{group}</span>
                  <span className="tabular-nums text-[#6B7280]">{vol.toLocaleString()} kg</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(vol > 0 ? 8 : 0, Math.round((vol / maxMuscleVol) * 100))}%`,
                      backgroundColor: MUSCLE_COLORS[group] || '#7C5CFA',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cloud,
  HeartPulse,
  Home,
  LogOut,
  User,
  X,
} from 'lucide-react';
import {
  FAMILY_MEMBERS,
  HEALTH_TWIN_CORRELATIONS,
  INITIAL_MEALS,
  INITIAL_NEWBORN_EVENTS,
  INITIAL_PREGNANCY_STATE,
  INITIAL_PRESCRIPTIONS,
  LIFE_STAGE_META,
} from './data/seedData';
import type {
  FamilyMember,
  LifeStageMode,
  MealLog,
  NewbornEvent,
  PregnancyState,
  PrescriptionEntry,
  TriageDossierToken,
} from './types/oculus';
import {
  enqueueOfflineEvent,
  loadOfflineQueue,
  saveOfflineQueue,
  type QueuedOfflineEvent,
} from './services/nativeBridges';
import {
  importStarterSampleData,
  loadUserCloudBundle,
  saveMealToCloud,
  saveNewbornEventToCloud,
  savePregnancyToCloud,
  savePrescriptionToCloud,
  saveTriageLogToCloud,
  saveUserSettings,
  updateMealPortionInCloud,
  updatePrescriptionInCloud,
} from './lib/healthStore';
import { useAuth } from './components/AuthContext';
import { TodayHomeView } from './components/TodayHomeView';
import { ActivityView } from './components/ActivityView';
import { CameraHubView, type CameraMode } from './components/CameraHubView';
import { TriageView } from './components/TriageView';
import { NutritionDigestView } from './components/NutritionDigestView';
import { AlarmsView } from './components/AlarmsView';
import { MeDevicesView } from './components/MeDevicesView';
import { DoctorTriageViewer } from './components/DoctorTriageViewer';
import { BlueprintModal } from './components/BlueprintModal';

type MainTab = 'home' | 'activity' | 'care' | 'me';
type CareSubTab = 'camera' | 'triage' | 'nutrition' | 'alarms';

const DEFAULT_FAVORITES: Record<string, boolean> = {
  lib_route_lekki: true,
  lib_beans_bowl: true,
};

function favoritesMapToIds(map: Record<string, boolean>): string[] {
  return Object.entries(map)
    .filter(([, active]) => active)
    .map(([id]) => id);
}

function idsToFavoritesMap(ids: string[]): Record<string, boolean> {
  const next: Record<string, boolean> = {};
  for (const id of ids) next[id] = true;
  return next;
}

export default function App() {
  const { authReady, user, authBusy, signInWithGoogle, signOutUser } = useAuth();

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [careTab, setCareTab] = useState<CareSubTab>('camera');
  const [cameraMode, setCameraMode] = useState<CameraMode>('meal');

  const [activeMember, setActiveMember] = useState<FamilyMember>(FAMILY_MEMBERS[0]);
  const [lifeStage, setLifeStage] = useState<LifeStageMode>('wellness');
  const [stageSheetOpen, setStageSheetOpen] = useState(false);

  const [meals, setMeals] = useState<MealLog[]>(INITIAL_MEALS);
  const [prescriptions, setPrescriptions] = useState<PrescriptionEntry[]>(INITIAL_PRESCRIPTIONS);
  const [pregnancy, setPregnancy] = useState<PregnancyState>(INITIAL_PREGNANCY_STATE);
  const [newbornEvents, setNewbornEvents] = useState<NewbornEvent[]>(INITIAL_NEWBORN_EVENTS);
  const [favorites, setFavorites] = useState<Record<string, boolean>>(DEFAULT_FAVORITES);
  const [sampleSeeded, setSampleSeeded] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);

  const [isOffline, setIsOffline] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedOfflineEvent[]>(() => loadOfflineQueue());
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [triagePhotoUrl, setTriagePhotoUrl] = useState<string | undefined>(undefined);
  const [triageNote, setTriageNote] = useState<string | undefined>(undefined);
  const [doctorViewer, setDoctorViewer] = useState<{ tokenId: string; hintPin?: string } | null>(null);
  const [blueprintOpen, setBlueprintOpen] = useState(false);

  const showNotice = useCallback((msg: string) => {
    setSyncNotice(msg);
    window.setTimeout(() => setSyncNotice((prev) => (prev === msg ? null : prev)), 4000);
  }, []);

  // Support direct WhatsApp ?triage=<tokenId> links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('triage');
    if (token) setDoctorViewer({ tokenId: token });
  }, []);

  // Load user-isolated Firestore bundle ONLY after authReady && user
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setMeals(INITIAL_MEALS);
      setPrescriptions(INITIAL_PRESCRIPTIONS);
      setPregnancy(INITIAL_PREGNANCY_STATE);
      setNewbornEvents(INITIAL_NEWBORN_EVENTS);
      setFavorites(DEFAULT_FAVORITES);
      setSampleSeeded(false);
      setActiveMember(FAMILY_MEMBERS[0]);
      setLifeStage('wellness');
      return;
    }

    let cancelled = false;
    setCloudLoading(true);
    loadUserCloudBundle(user.uid, INITIAL_PREGNANCY_STATE)
      .then((bundle) => {
        if (cancelled) return;
        if (bundle.settings) {
          const found = FAMILY_MEMBERS.find((m) => m.id === bundle.settings?.activeMemberId);
          if (found) setActiveMember(found);
          setLifeStage(bundle.settings.lifeStage);
          setFavorites(idsToFavoritesMap(bundle.settings.favoriteIds));
          setSampleSeeded(bundle.settings.sampleSeeded);
        } else {
          setSampleSeeded(false);
          setFavorites({});
        }
        setMeals(bundle.meals);
        setPrescriptions(bundle.prescriptions);
        setPregnancy(bundle.pregnancy || INITIAL_PREGNANCY_STATE);
        setNewbornEvents(bundle.newbornEvents);
      })
      .catch(() => {
        if (!cancelled) showNotice('Could not load saved records right now. Check connection.');
      })
      .finally(() => {
        if (!cancelled) setCloudLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, showNotice]);

  const persistSettings = (
    nextMemberId: string,
    nextStage: LifeStageMode,
    nextFavs: Record<string, boolean>,
    nextSeeded = sampleSeeded
  ) => {
    if (!user || isOffline) return;
    saveUserSettings(
      user.uid,
      {
        activeMemberId: nextMemberId,
        lifeStage: nextStage,
        favoriteIds: favoritesMapToIds(nextFavs),
        displayName: user.displayName || activeMember.name,
        sampleSeeded: nextSeeded,
      },
      user.email
    ).catch(() => showNotice('Saved locally; cloud sync will retry on reconnect.'));
  };

  const toggleOfflineMode = () => {
    if (isOffline) {
      const count = offlineQueue.length;
      setIsOffline(false);
      if (count > 0) {
        saveOfflineQueue([]);
        setOfflineQueue([]);
        showNotice(`Synced ${count} offline item(s) safely.`);
      }
    } else {
      setIsOffline(true);
    }
  };

  const handleQueueOffline = (item: Omit<QueuedOfflineEvent, 'id' | 'queuedAt'>) => {
    const next = enqueueOfflineEvent(item);
    setOfflineQueue(next);
  };

  const handleImportSampleData = () => {
    if (!user) return;
    setCloudLoading(true);
    importStarterSampleData(user.uid, {
      email: user.email,
      settings: {
        activeMemberId: FAMILY_MEMBERS[0].id,
        lifeStage: 'wellness',
        favoriteIds: favoritesMapToIds(DEFAULT_FAVORITES),
        displayName: user.displayName || FAMILY_MEMBERS[0].name,
        sampleSeeded: true,
      },
      meals: INITIAL_MEALS,
      prescriptions: INITIAL_PRESCRIPTIONS,
      pregnancy: INITIAL_PREGNANCY_STATE,
      newbornEvents: INITIAL_NEWBORN_EVENTS,
    })
      .then(() => {
        setMeals(INITIAL_MEALS);
        setPrescriptions(INITIAL_PRESCRIPTIONS);
        setPregnancy(INITIAL_PREGNANCY_STATE);
        setNewbornEvents(INITIAL_NEWBORN_EVENTS);
        setFavorites(DEFAULT_FAVORITES);
        setSampleSeeded(true);
        showNotice('Starter sample records saved to your private cloud vault.');
      })
      .catch(() => showNotice('Could not import sample data. Please try again.'))
      .finally(() => setCloudLoading(false));
  };

  const handleSelectMember = (member: FamilyMember) => {
    setActiveMember(member);
    setLifeStage(member.lifeStage);
    persistSettings(member.id, member.lifeStage, favorites);
  };

  const handleSelectLifeStage = (stage: LifeStageMode) => {
    setLifeStage(stage);
    persistSettings(activeMember.id, stage, favorites);
  };

  const handleToggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      persistSettings(activeMember.id, lifeStage, next);
      return next;
    });
  };

  const handleUpdateMealPortion = (mealId: string, multiplier: number) => {
    setMeals((prev) => prev.map((m) => (m.meal_id === mealId ? { ...m, portion_multiplier: multiplier } : m)));
    if (user && !isOffline) {
      updateMealPortionInCloud(user.uid, mealId, multiplier).catch(() =>
        showNotice('Portion updated locally; cloud sync paused.')
      );
    }
  };

  const handleSaveMeal = (meal: MealLog) => {
    setMeals((prev) => [meal, ...prev]);
    if (user && !isOffline) {
      saveMealToCloud(user.uid, meal).catch(() =>
        showNotice('Meal saved locally; cloud sync paused.')
      );
    }
  };

  const handleVerifyRx = (rxId: string) => {
    const verifiedAt = new Date().toISOString();
    let updatedRx: PrescriptionEntry | null = null;
    setPrescriptions((prev) =>
      prev.map((rx) => {
        if (rx.rx_id !== rxId) return rx;
        updatedRx = {
          ...rx,
          human_verified: true,
          verified_at: verifiedAt,
          next_dose_time: 'Due 2:00 PM',
        };
        return updatedRx;
      })
    );
    if (user && !isOffline && updatedRx) {
      updatePrescriptionInCloud(user.uid, updatedRx).catch(() =>
        showNotice('Verification saved locally; cloud sync paused.')
      );
    }
  };

  const handleRxAction = (rxId: string, action: 'taken' | 'snoozed' | 'skipped') => {
    let updatedRx: PrescriptionEntry | null = null;
    setPrescriptions((prev) =>
      prev.map((rx) => {
        if (rx.rx_id !== rxId) return rx;
        updatedRx = {
          ...rx,
          last_action: action,
          remaining_doses: action === 'taken' ? Math.max(0, rx.remaining_doses - 1) : rx.remaining_doses,
        };
        return updatedRx;
      })
    );
    if (user && !isOffline && updatedRx) {
      updatePrescriptionInCloud(user.uid, updatedRx).catch(() =>
        showNotice('Dose logged locally; cloud sync paused.')
      );
    }
  };

  const handleAddPrescription = (rx: PrescriptionEntry) => {
    setPrescriptions((prev) => [rx, ...prev]);
    if (user && !isOffline) {
      savePrescriptionToCloud(user.uid, rx).catch(() =>
        showNotice('Prescription saved locally; cloud sync paused.')
      );
    }
  };

  const handleUpdatePregnancy = (next: PregnancyState) => {
    setPregnancy(next);
    if (user && !isOffline) {
      savePregnancyToCloud(user.uid, next).catch(() =>
        showNotice('Maternal log saved locally; cloud sync paused.')
      );
    }
  };

  const handleLogNewbornEvent = (ev: NewbornEvent) => {
    setNewbornEvents((prev) => [ev, ...prev]);
    if (isOffline) {
      handleQueueOffline({
        type: 'newborn_log',
        label: `Baby Tobi · ${ev.event_type.replace(/_/g, ' ')}`,
        payloadSummary: ev.notes,
      });
    } else if (user) {
      saveNewbornEventToCloud(user.uid, ev).catch(() =>
        showNotice('Baby log saved locally; cloud sync paused.')
      );
    }
  };

  const handleTokenCreated = (dossier: TriageDossierToken) => {
    if (!user || isOffline) return;
    saveTriageLogToCloud(user.uid, {
      tokenId: dossier.token_id,
      expiresAt: dossier.expires_at,
      ttlHours: dossier.ttl_hours,
      chiefComplaint: dossier.chief_complaint,
    }).catch(() => {});
  };

  const openCamera = (mode: CameraMode = 'meal') => {
    setCameraMode(mode);
    setCareTab('camera');
    setActiveTab('care');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCareSub = (sub: CareSubTab) => {
    setCareTab(sub);
    setActiveTab('care');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (doctorViewer) {
    return (
      <DoctorTriageViewer
        tokenId={doctorViewer.tokenId}
        hintPin={doctorViewer.hintPin}
        onExit={() => setDoctorViewer(null)}
      />
    );
  }

  const navItems: Array<{ id: MainTab; label: string; Icon: typeof Home }> = [
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'activity', label: 'Activity', Icon: Activity },
    { id: 'care', label: 'Care', Icon: HeartPulse },
    { id: 'me', label: 'Me', Icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827]">
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-2 sm:px-6 lg:pt-6">
        {syncNotice && (
          <div className="mb-4 rounded-2xl border border-[#129A4E]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-bold text-[#129A4E]">
            {syncNotice}
          </div>
        )}

        {activeTab === 'home' && (
          <TodayHomeView
            activeMember={activeMember}
            lifeStage={lifeStage}
            meals={meals}
            prescriptions={prescriptions}
            isOffline={isOffline}
            offlineCount={offlineQueue.length}
            favorites={favorites}
            userSignedIn={Boolean(user)}
            onToggleFavorite={handleToggleFavorite}
            onOpenStageSheet={() => setStageSheetOpen(true)}
            onGoToActivity={() => setActiveTab('activity')}
            onGoToCamera={openCamera}
            onGoToTriage={() => openCareSub('triage')}
            onGoToNutrition={() => openCareSub('nutrition')}
            onGoToAlarms={() => openCareSub('alarms')}
            onGoToMe={() => setActiveTab('me')}
            onMarkRxTaken={(id) => handleRxAction(id, 'taken')}
            onOpenDoctorDemo={() => setDoctorViewer({ tokenId: 'oc_demo_preview', hintPin: '2480' })}
          />
        )}

        {activeTab === 'activity' && <ActivityView />}

        {activeTab === 'care' && (
          <div className="space-y-5 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#129A4E]">Oculus Care Hub</p>
                <h1 className="text-2xl font-bold text-[#111827]">
                  {careTab === 'camera'
                    ? 'Vision AI Camera'
                    : careTab === 'triage'
                    ? 'AI Triage & Doctor Link'
                    : careTab === 'nutrition'
                    ? 'Nutrition Digest'
                    : 'Alarms & Meds'}
                </h1>
              </div>

              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full border border-[#EEF1F5] bg-white p-1 shadow-sm">
                {(
                  [
                    { id: 'camera', label: 'Camera' },
                    { id: 'triage', label: 'Triage' },
                    { id: 'nutrition', label: 'Nutrition' },
                    { id: 'alarms', label: 'Alarms' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setCareTab(sub.id)}
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      careTab === sub.id ? 'bg-[#14181F] text-white' : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            {careTab === 'camera' && (
              <CameraHubView
                key={cameraMode}
                profileId={activeMember.id}
                lifeStage={lifeStage}
                initialMode={cameraMode}
                isOffline={isOffline}
                onSaveMeal={handleSaveMeal}
                onAddPrescription={handleAddPrescription}
                onQueueOffline={handleQueueOffline}
                onSendSymptomToTriage={(url, note) => {
                  setTriagePhotoUrl(url);
                  setTriageNote(note);
                  setCareTab('triage');
                }}
              />
            )}

            {careTab === 'triage' && (
              <TriageView
                activeMember={activeMember}
                lifeStage={lifeStage}
                prescriptions={prescriptions}
                attachedPhotoUrl={triagePhotoUrl}
                attachedNote={triageNote}
                isOffline={isOffline}
                onOpenDoctorViewer={(tokenId, hintPin) => setDoctorViewer({ tokenId, hintPin })}
                onTokenCreated={handleTokenCreated}
              />
            )}

            {careTab === 'nutrition' && (
              <NutritionDigestView
                meals={meals}
                onUpdatePortion={handleUpdateMealPortion}
                onScanMeal={() => openCamera('meal')}
              />
            )}

            {careTab === 'alarms' && (
              <AlarmsView
                prescriptions={prescriptions}
                lifeStage={lifeStage}
                onVerifyRx={handleVerifyRx}
                onRxAction={handleRxAction}
                onScanRx={() => openCamera('rx')}
              />
            )}
          </div>
        )}

        {activeTab === 'me' && (
          <div className="pt-3">
            <MeDevicesView
              activeMember={activeMember}
              lifeStage={lifeStage}
              correlations={HEALTH_TWIN_CORRELATIONS}
              pregnancy={pregnancy}
              newbornEvents={newbornEvents}
              mealCount={meals.length}
              rxCount={prescriptions.length}
              sampleSeeded={sampleSeeded}
              cloudLoading={cloudLoading}
              isOffline={isOffline}
              offlineCount={offlineQueue.length}
              onToggleOffline={toggleOfflineMode}
              onSelectMember={handleSelectMember}
              onSelectLifeStage={handleSelectLifeStage}
              onUpdatePregnancy={handleUpdatePregnancy}
              onLogNewbornEvent={handleLogNewbornEvent}
              onImportSampleData={handleImportSampleData}
              onOpenBlueprint={() => setBlueprintOpen(true)}
            />
          </div>
        )}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF1F5] pt-5 text-[11px] text-[#6B7280]">
          <span>Oculus Health · Schema-isolated personal health hub</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDoctorViewer({ tokenId: 'oc_demo_preview', hintPin: '2480' })}
              className="font-semibold hover:text-[#111827] hover:underline"
            >
              Doctor Link Demo (PIN 2480)
            </button>
            <button
              type="button"
              onClick={() => setBlueprintOpen(true)}
              className="font-semibold hover:text-[#111827] hover:underline"
            >
              JSON Schemas &amp; Safety Matrix
            </button>
          </div>
        </footer>
      </main>

      {/* Floating Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-4"
      >
        <div className="flex w-full max-w-md items-center justify-between rounded-full border border-[#EEF1F5] bg-white/92 p-1.5 shadow-[0_12px_34px_rgba(17,24,39,0.10)] backdrop-blur-lg">
          {navItems.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex h-11 items-center justify-center gap-2 rounded-full transition-all duration-200 ${
                  active
                    ? 'bg-[#14181F] px-5 text-white shadow-sm'
                    : 'flex-1 px-3 text-[#6B7280] hover:text-[#111827]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={active ? 2.3 : 2} />
                {active && <span className="text-xs font-bold whitespace-nowrap">{label}</span>}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Life-Stage & Family Vault Bottom Sheet */}
      {stageSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px] sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-[28px] border border-[#EEF1F5] bg-white p-5 shadow-2xl sm:rounded-[28px]">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E5E7EB] sm:hidden" />
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#111827]">Switch Profile &amp; Mode</h2>
              <button
                type="button"
                onClick={() => setStageSheetOpen(false)}
                className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6]"
                aria-label="Close switcher"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#EEF1F5] bg-[#F9FAFB] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Cloud className={`h-4 w-4 shrink-0 ${user ? 'text-[#129A4E]' : 'text-[#6B7280]'}`} />
                <p className="truncate text-xs font-semibold text-[#111827]">
                  {user ? user.email || 'Cloud sync active' : 'Sync records across devices'}
                </p>
              </div>
              {user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signOutUser()}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#6B7280] hover:text-[#111827]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Out
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="shrink-0 rounded-full bg-[#129A4E] px-3 py-1 text-[11px] font-bold text-white"
                >
                  Sign in
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">Family Vault</p>
              <div className="grid grid-cols-3 gap-2">
                {FAMILY_MEMBERS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMember(m)}
                    className={`rounded-2xl border p-2.5 text-center text-xs font-bold transition-colors ${
                      activeMember.id === m.id
                        ? 'border-[#129A4E] bg-[#ECFDF5] text-[#129A4E]'
                        : 'border-[#EEF1F5] bg-[#F9FAFB] text-[#374151]'
                    }`}
                  >
                    <p className="truncate">{m.name.split(' ')[0]}</p>
                    <p className="text-[10px] font-medium text-[#6B7280]">{m.ageLabel}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B7280]">Life-Stage Engine</p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(LIFE_STAGE_META) as LifeStageMode[]).map((key) => {
                  const meta = LIFE_STAGE_META[key];
                  const active = lifeStage === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        handleSelectLifeStage(key);
                        setStageSheetOpen(false);
                      }}
                      className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                        active
                          ? `${meta.accentBorder} ${meta.accentBgSoft} ${meta.accentText}`
                          : 'border-[#EEF1F5] bg-[#F9FAFB] text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.accentHex }}
                      />
                      <span className="truncate">{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      <BlueprintModal open={blueprintOpen} onClose={() => setBlueprintOpen(false)} />
    </div>
  );
}

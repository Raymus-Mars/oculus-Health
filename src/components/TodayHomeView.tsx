import {
  Baby,
  Bell,
  Calendar,
  Camera,
  ChevronRight,
  Clock,
  Footprints,
  Heart,
  Mic,
  Pill,
  Plus,
  ScanLine,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  WifiOff,
} from 'lucide-react';
import {
  ASSET_PATHS,
  LIFE_STAGE_META,
  SAVED_LIBRARY_ITEMS,
} from '../data/seedData';
import type {
  FamilyMember,
  LifeStageMode,
  MealLog,
  PrescriptionEntry,
} from '../types/oculus';
import {
  BentoWatermark,
  ConcentricTripleRings,
  MetricWatermark,
  NudgePlateIllustration,
} from './SunlitGraphics';

interface TodayHomeViewProps {
  activeMember: FamilyMember;
  lifeStage: LifeStageMode;
  meals: MealLog[];
  prescriptions: PrescriptionEntry[];
  isOffline: boolean;
  offlineCount: number;
  favorites: Record<string, boolean>;
  userSignedIn: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenStageSheet: () => void;
  onGoToActivity: () => void;
  onGoToCamera: (mode?: 'meal' | 'rx' | 'lab' | 'symptom') => void;
  onGoToTriage: () => void;
  onGoToNutrition: () => void;
  onGoToAlarms: () => void;
  onGoToMe: () => void;
  onMarkRxTaken: (rxId: string) => void;
  onOpenDoctorDemo: () => void;
}

export function TodayHomeView({
  activeMember,
  lifeStage,
  meals,
  prescriptions,
  isOffline,
  offlineCount,
  favorites,
  userSignedIn,
  onToggleFavorite,
  onOpenStageSheet,
  onGoToActivity,
  onGoToCamera,
  onGoToTriage,
  onGoToNutrition,
  onGoToAlarms,
  onGoToMe,
  onMarkRxTaken,
  onOpenDoctorDemo,
}: TodayHomeViewProps) {
  const stageMeta = LIFE_STAGE_META[lifeStage];
  const unverifiedCount = prescriptions.filter((p) => !p.human_verified).length;
  const dueMed = prescriptions.find((p) => p.rx_id === 'rx_amox_01') || prescriptions[0];
  const latestMeal = meals[0];

  const isPregnancy = lifeStage === 'pregnancy';
  const isNewborn = lifeStage === 'postpartum';
  const headerWashClass =
    isPregnancy || isNewborn
      ? 'wash-bloom'
      : lifeStage === 'athletic'
      ? 'wash-athletic'
      : 'wash-apricot';

  // Band 2 Rings adapt cleanly to active Life Stage
  const ringsConfig: Parameters<typeof ConcentricTripleRings>[0]['rings'] = isPregnancy
    ? [
        { value: 7, goal: 10, color: '#EC5B8A', trackColor: '#FCE7F3', icon: 'kick' },
        { value: 2.1, goal: 3.0, color: '#84CC16', trackColor: '#ECFCCB', icon: 'water' },
        { value: 460, goal: 600, color: '#38BDF8', trackColor: '#E0F2FE', icon: 'food' },
      ]
    : isNewborn
    ? [
        { value: 6, goal: 8, color: '#EC5B8A', trackColor: '#FCE7F3', icon: 'baby' },
        { value: 5, goal: 6, color: '#84CC16', trackColor: '#ECFCCB', icon: 'water' },
        { value: 14.5, goal: 16, color: '#38BDF8', trackColor: '#E0F2FE', icon: 'moon' },
      ]
    : [
        { value: 4120, goal: 8000, color: '#FF8A2B', trackColor: '#FFEDD5', icon: 'steps' },
        { value: 62, goal: 100, color: '#84CC16', trackColor: '#ECFCCB', icon: 'food' },
        { value: 18, goal: 30, color: '#38BDF8', trackColor: '#E0F2FE', icon: 'active' },
      ];

  const ringLegend = isPregnancy
    ? [
        { color: '#EC5B8A', label: 'Fetal kicks', val: '7', goal: '/ 10 kicks' },
        { color: '#84CC16', label: 'Hydration', val: '2.1', goal: '/ 3.0 L' },
        { color: '#38BDF8', label: 'Folate', val: '460', goal: '/ 600 mcg' },
      ]
    : isNewborn
    ? [
        { color: '#EC5B8A', label: 'Feeds', val: '6', goal: '/ 8 today' },
        { color: '#84CC16', label: 'Wet diapers', val: '5', goal: '/ 6 goal' },
        { color: '#38BDF8', label: 'Baby sleep', val: '14.5', goal: '/ 16 hrs' },
      ]
    : [
        { color: '#FF8A2B', label: 'Movement', val: '4,120', goal: '/ 8,000 steps' },
        { color: '#84CC16', label: 'Nutrition', val: '62', goal: '/ 100 balance' },
        { color: '#38BDF8', label: 'Active time', val: '18', goal: '/ 30 min' },
      ];

  // Band 4 Vibrant Bento Cards dynamically morph per Life Stage
  const bentoCards = isPregnancy
    ? {
        primary: {
          title: 'Kick & Bump',
          subtitle: 'Week 28 · 7/10 kicks today',
          bg: 'bg-[#EC5B8A]',
          Icon: Heart,
          watermark: 'heart_bump' as const,
          onClick: onGoToMe,
        },
        topRight: {
          title: 'OB Triage Link',
          subtitle: 'BP watch & WhatsApp',
          bg: 'bg-[#FF8A2B]',
          Icon: Stethoscope,
          watermark: 'stethoscope' as const,
          onClick: onGoToTriage,
        },
        bottomRight: {
          title: 'Safe-Rx & Diet',
          subtitle: 'Folate, iron & checks',
          bg: 'bg-[#7C5CFA]',
          Icon: ShieldCheck,
          watermark: 'shield_rx' as const,
          onClick: () => onGoToCamera('rx'),
        },
      }
    : isNewborn
    ? {
        primary: {
          title: 'Feed & Diaper',
          subtitle: 'Baby Tobi · L/R timer & logs',
          bg: 'bg-[#EC5B8A]',
          Icon: Baby,
          watermark: 'baby_bottle' as const,
          onClick: onGoToMe,
        },
        topRight: {
          title: 'Fever Check',
          subtitle: '< 3m alert rules active',
          bg: 'bg-[#EF4444]',
          Icon: Thermometer,
          watermark: 'thermometer' as const,
          onClick: onGoToMe,
        },
        bottomRight: {
          title: 'Growth & Shots',
          subtitle: '58th WHO pct · 8d alarm',
          bg: 'bg-[#7C5CFA]',
          Icon: ShieldCheck,
          watermark: 'chart' as const,
          onClick: onGoToMe,
        },
      }
    : {
        primary: {
          title: 'Triage',
          subtitle: 'Voice, photo & doctor link',
          bg: 'bg-[#129A4E]',
          Icon: Stethoscope,
          watermark: 'stethoscope' as const,
          onClick: onGoToTriage,
        },
        topRight: {
          title: 'Activity',
          subtitle: 'GPS runs & Strava splits',
          bg: 'bg-[#FF8A2B]',
          Icon: Footprints,
          watermark: 'route' as const,
          onClick: onGoToActivity,
        },
        bottomRight: {
          title: 'Vision AI',
          subtitle: 'Meals, Rx & lab reports',
          bg: 'bg-[#7C5CFA]',
          Icon: ScanLine,
          watermark: 'viewfinder' as const,
          onClick: () => onGoToCamera('meal'),
        },
      };

  const toggleFav = (id: string) => {
    onToggleFavorite(id);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Top sunlit radial wash zone housing Bands 1 & 2 */}
      <section className={`${headerWashClass} -mx-4 px-4 pt-5 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-[28px] lg:border lg:border-[#EEF1F5] lg:px-7`}>
        {/* Band 1: Personal Greeting & Context Header */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenStageSheet}
            className="flex min-w-0 items-center gap-3 text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#129A4E] rounded-full"
          >
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#FFF2E2] shadow-sm">
              {activeMember.avatarUrl ? (
                <img
                  src={activeMember.avatarUrl}
                  alt={activeMember.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#FCE7F3] text-sm font-bold text-[#C83769]">
                  {activeMember.initials}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#6B7280]">
                {userSignedIn ? 'Cloud synced' : 'Good morning'}
              </p>
              <p className="truncate text-lg font-bold leading-tight text-[#111827]">
                {activeMember.name}
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-2">
            {isOffline && (
              <span className="hidden items-center gap-1 rounded-full border border-[#F5A623]/40 bg-[#FFF7ED] px-2.5 py-1.5 text-[11px] font-semibold text-[#C2410C] sm:inline-flex">
                <WifiOff className="h-3 w-3" /> {offlineCount} queued
              </span>
            )}
            <button
              type="button"
              onClick={onOpenStageSheet}
              className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#EEF1F5] bg-white px-3.5 text-xs font-semibold text-[#111827] shadow-[0_4px_14px_rgba(17,24,39,0.05)] transition-colors hover:bg-[#F9FAFB]"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: stageMeta.accentHex }}
              />
              {isNewborn ? 'Baby · 9w' : `Mode: ${stageMeta.shortLabel}`}
            </button>
            <button
              type="button"
              onClick={onGoToAlarms}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#EEF1F5] bg-white text-[#111827] shadow-[0_4px_14px_rgba(17,24,39,0.05)] transition-colors hover:bg-[#F9FAFB]"
              aria-label="Medication alarms and notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              {unverifiedCount > 0 && (
                <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#FF8A2B] ring-2 ring-white" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onGoToCamera('meal')}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EEF1F5] bg-white text-[#111827] shadow-[0_4px_14px_rgba(17,24,39,0.05)] transition-colors hover:bg-[#F9FAFB]"
              aria-label="Quick log meal or prescription"
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          </div>
        </header>

        {/* Band 2: Concentric Triple Daily Rings Hero */}
        <div className="mt-7 flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-10">
          <ConcentricTripleRings rings={ringsConfig} size={136} />

          <div className="grid w-full flex-1 grid-cols-1 gap-3.5 sm:max-w-md">
            {ringLegend.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm font-medium text-[#4B5563]">{item.label}</span>
                </div>
                <div className="tabular-nums text-right">
                  <span className="text-lg font-bold text-[#111827]">{item.val}</span>{' '}
                  <span className="text-xs font-medium text-[#6B7280]">{item.goal}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden lg:block lg:max-w-[210px] lg:border-l lg:border-[#E5E7EB]/80 lg:pl-6">
            <p className="text-xs font-semibold text-[#6B7280]">Today&apos;s pace</p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-[#111827]">
              {isPregnancy
                ? 'Week 28 · Folate & hydration trending well.'
                : isNewborn
                ? 'Baby Tobi is hydrated & tracking the 58th percentile.'
                : 'Resting HR steady at 52 bpm · Ready for a light tempo.'}
            </p>
          </div>
        </div>
      </section>

      {/* Band 3: 4-Square Quick-Action Icon Strip */}
      <section aria-label="Quick actions" className="grid grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Snap Meal', icon: Camera, color: '#129A4E', bg: '#ECFDF5', onClick: () => onGoToCamera('meal') },
          { label: 'Scan Rx', icon: Pill, color: '#2563EB', bg: '#EFF6FF', onClick: () => onGoToCamera('rx') },
          { label: 'Triage', icon: Mic, color: '#FF8A2B', bg: '#FFF7ED', onClick: onGoToTriage },
          { label: 'Log Run', icon: Footprints, color: '#7C5CFA', bg: '#F5F3FF', onClick: onGoToActivity },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={tile.onClick}
              className="group flex flex-col items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#129A4E] rounded-2xl py-1"
            >
              <span
                className="bento-card bento-card-hover flex h-14 w-14 items-center justify-center rounded-[18px] sm:h-16 sm:w-16"
                style={{ backgroundColor: '#FFFFFF' }}
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: tile.bg }}
                >
                  <Icon className="h-5 w-5" style={{ color: tile.color }} strokeWidth={2.1} />
                </span>
              </span>
              <span className="text-xs font-semibold text-[#374151] whitespace-nowrap">{tile.label}</span>
            </button>
          );
        })}
      </section>

      {/* Band 4: Signature Asymmetric Vibrant Bento Grid */}
      <section aria-label="Core actions" className="grid grid-cols-2 gap-3.5 sm:gap-4">
        {/* Left Tall Card (spans 2 rows) */}
        <button
          type="button"
          onClick={bentoCards.primary.onClick}
          className={`${bentoCards.primary.bg} bento-card-hover relative row-span-2 flex min-h-[212px] flex-col justify-between overflow-hidden rounded-[22px] p-5 text-left text-white shadow-[0_10px_28px_rgba(17,24,39,0.08)] sm:min-h-[244px] sm:p-6`}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
            <bentoCards.primary.Icon className="h-5 w-5 text-white" strokeWidth={2.2} />
          </span>
          <div className="relative z-10 mt-8">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {bentoCards.primary.title}
            </h2>
            <p className="mt-1 text-xs font-medium text-white/90 sm:text-sm">
              {bentoCards.primary.subtitle}
            </p>
          </div>
          <BentoWatermark variant={bentoCards.primary.watermark} />
        </button>

        {/* Right Top Compact Card */}
        <button
          type="button"
          onClick={bentoCards.topRight.onClick}
          className={`${bentoCards.topRight.bg} bento-card-hover relative flex min-h-[100px] flex-col justify-between overflow-hidden rounded-[22px] p-4 text-left text-white shadow-[0_10px_24px_rgba(17,24,39,0.07)] sm:min-h-[114px] sm:p-5`}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
            <bentoCards.topRight.Icon className="h-4.5 w-4.5 text-white" strokeWidth={2.2} />
          </span>
          <div className="relative z-10 mt-3">
            <h2 className="text-base font-bold leading-snug sm:text-lg">
              {bentoCards.topRight.title}
            </h2>
            <p className="text-[11px] font-medium text-white/90 sm:text-xs">
              {bentoCards.topRight.subtitle}
            </p>
          </div>
          <BentoWatermark variant={bentoCards.topRight.watermark} />
        </button>

        {/* Right Bottom Compact Card */}
        <button
          type="button"
          onClick={bentoCards.bottomRight.onClick}
          className={`${bentoCards.bottomRight.bg} bento-card-hover relative flex min-h-[100px] flex-col justify-between overflow-hidden rounded-[22px] p-4 text-left text-white shadow-[0_10px_24px_rgba(17,24,39,0.07)] sm:min-h-[114px] sm:p-5`}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
            <bentoCards.bottomRight.Icon className="h-4.5 w-4.5 text-white" strokeWidth={2.2} />
          </span>
          <div className="relative z-10 mt-3">
            <h2 className="text-base font-bold leading-snug sm:text-lg">
              {bentoCards.bottomRight.title}
            </h2>
            <p className="text-[11px] font-medium text-white/90 sm:text-xs">
              {bentoCards.bottomRight.subtitle}
            </p>
          </div>
          <BentoWatermark variant={bentoCards.bottomRight.watermark} />
        </button>
      </section>

      {/* Band 5: Contextual Nudge Banner Card */}
      <section className="bento-card flex items-center justify-between gap-4 rounded-[22px] p-4 sm:px-6 sm:py-4.5">
        <div className="space-y-1">
          <p className="text-sm leading-snug text-[#111827]">
            <span className="font-bold">Heads up:</span> Your 14-day meal log shows high carbs &amp; low protein.
          </p>
          <button
            type="button"
            onClick={onGoToNutrition}
            className="text-xs font-bold text-[#FF8A2B] hover:underline"
          >
            View nutrition digest
          </button>
        </div>
        <NudgePlateIllustration />
      </section>

      {/* Band 6: Horizontal Action Carousel — "Today's Alarms & Care" */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111827]">Today&apos;s Alarms &amp; Care</h2>
          <button
            type="button"
            onClick={onGoToAlarms}
            className="text-xs font-bold text-[#129A4E] hover:underline"
          >
            See all
          </button>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {/* Card 1: Prescription Alarm */}
          <article className="bento-card flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-[22px] p-3">
            <div className="relative h-28 w-full overflow-hidden rounded-[16px] bg-[#FFF7ED]">
              <img
                src={ASSET_PATHS.handwrittenRx}
                alt="Amoxicillin prescription note"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#D9680B] shadow-sm">
                {dueMed?.human_verified ? 'Due 2:00 PM' : 'Verify dose'}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-between pt-3">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111827]">
                  {dueMed?.drug_name || 'Amoxicillin'} {dueMed?.strength_value || '500'}
                  {dueMed?.dosage_unit || 'mg'}
                </h3>
                <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <Clock className="h-3.5 w-3.5 text-[#129A4E]" />
                  {dueMed?.human_verified ? 'After meal · Hard Alarm ON' : 'OCR draft · Human check req.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => (dueMed?.human_verified ? onMarkRxTaken(dueMed.rx_id) : onGoToAlarms())}
                className="mt-3.5 w-full rounded-full bg-[#129A4E] py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-92"
              >
                {dueMed?.human_verified
                  ? dueMed.last_action === 'taken'
                    ? 'Logged as taken'
                    : 'Mark taken'
                  : 'Review & arm alarm'}
              </button>
            </div>
          </article>

          {/* Card 2: Morning 5K Tempo */}
          <article className="bento-card flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-[22px] p-3">
            <div className="relative h-28 w-full overflow-hidden rounded-[16px] bg-[#ECFDF5]">
              <img
                src={ASSET_PATHS.routeLekki}
                alt="Lekki-Ikoyi Link Bridge sunrise run"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#129A4E] shadow-sm">
                Optimal window
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-between pt-3">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111827]">Morning 5K Tempo</h3>
                <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <Clock className="h-3.5 w-3.5 text-[#FF8A2B]" />
                  Lekki–Ikoyi Loop · 5:16 /km
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToActivity}
                className="mt-3.5 w-full rounded-full bg-[#129A4E] py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-92"
              >
                Start run
              </button>
            </div>
          </article>

          {/* Card 3: WhatsApp Doctor Triage Link */}
          <article className="bento-card flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-[22px] p-3">
            <div className="relative h-28 w-full overflow-hidden rounded-[16px] bg-[#F5F3FF]">
              <img
                src={ASSET_PATHS.skinRash}
                alt="Forearm rash triage preview"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#7C5CFA] shadow-sm">
                Active 48h
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-between pt-3">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#111827]">Dr. Ade Triage Link</h3>
                <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <Calendar className="h-3.5 w-3.5 text-[#7C5CFA]" />
                  Expires Sat 5:00 PM · PIN locked
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenDoctorDemo}
                className="mt-3.5 w-full rounded-full bg-[#129A4E] py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-92"
              >
                Send on WhatsApp
              </button>
            </div>
          </article>

          {/* Card 4: Logged Nigerian Plate */}
          <article className="bento-card flex w-[248px] shrink-0 snap-start flex-col overflow-hidden rounded-[22px] p-3">
            <div className="relative h-28 w-full overflow-hidden rounded-[16px] bg-[#FFF7ED]">
              <img
                src={latestMeal?.image_url || ASSET_PATHS.jollofMeal}
                alt="Smoky Jollof Rice and Efo Riro"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#129A4E] shadow-sm">
                Logged today
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-between pt-3">
              <div className="space-y-1.5">
                <h3 className="truncate text-sm font-bold text-[#111827]">
                  {latestMeal?.dish_name || 'Jollof, Dodo & Efo Riro'}
                </h3>
                <p className="flex items-center gap-1.5 text-xs text-[#6B7280]">
                  <Clock className="h-3.5 w-3.5 text-[#FF8A2B]" />
                  {latestMeal ? `${Math.round(latestMeal.macros.calories_kcal * latestMeal.portion_multiplier)} kcal · ${latestMeal.macros.protein_g} g P` : '910 kcal · 40.5 g P'}
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToNutrition}
                className="mt-3.5 w-full rounded-full bg-[#129A4E] py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-92"
              >
                Open nutrition
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Band 7: Horizontal Visual Carousel — "Saved Routes & Care Library" */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111827]">Saved Routes &amp; Care Library</h2>
          <button
            type="button"
            onClick={onGoToActivity}
            className="text-xs font-bold text-[#129A4E] hover:underline"
          >
            See all
          </button>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {SAVED_LIBRARY_ITEMS.map((item) => {
            const isFav = Boolean(favorites[item.id]);
            return (
              <article
                key={item.id}
                className="bento-card bento-card-hover flex w-[224px] shrink-0 snap-start flex-col overflow-hidden rounded-[22px]"
              >
                <div className="relative h-32 w-full overflow-hidden bg-[#F3F4F6]">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.target === 'activity') onGoToActivity();
                      else if (item.target === 'nutrition') onGoToNutrition();
                      else onGoToCamera('lab');
                    }}
                    className="h-full w-full block"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFav(item.id)}
                    aria-label={isFav ? `Remove ${item.title} from favorites` : `Favorite ${item.title}`}
                    className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition-transform active:scale-90"
                  >
                    <Heart
                      className={`h-4 w-4 ${isFav ? 'fill-[#EC5B8A] text-[#EC5B8A]' : 'text-[#6B7280]'}`}
                    />
                  </button>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] font-semibold text-[#6B7280]">{item.category}</p>
                  <h3 className="mt-0.5 truncate text-sm font-bold text-[#111827]">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-[#6B7280]">{item.subtitle}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Band 8: 2-Column Airy Vitals & Intelligence Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111827]">Vitals &amp; Intelligence</h2>
          <button
            type="button"
            onClick={onGoToMe}
            className="text-xs font-bold text-[#129A4E] hover:underline"
          >
            Devices
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {/* 1. Heart Rate */}
          <button
            type="button"
            onClick={onGoToActivity}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">Heart Rate</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                68 <span className="text-xs font-medium text-[#6B7280]">bpm</span>
              </p>
              <p className="text-[11px] text-[#6B7280]">Resting 52 bpm</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="ecg" />
            </div>
          </button>

          {/* 2. Weight / BMI */}
          <button
            type="button"
            onClick={onGoToMe}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">Weight / BMI</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                72.4 <span className="text-xs font-medium text-[#6B7280]">kg</span>
              </p>
              <p className="text-[11px] text-[#6B7280]">BMI 22.8 · Steady</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="weight_area" />
            </div>
          </button>

          {/* 3. Workouts List */}
          <button
            type="button"
            onClick={onGoToActivity}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 text-left"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold text-[#6B7280]">Workouts</p>
                <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                  4 <span className="text-xs font-medium text-[#6B7280]">this wk</span>
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-[#9CA3AF]" />
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="rounded-full bg-[#FF8A2B] px-3.5 py-1 text-xs font-bold text-white">
                Go
              </span>
              <MetricWatermark type="runner" />
            </div>
          </button>

          {/* 4. Sleep */}
          <button
            type="button"
            onClick={onGoToActivity}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">Sleep</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                7.3 <span className="text-xs font-medium text-[#6B7280]">hrs</span>
              </p>
              <p className="text-[11px] text-[#6B7280]">Quality 84 · Deep 1h32m</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="sleep_moon" />
            </div>
          </button>

          {/* 5. Blood Oxygen */}
          <button
            type="button"
            onClick={onGoToMe}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">Blood Oxygen</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                98 <span className="text-xs font-medium text-[#6B7280]">% SpO₂</span>
              </p>
              <p className="text-[11px] text-[#6B7280]">Nocturnal average</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="spo2_drop" />
            </div>
          </button>

          {/* 6. Stress & Recovery */}
          <button
            type="button"
            onClick={onGoToMe}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">Stress &amp; Recovery</p>
              <p className="mt-1 text-2xl font-extrabold text-[#111827]">Calm</p>
              <p className="text-[11px] text-[#6B7280]">Readiness 81%</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="stress_calm" />
            </div>
          </button>

          {/* 7. HRV Trend */}
          <button
            type="button"
            onClick={onGoToActivity}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">HRV Trend</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                64 <span className="text-xs font-medium text-[#6B7280]">ms</span>
              </p>
              <p className="text-[11px] text-[#6B7280]">+4 ms vs 7d avg</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="hrv_plus" />
            </div>
          </button>

          {/* 8. 14-Day Diet Ratio */}
          <button
            type="button"
            onClick={onGoToNutrition}
            className="bento-card bento-card-hover flex min-h-[152px] flex-col justify-between overflow-hidden rounded-[22px] p-4 pb-0 text-left"
          >
            <div>
              <p className="text-xs font-semibold text-[#6B7280]">14-Day Diet Ratio</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#111827]">
                62 <span className="text-xs font-medium text-[#6B7280]">/ 100</span>
              </p>
              <p className="text-[11px] text-[#D9680B] font-medium">High carb · Watch</p>
            </div>
            <div className="-mx-4 mt-2">
              <MetricWatermark type="diet_bars" />
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}

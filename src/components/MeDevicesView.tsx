import { useState } from 'react';
import {
  Bluetooth,
  BookOpen,
  Cloud,
  CloudOff,
  Download,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Watch,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { FAMILY_MEMBERS, LIFE_STAGE_META } from '../data/seedData';
import type {
  FamilyMember,
  HealthTwinCorrelation,
  LifeStageMode,
  NewbornEvent,
  PregnancyState,
} from '../types/oculus';
import { WEARABLE_BRIDGES } from '../services/nativeBridges';
import { FamilyStageView } from './FamilyStageView';
import { useAuth } from './AuthContext';

interface MeDevicesViewProps {
  activeMember: FamilyMember;
  lifeStage: LifeStageMode;
  correlations: HealthTwinCorrelation[];
  pregnancy: PregnancyState;
  newbornEvents: NewbornEvent[];
  mealCount: number;
  rxCount: number;
  sampleSeeded: boolean;
  cloudLoading: boolean;
  isOffline: boolean;
  offlineCount: number;
  onToggleOffline: () => void;
  onSelectMember: (m: FamilyMember) => void;
  onSelectLifeStage: (stage: LifeStageMode) => void;
  onUpdatePregnancy: (next: PregnancyState) => void;
  onLogNewbornEvent: (ev: NewbornEvent) => void;
  onImportSampleData: () => void;
  onOpenBlueprint: () => void;
}

export function MeDevicesView({
  activeMember,
  lifeStage,
  correlations,
  pregnancy,
  newbornEvents,
  mealCount,
  rxCount,
  sampleSeeded,
  cloudLoading,
  isOffline,
  offlineCount,
  onToggleOffline,
  onSelectMember,
  onSelectLifeStage,
  onUpdatePregnancy,
  onLogNewbornEvent,
  onImportSampleData,
  onOpenBlueprint,
}: MeDevicesViewProps) {
  const [subTab, setSubTab] = useState<'stages' | 'devices' | 'twin'>('stages');
  const { user, authBusy, authError, signInWithGoogle, signOutUser, clearAuthError } = useAuth();

  return (
    <div className="space-y-5">
      {/* Cloud Data Storage & Google Account Card */}
      <section className="bento-card rounded-[24px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Account'}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-full border border-[#EEF1F5] object-cover"
              />
            ) : (
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  user ? 'bg-[#ECFDF5] text-[#129A4E]' : 'bg-[#F5F3FF] text-[#7C5CFA]'
                }`}
              >
                {user ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#111827]">
                {user ? user.displayName || 'Oculus Cloud Account' : 'Save your health data to the cloud'}
              </h2>
              <p className="truncate text-xs text-[#6B7280]">
                {user
                  ? `${user.email || 'Signed in'} · ${
                      cloudLoading
                        ? 'Syncing records...'
                        : `${mealCount} meals · ${rxCount} Rx · ${newbornEvents.length} baby logs`
                    }`
                  : 'Sign in with Google to keep meals, prescriptions, maternal logs, and favorites private across devices.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user && !sampleSeeded && mealCount === 0 && rxCount === 0 && (
              <button
                type="button"
                disabled={cloudLoading}
                onClick={onImportSampleData}
                className="flex items-center gap-1.5 rounded-full border border-[#129A4E]/30 bg-[#ECFDF5] px-4 py-2 text-xs font-bold text-[#129A4E] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> Import sample data
              </button>
            )}
            {user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signOutUser()}
                className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signInWithGoogle()}
                className="rounded-full bg-[#129A4E] px-5 py-2 text-xs font-bold text-white shadow-sm transition-opacity hover:opacity-92 disabled:opacity-50"
              >
                {authBusy ? 'Signing in...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </div>
        {authError && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#DC2626]">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="font-bold underline">
              Dismiss
            </button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#7C5CFA]">Profile, Devices &amp; Family Vault</p>
          <h1 className="mt-0.5 text-2xl font-bold text-[#111827]">{activeMember.name}</h1>
        </div>
        <div className="flex items-center rounded-full border border-[#EEF1F5] bg-white p-1 shadow-sm">
          {(
            [
              { id: 'stages', label: 'Life Stages & Family' },
              { id: 'devices', label: 'Devices' },
              { id: 'twin', label: 'Health Twin' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                subTab === t.id ? 'bg-[#14181F] text-white' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'stages' && (
        <FamilyStageView
          activeMember={activeMember}
          lifeStage={lifeStage}
          isOffline={isOffline}
          pregnancy={pregnancy}
          newbornEvents={newbornEvents}
          onSelectMember={onSelectMember}
          onSelectLifeStage={onSelectLifeStage}
          onUpdatePregnancy={onUpdatePregnancy}
          onLogNewbornEvent={onLogNewbornEvent}
        />
      )}

      {subTab === 'devices' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {WEARABLE_BRIDGES.map((b) => (
              <article key={b.platform} className="bento-card flex flex-col justify-between gap-4 rounded-[22px] p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F5F3FF] text-[#7C5CFA]">
                      {b.platform.includes('BLE') ? <Bluetooth className="h-5 w-5" /> : <Watch className="h-5 w-5" />}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        b.connected ? 'bg-[#ECFDF5] text-[#129A4E]' : 'bg-[#F3F4F6] text-[#6B7280]'
                      }`}
                    >
                      {b.connected ? 'Connected' : 'Standby'}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-[#111827]">{b.platform}</h2>
                  <p className="text-xs text-[#6B7280]">{b.deviceLabel}</p>
                </div>
                <div className="border-t border-[#EEF1F5] pt-3 text-xs text-[#4B5563]">
                  <p>Last sync: {b.lastSyncedLabel}</p>
                  {b.connected && (
                    <p className="tabular-nums mt-0.5 font-medium text-[#111827]">
                      HR {b.heartRateBpm} bpm · HRV {b.hrvMs} ms · SpO₂ {b.spo2Pct}%
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>

          <section className="bento-card flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-5">
            <div className="flex items-center gap-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${isOffline ? 'bg-[#FFF7ED] text-[#D9680B]' : 'bg-[#ECFDF5] text-[#129A4E]'}`}>
                {isOffline ? <WifiOff className="h-5 w-5" /> : <Wifi className="h-5 w-5" />}
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Offline-First Sync Queue</h3>
                <p className="text-xs text-[#6B7280]">
                  {isOffline
                    ? `Offline simulation active · ${offlineCount} event(s) safely queued locally`
                    : 'Connected · Encrypted local queue ready for patchy 3G/4G networks'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleOffline}
              className="flex items-center gap-1.5 rounded-full bg-[#14181F] px-4 py-2 text-xs font-bold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {isOffline ? 'Reconnect & Sync' : 'Simulate Offline'}
            </button>
          </section>

          <section className="bento-card flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#129A4E]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Privacy Isolation &amp; Schemas</h3>
                <p className="text-xs text-[#6B7280]">
                  Inspect all 8 structured JSON contracts &amp; the Safety / Failure-Mode Matrix.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenBlueprint}
              className="flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold text-[#111827] hover:bg-[#F9FAFB]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#7C5CFA]" /> Open Contracts
            </button>
          </section>
        </div>
      )}

      {subTab === 'twin' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {correlations.map((item) => (
            <article key={item.id} className="bento-card space-y-2 rounded-[22px] p-5">
              <p className="text-[11px] font-bold text-[#7C5CFA]">
                {item.confidenceLabel} · {item.timeframe}
              </p>
              <h2 className="text-base font-bold text-[#111827]">{item.title}</h2>
              <p className="text-xs leading-relaxed text-[#4B5563]">{item.hypothesis}</p>
              <div className="rounded-xl bg-[#F5F3FF] p-3 text-xs text-[#4C1D95]">
                <span className="font-bold">Try this: </span>
                {item.actionableStep}
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="text-center text-[11px] text-[#6B7280]">
        Active profile: {activeMember.name} · Life stage: {LIFE_STAGE_META[lifeStage].label} · {FAMILY_MEMBERS.length} isolated family profiles
      </p>
    </div>
  );
}

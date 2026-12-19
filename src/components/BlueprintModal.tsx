import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { CONTRACT_SCHEMAS, SAFETY_FAILURE_MATRIX } from '../data/seedData';

interface BlueprintModalProps {
  open: boolean;
  onClose: () => void;
}

const SYSTEM_MAP = [
  'OCULUS ("Sunlight, Not Sterility") — Warm Daylight Bento Companion',
  '├── Home ("Today") Hub: Greeting & Mode Pill · Triple Rings · 4 Quick Tiles · Asymmetric Bento · Nudge · Alarms Carousel · Library · 8 Pastel Vitals',
  '├── Activity: Wearable Bridges · Lekki–Ikoyi 10K GPS Trace & Splits · HR Zones · GPX Export · Safety Beacon · Gym Strength Console',
  '├── Care Hub: Multi-Modal Camera (Meal / Rx / Lab / Symptom) · Nutrition Rate Digest · Rx Hard Alarm Engine · Contactless AI Triage',
  '│   └── Zero-Install Doctor Viewer (?triage=token): Daylight-only · PIN verified · Medical Vault strictly isolated',
  '└── Me & Devices: HealthKit / Health Connect / BLE · Life-Stage Engine · Family Vault · Health Twin · Offline Sync Queue',
];

export function BlueprintModal({ open, onClose }: BlueprintModalProps) {
  const [tab, setTab] = useState<'map' | 'contracts' | 'safety'>('map');
  const [selectedSchema, setSelectedSchema] = useState('MealLog');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const schemaJson = JSON.stringify(CONTRACT_SCHEMAS[selectedSchema], null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(schemaJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] border border-[#EEF1F5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EEF1F5] px-6 py-4">
          <h2 className="text-lg font-bold text-[#111827]">
            System Map, JSON Contracts &amp; Safety Matrix
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-[#EEF1F5] px-6 py-3">
          {(
            [
              { id: 'map', label: 'System Map' },
              { id: 'contracts', label: 'JSON Contracts (8)' },
              { id: 'safety', label: 'Safety Matrix' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === t.id ? 'bg-[#14181F] text-white' : 'bg-[#F3F4F6] text-[#4B5563]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto p-6">
          {tab === 'map' && (
            <pre className="overflow-x-auto rounded-2xl border border-[#EEF1F5] bg-[#F7F8FA] p-4 font-mono-data text-xs leading-relaxed text-[#111827]">
              {SYSTEM_MAP.join('\n')}
            </pre>
          )}

          {tab === 'contracts' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(CONTRACT_SCHEMAS).map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedSchema(name)}
                    className={`rounded-full px-3 py-1 font-mono-data text-xs font-semibold ${
                      selectedSchema === name
                        ? 'bg-[#129A4E] text-white'
                        : 'bg-[#F3F4F6] text-[#4B5563]'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs font-bold text-[#111827]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#129A4E]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <pre className="overflow-x-auto rounded-2xl border border-[#EEF1F5] bg-[#F7F8FA] p-4 font-mono-data text-xs leading-relaxed text-[#111827]">
                  {schemaJson}
                </pre>
              </div>
            </div>
          )}

          {tab === 'safety' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EEF1F5] text-[#6B7280]">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Scenario</th>
                    <th className="py-2 pr-4 font-semibold">Detection</th>
                    <th className="py-2 pr-4 font-semibold">Behavior</th>
                    <th className="py-2 font-semibold">Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {SAFETY_FAILURE_MATRIX.map((row) => (
                    <tr key={row.scenario} className="align-top">
                      <td className="py-3 pr-4 font-bold text-[#111827]">{row.scenario}</td>
                      <td className="py-3 pr-4 text-[#4B5563]">{row.detection}</td>
                      <td className="py-3 pr-4 text-[#4B5563]">{row.systemBehavior}</td>
                      <td className="py-3 whitespace-nowrap font-bold text-[#129A4E]">{row.severity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Database, KeyRound, ShieldCheck } from 'lucide-react';
import { SPECIES_PRESETS, type ThresholdProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';

interface ConfigViewProps {
  channelId: string;
  readApiKey: string;
  refreshSeconds: number;
  simulationModePond1: boolean;
  thresholds: ThresholdProfile;
  serverStatus: {
    hasServerThingSpeakKey: boolean;
    hasTelegram: boolean;
    hasGemini: boolean;
  };
  onSaveThingSpeak: (channelId: string, readApiKey: string, refreshSeconds: number) => void;
  onToggleSimulationPond1: (enabled: boolean) => void;
  onSelectPreset: (preset: ThresholdProfile) => void;
  onUpdateThresholds: (patch: Partial<ThresholdProfile>) => void;
  t: Translations;
}

export const ConfigView: React.FC<ConfigViewProps> = ({
  channelId,
  readApiKey,
  refreshSeconds,
  simulationModePond1,
  thresholds,
  serverStatus,
  onSaveThingSpeak,
  onToggleSimulationPond1,
  onSelectPreset,
  onUpdateThresholds,
  t,
}) => {
  const [draftChannel, setDraftChannel] = useState(channelId);
  const [draftKey, setDraftKey] = useState(readApiKey);
  const [draftInterval, setDraftInterval] = useState(refreshSeconds);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanChannel = draftChannel.replace(/[^\d]/g, '') || '3613220';
    const cleanInterval = Math.min(Math.max(Number(draftInterval) || 20, 10), 300);
    onSaveThingSpeak(cleanChannel, draftKey.trim(), cleanInterval);
    setSavedMsg('Saved and synced with ThingSpeak proxy.');
    window.setTimeout(() => setSavedMsg(null), 3500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-100">{t.nav.config}</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          ThingSpeak read-only integration, simulation mode toggle, and species-specific water-quality thresholds.
        </p>
      </div>

      {/* ThingSpeak Integration Form */}
      <form onSubmit={handleSave} className="dragon-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-emerald-400" />
          <h3 className="font-display text-base font-semibold text-slate-100">ThingSpeak Read-Only Channel</h3>
        </div>

        <p className="text-xs text-slate-400">
          Requests are routed through the server proxy (<code className="font-mono text-cyan-300">/api/thingspeak/fetch</code>).
          Enter only a <strong>Read API Key</strong>. Never enter Write API keys, passwords, or Telegram bot tokens in the browser.
        </p>

        <div className="grid sm:grid-cols-3 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-slate-300 font-medium">Channel ID</span>
            <input
              type="text"
              value={draftChannel}
              onChange={(e) => setDraftChannel(e.target.value)}
              placeholder="3613220"
              className="w-full px-3 py-2 rounded-md bg-[#0b1310] border border-emerald-500/25 font-mono text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-slate-300 font-medium">Read API Key (Optional if public)</span>
            <input
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="Enter ThingSpeak Read Key"
              autoComplete="off"
              className="w-full px-3 py-2 rounded-md bg-[#0b1310] border border-emerald-500/25 font-mono text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-slate-300 font-medium">Auto-Refresh (seconds)</span>
            <input
              type="number"
              min={10}
              max={300}
              value={draftInterval}
              onChange={(e) => setDraftInterval(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-md bg-[#0b1310] border border-emerald-500/25 font-mono text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a]"
            >
              {t.common.save}
            </button>
            {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
          </div>

          <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={simulationModePond1}
              onChange={(e) => onToggleSimulationPond1(e.target.checked)}
              className="accent-amber-400"
            />
            <span>Enable Simulation Mode for Pond 01</span>
          </label>
        </div>
      </form>

      {/* Server Environment Status */}
      <div className="dragon-surface rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <h3 className="font-display text-base font-semibold text-slate-100">Backend Security & Environment Status</h3>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[#0b1310] border border-white/[0.06]">
            <div className="text-slate-400">THINGSPEAK_READ_API_KEY</div>
            <div className={`font-semibold mt-1 ${serverStatus.hasServerThingSpeakKey ? 'text-emerald-400' : 'text-slate-300'}`}>
              {serverStatus.hasServerThingSpeakKey ? 'Set on server' : 'Not set (session key / public)'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#0b1310] border border-white/[0.06]">
            <div className="text-slate-400">Telegram Bot Relay</div>
            <div className={`font-semibold mt-1 ${serverStatus.hasTelegram ? 'text-emerald-400' : 'text-amber-300'}`}>
              {serverStatus.hasTelegram ? 'Configured' : 'Not configured'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#0b1310] border border-white/[0.06]">
            <div className="text-slate-400">Server-Side AI Advisor</div>
            <div className={`font-semibold mt-1 ${serverStatus.hasGemini ? 'text-emerald-400' : 'text-amber-300'}`}>
              {serverStatus.hasGemini ? 'Available' : 'Fallback rules active'}
            </div>
          </div>
        </div>
      </div>

      {/* Configurable Species & Growth Stage Thresholds */}
      <div className="dragon-surface rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" />
          <h3 className="font-display text-base font-semibold text-slate-100">
            Configurable Water-Quality Thresholds
          </h3>
        </div>

        <p className="text-xs text-slate-400">
          No single generic threshold is universally safe across all fish and shrimp species. Select a preset or customize every boundary for your active farm.
        </p>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SPECIES_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => onSelectPreset(preset)}
              className={`p-3 rounded-lg text-left border transition-colors ${
                thresholds.id === preset.id
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100'
                  : 'bg-[#0b1310] border-white/[0.07] text-slate-300 hover:border-emerald-500/30'
              }`}
            >
              <div className="text-xs font-semibold">{preset.name}</div>
              <div className="text-[11px] italic text-slate-400 mt-0.5">{preset.species}</div>
              <div className="text-[11px] font-mono text-cyan-300 mt-1.5">
                DO ≥ {preset.doWarnMin} · pH {preset.phMin}–{preset.phMax}
              </div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2">
          <label className="space-y-1">
            <span className="text-slate-400">DO Warning Min (mg/L)</span>
            <input
              type="number"
              step={0.1}
              value={thresholds.doWarnMin}
              onChange={(e) => onUpdateThresholds({ doWarnMin: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">DO Critical Min (mg/L)</span>
            <input
              type="number"
              step={0.1}
              value={thresholds.doCriticalMin}
              onChange={(e) => onUpdateThresholds({ doCriticalMin: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">pH Min</span>
            <input
              type="number"
              step={0.1}
              value={thresholds.phMin}
              onChange={(e) => onUpdateThresholds({ phMin: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">pH Max</span>
            <input
              type="number"
              step={0.1}
              value={thresholds.phMax}
              onChange={(e) => onUpdateThresholds({ phMax: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Temp Min (°C)</span>
            <input
              type="number"
              step={0.5}
              value={thresholds.tempMin}
              onChange={(e) => onUpdateThresholds({ tempMin: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Temp Max (°C)</span>
            <input
              type="number"
              step={0.5}
              value={thresholds.tempMax}
              onChange={(e) => onUpdateThresholds({ tempMax: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Turbidity Warn (NTU)</span>
            <input
              type="number"
              step={5}
              value={thresholds.turbidityWarn}
              onChange={(e) => onUpdateThresholds({ turbidityWarn: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Turbidity Critical (NTU)</span>
            <input
              type="number"
              step={5}
              value={thresholds.turbidityCritical}
              onChange={(e) => onUpdateThresholds({ turbidityCritical: Number(e.target.value) })}
              className="w-full px-2.5 py-1.5 rounded bg-[#0b1310] border border-emerald-500/20 font-mono text-slate-100"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

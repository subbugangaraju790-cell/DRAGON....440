import React from 'react';
import { Power, ShieldCheck, TriangleAlert, Wind } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type {
  AeratorLogEntry,
  AeratorProtectionConfig,
  PondProfile,
  ThresholdProfile,
} from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { formatDateTimeShort } from '../../utils/validation';

interface AeratorViewProps {
  pond: PondProfile;
  effectiveAeratorOn: boolean;
  config: AeratorProtectionConfig;
  logs: AeratorLogEntry[];
  onUpdateConfig: (patch: Partial<AeratorProtectionConfig>) => void;
  onUpdateThresholds: (patch: Partial<ThresholdProfile>) => void;
  onToggleSimRelay: () => void;
  t: Translations;
}

export const AeratorView: React.FC<AeratorViewProps> = ({
  pond,
  effectiveAeratorOn,
  config,
  logs,
  onUpdateConfig,
  onUpdateThresholds,
  onToggleSimRelay,
  t,
}) => {
  const th = pond.thresholds;
  const latest = pond.latest;

  // Estimate ON/OFF cycles from historical Field 5 readings
  const dutyBuckets = (() => {
    const valid = pond.readings.filter((r) => r.aeratorOn !== null && r.timestamp !== null);
    if (valid.length === 0) return [];
    const chunkSize = Math.max(1, Math.floor(valid.length / 6));
    const buckets: { period: string; onPct: number }[] = [];
    for (let i = 0; i < valid.length; i += chunkSize) {
      const slice = valid.slice(i, i + chunkSize);
      const onCount = slice.filter((s) => s.aeratorOn).length;
      const d = new Date(slice[0].timestamp!);
      buckets.push({
        period: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        onPct: Math.round((onCount / slice.length) * 100),
      });
    }
    return buckets.slice(-6);
  })();

  const onMinutesTotal = pond.readings.filter((r) => r.aeratorOn === true).length * 5;
  const offMinutesTotal = pond.readings.filter((r) => r.aeratorOn === false).length * 5;

  const autoDecisionLabel = (() => {
    if (!latest || latest.dissolvedOxygen === null) return 'Sensor fault fail-safe';
    if (latest.dissolvedOxygen < th.doAeratorOn) return `ON Request (DO ${latest.dissolvedOxygen.toFixed(2)} < ${th.doAeratorOn.toFixed(1)})`;
    if (latest.dissolvedOxygen >= th.doAeratorOff) return `OFF Request (DO ${latest.dissolvedOxygen.toFixed(2)} ≥ ${th.doAeratorOff.toFixed(1)})`;
    return `Hold previous state (Hysteresis band ${th.doAeratorOn.toFixed(1)}–${th.doAeratorOff.toFixed(1)} mg/L)`;
  })();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-100">{t.aerator.title}</h2>
        <p className="text-xs text-slate-400 mt-0.5">{t.aerator.subtitle}</p>
      </div>

      {/* Explicit hardware safety notice */}
      <div className="px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
        <TriangleAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
        <span>{t.common.aeratorSafetyNotice}</span>
      </div>

      {/* Top Row: Live Motor Visual + Simulated Control Bench */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live State Card */}
        <div className="dragon-surface rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-slate-400">
                {config.simulatedControlEnabled ? 'Simulated Relay State' : 'Field 5 Relay Telemetry (Read-Only)'}
              </div>
              <div className={`font-display text-3xl font-bold mt-1 ${effectiveAeratorOn ? 'text-emerald-400' : 'text-slate-300'}`}>
                {effectiveAeratorOn ? 'RUNNING (ON)' : 'STANDBY (OFF)'}
              </div>
              <div className="text-xs text-slate-400 mt-1">{autoDecisionLabel}</div>
            </div>
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center border-2 ${
                effectiveAeratorOn
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-600 bg-slate-800/50 text-slate-400'
              }`}
            >
              <Wind className={`w-8 h-8 ${effectiveAeratorOn ? 'animate-spin' : ''}`} style={{ animationDuration: '2.4s' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-6 pt-4 border-t border-white/[0.06] text-xs">
            <div>
              <div className="text-slate-400">Est. ON Duration</div>
              <div className="font-mono tabular-nums text-base font-semibold text-emerald-300 mt-0.5">{onMinutesTotal} min</div>
            </div>
            <div>
              <div className="text-slate-400">Est. OFF Duration</div>
              <div className="font-mono tabular-nums text-base font-semibold text-slate-200 mt-0.5">{offMinutesTotal} min</div>
            </div>
          </div>
        </div>

        {/* Simulated Control Mode Card */}
        <div className="dragon-surface rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">{t.aerator.simControlTitle}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Tests 3D paddlewheel animation, bubbles & hardware relay LED without commanding physical relays.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.simulatedControlEnabled}
              onChange={(e) => onUpdateConfig({ simulatedControlEnabled: e.target.checked })}
              aria-label="Enable simulated control mode"
              className="w-5 h-5 accent-emerald-400"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={onToggleSimRelay}
              disabled={!config.simulatedControlEnabled}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-45 ${
                config.simulatedRelayOn
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-[#04120a]'
              }`}
            >
              <Power className="w-4 h-4" />
              {config.simulatedRelayOn ? t.aerator.turnOffSim : t.aerator.turnOnSim}
            </button>

            <div className="flex items-center p-0.5 rounded-md bg-[#0b1310] border border-emerald-500/20">
              {(['auto', 'manual'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => onUpdateConfig({ mode: m })}
                  className={`px-3 py-1.5 text-xs font-medium rounded ${
                    config.mode === m ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {m === 'auto' ? t.aerator.auto : t.aerator.manual}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.06] text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">{t.aerator.onThreshold} (mg/L)</span>
              <input
                type="number"
                step={0.1}
                min={2}
                max={7}
                value={th.doAeratorOn}
                onChange={(e) => onUpdateThresholds({ doAeratorOn: Number(e.target.value) })}
                className="w-full bg-[#0b1310] border border-emerald-500/25 rounded-md px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">{t.aerator.offThreshold} (mg/L)</span>
              <input
                type="number"
                step={0.1}
                min={4.5}
                max={12}
                value={th.doAeratorOff}
                onChange={(e) => onUpdateThresholds({ doAeratorOff: Number(e.target.value) })}
                className="w-full bg-[#0b1310] border border-emerald-500/25 rounded-md px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Protection Parameters & Duty Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="dragon-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="font-display text-base font-semibold text-slate-100">Protection & Fail-Safe Rules</h3>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-slate-400">{t.aerator.minOnTime} (min)</span>
              <input
                type="number"
                min={1}
                max={60}
                value={config.minOnMinutes}
                onChange={(e) => onUpdateConfig({ minOnMinutes: Number(e.target.value) })}
                className="w-full bg-[#0b1310] border border-emerald-500/20 rounded-md px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-400">{t.aerator.gracePeriod} (sec)</span>
              <input
                type="number"
                min={10}
                max={300}
                value={config.startupGraceSeconds}
                onChange={(e) => onUpdateConfig({ startupGraceSeconds: Number(e.target.value) })}
                className="w-full bg-[#0b1310] border border-emerald-500/20 rounded-md px-2.5 py-1.5 font-mono text-slate-100"
              />
            </label>
          </div>
          <label className="flex items-center gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={config.faultFailsafeOn}
              onChange={(e) => onUpdateConfig({ faultFailsafeOn: e.target.checked })}
              className="accent-emerald-400"
            />
            <span>{t.aerator.sensorFaultProtection}: request ON if DO probe disconnects</span>
          </label>
        </div>

        <div className="dragon-surface rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100 mb-3">Aerator Duty Cycle (%)</h3>
          {dutyBuckets.length > 0 ? (
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dutyBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="period" tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                  <Tooltip contentStyle={{ backgroundColor: '#0c1512', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="onPct" fill="#22c55e" radius={[4, 4, 0, 0]} name="ON %" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[190px] flex items-center justify-center text-xs text-slate-400">
              No Field 5 relay history loaded yet.
            </div>
          )}
        </div>
      </div>

      {/* Operating Log */}
      <div className="dragon-surface rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-emerald-500/15">
          <h3 className="font-display text-sm font-semibold text-slate-100">{t.aerator.historyTitle}</h3>
        </div>
        <div className="divide-y divide-white/[0.05] text-xs">
          {logs.length === 0 ? (
            <div className="py-8 text-center text-slate-400">No switching events logged in this session yet.</div>
          ) : (
            logs.slice(0, 12).map((l) => (
              <div key={l.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className={`font-mono font-semibold ${l.state === 'ON' ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {l.state}
                  </span>
                  <span className="text-slate-200">{l.reason}</span>
                </div>
                <div className="text-slate-400 font-mono tabular-nums">
                  {l.source === 'simulation' ? 'Simulation' : 'ThingSpeak F5'} · {formatDateTimeShort(l.timestamp)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

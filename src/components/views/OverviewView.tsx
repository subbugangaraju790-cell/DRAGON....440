import React from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Box,
  Cpu,
  Info,
  Sparkles,
  TrendingUp,
  Wind,
} from 'lucide-react';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import type { HealthStatus, Language, NavSection, PondAlert, PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import {
  evaluateMetricStatus,
  formatRelativeTime,
  getTrendDirection,
} from '../../utils/validation';
import { StatusLabel } from '../StatusLabel';
import { TiltCard } from '../TiltCard';

interface OverviewViewProps {
  pond: PondProfile;
  ponds: PondProfile[];
  alerts: PondAlert[];
  effectiveAeratorOn: boolean;
  isSimAeratorActive: boolean;
  language: Language;
  t: Translations;
  onNavigate: (section: NavSection) => void;
  onSelectPond: (id: string) => void;
  onEnableSimulation: () => void;
}

const TrendIcon: React.FC<{ dir: 'up' | 'down' | 'flat' | 'none' }> = ({ dir }) => {
  if (dir === 'up') return <ArrowUpRight className="w-3.5 h-3.5 text-cyan-400" />;
  if (dir === 'down') return <ArrowDownRight className="w-3.5 h-3.5 text-amber-400" />;
  if (dir === 'flat') return <ArrowRight className="w-3.5 h-3.5 text-slate-400" />;
  return null;
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  pond,
  ponds,
  alerts,
  effectiveAeratorOn,
  isSimAeratorActive,
  language,
  t,
  onNavigate,
  onSelectPond,
  onEnableSimulation,
}) => {
  const latest = pond.latest;
  const prev = pond.previous;
  const th = pond.thresholds;
  const f = pond.forecast;

  const kpis: {
    id: string;
    label: string;
    value: string;
    unit: string;
    previous: string;
    trend: 'up' | 'down' | 'flat' | 'none';
    status: HealthStatus;
    updated: string;
    subNote?: string;
  }[] = [
    {
      id: 'do',
      label: t.kpis.do,
      value: latest?.dissolvedOxygen !== null && latest?.dissolvedOxygen !== undefined ? latest.dissolvedOxygen.toFixed(2) : '--',
      unit: 'mg/L',
      previous: prev?.dissolvedOxygen !== null && prev?.dissolvedOxygen !== undefined ? prev.dissolvedOxygen.toFixed(2) : '--',
      trend: getTrendDirection(latest?.dissolvedOxygen ?? null, prev?.dissolvedOxygen ?? null),
      status: evaluateMetricStatus('do', latest?.dissolvedOxygen ?? null, th),
      updated: formatRelativeTime(pond.lastUpdated),
    },
    {
      id: 'ph',
      label: t.kpis.ph,
      value: latest?.ph !== null && latest?.ph !== undefined ? latest.ph.toFixed(2) : '--',
      unit: 'pH',
      previous: prev?.ph !== null && prev?.ph !== undefined ? prev.ph.toFixed(2) : '--',
      trend: getTrendDirection(latest?.ph ?? null, prev?.ph ?? null, 0.02),
      status: evaluateMetricStatus('ph', latest?.ph ?? null, th),
      updated: formatRelativeTime(pond.lastUpdated),
    },
    {
      id: 'temp',
      label: t.kpis.temperature,
      value: latest?.temperature !== null && latest?.temperature !== undefined ? latest.temperature.toFixed(1) : '--',
      unit: '°C',
      previous: prev?.temperature !== null && prev?.temperature !== undefined ? prev.temperature.toFixed(1) : '--',
      trend: getTrendDirection(latest?.temperature ?? null, prev?.temperature ?? null, 0.1),
      status: evaluateMetricStatus('temp', latest?.temperature ?? null, th),
      updated: formatRelativeTime(pond.lastUpdated),
    },
    {
      id: 'turbidity',
      label: t.kpis.turbidity,
      value: latest?.turbidity !== null && latest?.turbidity !== undefined ? latest.turbidity.toFixed(0) : '--',
      unit: 'NTU',
      previous: prev?.turbidity !== null && prev?.turbidity !== undefined ? prev.turbidity.toFixed(0) : '--',
      trend: getTrendDirection(latest?.turbidity ?? null, prev?.turbidity ?? null, 1),
      status: evaluateMetricStatus('turbidity', latest?.turbidity ?? null, th),
      updated: formatRelativeTime(pond.lastUpdated),
    },
    {
      id: 'health',
      label: t.kpis.pondHealth,
      value: pond.healthScore !== null ? String(pond.healthScore) : '--',
      unit: '/100',
      previous: th.name.split('(')[0].trim(),
      trend: 'none',
      status: pond.healthStatus,
      updated: formatRelativeTime(pond.lastUpdated),
    },
    {
      id: 'aerator',
      label: t.kpis.aeratorStatus,
      value: latest || isSimAeratorActive ? (effectiveAeratorOn ? t.status.on : t.status.off) : '--',
      unit: isSimAeratorActive ? 'SIM' : 'F5',
      previous: latest?.aeratorOn === true ? t.status.on : latest?.aeratorOn === false ? t.status.off : '--',
      trend: 'none',
      status: latest || isSimAeratorActive ? (effectiveAeratorOn ? 'healthy' : 'caution') : 'offline',
      updated: formatRelativeTime(pond.lastUpdated),
    },
  ];

  const pondAlerts = alerts.filter((a) => a.pondId === pond.id).slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Compact Hero Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wider text-emerald-400">
            {t.brandName} · {t.tagline}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-1 text-balance">
            {pond.name} Executive Monitor
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {pond.speciesLabel} · {pond.areaAcres} acres · {pond.depthMeters}m depth ·{' '}
            {pond.isSimulated
              ? t.status.simulation
              : `ThingSpeak Channel ${pond.channelId} (${pond.connectionState})`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onNavigate('pond3d')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-colors"
          >
            <Box className="w-3.5 h-3.5" />
            {t.common.open3D}
          </button>
          <button
            onClick={() => onNavigate('prediction')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111a16] hover:bg-[#17231d] text-slate-200 border border-emerald-500/20 transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
            {t.nav.prediction}
          </button>
          <button
            onClick={() => onNavigate('hardware3d')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111a16] hover:bg-[#17231d] text-slate-200 border border-emerald-500/20 transition-colors"
          >
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            {t.nav.hardware3d}
          </button>
        </div>
      </div>

      {/* Provenance / Connection Banner */}
      {pond.isSimulated && (
        <div className="px-4 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2.5">
          <Info className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{t.common.simulationNotice}</span>
        </div>
      )}

      {!pond.isSimulated && pond.connectionState === 'error' && (
        <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <div className="font-semibold">ThingSpeak Channel {pond.channelId} unavailable</div>
              <div className="text-rose-200/80 mt-0.5">{pond.connectionError}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('config')}
              className="px-3 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-medium border border-rose-500/40"
            >
              Configure Read Key
            </button>
            <button
              onClick={onEnableSimulation}
              className="px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-medium border border-amber-500/35"
            >
              Explore Simulation Mode
            </button>
          </div>
        </div>
      )}

      {/* 6 Executive KPI Cards with 3D perspective tilt */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Primary water quality metrics">
        {kpis.map((kpi) => (
          <TiltCard key={kpi.id} className="dragon-surface dragon-surface-hover rounded-xl p-4 min-h-[132px]">
            <div className="flex flex-col justify-between h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <StatusLabel status={kpi.status} label={t.status[kpi.status]} compact />
              </div>

              <div className="flex items-baseline gap-2 my-2">
                <span className="font-mono tabular-nums text-3xl font-semibold text-slate-50">
                  {kpi.value}
                </span>
                <span className="text-xs font-mono text-slate-400">{kpi.unit}</span>
                {kpi.trend !== 'none' && (
                  <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-400">
                    <TrendIcon dir={kpi.trend} />
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-white/[0.06] pt-2">
                <span className="truncate">
                  {kpi.id === 'health' ? kpi.previous : `${t.common.previous}: `}
                  {kpi.id !== 'health' && <span className="font-mono tabular-nums text-slate-300">{kpi.previous}</span>}
                </span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0 ml-2">{kpi.updated}</span>
              </div>
            </div>
          </TiltCard>
        ))}
      </section>

      {/* Main Analytics Row: DO Forecast + Active Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* DO Forecast Card (2 cols) */}
        <div className="xl:col-span-2 dragon-surface rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                Dissolved Oxygen History & 60-Min Forecast
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {f.sufficientData
                  ? `${t.common.predictedEstimateLabel} · Linear baseline (${f.validPointCount} valid readings)`
                  : t.common.insufficientData}
              </p>
            </div>
            {f.sufficientData && (
              <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-500">+15m </span>
                  <span className="text-cyan-300 font-semibold">{f.do15m?.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-500">+30m </span>
                  <span className="text-cyan-300 font-semibold">{f.do30m?.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-slate-500">+60m </span>
                  <span className="text-cyan-300 font-semibold">{f.do60m?.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>

          {f.sufficientData ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={f.series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                  <YAxis domain={[0, 'auto']} tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0d1613',
                      border: '1px solid rgba(34,197,94,0.28)',
                      borderRadius: 8,
                      fontSize: 12,
                      color: '#e2e8f0',
                    }}
                  />
                  <ReferenceLine y={th.doWarnMin} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Warn', fill: '#f59e0b', fontSize: 10, position: 'insideTopRight' }} />
                  <ReferenceLine y={th.doCriticalMin} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Critical', fill: '#ef4444', fontSize: 10, position: 'insideTopRight' }} />
                  <Area type="monotone" dataKey="upperBound" stroke="none" fill="rgba(34,211,238,0.12)" name="Upper est." />
                  <Area type="monotone" dataKey="lowerBound" stroke="none" fill="#0d1411" name="Lower est." />
                  <Line type="monotone" dataKey="actualDO" stroke="#22c55e" strokeWidth={2.2} dot={{ r: 2.5, fill: '#22c55e' }} name="Measured DO (mg/L)" connectNulls={false} />
                  <Line type="monotone" dataKey="predictedDO" stroke="#22d3ee" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2.5, fill: '#22d3ee' }} name="Predicted DO (mg/L)" connectNulls={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[260px] flex flex-col items-center justify-center text-center px-4 border border-dashed border-emerald-500/20 rounded-lg bg-[#0b1310]">
              <TrendingUp className="w-8 h-8 text-slate-500 mb-2" />
              <div className="text-sm font-medium text-slate-200">{t.common.insufficientData}</div>
              <div className="text-xs text-slate-400 mt-1 max-w-md">
                Valid readings available: {f.validPointCount} / {f.requiredPoints}. Connect ThingSpeak or enable Simulation Mode to inspect live forecasts.
              </div>
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="max-w-2xl">{f.explanation[language]}</span>
            <button onClick={() => onNavigate('prediction')} className="text-emerald-400 hover:text-emerald-300 font-medium whitespace-nowrap">
              Full Prediction Centre →
            </button>
          </div>
        </div>

        {/* Active Alerts & Advisor Summary */}
        <div className="dragon-surface rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-semibold text-slate-100">{t.alerts.title}</h2>
              <button onClick={() => onNavigate('alerts')} className="text-xs text-emerald-400 hover:text-emerald-300">
                View all
              </button>
            </div>

            {pondAlerts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No active threshold violations for {pond.name}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pondAlerts.map((a) => (
                  <div key={a.id} className="p-3 rounded-lg bg-[#0c1411] border border-white/[0.06]">
                    <div className="flex items-center justify-between gap-2">
                      <StatusLabel
                        status={a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'caution' : 'offline'}
                        label={a.severity === 'critical' ? t.alerts.critical : t.alerts.warning}
                        compact
                      />
                      <span className="font-mono text-[10px] text-slate-500">{formatRelativeTime(a.timestamp)}</span>
                    </div>
                    <div className="text-xs font-semibold text-slate-100 mt-1">{a.title[language]}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{a.description[language]}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
            <button
              onClick={() => onNavigate('advisor')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t.nav.advisor}
            </button>
            <button
              onClick={() => onNavigate('aerator')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              <Wind className="w-3.5 h-3.5" />
              {t.nav.aerator}
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Pond Quick Switcher Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-100">{t.nav.multipond} Summary</h2>
          <button onClick={() => onNavigate('multipond')} className="text-xs text-emerald-400 hover:text-emerald-300">
            Compare ponds →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ponds.map((p) => {
            const selected = p.id === pond.id;
            return (
              <button
                key={p.id}
                onClick={() => onSelectPond(p.id)}
                className={`p-3.5 rounded-xl text-left dragon-surface transition-colors ${
                  selected ? '!border-emerald-400/55 bg-[#12201b]' : 'dragon-surface-hover'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-slate-100">{p.code}</span>
                  <StatusLabel status={p.healthStatus} label={t.status[p.healthStatus]} compact />
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {p.isSimulated ? t.status.demoData : `ThingSpeak ${p.channelId}`}
                </div>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/[0.06] text-xs font-mono tabular-nums">
                  <span className="text-cyan-300">
                    DO {p.latest?.dissolvedOxygen !== null && p.latest?.dissolvedOxygen !== undefined ? p.latest.dissolvedOxygen.toFixed(1) : '--'}
                  </span>
                  <span className="text-slate-300">
                    pH {p.latest?.ph !== null && p.latest?.ph !== undefined ? p.latest.ph.toFixed(1) : '--'}
                  </span>
                  <span className="text-slate-300">
                    {p.latest?.temperature !== null && p.latest?.temperature !== undefined ? `${p.latest.temperature.toFixed(0)}°C` : '--'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

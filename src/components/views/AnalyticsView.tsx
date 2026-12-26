import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { evaluatePondHealth, formatClockTime } from '../../utils/validation';

interface AnalyticsViewProps {
  pond: PondProfile;
  t: Translations;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ pond, t }) => {
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('24h');

  const chartData = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      range === '24h' ? 24 * 3600 * 1000 : range === '7d' ? 7 * 24 * 3600 * 1000 : 30 * 24 * 3600 * 1000;

    const filtered = pond.readings.filter((r) => {
      if (!r.timestamp) return false;
      const ts = Date.parse(r.timestamp);
      return !Number.isNaN(ts) && now - ts <= cutoffMs;
    });

    const source = filtered.length >= 2 ? filtered : pond.readings;

    return source.map((r) => {
      const health = evaluatePondHealth(r, pond.thresholds);
      return {
        label: formatClockTime(r.timestamp),
        do: r.dissolvedOxygen,
        ph: r.ph,
        temp: r.temperature,
        turbidity: r.turbidity,
        aerator: r.aeratorOn === null ? null : r.aeratorOn ? 100 : 0,
        health: health.score,
        availability: r.isValid ? 100 : 0,
      };
    });
  }, [pond.readings, pond.thresholds, range]);

  const exportReport = () => {
    const report = {
      pond: pond.name,
      source: pond.isSimulated ? 'SIMULATION / DEMO DATA' : `ThingSpeak Channel ${pond.channelId}`,
      range,
      generatedAt: new Date().toISOString(),
      validPoints: pond.readings.filter((r) => r.isValid).length,
      forecast: {
        do15m: pond.forecast.do15m,
        do30m: pond.forecast.do30m,
        do60m: pond.forecast.do60m,
        slopePerHour: pond.forecast.slopePerHour,
      },
      series: chartData,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dragon-report-${pond.id}-${range}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tooltipStyle = {
    backgroundColor: '#0c1512',
    border: '1px solid rgba(34,197,94,0.3)',
    borderRadius: 8,
    fontSize: 12,
    color: '#e2e8f0',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">{t.nav.analytics} & Reports</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {pond.name} ({pond.isSimulated ? t.status.demoData : `ThingSpeak ${pond.channelId}`}) · {chartData.length} plotted points
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-lg bg-[#111a16] border border-emerald-500/20">
            {(['24h', '7d', '30d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  range === r ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {r === '24h' ? 'Last 24h' : r === '7d' ? 'Last 7d' : 'Last 30d'}
              </button>
            ))}
          </div>

          <button
            onClick={exportReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-[#111a16] border border-emerald-500/20 text-slate-200 hover:border-emerald-500/40"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="dragon-surface rounded-xl py-16 text-center text-sm text-slate-400">
          No historical records available yet for analytics charts.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* DO History */}
          <div className="dragon-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">Dissolved Oxygen History (mg/L)</h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="do" stroke="#22d3ee" fill="rgba(34,211,238,0.15)" strokeWidth={2} name="DO (mg/L)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* pH History */}
          <div className="dragon-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">pH History</h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <YAxis domain={[6, 9.5]} tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="ph" stroke="#22c55e" strokeWidth={2} dot={false} name="pH" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Temperature History */}
          <div className="dragon-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">Water Temperature History (°C)</h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="temp" stroke="#f59e0b" strokeWidth={2} dot={false} name="Temp (°C)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Turbidity History */}
          <div className="dragon-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">Turbidity History (NTU)</h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="turbidity" stroke="#a78bfa" fill="rgba(167,139,250,0.15)" strokeWidth={2} name="Turbidity (NTU)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pond Health Trend */}
          <div className="dragon-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">Pond Health Trend (Threshold Index)</h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="health" stroke="#10b981" fill="rgba(16,185,129,0.16)" strokeWidth={2} name="Health Score" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Aerator Operating State & Sensor Availability */}
          <div className="dragon-surface rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-100 mb-3">Aerator Duty & Sensor Availability</h3>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData.slice(-24)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="aerator" fill="#22c55e" name="Aerator ON (100=ON)" />
                  <Bar dataKey="availability" fill="#06b6d4" name="Valid Reading %" opacity={0.45} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

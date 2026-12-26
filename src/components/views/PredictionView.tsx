import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Info, TrendingDown, TrendingUp } from 'lucide-react';
import type { Language, PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { formatClockTime } from '../../utils/validation';

interface PredictionViewProps {
  pond: PondProfile;
  language: Language;
  t: Translations;
}

export const PredictionView: React.FC<PredictionViewProps> = ({ pond, language, t }) => {
  const f = pond.forecast;
  const th = pond.thresholds;

  const backtestChartData =
    f.backtest?.points.map((p) => ({
      time: formatClockTime(p.timestamp),
      actual: p.actual,
      predicted: p.predicted,
    })) ?? [];

  const riskColor =
    f.riskLevel === 'high'
      ? 'text-rose-400'
      : f.riskLevel === 'moderate'
        ? 'text-amber-400'
        : f.riskLevel === 'low'
          ? 'text-emerald-400'
          : 'text-slate-400';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-100">{t.prediction.title}</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          {t.prediction.subtitle} · {pond.name} ({pond.isSimulated ? t.status.simulation : t.status.live})
        </p>
      </div>

      {pond.isSimulated && (
        <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{t.common.simulationNotice}</span>
        </div>
      )}

      {/* Horizon KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="dragon-surface rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.prediction.do15}</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-cyan-300 mt-2">
            {f.do15m !== null ? `${f.do15m.toFixed(2)}` : '--'} <span className="text-xs text-slate-400">mg/L</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Forecast estimate</div>
        </div>

        <div className="dragon-surface rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.prediction.do30}</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-cyan-300 mt-2">
            {f.do30m !== null ? `${f.do30m.toFixed(2)}` : '--'} <span className="text-xs text-slate-400">mg/L</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Forecast estimate</div>
        </div>

        <div className="dragon-surface rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.prediction.do60}</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-cyan-300 mt-2">
            {f.do60m !== null ? `${f.do60m.toFixed(2)}` : '--'} <span className="text-xs text-slate-400">mg/L</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Forecast estimate</div>
        </div>

        <div className="dragon-surface rounded-xl p-4">
          <div className="text-xs text-slate-400">{t.prediction.depletionRisk}</div>
          <div className={`font-display text-xl font-bold uppercase mt-2 ${riskColor}`}>
            {f.riskLevel}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
            {f.minutesToCritical !== null
              ? f.minutesToCritical === 0
                ? 'Below critical now'
                : `Crit. ETA ~${f.minutesToCritical} min`
              : f.slopePerHour !== null
                ? `Slope ${f.slopePerHour >= 0 ? '+' : ''}${f.slopePerHour.toFixed(2)}/hr`
                : 'Awaiting history'}
          </div>
        </div>
      </div>

      {/* Main Forecast Chart */}
      <div className="dragon-surface rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Historical DO, Forecast Curve & Uncertainty Range
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.common.predictedEstimateLabel} · Warning {th.doWarnMin.toFixed(1)} mg/L · Critical {th.doCriticalMin.toFixed(1)} mg/L
            </p>
          </div>
          {f.slopePerHour !== null && (
            <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-200">
              {f.slopePerHour < 0 ? (
                <TrendingDown className="w-4 h-4 text-amber-400" />
              ) : (
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              )}
              <span>
                {f.slopePerHour >= 0 ? '+' : ''}
                {f.slopePerHour.toFixed(2)} mg/L per hour
              </span>
            </div>
          )}
        </div>

        {!f.sufficientData ? (
          <div className="h-[320px] flex flex-col items-center justify-center text-center px-4 border border-dashed border-emerald-500/20 rounded-lg bg-[#0b1310]">
            <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
            <div className="text-sm font-semibold text-slate-100">{t.common.insufficientData}</div>
            <p className="text-xs text-slate-400 mt-1 max-w-md">{f.explanation[language]}</p>
          </div>
        ) : (
          <div className="h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={f.series} margin={{ top: 10, right: 16, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                <YAxis domain={[0, 'auto']} tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0c1512',
                    border: '1px solid rgba(34,197,94,0.3)',
                    borderRadius: 8,
                    fontSize: 12,
                    color: '#e2e8f0',
                  }}
                />
                <ReferenceLine y={th.doWarnMin} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Warning', fill: '#f59e0b', fontSize: 11, position: 'insideTopRight' }} />
                <ReferenceLine y={th.doCriticalMin} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Critical', fill: '#ef4444', fontSize: 11, position: 'insideTopRight' }} />
                <Area type="monotone" dataKey="upperBound" stroke="none" fill="rgba(34,211,238,0.16)" name="Upper 90% band" />
                <Area type="monotone" dataKey="lowerBound" stroke="none" fill="#101815" name="Lower 90% band" />
                <Line type="monotone" dataKey="actualDO" stroke="#22c55e" strokeWidth={2.5} dot={{ r: 3, fill: '#22c55e' }} name="Measured DO (mg/L)" connectNulls={false} />
                <Line type="monotone" dataKey="predictedDO" stroke="#22d3ee" strokeWidth={2.2} strokeDasharray="6 4" dot={{ r: 3, fill: '#22d3ee' }} name="Predicted DO (mg/L)" connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-white/[0.06] text-xs text-slate-300 leading-relaxed">
          <span className="font-semibold text-emerald-300">Model explanation: </span>
          {f.explanation[language]}
        </div>
      </div>

      {/* Backtest + Methodology Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Actual vs Predicted Backtest */}
        <div className="dragon-surface rounded-xl p-5">
          <h3 className="font-display text-base font-semibold text-slate-100">{t.prediction.backtestTitle}</h3>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">
            Metrics below are calculated strictly from rolling one-step errors on validated history (never fabricated).
          </p>

          {f.backtest ? (
            <>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="p-2.5 rounded-lg bg-[#0b1310] border border-white/[0.05]">
                  <div className="text-[11px] text-slate-400">MAE (mg/L)</div>
                  <div className="font-mono tabular-nums text-base font-semibold text-emerald-300 mt-0.5">{f.backtest.mae.toFixed(3)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0b1310] border border-white/[0.05]">
                  <div className="text-[11px] text-slate-400">RMSE (mg/L)</div>
                  <div className="font-mono tabular-nums text-base font-semibold text-cyan-300 mt-0.5">{f.backtest.rmse.toFixed(3)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#0b1310] border border-white/[0.05]">
                  <div className="text-[11px] text-slate-400">Samples</div>
                  <div className="font-mono tabular-nums text-base font-semibold text-slate-100 mt-0.5">{f.backtest.sampleSize}</div>
                </div>
              </div>

              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={backtestChartData} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="time" tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                    <YAxis domain={['auto', 'auto']} tick={{ fill: '#94a3b8', fontSize: 10 }} stroke="#334155" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0c1512', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, fontSize: 12 }}
                    />
                    <Line type="monotone" dataKey="actual" stroke="#22c55e" strokeWidth={2} dot={false} name="Actual DO" />
                    <Line type="monotone" dataKey="predicted" stroke="#22d3ee" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Predicted DO" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-emerald-500/20 rounded-lg">
              At least 14 valid historical readings are needed to run rolling actual-vs-predicted backtesting.
              Currently loaded: {f.validPointCount}.
            </div>
          )}
        </div>

        {/* Transparent Model Roadmap */}
        <div className="dragon-surface rounded-xl p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-100">{t.prediction.methodTitle}</h3>
          <p className="text-xs text-slate-400">
            Active browser engine runs a transparent statistical baseline to prevent uncalibrated black-box claims.
          </p>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#0d1914] border border-emerald-500/30">
              <div className="font-semibold text-emerald-300">Active: Linear Regression + Damped Trend</div>
              <div className="text-slate-300 mt-1">
                Fits trailing validated DO window (≥6 points), computes slope (mg/L/hr), anchors at latest physical measurement, and derives residual-based uncertainty bands.
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0c1411] border border-white/[0.06]">
              <div className="font-semibold text-slate-200">Backend Reference: Random Forest / XGBoost</div>
              <div className="text-slate-400 mt-1">
                Included in <code className="font-mono text-cyan-300">backend/prediction.py</code> for multi-feature forecasting (DO lag, pH, temperature, turbidity, aerator duty cycle) once ≥500 labeled records exist.
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#0c1411] border border-white/[0.06]">
              <div className="font-semibold text-slate-200">Sequence Model: LSTM (Planned)</div>
              <div className="text-slate-400 mt-1">
                Recommended only after multi-week pond cycles are collected to capture diurnal photosynthesis and feeding rhythms reliably.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

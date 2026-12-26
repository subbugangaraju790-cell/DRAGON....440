import React from 'react';
import { Box, Bell } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { NavSection, PondAlert, PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { StatusLabel } from '../StatusLabel';

interface MultiPondViewProps {
  ponds: PondProfile[];
  activePondId: string;
  alerts: PondAlert[];
  onSelectPond: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  t: Translations;
}

export const MultiPondView: React.FC<MultiPondViewProps> = ({
  ponds,
  activePondId,
  alerts,
  onSelectPond,
  onNavigate,
  t,
}) => {
  const comparisonData = ponds.map((p) => ({
    name: p.code,
    DO: p.latest?.dissolvedOxygen ?? 0,
    pH: p.latest?.ph ?? 0,
    Temp: p.latest?.temperature ? Number((p.latest.temperature / 4).toFixed(2)) : 0,
    rawTemp: p.latest?.temperature ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-100">{t.nav.multipond}</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Pond 01 links to real ThingSpeak channel 3613220. Ponds 02–04 are clearly labeled DEMO DATA until dedicated channels are configured.
        </p>
      </div>

      {/* 4 Pond Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ponds.map((p) => {
          const isSelected = p.id === activePondId;
          const pondAlertCount = alerts.filter((a) => a.pondId === p.id && !a.acknowledged).length;

          return (
            <div
              key={p.id}
              className={`dragon-surface rounded-xl p-5 space-y-4 transition-colors ${
                isSelected ? '!border-emerald-400/60 bg-[#12201b]' : 'dragon-surface-hover'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-slate-50">{p.code}</h3>
                    <StatusLabel status={p.healthStatus} label={t.status[p.healthStatus]} />
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {p.isSimulated ? (
                      <span className="text-amber-300 font-medium">{t.status.demoData}</span>
                    ) : (
                      <span className="text-emerald-400 font-medium">ThingSpeak Channel {p.channelId}</span>
                    )}
                    {' · '}
                    {p.speciesLabel}
                  </div>
                </div>
                <div className="text-right text-xs font-mono text-slate-400">
                  <div>{p.areaAcres} ac</div>
                  <div>{p.depthMeters}m</div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-[#0b1310]">
                  <div className="text-[10px] text-slate-400">DO</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-cyan-300 mt-0.5">
                    {p.latest?.dissolvedOxygen !== null && p.latest?.dissolvedOxygen !== undefined
                      ? p.latest.dissolvedOxygen.toFixed(1)
                      : '--'}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#0b1310]">
                  <div className="text-[10px] text-slate-400">pH</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-slate-100 mt-0.5">
                    {p.latest?.ph !== null && p.latest?.ph !== undefined ? p.latest.ph.toFixed(2) : '--'}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#0b1310]">
                  <div className="text-[10px] text-slate-400">Temp</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-slate-100 mt-0.5">
                    {p.latest?.temperature !== null && p.latest?.temperature !== undefined
                      ? `${p.latest.temperature.toFixed(1)}°`
                      : '--'}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#0b1310]">
                  <div className="text-[10px] text-slate-400">Aerator</div>
                  <div className={`font-mono text-sm font-semibold mt-0.5 ${p.latest?.aeratorOn ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {p.latest?.aeratorOn === true ? t.status.on : p.latest?.aeratorOn === false ? t.status.off : '--'}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-300 flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                <span>
                  60m DO Est.:{' '}
                  <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                    {p.forecast.do60m !== null ? `${p.forecast.do60m.toFixed(2)} mg/L` : 'Insufficient data'}
                  </span>
                </span>
                <span className="text-slate-400">
                  {pondAlertCount} open alerts
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => {
                    onSelectPond(p.id);
                    onNavigate('overview');
                  }}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30"
                >
                  Select Pond
                </button>
                <button
                  onClick={() => {
                    onSelectPond(p.id);
                    onNavigate('pond3d');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#0d1613] hover:bg-[#14201c] text-slate-200 border border-white/10"
                >
                  <Box className="w-3.5 h-3.5" />
                  3D View
                </button>
                <button
                  onClick={() => {
                    onSelectPond(p.id);
                    onNavigate('alerts');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#0d1613] hover:bg-[#14201c] text-slate-200 border border-white/10"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Alerts
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Comparison Bar Chart */}
      <div className="dragon-surface rounded-xl p-5">
        <h3 className="font-display text-base font-semibold text-slate-100 mb-1">
          Cross-Pond Comparison (DO vs. pH)
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Note: Pond 01 uses real ThingSpeak telemetry when available; Ponds 02–04 are clearly separated DEMO DATA.
        </p>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} stroke="#334155" />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} stroke="#334155" />
              <Tooltip contentStyle={{ backgroundColor: '#0c1512', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="DO" fill="#22d3ee" radius={[4, 4, 0, 0]} name="DO (mg/L)" />
              <Bar dataKey="pH" fill="#22c55e" radius={[4, 4, 0, 0]} name="pH" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

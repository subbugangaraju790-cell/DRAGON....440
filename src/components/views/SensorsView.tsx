import React, { useMemo, useState } from 'react';
import { Download, RefreshCw, AlertTriangle, CheckCircle2, Box, Table2 } from 'lucide-react';
import type { PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { formatDateTimeShort } from '../../utils/validation';
import { Data3DChart } from '../Data3DChart';

interface SensorsViewProps {
  pond: PondProfile;
  resultCount: number;
  onChangeResultCount: (count: number) => void;
  secondsToRefresh: number;
  isRefreshing: boolean;
  onRefresh: () => void;
  t: Translations;
}

export const SensorsView: React.FC<SensorsViewProps> = ({
  pond,
  resultCount,
  onChangeResultCount,
  secondsToRefresh,
  isRefreshing,
  onRefresh,
  t,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'valid' | 'faults'>('all');
  const [dataViewMode, setDataViewMode] = useState<'3d' | 'table'>('3d');

  const rows = useMemo(() => {
    const rev = [...pond.readings].reverse();
    if (filterMode === 'valid') return rev.filter((r) => r.isValid);
    if (filterMode === 'faults') return rev.filter((r) => !r.isValid || r.faults.length > 0);
    return rev;
  }, [pond.readings, filterMode]);

  const faultCount = pond.readings.filter((r) => !r.isValid || r.faults.length > 0).length;

  const exportCsv = () => {
    const header = ['Entry ID', 'Timestamp', 'DO (mg/L)', 'pH', 'Temperature (C)', 'Turbidity (NTU)', 'Aerator', 'Valid', 'Faults'];
    const lines = pond.readings.map((r) => [
      r.entryId,
      r.timestamp ?? '',
      r.dissolvedOxygen ?? '',
      r.ph ?? '',
      r.temperature ?? '',
      r.turbidity ?? '',
      r.aeratorOn === null ? '' : r.aeratorOn ? 'ON' : 'OFF',
      r.isValid ? 'YES' : 'NO',
      `"${r.faults.join('; ')}"`,
    ]);
    const csv = [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dragon-${pond.id}-sensors.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">{t.nav.sensors}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {pond.isSimulated ? t.status.simulation : `ThingSpeak Channel ${pond.channelId} · Fields 1–5 live mapping`}
            {' · '}
            {t.common.autoRefreshIn}: <span className="font-mono tabular-nums text-emerald-400">{secondsToRefresh}s</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={resultCount}
            onChange={(e) => onChangeResultCount(Number(e.target.value))}
            aria-label="History result count"
            className="bg-[#111a16] border border-emerald-500/20 text-xs text-slate-200 rounded-md px-2.5 py-2"
          >
            <option value={25}>25 records</option>
            <option value={50}>50 records</option>
            <option value={100}>100 records</option>
            <option value={250}>250 records</option>
            <option value={500}>500 records</option>
          </select>

          <button
            onClick={exportCsv}
            disabled={pond.readings.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-[#111a16] border border-emerald-500/20 text-slate-200 hover:border-emerald-500/40 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {t.common.exportCsv}
          </button>

          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t.common.refresh}
          </button>
        </div>
      </div>

      {/* Field mapping & diagnostics row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { field: 'Field 1', name: 'Dissolved Oxygen', unit: 'mg/L', bounds: '0–25 mg/L' },
          { field: 'Field 2', name: 'pH Level', unit: 'pH', bounds: '0–14 pH' },
          { field: 'Field 3', name: 'Temperature', unit: '°C', bounds: '-2–55 °C' },
          { field: 'Field 4', name: 'Turbidity', unit: 'NTU', bounds: '0–2000 NTU' },
          { field: 'Field 5', name: 'Aerator Status', unit: '0 / 1', bounds: 'OFF / ON' },
        ].map((m) => (
          <div key={m.field} className="dragon-surface rounded-lg p-3">
            <div className="text-[11px] font-mono text-emerald-400">{m.field}</div>
            <div className="text-xs font-semibold text-slate-100 mt-0.5">{m.name}</div>
            <div className="text-[11px] text-slate-400 mt-1">Valid: {m.bounds}</div>
          </div>
        ))}
      </div>

      {/* Summary, View Mode Toggle & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111a16] border border-emerald-500/25">
            <button
              onClick={() => setDataViewMode('3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                dataViewMode === '3d' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D Data View
            </button>
            <button
              onClick={() => setDataViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                dataViewMode === 'table' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Table View
            </button>
          </div>

          {dataViewMode === 'table' && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111a16] border border-emerald-500/20">
              {(['all', 'valid', 'faults'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    filterMode === mode ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {mode === 'all' ? `All (${pond.readings.length})` : mode === 'valid' ? `Valid (${pond.readings.length - faultCount})` : `Faults / Empty (${faultCount})`}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="text-xs text-slate-400 font-mono tabular-nums">
          {t.common.lastUpdated}: {formatDateTimeShort(pond.lastSuccessfulFetch)}
        </div>
      </div>

      {dataViewMode === '3d' && (
        <Data3DChart readings={pond.readings} pondName={pond.name} isSimulated={pond.isSimulated} />
      )}

      {/* Data table */}
      {dataViewMode === 'table' && (
      <div className="dragon-surface rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0d1613] text-slate-400 border-b border-emerald-500/15">
              <tr>
                <th className="py-3 px-4 font-medium">Entry</th>
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium text-right">DO (mg/L)</th>
                <th className="py-3 px-4 font-medium text-right">pH</th>
                <th className="py-3 px-4 font-medium text-right">Temp (°C)</th>
                <th className="py-3 px-4 font-medium text-right">Turbidity (NTU)</th>
                <th className="py-3 px-4 font-medium text-center">Aerator</th>
                <th className="py-3 px-4 font-medium">Validation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    {pond.connectionError || 'No sensor readings available for this filter.'}
                  </td>
                </tr>
              ) : (
                rows.slice(0, 120).map((r) => (
                  <tr key={`${r.entryId}-${r.timestamp}`} className="hover:bg-white/[0.025]">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">#{r.entryId}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {formatDateTimeShort(r.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-cyan-300 font-medium">
                      {r.dissolvedOxygen !== null ? r.dissolvedOxygen.toFixed(2) : '--'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-200">
                      {r.ph !== null ? r.ph.toFixed(2) : '--'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-200">
                      {r.temperature !== null ? r.temperature.toFixed(1) : '--'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-200">
                      {r.turbidity !== null ? r.turbidity.toFixed(0) : '--'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-center">
                      <span className={r.aeratorOn === true ? 'text-emerald-400 font-semibold' : r.aeratorOn === false ? 'text-slate-400' : 'text-slate-600'}>
                        {r.aeratorOn === null ? '--' : r.aeratorOn ? t.status.on : t.status.off}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      {r.isValid && r.faults.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                        </span>
                      ) : r.isValid ? (
                        <span className="inline-flex items-center gap-1 text-amber-400" title={r.faults.join(', ')}>
                          <AlertTriangle className="w-3.5 h-3.5" /> {r.faults[0]}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-400" title={r.faults.join(', ')}>
                          <AlertTriangle className="w-3.5 h-3.5" /> {r.faults[0] || 'Incomplete'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};

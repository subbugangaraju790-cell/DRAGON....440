import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import type { AccountProfile, HealthStatus, PondProfile, UserRole } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { formatDateTimeShort } from '../../utils/validation';
import { authFetch } from '../../lib/firebase';
import { StatusLabel } from '../StatusLabel';

interface StoreSummary {
  totalReadings: number;
  cleanCount: number;
  partialFaultCount: number;
  invalidCount: number;
  totalSnapshots: number;
  channels: string[];
  oldestTimestamp: string | null;
  newestTimestamp: string | null;
  updatedAt: string;
}

interface StoredReading {
  key: string;
  channelId: string;
  entryId: number;
  timestamp: string | null;
  dissolvedOxygen: number | null;
  ph: number | null;
  temperature: number | null;
  turbidity: number | null;
  aeratorOn: boolean | null;
  faults: string[];
  isValid: boolean;
  storedAt: string;
}

interface StoredSnapshot {
  id: string;
  ownerEmail: string;
  pondId: string;
  pondName: string;
  note: string;
  isSimulated: boolean;
  createdAt: string;
  healthStatus: string;
  healthScore: number | null;
  readings: {
    dissolvedOxygen: number | null;
    ph: number | null;
    temperature: number | null;
    turbidity: number | null;
    aeratorOn: boolean | null;
    timestamp: string | null;
  };
  forecast: {
    do15m: number | null;
    do30m: number | null;
    do60m: number | null;
    slopePerHour: number | null;
    riskLevel: string;
  };
}

interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

interface DbaOverview {
  metrics: {
    totalUsers: number;
    dbaUsers: number;
    totalReadings: number;
    totalSnapshots: number;
  };
  users: AdminUserRow[];
}

interface DataStoreViewProps {
  pond: PondProfile;
  effectiveAeratorOn: boolean;
  account: AccountProfile | null;
  authReady: boolean;
  onOpenAuth: (portal: 'customer' | 'dba') => void;
  t: Translations;
}

function toHealthStatus(value: string): HealthStatus {
  if (value === 'healthy' || value === 'caution' || value === 'critical') return value;
  return 'offline';
}

export const DataStoreView: React.FC<DataStoreViewProps> = ({
  pond,
  effectiveAeratorOn,
  account,
  authReady,
  onOpenAuth,
  t,
}) => {
  const [activeTab, setActiveTab] = useState<'archive' | 'dba'>('archive');
  const [summary, setSummary] = useState<StoreSummary | null>(null);
  const [readings, setReadings] = useState<StoredReading[]>([]);
  const [totalMatched, setTotalMatched] = useState(0);
  const [snapshots, setSnapshots] = useState<StoredSnapshot[]>([]);
  const [dbaOverview, setDbaOverview] = useState<DbaOverview | null>(null);

  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [qualityFilter, setQualityFilter] = useState<'all' | 'clean' | 'faults'>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [exportScope, setExportScope] = useState<'readings' | 'snapshots' | 'full'>('readings');

  const [note, setNote] = useState('');
  const [pruneDays, setPruneDays] = useState<number>(30);
  const [pruneFaultsOnly, setPruneFaultsOnly] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [pruning, setPruning] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isDba = account?.role === 'dba';

  useEffect(() => {
    if (!isDba && activeTab === 'dba') {
      setActiveTab('archive');
    }
  }, [isDba, activeTab]);

  const buildFilterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (channelFilter !== 'all') params.set('channelId', channelFilter);
    if (qualityFilter !== 'all') params.set('filter', qualityFilter);
    if (fromDate) params.set('from', `${fromDate}T00:00:00.000Z`);
    if (toDate) params.set('to', `${toDate}T23:59:59.999Z`);
    return params;
  }, [channelFilter, qualityFilter, fromDate, toDate]);

  const loadArchive = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    try {
      const readParams = buildFilterParams();
      readParams.set('limit', '150');

      const requests: Promise<Response>[] = [
        authFetch('/api/store/summary'),
        authFetch(`/api/store/readings?${readParams.toString()}`),
        authFetch('/api/store/snapshots'),
      ];
      if (account.role === 'dba') {
        requests.push(authFetch('/api/admin/overview'));
      }

      const responses = await Promise.all(requests);
      if (!responses[0].ok || !responses[1].ok || !responses[2].ok) {
        const err = await responses[0].json().catch(() => ({}));
        throw new Error(err.error || 'Unable to load archived records.');
      }

      const [sumData, readData, snapData] = await Promise.all([
        responses[0].json(),
        responses[1].json(),
        responses[2].json(),
      ]);

      setSummary(sumData);
      setReadings(Array.isArray(readData.readings) ? readData.readings : []);
      setTotalMatched(typeof readData.totalMatched === 'number' ? readData.totalMatched : 0);
      setSnapshots(Array.isArray(snapData.snapshots) ? snapData.snapshots : []);

      if (account.role === 'dba' && responses[3]?.ok) {
        setDbaOverview(await responses[3].json());
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load archived records.',
      });
    } finally {
      setLoading(false);
    }
  }, [account, buildFilterParams]);

  useEffect(() => {
    if (account) {
      loadArchive();
    } else {
      setSummary(null);
      setReadings([]);
      setSnapshots([]);
      setDbaOverview(null);
    }
  }, [account, loadArchive]);

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setSavingSnapshot(true);
    setFeedback(null);
    try {
      const resp = await authFetch('/api/store/snapshots', {
        method: 'POST',
        body: JSON.stringify({
          pondId: pond.id,
          pondName: pond.name,
          note: note.trim(),
          isSimulated: pond.isSimulated,
          healthStatus: pond.healthStatus,
          healthScore: pond.healthScore,
          readings: {
            dissolvedOxygen: pond.latest?.dissolvedOxygen ?? null,
            ph: pond.latest?.ph ?? null,
            temperature: pond.latest?.temperature ?? null,
            turbidity: pond.latest?.turbidity ?? null,
            aeratorOn: effectiveAeratorOn,
            timestamp: pond.latest?.timestamp ?? null,
          },
          forecast: {
            do15m: pond.forecast.do15m,
            do30m: pond.forecast.do30m,
            do60m: pond.forecast.do60m,
            slopePerHour: pond.forecast.slopePerHour,
            riskLevel: pond.forecast.riskLevel,
          },
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || 'Could not save snapshot.');
      }
      setNote('');
      setFeedback({ type: 'ok', text: `Saved snapshot for ${pond.name}.` });
      await loadArchive();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save snapshot.',
      });
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleDeleteSnapshot = async (id: string) => {
    setFeedback(null);
    try {
      const resp = await authFetch(`/api/store/snapshots/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || 'Could not delete snapshot.');
      }
      setSnapshots((prev) => prev.filter((s) => s.id !== id));
      setSummary((prev) =>
        prev ? { ...prev, totalSnapshots: Math.max(0, prev.totalSnapshots - 1) } : prev,
      );
      setFeedback({ type: 'ok', text: 'Snapshot removed from archive.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete snapshot.',
      });
    }
  };

  const handleExport = async (format: 'csv' | 'excel' | 'json') => {
    setExportingFormat(format);
    setFeedback(null);
    try {
      const params = buildFilterParams();
      params.set('format', format);
      params.set('scope', exportScope);

      const resp = await authFetch(`/api/store/export?${params.toString()}`);
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `Export failed (HTTP ${resp.status}).`);
      }

      const blob = await resp.blob();
      const disposition = resp.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      const ext = format === 'json' ? 'json' : 'csv';
      const fallbackName = `dragon-aquaculture-${exportScope}-${new Date().toISOString().slice(0, 10)}.${ext}`;
      const filename = match ? match[1] : fallbackName;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setFeedback({ type: 'ok', text: `Downloaded ${filename}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : `Unable to export ${format.toUpperCase()} file.`,
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleRoleToggle = async (target: AdminUserRow, nextRole: UserRole) => {
    setUpdatingUserId(target.id);
    setFeedback(null);
    try {
      const resp = await authFetch(`/api/admin/users/${target.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || 'Could not update role.');
      }
      setFeedback({
        type: 'ok',
        text: `Updated ${target.email} to ${nextRole.toUpperCase()}.`,
      });
      await loadArchive();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update account role.',
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handlePrune = async () => {
    setPruning(true);
    setFeedback(null);
    try {
      const resp = await authFetch(
        `/api/admin/readings/prune?days=${encodeURIComponent(String(pruneDays))}&faultsOnly=${String(pruneFaultsOnly)}`,
        { method: 'DELETE' },
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to prune archived readings.');
      }
      setFeedback({
        type: 'ok',
        text: `Removed ${data.deletedCount ?? 0} ${pruneFaultsOnly ? 'faulted ' : ''}readings older than ${pruneDays} days.`,
      });
      await loadArchive();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Prune operation failed.',
      });
    } finally {
      setPruning(false);
    }
  };

  const clearFilters = () => {
    setChannelFilter('all');
    setQualityFilter('all');
    setFromDate('');
    setToDate('');
  };

  const hasFilters = channelFilter !== 'all' || qualityFilter !== 'all' || Boolean(fromDate) || Boolean(toDate);

  if (!authReady) {
    return (
      <div className="dragon-surface rounded-xl p-12 text-center text-xs text-slate-400">
        Checking sign-in session...
      </div>
    );
  }

  if (!account) {
    return (
      <div className="max-w-3xl mx-auto py-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-slate-100">
            Sign In to Access Data Store
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Choose Customer access to view archived sensor history, save pond snapshots, and export reports — or DBA administration to manage roles and maintenance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="dragon-surface rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
                <User className="w-4 h-4" />
                Customer Login
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-100">
                Pond Operator Access
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Browse ThingSpeak sensor archives, bookmark personal pond check snapshots, and export CSV, Excel, JSON, or printable PDF reports.
              </p>
            </div>
            <button
              onClick={() => onOpenAuth('customer')}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a]"
            >
              Sign In as Customer
            </button>
          </div>

          <div className="dragon-surface rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                DBA Login
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-100">
                Administration Console
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Inspect all operator snapshots, assign Customer or DBA roles, view record counts across tables, and prune old or faulted telemetry.
              </p>
            </div>
            <button
              onClick={() => onOpenAuth('dba')}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-[#031318]"
            >
              Sign In as DBA
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 print-report">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">{t.nav.datastore}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Signed in as <span className="text-slate-200 font-medium">{account.email}</span>
            {' · '}
            <span className={`font-mono font-semibold uppercase ${isDba ? 'text-cyan-300' : 'text-emerald-400'}`}>
              {account.role}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          {isDba && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111a16] border border-emerald-500/20">
              <button
                onClick={() => setActiveTab('archive')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                  activeTab === 'archive'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Archive & Export
              </button>
              <button
                onClick={() => setActiveTab('dba')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                  activeTab === 'dba'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                DBA Console
              </button>
            </div>
          )}

          <button
            onClick={loadArchive}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`print:hidden rounded-lg px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-200 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'dba' && isDba ? (
        <div className="space-y-5">
          {/* DBA KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Accounts</span>
                <Users className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-100">
                {dbaOverview ? dbaOverview.metrics.totalUsers.toLocaleString() : '--'}
              </div>
            </div>

            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>DBA Accounts</span>
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-cyan-300">
                {dbaOverview ? dbaOverview.metrics.dbaUsers.toLocaleString() : '--'}
              </div>
            </div>

            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Sensor Readings</span>
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-100">
                {dbaOverview ? dbaOverview.metrics.totalReadings.toLocaleString() : '--'}
              </div>
            </div>

            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>All Snapshots</span>
                <BookmarkPlus className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-100">
                {dbaOverview ? dbaOverview.metrics.totalSnapshots.toLocaleString() : '--'}
              </div>
            </div>
          </div>

          {/* Account Role Management */}
          <section className="dragon-surface rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-emerald-500/15 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Account Role Management
              </h3>
              <span className="text-[11px] text-slate-500">Customer & DBA permissions</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0d1613] text-slate-400 border-b border-emerald-500/15">
                  <tr>
                    <th className="py-3 px-4 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium">Joined</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {(dbaOverview?.users ?? []).map((u) => {
                    const nextRole: UserRole = u.role === 'dba' ? 'customer' : 'dba';
                    return (
                      <tr key={u.id} className="hover:bg-white/[0.025]">
                        <td className="py-2.5 px-4 font-medium text-slate-100">
                          {u.displayName || '--'}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-300">{u.email}</td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`font-mono font-semibold uppercase ${
                              u.role === 'dba' ? 'text-cyan-300' : 'text-emerald-400'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">
                          {formatDateTimeShort(u.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            onClick={() => handleRoleToggle(u, nextRole)}
                            disabled={updatingUserId === u.id}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#111a16] border border-emerald-500/25 text-slate-200 hover:border-cyan-400/50 disabled:opacity-50"
                          >
                            {updatingUserId === u.id
                              ? 'Updating...'
                              : u.role === 'dba'
                                ? 'Set Customer'
                                : 'Promote to DBA'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Archive Maintenance */}
          <section className="dragon-surface rounded-xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Archive Maintenance
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Remove historical sensor readings older than a retention window to keep reporting fast.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Older than (days)</label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={pruneDays}
                  onChange={(e) => setPruneDays(Math.max(1, Number(e.target.value) || 30))}
                  className="w-28 bg-[#0d1613] border border-emerald-500/20 text-xs font-mono text-slate-200 rounded-md px-3 py-2"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-300 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pruneFaultsOnly}
                  onChange={(e) => setPruneFaultsOnly(e.target.checked)}
                  className="accent-emerald-500"
                />
                Faulted / partial records only
              </label>

              <button
                onClick={handlePrune}
                disabled={pruning}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {pruning ? 'Pruning...' : 'Prune Matching Records'}
              </button>
            </div>
          </section>
        </div>
      ) : (
        <>
          {/* 4 Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Archived Readings</span>
                <Database className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-100">
                {summary ? summary.totalReadings.toLocaleString() : '--'}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 font-mono">
                {summary && summary.channels.length > 0
                  ? `Channels: ${summary.channels.join(', ')}`
                  : 'Awaiting live sync'}
              </div>
            </div>

            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Clean vs Faulted</span>
                <CheckCircle2 className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-2xl font-bold text-emerald-400">
                  {summary ? summary.cleanCount.toLocaleString() : '--'}
                </span>
                <span className="text-xs text-slate-500">/</span>
                <span className="text-lg font-semibold text-amber-400">
                  {summary ? (summary.partialFaultCount + summary.invalidCount).toLocaleString() : '--'}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {summary
                  ? `${summary.partialFaultCount} partial probe faults · ${summary.invalidCount} invalid`
                  : 'Validation status'}
              </div>
            </div>

            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Saved Snapshots</span>
                <BookmarkPlus className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-100">
                {summary ? summary.totalSnapshots.toLocaleString() : '--'}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {isDba ? 'All operator bookmarks' : 'Your personal bookmarks'}
              </div>
            </div>

            <div className="dragon-surface rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Archive Date Span</span>
                <Download className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="mt-2 text-xs font-mono tabular-nums text-slate-200 leading-relaxed">
                {summary?.oldestTimestamp && summary?.newestTimestamp ? (
                  <>
                    <div>{formatDateTimeShort(summary.oldestTimestamp)}</div>
                    <div className="text-emerald-400">→ {formatDateTimeShort(summary.newestTimestamp)}</div>
                  </>
                ) : (
                  <span className="text-slate-500">No archived timestamps yet</span>
                )}
              </div>
            </div>
          </div>

          {/* Export Center & Snapshot Capture */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 print:hidden">
            {/* Export Data Center */}
            <section className="xl:col-span-2 dragon-surface rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">Export Data Center</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Download filtered archives with formula-injection protection and UTF-8 Excel compatibility.
                  </p>
                </div>
                {hasFilters && (
                  <button
                    onClick={clearFilters}
                    className="text-xs text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Scope</label>
                  <select
                    value={exportScope}
                    onChange={(e) => setExportScope(e.target.value as 'readings' | 'snapshots' | 'full')}
                    className="w-full bg-[#0d1613] border border-emerald-500/20 text-xs text-slate-200 rounded-md px-2.5 py-2"
                  >
                    <option value="readings">Sensor Readings</option>
                    <option value="snapshots">Saved Snapshots</option>
                    <option value="full">Full Archive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Channel</label>
                  <select
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="w-full bg-[#0d1613] border border-emerald-500/20 text-xs text-slate-200 rounded-md px-2.5 py-2"
                  >
                    <option value="all">All Channels</option>
                    {(summary?.channels ?? []).map((cid) => (
                      <option key={cid} value={cid}>
                        Channel {cid}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Quality</label>
                  <select
                    value={qualityFilter}
                    onChange={(e) => setQualityFilter(e.target.value as 'all' | 'clean' | 'faults')}
                    className="w-full bg-[#0d1613] border border-emerald-500/20 text-xs text-slate-200 rounded-md px-2.5 py-2"
                  >
                    <option value="all">All Records</option>
                    <option value="clean">Clean Only</option>
                    <option value="faults">Faults / Partial</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full bg-[#0d1613] border border-emerald-500/20 text-xs text-slate-200 rounded-md px-2.5 py-1.5"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full bg-[#0d1613] border border-emerald-500/20 text-xs text-slate-200 rounded-md px-2.5 py-1.5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  onClick={() => handleExport('csv')}
                  disabled={exportingFormat !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a] disabled:opacity-60"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {exportingFormat === 'csv' ? 'Exporting...' : 'CSV (.csv)'}
                </button>

                <button
                  onClick={() => handleExport('excel')}
                  disabled={exportingFormat !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-[#13221c] border border-emerald-500/30 text-emerald-300 hover:border-emerald-400/60 disabled:opacity-60"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {exportingFormat === 'excel' ? 'Exporting...' : 'Excel CSV (UTF-8 BOM)'}
                </button>

                <button
                  onClick={() => handleExport('json')}
                  disabled={exportingFormat !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-[#101c1a] border border-cyan-500/30 text-cyan-300 hover:border-cyan-400/60 disabled:opacity-60"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  {exportingFormat === 'json' ? 'Exporting...' : 'JSON (.json)'}
                </button>

                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#111a16] border border-white/10 text-slate-200 hover:border-emerald-500/30"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
              </div>

              <p className="text-[11px] text-slate-500">
                Showing <span className="font-mono tabular-nums text-slate-300">{totalMatched.toLocaleString()}</span> matching reading records.
                {exportScope === 'full' && ' JSON includes both readings and snapshots; CSV/Excel exports the filtered sensor table.'}
              </p>
            </section>

            {/* Save Pond Snapshot Form */}
            <section className="dragon-surface rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-100">Save Pond Snapshot</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Bookmark current <span className="text-slate-200 font-medium">{pond.name}</span> telemetry and DO forecast.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs font-mono tabular-nums border-t border-white/[0.06] pt-3">
                  <div className="flex justify-between text-slate-400">
                    <span>DO</span>
                    <span className="text-cyan-300">
                      {pond.latest?.dissolvedOxygen !== null && pond.latest?.dissolvedOxygen !== undefined
                        ? `${pond.latest.dissolvedOxygen.toFixed(2)} mg/L`
                        : '--'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>pH</span>
                    <span className="text-slate-200">
                      {pond.latest?.ph !== null && pond.latest?.ph !== undefined
                        ? pond.latest.ph.toFixed(2)
                        : '--'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Temp</span>
                    <span className="text-slate-200">
                      {pond.latest?.temperature !== null && pond.latest?.temperature !== undefined
                        ? `${pond.latest.temperature.toFixed(1)} °C`
                        : '--'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Turb</span>
                    <span className="text-slate-200">
                      {pond.latest?.turbidity !== null && pond.latest?.turbidity !== undefined
                        ? `${pond.latest.turbidity.toFixed(0)} NTU`
                        : '--'}
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className={pond.isSimulated ? 'text-amber-400 font-medium' : 'text-emerald-400 font-medium'}>
                    {pond.isSimulated ? 'SIMULATION DATA' : 'LIVE TELEMETRY'}
                  </span>
                  <span className="text-slate-500 font-mono">
                    Aerator: {effectiveAeratorOn ? 'ON' : 'OFF'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSaveSnapshot} className="space-y-2.5">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={400}
                  placeholder="Operator note (e.g., Post-feeding check)"
                  className="w-full bg-[#0d1613] border border-emerald-500/20 text-xs text-slate-200 placeholder:text-slate-500 rounded-md px-3 py-2 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={savingSnapshot}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a] disabled:opacity-60"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {savingSnapshot ? 'Saving...' : 'Save Snapshot'}
                </button>
              </form>
            </section>
          </div>

          {/* Saved Snapshots List */}
          <section className="dragon-surface rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-emerald-500/15 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Saved Snapshots ({snapshots.length})
              </h3>
              <span className="text-[11px] text-slate-500">Most recent first</span>
            </div>

            {snapshots.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-400">
                No snapshots saved yet. Use the form above to bookmark key pond checks.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-semibold text-slate-100">{snap.pondName}</span>
                        <StatusLabel
                          status={toHealthStatus(snap.healthStatus)}
                          label={snap.healthStatus.toUpperCase()}
                          compact
                        />
                        <span className={`font-mono text-[11px] ${snap.isSimulated ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {snap.isSimulated ? 'SIMULATION' : 'LIVE'}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-500">
                          {formatDateTimeShort(snap.createdAt)}
                        </span>
                        {isDba && snap.ownerEmail && (
                          <span className="text-[11px] font-mono text-slate-400">{snap.ownerEmail}</span>
                        )}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-300 flex flex-wrap gap-x-4 gap-y-0.5">
                        <span>DO: {snap.readings.dissolvedOxygen !== null ? `${snap.readings.dissolvedOxygen.toFixed(2)} mg/L` : '--'}</span>
                        <span>pH: {snap.readings.ph !== null ? snap.readings.ph.toFixed(2) : '--'}</span>
                        <span>Temp: {snap.readings.temperature !== null ? `${snap.readings.temperature.toFixed(1)} °C` : '--'}</span>
                        <span>Turb: {snap.readings.turbidity !== null ? `${snap.readings.turbidity.toFixed(0)} NTU` : '--'}</span>
                        <span>Aerator: {snap.readings.aeratorOn === null ? '--' : snap.readings.aeratorOn ? 'ON' : 'OFF'}</span>
                        <span className="text-cyan-300">
                          DO +60m: {snap.forecast.do60m !== null ? `${snap.forecast.do60m.toFixed(2)} mg/L` : '--'}
                        </span>
                      </div>
                      {snap.note && (
                        <p className="text-xs text-slate-400 truncate max-w-2xl">{snap.note}</p>
                      )}
                    </div>

                    <button
                      onClick={() => handleDeleteSnapshot(snap.id)}
                      aria-label={`Delete snapshot for ${snap.pondName}`}
                      className="print:hidden p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Archived Sensor Readings Table */}
          <section className="dragon-surface rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-emerald-500/15 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Archived Sensor Readings
              </h3>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                Showing {readings.length} of {totalMatched.toLocaleString()} matched (latest 150)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#0d1613] text-slate-400 border-b border-emerald-500/15">
                  <tr>
                    <th className="py-3 px-4 font-medium">Entry</th>
                    <th className="py-3 px-4 font-medium">Channel</th>
                    <th className="py-3 px-4 font-medium">Timestamp</th>
                    <th className="py-3 px-4 font-medium text-right">DO (mg/L)</th>
                    <th className="py-3 px-4 font-medium text-right">pH</th>
                    <th className="py-3 px-4 font-medium text-right">Temp (°C)</th>
                    <th className="py-3 px-4 font-medium text-right">Turbidity (NTU)</th>
                    <th className="py-3 px-4 font-medium text-center">Aerator</th>
                    <th className="py-3 px-4 font-medium">Validation / Faults</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {readings.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-slate-400">
                        {loading ? 'Loading archived readings...' : 'No archived sensor readings match the current filters.'}
                      </td>
                    </tr>
                  ) : (
                    readings.map((r) => (
                      <tr key={r.key} className="hover:bg-white/[0.025]">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">#{r.entryId}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-300">{r.channelId}</td>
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
                          <span
                            className={
                              r.aeratorOn === true
                                ? 'text-emerald-400 font-semibold'
                                : r.aeratorOn === false
                                  ? 'text-slate-400'
                                  : 'text-slate-600'
                            }
                          >
                            {r.aeratorOn === null ? '--' : r.aeratorOn ? t.status.on : t.status.off}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {r.isValid && r.faults.length === 0 ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Clean
                            </span>
                          ) : r.isValid ? (
                            <span className="inline-flex items-center gap-1 text-amber-400" title={r.faults.join('; ')}>
                              <AlertTriangle className="w-3.5 h-3.5" /> {r.faults[0]}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-400" title={r.faults.join('; ')}>
                              <AlertTriangle className="w-3.5 h-3.5" /> {r.faults[0] || 'Invalid'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

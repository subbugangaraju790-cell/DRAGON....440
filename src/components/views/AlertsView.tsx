import React, { useMemo, useState } from 'react';
import { Check, Search, Send } from 'lucide-react';
import type { AlertSeverity, Language, PondAlert } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { formatDateTimeShort } from '../../utils/validation';
import { StatusLabel } from '../StatusLabel';

interface AlertsViewProps {
  alerts: PondAlert[];
  language: Language;
  onAcknowledge: (id: string) => void;
  telegramConfigured: boolean;
  t: Translations;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  alerts,
  language,
  onAcknowledge,
  telegramConfigured,
  t,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [query, setQuery] = useState('');
  const [tgStatus, setTgStatus] = useState<string | null>(null);
  const [sendingTg, setSendingTg] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter((a) => {
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        a.pondName.toLowerCase().includes(q) ||
        a.title[language].toLowerCase().includes(q) ||
        a.description[language].toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [alerts, severityFilter, query, language]);

  const sendTelegramTest = async () => {
    setSendingTg(true);
    setTgStatus(null);
    try {
      const top = alerts.find((a) => !a.acknowledged) ?? alerts[0];
      const msg = top
        ? `${top.pondName}: ${top.title.en}\n${top.description.en}`
        : 'Test alert from Dragon Aquaculture dashboard.';
      const res = await fetch('/api/telegram/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      setTgStatus(res.ok ? `Sent at ${formatDateTimeShort(data.sentAt)}` : data.error || 'Failed to send.');
    } catch {
      setTgStatus('Network error contacting Telegram backend endpoint.');
    } finally {
      setSendingTg(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">{t.alerts.title}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Active threshold violations, sensor disconnect checks, and optional server-side Telegram dispatch.
          </p>
        </div>

        <button
          onClick={sendTelegramTest}
          disabled={sendingTg}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#111a16] hover:bg-[#17231e] text-cyan-300 border border-cyan-500/30 disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          {t.alerts.sendTelegram}
        </button>
      </div>

      {/* Telegram security note */}
      <div className="px-4 py-2.5 rounded-lg bg-[#101815] border border-emerald-500/15 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
        <span>
          Telegram Backend Relay:{' '}
          <strong className={telegramConfigured ? 'text-emerald-400' : 'text-amber-300'}>
            {telegramConfigured ? 'Configured via server env' : 'Not configured (set TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID on server)'}
          </strong>
        </span>
        {tgStatus && <span className="font-mono text-cyan-300">{tgStatus}</span>}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#111a16] border border-emerald-500/20">
          {(['all', 'critical', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                severityFilter === sev ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {t.alerts[sev]}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.common.search}
            className="w-full pl-8 pr-3 py-1.5 rounded-md bg-[#111a16] border border-emerald-500/20 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
        </div>
      </div>

      {/* Alert List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="dragon-surface rounded-xl py-12 text-center text-xs text-slate-400">
            {t.alerts.noAlerts}
          </div>
        ) : (
          filtered.map((a) => (
            <div
              key={a.id}
              className={`dragon-surface rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                a.acknowledged ? 'opacity-65' : ''
              }`}
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <StatusLabel
                    status={a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'caution' : 'offline'}
                    label={t.alerts[a.severity]}
                  />
                  <span className="text-slate-600">·</span>
                  <span className="font-semibold text-slate-200">{a.pondName}</span>
                  {a.isSimulated && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-amber-300 font-medium">{t.status.demoData}</span>
                    </>
                  )}
                  <span className="text-slate-600">·</span>
                  <span className="font-mono text-slate-400">{formatDateTimeShort(a.timestamp)}</span>
                </div>

                <h3 className="text-sm font-semibold text-slate-100">{a.title[language]}</h3>
                <p className="text-xs text-slate-300">{a.description[language]}</p>
                <p className="text-xs text-emerald-300/90">Action: {a.action[language]}</p>
                {a.readingSummary && (
                  <p className="text-[11px] font-mono text-cyan-300">{a.readingSummary}</p>
                )}
              </div>

              <button
                onClick={() => onAcknowledge(a.id)}
                disabled={a.acknowledged}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                  a.acknowledged
                    ? 'bg-emerald-500/10 text-emerald-400 cursor-default'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-[#04120a]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {a.acknowledged ? t.common.acknowledged : t.common.acknowledge}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { Monitor, RefreshCw, Wind } from 'lucide-react';
import type { Language, PondAlert, PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { buildAdvisorIssues } from '../../utils/advisor';
import { formatRelativeTime } from '../../utils/validation';
import { DragonLogo } from '../DragonLogo';
import { StatusLabel } from '../StatusLabel';

interface MobileFarmerViewProps {
  pond: PondProfile;
  alerts: PondAlert[];
  effectiveAeratorOn: boolean;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onRefresh: () => void;
  onExit: () => void;
  t: Translations;
}

export const MobileFarmerView: React.FC<MobileFarmerViewProps> = ({
  pond,
  alerts,
  effectiveAeratorOn,
  language,
  onChangeLanguage,
  onRefresh,
  onExit,
  t,
}) => {
  const latest = pond.latest;
  const issues = buildAdvisorIssues(pond).slice(0, 2);
  const recentAlerts = alerts.filter((a) => a.pondId === pond.id).slice(0, 3);

  return (
    <div className="min-h-screen bg-[#070b09] py-6 px-4 flex flex-col items-center">
      {/* Exit bar */}
      <div className="w-full max-w-[420px] flex items-center justify-between mb-4">
        <span className="text-xs text-slate-400">{t.common.farmerMobileView}</span>
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#111a16] border border-emerald-500/25 text-emerald-300"
        >
          <Monitor className="w-3.5 h-3.5" />
          {t.common.exitMobileView}
        </button>
      </div>

      {/* Mobile Frame */}
      <div className="w-full max-w-[420px] rounded-[28px] border-2 border-emerald-500/25 bg-[#0a110e] overflow-hidden shadow-2xl">
        {/* Top Mobile Header */}
        <div className="px-5 py-4 border-b border-emerald-500/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <DragonLogo className="w-8 h-8" />
            <div>
              <div className="font-display text-sm font-bold text-slate-100">{pond.name}</div>
              <div className="text-[11px] text-emerald-400">
                {pond.isSimulated ? t.status.simulation : t.status.live}
              </div>
            </div>
          </div>

          <button
            onClick={onRefresh}
            className="w-10 h-10 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300"
            aria-label={t.common.refresh}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5">
          {/* Language Pills */}
          <div className="grid grid-cols-3 gap-2">
            {(['en', 'te', 'hi'] as Language[]).map((lang) => (
              <button
                key={lang}
                onClick={() => onChangeLanguage(lang)}
                className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                  language === lang
                    ? 'bg-emerald-500 text-[#04120a] border-emerald-400'
                    : 'bg-[#111a16] text-slate-300 border-white/10'
                }`}
              >
                {lang === 'en' ? 'English' : lang === 'te' ? 'తెలుగు' : 'हिन्दी'}
              </button>
            ))}
          </div>

          {/* Big Health Banner */}
          <div className="p-5 rounded-2xl bg-[#111c17] border border-emerald-500/25 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-400">{t.mobile.quickStatus}</div>
              <div className="mt-1">
                <StatusLabel status={pond.healthStatus} label={t.status[pond.healthStatus]} />
              </div>
              <div className="text-[11px] font-mono text-slate-400 mt-1">
                {formatRelativeTime(pond.lastUpdated)}
              </div>
            </div>
            <div className="font-mono tabular-nums text-4xl font-bold text-slate-50">
              {pond.healthScore !== null ? pond.healthScore : '--'}
            </div>
          </div>

          {/* Large Readable Sensor Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#111a16] border border-white/[0.08]">
              <div className="text-xs text-slate-400">{t.kpis.do}</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-cyan-300 mt-1">
                {latest?.dissolvedOxygen !== null && latest?.dissolvedOxygen !== undefined
                  ? latest.dissolvedOxygen.toFixed(2)
                  : '--'}
              </div>
              <div className="text-[11px] text-slate-500">mg/L</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#111a16] border border-white/[0.08]">
              <div className="text-xs text-slate-400">{t.kpis.ph}</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-slate-100 mt-1">
                {latest?.ph !== null && latest?.ph !== undefined ? latest.ph.toFixed(2) : '--'}
              </div>
              <div className="text-[11px] text-slate-500">pH</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#111a16] border border-white/[0.08]">
              <div className="text-xs text-slate-400">{t.kpis.temperature}</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-amber-300 mt-1">
                {latest?.temperature !== null && latest?.temperature !== undefined
                  ? latest.temperature.toFixed(1)
                  : '--'}
              </div>
              <div className="text-[11px] text-slate-500">°C</div>
            </div>
            <div className="p-4 rounded-2xl bg-[#111a16] border border-white/[0.08]">
              <div className="text-xs text-slate-400">{t.kpis.aeratorStatus}</div>
              <div className={`font-display text-2xl font-bold mt-1 flex items-center gap-1.5 ${effectiveAeratorOn ? 'text-emerald-400' : 'text-slate-300'}`}>
                <Wind className={`w-5 h-5 ${effectiveAeratorOn ? 'animate-spin' : ''}`} />
                {effectiveAeratorOn ? t.status.on : t.status.off}
              </div>
              <div className="text-[11px] text-slate-500">
                {pond.forecast.do30m !== null ? `30m est: ${pond.forecast.do30m.toFixed(1)}` : 'No forecast'}
              </div>
            </div>
          </div>

          {/* Recommendations */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-200">{t.mobile.recommendations}</h3>
            {issues.map((i) => (
              <div key={i.id} className="p-3.5 rounded-xl bg-[#101916] border border-emerald-500/20">
                <div className="text-xs font-semibold text-emerald-300">{i.title[language]}</div>
                <div className="text-xs text-slate-300 mt-1 leading-relaxed">{i.action[language]}</div>
              </div>
            ))}
          </div>

          {/* Recent Alerts */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-200">{t.mobile.recentAlerts}</h3>
            {recentAlerts.length === 0 ? (
              <div className="text-xs text-slate-400 py-3">{t.alerts.noAlerts}</div>
            ) : (
              recentAlerts.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-[#151112] border border-rose-500/25">
                  <div className="text-xs font-semibold text-rose-300">{a.title[language]}</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{a.description[language]}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

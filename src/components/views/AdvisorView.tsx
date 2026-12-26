import React, { useState } from 'react';
import { AlertTriangle, BookOpen, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import type { Language, PondProfile } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { buildAdvisorIssues } from '../../utils/advisor';

interface AdvisorViewProps {
  pond: PondProfile;
  language: Language;
  t: Translations;
}

export const AdvisorView: React.FC<AdvisorViewProps> = ({ pond, language, t }) => {
  const issues = buildAdvisorIssues(pond);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const runDeepAnalysis = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/advisor/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pondName: pond.name,
          species: pond.speciesLabel,
          language,
          isSimulated: pond.isSimulated,
          readings: pond.latest,
          forecast: {
            do15m: pond.forecast.do15m,
            do30m: pond.forecast.do30m,
            do60m: pond.forecast.do60m,
            slopePerHour: pond.forecast.slopePerHour,
          },
          thresholds: {
            doWarn: pond.thresholds.doWarnMin,
            doCritical: pond.thresholds.doCriticalMin,
            phMin: pond.thresholds.phMin,
            phMax: pond.thresholds.phMax,
            tempMin: pond.thresholds.tempMin,
            tempMax: pond.thresholds.tempMax,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'Unable to reach AI advisor endpoint.');
      } else {
        setAiAnalysis(data.analysis);
      }
    } catch {
      setAiError('Network error calling server-side AI advisor.');
    } finally {
      setAiLoading(false);
    }
  };

  const priorityColor = (p: string) => {
    if (p === 'P1') return 'text-rose-400 border-rose-500/40 bg-rose-500/10';
    if (p === 'P2') return 'text-amber-400 border-amber-500/40 bg-amber-500/10';
    if (p === 'P3') return 'text-cyan-400 border-cyan-500/35 bg-cyan-500/10';
    return 'text-emerald-400 border-emerald-500/35 bg-emerald-500/10';
  };

  const cats = t.advisor.categories;
  const categoryList = [cats.waterQuality, cats.probiotics, cats.sanitation, cats.parasites, cats.disease, cats.veterinary];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-100">{t.advisor.title}</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t.advisor.subtitle} · {pond.name}
          </p>
        </div>

        <button
          onClick={runDeepAnalysis}
          disabled={aiLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a] transition-colors disabled:opacity-60"
        >
          {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {aiLoading ? t.advisor.analyzing : t.advisor.runAiButton}
        </button>
      </div>

      {/* Mandatory veterinary disclaimer */}
      <div className="px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
        <span>{t.common.veterinaryWarning}</span>
      </div>

      {/* Optional Gemini synthesis output */}
      {aiError && (
        <div className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{aiError}</span>
        </div>
      )}

      {aiAnalysis && (
        <div className="dragon-surface rounded-xl p-5 border-cyan-500/35">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <Sparkles className="w-4 h-4" />
              <span>AI Synthesis ({language.toUpperCase()})</span>
            </div>
            <button onClick={() => setAiAnalysis(null)} className="text-xs text-slate-400 hover:text-slate-200">
              Dismiss
            </button>
          </div>
          <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">{aiAnalysis}</div>
        </div>
      )}

      {/* Deterministic Diagnostic Cards */}
      <div className="grid grid-cols-1 gap-4">
        {issues.map((item) => (
          <div key={item.id} className="dragon-surface rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded border ${priorityColor(item.priority)}`}>
                  {item.priority}
                </span>
                <h3 className="font-display text-base font-semibold text-slate-100">{item.title[language]}</h3>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {t.advisor.riskLevel}: <span className="text-slate-200 uppercase">{item.riskLevel}</span>
              </span>
            </div>

            <div className="grid md:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-400 font-medium mb-1">{t.advisor.possibleCause}</div>
                <p className="text-slate-200 leading-relaxed">{item.cause[language]}</p>
              </div>
              <div>
                <div className="text-slate-400 font-medium mb-1">{t.advisor.recommendedAction}</div>
                <p className="text-emerald-200 leading-relaxed">{item.action[language]}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-400 max-w-2xl">{item.explanation[language]}</span>
              <span className="font-mono text-cyan-300">{item.supportingReadings}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Educational Management Categories */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-400" />
          <h3 className="font-display text-base font-semibold text-slate-100">{t.advisor.educationTitle}</h3>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categoryList.map((cat) => (
            <div key={cat.title} className="dragon-surface rounded-xl p-4">
              <h4 className="text-sm font-semibold text-emerald-300">{cat.title}</h4>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{cat.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

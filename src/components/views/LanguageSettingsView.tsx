import React from 'react';
import { Globe, Smartphone } from 'lucide-react';
import type { Language } from '../../types/aquaculture';
import type { Translations } from '../../i18n/translations';
import { TRANSLATIONS } from '../../i18n/translations';

interface LanguageSettingsViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onOpenFarmerMobile: () => void;
  t: Translations;
}

const LANGUAGES: { code: Language; native: string; english: string; region: string }[] = [
  { code: 'en', native: 'English', english: 'English', region: 'Global Aquaculture Standard' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu', region: 'Andhra Pradesh & Telangana shrimp/fish farms' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', region: 'Pan-India inland & freshwater aquaculture' },
];

export const LanguageSettingsView: React.FC<LanguageSettingsViewProps> = ({
  language,
  onChangeLanguage,
  onOpenFarmerMobile,
  t,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-100">{t.nav.language} Settings</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          All navigation labels, critical warnings, AI advisory recommendations, and mobile views update immediately.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {LANGUAGES.map((lang) => {
          const active = language === lang.code;
          return (
            <button
              key={lang.code}
              onClick={() => onChangeLanguage(lang.code)}
              className={`dragon-surface rounded-xl p-5 text-left transition-colors ${
                active ? '!border-emerald-400/65 bg-[#12201b]' : 'dragon-surface-hover'
              }`}
            >
              <div className="flex items-center justify-between">
                <Globe className={`w-5 h-5 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                <span className="font-mono text-xs uppercase text-slate-400">{lang.code}</span>
              </div>
              <div className="font-display text-xl font-bold text-slate-50 mt-3">{lang.native}</div>
              <div className="text-xs text-slate-300 mt-0.5">{lang.english}</div>
              <div className="text-[11px] text-slate-400 mt-2">{lang.region}</div>
            </button>
          );
        })}
      </div>

      {/* Live Preview */}
      <div className="dragon-surface rounded-xl p-5 space-y-3">
        <div className="text-sm font-semibold text-slate-100">Active Translation Preview ({language.toUpperCase()})</div>
        <div className="grid md:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-lg bg-[#0b1310] border border-white/[0.06] space-y-1.5">
            <div className="font-semibold text-emerald-300">{TRANSLATIONS[language].brandName}</div>
            <div className="text-slate-400">{TRANSLATIONS[language].tagline}</div>
            <div className="text-slate-200 pt-1">{TRANSLATIONS[language].projectTitle}</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#0b1310] border border-amber-500/20 space-y-1.5">
            <div className="font-semibold text-amber-300">Safety Notice Sample</div>
            <div className="text-slate-300 leading-relaxed">{TRANSLATIONS[language].common.veterinaryWarning}</div>
          </div>
        </div>

        <button
          onClick={onOpenFarmerMobile}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a]"
        >
          <Smartphone className="w-4 h-4" />
          Open {t.common.farmerMobileView}
        </button>
      </div>
    </div>
  );
};

import React from 'react';
import { Menu, RefreshCw, ShieldCheck, Smartphone, User } from 'lucide-react';
import type { AccountProfile, Language, NavSection, PondProfile } from '../types/aquaculture';
import type { Translations } from '../i18n/translations';

interface TopBarProps {
  activeSection: NavSection;
  ponds: PondProfile[];
  activePond: PondProfile;
  onSelectPond: (id: string) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  secondsToRefresh: number;
  onOpenMobileMenu: () => void;
  onToggleFarmerMobileView: () => void;
  account: AccountProfile | null;
  onOpenAuth: (portal?: 'customer' | 'dba') => void;
  t: Translations;
}

const LANG_OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  ponds,
  activePond,
  onSelectPond,
  language,
  onChangeLanguage,
  onRefresh,
  isRefreshing,
  secondsToRefresh,
  onOpenMobileMenu,
  onToggleFarmerMobileView,
  account,
  onOpenAuth,
  t,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 bg-[#0a100d]/95 border-b border-emerald-500/15 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile menu button + Section breadcrumb + Pond selector */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 text-slate-300 hover:text-emerald-400 rounded-md"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display text-sm sm:text-base font-semibold text-slate-100 whitespace-nowrap truncate">
            {t.nav[activeSection]}
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
          <select
            value={activePond.id}
            onChange={(e) => onSelectPond(e.target.value)}
            aria-label={t.common.activePond}
            className="hidden sm:block bg-[#111a16] border border-emerald-500/20 text-slate-200 text-xs font-medium rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            {ponds.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.isSimulated ? t.status.demoData : 'TS ' + p.channelId})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right: Refresh cadence + Language switcher + Mobile field view + Refresh action */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <span className="hidden xl:inline text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
          {activePond.isSimulated ? t.status.simulation : t.status.live}
          {' · '}
          {secondsToRefresh}s
        </span>

        {/* Language Segmented Selector */}
        <div className="flex items-center p-0.5 rounded-md bg-[#111a16] border border-emerald-500/20" role="group" aria-label="Language selection">
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              onClick={() => onChangeLanguage(opt.code)}
              className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                language === opt.code
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          onClick={onToggleFarmerMobileView}
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-emerald-300 bg-[#111a16] border border-emerald-500/20 hover:border-emerald-500/40 transition-colors whitespace-nowrap"
          title={t.common.farmerMobileView}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{t.common.farmerMobileView}</span>
        </button>

        <button
          onClick={() => onOpenAuth('customer')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
            account?.role === 'dba'
              ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300 hover:border-cyan-400/60'
              : account
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:border-emerald-400/60'
                : 'bg-[#111a16] border-emerald-500/20 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/40'
          }`}
          title={account ? `${account.email} (${account.role.toUpperCase()})` : 'Customer / DBA Sign-In'}
        >
          {account?.role === 'dba' ? (
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <User className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {account ? (account.role === 'dba' ? 'DBA' : 'Customer') : 'Sign In'}
          </span>
        </button>

        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-[#04120a] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{t.common.refresh}</span>
        </button>
      </div>
    </header>
  );
};

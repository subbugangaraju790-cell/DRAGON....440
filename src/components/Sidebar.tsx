import React from 'react';
import {
  Activity,
  Bell,
  Box,
  Cpu,
  Database,
  Globe,
  Grid,
  LayoutDashboard,
  LineChart,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  TrendingUp,
  Wind,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/aquaculture';
import type { Translations } from '../i18n/translations';
import { DragonLogo } from './DragonLogo';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  t: Translations;
  unacknowledgedAlerts: number;
}

const NAV_ITEMS: { id: NavSection; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', icon: LayoutDashboard },
  { id: 'pond3d', icon: Box },
  { id: 'hardware3d', icon: Cpu },
  { id: 'sensors', icon: Activity },
  { id: 'prediction', icon: TrendingUp },
  { id: 'advisor', icon: Sparkles },
  { id: 'aerator', icon: Wind },
  { id: 'multipond', icon: Grid },
  { id: 'analytics', icon: LineChart },
  { id: 'datastore', icon: Database },
  { id: 'alerts', icon: Bell },
  { id: 'language', icon: Globe },
  { id: 'config', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  t,
  unacknowledgedAlerts,
}) => {
  const content = (
    <div className="flex flex-col h-full bg-[#0a100d] border-r border-emerald-500/15">
      {/* Brand Header */}
      <div className={`flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-4'} h-16 border-b border-emerald-500/15 shrink-0`}>
        <button
          onClick={() => {
            onSelect('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 rounded-md"
        >
          <DragonLogo className="w-8 h-8 shrink-0" />
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-wide text-slate-100 truncate">
                DRAGON
              </div>
              <div className="text-[11px] font-medium tracking-wider text-emerald-400 truncate">
                AQUACULTURE
              </div>
            </div>
          )}
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-100 rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ id, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              onClick={() => {
                onSelect(id);
                onCloseMobile();
              }}
              title={collapsed ? t.nav[id] : undefined}
              className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                {!collapsed && <span className="truncate">{t.nav[id]}</span>}
              </span>
              {!collapsed && id === 'alerts' && unacknowledgedAlerts > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-rose-400">
                  {unacknowledgedAlerts}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Collapse Control (Desktop) */}
      <div className="hidden lg:flex items-center justify-between px-3 py-3 border-t border-emerald-500/15 shrink-0">
        {!collapsed && (
          <span className="text-[11px] text-slate-500 tracking-wide truncate">
            {t.tagline}
          </span>
        )}
        <button
          onClick={onToggleCollapse}
          className="p-1.5 text-slate-400 hover:text-emerald-400 rounded-md transition-colors ml-auto"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-[width] duration-200 ${collapsed ? 'w-[68px]' : 'w-[240px]'}`}>
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <aside className="relative w-[260px] max-w-[82vw] h-full z-10">{content}</aside>
        </div>
      )}
    </>
  );
};

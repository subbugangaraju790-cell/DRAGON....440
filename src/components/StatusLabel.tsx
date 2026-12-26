import React from 'react';
import type { HealthStatus } from '../types/aquaculture';

interface StatusLabelProps {
  status: HealthStatus;
  label: string;
  compact?: boolean;
}

const STYLES: Record<HealthStatus, { text: string; glyph: string }> = {
  healthy: { text: 'text-emerald-400', glyph: '●' },
  caution: { text: 'text-amber-400', glyph: '▲' },
  critical: { text: 'text-rose-400', glyph: '✖' },
  offline: { text: 'text-slate-400', glyph: '○' },
};

export const StatusLabel: React.FC<StatusLabelProps> = ({ status, label, compact = false }) => {
  const s = STYLES[status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${compact ? 'text-xs' : 'text-xs'} ${s.text}`}>
      <span aria-hidden="true" className="text-[10px] leading-none">{s.glyph}</span>
      <span>{label}</span>
    </span>
  );
};

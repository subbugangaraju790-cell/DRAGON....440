import type { HealthStatus, SensorReading, ThresholdProfile } from '../types/aquaculture';

export function evaluateMetricStatus(
  metric: 'do' | 'ph' | 'temp' | 'turbidity',
  value: number | null,
  thresholds: ThresholdProfile
): HealthStatus {
  if (value === null || !Number.isFinite(value)) return 'offline';

  switch (metric) {
    case 'do':
      if (value < thresholds.doCriticalMin) return 'critical';
      if (value < thresholds.doWarnMin) return 'caution';
      return 'healthy';
    case 'ph':
      if (value < thresholds.phMin - thresholds.phWarnMargin || value > thresholds.phMax + thresholds.phWarnMargin) {
        return 'critical';
      }
      if (value < thresholds.phMin || value > thresholds.phMax) {
        return 'caution';
      }
      return 'healthy';
    case 'temp':
      if (value < thresholds.tempMin - thresholds.tempWarnMargin || value > thresholds.tempMax + thresholds.tempWarnMargin) {
        return 'critical';
      }
      if (value < thresholds.tempMin || value > thresholds.tempMax) {
        return 'caution';
      }
      return 'healthy';
    case 'turbidity':
      if (value >= thresholds.turbidityCritical) return 'critical';
      if (value >= thresholds.turbidityWarn) return 'caution';
      return 'healthy';
  }
}

/**
 * Computes a transparent pond health status and index strictly from
 * configured species thresholds. Returns null score when no sensors exist.
 */
export function evaluatePondHealth(
  latest: SensorReading | null,
  thresholds: ThresholdProfile
): { status: HealthStatus; score: number | null } {
  if (!latest) return { status: 'offline', score: null };

  const statuses: { weight: number; status: HealthStatus }[] = [
    { weight: 0.45, status: evaluateMetricStatus('do', latest.dissolvedOxygen, thresholds) },
    { weight: 0.22, status: evaluateMetricStatus('ph', latest.ph, thresholds) },
    { weight: 0.18, status: evaluateMetricStatus('temp', latest.temperature, thresholds) },
    { weight: 0.15, status: evaluateMetricStatus('turbidity', latest.turbidity, thresholds) },
  ];

  const active = statuses.filter((s) => s.status !== 'offline');
  if (active.length === 0) return { status: 'offline', score: null };

  let totalWeight = 0;
  let weightedSum = 0;
  for (const item of active) {
    totalWeight += item.weight;
    const pts = item.status === 'healthy' ? 100 : item.status === 'caution' ? 68 : 28;
    weightedSum += pts * item.weight;
  }

  const score = Math.round(weightedSum / totalWeight);
  const hasCritical = active.some((s) => s.status === 'critical');
  const hasCaution = active.some((s) => s.status === 'caution');

  const status: HealthStatus = hasCritical ? 'critical' : hasCaution ? 'caution' : 'healthy';
  return { status, score };
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Never';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Invalid';
  const diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec < 0) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatClockTime(iso: string | null): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTimeShort(iso: string | null): string {
  if (!iso) return '--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isStaleTimestamp(iso: string | null, thresholdMinutes = 15): boolean {
  if (!iso) return true;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts > thresholdMinutes * 60 * 1000;
}

export function getTrendDirection(current: number | null, previous: number | null, epsilon = 0.03): 'up' | 'down' | 'flat' | 'none' {
  if (current === null || previous === null) return 'none';
  const diff = current - previous;
  if (Math.abs(diff) <= epsilon) return 'flat';
  return diff > 0 ? 'up' : 'down';
}

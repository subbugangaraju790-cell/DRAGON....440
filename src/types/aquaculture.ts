export type Language = 'en' | 'te' | 'hi';

export type NavSection =
  | 'overview'
  | 'pond3d'
  | 'hardware3d'
  | 'sensors'
  | 'prediction'
  | 'advisor'
  | 'aerator'
  | 'multipond'
  | 'analytics'
  | 'datastore'
  | 'alerts'
  | 'language'
  | 'config';

export type HealthStatus = 'healthy' | 'caution' | 'critical' | 'offline';

export type UserRole = 'customer' | 'dba';

export interface AccountProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
}

export interface SensorReading {
  entryId: number;
  timestamp: string | null;
  dissolvedOxygen: number | null; // Field 1 (mg/L)
  ph: number | null;              // Field 2 (pH)
  temperature: number | null;     // Field 3 (°C)
  turbidity: number | null;       // Field 4 (NTU)
  aeratorOn: boolean | null;      // Field 5 (0/1)
  raw?: {
    field1: string | null;
    field2: string | null;
    field3: string | null;
    field4: string | null;
    field5: string | null;
  };
  faults: string[];
  isValid: boolean;
}

export interface ThresholdProfile {
  id: string;
  name: string;
  species: string;
  stage: string;
  note: string;
  doHealthyMin: number;
  doWarnMin: number;
  doCriticalMin: number;
  doAeratorOn: number;
  doAeratorOff: number;
  phMin: number;
  phMax: number;
  phWarnMargin: number;
  tempMin: number;
  tempMax: number;
  tempWarnMargin: number;
  turbidityWarn: number;
  turbidityCritical: number;
}

export interface AeratorProtectionConfig {
  mode: 'auto' | 'manual';
  simulatedControlEnabled: boolean;
  simulatedRelayOn: boolean;
  minOnMinutes: number;
  startupGraceSeconds: number;
  faultFailsafeOn: boolean;
}

export interface AeratorLogEntry {
  id: string;
  timestamp: string;
  pondId: string;
  state: 'ON' | 'OFF';
  source: 'esp32-thingspeak' | 'simulation';
  reason: string;
  durationMinutes?: number;
}

export interface ForecastPoint {
  label: string;
  timestamp: string;
  actualDO: number | null;
  predictedDO: number | null;
  lowerBound: number | null;
  upperBound: number | null;
  isForecast: boolean;
}

export interface BacktestMetrics {
  sampleSize: number;
  mae: number;
  rmse: number;
  rSquared: number | null;
  points: { timestamp: string; actual: number; predicted: number }[];
}

export interface DOForecastResult {
  sufficientData: boolean;
  validPointCount: number;
  requiredPoints: number;
  method: 'linear_regression_damped' | 'insufficient_data';
  currentDO: number | null;
  slopePerHour: number | null;
  do15m: number | null;
  do30m: number | null;
  do60m: number | null;
  residualStdDev: number | null;
  riskLevel: 'low' | 'moderate' | 'high' | 'unknown';
  trendLabel: 'rising' | 'stable' | 'falling' | 'rapidly_falling' | 'unknown';
  minutesToCritical: number | null;
  minutesToWarning: number | null;
  explanation: {
    en: string;
    te: string;
    hi: string;
  };
  series: ForecastPoint[];
  backtest: BacktestMetrics | null;
}

export type AlertSeverity = 'critical' | 'warning' | 'info';
export type AlertCategory =
  | 'low_do'
  | 'abnormal_ph'
  | 'temperature'
  | 'turbidity'
  | 'sensor_disconnected'
  | 'aerator_malfunction'
  | 'cloud_disconnected';

export interface PondAlert {
  id: string;
  pondId: string;
  pondName: string;
  category: AlertCategory;
  severity: AlertSeverity;
  timestamp: string;
  title: Record<Language, string>;
  description: Record<Language, string>;
  action: Record<Language, string>;
  readingSummary?: string;
  acknowledged: boolean;
  isSimulated: boolean;
}

export interface PondProfile {
  id: string;
  name: string;
  code: string;
  areaAcres: number;
  depthMeters: number;
  speciesLabel: string;
  isRealChannel: boolean;
  channelId?: string;
  isSimulated: boolean;
  connectionState: 'connected' | 'offline' | 'error' | 'loading' | 'demo';
  connectionError?: string | null;
  lastUpdated: string | null;
  lastSuccessfulFetch: string | null;
  readings: SensorReading[];
  latest: SensorReading | null;
  previous: SensorReading | null;
  healthStatus: HealthStatus;
  healthScore: number | null;
  thresholds: ThresholdProfile;
  forecast: DOForecastResult;
}

export interface AdvisorIssue {
  id: string;
  priority: 'P1' | 'P2' | 'P3' | 'OK';
  riskLevel: 'critical' | 'high' | 'moderate' | 'low';
  title: Record<Language, string>;
  cause: Record<Language, string>;
  action: Record<Language, string>;
  explanation: Record<Language, string>;
  supportingReadings: string;
}

export const SPECIES_PRESETS: ThresholdProfile[] = [
  {
    id: 'vannamei-growout',
    name: 'Pacific White Shrimp (Grow-Out)',
    species: 'Litopenaeus vannamei',
    stage: 'Grow-out (DOC 35–110)',
    note: 'Demonstration profile. Adjust to match your farm salinity, stocking density, and local extension guidelines.',
    doHealthyMin: 5.5,
    doWarnMin: 5.0,
    doCriticalMin: 4.0,
    doAeratorOn: 4.0,
    doAeratorOff: 7.5,
    phMin: 7.5,
    phMax: 8.5,
    phWarnMargin: 0.3,
    tempMin: 26,
    tempMax: 32,
    tempWarnMargin: 1.5,
    turbidityWarn: 80,
    turbidityCritical: 140,
  },
  {
    id: 'monodon-growout',
    name: 'Black Tiger Shrimp (Grow-Out)',
    species: 'Penaeus monodon',
    stage: 'Grow-out',
    note: 'Higher nocturnal DO sensitivity; verify morning lows with calibrated optical probes.',
    doHealthyMin: 5.5,
    doWarnMin: 4.8,
    doCriticalMin: 4.0,
    doAeratorOn: 4.2,
    doAeratorOff: 7.5,
    phMin: 7.5,
    phMax: 8.4,
    phWarnMargin: 0.3,
    tempMin: 26,
    tempMax: 31,
    tempWarnMargin: 1.5,
    turbidityWarn: 75,
    turbidityCritical: 130,
  },
  {
    id: 'rohu-catla',
    name: 'Indian Major Carps (Rohu / Catla)',
    species: 'Labeo rohita / Catla catla',
    stage: 'Fingerling to Market',
    note: 'Freshwater earthen pond baseline. Tune turbidity targets to natural plankton bloom Secchi depth.',
    doHealthyMin: 5.0,
    doWarnMin: 4.5,
    doCriticalMin: 3.5,
    doAeratorOn: 4.0,
    doAeratorOff: 7.5,
    phMin: 7.0,
    phMax: 8.5,
    phWarnMargin: 0.35,
    tempMin: 24,
    tempMax: 32,
    tempWarnMargin: 2.0,
    turbidityWarn: 100,
    turbidityCritical: 180,
  },
  {
    id: 'tilapia-intensive',
    name: 'Nile Tilapia (Intensive)',
    species: 'Oreochromis niloticus',
    stage: 'Grow-out',
    note: 'Broad tolerance profile; sustain aeration during heavy feeding cycles and cloudy afternoons.',
    doHealthyMin: 4.8,
    doWarnMin: 4.0,
    doCriticalMin: 3.0,
    doAeratorOn: 4.0,
    doAeratorOff: 7.5,
    phMin: 6.8,
    phMax: 8.6,
    phWarnMargin: 0.35,
    tempMin: 25,
    tempMax: 32,
    tempWarnMargin: 2.0,
    turbidityWarn: 120,
    turbidityCritical: 200,
  },
];

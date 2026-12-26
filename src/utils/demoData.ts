import type { SensorReading } from '../types/aquaculture';

// Deterministic pseudo-random helper so demo ponds look steady across renders
function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

/**
 * Generates clearly labeled synthetic sensor history for DEMO ponds
 * (Ponds 02–04) or when the operator explicitly turns on Simulation Mode.
 */
export function generateSimulatedReadings(
  variant: 'pond1_sim' | 'pond2' | 'pond3' | 'pond4',
  count = 48
): SensorReading[] {
  const now = Date.now();
  const intervalMs = 5 * 60 * 1000; // 5-minute spacing

  const params = {
    pond1_sim: { baseDO: 5.4, doTrend: -0.025, basePh: 7.9, baseTemp: 29.2, baseTurb: 56, seed: 11 },
    pond2: { baseDO: 6.4, doTrend: 0.01, basePh: 8.05, baseTemp: 28.6, baseTurb: 42, seed: 23 },
    pond3: { baseDO: 4.5, doTrend: -0.03, basePh: 7.55, baseTemp: 31.1, baseTurb: 92, seed: 37 },
    pond4: { baseDO: 3.9, doTrend: -0.018, basePh: 8.45, baseTemp: 32.3, baseTurb: 118, seed: 53 },
  }[variant];

  const feeds: SensorReading[] = [];
  for (let i = 0; i < count; i++) {
    const idxFromEnd = count - 1 - i;
    const timestamp = new Date(now - idxFromEnd * intervalMs).toISOString();
    const wave = Math.sin((i / 10) + params.seed);
    const n1 = seededNoise(params.seed + i * 1.1) * 0.18;
    const n2 = seededNoise(params.seed + i * 2.3) * 0.08;
    const n3 = seededNoise(params.seed + i * 3.7) * 0.35;
    const n4 = seededNoise(params.seed + i * 4.9) * 6;

    const doVal = Number(
      Math.max(2.6, Math.min(9.5, params.baseDO + wave * 0.38 + (i - count * 0.6) * params.doTrend + n1)).toFixed(2)
    );
    const phVal = Number(
      Math.max(6.5, Math.min(9.2, params.basePh + Math.sin(i / 14) * 0.18 + n2)).toFixed(2)
    );
    const tempVal = Number(
      Math.max(22, Math.min(36, params.baseTemp + Math.cos(i / 16) * 0.8 + n3)).toFixed(1)
    );
    const turbVal = Number(Math.max(15, Math.min(220, params.baseTurb + Math.sin(i / 12) * 8 + n4)).toFixed(0));
    const aeratorOn = doVal < 5.2 || variant === 'pond4';

    feeds.push({
      entryId: i + 1,
      timestamp,
      dissolvedOxygen: doVal,
      ph: phVal,
      temperature: tempVal,
      turbidity: turbVal,
      aeratorOn,
      raw: {
        field1: String(doVal),
        field2: String(phVal),
        field3: String(tempVal),
        field4: String(turbVal),
        field5: aeratorOn ? '1' : '0',
      },
      faults: [],
      isValid: true,
    });
  }
  return feeds;
}

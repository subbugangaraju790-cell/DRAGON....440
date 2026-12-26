import type {
  BacktestMetrics,
  DOForecastResult,
  ForecastPoint,
  SensorReading,
  ThresholdProfile,
} from '../types/aquaculture';

const REQUIRED_POINTS = 6;

interface XY {
  tMin: number; // minutes relative to first point in window
  y: number;
  timestamp: string;
}

function fitLinearRegression(points: XY[]): { slope: number; intercept: number; stdErr: number } {
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;

  for (const p of points) {
    sumX += p.tMin;
    sumY += p.y;
    sumXX += p.tMin * p.tMin;
    sumXY += p.tMin * p.y;
  }

  const denom = n * sumXX - sumX * sumX;
  const slope = Math.abs(denom) > 1e-9 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;

  let sse = 0;
  for (const p of points) {
    const pred = intercept + slope * p.tMin;
    const err = p.y - pred;
    sse += err * err;
  }

  const stdErr = n > 2 ? Math.sqrt(sse / (n - 2)) : 0;
  return { slope, intercept, stdErr };
}

function computeBacktest(allValid: XY[]): BacktestMetrics | null {
  if (allValid.length < 14) return null;

  const points: { timestamp: string; actual: number; predicted: number }[] = [];
  const startIdx = Math.max(8, allValid.length - 16);

  for (let i = startIdx; i < allValid.length; i++) {
    const train = allValid.slice(Math.max(0, i - 12), i);
    const { slope, intercept } = fitLinearRegression(train);
    const target = allValid[i];
    // Damped one-step extrapolation from trailing regression window
    const lastTrain = train[train.length - 1];
    const dt = Math.min(Math.max(target.tMin - lastTrain.tMin, 0), 60);
    const rawPred = intercept + slope * (lastTrain.tMin + dt * 0.9);
    const clamped = Math.min(Math.max(rawPred, 0), 20);
    points.push({
      timestamp: target.timestamp,
      actual: Number(target.y.toFixed(2)),
      predicted: Number(clamped.toFixed(2)),
    });
  }

  if (points.length < 4) return null;

  let absErrSum = 0;
  let sqErrSum = 0;
  const meanActual = points.reduce((s, p) => s + p.actual, 0) / points.length;
  let ssTot = 0;

  for (const p of points) {
    const e = p.actual - p.predicted;
    absErrSum += Math.abs(e);
    sqErrSum += e * e;
    ssTot += (p.actual - meanActual) * (p.actual - meanActual);
  }

  const mae = absErrSum / points.length;
  const rmse = Math.sqrt(sqErrSum / points.length);
  const rSquared = ssTot > 1e-6 ? 1 - sqErrSum / ssTot : null;

  return {
    sampleSize: points.length,
    mae: Number(mae.toFixed(3)),
    rmse: Number(rmse.toFixed(3)),
    rSquared: rSquared !== null ? Number(rSquared.toFixed(3)) : null,
    points,
  };
}

function emptyInsufficient(count: number, currentDO: number | null): DOForecastResult {
  return {
    sufficientData: false,
    validPointCount: count,
    requiredPoints: REQUIRED_POINTS,
    method: 'insufficient_data',
    currentDO,
    slopePerHour: null,
    do15m: null,
    do30m: null,
    do60m: null,
    residualStdDev: null,
    riskLevel: 'unknown',
    trendLabel: 'unknown',
    minutesToCritical: null,
    minutesToWarning: null,
    explanation: {
      en: 'Insufficient historical data for reliable AI prediction. At least 6 valid, timestamped DO readings are required to compute a statistical baseline.',
      te: 'నమ్మదగిన AI అంచనా కోసం తగినంత చారిత్రక డేటా లేదు. కనీసం 6 సరైన DO రీడింగ్స్ అవసరం.',
      hi: 'विश्वसनीय AI पूर्वानुमान के लिए पर्याप्त ऐतिहासिक डेटा उपलब्ध नहीं है। कम से कम 6 वैध DO रीडिंग आवश्यक हैं।',
    },
    series: [],
    backtest: null,
  };
}

/**
 * Computes transparent linear regression + damped extrapolation DO forecasts
 * from validated historical readings only. Rejects invalid/faulted records.
 */
export function computeDOForecast(
  readings: SensorReading[],
  thresholds: ThresholdProfile
): DOForecastResult {
  // Sort ascending by timestamp, strictly filter out faults and missing DO
  const validReadings = readings
    .filter(
      (r) =>
        r.isValid &&
        r.timestamp !== null &&
        r.dissolvedOxygen !== null &&
        Number.isFinite(r.dissolvedOxygen) &&
        r.dissolvedOxygen >= 0 &&
        r.dissolvedOxygen <= 25
    )
    .sort((a, b) => Date.parse(a.timestamp!) - Date.parse(b.timestamp!));

  if (validReadings.length < REQUIRED_POINTS) {
    const lastDO = validReadings.length > 0 ? validReadings[validReadings.length - 1].dissolvedOxygen : null;
    return emptyInsufficient(validReadings.length, lastDO);
  }

  const originMs = Date.parse(validReadings[0].timestamp!);
  const allXY: XY[] = validReadings.map((r) => ({
    tMin: (Date.parse(r.timestamp!) - originMs) / 60000,
    y: r.dissolvedOxygen!,
    timestamp: r.timestamp!,
  }));

  // Fit on the trailing window (up to 24 readings) for responsive short-term slope
  const windowXY = allXY.slice(-24);
  const baseT = windowXY[0].tMin;
  const shiftedWindow: XY[] = windowXY.map((p) => ({
    tMin: p.tMin - baseT,
    y: p.y,
    timestamp: p.timestamp,
  }));

  // Check time span sanity — avoid division by zero if all timestamps identical
  const spanMin = shiftedWindow[shiftedWindow.length - 1].tMin;
  if (spanMin < 0.25) {
    return emptyInsufficient(validReadings.length, validReadings[validReadings.length - 1].dissolvedOxygen);
  }

  const { slope, stdErr } = fitLinearRegression(shiftedWindow);
  const lastPoint = shiftedWindow[shiftedWindow.length - 1];
  const lastAbsMs = Date.parse(lastPoint.timestamp);
  const currentDO = Number(lastPoint.y.toFixed(2));
  const slopePerHour = Number((slope * 60).toFixed(2));

  // Damped extrapolation anchored at latest measured reading to prevent jump artifacts
  const damp = (dtMin: number) => dtMin / (1 + dtMin / 180);
  const clampDO = (v: number) => Number(Math.min(Math.max(v, 0.2), 18).toFixed(2));

  const predictAt = (dtMin: number) => {
    const mean = clampDO(currentDO + slope * damp(dtMin));
    const uncertainty = Math.max(0.12, stdErr * Math.sqrt(1 + dtMin / Math.max(spanMin, 15)));
    return {
      mean,
      lower: Number(Math.max(0, mean - 1.64 * uncertainty).toFixed(2)),
      upper: Number(Math.min(20, mean + 1.64 * uncertainty).toFixed(2)),
    };
  };

  const p15 = predictAt(15);
  const p30 = predictAt(30);
  const p60 = predictAt(60);

  let trendLabel: DOForecastResult['trendLabel'] = 'stable';
  if (slopePerHour <= -0.6) trendLabel = 'rapidly_falling';
  else if (slopePerHour <= -0.15) trendLabel = 'falling';
  else if (slopePerHour >= 0.15) trendLabel = 'rising';

  let minutesToCritical: number | null = null;
  let minutesToWarning: number | null = null;
  if (slope < -0.001) {
    if (currentDO > thresholds.doCriticalMin) {
      const m = (currentDO - thresholds.doCriticalMin) / Math.abs(slope);
      if (m <= 360) minutesToCritical = Math.round(m);
    } else {
      minutesToCritical = 0;
    }
    if (currentDO > thresholds.doWarnMin) {
      const m = (currentDO - thresholds.doWarnMin) / Math.abs(slope);
      if (m <= 360) minutesToWarning = Math.round(m);
    } else {
      minutesToWarning = 0;
    }
  } else if (currentDO < thresholds.doCriticalMin) {
    minutesToCritical = 0;
  }

  let riskLevel: DOForecastResult['riskLevel'] = 'low';
  if (currentDO < thresholds.doCriticalMin || p30.mean < thresholds.doCriticalMin || (minutesToCritical !== null && minutesToCritical <= 45)) {
    riskLevel = 'high';
  } else if (currentDO < thresholds.doWarnMin || p60.mean < thresholds.doWarnMin || slopePerHour <= -0.45) {
    riskLevel = 'moderate';
  }

  // Build chart series (last 20 historical + anchor + 15/30/45/60 min forecast)
  const historySlice = windowXY.slice(-18);
  const series: ForecastPoint[] = historySlice.map((p) => {
    const d = new Date(p.timestamp);
    return {
      label: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: p.timestamp,
      actualDO: Number(p.y.toFixed(2)),
      predictedDO: null,
      lowerBound: null,
      upperBound: null,
      isForecast: false,
    };
  });

  // Bridge last measured point into forecast line
  if (series.length > 0) {
    const tail = series[series.length - 1];
    tail.predictedDO = tail.actualDO;
    tail.lowerBound = tail.actualDO;
    tail.upperBound = tail.actualDO;
  }

  for (const offset of [15, 30, 45, 60]) {
    const pred = predictAt(offset);
    const futureTs = new Date(lastAbsMs + offset * 60000).toISOString();
    series.push({
      label: `+${offset}m`,
      timestamp: futureTs,
      actualDO: null,
      predictedDO: pred.mean,
      lowerBound: pred.lower,
      upperBound: pred.upper,
      isForecast: true,
    });
  }

  const backtest = computeBacktest(allXY);

  const enText =
    riskLevel === 'high'
      ? `DO is ${currentDO.toFixed(2)} mg/L with a trend of ${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L per hour. Estimated 30-min DO is ${p30.mean.toFixed(2)} mg/L, risking breach of the ${thresholds.doCriticalMin.toFixed(1)} mg/L critical threshold. Verify aerator operation and sensor calibration immediately.`
      : riskLevel === 'moderate'
        ? `DO is ${currentDO.toFixed(2)} mg/L (${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L/hr). Estimated 60-min DO is ${p60.mean.toFixed(2)} mg/L. Monitor closely against the ${thresholds.doWarnMin.toFixed(1)} mg/L warning threshold.`
        : `DO is stable at ${currentDO.toFixed(2)} mg/L (${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L/hr). Estimated 60-min DO is ${p60.mean.toFixed(2)} mg/L, staying above the configured warning level.`;

  const teText =
    riskLevel === 'high'
      ? `DO ${currentDO.toFixed(2)} mg/L వద్ద ఉంది (మార్పు: ${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L/గం). 30 నిమిషాల అంచనా DO ${p30.mean.toFixed(2)} mg/L — ప్రమాద స్థాయి (${thresholds.doCriticalMin.toFixed(1)} mg/L) దాటే అవకాశం ఉంది. వెంటనే ఏరేటర్ మరియు DO ప్రోబ్‌ను తనిఖీ చేయండి.`
      : riskLevel === 'moderate'
        ? `DO ${currentDO.toFixed(2)} mg/L (${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L/గం). 60 నిమిషాల అంచనా ${p60.mean.toFixed(2)} mg/L. జాగ్రత్తగా పర్యవేక్షించండి.`
        : `DO ${currentDO.toFixed(2)} mg/L వద్ద స్థిరంగా ఉంది. 60 నిమిషాల అంచనా ${p60.mean.toFixed(2)} mg/L, సురక్షిత స్థాయిలోనే ఉంది.`;

  const hiText =
    riskLevel === 'high'
      ? `DO ${currentDO.toFixed(2)} mg/L है (दर: ${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L/घंटा)। 30 मिनट का अनुमान ${p30.mean.toFixed(2)} mg/L है, जो गंभीर सीमा (${thresholds.doCriticalMin.toFixed(1)} mg/L) से नीचे जा सकता है। तुरंत एरेटर और DO सेंसर जांचें।`
      : riskLevel === 'moderate'
        ? `DO ${currentDO.toFixed(2)} mg/L है (${slopePerHour >= 0 ? '+' : ''}${slopePerHour.toFixed(2)} mg/L/घंटा)। 60 मिनट का अनुमान ${p60.mean.toFixed(2)} mg/L है। कड़ी निगरानी रखें।`
        : `DO ${currentDO.toFixed(2)} mg/L पर स्थिर है। 60 मिनट का अनुमान ${p60.mean.toFixed(2)} mg/L है।`;

  return {
    sufficientData: true,
    validPointCount: validReadings.length,
    requiredPoints: REQUIRED_POINTS,
    method: 'linear_regression_damped',
    currentDO,
    slopePerHour,
    do15m: p15.mean,
    do30m: p30.mean,
    do60m: p60.mean,
    residualStdDev: Number(stdErr.toFixed(3)),
    riskLevel,
    trendLabel,
    minutesToCritical,
    minutesToWarning,
    explanation: { en: enText, te: teText, hi: hiText },
    series,
    backtest,
  };
}

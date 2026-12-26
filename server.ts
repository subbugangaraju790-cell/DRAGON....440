import dotenv from 'dotenv';
dotenv.config();

import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createSnapshotRecord,
  deleteSnapshotRecord,
  getDbaMetrics,
  getOrCreateUser,
  getStoreSummary,
  getUserByUid,
  listAllUsers,
  listSnapshotRecords,
  pruneReadingsOlderThan,
  queryReadings,
  updateUserRoleById,
  upsertSensorReadings,
  type NormalizedFeedInput,
  type UserRole,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '2mb' }));

interface DbAuthRequest extends AuthRequest {
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    displayName: string;
    role: UserRole;
  };
}

// Resolve Firebase identity to PostgreSQL user record
async function attachDbUser(req: DbAuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = req.user?.uid;
    if (!uid) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const email = req.user?.email ?? '';
    const displayName =
      typeof req.user?.name === 'string' && req.user.name.trim().length > 0
        ? req.user.name.trim()
        : email.split('@')[0] || 'Operator';
    const user = await getOrCreateUser(uid, email, displayName);
    req.dbUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      role: user.role === 'dba' ? 'dba' : 'customer',
    };
    next();
  } catch (error) {
    console.error('Failed to resolve user profile:', error);
    res.status(500).json({ error: 'Unable to load account profile. Please try again.' });
  }
}

// Require DBA role from authoritative PostgreSQL users table
function requireDba(req: DbAuthRequest, res: Response, next: NextFunction): void {
  if (!req.dbUser || req.dbUser.role !== 'dba') {
    res.status(403).json({ error: 'DBA privileges are required for this action.' });
    return;
  }
  next();
}

// CSV cell sanitizer preventing spreadsheet formula injection
function csvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  const safe =
    /^[=+\-@\t\r]/.test(str) && !/^-?\d+(\.\d+)?$/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

// Shared Gemini client (server-side only)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'dragon-aquaculture', timestamp: new Date().toISOString() });
});

// Safe configuration status (never exposes actual keys or tokens)
app.get('/api/config/status', (_req: Request, res: Response) => {
  const hasServerThingSpeakKey = Boolean(
    process.env.THINGSPEAK_READ_API_KEY && process.env.THINGSPEAK_READ_API_KEY.trim().length > 0,
  );
  const hasTelegram = Boolean(
    process.env.TELEGRAM_BOT_TOKEN &&
      process.env.TELEGRAM_BOT_TOKEN.trim().length > 0 &&
      process.env.TELEGRAM_CHAT_ID &&
      process.env.TELEGRAM_CHAT_ID.trim().length > 0,
  );
  const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  res.json({
    defaultChannelId: process.env.THINGSPEAK_CHANNEL_ID || '3613220',
    hasServerThingSpeakKey,
    hasTelegram,
    hasGemini,
  });
});

// Authenticated account profile (returns authoritative Customer or DBA role)
app.get('/api/auth/me', requireAuth, attachDbUser, (req: DbAuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

interface RawThingSpeakFeed {
  created_at?: string;
  entry_id?: number;
  field1?: string | null;
  field2?: string | null;
  field3?: string | null;
  field4?: string | null;
  field5?: string | null;
}

function parseNumericField(raw: string | null | undefined, min: number, max: number): number | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return null;
  if (num < min || num > max) return null;
  return Number(num.toFixed(3));
}

function parseAeratorField(raw: string | null | undefined): boolean | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toLowerCase();
  if (s === '1' || s === 'on' || s === 'true' || s === 'running') return true;
  if (s === '0' || s === 'off' || s === 'false' || s === 'stopped') return false;
  const n = Number(s);
  if (Number.isFinite(n)) return n >= 0.5;
  return null;
}

// Strict SSRF-safe ThingSpeak proxy route + automatic PostgreSQL archiving
app.post('/api/thingspeak/fetch', async (req: Request, res: Response) => {
  try {
    const rawChannel = String(req.body?.channelId ?? process.env.THINGSPEAK_CHANNEL_ID ?? '3613220').trim();
    if (!/^\d{1,12}$/.test(rawChannel)) {
      res.status(400).json({ error: 'Invalid ThingSpeak Channel ID. Expected numeric digits only.' });
      return;
    }

    const rawResults = Number(req.body?.results ?? 100);
    const results = Number.isFinite(rawResults) ? Math.min(Math.max(Math.floor(rawResults), 1), 8000) : 100;

    const clientReadKey = typeof req.body?.readApiKey === 'string' ? req.body.readApiKey.trim() : '';
    const effectiveKey = clientReadKey || (process.env.THINGSPEAK_READ_API_KEY || '').trim();

    if (effectiveKey && !/^[A-Za-z0-9]{8,32}$/.test(effectiveKey)) {
      res.status(400).json({ error: 'Read API Key format is invalid. Use alphanumeric characters only.' });
      return;
    }

    const baseUrl = new URL(`https://api.thingspeak.com/channels/${rawChannel}/feeds.json`);
    baseUrl.searchParams.set('results', String(results));
    if (effectiveKey) {
      baseUrl.searchParams.set('api_key', effectiveKey);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const upstream = await fetch(baseUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!upstream.ok) {
      const status = upstream.status;
      if (status === 400 || status === 401 || status === 403 || status === 404) {
        res.status(status).json({
          error:
            status === 404
              ? `ThingSpeak channel ${rawChannel} not found or private. Verify Channel ID and enter a valid Read API Key.`
              : `ThingSpeak rejected the request (HTTP ${status}). Verify your Read API Key.`,
          requiresKey: !effectiveKey,
          channelId: rawChannel,
        });
        return;
      }
      res.status(502).json({
        error: `ThingSpeak upstream error (HTTP ${status}).`,
        channelId: rawChannel,
      });
      return;
    }

    const text = await upstream.text();
    if (text.trim() === '-1') {
      res.status(401).json({
        error: 'ThingSpeak returned -1 (unauthorized or invalid Read API Key).',
        requiresKey: true,
        channelId: rawChannel,
      });
      return;
    }

    const json = JSON.parse(text) as {
      channel?: {
        id?: number;
        name?: string;
        description?: string;
        updated_at?: string;
        last_entry_id?: number;
        field1?: string;
        field2?: string;
        field3?: string;
        field4?: string;
        field5?: string;
      };
      feeds?: RawThingSpeakFeed[];
    };

    const rawFeeds = Array.isArray(json.feeds) ? json.feeds : [];
    const normalized: NormalizedFeedInput[] = rawFeeds.map((f, idx) => {
      const doVal = parseNumericField(f.field1, 0, 25);
      const phVal = parseNumericField(f.field2, 0, 14);
      const tempVal = parseNumericField(f.field3, -2, 55);
      const turbVal = parseNumericField(f.field4, 0, 2000);
      const aeratorVal = parseAeratorField(f.field5);

      const faults: string[] = [];
      if (f.field1 !== null && f.field1 !== undefined && String(f.field1).trim() !== '' && doVal === null) {
        faults.push(`DO fault/out of bounds (raw: ${f.field1})`);
      }
      if (f.field2 !== null && f.field2 !== undefined && String(f.field2).trim() !== '' && phVal === null) {
        faults.push(
          String(f.field2).trim().startsWith('-1')
            ? 'pH probe disconnected (-1)'
            : `pH out of bounds (raw: ${f.field2})`,
        );
      }
      if (f.field3 !== null && f.field3 !== undefined && String(f.field3).trim() !== '' && tempVal === null) {
        faults.push(`Temp fault/out of bounds (raw: ${f.field3})`);
      }
      if (f.field4 !== null && f.field4 !== undefined && String(f.field4).trim() !== '' && turbVal === null) {
        faults.push(`Turbidity fault/out of bounds (raw: ${f.field4})`);
      }

      const timestamp = f.created_at && !Number.isNaN(Date.parse(f.created_at)) ? f.created_at : null;
      const hasAnyValidSensor =
        doVal !== null || phVal !== null || tempVal !== null || turbVal !== null;

      return {
        entryId: typeof f.entry_id === 'number' ? f.entry_id : idx + 1,
        timestamp,
        dissolvedOxygen: doVal,
        ph: phVal,
        temperature: tempVal,
        turbidity: turbVal,
        aeratorOn: aeratorVal,
        raw: {
          field1: f.field1 ?? null,
          field2: f.field2 ?? null,
          field3: f.field3 ?? null,
          field4: f.field4 ?? null,
          field5: f.field5 ?? null,
        },
        faults,
        isValid: timestamp !== null && hasAnyValidSensor,
      };
    });

    // Archive unique readings into PostgreSQL without blocking live feed response on transient error
    let newlyStoredCount = 0;
    try {
      newlyStoredCount = await upsertSensorReadings(rawChannel, normalized);
    } catch (dbErr) {
      console.error('Background archive to PostgreSQL failed:', dbErr);
    }

    res.json({
      channel: json.channel ?? { id: Number(rawChannel) },
      fetchedAt: new Date().toISOString(),
      usedReadKey: Boolean(effectiveKey),
      keySource: clientReadKey ? 'session' : process.env.THINGSPEAK_READ_API_KEY ? 'server-env' : 'public',
      totalFeeds: normalized.length,
      validFeeds: normalized.filter((x) => x.isValid).length,
      newlyStoredCount,
      feeds: normalized,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(isAbort ? 504 : 500).json({
      error: isAbort
        ? 'Timed out while contacting ThingSpeak API (10s limit).'
        : 'Unable to reach ThingSpeak API. Check network connectivity and Channel ID.',
    });
  }
});

// ============================================================
// Authenticated PostgreSQL Data Store & Export Endpoints
// ============================================================
app.get('/api/store/summary', requireAuth, attachDbUser, async (req: DbAuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const summary = await getStoreSummary(dbUser.id, dbUser.role === 'dba');
    res.json(summary);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load archive summary.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/store/readings', requireAuth, attachDbUser, async (req: DbAuthRequest, res: Response) => {
  try {
    const channelId = typeof req.query.channelId === 'string' ? req.query.channelId : undefined;
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const rawLimit = Number(req.query.limit ?? 150);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 150;

    const data = await queryReadings({ channelId, filter, from, to, limit }, 2000);
    res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to query archived readings.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/store/snapshots', requireAuth, attachDbUser, async (req: DbAuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const snapshots = await listSnapshotRecords(dbUser.id, dbUser.role === 'dba');
    res.json({ snapshots });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load snapshots.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/store/snapshots', requireAuth, attachDbUser, async (req: DbAuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const body = req.body ?? {};
    const pondId = String(body.pondId ?? 'pond-1').slice(0, 40);
    const pondName = String(body.pondName ?? 'Pond 01').slice(0, 80);
    const note = String(body.note ?? '').trim().slice(0, 400);
    const isSimulated = Boolean(body.isSimulated);

    const snapshot = await createSnapshotRecord({
      snapshotCode: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: dbUser.id,
      ownerEmail: dbUser.email,
      pondId,
      pondName,
      note,
      isSimulated,
      healthStatus: String(body.healthStatus ?? 'offline').slice(0, 20),
      healthScore: typeof body.healthScore === 'number' && Number.isFinite(body.healthScore) ? body.healthScore : null,
      dissolvedOxygen: typeof body.readings?.dissolvedOxygen === 'number' ? body.readings.dissolvedOxygen : null,
      ph: typeof body.readings?.ph === 'number' ? body.readings.ph : null,
      temperature: typeof body.readings?.temperature === 'number' ? body.readings.temperature : null,
      turbidity: typeof body.readings?.turbidity === 'number' ? body.readings.turbidity : null,
      aeratorOn: typeof body.readings?.aeratorOn === 'boolean' ? body.readings.aeratorOn : null,
      readingTimestamp: typeof body.readings?.timestamp === 'string' ? body.readings.timestamp : null,
      do15m: typeof body.forecast?.do15m === 'number' ? body.forecast.do15m : null,
      do30m: typeof body.forecast?.do30m === 'number' ? body.forecast.do30m : null,
      do60m: typeof body.forecast?.do60m === 'number' ? body.forecast.do60m : null,
      slopePerHour: typeof body.forecast?.slopePerHour === 'number' ? body.forecast.slopePerHour : null,
      riskLevel: String(body.forecast?.riskLevel ?? 'unknown').slice(0, 20),
    });

    res.status(201).json({ snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save snapshot.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/store/snapshots/:id', requireAuth, attachDbUser, async (req: DbAuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const targetCode = String(req.params.id ?? '');
    const deleted = await deleteSnapshotRecord(targetCode, dbUser.id, dbUser.role === 'dba');
    if (!deleted) {
      res.status(404).json({ error: 'Snapshot not found or not authorized to delete.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete snapshot.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/store/export', requireAuth, attachDbUser, async (req: DbAuthRequest, res: Response) => {
  try {
    const dbUser = req.dbUser!;
    const isDba = dbUser.role === 'dba';
    const format = String(req.query.format ?? 'csv').toLowerCase();
    const scope = String(req.query.scope ?? 'readings').toLowerCase();
    const channelId = typeof req.query.channelId === 'string' ? req.query.channelId : undefined;
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    const dateTag = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
      const [readingData, snapshotList] = await Promise.all([
        scope === 'snapshots'
          ? Promise.resolve({ readings: [], totalMatched: 0, returned: 0 })
          : queryReadings({ channelId, filter, from, to, limit: 10000 }, 10000),
        scope === 'readings' ? Promise.resolve([]) : listSnapshotRecords(dbUser.id, isDba),
      ]);

      const payload =
        scope === 'snapshots'
          ? { exportedAt: new Date().toISOString(), scope: 'snapshots', snapshots: snapshotList }
          : scope === 'full'
            ? {
                exportedAt: new Date().toISOString(),
                scope: 'full',
                totalReadings: readingData.totalMatched,
                totalSnapshots: snapshotList.length,
                readings: readingData.readings,
                snapshots: snapshotList,
              }
            : {
                exportedAt: new Date().toISOString(),
                scope: 'readings',
                readings: readingData.readings,
              };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="dragon-aquaculture-${scope}-${dateTag}.json"`);
      res.send(JSON.stringify(payload, null, 2));
      return;
    }

    // CSV / Excel-compatible UTF-8 BOM CSV
    const prefixBom = format === 'excel' ? '\uFEFF' : '';
    let csv = '';

    if (scope === 'snapshots') {
      const snapshotList = await listSnapshotRecords(dbUser.id, isDba);
      const headers = [
        'Snapshot ID',
        'Saved At',
        'Owner',
        'Pond Name',
        'Source',
        'Health Status',
        'Health Score',
        'DO (mg/L)',
        'pH',
        'Temperature (°C)',
        'Turbidity (NTU)',
        'Aerator',
        'DO +15m Est',
        'DO +30m Est',
        'DO +60m Est',
        'Risk Level',
        'Note',
      ];
      const rows = snapshotList.map((s) =>
        [
          s.id,
          s.createdAt,
          s.ownerEmail,
          s.pondName,
          s.isSimulated ? 'SIMULATION' : 'LIVE',
          s.healthStatus,
          s.healthScore ?? '',
          s.readings.dissolvedOxygen ?? '',
          s.readings.ph ?? '',
          s.readings.temperature ?? '',
          s.readings.turbidity ?? '',
          s.readings.aeratorOn === null ? '' : s.readings.aeratorOn ? 'ON' : 'OFF',
          s.forecast.do15m ?? '',
          s.forecast.do30m ?? '',
          s.forecast.do60m ?? '',
          s.forecast.riskLevel,
          s.note,
        ]
          .map(csvCell)
          .join(','),
      );
      csv = prefixBom + [headers.map(csvCell).join(','), ...rows].join('\r\n');
    } else {
      const readingData = await queryReadings({ channelId, filter, from, to, limit: 10000 }, 10000);
      const headers = [
        'Channel ID',
        'Entry ID',
        'Timestamp',
        'DO (mg/L)',
        'pH',
        'Temperature (°C)',
        'Turbidity (NTU)',
        'Aerator',
        'Valid',
        'Faults',
        'Raw Field1',
        'Raw Field2',
        'Raw Field3',
        'Raw Field4',
        'Raw Field5',
        'Archived At',
      ];
      const rows = readingData.readings.map((r) =>
        [
          r.channelId,
          r.entryId,
          r.timestamp ?? '',
          r.dissolvedOxygen ?? '',
          r.ph ?? '',
          r.temperature ?? '',
          r.turbidity ?? '',
          r.aeratorOn === null ? '' : r.aeratorOn ? 'ON' : 'OFF',
          r.isValid ? 'YES' : 'NO',
          r.faults.join('; '),
          r.raw.field1 ?? '',
          r.raw.field2 ?? '',
          r.raw.field3 ?? '',
          r.raw.field4 ?? '',
          r.raw.field5 ?? '',
          r.storedAt,
        ]
          .map(csvCell)
          .join(','),
      );
      csv = prefixBom + [headers.map(csvCell).join(','), ...rows].join('\r\n');
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="dragon-aquaculture-${scope}-${format === 'excel' ? 'excel-' : ''}${dateTag}.csv"`,
    );
    res.send(csv);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to export archived data.';
    res.status(500).json({ error: message });
  }
});

// ============================================================
// DBA Administration Endpoints (strictly require role === 'dba')
// ============================================================
app.get('/api/admin/overview', requireAuth, attachDbUser, requireDba, async (_req: DbAuthRequest, res: Response) => {
  try {
    const [metrics, users] = await Promise.all([getDbaMetrics(), listAllUsers()]);
    res.json({ metrics, users });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load administration overview.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/admin/users/:id/role', requireAuth, attachDbUser, requireDba, async (req: DbAuthRequest, res: Response) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const rawRole = String(req.body?.role ?? '').trim().toLowerCase();
    if (rawRole !== 'customer' && rawRole !== 'dba') {
      res.status(400).json({ error: 'Role must be either "customer" or "dba".' });
      return;
    }

    if (rawRole === 'customer') {
      const currentUsers = await listAllUsers();
      const targetUser = currentUsers.find((u) => u.id === targetId);
      const dbaCount = currentUsers.filter((u) => u.role === 'dba').length;
      if (targetUser?.role === 'dba' && dbaCount <= 1) {
        res.status(409).json({ error: 'Cannot remove the last remaining DBA account.' });
        return;
      }
    }

    const updated = await updateUserRoleById(targetId, rawRole as UserRole);
    if (!updated) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    res.json({ user: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update user role.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/readings/prune', requireAuth, attachDbUser, requireDba, async (req: DbAuthRequest, res: Response) => {
  try {
    const rawDays = Number(req.query.days ?? 30);
    const days = Number.isFinite(rawDays) ? Math.min(Math.max(Math.floor(rawDays), 1), 3650) : 30;
    const faultsOnly = req.query.faultsOnly === 'true';
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const deletedCount = await pruneReadingsOlderThan(cutoff, faultsOnly);
    res.json({ deletedCount, cutoff: cutoff.toISOString(), faultsOnly });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to prune readings.';
    res.status(500).json({ error: message });
  }
});

// Keep lookup helper imported cleanly for future extensions
void getUserByUid;

// Server-side Gemini AI Pond Advisor synthesis
app.post('/api/advisor/analyze', async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI service is not configured on the server. Using deterministic advisory engine instead.',
      });
      return;
    }

    const { pondName, species, language, readings, forecast, thresholds, isSimulated } = req.body ?? {};
    const langLabel =
      language === 'te' ? 'Telugu (తెలుగు)' : language === 'hi' ? 'Hindi (हिन्दी)' : 'English';

    const prompt = `Analyze these aquaculture pond telemetry readings and provide concise, practical, farmer-friendly advice strictly in ${langLabel}.

Context:
- Pond: ${String(pondName || 'Pond 01')}
- Species preset: ${String(species || 'Litopenaeus vannamei')}
- Data provenance: ${isSimulated ? 'SIMULATION / DEMO DATA (not physical hardware)' : 'Live ThingSpeak telemetry'}
- Current readings: DO=${readings?.dissolvedOxygen ?? 'N/A'} mg/L, pH=${readings?.ph ?? 'N/A'}, Temp=${readings?.temperature ?? 'N/A'} °C, Turbidity=${readings?.turbidity ?? 'N/A'} NTU, Aerator=${readings?.aeratorOn === true ? 'ON' : readings?.aeratorOn === false ? 'OFF' : 'UNKNOWN'}
- Thresholds: DO warn<${thresholds?.doWarn ?? 5.0}, DO critical<${thresholds?.doCritical ?? 4.0}, pH ${thresholds?.phMin ?? 7.5}-${thresholds?.phMax ?? 8.5}, Temp ${thresholds?.tempMin ?? 26}-${thresholds?.tempMax ?? 32} °C
- DO Forecast (linear baseline): 15m=${forecast?.do15m ?? 'N/A'}, 30m=${forecast?.do30m ?? 'N/A'}, 60m=${forecast?.do60m ?? 'N/A'}, slope=${forecast?.slopePerHour ?? 'N/A'} mg/L/hr

Safety rules:
- NEVER prescribe antibiotics, veterinary medicines, or dosages.
- Clearly note if data is simulated or if sensors are missing.
- Keep the response structured into 4 short sections: Situation Summary, Likely Causes, Immediate Non-Chemical Checks, When to Consult an Aquatic Health Specialist.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are an aquaculture water-quality engineer assisting farmers and pond operators. Provide concise, scientifically grounded, safe water-quality guidance without prescribing medications or dosages. Never fabricate sensor readings or accuracy percentages.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const output = interaction.output_text?.trim();
    if (!output) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    res.json({
      analysis: output,
      language: language || 'en',
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Gemini advisor error:', err);
    res.status(500).json({
      error: 'Failed to generate AI pond analysis. Please try again or review the deterministic advisory below.',
    });
  }
});

// Server-side Telegram alert relay (tokens strictly from process.env)
app.post('/api/telegram/notify', async (req: Request, res: Response) => {
  try {
    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();

    if (!token || !chatId) {
      res.status(400).json({
        error: 'Telegram is not configured on the server. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in server environment variables.',
      });
      return;
    }

    const message = String(req.body?.message ?? '').trim().slice(0, 1500);
    if (!message) {
      res.status(400).json({ error: 'Alert message cannot be empty.' });
      return;
    }

    const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🐉 DRAGON AQUACULTURE\n${message}`,
      }),
    });

    if (!response.ok) {
      res.status(502).json({ error: `Telegram API returned HTTP ${response.status}.` });
      return;
    }

    res.json({ ok: true, sentAt: new Date().toISOString() });
  } catch {
    res.status(500).json({ error: 'Failed to deliver Telegram notification.' });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname);
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dragon Aquaculture server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});

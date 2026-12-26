import { and, asc, count, desc, eq, gte, isNotNull, lte, lt, sql, type SQL } from 'drizzle-orm';
import { db } from './index.ts';
import { pondSnapshots, sensorReadings, users } from './schema.ts';

export type UserRole = 'customer' | 'dba';

export interface NormalizedFeedInput {
  entryId: number;
  timestamp: string | null;
  dissolvedOxygen: number | null;
  ph: number | null;
  temperature: number | null;
  turbidity: number | null;
  aeratorOn: boolean | null;
  raw: {
    field1: string | null;
    field2: string | null;
    field3: string | null;
    field4: string | null;
    field5: string | null;
  };
  faults: string[];
  isValid: boolean;
}

export interface ReadingFilterInput {
  channelId?: string;
  filter?: string;
  from?: string;
  to?: string;
  limit?: number;
}

const GENERIC_DB_ERROR = 'Database operation failed. Please try again later.';

export async function getOrCreateUser(uid: string, email: string, displayName: string) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    const configuredDba = (process.env['DBA_EMAIL'] || '').trim().toLowerCase();
    const isConfiguredDba = configuredDba.length > 0 && email.trim().toLowerCase() === configuredDba;

    if (existing.length > 0) {
      const targetRole: UserRole = isConfiguredDba ? 'dba' : existing[0].role;
      const updated = await db
        .update(users)
        .set({
          email,
          displayName: displayName || existing[0].displayName,
          role: targetRole,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    // Check whether this is the very first account ever created (owner bootstrap)
    const [{ total }] = await db.select({ total: count() }).from(users);
    const initialRole: UserRole = isConfiguredDba || Number(total) === 0 ? 'dba' : 'customer';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        role: initialRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database user lookup failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function listAllUsers() {
  try {
    return await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .orderBy(asc(users.createdAt));
  } catch (error) {
    console.error('Database list users failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function updateUserRoleById(targetUserId: number, role: UserRole) {
  try {
    const rows = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      });
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database role update failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function upsertSensorReadings(channelId: string, normalized: NormalizedFeedInput[]): Promise<number> {
  if (normalized.length === 0) return 0;
  try {
    const values = normalized.map((r) => ({
      readingKey: `${channelId}:${r.entryId}`,
      channelId,
      entryId: r.entryId,
      recordedAt: r.timestamp ? new Date(r.timestamp) : null,
      dissolvedOxygen: r.dissolvedOxygen,
      ph: r.ph,
      temperature: r.temperature,
      turbidity: r.turbidity,
      aeratorOn: r.aeratorOn,
      rawField1: r.raw.field1,
      rawField2: r.raw.field2,
      rawField3: r.raw.field3,
      rawField4: r.raw.field4,
      rawField5: r.raw.field5,
      faults: r.faults,
      isValid: r.isValid,
    }));

    const inserted = await db
      .insert(sensorReadings)
      .values(values)
      .onConflictDoNothing({ target: sensorReadings.readingKey })
      .returning({ id: sensorReadings.id });

    return inserted.length;
  } catch (error) {
    console.error('Database sensor readings upsert failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

function buildReadingConditions(params: ReadingFilterInput): SQL[] {
  const conditions: SQL[] = [];
  if (params.channelId && params.channelId !== 'all') {
    conditions.push(eq(sensorReadings.channelId, params.channelId));
  }
  if (params.filter === 'clean') {
    conditions.push(eq(sensorReadings.isValid, true));
    conditions.push(sql`jsonb_array_length(${sensorReadings.faults}) = 0`);
  } else if (params.filter === 'faults') {
    conditions.push(sql`(${sensorReadings.isValid} = false OR jsonb_array_length(${sensorReadings.faults}) > 0)`);
  }
  if (params.from && !Number.isNaN(Date.parse(params.from))) {
    conditions.push(gte(sensorReadings.recordedAt, new Date(params.from)));
  }
  if (params.to && !Number.isNaN(Date.parse(params.to))) {
    conditions.push(lte(sensorReadings.recordedAt, new Date(params.to)));
  }
  return conditions;
}

export async function getStoreSummary(userId: number | null, isDba: boolean) {
  try {
    const [totals] = await db
      .select({
        totalReadings: count(),
        cleanCount: sql<number>`count(*) filter (where ${sensorReadings.isValid} = true and jsonb_array_length(${sensorReadings.faults}) = 0)`,
        partialFaultCount: sql<number>`count(*) filter (where ${sensorReadings.isValid} = true and jsonb_array_length(${sensorReadings.faults}) > 0)`,
        invalidCount: sql<number>`count(*) filter (where ${sensorReadings.isValid} = false)`,
        oldestTimestamp: sql<Date | null>`min(${sensorReadings.recordedAt})`,
        newestTimestamp: sql<Date | null>`max(${sensorReadings.recordedAt})`,
        latestStoredAt: sql<Date | null>`max(${sensorReadings.storedAt})`,
      })
      .from(sensorReadings);

    const channelRows = await db
      .selectDistinct({ channelId: sensorReadings.channelId })
      .from(sensorReadings)
      .orderBy(asc(sensorReadings.channelId));

    const snapshotCountQuery = isDba || userId === null
      ? db.select({ total: count() }).from(pondSnapshots)
      : db.select({ total: count() }).from(pondSnapshots).where(eq(pondSnapshots.userId, userId));
    const [snapTotal] = await snapshotCountQuery;

    return {
      totalReadings: Number(totals?.totalReadings ?? 0),
      cleanCount: Number(totals?.cleanCount ?? 0),
      partialFaultCount: Number(totals?.partialFaultCount ?? 0),
      invalidCount: Number(totals?.invalidCount ?? 0),
      totalSnapshots: Number(snapTotal?.total ?? 0),
      channels: channelRows.map((c) => c.channelId),
      oldestTimestamp: totals?.oldestTimestamp ? new Date(totals.oldestTimestamp).toISOString() : null,
      newestTimestamp: totals?.newestTimestamp ? new Date(totals.newestTimestamp).toISOString() : null,
      updatedAt: totals?.latestStoredAt ? new Date(totals.latestStoredAt).toISOString() : new Date().toISOString(),
    };
  } catch (error) {
    console.error('Database summary query failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function queryReadings(params: ReadingFilterInput, maxLimit = 2000) {
  try {
    const conditions = buildReadingConditions(params);
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = Math.min(Math.max(Math.floor(params.limit ?? 150), 1), maxLimit);

    const [matchRow] = await db
      .select({ total: count() })
      .from(sensorReadings)
      .where(whereClause);

    const rows = await db
      .select()
      .from(sensorReadings)
      .where(whereClause)
      .orderBy(desc(sensorReadings.recordedAt), desc(sensorReadings.entryId))
      .limit(limit);

    const readings = rows.map((r) => ({
      key: r.readingKey,
      channelId: r.channelId,
      entryId: r.entryId,
      timestamp: r.recordedAt ? r.recordedAt.toISOString() : null,
      dissolvedOxygen: r.dissolvedOxygen,
      ph: r.ph,
      temperature: r.temperature,
      turbidity: r.turbidity,
      aeratorOn: r.aeratorOn,
      raw: {
        field1: r.rawField1,
        field2: r.rawField2,
        field3: r.rawField3,
        field4: r.rawField4,
        field5: r.rawField5,
      },
      faults: Array.isArray(r.faults) ? r.faults : [],
      isValid: r.isValid,
      storedAt: r.storedAt.toISOString(),
    }));

    return {
      totalMatched: Number(matchRow?.total ?? 0),
      returned: readings.length,
      readings,
    };
  } catch (error) {
    console.error('Database readings query failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function createSnapshotRecord(input: {
  snapshotCode: string;
  userId: number;
  ownerEmail: string;
  pondId: string;
  pondName: string;
  note: string;
  isSimulated: boolean;
  healthStatus: string;
  healthScore: number | null;
  dissolvedOxygen: number | null;
  ph: number | null;
  temperature: number | null;
  turbidity: number | null;
  aeratorOn: boolean | null;
  readingTimestamp: string | null;
  do15m: number | null;
  do30m: number | null;
  do60m: number | null;
  slopePerHour: number | null;
  riskLevel: string;
}) {
  try {
    const [row] = await db.insert(pondSnapshots).values(input).returning();
    return mapSnapshotRow(row);
  } catch (error) {
    console.error('Database snapshot insert failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

function mapSnapshotRow(s: typeof pondSnapshots.$inferSelect) {
  return {
    id: s.snapshotCode,
    userId: s.userId,
    ownerEmail: s.ownerEmail,
    pondId: s.pondId,
    pondName: s.pondName,
    note: s.note,
    isSimulated: s.isSimulated,
    createdAt: s.createdAt.toISOString(),
    healthStatus: s.healthStatus,
    healthScore: s.healthScore,
    readings: {
      dissolvedOxygen: s.dissolvedOxygen,
      ph: s.ph,
      temperature: s.temperature,
      turbidity: s.turbidity,
      aeratorOn: s.aeratorOn,
      timestamp: s.readingTimestamp,
    },
    forecast: {
      do15m: s.do15m,
      do30m: s.do30m,
      do60m: s.do60m,
      slopePerHour: s.slopePerHour,
      riskLevel: s.riskLevel,
    },
  };
}

export async function listSnapshotRecords(userId: number, isDba: boolean) {
  try {
    const rows = isDba
      ? await db.select().from(pondSnapshots).orderBy(desc(pondSnapshots.createdAt)).limit(500)
      : await db
          .select()
          .from(pondSnapshots)
          .where(eq(pondSnapshots.userId, userId))
          .orderBy(desc(pondSnapshots.createdAt))
          .limit(500);
    return rows.map(mapSnapshotRow);
  } catch (error) {
    console.error('Database snapshot list failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function deleteSnapshotRecord(snapshotCode: string, userId: number, isDba: boolean) {
  try {
    const condition = isDba
      ? eq(pondSnapshots.snapshotCode, snapshotCode)
      : and(eq(pondSnapshots.snapshotCode, snapshotCode), eq(pondSnapshots.userId, userId));

    const deleted = await db
      .delete(pondSnapshots)
      .where(condition)
      .returning({ id: pondSnapshots.id });

    return deleted.length > 0;
  } catch (error) {
    console.error('Database snapshot delete failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function pruneReadingsOlderThan(cutoffDate: Date, faultsOnly: boolean) {
  try {
    const condition = faultsOnly
      ? and(
          lt(sensorReadings.recordedAt, cutoffDate),
          isNotNull(sensorReadings.recordedAt),
          sql`(${sensorReadings.isValid} = false OR jsonb_array_length(${sensorReadings.faults}) > 0)`,
        )
      : and(lt(sensorReadings.recordedAt, cutoffDate), isNotNull(sensorReadings.recordedAt));

    const deleted = await db
      .delete(sensorReadings)
      .where(condition)
      .returning({ id: sensorReadings.id });

    return deleted.length;
  } catch (error) {
    console.error('Database prune failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

export async function getDbaMetrics() {
  try {
    const [uCount] = await db.select({ total: count() }).from(users);
    const [dbaCount] = await db.select({ total: count() }).from(users).where(eq(users.role, 'dba'));
    const [rCount] = await db.select({ total: count() }).from(sensorReadings);
    const [sCount] = await db.select({ total: count() }).from(pondSnapshots);
    return {
      totalUsers: Number(uCount?.total ?? 0),
      dbaUsers: Number(dbaCount?.total ?? 0),
      totalReadings: Number(rCount?.total ?? 0),
      totalSnapshots: Number(sCount?.total ?? 0),
    };
  } catch (error) {
    console.error('Database DBA metrics failed:', error);
    throw new Error(GENERIC_DB_ERROR, { cause: error });
  }
}

import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').$type<'customer' | 'dba'>().notNull().default('customer'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sensorReadings = pgTable(
  'sensor_readings',
  {
    id: serial('id').primaryKey(),
    readingKey: text('reading_key').notNull().unique(),
    channelId: text('channel_id').notNull(),
    entryId: integer('entry_id').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }),
    dissolvedOxygen: doublePrecision('dissolved_oxygen'),
    ph: doublePrecision('ph'),
    temperature: doublePrecision('temperature'),
    turbidity: doublePrecision('turbidity'),
    aeratorOn: boolean('aerator_on'),
    rawField1: text('raw_field1'),
    rawField2: text('raw_field2'),
    rawField3: text('raw_field3'),
    rawField4: text('raw_field4'),
    rawField5: text('raw_field5'),
    faults: jsonb('faults').$type<string[]>().notNull().default([]),
    isValid: boolean('is_valid').notNull().default(false),
    storedAt: timestamp('stored_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_sensor_readings_channel_time').on(table.channelId, table.recordedAt),
  ],
);

export const pondSnapshots = pgTable(
  'pond_snapshots',
  {
    id: serial('id').primaryKey(),
    snapshotCode: text('snapshot_code').notNull().unique(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    ownerEmail: text('owner_email').notNull().default(''),
    pondId: text('pond_id').notNull(),
    pondName: text('pond_name').notNull(),
    note: text('note').notNull().default(''),
    isSimulated: boolean('is_simulated').notNull().default(false),
    healthStatus: text('health_status').notNull().default('offline'),
    healthScore: doublePrecision('health_score'),
    dissolvedOxygen: doublePrecision('dissolved_oxygen'),
    ph: doublePrecision('ph'),
    temperature: doublePrecision('temperature'),
    turbidity: doublePrecision('turbidity'),
    aeratorOn: boolean('aerator_on'),
    readingTimestamp: text('reading_timestamp'),
    do15m: doublePrecision('do_15m'),
    do30m: doublePrecision('do_30m'),
    do60m: doublePrecision('do_60m'),
    slopePerHour: doublePrecision('slope_per_hour'),
    riskLevel: text('risk_level').notNull().default('unknown'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_pond_snapshots_user_created').on(table.userId, table.createdAt)],
);

export const usersRelations = relations(users, ({ many }) => ({
  snapshots: many(pondSnapshots),
}));

export const pondSnapshotsRelations = relations(pondSnapshots, ({ one }) => ({
  owner: one(users, {
    fields: [pondSnapshots.userId],
    references: [users.id],
  }),
}));

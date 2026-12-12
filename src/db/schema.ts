import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const schemaMigrations = pgTable('schema_migrations', {
  version: text('version').primaryKey(),
  appliedAt: timestamp('applied_at', { withTimezone: true }).defaultNow().notNull(),
  notes: text('notes'),
});

export const accounts = pgTable('accounts', {
  accountId: text('account_id').primaryKey(),
  serverId: text('server_id').notNull().default('official'),
  email: text('email').notNull(),
  username: text('username').notNull(),
  usernameLower: text('username_lower').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('player'),
  supabaseAuthUid: text('supabase_auth_uid'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  token: text('token').primaryKey(),
  serverId: text('server_id').notNull().default('official'),
  accountId: text('account_id')
    .notNull()
    .references(() => accounts.accountId, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const players = pgTable('players', {
  uid: text('uid').primaryKey(),
  serverId: text('server_id').notNull().default('official'),
  email: text('email').notNull(),
  username: text('username').notNull(),
  role: text('role').notNull().default('player'),
  gems: integer('gems').notNull().default(0),
  xp: integer('xp').notNull().default(0),
  level: integer('level').notNull().default(1),
  fishingScore: doublePrecision('fishing_score').notNull().default(0),
  fishCaught: integer('fish_caught').notNull().default(0),
  isTestingAccount: boolean('is_testing_account').notNull().default(false),
  profileData: jsonb('profile_data').notNull(),
  snapshotVersion: integer('snapshot_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const worlds = pgTable('worlds', {
  name: text('name').primaryKey(),
  serverId: text('server_id').notNull().default('official'),
  ownerUid: text('owner_uid').references(() => players.uid, { onDelete: 'set null' }),
  ownerName: text('owner_name'),
  revision: integer('revision').notNull().default(1),
  width: integer('width').notNull().default(100),
  height: integer('height').notNull().default(60),
  worldKind: text('world_kind').notNull().default('standard'),
  isPersonalRealm: boolean('is_personal_realm').notNull().default(false),
  publicAccess: boolean('public_access').notNull().default(true),
  stateData: jsonb('state_data').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: text('id').primaryKey(),
  serverId: text('server_id').notNull().default('official'),
  title: text('title').notNull(),
  category: text('category').notNull(),
  status: text('status').notNull().default('published'),
  publicVisible: boolean('public_visible').notNull().default(false),
  pinned: boolean('pinned').notNull().default(false),
  frontPageFeatured: boolean('front_page_featured').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  expiresAt: bigint('expires_at', { mode: 'number' }),
  payload: jsonb('payload').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const appState = pgTable('app_state', {
  key: text('key').primaryKey(),
  serverId: text('server_id').notNull().default('official'),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const accountsRelations = relations(accounts, ({ many }) => ({
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  account: one(accounts, {
    fields: [sessions.accountId],
    references: [accounts.accountId],
  }),
}));

export const playersRelations = relations(players, ({ many }) => ({
  worlds: many(worlds),
}));

export const worldsRelations = relations(worlds, ({ one }) => ({
  owner: one(players, {
    fields: [worlds.ownerUid],
    references: [players.uid],
  }),
}));

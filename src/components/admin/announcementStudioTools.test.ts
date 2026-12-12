import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  computeExpiresAtFromPreset,
  filterPublicAnnouncements,
  inferExpiryPreset,
  isAnnouncementExpired,
  isAnnouncementPubliclyVisible,
  reorderAnnouncementInList,
  resolveFrontPageAnnouncement,
  sanitizeAnnouncementInput,
  type GameAnnouncement,
} from '../../game/announcements.ts';
import {
  AnnouncementStoreService,
  parseAnnouncementEnvelope,
  shouldPreferRemoteEnvelope,
} from '../../../server/domains/announcementService.ts';
import {
  applyBodyFormatAction,
  createEditorHistory,
  filterStudioFeed,
  pushEditorHistory,
  redoEditorHistory,
  undoEditorHistory,
} from './announcementStudioTools.ts';

function makeTempFile(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'alteria-ann-test-'));
  return path.join(dir, name);
}

const ADMIN_ACTOR = { id: 'admin_1', name: 'GameDev', role: 'admin' as const };
const PLAYER_ACTOR = { id: 'player_1', name: 'Explorer', role: 'player' as const };

test('AnnouncementStoreService never overwrites Cloud SQL on cold boot after republication', () => {
  const filePath = makeTempFile('announcements.json');
  const sqlWrites: Array<{ key: string; value: Record<string, unknown> }> = [];

  const service = new AnnouncementStoreService({
    filePath,
    isSqlConfigured: () => true,
    syncSql: (key, value) => {
      sqlWrites.push({ key, value });
    },
  });

  // 1. Fresh container cold boot: file does not exist yet
  service.loadFromDiskOnly();
  assert.equal(fs.existsSync(filePath), false, 'Cold boot must NOT write default file to disk');
  assert.equal(sqlWrites.length, 0, 'Cold boot must NOT write defaults to Cloud SQL');
  assert.equal(service.getMeta().initializedByAdmin, false);

  // 2. Cloud SQL hydration brings back custom admin-authored announcements from previous deployment
  const customPost: GameAnnouncement = {
    id: 'ann_custom_live',
    title: 'SUMMER SOLAR FESTIVAL',
    subtitle: 'Persisted across republication',
    category: 'event',
    status: 'published',
    pinned: true,
    sortOrder: 0,
    expiresAt: null,
    bannerPreset: 'nexus_event',
    body: '## Live Event\nSurvives every deploy!',
    accent: 'gold',
    authorName: 'GameDev',
    createdAt: 1700000000000,
    updatedAt: 1700000005000,
  };

  const hydrated = service.hydrateFromRemote({
    items: [customPost],
    revision: 4,
    updatedAt: 1700000005000,
    initializedByAdmin: true,
  });

  assert.equal(hydrated, true);
  assert.equal(service.getMeta().initializedByAdmin, true);
  assert.equal(service.getMeta().revision, 4);
  const loaded = service.getAllAnnouncements();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, 'ann_custom_live');
  assert.equal(loaded[0].title, 'SUMMER SOLAR FESTIVAL');
});

test('AnnouncementStoreService preserves intentionally emptied feed across republications', () => {
  const filePath = makeTempFile('announcements.json');
  const service = new AnnouncementStoreService({
    filePath,
    isSqlConfigured: () => true,
    syncSql: () => {},
  });

  service.loadFromDiskOnly();
  const hydrated = service.hydrateFromRemote({
    items: [],
    revision: 7,
    updatedAt: 1700000100000,
    initializedByAdmin: true,
  });

  assert.equal(hydrated, true);
  assert.equal(service.getAllAnnouncements().length, 0);
  assert.equal(service.getMeta().initializedByAdmin, true);
});

test('shouldPreferRemoteEnvelope prefers higher revision and admin-initialized envelopes', () => {
  const uninit = { items: [], revision: 0, updatedAt: 0, initializedByAdmin: false };
  const adminV1 = { items: [], revision: 1, updatedAt: 100, initializedByAdmin: true };
  const adminV2 = { items: [], revision: 2, updatedAt: 200, initializedByAdmin: true };

  assert.equal(shouldPreferRemoteEnvelope(uninit, adminV1), true);
  assert.equal(shouldPreferRemoteEnvelope(adminV1, uninit), false);
  assert.equal(shouldPreferRemoteEnvelope(adminV1, adminV2), true);
  assert.equal(shouldPreferRemoteEnvelope(adminV2, adminV1), false);
});

test('parseAnnouncementEnvelope handles legacy raw array formats safely', () => {
  const legacyPost: GameAnnouncement = {
    id: 'ann_legacy_1',
    title: 'LEGACY POST',
    category: 'update',
    pinned: false,
    bannerPreset: 'cosmic_update',
    body: 'Body text here',
    accent: 'cyan',
    authorName: 'GameDev',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  };
  const parsed = parseAnnouncementEnvelope([legacyPost]);
  assert.ok(parsed);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.initializedByAdmin, true);
  assert.equal(parsed.revision, 1);
});

test('Drafts and Expired announcements hide from public feed while visible to Admins', () => {
  const filePath = makeTempFile('announcements.json');
  const service = new AnnouncementStoreService({
    filePath,
    isSqlConfigured: () => false,
    syncSql: () => {},
  });
  service.loadFromDiskOnly();
  // Start clean
  const now = 2_000_000_000_000;
  service.hydrateFromRemote({ items: [], revision: 1, updatedAt: now, initializedByAdmin: true });

  // Non-admin blocked
  const forbidden = service.manage(PLAYER_ACTOR, {
    action: 'create',
    announcement: { title: 'Hack', body: 'Blocked' },
  });
  assert.equal(forbidden.ok, false);

  // Create Draft
  const draftRes = service.manage(
    ADMIN_ACTOR,
    {
      action: 'create',
      announcement: {
        title: 'SECRET PATCH DRAFT',
        body: 'Work in progress',
        status: 'draft',
        broadcastToast: true, // Draft must NOT broadcast!
      },
    },
    now
  );
  assert.equal(draftRes.ok, true);
  if (draftRes.ok) {
    assert.equal(draftRes.broadcastBanner, undefined, 'Drafts must never fire live broadcast toast');
  }

  // Create Expired Live Post
  const expiredRes = service.manage(
    ADMIN_ACTOR,
    {
      action: 'create',
      announcement: {
        title: 'PAST FLASH SALE',
        body: 'Already ended',
        status: 'published',
        expiresAt: now - 10_000,
      },
    },
    now
  );
  assert.equal(expiredRes.ok, true);

  // Create Active Live Post with Broadcast Toast
  const liveRes = service.manage(
    ADMIN_ACTOR,
    {
      action: 'create',
      broadcastToast: true,
      announcement: {
        title: 'ACTIVE WORLD EVENT',
        body: 'Join NEXUS now!',
        status: 'published',
        expiresAt: computeExpiresAtFromPreset('24h', now),
      },
    },
    now
  );
  assert.equal(liveRes.ok, true);
  if (liveRes.ok) {
    assert.ok(liveRes.broadcastBanner, 'Published post with broadcastToast must emit banner');
    assert.equal(liveRes.broadcastBanner?.title, 'ACTIVE WORLD EVENT');
  }

  // Admins see all 3; players see only the 1 active published post
  assert.equal(service.getAnnouncementsForRole('admin', now).length, 3);
  const publicFeed = service.getAnnouncementsForRole('player', now);
  assert.equal(publicFeed.length, 1);
  assert.equal(publicFeed[0].title, 'ACTIVE WORLD EVENT');
  assert.equal(isAnnouncementExpired(publicFeed[0], now), false);
  assert.equal(isAnnouncementPubliclyVisible(publicFeed[0], now), true);

  // Advance clock by 25h -> active post auto-expires!
  const after25h = now + 25 * 60 * 60 * 1000;
  assert.equal(service.getAnnouncementsForRole('player', after25h).length, 0);
});

test('Manual feed reordering (up/down) and set_status work deterministically', () => {
  const filePath = makeTempFile('announcements.json');
  const service = new AnnouncementStoreService({
    filePath,
    isSqlConfigured: () => false,
    syncSql: () => {},
  });
  const now = 2_000_000_000_000;
  service.hydrateFromRemote({ items: [], revision: 1, updatedAt: now, initializedByAdmin: true });

  service.manage(ADMIN_ACTOR, { action: 'create', announcement: { title: 'FIRST', body: 'Body 1', status: 'published' } }, now);
  service.manage(ADMIN_ACTOR, { action: 'create', announcement: { title: 'SECOND', body: 'Body 2', status: 'published' } }, now + 1000);
  service.manage(ADMIN_ACTOR, { action: 'create', announcement: { title: 'THIRD', body: 'Body 3', status: 'published' } }, now + 2000);

  // Newest created is inserted at sortOrder 0 => [THIRD, SECOND, FIRST]
  const initialTitles = service.getAllAnnouncements().map((a) => a.title);
  assert.deepEqual(initialTitles, ['THIRD', 'SECOND', 'FIRST']);

  const firstId = service.getAllAnnouncements()[2].id;
  const moveUp1 = service.manage(ADMIN_ACTOR, { action: 'reorder', id: firstId, direction: 'up' }, now + 3000);
  assert.equal(moveUp1.ok, true);
  assert.deepEqual(
    service.getAllAnnouncements().map((a) => a.title),
    ['THIRD', 'FIRST', 'SECOND']
  );

  // Move THIRD down
  const thirdId = service.getAllAnnouncements()[0].id;
  const moveDown = service.manage(ADMIN_ACTOR, { action: 'reorder', id: thirdId, direction: 'down' }, now + 4000);
  assert.equal(moveDown.ok, true);
  assert.deepEqual(
    service.getAllAnnouncements().map((a) => a.title),
    ['FIRST', 'THIRD', 'SECOND']
  );

  // Toggle FIRST to draft via set_status
  const statusRes = service.manage(
    ADMIN_ACTOR,
    { action: 'set_status', id: firstId, status: 'draft' },
    now + 5000
  );
  assert.equal(statusRes.ok, true);
  const publicTitles = service.getAnnouncementsForRole('player', now + 5000).map((a) => a.title);
  assert.deepEqual(publicTitles, ['THIRD', 'SECOND']);
});

test('Expiry preset computation and inference round-trip accurately', () => {
  const now = 1_750_000_000_000;
  assert.equal(computeExpiresAtFromPreset('permanent', now), null);
  assert.equal(inferExpiryPreset(null, now), 'permanent');
  assert.equal(inferExpiryPreset(computeExpiresAtFromPreset('24h', now), now), '24h');
  assert.equal(inferExpiryPreset(computeExpiresAtFromPreset('3d', now), now), '3d');
  assert.equal(inferExpiryPreset(computeExpiresAtFromPreset('7d', now), now), '7d');
  assert.equal(inferExpiryPreset(computeExpiresAtFromPreset('14d', now), now), '14d');
});

test('Rich text formatting actions, Undo/Redo history, and Studio Feed filtering', () => {
  const wrapped = applyBodyFormatAction('Hello world', 6, 11, 'gold');
  assert.equal(wrapped.nextText, 'Hello [gold]world[/gold]');

  const cleared = applyBodyFormatAction(wrapped.nextText, 0, wrapped.nextText.length, 'clear_tags');
  assert.equal(cleared.nextText, 'Hello world');

  const bullet = applyBodyFormatAction('Line one', 8, 8, 'bullet');
  assert.ok(bullet.nextText.includes('- List highlight item'));

  let hist = createEditorHistory('Initial body');
  hist = pushEditorHistory(hist, 'Second draft');
  hist = pushEditorHistory(hist, 'Third draft');
  assert.equal(hist.present, 'Third draft');
  hist = undoEditorHistory(hist);
  assert.equal(hist.present, 'Second draft');
  hist = undoEditorHistory(hist);
  assert.equal(hist.present, 'Initial body');
  hist = redoEditorHistory(hist);
  assert.equal(hist.present, 'Second draft');

  const now = 2_000_000_000_000;
  const items: GameAnnouncement[] = [
    (sanitizeAnnouncementInput({ id: 'a1', title: 'Live Pin', body: 'Hi', pinned: true, status: 'published', sortOrder: 0 }, 'Admin', now) as { ok: true; announcement: GameAnnouncement }).announcement,
    (sanitizeAnnouncementInput({ id: 'a2', title: 'Secret Draft', body: 'WIP', pinned: false, status: 'draft', sortOrder: 0 }, 'Admin', now) as { ok: true; announcement: GameAnnouncement }).announcement,
    (sanitizeAnnouncementInput({ id: 'a3', title: 'Expired Promo', body: 'Old', pinned: false, status: 'published', expiresAt: now - 5000, sortOrder: 1 }, 'Admin', now) as { ok: true; announcement: GameAnnouncement }).announcement,
  ];

  assert.equal(filterStudioFeed(items, { statusFilter: 'all', nowMs: now }).length, 3);
  assert.equal(filterStudioFeed(items, { statusFilter: 'live', nowMs: now }).length, 1);
  assert.equal(filterStudioFeed(items, { statusFilter: 'draft', nowMs: now }).length, 1);
  assert.equal(filterStudioFeed(items, { statusFilter: 'pinned', nowMs: now }).length, 1);
  assert.equal(filterStudioFeed(items, { statusFilter: 'expired', nowMs: now }).length, 1);
  assert.equal(filterStudioFeed(items, { statusFilter: 'all', query: 'secret', nowMs: now }).length, 1);
  assert.equal(filterPublicAnnouncements(items, now).length, 1);
  assert.equal(reorderAnnouncementInList(items, items[1].id, 'down').moved, true);
});

test('Front-Page Banner assignment is admin-only, mutually exclusive, and auto-falls back when drafted or expired', () => {
  const filePath = makeTempFile('announcements-frontpage.json');
  const service = new AnnouncementStoreService({
    filePath,
    isSqlConfigured: () => false,
    syncSql: () => {},
  });
  const now = 2_000_000_000_000;
  service.hydrateFromRemote({ items: [], revision: 1, updatedAt: now, initializedByAdmin: true });

  service.manage(
    ADMIN_ACTOR,
    {
      action: 'create',
      announcement: { title: 'FIRST PINNED', body: 'First body', pinned: true, status: 'published' },
    },
    now
  );
  service.manage(
    ADMIN_ACTOR,
    {
      action: 'create',
      announcement: { title: 'SECOND SPOTLIGHT', body: 'Second body', pinned: false, status: 'published' },
    },
    now + 1000
  );
  service.manage(
    ADMIN_ACTOR,
    {
      action: 'create',
      announcement: { title: 'WIP DRAFT', body: 'Draft body', status: 'draft' },
    },
    now + 2000
  );

  const all = service.getAllAnnouncements();
  const first = all.find((a) => a.title === 'FIRST PINNED')!;
  const second = all.find((a) => a.title === 'SECOND SPOTLIGHT')!;
  const draft = all.find((a) => a.title === 'WIP DRAFT')!;

  // Before explicit assignment, Option #2 auto-fallback picks top pinned/public post
  const initialFront = resolveFrontPageAnnouncement(all, now);
  assert.equal(initialFront.announcement?.id, first.id);
  assert.equal(initialFront.isAutoFallback, true);
  assert.equal(initialFront.isExplicitlyAssigned, false);

  // Non-admin blocked from assigning front-page banner
  const nonAdminRes = service.manage(PLAYER_ACTOR, { action: 'set_front_page', id: second.id }, now + 3000);
  assert.equal(nonAdminRes.ok, false);

  // Draft cannot be assigned as Front-Page Banner
  const draftAssign = service.manage(ADMIN_ACTOR, { action: 'set_front_page', id: draft.id }, now + 3000);
  assert.equal(draftAssign.ok, false);

  // Admin assigns SECOND SPOTLIGHT -> clears others & makes SECOND SPOTLIGHT explicit front-page
  const assignRes = service.manage(ADMIN_ACTOR, { action: 'set_front_page', id: second.id }, now + 4000);
  assert.equal(assignRes.ok, true);
  const afterAssign = service.getAllAnnouncements();
  assert.equal(afterAssign.filter((a) => a.frontPageFeatured).length, 1);
  const resolvedExplicit = resolveFrontPageAnnouncement(afterAssign, now + 4000);
  assert.equal(resolvedExplicit.announcement?.id, second.id);
  assert.equal(resolvedExplicit.isExplicitlyAssigned, true);
  assert.equal(resolvedExplicit.isAutoFallback, false);

  // If assigned post is moved to draft -> auto-fallback promotes top live post (FIRST PINNED)
  const unpubRes = service.manage(
    ADMIN_ACTOR,
    { action: 'set_status', id: second.id, status: 'draft' },
    now + 5000
  );
  assert.equal(unpubRes.ok, true);
  const afterDraft = resolveFrontPageAnnouncement(service.getAllAnnouncements(), now + 5000);
  assert.equal(afterDraft.announcement?.id, first.id);
  assert.equal(afterDraft.isAutoFallback, true);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHubWorldRows,
  buildQuickReturnWorlds,
  computeSafeProgressPct,
  countReadyAchievements,
  evaluateHubAchievements,
  filterHubAchievements,
  filterHubAnnouncements,
  getAnnouncementCategoryCounts,
  getHubViewportBudgets,
  HUB_PAGE_ORDER,
  HUB_PROFILE_VIEW_ORDER,
  paginateItems,
  resolveSelectedAnnouncementId,
  resolveSlideDirection,
} from './hubLogic.ts';
import type { GameAnnouncement } from '../../game/announcements.ts';
import type { AchievementDefinition } from '../../game/catalog.ts';
import type { WorldSummary } from '../../game/network.ts';

const SAMPLE_WORLDS: WorldSummary[] = [
  { name: 'NEXUS', ownerName: null, playerCount: 4, publicAccess: true, accessKind: 'nexus' },
  { name: 'ASTROBASE', ownerName: 'Nova', playerCount: 7, publicAccess: true, accessKind: 'public' },
  { name: 'FARMZONE', ownerName: 'Zed', playerCount: 1, publicAccess: true, accessKind: 'public' },
  { name: 'SECRETCLUB', ownerName: 'Maya', playerCount: 2, publicAccess: false, accessKind: 'guest' },
  { name: 'HIDDENLOCK', ownerName: 'Rival', playerCount: 3, publicAccess: false },
  { name: 'START', ownerName: null, playerCount: 5, publicAccess: true },
  { name: 'DWELLER', ownerName: null, playerCount: 2, publicAccess: true },
];

const SAMPLE_ANNOUNCEMENTS: GameAnnouncement[] = [
  {
    id: 'a1',
    title: 'Big Update',
    category: 'update',
    pinned: true,
    bannerPreset: 'cosmic_update',
    body: 'Update details',
    accent: 'cyan',
    authorName: 'Admin',
    createdAt: 1000,
    updatedAt: 2000,
  },
  {
    id: 'a2',
    title: 'Gem Sale',
    category: 'promo',
    pinned: false,
    bannerPreset: 'gem_promo',
    body: 'Promo details',
    accent: 'gold',
    authorName: 'Admin',
    createdAt: 1000,
    updatedAt: 1500,
  },
  {
    id: 'a3',
    title: 'Fishing Event',
    category: 'event',
    pinned: false,
    bannerPreset: 'fiscore_deep',
    body: 'Event details',
    accent: 'emerald',
    authorName: 'Admin',
    createdAt: 1000,
    updatedAt: 1200,
  },
];

const SAMPLE_ACHIEVEMENTS: AchievementDefinition[] = [
  { id: 'ach_1', name: 'Miner', description: 'Break 10 blocks', category: 'Mining', statKey: 'blocksBroken', target: 10, gemReward: 50, xpReward: 25 },
  { id: 'ach_2', name: 'Planter', description: 'Harvest 5 trees', category: 'Farming', statKey: 'treesHarvested', target: 5, gemReward: 40, xpReward: 20 },
  { id: 'ach_3', name: 'Angler', description: 'Catch 3 fish', category: 'Fishing', statKey: 'fishCaught', target: 3, gemReward: 60, xpReward: 30 },
];

test('resolveSlideDirection resolves forward as right and backward as left', () => {
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'play', 'worlds'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'play', 'account'), 'right');
  assert.equal(resolveSlideDirection(HUB_PAGE_ORDER, 'account', 'news'), 'left');
  assert.equal(resolveSlideDirection(HUB_PROFILE_VIEW_ORDER, 'settings', 'overview'), 'left');
  assert.equal(resolveSlideDirection(HUB_PROFILE_VIEW_ORDER, 'overview', 'wardrobe'), 'right');
});

test('paginateItems slices items deterministically and clamps page bounds', () => {
  const empty = paginateItems([], 2, 4);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.page, 1);
  assert.equal(empty.pageItems.length, 0);
  assert.equal(empty.hasPrev, false);
  assert.equal(empty.hasNext, false);

  const items = ['a', 'b', 'c', 'd', 'e'];
  const p1 = paginateItems(items, 1, 2);
  assert.deepEqual(p1.pageItems, ['a', 'b']);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.hasPrev, false);
  assert.equal(p1.hasNext, true);

  const clamped = paginateItems(items, 99, 2);
  assert.equal(clamped.page, 3);
  assert.deepEqual(clamped.pageItems, ['e']);
  assert.equal(clamped.hasPrev, true);
  assert.equal(clamped.hasNext, false);
});

test('buildHubWorldRows strictly permits only NEXUS, Homeworld, Open-to-Public, and Guest-Permitted private worlds', () => {
  const liveRows = buildHubWorldRows({
    view: 'live',
    worlds: SAMPLE_WORLDS,
    favoriteWorlds: ['FARMZONE', 'HIDDENLOCK'],
    recentWorlds: ['ASTROBASE', 'START', 'HIDDENLOCK'],
    ownedWorldName: 'MYHOME',
  });

  assert.deepEqual(
    liveRows.map((r) => [r.name, r.accessKind]),
    [
      ['NEXUS', 'nexus'],
      ['MYHOME', 'home'],
      ['SECRETCLUB', 'guest'],
      ['ASTROBASE', 'public'],
      ['FARMZONE', 'public'],
    ]
  );
  assert.equal(liveRows[1].isHome, true);
  assert.equal(liveRows[4].isFavorite, true);

  // Revoked/unpermitted worlds in Favorites or Recent never leak into the directory
  const favRows = buildHubWorldRows({
    view: 'favorites',
    worlds: SAMPLE_WORLDS,
    favoriteWorlds: ['FARMZONE', 'farmzone', 'HIDDENLOCK'],
    recentWorlds: [],
  });
  assert.deepEqual(favRows.map((r) => r.name), ['FARMZONE']);

  const recentRows = buildHubWorldRows({
    view: 'recent',
    worlds: SAMPLE_WORLDS,
    favoriteWorlds: [],
    recentWorlds: ['START', 'HIDDENLOCK', 'SECRETCLUB'],
  });
  assert.deepEqual(recentRows.map((r) => r.name), ['SECRETCLUB']);
});

test('buildQuickReturnWorlds excludes NEXUS, owned homeworld, and unpermitted worlds while respecting limit', () => {
  const rows = buildQuickReturnWorlds({
    recentWorlds: ['NEXUS', 'MYHOME', 'HIDDENLOCK', 'SECRETCLUB', 'ASTROBASE'],
    favoriteWorlds: ['FARMZONE', 'ASTROBASE'],
    worlds: SAMPLE_WORLDS,
    ownedWorldName: 'MYHOME',
    limit: 2,
  });
  assert.deepEqual(
    rows.map((r) => r.name),
    ['SECRETCLUB', 'ASTROBASE']
  );
});

test('news filtering, category counts, and active article selection work deterministically', () => {
  const counts = getAnnouncementCategoryCounts(SAMPLE_ANNOUNCEMENTS);
  assert.equal(counts.all, 3);
  assert.equal(counts.update, 1);
  assert.equal(counts.promo, 1);
  assert.equal(counts.event, 1);
  assert.equal(counts.patch, 0);

  const promos = filterHubAnnouncements(SAMPLE_ANNOUNCEMENTS, 'promo');
  assert.equal(promos.length, 1);
  assert.equal(promos[0].id, 'a2');

  assert.equal(resolveSelectedAnnouncementId(promos, 'a1'), 'a2');
  assert.equal(resolveSelectedAnnouncementId(promos, 'a2'), 'a2');
  assert.equal(resolveSelectedAnnouncementId([], 'a2'), null);
});

test('achievement evaluation, filtering, ready count, and safe progress percentage', () => {
  const stats = { blocksBroken: 15, treesHarvested: 2, fishCaught: 3 };
  const claimed = ['ach_3'];
  const items = evaluateHubAchievements(SAMPLE_ACHIEVEMENTS, stats, claimed);

  assert.equal(countReadyAchievements(SAMPLE_ACHIEVEMENTS, stats, claimed), 1);

  const readyOnly = filterHubAchievements(items, 'ready');
  assert.deepEqual(
    readyOnly.map((i) => i.def.id),
    ['ach_1']
  );

  const inProgress = filterHubAchievements(items, 'in_progress');
  assert.deepEqual(
    inProgress.map((i) => i.def.id),
    ['ach_2']
  );

  const claimedOnly = filterHubAchievements(items, 'claimed');
  assert.deepEqual(
    claimedOnly.map((i) => i.def.id),
    ['ach_3']
  );

  const sortedAll = filterHubAchievements(items, 'all');
  assert.deepEqual(
    sortedAll.map((i) => i.def.id),
    ['ach_1', 'ach_2', 'ach_3']
  );

  assert.equal(computeSafeProgressPct(50, 200), 25);
  assert.equal(computeSafeProgressPct(250, 200), 100);
  assert.equal(computeSafeProgressPct(10, 0), 0);
});

test('getHubViewportBudgets returns bounded single-frame page sizes per viewport class', () => {
  const desktop = getHubViewportBudgets(1440, 900);
  assert.equal(desktop.tightLandscape, false);
  assert.equal(desktop.compactWidth, false);
  assert.equal(desktop.worldsPageSize, 6);
  assert.equal(desktop.newsPageSize, 3);
  assert.equal(desktop.achievementsPageSize, 4);

  const portrait = getHubViewportBudgets(390, 844);
  assert.equal(portrait.tightLandscape, false);
  assert.equal(portrait.compactWidth, true);
  assert.equal(portrait.worldsPageSize, 4);
  assert.equal(portrait.newsPageSize, 3);
  assert.equal(portrait.quickTravelLimit, 2);

  const tightLandscape = getHubViewportBudgets(844, 390);
  assert.equal(tightLandscape.tightLandscape, true);
  assert.equal(tightLandscape.worldsPageSize, 2);
  assert.equal(tightLandscape.newsPageSize, 1);
  assert.equal(tightLandscape.achievementsPageSize, 1);
  assert.equal(tightLandscape.quickTravelLimit, 2);
});

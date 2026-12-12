import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_IDS } from '../../game/catalog.ts';
import type { AdminPlayerProfile } from '../../game/network.ts';
import {
  filterAdminUserProfiles,
  partitionUserInventorySlots,
  sortAdminUserProfiles,
} from './adminUsersDirectory.ts';

function makeMockProfile(
  overrides: Partial<AdminPlayerProfile> & { id: string; name: string }
): AdminPlayerProfile {
  return {
    id: overrides.id,
    name: overrides.name,
    email: overrides.email ?? `${overrides.name.toLowerCase()}@alteria.io`,
    role: overrides.role ?? 'player',
    level: overrides.level ?? 1,
    xp: overrides.xp ?? 0,
    gems: overrides.gems ?? 100,
    alterbits: overrides.alterbits ?? 10,
    pixobytes: overrides.pixobytes ?? 0,
    cropMasteryLevel: overrides.cropMasteryLevel ?? 1,
    cropMasteryXp: overrides.cropMasteryXp ?? 0,
    farmablockMasteryLevel: overrides.farmablockMasteryLevel ?? 1,
    farmablockMasteryXp: overrides.farmablockMasteryXp ?? 0,
    unclaimedWl: overrides.unclaimedWl ?? 0,
    ownedWorldName: overrides.ownedWorldName ?? null,
    inventoryCount: overrides.inventoryCount ?? 0,
    inventorySlots: overrides.inventorySlots ?? 20,
    claimedAchievementsCount: overrides.claimedAchievementsCount ?? 0,
    totalAchievementsCount: overrides.totalAchievementsCount ?? 15,
    favoriteWorlds: overrides.favoriteWorlds ?? [],
    recentWorlds: overrides.recentWorlds ?? [],
    equipped: overrides.equipped ?? {},
    inventory: overrides.inventory ?? [],
    shirtColor: overrides.shirtColor ?? '#38bdf8',
    createdAt: overrides.createdAt ?? 1000,
    lastSeenAt: overrides.lastSeenAt ?? 1000,
    isOnline: overrides.isOnline ?? false,
    currentWorldName: overrides.currentWorldName ?? null,
    onlineCoords: overrides.onlineCoords ?? null,
    stats: overrides.stats ?? {
      blocksBroken: 0,
      blocksPlaced: 0,
      seedsPlanted: 0,
      gemsCollected: 0,
      worldsVisited: 1,
      vendingPurchases: 0,
      treesHarvested: 0,
      fishCaught: 0,
    },
  };
}

test('sortAdminUserProfiles orders profiles Newest to Oldest by default', () => {
  const oldest = makeMockProfile({ id: 'u-1', name: 'Alpha', createdAt: 1_700_000_000_000 });
  const middle = makeMockProfile({ id: 'u-2', name: 'Bravo', createdAt: 1_710_000_000_000 });
  const newest = makeMockProfile({ id: 'u-3', name: 'Charlie', createdAt: 1_720_000_000_000 });

  const sorted = sortAdminUserProfiles([middle, oldest, newest], 'newest_first');
  assert.deepEqual(
    sorted.map((p) => p.id),
    ['u-3', 'u-2', 'u-1']
  );

  const oldestFirst = sortAdminUserProfiles([middle, oldest, newest], 'oldest_first');
  assert.deepEqual(
    oldestFirst.map((p) => p.id),
    ['u-1', 'u-2', 'u-3']
  );
});

test('filterAdminUserProfiles supports Search By Username mode and role/online filters', () => {
  const profiles: AdminPlayerProfile[] = [
    makeMockProfile({
      id: 'id-secret-alpha',
      name: 'SkyForge',
      email: 'contact@domain.com',
      role: 'admin',
      isOnline: true,
      currentWorldName: 'NEXUS',
      createdAt: 3000,
    }),
    makeMockProfile({
      id: 'id-sky-match',
      name: 'TerraMiner',
      email: 'skyforge_fan@domain.com',
      role: 'player',
      isOnline: false,
      createdAt: 2000,
    }),
    makeMockProfile({
      id: 'id-3',
      name: 'SkyWalker',
      email: 'walker@domain.com',
      role: 'player',
      isOnline: true,
      currentWorldName: 'FARM',
      createdAt: 4000,
    }),
  ];

  // Search By Username strictly matches name and keeps Newest -> Oldest order
  const byUsername = filterAdminUserProfiles(profiles, {
    query: 'sky',
    searchMode: 'username_only',
    sortOrder: 'newest_first',
  });
  assert.deepEqual(
    byUsername.map((p) => p.name),
    ['SkyWalker', 'SkyForge']
  );

  // All fields matches email / id as well
  const byAllFields = filterAdminUserProfiles(profiles, {
    query: 'sky',
    searchMode: 'all_fields',
    sortOrder: 'newest_first',
  });
  assert.deepEqual(
    byAllFields.map((p) => p.name),
    ['SkyWalker', 'SkyForge', 'TerraMiner']
  );

  // Online-only filter
  const onlineOnly = filterAdminUserProfiles(profiles, {
    onlineOnly: true,
    sortOrder: 'newest_first',
  });
  assert.deepEqual(
    onlineOnly.map((p) => p.name),
    ['SkyWalker', 'SkyForge']
  );

  // Role filter
  const adminsOnly = filterAdminUserProfiles(profiles, {
    roleFilter: 'admin',
  });
  assert.deepEqual(
    adminsOnly.map((p) => p.name),
    ['SkyForge']
  );
});

test('partitionUserInventorySlots splits backpack items and wearable wardrobe items while preserving slotIndex', () => {
  const { backpackSlots, wardrobeSlots } = partitionUserInventorySlots([
    { itemId: ITEM_IDS.BEDROCK, qty: 40 },
    { itemId: ITEM_IDS.COOPER_PICKAXE, qty: 1 },
    { itemId: ITEM_IDS.ENTRANCE_PORTAL, qty: 15 },
    { itemId: ITEM_IDS.FARMING_HOE, qty: 1 },
  ]);

  assert.equal(backpackSlots.length, 2);
  assert.equal(backpackSlots[0]?.slotIndex, 0);
  assert.equal(backpackSlots[1]?.slotIndex, 2);

  assert.equal(wardrobeSlots.length, 2);
  assert.equal(wardrobeSlots[0]?.slotIndex, 1);
  assert.equal(wardrobeSlots[0]?.slot.itemId, ITEM_IDS.COOPER_PICKAXE);
  assert.equal(wardrobeSlots[1]?.slotIndex, 3);
  assert.equal(wardrobeSlots[1]?.slot.itemId, ITEM_IDS.FARMING_HOE);
});

test('AuthoritativeWorldStore supports listAdminUserProfiles (Newest -> Oldest), set_player_role, and targetPlayerId inventory/balance editing', async () => {
  const { AuthoritativeWorldStore } = await import('../../../server/worldStore.ts');
  const store = new AuthoritativeWorldStore();

  const adminAcc = store.getOrCreatePlayer('usr_admin_tools_1', 'AdminCommander');
  adminAcc.role = 'admin';
  adminAcc.createdAt = 1_710_000_000_000;

  const userOlder = store.getOrCreatePlayer('usr_profile_old_1', 'OlderPioneer');
  userOlder.role = 'player';
  userOlder.createdAt = 1_700_000_000_000;

  const userNewest = store.getOrCreatePlayer('usr_profile_new_1', 'NewestExplorer');
  userNewest.role = 'player';
  userNewest.createdAt = 1_725_000_000_000;

  const listed = store.listAdminUserProfiles();
  const subset = listed.filter((p) =>
    ['usr_admin_tools_1', 'usr_profile_old_1', 'usr_profile_new_1'].includes(p.id)
  );
  assert.deepEqual(
    subset.map((p) => p.id),
    ['usr_profile_new_1', 'usr_admin_tools_1', 'usr_profile_old_1']
  );

  // Role assignment via set_player_role
  const roleRes = store.handleAdminAction(adminAcc, null, {
    action: 'set_player_role',
    targetPlayerId: userNewest.id,
    targetRole: 'admin',
  });
  assert.equal(roleRes.ok, true);
  assert.equal(userNewest.role, 'admin');

  // Grant item to target user inventory
  const grantRes = store.handleAdminAction(adminAcc, null, {
    action: 'grant_item',
    targetPlayerId: userOlder.id,
    itemId: ITEM_IDS.COOPER_PICKAXE,
    qty: 1,
    equipAfterGrant: true,
  });
  assert.equal(grantRes.ok, true);
  assert.equal(userOlder.equipped.hand, ITEM_IDS.COOPER_PICKAXE);

  // Modify target user balances
  const balRes = store.handleAdminAction(adminAcc, null, {
    action: 'modify_player_values',
    targetPlayerId: userOlder.id,
    valueMode: 'set',
    gems: 7777,
    alterbits: 333,
    pixobytes: 42,
    level: 12,
  });
  assert.equal(balRes.ok, true);
  assert.equal(userOlder.gems, 7777);
  assert.equal(userOlder.alterbits, 333);
  assert.equal(userOlder.pixobytes, 42);
  assert.equal(userOlder.level, 12);

  // Clean up test accounts from disk
  store.purgeAllTestingAccountsAndWorlds();
});


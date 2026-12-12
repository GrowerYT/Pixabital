import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, ITEM_IDS } from '../../game/catalog.ts';
import { DEFAULT_GAME_CONFIG } from '../../game/config.ts';
import {
  canSpawnAndEquip,
  getSmartDefaultSpawnQty,
  matchesAdminDirectoryCategory,
} from './adminDirectory.ts';
import { handleAdminActionService } from '../../../server/domains/adminService.ts';
import type { PlayerAccount } from '../../../server/worldStore.ts';
import type { WorldStoreServiceContext } from '../../../server/domains/storeContext.ts';

function createMockAccount(overrides: Partial<PlayerAccount> = {}): PlayerAccount {
  return {
    id: 'acc_admin',
    name: 'GOD',
    email: 'god@example.com',
    role: 'admin',
    gems: 100,
    alterbits: 50,
    pixobytes: 10,
    level: 1,
    xp: 0,
    cropMasteryLevel: 1,
    cropMasteryXp: 0,
    farmablockMasteryLevel: 1,
    farmablockMasteryXp: 0,
    unclaimedWl: 0,
    inventory: [
      { itemId: ITEM_IDS.FIST, qty: 1 },
      { itemId: ITEM_IDS.WRENCH, qty: 1 },
    ],
    equipped: {},
    stats: {},
    claimedAchievements: [],
    favoriteWorlds: [],
    recentWorlds: [],
    ownedWorldName: null,
    ...overrides,
  } as PlayerAccount;
}

function createMockCtx(accounts: Map<string, PlayerAccount>): WorldStoreServiceContext {
  const worlds = new Map();
  return {
    worlds,
    getGameConfig: () => DEFAULT_GAME_CONFIG,
    savePlayer: (acc: PlayerAccount) => {
      accounts.set(acc.id, acc);
    },
    loadPlayerById: (id: string) => accounts.get(id) ?? null,
    findPlayerByNameOrId: (q: string) => {
      for (const acc of accounts.values()) {
        if (acc.id === q || acc.name.toLowerCase() === q.toLowerCase()) return acc;
      }
      return null;
    },
    addInventoryPartial: (acc: PlayerAccount, itemId: number, qty: number) => {
      const existing = acc.inventory.find((s) => s.itemId === itemId);
      if (existing) {
        existing.qty += qty;
      } else {
        acc.inventory.push({ itemId, qty });
      }
      return { added: qty, remainder: 0 };
    },
    grantFishingRodInstance: (acc: PlayerAccount, itemId: number) => {
      acc.inventory.push({ itemId, qty: 1, rodInstanceId: `rod_${Date.now()}` });
      return true;
    },
  } as unknown as WorldStoreServiceContext;
}

test('Admin Directory categories cleanly separate armor, capes, auras, tools, blocks, and walls', () => {
  const dirt = CATALOG[ITEM_IDS.GP_DIRT];
  const woodWall = CATALOG[ITEM_IDS.GP_WOODEN_BACKGROUND];
  const ironHelm = CATALOG[ITEM_IDS.WEAR_IRON_BARBUTE_HELM];
  const ironCape = CATALOG[ITEM_IDS.WEAR_CRIMSON_CLOAK];
  const celestialAura = CATALOG[ITEM_IDS.WEAR_AURA_CELESTIAL];
  const pickaxe = CATALOG[ITEM_IDS.IRON_PICKAXE];

  assert.ok(dirt && woodWall && ironHelm && ironCape && celestialAura && pickaxe);

  assert.equal(matchesAdminDirectoryCategory(dirt, 'blocks'), true);
  assert.equal(matchesAdminDirectoryCategory(dirt, 'walls'), false);
  assert.equal(matchesAdminDirectoryCategory(woodWall, 'walls'), true);

  assert.equal(matchesAdminDirectoryCategory(ironHelm, 'armor'), true);
  assert.equal(matchesAdminDirectoryCategory(ironHelm, 'capes_wings'), false);
  assert.equal(matchesAdminDirectoryCategory(ironHelm, 'auras'), false);

  assert.equal(matchesAdminDirectoryCategory(ironCape, 'capes_wings'), true);
  assert.equal(matchesAdminDirectoryCategory(ironCape, 'armor'), false);

  assert.equal(matchesAdminDirectoryCategory(celestialAura, 'auras'), true);
  assert.equal(matchesAdminDirectoryCategory(celestialAura, 'armor'), false);

  assert.equal(matchesAdminDirectoryCategory(pickaxe, 'tools'), true);
  assert.equal(matchesAdminDirectoryCategory(pickaxe, 'armor'), false);
});

test('Smart default spawn quantities and equip eligibility match item types', () => {
  assert.equal(getSmartDefaultSpawnQty(CATALOG[ITEM_IDS.GP_DIRT]), 50);
  assert.equal(getSmartDefaultSpawnQty(CATALOG[ITEM_IDS.WEAR_IRON_BARBUTE_HELM]), 1);
  assert.equal(getSmartDefaultSpawnQty(CATALOG[ITEM_IDS.WEAR_AURA_CELESTIAL]), 1);
  assert.equal(getSmartDefaultSpawnQty(CATALOG[ITEM_IDS.IRON_PICKAXE]), 1);
  assert.equal(getSmartDefaultSpawnQty(CATALOG[ITEM_IDS.STONE_FURNACE]), 1);
  assert.equal(getSmartDefaultSpawnQty(CATALOG[ITEM_IDS.WOODEN_SIGN]), 10);

  assert.equal(canSpawnAndEquip(CATALOG[ITEM_IDS.WEAR_IRON_BARBUTE_HELM]), true);
  assert.equal(canSpawnAndEquip(CATALOG[ITEM_IDS.WEAR_AURA_CELESTIAL]), true);
  assert.equal(canSpawnAndEquip(CATALOG[ITEM_IDS.GP_DIRT]), false);
});

test('Server adminService supports custom qty grant, clamp 999, equipAfterGrant, batch spawn, and value editing', () => {
  const admin = createMockAccount();
  const regular = createMockAccount({ id: 'acc_player', name: 'Hero', role: 'player', gems: 10 });
  const accounts = new Map<string, PlayerAccount>([
    [admin.id, admin],
    [regular.id, regular],
  ]);
  const ctx = createMockCtx(accounts);

  // Non-admin must be rejected
  const denied = handleAdminActionService(ctx, regular, null, {
    action: 'modify_player_values',
    valueMode: 'set',
    gems: 99999,
  });
  assert.equal(denied.ok, false);
  assert.equal(regular.gems, 10);

  // Custom qty grant (37 dirt)
  const grantCustom = handleAdminActionService(ctx, admin, null, {
    action: 'grant_item',
    itemId: ITEM_IDS.GP_DIRT,
    qty: 37,
  });
  assert.equal(grantCustom.ok, true);
  assert.equal(admin.inventory.find((s) => s.itemId === ITEM_IDS.GP_DIRT)?.qty, 37);

  // Max qty clamp (999)
  const grantClamped = handleAdminActionService(ctx, admin, null, {
    action: 'grant_item',
    itemId: ITEM_IDS.RIFT_STONE,
    qty: 5000,
  });
  assert.equal(grantClamped.ok, true);
  assert.equal(admin.inventory.find((s) => s.itemId === ITEM_IDS.RIFT_STONE)?.qty, 999);

  // Spawn & Equip Aura
  const grantEquip = handleAdminActionService(ctx, admin, null, {
    action: 'grant_item',
    itemId: ITEM_IDS.WEAR_AURA_CELESTIAL,
    qty: 1,
    equipAfterGrant: true,
  });
  assert.equal(grantEquip.ok, true);
  assert.equal(admin.equipped.aura, ITEM_IDS.WEAR_AURA_CELESTIAL);

  // Batch spawn selected items
  const batchRes = handleAdminActionService(ctx, admin, null, {
    action: 'grant_items_batch',
    items: [
      { itemId: ITEM_IDS.WEAR_COPPER_GREATHELM, qty: 1 },
      { itemId: ITEM_IDS.GP_WOOD_BLOCK, qty: 25 },
    ],
  });
  assert.equal(batchRes.ok, true);
  assert.equal(admin.inventory.find((s) => s.itemId === ITEM_IDS.WEAR_COPPER_GREATHELM)?.qty, 1);
  assert.equal(admin.inventory.find((s) => s.itemId === ITEM_IDS.GP_WOOD_BLOCK)?.qty, 25);

  // Modify player values: Set Gems, DigiBits, Pixobytes, Level & Masteries
  const setRes = handleAdminActionService(ctx, admin, null, {
    action: 'modify_player_values',
    valueMode: 'set',
    gems: 777,
    alterbits: 1250,
    pixobytes: 42,
    level: 12,
    cropMasteryLevel: 8,
    farmablockMasteryLevel: 6,
  });
  assert.equal(setRes.ok, true);
  assert.equal(admin.gems, 777);
  assert.equal(admin.alterbits, 1250);
  assert.equal(admin.pixobytes, 42);
  assert.equal(admin.level, 12);
  assert.equal(admin.cropMasteryLevel, 8);
  assert.equal(admin.farmablockMasteryLevel, 6);

  // Modify another player's XP & Gems in 'add' mode
  const addTarget = handleAdminActionService(ctx, admin, null, {
    action: 'modify_player_values',
    targetPlayerId: regular.id,
    valueMode: 'add',
    gems: 250,
    xp: 500,
  });
  assert.equal(addTarget.ok, true);
  assert.equal(regular.gems, 260);
  assert.ok(regular.level > 1 || regular.xp > 0);
});

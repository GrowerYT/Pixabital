import { ACHIEVEMENTS, getItemDef, ITEM_IDS } from '../../src/game/catalog.ts';
import { PLAYER_HEIGHT, PLAYER_WIDTH, TILE_SIZE } from '../../src/game/constants.ts';
import { isSystemWorld } from '../../src/game/expansion.ts';
import {
  clampRodHandlingQuality,
  getRodProfile,
  handlingQualityLevelToTier,
  handlingTierToQualityLevel,
  ROD_HANDLING_TIER_LABELS,
  type RodHandlingQualityLevel,
} from '../../src/game/fishing.ts';
import type { AdminPlayerProfile, RemotePlayerState, UserRole } from '../../src/game/network.ts';
import {
  addMasteryXp,
  addXp,
  getWardrobeSlotForItem,
  inBoundsWorld,
  isFishingRodItem,
  isWardrobeItem,
  sortInventorySlots,
  tileIndexIn,
  worldHeight,
  worldWidth,
} from '../../src/game/rules.ts';
import { generateWorld, NEXUS_LAYOUT_VERSION } from '../../src/game/worldGen.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function buildAdminPlayerProfile(
  ctx: WorldStoreServiceContext,
  target: PlayerAccount
): AdminPlayerProfile {
  const cred = ctx.getCredentialForPlayer(target);

  let isOnline = false;
  let currentWorldName: string | null = null;
  let onlineCoords: { tx: number; ty: number } | null = null;
  for (const [wName, live] of ctx.worlds.entries()) {
    const rp = live.players.get(target.id);
    if (rp) {
      isOnline = true;
      currentWorldName = wName;
      onlineCoords = {
        tx: Math.max(0, Math.floor((rp.x + PLAYER_WIDTH * 0.5) / TILE_SIZE)),
        ty: Math.max(0, Math.floor((rp.y + PLAYER_HEIGHT * 0.5) / TILE_SIZE)),
      };
      break;
    }
  }

  const ownedWorldName = target.ownedWorldName ?? ctx.getUserPersonalWorld(target.id);
  const nonEmptyInventory = target.inventory.filter((s) => s && s.qty > 0);

  return {
    id: target.id,
    name: target.name,
    email: target.email || cred?.email || 'N/A',
    role: target.role,
    level: target.level,
    xp: target.xp,
    gems: target.gems,
    alterbits: target.alterbits,
    pixobytes: target.pixobytes ?? 0,
    cropMasteryLevel: target.cropMasteryLevel ?? 1,
    cropMasteryXp: target.cropMasteryXp ?? 0,
    farmablockMasteryLevel: target.farmablockMasteryLevel ?? 1,
    farmablockMasteryXp: target.farmablockMasteryXp ?? 0,
    unclaimedWl: target.unclaimedWl ?? 0,
    ownedWorldName: ownedWorldName ?? null,
    inventoryCount: nonEmptyInventory.length,
    inventorySlots: ctx.getMaxBackpackSlots(target),
    inventory: nonEmptyInventory.map((s) => ({ ...s })),
    equipped: { ...target.equipped },
    shirtColor: target.shirtColor,
    stats: target.stats as Record<string, number>,
    claimedAchievementsCount: target.claimedAchievements.length,
    totalAchievementsCount: ACHIEVEMENTS.length,
    favoriteWorlds: target.favoriteWorlds,
    recentWorlds: target.recentWorlds,
    createdAt: target.createdAt ?? cred?.createdAt ?? null,
    isOnline,
    currentWorldName,
    onlineCoords,
    lastSeenAt: isOnline
      ? Date.now()
      : (target.lastSeenAt ?? target.createdAt ?? cred?.createdAt ?? null),
  };
}

export function getAdminPlayerProfileService(
  ctx: WorldStoreServiceContext,
  targetNameOrId: string
): AdminPlayerProfile | null {
  const target = ctx.loadPlayerById(targetNameOrId) ?? ctx.findPlayerByNameOrId(targetNameOrId);
  if (!target) return null;
  return buildAdminPlayerProfile(ctx, target);
}

/**
 * Lists all registered server user profiles ordered from Newest to Oldest (`createdAt` descending).
 */
export function listAdminUserProfilesService(
  ctx: WorldStoreServiceContext
): AdminPlayerProfile[] {
  const accounts = ctx.listAllPlayerAccounts();
  const profiles = accounts.map((acc) => buildAdminPlayerProfile(ctx, acc));
  return profiles.sort((a, b) => {
    const aTime = a.createdAt ?? a.lastSeenAt ?? 0;
    const bTime = b.createdAt ?? b.lastSeenAt ?? 0;
    if (bTime !== aTime) return bTime - aTime;
    return a.name.localeCompare(b.name);
  });
}

export function handleAdminActionService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  live: LiveWorld | null,
  opts: {
    action:
      | 'grant_item'
      | 'grant_items_batch'
      | 'modify_player_values'
      | 'set_player_role'
      | 'set_rod_quality'
      | 'grant_gems'
      | 'clear_inventory'
      | 'delete_inventory_slot'
      | 'grow_all_trees'
      | 'reset_config'
      | 'rebuild_nexus'
      | 'sys_paint_tile'
      | 'sys_clear_tile'
      | 'sys_fill_rect'
      | 'sys_set_spawn'
      | 'sys_reset_world';
    itemId?: number;
    qty?: number;
    items?: Array<{ itemId: number; qty: number }>;
    equipAfterGrant?: boolean;
    targetPlayerId?: string;
    targetRole?: UserRole;
    gems?: number;
    valueMode?: 'add' | 'set';
    alterbits?: number;
    pixobytes?: number;
    xp?: number;
    level?: number;
    cropMasteryLevel?: number;
    cropMasteryXp?: number;
    farmablockMasteryLevel?: number;
    farmablockMasteryXp?: number;
    slotIndex?: number;
    rodInstanceId?: string;
    rodHandlingQuality?: RodHandlingQualityLevel;
    fishInstanceId?: string;
    tx?: number;
    ty?: number;
    tx2?: number;
    ty2?: number;
    layer?: 'fg' | 'bg' | 'both';
    inventoryLayer?: 'backpack' | 'wardrobe' | 'all';
  }
):
  | {
      ok: true;
      notice: string;
      grownTiles?: { tx: number; ty: number }[];
      updatedTiles?: { tx: number; ty: number }[];
      fullWorldSync?: boolean;
      configReset?: boolean;
      modifiedAccountId?: string;
      syncRemotePlayer?: boolean;
    }
  | { ok: false; message: string } {
  if (account.role !== 'admin') {
    return { ok: false, message: 'Administrator role required.' };
  }
  const resolveTargetAccount = (): PlayerAccount | null => {
    const rawTarget = typeof opts.targetPlayerId === 'string' ? opts.targetPlayerId.trim() : '';
    if (!rawTarget || rawTarget === account.id) return account;
    return ctx.loadPlayerById(rawTarget) ?? ctx.findPlayerByNameOrId(rawTarget);
  };
  if (opts.action === 'reset_config') {
    ctx.resetGameConfig();
    return { ok: true, notice: 'Reset mechanics and drop rates to defaults.', configReset: true };
  }
  if (opts.action === 'grant_gems') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const amt = Math.max(1, Math.min(1000000, Math.floor(Number(opts.gems ?? 100))));
    target.gems = Math.min(10000000, Math.max(0, Math.floor(target.gems || 0)) + amt);
    ctx.savePlayer(target);
    return {
      ok: true,
      notice: target.id === account.id ? `Granted +${amt} Gems.` : `Granted +${amt} Gems to ${target.name}.`,
      modifiedAccountId: target.id,
    };
  }
  if (opts.action === 'modify_player_values') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const mode: 'add' | 'set' = opts.valueMode === 'set' ? 'set' : 'add';
    const ds = ctx.getGameConfig().datasets;
    const changes: string[] = [];
    let syncRemotePlayer = false;

    const clampCur = (n: number) => Math.max(0, Math.min(1_000_000_000, Math.floor(n)));
    const clampDelta = (n: number) => Math.max(-1_000_000_000, Math.min(1_000_000_000, Math.floor(n)));

    if (typeof opts.gems === 'number' && Number.isFinite(opts.gems)) {
      if (mode === 'set') {
        target.gems = clampCur(opts.gems);
        changes.push(`Gems = ${target.gems}`);
      } else {
        const d = clampDelta(opts.gems);
        target.gems = clampCur((target.gems ?? 0) + d);
        changes.push(`Gems ${d >= 0 ? `+${d}` : d}`);
      }
    }
    if (typeof opts.alterbits === 'number' && Number.isFinite(opts.alterbits)) {
      if (mode === 'set') {
        target.alterbits = clampCur(opts.alterbits);
        changes.push(`DigiBits = ${target.alterbits}`);
      } else {
        const d = clampDelta(opts.alterbits);
        target.alterbits = clampCur((target.alterbits ?? 0) + d);
        changes.push(`DigiBits ${d >= 0 ? `+${d}` : d}`);
      }
    }
    if (typeof opts.pixobytes === 'number' && Number.isFinite(opts.pixobytes)) {
      if (mode === 'set') {
        target.pixobytes = clampCur(opts.pixobytes);
        changes.push(`Pixobytes = ${target.pixobytes}`);
      } else {
        const d = clampDelta(opts.pixobytes);
        target.pixobytes = clampCur((target.pixobytes ?? 0) + d);
        changes.push(`Pixobytes ${d >= 0 ? `+${d}` : d}`);
      }
    }

    const mainMaxLvl = Math.max(5, ds?.playerMainXp?.maxLevel ?? 100);
    if (typeof opts.level === 'number' && Number.isFinite(opts.level)) {
      const nextLvl =
        mode === 'set'
          ? Math.max(1, Math.min(mainMaxLvl, Math.floor(opts.level)))
          : Math.max(1, Math.min(mainMaxLvl, (target.level ?? 1) + Math.floor(opts.level)));
      target.level = nextLvl;
      if (mode === 'set' && opts.xp === undefined) {
        target.xp = 0;
      }
      syncRemotePlayer = true;
      changes.push(`Level = ${target.level}`);
    }
    if (typeof opts.xp === 'number' && Number.isFinite(opts.xp)) {
      if (mode === 'set') {
        const rawXp = Math.max(0, Math.min(1_000_000, Math.floor(opts.xp)));
        const res = addXp(target.level ?? 1, rawXp, 0, ds?.playerMainXp);
        target.level = res.level;
        target.xp = res.xp;
        syncRemotePlayer = true;
        changes.push(`XP = ${target.xp} (Lv.${target.level})`);
      } else {
        const delta = Math.max(0, Math.min(10_000_000, Math.floor(opts.xp)));
        const res = addXp(target.level ?? 1, target.xp ?? 0, delta, ds?.playerMainXp);
        target.level = res.level;
        target.xp = res.xp;
        syncRemotePlayer = true;
        changes.push(`+${delta} XP (Lv.${target.level})`);
      }
    }

    const cropMaxLvl = Math.max(5, ds?.cropMastery?.maxLevel ?? 50);
    if (typeof opts.cropMasteryLevel === 'number' && Number.isFinite(opts.cropMasteryLevel)) {
      target.cropMasteryLevel =
        mode === 'set'
          ? Math.max(1, Math.min(cropMaxLvl, Math.floor(opts.cropMasteryLevel)))
          : Math.max(1, Math.min(cropMaxLvl, (target.cropMasteryLevel ?? 1) + Math.floor(opts.cropMasteryLevel)));
      if (mode === 'set' && opts.cropMasteryXp === undefined) {
        target.cropMasteryXp = 0;
      }
      changes.push(`Crop Lv.${target.cropMasteryLevel}`);
    }
    if (typeof opts.cropMasteryXp === 'number' && Number.isFinite(opts.cropMasteryXp)) {
      const gained = Math.max(0, Math.min(10_000_000, Math.floor(opts.cropMasteryXp)));
      const res =
        mode === 'set'
          ? addMasteryXp(target.cropMasteryLevel ?? 1, gained, 0, ds?.cropMastery ?? 'crop')
          : addMasteryXp(target.cropMasteryLevel ?? 1, target.cropMasteryXp ?? 0, gained, ds?.cropMastery ?? 'crop');
      target.cropMasteryLevel = res.level;
      target.cropMasteryXp = res.xp;
      changes.push(mode === 'set' ? `Crop XP = ${res.xp} (Lv.${res.level})` : `+${gained} Crop XP`);
    }

    const farmaMaxLvl = Math.max(5, ds?.farmablockMastery?.maxLevel ?? 50);
    if (typeof opts.farmablockMasteryLevel === 'number' && Number.isFinite(opts.farmablockMasteryLevel)) {
      target.farmablockMasteryLevel =
        mode === 'set'
          ? Math.max(1, Math.min(farmaMaxLvl, Math.floor(opts.farmablockMasteryLevel)))
          : Math.max(
              1,
              Math.min(farmaMaxLvl, (target.farmablockMasteryLevel ?? 1) + Math.floor(opts.farmablockMasteryLevel))
            );
      if (mode === 'set' && opts.farmablockMasteryXp === undefined) {
        target.farmablockMasteryXp = 0;
      }
      changes.push(`Farmablock Lv.${target.farmablockMasteryLevel}`);
    }
    if (typeof opts.farmablockMasteryXp === 'number' && Number.isFinite(opts.farmablockMasteryXp)) {
      const gained = Math.max(0, Math.min(10_000_000, Math.floor(opts.farmablockMasteryXp)));
      const res =
        mode === 'set'
          ? addMasteryXp(target.farmablockMasteryLevel ?? 1, gained, 0, ds?.farmablockMastery ?? 'farmablock')
          : addMasteryXp(
              target.farmablockMasteryLevel ?? 1,
              target.farmablockMasteryXp ?? 0,
              gained,
              ds?.farmablockMastery ?? 'farmablock'
            );
      target.farmablockMasteryLevel = res.level;
      target.farmablockMasteryXp = res.xp;
      changes.push(mode === 'set' ? `Farmablock XP = ${res.xp} (Lv.${res.level})` : `+${gained} Farmablock XP`);
    }

    if (changes.length === 0) {
      return { ok: false, message: 'No player value changes specified.' };
    }
    ctx.savePlayer(target);
    if (syncRemotePlayer) {
      for (const lw of ctx.worlds.values()) {
        const rp = lw.players.get(target.id);
        if (rp) rp.level = target.level;
      }
    }
    const who = target.id === account.id ? '' : ` for ${target.name}`;
    return {
      ok: true,
      notice: `Updated${who}: ${changes.join(', ')}.`,
      modifiedAccountId: target.id,
      syncRemotePlayer,
    };
  }
  if (opts.action === 'set_player_role') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const nextRole: UserRole = opts.targetRole === 'admin' ? 'admin' : 'player';
    if (target.id === account.id && nextRole !== 'admin') {
      return { ok: false, message: 'You cannot demote your own active administrator account.' };
    }
    target.role = nextRole;
    ctx.setCredentialRoleForPlayer(target, nextRole);
    ctx.savePlayer(target);
    for (const lw of ctx.worlds.values()) {
      const rp = lw.players.get(target.id);
      if (rp) rp.role = nextRole;
    }
    return {
      ok: true,
      notice: `Assigned role ${nextRole.toUpperCase()} to ${target.name}.`,
      modifiedAccountId: target.id,
      syncRemotePlayer: true,
    };
  }
  if (opts.action === 'clear_inventory') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const who = target.id === account.id ? '' : ` for ${target.name}`;
    const targetLayer = opts.inventoryLayer ?? 'all';
    if (targetLayer === 'backpack') {
      const removedCount = target.inventory.filter(
        (s) => s.itemId !== ITEM_IDS.FIST && s.itemId !== ITEM_IDS.WRENCH && !isWardrobeItem(s.itemId)
      ).length;
      target.inventory = sortInventorySlots(
        target.inventory.filter(
          (s) => s.itemId === ITEM_IDS.FIST || s.itemId === ITEM_IDS.WRENCH || isWardrobeItem(s.itemId)
        )
      );
      ctx.savePlayer(target);
      return {
        ok: true,
        notice: `Cleared ${removedCount} Backpack slot${removedCount === 1 ? '' : 's'}${who} (Wardrobe & core tools preserved).`,
        modifiedAccountId: target.id,
      };
    }
    if (targetLayer === 'wardrobe') {
      const removedCount = target.inventory.filter((s) => isWardrobeItem(s.itemId)).length;
      target.inventory = sortInventorySlots(
        target.inventory.filter((s) => !isWardrobeItem(s.itemId))
      );
      target.equipped = {};
      for (const lw of ctx.worlds.values()) {
        const rp = lw.players.get(target.id);
        if (rp) rp.equipped = target.equipped;
      }
      ctx.savePlayer(target);
      return {
        ok: true,
        notice: `Cleared ${removedCount} Wardrobe slot${removedCount === 1 ? '' : 's'}${who} (Backpack & core tools preserved).`,
        modifiedAccountId: target.id,
        syncRemotePlayer: true,
      };
    }
    const removedCount = target.inventory.filter(
      (s) => s.itemId !== ITEM_IDS.FIST && s.itemId !== ITEM_IDS.WRENCH
    ).length;
    target.inventory = [
      { itemId: ITEM_IDS.FIST, qty: 1 },
      { itemId: ITEM_IDS.WRENCH, qty: 1 },
    ];
    target.equipped = {};
    for (const lw of ctx.worlds.values()) {
      const rp = lw.players.get(target.id);
      if (rp) rp.equipped = target.equipped;
    }
    ctx.savePlayer(target);
    return {
      ok: true,
      notice: `Cleared ${removedCount} inventory slot${removedCount === 1 ? '' : 's'}${who} (retained Fist & Tinker Wrench).`,
      modifiedAccountId: target.id,
      syncRemotePlayer: true,
    };
  }
  if (opts.action === 'delete_inventory_slot') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    let targetIdx = -1;
    if (
      typeof opts.slotIndex === 'number' &&
      Number.isInteger(opts.slotIndex) &&
      opts.slotIndex >= 0 &&
      opts.slotIndex < target.inventory.length
    ) {
      targetIdx = opts.slotIndex;
    } else if (opts.fishInstanceId) {
      targetIdx = target.inventory.findIndex((s) => s.fishInstanceId === opts.fishInstanceId);
    } else if (opts.rodInstanceId) {
      targetIdx = target.inventory.findIndex((s) => s.rodInstanceId === opts.rodInstanceId);
    } else if (typeof opts.itemId === 'number') {
      targetIdx = target.inventory.findIndex((s) => s.itemId === opts.itemId);
    }
    if (targetIdx < 0 || targetIdx >= target.inventory.length) {
      return { ok: false, message: 'Inventory slot not found.' };
    }
    const targetSlot = target.inventory[targetIdx];
    if (targetSlot.itemId === ITEM_IDS.FIST || targetSlot.itemId === ITEM_IDS.WRENCH) {
      return { ok: false, message: 'Core Fist and Tinker Wrench tools cannot be deleted.' };
    }
    const [removed] = target.inventory.splice(targetIdx, 1);
    const removedDef = getItemDef(removed.itemId);
    let unequippedNow = false;
    if (
      removedDef?.wearableSlot &&
      target.equipped[removedDef.wearableSlot] === removed.itemId &&
      !target.inventory.some((s) => s.itemId === removed.itemId && s.qty > 0)
    ) {
      delete target.equipped[removedDef.wearableSlot];
      for (const lw of ctx.worlds.values()) {
        const rp = lw.players.get(target.id);
        if (rp) rp.equipped = target.equipped;
      }
      unequippedNow = true;
    }
    target.inventory = sortInventorySlots(target.inventory);
    ctx.savePlayer(target);
    const who = target.id === account.id ? '' : ` from ${target.name}`;
    return {
      ok: true,
      notice: `Deleted ${removed.qty}× ${removedDef?.name ?? `#${removed.itemId}`} slot${who}.`,
      modifiedAccountId: target.id,
      syncRemotePlayer: unequippedNow,
    };
  }
  if (opts.action === 'grant_item') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const itemId = Number(opts.itemId ?? 0);
    const qty = Math.max(1, Math.min(999, Math.floor(Number(opts.qty ?? 10))));
    const def = getItemDef(itemId);
    if (!def || itemId === ITEM_IDS.AIR) {
      return { ok: false, message: 'Invalid item selected.' };
    }
    const addRes = ctx.addInventoryPartial(target, itemId, qty, {
      rodHandlingQuality: opts.rodHandlingQuality,
    });
    if (addRes.added <= 0) {
      return { ok: false, message: 'No free inventory slots available.' };
    }
    let equippedNow = false;
    if (opts.equipAfterGrant) {
      const slot = getWardrobeSlotForItem(itemId);
      if (slot && (slot !== 'bait' || isFishingRodItem(target.equipped.hand))) {
        target.equipped[slot] = itemId;
        if (slot === 'hand' && !isFishingRodItem(itemId) && target.equipped.bait) {
          delete target.equipped.bait;
        }
        for (const lw of ctx.worlds.values()) {
          const rp = lw.players.get(target.id);
          if (rp) rp.equipped = target.equipped;
        }
        equippedNow = true;
      }
    }
    ctx.savePlayer(target);
    const who = target.id === account.id ? '' : ` to ${target.name}`;
    if (def.toolKind === 'rod') {
      const rodCfg = getRodProfile(itemId, ctx.getGameConfig().fishing.system);
      const grantedQuality = clampRodHandlingQuality(
        opts.rodHandlingQuality ??
          (rodCfg ? handlingTierToQualityLevel(rodCfg.handlingTier) : 1)
      );
      const tierLabel = ROD_HANDLING_TIER_LABELS[handlingQualityLevelToTier(grantedQuality)];
      return {
        ok: true,
        notice: `Acquired ${addRes.added}× ${def.name} (${tierLabel})${equippedNow ? ' & equipped' : ''}${who}.`,
        modifiedAccountId: target.id,
        syncRemotePlayer: equippedNow,
      };
    }
    return {
      ok: true,
      notice: `Granted ${addRes.added}× ${def.name}${equippedNow ? ' & equipped' : ''}${who}.`,
      modifiedAccountId: target.id,
      syncRemotePlayer: equippedNow,
    };
  }
  if (opts.action === 'grant_items_batch') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const rawItems = Array.isArray(opts.items) ? opts.items.slice(0, 25) : [];
    if (rawItems.length === 0) {
      return { ok: false, message: 'Select at least one item to spawn.' };
    }
    let grantedTypes = 0;
    let totalUnits = 0;
    let skipped = 0;
    for (const entry of rawItems) {
      const itemId = Number(entry?.itemId ?? 0);
      const qty = Math.max(1, Math.min(999, Math.floor(Number(entry?.qty ?? 1))));
      const def = getItemDef(itemId);
      if (!def || itemId === ITEM_IDS.AIR) {
        skipped += 1;
        continue;
      }
      const addRes = ctx.addInventoryPartial(target, itemId, qty);
      if (addRes.added > 0) {
        grantedTypes += 1;
        totalUnits += addRes.added;
      } else {
        skipped += 1;
      }
    }
    if (grantedTypes === 0) {
      return { ok: false, message: 'No free inventory slots available for batch spawn.' };
    }
    ctx.savePlayer(target);
    const who = target.id === account.id ? '' : ` to ${target.name}`;
    return {
      ok: true,
      notice: `Spawned ${grantedTypes} item type${grantedTypes === 1 ? '' : 's'} (${totalUnits} total)${who}${skipped > 0 ? ` · ${skipped} skipped` : ''}.`,
      modifiedAccountId: target.id,
    };
  }
  if (opts.action === 'set_rod_quality') {
    const target = resolveTargetAccount();
    if (!target) return { ok: false, message: 'Target player account not found.' };
    const nextQuality = clampRodHandlingQuality(opts.rodHandlingQuality ?? 1);
    const rodInstanceId =
      typeof opts.rodInstanceId === 'string' ? opts.rodInstanceId.trim() : '';
    const targetItemId = Number(opts.itemId ?? 0);
    let updatedCount = 0;
    let lastRodName = 'Fishing Rod';
    for (const slot of target.inventory) {
      const def = getItemDef(slot.itemId);
      if (def?.toolKind !== 'rod') continue;
      const matchInstance = rodInstanceId.length > 0 && slot.rodInstanceId === rodInstanceId;
      const matchItem =
        rodInstanceId.length === 0 && targetItemId > 0 && slot.itemId === targetItemId;
      if (matchInstance || matchItem) {
        slot.rodHandlingQuality = nextQuality;
        updatedCount += 1;
        lastRodName = def.name;
      }
    }
    if (updatedCount === 0) {
      return { ok: false, message: 'Target fishing rod not found in inventory.' };
    }
    ctx.savePlayer(target);
    const tierLabel = ROD_HANDLING_TIER_LABELS[handlingQualityLevelToTier(nextQuality)];
    const who = target.id === account.id ? '' : ` for ${target.name}`;
    return {
      ok: true,
      notice: `Modified ${lastRodName} quality to ${tierLabel}${who}.`,
      modifiedAccountId: target.id,
    };
  }
  if (opts.action === 'grow_all_trees') {
    if (!live) return { ok: false, message: 'Join a world to grow planted trees.' };
    const now = Date.now();
    const grownTiles: { tx: number; ty: number }[] = [];
    for (const plant of Object.values(live.state.plants)) {
      plant.maturityAt = now - 1000;
      grownTiles.push({ tx: plant.x, ty: plant.y });
    }
    live.state.revision += 1;
    ctx.saveWorld(live);
    return { ok: true, notice: `Matured ${grownTiles.length} planted trees.`, grownTiles };
  }
  if (opts.action === 'sys_paint_tile') {
    if (!live) return { ok: false, message: 'Join a world to modify tiles.' };
    const tx = Math.floor(Number(opts.tx ?? -1));
    const ty = Math.floor(Number(opts.ty ?? -1));
    const itemId = Number(opts.itemId ?? 0);
    const layer = opts.layer ?? 'fg';
    if (!inBoundsWorld(live.state, tx, ty)) {
      return { ok: false, message: 'Coordinates out of world bounds.' };
    }
    const changed = ctx.applyAdminTileSet(live, tx, ty, itemId, layer, account.id, account.name);
    if (!changed) {
      return { ok: false, message: 'Cannot modify that tile with selected item.' };
    }
    live.state.revision += 1;
    ctx.saveWorld(live);
    const name = getItemDef(itemId)?.name ?? 'Tile';
    return {
      ok: true,
      notice: `Placed ${name} at (${tx}, ${ty}) in ${live.state.name}.`,
      updatedTiles: [{ tx, ty }],
    };
  }
  if (opts.action === 'sys_clear_tile') {
    if (!live) return { ok: false, message: 'Join a world to modify tiles.' };
    const tx = Math.floor(Number(opts.tx ?? -1));
    const ty = Math.floor(Number(opts.ty ?? -1));
    const layer = opts.layer ?? 'fg';
    if (!inBoundsWorld(live.state, tx, ty)) {
      return { ok: false, message: 'Coordinates out of world bounds.' };
    }
    const changed = ctx.applyAdminTileSet(live, tx, ty, ITEM_IDS.AIR, layer, account.id, account.name);
    if (!changed) {
      return { ok: false, message: 'Cannot clear that tile.' };
    }
    live.state.revision += 1;
    ctx.saveWorld(live);
    return {
      ok: true,
      notice: `Cleared ${layer.toUpperCase()} at (${tx}, ${ty}) in ${live.state.name}.`,
      updatedTiles: [{ tx, ty }],
    };
  }
  if (opts.action === 'sys_fill_rect') {
    if (!live) return { ok: false, message: 'Join a world to fill tiles.' };
    const x1 = Math.max(0, Math.min((live.state.width || 100) - 1, Math.floor(Number(opts.tx ?? 0))));
    const y1 = Math.max(0, Math.min((live.state.height || 60) - 2, Math.floor(Number(opts.ty ?? 0))));
    const x2 = Math.max(0, Math.min((live.state.width || 100) - 1, Math.floor(Number(opts.tx2 ?? x1))));
    const y2 = Math.max(0, Math.min((live.state.height || 60) - 2, Math.floor(Number(opts.ty2 ?? y1))));
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);
    const area = (maxX - minX + 1) * (maxY - minY + 1);
    if (area > 400) {
      return { ok: false, message: `Selection too large (${area} tiles). Max 400 tiles per fill.` };
    }
    const itemId = Number(opts.itemId ?? ITEM_IDS.AIR);
    const layer = opts.layer ?? 'fg';
    const updatedTiles: { tx: number; ty: number }[] = [];
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (ctx.applyAdminTileSet(live, tx, ty, itemId, layer, account.id, account.name)) {
          updatedTiles.push({ tx, ty });
        }
      }
    }
    live.state.revision += 1;
    ctx.saveWorld(live);
    const itemLabel = itemId === ITEM_IDS.AIR ? 'Air (Clear)' : (getItemDef(itemId)?.name ?? `#${itemId}`);
    return {
      ok: true,
      notice: `Filled ${updatedTiles.length} tiles (${minX},${minY}→${maxX},${maxY}) with ${itemLabel}.`,
      updatedTiles: updatedTiles.length <= 36 ? updatedTiles : undefined,
      fullWorldSync: updatedTiles.length > 36,
    };
  }
  if (opts.action === 'sys_set_spawn') {
    if (!live) return { ok: false, message: 'Join a world to set spawn.' };
    const tx = Math.max(1, Math.min((live.state.width || 100) - 2, Math.floor(Number(opts.tx ?? live.state.spawnX))));
    const ty = Math.max(1, Math.min((live.state.height || 60) - 7, Math.floor(Number(opts.ty ?? live.state.spawnY))));
    live.state.spawnX = tx;
    live.state.spawnY = ty;
    const idx = tileIndexIn(live.state, tx, ty);
    ctx.clearTileMetadata(live, tx, ty);
    live.state.fg[idx] = ITEM_IDS.ENTRANCE_PORTAL;
    live.state.revision += 1;
    ctx.saveWorld(live);
    return {
      ok: true,
      notice: `Updated ${live.state.name} spawn point to (${tx}, ${ty}).`,
      fullWorldSync: true,
    };
  }
  if (opts.action === 'rebuild_nexus') {
    const nexusLive = ctx.getOrCreateWorld('NEXUS');
    const regenerated = ctx.hydrateWorldDefaults(generateWorld('NEXUS'));
    regenerated.revision = (nexusLive.state.revision ?? 1) + 1;
    nexusLive.state = regenerated;
    nexusLive.damage.clear();
    nexusLive.drops.clear();
    nexusLive.fluidFrontier = ctx.seedInitialFluidFrontier(regenerated);
    for (const k of Array.from(ctx.lastKnownPositions.keys())) {
      if (k.startsWith('NEXUS:')) ctx.lastKnownPositions.delete(k);
    }
    const defaultX = regenerated.spawnX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
    const defaultY = (regenerated.spawnY + 1) * TILE_SIZE - PLAYER_HEIGHT;
    for (const rp of nexusLive.players.values()) {
      rp.x = defaultX;
      rp.y = defaultY;
      rp.vx = 0;
      rp.vy = 0;
    }
    ctx.saveWorld(nexusLive);
    return {
      ok: true,
      notice: `Rebuilt NEXUS Sci-Fi Floating Platform Hub (v${NEXUS_LAYOUT_VERSION}).`,
      fullWorldSync: true,
    };
  }
  if (opts.action === 'sys_reset_world') {
    if (!live) return { ok: false, message: 'Join a world first.' };
    if (!isSystemWorld(live.state.name) && live.state.worldLock) {
      return { ok: false, message: 'Cannot reset player-owned realms. Only System & public worlds can be reset.' };
    }
    const regenerated = ctx.hydrateWorldDefaults(generateWorld(live.state.name));
    regenerated.revision = (live.state.revision ?? 1) + 1;
    live.state = regenerated;
    live.damage.clear();
    live.drops.clear();
    live.fluidFrontier = ctx.seedInitialFluidFrontier(regenerated);
    for (const k of Array.from(ctx.lastKnownPositions.keys())) {
      if (k.startsWith(`${live.state.name}:`)) ctx.lastKnownPositions.delete(k);
    }
    const defaultX = regenerated.spawnX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
    const defaultY = (regenerated.spawnY + 1) * TILE_SIZE - PLAYER_HEIGHT;
    for (const rp of live.players.values()) {
      rp.x = defaultX;
      rp.y = defaultY;
      rp.vx = 0;
      rp.vy = 0;
    }
    ctx.saveWorld(live);
    return {
      ok: true,
      notice: `Regenerated default layout for ${live.state.name}.`,
      fullWorldSync: true,
    };
  }
  return { ok: false, message: 'Unknown admin action.' };
}

export function handleAdminTeleportEntityService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  live: LiveWorld | null,
  opts: {
    entityKind: 'player' | 'npc';
    entityId: string;
    targetTx?: number;
    targetTy?: number;
    summon?: boolean;
  }
):
  | {
      ok: true;
      kind: 'player';
      playerId: string;
      remote: RemotePlayerState;
      tx: number;
      ty: number;
      notice: string;
      snapshot: ReturnType<WorldStoreServiceContext['listWorldEntities']>;
    }
  | {
      ok: true;
      kind: 'npc';
      itemId: number;
      npcName: string;
      oldTx: number;
      oldTy: number;
      tx: number;
      ty: number;
      notice: string;
      snapshot: ReturnType<WorldStoreServiceContext['listWorldEntities']>;
    }
  | { ok: false; message: string } {
  if (account.role !== 'admin') {
    return { ok: false, message: 'Administrator role required.' };
  }
  if (!live) {
    return { ok: false, message: 'Join a world to manage entities.' };
  }

  const w = worldWidth(live.state);
  const h = worldHeight(live.state);
  const adminRemote = live.players.get(account.id);
  const adminTx = adminRemote
    ? Math.max(0, Math.min(w - 1, Math.floor((adminRemote.x + PLAYER_WIDTH * 0.5) / TILE_SIZE)))
    : live.state.spawnX;
  const adminTy = adminRemote
    ? Math.max(0, Math.min(h - 2, Math.floor((adminRemote.y + PLAYER_HEIGHT - 4) / TILE_SIZE)))
    : live.state.spawnY;

  const rawTx = opts.summon ? adminTx : Number(opts.targetTx);
  const rawTy = opts.summon ? adminTy : Number(opts.targetTy);
  if (!Number.isFinite(rawTx) || !Number.isFinite(rawTy)) {
    return { ok: false, message: 'Valid target coordinates (X, Y) are required.' };
  }

  if (opts.entityKind === 'player') {
    const targetRemote = live.players.get(opts.entityId);
    if (!targetRemote) {
      return { ok: false, message: 'Selected player is not currently active in this world.' };
    }
    const tx = Math.max(0, Math.min(w - 1, Math.floor(rawTx)));
    const ty = Math.max(0, Math.min(h - 2, Math.floor(rawTy)));
    targetRemote.x = tx * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5;
    targetRemote.y = (ty + 1) * TILE_SIZE - PLAYER_HEIGHT;
    targetRemote.vx = 0;
    targetRemote.vy = 0;
    targetRemote.grounded = true;
    ctx.recordPlayerPose(live.state.name, targetRemote.id, {
      x: targetRemote.x,
      y: targetRemote.y,
      vx: 0,
      vy: 0,
      facing: targetRemote.facing,
      grounded: true,
    });
    const verb = opts.summon ? 'Summoned' : 'Teleported';
    const notice = `${verb} player ${targetRemote.name} to (${tx}, ${ty}).`;
    return {
      ok: true,
      kind: 'player',
      playerId: targetRemote.id,
      remote: targetRemote,
      tx,
      ty,
      notice,
      snapshot: ctx.listWorldEntities(live, account),
    };
  }

  if (opts.entityKind === 'npc') {
    const match = /^npc:(\d+):(\d+),(\d+)$/.exec(opts.entityId);
    if (!match) {
      return { ok: false, message: 'Invalid NPC identifier.' };
    }
    const itemId = Number(match[1]);
    const oldTx = Number(match[2]);
    const oldTy = Number(match[3]);
    if (
      (itemId !== ITEM_IDS.LANDLORD_NPC && itemId !== ITEM_IDS.GREENS_VENDOR_NPC) ||
      !inBoundsWorld(live.state, oldTx, oldTy)
    ) {
      return { ok: false, message: 'NPC is out of bounds or unsupported.' };
    }
    const oldIdx = tileIndexIn(live.state, oldTx, oldTy);
    if (live.state.fg[oldIdx] !== itemId) {
      return { ok: false, message: 'NPC is no longer at that location. Refresh the list.' };
    }

    const tx = Math.max(1, Math.min(w - 2, Math.floor(rawTx)));
    const ty = Math.max(1, Math.min(h - 2, Math.floor(rawTy)));
    const npcName =
      itemId === ITEM_IDS.LANDLORD_NPC
        ? 'Landlord · Realm Steward'
        : 'Fresh Greens Vendor';

    if (tx !== oldTx || ty !== oldTy) {
      const newIdx = tileIndexIn(live.state, tx, ty);
      const destFg = live.state.fg[newIdx];
      if (destFg !== ITEM_IDS.AIR) {
        return {
          ok: false,
          message: `Cannot relocate ${npcName} to (${tx}, ${ty}): target tile is occupied.`,
        };
      }
      live.state.fg[oldIdx] = ITEM_IDS.AIR;
      live.damage.delete(`${oldTx},${oldTy}`);
      live.state.fg[newIdx] = itemId;
      live.state.revision += 1;
      ctx.saveWorld(live);
    }

    const verb = opts.summon ? 'Summoned' : 'Teleported';
    const notice = `${verb} ${npcName} to (${tx}, ${ty}).`;
    return {
      ok: true,
      kind: 'npc',
      itemId,
      npcName,
      oldTx,
      oldTy,
      tx,
      ty,
      notice,
      snapshot: ctx.listWorldEntities(live, account),
    };
  }

  return { ok: false, message: 'Unsupported entity kind.' };
}

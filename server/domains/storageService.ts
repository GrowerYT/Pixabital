import crypto from 'node:crypto';
import { getItemDef, ITEM_IDS } from '../../src/game/catalog.ts';
import {
  GUESTBOOK_MAX_ENTRIES,
  GUESTBOOK_MAX_MESSAGE_LEN,
  GUESTBOOK_MAX_TITLE_LEN,
  MAX_WARDROBE_SLOTS,
} from '../../src/game/constants.ts';
import { isSystemWorld } from '../../src/game/expansion.ts';
import { formatFishWeight, getIndividualFishGemValue, isFishItem } from '../../src/game/fishing.ts';
import type { InventorySlot } from '../../src/game/network.ts';
import {
  getWardrobeSlotForItem,
  hasEditPermission,
  inBoundsWorld,
  isWardrobeItem,
  isWithinReach,
  sortInventorySlots,
  tileIndexIn,
} from '../../src/game/rules.ts';
import { DEFAULT_SHARE_LOCK_PERMISSIONS, type ShareLockPermissions } from '../../src/game/shareLocks.ts';
import {
  normalizeMannequinSlotKey,
  normalizeMannequinSlots,
  VAULTBOX_SLOT_COUNT,
  type ArchivedFishEntry,
  type DisplayBlockRecord,
  type FishArchiveRecord,
  type GuestbookEntry,
  type GuestbookRecord,
  type MannequinRecord,
  type MannequinSlotKey,
  type ShareLockRecord,
  type VaultboxRecord,
  type VaultboxSlot,
} from '../../src/game/worldGen.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function handleConfigureLockService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    addEditorName?: string;
    removeEditorId?: string;
    permissionTargetId?: string;
    permissions?: Partial<ShareLockPermissions>;
  }
): { ok: true; shareLock: ShareLockRecord; notice: string } | { ok: false; message: string } {
  const key = `${tx},${ty}`;
  const lock = live.state.shareLocks?.[key];
  if (!lock) return { ok: false, message: 'No Share Lock found at that tile.' };
  if (lock.ownerId !== account.id && account.role !== 'admin') {
    return { ok: false, message: 'Only the world owner can manage Share Lock access.' };
  }

  lock.access = lock.access ?? {};
  if (opts.addEditorName) {
    const target = ctx.findPlayerByNameOrId(opts.addEditorName);
    if (!target) return { ok: false, message: 'Player not found. Check the exact username.' };
    if (target.id === lock.ownerId) return { ok: false, message: 'You already own this area.' };
    lock.access[target.id] = {
      playerName: target.name,
      permissions: { ...DEFAULT_SHARE_LOCK_PERMISSIONS },
    };
  }
  if (opts.removeEditorId) delete lock.access[opts.removeEditorId];
  if (opts.permissionTargetId && opts.permissions) {
    const existing = lock.access[opts.permissionTargetId];
    if (!existing) return { ok: false, message: 'That player does not have access to this Share Lock.' };
    existing.permissions = { ...DEFAULT_SHARE_LOCK_PERMISSIONS, ...existing.permissions, ...opts.permissions };
  }

  live.state.revision += 1;
  ctx.saveWorld(live);
  return { ok: true, shareLock: lock, notice: 'Share Lock access updated.' };
}

export function handleConfigureSignService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  rawText: string
): { ok: true; text: string; notice: string } | { ok: false; message: string } {
  if (isSystemWorld(live.state.name) && account.role !== 'admin') {
    return { ok: false, message: 'System world directional signs cannot be modified.' };
  }
  if (account.role !== 'admin' && !hasEditPermission(live.state, account.id, tx, ty, 'interact')) {
    return { ok: false, message: 'You do not have permission to edit this sign.' };
  }
  const idx = tileIndexIn(live.state, tx, ty);
  if (!getItemDef(live.state.fg[idx])?.key.includes('sign')) {
    return { ok: false, message: 'No Signboard at that location.' };
  }
  const cleanText = rawText.trim().slice(0, 80) || 'Empty Sign';
  live.state.signs = live.state.signs ?? {};
  live.state.signs[`${tx},${ty}`] = cleanText;
  live.state.revision += 1;
  ctx.saveWorld(live);
  return { ok: true, text: cleanText, notice: 'Signboard inscription updated.' };
}

export function handleConfigureVaultboxService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    action: 'deposit' | 'withdraw';
    itemId?: number;
    qty?: number;
    slotIndex?: number;
    invIndex?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }
): { ok: true; vaultbox: VaultboxRecord; notice: string } | { ok: false; message: string } {
  const key = `${tx},${ty}`;
  const vault = live.state.vaultboxes?.[key];
  if (!vault) return { ok: false, message: 'Vaultbox not found.' };

  const effectiveOwnerId = live.state.worldLock?.ownerId ?? vault.ownerId;
  const effectiveOwnerName = live.state.worldLock?.ownerName ?? vault.ownerName;
  if (effectiveOwnerId !== account.id && account.role !== 'admin') {
    return { ok: false, message: `Locked: Only ${effectiveOwnerName} can access this Vaultbox.` };
  }
  vault.ownerId = effectiveOwnerId;
  vault.ownerName = effectiveOwnerName;

  vault.slots = ctx.compactVaultboxSlots(vault.slots);
  const fishingSys = ctx.getGameConfig().fishing.system;

  if (opts.action === 'withdraw') {
    const slotIdx = Number(opts.slotIndex);
    if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= VAULTBOX_SLOT_COUNT) {
      return { ok: false, message: 'Invalid Vaultbox storage tile.' };
    }
    const stored = vault.slots[slotIdx];
    if (!stored || stored.qty <= 0) {
      return { ok: false, message: 'Selected storage tile is already empty.' };
    }
    const def = getItemDef(stored.itemId);
    const isFish = Boolean(isFishItem(stored.itemId) || stored.fishInstanceId);
    const isUniqueGear = Boolean(def?.maxDurability || def?.toolKind === 'rod' || isFish);
    if (isUniqueGear) {
      const inWardrobe = isWardrobeItem(stored.itemId);
      const curUsed = inWardrobe ? ctx.getWardrobeSlotCount(account) : ctx.getBackpackSlotCount(account);
      const maxSlots = inWardrobe ? MAX_WARDROBE_SLOTS : ctx.getMaxBackpackSlots(account);
      if (curUsed >= maxSlots) {
        return {
          ok: false,
          message: `${inWardrobe ? 'Wardrobe' : 'Backpack'} is full (${maxSlots}/${maxSlots} slots)! Free a slot first.`,
        };
      }

      if (isFish) {
        const wt = Math.max(1, Math.round(stored.fishWeightGrams ?? 500));
        const gemVal = getIndividualFishGemValue(
          stored.itemId,
          wt,
          stored.fishGemValue,
          fishingSys
        );
        account.inventory.push({
          itemId: stored.itemId,
          qty: 1,
          fishInstanceId: stored.fishInstanceId || crypto.randomUUID(),
          fishWeightGrams: wt,
          fishSizeTier: stored.fishSizeTier ?? 'medium',
          caughtDepth: stored.caughtDepth ?? def?.fishDepth ?? 1,
          fishGemValue: gemVal,
        });
      } else {
        account.inventory.push({ ...stored, qty: 1 });
      }
      account.inventory = sortInventorySlots(account.inventory);

      if (stored.qty > 1) {
        stored.qty -= 1;
        if (isFish) stored.fishInstanceId = crypto.randomUUID();
      } else {
        vault.slots[slotIdx] = null;
      }
      vault.slots = ctx.compactVaultboxSlots(vault.slots);
      live.state.revision += 1;
      live.dirty = true;
      ctx.saveWorld(live);
      ctx.savePlayer(account);
      const wtSuffix = isFish && stored.fishWeightGrams ? ` (${formatFishWeight(stored.fishWeightGrams)})` : '';
      return {
        ok: true,
        vaultbox: vault,
        notice: `Withdrew ${def?.name ?? 'Item'}${wtSuffix} from Vaultbox.`,
      };
    }

    const requested = opts.qty !== undefined ? Math.max(1, Math.floor(opts.qty)) : stored.qty;
    const takeQty = Math.min(stored.qty, requested);
    const addedRes = ctx.addInventoryPartial(account, stored.itemId, takeQty);
    if (addedRes.added <= 0) {
      return { ok: false, message: 'Backpack is full or stack limit reached.' };
    }
    stored.qty -= addedRes.added;
    if (stored.qty <= 0) {
      vault.slots[slotIdx] = null;
      vault.slots = ctx.compactVaultboxSlots(vault.slots);
    }
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      vaultbox: vault,
      notice: `Withdrew ${addedRes.added}× ${def?.name ?? 'Item'} from Vaultbox.`,
    };
  }

  // Deposit into Vaultbox
  const itemId = Number(opts.itemId ?? 0);
  if (itemId === ITEM_IDS.FIST || itemId === ITEM_IDS.WRENCH) {
    return { ok: false, message: 'Core tools cannot be stored in a Vaultbox.' };
  }
  const def = getItemDef(itemId);
  if (!def) return { ok: false, message: 'Unknown item.' };

  const isFish = isFishItem(itemId);
  const isUniqueGear = Boolean(def.maxDurability || def.toolKind === 'rod' || isFish);
  if (isUniqueGear) {
    let invIdx = -1;
    if (opts.fishInstanceId) {
      invIdx = account.inventory.findIndex((s) => s.fishInstanceId === opts.fishInstanceId);
    } else if (opts.rodInstanceId) {
      invIdx = account.inventory.findIndex((s) => s.rodInstanceId === opts.rodInstanceId);
    } else if (
      typeof opts.invIndex === 'number' &&
      opts.invIndex >= 0 &&
      opts.invIndex < account.inventory.length &&
      account.inventory[opts.invIndex]?.itemId === itemId
    ) {
      invIdx = opts.invIndex;
    } else {
      invIdx = account.inventory.findIndex((s) => s.itemId === itemId);
    }
    if (invIdx < 0) {
      return { ok: false, message: `You do not have ${def.name} in your Backpack.` };
    }

    const targetSlotIdx = vault.slots.findIndex((s) => s === null);
    if (targetSlotIdx < 0) {
      return { ok: false, message: `No empty Vaultbox tile available (${VAULTBOX_SLOT_COUNT} slots max).` };
    }
    const [moved] = account.inventory.splice(invIdx, 1);
    if (
      def.wearableSlot &&
      account.equipped[def.wearableSlot] === itemId &&
      !account.inventory.some((s) => s.itemId === itemId && s.qty > 0)
    ) {
      delete account.equipped[def.wearableSlot];
      const p = live.players.get(account.id);
      if (p) p.equipped = account.equipped;
    }
    if (isFish) {
      const wt = Math.max(1, Math.round(moved.fishWeightGrams ?? 500));
      vault.slots[targetSlotIdx] = {
        itemId: moved.itemId,
        qty: 1,
        fishInstanceId: moved.fishInstanceId || crypto.randomUUID(),
        fishWeightGrams: wt,
        fishSizeTier: moved.fishSizeTier ?? 'medium',
        caughtDepth: moved.caughtDepth ?? def.fishDepth ?? 1,
        fishGemValue: getIndividualFishGemValue(
          moved.itemId,
          wt,
          moved.fishGemValue,
          fishingSys
        ),
      };
    } else {
      vault.slots[targetSlotIdx] = { ...moved, qty: 1 };
    }
    vault.slots = ctx.compactVaultboxSlots(vault.slots);
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    const wtSuffix = isFish && moved.fishWeightGrams ? ` (${formatFishWeight(moved.fishWeightGrams)})` : '';
    return {
      ok: true,
      vaultbox: vault,
      notice: `Stored ${def.name}${wtSuffix} in Vaultbox.`,
    };
  }

  const invSlot = account.inventory.find((s) => s.itemId === itemId);
  if (!invSlot || invSlot.qty <= 0) {
    return { ok: false, message: `You do not have any ${def.name} in your Backpack.` };
  }
  const maxStack = Math.max(1, def.stackLimit || 200);
  const reqQty = Math.min(invSlot.qty, Math.max(1, Math.floor(opts.qty ?? 1)));

  let targetSlotIdx = -1;
  let depositQty = 0;

  if (
    typeof opts.slotIndex === 'number' &&
    Number.isInteger(opts.slotIndex) &&
    opts.slotIndex >= 0 &&
    opts.slotIndex < VAULTBOX_SLOT_COUNT
  ) {
    const existing = vault.slots[opts.slotIndex];
    if (existing === null) {
      targetSlotIdx = vault.slots.findIndex((s) => s === null);
      depositQty = Math.min(reqQty, maxStack);
    } else if (existing.itemId === itemId && existing.qty < maxStack) {
      targetSlotIdx = opts.slotIndex;
      depositQty = Math.min(reqQty, maxStack - existing.qty);
    } else {
      return { ok: false, message: 'Selected Vaultbox tile cannot hold more of this item.' };
    }
  } else {
    const stackIdx = vault.slots.findIndex(
      (s) => s !== null && s.itemId === itemId && s.qty < maxStack
    );
    if (stackIdx !== -1) {
      targetSlotIdx = stackIdx;
      depositQty = Math.min(reqQty, maxStack - vault.slots[stackIdx]!.qty);
    } else {
      const emptyIdx = vault.slots.findIndex((s) => s === null);
      if (emptyIdx === -1) {
        return { ok: false, message: `Vaultbox is full (${VAULTBOX_SLOT_COUNT} storage tiles max).` };
      }
      targetSlotIdx = emptyIdx;
      depositQty = Math.min(reqQty, maxStack);
    }
  }

  if (depositQty <= 0 || !ctx.consumeInventory(account, itemId, depositQty)) {
    return { ok: false, message: 'Failed to move items to Vaultbox.' };
  }

  const cur = vault.slots[targetSlotIdx];
  if (cur && cur.itemId === itemId) {
    cur.qty += depositQty;
  } else {
    vault.slots[targetSlotIdx] = { itemId, qty: depositQty };
  }
  vault.slots = ctx.compactVaultboxSlots(vault.slots);

  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    vaultbox: vault,
    notice: `Stored ${depositQty}× ${def.name} into Vaultbox.`,
  };
}

export function handleConfigureDisplayBlockService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    action: 'store' | 'withdraw';
    itemId?: number;
    invIndex?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }
): { ok: true; displayBlock: DisplayBlockRecord; notice: string } | { ok: false; message: string } {
  const playerState = live.players.get(account.id);
  if (!playerState) return { ok: false, message: 'Not in world.' };
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || !inBoundsWorld(live.state, tx, ty)) {
    return { ok: false, message: 'Invalid Display Block coordinates.' };
  }
  const gameConfig = ctx.getGameConfig();
  if (!isWithinReach(playerState, tx, ty, Math.max(6, gameConfig.mechanics.reachTiles))) {
    return { ok: false, message: 'Move closer to configure this Display Block.' };
  }

  const idx = tileIndexIn(live.state, tx, ty);
  if (live.state.fg[idx] !== ITEM_IDS.DISPLAY_BLOCK) {
    return { ok: false, message: 'No Display Block found at that location.' };
  }
  const key = `${tx},${ty}`;
  live.state.displayBlocks = live.state.displayBlocks ?? {};
  const record: DisplayBlockRecord =
    live.state.displayBlocks[key] ?? {
      x: tx,
      y: ty,
      ownerId: live.state.worldLock?.ownerId ?? account.id,
      ownerName: live.state.worldLock?.ownerName ?? account.name,
      item: null,
    };
  live.state.displayBlocks[key] = record;

  const isOwner =
    record.ownerId === account.id ||
    live.state.worldLock?.ownerId === account.id ||
    account.role === 'admin';
  if (!isOwner) {
    return {
      ok: false,
      message: `Locked: Only ${record.ownerName} can change what is showcased in this Display Block.`,
    };
  }

  const fishingSys = gameConfig.fishing.system;
  const returnStoredItem = (stored: VaultboxSlot): { ok: true } | { ok: false; message: string } => {
    const sDef = getItemDef(stored.itemId);
    const isFish = Boolean(isFishItem(stored.itemId) || stored.fishInstanceId);
    const isUniqueGear = Boolean(sDef?.maxDurability || sDef?.toolKind === 'rod' || isFish);
    if (isUniqueGear) {
      const inWardrobe = isWardrobeItem(stored.itemId);
      const curUsed = inWardrobe ? ctx.getWardrobeSlotCount(account) : ctx.getBackpackSlotCount(account);
      const maxSlots = inWardrobe ? MAX_WARDROBE_SLOTS : ctx.getMaxBackpackSlots(account);
      if (curUsed >= maxSlots) {
        return {
          ok: false,
          message: `${inWardrobe ? 'Wardrobe' : 'Backpack'} is full (${maxSlots}/${maxSlots} slots)! Free a slot first.`,
        };
      }
      if (isFish) {
        const wt = Math.max(1, Math.round(stored.fishWeightGrams ?? 500));
        account.inventory.push({
          itemId: stored.itemId,
          qty: 1,
          fishInstanceId: stored.fishInstanceId || crypto.randomUUID(),
          fishWeightGrams: wt,
          fishSizeTier: stored.fishSizeTier ?? 'medium',
          caughtDepth: stored.caughtDepth ?? sDef?.fishDepth ?? 1,
          fishGemValue: getIndividualFishGemValue(
            stored.itemId,
            wt,
            stored.fishGemValue,
            fishingSys
          ),
        });
      } else {
        account.inventory.push({ ...stored, qty: 1 });
      }
      account.inventory = sortInventorySlots(account.inventory);
      return { ok: true };
    }

    const addedRes = ctx.addInventoryPartial(account, stored.itemId, 1);
    if (addedRes.added <= 0) {
      return { ok: false, message: 'Inventory is full or stack limit reached.' };
    }
    return { ok: true };
  };

  if (opts.action === 'withdraw') {
    if (!record.item) {
      return { ok: false, message: 'Display Block is already empty.' };
    }
    const prev = record.item;
    const ret = returnStoredItem(prev);
    if (!ret.ok) return ret;
    record.item = null;
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    const prevDef = getItemDef(prev.itemId);
    return {
      ok: true,
      displayBlock: record,
      notice: `Withdrew ${prevDef?.name ?? 'Item'} from Display Block.`,
    };
  }

  // Store single unit inside Display Block
  const itemId = Number(opts.itemId ?? 0);
  if (itemId === ITEM_IDS.FIST || itemId === ITEM_IDS.WRENCH || itemId === ITEM_IDS.AIR) {
    return { ok: false, message: 'Core tools cannot be placed in a Display Block.' };
  }
  const def = getItemDef(itemId);
  if (!def) return { ok: false, message: 'Unknown item.' };

  const isFish = isFishItem(itemId);
  const isUniqueGear = Boolean(def.maxDurability || def.toolKind === 'rod' || isFish);
  let sourceIdx = -1;
  if (opts.fishInstanceId) {
    sourceIdx = account.inventory.findIndex((s) => s.fishInstanceId === opts.fishInstanceId);
  } else if (opts.rodInstanceId) {
    sourceIdx = account.inventory.findIndex((s) => s.rodInstanceId === opts.rodInstanceId);
  } else if (
    typeof opts.invIndex === 'number' &&
    opts.invIndex >= 0 &&
    opts.invIndex < account.inventory.length &&
    account.inventory[opts.invIndex]?.itemId === itemId
  ) {
    sourceIdx = opts.invIndex;
  } else {
    sourceIdx = account.inventory.findIndex((s) => s.itemId === itemId && s.qty > 0);
  }

  if (sourceIdx < 0 || account.inventory[sourceIdx].qty < 1) {
    return { ok: false, message: `You do not have ${def.name} in your inventory.` };
  }

  const invBackup = account.inventory.map((s) => ({ ...s }));
  const equippedBackup = { ...account.equipped };
  const sourceSlot = account.inventory[sourceIdx];
  let nextDisplaySlot: VaultboxSlot;

  if (isUniqueGear) {
    const [moved] = account.inventory.splice(sourceIdx, 1);
    if (isFish) {
      const wt = Math.max(1, Math.round(moved.fishWeightGrams ?? 500));
      nextDisplaySlot = {
        itemId: moved.itemId,
        qty: 1,
        fishInstanceId: moved.fishInstanceId || crypto.randomUUID(),
        fishWeightGrams: wt,
        fishSizeTier: moved.fishSizeTier ?? 'medium',
        caughtDepth: moved.caughtDepth ?? def.fishDepth ?? 1,
        fishGemValue: getIndividualFishGemValue(
          moved.itemId,
          wt,
          moved.fishGemValue,
          fishingSys
        ),
      };
    } else {
      nextDisplaySlot = { ...moved, qty: 1 };
    }
  } else {
    sourceSlot.qty -= 1;
    if (sourceSlot.qty <= 0) {
      account.inventory.splice(sourceIdx, 1);
    }
    nextDisplaySlot = { itemId, qty: 1 };
  }

  if (
    def.wearableSlot &&
    account.equipped[def.wearableSlot] === itemId &&
    !account.inventory.some((s) => s.itemId === itemId && s.qty > 0)
  ) {
    delete account.equipped[def.wearableSlot];
  }

  if (record.item) {
    const prevRet = returnStoredItem(record.item);
    if (!prevRet.ok) {
      account.inventory = invBackup;
      account.equipped = equippedBackup;
      return prevRet;
    }
  }

  const pState = live.players.get(account.id);
  if (pState) pState.equipped = account.equipped;
  account.inventory = sortInventorySlots(account.inventory);
  record.item = nextDisplaySlot;
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    displayBlock: record,
    notice: `Now showcasing ${def.name} inside Display Block!`,
  };
}

export function handleConfigureGuestbookService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    action: 'post' | 'edit_title' | 'delete_entry' | 'wipe';
    message?: string;
    title?: string;
    entryId?: string;
  }
): { ok: true; guestbook: GuestbookRecord; notice: string } | { ok: false; message: string } {
  const playerState = live.players.get(account.id);
  if (!playerState) return { ok: false, message: 'Not in world.' };
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || !inBoundsWorld(live.state, tx, ty)) {
    return { ok: false, message: 'Invalid Guestbook coordinates.' };
  }
  if (!isWithinReach(playerState, tx, ty, Math.max(6, ctx.getGameConfig().mechanics.reachTiles))) {
    return { ok: false, message: 'Move closer to read or sign this Guestbook.' };
  }

  const idx = tileIndexIn(live.state, tx, ty);
  if (live.state.bg[idx] !== ITEM_IDS.GUESTBOOK) {
    return { ok: false, message: 'No Guestbook found at that location.' };
  }
  const key = `${tx},${ty}`;
  live.state.guestbooks = live.state.guestbooks ?? {};
  const board: GuestbookRecord =
    live.state.guestbooks[key] ?? {
      x: tx,
      y: ty,
      ownerId: live.state.worldLock?.ownerId ?? account.id,
      ownerName: live.state.worldLock?.ownerName ?? account.name,
      title: `${live.state.worldLock?.ownerName ?? account.name}'s Guestbook`,
      entries: [],
    };
  live.state.guestbooks[key] = board;

  const isOwner =
    board.ownerId === account.id ||
    live.state.worldLock?.ownerId === account.id ||
    account.role === 'admin';

  const sanitizeBoardText = (raw: unknown, maxLen: number) =>
    String(raw ?? '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen);

  if (opts.action === 'post') {
    const cleanMessage = sanitizeBoardText(opts.message, GUESTBOOK_MAX_MESSAGE_LEN);
    if (!cleanMessage) {
      return { ok: false, message: 'Please write a message before posting to the Guestbook.' };
    }
    const entry: GuestbookEntry = {
      id: crypto.randomUUID(),
      authorId: account.id,
      authorName: account.name,
      text: cleanMessage,
      createdAt: Date.now(),
    };
    board.entries = [entry, ...(board.entries ?? [])].slice(0, GUESTBOOK_MAX_ENTRIES);
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    return {
      ok: true,
      guestbook: board,
      notice: 'Signed the Guestbook!',
    };
  }

  if (!isOwner) {
    return {
      ok: false,
      message: `Only ${board.ownerName} (or the World Owner) can edit or wipe this Guestbook.`,
    };
  }

  if (opts.action === 'edit_title') {
    const cleanTitle = sanitizeBoardText(opts.title, GUESTBOOK_MAX_TITLE_LEN);
    if (!cleanTitle) {
      return { ok: false, message: 'Guestbook title cannot be empty.' };
    }
    board.title = cleanTitle;
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    return {
      ok: true,
      guestbook: board,
      notice: 'Guestbook title updated.',
    };
  }

  if (opts.action === 'delete_entry') {
    const targetId = String(opts.entryId ?? '');
    const before = board.entries.length;
    board.entries = board.entries.filter((e) => e.id !== targetId);
    if (board.entries.length === before) {
      return { ok: false, message: 'Guestbook message not found.' };
    }
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    return {
      ok: true,
      guestbook: board,
      notice: 'Removed note from Guestbook.',
    };
  }

  board.entries = [];
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  return {
    ok: true,
    guestbook: board,
    notice: 'Guestbook wiped clean.',
  };
}

export function handleConfigureFishArchiveService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    action: 'deposit' | 'deposit_all' | 'withdraw';
    itemId?: number;
    invIndex?: number;
    fishInstanceId?: string;
  }
): { ok: true; fishArchive: FishArchiveRecord; notice: string } | { ok: false; message: string } {
  const playerState = live.players.get(account.id);
  if (!playerState) return { ok: false, message: 'Not in world.' };
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || !inBoundsWorld(live.state, tx, ty)) {
    return { ok: false, message: 'Invalid Fish Archive coordinates.' };
  }
  const gameConfig = ctx.getGameConfig();
  if (!isWithinReach(playerState, tx, ty, Math.max(6, gameConfig.mechanics.reachTiles))) {
    return { ok: false, message: 'Move closer to open this Fish Archive.' };
  }

  const idx = tileIndexIn(live.state, tx, ty);
  if (live.state.bg[idx] !== ITEM_IDS.FISH_ARCHIVE) {
    return { ok: false, message: 'Fish Archive not found at that location.' };
  }
  const key = `${tx},${ty}`;
  const archive = live.state.fishArchives?.[key];
  if (!archive) return { ok: false, message: 'Fish Archive record not found.' };

  const effectiveOwnerId = live.state.worldLock?.ownerId ?? archive.ownerId;
  const effectiveOwnerName = live.state.worldLock?.ownerName ?? archive.ownerName;
  if (effectiveOwnerId !== account.id && account.role !== 'admin') {
    return {
      ok: false,
      message: `Locked: Only ${effectiveOwnerName} can access this WorldCore Fish Archive.`,
    };
  }
  archive.ownerId = effectiveOwnerId;
  archive.ownerName = effectiveOwnerName;
  if (!Array.isArray(archive.fishes)) archive.fishes = [];

  if (opts.action === 'withdraw') {
    const targetFishId = String(opts.fishInstanceId ?? '');
    const fishIdx = archive.fishes.findIndex((f) => f.fishInstanceId === targetFishId);
    if (fishIdx < 0) {
      return { ok: false, message: 'Selected fish specimen is no longer in the Fish Archive.' };
    }
    const entry = archive.fishes[fishIdx];
    const def = getItemDef(entry.itemId);
    const addRes = ctx.addFishInventorySlot(
      account,
      entry.itemId,
      entry.fishWeightGrams,
      entry.fishSizeTier,
      entry.caughtDepth,
      entry.fishGemValue,
      entry.fishInstanceId
    );
    if (!addRes.ok) {
      return { ok: false, message: addRes.message };
    }
    archive.fishes.splice(fishIdx, 1);
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      fishArchive: archive,
      notice: `Withdrew ${def?.name ?? 'Fish'} (${formatFishWeight(entry.fishWeightGrams)}) from Fish Archive.`,
    };
  }

  const fishingSys = gameConfig.fishing.system;

  if (opts.action === 'deposit_all') {
    const fishSlots: InventorySlot[] = [];
    const keptSlots: InventorySlot[] = [];
    for (const s of account.inventory) {
      if (s.qty > 0 && isFishItem(s.itemId)) {
        fishSlots.push(s);
      } else {
        keptSlots.push(s);
      }
    }
    if (fishSlots.length === 0) {
      return { ok: false, message: 'No caught fish found in your Backpack to archive.' };
    }
    let movedCount = 0;
    const now = Date.now();
    for (const s of fishSlots) {
      const def = getItemDef(s.itemId);
      const count = Math.max(1, Math.floor(s.qty));
      for (let i = 0; i < count; i++) {
        const wt = Math.max(1, Math.round(s.fishWeightGrams ?? 500));
        const gemVal = getIndividualFishGemValue(
          s.itemId,
          wt,
          s.fishGemValue,
          fishingSys
        );
        archive.fishes.push({
          fishInstanceId: i === 0 && s.fishInstanceId ? s.fishInstanceId : crypto.randomUUID(),
          itemId: s.itemId,
          fishWeightGrams: wt,
          fishSizeTier: s.fishSizeTier ?? 'medium',
          caughtDepth: s.caughtDepth ?? def?.fishDepth ?? 1,
          fishGemValue: gemVal,
          storedAt: now,
        });
        movedCount += 1;
      }
    }
    account.inventory = sortInventorySlots(keptSlots);
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      fishArchive: archive,
      notice: `Archived ${movedCount} caught fish into endless Fish Archive!`,
    };
  }

  let invIdx = -1;
  if (opts.fishInstanceId) {
    invIdx = account.inventory.findIndex((s) => s.fishInstanceId === opts.fishInstanceId);
  } else if (
    typeof opts.invIndex === 'number' &&
    opts.invIndex >= 0 &&
    opts.invIndex < account.inventory.length
  ) {
    invIdx = opts.invIndex;
  } else if (opts.itemId) {
    invIdx = account.inventory.findIndex((s) => s.itemId === opts.itemId && s.qty > 0);
  }
  if (invIdx < 0 || account.inventory[invIdx].qty < 1) {
    return { ok: false, message: 'Fish not found in your Backpack.' };
  }
  const targetSlot = account.inventory[invIdx];
  if (!isFishItem(targetSlot.itemId)) {
    return { ok: false, message: 'Only caught fish can be stored in the Fish Archive.' };
  }
  const def = getItemDef(targetSlot.itemId);
  const wt = Math.max(1, Math.round(targetSlot.fishWeightGrams ?? 500));
  const archived: ArchivedFishEntry = {
    fishInstanceId: targetSlot.fishInstanceId || crypto.randomUUID(),
    itemId: targetSlot.itemId,
    fishWeightGrams: wt,
    fishSizeTier: targetSlot.fishSizeTier ?? 'medium',
    caughtDepth: targetSlot.caughtDepth ?? def?.fishDepth ?? 1,
    fishGemValue: getIndividualFishGemValue(
      targetSlot.itemId,
      wt,
      targetSlot.fishGemValue,
      fishingSys
    ),
    storedAt: Date.now(),
  };
  if (targetSlot.qty > 1) {
    targetSlot.qty -= 1;
    targetSlot.fishInstanceId = crypto.randomUUID();
  } else {
    account.inventory.splice(invIdx, 1);
  }
  archive.fishes.push(archived);
  account.inventory = sortInventorySlots(account.inventory);
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    fishArchive: archive,
    notice: `Archived ${def?.name ?? 'Fish'} (${formatFishWeight(archived.fishWeightGrams)}) in Fish Archive.`,
  };
}

export function handleConfigureMannequinService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    slotKey: MannequinSlotKey;
    action: 'equip' | 'unequip';
    invIndex?: number;
  }
): { ok: true; mannequin: MannequinRecord; notice: string } | { ok: false; message: string } {
  const playerState = live.players.get(account.id);
  if (!playerState) return { ok: false, message: 'Not in world.' };
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || !inBoundsWorld(live.state, tx, ty)) {
    return { ok: false, message: 'Invalid Mannequin coordinates.' };
  }
  const gameConfig = ctx.getGameConfig();
  if (!isWithinReach(playerState, tx, ty, Math.max(6, gameConfig.mechanics.reachTiles))) {
    return { ok: false, message: 'Move closer to configure this Mannequin.' };
  }

  const idx = tileIndexIn(live.state, tx, ty);
  if (
    live.state.fg[idx] !== ITEM_IDS.MANNEQUIN &&
    live.state.bg[idx] !== ITEM_IDS.MANNEQUIN
  ) {
    return { ok: false, message: 'No Mannequin found at that location.' };
  }
  const key = `${tx},${ty}`;
  live.state.mannequinBlocks = live.state.mannequinBlocks ?? {};
  const existingRecord = live.state.mannequinBlocks[key];
  const record: MannequinRecord = existingRecord
    ? {
        ...existingRecord,
        x: tx,
        y: ty,
        slots: normalizeMannequinSlots(existingRecord.slots),
      }
    : {
        x: tx,
        y: ty,
        ownerId: live.state.worldLock?.ownerId ?? account.id,
        ownerName: live.state.worldLock?.ownerName ?? account.name,
        slots: {},
      };
  live.state.mannequinBlocks[key] = record;

  const isOwner =
    record.ownerId === account.id ||
    live.state.worldLock?.ownerId === account.id ||
    account.role === 'admin' ||
    !live.state.worldLock ||
    live.state.worldLock.ownerId === account.id;

  if (!isOwner) {
    return {
      ok: false,
      message: `Locked: Only ${record.ownerName} or world owner can dress this Mannequin.`,
    };
  }

  const targetSlotKey = normalizeMannequinSlotKey(opts.slotKey);

  if (opts.action === 'unequip') {
    if (!targetSlotKey) {
      return { ok: false, message: 'Invalid Mannequin wearable slot.' };
    }
    const equippedItem = record.slots[targetSlotKey];
    if (!equippedItem) {
      return { ok: false, message: 'No item equipped in that mannequin slot.' };
    }
    const removedDef = getItemDef(equippedItem.itemId);
    account.inventory.push({ ...equippedItem, qty: 1 });
    delete record.slots[targetSlotKey];
    account.inventory = sortInventorySlots(account.inventory);
    live.state.revision += 1;
    live.dirty = true;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      mannequin: record,
      notice: `Unequipped ${removedDef?.name ?? 'item'} from Mannequin.`,
    };
  }

  if (typeof opts.invIndex !== 'number' || opts.invIndex < 0 || opts.invIndex >= account.inventory.length) {
    return { ok: false, message: 'Invalid inventory selection.' };
  }
  const invSlot = account.inventory[opts.invIndex];
  if (!invSlot || invSlot.qty < 1 || !isWardrobeItem(invSlot.itemId)) {
    return { ok: false, message: 'Selected item is not a valid wearable item.' };
  }
  const itemDef = getItemDef(invSlot.itemId);
  const rawWardrobeSlot = getWardrobeSlotForItem(invSlot.itemId);
  const itemSlotKey: MannequinSlotKey | null = normalizeMannequinSlotKey(rawWardrobeSlot);

  if (!itemSlotKey) {
    return { ok: false, message: `${itemDef?.name ?? 'Item'} cannot be worn on a Mannequin.` };
  }

  const effectiveSlotKey: MannequinSlotKey = targetSlotKey ?? itemSlotKey;
  if (effectiveSlotKey !== itemSlotKey) {
    return {
      ok: false,
      message: `${itemDef?.name ?? 'Item'} does not fit in the ${effectiveSlotKey} slot.`,
    };
  }

  const existingItem = record.slots[effectiveSlotKey];
  if (existingItem) {
    account.inventory.push({ ...existingItem, qty: 1 });
  }

  const storedSlot: VaultboxSlot = {
    itemId: invSlot.itemId,
    qty: 1,
  };
  if (invSlot.durability !== undefined) storedSlot.durability = invSlot.durability;
  if (invSlot.maxDurability !== undefined) storedSlot.maxDurability = invSlot.maxDurability;
  if (invSlot.rodInstanceId !== undefined) storedSlot.rodInstanceId = invSlot.rodInstanceId;
  if (invSlot.rodUpgradeLevel !== undefined) storedSlot.rodUpgradeLevel = invSlot.rodUpgradeLevel;
  if (invSlot.rodHandlingQuality !== undefined) storedSlot.rodHandlingQuality = invSlot.rodHandlingQuality;
  if (invSlot.rodStats !== undefined) storedSlot.rodStats = { ...invSlot.rodStats };

  record.slots[effectiveSlotKey] = storedSlot;

  if (invSlot.qty > 1) {
    invSlot.qty -= 1;
  } else {
    account.inventory.splice(opts.invIndex, 1);
  }

  account.inventory = sortInventorySlots(account.inventory);
  live.state.revision += 1;
  live.dirty = true;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    mannequin: record,
    notice: `Dressed Mannequin with ${itemDef?.name ?? 'Item'}.`,
  };
}

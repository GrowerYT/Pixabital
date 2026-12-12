import crypto from 'node:crypto';
import {
  canEnterRiftWithKey,
  canPurchaseRiftKey,
  canPurchaseRiftPermit,
  getRiftTierConfig,
  isValidRiftTier,
  type RiftTier,
} from '../../src/game/rifts.ts';
import { generateRiftWorld } from '../../src/game/worldGen.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function handleRiftActionService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  action: 'buy_permit' | 'buy_key' | 'enter_rift',
  rawTier: number
):
  | { ok: true; notice: string; riftWorldName?: string }
  | { ok: false; message: string } {
  if (!isValidRiftTier(rawTier)) {
    return { ok: false, message: 'Invalid Rift tier selected.' };
  }
  const tier: RiftTier = rawTier;
  const cfg = getRiftTierConfig(tier);
  account.riftCompletions = account.riftCompletions ?? {};
  account.riftPermits = account.riftPermits ?? {};

  if (action === 'buy_permit') {
    const check = canPurchaseRiftPermit(
      tier,
      account.riftCompletions,
      account.riftPermits,
      account.gems
    );
    if (!check.ok) {
      return { ok: false, message: check.reason };
    }
    account.gems = Math.max(0, account.gems - cfg.permitGemCost);
    // Ghost Permit stored strictly on player data profile (never added to inventory)
    account.riftPermits[tier] = true;
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `T-${tier} Rift Permit authorized (-${cfg.permitGemCost.toLocaleString()} Gems). You may now purchase and use ${cfg.keyName}s.`,
    };
  }

  if (action === 'buy_key') {
    const curPixobytes = Math.max(0, Math.floor(Number(account.pixobytes ?? 0)));
    const check = canPurchaseRiftKey(
      tier,
      account.riftCompletions,
      account.riftPermits,
      curPixobytes
    );
    if (!check.ok) {
      return { ok: false, message: check.reason };
    }
    const fit = ctx.canFitInventory(account, [{ itemId: cfg.keyItemId, qty: 1 }]);
    if (!fit.ok) {
      return { ok: false, message: fit.reason };
    }
    account.pixobytes = curPixobytes - cfg.pixobyteCost;
    ctx.addInventory(account, cfg.keyItemId, 1);
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `Purchased 1× ${cfg.keyName} (-${cfg.pixobyteCost} Pixobytes).`,
    };
  }

  if (action === 'enter_rift') {
    const ownedQty = account.inventory
      .filter((s) => s.itemId === cfg.keyItemId)
      .reduce((sum, s) => sum + s.qty, 0);
    const isAdminBypass = account.role === 'admin';
    const check = canEnterRiftWithKey(
      tier,
      account.riftCompletions,
      account.riftPermits,
      ownedQty,
      isAdminBypass
    );
    if (!check.ok) {
      return { ok: false, message: check.reason };
    }
    if (!ctx.consumeInventory(account, cfg.keyItemId, 1)) {
      return { ok: false, message: `You need at least 1× ${cfg.keyName}.` };
    }
    const shortId = crypto.randomBytes(3).toString('hex').toUpperCase();
    const riftWorldName = `RIFT_T${tier}_${shortId}`;
    const riftState = generateRiftWorld(riftWorldName, account.name, account.id, tier);
    const liveRift: LiveWorld = {
      state: riftState,
      players: new Map(),
      drops: new Map(),
      damage: new Map(),
      fluidFrontier: new Set(),
      activeCasts: new Map(),
      chatHistory: [],
      dirty: false,
      lastActiveAt: Date.now(),
    };
    ctx.worlds.set(riftWorldName, liveRift);
    ctx.savePlayer(account);
    return {
      ok: true,
      riftWorldName,
      notice: `Inserted ${cfg.keyName}${check.bypassedLocks ? ' (Admin Bypass)' : ''}! Opening ${cfg.label} (Quota: ${riftState.riftOreQuota} ores).`,
    };
  }

  return { ok: false, message: 'Unknown Rift action.' };
}

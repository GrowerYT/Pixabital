import {
  FURNACE_RECIPES,
  ORE_CRUSHER_RECIPES,
  ITEM_IDS,
  getItemDef,
} from '../../src/game/catalog.ts';
import { addXp, hasEditPermission, tileIndexIn } from '../../src/game/rules.ts';
import type {
  BfgCollectorRecord,
  FurnaceRecord,
  OreCrusherRecord,
} from '../../src/game/worldGen.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function handleConfigureFurnaceService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: { action: 'craft' | 'collect' | 'repair'; recipeId?: string; toolItemId?: number }
): { ok: true; furnace: FurnaceRecord; notice: string } | { ok: false; message: string } {
  if (account.role !== 'admin' && !hasEditPermission(live.state, account.id, tx, ty, 'interact')) {
    return { ok: false, message: 'Protected by Lock.' };
  }
  const key = `${tx},${ty}`;
  const furnace = live.state.furnaces?.[key];
  if (!furnace) return { ok: false, message: 'Stone Furnace not found.' };
  const now = Date.now();

  // Auto-complete finished job if ready
  if (furnace.recipeId && furnace.finishesAt && now >= furnace.finishesAt && furnace.readyOutputItemId === 0) {
    const doneRecipe = FURNACE_RECIPES.find((r) => r.id === furnace.recipeId);
    if (doneRecipe) {
      furnace.readyOutputItemId = doneRecipe.outputItemId;
      furnace.readyOutputQty = doneRecipe.outputQty;
    }
    furnace.recipeId = null;
    furnace.startedAt = null;
    furnace.finishesAt = null;
  }

  if (opts.action === 'collect') {
    if (furnace.readyOutputItemId <= 0 || furnace.readyOutputQty <= 0) {
      if (furnace.recipeId && furnace.finishesAt && now < furnace.finishesAt) {
        const secs = Math.max(1, Math.ceil((furnace.finishesAt - now) / 1000));
        return { ok: false, message: `Smelting in progress (${secs}s left).` };
      }
      return { ok: false, message: 'Furnace output tray is empty.' };
    }
    const outDef = getItemDef(furnace.readyOutputItemId);
    ctx.addInventory(account, furnace.readyOutputItemId, furnace.readyOutputQty);
    const qty = furnace.readyOutputQty;
    furnace.readyOutputItemId = 0;
    furnace.readyOutputQty = 0;
    account.stats.itemsSmelted = (account.stats.itemsSmelted ?? 0) + 1;
    const leveled = addXp(account.level, account.xp, 8);
    account.level = leveled.level;
    account.xp = leveled.xp;
    const tokenEarned = ctx.tryAwardCoreToken(live, account, { kind: 'furnace_smelt' });
    ctx.awardWorldXp(live, account, 4);
    live.state.revision += 1;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      furnace,
      notice: `Collected ${qty}× ${outDef?.name ?? 'Crafted Item'}${tokenEarned ? ' (+1 Core Token transferred to WorldCore!)' : ''}!`,
    };
  }

  if (opts.action === 'repair') {
    const slot = account.inventory.find(
      (s) =>
        s.itemId === opts.toolItemId &&
        typeof s.maxDurability === 'number' &&
        (s.durability ?? s.maxDurability) < s.maxDurability
    );
    if (!slot) {
      return { ok: false, message: 'No damaged Pickaxe or Rod selected.' };
    }
    const def = getItemDef(slot.itemId);
    if (!def || !def.repairMaterialId || !def.repairQty) {
      return { ok: false, message: 'Tool does not support furnace repair.' };
    }
    const matDef = getItemDef(def.repairMaterialId);
    if (!ctx.consumeInventory(account, def.repairMaterialId, def.repairQty)) {
      return {
        ok: false,
        message: `Need ${def.repairQty}× ${matDef?.name ?? 'material'} to repair ${def.name}.`,
      };
    }
    slot.durability = slot.maxDurability;
    ctx.savePlayer(account);
    return {
      ok: true,
      furnace,
      notice: `Repaired ${def.name} to 100% durability!`,
    };
  }

  // Craft / smelt
  if (furnace.recipeId || furnace.readyOutputItemId > 0) {
    return { ok: false, message: 'Collect or wait for current furnace batch first.' };
  }
  const recipe = FURNACE_RECIPES.find((r) => r.id === opts.recipeId);
  if (!recipe) return { ok: false, message: 'Unknown furnace recipe.' };

  if (recipe.fuelQty > 0) {
    const coalSlot = account.inventory.find((s) => s.itemId === ITEM_IDS.COAL_FUEL);
    if (!coalSlot || coalSlot.qty < recipe.fuelQty) {
      return { ok: false, message: `Need ${recipe.fuelQty}× Coal Fuel to fire this recipe.` };
    }
  }
  for (const inp of recipe.inputs) {
    const s = account.inventory.find((sl) => sl.itemId === inp.itemId);
    if (!s || s.qty < inp.qty) {
      return {
        ok: false,
        message: `Need ${inp.qty}× ${getItemDef(inp.itemId)?.name ?? 'material'}.`,
      };
    }
  }

  if (recipe.fuelQty > 0) {
    ctx.consumeInventory(account, ITEM_IDS.COAL_FUEL, recipe.fuelQty);
  }
  for (const inp of recipe.inputs) {
    ctx.consumeInventory(account, inp.itemId, inp.qty);
  }

  furnace.recipeId = recipe.id;
  furnace.startedAt = now;
  furnace.finishesAt = now + recipe.durationMs;
  live.state.revision += 1;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    furnace,
    notice: `Started ${recipe.name} (${Math.round(recipe.durationMs / 1000)}s)...`,
  };
}

export function handleConfigureOreCrusherService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: { action: 'crush' | 'collect'; recipeId?: string; batchQty?: number }
): { ok: true; oreCrusher: OreCrusherRecord; notice: string } | { ok: false; message: string } {
  if (account.role !== 'admin' && !hasEditPermission(live.state, account.id, tx, ty, 'interact')) {
    return { ok: false, message: 'Protected by Lock.' };
  }
  const key = `${tx},${ty}`;
  const idx = tileIndexIn(live.state, tx, ty);
  if (live.state.fg[idx] !== ITEM_IDS.ORE_CRUSHER) {
    return { ok: false, message: 'Ore Crusher not found.' };
  }
  live.state.oreCrushers = live.state.oreCrushers ?? {};
  if (!live.state.oreCrushers[key]) {
    live.state.oreCrushers[key] = {
      x: tx,
      y: ty,
      ownerId: live.state.worldLock?.ownerId || account.id,
      recipeId: null,
      batchQty: 1,
      startedAt: null,
      finishesAt: null,
      readyOutputItemId: 0,
      readyOutputQty: 0,
    };
  }
  const crusher = live.state.oreCrushers[key];
  const now = Date.now();

  // Auto-complete finished crushing batch if ready
  if (crusher.recipeId && crusher.finishesAt && now >= crusher.finishesAt && crusher.readyOutputItemId === 0) {
    const doneRecipe = ORE_CRUSHER_RECIPES.find((r) => r.id === crusher.recipeId);
    const qtyMult = Math.max(1, Math.min(10, Math.round(Number(crusher.batchQty) || 1)));
    if (doneRecipe) {
      crusher.readyOutputItemId = doneRecipe.outputItemId;
      crusher.readyOutputQty = doneRecipe.outputQty * qtyMult;
    }
    crusher.recipeId = null;
    crusher.batchQty = 1;
    crusher.startedAt = null;
    crusher.finishesAt = null;
  }

  if (opts.action === 'collect') {
    if (crusher.readyOutputItemId <= 0 || crusher.readyOutputQty <= 0) {
      if (crusher.recipeId && crusher.finishesAt && now < crusher.finishesAt) {
        const secs = Math.max(1, Math.ceil((crusher.finishesAt - now) / 1000));
        return { ok: false, message: `Crushing in progress (${secs}s left).` };
      }
      return { ok: false, message: 'Ore Crusher output tray is empty.' };
    }
    const outDef = getItemDef(crusher.readyOutputItemId);
    const qty = crusher.readyOutputQty;
    const fit = ctx.canFitInventory(account, [{ itemId: crusher.readyOutputItemId, qty }]);
    if (!fit.ok) {
      return { ok: false, message: fit.reason };
    }
    ctx.addInventory(account, crusher.readyOutputItemId, qty);
    crusher.readyOutputItemId = 0;
    crusher.readyOutputQty = 0;
    const leveled = addXp(account.level, account.xp, Math.min(20, Math.max(2, qty * 2)));
    account.level = leveled.level;
    account.xp = leveled.xp;
    ctx.awardWorldXp(live, account, Math.min(10, Math.max(2, qty)));
    live.state.revision += 1;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return {
      ok: true,
      oreCrusher: crusher,
      notice: `Extracted ${qty}× ${outDef?.name ?? 'Material'}!`,
    };
  }

  // Start crushing batch
  if (crusher.recipeId || crusher.readyOutputItemId > 0) {
    return { ok: false, message: 'Collect or wait for the current Ore Crusher batch first.' };
  }
  const recipe = ORE_CRUSHER_RECIPES.find((r) => r.id === opts.recipeId);
  if (!recipe) {
    return { ok: false, message: 'Unknown Ore Crusher recipe.' };
  }
  const requestedBatch = Number(opts.batchQty ?? 1);
  const batchQty = requestedBatch === 10 ? 10 : requestedBatch === 5 ? 5 : 1;
  const totalInputQty = recipe.inputQty * batchQty;
  const invSlot = account.inventory.find((s) => s.itemId === recipe.inputItemId);
  const inputDef = getItemDef(recipe.inputItemId);
  if (!invSlot || invSlot.qty < totalInputQty) {
    return {
      ok: false,
      message: `Need ${totalInputQty}× ${inputDef?.name ?? 'Raw Ore'} to start a ${batchQty}× crush.`,
    };
  }
  ctx.consumeInventory(account, recipe.inputItemId, totalInputQty);

  const durationMs = recipe.durationMs * batchQty;
  crusher.recipeId = recipe.id;
  crusher.batchQty = batchQty;
  crusher.startedAt = now;
  crusher.finishesAt = now + durationMs;
  live.state.revision += 1;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    oreCrusher: crusher,
    notice: `Crushing ${totalInputQty}× ${inputDef?.name ?? 'Ore'} → ${recipe.outputQty * batchQty}× ${getItemDef(recipe.outputItemId)?.name ?? 'Output'} (${Math.round(durationMs / 1000)}s)...`,
  };
}

export function handleConfigureBfgService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: { action: 'toggle' | 'withdraw' }
): { ok: true; bfg: BfgCollectorRecord; notice: string } | { ok: false; message: string } {
  const key = `${tx},${ty}`;
  const bfg = live.state.bfgCollectors?.[key];
  if (!bfg) return { ok: false, message: 'BFG Auto-Collector not found.' };
  const isBfgOwner =
    bfg.ownerId === account.id ||
    live.state.worldLock?.ownerId === account.id ||
    account.role === 'admin';
  const hasSharedInteract = Boolean(
    live.state.worldLock && hasEditPermission(live.state, account.id, tx, ty, 'interact')
  );
  if (!isBfgOwner && !hasSharedInteract) {
    return { ok: false, message: 'You do not have permission to interact with this BFG Collector.' };
  }

  if (opts.action === 'toggle') {
    bfg.active = !bfg.active;
    live.state.revision += 1;
    ctx.saveWorld(live);
    return {
      ok: true,
      bfg,
      notice: `BFG Auto-Collector turned ${bfg.active ? 'ON' : 'OFF'}.`,
    };
  }

  // Withdraw buffered gems and items
  const gems = Math.max(0, Math.floor(bfg.storedGems));
  const items = [...bfg.storedItems];
  if (gems === 0 && items.length === 0) {
    return { ok: false, message: 'BFG Collector storage buffer is empty.' };
  }
  account.gems += gems;
  for (const it of items) {
    ctx.addInventory(account, it.itemId, it.qty);
  }
  bfg.storedGems = 0;
  bfg.storedItems = [];
  live.state.revision += 1;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    bfg,
    notice: `Withdrew ${gems} Gems and ${items.reduce((s, i) => s + i.qty, 0)} items from BFG!`,
  };
}

export function tickMetallurgyMachines(
  live: LiveWorld,
  worldName: string,
  now: number,
  completedFurnaces: Array<{ worldName: string; tx: number; ty: number }>,
  completedOreCrushers: Array<{ worldName: string; tx: number; ty: number }>
): void {
  if (live.state.furnaces) {
    for (const f of Object.values(live.state.furnaces)) {
      if (f.recipeId && f.finishesAt && now >= f.finishesAt && f.readyOutputItemId === 0) {
        const recipe = FURNACE_RECIPES.find((r) => r.id === f.recipeId);
        if (recipe) {
          f.readyOutputItemId = recipe.outputItemId;
          f.readyOutputQty = recipe.outputQty;
        }
        f.recipeId = null;
        f.startedAt = null;
        f.finishesAt = null;
        live.state.revision += 1;
        live.dirty = true;
        completedFurnaces.push({ worldName, tx: f.x, ty: f.y });
      }
    }
  }
  if (live.state.oreCrushers) {
    for (const c of Object.values(live.state.oreCrushers)) {
      if (c.recipeId && c.finishesAt && now >= c.finishesAt && c.readyOutputItemId === 0) {
        const recipe = ORE_CRUSHER_RECIPES.find((r) => r.id === c.recipeId);
        const qtyMult = Math.max(1, Math.min(10, Math.round(Number(c.batchQty) || 1)));
        if (recipe) {
          c.readyOutputItemId = recipe.outputItemId;
          c.readyOutputQty = recipe.outputQty * qtyMult;
        }
        c.recipeId = null;
        c.batchQty = 1;
        c.startedAt = null;
        c.finishesAt = null;
        live.state.revision += 1;
        live.dirty = true;
        completedOreCrushers.push({ worldName, tx: c.x, ty: c.y });
      }
    }
  }
}

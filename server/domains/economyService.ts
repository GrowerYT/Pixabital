import {
  GEM_STORE_LISTINGS,
  getCropSpec,
  getItemDef,
  isCropItem,
  isCropSeed,
  ITEM_IDS,
  RETIRED_ITEM_IDS,
  rollStoreRandomPool,
} from '../../src/game/catalog.ts';
import { isFishItem } from '../../src/game/fishing.ts';
import { getPixostaticMarketSnapshot } from '../../src/game/pixobyteMarket.ts';
import { addXp, getCropMasteryRequiredLevel, hasEditPermission } from '../../src/game/rules.ts';
import type { VendingMachineRecord } from '../../src/game/worldGen.ts';
import type { LiveWorld, PlayerAccount } from '../worldStore.ts';
import type { WorldStoreServiceContext } from './storeContext.ts';

export function handleVendorActionService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  opts: {
    action:
      | 'reclaim_hoe'
      | 'buy_hoe'
      | 'buy_seed'
      | 'sell_crop'
      | 'sell_all_crops'
      | 'sell_cart'
      | 'buy_pixobyte';
    itemId?: number;
    qty?: number;
    currency?: 'gems' | 'alterbits' | 'digibits';
    cart?: Array<{ itemId: number; qty: number }>;
  }
): { ok: true; notice: string } | { ok: false; message: string } {
  account.alterbits = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));

  if (opts.action === 'reclaim_hoe') {
    if (ctx.playerHasFarmingHoeAnywhere(account)) {
      return { ok: false, message: 'You already have a Farming Hoe in your Backpack or Vaultbox.' };
    }
    if (!account.hasClaimedStarterLootbox) {
      return {
        ok: false,
        message: 'Conjure your personal Homeworld Sanctuary at the Realm Steward and break your Starter Supply Lootbox first!',
      };
    }
    ctx.addInventory(account, ITEM_IDS.FARMING_HOE, 1);
    ctx.savePlayer(account);
    return { ok: true, notice: 'Reclaimed replacement Farming Hoe (0 Digibits)!' };
  }

  if (opts.action === 'buy_hoe') {
    return {
      ok: false,
      message: 'Farming Hoes are not sold in the Fresh Greens Market.',
    };
  }

  if (opts.action === 'buy_seed') {
    const seedId = Number(opts.itemId ?? 0);
    const qty = Math.max(1, Math.min(200, Math.floor(Number(opts.qty ?? 1))));
    if (!isCropSeed(seedId)) {
      return { ok: false, message: 'Invalid Crop Seed selected.' };
    }
    const spec = getCropSpec(seedId);
    const def = getItemDef(seedId);
    if (!spec || !def) {
      return { ok: false, message: 'Unknown Crop Seed.' };
    }
    const reqCropLv = getCropMasteryRequiredLevel(seedId);
    if (account.cropMasteryLevel < reqCropLv) {
      return {
        ok: false,
        message: `Requires Crop Mastery Lv.${reqCropLv} to unlock ${def.name}.`,
      };
    }
    const fitCheck = ctx.canFitInventory(account, [{ itemId: seedId, qty }]);
    if (!fitCheck.ok) {
      return { ok: false, message: fitCheck.reason };
    }
    if (opts.currency === 'gems') {
      return { ok: false, message: 'Fresh Greens Market trades exclusively in Digibits.' };
    }
    const totalDb = spec.seedAlterbitPrice * qty;
    if (account.alterbits < totalDb) {
      return { ok: false, message: `Need ${totalDb} Digibits to buy ${qty}× ${def.name}.` };
    }
    account.alterbits -= totalDb;
    ctx.addInventory(account, seedId, qty);
    ctx.savePlayer(account);
    return { ok: true, notice: `Bought ${qty}× ${def.name} for ${totalDb} Digibits!` };
  }

  if (opts.action === 'sell_crop') {
    const cropId = Number(opts.itemId ?? 0);
    if (!isCropItem(cropId)) {
      return { ok: false, message: 'Only harvested crops can be sold to the Fresh Greens Vendor.' };
    }
    const slot = account.inventory.find((s) => s.itemId === cropId && s.qty > 0);
    if (!slot) {
      return { ok: false, message: 'You do not have any of that crop in your inventory.' };
    }
    const sellQty = Math.max(1, Math.min(slot.qty, Math.floor(Number(opts.qty ?? slot.qty))));
    const spec = getCropSpec(cropId);
    const def = getItemDef(cropId);
    const unitDb = spec?.sellAlterbits ?? def?.cropSellAlterbits ?? 2;
    if (!ctx.consumeInventory(account, cropId, sellQty)) {
      return { ok: false, message: 'Could not deduct crops from inventory.' };
    }
    const earnedDb = sellQty * unitDb;
    account.alterbits += earnedDb;
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `Sold ${sellQty}× ${def?.name ?? 'Crop'} for +${earnedDb} Digibits!`,
    };
  }

  if (opts.action === 'sell_cart') {
    const entries = Array.isArray(opts.cart) ? opts.cart : [];
    if (entries.length === 0) {
      return { ok: false, message: 'Your selling cart is empty.' };
    }
    let totalCropsSold = 0;
    let totalDbEarned = 0;
    for (const entry of entries) {
      const cropId = Number(entry?.itemId ?? 0);
      const reqQty = Math.floor(Number(entry?.qty ?? 0));
      if (!isCropItem(cropId) || reqQty <= 0) continue;
      const slot = account.inventory.find((s) => s.itemId === cropId && s.qty > 0);
      if (!slot) continue;
      const sellQty = Math.min(slot.qty, reqQty);
      const spec = getCropSpec(cropId);
      const unitDb = spec?.sellAlterbits ?? getItemDef(cropId)?.cropSellAlterbits ?? 2;
      if (ctx.consumeInventory(account, cropId, sellQty)) {
        totalCropsSold += sellQty;
        totalDbEarned += sellQty * unitDb;
      }
    }
    if (totalCropsSold === 0) {
      return { ok: false, message: 'No matching crops in your inventory to sell.' };
    }
    account.alterbits += totalDbEarned;
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `Sold ${totalCropsSold} harvested crops for +${totalDbEarned} Digibits!`,
    };
  }

  if (opts.action === 'sell_all_crops') {
    let totalCropsSold = 0;
    let totalDbEarned = 0;
    const cropSlots = account.inventory.filter((s) => isCropItem(s.itemId) && s.qty > 0);
    if (cropSlots.length === 0) {
      return { ok: false, message: 'No harvested crops in your inventory to sell.' };
    }
    for (const s of cropSlots) {
      const qty = s.qty;
      const spec = getCropSpec(s.itemId);
      const unitDb = spec?.sellAlterbits ?? getItemDef(s.itemId)?.cropSellAlterbits ?? 2;
      if (ctx.consumeInventory(account, s.itemId, qty)) {
        totalCropsSold += qty;
        totalDbEarned += qty * unitDb;
      }
    }
    account.alterbits += totalDbEarned;
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `Sold ${totalCropsSold} harvested crops for +${totalDbEarned} Digibits!`,
    };
  }

  if (opts.action === 'buy_pixobyte') {
    const qty = Math.max(1, Math.min(1000, Math.floor(Number(opts.qty ?? 1))));
    const snapshot = getPixostaticMarketSnapshot(Date.now());
    const unitCost = snapshot.currentRate;
    const totalDb = unitCost * qty;
    const curDb = Math.max(0, Math.floor(Number(account.alterbits ?? 0)));
    if (curDb < totalDb) {
      return {
        ok: false,
        message: `Need ${totalDb.toLocaleString()} Digibits to merge ${qty}× Pixobyte (Rate: ${unitCost.toLocaleString()} DB/PB).`,
      };
    }
    account.alterbits = curDb - totalDb;
    account.pixobytes = Math.max(0, Math.floor(Number(account.pixobytes ?? 0))) + qty;
    ctx.savePlayer(account);
    return {
      ok: true,
      notice: `Merged ${qty}× Pixobyte for ${totalDb.toLocaleString()} Digibits (@ ${unitCost.toLocaleString()} DB/PB)!`,
    };
  }

  return { ok: false, message: 'Unknown vendor action.' };
}

export function handleBuyGemStoreService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  listingId: string,
  txId: string
): { ok: true; notice: string } | { ok: false; message: string } {
  if (!txId || account.processedTxIds.includes(txId)) {
    return { ok: false, message: 'Duplicate transaction ignored.' };
  }
  const storeListings = ctx.getGameConfig().storeListings ?? GEM_STORE_LISTINGS;
  const listing = storeListings.find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, message: 'Store item not found.' };
  }
  if (account.gems < listing.gemPrice) {
    return { ok: false, message: `Not enough Gems (need ${listing.gemPrice}).` };
  }
  const rolledDrops = listing.randomPool ? rollStoreRandomPool(listing.randomPool) : [];
  const allGrants = [...listing.grants, ...rolledDrops];
  const fitCheck = ctx.canFitInventory(account, allGrants);
  if (!fitCheck.ok) {
    return { ok: false, message: fitCheck.reason };
  }

  account.gems -= listing.gemPrice;
  account.processedTxIds.push(txId);
  for (const grant of allGrants) {
    ctx.addInventory(account, grant.itemId, grant.qty);
  }
  account.stats.storePurchases = (account.stats.storePurchases ?? 0) + 1;
  const leveled = addXp(account.level, account.xp, 5);
  account.level = leveled.level;
  account.xp = leveled.xp;
  ctx.savePlayer(account);
  if (rolledDrops.length > 0) {
    const rolledSummary = rolledDrops
      .map((d) => `${d.qty}x ${getItemDef(d.itemId)?.name ?? `Item #${d.itemId}`}`)
      .join(', ');
    return {
      ok: true,
      notice: `Purchased ${listing.name}! Bonus drops: ${rolledSummary}`,
    };
  }
  return { ok: true, notice: `Purchased ${listing.name}!` };
}

export function handleConfigureVendingService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  account: PlayerAccount,
  tx: number,
  ty: number,
  opts: {
    action: 'stock' | 'withdraw';
    stockItemId?: number;
    stockQty?: number;
    priceItemId?: number;
    priceQty?: number;
  }
): { ok: true; machine: VendingMachineRecord; notice: string } | { ok: false; message: string } {
  const key = `${tx},${ty}`;
  const vm = live.state.vendingMachines?.[key];
  if (!vm) return { ok: false, message: 'Vending Machine not found.' };
  if (vm.ownerId !== account.id && account.role !== 'admin') {
    return { ok: false, message: 'Only the Vending Machine owner can configure it.' };
  }

  if (opts.action === 'withdraw') {
    if (vm.stockQty > 0 && vm.stockItemId > 0) {
      ctx.addInventory(account, vm.stockItemId, vm.stockQty);
    }
    if (vm.earningsQty > 0 && vm.priceItemId > 0) {
      ctx.addInventory(account, vm.priceItemId, vm.earningsQty);
    }
    vm.stockItemId = 0;
    vm.stockQty = 0;
    vm.earningsQty = 0;
    live.state.revision += 1;
    ctx.saveWorld(live);
    ctx.savePlayer(account);
    return { ok: true, machine: vm, notice: 'Withdrew stock and payment earnings.' };
  }

  const itemId = Number(opts.stockItemId ?? 0);
  const qty = Math.max(1, Math.floor(Number(opts.stockQty ?? 1)));
  const priceItemId = Number(opts.priceItemId ?? ITEM_IDS.GP_RED_BRICKS);
  const priceQty = Math.max(1, Math.floor(Number(opts.priceQty ?? 1)));

  const itemDef = getItemDef(itemId);
  const priceDef = getItemDef(priceItemId);
  if (!itemDef || !itemDef.tradeable) {
    return { ok: false, message: 'Selected item cannot be sold in a Vending Machine.' };
  }
  if (!priceDef || !priceDef.tradeable) {
    return { ok: false, message: 'Invalid payment item.' };
  }
  if (RETIRED_ITEM_IDS.has(priceItemId)) {
    return { ok: false, message: 'Retired items cannot be used as vending prices.' };
  }
  if (vm.stockQty > 0 && (vm.stockItemId !== itemId || vm.priceItemId !== priceItemId)) {
    return { ok: false, message: 'Withdraw existing listing before changing item type.' };
  }

  if (isFishItem(itemId) || isFishItem(priceItemId)) {
    return {
      ok: false,
      message: 'Caught fish have unique individual weights and catch values and cannot be stacked in Vending Machines.',
    };
  }

  if (!ctx.consumeInventory(account, itemId, qty)) {
    return { ok: false, message: `You do not have ${qty} ${itemDef.name} in your Backpack.` };
  }

  vm.stockItemId = itemId;
  vm.stockQty += qty;
  vm.priceItemId = priceItemId;
  vm.priceQty = priceQty;
  live.state.revision += 1;
  ctx.saveWorld(live);
  ctx.savePlayer(account);
  return {
    ok: true,
    machine: vm,
    notice: `Listed ${vm.stockQty}× ${itemDef.name} for ${priceQty}× ${priceDef.name} each.`,
  };
}

export function handleBuyVendingService(
  ctx: WorldStoreServiceContext,
  live: LiveWorld,
  buyer: PlayerAccount,
  tx: number,
  ty: number,
  rawUnits: number,
  txId: string
): { ok: true; machine: VendingMachineRecord; notice: string } | { ok: false; message: string } {
  if (!txId || buyer.processedTxIds.includes(txId)) {
    return { ok: false, message: 'Duplicate transaction ignored.' };
  }
  const key = `${tx},${ty}`;
  if (buyer.role !== 'admin' && !hasEditPermission(live.state, buyer.id, tx, ty, 'interact')) {
    return { ok: false, message: 'You do not have permission to use this Vending Machine.' };
  }
  const vm = live.state.vendingMachines?.[key];
  if (!vm || vm.stockQty <= 0 || vm.stockItemId <= 0) {
    return { ok: false, message: 'This Vending Machine is out of stock.' };
  }

  const units = Math.max(1, Math.floor(rawUnits));
  if (vm.stockQty < units) {
    return { ok: false, message: `Only ${vm.stockQty} available in stock.` };
  }

  const totalCost = vm.priceQty * units;
  const paymentDef = getItemDef(vm.priceItemId);
  const stockDef = getItemDef(vm.stockItemId);
  if (!paymentDef || !stockDef) {
    return { ok: false, message: 'Invalid machine listing.' };
  }

  const buyerPaySlot = buyer.inventory.find((s) => s.itemId === vm.priceItemId);
  if (!buyerPaySlot || buyerPaySlot.qty < totalCost) {
    return {
      ok: false,
      message: `Need ${totalCost}× ${paymentDef.name} to buy ${units}× ${stockDef.name}.`,
    };
  }

  if (!ctx.consumeInventory(buyer, vm.priceItemId, totalCost)) {
    return { ok: false, message: 'Payment deduction failed.' };
  }
  buyer.processedTxIds.push(txId);
  vm.stockQty -= units;
  vm.earningsQty += totalCost;
  ctx.addInventory(buyer, vm.stockItemId, units);

  buyer.stats.vendingTrades = (buyer.stats.vendingTrades ?? 0) + 1;
  const leveled = addXp(buyer.level, buyer.xp, 6);
  buyer.level = leveled.level;
  buyer.xp = leveled.xp;

  const seller = ctx.findPlayerByNameOrId(vm.ownerId);
  if (seller && seller.id !== buyer.id) {
    seller.stats.vendingTrades = (seller.stats.vendingTrades ?? 0) + 1;
    ctx.savePlayer(seller);
  }

  live.state.revision += 1;
  ctx.saveWorld(live);
  ctx.savePlayer(buyer);
  return {
    ok: true,
    machine: vm,
    notice: `Bought ${units}× ${stockDef.name} for ${totalCost}× ${paymentDef.name}!`,
  };
}

export function handleExchangeActionService(
  ctx: WorldStoreServiceContext,
  account: PlayerAccount,
  opts: {
    action: 'list' | 'post' | 'buy' | 'cancel' | 'claim_wl';
    itemId?: number;
    bundleSize?: number;
    bundles?: number;
    priceWl?: number;
    listingId?: string;
    txId?: string;
  }
): { ok: true; notice?: string; sellerIdToNotify?: string } | { ok: false; message: string } {
  if (opts.action === 'list') {
    return { ok: true };
  }

  if (opts.action === 'cancel') {
    const exchangeState = ctx.getExchangeState();
    const idx = exchangeState.listings.findIndex((l) => l.id === opts.listingId);
    if (idx === -1) return { ok: false, message: 'Listing not found.' };
    const listing = exchangeState.listings[idx];
    if (listing.sellerId !== account.id && account.role !== 'admin') {
      return { ok: false, message: 'Only the seller can cancel this listing.' };
    }
    const refundQty = listing.bundleSize * listing.bundlesAvailable;
    ctx.addInventory(account, listing.itemId, refundQty);
    exchangeState.listings.splice(idx, 1);
    ctx.saveExchange();
    ctx.savePlayer(account);
    return { ok: true, notice: `Cancelled listing and returned ${refundQty}× items.` };
  }

  return { ok: false, message: 'The Exchange Terminal and World Lock trading are retired.' };
}

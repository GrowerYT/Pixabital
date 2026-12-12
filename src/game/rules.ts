import {
  BEDROCK_ROWS,
  DROP_TOUCH_HALF_EXTENT,
  FISH_ARCHIVE_PLACEMENT_RADIUS,
  FISH_ARCHIVE_UPGRADE_MIN_LEVEL,
  FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST,
  MAX_REACH_TILES,
  PLANT_DEFAULT_GROWTH_MS,
  PLAYER_HEIGHT,
  PLAYER_VISUAL_BODY_HALF_W,
  PLAYER_VISUAL_OUTLINE_BANDS,
  PLAYER_VISUAL_TOP_OFFSET,
  PLAYER_WIDTH,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.ts';
import {
  getCropSpec,
  getFarmableSpec,
  getItemDef,
  isCropSeed,
  isFarmableSeed,
  ITEM_IDS,
  SPLICE_RECIPES,
  type WearableSlot,
} from './catalog.ts';
import type { AreaLockRecord, PlantedTree, WorldState, ShareLockRecord } from './worldGen.ts';
import { getShareLockSpec, rectanglesOverlap, type ShareLockPermissionKey } from './shareLocks.ts';
import { isSystemWorld } from './expansion.ts';
import {
  getActiveDatasetConfig,
  resolveDatasetLevelRequirement,
  type DatasetProgressionCurve,
} from './config.ts';
import {
  countActivePlowedPlots,
  getFertilityLevelSpec,
  isHomeworldSanctuaryHeadroom,
  isHomeworldSanctuaryTile,
  isHomeworldV2,
  isInHomeworldBuildArea,
  isWaterReservoirAt,
} from './homeworld.ts';

export interface PlayerContext {
  id: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  adminWorldEdit?: boolean;
}

export function worldWidth(world?: Pick<WorldState, 'width'> | null): number {
  return world?.width || WORLD_WIDTH;
}

export function worldHeight(world?: Pick<WorldState, 'height'> | null): number {
  return world?.height || WORLD_HEIGHT;
}

export function tileIndex(tx: number, ty: number, width = WORLD_WIDTH): number {
  return ty * width + tx;
}

export function tileIndexIn(world: Pick<WorldState, 'width'>, tx: number, ty: number): number {
  return ty * worldWidth(world) + tx;
}

export function inBounds(tx: number, ty: number, width = WORLD_WIDTH, height = WORLD_HEIGHT): boolean {
  return Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && tx < width && ty >= 0 && ty < height;
}

export function inBoundsWorld(world: Pick<WorldState, 'width' | 'height'>, tx: number, ty: number): boolean {
  return inBounds(tx, ty, worldWidth(world), worldHeight(world));
}

export function isBedrockRow(ty: number, height = WORLD_HEIGHT): boolean {
  return ty >= height - BEDROCK_ROWS;
}

export function isBedrockRowWorld(world: Pick<WorldState, 'height' | 'worldKind'>, ty: number): boolean {
  if (world.worldKind === 'rift') {
    return ty <= 0 || ty >= worldHeight(world) - 1;
  }
  return isBedrockRow(ty, worldHeight(world));
}

export function isWithinReach(
  player: PlayerContext,
  tx: number,
  ty: number,
  reachTiles = MAX_REACH_TILES
): boolean {
  const pw = player.width ?? PLAYER_WIDTH;
  const ph = player.height ?? PLAYER_HEIGHT;
  const pcx = (player.x + pw * 0.5) / TILE_SIZE;
  const pcy = (player.y + ph * 0.5) / TILE_SIZE;
  const nearestX = Math.max(tx, Math.min(tx + 1, pcx));
  const nearestY = Math.max(ty, Math.min(ty + 1, pcy));
  const dist = Math.hypot(nearestX - pcx, nearestY - pcy);
  return dist <= reachTiles;
}

export function playerOverlapsTile(player: PlayerContext, tx: number, ty: number): boolean {
  const pw = player.width ?? PLAYER_WIDTH;
  const ph = player.height ?? PLAYER_HEIGHT;
  const scaleX = pw / PLAYER_WIDTH;
  const scaleY = ph / PLAYER_HEIGHT;
  const centerX = player.x + pw * 0.5;
  const left = tx * TILE_SIZE;
  const right = left + TILE_SIZE;
  const top = ty * TILE_SIZE;
  const bottom = top + TILE_SIZE;

  for (const band of PLAYER_VISUAL_OUTLINE_BANDS) {
    const bandTop = player.y + band.topOffset * scaleY;
    const bandBottom = player.y + band.bottomOffset * scaleY;
    if (bandTop >= bottom || bandBottom <= top) continue;
    const hw = band.halfWidth * scaleX;
    const bandLeft = centerX - hw;
    const bandRight = centerX + hw;
    if (bandLeft < right && bandRight > left) {
      return true;
    }
  }
  return false;
}

/**
 * Whole-tile walk-over pickup check between the visual player model outline and the full tile containing a floating drop.
 * No magnetic pull: touching any part of the drop's 60x60 tile with the visual player model immediately collects the floating item.
 */
export function isPlayerTouchingDrop(
  player: { x: number; y: number; width?: number; height?: number },
  drop: { x: number; y: number },
  padPx = 0
): boolean {
  const pw = player.width ?? PLAYER_WIDTH;
  const ph = player.height ?? PLAYER_HEIGHT;
  const scaleX = pw / PLAYER_WIDTH;
  const scaleY = ph / PLAYER_HEIGHT;
  const centerX = player.x + pw * 0.5;
  const visualHalfW = PLAYER_VISUAL_BODY_HALF_W * scaleX;
  const visualLeft = centerX - visualHalfW;
  const visualRight = centerX + visualHalfW;
  const visualTop = player.y + PLAYER_VISUAL_TOP_OFFSET * scaleY;
  const visualBottom = player.y + ph;
  const dropTx = Math.floor(drop.x / TILE_SIZE);
  const dropTy = Math.floor(drop.y / TILE_SIZE);
  const pad = Math.max(0, padPx);
  const tileLeft = dropTx * TILE_SIZE - pad;
  const tileRight = (dropTx + 1) * TILE_SIZE + pad;
  const tileTop = dropTy * TILE_SIZE - pad;
  const tileBottom = (dropTy + 1) * TILE_SIZE + pad;
  return (
    visualLeft < tileRight &&
    visualRight > tileLeft &&
    visualTop < tileBottom &&
    visualBottom > tileTop
  );
}

export function getCoveringAreaLock(world: WorldState, tx: number, ty: number): AreaLockRecord | null {
  const locks = world.areaLocks;
  if (!locks) return null;
  for (const key in locks) {
    const lock = locks[key];
    const r = lock.radius ?? 3;
    if (Math.abs(tx - lock.x) <= r && Math.abs(ty - lock.y) <= r) {
      return lock;
    }
  }
  return null;
}

export function hasAreaLockConflict(world: WorldState, tx: number, ty: number, radius = 3): boolean {
  const locks = world.areaLocks;
  if (!locks) return false;
  for (const key in locks) {
    const lock = locks[key];
    const r = lock.radius ?? 3;
    if (Math.abs(tx - lock.x) <= r + radius && Math.abs(ty - lock.y) <= r + radius) {
      return true;
    }
  }
  return false;
}

export function getCoveringShareLock(world: WorldState, tx: number, ty: number): ShareLockRecord | null {
  for (const lock of Object.values(world.shareLocks ?? {})) {
    if (tx >= lock.x && tx < lock.x + lock.width && ty >= lock.y && ty < lock.y + lock.height) {
      return lock;
    }
  }
  return null;
}

export function hasShareLockConflict(
  world: WorldState, x: number, y: number, width: number, height: number
): boolean {
  return Object.values(world.shareLocks ?? {}).some((lock) =>
    rectanglesOverlap(x, y, width, height, lock.x, lock.y, lock.width, lock.height)
  );
}

export function hasEditPermission(
  world: WorldState,
  playerId: string,
  tx?: number,
  ty?: number,
  permission: ShareLockPermissionKey = 'build'
): boolean {
  if (world.worldLock?.ownerId === playerId) return true;
  if (world.worldLock?.editors?.includes(playerId)) return true;
  if (typeof tx === 'number' && typeof ty === 'number') {
    const lock = getCoveringShareLock(world, tx, ty);
    if (lock) {
      const access = lock.access?.[playerId];
      return Boolean(access && access.permissions?.[permission] === true);
    }
  }
  return !world.worldLock;
}

export function canEnterWorld(world: WorldState, playerId: string): { ok: boolean; reason?: string } {
  if (
    !world.worldLock ||
    world.worldLock.publicAccess ||
    world.worldLock.ownerId === playerId ||
    world.worldLock.editors?.includes(playerId) ||
    world.worldLock.guests?.includes(playerId)
  ) {
    return { ok: true };
  }
  const hasShareAccess = Object.values(world.shareLocks ?? {}).some((lock) => Boolean(lock.access?.[playerId]));
  if (hasShareAccess) return { ok: true };
  return { ok: false, reason: `World ${world.name} is private. Ask its owner for Guest Entry access.` };
}

export function getMarketStandAt(
  world: WorldState,
  tx: number,
  ty: number
): { kind: 'landlord' | 'greens_vendor'; anchorX: number; anchorY: number; itemId: number } | null {
  if (!inBoundsWorld(world, tx, ty)) return null;
  // Each 3x2 market stand is anchored at (anchorX, anchorY) on the bottom-center tile,
  // spanning [anchorX - 1 .. anchorX + 1] horizontally and [anchorY - 1 .. anchorY] vertically.
  for (let dy = 0; dy <= 1; dy++) {
    const ay = ty + dy;
    for (let dx = -1; dx <= 1; dx++) {
      const ax = tx - dx;
      if (!inBoundsWorld(world, ax, ay)) continue;
      const fgId = world.fg[tileIndexIn(world, ax, ay)];
      if (fgId === ITEM_IDS.LANDLORD_NPC) {
        return { kind: 'landlord', anchorX: ax, anchorY: ay, itemId: ITEM_IDS.LANDLORD_NPC };
      }
      if (fgId === ITEM_IDS.GREENS_VENDOR_NPC) {
        return { kind: 'greens_vendor', anchorX: ax, anchorY: ay, itemId: ITEM_IDS.GREENS_VENDOR_NPC };
      }
    }
  }
  return null;
}

export function getRiftTerminalAt(
  world: WorldState,
  tx: number,
  ty: number
): { anchorX: number; anchorY: number; itemId: number } | null {
  if (!inBoundsWorld(world, tx, ty)) return null;
  // 3×3 Rift Gate Terminal NPC anchored at bottom-center (anchorX, anchorY),
  // spanning [anchorX - 1 .. anchorX + 1] horizontally and [anchorY - 2 .. anchorY] vertically.
  for (let dy = 0; dy <= 2; dy++) {
    const ay = ty + dy;
    for (let dx = -1; dx <= 1; dx++) {
      const ax = tx - dx;
      if (!inBoundsWorld(world, ax, ay)) continue;
      if (world.fg[tileIndexIn(world, ax, ay)] === ITEM_IDS.RIFT_TERMINAL_NPC) {
        return { anchorX: ax, anchorY: ay, itemId: ITEM_IDS.RIFT_TERMINAL_NPC };
      }
    }
  }
  return null;
}

export function getPixobyteDigichangeAt(
  world: WorldState,
  tx: number,
  ty: number
): { anchorX: number; topY: number; bottomY: number } | null {
  if (!inBoundsWorld(world, tx, ty)) return null;
  const idx = tileIndexIn(world, tx, ty);
  const isHere =
    world.bg[idx] === ITEM_IDS.PIXOBYTE_DIGICHANGE ||
    world.fg[idx] === ITEM_IDS.PIXOBYTE_DIGICHANGE;
  if (!isHere) return null;

  // Check if tile above is also part of the 1x2 vertical terminal
  if (inBoundsWorld(world, tx, ty - 1)) {
    const aboveIdx = tileIndexIn(world, tx, ty - 1);
    if (
      world.bg[aboveIdx] === ITEM_IDS.PIXOBYTE_DIGICHANGE ||
      world.fg[aboveIdx] === ITEM_IDS.PIXOBYTE_DIGICHANGE
    ) {
      return { anchorX: tx, topY: ty - 1, bottomY: ty };
    }
  }
  // Check if tile below is part of the 1x2 vertical terminal
  if (inBoundsWorld(world, tx, ty + 1)) {
    const belowIdx = tileIndexIn(world, tx, ty + 1);
    if (
      world.bg[belowIdx] === ITEM_IDS.PIXOBYTE_DIGICHANGE ||
      world.fg[belowIdx] === ITEM_IDS.PIXOBYTE_DIGICHANGE
    ) {
      return { anchorX: tx, topY: ty, bottomY: ty + 1 };
    }
  }
  // Fallback if single tile placed: span (ty - 1 .. ty)
  const topY = Math.max(0, ty - 1);
  return { anchorX: tx, topY, bottomY: ty };
}

export const VAULTBOX_UPGRADE_MIN_LEVEL = 7;
export const VAULTBOX_UPGRADE_DIGIBITS_COST = 1750;
export const VAULTBOX_PLACEMENT_RADIUS = 5;

export function getEntrancePortalAt(
  world: WorldState,
  tx: number,
  ty: number
): { anchorX: number; topY: number; bottomY: number } | null {
  if (!inBoundsWorld(world, tx, ty)) return null;
  if (world.name === 'NEXUS') return null;
  const idx = tileIndexIn(world, tx, ty);
  if (world.fg[idx] === ITEM_IDS.ENTRANCE_PORTAL) {
    return { anchorX: tx, topY: Math.max(0, ty - 1), bottomY: ty };
  }
  if (inBoundsWorld(world, tx, ty + 1)) {
    const belowIdx = tileIndexIn(world, tx, ty + 1);
    if (world.fg[belowIdx] === ITEM_IDS.ENTRANCE_PORTAL) {
      return { anchorX: tx, topY: ty, bottomY: ty + 1 };
    }
  }
  return null;
}

export function isWithinWorldCoreRadius(
  world: WorldState,
  tx: number,
  ty: number,
  radius = VAULTBOX_PLACEMENT_RADIUS
): boolean {
  const core = world.worldLock;
  if (!core || core.lockItemId !== ITEM_IDS.WORLD_CORE) return false;
  const dx = tx - core.x;
  const dy = ty - core.y;
  return dx * dx + dy * dy <= radius * radius;
}

export function canPlaceWorldCoreVaultbox(
  world: WorldState,
  tx: number,
  ty: number
): { ok: boolean; reason?: string } {
  if (!inBoundsWorld(world, tx, ty)) {
    return { ok: false, reason: 'Target tile is out of world bounds.' };
  }
  if (isBedrockRowWorld(world, ty)) {
    return { ok: false, reason: 'Cannot place Vaultbox on bedrock.' };
  }
  const core = world.worldLock;
  if (!core || core.lockItemId !== ITEM_IDS.WORLD_CORE) {
    return { ok: false, reason: 'WorldCore is required in this world.' };
  }
  if (tx === core.x && ty === core.y) {
    return { ok: false, reason: 'Cannot place Vaultbox directly on top of the WorldCore.' };
  }
  if (isHomeworldV2(world)) {
    if (!isInHomeworldBuildArea(world, tx, ty)) {
      return {
        ok: false,
        reason: 'Vaultbox must be placed inside the Homeworld building area (east of the Sanctuary & Reservoir).',
      };
    }
  } else if (!isWithinWorldCoreRadius(world, tx, ty, VAULTBOX_PLACEMENT_RADIUS)) {
    return {
      ok: false,
      reason: `Vaultbox must be placed within a ${VAULTBOX_PLACEMENT_RADIUS}-tile radius of the WorldCore.`,
    };
  }
  if (getEntrancePortalAt(world, tx, ty) || getMarketStandAt(world, tx, ty) || getRiftTerminalAt(world, tx, ty) || getPixobyteDigichangeAt(world, tx, ty) || isWaterReservoirAt(world, tx, ty)) {
    return { ok: false, reason: 'Cannot place Vaultbox over a Portal or special world structure.' };
  }
  if (isIndestructiblePregenTile(world, tx, ty)) {
    return { ok: false, reason: 'Pregenerated foundation space is protected.' };
  }
  const idx = tileIndexIn(world, tx, ty);
  if (world.fg[idx] !== ITEM_IDS.AIR || world.plants[`${tx},${ty}`]) {
    return { ok: false, reason: 'Choose an open tile with no foreground block or plant.' };
  }
  if (world.bg[idx] !== ITEM_IDS.BG_SKY) {
    return { ok: false, reason: 'Choose a free tile with an empty background slot.' };
  }
  return { ok: true };
}

export {
  FISH_ARCHIVE_PLACEMENT_RADIUS,
  FISH_ARCHIVE_UPGRADE_MIN_LEVEL,
  FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST,
};

export function canPlaceWorldCoreFishArchive(
  world: WorldState,
  tx: number,
  ty: number
): { ok: boolean; reason?: string } {
  if (!inBoundsWorld(world, tx, ty)) {
    return { ok: false, reason: 'Target tile is out of world bounds.' };
  }
  if (isBedrockRowWorld(world, ty)) {
    return { ok: false, reason: 'Cannot place Fish Archive on bedrock.' };
  }
  const core = world.worldLock;
  if (!core || core.lockItemId !== ITEM_IDS.WORLD_CORE) {
    return { ok: false, reason: 'WorldCore is required in this world.' };
  }
  if (tx === core.x && ty === core.y) {
    return { ok: false, reason: 'Cannot place Fish Archive directly on top of the WorldCore.' };
  }
  if (isHomeworldV2(world)) {
    if (!isInHomeworldBuildArea(world, tx, ty)) {
      return {
        ok: false,
        reason: 'Fish Archive must be placed inside the Homeworld building area (east of the Sanctuary & Reservoir).',
      };
    }
  } else if (!isWithinWorldCoreRadius(world, tx, ty, FISH_ARCHIVE_PLACEMENT_RADIUS)) {
    return {
      ok: false,
      reason: `Fish Archive must be placed within a ${FISH_ARCHIVE_PLACEMENT_RADIUS}-tile radius of the WorldCore.`,
    };
  }
  if (getEntrancePortalAt(world, tx, ty) || getMarketStandAt(world, tx, ty) || getRiftTerminalAt(world, tx, ty) || getPixobyteDigichangeAt(world, tx, ty) || isWaterReservoirAt(world, tx, ty)) {
    return { ok: false, reason: 'Cannot place Fish Archive over a Portal or special world structure.' };
  }
  if (isIndestructiblePregenTile(world, tx, ty)) {
    return { ok: false, reason: 'Pregenerated foundation space is protected.' };
  }
  const idx = tileIndexIn(world, tx, ty);
  if (world.fg[idx] !== ITEM_IDS.AIR || world.plants[`${tx},${ty}`]) {
    return { ok: false, reason: 'Choose an open tile with no foreground block or plant.' };
  }
  if (world.bg[idx] !== ITEM_IDS.BG_SKY) {
    return { ok: false, reason: 'Choose a free tile with an empty background slot.' };
  }
  return { ok: true };
}

export function isIndestructiblePregenTile(world: WorldState, tx: number, ty: number): boolean {
  if (!world.isPersonalRealm) return false;
  if (isHomeworldV2(world)) {
    return isHomeworldSanctuaryTile(world, tx, ty);
  }
  const sx = world.spawnX;
  const sy = world.spawnY; // 19 (groundY = 20)
  // Lower 5-wide Starting Platform at groundY (sy + 1)
  if (ty === sy + 1 && Math.abs(tx - sx) <= 2) return true;
  // Entrance Portal tile (sx, sy) and 1-tile headroom directly above it (sx, sy - 1)
  if (tx === sx && (ty === sy || ty === sy - 1)) return true;
  // Upper 5-wide WorldCore Platform at groundY - 4 (sy - 3)
  if (ty === sy - 3 && Math.abs(tx - sx) <= 2) return true;
  return false;
}

export function isDoorBlock(itemId: number): boolean {
  return (
    itemId === ITEM_IDS.GP_DOOR ||
    itemId === ITEM_IDS.GP_DUNGEON_DOOR ||
    itemId === ITEM_IDS.SCIFI_AIRLOCK_DOOR
  );
}

export function canPlowTile(
  world: WorldState,
  player: PlayerContext,
  tx: number,
  ty: number,
  reachTiles = MAX_REACH_TILES
): { ok: boolean; reason?: string } {
  const adminEdit = Boolean(player.adminWorldEdit);
  if (isSystemWorld(world.name) && !adminEdit) {
    return { ok: false, reason: 'System worlds cannot be plowed.' };
  }
  if (!inBoundsWorld(world, tx, ty)) return { ok: false, reason: 'Out of world bounds.' };
  if (isBedrockRowWorld(world, ty)) return { ok: false, reason: 'Cannot plow bedrock.' };
  if (!adminEdit && isIndestructiblePregenTile(world, tx, ty)) {
    return { ok: false, reason: 'Homeworld Sanctuary & Reservoir footprint is protected.' };
  }
  if (!isWithinReach(player, tx, ty, reachTiles)) return { ok: false, reason: 'Target out of reach.' };
  if (!adminEdit && !hasEditPermission(world, player.id, tx, ty, 'build')) {
    return { ok: false, reason: 'Protected by Lock.' };
  }
  const idx = tileIndexIn(world, tx, ty);
  const fgId = world.fg[idx];
  if (fgId === ITEM_IDS.PLOWED_DIRT_SOIL) {
    return { ok: false, reason: 'This Dirt Soil is already plowed and ready for Crop Seeds.' };
  }
  if (fgId !== ITEM_IDS.GP_DIRT) {
    return { ok: false, reason: 'Farming Hoe can only plow Dirt Soil blocks.' };
  }
  if (ty > 0) {
    const aboveIdx = tileIndexIn(world, tx, ty - 1);
    if (world.fg[aboveIdx] !== ITEM_IDS.AIR || world.plants[`${tx},${ty - 1}`]) {
      return { ok: false, reason: 'Clear the tile above Dirt Soil before plowing.' };
    }
  }
  if (!adminEdit && isHomeworldV2(world)) {
    const fertSpec = getFertilityLevelSpec(world.fertilityLevel ?? 1);
    const currentPlowed = countActivePlowedPlots(world);
    if (currentPlowed >= fertSpec.maxPlowedPlots) {
      return {
        ok: false,
        reason: `Ground Fertility Lv.${fertSpec.level} limit reached (${currentPlowed}/${fertSpec.maxPlowedPlots} plowed plots). Upgrade Land Farmability in the Homeworld Console.`,
      };
    }
  }
  return { ok: true };
}

export function canBreakTile(
  world: WorldState,
  player: PlayerContext,
  tx: number,
  ty: number,
  reachTiles = MAX_REACH_TILES
): { ok: boolean; layer?: 'fg' | 'bg' | 'plant' | 'fluid'; reason?: string } {
  const adminEdit = Boolean(player.adminWorldEdit);
  if (isSystemWorld(world.name) && !adminEdit) return { ok: false, reason: 'System worlds are indestructible.' };
  if (!inBoundsWorld(world, tx, ty)) return { ok: false, reason: 'Out of world bounds.' };
  if (adminEdit ? ty >= worldHeight(world) - 1 : isBedrockRowWorld(world, ty)) {
    return { ok: false, reason: 'Bedrock is indestructible.' };
  }
  if (!adminEdit && isIndestructiblePregenTile(world, tx, ty)) {
    return { ok: false, reason: 'Pregenerated foundation is indestructible.' };
  }
  if (!adminEdit && getEntrancePortalAt(world, tx, ty)) {
    return { ok: false, reason: '1×2 Entrance Portal is indestructible.' };
  }
  if (!isWithinReach(player, tx, ty, reachTiles)) return { ok: false, reason: 'Target out of reach.' };
  if (!adminEdit && !hasEditPermission(world, player.id, tx, ty, 'break')) {
    return { ok: false, reason: 'Protected by Lock.' };
  }
  if (!adminEdit && (getMarketStandAt(world, tx, ty) || getRiftTerminalAt(world, tx, ty))) {
    return { ok: false, reason: 'This NPC structure cannot be broken.' };
  }

  const key = `${tx},${ty}`;
  if (world.plants[key]) {
    return { ok: true, layer: 'plant' };
  }

  const idx = tileIndexIn(world, tx, ty);
  const fgId = world.fg[idx];
  if (fgId !== ITEM_IDS.AIR) {
    if (!adminEdit) {
      if (
        fgId === ITEM_IDS.WORLD_CORE ||
        fgId === ITEM_IDS.LANDLORD_NPC ||
        fgId === ITEM_IDS.GREENS_VENDOR_NPC ||
        fgId === ITEM_IDS.RIFT_TERMINAL_NPC
      ) {
        return { ok: false, reason: 'This special world object cannot be broken.' };
      }
      if (fgId === ITEM_IDS.STARTER_LOOTBOX) {
        if (!world.worldLock || world.worldLock.ownerId !== player.id) {
          return { ok: false, reason: 'Only the World Owner can open the Starter Supply Lootbox.' };
        }
      }
      const def = getItemDef(fgId);
      if (!def || !def.breakable) {
        return { ok: false, reason: `${def?.name ?? 'Tile'} cannot be broken.` };
      }
      if (fgId === ITEM_IDS.VENDING_MACHINE) {
        const vm = world.vendingMachines?.[key];
        if (vm && vm.ownerId !== player.id && world.worldLock?.ownerId !== player.id) {
          return { ok: false, reason: 'Only the Vending Machine owner can break it.' };
        }
        if (vm && (vm.stockQty > 0 || vm.earningsQty > 0)) {
          return { ok: false, reason: 'Withdraw stock and earnings with Wrench before breaking.' };
        }
      }
      if (fgId === ITEM_IDS.VAULTBOX) {
        const vault = world.vaultboxes?.[key];
        if (vault && vault.ownerId !== player.id) {
          return { ok: false, reason: 'Only the Vaultbox owner can break it.' };
        }
        if (vault && vault.slots.some((s) => s !== null && s.qty > 0)) {
          return { ok: false, reason: 'Empty all Vaultbox storage slots with Wrench before breaking.' };
        }
      }
      if (fgId === ITEM_IDS.DISPLAY_BLOCK) {
        const db = world.displayBlocks?.[key];
        if (db && db.ownerId !== player.id && world.worldLock?.ownerId !== player.id) {
          return { ok: false, reason: 'Only the Display Block owner can break it.' };
        }
        if (db && db.item && db.item.qty > 0) {
          return { ok: false, reason: 'Withdraw the showcased item from Display Block before breaking.' };
        }
      }
      if (fgId === ITEM_IDS.MANNEQUIN) {
        const mq = world.mannequinBlocks?.[key];
        if (mq && mq.ownerId !== player.id && world.worldLock?.ownerId !== player.id) {
          return { ok: false, reason: 'Only the Mannequin owner can break it.' };
        }
        if (mq && Object.values(mq.slots ?? {}).some((s) => s && s.qty > 0)) {
          return { ok: false, reason: 'Unequip all wearable items from the Mannequin before breaking.' };
        }
      }
      if (fgId === ITEM_IDS.ORE_CRUSHER) {
        const oc = world.oreCrushers?.[key];
        if (oc && oc.ownerId !== player.id && world.worldLock?.ownerId !== player.id) {
          return { ok: false, reason: 'Only the Ore Crusher owner can break it.' };
        }
        if (oc && (oc.recipeId || oc.readyOutputItemId > 0)) {
          return { ok: false, reason: 'Wait for or collect items from Ore Crusher before breaking.' };
        }
      }
    }
    return { ok: true, layer: 'fg' };
  }

  // Allow draining fluid tile directly when fg is air
  if ((world.fluidLevel?.[idx] ?? 0) > 0 && (world.fluidType?.[idx] ?? 0) > 0) {
    return { ok: true, layer: 'fluid' };
  }

  const bgId = world.bg[idx];
  if (bgId !== ITEM_IDS.BG_SKY) {
    if (!adminEdit && bgId === ITEM_IDS.STONE_FURNACE) {
      return { ok: false, reason: 'WorldCore Furnace is permanently fused to the WorldCore.' };
    }
    if (!adminEdit && bgId === ITEM_IDS.VAULTBOX) {
      return { ok: false, reason: 'WorldCore Vaultbox is permanently fused and indestructible.' };
    }
    if (!adminEdit && bgId === ITEM_IDS.FISH_ARCHIVE) {
      return { ok: false, reason: 'WorldCore Fish Archive is permanently fused and indestructible.' };
    }
    if (!adminEdit && bgId === ITEM_IDS.GUESTBOOK) {
      const gb = world.guestbooks?.[key];
      if (gb && gb.ownerId !== player.id && world.worldLock?.ownerId !== player.id) {
        return { ok: false, reason: 'Only the Guestbook owner or World Owner can break it.' };
      }
    }
    if (!adminEdit && bgId === ITEM_IDS.MANNEQUIN) {
      const mq = world.mannequinBlocks?.[key];
      if (mq && mq.ownerId !== player.id && world.worldLock?.ownerId !== player.id) {
        return { ok: false, reason: 'Only the Mannequin owner can break it.' };
      }
      if (mq && Object.values(mq.slots ?? {}).some((s) => s && s.qty > 0)) {
        return { ok: false, reason: 'Unequip all wearable items from the Mannequin before breaking.' };
      }
    }
    const bgDef = getItemDef(bgId);
    if (!adminEdit && (!bgDef || !bgDef.breakable)) {
      return { ok: false, reason: 'Background cannot be broken.' };
    }
    return { ok: true, layer: 'bg' };
  }

  return { ok: false, reason: 'Nothing to break here.' };
}

export function hasPlacementSupport(world: WorldState, tx: number, ty: number): boolean {
  const idx = tileIndexIn(world, tx, ty);
  if (world.bg[idx] !== ITEM_IDS.BG_SKY) return true;
  const neighbors = [
    [tx - 1, ty],
    [tx + 1, ty],
    [tx, ty - 1],
    [tx, ty + 1],
  ];
  for (const [nx, ny] of neighbors) {
    if (!inBoundsWorld(world, nx, ny)) continue;
    const nIdx = tileIndexIn(world, nx, ny);
    if (world.fg[nIdx] !== ITEM_IDS.AIR || world.bg[nIdx] !== ITEM_IDS.BG_SKY) {
      return true;
    }
  }
  return false;
}

export function canPlaceTile(
  world: WorldState,
  player: PlayerContext,
  itemId: number,
  tx: number,
  ty: number,
  reachTiles = MAX_REACH_TILES
): { ok: boolean; layer?: 'fg' | 'bg' | 'seed' | 'fluid'; reason?: string } {
  const adminEdit = Boolean(player.adminWorldEdit);
  if (isSystemWorld(world.name) && !adminEdit) return { ok: false, reason: 'System worlds do not allow block placement.' };
  if (!inBoundsWorld(world, tx, ty)) return { ok: false, reason: 'Out of bounds.' };
  if (adminEdit ? ty >= worldHeight(world) - 1 : isBedrockRowWorld(world, ty)) {
    return { ok: false, reason: 'Cannot build on bedrock.' };
  }
  if (!adminEdit && isIndestructiblePregenTile(world, tx, ty)) {
    return { ok: false, reason: 'Homeworld Sanctuary & Reservoir footprint is protected.' };
  }
  if (!adminEdit && isHomeworldSanctuaryHeadroom(world, tx, ty)) {
    return { ok: false, reason: 'Homeworld Sanctuary & Reservoir reserved space cannot be built over.' };
  }
  if (!adminEdit && getEntrancePortalAt(world, tx, ty)) {
    return { ok: false, reason: '1×2 Entrance Portal space is protected.' };
  }
  if (!isWithinReach(player, tx, ty, reachTiles)) return { ok: false, reason: 'Target out of reach.' };
  if (!adminEdit && !hasEditPermission(world, player.id, tx, ty, 'build')) {
    return { ok: false, reason: 'Protected by Lock.' };
  }

  if (!adminEdit && (getMarketStandAt(world, tx, ty) || getRiftTerminalAt(world, tx, ty))) {
    return { ok: false, reason: 'NPC structure space is reserved.' };
  }
  if (
    !adminEdit &&
    (itemId === ITEM_IDS.WORLD_CORE ||
      itemId === ITEM_IDS.LANDLORD_NPC ||
      itemId === ITEM_IDS.GREENS_VENDOR_NPC ||
      itemId === ITEM_IDS.RIFT_TERMINAL_NPC)
  ) {
    return { ok: false, reason: 'This special world object cannot be placed.' };
  }
  const def = getItemDef(itemId);
  if (
    !def ||
    (!def.placeable &&
      !(
        adminEdit &&
        itemId !== ITEM_IDS.AIR &&
        (def.category === 'foreground' ||
          def.category === 'background' ||
          def.category === 'interactive' ||
          def.category === 'seed' ||
          def.category === 'fluid')
      ))
  ) {
    return { ok: false, reason: 'Item cannot be placed.' };
  }

  const idx = tileIndexIn(world, tx, ty);
  const isMine = world.worldKind === 'mine_shaft';

  if (def.category === 'background') {
    if (world.bg[idx] !== ITEM_IDS.BG_SKY && !adminEdit) {
      return { ok: false, reason: 'Background tile already occupied.' };
    }
    if (!adminEdit && !hasPlacementSupport(world, tx, ty)) {
      return { ok: false, reason: 'Needs adjacent tile or background support.' };
    }
    return { ok: true, layer: 'bg' };
  }

  if (def.category === 'seed') {
    if (isMine) {
      return { ok: false, reason: 'Seeds cannot be planted inside Mining Shafts.' };
    }
    const potKey = `${tx},${ty}`;
    const existingPlant = world.plants[potKey];
    if (existingPlant) {
      return {
        ok: false,
        reason:
          Date.now() >= existingPlant.maturityAt
            ? 'Plant is already mature! Harvest it before planting.'
            : 'A seed is already growing on this tile.',
      };
    }

    if (isCropSeed(itemId)) {
      if (world.fg[idx] !== ITEM_IDS.AIR) {
        return { ok: false, reason: 'Crop Seeds must be sown into an empty tile directly above Plowed Dirt Soil.' };
      }
      const hasPlowedGround =
        ty + 1 < worldHeight(world) &&
        world.fg[tileIndexIn(world, tx, ty + 1)] === ITEM_IDS.PLOWED_DIRT_SOIL;
      if (!adminEdit && !hasPlowedGround) {
        return {
          ok: false,
          reason: 'Crop Seeds require Dirt Soil beneath that has been plowed with a Farming Hoe.',
        };
      }
      return { ok: true, layer: 'seed' };
    }

    if (!adminEdit && !isFarmableSeed(itemId)) {
      return { ok: false, reason: 'Only Farmable Seeds or Crop Seeds can be planted.' };
    }
    const hasPot = world.fg[idx] === ITEM_IDS.SEED_POT || Boolean(world.seedPots?.[potKey]);
    if (!adminEdit && !hasPot) {
      return { ok: false, reason: 'Place a Seed Pot first before planting.' };
    }
    if (world.fg[idx] !== ITEM_IDS.AIR && world.fg[idx] !== ITEM_IDS.SEED_POT) {
      return { ok: false, reason: 'Tile is occupied.' };
    }
    return { ok: true, layer: 'seed' };
  }

  if (def.category === 'fluid') {
    if (world.fg[idx] !== ITEM_IDS.AIR || world.plants[`${tx},${ty}`]) {
      return { ok: false, reason: 'Tile is occupied.' };
    }
    return { ok: true, layer: 'fluid' };
  }

  // Foreground / Lock / Interactive
  if (world.fg[idx] !== ITEM_IDS.AIR || world.plants[`${tx},${ty}`]) {
    return { ok: false, reason: 'Foreground tile already occupied.' };
  }
  if (!adminEdit && world.bg[idx] === ITEM_IDS.STONE_FURNACE) {
    return { ok: false, reason: 'Space in front of WorldCore Furnace must remain clear.' };
  }
  if (!adminEdit && world.bg[idx] === ITEM_IDS.VAULTBOX) {
    return { ok: false, reason: 'Space in front of WorldCore Vaultbox must remain clear.' };
  }
  if (!adminEdit && world.bg[idx] === ITEM_IDS.FISH_ARCHIVE) {
    return { ok: false, reason: 'Space in front of WorldCore Fish Archive must remain clear.' };
  }

  if (!adminEdit && def.collision === 'solid' && playerOverlapsTile(player, tx, ty)) {
    return { ok: false, reason: 'Cannot place solid block on yourself.' };
  }

  if ((isMine || world.worldKind === 'rift') && (def.category === 'lock' || def.category === 'interactive')) {
    return {
      ok: false,
      reason: isMine
        ? 'Locks and machines cannot be placed inside Mining Shafts.'
        : 'Locks and machines cannot be placed inside temporary Rifts.',
    };
  }

  if (itemId === ITEM_IDS.SCENIC_MODULATOR) {
    if (isMine || isSystemWorld(world.name) || !world.worldLock || world.worldLock.ownerId !== player.id) {
      return {
        ok: false,
        reason: 'Scenic Modulator can only be placed inside your personal owned world.',
      };
    }
    if (world.fg.includes(ITEM_IDS.SCENIC_MODULATOR)) {
      return {
        ok: false,
        reason: 'Only one Scenic Modulator can be placed in a world at a time.',
      };
    }
  }

  const isMatteragen = itemId >= ITEM_IDS.MATTERAGEN_BOTANICAL && itemId <= ITEM_IDS.MATTERAGEN_COSMIC;
  if (isMatteragen && !adminEdit) {
    if (isMine || isSystemWorld(world.name)) {
      return { ok: false, reason: 'Matteragen Engines can only be placed in personal realms.' };
    }
    const currentEngines = Object.keys(world.matteragenEngines || {}).length;
    if (currentEngines >= 20) {
      return { ok: false, reason: 'Maximum limit of 20 Matteragen Engines reached for this world.' };
    }
  }

  if (!adminEdit && !hasPlacementSupport(world, tx, ty)) {
    return { ok: false, reason: 'Needs adjacent block or wall support.' };
  }

  return { ok: true, layer: 'fg' };
}

export type GrowthStage = 'planted' | 'sprout' | 'young' | 'developing' | 'mature';

export function getPlantGrowthState(
  plant: PlantedTree,
  nowMs: number
): { stage: GrowthStage; progress: number; remainingMs: number } {
  if (nowMs >= plant.maturityAt) {
    return { stage: 'mature', progress: 1, remainingMs: 0 };
  }
  const total = Math.max(1000, plant.maturityAt - plant.plantedAt || PLANT_DEFAULT_GROWTH_MS);
  const elapsed = Math.max(0, nowMs - plant.plantedAt);
  const progress = Math.min(1, elapsed / total);
  const remainingMs = Math.max(0, plant.maturityAt - Math.max(nowMs, plant.plantedAt));
  if (progress >= 1) return { stage: 'mature', progress: 1, remainingMs: 0 };
  if (progress >= 0.6) return { stage: 'developing', progress, remainingMs };
  if (progress >= 0.3) return { stage: 'young', progress, remainingMs };
  if (progress >= 0.1) return { stage: 'sprout', progress, remainingMs };
  return { stage: 'planted', progress, remainingMs };
}

export function resolveSplice(seedA: number, seedB: number): number | null {
  for (const recipe of SPLICE_RECIPES) {
    if (
      (recipe.seedA === seedA && recipe.seedB === seedB) ||
      (recipe.seedA === seedB && recipe.seedB === seedA)
    ) {
      return recipe.resultSeedId;
    }
  }
  return null;
}

const RESERVED_WORLDS = new Set(['ADMIN', 'SYSTEM', 'API', 'LOGIN', 'NULL', 'UNDEFINED']);

export function normalizeWorldName(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function validateWorldName(raw: string): { ok: boolean; normalized: string; reason?: string } {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 20) {
    return { ok: false, normalized: '', reason: 'World name must be 2–20 characters.' };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return { ok: false, normalized: '', reason: 'Use only letters, numbers, - or _.' };
  }
  const normalized = trimmed.toUpperCase();
  if (RESERVED_WORLDS.has(normalized)) {
    return { ok: false, normalized: '', reason: 'That world name is reserved.' };
  }
  return { ok: true, normalized };
}

export function xpForNextLevel(level: number, curve?: DatasetProgressionCurve): number {
  const active = curve ?? getActiveDatasetConfig().playerMainXp;
  return resolveDatasetLevelRequirement(active, level);
}

export function addXp(
  level: number,
  xp: number,
  gained: number,
  curve?: DatasetProgressionCurve
): { level: number; xp: number; leveledUp: boolean } {
  const active = curve ?? getActiveDatasetConfig().playerMainXp;
  const maxLvl = Math.max(5, active?.maxLevel ?? 100);
  let curLevel = Math.max(1, level);
  let curXp = Math.max(0, xp) + Math.max(0, gained);
  let leveledUp = false;
  while (curLevel < maxLvl && curXp >= xpForNextLevel(curLevel, active)) {
    curXp -= xpForNextLevel(curLevel, active);
    curLevel += 1;
    leveledUp = true;
  }
  return { level: curLevel, xp: curXp, leveledUp };
}

export function worldXpForNextLevel(level: number, curve?: DatasetProgressionCurve): number {
  const active = curve ?? getActiveDatasetConfig().worldCoreXp;
  return resolveDatasetLevelRequirement(active, level);
}

export function addWorldXp(
  level: number,
  xp: number,
  gained: number,
  curve?: DatasetProgressionCurve
): { level: number; xp: number; leveledUp: boolean } {
  const active = curve ?? getActiveDatasetConfig().worldCoreXp;
  const maxLvl = Math.max(5, active?.maxLevel ?? 50);
  let curLevel = Math.max(1, level);
  let curXp = Math.max(0, xp) + Math.max(0, gained);
  let leveledUp = false;
  while (curLevel < maxLvl && curXp >= worldXpForNextLevel(curLevel, active)) {
    curXp -= worldXpForNextLevel(curLevel, active);
    curLevel += 1;
    leveledUp = true;
  }
  return { level: curLevel, xp: curXp, leveledUp };
}

export function masteryXpForNextLevel(
  level: number,
  kindOrCurve?: 'crop' | 'farmablock' | DatasetProgressionCurve
): number {
  const ds = getActiveDatasetConfig();
  const active =
    typeof kindOrCurve === 'object' && kindOrCurve !== null
      ? kindOrCurve
      : kindOrCurve === 'farmablock'
        ? ds.farmablockMastery
        : ds.cropMastery;
  return resolveDatasetLevelRequirement(active, level);
}

export function addMasteryXp(
  level: number,
  xp: number,
  gained: number,
  kindOrCurve?: 'crop' | 'farmablock' | DatasetProgressionCurve
): { level: number; xp: number; leveledUp: boolean } {
  const ds = getActiveDatasetConfig();
  const active =
    typeof kindOrCurve === 'object' && kindOrCurve !== null
      ? kindOrCurve
      : kindOrCurve === 'farmablock'
        ? ds.farmablockMastery
        : ds.cropMastery;
  const maxLvl = Math.max(5, active?.maxLevel ?? 50);
  let curLevel = Math.max(1, level);
  let curXp = Math.max(0, xp) + Math.max(0, gained);
  let leveledUp = false;
  while (curLevel < maxLvl && curXp >= masteryXpForNextLevel(curLevel, active)) {
    curXp -= masteryXpForNextLevel(curLevel, active);
    curLevel += 1;
    leveledUp = true;
  }
  return { level: curLevel, xp: curXp, leveledUp };
}

const CROP_MASTERY_UNLOCKS: Record<number, number> = {
  [ITEM_IDS.CROP_SEED_RADISH]: 1,
  [ITEM_IDS.CROP_SEED_CARROT]: 3,
  [ITEM_IDS.CROP_SEED_CABBAGE]: 5,
  [ITEM_IDS.CROP_SEED_TOMATO]: 7,
  [ITEM_IDS.CROP_SEED_CORN]: 9,
  [ITEM_IDS.CROP_SEED_EGGPLANT]: 11,
  [ITEM_IDS.CROP_SEED_CHILI]: 12,
  [ITEM_IDS.CROP_SEED_SQUASH]: 14,
  [ITEM_IDS.CROP_SEED_STRAWBERRY]: 16,
  [ITEM_IDS.CROP_SEED_PUMPKIN]: 19,
  [ITEM_IDS.CROP_SEED_PINEAPPLE]: 22,
  [ITEM_IDS.CROP_SEED_MELON]: 24,
  [ITEM_IDS.CROP_SEED_FROSTBERRY]: 26,
  [ITEM_IDS.CROP_SEED_ARTICHOKE]: 29,
  [ITEM_IDS.CROP_SEED_DRAGONFRUIT]: 31,
  [ITEM_IDS.CROP_SEED_BELLFLOWER]: 33,
  [ITEM_IDS.CROP_SEED_LOTUS]: 37,
  [ITEM_IDS.CROP_SEED_TRUFFLE]: 40,
  [ITEM_IDS.CROP_SEED_ELDERBERRY]: 42,
  [ITEM_IDS.CROP_SEED_AMBROSIA]: 45,
};

export function getCropMasteryRequiredLevel(itemId: number): number {
  const spec = getCropSpec(itemId);
  const seedId = spec?.seedId ?? itemId;
  const custom = getActiveDatasetConfig().cropMastery?.unlockLevelOverrides?.[seedId];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 1) {
    return Math.round(custom);
  }
  return spec?.requiredCropLevel ?? CROP_MASTERY_UNLOCKS[seedId] ?? 1;
}

const FARMABLE_TIER_MASTERY_UNLOCKS: Record<number, number> = {
  1: 1,
  2: 3,
  3: 5,
  4: 8,
  5: 12,
};

export function getFarmableMasteryRequiredLevel(itemId: number): number {
  const spec = getFarmableSpec(itemId);
  if (!spec) return 1;
  const custom = getActiveDatasetConfig().farmablockMastery?.unlockLevelOverrides?.[spec.tier];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 1) {
    return Math.round(custom);
  }
  return FARMABLE_TIER_MASTERY_UNLOCKS[spec.tier] ?? 1;
}

export function getInventorySortRank(itemId: number): number {
  if (itemId === ITEM_IDS.FIST) return 0;
  if (itemId === ITEM_IDS.WRENCH) return 1;
  const def = getItemDef(itemId);
  if (!def) return 999;
  if (def.category === 'tool') return 10;
  if (def.category === 'lock' || isDoorBlock(itemId)) return 20;
  if (itemId === ITEM_IDS.SEED_POT) return 30;
  if (def.category === 'interactive') return 25;
  if (def.category === 'seed') return 35;
  if (def.category === 'farmable' || Boolean(def.farmableTier)) return 40;
  if (def.cropSellAlterbits !== undefined || def.key.startsWith('crop_')) return 45;
  if (def.category === 'foreground') return 50;
  if (def.category === 'background') return 60;
  if (def.category === 'material') return 70;
  if (def.category === 'misc') return 72;
  if (def.category === 'fluid') return 75;
  if (def.category === 'consumable') return 80;
  if (def.category === 'wearable') return 90;
  return 95;
}

export function sortInventorySlots<
  T extends { itemId: number; rodUpgradeLevel?: number; fishWeightGrams?: number }
>(slots: T[]): T[] {
  return [...slots].sort((a, b) => {
    const rankDiff = getInventorySortRank(a.itemId) - getInventorySortRank(b.itemId);
    if (rankDiff !== 0) return rankDiff;
    const defA = getItemDef(a.itemId);
    const defB = getItemDef(b.itemId);
    const tierDiff = (defA?.farmableTier ?? 0) - (defB?.farmableTier ?? 0);
    if (tierDiff !== 0) return tierDiff;
    if (a.itemId !== b.itemId) return a.itemId - b.itemId;
    const weightDiff = (b.fishWeightGrams ?? 0) - (a.fishWeightGrams ?? 0);
    if (weightDiff !== 0) return weightDiff;
    return (b.rodUpgradeLevel ?? 0) - (a.rodUpgradeLevel ?? 0);
  });
}

export type WardrobeCategoryKey = 'head' | 'face' | 'torso' | 'back' | 'hand' | 'legs' | 'feet' | 'aura' | 'bait';

export const WARDROBE_EQUIP_CATEGORIES: ReadonlyArray<{
  key: WardrobeCategoryKey;
  label: string;
}> = [
  { key: 'head', label: 'Head' },
  { key: 'face', label: 'Face' },
  { key: 'torso', label: 'Torso' },
  { key: 'back', label: 'Back' },
  { key: 'hand', label: 'Hand' },
  { key: 'legs', label: 'Legs' },
  { key: 'feet', label: 'Feet' },
  { key: 'aura', label: 'Aura' },
];

export function isFishingRodItem(itemId?: number | null): boolean {
  if (!itemId) return false;
  return getItemDef(itemId)?.toolKind === 'rod';
}

export function isWearableHandTool(itemId?: number | null): boolean {
  if (!itemId || itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.FIST || itemId === ITEM_IDS.WRENCH) {
    return false;
  }
  const def = getItemDef(itemId);
  return Boolean(def && def.category === 'tool');
}

export function isBaitOrLureItem(itemId?: number | null): boolean {
  if (!itemId) return false;
  const def = getItemDef(itemId);
  return Boolean(def && typeof def.baitIntendedDepth === 'number' && def.baitIntendedDepth >= 1);
}

export function isWardrobeItem(itemId: number): boolean {
  if (itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.FIST || itemId === ITEM_IDS.WRENCH) {
    return false;
  }
  const def = getItemDef(itemId);
  if (!def) return false;
  return def.category === 'wearable' || def.category === 'tool';
}

export function isStandardBackpackItem(itemId: number): boolean {
  if (itemId === ITEM_IDS.AIR || itemId === ITEM_IDS.FIST || itemId === ITEM_IDS.WRENCH) {
    return false;
  }
  const def = getItemDef(itemId);
  if (!def) return false;
  return !isWardrobeItem(itemId);
}

export function getWardrobeSlotForItem(itemId: number): WearableSlot | null {
  if (isBaitOrLureItem(itemId)) return 'bait';
  if (!isWardrobeItem(itemId)) return null;
  const def = getItemDef(itemId);
  if (!def) return null;
  if (def.wearableSlot) return def.wearableSlot;
  if (def.category === 'tool') return 'hand';
  return null;
}

export function countStandardBackpackSlots(
  slots: ReadonlyArray<{ itemId: number; qty: number }>
): number {
  let count = 0;
  for (const s of slots) {
    if (s.qty > 0 && isStandardBackpackItem(s.itemId)) count += 1;
  }
  return count;
}

export function countWardrobeSlots(
  slots: ReadonlyArray<{ itemId: number; qty: number }>
): number {
  let count = 0;
  for (const s of slots) {
    if (s.qty > 0 && isWardrobeItem(s.itemId)) count += 1;
  }
  return count;
}




import { isForegroundSolid, ITEM_IDS } from './catalog.ts';
import type { WorldState } from './worldGen.ts';

export interface FluidDelta {
  tx: number;
  ty: number;
  fluidType: number;
  fluidLevel: number;
}

export interface LiquidPoolInfo {
  fluidType: 0 | 1 | 2;
  poolSize: number;
  minY: number;
  maxY: number;
  depth: number;
  depthTier: 'none' | 'shallow' | 'deep' | 'abyssal' | 'acid';
}

export function ensureFluidArrays(world: WorldState): {
  fluidType: number[];
  fluidLevel: number[];
} {
  const total = (world.width || 100) * (world.height || 60);
  if (!Array.isArray(world.fluidType) || world.fluidType.length !== total) {
    world.fluidType = new Array<number>(total).fill(0);
  }
  if (!Array.isArray(world.fluidLevel) || world.fluidLevel.length !== total) {
    world.fluidLevel = new Array<number>(total).fill(0);
  }
  return { fluidType: world.fluidType, fluidLevel: world.fluidLevel };
}

/**
 * Flood-fills the connected fluid pool starting at (startTx, startTy) to measure
 * pool depth (vertical span + connected volume) for Depth-Based Fishing.
 */
export function floodFillLiquidDepth(
  world: WorldState,
  startTx: number,
  startTy: number,
  maxScan = 450
): LiquidPoolInfo {
  const w = world.width || 100;
  const h = world.height || 60;
  if (startTx < 0 || startTx >= w || startTy < 0 || startTy >= h) {
    return { fluidType: 0, poolSize: 0, minY: startTy, maxY: startTy, depth: 0, depthTier: 'none' };
  }

  const { fluidType, fluidLevel } = ensureFluidArrays(world);
  const startIdx = startTy * w + startTx;
  let targetType = fluidType[startIdx];
  if (targetType === 0 || fluidLevel[startIdx] <= 0) {
    const fgId = world.fg[startIdx];
    if (fgId === ITEM_IDS.WATER_SOURCE) targetType = 1;
    else if (fgId === ITEM_IDS.ACID_SOURCE) targetType = 2;
    else if (fgId === ITEM_IDS.OCEAN_WATER) targetType = 3;
    else if (fgId === ITEM_IDS.DARKDEPTH_WATER) targetType = 4;
    else {
      return { fluidType: 0, poolSize: 0, minY: startTy, maxY: startTy, depth: 0, depthTier: 'none' };
    }
  }

  const visited = new Set<number>([startIdx]);
  const queue: Array<[number, number]> = [[startTx, startTy]];
  let minY = startTy;
  let maxY = startTy;

  while (queue.length > 0 && visited.size < maxScan) {
    const [cx, cy] = queue.shift()!;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    const neighbors = [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
      const nIdx = ny * w + nx;
      if (visited.has(nIdx)) continue;
      const nFg = world.fg[nIdx];
      const matchesSource =
        (targetType === 1 && nFg === ITEM_IDS.WATER_SOURCE) ||
        (targetType === 2 && nFg === ITEM_IDS.ACID_SOURCE) ||
        (targetType === 3 && nFg === ITEM_IDS.OCEAN_WATER) ||
        (targetType === 4 && nFg === ITEM_IDS.DARKDEPTH_WATER);
      if ((fluidType[nIdx] === targetType && fluidLevel[nIdx] > 0) || matchesSource) {
        visited.add(nIdx);
        queue.push([nx, ny]);
      }
    }
  }

  const verticalSpan = maxY - minY + 1;
  const depth = targetType === 4 ? 3 : targetType === 3 ? 2 : targetType === 1 ? 1 : Math.max(verticalSpan, Math.floor(Math.sqrt(visited.size)));
  const fluidKind = (targetType === 2 ? 2 : 1) as 1 | 2;
  let depthTier: LiquidPoolInfo['depthTier'] = 'shallow';
  if (fluidKind === 2) {
    depthTier = 'acid';
  } else if (targetType === 4) {
    depthTier = 'abyssal';
  } else if (targetType === 3) {
    depthTier = 'deep';
  }

  return {
    fluidType: fluidKind,
    poolSize: visited.size,
    minY,
    maxY,
    depth,
    depthTier,
  };
}

/**
 * Synchronizes static 1-tile passable Water (1=Shallow, 3=Ocean, 4=Darkdepth) and Acid (2) cells across dirty frontier coordinates.
 * Fluids occupy only their placed tile at full height (level 4) without spilling or spreading.
 */
export function stepFluidFrontier(
  world: WorldState,
  frontier: Set<string>,
  budget = 220
): FluidDelta[] {
  if (frontier.size === 0) return [];

  const w = world.width || 100;
  const h = world.height || 60;
  const { fluidType, fluidLevel } = ensureFluidArrays(world);
  const changedMap = new Map<string, FluidDelta>();

  const setFluidCell = (tx: number, ty: number, fType: number, fLevel: number) => {
    const idx = ty * w + tx;
    const clampedLevel = Math.max(0, Math.min(4, Math.floor(fLevel)));
    const nextType = clampedLevel > 0 ? fType : 0;
    if (fluidType[idx] === nextType && fluidLevel[idx] === clampedLevel) return false;
    fluidType[idx] = nextType;
    fluidLevel[idx] = clampedLevel;
    const key = `${tx},${ty}`;
    changedMap.set(key, { tx, ty, fluidType: nextType, fluidLevel: clampedLevel });
    return true;
  };

  let steps = 0;
  const batchKeys = Array.from(frontier);
  for (const key of batchKeys) {
    if (steps >= budget) break;
    frontier.delete(key);
    steps += 1;

    const [txStr, tyStr] = key.split(',');
    const tx = Number(txStr);
    const ty = Number(tyStr);
    if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || tx >= w || ty < 0 || ty >= h) {
      continue;
    }

    const idx = ty * w + tx;
    const fgId = world.fg[idx];

    if (
      fgId === ITEM_IDS.WATER_SOURCE ||
      fgId === ITEM_IDS.ACID_SOURCE ||
      fgId === ITEM_IDS.OCEAN_WATER ||
      fgId === ITEM_IDS.DARKDEPTH_WATER
    ) {
      const srcType =
        fgId === ITEM_IDS.ACID_SOURCE
          ? 2
          : fgId === ITEM_IDS.OCEAN_WATER
            ? 3
            : fgId === ITEM_IDS.DARKDEPTH_WATER
              ? 4
              : 1;
      setFluidCell(tx, ty, srcType, 4);
      continue;
    }

    // Clear trapped liquid if a solid block occupies the cell
    if (isForegroundSolid(fgId)) {
      if (fluidLevel[idx] > 0) {
        setFluidCell(tx, ty, 0, 0);
      }
      continue;
    }

    // Any pre-generated water/acid cell stays at full tile volume (4) in its own tile
    if (fluidType[idx] > 0 && fluidLevel[idx] > 0) {
      if (fluidLevel[idx] !== 4) {
        setFluidCell(tx, ty, fluidType[idx], 4);
      }
      continue;
    }
  }

  return Array.from(changedMap.values());
}


import { CATALOG, getItemDef, ITEM_IDS } from './catalog.ts';
import {
  getEntrancePortalAt,
  getMarketStandAt,
  getPixobyteDigichangeAt,
  getPlantGrowthState,
  getRiftTerminalAt,
  isDoorBlock,
  tileIndexIn,
} from './rules.ts';
import type { WorldState } from './worldGen.ts';
import { getProviderStatus, isHomeworldV2, isWaterReservoirAt } from './homeworld.ts';

export interface SmartContextAction {
  tx: number;
  ty: number;
  label: string;
  verb: string;
  tone: 'cyan' | 'emerald' | 'gold';
  actionKind: 'inspect' | 'door' | 'portal' | 'harvest' | 'wrench';
}

export interface InteractiveTileContext {
  world: WorldState;
  tx: number;
  ty: number;
  key: string;
  fgId: number;
  bgId: number;
  selectedItemId: number;
  stand: ReturnType<typeof getMarketStandAt>;
  riftTerminal: ReturnType<typeof getRiftTerminalAt>;
  digichange: ReturnType<typeof getPixobyteDigichangeAt>;
}

export interface InteractiveTileBehavior {
  id: string;
  matches: (ctx: InteractiveTileContext) => boolean;
  /** Whether clicking/wrenching this tile opens its inspect/interaction panel regardless of lock edits. */
  isSpecialBlock?: boolean;
  /** Whether joystick break-ray pass 1 should stop at this tile even when protected. */
  blocksBreakRay?: boolean;
  /** Whether tapping with hand/non-admin break tool prioritizes interaction over breaking. */
  smartInteractOnTap?: (ctx: InteractiveTileContext) => boolean;
  /** Whether a blocked break tap still opens inspect panel. */
  inspectOnBlockedBreak?: boolean;
  /** Smart context action badge when near this tile. */
  getSmartContext?: (ctx: InteractiveTileContext) => SmartContextAction | null;
}

export const INTERACTIVE_TILE_REGISTRY: readonly InteractiveTileBehavior[] = [
  {
    id: 'world_core',
    matches: (ctx) => ctx.fgId === ITEM_IDS.WORLD_CORE,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: () => true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ world, tx, ty }) => ({
      tx,
      ty,
      label: isHomeworldV2(world) ? 'Homeworld Core' : 'WorldCore',
      verb: isHomeworldV2(world) ? 'Manage' : 'Inspect',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'water_reservoir',
    matches: (ctx) => isWaterReservoirAt(ctx.world, ctx.tx, ctx.ty),
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: () => true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Water Reservoir',
      verb: 'Inspect',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'stone_furnace',
    matches: (ctx) =>
      ctx.fgId === ITEM_IDS.STONE_FURNACE || ctx.bgId === ITEM_IDS.STONE_FURNACE,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: () => true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Stone Furnace',
      verb: 'Smelt',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'ore_crusher',
    matches: (ctx) => ctx.fgId === ITEM_IDS.ORE_CRUSHER,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: ({ world, key }) => {
      const rec = world.oreCrushers?.[key];
      return Boolean(rec?.recipeId || (rec?.readyOutputItemId ?? 0) > 0);
    },
    inspectOnBlockedBreak: true,
    getSmartContext: ({ world, key, tx, ty }) => {
      const crusher = world.oreCrushers?.[key];
      const isReady = (crusher?.readyOutputItemId ?? 0) > 0;
      const isCrushing = Boolean(crusher?.recipeId);
      return {
        tx,
        ty,
        label: 'Ore Crusher',
        verb: isReady ? 'Collect' : isCrushing ? 'Inspect' : 'Crush',
        tone: isReady ? 'emerald' : 'cyan',
        actionKind: 'inspect',
      };
    },
  },
  {
    id: 'landlord_npc',
    matches: (ctx) => ctx.fgId === ITEM_IDS.LANDLORD_NPC,
    isSpecialBlock: true,
    blocksBreakRay: true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Realm Steward',
      verb: 'Talk',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'greens_vendor_npc',
    matches: (ctx) => ctx.fgId === ITEM_IDS.GREENS_VENDOR_NPC,
    isSpecialBlock: true,
    blocksBreakRay: true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Greens Trader',
      verb: 'Trade',
      tone: 'emerald',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'rift_terminal',
    matches: (ctx) =>
      Boolean(ctx.riftTerminal) || ctx.fgId === ITEM_IDS.RIFT_TERMINAL_NPC,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: ({ riftTerminal }) => Boolean(riftTerminal),
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Rift Gate Terminal',
      verb: 'Access',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'pixobyte_digichange',
    matches: (ctx) =>
      Boolean(ctx.digichange) ||
      ctx.fgId === ITEM_IDS.PIXOBYTE_DIGICHANGE ||
      ctx.bgId === ITEM_IDS.PIXOBYTE_DIGICHANGE,
    isSpecialBlock: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Pixobyte Digichange',
      verb: 'Open',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'vending_machine',
    matches: (ctx) => ctx.fgId === ITEM_IDS.VENDING_MACHINE,
    isSpecialBlock: true,
    blocksBreakRay: true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Vending Machine',
      verb: 'Browse',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'atm_machine',
    matches: (ctx) => ctx.fgId === ITEM_IDS.ATM_MACHINE,
    isSpecialBlock: true,
    blocksBreakRay: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Gem ATM',
      verb: 'Use',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'scenic_modulator',
    matches: (ctx) => ctx.fgId === ITEM_IDS.SCENIC_MODULATOR,
    isSpecialBlock: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Scenic Modulator',
      verb: 'Shift',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'display_block',
    matches: (ctx) => ctx.fgId === ITEM_IDS.DISPLAY_BLOCK,
    isSpecialBlock: true,
    smartInteractOnTap: ({ world, key }) => Boolean(world.displayBlocks?.[key]?.item),
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Display Block',
      verb: 'Inspect',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'vaultbox',
    matches: (ctx) => ctx.fgId === ITEM_IDS.VAULTBOX || ctx.bgId === ITEM_IDS.VAULTBOX,
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: ({ fgId, bgId }) =>
      fgId === ITEM_IDS.AIR && bgId === ITEM_IDS.VAULTBOX,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'WorldCore Vaultbox',
      verb: 'Open',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'fish_archive',
    matches: (ctx) => ctx.bgId === ITEM_IDS.FISH_ARCHIVE,
    isSpecialBlock: true,
    smartInteractOnTap: ({ fgId, bgId }) =>
      fgId === ITEM_IDS.AIR && bgId === ITEM_IDS.FISH_ARCHIVE,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ fgId, bgId, tx, ty }) =>
      fgId === ITEM_IDS.AIR && bgId === ITEM_IDS.FISH_ARCHIVE
        ? {
            tx,
            ty,
            label: 'Fish Archive',
            verb: 'Open',
            tone: 'cyan',
            actionKind: 'inspect',
          }
        : null,
  },
  {
    id: 'guestbook',
    matches: (ctx) => ctx.bgId === ITEM_IDS.GUESTBOOK,
    isSpecialBlock: true,
    inspectOnBlockedBreak: true,
    getSmartContext: ({ fgId, bgId, tx, ty }) =>
      fgId === ITEM_IDS.AIR && bgId === ITEM_IDS.GUESTBOOK
        ? {
            tx,
            ty,
            label: 'Guestbook',
            verb: 'Sign',
            tone: 'emerald',
            actionKind: 'inspect',
          }
        : null,
  },
  {
    id: 'mannequin',
    matches: (ctx) => ctx.fgId === ITEM_IDS.MANNEQUIN || ctx.bgId === ITEM_IDS.MANNEQUIN,
    isSpecialBlock: true,
    smartInteractOnTap: ({ world, key }) =>
      Object.values(world.mannequinBlocks?.[key]?.slots ?? {}).some((s) =>
        Boolean(s && s.qty > 0)
      ),
    inspectOnBlockedBreak: true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Mannequin',
      verb: 'Dress',
      tone: 'cyan',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'market_stand',
    matches: (ctx) => Boolean(ctx.stand),
    isSpecialBlock: true,
    blocksBreakRay: true,
    smartInteractOnTap: () => true,
    getSmartContext: ({ tx, ty }) => ({
      tx,
      ty,
      label: 'Market Stand',
      verb: 'Trade',
      tone: 'gold',
      actionKind: 'inspect',
    }),
  },
  {
    id: 'matteragen_engine',
    matches: (ctx) =>
      ctx.fgId >= ITEM_IDS.MATTERAGEN_BOTANICAL && ctx.fgId <= ITEM_IDS.MATTERAGEN_COSMIC,
    isSpecialBlock: true,
    blocksBreakRay: true,
    getSmartContext: ({ world, key, fgId, tx, ty }) => {
      const eng = world.matteragenEngines?.[key];
      const status = getProviderStatus(eng);
      return {
        tx,
        ty,
        label: getItemDef(fgId)?.name ?? 'Matteragen',
        verb: status === 'ready' ? 'Collect' : 'Manage',
        tone: status === 'ready' ? 'emerald' : 'cyan',
        actionKind: status === 'ready' ? 'harvest' : 'inspect',
      };
    },
  },
] as const;

export function buildTileRegistryContext(
  world: WorldState,
  tx: number,
  ty: number,
  selectedItemId: number = ITEM_IDS.FIST
): InteractiveTileContext {
  const idx = tileIndexIn(world, tx, ty);
  return {
    world,
    tx,
    ty,
    key: `${tx},${ty}`,
    fgId: world.fg[idx] ?? ITEM_IDS.AIR,
    bgId: world.bg[idx] ?? ITEM_IDS.AIR,
    selectedItemId,
    stand: getMarketStandAt(world, tx, ty),
    riftTerminal: getRiftTerminalAt(world, tx, ty),
    digichange: getPixobyteDigichangeAt(world, tx, ty),
  };
}

export function isRegistrySpecialBlock(ctx: InteractiveTileContext): boolean {
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) => entry.isSpecialBlock && entry.matches(ctx)
  );
}

export function blocksJoystickBreakRay(ctx: InteractiveTileContext): boolean {
  if (
    CATALOG[ctx.fgId]?.collision === 'solid' ||
    Boolean(CATALOG[ctx.fgId]?.key.includes('sign')) ||
    ctx.fgId === ITEM_IDS.SEED_POT
  ) {
    return true;
  }
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) => entry.blocksBreakRay && entry.matches(ctx)
  );
}

export function shouldSmartInteractOnTap(ctx: InteractiveTileContext): boolean {
  const hasDoor = isDoorBlock(ctx.fgId) || isDoorBlock(ctx.bgId);
  if (
    Boolean(getEntrancePortalAt(ctx.world, ctx.tx, ctx.ty)) &&
    ctx.world.name !== 'NEXUS' &&
    ctx.selectedItemId === ITEM_IDS.FIST
  ) {
    return true;
  }
  if (
    hasDoor &&
    (ctx.world.name === 'NEXUS' ||
      (Boolean(ctx.world.doorLinks?.[ctx.key]) && ctx.selectedItemId === ITEM_IDS.FIST))
  ) {
    return true;
  }
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) =>
      Boolean(entry.smartInteractOnTap) &&
      entry.matches(ctx) &&
      Boolean(entry.smartInteractOnTap?.(ctx))
  );
}

export function shouldInspectOnBlockedBreak(ctx: InteractiveTileContext): boolean {
  return INTERACTIVE_TILE_REGISTRY.some(
    (entry) => entry.inspectOnBlockedBreak && entry.matches(ctx)
  );
}

export function detectRegistrySmartContext(
  ctx: InteractiveTileContext,
  nowMs = Date.now()
): SmartContextAction | null {
  const plant = ctx.world.plants[ctx.key];
  if (plant && getPlantGrowthState(plant, nowMs).stage === 'mature') {
    const seedName = getItemDef(plant.seedId)?.name?.replace(/\s*Seed$/i, '') ?? 'Crop';
    return {
      tx: ctx.tx,
      ty: ctx.ty,
      label: seedName,
      verb: 'Harvest',
      tone: 'emerald',
      actionKind: 'harvest',
    };
  }

  const portal = getEntrancePortalAt(ctx.world, ctx.tx, ctx.ty);
  if (portal && ctx.world.name !== 'NEXUS') {
    return {
      tx: portal.anchorX,
      ty: portal.topY + 1,
      label: 'Entrance Portal',
      verb: 'Leave World',
      tone: 'cyan',
      actionKind: 'portal',
    };
  }

  if (isDoorBlock(ctx.fgId) || isDoorBlock(ctx.bgId)) {
    if (ctx.world.name === 'NEXUS') {
      return {
        tx: ctx.tx,
        ty: ctx.ty,
        label: 'Realm Portal',
        verb: 'Enter',
        tone: 'cyan',
        actionKind: 'door',
      };
    }
    const link = ctx.world.doorLinks?.[ctx.key];
    if (link) {
      return {
        tx: ctx.tx,
        ty: ctx.ty,
        label: link.label || 'Linked Door',
        verb: 'Warp',
        tone: 'cyan',
        actionKind: 'door',
      };
    }
  }

  for (const entry of INTERACTIVE_TILE_REGISTRY) {
    if (entry.getSmartContext && entry.matches(ctx)) {
      const action = entry.getSmartContext(ctx);
      if (action) return action;
    }
  }

  return null;
}

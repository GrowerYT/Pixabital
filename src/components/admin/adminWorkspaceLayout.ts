import type { DeviceOrientation } from '../../game/orientation.ts';
import { ADMIN_WORKSPACE_TABS, type AdminWorkspaceTab } from './adminDirectory.ts';

export type AdminNavGroupId = 'world_items' | 'players_live' | 'systems';

export interface AdminNavGroup {
  id: AdminNavGroupId;
  label: string;
  tabs: ReadonlyArray<AdminWorkspaceTab>;
}

export const ADMIN_LANDSCAPE_NAV_GROUPS: ReadonlyArray<AdminNavGroup> = [
  {
    id: 'world_items',
    label: 'World & Items',
    tabs: ['catalog', 'worlds', 'textures'],
  },
  {
    id: 'players_live',
    label: 'Players & Live',
    tabs: ['values', 'entities'],
  },
  {
    id: 'systems',
    label: 'Systems',
    tabs: ['fishing', 'datasets'],
  },
];

export interface AdminSectionMeta {
  id: AdminWorkspaceTab;
  title: string;
  shortLabel: string;
  subtitle: string;
  landscapeOverlayClass: string;
  portraitOverlayClass: string;
}

export const ADMIN_SECTION_META: Record<AdminWorkspaceTab, AdminSectionMeta> = {
  catalog: {
    id: 'catalog',
    title: 'Items & Spawner',
    shortLabel: 'Items',
    subtitle: 'Browse, spawn, multi-select, and tune item properties',
    landscapeOverlayClass: 'w-full max-w-[min(1140px,96vw)] h-[min(88dvh,760px)]',
    portraitOverlayClass: 'w-full max-w-[540px] h-[min(88dvh,780px)]',
  },
  values: {
    id: 'values',
    title: 'Player Values',
    shortLabel: 'Values',
    subtitle: 'Adjust currencies, XP, levels, and mastery tracks',
    landscapeOverlayClass: 'w-full max-w-[min(920px,95vw)] h-[min(82dvh,650px)]',
    portraitOverlayClass: 'w-full max-w-[520px] h-[min(80dvh,660px)]',
  },
  entities: {
    id: 'entities',
    title: 'Users Tools',
    shortLabel: 'Users',
    subtitle: 'Inspect accounts, roles, inventories, and live players',
    landscapeOverlayClass: 'w-full max-w-[min(1080px,96vw)] h-[min(86dvh,740px)]',
    portraitOverlayClass: 'w-full max-w-[540px] h-[min(88dvh,780px)]',
  },
  worlds: {
    id: 'worlds',
    title: 'Worlds Directory',
    shortLabel: 'Worlds',
    subtitle: 'Warp across realms, rebuild Nexus, or toggle SysEdit',
    landscapeOverlayClass: 'w-full max-w-[min(980px,95vw)] h-[min(84dvh,700px)]',
    portraitOverlayClass: 'w-full max-w-[520px] h-[min(80dvh,660px)]',
  },
  textures: {
    id: 'textures',
    title: 'Texture Studio',
    shortLabel: 'Textures',
    subtitle: 'Paint and override pixel-art tile textures live',
    landscapeOverlayClass: 'w-full max-w-[min(1160px,96vw)] h-[min(88dvh,760px)]',
    portraitOverlayClass: 'w-full max-w-[540px] h-[min(88dvh,780px)]',
  },
  fishing: {
    id: 'fishing',
    title: 'Fishing Tools',
    shortLabel: 'Fishing',
    subtitle: 'Tune catch tables, spawn rods, and set handling tiers',
    landscapeOverlayClass: 'w-full max-w-[min(1040px,95vw)] h-[min(84dvh,720px)]',
    portraitOverlayClass: 'w-full max-w-[540px] h-[min(86dvh,740px)]',
  },
  datasets: {
    id: 'datasets',
    title: 'System Datasets',
    shortLabel: 'Datasets',
    subtitle: 'Edit XP curves, economy rates, and global tuning tables',
    landscapeOverlayClass: 'w-full max-w-[min(1080px,95vw)] h-[min(86dvh,740px)]',
    portraitOverlayClass: 'w-full max-w-[540px] h-[min(86dvh,760px)]',
  },
};

export interface AdminOverlayLayout {
  mode: 'landscape-studio' | 'portrait-sheet';
  frameClass: string;
  meta: AdminSectionMeta;
}

export function getAdminOverlayLayout(
  tab: AdminWorkspaceTab,
  orientation: DeviceOrientation
): AdminOverlayLayout {
  const meta = ADMIN_SECTION_META[tab] ?? ADMIN_SECTION_META.catalog;
  if (orientation === 'portrait') {
    return {
      mode: 'portrait-sheet',
      frameClass: meta.portraitOverlayClass,
      meta,
    };
  }
  return {
    mode: 'landscape-studio',
    frameClass: meta.landscapeOverlayClass,
    meta,
  };
}

export function getAdjacentAdminTab(
  current: AdminWorkspaceTab,
  delta: -1 | 1
): AdminWorkspaceTab {
  const idx = ADMIN_WORKSPACE_TABS.indexOf(current);
  const safeIdx = idx >= 0 ? idx : 0;
  const nextIdx =
    (safeIdx + delta + ADMIN_WORKSPACE_TABS.length) % ADMIN_WORKSPACE_TABS.length;
  return ADMIN_WORKSPACE_TABS[nextIdx];
}

export type CenteredModalSize = 'compact' | 'standard' | 'wide';

export interface AdminInternalLayoutDescriptor {
  mode: 'landscape-master-detail' | 'portrait-drilldown';
  useMasterDetailSplit: boolean;
  isShortLandscape: boolean;
  isNarrowPortrait: boolean;
  catalogGridCols: number;
  catalogGridClass: string;
  centeredModalClasses: Record<CenteredModalSize, string>;
  sheetMaxHeightClass: string;
}

/**
 * Pure, viewport-constrained resolver for Admin internal section layouts,
 * adaptive grid density, centered modal profiles, and Portrait drill-down sheets.
 */
export function resolveAdminInternalLayout(
  orientation: DeviceOrientation,
  viewportWidth: number,
  viewportHeight: number
): AdminInternalLayoutDescriptor {
  const w = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;
  const h = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 720;

  if (orientation === 'portrait') {
    const isNarrowPortrait = w < 390;
    const catalogGridCols = isNarrowPortrait ? 3 : 4;
    return {
      mode: 'portrait-drilldown',
      useMasterDetailSplit: false,
      isShortLandscape: false,
      isNarrowPortrait,
      catalogGridCols,
      catalogGridClass: isNarrowPortrait ? 'grid-cols-3 gap-1.5' : 'grid-cols-4 gap-2',
      centeredModalClasses: {
        compact: 'w-[min(94vw,420px)] max-h-[min(86dvh,640px)]',
        standard: 'w-[min(95vw,480px)] max-h-[min(88dvh,720px)]',
        wide: 'w-[min(96vw,520px)] max-h-[min(90dvh,760px)]',
      },
      sheetMaxHeightClass: h < 660 ? 'max-h-[82%]' : 'max-h-[76%]',
    };
  }

  const isShortLandscape = h < 520;
  const useMasterDetailSplit = w >= 720;
  const catalogGridCols = !useMasterDetailSplit
    ? 4
    : w >= 1220
      ? 6
      : w >= 980
        ? 5
        : 4;
  const catalogGridClass =
    catalogGridCols === 6
      ? 'grid-cols-6 gap-1.5'
      : catalogGridCols === 5
        ? 'grid-cols-5 gap-1.5'
        : 'grid-cols-4 gap-1.5';

  return {
    mode: useMasterDetailSplit ? 'landscape-master-detail' : 'portrait-drilldown',
    useMasterDetailSplit,
    isShortLandscape,
    isNarrowPortrait: false,
    catalogGridCols,
    catalogGridClass,
    centeredModalClasses: {
      compact: isShortLandscape
        ? 'w-[min(92vw,540px)] max-h-[min(92dvh,460px)]'
        : 'w-[min(92vw,560px)] max-h-[min(86dvh,600px)]',
      standard: isShortLandscape
        ? 'w-[min(94vw,760px)] max-h-[min(92dvh,500px)]'
        : 'w-[min(92vw,820px)] max-h-[min(88dvh,720px)]',
      wide: isShortLandscape
        ? 'w-[min(95vw,920px)] max-h-[min(92dvh,520px)]'
        : 'w-[min(94vw,980px)] max-h-[min(88dvh,760px)]',
    },
    sheetMaxHeightClass: isShortLandscape ? 'max-h-[86%]' : 'max-h-[78%]',
  };
}

export interface PlayerInventoryLayoutDescriptor {
  shellMode: 'landscape-centered' | 'portrait-sheet';
  useSideBySideBackpack: boolean;
  useSideBySideWardrobe: boolean;
  isShortLandscape: boolean;
  isNarrowPortrait: boolean;
  backpackCols: number;
  backpackGridClass: string;
  wardrobeCols: number;
  wardrobeGridClass: string;
  shellFrameClass: string;
}

/**
 * Pure, viewport-constrained layout resolver for the player-facing Inventory
 * and all of its child components (Backpack Grid, Inspection Deck, Hotbar Dock,
 * Wardrobe Worn Set, and Gear Vault).
 */
export function resolvePlayerInventoryLayout(
  orientation: DeviceOrientation,
  viewportWidth: number,
  viewportHeight: number
): PlayerInventoryLayoutDescriptor {
  const w = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;
  const h = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 720;

  if (orientation === 'portrait') {
    const isNarrowPortrait = w < 395;
    const backpackCols = isNarrowPortrait ? 4 : 5;
    const wardrobeCols = isNarrowPortrait ? 3 : 4;
    return {
      shellMode: 'portrait-sheet',
      useSideBySideBackpack: false,
      useSideBySideWardrobe: false,
      isShortLandscape: false,
      isNarrowPortrait,
      backpackCols,
      backpackGridClass: isNarrowPortrait ? 'grid-cols-4 gap-1.5' : 'grid-cols-5 gap-1.5',
      wardrobeCols,
      wardrobeGridClass: isNarrowPortrait ? 'grid-cols-3 gap-1.5' : 'grid-cols-4 gap-1.5',
      shellFrameClass: 'w-full max-w-[30rem] h-[min(88dvh,45rem)]',
    };
  }

  const isShortLandscape = h < 500;
  const useSideBySideBackpack = w >= 720;
  const useSideBySideWardrobe = w >= 920 && h >= 440;
  const backpackCols = !useSideBySideBackpack ? 5 : w >= 1040 ? 6 : 5;
  const wardrobeCols = useSideBySideWardrobe ? 4 : w >= 820 ? 5 : 4;

  return {
    shellMode: 'landscape-centered',
    useSideBySideBackpack,
    useSideBySideWardrobe,
    isShortLandscape,
    isNarrowPortrait: false,
    backpackCols,
    backpackGridClass: backpackCols === 6 ? 'grid-cols-6 gap-1.5' : 'grid-cols-5 gap-1.5',
    wardrobeCols,
    wardrobeGridClass: wardrobeCols === 5 ? 'grid-cols-5 gap-1.5' : 'grid-cols-4 gap-1.5',
    shellFrameClass: useSideBySideWardrobe
      ? 'w-[min(96vw,60rem)] h-[min(88dvh,35rem)]'
      : 'w-[min(96vw,54rem)] h-[min(88dvh,33rem)]',
  };
}

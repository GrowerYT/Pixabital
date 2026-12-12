import React, { useState, useMemo, useEffect } from 'react';
import {
  CATALOG,
  type DropEntry,
  type ItemDefinition,
  type ItemRarity,
} from '../game/catalog.ts';
import { getAllCatalogItemsSorted } from '../game/catalogIndex.ts';
import {
  cloneGameConfig,
  getEffectiveItemDef,
  type GameConfig,
  type ItemConfigOverride,
} from '../game/config.ts';
import { getItemIconUrl, type EquippedWearables } from '../game/pixelArt.ts';
import type { RodHandlingQualityLevel } from '../game/fishing.ts';
import { useViewportOrientation, type DeviceOrientation } from '../game/orientation.ts';
import { AdminWorldsBrowser } from './AdminWorldsBrowser.tsx';
import { AdminDatasetPanel } from './AdminDatasetPanel.tsx';
import type { WorldEntitiesSnapshot } from './AdminEntityPanel.tsx';
import { AdminTextureStudio } from './AdminTextureStudio.tsx';
import { AdminFishingPanel } from './AdminFishingPanel.tsx';
import { AdminItemSpawnerDock } from './admin/AdminItemSpawnerDock.tsx';
import { AdminPlayerValuesPanel } from './admin/AdminPlayerValuesPanel.tsx';
import { AdminUsersToolsPanel } from './admin/AdminUsersToolsPanel.tsx';
import {
  ADMIN_AUDIT_FILTERS,
  ADMIN_DIRECTORY_CATEGORIES,
  canSpawnAndEquip,
  getSmartDefaultSpawnQty,
  loadLastAdminTab,
  matchesAdminAuditFilter,
  matchesAdminDirectoryCategory,
  saveLastAdminTab,
  type AdminAuditFilter,
  type AdminDirectoryCategory,
  type AdminWorkspaceTab,
} from './admin/adminDirectory.ts';
import {
  ADMIN_LANDSCAPE_NAV_GROUPS,
  getAdjacentAdminTab,
  getAdminOverlayLayout,
  resolveAdminInternalLayout,
} from './admin/adminWorkspaceLayout.ts';
import {
  AdminCenteredOverlayModal,
  AdminDrilldownSheet,
  useViewportMetrics,
} from './admin/AdminOverlayPrimitives.tsx';
import { RedGemIcon } from './RedGemIcon.tsx';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { isOpeningFrameTickLocked, openingFrameTick } from '../game/openingFrameTick.ts';
import type { InventorySlot, UserRole, WorldSummary } from '../game/network.ts';
import {
  Shield,
  Search,
  Check,
  X,
  Sliders,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Undo2,
  Wand2,
  Globe,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Layers,
  Users,
  Paintbrush,
  Fish,
  Coins,
  PackagePlus,
  Sparkles,
  Sprout,
} from 'lucide-react';

export interface AdminActionPayload {
  action:
    | 'grant_item'
    | 'grant_items_batch'
    | 'modify_player_values'
    | 'grant_gems'
    | 'clear_inventory'
    | 'delete_inventory_slot'
    | 'set_rod_quality'
    | 'set_player_role'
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
  valueMode?: 'add' | 'set';
  gems?: number;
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

export interface AdminPanelProps {
  gameConfig: GameConfig;
  onSaveConfig: (cfg: GameConfig) => void;
  onAdminAction?: (opts: AdminActionPayload) => void;
  inWorld?: boolean;
  worldName?: string;
  coords?: { tx: number; ty: number };
  playerId?: string;
  playerName?: string;
  gems?: number;
  alterbits?: number;
  pixobytes?: number;
  level?: number;
  xp?: number;
  cropMasteryLevel?: number;
  cropMasteryXp?: number;
  farmablockMasteryLevel?: number;
  farmablockMasteryXp?: number;
  inventory?: InventorySlot[];
  equipped?: EquippedWearables;
  adminWorldEdit?: boolean;
  adminBrushItemId?: number | null;
  onToggleAdminWorldEdit?: (enabled: boolean, brushItemId?: number | null) => void;
  worlds?: WorldSummary[];
  onRefreshWorlds?: () => void;
  onWarpWorld?: (worldName: string) => void;
  entitiesSnapshot?: WorldEntitiesSnapshot | null;
  onRefreshEntities?: () => void;
  onTeleportEntity?: (opts: {
    entityKind: 'player' | 'npc';
    entityId: string;
    targetTx?: number;
    targetTy?: number;
    summon?: boolean;
  }) => void;
  orientation?: DeviceOrientation;
  initialView?: 'selection' | AdminWorkspaceTab;
  onClose: () => void;
}

interface UndoSnapshotEntry {
  itemId: number;
  hadOverride: boolean;
  previousOverride?: ItemConfigOverride;
}

const NAV_ITEMS: ReadonlyArray<{
  id: AdminWorkspaceTab;
  label: string;
  shortLabel: string;
  testId: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: 'catalog',
    label: 'Items & Spawner',
    shortLabel: 'Items',
    testId: 'admin-select-catalogue-btn',
    icon: Layers,
  },
  {
    id: 'values',
    label: 'Player Values',
    shortLabel: 'Values',
    testId: 'admin-select-values-btn',
    icon: Coins,
  },
  {
    id: 'entities',
    label: 'Users Tools',
    shortLabel: 'Users',
    testId: 'admin-select-entities-btn',
    icon: Users,
  },
  {
    id: 'worlds',
    label: 'Worlds',
    shortLabel: 'Worlds',
    testId: 'admin-select-worlds-btn',
    icon: Globe,
  },
  {
    id: 'textures',
    label: 'Textures',
    shortLabel: 'Textures',
    testId: 'admin-select-textures-btn',
    icon: Paintbrush,
  },
  {
    id: 'fishing',
    label: 'Fishing',
    shortLabel: 'Fishing',
    testId: 'admin-select-fishing-btn',
    icon: Fish,
  },
  {
    id: 'datasets',
    label: 'Datasets',
    shortLabel: 'Datasets',
    testId: 'admin-select-datasets-btn',
    icon: Sliders,
  },
];

const EMPTY_ADMIN_INVENTORY: InventorySlot[] = [];
const EMPTY_ADMIN_WORLDS: WorldSummary[] = [];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  gameConfig,
  onSaveConfig,
  onAdminAction,
  inWorld = false,
  worldName,
  coords,
  playerId,
  playerName = 'Admin',
  gems = 0,
  alterbits = 0,
  pixobytes = 0,
  level = 1,
  xp = 0,
  cropMasteryLevel = 1,
  cropMasteryXp = 0,
  farmablockMasteryLevel = 1,
  farmablockMasteryXp = 0,
  inventory = EMPTY_ADMIN_INVENTORY,
  equipped,
  adminWorldEdit = false,
  adminBrushItemId = null,
  onToggleAdminWorldEdit,
  worlds = EMPTY_ADMIN_WORLDS,
  onRefreshWorlds,
  onWarpWorld,
  entitiesSnapshot = null,
  onRefreshEntities,
  onTeleportEntity,
  orientation: propOrientation,
  initialView,
  onClose,
}) => {
  const trackedOrientation = useViewportOrientation();
  const activeOrientation: DeviceOrientation = propOrientation ?? trackedOrientation;
  const isPortrait = activeOrientation === 'portrait';
  const { width: viewportWidth, height: viewportHeight } = useViewportMetrics();
  const internalLayout = resolveAdminInternalLayout(
    activeOrientation,
    viewportWidth,
    viewportHeight
  );
  const [spawnerSheetOpen, setSpawnerSheetOpen] = useState(false);

  useEffect(() => {
    if (internalLayout.useMasterDetailSplit) {
      setSpawnerSheetOpen((cur) => (cur ? false : cur));
    }
  }, [internalLayout.useMasterDetailSplit]);

  const [adminView, setAdminView] = useState<AdminWorkspaceTab>(() => {
    if (initialView && initialView !== 'selection') {
      return initialView;
    }
    return loadLastAdminTab();
  });
  const [textureStudioItemId, setTextureStudioItemId] = useState<number | null>(null);

  const switchAdminView = (nextView: AdminWorkspaceTab) => {
    if (isOpeningFrameTickLocked()) return;
    openingFrameTick();
    setAdminView(nextView);
    saveLastAdminTab(nextView);
    if (nextView === 'values' || nextView === 'entities' || nextView === 'catalog') {
      onRefreshEntities?.();
    } else if (nextView === 'worlds') {
      onRefreshWorlds?.();
    }
  };

  // Sync entities/worlds on initial open for whichever persisted tab is active
  useEffect(() => {
    if (adminView === 'values' || adminView === 'entities' || adminView === 'catalog') {
      onRefreshEntities?.();
    } else if (adminView === 'worlds') {
      onRefreshWorlds?.();
    }
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<AdminDirectoryCategory>('all');
  const [auditFilter, setAuditFilter] = useState<AdminAuditFilter>('all');

  // Quick-Spawner Dock selection & quantity state
  const [selectedSpawnItemId, setSelectedSpawnItemId] = useState<number | null>(null);
  const [spawnQty, setSpawnQty] = useState<number>(50);
  const [spawnTargetPlayerId, setSpawnTargetPlayerId] = useState<string>('');
  const [inspectorGrantQty, setInspectorGrantQty] = useState<number>(50);

  // Persistent Multi-Select state
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchConfirmPending, setBatchConfirmPending] = useState(false);

  // Batch Editor fields + Per-field Apply checkboxes
  const [applyHardness, setApplyHardness] = useState(false);
  const [batchHardness, setBatchHardness] = useState<number>(3);

  const [applyRarity, setApplyRarity] = useState(false);
  const [batchRarity, setBatchRarity] = useState<ItemRarity>('common');

  const [applyXp, setApplyXp] = useState(false);
  const [batchXp, setBatchXp] = useState<number>(1);

  const [applyGems, setApplyGems] = useState(false);
  const [batchGems, setBatchGems] = useState<number>(0);

  const [applyDrops, setApplyDrops] = useState(false);
  const [batchSelfDropMode, setBatchSelfDropMode] = useState(true);
  const [batchSelfDropChance, setBatchSelfDropChance] = useState<number>(0.125);
  const [batchSelfDropQty, setBatchSelfDropQty] = useState<number>(1);
  const [batchExtraDrops, setBatchExtraDrops] = useState<DropEntry[]>([]);
  const [batchDropSearch, setBatchDropSearch] = useState('');

  // 1-Step Per-Item Snapshot Undo
  const [lastBatchSnapshot, setLastBatchSnapshot] = useState<UndoSnapshotEntry[] | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  // Single-item inspector state
  const [inspectedItemId, setInspectedItemId] = useState<number | null>(null);
  const [editHardness, setEditHardness] = useState<number>(3);
  const [editRarity, setEditRarity] = useState<ItemRarity>('common');
  const [editXp, setEditXp] = useState<number>(1);
  const [editGems, setEditGems] = useState<number>(0);
  const [editGrowthTimeSec, setEditGrowthTimeSec] = useState<number>(30);
  const [editDrops, setEditDrops] = useState<DropEntry[]>([]);
  const [extraDropSearch, setExtraDropSearch] = useState('');

  const showToast = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const onlinePlayers = useMemo(
    () => (entitiesSnapshot?.entities ?? []).filter((e) => e.kind === 'player'),
    [entitiesSnapshot]
  );

  const allItems = useMemo(() => {
    return getAllCatalogItemsSorted().map((item) => getEffectiveItemDef(item.id, gameConfig) ?? item);
  }, [gameConfig]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (q && !item.name.toLowerCase().includes(q) && !String(item.id).includes(q)) {
        return false;
      }
      if (!matchesAdminDirectoryCategory(item, categoryFilter)) {
        return false;
      }
      if (!matchesAdminAuditFilter(item, auditFilter, gameConfig)) {
        return false;
      }
      return true;
    });
  }, [allItems, searchQuery, categoryFilter, auditFilter, gameConfig]);

  const selectedSpawnItem = useMemo(() => {
    if (selectedSpawnItemId === null) return null;
    return getEffectiveItemDef(selectedSpawnItemId, gameConfig) ?? CATALOG[selectedSpawnItemId] ?? null;
  }, [selectedSpawnItemId, gameConfig]);

  const inspectedItem = useMemo(() => {
    if (inspectedItemId === null) return null;
    return getEffectiveItemDef(inspectedItemId, gameConfig) ?? CATALOG[inspectedItemId] ?? null;
  }, [inspectedItemId, gameConfig]);

  const openInspector = (item: ItemDefinition) => {
    setInspectedItemId(item.id);
    setInspectorGrantQty(getSmartDefaultSpawnQty(item));
    setEditHardness(item.hardness ?? 3);
    setEditRarity(item.rarity ?? 'common');
    setEditXp(item.xpValue ?? 1);
    setEditGems(item.gemValue ?? 0);
    setEditGrowthTimeSec(Math.max(5, Math.round((item.growthTimeMs ?? 30000) / 1000)));
    setEditDrops(item.drops ? item.drops.map((d) => ({ ...d })) : []);
    setExtraDropSearch('');
  };

  const handleSpawnSingleItem = (
    item: ItemDefinition,
    qty: number,
    equipAfterGrant: boolean
  ) => {
    const clampedQty = Math.max(1, Math.min(999, Math.floor(qty || 1)));
    const targetId = spawnTargetPlayerId || undefined;
    const targetName = targetId
      ? (onlinePlayers.find((p) => p.entityId === targetId)?.name ?? targetId)
      : null;
    onAdminAction?.({
      action: 'grant_item',
      itemId: item.id,
      qty: clampedQty,
      equipAfterGrant,
      targetPlayerId: targetId,
    });
    const suffix = targetName ? ` to ${targetName}` : '';
    showToast(
      equipAfterGrant
        ? `Spawned & equipped ${item.name}${suffix}`
        : `Spawned ${clampedQty}× ${item.name}${suffix}`
    );
  };

  const handleBatchSpawnSelected = () => {
    const ids = Array.from(selectedIds).slice(0, 25);
    if (ids.length === 0) return;
    const items = ids
      .map((id) => {
        const def = getEffectiveItemDef(id, gameConfig) ?? CATALOG[id];
        if (!def) return null;
        return { itemId: id, qty: getSmartDefaultSpawnQty(def) };
      })
      .filter((x): x is { itemId: number; qty: number } => Boolean(x));
    if (items.length === 0) return;
    onAdminAction?.({
      action: 'grant_items_batch',
      items,
      targetPlayerId: spawnTargetPlayerId || undefined,
    });
    showToast(
      `Spawned ${items.length} selected item(s)${
        selectedIds.size > 25 ? ' (capped at 25 per batch)' : ''
      }`
    );
  };

  const handleTileTap = (item: ItemDefinition) => {
    if (multiSelectMode) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(item.id)) {
          next.delete(item.id);
        } else {
          next.add(item.id);
        }
        return next;
      });
    } else {
      setSelectedSpawnItemId(item.id);
      setSpawnQty(getSmartDefaultSpawnQty(item));
      if (!internalLayout.useMasterDetailSplit) {
        setSpawnerSheetOpen(true);
      }
    }
  };

  const handleTileDoubleClick = (item: ItemDefinition) => {
    if (multiSelectMode) return;
    const qty =
      selectedSpawnItemId === item.id ? spawnQty : getSmartDefaultSpawnQty(item);
    setSelectedSpawnItemId(item.id);
    setSpawnQty(qty);
    handleSpawnSingleItem(item, qty, false);
  };

  const handleSaveSingleItem = () => {
    if (!inspectedItem) return;
    const nextCfg = cloneGameConfig(gameConfig);
    const prevOverride = nextCfg.itemOverrides[inspectedItem.id];
    setLastBatchSnapshot([
      {
        itemId: inspectedItem.id,
        hadOverride: Boolean(prevOverride),
        previousOverride: prevOverride ? JSON.parse(JSON.stringify(prevOverride)) : undefined,
      },
    ]);

    const override: ItemConfigOverride = {
      ...(prevOverride ?? {}),
      hardness: Math.max(1, Math.round(Number(editHardness) || 1)),
      rarity: editRarity,
      xpValue: Math.max(0, Math.round(Number(editXp) || 0)),
      gemValue: Math.max(0, Math.round(Number(editGems) || 0)),
      drops: editDrops.map((d) => ({
        itemId: d.itemId,
        chance: Math.max(0, Math.min(1, Number(d.chance) || 0)),
        minQty: Math.max(1, Math.round(Number(d.minQty) || 1)),
        maxQty: Math.max(1, Math.round(Number(d.maxQty) || 1)),
      })),
    };
    if (inspectedItem.category === 'seed') {
      override.growthTimeMs = Math.max(5, Math.round(Number(editGrowthTimeSec) || 5)) * 1000;
    }

    nextCfg.itemOverrides[inspectedItem.id] = override;
    onSaveConfig(nextCfg);
    showToast(`Saved ${inspectedItem.name}`);
    setInspectedItemId(null);
  };

  const handleResetSingleItem = () => {
    if (!inspectedItem) return;
    const nextCfg = cloneGameConfig(gameConfig);
    delete nextCfg.itemOverrides[inspectedItem.id];
    onSaveConfig(nextCfg);
    showToast(`Reset ${inspectedItem.name} to default`);
    setInspectedItemId(null);
  };

  const applyStandardBaselinePreset = () => {
    setApplyHardness(false);
    setApplyRarity(false);
    setApplyXp(true);
    setBatchXp(1);
    setApplyGems(true);
    setBatchGems(0);
    setApplyDrops(true);
    setBatchSelfDropMode(true);
    setBatchSelfDropChance(0.125);
    setBatchSelfDropQty(1);
    setBatchExtraDrops([]);
    setBatchConfirmPending(false);
  };

  const openMultiSetModal = () => {
    if (selectedIds.size === 0) return;
    setBatchConfirmPending(false);
    setShowBatchModal(true);
  };

  const executeBatchUpdate = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const nextCfg = cloneGameConfig(gameConfig);
    const snapshots: UndoSnapshotEntry[] = [];

    for (const id of ids) {
      const baseDef = CATALOG[id];
      if (!baseDef) continue;
      const prevOverride = nextCfg.itemOverrides[id];
      snapshots.push({
        itemId: id,
        hadOverride: Boolean(prevOverride),
        previousOverride: prevOverride ? JSON.parse(JSON.stringify(prevOverride)) : undefined,
      });

      const updated: ItemConfigOverride = { ...(prevOverride ?? {}) };
      if (applyHardness) updated.hardness = Math.max(1, Math.round(Number(batchHardness) || 1));
      if (applyRarity) updated.rarity = batchRarity;
      if (applyXp) updated.xpValue = Math.max(0, Math.round(Number(batchXp) || 0));
      if (applyGems) updated.gemValue = Math.max(0, Math.round(Number(batchGems) || 0));
      if (applyDrops) {
        const nextDrops: DropEntry[] = [];
        if (batchSelfDropMode && batchSelfDropChance > 0) {
          const qty = Math.max(1, Math.round(Number(batchSelfDropQty) || 1));
          nextDrops.push({
            itemId: id,
            chance: Math.max(0, Math.min(1, Number(batchSelfDropChance) || 0)),
            minQty: qty,
            maxQty: qty,
          });
        }
        for (const extra of batchExtraDrops) {
          nextDrops.push({ ...extra });
        }
        updated.drops = nextDrops;
      }

      nextCfg.itemOverrides[id] = updated;
    }

    onSaveConfig(nextCfg);
    setLastBatchSnapshot(snapshots);
    setShowBatchModal(false);
    setBatchConfirmPending(false);
    setSelectedIds(new Set());
    setMultiSelectMode(false);
    showToast(`Applied batch update to ${ids.length} items`);
  };

  const handleUndoLastBatch = () => {
    if (!lastBatchSnapshot || lastBatchSnapshot.length === 0) return;
    const nextCfg = cloneGameConfig(gameConfig);
    for (const snap of lastBatchSnapshot) {
      if (!snap.hadOverride || !snap.previousOverride) {
        delete nextCfg.itemOverrides[snap.itemId];
      } else {
        nextCfg.itemOverrides[snap.itemId] = JSON.parse(JSON.stringify(snap.previousOverride));
      }
    }
    const count = lastBatchSnapshot.length;
    onSaveConfig(nextCfg);
    setLastBatchSnapshot(null);
    showToast(`Restored ${count} item(s) to previous state`);
  };

  // Filtered catalog list for adding Extra Drop Items by Name
  const extraDropMatches = useMemo(() => {
    const q = extraDropSearch.trim().toLowerCase();
    return allItems
      .filter((it) => !q || it.name.toLowerCase().includes(q) || String(it.id).includes(q))
      .slice(0, 24);
  }, [allItems, extraDropSearch]);

  const batchDropMatches = useMemo(() => {
    const q = batchDropSearch.trim().toLowerCase();
    return allItems
      .filter((it) => !q || it.name.toLowerCase().includes(q) || String(it.id).includes(q))
      .slice(0, 20);
  }, [allItems, batchDropSearch]);

  const anyBatchFieldChecked =
    applyHardness || applyRarity || applyXp || applyGems || applyDrops;

  const inspectorDirty = useMemo(() => {
    if (!inspectedItem) return false;
    const baseHardness = inspectedItem.hardness ?? 3;
    const baseRarity = inspectedItem.rarity ?? 'common';
    const baseXp = inspectedItem.xpValue ?? 1;
    const baseGems = inspectedItem.gemValue ?? 0;
    const baseGrowthSec = Math.max(5, Math.round((inspectedItem.growthTimeMs ?? 30000) / 1000));
    const baseDrops = inspectedItem.drops ?? [];
    if (
      editHardness !== baseHardness ||
      editRarity !== baseRarity ||
      editXp !== baseXp ||
      editGems !== baseGems
    ) {
      return true;
    }
    if (inspectedItem.category === 'seed' && editGrowthTimeSec !== baseGrowthSec) {
      return true;
    }
    if (editDrops.length !== baseDrops.length) return true;
    return editDrops.some(
      (d, idx) =>
        d.itemId !== baseDrops[idx]?.itemId ||
        d.chance !== baseDrops[idx]?.chance ||
        d.maxQty !== baseDrops[idx]?.maxQty
    );
  }, [
    inspectedItem,
    editHardness,
    editRarity,
    editXp,
    editGems,
    editGrowthTimeSec,
    editDrops,
  ]);

  const overlayLayout = getAdminOverlayLayout(adminView, activeOrientation);
  const activeNavItem = NAV_ITEMS.find((n) => n.id === adminView) ?? NAV_ITEMS[0];
  const ActiveNavIcon = activeNavItem.icon;

  const handleSelectNavTab = (tabId: AdminWorkspaceTab) => {
    switchAdminView(tabId);
    if (tabId === 'catalog') {
      setShowBatchModal(false);
      setInspectedItemId(null);
      setSpawnerSheetOpen(false);
    }
  };

  const handleCycleAdminSection = (delta: -1 | 1) => {
    handleSelectNavTab(getAdjacentAdminTab(adminView, delta));
  };

  const statusToastBanner = statusToast ? (
    <div
      data-testid="admin-status-toast"
      className="px-3 py-1.5 bg-[#052e16]/90 border-b border-[#34d399]/50 text-[#6ee7b7] text-[11px] font-medium flex items-center justify-between shrink-0"
    >
      <span>{statusToast}</span>
      <button
        type="button"
        onClick={() => setStatusToast(null)}
        className="text-[#6ee7b7]/80 hover:text-[#ecf6ff] cursor-pointer"
      >
        <X size={12} />
      </button>
    </div>
  ) : null;

  const activeToolPane = (
    <div
      key={adminView}
      className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden hud-subview-enter"
    >
          {adminView === 'values' ? (
            <AdminPlayerValuesPanel
              selfPlayerId={playerId}
              selfPlayerName={playerName}
              gems={gems}
              alterbits={alterbits}
              pixobytes={pixobytes}
              level={level}
              xp={xp}
              cropMasteryLevel={cropMasteryLevel}
              cropMasteryXp={cropMasteryXp}
              farmablockMasteryLevel={farmablockMasteryLevel}
              farmablockMasteryXp={farmablockMasteryXp}
              onlinePlayers={onlinePlayers}
              orientation={activeOrientation}
              onRefreshEntities={onRefreshEntities}
              onAdminAction={onAdminAction}
              onNotify={showToast}
            />
          ) : adminView === 'entities' ? (
            <AdminUsersToolsPanel
              selfPlayerId={playerId}
              selfPlayerName={playerName}
              worldName={worldName}
              coords={coords}
              entitiesSnapshot={entitiesSnapshot}
              onRefreshEntities={onRefreshEntities}
              onAdminAction={onAdminAction}
              onWarpWorld={onWarpWorld}
              onTeleportEntity={onTeleportEntity}
              onNotify={showToast}
              orientation={activeOrientation}
              embedded={true}
              onBackToMenu={() => switchAdminView('catalog')}
              onClose={onClose}
            />
          ) : adminView === 'worlds' ? (
            <AdminWorldsBrowser
              worlds={worlds}
              worldName={worldName}
              adminWorldEdit={adminWorldEdit}
              onToggleAdminWorldEdit={() =>
                onToggleAdminWorldEdit?.(!adminWorldEdit, adminBrushItemId)
              }
              onRebuildNexus={() => onAdminAction?.({ action: 'rebuild_nexus' })}
              onGrowAllPlants={() => onAdminAction?.({ action: 'grow_all_trees' })}
              onRefreshWorlds={onRefreshWorlds}
              onWarpWorld={onWarpWorld}
              orientation={activeOrientation}
              embedded={true}
              onBackToMenu={() => switchAdminView('catalog')}
              onClose={onClose}
            />
          ) : adminView === 'textures' ? (
            <AdminTextureStudio
              gameConfig={gameConfig}
              onSaveConfig={onSaveConfig}
              initialItemId={textureStudioItemId}
              orientation={activeOrientation}
              embedded={true}
              onBackToMenu={() => switchAdminView('catalog')}
              onClose={onClose}
            />
          ) : adminView === 'fishing' ? (
            <AdminFishingPanel
              gameConfig={gameConfig}
              inventory={inventory}
              equipped={equipped}
              onSaveConfig={onSaveConfig}
              onGrantItem={(itemId, qty, rodHandlingQuality) =>
                onAdminAction?.({ action: 'grant_item', itemId, qty, rodHandlingQuality })
              }
              onSetRodQuality={(rodInstanceId, itemId, rodHandlingQuality) =>
                onAdminAction?.({
                  action: 'set_rod_quality',
                  rodInstanceId,
                  itemId,
                  rodHandlingQuality,
                })
              }
              orientation={activeOrientation}
              embedded={true}
              onBackToMenu={() => switchAdminView('catalog')}
              onClose={onClose}
            />
          ) : adminView === 'datasets' ? (
            <AdminDatasetPanel
              config={gameConfig}
              onUpdateDraftDatasets={(nextDatasets) => {
                const next = cloneGameConfig(gameConfig);
                next.datasets = nextDatasets;
                onSaveConfig(next);
              }}
              onSaveConfig={onSaveConfig}
              orientation={activeOrientation}
              embedded={true}
              onBackToHub={() => switchAdminView('catalog')}
              onClose={onClose}
            />
          ) : (
            <div
              data-testid="admin-catalog-panel"
              data-orientation={activeOrientation}
              data-layout-mode={internalLayout.mode}
              className="relative flex-1 min-h-0 flex flex-col bg-[#091326] overflow-hidden"
            >
              {/* Orientation-Tailored Search Bar, Audit Filter & Multi-Select Toggle */}
              <div
                className={`${
                  isPortrait ? 'p-2' : 'p-2.5'
                } bg-[#0e1c36]/90 border-b border-[#2c537e] flex flex-col gap-2 shrink-0`}
              >
                <div className={isPortrait ? 'flex flex-col gap-1.5' : 'flex items-center gap-2'}>
                  <div className="relative flex-1 min-w-[160px]">
                    <Search
                      size={13}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7c9fc4]"
                    />
                    <input
                      data-testid="admin-catalog-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search ${allItems.length} items by name or ID...`}
                      className={`hud-input w-full pl-8 pr-7 ${
                        isPortrait ? 'py-2 text-xs' : 'py-1.5 text-xs'
                      }`}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7c9fc4] hover:text-[#ecf6ff] cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      data-testid="admin-audit-filter"
                      aria-label="Dev Audit Filter"
                      value={auditFilter}
                      onChange={(e) => setAuditFilter(e.target.value as AdminAuditFilter)}
                      className={`hud-input px-2 text-[11px] font-semibold ${
                        isPortrait ? 'flex-1 min-w-0 py-1.5' : 'py-1.5 shrink-0'
                      }`}
                    >
                      {ADMIN_AUDIT_FILTERS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      data-testid="admin-multiselect-toggle"
                      onClick={() => {
                        if (multiSelectMode) {
                          setMultiSelectMode(false);
                          setSelectedIds(new Set());
                        } else {
                          setMultiSelectMode(true);
                          setInspectedItemId(null);
                          setSpawnerSheetOpen(false);
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-[7px] text-[11px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap ${
                        multiSelectMode
                          ? 'bg-[#f5b942]/24 text-[#fde68a] border-[#f5b942]'
                          : 'bg-[#101f3d] text-[#d4e8fb] border-[#2c537e] hover:border-[#38bdf8]/70 hover:text-[#ecf6ff]'
                      }`}
                    >
                      <Check size={12} />
                      <span>
                        {multiSelectMode ? `Selecting (${selectedIds.size})` : 'Multi-Select'}
                      </span>
                    </button>

                    {!isPortrait && (
                      <span className="font-mono tabular-nums text-[10px] text-[#96b7d8] whitespace-nowrap shrink-0">
                        {filteredItems.length}/{allItems.length}
                      </span>
                    )}
                  </div>
                </div>

                {/* Clean Standardized Directory Category Tabs */}
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {ADMIN_DIRECTORY_CATEGORIES.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`admin-filter-${tab.id}`}
                      onClick={() => setCategoryFilter(tab.id)}
                      className={`rounded-[6px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                        isPortrait ? 'px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
                      } ${
                        categoryFilter === tab.id
                          ? 'bg-[#38bdf8]/22 text-[#ecf6ff] border-[#38bdf8]'
                          : 'bg-[#101f3d] text-[#96b7d8] border-[#25446b] hover:text-[#ecf6ff]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Persistent Multi-Select Action Bar */}
              {multiSelectMode && (
                <div
                  data-testid="admin-multiselect-bar"
                  className="px-3 py-2 bg-[#f5b942]/16 border-b border-[#f5b942]/55 flex flex-wrap items-center justify-between gap-2 shrink-0"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold font-mono tabular-nums text-[#fde68a]">
                      {selectedIds.size} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          filteredItems.forEach((i) => next.add(i.id));
                          return next;
                        });
                      }}
                      className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-[6px] bg-[#132548] border border-[#2c537e] text-[#ecf6ff] hover:border-[#38bdf8]/60 cursor-pointer whitespace-nowrap"
                    >
                      +Filtered ({filteredItems.length})
                    </button>
                    {selectedIds.size > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIds(new Set())}
                        className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-[6px] bg-[#132548] border border-[#2c537e] text-[#96b7d8] hover:text-[#ecf6ff] cursor-pointer whitespace-nowrap"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      data-testid="admin-multiselect-spawn-btn"
                      disabled={selectedIds.size === 0}
                      onClick={handleBatchSpawnSelected}
                      className={`px-3 py-1 rounded-[7px] text-[11px] font-bold transition-colors border inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        selectedIds.size > 0
                          ? 'bg-[#0284c7] text-white border-[#38bdf8] hover:bg-[#0369a1]'
                          : 'bg-[#101f3d] text-[#6d8fb4] border-[#25446b] cursor-not-allowed'
                      }`}
                    >
                      <PackagePlus size={12} />
                      <span>Spawn Selected ({Math.min(25, selectedIds.size)})</span>
                    </button>
                    <button
                      type="button"
                      data-testid="admin-multiset-btn"
                      disabled={selectedIds.size === 0}
                      onClick={openMultiSetModal}
                      className={`px-3 py-1 rounded-[7px] text-[11px] font-bold uppercase tracking-wider transition-colors border cursor-pointer whitespace-nowrap ${
                        selectedIds.size > 0
                          ? 'bg-[#059669] text-white border-[#34d399] hover:bg-[#047857]'
                          : 'bg-[#101f3d] text-[#6d8fb4] border-[#25446b] cursor-not-allowed'
                      }`}
                    >
                      Multi Set ({selectedIds.size}) →
                    </button>
                    <button
                      type="button"
                      data-testid="admin-multiselect-cancel"
                      onClick={() => {
                        setSelectedIds(new Set());
                        setMultiSelectMode(false);
                      }}
                      className="px-2.5 py-1 rounded-[7px] text-[11px] font-bold uppercase tracking-wider bg-[#132548] border border-[#2c537e] text-[#96b7d8] hover:text-[#ecf6ff] cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Stage: Landscape Master-Detail Split OR Portrait Full Grid + Drill-Down Sheet */}
              <div
                className={`relative flex-1 min-h-0 flex ${
                  internalLayout.useMasterDetailSplit ? 'flex-row' : 'flex-col'
                } overflow-hidden`}
              >
                {/* Persistent Catalog Grid (stays mounted behind Centered Modals and Portrait Sheets) */}
                <div className="flex-1 min-w-0 min-h-0 overflow-y-auto p-2.5">
                  <div
                    data-testid="admin-catalog-grid"
                    className={`grid ${internalLayout.catalogGridClass}`}
                  >
                    {filteredItems.map((item) => {
                      const isMultiSelected = selectedIds.has(item.id);
                      const isSpawnerSelected =
                        !multiSelectMode && selectedSpawnItemId === item.id;
                      const isEdited = Boolean(gameConfig.itemOverrides?.[item.id]);
                      const isBrush = adminWorldEdit && adminBrushItemId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`admin-catalog-tile-${item.id}`}
                          onClick={() => handleTileTap(item)}
                          onDoubleClick={() => handleTileDoubleClick(item)}
                          title={`${item.name} (#${item.id}) — Click to select, double-click to spawn`}
                          className={`relative group flex flex-col items-center justify-center p-1.5 rounded-[8px] border transition-all cursor-pointer ${
                            isMultiSelected
                              ? 'bg-[#f5b942]/20 border-[#f5b942] ring-1 ring-[#f5b942]'
                              : isSpawnerSelected
                                ? 'bg-[#38bdf8]/22 border-[#38bdf8] ring-1 ring-[#38bdf8]'
                                : isBrush
                                  ? 'bg-[#0c3559]/70 border-[#38bdf8]/75'
                                  : 'bg-[#101f3d]/85 border-[#25446b] hover:border-[#38bdf8]/75 hover:bg-[#15294f]'
                          }`}
                        >
                          {multiSelectMode && (
                            <div
                              className={`absolute top-1 right-1 w-3.5 h-3.5 rounded-[4px] flex items-center justify-center border ${
                                isMultiSelected
                                  ? 'bg-[#d97706] border-[#f5b942] text-white'
                                  : 'bg-[#071122] border-[#2c537e]'
                              }`}
                            >
                              {isMultiSelected && <Check size={10} strokeWidth={3} />}
                            </div>
                          )}

                          {isEdited && !multiSelectMode && (
                            <span
                              className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#f5b942]"
                              title="Modified override active"
                            />
                          )}

                          <div className="w-9 h-9 flex items-center justify-center">
                            <img
                              src={getItemIconUrl(item.id)}
                              alt={item.name}
                              className="w-8 h-8 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                              referrerPolicy="no-referrer"
                            />
                          </div>

                          <span className="w-full text-[9px] leading-tight text-[#ecf6ff] truncate text-center mt-1 font-semibold">
                            {item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {filteredItems.length === 0 && (
                    <div className="py-12 text-center text-xs text-[#96b7d8]">
                      No items match your current directory filter.
                    </div>
                  )}
                </div>

                {/* Landscape Persistent Master-Detail Spawner Sidebar */}
                {internalLayout.useMasterDetailSplit && !multiSelectMode && (
                  <AdminItemSpawnerDock
                    mode="sidebar"
                    item={selectedSpawnItem}
                    spawnQty={spawnQty}
                    onChangeSpawnQty={setSpawnQty}
                    targetPlayerId={spawnTargetPlayerId}
                    onChangeTargetPlayerId={setSpawnTargetPlayerId}
                    onlinePlayers={onlinePlayers}
                    selfPlayerId={playerId}
                    onSpawnItem={handleSpawnSingleItem}
                    onSetBrush={(item) => {
                      onToggleAdminWorldEdit?.(true, item.id);
                      showToast(`SysEdit brush set to ${item.name}`);
                    }}
                    onOpenInspector={openInspector}
                    onOpenTextureStudio={(item) => {
                      setTextureStudioItemId(item.id);
                      switchAdminView('textures');
                    }}
                    onDeleteSlot={(item) => {
                      onAdminAction?.({ action: 'delete_inventory_slot', itemId: item.id });
                      showToast(`Deleted ${item.name} slot from inventory`);
                    }}
                  />
                )}

                {/* Portrait / Narrow Selection Quick Bar (reopens Drill-Down Sheet) */}
                {!internalLayout.useMasterDetailSplit &&
                  !multiSelectMode &&
                  selectedSpawnItem &&
                  !spawnerSheetOpen && (
                    <div className="px-2.5 py-2 bg-[#0c182f]/98 border-t border-[#38bdf8]/45 flex items-center justify-between gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSpawnerSheetOpen(true)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-[6px] bg-[#071122] border border-[#2c537e] flex items-center justify-center shrink-0">
                          <img
                            src={getItemIconUrl(selectedSpawnItem.id)}
                            alt={selectedSpawnItem.name}
                            className="w-6 h-6 object-contain"
                            style={{ imageRendering: 'pixelated' }}
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#ecf6ff] truncate">
                            {selectedSpawnItem.name}
                          </div>
                          <div className="text-[10px] text-[#7dd3fc]">
                            Tap for Spawner &amp; Tools
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpawnSingleItem(selectedSpawnItem, spawnQty, false)}
                        className="min-h-[36px] px-3 py-1 rounded-[7px] text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <PackagePlus size={13} />
                        <span>×{Math.max(1, Math.min(999, Math.floor(spawnQty || 1)))}</span>
                      </button>
                    </div>
                  )}

                {/* Portrait / Narrow On-Demand Spawner & Tools Drill-Down Sheet */}
                {!internalLayout.useMasterDetailSplit && !multiSelectMode && (
                  <AdminDrilldownSheet
                    open={Boolean(spawnerSheetOpen && selectedSpawnItem)}
                    title={selectedSpawnItem?.name ?? 'Item Spawner'}
                    subtitle={
                      selectedSpawnItem
                        ? `#${selectedSpawnItem.id} · ${
                            selectedSpawnItem.wearableSlot ?? selectedSpawnItem.category
                          }${selectedSpawnItem.rarity ? ` · ${selectedSpawnItem.rarity}` : ''}`
                        : undefined
                    }
                    icon={
                      selectedSpawnItem ? (
                        <div className="w-8 h-8 rounded-[7px] bg-[#071122] border border-[#2c537e] flex items-center justify-center">
                          <img
                            src={getItemIconUrl(selectedSpawnItem.id)}
                            alt={selectedSpawnItem.name}
                            className="w-6 h-6 object-contain"
                            style={{ imageRendering: 'pixelated' }}
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      ) : undefined
                    }
                    maxHeightClass={internalLayout.sheetMaxHeightClass}
                    testId="admin-spawner-drilldown-sheet"
                    onClose={() => setSpawnerSheetOpen(false)}
                  >
                    <AdminItemSpawnerDock
                      mode="sheet"
                      item={selectedSpawnItem}
                      spawnQty={spawnQty}
                      onChangeSpawnQty={setSpawnQty}
                      targetPlayerId={spawnTargetPlayerId}
                      onChangeTargetPlayerId={setSpawnTargetPlayerId}
                      onlinePlayers={onlinePlayers}
                      selfPlayerId={playerId}
                      onSpawnItem={handleSpawnSingleItem}
                      onSetBrush={(item) => {
                        onToggleAdminWorldEdit?.(true, item.id);
                        showToast(`SysEdit brush set to ${item.name}`);
                      }}
                      onOpenInspector={(item) => {
                        setSpawnerSheetOpen(false);
                        openInspector(item);
                      }}
                      onOpenTextureStudio={(item) => {
                        setSpawnerSheetOpen(false);
                        setTextureStudioItemId(item.id);
                        switchAdminView('textures');
                      }}
                      onDeleteSlot={(item) => {
                        onAdminAction?.({ action: 'delete_inventory_slot', itemId: item.id });
                        showToast(`Deleted ${item.name} slot from inventory`);
                      }}
                    />
                  </AdminDrilldownSheet>
                )}
              </div>

              {/* ========================================================================
                  PORTALED CENTERED MODAL: MULTI-SET BATCH EDITOR (Both Orientations)
                 ======================================================================== */}
              <AdminCenteredOverlayModal
                open={showBatchModal}
                orientation={activeOrientation}
                size="wide"
                dirty={anyBatchFieldChecked}
                title={`Multi Set Batch Editor (${selectedIds.size} Items)`}
                subtitle="Configure checked fields to overwrite across all selected catalog items"
                backLabel={`Selection (${selectedIds.size})`}
                backTestId="admin-batch-back-btn"
                onBack={() => {
                  setShowBatchModal(false);
                  setBatchConfirmPending(false);
                }}
                onClose={() => {
                  setShowBatchModal(false);
                  setBatchConfirmPending(false);
                }}
                testId="admin-batch-modal"
                footer={
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowBatchModal(false);
                        setBatchConfirmPending(false);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-[8px] text-xs font-bold uppercase bg-[#132548] border border-[#2c537e] text-[#d4e8fb] hover:text-[#ecf6ff] hover:border-[#38bdf8]/60 cursor-pointer"
                    >
                      ← Back to Selection
                    </button>

                    {!batchConfirmPending ? (
                      <button
                        type="button"
                        data-testid="batch-review-confirm-btn"
                        disabled={!anyBatchFieldChecked}
                        onClick={() => setBatchConfirmPending(true)}
                        className={`min-h-[38px] px-4 py-1.5 rounded-[8px] text-xs font-bold uppercase border cursor-pointer ${
                          anyBatchFieldChecked
                            ? 'bg-[#0284c7] text-white border-[#38bdf8] hover:bg-[#0369a1]'
                            : 'bg-[#101f3d] text-[#6d8fb4] border-[#25446b] cursor-not-allowed'
                        }`}
                      >
                        Apply to {selectedIds.size} Items
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="batch-execute-confirm-btn"
                        onClick={executeBatchUpdate}
                        className="min-h-[38px] px-4 py-1.5 rounded-[8px] text-xs font-bold uppercase bg-[#059669] text-white border border-[#34d399] hover:bg-[#047857] cursor-pointer"
                      >
                        Confirm &amp; Save ({selectedIds.size})
                      </button>
                    )}
                  </div>
                }
              >
                <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3 text-xs">
                  {/* 1-Click Standard Baseline Preset */}
                  <div className="p-3 rounded-[9px] bg-[#f5b942]/16 border border-[#f5b942]/60 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#fde68a] text-xs">
                        Standard Block Baseline Preset
                      </div>
                      <div className="text-[11px] text-[#f5d08a]">
                        Sets 12.5% Self-Drop (1× own ID), 0 Gems, 1 XP across all {selectedIds.size}{' '}
                        selected items
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="batch-preset-baseline-btn"
                      onClick={applyStandardBaselinePreset}
                      className="min-h-[36px] px-3 py-1.5 rounded-[7px] bg-[#d97706] text-white border border-[#f5b942] font-bold text-[10px] uppercase tracking-wider shrink-0 hover:bg-[#b45309] cursor-pointer"
                    >
                      Apply Baseline
                    </button>
                  </div>

                  {/* Orientation-Adaptive Grid (1 col Portrait, 2 cols Landscape) */}
                  <div className={`grid gap-2.5 ${isPortrait ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    {/* Hardness */}
                    <div className="p-2.5 rounded-[8px] bg-[#101f3d]/90 border border-[#2c537e] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer text-[#ecf6ff]">
                        <input
                          type="checkbox"
                          checked={applyHardness}
                          onChange={(e) => setApplyHardness(e.target.checked)}
                          className="accent-[#38bdf8]"
                        />
                        <span className="font-semibold">Hardness (Hits to Break)</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        disabled={!applyHardness}
                        value={batchHardness}
                        onChange={(e) => setBatchHardness(Number(e.target.value))}
                        className="hud-input w-20 px-2 py-1 font-mono text-right disabled:opacity-45"
                      />
                    </div>

                    {/* Rarity */}
                    <div className="p-2.5 rounded-[8px] bg-[#101f3d]/90 border border-[#2c537e] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer text-[#ecf6ff]">
                        <input
                          type="checkbox"
                          checked={applyRarity}
                          onChange={(e) => setApplyRarity(e.target.checked)}
                          className="accent-[#38bdf8]"
                        />
                        <span className="font-semibold">Rarity Tier</span>
                      </label>
                      <select
                        disabled={!applyRarity}
                        value={batchRarity}
                        onChange={(e) => setBatchRarity(e.target.value as ItemRarity)}
                        className="hud-input w-28 px-1.5 py-1 text-xs disabled:opacity-45"
                      >
                        <option value="common">Common</option>
                        <option value="uncommon">Uncommon</option>
                        <option value="rare">Rare</option>
                        <option value="epic">Epic</option>
                      </select>
                    </div>

                    {/* XP Value */}
                    <div className="p-2.5 rounded-[8px] bg-[#101f3d]/90 border border-[#2c537e] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer text-[#ecf6ff]">
                        <input
                          data-testid="batch-apply-xp"
                          type="checkbox"
                          checked={applyXp}
                          onChange={(e) => setApplyXp(e.target.checked)}
                          className="accent-[#38bdf8]"
                        />
                        <span className="font-semibold">XP Value</span>
                      </label>
                      <input
                        data-testid="batch-input-xp"
                        type="number"
                        min={0}
                        max={200}
                        disabled={!applyXp}
                        value={batchXp}
                        onChange={(e) => setBatchXp(Number(e.target.value))}
                        className="hud-input w-20 px-2 py-1 font-mono text-right disabled:opacity-45"
                      />
                    </div>

                    {/* Gem Value */}
                    <div className="p-2.5 rounded-[8px] bg-[#101f3d]/90 border border-[#2c537e] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer text-[#ecf6ff]">
                        <input
                          data-testid="batch-apply-gems"
                          type="checkbox"
                          checked={applyGems}
                          onChange={(e) => setApplyGems(e.target.checked)}
                          className="accent-[#38bdf8]"
                        />
                        <span className="font-semibold">Gem Drop Value</span>
                      </label>
                      <input
                        data-testid="batch-input-gems"
                        type="number"
                        min={0}
                        max={100}
                        disabled={!applyGems}
                        value={batchGems}
                        onChange={(e) => setBatchGems(Number(e.target.value))}
                        className="hud-input w-20 px-2 py-1 font-mono text-right disabled:opacity-45"
                      />
                    </div>
                  </div>

                  {/* Drop Table */}
                  <div className="p-3 rounded-[8px] bg-[#101f3d]/90 border border-[#2c537e] space-y-2.5">
                    <label className="flex items-center gap-2 cursor-pointer text-[#ecf6ff]">
                      <input
                        data-testid="batch-apply-drops"
                        type="checkbox"
                        checked={applyDrops}
                        onChange={(e) => setApplyDrops(e.target.checked)}
                        className="accent-[#38bdf8]"
                      />
                      <span className="font-bold">Overwrite Drop Table</span>
                    </label>

                    {applyDrops && (
                      <div className="space-y-2.5 pt-2 border-t border-[#25446b]">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <label className="flex items-center gap-1.5 text-xs text-[#ecf6ff] font-semibold">
                            <input
                              type="checkbox"
                              checked={batchSelfDropMode}
                              onChange={(e) => setBatchSelfDropMode(e.target.checked)}
                              className="accent-[#34d399]"
                            />
                            Per-Item Self-Drop (Own ID)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              step="0.005"
                              min={0}
                              max={1}
                              disabled={!batchSelfDropMode}
                              value={batchSelfDropChance}
                              onChange={(e) => setBatchSelfDropChance(Number(e.target.value))}
                              className="hud-input w-20 px-2 py-1 text-xs font-mono text-right"
                            />
                            <span className="text-[10px] text-[#96b7d8] font-bold">
                              chance (0–1)
                            </span>
                          </div>
                        </div>

                        {batchExtraDrops.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {batchExtraDrops.map((d, i) => {
                              const it = CATALOG[d.itemId];
                              return (
                                <div
                                  key={`${d.itemId}-${i}`}
                                  className="flex items-center justify-between bg-[#071122] border border-[#2c537e] px-2.5 py-1.5 rounded-[7px] text-xs"
                                >
                                  <span className="truncate font-semibold text-[#ecf6ff]">
                                    {it?.name || `#${d.itemId}`}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="number"
                                      step="0.05"
                                      min={0}
                                      max={1}
                                      value={d.chance}
                                      onChange={(e) => {
                                        const v = Number(e.target.value);
                                        setBatchExtraDrops((prev) =>
                                          prev.map((x, idx) =>
                                            idx === i ? { ...x, chance: v } : x
                                          )
                                        );
                                      }}
                                      className="hud-input w-14 px-1.5 py-0.5 font-mono text-right"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setBatchExtraDrops((prev) =>
                                          prev.filter((_, idx) => idx !== i)
                                        )
                                      }
                                      className="text-[#f87171] hover:text-[#fca5a5] cursor-pointer"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="relative">
                          <input
                            type="text"
                            value={batchDropSearch}
                            onChange={(e) => setBatchDropSearch(e.target.value)}
                            placeholder="Add shared extra drop by name..."
                            className="hud-input w-full px-2.5 py-1.5 text-xs"
                          />
                          {batchDropSearch.trim().length > 0 && (
                            <div className="mt-1 grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-32 overflow-y-auto p-1.5 bg-[#071122] border border-[#2c537e] rounded-[8px]">
                              {batchDropMatches.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    setBatchExtraDrops((prev) => [
                                      ...prev,
                                      { itemId: m.id, chance: 0.125, minQty: 1, maxQty: 1 },
                                    ]);
                                    setBatchDropSearch('');
                                  }}
                                  className="flex items-center gap-1.5 p-1.5 rounded-[6px] hover:bg-[#1a3360] text-left text-[11px] text-[#ecf6ff] truncate cursor-pointer"
                                >
                                  <img
                                    src={getItemIconUrl(m.id)}
                                    alt={m.name}
                                    className="w-4 h-4 object-contain"
                                    style={{ imageRendering: 'pixelated' }}
                                    referrerPolicy="no-referrer"
                                  />
                                  <span className="truncate">{m.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirmation Summary Banner */}
                  {batchConfirmPending && (
                    <div className="p-3 rounded-[8px] bg-[#f5b942]/18 border border-[#f5b942] text-xs space-y-1">
                      <div className="font-bold text-[#fde68a] flex items-center gap-1.5">
                        <AlertTriangle size={14} />
                        Confirm Batch Update to {selectedIds.size} Selected Items?
                      </div>
                      <div className="text-[#f5d08a] text-[11px]">
                        {[
                          applyHardness ? `Hardness = ${batchHardness}` : null,
                          applyRarity ? `Rarity = ${batchRarity}` : null,
                          applyXp ? `XP = ${batchXp}` : null,
                          applyGems ? `Gems = ${batchGems}` : null,
                          applyDrops
                            ? `Drops = ${
                                batchSelfDropMode
                                  ? `${(batchSelfDropChance * 100).toFixed(1)}% Self-Drop`
                                  : 'Custom'
                              }`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                  )}
                </div>
              </AdminCenteredOverlayModal>

              {/* ========================================================================
                  PORTALED CENTERED MODAL: SINGLE-ITEM INSPECTOR (Both Orientations)
                 ======================================================================== */}
              <AdminCenteredOverlayModal
                open={Boolean(inspectedItem && !multiSelectMode)}
                orientation={activeOrientation}
                size="wide"
                dirty={inspectorDirty}
                title={inspectedItem ? `${inspectedItem.name} (#${inspectedItem.id})` : 'Item Inspector'}
                subtitle={
                  inspectedItem
                    ? `${inspectedItem.category}${
                        inspectedItem.farmableTier
                          ? ` · Farmable Tier ${inspectedItem.farmableTier}`
                          : ''
                      }`
                    : undefined
                }
                icon={
                  inspectedItem ? (
                    <div className="w-8 h-8 rounded-[7px] bg-[#071122] border border-[#2c537e] flex items-center justify-center">
                      <img
                        src={getItemIconUrl(inspectedItem.id)}
                        alt={inspectedItem.name}
                        className="w-6 h-6 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : undefined
                }
                backLabel="Directory"
                backTestId="admin-inspector-back-btn"
                onBack={() => setInspectedItemId(null)}
                onClose={() => setInspectedItemId(null)}
                testId="admin-single-inspector"
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetSingleItem}
                        className="min-h-[38px] px-3 py-1.5 rounded-[7px] text-xs font-bold uppercase bg-[#f87171]/16 text-[#fca5a5] hover:bg-[#f87171]/28 border border-[#f87171]/55 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        Reset Default
                      </button>
                    </div>
                    <button
                      type="button"
                      data-testid="inspector-save-btn"
                      onClick={handleSaveSingleItem}
                      className="min-h-[38px] px-5 py-1.5 rounded-[7px] text-xs font-bold uppercase bg-[#0284c7] text-white hover:bg-[#0369a1] border border-[#38bdf8] cursor-pointer"
                    >
                      Save Item Changes
                    </button>
                  </div>
                }
              >
                {inspectedItem && (
                  <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
                    {/* Quick Admin Item Actions */}
                    <div className="p-2.5 rounded-[9px] bg-[#101f3d]/90 border border-[#38bdf8]/45 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="inspector-edit-texture-btn"
                        onClick={() => {
                          const targetId = inspectedItem.id;
                          setInspectedItemId(null);
                          setTextureStudioItemId(targetId);
                          switchAdminView('textures');
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-[7px] text-xs font-bold uppercase bg-[#f5b942]/20 text-[#fde68a] border border-[#f5b942]/65 hover:bg-[#f5b942]/30 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Paintbrush size={12} />
                        <span>Texture</span>
                      </button>
                      <div className="flex items-center gap-1 bg-[#071122] p-0.5 rounded-[7px] border border-[#2c537e]">
                        <input
                          type="number"
                          data-testid="inspector-grant-qty-input"
                          aria-label="Spawn Quantity"
                          min={1}
                          max={999}
                          value={inspectorGrantQty}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            setInspectorGrantQty(
                              Number.isFinite(raw) ? Math.max(1, Math.min(999, Math.floor(raw))) : 1
                            );
                          }}
                          className="hud-input w-14 px-1.5 py-1 text-xs font-mono tabular-nums font-bold text-right"
                        />
                        <button
                          type="button"
                          data-testid="inspector-grant-btn"
                          onClick={() =>
                            handleSpawnSingleItem(inspectedItem, inspectorGrantQty, false)
                          }
                          className="min-h-[30px] px-2.5 py-1 rounded-[5px] text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <PackagePlus size={12} />
                          <span>Spawn ×{inspectorGrantQty}</span>
                        </button>
                      </div>
                      {canSpawnAndEquip(inspectedItem) && (
                        <button
                          type="button"
                          data-testid="inspector-equip-btn"
                          onClick={() => handleSpawnSingleItem(inspectedItem, 1, true)}
                          className="min-h-[34px] px-2.5 py-1 rounded-[7px] text-xs font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles size={12} />
                          <span>Spawn &amp; Equip</span>
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="inspector-delete-slot-btn"
                        onClick={() => {
                          onAdminAction?.({
                            action: 'delete_inventory_slot',
                            itemId: inspectedItem.id,
                          });
                          showToast(`Deleted ${inspectedItem.name} slot from inventory`);
                        }}
                        title="Delete this item's slot from your inventory"
                        className="min-h-[34px] px-2.5 py-1 rounded-[7px] text-xs font-bold uppercase bg-[#f87171]/18 text-[#fca5a5] border border-[#f87171]/60 hover:bg-[#f87171]/28 cursor-pointer whitespace-nowrap"
                      >
                        Del Slot
                      </button>
                      <button
                        type="button"
                        data-testid="inspector-brush-btn"
                        onClick={() => {
                          onToggleAdminWorldEdit?.(true, inspectedItem.id);
                          showToast(`SysEdit brush set to ${inspectedItem.name}`);
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-[7px] text-xs font-bold uppercase bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/60 hover:bg-[#38bdf8]/28 cursor-pointer whitespace-nowrap"
                      >
                        SysEdit Brush
                      </button>
                    </div>

                    {/* Responsive 2-Column Split in Landscape, 1-Column Stack in Portrait */}
                    <div
                      className={`grid gap-3 ${
                        isPortrait ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                      }`}
                    >
                      {/* Core Numeric Properties */}
                      <div className="p-3 rounded-[9px] bg-[#101f3d]/90 border border-[#2c537e] flex flex-col gap-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#d4e8fb]">
                          1. Core Item Properties
                        </span>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[10px] uppercase text-[#96b7d8] font-bold mb-1">
                              Hardness (Hits)
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={editHardness}
                              onChange={(e) => setEditHardness(Number(e.target.value))}
                              className="hud-input w-full px-2.5 py-1.5 text-xs font-mono font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase text-[#96b7d8] font-bold mb-1">
                              Rarity Tier
                            </label>
                            <select
                              value={editRarity}
                              onChange={(e) => setEditRarity(e.target.value as ItemRarity)}
                              className="hud-input w-full px-2 py-1.5 text-xs font-bold"
                            >
                              <option value="common">Common</option>
                              <option value="uncommon">Uncommon</option>
                              <option value="rare">Rare</option>
                              <option value="epic">Epic</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase text-[#96b7d8] font-bold mb-1">
                              XP Value
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={200}
                              value={editXp}
                              onChange={(e) => setEditXp(Number(e.target.value))}
                              className="hud-input w-full px-2.5 py-1.5 text-xs font-mono font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase text-[#96b7d8] font-bold mb-1">
                              Gem Drop Value
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editGems}
                              onChange={(e) => setEditGems(Number(e.target.value))}
                              className="hud-input w-full px-2.5 py-1.5 text-xs font-mono font-bold"
                            />
                          </div>
                        </div>

                        {inspectedItem.category === 'seed' && (
                          <div className="pt-1 border-t border-[#25446b]">
                            <label className="block text-[10px] uppercase text-[#96b7d8] font-bold mb-1">
                              Seed Growth Time (Seconds)
                            </label>
                            <input
                              type="number"
                              min={5}
                              max={3600}
                              value={editGrowthTimeSec}
                              onChange={(e) => setEditGrowthTimeSec(Number(e.target.value))}
                              className="hud-input w-40 px-2.5 py-1.5 text-xs font-mono font-bold"
                            />
                          </div>
                        )}
                      </div>

                      {/* Drop Table & Search-by-Name Extra Item Adder */}
                      <div className="p-3 rounded-[9px] bg-[#101f3d]/90 border border-[#2c537e] flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#d4e8fb]">
                            2. Drop Table ({editDrops.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditXp(1);
                              setEditGems(0);
                              setEditDrops([
                                { itemId: inspectedItem.id, chance: 0.125, minQty: 1, maxQty: 1 },
                              ]);
                            }}
                            className="px-2 py-0.5 rounded-[5px] bg-[#f5b942]/18 border border-[#f5b942]/55 text-[10px] font-bold text-[#fde68a] hover:bg-[#f5b942]/28 cursor-pointer"
                          >
                            Set 12.5% Baseline
                          </button>
                        </div>

                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                          {editDrops.length === 0 ? (
                            <div className="py-4 text-center text-[11px] text-[#96b7d8] bg-[#071122] rounded-[6px] border border-dashed border-[#2c537e]">
                              No drops configured. Search below to add drop items.
                            </div>
                          ) : (
                            editDrops.map((drop, idx) => {
                              const dropItem = CATALOG[drop.itemId];
                              return (
                                <div
                                  key={`${drop.itemId}-${idx}`}
                                  className="flex items-center gap-1.5 bg-[#071122] px-2.5 py-1.5 rounded-[7px] border border-[#2c537e] text-xs"
                                >
                                  {dropItem && (
                                    <img
                                      src={getItemIconUrl(drop.itemId)}
                                      alt={dropItem.name}
                                      className="w-5 h-5 object-contain"
                                      style={{ imageRendering: 'pixelated' }}
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                  <span className="flex-1 truncate font-semibold text-[#ecf6ff]">
                                    {dropItem ? dropItem.name : `ID #${drop.itemId}`}
                                  </span>
                                  <label className="text-[10px] text-[#96b7d8] font-bold">
                                    Chance
                                  </label>
                                  <input
                                    type="number"
                                    step="0.005"
                                    min={0}
                                    max={1}
                                    value={drop.chance}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      setEditDrops((prev) =>
                                        prev.map((d, i) => (i === idx ? { ...d, chance: val } : d))
                                      );
                                    }}
                                    className="hud-input w-16 px-1.5 py-0.5 text-xs font-mono text-right"
                                  />
                                  <label className="text-[10px] text-[#96b7d8] font-bold">
                                    Max
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={50}
                                    value={drop.maxQty}
                                    onChange={(e) => {
                                      const val = Math.max(1, Number(e.target.value) || 1);
                                      setEditDrops((prev) =>
                                        prev.map((d, i) =>
                                          i === idx ? { ...d, minQty: 1, maxQty: val } : d
                                        )
                                      );
                                    }}
                                    className="hud-input w-12 px-1.5 py-0.5 text-xs font-mono text-right"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditDrops((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="text-[#f87171] hover:text-[#fca5a5] p-1 cursor-pointer"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>

                        {/* Search by Name to Add Extra Item Drop */}
                        <div className="pt-1">
                          <div className="relative">
                            <Search
                              size={13}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7c9fc4]"
                            />
                            <input
                              data-testid="inspector-extra-drop-search"
                              type="text"
                              value={extraDropSearch}
                              onChange={(e) => setExtraDropSearch(e.target.value)}
                              placeholder="Add extra drop item: Search by name..."
                              className="hud-input w-full pl-8 pr-7 py-1.5 text-xs"
                            />
                            {extraDropSearch && (
                              <button
                                type="button"
                                onClick={() => setExtraDropSearch('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7c9fc4] hover:text-[#ecf6ff] cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>

                          {extraDropSearch.trim().length > 0 && (
                            <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-32 overflow-y-auto p-1.5 bg-[#071122] border border-[#2c537e] rounded-[8px]">
                              {extraDropMatches.map((match) => (
                                <button
                                  key={match.id}
                                  type="button"
                                  data-testid={`inspector-add-drop-${match.id}`}
                                  onClick={() => {
                                    setEditDrops((prev) => [
                                      ...prev,
                                      { itemId: match.id, chance: 0.125, minQty: 1, maxQty: 1 },
                                    ]);
                                    setExtraDropSearch('');
                                  }}
                                  className="flex items-center gap-1.5 p-1.5 rounded-[6px] hover:bg-[#1a3360] text-left text-[11px] text-[#ecf6ff] truncate cursor-pointer"
                                >
                                  <img
                                    src={getItemIconUrl(match.id)}
                                    alt={match.name}
                                    className="w-4 h-4 object-contain shrink-0"
                                    style={{ imageRendering: 'pixelated' }}
                                    referrerPolicy="no-referrer"
                                  />
                                  <span className="truncate">{match.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </AdminCenteredOverlayModal>
            </div>
          )}
    </div>
  );

  // =========================================================================
  // PORTRAIT LAYOUT: Thumb-First Bottom-Anchored Mobile Sheet Overlay
  // =========================================================================
  if (isPortrait) {
    return (
      <div
        data-testid="admin-workspace"
        data-orientation="portrait"
        data-layout-mode={overlayLayout.mode}
        data-active-section={adminView}
        onClick={(e) => e.stopPropagation()}
        className={`pixel-box hud-admin-frame ${overlayLayout.frameClass} transition-[max-width,height] duration-250 ease-out flex flex-col bg-[#091326] text-[#ecf6ff] select-none overflow-hidden shadow-[0_24px_64px_rgba(2,8,20,0.92)]`}
      >
        {/* Top Sheet Grab-Handle Indicator + Compact Active Section Header */}
        <div className="px-2.5 pt-1.5 pb-2 bg-[#0c182f] border-b border-[#25446b] flex flex-col gap-1.5 shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#38bdf8]/40 mx-auto" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-[7px] bg-[#132c54] border border-[#38bdf8]/65 flex items-center justify-center shrink-0">
                <ActiveNavIcon size={14} className="text-[#38bdf8]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="alteria-type-heading text-xs uppercase text-[#fde68a] truncate">
                    {overlayLayout.meta.title}
                  </h2>
                  {worldName && (
                    <span className="px-1.5 py-0.5 rounded-[4px] bg-[#081226] border border-[#25446b] text-[9px] font-mono tabular-nums text-[#7dd3fc] shrink-0">
                      {worldName}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#96b7d8] truncate">
                  {overlayLayout.meta.subtitle}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Previous Admin Section"
                onClick={() => handleCycleAdminSection(-1)}
                className="w-7 h-7 rounded-[7px] bg-[#101f3d] border border-[#2c537e] text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#38bdf8] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="Next Admin Section"
                onClick={() => handleCycleAdminSection(1)}
                className="w-7 h-7 rounded-[7px] bg-[#101f3d] border border-[#2c537e] text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#38bdf8] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
              <WindowCloseButton
                size="sm"
                testId="admin-close-btn"
                ariaLabel="Close Admin Workspace"
                onClick={onClose}
              />
            </div>
          </div>

          {/* 1-Tap Horizontal Quick-Action Pill Tray */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {onToggleAdminWorldEdit && (
              <button
                type="button"
                data-testid="admin-sysedit-toggle-hub"
                onClick={() => onToggleAdminWorldEdit(!adminWorldEdit, adminBrushItemId)}
                title="Bypass world ownership & lock restrictions to edit any world freely"
                className={`px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase border transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                  adminWorldEdit
                    ? 'bg-[#f5b942]/24 text-[#fde68a] border-[#f5b942]'
                    : 'bg-[#132548] text-[#ecf6ff] border-[#2c537e]'
                }`}
              >
                <Wand2 size={11} />
                <span>{adminWorldEdit ? 'SysEdit ON' : 'SysEdit'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="admin-header-grant-gems-btn"
              onClick={() => {
                onAdminAction?.({ action: 'grant_gems', gems: 500 });
                showToast('Granted +500 Gems');
              }}
              className="px-2.5 py-1 rounded-[6px] text-[10px] font-mono tabular-nums font-bold bg-[#132548] text-[#fde68a] border border-[#f5b942]/45 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              title="Quickly grant +500 Gems to your account"
            >
              <span>+500</span>
              <RedGemIcon className="w-3 h-3 shrink-0" />
            </button>

            {inWorld && (
              <button
                type="button"
                data-testid="admin-header-grow-all-btn"
                onClick={() => {
                  onAdminAction?.({ action: 'grow_all_trees' });
                  showToast(`Matured all plants in ${worldName ?? 'current world'}`);
                }}
                className="px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#132548] text-[#6ee7b7] border border-[#34d399]/45 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                title="Instantly mature all planted crops and trees in current world"
              >
                <Sprout size={11} />
                <span>Grow All</span>
              </button>
            )}

            {lastBatchSnapshot && (
              <button
                type="button"
                data-testid="admin-undo-batch-btn"
                onClick={handleUndoLastBatch}
                className="px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#f5b942]/20 text-[#fde68a] border border-[#f5b942]/60 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                title="Undo last item or batch property update"
              >
                <Undo2 size={10} />
                <span>Undo ({lastBatchSnapshot.length})</span>
              </button>
            )}
          </div>
        </div>

        {statusToastBanner}

        {/* Active Section Stage */}
        {activeToolPane}

        {/* Bottom Thumb-Zone Navigation Dock */}
        <nav
          data-testid="admin-nav-rail"
          aria-label="Admin Tools"
          className="px-1.5 py-1.5 bg-[#081226] border-t border-[#25446b] flex items-center gap-1 overflow-x-auto shrink-0"
        >
          {NAV_ITEMS.map((nav) => {
            const Icon = nav.icon;
            const active = adminView === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                data-testid={nav.testId}
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectNavTab(nav.id)}
                className={`relative flex-1 min-w-[60px] py-1.5 px-1.5 rounded-[8px] border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#132c54] text-[#ecf6ff] border-[#38bdf8] shadow-[inset_0_2px_0_rgba(56,189,248,0.65)]'
                    : 'bg-[#0c182f]/75 text-[#8cb0d4] border-transparent hover:bg-[#101f3d] hover:text-[#ecf6ff]'
                }`}
              >
                <Icon
                  size={15}
                  className={active ? 'text-[#38bdf8] shrink-0' : 'text-[#6f93b8] shrink-0'}
                />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                  {nav.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  // =========================================================================
  // LANDSCAPE LAYOUT: Floating Command Studio Overlay with Grouped Left Rail
  // =========================================================================
  return (
    <div
      data-testid="admin-workspace"
      data-orientation="landscape"
      data-layout-mode={overlayLayout.mode}
      data-active-section={adminView}
      onClick={(e) => e.stopPropagation()}
      className={`pixel-box hud-admin-frame ${overlayLayout.frameClass} transition-[max-width,height] duration-250 ease-out flex flex-row bg-[#091326] text-[#ecf6ff] select-none overflow-hidden shadow-[0_24px_64px_rgba(2,8,20,0.92)]`}
    >
      {/* Left Grouped Command Rail + Pinned Quick-Actions Dock */}
      <aside className="w-[196px] bg-[#081226] border-r border-[#25446b] flex flex-col shrink-0">
        {/* Studio Brand Badge */}
        <div className="px-3 py-2.5 bg-[#0b1830] border-b border-[#25446b] flex flex-col gap-1 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Shield size={15} className="text-[#f5b942] shrink-0" />
            <span className="alteria-type-heading text-xs uppercase text-[#fde68a] truncate">
              Admin Studio
            </span>
          </div>
          {worldName && (
            <div className="text-[10px] font-mono tabular-nums text-[#7dd3fc] truncate pl-5">
              World · {worldName}
            </div>
          )}
        </div>

        {/* Grouped Navigation Sections */}
        <nav
          data-testid="admin-nav-rail"
          aria-label="Admin Tools"
          className="flex-1 min-h-0 overflow-y-auto px-2 py-2.5 flex flex-col gap-3"
        >
          {ADMIN_LANDSCAPE_NAV_GROUPS.map((group) => (
            <div key={group.id} className="flex flex-col gap-1">
              <div className="px-2 text-[9px] font-bold uppercase tracking-wider text-[#6d8fb4]">
                {group.label}
              </div>
              {group.tabs.map((tabId) => {
                const nav = NAV_ITEMS.find((n) => n.id === tabId);
                if (!nav) return null;
                const Icon = nav.icon;
                const active = adminView === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    data-testid={nav.testId}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleSelectNavTab(nav.id)}
                    className={`relative w-full px-2.5 py-2 rounded-[7px] border text-left transition-colors cursor-pointer flex items-center gap-2 text-[11px] font-semibold ${
                      active
                        ? 'bg-[#132c54] text-[#ecf6ff] border-[#38bdf8] shadow-[inset_3px_0_0_#38bdf8]'
                        : 'bg-transparent text-[#96b7d8] border-transparent hover:bg-[#101f3d] hover:text-[#ecf6ff]'
                    }`}
                  >
                    <Icon
                      size={14}
                      className={active ? 'text-[#38bdf8] shrink-0' : 'text-[#6f93b8] shrink-0'}
                    />
                    <span className="truncate">{nav.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Pinned Quick-Action Command Dock */}
        <div className="p-2 bg-[#0b172e] border-t border-[#25446b] flex flex-col gap-1.5 shrink-0">
          <div className="text-[9px] font-bold uppercase tracking-wider text-[#6d8fb4] px-1">
            Quick Actions
          </div>
          {onToggleAdminWorldEdit && (
            <button
              type="button"
              data-testid="admin-sysedit-toggle-hub"
              onClick={() => onToggleAdminWorldEdit(!adminWorldEdit, adminBrushItemId)}
              title="Bypass world ownership & lock restrictions to edit any world freely"
              className={`w-full px-2.5 py-1.5 rounded-[6px] text-[10px] font-bold uppercase border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                adminWorldEdit
                  ? 'bg-[#f5b942]/24 text-[#fde68a] border-[#f5b942]'
                  : 'bg-[#132548] text-[#ecf6ff] border-[#2c537e] hover:border-[#38bdf8]/60'
              }`}
            >
              <Wand2 size={11} />
              <span>{adminWorldEdit ? 'SysEdit ON' : 'SysEdit'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="admin-header-grant-gems-btn"
              onClick={() => {
                onAdminAction?.({ action: 'grant_gems', gems: 500 });
                showToast('Granted +500 Gems');
              }}
              className={`px-2 py-1.5 rounded-[6px] text-[10px] font-mono tabular-nums font-bold bg-[#132548] text-[#fde68a] border border-[#f5b942]/45 hover:bg-[#1a3360] inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                inWorld ? '' : 'col-span-2'
              }`}
              title="Quickly grant +500 Gems to your account"
            >
              <span>+500</span>
              <RedGemIcon className="w-3 h-3 shrink-0" />
            </button>

            {inWorld && (
              <button
                type="button"
                data-testid="admin-header-grow-all-btn"
                onClick={() => {
                  onAdminAction?.({ action: 'grow_all_trees' });
                  showToast(`Matured all plants in ${worldName ?? 'current world'}`);
                }}
                className="px-2 py-1.5 rounded-[6px] text-[10px] font-bold uppercase bg-[#132548] text-[#6ee7b7] border border-[#34d399]/45 hover:bg-[#1a3360] inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                title="Instantly mature all planted crops and trees in current world"
              >
                <Sprout size={11} />
                <span>Grow</span>
              </button>
            )}
          </div>

          {lastBatchSnapshot && (
            <button
              type="button"
              data-testid="admin-undo-batch-btn"
              onClick={handleUndoLastBatch}
              className="w-full px-2 py-1.5 rounded-[6px] text-[10px] font-bold uppercase bg-[#f5b942]/20 text-[#fde68a] border border-[#f5b942]/60 hover:bg-[#f5b942]/30 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              title="Undo last item or batch property update"
            >
              <Undo2 size={10} />
              <span>Undo ({lastBatchSnapshot.length})</span>
            </button>
          )}
        </div>
      </aside>

      {/* Right Main Command Stage */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {/* Contextual Section Header with Prev/Next Alternation */}
        <div className="px-3.5 py-2.5 bg-[#0c182f] border-b border-[#2c537e] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#132c54] border border-[#38bdf8]/65 flex items-center justify-center shrink-0">
              <ActiveNavIcon size={16} className="text-[#38bdf8]" />
            </div>
            <div className="min-w-0">
              <h2 className="alteria-type-heading text-sm uppercase text-[#fde68a] truncate">
                {overlayLayout.meta.title}
              </h2>
              <p className="text-[11px] text-[#96b7d8] truncate">
                {overlayLayout.meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center rounded-[7px] border border-[#2c537e] bg-[#081226] overflow-hidden">
              <button
                type="button"
                aria-label="Previous Admin Section"
                onClick={() => handleCycleAdminSection(-1)}
                className="px-2 py-1.5 text-[#96b7d8] hover:text-[#ecf6ff] hover:bg-[#132548] cursor-pointer"
                title="Previous Section"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="Next Admin Section"
                onClick={() => handleCycleAdminSection(1)}
                className="px-2 py-1.5 border-l border-[#25446b] text-[#96b7d8] hover:text-[#ecf6ff] hover:bg-[#132548] cursor-pointer"
                title="Next Section"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <WindowCloseButton
              size="sm"
              testId="admin-close-btn"
              ariaLabel="Close Admin Workspace"
              onClick={onClose}
            />
          </div>
        </div>

        {statusToastBanner}

        {/* Active Tool Pane */}
        {activeToolPane}
      </div>
    </div>
  );
};

export default AdminPanel;

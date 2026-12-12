import React, { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  ChevronDown,
  ChevronRight,
  Info,
  Layers,
  LayoutGrid,
  Shirt,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { getItemDef, isShifterOrbItem, ITEM_IDS } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import {
  clampMaxInventorySlots,
  getNextInventoryUpgradeCost,
  INVENTORY_UPGRADE_STEP,
  MAX_INVENTORY_SLOTS,
  MAX_UPGRADED_INVENTORY_SLOTS,
  MAX_WARDROBE_SLOTS,
} from '../../game/constants.ts';
import {
  clampRodHandlingQuality,
  formatFishWeight,
  getFishSizeBadgeSpec,
  getFishSpeciesProfile,
  getFishVisualScale,
  getIndividualFishGemValue,
  isBaitItem,
  isFishItem,
} from '../../game/fishing.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot, UserRole } from '../../game/network.ts';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import {
  countStandardBackpackSlots,
  countWardrobeSlots,
  getWardrobeSlotForItem,
  isFishingRodItem,
  isStandardBackpackItem,
  isWardrobeItem,
  isWearableHandTool,
  WARDROBE_EQUIP_CATEGORIES,
  type WardrobeCategoryKey,
} from '../../game/rules.ts';
import type { AdminActionPayload } from '../AdminPanel.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';
import {
  BACKPACK_CATEGORY_SPECS,
  countBackpackSlotsByCategory,
  countWardrobeSlotsByGroup,
  filterBackpackSlotsByCategory,
  filterWardrobeVaultSlots,
  getWardrobeGroupForSocket,
  groupBackpackSlotsIntoShelves,
  matchesInventorySearch,
  normalizeWardrobeSocket,
  resolveSlotTapIntent,
  sortBackpackSlots,
  sortWardrobeSlots,
  WARDROBE_GROUP_SPECS,
  type BackpackCategoryId,
  type SlotTapRecord,
  type WardrobeGroupId,
  type WardrobeSubView,
} from './inventoryCompartments.ts';
import {
  applyDirectHotbarAssignment,
  buildItemToHotbarSlotMap,
  clampAssignableHotbarSlot,
  isHotbarAssignableItem,
  resolveNextAutoAdvanceSlot,
} from './hotbarAssign.ts';
import { InventoryHotbarDock } from './InventoryHotbarDock.tsx';
import { InventoryItemPassport } from './InventoryItemPassport.tsx';
import {
  InventoryManagementBar,
  type SortOptionSpec,
} from './InventoryManagementBar.tsx';
import {
  loadInventoryUiPrefs,
  loadPinnedItemIds,
  resolveInventoryItemMeta,
  saveInventoryUiPrefs,
  savePinnedItemIds,
  togglePinnedItemId,
  type BackpackSortMode,
  type InventoryViewMode,
  type WardrobeSortMode,
} from './inventoryItemMeta.ts';
import { WardrobeWornSetView } from './WardrobeWornSetView.tsx';
import {
  AdminConfirmDialog,
  AdminDrilldownSheet,
  useViewportMetrics,
} from '../admin/AdminOverlayPrimitives.tsx';
import { resolvePlayerInventoryLayout } from '../admin/adminWorkspaceLayout.ts';

export interface InventoryDrawerModalProps {
  isPortrait: boolean;
  touchEnabled: boolean;
  role: UserRole;
  gems: number;
  gameConfig: GameConfig;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  hotbarItemIds: number[];
  selectedItemId: number;
  assignSlot: number;
  maxInventorySlots?: number;
  onSelectItem: (itemId: number) => void;
  onAssignHotbar: (slotIndex: number, itemId: number) => void;
  onChangeAssignSlot?: (slotIndex: number) => void;
  onEquipWearable: (itemId: number) => void;
  onUseConsumable: (itemId: number) => void;
  onDropInventoryItem?: (opts: {
    itemId: number;
    qty?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }) => void;
  onUpgradeInventorySlots?: () => void;
  onAdminAction: (opts: AdminActionPayload) => void;
  onClose: () => void;
}

const SOCKET_LABELS: Record<WardrobeCategoryKey, string> = {
  head: 'Head',
  face: 'Face',
  torso: 'Torso',
  back: 'Back',
  hand: 'Hand',
  legs: 'Legs',
  feet: 'Feet',
  aura: 'Aura',
  bait: 'Bait',
};

const BASE_BACKPACK_SORT_OPTIONS: ReadonlyArray<SortOptionSpec<BackpackSortMode>> = [
  { value: 'smart', label: 'Sort: Smart' },
  { value: 'qty', label: 'Sort: Qty' },
  { value: 'rarity', label: 'Sort: Rarity' },
  { value: 'value', label: 'Sort: Value' },
  { value: 'name', label: 'Sort: A–Z' },
  { value: 'raw', label: 'Sort: Bag Order' },
];

const FISH_BACKPACK_SORT_OPTIONS: ReadonlyArray<SortOptionSpec<BackpackSortMode>> = [
  { value: 'smart', label: 'Sort: Smart' },
  { value: 'weight', label: 'Sort: Weight' },
  { value: 'value', label: 'Sort: Gem Value' },
  { value: 'rarity', label: 'Sort: Rarity' },
  { value: 'qty', label: 'Sort: Qty' },
  { value: 'name', label: 'Sort: A–Z' },
  { value: 'raw', label: 'Sort: Bag Order' },
];

const BASE_WARDROBE_SORT_OPTIONS: ReadonlyArray<SortOptionSpec<WardrobeSortMode>> = [
  { value: 'equipped', label: 'Sort: Equipped' },
  { value: 'rarity', label: 'Sort: Rarity' },
  { value: 'socket', label: 'Sort: Socket' },
  { value: 'name', label: 'Sort: A–Z' },
];

const ROD_WARDROBE_SORT_OPTIONS: ReadonlyArray<SortOptionSpec<WardrobeSortMode>> = [
  { value: 'equipped', label: 'Sort: Equipped' },
  { value: 'handling', label: 'Sort: Handling Lv' },
  { value: 'rarity', label: 'Sort: Rarity' },
  { value: 'name', label: 'Sort: A–Z' },
];

function getStackBarFillClass(ratio: number): string {
  if (ratio >= 1) return 'bg-[#f5b942]';
  if (ratio >= 0.85) return 'bg-[#34d399]';
  return 'bg-[#38bdf8]';
}

function getDurabilityBarClass(ratio: number): string {
  if (ratio <= 0.25) return 'bg-[#f87171]';
  if (ratio <= 0.55) return 'bg-[#f5b942]';
  return 'bg-[#34d399]';
}

export const InventoryDrawerModal: React.FC<InventoryDrawerModalProps> = ({
  isPortrait,
  touchEnabled: _touchEnabled,
  role,
  gems,
  gameConfig,
  inventory,
  equipped,
  hotbarItemIds,
  selectedItemId,
  assignSlot,
  maxInventorySlots = MAX_INVENTORY_SLOTS,
  onSelectItem,
  onAssignHotbar,
  onChangeAssignSlot,
  onEquipWearable,
  onUseConsumable,
  onDropInventoryItem,
  onUpgradeInventorySlots,
  onAdminAction,
  onClose,
}) => {
  void _touchEnabled;

  const { width: viewportWidth, height: viewportHeight } = useViewportMetrics();
  const invLayout = useMemo(
    () =>
      resolvePlayerInventoryLayout(
        isPortrait ? 'portrait' : 'landscape',
        viewportWidth,
        viewportHeight
      ),
    [isPortrait, viewportWidth, viewportHeight]
  );

  // Persisted UI preferences & pinned item IDs
  const [uiPrefs, setUiPrefs] = useState(() => loadInventoryUiPrefs());
  const [pinnedItemIds, setPinnedItemIds] = useState<number[]>(() => loadPinnedItemIds());

  // Root layer: 'backpack' vs 'wardrobe'
  const [invView, setInvView] = useState<'backpack' | 'wardrobe'>('backpack');
  // Backpack compartment filter
  const [backpackCategory, setBackpackCategory] = useState<BackpackCategoryId>('all');
  // Collapsible shelf state (for All + Smart sort)
  const [collapsedShelves, setCollapsedShelves] = useState<Record<string, boolean>>({});
  // Collapsible search state
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Wardrobe alternating internal subpanel: 'worn_set' vs 'vault'
  const [wardrobeSubView, setWardrobeSubView] = useState<WardrobeSubView>('worn_set');
  // Wardrobe broad category tab inside Gear Vault
  const [wardrobeGroup, setWardrobeGroup] = useState<WardrobeGroupId>('all');
  // Wardrobe specific equipment socket filter (triggered when tapping any worn socket)
  const [wardrobeAssortmentSlot, setWardrobeAssortmentSlot] = useState<WardrobeCategoryKey | null>(
    null
  );

  const [confirmClearInv, setConfirmClearInv] = useState<boolean>(false);
  const [portraitSheet, setPortraitSheet] = useState<'details' | 'hotbar' | null>(null);
  const [selectedInvSlotKey, setSelectedInvSlotKey] = useState<{
    itemId: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  } | null>(null);
  const [lastSlotTap, setLastSlotTap] = useState<SlotTapRecord | null>(null);

  const pinnedSet = useMemo(() => new Set(pinnedItemIds), [pinnedItemIds]);

  const updateViewMode = (viewMode: InventoryViewMode) => {
    setUiPrefs((prev) => {
      const next = { ...prev, viewMode };
      saveInventoryUiPrefs(next);
      return next;
    });
  };

  const updateBackpackSort = (backpackSort: BackpackSortMode) => {
    setUiPrefs((prev) => {
      const next = { ...prev, backpackSort };
      saveInventoryUiPrefs(next);
      return next;
    });
  };

  const updateWardrobeSort = (wardrobeSort: WardrobeSortMode) => {
    setUiPrefs((prev) => {
      const next = { ...prev, wardrobeSort };
      saveInventoryUiPrefs(next);
      return next;
    });
  };

  const handleTogglePin = (itemId: number) => {
    setPinnedItemIds((prev) => {
      const next = togglePinnedItemId(prev, itemId);
      savePinnedItemIds(next);
      return next;
    });
  };

  const toggleShelfCollapsed = (shelfId: string) => {
    setCollapsedShelves((prev) => ({
      ...prev,
      [shelfId]: !prev[shelfId],
    }));
  };

  // Auto-dismiss transient Portrait drill-down sheets when rotating into Landscape side-by-side
  useEffect(() => {
    if (invLayout.useSideBySideBackpack && invView === 'backpack') {
      setPortraitSheet(null);
    }
    if (invLayout.useSideBySideWardrobe && invView === 'wardrobe') {
      setPortraitSheet(null);
    }
  }, [invLayout.useSideBySideBackpack, invLayout.useSideBySideWardrobe, invView]);

  // Keyboard parity: '/' opens search, 'Escape' dismisses search -> portrait sheet -> confirm -> modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        if (invView === 'wardrobe' && !invLayout.useSideBySideWardrobe) {
          setWardrobeSubView('vault');
        }
        setSearchOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        if (confirmClearInv) {
          e.preventDefault();
          setConfirmClearInv(false);
          return;
        }
        if (portraitSheet) {
          e.preventDefault();
          setPortraitSheet(null);
          return;
        }
        if (searchOpen || searchQuery.length > 0) {
          e.preventDefault();
          setSearchQuery('');
          setSearchOpen(false);
          return;
        }
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmClearInv,
    portraitSheet,
    searchOpen,
    searchQuery,
    invView,
    invLayout.useSideBySideWardrobe,
    onClose,
  ]);

  const bagSlotsUsed = countStandardBackpackSlots(inventory);
  const wardrobeSlotsUsed = countWardrobeSlots(inventory);
  const effectiveMaxInventorySlots = clampMaxInventorySlots(maxInventorySlots);
  const nextUpgradeCost = getNextInventoryUpgradeCost(effectiveMaxInventorySlots);
  const rodEquippedInHand = isFishingRodItem(equipped.hand);

  const activeAssortment: WardrobeCategoryKey | null =
    invView === 'wardrobe'
      ? wardrobeAssortmentSlot === 'bait' && !rodEquippedInHand
        ? null
        : wardrobeAssortmentSlot
      : null;

  const backpackCategoryCounts = useMemo(
    () => countBackpackSlotsByCategory(inventory),
    [inventory]
  );

  const wardrobeGroupCounts = useMemo(
    () => countWardrobeSlotsByGroup(inventory),
    [inventory]
  );

  const socketOwnedCounts = useMemo(() => {
    const map: Partial<Record<WardrobeCategoryKey, number>> = {};
    for (const slot of inventory) {
      if (slot.qty <= 0 || !getItemDef(slot.itemId)) continue;
      const cat = normalizeWardrobeSocket(getWardrobeSlotForItem(slot.itemId));
      if (cat) {
        map[cat] = (map[cat] ?? 0) + 1;
      }
    }
    return map;
  }, [inventory]);

  const targetHotbarIdx = clampAssignableHotbarSlot(assignSlot, hotbarItemIds.length);

  const hotbarSlotByItemId = useMemo(
    () => buildItemToHotbarSlotMap(hotbarItemIds),
    [hotbarItemIds]
  );

  // All valid candidate slots in the active root layer for resolving the inspected item
  const activeLayerSlots = useMemo(() => {
    return inventory.filter(
      (s) =>
        s.qty > 0 &&
        s.itemId !== ITEM_IDS.FIST &&
        s.itemId !== ITEM_IDS.WRENCH &&
        (invView === 'wardrobe'
          ? isWardrobeItem(s.itemId) || (rodEquippedInHand && isBaitItem(s.itemId))
          : isStandardBackpackItem(s.itemId))
    );
  }, [inventory, invView, rodEquippedInHand]);

  const activeSelectedSlot: InventorySlot | null = (() => {
    if (selectedInvSlotKey) {
      const exact = activeLayerSlots.find(
        (s) =>
          (selectedInvSlotKey.fishInstanceId &&
            s.fishInstanceId === selectedInvSlotKey.fishInstanceId) ||
          (selectedInvSlotKey.rodInstanceId &&
            s.rodInstanceId === selectedInvSlotKey.rodInstanceId) ||
          (!selectedInvSlotKey.fishInstanceId &&
            !selectedInvSlotKey.rodInstanceId &&
            s.itemId === selectedInvSlotKey.itemId)
      );
      if (exact) return exact;
    }
    if (
      invView === 'backpack' &&
      selectedItemId !== ITEM_IDS.FIST &&
      selectedItemId !== ITEM_IDS.WRENCH
    ) {
      const byId = activeLayerSlots.find((s) => s.itemId === selectedItemId);
      if (byId) return byId;
    }
    return null;
  })();

  const activeSelectedDef = activeSelectedSlot ? getItemDef(activeSelectedSlot.itemId) : undefined;
  const activeSelectedMeta = useMemo(
    () => (activeSelectedSlot ? resolveInventoryItemMeta(activeSelectedSlot, gameConfig) : null),
    [activeSelectedSlot, gameConfig]
  );
  const activeWardrobeCat = activeSelectedSlot
    ? normalizeWardrobeSocket(getWardrobeSlotForItem(activeSelectedSlot.itemId))
    : null;
  const activeIsEquippedInWardrobe = Boolean(
    activeSelectedSlot &&
      activeWardrobeCat &&
      equipped[activeWardrobeCat] === activeSelectedSlot.itemId
  );

  const activeWornCategories = rodEquippedInHand
    ? [...WARDROBE_EQUIP_CATEGORIES, { key: 'bait' as const, label: 'Bait' }]
    : WARDROBE_EQUIP_CATEGORIES;
  const equippedWornCount = activeWornCategories.reduce(
    (acc, cat) => (equipped[cat.key] ? acc + 1 : acc),
    0
  );

  const selectedAssignItemId =
    invView === 'backpack' &&
    activeSelectedSlot &&
    isHotbarAssignableItem(activeSelectedSlot.itemId)
      ? activeSelectedSlot.itemId
      : null;

  const handleDirectAssignToSlot = (slotIndex: number, itemId: number) => {
    if (!isHotbarAssignableItem(itemId)) return;
    const clampedSlot = clampAssignableHotbarSlot(slotIndex, hotbarItemIds.length);
    const res = applyDirectHotbarAssignment(hotbarItemIds, clampedSlot, itemId);
    onSelectItem(itemId);
    onAssignHotbar(clampedSlot, itemId);
    const nextTarget = resolveNextAutoAdvanceSlot(res.nextHotbar, clampedSlot);
    onChangeAssignSlot?.(nextTarget);
  };

  const assignBackpackSlotToHotbar = (itemId: number) => {
    handleDirectAssignToSlot(targetHotbarIdx, itemId);
  };

  const switchRootView = (targetView: 'backpack' | 'wardrobe') => {
    setConfirmClearInv(false);
    setPortraitSheet(null);
    setWardrobeAssortmentSlot(null);
    setSelectedInvSlotKey(null);
    setLastSlotTap(null);
    setSearchQuery('');
    setSearchOpen(false);
    setInvView(targetView);
    if (targetView === 'wardrobe') {
      setWardrobeSubView('worn_set');
    }
  };

  // Effective sort modes (gracefully handle category-specific sort options like Fish Weight or Rod Handling)
  const activeBackpackSortOptions =
    backpackCategory === 'fish_bait' ? FISH_BACKPACK_SORT_OPTIONS : BASE_BACKPACK_SORT_OPTIONS;
  const effectiveBackpackSort: BackpackSortMode =
    backpackCategory !== 'fish_bait' && uiPrefs.backpackSort === 'weight'
      ? 'smart'
      : uiPrefs.backpackSort;

  const isWardrobeRodContext = wardrobeGroup === 'tools_rods' || activeAssortment === 'hand';
  const activeWardrobeSortOptions = isWardrobeRodContext
    ? ROD_WARDROBE_SORT_OPTIONS
    : BASE_WARDROBE_SORT_OPTIONS;
  const effectiveWardrobeSort: WardrobeSortMode =
    !isWardrobeRodContext && uiPrefs.wardrobeSort === 'handling'
      ? 'equipped'
      : uiPrefs.wardrobeSort;

  // Docked 3-Zone Item Passport Card (Landscape left pane or Portrait Details Sheet)
  const renderPassport = (mode: 'panel' | 'sheet' = 'panel') => (
    <InventoryItemPassport
      mode={mode}
      invView={invView}
      role={role}
      gameConfig={gameConfig}
      activeSelectedSlot={activeSelectedSlot}
      activeIsEquippedInWardrobe={activeIsEquippedInWardrobe}
      activeWardrobeCat={activeWardrobeCat}
      rodEquippedInHand={rodEquippedInHand}
      targetHotbarIdx={targetHotbarIdx}
      hotbarSlotByItemId={hotbarSlotByItemId}
      isPinned={Boolean(activeSelectedSlot && pinnedSet.has(activeSelectedSlot.itemId))}
      onTogglePin={handleTogglePin}
      onAssignToHotbar={assignBackpackSlotToHotbar}
      onUseConsumable={onUseConsumable}
      onEquipWearable={onEquipWearable}
      onDropItem={(slot) =>
        onDropInventoryItem?.({
          itemId: slot.itemId,
          qty: slot.qty,
          rodInstanceId: slot.rodInstanceId,
          fishInstanceId: slot.fishInstanceId,
        })
      }
      onAdminDeleteSlot={(slot) =>
        onAdminAction({
          action: 'delete_inventory_slot',
          itemId: slot.itemId,
          rodInstanceId: slot.rodInstanceId,
          fishInstanceId: slot.fishInstanceId,
        })
      }
      onCloseAfterUse={onClose}
      onAfterEquipBait={() => setWardrobeAssortmentSlot(null)}
      onCloseSheet={() => setPortraitSheet(null)}
    />
  );

  // Compact Portrait / Narrow Selected Item Quick Bar (shows plain-English Role Tag immediately!)
  const renderCompactSelectionQuickBar = () => {
    const showUseBtn = Boolean(
      activeSelectedDef &&
        activeSelectedDef.category === 'consumable' &&
        !isBaitItem(activeSelectedDef.id) &&
        !isShifterOrbItem(activeSelectedDef.id)
    );
    const showEquipBtn = Boolean(
      activeSelectedSlot &&
        ((invView === 'wardrobe' && activeWardrobeCat) ||
          (invView === 'backpack' && isBaitItem(activeSelectedSlot.itemId) && rodEquippedInHand))
    );
    const showAssignHotbarBtn = Boolean(
      invView === 'backpack' &&
        activeSelectedSlot &&
        isHotbarAssignableItem(activeSelectedSlot.itemId)
    );
    const activeAssignedSlotNum = activeSelectedSlot
      ? (hotbarSlotByItemId.get(activeSelectedSlot.itemId) ?? null)
      : null;
    const isInTargetHotbarSlot = activeAssignedSlotNum === targetHotbarIdx + 1;
    const activeIsPinned = Boolean(activeSelectedSlot && pinnedSet.has(activeSelectedSlot.itemId));

    return (
      <div
        data-testid={
          portraitSheet === 'details' ? 'inventory-quick-bar' : 'inventory-selected-item-info'
        }
        className="w-full shrink-0 rounded-[9px] border border-[#38bdf8]/65 bg-gradient-to-b from-[#0b1f3a]/96 to-[#071426]/96 px-2.5 py-2 flex items-center justify-between gap-2 shadow-[inset_0_1px_0_rgba(186,230,253,0.18)]"
      >
        {activeSelectedSlot && activeSelectedDef && activeSelectedMeta ? (
          <>
            <button
              type="button"
              onClick={() => setPortraitSheet('details')}
              className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
            >
              <div
                className={`w-9 h-9 rounded-[7px] border flex items-center justify-center shrink-0 ${activeSelectedMeta.rarityTheme.pedestalClass}`}
              >
                <img
                  src={getItemIconUrl(activeSelectedSlot.itemId)}
                  alt={activeSelectedDef.name}
                  className="w-6 h-6 pixelated object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-[11px] font-bold text-[#ecf6ff] truncate">
                    {activeSelectedDef.name}
                  </span>
                  {!isFishItem(activeSelectedSlot.itemId) &&
                    (activeSelectedDef.stackLimit ?? 1) > 1 && (
                      <span className="text-[10px] font-mono-num font-bold text-[#7dd3fc] shrink-0">
                        ×{formatHudNumber(activeSelectedSlot.qty)}
                      </span>
                    )}
                </div>
                <div
                  data-testid="portrait-quick-role"
                  className="text-[9.5px] font-medium text-[#9cc4ea] truncate"
                >
                  {activeSelectedMeta.roleLabel}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="portrait-quick-pin-btn"
                aria-pressed={activeIsPinned}
                aria-label={
                  activeIsPinned
                    ? `Unpin ${activeSelectedDef.name}`
                    : `Pin ${activeSelectedDef.name}`
                }
                onClick={() => handleTogglePin(activeSelectedSlot.itemId)}
                className={`min-w-[32px] min-h-[36px] rounded-[7px] border flex items-center justify-center cursor-pointer transition-colors ${
                  activeIsPinned
                    ? 'bg-[#362207] border-[#f5b942] text-[#fde68a]'
                    : 'bg-[#081529] border-[#2c537e] text-[#7ea6cc] hover:text-[#fde68a]'
                }`}
              >
                <Star className="w-3.5 h-3.5" fill={activeIsPinned ? 'currentColor' : 'none'} />
              </button>

              {showAssignHotbarBtn && (
                <button
                  type="button"
                  data-testid={
                    portraitSheet === 'details' ? undefined : 'inventory-assign-hotbar-btn'
                  }
                  onClick={() => assignBackpackSlotToHotbar(activeSelectedSlot.itemId)}
                  className={`min-h-[36px] px-2 py-1 rounded-[7px] border text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                    isInTargetHotbarSlot
                      ? 'bg-[#064e3b] border-[#34d399] text-[#a7f3d0]'
                      : 'bg-[#0284c7] hover:bg-[#0369a1] border-[#7dd3fc] text-white'
                  }`}
                >
                  {isInTargetHotbarSlot
                    ? `#${activeAssignedSlotNum}`
                    : `Slot #${targetHotbarIdx + 1}`}
                </button>
              )}
              {showUseBtn && (
                <button
                  type="button"
                  data-testid={portraitSheet === 'details' ? undefined : 'use-consumable-btn'}
                  onClick={() => {
                    onUseConsumable(activeSelectedDef.id);
                    onClose();
                  }}
                  className="pixel-btn pixel-btn-emerald !min-h-[36px] !py-1 !px-2.5 !text-[10px] whitespace-nowrap"
                >
                  Use
                </button>
              )}
              {showEquipBtn && (
                <button
                  type="button"
                  data-testid={portraitSheet === 'details' ? undefined : 'wardrobe-info-equip-btn'}
                  onClick={() => {
                    onEquipWearable(activeSelectedSlot.itemId);
                    if (activeWardrobeCat === 'bait' && !activeIsEquippedInWardrobe) {
                      setWardrobeAssortmentSlot(null);
                    }
                  }}
                  className={`pixel-btn !min-h-[36px] !py-1 !px-2.5 !text-[10px] whitespace-nowrap ${
                    activeIsEquippedInWardrobe ? 'pixel-btn-gold' : 'pixel-btn-primary'
                  }`}
                >
                  {activeIsEquippedInWardrobe ? 'Unequip' : 'Equip'}
                </button>
              )}
              <button
                type="button"
                data-testid="inventory-open-details-sheet"
                onClick={() => setPortraitSheet('details')}
                title="Open Item Passport & Drop/Delete Actions"
                className="min-h-[36px] px-2 py-1 rounded-[7px] border border-[#2c537e] bg-[#102342] hover:border-[#38bdf8] text-[#bae6fd] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Info size={12} />
                <span>Info</span>
              </button>
              {invView === 'backpack' && (
                <button
                  type="button"
                  data-testid="inventory-open-hotbar-sheet"
                  onClick={() => setPortraitSheet('hotbar')}
                  title="Assign Toolbar Slots #2–#5"
                  className="min-h-[36px] px-2 py-1 rounded-[7px] border border-[#38bdf8]/60 bg-[#0b2748] hover:bg-[#133b68] text-[#7dd3fc] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <LayoutGrid size={12} />
                  <span>#2–5</span>
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10.5px] text-[#96b7d8] min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
              <span className="truncate">
                {invView === 'wardrobe'
                  ? 'Tap any gear slot to inspect · Double-tap to equip'
                  : 'Tap any slot for its Passport · Double-tap to equip'}
              </span>
            </div>
            {invView === 'backpack' && (
              <button
                type="button"
                data-testid="inventory-open-hotbar-sheet"
                onClick={() => setPortraitSheet('hotbar')}
                className="min-h-[34px] px-2.5 py-1 rounded-[7px] border border-[#38bdf8]/60 bg-[#0b2748] hover:bg-[#133b68] text-[#7dd3fc] text-[10px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <LayoutGrid size={12} />
                <span>Toolbar #2–5</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // Shared single-slot renderer for Backpack Grid Tiles & Detail List Rows
  const renderBackpackSlotItem = (slot: InventorySlot, slotIdx: number, mode: InventoryViewMode) => {
    const def = getItemDef(slot.itemId);
    if (!def) return null;
    const meta = resolveInventoryItemMeta(slot, gameConfig);
    const slotUniqueKey = slot.fishInstanceId ?? slot.rodInstanceId ?? `bag-${slot.itemId}`;
    const isExactSelectedSlot = Boolean(
      activeSelectedSlot &&
        ((slot.fishInstanceId && activeSelectedSlot.fishInstanceId === slot.fishInstanceId) ||
          (!slot.fishInstanceId && activeSelectedSlot.itemId === slot.itemId))
    );
    const isSelected =
      slot.fishInstanceId || slot.rodInstanceId
        ? isExactSelectedSlot
        : isExactSelectedSlot || selectedItemId === slot.itemId;
    const isFish = isFishItem(slot.itemId);
    const isBait = isBaitItem(slot.itemId);
    const isStackable = !isFish && (def.stackLimit ?? 1) > 1;
    const isEquippedBait = isBait && rodEquippedInHand && equipped.bait === slot.itemId;
    const isPinned = pinnedSet.has(slot.itemId);
    const fishSpecies = isFish
      ? getFishSpeciesProfile(slot.itemId, gameConfig.fishing?.system)
      : null;
    const fishWeightStr = isFish
      ? formatFishWeight(slot.fishWeightGrams ?? fishSpecies?.minWeightGrams ?? 500)
      : null;
    const fishSizeBadge = isFish ? getFishSizeBadgeSpec(slot.fishSizeTier) : null;
    const fishScale = isFish ? getFishVisualScale(slot.fishSizeTier) : 1;
    const fishGemVal = isFish
      ? getIndividualFishGemValue(
          slot.itemId,
          slot.fishWeightGrams,
          slot.fishGemValue,
          gameConfig.fishing?.system
        )
      : null;
    const assignedSlotNum = hotbarSlotByItemId.get(slot.itemId) ?? null;

    const handleSlotClick = () => {
      const tapRes = resolveSlotTapIntent(lastSlotTap, slotUniqueKey, Date.now());
      setLastSlotTap(tapRes.nextTap);
      setSelectedInvSlotKey({
        itemId: slot.itemId,
        rodInstanceId: slot.rodInstanceId,
        fishInstanceId: slot.fishInstanceId,
      });

      if (tapRes.intent === 'quick_action') {
        if (isBait && rodEquippedInHand) {
          onEquipWearable(slot.itemId);
        } else if (def.category === 'consumable' && !isBait && !isShifterOrbItem(def.id)) {
          onUseConsumable(def.id);
          onClose();
        } else if (!isWearableHandTool(slot.itemId)) {
          assignBackpackSlotToHotbar(slot.itemId);
        }
      }
    };

    if (mode === 'list') {
      return (
        <div
          key={slot.fishInstanceId ?? slot.rodInstanceId ?? `${slot.itemId}-${slotIdx}`}
          className={`relative rounded-[8px] border flex items-center gap-2 px-2 py-1.5 transition-colors overflow-hidden ${
            isEquippedBait
              ? 'bg-[#0b2e2e] border-[#34d399]'
              : isSelected
                ? 'bg-[#0c3559] border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.24)]'
                : `bg-[#081529]/92 ${meta.rarityTheme.borderClass} hover:border-[#38bdf8]`
          }`}
        >
          <button
            type="button"
            data-testid={
              slot.fishInstanceId
                ? `backpack-fish-${slot.fishInstanceId}`
                : `backpack-slot-${slot.itemId}`
            }
            aria-label={def.name}
            onClick={handleSlotClick}
            className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer select-none focus-visible:outline-none"
          >
            <div
              className={`relative w-9 h-9 rounded-[7px] border flex items-center justify-center shrink-0 ${meta.rarityTheme.pedestalClass}`}
            >
              <img
                src={getItemIconUrl(slot.itemId)}
                alt={def.name}
                className="w-6 h-6 pixelated object-contain"
                style={isFish ? { transform: `scale(${fishScale})` } : undefined}
                referrerPolicy="no-referrer"
              />
              {meta.gridTag && (
                <span
                  className={`absolute -bottom-0.5 -right-0.5 px-0.5 rounded-[2px] border text-[6.5px] font-bold leading-none ${meta.gridTag.badgeClass}`}
                >
                  {meta.gridTag.code}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-bold text-[#ecf6ff] truncate">{def.name}</span>
                {assignedSlotNum !== null && (
                  <span
                    data-testid={`backpack-slot-hotbar-badge-${slot.itemId}`}
                    className="px-1 rounded-[3px] bg-[#064e3b]/95 border border-[#34d399]/75 text-[8px] font-mono-num font-bold text-[#a7f3d0] leading-tight shrink-0"
                  >
                    #{assignedSlotNum}
                  </span>
                )}
                {isFish && fishSizeBadge && (
                  <span
                    data-testid={`fish-slot-size-${slot.fishInstanceId ?? slot.itemId}`}
                    className={`px-1 rounded-[3px] border text-[7.5px] font-bold leading-tight shrink-0 ${fishSizeBadge.badgeClass}`}
                  >
                    {fishSizeBadge.code}
                  </span>
                )}
              </div>
              <div className="text-[9.5px] text-[#96b7d8] truncate">
                <span className={`font-semibold ${meta.rarityTheme.textClass}`}>
                  {meta.roleLabel}
                </span>
                {' · '}
                <span>{meta.shortSubtitle}</span>
              </div>
            </div>

            <div className="flex flex-col items-end justify-center shrink-0 pl-1">
              {isStackable && (
                <span
                  data-testid={`backpack-slot-qty-${slot.itemId}`}
                  className="text-[10.5px] font-mono-num font-bold text-[#ecf6ff]"
                >
                  ×{formatHudNumber(slot.qty)}
                </span>
              )}
              {isFish && fishWeightStr && (
                <span
                  data-testid={`fish-slot-weight-${slot.fishInstanceId ?? slot.itemId}`}
                  className="text-[10px] font-mono-num font-bold text-[#6ee7b7]"
                >
                  {fishWeightStr}
                </span>
              )}
              {isFish && fishGemVal !== null && (
                <span className="text-[9px] font-mono-num font-bold text-[#fde68a]">
                  {formatHudNumber(fishGemVal)}g
                </span>
              )}
              {meta.stackFillRatio !== null && (
                <div className="w-11 h-[3px] mt-0.5 rounded-full bg-[#040c18] overflow-hidden">
                  <div
                    className={`h-full ${getStackBarFillClass(meta.stackFillRatio)}`}
                    style={{ width: `${Math.max(8, Math.round(meta.stackFillRatio * 100))}%` }}
                  />
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            data-testid={`list-pin-btn-${slot.itemId}`}
            aria-pressed={isPinned}
            aria-label={isPinned ? `Unpin ${def.name}` : `Pin ${def.name}`}
            onClick={() => handleTogglePin(slot.itemId)}
            className={`w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              isPinned
                ? 'bg-[#362207] border-[#f5b942] text-[#fde68a]'
                : 'bg-[#061224] border-[#213e60] text-[#5e83a8] hover:border-[#f5b942]/70 hover:text-[#fde68a]'
            }`}
          >
            <Star className="w-3 h-3" fill={isPinned ? 'currentColor' : 'none'} />
          </button>
        </div>
      );
    }

    // Compact Grid Tile with Rarity Rim, Corner Disambiguation Badge, Pin Star & Stack Fullness Bar
    return (
      <button
        key={slot.fishInstanceId ?? slot.rodInstanceId ?? `${slot.itemId}-${slotIdx}`}
        type="button"
        data-testid={
          slot.fishInstanceId
            ? `backpack-fish-${slot.fishInstanceId}`
            : `backpack-slot-${slot.itemId}`
        }
        aria-label={`${def.name} (${meta.roleLabel})`}
        title={`${def.name} — ${meta.roleLabel}`}
        onClick={handleSlotClick}
        className={`relative h-[60px] sm:h-[66px] w-full min-w-0 rounded-[8px] border flex items-center justify-center p-1.5 cursor-pointer transition-[border-color,background-color,transform] active:scale-[0.97] overflow-hidden select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
          isEquippedBait
            ? 'bg-[#0b2e2e] border-[#34d399]'
            : isSelected
              ? 'bg-[#0c3559] border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.28)]'
              : `bg-[#091529]/90 ${meta.rarityTheme.borderClass} hover:border-[#38bdf8] hover:bg-[#0d203d]`
        }`}
      >
        <img
          src={getItemIconUrl(slot.itemId)}
          alt={def.name}
          className="w-8 h-8 sm:w-9 sm:h-9 object-contain pixelated shrink-0"
          style={isFish ? { transform: `scale(${fishScale})` } : undefined}
          referrerPolicy="no-referrer"
        />

        {/* Top-Left: Hotbar #badge */}
        {assignedSlotNum !== null && (
          <span
            data-testid={`backpack-slot-hotbar-badge-${slot.itemId}`}
            className="absolute top-0.5 left-0.5 px-1 rounded-[3px] bg-[#064e3b]/95 border border-[#34d399]/75 text-[8px] font-mono-num font-bold text-[#a7f3d0] leading-tight"
          >
            #{assignedSlotNum}
          </span>
        )}

        {/* Top-Right: Pin Star &/or Disambiguation Tag (BG, SEED, USE, LOCK, MACH, etc.) */}
        {(isPinned || meta.gridTag) && (
          <div className="absolute top-0.5 right-0.5 flex items-center gap-0.5 pointer-events-none">
            {isPinned && (
              <span
                data-testid={`backpack-slot-pin-${slot.itemId}`}
                className="w-3.5 h-3.5 rounded-[3px] bg-[#362207]/95 border border-[#f5b942]/80 flex items-center justify-center text-[#fde68a]"
              >
                <Star className="w-2 h-2" fill="currentColor" />
              </span>
            )}
            {meta.gridTag && (
              <span
                data-testid={`backpack-slot-tag-${slot.itemId}`}
                className={`px-1 rounded-[3px] border text-[7px] font-bold leading-tight ${meta.gridTag.badgeClass}`}
              >
                {meta.gridTag.code}
              </span>
            )}
          </div>
        )}

        {/* Fish Size + Weight Strip */}
        {isFish && fishWeightStr && fishSizeBadge && (
          <span
            data-testid={`fish-slot-weight-${slot.fishInstanceId ?? slot.itemId}`}
            className="absolute bottom-0.5 inset-x-0.5 flex items-center justify-center gap-0.5 px-0.5 rounded-[2px] bg-[#040c18]/88 text-[8px] font-mono-num font-bold leading-tight"
          >
            <span
              data-testid={`fish-slot-size-${slot.fishInstanceId ?? slot.itemId}`}
              className={`px-0.5 rounded-[2px] border text-[7px] font-bold leading-none ${fishSizeBadge.badgeClass}`}
            >
              {fishSizeBadge.code}
            </span>
            <span className="text-[#6ee7b7] truncate">{fishWeightStr}</span>
          </span>
        )}

        {/* Stack Quantity Pill */}
        {isStackable && (
          <span
            data-testid={`backpack-slot-qty-${slot.itemId}`}
            className="absolute bottom-1 right-1 px-1 rounded-[3px] bg-[#040c18]/90 text-[9px] font-mono-num font-bold text-[#ecf6ff] leading-tight"
          >
            {formatHudNumber(slot.qty)}
          </span>
        )}

        {/* Visual Stack Fullness Bar (2px recessed bottom hairline) */}
        {meta.stackFillRatio !== null && (
          <div
            data-testid={`backpack-slot-fillbar-${slot.itemId}`}
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#040c18]/90 pointer-events-none"
          >
            <div
              className={`h-full ${getStackBarFillClass(meta.stackFillRatio)}`}
              style={{ width: `${Math.max(6, Math.round(meta.stackFillRatio * 100))}%` }}
            />
          </div>
        )}

        {/* Durability Hairline for damaged unstackable items */}
        {meta.stackFillRatio === null && meta.durabilityRatio !== null && meta.durabilityRatio < 1 && (
          <div
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#040c18]/90 pointer-events-none"
          >
            <div
              className={`h-full ${getDurabilityBarClass(meta.durabilityRatio)}`}
              style={{ width: `${Math.max(6, Math.round(meta.durabilityRatio * 100))}%` }}
            />
          </div>
        )}
      </button>
    );
  };

  // Active Stage for Backpack (Compartments + Management Bar + Collapsible Shelves / Grid / List)
  const renderBackpackStage = () => {
    const categoryFiltered = filterBackpackSlotsByCategory(inventory, backpackCategory);
    const trimmedQuery = searchQuery.trim();
    const searchFiltered = trimmedQuery
      ? categoryFiltered.filter((s) => matchesInventorySearch(s, trimmedQuery, gameConfig))
      : categoryFiltered;
    const sortedSlots = sortBackpackSlots(searchFiltered, {
      sortMode: effectiveBackpackSort,
      pinnedIds: pinnedItemIds,
      gameConfig,
    });

    const useCollapsibleShelves =
      backpackCategory === 'all' &&
      effectiveBackpackSort === 'smart' &&
      trimmedQuery.length === 0;

    const shelves = useCollapsibleShelves
      ? groupBackpackSlotsIntoShelves(sortedSlots, pinnedItemIds)
      : [];

    const emptyBagCount =
      backpackCategory === 'all' && trimmedQuery.length === 0 && uiPrefs.viewMode === 'grid'
        ? Math.max(0, effectiveMaxInventorySlots - sortedSlots.length)
        : 0;

    const totalFlatGridCells =
      backpackCategory === 'all' && trimmedQuery.length === 0
        ? Math.max(effectiveMaxInventorySlots, sortedSlots.length)
        : Math.max(
            invLayout.backpackCols * 2,
            Math.ceil(Math.max(1, sortedSlots.length) / invLayout.backpackCols) *
              invLayout.backpackCols
          );

    return (
      <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
        {/* Category Compartment Bar */}
        <div
          data-testid="backpack-category-tabs"
          className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0 no-scrollbar"
        >
          {BACKPACK_CATEGORY_SPECS.map((cat) => {
            const isActive = backpackCategory === cat.id;
            const count = backpackCategoryCounts[cat.id];
            const isEmpty = cat.id !== 'all' && count === 0 && !isActive;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`backpack-cat-${cat.id}`}
                aria-pressed={isActive}
                onClick={() => setBackpackCategory(cat.id)}
                className={`shrink-0 min-h-[30px] px-2 py-1 rounded-[7px] border text-[10px] font-bold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff] shadow-[0_0_8px_rgba(56,189,248,0.25)]'
                    : isEmpty
                      ? 'bg-[#061020]/70 border-[#1c3554] text-[#5f82a8] hover:border-[#38bdf8]/50 hover:text-[#96b7d8]'
                      : 'bg-[#081529]/90 border-[#24456b] text-[#96b7d8] hover:border-[#38bdf8]/70 hover:text-[#ecf6ff]'
                }`}
              >
                <span>{cat.shortLabel}</span>
                <span
                  className={`px-1 py-0.2 rounded-[4px] font-mono-num text-[8.5px] ${
                    isActive
                      ? 'bg-[#061c33] text-[#7dd3fc]'
                      : 'bg-[#050e1c] text-[#7ea6cc]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Management Bar: Collapsible Search + Context Sort + Grid/List Toggle */}
        <InventoryManagementBar
          scope="backpack"
          searchQuery={searchQuery}
          searchOpen={searchOpen}
          onToggleSearchOpen={setSearchOpen}
          onChangeSearchQuery={setSearchQuery}
          sortMode={effectiveBackpackSort}
          sortOptions={activeBackpackSortOptions}
          onChangeSortMode={updateBackpackSort}
          viewMode={uiPrefs.viewMode}
          onChangeViewMode={updateViewMode}
          matchCount={sortedSlots.length}
        />

        {/* Scrollable Primary Inventory Stage */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {trimmedQuery.length > 0 && sortedSlots.length === 0 ? (
            <div
              data-testid="backpack-search-empty"
              className="h-full min-h-[140px] rounded-[9px] border border-[#24456b]/70 bg-[#061020]/70 flex flex-col items-center justify-center gap-2 p-4 text-center"
            >
              <span className="text-xs font-bold text-[#96b7d8]">
                No items matching &ldquo;{trimmedQuery}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                className="px-2.5 py-1 rounded-[6px] border border-[#38bdf8]/70 bg-[#0b2748] hover:bg-[#133b68] text-[10px] font-bold text-[#bae6fd] cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          ) : backpackCategory !== 'all' && sortedSlots.length === 0 ? (
            <div className="h-full min-h-[140px] rounded-[9px] border border-[#24456b]/70 bg-[#061020]/70 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
              <span className="text-xs font-bold text-[#96b7d8]">
                No items in this compartment yet
              </span>
              <button
                type="button"
                onClick={() => setBackpackCategory('all')}
                className="px-2.5 py-1 rounded-[6px] border border-[#38bdf8]/70 bg-[#0b2748] text-[10px] font-bold text-[#bae6fd] cursor-pointer"
              >
                Show All Backpack Slots
              </button>
            </div>
          ) : sortedSlots.length === 0 && uiPrefs.viewMode === 'list' ? (
            <div className="h-full min-h-[140px] rounded-[9px] border border-[#24456b]/70 bg-[#061020]/70 flex flex-col items-center justify-center gap-1 p-4 text-center">
              <span className="text-xs font-bold text-[#96b7d8]">Your Backpack is empty</span>
              <span className="text-[10px] text-[#6c92b8]">
                Mine blocks, harvest crops, or visit the Gem Store to fill your bag.
              </span>
            </div>
          ) : useCollapsibleShelves ? (
            <div
              data-testid={uiPrefs.viewMode === 'list' ? 'backpack-list' : 'backpack-grid'}
              className="flex flex-col gap-2 pb-1"
            >
              {shelves.map((shelf) => {
                const isCollapsed = Boolean(collapsedShelves[shelf.id]);
                const isPinnedShelf = shelf.id === 'pinned';
                return (
                  <section
                    key={shelf.id}
                    data-testid={`backpack-shelf-${shelf.id}`}
                    className="flex flex-col gap-1.5"
                  >
                    <button
                      type="button"
                      data-testid={`backpack-shelf-toggle-${shelf.id}`}
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleShelfCollapsed(shelf.id)}
                      className={`w-full min-h-[26px] px-2 py-0.5 rounded-[6px] border flex items-center justify-between gap-2 text-[9.5px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                        isPinnedShelf
                          ? 'bg-[#2b1a06]/85 border-[#f5b942]/65 text-[#fde68a] hover:border-[#f5b942]'
                          : 'bg-[#071529]/90 border-[#213e60] text-[#8cb4dc] hover:border-[#38bdf8]/70 hover:text-[#ecf6ff]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        {isCollapsed ? (
                          <ChevronRight className="w-3 h-3 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3 h-3 shrink-0" />
                        )}
                        {isPinnedShelf && (
                          <Star className="w-3 h-3 text-[#f5b942] shrink-0" fill="currentColor" />
                        )}
                        <span className="truncate">{shelf.label}</span>
                      </span>
                      <span className="px-1.5 py-0.2 rounded-[4px] bg-[#040c18]/80 font-mono-num text-[9px] text-[#7dd3fc] shrink-0">
                        {shelf.slots.length}
                      </span>
                    </button>

                    {!isCollapsed &&
                      (uiPrefs.viewMode === 'list' ? (
                        <div className="flex flex-col gap-1">
                          {shelf.slots.map((slot, idx) =>
                            renderBackpackSlotItem(slot, idx, 'list')
                          )}
                        </div>
                      ) : (
                        <div className={`grid ${invLayout.backpackGridClass} content-start`}>
                          {shelf.slots.map((slot, idx) =>
                            renderBackpackSlotItem(slot, idx, 'grid')
                          )}
                        </div>
                      ))}
                  </section>
                );
              })}

              {/* Remaining Empty Capacity Slots in All + Grid Mode */}
              {emptyBagCount > 0 && (
                <section className="flex flex-col gap-1.5">
                  {shelves.length > 0 && (
                    <div className="px-2 py-0.5 rounded-[6px] bg-[#050e1c]/80 border border-[#1a3252]/70 flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-[#6285aa]">
                      <span>Open Capacity</span>
                      <span className="font-mono-num">{emptyBagCount} free</span>
                    </div>
                  )}
                  <div className={`grid ${invLayout.backpackGridClass} content-start`}>
                    {Array.from({ length: emptyBagCount }, (_, emptyIdx) => (
                      <div
                        key={`empty-slot-${emptyIdx}`}
                        data-testid={`backpack-empty-slot-${sortedSlots.length + emptyIdx}`}
                        aria-hidden="true"
                        className="alteria-empty-slot h-[60px] sm:h-[66px] w-full"
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : uiPrefs.viewMode === 'list' ? (
            <div data-testid="backpack-list" className="flex flex-col gap-1 pb-1">
              {sortedSlots.map((slot, idx) => renderBackpackSlotItem(slot, idx, 'list'))}
            </div>
          ) : (
            <div
              data-testid="backpack-grid"
              className={`grid ${invLayout.backpackGridClass} content-start pb-1`}
            >
              {Array.from({ length: totalFlatGridCells }, (_, slotIdx) => {
                const slot = sortedSlots[slotIdx] ?? null;
                if (!slot) {
                  return (
                    <div
                      key={`empty-slot-${slotIdx}`}
                      data-testid={`backpack-empty-slot-${slotIdx}`}
                      aria-hidden="true"
                      className="alteria-empty-slot h-[60px] sm:h-[66px] w-full"
                    />
                  );
                }
                return renderBackpackSlotItem(slot, slotIdx, 'grid');
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Active Stage for Wardrobe (Side-by-Side Worn Set + Gear Vault in Wide Landscape; Alternating in Short/Portrait)
  const renderWardrobeStage = (sideBySideMode = false) => {
    const visibleWardrobeGroups = WARDROBE_GROUP_SPECS.filter(
      (g) => g.id !== 'bait' || rodEquippedInHand || activeAssortment === 'bait'
    );

    const baseWardrobe = filterWardrobeVaultSlots(inventory, {
      group: wardrobeGroup,
      socketFilter: activeAssortment,
    });
    const trimmedQuery = searchQuery.trim();
    const searchFilteredWardrobe = trimmedQuery
      ? baseWardrobe.filter((s) => matchesInventorySearch(s, trimmedQuery, gameConfig))
      : baseWardrobe;
    const filteredWardrobe = sortWardrobeSlots(searchFilteredWardrobe, {
      sortMode: effectiveWardrobeSort,
      equipped,
      pinnedIds: pinnedItemIds,
    });

    const equippedInFilteredSocketId = activeAssortment ? equipped[activeAssortment] : undefined;
    const equippedInFilteredSocketDef = equippedInFilteredSocketId
      ? getItemDef(equippedInFilteredSocketId)
      : undefined;

    // Count duplicates so two or more items of the same kind receive distinct #1, #2 labels
    const itemTotals = new Map<number, number>();
    for (const s of filteredWardrobe) {
      itemTotals.set(s.itemId, (itemTotals.get(s.itemId) ?? 0) + 1);
    }
    const itemSeen = new Map<number, number>();

    const totalWardrobeGridSlots =
      trimmedQuery.length > 0 ||
      activeAssortment === 'bait' ||
      wardrobeGroup !== 'all' ||
      activeAssortment !== null
        ? Math.max(
            invLayout.wardrobeCols * 2,
            Math.ceil(Math.max(1, filteredWardrobe.length) / invLayout.wardrobeCols) *
              invLayout.wardrobeCols
          )
        : Math.max(MAX_WARDROBE_SLOTS, filteredWardrobe.length);

    const handleSocketSelect = (slotKey: WardrobeCategoryKey, equippedId?: number) => {
      const targetGroup = getWardrobeGroupForSocket(slotKey);
      setWardrobeAssortmentSlot(slotKey);
      setWardrobeGroup(targetGroup);
      if (equippedId) {
        const matchingSlot = inventory.find((s) => s.qty > 0 && s.itemId === equippedId);
        setSelectedInvSlotKey({
          itemId: equippedId,
          rodInstanceId: matchingSlot?.rodInstanceId,
          fishInstanceId: matchingSlot?.fishInstanceId,
        });
      } else {
        const firstCandidate = filterWardrobeVaultSlots(inventory, {
          group: targetGroup,
          socketFilter: slotKey,
        })[0];
        setSelectedInvSlotKey(
          firstCandidate
            ? {
                itemId: firstCandidate.itemId,
                rodInstanceId: firstCandidate.rodInstanceId,
                fishInstanceId: firstCandidate.fishInstanceId,
              }
            : null
        );
      }
      if (!sideBySideMode) {
        setWardrobeSubView('vault');
      }
    };

    const wornSetNode = (
      <WardrobeWornSetView
        equipped={equipped}
        activeAssortmentSlot={activeAssortment}
        socketOwnedCounts={socketOwnedCounts}
        isPortrait={isPortrait}
        compact={sideBySideMode}
        onSelectEmptySlot={(slotKey) => handleSocketSelect(slotKey, undefined)}
        onSelectSocket={(slotKey, equippedId) => handleSocketSelect(slotKey, equippedId)}
        onUnequipSlot={(slotKey, itemId) => {
          onEquipWearable(itemId);
          if (slotKey === 'hand') {
            setWardrobeAssortmentSlot(null);
          }
        }}
      />
    );

    const gearVaultNode = (
      <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
        {/* Active Socket / Category Context Bar */}
        <div className="hud-subpanel px-2 py-1.5 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 min-w-0">
              {!sideBySideMode && (
                <button
                  type="button"
                  data-testid="wardrobe-assortment-back-btn"
                  onClick={() => {
                    setWardrobeAssortmentSlot(null);
                    setWardrobeSubView('worn_set');
                  }}
                  className="min-h-[30px] px-2 py-0.5 rounded-[6px] border border-[#38bdf8]/75 bg-[#0b2748] hover:bg-[#133b68] text-[10px] font-bold text-[#bae6fd] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  ← Worn Set
                </button>
              )}

              <span className="text-[10px] font-bold text-[#ecf6ff] truncate">
                {activeAssortment === 'bait'
                  ? 'Acceptable Baits · Tap to inspect · Double-tap to Equip'
                  : activeAssortment
                    ? `${SOCKET_LABELS[activeAssortment]} Socket Gear (${filteredWardrobe.length})`
                    : 'Gear Vault · Tap to inspect · Double-tap to Equip'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeAssortment && equippedInFilteredSocketId && equippedInFilteredSocketDef && (
                <button
                  type="button"
                  data-testid="wardrobe-socket-banner-unequip-btn"
                  onClick={() => onEquipWearable(equippedInFilteredSocketId)}
                  className="min-h-[28px] px-2 py-0.5 rounded-[6px] border border-[#f5b942]/80 bg-[#3b2506]/90 hover:bg-[#523409] text-[9.5px] font-bold text-[#fde68a] cursor-pointer whitespace-nowrap"
                >
                  Unequip {equippedInFilteredSocketDef.name}
                </button>
              )}

              {activeAssortment && (
                <button
                  type="button"
                  data-testid="wardrobe-clear-socket-filter-btn"
                  onClick={() => {
                    setWardrobeAssortmentSlot(null);
                    setWardrobeGroup('all');
                  }}
                  className="min-h-[28px] px-2 py-0.5 rounded-[6px] border border-[#2c537e] bg-[#081529] hover:border-[#38bdf8] text-[9.5px] font-bold text-[#96b7d8] hover:text-[#ecf6ff] cursor-pointer whitespace-nowrap"
                >
                  All Sockets
                </button>
              )}
            </div>
          </div>

          {/* Wardrobe Category Filter Pills inside Vault */}
          <div
            data-testid="wardrobe-category-tabs"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar"
          >
            {visibleWardrobeGroups.map((grp) => {
              const isActive =
                activeAssortment === 'bait'
                  ? grp.id === 'bait'
                  : !activeAssortment && wardrobeGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  data-testid={`wardrobe-cat-${grp.id}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    if (grp.id === 'bait') {
                      setWardrobeAssortmentSlot('bait');
                      setWardrobeGroup('bait');
                    } else {
                      setWardrobeAssortmentSlot(null);
                      setWardrobeGroup(grp.id);
                    }
                  }}
                  className={`min-h-[28px] px-2 py-0.5 rounded-[6px] border text-[9.5px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1 shrink-0 whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                      : 'bg-[#071224] border-[#24456b] text-[#96b7d8] hover:border-[#38bdf8]/60 hover:text-[#ecf6ff]'
                  }`}
                >
                  <span>{grp.shortLabel}</span>
                  <span className="px-1 rounded-[3px] bg-[#040b16] font-mono-num text-[8.5px] text-[#7dd3fc]">
                    {wardrobeGroupCounts[grp.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Wardrobe Vault Management Bar: Search + Sort + Grid/List */}
        <InventoryManagementBar
          scope="wardrobe"
          searchQuery={searchQuery}
          searchOpen={searchOpen}
          onToggleSearchOpen={setSearchOpen}
          onChangeSearchQuery={setSearchQuery}
          sortMode={effectiveWardrobeSort}
          sortOptions={activeWardrobeSortOptions}
          onChangeSortMode={updateWardrobeSort}
          viewMode={uiPrefs.viewMode}
          onChangeViewMode={updateViewMode}
          matchCount={filteredWardrobe.length}
        />

        {/* Scrollable Gear Vault Grid or List */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          {filteredWardrobe.length === 0 ? (
            <div className="py-6 px-3 rounded-[9px] border border-[#24456b]/70 bg-[#061020]/70 text-center flex flex-col items-center justify-center gap-2">
              <span className="text-[11px] font-bold text-[#96b7d8]">
                {trimmedQuery.length > 0
                  ? `No gear matching "${trimmedQuery}"`
                  : activeAssortment === 'bait'
                    ? 'No Baits or Lures in inventory. Buy Bait in the Gem Store or Farm!'
                    : activeAssortment
                      ? `No owned gear for the ${SOCKET_LABELS[activeAssortment]} socket yet.`
                      : 'No wearables or hand tools in this category yet.'}
              </span>
              {trimmedQuery.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="px-2.5 py-1 rounded-[6px] border border-[#38bdf8]/70 bg-[#0b2748] text-[10px] font-bold text-[#bae6fd] cursor-pointer"
                >
                  Clear Search
                </button>
              ) : (
                activeAssortment && (
                  <button
                    type="button"
                    onClick={() => {
                      setWardrobeAssortmentSlot(null);
                      setWardrobeGroup('all');
                    }}
                    className="px-2.5 py-1 rounded-[6px] border border-[#38bdf8]/70 bg-[#0b2748] text-[10px] font-bold text-[#bae6fd] cursor-pointer"
                  >
                    Show All Wardrobe Gear
                  </button>
                )
              )}
            </div>
          ) : uiPrefs.viewMode === 'list' ? (
            <div
              data-testid={
                activeAssortment === 'bait' ? 'wardrobe-bait-assortment-grid' : 'wardrobe-grid'
              }
              className="flex flex-col gap-1 pb-1"
            >
              {filteredWardrobe.map((slot, slotIdx) => {
                const def = getItemDef(slot.itemId);
                if (!def) return null;
                const meta = resolveInventoryItemMeta(slot, gameConfig);
                const dupTotal = itemTotals.get(slot.itemId) ?? 1;
                const dupIndex = (itemSeen.get(slot.itemId) ?? 0) + 1;
                itemSeen.set(slot.itemId, dupIndex);
                const slotUniqueKey =
                  slot.rodInstanceId ?? `wardrobe-${slot.itemId}-${dupIndex}`;
                const slotCategory = normalizeWardrobeSocket(getWardrobeSlotForItem(slot.itemId));
                const isEquippedWearable = Boolean(
                  slotCategory && equipped[slotCategory] === slot.itemId
                );
                const isSelectedWardrobeSlot = Boolean(
                  activeSelectedSlot &&
                    ((slot.rodInstanceId &&
                      activeSelectedSlot.rodInstanceId === slot.rodInstanceId) ||
                      (!slot.rodInstanceId && activeSelectedSlot.itemId === slot.itemId))
                );
                const isPinned = pinnedSet.has(slot.itemId);
                const isRod = isFishingRodItem(slot.itemId);
                const rodHandlingLv = isRod
                  ? clampRodHandlingQuality(slot.rodHandlingQuality ?? 1)
                  : null;
                const itemDisplayLabel =
                  dupTotal > 1 ? `${def.name} #${dupIndex}` : def.name;

                return (
                  <div
                    key={slot.rodInstanceId ?? `${slot.itemId}-${slotIdx}`}
                    className={`rounded-[8px] border flex items-center gap-2 px-2 py-1.5 transition-colors overflow-hidden ${
                      isSelectedWardrobeSlot
                        ? 'bg-[#0c3559] border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.24)]'
                        : isEquippedWearable
                          ? 'bg-[#052e16]/85 border-[#34d399]'
                          : `bg-[#081529]/92 ${meta.rarityTheme.borderClass} hover:border-[#38bdf8]`
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`wardrobe-slot-${slot.itemId}${
                        dupTotal > 1 ? `-${dupIndex}` : ''
                      }`}
                      aria-label={itemDisplayLabel}
                      onClick={() => {
                        const tapRes = resolveSlotTapIntent(
                          lastSlotTap,
                          slotUniqueKey,
                          Date.now()
                        );
                        setLastSlotTap(tapRes.nextTap);
                        setSelectedInvSlotKey({
                          itemId: slot.itemId,
                          rodInstanceId: slot.rodInstanceId,
                          fishInstanceId: slot.fishInstanceId,
                        });
                        if (tapRes.intent === 'quick_action') {
                          onEquipWearable(slot.itemId);
                        }
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer select-none"
                    >
                      <div
                        className={`w-9 h-9 rounded-[7px] border flex items-center justify-center shrink-0 ${meta.rarityTheme.pedestalClass}`}
                      >
                        <img
                          src={getItemIconUrl(slot.itemId)}
                          alt={itemDisplayLabel}
                          className="w-6 h-6 pixelated object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            data-testid={`wardrobe-item-label-${slot.itemId}${
                              dupTotal > 1 ? `-${dupIndex}` : ''
                            }`}
                            className="text-[11px] font-bold text-[#ecf6ff] truncate"
                          >
                            {itemDisplayLabel}
                          </span>
                          {isEquippedWearable && (
                            <span className="px-1 rounded-[3px] bg-[#042f1e] border border-[#34d399]/75 text-[7.5px] font-bold uppercase text-[#6ee7b7] shrink-0">
                              On
                            </span>
                          )}
                          {isRod && rodHandlingLv && (
                            <span className="px-1 rounded-[3px] bg-[#040c18] border border-[#f5b942]/70 text-[8px] font-mono-num font-bold text-[#fde68a] shrink-0">
                              Lv{rodHandlingLv}
                            </span>
                          )}
                        </div>
                        <div className="text-[9.5px] text-[#96b7d8] truncate">
                          <span className={`font-semibold ${meta.rarityTheme.textClass}`}>
                            {meta.roleLabel}
                          </span>
                          {' · '}
                          <span>{meta.shortSubtitle}</span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-pressed={isPinned}
                      aria-label={isPinned ? `Unpin ${def.name}` : `Pin ${def.name}`}
                      onClick={() => handleTogglePin(slot.itemId)}
                      className={`w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isPinned
                          ? 'bg-[#362207] border-[#f5b942] text-[#fde68a]'
                          : 'bg-[#061224] border-[#213e60] text-[#5e83a8] hover:text-[#fde68a]'
                      }`}
                    >
                      <Star className="w-3 h-3" fill={isPinned ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              data-testid={
                activeAssortment === 'bait' ? 'wardrobe-bait-assortment-grid' : 'wardrobe-grid'
              }
              className={`grid ${invLayout.wardrobeGridClass} content-start pb-1`}
            >
              {Array.from({ length: totalWardrobeGridSlots }, (_, slotIdx) => {
                const slot = filteredWardrobe[slotIdx] ?? null;
                if (!slot) {
                  return (
                    <div
                      key={`wardrobe-empty-slot-${slotIdx}`}
                      data-testid={`wardrobe-empty-slot-${slotIdx}`}
                      aria-hidden="true"
                      className="alteria-empty-slot h-[76px] sm:h-[82px] w-full"
                    />
                  );
                }
                const def = getItemDef(slot.itemId);
                if (!def) return null;
                const meta = resolveInventoryItemMeta(slot, gameConfig);
                const dupTotal = itemTotals.get(slot.itemId) ?? 1;
                const dupIndex = (itemSeen.get(slot.itemId) ?? 0) + 1;
                itemSeen.set(slot.itemId, dupIndex);

                const slotUniqueKey =
                  slot.rodInstanceId ?? `wardrobe-${slot.itemId}-${dupIndex}`;
                const slotCategory = normalizeWardrobeSocket(getWardrobeSlotForItem(slot.itemId));
                const isEquippedWearable = Boolean(
                  slotCategory && equipped[slotCategory] === slot.itemId
                );
                const isSelectedWardrobeSlot = Boolean(
                  activeSelectedSlot &&
                    ((slot.rodInstanceId &&
                      activeSelectedSlot.rodInstanceId === slot.rodInstanceId) ||
                      (!slot.rodInstanceId && activeSelectedSlot.itemId === slot.itemId))
                );
                const isPinned = pinnedSet.has(slot.itemId);
                const isStackable = (def.stackLimit ?? 1) > 1;
                const isRod = isFishingRodItem(slot.itemId);
                const rodHandlingLv = isRod
                  ? clampRodHandlingQuality(slot.rodHandlingQuality ?? 1)
                  : null;
                const itemDisplayLabel =
                  dupTotal > 1 ? `${def.name} #${dupIndex}` : def.name;

                return (
                  <button
                    key={slot.rodInstanceId ?? `${slot.itemId}-${slotIdx}`}
                    type="button"
                    data-testid={`wardrobe-slot-${slot.itemId}${
                      dupTotal > 1 ? `-${dupIndex}` : ''
                    }`}
                    aria-label={itemDisplayLabel}
                    title={
                      isRod && rodHandlingLv
                        ? `${itemDisplayLabel} (Handling Lv ${rodHandlingLv}/5) — Tap to inspect · Double-tap to equip`
                        : `${itemDisplayLabel} (${meta.roleLabel}) — Tap to inspect · Double-tap to equip`
                    }
                    onClick={() => {
                      const tapRes = resolveSlotTapIntent(
                        lastSlotTap,
                        slotUniqueKey,
                        Date.now()
                      );
                      setLastSlotTap(tapRes.nextTap);
                      setSelectedInvSlotKey({
                        itemId: slot.itemId,
                        rodInstanceId: slot.rodInstanceId,
                        fishInstanceId: slot.fishInstanceId,
                      });

                      if (tapRes.intent === 'quick_action') {
                        onEquipWearable(slot.itemId);
                      }
                    }}
                    className={`relative h-[76px] sm:h-[82px] w-full min-w-0 rounded-[8px] border flex flex-col items-center justify-between px-1 py-1.5 cursor-pointer transition-colors overflow-hidden select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                      isSelectedWardrobeSlot
                        ? 'bg-[#0c3559] border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                        : isEquippedWearable
                          ? 'bg-[#052e16]/85 border-[#34d399]'
                          : `bg-[#091529]/90 ${meta.rarityTheme.borderClass} hover:border-[#38bdf8]`
                    }`}
                  >
                    {dupTotal > 1 && (
                      <span
                        data-testid={`wardrobe-dup-badge-${slot.itemId}-${dupIndex}`}
                        className="absolute top-0.5 left-0.5 px-1 rounded-[3px] bg-[#040c18]/90 border border-[#38bdf8]/65 text-[8px] font-mono-num font-bold text-[#7dd3fc] leading-tight"
                      >
                        #{dupIndex}
                      </span>
                    )}
                    {isEquippedWearable && dupTotal <= 1 && (
                      <span className="absolute top-0.5 left-0.5 px-1 rounded-[3px] bg-[#042f1e]/95 border border-[#34d399]/70 text-[7px] font-bold uppercase text-[#6ee7b7] leading-tight">
                        On
                      </span>
                    )}
                    <div className="absolute top-0.5 right-0.5 flex items-center gap-0.5 pointer-events-none">
                      {isPinned && (
                        <span className="w-3.5 h-3.5 rounded-[3px] bg-[#362207]/95 border border-[#f5b942]/80 flex items-center justify-center text-[#fde68a]">
                          <Star className="w-2 h-2" fill="currentColor" />
                        </span>
                      )}
                      {isRod && rodHandlingLv ? (
                        <span className="px-1 rounded-[3px] bg-[#040c18]/90 border border-[#f5b942]/65 text-[8px] font-mono-num font-bold text-[#fde68a] leading-tight">
                          Lv{rodHandlingLv}
                        </span>
                      ) : !isRod && isStackable && slot.qty > 1 ? (
                        <span className="px-1 rounded-[3px] bg-[#040c18]/90 text-[8px] font-mono-num font-bold text-[#ecf6ff] leading-tight">
                          ×{formatHudNumber(slot.qty)}
                        </span>
                      ) : meta.gridTag ? (
                        <span
                          className={`px-1 rounded-[3px] border text-[7px] font-bold leading-tight ${meta.gridTag.badgeClass}`}
                        >
                          {meta.gridTag.code}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex-1 flex items-center justify-center min-h-0">
                      <img
                        src={getItemIconUrl(slot.itemId)}
                        alt={itemDisplayLabel}
                        className="w-8 h-8 sm:w-9 sm:h-9 object-contain pixelated shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <span
                      data-testid={`wardrobe-item-label-${slot.itemId}${
                        dupTotal > 1 ? `-${dupIndex}` : ''
                      }`}
                      className="w-full text-center text-[8.5px] font-bold text-[#dceeff] leading-[1.1] line-clamp-2 break-words"
                    >
                      {itemDisplayLabel}
                    </span>
                    {meta.durabilityRatio !== null && meta.durabilityRatio < 1 && (
                      <div
                        aria-hidden="true"
                        className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#040c18]/90"
                      >
                        <div
                          className={`h-full ${getDurabilityBarClass(meta.durabilityRatio)}`}
                          style={{
                            width: `${Math.max(6, Math.round(meta.durabilityRatio * 100))}%`,
                          }}
                        />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );

    if (sideBySideMode) {
      return (
        <div
          data-testid="wardrobe-panel"
          data-wardrobe-layout="side-by-side"
          className="flex-1 min-h-0 grid grid-cols-12 gap-2.5 overflow-hidden"
        >
          {/* Left Master Loadout + Live Item Passport */}
          <div className="col-span-5 min-h-0 flex flex-col gap-2 overflow-hidden">
            {wornSetNode}
            {renderPassport('panel')}
          </div>
          {/* Right Always-Visible Gear Vault */}
          <div className="col-span-7 min-h-0 flex flex-col overflow-hidden">
            {gearVaultNode}
          </div>
        </div>
      );
    }

    return (
      <div
        data-testid="wardrobe-panel"
        data-wardrobe-layout="alternating"
        className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden"
      >
        {/* Alternating Subpanel Switcher Bar: [Worn Set Loadout] <-> [Gear Vault] */}
        <div
          data-testid="wardrobe-subview-bar"
          className="flex items-center justify-between gap-1.5 bg-[#071326]/90 border border-[#284a70] rounded-[8px] p-1 shrink-0"
        >
          <button
            type="button"
            data-testid="wardrobe-subview-worn-btn"
            aria-pressed={wardrobeSubView === 'worn_set'}
            onClick={() => {
              setWardrobeSubView('worn_set');
              setWardrobeAssortmentSlot(null);
            }}
            className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              wardrobeSubView === 'worn_set'
                ? 'bg-[#052e16] border border-[#34d399] text-[#a7f3d0] shadow-[0_0_8px_rgba(52,211,153,0.25)]'
                : 'bg-transparent text-[#96b7d8] hover:text-[#ecf6ff]'
            }`}
          >
            <Shirt className="w-3.5 h-3.5 shrink-0" />
            <span>
              Worn Set ({equippedWornCount}/{activeWornCategories.length})
            </span>
          </button>

          <button
            type="button"
            data-testid="wardrobe-subview-vault-btn"
            aria-pressed={wardrobeSubView === 'vault'}
            onClick={() => {
              setWardrobeSubView('vault');
            }}
            className={`flex-1 min-h-[34px] px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              wardrobeSubView === 'vault'
                ? 'bg-[#3b2506] border border-[#f5b942] text-[#fde68a] shadow-[0_0_8px_rgba(245,185,66,0.25)]'
                : 'bg-transparent text-[#96b7d8] hover:text-[#ecf6ff]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>
              {activeAssortment
                ? `${SOCKET_LABELS[activeAssortment]} Vault (${filteredWardrobe.length})`
                : `Gear Vault (${wardrobeSlotsUsed}/${MAX_WARDROBE_SLOTS})`}
            </span>
          </button>
        </div>

        {wardrobeSubView === 'worn_set' ? (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-y-auto pr-0.5">
            {wornSetNode}

            {/* Quick Category Jump Bar */}
            <div className="hud-subpanel px-2 py-1.5 flex flex-col gap-1 shrink-0">
              {isPortrait && (
                <div className="flex items-center justify-between text-[9.5px] text-[#96b7d8]">
                  <span className="font-bold uppercase tracking-wider text-[#7dd3fc]">
                    Quick Browse Gear Vault
                  </span>
                  <span>Tap any socket above to filter</span>
                </div>
              )}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {visibleWardrobeGroups.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    data-testid={`wardrobe-quick-group-${grp.id}`}
                    onClick={() => {
                      setWardrobeAssortmentSlot(grp.id === 'bait' ? 'bait' : null);
                      setWardrobeGroup(grp.id);
                      setWardrobeSubView('vault');
                    }}
                    className="flex-1 min-h-[30px] px-2 py-0.5 rounded-[7px] border border-[#2c537e] bg-[#091933]/90 hover:border-[#38bdf8] hover:bg-[#0c264a] text-[10px] font-bold text-[#dceeff] cursor-pointer transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span>{grp.shortLabel}</span>
                    <span className="px-1 rounded-[4px] bg-[#050e1c] font-mono-num text-[9px] text-[#7dd3fc]">
                      {wardrobeGroupCounts[grp.id]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          gearVaultNode
        )}
      </div>
    );
  };

  const isPortraitSheet = invLayout.shellMode === 'portrait-sheet';

  return (
    <div
      data-testid="backpack-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setPortraitSheet(null);
          setConfirmClearInv(false);
          onClose();
        }
      }}
      className={`pointer-events-auto fixed inset-0 z-40 bg-[#020813]/68 backdrop-blur-[2px] hud-backdrop-enter ${
        isPortraitSheet
          ? 'flex flex-col justify-end items-center px-1.5 pb-1.5 pt-6'
          : 'flex items-center justify-center p-2 sm:p-3'
      }`}
    >
      <div
        data-testid="backpack-drawer"
        data-orientation={isPortrait ? 'portrait' : 'landscape'}
        data-shell-mode={invLayout.shellMode}
        onClick={(e) => e.stopPropagation()}
        className={`relative ${invLayout.shellFrameClass} ${
          isPortraitSheet ? 'rounded-t-[14px]' : ''
        } pixel-wood-box p-3 flex flex-col gap-2 text-[#ecf6ff] overflow-hidden shadow-[0_16px_42px_rgba(0,0,0,0.75)] hud-subview-enter`}
      >
        {isPortraitSheet && (
          <div className="-mt-1.5 mb-0.5 flex justify-center shrink-0" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[#38bdf8]/45" />
          </div>
        )}

        {/* Pinned Top Header Bar: Segmented Root Switcher (Backpack | Wardrobe) + Slot Capacity + Close */}
        <div className="pixel-wood-header -mx-3 -mt-3 px-2.5 py-2 flex items-center justify-between gap-2 flex-nowrap shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
            {/* Segmented Root Switcher */}
            <div className="inline-flex items-center rounded-[8px] bg-[#061224]/90 p-0.5 border border-[#2c537e]">
              <button
                type="button"
                data-testid="inventory-backpack-tab"
                aria-pressed={invView === 'backpack'}
                onClick={() => switchRootView('backpack')}
                className={`min-h-[30px] px-2.5 py-0.5 rounded-[6px] text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  invView === 'backpack'
                    ? 'bg-[#0284c7] text-white shadow-[0_0_8px_rgba(56,189,248,0.35)]'
                    : 'text-[#96b7d8] hover:text-[#ffffff]'
                }`}
              >
                <Backpack className="w-3.5 h-3.5 shrink-0" />
                <span>Backpack</span>
              </button>

              <button
                type="button"
                data-testid="inventory-wardrobe-toggle"
                aria-pressed={invView === 'wardrobe'}
                onClick={() =>
                  switchRootView(invView === 'wardrobe' ? 'backpack' : 'wardrobe')
                }
                title={
                  invView === 'wardrobe'
                    ? 'Return to Backpack Inventory'
                    : 'Switch to Player Wardrobe'
                }
                className={`min-h-[30px] px-2.5 py-0.5 rounded-[6px] text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  invView === 'wardrobe'
                    ? 'bg-[#d97706] text-[#fffbeb] shadow-[0_0_8px_rgba(245,185,66,0.35)]'
                    : 'text-[#96b7d8] hover:text-[#ffffff]'
                }`}
              >
                <Shirt className="w-3.5 h-3.5 shrink-0" />
                <span>Wardrobe</span>
              </button>
            </div>

            {role === 'admin' && (
              <button
                type="button"
                data-testid="backpack-admin-clear-btn"
                aria-label="Clear Inventory"
                onClick={() => setConfirmClearInv((prev) => !prev)}
                title={
                  invView === 'wardrobe'
                    ? 'Admin: Clear all items in Wardrobe'
                    : 'Admin: Clear all items in Backpack'
                }
                className="w-[28px] h-[28px] rounded-[7px] border-[1.5px] flex items-center justify-center shrink-0 cursor-pointer transition-[filter,transform] bg-gradient-to-b from-[#dc2626] to-[#991b1b] border-[#fca5a5]/85 text-[#ffe4e6] shadow-[inset_0_1px_0_rgba(254,226,226,0.4),0_2px_6px_rgba(127,29,29,0.5)] hover:brightness-110 active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Personal Inventory Capacity Counter & Upgrade Button */}
            <span
              data-testid={
                invView === 'wardrobe' ? 'wardrobe-slot-counter' : 'backpack-slot-counter'
              }
              className={`px-2 py-0.5 rounded-[6px] bg-[#061224]/85 border border-[#284a70] text-[10px] font-mono-num font-bold ${
                (invView === 'wardrobe'
                  ? wardrobeSlotsUsed >= MAX_WARDROBE_SLOTS
                  : bagSlotsUsed >= effectiveMaxInventorySlots)
                  ? 'text-[#fca5a5]'
                  : 'text-[#6ee7b7]'
              }`}
            >
              {invView === 'wardrobe'
                ? `${wardrobeSlotsUsed}/${MAX_WARDROBE_SLOTS}`
                : `${bagSlotsUsed}/${effectiveMaxInventorySlots}`}
            </span>

            {invView === 'backpack' && nextUpgradeCost !== null && (
              <button
                type="button"
                data-testid="inventory-upgrade-slots-btn"
                disabled={gems < nextUpgradeCost}
                onClick={() => onUpgradeInventorySlots?.()}
                title={`Expand personal Backpack capacity by +${INVENTORY_UPGRADE_STEP} slots (${effectiveMaxInventorySlots} → ${Math.min(
                  MAX_UPGRADED_INVENTORY_SLOTS,
                  effectiveMaxInventorySlots + INVENTORY_UPGRADE_STEP
                )}) for ${formatHudNumber(nextUpgradeCost)} Gems`}
                className="min-h-[28px] px-2 py-0.5 rounded-[6px] border text-[10px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1 bg-[#1e1238] hover:bg-[#2d1b54] border-[#c084fc]/80 text-[#f3e8ff] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span>+{INVENTORY_UPGRADE_STEP} Slots</span>
                <span className="inline-flex items-center gap-0.5 font-mono-num text-[#fde68a]">
                  <span>{formatHudNumber(nextUpgradeCost)}</span>
                  <RedGemIcon className="w-2.5 h-2.5 shrink-0" />
                </span>
              </button>
            )}
          </div>

          <div className="shrink-0">
            <WindowCloseButton
              size="sm"
              testId="backpack-close-btn"
              ariaLabel="Close Backpack"
              onClick={() => {
                setConfirmClearInv(false);
                setWardrobeAssortmentSlot(null);
                onClose();
              }}
            />
          </div>
        </div>

        {/* Orientation-Adaptive Workspace Body */}
        {invView === 'wardrobe' && invLayout.useSideBySideWardrobe ? (
          renderWardrobeStage(true)
        ) : invLayout.useSideBySideBackpack ? (
          <div className="flex-1 min-h-0 grid grid-cols-12 gap-2.5 overflow-hidden">
            {/* Left Thumb Pane (3-Zone Item Passport + Direct Toolbar Quick-Assign Dock) */}
            <div className="col-span-5 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
              {renderPassport('panel')}

              {invView === 'wardrobe' ? (
                <div className="hud-subpanel px-2.5 py-2 flex items-center justify-between gap-2 text-[10px] text-[#96b7d8] shrink-0">
                  <span className="font-bold text-[#7dd3fc] uppercase tracking-wider">
                    Wardrobe Mode
                  </span>
                  <span className="font-mono-num font-bold text-[#ecf6ff]">
                    {`${equippedWornCount}/${activeWornCategories.length} Worn`}
                  </span>
                </div>
              ) : (
                <InventoryHotbarDock
                  isPortrait={false}
                  hotbarItemIds={hotbarItemIds}
                  inventory={inventory}
                  targetSlotIndex={targetHotbarIdx}
                  selectedAssignItemId={selectedAssignItemId}
                  onSelectTargetSlot={(idx) => onChangeAssignSlot?.(idx)}
                  onDirectAssignToSlot={handleDirectAssignToSlot}
                />
              )}
            </div>

            {/* Right Thumb Stage */}
            <div className="col-span-7 min-h-0 flex flex-col overflow-hidden">
              {invView === 'backpack' ? renderBackpackStage() : renderWardrobeStage(false)}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            {invView === 'backpack' ? renderBackpackStage() : renderWardrobeStage(false)}
            {renderCompactSelectionQuickBar()}
          </div>
        )}

        {/* Portrait / Narrow On-Demand Drill-Down Sheets */}
        {!invLayout.useSideBySideBackpack && (
          <>
            <AdminDrilldownSheet
              open={portraitSheet === 'details'}
              title={activeSelectedDef?.name ?? 'Item Passport'}
              subtitle={
                activeSelectedMeta?.roleLabel ??
                (invView === 'wardrobe'
                  ? 'Wardrobe Gear Details & Actions'
                  : 'Backpack Item Details & Actions')
              }
              icon={<Info size={14} className="text-[#38bdf8]" />}
              maxHeightClass="max-h-[76%]"
              testId="inventory-details-sheet"
              onClose={() => setPortraitSheet(null)}
            >
              {renderPassport('sheet')}
            </AdminDrilldownSheet>

            <AdminDrilldownSheet
              open={portraitSheet === 'hotbar' && invView === 'backpack'}
              title="Assign Toolbar Slots"
              subtitle={
                activeSelectedDef
                  ? `Tap #2–#5 to place ${activeSelectedDef.name}`
                  : `Target Slot #${targetHotbarIdx + 1}`
              }
              icon={<LayoutGrid size={14} className="text-[#38bdf8]" />}
              maxHeightClass="max-h-[60%]"
              testId="inventory-hotbar-sheet"
              onClose={() => setPortraitSheet(null)}
            >
              <InventoryHotbarDock
                isPortrait
                variant="sheet"
                hotbarItemIds={hotbarItemIds}
                inventory={inventory}
                targetSlotIndex={targetHotbarIdx}
                selectedAssignItemId={selectedAssignItemId}
                onSelectTargetSlot={(idx) => onChangeAssignSlot?.(idx)}
                onDirectAssignToSlot={(slotIdx, itemId) => {
                  handleDirectAssignToSlot(slotIdx, itemId);
                  setPortraitSheet(null);
                }}
              />
            </AdminDrilldownSheet>
          </>
        )}
      </div>

      {/* Portaled Admin Clear Inventory Confirmation Dialog */}
      <AdminConfirmDialog
        open={confirmClearInv && role === 'admin'}
        title={`Clear All ${invView === 'wardrobe' ? 'Wardrobe' : 'Backpack'} Items?`}
        message={`This will permanently remove all items from your ${
          invView === 'wardrobe' ? 'Wardrobe' : 'Backpack'
        } layer.`}
        confirmLabel="Confirm Clear"
        cancelLabel="Cancel"
        tone="danger"
        testId="backpack-admin-clear-confirm"
        confirmTestId="backpack-admin-clear-confirm-yes"
        cancelTestId="backpack-admin-clear-confirm-no"
        onCancel={() => setConfirmClearInv(false)}
        onConfirm={() => {
          onAdminAction({
            action: 'clear_inventory',
            inventoryLayer: invView,
          });
          setConfirmClearInv(false);
        }}
      />
    </div>
  );
};

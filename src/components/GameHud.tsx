import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Home,
  Menu,
  MessageSquare,
  Shield,
  Timer,
  ZoomIn,
} from 'lucide-react';
import {
  getItemDef,
  ITEM_IDS,
  type PlayerStatKey,
} from '../game/catalog.ts';
import { MAX_INVENTORY_SLOTS } from '../game/constants.ts';
import {
  clampZoomMultiplier,
  DEFAULT_ZOOM_MULTIPLIER,
  MAX_ZOOM_MULTIPLIER,
  MIN_ZOOM_MULTIPLIER,
  useViewportOrientation,
  type DeviceOrientation,
} from '../game/orientation.ts';
import { getItemIconUrl, type EquippedWearables } from '../game/pixelArt.ts';
import { preloadEnhancedGeneratorSprites } from '../game/generatorSprites.ts';
import { subscribeTextureUpdates } from '../game/textureOverrides.ts';
import { isWearableHandTool, xpForNextLevel } from '../game/rules.ts';
import { globalOverlayStack } from './admin/overlayStack.ts';
import {
  advancePrimaryHold,
  beginPrimaryHold,
  cancelPrimaryHold,
  computePrimaryHoldProgress,
  consumePrimaryClickSuppression,
  createInitialPrimaryHoldState,
  HOTBAR_PRIMARY_HOLD_MS,
  isPrimaryHoldUnequipEligible,
  releasePrimaryHold,
  type PrimaryHoldProgress,
  type PrimaryHoldState,
} from './hud/hotbarPrimaryHold.ts';
import type { FishingMinigameSnapshot } from '../game/fishing.ts';
import type { ReelerPointerSample } from '../game/fishingReelerMath.ts';
import {
  FishingMinigameHud,
  type CaughtFishSummary,
} from './hud/FishingMinigameHud.tsx';
import type { RiftTier } from '../game/rifts.ts';
import type {
  ActiveBuff,
  ChatMessage,
  ExchangeSnapshot,
  FriendEntry,
  FriendRequestEntry,
  InventorySlot,
  PublicPlayerProfile,
  UserRole,
  WorldSummary,
} from '../game/network.ts';
import type { GameConfig } from '../game/config.ts';
import type { SmartContextAction, TileInspectInfo } from '../game/engine.ts';
import { formatHudNumber } from '../game/format.ts';
import type { AdminActionPayload } from './AdminPanel.tsx';
import type { WorldEntitiesSnapshot } from './AdminEntityPanel.tsx';
import { RedGemIcon } from './RedGemIcon.tsx';
import { AnimatedCurrencyValue } from './AnimatedCurrencyValue.tsx';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { ChatDrawer } from './hud/ChatDrawer.tsx';
import { GemStoreDrawer } from './hud/GemStoreDrawer.tsx';
import { HudLazyFallback } from './hud/HudLazyFallback.tsx';
import { InventoryDrawerModal } from './hud/InventoryDrawerModal.tsx';
import { PauseMenuModal } from './hud/PauseMenuModal.tsx';
import {
  ProfileDrawerModal,
  type InspectedMasteryRequest,
} from './hud/ProfileDrawerModal.tsx';
import { HudValueIndicatorsOverlay } from './hud/HudValueIndicatorsOverlay.tsx';
import type { MasteryCoinDisciplineKind } from './hud/masteryCoinIcons.tsx';
import {
  createInitialReactiveHudTrackerState,
  diffTopHudValues,
  getActiveReactiveIndicatorsList,
  pruneExpiredReactiveIndicators,
} from './hud/topHudReactiveValues.ts';
import { RoleBadgeIcon } from './hud/RoleBadgeIcon.tsx';
import { TileInspectModal } from './hud/TileInspectModal.tsx';
import { isHomeworldV2 } from '../game/homeworld.ts';
import type { WorldState } from '../game/worldGen.ts';
import type { SystemLogEntry } from '../App.tsx';

const AdminPanel = lazy(() =>
  import('./AdminPanel.tsx').then((m) => ({ default: m.AdminPanel }))
);
const ExchangeModal = lazy(() =>
  import('./ExchangeModal.tsx').then((m) => ({ default: m.ExchangeModal }))
);

if (import.meta.env.DEV) {
  void import('./AdminPanel.tsx');
  void import('./ExchangeModal.tsx');
}

interface GameHudProps {
  mode: 'playing' | 'paused';
  playerId: string;
  playerName: string;
  role: UserRole;
  gameConfig: GameConfig;
  onUpdateGameConfig: (cfg: GameConfig) => void;
  onAdminAction: (opts: AdminActionPayload) => void;
  adminWorldEdit?: boolean;
  adminBrushItemId?: number | null;
  onToggleAdminWorldEdit?: (enabled: boolean, brushItemId?: number | null) => void;
  worldName: string;
  ownedWorldName?: string | null;
  worldOwner: string | null;
  worldOwnerId?: string | null;
  worldXp?: number;
  worldLevel?: number;
  worldCoreTokens?: number;
  worldHasFurnaceExpansion?: boolean;
  worldHasVaultboxExpansion?: boolean;
  worldHasFishArchiveExpansion?: boolean;
  vaultboxPlacementActive?: boolean;
  fishArchivePlacementActive?: boolean;
  matteragenRelocateActive?: boolean;
  currentWorld?: WorldState | null;
  playerCount: number;
  coords: { tx: number; ty: number };
  gems: number;
  alterbits?: number;
  pixobytes?: number;
  xp: number;
  level: number;
  cropMasteryXp?: number;
  cropMasteryLevel?: number;
  farmablockMasteryXp?: number;
  farmablockMasteryLevel?: number;
  publicProfile?: PublicPlayerProfile | null;
  onDismissPublicProfile?: () => void;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  friends: FriendEntry[];
  incomingRequests: FriendRequestEntry[];
  favoriteWorlds: string[];
  recentWorlds: string[];
  hotbarItemIds: number[];
  selectedItemId: number;
  onSelectItem: (itemId: number) => void;
  onTapPrimarySlot?: () => void;
  onAssignHotbar: (slotIndex: number, itemId: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  hapticsEnabled?: boolean;
  onToggleHaptics?: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  onTouchMove: (dir: 'left' | 'right' | 'down', active: boolean) => void;
  onTouchJump: (active: boolean) => void;
  onTouchPunch: (active: boolean) => void;
  onTouchPunchStick: (active: boolean, dx: number, dy: number) => void;
  onPause: () => void;
  onResume: () => void;
  onRespawn?: () => void;
  onOpenLeaderboard?: () => void;
  onReturnToHub: () => void;
  onLeaveWorld: () => void;
  worlds: WorldSummary[];
  onRefreshWorlds: () => void;
  onJoinWorld: (name: string) => void;
  onCreateWorld: (name: string, terraBlast: boolean) => void;
  onToggleFavoriteWorld?: (worldName: string) => void;
  chatMessages: ChatMessage[];
  onSendChat: (text: string) => void;
  onChatTyping?: (isTyping: boolean) => void;
  systemLogs?: SystemLogEntry[];
  onClearSystemLogs?: () => void;
  onSpliceSeeds?: (seedA: number, seedB: number) => void;
  onBuyGemStore: (listingId: string) => void;
  onEquipWearable: (itemId: number) => void;
  onClaimAchievement: (achievementId: string) => void;
  onFriendAction: (
    action: 'send_request' | 'accept' | 'decline' | 'remove',
    targetNameOrId: string
  ) => void;
  inspectInfo: TileInspectInfo | null;
  onDismissInspect: () => void;
  toastMessage: string | null;
  connected: boolean;
  onReconnectNow?: () => void;
  worldKind?: 'standard' | 'mine_shaft' | 'rift';
  mineExpiresAt?: number | null;
  riftCompletions?: Record<number, number>;
  riftPermits?: Record<number, boolean>;
  riftProgress?: {
    riftTier: number;
    riftOresMined: number;
    riftOreQuota: number;
    riftTotalOres: number;
    riftCompleted: boolean;
  } | null;
  onRiftAction?: (action: 'buy_permit' | 'buy_key' | 'enter_rift', tier: RiftTier) => void;
  activeBuffs: ActiveBuff[];
  unclaimedWl: number;
  exchange: ExchangeSnapshot;
  fishingSnapshot: FishingMinigameSnapshot;
  selectedBaitId: number | null;
  onSelectBait: (baitItemId: number) => void;
  onFishingInputLeft: (pressed: boolean) => void;
  onFishingInputRight: (pressed: boolean) => void;
  onFishingSteerAxis?: (axis: number | null) => void;
  onFishingPullTarget?: (normX: number | null) => void;
  onFishingReelerDragBegin?: (sample: Pick<ReelerPointerSample, 'dx' | 'dy' | 'radius'>) => void;
  onFishingReelerPointer?: (sample: ReelerPointerSample) => void;
  onFishingReelerDragEnd?: () => void;
  onFishingActionPress: () => void;
  onFishingCancelWaiting: () => void;
  onSubscribeFishingFrame?: (listener: (snap: FishingMinigameSnapshot) => void) => () => void;
  caughtFishSummary?: CaughtFishSummary | null;
  onDismissCaughtFish?: () => void;
  onExitMineShaft: () => void;
  onUseConsumable: (itemId: number) => void;
  onExchangeAction: (opts: {
    action: 'list' | 'post' | 'buy' | 'cancel' | 'claim_wl';
    itemId?: number;
    bundleSize?: number;
    bundles?: number;
    priceWl?: number;
    listingId?: string;
  }) => void;
  onStartWorldCoreVaultboxPlacement?: () => void;
  onCancelWorldCoreVaultboxPlacement?: () => void;
  onStartWorldCoreFishArchivePlacement?: () => void;
  onCancelWorldCoreFishArchivePlacement?: () => void;
  onOpenHomeworldOverview?: () => void;
  onOpenReservoir?: () => void;
  onInspectTileCoords?: (tx: number, ty: number) => void;
  onStartMatteragenRelocatePick?: (tx: number, ty: number) => void;
  onCancelMatteragenRelocate?: () => void;
  onEnterMyWorld?: () => void;
  onTrashInventoryItem?: (opts: {
    itemId: number;
    qty?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }) => void;
  onDropInventoryItem?: (opts: {
    itemId: number;
    qty?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }) => void;
  maxInventorySlots?: number;
  onUpgradeInventorySlots?: () => void;
  hasClaimedStarterLootbox?: boolean;
  onVendorAction?: (opts: {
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
  }) => void;
  onNexusTeleport?: (targetX: number, targetY: number, label?: string) => void;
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
  zoomMultiplier?: number;
  onChangeZoomMultiplier?: (multiplier: number) => void;
  contextAction?: SmartContextAction | null;
  onTriggerContextAction?: () => void;
  showGhostPreview?: boolean;
  showReachRing?: boolean;
  onToggleGhostPreview?: () => void;
  onToggleReachRing?: () => void;
}

type ActivePanel =
  | 'none'
  | 'backpack'
  | 'chat'
  | 'store'
  | 'profile'
  | 'exchange'
  | 'admin';

interface PunchJoystickProps {
  selectedItemId: number;
  isPortrait: boolean;
  onChange: (active: boolean, dx: number, dy: number) => void;
}

const PunchJoystick: React.FC<PunchJoystickProps> = ({ selectedItemId, isPortrait, onChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobElRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);

  const setKnobTransform = (x: number, y: number) => {
    if (knobElRef.current) {
      knobElRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  };

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxOffset = Math.max(14, Math.round(rect.width * 0.25));
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const rawX = clientX - cx;
    const rawY = clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const radius = Math.max(18, rect.width * 0.36);
    const clampedDist = Math.min(dist, radius);
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    const normX = (rawX * scale) / radius;
    const normY = (rawY * scale) / radius;
    setKnobTransform(normX * maxOffset, normY * maxOffset);
    onChange(true, normX, normY);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobTransform(0, 0);
    onChange(false, 0, 0);
  };

  return (
    <div
      ref={baseRef}
      data-testid="punch-joystick"
      role="slider"
      aria-label="Punch Joystick"
      aria-valuetext={active ? 'Active' : 'Idle'}
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        setActive(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture failure
        }
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className={`relative ${
        isPortrait ? 'w-14 h-14' : 'w-[68px] h-[68px]'
      } rounded-[12px] border-[2px] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing backdrop-blur-[8px] shadow-[0_4px_14px_rgba(3,7,18,0.45)] transition-colors ${
        active
          ? 'bg-[#0ea5e9]/[0.28] border-[#38bdf8]'
          : 'bg-[#0a162b]/[0.72] border-[#38bdf8]/60'
      }`}
    >
      {/* Directional ring crosshair guides */}
      <div className="pointer-events-none absolute inset-2 rounded-[9px] border border-dashed border-[#38bdf8]/40" />
      <span className="pointer-events-none absolute top-1 text-[8px] font-bold text-[#7dd3fc] leading-none">▲</span>
      <span className="pointer-events-none absolute bottom-1 text-[8px] font-bold text-[#7dd3fc] leading-none">▼</span>
      <span className="pointer-events-none absolute left-1.5 text-[8px] font-bold text-[#7dd3fc] leading-none">◀</span>
      <span className="pointer-events-none absolute right-1.5 text-[8px] font-bold text-[#7dd3fc] leading-none">▶</span>

      {/* Movable thumb knob */}
      <div
        ref={knobElRef}
        className={`pointer-events-none ${
          isPortrait ? 'w-8 h-8' : 'w-10 h-10'
        } rounded-xl border-2 flex flex-col items-center justify-center shadow-[0_2px_8px_rgba(2,132,199,0.5)] will-change-transform ${
          active
            ? 'bg-[#0ea5e9] border-[#e0f2fe]'
            : 'bg-[#0369a1] border-[#38bdf8]/80'
        }`}
        style={{
          transform: 'translate3d(0px, 0px, 0)',
        }}
      >
        <img
          src={getItemIconUrl(selectedItemId)}
          alt="Action"
          className={`${isPortrait ? 'w-4 h-4' : 'w-5 h-5'} pixelated`}
          referrerPolicy="no-referrer"
        />
        <span
          className={`${
            isPortrait ? 'text-[7px]' : 'text-[8px]'
          } font-bold uppercase tracking-wider text-[#fff2ec] leading-none mt-0.5`}
        >
          {selectedItemId === ITEM_IDS.FIST
            ? 'Punch'
            : selectedItemId === ITEM_IDS.WRENCH
              ? 'Use'
              : getItemDef(selectedItemId)?.toolKind === 'hoe'
                ? 'Plow'
                : getItemDef(selectedItemId)?.toolKind === 'rod'
                  ? 'Fish'
                  : getItemDef(selectedItemId)?.toolKind === 'pickaxe'
                    ? 'Mine'
                    : getItemDef(selectedItemId)?.category === 'consumable'
                      ? 'Use'
                      : 'Place'}
        </span>
      </div>
    </div>
  );
};

const PixelArrowIcon: React.FC<{
  direction: 'left' | 'right' | 'up';
  className?: string;
}> = ({ direction, className = 'w-8 h-8' }) => {
  if (direction === 'up') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
        {/* Dark pixel outline */}
        <rect x="6" y="1" width="4" height="2" fill="#060d1b" />
        <rect x="4" y="3" width="8" height="2" fill="#060d1b" />
        <rect x="2" y="5" width="12" height="2" fill="#060d1b" />
        <rect x="1" y="7" width="14" height="4" fill="#060d1b" />
        <rect x="5" y="11" width="6" height="4" fill="#060d1b" />
        {/* Beveled Aether cyan body & bright top highlight */}
        <rect x="7" y="2" width="2" height="2" fill="#e0f2fe" />
        <rect x="5" y="4" width="6" height="2" fill="#7dd3fc" />
        <rect x="3" y="6" width="10" height="2" fill="#38bdf8" />
        <rect x="2" y="8" width="12" height="2" fill="#0ea5e9" />
        <rect x="6" y="10" width="4" height="4" fill="#0284c7" />
        <rect x="7" y="6" width="2" height="6" fill="#bae6fd" />
      </svg>
    );
  }
  if (direction === 'left') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="6" width="2" height="4" fill="#060d1b" />
        <rect x="3" y="4" width="2" height="8" fill="#060d1b" />
        <rect x="5" y="2" width="2" height="12" fill="#060d1b" />
        <rect x="7" y="1" width="4" height="14" fill="#060d1b" />
        <rect x="11" y="5" width="4" height="6" fill="#060d1b" />
        <rect x="2" y="7" width="2" height="2" fill="#e0f2fe" />
        <rect x="4" y="5" width="2" height="6" fill="#7dd3fc" />
        <rect x="6" y="3" width="2" height="10" fill="#38bdf8" />
        <rect x="8" y="2" width="2" height="12" fill="#0ea5e9" />
        <rect x="10" y="6" width="4" height="4" fill="#0284c7" />
        <rect x="6" y="7" width="6" height="2" fill="#bae6fd" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <rect x="13" y="6" width="2" height="4" fill="#060d1b" />
      <rect x="11" y="4" width="2" height="8" fill="#060d1b" />
      <rect x="9" y="2" width="2" height="12" fill="#060d1b" />
      <rect x="5" y="1" width="4" height="14" fill="#060d1b" />
      <rect x="1" y="5" width="4" height="6" fill="#060d1b" />
      <rect x="12" y="7" width="2" height="2" fill="#e0f2fe" />
      <rect x="10" y="5" width="2" height="6" fill="#7dd3fc" />
      <rect x="8" y="3" width="2" height="10" fill="#38bdf8" />
      <rect x="6" y="2" width="2" height="12" fill="#0ea5e9" />
      <rect x="2" y="6" width="4" height="4" fill="#0284c7" />
      <rect x="4" y="7" width="6" height="2" fill="#bae6fd" />
    </svg>
  );
};

const PRIMARY_HOLD_RADIAL_SEGMENTS: ReadonlyArray<{ x: number; y: number; w: number; h: number }> = [
  { x: 11, y: 1, w: 3, h: 2 },
  { x: 16, y: 1, w: 3, h: 2 },
  { x: 21, y: 4, w: 2, h: 3 },
  { x: 21, y: 10, w: 2, h: 4 },
  { x: 21, y: 17, w: 2, h: 3 },
  { x: 16, y: 21, w: 3, h: 2 },
  { x: 11, y: 21, w: 3, h: 2 },
  { x: 5, y: 21, w: 3, h: 2 },
  { x: 1, y: 17, w: 2, h: 3 },
  { x: 1, y: 10, w: 2, h: 4 },
  { x: 1, y: 4, w: 2, h: 3 },
  { x: 5, y: 1, w: 3, h: 2 },
];

const EMPTY_SYSTEM_LOGS: SystemLogEntry[] = [];
const EMPTY_RIFT_COMPLETIONS: Record<number, number> = {};
const EMPTY_RIFT_PERMITS: Record<number, boolean> = {};

export const GameHud: React.FC<GameHudProps> = ({
  mode,
  playerId,
  playerName,
  role,
  gameConfig,
  onUpdateGameConfig,
  onAdminAction,
  adminWorldEdit = false,
  adminBrushItemId = null,
  onToggleAdminWorldEdit,
  worldName,
  ownedWorldName = null,
  worldOwner,
  worldOwnerId = null,
  worldXp = 0,
  worldLevel = 1,
  worldCoreTokens = 0,
  worldHasFurnaceExpansion = false,
  worldHasVaultboxExpansion = false,
  worldHasFishArchiveExpansion = false,
  vaultboxPlacementActive = false,
  fishArchivePlacementActive = false,
  matteragenRelocateActive = false,
  currentWorld = null,
  playerCount,
  coords,
  gems,
  alterbits = 0,
  pixobytes = 0,
  xp,
  level,
  cropMasteryXp = 0,
  cropMasteryLevel = 1,
  farmablockMasteryXp = 0,
  farmablockMasteryLevel = 1,
  publicProfile = null,
  onDismissPublicProfile,
  inventory,
  equipped,
  stats,
  claimedAchievements,
  friends,
  incomingRequests,
  favoriteWorlds: _favoriteWorlds,
  recentWorlds: _recentWorlds,
  hotbarItemIds,
  selectedItemId,
  onSelectItem,
  onTapPrimarySlot,
  onAssignHotbar,
  muted,
  onToggleMute,
  hapticsEnabled = true,
  onToggleHaptics,
  touchEnabled,
  onToggleTouch,
  onTouchMove,
  onTouchJump,
  onTouchPunch: _onTouchPunch,
  onTouchPunchStick,
  onPause,
  onResume,
  onRespawn,
  onOpenLeaderboard,
  onReturnToHub,
  onLeaveWorld,
  worlds,
  onRefreshWorlds,
  onJoinWorld,
  onCreateWorld,
  onToggleFavoriteWorld: _onToggleFavoriteWorld,
  chatMessages,
  onSendChat,
  onChatTyping,
  systemLogs = EMPTY_SYSTEM_LOGS,
  onClearSystemLogs,
  onSpliceSeeds: _onSpliceSeeds,
  onBuyGemStore,
  onEquipWearable,
  onClaimAchievement,
  onFriendAction,
  inspectInfo,
  onDismissInspect,
  toastMessage,
  connected,
  onReconnectNow,
  worldKind = 'standard',
  mineExpiresAt = null,
  riftCompletions = EMPTY_RIFT_COMPLETIONS,
  riftPermits = EMPTY_RIFT_PERMITS,
  riftProgress = null,
  onRiftAction,
  activeBuffs,
  unclaimedWl,
  exchange,
  fishingSnapshot,
  selectedBaitId,
  onSelectBait,
  onFishingInputLeft,
  onFishingInputRight,
  onFishingSteerAxis,
  onFishingPullTarget,
  onFishingReelerDragBegin,
  onFishingReelerPointer,
  onFishingReelerDragEnd,
  onFishingActionPress,
  onFishingCancelWaiting,
  onSubscribeFishingFrame,
  caughtFishSummary = null,
  onDismissCaughtFish,
  onExitMineShaft,
  onUseConsumable,
  onExchangeAction,
  onStartWorldCoreVaultboxPlacement,
  onCancelWorldCoreVaultboxPlacement,
  onStartWorldCoreFishArchivePlacement,
  onCancelWorldCoreFishArchivePlacement,
  onOpenHomeworldOverview,
  onOpenReservoir,
  onInspectTileCoords,
  onStartMatteragenRelocatePick,
  onCancelMatteragenRelocate,
  onEnterMyWorld,
  onTrashInventoryItem: _onTrashInventoryItem,
  onDropInventoryItem,
  maxInventorySlots = MAX_INVENTORY_SLOTS,
  onUpgradeInventorySlots,
  hasClaimedStarterLootbox: _hasClaimedStarterLootbox = false,
  onVendorAction,
  onNexusTeleport,
  entitiesSnapshot = null,
  onRefreshEntities,
  onTeleportEntity,
  orientation,
  zoomMultiplier = DEFAULT_ZOOM_MULTIPLIER,
  onChangeZoomMultiplier,
  contextAction: _contextAction = null,
  onTriggerContextAction: _onTriggerContextAction,
  showGhostPreview = true,
  showReachRing = true,
  onToggleGhostPreview,
  onToggleReachRing,
}) => {
  void _hasClaimedStarterLootbox;
  void _favoriteWorlds;
  void _recentWorlds;
  void _onToggleFavoriteWorld;
  void _onTrashInventoryItem;
  void _contextAction;
  void _onTriggerContextAction;
  const trackedOrientation = useViewportOrientation();
  const activeOrientation: DeviceOrientation = orientation ?? trackedOrientation;
  const isPortrait = activeOrientation === 'portrait';
  const isFishingActive = fishingSnapshot.phase !== 'IDLE_READY';
  const isMacroFishing =
    fishingSnapshot.phase === 'REELING' ||
    fishingSnapshot.phase === 'DAZE_REELER' ||
    fishingSnapshot.phase === 'LAND_READY';
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');

  const onTouchMoveRef = useRef(onTouchMove);
  onTouchMoveRef.current = onTouchMove;
  const onTouchJumpRef = useRef(onTouchJump);
  onTouchJumpRef.current = onTouchJump;
  const onTouchPunchStickRef = useRef(onTouchPunchStick);
  onTouchPunchStickRef.current = onTouchPunchStick;
  const onDismissPublicProfileRef = useRef(onDismissPublicProfile);
  onDismissPublicProfileRef.current = onDismissPublicProfile;
  const onDismissInspectRef = useRef(onDismissInspect);
  onDismissInspectRef.current = onDismissInspect;

  // Release any held touch movement/jump/punch states when fishing starts and hides nav controls
  useEffect(() => {
    if (!isFishingActive) return;
    onTouchMoveRef.current('left', false);
    onTouchMoveRef.current('right', false);
    onTouchJumpRef.current(false);
    onTouchPunchStickRef.current(false, 0, 0);
  }, [isFishingActive]);

  // Clear unrelated overlays/panels as soon as a live fish encounter enters macro focus
  useEffect(() => {
    if (!isMacroFishing) return;
    setZoomOpen((cur) => (cur ? false : cur));
    setActivePanel((cur) => (cur !== 'none' ? 'none' : cur));
    if (publicProfile && onDismissPublicProfileRef.current) {
      onDismissPublicProfileRef.current();
    }
    if (inspectInfo) {
      onDismissInspectRef.current();
    }
  }, [isMacroFishing, publicProfile, inspectInfo]);

  const [showPanelView, setShowPanelView] = useState<boolean>(true);
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);
  const zoomContainerRef = useRef<HTMLDivElement | null>(null);
  const [, setTextureRev] = useState<number>(0);
  const [chatSubTab, setChatSubTab] = useState<'world' | 'system'>('world');
  const [unreadSystemCount, setUnreadSystemCount] = useState<number>(0);
  const [unreadSystemTone, setUnreadSystemTone] = useState<'info' | 'gold' | 'emerald' | 'ruby'>('info');
  const lastSeenSystemSignatureRef = useRef<string>('');
  const [assignSlot, setAssignSlot] = useState<number>(1);
  void _onSpliceSeeds;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);

  const topLeftTriggerRef = useRef<HTMLButtonElement | null>(null);
  const topRightControlsRef = useRef<HTMLDivElement | null>(null);
  const drawerShellRef = useRef<HTMLDivElement | null>(null);
  const centerObstaclesRef = useRef<HTMLDivElement | null>(null);

  const [inspectedMastery, setInspectedMastery] = useState<InspectedMasteryRequest | null>(null);

  const handleInspectMastery = useCallback((kind: MasteryCoinDisciplineKind) => {
    setActivePanel('profile');
    setInspectedMastery((prev) => ({
      kind,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleClearInspectedMastery = useCallback((seq?: number) => {
    setInspectedMastery((prev) => {
      if (!prev) return null;
      if (seq !== undefined && prev.seq !== seq) return prev;
      return null;
    });
  }, []);

  const [trackerState, setTrackerState] = useState(() =>
    createInitialReactiveHudTrackerState({
      gems,
      alterbits,
      pixobytes,
      level,
      xp,
      cropMasteryLevel,
      cropMasteryXp,
      farmablockMasteryLevel,
      farmablockMasteryXp,
      playerXpCurve: gameConfig?.datasets?.playerMainXp,
      cropMasteryCurve: gameConfig?.datasets?.cropMastery,
      farmablockMasteryCurve: gameConfig?.datasets?.farmablockMastery,
    })
  );

  // Always-active reactive diffing across currency balances, Account Legacy XP, and Mastery XP
  useEffect(() => {
    const now = Date.now();
    setNowMs(now);
    setTrackerState((prev) =>
      diffTopHudValues(
        prev,
        {
          gems,
          alterbits,
          pixobytes,
          level,
          xp,
          cropMasteryLevel,
          cropMasteryXp,
          farmablockMasteryLevel,
          farmablockMasteryXp,
          playerXpCurve: gameConfig?.datasets?.playerMainXp,
          cropMasteryCurve: gameConfig?.datasets?.cropMastery,
          farmablockMasteryCurve: gameConfig?.datasets?.farmablockMastery,
        },
        now
      )
    );
  }, [
    gems,
    alterbits,
    pixobytes,
    level,
    xp,
    cropMasteryLevel,
    cropMasteryXp,
    farmablockMasteryLevel,
    farmablockMasteryXp,
    gameConfig?.datasets?.playerMainXp,
    gameConfig?.datasets?.cropMastery,
    gameConfig?.datasets?.farmablockMastery,
  ]);

  const activeReactiveIndicators = getActiveReactiveIndicatorsList(trackerState, nowMs);
  const xpPulseActive = trackerState.xpPulseExpiresAtMs > nowMs;
  const playerLevelUpActive = trackerState.playerLevelUpExpiresAtMs > nowMs;

  useEffect(() => {
    if (activeReactiveIndicators.length === 0 && !xpPulseActive && !playerLevelUpActive) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      setTrackerState((prev) => pruneExpiredReactiveIndicators(prev, t));
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeReactiveIndicators.length, xpPulseActive, playerLevelUpActive]);

  const primaryHoldEligible = isPrimaryHoldUnequipEligible(equipped.hand, selectedItemId);
  const primaryHoldEligibleRef = useRef<boolean>(primaryHoldEligible);
  primaryHoldEligibleRef.current = primaryHoldEligible;
  const equippedHandRef = useRef<number | undefined>(equipped.hand);
  equippedHandRef.current = equipped.hand;
  const primaryHoldStateRef = useRef<PrimaryHoldState>(createInitialPrimaryHoldState());
  const primaryHoldRafRef = useRef<number>(0);
  const primaryHoldTimerRef = useRef<number>(0);
  const [primaryHoldProgress, setPrimaryHoldProgress] = useState<PrimaryHoldProgress>(() =>
    computePrimaryHoldProgress(0, false)
  );

  const stopPrimaryHoldTimers = () => {
    if (primaryHoldRafRef.current) {
      window.cancelAnimationFrame(primaryHoldRafRef.current);
      primaryHoldRafRef.current = 0;
    }
    if (primaryHoldTimerRef.current) {
      window.clearTimeout(primaryHoldTimerRef.current);
      primaryHoldTimerRef.current = 0;
    }
  };

  useEffect(() => {
    if (primaryHoldEligible && !isFishingActive) return;
    stopPrimaryHoldTimers();
    primaryHoldStateRef.current = createInitialPrimaryHoldState();
    setPrimaryHoldProgress((prev) =>
      !prev.active && prev.ratio === 0 ? prev : computePrimaryHoldProgress(0, false)
    );
  }, [primaryHoldEligible, isFishingActive]);

  useEffect(() => {
    return () => {
      stopPrimaryHoldTimers();
    };
  }, []);

  const isViewingSystemTab = activePanel === 'chat' && chatSubTab === 'system';

  useEffect(() => {
    if (systemLogs.length === 0) {
      lastSeenSystemSignatureRef.current = '';
      return;
    }
    const latest = systemLogs[systemLogs.length - 1];
    const sig = `${latest.id}:${latest.count}:${systemLogs.length}`;
    if (!lastSeenSystemSignatureRef.current) {
      lastSeenSystemSignatureRef.current = sig;
      if (!isViewingSystemTab) {
        setUnreadSystemCount((c) => c + 1);
        setUnreadSystemTone(latest.tone);
      }
      return;
    }
    if (sig !== lastSeenSystemSignatureRef.current) {
      lastSeenSystemSignatureRef.current = sig;
      if (!isViewingSystemTab) {
        setUnreadSystemCount((c) => Math.min(99, c + 1));
        setUnreadSystemTone(latest.tone);
      }
    }
  }, [systemLogs, isViewingSystemTab]);

  useEffect(() => {
    if (isViewingSystemTab && unreadSystemCount > 0) {
      setUnreadSystemCount(0);
    }
  }, [isViewingSystemTab, unreadSystemCount]);

  useEffect(() => {
    preloadEnhancedGeneratorSprites();
    return subscribeTextureUpdates(() => setTextureRev((rev) => rev + 1));
  }, []);

  useEffect(() => {
    if (!zoomOpen) return;
    const handleOutside = (e: Event) => {
      if (zoomContainerRef.current && !zoomContainerRef.current.contains(e.target as Node)) {
        setZoomOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('mousedown', handleOutside, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('mousedown', handleOutside, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [zoomOpen]);

  useEffect(() => {
    const syncFullscreenState = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreenState);
    syncFullscreenState();
    return () => document.removeEventListener('fullscreenchange', syncFullscreenState);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // The browser/device may deny fullscreen; reflect the actual state.
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
  };

  useEffect(() => {
    if (
      worldKind !== 'mine_shaft' &&
      worldKind !== 'rift' &&
      activeBuffs.length === 0 &&
      !inspectInfo?.matteragenEngine &&
      !inspectInfo?.atmMachine
    ) {
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [worldKind, activeBuffs.length, inspectInfo?.matteragenEngine, inspectInfo?.atmMachine]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        if (globalOverlayStack.hasAny()) {
          return;
        }
        if (mode === 'paused') {
          return;
        }
        if (publicProfile && onDismissPublicProfile) {
          e.preventDefault();
          onDismissPublicProfile();
          return;
        }
        if (inspectInfo) {
          e.preventDefault();
          onDismissInspect();
          return;
        }
        if (activePanel !== 'none') {
          e.preventDefault();
          setActivePanel('none');
          return;
        }
      }
      if (mode !== 'playing') return;
      if (
        activePanel === 'profile' &&
        (e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'ArrowUp' ||
          e.code === 'KeyA' ||
          e.code === 'KeyD' ||
          e.code === 'KeyW' ||
          e.code === 'Space')
      ) {
        setActivePanel('none');
      }
      if (e.code === 'KeyB' || e.code === 'KeyI') {
        e.preventDefault();
        setActivePanel((cur) => (cur === 'backpack' ? 'none' : 'backpack'));
        return;
      }
      if (role === 'admin' && (e.key === 'F4' || e.code === 'Backquote')) {
        e.preventDefault();
        setActivePanel((cur) => {
          const next = cur === 'admin' ? 'none' : 'admin';
          if (next === 'admin') {
            onRefreshEntities?.();
            onRefreshWorlds?.();
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    role,
    publicProfile,
    onDismissPublicProfile,
    inspectInfo,
    onDismissInspect,
    activePanel,
    onRefreshEntities,
    onRefreshWorlds,
  ]);

  const liveBuffs = activeBuffs.filter((b) => b.expiresAt > nowMs);
  const mineRemainingSec =
    (worldKind === 'mine_shaft' || worldKind === 'rift') && mineExpiresAt
      ? Math.max(0, Math.ceil((mineExpiresAt - nowMs) / 1000))
      : null;
  const mineTimerText =
    mineRemainingSec !== null
      ? `${Math.floor(mineRemainingSec / 60)}:${String(mineRemainingSec % 60).padStart(2, '0')}`
      : null;

  const nextXp = xpForNextLevel(level, gameConfig?.datasets?.playerMainXp);
  const selectedDef = getItemDef(selectedItemId);

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((cur) => (cur === panel ? 'none' : panel));
  };

  const getQty = (itemId: number) => inventory.find((s) => s.itemId === itemId)?.qty ?? 0;

  const myRealms = worlds.filter((world) => world.ownerId === playerId);

  return (
    <div
      data-testid="game-hud-root"
      data-orientation={activeOrientation}
      className={`fixed inset-0 z-10 pointer-events-none flex flex-col justify-between ${
        isPortrait ? 'p-1.5' : 'p-2.5'
      }`}
    >
      {/* Top Perimeter Bar (Cleared during live-fish macro encounter: REELING / DAZE_REELER / LAND_READY) */}
      {!isMacroFishing ? (
      <div className={`flex items-start justify-between ${isPortrait ? 'gap-1.5' : 'gap-2'}`}>
        {/* Top-left Column: Recompartmentalized Profile Box + Separated Tight-Fit Gem Box + Chat & Friends */}
        <div
          className={`flex flex-col items-start gap-1.5 min-w-0 ${
            isPortrait ? 'max-w-[calc(100vw-8.5rem)]' : 'max-w-[calc(100vw-11rem)]'
          }`}
        >
          {showPanelView && (
            <div
              data-testid="hud-panel-view"
              className="animate-hud-slide-down max-w-full"
            >
              <ProfileDrawerModal
                expanded={activePanel === 'profile'}
                onToggleExpand={() => togglePanel('profile')}
                isPortrait={isPortrait}
                playerId={playerId}
                playerName={playerName}
                role={role}
                worldOwner={worldOwner}
                level={level}
                xp={xp}
                nextXp={nextXp}
                gems={gems}
                alterbits={alterbits}
                pixobytes={pixobytes}
                cropMasteryXp={cropMasteryXp}
                cropMasteryLevel={cropMasteryLevel}
                farmablockMasteryXp={farmablockMasteryXp}
                farmablockMasteryLevel={farmablockMasteryLevel}
                gameConfig={gameConfig}
                inventory={inventory}
                equipped={equipped}
                stats={stats}
                claimedAchievements={claimedAchievements}
                onClaimAchievement={onClaimAchievement}
                onEquipWearable={onEquipWearable}
                onClose={() => setActivePanel('none')}
                xpPulseActive={xpPulseActive}
                lastXpPulseKind={trackerState.lastXpPulseKind}
                playerLevelUpActive={playerLevelUpActive}
                playerLevelUpSeq={trackerState.playerLevelUpSeq}
                inspectedMastery={inspectedMastery}
                onClearInspectedMastery={handleClearInspectedMastery}
                triggerButtonRef={topLeftTriggerRef}
                drawerShellRef={drawerShellRef}
              />
            </div>
          )}
        </div>

        {/* Top-right: Mine Exit / Status + Minimal Zoom Drag Control + Menu Button */}
        <div
          ref={topRightControlsRef}
          className="pointer-events-auto flex items-center gap-1.5 shrink-0"
        >
          {worldKind === 'mine_shaft' && (
            <button
              type="button"
              data-testid="leave-mine-button"
              onClick={onExitMineShaft}
              className="h-8 sm:h-9 px-2.5 rounded-[9px] bg-[#3b2506]/90 hover:bg-[#4f3108] backdrop-blur-md border border-[#f5b942] text-[#fde68a] flex items-center gap-1 font-mono-num font-bold text-xs shadow-md cursor-pointer whitespace-nowrap"
            >
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>{mineTimerText ?? 'Mine'}</span>
              <span className="text-[10px] uppercase">Exit</span>
            </button>
          )}
          {worldKind === 'rift' && (
            <div
              data-testid="rift-world-hud"
              className="flex items-center gap-1.5"
            >
              <div className="h-8 sm:h-9 px-2.5 rounded-[9px] bg-[#160f30]/92 backdrop-blur-md border border-[#a78bfa]/75 text-[#ecf6ff] flex items-center gap-2 font-mono-num text-xs shadow-md whitespace-nowrap">
                <span className="font-pixel text-[10px] text-[#c4b5fd]">
                  T-{riftProgress?.riftTier ?? 1} RIFT
                </span>
                <span className="text-[#96b7d8]">·</span>
                <span
                  data-testid="rift-quota-readout"
                  className={riftProgress?.riftCompleted ? 'text-[#6ee7b7] font-bold' : 'text-[#fde68a] font-bold'}
                >
                  {riftProgress?.riftCompleted
                    ? 'COMPLETED!'
                    : `Ores ${riftProgress?.riftOresMined ?? 0}/${riftProgress?.riftOreQuota ?? 15}`}
                </span>
                <span className="text-[#96b7d8]">·</span>
                <span className="inline-flex items-center gap-1 text-[#7dd3fc] font-bold">
                  <Timer className="w-3.5 h-3.5 shrink-0" />
                  <span>{mineTimerText ?? '--:--'}</span>
                </span>
              </div>
              <button
                type="button"
                data-testid="leave-rift-button"
                onClick={onExitMineShaft}
                className="h-8 sm:h-9 px-2.5 rounded-[9px] bg-[#3b1224]/92 hover:bg-[#521933] backdrop-blur-md border border-[#f472b6] text-[#fbcfe8] font-bold text-[10px] uppercase tracking-wider shadow-md cursor-pointer whitespace-nowrap"
              >
                Exit Rift
              </button>
            </div>
          )}
          {!connected && (
            <button
              type="button"
              onClick={onReconnectNow}
              className="px-2.5 py-1 rounded-[8px] bg-[#450a0a]/90 hover:bg-[#7f1d1d] backdrop-blur-md border border-[#f87171] text-[10px] font-bold text-[#fecaca] cursor-pointer whitespace-nowrap"
            >
              Retry
            </button>
          )}

          {/* Owner-Only Homeworld Overview Shortcut (opens directly from anywhere inside own v2 Homeworld) */}
          {currentWorld &&
            isHomeworldV2(currentWorld) &&
            (currentWorld.worldLock?.ownerId === playerId || (role === 'admin' && adminWorldEdit)) &&
            onOpenHomeworldOverview && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="homeworld-owner-shortcut-btn"
                aria-label="Open Homeworld Overview"
                title="Homeworld Overview & Upgrades"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenHomeworldOverview();
                }}
                className="pixel-box !rounded-[8px] h-7 sm:h-8 px-2 flex items-center gap-1 text-[#fde68a] hover:text-[#ffffff] !border-[#f5b942]/75 cursor-pointer shrink-0"
              >
                <Home className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
                <span className="hidden sm:inline font-pixel text-[10px]">HOMEWORLD</span>
              </button>
            )}

          {/* Upper-Right Minimal Zoom Icon & Continuous Drag Bar */}
          <div
            ref={zoomContainerRef}
            className="relative flex items-center justify-end shrink-0"
          >
            {!zoomOpen ? (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-zoom-toggle"
                aria-label="Zoom"
                aria-expanded={false}
                title={`Zoom (${Math.round(zoomMultiplier * 100)}%)`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setZoomOpen(true);
                }}
                className="pixel-box !rounded-[8px] w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-[#ecf6ff] hover:text-[#38bdf8] cursor-pointer shrink-0"
              >
                <ZoomIn className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <div
                data-testid="hud-zoom-popover"
                className="pixel-box !rounded-[9px] h-8 sm:h-9 px-2 flex items-center gap-2 shrink-0"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Collapse Zoom"
                  onClick={() => setZoomOpen(false)}
                  className="text-[#ecf6ff] hover:text-[#38bdf8] cursor-pointer shrink-0 flex items-center justify-center"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  data-testid="hud-zoom-slider"
                  aria-label="Camera Zoom"
                  min={MIN_ZOOM_MULTIPLIER}
                  max={MAX_ZOOM_MULTIPLIER}
                  step={0.01}
                  value={zoomMultiplier}
                  onChange={(e) => onChangeZoomMultiplier?.(clampZoomMultiplier(e.target.value))}
                  className="hud-zoom-slider"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-zoom-reset"
                  title="Reset zoom to 100%"
                  onClick={() => onChangeZoomMultiplier?.(DEFAULT_ZOOM_MULTIPLIER)}
                  className="text-[10px] font-mono-num font-bold text-[#96b7d8] hover:text-[#ecf6ff] cursor-pointer shrink-0 min-w-[30px] text-right"
                >
                  {Math.round(zoomMultiplier * 100)}%
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-chat-button"
            aria-label="World Chat"
            title="World Chat"
            aria-expanded={activePanel === 'chat'}
            onClick={(e) => {
              e.currentTarget.blur();
              togglePanel('chat');
            }}
            className={`pixel-box !rounded-[8px] relative inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
              isPortrait ? 'w-7 h-7' : 'w-8 h-8'
            } ${
              activePanel === 'chat'
                ? '!border-[#38bdf8] bg-[#38bdf8]/24 text-[#7dd3fc]'
                : 'text-[#ecf6ff] hover:text-[#38bdf8] hover:!border-[#38bdf8]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            {unreadSystemCount > 0 && (
              <span
                data-testid="hud-chat-system-unread-badge"
                className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-[4px] bg-[#060d1b] border border-[#38bdf8]/75 text-[8px] font-mono-num font-bold text-[#ecf6ff] flex items-center justify-center gap-0.5"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    unreadSystemTone === 'gold'
                      ? 'bg-[#facc15]'
                      : unreadSystemTone === 'emerald'
                        ? 'bg-[#34d399]'
                        : unreadSystemTone === 'ruby'
                          ? 'bg-[#fb7185]'
                          : 'bg-[#38bdf8]'
                  }`}
                />
                <span>{unreadSystemCount}</span>
              </span>
            )}
          </button>

          {role === 'admin' && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-admin-quick-button"
              aria-label="Admin Workspace"
              title="Open Admin Workspace (F4 or `)"
              onClick={(e) => {
                e.currentTarget.blur();
                setActivePanel((cur) => {
                  const next = cur === 'admin' ? 'none' : 'admin';
                  if (next === 'admin') {
                    onRefreshEntities?.();
                    onRefreshWorlds?.();
                  }
                  return next;
                });
              }}
              className={`pixel-box !rounded-[8px] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                isPortrait ? 'w-7 h-7' : 'w-8 h-8'
              } ${
                activePanel === 'admin'
                  ? '!border-[#f5b942] bg-[#f5b942]/24 text-[#fde68a]'
                  : 'text-[#fde68a] hover:!border-[#f5b942]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-menu-button"
            aria-label="Menu"
            title="Menu"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className={`pixel-btn pixel-btn-wood relative ${
              isPortrait ? '!w-7 !h-7 !p-0' : '!w-8 !h-8 !p-0'
            } flex items-center justify-center !rounded-[8px] shrink-0`}
          >
            <Menu className="w-3.5 h-3.5 text-[#ecf6ff] shrink-0" />
            {incomingRequests.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-0.5 rounded-[4px] bg-[#dc2626] border border-[#fca5a5]/70 text-[8px] font-mono-num font-bold text-white flex items-center justify-center">
                {incomingRequests.length}
              </span>
            )}
          </button>
        </div>
      </div>
      ) : (
        <div aria-hidden="true" />
      )}

      {/* 3-Zone Temporary HUD Value Indicators Overlay (Mastery Coin Dock, Legacy XP Ribbon, Treasury Balance Rail) */}
      <HudValueIndicatorsOverlay
        trackerState={trackerState}
        nowMs={nowMs}
        isPortrait={isPortrait}
        isAdmin={role === 'admin'}
        isMacroFishing={isMacroFishing}
        profileExpanded={activePanel === 'profile'}
        zoomOpen={zoomOpen}
        worldKind={worldKind}
        connected={connected}
        topLeftTriggerRef={topLeftTriggerRef}
        topRightControlsRef={topRightControlsRef}
        drawerShellRef={drawerShellRef}
        centerObstaclesRef={centerObstaclesRef}
        onInspectMastery={handleInspectMastery}
      />

      {/* Active Timed Culinary Buffs + First-Login NEXUS Nudge + Fishing Reel CTA + Toast + Inspector */}
      <div
        ref={centerObstaclesRef}
        className="flex flex-col items-center gap-2 pointer-events-none"
      >
        {!isMacroFishing && worldName === 'NEXUS' && myRealms.length === 0 && (
          <div
            data-testid="nexus-first-login-nudge"
            className="pixel-box px-3.5 py-1.5 text-[11px] font-bold text-[#ecf6ff] text-center max-w-[92vw]"
          >
            Welcome to NEXUS! Head East (→) to the Realm Steward Deck to conjure your expandable Homeworld Sanctuary and open your Starter Supply Lootbox!
          </div>
        )}
        {!isMacroFishing && liveBuffs.length > 0 && (
          <div className="pixel-box flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1 text-[10px] font-mono-num text-[#5eead4]">
            {liveBuffs.map((b) => {
              const remSec = Math.max(0, Math.ceil((b.expiresAt - nowMs) / 1000));
              const m = Math.floor(remSec / 60);
              const s = String(remSec % 60).padStart(2, '0');
              return (
                <span key={b.buffType} className="font-bold">
                  {b.label} +{b.bonusPct}% ({m}:{s})
                </span>
              );
            })}
          </div>
        )}

        <FishingMinigameHud
          snapshot={fishingSnapshot}
          rodEquipped={Boolean(
            selectedDef?.toolKind === 'rod' ||
              (equipped.hand && getItemDef(equipped.hand)?.toolKind === 'rod')
          )}
          inventory={inventory}
          selectedBaitId={selectedBaitId}
          fishingSystem={gameConfig.fishing?.system}
          isPortrait={isPortrait}
          touchEnabled={touchEnabled}
          onSelectBait={onSelectBait}
          onInputLeftChange={onFishingInputLeft}
          onInputRightChange={onFishingInputRight}
          onSteerAxisChange={onFishingSteerAxis}
          onReticlePullTarget={onFishingPullTarget}
          onReelerDragBegin={onFishingReelerDragBegin}
          onReelerPointerSample={onFishingReelerPointer}
          onReelerDragEnd={onFishingReelerDragEnd}
          onActionPress={onFishingActionPress}
          onCancelWaiting={onFishingCancelWaiting}
          onSubscribeFrame={onSubscribeFishingFrame}
          caughtFishSummary={caughtFishSummary}
          onDismissCaughtFish={onDismissCaughtFish}
        />

        {!isMacroFishing && toastMessage && (
          <div className="pixel-wood-box text-[#fde68a] text-xs font-bold px-3.5 py-1.5 border-[#f5b942]/70">
            {toastMessage}
          </div>
        )}
        {!isMacroFishing && (
        <TileInspectModal
          inspectInfo={inspectInfo}
          playerId={playerId}
          playerName={playerName}
          role={role}
          adminWorldEdit={adminWorldEdit}
          worldName={worldName}
          worldOwnerId={worldOwnerId}
          worldXp={worldXp}
          worldLevel={worldLevel}
          worldCoreTokens={worldCoreTokens}
          worldHasFurnaceExpansion={worldHasFurnaceExpansion}
          worldHasVaultboxExpansion={worldHasVaultboxExpansion}
          worldHasFishArchiveExpansion={worldHasFishArchiveExpansion}
          playerCount={playerCount}
          coords={coords}
          gems={gems}
          alterbits={alterbits}
          pixobytes={pixobytes}
          unclaimedWl={unclaimedWl}
          nowMs={nowMs}
          gameConfig={gameConfig}
          inventory={inventory}
          cropMasteryLevel={cropMasteryLevel}
          worlds={worlds}
          riftCompletions={riftCompletions}
          riftPermits={riftPermits}
          onDismissInspect={onDismissInspect}
          onVendorAction={onVendorAction}
          onRiftAction={onRiftAction}
          onNexusTeleport={onNexusTeleport}
          onRefreshWorlds={onRefreshWorlds}
          onJoinWorld={onJoinWorld}
          onCreateWorld={onCreateWorld}
          currentWorld={currentWorld}
          onStartWorldCoreVaultboxPlacement={onStartWorldCoreVaultboxPlacement}
          onStartWorldCoreFishArchivePlacement={onStartWorldCoreFishArchivePlacement}
          onOpenReservoir={onOpenReservoir}
          onInspectTileCoords={onInspectTileCoords}
          onStartMatteragenRelocatePick={onStartMatteragenRelocatePick}
          onOpenExchange={() => {
            onDismissInspect();
            onExchangeAction({ action: 'list' });
            setActivePanel('exchange');
          }}
        />
        )}
      </div>

      {/* Bottom Perimeter: Temporarily hidden during active fishing (WAITING -> LAND_READY) to clear space for fishing controls.
          - Portrait Mode: Toolbar anchored at the bottom (order-2) retaining full Landscape scaling; Touch Controls elevated directly on top of the toolbar (order-1, tight 4px gap).
          - Landscape Mode: Single bottom row [Left Controls (order-1)] — [Center Toolbar (order-2)] — [Right Controls (order-3)]. */}
      {!isFishingActive && (
      <div
        data-testid="hud-bottom-perimeter"
        data-orientation={activeOrientation}
        className={
          isPortrait
            ? 'flex flex-col items-stretch justify-end gap-1'
            : 'flex flex-row items-end justify-between gap-2'
        }
      >
        {/* Center Hotbar / Toolbar (Bottom-most in Portrait [order-2], Center in Landscape [order-2]; retains identical Landscape scaling in both states) */}
        <div
          data-testid="hud-toolbar-container"
          className="pointer-events-auto order-2 flex flex-col items-center gap-1 self-center max-w-full"
        >
          {(selectedDef || (role === 'admin' && adminWorldEdit)) && (
            <div className="pixel-box !rounded-[8px] text-[10px] font-bold text-[#ecf6ff] px-2.5 py-[2px] whitespace-nowrap max-w-[92vw] truncate">
              {selectedDef ? selectedDef.name : 'System Edit Mode'}
              {role === 'admin' && adminWorldEdit && (
                <span className="text-[#fde68a] font-bold">
                  {' '}
                  · SysEdit Active
                </span>
              )}
            </div>
          )}
          <div
            data-testid="hud-hotbar"
            className="pixel-wood-box !rounded-[9px] flex items-center gap-1 p-1 max-w-full overflow-x-auto"
          >
            {hotbarItemIds.map((itemId, idx) => {
              const isPrimarySlot = idx === 0;
              const primaryBaseToolId = isWearableHandTool(equipped.hand)
                ? equipped.hand!
                : ITEM_IDS.FIST;
              const effectiveId = isPrimarySlot
                ? selectedItemId === ITEM_IDS.WRENCH
                  ? ITEM_IDS.WRENCH
                  : primaryBaseToolId
                : itemId;
              const def = getItemDef(effectiveId);
              const invSlot = inventory.find((s) => s.itemId === effectiveId);
              const isExemptTool =
                isPrimarySlot ||
                effectiveId === ITEM_IDS.FIST ||
                effectiveId === ITEM_IDS.WRENCH;
              const qty = isExemptTool ? null : getQty(effectiveId);
              const active = isPrimarySlot
                ? selectedItemId === primaryBaseToolId || selectedItemId === ITEM_IDS.WRENCH
                : selectedItemId === effectiveId;
              const hasDurability =
                typeof invSlot?.maxDurability === 'number' && invSlot.maxDurability > 0;
              const durRatio = hasDurability
                ? Math.max(
                    0,
                    Math.min(
                      1,
                      (invSlot!.durability ?? invSlot!.maxDurability!) / invSlot!.maxDurability!
                    )
                  )
                : 1;
              const primaryToolLabel = getItemDef(primaryBaseToolId)?.name ?? 'Fist';
              return (
                <button
                  key={`${idx}-${effectiveId}`}
                  type="button"
                  tabIndex={-1}
                  data-testid={`hotbar-slot-${idx + 1}`}
                  aria-label={
                    isPrimarySlot
                      ? `Slot 1: ${
                          selectedItemId === ITEM_IDS.WRENCH
                            ? `Wrench (Tap again for ${primaryToolLabel})`
                            : `${primaryToolLabel} (Tap again for Wrench)`
                        }`
                      : `Slot ${idx + 1}: ${def?.name ?? 'Empty'}`
                  }
                  title={
                    isPrimarySlot
                      ? `${def?.name ?? primaryToolLabel} · Tap while active to toggle ${primaryToolLabel}/Wrench`
                      : def
                        ? `${def.name}${qty !== null ? ` (${formatHudNumber(qty)})` : ''}`
                        : `Slot ${idx + 1}: Empty`
                  }
                  onPointerDown={(e) => {
                    if (!isPrimarySlot) return;
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    const eligible = primaryHoldEligibleRef.current;
                    if (!eligible || !equippedHandRef.current) return;
                    if (
                      primaryHoldStateRef.current.activePointerId !== null &&
                      primaryHoldStateRef.current.activePointerId !== e.pointerId
                    ) {
                      return;
                    }
                    const started = beginPrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId,
                      performance.now(),
                      true
                    );
                    primaryHoldStateRef.current = started;
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, true));

                    stopPrimaryHoldTimers();
                    const tickHold = () => {
                      const res = advancePrimaryHold(
                        primaryHoldStateRef.current,
                        performance.now(),
                        primaryHoldEligibleRef.current
                      );
                      primaryHoldStateRef.current = res.state;
                      if (res.triggeredUnequip && equippedHandRef.current) {
                        stopPrimaryHoldTimers();
                        setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                        onEquipWearable(equippedHandRef.current);
                        return;
                      }
                      if (res.state.activePointerId !== null && !res.state.completed) {
                        setPrimaryHoldProgress(computePrimaryHoldProgress(res.state.elapsedMs, true));
                        primaryHoldRafRef.current = window.requestAnimationFrame(tickHold);
                      }
                    };
                    primaryHoldRafRef.current = window.requestAnimationFrame(tickHold);
                    primaryHoldTimerRef.current = window.setTimeout(() => {
                      tickHold();
                    }, HOTBAR_PRIMARY_HOLD_MS + 4);
                  }}
                  onPointerUp={(e) => {
                    if (!isPrimarySlot) return;
                    if (primaryHoldStateRef.current.activePointerId !== e.pointerId) return;
                    stopPrimaryHoldTimers();
                    const rel = releasePrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId,
                      performance.now(),
                      primaryHoldEligibleRef.current
                    );
                    primaryHoldStateRef.current = rel.state;
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                    if (rel.triggeredUnequip && equippedHandRef.current) {
                      onEquipWearable(equippedHandRef.current);
                    }
                  }}
                  onPointerLeave={(e) => {
                    if (!isPrimarySlot) return;
                    if (primaryHoldStateRef.current.activePointerId !== e.pointerId) return;
                    stopPrimaryHoldTimers();
                    primaryHoldStateRef.current = cancelPrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId
                    );
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                  }}
                  onPointerCancel={(e) => {
                    if (!isPrimarySlot) return;
                    if (primaryHoldStateRef.current.activePointerId !== e.pointerId) return;
                    stopPrimaryHoldTimers();
                    primaryHoldStateRef.current = cancelPrimaryHold(
                      primaryHoldStateRef.current,
                      e.pointerId
                    );
                    setPrimaryHoldProgress(computePrimaryHoldProgress(0, false));
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isPrimarySlot) {
                      const { suppressed, state: nextHoldState } = consumePrimaryClickSuppression(
                        primaryHoldStateRef.current
                      );
                      primaryHoldStateRef.current = nextHoldState;
                      if (suppressed) {
                        return;
                      }
                      if (onTapPrimarySlot) onTapPrimarySlot();
                      else
                        onSelectItem(
                          selectedItemId === primaryBaseToolId ? ITEM_IDS.WRENCH : primaryBaseToolId
                        );
                      return;
                    }
                    setAssignSlot(idx);
                    if (effectiveId !== ITEM_IDS.AIR) onSelectItem(effectiveId);
                  }}
                  className={`pixel-slot ${
                    effectiveId === ITEM_IDS.AIR ? 'alteria-empty-slot' : ''
                  } relative w-[51px] h-[51px] shrink-0 flex flex-col items-center justify-center touch-none select-none cursor-pointer transition-transform ${
                    active
                      ? effectiveId === ITEM_IDS.WRENCH
                        ? '!bg-[#0c3559] !border-[#38bdf8] -translate-y-0.5 shadow-[0_0_10px_rgba(56,189,248,0.38)]'
                        : '!bg-[#3b2506]/90 !border-[#f5b942] -translate-y-0.5 shadow-[0_0_10px_rgba(245,185,66,0.34)]'
                      : ''
                  }`}
                >
                  {isPrimarySlot && primaryHoldEligible && primaryHoldProgress.active && (
                    <svg
                      viewBox="0 0 24 24"
                      shapeRendering="crispEdges"
                      data-testid="hotbar-slot-1-unequip-ring"
                      data-progress={primaryHoldProgress.pct}
                      data-segments={primaryHoldProgress.activeSegments}
                      className="pointer-events-none absolute inset-0 w-full h-full z-20"
                      aria-hidden="true"
                    >
                      {PRIMARY_HOLD_RADIAL_SEGMENTS.map((seg, sIdx) => {
                        const lit = sIdx < primaryHoldProgress.activeSegments;
                        const isLead = lit && sIdx === primaryHoldProgress.activeSegments - 1;
                        const fill = !lit
                          ? 'rgba(6, 13, 27, 0.72)'
                          : primaryHoldProgress.phaseColor === 'gold' || sIdx >= 6
                            ? isLead
                              ? '#fef08a'
                              : '#facc15'
                            : isLead
                              ? '#bae6fd'
                              : '#38bdf8';
                        return (
                          <rect
                            key={sIdx}
                            x={seg.x}
                            y={seg.y}
                            width={seg.w}
                            height={seg.h}
                            fill={fill}
                          />
                        );
                      })}
                    </svg>
                  )}
                  {effectiveId !== ITEM_IDS.AIR && (
                    <img
                      src={getItemIconUrl(effectiveId)}
                      alt={def?.name ?? 'Item'}
                      className="pixelated shrink-0 w-[29px] h-[29px]"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  {qty !== null && !hasDurability && (
                    <span
                      data-testid={`hotbar-item-qty-${idx + 1}`}
                      className="absolute bottom-[2px] right-[2px] rounded-full bg-[#060d1b]/95 border border-[#38bdf8]/60 px-[4px] py-[1px] text-[8px] font-mono-num font-bold text-[#ecf6ff] leading-none"
                    >
                      {formatHudNumber(qty)}x
                    </span>
                  )}
                  {hasDurability && (
                    <div className="absolute inset-x-1 bottom-0.5 h-1 rounded-full bg-[#060d1b] overflow-hidden">
                      <div
                        className={`h-full ${
                          durRatio > 0.4 ? 'bg-[#34d399]' : durRatio > 0.15 ? 'bg-[#f5b942]' : 'bg-[#f87171]'
                        }`}
                        style={{ width: `${Math.round(durRatio * 100)}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
            <div className="h-7 w-[1.5px] rounded-full bg-[#2c537e]/80 mx-0.5 shrink-0" />
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-backpack-button"
              aria-label="Backpack Inventory Toggle"
              aria-expanded={activePanel === 'backpack'}
              onClick={(e) => {
                e.currentTarget.blur();
                setActivePanel((cur) => (cur === 'backpack' ? 'none' : 'backpack'));
              }}
              className={`pixel-slot relative w-[51px] h-[51px] shrink-0 flex flex-col items-center justify-center gap-0.5 touch-none select-none cursor-pointer transition-transform ${
                activePanel === 'backpack'
                  ? '!bg-[#3b2506]/90 !border-[#f5b942] text-[#fde68a] -translate-y-0.5'
                  : 'text-[#ecf6ff]'
              }`}
            >
              <Backpack className="w-4 h-4" />
              <span className="text-[7px] font-pixel uppercase leading-none">Bag</span>
            </button>
          </div>
        </div>

        {/* Touch Controls: Elevated directly on top of the toolbar in Portrait (order-1); split left/right of Hotbar in Landscape */}
        <div
          data-testid="hud-touch-controls-row"
          className={
            isPortrait
              ? 'order-1 w-full flex items-end justify-between gap-2'
              : 'contents'
          }
        >
          {/* Left Touch Movement Controls */}
          <div className={`${isPortrait ? '' : 'order-1'} flex-1 flex items-end justify-start`}>
            {touchEnabled && (
              <div
                className={`pointer-events-auto flex items-center ${
                  isPortrait ? 'gap-1.5' : 'gap-2'
                }`}
                data-testid="touch-left-controls"
              >
                <button
                  type="button"
                  aria-label="Move Left"
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture failure
                    }
                    if (activePanel === 'profile') setActivePanel('none');
                    onTouchMove('left', true);
                  }}
                  onPointerUp={() => onTouchMove('left', false)}
                  onPointerCancel={() => onTouchMove('left', false)}
                  className={`hud-touch-arrow-btn ${
                    isPortrait ? 'w-14 h-14' : 'w-[68px] h-[68px]'
                  } flex items-center justify-center touch-none select-none cursor-pointer`}
                >
                  <PixelArrowIcon
                    direction="left"
                    className={isPortrait ? 'w-9 h-9' : 'w-11 h-11'}
                  />
                </button>
                <button
                  type="button"
                  aria-label="Move Right"
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture failure
                    }
                    if (activePanel === 'profile') setActivePanel('none');
                    onTouchMove('right', true);
                  }}
                  onPointerUp={() => onTouchMove('right', false)}
                  onPointerCancel={() => onTouchMove('right', false)}
                  className={`hud-touch-arrow-btn ${
                    isPortrait ? 'w-14 h-14' : 'w-[68px] h-[68px]'
                  } flex items-center justify-center touch-none select-none cursor-pointer`}
                >
                  <PixelArrowIcon
                    direction="right"
                    className={isPortrait ? 'w-9 h-9' : 'w-11 h-11'}
                  />
                </button>
              </div>
            )}
          </div>

          {/* Right Touch Punch Joystick & Jump Button */}
          <div className={`${isPortrait ? '' : 'order-3'} flex-1 flex items-end justify-end`}>
            {touchEnabled && (
              <div
                className={`pointer-events-auto flex items-end ${
                  isPortrait ? 'gap-1.5' : 'gap-2'
                }`}
                data-testid="touch-right-controls"
              >
                <PunchJoystick
                  selectedItemId={selectedItemId}
                  isPortrait={isPortrait}
                  onChange={(active, dx, dy) => {
                    if (active && activePanel === 'profile') setActivePanel('none');
                    onTouchPunchStick(active, dx, dy);
                  }}
                />
                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore synthetic pointer capture failure
                    }
                    if (activePanel === 'profile') setActivePanel('none');
                    onTouchJump(true);
                  }}
                  onPointerUp={() => onTouchJump(false)}
                  onPointerCancel={() => onTouchJump(false)}
                  className={`hud-touch-arrow-btn ${
                    isPortrait ? 'w-14 h-14' : 'w-[68px] h-[68px]'
                  } flex items-center justify-center touch-none select-none cursor-pointer`}
                >
                  <PixelArrowIcon
                    direction="up"
                    className={isPortrait ? 'w-9 h-9' : 'w-11 h-11'}
                  />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Gem Store Drawer (anchored below Top-Left Panel View + Chat row) */}
      {activePanel === 'store' && (
        <GemStoreDrawer
          isPortrait={isPortrait}
          gems={gems}
          gameConfig={gameConfig}
          onBuyGemStore={onBuyGemStore}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Connected Inventory UI: Backpack Layer <-> Player Wardrobe Panel */}
      {activePanel === 'backpack' && (
        <InventoryDrawerModal
          isPortrait={isPortrait}
          touchEnabled={touchEnabled}
          role={role}
          gems={gems}
          gameConfig={gameConfig}
          inventory={inventory}
          equipped={equipped}
          hotbarItemIds={hotbarItemIds}
          selectedItemId={selectedItemId}
          assignSlot={assignSlot}
          maxInventorySlots={maxInventorySlots}
          onSelectItem={onSelectItem}
          onAssignHotbar={onAssignHotbar}
          onChangeAssignSlot={setAssignSlot}
          onEquipWearable={onEquipWearable}
          onUseConsumable={onUseConsumable}
          onDropInventoryItem={onDropInventoryItem}
          onUpgradeInventorySlots={onUpgradeInventorySlots}
          onAdminAction={onAdminAction}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Public Player Profile Modal (opened via Wrench click on nearby player) */}
      {publicProfile && (
        <div
          data-testid="public-profile-modal"
          className="pointer-events-auto fixed inset-0 z-30 bg-[#040814]/65 backdrop-blur-[3px] flex items-center justify-center p-3"
        >
          <div
            className={`w-full max-w-xs pixel-box p-3 flex flex-col gap-2.5 text-[#ecf6ff] ${
              publicProfile.role === 'admin' ? 'hud-admin-frame' : ''
            }`}
          >
            <div
              className={`-mx-3 -mt-3 px-3 py-2 flex items-center justify-between gap-2 rounded-t-[8px] border-b ${
                publicProfile.role === 'admin'
                  ? 'border-[#f5b942]/45 bg-[#2a1a08]/75'
                  : 'pixel-box-header'
              }`}
            >
              <div
                className={`rounded-[7px] px-2.5 py-1 flex-1 min-w-0 flex items-center justify-between gap-1.5 ${
                  publicProfile.role === 'admin' ? 'hud-admin-namebox' : 'hud-metallic-player'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <RoleBadgeIcon
                    kind={publicProfile.role === 'admin' ? 'admin' : 'guest'}
                    className="w-6 h-6 shrink-0"
                  />
                  <h2
                    className={`hud-nameplate-text text-[18px] font-bold tracking-tight leading-none truncate ${
                      publicProfile.role === 'admin' ? 'text-[#fde047]' : 'text-[#ffffff]'
                    }`}
                  >
                    {publicProfile.playerName}
                  </h2>
                </div>
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[#060d1b]/90 border border-[#38bdf8]/45 text-[9px] font-bold text-[#ecf6ff] shrink-0">
                  {publicProfile.role === 'admin' ? 'ADMIN' : 'EXPLORER'}
                </span>
              </div>
              <WindowCloseButton
                size="sm"
                testId="public-profile-close-btn"
                ariaLabel="Close Player Profile"
                onClick={() => onDismissPublicProfile?.()}
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">Player Level</div>
                <div className="font-mono-num font-bold text-[#ecf6ff]">
                  LVL {formatHudNumber(publicProfile.level)}
                </div>
              </div>
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">Achievements</div>
                <div className="font-mono-num font-bold text-[#fde68a]">
                  {publicProfile.claimedAchievementsCount}/{publicProfile.totalAchievementsCount}
                </div>
              </div>
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#6ee7b7] uppercase font-bold">Crop Mastery</div>
                <div className="font-mono-num font-bold text-[#6ee7b7]">
                  LVL {formatHudNumber(publicProfile.cropMasteryLevel)}
                </div>
              </div>
              <div className="pixel-slot p-2">
                <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">Farmablock Mastery</div>
                <div className="font-mono-num font-bold text-[#7dd3fc]">
                  LVL {formatHudNumber(publicProfile.farmablockMasteryLevel)}
                </div>
              </div>
            </div>

            {publicProfile.ownedWorldName && (
              <div className="pixel-slot p-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="text-[9px] text-[#96b7d8] uppercase">Personal World</div>
                  <div className="font-bold text-[#fde68a] truncate">
                    {publicProfile.ownedWorldName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onJoinWorld(publicProfile.ownedWorldName!);
                    onDismissPublicProfile?.();
                  }}
                  className="pixel-btn pixel-btn-primary !py-1 !px-2.5 !text-[10px] shrink-0"
                >
                  Visit
                </button>
              </div>
            )}

            {publicProfile.playerId !== playerId &&
              !friends.some((f) => f.id === publicProfile.playerId) && (
                <button
                  type="button"
                  onClick={() => {
                    onFriendAction('send_request', publicProfile.playerName);
                  }}
                  className="pixel-btn pixel-btn-emerald w-full !py-1.5 !text-[10px]"
                >
                  Add Friend
                </button>
              )}
          </div>
        </div>
      )}

      {/* Top-Right Anchored World Chat & System Action Log Drawer (Floats Over All HUD Components at z-40) */}
      {activePanel === 'chat' && (
        <ChatDrawer
          isPortrait={isPortrait}
          worldName={worldName}
          chatSubTab={chatSubTab}
          onChangeTab={setChatSubTab}
          unreadSystemCount={unreadSystemCount}
          unreadSystemTone={unreadSystemTone}
          onClearUnreadSystem={() => setUnreadSystemCount(0)}
          chatMessages={chatMessages}
          systemLogs={systemLogs}
          onSendChat={onSendChat}
          onChatTyping={onChatTyping}
          onClearSystemLogs={onClearSystemLogs}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Global World Lock Exchange Drawer (Lazy-Loaded) */}
      {activePanel === 'exchange' && (
        <div
          onClick={() => setActivePanel('none')}
          className="pointer-events-auto fixed inset-0 z-30 bg-[#020816]/45 backdrop-blur-[1.5px] flex items-center justify-center p-2.5 md:items-start md:justify-end md:pt-10 md:pr-3 hud-backdrop-enter"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[min(680px,94vw)] h-[min(84dvh,620px)] pixel-box p-3 flex flex-col overflow-hidden shadow-[0_22px_56px_rgba(2,8,20,0.9)]"
          >
            <Suspense fallback={<HudLazyFallback label="Loading Exchange..." />}>
              <ExchangeModal
                playerId={playerId}
                gems={gems}
                inventory={inventory}
                unclaimedWl={unclaimedWl}
                exchange={exchange}
                onRefresh={() => onExchangeAction({ action: 'list' })}
                onPostListing={(opts) => onExchangeAction({ action: 'post', ...opts })}
                onBuyListing={(listingId) => onExchangeAction({ action: 'buy', listingId })}
                onCancelListing={(listingId) => onExchangeAction({ action: 'cancel', listingId })}
                onClaimWl={() => onExchangeAction({ action: 'claim_wl' })}
                onClose={() => setActivePanel('none')}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* In-World Administrator Dev Config & System World Modifier Overlay (Lazy-Loaded) */}
      {activePanel === 'admin' && role === 'admin' && (
        <div
          data-testid="hud-admin-panel-wrapper"
          data-orientation={activeOrientation}
          onClick={() => setActivePanel('none')}
          className={`pointer-events-auto fixed inset-0 z-40 bg-[#020816]/56 backdrop-blur-[2px] flex hud-backdrop-enter ${
            isPortrait
              ? 'flex-col justify-end items-center px-1.5 pb-1.5 pt-8'
              : 'items-center justify-center p-3 lg:p-5'
          }`}
        >
          <Suspense
            fallback={
              <div
                onClick={(e) => e.stopPropagation()}
                className="pixel-box hud-admin-frame p-4 min-w-[260px]"
              >
                <HudLazyFallback label="Loading Admin Suite..." />
              </div>
            }
          >
            <AdminPanel
              gameConfig={gameConfig}
              inWorld={true}
              worldName={worldName}
              coords={coords}
              playerId={playerId}
              playerName={playerName}
              gems={gems}
              alterbits={alterbits}
              pixobytes={pixobytes}
              level={level}
              xp={xp}
              cropMasteryLevel={cropMasteryLevel}
              cropMasteryXp={cropMasteryXp}
              farmablockMasteryLevel={farmablockMasteryLevel}
              farmablockMasteryXp={farmablockMasteryXp}
              inventory={inventory}
              equipped={equipped}
              adminWorldEdit={adminWorldEdit}
              adminBrushItemId={adminBrushItemId}
              onToggleAdminWorldEdit={onToggleAdminWorldEdit}
              onSaveConfig={onUpdateGameConfig}
              onAdminAction={onAdminAction}
              worlds={worlds}
              onRefreshWorlds={onRefreshWorlds}
              onWarpWorld={(target) => {
                onJoinWorld(target);
                setActivePanel('none');
              }}
              entitiesSnapshot={entitiesSnapshot}
              onRefreshEntities={onRefreshEntities}
              onTeleportEntity={onTeleportEntity}
              orientation={activeOrientation}
              onClose={() => setActivePanel('none')}
            />
          </Suspense>
        </div>
      )}

      {/* Redesigned In-Game Menu Modal (Memoized Sub-Panel) */}
      {mode === 'paused' && (
        <PauseMenuModal
          worldName={worldName}
          ownedWorldName={ownedWorldName}
          playerId={playerId}
          playerName={playerName}
          worldOwner={worldOwner}
          playerCount={playerCount}
          level={level}
          xp={xp}
          gems={gems}
          alterbits={alterbits}
          pixobytes={pixobytes}
          cropMasteryXp={cropMasteryXp}
          cropMasteryLevel={cropMasteryLevel}
          farmablockMasteryXp={farmablockMasteryXp}
          farmablockMasteryLevel={farmablockMasteryLevel}
          gameConfig={gameConfig}
          inventory={inventory}
          equipped={equipped}
          stats={stats}
          claimedAchievements={claimedAchievements}
          friends={friends}
          incomingRequests={incomingRequests}
          role={role}
          adminWorldEdit={Boolean(adminWorldEdit)}
          friendsCount={friends.length}
          incomingRequestsCount={incomingRequests.length}
          showPanelView={showPanelView}
          touchEnabled={touchEnabled}
          muted={muted}
          hapticsEnabled={hapticsEnabled}
          isFullscreen={isFullscreen}
          showGhostPreview={Boolean(showGhostPreview)}
          showReachRing={Boolean(showReachRing)}
          onResume={onResume}
          onRespawn={onRespawn}
          onOpenPanel={(panel) => setActivePanel(panel)}
          onClaimAchievement={onClaimAchievement}
          onEquipWearable={onEquipWearable}
          onFriendAction={onFriendAction}
          onJoinWorld={onJoinWorld}
          onEnterMyWorld={onEnterMyWorld}
          onTogglePanelView={() => setShowPanelView((v) => !v)}
          onToggleTouch={onToggleTouch}
          onToggleMute={onToggleMute}
          onToggleHaptics={onToggleHaptics}
          onToggleFullscreen={() => void toggleFullscreen()}
          onToggleGhostPreview={onToggleGhostPreview}
          onToggleReachRing={onToggleReachRing}
          onToggleAdminWorldEdit={onToggleAdminWorldEdit}
          onOpenLeaderboard={onOpenLeaderboard}
          onReturnToHub={onReturnToHub}
          onLeaveWorld={onLeaveWorld}
        />
      )}

      {/* WorldCore Lv.7 Vaultbox Interactive Placement Prompt */}
      {vaultboxPlacementActive && (
        <div
          data-testid="vaultbox-placement-banner"
          className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-30 pixel-box px-3.5 py-2 flex items-center gap-3 !border-[#34d399] shadow-lg"
        >
          <span className="text-xs font-bold text-[#6ee7b7]">
            {currentWorld && isHomeworldV2(currentWorld)
              ? 'Tap any highlighted green tile inside your Homeworld building area to place Vaultbox'
              : 'Tap any highlighted green tile within 5 tiles of WorldCore to place Vaultbox'}
          </span>
          <button
            type="button"
            data-testid="vaultbox-placement-cancel"
            onClick={() => onCancelWorldCoreVaultboxPlacement?.()}
            className="pixel-btn pixel-btn-danger !py-1 !px-2.5 !text-[10px] shrink-0"
          >
            Cancel
          </button>
        </div>
      )}

      {/* WorldCore Lv.10 Fish Archive Interactive Placement Prompt */}
      {fishArchivePlacementActive && (
        <div
          data-testid="fish-archive-placement-banner"
          className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-30 pixel-box px-3.5 py-2 flex items-center gap-3 !border-[#22d3ee] shadow-lg"
        >
          <span className="text-xs font-bold text-[#67e8f9]">
            {currentWorld && isHomeworldV2(currentWorld)
              ? 'Tap any highlighted cyan tile inside your Homeworld building area to place Fish Archive'
              : 'Tap any highlighted cyan tile within 5 tiles of WorldCore to place Fish Archive'}
          </span>
          <button
            type="button"
            data-testid="fish-archive-placement-cancel"
            onClick={() => onCancelWorldCoreFishArchivePlacement?.()}
            className="pixel-btn pixel-btn-danger !py-1 !px-2.5 !text-[10px] shrink-0"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Matteragen Atomic Relocation Interactive Prompt */}
      {matteragenRelocateActive && (
        <div
          data-testid="matteragen-relocate-banner"
          className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-30 pixel-box px-3.5 py-2 flex items-center gap-3 !border-[#2dd4bf] shadow-lg"
        >
          <span className="text-xs font-bold text-[#5eead4]">
            Tap any highlighted emerald tile to relocate Matteragen (preserves all upgrades)
          </span>
          <button
            type="button"
            data-testid="matteragen-relocate-cancel"
            onClick={() => onCancelMatteragenRelocate?.()}
            className="pixel-btn pixel-btn-danger !py-1 !px-2.5 !text-[10px] shrink-0"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BlockgroveEngine, type SmartContextAction, type TileInspectInfo } from './game/engine.ts';
import {
  GameSocketClient,
  type ActiveBuff,
  type AuthUserProfile,
  type ChatMessage,
  type ClientMessage,
  type ConnectionStateInfo,
  type ExchangeSnapshot,
  type FishingCastState,
  type FriendEntry,
  type FriendRequestEntry,
  type InventorySlot,
  type PublicPlayerProfile,
  type UserRole,
  type WorldSummary,
} from './game/network.ts';
import { getItemDef, getSceneryThemeSpec, ITEM_IDS, type PlayerStatKey } from './game/catalog.ts';
import { clampMaxInventorySlots, MAX_INVENTORY_SLOTS, TILE_SIZE } from './game/constants.ts';
import {
  clampZoomMultiplier,
  DEFAULT_ZOOM_MULTIPLIER,
  getZoomViewPreset,
  useViewportOrientation,
} from './game/orientation.ts';
import { cloneGameConfig, DEFAULT_GAME_CONFIG, setActiveDatasetConfig, type GameConfig } from './game/config.ts';
import type { RiftTier } from './game/rifts.ts';
import { syncLiveTextureOverrides } from './game/textureOverrides.ts';
import { isFishingRodItem, isWearableHandTool, sortInventorySlots } from './game/rules.ts';
import type { WorldState } from './game/worldGen.ts';
import { HOMEWORLD_RESERVOIR_MAX_Y, HOMEWORLD_RESERVOIR_MIN_X } from './game/homeworld.ts';
import type { EquippedWearables } from './game/pixelArt.ts';
import {
  APP_NAME,
  APP_VERSION,
  type ServerIdentityInfo,
} from './game/version.ts';
import {
  TitleScreen,
  type HostPrivateServerPayload,
  type LocalHostSummary,
} from './components/TitleScreen.tsx';
import { LoadingScreen } from './components/LoadingScreen.tsx';
import { ModeSelection } from './components/ModeSelection.tsx';
import { TapFeedbackOverlay } from './components/TapFeedbackOverlay.tsx';
import { AuthCinematicTransition } from './components/AuthCinematicTransition.tsx';
import {
  SystemResponseModal,
  WorldShutterTransition,
  type SystemResponseNotice,
} from './components/WorldShutterTransition.tsx';
import { HubPrepRecoveryDialog } from './components/HubPrepRecoveryDialog.tsx';
import {
  AuthTransitionController,
  type AuthTransitionPhase,
  type AuthTransitionSnapshot,
} from './game/authTransitionController.ts';
import {
  WorldTransitionController,
  type WorldTransitionPhase,
  type WorldTransitionSnapshot,
} from './game/worldTransitionController.ts';
import { globalOverlayStack } from './components/admin/overlayStack.ts';
import { GameHud } from './components/GameHud.tsx';
import { GameActionsProvider } from './contexts/GameActionsContext.tsx';
import { LeaderboardModal } from './components/LeaderboardModal.tsx';
import type { CaughtFishSummary } from './components/hud/FishingMinigameHud.tsx';
import { applyDirectHotbarAssignment } from './components/hud/hotbarAssign.ts';
import {
  DEFAULT_ANNOUNCEMENTS,
  type AnnouncementBroadcastBanner,
  type AnnouncementManageOptions,
  type GameAnnouncement,
} from './game/announcements.ts';
import { createFishingAudioHooks, soundEngine } from './game/audio.ts';
import { hapticService } from './game/haptics.ts';
import {
  FishingMinigameController,
  formatFishWeight,
  isBaitItem,
  type FishingMinigameSnapshot,
} from './game/fishing.ts';
import {
  clearSupabaseBrowserSession,
  consumeOfficialSupabaseOAuthToken,
  consumePendingSupabaseOAuthAttempt,
  isRunningInIframe,
  isSupabaseBrowserAuthConfigured,
  savePendingSupabaseOAuthAttempt,
} from './lib/supabaseClient.ts';

import {
  apiFetch,
  clearStoredAuthToken,
  extractJoinCodeFromLocation,
  getActivePrivateServer,
  getConnectionMode,
  getCustomServerUrl,
  getEffectiveServerBaseUrl,
  getResolvedServerOrigin,
  getStoredAuthToken,
  isPackagedWebViewOrigin,
  savePrivateServerHistory,
  setActivePrivateServer,
  setConnectionMode,
  setCustomServerUrl,
  setStoredAuthToken,
  type ActivePrivateServerTarget,
  type ConnectionMode,
} from './lib/connectionMode.ts';
import { localVirtualServer } from './game/offline/localVirtualServer.ts';

type AppState = 'auth' | 'loading' | 'hub' | 'playing' | 'paused';

export interface SystemLogEntry {
  id: string;
  text: string;
  tone: 'info' | 'gold' | 'emerald' | 'ruby';
  timestamp: number;
  count: number;
}

const ZOOM_VIEW_STORAGE_KEY = 'alteria_zoom_view_index';
const ZOOM_MULTIPLIER_STORAGE_KEY = 'alteria_zoom_multiplier';

function makeTxId(): string {
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const DEFAULT_STATS: Record<PlayerStatKey, number> = {
  blocksBroken: 0,
  blocksPlaced: 0,
  treesHarvested: 0,
  seedsSpliced: 0,
  storePurchases: 0,
  vendingTrades: 0,
  locksPlaced: 0,
  friendsAdded: 0,
  oresMined: 0,
  fishCaught: 0,
  itemsSmelted: 0,
  exchangeTrades: 0,
};



const DEFAULT_EXCHANGE: ExchangeSnapshot = {
  listings: [],
  priceStats: {},
  totalWlBurned: 0,
  totalGemsCleared: 0,
};

const EMPTY_HOTBAR = [
  ITEM_IDS.FIST,
  ITEM_IDS.AIR,
  ITEM_IDS.AIR,
  ITEM_IDS.AIR,
  ITEM_IDS.AIR,
];

/**
 * Confirms React DOM mount (useLayoutEffect) + 2 browser animation frames of paint commit
 * for the live ModeSelection Hub behind the 100% opaque transition canvas before Phase 5
 * (hex-lattice crystal aperture) begins opening. Never relies on an arbitrary timeout alone.
 */
const HubMountPaintConfirm: React.FC<{
  runId: number;
  onConfirmed: (runId: number) => void;
}> = ({ runId, onConfirmed }) => {
  const onConfirmedRef = useRef(onConfirmed);
  onConfirmedRef.current = onConfirmed;

  useLayoutEffect(() => {
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      if (cancelled) return;
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        onConfirmedRef.current(runId);
      });
    });
    return () => {
      cancelled = true;
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [runId]);

  return null;
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BlockgroveEngine | null>(null);
  const socketRef = useRef<GameSocketClient | null>(null);
  const modeRef = useRef<AppState>('auth');
  const playerIdRef = useRef<string>('');
  const playerNameRef = useRef<string>('Explorer');
  const isTestingAccountRef = useRef<boolean>(false);

  const [appState, setAppState] = useState<AppState>('auth');
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [loadingText, setLoadingText] = useState<{ title: string; subtitle?: string }>({
    title: `Loading ${APP_NAME}...`,
    subtitle: 'Connecting to world servers',
  });
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [pendingJoinCode, setPendingJoinCode] = useState<string | null>(() => {
    const code = extractJoinCodeFromLocation();
    return code || null;
  });
  const [connectionMode, setConnectionModeState] = useState<ConnectionMode>(() => {
    if (extractJoinCodeFromLocation()) {
      setConnectionMode('private');
      return 'private';
    }
    return getConnectionMode();
  });
  const [customServerUrl, setCustomServerUrlState] = useState<string>(() => getCustomServerUrl());
  const [activePrivateServer, setActivePrivateServerState] = useState<ActivePrivateServerTarget | null>(
    () => getActivePrivateServer()
  );
  const [serverInfo, setServerInfo] = useState<ServerIdentityInfo | null>(null);
  const [localHostSummary, setLocalHostSummary] = useState<LocalHostSummary | null>(null);

  const refreshLocalHostSummary = useCallback(async () => {
    try {
      const summary = await localVirtualServer.getLocalSummary();
      setLocalHostSummary(summary);
    } catch {
      setLocalHostSummary(null);
    }
  }, []);

  useEffect(() => {
    if (appState === 'auth' && connectionMode === 'offline_local') {
      void refreshLocalHostSummary();
    }
  }, [appState, connectionMode, refreshLocalHostSummary]);

  const handleChangeConnectionMode = useCallback(
    (nextMode: ConnectionMode) => {
      setConnectionMode(nextMode);
      setConnectionModeState(nextMode);
      setServerInfo(null);
      setErrorMessage(null);
      setHubPrepRecovery(null);
      socketRef.current?.disconnect();
      if (nextMode === 'offline_local') {
        void refreshLocalHostSummary();
      }
    },
    [refreshLocalHostSummary]
  );

  const handleSelectPrivateServer = useCallback((target: ActivePrivateServerTarget | null) => {
    setActivePrivateServer(target);
    setActivePrivateServerState(target);
    if (target) {
      savePrivateServerHistory(target);
    }
  }, []);

  const handleChangeCustomServerUrl = useCallback((rawUrl: string) => {
    const clean = setCustomServerUrl(rawUrl);
    setCustomServerUrlState(clean);
  }, []);

  const handleExportLocalBackup = useCallback(async () => {
    const json = await localVirtualServer.exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `alteria-offline-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const handleImportLocalBackup = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; message: string }> => {
      const result = await localVirtualServer.importBackupJson(jsonText);
      if (result.ok) {
        clearStoredAuthToken('offline_local');
        await refreshLocalHostSummary();
        return {
          ok: true,
          message: `Restored ${result.accountCount ?? 0} profile(s) & ${result.worldCount ?? 0} world(s).`,
        };
      }
      return {
        ok: false,
        message: result.error || 'Could not restore backup file.',
      };
    },
    [refreshLocalHostSummary]
  );

  // Authentication-to-Main-Menu Cinematic Transition Controller (strictly Login/Register -> Hub)
  const authTransitionControllerRef = useRef<AuthTransitionController | null>(null);
  if (!authTransitionControllerRef.current) {
    authTransitionControllerRef.current = new AuthTransitionController();
  }
  const [authTransitionActive, setAuthTransitionActive] = useState(false);
  const [authMountPendingRunId, setAuthMountPendingRunId] = useState<number | null>(null);
  const authStageRef = useRef<HTMLDivElement | null>(null);
  const hubStageRef = useRef<HTMLDivElement | null>(null);

  // World Entry / Voluntary Exit Cinematic Shutter Transition Controller
  const worldTransitionControllerRef = useRef<WorldTransitionController | null>(null);
  if (!worldTransitionControllerRef.current) {
    worldTransitionControllerRef.current = new WorldTransitionController();
  }
  const [worldTransitionActive, setWorldTransitionActive] = useState(false);
  const [worldExitHubPendingRunId, setWorldExitHubPendingRunId] = useState<number | null>(null);
  const pendingWorldJoinTargetRef = useRef<string | null>(null);
  const cancelWorldPreloadPaintRef = useRef<(() => void) | null>(null);
  const [systemResponseNotice, setSystemResponseNotice] = useState<SystemResponseNotice | null>(
    null
  );

  // Authenticated Hub Preparation Recovery (strictly for rare post-auth fatal prep failure)
  const [hubPrepRecovery, setHubPrepRecovery] = useState<{
    token: string;
    user: AuthUserProfile;
    gameConfig: GameConfig;
    message: string;
    retrying: boolean;
  } | null>(null);
  const hubPrepRecoveryRef = useRef(hubPrepRecovery);
  hubPrepRecoveryRef.current = hubPrepRecovery;

  const [playerId, setPlayerId] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('Explorer');
  const [email, setEmail] = useState<string>('');
  const [role, setRole] = useState<UserRole>('player');
  const [worldName, setWorldName] = useState<string>('NEXUS');
  const [ownedWorldName, setOwnedWorldName] = useState<string | null>(null);
  const [worldOwner, setWorldOwner] = useState<string | null>(null);
  const [worldOwnerId, setWorldOwnerId] = useState<string | null>(null);
  const [worldKind, setWorldKind] = useState<'standard' | 'mine_shaft' | 'rift'>('standard');
  const [mineExpiresAt, setMineExpiresAt] = useState<number | null>(null);
  const [riftCompletions, setRiftCompletions] = useState<Record<number, number>>({});
  const [riftPermits, setRiftPermits] = useState<Record<number, boolean>>({});
  const [riftProgress, setRiftProgress] = useState<{
    riftTier: number;
    riftOresMined: number;
    riftOreQuota: number;
    riftTotalOres: number;
    riftCompleted: boolean;
  } | null>(null);
  const [playerCount, setPlayerCount] = useState<number>(1);
  const [serverRevision, setServerRevision] = useState<number>(0);
  const [coords, setCoords] = useState<{ tx: number; ty: number }>({ tx: 50, ty: 29 });
  const [gems, setGems] = useState<number>(0);
  const [alterbits, setAlterbits] = useState<number>(0);
  const [pixobytes, setPixobytes] = useState<number>(0);
  const [hasClaimedStarterLootbox, setHasClaimedStarterLootbox] = useState<boolean>(false);
  const [xp, setXp] = useState<number>(0);
  const [level, setLevel] = useState<number>(1);
  const [worldXp, setWorldXp] = useState<number>(0);
  const [worldLevel, setWorldLevel] = useState<number>(1);
  const [worldCoreTokens, setWorldCoreTokens] = useState<number>(0);
  const [worldHasFurnaceExpansion, setWorldHasFurnaceExpansion] = useState<boolean>(false);
  const [worldHasVaultboxExpansion, setWorldHasVaultboxExpansion] = useState<boolean>(false);
  const [worldHasFishArchiveExpansion, setWorldHasFishArchiveExpansion] = useState<boolean>(false);
  const [vaultboxPlacementActive, setVaultboxPlacementActive] = useState<boolean>(false);
  const [fishArchivePlacementActive, setFishArchivePlacementActive] = useState<boolean>(false);
  const [matteragenRelocateSource, setMatteragenRelocateSource] = useState<{ tx: number; ty: number } | null>(null);
  const [currentWorld, setCurrentWorld] = useState<WorldState | null>(null);
  const [cropMasteryXp, setCropMasteryXp] = useState<number>(0);
  const [cropMasteryLevel, setCropMasteryLevel] = useState<number>(1);
  const [farmablockMasteryXp, setFarmablockMasteryXp] = useState<number>(0);
  const [farmablockMasteryLevel, setFarmablockMasteryLevel] = useState<number>(1);
  const [publicProfile, setPublicProfile] = useState<PublicPlayerProfile | null>(null);
  const [inventory, setInventory] = useState<InventorySlot[]>([
    { itemId: ITEM_IDS.FIST, qty: 1 },
    { itemId: ITEM_IDS.WRENCH, qty: 1 },
  ]);
  const [maxInventorySlots, setMaxInventorySlots] = useState<number>(MAX_INVENTORY_SLOTS);
  const [equipped, setEquipped] = useState<EquippedWearables>({});
  const [stats, setStats] = useState<Record<PlayerStatKey, number>>(DEFAULT_STATS);
  const [claimedAchievements, setClaimedAchievements] = useState<string[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestEntry[]>([]);
  const [favoriteWorlds, setFavoriteWorlds] = useState<string[]>(['NEXUS']);
  const [recentWorlds, setRecentWorlds] = useState<string[]>(['NEXUS']);
  const [activeBuffs, setActiveBuffs] = useState<ActiveBuff[]>([]);
  const [unclaimedWl, setUnclaimedWl] = useState<number>(0);
  const [exchangeSnapshot, setExchangeSnapshot] = useState<ExchangeSnapshot>(DEFAULT_EXCHANGE);
  const maxReelerSpeedRef = useRef<number>(
    DEFAULT_GAME_CONFIG.fishing.system.minigame.reeler_max_angular_speed_rad
  );
  const fishingControllerRef = useRef<FishingMinigameController | null>(null);
  if (!fishingControllerRef.current) {
    fishingControllerRef.current = new FishingMinigameController({
      hooks: createFishingAudioHooks({
        haptics: hapticService,
        maxAngularSpeedRad: () => maxReelerSpeedRef.current,
      }),
    });
  }
  const fishingInputRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const [fishingSnapshot, setFishingSnapshot] = useState<FishingMinigameSnapshot>(() =>
    fishingControllerRef.current!.getSnapshot()
  );
  const [caughtFishSummary, setCaughtFishSummary] = useState<CaughtFishSummary | null>(null);
  const [selectedBaitId, setSelectedBaitId] = useState<number | null>(null);
  const [hotbarItemIds, setHotbarItemIds] = useState<number[]>(EMPTY_HOTBAR);
  const [selectedItemId, setSelectedItemId] = useState<number>(ITEM_IDS.FIST);
  const [gameConfig, setGameConfig] = useState<GameConfig>(() => cloneGameConfig(DEFAULT_GAME_CONFIG));
  const [muted, setMuted] = useState<boolean>(false);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => hapticService.isEnabled());
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: coarse)').matches ||
        (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
      : false
  );
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [announcements, setAnnouncements] = useState<GameAnnouncement[]>(DEFAULT_ANNOUNCEMENTS);
  const [broadcastBanner, setBroadcastBanner] = useState<AnnouncementBroadcastBanner | null>(null);
  const broadcastTimerRef = useRef<number | null>(null);
  const [worldEntities, setWorldEntities] = useState<import('./components/AdminEntityPanel.tsx').WorldEntitiesSnapshot | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemLogEntry[]>([]);
  const [inspectInfo, setInspectInfo] = useState<TileInspectInfo | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connected, setConnected] = useState<boolean>(false);
  const [connectionInfo, setConnectionInfo] = useState<ConnectionStateInfo>({
    phase: 'disconnected',
    attempt: 0,
    maxAttempts: 4,
  });
  const [adminWorldEdit, setAdminWorldEdit] = useState<boolean>(false);
  const [adminBrushItemId, setAdminBrushItemId] = useState<number | null>(null);
  const orientation = useViewportOrientation();
  const [zoomMultiplier, setZoomMultiplier] = useState<number>(() => {
    try {
      const savedMult = Number(localStorage.getItem(ZOOM_MULTIPLIER_STORAGE_KEY));
      if (Number.isFinite(savedMult) && savedMult > 0) {
        return clampZoomMultiplier(savedMult);
      }
      const savedView = Number(localStorage.getItem(ZOOM_VIEW_STORAGE_KEY));
      if (Number.isFinite(savedView) && savedView >= 1 && savedView <= 5) {
        return getZoomViewPreset(savedView).multiplier;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_ZOOM_MULTIPLIER;
  });
  const [contextAction, setContextAction] = useState<SmartContextAction | null>(null);
  const [showGhostPreview, setShowGhostPreview] = useState<boolean>(() => {
    try {
      return localStorage.getItem('alteria_ghost_preview') !== '0';
    } catch {
      return true;
    }
  });
  const [showReachRing, setShowReachRing] = useState<boolean>(() => {
    try {
      return localStorage.getItem('alteria_reach_ring') !== '0';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    engineRef.current?.setCanvasHelpers({ showGhostPreview, showReachRing });
    try {
      localStorage.setItem('alteria_ghost_preview', showGhostPreview ? '1' : '0');
      localStorage.setItem('alteria_reach_ring', showReachRing ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [showGhostPreview, showReachRing]);



  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const showBroadcastBanner = useCallback((banner: AnnouncementBroadcastBanner | undefined | null) => {
    if (!banner || !banner.title) return;
    if (broadcastTimerRef.current !== null) {
      window.clearTimeout(broadcastTimerRef.current);
      broadcastTimerRef.current = null;
    }
    setBroadcastBanner(banner);
    broadcastTimerRef.current = window.setTimeout(() => {
      setBroadcastBanner((cur) => (cur?.issuedAt === banner.issuedAt ? null : cur));
      broadcastTimerRef.current = null;
    }, 9000);
  }, []);

  const appendSystemLog = useCallback(
    (text: string, tone: 'info' | 'gold' | 'emerald' | 'ruby') => {
      const clean = text.trim();
      if (!clean) return;
      const now = Date.now();
      setSystemLogs((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.text === clean) {
          const updated: SystemLogEntry = {
            ...last,
            tone,
            timestamp: now,
            count: last.count + 1,
          };
          return [...prev.slice(0, -1), updated];
        }
        const entry: SystemLogEntry = {
          id: `sys_${now}_${Math.random().toString(36).slice(2, 7)}`,
          text: clean,
          tone,
          timestamp: now,
          count: 1,
        };
        return [...prev.slice(-79), entry];
      });
    },
    []
  );

  const primarySlotToolId = isWearableHandTool(equipped.hand) ? equipped.hand! : ITEM_IDS.FIST;
  const primarySlotToolIdRef = useRef<number>(primarySlotToolId);
  const prevPrimarySlotToolIdRef = useRef<number>(primarySlotToolId);
  const selectedItemIdRef = useRef<number>(selectedItemId);
  primarySlotToolIdRef.current = primarySlotToolId;
  selectedItemIdRef.current = selectedItemId;

  useEffect(() => {
    const prevBase = prevPrimarySlotToolIdRef.current;
    if (prevBase === primarySlotToolId) return;
    prevPrimarySlotToolIdRef.current = primarySlotToolId;

    setHotbarItemIds((prev) => {
      if (prev[0] === ITEM_IDS.WRENCH) return prev;
      return [primarySlotToolId, ...prev.slice(1)];
    });

    setSelectedItemId((cur) => {
      if (cur === prevBase || (isWearableHandTool(cur) && cur !== primarySlotToolId)) {
        engineRef.current?.setSelectedItem(primarySlotToolId);
        return primarySlotToolId;
      }
      return cur;
    });
  }, [primarySlotToolId]);

  const syncHotbarWithInventory = useCallback((inv: InventorySlot[]) => {
    setHotbarItemIds((prev) => {
      const next = prev.slice(0, EMPTY_HOTBAR.length);
      while (next.length < EMPTY_HOTBAR.length) {
        next.push(ITEM_IDS.AIR);
      }
      const baseSlot1 = primarySlotToolIdRef.current;
      next[0] = prev[0] === ITEM_IDS.WRENCH ? ITEM_IDS.WRENCH : baseSlot1;

      // Clear hotbar quick slots 2..5 if quantity dropped to 0, pruned, or is a wearable hand tool
      for (let i = 1; i < next.length; i++) {
        const id = next[i];
        if (
          id !== ITEM_IDS.AIR &&
          (!getItemDef(id) ||
            isWearableHandTool(id) ||
            getItemDef(id)?.category === 'wearable' ||
            !inv.some((s) => s.itemId === id && s.qty > 0))
        ) {
          next[i] = ITEM_IDS.AIR;
        }
      }

      // Auto-populate empty quick slots 2..5 with placeables or consumables ONLY (never wearable hand tools)
      for (const slot of inv) {
        if (slot.qty <= 0 || slot.itemId === ITEM_IDS.FIST || slot.itemId === ITEM_IDS.WRENCH) continue;
        const def = getItemDef(slot.itemId);
        if (
          !def ||
          def.category === 'wearable' ||
          isWearableHandTool(slot.itemId) ||
          (!def.placeable && def.category !== 'consumable')
        ) {
          continue;
        }
        if (next.includes(slot.itemId)) continue;
        const emptyIdx = next.findIndex((id, idx) => idx >= 1 && id === ITEM_IDS.AIR);
        if (emptyIdx !== -1) {
          next[emptyIdx] = slot.itemId;
        }
      }
      return next;
    });
  }, []);

  const applyUserProfile = useCallback(
    (user: AuthUserProfile) => {
      playerIdRef.current = user.playerId;
      playerNameRef.current = user.playerName;
      isTestingAccountRef.current = Boolean(user.isTestingAccount);
      setPlayerId(user.playerId);
      setPlayerName(user.playerName);
      setEmail(user.email);
      setRole(user.role);
      if (user.serverInfo) {
        setServerInfo(user.serverInfo);
      }
      setOwnedWorldName(user.ownedWorldName ?? null);
      setGems(user.gems);
      setAlterbits(user.alterbits ?? 0);
      setPixobytes(user.pixobytes ?? 0);
      setHasClaimedStarterLootbox(Boolean(user.hasClaimedStarterLootbox));
      setXp(user.xp);
      setLevel(user.level);
      setCropMasteryXp(user.cropMasteryXp ?? 0);
      setCropMasteryLevel(user.cropMasteryLevel ?? 1);
      setFarmablockMasteryXp(user.farmablockMasteryXp ?? 0);
      setFarmablockMasteryLevel(user.farmablockMasteryLevel ?? 1);
      const cleanInv = sortInventorySlots(
        (user.inventory ?? []).filter((s) => Boolean(getItemDef(s.itemId)))
      );
      setInventory(cleanInv);
      setMaxInventorySlots(clampMaxInventorySlots(user.maxInventorySlots));
      syncHotbarWithInventory(cleanInv);
      const safeEquipped = user.equipped ?? {};
      setEquipped(safeEquipped);
      setStats({ ...DEFAULT_STATS, ...(user.stats ?? {}) });
      setClaimedAchievements(user.claimedAchievements ?? []);
      setFriends(user.friends ?? []);
      setIncomingRequests(user.incomingRequests ?? []);
      setFavoriteWorlds(user.favoriteWorlds?.length ? user.favoriteWorlds : ['NEXUS']);
      setRecentWorlds(user.recentWorlds?.length ? user.recentWorlds : ['NEXUS']);
      const buffs = user.activeBuffs ?? [];
      setActiveBuffs(buffs);
      setUnclaimedWl(user.unclaimedWl ?? 0);
      setRiftCompletions(user.riftCompletions ?? {});
      setRiftPermits(user.riftPermits ?? {});
      engineRef.current?.setLocalIdentity(
        user.playerId,
        user.playerName,
        '#3f8fd9',
        safeEquipped,
        user.role
      );
      engineRef.current?.setActiveBuffs(buffs);
      if (user.role !== 'admin') {
        setAdminWorldEdit(false);
        setAdminBrushItemId(null);
        engineRef.current?.setAdminWorldEdit(false, null);
      }
    },
    [syncHotbarWithInventory]
  );

  // Sync body dataset state & engine mode (background music disabled; SFX-only experience)
  useEffect(() => {
    modeRef.current = appState;
    document.body.dataset.state = appState;
    soundEngine.stopAllThemes();
    if (appState === 'playing') {
      engineRef.current?.setMode('playing');
    } else if (appState === 'paused') {
      engineRef.current?.setMode('paused');
    } else {
      engineRef.current?.setMode('title');
    }
  }, [appState]);
  useEffect(() => {
    engineRef.current?.setZoomMultiplier(zoomMultiplier);
    try {
      localStorage.setItem(ZOOM_MULTIPLIER_STORAGE_KEY, String(zoomMultiplier));
    } catch {
      // ignore storage errors
    }
  }, [zoomMultiplier, orientation]);

  useEffect(() => {
    setActiveDatasetConfig(gameConfig.datasets);
    syncLiveTextureOverrides(gameConfig);
    const reelerCap = Number(gameConfig.fishing?.system?.minigame?.reeler_max_angular_speed_rad);
    if (Number.isFinite(reelerCap) && reelerCap > 0) {
      maxReelerSpeedRef.current = reelerCap;
    }
  }, [gameConfig]);

  useEffect(() => {
    engineRef.current?.setVaultboxPlacementMode(vaultboxPlacementActive);
  }, [vaultboxPlacementActive]);

  useEffect(() => {
    engineRef.current?.setFishArchivePlacementMode(fishArchivePlacementActive);
  }, [fishArchivePlacementActive]);

  useEffect(() => {
    engineRef.current?.setMatteragenRelocateMode(matteragenRelocateSource);
  }, [matteragenRelocateSource]);

  useEffect(() => {
    if (appState !== 'playing' && appState !== 'paused') return;
    const engine = engineRef.current;
    const socket = socketRef.current;
    if (!engine || !socket) return;
    const clientRev = engine.getWorldRevision();
    if (serverRevision - clientRev > 2) {
      const wName = engine.getWorldState().name;
      if (wName) {
        socket.joinWorld(wName, engine.getLocalPose());
      }
    }
  }, [serverRevision, appState]);


  const fetchWorldsList = useCallback(async () => {
    try {
      const token = getStoredAuthToken();
      const res = await apiFetch('/api/worlds', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as { worlds: WorldSummary[] };
        setWorlds(data.worlds);
      }
    } catch {
      // ignore transient network glitch
    }
  }, []);

  const fetchExchangeSnapshot = useCallback(async () => {
    try {
      const res = await apiFetch('/api/exchange');
      if (res.ok) {
        const data = (await res.json()) as { exchange: ExchangeSnapshot };
        if (data.exchange) setExchangeSnapshot(data.exchange);
      }
    } catch {
      // ignore transient network glitch
    }
  }, []);

  const fetchAnnouncements = useCallback(async (_roleOverride?: UserRole) => {
    try {
      const token = getStoredAuthToken();
      const res = await apiFetch('/api/announcements', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          announcements?: GameAnnouncement[];
        };
        if (Array.isArray(data.announcements)) {
          setAnnouncements(data.announcements);
        }
      }
    } catch {
      // ignore transient network glitch
    }
  }, []);

  const handleFishingInputLeft = useCallback((pressed: boolean) => {
    fishingInputRef.current.left = pressed;
    fishingControllerRef.current?.setTrackInput(
      fishingInputRef.current.left,
      fishingInputRef.current.right
    );
  }, []);

  const handleFishingInputRight = useCallback((pressed: boolean) => {
    fishingInputRef.current.right = pressed;
    fishingControllerRef.current?.setTrackInput(
      fishingInputRef.current.left,
      fishingInputRef.current.right
    );
  }, []);

  const handleFishingSteerAxis = useCallback((axis: number | null) => {
    fishingControllerRef.current?.setAnalogInput(axis);
  }, []);

  const handleFishingPullTarget = useCallback((normX: number | null) => {
    fishingControllerRef.current?.setReticlePullTarget(normX);
  }, []);

  const handleFishingReelerDragBegin = useCallback(
    (sample: { dx: number; dy: number; radius: number }) => {
      fishingControllerRef.current?.beginReelerDrag(sample);
    },
    []
  );

  const handleFishingReelerDragEnd = useCallback(() => {
    fishingControllerRef.current?.endReelerDrag();
  }, []);

  const handleFishingReelerPointer = useCallback(
    (sample: { dx: number; dy: number; radius: number; dtSec: number }) => {
      const ctrl = fishingControllerRef.current;
      if (!ctrl || ctrl.getPhase() !== 'DAZE_REELER') return;
      const res = ctrl.applyReelerPointerSample(sample);
      const snap = res.snapshot;
      setFishingSnapshot((prev) => {
        if (
          prev.phase !== snap.phase ||
          prev.reelerDamagePulseSeq !== snap.reelerDamagePulseSeq ||
          prev.reelerSpeedLimitPulseSeq !== snap.reelerSpeedLimitPulseSeq ||
          Math.round(prev.fishHealthRatio * 100) !== Math.round(snap.fishHealthRatio * 100)
        ) {
          return snap;
        }
        return prev;
      });
      engineRef.current?.setLocalFishingPhase(snap.phase, snap.fishRunActive);
      if (snap.lastEvent === 'catch_landed') {
        fishingInputRef.current = { left: false, right: false };
        ctrl.setAnalogInput(null);
        ctrl.setReticlePullTarget(null);
        hapticService.cancelAll();
        setFishingSnapshot(snap);
        socketRef.current?.send({ type: 'fishing_complete', outcome: 'landed' });
      }
    },
    []
  );

  const handleFishingCancelWaiting = useCallback(() => {
    const ctrl = fishingControllerRef.current;
    if (!ctrl || ctrl.getPhase() !== 'WAITING') return;
    const res = ctrl.cancelEarly();
    fishingInputRef.current = { left: false, right: false };
    ctrl.setAnalogInput(null);
    ctrl.setReticlePullTarget(null);
    hapticService.cancelAll();
    setFishingSnapshot(res.snapshot);
    engineRef.current?.setLocalFishingPhase('IDLE_READY', false);
    socketRef.current?.send({ type: 'fishing_complete', outcome: 'cancelled' });
  }, []);

  const handleFishingActionPress = useCallback(() => {
    const ctrl = fishingControllerRef.current;
    if (!ctrl) return;
    const prevPhase = ctrl.getPhase();
    const res = ctrl.pressActionButton();
    setFishingSnapshot(res.snapshot);
    engineRef.current?.setLocalFishingPhase(res.snapshot.phase, res.snapshot.fishRunActive);

    if (prevPhase === 'STRIKE_WINDOW') {
      if (res.snapshot.lastEvent === 'lure_stolen') {
        hapticService.cancelAll();
        socketRef.current?.send({ type: 'fishing_complete', outcome: 'lure_stolen' });
        engineRef.current?.queuePlayerAnnouncement('Lure stolen!', 'ruby');
      } else {
        // Notifies server that player hooked on time (instant-catch items resolve immediately on server)
        socketRef.current?.send({ type: 'fishing_hook' });
      }
      return;
    }

    if (prevPhase === 'LAND_READY' && res.snapshot.lastEvent === 'catch_landed') {
      fishingInputRef.current = { left: false, right: false };
      ctrl.setReticlePullTarget(null);
      hapticService.cancelAll();
      socketRef.current?.send({ type: 'fishing_complete', outcome: 'landed' });
    }
  }, []);

  const handleFishingActionPressRef = useRef(handleFishingActionPress);
  handleFishingActionPressRef.current = handleFishingActionPress;

  // Keep FishingMinigameController synced with Admin Panel live config
  useEffect(() => {
    if (gameConfig.fishing?.system?.minigame) {
      fishingControllerRef.current?.updateConfig(gameConfig.fishing.system.minigame);
    }
  }, [gameConfig]);

  // Release held fishing drags and cancel lingering haptic vibrations on window blur / tab switch
  useEffect(() => {
    const clearActiveInteraction = () => {
      fishingControllerRef.current?.setReticlePullTarget(null);
      fishingControllerRef.current?.endReelerDrag();
      hapticService.cancelAll();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) clearActiveInteraction();
    };
    window.addEventListener('blur', clearActiveInteraction);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', clearActiveInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      hapticService.cancelAll();
    };
  }, []);

  // Sync active fishing bait directly with the Wardrobe Bait slot (only active when a Fishing Rod is equipped)
  useEffect(() => {
    const rodEquipped = isFishingRodItem(equipped.hand);
    const wardBaitId = rodEquipped && typeof equipped.bait === 'number' ? equipped.bait : null;
    const stillOwned =
      wardBaitId !== null &&
      isBaitItem(wardBaitId) &&
      inventory.some((s) => s.itemId === wardBaitId && s.qty > 0);
    const nextBaitId = stillOwned ? wardBaitId : null;
    if (nextBaitId !== selectedBaitId) {
      setSelectedBaitId(nextBaitId);
    }
    engineRef.current?.setSelectedBaitItemId(nextBaitId);
  }, [inventory, equipped.hand, equipped.bait, selectedBaitId]);

  const handleSubscribeFishingFrame = useCallback(
    (listener: (snap: FishingMinigameSnapshot) => void) => {
      const ctrl = fishingControllerRef.current;
      if (!ctrl) return () => {};
      return ctrl.subscribeFrame(listener);
    },
    []
  );

  // Step FishingMinigameController smoothly while active (WAITING / STRIKE_WINDOW / REELING / LAND_READY)
  useEffect(() => {
    if (fishingSnapshot.phase === 'IDLE_READY') return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (nowTs: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) / 1000));
      lastTs = nowTs;
      const ctrl = fishingControllerRef.current;
      if (!ctrl || ctrl.getPhase() === 'IDLE_READY') return;

      const prevPhase = ctrl.getPhase();
      const res = ctrl.step(dt);
      const snap = res.snapshot;
      // Only trigger a root React state update when discrete phase/status/timer buckets change;
      // 60fps continuous fishPos/reticlePos/stamina/health/tension updates stream directly via ctrl.subscribeFrame!
      setFishingSnapshot((prev) => {
        if (
          prev.phase !== snap.phase ||
          prev.overlapping !== snap.overlapping ||
          prev.fishRunActive !== snap.fishRunActive ||
          prev.staminaRecovering !== snap.staminaRecovering ||
          prev.lineTensionDepleting !== snap.lineTensionDepleting ||
          prev.dazeCycleCount !== snap.dazeCycleCount ||
          prev.reelerDamagePulseSeq !== snap.reelerDamagePulseSeq ||
          prev.effectiveDepth !== snap.effectiveDepth ||
          prev.bitePayload?.itemId !== snap.bitePayload?.itemId ||
          Math.round(prev.fishStaminaRatio * 100) !== Math.round(snap.fishStaminaRatio * 100) ||
          Math.round(prev.fishHealthRatio * 100) !== Math.round(snap.fishHealthRatio * 100) ||
          Math.round(prev.lineTensionRatio * 20) !== Math.round(snap.lineTensionRatio * 20) ||
          Math.ceil(prev.strikeRemainingSec * 10) !== Math.ceil(snap.strikeRemainingSec * 10)
        ) {
          return snap;
        }
        return prev;
      });
      engineRef.current?.setLocalFishingPhase(snap.phase, snap.fishRunActive);

      // Report terminal failures from local FSM to authoritative server
      if (prevPhase !== 'IDLE_READY' && snap.phase === 'IDLE_READY') {
        fishingInputRef.current = { left: false, right: false };
        ctrl.setAnalogInput(null);
        ctrl.setReticlePullTarget(null);
        hapticService.cancelAll();
        setFishingSnapshot(snap);
        if (snap.lastEvent === 'missed_strike') {
          socketRef.current?.send({ type: 'fishing_complete', outcome: 'missed_strike' });
          engineRef.current?.queuePlayerAnnouncement('Missed the strike!', 'info');
        } else if (snap.lastEvent === 'line_snap' || snap.lastEvent === 'fish_lost') {
          const outcome = snap.lastEvent === 'line_snap' ? 'line_snap' : 'escaped';
          const failMsg =
            snap.lastEvent === 'line_snap'
              ? 'Line snapped! The fish escaped!'
              : 'The fish broke free and escaped!';
          socketRef.current?.send({ type: 'fishing_complete', outcome });
          const prefersReducedMotion =
            typeof window !== 'undefined' &&
            Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
          const pid = playerIdRef.current;
          if (prefersReducedMotion || !pid || !engineRef.current) {
            engineRef.current?.queuePlayerAnnouncement(failMsg, 'ruby');
          } else {
            engineRef.current.triggerFishingEscapeReveal({
              playerId: pid,
              onComplete: () => {
                engineRef.current?.queuePlayerAnnouncement(failMsg, 'ruby');
              },
            });
          }
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [fishingSnapshot.phase]);

  // Mount isolated Canvas2D engine + WebSocket client once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    // Sanitize legacy client localStorage state on schema v2 upgrade
    try {
      const schemaVersion = localStorage.getItem('blockgrove_client_schema_v');
      if (schemaVersion !== '2') {
        localStorage.removeItem('blockgrove_hotbar');
        localStorage.removeItem('blockgrove_last_world');
        localStorage.setItem('blockgrove_client_schema_v', '2');
      }
    } catch {
      // ignore storage errors
    }

    const socket = new GameSocketClient();
    socketRef.current = socket;

    const engine = new BlockgroveEngine(mount, {
      onMoveSync: (state) => socket.send({ type: 'move', ...state }),
      onPunchTile: (tx, ty, toolItemId, adminEdit) =>
        socket.send({ type: 'punch_tile', tx, ty, toolItemId, ...(adminEdit ? { adminEdit: true } : {}) }),
      onPlaceTile: (tx, ty, itemId, adminEdit) =>
        socket.send({ type: 'place_tile', tx, ty, itemId, ...(adminEdit ? { adminEdit: true } : {}) }),
      onPlowTile: (tx, ty, adminEdit) =>
        socket.send({ type: 'plow_tile', tx, ty, ...(adminEdit ? { adminEdit: true } : {}) }),
      onPickupDrop: (dropId, x, y) =>
        socket.send({
          type: 'pickup_drop',
          dropId,
          ...(typeof x === 'number' && typeof y === 'number' ? { x, y } : {}),
        }),
      onInspectTile: (info) => setInspectInfo(info),
      onInspectPlayer: (targetPlayerId) =>
        socket.send({ type: 'inspect_player', targetPlayerId }),
      onCoordsChange: (tx, ty) =>
        setCoords((prev) => (prev.tx === tx && prev.ty === ty ? prev : { tx, ty })),
      onCastFishing: (tx, ty, rodItemId, baitItemId) =>
        socket.send({ type: 'cast_fishing', tx, ty, rodItemId, baitItemId }),
      onFishingEarlyCancel: () => {
        const ctrl = fishingControllerRef.current;
        if (!ctrl || ctrl.getPhase() !== 'WAITING') return;
        const res = ctrl.cancelEarly();
        fishingInputRef.current = { left: false, right: false };
        ctrl.setReticlePullTarget(null);
        hapticService.cancelAll();
        setFishingSnapshot(res.snapshot);
        engineRef.current?.setLocalFishingPhase('IDLE_READY', false);
        socket.send({ type: 'fishing_complete', outcome: 'cancelled' });
      },
      onFishingActionPress: () => {
        handleFishingActionPressRef.current();
      },
      onUseConsumable: (itemId) => socket.send({ type: 'use_consumable', itemId }),
      onApplyShifterOrb: (tx, ty, orbItemId) =>
        socket.send({
          type: 'tile_action',
          kind: 'shifter_orb',
          tx,
          ty,
          payload: { orbItemId },
        }),
      onUseDoor: (tx, ty) =>
        socket.send({ type: 'tile_action', kind: 'use_door', tx, ty, payload: {} }),
      onUseEntrancePortal: () => socket.send({ type: 'use_entrance_portal' }),
      onPlaceWorldCoreVaultbox: (tx, ty) => {
        setVaultboxPlacementActive(false);
        socket.send({
          type: 'tile_action',
          kind: 'unlock_worldcore_vaultbox',
          tx,
          ty,
          payload: {},
        });
      },
      onPlaceWorldCoreFishArchive: (tx, ty) => {
        setFishArchivePlacementActive(false);
        socket.send({
          type: 'tile_action',
          kind: 'place_worldcore_fish_archive',
          tx,
          ty,
          payload: {},
        });
      },
      onRelocateMatteragen: (srcTx, srcTy, dstTx, dstTy) => {
        setMatteragenRelocateSource(null);
        socket.send({
          type: 'tile_action',
          kind: 'matteragen_relocate',
          tx: srcTx,
          ty: srcTy,
          payload: { targetTx: dstTx, targetTy: dstTy },
        });
      },
      onHazardHit: (hazard) =>
        engineRef.current?.queuePlayerAnnouncement(
          hazard === 'acid' ? 'Burned by Acid!' : 'Hit Spikes!',
          'ruby'
        ),
      onSystemNotice: (text, tone) => appendSystemLog(text, tone),
      onContextActionChange: (action) => setContextAction(action),
    });
    engineRef.current = engine;
    engine.setZoomMultiplier(zoomMultiplier);
    engine.setCanvasHelpers({ showGhostPreview, showReachRing });
    engine.setMode('title');

    let wasDisconnectedWhilePlaying = false;
    const unsubStatus = socket.onStatus((isConn) => {
      setConnected(isConn);
      if (!isConn && (modeRef.current === 'playing' || modeRef.current === 'paused')) {
        wasDisconnectedWhilePlaying = true;
        fishingControllerRef.current?.setReticlePullTarget(null);
        fishingControllerRef.current?.endReelerDrag();
        hapticService.cancelAll();
        engine.setMode('paused');
      } else if (isConn && wasDisconnectedWhilePlaying) {
        wasDisconnectedWhilePlaying = false;
        if (modeRef.current === 'playing') {
          engine.setMode('playing');
        }
        showToast('Reconnected to live world state.');
      }
    });
    const unsubConnState = socket.onConnectionState((info) => {
      setConnectionInfo(info);
      // Sudden involuntary fatal disconnection after retry exhaustion while inside a world:
      // Cut directly back to Menu with no shutter animation and show Explanatory Pop-Up System Response
      if (
        (modeRef.current === 'playing' || modeRef.current === 'paused') &&
        info.phase === 'disconnected' &&
        (info.reason === 'server_shutdown' || info.reason === 'network_lost')
      ) {
        const ws = engine.getWorldState();
        const originWorld = ws?.name ?? null;
        cancelWorldPreloadPaintRef.current?.();
        cancelWorldPreloadPaintRef.current = null;
        pendingWorldJoinTargetRef.current = null;
        worldTransitionControllerRef.current?.cancelImmediately();
        setWorldTransitionActive(false);
        setWorldExitHubPendingRunId(null);
        globalOverlayStack.clear();
        setInspectInfo(null);
        setPublicProfile(null);
        setWorldEntities(null);
        if (fishingControllerRef.current) {
          fishingControllerRef.current.forceReset();
          fishingInputRef.current = { left: false, right: false };
          setFishingSnapshot(fishingControllerRef.current.getSnapshot());
        }
        hapticService.cancelAll();
        engine.setLocalFishingPhase('IDLE_READY', false);
        engine.setMode('title');
        setAppState('hub');
        setSystemResponseNotice({
          title:
            info.reason === 'server_shutdown'
              ? 'World Server Restarted'
              : 'World Connection Lost',
          message:
            info.message ??
            'Your live world connection was unexpectedly interrupted. You have been returned to the World Hub with your progress saved.',
          category: 'disconnected',
          originWorldName: originWorld,
        });
      }
    });
    const unsubMsg = socket.onMessage((msg) => {
      switch (msg.type) {
        case 'welcome':
          applyUserProfile({
            playerId: msg.playerId,
            playerName: msg.playerName,
            email: msg.email,
            role: msg.role,
            ownedWorldName: msg.ownedWorldName ?? null,
            gems: msg.gems,
            alterbits: msg.alterbits ?? 0,
            pixobytes: msg.pixobytes ?? 0,
            xp: msg.xp,
            level: msg.level,
            cropMasteryXp: msg.cropMasteryXp ?? 0,
            cropMasteryLevel: msg.cropMasteryLevel ?? 1,
            farmablockMasteryXp: msg.farmablockMasteryXp ?? 0,
            farmablockMasteryLevel: msg.farmablockMasteryLevel ?? 1,
            inventory: msg.inventory,
            maxInventorySlots: msg.maxInventorySlots,
            equipped: msg.equipped,
            stats: msg.stats,
            claimedAchievements: msg.claimedAchievements,
            friends: msg.friends,
            incomingRequests: msg.incomingRequests,
            favoriteWorlds: msg.favoriteWorlds,
            recentWorlds: msg.recentWorlds,
            activeBuffs: msg.activeBuffs,
            unclaimedWl: msg.unclaimedWl,
            hasClaimedStarterLootbox: msg.hasClaimedStarterLootbox,
            fishingScore: msg.fishingScore ?? 0,
            isTestingAccount: Boolean(msg.isTestingAccount),
            riftCompletions: msg.riftCompletions ?? {},
            riftPermits: msg.riftPermits ?? {},
            serverInfo: msg.serverInfo,
          });
          setActiveDatasetConfig(msg.gameConfig.datasets);
          setGameConfig(msg.gameConfig);
          engine.applyGameConfig(msg.gameConfig);
          if (msg.exchange) setExchangeSnapshot(msg.exchange);
          if (Array.isArray(msg.announcements)) setAnnouncements(msg.announcements);
          break;
        case 'pong':
          if (typeof msg.playerCount === 'number') {
            setPlayerCount(msg.playerCount);
          }
          if (
            msg.worldName &&
            typeof msg.worldRevision === 'number' &&
            (modeRef.current === 'playing' || modeRef.current === 'paused') &&
            engine.getWorldState().name === msg.worldName
          ) {
            setServerRevision((prev) => Math.max(prev, msg.worldRevision!));
            if (engine.getWorldRevision() < msg.worldRevision) {
              socket.joinWorld(msg.worldName, engine.getLocalPose());
            }
          }
          break;
        case 'action_ack':
          if (
            msg.worldName &&
            typeof msg.worldRevision === 'number' &&
            engine.getWorldState().name === msg.worldName
          ) {
            setServerRevision((prev) => Math.max(prev, msg.worldRevision!));
          }
          if (
            msg.actionType === 'move' &&
            msg.ok &&
            msg.pose &&
            msg.worldName === engine.getWorldState().name
          ) {
            engine.reconcileServerPose(msg.pose);
          }
          break;
        case 'auth_error':
          clearStoredAuthToken();
          setHubPrepRecovery(null);
          authTransitionControllerRef.current?.cancelAndReset();
          soundEngine.stopAllAuthTransitionAudio();
          setAuthTransitionActive(false);
          setAuthMountPendingRunId(null);
          setAuthSubmitting(false);
          setErrorMessage(msg.message);
          setAppState('auth');
          break;
        case 'config_updated':
          setActiveDatasetConfig(msg.gameConfig.datasets);
          setGameConfig(msg.gameConfig);
          engine.applyGameConfig(msg.gameConfig);
          if (msg.notice) engine.queuePlayerAnnouncement(msg.notice, 'info');
          break;
        case 'world_joined': {
          const isReconnectSameWorld =
            Boolean(msg.resumed) ||
            ((modeRef.current === 'playing' || modeRef.current === 'paused') &&
              engine.getWorldState().name === msg.world.name &&
              pendingWorldJoinTargetRef.current !== msg.world.name);
          setErrorMessage(null);
          if (!isReconnectSameWorld) {
            setInspectInfo(null);
            setPublicProfile(null);
            setWorldEntities(null);
            globalOverlayStack.clear();
          }
          setWorldName(msg.world.name);
          setWorldOwner(msg.world.worldLock?.ownerName ?? null);
          setWorldOwnerId(msg.world.worldLock?.ownerId ?? null);
          setWorldXp(msg.world.worldXp ?? 0);
          setWorldLevel(msg.world.worldLevel ?? 1);
          setWorldCoreTokens(msg.world.coreTokens ?? 0);
          setWorldHasFurnaceExpansion(Boolean(msg.world.hasFurnaceExpansion));
          setWorldHasVaultboxExpansion(Boolean(msg.world.hasVaultboxExpansion));
          setWorldHasFishArchiveExpansion(Boolean(msg.world.hasFishArchiveExpansion));
          if (!isReconnectSameWorld) {
            setVaultboxPlacementActive(false);
            setFishArchivePlacementActive(false);
            setMatteragenRelocateSource(null);
          }
          setWorldKind(msg.world.worldKind ?? 'standard');
          setMineExpiresAt(msg.world.expiresAt ?? null);
          if (msg.world.worldKind === 'rift') {
            setRiftProgress({
              riftTier: msg.world.riftTier ?? 1,
              riftOresMined: msg.world.riftOresMined ?? 0,
              riftOreQuota: msg.world.riftOreQuota ?? 15,
              riftTotalOres: msg.world.riftTotalOres ?? 30,
              riftCompleted: Boolean(msg.world.riftCompleted),
            });
          } else {
            setRiftProgress(null);
          }
          if (fishingControllerRef.current) {
            fishingControllerRef.current.forceReset();
            fishingInputRef.current = { left: false, right: false };
            setFishingSnapshot(fishingControllerRef.current.getSnapshot());
          }
          hapticService.cancelAll();
          engine.setLocalFishingPhase('IDLE_READY', false);
          setPlayerCount(msg.players.length);
          setServerRevision(msg.world.revision ?? 0);
          setChatMessages(msg.chatHistory);
          engine.loadWorld(msg.world, msg.players, msg.drops, {
            preserveLocalPose: isReconnectSameWorld,
          });
          setCurrentWorld({ ...engine.getWorldState() });
          socket.updateLocalPose(engine.getLocalPose());
          if (modeRef.current !== 'paused') {
            engine.setMode('playing');
            setAppState('playing');
          }

          // Complete or initiate the World Shutter Transition for non-reconnect world entries & warps
          if (!isReconnectSameWorld) {
            const wtController = worldTransitionControllerRef.current;
            if (wtController) {
              const reducedMotion =
                typeof window !== 'undefined' &&
                typeof window.matchMedia === 'function' &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              let activeRunId = wtController.getActiveRunId();
              const snap = wtController.getSnapshot();
              if (!activeRunId || snap.mode !== 'enter_world') {
                // Server-acknowledged in-world warp (create_world, rift_action: enter_rift, use_entrance_portal, exit_mine_shaft)
                activeRunId = wtController.startEnterWorld(
                  {
                    targetName: msg.world.name,
                    worldKind: msg.world.worldKind ?? 'standard',
                    riftTier: msg.world.riftTier ?? null,
                    ownerName: msg.world.worldLock?.ownerName ?? null,
                    ownerKnown: true,
                  },
                  performance.now(),
                  { reducedMotion, alreadyJoined: true }
                );
                setWorldTransitionActive(true);
              } else {
                wtController.markWorldJoined(activeRunId, {
                  targetName: msg.world.name,
                  worldKind: msg.world.worldKind ?? 'standard',
                  riftTier: msg.world.riftTier ?? null,
                  ownerName: msg.world.worldLock?.ownerName ?? null,
                  ownerKnown: true,
                });
              }
              pendingWorldJoinTargetRef.current = null;
              cancelWorldPreloadPaintRef.current?.();
              const runIdToConfirm = activeRunId;
              cancelWorldPreloadPaintRef.current = engine.primeVisibleWorldFrame(() => {
                cancelWorldPreloadPaintRef.current = null;
                worldTransitionControllerRef.current?.markClientPreloadPainted(runIdToConfirm);
              });
            }
          }
          break;
        }
        case 'presence_sync':
          if (engine.getWorldState().name === msg.worldName) {
            engine.syncPresenceAndDrops(msg.players, msg.drops);
            setPlayerCount(msg.players.length);
            setServerRevision(msg.revision);
          }
          break;
        case 'world_error': {
          pendingWorldJoinTargetRef.current = null;
          cancelWorldPreloadPaintRef.current?.();
          cancelWorldPreloadPaintRef.current = null;
          const wtController = worldTransitionControllerRef.current;
          if (
            wtController &&
            wtController.isActive() &&
            wtController.getSnapshot().mode === 'enter_world'
          ) {
            wtController.abortCurrentTransition();
            showToast(msg.message);
          } else if (modeRef.current === 'loading') {
            setAppState('hub');
            showToast(msg.message);
          } else if (modeRef.current === 'auth') {
            setErrorMessage(msg.message);
          } else {
            showToast(msg.message);
          }
          break;
        }
        case 'player_joined':
          engine.addRemotePlayer(msg.player);
          setPlayerCount((c) => c + 1);
          break;
        case 'player_left':
          engine.removeRemotePlayer(msg.playerId);
          setPlayerCount((c) => Math.max(1, c - 1));
          break;
        case 'player_moved':
          engine.updateRemotePlayer(msg.player);
          break;
        case 'tile_damaged':
          engine.applyTileDamaged(msg.tx, msg.ty, msg.hits, msg.maxHits);
          break;
        case 'tile_updated':
          engine.applyTileUpdated(
            msg.tx,
            msg.ty,
            msg.fg,
            msg.bg,
            msg.plant,
            msg.worldLock,
            msg.areaLock,
            msg.shareLock,
            msg.vendingMachine,
            msg.signText,
            msg.fluidType,
            msg.fluidLevel,
            msg.furnace,
            msg.bfgCollector,
            msg.seedPot,
            msg.matteragenEngine,
            msg.atmMachine,
            msg.vaultbox,
            msg.doorLink,
            msg.revision,
            msg.displayBlock,
            msg.guestbook,
            msg.fishArchive,
            msg.oreCrusher,
            msg.mannequin
          );
          if (typeof msg.revision === 'number') {
            setServerRevision((prev) => Math.max(prev, msg.revision));
          }
          if (msg.worldLock !== undefined) {
            setWorldOwner(msg.worldLock?.ownerName ?? null);
            setWorldOwnerId(msg.worldLock?.ownerId ?? null);
          }
          setCurrentWorld({ ...engine.getWorldState() });
          setInspectInfo((cur) => {
            if (cur && cur.tx === msg.tx && cur.ty === msg.ty) {
              engine.emitInspectAt(msg.tx, msg.ty, true);
            }
            return cur;
          });
          break;
        case 'world_resized':
          if (engine.getWorldState().name === msg.world.name) {
            engine.applyWorldResized(msg.world);
            setCurrentWorld({ ...engine.getWorldState() });
            setServerRevision((prev) => Math.max(prev, msg.world.revision ?? 0));
            setWorldXp(msg.world.worldXp ?? 0);
            setWorldLevel(msg.world.worldLevel ?? 1);
            setWorldCoreTokens(msg.world.coreTokens ?? 0);
            if (msg.notice) {
              engine.queuePlayerAnnouncement(msg.notice, 'gold');
            }
          }
          break;
        case 'homeworld_state_updated':
          if (engine.getWorldState().name === msg.worldName) {
            engine.applyHomeworldStateUpdate({
              homeworldSchemaVersion: msg.homeworldSchemaVersion,
              sizeTier: msg.sizeTier,
              buildWidth: msg.buildWidth,
              buildHeight: msg.buildHeight,
              fertilityLevel: msg.fertilityLevel,
              powerCapacityLevel: msg.powerCapacityLevel,
              reservoir: msg.reservoir,
              coreTokens: msg.coreTokens,
              worldLevel: msg.worldLevel,
              worldXp: msg.worldXp,
              revision: msg.revision,
            });
            setCurrentWorld({ ...engine.getWorldState() });
            if (typeof msg.revision === 'number') {
              setServerRevision((prev) => Math.max(prev, msg.revision));
            }
            if (typeof msg.coreTokens === 'number') setWorldCoreTokens(msg.coreTokens);
            if (typeof msg.worldLevel === 'number') setWorldLevel(msg.worldLevel);
            if (typeof msg.worldXp === 'number') setWorldXp(msg.worldXp);
            if (msg.notice) {
              engine.queuePlayerAnnouncement(msg.notice, 'emerald');
            }
          }
          break;
        case 'fluid_delta':
          engine.applyFluidDeltas(msg.deltas);
          break;
        case 'drop_spawned':
          engine.addDrop(msg.drop);
          break;
        case 'drop_removed':
          engine.removeDrop(msg.dropId);
          break;
        case 'profile_updated': {
          setGems(msg.gems);
          setAlterbits(msg.alterbits ?? 0);
          setPixobytes(msg.pixobytes ?? 0);
          if (msg.hasClaimedStarterLootbox !== undefined) {
            setHasClaimedStarterLootbox(Boolean(msg.hasClaimedStarterLootbox));
          }
          setXp(msg.xp);
          setLevel(msg.level);
          setCropMasteryXp(msg.cropMasteryXp ?? 0);
          setCropMasteryLevel(msg.cropMasteryLevel ?? 1);
          setFarmablockMasteryXp(msg.farmablockMasteryXp ?? 0);
          setFarmablockMasteryLevel(msg.farmablockMasteryLevel ?? 1);
          setRole(msg.role);
          setEmail(msg.email);
          if (msg.serverInfo) {
            setServerInfo(msg.serverInfo);
          }
          if (msg.ownedWorldName !== undefined) {
            setOwnedWorldName(msg.ownedWorldName ?? null);
          }
          const cleanInv = sortInventorySlots(
            (msg.inventory ?? []).filter((s) => Boolean(getItemDef(s.itemId)))
          );
          setInventory(cleanInv);
          if (typeof msg.maxInventorySlots === 'number') {
            setMaxInventorySlots(clampMaxInventorySlots(msg.maxInventorySlots));
          }
          syncHotbarWithInventory(cleanInv);
          const safeEquipped = msg.equipped ?? {};
          setEquipped(safeEquipped);
          setStats({ ...DEFAULT_STATS, ...(msg.stats ?? {}) });
          setClaimedAchievements(msg.claimedAchievements ?? []);
          setFriends(msg.friends ?? []);
          setIncomingRequests(msg.incomingRequests ?? []);
          setFavoriteWorlds(msg.favoriteWorlds?.length ? msg.favoriteWorlds : ['NEXUS']);
          setRecentWorlds(msg.recentWorlds?.length ? msg.recentWorlds : ['NEXUS']);
          setActiveBuffs(msg.activeBuffs ?? []);
          setUnclaimedWl(msg.unclaimedWl ?? 0);
          if (msg.riftCompletions) setRiftCompletions(msg.riftCompletions);
          if (msg.riftPermits) setRiftPermits(msg.riftPermits);
          engine.setLocalEquipped(safeEquipped);
          engine.setActiveBuffs(msg.activeBuffs ?? []);
          if (msg.isTestingAccount !== undefined) {
            isTestingAccountRef.current = Boolean(msg.isTestingAccount);
          }
          if (msg.notice) engine.queuePlayerAnnouncement(msg.notice, 'info');
          break;
        }
        case 'rift_progress_updated':
          if (engine.getWorldState().name === msg.worldName) {
            setRiftProgress({
              riftTier: msg.riftTier,
              riftOresMined: msg.riftOresMined,
              riftOreQuota: msg.riftOreQuota,
              riftTotalOres: msg.riftTotalOres,
              riftCompleted: msg.riftCompleted,
            });
          }
          break;
        case 'world_xp_updated':
          if (engine.getWorldState().name === msg.worldName) {
            engine.updateWorldXp(
              msg.worldXp,
              msg.worldLevel,
              msg.coreTokens,
              msg.hasVaultboxExpansion,
              msg.hasFishArchiveExpansion
            );
            setWorldXp(msg.worldXp);
            setWorldLevel(msg.worldLevel);
            if (typeof msg.coreTokens === 'number') {
              setWorldCoreTokens(msg.coreTokens);
            }
            if (typeof msg.hasFurnaceExpansion === 'boolean') {
              setWorldHasFurnaceExpansion(msg.hasFurnaceExpansion);
            }
            if (typeof msg.hasVaultboxExpansion === 'boolean') {
              setWorldHasVaultboxExpansion(msg.hasVaultboxExpansion);
              if (msg.hasVaultboxExpansion) setVaultboxPlacementActive(false);
            }
            if (typeof msg.hasFishArchiveExpansion === 'boolean') {
              setWorldHasFishArchiveExpansion(msg.hasFishArchiveExpansion);
              if (msg.hasFishArchiveExpansion) setFishArchivePlacementActive(false);
            }
          }
          break;
        case 'world_scenery_updated':
          if (engine.getWorldState().name === msg.worldName) {
            engine.setWorldSceneryTheme(msg.sceneryTheme);
            setInspectInfo((cur) =>
              cur && cur.isScenicModulator ? { ...cur, sceneryTheme: msg.sceneryTheme } : cur
            );
            const spec = getSceneryThemeSpec(msg.sceneryTheme);
            const who = msg.appliedByName ? `${msg.appliedByName} shifted` : 'World scenery shifted';
            engine.queuePlayerAnnouncement(`${who} to ${spec.name}!`, 'gold');
          }
          break;
        case 'player_profile':
          setPublicProfile(msg.profile);
          break;
        case 'player_teleported':
          engine.teleportLocalPlayer(msg.tx, msg.ty);
          socket.updateLocalPose(engine.getLocalPose());
          if (msg.notice) engine.queuePlayerAnnouncement(msg.notice, 'info');
          break;
        case 'chat_message':
          setChatMessages((prev) => [...prev.slice(-39), msg.message]);
          if (!msg.message.system && msg.message.senderId) {
            engine.showPlayerChatBubble(msg.message.senderId, msg.message.text, 5000);
          }
          break;
        case 'player_typing':
          engine.setPlayerTyping(msg.playerId, msg.isTyping);
          break;
        case 'worlds_list':
          setWorlds(msg.worlds);
          break;
        case 'world_entities':
          setWorldEntities({
            worldName: msg.worldName,
            worldWidth: msg.worldWidth,
            worldHeight: msg.worldHeight,
            adminTx: msg.adminTx,
            adminTy: msg.adminTy,
            entities: msg.entities,
            notice: msg.notice,
          });
          if (msg.notice) {
            engine.queuePlayerAnnouncement(msg.notice, 'info');
          }
          break;
        case 'fishing_started':
          engine.setFishingCast(msg.cast);
          if (msg.cast.playerId === playerIdRef.current && fishingControllerRef.current) {
            setCaughtFishSummary(null);
            const res = fishingControllerRef.current.startCast({
              bobberTx: msg.cast.bobberTx,
              bobberTy: msg.cast.bobberTy,
              effectiveDepth: msg.cast.depthLevel,
              facing: 1,
              modifiers: msg.modifiers,
              waitDurationSec: msg.waitDurationSec,
              bitePayload: msg.bitePayload ?? null,
              lureAlreadyConsumed: true,
            });
            fishingInputRef.current = { left: false, right: false };
            setFishingSnapshot(res.snapshot);
            engine.setLocalFishingPhase(res.snapshot.phase, false);
          }
          break;
        case 'fishing_progress':
          engine.updateFishingProgress(msg.playerId, msg.progress, msg.lineTension, msg.bobberOffset, msg.fightPattern);
          break;
        case 'fishing_bite':
          engine.markFishingBite(msg.playerId);
          if (msg.playerId === playerIdRef.current && fishingControllerRef.current) {
            const payload = msg.bitePayload ?? {
              kind: 'fish' as const,
              itemId: ITEM_IDS.FISH_BLUEGILL,
              name: 'Fish',
              depth: msg.effectiveDepth ?? 1,
            };
            if (msg.modifiers) {
              fishingControllerRef.current.updateModifiers(msg.modifiers);
            }
            const res = fishingControllerRef.current.triggerBite(payload);
            setFishingSnapshot(res.snapshot);
            engine.setLocalFishingPhase(res.snapshot.phase, false);
            if (res.snapshot.lastEvent === 'lure_stolen') {
              socket.send({ type: 'fishing_complete', outcome: 'lure_stolen' });
              engine.queuePlayerAnnouncement('Lure stolen on the bite!', 'ruby');
            }
          }
          break;
        case 'fishing_ended': {
          const isLocalCatcher = msg.playerId === playerIdRef.current;
          const hasCatch = Boolean(msg.caughtName && typeof msg.caughtItemId === 'number');
          const prefersReducedMotion =
            typeof window !== 'undefined' &&
            Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

          if (isLocalCatcher && fishingControllerRef.current) {
            fishingControllerRef.current.forceReset();
            fishingInputRef.current = { left: false, right: false };
            setFishingSnapshot(fishingControllerRef.current.getSnapshot());
            hapticService.cancelAll();
            engine.setLocalFishingPhase('IDLE_READY', false);
          }

          if (hasCatch && typeof msg.caughtItemId === 'number' && msg.caughtName) {
            const caughtItemId = msg.caughtItemId;
            const caughtName = msg.caughtName;
            const caughtWeightGrams = msg.weightGrams;
            const caughtSizeTier = msg.sizeTier;
            const caughtDepth = msg.caughtDepth ?? 1;
            const caughtGemValue = msg.gemValue;
            const caughtInstant = msg.isInstantCatch;
            const caughtFishingScoreGain = msg.fishingScoreGain;

            const showCaughtModalAndAnnounce = (originX?: number, originY?: number) => {
              setCaughtFishSummary({
                itemId: caughtItemId,
                name: caughtName,
                weightGrams: caughtWeightGrams,
                sizeTier: caughtSizeTier,
                caughtDepth,
                gemValue: caughtGemValue,
                fishingScoreGain: caughtFishingScoreGain,
                isInstantCatch: caughtInstant,
                morphOrigin:
                  typeof originX === 'number' && typeof originY === 'number'
                    ? { x: originX, y: originY }
                    : null,
              });
              const weightLabel =
                typeof caughtWeightGrams === 'number' && caughtWeightGrams > 0
                  ? ` (${formatFishWeight(caughtWeightGrams)}${caughtSizeTier ? ` · ${caughtSizeTier}` : ''})`
                  : '';
              engine.queuePlayerAnnouncement(`Caught ${caughtName}${weightLabel}!`, 'emerald');
            };

            if (isLocalCatcher && prefersReducedMotion) {
              engine.removeFishingCast(msg.playerId);
              showCaughtModalAndAnnounce();
            } else {
              engine.triggerFishingCatchReveal({
                playerId: msg.playerId,
                itemId: caughtItemId,
                sizeTier: caughtSizeTier,
                isInstantCatch: caughtInstant,
                onHandoff: isLocalCatcher
                  ? (screenX, screenY) => showCaughtModalAndAnnounce(screenX, screenY)
                  : undefined,
              });
            }
          } else {
            engine.removeFishingCast(msg.playerId);
            if (
              isLocalCatcher &&
              msg.reason &&
              msg.reason !== 'Cancelled' &&
              !engine.hasActiveEscapeReveal(msg.playerId)
            ) {
              engine.queuePlayerAnnouncement(msg.reason, 'info');
            }
          }
          break;
        }
        case 'exchange_updated':
          setExchangeSnapshot(msg.exchange);
          break;
        case 'announcements_updated':
          if (Array.isArray(msg.announcements)) {
            setAnnouncements(msg.announcements);
          }
          if (msg.notice) {
            showToast(msg.notice);
          }
          if (msg.broadcastBanner) {
            showBroadcastBanner(msg.broadcastBanner);
          }
          break;
        case 'mine_shaft_expired':
          showToast(msg.message);
          break;
        case 'world_kicked': {
          const ws = engine.getWorldState();
          const originWorld = ws?.name ?? null;
          cancelWorldPreloadPaintRef.current?.();
          cancelWorldPreloadPaintRef.current = null;
          pendingWorldJoinTargetRef.current = null;
          worldTransitionControllerRef.current?.cancelImmediately();
          setWorldTransitionActive(false);
          setWorldExitHubPendingRunId(null);
          globalOverlayStack.clear();
          setInspectInfo(null);
          setPublicProfile(null);
          setWorldEntities(null);
          if (fishingControllerRef.current) {
            fishingControllerRef.current.forceReset();
            fishingInputRef.current = { left: false, right: false };
            setFishingSnapshot(fishingControllerRef.current.getSnapshot());
          }
          hapticService.cancelAll();
          engine.setLocalFishingPhase('IDLE_READY', false);
          engine.setMode('title');
          setAppState('hub');
          void fetchWorldsList();
          showToast(msg.message);
          setSystemResponseNotice({
            title: 'Removed From World',
            message: msg.message,
            category: 'kicked',
            originWorldName: originWorld,
          });
          break;
        }
        case 'session_kicked': {
          const ws = engine.getWorldState();
          const originWorld = ws?.name ?? null;
          cancelWorldPreloadPaintRef.current?.();
          cancelWorldPreloadPaintRef.current = null;
          pendingWorldJoinTargetRef.current = null;
          worldTransitionControllerRef.current?.cancelImmediately();
          setWorldTransitionActive(false);
          setWorldExitHubPendingRunId(null);
          globalOverlayStack.clear();
          if (
            msg.reason === 'other_device' ||
            msg.reason === 'session_expired' ||
            msg.reason === 'kicked_from_server' ||
            msg.reason === 'banned_from_server'
          ) {
            clearStoredAuthToken();
            setInspectInfo(null);
            setPublicProfile(null);
            setWorldEntities(null);
            setServerInfo(null);
            if (fishingControllerRef.current) {
              fishingControllerRef.current.forceReset();
              fishingInputRef.current = { left: false, right: false };
              setFishingSnapshot(fishingControllerRef.current.getSnapshot());
            }
            hapticService.cancelAll();
            engine.setLocalFishingPhase('IDLE_READY', false);
            engine.setMode('title');
            setErrorMessage(msg.message);
            setAppState('auth');
            setSystemResponseNotice({
              title:
                msg.reason === 'other_device'
                  ? 'Active Login Transferred'
                  : msg.reason === 'banned_from_server'
                    ? 'Banned From Server'
                    : msg.reason === 'kicked_from_server'
                      ? 'Removed From Server'
                      : 'Session Expired',
              message: msg.message,
              category: 'session',
              originWorldName: originWorld,
            });
          } else {
            if (modeRef.current === 'playing') {
              engine.setMode('paused');
            }
            showToast(msg.message);
            setSystemResponseNotice({
              title: 'System Session Notice',
              message: msg.message,
              category: 'session',
              originWorldName: originWorld,
            });
          }
          break;
        }
      }
    });

    void fetchAnnouncements();

    // Restore existing session token if stored for the active connection mode (skip auto-restore when arriving via ?join= or Supabase OAuth callback)
    const joinViaUrl = extractJoinCodeFromLocation();
    const hasSupabaseOAuthRedirect =
      typeof window !== 'undefined' &&
      getConnectionMode() === 'official' &&
      (window.location.search.includes('code=') ||
        window.location.hash.includes('access_token=') ||
        window.location.hash.includes('refresh_token='));
    const savedToken = joinViaUrl || hasSupabaseOAuthRedirect ? '' : getStoredAuthToken();

    if (savedToken) {
      setLoadingText({ title: 'Restoring Session...', subtitle: 'Verifying your explorer credentials' });
      setAppState('loading');
      apiFetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${savedToken}` },
      })
        .then(async (r) => {
          if (!r.ok) throw new Error('expired');
          const data = (await r.json()) as {
            ok?: boolean;
            user?: AuthUserProfile;
            serverInfo?: ServerIdentityInfo;
            gameConfig?: GameConfig;
            announcements?: GameAnnouncement[];
          };
          if (!data.ok || !data.user || !data.gameConfig) {
            throw new Error('expired');
          }
          if (data.serverInfo) {
            setServerInfo(data.serverInfo);
          }
          applyUserProfile({ ...data.user, serverInfo: data.serverInfo ?? data.user.serverInfo });
          setGameConfig(data.gameConfig);
          if (Array.isArray(data.announcements)) {
            setAnnouncements(data.announcements);
          }
          engine.applyGameConfig(data.gameConfig);
          socket.connectWithToken(savedToken);
          await Promise.all([fetchWorldsList(), fetchExchangeSnapshot(), fetchAnnouncements()]);
          const params = new URLSearchParams(window.location.search);
          if (params.get('autostart') === '1') {
            setLoadingText({ title: 'Entering NEXUS...', subtitle: 'Syncing Sci-Fi Hub' });
            socket.joinWorld('NEXUS');
          } else {
            setAppState('hub');
          }
        })
        .catch(() => {
          clearStoredAuthToken();
          setAppState('auth');
        });
    }

    return () => {
      unsubStatus();
      unsubConnState();
      unsubMsg();
      socket.disconnect();
      engine.destroy();
      engineRef.current = null;
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearStageTransitionStyles = useCallback(() => {
    if (authStageRef.current) {
      authStageRef.current.style.transform = '';
      authStageRef.current.style.opacity = '';
      authStageRef.current.style.willChange = '';
    }
    if (hubStageRef.current) {
      hubStageRef.current.style.transform = '';
      hubStageRef.current.style.opacity = '';
      hubStageRef.current.style.willChange = '';
    }
  }, []);

  // Wire AuthTransitionController callbacks to existing soundEngine & authoritative Hub mount
  useEffect(() => {
    const controller = authTransitionControllerRef.current;
    if (!controller) return;
    controller.setCallbacks({
      onPhaseChange: (_prev: AuthTransitionPhase, next: AuthTransitionPhase, snap: AuthTransitionSnapshot) => {
        if (next === 'launching') {
          soundEngine.authLaunchIgnite(snap.runId);
        } else if (next === 'accelerating') {
          if (!snap.reducedMotion) {
            soundEngine.authAccelSurge();
          }
        } else if (next === 'high_speed_hold') {
          if (!snap.reducedMotion) {
            soundEngine.startAuthWarpBed();
          }
        } else if (next === 'decelerating') {
          soundEngine.authDecelSweep();
        } else if (next === 'second_shift') {
          soundEngine.authHexFoldShift();
        } else if (next === 'stabilising') {
          soundEngine.authArrivalSettle(snap.runId);
        } else if (next === 'aborting') {
          soundEngine.authFailureRewind(snap.runId);
        }
      },
      onRequestMountHub: (runId: number) => {
        // Single authoritative switch to live ModeSelection Hub behind 100% opaque canvas
        setAuthMountPendingRunId(runId);
        setAppState('hub');
      },
      onComplete: () => {
        soundEngine.stopAllAuthTransitionAudio();
        clearStageTransitionStyles();
        setAuthMountPendingRunId(null);
        setAuthTransitionActive(false);
        setAuthSubmitting(false);
      },
      onAuthAbortComplete: () => {
        soundEngine.stopAllAuthTransitionAudio();
        clearStageTransitionStyles();
        setAuthMountPendingRunId(null);
        setAuthTransitionActive(false);
        setAuthSubmitting(false);
      },
      onFatalHubPrepExit: () => {
        soundEngine.stopAllAuthTransitionAudio();
        clearStageTransitionStyles();
        setAuthMountPendingRunId(null);
        setAuthTransitionActive(false);
        setAuthSubmitting(false);
      },
    });
    return () => {
      controller.cancelAndReset();
      soundEngine.stopAllAuthTransitionAudio();
      clearStageTransitionStyles();
    };
  }, [clearStageTransitionStyles]);

  const handleAuthCinematicFrame = useCallback((snap: AuthTransitionSnapshot) => {
    const authEl = authStageRef.current;
    if (authEl) {
      if (!snap.isActive) {
        authEl.style.transform = '';
        authEl.style.opacity = '';
        authEl.style.willChange = '';
      } else if (snap.phase === 'launching') {
        const p = snap.phaseProgress;
        if (snap.reducedMotion) {
          authEl.style.transform = '';
          authEl.style.opacity = String(Math.max(0, 1 - p));
        } else {
          const eased = p * p;
          const scale = 1 - eased * 0.16;
          authEl.style.willChange = 'transform, opacity';
          authEl.style.transform = `scale(${scale.toFixed(4)})`;
          authEl.style.opacity = String(Math.max(0, 1 - eased * 1.12));
        }
      } else if (
        snap.phase === 'accelerating' ||
        snap.phase === 'high_speed_hold' ||
        snap.phase === 'decelerating' ||
        snap.phase === 'mounting_hub'
      ) {
        authEl.style.transform = snap.reducedMotion ? '' : 'scale(0.84)';
        authEl.style.opacity = '0';
      } else if (snap.phase === 'aborting') {
        const p = snap.phaseProgress;
        const eased = 1 - Math.pow(1 - p, 3);
        if (snap.reducedMotion) {
          authEl.style.transform = '';
          authEl.style.opacity = String(eased);
        } else {
          const scale = 0.88 + eased * 0.12;
          authEl.style.willChange = 'transform, opacity';
          authEl.style.transform = `scale(${scale.toFixed(4)})`;
          authEl.style.opacity = String(eased);
        }
      }
    }

    const hubEl = hubStageRef.current;
    if (hubEl) {
      if (!snap.isActive || snap.reducedMotion) {
        hubEl.style.transform = '';
        hubEl.style.opacity = '';
        hubEl.style.willChange = '';
      } else if (snap.phase === 'mounting_hub' || snap.phase === 'second_shift') {
        hubEl.style.willChange = 'transform';
        hubEl.style.transform = 'scale(1.032)';
      } else if (snap.phase === 'stabilising') {
        const eased = 1 - Math.pow(1 - snap.phaseProgress, 3);
        const scale = 1.032 - eased * 0.032;
        if (snap.phaseProgress >= 0.995) {
          hubEl.style.transform = '';
          hubEl.style.willChange = '';
        } else {
          hubEl.style.willChange = 'transform';
          hubEl.style.transform = `scale(${scale.toFixed(4)})`;
        }
      }
    }
  }, []);

  const handleConfirmHubMountedAndPainted = useCallback((runId: number) => {
    setAuthMountPendingRunId((cur) => (cur === runId ? null : cur));
    authTransitionControllerRef.current?.confirmHubMountedAndPainted(runId, performance.now());
  }, []);

  const handleConfirmWorldExitHubPainted = useCallback((runId: number) => {
    setWorldExitHubPendingRunId((cur) => (cur === runId ? null : cur));
    worldTransitionControllerRef.current?.markClientPreloadPainted(runId);
  }, []);

  // Wire WorldTransitionController callbacks to soundEngine & authoritative Hub exit mount
  useEffect(() => {
    const wtController = worldTransitionControllerRef.current;
    if (!wtController) return;
    wtController.setCallbacks({
      onPhaseChange: (
        _prev: WorldTransitionPhase,
        next: WorldTransitionPhase,
        snap: WorldTransitionSnapshot
      ) => {
        const isExit = snap.mode === 'leave_to_hub';
        if (next === 'closing') {
          soundEngine.worldShutterClose(isExit);
        } else if (next === 'holding') {
          soundEngine.worldShutterReadyPulse();
        } else if (next === 'finishing_open' || next === 'aborting') {
          soundEngine.worldShutterOpen(isExit);
        }
      },
      onOpaqueSealReached: (runId, mode) => {
        if (mode === 'leave_to_hub') {
          // Shutters are 100% sealed over the active world: now switch to Hub and await Hub paint confirm
          engineRef.current?.setMode('title');
          setInspectInfo(null);
          setPublicProfile(null);
          setWorldEntities(null);
          setWorldExitHubPendingRunId(runId);
          setAppState('hub');
        }
      },
      onComplete: () => {
        setWorldExitHubPendingRunId(null);
        setWorldTransitionActive(false);
      },
      onAbortComplete: () => {
        setWorldExitHubPendingRunId(null);
        setWorldTransitionActive(false);
      },
    });
    return () => {
      cancelWorldPreloadPaintRef.current?.();
      cancelWorldPreloadPaintRef.current = null;
      wtController.cancelImmediately();
    };
  }, []);

  // Safe, idempotent post-authentication Hub preparation (shared by initial auth and Retry Hub Prep)
  const prepareAuthenticatedHub = useCallback(
    async (token: string, user: AuthUserProfile, cfg: GameConfig) => {
      applyUserProfile(user);
      setGameConfig(cfg);
      engineRef.current?.applyGameConfig(cfg);
      socketRef.current?.connectWithToken(token);
      await Promise.all([
        fetchWorldsList(),
        fetchExchangeSnapshot(),
        fetchAnnouncements(user.role),
      ]);
    },
    [applyUserProfile, fetchAnnouncements, fetchExchangeSnapshot, fetchWorldsList]
  );

  const finishAuthSuccess = useCallback(
    async (token: string, user: AuthUserProfile, cfg: GameConfig, cinematicRunId?: number) => {
      setStoredAuthToken(token);
      const controller = authTransitionControllerRef.current;
      const isCinematicRun =
        typeof cinematicRunId === 'number' &&
        cinematicRunId > 0 &&
        controller !== null &&
        controller.getActiveRunId() === cinematicRunId;

      if (isCinematicRun && controller) {
        // Keep appState === 'auth' (TitleScreen remains mounted beneath the cinematic canvas;
        // do NOT flash LoadingScreen or run the legacy 280ms timeout).
        controller.markAuthSucceeded(cinematicRunId);
        try {
          await prepareAuthenticatedHub(token, user, cfg);
          controller.markHubPrepReady(cinematicRunId);
        } catch (err) {
          // Unexpected fatal post-auth Hub preparation failure:
          // Preserve stored token and authenticated session — never sign out or clear credentials.
          const detail =
            err instanceof Error && err.message
              ? err.message
              : 'World Hub data could not finish preparing.';
          setHubPrepRecovery({
            token,
            user,
            gameConfig: cfg,
            message: `Could not finish preparing the Main Game Menu (${detail}).`,
            retrying: false,
          });
          controller.markHubPrepFailed(cinematicRunId);
        }
        return;
      }

      setLoadingText({ title: 'Loading World Hub...', subtitle: `Welcome back, ${user.playerName}` });
      setAppState('loading');
      await prepareAuthenticatedHub(token, user, cfg);
      setAppState((cur) => (cur === 'loading' ? 'hub' : cur));
    },
    [prepareAuthenticatedHub]
  );

  // Consume Official Server Supabase OAuth callback (?code= or hash tokens) on initial redirect return
  const supabaseOAuthHandledRef = useRef(false);
  useEffect(() => {
    if (supabaseOAuthHandledRef.current) return;
    if (typeof window === 'undefined' || getConnectionMode() !== 'official') return;
    const currentUrl = new URL(window.location.href);
    const oauthAttemptParam = currentUrl.searchParams.get('oauth_attempt')?.trim() ?? '';
    const hasLegacyOAuthRedirect =
      window.location.search.includes('code=') ||
      window.location.hash.includes('access_token=') ||
      window.location.hash.includes('refresh_token=');
    if (!oauthAttemptParam && !hasLegacyOAuthRedirect) return;
    supabaseOAuthHandledRef.current = true;

    let cancelled = false;
    setAuthSubmitting(true);
    setErrorMessage(null);
    setLoadingText({
      title: 'Official Server Sign-In...',
      subtitle: 'Verifying Supabase OAuth session',
    });
    setAppState('loading');

    void (async () => {
      try {
        if (oauthAttemptParam) {
          currentUrl.searchParams.delete('oauth_attempt');
          window.history.replaceState({}, document.title, currentUrl.toString());
          const pending = consumePendingSupabaseOAuthAttempt(oauthAttemptParam);
          if (!pending) {
            if (!cancelled) {
              setErrorMessage('Supabase OAuth session could not be resumed. Please sign in again.');
              setAppState('auth');
              setAuthSubmitting(false);
            }
            return;
          }
          const claimRes = await apiFetch('/api/auth/supabase/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pending),
          });
          const claimData = await claimRes.json();
          if (cancelled) return;
          if (!claimRes.ok || !claimData.ok || claimData.status !== 'ready') {
            setErrorMessage(claimData.message ?? 'Supabase OAuth sign-in did not complete.');
            setAppState('auth');
            setAuthSubmitting(false);
            return;
          }
          const resolvedServerInfo = (claimData.serverInfo ?? claimData.user?.serverInfo ?? null) as ServerIdentityInfo | null;
          if (resolvedServerInfo) {
            setServerInfo(resolvedServerInfo);
          }
          await finishAuthSuccess(
            claimData.token,
            { ...claimData.user, serverInfo: resolvedServerInfo ?? undefined },
            claimData.gameConfig
          );
          return;
        }

        const accessToken = await consumeOfficialSupabaseOAuthToken();
        if (cancelled) return;
        if (!accessToken) {
          setErrorMessage('Supabase OAuth sign-in did not return an active session.');
          setAppState('auth');
          setAuthSubmitting(false);
          return;
        }
        const res = await apiFetch('/api/auth/supabase', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        });
        const data = await res.json();
        await clearSupabaseBrowserSession();
        if (cancelled) return;
        if (!res.ok || !data.ok) {
          setErrorMessage(data.message ?? 'Supabase OAuth sign-in failed.');
          setAppState('auth');
          setAuthSubmitting(false);
          return;
        }
        const resolvedServerInfo = (data.serverInfo ?? data.user?.serverInfo ?? null) as ServerIdentityInfo | null;
        if (resolvedServerInfo) {
          setServerInfo(resolvedServerInfo);
        }
        await finishAuthSuccess(
          data.token,
          { ...data.user, serverInfo: resolvedServerInfo ?? undefined },
          data.gameConfig
        );
      } catch {
        if (!cancelled) {
          setErrorMessage('Could not complete Supabase OAuth sign-in with the Official Server.');
          setAppState('auth');
        }
      } finally {
        if (!cancelled) {
          setAuthSubmitting(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [finishAuthSuccess]);

  const handleRetryHubPreparation = useCallback(async () => {
    const current = hubPrepRecoveryRef.current;
    if (!current || current.retrying) return;
    soundEngine.uiClick();
    setHubPrepRecovery((prev) => (prev ? { ...prev, retrying: true } : null));
    try {
      await prepareAuthenticatedHub(current.token, current.user, current.gameConfig);
      setHubPrepRecovery(null);
      setErrorMessage(null);
      setAuthSubmitting(false);
      setAppState('hub');
    } catch (err) {
      const detail =
        err instanceof Error && err.message
          ? err.message
          : 'World Hub data could not finish preparing.';
      setHubPrepRecovery((prev) =>
        prev
          ? {
              ...prev,
              retrying: false,
              message: `Main Game Menu preparation failed again (${detail}). You can retry safely.`,
            }
          : null
      );
    }
  }, [prepareAuthenticatedHub]);

  const handleManageAnnouncement = useCallback(
    async (opts: AnnouncementManageOptions) => {
      soundEngine.uiClick();
      const token = getStoredAuthToken();
      if (token) {
        try {
          const res = await apiFetch('/api/announcements', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(opts),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            announcements?: GameAnnouncement[];
            notice?: string;
            message?: string;
            deletedId?: string;
            broadcastBanner?: AnnouncementBroadcastBanner;
          };
          if (res.ok && data.ok && Array.isArray(data.announcements)) {
            setAnnouncements(data.announcements);
            if (data.notice) showToast(data.notice);
            if (data.broadcastBanner) showBroadcastBanner(data.broadcastBanner);
            return;
          }
          if (data?.message) {
            showToast(data.message);
            return;
          }
        } catch {
          // fall back to WebSocket if HTTP request fails
        }
      }
      socketRef.current?.send({
        type: 'manage_announcement',
        action: opts.action,
        id: opts.id,
        direction: opts.direction,
        status: opts.status,
        broadcastToast: opts.broadcastToast,
        announcement: opts.announcement,
      });
    },
    [showBroadcastBanner, showToast]
  );

  const startAuthCinematicLaunch = useCallback((source: 'login' | 'register'): number | null => {
    const controller = authTransitionControllerRef.current;
    if (!controller) return null;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const runId = controller.beginLaunch(source, performance.now(), prefersReducedMotion);
    if (runId !== null) {
      setAuthTransitionActive(true);
    }
    return runId;
  }, []);

  const handleLogin = useCallback(
    async (
      identifier: string,
      password: string,
      privateAccess?: { roomPassword?: string; inviteCode?: string }
    ) => {
      const controller = authTransitionControllerRef.current;
      if (controller?.isActive()) return;
      soundEngine.uiClick();
      const runId = startAuthCinematicLaunch('login');
      if (runId === null) return;

      setAuthSubmitting(true);
      setErrorMessage(null);
      setHubPrepRecovery(null);
      const describeUnreachableHost = () => {
        const effectiveHost = getEffectiveServerBaseUrl();
        if (isPackagedWebViewOrigin() && !effectiveHost) {
          return 'This APK needs a live server Host URL to connect online. Tap "Host URL" above to enter your deployed server URL, or switch to "Offline" to play on this device.';
        }
        return effectiveHost
          ? `Unable to reach server host (${effectiveHost}). Verify the Host URL or switch to Offline mode.`
          : 'Unable to reach online server. Check your connection or switch to Offline mode.';
      };

      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier,
            password,
            ...(privateAccess?.roomPassword ? { roomPassword: privateAccess.roomPassword } : {}),
            ...(privateAccess?.inviteCode ? { inviteCode: privateAccess.inviteCode } : {}),
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          token?: string;
          user?: AuthUserProfile;
          serverInfo?: ServerIdentityInfo;
          gameConfig?: GameConfig;
        } | null;
        if (!data) {
          setErrorMessage(describeUnreachableHost());
          controller?.markAuthFailed(runId, performance.now());
          return;
        }
        if (!res.ok || !data.ok || !data.token || !data.user) {
          setErrorMessage(data.message ?? 'Login failed.');
          controller?.markAuthFailed(runId, performance.now());
          return;
        }
        const resolvedServerInfo = (data.serverInfo ?? data.user?.serverInfo ?? null) as ServerIdentityInfo | null;
        if (resolvedServerInfo) {
          setServerInfo(resolvedServerInfo);
          if (resolvedServerInfo.serverType === 'private_hosted') {
            handleSelectPrivateServer({
              serverId: resolvedServerInfo.serverId,
              serverName: resolvedServerInfo.serverName,
              ownerName: resolvedServerInfo.ownerName,
              accessMode: resolvedServerInfo.accessMode,
              inviteCode: resolvedServerInfo.inviteCode,
              maxPlayers: resolvedServerInfo.maxPlayers,
              motd: resolvedServerInfo.motd,
            });
          }
        }
        await finishAuthSuccess(
          data.token,
          { ...data.user, serverInfo: resolvedServerInfo ?? undefined },
          data.gameConfig ?? gameConfig,
          runId
        );
      } catch {
        setErrorMessage(describeUnreachableHost());
        controller?.markAuthFailed(runId, performance.now());
      }
    },
    [finishAuthSuccess, gameConfig, handleSelectPrivateServer, startAuthCinematicLaunch]
  );

  const handleRegister = useCallback(
    async (
      regEmail: string,
      username: string,
      password: string,
      privateAccess?: { roomPassword?: string; inviteCode?: string }
    ) => {
      const controller = authTransitionControllerRef.current;
      if (controller?.isActive()) return;
      soundEngine.uiClick();
      const runId = startAuthCinematicLaunch('register');
      if (runId === null) return;

      setAuthSubmitting(true);
      setErrorMessage(null);
      setHubPrepRecovery(null);
      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: regEmail,
            username,
            password,
            ...(privateAccess?.roomPassword ? { roomPassword: privateAccess.roomPassword } : {}),
            ...(privateAccess?.inviteCode ? { inviteCode: privateAccess.inviteCode } : {}),
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          token?: string;
          user?: AuthUserProfile;
          serverInfo?: ServerIdentityInfo;
          gameConfig?: GameConfig;
        } | null;
        if (!data) {
          const effectiveHost = getEffectiveServerBaseUrl();
          setErrorMessage(
            isPackagedWebViewOrigin() && !effectiveHost
              ? 'This APK needs a live server Host URL to register online. Tap "Host URL" above or switch to "Offline" mode.'
              : 'Unable to reach online server. Check Host URL or switch to Offline mode.'
          );
          controller?.markAuthFailed(runId, performance.now());
          return;
        }
        if (!res.ok || !data.ok || !data.token || !data.user) {
          setErrorMessage(data.message ?? 'Registration failed.');
          controller?.markAuthFailed(runId, performance.now());
          return;
        }
        const resolvedServerInfo = (data.serverInfo ?? data.user?.serverInfo ?? null) as ServerIdentityInfo | null;
        if (resolvedServerInfo) {
          setServerInfo(resolvedServerInfo);
          if (resolvedServerInfo.serverType === 'private_hosted') {
            handleSelectPrivateServer({
              serverId: resolvedServerInfo.serverId,
              serverName: resolvedServerInfo.serverName,
              ownerName: resolvedServerInfo.ownerName,
              accessMode: resolvedServerInfo.accessMode,
              inviteCode: resolvedServerInfo.inviteCode,
              maxPlayers: resolvedServerInfo.maxPlayers,
              motd: resolvedServerInfo.motd,
            });
          }
        }
        await finishAuthSuccess(
          data.token,
          { ...data.user, serverInfo: resolvedServerInfo ?? undefined },
          data.gameConfig ?? gameConfig,
          runId
        );
      } catch {
        const effectiveHost = getEffectiveServerBaseUrl();
        setErrorMessage(
          isPackagedWebViewOrigin() && !effectiveHost
            ? 'This APK needs a live server Host URL to register online. Tap "Host URL" above or switch to "Offline" mode.'
            : 'Unable to reach online server. Check Host URL or switch to Offline mode.'
        );
        controller?.markAuthFailed(runId, performance.now());
      }
    },
    [finishAuthSuccess, gameConfig, handleSelectPrivateServer, startAuthCinematicLaunch]
  );

  const handleHostPrivateServer = useCallback(
    async (payload: HostPrivateServerPayload) => {
      const controller = authTransitionControllerRef.current;
      if (controller?.isActive()) return;
      soundEngine.uiClick();
      const runId = startAuthCinematicLaunch('register');
      if (runId === null) return;

      setAuthSubmitting(true);
      setErrorMessage(null);
      setHubPrepRecovery(null);
      try {
        const res = await apiFetch('/api/servers/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setErrorMessage(data.message ?? 'Could not create private server.');
          controller?.markAuthFailed(runId, performance.now());
          return;
        }
        const createdInfo = (data.serverInfo ?? data.user?.serverInfo ?? null) as ServerIdentityInfo | null;
        if (createdInfo) {
          setConnectionMode('private');
          setConnectionModeState('private');
          handleSelectPrivateServer({
            serverId: createdInfo.serverId,
            serverName: createdInfo.serverName,
            ownerName: createdInfo.ownerName,
            accessMode: createdInfo.accessMode,
            inviteCode: createdInfo.inviteCode,
            maxPlayers: createdInfo.maxPlayers,
            motd: createdInfo.motd,
          });
          setServerInfo(createdInfo);
          setStoredAuthToken(data.token, 'private', createdInfo.serverId);
        }
        await finishAuthSuccess(
          data.token,
          { ...data.user, serverInfo: createdInfo ?? undefined },
          data.gameConfig,
          runId
        );
      } catch {
        setErrorMessage('Could not reach host server to provision your private server.');
        controller?.markAuthFailed(runId, performance.now());
      }
    },
    [finishAuthSuccess, handleSelectPrivateServer, startAuthCinematicLaunch]
  );

  const [serverSupabaseOAuthReady, setServerSupabaseOAuthReady] = useState<boolean>(() =>
    isSupabaseBrowserAuthConfigured()
  );
  const [onlineHostStatus, setOnlineHostStatus] = useState<'checking' | 'online' | 'unreachable'>(
    'checking'
  );
  const [pendingOAuthUrl, setPendingOAuthUrl] = useState<string | null>(null);
  const activeOAuthCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (connectionMode === 'offline_local') {
      setOnlineHostStatus('online');
      return;
    }
    if (isPackagedWebViewOrigin() && !getEffectiveServerBaseUrl()) {
      setOnlineHostStatus('unreachable');
      setServerSupabaseOAuthReady(false);
      return;
    }
    let cancelled = false;
    setOnlineHostStatus('checking');
    void apiFetch('/api/health')
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          supabaseAuthConfigured?: boolean;
        } | null;
        return data && data.ok === true ? data : null;
      })
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setOnlineHostStatus('online');
          if (typeof data.supabaseAuthConfigured === 'boolean') {
            setServerSupabaseOAuthReady(data.supabaseAuthConfigured);
          }
        } else {
          setOnlineHostStatus('unreachable');
          setServerSupabaseOAuthReady(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOnlineHostStatus('unreachable');
          setServerSupabaseOAuthReady(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [connectionMode, customServerUrl]);

  useEffect(() => {
    return () => {
      activeOAuthCleanupRef.current?.();
      activeOAuthCleanupRef.current = null;
    };
  }, []);

  const handleSupabaseOAuth = useCallback(
    async (provider: 'google' = 'google') => {
      soundEngine.uiClick();
      setErrorMessage(null);
      setPendingOAuthUrl(null);
      if (getConnectionMode() !== 'official') {
        setErrorMessage('Supabase OAuth sign-in is only supported on the Official Server.');
        return;
      }

      const packagedApk = isPackagedWebViewOrigin();
      const effectiveHost = getEffectiveServerBaseUrl();
      if (packagedApk && !effectiveHost) {
        setOnlineHostStatus('unreachable');
        setErrorMessage(
          'This APK needs a live Official Server Host URL before signing in with Supabase OAuth. Tap "Host URL" above to enter your deployed server URL, or switch to "Offline" mode.'
        );
        return;
      }

      activeOAuthCleanupRef.current?.();
      activeOAuthCleanupRef.current = null;

      // Open popup synchronously inside click gesture so browsers never block it.
      const popup = window.open(
        'about:blank',
        'pixabyte_supabase_oauth',
        'width=540,height=680,menubar=no,toolbar=no,location=yes,status=no,resizable=yes,scrollbars=yes'
      );
      if (popup) {
        try {
          popup.document.title = 'Connecting to Supabase OAuth...';
          popup.document.body.style.cssText =
            'margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07111f;color:#e2e8f0;font-family:system-ui,sans-serif;';
          popup.document.body.textContent = 'Redirecting to Official Server sign-in...';
        } catch {
          // ignore cross-origin document write errors
        }
      }

      setAuthSubmitting(true);
      try {
        const startRes = await apiFetch('/api/auth/supabase/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider }),
        });
        const startData = (await startRes.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
          attemptId?: string;
          pollSecret?: string;
          authorizeUrl?: string;
        } | null;

        if (!startData) {
          if (popup && !popup.closed) popup.close();
          setOnlineHostStatus('unreachable');
          setErrorMessage(
            effectiveHost
              ? `Cannot reach Official Server host (${effectiveHost}). Check "Host URL" above or switch to "Offline" mode.`
              : 'Cannot reach Official Server backend on this device. Tap "Host URL" above to enter your deployed server URL, or switch to "Offline" mode.'
          );
          setAuthSubmitting(false);
          return;
        }

        if (!startRes.ok || !startData.ok || !startData.authorizeUrl || !startData.attemptId || !startData.pollSecret) {
          if (popup && !popup.closed) popup.close();
          setErrorMessage(
            startData.message ??
              'Supabase OAuth is not configured yet on this Official Server host.'
          );
          setAuthSubmitting(false);
          return;
        }

        const { attemptId, pollSecret, authorizeUrl } = startData;

        let popupOpened = Boolean(popup && !popup.closed);
        if (popupOpened && popup) {
          popup.location.replace(authorizeUrl);
        } else if (!packagedApk && !isRunningInIframe()) {
          // Standard web browser outside iframe: clean full-page OAuth redirect fallback.
          savePendingSupabaseOAuthAttempt(attemptId, pollSecret);
          window.location.assign(authorizeUrl);
          return;
        } else if (packagedApk) {
          // Packaged Android WebView: attempt opening external browser tab and keep
          // server-bridged claim polling active plus an explicit fallback link.
          const externalWin = window.open(authorizeUrl, '_blank', 'noopener');
          popupOpened = Boolean(externalWin);
          setPendingOAuthUrl(authorizeUrl);
        } else {
          setErrorMessage(
            'Popup was blocked by your browser. Please allow popups for this site and click Supabase OAuth again.'
          );
          setAuthSubmitting(false);
          return;
        }

        // Release submitting lock immediately once popup/browser handoff starts so users are never trapped
        // if they close the Google popup under strict Cross-Origin-Opener-Policy.
        setAuthSubmitting(false);

        const expectedServerOrigin = getResolvedServerOrigin();
        let settled = false;
        let claiming = false;
        let pollTimer: number | null = null;
        let timeoutTimer: number | null = null;

        const cleanup = () => {
          window.removeEventListener('message', onMessage);
          if (pollTimer !== null) window.clearInterval(pollTimer);
          if (timeoutTimer !== null) window.clearTimeout(timeoutTimer);
          pollTimer = null;
          timeoutTimer = null;
          setPendingOAuthUrl(null);
          if (activeOAuthCleanupRef.current === cleanup) {
            activeOAuthCleanupRef.current = null;
          }
        };
        activeOAuthCleanupRef.current = cleanup;

        const finishWithError = (msg: string) => {
          if (settled) return;
          settled = true;
          cleanup();
          setErrorMessage(msg);
          setAuthSubmitting(false);
        };

        const attemptClaim = async (): Promise<void> => {
          if (settled || claiming) return;
          claiming = true;
          try {
            const claimRes = await apiFetch('/api/auth/supabase/claim', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ attemptId, pollSecret }),
            });
            const claimData = (await claimRes.json().catch(() => ({}))) as {
              ok?: boolean;
              status?: string;
              message?: string;
              token?: string;
              user?: AuthUserProfile;
              serverInfo?: ServerIdentityInfo;
              gameConfig?: GameConfig;
            };
            if (settled) return;

            if (claimData.status === 'ready' && claimData.ok && claimData.token && claimData.user) {
              settled = true;
              cleanup();
              const resolvedServerInfo = (claimData.serverInfo ?? claimData.user.serverInfo ?? null) as ServerIdentityInfo | null;
              if (resolvedServerInfo) {
                setServerInfo(resolvedServerInfo);
              }
              setAuthSubmitting(false);
              await finishAuthSuccess(
                claimData.token,
                { ...claimData.user, serverInfo: resolvedServerInfo ?? undefined },
                claimData.gameConfig ?? gameConfig
              );
              return;
            }

            if (claimData.status === 'error' || claimData.status === 'expired' || (!claimRes.ok && claimRes.status !== 429)) {
              finishWithError(claimData.message ?? 'Supabase OAuth sign-in failed.');
              return;
            }
          } catch {
            // Keep polling until timeout on transient network error
          } finally {
            claiming = false;
          }
        };

        const onMessage = (event: MessageEvent) => {
          const originAllowed =
            event.origin === window.location.origin ||
            (Boolean(expectedServerOrigin) && event.origin === expectedServerOrigin);
          if (!originAllowed) return;
          const payload = event.data as {
            type?: string;
            ok?: boolean;
            attemptId?: string;
            error?: string;
          } | null;
          if (!payload || payload.type !== 'PIXABYTE_SUPABASE_OAUTH_DONE') return;
          if (payload.attemptId && payload.attemptId !== attemptId) return;
          if (payload.ok === false) {
            finishWithError(payload.error || 'Supabase OAuth sign-in failed.');
            return;
          }
          void attemptClaim();
        };

        window.addEventListener('message', onMessage);
        pollTimer = window.setInterval(() => {
          void attemptClaim();
        }, 1200);
        timeoutTimer = window.setTimeout(() => {
          cleanup();
        }, 5 * 60 * 1000);
      } catch {
        if (popup && !popup.closed) popup.close();
        setOnlineHostStatus('unreachable');
        setErrorMessage(
          effectiveHost
            ? `Could not reach Official Server host (${effectiveHost}). Verify the Host URL or switch to Offline mode.`
            : 'Could not reach the Official Server. Tap "Host URL" above to enter your deployed server URL, or switch to "Offline" mode.'
        );
        setAuthSubmitting(false);
      }
    },
    [finishAuthSuccess, gameConfig]
  );

  const handleEnterWorld = useCallback(
    (targetWorldName: string) => {
      const cleanWorld = (targetWorldName || 'NEXUS').trim().toUpperCase();
      const wtController = worldTransitionControllerRef.current;
      if (wtController?.isActive()) return;

      soundEngine.uiClick();
      setSystemResponseNotice(null);
      globalOverlayStack.clear();
      setInspectInfo(null);
      engineRef.current?.clearInputs();

      const knownSummary = worlds.find((w) => w.name.toUpperCase() === cleanWorld);
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      pendingWorldJoinTargetRef.current = cleanWorld;
      if (wtController) {
        wtController.startEnterWorld(
          {
            targetName: cleanWorld,
            originName:
              modeRef.current === 'playing' || modeRef.current === 'paused' ? worldName : null,
            ownerName: knownSummary?.ownerName ?? null,
            ownerKnown: Boolean(knownSummary),
          },
          performance.now(),
          { reducedMotion }
        );
        setWorldTransitionActive(true);
      }
      socketRef.current?.joinWorld(cleanWorld);
    },
    [worldName, worlds]
  );

  const handleReturnToHub = useCallback(() => {
    const wtController = worldTransitionControllerRef.current;
    if (wtController?.isActive()) return;

    soundEngine.uiClick();
    globalOverlayStack.clear();
    setInspectInfo(null);
    engineRef.current?.clearInputs();

    socketRef.current?.leaveWorld({ cleanupTemporary: true });
    void fetchWorldsList();

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (wtController) {
      wtController.startLeaveToHub(worldName, performance.now(), { reducedMotion });
      setWorldTransitionActive(true);
    } else {
      setAppState('hub');
    }
  }, [fetchWorldsList, worldName]);

  const handleSignOut = useCallback(async () => {
    const isTesting = isTestingAccountRef.current;
    void clearSupabaseBrowserSession();
    socketRef.current?.leaveWorld({ cleanupTemporary: true });
    const token = getStoredAuthToken();
    clearStoredAuthToken();
    if (token) {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ cleanupTestingAccount: isTesting }),
      }).catch(() => {});
    }
    isTestingAccountRef.current = false;
    socketRef.current?.disconnect();
    setHotbarItemIds(EMPTY_HOTBAR);
    setSelectedItemId(ITEM_IDS.FIST);
    engineRef.current?.setSelectedItem(ITEM_IDS.FIST);
    setAdminWorldEdit(false);
    setAdminBrushItemId(null);
    engineRef.current?.setAdminWorldEdit(false, null);
    setRole('player');
    setServerInfo(null);
    setOwnedWorldName(null);
    setLeaderboardOpen(false);
    setHubPrepRecovery(null);
    setSystemResponseNotice(null);
    cancelWorldPreloadPaintRef.current?.();
    cancelWorldPreloadPaintRef.current = null;
    pendingWorldJoinTargetRef.current = null;
    worldTransitionControllerRef.current?.cancelImmediately();
    setWorldTransitionActive(false);
    setWorldExitHubPendingRunId(null);
    globalOverlayStack.clear();
    authTransitionControllerRef.current?.cancelAndReset();
    soundEngine.stopAllAuthTransitionAudio();
    clearStageTransitionStyles();
    setAuthTransitionActive(false);
    setAuthMountPendingRunId(null);
    setAuthSubmitting(false);
    setAppState('auth');
  }, [clearStageTransitionStyles]);

  const handleToggleAdminWorldEdit = useCallback(
    (enabled: boolean, brushItemId: number | null = null) => {
      if (role !== 'admin') return;
      setAdminWorldEdit(enabled);
      if (brushItemId && brushItemId !== ITEM_IDS.AIR) {
        setAdminBrushItemId(brushItemId);
        setSelectedItemId(brushItemId);
        engineRef.current?.setAdminWorldEdit(enabled, brushItemId);
        engineRef.current?.setSelectedItem(brushItemId);
      } else {
        setAdminBrushItemId(null);
        engineRef.current?.setAdminWorldEdit(enabled, null);
      }
      soundEngine.uiClick();
    },
    [role]
  );

  const handleSelectItem = useCallback((itemId: number) => {
    const baseSlot1 = primarySlotToolIdRef.current;
    // Prevent selecting unequipped wearable hand tools directly; Slot 1 handles the worn hand tool
    if (isWearableHandTool(itemId) && itemId !== baseSlot1) {
      return;
    }
    setAdminBrushItemId(null);
    setSelectedItemId(itemId);
    if (itemId === ITEM_IDS.WRENCH) {
      setHotbarItemIds((prev) => (prev[0] === ITEM_IDS.WRENCH ? prev : [ITEM_IDS.WRENCH, ...prev.slice(1)]));
    } else {
      setHotbarItemIds((prev) => (prev[0] === baseSlot1 ? prev : [baseSlot1, ...prev.slice(1)]));
    }
    engineRef.current?.setAdminBrushItem(null);
    engineRef.current?.setSelectedItem(itemId);
    soundEngine.uiClick();
  }, []);

  const handleTapPrimarySlot = useCallback(() => {
    const baseSlot1 = primarySlotToolIdRef.current;
    const cur = selectedItemIdRef.current;
    // Tap Slot 1 while active toggles worn Hand Tool (or Fist) <-> Wrench; tapping when inactive selects worn Hand Tool (or Fist)
    const nextId = cur === baseSlot1 ? ITEM_IDS.WRENCH : baseSlot1;
    selectedItemIdRef.current = nextId;
    setAdminBrushItemId(null);
    engineRef.current?.setAdminBrushItem(null);
    setSelectedItemId(nextId);
    setHotbarItemIds((prev) => [nextId, ...prev.slice(1)]);
    engineRef.current?.setSelectedItem(nextId);
    soundEngine.uiClick();
  }, []);

  // Global keyboard shortcuts (hotbar 1-5, Pause Esc/P, Mute M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (modeRef.current === 'playing' || modeRef.current === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setAppState((cur) => (cur === 'playing' ? 'paused' : cur === 'paused' ? 'playing' : cur));
          return;
        }
        if (e.code === 'KeyM') {
          soundEngine.muted = !soundEngine.muted;
          setMuted(soundEngine.muted);
          return;
        }
        if (modeRef.current === 'playing' && e.code.startsWith('Digit')) {
          const num = Number(e.code.replace('Digit', ''));
          if (num === 1) {
            handleTapPrimarySlot();
          } else if (num >= 2 && num <= EMPTY_HOTBAR.length) {
            const id = hotbarItemIds[num - 1];
            if (id && id !== ITEM_IDS.AIR) handleSelectItem(id);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectItem, handleTapPrimarySlot, hotbarItemIds]);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1622]">
      {/* Isolated Canvas2D World Mount */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Live Server Announcement Broadcast Banner (Hub + In-World) */}
      {broadcastBanner && (
        <div
          data-testid="live-announcement-broadcast-banner"
          role="status"
          aria-live="polite"
          className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[90] w-[min(94vw,460px)] pointer-events-auto"
        >
          <div className="rounded-[12px] border-2 border-[#facc15]/80 bg-[#08132e]/95 px-3 py-2 shadow-[0_14px_34px_rgba(2,6,23,0.9)] backdrop-blur-md flex items-center gap-2.5">
            <span className="shrink-0 w-2.5 h-2.5 rounded-full bg-[#facc15] shadow-[0_0_10px_#facc15]" />
            <div className="min-w-0 flex-1">
              <div className="font-pixel text-[9px] tracking-[0.14em] text-[#fde047] uppercase">
                LIVE SERVER BROADCAST · {broadcastBanner.category}
              </div>
              <div className="alteria-font-art text-xs text-[#f8fafc] truncate">
                {broadcastBanner.title}
              </div>
              {broadcastBanner.subtitle && (
                <div className="text-[10px] text-[#93c5fd] truncate">
                  {broadcastBanner.subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBroadcastBanner(null)}
              aria-label="Dismiss server broadcast"
              className="shrink-0 min-w-[36px] min-h-[36px] rounded-lg border border-[#38bdf8]/40 bg-[#0f2347] text-[#e0f2fe] text-xs font-bold flex items-center justify-center active:scale-95"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {appState === 'auth' && !hubPrepRecovery && (
        <div ref={authStageRef} className="fixed inset-0 z-20 pointer-events-none">
          <TitleScreen
            connectionMode={connectionMode}
            onChangeConnectionMode={handleChangeConnectionMode}
            customServerUrl={customServerUrl}
            onChangeCustomServerUrl={handleChangeCustomServerUrl}
            activePrivateServer={activePrivateServer}
            onSelectPrivateServer={handleSelectPrivateServer}
            pendingJoinCode={pendingJoinCode}
            onClearPendingJoinCode={() => setPendingJoinCode(null)}
            localHostSummary={localHostSummary}
            onExportLocalBackup={handleExportLocalBackup}
            onImportLocalBackup={handleImportLocalBackup}
            onLogin={handleLogin}
            onRegister={handleRegister}
            onHostPrivateServer={handleHostPrivateServer}
            onSupabaseOAuth={handleSupabaseOAuth}
            supabaseOAuthReady={serverSupabaseOAuthReady || isSupabaseBrowserAuthConfigured()}
            onlineHostStatus={onlineHostStatus}
            isPackagedApp={isPackagedWebViewOrigin()}
            effectiveServerUrl={getEffectiveServerBaseUrl()}
            pendingOAuthUrl={pendingOAuthUrl}
            errorMessage={errorMessage}
            submitting={authSubmitting}
          />
        </div>
      )}

      {appState === 'loading' && (
        <LoadingScreen title={loadingText.title} subtitle={loadingText.subtitle} />
      )}

      {appState === 'hub' && (
        <div ref={hubStageRef} className="fixed inset-0 z-20">
          <ModeSelection
            playerName={playerName}
            role={role}
            level={level}
            xp={xp}
            gems={gems}
            alterbits={alterbits}
            pixobytes={pixobytes}
            ownedWorldName={ownedWorldName}
            cropMasteryXp={cropMasteryXp}
            cropMasteryLevel={cropMasteryLevel}
            farmablockMasteryXp={farmablockMasteryXp}
            farmablockMasteryLevel={farmablockMasteryLevel}
            gameConfig={gameConfig}
            inventory={inventory}
            equipped={equipped}
            stats={stats}
            claimedAchievements={claimedAchievements}
            worlds={worlds}
            favoriteWorlds={favoriteWorlds}
            recentWorlds={recentWorlds}
            muted={muted}
            hapticsEnabled={hapticsEnabled}
            touchEnabled={touchEnabled}
            connected={connected}
            announcements={announcements}
            toastMessage={toastMessage}
            serverInfo={serverInfo}
            appVersion={APP_VERSION}
            onServerInfoUpdated={(next) => {
              setServerInfo(next);
              if (next.serverType === 'private_hosted') {
                const updatedTarget: ActivePrivateServerTarget = {
                  serverId: next.serverId,
                  serverName: next.serverName,
                  ownerName: next.ownerName,
                  accessMode: next.accessMode,
                  inviteCode: next.inviteCode,
                  maxPlayers: next.maxPlayers,
                  motd: next.motd,
                };
                setActivePrivateServer(updatedTarget);
                setActivePrivateServerState(updatedTarget);
                savePrivateServerHistory(updatedTarget);
              }
            }}
            onNotify={showToast}
            onManageAnnouncement={handleManageAnnouncement}
            onReconnectNow={() => socketRef.current?.reconnectNow()}
            onEnterWorld={handleEnterWorld}
            onRefreshWorlds={() => {
              void fetchWorldsList();
              socketRef.current?.send({ type: 'list_worlds' });
            }}
            onToggleFavoriteWorld={(name) =>
              socketRef.current?.send({ type: 'toggle_favorite_world', worldName: name })
            }
            onEquipWearable={(itemId) =>
              socketRef.current?.send({ type: 'equip_wearable', itemId })
            }
            onClaimAchievement={(achievementId) =>
              socketRef.current?.send({ type: 'claim_achievement', achievementId })
            }
            onToggleMute={() => {
              soundEngine.muted = !soundEngine.muted;
              setMuted(soundEngine.muted);
            }}
            onToggleHaptics={() => {
              const next = !hapticsEnabled;
              hapticService.setEnabled(next);
              setHapticsEnabled(hapticService.isEnabled());
            }}
            onToggleTouch={() => setTouchEnabled((t) => !t)}
            onOpenLeaderboard={() => setLeaderboardOpen(true)}
            onSignOut={handleSignOut}
          />
          {authMountPendingRunId !== null && (
            <HubMountPaintConfirm
              runId={authMountPendingRunId}
              onConfirmed={handleConfirmHubMountedAndPainted}
            />
          )}
          {worldExitHubPendingRunId !== null && (
            <HubMountPaintConfirm
              runId={worldExitHubPendingRunId}
              onConfirmed={handleConfirmWorldExitHubPainted}
            />
          )}
        </div>
      )}

      {authTransitionActive && authTransitionControllerRef.current && (
        <AuthCinematicTransition
          controller={authTransitionControllerRef.current}
          active={authTransitionActive}
          onSnapshotFrame={handleAuthCinematicFrame}
        />
      )}

      {worldTransitionActive && worldTransitionControllerRef.current && (
        <WorldShutterTransition
          controller={worldTransitionControllerRef.current}
          active={worldTransitionActive}
        />
      )}

      {hubPrepRecovery && !authTransitionActive && appState !== 'hub' && (
        <HubPrepRecoveryDialog
          playerName={hubPrepRecovery.user.playerName}
          message={hubPrepRecovery.message}
          retrying={hubPrepRecovery.retrying}
          onRetryHubPrep={() => {
            void handleRetryHubPreparation();
          }}
          onSignOut={() => {
            void handleSignOut();
          }}
        />
      )}

      {(appState === 'playing' || appState === 'paused') && (
        <GameActionsProvider
          sendMessage={(msg: ClientMessage) => socketRef.current?.send(msg)}
        >
        <GameHud
          mode={appState}
          playerId={playerId}
          playerName={playerName}
          role={role}
          gameConfig={gameConfig}
          onUpdateGameConfig={(cfg) =>
            socketRef.current?.send({ type: 'update_game_config', config: cfg })
          }
          onAdminAction={(opts) => socketRef.current?.send({ type: 'admin_action', ...opts })}
          adminWorldEdit={adminWorldEdit}
          adminBrushItemId={adminBrushItemId}
          onToggleAdminWorldEdit={handleToggleAdminWorldEdit}
          worldName={worldName}
          ownedWorldName={ownedWorldName}
          worldOwner={worldOwner}
          worldOwnerId={worldOwnerId}
          worldXp={worldXp}
          worldLevel={worldLevel}
          worldCoreTokens={worldCoreTokens}
          worldHasFurnaceExpansion={worldHasFurnaceExpansion}
          worldHasVaultboxExpansion={worldHasVaultboxExpansion}
          worldHasFishArchiveExpansion={worldHasFishArchiveExpansion}
          vaultboxPlacementActive={vaultboxPlacementActive}
          fishArchivePlacementActive={fishArchivePlacementActive}
          matteragenRelocateActive={matteragenRelocateSource !== null}
          currentWorld={currentWorld}
          playerCount={playerCount}
          coords={coords}
          gems={gems}
          alterbits={alterbits}
          pixobytes={pixobytes}
          xp={xp}
          level={level}
          cropMasteryXp={cropMasteryXp}
          cropMasteryLevel={cropMasteryLevel}
          farmablockMasteryXp={farmablockMasteryXp}
          farmablockMasteryLevel={farmablockMasteryLevel}
          publicProfile={publicProfile}
          onDismissPublicProfile={() => setPublicProfile(null)}
          inventory={inventory}
          equipped={equipped}
          stats={stats}
          claimedAchievements={claimedAchievements}
          friends={friends}
          incomingRequests={incomingRequests}
          favoriteWorlds={favoriteWorlds}
          recentWorlds={recentWorlds}
          hotbarItemIds={hotbarItemIds}
          selectedItemId={selectedItemId}
          onSelectItem={handleSelectItem}
          onTapPrimarySlot={handleTapPrimarySlot}
          onAssignHotbar={(slotIndex, itemId) => {
            if (slotIndex < 1) return;
            setHotbarItemIds((prev) => applyDirectHotbarAssignment(prev, slotIndex, itemId).nextHotbar);
          }}
          muted={muted}
          onToggleMute={() => {
            soundEngine.muted = !soundEngine.muted;
            setMuted(soundEngine.muted);
          }}
          hapticsEnabled={hapticsEnabled}
          onToggleHaptics={() => {
            const next = !hapticsEnabled;
            hapticService.setEnabled(next);
            setHapticsEnabled(hapticService.isEnabled());
          }}
          touchEnabled={touchEnabled}
          onToggleTouch={() => setTouchEnabled((t) => !t)}
          onTouchMove={(dir, active) => engineRef.current?.setTouchMove(dir, active)}
          onTouchJump={(active) => engineRef.current?.setTouchJump(active)}
          onTouchPunch={(active) => engineRef.current?.setTouchPunch(active)}
          onTouchPunchStick={(active, dx, dy) =>
            engineRef.current?.setTouchPunchStick(active, dx, dy)
          }
          onPause={() => setAppState('paused')}
          onResume={() => setAppState('playing')}
          onRespawn={() => {
            engineRef.current?.respawnToEntryGate();
            if (engineRef.current) {
              socketRef.current?.updateLocalPose(engineRef.current.getLocalPose());
            }
          }}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onReturnToHub={handleReturnToHub}
          onLeaveWorld={handleSignOut}
          worlds={worlds}
          onRefreshWorlds={() => socketRef.current?.send({ type: 'list_worlds' })}
          onJoinWorld={(name) => handleEnterWorld(name)}
          onCreateWorld={(name, terraBlast) => socketRef.current?.send({ type: 'create_world', worldName: name, terraBlast })}
          onToggleFavoriteWorld={(name) =>
            socketRef.current?.send({ type: 'toggle_favorite_world', worldName: name })
          }
          chatMessages={chatMessages}
          onSendChat={(text) => {
            engineRef.current?.setPlayerTyping(playerIdRef.current, false);
            engineRef.current?.showPlayerChatBubble(playerIdRef.current, text, 5000);
            socketRef.current?.send({ type: 'chat', text });
          }}
          onChatTyping={(isTyping) => {
            engineRef.current?.setPlayerTyping(playerIdRef.current, isTyping);
            socketRef.current?.send({ type: 'chat_typing', isTyping });
          }}
          systemLogs={systemLogs}
          onClearSystemLogs={() => setSystemLogs([])}
          onSpliceSeeds={(seedA, seedB) =>
            socketRef.current?.send({ type: 'splice_seeds', seedA, seedB })
          }
          onBuyGemStore={(listingId) =>
            socketRef.current?.send({ type: 'buy_gem_store', listingId, txId: makeTxId() })
          }
          onEquipWearable={(itemId) => socketRef.current?.send({ type: 'equip_wearable', itemId })}
          onClaimAchievement={(achievementId) =>
            socketRef.current?.send({ type: 'claim_achievement', achievementId })
          }
          onFriendAction={(action, targetNameOrId) =>
            socketRef.current?.send({ type: 'friend_action', action, targetNameOrId })
          }
          inspectInfo={inspectInfo}
          onDismissInspect={() => setInspectInfo(null)}
          toastMessage={toastMessage}
          connected={connected}
          onReconnectNow={() => socketRef.current?.reconnectNow()}
          worldKind={worldKind}
          mineExpiresAt={mineExpiresAt}
          riftCompletions={riftCompletions}
          riftPermits={riftPermits}
          riftProgress={riftProgress}
          onRiftAction={(action: 'buy_permit' | 'buy_key' | 'enter_rift', tier: RiftTier) =>
            socketRef.current?.send({ type: 'rift_action', action, tier })
          }
          activeBuffs={activeBuffs}
          unclaimedWl={unclaimedWl}
          exchange={exchangeSnapshot}
          fishingSnapshot={fishingSnapshot}
          selectedBaitId={selectedBaitId}
          onSelectBait={(baitId) => setSelectedBaitId(baitId)}
          onFishingInputLeft={handleFishingInputLeft}
          onFishingInputRight={handleFishingInputRight}
          onFishingSteerAxis={handleFishingSteerAxis}
          onFishingPullTarget={handleFishingPullTarget}
          onFishingReelerDragBegin={handleFishingReelerDragBegin}
          onFishingReelerPointer={handleFishingReelerPointer}
          onFishingReelerDragEnd={handleFishingReelerDragEnd}
          onFishingActionPress={handleFishingActionPress}
          onFishingCancelWaiting={handleFishingCancelWaiting}
          onSubscribeFishingFrame={handleSubscribeFishingFrame}
          caughtFishSummary={caughtFishSummary}
          onDismissCaughtFish={() => setCaughtFishSummary(null)}
          onExitMineShaft={() => socketRef.current?.send({ type: 'exit_mine_shaft' })}
          onUseConsumable={(itemId) =>
            socketRef.current?.send({ type: 'use_consumable', itemId })
          }
          onExchangeAction={(opts) =>
            socketRef.current?.send({
              type: 'exchange_action',
              ...opts,
              txId: opts.action === 'buy' || opts.action === 'post' ? makeTxId() : undefined,
            })
          }
          onStartWorldCoreVaultboxPlacement={() => {
            setFishArchivePlacementActive(false);
            setVaultboxPlacementActive(true);
          }}
          onCancelWorldCoreVaultboxPlacement={() => setVaultboxPlacementActive(false)}
          onStartWorldCoreFishArchivePlacement={() => {
            setVaultboxPlacementActive(false);
            setMatteragenRelocateSource(null);
            setFishArchivePlacementActive(true);
          }}
          onCancelWorldCoreFishArchivePlacement={() => setFishArchivePlacementActive(false)}
          onOpenHomeworldOverview={() => engineRef.current?.openHomeworldOverview()}
          onOpenReservoir={() =>
            engineRef.current?.emitInspectAt(
              HOMEWORLD_RESERVOIR_MIN_X,
              HOMEWORLD_RESERVOIR_MAX_Y,
              false,
              'edit'
            )
          }
          onInspectTileCoords={(tx, ty) => engineRef.current?.emitInspectAt(tx, ty, false, 'edit')}
          onStartMatteragenRelocatePick={(tx, ty) => {
            setVaultboxPlacementActive(false);
            setFishArchivePlacementActive(false);
            setMatteragenRelocateSource({ tx, ty });
          }}
          onCancelMatteragenRelocate={() => setMatteragenRelocateSource(null)}
          onEnterMyWorld={() => handleEnterWorld(ownedWorldName || 'NEXUS')}
          onTrashInventoryItem={(opts) =>
            socketRef.current?.send({ type: 'trash_inventory_item', ...opts })
          }
          onDropInventoryItem={(opts) =>
            socketRef.current?.send({ type: 'drop_inventory_item', ...opts })
          }
          maxInventorySlots={maxInventorySlots}
          onUpgradeInventorySlots={() =>
            socketRef.current?.send({ type: 'upgrade_inventory_slots' })
          }
          hasClaimedStarterLootbox={hasClaimedStarterLootbox}
          onVendorAction={(opts) =>
            socketRef.current?.send({ type: 'vendor_action', ...opts })
          }
          onNexusTeleport={(targetX, targetY, label) => {
            engineRef.current?.teleportLocalPlayer(targetX, targetY);
            if (engineRef.current) {
              socketRef.current?.updateLocalPose(engineRef.current.getLocalPose());
            }
            socketRef.current?.send({ type: 'nexus_teleport', targetX, targetY, label });
          }}
          entitiesSnapshot={worldEntities}
          onRefreshEntities={() => socketRef.current?.send({ type: 'admin_list_entities' })}
          onTeleportEntity={(opts) =>
            socketRef.current?.send({ type: 'admin_teleport_entity', ...opts })
          }
          orientation={orientation}
          zoomMultiplier={zoomMultiplier}
          onChangeZoomMultiplier={(nextMult) => setZoomMultiplier(clampZoomMultiplier(nextMult))}
          contextAction={contextAction}
          onTriggerContextAction={() => engineRef.current?.triggerContextAction()}
          showGhostPreview={showGhostPreview}
          showReachRing={showReachRing}
          onToggleGhostPreview={() => setShowGhostPreview((v) => !v)}
          onToggleReachRing={() => setShowReachRing((v) => !v)}
        />
        </GameActionsProvider>
      )}

      {/* Pixel Worlds / Growtopia-style Live Connectivity & Zero-Loss Reconnect Overlay */}
      {((appState === 'playing' || appState === 'paused') && connectionInfo.phase !== 'connected') ||
      (appState === 'hub' &&
        connectionInfo.phase === 'disconnected' &&
        (connectionInfo.reason === 'background_timeout' ||
          connectionInfo.reason === 'server_shutdown' ||
          connectionInfo.reason === 'network_lost')) ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060d18]/78 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Connection status"
        >
          <div className="w-full max-w-sm rounded-xl border-2 border-[#38bdf8]/60 bg-gradient-to-b from-[#10203a] to-[#081326] p-5 text-center shadow-[0_18px_50px_rgba(0,0,0,0.75)]">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#38bdf8]/40 bg-[#0b182e]">
              {connectionInfo.phase === 'reconnecting' ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#38bdf8] border-t-transparent" />
              ) : (
                <span className="font-pixel text-base text-[#fbbf24]">!</span>
              )}
            </div>
            <h2 className="font-pixel text-xs tracking-wider uppercase text-[#e2f1ff]">
              {connectionInfo.phase === 'reconnecting'
                ? `Reconnecting (${connectionInfo.attempt}/${connectionInfo.maxAttempts})`
                : connectionInfo.reason === 'background_timeout'
                  ? 'Session Paused'
                  : 'Connection Lost'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#94b8db]">
              {connectionInfo.message ??
                (connectionInfo.phase === 'reconnecting'
                  ? 'Restoring live connection to Alteria...'
                  : 'Disconnected from live servers.')}
            </p>
            <div className="mt-3 rounded-md border border-[#34d399]/35 bg-[#06281e]/70 px-3 py-1.5 text-[11px] font-medium text-[#6ee7b7]">
              All player progress &amp; world edits are safely saved.
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => socketRef.current?.reconnectNow()}
                className="cursor-pointer rounded-lg border-2 border-[#38bdf8] bg-gradient-to-b from-[#0ea5e9] to-[#0284c7] px-4 py-2 font-pixel text-[10px] tracking-wider uppercase text-white shadow hover:brightness-110 active:translate-y-0.5"
              >
                {connectionInfo.phase === 'reconnecting' ? 'Retry Now' : 'Reconnect'}
              </button>
              {(appState === 'playing' || appState === 'paused') && (
                <button
                  type="button"
                  onClick={() => {
                    cancelWorldPreloadPaintRef.current?.();
                    cancelWorldPreloadPaintRef.current = null;
                    pendingWorldJoinTargetRef.current = null;
                    worldTransitionControllerRef.current?.cancelImmediately();
                    setWorldTransitionActive(false);
                    setWorldExitHubPendingRunId(null);
                    globalOverlayStack.clear();
                    socketRef.current?.leaveWorld();
                    engineRef.current?.setMode('title');
                    setInspectInfo(null);
                    setAppState('hub');
                    socketRef.current?.reconnectNow();
                  }}
                  className="cursor-pointer rounded-lg border border-[#3b6594] bg-[#102542] px-4 py-2 font-pixel text-[10px] tracking-wider uppercase text-[#cde5ff] hover:bg-[#163258]"
                >
                  Return to Hub
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <SystemResponseModal
        notice={systemResponseNotice}
        onDismiss={() => setSystemResponseNotice(null)}
      />

      <LeaderboardModal
        open={leaderboardOpen && appState !== 'auth'}
        currentPlayerId={playerId}
        currentPlayerName={playerName}
        onClose={() => setLeaderboardOpen(false)}
      />

      <TapFeedbackOverlay />
      </main>
  );
}

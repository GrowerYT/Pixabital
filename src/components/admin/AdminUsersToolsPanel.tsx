import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Backpack,
  Check,
  Clock,
  Coins,
  Compass,
  Crown,
  Gem,
  Globe,
  Layers,
  MapPin,
  PackagePlus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Shirt,
  Sparkles,
  Sprout,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { CATALOG, getItemDef, type ItemDefinition } from '../../game/catalog.ts';
import { apiFetch, getStoredAuthToken } from '../../lib/connectionMode.ts';
import type {
  AdminPlayerProfile,
  UserRole,
} from '../../game/network.ts';
import type { WorldEntitiesSnapshot } from '../AdminEntityPanel.tsx';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import {
  drawModularCharacter,
  isWingWearable,
  PLAYER_LOGICAL_H,
  PLAYER_LOGICAL_W,
} from '../../game/playerSpriteHD.ts';
import { WARDROBE_EQUIP_CATEGORIES } from '../../game/rules.ts';
import { subscribeTextureUpdates } from '../../game/textureOverrides.ts';
import {
  isKnightCapeWearable,
  isKnightHelmWearable,
  isWearableAuraItem,
} from '../../game/wearableKnightAuraArt.ts';
import {
  isSciFiArmorBack,
  isSciFiArmorHead,
  isSciFiArmorTorso,
} from '../../game/wearableSciFiArmorArt.ts';
import type { DeviceOrientation } from '../../game/orientation.ts';
import type { AdminActionPayload } from '../AdminPanel.tsx';
import {
  filterAdminUserProfiles,
  getEffectiveCreatedAt,
  partitionUserInventorySlots,
  type AdminUsersRoleFilter,
  type AdminUsersSearchMode,
  type AdminUsersSortOrder,
} from './adminUsersDirectory.ts';
import { resolveAdminInternalLayout } from './adminWorkspaceLayout.ts';
import {
  AdminCenteredOverlayModal,
  AdminDrilldownSheet,
  useViewportMetrics,
} from './AdminOverlayPrimitives.tsx';

export interface AdminUsersToolsPanelProps {
  selfPlayerId?: string;
  selfPlayerName?: string;
  worldName?: string;
  coords?: { tx: number; ty: number };
  entitiesSnapshot?: WorldEntitiesSnapshot | null;
  onRefreshEntities?: () => void;
  onAdminAction?: (opts: AdminActionPayload) => void;
  onWarpWorld?: (worldName: string) => void;
  onTeleportEntity?: (opts: {
    entityKind: 'player' | 'npc';
    entityId: string;
    targetTx?: number;
    targetTy?: number;
    summon?: boolean;
  }) => void;
  onNotify?: (msg: string) => void;
  orientation?: DeviceOrientation;
  embedded?: boolean;
  onBackToMenu?: () => void;
  onClose: () => void;
}

type UsersToolsPrimaryView = 'library' | 'online' | 'profile';
type SelectedProfileSubTab = 'overview' | 'inventory' | 'balances';
type InventoryEditorView = 'backpack' | 'wardrobe' | 'add_item';

const LiveModularUserAvatar: React.FC<{
  equipped?: EquippedWearables;
  shirtColor?: string;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}> = ({ equipped, shirtColor = '#3f8fd9', size = 'md', animated = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [textureRev, setTextureRev] = useState(0);

  useEffect(() => {
    return subscribeTextureUpdates(() => setTextureRev((v) => v + 1));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const safeEquipped: EquippedWearables = equipped ?? {};

    const renderFrame = (nowMs: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      const drawX = Math.round((canvas.width - PLAYER_LOGICAL_W) * 0.5);
      const drawY = Math.round(canvas.height - PLAYER_LOGICAL_H - 6);
      drawModularCharacter(ctx, drawX, drawY, {
        facing: 1,
        vx: 0,
        vy: 0,
        grounded: true,
        punching: false,
        placing: false,
        shirtColor: shirtColor || '#3f8fd9',
        walkPhase: 0,
        nowMs,
        punchProgress: 0,
        equipped: safeEquipped,
      });
    };

    const hasAnimatedGear =
      animated ||
      isWingWearable(safeEquipped.back) ||
      isKnightCapeWearable(safeEquipped.back) ||
      isKnightHelmWearable(safeEquipped.head) ||
      isWearableAuraItem(safeEquipped.aura) ||
      isSciFiArmorBack(safeEquipped.back) ||
      isSciFiArmorHead(safeEquipped.head) ||
      isSciFiArmorTorso(safeEquipped.torso) ||
      Boolean(safeEquipped.hand);

    if (!hasAnimatedGear) {
      renderFrame(performance.now());
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      renderFrame(now);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [equipped, shirtColor, animated, textureRev]);

  const dims =
    size === 'sm'
      ? 'w-11 h-11'
      : size === 'lg'
        ? 'w-20 h-20'
        : 'w-14 h-14';

  return (
    <div
      className={`relative ${dims} shrink-0 rounded-xl bg-gradient-to-b from-slate-900 via-[#0a1628] to-slate-950 border border-cyan-500/30 flex items-center justify-center overflow-hidden shadow-inner`}
    >
      <div className="absolute inset-x-2 bottom-1.5 h-1.5 rounded-full bg-cyan-400/20 blur-[2px]" />
      <canvas
        ref={canvasRef}
        width={68}
        height={64}
        className="w-full h-full object-contain pixelated"
      />
    </div>
  );
};

function formatTimestamp(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return 'Unknown';
  try {
    const d = new Date(ms);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Unknown';
  }
}

function formatRelativeTime(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const AdminUsersToolsPanel: React.FC<AdminUsersToolsPanelProps> = ({
  selfPlayerId,
  worldName = 'NEXUS',
  coords = { tx: 0, ty: 0 },
  entitiesSnapshot = null,
  onRefreshEntities,
  onAdminAction,
  onWarpWorld,
  onTeleportEntity,
  onNotify,
  orientation = 'landscape',
  embedded = false,
  onBackToMenu,
  onClose,
}) => {
  const { width: viewportWidth, height: viewportHeight } = useViewportMetrics();
  const internalLayout = resolveAdminInternalLayout(
    orientation,
    viewportWidth,
    viewportHeight
  );
  const useMasterDetailSplit = internalLayout.useMasterDetailSplit;
  const isPortrait = orientation === 'portrait';

  const [primaryView, setPrimaryView] = useState<UsersToolsPrimaryView>('library');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profiles, setProfiles] = useState<AdminPlayerProfile[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  // Search & Filter states for Registered Profiles Library
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<AdminUsersSearchMode>('username_only');
  const [roleFilter, setRoleFilter] = useState<AdminUsersRoleFilter>('all');
  const [sortOrder, setSortOrder] = useState<AdminUsersSortOrder>('newest_first');

  // Selected User Profile state
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedProfileDetail, setSelectedProfileDetail] = useState<AdminPlayerProfile | null>(null);
  const [loadingProfileDetail, setLoadingProfileDetail] = useState(false);
  const [profileSubTab, setProfileSubTab] = useState<SelectedProfileSubTab>('overview');

  // Inventory Sub-tab state
  const [invEditorView, setInvEditorView] = useState<InventoryEditorView>('backpack');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [grantQty, setGrantQty] = useState<number>(1);
  const [equipOnGrant, setEquipOnGrant] = useState<boolean>(false);

  // Balances & Levels Sub-tab state
  const [valueMode, setValueMode] = useState<'set' | 'add'>('set');
  const [gemsInput, setGemsInput] = useState<string>('');
  const [alterbitsInput, setAlterbitsInput] = useState<string>('');
  const [pixobytesInput, setPixobytesInput] = useState<string>('');
  const [levelInput, setLevelInput] = useState<string>('');
  const [xpInput, setXpInput] = useState<string>('');
  const [cropLevelInput, setCropLevelInput] = useState<string>('');
  const [cropXpInput, setCropXpInput] = useState<string>('');
  const [farmaLevelInput, setFarmaLevelInput] = useState<string>('');
  const [farmaXpInput, setFarmaXpInput] = useState<string>('');

  const syncBalanceInputsFromProfile = useCallback(
    (prof: AdminPlayerProfile, mode: 'set' | 'add') => {
      if (mode === 'set') {
        setGemsInput(String(prof.gems ?? 0));
        setAlterbitsInput(String(prof.alterbits ?? 0));
        setPixobytesInput(String(prof.pixobytes ?? 0));
        setLevelInput(String(prof.level ?? 1));
        setXpInput(String(prof.xp ?? 0));
        setCropLevelInput(String(prof.cropMasteryLevel ?? 1));
        setCropXpInput(String(prof.cropMasteryXp ?? 0));
        setFarmaLevelInput(String(prof.farmablockMasteryLevel ?? 1));
        setFarmaXpInput(String(prof.farmablockMasteryXp ?? 0));
      } else {
        setGemsInput('0');
        setAlterbitsInput('0');
        setPixobytesInput('0');
        setLevelInput('0');
        setXpInput('0');
        setCropLevelInput('0');
        setCropXpInput('0');
        setFarmaLevelInput('0');
        setFarmaXpInput('0');
      }
    },
    []
  );

  const fetchUsersDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    setDirectoryError(null);
    try {
      const token = getStoredAuthToken();
      const res = await apiFetch('/api/admin/users', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json()) as {
        ok?: boolean;
        users?: AdminPlayerProfile[];
        message?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.users)) {
        setDirectoryError(data.message ?? 'Could not load registered user profiles.');
      } else {
        setProfiles(data.users);
      }
    } catch {
      setDirectoryError('Network error while loading registered user profiles.');
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  const fetchSingleUserProfile = useCallback(
    async (targetId: string, syncInputs = false) => {
      if (!targetId) return;
      setLoadingProfileDetail(true);
      try {
        const token = getStoredAuthToken();
        const res = await apiFetch(`/api/admin/player-profile?id=${encodeURIComponent(targetId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = (await res.json()) as {
          ok?: boolean;
          profile?: AdminPlayerProfile;
        };
        if (res.ok && data.ok && data.profile) {
          const fresh = data.profile;
          setSelectedProfileDetail(fresh);
          setProfiles((prev) => {
            const exists = prev.some((p) => p.id === fresh.id);
            if (!exists) return [fresh, ...prev];
            return prev.map((p) => (p.id === fresh.id ? fresh : p));
          });
          if (syncInputs) {
            syncBalanceInputsFromProfile(fresh, valueMode);
          }
        }
      } catch {
        // Ignore transient fetch error
      } finally {
        setLoadingProfileDetail(false);
      }
    },
    [syncBalanceInputsFromProfile, valueMode]
  );

  const onRefreshEntitiesRef = useRef(onRefreshEntities);
  onRefreshEntitiesRef.current = onRefreshEntities;

  useEffect(() => {
    void fetchUsersDirectory();
    onRefreshEntitiesRef.current?.();
  }, [fetchUsersDirectory]);

  // Keep online users & selected profile fresh periodically
  useEffect(() => {
    const timer = window.setInterval(() => {
      void fetchUsersDirectory();
      if (primaryView === 'online') {
        onRefreshEntitiesRef.current?.();
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [fetchUsersDirectory, primaryView]);

  const handleOpenUserProfile = useCallback(
    (profile: AdminPlayerProfile, initialSubTab: SelectedProfileSubTab = 'overview') => {
      setSelectedPlayerId(profile.id);
      setSelectedProfileDetail(profile);
      setProfileSubTab(initialSubTab);
      setProfileModalOpen(true);
      syncBalanceInputsFromProfile(profile, valueMode);
      void fetchSingleUserProfile(profile.id, true);
    },
    [fetchSingleUserProfile, syncBalanceInputsFromProfile, valueMode]
  );

  const scheduleRefreshAfterAdminAction = useCallback(
    (targetId: string) => {
      window.setTimeout(() => {
        void fetchSingleUserProfile(targetId, false);
        void fetchUsersDirectory();
      }, 220);
    },
    [fetchSingleUserProfile, fetchUsersDirectory]
  );

  // Filtered Library Profiles (ordered Newest -> Oldest by default)
  const filteredLibraryProfiles = useMemo(
    () =>
      filterAdminUserProfiles(profiles, {
        query: searchQuery,
        searchMode,
        roleFilter,
        onlineOnly: false,
        sortOrder,
      }),
    [profiles, searchQuery, searchMode, roleFilter, sortOrder]
  );

  // Live Online Profiles
  const onlineProfiles = useMemo(
    () =>
      filterAdminUserProfiles(profiles, {
        onlineOnly: true,
        sortOrder: 'newest_first',
      }),
    [profiles]
  );

  const activeProfile: AdminPlayerProfile | null = useMemo(() => {
    if (selectedProfileDetail && selectedProfileDetail.id === selectedPlayerId) {
      return selectedProfileDetail;
    }
    if (selectedPlayerId) {
      return profiles.find((p) => p.id === selectedPlayerId) ?? null;
    }
    return null;
  }, [selectedProfileDetail, selectedPlayerId, profiles]);

  const partitionedInventory = useMemo(
    () => partitionUserInventorySlots(activeProfile?.inventory),
    [activeProfile?.inventory]
  );

  const matchingCatalogItems = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const all = Object.values(CATALOG).filter((it) => it.id > 0);
    if (!q) return all.slice(0, 60);
    return all
      .filter(
        (it) =>
          it.name.toLowerCase().includes(q) ||
          String(it.id) === q ||
          it.category.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [catalogSearch]);

  const handleSetUserRole = (target: AdminPlayerProfile, nextRole: UserRole) => {
    if (target.role === nextRole) return;
    onAdminAction?.({
      action: 'set_player_role',
      targetPlayerId: target.id,
      targetRole: nextRole,
    });
    onNotify?.(`Updated ${target.name}'s role to ${nextRole.toUpperCase()}`);
    scheduleRefreshAfterAdminAction(target.id);
  };

  const handleDeleteUserSlot = (target: AdminPlayerProfile, slotIndex: number, itemName: string) => {
    onAdminAction?.({
      action: 'delete_inventory_slot',
      targetPlayerId: target.id,
      slotIndex,
    });
    onNotify?.(`Removed ${itemName} from ${target.name}'s inventory`);
    scheduleRefreshAfterAdminAction(target.id);
  };

  const handleClearUserInventory = (
    target: AdminPlayerProfile,
    layer: 'backpack' | 'wardrobe' | 'all'
  ) => {
    onAdminAction?.({
      action: 'clear_inventory',
      targetPlayerId: target.id,
      inventoryLayer: layer,
    });
    onNotify?.(`Cleared ${target.name}'s ${layer} inventory`);
    scheduleRefreshAfterAdminAction(target.id);
  };

  const handleGrantItemToUser = (
    target: AdminPlayerProfile,
    item: ItemDefinition,
    equipAfter = false
  ) => {
    const cleanQty = Math.max(1, Math.min(999, Math.floor(Number(grantQty) || 1)));
    onAdminAction?.({
      action: 'grant_item',
      targetPlayerId: target.id,
      itemId: item.id,
      qty: cleanQty,
      equipAfterGrant: equipAfter,
    });
    onNotify?.(`Granted ${cleanQty}x ${item.name} to ${target.name}`);
    scheduleRefreshAfterAdminAction(target.id);
  };

  const handleApplyBalancesAndLevels = (target: AdminPlayerProfile) => {
    const parseNum = (val: string) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.trunc(n) : undefined;
    };

    onAdminAction?.({
      action: 'modify_player_values',
      targetPlayerId: target.id,
      valueMode,
      gems: parseNum(gemsInput),
      alterbits: parseNum(alterbitsInput),
      pixobytes: parseNum(pixobytesInput),
      level: parseNum(levelInput),
      xp: parseNum(xpInput),
      cropMasteryLevel: parseNum(cropLevelInput),
      cropMasteryXp: parseNum(cropXpInput),
      farmablockMasteryLevel: parseNum(farmaLevelInput),
      farmablockMasteryXp: parseNum(farmaXpInput),
    });
    onNotify?.(
      `Applied ${valueMode === 'set' ? 'Exact Set' : 'Add/Subtract'} values to ${target.name}`
    );
    scheduleRefreshAfterAdminAction(target.id);
  };

  const handleQuickGrantCurrency = (
    target: AdminPlayerProfile,
    field: 'gems' | 'alterbits' | 'pixobytes',
    delta: number
  ) => {
    onAdminAction?.({
      action: 'modify_player_values',
      targetPlayerId: target.id,
      valueMode: 'add',
      [field]: delta,
    });
    onNotify?.(
      `${delta >= 0 ? '+' : ''}${delta} ${field} applied to ${target.name}`
    );
    scheduleRefreshAfterAdminAction(target.id);
  };

  const worldEntities = entitiesSnapshot?.entities ?? [];

  const previewProfile: AdminPlayerProfile | null = useMemo(() => {
    if (activeProfile) return activeProfile;
    if (primaryView === 'online') return onlineProfiles[0] ?? filteredLibraryProfiles[0] ?? null;
    return filteredLibraryProfiles[0] ?? profiles[0] ?? null;
  }, [activeProfile, primaryView, onlineProfiles, filteredLibraryProfiles, profiles]);

  const balancesDirty = useMemo(() => {
    if (!profileModalOpen || !activeProfile || profileSubTab !== 'balances') return false;
    if (valueMode === 'add') {
      return [
        gemsInput,
        alterbitsInput,
        pixobytesInput,
        levelInput,
        xpInput,
        cropLevelInput,
        cropXpInput,
        farmaLevelInput,
        farmaXpInput,
      ].some((v) => Number(v || 0) !== 0);
    }
    return (
      gemsInput !== String(activeProfile.gems ?? 0) ||
      alterbitsInput !== String(activeProfile.alterbits ?? 0) ||
      pixobytesInput !== String(activeProfile.pixobytes ?? 0) ||
      levelInput !== String(activeProfile.level ?? 1) ||
      xpInput !== String(activeProfile.xp ?? 0) ||
      cropLevelInput !== String(activeProfile.cropMasteryLevel ?? 1) ||
      cropXpInput !== String(activeProfile.cropMasteryXp ?? 0) ||
      farmaLevelInput !== String(activeProfile.farmablockMasteryLevel ?? 1) ||
      farmaXpInput !== String(activeProfile.farmablockMasteryXp ?? 0)
    );
  }, [
    profileModalOpen,
    activeProfile,
    profileSubTab,
    valueMode,
    gemsInput,
    alterbitsInput,
    pixobytesInput,
    levelInput,
    xpInput,
    cropLevelInput,
    cropXpInput,
    farmaLevelInput,
    farmaXpInput,
  ]);

  return (
    <div
      data-testid="admin-users-tools-panel"
      className={`flex flex-col h-full min-h-0 bg-slate-950/90 text-slate-100 ${
        embedded ? '' : 'rounded-2xl border border-slate-800 shadow-2xl overflow-hidden'
      }`}
    >
      {/* Top Workspace Header & Mode Switcher */}
      <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-slate-900/95 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {!embedded && onBackToMenu && (
            <button
              type="button"
              onClick={onBackToMenu}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              title="Back"
            >
              <ArrowLeft size={15} />
            </button>
          )}
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
            <Users size={17} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-black tracking-tight text-white truncate">
                Users Tools & Profile Registry
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-bold text-cyan-300">
                {profiles.length} Registered
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {onlineProfiles.length} Online
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Server User Profiles Library (Newest → Oldest), Live Online Connections & Direct Profile Editor
            </p>
          </div>
        </div>

        {/* Mode Tabs: Library | Live Online | Active Profile */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="admin-users-mode-library"
            onClick={() => {
              setPrimaryView('library');
              setProfileModalOpen(false);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              primaryView === 'library' && !profileModalOpen
                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Layers size={13} />
            <span>Profile Library</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] ${
                primaryView === 'library' && !profileModalOpen
                  ? 'bg-slate-950/25 text-slate-950'
                  : 'bg-slate-950/60 text-cyan-300'
              }`}
            >
              {profiles.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="admin-users-mode-online"
            onClick={() => {
              setPrimaryView('online');
              setProfileModalOpen(false);
              onRefreshEntities?.();
              void fetchUsersDirectory();
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              primaryView === 'online' && !profileModalOpen
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                primaryView === 'online' && !profileModalOpen
                  ? 'bg-slate-950'
                  : 'bg-emerald-400 animate-pulse'
              }`}
            />
            <span>Live Online</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] ${
                primaryView === 'online' && !profileModalOpen
                  ? 'bg-slate-950/25 text-slate-950'
                  : 'bg-slate-950/60 text-emerald-300'
              }`}
            >
              {onlineProfiles.length}
            </span>
          </button>

          {activeProfile && (
            <button
              type="button"
              data-testid="admin-users-mode-profile"
              onClick={() => setProfileModalOpen(true)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                profileModalOpen
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'bg-amber-500/15 border border-amber-400/30 text-amber-200 hover:bg-amber-500/25'
              }`}
            >
              <UserCheck size={13} />
              <span className="max-w-[110px] truncate">{activeProfile.name}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="admin-users-refresh-btn"
            onClick={() => {
              void fetchUsersDirectory();
              onRefreshEntities?.();
              if (activeProfile) {
                void fetchSingleUserProfile(activeProfile.id, false);
              }
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Refresh User Profiles & Online State"
          >
            <RefreshCw
              size={14}
              className={loadingDirectory || loadingProfileDetail ? 'animate-spin text-cyan-400' : ''}
            />
          </button>

          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
              title="Close"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Master-Detail Body Container (Master List always mounted behind Centered Profile Modal) */}
      <div
        data-layout-mode={internalLayout.mode}
        className={`flex-1 min-h-0 flex ${
          useMasterDetailSplit ? 'flex-row' : 'flex-col'
        } overflow-hidden`}
      >
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
      {/* ===================================================================== */}
      {/* VIEW 1: REGISTERED USER PROFILES LIBRARY (NEWEST -> OLDEST)           */}
      {/* ===================================================================== */}
      {primaryView !== 'online' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Library Search By Username & Filter Controls */}
          <div className="shrink-0 p-3 bg-slate-900/60 border-b border-slate-800/80 space-y-2">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Search By Username Input */}
              <div className="relative flex-1 min-w-0">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-400 pointer-events-none"
                />
                <input
                  type="text"
                  data-testid="admin-users-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    searchMode === 'username_only'
                      ? 'Search By Username (e.g. Explorer, Admin)...'
                      : 'Search by username, account ID, email, or world...'
                  }
                  className="w-full pl-9 pr-20 py-2 rounded-xl bg-slate-950/90 border border-slate-700/80 focus:border-cyan-400 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Search Mode Toggle: Search By Username vs All Fields */}
              <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800 shrink-0">
                <button
                  type="button"
                  data-testid="admin-users-search-by-username-btn"
                  onClick={() => setSearchMode('username_only')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    searchMode === 'username_only'
                      ? 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Search By Username
                </button>
                <button
                  type="button"
                  data-testid="admin-users-search-all-fields-btn"
                  onClick={() => setSearchMode('all_fields')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    searchMode === 'all_fields'
                      ? 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  All Fields
                </button>
              </div>
            </div>

            {/* Secondary Bar: Role Filter & Sort Order (Default: Newest -> Oldest) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['all', 'admin', 'player'] as const).map((rf) => (
                  <button
                    key={rf}
                    type="button"
                    data-testid={`admin-users-role-filter-${rf}`}
                    onClick={() => setRoleFilter(rf)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                      roleFilter === rf
                        ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40'
                        : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800'
                    }`}
                  >
                    {rf === 'all' ? 'All Roles' : `${rf}s`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                  <Clock size={12} className="text-cyan-400" />
                  Order:
                </span>
                <select
                  data-testid="admin-users-sort-select"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as AdminUsersSortOrder)}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-bold text-cyan-200 focus:outline-none focus:border-cyan-400"
                >
                  <option value="newest_first">Newest → Oldest (Default)</option>
                  <option value="oldest_first">Oldest → Newest</option>
                  <option value="highest_level">Highest Level</option>
                  <option value="most_gems">Most Gems</option>
                </select>
              </div>
            </div>
          </div>

          {/* Library Profile Cards Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3">
            {directoryError ? (
              <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs flex items-center justify-between">
                <span>{directoryError}</span>
                <button
                  type="button"
                  onClick={() => void fetchUsersDirectory()}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-bold"
                >
                  Retry
                </button>
              </div>
            ) : filteredLibraryProfiles.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                {loadingDirectory
                  ? 'Loading registered user profiles...'
                  : 'No user profiles match the current username filter.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {filteredLibraryProfiles.map((prof, idx) => {
                  const isSelf = prof.id === selfPlayerId;
                  const createdMs = getEffectiveCreatedAt(prof);
                  return (
                    <div
                      key={prof.id}
                      data-testid={`admin-user-card-${prof.id}`}
                      onClick={() => handleOpenUserProfile(prof, 'overview')}
                      className="group relative rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-cyan-500/50 p-3 transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        {/* Live Modular Avatar */}
                        <LiveModularUserAvatar
                          equipped={prof.equipped}
                          shirtColor={prof.shirtColor}
                          size="md"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-black text-sm text-white truncate">
                                {prof.name}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-black uppercase">
                                  You
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 shrink-0">
                              #{idx + 1}
                            </span>
                          </div>

                          {/* Role + Online Status Row */}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase flex items-center gap-1 ${
                                prof.role === 'admin'
                                  ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
                                  : 'bg-slate-800 border border-slate-700 text-slate-300'
                              }`}
                            >
                              {prof.role === 'admin' ? <Crown size={10} /> : <Shield size={10} />}
                              {prof.role}
                            </span>

                            {prof.isOnline ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                {prof.currentWorldName ?? 'ONLINE'}
                                {prof.onlineCoords
                                  ? ` (${prof.onlineCoords.tx}, ${prof.onlineCoords.ty})`
                                  : ''}
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-slate-950/60 text-slate-400 text-[10px]">
                                Seen {formatRelativeTime(prof.lastSeenAt)}
                              </span>
                            )}
                          </div>

                          {/* Registration Timestamp & Level */}
                          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                            <span>Joined: {formatTimestamp(createdMs)}</span>
                            <span className="font-bold text-cyan-300">Lv.{prof.level}</span>
                          </div>
                        </div>
                      </div>

                      {/* Balances & Inventory Summary Footer */}
                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2.5">
                          <span className="flex items-center gap-1 text-amber-300 font-bold">
                            <Gem size={11} />
                            {prof.gems.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1 text-cyan-300 font-bold">
                            <Coins size={11} />
                            {prof.alterbits.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1 text-slate-300">
                            <Backpack size={11} />
                            {prof.inventoryCount}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            data-testid={`admin-user-inspect-btn-${prof.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenUserProfile(prof, 'overview');
                            }}
                            className="px-2 py-1 rounded-lg bg-cyan-500/15 group-hover:bg-cyan-500 text-cyan-300 group-hover:text-slate-950 font-bold text-[10px] transition-colors cursor-pointer"
                          >
                            Inspect & Edit
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 2: REAL-TIME ONLINE USERS & LIVE CONNECTIONS                     */}
      {/* ===================================================================== */}
      {primaryView === 'online' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
          {/* Server-Wide Online Connections */}
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
                  Live Connected Online Users ({onlineProfiles.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">
                Active World: <strong className="text-white">{worldName}</strong> ({coords.tx}, {coords.ty})
              </span>
            </div>

            {onlineProfiles.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-950/50 rounded-xl border border-slate-800/60">
                No connected online users found right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {onlineProfiles.map((prof) => {
                  const inSameWorld =
                    prof.currentWorldName &&
                    worldName &&
                    prof.currentWorldName.toUpperCase() === worldName.toUpperCase();
                  return (
                    <div
                      key={prof.id}
                      data-testid={`admin-online-user-card-${prof.id}`}
                      className="rounded-xl bg-slate-950/90 border border-emerald-500/30 p-3 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <LiveModularUserAvatar
                          equipped={prof.equipped}
                          shirtColor={prof.shirtColor}
                          size="md"
                          animated={true}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-sm text-white truncate">
                              {prof.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                prof.role === 'admin'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {prof.role}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold flex items-center gap-1">
                              <Globe size={11} />
                              {prof.currentWorldName ?? 'NEXUS'}
                            </span>
                            {prof.onlineCoords && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-cyan-300 font-mono flex items-center gap-1">
                                <MapPin size={11} />({prof.onlineCoords.tx}, {prof.onlineCoords.ty})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Quick Live Actions */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
                        <button
                          type="button"
                          onClick={() => handleOpenUserProfile(prof, 'overview')}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                        >
                          Open User Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenUserProfile(prof, 'inventory')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 font-bold text-[11px] cursor-pointer"
                        >
                          Edit Inventory
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenUserProfile(prof, 'balances')}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 font-bold text-[11px] cursor-pointer"
                        >
                          Balances
                        </button>

                        {prof.currentWorldName && !inSameWorld && onWarpWorld && (
                          <button
                            type="button"
                            onClick={() => onWarpWorld(prof.currentWorldName!)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold text-[11px] cursor-pointer"
                          >
                            Warp to {prof.currentWorldName}
                          </button>
                        )}

                        {inSameWorld &&
                          prof.onlineCoords &&
                          prof.id !== selfPlayerId &&
                          onTeleportEntity && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onTeleportEntity({
                                    entityKind: 'player',
                                    entityId: selfPlayerId ?? '',
                                    targetTx: prof.onlineCoords!.tx,
                                    targetTy: prof.onlineCoords!.ty,
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 font-bold text-[11px] cursor-pointer"
                              >
                                Goto
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onTeleportEntity({
                                    entityKind: 'player',
                                    entityId: prof.id,
                                    summon: true,
                                  })
                                }
                                className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-[11px] cursor-pointer"
                              >
                                Summon Here
                              </button>
                            </>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Current World Entities Snapshot (Players & NPCs in active world) */}
          {worldEntities.length > 0 && (
            <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Compass size={13} className="text-cyan-400" />
                  Entities in Current World ({worldName})
                </h4>
                <span className="text-[11px] text-slate-500">{worldEntities.length} active</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {worldEntities.map((ent) => (
                  <div
                    key={`${ent.kind}-${ent.entityId}`}
                    className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {ent.name}{' '}
                        <span className="text-[10px] uppercase text-slate-400">({ent.kind})</span>
                      </div>
                      <div className="text-[11px] font-mono text-cyan-300">
                        Tile ({ent.tx}, {ent.ty})
                      </div>
                    </div>
                    {onTeleportEntity && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onTeleportEntity({
                              entityKind: ent.kind,
                              entityId: ent.entityId,
                              summon: true,
                            })
                          }
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 cursor-pointer"
                        >
                          Summon
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Landscape Persistent Selected User Preview & Quick Actions Rail */}
      {useMasterDetailSplit && (
        <aside
          data-testid="admin-users-detail-rail"
          className="w-[292px] shrink-0 bg-[#0b172e] border-l border-[#25446b] p-3 flex flex-col gap-3 overflow-y-auto"
        >
          {previewProfile ? (
            <>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col items-center text-center gap-2">
                <LiveModularUserAvatar
                  equipped={previewProfile.equipped}
                  shirtColor={previewProfile.shirtColor}
                  size="lg"
                  animated={true}
                />
                <div className="min-w-0 w-full">
                  <div className="font-black text-sm text-white truncate">
                    {previewProfile.name}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 mt-1 flex-wrap">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                        previewProfile.role === 'admin'
                          ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
                          : 'bg-slate-800 border border-slate-700 text-slate-300'
                      }`}
                    >
                      {previewProfile.role === 'admin' ? <Crown size={10} /> : <Shield size={10} />}
                      {previewProfile.role}
                    </span>
                    {previewProfile.isOnline ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                        {previewProfile.currentWorldName ?? 'ONLINE'}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 text-[10px]">
                        Offline
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                  <div className="text-[9px] uppercase text-slate-400 font-bold">Level</div>
                  <div className="font-bold text-cyan-300 font-mono tabular-nums">
                    Lv.{previewProfile.level}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                  <div className="text-[9px] uppercase text-slate-400 font-bold">Gems</div>
                  <div className="font-bold text-amber-300 font-mono tabular-nums">
                    {previewProfile.gems.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                  <div className="text-[9px] uppercase text-slate-400 font-bold">DigiBits</div>
                  <div className="font-bold text-sky-300 font-mono tabular-nums">
                    {previewProfile.alterbits.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                  <div className="text-[9px] uppercase text-slate-400 font-bold">Items</div>
                  <div className="font-bold text-slate-200 font-mono tabular-nums">
                    {previewProfile.inventoryCount} slots
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => handleOpenUserProfile(previewProfile, 'overview')}
                  className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  Open Full Editor
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenUserProfile(previewProfile, 'inventory')}
                    className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 font-bold text-[11px] cursor-pointer"
                  >
                    Inventory
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenUserProfile(previewProfile, 'balances')}
                    className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 font-bold text-[11px] cursor-pointer"
                  >
                    Balances
                  </button>
                </div>
                {previewProfile.isOnline &&
                  previewProfile.currentWorldName &&
                  onWarpWorld && (
                    <button
                      type="button"
                      onClick={() => onWarpWorld(previewProfile.currentWorldName!)}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold text-[11px] cursor-pointer"
                    >
                      Warp to {previewProfile.currentWorldName}
                    </button>
                  )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-xs text-slate-400 gap-2">
              <Users size={24} className="text-slate-600" />
              <span>Select a user profile to inspect stats, inventory, and balances.</span>
            </div>
          )}
        </aside>
      )}
      </div>

      {/* ===================================================================== */}
      {/* PORTALED CENTERED MODAL: USER PROFILE & INVENTORY EDITOR              */}
      {/* ===================================================================== */}
      <AdminCenteredOverlayModal
        open={Boolean(profileModalOpen && activeProfile)}
        orientation={orientation}
        size="wide"
        dirty={balancesDirty}
        title={activeProfile ? activeProfile.name : 'User Profile'}
        subtitle={
          activeProfile
            ? `ID: ${activeProfile.id} · ${
                activeProfile.isOnline
                  ? `ONLINE in ${activeProfile.currentWorldName ?? 'NEXUS'}`
                  : `Offline · Seen ${formatRelativeTime(activeProfile.lastSeenAt)}`
              }`
            : undefined
        }
        backLabel="Library"
        backTestId="admin-user-back-to-library-btn"
        onBack={() => setProfileModalOpen(false)}
        onClose={() => setProfileModalOpen(false)}
        testId="admin-user-profile-modal"
      >
        {activeProfile && (
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950/95">
              {/* Profile Hero Banner with Live Modular Avatar & Role Assignment */}
              <div className="shrink-0 p-3 sm:p-4 bg-gradient-to-r from-slate-900 via-[#0d1b32] to-slate-900 border-b border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Live Animated Modular Avatar */}
                  <LiveModularUserAvatar
                    equipped={activeProfile.equipped}
                    shirtColor={activeProfile.shirtColor}
                    size="lg"
                    animated={true}
                  />

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        data-testid="admin-user-profile-name"
                        className="text-base sm:text-lg font-black text-white truncate"
                      >
                        {activeProfile.name}
                      </h3>
                      <span
                        data-testid="admin-user-profile-role-badge"
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase flex items-center gap-1 ${
                          activeProfile.role === 'admin'
                            ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                            : 'bg-slate-800 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {activeProfile.role === 'admin' ? <Crown size={11} /> : <Shield size={11} />}
                        {activeProfile.role}
                      </span>

                      {activeProfile.isOnline ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          ONLINE in {activeProfile.currentWorldName ?? 'NEXUS'}
                          {activeProfile.onlineCoords
                            ? ` (${activeProfile.onlineCoords.tx}, ${activeProfile.onlineCoords.ty})`
                            : ''}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 text-[10px]">
                          Offline • Last seen {formatRelativeTime(activeProfile.lastSeenAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                      <span className="font-mono text-slate-300">ID: {activeProfile.id}</span>
                      {activeProfile.email && <span>Email: {activeProfile.email}</span>}
                      <span>Registered: {formatTimestamp(getEffectiveCreatedAt(activeProfile))}</span>
                    </div>

                    {/* Quick Balance Pills */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-950/80 border border-slate-800 text-cyan-300 font-bold">
                        Lv.{activeProfile.level} ({activeProfile.xp.toLocaleString()} XP)
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-950/80 border border-slate-800 text-amber-300 font-bold flex items-center gap-1">
                        <Gem size={12} />
                        {activeProfile.gems.toLocaleString()} Gems
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-950/80 border border-slate-800 text-sky-300 font-bold flex items-center gap-1">
                        <Coins size={12} />
                        {activeProfile.alterbits.toLocaleString()} DigiBits
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-950/80 border border-slate-800 text-fuchsia-300 font-bold flex items-center gap-1">
                        <Sparkles size={12} />
                        {(activeProfile.pixobytes ?? 0).toLocaleString()} Pixobytes
                      </span>
                    </div>
                  </div>
                </div>

                {/* Role Assignment Controls */}
                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-1.5 shrink-0 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <ShieldAlert size={11} className="text-amber-400" />
                    Role Assignment
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="admin-user-set-role-player"
                      disabled={
                        activeProfile.role === 'player' || activeProfile.id === selfPlayerId
                      }
                      onClick={() => handleSetUserRole(activeProfile, 'player')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        activeProfile.role === 'player'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      <Shield size={12} />
                      Player
                    </button>
                    <button
                      type="button"
                      data-testid="admin-user-set-role-admin"
                      disabled={activeProfile.role === 'admin'}
                      onClick={() => handleSetUserRole(activeProfile, 'admin')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        activeProfile.role === 'admin'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      <Crown size={12} />
                      Admin
                    </button>
                  </div>
                </div>
              </div>

              {/* Sub-Panel Navigation Bar */}
              <div className="shrink-0 px-3 sm:px-4 py-2 bg-slate-900/80 border-b border-slate-800 flex items-center gap-2 overflow-x-auto">
                <button
                  type="button"
                  data-testid="admin-user-subtab-overview"
                  onClick={() => setProfileSubTab('overview')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    profileSubTab === 'overview'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <UserCheck size={13} />
                  Overview & Worn Gear
                </button>
                <button
                  type="button"
                  data-testid="admin-user-subtab-inventory"
                  onClick={() => setProfileSubTab('inventory')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    profileSubTab === 'inventory'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Backpack size={13} />
                  Inventory & Wardrobe Editor (
                  {partitionedInventory.backpackSlots.length +
                    partitionedInventory.wardrobeSlots.length}
                  )
                </button>
                <button
                  type="button"
                  data-testid="admin-user-subtab-balances"
                  onClick={() => {
                    syncBalanceInputsFromProfile(activeProfile, valueMode);
                    setProfileSubTab('balances');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    profileSubTab === 'balances'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Coins size={13} />
                  Balances & Levels Editor
                </button>
              </div>

              {/* SUB-PANEL 1: OVERVIEW, WORN GEAR & TELEPORT/WORLD ACTIONS */}
              {profileSubTab === 'overview' && (
                <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {/* Account & World Presence Card */}
                    <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-3">
                      <h4 className="text-xs font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <Globe size={13} />
                        Account & World Presence
                      </h4>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80">
                          <div className="text-[10px] text-slate-400">Personal Owned World</div>
                          <div className="font-bold text-white mt-0.5 flex items-center justify-between">
                            <span>{activeProfile.ownedWorldName ?? 'None claimed'}</span>
                            {activeProfile.ownedWorldName && onWarpWorld && (
                              <button
                                type="button"
                                onClick={() => onWarpWorld(activeProfile.ownedWorldName!)}
                                className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[10px] font-bold cursor-pointer"
                              >
                                Warp
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80">
                          <div className="text-[10px] text-slate-400">Live Online Session</div>
                          <div className="font-bold text-white mt-0.5 flex items-center justify-between">
                            <span>
                              {activeProfile.isOnline
                                ? `${activeProfile.currentWorldName ?? 'NEXUS'}`
                                : 'Offline'}
                            </span>
                            {activeProfile.isOnline &&
                              activeProfile.currentWorldName &&
                              onWarpWorld && (
                                <button
                                  type="button"
                                  onClick={() => onWarpWorld(activeProfile.currentWorldName!)}
                                  className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold cursor-pointer"
                                >
                                  Join
                                </button>
                              )}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80">
                          <div className="text-[10px] text-slate-400">Crop Mastery</div>
                          <div className="font-bold text-emerald-300 mt-0.5">
                            Lv.{activeProfile.cropMasteryLevel} ({activeProfile.cropMasteryXp} XP)
                          </div>
                        </div>

                        <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80">
                          <div className="text-[10px] text-slate-400">Farmablock Mastery</div>
                          <div className="font-bold text-amber-300 mt-0.5">
                            Lv.{activeProfile.farmablockMasteryLevel} (
                            {activeProfile.farmablockMasteryXp} XP)
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Equipped Wardrobe & Hand Item Loadout Card */}
                    <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                          <Shirt size={13} />
                          Worn Wardrobe & Hand Tool Loadout
                        </h4>
                        <button
                          type="button"
                          onClick={() => setProfileSubTab('inventory')}
                          className="text-[11px] font-bold text-cyan-300 hover:underline cursor-pointer"
                        >
                          Manage Gear →
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {WARDROBE_EQUIP_CATEGORIES.map((cat) => {
                          const itemId = activeProfile.equipped?.[cat.key];
                          const def = itemId ? getItemDef(itemId) : null;
                          return (
                            <div
                              key={cat.key}
                              className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center gap-2 min-w-0"
                            >
                              {def && itemId ? (
                                <img
                                  src={getItemIconUrl(itemId)}
                                  alt={def.name}
                                  className="w-7 h-7 pixelated shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded bg-slate-900 border border-slate-800 flex items-center justify-center text-[9px] text-slate-600 font-bold shrink-0">
                                  —
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-[9px] uppercase font-bold text-slate-400">
                                  {cat.label}
                                </div>
                                <div className="text-[11px] font-bold text-slate-200 truncate">
                                  {def ? def.name : 'Empty'}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Player Lifetime Activity Stats */}
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <Award size={13} className="text-cyan-400" />
                      Player Lifetime Activity & Telemetry
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Blocks Broken</div>
                        <div className="font-black text-white text-sm">
                          {(activeProfile.stats?.blocksBroken ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Blocks Placed</div>
                        <div className="font-black text-white text-sm">
                          {(activeProfile.stats?.blocksPlaced ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Trees Harvested</div>
                        <div className="font-black text-emerald-300 text-sm">
                          {(activeProfile.stats?.treesHarvested ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Fish Caught</div>
                        <div className="font-black text-cyan-300 text-sm">
                          {(activeProfile.stats?.fishCaught ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Seeds Planted</div>
                        <div className="font-black text-lime-300 text-sm">
                          {(activeProfile.stats?.seedsPlanted ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Gems Collected</div>
                        <div className="font-black text-amber-300 text-sm">
                          {(activeProfile.stats?.gemsCollected ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Worlds Visited</div>
                        <div className="font-black text-indigo-300 text-sm">
                          {(activeProfile.stats?.worldsVisited ?? 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800">
                        <div className="text-[10px] text-slate-400">Achievements</div>
                        <div className="font-black text-amber-200 text-sm">
                          {activeProfile.claimedAchievementsCount} /{' '}
                          {activeProfile.totalAchievementsCount}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SUB-PANEL 2: DIRECT INVENTORY & WARDROBE INSPECTOR + EDITOR */}
              {profileSubTab === 'inventory' && (
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                  {/* Compartment Switcher + Bulk Clear Controls */}
                  <div className="shrink-0 p-3 bg-slate-900/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="admin-user-inv-tab-backpack"
                        onClick={() => setInvEditorView('backpack')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          invEditorView === 'backpack'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <Backpack size={13} />
                        Backpack ({partitionedInventory.backpackSlots.length})
                      </button>
                      <button
                        type="button"
                        data-testid="admin-user-inv-tab-wardrobe"
                        onClick={() => setInvEditorView('wardrobe')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          invEditorView === 'wardrobe'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <Shirt size={13} />
                        Wardrobe ({partitionedInventory.wardrobeSlots.length})
                      </button>
                      <button
                        type="button"
                        data-testid="admin-user-inv-tab-add"
                        onClick={() => setInvEditorView('add_item')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                          invEditorView === 'add_item'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/25'
                        }`}
                      >
                        <PackagePlus size={13} />
                        + Add / Grant Item
                      </button>
                    </div>

                    {/* Clear Compartment Actions */}
                    <div className="flex items-center gap-1.5">
                      {invEditorView === 'backpack' &&
                        partitionedInventory.backpackSlots.length > 0 && (
                          <button
                            type="button"
                            data-testid="admin-user-clear-backpack-btn"
                            onClick={() => handleClearUserInventory(activeProfile, 'backpack')}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={12} />
                            Clear User Backpack
                          </button>
                        )}
                      {invEditorView === 'wardrobe' &&
                        partitionedInventory.wardrobeSlots.length > 0 && (
                          <button
                            type="button"
                            data-testid="admin-user-clear-wardrobe-btn"
                            onClick={() => handleClearUserInventory(activeProfile, 'wardrobe')}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={12} />
                            Clear User Wardrobe
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Inventory Grid (always mounted in Portrait when Add-Item sheet opens) */}
                  <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-y-auto p-3">
                      {(!isPortrait && invEditorView === 'add_item') ? (
                        /* LANDSCAPE ADD / GRANT ITEM FROM CATALOG TO SELECTED USER */
                        <div className="space-y-3">
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                            <div className="relative flex-1">
                              <Search
                                size={14}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                              />
                              <input
                                type="text"
                                data-testid="admin-user-grant-search-input"
                                value={catalogSearch}
                                onChange={(e) => setCatalogSearch(e.target.value)}
                                placeholder={`Search item catalog to grant to ${activeProfile.name}...`}
                                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                                Qty:
                                <input
                                  type="number"
                                  data-testid="admin-user-grant-qty-input"
                                  min={1}
                                  max={999}
                                  value={grantQty}
                                  onChange={(e) =>
                                    setGrantQty(
                                      Math.max(1, Math.min(999, Number(e.target.value) || 1))
                                    )
                                  }
                                  className="w-16 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-cyan-300 text-center"
                                />
                              </label>
                              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={equipOnGrant}
                                  onChange={(e) => setEquipOnGrant(e.target.checked)}
                                  className="rounded accent-cyan-400"
                                />
                                Auto-Equip Wearables
                              </label>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {matchingCatalogItems.map((item) => (
                              <div
                                key={item.id}
                                className="rounded-xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 p-2.5 flex flex-col justify-between gap-2"
                              >
                                <div className="flex items-center gap-2">
                                  <img
                                    src={getItemIconUrl(item.id)}
                                    alt={item.name}
                                    className="w-8 h-8 pixelated shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white truncate">
                                      {item.name}
                                    </div>
                                    <div className="text-[10px] text-slate-400 capitalize">
                                      #{item.id} • {item.category}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  data-testid={`admin-user-grant-item-${item.id}`}
                                  onClick={() =>
                                    handleGrantItemToUser(
                                      activeProfile,
                                      item,
                                      equipOnGrant && item.category === 'wearable'
                                    )
                                  }
                                  className="w-full py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 font-bold text-[11px] transition-colors cursor-pointer"
                                >
                                  + Grant x{grantQty}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        (() => {
                          const effectiveTab =
                            invEditorView === 'wardrobe' ? 'wardrobe' : 'backpack';
                          const slots =
                            effectiveTab === 'backpack'
                              ? partitionedInventory.backpackSlots
                              : partitionedInventory.wardrobeSlots;
                          if (slots.length === 0) {
                            return (
                              <div className="p-8 text-center text-slate-400 text-xs space-y-3">
                                <p>
                                  {activeProfile.name}&apos;s {effectiveTab} currently has no
                                  items.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => setInvEditorView('add_item')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                                >
                                  + Grant Items to {activeProfile.name}
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div
                              className={`grid gap-2.5 ${
                                isPortrait
                                  ? 'grid-cols-2'
                                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
                              }`}
                            >
                              {slots.map(({ slot, slotIndex }) => {
                                const def = getItemDef(slot.itemId);
                                const itemName = def?.name ?? `Item #${slot.itemId}`;
                                const isEquipped =
                                  def?.wearableSlot &&
                                  activeProfile.equipped?.[def.wearableSlot] === slot.itemId;
                                return (
                                  <div
                                    key={`${slotIndex}-${slot.itemId}`}
                                    data-testid={`admin-user-inv-slot-${slotIndex}`}
                                    className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 flex flex-col justify-between gap-2"
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <div className="relative w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                                        <img
                                          src={getItemIconUrl(slot.itemId)}
                                          alt={itemName}
                                          className="w-7 h-7 pixelated"
                                        />
                                        <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded bg-slate-900 border border-slate-700 text-[10px] font-black text-cyan-300">
                                          x{slot.qty}
                                        </span>
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-white truncate">
                                          {itemName}
                                        </div>
                                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                          <span>ID #{slot.itemId}</span>
                                          {isEquipped && (
                                            <span className="px-1 rounded bg-amber-500/20 text-amber-300 font-bold">
                                              WORN
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-800/80">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          def && handleGrantItemToUser(activeProfile, def, false)
                                        }
                                        className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[10px] font-bold cursor-pointer"
                                        title="Grant more of this item"
                                      >
                                        +{grantQty} More
                                      </button>
                                      <button
                                        type="button"
                                        data-testid={`admin-user-delete-slot-${slotIndex}`}
                                        onClick={() =>
                                          handleDeleteUserSlot(activeProfile, slotIndex, itemName)
                                        }
                                        className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                        title="Remove this item slot from user inventory"
                                      >
                                        <Trash2 size={11} />
                                        Remove
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()
                      )}
                    </div>

                    {/* Portrait Drill-Down Sheet for Adding / Granting Items */}
                    {isPortrait && (
                      <AdminDrilldownSheet
                        open={invEditorView === 'add_item'}
                        title={`Grant Item to ${activeProfile.name}`}
                        subtitle="Search catalog and tap to grant directly"
                        maxHeightClass="max-h-[88%]"
                        testId="admin-user-grant-sheet"
                        onClose={() => setInvEditorView('backpack')}
                      >
                        <div className="p-3 space-y-3">
                          <div className="flex flex-col gap-2 bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                            <div className="relative">
                              <Search
                                size={14}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                              />
                              <input
                                type="text"
                                data-testid="admin-user-grant-search-input"
                                value={catalogSearch}
                                onChange={(e) => setCatalogSearch(e.target.value)}
                                placeholder={`Search catalog for ${activeProfile.name}...`}
                                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                                Qty:
                                <input
                                  type="number"
                                  data-testid="admin-user-grant-qty-input"
                                  min={1}
                                  max={999}
                                  value={grantQty}
                                  onChange={(e) =>
                                    setGrantQty(
                                      Math.max(1, Math.min(999, Number(e.target.value) || 1))
                                    )
                                  }
                                  className="w-16 min-h-[36px] px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-cyan-300 text-center"
                                />
                              </label>
                              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={equipOnGrant}
                                  onChange={(e) => setEquipOnGrant(e.target.checked)}
                                  className="rounded accent-cyan-400"
                                />
                                Auto-Equip
                              </label>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {matchingCatalogItems.map((item) => (
                              <div
                                key={item.id}
                                className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 flex flex-col justify-between gap-2"
                              >
                                <div className="flex items-center gap-2">
                                  <img
                                    src={getItemIconUrl(item.id)}
                                    alt={item.name}
                                    className="w-7 h-7 pixelated shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white truncate">
                                      {item.name}
                                    </div>
                                    <div className="text-[10px] text-slate-400 capitalize">
                                      #{item.id}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  data-testid={`admin-user-grant-item-${item.id}`}
                                  onClick={() =>
                                    handleGrantItemToUser(
                                      activeProfile,
                                      item,
                                      equipOnGrant && item.category === 'wearable'
                                    )
                                  }
                                  className="w-full min-h-[36px] py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 font-bold text-[11px] transition-colors cursor-pointer"
                                >
                                  + Grant x{grantQty}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </AdminDrilldownSheet>
                    )}
                  </div>
                </div>
              )}

              {/* SUB-PANEL 3: BALANCES & PROGRESSION EDITOR */}
              {profileSubTab === 'balances' && (
                <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
                  {/* Value Mode Header & Quick Currency Grants */}
                  <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Coins size={14} />
                        Direct Balances & Progression Editor for {activeProfile.name}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Modify Gems, DigiBits, Pixobytes, Player Level/XP, and Mastery Levels with real-time server sync.
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
                      <button
                        type="button"
                        data-testid="admin-user-valmode-set"
                        onClick={() => {
                          setValueMode('set');
                          syncBalanceInputsFromProfile(activeProfile, 'set');
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          valueMode === 'set'
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Exact Set (=)
                      </button>
                      <button
                        type="button"
                        data-testid="admin-user-valmode-add"
                        onClick={() => {
                          setValueMode('add');
                          syncBalanceInputsFromProfile(activeProfile, 'add');
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          valueMode === 'add'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Add / Subtract (+/-)
                      </button>
                    </div>
                  </div>

                  {/* Quick 1-Tap Currency Presets */}
                  <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400 mr-1">
                      Quick Balance Actions:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickGrantCurrency(activeProfile, 'gems', 500)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-300 text-xs font-bold cursor-pointer"
                    >
                      +500 Gems
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickGrantCurrency(activeProfile, 'gems', 5000)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-300 text-xs font-bold cursor-pointer"
                    >
                      +5,000 Gems
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickGrantCurrency(activeProfile, 'alterbits', 250)}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-cyan-300 text-xs font-bold cursor-pointer"
                    >
                      +250 DigiBits
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickGrantCurrency(activeProfile, 'pixobytes', 50)}
                      className="px-2.5 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/30 text-fuchsia-300 text-xs font-bold cursor-pointer"
                    >
                      +50 Pixobytes
                    </button>
                  </div>

                  {/* Main Currencies & Levels Form */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Currencies Column */}
                    <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                        <Gem size={13} />
                        Currencies ({valueMode === 'set' ? 'Set Exact' : 'Delta +/-'})
                      </h5>
                      <label className="block space-y-1 text-xs">
                        <span className="text-slate-400 flex justify-between">
                          <span>Gems</span>
                          <span className="text-amber-300 font-bold">
                            Current: {activeProfile.gems.toLocaleString()}
                          </span>
                        </span>
                        <input
                          type="number"
                          data-testid="admin-user-edit-gems-input"
                          value={gemsInput}
                          onChange={(e) => setGemsInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold focus:outline-none focus:border-amber-400"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-slate-400 flex justify-between">
                          <span>DigiBits (Alterbits)</span>
                          <span className="text-cyan-300 font-bold">
                            Current: {activeProfile.alterbits.toLocaleString()}
                          </span>
                        </span>
                        <input
                          type="number"
                          data-testid="admin-user-edit-alterbits-input"
                          value={alterbitsInput}
                          onChange={(e) => setAlterbitsInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold focus:outline-none focus:border-cyan-400"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-slate-400 flex justify-between">
                          <span>Pixobytes</span>
                          <span className="text-fuchsia-300 font-bold">
                            Current: {(activeProfile.pixobytes ?? 0).toLocaleString()}
                          </span>
                        </span>
                        <input
                          type="number"
                          data-testid="admin-user-edit-pixobytes-input"
                          value={pixobytesInput}
                          onChange={(e) => setPixobytesInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold focus:outline-none focus:border-fuchsia-400"
                        />
                      </label>
                    </div>

                    {/* Main Player Level & XP Column */}
                    <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                        <Sparkles size={13} />
                        Main Level & XP
                      </h5>
                      <label className="block space-y-1 text-xs">
                        <span className="text-slate-400 flex justify-between">
                          <span>Player Level</span>
                          <span className="text-cyan-300 font-bold">
                            Current: Lv.{activeProfile.level}
                          </span>
                        </span>
                        <input
                          type="number"
                          data-testid="admin-user-edit-level-input"
                          value={levelInput}
                          onChange={(e) => setLevelInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold focus:outline-none focus:border-cyan-400"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-slate-400 flex justify-between">
                          <span>Player XP</span>
                          <span className="text-cyan-300 font-bold">
                            Current: {activeProfile.xp.toLocaleString()}
                          </span>
                        </span>
                        <input
                          type="number"
                          data-testid="admin-user-edit-xp-input"
                          value={xpInput}
                          onChange={(e) => setXpInput(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold focus:outline-none focus:border-cyan-400"
                        />
                      </label>
                    </div>

                    {/* Crop & Farmablock Mastery Column */}
                    <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2.5">
                      <h5 className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                        <Sprout size={13} />
                        Crop & Farmablock Mastery
                      </h5>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block space-y-1 text-xs">
                          <span className="text-slate-400">Crop Lv ({activeProfile.cropMasteryLevel})</span>
                          <input
                            type="number"
                            value={cropLevelInput}
                            onChange={(e) => setCropLevelInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                          />
                        </label>
                        <label className="block space-y-1 text-xs">
                          <span className="text-slate-400">Crop XP ({activeProfile.cropMasteryXp})</span>
                          <input
                            type="number"
                            value={cropXpInput}
                            onChange={(e) => setCropXpInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                          />
                        </label>
                        <label className="block space-y-1 text-xs">
                          <span className="text-slate-400">
                            Farma Lv ({activeProfile.farmablockMasteryLevel})
                          </span>
                          <input
                            type="number"
                            value={farmaLevelInput}
                            onChange={(e) => setFarmaLevelInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                          />
                        </label>
                        <label className="block space-y-1 text-xs">
                          <span className="text-slate-400">
                            Farma XP ({activeProfile.farmablockMasteryXp})
                          </span>
                          <input
                            type="number"
                            value={farmaXpInput}
                            onChange={(e) => setFarmaXpInput(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      data-testid="admin-user-apply-balances-btn"
                      onClick={() => handleApplyBalancesAndLevels(activeProfile)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer"
                    >
                      <Check size={15} />
                      Apply {valueMode === 'set' ? 'Exact Values' : 'Delta Adjustments'} to{' '}
                      {activeProfile.name}
                    </button>
                  </div>
                </div>
              )}
          </div>
        )}
      </AdminCenteredOverlayModal>
    </div>
  );
};

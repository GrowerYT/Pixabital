import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { WorldSummary, AdminPlayerProfile } from '../game/network.ts';
import type { DeviceOrientation } from '../game/orientation.ts';
import { isOpeningFrameTickLocked, openingFrameTick } from '../game/openingFrameTick.ts';
import {
  Globe,
  User,
  Zap,
  RefreshCw,
  Search,
  Lock,
  Unlock,
  Layers,
  Sparkles,
  Trophy,
  Coins,
  ArrowLeft,
  X,
  Compass,
  Calendar,
  Clock,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  Wand2,
  Sprout,
} from 'lucide-react';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { resolveAdminInternalLayout } from './admin/adminWorkspaceLayout.ts';
import {
  AdminCenteredOverlayModal,
  useViewportMetrics,
} from './admin/AdminOverlayPrimitives.tsx';

export interface AdminWorldsBrowserProps {
  worlds?: WorldSummary[];
  worldName?: string;
  adminWorldEdit?: boolean;
  onToggleAdminWorldEdit?: () => void;
  onRebuildNexus?: () => void;
  onGrowAllPlants?: () => void;
  onRefreshWorlds?: () => void;
  onWarpWorld?: (worldName: string) => void;
  onBackToMenu?: () => void;
  onSwitchToCatalog?: () => void;
  orientation?: DeviceOrientation;
  embedded?: boolean;
  onClose?: () => void;
}

const EPHEMERAL_TEST_WORLD_RE =
  /^(FARM|LOCK|VOWNER|ATMUSER|XPW|CT|MGEN|CAP|REALM1|DRS|DRP|CRAFT|BFGTEST|WLD|TEST|GEMTEST|ATMWORLD|VAULT|PLAT|CROP|WS)_[A-Z0-9]{4,12}$/;

function isRealDisplayWorld(w: WorldSummary): boolean {
  const name = String(w?.name ?? '').trim().toUpperCase();
  if (!name) return false;
  return !EPHEMERAL_TEST_WORLD_RE.test(name);
}

function formatRelativeTime(ts?: number): string {
  if (!ts) return 'Never';
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60_000) return 'Just now';
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)}h ago`;
  const days = Math.floor(diff / 86400_000);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatExactDate(ts?: number | null): string {
  if (!ts) return 'N/A';
  return new Date(ts).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const EMPTY_WORLDS: WorldSummary[] = [];

export const AdminWorldsBrowser: React.FC<AdminWorldsBrowserProps> = ({
  worlds = EMPTY_WORLDS,
  worldName,
  adminWorldEdit = false,
  onToggleAdminWorldEdit,
  onRebuildNexus,
  onGrowAllPlants,
  onRefreshWorlds,
  onWarpWorld,
  onBackToMenu,
  orientation = 'landscape',
  embedded = false,
  onClose,
}) => {
  const isPortrait = orientation === 'portrait';
  const { width: viewportWidth, height: viewportHeight } = useViewportMetrics();
  const internalLayout = resolveAdminInternalLayout(
    orientation,
    viewportWidth,
    viewportHeight
  );
  const useMasterDetailSplit = internalLayout.useMasterDetailSplit;
  const [localWorlds, setLocalWorlds] = useState<WorldSummary[]>(worlds);
  const [loadingWorlds, setLoadingWorlds] = useState(false);
  const initialFetchDoneRef = useRef(false);
  const onRefreshWorldsRef = useRef(onRefreshWorlds);
  onRefreshWorldsRef.current = onRefreshWorlds;
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'owned' | 'system' | 'personal'>('all');
  // Master-Detail focus world in Landscape + Centered World Details modal target
  const [previewWorldName, setPreviewWorldName] = useState<string | null>(null);
  const [expandedWorldName, setExpandedWorldName] = useState<string | null>(null);

  // Step 3: Player View state
  const [inspectingPlayerTarget, setInspectingPlayerTarget] = useState<{
    id?: string | null;
    name?: string | null;
  } | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<AdminPlayerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    window.setTimeout(() => {
      setActionNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const fetchWorldsFromServer = async () => {
    setLoadingWorlds(true);
    try {
      let token = '';
      try {
        token = localStorage.getItem('blockgrove_auth_token') || '';
      } catch {
        token = '';
      }
      const res = await fetch('/api/worlds', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.worlds)) {
          setLocalWorlds(data.worlds);
        }
      }
      onRefreshWorldsRef.current?.();
    } catch (err) {
      console.error('Failed to fetch worlds list:', err);
    } finally {
      setLoadingWorlds(false);
    }
  };

  useEffect(() => {
    if (worlds.length > 0) {
      setLocalWorlds(worlds);
    } else if (!initialFetchDoneRef.current) {
      initialFetchDoneRef.current = true;
      void fetchWorldsFromServer();
    }
  }, [worlds]);

  // Load detailed owner profile when a player is selected
  const handleInspectOwner = async (targetId?: string | null, targetName?: string | null) => {
    if (isOpeningFrameTickLocked()) return;
    if (!targetId && !targetName) return;
    openingFrameTick();
    setInspectingPlayerTarget({ id: targetId, name: targetName });
    setLoadingProfile(true);
    setProfileError(null);
    setOwnerProfile(null);

    try {
      let token = '';
      try {
        token = localStorage.getItem('blockgrove_auth_token') || '';
      } catch {
        token = '';
      }
      const params = new URLSearchParams();
      if (targetId) params.set('id', targetId);
      else if (targetName) params.set('name', targetName);

      const res = await fetch(`/api/admin/player-profile?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || `Failed to fetch owner profile (${res.status})`);
      }

      const json = await res.json();
      if (json.ok && json.profile) {
        setOwnerProfile(json.profile);
      } else {
        throw new Error('Invalid profile data received');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching player details';
      setProfileError(msg);
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleAdminEnter = (worldName: string) => {
    if (isOpeningFrameTickLocked()) return;
    openingFrameTick();
    showNotice(`⚡ AdminEnter: Warping into ${worldName} (Approvals & Locks Bypassed)...`);
    window.setTimeout(() => {
      onWarpWorld?.(worldName);
    }, 200);
  };

  const cleanWorlds = useMemo(() => {
    const seen = new Set<string>();
    const out: WorldSummary[] = [];
    for (const w of localWorlds) {
      if (!isRealDisplayWorld(w)) continue;
      const key = w.name.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(w);
    }
    return out;
  }, [localWorlds]);

  // Filtered worlds
  const filteredWorlds = useMemo(() => {
    let list = cleanWorlds;
    if (filterTab === 'owned') {
      list = list.filter((w) => Boolean(w.ownerName));
    } else if (filterTab === 'system') {
      list = list.filter((w) => !w.ownerName && !w.isPersonalRealm);
    } else if (filterTab === 'personal') {
      list = list.filter((w) => Boolean(w.isPersonalRealm));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (w) =>
          w.name.toLowerCase().includes(q) ||
          (w.ownerName && w.ownerName.toLowerCase().includes(q))
      );
    }

    return list;
  }, [cleanWorlds, filterTab, searchQuery]);

  const counts = useMemo(() => {
    return {
      all: cleanWorlds.length,
      owned: cleanWorlds.filter((w) => Boolean(w.ownerName)).length,
      system: cleanWorlds.filter((w) => !w.ownerName && !w.isPersonalRealm).length,
      personal: cleanWorlds.filter((w) => Boolean(w.isPersonalRealm)).length,
    };
  }, [cleanWorlds]);

  const selectedWorld = useMemo(
    () => cleanWorlds.find((w) => w.name === expandedWorldName) ?? null,
    [cleanWorlds, expandedWorldName]
  );

  const previewWorld = useMemo(() => {
    if (selectedWorld) return selectedWorld;
    if (previewWorldName) {
      const found = filteredWorlds.find((w) => w.name === previewWorldName);
      if (found) return found;
    }
    return filteredWorlds[0] ?? null;
  }, [selectedWorld, previewWorldName, filteredWorlds]);

  const closeOwnerModal = () => {
    setInspectingPlayerTarget(null);
    setOwnerProfile(null);
    setProfileError(null);
  };

  const closeWorldModal = () => {
    setExpandedWorldName(null);
  };

  // ==========================================================================
  // PERSISTENT WORLDS DIRECTORY (Landscape Master-Detail + Portrait Full List)
  // WITH PORTALED CENTERED OVERLAY MODALS FOR WORLD DETAILS & OWNER PROFILE
  // ==========================================================================
  return (
    <div
      data-testid="admin-worlds-browser"
      data-orientation={orientation}
      data-layout-mode={internalLayout.mode}
      className="flex flex-col h-full w-full bg-[#091326] text-[#ecf6ff] select-none overflow-hidden rounded-[8px]"
    >
      {/* Top Header Bar: Switchers + Controls */}
      <div className="px-3 py-2 bg-[#0c182f]/95 border-b border-[#2c537e] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {!embedded && onBackToMenu && (
            <button
              type="button"
              onClick={onBackToMenu}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#132548] text-[#7dd3fc] border border-[#38bdf8]/45 hover:bg-[#1a3360] flex items-center gap-1 cursor-pointer transition-colors"
              title="Return to Admin Tools Selection Menu"
            >
              <ArrowLeft size={12} />
              Tools Menu
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <Globe size={16} className="text-[#38bdf8]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#ecf6ff]">
              Server Worlds Browser
            </span>
            <span className="text-[10px] font-mono text-[#96b7d8]">
              ({filteredWorlds.length}/{localWorlds.length})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onToggleAdminWorldEdit && (
            <button
              type="button"
              data-testid="admin-sysedit-toggle"
              onClick={onToggleAdminWorldEdit}
              title="Bypass world ownership & lock restrictions to edit any world freely"
              className={`px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider border flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                adminWorldEdit
                  ? 'bg-[#f5b942]/24 text-[#fde68a] border-[#f5b942]'
                  : 'bg-[#132548] text-[#ecf6ff] border-[#2c537e] hover:border-[#38bdf8]/60'
              }`}
            >
              <Wand2 size={11} />
              <span>{adminWorldEdit ? 'SysEdit ON' : 'SysEdit'}</span>
            </button>
          )}

          {onGrowAllPlants && (
            <button
              type="button"
              data-testid="admin-grow-all-btn"
              onClick={() => {
                onGrowAllPlants();
                showNotice(`Matured all plants in ${worldName ?? 'current world'}`);
              }}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#132548] text-[#6ee7b7] border border-[#34d399]/50 hover:bg-[#1a3360] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              title="Instantly mature all planted crops and trees in current world"
            >
              <Sprout size={11} />
              <span>Grow All</span>
            </button>
          )}

          {onRebuildNexus && (
            <button
              type="button"
              data-testid="admin-rebuild-nexus-btn"
              onClick={() => {
                onRebuildNexus();
                showNotice('Rebuilt NEXUS hub to latest Sci-Fi deck layout');
              }}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#132548] text-[#7dd3fc] border border-[#38bdf8]/50 hover:bg-[#1a3360] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              title="Rebuild NEXUS hub to latest layout"
            >
              <RefreshCw size={11} />
              <span>Rebuild NEXUS</span>
            </button>
          )}

          <button
            type="button"
            onClick={fetchWorldsFromServer}
            disabled={loadingWorlds}
            className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#38bdf8]/16 text-[#7dd3fc] border border-[#38bdf8]/50 hover:bg-[#38bdf8]/26 flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
            title="Refresh Server Worlds"
          >
            <RefreshCw size={11} className={loadingWorlds ? 'animate-spin' : ''} />
            Refresh
          </button>

          {!embedded && onClose && (
            <WindowCloseButton
              size="sm"
              testId="admin-close-btn"
              ariaLabel="Close Server Worlds Browser"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {/* Action Notice */}
      {actionNotice && (
        <div className="px-3 py-1.5 bg-[#f5b942]/18 border-b border-[#f5b942]/50 text-[#fde68a] text-[11px] font-medium flex items-center justify-between shrink-0">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-[#fde68a]/80 hover:text-[#ecf6ff] cursor-pointer"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="p-2 bg-[#0e1c36]/92 border-b border-[#2c537e] flex flex-col gap-2 shrink-0">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7c9fc4]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search server worlds by name or owner..."
            className="hud-input w-full pl-8 pr-7 py-1 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7c9fc4] hover:text-[#ecf6ff] cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 text-[10px] overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-2 py-0.5 rounded-[5px] font-bold uppercase transition-colors cursor-pointer shrink-0 border ${
              filterTab === 'all'
                ? 'bg-[#38bdf8]/25 text-[#ecf6ff] border-[#38bdf8]'
                : 'bg-[#101f3d] text-[#96b7d8] border-[#2c537e] hover:text-[#ecf6ff]'
            }`}
          >
            All ({counts.all})
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('owned')}
            className={`px-2 py-0.5 rounded-[5px] font-bold uppercase transition-colors cursor-pointer shrink-0 border ${
              filterTab === 'owned'
                ? 'bg-[#38bdf8]/25 text-[#ecf6ff] border-[#38bdf8]'
                : 'bg-[#101f3d] text-[#96b7d8] border-[#2c537e] hover:text-[#ecf6ff]'
            }`}
          >
            Player Owned ({counts.owned})
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('personal')}
            className={`px-2 py-0.5 rounded-[5px] font-bold uppercase transition-colors cursor-pointer shrink-0 border ${
              filterTab === 'personal'
                ? 'bg-[#38bdf8]/25 text-[#ecf6ff] border-[#38bdf8]'
                : 'bg-[#101f3d] text-[#96b7d8] border-[#2c537e] hover:text-[#ecf6ff]'
            }`}
          >
            Personal Realms ({counts.personal})
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('system')}
            className={`px-2 py-0.5 rounded-[5px] font-bold uppercase transition-colors cursor-pointer shrink-0 border ${
              filterTab === 'system'
                ? 'bg-[#38bdf8]/25 text-[#ecf6ff] border-[#38bdf8]'
                : 'bg-[#101f3d] text-[#96b7d8] border-[#2c537e] hover:text-[#ecf6ff]'
            }`}
          >
            System Hubs ({counts.system})
          </button>
        </div>
      </div>

      {/* Main Content Area: Landscape Master-Detail Split OR Portrait Full List */}
      <div
        className={`flex-1 min-h-0 flex ${
          useMasterDetailSplit ? 'flex-row' : 'flex-col'
        } overflow-hidden`}
      >
        {/* Worlds List Container */}
        <div
          data-testid="admin-worlds-scroll-container"
          className="flex-1 min-w-0 min-h-0 overflow-y-auto p-2.5"
        >
          {filteredWorlds.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-[#96b7d8]">
              <Globe size={32} className="text-[#5a84b0] mb-2" />
              <p className="text-xs font-semibold text-[#ecf6ff]">
                No server worlds match your filter.
              </p>
              <p className="text-[11px] text-[#7c9fc4]">
                Try searching a different name or clearing query.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {filteredWorlds.map((w) => {
                const isSystem = !w.ownerName && !w.isPersonalRealm;
                const isFocused = useMasterDetailSplit && previewWorld?.name === w.name;

                return (
                  <div
                    key={w.name}
                    data-testid={`admin-world-card-${w.name}`}
                    className={`rounded-[8px] transition-all overflow-hidden border ${
                      isFocused
                        ? 'bg-[#132c54]/90 border-[#38bdf8] ring-1 ring-[#38bdf8]/60'
                        : 'bg-[#101f3d]/90 border-[#2c537e] hover:border-[#38bdf8]/75'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isOpeningFrameTickLocked()) return;
                        openingFrameTick();
                        setPreviewWorldName(w.name);
                        setExpandedWorldName(w.name);
                      }}
                      className="w-full text-left p-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-[#15294f]/80 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-[7px] flex items-center justify-center shrink-0 border ${
                            isSystem
                              ? 'bg-[#38bdf8]/16 text-[#7dd3fc] border-[#38bdf8]/50'
                              : w.isPersonalRealm
                                ? 'bg-[#34d399]/16 text-[#6ee7b7] border-[#34d399]/50'
                                : 'bg-[#f5b942]/16 text-[#fde68a] border-[#f5b942]/50'
                          }`}
                        >
                          <Globe size={16} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-xs text-[#ecf6ff] tracking-wide">
                              {w.name}
                            </span>

                            {isSystem ? (
                              <span className="px-1.5 py-0.2 rounded-[4px] text-[9px] font-bold uppercase bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/45">
                                System Hub
                              </span>
                            ) : w.isPersonalRealm ? (
                              <span className="px-1.5 py-0.2 rounded-[4px] text-[9px] font-bold uppercase bg-[#34d399]/18 text-[#6ee7b7] border border-[#34d399]/45">
                                Personal Realm
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.2 rounded-[4px] text-[9px] font-bold uppercase bg-[#f5b942]/18 text-[#fde68a] border border-[#f5b942]/45">
                                Custom World
                              </span>
                            )}

                            {w.publicAccess ? (
                              <span className="px-1 py-0.2 rounded-[4px] text-[9px] font-semibold bg-[#132548] text-[#b4d0ec] border border-[#2c537e] flex items-center gap-0.5">
                                <Unlock size={9} className="text-[#34d399]" />
                                Public
                              </span>
                            ) : (
                              <span className="px-1 py-0.2 rounded-[4px] text-[9px] font-semibold bg-[#f87171]/18 text-[#fca5a5] border border-[#f87171]/45 flex items-center gap-0.5">
                                <Lock size={9} className="text-[#f87171]" />
                                Locked
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[10px] text-[#96b7d8] mt-0.5 flex-wrap">
                            <span className="flex items-center gap-1 text-[#d4e8fb] font-medium">
                              <User size={11} className="text-[#7c9fc4]" />
                              {w.ownerName || 'System'}
                            </span>
                            <span>·</span>
                            <span className="font-mono-num font-semibold text-[#7dd3fc]">
                              👥 {w.playerCount}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase bg-[#38bdf8]/16 text-[#7dd3fc] border border-[#38bdf8]/50">
                          Inspect →
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Landscape Master-Detail Right Telemetry & Quick-Actions Rail */}
        {useMasterDetailSplit && (
          <aside
            data-testid="admin-worlds-detail-rail"
            className="w-[300px] shrink-0 bg-[#0b172e] border-l border-[#25446b] p-3 flex flex-col gap-3 overflow-y-auto"
          >
            {previewWorld ? (
              <>
                <div className="p-3 rounded-[9px] bg-[#101f3d]/90 border border-[#38bdf8]/45 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#ecf6ff] truncate">
                      {previewWorld.name}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums font-bold text-[#7dd3fc]">
                      👥 {previewWorld.playerCount}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#96b7d8] flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span>Owner</span>
                      <span className="font-semibold text-[#ecf6ff]">
                        {previewWorld.ownerName || 'System Hub'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Dimensions</span>
                      <span className="font-mono text-[#ecf6ff]">
                        {previewWorld.width ?? 100} × {previewWorld.height ?? 60}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>World Level</span>
                      <span className="font-semibold text-[#ecf6ff]">
                        Lv.{previewWorld.worldLevel ?? 1}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Last Active</span>
                      <span className="text-[#d4e8fb]">
                        {formatRelativeTime(previewWorld.lastSeen)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdminEnter(previewWorld.name)}
                    className="w-full py-2 px-3 rounded-[8px] text-xs font-bold uppercase tracking-wider bg-gradient-to-r from-[#d97706] to-[#b45309] text-white hover:from-[#f59e0b] hover:to-[#d97706] border border-[#f5b942] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Zap size={13} className="text-[#fef08a]" />
                    <span>AdminEnter {previewWorld.name}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedWorldName(previewWorld.name)}
                    className="w-full py-1.5 px-3 rounded-[8px] text-xs font-bold uppercase bg-[#132548] hover:bg-[#1a3360] text-[#ecf6ff] border border-[#2c537e] hover:border-[#38bdf8]/60 cursor-pointer"
                  >
                    Inspect Full Details
                  </button>

                  {previewWorld.ownerName && (
                    <button
                      type="button"
                      onClick={() =>
                        handleInspectOwner(previewWorld.ownerId, previewWorld.ownerName)
                      }
                      className="w-full py-1.5 px-3 rounded-[8px] text-xs font-bold uppercase bg-[#38bdf8]/16 hover:bg-[#38bdf8]/26 text-[#7dd3fc] border border-[#38bdf8]/55 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <User size={13} />
                      <span>Owner Profile ({previewWorld.ownerName})</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-xs text-[#96b7d8] gap-2">
                <Globe size={24} className="text-[#5a84b0]" />
                <span>Select a world to view telemetry and realm actions.</span>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* ==========================================================================
          PORTALED CENTERED MODAL: WORLD DETAILS (z-[60], Both Orientations)
         ========================================================================== */}
      <AdminCenteredOverlayModal
        open={Boolean(selectedWorld)}
        orientation={orientation}
        size="standard"
        title={selectedWorld ? `World Inspector · ${selectedWorld.name}` : 'World Inspector'}
        subtitle={
          selectedWorld
            ? `Owner: ${selectedWorld.ownerName || 'System Hub'} · ${selectedWorld.playerCount} online`
            : undefined
        }
        icon={<Globe size={16} className="text-[#38bdf8]" />}
        backLabel="Worlds List"
        backTestId="admin-world-back-to-list"
        onBack={() => {
          if (isOpeningFrameTickLocked()) return;
          openingFrameTick();
          closeWorldModal();
        }}
        onClose={closeWorldModal}
        testId={selectedWorld ? `admin-world-expanded-${selectedWorld.name}` : undefined}
      >
        {selectedWorld &&
          (() => {
            const isSystem = !selectedWorld.ownerName && !selectedWorld.isPersonalRealm;
            return (
              <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
                {/* Primary World Banner */}
                <div className="p-3.5 bg-[#101f3d]/90 border border-[#38bdf8]/55 rounded-[9px] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-[8px] flex items-center justify-center shrink-0 border ${
                        isSystem
                          ? 'bg-[#38bdf8]/16 text-[#7dd3fc] border-[#38bdf8]/55'
                          : selectedWorld.isPersonalRealm
                            ? 'bg-[#34d399]/16 text-[#6ee7b7] border-[#34d399]/55'
                            : 'bg-[#f5b942]/16 text-[#fde68a] border-[#f5b942]/55'
                      }`}
                    >
                      <Globe size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-base text-[#ecf6ff] tracking-wide">
                          {selectedWorld.name}
                        </span>
                        {isSystem ? (
                          <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold uppercase bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/45">
                            System Hub
                          </span>
                        ) : selectedWorld.isPersonalRealm ? (
                          <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold uppercase bg-[#34d399]/18 text-[#6ee7b7] border border-[#34d399]/45">
                            Personal Realm
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold uppercase bg-[#f5b942]/18 text-[#fde68a] border border-[#f5b942]/45">
                            Custom World
                          </span>
                        )}
                        {selectedWorld.publicAccess ? (
                          <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold bg-[#132548] text-[#b4d0ec] border border-[#2c537e] flex items-center gap-1">
                            <Unlock size={10} className="text-[#34d399]" />
                            Public Access
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold bg-[#f87171]/18 text-[#fca5a5] border border-[#f87171]/50 flex items-center gap-1">
                            <Lock size={10} className="text-[#f87171]" />
                            Locked Realm
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#96b7d8] mt-1 flex-wrap">
                        <span className="flex items-center gap-1 text-[#d4e8fb] font-semibold">
                          <User size={12} className="text-[#7c9fc4]" />
                          Owner: {selectedWorld.ownerName || 'None (System)'}
                        </span>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Clock size={12} className="text-[#7c9fc4]" />
                          Last Seen: {formatRelativeTime(selectedWorld.lastSeen)}
                        </span>
                        <span>·</span>
                        <span className="font-mono-num font-bold text-[#7dd3fc]">
                          👥 {selectedWorld.playerCount} online
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* World Details Matrix */}
                <div
                  className={`grid gap-2.5 text-xs bg-[#101f3d]/90 p-3 rounded-[8px] border border-[#2c537e] ${
                    isPortrait ? 'grid-cols-2' : 'grid-cols-4'
                  }`}
                >
                  <div className="p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[#96b7d8] text-[10px] uppercase block font-bold">
                      Dimensions
                    </span>
                    <span className="font-bold text-[#ecf6ff] font-mono">
                      {selectedWorld.width ?? 100} × {selectedWorld.height ?? 60} tiles
                    </span>
                  </div>

                  <div className="p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[#96b7d8] text-[10px] uppercase block font-bold">
                      World Level
                    </span>
                    <span className="font-bold text-[#ecf6ff]">
                      Level {selectedWorld.worldLevel ?? 1}
                    </span>
                  </div>

                  <div className="p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[#96b7d8] text-[10px] uppercase block font-bold">
                      Lock Authority
                    </span>
                    <span className="font-bold text-[#ecf6ff]">
                      {selectedWorld.ownerName
                        ? `Owned by ${selectedWorld.ownerName}`
                        : 'Unclaimed / System'}
                    </span>
                  </div>

                  <div className="p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[#96b7d8] text-[10px] uppercase block font-bold">
                      Database Record
                    </span>
                    <span className="font-bold text-[#6ee7b7] flex items-center gap-1">
                      <CheckCircle2 size={12} />
                      Active Persistent
                    </span>
                  </div>
                </div>

                {/* Action Buttons Frame: AdminEnter & Player View */}
                <div className="p-3 bg-[#101f3d]/90 rounded-[8px] border border-[#2c537e] flex flex-col gap-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#d4e8fb]">
                    Administrator Realm Actions
                  </span>
                  <div className={`grid gap-2.5 ${isPortrait ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    <button
                      type="button"
                      data-testid={`admin-enter-btn-${selectedWorld.name}`}
                      onClick={() => handleAdminEnter(selectedWorld.name)}
                      className="min-h-[42px] px-4 py-2.5 rounded-[8px] text-xs font-bold uppercase tracking-wider bg-gradient-to-r from-[#d97706] to-[#b45309] text-white hover:from-[#f59e0b] hover:to-[#d97706] border border-[#f5b942] flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                      title="Instantly enter this world. Admin privileges bypass owner approvals and lock restrictions."
                    >
                      <Zap size={14} className="text-[#fef08a]" />
                      <span>AdminEnter (Bypass Lock)</span>
                    </button>

                    {selectedWorld.ownerName ? (
                      <button
                        type="button"
                        data-testid={`admin-player-view-btn-${selectedWorld.name}`}
                        onClick={() =>
                          handleInspectOwner(selectedWorld.ownerId, selectedWorld.ownerName)
                        }
                        className="min-h-[42px] px-4 py-2.5 rounded-[8px] text-xs font-bold uppercase tracking-wider bg-[#38bdf8]/18 text-[#7dd3fc] border border-[#38bdf8]/60 hover:bg-[#38bdf8]/28 flex items-center justify-center gap-2 cursor-pointer transition-all"
                        title="View detailed owner statistical data and values relating to user of the world"
                      >
                        <User size={14} className="text-[#38bdf8]" />
                        <span>Player View ({selectedWorld.ownerName}) →</span>
                      </button>
                    ) : (
                      <div className="px-3 py-2 rounded-[8px] bg-[#071122] border border-[#25446b] flex items-center justify-center text-xs italic text-[#96b7d8]">
                        System Hub (No player owner)
                      </div>
                    )}
                  </div>

                  <p className="text-[10px] text-[#96b7d8]">
                    * AdminEnter instantly warps into the world, bypassing world owner approval,
                    lock permissions, and visitor caps.
                  </p>
                </div>
              </div>
            );
          })()}
      </AdminCenteredOverlayModal>

      {/* ==========================================================================
          NESTED PORTALED CENTERED MODAL: OWNER PLAYER VIEW (z-[70], Both Orientations)
         ========================================================================== */}
      <AdminCenteredOverlayModal
        open={Boolean(inspectingPlayerTarget)}
        orientation={orientation}
        size="standard"
        nested={true}
        title={ownerProfile ? `Owner Profile · ${ownerProfile.name}` : 'Owner Player View'}
        subtitle={
          ownerProfile
            ? `${ownerProfile.role.toUpperCase()} · ${
                ownerProfile.isOnline
                  ? `Online (${ownerProfile.currentWorldName ?? 'World'})`
                  : 'Offline'
              }`
            : inspectingPlayerTarget?.name ?? undefined
        }
        icon={<User size={16} className="text-[#38bdf8]" />}
        backLabel={selectedWorld ? selectedWorld.name : 'Worlds List'}
        backTestId="admin-owner-back-btn"
        onBack={() => {
          if (isOpeningFrameTickLocked()) return;
          openingFrameTick();
          closeOwnerModal();
        }}
        onClose={closeOwnerModal}
        headerExtra={
          ownerProfile?.ownedWorldName ? (
            <button
              type="button"
              onClick={() => handleAdminEnter(ownerProfile.ownedWorldName!)}
              className="px-2 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[#f5b942]/20 text-[#fde68a] border border-[#f5b942]/60 hover:bg-[#f5b942]/30 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Warp to this player's primary realm"
            >
              <Zap size={11} className="text-[#f5b942]" />
              <span className="hidden sm:inline">AdminEnter ({ownerProfile.ownedWorldName})</span>
              <span className="sm:hidden">Warp</span>
            </button>
          ) : undefined
        }
        testId="admin-owner-profile-view"
      >
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
          {loadingProfile ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 gap-2 text-[#96b7d8]">
              <RefreshCw size={24} className="animate-spin text-[#38bdf8]" />
              <p className="text-xs font-semibold">
                Loading owner profile and statistical data...
              </p>
            </div>
          ) : profileError ? (
            <div className="p-4 bg-[#f87171]/14 border border-[#f87171]/55 rounded-[8px] flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[#fca5a5] text-xs font-bold">
                <AlertCircle size={16} />
                <span>Unable to load player statistics</span>
              </div>
              <p className="text-[11px] text-[#fecaca]">{profileError}</p>
              <button
                type="button"
                onClick={() =>
                  inspectingPlayerTarget &&
                  handleInspectOwner(inspectingPlayerTarget.id, inspectingPlayerTarget.name)
                }
                className="self-start px-2.5 py-1 text-[11px] font-bold bg-[#0f1d38] text-[#fca5a5] border border-[#f87171]/60 rounded-[6px] hover:bg-[#f87171]/20 cursor-pointer"
              >
                Retry Fetch
              </button>
            </div>
          ) : ownerProfile ? (
            <>
              {/* Primary Profile Identity Header Card */}
              <div className="p-3 bg-[#101f3d]/90 border border-[#38bdf8]/45 rounded-[8px] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-[10px] bg-gradient-to-br from-[#0284c7] to-[#1d4ed8] border border-[#7dd3fc]/60 flex items-center justify-center text-white shadow-sm">
                    <User size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[#ecf6ff] tracking-wide">
                        {ownerProfile.name}
                      </h3>
                      <span
                        className={`px-1.5 py-0.5 rounded-[5px] text-[9px] font-bold uppercase tracking-wider ${
                          ownerProfile.role === 'admin'
                            ? 'bg-[#f5b942]/20 text-[#fde68a] border border-[#f5b942]/55'
                            : 'bg-[#132548] text-[#b4d0ec] border border-[#2c537e]'
                        }`}
                      >
                        {ownerProfile.role}
                      </span>
                      {ownerProfile.isOnline ? (
                        <span className="px-1.5 py-0.5 rounded-[5px] text-[9px] font-bold bg-[#34d399]/18 text-[#6ee7b7] border border-[#34d399]/55">
                          Online ({ownerProfile.currentWorldName ?? 'World'})
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-[5px] text-[9px] font-medium bg-[#0e1c36] text-[#96b7d8] border border-[#2c537e]">
                          Offline
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-mono text-[#7c9fc4]">ID: {ownerProfile.id}</p>
                    <p className="text-[10px] text-[#96b7d8]">{ownerProfile.email}</p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 text-[10px] text-[#96b7d8]">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} className="text-[#7c9fc4]" />
                    Registered: {formatExactDate(ownerProfile.createdAt)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={12} className="text-[#7c9fc4]" />
                    Last Active: {formatRelativeTime(ownerProfile.lastSeenAt ?? undefined)}
                  </span>
                </div>
              </div>

              {/* Grid Section 1: Currencies & Economy */}
              <div className={`grid gap-2 ${isPortrait ? 'grid-cols-1' : 'grid-cols-3'}`}>
                <div className="p-2.5 bg-[#f5b942]/14 border border-[#f5b942]/45 rounded-[7px] flex items-center gap-2.5">
                  <Coins size={20} className="text-[#f5b942]" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#fde68a]">
                      Gems
                    </span>
                    <p className="text-sm font-bold font-mono-num text-[#ecf6ff]">
                      {ownerProfile.gems.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="p-2.5 bg-[#2dd4bf]/14 border border-[#2dd4bf]/45 rounded-[7px] flex items-center gap-2.5">
                  <Sparkles size={20} className="text-[#2dd4bf]" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#99f6e4]">
                      Digibits / Alterbits
                    </span>
                    <p className="text-sm font-bold font-mono-num text-[#ecf6ff]">
                      {ownerProfile.alterbits.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="p-2.5 bg-[#a78bfa]/14 border border-[#a78bfa]/45 rounded-[7px] flex items-center gap-2.5">
                  <Lock size={20} className="text-[#c4b5fd]" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#ddd6fe]">
                      Unclaimed WL
                    </span>
                    <p className="text-sm font-bold font-mono-num text-[#ecf6ff]">
                      {ownerProfile.unclaimedWl}
                    </p>
                  </div>
                </div>
              </div>

              {/* Grid Section 2: Progression & Masteries */}
              <div className="p-3 bg-[#101f3d]/90 border border-[#2c537e] rounded-[8px] flex flex-col gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#d4e8fb] flex items-center gap-1.5 border-b border-[#25446b] pb-1.5">
                  <Trophy size={14} className="text-[#f5b942]" />
                  Level Progression &amp; Masteries
                </h4>

                <div className={`grid gap-2 pt-1 ${isPortrait ? 'grid-cols-2' : 'grid-cols-4'}`}>
                  <div className="p-2 bg-[#071122] rounded-[6px] border border-[#25446b]">
                    <span className="text-[9px] font-bold uppercase text-[#96b7d8]">
                      Player Level
                    </span>
                    <p className="text-xs font-bold text-[#ecf6ff]">Level {ownerProfile.level}</p>
                    <span className="text-[9px] text-[#7c9fc4]">{ownerProfile.xp} Total XP</span>
                  </div>

                  <div className="p-2 bg-[#071122] rounded-[6px] border border-[#34d399]/35">
                    <span className="text-[9px] font-bold uppercase text-[#6ee7b7]">
                      Crop Mastery
                    </span>
                    <p className="text-xs font-bold text-[#ecf6ff]">
                      Level {ownerProfile.cropMasteryLevel}
                    </p>
                    <span className="text-[9px] text-[#6ee7b7]/80">
                      {ownerProfile.cropMasteryXp} XP
                    </span>
                  </div>

                  <div className="p-2 bg-[#071122] rounded-[6px] border border-[#f5b942]/35">
                    <span className="text-[9px] font-bold uppercase text-[#fde68a]">
                      Farmablock Mastery
                    </span>
                    <p className="text-xs font-bold text-[#ecf6ff]">
                      Level {ownerProfile.farmablockMasteryLevel}
                    </p>
                    <span className="text-[9px] text-[#fde68a]/80">
                      {ownerProfile.farmablockMasteryXp} XP
                    </span>
                  </div>

                  <div className="p-2 bg-[#071122] rounded-[6px] border border-[#38bdf8]/35">
                    <span className="text-[9px] font-bold uppercase text-[#7dd3fc]">
                      Achievements
                    </span>
                    <p className="text-xs font-bold text-[#ecf6ff]">
                      {ownerProfile.claimedAchievementsCount} /{' '}
                      {ownerProfile.totalAchievementsCount}
                    </p>
                    <span className="text-[9px] text-[#7dd3fc]/80">Completed</span>
                  </div>
                </div>
              </div>

              {/* Grid Section 3: Gameplay Statistics */}
              <div className="p-3 bg-[#101f3d]/90 border border-[#2c537e] rounded-[8px] flex flex-col gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#d4e8fb] flex items-center gap-1.5 border-b border-[#25446b] pb-1.5">
                  <Layers size={14} className="text-[#38bdf8]" />
                  Gameplay Statistics &amp; Activity Metrics
                </h4>

                <div
                  className={`grid gap-2 pt-1 text-[11px] ${
                    isPortrait ? 'grid-cols-2' : 'grid-cols-4'
                  }`}
                >
                  <div className="flex flex-col p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[9px] text-[#96b7d8] uppercase">Blocks Broken</span>
                    <span className="font-bold font-mono-num text-[#ecf6ff]">
                      {(ownerProfile.stats?.blocksBroken ?? 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-col p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[9px] text-[#96b7d8] uppercase">Blocks Placed</span>
                    <span className="font-bold font-mono-num text-[#ecf6ff]">
                      {(ownerProfile.stats?.blocksPlaced ?? 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-col p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[9px] text-[#96b7d8] uppercase">Fish Caught</span>
                    <span className="font-bold font-mono-num text-[#ecf6ff]">
                      {(ownerProfile.stats?.fishCaught ?? 0).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-col p-2 rounded-[6px] bg-[#071122] border border-[#25446b]">
                    <span className="text-[9px] text-[#96b7d8] uppercase">Seeds Planted</span>
                    <span className="font-bold font-mono-num text-[#ecf6ff]">
                      {(ownerProfile.stats?.seedsPlanted ?? 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Grid Section 4: Realm Ownership & Inventory Storage */}
              <div className={`grid gap-2 ${isPortrait ? 'grid-cols-1' : 'grid-cols-2'}`}>
                <div className="p-3 bg-[#101f3d]/90 border border-[#2c537e] rounded-[8px] flex flex-col gap-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#d4e8fb] flex items-center gap-1.5 border-b border-[#25446b] pb-1">
                    <Compass size={14} className="text-[#34d399]" />
                    Realms &amp; Navigation
                  </h4>
                  <div className="text-[11px] flex flex-col gap-1 text-[#d4e8fb]">
                    <div className="flex justify-between items-center">
                      <span className="text-[#96b7d8]">Primary Realm:</span>
                      <span className="font-bold font-mono text-[#ecf6ff]">
                        {ownerProfile.ownedWorldName ?? 'None registered'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[#96b7d8]">Favorite Realms:</span>
                      <span className="font-bold text-[#ecf6ff]">
                        {ownerProfile.favoriteWorlds?.length ?? 0}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#96b7d8]">Recent Realms:</span>
                      <p className="font-mono text-[10px] text-[#7dd3fc] truncate">
                        {ownerProfile.recentWorlds?.length
                          ? ownerProfile.recentWorlds.join(', ')
                          : 'None'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-[#101f3d]/90 border border-[#2c537e] rounded-[8px] flex flex-col gap-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#d4e8fb] flex items-center gap-1.5 border-b border-[#25446b] pb-1">
                    <Briefcase size={14} className="text-[#f5b942]" />
                    Backpack Storage
                  </h4>
                  <div className="text-[11px] flex flex-col gap-1 text-[#d4e8fb]">
                    <div className="flex justify-between items-center">
                      <span className="text-[#96b7d8]">Backpack Capacity:</span>
                      <span className="font-bold text-[#ecf6ff]">
                        {ownerProfile.inventoryCount} / {ownerProfile.inventorySlots} slots utilized
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[#96b7d8]">Equipped Head:</span>
                      <span className="font-mono text-[10px] text-[#ecf6ff]">
                        {ownerProfile.equipped?.head
                          ? `Item #${ownerProfile.equipped.head}`
                          : 'None'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[#96b7d8]">Equipped Back:</span>
                      <span className="font-mono text-[10px] text-[#ecf6ff]">
                        {ownerProfile.equipped?.back
                          ? `Item #${ownerProfile.equipped.back}`
                          : 'None'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </AdminCenteredOverlayModal>
    </div>
  );
};

export default AdminWorldsBrowser;

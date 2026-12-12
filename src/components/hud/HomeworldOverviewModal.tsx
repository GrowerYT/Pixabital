import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Droplets,
  Expand,
  Home,
  Sprout,
  Users,
  Zap,
} from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import {
  ATM_POWER_MILLI_UNITS,
  countActivePlowedPlots,
  createDefaultReservoirState,
  FERTILITY_LEVELS,
  formatLitersFromMl,
  formatPowerUnits,
  getEffectiveMatteragenPowerMilliUnits,
  getFertilityLevelSpec,
  getHomeworldPowerSummary,
  getPowerCapacitySpec,
  getProviderStatus,
  getReservoirCapacitySpec,
  getReservoirReplenishSpec,
  getWorldSizeTierSpec,
  HOMEWORLD_RESERVOIR_MAX_X,
  HOMEWORLD_RESERVOIR_MAX_Y,
  HOMEWORLD_RESERVOIR_MIN_X,
  HOMEWORLD_RESERVOIR_MIN_Y,
  POWER_CAPACITY_LEVELS,
  syncReservoirState,
  WORLD_SIZE_TIERS,
} from '../../game/homeworld.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  FISH_ARCHIVE_UPGRADE_MIN_LEVEL,
  FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST,
  VAULTBOX_UPGRADE_DIGIBITS_COST,
  VAULTBOX_UPGRADE_MIN_LEVEL,
  worldXpForNextLevel,
} from '../../game/rules.ts';
import type { UserRole } from '../../game/network.ts';
import type { WorldLockRecord, WorldState } from '../../game/worldGen.ts';
import { AlteriaWindow } from '../AlteriaWindow.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';

type OverviewTab = 'overview' | 'upgrades' | 'facilities';

export interface HomeworldOverviewModalProps {
  world: WorldState;
  worldLock: WorldLockRecord;
  coreTx: number;
  coreTy: number;
  playerId: string;
  role: UserRole;
  adminWorldEdit: boolean;
  worldXp: number;
  worldLevel: number;
  worldCoreTokens: number;
  worldHasFurnaceExpansion: boolean;
  worldHasVaultboxExpansion: boolean;
  worldHasFishArchiveExpansion: boolean;
  playerCount: number;
  alterbits: number;
  pixobytes: number;
  gameConfig: GameConfig;
  onStartWorldCoreVaultboxPlacement?: () => void;
  onStartWorldCoreFishArchivePlacement?: () => void;
  onOpenReservoir: () => void;
  onInspectTileCoords: (tx: number, ty: number) => void;
  onClose: () => void;
}

export const HomeworldOverviewModal: React.FC<HomeworldOverviewModalProps> = ({
  world,
  worldLock,
  coreTx,
  coreTy,
  playerId,
  role,
  adminWorldEdit,
  worldXp,
  worldLevel,
  worldCoreTokens,
  worldHasFurnaceExpansion,
  worldHasVaultboxExpansion,
  worldHasFishArchiveExpansion,
  playerCount,
  alterbits,
  pixobytes,
  gameConfig,
  onStartWorldCoreVaultboxPlacement,
  onStartWorldCoreFishArchivePlacement,
  onOpenReservoir,
  onInspectTileCoords,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();
  const [tab, setTab] = useState<OverviewTab>('overview');
  const [guestInputName, setGuestInputName] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isOwner = worldLock.ownerId === playerId;
  const canManage = isOwner || (role === 'admin' && adminWorldEdit);
  const nextWorldXp = worldXpForNextLevel(worldLevel, gameConfig?.datasets?.worldCoreXp);
  const worldXpPct = Math.min(100, Math.round((worldXp / Math.max(1, nextWorldXp)) * 100));

  const sizeTier = Math.max(1, Math.min(WORLD_SIZE_TIERS.length, world.sizeTier ?? 1));
  const curSizeSpec = getWorldSizeTierSpec(sizeTier);
  const nextSizeSpec = sizeTier < WORLD_SIZE_TIERS.length ? getWorldSizeTierSpec(sizeTier + 1) : null;

  const fertilityLevel = Math.max(1, Math.min(FERTILITY_LEVELS.length, world.fertilityLevel ?? 1));
  const curFertSpec = getFertilityLevelSpec(fertilityLevel);
  const nextFertSpec =
    fertilityLevel < FERTILITY_LEVELS.length ? getFertilityLevelSpec(fertilityLevel + 1) : null;

  const powerLevel = Math.max(
    1,
    Math.min(POWER_CAPACITY_LEVELS.length, world.powerCapacityLevel ?? 1)
  );
  const curPowerSpec = getPowerCapacitySpec(powerLevel);
  const nextPowerSpec =
    powerLevel < POWER_CAPACITY_LEVELS.length ? getPowerCapacitySpec(powerLevel + 1) : null;

  const powerSummary = useMemo(() => getHomeworldPowerSummary(world), [world]);
  const activePlowed = useMemo(() => countActivePlowedPlots(world), [world]);

  const syncedReservoir = useMemo(
    () => syncReservoirState(world.reservoir ?? createDefaultReservoirState(nowMs), nowMs),
    [world.reservoir, nowMs]
  );
  const resCapSpecForTick = getReservoirCapacitySpec(syncedReservoir.capacityLevel);
  const needsLiveTick =
    syncedReservoir.storedMl < resCapSpecForTick.maxMl || powerSummary.allocatedMilliUnits > 0;

  useEffect(() => {
    if (!needsLiveTick) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [needsLiveTick]);
  const resCapSpec = getReservoirCapacitySpec(syncedReservoir.capacityLevel);
  const resRepSpec = getReservoirReplenishSpec(syncedReservoir.replenishLevel);
  const resFillPct =
    resCapSpec.maxMl > 0
      ? Math.min(100, Math.round((syncedReservoir.storedMl / resCapSpec.maxMl) * 100))
      : 0;

  const powerPct =
    powerSummary.maxMilliUnits > 0
      ? Math.min(
          100,
          Math.round((powerSummary.allocatedMilliUnits / powerSummary.maxMilliUnits) * 100)
        )
      : 0;

  const matteragens = useMemo(
    () => Object.values(world.matteragenEngines ?? {}).sort((a, b) => a.x - b.x || a.y - b.y),
    [world.matteragenEngines]
  );
  const atms = useMemo(
    () => Object.values(world.atmMachines ?? {}).sort((a, b) => a.x - b.x || a.y - b.y),
    [world.atmMachines]
  );

  const isPublic = Boolean(worldLock.publicAccess);
  const guestIds = Array.isArray(worldLock.guests) ? worldLock.guests : [];
  const guestNames = worldLock.guestNames ?? {};
  const canUnlockFurnace = isOwner && alterbits >= 2500 && worldCoreTokens >= 3;
  const canUnlockVaultbox = isOwner && alterbits >= VAULTBOX_UPGRADE_DIGIBITS_COST;
  const canUnlockFishArchive = isOwner && pixobytes >= FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST;

  return (
    <AlteriaWindow
      testId="homeworld-overview-modal"
      closeTestId="inspect-close-btn"
      title={`HOMEWORLD · ${world.name}`}
      subtitle={`Owner: ${worldLock.ownerName} · Building Area ${curSizeSpec.buildWidth}×${curSizeSpec.buildHeight} (T${sizeTier}/25)`}
      icon={
        <div className="w-8 h-8 rounded-[7px] bg-[#1a253a] border border-[#f5b942]/70 flex items-center justify-center">
          <img
            src={getItemIconUrl(ITEM_IDS.WORLD_CORE)}
            alt="Homeworld Core"
            className="w-6 h-6 pixelated object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
      }
      headerExtra={
        <div className="hidden sm:flex items-center gap-1.5 font-mono-num text-[11px] font-bold">
          <span
            data-testid="world-level-badge"
            className="px-2 py-0.5 rounded-[6px] bg-[#3b2506]/85 border border-[#f5b942]/65 text-[#fde68a]"
          >
            LV.{formatHudNumber(worldLevel)}
          </span>
          <span
            data-testid="world-core-tokens"
            className="px-2 py-0.5 rounded-[6px] bg-[#071c33] border border-[#38bdf8]/60 text-[#7dd3fc]"
          >
            {formatHudNumber(worldCoreTokens)} Tokens
          </span>
        </div>
      }
      accent="gold"
      maxWidthClass="max-w-[740px]"
      heightClass="max-h-[88dvh]"
      onClose={onClose}
    >
      {/* Compact Currency & Navigation Tab Strip */}
      <div className="px-3 pt-2 pb-2 border-b border-[#254569]/70 bg-[#061122] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'overview', label: 'Overview', icon: Home },
              { id: 'upgrades', label: 'Upgrades', icon: Expand },
              { id: 'facilities', label: 'Facilities', icon: Building2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`homeworld-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`px-2.5 py-1.5 rounded-[7px] border text-[11px] font-pixel flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0f2e52] border-[#f5b942] text-[#fde68a]'
                    : 'bg-[#08172c] border-[#254569] text-[#96b7d8] hover:border-[#38bdf8] hover:text-[#ecf6ff]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 font-mono-num text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#09182e] border border-[#2c537e] text-[#ecf6ff]">
            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{formatHudNumber(alterbits)}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#09182e] border border-[#38bdf8]/45 text-[#7dd3fc]">
            <span>CT:</span>
            <span>{formatHudNumber(worldCoreTokens)}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#09182e] border border-[#2c537e] text-[#c4b5fd]">
            <PixobyteIcon size={13} className="shrink-0" />
            <span>{formatHudNumber(pixobytes)}</span>
          </span>
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div
        data-testid="world-view-panel"
        className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3 text-xs text-[#ecf6ff]"
      >
        {tab === 'overview' && (
          <>
            {/* Top Status Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="hud-subpanel p-2.5 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px] text-[#96b7d8] uppercase font-bold">
                  <span>World Progression</span>
                  <span className="font-mono-num text-[#fde68a]">LV.{formatHudNumber(worldLevel)}</span>
                </div>
                <div className="h-2 rounded-[5px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                  <div
                    className="h-full bg-[#f5b942] transition-[width] duration-200"
                    style={{ width: `${worldXpPct}%` }}
                  />
                </div>
                <div
                  data-testid="world-xp-readout"
                  className="text-[10px] font-mono-num text-[#cbdcf0] flex items-center justify-between"
                >
                  <span>XP</span>
                  <span>
                    {formatHudNumber(worldXp)} / {formatHudNumber(nextWorldXp)}
                  </span>
                </div>
              </div>

              <div className="hud-subpanel p-2.5 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px] text-[#96b7d8] uppercase font-bold">
                  <span>Production Power</span>
                  <span className="font-mono-num text-[#38bdf8]">LV.{powerLevel}/25</span>
                </div>
                <div className="h-2 rounded-[5px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8] transition-[width] duration-200"
                    style={{ width: `${powerPct}%` }}
                  />
                </div>
                <div className="text-[10px] font-mono-num text-[#cbdcf0] flex items-center justify-between">
                  <span>In Use</span>
                  <span>
                    {formatPowerUnits(powerSummary.allocatedMilliUnits)} /{' '}
                    {formatPowerUnits(powerSummary.maxMilliUnits)} U
                  </span>
                </div>
              </div>

              <div className="hud-subpanel p-2.5 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px] text-[#96b7d8] uppercase font-bold">
                  <span>Homeworld Status</span>
                  <span className="font-mono-num text-[#6ee7b7]">{playerCount}/10 Online</span>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-0.5">
                  <span className="text-[#96b7d8]">Build Area</span>
                  <span className="font-mono-num font-bold text-[#fde68a]">
                    {curSizeSpec.buildWidth}×{curSizeSpec.buildHeight}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#96b7d8]">Visibility</span>
                  <span
                    data-testid="worldcore-access-status"
                    className={isPublic ? 'text-[#7dd3fc] font-bold' : 'text-[#c4b5fd] font-bold'}
                  >
                    {isPublic ? 'Open to Public' : 'Private'}
                  </span>
                </div>
              </div>
            </div>

            {/* Owner Access & Guest Whitelist */}
            {(isOwner || role === 'admin') && (
              <div
                data-testid="worldcore-access-panel"
                className="hud-subpanel p-3 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-pixel text-[10px] text-[#7dd3fc] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>WORLD VISIBILITY</span>
                    </div>
                    <div className="text-[11px] text-[#96b7d8] mt-0.5">
                      {isPublic
                        ? 'Listed in Hubs as Open to Public'
                        : 'Private · Accessible only to you & whitelisted Guests'}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPublic}
                    aria-label="Toggle Open to Public"
                    data-testid="worldcore-public-toggle"
                    onClick={() =>
                      dispatchTileAction('world_core_access', coreTx, coreTy, {
                        publicAccess: !isPublic,
                      })
                    }
                    className={`hub-press-btn hub-toggle-track relative shrink-0 w-11 h-6 rounded-full border cursor-pointer ${
                      isPublic
                        ? 'bg-[#0ea5e9]/35 border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                        : 'bg-[#09152b] border-[#a78bfa]/60'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`hub-toggle-thumb block w-4 h-4 rounded-full shadow-sm ${
                        isPublic
                          ? 'translate-x-[22px] bg-[#7dd3fc]'
                          : 'translate-x-[3px] bg-[#c4b5fd]'
                      }`}
                    />
                  </button>
                </div>

                <div
                  data-testid="worldcore-guest-panel"
                  className="border-t border-[#2c537e]/50 pt-2 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-pixel text-[10px] text-[#fde68a]">
                      GUEST ENTRY ({guestIds.length})
                    </span>
                    <span className="text-[10px] text-[#96b7d8]">Private entry permission</span>
                  </div>

                  {guestIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {guestIds.map((gid) => (
                        <span
                          key={gid}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#0a1d3a] border border-[#38bdf8]/45 text-[11px] text-[#e0f2fe]"
                        >
                          <span className="font-semibold truncate max-w-[140px]">
                            {guestNames[gid] ?? gid}
                          </span>
                          <button
                            type="button"
                            aria-label={`Revoke guest ${guestNames[gid] ?? gid}`}
                            data-testid={`worldcore-guest-remove-${gid}`}
                            onClick={() =>
                              dispatchTileAction('world_core_access', coreTx, coreTy, {
                                removeGuestId: gid,
                              })
                            }
                            className="text-[#fca5a5] hover:text-[#fecaca] font-bold px-0.5 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#96b7d8]">No guest entries granted yet.</span>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = guestInputName.trim();
                      if (!trimmed) return;
                      dispatchTileAction('world_core_access', coreTx, coreTy, {
                        addGuestName: trimmed,
                      });
                      setGuestInputName('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      data-testid="worldcore-guest-input"
                      value={guestInputName}
                      onChange={(e) => setGuestInputName(e.target.value)}
                      placeholder="Grant guest username..."
                      maxLength={24}
                      className="hud-input flex-1 min-w-0 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      data-testid="worldcore-guest-add-btn"
                      disabled={!guestInputName.trim()}
                      className="pixel-btn pixel-btn-emerald !px-3 !py-1.5 !text-[10px] disabled:opacity-45 shrink-0"
                    >
                      Grant
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* WorldCore Level-Gated Expansions (Lv.5 Furnace, Lv.7 Vaultbox, Lv.10 Fish Archive) */}
            {(worldLevel >= 5 ||
              worldLevel >= VAULTBOX_UPGRADE_MIN_LEVEL ||
              worldLevel >= FISH_ARCHIVE_UPGRADE_MIN_LEVEL) && (
              <div className="hud-subpanel p-3 flex flex-col gap-2">
                <div className="font-pixel text-[10px] text-[#fde68a]">HOMEWORLD EXPANSIONS</div>
                <div className="flex flex-col gap-1.5">
                  {worldLevel >= 5 && !worldHasFurnaceExpansion && (
                    <button
                      type="button"
                      data-testid="worldcore-expansion-btn"
                      disabled={!canUnlockFurnace}
                      onClick={() =>
                        dispatchTileAction('unlock_worldcore_furnace', coreTx, coreTy, {})
                      }
                      className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-2 !text-[11px] gap-1"
                    >
                      <span>Unlock Stone Furnace (2,500</span>
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>· 3 Core Tokens)</span>
                    </button>
                  )}
                  {worldLevel >= VAULTBOX_UPGRADE_MIN_LEVEL && !worldHasVaultboxExpansion && (
                    <button
                      type="button"
                      data-testid="worldcore-vaultbox-upgrade-btn"
                      disabled={!canUnlockVaultbox}
                      onClick={() => {
                        onStartWorldCoreVaultboxPlacement?.();
                        onClose();
                      }}
                      className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-2 !text-[11px] gap-1"
                    >
                      <span>
                        Unlock Vaultbox ({formatHudNumber(VAULTBOX_UPGRADE_DIGIBITS_COST)}
                      </span>
                      <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>)</span>
                    </button>
                  )}
                  {worldLevel >= FISH_ARCHIVE_UPGRADE_MIN_LEVEL && !worldHasFishArchiveExpansion && (
                    <button
                      type="button"
                      data-testid="worldcore-fish-archive-upgrade-btn"
                      disabled={!canUnlockFishArchive}
                      onClick={() => {
                        onStartWorldCoreFishArchivePlacement?.();
                        onClose();
                      }}
                      className="pixel-btn pixel-btn-primary w-full disabled:opacity-45 !py-2 !text-[11px] gap-1"
                    >
                      <span>
                        Unlock Fish Archive ({formatHudNumber(FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST)}
                      </span>
                      <PixobyteIcon size={14} className="shrink-0" />
                      <span>)</span>
                    </button>
                  )}
                  {worldHasFurnaceExpansion &&
                    worldHasVaultboxExpansion &&
                    worldHasFishArchiveExpansion && (
                      <span className="text-[11px] text-[#6ee7b7]">
                        All WorldCore structural expansions unlocked.
                      </span>
                    )}
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'upgrades' && (
          <div className="flex flex-col gap-3">
            {/* TRACK 1: WORLD SIZE EXPANSION */}
            <div
              data-testid="homeworld-track-world-size"
              className="hud-subpanel p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Expand className="w-4 h-4 text-[#f5b942] shrink-0" />
                  <div>
                    <div className="font-pixel text-[11px] text-[#fde68a]">
                      1. WORLD SIZE EXPANSION
                    </div>
                    <div className="text-[10px] text-[#96b7d8]">
                      West-anchored growth (+East &amp; +Down). Sanctuary &amp; Reservoir stay fixed.
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-[6px] bg-[#3b2506]/85 border border-[#f5b942]/60 font-mono-num text-[11px] font-bold text-[#fde68a] shrink-0">
                  T{sizeTier} / 25
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#96b7d8]">Current Area</span>
                  <span className="font-mono-num font-bold text-[#ecf6ff]">
                    {curSizeSpec.buildWidth}×{curSizeSpec.buildHeight}
                  </span>
                </div>
                <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#96b7d8]">Next Tier</span>
                  <span className="font-mono-num font-bold text-[#6ee7b7]">
                    {nextSizeSpec
                      ? `${nextSizeSpec.buildWidth}×${nextSizeSpec.buildHeight}`
                      : 'MAX (80×60)'}
                  </span>
                </div>
              </div>

              {nextSizeSpec ? (
                <button
                  type="button"
                  data-testid="homeworld-upgrade-world-size-btn"
                  disabled={
                    !canManage ||
                    alterbits < curSizeSpec.upgradeDigibits ||
                    worldCoreTokens < curSizeSpec.upgradeCoreTokens
                  }
                  onClick={() =>
                    dispatchTileAction('homeworld_upgrade', coreTx, coreTy, {
                      track: 'world_size',
                    })
                  }
                  className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-2 !text-[11px] gap-1.5"
                >
                  <span>Expand to T{nextSizeSpec.tier} ({nextSizeSpec.buildWidth}×{nextSizeSpec.buildHeight})</span>
                  <span>· {formatHudNumber(curSizeSpec.upgradeDigibits)}</span>
                  <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>· {formatHudNumber(curSizeSpec.upgradeCoreTokens)} CT</span>
                </button>
              ) : (
                <div className="text-center font-pixel text-[10px] text-[#fde68a] py-1">
                  MAXIMUM HOMEWORLD SIZE REACHED (80×60)
                </div>
              )}
            </div>

            {/* TRACK 2: LAND FARMABILITY (GROUND FERTILITY + WATER RESERVOIR) */}
            <div
              data-testid="homeworld-track-farmability"
              className="hud-subpanel p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-[#34d399] shrink-0" />
                  <div>
                    <div className="font-pixel text-[11px] text-[#6ee7b7]">
                      2. LAND FARMABILITY
                    </div>
                    <div className="text-[10px] text-[#96b7d8]">
                      Ground Fertility plot cap &amp; yield bonus, plus independent Water Reservoir.
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-[6px] bg-[#052e16]/85 border border-[#34d399]/60 font-mono-num text-[11px] font-bold text-[#6ee7b7] shrink-0">
                  LV.{fertilityLevel} / 25
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#96b7d8]">Plowed Plots</span>
                  <span className="font-mono-num font-bold text-[#ecf6ff]">
                    {activePlowed} / {curFertSpec.maxPlowedPlots}
                    {nextFertSpec ? ` → ${nextFertSpec.maxPlowedPlots}` : ''}
                  </span>
                </div>
                <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#96b7d8]">Bonus Harvest Yield</span>
                  <span className="font-mono-num font-bold text-[#6ee7b7]">
                    +{curFertSpec.bonusHarvestYieldPct}%
                    {nextFertSpec ? ` → +${nextFertSpec.bonusHarvestYieldPct}%` : ''}
                  </span>
                </div>
              </div>

              {nextFertSpec ? (
                <button
                  type="button"
                  data-testid="homeworld-upgrade-fertility-btn"
                  disabled={
                    !canManage ||
                    alterbits < curFertSpec.upgradeDigibits ||
                    worldCoreTokens < curFertSpec.upgradeCoreTokens
                  }
                  onClick={() =>
                    dispatchTileAction('homeworld_upgrade', coreTx, coreTy, {
                      track: 'fertility',
                    })
                  }
                  className="pixel-btn pixel-btn-emerald w-full disabled:opacity-45 !py-2 !text-[11px] gap-1.5"
                >
                  <span>Upgrade Ground Fertility LV.{nextFertSpec.level}</span>
                  <span>· {formatHudNumber(curFertSpec.upgradeDigibits)}</span>
                  <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>· {formatHudNumber(curFertSpec.upgradeCoreTokens)} CT</span>
                </button>
              ) : (
                <div className="text-center font-pixel text-[10px] text-[#6ee7b7] py-1">
                  MAX GROUND FERTILITY REACHED (LV.25)
                </div>
              )}

              {/* Water Reservoir Sub-System Summary */}
              <div className="rounded-[8px] bg-[#07192e] border border-[#38bdf8]/45 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Droplets className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-pixel text-[10px] text-[#7dd3fc]">
                      WATER RESERVOIR · {formatLitersFromMl(syncedReservoir.storedMl)} /{' '}
                      {formatLitersFromMl(resCapSpec.maxMl)} L ({resFillPct}%)
                    </div>
                    <div className="text-[10px] text-[#96b7d8] font-mono-num">
                      Storage LV.{syncedReservoir.capacityLevel}/50 · Replenish LV.
                      {syncedReservoir.replenishLevel}/50 (+
                      {formatLitersFromMl(resRepSpec.stepMl)} L /{' '}
                      {(resRepSpec.intervalMs / 1000).toFixed(2)}s)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="homeworld-open-reservoir-btn"
                  onClick={onOpenReservoir}
                  className="pixel-btn pixel-btn-primary !py-1.5 !px-3 !text-[10px] shrink-0"
                >
                  Open Reservoir
                </button>
              </div>
            </div>

            {/* TRACK 3: PRODUCTION POWER CAPACITY */}
            <div
              data-testid="homeworld-track-power"
              className="hud-subpanel p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <div>
                    <div className="font-pixel text-[11px] text-[#7dd3fc]">
                      3. PRODUCTION POWER CAPACITY
                    </div>
                    <div className="text-[10px] text-[#96b7d8]">
                      Powers active Matteragen Engines and ATM Machines (1.25 U each).
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-[6px] bg-[#082c4f]/85 border border-[#38bdf8]/60 font-mono-num text-[11px] font-bold text-[#7dd3fc] shrink-0">
                  LV.{powerLevel} / 25
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span className="text-[#96b7d8]">Allocated / Capacity</span>
                  <span className="font-bold text-[#ecf6ff]">
                    {formatPowerUnits(powerSummary.allocatedMilliUnits)} /{' '}
                    {formatPowerUnits(curPowerSpec.maxPowerMilliUnits)} U
                    <span className="text-[#6ee7b7] ml-1.5">
                      ({formatPowerUnits(powerSummary.availableMilliUnits)} U free)
                    </span>
                  </span>
                </div>
                <div className="h-2 rounded-[5px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8] transition-[width] duration-200"
                    style={{ width: `${powerPct}%` }}
                  />
                </div>
              </div>

              {nextPowerSpec ? (
                <button
                  type="button"
                  data-testid="homeworld-upgrade-power-btn"
                  disabled={
                    !canManage ||
                    alterbits < curPowerSpec.upgradeDigibits ||
                    worldCoreTokens < curPowerSpec.upgradeCoreTokens
                  }
                  onClick={() =>
                    dispatchTileAction('homeworld_upgrade', coreTx, coreTy, {
                      track: 'power_capacity',
                    })
                  }
                  className="pixel-btn pixel-btn-primary w-full disabled:opacity-45 !py-2 !text-[11px] gap-1.5"
                >
                  <span>
                    Expand Power to {formatPowerUnits(nextPowerSpec.maxPowerMilliUnits)} U (LV.
                    {nextPowerSpec.level})
                  </span>
                  <span>· {formatHudNumber(curPowerSpec.upgradeDigibits)}</span>
                  <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>· {formatHudNumber(curPowerSpec.upgradeCoreTokens)} CT</span>
                </button>
              ) : (
                <div className="text-center font-pixel text-[10px] text-[#7dd3fc] py-1">
                  MAX POWER CAPACITY REACHED (LV.25)
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'facilities' && (
          <div className="flex flex-col gap-3">
            {/* Live Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="pixel-slot px-2.5 py-2 flex items-center justify-between">
                <span className="text-[#96b7d8]">Power In Use</span>
                <span className="font-mono-num font-bold text-[#7dd3fc]">
                  {formatPowerUnits(powerSummary.allocatedMilliUnits)} /{' '}
                  {formatPowerUnits(powerSummary.maxMilliUnits)} U
                </span>
              </div>
              <div className="pixel-slot px-2.5 py-2 flex items-center justify-between">
                <span className="text-[#96b7d8]">Plowed Plots</span>
                <span className="font-mono-num font-bold text-[#6ee7b7]">
                  {activePlowed} / {curFertSpec.maxPlowedPlots}
                </span>
              </div>
              <div className="pixel-slot px-2.5 py-2 flex items-center justify-between">
                <span className="text-[#96b7d8]">Water Reservoir</span>
                <button
                  type="button"
                  onClick={onOpenReservoir}
                  className="font-mono-num font-bold text-[#38bdf8] hover:underline cursor-pointer"
                >
                  {formatLitersFromMl(syncedReservoir.storedMl)} /{' '}
                  {formatLitersFromMl(resCapSpec.maxMl)} L
                </button>
              </div>
            </div>

            {/* Water Reservoir Row */}
            <div className="hud-subpanel p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Droplets className="w-4 h-4 text-[#38bdf8] shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-[#ecf6ff] truncate">
                    Water Reservoir ({HOMEWORLD_RESERVOIR_MIN_X}..{HOMEWORLD_RESERVOIR_MAX_X},{' '}
                    {HOMEWORLD_RESERVOIR_MIN_Y}..{HOMEWORLD_RESERVOIR_MAX_Y})
                  </div>
                  <div className="text-[10px] text-[#96b7d8] font-mono-num">
                    Storage LV.{syncedReservoir.capacityLevel}/50 · Replenish LV.
                    {syncedReservoir.replenishLevel}/50
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenReservoir}
                className="pixel-btn pixel-btn-primary !py-1 !px-2.5 !text-[10px] shrink-0"
              >
                Manage
              </button>
            </div>

            {/* Placed Matteragen Engines */}
            <div className="hud-subpanel p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-pixel text-[10px] text-[#5eead4]">
                  MATTERAGEN ENGINES ({matteragens.length})
                </span>
                <span className="text-[10px] text-[#96b7d8]">Type 2 Improvable Providers</span>
              </div>
              {matteragens.length === 0 ? (
                <div className="text-[11px] text-[#96b7d8] py-1">
                  No Matteragen Engines placed in this Homeworld yet.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {matteragens.map((eng) => {
                    const status = getProviderStatus(eng);
                    const drawMu = getEffectiveMatteragenPowerMilliUnits(
                      eng.typeId,
                      eng.energeticEfficiencyLevel ?? 1
                    );
                    const name = getItemDef(eng.typeId)?.name ?? 'Matteragen';
                    return (
                      <div
                        key={eng.instanceId ?? `${eng.x},${eng.y}`}
                        className="pixel-slot p-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={getItemIconUrl(eng.typeId)}
                            alt={name}
                            className="w-7 h-7 pixelated shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[#ecf6ff] truncate">
                              {name}{' '}
                              <span className="font-mono-num text-[10px] text-[#96b7d8]">
                                ({eng.x}, {eng.y})
                              </span>
                            </div>
                            <div className="text-[10px] font-mono-num text-[#96b7d8]">
                              {formatPowerUnits(drawMu)} U · Cyc Lv.{eng.cycleEfficiencyLevel ?? 1} ·
                              En Lv.{eng.energeticEfficiencyLevel ?? 1} · Yld Lv.
                              {eng.resourcefulYieldLevel ?? 1}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-1.5 py-0.5 rounded-[5px] border text-[9px] font-mono-num font-bold uppercase ${
                              status === 'ready'
                                ? 'bg-[#052e16]/85 border-[#34d399]/65 text-[#6ee7b7]'
                                : status === 'active'
                                  ? 'bg-[#082c4f]/85 border-[#38bdf8]/60 text-[#7dd3fc]'
                                  : 'bg-[#1e293b]/85 border-[#64748b]/60 text-[#cbd5e1]'
                            }`}
                          >
                            {status}
                          </span>
                          <button
                            type="button"
                            onClick={() => onInspectTileCoords(eng.x, eng.y)}
                            className="pixel-btn pixel-btn-primary !py-1 !px-2 !text-[10px]"
                          >
                            Manage
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Placed ATM Machines */}
            <div className="hud-subpanel p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-pixel text-[10px] text-[#fde68a]">
                  ATM MACHINES ({atms.length})
                </span>
                <span className="text-[10px] text-[#96b7d8]">
                  Type 1 Generalized Providers ({formatPowerUnits(ATM_POWER_MILLI_UNITS)} U each)
                </span>
              </div>
              {atms.length === 0 ? (
                <div className="text-[11px] text-[#96b7d8] py-1">
                  No ATM Machines placed in this Homeworld yet.
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {atms.map((atm) => {
                    const status = getProviderStatus(atm);
                    return (
                      <div
                        key={`${atm.x},${atm.y}`}
                        className="pixel-slot p-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={getItemIconUrl(ITEM_IDS.ATM_MACHINE)}
                            alt="ATM Machine"
                            className="w-7 h-7 pixelated shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[#ecf6ff]">
                              ATM Machine{' '}
                              <span className="font-mono-num text-[10px] text-[#96b7d8]">
                                ({atm.x}, {atm.y})
                              </span>
                            </div>
                            <div className="text-[10px] font-mono-num text-[#96b7d8]">
                              Draw: {formatPowerUnits(ATM_POWER_MILLI_UNITS)} U while active
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-1.5 py-0.5 rounded-[5px] border text-[9px] font-mono-num font-bold uppercase ${
                              status === 'ready'
                                ? 'bg-[#052e16]/85 border-[#34d399]/65 text-[#6ee7b7]'
                                : status === 'active'
                                  ? 'bg-[#082c4f]/85 border-[#38bdf8]/60 text-[#7dd3fc]'
                                  : 'bg-[#3b0b12]/85 border-[#f87171]/60 text-[#fca5a5]'
                            }`}
                          >
                            {status}
                          </span>
                          <button
                            type="button"
                            onClick={() => onInspectTileCoords(atm.x, atm.y)}
                            className="pixel-btn pixel-btn-primary !py-1 !px-2 !text-[10px]"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AlteriaWindow>
  );
};

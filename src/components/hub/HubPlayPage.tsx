import React, { useMemo } from 'react';
import { ArrowRight, Globe, Star } from 'lucide-react';
import type { FrontPageAnnouncementResolution, GameAnnouncement } from '../../game/announcements.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { UserRole, WorldSummary } from '../../game/network.ts';
import type { EquippedWearables } from '../../game/pixelArt.ts';
import { FrontPageBannerSlot } from '../FrontPageBannerSlot.tsx';
import { RoleBadgeIcon } from '../hud/RoleBadgeIcon.tsx';
import { HubAvatarStage } from './HubAvatarStage.tsx';
import { buildQuickReturnWorlds, computeSafeProgressPct } from './hubLogic.ts';

export interface HubPlayPageProps {
  playerName: string;
  role: UserRole;
  level: number;
  xp: number;
  nextXp: number;
  ownedWorldName: string | null;
  equipped: EquippedWearables;
  worlds: readonly WorldSummary[];
  favoriteWorlds: readonly string[];
  recentWorlds: readonly string[];
  connected: boolean;
  isAdmin: boolean;
  compactLandscape: boolean;
  compactWidth?: boolean;
  quickTravelLimit?: number;
  frontPageResolution: FrontPageAnnouncementResolution;
  onEnterWorld: (worldName: string) => void;
  onOpenWorldsPage: () => void;
  onOpenProfile?: () => void;
  onViewAnnouncement: (ann: GameAnnouncement) => void;
  onOpenAssignModal: () => void;
  onOpenStudio: () => void;
  onUiClick: () => void;
}

export const HubPlayPage: React.FC<HubPlayPageProps> = ({
  playerName,
  role,
  level,
  xp,
  nextXp,
  ownedWorldName,
  equipped,
  worlds,
  favoriteWorlds,
  recentWorlds,
  connected,
  isAdmin,
  compactLandscape,
  compactWidth = false,
  quickTravelLimit = 4,
  frontPageResolution,
  onEnterWorld,
  onOpenWorldsPage,
  onOpenProfile,
  onViewAnnouncement,
  onOpenAssignModal,
  onOpenStudio,
  onUiClick,
}) => {
  const nexusSummary = useMemo(
    () => worlds.find((w) => w.name.toUpperCase() === 'NEXUS') ?? null,
    [worlds]
  );

  const homeSummary = useMemo(() => {
    if (!ownedWorldName) return null;
    const upper = ownedWorldName.toUpperCase();
    return worlds.find((w) => w.name.toUpperCase() === upper) ?? null;
  }, [worlds, ownedWorldName]);

  const quickWorlds = useMemo(
    () =>
      buildQuickReturnWorlds({
        recentWorlds,
        favoriteWorlds,
        worlds,
        ownedWorldName,
        limit: quickTravelLimit,
      }),
    [recentWorlds, favoriteWorlds, worlds, ownedWorldName, quickTravelLimit]
  );

  const xpPct = computeSafeProgressPct(xp, nextXp);

  return (
    <section
      data-testid="hub-panel-play"
      aria-label="Play & Explore"
      className={`flex-1 min-h-0 overflow-hidden ${
        compactLandscape
          ? 'p-2 grid grid-cols-12 gap-2.5'
          : compactWidth
            ? 'p-2.5 flex flex-col gap-2.5'
            : 'p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4'
      }`}
    >
      {/* LEFT PRIMARY COLUMN: Explorer Stage + Primary Realm Launchers + Quick Return */}
      <div
        className={`${
          compactLandscape ? 'col-span-7' : compactWidth ? '' : 'lg:col-span-7'
        } flex flex-col ${
          compactLandscape ? 'gap-2 justify-between' : compactWidth ? 'gap-2 shrink-0' : 'gap-3 sm:gap-3.5 justify-between'
        } min-w-0 min-h-0`}
      >
        {/* Explorer Greeting & Live Avatar Card */}
        <div
          className={`hub-stagger-1 ${
            isAdmin ? 'hub-surface-admin' : 'hub-surface'
          } ${compactLandscape ? 'p-2 gap-2.5' : compactWidth ? 'p-2.5 gap-2.5' : 'p-3 sm:p-4 gap-3 sm:gap-4'} flex items-center shrink-0`}
        >
          <button
            type="button"
            onClick={() => {
              onUiClick();
              onOpenProfile?.();
            }}
            aria-label="Open Explorer Profile"
            className="hub-press-btn shrink-0 rounded-[11px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
          >
            <HubAvatarStage
              equipped={equipped}
              isAdmin={isAdmin}
              size={compactLandscape || compactWidth ? 'sm' : 'md'}
            />
          </button>

          <div className="min-w-0 flex-1 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#96b7d8] flex-wrap">
              <RoleBadgeIcon
                kind={isAdmin ? 'admin' : ownedWorldName ? 'owner' : 'guest'}
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
              />
              <span className={isAdmin ? 'text-[#fde68a] font-semibold' : 'text-[#bae6fd] font-semibold'}>
                {isAdmin ? 'Administrator' : 'Explorer'}
              </span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span className="font-mono-num tabular-nums text-[#ecf6ff] font-bold">
                Lv.{formatHudNumber(level)}
              </span>
              {ownedWorldName && (
                <>
                  <span aria-hidden="true" className="opacity-45">
                    ·
                  </span>
                  <span className="text-[#6ee7b7] truncate">Home: {ownedWorldName}</span>
                </>
              )}
            </div>

            <h1
              data-testid="hub-welcome-title"
              className={`alteria-font-art ${
                compactLandscape
                  ? 'text-sm sm:text-base'
                  : compactWidth
                    ? 'text-lg'
                    : 'text-xl sm:text-2xl lg:text-[26px]'
              } text-[#ecf6ff] leading-tight truncate`}
            >
              Welcome, <span className={isAdmin ? 'text-[#fde047]' : 'text-[#7dd3fc]'}>{playerName}</span>
            </h1>

            {/* Compact Account XP Bar */}
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 sm:h-2 rounded-full bg-[#040a18] border border-[#36628f]/45 overflow-hidden">
                <div
                  className={`hub-bar-reveal h-full rounded-full ${
                    isAdmin
                      ? 'bg-gradient-to-r from-[#d97706] via-[#f5b942] to-[#fde047]'
                      : 'bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[#7dd3fc]'
                  }`}
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono-num tabular-nums text-[#96b7d8] shrink-0">
                {formatHudNumber(xp)} / {formatHudNumber(nextXp)} XP
              </span>
            </div>
          </div>
        </div>

        {/* Primary Launch Deck: Nexus Station & Home World */}
        <div
          data-testid="hub-world-visit-row"
          className={`hub-stagger-2 grid grid-cols-2 ${compactLandscape ? 'gap-2' : 'gap-2.5 sm:gap-3'} shrink-0`}
        >
          {/* Nexus Station Launch Card */}
          <button
            type="button"
            data-testid="mode-nexus"
            disabled={!connected}
            onClick={() => {
              onUiClick();
              onEnterWorld('NEXUS');
            }}
            className={`hub-launch-card group ${
              compactLandscape
                ? 'min-h-[78px] p-2.5 gap-1.5'
                : compactWidth
                  ? 'min-h-[86px] p-2.5 gap-2'
                  : 'min-h-[108px] p-3.5 sm:p-4 gap-2.5'
            } w-full rounded-[12px] border-2 border-[#38bdf8] bg-gradient-to-b from-[#0e3263]/95 to-[#061634]/96 shadow-[inset_0_2px_0_rgba(186,230,253,0.34),0_6px_22px_rgba(2,10,28,0.68)] hover:border-[#7dd3fc] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer flex flex-col justify-between text-left focus-visible:outline-2 focus-visible:outline-[#7dd3fc]`}
          >
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <svg
                  viewBox="0 0 16 16"
                  shapeRendering="crispEdges"
                  className={`${compactLandscape || compactWidth ? 'w-6 h-6' : 'w-8 h-8'} shrink-0 pixelated`}
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="12" height="12" fill="#061634" />
                  <rect x="6" y="1" width="4" height="2" fill="#38bdf8" />
                  <rect x="4" y="3" width="8" height="2" fill="#67e8f9" />
                  <rect x="3" y="5" width="10" height="6" fill="#0e7490" />
                  <rect x="5" y="5" width="6" height="6" fill="#38bdf8" />
                  <rect x="7" y="6" width="2" height="4" fill="#e0f2fe" />
                  <rect x="6" y="11" width="4" height="2" fill="#fde047" />
                  <rect x="2" y="13" width="12" height="2" fill="#38bdf8" />
                </svg>
                <div className="min-w-0">
                  <span
                    className={`alteria-font-art ${
                      compactLandscape || compactWidth ? 'text-xs' : 'text-sm sm:text-base'
                    } text-[#ecf6ff] leading-tight block truncate`}
                  >
                    Nexus Station
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-[#93c5fd] block truncate mt-0.5">
                    Public Hub
                  </span>
                </div>
              </div>
              {!(compactLandscape || compactWidth) && (
                <span className="px-2.5 py-1 text-[11px] rounded-[7px] bg-[#0ea5e9]/25 border border-[#38bdf8]/80 font-pixel text-[#e0f2fe] group-hover:bg-[#38bdf8] group-hover:text-[#041022] transition-colors shrink-0 whitespace-nowrap">
                  Enter →
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-[#96b7d8] border-t border-[#38bdf8]/20 pt-1.5">
              <span className="font-mono-num tabular-nums text-[#bae6fd] truncate">
                {formatHudNumber(nexusSummary?.playerCount ?? 0)} live
              </span>
              {compactLandscape || compactWidth ? (
                <span className="px-1.5 py-0.5 text-[9.5px] rounded-[6px] bg-[#0ea5e9]/25 border border-[#38bdf8]/80 font-pixel text-[#e0f2fe] group-hover:bg-[#38bdf8] group-hover:text-[#041022] transition-colors shrink-0 whitespace-nowrap">
                  Enter →
                </span>
              ) : (
                <span className="text-[#7dd3fc] font-medium hidden sm:inline">Primary Realm</span>
              )}
            </div>
          </button>

          {/* Home World Launch Card */}
          <button
            type="button"
            data-testid="mode-my-world"
            disabled={!connected}
            onClick={() => {
              onUiClick();
              onEnterWorld(ownedWorldName || 'NEXUS');
            }}
            className={`hub-launch-card group ${
              compactLandscape
                ? 'min-h-[78px] p-2.5 gap-1.5'
                : compactWidth
                  ? 'min-h-[86px] p-2.5 gap-2'
                  : 'min-h-[108px] p-3.5 sm:p-4 gap-2.5'
            } w-full rounded-[12px] border-2 border-[#34d399] bg-gradient-to-b from-[#093d30]/95 to-[#041d17]/96 shadow-[inset_0_2px_0_rgba(167,243,208,0.34),0_6px_22px_rgba(2,14,18,0.68)] hover:border-[#6ee7b7] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer flex flex-col justify-between text-left focus-visible:outline-2 focus-visible:outline-[#6ee7b7]`}
          >
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <svg
                  viewBox="0 0 16 16"
                  shapeRendering="crispEdges"
                  className={`${compactLandscape || compactWidth ? 'w-6 h-6' : 'w-8 h-8'} shrink-0 pixelated`}
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="12" height="12" fill="#041c17" />
                  <rect x="7" y="2" width="2" height="2" fill="#a7f3d0" />
                  <rect x="5" y="4" width="6" height="2" fill="#34d399" />
                  <rect x="3" y="6" width="10" height="2" fill="#10b981" />
                  <rect x="4" y="8" width="8" height="5" fill="#065f46" />
                  <rect x="6" y="9" width="4" height="4" fill="#fde047" />
                  <rect x="2" y="13" width="12" height="2" fill="#34d399" />
                </svg>
                <div className="min-w-0">
                  <span
                    className={`alteria-font-art ${
                      compactLandscape || compactWidth ? 'text-xs' : 'text-sm sm:text-base'
                    } text-[#ecfdf5] leading-tight block truncate`}
                  >
                    {ownedWorldName ? ownedWorldName : 'Home World'}
                  </span>
                  <span className="text-[10px] sm:text-[11px] text-[#6ee7b7] block truncate mt-0.5">
                    {ownedWorldName ? 'Private Homeworld' : 'Claim in Nexus'}
                  </span>
                </div>
              </div>
              {!(compactLandscape || compactWidth) && (
                <span
                  data-testid="mode-my-world-enter-btn"
                  className="px-2.5 py-1 text-[11px] rounded-[7px] bg-[#10b981]/25 border border-[#34d399]/80 font-pixel text-[#d1fae5] group-hover:bg-[#34d399] group-hover:text-[#031a14] transition-colors shrink-0 whitespace-nowrap"
                >
                  {ownedWorldName ? 'Visit →' : 'Start →'}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-[#86efac]/80 border-t border-[#34d399]/20 pt-1.5">
              <span className="font-mono-num tabular-nums truncate">
                {ownedWorldName
                  ? `${formatHudNumber(homeSummary?.playerCount ?? 0)} inside`
                  : 'WorldCore ready'}
              </span>
              {compactLandscape || compactWidth ? (
                <span
                  data-testid="mode-my-world-enter-btn"
                  className="px-1.5 py-0.5 text-[9.5px] rounded-[6px] bg-[#10b981]/25 border border-[#34d399]/80 font-pixel text-[#d1fae5] group-hover:bg-[#34d399] group-hover:text-[#031a14] transition-colors shrink-0 whitespace-nowrap"
                >
                  {ownedWorldName ? 'Visit →' : 'Start →'}
                </span>
              ) : (
                <span className="text-[#a7f3d0] font-medium hidden sm:inline">
                  {ownedWorldName ? 'Owned Realm' : 'Begin in Nexus'}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Quick Return Worlds + Utility Row */}
        <div
          className={`hub-stagger-3 hub-surface ${
            compactLandscape ? 'p-2 gap-1.5' : 'p-2.5 sm:p-4 gap-2'
          } flex flex-col shrink-0`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38bdf8] shrink-0" />
              <h2 className="font-pixel text-[11px] sm:text-sm text-[#ecf6ff] truncate">
                Quick Travel
              </h2>
            </div>
            <button
              type="button"
              data-testid="hub-play-browse-worlds-btn"
              onClick={() => {
                onUiClick();
                onOpenWorldsPage();
              }}
              className="hub-press-btn text-[11px] sm:text-xs font-pixel text-[#7dd3fc] hover:text-[#bae6fd] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>All Realms</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {quickWorlds.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {quickWorlds.map((w) => (
                <button
                  key={w.name}
                  type="button"
                  disabled={!connected}
                  onClick={() => {
                    onUiClick();
                    onEnterWorld(w.name);
                  }}
                  className={`hub-press-btn ${
                    compactLandscape ? 'min-h-[38px] px-2.5 py-1' : 'min-h-[42px] px-3 py-1.5'
                  } rounded-[9px] border border-[#36628f]/65 bg-[#061128]/90 hover:border-[#38bdf8] hover:bg-[#0c2146]/90 flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-50`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      {w.isFavorite && (
                        <Star className="w-3 h-3 text-[#facc15] fill-[#facc15] shrink-0" />
                      )}
                      <span className="font-pixel text-[11px] sm:text-xs text-[#ecf6ff] truncate">
                        {w.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono-num tabular-nums text-[#96b7d8]">
                      {w.playerCount} online
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-[9px] border border-[#36628f]/45 bg-[#061024]/80 px-3 py-2 text-[11px] text-[#96b7d8]">
              <span className="truncate">Browse public &amp; guest-permitted realms.</span>
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  onOpenWorldsPage();
                }}
                className="hub-press-btn alteria-utility-btn !px-2.5 !py-1 !text-[11px] whitespace-nowrap shrink-0"
              >
                Worlds Directory
              </button>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SPOTLIGHT COLUMN: Front-Page Announcement Banner */}
      <div
        className={`hub-stagger-2 ${
          compactLandscape ? 'col-span-5' : compactWidth ? 'flex-1 min-h-0' : 'lg:col-span-5 min-h-0'
        } flex flex-col min-w-0`}
      >
        <FrontPageBannerSlot
          announcement={frontPageResolution.announcement}
          isAutoFallback={frontPageResolution.isAutoFallback}
          isAdmin={isAdmin}
          compactLandscape={compactLandscape}
          compactWidth={compactWidth}
          onViewAnnouncement={(ann) => {
            onUiClick();
            onViewAnnouncement(ann);
          }}
          onOpenAssignModal={() => {
            onUiClick();
            onOpenAssignModal();
          }}
          onOpenStudio={() => {
            onUiClick();
            onOpenStudio();
          }}
        />
      </div>
    </section>
  );
};

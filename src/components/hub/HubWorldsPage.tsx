import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Globe,
  Home,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { formatHudNumber } from '../../game/format.ts';
import type { WorldSummary } from '../../game/network.ts';
import {
  buildHubWorldRows,
  HUB_WORLDS_VIEW_ORDER,
  paginateItems,
  resolveSlideDirection,
  type HubWorldRow,
  type HubWorldsViewId,
  type SlideDirection,
} from './hubLogic.ts';

export interface HubWorldsPageProps {
  worlds: readonly WorldSummary[];
  favoriteWorlds: readonly string[];
  recentWorlds: readonly string[];
  ownedWorldName: string | null;
  connected: boolean;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  pageSize?: number;
  onEnterWorld: (worldName: string) => void;
  onRefreshWorlds: () => void;
  onToggleFavoriteWorld: (worldName: string) => void;
  onUiClick: () => void;
}

const WORLDS_TABS: ReadonlyArray<{
  id: HubWorldsViewId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'live', label: 'Permitted', icon: Compass },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'recent', label: 'Recent', icon: Clock },
];

function getAccessBadgeMeta(world: HubWorldRow): {
  label: string;
  badgeClass: string;
  Icon: React.FC<{ className?: string }>;
} {
  switch (world.accessKind) {
    case 'nexus':
      return {
        label: 'System Nexus',
        badgeClass: 'bg-[#082f49]/90 border-[#38bdf8]/75 text-[#7dd3fc]',
        Icon: ShieldCheck,
      };
    case 'home':
      return {
        label: world.publicAccess ? 'Homeworld · Public' : 'Private Homeworld',
        badgeClass: 'bg-[#052e22]/90 border-[#34d399]/75 text-[#6ee7b7]',
        Icon: Home,
      };
    case 'guest':
      return {
        label: 'Guest Entry · Private',
        badgeClass: 'bg-[#2a173d]/90 border-[#c084fc]/75 text-[#e9d5ff]',
        Icon: KeyRound,
      };
    default:
      return {
        label: 'Open to Public',
        badgeClass: 'bg-[#0a2542]/90 border-[#60a5fa]/70 text-[#bae6fd]',
        Icon: Globe,
      };
  }
}

export const HubWorldsPage: React.FC<HubWorldsPageProps> = ({
  worlds,
  favoriteWorlds,
  recentWorlds,
  ownedWorldName,
  connected,
  compactLandscape = false,
  compactWidth = false,
  pageSize = 6,
  onEnterWorld,
  onRefreshWorlds,
  onToggleFavoriteWorld,
  onUiClick,
}) => {
  const [activeView, setActiveView] = useState<HubWorldsViewId>('live');
  const [slideDir, setSlideDir] = useState<SlideDirection>('right');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSlideDir, setPageSlideDir] = useState<SlideDirection>('right');
  const [refreshSpinSeq, setRefreshSpinSeq] = useState(0);
  const [starredPopName, setStarredPopName] = useState<{ name: string; seq: number } | null>(null);

  const handleSwitchView = (next: HubWorldsViewId) => {
    if (next === activeView) return;
    onUiClick();
    setSlideDir(resolveSlideDirection(HUB_WORLDS_VIEW_ORDER, activeView, next));
    setActiveView(next);
    setCurrentPage(1);
  };

  const handleRefresh = () => {
    onUiClick();
    setRefreshSpinSeq((s) => s + 1);
    onRefreshWorlds();
  };

  const handleFavoriteToggle = (name: string) => {
    onUiClick();
    setStarredPopName((prev) => ({ name, seq: (prev?.seq ?? 0) + 1 }));
    onToggleFavoriteWorld(name);
  };

  const liveRowsCount = useMemo(
    () =>
      buildHubWorldRows({
        view: 'live',
        worlds,
        favoriteWorlds,
        recentWorlds,
        ownedWorldName,
      }).length,
    [worlds, favoriteWorlds, recentWorlds, ownedWorldName]
  );

  const favRowsCount = useMemo(
    () =>
      buildHubWorldRows({
        view: 'favorites',
        worlds,
        favoriteWorlds,
        recentWorlds,
        ownedWorldName,
      }).length,
    [worlds, favoriteWorlds, recentWorlds, ownedWorldName]
  );

  const recentRowsCount = useMemo(
    () =>
      buildHubWorldRows({
        view: 'recent',
        worlds,
        favoriteWorlds,
        recentWorlds,
        ownedWorldName,
      }).length,
    [worlds, favoriteWorlds, recentWorlds, ownedWorldName]
  );

  const rows = useMemo(
    () =>
      buildHubWorldRows({
        view: activeView,
        worlds,
        favoriteWorlds,
        recentWorlds,
        ownedWorldName,
      }),
    [activeView, worlds, favoriteWorlds, recentWorlds, ownedWorldName]
  );

  const paginated = useMemo(
    () => paginateItems(rows, currentPage, pageSize),
    [rows, currentPage, pageSize]
  );

  useEffect(() => {
    if (paginated.page !== currentPage) {
      setCurrentPage(paginated.page);
    }
  }, [paginated.page, currentPage]);

  const handlePageStep = (delta: -1 | 1) => {
    const next = Math.max(1, Math.min(paginated.totalPages, paginated.page + delta));
    if (next === paginated.page) return;
    onUiClick();
    setPageSlideDir(delta > 0 ? 'right' : 'left');
    setCurrentPage(next);
  };

  const activeIdx = HUB_WORLDS_VIEW_ORDER.indexOf(activeView);

  return (
    <section
      data-testid="hub-panel-worlds"
      aria-label="Worlds Directory"
      className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
        compactLandscape ? 'p-2 gap-2' : compactWidth ? 'p-2.5 gap-2' : 'p-3 sm:p-5 gap-3'
      }`}
    >
      {/* Persistent Top Control Strip: Permitted Worlds Header + Refresh + Segmented Switcher */}
      <div
        className={`hub-stagger-1 hub-surface ${
          compactLandscape ? 'p-2 gap-1.5' : 'p-3 sm:p-3.5 gap-2.5'
        } flex flex-col shrink-0`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1
              className={`alteria-font-art ${
                compactLandscape ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
              } text-[#ecf6ff] leading-tight truncate`}
            >
              Worlds Directory
            </h1>
            {!compactLandscape && (
              <p className="text-[11px] sm:text-xs text-[#96b7d8] truncate">
                System Nexus, your Private Homeworld, Open to Public worlds, and Guest Entry realms
              </p>
            )}
          </div>
          <button
            type="button"
            data-testid="hub-worlds-refresh-btn"
            onClick={handleRefresh}
            className={`hub-press-btn alteria-utility-btn ${
              compactLandscape ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[38px] px-3 text-xs'
            } flex items-center gap-1.5 whitespace-nowrap shrink-0`}
          >
            <RefreshCw
              key={`spin-${refreshSpinSeq}`}
              className={`w-3.5 h-3.5 ${refreshSpinSeq > 0 ? 'hub-orbit-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Segmented Internal Category Switcher with Gliding Highlight */}
        <div
          role="tablist"
          aria-label="World Directory Views"
          data-testid="hub-worlds-subtabs"
          className="relative grid grid-cols-3 p-1 rounded-[10px] bg-[#050d20]/90 border border-[#36628f]/45"
        >
          <span
            aria-hidden="true"
            className="hub-segment-pill pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-[8px] bg-[#0ea5e9]/25 border border-[#38bdf8]/80 shadow-[inset_0_1px_0_rgba(186,230,253,0.3)]"
            style={{ transform: `translate3d(${activeIdx * 100}%, 0, 0)` }}
          />
          {WORLDS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            const count =
              tab.id === 'live'
                ? liveRowsCount
                : tab.id === 'favorites'
                  ? favRowsCount
                  : recentRowsCount;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`hub-worlds-tab-${tab.id}`}
                onClick={() => handleSwitchView(tab.id)}
                className={`relative z-10 ${
                  compactLandscape
                    ? 'min-h-[32px] px-1.5 py-1 text-[10.5px] gap-1.5'
                    : compactWidth
                      ? 'min-h-[36px] px-1 py-1 text-[10px] gap-1'
                      : 'min-h-[38px] px-2 py-1.5 text-[11px] sm:text-xs gap-1.5'
                } rounded-[8px] font-pixel flex items-center justify-center cursor-pointer whitespace-nowrap transition-colors ${
                  active ? 'text-[#f0f9ff]' : 'text-[#96b7d8] hover:text-[#ecf6ff]'
                }`}
              >
                {(!compactWidth || compactLandscape) && (
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'hub-nav-icon-pop' : ''}`} />
                )}
                <span className="truncate">{tab.label}</span>
                <span className="font-mono-num tabular-nums text-[10px] opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Single-Frame Animated View Stage (Zero Vertical Scroll) */}
      <div
        key={`${activeView}-${slideDir}`}
        data-testid={`hub-worlds-view-${activeView}`}
        className={`flex-1 min-h-0 overflow-hidden flex flex-col justify-between gap-2 ${
          slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
        }`}
      >
        {rows.length === 0 ? (
          <div className="flex-1 min-h-0 hub-surface p-5 text-center flex flex-col items-center justify-center gap-2">
            <p className="font-pixel text-sm text-[#bae6fd]">
              {activeView === 'favorites'
                ? 'No permitted favorite realms saved yet.'
                : activeView === 'recent'
                  ? 'No permitted recently visited realms yet.'
                  : 'No worlds available.'}
            </p>
            <p className="text-xs text-[#96b7d8] max-w-md">
              {activeView === 'favorites'
                ? 'Star any permitted realm in Permitted to keep it pinned here for one-tap access.'
                : 'Enter System Nexus, your Homeworld, an Open to Public realm, or a Guest Entry realm.'}
            </p>
            {activeView !== 'live' && (
              <button
                type="button"
                onClick={() => handleSwitchView('live')}
                className="hub-press-btn alteria-utility-btn min-h-[38px] px-4 text-xs mt-1"
              >
                Browse Permitted Worlds
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              key={`${activeView}-p${paginated.page}-${pageSlideDir}`}
              className={`grid ${
                compactLandscape ? 'grid-cols-2 gap-2' : 'grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3'
              } content-start min-h-0 overflow-hidden ${
                pageSlideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
              }`}
            >
              {paginated.pageItems.map((world) => {
                const isPopping = starredPopName?.name === world.name;
                const badge = getAccessBadgeMeta(world);
                const BadgeIcon = badge.Icon;
                const ownerSubtitle = world.isNexus
                  ? 'Central Hub'
                  : world.isHome
                    ? 'Your Sanctuary'
                    : world.ownerName
                      ? `Owner: ${world.ownerName}`
                      : 'Community Realm';

                return (
                  <div
                    key={world.name}
                    data-testid={`hub-world-card-${world.name}`}
                    className={`hub-surface ${
                      compactLandscape ? 'p-2.5 gap-2' : compactWidth ? 'p-2.5 gap-2' : 'p-3 sm:p-3.5 gap-2.5'
                    } flex items-center justify-between transition-colors ${
                      world.isNexus
                        ? 'border-[#38bdf8]/75'
                        : world.isHome
                          ? 'border-[#34d399]/75'
                          : world.accessKind === 'guest'
                            ? 'border-[#c084fc]/70'
                            : 'hover:border-[#5aa3dc]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span
                          className={`alteria-font-art ${
                            compactLandscape ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                          } text-[#ecf6ff] truncate`}
                        >
                          {world.name}
                        </span>
                        <span
                          data-testid={`hub-world-access-badge-${world.name}`}
                          className={`px-1.5 py-0.5 rounded-[5px] border text-[9px] font-bold inline-flex items-center gap-1 shrink-0 ${badge.badgeClass}`}
                        >
                          <BadgeIcon className="w-2.5 h-2.5 shrink-0" />
                          <span>{badge.label}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#96b7d8] truncate">
                        <span className="truncate">{ownerSubtitle}</span>
                        <span aria-hidden="true" className="opacity-45">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-num tabular-nums text-[#bae6fd] shrink-0">
                          <Users className="w-3 h-3 text-[#38bdf8]" />
                          {formatHudNumber(world.playerCount)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`hub-world-fav-${world.name}`}
                        aria-label={
                          world.isFavorite
                            ? `Remove ${world.name} from favorites`
                            : `Add ${world.name} to favorites`
                        }
                        aria-pressed={world.isFavorite}
                        onClick={() => handleFavoriteToggle(world.name)}
                        className={`hub-press-btn ${
                          compactLandscape ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
                        } rounded-[9px] border flex items-center justify-center cursor-pointer ${
                          world.isFavorite
                            ? 'border-[#facc15]/75 bg-[#3b2608]/85 text-[#fde047]'
                            : 'border-[#36628f]/60 bg-[#061128]/85 text-[#8db2d6] hover:text-[#fde047] hover:border-[#facc15]/55'
                        }`}
                      >
                        <Star
                          key={isPopping ? `star-${starredPopName.seq}` : 'star-idle'}
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${world.isFavorite ? 'fill-[#facc15]' : ''} ${
                            isPopping ? 'hub-star-pop' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        data-testid={`hub-world-enter-${world.name}`}
                        disabled={!connected}
                        onClick={() => {
                          onUiClick();
                          onEnterWorld(world.name);
                        }}
                        className={`hub-press-btn ${
                          compactLandscape ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 text-xs'
                        } rounded-[9px] border font-pixel inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                          world.isHome
                            ? 'border-[#34d399]/80 bg-[#094435] hover:bg-[#0d5a46] text-[#d1fae5]'
                            : world.accessKind === 'guest'
                              ? 'border-[#c084fc]/80 bg-[#321a4c] hover:bg-[#442366] text-[#f3e8ff]'
                              : 'border-[#38bdf8]/80 bg-[#0d3566] hover:bg-[#114585] text-[#e0f2fe]'
                        }`}
                      >
                        <span>Enter</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Single-Frame Pagination Footer */}
            <div
              data-testid="hub-worlds-pagination"
              className={`shrink-0 hub-surface ${
                compactLandscape ? 'px-2.5 py-1' : 'px-3 py-2'
              } flex items-center justify-between gap-2`}
            >
              <span className="text-[10.5px] sm:text-xs font-mono-num tabular-nums text-[#96b7d8]">
                {paginated.totalItems} {paginated.totalItems === 1 ? 'realm' : 'realms'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="hub-worlds-prev-page"
                  disabled={!paginated.hasPrev}
                  onClick={() => handlePageStep(-1)}
                  className="hub-press-btn alteria-utility-btn !min-h-[30px] !px-2.5 !py-1 !text-[11px] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="px-2 font-mono-num tabular-nums text-[11px] font-bold text-[#bae6fd]">
                  {paginated.page} / {paginated.totalPages}
                </span>
                <button
                  type="button"
                  data-testid="hub-worlds-next-page"
                  disabled={!paginated.hasNext}
                  onClick={() => handlePageStep(1)}
                  className="hub-press-btn alteria-utility-btn !min-h-[30px] !px-2.5 !py-1 !text-[11px] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

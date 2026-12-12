import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  RefreshCw,
  Settings,
  Shield,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  Vibrate,
  Gamepad2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ACHIEVEMENTS, type PlayerStatKey } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot, UserRole } from '../../game/network.ts';
import type { EquippedWearables } from '../../game/pixelArt.ts';
import { masteryXpForNextLevel } from '../../game/rules.ts';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { MasteryCoinMedallionIcon } from '../hud/masteryCoinIcons.tsx';
import { SegmentedExperienceBar } from '../hud/profileHudTextures.tsx';
import { ProfileGearQuickView } from '../hud/ProfileGearQuickView.tsx';
import { RoleBadgeIcon } from '../hud/RoleBadgeIcon.tsx';
import { HubAvatarStage } from './HubAvatarStage.tsx';
import {
  computeSafeProgressPct,
  countReadyAchievements,
  evaluateHubAchievements,
  filterHubAchievements,
  HUB_ACHIEVEMENT_FILTER_ORDER,
  HUB_PROFILE_VIEW_ORDER,
  paginateItems,
  resolveSlideDirection,
  type HubAchievementFilterId,
  type HubProfileViewId,
  type SlideDirection,
} from './hubLogic.ts';

export interface HubProfilePageProps {
  playerName: string;
  role: UserRole;
  level: number;
  xp: number;
  nextXp: number;
  gems: number;
  alterbits: number;
  pixobytes: number;
  ownedWorldName: string | null;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  gameConfig: GameConfig;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  connected: boolean;
  muted: boolean;
  hapticsEnabled: boolean;
  touchEnabled: boolean;
  isPortrait: boolean;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  achievementsPageSize?: number;
  wardrobeAssignPageSize?: number;
  isAdmin: boolean;
  onEquipWearable: (itemId: number) => void;
  onClaimAchievement: (achievementId: string) => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onToggleTouch: () => void;
  onReconnectNow: () => void;
  onOpenStudio: () => void;
  onOpenAssignModal: () => void;
  onSignOut: () => void;
  onUiClick: () => void;
}

const PROFILE_VIEWS: ReadonlyArray<{
  id: HubProfileViewId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'wardrobe', label: 'Wardrobe', icon: Shirt },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ACHIEVEMENT_FILTER_LABELS: Record<HubAchievementFilterId, string> = {
  all: 'All',
  ready: 'Ready',
  in_progress: 'In Progress',
  claimed: 'Claimed',
};

const AnimatedToggleRow: React.FC<{
  testId: string;
  label: string;
  description: string;
  checked: boolean;
  compact?: boolean;
  icon: React.ReactNode;
  onToggle: () => void;
}> = ({ testId, label, description, checked, compact = false, icon, onToggle }) => (
  <div
    className={`rounded-[10px] border border-[#36628f]/50 bg-[#061128]/88 ${
      compact ? 'px-2.5 py-1.5 gap-2' : 'px-3 py-2 sm:px-3.5 sm:py-2.5 gap-3'
    } flex items-center justify-between`}
  >
    <div className="flex items-center gap-2 min-w-0">
      <span
        className={`${
          compact ? 'w-7 h-7' : 'w-7 h-7 sm:w-8 sm:h-8'
        } rounded-[8px] border border-[#36628f]/55 bg-[#0a1c3d] flex items-center justify-center text-[#7dd3fc] shrink-0`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className={`${compact ? 'text-[11px]' : 'text-xs sm:text-sm'} font-semibold text-[#ecf6ff] leading-tight truncate`}>
          {label}
        </div>
        {!compact && (
          <div className="text-[10.5px] sm:text-[11px] text-[#96b7d8] mt-0.5 leading-snug truncate">
            {description}
          </div>
        )}
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={onToggle}
      className={`hub-toggle-track relative shrink-0 w-11 h-6 rounded-full border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
        checked
          ? 'bg-[#0ea5e9]/35 border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
          : 'bg-[#09152b] border-[#36628f]/65'
      }`}
    >
      <span
        aria-hidden="true"
        className={`hub-toggle-thumb block w-4 h-4 rounded-full shadow-sm ${
          checked
            ? 'translate-x-[22px] bg-[#7dd3fc]'
            : 'translate-x-[3px] bg-[#64748b]'
        }`}
      />
    </button>
  </div>
);

export const HubProfilePage: React.FC<HubProfilePageProps> = ({
  playerName,
  role,
  level,
  xp,
  nextXp,
  gems,
  alterbits,
  pixobytes,
  ownedWorldName,
  cropMasteryXp,
  cropMasteryLevel,
  farmablockMasteryXp,
  farmablockMasteryLevel,
  gameConfig,
  inventory,
  equipped,
  stats,
  claimedAchievements,
  connected,
  muted,
  hapticsEnabled,
  touchEnabled,
  isPortrait,
  compactLandscape = false,
  compactWidth = false,
  achievementsPageSize = 4,
  wardrobeAssignPageSize = 4,
  isAdmin,
  onEquipWearable,
  onClaimAchievement,
  onToggleMute,
  onToggleHaptics,
  onToggleTouch,
  onReconnectNow,
  onOpenStudio,
  onOpenAssignModal,
  onSignOut,
  onUiClick,
}) => {
  const [activeView, setActiveView] = useState<HubProfileViewId>('overview');
  const [slideDir, setSlideDir] = useState<SlideDirection>('right');
  const [achFilter, setAchFilter] = useState<HubAchievementFilterId>('all');
  const [achSlideDir, setAchSlideDir] = useState<SlideDirection>('right');
  const [achPage, setAchPage] = useState(1);
  const [avatarPulseSeq, setAvatarPulseSeq] = useState(0);
  const [claimedAnimId, setClaimedAnimId] = useState<string | null>(null);
  const [refreshLinkSeq, setRefreshLinkSeq] = useState(0);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const readyAchievementsCount = useMemo(
    () => countReadyAchievements(ACHIEVEMENTS, stats, claimedAchievements),
    [stats, claimedAchievements]
  );

  const evaluatedAchievements = useMemo(
    () => evaluateHubAchievements(ACHIEVEMENTS, stats, claimedAchievements),
    [stats, claimedAchievements]
  );

  const filteredAchievements = useMemo(
    () => filterHubAchievements(evaluatedAchievements, achFilter),
    [evaluatedAchievements, achFilter]
  );

  const achPaginated = useMemo(
    () => paginateItems(filteredAchievements, achPage, achievementsPageSize),
    [filteredAchievements, achPage, achievementsPageSize]
  );

  useEffect(() => {
    if (achPaginated.page !== achPage) {
      setAchPage(achPaginated.page);
    }
  }, [achPaginated.page, achPage]);

  const xpPct = computeSafeProgressPct(xp, nextXp);
  const cropNextXp = masteryXpForNextLevel(
    cropMasteryLevel,
    gameConfig.datasets?.cropMastery ?? 'crop'
  );
  const cropPct = computeSafeProgressPct(cropMasteryXp, cropNextXp);
  const farmNextXp = masteryXpForNextLevel(
    farmablockMasteryLevel,
    gameConfig.datasets?.farmablockMastery ?? 'farmablock'
  );
  const farmPct = computeSafeProgressPct(farmablockMasteryXp, farmNextXp);

  const handleSelectView = (next: HubProfileViewId) => {
    if (next === activeView) return;
    onUiClick();
    setSlideDir(resolveSlideDirection(HUB_PROFILE_VIEW_ORDER, activeView, next));
    setActiveView(next);
    if (next !== 'settings') {
      setConfirmSignOut(false);
    }
  };

  const handleSelectAchFilter = (next: HubAchievementFilterId) => {
    if (next === achFilter) return;
    onUiClick();
    setAchSlideDir(resolveSlideDirection(HUB_ACHIEVEMENT_FILTER_ORDER, achFilter, next));
    setAchFilter(next);
    setAchPage(1);
  };

  const handleChangeAchPage = (nextPage: number) => {
    if (nextPage === achPaginated.page) return;
    onUiClick();
    setAchSlideDir(nextPage > achPaginated.page ? 'right' : 'left');
    setAchPage(nextPage);
  };

  const handleEquip = (itemId: number) => {
    onUiClick();
    setAvatarPulseSeq((s) => s + 1);
    onEquipWearable(itemId);
  };

  const handleClaim = (achievementId: string) => {
    onUiClick();
    setClaimedAnimId(achievementId);
    onClaimAchievement(achievementId);
  };

  const activeViewIndex = HUB_PROFILE_VIEW_ORDER.indexOf(activeView);

  return (
    <section
      data-testid="hub-panel-account"
      aria-label="My Profile"
      className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
        compactLandscape ? 'p-1.5 gap-1.5' : 'p-2.5 sm:p-4 gap-2 sm:gap-3'
      }`}
    >
      {/* Persistent Compact Explorer Identity Pedestal */}
      <div
        className={`hub-stagger-1 ${
          isAdmin ? 'hub-surface-admin' : 'hub-surface'
        } ${
          compactLandscape ? 'px-2.5 py-1.5 gap-2' : 'p-2.5 sm:p-3.5 gap-2.5'
        } flex items-center justify-between shrink-0`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <HubAvatarStage
            equipped={equipped}
            isAdmin={isAdmin}
            size={compactLandscape ? 'xs' : 'sm'}
            pulseSeq={avatarPulseSeq}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <RoleBadgeIcon
                kind={isAdmin ? 'admin' : ownedWorldName ? 'owner' : 'guest'}
                className="w-4 h-4 shrink-0"
              />
              <h1
                className={`alteria-font-art ${
                  compactLandscape ? 'text-sm' : 'text-base sm:text-xl'
                } text-[#ecf6ff] leading-tight truncate`}
              >
                {playerName}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#96b7d8] mt-0.5 flex-wrap">
              <span
                className={
                  isAdmin ? 'text-[#fde68a] font-semibold capitalize' : 'text-[#7dd3fc] font-semibold capitalize'
                }
              >
                {role}
              </span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span className="font-mono-num tabular-nums text-[#ecf6ff] font-bold">
                Lv.{formatHudNumber(level)}
              </span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span className="truncate">
                {ownedWorldName ? `Home: ${ownedWorldName}` : 'No Home Claimed'}
              </span>
            </div>
          </div>
        </div>

        {/* Progression Summary Pill on Wide / Landscape Screens */}
        <div className="hidden sm:flex items-center gap-2 text-xs font-mono-num tabular-nums shrink-0">
          <div className="px-2 py-1 rounded-[8px] border border-[#36628f]/45 bg-[#061128]/85 flex items-center gap-1.5">
            <span className="text-[10px] font-sans text-[#96b7d8]">XP</span>
            <span className="text-[#bae6fd] font-bold">{xpPct}%</span>
          </div>
          <div className="px-2 py-1 rounded-[8px] border border-[#36628f]/45 bg-[#061128]/85 flex items-center gap-1.5">
            <span className="text-[10px] font-sans text-[#96b7d8]">Milestones</span>
            <span className="text-[#ecf6ff] font-bold">
              {claimedAchievements.length}/{ACHIEVEMENTS.length}
            </span>
          </div>
        </div>
      </div>

      {/* Categorized Internal View Container: Side Sub-Rail on Desktop & Tight Landscape, 2x2 Grid on Mobile Portrait */}
      <div
        className={`flex-1 min-h-0 flex ${
          compactLandscape ? 'flex-row gap-2' : 'flex-col lg:flex-row gap-2.5 sm:gap-3'
        } overflow-hidden`}
      >
        {/* Internal Page-Altering View Switcher */}
        <nav
          role="tablist"
          aria-label="Profile Views"
          data-testid="hub-profile-subnav"
          className={`hub-stagger-2 shrink-0 hub-surface ${
            compactLandscape
              ? 'w-[148px] p-1 flex flex-col gap-1'
              : 'lg:w-[200px] p-1 sm:p-1.5 grid grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-col gap-1'
          }`}
        >
          {PROFILE_VIEWS.map((view) => {
            const Icon = view.icon;
            const active = activeView === view.id;
            const showReadyBadge = view.id === 'achievements' && readyAchievementsCount > 0;

            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`hub-profile-tab-${view.id}`}
                onClick={() => handleSelectView(view.id)}
                className={`hub-press-btn relative ${
                  compactLandscape
                    ? 'flex-1 min-h-[36px] px-2 py-1 justify-between text-[10.5px]'
                    : 'flex-1 lg:flex-none min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 py-1.5 sm:py-2 justify-center lg:justify-between text-[11px] sm:text-xs'
                } rounded-[9px] border font-pixel flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active
                    ? isAdmin
                      ? 'bg-[#3b1c20]/90 border-[#f5b942] text-[#fef3c7] shadow-[inset_0_1px_0_rgba(254,240,138,0.28)]'
                      : 'bg-[#0ea5e9]/25 border-[#38bdf8] text-[#f0f9ff] shadow-[inset_0_1px_0_rgba(186,230,253,0.3)]'
                    : 'bg-[#060f24]/75 border-transparent text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#36628f]/60'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${active ? 'hub-nav-icon-pop' : ''}`} />
                  <span className="truncate">{view.label}</span>
                </span>
                {showReadyBadge && (
                  <span className="font-mono-num tabular-nums text-[10px] font-bold text-[#6ee7b7] shrink-0">
                    +{readyAchievementsCount}
                  </span>
                )}
              </button>
            );
          })}
          {/* Subtle desktop progress summary footer inside sub-rail */}
          {!compactLandscape && (
            <div className="hidden lg:flex flex-col gap-1 mt-auto pt-3 px-2 border-t border-[#36628f]/35 text-[11px] text-[#96b7d8]">
              <div className="flex items-center justify-between">
                <span>View</span>
                <span className="font-mono-num tabular-nums text-[#bae6fd]">
                  {activeViewIndex + 1} / {PROFILE_VIEWS.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Milestones</span>
                <span className="font-mono-num tabular-nums text-[#ecf6ff]">
                  {claimedAchievements.length}/{ACHIEVEMENTS.length}
                </span>
              </div>
            </div>
          )}
        </nav>

        {/* Active Internal Profile View Stage (Strict Single-Frame, Zero Vertical Scrolling) */}
        <div
          key={`${activeView}-${slideDir}`}
          data-testid={`hub-profile-view-${activeView}`}
          className={`flex-1 min-h-0 overflow-hidden hub-surface ${
            compactLandscape ? 'p-2 gap-1.5' : 'p-2.5 sm:p-4 gap-2 sm:gap-3'
          } flex flex-col justify-between ${
            slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
          }`}
        >
          {/* VIEW 1: OVERVIEW (Progression, Masteries, Full Wallet & Key Stats) */}
          {activeView === 'overview' && (
            <>
              <div
                className={`flex items-center justify-between gap-2 ${
                  compactLandscape ? 'pb-1' : 'pb-1.5 sm:pb-2'
                } border-b border-[#36628f]/35 shrink-0`}
              >
                <div className="min-w-0">
                  <h2 className="font-pixel text-xs sm:text-base text-[#ecf6ff]">
                    Explorer Overview
                  </h2>
                  {!compactLandscape && !compactWidth && (
                    <p className="text-[11px] text-[#96b7d8]">
                      Account progression, mastery disciplines, currencies, and lifetime totals
                    </p>
                  )}
                </div>
              </div>

              {/* Account XP Progression */}
              <div
                className={`rounded-[10px] border border-[#36628f]/50 bg-[#061128]/90 ${
                  compactLandscape ? 'px-2.5 py-1.5 gap-1' : 'p-2.5 sm:p-3 gap-1.5 sm:gap-2'
                } flex flex-col shrink-0`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                  <span className="font-semibold text-[#bae6fd]">
                    Account Level {formatHudNumber(level)}
                  </span>
                  <span className="font-mono-num tabular-nums text-[#ecf6ff]">
                    {formatHudNumber(xp)} / {formatHudNumber(nextXp)} XP ({xpPct}%)
                  </span>
                </div>
                <SegmentedExperienceBar
                  kind="player_xp"
                  targetPct={xpPct}
                  durationMs={700}
                  compact={compactLandscape || compactWidth}
                />
              </div>

              {/* Currency Wallet Summary */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0">
                <div
                  className={`rounded-[10px] border border-[#36628f]/45 bg-[#061128]/88 ${
                    compactLandscape ? 'px-2 py-1' : 'px-2.5 py-1.5 sm:px-3 sm:py-2'
                  } flex items-center justify-between gap-1.5`}
                >
                  <div className="inline-flex items-center gap-1 min-w-0">
                    <RedGemIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="text-[10.5px] sm:text-[11px] text-[#96b7d8] truncate">
                      Gems
                    </span>
                  </div>
                  <AnimatedCurrencyValue
                    value={gems}
                    testId="hub-account-gem-ticker"
                    className="text-[11px] sm:text-sm font-bold text-[#ecf6ff]"
                  />
                </div>
                <div
                  className={`rounded-[10px] border border-[#36628f]/45 bg-[#061128]/88 ${
                    compactLandscape ? 'px-2 py-1' : 'px-2.5 py-1.5 sm:px-3 sm:py-2'
                  } flex items-center justify-between gap-1.5`}
                >
                  <div className="inline-flex items-center gap-1 min-w-0">
                    <DigiBitsIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="text-[10.5px] sm:text-[11px] text-[#96b7d8] truncate">
                      Digibits
                    </span>
                  </div>
                  <AnimatedCurrencyValue
                    value={alterbits}
                    testId="hub-account-digibits-ticker"
                    className="text-[11px] sm:text-sm font-bold text-[#ecf6ff]"
                  />
                </div>
                <div
                  className={`rounded-[10px] border border-[#36628f]/45 bg-[#061128]/88 ${
                    compactLandscape ? 'px-2 py-1' : 'px-2.5 py-1.5 sm:px-3 sm:py-2'
                  } flex items-center justify-between gap-1.5`}
                >
                  <div className="inline-flex items-center gap-1 min-w-0">
                    <PixobyteIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="text-[10.5px] sm:text-[11px] text-[#96b7d8] truncate">
                      Pixobytes
                    </span>
                  </div>
                  <AnimatedCurrencyValue
                    value={pixobytes}
                    testId="hub-account-pixobytes-ticker"
                    className="text-[11px] sm:text-sm font-bold text-[#ecf6ff]"
                  />
                </div>
              </div>

              {/* Mastery Disciplines Grid */}
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5 shrink-0">
                <div
                  className={`rounded-[10px] border border-[#34d399]/50 bg-[#041b13]/90 ${
                    compactLandscape ? 'px-2 py-1.5 gap-1' : 'p-2.5 sm:p-3 gap-1.5'
                  } flex flex-col`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MasteryCoinMedallionIcon kind="crop_xp" size="sm" />
                      <span className="text-[11px] sm:text-xs font-bold text-[#6ee7b7] truncate">
                        Crop Mastery
                      </span>
                    </div>
                    <span className="font-mono-num tabular-nums text-[11px] sm:text-xs font-bold text-[#a7f3d0] shrink-0">
                      Lv.{formatHudNumber(cropMasteryLevel)}
                    </span>
                  </div>
                  <SegmentedExperienceBar
                    kind="crop_xp"
                    targetPct={cropPct}
                    durationMs={700}
                    compact={true}
                  />
                  <div className="text-[10px] font-mono-num tabular-nums text-[#96b7d8] truncate">
                    {formatHudNumber(cropMasteryXp)} / {formatHudNumber(cropNextXp)} XP
                  </div>
                </div>

                <div
                  className={`rounded-[10px] border border-[#38bdf8]/50 bg-[#06192e]/90 ${
                    compactLandscape ? 'px-2 py-1.5 gap-1' : 'p-2.5 sm:p-3 gap-1.5'
                  } flex flex-col`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MasteryCoinMedallionIcon kind="farmablock_xp" size="sm" />
                      <span className="text-[11px] sm:text-xs font-bold text-[#7dd3fc] truncate">
                        Farmablock
                      </span>
                    </div>
                    <span className="font-mono-num tabular-nums text-[11px] sm:text-xs font-bold text-[#bae6fd] shrink-0">
                      Lv.{formatHudNumber(farmablockMasteryLevel)}
                    </span>
                  </div>
                  <SegmentedExperienceBar
                    kind="farmablock_xp"
                    targetPct={farmPct}
                    durationMs={700}
                    compact={true}
                  />
                  <div className="text-[10px] font-mono-num tabular-nums text-[#96b7d8] truncate">
                    {formatHudNumber(farmablockMasteryXp)} / {formatHudNumber(farmNextXp)} XP
                  </div>
                </div>
              </div>

              {/* Lifetime Explorer Stats */}
              <div
                className={`grid ${
                  compactLandscape ? 'grid-cols-4 gap-1.5' : 'grid-cols-2 sm:grid-cols-4 gap-2'
                } shrink-0`}
              >
                {[
                  { label: 'Blocks Broken', value: stats.blocksBroken ?? 0 },
                  { label: 'Trees Harvested', value: stats.treesHarvested ?? 0 },
                  { label: 'Fish Caught', value: stats.fishCaught ?? 0 },
                  { label: 'Ores Mined', value: stats.oresMined ?? 0 },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className={`rounded-[10px] border border-[#36628f]/45 bg-[#061128]/85 ${
                      compactLandscape ? 'px-2 py-1 gap-0.5' : 'p-2 sm:p-3 gap-0.5 sm:gap-1'
                    } flex flex-col`}
                  >
                    <span className="text-[10px] sm:text-[11px] text-[#96b7d8] truncate">
                      {metric.label}
                    </span>
                    <span
                      className={`font-mono-num tabular-nums ${
                        compactLandscape ? 'text-xs' : 'text-sm sm:text-lg'
                      } font-bold text-[#ecf6ff]`}
                    >
                      {formatHudNumber(metric.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* VIEW 2: WARDROBE (Live Modular Equipment Quick View) */}
          {activeView === 'wardrobe' && (
            <>
              <div
                className={`flex items-center justify-between gap-2 ${
                  compactLandscape ? 'pb-1' : 'pb-1.5 sm:pb-2'
                } border-b border-[#36628f]/35 shrink-0`}
              >
                <div className="min-w-0">
                  <h2 className="font-pixel text-xs sm:text-base text-[#ecf6ff]">
                    Wardrobe &amp; Loadout
                  </h2>
                  {!compactLandscape && (
                    <p className="text-[10.5px] sm:text-[11px] text-[#96b7d8] truncate">
                      Tap any equipment slot to equip or unequip owned wearables live
                    </p>
                  )}
                </div>
              </div>

              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <ProfileGearQuickView
                  role={role}
                  isPortrait={isPortrait}
                  compactSideView={false}
                  singleFrame={true}
                  compactLandscape={compactLandscape}
                  assignPageSize={wardrobeAssignPageSize}
                  equipped={equipped}
                  inventory={inventory}
                  onEquipWearable={handleEquip}
                />
              </div>
            </>
          )}

          {/* VIEW 3: ACHIEVEMENTS (Paginated Single-Frame Milestone Tracker & Live Claim) */}
          {activeView === 'achievements' && (
            <>
              <div
                className={`flex flex-wrap items-center justify-between gap-1.5 ${
                  compactLandscape ? 'pb-1' : 'pb-1.5 sm:pb-2'
                } border-b border-[#36628f]/35 shrink-0`}
              >
                <div className="min-w-0">
                  <h2 className="font-pixel text-xs sm:text-base text-[#ecf6ff]">
                    Achievements &amp; Milestones
                  </h2>
                  {!compactLandscape && (
                    <p className="text-[10.5px] sm:text-[11px] text-[#96b7d8]">
                      {claimedAchievements.length} of {ACHIEVEMENTS.length} claimed
                      {readyAchievementsCount > 0 ? ` · ${readyAchievementsCount} ready to claim` : ''}
                    </p>
                  )}
                </div>

                {/* Internal Achievement Status Filter */}
                <div
                  role="tablist"
                  aria-label="Filter Achievements"
                  className="flex items-center gap-1 overflow-hidden"
                >
                  {HUB_ACHIEVEMENT_FILTER_ORDER.map((f) => {
                    const active = achFilter === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`hub-ach-filter-${f}`}
                        onClick={() => handleSelectAchFilter(f)}
                        className={`hub-press-btn ${
                          compactLandscape ? 'min-h-[28px] px-2 py-0.5 text-[10px]' : 'min-h-[32px] px-2.5 py-1 text-[10.5px]'
                        } rounded-[7px] border font-pixel whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#0ea5e9]/25 border-[#38bdf8] text-[#f0f9ff]'
                            : 'bg-[#061024]/85 border-[#36628f]/50 text-[#96b7d8] hover:text-[#ecf6ff]'
                        }`}
                      >
                        {ACHIEVEMENT_FILTER_LABELS[f]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                key={`${achFilter}-${achPaginated.page}-${achSlideDir}`}
                className={`flex-1 min-h-0 flex flex-col justify-start gap-1.5 sm:gap-2 overflow-hidden ${
                  achSlideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
                }`}
              >
                {achPaginated.pageItems.length === 0 ? (
                  <div className="rounded-[10px] border border-[#36628f]/45 bg-[#061128]/80 p-5 text-center text-xs text-[#96b7d8]">
                    No achievements in {ACHIEVEMENT_FILTER_LABELS[achFilter]} yet.
                  </div>
                ) : (
                  achPaginated.pageItems.map(({ def, progress, pct, claimed, ready }) => (
                    <div
                      key={def.id}
                      data-testid={`hub-achievement-${def.id}`}
                      className={`rounded-[10px] border ${
                        compactLandscape ? 'px-2.5 py-2 gap-1.5' : 'px-3 py-2 sm:py-2.5 gap-1.5 sm:gap-2'
                      } flex flex-col transition-colors ${
                        claimedAnimId === def.id ? 'hub-reward-pop' : ''
                      } ${
                        ready
                          ? 'bg-[#07261f]/92 border-[#34d399]/75 shadow-[0_0_14px_rgba(52,211,153,0.16)]'
                          : 'bg-[#061128]/88 border-[#36628f]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-bold text-[#f8fafc] truncate">
                            {def.name}
                          </div>
                          <div className="text-[10.5px] sm:text-[11px] text-[#96b7d8] mt-0.5 flex items-center gap-1.5 flex-wrap font-mono-num tabular-nums">
                            <span>
                              {formatHudNumber(progress)} / {formatHudNumber(def.target)}
                            </span>
                            <span aria-hidden="true" className="opacity-45">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#fca5a5] font-bold">
                              +{formatHudNumber(def.gemReward)}
                              <RedGemIcon className="w-3 h-3 shrink-0" />
                            </span>
                            <span aria-hidden="true" className="opacity-45">
                              ·
                            </span>
                            <span className="text-[#fde68a]">
                              +{formatHudNumber(def.xpReward)} XP
                            </span>
                          </div>
                        </div>

                        {claimed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-pixel text-[#6ee7b7] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Claimed</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`hub-achievement-claim-${def.id}`}
                            disabled={!ready || !connected}
                            onClick={() => handleClaim(def.id)}
                            className="hub-press-btn min-h-[34px] px-3 rounded-[8px] border border-[#34d399]/80 bg-[#065f46] hover:bg-[#047857] disabled:opacity-35 disabled:cursor-not-allowed font-pixel text-xs text-[#ecfdf5] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Claim
                          </button>
                        )}
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-[#030814] overflow-hidden">
                        <div
                          className={`hub-bar-reveal h-full rounded-full ${
                            claimed || ready ? 'bg-[#34d399]' : 'bg-[#38bdf8]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {achPaginated.totalPages > 1 && (
                <div
                  data-testid="hub-ach-pagination"
                  className="shrink-0 flex items-center justify-between gap-2 pt-1.5 border-t border-[#36628f]/35"
                >
                  <button
                    type="button"
                    data-testid="hub-ach-prev-page"
                    disabled={!achPaginated.hasPrev}
                    onClick={() => handleChangeAchPage(achPaginated.page - 1)}
                    className="hub-press-btn alteria-utility-btn min-h-[30px] px-2.5 text-[11px] flex items-center gap-1 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono-num tabular-nums text-[11px] text-[#96b7d8]">
                    Page <strong className="text-[#ecf6ff]">{achPaginated.page}</strong> of{' '}
                    {achPaginated.totalPages}
                  </span>
                  <button
                    type="button"
                    data-testid="hub-ach-next-page"
                    disabled={!achPaginated.hasNext}
                    onClick={() => handleChangeAchPage(achPaginated.page + 1)}
                    className="hub-press-btn alteria-utility-btn min-h-[30px] px-2.5 text-[11px] flex items-center gap-1 disabled:opacity-35"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          )}

          {/* VIEW 4: SETTINGS (Preferences, Uplink, Admin Shortcuts & 2-Step Sign Out) */}
          {activeView === 'settings' && (
            <>
              <div
                className={`flex items-center justify-between gap-2 ${
                  compactLandscape ? 'pb-1' : 'pb-1.5 sm:pb-2'
                } border-b border-[#36628f]/35 shrink-0`}
              >
                <div className="min-w-0">
                  <h2 className="font-pixel text-xs sm:text-base text-[#ecf6ff]">
                    Preferences &amp; Session
                  </h2>
                  {!compactLandscape && !compactWidth && (
                    <p className="text-[11px] text-[#96b7d8]">
                      Audio, haptics, touch controls, server link, and account controls
                    </p>
                  )}
                </div>
              </div>

              <div
                className={`flex-1 min-h-0 flex flex-col justify-between ${
                  compactLandscape ? 'gap-1.5' : 'gap-2'
                } overflow-hidden`}
              >
                <div
                  className={`grid ${
                    compactLandscape ? 'grid-cols-2 gap-1.5' : 'grid-cols-1 gap-2'
                  } shrink-0`}
                >
                  <AnimatedToggleRow
                    testId="hub-toggle-sound"
                    label="Sound Effects"
                    description="In-world and menu interaction sound effects"
                    checked={!muted}
                    compact={compactLandscape || compactWidth}
                    icon={muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    onToggle={() => {
                      onToggleMute();
                    }}
                  />

                  <AnimatedToggleRow
                    testId="hub-toggle-haptics"
                    label="Haptic Feedback"
                    description="Tactile vibration cues on touch devices"
                    checked={hapticsEnabled}
                    compact={compactLandscape || compactWidth}
                    icon={<Vibrate className="w-4 h-4" />}
                    onToggle={() => {
                      onUiClick();
                      onToggleHaptics();
                    }}
                  />

                  <AnimatedToggleRow
                    testId="hub-toggle-touch"
                    label="Touch Controls"
                    description="Show virtual movement and action controls"
                    checked={touchEnabled}
                    compact={compactLandscape || compactWidth}
                    icon={<Gamepad2 className="w-4 h-4" />}
                    onToggle={() => {
                      onUiClick();
                      onToggleTouch();
                    }}
                  />

                  {/* Server Uplink Control */}
                  <div
                    className={`rounded-[10px] border border-[#36628f]/50 bg-[#061128]/88 ${
                      compactLandscape ? 'px-2.5 py-1.5 gap-2' : 'p-2.5 sm:p-3 gap-2.5'
                    } flex items-center justify-between`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`${
                          compactLandscape ? 'w-7 h-7' : 'w-7 h-7 sm:w-8 sm:h-8'
                        } rounded-[8px] border flex items-center justify-center shrink-0 ${
                          connected
                            ? 'border-[#34d399]/50 bg-[#05291e] text-[#6ee7b7]'
                            : 'border-[#f87171]/50 bg-[#2d0d14] text-[#fca5a5]'
                        }`}
                      >
                        {connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className={`${compactLandscape ? 'text-[11px]' : 'text-xs sm:text-sm'} font-semibold text-[#ecf6ff] truncate`}>
                          Uplink ·{' '}
                          <span className={connected ? 'text-[#34d399]' : 'text-[#f87171]'}>
                            {connected ? 'Connected' : 'Reconnecting'}
                          </span>
                        </div>
                        {!compactLandscape && !compactWidth && (
                          <div className="text-[10.5px] text-[#96b7d8] mt-0.5 truncate">
                            {connected
                              ? 'Live world synchronization is active.'
                              : 'Refresh link to restore live sync.'}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="hub-refresh-link-btn"
                      onClick={() => {
                        onUiClick();
                        setRefreshLinkSeq((s) => s + 1);
                        onReconnectNow();
                      }}
                      className={`hub-press-btn alteria-utility-btn ${
                        compactLandscape ? 'min-h-[30px] px-2 text-[10.5px]' : 'min-h-[34px] px-3 text-xs'
                      } flex items-center gap-1 whitespace-nowrap shrink-0`}
                    >
                      <RefreshCw
                        key={`link-spin-${refreshLinkSeq}`}
                        className={`w-3.5 h-3.5 ${refreshLinkSeq > 0 ? 'hub-orbit-spin' : ''}`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                {/* Admin Broadcast Shortcuts */}
                {isAdmin && (
                  <div
                    className={`rounded-[10px] border border-[#f5b942]/55 bg-[#231018]/90 ${
                      compactLandscape ? 'px-2.5 py-1.5 gap-2' : 'p-2.5 sm:p-3 gap-2'
                    } flex flex-wrap items-center justify-between shrink-0`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-[#f5b942] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#fef3c7] truncate">
                          Administrator Broadcast Tools
                        </div>
                        {!compactLandscape && !compactWidth && (
                          <div className="text-[10.5px] text-[#d6b695] truncate">
                            Create announcements or update Play Spotlight
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          onUiClick();
                          onOpenAssignModal();
                        }}
                        className="hub-press-btn alteria-utility-btn min-h-[32px] px-2.5 text-[11px] flex items-center gap-1 whitespace-nowrap"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#facc15]" />
                        <span>Assign Banner</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUiClick();
                          onOpenStudio();
                        }}
                        className="hub-press-btn pixel-btn pixel-btn-gold min-h-[32px] !px-2.5 !py-1 !text-[11px] flex items-center gap-1 whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Studio</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 2-Step In-Place Sign Out Confirmation */}
                <div
                  className={`${
                    compactLandscape ? 'pt-1.5' : 'pt-2'
                  } border-t border-[#36628f]/35 flex flex-wrap items-center justify-between gap-2 shrink-0`}
                >
                  <span className="text-[11px] sm:text-xs text-[#96b7d8] truncate">
                    {compactLandscape
                      ? 'Return to login screen'
                      : 'End your current session and return to the login screen.'}
                  </span>

                  {!confirmSignOut ? (
                    <button
                      type="button"
                      data-testid="hub-signout-btn"
                      onClick={() => {
                        onUiClick();
                        setConfirmSignOut(true);
                      }}
                      className={`hub-press-btn hub-inline-morph pixel-btn pixel-btn-danger ${
                        compactLandscape ? 'min-h-[32px] px-3 text-[11px]' : 'min-h-[38px] px-4 text-xs'
                      } flex items-center gap-1.5 whitespace-nowrap`}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  ) : (
                    <div
                      data-testid="hub-signout-confirm-group"
                      className="hub-inline-morph flex items-center gap-2"
                    >
                      <button
                        type="button"
                        data-testid="hub-signout-cancel-btn"
                        onClick={() => {
                          onUiClick();
                          setConfirmSignOut(false);
                        }}
                        className={`hub-press-btn alteria-utility-btn ${
                          compactLandscape ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[38px] px-3.5 text-xs'
                        } whitespace-nowrap`}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        data-testid="hub-signout-confirm-btn"
                        onClick={() => {
                          onUiClick();
                          onSignOut();
                        }}
                        className={`hub-press-btn pixel-btn pixel-btn-danger ${
                          compactLandscape ? 'min-h-[32px] px-3 text-[11px]' : 'min-h-[38px] px-4 text-xs'
                        } flex items-center gap-1.5 whitespace-nowrap`}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Confirm Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};


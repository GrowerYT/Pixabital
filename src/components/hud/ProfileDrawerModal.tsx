import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Shield, Wallet, X } from 'lucide-react';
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
import {
  MasteryCoinMedallionIcon,
  type MasteryCoinDisciplineKind,
} from './masteryCoinIcons.tsx';
import {
  ExperienceDisciplineTexture,
  SegmentedExperienceBar,
} from './profileHudTextures.tsx';
import { ProfileGearQuickView } from './ProfileGearQuickView.tsx';
import { getEquipmentQuickViewState } from './profileWindowLogic.ts';
import { RoleBadgeIcon } from './RoleBadgeIcon.tsx';
import { validateProgressRatio } from './topHudReactiveValues.ts';

export interface InspectedMasteryRequest {
  kind: MasteryCoinDisciplineKind;
  seq: number;
}

export interface ProfileDrawerModalProps {
  expanded: boolean;
  onToggleExpand: () => void;
  isPortrait: boolean;
  playerId: string;
  playerName: string;
  role: UserRole;
  worldOwner: string | null;
  level: number;
  xp: number;
  nextXp: number;
  gems: number;
  alterbits: number;
  pixobytes: number;
  cropMasteryXp: number;
  cropMasteryLevel: number;
  farmablockMasteryXp: number;
  farmablockMasteryLevel: number;
  gameConfig: GameConfig;
  inventory: InventorySlot[];
  equipped: EquippedWearables;
  stats: Record<PlayerStatKey, number>;
  claimedAchievements: string[];
  onClaimAchievement: (achievementId: string) => void;
  onEquipWearable: (itemId: number) => void;
  onClose: () => void;
  xpPulseActive?: boolean;
  lastXpPulseKind?: 'player_xp' | 'crop_xp' | 'farmablock_xp';
  playerLevelUpActive?: boolean;
  playerLevelUpSeq?: number;
  inspectedMastery?: InspectedMasteryRequest | null;
  onClearInspectedMastery?: (seq?: number) => void;
  triggerButtonRef?: React.RefObject<HTMLButtonElement | null>;
  drawerShellRef?: React.RefObject<HTMLDivElement | null>;
}

export const MASTERY_INSPECT_HIGHLIGHT_MS = 2600;

/** Subtle architectural corner filigree tuned to Player (sapphire steel) vs Admin (imperial gold). */
const WindowCornerAccent: React.FC<{
  position: 'tl' | 'tr' | 'bl' | 'br';
  isAdmin: boolean;
}> = ({ position, isAdmin }) => {
  const posClass =
    position === 'tl'
      ? 'top-1.5 left-1.5'
      : position === 'tr'
        ? 'top-1.5 right-1.5 -scale-x-100'
        : position === 'bl'
          ? 'bottom-1.5 left-1.5 -scale-y-100'
          : 'bottom-1.5 right-1.5 -scale-x-100 -scale-y-100';

  return (
    <svg
      viewBox="0 0 18 18"
      aria-hidden="true"
      className={`pointer-events-none absolute w-4 h-4 ${posClass} opacity-80`}
    >
      <path
        d="M2 15 L2 6 Q2 2 6 2 L15 2"
        fill="none"
        stroke={isAdmin ? '#f5b942' : '#38bdf8'}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle
        cx="5.5"
        cy="5.5"
        r="1.4"
        fill={isAdmin ? '#38e8d8' : '#bae6fd'}
      />
    </svg>
  );
};

export const ProfileDrawerModal: React.FC<ProfileDrawerModalProps> = ({
  expanded,
  onToggleExpand,
  isPortrait,
  playerId,
  playerName,
  role,
  worldOwner,
  level,
  xp,
  nextXp,
  gems,
  alterbits,
  pixobytes,
  cropMasteryXp,
  cropMasteryLevel,
  farmablockMasteryXp,
  farmablockMasteryLevel,
  gameConfig,
  inventory,
  equipped,
  stats,
  claimedAchievements,
  onClaimAchievement,
  onEquipWearable,
  onClose,
  xpPulseActive = false,
  lastXpPulseKind: _lastXpPulseKind = 'player_xp',
  playerLevelUpActive = false,
  playerLevelUpSeq = 0,
  inspectedMastery = null,
  onClearInspectedMastery,
  triggerButtonRef,
  drawerShellRef,
}) => {
  void _lastXpPulseKind;
  const isAdmin = role === 'admin';
  const [profileTab, setProfileTab] = useState<'wallet' | 'achievements' | 'wardrobe'>('wallet');
  const [panelMounted, setPanelMounted] = useState<boolean>(expanded);
  const [panelOpenVisual, setPanelOpenVisual] = useState<boolean>(expanded);
  const [openCycleSeq, setOpenCycleSeq] = useState<number>(0);
  const panelMountedRef = useRef<boolean>(expanded);
  const internalTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const assignTriggerRef = (node: HTMLButtonElement | null) => {
    internalTriggerRef.current = node;
    if (triggerButtonRef && 'current' in triggerButtonRef) {
      (triggerButtonRef as React.MutableRefObject<HTMLButtonElement | null>).current = node;
    }
  };

  const clearHighlightTimer = () => {
    if (highlightTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
  };

  // Guaranteed double-rAF downward sideview unfurl & smooth upward collapse back into nameplate
  useEffect(() => {
    if (closeTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    let raf1 = 0;
    let raf2 = 0;

    if (expanded) {
      setOpenCycleSeq((s) => s + 1);
      panelMountedRef.current = true;
      setPanelMounted(true);
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setPanelOpenVisual(true);
        });
      });
    } else {
      setPanelOpenVisual(false);
      clearHighlightTimer();
      if (inspectedMastery !== null) {
        onClearInspectedMastery?.();
      }
      if (panelMountedRef.current && typeof window !== 'undefined') {
        closeTimerRef.current = window.setTimeout(() => {
          panelMountedRef.current = false;
          setPanelMounted(false);
          closeTimerRef.current = null;
        }, 250);
      }
    }

    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      if (closeTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  // Sequence-guarded Tap-to-Inspect Mastery navigation & transient highlight timer
  useEffect(() => {
    clearHighlightTimer();
    if (!inspectedMastery || !expanded) return;

    setProfileTab('wallet');
    const activeSeq = inspectedMastery.seq;
    if (typeof window !== 'undefined') {
      highlightTimerRef.current = window.setTimeout(() => {
        highlightTimerRef.current = null;
        onClearInspectedMastery?.(activeSeq);
      }, MASTERY_INSPECT_HIGHLIGHT_MS);
    }

    return () => {
      clearHighlightTimer();
    };
  }, [inspectedMastery?.seq, inspectedMastery?.kind, expanded, onClearInspectedMastery]);

  useEffect(() => {
    return () => {
      clearHighlightTimer();
    };
  }, []);

  const handleCloseDrawer = () => {
    clearHighlightTimer();
    if (inspectedMastery !== null) {
      onClearInspectedMastery?.();
    }
    onClose();
  };

  const PROFILE_TABS: ReadonlyArray<'wallet' | 'achievements' | 'wardrobe'> = [
    'wallet',
    'achievements',
    'wardrobe',
  ];

  const handleSelectTab = (tab: 'wallet' | 'achievements' | 'wardrobe') => {
    setProfileTab(tab);
    if (tab !== 'wallet' && inspectedMastery !== null) {
      clearHighlightTimer();
      onClearInspectedMastery?.();
    }
  };

  const handleCycleTab = (delta: -1 | 1) => {
    const idx = PROFILE_TABS.indexOf(profileTab);
    const nextTab = PROFILE_TABS[(idx + delta + PROFILE_TABS.length) % PROFILE_TABS.length];
    handleSelectTab(nextTab);
  };

  const equipmentSummary = useMemo(
    () => getEquipmentQuickViewState(equipped, inventory),
    [equipped, inventory]
  );

  const nextCropXp = masteryXpForNextLevel(
    cropMasteryLevel,
    gameConfig?.datasets?.cropMastery ?? 'crop'
  );
  const cropProgress = validateProgressRatio(cropMasteryXp, nextCropXp);

  const nextFarmXp = masteryXpForNextLevel(
    farmablockMasteryLevel,
    gameConfig?.datasets?.farmablockMastery ?? 'farmablock'
  );
  const farmProgress = validateProgressRatio(farmablockMasteryXp, nextFarmXp);

  const mainProgress = validateProgressRatio(xp, nextXp);
  const hairlineFillPct = mainProgress.pct;

  const hairlineColorClass = playerLevelUpActive
    ? 'bg-[#fde047] shadow-[0_0_10px_#fde047]'
    : xpPulseActive
      ? 'bg-[#facc15] shadow-[0_0_8px_#facc15]'
      : isAdmin
        ? 'bg-[#f5b942]/85'
        : 'bg-[#38bdf8]/85';

  const profileWidthClass = isPortrait ? 'w-[190px]' : 'w-[214px]';
  const highlightedKind = expanded ? inspectedMastery?.kind ?? null : null;
  const badgeKind = isAdmin ? 'admin' : worldOwner === playerId ? 'owner' : 'guest';

  // Sideview downward-expanding panel width: docked neatly along the left edge so the live world remains visible on the right
  const sidePanelWidthClass = isPortrait
    ? 'w-[min(23.5rem,calc(100vw-0.75rem))]'
    : 'w-[min(29.5rem,calc(100vw-2rem))]';

  const categories: ReadonlyArray<{
    id: 'wallet' | 'achievements' | 'wardrobe';
    testId: string;
    label: string;
    shortLabel: string;
    meta: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'wallet',
      testId: 'profile-tab-wallet',
      label: 'Wallet & XP',
      shortLabel: 'Wallet',
      meta: `Lv.${formatHudNumber(level)}`,
      icon: <Wallet className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'achievements',
      testId: 'profile-tab-achievements',
      label: 'Achievements',
      shortLabel: 'Achieve',
      meta: `${claimedAchievements.length}/${ACHIEVEMENTS.length}`,
      icon: <Award className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'wardrobe',
      testId: 'profile-tab-wardrobe',
      label: 'Gear',
      shortLabel: 'Gear',
      meta: `${equipmentSummary.wornCoreCount}/${equipmentSummary.totalCoreSlots}`,
      icon: <Shield className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  return (
    <div
      className={`pointer-events-auto flex flex-col items-start max-w-full ${
        panelMounted ? 'relative z-30' : 'relative z-20'
      }`}
    >
      {/* Collapsed Top-Left Role-Themed Nameplate Trigger */}
      <div
        className={`${profileWidthClass} rounded-[10px] transition-[opacity,transform] duration-200 ${
          expanded ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        <button
          ref={assignTriggerRef}
          type="button"
          tabIndex={-1}
          data-testid="hud-profile-button"
          data-role-theme={isAdmin ? 'admin' : 'player'}
          data-level-up-active={playerLevelUpActive}
          aria-label="Profile"
          aria-expanded={expanded}
          onClick={(e) => {
            e.currentTarget.blur();
            if (expanded) {
              clearHighlightTimer();
              onClearInspectedMastery?.();
            }
            onToggleExpand();
          }}
          className={`relative w-full flex items-center justify-between gap-1.5 transition-all duration-150 cursor-pointer text-left rounded-[10px] px-2.5 py-1.5 overflow-hidden ${
            isAdmin ? 'pw-trigger-admin' : 'pw-trigger-player'
          } ${playerLevelUpActive ? 'hud-profile-window-levelup-glow' : ''}`}
        >
          {/* Subtle Top Rim Specular Highlight */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-2 top-0 h-[1px] ${
              isAdmin
                ? 'bg-gradient-to-r from-transparent via-[#fef08a]/60 to-transparent'
                : 'bg-gradient-to-r from-transparent via-[#bae6fd]/55 to-transparent'
            }`}
          />

          <span className="flex items-center gap-1.5 min-w-0 flex-1">
            <span
              data-testid="hud-profile-icon-box"
              className="flex items-center justify-center shrink-0"
            >
              <RoleBadgeIcon
                kind={badgeKind}
                className={isPortrait ? 'w-5 h-5 shrink-0' : 'w-6 h-6 shrink-0'}
              />
            </span>
            <span
              data-testid="hud-profile-nameplate-box"
              className="flex-1 min-w-0 flex items-center"
            >
              <span
                className={`hud-nameplate-text ${isAdmin ? 'hud-nameplate-text--admin' : ''} ${
                  isPortrait ? 'text-[14px]' : 'text-[15.5px]'
                } font-extrabold tracking-wide whitespace-nowrap truncate leading-snug`}
              >
                {playerName}
              </span>
            </span>
          </span>

          <span
            key={playerLevelUpActive ? `lvl-warp-${level}-${playerLevelUpSeq}` : 'lvl-steady'}
            data-testid="hud-profile-level-badge"
            data-level-up-active={playerLevelUpActive}
            className={`text-[10px] font-mono-num tabular-nums font-bold leading-none shrink-0 px-1.5 py-0.5 rounded-[5px] border ${
              playerLevelUpActive
                ? 'border-[#fde047] bg-[#332005]/95 text-[#fef08a] shadow-[0_0_10px_rgba(250,204,21,0.85)] hud-profile-level-warp'
                : isAdmin
                  ? 'bg-[#1a0a10]/80 border-[#f5b942]/55 text-[#fde68a]'
                  : 'bg-[#040d1c]/80 border-[#38bdf8]/45 text-[#e0f2fe]'
            }`}
          >
            Lv.{formatHudNumber(level)}
          </span>

          {/* Main Player Experience Reaction Hairline along bottom rim */}
          <span
            data-testid="hud-profile-xp-hairline"
            data-pulse-active={xpPulseActive}
            data-progress-pct={hairlineFillPct}
            className="pointer-events-none absolute inset-x-1.5 bottom-[1.5px] h-[2.5px] rounded-full bg-[#030812]/90 overflow-hidden"
          >
            <span
              data-testid="hud-profile-xp-hairline-fill"
              className={`block h-full rounded-full transition-all duration-500 ${hairlineColorClass} ${
                xpPulseActive || playerLevelUpActive ? 'opacity-100' : 'opacity-85'
              }`}
              style={{ width: `${hairlineFillPct}%` }}
            />
          </span>
        </button>
      </div>

      {/* Subtle World-Preserving Click-Away Scrim */}
      {panelMounted && (
        <div
          aria-hidden="true"
          data-testid="profile-window-scrim"
          onClick={handleCloseDrawer}
          className={`fixed inset-0 z-30 pw-scrim ${
            panelOpenVisual ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}

      {/* Sideview Downward-Expanding Role-Themed Panel (Anchored Top-Left) */}
      {panelMounted && (
        <div
          ref={drawerShellRef}
          data-testid="hud-morphing-profile-shell"
          data-expanded={expanded}
          data-layout="sideview-downward"
          data-role-theme={isAdmin ? 'admin' : 'player'}
          data-active-section={profileTab}
          className={`fixed ${
            isPortrait
              ? 'top-1.5 left-1.5 max-h-[calc(100dvh-2rem)]'
              : 'top-2.5 left-2.5 max-h-[calc(100dvh-2.25rem)]'
          } z-40 rounded-[13px] ${
            isAdmin ? 'pw-shell-admin' : 'pw-shell-player'
          } hud-profile-morph-panel ${
            panelOpenVisual
              ? 'hud-profile-morph-panel--open pointer-events-auto'
              : 'pointer-events-none'
          } ${sidePanelWidthClass} flex flex-col text-[#ecf6ff] overflow-hidden`}
        >
          {/* Role-Tinted Corner Filigree */}
          <WindowCornerAccent position="tl" isAdmin={isAdmin} />
          <WindowCornerAccent position="tr" isAdmin={isAdmin} />
          <WindowCornerAccent position="bl" isAdmin={isAdmin} />
          <WindowCornerAccent position="br" isAdmin={isAdmin} />

          {/* One-Shot Role-Tinted Sheen Sweep on Downward Unfurl */}
          {panelOpenVisual && (
            <span
              key={`sheen-${openCycleSeq}`}
              aria-hidden="true"
              className={`pw-open-sheen absolute inset-y-0 left-0 w-2/5 ${
                isAdmin
                  ? 'bg-gradient-to-r from-transparent via-[#fde047]/16 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-[#7dd3fc]/16 to-transparent'
              }`}
            />
          )}

          {/* Stagger 1: Top-Anchored Identity Cap (Direct Continuation of Resting Nameplate) */}
          <div
            key={`hdr-${openCycleSeq}`}
            className={`relative shrink-0 px-3 pt-2.5 pb-2 border-b pw-stagger-1 ${
              isAdmin
                ? 'border-[#f5b942]/30 bg-gradient-to-r from-[#2c101a]/92 via-[#220c14]/84 to-[#1a0a10]/92'
                : 'border-[#38bdf8]/25 bg-gradient-to-r from-[#0c2340]/92 via-[#091c34]/84 to-[#071528]/92'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                tabIndex={-1}
                onClick={handleCloseDrawer}
                title="Collapse Player Window"
                className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
              >
                <span
                  className={`w-9 h-9 rounded-[9px] shrink-0 flex items-center justify-center border ${
                    isAdmin
                      ? 'bg-[#1a0a10]/90 border-[#f5b942]/60 shadow-[inset_0_1px_0_rgba(254,240,138,0.22)]'
                      : 'bg-[#051224]/90 border-[#38bdf8]/45 shadow-[inset_0_1px_0_rgba(186,230,253,0.2)]'
                  }`}
                >
                  <RoleBadgeIcon kind={badgeKind} className="w-6 h-6 shrink-0" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block">
                    <h2
                      className={`hud-nameplate-text ${
                        isAdmin ? 'hud-nameplate-text--admin' : ''
                      } text-[17px] sm:text-[18px] font-extrabold tracking-wide truncate leading-normal`}
                    >
                      {playerName}
                    </h2>
                  </span>
                  <span
                    className={`flex items-center gap-1.5 text-[10.5px] font-medium leading-none ${
                      isAdmin ? 'text-[#e5b88a]' : 'text-[#8ab4db]'
                    }`}
                  >
                    <span>{isAdmin ? 'Administrator' : 'Explorer'}</span>
                    <span aria-hidden="true" className="opacity-45">
                      ·
                    </span>
                    <span
                      className={`font-mono-num tabular-nums font-bold ${
                        isAdmin ? 'text-[#fde68a]' : 'text-[#bae6fd]'
                      }`}
                    >
                      Lv.{formatHudNumber(level)}
                    </span>
                  </span>
                </span>
              </button>

              {/* Matching Role-Themed Circular Close Button */}
              <button
                type="button"
                data-testid="profile-close-btn"
                aria-label="Close Profile"
                onClick={handleCloseDrawer}
                className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer ${
                  isAdmin
                    ? 'bg-[#2c121a]/90 border-[#f5b942]/55 text-[#fde68a] hover:bg-[#3f1a24] hover:border-[#fde047]'
                    : 'bg-[#0a223d]/90 border-[#38bdf8]/45 text-[#bae6fd] hover:bg-[#103052] hover:border-[#7dd3fc]'
                }`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Integrated Account XP Hairline along Header Base */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#040a14]/70 overflow-hidden"
            >
              <div
                className={`h-full transition-all duration-500 ${
                  isAdmin
                    ? 'bg-gradient-to-r from-[#d97706] via-[#f5b942] to-[#fde047]'
                    : 'bg-gradient-to-r from-[#0284c7] via-[#38bdf8] to-[#7dd3fc]'
                }`}
                style={{ width: `${mainProgress.pct}%` }}
              />
            </div>
          </div>

          {/* Downward Body: Sideview Category Rail (Landscape) / Compact Category Strip (Portrait) + Dedicated Content View */}
          <div
            className={`min-h-0 flex-1 flex ${
              isPortrait ? 'flex-col' : 'flex-row'
            } overflow-hidden`}
          >
            {/* Stagger 2: Separate Category Navigation Rail */}
            <nav
              key={`nav-${openCycleSeq}`}
              role="tablist"
              aria-label="Player Window Categories"
              aria-orientation={isPortrait ? 'horizontal' : 'vertical'}
              data-testid="profile-category-rail"
              className={`shrink-0 pw-stagger-2 ${
                isPortrait
                  ? `grid grid-cols-3 gap-1 p-2 border-b ${
                      isAdmin
                        ? 'bg-[#14070d]/92 border-[#f5b942]/22'
                        : 'bg-[#061224]/92 border-[#38bdf8]/20'
                    }`
                  : `w-[96px] flex flex-col justify-between gap-1.5 p-2 border-r ${
                      isAdmin
                        ? 'bg-[#13070c]/92 border-[#f5b942]/24'
                        : 'bg-[#051122]/92 border-[#38bdf8]/22'
                    }`
              }`}
            >
              <div className={isPortrait ? 'contents' : 'flex flex-col gap-1.5'}>
                {categories.map((cat) => {
                  const active = profileTab === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={cat.testId}
                      onClick={() => handleSelectTab(cat.id)}
                      className={`rounded-[9px] border transition-all duration-150 cursor-pointer ${
                        isPortrait
                          ? 'px-1.5 py-1.5 flex items-center justify-center gap-1 whitespace-nowrap'
                          : 'px-2 py-2 flex flex-col items-start gap-1 text-left w-full'
                      } ${
                        active
                          ? isAdmin
                            ? 'bg-[#3f1c20] border-[#f5b942]/80 text-[#fef08a] shadow-[inset_0_1px_0_rgba(254,240,138,0.22)]'
                            : 'bg-[#0d355a] border-[#38bdf8]/80 text-[#f0f9ff] shadow-[inset_0_1px_0_rgba(186,230,253,0.22)]'
                          : isAdmin
                            ? 'bg-[#1a0b12]/70 border-[#5e3422]/45 text-[#c89c7c] hover:text-[#fef08a] hover:border-[#f5b942]/45'
                            : 'bg-[#07162a]/70 border-[#1b3859]/55 text-[#8ab4db] hover:text-[#f0f9ff] hover:border-[#38bdf8]/45'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        {cat.icon}
                        <span className="text-[11px] font-bold leading-none truncate">
                          {isPortrait ? cat.shortLabel : cat.shortLabel}
                        </span>
                      </span>
                      {!isPortrait && (
                        <span
                          className={`text-[9.5px] font-mono-num tabular-nums leading-none ${
                            active
                              ? isAdmin
                                ? 'text-[#fde68a]/90'
                                : 'text-[#bae6fd]/90'
                              : isAdmin
                                ? 'text-[#b58a76]/75'
                                : 'text-[#6f93b8]/80'
                          }`}
                        >
                          {cat.meta}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quick Category Cycle Controls at Base of Side Rail (Landscape) */}
              {!isPortrait && (
                <div className="flex items-center gap-1 pt-1 border-t border-white/8">
                  <button
                    type="button"
                    aria-label="Previous Profile Section"
                    onClick={() => handleCycleTab(-1)}
                    className={`flex-1 h-6 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors ${
                      isAdmin
                        ? 'border-[#6b3c28]/65 bg-[#1a0b12]/90 text-[#d4a678] hover:text-[#fef08a] hover:border-[#f5b942]'
                        : 'border-[#214266]/75 bg-[#071528]/90 text-[#8ab4db] hover:text-[#f0f9ff] hover:border-[#38bdf8]'
                    }`}
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next Profile Section"
                    onClick={() => handleCycleTab(1)}
                    className={`flex-1 h-6 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors ${
                      isAdmin
                        ? 'border-[#6b3c28]/65 bg-[#1a0b12]/90 text-[#d4a678] hover:text-[#fef08a] hover:border-[#f5b942]'
                        : 'border-[#214266]/75 bg-[#071528]/90 text-[#8ab4db] hover:text-[#f0f9ff] hover:border-[#38bdf8]'
                    }`}
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </nav>

            {/* Stagger 3: Dedicated Specific Category Content View */}
            <div
              key={`body-${openCycleSeq}`}
              className="flex-1 min-w-0 min-h-0 p-2.5 sm:p-3 flex flex-col overflow-hidden pw-stagger-3"
            >
              {profileTab === 'wallet' && (
                <div
                  data-testid="profile-wallet-panel"
                  className="flex flex-col gap-2 overflow-y-auto pr-0.5 pb-1 hud-subview-enter"
                >
                  {/* Currency Balances Row */}
                  <div className="flex flex-col gap-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div
                        className={`rounded-[9px] border px-2.5 py-2 flex flex-col gap-1 ${
                          isAdmin
                            ? 'bg-[#1a0b12]/90 border-[#6b3c28]/65'
                            : 'bg-[#07162a]/90 border-[#1e4268]/75'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#fca5a5]">
                          <RedGemIcon className="w-3 h-3 shrink-0" />
                          <span>Gems</span>
                        </span>
                        <span className="text-[15px] font-mono-num tabular-nums font-extrabold text-[#f8fafc] leading-none">
                          <AnimatedCurrencyValue
                            value={gems}
                            durationMs={1200}
                            showDeltaBadge={false}
                            testId="wallet-gems-ticker"
                          />
                        </span>
                      </div>

                      <div
                        className={`rounded-[9px] border px-2.5 py-2 flex flex-col gap-1 ${
                          isAdmin
                            ? 'bg-[#1a0b12]/90 border-[#6b3c28]/65'
                            : 'bg-[#07162a]/90 border-[#1e4268]/75'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#5eead4]">
                          <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>DigiBits</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[15px] font-mono-num tabular-nums font-extrabold text-[#fde68a] leading-none">
                          <AnimatedCurrencyValue
                            value={alterbits}
                            durationMs={1200}
                            showDeltaBadge={false}
                            testId="wallet-alterbits-ticker"
                          />
                          <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                        </span>
                      </div>
                    </div>

                    {pixobytes > 0 && (
                      <div
                        data-testid="profile-wallet-pixobyte-brick"
                        className="rounded-[9px] px-2.5 py-1.5 flex items-center justify-between gap-2 border border-[#2dd4bf]/55 bg-[#072233]/90"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[#5eead4]">
                          <PixobyteIcon size={16} className="shrink-0" />
                          <span>Pixobyte</span>
                        </span>
                        <span className="text-[12.5px] font-mono-num tabular-nums font-extrabold text-[#ecfeff]">
                          <AnimatedCurrencyValue
                            value={pixobytes}
                            durationMs={1200}
                            showDeltaBadge={false}
                            testId="wallet-pixobytes-ticker"
                          />
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Two-Tier Progression Section */}
                  <div
                    data-testid="profile-experience-progression-section"
                    className="flex flex-col gap-2"
                  >
                    {/* TIER 1: Featured Account Legacy Experience Card */}
                    <div
                      data-testid="profile-legacy-xp-card"
                      className="rounded-[9px] bg-gradient-to-b from-[#241806]/95 to-[#140d03]/95 border border-[#facc15]/55 px-2.5 py-2 flex flex-col gap-1.5 shadow-[inset_0_1px_0_rgba(254,240,138,0.18)]"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <ExperienceDisciplineTexture kind="player_xp" size="sm" />
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-extrabold text-[#fef08a] leading-tight truncate">
                              Account Legacy XP
                            </div>
                            <div className="text-[9.5px] text-[#fde68a]/70 leading-tight truncate">
                              Main Account Progression
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[9.5px] font-mono-num tabular-nums text-[#e2e8f0] leading-none">
                            {formatHudNumber(mainProgress.currentXpSafe)}/
                            {mainProgress.ratioAvailable && mainProgress.nextXpSafe
                              ? formatHudNumber(mainProgress.nextXpSafe)
                              : '--'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-[4px] bg-[#2c1c05] border border-[#facc15]/75 text-[9.5px] font-mono-num tabular-nums font-black text-[#fef08a] leading-none">
                            LV.{formatHudNumber(level)}
                          </span>
                        </div>
                      </div>

                      <SegmentedExperienceBar
                        kind="player_xp"
                        targetPct={mainProgress.pct}
                        durationMs={900}
                      />
                    </div>

                    {/* TIER 2: Mastery Disciplines */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between px-0.5 text-[10px]">
                        <span
                          className={`font-semibold ${
                            isAdmin ? 'text-[#fde68a]' : 'text-[#bae6fd]'
                          }`}
                        >
                          Mastery Disciplines
                        </span>
                        <span
                          className={`font-mono-num ${
                            isAdmin ? 'text-[#d4a678]' : 'text-[#7ea4ca]'
                          }`}
                        >
                          2 Discipline Coins
                        </span>
                      </div>

                      <div
                        data-testid="profile-mastery-medallions-grid"
                        className="grid grid-cols-1 gap-1.5"
                      >
                        {/* Crop Mastery Coin Card */}
                        <div
                          data-testid="profile-mastery-card-crop_xp"
                          data-highlighted={highlightedKind === 'crop_xp' ? 'true' : 'false'}
                          className={`rounded-[9px] bg-[#041b13]/92 border px-2.5 py-2 flex flex-col gap-1.5 transition-all duration-300 ${
                            highlightedKind === 'crop_xp'
                              ? 'border-[#fde047] ring-2 ring-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                              : 'border-[#34d399]/50 shadow-[inset_0_1px_0_rgba(110,231,183,0.12)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <MasteryCoinMedallionIcon kind="crop_xp" size="sm" />
                              <span className="text-[11px] font-bold text-[#6ee7b7] leading-none truncate">
                                Crop Mastery
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[9.5px] font-mono-num tabular-nums text-[#cbd5e1]">
                                {formatHudNumber(cropProgress.currentXpSafe)}/
                                {cropProgress.ratioAvailable && cropProgress.nextXpSafe
                                  ? formatHudNumber(cropProgress.nextXpSafe)
                                  : '--'}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-[#052e1c] border border-[#34d399]/70 text-[9px] font-mono-num tabular-nums font-black text-[#a7f3d0] leading-none">
                                LV.{formatHudNumber(cropMasteryLevel)}
                              </span>
                            </div>
                          </div>

                          <SegmentedExperienceBar
                            kind="crop_xp"
                            targetPct={cropProgress.pct}
                            durationMs={900}
                            compact={true}
                          />
                        </div>

                        {/* Farmablock Mastery Coin Card */}
                        <div
                          data-testid="profile-mastery-card-farmablock_xp"
                          data-highlighted={
                            highlightedKind === 'farmablock_xp' ? 'true' : 'false'
                          }
                          className={`rounded-[9px] bg-[#06192e]/92 border px-2.5 py-2 flex flex-col gap-1.5 transition-all duration-300 ${
                            highlightedKind === 'farmablock_xp'
                              ? 'border-[#fde047] ring-2 ring-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                              : 'border-[#38bdf8]/50 shadow-[inset_0_1px_0_rgba(125,211,252,0.12)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <MasteryCoinMedallionIcon kind="farmablock_xp" size="sm" />
                              <span className="text-[11px] font-bold text-[#7dd3fc] leading-none truncate">
                                Farmablock Mastery
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[9.5px] font-mono-num tabular-nums text-[#cbd5e1]">
                                {formatHudNumber(farmProgress.currentXpSafe)}/
                                {farmProgress.ratioAvailable && farmProgress.nextXpSafe
                                  ? formatHudNumber(farmProgress.nextXpSafe)
                                  : '--'}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-[#082644] border border-[#38bdf8]/70 text-[9px] font-mono-num tabular-nums font-black text-[#bae6fd] leading-none">
                                LV.{formatHudNumber(farmablockMasteryLevel)}
                              </span>
                            </div>
                          </div>

                          <SegmentedExperienceBar
                            kind="farmablock_xp"
                            targetPct={farmProgress.pct}
                            durationMs={900}
                            compact={true}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {profileTab === 'achievements' && (
                <div
                  key="profile-achievements"
                  className="flex flex-col gap-1.5 min-h-0 flex-1 overflow-y-auto pr-0.5 pb-1.5 hud-subview-enter"
                >
                  <div className="flex items-center justify-between px-0.5 text-[10.5px]">
                    <span
                      className={`font-semibold ${
                        isAdmin ? 'text-[#fde68a]' : 'text-[#bae6fd]'
                      }`}
                    >
                      Milestones &amp; Rewards
                    </span>
                    <span
                      className={`font-mono-num tabular-nums ${
                        isAdmin ? 'text-[#d4a678]' : 'text-[#7ea4ca]'
                      }`}
                    >
                      {claimedAchievements.length}/{ACHIEVEMENTS.length} Claimed
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {ACHIEVEMENTS.map((ach) => {
                      const progress = Math.min(ach.target, stats[ach.statKey] ?? 0);
                      const pct = ach.target > 0 ? Math.min(100, (progress / ach.target) * 100) : 0;
                      const claimed = claimedAchievements.includes(ach.id);
                      const ready = progress >= ach.target && !claimed;

                      return (
                        <div
                          key={ach.id}
                          className={`rounded-[9px] border px-2.5 py-2 flex flex-col gap-1.5 ${
                            ready
                              ? 'bg-[#092720]/92 border-[#34d399]/75 shadow-[0_0_12px_rgba(52,211,153,0.16)]'
                              : isAdmin
                                ? 'bg-[#1a0b12]/90 border-[#6b3c28]/60'
                                : 'bg-[#07162a]/90 border-[#1e4268]/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="text-[11.5px] font-bold text-[#f8fafc] truncate leading-tight">
                                {ach.name}
                              </div>
                              <div className="text-[10px] font-mono-num tabular-nums text-[#cbd5e1]/85 flex items-center gap-1 flex-wrap mt-0.5">
                                <span>
                                  {formatHudNumber(progress)}/{formatHudNumber(ach.target)}
                                </span>
                                <span aria-hidden="true" className="opacity-45">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-0.5 font-bold text-[#fca5a5]">
                                  <span>+{formatHudNumber(ach.gemReward)}</span>
                                  <RedGemIcon className="w-2.5 h-2.5 shrink-0" />
                                </span>
                                <span aria-hidden="true" className="opacity-45">
                                  ·
                                </span>
                                <span className="text-[#fde68a]">
                                  +{formatHudNumber(ach.xpReward)} XP
                                </span>
                              </div>
                            </div>

                            {claimed ? (
                              <span className="text-[10px] font-bold text-[#6ee7b7] shrink-0">
                                Claimed
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!ready}
                                onClick={() => onClaimAchievement(ach.id)}
                                className="px-2.5 py-1 rounded-[6px] border border-[#34d399]/75 bg-[#065f46] hover:bg-[#047857] disabled:opacity-35 disabled:cursor-not-allowed text-[10px] font-bold text-[#ecfdf5] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                              >
                                Claim
                              </button>
                            )}
                          </div>

                          {/* Slim Milestone Progress Bar */}
                          <div className="h-[3px] w-full rounded-full bg-black/45 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                claimed || ready
                                  ? 'bg-[#34d399]'
                                  : isAdmin
                                    ? 'bg-[#f5b942]/80'
                                    : 'bg-[#38bdf8]/80'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {profileTab === 'wardrobe' && (
                <ProfileGearQuickView
                  role={role}
                  isPortrait={isPortrait}
                  compactSideView={true}
                  equipped={equipped}
                  inventory={inventory}
                  onEquipWearable={onEquipWearable}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

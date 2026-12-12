import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Crosshair,
  Eye,
  Home,
  LogOut,
  Maximize2,
  Paintbrush,
  RotateCcw,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Users,
  Vibrate,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  getItemDef,
  type PlayerStatKey,
} from '../../game/catalog.ts';
import {
  getWardrobeSlotForItem,
  isWardrobeItem,
  masteryXpForNextLevel,
  xpForNextLevel,
} from '../../game/rules.ts';
import type { GameConfig } from '../../game/config.ts';
import { formatHudNumber } from '../../game/format.ts';
import type {
  FriendEntry,
  FriendRequestEntry,
  InventorySlot,
  UserRole,
} from '../../game/network.ts';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { FisherPointIcon } from '../FisherPointIcon.tsx';
import { AnimatedCurrencyValue } from '../AnimatedCurrencyValue.tsx';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

const RoleBadgeIcon: React.FC<{
  kind: 'admin' | 'owner' | 'guest';
  className?: string;
}> = ({ kind, className = 'w-4 h-4 shrink-0' }) => {
  if (kind === 'admin') {
    return (
      <svg viewBox="0 0 20 20" className={className} aria-label="Administrator">
        <circle cx="10" cy="10" r="8.5" fill="#2a0f18" stroke="#ff9f1c" strokeWidth="2" />
        <rect x="5" y="11" width="10" height="2.2" fill="#fde047" />
        <rect x="5" y="7" width="2.2" height="4.5" fill="#fde047" />
        <rect x="8.9" y="5.8" width="2.2" height="5.6" fill="#fde047" />
        <rect x="12.8" y="7" width="2.2" height="4.5" fill="#fde047" />
        <rect x="6.8" y="9" width="6.4" height="2.2" fill="#fde047" />
        <rect x="9.1" y="9.1" width="1.8" height="1.8" fill="#38e8d8" />
      </svg>
    );
  }
  if (kind === 'owner') {
    return (
      <svg viewBox="0 0 18 18" className={className} aria-label="World Owner">
        <circle cx="9" cy="9" r="7.5" fill="#132336" stroke="#facc15" strokeWidth="1.8" />
        <rect x="5" y="9.5" width="8" height="2.2" fill="#fde047" />
        <rect x="5" y="6.8" width="2" height="2.8" fill="#fde047" />
        <rect x="8" y="6.2" width="2" height="3.4" fill="#fde047" />
        <rect x="11" y="6.8" width="2" height="2.8" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" className={className} aria-label="Explorer">
      <circle cx="9" cy="9" r="7.5" fill="#132336" stroke="#94a3b8" strokeWidth="1.8" />
      <polygon points="9,5.3 12.7,9 9,12.7 5.3,9" fill="#cbd5e1" />
    </svg>
  );
};

export interface PauseMenuModalProps {
  worldName: string;
  playerId?: string;
  playerName: string;
  worldOwner?: string | null;
  playerCount: number;
  level: number;
  xp?: number;
  gems: number;
  alterbits?: number;
  pixobytes?: number;
  cropMasteryXp?: number;
  cropMasteryLevel?: number;
  farmablockMasteryXp?: number;
  farmablockMasteryLevel?: number;
  gameConfig?: GameConfig;
  inventory?: InventorySlot[];
  equipped?: EquippedWearables;
  stats?: Record<PlayerStatKey, number>;
  claimedAchievements?: string[];
  friends?: FriendEntry[];
  incomingRequests?: FriendRequestEntry[];
  role: UserRole;
  adminWorldEdit: boolean;
  friendsCount: number;
  incomingRequestsCount: number;
  showPanelView: boolean;
  touchEnabled: boolean;
  muted: boolean;
  hapticsEnabled?: boolean;
  isFullscreen: boolean;
  showGhostPreview: boolean;
  showReachRing: boolean;
  onResume: () => void;
  onRespawn?: () => void;
  onOpenPanel: (panel: 'profile' | 'admin' | 'store') => void;
  onClaimAchievement?: (achievementId: string) => void;
  onEquipWearable?: (itemId: number) => void;
  onFriendAction?: (
    action: 'send_request' | 'accept' | 'decline' | 'remove',
    targetNameOrId: string
  ) => void;
  onJoinWorld?: (worldName: string) => void;
  onTogglePanelView: () => void;
  onToggleTouch: () => void;
  onToggleMute: () => void;
  onToggleHaptics?: () => void;
  onToggleFullscreen: () => void;
  onToggleGhostPreview?: () => void;
  onToggleReachRing?: () => void;
  ownedWorldName?: string | null;
  onEnterMyWorld?: () => void;
  onToggleAdminWorldEdit?: (enabled: boolean) => void;
  onOpenLeaderboard?: () => void;
  onReturnToHub: () => void;
  onLeaveWorld: () => void;
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = React.memo(
  ({
    worldName,
    ownedWorldName = null,
    playerId = '',
    playerName,
    worldOwner = null,
    playerCount,
    level,
    xp = 0,
    gems,
    alterbits = 0,
    pixobytes = 0,
    cropMasteryXp = 0,
    cropMasteryLevel = 1,
    farmablockMasteryXp = 0,
    farmablockMasteryLevel = 1,
    gameConfig,
    inventory = [],
    equipped = {},
    stats = {} as Record<PlayerStatKey, number>,
    claimedAchievements = [],
    friends = [],
    incomingRequests = [],
    role,
    adminWorldEdit,
    friendsCount,
    incomingRequestsCount,
    showPanelView,
    touchEnabled,
    muted,
    hapticsEnabled = true,
    isFullscreen,
    showGhostPreview,
    showReachRing,
    onResume,
    onRespawn,
    onOpenPanel,
    onClaimAchievement,
    onEquipWearable,
    onFriendAction,
    onJoinWorld,
    onEnterMyWorld,
    onTogglePanelView,
    onToggleTouch,
    onToggleMute,
    onToggleHaptics,
    onToggleFullscreen,
    onToggleGhostPreview,
    onToggleReachRing,
    onToggleAdminWorldEdit,
    onOpenLeaderboard,
    onReturnToHub,
    onLeaveWorld,
  }) => {
    const [menuSection, setMenuSection] = useState<
      | 'root'
      | 'explorer'
      | 'explorer_profile'
      | 'explorer_friends'
      | 'options'
      | 'admin'
      | 'session'
    >('root');
    const [profileTab, setProfileTab] = useState<'wallet' | 'achievements' | 'wardrobe'>('wallet');
    const [friendInput, setFriendInput] = useState<string>('');

    const handleStepBack = () => {
      if (menuSection === 'explorer_profile' || menuSection === 'explorer_friends') {
        setMenuSection('explorer');
      } else {
        setMenuSection('root');
      }
    };

    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === 'Escape') {
          e.preventDefault();
          if (menuSection === 'explorer_profile' || menuSection === 'explorer_friends') {
            setMenuSection('explorer');
          } else if (menuSection !== 'root') {
            setMenuSection('root');
          } else {
            onResume();
          }
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [menuSection, onResume]);

    const nextXp = xpForNextLevel(level, gameConfig?.datasets?.playerMainXp);
    const wearablesInBag = inventory.filter(
      (s) => isWardrobeItem(s.itemId) && s.qty > 0
    );

    return (
      <div
        data-testid="game-menu-view"
        className="pointer-events-auto fixed inset-0 z-30 bg-[#040814]/70 backdrop-blur-[4px] flex items-center justify-center p-2.5 sm:p-4"
      >
        <div className="w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto pixel-wood-box hud-window-enter p-2.5 sm:p-3 flex flex-col gap-2 text-[#ecf6ff]">
          {/* Unified Header with Back navigation + Gem Ticker + Mandatory Top-Right Red Cross Close Box */}
          <div className="pixel-wood-header -mx-2.5 sm:-mx-3 -mt-2.5 sm:-mt-3 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {menuSection !== 'root' && (
                <button
                  type="button"
                  data-testid="game-menu-back-btn"
                  onClick={handleStepBack}
                  className="px-2 py-1 rounded-[7px] bg-[#0a1930] hover:bg-[#112a4d] border border-[#36628f] text-[10px] font-pixel text-[#ecf6ff] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
              <h2 className="ui-pixel-heading text-sm text-[#ecf6ff] truncate">
                {menuSection === 'root'
                  ? 'Game Menu'
                  : menuSection === 'explorer'
                    ? 'Explorer & Social'
                    : menuSection === 'explorer_profile'
                      ? 'Profile & Wallet'
                      : menuSection === 'explorer_friends'
                        ? 'Friends & Social'
                        : menuSection === 'options'
                          ? 'Options'
                          : menuSection === 'admin'
                            ? 'Admin Suite'
                            : 'Session'}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[#060d1b]/85 border border-[#2c537e] text-[11px] font-mono-num font-bold text-[#ecf6ff]">
                <span className="text-[#96b7d8]">LVL {formatHudNumber(level)} ·</span>
                <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
                <AnimatedCurrencyValue value={gems} testId="pause-menu-gems-ticker" />
              </span>
              <button
                type="button"
                data-testid="menu-respawn-button"
                aria-label="Respawn to Entry Gate"
                title="Respawn back to the world entry gate"
                onClick={() => {
                  onRespawn?.();
                  onResume();
                }}
                className="w-7 h-7 rounded-[7px] bg-[#0a1e36] hover:bg-[#123258] border border-[#38bdf8]/65 hover:border-[#7dd3fc] text-[#7dd3fc] hover:text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <WindowCloseButton
                testId="game-menu-close-btn"
                ariaLabel="Close Game Menu"
                onClick={onResume}
              />
            </div>
          </div>

          {menuSection === 'root' && (
            <div key="menu-root" className="hud-subview-enter grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="menu-gemstore-button"
                onClick={() => {
                  onResume();
                  onOpenPanel('store');
                }}
                className="pixel-btn pixel-btn-primary sm:col-span-2 min-h-[44px] !py-2 !px-3 flex items-center justify-between gap-2.5 text-left"
                title="Open Gem Store"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <RedGemIcon className="w-4 h-4 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]" />
                  <span className="font-pixel text-[11px] uppercase tracking-wider text-white truncate">
                    Gem Store
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#060d1b]/75 border border-[#7dd3fc]/45 text-[11px] font-mono-num font-bold text-[#fde68a] shrink-0">
                  <RedGemIcon className="w-3 h-3 shrink-0" />
                  <span>{formatHudNumber(gems)}</span>
                </span>
              </button>

              <button
                type="button"
                data-testid="menu-category-explorer"
                onClick={() => setMenuSection('explorer')}
                className="pixel-slot min-h-[44px] px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer hover:!border-[#38bdf8] hover:!bg-[#0d223d] transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <span className="font-pixel text-[11px] uppercase text-[#ecf6ff] truncate">
                    Explorer &amp; Social
                  </span>
                </span>
                {incomingRequestsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#dc2626] border border-[#fca5a5]/70 text-[9px] font-mono-num font-bold text-white shrink-0">
                    {incomingRequestsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="menu-category-options"
                onClick={() => setMenuSection('options')}
                className="pixel-slot min-h-[44px] px-3 py-2 text-left flex items-center gap-2 cursor-pointer hover:!border-[#2dd4bf] hover:!bg-[#0b2638] transition-colors"
              >
                <Sliders className="w-4 h-4 text-[#2dd4bf] shrink-0" />
                <span className="font-pixel text-[11px] uppercase text-[#ecf6ff] truncate">
                  Options
                </span>
              </button>

              {onOpenLeaderboard && (
                <button
                  type="button"
                  data-testid="menu-fishing-leaderboard-btn"
                  onClick={onOpenLeaderboard}
                  className="pixel-slot sm:col-span-2 min-h-[44px] px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer !border-[#38bdf8]/55 hover:!border-[#7dd3fc] hover:!bg-[#0b2440] transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <FisherPointIcon size={18} title="Fisher Points (Fp)" />
                    <span className="font-pixel text-[11px] uppercase text-[#ecf6ff] truncate">
                      Fishing Leaderboard
                    </span>
                  </span>
                  <span className="text-[10px] font-pixel text-[#7dd3fc] shrink-0">
                    TOP 100
                  </span>
                </button>
              )}

              {role === 'admin' && (
                <button
                  type="button"
                  data-testid="menu-category-admin"
                  onClick={() => setMenuSection('admin')}
                  className="pixel-slot min-h-[44px] px-3 py-2 text-left flex items-center justify-between gap-2 cursor-pointer !border-[#f5b942]/60 hover:!border-[#fde047] hover:!bg-[#2a1a08]/85 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Shield className="w-4 h-4 text-[#f5b942] shrink-0" />
                    <span className="font-pixel text-[11px] uppercase text-[#fde68a] truncate">
                      Admin
                    </span>
                  </span>
                  {adminWorldEdit && (
                    <span className="px-1.5 py-0.5 rounded-[4px] bg-[#052e16] border border-[#34d399]/65 text-[8px] font-mono-num font-bold text-[#6ee7b7] shrink-0">
                      SYSEDIT
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                data-testid="menu-category-session"
                onClick={() => setMenuSection('session')}
                className={`pixel-slot min-h-[44px] px-3 py-2 text-left flex items-center gap-2 cursor-pointer hover:!border-[#f87171]/70 hover:!bg-[#26111c]/80 transition-colors ${
                  role !== 'admin' ? 'sm:col-span-2' : ''
                }`}
              >
                <LogOut className="w-4 h-4 text-[#fca5a5] shrink-0" />
                <span className="font-pixel text-[11px] uppercase text-[#ecf6ff] truncate">
                  Session
                </span>
              </button>
            </div>
          )}

          {menuSection === 'explorer' && (
            <div key="menu-explorer" className="hud-subview-enter flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="menu-profile-button"
                onClick={() => setMenuSection('explorer_profile')}
                className="pixel-slot min-h-[44px] px-3 py-2 flex items-center gap-2.5 cursor-pointer hover:!border-[#38bdf8] text-left"
              >
                <Wallet className="w-4 h-4 text-[#38bdf8] shrink-0" />
                <span className="font-pixel text-[11px] text-[#ecf6ff]">Profile &amp; Wallet</span>
              </button>

              <button
                type="button"
                data-testid="menu-friends-button"
                onClick={() => setMenuSection('explorer_friends')}
                className="pixel-slot min-h-[44px] px-3 py-2 flex items-center justify-between gap-2.5 cursor-pointer hover:!border-[#38bdf8] text-left"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <span className="font-pixel text-[11px] text-[#ecf6ff]">Friends</span>
                </span>
                {incomingRequestsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[#dc2626] text-[9px] font-mono-num font-bold text-white shrink-0">
                    {incomingRequestsCount}
                  </span>
                )}
              </button>
            </div>
          )}

          {menuSection === 'explorer_profile' && (() => {
            const nextCropXp = masteryXpForNextLevel(
              cropMasteryLevel,
              gameConfig?.datasets?.cropMastery ?? 'crop'
            );
            const cropPct = Math.min(100, Math.round((cropMasteryXp / Math.max(1, nextCropXp)) * 100));
            const nextFarmXp = masteryXpForNextLevel(
              farmablockMasteryLevel,
              gameConfig?.datasets?.farmablockMastery ?? 'farmablock'
            );
            const farmPct = Math.min(100, Math.round((farmablockMasteryXp / Math.max(1, nextFarmXp)) * 100));
            return (
              <div
                key="menu-explorer-profile"
                data-testid="menu-explorer-profile-view"
                className="hud-subview-enter flex flex-col gap-2.5"
              >
                <div className="flex flex-col gap-1">
                  <div
                    className={`rounded-[7px] px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                      role === 'admin' ? 'hud-admin-namebox' : 'hud-metallic-player'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <RoleBadgeIcon
                        kind={role === 'admin' ? 'admin' : worldOwner === playerId ? 'owner' : 'guest'}
                        className="w-6 h-6 shrink-0"
                      />
                      <span
                        className={`hud-nameplate-text text-[18px] font-bold tracking-tight leading-none truncate ${
                          role === 'admin' ? 'text-[#fde047]' : 'text-[#ffffff]'
                        }`}
                      >
                        {playerName}
                      </span>
                    </span>
                    <span
                      className={`text-xs font-mono-num font-bold leading-none shrink-0 ${
                        role === 'admin' ? 'text-[#fde68a]' : 'text-[#ecf6ff]'
                      }`}
                    >
                      Lv.{formatHudNumber(level)}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] font-mono-num px-0.5 ${
                      role === 'admin' ? 'text-[#fcd34d]' : 'text-[#96b7d8]'
                    }`}
                  >
                    XP {formatHudNumber(xp)}/{formatHudNumber(nextXp)} · {claimedAchievements.length}/{ACHIEVEMENTS.length} Ach
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    data-testid="profile-tab-wallet"
                    onClick={() => setProfileTab('wallet')}
                    className={`py-1 rounded-[8px] border text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                      profileTab === 'wallet'
                        ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                        : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8] hover:text-[#ecf6ff]'
                    }`}
                  >
                    <Wallet className="w-3 h-3" />
                    <span>My Wallet</span>
                  </button>
                  <button
                    type="button"
                    data-testid="profile-tab-achievements"
                    onClick={() => setProfileTab('achievements')}
                    className={`py-1 rounded-[8px] border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      profileTab === 'achievements'
                        ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                        : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8] hover:text-[#ecf6ff]'
                    }`}
                  >
                    Achievements
                  </button>
                  <button
                    type="button"
                    data-testid="profile-tab-wardrobe"
                    onClick={() => setProfileTab('wardrobe')}
                    className={`py-1 rounded-[8px] border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      profileTab === 'wardrobe'
                        ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                        : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8] hover:text-[#ecf6ff]'
                    }`}
                  >
                    Gear ({wearablesInBag.length})
                  </button>
                </div>

                {profileTab === 'wallet' && (
                  <div data-testid="profile-wallet-panel" className="flex flex-col gap-2">
                    <div className="flex flex-col gap-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="pixel-slot p-2 flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-[#fca5a5]">
                            <RedGemIcon className="w-3 h-3 shrink-0" />
                            <span>Gems</span>
                          </span>
                          <span className="text-sm font-mono-num font-bold text-[#ecf6ff]">
                            <AnimatedCurrencyValue value={gems} testId="wallet-gems-ticker" />
                          </span>
                        </div>
                        <div className="pixel-slot p-2 flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-[#5eead4]">
                            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>DigiBits</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-sm font-mono-num font-bold text-[#fde68a]">
                            <AnimatedCurrencyValue value={alterbits} testId="wallet-alterbits-ticker" />
                            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                          </span>
                        </div>
                      </div>
                      {pixobytes > 0 && (
                        <div
                          data-testid="profile-wallet-pixobyte-brick"
                          className="pixel-slot px-2.5 py-1.5 flex items-center justify-between gap-2 !border-[#2dd4bf]/60 !bg-[#0a2335]/85"
                        >
                          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase font-bold text-[#5eead4]">
                            <PixobyteIcon size={18} className="shrink-0" />
                            <span>Pixobyte</span>
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#061121] border border-[#2dd4bf]/60 text-xs font-mono-num font-bold text-[#ecf6ff]">
                            <AnimatedCurrencyValue value={pixobytes} testId="wallet-pixobytes-ticker" />
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="hud-subpanel p-2 flex flex-col gap-2">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#6ee7b7]">Crop Mastery</span>
                          <span className="font-mono-num font-bold text-[#ecf6ff]">
                            LVL {formatHudNumber(cropMasteryLevel)} · {formatHudNumber(cropMasteryXp)}/{formatHudNumber(nextCropXp)} XP
                          </span>
                        </div>
                        <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                          <div className="h-full rounded-[4px] bg-[#34d399]" style={{ width: `${cropPct}%` }} />
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#7dd3fc]">Farmablock Mastery</span>
                          <span className="font-mono-num font-bold text-[#ecf6ff]">
                            LVL {formatHudNumber(farmablockMasteryLevel)} · {formatHudNumber(farmablockMasteryXp)}/{formatHudNumber(nextFarmXp)} XP
                          </span>
                        </div>
                        <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                          <div className="h-full rounded-[4px] bg-[#38bdf8]" style={{ width: `${farmPct}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {profileTab === 'achievements' && (
                  <div className="flex flex-col gap-1 max-h-60 overflow-y-auto pr-1">
                    {ACHIEVEMENTS.map((ach) => {
                      const progress = Math.min(ach.target, stats[ach.statKey] ?? 0);
                      const claimed = claimedAchievements.includes(ach.id);
                      const ready = progress >= ach.target && !claimed;
                      return (
                        <div
                          key={ach.id}
                          className="pixel-slot flex items-center justify-between gap-2 px-2 py-1.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-[#ecf6ff] truncate">{ach.name}</div>
                            <div className="text-[10px] font-mono-num text-[#fde68a] flex items-center gap-1 flex-wrap">
                              <span>
                                {formatHudNumber(progress)}/{formatHudNumber(ach.target)} ·
                              </span>
                              <span className="inline-flex items-center gap-0.5 font-bold text-[#fca5a5]">
                                <span>+{formatHudNumber(ach.gemReward)}</span>
                                <RedGemIcon className="w-2.5 h-2.5 shrink-0" />
                              </span>
                              <span>· +{formatHudNumber(ach.xpReward)}XP</span>
                            </div>
                          </div>
                          {claimed ? (
                            <span className="px-2 py-0.5 rounded-[6px] bg-[#052e16]/80 border border-[#34d399]/65 text-[10px] font-bold text-[#6ee7b7] shrink-0">
                              Claimed
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!ready}
                              onClick={() => onClaimAchievement?.(ach.id)}
                              className="pixel-btn pixel-btn-emerald disabled:opacity-40 !py-1 !px-2 !text-[10px] shrink-0"
                            >
                              Claim
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {profileTab === 'wardrobe' && (
                  <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
                    {wearablesInBag.length === 0 ? (
                      <p className="text-xs text-[#96b7d8]">No wearables or handheld tools owned yet.</p>
                    ) : (
                      wearablesInBag.map((slot, idx) => {
                        const def = getItemDef(slot.itemId);
                        if (!def) return null;
                        const slotCat = getWardrobeSlotForItem(slot.itemId);
                        const isEq = Boolean(
                          slotCat && equipped[slotCat] === slot.itemId
                        );
                        return (
                          <div
                            key={slot.rodInstanceId ?? `${slot.itemId}-${idx}`}
                            className="pixel-slot flex items-center justify-between p-2"
                          >
                            <div className="flex items-center gap-2">
                              <img
                                src={getItemIconUrl(slot.itemId)}
                                alt={def.name}
                                className="w-7 h-7 pixelated"
                                referrerPolicy="no-referrer"
                              />
                              <div>
                                <div className="text-xs font-bold text-[#ecf6ff]">{def.name}</div>
                                <div className="text-[10px] text-[#7dd3fc] uppercase">
                                  {slotCat ?? 'gear'}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onEquipWearable?.(slot.itemId)}
                              className={`pixel-btn !py-1 !px-2.5 !text-[10px] ${
                                isEq ? 'pixel-btn-gold' : 'pixel-btn-primary'
                              }`}
                            >
                              {isEq ? 'Unequip' : 'Equip'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {menuSection === 'explorer_friends' && (
            <div
              key="menu-explorer-friends"
              data-testid="menu-explorer-friends-view"
              className="hud-subview-enter flex flex-col gap-2.5"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (friendInput.trim()) {
                    onFriendAction?.('send_request', friendInput.trim());
                    setFriendInput('');
                  }
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={friendInput}
                  onChange={(e) => setFriendInput(e.target.value)}
                  placeholder="Add friend by player name..."
                  className="hud-input flex-1 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="pixel-btn pixel-btn-emerald !py-1.5 !px-3 !text-[10px]"
                >
                  Add
                </button>
              </form>

              {incomingRequests.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold text-[#fde68a]">
                    Friend Requests ({incomingRequests.length})
                  </span>
                  {incomingRequests.map((req) => (
                    <div
                      key={req.fromId}
                      className="hud-subpanel flex items-center justify-between px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-bold text-[#ecf6ff]">{req.fromName}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onFriendAction?.('accept', req.fromId)}
                          className="pixel-btn pixel-btn-emerald !py-0.5 !px-2 !text-[10px]"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => onFriendAction?.('decline', req.fromId)}
                          className="pixel-btn pixel-btn-ruby !py-0.5 !px-2 !text-[10px]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-1 overflow-y-auto max-h-56">
                <span className="text-[11px] font-bold text-[#96b7d8]">
                  Friends ({friends.length})
                </span>
                {friends.length === 0 ? (
                  <p className="text-xs text-[#96b7d8]">
                    No friends added yet. Meet players in worlds and send them a request!
                  </p>
                ) : (
                  friends.map((f) => (
                    <div
                      key={f.id}
                      className="pixel-slot flex items-center justify-between px-2.5 py-1.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#ecf6ff]">{f.name}</div>
                        <div className="text-[10px] text-[#7dd3fc]">
                          {f.online ? `Online · ${f.worldName ?? 'Lobby'}` : 'Offline'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {f.online && f.worldName && (
                          <button
                            type="button"
                            onClick={() => {
                              onJoinWorld?.(f.worldName!);
                              onResume();
                            }}
                            className="pixel-btn pixel-btn-primary !py-1 !px-2 !text-[10px]"
                          >
                            Visit
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onFriendAction?.('remove', f.id)}
                          className="px-1.5 py-1 rounded-[7px] bg-[#0a192e] border border-[#2c537e] text-[#96b7d8] hover:text-[#fca5a5] text-[11px] font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {menuSection === 'options' && (
            <div key="menu-options" className="hud-subview-enter grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="menu-panel-view-button"
                onClick={onTogglePanelView}
                className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                  showPanelView
                    ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                    : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>Panel View</span>
                </span>
                <span className="font-mono-num text-[10px] uppercase">{showPanelView ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                data-testid="menu-touch-pad-button"
                onClick={onToggleTouch}
                className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                  touchEnabled
                    ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                    : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Touch Pad</span>
                </span>
                <span className="font-mono-num text-[10px] uppercase">{touchEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                data-testid="menu-audio-button"
                onClick={onToggleMute}
                className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                  muted
                    ? 'bg-[#450a0a]/85 border-[#f87171]/70 text-[#fecaca]'
                    : 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {muted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
                  <span>Audio</span>
                </span>
                <span className="font-mono-num text-[10px] uppercase">{muted ? 'MUTED' : 'ON'}</span>
              </button>

              {onToggleHaptics && (
                <button
                  type="button"
                  data-testid="menu-haptics-button"
                  onClick={onToggleHaptics}
                  className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                    hapticsEnabled
                      ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                      : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Vibrate className="w-4 h-4 shrink-0" />
                    <span>Haptics</span>
                  </span>
                  <span className="font-mono-num text-[10px] uppercase">{hapticsEnabled ? 'ON' : 'OFF'}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="menu-fullscreen-button"
                onClick={onToggleFullscreen}
                className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                  isFullscreen
                    ? 'bg-[#0c3559] border-[#38bdf8] text-[#ecf6ff]'
                    : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8]'
                }`}
                aria-label="Toggle fullscreen"
              >
                <span className="flex items-center gap-2">
                  <Maximize2 className="w-4 h-4 shrink-0" />
                  <span>Fullscreen</span>
                </span>
                <span className="font-mono-num text-[10px] uppercase">{isFullscreen ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                data-testid="menu-ghost-preview-button"
                onClick={() => onToggleGhostPreview?.()}
                className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                  showGhostPreview
                    ? 'bg-[#062d26] border-[#34d399]/75 text-[#ecfdf5]'
                    : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Ghost Preview</span>
                </span>
                <span className="font-mono-num text-[10px] uppercase">{showGhostPreview ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                data-testid="menu-reach-ring-button"
                onClick={() => onToggleReachRing?.()}
                className={`flex items-center justify-between gap-2 py-2.5 px-3 rounded-[9px] border text-xs font-bold cursor-pointer transition-colors ${
                  showReachRing
                    ? 'bg-[#062d26] border-[#34d399]/75 text-[#ecfdf5]'
                    : 'bg-[#081223]/80 border-[#284a70] text-[#96b7d8]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Crosshair className="w-4 h-4 shrink-0" />
                  <span>Reach Ring</span>
                </span>
                <span className="font-mono-num text-[10px] uppercase">{showReachRing ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          )}

          {menuSection === 'admin' && role === 'admin' && (
            <div key="menu-admin" className="hud-subview-enter flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="menu-admin-panel-button"
                aria-label="Admin Dev Panel"
                onClick={() => {
                  onResume();
                  onOpenPanel('admin');
                }}
                className="pixel-btn pixel-btn-gold w-full min-h-[44px] !py-2 !px-3 flex items-center gap-2.5 text-left"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span className="font-pixel text-[11px] uppercase">Open Admin Panel</span>
              </button>

              <button
                type="button"
                data-testid="menu-sysedit-button"
                onClick={() => {
                  onToggleAdminWorldEdit?.(!adminWorldEdit);
                  onResume();
                }}
                className={`pixel-btn w-full min-h-[44px] !py-2 !px-3 flex items-center justify-between gap-2.5 ${
                  adminWorldEdit ? 'pixel-btn-emerald' : 'pixel-btn-wood'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Paintbrush className="w-4 h-4 shrink-0" />
                  <span className="font-pixel text-[11px] uppercase">SysEdit Mode</span>
                </span>
                <span className="text-[10px] font-mono-num uppercase">
                  {adminWorldEdit ? 'ACTIVE' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {menuSection === 'session' && (
            <div key="menu-session" className="hud-subview-enter flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="menu-my-world-button"
                onClick={() => {
                  if (onEnterMyWorld) onEnterMyWorld();
                  else onJoinWorld?.(ownedWorldName || 'NEXUS');
                  onResume();
                }}
                className="pixel-btn pixel-btn-emerald w-full min-h-[44px] !py-2 !px-3 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <Home className="w-4 h-4 shrink-0" />
                  <span className="font-pixel text-[11px] uppercase">My World</span>
                </span>
                {ownedWorldName && (
                  <span className="text-[10px] font-mono-num text-[#d1fae5] truncate max-w-[120px]">
                    {ownedWorldName}
                  </span>
                )}
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="menu-return-hub-button"
                  onClick={onReturnToHub}
                  className="pixel-btn pixel-btn-primary min-h-[44px] !py-2 !px-2.5 flex items-center justify-center gap-1.5 !text-[11px]"
                >
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>World Hub</span>
                </button>
                <button
                  type="button"
                  data-testid="menu-sign-out-button"
                  onClick={onLeaveWorld}
                  className="pixel-btn pixel-btn-danger min-h-[44px] !py-2 !px-2.5 flex items-center justify-center gap-1.5 !text-[11px]"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

PauseMenuModal.displayName = 'PauseMenuModal';

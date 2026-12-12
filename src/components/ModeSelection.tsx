import React, { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import {
  canManageAnnouncements,
  filterPublicAnnouncements,
  formatAnnouncementExpiry,
  parseAnnouncementRichBlocks,
  resolveFrontPageAnnouncement,
  type AnnouncementBannerPreset,
  type AnnouncementCategory,
  type AnnouncementManageOptions,
  type AnnouncementThemeAccent,
  type FormattedInlineSpan,
  type GameAnnouncement,
} from '../game/announcements.ts';
import { ACHIEVEMENTS, type PlayerStatKey } from '../game/catalog.ts';
import { cloneGameConfig, DEFAULT_GAME_CONFIG, type GameConfig } from '../game/config.ts';
import { useViewportOrientation } from '../game/orientation.ts';
import type { InventorySlot, UserRole, WorldSummary } from '../game/network.ts';
import type { EquippedWearables } from '../game/pixelArt.ts';
import { xpForNextLevel } from '../game/rules.ts';
import { soundEngine } from '../game/audio.ts';
import { AlteriaWindow } from './AlteriaWindow.tsx';
import { AnimatedCurrencyValue } from './AnimatedCurrencyValue.tsx';
import { DigiBitsIcon } from './DigiBitsIcon.tsx';
import { PixobyteIcon } from './PixobyteIcon.tsx';
import { RedGemIcon } from './RedGemIcon.tsx';
import { PlayExploreBackdrop } from './PlayExploreBackdrop.tsx';
import { FrontPageAssignModal } from './FrontPageBannerSlot.tsx';
import { HubPlayPage } from './hub/HubPlayPage.tsx';
import { HubWorldsPage } from './hub/HubWorldsPage.tsx';
import { HubNewsPage } from './hub/HubNewsPage.tsx';
import { HubProfilePage } from './hub/HubProfilePage.tsx';
import {
  buildHubWorldRows,
  countReadyAchievements,
  HUB_PAGE_ORDER,
  resolveSlideDirection,
  type HubPageId,
  type SlideDirection,
} from './hub/hubLogic.ts';
import { useHubViewportBudgets } from './hub/useHubViewport.ts';
import { ServerInfoModal } from './hub/ServerInfoModal.tsx';
import { APP_NAME, APP_VERSION, type ServerIdentityInfo } from '../game/version.ts';
import { Compass, Globe, Megaphone, RefreshCw, Server, Shield, Trophy, User, WifiOff } from 'lucide-react';

const AnnouncementStudioModal = lazy(() => import('./AnnouncementStudioModal.tsx'));

if (import.meta.env.DEV) {
  void import('./AnnouncementStudioModal.tsx');
}

export interface ModeSelectionProps {
  playerName: string;
  role: UserRole;
  level: number;
  xp?: number;
  gems: number;
  alterbits?: number;
  pixobytes?: number;
  ownedWorldName?: string | null;
  cropMasteryXp?: number;
  cropMasteryLevel?: number;
  farmablockMasteryXp?: number;
  farmablockMasteryLevel?: number;
  gameConfig?: GameConfig;
  inventory?: InventorySlot[];
  equipped?: EquippedWearables;
  stats?: Record<PlayerStatKey, number>;
  claimedAchievements?: string[];
  worlds?: WorldSummary[];
  favoriteWorlds?: string[];
  recentWorlds?: string[];
  muted?: boolean;
  hapticsEnabled?: boolean;
  touchEnabled?: boolean;
  connected: boolean;
  announcements: GameAnnouncement[];
  toastMessage?: string | null;
  serverInfo?: ServerIdentityInfo | null;
  appVersion?: string;
  onServerInfoUpdated?: (next: ServerIdentityInfo) => void;
  onNotify?: (message: string) => void;
  onManageAnnouncement: (opts: AnnouncementManageOptions) => void;
  onReconnectNow: () => void;
  onEnterWorld: (worldName: string) => void;
  onRefreshWorlds?: () => void;
  onToggleFavoriteWorld?: (worldName: string) => void;
  onEquipWearable?: (itemId: number) => void;
  onClaimAchievement?: (achievementId: string) => void;
  onToggleMute?: () => void;
  onToggleHaptics?: () => void;
  onToggleTouch?: () => void;
  onOpenLeaderboard?: () => void;
  onSignOut: () => void;
}

const DEFAULT_HUB_STATS: Record<PlayerStatKey, number> = {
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

const MODES = [
  {
    id: 'nexus',
    title: 'NEXUS REALMS',
    subtitle: 'Build, own and share your personal realms.',
    detail: 'Persistent sandbox worlds · WorldCore & Share Locks',
    action: 'world',
    worldName: 'NEXUS',
  },
] as const;

void MODES;

const CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  promo: 'PROMOTIONAL SPOTLIGHT',
  update: 'MAJOR UPDATE',
  event: 'LIVE EVENT',
  patch: 'PATCH NOTES',
  alert: 'SERVER NOTICE',
};

const ACCENT_STYLES: Record<
  AnnouncementThemeAccent,
  {
    border: string;
    kicker: string;
    calloutBorder: string;
    calloutBg: string;
  }
> = {
  cyan: {
    border: 'border-[#38bdf8]/65 shadow-[0_0_20px_rgba(56,189,248,0.16)]',
    kicker: 'text-[#67e8f9]',
    calloutBorder: 'border-[#38bdf8]/55',
    calloutBg: 'bg-[#082046]/75',
  },
  gold: {
    border: 'border-[#facc15]/65 shadow-[0_0_20px_rgba(250,204,21,0.18)]',
    kicker: 'text-[#fde047]',
    calloutBorder: 'border-[#facc15]/55',
    calloutBg: 'bg-[#2c1f08]/70',
  },
  emerald: {
    border: 'border-[#34d399]/65 shadow-[0_0_20px_rgba(52,211,153,0.16)]',
    kicker: 'text-[#6ee7b7]',
    calloutBorder: 'border-[#34d399]/55',
    calloutBg: 'bg-[#062c24]/70',
  },
  purple: {
    border: 'border-[#a855f7]/65 shadow-[0_0_20px_rgba(168,85,247,0.18)]',
    kicker: 'text-[#d8b4fe]',
    calloutBorder: 'border-[#a855f7]/55',
    calloutBg: 'bg-[#22103b]/70',
  },
  ruby: {
    border: 'border-[#f87171]/65 shadow-[0_0_20px_rgba(248,113,113,0.18)]',
    kicker: 'text-[#fca5a5]',
    calloutBorder: 'border-[#f87171]/55',
    calloutBg: 'bg-[#361019]/70',
  },
};

export const PromoBannerArtwork: React.FC<{
  preset: AnnouncementBannerPreset;
  bannerImageUrl?: string;
  caption?: string;
  title: string;
  compact?: boolean;
}> = ({ preset, bannerImageUrl, caption, title, compact = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (preset === 'none' && !bannerImageUrl) {
    return null;
  }

  const showCustomImage =
    Boolean(bannerImageUrl) && !imgFailed && (preset === 'custom_url' || Boolean(bannerImageUrl));

  if (showCustomImage && bannerImageUrl) {
    return (
      <div
        className={`relative w-full ${
          compact ? 'h-14 mb-0.5' : 'h-24 sm:h-32 mb-1'
        } rounded-[8px] border border-[#38bdf8]/55 bg-[#060c22] overflow-hidden shrink-0 shadow-[inset_0_1px_0_rgba(165,243,252,0.2),0_4px_14px_rgba(2,6,23,0.55)]`}
      >
        <img
          src={bannerImageUrl}
          alt={caption || title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060c22]/90 via-[#060c22]/25 to-transparent" />
        {caption && (
          <div className="absolute bottom-1.5 left-2.5 right-2.5">
            <span className="alteria-subtitle-art text-[9px] sm:text-[11px] block truncate">
              {caption}
            </span>
          </div>
        )}
      </div>
    );
  }

  const palette =
    preset === 'gem_promo'
      ? {
          skyStart: '#120c2e',
          skyMid: '#281854',
          skyEnd: '#3b1d5e',
          halo: '#facc15',
          coreA: '#fde047',
          coreB: '#f59e0b',
          coreC: '#c084fc',
          headline: caption || 'FEATURED STORE PROMOTION',
          subline: 'LIMITED COSMIC GEAR & MODULAR WINGS',
        }
      : preset === 'nexus_event'
        ? {
            skyStart: '#061a2e',
            skyMid: '#0b2d48',
            skyEnd: '#103b5c',
            halo: '#34d399',
            coreA: '#6ee7b7',
            coreB: '#38bdf8',
            coreC: '#818cf8',
            headline: caption || 'NEXUS REALMS LIVE EVENT',
            subline: 'GATHER IN THE CENTRAL PLAZA & EXCHANGE',
          }
        : preset === 'fiscore_deep'
          ? {
              skyStart: '#041226',
              skyMid: '#072244',
              skyEnd: '#0c355e',
              halo: '#38bdf8',
              coreA: '#67e8f9',
              coreB: '#0284c7',
              coreC: '#38bdf8',
              headline: caption || 'DEEP TRENCH FISCORE EXPEDITION',
              subline: '6 DEPTH ZONES · ROD UPGRADES & MATTERAGEN',
            }
          : {
              skyStart: '#060c22',
              skyMid: '#0d1b42',
              skyEnd: '#162458',
              halo: '#38bdf8',
              coreA: '#67e8f9',
              coreB: '#38bdf8',
              coreC: '#818cf8',
              headline: caption || 'ORBITAL REALM EXPANSION',
              subline: 'WORLDCORE LV.7 VAULTBOX & 1×2 PORTALS',
            };

  const gradId = `annBanner_${preset}_${title.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10)}`;

  return (
    <div
      className={`relative w-full ${
        compact ? 'h-14 mb-0.5 px-2.5 gap-2' : 'h-20 sm:h-24 mb-1 px-3 sm:px-4 gap-3'
      } rounded-[8px] border border-[#38bdf8]/50 bg-[#060c22] overflow-hidden shrink-0 shadow-[inset_0_1px_0_rgba(165,243,252,0.2),0_4px_14px_rgba(2,6,23,0.55)] flex items-center`}
      role="img"
      aria-label={palette.headline}
    >
      <svg
        viewBox="0 0 600 108"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}_sky`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.skyStart} />
            <stop offset="55%" stopColor={palette.skyMid} />
            <stop offset="100%" stopColor={palette.skyEnd} />
          </linearGradient>
        </defs>
        <rect width="600" height="108" fill={`url(#${gradId}_sky)`} />
        <ellipse
          cx="310"
          cy="64"
          rx="270"
          ry="28"
          transform="rotate(-4 310 64)"
          fill="none"
          stroke={palette.halo}
          strokeWidth="1.5"
          strokeOpacity="0.34"
        />
        <rect x="24" y="12" width="4" height="4" fill="#a5f3fc" />
        <rect x="168" y="14" width="4" height="4" fill="#fde047" />
        <rect x="546" y="16" width="5" height="5" fill="#c084fc" />
        <rect x="492" y="28" width="3" height="3" fill="#67e8f9" />
        <rect y="90" width="600" height="3" fill={palette.halo} opacity="0.8" />
        <rect y="93" width="600" height="15" fill="#060c22" opacity="0.85" />
      </svg>

      <svg
        viewBox="0 0 68 64"
        className={`relative z-10 ${compact ? 'w-9 h-9' : 'w-11 h-11 sm:w-14 sm:h-14'} shrink-0 pb-1`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${gradId}_core`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.coreA} />
            <stop offset="50%" stopColor={palette.coreB} />
            <stop offset="100%" stopColor={palette.coreC} />
          </linearGradient>
        </defs>
        <ellipse
          cx="34"
          cy="32"
          rx="30"
          ry="11"
          transform="rotate(-20 34 32)"
          fill="none"
          stroke={palette.halo}
          strokeWidth="2.5"
          strokeOpacity="0.75"
        />
        <polygon
          points="34,5 56,18 56,46 34,59 12,46 12,18"
          fill="#0b1330"
          stroke={palette.halo}
          strokeWidth="3"
        />
        <polygon
          points="34,14 46,43 39,43 34,31 29,43 22,43"
          fill={`url(#${gradId}_core)`}
        />
        <rect x="28" y="36" width="12" height="4" fill="#e0f2fe" />
      </svg>

      <div className="relative z-10 pb-1 flex flex-col justify-center min-w-0 flex-1">
        <span className="alteria-font-art text-xs sm:text-base leading-tight truncate block">
          {palette.headline.toUpperCase()}
        </span>
        <span className="alteria-subtitle-art text-[8px] sm:text-[10px] mt-0.5 truncate block">
          {palette.subline}
        </span>
      </div>
    </div>
  );
};

const InlineSpanView: React.FC<{ spans: FormattedInlineSpan[] }> = ({ spans }) => (
  <>
    {spans.map((span, idx) => {
      switch (span.kind) {
        case 'bold':
          return (
            <strong key={idx} className="font-bold text-[#f8fafc]">
              {span.text}
            </strong>
          );
        case 'italic':
          return (
            <em key={idx} className="italic text-[#bae6fd]">
              {span.text}
            </em>
          );
        case 'code':
          return (
            <code
              key={idx}
              className="px-1.5 py-0.5 rounded bg-[#0b1636] border border-[#38bdf8]/40 font-mono-num text-[11px] text-[#67e8f9]"
            >
              {span.text}
            </code>
          );
        case 'gold':
          return (
            <span
              key={idx}
              className="font-bold text-[#fde047] drop-shadow-[0_1px_4px_rgba(250,204,21,0.35)]"
            >
              {span.text}
            </span>
          );
        case 'cyan':
          return (
            <span
              key={idx}
              className="font-bold text-[#67e8f9] drop-shadow-[0_1px_4px_rgba(56,189,248,0.35)]"
            >
              {span.text}
            </span>
          );
        case 'emerald':
          return (
            <span
              key={idx}
              className="font-bold text-[#6ee7b7] drop-shadow-[0_1px_4px_rgba(52,211,153,0.35)]"
            >
              {span.text}
            </span>
          );
        case 'ruby':
          return (
            <span
              key={idx}
              className="font-bold text-[#fca5a5] drop-shadow-[0_1px_4px_rgba(248,113,113,0.35)]"
            >
              {span.text}
            </span>
          );
        default:
          return <React.Fragment key={idx}>{span.text}</React.Fragment>;
      }
    })}
  </>
);

export const AnnouncementRichBody: React.FC<{
  body: string;
  accent: AnnouncementThemeAccent;
  compact?: boolean;
}> = ({ body, accent, compact = false }) => {
  const style = ACCENT_STYLES[accent] ?? ACCENT_STYLES.cyan;
  const blocks = parseAnnouncementRichBlocks(body);

  return (
    <div
      className={`flex flex-col gap-1.5 ${
        compact ? 'text-[11px] leading-snug' : 'text-xs sm:text-[13px] leading-relaxed'
      } text-[#e0f2fe]`}
    >
      {blocks.map((block, bIdx) => {
        if (block.type === 'divider') {
          return <hr key={bIdx} className="border-0 border-t border-[#38bdf8]/25 my-0.5" />;
        }
        if (block.type === 'heading') {
          return (
            <h4
              key={bIdx}
              className={`font-pixel ${
                compact ? 'text-[11px]' : 'text-xs sm:text-sm'
              } text-[#7dd3fc] tracking-wide mt-0.5`}
            >
              <InlineSpanView spans={block.spans} />
            </h4>
          );
        }
        if (block.type === 'subheading') {
          return (
            <h5 key={bIdx} className="font-pixel text-xs text-[#a5f3fc] tracking-wide">
              <InlineSpanView spans={block.spans} />
            </h5>
          );
        }
        if (block.type === 'bullet') {
          return (
            <div key={bIdx} className="flex items-start gap-1.5 pl-0.5">
              <span className="text-[#38bdf8] font-bold select-none">▸</span>
              <span>
                <InlineSpanView spans={block.spans} />
              </span>
            </div>
          );
        }
        if (block.type === 'callout') {
          return (
            <div
              key={bIdx}
              className={`rounded-[8px] border px-3 py-2 ${
                compact ? 'text-[11px]' : 'text-xs'
              } font-semibold text-[#f0f9ff] ${style.calloutBorder} ${style.calloutBg}`}
            >
              <InlineSpanView spans={block.spans} />
            </div>
          );
        }
        return (
          <p key={bIdx} className={`${compact ? 'text-[11px]' : 'text-xs sm:text-[13px]'} text-[#dbeafe]`}>
            <InlineSpanView spans={block.spans} />
          </p>
        );
      })}
    </div>
  );
};

export const AnnouncementCardView: React.FC<{
  ann: {
    id: string;
    title: string;
    subtitle?: string;
    category: AnnouncementCategory;
    accent: AnnouncementThemeAccent;
    pinned: boolean;
    bannerPreset: AnnouncementBannerPreset;
    bannerImageUrl?: string;
    bannerCaption?: string;
    body: string;
    ctaLabel?: string;
    ctaWorldName?: string;
    authorName: string;
    updatedAt: number;
    expiresAt?: number | null;
  };
  isAdmin?: boolean;
  showAdminActions?: boolean;
  onPin?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onEnterWorld: (worldName: string) => void;
  testId?: string;
}> = ({
  ann,
  isAdmin = false,
  showAdminActions = false,
  onPin,
  onEdit,
  onDelete,
  onEnterWorld,
  testId,
}) => {
  const style = ACCENT_STYLES[ann.accent] ?? ACCENT_STYLES.cyan;
  const dateLabel = new Date(ann.updatedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  return (
    <article
      data-testid={testId ?? `announcement-card-${ann.id}`}
      className={`shrink-0 rounded-[10px] border bg-[#061028]/88 p-3 sm:p-4 flex flex-col gap-2.5 ${style.border}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] font-pixel tracking-wider">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className={style.kicker}>{CATEGORY_LABELS[ann.category]}</span>
          {ann.pinned && (
            <>
              <span aria-hidden="true" className="text-[#64748b]">
                ·
              </span>
              <span className="text-[#fde047]">PINNED</span>
            </>
          )}
          <span aria-hidden="true" className="text-[#64748b]">
            ·
          </span>
          <span className="text-[#94a3b8]">
            {ann.authorName} · {dateLabel}
          </span>
          {ann.expiresAt ? (
            <>
              <span aria-hidden="true" className="text-[#64748b]">
                ·
              </span>
              <span className="text-[#fbbf24]">{formatAnnouncementExpiry(ann.expiresAt)}</span>
            </>
          ) : null}
        </div>

        {isAdmin && showAdminActions && (
          <div className="flex items-center gap-1.5 shrink-0">
            {onPin && (
              <button
                type="button"
                data-testid={`admin-pin-announcement-${ann.id}`}
                onClick={onPin}
                className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px]"
              >
                {ann.pinned ? 'Unpin' : 'Pin'}
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                data-testid={`admin-edit-announcement-${ann.id}`}
                onClick={onEdit}
                className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px]"
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                data-testid={`admin-delete-announcement-${ann.id}`}
                onClick={onDelete}
                className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] !border-[#f87171]/60 !text-[#fecaca]"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      <PromoBannerArtwork
        preset={ann.bannerPreset}
        bannerImageUrl={ann.bannerImageUrl}
        caption={ann.bannerCaption}
        title={ann.title || 'Announcement Preview'}
      />

      <div>
        <h3 className="alteria-font-art text-sm sm:text-lg leading-snug text-[#ecf6ff]">
          {ann.title || 'Untitled Server Announcement'}
        </h3>
        {ann.subtitle && (
          <p className="text-xs text-[#96b7d8] mt-0.5">{ann.subtitle}</p>
        )}
      </div>

      <AnnouncementRichBody body={ann.body} accent={ann.accent} />

      {ann.ctaLabel && (
        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={() => onEnterWorld(ann.ctaWorldName || 'NEXUS')}
            className="hub-press-btn alteria-cta-btn min-h-[38px] px-4 py-1.5 text-xs whitespace-nowrap"
          >
            {ann.ctaLabel}
          </button>
        </div>
      )}
    </article>
  );
};

const NAV_ITEMS: ReadonlyArray<{
  id: HubPageId;
  label: string;
  testId: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'play', label: 'Play', testId: 'hub-tab-play', icon: Compass },
  { id: 'worlds', label: 'Worlds', testId: 'hub-tab-worlds', icon: Globe },
  { id: 'news', label: 'News', testId: 'hub-tab-news', icon: Megaphone },
  { id: 'account', label: 'Profile', testId: 'hub-tab-account', icon: User },
];

export const ModeSelection: React.FC<ModeSelectionProps> = ({
  playerName,
  role,
  level,
  xp = 0,
  gems,
  alterbits = 0,
  pixobytes = 0,
  ownedWorldName = null,
  cropMasteryXp = 0,
  cropMasteryLevel = 1,
  farmablockMasteryXp = 0,
  farmablockMasteryLevel = 1,
  gameConfig,
  inventory = [],
  equipped = {},
  stats = DEFAULT_HUB_STATS,
  claimedAchievements = [],
  worlds = [],
  favoriteWorlds = ['NEXUS'],
  recentWorlds = ['NEXUS'],
  muted = false,
  hapticsEnabled = true,
  touchEnabled = false,
  connected,
  announcements,
  toastMessage,
  serverInfo = null,
  appVersion = APP_VERSION,
  onServerInfoUpdated,
  onNotify,
  onManageAnnouncement,
  onReconnectNow,
  onEnterWorld,
  onRefreshWorlds,
  onToggleFavoriteWorld,
  onEquipWearable,
  onClaimAchievement,
  onToggleMute,
  onToggleHaptics,
  onToggleTouch,
  onOpenLeaderboard,
  onSignOut,
}) => {
  const hasServerAdminAccess =
    role === 'admin' || Boolean(serverInfo?.isOwner || serverInfo?.isServerAdmin);
  const isAdmin =
    canManageAnnouncements(role) &&
    (serverInfo?.serverType !== 'private_hosted' ||
      Boolean(serverInfo?.isOwner) ||
      Boolean(serverInfo?.adminPermissions?.announcements));
  const orientation = useViewportOrientation();
  const isPortrait = orientation === 'portrait';
  const viewport = useHubViewportBudgets();
  const isCompactLandscape = viewport.tightLandscape;
  const resolvedConfig = useMemo(
    () => gameConfig ?? cloneGameConfig(DEFAULT_GAME_CONFIG),
    [gameConfig]
  );

  const publicAnnouncements = useMemo(
    () => filterPublicAnnouncements(announcements),
    [announcements]
  );
  const frontPageResolution = useMemo(
    () => resolveFrontPageAnnouncement(announcements),
    [announcements]
  );
  const readyAchievementsCount = useMemo(
    () => countReadyAchievements(ACHIEVEMENTS, stats, claimedAchievements),
    [stats, claimedAchievements]
  );
  const permittedWorldCount = useMemo(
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
  const nextXp = useMemo(
    () => xpForNextLevel(level, resolvedConfig.datasets?.playerMainXp),
    [level, resolvedConfig]
  );

  // 4-Page Main Navigation + Directional Animation State
  const [hubCategory, setHubCategory] = useState<HubPageId>('play');
  const [pageSlideDir, setPageSlideDir] = useState<SlideDirection>('right');

  // Article Reader Modal (Mobile News taps & Front-Page Spotlight click)
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState<string | null>(null);
  const selectedAnnouncement =
    publicAnnouncements.find((a) => a.id === selectedAnnouncementId) ??
    announcements.find((a) => a.id === selectedAnnouncementId) ??
    null;

  // Admin Front-Page Banner Picker, Announcement Studio & Server Info Modals
  const [frontPageAssignOpen, setFrontPageAssignOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<GameAnnouncement | null>(null);
  const [serverInfoOpen, setServerInfoOpen] = useState(false);

  const playUiTap = useCallback(() => {
    try {
      soundEngine.uiClick();
    } catch {
      // ignore audio context restrictions
    }
  }, []);

  const handleSelectPage = useCallback(
    (next: HubPageId) => {
      if (next === hubCategory) return;
      playUiTap();
      setPageSlideDir(resolveSlideDirection(HUB_PAGE_ORDER, hubCategory, next));
      setHubCategory(next);
    },
    [hubCategory, playUiTap]
  );

  const openCreateEditor = useCallback(() => {
    setEditingAnnouncement(null);
    setEditorOpen(true);
  }, []);

  const openEditEditor = useCallback((ann: GameAnnouncement) => {
    setEditingAnnouncement(ann);
    setEditorOpen(true);
  }, []);

  const activeNavIndex = HUB_PAGE_ORDER.indexOf(hubCategory);

  return (
    <div className="fixed inset-0 z-20 h-dvh max-h-dvh overflow-hidden flex flex-col bg-[#040919]">
      {/* Full-Viewport Animated Cosmic Pixel Backdrop */}
      <PlayExploreBackdrop />

      {/* Subtle Legibility Scrim over Cosmic Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-[#040919]/58 via-[#040919]/35 to-[#040919]/75"
      />

      {/* Interactive Hub Chrome Shell */}
      <div
        className={`relative z-10 flex-1 min-h-0 flex flex-col w-full max-w-[1280px] mx-auto ${
          isAdmin && editorOpen ? 'invisible pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        {/* 1. COMPACT PERSISTENT TOP BAR (Brand · Live Wallet · Quick Utility) */}
        <header
          className={`shrink-0 px-3 sm:px-5 ${
            isCompactLandscape ? 'pt-1.5 pb-1' : 'pt-2.5 sm:pt-3.5 pb-1.5'
          } flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span
              data-testid="hub-app-name"
              className={`alteria-font-art ${
                isCompactLandscape ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
              } tracking-wider text-[#ecf6ff] whitespace-nowrap shrink-0`}
            >
              {APP_NAME}
            </span>
            <span
              data-testid="hub-app-version"
              className="px-1.5 py-0.5 rounded-[5px] border border-[#38bdf8]/40 bg-[#081a38]/90 font-mono-num text-[10px] font-bold text-[#7dd3fc] shrink-0"
            >
              {appVersion}
            </span>

            {hasServerAdminAccess ? (
              <button
                type="button"
                data-testid="hub-server-info-btn"
                onClick={() => {
                  playUiTap();
                  setServerInfoOpen(true);
                }}
                title="Open Connected Server Console & Share Settings"
                className="hub-press-btn min-h-[28px] px-2.5 py-0.5 rounded-[7px] border border-[#facc15]/55 bg-[#1e1b0a]/85 hover:bg-[#332b0e] text-[#fde68a] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer max-w-[190px] sm:max-w-[260px]"
              >
                <Shield className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                <span className="truncate">
                  {serverInfo?.serverName || 'Official Server'}
                </span>
              </button>
            ) : (
              <div
                data-testid="hub-connected-server-readonly"
                className="min-h-[28px] px-2.5 py-0.5 rounded-[7px] border border-[#36628f]/55 bg-[#061128]/85 text-[#bae6fd] text-[11px] font-semibold inline-flex items-center gap-1.5 max-w-[180px] sm:max-w-[240px]"
              >
                <Server className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span className="truncate">
                  {serverInfo?.serverName || 'Official Server'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            {/* Compact 3-Currency Live Strip */}
            <div
              aria-label="Account Currencies"
              className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-[9px] border border-[#36628f]/55 bg-[#061128]/88 text-xs font-mono-num tabular-nums"
            >
              <span className="inline-flex items-center gap-1 text-[#ecf6ff]" title="Gems">
                <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
                <AnimatedCurrencyValue value={gems} />
              </span>
              <span aria-hidden="true" className="text-[#36628f]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-[#ecf6ff]" title="Digibits">
                <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                <AnimatedCurrencyValue value={alterbits} />
              </span>
              <span aria-hidden="true" className="text-[#36628f]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-[#ecf6ff]" title="Pixobytes">
                <PixobyteIcon className="w-3.5 h-3.5 shrink-0" />
                <AnimatedCurrencyValue value={pixobytes} />
              </span>
            </div>

            {/* Mobile Compact Gem Readout */}
            <div className="flex sm:hidden items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#36628f]/55 bg-[#061128]/88 text-xs font-mono-num tabular-nums text-[#ecf6ff]">
              <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
              <AnimatedCurrencyValue value={gems} />
            </div>

            {!connected && (
              <button
                type="button"
                onClick={() => {
                  playUiTap();
                  onReconnectNow();
                }}
                className="hub-press-btn min-h-[36px] px-2.5 py-1 rounded-[8px] border border-[#f87171]/70 bg-[#3a0d16]/90 text-[#fecaca] font-pixel text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span>Offline</span>
                <RefreshCw className="w-3 h-3 shrink-0" />
              </button>
            )}

            {onOpenLeaderboard && (
              <button
                type="button"
                data-testid="hub-open-leaderboard-btn"
                aria-label="Open Fishing Leaderboard"
                onClick={() => {
                  playUiTap();
                  onOpenLeaderboard();
                }}
                className="hub-press-btn min-h-[36px] px-2.5 sm:px-3 py-1 rounded-[8px] border border-[#f5b942]/65 bg-[#291808]/88 hover:bg-[#3d240b] text-[#fde68a] font-pixel text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trophy className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                <span className="hidden sm:inline">Leaderboard</span>
              </button>
            )}
          </div>
        </header>

        {toastMessage && (
          <div className="px-3 sm:px-5 pb-1.5 shrink-0">
            <div
              role="status"
              className="hub-inline-morph alteria-window px-3 py-1.5 text-xs font-pixel text-[#7dd3fc] border-[#38bdf8]/75 truncate"
            >
              {toastMessage}
            </div>
          </div>
        )}

        {/* 2. ADAPTIVE SHELL BODY: Left Rail (Desktop) + Main Stage */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Desktop / Tablet Landscape Left Navigation Rail */}
          <aside
            className={`hidden md:flex shrink-0 flex-col justify-between gap-2 ${
              isCompactLandscape
                ? 'md:w-[152px] pl-2.5 py-1.5'
                : 'md:w-[196px] lg:w-[212px] pl-4 lg:pl-5 py-3 gap-3'
            }`}
          >
            <nav
              aria-label="Main Hub Navigation"
              className={`hub-surface flex flex-col ${isCompactLandscape ? 'p-1.5 gap-1' : 'p-2 gap-1.5'}`}
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = hubCategory === item.id;
                const badgeCount =
                  item.id === 'account' && readyAchievementsCount > 0
                    ? readyAchievementsCount
                    : item.id === 'worlds'
                      ? permittedWorldCount > 0
                        ? permittedWorldCount
                        : null
                      : null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={item.testId}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => handleSelectPage(item.id)}
                    className={`hub-press-btn relative ${
                      isCompactLandscape
                        ? 'min-h-[36px] px-2.5 py-1.5 text-xs'
                        : 'min-h-[46px] px-3 py-2.5 text-xs sm:text-sm'
                    } rounded-[9px] border font-pixel flex items-center justify-between gap-2 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0ea5e9]/24 border-[#38bdf8] text-[#f0f9ff] shadow-[inset_0_1px_0_rgba(186,230,253,0.34),0_0_16px_rgba(56,189,248,0.18)]'
                        : 'bg-[#060f24]/60 border-transparent text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#36628f]/60 hover:bg-[#0a1a38]/75'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'hub-nav-icon-pop text-[#7dd3fc]' : ''}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount !== null && (
                      <span
                        className={`font-mono-num tabular-nums text-[10.5px] font-bold ${
                          item.id === 'account' ? 'text-[#6ee7b7]' : 'text-[#7dd3fc]/80'
                        }`}
                      >
                        {item.id === 'account' ? `+${badgeCount}` : badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Quiet Explorer Status Footnote in Desktop Rail */}
            <div
              className={`hub-surface ${
                isCompactLandscape ? 'px-2.5 py-1.5 text-[10px]' : 'px-3 py-2.5 text-[11px]'
              } text-[#96b7d8] flex flex-col gap-0.5`}
            >
              <div className="font-pixel text-xs text-[#ecf6ff] truncate">{playerName}</div>
              <div className="flex items-center justify-between gap-2 font-mono-num tabular-nums">
                <span>Lv.{level}</span>
                <span className={connected ? 'text-[#34d399]' : 'text-[#f87171]'}>
                  {connected ? 'Live' : 'Offline'}
                </span>
              </div>
            </div>
          </aside>

          {/* Primary Page Stage with Assigned Directional Slide Transition */}
          <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              key={`${hubCategory}-${pageSlideDir}`}
              className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
                pageSlideDir === 'right' ? 'hub-page-enter-right' : 'hub-page-enter-left'
              }`}
            >
              {hubCategory === 'play' && (
                <HubPlayPage
                  playerName={playerName}
                  role={role}
                  level={level}
                  xp={xp}
                  nextXp={nextXp}
                  ownedWorldName={ownedWorldName}
                  equipped={equipped}
                  worlds={worlds}
                  favoriteWorlds={favoriteWorlds}
                  recentWorlds={recentWorlds}
                  connected={connected}
                  isAdmin={isAdmin}
                  compactLandscape={isCompactLandscape}
                  compactWidth={viewport.compactWidth}
                  quickTravelLimit={viewport.quickTravelLimit}
                  frontPageResolution={frontPageResolution}
                  onEnterWorld={onEnterWorld}
                  onOpenWorldsPage={() => handleSelectPage('worlds')}
                  onOpenProfile={() => handleSelectPage('account')}
                  onViewAnnouncement={(ann) => setSelectedAnnouncementId(ann.id)}
                  onOpenAssignModal={() => setFrontPageAssignOpen(true)}
                  onOpenStudio={openCreateEditor}
                  onUiClick={playUiTap}
                />
              )}

              {hubCategory === 'worlds' && (
                <HubWorldsPage
                  worlds={worlds}
                  favoriteWorlds={favoriteWorlds}
                  recentWorlds={recentWorlds}
                  ownedWorldName={ownedWorldName}
                  connected={connected}
                  compactLandscape={isCompactLandscape}
                  compactWidth={viewport.compactWidth}
                  pageSize={viewport.worldsPageSize}
                  onEnterWorld={onEnterWorld}
                  onRefreshWorlds={() => onRefreshWorlds?.()}
                  onToggleFavoriteWorld={(name) => onToggleFavoriteWorld?.(name)}
                  onUiClick={playUiTap}
                />
              )}

              {hubCategory === 'news' && (
                <HubNewsPage
                  announcements={publicAnnouncements}
                  isAdmin={isAdmin}
                  compactLandscape={isCompactLandscape}
                  compactWidth={viewport.compactWidth}
                  pageSize={viewport.newsPageSize}
                  onManageAnnouncement={onManageAnnouncement}
                  onEnterWorld={onEnterWorld}
                  onOpenMobileArticle={(id) => setSelectedAnnouncementId(id)}
                  onOpenCreateStudio={openCreateEditor}
                  onOpenEditStudio={openEditEditor}
                  onUiClick={playUiTap}
                />
              )}

              {hubCategory === 'account' && (
                <HubProfilePage
                  playerName={playerName}
                  role={role}
                  level={level}
                  xp={xp}
                  nextXp={nextXp}
                  gems={gems}
                  alterbits={alterbits}
                  pixobytes={pixobytes}
                  ownedWorldName={ownedWorldName}
                  cropMasteryXp={cropMasteryXp}
                  cropMasteryLevel={cropMasteryLevel}
                  farmablockMasteryXp={farmablockMasteryXp}
                  farmablockMasteryLevel={farmablockMasteryLevel}
                  gameConfig={resolvedConfig}
                  inventory={inventory}
                  equipped={equipped}
                  stats={stats}
                  claimedAchievements={claimedAchievements}
                  connected={connected}
                  muted={muted}
                  hapticsEnabled={hapticsEnabled}
                  touchEnabled={touchEnabled}
                  isPortrait={isPortrait}
                  compactLandscape={isCompactLandscape}
                  compactWidth={viewport.compactWidth}
                  achievementsPageSize={viewport.achievementsPageSize}
                  wardrobeAssignPageSize={viewport.wardrobeAssignPageSize}
                  isAdmin={isAdmin}
                  onEquipWearable={(itemId) => onEquipWearable?.(itemId)}
                  onClaimAchievement={(id) => onClaimAchievement?.(id)}
                  onToggleMute={() => onToggleMute?.()}
                  onToggleHaptics={() => onToggleHaptics?.()}
                  onToggleTouch={() => onToggleTouch?.()}
                  onReconnectNow={onReconnectNow}
                  onOpenStudio={openCreateEditor}
                  onOpenAssignModal={() => setFrontPageAssignOpen(true)}
                  onSignOut={onSignOut}
                  onUiClick={playUiTap}
                />
              )}
            </div>
          </main>
        </div>

        {/* 3. MOBILE BOTTOM THUMB DOCK (4 Pages with Gliding Aether Beacon) */}
        <nav
          data-testid="hub-category-dock"
          aria-label="Main Hub Categories"
          className="md:hidden shrink-0 px-2.5 pb-2.5 pt-1"
        >
          <div className="relative hub-surface p-1 grid grid-cols-4">
            {/* Gliding Active Highlight Pill */}
            <span
              aria-hidden="true"
              className="hub-segment-pill pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-[8px] bg-[#0ea5e9]/25 border border-[#38bdf8] shadow-[inset_0_1px_0_rgba(186,230,253,0.34)]"
              style={{ transform: `translate3d(${activeNavIndex * 100}%, 0, 0)` }}
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = hubCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`${item.testId}-mobile`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleSelectPage(item.id)}
                  className={`hub-press-btn relative z-10 min-h-[46px] px-1.5 py-1.5 rounded-[8px] font-pixel text-[11px] flex flex-col items-center justify-center gap-0.5 cursor-pointer whitespace-nowrap transition-colors ${
                    active ? 'text-[#f0f9ff]' : 'text-[#96b7d8] hover:text-[#ecf6ff]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'hub-nav-icon-pop text-[#7dd3fc]' : ''}`} />
                  <span className="truncate">{item.label}</span>
                  {item.id === 'account' && readyAchievementsCount > 0 && (
                    <span
                      aria-label={`${readyAchievementsCount} ready achievements`}
                      className="absolute top-1 right-1.5 font-mono-num text-[9px] font-bold text-[#6ee7b7]"
                    >
                      +{readyAchievementsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Standardized AlteriaWindow Article Reader Modal (Front-Page Spotlight & Mobile News) */}
      {selectedAnnouncement && (
        <AlteriaWindow
          title={selectedAnnouncement.title || 'Announcement Details'}
          subtitle={selectedAnnouncement.subtitle}
          testId="hub-announcement-fullscreen-modal"
          closeTestId="hub-announcement-fullscreen-close"
          closeAriaLabel="Close Announcement Details"
          maxWidthClass="max-w-[740px]"
          heightClass="max-h-[88dvh]"
          onClose={() => {
            playUiTap();
            setSelectedAnnouncementId(null);
          }}
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
            <AnnouncementCardView
              ann={selectedAnnouncement}
              isAdmin={isAdmin}
              showAdminActions={isAdmin}
              onPin={() => {
                playUiTap();
                onManageAnnouncement({ action: 'toggle_pin', id: selectedAnnouncement.id });
              }}
              onEdit={() => {
                playUiTap();
                setSelectedAnnouncementId(null);
                openEditEditor(selectedAnnouncement);
              }}
              onDelete={() => {
                playUiTap();
                onManageAnnouncement({ action: 'delete', id: selectedAnnouncement.id });
                setSelectedAnnouncementId(null);
              }}
              onEnterWorld={(w) => {
                playUiTap();
                setSelectedAnnouncementId(null);
                onEnterWorld(w);
              }}
            />
          </div>
        </AlteriaWindow>
      )}

      {/* Admin Front-Page Banner Assignment Picker Modal */}
      {isAdmin && (
        <FrontPageAssignModal
          open={frontPageAssignOpen}
          publicAnnouncements={publicAnnouncements}
          activeFrontPageId={frontPageResolution.announcement?.id ?? null}
          onAssign={(id) => {
            playUiTap();
            onManageAnnouncement({ action: 'set_front_page', id });
          }}
          onOpenStudio={openCreateEditor}
          onClose={() => {
            playUiTap();
            setFrontPageAssignOpen(false);
          }}
        />
      )}

      {/* Lazy-Loaded Admin Announcement Studio Modal */}
      {isAdmin && editorOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-40 bg-[#04091a]/80 flex items-center justify-center">
              <div className="alteria-window alteria-trim-admin px-5 py-3 text-xs font-pixel text-[#fef3c7]">
                Loading Announcement Studio...
              </div>
            </div>
          }
        >
          <AnnouncementStudioModal
            key={editingAnnouncement?.id ?? 'new'}
            orientation={orientation}
            playerName={playerName || 'Admin'}
            announcements={announcements}
            initialEditAnnouncement={editingAnnouncement}
            onManageAnnouncement={onManageAnnouncement}
            onEnterWorld={onEnterWorld}
            onClose={() => {
              playUiTap();
              setEditorOpen(false);
              setEditingAnnouncement(null);
            }}
            renderPreviewCard={(draft, testId) => (
              <AnnouncementCardView
                ann={draft}
                onEnterWorld={onEnterWorld}
                testId={testId}
              />
            )}
          />
        </Suspense>
      )}

      {/* Admin & Owner-Only Connected Server Console Modal */}
      {hasServerAdminAccess && serverInfoOpen && (
        <ServerInfoModal
          open={serverInfoOpen}
          onClose={() => {
            playUiTap();
            setServerInfoOpen(false);
          }}
          serverInfo={serverInfo}
          onServerInfoUpdated={onServerInfoUpdated}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

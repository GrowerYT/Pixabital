import type { AnnouncementCategory, GameAnnouncement } from '../../game/announcements.ts';
import type { AchievementDefinition, PlayerStatKey } from '../../game/catalog.ts';
import type { WorldSummary } from '../../game/network.ts';

export type HubPageId = 'play' | 'worlds' | 'news' | 'account';
export type HubWorldsViewId = 'live' | 'favorites' | 'recent';
export type HubNewsFilterId = 'all' | AnnouncementCategory;
export type HubProfileViewId = 'overview' | 'wardrobe' | 'achievements' | 'settings';
export type HubAchievementFilterId = 'all' | 'ready' | 'in_progress' | 'claimed';
export type SlideDirection = 'left' | 'right';
export type HubWorldAccessKind = 'nexus' | 'home' | 'public' | 'guest';

export const HUB_PAGE_ORDER: readonly HubPageId[] = ['play', 'worlds', 'news', 'account'];
export const HUB_WORLDS_VIEW_ORDER: readonly HubWorldsViewId[] = ['live', 'favorites', 'recent'];
export const HUB_NEWS_FILTER_ORDER: readonly HubNewsFilterId[] = [
  'all',
  'update',
  'event',
  'promo',
  'patch',
  'alert',
];
export const HUB_PROFILE_VIEW_ORDER: readonly HubProfileViewId[] = [
  'overview',
  'wardrobe',
  'achievements',
  'settings',
];
export const HUB_ACHIEVEMENT_FILTER_ORDER: readonly HubAchievementFilterId[] = [
  'all',
  'ready',
  'in_progress',
  'claimed',
];

const HIDDEN_HUB_SYSTEM_WORLDS = new Set([
  'START',
  'DWELLER',
  'FISHING',
  'STATION',
  'TRADE',
  'FARM',
]);

/**
 * Resolves the directional slide direction when moving between ordered tabs or internal views.
 * Moving forward in index order slides incoming content from the right; moving backward slides from the left.
 */
export function resolveSlideDirection<T extends string>(
  order: readonly T[],
  prevId: T,
  nextId: T
): SlideDirection {
  const prevIdx = order.indexOf(prevId);
  const nextIdx = order.indexOf(nextId);
  if (prevIdx === -1 || nextIdx === -1 || nextIdx >= prevIdx) {
    return 'right';
  }
  return 'left';
}

export interface PaginatedSlice<T> {
  pageItems: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/**
 * Slices an item list into a deterministic single-frame page without scrolling.
 */
export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number
): PaginatedSlice<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.max(1, Math.min(totalPages, Math.floor(requestedPage || 1)));
  const start = (page - 1) * safeSize;
  return {
    pageItems: items.slice(start, start + safeSize),
    page,
    totalPages,
    totalItems,
    hasPrev: page > 1,
    hasNext: page < totalPages,
  };
}

export interface HubViewportBudgets {
  tightLandscape: boolean;
  compactWidth: boolean;
  worldsPageSize: number;
  newsPageSize: number;
  achievementsPageSize: number;
  wardrobeAssignPageSize: number;
  quickTravelLimit: number;
}

/**
 * Computes single-frame per-page item budgets from viewport dimensions so
 * Desktop, Mobile Portrait, and Mobile Landscape never require full-page scrolling.
 */
export function getHubViewportBudgets(width: number, height: number): HubViewportBudgets {
  const w = Number.isFinite(width) && width > 0 ? width : 1280;
  const h = Number.isFinite(height) && height > 0 ? height : 720;
  const tightLandscape = h <= 500 && w > h;
  const compactWidth = w < 768;

  if (tightLandscape) {
    return {
      tightLandscape: true,
      compactWidth,
      worldsPageSize: 2,
      newsPageSize: 1,
      achievementsPageSize: 1,
      wardrobeAssignPageSize: 2,
      quickTravelLimit: 2,
    };
  }

  if (compactWidth) {
    return {
      tightLandscape: false,
      compactWidth: true,
      worldsPageSize: h >= 760 ? 4 : 3,
      newsPageSize: h >= 760 ? 3 : 2,
      achievementsPageSize: h >= 760 ? 3 : 2,
      wardrobeAssignPageSize: 2,
      quickTravelLimit: 2,
    };
  }

  if (h < 760 || w < 1024) {
    return {
      tightLandscape: false,
      compactWidth: false,
      worldsPageSize: 4,
      newsPageSize: 2,
      achievementsPageSize: 3,
      wardrobeAssignPageSize: 4,
      quickTravelLimit: 4,
    };
  }

  return {
    tightLandscape: false,
    compactWidth: false,
    worldsPageSize: 6,
    newsPageSize: 3,
    achievementsPageSize: 4,
    wardrobeAssignPageSize: 4,
    quickTravelLimit: 4,
  };
}

export interface HubWorldRow {
  name: string;
  ownerName: string | null;
  playerCount: number;
  isNexus: boolean;
  isHome: boolean;
  isFavorite: boolean;
  isRecent: boolean;
  isLive: boolean;
  publicAccess: boolean;
  accessKind: HubWorldAccessKind;
}

function classifyPermittedHubWorld(
  w: WorldSummary,
  normalizedHome: string | null
): HubWorldAccessKind | null {
  const upper = String(w.name ?? '').trim().toUpperCase();
  if (!upper) return null;
  if (upper === 'NEXUS') return 'nexus';
  if (
    HIDDEN_HUB_SYSTEM_WORLDS.has(upper) ||
    w.worldKind === 'mine_shaft' ||
    w.worldKind === 'rift'
  ) {
    return null;
  }
  if (normalizedHome && upper === normalizedHome) return 'home';
  if (w.accessKind === 'home') return 'home';
  if (w.accessKind === 'guest') return 'guest';
  if (w.accessKind === 'public') return 'public';
  if (w.publicAccess === true && Boolean(w.ownerId || w.ownerName)) return 'public';
  return null;
}

/**
 * Builds deduplicated, strictly permitted world rows for the Hub Worlds page (`live`, `favorites`, `recent`).
 * Only includes:
 *  1. System NEXUS world (`NEXUS`)
 *  2. The user's Private Homeworld (`ownedWorldName`)
 *  3. Worlds uniquely set by their owner as Open to Public
 *  4. Private worlds where the owner granted the user Guest Entry permission
 * Custom searching is intentionally disallowed.
 */
export function buildHubWorldRows(params: {
  view: HubWorldsViewId;
  worlds: readonly WorldSummary[];
  favoriteWorlds: readonly string[];
  recentWorlds: readonly string[];
  ownedWorldName?: string | null;
}): HubWorldRow[] {
  const { view, worlds, favoriteWorlds, recentWorlds, ownedWorldName = null } = params;

  const normalizedHome = ownedWorldName ? ownedWorldName.trim().toUpperCase() : null;
  const permittedByName = new Map<string, { summary: WorldSummary; accessKind: HubWorldAccessKind }>();

  for (const w of worlds) {
    const key = String(w.name ?? '').trim().toUpperCase();
    if (!key) continue;
    const accessKind = classifyPermittedHubWorld(w, normalizedHome);
    if (!accessKind) continue;
    permittedByName.set(key, { summary: { ...w, name: key }, accessKind });
  }

  const favSet = new Set(favoriteWorlds.map((n) => n.trim().toUpperCase()).filter(Boolean));
  const recentSet = new Set(recentWorlds.map((n) => n.trim().toUpperCase()).filter(Boolean));

  const toRow = (rawName: string): HubWorldRow | null => {
    const name = rawName.trim().toUpperCase();
    if (!name) return null;
    const permitted = permittedByName.get(name);
    if (!permitted) {
      if (name === 'NEXUS') {
        return {
          name: 'NEXUS',
          ownerName: null,
          playerCount: 0,
          isNexus: true,
          isHome: false,
          isFavorite: favSet.has('NEXUS'),
          isRecent: recentSet.has('NEXUS'),
          isLive: false,
          publicAccess: true,
          accessKind: 'nexus',
        };
      }
      if (normalizedHome && name === normalizedHome) {
        return {
          name: normalizedHome,
          ownerName: null,
          playerCount: 0,
          isNexus: false,
          isHome: true,
          isFavorite: favSet.has(normalizedHome),
          isRecent: recentSet.has(normalizedHome),
          isLive: false,
          publicAccess: false,
          accessKind: 'home',
        };
      }
      return null;
    }

    const { summary, accessKind } = permitted;
    return {
      name,
      ownerName: summary.ownerName ?? null,
      playerCount: summary.playerCount ?? 0,
      isNexus: accessKind === 'nexus',
      isHome: accessKind === 'home',
      isFavorite: favSet.has(name),
      isRecent: recentSet.has(name),
      isLive: true,
      publicAccess: Boolean(summary.publicAccess),
      accessKind,
    };
  };

  if (view === 'live') {
    const seen = new Set<string>();
    const combinedNames: string[] = [];
    combinedNames.push('NEXUS');
    seen.add('NEXUS');

    if (normalizedHome && !seen.has(normalizedHome)) {
      combinedNames.push(normalizedHome);
      seen.add(normalizedHome);
    }
    for (const key of permittedByName.keys()) {
      if (!seen.has(key)) {
        combinedNames.push(key);
        seen.add(key);
      }
    }

    const rows: HubWorldRow[] = [];
    for (const n of combinedNames) {
      const row = toRow(n);
      if (row) rows.push(row);
    }

    return rows.sort((a, b) => {
      if (a.isNexus !== b.isNexus) return a.isNexus ? -1 : 1;
      if (a.isHome !== b.isHome) return a.isHome ? -1 : 1;
      if (a.accessKind !== b.accessKind) {
        if (a.accessKind === 'guest') return -1;
        if (b.accessKind === 'guest') return 1;
      }
      if (a.playerCount !== b.playerCount) return b.playerCount - a.playerCount;
      return a.name.localeCompare(b.name);
    });
  }

  const sourceList = view === 'favorites' ? favoriteWorlds : recentWorlds;
  const seen = new Set<string>();
  const rows: HubWorldRow[] = [];
  for (const name of sourceList) {
    const upper = name.trim().toUpperCase();
    if (!upper || seen.has(upper)) continue;
    seen.add(upper);
    const row = toRow(upper);
    if (row) rows.push(row);
  }
  return rows;
}

/**
 * Returns up to `limit` permitted quick-return worlds for the Play page (excluding NEXUS & owned homeworld).
 */
export function buildQuickReturnWorlds(params: {
  recentWorlds: readonly string[];
  favoriteWorlds: readonly string[];
  worlds: readonly WorldSummary[];
  ownedWorldName?: string | null;
  limit?: number;
}): HubWorldRow[] {
  const { recentWorlds, favoriteWorlds, worlds, ownedWorldName = null, limit = 4 } = params;
  const normalizedHome = ownedWorldName ? ownedWorldName.trim().toUpperCase() : null;

  const permittedByName = new Map<string, { summary: WorldSummary; accessKind: HubWorldAccessKind }>();
  for (const w of worlds) {
    const key = String(w.name ?? '').trim().toUpperCase();
    if (!key) continue;
    const accessKind = classifyPermittedHubWorld(w, normalizedHome);
    if (!accessKind) continue;
    permittedByName.set(key, { summary: { ...w, name: key }, accessKind });
  }

  const favSet = new Set(favoriteWorlds.map((n) => n.trim().toUpperCase()).filter(Boolean));
  const recentSet = new Set(recentWorlds.map((n) => n.trim().toUpperCase()).filter(Boolean));

  const seen = new Set<string>(['NEXUS']);
  if (normalizedHome) seen.add(normalizedHome);

  const candidates = [...recentWorlds, ...favoriteWorlds, ...Array.from(permittedByName.keys())];
  const result: HubWorldRow[] = [];

  for (const raw of candidates) {
    const name = String(raw ?? '').trim().toUpperCase();
    if (!name || seen.has(name)) continue;
    const permitted = permittedByName.get(name);
    if (!permitted) continue;
    seen.add(name);
    result.push({
      name,
      ownerName: permitted.summary.ownerName ?? null,
      playerCount: permitted.summary.playerCount ?? 0,
      isNexus: false,
      isHome: false,
      isFavorite: favSet.has(name),
      isRecent: recentSet.has(name),
      isLive: true,
      publicAccess: Boolean(permitted.summary.publicAccess),
      accessKind: permitted.accessKind,
    });
    if (result.length >= limit) break;
  }

  return result;
}

export function filterHubAnnouncements(
  list: readonly GameAnnouncement[],
  category: HubNewsFilterId
): GameAnnouncement[] {
  if (category === 'all') return [...list];
  return list.filter((ann) => ann.category === category);
}

export function getAnnouncementCategoryCounts(
  list: readonly GameAnnouncement[]
): Record<HubNewsFilterId, number> {
  const counts: Record<HubNewsFilterId, number> = {
    all: list.length,
    update: 0,
    event: 0,
    promo: 0,
    patch: 0,
    alert: 0,
  };
  for (const ann of list) {
    if (ann.category in counts) {
      counts[ann.category] += 1;
    }
  }
  return counts;
}

export function resolveSelectedAnnouncementId(
  filteredList: readonly GameAnnouncement[],
  currentSelectedId: string | null
): string | null {
  if (filteredList.length === 0) return null;
  if (currentSelectedId && filteredList.some((a) => a.id === currentSelectedId)) {
    return currentSelectedId;
  }
  return filteredList[0].id;
}

export interface HubAchievementItem {
  def: AchievementDefinition;
  progress: number;
  pct: number;
  claimed: boolean;
  ready: boolean;
}

export function evaluateHubAchievements(
  achievements: readonly AchievementDefinition[],
  stats: Partial<Record<PlayerStatKey, number>>,
  claimedIds: readonly string[]
): HubAchievementItem[] {
  const claimedSet = new Set(claimedIds);
  return achievements.map((def) => {
    const raw = stats[def.statKey] ?? 0;
    const progress = Math.max(0, Math.min(def.target, Math.floor(raw)));
    const pct = def.target > 0 ? Math.min(100, Math.round((progress / def.target) * 100)) : 0;
    const claimed = claimedSet.has(def.id);
    const ready = !claimed && progress >= def.target;
    return { def, progress, pct, claimed, ready };
  });
}

export function filterHubAchievements(
  items: readonly HubAchievementItem[],
  filter: HubAchievementFilterId
): HubAchievementItem[] {
  switch (filter) {
    case 'ready':
      return items.filter((i) => i.ready);
    case 'in_progress':
      return items.filter((i) => !i.claimed && !i.ready);
    case 'claimed':
      return items.filter((i) => i.claimed);
    default:
      // Sort ready-to-claim first, then in-progress by highest pct, then claimed
      return [...items].sort((a, b) => {
        if (a.ready !== b.ready) return a.ready ? -1 : 1;
        if (a.claimed !== b.claimed) return a.claimed ? 1 : -1;
        return b.pct - a.pct;
      });
  }
}

export function countReadyAchievements(
  achievements: readonly AchievementDefinition[],
  stats: Partial<Record<PlayerStatKey, number>>,
  claimedIds: readonly string[]
): number {
  const claimedSet = new Set(claimedIds);
  let count = 0;
  for (const def of achievements) {
    if (claimedSet.has(def.id)) continue;
    if ((stats[def.statKey] ?? 0) >= def.target) {
      count += 1;
    }
  }
  return count;
}

export function computeSafeProgressPct(current: number, target: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((Math.max(0, current) / target) * 100)));
}

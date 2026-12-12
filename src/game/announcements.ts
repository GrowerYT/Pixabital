import type { UserRole } from './network.ts';

export type AnnouncementCategory = 'promo' | 'update' | 'event' | 'patch' | 'alert';

export type AnnouncementStatus = 'published' | 'draft';

export type AnnouncementExpiryPreset = 'permanent' | '24h' | '3d' | '7d' | '14d';

export type AnnouncementBannerPreset =
  | 'cosmic_update'
  | 'gem_promo'
  | 'nexus_event'
  | 'fiscore_deep'
  | 'custom_url'
  | 'none';

export type AnnouncementThemeAccent = 'cyan' | 'gold' | 'emerald' | 'purple' | 'ruby';

export type AnnouncementManageAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'toggle_pin'
  | 'reorder'
  | 'set_status'
  | 'set_front_page';

export interface GameAnnouncement {
  id: string;
  title: string;
  subtitle?: string;
  category: AnnouncementCategory;
  status?: AnnouncementStatus;
  pinned: boolean;
  frontPageFeatured?: boolean;
  sortOrder?: number;
  expiresAt?: number | null;
  bannerPreset: AnnouncementBannerPreset;
  bannerImageUrl?: string;
  bannerCaption?: string;
  body: string;
  ctaLabel?: string;
  ctaWorldName?: string;
  accent: AnnouncementThemeAccent;
  authorName: string;
  createdAt: number;
  updatedAt: number;
}

export interface AnnouncementMutationInput {
  id?: string;
  title: string;
  subtitle?: string;
  category?: AnnouncementCategory;
  status?: AnnouncementStatus;
  pinned?: boolean;
  frontPageFeatured?: boolean;
  sortOrder?: number;
  expiresAt?: number | null;
  bannerPreset?: AnnouncementBannerPreset;
  bannerImageUrl?: string;
  bannerCaption?: string;
  body: string;
  ctaLabel?: string;
  ctaWorldName?: string;
  accent?: AnnouncementThemeAccent;
  broadcastToast?: boolean;
}

export interface AnnouncementBroadcastBanner {
  id: string;
  title: string;
  subtitle?: string;
  category: AnnouncementCategory;
  accent: AnnouncementThemeAccent;
  authorName: string;
  issuedAt: number;
}

export interface AnnouncementManageOptions {
  action: AnnouncementManageAction;
  id?: string;
  direction?: 'up' | 'down';
  status?: AnnouncementStatus;
  broadcastToast?: boolean;
  announcement?: Partial<AnnouncementMutationInput>;
}

export interface FormattedInlineSpan {
  kind: 'text' | 'bold' | 'italic' | 'code' | 'gold' | 'cyan' | 'emerald' | 'ruby';
  text: string;
}

export type FormattedBlock =
  | { type: 'heading'; spans: FormattedInlineSpan[] }
  | { type: 'subheading'; spans: FormattedInlineSpan[] }
  | { type: 'bullet'; spans: FormattedInlineSpan[] }
  | { type: 'callout'; spans: FormattedInlineSpan[] }
  | { type: 'divider' }
  | { type: 'paragraph'; spans: FormattedInlineSpan[] };

const VALID_CATEGORIES: readonly AnnouncementCategory[] = [
  'promo',
  'update',
  'event',
  'patch',
  'alert',
];

const VALID_STATUSES: readonly AnnouncementStatus[] = ['published', 'draft'];

const VALID_BANNERS: readonly AnnouncementBannerPreset[] = [
  'cosmic_update',
  'gem_promo',
  'nexus_event',
  'fiscore_deep',
  'custom_url',
  'none',
];

const VALID_ACCENTS: readonly AnnouncementThemeAccent[] = [
  'cyan',
  'gold',
  'emerald',
  'purple',
  'ruby',
];

export const ANNOUNCEMENT_EXPIRY_PRESETS: ReadonlyArray<{
  id: AnnouncementExpiryPreset;
  label: string;
  durationMs: number | null;
}> = [
  { id: 'permanent', label: 'Permanent', durationMs: null },
  { id: '24h', label: '24 Hours', durationMs: 24 * 60 * 60 * 1000 },
  { id: '3d', label: '3 Days', durationMs: 3 * 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 Days', durationMs: 7 * 24 * 60 * 60 * 1000 },
  { id: '14d', label: '14 Days', durationMs: 14 * 24 * 60 * 60 * 1000 },
];

export const DEFAULT_ANNOUNCEMENTS: GameAnnouncement[] = [
  {
    id: 'ann_orbital_promo_wings',
    title: 'DRAGON BONE WINGS & EVA SHOWCASE',
    subtitle: 'Featured Store Promotion · Modular Back Wearables',
    category: 'promo',
    status: 'published',
    pinned: true,
    frontPageFeatured: true,
    sortOrder: 0,
    expiresAt: null,
    bannerPreset: 'gem_promo',
    bannerCaption: 'NEW SHOULDER-LINKED WINGS & 5-PIECE ASTRONAUT SET',
    body: [
      '## Suit Up For Deep-Space Exploration',
      'Equip the [gold]Dragon Bone Wings[/gold] or [cyan]Sky Wings[/cyan] with dual shoulder-linked wing articulation rendered cleanly behind your explorer.',
      '- **Full 5-Piece Astronaut EVA Set** available now in the Gem Store',
      '- **Dual Wing Modulation** with animated flight flapping and crisp hand priority',
      '> Visit the Gem Store in any realm to preview and equip your cosmic gear!',
    ].join('\n'),
    ctaLabel: 'Launch Into NEXUS →',
    ctaWorldName: 'NEXUS',
    accent: 'gold',
    authorName: 'GameDev',
    createdAt: 1763360000000,
    updatedAt: 1763360000000,
  },
  {
    id: 'ann_worldcore_vaultbox_lv7',
    title: 'WORLDCORE LV.7 VAULTBOX & 1×2 PORTALS',
    subtitle: 'Live Server Update · Sanctuary Storage & Archway Gates',
    category: 'update',
    status: 'published',
    pinned: false,
    sortOrder: 0,
    expiresAt: null,
    bannerPreset: 'cosmic_update',
    bannerCaption: 'INDESTRUCTIBLE VAULTBOX STORAGE & 1×2 VORTEX ARCHWAYS',
    body: [
      '### WorldCore Progression & Storage Upgrade',
      'Upgrade your personal realm **WorldCore to Level 7** to unlock the [emerald]WorldCore Vaultbox Expansion[/emerald] for **1,750 Digibits**.',
      '- Place your indestructible **Vaultbox** anywhere within a [cyan]5-tile radius[/cyan] of your WorldCore',
      '- Tap **+** to store items directly from a temporary Backpack view with **All Stack** or **Custom Amount** controls',
      '- Step through redesigned **1×2 Cosmic Entrance Portals** with live vortex entry and exit animations',
    ].join('\n'),
    accent: 'cyan',
    authorName: 'GameDev',
    createdAt: 1763356400000,
    updatedAt: 1763356400000,
  },
];

export function canManageAnnouncements(role: UserRole | undefined | null): boolean {
  return role === 'admin';
}

export function getAnnouncementStatus(ann: Pick<GameAnnouncement, 'status'>): AnnouncementStatus {
  return ann.status === 'draft' ? 'draft' : 'published';
}

export function isAnnouncementExpired(
  ann: Pick<GameAnnouncement, 'expiresAt'>,
  nowMs = Date.now()
): boolean {
  return typeof ann.expiresAt === 'number' && Number.isFinite(ann.expiresAt) && ann.expiresAt > 0 && ann.expiresAt <= nowMs;
}

export function isAnnouncementPubliclyVisible(
  ann: Pick<GameAnnouncement, 'status' | 'expiresAt'>,
  nowMs = Date.now()
): boolean {
  if (getAnnouncementStatus(ann) !== 'published') return false;
  if (isAnnouncementExpired(ann, nowMs)) return false;
  return true;
}

export function filterPublicAnnouncements(
  list: readonly GameAnnouncement[],
  nowMs = Date.now()
): GameAnnouncement[] {
  return sortAnnouncements(list.filter((a) => isAnnouncementPubliclyVisible(a, nowMs)));
}

export interface FrontPageAnnouncementResolution {
  announcement: GameAnnouncement | null;
  isExplicitlyAssigned: boolean;
  isAutoFallback: boolean;
}

/**
 * Resolves the single Front-Page Announcement Banner shown on Play & Explore.
 * Prefers the publicly visible announcement explicitly marked `frontPageFeatured`,
 * and automatically promotes the top pinned/latest public announcement if the
 * assigned post is drafted, expired, or deleted.
 */
export function resolveFrontPageAnnouncement(
  list: readonly GameAnnouncement[],
  nowMs = Date.now()
): FrontPageAnnouncementResolution {
  const publicList = filterPublicAnnouncements(list, nowMs);
  if (publicList.length === 0) {
    return {
      announcement: null,
      isExplicitlyAssigned: false,
      isAutoFallback: false,
    };
  }
  const explicit = publicList.find((a) => Boolean(a.frontPageFeatured));
  if (explicit) {
    return {
      announcement: explicit,
      isExplicitlyAssigned: true,
      isAutoFallback: false,
    };
  }
  return {
    announcement: publicList[0],
    isExplicitlyAssigned: false,
    isAutoFallback: true,
  };
}

export function enforceSingleFrontPageFeature(
  list: readonly GameAnnouncement[],
  targetId?: string
): GameAnnouncement[] {
  return list.map((ann) => ({
    ...ann,
    frontPageFeatured: Boolean(targetId && ann.id === targetId),
  }));
}

export function computeExpiresAtFromPreset(
  preset: AnnouncementExpiryPreset,
  nowMs = Date.now()
): number | null {
  const found = ANNOUNCEMENT_EXPIRY_PRESETS.find((p) => p.id === preset);
  if (!found || found.durationMs === null) return null;
  return nowMs + found.durationMs;
}

export function inferExpiryPreset(
  expiresAt: number | null | undefined,
  nowMs = Date.now()
): AnnouncementExpiryPreset {
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || expiresAt <= 0) {
    return 'permanent';
  }
  const remainingHours = (expiresAt - nowMs) / (60 * 60 * 1000);
  if (remainingHours <= 30) return '24h';
  if (remainingHours <= 96) return '3d';
  if (remainingHours <= 200) return '7d';
  return '14d';
}

export function formatAnnouncementExpiry(
  expiresAt: number | null | undefined,
  nowMs = Date.now()
): string {
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || expiresAt <= 0) {
    return 'Permanent';
  }
  const diffMs = expiresAt - nowMs;
  if (diffMs <= 0) return 'Expired';
  const totalMins = Math.ceil(diffMs / 60000);
  if (totalMins < 60) return `${totalMins}m left`;
  const totalHours = Math.floor(totalMins / 60);
  if (totalHours < 24) return `${totalHours}h left`;
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `${days}d ${remHours}h left` : `${days}d left`;
}

export function sortAnnouncements(list: readonly GameAnnouncement[]): GameAnnouncement[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const aOrder = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const bOrder = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return b.updatedAt - a.updatedAt;
  });
}

export function normalizeAnnouncementOrder(list: readonly GameAnnouncement[]): GameAnnouncement[] {
  const sorted = sortAnnouncements(list);
  let pinnedIdx = 0;
  let regularIdx = 0;
  return sorted.map((ann) => ({
    ...ann,
    status: getAnnouncementStatus(ann),
    sortOrder: ann.pinned ? pinnedIdx++ : regularIdx++,
    expiresAt:
      typeof ann.expiresAt === 'number' && Number.isFinite(ann.expiresAt) && ann.expiresAt > 0
        ? Math.floor(ann.expiresAt)
        : null,
  }));
}

export function reorderAnnouncementInList(
  list: readonly GameAnnouncement[],
  targetId: string,
  direction: 'up' | 'down'
): { list: GameAnnouncement[]; moved: boolean } {
  const normalized = normalizeAnnouncementOrder(list);
  const target = normalized.find((a) => a.id === targetId);
  if (!target) return { list: normalized, moved: false };

  const group = normalized.filter((a) => a.pinned === target.pinned);
  const idxInGroup = group.findIndex((a) => a.id === targetId);
  const swapIdx = direction === 'up' ? idxInGroup - 1 : idxInGroup + 1;
  if (idxInGroup === -1 || swapIdx < 0 || swapIdx >= group.length) {
    return { list: normalized, moved: false };
  }

  const neighbor = group[swapIdx];
  const targetOrder = target.sortOrder ?? idxInGroup;
  const neighborOrder = neighbor.sortOrder ?? swapIdx;

  const updated = normalized.map((ann) => {
    if (ann.id === target.id) return { ...ann, sortOrder: neighborOrder };
    if (ann.id === neighbor.id) return { ...ann, sortOrder: targetOrder };
    return ann;
  });

  return { list: normalizeAnnouncementOrder(updated), moved: true };
}

export function sanitizeAnnouncementInput(
  input: Partial<AnnouncementMutationInput>,
  authorName: string,
  nowMs = Date.now(),
  existing?: GameAnnouncement
): { ok: true; announcement: GameAnnouncement } | { ok: false; message: string } {
  const title = String(input.title ?? existing?.title ?? '').trim().slice(0, 90);
  if (!title) {
    return { ok: false, message: 'Announcement title is required.' };
  }

  const body = String(input.body ?? existing?.body ?? '').trim().slice(0, 4000);
  if (!body) {
    return { ok: false, message: 'Announcement body text is required.' };
  }

  const subtitle = String(input.subtitle ?? existing?.subtitle ?? '').trim().slice(0, 120) || undefined;
  const rawCategory = (input.category ?? existing?.category ?? 'update') as AnnouncementCategory;
  const category: AnnouncementCategory = VALID_CATEGORIES.includes(rawCategory)
    ? rawCategory
    : 'update';

  const rawStatus = (input.status ?? existing?.status ?? 'published') as AnnouncementStatus;
  const status: AnnouncementStatus = VALID_STATUSES.includes(rawStatus) ? rawStatus : 'published';

  const rawBanner = (input.bannerPreset ?? existing?.bannerPreset ?? 'cosmic_update') as AnnouncementBannerPreset;
  const bannerPreset: AnnouncementBannerPreset = VALID_BANNERS.includes(rawBanner)
    ? rawBanner
    : 'cosmic_update';

  const rawAccent = (input.accent ?? existing?.accent ?? 'cyan') as AnnouncementThemeAccent;
  const accent: AnnouncementThemeAccent = VALID_ACCENTS.includes(rawAccent) ? rawAccent : 'cyan';

  const rawBannerUrl = String(input.bannerImageUrl ?? existing?.bannerImageUrl ?? '').trim();
  // Allow http(s), relative / paths, or data:image/ URLs up to 350KB
  const bannerImageUrl =
    rawBannerUrl &&
    (rawBannerUrl.startsWith('https://') ||
      rawBannerUrl.startsWith('http://') ||
      rawBannerUrl.startsWith('/') ||
      rawBannerUrl.startsWith('data:image/'))
      ? rawBannerUrl.slice(0, 350_000)
      : undefined;

  const bannerCaption =
    String(input.bannerCaption ?? existing?.bannerCaption ?? '').trim().slice(0, 90) || undefined;
  const ctaLabel =
    String(input.ctaLabel ?? existing?.ctaLabel ?? '').trim().slice(0, 48) || undefined;
  const ctaWorldName =
    String(input.ctaWorldName ?? existing?.ctaWorldName ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 24) || undefined;

  const pinned = input.pinned !== undefined ? Boolean(input.pinned) : Boolean(existing?.pinned);
  const frontPageFeatured =
    input.frontPageFeatured !== undefined
      ? Boolean(input.frontPageFeatured)
      : Boolean(existing?.frontPageFeatured);

  const rawSortOrder =
    input.sortOrder !== undefined ? Number(input.sortOrder) : existing?.sortOrder;
  const sortOrder =
    typeof rawSortOrder === 'number' && Number.isFinite(rawSortOrder)
      ? Math.max(0, Math.min(1000, Math.floor(rawSortOrder)))
      : undefined;

  let expiresAt: number | null =
    existing?.expiresAt && Number.isFinite(existing.expiresAt) ? Math.floor(existing.expiresAt) : null;
  if (input.expiresAt === null) {
    expiresAt = null;
  } else if (typeof input.expiresAt === 'number' && Number.isFinite(input.expiresAt) && input.expiresAt > 0) {
    expiresAt = Math.floor(input.expiresAt);
  }

  const id =
    existing?.id ||
    (input.id && /^[a-zA-Z0-9_-]{3,48}$/.test(input.id)
      ? input.id
      : `ann_${nowMs}_${Math.random().toString(36).slice(2, 7)}`);

  const announcement: GameAnnouncement = {
    id,
    title,
    category,
    status,
    pinned,
    frontPageFeatured: status === 'draft' ? false : frontPageFeatured,
    expiresAt,
    bannerPreset,
    body,
    accent,
    authorName: (existing?.authorName || authorName || 'Admin').slice(0, 32),
    createdAt: existing?.createdAt ?? nowMs,
    updatedAt: nowMs,
  };

  if (sortOrder !== undefined) announcement.sortOrder = sortOrder;
  if (subtitle) announcement.subtitle = subtitle;
  if (bannerImageUrl) announcement.bannerImageUrl = bannerImageUrl;
  if (bannerCaption) announcement.bannerCaption = bannerCaption;
  if (ctaLabel) announcement.ctaLabel = ctaLabel;
  if (ctaWorldName) announcement.ctaWorldName = ctaWorldName;

  return {
    ok: true,
    announcement,
  };
}

export function parseInlineFormatting(line: string): FormattedInlineSpan[] {
  const spans: FormattedInlineSpan[] = [];
  const tokenRegex =
    /(\[gold\]([\s\S]*?)\[\/gold\]|\[cyan\]([\s\S]*?)\[\/cyan\]|\[emerald\]([\s\S]*?)\[\/emerald\]|\[ruby\]([\s\S]*?)\[\/ruby\]|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      spans.push({ kind: 'text', text: line.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      spans.push({ kind: 'gold', text: match[2] });
    } else if (match[3] !== undefined) {
      spans.push({ kind: 'cyan', text: match[3] });
    } else if (match[4] !== undefined) {
      spans.push({ kind: 'emerald', text: match[4] });
    } else if (match[5] !== undefined) {
      spans.push({ kind: 'ruby', text: match[5] });
    } else if (match[6] !== undefined) {
      spans.push({ kind: 'bold', text: match[6] });
    } else if (match[7] !== undefined) {
      spans.push({ kind: 'italic', text: match[7] });
    } else if (match[8] !== undefined) {
      spans.push({ kind: 'code', text: match[8] });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    spans.push({ kind: 'text', text: line.slice(lastIndex) });
  }

  return spans.length > 0 ? spans : [{ kind: 'text', text: line }];
}

export function parseAnnouncementRichBlocks(body: string): FormattedBlock[] {
  const lines = String(body ?? '').split(/\r?\n/);
  const blocks: FormattedBlock[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'divider' });
    } else if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'subheading', spans: parseInlineFormatting(trimmed.slice(4).trim()) });
    } else if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'heading', spans: parseInlineFormatting(trimmed.slice(3).trim()) });
    } else if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'heading', spans: parseInlineFormatting(trimmed.slice(2).trim()) });
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      blocks.push({ type: 'bullet', spans: parseInlineFormatting(trimmed.slice(2).trim()) });
    } else if (trimmed.startsWith('> ')) {
      blocks.push({ type: 'callout', spans: parseInlineFormatting(trimmed.slice(2).trim()) });
    } else {
      blocks.push({ type: 'paragraph', spans: parseInlineFormatting(trimmed) });
    }
  }

  return blocks;
}

import {
  getAnnouncementStatus,
  isAnnouncementExpired,
  type AnnouncementBannerPreset,
  type AnnouncementCategory,
  type AnnouncementExpiryPreset,
  type AnnouncementStatus,
  type AnnouncementThemeAccent,
  type GameAnnouncement,
} from '../../game/announcements.ts';

export interface StudioStarterTemplate {
  id: string;
  label: string;
  shortDesc: string;
  title: string;
  subtitle: string;
  category: AnnouncementCategory;
  accent: AnnouncementThemeAccent;
  bannerPreset: AnnouncementBannerPreset;
  bannerCaption: string;
  expiryPreset: AnnouncementExpiryPreset;
  body: string;
  ctaLabel: string;
  ctaWorldName: string;
}

export const STUDIO_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  promo: 'Promo',
  update: 'Update',
  event: 'Event',
  patch: 'Patch',
  alert: 'Notice',
};

export const STUDIO_BANNER_PRESETS: ReadonlyArray<{
  id: AnnouncementBannerPreset;
  label: string;
  swatchClass: string;
}> = [
  { id: 'gem_promo', label: 'Gem Promo', swatchClass: 'from-[#4c1d95] via-[#92400e] to-[#f59e0b]' },
  { id: 'cosmic_update', label: 'Orbital', swatchClass: 'from-[#082f49] via-[#0369a1] to-[#38bdf8]' },
  { id: 'nexus_event', label: 'Nexus Event', swatchClass: 'from-[#064e3b] via-[#047857] to-[#34d399]' },
  { id: 'fiscore_deep', label: 'Deep Trench', swatchClass: 'from-[#1e1b4b] via-[#4338ca] to-[#6366f1]' },
  { id: 'custom_url', label: 'Custom Art', swatchClass: 'from-[#1e293b] via-[#334155] to-[#64748b]' },
  { id: 'none', label: 'No Banner', swatchClass: 'from-[#0f172a] via-[#1e293b] to-[#0f172a]' },
];

export const STUDIO_ACCENT_SWATCHES: ReadonlyArray<{
  id: AnnouncementThemeAccent;
  label: string;
  dotClass: string;
  ringClass: string;
}> = [
  { id: 'gold', label: 'Gold', dotClass: 'bg-[#facc15]', ringClass: 'border-[#facc15] text-[#fef08a]' },
  { id: 'cyan', label: 'Cyan', dotClass: 'bg-[#38bdf8]', ringClass: 'border-[#38bdf8] text-[#bae6fd]' },
  { id: 'emerald', label: 'Emerald', dotClass: 'bg-[#34d399]', ringClass: 'border-[#34d399] text-[#a7f3d0]' },
  { id: 'purple', label: 'Cosmic', dotClass: 'bg-[#a855f7]', ringClass: 'border-[#a855f7] text-[#e9d5ff]' },
  { id: 'ruby', label: 'Ruby', dotClass: 'bg-[#f87171]', ringClass: 'border-[#f87171] text-[#fecaca]' },
];

export const STUDIO_QUICK_WORLDS: readonly string[] = ['NEXUS', 'FISCORE', 'START'];

export const STUDIO_STARTER_TEMPLATES: readonly StudioStarterTemplate[] = [
  {
    id: 'store_promo',
    label: 'Store Promo',
    shortDesc: 'Featured bundle & Gem Store spotlight',
    title: 'COSMIC GEAR & WINGS SPOTLIGHT',
    subtitle: 'Limited-Time Gem Store Bundle · Modular Flight Gear',
    category: 'promo',
    accent: 'gold',
    bannerPreset: 'gem_promo',
    bannerCaption: 'FEATURED STORE PROMOTION',
    expiryPreset: '7d',
    body: '## Featured Store Bundle\nUnlock [gold]Dragon Bone Wings[/gold] and [cyan]Cosmic Visors[/cyan] in the Gem Store.\n- Enhanced glide mobility across all worlds\n- Exclusive particle aura trail\n> Available now in the in-game Gem Store!',
    ctaLabel: 'Launch Into NEXUS →',
    ctaWorldName: 'NEXUS',
  },
  {
    id: 'major_update',
    label: 'Major Update',
    shortDesc: 'New systems, blocks, or world progression',
    title: 'WORLDCORE LV.7 & ORBITAL EXPANSION',
    subtitle: 'Vaultbox Storage · 1×2 Custom Portals & Synthesizers',
    category: 'update',
    accent: 'cyan',
    bannerPreset: 'cosmic_update',
    bannerCaption: 'ORBITAL REALM EXPANSION',
    expiryPreset: 'permanent',
    body: '## Major Server Expansion\nUpgrade your personal sanctuary with [cyan]WorldCore Level 7[/cyan] and [emerald]Matteragen Synthesizers[/emerald].\n- 20-slot secure Vaultbox expansion\n- Custom 1×2 linked realm doors\n> Visit your Personal Realm to begin upgrading!',
    ctaLabel: 'Explore NEXUS Hub →',
    ctaWorldName: 'NEXUS',
  },
  {
    id: 'live_event',
    label: 'Live Event',
    shortDesc: 'Timed festival, tournament, or bonus XP',
    title: 'NEXUS PLAZA HARVEST & TRADE FESTIVAL',
    subtitle: 'Bonus Crop Mastery XP & Global WL Exchange Gathering',
    category: 'event',
    accent: 'emerald',
    bannerPreset: 'nexus_event',
    bannerCaption: 'NEXUS REALMS LIVE EVENT',
    expiryPreset: '3d',
    body: '## Live Community Event\nJoin explorers in [emerald]NEXUS Central Plaza[/emerald] for live trading and mastery bonuses!\n- Trade crops with the Greens Vendor for [gold]DigiBits[/gold]\n- Deep trench fishing tournaments in FISCORE\n> Warp to NEXUS now to participate!',
    ctaLabel: 'Join Event in NEXUS →',
    ctaWorldName: 'NEXUS',
  },
  {
    id: 'patch_notes',
    label: 'Patch Notes',
    shortDesc: 'Balance changes, fixes, and polish',
    title: 'SERVER BALANCE & MASTERY PATCH NOTES',
    subtitle: 'Engine Optimizations · Zero-Loss Reconnect & UI Refinements',
    category: 'patch',
    accent: 'purple',
    bannerPreset: 'fiscore_deep',
    bannerCaption: 'LIVE SERVER PATCH NOTES',
    expiryPreset: '14d',
    body: '## Latest Server Improvements\n- Instant [cyan]Zero-Loss Live Reconnect[/cyan] protection across all worlds\n- Direct Inventory Toolbar quick-assignment for mobile\n- Responsive Portrait & Landscape Announcement Studio',
    ctaLabel: 'Enter NEXUS →',
    ctaWorldName: 'NEXUS',
  },
  {
    id: 'server_notice',
    label: 'Server Notice',
    shortDesc: 'Maintenance or important status alert',
    title: 'SCHEDULED ORBITAL RELAY MAINTENANCE',
    subtitle: 'All World & Inventory States Automatically Preserved',
    category: 'alert',
    accent: 'ruby',
    bannerPreset: 'none',
    bannerCaption: '',
    expiryPreset: '24h',
    body: '## Administrator Broadcast\nPlease note that [gold]all world tile changes and inventory progress[/gold] are continuously saved in real time.\n> No action is required from online explorers.',
    ctaLabel: '',
    ctaWorldName: '',
  },
];

export type BodyFormatAction =
  | 'h2'
  | 'h3'
  | 'bold'
  | 'italic'
  | 'code'
  | 'gold'
  | 'cyan'
  | 'emerald'
  | 'ruby'
  | 'bullet'
  | 'callout'
  | 'divider'
  | 'patch_block'
  | 'reward_block'
  | 'clear_tags';

export interface FormatActionResult {
  nextText: string;
  nextSelectionStart: number;
  nextSelectionEnd: number;
}

/**
 * Cursor- and selection-preserving rich text formatting helper for mobile & desktop touch bars.
 */
export function applyBodyFormatAction(
  body: string,
  selStart: number,
  selEnd: number,
  action: BodyFormatAction
): FormatActionResult {
  const safeStart = Math.max(0, Math.min(body.length, selStart));
  const safeEnd = Math.max(safeStart, Math.min(body.length, selEnd));
  const before = body.slice(0, safeStart);
  const selected = body.slice(safeStart, safeEnd);
  const after = body.slice(safeEnd);

  const wrap = (prefix: string, suffix: string, placeholder: string): FormatActionResult => {
    const inner = selected || placeholder;
    const nextText = `${before}${prefix}${inner}${suffix}${after}`;
    return {
      nextText,
      nextSelectionStart: safeStart + prefix.length,
      nextSelectionEnd: safeStart + prefix.length + inner.length,
    };
  };

  const insertLineBlock = (blockText: string): FormatActionResult => {
    const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
    const needsTrailingNewline = after.length > 0 && !after.startsWith('\n');
    const lead = needsLeadingNewline ? '\n' : '';
    const trail = needsTrailingNewline ? '\n' : '';
    const nextText = `${before}${lead}${blockText}${trail}${after}`;
    const caretPos = safeStart + lead.length + blockText.length;
    return { nextText, nextSelectionStart: caretPos, nextSelectionEnd: caretPos };
  };

  switch (action) {
    case 'bold':
      return wrap('**', '**', 'Bold Text');
    case 'italic':
      return wrap('*', '*', 'Italic Text');
    case 'code':
      return wrap('`', '`', 'COMMAND');
    case 'gold':
      return wrap('[gold]', '[/gold]', 'Gold Highlight');
    case 'cyan':
      return wrap('[cyan]', '[/cyan]', 'Cyan Highlight');
    case 'emerald':
      return wrap('[emerald]', '[/emerald]', 'Emerald Highlight');
    case 'ruby':
      return wrap('[ruby]', '[/ruby]', 'Alert Highlight');
    case 'h2':
      return insertLineBlock(`## ${selected || 'Section Heading'}`);
    case 'h3':
      return insertLineBlock(`### ${selected || 'Subheading'}`);
    case 'bullet':
      return insertLineBlock(`- ${selected || 'List highlight item'}`);
    case 'callout':
      return insertLineBlock(`> ${selected || 'Important tip or event callout!'}`);
    case 'divider':
      return insertLineBlock('---');
    case 'patch_block':
      return insertLineBlock(
        '### Patch Highlights\n- **[cyan]New Feature:[/cyan]** Describe addition\n- **[emerald]Balance:[/emerald]** Describe adjustment'
      );
    case 'reward_block':
      return insertLineBlock(
        '### Event Rewards\n- [gold]Featured Reward[/gold] unlocked during event\n> Visit NEXUS before the timer ends!'
      );
    case 'clear_tags': {
      const target = selected || body;
      const stripped = target
        .replace(/\[(gold|cyan|emerald|ruby)\]([\s\S]*?)\[\/\1\]/g, '$2')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1');
      if (selected) {
        const nextText = `${before}${stripped}${after}`;
        return {
          nextText,
          nextSelectionStart: safeStart,
          nextSelectionEnd: safeStart + stripped.length,
        };
      }
      return {
        nextText: stripped,
        nextSelectionStart: stripped.length,
        nextSelectionEnd: stripped.length,
      };
    }
  }
}

export interface EditorHistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY_ENTRIES = 25;

export function createEditorHistory<T>(initial: T): EditorHistoryStack<T> {
  return { past: [], present: initial, future: [] };
}

export function pushEditorHistory<T>(
  stack: EditorHistoryStack<T>,
  nextPresent: T,
  isEqual?: (a: T, b: T) => boolean
): EditorHistoryStack<T> {
  if (isEqual ? isEqual(stack.present, nextPresent) : stack.present === nextPresent) {
    return stack;
  }
  const past = [...stack.past, stack.present].slice(-MAX_HISTORY_ENTRIES);
  return { past, present: nextPresent, future: [] };
}

export function undoEditorHistory<T>(stack: EditorHistoryStack<T>): EditorHistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future].slice(0, MAX_HISTORY_ENTRIES),
  };
}

export function redoEditorHistory<T>(stack: EditorHistoryStack<T>): EditorHistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  return {
    past: [...stack.past, stack.present].slice(-MAX_HISTORY_ENTRIES),
    present: next,
    future: stack.future.slice(1),
  };
}

export type StudioFeedStatusFilter = 'all' | 'live' | 'draft' | 'pinned' | 'expired';

export function filterStudioFeed(
  announcements: readonly GameAnnouncement[],
  opts: {
    query?: string;
    statusFilter?: StudioFeedStatusFilter;
    categoryFilter?: AnnouncementCategory | 'all';
    nowMs?: number;
  }
): GameAnnouncement[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const statusFilter = opts.statusFilter ?? 'all';
  const categoryFilter = opts.categoryFilter ?? 'all';
  const nowMs = opts.nowMs ?? Date.now();

  return announcements.filter((ann) => {
    const status: AnnouncementStatus = getAnnouncementStatus(ann);
    const expired = isAnnouncementExpired(ann, nowMs);

    if (statusFilter === 'live' && (status !== 'published' || expired)) return false;
    if (statusFilter === 'draft' && status !== 'draft') return false;
    if (statusFilter === 'pinned' && !ann.pinned) return false;
    if (statusFilter === 'expired' && !expired) return false;
    if (categoryFilter !== 'all' && ann.category !== categoryFilter) return false;

    if (q) {
      const hay = `${ann.title} ${ann.subtitle ?? ''} ${ann.body} ${ann.authorName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const LOCAL_DRAFT_STORAGE_KEY = 'alteria_announcement_studio_draft_v1';

export interface LocalStudioDraftSnapshot {
  editingId: string | null;
  title: string;
  subtitle: string;
  category: AnnouncementCategory;
  status: AnnouncementStatus;
  accent: AnnouncementThemeAccent;
  pinned: boolean;
  frontPageFeatured?: boolean;
  expiryPreset: AnnouncementExpiryPreset;
  bannerPreset: AnnouncementBannerPreset;
  bannerImageUrl: string;
  bannerCaption: string;
  body: string;
  ctaLabel: string;
  ctaWorldName: string;
  broadcastToast: boolean;
  savedAt: number;
}

export function saveLocalStudioDraft(draft: LocalStudioDraftSnapshot): void {
  try {
    localStorage.setItem(LOCAL_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalStudioDraft(): LocalStudioDraftSnapshot | null {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalStudioDraftSnapshot>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.body !== 'string') return null;
    return parsed as LocalStudioDraftSnapshot;
  } catch {
    return null;
  }
}

export function clearLocalStudioDraft(): void {
  try {
    localStorage.removeItem(LOCAL_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

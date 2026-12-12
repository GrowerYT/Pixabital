import React, { useRef, useState } from 'react';
import {
  ANNOUNCEMENT_EXPIRY_PRESETS,
  formatAnnouncementExpiry,
  getAnnouncementStatus,
  isAnnouncementExpired,
  type AnnouncementCategory,
  type AnnouncementThemeAccent,
  type GameAnnouncement,
} from '../../../game/announcements.ts';
import {
  STUDIO_ACCENT_SWATCHES,
  STUDIO_BANNER_PRESETS,
  STUDIO_CATEGORY_LABELS,
  STUDIO_QUICK_WORLDS,
  STUDIO_STARTER_TEMPLATES,
  type BodyFormatAction,
  type StudioFeedStatusFilter,
} from '../announcementStudioTools.ts';
import { AnnouncementRichBody, PromoBannerArtwork } from '../../ModeSelection.tsx';
import type {
  AnnouncementPreviewDraft,
  AnnouncementStudioController,
} from './useAnnouncementStudio.ts';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Megaphone,
  Pin,
  Plus,
  Redo2,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';

const ACCENT_RING: Record<AnnouncementThemeAccent, string> = {
  cyan: 'border-[#38bdf8]',
  gold: 'border-[#facc15]',
  emerald: 'border-[#34d399]',
  purple: 'border-[#c084fc]',
  ruby: 'border-[#fb7185]',
};

const QUICK_FORMAT_BUTTONS: Array<{
  action: BodyFormatAction;
  label: string;
  tone?: string;
}> = [
  { action: 'h2', label: 'H2', tone: 'text-[#7dd3fc]' },
  { action: 'bold', label: 'B', tone: 'font-bold text-white' },
  { action: 'bullet', label: '• List', tone: 'text-[#cbd5e1]' },
  { action: 'callout', label: 'Callout', tone: 'text-[#93c5fd]' },
  { action: 'gold', label: 'Gold', tone: 'text-[#fde047]' },
  { action: 'cyan', label: 'Cyan', tone: 'text-[#67e8f9]' },
];

const EXTRA_FORMAT_BUTTONS: Array<{
  action: BodyFormatAction;
  label: string;
  tone?: string;
}> = [
  { action: 'h3', label: 'H3', tone: 'text-[#bae6fd]' },
  { action: 'italic', label: 'Italic', tone: 'italic text-[#e2e8f0]' },
  { action: 'code', label: 'Code', tone: 'font-mono text-[#7dd3fc]' },
  { action: 'emerald', label: 'Emerald', tone: 'text-[#6ee7b7]' },
  { action: 'ruby', label: 'Ruby', tone: 'text-[#fda4af]' },
  { action: 'divider', label: '— Line', tone: 'text-[#94a3b8]' },
  { action: 'patch_block', label: '+ Patch Block', tone: 'text-[#c4b5fd]' },
  { action: 'reward_block', label: '+ Reward Block', tone: 'text-[#fde68a]' },
  { action: 'clear_tags', label: 'Clear Tags', tone: 'text-[#fca5a5]' },
];

function scrollFocusedFieldIntoView(el: HTMLElement | null): void {
  if (!el || typeof window === 'undefined') return;
  window.requestAnimationFrame(() => {
    try {
      const rect = el.getBoundingClientRect();
      const scrollParent = el.closest('.overflow-y-auto, .overflow-y-scroll') as HTMLElement | null;
      const bounds = scrollParent
        ? scrollParent.getBoundingClientRect()
        : { top: 0, bottom: window.visualViewport?.height || window.innerHeight };
      if (rect.top >= bounds.top + 8 && rect.bottom <= bounds.bottom - 8) {
        return;
      }
      el.scrollIntoView({ block: 'nearest' });
    } catch {
      // ignore in non-supporting environments
    }
  });
}

/* -------------------------------------------------------------------------- */
/* 1. FEED MANAGER COMPARTMENT                                                */
/* -------------------------------------------------------------------------- */

export const StudioFeedCompartment: React.FC<{
  studio: AnnouncementStudioController;
  density: 'portrait' | 'landscape';
  onSelectEdit?: () => void;
  onStartNew?: () => void;
}> = ({ studio, density, onSelectEdit, onStartNew }) => {
  const isCompact = density === 'landscape';
  const filters: Array<{ id: StudioFeedStatusFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: studio.feedCounts.all },
    { id: 'live', label: 'Live', count: studio.feedCounts.live },
    { id: 'draft', label: 'Drafts', count: studio.feedCounts.draft },
    { id: 'pinned', label: 'Pinned', count: studio.feedCounts.pinned },
    { id: 'expired', label: 'Expired', count: studio.feedCounts.expired },
  ];

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Search + New Bar */}
      <div className={`shrink-0 border-b border-[#38bdf8]/20 bg-[#07112b]/90 ${isCompact ? 'p-2' : 'p-2.5'} flex flex-col gap-2`}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none"
            />
            <input
              type="text"
              value={studio.feedSearch}
              onChange={(e) => studio.setFeedSearch(e.target.value)}
              onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
              placeholder="Search posts..."
              data-testid="studio-feed-search"
              className="w-full min-h-[40px] pl-8 pr-7 rounded-lg border border-[#38bdf8]/35 bg-[#040a1d] text-[16px] sm:text-xs text-[#e2f1ff] placeholder:text-[#64748b] select-text focus:outline-none focus:border-[#38bdf8]"
            />
            {studio.feedSearch && (
              <button
                type="button"
                onClick={() => studio.setFeedSearch('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#94a3b8]"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button
            type="button"
            data-testid="studio-new-post-btn"
            onClick={() => {
              studio.resetToNew();
              onStartNew?.();
            }}
            className="pixel-btn pixel-btn-gold !px-3 !py-2 min-h-[38px] !text-[11px] flex items-center gap-1 shrink-0"
          >
            <Plus size={14} />
            <span>New</span>
          </button>
        </div>

        {/* Filter Chips Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {filters.map((f) => {
            const active = studio.feedFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-testid={`studio-filter-${f.id}`}
                onClick={() => studio.setFeedFilter(f.id)}
                className={`shrink-0 min-h-[32px] px-2.5 rounded-lg border text-[10px] font-pixel transition-all flex items-center gap-1 ${
                  active
                    ? 'border-[#38bdf8] bg-[#0d3b66] text-[#f0f9ff]'
                    : 'border-[#38bdf8]/25 bg-[#050d24] text-[#93c5fd]'
                }`}
              >
                <span>{f.label}</span>
                <span className="text-[9px] opacity-75">({f.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Posts List */}
      <div
        data-testid="studio-posts-manager"
        className={`flex-1 min-h-0 overflow-y-auto ${isCompact ? 'p-2 gap-2' : 'p-2.5 gap-2.5'} flex flex-col`}
      >
        {studio.filteredFeed.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 gap-2">
            <p className="font-pixel text-xs text-[#93c5fd]">No announcements match this filter.</p>
            <button
              type="button"
              onClick={() => {
                studio.setFeedFilter('all');
                studio.setFeedSearch('');
              }}
              className="alteria-utility-btn px-3 py-1.5 text-[11px]"
            >
              Show All Posts
            </button>
          </div>
        ) : (
          studio.filteredFeed.map((ann) => (
            <FeedPostRow
              key={ann.id}
              ann={ann}
              isEditing={studio.editingId === ann.id}
              isConfirmDelete={studio.pendingDeleteId === ann.id}
              isCompact={isCompact}
              onEdit={() => {
                studio.loadForEdit(ann);
                onSelectEdit?.();
              }}
              onClone={() => {
                studio.duplicatePost(ann);
                onSelectEdit?.();
              }}
              onPin={() => studio.togglePin(ann.id)}
              onSetFrontPage={() => studio.setAsFrontPage(ann.id)}
              onToggleStatus={() => studio.toggleStatus(ann)}
              onMoveUp={() => studio.reorderPost(ann.id, 'up')}
              onMoveDown={() => studio.reorderPost(ann.id, 'down')}
              onRequestDelete={() => studio.setPendingDeleteId(ann.id)}
              onCancelDelete={() => studio.setPendingDeleteId(null)}
              onConfirmDelete={() => studio.confirmDelete(ann.id)}
            />
          ))
        )}
      </div>
    </div>
  );
};

const FeedPostRow: React.FC<{
  ann: GameAnnouncement;
  isEditing: boolean;
  isConfirmDelete: boolean;
  isCompact: boolean;
  onEdit: () => void;
  onClone: () => void;
  onPin: () => void;
  onSetFrontPage: () => void;
  onToggleStatus: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}> = ({
  ann,
  isEditing,
  isConfirmDelete,
  isCompact,
  onEdit,
  onClone,
  onPin,
  onSetFrontPage,
  onToggleStatus,
  onMoveUp,
  onMoveDown,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}) => {
  const status = getAnnouncementStatus(ann);
  const expired = isAnnouncementExpired(ann);
  const expiryText = ann.expiresAt ? formatAnnouncementExpiry(ann.expiresAt) : null;

  return (
    <div
      data-testid={`studio-feed-row-${ann.id}`}
      className={`shrink-0 rounded-[10px] border-2 ${
        isEditing
          ? 'border-[#facc15] bg-[#132145]'
          : `${ACCENT_RING[ann.accent] ?? 'border-[#38bdf8]'}/45 bg-[#08132f]/95`
      } ${isCompact ? 'p-2' : 'p-2.5'} flex flex-col gap-2`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-pixel mb-0.5">
            {status === 'draft' ? (
              <span className="px-1.5 py-0.5 rounded bg-[#78350f]/80 text-[#fde68a] border border-[#f59e0b]/50">
                DRAFT
              </span>
            ) : expired ? (
              <span className="px-1.5 py-0.5 rounded bg-[#4c0519]/80 text-[#fda4af] border border-[#f43f5e]/50">
                EXPIRED
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-[#064e3b]/80 text-[#6ee7b7] border border-[#10b981]/50">
                LIVE
              </span>
            )}
            {ann.frontPageFeatured && (
              <span className="px-1.5 py-0.5 rounded bg-[#164e63]/85 text-[#a5f3fc] border border-[#22d3ee]/60 flex items-center gap-0.5">
                <Megaphone size={9} /> FRONT-PAGE
              </span>
            )}
            {ann.pinned && (
              <span className="text-[#fde047] flex items-center gap-0.5">
                <Pin size={10} /> PINNED
              </span>
            )}
            <span className="text-[#7dd3fc]/80">{STUDIO_CATEGORY_LABELS[ann.category]}</span>
            {expiryText && (
              <span className="text-[#fbbf24] flex items-center gap-0.5">
                <Clock size={10} /> {expiryText}
              </span>
            )}
          </div>
          <div className="alteria-font-art text-xs text-[#f8fafc] truncate">{ann.title}</div>
          {ann.subtitle && (
            <div className="text-[10px] text-[#93c5fd] truncate">{ann.subtitle}</div>
          )}
        </div>
      </div>

      {/* Inline Delete Confirmation or Action Controls */}
      {isConfirmDelete ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#f43f5e]/60 bg-[#3b0a18]/90 px-2.5 py-1.5">
          <span className="text-[11px] font-pixel text-[#fecdd3]">Delete this post?</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid={`studio-confirm-delete-${ann.id}`}
              onClick={onConfirmDelete}
              className="min-h-[34px] px-3 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="min-h-[34px] px-2.5 rounded-lg border border-[#94a3b8]/40 bg-[#0f172a] text-[#cbd5e1] text-[11px]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-8 gap-1">
          <button
            type="button"
            data-testid={`studio-move-up-${ann.id}`}
            onClick={onMoveUp}
            title="Move Up"
            aria-label={`Move ${ann.title} up`}
            className="min-h-[36px] rounded-lg border border-[#38bdf8]/30 bg-[#0c1d42] text-[#bae6fd] flex items-center justify-center active:scale-95"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            data-testid={`studio-move-down-${ann.id}`}
            onClick={onMoveDown}
            title="Move Down"
            aria-label={`Move ${ann.title} down`}
            className="min-h-[36px] rounded-lg border border-[#38bdf8]/30 bg-[#0c1d42] text-[#bae6fd] flex items-center justify-center active:scale-95"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            data-testid={`studio-toggle-status-${ann.id}`}
            onClick={onToggleStatus}
            title={status === 'draft' ? 'Publish Live' : 'Move to Draft'}
            aria-label={status === 'draft' ? `Publish ${ann.title}` : `Move ${ann.title} to draft`}
            className={`min-h-[36px] rounded-lg border flex items-center justify-center active:scale-95 ${
              status === 'draft'
                ? 'border-[#34d399]/50 bg-[#064e3b]/60 text-[#6ee7b7]'
                : 'border-[#fbbf24]/50 bg-[#451a03]/60 text-[#fde68a]'
            }`}
          >
            {status === 'draft' ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
          <button
            type="button"
            data-testid={`studio-pin-${ann.id}`}
            onClick={onPin}
            title={ann.pinned ? 'Unpin' : 'Pin to Top'}
            aria-label={ann.pinned ? `Unpin ${ann.title}` : `Pin ${ann.title}`}
            className={`min-h-[36px] rounded-lg border flex items-center justify-center active:scale-95 ${
              ann.pinned
                ? 'border-[#facc15] bg-[#713f12]/70 text-[#fef08a]'
                : 'border-[#38bdf8]/30 bg-[#0c1d42] text-[#93c5fd]'
            }`}
          >
            <Pin size={14} />
          </button>
          <button
            type="button"
            data-testid={`studio-frontpage-${ann.id}`}
            onClick={onSetFrontPage}
            title="Assign to Play & Explore Front-Page Banner"
            aria-label={`Assign ${ann.title} to Front Page`}
            className={`min-h-[36px] rounded-lg border flex items-center justify-center active:scale-95 ${
              ann.frontPageFeatured
                ? 'border-[#22d3ee] bg-[#164e63]/85 text-[#a5f3fc]'
                : 'border-[#38bdf8]/30 bg-[#0c1d42] text-[#93c5fd]'
            }`}
          >
            <Megaphone size={14} />
          </button>
          <button
            type="button"
            data-testid={`studio-edit-${ann.id}`}
            onClick={onEdit}
            title="Edit Post"
            aria-label={`Edit ${ann.title}`}
            className="min-h-[36px] rounded-lg border border-[#38bdf8]/60 bg-[#0b3962] text-[#e0f2fe] flex items-center justify-center active:scale-95"
          >
            <Edit3 size={14} />
          </button>
          <button
            type="button"
            data-testid={`studio-clone-${ann.id}`}
            onClick={onClone}
            title="Duplicate as Draft"
            aria-label={`Duplicate ${ann.title}`}
            className="min-h-[36px] rounded-lg border border-[#a855f7]/45 bg-[#2e1065]/60 text-[#e9d5ff] flex items-center justify-center active:scale-95"
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            data-testid={`studio-delete-${ann.id}`}
            onClick={onRequestDelete}
            title="Delete Post"
            aria-label={`Delete ${ann.title}`}
            className="min-h-[36px] rounded-lg border border-[#f43f5e]/50 bg-[#4c0519]/60 text-[#fecdd3] flex items-center justify-center active:scale-95"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. COMPOSE COMPARTMENT (Headline, Subtitle, Rich Body + Formatting Deck)   */
/* -------------------------------------------------------------------------- */

export const StudioComposeCompartment: React.FC<{
  studio: AnnouncementStudioController;
  density: 'portrait' | 'landscape';
  isKeyboardOpen?: boolean;
  onOpenFullPreview?: () => void;
}> = ({ studio, density, isKeyboardOpen = false, onOpenFullPreview }) => {
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const [inlinePreviewOpen, setInlinePreviewOpen] = useState(density === 'portrait');
  const isCompact = density === 'landscape';

  const hasDraftContent = Boolean(studio.title.trim() || studio.subtitle.trim() || studio.body.trim());

  return (
    <div className={`flex flex-col h-full min-h-0 ${isCompact ? 'p-2 gap-1.5' : 'p-3 gap-2.5'} overflow-y-auto overscroll-contain`}>
      {/* Headline & Subtitle */}
      <div className={`grid ${isCompact ? 'grid-cols-2 gap-2' : 'grid-cols-1 gap-2'} shrink-0`}>
        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-pixel text-[#93c5fd]">
            <span>HEADLINE</span>
            <span className="text-[#64748b]">{studio.title.length}/80</span>
          </div>
          <input
            type="text"
            maxLength={80}
            enterKeyHint="next"
            autoCapitalize="sentences"
            data-testid="announcement-title-input"
            value={studio.title}
            onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
            onChange={(e) => {
              studio.setTitle(e.target.value);
              if (studio.formError) studio.setFormError(null);
            }}
            placeholder="e.g. COSMIC REALM EXPANSION"
            className={`w-full ${isCompact ? 'min-h-[38px] px-2.5 text-[16px] sm:text-xs' : 'min-h-[44px] px-3 text-[16px] sm:text-sm'} rounded-lg border border-[#38bdf8]/40 bg-[#040a1d] text-[#f0f9ff] placeholder:text-[#64748b] select-text focus:outline-none focus:border-[#38bdf8]`}
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[10px] font-pixel text-[#93c5fd]">
            <span>SUBTITLE (OPTIONAL)</span>
            <span className="text-[#64748b]">{studio.subtitle.length}/140</span>
          </div>
          <input
            type="text"
            maxLength={140}
            enterKeyHint="next"
            autoCapitalize="sentences"
            data-testid="announcement-subtitle-input"
            value={studio.subtitle}
            onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
            onChange={(e) => studio.setSubtitle(e.target.value)}
            placeholder="Short highlight summary..."
            className={`w-full ${isCompact ? 'min-h-[38px] px-2.5 text-[16px] sm:text-xs' : 'min-h-[44px] px-3 text-[16px] sm:text-sm'} rounded-lg border border-[#38bdf8]/35 bg-[#040a1d] text-[#e0f2fe] placeholder:text-[#64748b] select-text focus:outline-none focus:border-[#38bdf8]`}
          />
        </label>
      </div>

      {/* Rich Formatting Toolbar (Zero-Clip Mobile Wrap Layout) */}
      <div className="shrink-0 rounded-[10px] border border-[#38bdf8]/30 bg-[#071330]/95 p-1.5 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            data-testid="studio-undo-btn"
            disabled={!studio.canUndo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={studio.undoBody}
            title="Undo"
            aria-label="Undo text edit"
            className="min-w-[32px] min-h-[32px] rounded-md border border-[#38bdf8]/30 bg-[#0a1b42] text-[#e0f2fe] disabled:opacity-35 flex items-center justify-center active:scale-95"
          >
            <Undo2 size={13} />
          </button>
          <button
            type="button"
            data-testid="studio-redo-btn"
            disabled={!studio.canRedo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={studio.redoBody}
            title="Redo"
            aria-label="Redo text edit"
            className="min-w-[32px] min-h-[32px] rounded-md border border-[#38bdf8]/30 bg-[#0a1b42] text-[#e0f2fe] disabled:opacity-35 flex items-center justify-center active:scale-95"
          >
            <Redo2 size={13} />
          </button>

          <span className="w-px h-4 bg-[#38bdf8]/25 mx-0.5 shrink-0" />

          {QUICK_FORMAT_BUTTONS.map((btn) => (
            <button
              key={btn.action}
              type="button"
              data-testid={`studio-fmt-${btn.action}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => studio.applyFormat(btn.action)}
              className={`min-h-[32px] px-2 rounded-md border border-[#38bdf8]/30 bg-[#0a1b42] text-[10px] active:scale-95 ${btn.tone ?? 'text-white'}`}
            >
              {btn.label}
            </button>
          ))}

          <button
            type="button"
            data-testid="studio-fmt-more-btn"
            onClick={() => setMoreToolsOpen((v) => !v)}
            className={`ml-auto min-h-[32px] px-2 rounded-md border text-[10px] font-pixel flex items-center gap-1 active:scale-95 ${
              moreToolsOpen
                ? 'border-[#facc15] bg-[#422006]/80 text-[#fef08a]'
                : 'border-[#38bdf8]/45 bg-[#0d2a56] text-[#bae6fd]'
            }`}
          >
            <span>Tools</span>
            {moreToolsOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>

        {moreToolsOpen && (
          <div className="flex flex-wrap gap-1 pt-1 border-t border-[#38bdf8]/20">
            {EXTRA_FORMAT_BUTTONS.map((btn) => (
              <button
                key={btn.action}
                type="button"
                data-testid={`studio-fmt-${btn.action}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => studio.applyFormat(btn.action)}
                className={`min-h-[30px] px-2 rounded-md border border-[#38bdf8]/25 bg-[#050e26] text-[10px] active:scale-95 ${btn.tone ?? 'text-white'}`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Inline Live Formatting Strip (Real-Time Rich Preview Without Switching Tabs) */}
      {!isCompact && (
        <div className="shrink-0 rounded-[10px] border border-[#38bdf8]/30 bg-[#06122c]/95 overflow-hidden">
          <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 border-b border-[#38bdf8]/15 bg-[#081739]/80">
            <button
              type="button"
              data-testid="studio-inline-preview-toggle"
              onClick={() => setInlinePreviewOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[10px] font-pixel text-[#7dd3fc] min-h-[28px]"
            >
              <Eye size={12} className="text-[#38bdf8]" />
              <span>Live Preview Strip</span>
              {inlinePreviewOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
            {onOpenFullPreview && (
              <button
                type="button"
                data-testid="studio-inline-open-full-preview"
                onClick={onOpenFullPreview}
                className="min-h-[28px] px-2 rounded-md border border-[#38bdf8]/45 bg-[#0d2d58] text-[9px] font-pixel text-[#e0f2fe] active:scale-95"
              >
                Full Card →
              </button>
            )}
          </div>

          {inlinePreviewOpen && (
            <div
              data-testid="studio-inline-preview-strip"
              className={`px-2.5 py-2 overflow-y-auto flex flex-col gap-1 ${
                isKeyboardOpen ? 'max-h-[78px]' : 'max-h-[120px]'
              }`}
            >
              {hasDraftContent ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="alteria-font-art text-xs text-[#f8fafc] truncate">
                      {studio.previewDraft.title}
                    </span>
                    <span className="font-pixel text-[8.5px] uppercase text-[#7dd3fc] shrink-0">
                      {STUDIO_CATEGORY_LABELS[studio.category]}
                    </span>
                  </div>
                  {studio.subtitle.trim() && (
                    <p className="text-[10px] text-[#a5f3fc] truncate">{studio.subtitle.trim()}</p>
                  )}
                  {studio.body.trim() ? (
                    <AnnouncementRichBody
                      body={studio.body}
                      accent={studio.accent}
                      compact
                    />
                  ) : (
                    <p className="text-[10.5px] text-[#64748b] italic">
                      Start typing body text to preview live styling...
                    </p>
                  )}
                </>
              ) : (
                <p className="text-[10.5px] text-[#7dd3fc]/75">
                  Type a Headline or Body above to see live formatted styling here as you write.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Body Textarea */}
      <label className="flex-1 min-h-[120px] flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] font-pixel text-[#93c5fd]">
          <span>BODY CONTENT</span>
          <span className="text-[#64748b]">{studio.body.length}/2400</span>
        </div>
        <textarea
          ref={studio.bodyTextareaRef}
          data-testid="announcement-body-input"
          maxLength={2400}
          autoCapitalize="sentences"
          value={studio.body}
          onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
          onChange={(e) => {
            studio.setBody(e.target.value);
            if (studio.formError) studio.setFormError(null);
          }}
          placeholder="Write your announcement here... Use toolbar buttons above for headings, bullets, callouts, and colors."
          className="flex-1 min-h-[110px] w-full rounded-[10px] border border-[#38bdf8]/40 bg-[#040a1d] p-2.5 text-[16px] sm:text-sm text-[#e0f2fe] placeholder:text-[#64748b] leading-relaxed resize-none select-text focus:outline-none focus:border-[#38bdf8]"
        />
      </label>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. DESIGN & PUBLISH SETTINGS COMPARTMENT (Compartmentalized Sub-Tabs)      */
/* -------------------------------------------------------------------------- */

export const StudioDesignCompartment: React.FC<{
  studio: AnnouncementStudioController;
  density: 'portrait' | 'landscape';
}> = ({ studio, density }) => {
  const [subTab, setSubTab] = useState<'style' | 'media' | 'publish'>('style');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isCompact = density === 'landscape';

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Sub-compartment Segmented Bar */}
      <div className={`shrink-0 border-b border-[#38bdf8]/20 bg-[#07112b]/90 ${isCompact ? 'p-1.5' : 'p-2'} grid grid-cols-3 gap-1.5`}>
        {(
          [
            { id: 'style', label: 'Templates & Theme' },
            { id: 'media', label: 'Banner Media' },
            { id: 'publish', label: 'Publish & Expiry' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`studio-design-subtab-${tab.id}`}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[36px] px-2 rounded-lg border text-[10px] font-pixel transition-all ${
                active
                  ? 'border-[#38bdf8] bg-[#0f3d6c] text-[#f8fafc]'
                  : 'border-[#38bdf8]/25 bg-[#050d24] text-[#93c5fd]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Sub-Tab Body */}
      <div className={`flex-1 min-h-0 overflow-y-auto ${isCompact ? 'p-2 gap-2.5' : 'p-3 gap-3.5'} flex flex-col`}>
        {subTab === 'style' && (
          <>
            {/* 1-Tap Starter Templates */}
            <section className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-pixel text-[#fde047]">
                <Sparkles size={12} />
                <span>1-TAP STARTER TEMPLATES</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {STUDIO_STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`announcement-template-${tpl.id}`}
                    onClick={() => studio.applyTemplate(tpl)}
                    className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[#38bdf8]/35 bg-[#081739] hover:border-[#facc15] text-left flex flex-col justify-center active:scale-95"
                  >
                    <span className="font-pixel text-[10px] text-[#f0f9ff] truncate">
                      {tpl.label}
                    </span>
                    <span className="text-[9px] text-[#7dd3fc] truncate">
                      {STUDIO_CATEGORY_LABELS[tpl.category]}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Category Picker */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[10px] font-pixel text-[#93c5fd]">CATEGORY TAG</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(STUDIO_CATEGORY_LABELS) as AnnouncementCategory[]).map((cat) => {
                  const active = studio.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-testid={`studio-category-${cat}`}
                      onClick={() => studio.setCategory(cat)}
                      className={`min-h-[38px] px-2 rounded-lg border text-[10px] font-pixel uppercase ${
                        active
                          ? 'border-[#facc15] bg-[#422006]/80 text-[#fef08a]'
                          : 'border-[#38bdf8]/30 bg-[#06112d] text-[#bae6fd]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Accent Color Swatches */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[10px] font-pixel text-[#93c5fd]">ACCENT THEME</span>
              <div className="grid grid-cols-5 gap-1.5">
                {STUDIO_ACCENT_SWATCHES.map((sw) => {
                  const active = studio.accent === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      data-testid={`studio-accent-${sw.id}`}
                      onClick={() => studio.setAccent(sw.id)}
                      className={`min-h-[42px] rounded-lg border-2 flex flex-col items-center justify-center gap-1 ${
                        active
                          ? 'border-white bg-[#132952]'
                          : 'border-[#38bdf8]/25 bg-[#06112d]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border border-white/40 ${sw.dotClass}`}
                      />
                      <span className="text-[9px] font-pixel text-[#e2f1ff]">{sw.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {subTab === 'media' && (
          <>
            {/* Banner Artwork Preset Grid */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[10px] font-pixel text-[#93c5fd]">BANNER ARTWORK PRESET</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {STUDIO_BANNER_PRESETS.map((preset) => {
                  const active = studio.bannerPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`studio-banner-preset-${preset.id}`}
                      onClick={() => studio.setBannerPreset(preset.id)}
                      className={`min-h-[52px] px-2.5 py-1.5 rounded-lg border text-left flex flex-col justify-center gap-1 ${
                        active
                          ? 'border-[#facc15] bg-[#162b58] text-[#fef08a]'
                          : 'border-[#38bdf8]/30 bg-[#06112d] text-[#e0f2fe]'
                      }`}
                    >
                      <span
                        className={`w-full h-2.5 rounded-sm bg-gradient-to-r ${preset.swatchClass} border border-white/15`}
                      />
                      <span className="font-pixel text-[10px]">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Upload Custom Image + URL */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-pixel text-[#93c5fd]">CUSTOM BANNER IMAGE</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    void studio.handleUploadBannerFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={studio.uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#38bdf8]/60 bg-[#0d3560] text-[10px] font-pixel text-[#e0f2fe] flex items-center gap-1"
                >
                  <ImagePlus size={13} />
                  <span>{studio.uploadingImage ? 'Compressing...' : 'Upload Image'}</span>
                </button>
              </div>
              <input
                type="text"
                value={studio.bannerImageUrl}
                onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
                onChange={(e) => {
                  studio.setBannerImageUrl(e.target.value);
                  if (e.target.value.trim()) studio.setBannerPreset('custom_url');
                }}
                placeholder="https://... or tap Upload Image"
                className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#38bdf8]/35 bg-[#040a1d] text-[16px] sm:text-xs text-[#e0f2fe] placeholder:text-[#64748b] select-text focus:outline-none focus:border-[#38bdf8]"
              />
            </section>

            {/* Banner Caption */}
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-pixel text-[#93c5fd]">BANNER CAPTION OVERLAY</span>
              <input
                type="text"
                maxLength={80}
                value={studio.bannerCaption}
                onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
                onChange={(e) => studio.setBannerCaption(e.target.value)}
                placeholder="e.g. LIMITED TIME PROMO"
                className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#38bdf8]/35 bg-[#040a1d] text-[16px] sm:text-xs text-[#e0f2fe] placeholder:text-[#64748b] select-text focus:outline-none focus:border-[#38bdf8]"
              />
            </label>
          </>
        )}

        {subTab === 'publish' && (
          <>
            {/* Status Toggle (Live vs Draft) */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[10px] font-pixel text-[#93c5fd]">VISIBILITY STATUS</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="studio-status-published"
                  onClick={() => studio.setStatus('published')}
                  className={`min-h-[42px] px-3 rounded-lg border-2 text-xs font-pixel flex items-center justify-center gap-1.5 ${
                    studio.status === 'published'
                      ? 'border-[#34d399] bg-[#064e3b]/80 text-[#d1fae5]'
                      : 'border-[#38bdf8]/25 bg-[#06112d] text-[#93c5fd]'
                  }`}
                >
                  <Eye size={14} />
                  <span>Published Live</span>
                </button>
                <button
                  type="button"
                  data-testid="studio-status-draft"
                  onClick={() => studio.setStatus('draft')}
                  className={`min-h-[42px] px-3 rounded-lg border-2 text-xs font-pixel flex items-center justify-center gap-1.5 ${
                    studio.status === 'draft'
                      ? 'border-[#fbbf24] bg-[#78350f]/80 text-[#fef3c7]'
                      : 'border-[#38bdf8]/25 bg-[#06112d] text-[#93c5fd]'
                  }`}
                >
                  <EyeOff size={14} />
                  <span>Save as Draft</span>
                </button>
              </div>
            </section>

            {/* Auto-Expire Promo Timer */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[10px] font-pixel text-[#93c5fd]">AUTO-EXPIRE TIMER</span>
              <div className="grid grid-cols-5 gap-1">
                {ANNOUNCEMENT_EXPIRY_PRESETS.map((preset) => {
                  const active = studio.expiryPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`studio-expiry-${preset.id}`}
                      onClick={() => studio.setExpiryPreset(preset.id)}
                      className={`min-h-[38px] px-1 rounded-lg border text-[10px] font-pixel ${
                        active
                          ? 'border-[#fbbf24] bg-[#451a03]/80 text-[#fde68a]'
                          : 'border-[#38bdf8]/25 bg-[#06112d] text-[#bae6fd]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Pin, Front-Page Banner & Live Broadcast Switches */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="min-h-[44px] px-3 py-2 rounded-lg border border-[#38bdf8]/35 bg-[#06112d] flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-pixel text-[#fef08a]">
                  <Pin size={14} />
                  <span>Pin to Top</span>
                </span>
                <input
                  type="checkbox"
                  data-testid="announcement-pin-checkbox"
                  checked={studio.pinned}
                  onChange={(e) => studio.setPinned(e.target.checked)}
                  className="w-5 h-5 accent-[#facc15]"
                />
              </label>

              <label className="min-h-[44px] px-3 py-2 rounded-lg border border-[#38bdf8]/35 bg-[#06112d] flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-pixel text-[#7dd3fc]">
                  <BellRing size={14} />
                  <span>Live Alert Toast</span>
                </span>
                <input
                  type="checkbox"
                  data-testid="announcement-broadcast-checkbox"
                  checked={studio.broadcastToast}
                  onChange={(e) => studio.setBroadcastToast(e.target.checked)}
                  className="w-5 h-5 accent-[#38bdf8]"
                />
              </label>

              <label
                className={`sm:col-span-2 min-h-[44px] px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                  studio.status === 'draft'
                    ? 'border-[#38bdf8]/20 bg-[#050c20] opacity-60 cursor-not-allowed'
                    : 'border-[#22d3ee]/45 bg-[#071c36] cursor-pointer'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-pixel text-[#a5f3fc]">
                  <Megaphone size={14} />
                  <span>Assign to Play &amp; Explore Front-Page Banner</span>
                </span>
                <input
                  type="checkbox"
                  data-testid="announcement-frontpage-checkbox"
                  disabled={studio.status === 'draft'}
                  checked={studio.status === 'published' && studio.frontPageFeatured}
                  onChange={(e) => studio.setFrontPageFeatured(e.target.checked)}
                  className="w-5 h-5 accent-[#22d3ee]"
                />
              </label>
            </section>

            {/* World Warp CTA Quick Picker */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[10px] font-pixel text-[#93c5fd]">WORLD WARP BUTTON (OPTIONAL)</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => {
                    studio.setCtaWorldName('');
                    studio.setCtaLabel('');
                  }}
                  className={`min-h-[32px] px-2.5 rounded-md border text-[10px] font-pixel ${
                    !studio.ctaWorldName
                      ? 'border-[#facc15] bg-[#422006]/80 text-[#fef08a]'
                      : 'border-[#38bdf8]/25 bg-[#06112d] text-[#94a3b8]'
                  }`}
                >
                  None
                </button>
                {STUDIO_QUICK_WORLDS.map((world) => {
                  const active = studio.ctaWorldName.toUpperCase() === world;
                  return (
                    <button
                      key={world}
                      type="button"
                      onClick={() => {
                        studio.setCtaWorldName(world);
                        if (!studio.ctaLabel.trim()) {
                          studio.setCtaLabel(`Warp to ${world} →`);
                        }
                      }}
                      className={`min-h-[32px] px-2.5 rounded-md border text-[10px] font-pixel ${
                        active
                          ? 'border-[#38bdf8] bg-[#0f3d6c] text-white'
                          : 'border-[#38bdf8]/25 bg-[#06112d] text-[#bae6fd]'
                      }`}
                    >
                      {world}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={24}
                  value={studio.ctaWorldName}
                  onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
                  onChange={(e) => studio.setCtaWorldName(e.target.value.toUpperCase())}
                  placeholder="World (e.g. NEXUS)"
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#38bdf8]/35 bg-[#040a1d] text-[16px] sm:text-xs text-[#e0f2fe] placeholder:text-[#64748b] select-text"
                />
                <input
                  type="text"
                  maxLength={36}
                  value={studio.ctaLabel}
                  onFocus={(e) => scrollFocusedFieldIntoView(e.currentTarget)}
                  onChange={(e) => studio.setCtaLabel(e.target.value)}
                  placeholder="Button text..."
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#38bdf8]/35 bg-[#040a1d] text-[16px] sm:text-xs text-[#e0f2fe] placeholder:text-[#64748b] select-text"
                />
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. LIVE PREVIEW COMPARTMENT (Full Card / Feed Tile / Live Alert Toast)     */
/* -------------------------------------------------------------------------- */

export const StudioPreviewCompartment: React.FC<{
  draft: AnnouncementPreviewDraft;
  broadcastToast: boolean;
  onToggleBroadcastToast?: () => void;
  density: 'portrait' | 'landscape';
  renderPreviewCard: (draft: AnnouncementPreviewDraft, testId?: string) => React.ReactNode;
}> = ({ draft, broadcastToast, onToggleBroadcastToast, density, renderPreviewCard }) => {
  const [viewMode, setViewMode] = useState<'card' | 'banner' | 'toast'>('card');
  const isCompact = density === 'landscape';
  const expiryLabel = draft.expiresAt ? formatAnnouncementExpiry(draft.expiresAt) : 'Permanent';

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Preview Mode Switcher + Live Status Summary */}
      <div className={`shrink-0 border-b border-[#38bdf8]/20 bg-[#07112b]/90 ${isCompact ? 'px-2 py-1.5' : 'px-3 py-2'} flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="studio-preview-mode-card"
            onClick={() => setViewMode('card')}
            className={`min-h-[32px] px-2 rounded-md border text-[10px] font-pixel whitespace-nowrap ${
              viewMode === 'card'
                ? 'border-[#38bdf8] bg-[#0f3d6c] text-white'
                : 'border-[#38bdf8]/25 bg-[#050d24] text-[#93c5fd]'
            }`}
          >
            Full Card
          </button>
          <button
            type="button"
            data-testid="studio-preview-mode-banner"
            onClick={() => setViewMode('banner')}
            className={`min-h-[32px] px-2 rounded-md border text-[10px] font-pixel whitespace-nowrap ${
              viewMode === 'banner'
                ? 'border-[#38bdf8] bg-[#0f3d6c] text-white'
                : 'border-[#38bdf8]/25 bg-[#050d24] text-[#93c5fd]'
            }`}
          >
            Feed Tile
          </button>
          <button
            type="button"
            data-testid="studio-preview-mode-toast"
            onClick={() => setViewMode('toast')}
            className={`min-h-[32px] px-2 rounded-md border text-[10px] font-pixel whitespace-nowrap flex items-center gap-1 ${
              viewMode === 'toast'
                ? 'border-[#facc15] bg-[#422006]/85 text-[#fef08a]'
                : 'border-[#38bdf8]/25 bg-[#050d24] text-[#93c5fd]'
            }`}
          >
            <BellRing size={11} />
            <span>Live Alert</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[9px] font-pixel shrink-0">
          <span
            className={
              draft.status === 'draft' ? 'text-[#fde68a]' : 'text-[#6ee7b7]'
            }
          >
            {draft.status === 'draft' ? 'DRAFT' : 'LIVE'}
          </span>
          <span className="text-[#475569]">·</span>
          <span className="text-[#93c5fd]">{expiryLabel}</span>
          {broadcastToast && draft.status === 'published' && (
            <>
              <span className="text-[#475569]">·</span>
              <span className="text-[#facc15] flex items-center gap-0.5">
                <BellRing size={10} /> ALERT
              </span>
            </>
          )}
        </div>
      </div>

      {/* Preview Canvas */}
      <div className={`flex-1 min-h-0 overflow-y-auto ${isCompact ? 'p-2' : 'p-3'}`}>
        {viewMode === 'card' && renderPreviewCard(draft, 'studio-live-preview-card')}

        {viewMode === 'banner' && (
          <div
            data-testid="studio-live-preview-card"
            className={`rounded-[10px] border-2 ${ACCENT_RING[draft.accent] ?? 'border-[#38bdf8]'} bg-[#07102a]/92 p-2.5 flex flex-col gap-2`}
          >
            <PromoBannerArtwork
              preset={draft.bannerPreset === 'none' ? 'cosmic_update' : draft.bannerPreset}
              bannerImageUrl={draft.bannerImageUrl}
              caption={draft.bannerCaption}
              title={draft.title}
            />
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="min-w-0 flex-1">
                <span className="alteria-font-art text-xs text-[#ecf6ff] truncate block">
                  {draft.title}
                </span>
                <div className="flex items-center gap-1.5 text-[9px] font-pixel mt-0.5">
                  {draft.pinned && <span className="text-[#fde047]">★ PINNED</span>}
                  {draft.expiresAt && <span className="text-[#fbbf24]">⏱ {expiryLabel}</span>}
                </div>
              </div>
              <span className="font-pixel text-[9px] text-[#7dd3fc] shrink-0">OPEN →</span>
            </div>
          </div>
        )}

        {viewMode === 'toast' && (
          <div data-testid="studio-live-preview-card" className="flex flex-col gap-3">
            <div className="rounded-[12px] border border-[#38bdf8]/30 bg-gradient-to-b from-[#07122c] to-[#04091b] p-3 flex flex-col gap-3">
              <div className="text-[10px] font-pixel text-[#93c5fd]">
                In-World Top Broadcast Banner Preview
              </div>

              {/* Exact replica of App.tsx live-announcement-broadcast-banner */}
              <div
                data-testid="studio-live-toast-preview"
                className="rounded-[12px] border-2 border-[#facc15]/80 bg-[#08132e]/95 px-3 py-2 shadow-[0_14px_34px_rgba(2,6,23,0.9)] flex items-center gap-2.5"
              >
                <span className="shrink-0 w-2.5 h-2.5 rounded-full bg-[#facc15] shadow-[0_0_10px_#facc15]" />
                <div className="min-w-0 flex-1">
                  <div className="font-pixel text-[9px] tracking-[0.14em] text-[#fde047] uppercase">
                    LIVE SERVER BROADCAST · {draft.category}
                  </div>
                  <div className="alteria-font-art text-xs text-[#f8fafc] truncate">
                    {draft.title}
                  </div>
                  {draft.subtitle && (
                    <div className="text-[10px] text-[#93c5fd] truncate">{draft.subtitle}</div>
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className="shrink-0 min-w-[30px] min-h-[30px] rounded-lg border border-[#38bdf8]/40 bg-[#0f2347] text-[#e0f2fe] text-xs font-bold flex items-center justify-center"
                >
                  ✕
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#38bdf8]/15">
                <span className="text-[11px] text-[#93c5fd]">
                  {draft.status === 'draft'
                    ? 'Drafts never fire live alerts until published.'
                    : broadcastToast
                      ? 'Enabled: Online players will see this banner on publish.'
                      : 'Disabled: Feed updates silently without popup toast.'}
                </span>
                {onToggleBroadcastToast && (
                  <button
                    type="button"
                    data-testid="studio-preview-toggle-toast-btn"
                    onClick={onToggleBroadcastToast}
                    className={`min-h-[34px] px-3 rounded-lg border text-[10px] font-pixel shrink-0 ${
                      broadcastToast
                        ? 'border-[#facc15] bg-[#422006]/85 text-[#fef08a]'
                        : 'border-[#38bdf8]/45 bg-[#0c234d] text-[#bae6fd]'
                    }`}
                  >
                    {broadcastToast ? 'Alert Armed (ON)' : 'Arm Live Alert'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. AUTOSAVE RECOVERY BAR                                                   */
/* -------------------------------------------------------------------------- */

export const StudioDraftRecoveryBar: React.FC<{
  studio: AnnouncementStudioController;
}> = ({ studio }) => {
  if (!studio.recoverableDraft) return null;
  return (
    <div className="shrink-0 px-3 py-1.5 bg-[#422006]/90 border-b border-[#facc15]/45 flex items-center justify-between gap-2 text-[11px]">
      <span className="text-[#fef3c7] truncate font-pixel text-[10px]">
        Unsaved draft found: "{studio.recoverableDraft.title || 'Untitled'}"
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={studio.restoreRecoveredDraft}
          className="min-h-[30px] px-2.5 rounded-md bg-[#facc15] text-[#1e1b4b] font-bold text-[10px] flex items-center gap-1"
        >
          <Check size={12} /> Restore
        </button>
        <button
          type="button"
          onClick={studio.discardRecoveredDraft}
          className="min-h-[30px] px-2 rounded-md border border-[#fde68a]/40 text-[#fef3c7] text-[10px]"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};

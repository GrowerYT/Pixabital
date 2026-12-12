import React from 'react';
import {
  formatAnnouncementExpiry,
  type AnnouncementCategory,
  type AnnouncementThemeAccent,
  type GameAnnouncement,
} from '../game/announcements.ts';
import { PromoBannerArtwork } from './ModeSelection.tsx';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { Check, Megaphone, SlidersHorizontal, Sparkles } from 'lucide-react';

const CATEGORY_TAGS: Record<AnnouncementCategory, string> = {
  promo: 'Spotlight',
  update: 'Update',
  event: 'Live Event',
  patch: 'Patch',
  alert: 'Notice',
};

const ACCENT_FRAME: Record<
  AnnouncementThemeAccent,
  { border: string; tagText: string; badgeText: string }
> = {
  cyan: {
    border: 'border-[#38bdf8]/75 shadow-[0_10px_28px_rgba(2,10,28,0.6),0_0_20px_rgba(56,189,248,0.16)]',
    tagText: 'text-[#67e8f9]',
    badgeText: 'text-[#bae6fd]',
  },
  gold: {
    border: 'border-[#facc15]/75 shadow-[0_10px_28px_rgba(14,8,2,0.6),0_0_20px_rgba(250,204,21,0.16)]',
    tagText: 'text-[#fde047]',
    badgeText: 'text-[#fef08a]',
  },
  emerald: {
    border: 'border-[#34d399]/75 shadow-[0_10px_28px_rgba(2,14,10,0.6),0_0_20px_rgba(52,211,153,0.16)]',
    tagText: 'text-[#6ee7b7]',
    badgeText: 'text-[#a7f3d0]',
  },
  purple: {
    border: 'border-[#a855f7]/75 shadow-[0_10px_28px_rgba(10,4,20,0.6),0_0_20px_rgba(168,85,247,0.16)]',
    tagText: 'text-[#d8b4fe]',
    badgeText: 'text-[#e9d5ff]',
  },
  ruby: {
    border: 'border-[#f87171]/75 shadow-[0_10px_28px_rgba(18,4,8,0.6),0_0_20px_rgba(248,113,113,0.16)]',
    tagText: 'text-[#fca5a5]',
    badgeText: 'text-[#fecdd3]',
  },
};

export interface FrontPageBannerSlotProps {
  announcement: GameAnnouncement | null;
  isAutoFallback: boolean;
  isAdmin: boolean;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  onViewAnnouncement: (ann: GameAnnouncement) => void;
  onOpenAssignModal: () => void;
  onOpenStudio: () => void;
}

export const FrontPageBannerSlot: React.FC<FrontPageBannerSlotProps> = ({
  announcement,
  isAutoFallback,
  isAdmin,
  compactLandscape = false,
  compactWidth = false,
  onViewAnnouncement,
  onOpenAssignModal,
  onOpenStudio,
}) => {
  const accentStyle =
    (announcement && ACCENT_FRAME[announcement.accent]) ?? ACCENT_FRAME.cyan;
  const expiryLabel =
    announcement?.expiresAt ? formatAnnouncementExpiry(announcement.expiresAt) : null;
  const useCompact = compactLandscape || compactWidth;

  return (
    <section
      data-testid="hub-frontpage-banner-slot"
      aria-label="Front-Page Announcement Banner"
      className={`hub-surface w-full min-h-0 overflow-hidden flex flex-col h-full ${accentStyle.border}`}
    >
      {/* Clean Top Metadata Strip */}
      <div
        className={`shrink-0 ${
          compactLandscape ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
        } border-b border-[#36628f]/40 bg-[#081533]/88 flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
          <Megaphone size={13} className={`${accentStyle.tagText} shrink-0`} />
          <span className={`font-pixel tracking-wide truncate ${accentStyle.tagText}`}>
            {announcement ? `Featured · ${CATEGORY_TAGS[announcement.category]}` : 'Featured Spotlight'}
          </span>
          {isAdmin && announcement && (
            <>
              <span aria-hidden="true" className="text-[#475569] hidden sm:inline">
                ·
              </span>
              <span className={`hidden sm:inline text-[10.5px] shrink-0 ${accentStyle.badgeText}`}>
                {isAutoFallback ? 'Auto' : 'Pinned'}
              </span>
            </>
          )}
          {expiryLabel && (
            <>
              <span aria-hidden="true" className="text-[#475569]">
                ·
              </span>
              <span className="text-[#fbbf24] text-[10.5px] shrink-0">{expiryLabel}</span>
            </>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            data-testid="hub-frontpage-assign-btn"
            onClick={onOpenAssignModal}
            className="hub-press-btn min-h-[28px] px-2 py-0.5 rounded-[7px] border border-[#facc15]/70 bg-[#422006]/85 hover:bg-[#572b09] text-[#fef08a] font-pixel text-[10px] flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal size={11} className="shrink-0" />
            <span>Assign</span>
          </button>
        )}
      </div>

      {/* Tap-to-View Spotlight Body */}
      {announcement ? (
        <button
          type="button"
          data-testid="hub-frontpage-banner-btn"
          onClick={() => onViewAnnouncement(announcement)}
          className={`hub-launch-card group w-full flex-1 min-h-0 text-left ${
            compactLandscape
              ? 'p-2.5 gap-1.5'
              : compactWidth
                ? 'p-2.5 gap-2'
                : 'p-3.5 sm:p-4 gap-2.5'
          } flex flex-col justify-between hover:bg-[#0b193d]/55 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38bdf8]`}
        >
          <div className="flex flex-col gap-1.5 w-full min-h-0">
            <PromoBannerArtwork
              preset={
                announcement.bannerPreset === 'none'
                  ? 'cosmic_update'
                  : announcement.bannerPreset
              }
              bannerImageUrl={announcement.bannerImageUrl}
              caption={announcement.bannerCaption}
              title={announcement.title || 'Announcement'}
              compact={useCompact}
            />

            <div className="min-w-0">
              <h2
                className={`alteria-font-art ${
                  compactLandscape ? 'text-xs' : 'text-sm sm:text-base lg:text-lg'
                } text-[#ecf6ff] leading-snug line-clamp-1`}
              >
                {announcement.title || 'Featured Server Announcement'}
              </h2>
              {announcement.subtitle && (
                <p
                  className={`text-[11px] sm:text-xs text-[#96b7d8] mt-0.5 leading-snug ${
                    useCompact ? 'line-clamp-1' : 'line-clamp-2'
                  }`}
                >
                  {announcement.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="w-full pt-1.5 border-t border-[#36628f]/35 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[10.5px] sm:text-[11px] text-[#96b7d8] truncate">
              By {announcement.authorName}
            </span>
            <span className="shrink-0 px-2.5 py-1 rounded-[7px] border border-[#38bdf8]/75 bg-[#0e3461]/90 group-hover:bg-[#38bdf8] group-hover:text-[#041022] font-pixel text-[10.5px] text-[#e0f2fe] transition-colors whitespace-nowrap">
              Read Details →
            </span>
          </div>
        </button>
      ) : (
        <div className="p-4 flex-1 min-h-0 flex flex-col items-center justify-center gap-2 text-center">
          <div className="min-w-0">
            <p className="font-pixel text-xs sm:text-sm text-[#bae6fd]">
              No active server spotlight published yet.
            </p>
            <p className="text-[11px] text-[#96b7d8] mt-0.5">
              {isAdmin
                ? 'Publish or assign a live post to feature it here.'
                : 'Visit the News tab to browse updates and patch notes.'}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenStudio}
              className="hub-press-btn pixel-btn pixel-btn-gold min-h-[36px] !px-3.5 !py-1.5 !text-xs flex items-center gap-1.5 shrink-0"
            >
              <Sparkles size={13} />
              <span>Open Studio</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export interface FrontPageAssignModalProps {
  open: boolean;
  publicAnnouncements: GameAnnouncement[];
  activeFrontPageId: string | null;
  onAssign: (announcementId: string) => void;
  onOpenStudio: () => void;
  onClose: () => void;
}

export const FrontPageAssignModal: React.FC<FrontPageAssignModalProps> = ({
  open,
  publicAnnouncements,
  activeFrontPageId,
  onAssign,
  onOpenStudio,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      data-testid="hub-frontpage-assign-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Assign Front-Page Announcement Banner"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#030714]/80 flex items-center justify-center p-3 sm:p-5 pointer-events-auto hud-backdrop-enter"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hub-modal-spring alteria-window alteria-trim-admin w-full max-w-[560px] max-h-[86vh] flex flex-col overflow-hidden"
      >
        <header className="alteria-window-header px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="ui-pixel-heading text-xs sm:text-sm text-[#fef3c7] truncate">
              Assign Front-Page Banner
            </h2>
            <p className="text-[11px] text-[#96b7d8] truncate">
              Choose which live announcement appears on Play
            </p>
          </div>
          <WindowCloseButton
            size="sm"
            testId="hub-frontpage-assign-close"
            ariaLabel="Close Assign Front-Page Banner"
            onClick={onClose}
          />
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2">
          {publicAnnouncements.length === 0 ? (
            <div className="alteria-well p-4 text-center flex flex-col items-center gap-2.5">
              <p className="font-pixel text-xs text-[#bae6fd]">
                No live announcements available to assign yet.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenStudio();
                }}
                className="hub-press-btn pixel-btn pixel-btn-gold !px-3.5 !py-2 !text-xs flex items-center gap-1.5"
              >
                <Sparkles size={13} />
                <span>Create in Announcement Studio</span>
              </button>
            </div>
          ) : (
            publicAnnouncements.map((ann) => {
              const isSelected = Boolean(ann.frontPageFeatured) || activeFrontPageId === ann.id;
              const style = ACCENT_FRAME[ann.accent] ?? ACCENT_FRAME.cyan;
              return (
                <div
                  key={ann.id}
                  data-testid={`frontpage-assign-option-${ann.id}`}
                  className={`rounded-[10px] border p-3 flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? 'border-[#facc15] bg-[#162347]/95'
                      : 'border-[#36628f]/65 bg-[#060e24]/90'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-pixel mb-0.5">
                      <span className={style.tagText}>{CATEGORY_TAGS[ann.category]}</span>
                      {ann.pinned && <span className="text-[#fde047]">· Pinned</span>}
                      {ann.frontPageFeatured && (
                        <span className="text-[#fef08a]">· Active Spotlight</span>
                      )}
                    </div>
                    <div className="alteria-font-art text-xs sm:text-sm text-[#ecf6ff] truncate">
                      {ann.title}
                    </div>
                    {ann.subtitle && (
                      <div className="text-[11px] text-[#96b7d8] truncate">
                        {ann.subtitle}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid={`frontpage-assign-pick-${ann.id}`}
                    onClick={() => {
                      onAssign(ann.id);
                      onClose();
                    }}
                    className={`hub-press-btn shrink-0 min-h-[38px] px-3 rounded-[8px] border font-pixel text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      ann.frontPageFeatured
                        ? 'border-[#34d399] bg-[#064e3b]/85 text-[#a7f3d0]'
                        : 'border-[#facc15]/75 bg-[#422006]/90 hover:bg-[#5c2c09] text-[#fef08a]'
                    }`}
                  >
                    {ann.frontPageFeatured ? (
                      <>
                        <Check size={12} />
                        <span>Active</span>
                      </>
                    ) : (
                      <span>Set Banner</span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <footer className="shrink-0 px-3.5 py-2.5 border-t border-[#36628f]/45 bg-[#060e24] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#96b7d8] truncate">
            Synced live across all realms
          </span>
          <button
            type="button"
            data-testid="frontpage-assign-open-studio-btn"
            onClick={() => {
              onClose();
              onOpenStudio();
            }}
            className="hub-press-btn pixel-btn pixel-btn-gold !px-3.5 !py-1.5 !text-xs flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Sparkles size={12} />
            <span>Open Studio</span>
          </button>
        </footer>
      </div>
    </div>
  );
};

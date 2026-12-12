import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Megaphone, Sparkles } from 'lucide-react';
import {
  formatAnnouncementExpiry,
  type AnnouncementCategory,
  type AnnouncementManageOptions,
  type GameAnnouncement,
} from '../../game/announcements.ts';
import { PromoBannerArtwork, AnnouncementRichBody } from '../ModeSelection.tsx';
import {
  filterHubAnnouncements,
  getAnnouncementCategoryCounts,
  HUB_NEWS_FILTER_ORDER,
  paginateItems,
  resolveSelectedAnnouncementId,
  resolveSlideDirection,
  type HubNewsFilterId,
  type SlideDirection,
} from './hubLogic.ts';

export interface HubNewsPageProps {
  announcements: readonly GameAnnouncement[];
  isAdmin: boolean;
  compactLandscape?: boolean;
  compactWidth?: boolean;
  pageSize?: number;
  onManageAnnouncement: (opts: AnnouncementManageOptions) => void;
  onEnterWorld: (worldName: string) => void;
  onOpenMobileArticle: (announcementId: string) => void;
  onOpenCreateStudio: () => void;
  onOpenEditStudio: (ann: GameAnnouncement) => void;
  onUiClick: () => void;
}

const FILTER_LABELS: Record<HubNewsFilterId, string> = {
  all: 'All',
  update: 'Updates',
  event: 'Events',
  promo: 'Promos',
  patch: 'Patches',
  alert: 'Notices',
};

const CATEGORY_SHORT: Record<AnnouncementCategory, string> = {
  promo: 'Promo',
  update: 'Update',
  event: 'Event',
  patch: 'Patch',
  alert: 'Notice',
};

export const HubNewsPage: React.FC<HubNewsPageProps> = ({
  announcements,
  isAdmin,
  compactLandscape = false,
  compactWidth = false,
  pageSize = 3,
  onManageAnnouncement,
  onEnterWorld,
  onOpenMobileArticle,
  onOpenCreateStudio,
  onOpenEditStudio,
  onUiClick,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<HubNewsFilterId>('all');
  const [slideDir, setSlideDir] = useState<SlideDirection>('right');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSlideDir, setPageSlideDir] = useState<SlideDirection>('right');
  const [activeDesktopId, setActiveDesktopId] = useState<string | null>(
    announcements[0]?.id ?? null
  );

  const counts = useMemo(() => getAnnouncementCategoryCounts(announcements), [announcements]);

  const filteredAnnouncements = useMemo(
    () => filterHubAnnouncements(announcements, categoryFilter),
    [announcements, categoryFilter]
  );

  const paginated = useMemo(
    () => paginateItems(filteredAnnouncements, currentPage, pageSize),
    [filteredAnnouncements, currentPage, pageSize]
  );

  useEffect(() => {
    if (paginated.page !== currentPage) {
      setCurrentPage(paginated.page);
    }
  }, [paginated.page, currentPage]);

  const resolvedDesktopId = useMemo(
    () => resolveSelectedAnnouncementId(filteredAnnouncements, activeDesktopId),
    [filteredAnnouncements, activeDesktopId]
  );

  useEffect(() => {
    if (resolvedDesktopId !== activeDesktopId) {
      setActiveDesktopId(resolvedDesktopId);
    }
  }, [resolvedDesktopId, activeDesktopId]);

  const selectedDesktopArticle = useMemo(
    () => filteredAnnouncements.find((a) => a.id === resolvedDesktopId) ?? null,
    [filteredAnnouncements, resolvedDesktopId]
  );

  const handleSelectCategory = (next: HubNewsFilterId) => {
    if (next === categoryFilter) return;
    onUiClick();
    setSlideDir(resolveSlideDirection(HUB_NEWS_FILTER_ORDER, categoryFilter, next));
    setCategoryFilter(next);
    setCurrentPage(1);
  };

  const handlePageStep = (delta: -1 | 1) => {
    const next = Math.max(1, Math.min(paginated.totalPages, paginated.page + delta));
    if (next === paginated.page) return;
    onUiClick();
    setPageSlideDir(delta > 0 ? 'right' : 'left');
    setCurrentPage(next);
  };

  const handleCardPress = (ann: GameAnnouncement) => {
    onUiClick();
    setActiveDesktopId(ann.id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onOpenMobileArticle(ann.id);
    }
  };

  return (
    <section
      data-testid="hub-news-feed"
      aria-label="News Feed"
      className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
        compactLandscape ? 'p-2 gap-2' : compactWidth ? 'p-2.5 gap-2' : 'p-3 sm:p-5 gap-3'
      }`}
    >
      {/* Top Header + Category Filter Strip */}
      <div
        className={`hub-stagger-1 hub-surface ${
          compactLandscape ? 'p-2 gap-1.5' : 'p-3 sm:p-3.5 gap-2'
        } flex flex-col shrink-0`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1
              className={`alteria-font-art ${
                compactLandscape ? 'text-sm sm:text-base' : 'text-base sm:text-xl'
              } text-[#ecf6ff] leading-tight truncate`}
            >
              News &amp; Updates
            </h1>
            {!compactLandscape && (
              <p className="text-[11px] sm:text-xs text-[#96b7d8] truncate">
                Server updates, live events, patch notes, and store spotlights
              </p>
            )}
          </div>

          {isAdmin && (
            <button
              type="button"
              data-testid="admin-new-announcement-btn"
              onClick={() => {
                onUiClick();
                onOpenCreateStudio();
              }}
              className={`hub-press-btn pixel-btn pixel-btn-gold ${
                compactLandscape ? 'min-h-[30px] !px-2.5 !py-1 !text-[10.5px]' : 'min-h-[38px] !px-3.5 !py-1.5 !text-xs'
              } flex items-center gap-1.5 whitespace-nowrap shrink-0`}
            >
              <Sparkles size={13} className="shrink-0" />
              <span>Announcement Studio</span>
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="News Categories"
          data-testid="hub-news-category-bar"
          className="flex flex-wrap items-center gap-1.5"
        >
          {HUB_NEWS_FILTER_ORDER.map((cat) => {
            const active = categoryFilter === cat;
            const count = counts[cat];
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`hub-news-filter-${cat}`}
                onClick={() => handleSelectCategory(cat)}
                className={`hub-press-btn ${
                  compactLandscape ? 'min-h-[30px] px-2 py-1 text-[10px]' : 'min-h-[34px] px-2.5 sm:px-3 py-1 text-[10.5px] sm:text-xs'
                } rounded-[8px] border font-pixel inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0ea5e9]/25 border-[#38bdf8] text-[#f0f9ff] shadow-[inset_0_1px_0_rgba(186,230,253,0.3)]'
                    : 'bg-[#061024]/85 border-[#36628f]/50 text-[#96b7d8] hover:text-[#ecf6ff] hover:border-[#5aa3dc]'
                }`}
              >
                <span>{FILTER_LABELS[cat]}</span>
                <span className="font-mono-num tabular-nums text-[10px] opacity-75">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Master-Detail Single-Frame Stage (Zero Page/Outer Scrolling) */}
      <div
        key={`${categoryFilter}-${slideDir}`}
        className={`flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4 overflow-hidden ${
          slideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'
        }`}
      >
        {filteredAnnouncements.length === 0 ? (
          <div className="lg:col-span-12 hub-surface p-6 text-center flex flex-col items-center justify-center gap-2.5">
            <Megaphone className="w-6 h-6 text-[#7ea4ca]" />
            <p className="font-pixel text-sm text-[#bae6fd]">
              No announcements in {FILTER_LABELS[categoryFilter]}.
            </p>
            {categoryFilter !== 'all' && (
              <button
                type="button"
                onClick={() => handleSelectCategory('all')}
                className="hub-press-btn alteria-utility-btn min-h-[38px] px-4 text-xs mt-1"
              >
                View All Announcements
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Left Feed List + Single-Frame Pagination */}
            <div className="lg:col-span-5 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
              <div
                key={`${categoryFilter}-p${paginated.page}-${pageSlideDir}`}
                data-testid="hub-announcements-list"
                className={`flex-1 min-h-0 overflow-hidden flex flex-col ${
                  compactLandscape ? 'gap-1.5' : 'gap-2'
                } ${pageSlideDir === 'right' ? 'hub-subview-right' : 'hub-subview-left'}`}
              >
                {paginated.pageItems.map((ann) => {
                  const isSelected = ann.id === resolvedDesktopId;
                  const dateLabel = new Date(ann.updatedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  });
                  const expiryLabel = ann.expiresAt ? formatAnnouncementExpiry(ann.expiresAt) : null;

                  return (
                    <button
                      key={ann.id}
                      type="button"
                      data-testid={`hub-announcement-banner-${ann.id}`}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => handleCardPress(ann)}
                      className={`hub-press-btn shrink-0 w-full text-left rounded-[11px] border ${
                        compactLandscape ? 'p-2 gap-1.5' : 'p-2.5 gap-1.5'
                      } flex flex-col cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#0c2146]/92 border-[#38bdf8] shadow-[inset_0_1px_0_rgba(186,230,253,0.28),0_0_16px_rgba(56,189,248,0.16)]'
                          : 'bg-[#071128]/90 border-[#36628f]/55 hover:border-[#5aa3dc]'
                      }`}
                    >
                      <PromoBannerArtwork
                        preset={ann.bannerPreset === 'none' ? 'cosmic_update' : ann.bannerPreset}
                        bannerImageUrl={ann.bannerImageUrl}
                        caption={ann.bannerCaption}
                        title={ann.title || 'Announcement'}
                        compact={true}
                      />
                      <div className="flex flex-col gap-0.5 px-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] text-[#96b7d8] flex-wrap">
                          <span className="font-semibold text-[#7dd3fc]">
                            {CATEGORY_SHORT[ann.category]}
                          </span>
                          <span aria-hidden="true" className="opacity-45">
                            ·
                          </span>
                          <span className="font-mono-num tabular-nums">{dateLabel}</span>
                          {ann.pinned && (
                            <>
                              <span aria-hidden="true" className="opacity-45">
                                ·
                              </span>
                              <span className="text-[#fde047] font-semibold">Pinned</span>
                            </>
                          )}
                          {expiryLabel && (
                            <>
                              <span aria-hidden="true" className="opacity-45">
                                ·
                              </span>
                              <span className="text-[#fbbf24]">{expiryLabel}</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="alteria-font-art text-xs sm:text-sm text-[#ecf6ff] leading-snug truncate">
                            {ann.title || 'Untitled Server Announcement'}
                          </span>
                          <span className="lg:hidden font-pixel text-[10px] text-[#7dd3fc] shrink-0">
                            Read →
                          </span>
                        </div>
                        {ann.subtitle && !compactLandscape && (
                          <p className="text-[11px] text-[#96b7d8] truncate">{ann.subtitle}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Feed Pagination Bar */}
              <div
                data-testid="hub-news-pagination"
                className={`shrink-0 hub-surface ${
                  compactLandscape ? 'px-2.5 py-1' : 'px-3 py-1.5'
                } flex items-center justify-between gap-2`}
              >
                <span className="text-[10.5px] font-mono-num tabular-nums text-[#96b7d8]">
                  {paginated.totalItems} posts
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="hub-news-prev-page"
                    disabled={!paginated.hasPrev}
                    onClick={() => handlePageStep(-1)}
                    className="hub-press-btn alteria-utility-btn !min-h-[28px] !px-2 !py-0.5 !text-[10.5px] disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="px-1.5 font-mono-num tabular-nums text-[10.5px] font-bold text-[#bae6fd]">
                    {paginated.page} / {paginated.totalPages}
                  </span>
                  <button
                    type="button"
                    data-testid="hub-news-next-page"
                    disabled={!paginated.hasNext}
                    onClick={() => handlePageStep(1)}
                    className="hub-press-btn alteria-utility-btn !min-h-[28px] !px-2 !py-0.5 !text-[10.5px] disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right Desktop Reader Stage (Single-Frame Spotlight Preview + Modal Full Reader) */}
            <div
              data-testid="hub-news-desktop-reader"
              className="hidden lg:flex lg:col-span-7 min-h-0 flex-col overflow-hidden hub-surface"
            >
              {selectedDesktopArticle ? (
                <div
                  key={selectedDesktopArticle.id}
                  className="hub-article-reveal relative flex-1 min-h-0 overflow-hidden p-4 flex flex-col justify-between gap-3"
                >
                  <span
                    aria-hidden="true"
                    className="hub-sheen-once absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#7dd3fc]/10 to-transparent"
                  />
                  <div className="min-h-0 flex-1 flex flex-col gap-2.5 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-pixel tracking-wider shrink-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[#67e8f9]">
                          {CATEGORY_SHORT[selectedDesktopArticle.category].toUpperCase()}
                        </span>
                        {selectedDesktopArticle.pinned && (
                          <span className="text-[#fde047]">· PINNED</span>
                        )}
                        <span className="text-[#94a3b8]">
                          · {selectedDesktopArticle.authorName} ·{' '}
                          {new Date(selectedDesktopArticle.updatedAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid={`admin-pin-announcement-${selectedDesktopArticle.id}`}
                            onClick={() => {
                              onUiClick();
                              onManageAnnouncement({
                                action: 'toggle_pin',
                                id: selectedDesktopArticle.id,
                              });
                            }}
                            className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px]"
                          >
                            {selectedDesktopArticle.pinned ? 'Unpin' : 'Pin'}
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-edit-announcement-${selectedDesktopArticle.id}`}
                            onClick={() => {
                              onUiClick();
                              onOpenEditStudio(selectedDesktopArticle);
                            }}
                            className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-delete-announcement-${selectedDesktopArticle.id}`}
                            onClick={() => {
                              onUiClick();
                              onManageAnnouncement({
                                action: 'delete',
                                id: selectedDesktopArticle.id,
                              });
                            }}
                            className="hub-press-btn alteria-utility-btn !px-2 !py-1 !text-[10px] !border-[#f87171]/60 !text-[#fecaca]"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>

                    <PromoBannerArtwork
                      preset={selectedDesktopArticle.bannerPreset}
                      bannerImageUrl={selectedDesktopArticle.bannerImageUrl}
                      caption={selectedDesktopArticle.bannerCaption}
                      title={selectedDesktopArticle.title || 'Announcement Preview'}
                    />

                    <div className="shrink-0">
                      <h3 className="alteria-font-art text-lg leading-snug text-[#ecf6ff] line-clamp-2">
                        {selectedDesktopArticle.title || 'Untitled Server Announcement'}
                      </h3>
                      {selectedDesktopArticle.subtitle && (
                        <p className="text-xs text-[#96b7d8] mt-0.5 line-clamp-2">
                          {selectedDesktopArticle.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="min-h-0 flex-1 overflow-hidden rounded-[9px] border border-[#36628f]/35 bg-[#050d20]/70 p-3">
                      <AnnouncementRichBody
                        body={selectedDesktopArticle.body}
                        accent={selectedDesktopArticle.accent}
                        compact={true}
                      />
                    </div>
                  </div>

                  <div className="shrink-0 pt-2 border-t border-[#36628f]/40 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="hub-news-read-full-btn"
                      onClick={() => {
                        onUiClick();
                        onOpenMobileArticle(selectedDesktopArticle.id);
                      }}
                      className="hub-press-btn alteria-utility-btn min-h-[36px] px-3.5 text-xs"
                    >
                      Read Full Article →
                    </button>

                    {selectedDesktopArticle.ctaLabel && (
                      <button
                        type="button"
                        onClick={() => {
                          onUiClick();
                          onEnterWorld(selectedDesktopArticle.ctaWorldName || 'NEXUS');
                        }}
                        className="hub-press-btn alteria-cta-btn min-h-[36px] px-4 py-1.5 text-xs whitespace-nowrap"
                      >
                        {selectedDesktopArticle.ctaLabel}
                      </button>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

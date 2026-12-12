import React, { useState } from 'react';
import {
  StudioComposeCompartment,
  StudioDesignCompartment,
  StudioDraftRecoveryBar,
  StudioFeedCompartment,
  StudioPreviewCompartment,
} from './StudioCompartments.tsx';
import type {
  AnnouncementPreviewDraft,
  AnnouncementStudioController,
} from './useAnnouncementStudio.ts';
import {
  BellRing,
  Database,
  FileEdit,
  LayoutList,
  Palette,
  Pin,
  Plus,
  Save,
  Send,
  X,
} from 'lucide-react';

type LandscapeTab = 'feed' | 'compose' | 'design';

export interface AnnouncementStudioLandscapeProps {
  studio: AnnouncementStudioController;
  activeTab?: LandscapeTab;
  onChangeTab?: (tab: LandscapeTab) => void;
  onClose: () => void;
  renderPreviewCard: (draft: AnnouncementPreviewDraft, testId?: string) => React.ReactNode;
}

export const AnnouncementStudioLandscape: React.FC<AnnouncementStudioLandscapeProps> = ({
  studio,
  activeTab: controlledTab,
  onChangeTab,
  onClose,
  renderPreviewCard,
}) => {
  const [internalTab, setInternalTab] = useState<LandscapeTab>('compose');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: LandscapeTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };

  const handlePublishClick = () => {
    const ok = studio.submitSave('published');
    if (!ok) setActiveTab('compose');
  };

  const handleDraftClick = () => {
    const ok = studio.submitSave('draft');
    if (!ok) setActiveTab('compose');
  };

  const railTabs: Array<{
    id: LandscapeTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'feed',
      label: 'Feed',
      icon: <LayoutList size={17} />,
      badge: studio.feedCounts.all,
    },
    {
      id: 'compose',
      label: 'Write',
      icon: <FileEdit size={17} />,
    },
    {
      id: 'design',
      label: 'Style',
      icon: <Palette size={17} />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 bg-[#020816]/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-3 lg:p-5 pointer-events-auto hud-backdrop-enter"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="admin-announcement-editor"
        data-studio-layout="landscape"
        data-overlay-mode="landscape-centered"
        role="dialog"
        aria-modal="true"
        aria-label="Announcement Studio"
        className="pixel-box hud-admin-frame w-full max-w-[min(1080px,96vw)] h-[min(92dvh,740px)] sm:h-[min(88dvh,740px)] text-[#e0f2fe] flex flex-col overflow-hidden hud-subview-enter"
      >
        {/* Slim Landscape Command Studio Header */}
        <header className="shrink-0 h-[40px] px-3 border-b border-[#38bdf8]/30 bg-gradient-to-r from-[#081533] via-[#0c1f48] to-[#081533] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="ui-pixel-heading text-xs text-[#fef3c7] shrink-0">
              Announcement Studio
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-pixel border shrink-0 ${
                studio.editingId
                  ? 'border-[#facc15]/60 bg-[#422006]/80 text-[#fef08a]'
                  : 'border-[#38bdf8]/50 bg-[#0c2e59] text-[#bae6fd]'
              }`}
            >
              {studio.editingId ? 'EDITING' : 'NEW POST'}
            </span>
            <span className="hidden sm:flex items-center gap-1 text-[10px] text-[#7dd3fc] truncate">
              <Database size={11} className="text-[#34d399] shrink-0" />
              <span className="truncate">
                {studio.studioHint ?? 'Server DB synced · Persistent across deploys'}
              </span>
            </span>
          </div>

          <button
            type="button"
            data-testid="studio-close-btn"
            onClick={onClose}
            aria-label="Close Announcement Studio"
            className="min-w-[34px] min-h-[32px] px-2 rounded-lg border border-[#f87171]/60 bg-[#4c0519]/80 text-[#fecdd3] flex items-center gap-1 text-[10px] font-pixel shrink-0 active:scale-95"
          >
            <X size={14} />
            <span>Close</span>
          </button>
        </header>

        {/* Autosave Recovery Bar */}
        <StudioDraftRecoveryBar studio={studio} />

        {/* 3-Zone Landscape Master-Detail Split Cockpit */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Compact Navigation Rail */}
          <nav
            aria-label="Announcement Studio rail"
            className="w-[68px] sm:w-[74px] shrink-0 border-r border-[#38bdf8]/25 bg-[#060f28] p-1.5 flex flex-col justify-between gap-1.5"
          >
            <div className="flex flex-col gap-1.5">
              {railTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`studio-landscape-tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[50px] sm:min-h-[54px] rounded-xl border flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                      active
                        ? 'border-[#38bdf8] bg-[#0e3664] text-[#f8fafc] shadow-[inset_0_0_10px_rgba(56,189,248,0.25)]'
                        : 'border-transparent bg-[#0a1738]/75 text-[#93c5fd]'
                    }`}
                  >
                    <div className="relative flex items-center justify-center">
                      {tab.icon}
                      {typeof tab.badge === 'number' && (
                        <span className="absolute -top-1.5 -right-3.5 min-w-[16px] h-[14px] px-1 rounded-full bg-[#facc15] text-[#1e1b4b] font-pixel text-[8px] flex items-center justify-center">
                          {tab.badge}
                        </span>
                      )}
                    </div>
                    <span className="font-pixel text-[9px]">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                studio.resetToNew();
                setActiveTab('compose');
              }}
              className="min-h-[42px] sm:min-h-[44px] rounded-xl border border-[#facc15]/55 bg-[#422006]/75 text-[#fef08a] flex flex-col items-center justify-center gap-0.5 active:scale-95"
            >
              <Plus size={15} />
              <span className="font-pixel text-[8px]">NEW</span>
            </button>
          </nav>

          {/* Center Active Tool Stage */}
          <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-[#050c22]">
            {activeTab === 'feed' && (
              <StudioFeedCompartment
                studio={studio}
                density="landscape"
                onSelectEdit={() => setActiveTab('compose')}
                onStartNew={() => setActiveTab('compose')}
              />
            )}
            {activeTab === 'compose' && (
              <StudioComposeCompartment studio={studio} density="landscape" />
            )}
            {activeTab === 'design' && (
              <StudioDesignCompartment studio={studio} density="landscape" />
            )}
          </main>

          {/* Right Persistent Live Preview + Quick Publish Column */}
          <aside className="w-[38%] sm:w-[40%] max-w-[360px] min-w-[215px] sm:min-w-[245px] shrink-0 border-l border-[#38bdf8]/25 bg-[#060e26] flex flex-col min-h-0">
            <div className="flex-1 min-h-0 overflow-hidden">
              <StudioPreviewCompartment
                draft={studio.previewDraft}
                broadcastToast={studio.broadcastToast}
                onToggleBroadcastToast={() => studio.setBroadcastToast(!studio.broadcastToast)}
                density="landscape"
                renderPreviewCard={renderPreviewCard}
              />
            </div>

            {/* Compact Quick-Toggle & Publish Footer */}
            <div className="shrink-0 border-t border-[#38bdf8]/25 bg-[#07122d] p-2 flex flex-col gap-1.5">
              {studio.formError && (
                <div className="text-[10px] font-pixel text-[#fda4af] bg-[#4c0519]/75 border border-[#f43f5e]/50 rounded px-2 py-1 truncate">
                  {studio.formError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => studio.setPinned(!studio.pinned)}
                  className={`min-h-[32px] px-2 rounded-lg border text-[10px] font-pixel flex items-center justify-center gap-1 ${
                    studio.pinned
                      ? 'border-[#facc15] bg-[#422006]/80 text-[#fef08a]'
                      : 'border-[#38bdf8]/30 bg-[#081739] text-[#93c5fd]'
                  }`}
                >
                  <Pin size={12} />
                  <span>{studio.pinned ? 'Pinned' : 'Pin Top'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => studio.setBroadcastToast(!studio.broadcastToast)}
                  className={`min-h-[32px] px-2 rounded-lg border text-[10px] font-pixel flex items-center justify-center gap-1 ${
                    studio.broadcastToast
                      ? 'border-[#38bdf8] bg-[#0e3664] text-[#f0f9ff]'
                      : 'border-[#38bdf8]/30 bg-[#081739] text-[#93c5fd]'
                  }`}
                >
                  <BellRing size={12} />
                  <span>{studio.broadcastToast ? 'Alert ON' : 'Alert OFF'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="studio-save-draft-btn"
                  onClick={handleDraftClick}
                  className="min-h-[36px] sm:min-h-[38px] px-2 rounded-lg border border-[#fbbf24]/60 bg-[#451a03]/80 text-[#fef3c7] font-pixel text-[10px] flex items-center justify-center gap-1 active:scale-95"
                >
                  <Save size={13} />
                  <span>Draft</span>
                </button>
                <button
                  type="button"
                  data-testid="studio-publish-btn"
                  onClick={handlePublishClick}
                  className="min-h-[36px] sm:min-h-[38px] px-2 rounded-lg border border-[#34d399] bg-gradient-to-b from-[#10b981] to-[#059669] text-[#022c22] font-pixel text-[10px] font-bold flex items-center justify-center gap-1 active:scale-95"
                >
                  <Send size={13} />
                  <span>{studio.editingId ? 'Update' : 'Publish'}</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

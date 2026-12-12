import React, { useState } from 'react';
import { useVirtualKeyboardState } from '../../../game/orientation.ts';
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
  Check,
  Database,
  Eye,
  FileEdit,
  LayoutList,
  Palette,
  RotateCcw,
  Save,
  Send,
  X,
} from 'lucide-react';

type PortraitTab = 'feed' | 'compose' | 'design' | 'preview';

export interface AnnouncementStudioPortraitProps {
  studio: AnnouncementStudioController;
  activeTab?: PortraitTab;
  onChangeTab?: (tab: PortraitTab) => void;
  onClose: () => void;
  renderPreviewCard: (draft: AnnouncementPreviewDraft, testId?: string) => React.ReactNode;
}

export const AnnouncementStudioPortrait: React.FC<AnnouncementStudioPortraitProps> = ({
  studio,
  activeTab: controlledTab,
  onChangeTab,
  onClose,
  renderPreviewCard,
}) => {
  const [internalTab, setInternalTab] = useState<PortraitTab>('compose');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: PortraitTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  const [returnTab, setReturnTab] = useState<Exclude<PortraitTab, 'preview'>>('compose');
  const keyboardState = useVirtualKeyboardState(true);
  const isTypingMode =
    activeTab !== 'preview' && (keyboardState.editableFocused || keyboardState.keyboardOpen);

  const openQuickPreview = () => {
    if (activeTab === 'preview') {
      setActiveTab(returnTab);
    } else {
      setReturnTab(activeTab);
      setActiveTab('preview');
    }
  };

  const dismissKeyboard = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handlePublishClick = () => {
    const ok = studio.submitSave('published');
    if (!ok) setActiveTab('compose');
  };

  const handleDraftClick = () => {
    const ok = studio.submitSave('draft');
    if (!ok) setActiveTab('compose');
  };

  const tabs: Array<{
    id: PortraitTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'feed',
      label: 'Feed',
      icon: <LayoutList size={18} />,
      badge: studio.feedCounts.all,
    },
    {
      id: 'compose',
      label: 'Compose',
      icon: <FileEdit size={18} />,
    },
    {
      id: 'design',
      label: 'Design',
      icon: <Palette size={18} />,
    },
    {
      id: 'preview',
      label: 'Preview',
      icon: <Eye size={18} />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 bg-[#020816]/58 backdrop-blur-[2px] flex flex-col justify-end items-center px-1.5 pt-[calc(0.75rem+var(--alteria-vvtop,0px))] pb-[calc(0.375rem+var(--alteria-kb-inset,0px))] pointer-events-auto overscroll-none hud-backdrop-enter"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="admin-announcement-editor"
        data-studio-layout="portrait"
        data-overlay-mode="portrait-sheet"
        data-keyboard-typing={isTypingMode ? 'true' : 'false'}
        role="dialog"
        aria-modal="true"
        aria-label="Announcement Studio"
        className={`pixel-box hud-admin-frame w-full max-w-[560px] ${
          isTypingMode ? 'h-full max-h-full' : 'h-[min(88dvh,780px)] max-h-full'
        } rounded-t-[14px] text-[#e0f2fe] flex flex-col overflow-hidden hud-subview-enter [contain:layout_paint]`}
      >
        {/* Top Overlay Grab Handle (hidden while typing to preserve composer room) */}
        {!isTypingMode && (
          <div
            className="shrink-0 flex justify-center pt-1.5 pb-1 bg-[#081533]"
            aria-hidden="true"
          >
            <div className="w-10 h-1 rounded-full bg-[#38bdf8]/40" />
          </div>
        )}

        {/* Slim Mobile Portrait Header */}
        <header className="shrink-0 h-[50px] px-3 border-b border-[#38bdf8]/30 bg-gradient-to-r from-[#081533] via-[#0c1f48] to-[#081533] flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1 flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="ui-pixel-heading text-xs text-[#fef3c7] truncate">
                Announcement Studio
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-pixel border shrink-0 ${
                  studio.editingId
                    ? 'border-[#facc15]/60 bg-[#422006]/80 text-[#fef08a]'
                    : 'border-[#38bdf8]/50 bg-[#0c2e59] text-[#bae6fd]'
                }`}
              >
                {studio.editingId ? 'EDIT' : 'NEW'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#7dd3fc] truncate">
              <Database size={10} className="text-[#34d399] shrink-0" />
              <span className="truncate">
                {studio.studioHint ?? 'Server DB synced · Protected across deploys'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isTypingMode && (
              <button
                type="button"
                data-testid="studio-keyboard-done-btn"
                onClick={dismissKeyboard}
                aria-label="Done typing"
                className="min-h-[38px] px-2.5 rounded-lg border border-[#34d399]/60 bg-[#064e3b]/80 text-[#d1fae5] font-pixel text-[10px] flex items-center gap-1 whitespace-nowrap active:scale-95"
              >
                <Check size={13} />
                <span>Done</span>
              </button>
            )}
            <button
              type="button"
              data-testid="studio-quick-preview-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={openQuickPreview}
              aria-label={activeTab === 'preview' ? 'Back to Edit' : 'Open Live Preview'}
              className={`min-h-[38px] px-2.5 rounded-lg border font-pixel text-[10px] flex items-center gap-1 whitespace-nowrap active:scale-95 ${
                activeTab === 'preview'
                  ? 'border-[#38bdf8] bg-[#0e3664] text-[#f8fafc]'
                  : 'border-[#38bdf8]/45 bg-[#0b1f47] text-[#bae6fd]'
              }`}
            >
              {activeTab === 'preview' ? <FileEdit size={13} /> : <Eye size={13} />}
              <span>{activeTab === 'preview' ? 'Edit' : 'Preview'}</span>
            </button>
            {studio.editingId && !isTypingMode && (
              <button
                type="button"
                onClick={studio.resetToNew}
                title="Reset to new post"
                aria-label="Start new announcement"
                className="min-w-[38px] min-h-[38px] rounded-lg border border-[#38bdf8]/40 bg-[#0b1f47] text-[#bae6fd] flex items-center justify-center active:scale-95"
              >
                <RotateCcw size={15} />
              </button>
            )}
            <button
              type="button"
              data-testid="studio-close-btn"
              onClick={onClose}
              aria-label="Close Announcement Studio"
              className="min-w-[40px] min-h-[40px] rounded-lg border border-[#f87171]/60 bg-[#4c0519]/80 text-[#fecdd3] flex items-center justify-center active:scale-95"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Autosave Draft Recovery Bar */}
        <StudioDraftRecoveryBar studio={studio} />

        {/* Active Compartment Stage */}
        <main
          className="flex-1 min-h-0 overflow-hidden bg-[#050c22]"
          data-testid={activeTab === 'preview' ? 'studio-portrait-preview' : undefined}
        >
          {activeTab === 'feed' && (
            <StudioFeedCompartment
              studio={studio}
              density="portrait"
              onSelectEdit={() => setActiveTab('compose')}
              onStartNew={() => setActiveTab('compose')}
            />
          )}
          {activeTab === 'compose' && (
            <StudioComposeCompartment
              studio={studio}
              density="portrait"
              isKeyboardOpen={isTypingMode}
              onOpenFullPreview={() => {
                setReturnTab('compose');
                setActiveTab('preview');
              }}
            />
          )}
          {activeTab === 'design' && (
            <StudioDesignCompartment studio={studio} density="portrait" />
          )}
          {activeTab === 'preview' && (
            <StudioPreviewCompartment
              draft={studio.previewDraft}
              broadcastToast={studio.broadcastToast}
              onToggleBroadcastToast={() => studio.setBroadcastToast(!studio.broadcastToast)}
              density="portrait"
              renderPreviewCard={renderPreviewCard}
            />
          )}
        </main>

        {/* Contextual Action Bar (Compose / Design / Preview) */}
        {activeTab !== 'feed' && (
          <div className="shrink-0 border-t border-[#38bdf8]/25 bg-[#07122d] px-3 py-1.5 flex flex-col gap-1.5">
            {studio.formError && (
              <div className="text-[11px] font-pixel text-[#fda4af] bg-[#4c0519]/75 border border-[#f43f5e]/50 rounded-md px-2.5 py-1">
                {studio.formError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="studio-save-draft-btn"
                onClick={handleDraftClick}
                className="min-h-[40px] px-3 rounded-lg border-2 border-[#fbbf24]/60 bg-[#451a03]/75 text-[#fef3c7] font-pixel text-[11px] flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Save size={14} />
                <span>Save Draft</span>
              </button>
              <button
                type="button"
                data-testid="studio-publish-btn"
                onClick={handlePublishClick}
                className="min-h-[40px] px-3 rounded-lg border-2 border-[#34d399] bg-gradient-to-b from-[#10b981] to-[#059669] text-[#022c22] font-pixel text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(16,185,129,0.35)] active:scale-95"
              >
                <Send size={14} />
                <span>{studio.editingId ? 'Update Live' : 'Publish Live'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Portrait Bottom 4-Tab Thumb Navigation Dock (auto-hidden while soft keyboard is active) */}
        {!isTypingMode && (
          <nav
            data-testid="studio-portrait-nav"
            aria-label="Announcement Studio compartments"
            className="shrink-0 border-t-2 border-[#38bdf8]/35 bg-[#060f28] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-1.5"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`studio-portrait-tab-${tab.id}`}
                  onClick={() => {
                    if (tab.id !== 'preview') setReturnTab(tab.id);
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-[48px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                    active
                      ? 'border-[#38bdf8] bg-[#0e3664] text-[#f8fafc] shadow-[inset_0_0_12px_rgba(56,189,248,0.25)]'
                      : 'border-transparent bg-[#091636]/75 text-[#93c5fd]'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    {tab.icon}
                    {typeof tab.badge === 'number' && (
                      <span className="absolute -top-1.5 -right-3.5 min-w-[16px] h-[15px] px-1 rounded-full bg-[#facc15] text-[#1e1b4b] font-pixel text-[8px] flex items-center justify-center">
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <span className="font-pixel text-[9px] tracking-wide">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
};

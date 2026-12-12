import React, { useEffect, useRef, useState } from 'react';
import type {
  AnnouncementManageOptions,
  GameAnnouncement,
} from '../game/announcements.ts';
import type { DeviceOrientation } from '../game/orientation.ts';
import {
  useAnnouncementStudio,
  type AnnouncementPreviewDraft,
} from './admin/announcementStudio/useAnnouncementStudio.ts';
import { AnnouncementStudioPortrait } from './admin/announcementStudio/AnnouncementStudioPortrait.tsx';
import { AnnouncementStudioLandscape } from './admin/announcementStudio/AnnouncementStudioLandscape.tsx';
import {
  ensureGlobalOverlayEscapeListener,
  globalOverlayStack,
} from './admin/overlayStack.ts';

export type { AnnouncementPreviewDraft };

export type AnnouncementStudioTab = 'feed' | 'compose' | 'design' | 'preview';

export interface AnnouncementStudioModalProps {
  orientation: DeviceOrientation;
  playerName: string;
  announcements: GameAnnouncement[];
  initialEditAnnouncement: GameAnnouncement | null;
  onManageAnnouncement: (opts: AnnouncementManageOptions) => void;
  onEnterWorld?: (worldName: string) => void;
  onClose: () => void;
  renderPreviewCard: (draft: AnnouncementPreviewDraft, testId?: string) => React.ReactNode;
}

const AnnouncementStudioModal: React.FC<AnnouncementStudioModalProps> = ({
  orientation,
  playerName,
  announcements,
  initialEditAnnouncement,
  onManageAnnouncement,
  onClose,
  renderPreviewCard,
}) => {
  const studio = useAnnouncementStudio({
    playerName,
    announcements,
    initialEditAnnouncement,
    onManageAnnouncement,
  });

  const [activeTab, setActiveTab] = useState<AnnouncementStudioTab>('compose');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocus =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    ensureGlobalOverlayEscapeListener();
    const unregister = globalOverlayStack.register('hub-announcement-studio', () =>
      onCloseRef.current()
    );

    return () => {
      unregister();
      if (prevFocus && prevFocus.isConnected) {
        try {
          prevFocus.focus();
        } catch {
          // Ignore focus restore errors if element is no longer focusable.
        }
      }
    };
  }, []);

  if (orientation === 'landscape') {
    const landscapeTab = activeTab === 'preview' ? 'compose' : activeTab;
    return (
      <AnnouncementStudioLandscape
        studio={studio}
        activeTab={landscapeTab}
        onChangeTab={(tab) => setActiveTab(tab)}
        onClose={onClose}
        renderPreviewCard={renderPreviewCard}
      />
    );
  }

  return (
    <AnnouncementStudioPortrait
      studio={studio}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      onClose={onClose}
      renderPreviewCard={renderPreviewCard}
    />
  );
};

export default AnnouncementStudioModal;

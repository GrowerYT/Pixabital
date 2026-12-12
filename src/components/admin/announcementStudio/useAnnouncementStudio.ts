import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeExpiresAtFromPreset,
  getAnnouncementStatus,
  inferExpiryPreset,
  type AnnouncementBannerPreset,
  type AnnouncementCategory,
  type AnnouncementExpiryPreset,
  type AnnouncementManageOptions,
  type AnnouncementStatus,
  type AnnouncementThemeAccent,
  type GameAnnouncement,
} from '../../../game/announcements.ts';
import {
  applyBodyFormatAction,
  clearLocalStudioDraft,
  createEditorHistory,
  filterStudioFeed,
  loadLocalStudioDraft,
  pushEditorHistory,
  redoEditorHistory,
  saveLocalStudioDraft,
  undoEditorHistory,
  type BodyFormatAction,
  type LocalStudioDraftSnapshot,
  type StudioFeedStatusFilter,
  type StudioStarterTemplate,
} from '../announcementStudioTools.ts';

export interface AnnouncementPreviewDraft {
  id: string;
  title: string;
  subtitle?: string;
  category: AnnouncementCategory;
  status: AnnouncementStatus;
  accent: AnnouncementThemeAccent;
  pinned: boolean;
  expiresAt?: number | null;
  bannerPreset: AnnouncementBannerPreset;
  bannerImageUrl?: string;
  bannerCaption?: string;
  body: string;
  ctaLabel?: string;
  ctaWorldName?: string;
  authorName: string;
  updatedAt: number;
}

export interface UseAnnouncementStudioArgs {
  playerName: string;
  announcements: GameAnnouncement[];
  initialEditAnnouncement: GameAnnouncement | null;
  onManageAnnouncement: (opts: AnnouncementManageOptions) => void;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxWidth = 960;
        const maxHeight = 420;
        let width = img.naturalWidth || 640;
        let height = img.naturalHeight || 240;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let compressed = canvas.toDataURL('image/webp', 0.8);
        if (!compressed.startsWith('data:image/webp') || compressed.length > 260_000) {
          compressed = canvas.toDataURL('image/jpeg', 0.78);
        }
        resolve(compressed);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function useAnnouncementStudio({
  playerName,
  announcements,
  initialEditAnnouncement,
  onManageAnnouncement,
}: UseAnnouncementStudioArgs) {
  const [editingId, setEditingId] = useState<string | null>(initialEditAnnouncement?.id ?? null);
  const [title, setTitle] = useState(initialEditAnnouncement?.title ?? '');
  const [subtitle, setSubtitle] = useState(initialEditAnnouncement?.subtitle ?? '');
  const [category, setCategory] = useState<AnnouncementCategory>(
    initialEditAnnouncement?.category ?? 'promo'
  );
  const [status, setStatus] = useState<AnnouncementStatus>(
    initialEditAnnouncement ? getAnnouncementStatus(initialEditAnnouncement) : 'published'
  );
  const [accent, setAccent] = useState<AnnouncementThemeAccent>(
    initialEditAnnouncement?.accent ?? 'cyan'
  );
  const [pinned, setPinned] = useState<boolean>(initialEditAnnouncement?.pinned ?? false);
  const [frontPageFeatured, setFrontPageFeatured] = useState<boolean>(
    Boolean(initialEditAnnouncement?.frontPageFeatured)
  );
  const [expiryPreset, setExpiryPreset] = useState<AnnouncementExpiryPreset>(
    inferExpiryPreset(initialEditAnnouncement?.expiresAt ?? null)
  );
  const [broadcastToast, setBroadcastToast] = useState<boolean>(false);
  const [bannerPreset, setBannerPreset] = useState<AnnouncementBannerPreset>(
    initialEditAnnouncement?.bannerPreset ?? 'cosmic_update'
  );
  const [bannerImageUrl, setBannerImageUrl] = useState(
    initialEditAnnouncement?.bannerImageUrl ?? ''
  );
  const [bannerCaption, setBannerCaption] = useState(
    initialEditAnnouncement?.bannerCaption ?? ''
  );
  const [bodyHistory, setBodyHistory] = useState(() =>
    createEditorHistory(initialEditAnnouncement?.body ?? '')
  );
  const [ctaLabel, setCtaLabel] = useState(initialEditAnnouncement?.ctaLabel ?? '');
  const [ctaWorldName, setCtaWorldName] = useState(initialEditAnnouncement?.ctaWorldName ?? '');

  const [feedFilter, setFeedFilter] = useState<StudioFeedStatusFilter>('all');
  const [feedSearch, setFeedSearch] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [studioHint, setStudioHint] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [recoverableDraft, setRecoverableDraft] = useState<LocalStudioDraftSnapshot | null>(() => {
    if (initialEditAnnouncement) return null;
    const saved = loadLocalStudioDraft();
    return saved && (saved.title.trim() || saved.body.trim()) ? saved : null;
  });

  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const body = bodyHistory.present;
  const canUndo = bodyHistory.past.length > 0;
  const canRedo = bodyHistory.future.length > 0;

  const flashHint = useCallback((msg: string) => {
    setStudioHint(msg);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setStudioHint((cur) => (cur === msg ? null : cur));
      hintTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  const setBody = useCallback((nextBody: string) => {
    setBodyHistory((prev) => pushEditorHistory(prev, nextBody));
  }, []);

  const undoBody = useCallback(() => {
    setBodyHistory((prev) => undoEditorHistory(prev));
  }, []);

  const redoBody = useCallback(() => {
    setBodyHistory((prev) => redoEditorHistory(prev));
  }, []);

  // Auto-save working draft locally to protect against accidental taps/orientation flips
  useEffect(() => {
    if (!title.trim() && !body.trim()) return;
    const timer = window.setTimeout(() => {
      saveLocalStudioDraft({
        editingId,
        title,
        subtitle,
        category,
        status,
        accent,
        pinned,
        frontPageFeatured,
        expiryPreset,
        broadcastToast,
        bannerPreset,
        bannerImageUrl,
        bannerCaption,
        body,
        ctaLabel,
        ctaWorldName,
        savedAt: Date.now(),
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    editingId,
    title,
    subtitle,
    category,
    status,
    accent,
    pinned,
    frontPageFeatured,
    expiryPreset,
    broadcastToast,
    bannerPreset,
    bannerImageUrl,
    bannerCaption,
    body,
    ctaLabel,
    ctaWorldName,
  ]);

  const restoreRecoveredDraft = useCallback(() => {
    if (!recoverableDraft) return;
    setEditingId(recoverableDraft.editingId);
    setTitle(recoverableDraft.title);
    setSubtitle(recoverableDraft.subtitle);
    setCategory(recoverableDraft.category);
    setStatus(recoverableDraft.status);
    setAccent(recoverableDraft.accent);
    setPinned(recoverableDraft.pinned);
    setFrontPageFeatured(Boolean(recoverableDraft.frontPageFeatured));
    setExpiryPreset(recoverableDraft.expiryPreset);
    setBroadcastToast(recoverableDraft.broadcastToast);
    setBannerPreset(recoverableDraft.bannerPreset);
    setBannerImageUrl(recoverableDraft.bannerImageUrl);
    setBannerCaption(recoverableDraft.bannerCaption);
    setBodyHistory(createEditorHistory(recoverableDraft.body));
    setCtaLabel(recoverableDraft.ctaLabel);
    setCtaWorldName(recoverableDraft.ctaWorldName);
    setRecoverableDraft(null);
    setFormError(null);
    flashHint('Restored autosaved draft.');
  }, [flashHint, recoverableDraft]);

  const discardRecoveredDraft = useCallback(() => {
    clearLocalStudioDraft();
    setRecoverableDraft(null);
  }, []);

  const resetToNew = useCallback(() => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setCategory('promo');
    setStatus('published');
    setAccent('cyan');
    setPinned(false);
    setFrontPageFeatured(false);
    setExpiryPreset('permanent');
    setBroadcastToast(false);
    setBannerPreset('cosmic_update');
    setBannerImageUrl('');
    setBannerCaption('');
    setBodyHistory(createEditorHistory(''));
    setCtaLabel('');
    setCtaWorldName('');
    setFormError(null);
    setPendingDeleteId(null);
    clearLocalStudioDraft();
    setRecoverableDraft(null);
    flashHint('Started blank post.');
  }, [flashHint]);

  const loadForEdit = useCallback(
    (ann: GameAnnouncement) => {
      setEditingId(ann.id);
      setTitle(ann.title);
      setSubtitle(ann.subtitle ?? '');
      setCategory(ann.category);
      setStatus(getAnnouncementStatus(ann));
      setAccent(ann.accent);
      setPinned(ann.pinned);
      setFrontPageFeatured(Boolean(ann.frontPageFeatured));
      setExpiryPreset(inferExpiryPreset(ann.expiresAt ?? null));
      setBroadcastToast(false);
      setBannerPreset(ann.bannerPreset);
      setBannerImageUrl(ann.bannerImageUrl ?? '');
      setBannerCaption(ann.bannerCaption ?? '');
      setBodyHistory(createEditorHistory(ann.body));
      setCtaLabel(ann.ctaLabel ?? '');
      setCtaWorldName(ann.ctaWorldName ?? '');
      setFormError(null);
      setPendingDeleteId(null);
      setRecoverableDraft(null);
      flashHint(`Editing "${ann.title.slice(0, 26)}"`);
    },
    [flashHint]
  );

  const duplicatePost = useCallback(
    (ann: GameAnnouncement) => {
      setEditingId(null);
      setTitle(`${ann.title} (COPY)`.slice(0, 80));
      setSubtitle(ann.subtitle ?? '');
      setCategory(ann.category);
      setStatus('draft');
      setAccent(ann.accent);
      setPinned(false);
      setFrontPageFeatured(false);
      setExpiryPreset(inferExpiryPreset(ann.expiresAt ?? null));
      setBroadcastToast(false);
      setBannerPreset(ann.bannerPreset);
      setBannerImageUrl(ann.bannerImageUrl ?? '');
      setBannerCaption(ann.bannerCaption ?? '');
      setBodyHistory(createEditorHistory(ann.body));
      setCtaLabel(ann.ctaLabel ?? '');
      setCtaWorldName(ann.ctaWorldName ?? '');
      setFormError(null);
      setPendingDeleteId(null);
      flashHint('Cloned into new Draft.');
    },
    [flashHint]
  );

  const applyTemplate = useCallback(
    (tpl: StudioStarterTemplate) => {
      setTitle(tpl.title);
      setSubtitle(tpl.subtitle);
      setCategory(tpl.category);
      setAccent(tpl.accent);
      setBannerPreset(tpl.bannerPreset);
      setBannerCaption(tpl.bannerCaption);
      setBodyHistory((prev) => pushEditorHistory(prev, tpl.body));
      setCtaLabel(tpl.ctaLabel);
      setCtaWorldName(tpl.ctaWorldName);
      setExpiryPreset(tpl.expiryPreset);
      setFormError(null);
      flashHint(`Applied "${tpl.label}" template.`);
    },
    [flashHint]
  );

  const applyFormat = useCallback(
    (action: BodyFormatAction) => {
      const el = bodyTextareaRef.current;
      const start = el ? el.selectionStart : body.length;
      const end = el ? el.selectionEnd : body.length;
      const result = applyBodyFormatAction(body, start, end, action);
      setBodyHistory((prev) => pushEditorHistory(prev, result.nextText));
      window.requestAnimationFrame(() => {
        const target = bodyTextareaRef.current;
        if (!target) return;
        target.focus();
        target.setSelectionRange(result.nextSelectionStart, result.nextSelectionEnd);
      });
    },
    [body]
  );

  const handleUploadBannerFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setUploadingImage(true);
      try {
        const dataUrl = await compressImageToDataUrl(file);
        setBannerImageUrl(dataUrl);
        setBannerPreset('custom_url');
        flashHint('Banner image uploaded & compressed.');
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Unable to process image.');
      } finally {
        setUploadingImage(false);
      }
    },
    [flashHint]
  );

  const submitSave = useCallback(
    (overrideStatus?: AnnouncementStatus): boolean => {
      const cleanTitle = title.trim();
      const cleanBody = body.trim();
      if (!cleanTitle) {
        setFormError('Add a Headline before saving.');
        return false;
      }
      if (!cleanBody) {
        setFormError('Add Announcement Body text before saving.');
        return false;
      }

      const finalStatus = overrideStatus ?? status;
      const expiresAt = computeExpiresAtFromPreset(expiryPreset);
      const shouldBroadcast = finalStatus === 'published' && broadcastToast;

      onManageAnnouncement({
        action: editingId ? 'update' : 'create',
        id: editingId ?? undefined,
        broadcastToast: shouldBroadcast,
        announcement: {
          id: editingId ?? undefined,
          title: cleanTitle,
          subtitle: subtitle.trim() || undefined,
          category,
          status: finalStatus,
          accent,
          pinned,
          frontPageFeatured: finalStatus === 'published' ? frontPageFeatured : false,
          expiresAt,
          bannerPreset,
          bannerImageUrl: bannerImageUrl.trim() || undefined,
          bannerCaption: bannerCaption.trim() || undefined,
          body: cleanBody,
          ctaLabel: ctaLabel.trim() || undefined,
          ctaWorldName: ctaWorldName.trim().toUpperCase() || undefined,
          broadcastToast: shouldBroadcast,
        },
      });

      setStatus(finalStatus);
      if (finalStatus === 'draft') setFrontPageFeatured(false);
      setFormError(null);
      clearLocalStudioDraft();
      setRecoverableDraft(null);
      if (editingId) {
        flashHint(finalStatus === 'draft' ? 'Saved changes as Draft.' : 'Updated live post!');
      } else {
        flashHint(finalStatus === 'draft' ? 'Saved new Draft to DB.' : 'Published to News Feed!');
        resetToNew();
      }
      return true;
    },
    [
      accent,
      bannerCaption,
      bannerImageUrl,
      bannerPreset,
      body,
      broadcastToast,
      category,
      ctaLabel,
      ctaWorldName,
      editingId,
      expiryPreset,
      flashHint,
      frontPageFeatured,
      onManageAnnouncement,
      pinned,
      resetToNew,
      status,
      subtitle,
      title,
    ]
  );

  const togglePin = useCallback(
    (id: string) => {
      onManageAnnouncement({ action: 'toggle_pin', id });
    },
    [onManageAnnouncement]
  );

  const setAsFrontPage = useCallback(
    (id: string) => {
      onManageAnnouncement({ action: 'set_front_page', id });
      flashHint('Updated Play & Explore Front-Page Banner.');
    },
    [flashHint, onManageAnnouncement]
  );

  const reorderPost = useCallback(
    (id: string, direction: 'up' | 'down') => {
      onManageAnnouncement({ action: 'reorder', id, direction });
    },
    [onManageAnnouncement]
  );

  const toggleStatus = useCallback(
    (ann: GameAnnouncement) => {
      const nextStatus: AnnouncementStatus =
        getAnnouncementStatus(ann) === 'draft' ? 'published' : 'draft';
      onManageAnnouncement({
        action: 'set_status',
        id: ann.id,
        status: nextStatus,
      });
    },
    [onManageAnnouncement]
  );

  const confirmDelete = useCallback(
    (id: string) => {
      onManageAnnouncement({ action: 'delete', id });
      if (editingId === id) {
        resetToNew();
      }
      setPendingDeleteId(null);
    },
    [editingId, onManageAnnouncement, resetToNew]
  );

  const filteredFeed = useMemo(
    () => filterStudioFeed(announcements, { statusFilter: feedFilter, query: feedSearch }),
    [announcements, feedFilter, feedSearch]
  );

  const feedCounts = useMemo(() => {
    const now = Date.now();
    let live = 0;
    let draft = 0;
    let pinnedCount = 0;
    let expired = 0;
    for (const a of announcements) {
      const st = getAnnouncementStatus(a);
      const isExp = typeof a.expiresAt === 'number' && a.expiresAt <= now;
      if (st === 'draft') draft += 1;
      else if (isExp) expired += 1;
      else live += 1;
      if (a.pinned) pinnedCount += 1;
    }
    return { all: announcements.length, live, draft, pinned: pinnedCount, expired };
  }, [announcements]);

  const previewDraft: AnnouncementPreviewDraft = useMemo(
    () => ({
      id: editingId ?? 'draft_preview',
      title: title.trim() || 'UNTITLED SERVER ANNOUNCEMENT',
      subtitle: subtitle.trim() || undefined,
      category,
      status,
      accent,
      pinned,
      expiresAt: computeExpiresAtFromPreset(expiryPreset),
      bannerPreset,
      bannerImageUrl: bannerImageUrl.trim() || undefined,
      bannerCaption: bannerCaption.trim() || undefined,
      body:
        body.trim() ||
        '## Preview Your Announcement\nUse the **Compose** tools to style [gold]highlights[/gold], [cyan]patch notes[/cyan], and callouts.',
      ctaLabel: ctaLabel.trim() || undefined,
      ctaWorldName: ctaWorldName.trim().toUpperCase() || undefined,
      authorName: playerName || 'Admin',
      updatedAt: Date.now(),
    }),
    [
      accent,
      bannerCaption,
      bannerImageUrl,
      bannerPreset,
      body,
      category,
      ctaLabel,
      ctaWorldName,
      editingId,
      expiryPreset,
      pinned,
      playerName,
      status,
      subtitle,
      title,
    ]
  );

  return {
    editingId,
    title,
    setTitle,
    subtitle,
    setSubtitle,
    category,
    setCategory,
    status,
    setStatus,
    accent,
    setAccent,
    pinned,
    setPinned,
    frontPageFeatured,
    setFrontPageFeatured,
    expiryPreset,
    setExpiryPreset,
    broadcastToast,
    setBroadcastToast,
    bannerPreset,
    setBannerPreset,
    bannerImageUrl,
    setBannerImageUrl,
    bannerCaption,
    setBannerCaption,
    body,
    setBody,
    canUndo,
    canRedo,
    undoBody,
    redoBody,
    ctaLabel,
    setCtaLabel,
    ctaWorldName,
    setCtaWorldName,
    bodyTextareaRef,
    feedFilter,
    setFeedFilter,
    feedSearch,
    setFeedSearch,
    filteredFeed,
    feedCounts,
    pendingDeleteId,
    setPendingDeleteId,
    formError,
    setFormError,
    studioHint,
    uploadingImage,
    recoverableDraft,
    restoreRecoveredDraft,
    discardRecoveredDraft,
    previewDraft,
    resetToNew,
    loadForEdit,
    duplicatePost,
    applyTemplate,
    applyFormat,
    handleUploadBannerFile,
    submitSave,
    togglePin,
    setAsFrontPage,
    reorderPost,
    toggleStatus,
    confirmDelete,
  };
}

export type AnnouncementStudioController = ReturnType<typeof useAnnouncementStudio>;

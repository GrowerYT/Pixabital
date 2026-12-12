import React, { useEffect, useState } from 'react';
import { BookOpen, Edit3, Send, Trash2 } from 'lucide-react';
import {
  GUESTBOOK_MAX_ENTRIES,
  GUESTBOOK_MAX_MESSAGE_LEN,
  GUESTBOOK_MAX_TITLE_LEN,
} from '../../game/constants.ts';
import type { GuestbookRecord } from '../../game/worldGen.ts';

interface GuestbookModalProps {
  guestbook: GuestbookRecord;
  worldOwnerId: string | null;
  playerId: string;
  isAdminBypass?: boolean;
  onPost: (message: string) => void;
  onEditTitle: (title: string) => void;
  onDeleteEntry: (entryId: string) => void;
  onWipe: () => void;
}

export const GuestbookModal: React.FC<GuestbookModalProps> = ({
  guestbook,
  worldOwnerId,
  playerId,
  isAdminBypass = false,
  onPost,
  onEditTitle,
  onDeleteEntry,
  onWipe,
}) => {
  const [messageDraft, setMessageDraft] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(guestbook.title || 'Guestbook');
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    setTitleDraft(guestbook.title || 'Guestbook');
    setConfirmWipe(false);
  }, [guestbook.x, guestbook.y, guestbook.title]);

  const isOwner =
    guestbook.ownerId === playerId ||
    (Boolean(worldOwnerId) && worldOwnerId === playerId) ||
    isAdminBypass;
  const entries = guestbook.entries ?? [];

  return (
    <div
      data-testid="guestbook-panel"
      className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
    >
      {/* Header & Owner Title Edit */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <BookOpen className="w-3.5 h-3.5 text-[#fbbf24] shrink-0" />
          <span className="font-pixel text-[10px] text-[#fde68a] truncate">
            {guestbook.title || 'Guestbook'}
          </span>
        </div>
        <span className="px-1.5 py-0.5 rounded-[4px] bg-[#0a2744] border border-[#38bdf8]/45 text-[9px] font-mono-num font-bold text-[#7dd3fc] shrink-0">
          {entries.length}/{GUESTBOOK_MAX_ENTRIES}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] text-[#96b7d8]">
        <span>
          Host: <strong className="text-[#ecf6ff]">{guestbook.ownerName}</strong>
        </span>
        {isOwner && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="guestbook-edit-title-toggle"
              onClick={() => {
                setTitleDraft(guestbook.title || 'Guestbook');
                setEditingTitle((v) => !v);
              }}
              className="px-1.5 py-0.5 rounded-[4px] border border-[#38bdf8]/55 bg-[#09203a] text-[10px] font-bold text-[#7dd3fc] hover:border-[#38bdf8] cursor-pointer flex items-center gap-1"
            >
              <Edit3 className="w-3 h-3" />
              <span>Title</span>
            </button>
            {entries.length > 0 && (
              <button
                type="button"
                data-testid="guestbook-wipe-btn"
                onClick={() => {
                  if (!confirmWipe) {
                    setConfirmWipe(true);
                    return;
                  }
                  setConfirmWipe(false);
                  onWipe();
                }}
                onMouseLeave={() => setConfirmWipe(false)}
                className={`px-1.5 py-0.5 rounded-[4px] border text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
                  confirmWipe
                    ? 'border-[#f87171] bg-[#7f1d1d] text-[#fee2e2]'
                    : 'border-[#f87171]/55 bg-[#2a0c12] text-[#fca5a5] hover:border-[#f87171]'
                }`}
              >
                <Trash2 className="w-3 h-3" />
                <span>{confirmWipe ? 'Confirm Wipe' : 'Wipe'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {isOwner && editingTitle && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = titleDraft.trim();
            if (!clean) return;
            onEditTitle(clean);
            setEditingTitle(false);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            data-testid="guestbook-title-input"
            maxLength={GUESTBOOK_MAX_TITLE_LEN}
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="Board title..."
            className="hud-input flex-1 min-w-0 px-2 py-1 text-xs"
          />
          <button
            type="submit"
            data-testid="guestbook-title-save-btn"
            className="pixel-btn pixel-btn-emerald min-h-[36px] !px-2.5 !py-1 !text-[10px]"
          >
            Save
          </button>
        </form>
      )}

      {/* Public Note Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const clean = messageDraft.trim();
          if (!clean) return;
          onPost(clean);
          setMessageDraft('');
        }}
        className="flex items-center gap-1.5"
      >
        <input
          type="text"
          data-testid="guestbook-message-input"
          maxLength={GUESTBOOK_MAX_MESSAGE_LEN}
          value={messageDraft}
          onChange={(e) => setMessageDraft(e.target.value)}
          placeholder="Leave a public note..."
          className="hud-input flex-1 min-w-0 min-h-[44px] px-2.5 py-1.5 text-xs"
        />
        <button
          type="submit"
          data-testid="guestbook-post-btn"
          disabled={!messageDraft.trim()}
          className="pixel-btn pixel-btn-emerald min-h-[44px] !px-3 !py-1.5 !text-[11px] disabled:opacity-45 flex items-center gap-1 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Sign</span>
        </button>
      </form>

      {/* Posted Notes Feed */}
      <div
        data-testid="guestbook-entries-list"
        className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-0.5"
      >
        {entries.length === 0 ? (
          <div className="hud-subpanel py-4 px-3 text-center text-[11px] text-[#96b7d8]">
            No messages left yet. Be the first to sign!
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              data-testid={`guestbook-entry-${entry.id}`}
              className="hud-subpanel px-2.5 py-2 flex items-start justify-between gap-2"
            >
              <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                <div className="flex items-center gap-2 text-[10px]">
                  <span className="font-bold text-[#7dd3fc] truncate">{entry.authorName}</span>
                  <span className="font-mono-num text-[9px] text-[#64748b] shrink-0">
                    {new Date(entry.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-[#ecf6ff] leading-snug break-words">
                  {entry.text}
                </p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  data-testid={`guestbook-delete-${entry.id}`}
                  aria-label={`Delete message by ${entry.authorName}`}
                  onClick={() => onDeleteEntry(entry.id)}
                  className="text-xs font-bold text-[#fca5a5] hover:text-[#fecaca] px-1.5 py-0.5 rounded-[4px] hover:bg-[#450a0a]/60 cursor-pointer shrink-0"
                >
                  ×
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

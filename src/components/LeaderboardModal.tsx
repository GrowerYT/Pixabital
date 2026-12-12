import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import {
  formatFishingScoreNumber,
  roundFishingScoreFp,
  sortFishingLeaderboardEntries,
  type FishingLeaderboardRecord,
} from '../game/fishing.ts';
import { fetchFishingLeaderboardFromFirestore } from '../lib/firebaseSync.ts';
import { FisherPointIcon } from './FisherPointIcon.tsx';
import { WindowCloseButton } from './WindowCloseButton.tsx';

export interface LeaderboardModalProps {
  open: boolean;
  currentPlayerId?: string;
  currentPlayerName?: string;
  onClose: () => void;
}

const MAX_LEADERBOARD_ROWS = 100;

async function fetchServerFishingLeaderboard(limit = MAX_LEADERBOARD_ROWS): Promise<FishingLeaderboardRecord[]> {
  const res = await fetch(`/api/leaderboard/fishing?limit=${limit}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Leaderboard request failed (${res.status})`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    entries?: FishingLeaderboardRecord[];
  };
  if (!Array.isArray(data.entries)) return [];
  return data.entries.map((e) => ({
    uid: String(e.uid || ''),
    playerName: String(e.playerName || 'Explorer').slice(0, 32),
    fishingScore: roundFishingScoreFp(Number(e.fishingScore) || 0),
    fishCaught: Math.max(0, Math.floor(Number(e.fishCaught) || 0)),
    updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : undefined,
  }));
}

function mergeLeaderboardSources(
  firestoreEntries: FishingLeaderboardRecord[],
  serverEntries: FishingLeaderboardRecord[]
): FishingLeaderboardRecord[] {
  const byKey = new Map<string, FishingLeaderboardRecord>();

  const upsert = (entry: FishingLeaderboardRecord) => {
    const cleanUid = entry.uid.trim();
    const cleanName = entry.playerName.trim() || 'Explorer';
    const key = cleanUid || `name:${cleanName.toLowerCase()}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        uid: cleanUid,
        playerName: cleanName,
        fishingScore: roundFishingScoreFp(entry.fishingScore),
        fishCaught: Math.max(0, Math.floor(entry.fishCaught || 0)),
        updatedAt: entry.updatedAt,
      });
      return;
    }
    byKey.set(key, {
      uid: existing.uid || cleanUid,
      playerName: cleanName || existing.playerName,
      fishingScore: Math.max(
        roundFishingScoreFp(existing.fishingScore),
        roundFishingScoreFp(entry.fishingScore)
      ),
      fishCaught: Math.max(existing.fishCaught || 0, Math.floor(entry.fishCaught || 0)),
      updatedAt: Math.max(existing.updatedAt ?? 0, entry.updatedAt ?? 0) || undefined,
    });
  };

  for (const e of firestoreEntries) upsert(e);
  for (const e of serverEntries) upsert(e);

  return sortFishingLeaderboardEntries(Array.from(byKey.values())).slice(0, MAX_LEADERBOARD_ROWS);
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  currentPlayerId,
  currentPlayerName,
  onClose,
}) => {
  const [entries, setEntries] = useState<FishingLeaderboardRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [fsResult, apiResult] = await Promise.allSettled([
      fetchFishingLeaderboardFromFirestore(MAX_LEADERBOARD_ROWS),
      fetchServerFishingLeaderboard(MAX_LEADERBOARD_ROWS),
    ]);

    const fsEntries = fsResult.status === 'fulfilled' ? fsResult.value : [];
    const apiEntries = apiResult.status === 'fulfilled' ? apiResult.value : [];

    if (fsResult.status === 'rejected' && apiResult.status === 'rejected') {
      const reason =
        fsResult.reason instanceof Error
          ? fsResult.reason.message
          : apiResult.reason instanceof Error
            ? apiResult.reason.message
            : 'Unable to load the Fishing Global Leaderboard right now.';
      setError(reason);
      setLoading(false);
      return;
    }

    setEntries(mergeLeaderboardSources(fsEntries, apiEntries));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadLeaderboard();
  }, [open, loadLeaderboard]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const normalizedSelfName = (currentPlayerName || '').trim().toLowerCase();

  return (
    <div
      data-testid="fishing-leaderboard-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Fishing Global Leaderboard"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#030916]/68 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-5 pointer-events-auto hud-backdrop-enter"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[760px] max-h-[min(82dvh,680px)] alteria-window hud-window-enter flex flex-col overflow-hidden text-[#ecf6ff] shadow-[0_24px_64px_rgba(2,6,23,0.9)]"
      >
        {/* Header Bar */}
        <header className="alteria-window-header px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 shrink-0 border-b border-[#23456e]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-[9px] bg-[#071529] border border-[#2f5b8a] flex items-center justify-center shrink-0">
              <FisherPointIcon size={26} title="Fisher Points (Fp)" />
            </div>
            <div className="min-w-0">
              <h2 className="ui-pixel-heading text-sm sm:text-lg text-[#ecf6ff] tracking-wide truncate">
                Fishing Global Leaderboard
              </h2>
              <p className="text-[11px] sm:text-xs text-[#8eb0d4] truncate mt-0.5">
                Top anglers ranked by Fisher Score
                {!loading && !error && entries.length > 0 && (
                  <span className="font-mono-num text-[#7dd3fc]">
                    {' '}
                    · {entries.length} {entries.length === 1 ? 'angler' : 'anglers'}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="leaderboard-refresh-btn"
              onClick={() => void loadLeaderboard()}
              disabled={loading}
              className="alteria-utility-btn min-h-[36px] px-3 py-1.5 text-xs flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <WindowCloseButton
              testId="leaderboard-close-btn"
              ariaLabel="Close Fishing Global Leaderboard"
              onClick={onClose}
            />
          </div>
        </header>

        {/* Inline Error Banner */}
        {error && (
          <div
            data-testid="leaderboard-error-banner"
            role="alert"
            className="mx-4 sm:mx-6 mt-3 px-3.5 py-2.5 rounded-[8px] border border-[#f87171]/60 bg-[#2a0f18]/90 flex flex-wrap items-center justify-between gap-2 text-xs text-[#fecaca] shrink-0"
          >
            <span className="min-w-0 break-words">
              Could not refresh global rankings: {error}
            </span>
            <button
              type="button"
              data-testid="leaderboard-retry-btn"
              onClick={() => void loadLeaderboard()}
              className="alteria-utility-btn !px-3 !py-1 !text-xs !border-[#fca5a5]/70 !text-[#fff1f2] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Scrolling 3-Column Leaderboard Table */}
        <div
          data-testid="leaderboard-scroll-container"
          className="flex-1 min-h-0 overflow-y-auto bg-[#050d1a]/92"
        >
          <table
            data-testid="leaderboard-table"
            className="w-full border-collapse text-left"
          >
            <thead className="sticky top-0 z-10 bg-[#0b1c34] border-b border-[#1f3b61] shadow-[0_2px_10px_rgba(2,8,20,0.65)]">
              <tr className="text-[11px] sm:text-xs font-pixel uppercase tracking-wider text-[#90b4d8]">
                <th scope="col" className="py-3 pl-4 sm:pl-6 pr-3 w-20 sm:w-28">
                  Rank
                </th>
                <th scope="col" className="py-3 px-3">
                  Player Name
                </th>
                <th scope="col" className="py-3 pl-3 pr-4 sm:pr-6 text-right w-44 sm:w-56">
                  <span className="inline-flex items-center justify-end gap-1.5">
                    <span>Fishing Score</span>
                    <FisherPointIcon size={16} title="Fisher Points (Fp)" />
                  </span>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#142a47]/85">
              {loading && entries.length === 0 ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <tr
                    key={`skeleton-${idx}`}
                    data-testid="leaderboard-skeleton-row"
                    className="h-[56px]"
                  >
                    <td className="py-3 pl-4 sm:pl-6 pr-3">
                      <div className="h-4 w-9 rounded bg-[#102542] animate-pulse" />
                    </td>
                    <td className="py-3 px-3">
                      <div className="h-4 w-40 rounded bg-[#102542] animate-pulse" />
                      <div className="h-3 w-20 rounded bg-[#0c1d36] animate-pulse mt-1.5" />
                    </td>
                    <td className="py-3 pl-3 pr-4 sm:pr-6">
                      <div className="h-4 w-20 ml-auto rounded bg-[#102542] animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-16 px-6 text-center">
                    <div
                      data-testid="leaderboard-empty-state"
                      className="flex flex-col items-center justify-center gap-3 max-w-md mx-auto"
                    >
                      <div className="w-12 h-12 rounded-[10px] bg-[#0a1a33] border border-[#23456e] flex items-center justify-center">
                        <Trophy className="w-6 h-6 text-[#64748b]" />
                      </div>
                      <div className="font-pixel text-sm text-[#cbd5e1]">
                        No Ranked Anglers Yet
                      </div>
                      <p className="text-xs text-[#86a8cc] leading-relaxed">
                        Cast a line in Shallow, Ocean, or Darkdepth waters to earn your first Fisher Score and claim Rank #1.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                entries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isSelf =
                    Boolean(currentPlayerId && entry.uid && entry.uid === currentPlayerId) ||
                    Boolean(
                      normalizedSelfName &&
                        entry.playerName.trim().toLowerCase() === normalizedSelfName
                    );

                  const rankTextClass =
                    rank === 1
                      ? 'text-[#fbbf24]'
                      : rank === 2
                        ? 'text-[#e2e8f0]'
                        : rank === 3
                          ? 'text-[#f59e0b]'
                          : 'text-[#89a9cb]';

                  const rowAccentClass = isSelf
                    ? 'bg-[#0ea5e9]/12 border-l-2 border-l-[#38bdf8]'
                    : rank === 1
                      ? 'bg-[#fbbf24]/[0.05] border-l-2 border-l-[#fbbf24]'
                      : rank === 2
                        ? 'bg-[#cbd5e1]/[0.03] border-l-2 border-l-[#cbd5e1]'
                        : rank === 3
                          ? 'bg-[#f59e0b]/[0.04] border-l-2 border-l-[#f59e0b]'
                          : idx % 2 === 1
                            ? 'bg-[#071326]/65 border-l-2 border-l-transparent'
                            : 'bg-transparent border-l-2 border-l-transparent';

                  return (
                    <tr
                      key={entry.uid || `${entry.playerName}-${rank}`}
                      data-testid={`leaderboard-row-${rank}`}
                      className={`transition-colors hover:bg-[#0d2240]/75 ${rowAccentClass}`}
                    >
                      <td className="py-3 pl-4 sm:pl-6 pr-3 align-middle">
                        <span
                          className={`font-mono-num tabular-nums text-sm sm:text-base font-extrabold ${rankTextClass}`}
                        >
                          #{rank}
                        </span>
                      </td>

                      <td className="py-3 px-3 align-middle min-w-0">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-sm sm:text-[15px] font-semibold text-[#ecf6ff] truncate">
                            {entry.playerName}
                          </span>
                          {isSelf && (
                            <span className="text-[11px] font-medium text-[#38bdf8] shrink-0">
                              (You)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono-num tabular-nums text-[#7e9fc2] mt-0.5">
                          {entry.fishCaught.toLocaleString('en-US')}{' '}
                          {entry.fishCaught === 1 ? 'fish caught' : 'fish caught'}
                        </div>
                      </td>

                      <td className="py-3 pl-3 pr-4 sm:pr-6 align-middle text-right">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <span
                            className={`font-mono-num tabular-nums text-sm sm:text-base font-extrabold tracking-tight ${
                              rank === 1 ? 'text-[#fde68a]' : 'text-[#ecf6ff]'
                            }`}
                          >
                            {formatFishingScoreNumber(entry.fishingScore)}
                          </span>
                          <FisherPointIcon size={18} title="Fisher Points (Fp)" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

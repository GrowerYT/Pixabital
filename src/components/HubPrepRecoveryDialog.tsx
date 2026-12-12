import React from 'react';

interface HubPrepRecoveryDialogProps {
  playerName: string;
  message: string;
  retrying: boolean;
  onRetryHubPrep: () => void;
  onSignOut: () => void;
}

/**
 * Minimal authenticated recovery dialog shown strictly when Login/Register succeeded
 * (preserving the valid session token and user profile) but an unexpected fatal error
 * prevented World Hub preparation from completing. Styled identically to Alteria's
 * existing Live Connectivity & Zero-Loss Reconnect Overlay.
 */
export const HubPrepRecoveryDialog: React.FC<HubPrepRecoveryDialogProps> = ({
  playerName,
  message,
  retrying,
  onRetryHubPrep,
  onSignOut,
}) => {
  return (
    <div
      data-testid="hub-prep-recovery-dialog"
      className="fixed inset-0 z-[76] flex items-center justify-center bg-[#060d18]/86 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-prep-recovery-title"
    >
      <div className="w-full max-w-sm rounded-xl border-2 border-[#38bdf8]/60 bg-gradient-to-b from-[#10203a] to-[#081326] p-5 text-center shadow-[0_18px_50px_rgba(0,0,0,0.75)]">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#38bdf8]/40 bg-[#0b182e]">
          {retrying ? (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#38bdf8] border-t-transparent" />
          ) : (
            <span className="font-pixel text-base text-[#fbbf24]">!</span>
          )}
        </div>

        <h2
          id="hub-prep-recovery-title"
          className="font-pixel text-xs tracking-wider uppercase text-[#e2f1ff]"
        >
          World Hub Preparation Interrupted
        </h2>

        <p className="mt-2 text-xs leading-relaxed text-[#94b8db]">{message}</p>

        <div className="mt-3 rounded-md border border-[#34d399]/35 bg-[#06281e]/70 px-3 py-1.5 text-[11px] font-medium text-[#6ee7b7]">
          Signed in as {playerName || 'Explorer'}. Your session is active and preserved.
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={retrying}
            onClick={onRetryHubPrep}
            data-testid="retry-hub-prep-btn"
            className="cursor-pointer rounded-lg border-2 border-[#38bdf8] bg-gradient-to-b from-[#0ea5e9] to-[#0284c7] px-4 py-2 font-pixel text-[10px] tracking-wider uppercase text-white shadow hover:brightness-110 active:translate-y-0.5 disabled:opacity-50"
          >
            {retrying ? 'Preparing Hub...' : 'Retry Hub Preparation'}
          </button>
          <button
            type="button"
            disabled={retrying}
            onClick={onSignOut}
            data-testid="hub-prep-sign-out-btn"
            className="cursor-pointer rounded-lg border border-[#3b6594] bg-[#102542] px-4 py-2 font-pixel text-[10px] tracking-wider uppercase text-[#cde5ff] hover:bg-[#163258] disabled:opacity-50"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};

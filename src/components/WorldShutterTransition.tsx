import React, { useEffect, useRef, useState } from 'react';
import {
  resolveShutterAxis,
  type WorldTransitionAccent,
  type WorldTransitionController,
  type WorldTransitionSnapshot,
} from '../game/worldTransitionController.ts';
import { resolveViewportOrientation, type DeviceOrientation } from '../game/orientation.ts';

export interface WorldShutterTransitionProps {
  controller: WorldTransitionController;
  active: boolean;
  onSnapshotFrame?: (snapshot: WorldTransitionSnapshot) => void;
}

interface AccentPalette {
  readonly border: string;
  readonly seamCore: string;
  readonly seamGlow: string;
  readonly badgeBg: string;
  readonly badgeBorder: string;
  readonly badgeText: string;
  readonly titleText: string;
  readonly subtitleText: string;
  readonly barFill: string;
  readonly cornerPip: string;
}

const ACCENT_PALETTES: Record<WorldTransitionAccent, AccentPalette> = {
  cyan: {
    border: '#38bdf8',
    seamCore: '#e0f2fe',
    seamGlow: 'rgba(56, 189, 248, 0.72)',
    badgeBg: 'rgba(12, 46, 89, 0.92)',
    badgeBorder: 'rgba(56, 189, 248, 0.75)',
    badgeText: '#7dd3fc',
    titleText: '#f0f9ff',
    subtitleText: '#93c5fd',
    barFill: 'linear-gradient(90deg, #0284c7, #38bdf8, #bae6fd)',
    cornerPip: '#38bdf8',
  },
  gold: {
    border: '#f5b942',
    seamCore: '#fef3c7',
    seamGlow: 'rgba(245, 185, 66, 0.78)',
    badgeBg: 'rgba(66, 32, 6, 0.92)',
    badgeBorder: 'rgba(250, 204, 21, 0.8)',
    badgeText: '#fde047',
    titleText: '#fef9c3',
    subtitleText: '#fcd34d',
    barFill: 'linear-gradient(90deg, #d97706, #f5b942, #fef08a)',
    cornerPip: '#facc15',
  },
  rift: {
    border: '#e879f9',
    seamCore: '#fae8ff',
    seamGlow: 'rgba(232, 121, 249, 0.78)',
    badgeBg: 'rgba(74, 4, 78, 0.92)',
    badgeBorder: 'rgba(244, 114, 182, 0.8)',
    badgeText: '#f5d0fe',
    titleText: '#fdf4ff',
    subtitleText: '#f0abfc',
    barFill: 'linear-gradient(90deg, #be185d, #d946ef, #f5d0fe)',
    cornerPip: '#f472b6',
  },
  amber: {
    border: '#fb923c',
    seamCore: '#ffedd5',
    seamGlow: 'rgba(251, 146, 60, 0.75)',
    badgeBg: 'rgba(67, 20, 7, 0.92)',
    badgeBorder: 'rgba(251, 146, 60, 0.78)',
    badgeText: '#fdba74',
    titleText: '#fff7ed',
    subtitleText: '#fed7aa',
    barFill: 'linear-gradient(90deg, #c2410c, #fb923c, #fed7aa)',
    cornerPip: '#fb923c',
  },
};

export const WorldShutterTransition: React.FC<WorldShutterTransitionProps> = ({
  controller,
  active,
  onSnapshotFrame,
}) => {
  const [snapshot, setSnapshot] = useState<WorldTransitionSnapshot>(() =>
    controller.getSnapshot()
  );
  const [orientation, setOrientation] = useState<DeviceOrientation>(() =>
    typeof window !== 'undefined'
      ? resolveViewportOrientation(window.innerWidth, window.innerHeight)
      : 'landscape'
  );
  const onSnapshotFrameRef = useRef(onSnapshotFrame);
  onSnapshotFrameRef.current = onSnapshotFrame;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const next = resolveViewportOrientation(window.innerWidth, window.innerHeight);
      setOrientation((prev) => (prev === next ? prev : next));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    let cancelled = false;

    const tick = (nowMs: number) => {
      if (cancelled) return;
      const snap = controller.step(nowMs);
      setSnapshot(snap);
      onSnapshotFrameRef.current?.(snap);
      if (snap.isActive) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [active, controller]);

  if (!active && !snapshot.isActive) {
    return null;
  }

  const axis = resolveShutterAxis(orientation);
  const closure = Math.max(0, Math.min(1, snapshot.shutterClosure01));
  const palette = ACCENT_PALETTES[snapshot.theme.accent];
  const isReady = snapshot.preloadStage === 'ready';

  // First shutter (Left in Landscape, Top in Portrait) and Second shutter (Right in Landscape, Bottom in Portrait)
  const offsetPct = (1 - closure) * 102;
  const firstShutterTransform =
    axis === 'horizontal'
      ? `translate3d(-${offsetPct.toFixed(2)}%, 0, 0)`
      : `translate3d(0, -${offsetPct.toFixed(2)}%, 0)`;
  const secondShutterTransform =
    axis === 'horizontal'
      ? `translate3d(${offsetPct.toFixed(2)}%, 0, 0)`
      : `translate3d(0, ${offsetPct.toFixed(2)}%, 0)`;

  // Banner visibility scales cleanly as the shutters close and parts smoothly during finishing_open
  const bannerOpacity = Math.max(0, Math.min(1, (closure - 0.38) / 0.52));
  const bannerScale = snapshot.reducedMotion
    ? 1
    : 0.92 + Math.max(0, Math.min(1, (closure - 0.35) / 0.65)) * 0.08;

  return (
    <div
      data-testid="world-shutter-transition"
      data-transition-phase={snapshot.phase}
      data-transition-mode={snapshot.mode ?? 'idle'}
      data-shutter-axis={axis}
      data-destination-accent={snapshot.theme.accent}
      aria-live="polite"
      className="fixed inset-0 z-[85] pointer-events-auto overflow-hidden select-none"
    >
      {/* First Cosmic Shutter (Left in Landscape / Top in Portrait) */}
      <div
        data-testid="world-shutter-panel-a"
        style={{
          transform: firstShutterTransform,
          borderColor: palette.border,
          boxShadow: `0 0 28px ${palette.seamGlow}`,
        }}
        className={
          axis === 'horizontal'
            ? 'absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#020613] via-[#06112b] to-[#0a1c42] border-r-2 will-change-transform'
            : 'absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#020613] via-[#06112b] to-[#0a1c42] border-b-2 will-change-transform'
        }
      >
        {/* Subtle cosmic structural grid ribs inside shutter */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Second Cosmic Shutter (Right in Landscape / Bottom in Portrait) */}
      <div
        data-testid="world-shutter-panel-b"
        style={{
          transform: secondShutterTransform,
          borderColor: palette.border,
          boxShadow: `0 0 28px ${palette.seamGlow}`,
        }}
        className={
          axis === 'horizontal'
            ? 'absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-[#020613] via-[#06112b] to-[#0a1c42] border-l-2 will-change-transform'
            : 'absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#020613] via-[#06112b] to-[#0a1c42] border-t-2 will-change-transform'
        }
      >
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.16) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Luminous Center Seam Lock Flash */}
      {snapshot.seamPulse01 > 0.02 && (
        <div
          aria-hidden="true"
          style={{
            opacity: snapshot.seamPulse01,
            background: palette.seamCore,
            boxShadow: `0 0 ${isReady ? 34 : 18}px ${isReady ? 6 : 3}px ${palette.seamGlow}`,
          }}
          className={
            axis === 'horizontal'
              ? 'absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] pointer-events-none'
              : 'absolute inset-x-0 top-1/2 -translate-y-1/2 h-[3px] pointer-events-none'
          }
        />
      )}

      {/* Centered Cinematic Destination Title Banner */}
      {bannerOpacity > 0.02 && (
        <div
          style={{
            opacity: bannerOpacity,
            transform: `scale(${bannerScale.toFixed(3)})`,
          }}
          className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none"
        >
          <div
            data-testid="world-shutter-banner"
            style={{
              borderColor: palette.border,
              boxShadow: `0 18px 50px rgba(2, 6, 20, 0.92), 0 0 28px ${palette.seamGlow}`,
            }}
            className="w-full max-w-[min(440px,92vw)] rounded-xl border-2 bg-gradient-to-b from-[#071430]/96 via-[#050e24]/98 to-[#030817]/98 px-4 py-3.5 sm:px-6 sm:py-4 text-center relative overflow-hidden"
          >
            {/* Corner Pips */}
            <span
              style={{ background: palette.cornerPip }}
              className="absolute top-1.5 left-1.5 w-1.5 h-1.5"
            />
            <span
              style={{ background: palette.cornerPip }}
              className="absolute top-1.5 right-1.5 w-1.5 h-1.5"
            />
            <span
              style={{ background: palette.cornerPip }}
              className="absolute bottom-1.5 left-1.5 w-1.5 h-1.5"
            />
            <span
              style={{ background: palette.cornerPip }}
              className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5"
            />

            {/* World-Type / Scenery Badge */}
            <div className="flex items-center justify-center mb-2">
              <span
                data-testid="world-shutter-badge"
                style={{
                  backgroundColor: palette.badgeBg,
                  borderColor: palette.badgeBorder,
                  color: palette.badgeText,
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border font-pixel text-[9px] sm:text-[10px] tracking-widest uppercase"
              >
                <span
                  style={{ background: palette.cornerPip }}
                  className={`w-1.5 h-1.5 rounded-full ${isReady ? '' : 'animate-pulse'}`}
                />
                {snapshot.theme.badgeLabel}
              </span>
            </div>

            {/* Destination World Name / Title */}
            <h2
              data-testid="world-shutter-title"
              style={{ color: palette.titleText }}
              className="font-pixel text-sm sm:text-base md:text-lg tracking-wider uppercase truncate"
            >
              {snapshot.theme.title}
            </h2>

            {/* Optional Idea #2: Owner Subtitle on Player-Owned / Standard Worlds & Context Subtitles */}
            {snapshot.theme.ownerSubtitle && (
              <p
                data-testid="world-shutter-owner-subtitle"
                style={{ color: palette.subtitleText }}
                className="mt-1 font-pixel text-[10px] sm:text-[11px] tracking-wide truncate opacity-95"
              >
                {snapshot.theme.ownerSubtitle}
              </p>
            )}

            {/* Preload Telemetry Progress Bar & Stage Readout */}
            <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-col gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-[#020714] border border-white/15 overflow-hidden">
                <div
                  style={{
                    width: `${Math.round(snapshot.theme.stageProgress01 * 100)}%`,
                    background: palette.barFill,
                  }}
                  className="h-full transition-all duration-150"
                />
              </div>
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-pixel uppercase tracking-wider">
                <span
                  data-testid="world-shutter-stage"
                  style={{ color: isReady ? '#34d399' : palette.badgeText }}
                >
                  {snapshot.theme.stageLabel}
                </span>
                <span className="text-slate-400">
                  {Math.round(snapshot.theme.stageProgress01 * 100)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export interface SystemResponseNotice {
  readonly title: string;
  readonly message: string;
  readonly category?: 'kicked' | 'session' | 'disconnected' | 'system';
  readonly originWorldName?: string | null;
}

export interface SystemResponseModalProps {
  notice: SystemResponseNotice | null;
  onDismiss: () => void;
}

/**
 * Explanatory Pop-Up System Response Message modal shown when a player experiences
 * a sudden involuntary exit (world_kicked, session kick/expiry, or unexpected mid-world
 * fatal disconnection) that returns them directly to the Menu with zero shutter animation.
 */
export const SystemResponseModal: React.FC<SystemResponseModalProps> = ({
  notice,
  onDismiss,
}) => {
  if (!notice) return null;

  const badgeLabel =
    notice.category === 'kicked'
      ? 'World Access Terminated'
      : notice.category === 'session'
        ? 'Session Notice'
        : notice.category === 'disconnected'
          ? 'Connection Interrupted'
          : 'System Response';

  return (
    <div
      data-testid="system-response-modal"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="system-response-title"
      aria-describedby="system-response-desc"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#030816]/82 backdrop-blur-xs p-4 pointer-events-auto hud-backdrop-enter"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div className="pixel-box hud-admin-frame w-full max-w-sm rounded-xl border-2 border-[#f59e0b]/75 bg-gradient-to-b from-[#13203d] via-[#0b152c] to-[#060c1b] p-5 text-center shadow-[0_20px_60px_rgba(0,0,0,0.85)] hud-subview-enter">
        <div className="mx-auto mb-2.5 inline-flex items-center gap-1.5 rounded border border-[#fbbf24]/55 bg-[#422006]/85 px-2.5 py-1 font-pixel text-[9px] tracking-widest uppercase text-[#fde047]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#fbbf24]" />
          {badgeLabel}
        </div>

        <h2
          id="system-response-title"
          className="font-pixel text-xs sm:text-sm tracking-wider uppercase text-[#fef3c7]"
        >
          {notice.title}
        </h2>

        {notice.originWorldName && (
          <p className="mt-1 font-pixel text-[10px] text-[#7dd3fc] uppercase">
            Returned from {notice.originWorldName}
          </p>
        )}

        <p
          id="system-response-desc"
          data-testid="system-response-message"
          className="mt-3 rounded-lg border border-[#38bdf8]/25 bg-[#050d21]/85 px-3.5 py-2.5 text-xs leading-relaxed text-[#e0f2fe]"
        >
          {notice.message}
        </p>

        <div className="mt-4 flex justify-center">
          <button
            type="button"
            data-testid="system-response-dismiss-btn"
            onClick={onDismiss}
            className="min-w-[140px] min-h-[38px] cursor-pointer rounded-lg border-2 border-[#38bdf8] bg-gradient-to-b from-[#0ea5e9] to-[#0284c7] px-5 py-2 font-pixel text-[10px] tracking-wider uppercase text-white shadow hover:brightness-110 active:scale-95"
          >
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
};

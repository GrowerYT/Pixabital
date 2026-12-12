import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FishingMinigameSnapshot } from '../../game/fishing.ts';
import { openingFrameTick } from '../../game/openingFrameTick.ts';
import {
  computeSlideHandleRailPct,
  computeSlideLeverNormX,
} from './fishingSliderMath.ts';
import { ConsoleCornerPlate } from './FishingMinigameArt.tsx';

interface FishingSlideLeverControlProps {
  snapshot: FishingMinigameSnapshot;
  overlapping: boolean;
  surgeActive: boolean;
  lineTensionDepleting: boolean;
  onPullTargetChange?: (normX: number | null) => void;
  onSubscribeFrame?: (listener: (snap: FishingMinigameSnapshot) => void) => () => void;
}

/**
 * Separated Mechanical Slide Lever / Handle (1A) styled in Abyssal Sea-Glass & Bioluminescence (3B).
 * - Lives in the bottom thumb-interaction zone completely separate from the upper Tracking Bar,
 *   eliminating finger occlusion while driving the exact same 0..1 ice-sliding capture physics.
 * - Uses 60fps direct DOM refs so the mechanical thumb grip, coasting ghost indicator, and
 *   luminous elastic tether glide smoothly with zero React reconciliation jitter.
 */
export const FishingSlideLeverControl: React.FC<FishingSlideLeverControlProps> = ({
  snapshot,
  overlapping,
  surgeActive,
  lineTensionDepleting,
  onPullTargetChange,
  onSubscribeFrame,
}) => {
  const railRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const ghostMarkerRef = useRef<HTMLDivElement | null>(null);
  const tetherRef = useRef<HTMLDivElement | null>(null);
  const activeGlowFillRef = useRef<HTMLDivElement | null>(null);

  const pointerIdRef = useRef<number | null>(null);
  const latestSnapshotRef = useRef(snapshot);
  latestSnapshotRef.current = snapshot;
  const onPullTargetRef = useRef(onPullTargetChange);
  onPullTargetRef.current = onPullTargetChange;

  const [dragging, setDragging] = useState(false);

  const applyLeverVisuals = (snap: FishingMinigameSnapshot) => {
    const reticlePct = computeSlideHandleRailPct(snap.reticlePos, 7);
    const pullNorm = snap.reticlePullNormX !== null ? snap.reticlePullNormX : snap.reticlePos;
    const handlePct = computeSlideHandleRailPct(pullNorm, 7);

    if (handleRef.current) {
      handleRef.current.style.left = `${handlePct.toFixed(2)}%`;
    }
    if (ghostMarkerRef.current) {
      ghostMarkerRef.current.style.left = `${reticlePct.toFixed(2)}%`;
    }
    if (tetherRef.current) {
      const minPct = Math.min(reticlePct, handlePct);
      const spanPct = Math.abs(handlePct - reticlePct);
      tetherRef.current.style.left = `${minPct.toFixed(2)}%`;
      tetherRef.current.style.width = `${spanPct.toFixed(2)}%`;
      tetherRef.current.style.opacity = spanPct > 0.8 ? '0.92' : '0';
    }
    if (activeGlowFillRef.current) {
      activeGlowFillRef.current.style.left = `${Math.max(0, handlePct - 14).toFixed(2)}%`;
    }
  };

  useLayoutEffect(() => {
    applyLeverVisuals(latestSnapshotRef.current);
  }, []);

  useEffect(() => {
    if (!onSubscribeFrame) return;
    return onSubscribeFrame((snap) => {
      if (snap.phase !== 'REELING' && snap.phase !== 'LAND_READY') return;
      applyLeverVisuals(snap);
    });
  }, [onSubscribeFrame]);

  const releaseDrag = (captureTarget?: Element | null) => {
    const activeId = pointerIdRef.current;
    if (activeId === null) return;
    pointerIdRef.current = null;
    if (captureTarget) {
      try {
        captureTarget.releasePointerCapture(activeId);
      } catch {
        // Ignore synthetic capture errors
      }
    }
    setDragging((cur) => (cur ? false : cur));
    onPullTargetRef.current?.(null);
  };

  useEffect(() => {
    const handleBlur = () => releaseDrag();
    const handleVisibility = () => {
      if (document.hidden) releaseDrag();
    };
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseDrag();
    };
  }, []);

  const updateFromClientX = (clientX: number) => {
    const el = railRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const insetPx = Math.max(14, rect.width * 0.06);
    const normX = computeSlideLeverNormX(clientX, rect.left, rect.width, insetPx);
    onPullTargetRef.current?.(normX);
  };

  const railToneClass = surgeActive
    ? 'fishing-seaglass-frame--surge'
    : overlapping
      ? 'fishing-seaglass-frame--locked'
      : lineTensionDepleting
        ? 'fishing-seaglass-frame--strain'
        : '';

  const accentHex = surgeActive
    ? '#fbbf24'
    : overlapping
      ? '#34d399'
      : lineTensionDepleting
        ? '#fb7185'
        : '#38bdf8';

  const initHandlePct = computeSlideHandleRailPct(
    snapshot.reticlePullNormX !== null ? snapshot.reticlePullNormX : snapshot.reticlePos,
    7
  );
  const initReticlePct = computeSlideHandleRailPct(snapshot.reticlePos, 7);

  const cornerTone: 'cyan' | 'emerald' | 'amber' | 'gold' = surgeActive
    ? 'amber'
    : overlapping
      ? 'emerald'
      : lineTensionDepleting
        ? 'gold'
        : 'cyan';

  return (
    <div
      data-testid="fishing-slide-lever-shell"
      className={`fishing-slide-lever-enter relative w-[min(92vw,540px)] px-3 py-2.5 sm:px-4 sm:py-3 fishing-seaglass-frame ${railToneClass} pointer-events-auto select-none`}
    >
      {/* Subtle Drifting Bioluminescent Caustics & Matching Sea-Glass Filigree */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden opacity-45"
      >
        <div className="fishing-seaglass-caustics absolute inset-0" />
      </div>
      <ConsoleCornerPlate corner="tl" tone={cornerTone} className="absolute top-1 left-1 scale-75" />
      <ConsoleCornerPlate corner="tr" tone={cornerTone} className="absolute top-1 right-1 scale-75" />
      <ConsoleCornerPlate corner="bl" tone={cornerTone} className="absolute bottom-1 left-1 scale-75" />
      <ConsoleCornerPlate corner="br" tone={cornerTone} className="absolute bottom-1 right-1 scale-75" />

      {/* Interactive Grooved Mechanical Slide Rail (touch/drag anywhere along the bar) */}
      <div
        ref={railRef}
        data-testid="fishing-slide-lever-control"
        data-dragging={dragging ? 'true' : 'false'}
        role="slider"
        aria-label="Fishing Capture Slide Lever"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(snapshot.reticlePos * 100)}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          openingFrameTick();
          if (pointerIdRef.current !== null) return;
          pointerIdRef.current = e.pointerId;
          setDragging(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic capture failure
          }
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          releaseDrag(e.currentTarget);
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          releaseDrag(e.currentTarget);
        }}
        onLostPointerCapture={() => {
          releaseDrag();
        }}
        className="relative h-[54px] sm:h-[60px] w-full flex items-center cursor-ew-resize touch-none"
      >
        {/* Left & Right Reef-Metal End-Cap Anchors */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 w-3.5 h-8 rounded-[6px] border border-[#7dd3fc]/45 bg-gradient-to-b from-[#163a5c] via-[#0b213a] to-[#05101f] shadow-[inset_0_1px_0_rgba(224,242,254,0.35)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-8 rounded-[6px] border border-[#7dd3fc]/45 bg-gradient-to-b from-[#163a5c] via-[#0b213a] to-[#05101f] shadow-[inset_0_1px_0_rgba(224,242,254,0.35)]"
        />

        {/* Recessed Translucent Abyssal Rail Groove */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative mx-2.5 flex-1 h-5 sm:h-[22px] rounded-full border border-[#7dd3fc]/35 bg-gradient-to-b from-[#020a17]/92 via-[#06182c]/88 to-[#0a233d]/82 shadow-[inset_0_3px_8px_rgba(1,5,14,0.9),0_1px_0_rgba(186,230,253,0.18)] overflow-hidden"
        >
          {/* Ambient Luminous Pool tracking under the handle */}
          <div
            ref={activeGlowFillRef}
            className="absolute inset-y-0 w-[28%] rounded-full transition-colors duration-150"
            style={{
              left: `${Math.max(0, initHandlePct - 14).toFixed(2)}%`,
              background: `radial-gradient(ellipse at center, ${accentHex}55 0%, ${accentHex}14 55%, transparent 100%)`,
              willChange: 'left',
            }}
          />

          {/* Subtle Engraved Tick Calibration Marks */}
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 flex items-center justify-between opacity-35">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((tick) => (
              <span
                key={tick}
                className={
                  tick === 4
                    ? 'w-[2px] h-3 rounded-full bg-[#bae6fd]'
                    : tick % 2 === 0
                      ? 'w-px h-2 rounded-full bg-[#7dd3fc]'
                      : 'w-px h-1.5 rounded-full bg-[#38bdf8]/75'
                }
              />
            ))}
          </div>

          {/* Center Guide Spine */}
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[2px] bg-gradient-to-r from-transparent via-[#7dd3fc]/35 to-transparent" />
        </div>

        {/* Luminous Elastic Tether connecting Coasting Capture Position -> Pulled Handle */}
        <div
          ref={tetherRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-[5px] rounded-full transition-opacity duration-75"
          style={{
            left: `${Math.min(initReticlePct, initHandlePct).toFixed(2)}%`,
            width: `${Math.abs(initHandlePct - initReticlePct).toFixed(2)}%`,
            opacity: 0,
            background: `linear-gradient(90deg, ${accentHex}aa 0%, #e0f2fe 50%, ${accentHex}aa 100%)`,
            boxShadow: `0 0 10px ${accentHex}`,
            willChange: 'left, width, opacity',
          }}
        />

        {/* Ghost Bioluminescent Pip showing actual live ice-sliding Capture Box position */}
        <div
          ref={ghostMarkerRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full border border-[#e0f2fe]/80"
          style={{
            left: `${initReticlePct.toFixed(2)}%`,
            backgroundColor: `${accentHex}55`,
            boxShadow: `0 0 10px ${accentHex}`,
            willChange: 'left',
          }}
        />

        {/* Tactile Mechanical Slide Lever Handle (Pearlescent Reef-Metal + Bioluminescent Core) */}
        <div
          ref={handleRef}
          data-testid="fishing-slide-lever-handle"
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex items-center justify-center transition-transform duration-100 ${
            dragging ? 'scale-110' : 'scale-100'
          }`}
          style={{
            left: `${initHandlePct.toFixed(2)}%`,
            willChange: 'left, transform',
          }}
        >
          <svg
            viewBox="0 0 56 54"
            width={54}
            height={52}
            className="overflow-visible drop-shadow-[0_6px_12px_rgba(2,10,24,0.78)]"
          >
            <defs>
              <linearGradient id="slideHandleBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#d7f3ff" />
                <stop offset="28%" stopColor="#64a6c9" />
                <stop offset="68%" stopColor="#1c496e" />
                <stop offset="100%" stopColor="#0a2038" />
              </linearGradient>
              <linearGradient id="slideHandleCoreGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="50%" stopColor={accentHex} />
                <stop offset="100%" stopColor="#082f49" />
              </linearGradient>
            </defs>

            {/* Outer Bioluminescent Aura Halo */}
            <rect
              x="3"
              y="5"
              width="50"
              height="44"
              rx="14"
              fill={accentHex}
              fillOpacity={dragging ? 0.28 : 0.14}
            />

            {/* Machined Outer Lever Carriage */}
            <rect
              x="7"
              y="8"
              width="42"
              height="38"
              rx="11"
              fill="url(#slideHandleBodyGrad)"
              stroke={dragging ? '#fef08a' : accentHex}
              strokeWidth={dragging ? 2.4 : 1.9}
            />

            {/* Inner Recessed Glass Grip Well */}
            <rect
              x="12"
              y="13"
              width="32"
              height="28"
              rx="7"
              fill="rgba(4, 18, 36, 0.88)"
              stroke="rgba(186, 230, 253, 0.42)"
              strokeWidth={1.1}
            />

            {/* Knurled Mechanical Grip Ridges (Left & Right) */}
            <rect x="16" y="18" width="2.4" height="18" rx="1.2" fill="#94c5e0" fillOpacity={0.78} />
            <rect x="20.5" y="16.5" width="2.4" height="21" rx="1.2" fill="#e0f2fe" fillOpacity={0.85} />
            <rect x="33.1" y="16.5" width="2.4" height="21" rx="1.2" fill="#e0f2fe" fillOpacity={0.85} />
            <rect x="37.6" y="18" width="2.4" height="18" rx="1.2" fill="#94c5e0" fillOpacity={0.78} />

            {/* Central Luminous Bioluminescent Core Jewel */}
            <rect
              x="25.5"
              y="15.5"
              width="5"
              height="23"
              rx="2.5"
              fill="url(#slideHandleCoreGrad)"
            />

            {/* Directional Micro-Chevrons flanking handle */}
            <path
              d="M4.5 23L1 27L4.5 31"
              fill="none"
              stroke={accentHex}
              strokeOpacity={dragging ? 0.95 : 0.55}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M51.5 23L55 27L51.5 31"
              fill="none"
              stroke={accentHex}
              strokeOpacity={dragging ? 0.95 : 0.55}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_REELER_MAX_RADIUS_RATIO,
  DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO,
  ccwAngleToRailPoint,
  isPointerOnReelerTrack,
  normalizeAngle0To2Pi,
  type ReelerPointerSample,
} from '../../game/fishingReelerMath.ts';
import type { FishingMinigameSnapshot } from '../../game/fishing.ts';
import { openingFrameTick } from '../../game/openingFrameTick.ts';

interface FishingReelerControlProps {
  initialAngleRad: number;
  dazeCycleCount: number;
  onDragBegin?: (sample: Pick<ReelerPointerSample, 'dx' | 'dy' | 'radius'>) => void;
  onPointerSample: (sample: ReelerPointerSample) => void;
  onDragEnd?: () => void;
  onSubscribeFrame?: (listener: (snap: FishingMinigameSnapshot) => void) => () => void;
}

const SVG_SIZE = 200;
const CENTER = SVG_SIZE / 2;
const RAIL_RADIUS = 74;
const INNER_TRACK_BOUND_R = Math.round(RAIL_RADIUS * DEFAULT_REELER_MIN_TRACK_RADIUS_RATIO);
const OUTER_TRACK_BOUND_R = Math.round(RAIL_RADIUS * DEFAULT_REELER_MAX_RADIUS_RATIO);
const GEAR_NOTCH_ANGLES = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180, 202.5, 225, 247.5, 270, 292.5, 315, 337.5];
const SPOOL_SPOKE_ANGLES = [15, 75, 135, 195, 255, 315];
const CCW_TRACK_CHEVRON_ANGLES = [40, 130, 220, 310];

/**
 * Computes an SVG CCW trail arc ending at `headAngle` with arc length `sweepRad`.
 */
function describeCcwGlowArc(headAngle: number, sweepRad: number): string {
  const clampedSweep = Math.max(0.04, Math.min(Math.PI * 1.72, sweepRad));
  const p0 = ccwAngleToRailPoint(headAngle - clampedSweep, CENTER, CENTER, RAIL_RADIUS);
  const p1 = ccwAngleToRailPoint(headAngle, CENTER, CENTER, RAIL_RADIUS);
  const largeArcFlag = clampedSweep > Math.PI ? 1 : 0;
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${RAIL_RADIUS} ${RAIL_RADIUS} 0 ${largeArcFlag} 0 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

/**
 * Computes an SVG CCW elastic lag arc starting at `pinAngle` and extending ahead by `lagDeltaRad`
 * toward the lagging ghost pointer position.
 */
function describeCcwLagArc(pinAngle: number, lagDeltaRad: number): string {
  const clampedLag = Math.max(0.03, Math.min(Math.PI * 1.85, lagDeltaRad));
  const p0 = ccwAngleToRailPoint(pinAngle, CENTER, CENTER, RAIL_RADIUS);
  const p1 = ccwAngleToRailPoint(pinAngle + clampedLag, CENTER, CENTER, RAIL_RADIUS);
  const largeArcFlag = clampedLag > Math.PI ? 1 : 0;
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${RAIL_RADIUS} ${RAIL_RADIUS} 0 ${largeArcFlag} 0 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

/**
 * Upscaled Bottom-Centered Diegetic Mechanical Fishing Reel control for Daze / Reeler.
 * - Strictly confines pointer/finger dragging ONLY to the circular Reeler track corridor.
 * - Zero text labels: communicates direction and overspeed resistance purely through engraved brass
 *   counterclockwise chevrons, a central ratchet pawl gear, elastic ghost-pin lag, and a glowing red-hot friction brake caliper.
 */
export const FishingReelerControl: React.FC<FishingReelerControlProps> = ({
  initialAngleRad,
  dazeCycleCount,
  onDragBegin,
  onPointerSample,
  onDragEnd,
  onSubscribeFrame,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pinGroupRef = useRef<SVGGElement | null>(null);
  const crankArmGroupRef = useRef<SVGGElement | null>(null);
  const spoolRotorGroupRef = useRef<SVGGElement | null>(null);
  const glowPathRef = useRef<SVGPathElement | null>(null);
  const lagArcPathRef = useRef<SVGPathElement | null>(null);
  const ghostPinGroupRef = useRef<SVGGElement | null>(null);
  const sparksGroupRef = useRef<SVGGElement | null>(null);
  const outerBezelRef = useRef<SVGCircleElement | null>(null);

  const pointerIdRef = useRef<number | null>(null);
  const lastSampleTsRef = useRef<number>(0);
  const lastCumulativeCcwRef = useRef<number>(0);
  const glowIntensityRef = useRef<number>(0);
  const offTrackFlashTimerRef = useRef<number | null>(null);
  const [overspeedActive, setOverspeedActive] = useState(false);
  const [offTrackZone, setOffTrackZone] = useState<'hollow_center' | 'outside_track' | null>(null);

  const onDragBeginRef = useRef(onDragBegin);
  onDragBeginRef.current = onDragBegin;
  const onPointerSampleRef = useRef(onPointerSample);
  onPointerSampleRef.current = onPointerSample;
  const onDragEndRef = useRef(onDragEnd);
  onDragEndRef.current = onDragEnd;

  const [dragging, setDragging] = useState(false);

  const initialAngleRadRef = useRef(initialAngleRad);
  initialAngleRadRef.current = initialAngleRad;

  const triggerOffTrackFlash = (zone: 'hollow_center' | 'outside_track') => {
    setOffTrackZone((cur) => (cur === zone ? cur : zone));
    if (offTrackFlashTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(offTrackFlashTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      offTrackFlashTimerRef.current = window.setTimeout(() => {
        setOffTrackZone((cur) => (cur !== null ? null : cur));
        offTrackFlashTimerRef.current = null;
      }, 240);
    }
  };

  const renderPinAndLag = (
    angleRad: number,
    glowIntensity: number,
    lagDeltaRad: number,
    overSpeedRatio: number,
    pulseSeq: number
  ) => {
    const normRad = normalizeAngle0To2Pi(angleRad);
    const pt = ccwAngleToRailPoint(normRad, CENTER, CENTER, RAIL_RADIUS);
    const ccwDeg = -(normRad * 180) / Math.PI;

    if (pinGroupRef.current) {
      pinGroupRef.current.setAttribute(
        'transform',
        `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`
      );
    }
    if (crankArmGroupRef.current) {
      crankArmGroupRef.current.setAttribute(
        'transform',
        `rotate(${ccwDeg.toFixed(2)} ${CENTER} ${CENTER})`
      );
    }
    if (spoolRotorGroupRef.current) {
      spoolRotorGroupRef.current.setAttribute(
        'transform',
        `rotate(${(ccwDeg * 1.5).toFixed(2)} ${CENTER} ${CENTER})`
      );
    }
    if (glowPathRef.current) {
      const clampedGlow = Math.max(0, Math.min(1, glowIntensity));
      if (clampedGlow <= 0.02) {
        glowPathRef.current.setAttribute('opacity', '0');
      } else {
        const sweep = 0.28 + clampedGlow * 1.42;
        glowPathRef.current.setAttribute('d', describeCcwGlowArc(normRad, sweep));
        glowPathRef.current.setAttribute('opacity', (0.32 + clampedGlow * 0.66).toFixed(2));
      }
    }

    // Lag-behind elastic tension arc & ghost pointer marker ahead of capped crank pin
    const clampedLag = Math.max(0, lagDeltaRad);
    const showLag = clampedLag > 0.04;
    if (lagArcPathRef.current) {
      if (!showLag) {
        lagArcPathRef.current.setAttribute('opacity', '0');
      } else {
        lagArcPathRef.current.setAttribute('d', describeCcwLagArc(normRad, clampedLag));
        const lagAlpha = Math.min(0.95, 0.35 + clampedLag * 0.55 + overSpeedRatio * 0.35);
        lagArcPathRef.current.setAttribute('opacity', lagAlpha.toFixed(2));
      }
    }
    if (ghostPinGroupRef.current) {
      if (!showLag) {
        ghostPinGroupRef.current.setAttribute('opacity', '0');
      } else {
        const ghostAngle = normalizeAngle0To2Pi(normRad + clampedLag);
        const gPt = ccwAngleToRailPoint(ghostAngle, CENTER, CENTER, RAIL_RADIUS);
        const gDeg = -(ghostAngle * 180) / Math.PI;
        ghostPinGroupRef.current.setAttribute(
          'transform',
          `translate(${gPt.x.toFixed(2)} ${gPt.y.toFixed(2)}) rotate(${gDeg.toFixed(1)})`
        );
        ghostPinGroupRef.current.setAttribute(
          'opacity',
          Math.min(0.95, 0.38 + overSpeedRatio * 0.52).toFixed(2)
        );
      }
    }

    // Tangential friction sparks & outer heat rim on overspeed resistance
    const clampedOver = Math.max(0, Math.min(1, overSpeedRatio));
    if (sparksGroupRef.current) {
      if (clampedOver <= 0.05) {
        sparksGroupRef.current.setAttribute('opacity', '0');
      } else {
        const sparkJitterDeg = ((pulseSeq % 5) - 2) * 8;
        sparksGroupRef.current.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) rotate(${(ccwDeg + sparkJitterDeg).toFixed(1)})`
        );
        sparksGroupRef.current.setAttribute('opacity', Math.min(1, 0.45 + clampedOver * 0.55).toFixed(2));
      }
    }
    if (outerBezelRef.current) {
      if (clampedOver > 0.12) {
        outerBezelRef.current.setAttribute('stroke', '#f97316');
        outerBezelRef.current.setAttribute('stroke-width', (3.0 + clampedOver * 1.8).toFixed(1));
      } else {
        outerBezelRef.current.setAttribute('stroke', pointerIdRef.current !== null ? '#fde047' : '#fb7185');
        outerBezelRef.current.setAttribute('stroke-width', '2.8');
      }
    }
  };

  useEffect(() => {
    lastCumulativeCcwRef.current = 0;
    glowIntensityRef.current = 0;
    setOverspeedActive((cur) => (cur ? false : cur));
    setOffTrackZone((cur) => (cur !== null ? null : cur));
    renderPinAndLag(initialAngleRadRef.current, 0, 0, 0, 0);
  }, [dazeCycleCount]);

  useEffect(() => {
    if (!onSubscribeFrame) return;
    return onSubscribeFrame((snap) => {
      if (snap.phase !== 'DAZE_REELER') return;
      const deltaCcw = Math.max(0, snap.reelerCumulativeCcwRad - lastCumulativeCcwRef.current);
      lastCumulativeCcwRef.current = snap.reelerCumulativeCcwRad;
      if (deltaCcw > 0.0001) {
        glowIntensityRef.current = Math.min(
          1,
          glowIntensityRef.current + Math.min(0.68, deltaCcw * 1.75)
        );
      } else {
        glowIntensityRef.current = Math.max(0, glowIntensityRef.current - 0.055);
      }
      const nextOver = snap.reelerOverSpeedRatio > 0.18;
      setOverspeedActive((cur) => (cur === nextOver ? cur : nextOver));
      renderPinAndLag(
        snap.reelerPinAngleRad,
        glowIntensityRef.current,
        snap.reelerLagDeltaRad,
        snap.reelerOverSpeedRatio,
        snap.reelerSpeedLimitPulseSeq
      );
    });
  }, [onSubscribeFrame]);

  const computeSampleCoords = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const radius = Math.max(16, (rect.width * RAIL_RADIUS) / SVG_SIZE);
    return { dx, dy, radius };
  };

  const releasePointer = (captureTarget?: Element | null) => {
    const activeId = pointerIdRef.current;
    if (activeId === null) return;
    pointerIdRef.current = null;
    if (captureTarget) {
      try {
        captureTarget.releasePointerCapture(activeId);
      } catch {
        // Ignore synthetic release errors
      }
    }
    setDragging(false);
    setOverspeedActive(false);
    onDragEndRef.current?.();
  };

  useEffect(() => {
    const handleBlur = () => releasePointer();
    const handleVisibility = () => {
      if (document.hidden) releasePointer();
    };
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('visibilitychange', handleVisibility);
      if (offTrackFlashTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(offTrackFlashTimerRef.current);
      }
      releasePointer();
    };
  }, []);

  const normInitRad = normalizeAngle0To2Pi(initialAngleRad);
  const initialPt = ccwAngleToRailPoint(normInitRad, CENTER, CENTER, RAIL_RADIUS);
  const initialCcwDeg = -(normInitRad * 180) / Math.PI;

  return (
    <div
      ref={containerRef}
      data-testid="fishing-reeler-control"
      data-track-confined="true"
      data-on-track={dragging ? 'true' : 'false'}
      data-off-track-zone={offTrackZone ?? 'none'}
      role="slider"
      aria-label="Counterclockwise Mechanical Fishing Reel"
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round((normInitRad * 180) / Math.PI)}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.preventDefault();
        openingFrameTick();
        if (pointerIdRef.current !== null) return;
        const coords = computeSampleCoords(e.clientX, e.clientY);
        if (!coords) return;

        // STRICT REELER TRACK CONFINEMENT SAFEGUARD:
        // Only allow drag initiation if the finger lands inside the circular Reeler track corridor!
        const trackHit = isPointerOnReelerTrack(coords.dx, coords.dy, coords.radius);
        if (!trackHit.onTrack) {
          triggerOffTrackFlash(trackHit.zone === 'hollow_center' ? 'hollow_center' : 'outside_track');
          onDragBeginRef.current?.(coords);
          return;
        }

        setOffTrackZone(null);
        pointerIdRef.current = e.pointerId;
        lastSampleTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic pointer capture failure
        }
        onDragBeginRef.current?.(coords);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        const coords = computeSampleCoords(e.clientX, e.clientY);
        if (!coords) return;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const dtSec = (now - lastSampleTsRef.current) / 1000;
        if (!(dtSec > 0)) return;
        lastSampleTsRef.current = now;

        // Forward sample to math engine (which rejects off-track movement with 0 damage)
        onPointerSampleRef.current({
          ...coords,
          dtSec,
        });

        // STRICT REELER TRACK CONFINEMENT SAFEGUARD:
        // If the dragging finger wanders inside the center hub OR outside the outer track rim,
        // immediately disengage the drag so the player must stay on the circular track!
        const trackHit = isPointerOnReelerTrack(coords.dx, coords.dy, coords.radius);
        if (!trackHit.onTrack) {
          triggerOffTrackFlash(trackHit.zone === 'hollow_center' ? 'hollow_center' : 'outside_track');
          releasePointer(e.currentTarget);
        }
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        releasePointer(e.currentTarget);
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        releasePointer(e.currentTarget);
      }}
      onLostPointerCapture={() => {
        releasePointer();
      }}
      className={`fishing-reeler-morph-in relative w-[min(clamp(224px,60vw,272px),50dvh)] aspect-square flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing ${
        overspeedActive ? 'fishing-reeler-overspeed' : dragging ? 'scale-[1.02]' : ''
      } transition-transform duration-100`}
    >
      {/* Diegetic Glowing Red-Hot Friction Brake Caliper & Spark Assembly (replaces "MAX PACE" text) */}
      {overspeedActive && (
        <div
          data-testid="fishing-reeler-max-pace"
          aria-label="Maximum Reel Pace Limiter Active"
          className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center"
        >
          <svg
            viewBox="0 0 60 22"
            width={66}
            height={24}
            shapeRendering="crispEdges"
            className="drop-shadow-[0_3px_0_rgba(2,6,16,0.92)]"
          >
            {/* Left & Right Tangential Friction Sparks */}
            <rect x="2" y="7" width="4" height="3" fill="#fef08a" />
            <rect x="7" y="3" width="3" height="3" fill="#fb923c" />
            <rect x="6" y="13" width="3" height="3" fill="#ef4444" />
            <rect x="54" y="7" width="4" height="3" fill="#fef08a" />
            <rect x="50" y="3" width="3" height="3" fill="#fb923c" />
            <rect x="51" y="13" width="3" height="3" fill="#ef4444" />
            {/* Glowing Red-Hot Mechanical Brake Shoe Caliper clamping top rim */}
            <rect x="13" y="3" width="34" height="14" fill="#050b14" />
            <rect x="15" y="5" width="30" height="10" fill="#991b1b" />
            <rect x="17" y="6" width="26" height="4" fill="#f97316" />
            <rect x="21" y="7" width="18" height="2" fill="#fef08a" />
            {/* Brake Shoe Clamp Teeth */}
            <rect x="16" y="15" width="5" height="4" fill="#fb923c" />
            <rect x="27" y="15" width="6" height="4" fill="#fde047" />
            <rect x="39" y="15" width="5" height="4" fill="#fb923c" />
          </svg>
        </div>
      )}
      <svg
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        className="w-full h-full overflow-visible drop-shadow-[0_14px_26px_rgba(2,10,24,0.72)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="reelerHousingBezelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1b5478" stopOpacity="0.92" />
            <stop offset="38%" stopColor="#0b2d4a" stopOpacity="0.94" />
            <stop offset="72%" stopColor="#071b33" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#040f20" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="reelerBrassFlangeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a5f3fc" />
            <stop offset="48%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0e7490" />
          </linearGradient>
          <radialGradient id="reelerBraidedLineGrad" cx="50%" cy="50%" r="50%">
            <stop offset="46%" stopColor="#031224" stopOpacity="0" />
            <stop offset="58%" stopColor="#0e4a69" stopOpacity="0.9" />
            <stop offset="74%" stopColor="#06b6d4" stopOpacity="0.88" />
            <stop offset="88%" stopColor="#67e8f9" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#082f49" stopOpacity="0.96" />
          </radialGradient>
          <linearGradient id="reelerGlowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f472b6" stopOpacity="0.3" />
            <stop offset="48%" stopColor="#38bdf8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#fef08a" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="reelerCrankArmGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7bb4d4" />
            <stop offset="50%" stopColor="#e6f7ff" />
            <stop offset="100%" stopColor="#265476" />
          </linearGradient>
          <radialGradient id="reelerPinGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="38%" stopColor="#fde047" />
            <stop offset="78%" stopColor="#f472b6" />
            <stop offset="100%" stopColor="#831843" />
          </radialGradient>
        </defs>

        {/* 1. Outer Frosted Abyssal Sea-Glass Housing & Reef-Metal Gear Notches */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS}
          fill="none"
          stroke="url(#reelerHousingBezelGrad)"
          strokeWidth={36}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS + 14.5}
          fill="none"
          stroke="#cffafe"
          strokeOpacity={0.22}
          strokeWidth={1.6}
        />
        {GEAR_NOTCH_ANGLES.map((deg) => (
          <g key={`notch-${deg}`} transform={`rotate(${deg} ${CENTER} ${CENTER})`}>
            <rect
              x={CENTER - 4.2}
              y={CENTER - RAIL_RADIUS - 20.5}
              width={8.4}
              height={4.4}
              rx={1.5}
              fill="#67a8c9"
              stroke="#041224"
              strokeWidth={1.1}
            />
          </g>
        ))}

        {/* Outer Luminous Sea-Glass Bezel Rim (shifts orange-red under overspeed or off-track rejection) */}
        <circle
          ref={outerBezelRef}
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS + 17.5}
          fill="none"
          stroke={
            offTrackZone === 'outside_track'
              ? '#ef4444'
              : dragging
                ? '#fde047'
                : '#f472b6'
          }
          strokeWidth={offTrackZone === 'outside_track' ? 3.8 : 2.8}
          strokeOpacity={0.92}
        />

        {/* Strict Track Confinement Boundary Rings (illuminate when dragging or when an off-track tap is rejected) */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={OUTER_TRACK_BOUND_R}
          fill="none"
          stroke={offTrackZone === 'outside_track' ? '#ef4444' : '#67e8f9'}
          strokeOpacity={offTrackZone === 'outside_track' ? 0.92 : dragging ? 0.42 : 0.18}
          strokeWidth={offTrackZone === 'outside_track' ? 2.2 : 1.2}
          strokeDasharray="4 4"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_TRACK_BOUND_R}
          fill="none"
          stroke={offTrackZone === 'hollow_center' ? '#ef4444' : '#fde047'}
          strokeOpacity={offTrackZone === 'hollow_center' ? 0.95 : dragging ? 0.58 : 0.28}
          strokeWidth={offTrackZone === 'hollow_center' ? 2.4 : 1.4}
          strokeDasharray="3 3"
        />

        {/* 2. Enlarged Spinning Bioluminescent Braided Line Spool Drum & Ventilated Rotor Wheel */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS - 18}
          fill="none"
          stroke="url(#reelerBraidedLineGrad)"
          strokeWidth={16}
        />

        <g
          ref={spoolRotorGroupRef}
          transform={`rotate(${(initialCcwDeg * 1.5).toFixed(2)} ${CENTER} ${CENTER})`}
        >
          {/* Spinning Bioluminescent Line Spool Rings */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RAIL_RADIUS - 15}
            fill="none"
            stroke="#a5f3fc"
            strokeOpacity={0.56}
            strokeWidth={1.6}
            strokeDasharray="4 3"
          />
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RAIL_RADIUS - 21}
            fill="none"
            stroke="#5eead4"
            strokeOpacity={0.44}
            strokeWidth={1.5}
            strokeDasharray="3 4"
          />
          {/* Inner Spinning Rotor Support Ring */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RAIL_RADIUS - 34}
            fill="none"
            stroke="#38779c"
            strokeWidth={3.2}
          />
          {SPOOL_SPOKE_ANGLES.map((deg) => (
            <g key={`spoke-${deg}`} transform={`rotate(${deg} ${CENTER} ${CENTER})`}>
              {/* Wide Tapered Ventilated Rotor Blade */}
              <polygon
                points={`${CENTER - 4.2},${CENTER - 25} ${CENTER - 2.6},${CENTER - (RAIL_RADIUS - 14)} ${CENTER + 2.6},${CENTER - (RAIL_RADIUS - 14)} ${CENTER + 4.2},${CENTER - 25}`}
                fill="#18496b"
                stroke="#061d33"
                strokeWidth={1}
              />
              <line
                x1={CENTER}
                y1={CENTER - 26}
                x2={CENTER}
                y2={CENTER - (RAIL_RADIUS - 16)}
                stroke="#bae6fd"
                strokeOpacity={0.75}
                strokeWidth={1.6}
              />
              {/* Peripheral Bioluminescent Pearl Rotor Lug */}
              <rect
                x={CENTER - 3.5}
                y={CENTER - (RAIL_RADIUS - 11)}
                width={7}
                height={5}
                rx={1.5}
                fill="#67e8f9"
                stroke="#083344"
                strokeWidth={0.9}
              />
            </g>
          ))}
        </g>

        <circle
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS - 11}
          fill="none"
          stroke="url(#reelerBrassFlangeGrad)"
          strokeWidth={3}
        />

        {/* 3. Recessed Circular Crank Rail Groove (The Confined Drag Track) */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS}
          fill="none"
          stroke="rgba(2, 10, 22, 0.92)"
          strokeWidth={19}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RAIL_RADIUS}
          fill="none"
          stroke={dragging ? '#fde047' : '#67e8f9'}
          strokeOpacity={dragging ? 0.68 : 0.36}
          strokeWidth={2.5}
          strokeDasharray="5 6"
        />

        {/* 4 Luminous Counterclockwise Chevrons embedded directly inside the circular track */}
        {CCW_TRACK_CHEVRON_ANGLES.map((deg) => (
          <g key={`ccw-chevron-${deg}`} transform={`rotate(${deg} ${CENTER} ${CENTER})`}>
            <path
              d={`M ${CENTER + 6} ${CENTER - RAIL_RADIUS - 4.5} L ${CENTER - 4} ${CENTER - RAIL_RADIUS} L ${CENTER + 6} ${CENTER - RAIL_RADIUS + 4.5}`}
              fill="none"
              stroke={dragging ? '#fef08a' : '#a5f3fc'}
              strokeOpacity={dragging ? 0.96 : 0.78}
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ))}

        {/* 12 o'clock Pearl Calibration Notch */}
        <rect
          x={CENTER - 2}
          y={CENTER - RAIL_RADIUS - 15}
          width={4}
          height={10}
          rx={2}
          fill="#a5f3fc"
        />

        {/* 4. Accepted Counterclockwise Rotation Torque Trail */}
        <path
          ref={glowPathRef}
          d=""
          fill="none"
          stroke="url(#reelerGlowGrad)"
          strokeWidth={14}
          strokeLinecap="round"
          opacity={0}
        />

        {/* 4b. Elastic Lag-Behind Resistance Arc (Pin -> Ghost Pointer when overspeeding) */}
        <path
          ref={lagArcPathRef}
          d=""
          fill="none"
          stroke="#fb923c"
          strokeWidth={5.5}
          strokeDasharray="5 3"
          strokeLinecap="round"
          opacity={0}
        />

        {/* 5. Enlarged Heavy-Duty Pearlescent Reef-Metal Crank Arm & Counterweight */}
        <g
          ref={crankArmGroupRef}
          transform={`rotate(${initialCcwDeg.toFixed(2)} ${CENTER} ${CENTER})`}
        >
          {/* Drop Shadow for Main Crank Arm & Counterweight Tail */}
          <path
            d={`M ${CENTER - 9} ${CENTER + 34} L ${CENTER - 9.5} ${CENTER - 22} L ${CENTER - 6.5} ${CENTER - RAIL_RADIUS} L ${CENTER + 6.5} ${CENTER - RAIL_RADIUS} L ${CENTER + 9.5} ${CENTER - 22} L ${CENTER + 9} ${CENTER + 34} Z`}
            fill="#020817"
            fillOpacity={0.74}
            transform="translate(2, 2.5)"
          />
          {/* Opposite Counterweight Balance Lobe */}
          <path
            d={`M ${CENTER - 8.5} ${CENTER + 20} L ${CENTER - 11} ${CENTER + 36} L ${CENTER + 11} ${CENTER + 36} L ${CENTER + 8.5} ${CENTER + 20} Z`}
            fill="url(#reelerCrankArmGrad)"
            stroke="#0f3452"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <rect
            x={CENTER - 5}
            y={CENTER + 27}
            width={10}
            height={5}
            rx={1.5}
            fill="#38bdf8"
            stroke="#082f49"
            strokeWidth={1}
          />
          {/* Rotating Outer Hub Collar */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={29}
            fill="none"
            stroke="#7dd3fc"
            strokeOpacity={0.55}
            strokeWidth={2.2}
            strokeDasharray="8 6"
          />
          {/* Primary Forged Reef-Metal Crank Throw Arm */}
          <path
            d={`M ${CENTER - 9.5} ${CENTER - 22} L ${CENTER - 6.5} ${CENTER - RAIL_RADIUS} L ${CENTER + 6.5} ${CENTER - RAIL_RADIUS} L ${CENTER + 9.5} ${CENTER - 22} Z`}
            fill="url(#reelerCrankArmGrad)"
            stroke="#0f3452"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          {/* Recessed Luminous Lightening Slot & Structural Rivets */}
          <rect
            x={CENTER - 2.5}
            y={CENTER - RAIL_RADIUS + 14}
            width={5}
            height={28}
            rx={2}
            fill="#061e36"
            stroke="#a5f3fc"
            strokeWidth={0.9}
          />
          <circle cx={CENTER - 4.8} cy={CENTER - 31.5} r={1.4} fill="#1e496b" />
          <circle cx={CENTER + 4.8} cy={CENTER - 31.5} r={1.4} fill="#1e496b" />
        </g>

        {/* 6. Diegetic Center Abyssal Sea-Glass Hub & Engraved Counterclockwise Arrow */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={26}
          fill="rgba(5, 22, 42, 0.92)"
          stroke={offTrackZone === 'hollow_center' ? '#ef4444' : 'url(#reelerBrassFlangeGrad)'}
          strokeWidth={2.8}
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={20.5}
          fill="none"
          stroke="#67e8f9"
          strokeOpacity={0.42}
          strokeWidth={1.3}
          strokeDasharray="3 3"
        />
        {/* Luminous Counterclockwise Rotational Emblem inside Center Hub */}
        <path
          d={`M ${CENTER + 10} ${CENTER - 7} A 12 12 0 1 0 ${CENTER + 11} ${CENTER + 6}`}
          fill="none"
          stroke="#fde047"
          strokeWidth={2.6}
          strokeLinecap="round"
        />
        <polygon
          points={`${CENTER + 4.5},${CENTER - 13.5} ${CENTER + 13.5},${CENTER - 11} ${CENTER + 11},${CENTER - 2.5}`}
          fill="#fef08a"
        />
        {/* Center Pearlescent Spindle Core */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={5.2}
          fill="#38bdf8"
          stroke="#041529"
          strokeWidth={1.2}
        />
        <circle cx={CENTER} cy={CENTER} r={2.4} fill="#ffffff" />

        {/* 6b. Ghost Pointer Target Marker on Rail when Crank Pin lags behind */}
        <g ref={ghostPinGroupRef} opacity={0} pointerEvents="none">
          <circle
            cx={0}
            cy={0}
            r={12}
            fill="rgba(251, 146, 60, 0.28)"
            stroke="#fdba74"
            strokeWidth={2}
            strokeDasharray="3 2"
          />
          <circle cx={0} cy={0} r={3} fill="#fef08a" />
        </g>

        {/* 6c. Tangential Friction Sparks emitted from Crank Pin under overspeed */}
        <g ref={sparksGroupRef} opacity={0} pointerEvents="none">
          <rect x={20} y={-17} width={6} height={6} rx={1.5} fill="#fef08a" />
          <rect x={28} y={-7} width={5} height={5} rx={1.5} fill="#fb923c" />
          <rect x={24} y={7} width={6} height={5} rx={1.5} fill="#fde047" />
          <rect x={16} y={16} width={5} height={5} rx={1.5} fill="#f43f5e" />
        </g>

        {/* 7. Enlarged Draggable Mechanical Reel Crank Handle Knob (constrained strictly to accepted angle) */}
        <g
          ref={pinGroupRef}
          data-testid="fishing-reeler-pin"
          transform={`translate(${initialPt.x.toFixed(2)} ${initialPt.y.toFixed(2)})`}
        >
          <circle
            cx={0}
            cy={0}
            r={dragging ? 27 : 22}
            fill={
              overspeedActive
                ? 'rgba(249, 115, 22, 0.44)'
                : dragging
                  ? 'rgba(254, 240, 138, 0.36)'
                  : 'rgba(244, 114, 182, 0.24)'
            }
          />
          <circle
            cx={0}
            cy={0}
            r={19.5}
            fill="url(#reelerPinGrad)"
            stroke={overspeedActive ? '#fb923c' : '#fef08a'}
            strokeWidth={2.8}
          />
          <circle
            cx={0}
            cy={0}
            r={13.5}
            fill="none"
            stroke="#500724"
            strokeOpacity={0.55}
            strokeWidth={1.9}
            strokeDasharray="3.5 2.5"
          />
          <circle cx={0} cy={0} r={4.8} fill="#f8fafc" stroke="#0f3452" strokeWidth={1.2} />
          <circle cx={-4.5} cy={-4.5} r={2.2} fill="#ffffff" fillOpacity={0.85} />
        </g>
      </svg>
    </div>
  );
};


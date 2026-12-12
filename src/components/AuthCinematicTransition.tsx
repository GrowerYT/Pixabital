import React, { useEffect, useRef } from 'react';
import {
  computeSquarePixelGrid,
  type AuthTransitionController,
  type AuthTransitionSnapshot,
  type SquarePixelGridSpec,
} from '../game/authTransitionController.ts';

interface AuthCinematicTransitionProps {
  controller: AuthTransitionController;
  active: boolean;
  onSnapshotFrame?: (snapshot: AuthTransitionSnapshot) => void;
}

const STREAK_COUNT = 132;
const SHARD_COUNT = 26;
const MAX_HEX_CELLS = 1400;

const SKY_BANDS = [
  { stop: 0.0, color: '#030714' },
  { stop: 0.24, color: '#060d22' },
  { stop: 0.5, color: '#0a1638' },
  { stop: 0.76, color: '#10214d' },
  { stop: 0.92, color: '#152b5e' },
] as const;

// 4x4 Bayer threshold matrix (0..15) for authentic crisp pixel-art ordered dithering
const BAYER_4X4 = new Uint8Array([
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
]);

function bayerPass(x: number, y: number, coverage01: number): boolean {
  if (coverage01 <= 0.001) return false;
  if (coverage01 >= 0.999) return true;
  const threshold = BAYER_4X4[((y & 3) << 2) | (x & 3)];
  return coverage01 * 16 > threshold;
}

function easeOutCubic(t: number): number {
  const c = 1 - Math.max(0, Math.min(1, t));
  return 1 - c * c * c;
}

function easeInQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c;
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Crisp Bresenham integer pixel line (zero vector anti-aliasing blur).
 */
function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  size = 1
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  ctx.fillStyle = color;
  let guard = dx + dy + 2;
  while (guard-- > 0) {
    ctx.fillRect(ix0, iy0, size, size);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = err << 1;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/**
 * Draws a crisp regular pointy-top hexagon outline in native square-pixel coordinates.
 */
function drawPixelHexOutline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  size = 1
): void {
  if (radius < 1.5) return;
  let prevX = 0;
  let prevY = 0;
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const vx = cx + Math.cos(a) * radius;
    const vy = cy + Math.sin(a) * radius;
    if (i > 0) {
      drawPixelLine(ctx, prevX, prevY, vx, vy, color, size);
    }
    prevX = vx;
    prevY = vy;
  }
}

/**
 * Scanline-fills a regular pointy-top hexagon with optional Bayer 4x4 ordered dithering.
 */
function drawFilledPixelHex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  ditherCoverage: number,
  gw: number,
  gh: number
): void {
  if (radius < 1 || ditherCoverage <= 0.01) return;
  const halfW = radius * 0.8660254; // sqrt(3)/2
  const minY = Math.max(0, Math.ceil(cy - radius));
  const maxY = Math.min(gh - 1, Math.floor(cy + radius));
  ctx.fillStyle = color;

  const solid = ditherCoverage >= 0.99;

  for (let y = minY; y <= maxY; y++) {
    const dy = Math.abs(y - cy);
    if (dy > radius) continue;
    // Pointy-top hexagon horizontal span at offset dy
    const span = dy <= radius * 0.5 ? halfW : halfW * Math.max(0, (radius - dy) / (radius * 0.5));
    const xStart = Math.max(0, Math.floor(cx - span));
    const xEnd = Math.min(gw - 1, Math.ceil(cx + span));
    if (xEnd < xStart) continue;

    if (solid) {
      ctx.fillRect(xStart, y, xEnd - xStart + 1, 1);
    } else {
      for (let x = xStart; x <= xEnd; x++) {
        if (bayerPass(x, y, ditherCoverage)) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

function drawDitheredCosmicSky(
  ctx: CanvasRenderingContext2D,
  gw: number,
  gh: number,
  coverage01: number
): void {
  if (coverage01 <= 0.005) return;
  const solid = coverage01 >= 0.995;

  for (let y = 0; y < gh; y++) {
    const ny = y / Math.max(1, gh - 1);
    let bandIdx = 0;
    for (let b = 0; b < SKY_BANDS.length - 1; b++) {
      if (ny >= SKY_BANDS[b].stop) bandIdx = b;
    }
    const cur = SKY_BANDS[bandIdx];
    const next = SKY_BANDS[Math.min(SKY_BANDS.length - 1, bandIdx + 1)];
    const span = Math.max(0.05, next.stop - cur.stop);
    const localT = (ny - cur.stop) / span;

    if (solid) {
      ctx.fillStyle = cur.color;
      ctx.fillRect(0, y, gw, 1);
      if (next !== cur && localT > 0.7) {
        ctx.fillStyle = next.color;
        const step = localT > 0.85 ? 2 : 4;
        const offset = (y % 2) * (step >> 1);
        for (let x = offset; x < gw; x += step) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    } else {
      ctx.fillStyle = cur.color;
      for (let x = 0; x < gw; x++) {
        if (bayerPass(x, y, coverage01)) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

function drawPixelStarSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bright: boolean,
  color: string
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, 1, 1);
  if (bright) {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(ix - 1, iy, 1, 1);
    ctx.fillRect(ix + 1, iy, 1, 1);
    ctx.fillRect(ix, iy - 1, 1, 1);
    ctx.fillRect(ix, iy + 1, 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix, iy, 1, 1);
  }
}

interface PreallocatedBuffers {
  streakAngle: Float32Array;
  streakDepth: Float32Array;
  streakSpeed: Float32Array;
  streakTier: Uint8Array;
  streakPhase: Float32Array;
  shardAngle: Float32Array;
  shardRadius: Float32Array;
  shardSpeed: Float32Array;
  shardSize: Uint8Array;
  shardColor: Uint8Array;
  hexX: Float32Array;
  hexY: Float32Array;
  hexDistNorm: Float32Array;
  hexJitter: Float32Array;
  hexCount: number;
  hexRadius: number;
  hexGridW: number;
  hexGridH: number;
}

function createPreallocatedBuffers(): PreallocatedBuffers {
  const streakAngle = new Float32Array(STREAK_COUNT);
  const streakDepth = new Float32Array(STREAK_COUNT);
  const streakSpeed = new Float32Array(STREAK_COUNT);
  const streakTier = new Uint8Array(STREAK_COUNT);
  const streakPhase = new Float32Array(STREAK_COUNT);

  for (let i = 0; i < STREAK_COUNT; i++) {
    // Golden-angle quasi-random radial distribution prevents streaks clumping into spokes
    streakAngle[i] = (i * 2.399963229728653) % (Math.PI * 2);
    streakDepth[i] = ((i * 73 + 19) % 1000) / 1000;
    const tier = i % 13 === 0 ? 3 : i % 3 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
    streakTier[i] = tier;
    streakSpeed[i] = tier === 2 ? 1.38 : tier === 3 ? 1.18 : tier === 1 ? 0.94 : 0.62;
    streakPhase[i] = ((i * 197 + 41) % 628) / 100;
  }

  const shardAngle = new Float32Array(SHARD_COUNT);
  const shardRadius = new Float32Array(SHARD_COUNT);
  const shardSpeed = new Float32Array(SHARD_COUNT);
  const shardSize = new Uint8Array(SHARD_COUNT);
  const shardColor = new Uint8Array(SHARD_COUNT);

  for (let i = 0; i < SHARD_COUNT; i++) {
    shardAngle[i] = (i * 2.399963229728653 + 0.45) % (Math.PI * 2);
    shardRadius[i] = ((i * 89 + 13) % 1000) / 1000;
    shardSpeed[i] = 0.55 + ((i * 37) % 10) * 0.08;
    shardSize[i] = i % 3 === 0 ? 3 : 2;
    shardColor[i] = i % 4;
  }

  return {
    streakAngle,
    streakDepth,
    streakSpeed,
    streakTier,
    streakPhase,
    shardAngle,
    shardRadius,
    shardSpeed,
    shardSize,
    shardColor,
    hexX: new Float32Array(MAX_HEX_CELLS),
    hexY: new Float32Array(MAX_HEX_CELLS),
    hexDistNorm: new Float32Array(MAX_HEX_CELLS),
    hexJitter: new Float32Array(MAX_HEX_CELLS),
    hexCount: 0,
    hexRadius: 12,
    hexGridW: 0,
    hexGridH: 0,
  };
}

/**
 * Recomputes the regular pointy-top hexagonal lattice inside preallocated typed arrays
 * strictly when viewport grid dimensions change (zero per-frame allocations).
 */
function syncHexLattice(buf: PreallocatedBuffers, gw: number, gh: number): void {
  if (buf.hexGridW === gw && buf.hexGridH === gh && buf.hexCount > 0) return;

  const cx = gw * 0.5;
  const cy = gh * 0.5;
  const maxDist = Math.max(1, Math.hypot(cx, cy));

  // Choose regular hex radius proportional to short axis so ~7-11 cells span across portrait/landscape
  const hexR = Math.max(8, Math.min(18, Math.round(Math.min(gw, gh) / 11)));
  const colStep = Math.sqrt(3) * hexR;
  const rowStep = 1.5 * hexR;

  let count = 0;
  const rows = Math.ceil(gh / rowStep) + 3;
  const cols = Math.ceil(gw / colStep) + 3;

  for (let r = -1; r <= rows && count < MAX_HEX_CELLS; r++) {
    const py = r * rowStep;
    const xOffset = (r & 1) !== 0 ? colStep * 0.5 : 0;
    for (let c = -1; c <= cols && count < MAX_HEX_CELLS; c++) {
      const px = c * colStep + xOffset;
      if (px < -hexR * 1.4 || px > gw + hexR * 1.4 || py < -hexR * 1.4 || py > gh + hexR * 1.4) {
        continue;
      }
      buf.hexX[count] = px;
      buf.hexY[count] = py;
      buf.hexDistNorm[count] = Math.min(1, Math.hypot(px - cx, py - cy) / maxDist);
      // Deterministic hash for crisp crystalline stagger without flicker
      buf.hexJitter[count] = (((r * 73 + c * 151) & 255) / 255);
      count++;
    }
  }

  buf.hexCount = count;
  buf.hexRadius = hexR;
  buf.hexGridW = gw;
  buf.hexGridH = gh;
}

const STREAK_TIER_COLORS = [
  ['#36628f', '#5aa3dc'], // far slate-blue
  ['#6366f1', '#a78bfa'], // mid indigo-violet
  ['#38bdf8', '#e0f2fe'], // near starlight cyan
  ['#f5b942', '#fde047'], // rare star-spark gold
] as const;

const SHARD_COLORS = ['#38bdf8', '#818cf8', '#c084fc', '#67e8f9'] as const;

export const AuthCinematicTransition: React.FC<AuthCinematicTransitionProps> = ({
  controller,
  active,
  onSnapshotFrame,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const buffersRef = useRef<PreallocatedBuffers | null>(null);
  const onSnapshotFrameRef = useRef(onSnapshotFrame);
  onSnapshotFrameRef.current = onSnapshotFrame;

  // Block keyboard input (Enter/Space/Tab/shortcuts) while transition is active
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const blockKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKey, { capture: true });
    window.addEventListener('keyup', blockKey, { capture: true });
    return () => {
      window.removeEventListener('keydown', blockKey, { capture: true });
      window.removeEventListener('keyup', blockKey, { capture: true });
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!buffersRef.current) {
      buffersRef.current = createPreallocatedBuffers();
    }
    const buf = buffersRef.current;

    let gridSpec: SquarePixelGridSpec = computeSquarePixelGrid(
      window.innerWidth || 360,
      window.innerHeight || 640,
      240
    );

    const syncCanvasDimensions = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(160, Math.round(rect.width || window.innerWidth || 360));
      const cssH = Math.max(160, Math.round(rect.height || window.innerHeight || 640));
      gridSpec = computeSquarePixelGrid(cssW, cssH, 240);
      if (canvas.width !== gridSpec.gridW) canvas.width = gridSpec.gridW;
      if (canvas.height !== gridSpec.gridH) canvas.height = gridSpec.gridH;
      ctx.imageSmoothingEnabled = false;
      syncHexLattice(buf, gridSpec.gridW, gridSpec.gridH);
    };

    syncCanvasDimensions();

    let resizeObserver: ResizeObserver | null = null;
    const handleWindowResize = () => syncCanvasDimensions();

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncCanvasDimensions());
      resizeObserver.observe(canvas);
    }
    window.addEventListener('resize', handleWindowResize, { passive: true });
    window.addEventListener('orientationchange', handleWindowResize, { passive: true });

    let rafId = 0;
    let warpTimeSec = 0;
    let tunnelRibOffset = 0;
    let disposed = false;

    const renderFrame = (snap: AuthTransitionSnapshot) => {
      const gw = gridSpec.gridW;
      const gh = gridSpec.gridH;
      const cx = gridSpec.centerX;
      const cy = gridSpec.centerY;
      const maxR = Math.hypot(cx, cy) + 8;
      const dtSec = snap.visualDtMs * 0.001;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, gw, gh);

      const { phase, phaseProgress, reducedMotion } = snap;
      if (phase === 'idle' || phase === 'completed') return;

      // ------------------------------------------------------------------
      // REDUCED-MOTION PRESENTATION (~750ms)
      // Calm ordered-dither cosmic cross-dissolve + restrained hex aperture
      // ------------------------------------------------------------------
      if (reducedMotion) {
        warpTimeSec += dtSec;

        if (
          phase === 'launching' ||
          phase === 'accelerating' ||
          phase === 'high_speed_hold' ||
          phase === 'decelerating' ||
          phase === 'mounting_hub'
        ) {
          const veilCoverage =
            phase === 'launching'
              ? easeOutCubic(phaseProgress) * 0.72
              : phase === 'accelerating'
                ? 0.72 + phaseProgress * 0.28
                : 1.0;

          drawDitheredCosmicSky(ctx, gw, gh, veilCoverage);

          // Gentle stationary twinkling Alteria pixel stars (zero radial streaking)
          for (let i = 0; i < 64; i++) {
            const ang = buf.streakAngle[i];
            const dist = (0.14 + buf.streakDepth[i] * 0.84) * maxR;
            const sx = cx + Math.cos(ang) * dist;
            const sy = cy + Math.sin(ang) * dist;
            if (sx < 1 || sx >= gw - 1 || sy < 1 || sy >= gh - 1) continue;
            const twinkle = 0.5 + 0.5 * Math.sin(warpTimeSec * 2.4 + buf.streakPhase[i]);
            if (twinkle < 0.25) continue;
            const col = STREAK_TIER_COLORS[buf.streakTier[i]][1];
            drawPixelStarSparkle(ctx, sx, sy, twinkle > 0.82 && i % 7 === 0, col);
          }

          // Calm centered hexagonal crest beacon
          const crestR = Math.round(Math.min(gw, gh) * 0.14);
          drawPixelHexOutline(ctx, cx, cy, crestR, '#38bdf8', 1);
          drawPixelHexOutline(ctx, cx, cy, Math.max(4, crestR - 4), '#818cf8', 1);
          return;
        }

        if (phase === 'second_shift') {
          // Restrained stepped hexagonal aperture reveal (preserves the second spatial shift!)
          const p = easeInOutQuad(phaseProgress);
          const hexR = buf.hexRadius;
          for (let i = 0; i < buf.hexCount; i++) {
            const cellStart = buf.hexDistNorm[i] * 0.58;
            const localT = (p - cellStart) / 0.42;
            if (localT >= 1) continue;
            const hx = buf.hexX[i];
            const hy = buf.hexY[i];
            if (localT <= 0) {
              drawFilledPixelHex(ctx, hx, hy, hexR + 0.6, '#060d22', 1, gw, gh);
              drawPixelHexOutline(ctx, hx, hy, hexR, '#1e3a5f', 1);
            } else {
              const cov = Math.max(0, 1 - localT);
              drawFilledPixelHex(ctx, hx, hy, hexR + 0.4, '#0a1638', cov, gw, gh);
              if (localT < 0.55) {
                drawPixelHexOutline(ctx, hx, hy, hexR, '#38bdf8', 1);
              }
            }
          }
          return;
        }

        if (phase === 'stabilising') {
          const edgeAlpha = (1 - easeOutCubic(phaseProgress)) * 0.35;
          drawDitheredCosmicSky(ctx, gw, gh, edgeAlpha);
          return;
        }

        if (phase === 'aborting') {
          const p = easeOutCubic(phaseProgress);
          const cov = (1 - p) * 0.72;
          drawDitheredCosmicSky(ctx, gw, gh, cov);
          if (p < 0.65) {
            drawPixelHexOutline(ctx, cx, cy, Math.round(Math.min(gw, gh) * 0.14), '#f87171', 1);
          }
          return;
        }
        return;
      }

      // ------------------------------------------------------------------
      // FULL SIX-PHASE PIXEL-ART FTL CINEMATIC
      // ------------------------------------------------------------------
      let speed = 0;
      let streakScale = 0;
      let skyCoverage = 1;
      let ribSpeed = 0;
      let isAbort = false;

      if (phase === 'launching') {
        const p = easeInQuad(phaseProgress);
        speed = 0.25 + p * 0.95;
        streakScale = 0.08 + p * 0.34;
        skyCoverage = Math.min(1, easeOutCubic(phaseProgress) * 0.92);
        ribSpeed = 0.35 + p * 0.65;
      } else if (phase === 'accelerating') {
        const p = easeInQuad(phaseProgress);
        speed = 1.2 + p * 2.55;
        streakScale = 0.42 + p * 0.95;
        skyCoverage = 1;
        ribSpeed = 1.0 + p * 2.1;
      } else if (phase === 'high_speed_hold') {
        const pulse = Math.sin(warpTimeSec * 2.6) * 0.14;
        speed = 3.75 + pulse;
        streakScale = 1.38 + pulse * 0.28;
        skyCoverage = 1;
        ribSpeed = 3.1 + pulse * 0.4;
      } else if (phase === 'decelerating') {
        const p = easeOutCubic(phaseProgress);
        speed = Math.max(0.08, 3.65 * (1 - p));
        streakScale = Math.max(0.02, 1.32 * (1 - p));
        skyCoverage = 1;
        ribSpeed = Math.max(0.05, 2.9 * (1 - p));
      } else if (phase === 'mounting_hub') {
        // 100% opaque cover while React mounts and paints the live ModeSelection Hub underneath
        speed = 0.03;
        streakScale = 0;
        skyCoverage = 1;
        ribSpeed = 0;
      } else if (phase === 'aborting') {
        isAbort = true;
        const p = easeOutCubic(phaseProgress);
        const startI = Math.max(0.35, snap.abortEntryIntensity);
        speed = -(2.4 * startI * (1 - p));
        streakScale = 0.85 * startI * (1 - p);
        skyCoverage = Math.max(0, (1 - p) * 0.92);
        ribSpeed = -1.8 * startI * (1 - p);
      }

      warpTimeSec += dtSec * (isAbort ? -1 : 1);

      // PHASE 5: SECOND SPATIAL SHIFT — HEX-LATTICE CRYSTAL FOLD & DITHERED APERTURE
      if (phase === 'second_shift') {
        const p = easeInOutQuad(phaseProgress);
        const hexR = buf.hexRadius;
        for (let i = 0; i < buf.hexCount; i++) {
          const waveStart = buf.hexDistNorm[i] * 0.52 + buf.hexJitter[i] * 0.14;
          const localT = (p - waveStart) / 0.34;
          if (localT >= 1) continue;

          const hx = buf.hexX[i];
          const hy = buf.hexY[i];

          if (localT <= 0) {
            // Unopened deep cosmic crystal tile
            const fillCol = (i & 1) === 0 ? '#060d22' : '#0a1638';
            drawFilledPixelHex(ctx, hx, hy, hexR + 0.7, fillCol, 1, gw, gh);
            drawPixelHexOutline(ctx, hx, hy, hexR, '#1f3b64', 1);
          } else {
            // Active crystalline fold wavefront: cell contracts & steps through Bayer ordered dither
            const foldScale = Math.max(0.22, 1 - localT * 0.76);
            const curR = hexR * foldScale;
            const ditherCov = Math.max(0, 1 - localT * 1.05);
            const coreColor = localT < 0.32 ? '#152b5e' : localT < 0.62 ? '#1e1b4b' : '#0b1330';
            drawFilledPixelHex(ctx, hx, hy, curR, coreColor, ditherCov, gw, gh);

            // Crystalline cyan / ice / violet rim flash along folding edges
            const rimColor =
              localT < 0.28
                ? '#e0f2fe'
                : localT < 0.58
                  ? (i % 3 === 0 ? '#a78bfa' : '#67e8f9')
                  : '#38bdf8';
            drawPixelHexOutline(ctx, hx, hy, curR, rimColor, 1);

            // Crisp corner crystal spark at peak refraction
            if (localT > 0.12 && localT < 0.45 && (i & 3) === 0) {
              ctx.fillStyle = '#fde047';
              ctx.fillRect(Math.round(hx), Math.round(hy - curR), 1, 1);
            }
          }
        }
        return;
      }

      // PHASE 6: HUB REVEAL / STABILISING
      if (phase === 'stabilising') {
        const p = easeOutCubic(phaseProgress);
        const fade = Math.max(0, 1 - p);
        if (fade <= 0.01) return;

        // Faint receding outer perimeter crystal veil & 4-point edge sparkles
        const outerR = Math.max(gw, gh) * (0.48 + p * 0.32);
        const rimAlphaSteps = fade * 0.55;
        if (rimAlphaSteps > 0.04) {
          for (let y = 0; y < gh; y += 2) {
            for (let x = 0; x < gw; x += 2) {
              const dist = Math.hypot(x - cx, y - cy);
              if (dist > outerR && bayerPass(x, y, rimAlphaSteps)) {
                ctx.fillStyle = '#060d22';
                ctx.fillRect(x, y, 2, 2);
              }
            }
          }
        }
        // Subtle dissipating focal ring shimmer
        if (fade > 0.2) {
          drawPixelHexOutline(
            ctx,
            cx,
            cy,
            Math.round(Math.min(gw, gh) * (0.36 + p * 0.34)),
            fade > 0.55 ? '#67e8f9' : '#36628f',
            1
          );
        }
        return;
      }

      // PHASES 1–4, MOUNTING_HUB, AND ABORTING
      drawDitheredCosmicSky(ctx, gw, gh, skyCoverage);

      // Stepped ordered-dither focal energy halo & slipstream glow
      if (phase === 'accelerating' || phase === 'high_speed_hold' || phase === 'launching') {
        const haloR = Math.round(
          Math.min(gw, gh) *
            (phase === 'launching' ? 0.14 + phaseProgress * 0.14 : 0.26 + Math.sin(warpTimeSec * 4) * 0.03)
        );
        const minY = Math.max(0, cy - haloR);
        const maxY = Math.min(gh - 1, cy + haloR);
        const minX = Math.max(0, cx - haloR);
        const maxX = Math.min(gw - 1, cx + haloR);
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            const d = Math.hypot(x - cx, y - cy) / Math.max(1, haloR);
            if (d > 1) continue;
            const ringCov = (1 - d) * (phase === 'launching' ? 0.45 : 0.62);
            if (bayerPass(x, y, ringCov)) {
              ctx.fillStyle = d < 0.35 ? '#38bdf8' : d < 0.68 ? '#1d4ed8' : '#312e81';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
      }

      // Perspective hexagonal tunnel ribs expanding radially from vanishing point
      if (phase !== 'mounting_hub') {
        tunnelRibOffset = (tunnelRibOffset + dtSec * ribSpeed) % 1;
        if (tunnelRibOffset < 0) tunnelRibOffset += 1;
        const ribCount = 5;
        for (let r = 0; r < ribCount; r++) {
          const z = (r / ribCount + tunnelRibOffset) % 1;
          const rad = 5 + Math.pow(z, 2.25) * maxR * 1.15;
          if (rad < 6 || rad > maxR * 1.15) continue;
          const ribColor = isAbort
            ? z > 0.55
              ? '#f87171'
              : '#7f1d1d'
            : z > 0.72
              ? '#67e8f9'
              : z > 0.42
                ? '#36628f'
                : '#1e3a5f';
          drawPixelHexOutline(ctx, cx, cy, rad, ribColor, 1);
        }
      }

      // Multi-layer depth pixel streaks & star sparkles (preallocated buffers)
      for (let i = 0; i < STREAK_COUNT; i++) {
        let d = buf.streakDepth[i] + dtSec * speed * buf.streakSpeed[i] * 0.42;
        if (d > 1) d -= Math.floor(d);
        if (d < 0) d += 1 - Math.floor(d);
        buf.streakDepth[i] = d;

        const ang = buf.streakAngle[i];
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const headR = 3 + Math.pow(d, 2.1) * maxR * 1.08;
        const hx = cx + cosA * headR;
        const hy = cy + sinA * headR;
        if (hx < -12 || hx > gw + 12 || hy < -12 || hy > gh + 12) continue;

        const tier = buf.streakTier[i];
        const tailCol = isAbort ? '#7f1d1d' : STREAK_TIER_COLORS[tier][0];
        const headCol = isAbort
          ? tier === 2
            ? '#fecaca'
            : '#f87171'
          : STREAK_TIER_COLORS[tier][1];

        const streakLen = streakScale * (4 + d * d * (tier === 2 ? 32 : tier === 1 ? 22 : 14));
        if (streakLen >= 2.2) {
          const tailR = Math.max(2, headR - streakLen);
          const tx = cx + cosA * tailR;
          const ty = cy + sinA * tailR;
          drawPixelLine(ctx, tx, ty, hx, hy, tailCol, 1);
          // Bright leading pixel head
          ctx.fillStyle = headCol;
          ctx.fillRect(Math.round(hx), Math.round(hy), tier === 2 && d > 0.65 ? 2 : 1, 1);
        } else {
          // Decelerated / mounting / early-launch crisp pixel stars
          drawPixelStarSparkle(
            ctx,
            hx,
            hy,
            (tier === 2 || tier === 3) && (phase === 'decelerating' || phase === 'mounting_hub'),
            headCol
          );
        }
      }

      // Drifting pixel crystal shards during high-speed travel
      if (phase === 'accelerating' || phase === 'high_speed_hold' || phase === 'decelerating') {
        const shardVis =
          phase === 'accelerating'
            ? phaseProgress
            : phase === 'decelerating'
              ? 1 - phaseProgress
              : 1;
        for (let i = 0; i < SHARD_COUNT; i++) {
          let sr = buf.shardRadius[i] + dtSec * speed * buf.shardSpeed[i] * 0.28;
          if (sr > 1) sr -= Math.floor(sr);
          buf.shardRadius[i] = sr;
          if (shardVis < 0.15) continue;

          const rad = 8 + sr * sr * maxR;
          const sx = Math.round(cx + Math.cos(buf.shardAngle[i]) * rad);
          const sy = Math.round(cy + Math.sin(buf.shardAngle[i]) * rad);
          if (sx < 1 || sx >= gw - 3 || sy < 1 || sy >= gh - 3) continue;
          const sz = sr > 0.55 ? buf.shardSize[i] : 1;
          ctx.fillStyle = SHARD_COLORS[buf.shardColor[i]];
          ctx.fillRect(sx, sy, sz, sz);
          if (sz >= 2) {
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(sx, sy, 1, 1);
          }
        }
      }

      // Focal Alteria hexagonal orbital ignition / alignment emblem
      if (phase === 'launching') {
        const p = easeOutCubic(phaseProgress);
        const ringR = Math.round(Math.min(gw, gh) * (0.28 - p * 0.18));
        drawPixelHexOutline(ctx, cx, cy, ringR, '#67e8f9', 1);
        drawPixelHexOutline(ctx, cx, cy, Math.max(4, ringR - 3), '#818cf8', 1);
      } else if (phase === 'decelerating' || phase === 'mounting_hub') {
        // Align and preview the exact regular hex-lattice seam right as opacity hits 100%
        const seamFade = phase === 'mounting_hub' ? 1 : Math.max(0, (phaseProgress - 0.65) / 0.35);
        if (seamFade > 0.05) {
          const hexR = buf.hexRadius;
          const seamColor = phase === 'mounting_hub' ? '#36628f' : '#1e3a5f';
          for (let i = 0; i < buf.hexCount; i++) {
            if (seamFade < 0.99 && buf.hexDistNorm[i] > seamFade) continue;
            drawPixelHexOutline(ctx, buf.hexX[i], buf.hexY[i], hexR, seamColor, 1);
          }
          // Bright center ignition hexagon locking in before aperture opens
          drawPixelHexOutline(ctx, cx, cy, hexR, '#67e8f9', 1);
        }
      } else if (phase === 'aborting') {
        // Controlled coral-crimson recoil hex pulse
        const p = easeOutCubic(phaseProgress);
        const recoilR = Math.round(Math.min(gw, gh) * (0.09 + p * 0.24));
        if (p < 0.78) {
          drawPixelHexOutline(ctx, cx, cy, recoilR, '#f87171', 1);
        }
      }
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const snap = controller.advance(nowMs);
      onSnapshotFrameRef.current?.(snap);
      renderFrame(snap);
      if (snap.isActive) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    // Paint initial launch frame immediately without waiting 16ms
    const initialSnap = controller.advance(performance.now());
    onSnapshotFrameRef.current?.(initialSnap);
    renderFrame(initialSnap);
    if (initialSnap.isActive) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('orientationchange', handleWindowResize);
    };
  }, [active, controller]);

  if (!active) return null;

  return (
    <div
      data-testid="auth-cinematic-transition"
      aria-hidden="true"
      className="fixed inset-0 z-[75] pointer-events-auto select-none overflow-hidden"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <canvas
        ref={canvasRef}
        data-testid="auth-cinematic-canvas"
        className="pixelated block w-full h-full"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};

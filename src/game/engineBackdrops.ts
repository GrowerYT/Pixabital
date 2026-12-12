import type { WorldSceneryTheme } from './catalogIds.ts';
import {
  drawAuroraHorizonBackdrop,
  drawAutumnValleyBackdrop,
  drawFrozenExpanseBackdrop,
  drawNebulaDriftBackdrop,
  drawSolarFlareBackdrop,
  type SceneryBackdropHelpers,
} from './sceneryThemeRenderers.ts';
import {
  drawCherryBlossomBackdrop,
  drawIndustrialSkylineBackdrop,
  drawRadiationZoneBackdrop,
  drawRedGiantDysonSphereBackdrop,
} from './sceneryThemeRenderersPart2.ts';

/**
 * High-Bit Pixel-Art World Backdrop Engine (PX = 2 In-World / PX = 1 UI Preview)
 * ------------------------------------------------------------------------------
 * - 50% Higher Bit-Resolution Quality: Uses `PX = 2` (1 logical texel = 2×2 screen pixels,
 *   matching the exact 30×30 -> 60×60 pixel density of world tiles) and `PX = 1` in compact UI previews.
 * - Zero "Still Frame Cuts": Static sky & deep background layers are cached at high-bit pixel-art
 *   resolution, while all moving & parallax elements (pixel clouds, mountain/crystal/pagoda ridges,
 *   flaming meteors, floating runic obelisks, sky lanterns, sakura petals, cruising starcruisers)
 *   are pre-baked as crisp pixel-art sprites and translated at continuous 60 FPS screen coordinates.
 */

const BAYER_4X4: ReadonlyArray<ReadonlyArray<number>> = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

interface CachedPixelCanvas {
  key: string;
  pw: number;
  ph: number;
  canvas: HTMLCanvasElement;
}

const staticBackdropCache = new Map<string, CachedPixelCanvas>();
const spriteCache = new Map<string, HTMLCanvasElement>();

function createPixelCanvas(pw: number, ph: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(pw));
  c.height = Math.max(1, Math.round(ph));
  return c;
}

function getOrBuildStaticLayer(
  cacheSlot: string,
  stateKey: string,
  pw: number,
  ph: number,
  builder: (pCtx: CanvasRenderingContext2D, pw: number, ph: number) => void
): HTMLCanvasElement | null {
  const fullKey = `${cacheSlot}:${stateKey}:${pw}x${ph}`;
  const existing = staticBackdropCache.get(cacheSlot);
  if (existing && existing.key === fullKey && existing.pw === pw && existing.ph === ph) {
    return existing.canvas;
  }
  const canvas = existing?.canvas ?? createPixelCanvas(pw, ph);
  if (!canvas) return null;
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = Math.max(1, pw);
    canvas.height = Math.max(1, ph);
  }
  const pCtx = canvas.getContext('2d');
  if (!pCtx) return null;
  pCtx.imageSmoothingEnabled = false;
  pCtx.clearRect(0, 0, pw, ph);
  builder(pCtx, pw, ph);
  staticBackdropCache.set(cacheSlot, { key: fullKey, pw, ph, canvas });
  return canvas;
}

function getOrBuildPixelSprite(
  key: string,
  sw: number,
  sh: number,
  builder: (sCtx: CanvasRenderingContext2D, sw: number, sh: number) => void
): HTMLCanvasElement | null {
  const fullKey = `${key}:${sw}x${sh}`;
  const existing = spriteCache.get(fullKey);
  if (existing) return existing;
  const canvas = createPixelCanvas(sw, sh);
  if (!canvas) return null;
  const sCtx = canvas.getContext('2d');
  if (!sCtx) return null;
  sCtx.imageSmoothingEnabled = false;
  sCtx.clearRect(0, 0, sw, sh);
  builder(sCtx, sw, sh);
  spriteCache.set(fullKey, canvas);
  return canvas;
}

/**
 * 50% Higher Bit-Resolution Scale:
 * - Compact UI previews (minDim <= 180): PX = 1
 * - Standard & large world viewports: PX = 2 (matches 30x30 tile -> 60x60 world pixel scale)
 */
function resolveTexelScale(w: number, h: number, overridePx?: number): number {
  if (overridePx && overridePx >= 1) return Math.max(1, Math.round(overridePx > 2 ? 2 : overridePx));
  const minDim = Math.min(w, h);
  if (minDim <= 180) return 1;
  return 2;
}

function wrapModFloat(val: number, span: number): number {
  if (span <= 0) return 0;
  return ((val % span) + span) % span;
}

/**
 * Draws a cached pixel-art sprite onto the main screen canvas at smooth 60 FPS coordinates
 * while keeping nearest-neighbor crisp pixel edges.
 */
function drawSpriteSmooth(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement | null,
  screenX: number,
  screenY: number,
  px: number
) {
  if (!sprite) return;
  ctx.drawImage(
    sprite,
    0,
    0,
    sprite.width,
    sprite.height,
    Math.round(screenX),
    Math.round(screenY),
    sprite.width * px,
    sprite.height * px
  );
}

/**
 * Horizontally tiles a cached pixel-art strip across the screen at a smooth 60 FPS parallax offset.
 */
function drawTiledStripSmooth(
  ctx: CanvasRenderingContext2D,
  strip: HTMLCanvasElement | null,
  scrollScreenX: number,
  screenY: number,
  viewportW: number,
  px: number
) {
  if (!strip) return;
  const tileScreenW = strip.width * px;
  const tileScreenH = strip.height * px;
  if (tileScreenW <= 0) return;
  const offset = wrapModFloat(scrollScreenX, tileScreenW);
  const startX = -offset;
  const iy = Math.round(screenY);
  for (let x = startX; x < viewportW; x += tileScreenW) {
    ctx.drawImage(strip, 0, 0, strip.width, strip.height, Math.round(x), iy, tileScreenW, tileScreenH);
  }
}

/**
 * Draws horizontal pixel-art sky bands with ordered 4×4 Bayer pixel dithering between adjacent stops.
 */
function drawDitheredSkyBands(
  pCtx: CanvasRenderingContext2D,
  pw: number,
  ph: number,
  palette: ReadonlyArray<string>,
  ditherRows = 10,
  maxY = ph
) {
  const bands = palette.length;
  if (bands === 0) return;
  const targetH = Math.min(ph, Math.max(1, Math.round(maxY)));
  const bandH = targetH / bands;

  for (let b = 0; b < bands; b++) {
    const y0 = Math.floor(b * bandH);
    const y1 = b === bands - 1 ? targetH : Math.floor((b + 1) * bandH);
    pCtx.fillStyle = palette[b];
    pCtx.fillRect(0, y0, pw, Math.max(1, y1 - y0));
  }

  for (let b = 0; b < bands - 1; b++) {
    const seamY = Math.floor((b + 1) * bandH);
    const halfDither = Math.max(3, Math.floor(ditherRows / 2));
    const nextColor = palette[b + 1];
    pCtx.fillStyle = nextColor;
    for (let dy = -halfDither; dy < halfDither; dy++) {
      const y = seamY + dy;
      if (y < 0 || y >= targetH) continue;
      const frac = (dy + halfDither + 0.5) / (halfDither * 2);
      const threshold = Math.floor(frac * 16);
      const bayerRow = BAYER_4X4[y & 3];
      for (let x = 0; x < pw; x++) {
        if (bayerRow[x & 3] < threshold) {
          pCtx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

/**
 * Integer scanline-rasterized stepped pixel circle/disc with optional Bayer dithered rim.
 */
function drawPixelDisc(
  pCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  ditherEdge = false
) {
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const ir = Math.max(1, Math.round(r));
  pCtx.fillStyle = color;
  const r2 = ir * ir;
  const innerR = Math.max(0, ir - 2);
  const innerR2 = innerR * innerR;

  for (let dy = -ir; dy <= ir; dy++) {
    const y = icy + dy;
    const dy2 = dy * dy;
    if (dy2 > r2) continue;
    const maxDx = Math.floor(Math.sqrt(r2 - dy2));
    if (!ditherEdge) {
      pCtx.fillRect(icx - maxDx, y, maxDx * 2 + 1, 1);
    } else {
      const innerDx = dy2 <= innerR2 ? Math.floor(Math.sqrt(innerR2 - dy2)) : -1;
      if (innerDx >= 0) {
        pCtx.fillRect(icx - innerDx, y, innerDx * 2 + 1, 1);
      }
      for (let dx = -maxDx; dx <= maxDx; dx++) {
        if (Math.abs(dx) <= innerDx) continue;
        if (((icx + dx + y) & 1) === 0) {
          pCtx.fillRect(icx + dx, y, 1, 1);
        }
      }
    }
  }
}

/**
 * Stepped integer pixel ring or elliptical arc.
 */
function drawPixelRing(
  pCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thickness: number,
  color: string,
  tiltRad = 0,
  startAngle = 0,
  endAngle = Math.PI * 2,
  dither = false
) {
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const maxR = Math.max(rx, ry) + thickness;
  const steps = Math.max(48, Math.ceil(maxR * 7.5));
  const halfThick = Math.max(0, Math.floor((thickness - 1) / 2));
  const brushSz = Math.max(1, Math.round(thickness));

  pCtx.fillStyle = color;
  let prevPx = -99999;
  let prevPy = -99999;

  for (let s = 0; s <= steps; s++) {
    const a = startAngle + ((endAngle - startAngle) * s) / steps;
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    const px = Math.round(icx + lx * cosT - ly * sinT);
    const py = Math.round(icy + lx * sinT + ly * cosT);
    if (px === prevPx && py === prevPy) continue;
    prevPx = px;
    prevPy = py;
    if (dither && ((px + py) & 1) !== 0) continue;
    pCtx.fillRect(px - halfThick, py - halfThick, brushSz, brushSz);
  }
}

/**
 * Bresenham integer pixel line drawer.
 */
function drawPixelLine(
  pCtx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
  dither = false
) {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const sx = ix0 < ix1 ? 1 : -1;
  const dy = -Math.abs(iy1 - iy0);
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx + dy;
  const sz = Math.max(1, Math.round(thickness));
  const offset = Math.floor((sz - 1) / 2);

  pCtx.fillStyle = color;
  let guard = 0;
  while (guard++ < 2048) {
    if (!dither || ((ix0 + iy0) & 1) === 0) {
      pCtx.fillRect(ix0 - offset, iy0 - offset, sz, sz);
    }
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ix0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/**
 * High-detail stepped pixel mountain peak with ridge spine, dithered slope shading, and snow/highlight cap.
 */
function drawPixelMountainPeak(
  pCtx: CanvasRenderingContext2D,
  peakX: number,
  peakY: number,
  baseY: number,
  leftSpan: number,
  rightSpan: number,
  litColor: string,
  midColor: string,
  shadowColor: string,
  ridgeHighlightColor?: string,
  snowCapRows = 0
) {
  const pX = Math.round(peakX);
  const pY = Math.round(peakY);
  const bY = Math.round(baseY);
  const h = bY - pY;
  if (h <= 0) return;

  for (let row = 0; row < h; row++) {
    const y = pY + row;
    const frac = row / Math.max(1, h);
    const xLeft = pX - Math.round(frac * leftSpan);
    const xRight = pX + Math.round(frac * rightSpan);
    const ridgeX = pX + Math.round(Math.sin(row * 0.25) * 2);

    if (row < snowCapRows) {
      pCtx.fillStyle = ridgeHighlightColor ?? '#f8fafc';
      pCtx.fillRect(xLeft, y, Math.max(1, ridgeX - xLeft + 1), 1);
      pCtx.fillStyle = litColor;
      pCtx.fillRect(ridgeX + 1, y, Math.max(0, xRight - ridgeX), 1);
    } else {
      const leftW = Math.max(1, ridgeX - xLeft + 1);
      pCtx.fillStyle = litColor;
      pCtx.fillRect(xLeft, y, leftW, 1);
      // Midtone transition band near central spine
      const midW = Math.max(1, Math.floor(leftW * 0.35));
      pCtx.fillStyle = midColor;
      pCtx.fillRect(ridgeX - midW + 1, y, midW, 1);
      // Shadowed eastern slope
      pCtx.fillStyle = shadowColor;
      pCtx.fillRect(ridgeX + 1, y, Math.max(0, xRight - ridgeX), 1);
      if (ridgeHighlightColor) {
        pCtx.fillStyle = ridgeHighlightColor;
        pCtx.fillRect(xLeft, y, 1, 1);
        pCtx.fillRect(ridgeX, y, 1, 1);
      }
    }
  }
}

/**
 * Builds a high-detail 4-shade sculpted pixel-art cloud sprite for smooth 60 FPS drifting.
 */
function getPixelCloudSprite(
  variant: number,
  topCol: string,
  upperCol: string,
  midCol: string,
  shadowCol: string
): HTMLCanvasElement | null {
  const sw = 44 + (variant % 3) * 10;
  const sh = 18;
  return getOrBuildPixelSprite(
    `cloud_${variant}_${topCol}_${midCol}_${shadowCol}`,
    sw,
    sh,
    (sCtx, w, h) => {
      const baseY = h - 5;
      // Under-shadow base
      sCtx.fillStyle = shadowCol;
      sCtx.fillRect(4, baseY + 2, w - 8, 3);
      // Lower cloud body
      sCtx.fillStyle = midCol;
      sCtx.fillRect(2, baseY - 2, w - 4, 5);
      // Upper sculpted puffs
      const p1X = Math.round(w * 0.16);
      const p1W = Math.round(w * 0.62);
      const p2X = Math.round(w * 0.28);
      const p2W = Math.round(w * 0.36);
      sCtx.fillStyle = upperCol;
      sCtx.fillRect(p1X, baseY - 6, p1W, 5);
      sCtx.fillRect(p2X, baseY - 10, p2W, 5);
      // 1-texel crisp sunlit top rims
      sCtx.fillStyle = topCol;
      sCtx.fillRect(p2X + 1, baseY - 11, p2W - 2, 2);
      sCtx.fillRect(p1X + 1, baseY - 7, Math.round(w * 0.14), 1);
      sCtx.fillRect(p2X + p2W, baseY - 7, Math.round(w * 0.12), 1);
      sCtx.fillRect(3, baseY - 3, Math.round(w * 0.14), 1);
    }
  );
}

// ============================================================================
// TITLE SCREEN & NEXUS BACKDROPS (HIGH-BIT PIXEL ART + SMOOTH 60 FPS MOTION)
// ============================================================================

export function drawTitleStarryNightBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number
) {
  const px = resolveTexelScale(w, h);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const staticLayer = getOrBuildStaticLayer('title_starry_hi', 'v3', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#020410', '#05091d', '#08102b', '#0c173b', '#11204d', '#16295c', '#101d42', '#080f26'],
      10
    );
    drawPixelDisc(sCtx, sw * 0.24, sh * 0.28, Math.round(sw * 0.13), '#132761', true);
    drawPixelDisc(sCtx, sw * 0.68, sh * 0.24, Math.round(sw * 0.15), '#201a5e', true);

    // High-bit pixel ringed exoplanet
    const plX = Math.round(sw * 0.8);
    const plY = Math.round(sh * 0.23);
    const plR = Math.max(12, Math.round(Math.min(sw, sh) * 0.085));
    drawPixelRing(sCtx, plX, plY, plR * 1.95, plR * 0.48, 2, '#4f46e5', -0.28, Math.PI, Math.PI * 2);
    drawPixelDisc(sCtx, plX, plY, plR, '#1e3a8a');
    drawPixelDisc(sCtx, plX - 2, plY - 2, Math.max(3, plR - 3), '#2563eb');
    drawPixelDisc(sCtx, plX - Math.round(plR * 0.35), plY - Math.round(plR * 0.35), Math.max(2, Math.round(plR * 0.45)), '#67e8f9', true);
    drawPixelRing(sCtx, plX, plY, plR * 1.95, plR * 0.48, 2, '#7dd3fc', -0.28, 0, Math.PI);
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  // Smooth twinkling pixel starfield
  for (let i = 0; i < 95; i++) {
    const sx = Math.round(((((i * 197 + 53) % 997) / 997) * w - t * (4 + (i % 3) * 4) + w * 10) % w);
    const sy = Math.round((((i * 313 + 97) % 991) / 991) * (h * 0.8));
    const pulse = 0.5 + 0.5 * Math.sin(t * (1.8 + (i % 4) * 0.4) + i * 1.3);
    if (pulse < 0.22) continue;
    ctx.fillStyle =
      i % 7 === 0 ? '#7dd3fc' : i % 11 === 0 ? '#d8b4fe' : i % 13 === 0 ? '#fef08a' : '#f1f5f9';
    ctx.fillRect(sx, sy, px, px);
    if (i % 14 === 0 && pulse > 0.78) {
      ctx.fillRect(sx - px, sy, px * 3, px);
      ctx.fillRect(sx, sy - px, px, px * 3);
    }
  }

  // Smooth 60 FPS floating pixel sky-islands
  const islandSprite = getOrBuildPixelSprite('title_sky_island', 44, 32, (sCtx) => {
    sCtx.fillStyle = '#0c1636';
    sCtx.fillRect(2, 16, 40, 5);
    sCtx.fillRect(6, 21, 32, 4);
    sCtx.fillRect(12, 25, 20, 4);
    sCtx.fillStyle = '#38bdf8';
    sCtx.fillRect(3, 16, 38, 1);
    sCtx.fillStyle = '#070e24';
    sCtx.fillRect(18, 4, 8, 12);
    sCtx.fillRect(21, 1, 2, 3);
    sCtx.fillStyle = '#67e8f9';
    sCtx.fillRect(21, 0, 2, 1);
    sCtx.fillStyle = '#c084fc';
    sCtx.fillRect(20, 7, 1, 2);
    sCtx.fillRect(23, 10, 1, 2);
  });

  const span = w + 180;
  for (let i = 0; i < 6; i++) {
    const ix = wrapModFloat(i * (span / 6) - t * 14, span) - 90;
    const iy = h * 0.74 + (i % 2 === 0 ? -14 : 6) + Math.sin(t * 1.1 + i) * 5;
    drawSpriteSmooth(ctx, islandSprite, ix, iy, px);
  }

  ctx.restore();
}

export function drawNexusHyperspaceBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number
) {
  const px = resolveTexelScale(w, h);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const timeSec = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const staticLayer = getOrBuildStaticLayer('nexus_hyperspace_hi', 'v3', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#05020f', '#09041c', '#100729', '#170a38', '#1f0d47', '#150833', '#0a041a'],
      10
    );
    const vpX = Math.round(sw * 0.5);
    const vpY = Math.round(sh * 0.42);
    drawPixelDisc(sCtx, vpX, vpY, Math.round(Math.min(sw, sh) * 0.34), '#280e52', true);
    drawPixelDisc(sCtx, vpX, vpY, Math.round(Math.min(sw, sh) * 0.18), '#461375', true);
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const vpX = w * 0.5 + Math.sin(nowMs * 0.00025) * 10;
  const vpY = h * 0.42 + Math.cos(nowMs * 0.0002) * 7;
  const minDim = Math.min(w, h);
  const maxSpan = Math.hypot(w, h) * 0.65;
  const baseProj = minDim * 0.085;

  // Smooth 60 FPS pixel-stepped radial hyperspace streaks
  for (let i = 0; i < 72; i++) {
    const angle = i * 2.399963229728653;
    const speed = 0.22 + (i % 7) * 0.032;
    const phase = (timeSec * speed + i * 0.61803398875) % 1;
    const zHead = 1.0 - phase * 0.94;
    const zTail = Math.min(1.05, zHead + 0.06 + phase * 0.14);
    const rHead = baseProj / zHead;
    const rTail = baseProj / zTail;
    if (rTail > maxSpan || rHead < minDim * 0.08) continue;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const steps = Math.max(3, Math.min(14, Math.ceil((rHead - rTail) / (px * 2))));
    const mod = i % 10;
    ctx.fillStyle =
      mod < 5
        ? phase > 0.6
          ? '#7dd3fc'
          : '#0284c7'
        : mod < 9
          ? phase > 0.6
            ? '#f0abfc'
            : '#a21caf'
          : '#ffffff';
    for (let s = 0; s <= steps; s++) {
      const r = rTail + ((rHead - rTail) * s) / steps;
      const sx = Math.round((vpX + cosA * r) / px) * px;
      const sy = Math.round((vpY + sinA * r) / px) * px;
      ctx.fillRect(sx, sy, px, px);
    }
  }

  ctx.restore();
}

// ============================================================================
// SCENERY 1: BASELINE BIOME PIXEL BACKDROPS (HIGH-BIT PX=2 + SMOOTH PARALLAX)
// ============================================================================

export function drawBaselineBiomeBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  family = 'temperate',
  worldKind = 'standard',
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const parFarScreenX = camX * 0.04;
  const parMidScreenX = camX * 0.08;
  const parScreenY = Math.max(-14, Math.min(14, camY * 0.025));

  if (worldKind === 'mine_shaft' || family === 'cave_blast') {
    const staticLayer = getOrBuildStaticLayer('baseline_cave_hi', 'v3', pw, ph, (sCtx, sw, sh) => {
      drawDitheredSkyBands(
        sCtx,
        sw,
        sh,
        ['#070a12', '#0b101d', '#0f1628', '#141d33', '#19233d', '#1f1b33', '#161226'],
        10
      );
    });
    if (staticLayer) ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);

    const caveStrip = getOrBuildPixelSprite('cave_pillars_strip', 180, ph, (sCtx, sw, sh) => {
      const positions = [18, 76, 134];
      for (let i = 0; i < positions.length; i++) {
        const x0 = positions[i];
        const colW = 18 + (i % 2) * 4;
        sCtx.fillStyle = '#0f172a';
        sCtx.fillRect(x0, 0, colW, sh);
        sCtx.fillStyle = '#1e293b';
        sCtx.fillRect(x0 + 2, 0, 4, sh);
        sCtx.fillStyle = '#334155';
        sCtx.fillRect(x0 + 1, 0, 1, sh);
        const cy = Math.round(sh * (0.25 + i * 0.22));
        sCtx.fillStyle = '#0891b2';
        sCtx.fillRect(x0 + 7, cy, 5, 14);
        sCtx.fillStyle = '#67e8f9';
        sCtx.fillRect(x0 + 8, cy + 2, 2, 10);
      }
    });
    drawTiledStripSmooth(ctx, caveStrip, parFarScreenX, 0, w, px);
    ctx.restore();
    return;
  }

  if (family === 'arctic_tundra') {
    const staticLayer = getOrBuildStaticLayer('baseline_arctic_hi', 'v3', pw, ph, (sCtx, sw, sh) => {
      drawDitheredSkyBands(
        sCtx,
        sw,
        sh,
        ['#071221', '#0c1f38', '#132f50', '#1d446b', '#2b5d87', '#427ba3', '#629ec2', '#84c1e0'],
        10
      );
    });
    if (staticLayer) ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);

    const arcticPeaks = getOrBuildPixelSprite('arctic_peaks_strip', 240, Math.round(ph * 0.55), (sCtx, sw, sh) => {
      drawPixelMountainPeak(sCtx, 45, 12, sh, 45, 48, '#3b6b94', '#2d567a', '#1e3d59', '#f0f9ff', Math.round(sh * 0.3));
      drawPixelMountainPeak(sCtx, 125, 4, sh, 54, 54, '#477ba6', '#35628a', '#234564', '#ffffff', Math.round(sh * 0.34));
      drawPixelMountainPeak(sCtx, 200, 16, sh, 42, 40, '#3b6b94', '#2d567a', '#1e3d59', '#e0f2fe', Math.round(sh * 0.26));
    });
    drawTiledStripSmooth(ctx, arcticPeaks, parMidScreenX, h * 0.46 - parScreenY, w, px);
    ctx.restore();
    return;
  }

  if (family === 'desert_blast') {
    const staticLayer = getOrBuildStaticLayer('baseline_desert_hi', 'v3', pw, ph, (sCtx, sw, sh) => {
      drawDitheredSkyBands(
        sCtx,
        sw,
        sh,
        ['#8c2d0e', '#ad3812', '#c94a18', '#df6222', '#ee7f33', '#f59f4c', '#f9bf6b', '#fde68a'],
        10
      );
      const sunX = Math.round(sw * 0.76);
      const sunY = Math.round(sh * 0.22);
      const sunR = Math.max(10, Math.round(Math.min(sw, sh) * 0.08));
      drawPixelDisc(sCtx, sunX, sunY, sunR + 8, '#fbd38d', true);
      drawPixelDisc(sCtx, sunX, sunY, sunR + 3, '#fef08a', true);
      drawPixelDisc(sCtx, sunX, sunY, sunR, '#fffbeb');
    });
    if (staticLayer) ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);

    const desertMesas = getOrBuildPixelSprite('desert_mesa_strip', 220, Math.round(ph * 0.44), (sCtx, sw, sh) => {
      const specs = [
        { x: 14, y: 12, w: 68 },
        { x: 96, y: 4, w: 74 },
        { x: 178, y: 18, w: 40 },
      ];
      for (const m of specs) {
        sCtx.fillStyle = '#9c4221';
        sCtx.fillRect(m.x + 6, m.y, m.w - 12, sh - m.y);
        sCtx.fillRect(m.x + 3, m.y + 6, m.w - 6, sh - m.y - 6);
        sCtx.fillRect(m.x, m.y + 14, m.w, sh - m.y - 14);
        sCtx.fillStyle = '#ed8936';
        sCtx.fillRect(m.x + 6, m.y, m.w - 12, 3);
        sCtx.fillStyle = '#c05621';
        sCtx.fillRect(m.x + 3, m.y + 9, m.w - 6, 3);
        sCtx.fillStyle = '#7b341e';
        sCtx.fillRect(m.x + Math.round(m.w * 0.62), m.y + 3, Math.round(m.w * 0.3), sh - m.y - 3);
      }
    });
    drawTiledStripSmooth(ctx, desertMesas, parMidScreenX, h * 0.57 - parScreenY, w, px);
    ctx.restore();
    return;
  }

  // Default Temperate Baseline High-Bit Pixel Sky
  const staticLayer = getOrBuildStaticLayer('baseline_temperate_hi', 'v3', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#1a5487', '#2366a1', '#2f78b8', '#3e8bce', '#509fe0', '#66b3ef', '#7ec5f7', '#9dd7fc'],
      10
    );
    const sunX = Math.round(sw * 0.78);
    const sunY = Math.round(Math.max(18, sh * 0.2));
    const sunR = Math.max(9, Math.round(Math.min(sw, sh) * 0.068));
    drawPixelDisc(sCtx, sunX, sunY, sunR + 9, '#bae6fd', true);
    drawPixelDisc(sCtx, sunX, sunY, sunR + 4, '#fef08a', true);
    drawPixelDisc(sCtx, sunX, sunY, sunR, '#fffbeb');
  });
  if (staticLayer) ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);

  // Far parallax mountain range strip
  const farH = Math.max(16, Math.round(ph * 0.5));
  const farStrip = getOrBuildPixelSprite('temperate_far_mountains', 260, farH, (sCtx, _sw, sh) => {
    drawPixelMountainPeak(sCtx, 48, 10, sh, 48, 52, '#5290bf', '#437eab', '#356a94', '#8fd0f9', Math.round(sh * 0.22));
    drawPixelMountainPeak(sCtx, 134, 4, sh, 58, 56, '#5a97c7', '#4884b3', '#38709c', '#bae6fd', Math.round(sh * 0.25));
    drawPixelMountainPeak(sCtx, 216, 14, sh, 46, 44, '#5290bf', '#437eab', '#356a94', '#8fd0f9', Math.round(sh * 0.2));
  });
  drawTiledStripSmooth(ctx, farStrip, parFarScreenX, h * 0.51 - parScreenY * 0.5, w, px);

  // Midground parallax mountain range strip
  const midH = Math.max(14, Math.round(ph * 0.4));
  const midStrip = getOrBuildPixelSprite('temperate_mid_mountains', 220, midH, (sCtx, _sw, sh) => {
    drawPixelMountainPeak(sCtx, 42, 8, sh, 44, 46, '#38719e', '#2c5e87', '#204a6e', '#63a8db', 0);
    drawPixelMountainPeak(sCtx, 118, 2, sh, 52, 50, '#3d78a6', '#2f648f', '#224e73', '#6eb2e3', 0);
    drawPixelMountainPeak(sCtx, 188, 12, sh, 38, 36, '#38719e', '#2c5e87', '#204a6e', '#63a8db', 0);
  });
  drawTiledStripSmooth(ctx, midStrip, parMidScreenX, h * 0.61 - parScreenY, w, px);

  // Smooth 60 FPS drifting pixel-art clouds
  const cloudSpan = w + 180;
  for (let i = 0; i < 6; i++) {
    const sprite = getPixelCloudSprite(i, '#fffbeb', '#ffffff', '#e0f2fe', '#93c5fd');
    const cx = wrapModFloat(i * (cloudSpan / 6) + t * (10 + (i % 3) * 3) - parFarScreenX * 0.35, cloudSpan) - 90;
    const cy = h * (0.12 + (i % 3) * 0.095) + Math.sin(t * 0.6 + i) * 2;
    drawSpriteSmooth(ctx, sprite, cx, cy, px);
  }

  ctx.restore();
}

// ============================================================================
// SCENERY 2: DEEP SPACE OBSERVATIONAL STATION (HIGH-BIT PIXEL ART + SMOOTH 60 FPS)
// ============================================================================

export function drawDeepSpaceStationBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. High-Bit Cached Deep Galactic Sky, Dithered Nebulae, Spiral Galaxy & Banded Ringed Gas Giant
  const staticLayer = getOrBuildStaticLayer('scenery_deep_space_hi', 'v4', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#02040d', '#040717', '#060c22', '#08122e', '#0b183b', '#0e204a', '#122759', '#0b1636'],
      10
    );

    // Multi-layered dithered cosmic nebulae
    const nebR1 = Math.max(20, Math.round(Math.min(sw, sh) * 0.25));
    drawPixelDisc(sCtx, sw * 0.24, sh * 0.34, nebR1, '#0b254a', true);
    drawPixelDisc(sCtx, sw * 0.26, sh * 0.32, Math.round(nebR1 * 0.68), '#0e3f6e', true);
    drawPixelDisc(sCtx, sw * 0.27, sh * 0.3, Math.round(nebR1 * 0.38), '#08608c', true);

    const nebR2 = Math.max(20, Math.round(Math.min(sw, sh) * 0.23));
    drawPixelDisc(sCtx, sw * 0.72, sh * 0.32, nebR2, '#221452', true);
    drawPixelDisc(sCtx, sw * 0.7, sh * 0.3, Math.round(nebR2 * 0.65), '#3b1f7a', true);

    // High-Resolution Pixel-Art Tilted Spiral Galaxy (Upper Left-Center)
    const gx = Math.round(sw * 0.32);
    const gy = Math.round(sh * 0.28);
    const gScale = Math.max(22, Math.round(Math.min(sw, sh) * 0.21));

    drawPixelRing(sCtx, gx, gy, gScale * 1.15, gScale * 0.42, 3, '#1e1b4b', -0.32, 0, Math.PI * 2, true);
    drawPixelRing(sCtx, gx, gy, gScale * 0.86, gScale * 0.32, 2, '#312e81', -0.32, 0, Math.PI * 2, true);
    drawPixelRing(sCtx, gx, gy, gScale * 0.58, gScale * 0.22, 2, '#4338ca', -0.32, 0, Math.PI * 2);

    for (let arm = 0; arm < 2; arm++) {
      const armBase = arm * Math.PI;
      for (let k = 1; k <= 36; k++) {
        const theta = armBase + k * 0.17;
        const rad = (k / 36) * gScale * 1.25;
        const lx = Math.cos(theta) * rad;
        const ly = Math.sin(theta) * rad * 0.4;
        const cosT = Math.cos(-0.32);
        const sinT = Math.sin(-0.32);
        const sx = Math.round(gx + lx * cosT - ly * sinT);
        const sy = Math.round(gy + lx * sinT + ly * cosT);
        sCtx.fillStyle = k < 10 ? '#fef08a' : k % 2 === 0 ? '#67e8f9' : '#c084fc';
        const sz = k < 8 ? 2 : 1;
        sCtx.fillRect(sx, sy, sz, sz);
      }
    }
    drawPixelDisc(sCtx, gx, gy, Math.max(4, Math.round(gScale * 0.2)), '#fde047', true);
    drawPixelDisc(sCtx, gx, gy, Math.max(2, Math.round(gScale * 0.1)), '#fffbeb');

    // Colossal Banded Pixel-Art Ringed Gas Giant Planet (Upper Right Horizon)
    const pxPlanet = Math.round(sw * 0.74);
    const pyPlanet = Math.round(sh * 0.36);
    const pr = Math.max(14, Math.round(Math.min(sw, sh) * 0.135));
    const ringTilt = 0.26;

    // Rear planetary ring arcs
    drawPixelRing(sCtx, pxPlanet, pyPlanet, pr * 2.15, pr * 0.52, 3, '#334155', ringTilt, Math.PI, Math.PI * 2, true);
    drawPixelRing(sCtx, pxPlanet, pyPlanet, pr * 1.85, pr * 0.44, 2, '#38bdf8', ringTilt, Math.PI, Math.PI * 2);
    drawPixelRing(sCtx, pxPlanet, pyPlanet, pr * 1.6, pr * 0.37, 1, '#bae6fd', ringTilt, Math.PI, Math.PI * 2);

    // Banded Gas Giant Sphere (clipped scanlines with equatorial cloud belts)
    const bandPalette = ['#1e3a8a', '#2563eb', '#38bdf8', '#7dd3fc', '#3b82f6', '#1d4ed8', '#1e3a8a', '#172554'];
    const pr2 = pr * pr;
    for (let dy = -pr; dy <= pr; dy++) {
      const maxDx = Math.floor(Math.sqrt(pr2 - dy * dy));
      const bandIdx = Math.min(
        bandPalette.length - 1,
        Math.floor(((dy + pr) / (pr * 2)) * bandPalette.length)
      );
      sCtx.fillStyle = bandPalette[bandIdx];
      sCtx.fillRect(pxPlanet - maxDx, pyPlanet + dy, maxDx * 2 + 1, 1);
      // Crescent shadow on right limb of planet
      const shadowW = Math.max(1, Math.floor(maxDx * 0.42));
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(pxPlanet + maxDx - shadowW + 1, pyPlanet + dy, shadowW, 1);
    }

    // Front planetary ring arcs crossing cleanly over gas giant equator
    drawPixelRing(sCtx, pxPlanet, pyPlanet, pr * 2.15, pr * 0.52, 3, '#475569', ringTilt, 0, Math.PI, true);
    drawPixelRing(sCtx, pxPlanet, pyPlanet, pr * 1.85, pr * 0.44, 2, '#67e8f9', ringTilt, 0, Math.PI);
    drawPixelRing(sCtx, pxPlanet, pyPlanet, pr * 1.6, pr * 0.37, 1, '#e0f2fe', ringTilt, 0, Math.PI);
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parStarX = camX * 0.025;
  const parShipX = camX * 0.055;
  const parDeckX = camX * 0.095;
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  // 2. Smooth Twinkling Deep-Field Pixel Stars
  for (let i = 0; i < 80; i++) {
    const sx = Math.round(wrapModFloat((((i * 211 + 37) % 1009) / 1009) * w - parStarX, w));
    const sy = Math.round((((i * 389 + 61) % 997) / 997) * (h * 0.8));
    const twinkle = 0.5 + 0.5 * Math.sin(t * (1.4 + (i % 5) * 0.3) + i * 1.3);
    if (twinkle < 0.25) continue;
    ctx.fillStyle = i % 6 === 0 ? '#67e8f9' : i % 5 === 0 ? '#fef08a' : '#f1f5f9';
    ctx.fillRect(sx, sy, px, px);
    if (i % 15 === 0 && twinkle > 0.8) {
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx - px, sy, px * 3, px);
      ctx.fillRect(sx, sy - px, px, px * 3);
    }
  }

  // 3. Smoothly Cruising Pixel-Art Starcruiser Armada Sprites
  const cruiserSprite = getOrBuildPixelSprite('space_starcruiser', 32, 11, (sCtx) => {
    // Sleek pixel starcruiser hull
    sCtx.fillStyle = '#1e293b';
    sCtx.fillRect(6, 4, 20, 4);
    sCtx.fillRect(10, 2, 10, 2);
    sCtx.fillRect(26, 5, 5, 2);
    // Illuminated metallic upper hull bevel
    sCtx.fillStyle = '#64748b';
    sCtx.fillRect(8, 4, 18, 1);
    sCtx.fillStyle = '#94a3b8';
    sCtx.fillRect(11, 2, 8, 1);
    // Glowing cyan bridge windows
    sCtx.fillStyle = '#67e8f9';
    sCtx.fillRect(13, 3, 2, 1);
    sCtx.fillRect(17, 5, 2, 1);
    sCtx.fillRect(21, 5, 2, 1);
    // Ion thruster plasma plume
    sCtx.fillStyle = '#0ea5e9';
    sCtx.fillRect(1, 5, 5, 2);
    sCtx.fillStyle = '#e0f2fe';
    sCtx.fillRect(4, 5, 2, 2);
  });

  const shipSpan = w + 220;
  for (let s = 0; s < 3; s++) {
    const sx = wrapModFloat(s * (shipSpan / 3) + t * (16 + s * 6) - parShipX, shipSpan) - 110;
    const sy = h * (0.22 + s * 0.18) + Math.sin(t * 0.8 + s * 2.1) * 4 - parScreenY * 0.5;
    drawSpriteSmooth(ctx, cruiserSprite, sx, sy, px);
  }

  // 4. Sleek Panoramic Pixel-Art Starship Observatory Upper & Lower Bridge Deck Framing
  const topArchH = Math.max(8, Math.round(ph * 0.08));
  const topBridgeStrip = getOrBuildPixelSprite('space_bridge_top', 160, topArchH, (sCtx, sw, sh) => {
    sCtx.fillStyle = '#090e1c';
    sCtx.fillRect(0, 0, sw, sh - 2);
    sCtx.fillStyle = '#1e293b';
    sCtx.fillRect(0, sh - 3, sw, 2);
    sCtx.fillStyle = '#38bdf8';
    sCtx.fillRect(0, sh - 1, sw, 1);
    // Overhead steel rib brackets & indicator lights
    for (let x = 16; x < sw; x += 40) {
      sCtx.fillStyle = '#334155';
      sCtx.fillRect(x, 0, 12, sh - 1);
      sCtx.fillStyle = '#67e8f9';
      sCtx.fillRect(x + 4, sh - 3, 4, 1);
    }
  });
  drawTiledStripSmooth(ctx, topBridgeStrip, parDeckX * 0.6, 0, w, px);

  const deckH = Math.max(12, Math.round(ph * 0.14));
  const bottomBridgeStrip = getOrBuildPixelSprite('space_bridge_bottom', 160, deckH, (sCtx, sw, sh) => {
    sCtx.fillStyle = '#080c18';
    sCtx.fillRect(0, 0, sw, sh);
    sCtx.fillStyle = '#1e293b';
    sCtx.fillRect(0, 0, sw, 3);
    sCtx.fillStyle = '#38bdf8';
    sCtx.fillRect(0, 0, sw, 1);

    for (let x = 12; x < sw - 30; x += 52) {
      sCtx.fillStyle = '#111827';
      sCtx.fillRect(x, 4, 36, Math.max(6, sh - 5));
      sCtx.fillStyle = '#334155';
      sCtx.fillRect(x, 4, 36, 1);
      // Holographic star-chart screen
      sCtx.fillStyle = '#042f2e';
      sCtx.fillRect(x + 3, 6, 14, Math.max(4, sh - 8));
      sCtx.fillStyle = '#22d3ee';
      sCtx.fillRect(x + 6, 8, 3, 2);
      sCtx.fillRect(x + 11, 7, 2, 1);
      // Telemetry bars
      sCtx.fillStyle = '#38bdf8';
      sCtx.fillRect(x + 20, 7, 10, 1);
      sCtx.fillStyle = '#a855f7';
      sCtx.fillRect(x + 20, 9, 7, 1);
      sCtx.fillStyle = '#22c55e';
      sCtx.fillRect(x + 20, 11, 12, 1);
    }
  });
  drawTiledStripSmooth(ctx, bottomBridgeStrip, parDeckX, h - deckH * px - parScreenY * 0.3, w, px);

  ctx.restore();
}

// ============================================================================
// SCENERY 3: APOCALYPTIC ASTEROID RAIN (HIGH-BIT PIXEL ART + SMOOTH 60 FPS)
// ============================================================================

function getFlamingAsteroidSprite(tier: number): HTMLCanvasElement | null {
  const sw = tier === 2 ? 32 : tier === 1 ? 22 : 14;
  const sh = tier === 2 ? 42 : tier === 1 ? 28 : 18;
  return getOrBuildPixelSprite(`asteroid_sprite_t${tier}`, sw, sh, (sCtx, w, h) => {
    const headX = Math.round(w * 0.68);
    const headY = Math.round(h * 0.76);
    const tailX = Math.round(w * 0.14);
    const tailY = Math.round(h * 0.08);
    const midX = Math.round((headX + tailX) * 0.52);
    const midY = Math.round((headY + tailY) * 0.52);

    // Dithered crimson-orange outer wake
    drawPixelLine(sCtx, tailX, tailY, midX, midY, '#991b1b', tier + 1, true);
    drawPixelLine(sCtx, midX, midY, headX, headY, '#ea580c', tier * 2 + 2);
    // Bright amber-yellow inner plasma core trail
    drawPixelLine(
      sCtx,
      Math.round(headX - (headX - tailX) * 0.55),
      Math.round(headY - (headY - tailY) * 0.55),
      headX,
      headY,
      '#f97316',
      tier + 2
    );
    drawPixelLine(
      sCtx,
      Math.round(headX - (headX - tailX) * 0.32),
      Math.round(headY - (headY - tailY) * 0.32),
      headX,
      headY,
      '#fde047',
      Math.max(1, tier)
    );

    const rockR = tier === 2 ? 5 : tier === 1 ? 3 : 2;
    // Glowing plasma sheath around asteroid head
    drawPixelDisc(sCtx, headX, headY, rockR + 2, '#f97316', true);
    // Charred rocky asteroid core
    drawPixelDisc(sCtx, headX - 1, headY - 1, rockR, '#451a03');
    drawPixelDisc(sCtx, headX - 1, headY - 1, Math.max(1, rockR - 1), '#78350f');
    // Incandescent white-hot leading edge
    drawPixelDisc(sCtx, headX + 1, headY + 1, Math.max(1, Math.round(rockR * 0.65)), '#fef08a');
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(headX + 1, headY + 1, Math.max(1, tier), Math.max(1, tier));
  });
}

export function drawApocalypticAsteroidRainBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. High-Bit Cached Inferno Sky Bands
  const staticLayer = getOrBuildStaticLayer('scenery_asteroid_rain_hi', 'v4', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      [
        '#0c0205',
        '#1a0508',
        '#2e080b',
        '#4c0d0e',
        '#731411',
        '#9e2113',
        '#c73b14',
        '#ea580c',
        '#f59e0b',
      ],
      10
    );
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parFarScreenX = camX * 0.035;
  const parMidScreenX = camX * 0.075;
  const parScreenY = Math.max(-12, Math.min(12, camY * 0.02));

  // 2. Smoothly Drifting Dark Volcanic Ash Cloud Sprites
  const ashSpan = w + 180;
  for (let c = 0; c < 6; c++) {
    const ashSprite = getPixelCloudSprite(c, '#7f1d1d', '#450a0a', '#230608', '#110204');
    const cx = wrapModFloat(c * (ashSpan / 6) + t * (16 + (c % 3) * 4) - parFarScreenX * 0.5, ashSpan) - 90;
    const cy = h * (0.1 + (c % 3) * 0.1);
    drawSpriteSmooth(ctx, ashSprite, cx, cy, px);
  }

  // 3. Far Parallax Volcanic Mountain Range Strip
  const farH = Math.max(16, Math.round(ph * 0.42));
  const farVolcanoStrip = getOrBuildPixelSprite('volcano_far_strip', 240, farH, (sCtx, _sw, sh) => {
    drawPixelMountainPeak(sCtx, 48, 8, sh, 48, 50, '#450a0a', '#310707', '#1f0404', '#dc2626', 0);
    drawPixelMountainPeak(sCtx, 132, 3, sh, 54, 54, '#520c0c', '#380808', '#220505', '#ef4444', 0);
    drawPixelMountainPeak(sCtx, 204, 12, sh, 40, 38, '#450a0a', '#310707', '#1f0404', '#dc2626', 0);
    // Glowing volcanic caldera vents
    sCtx.fillStyle = '#f97316';
    sCtx.fillRect(46, 8, 5, 3);
    sCtx.fillRect(129, 3, 7, 3);
    sCtx.fillStyle = '#fef08a';
    sCtx.fillRect(48, 8, 2, 2);
    sCtx.fillRect(131, 3, 3, 2);
  });
  drawTiledStripSmooth(ctx, farVolcanoStrip, parFarScreenX, h * 0.59 - parScreenY * 0.5, w, px);

  // 4. Smooth 60 FPS Pixel-Art Flaming Asteroid Shower
  const spanW = w + h * 0.8;
  const spanH = h + 160;
  for (let m = 0; m < 15; m++) {
    const tier = m % 3; // 0 = far, 1 = mid, 2 = close
    const speed = 0.2 + tier * 0.1 + (m % 4) * 0.03;
    const phase = (t * speed + ((m * 0.371) % 1)) % 1;
    const startX = (((m * 173 + 41) % 997) / 997) * spanW - h * 0.25;
    const mx = startX + phase * (h * 0.55);
    const my = -100 + phase * spanH;
    const sprite = getFlamingAsteroidSprite(tier);
    drawSpriteSmooth(ctx, sprite, mx, my, px);
  }

  // 5. Midground Parallax Jagged Charred Ridge & Stepped Magma Fissures Strip
  const midH = Math.max(14, Math.round(ph * 0.3));
  const midVolcanoStrip = getOrBuildPixelSprite('volcano_mid_strip', 200, midH, (sCtx, _sw, sh) => {
    const peaks = [34, 102, 168];
    for (let i = 0; i < peaks.length; i++) {
      const px0 = peaks[i];
      const py0 = 4 + (i % 2) * 5;
      drawPixelMountainPeak(sCtx, px0, py0, sh, 38, 38, '#240606', '#180404', '#0f0202', '#ea580c', 0);
      for (let cy = py0 + 3; cy < sh; cy += 2) {
        const offset = Math.round(Math.sin(cy * 0.4 + i) * 2);
        sCtx.fillStyle = cy % 4 === 0 ? '#fde047' : '#ea580c';
        sCtx.fillRect(px0 + offset, cy, 2, 2);
      }
    }
  });
  drawTiledStripSmooth(ctx, midVolcanoStrip, parMidScreenX, h * 0.71 - parScreenY, w, px);

  // 6. Smooth 60 FPS Rising Fire Embers
  for (let e = 0; e < 28; e++) {
    const ep = (t * (0.18 + (e % 5) * 0.045) + e * 0.19) % 1;
    const ex = wrapModFloat(
      (((e * 197 + 29) % 991) / 991) * w + Math.sin(t * 2.2 + e) * 14 - parMidScreenX,
      w
    );
    const ey = h - ep * (h * 0.62);
    ctx.fillStyle = e % 3 === 0 ? '#fef08a' : e % 2 === 0 ? '#f97316' : '#ef4444';
    ctx.fillRect(Math.round(ex), Math.round(ey), px, px);
  }

  ctx.restore();
}

// ============================================================================
// SCENERY 4: EVENT HORIZON — SUPERMASSIVE BLACK HOLE (HIGH-BIT PIXEL ART)
// ============================================================================

export function drawEventHorizonBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. High-Bit Cached Relativistic Void Sky Bands
  const staticLayer = getOrBuildStaticLayer('scenery_event_horizon_hi', 'v4', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#020107', '#04010d', '#070216', '#0c0421', '#12062e', '#170838', '#0e0424', '#060212'],
      10
    );
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parStarX = camX * 0.025;
  const parBhX = Math.max(-28, Math.min(28, camX * 0.045));
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  const bhScreenX = w * 0.53 - parBhX;
  const bhScreenY = h * 0.41 + Math.sin(t * 0.55) * 4 - parScreenY * 0.5;
  const bhR = Math.max(16, Math.round(Math.min(pw, ph) * 0.145));

  // 2. Cached High-Bit Pixel-Art Gargantuan Black Hole & Gravitational Lensing Sprite
  const bhSpriteW = Math.round(bhR * 7.2);
  const bhSpriteH = Math.round(bhR * 3.4);
  const bhSprite = getOrBuildPixelSprite(`event_horizon_bh_${bhR}`, bhSpriteW, bhSpriteH, (sCtx, sw, sh) => {
    const cx = Math.round(sw * 0.5);
    const cy = Math.round(sh * 0.5);
    const diskTilt = -0.19;

    // Outer dithered gravitational corona
    drawPixelDisc(sCtx, cx, cy, Math.round(bhR * 1.65), '#2e1065', true);
    drawPixelDisc(sCtx, cx, cy, Math.round(bhR * 1.38), '#4c1d95', true);

    // Upper gravitationally lensed Einstein arch
    drawPixelRing(sCtx, cx, cy - Math.round(bhR * 0.08), bhR * 1.44, bhR * 1.22, 3, '#9333ea', diskTilt, Math.PI, Math.PI * 2, true);
    drawPixelRing(sCtx, cx, cy - Math.round(bhR * 0.06), bhR * 1.28, bhR * 1.13, 3, '#ea580c', diskTilt, Math.PI, Math.PI * 2);
    drawPixelRing(sCtx, cx, cy - Math.round(bhR * 0.04), bhR * 1.15, bhR * 1.06, 2, '#fef08a', diskTilt, Math.PI, Math.PI * 2);

    // Lower mirror lensed arch
    drawPixelRing(sCtx, cx, cy + Math.round(bhR * 0.08), bhR * 1.34, bhR * 1.15, 2, '#7e22ce', diskTilt, 0, Math.PI, true);
    drawPixelRing(sCtx, cx, cy + Math.round(bhR * 0.06), bhR * 1.21, bhR * 1.08, 2, '#f97316', diskTilt, 0, Math.PI);
    drawPixelRing(sCtx, cx, cy + Math.round(bhR * 0.04), bhR * 1.11, bhR * 1.03, 1, '#fde047', diskTilt, 0, Math.PI);

    // Rear equatorial accretion ring half
    drawPixelRing(sCtx, cx, cy, bhR * 3.15, bhR * 0.44, 3, '#9a3412', diskTilt, Math.PI, Math.PI * 2);
    drawPixelRing(sCtx, cx, cy, bhR * 2.75, bhR * 0.36, 2, '#fb923c', diskTilt, Math.PI, Math.PI * 2);

    // Pure Black Singularity Core & Razor-Sharp Photon Sphere Ring
    drawPixelDisc(sCtx, cx, cy, bhR, '#000000');
    drawPixelRing(sCtx, cx, cy, bhR + 1, bhR + 1, 1, '#fef9c3', 0, 0, Math.PI * 2);

    // Foreground Relativistic Accretion Disk (passes cleanly in front of black hole shadow)
    drawPixelRing(sCtx, cx, cy, bhR * 3.4, bhR * 0.48, 4, '#7e22ce', diskTilt, 0, Math.PI, true);
    drawPixelRing(sCtx, cx, cy, bhR * 3.1, bhR * 0.42, 4, '#ea580c', diskTilt, 0, Math.PI);
    drawPixelRing(sCtx, cx, cy, bhR * 2.82, bhR * 0.37, 3, '#fb923c', diskTilt, Math.PI * 0.32, Math.PI * 0.98);
    drawPixelRing(sCtx, cx, cy, bhR * 2.5, bhR * 0.31, 2, '#fef08a', diskTilt, 0.04, Math.PI - 0.04);
    drawPixelRing(sCtx, cx, cy, bhR * 2.28, bhR * 0.28, 1, '#ffffff', diskTilt, Math.PI * 0.45, Math.PI * 0.95);
  });

  // 3. Gravitationally Lensed Background Starfield
  const bhScreenR = bhR * px;
  for (let i = 0; i < 84; i++) {
    const sx = Math.round(wrapModFloat((((i * 233 + 17) % 1009) / 1009) * w - parStarX, w));
    const sy = Math.round((((i * 397 + 53) % 997) / 997) * h);
    const dx = sx - bhScreenX;
    const dy = sy - bhScreenY;
    const dist = Math.hypot(dx, dy);
    if (dist < bhScreenR * 1.18) continue;

    if (dist < bhScreenR * 2.35) {
      const angle = Math.atan2(dy, dx);
      const tx = Math.round(-Math.sin(angle)) * px;
      const ty = Math.round(Math.cos(angle)) * px;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#d8b4fe';
      ctx.fillRect(sx, sy, px, px);
      ctx.fillRect(sx + tx, sy + ty, px, px);
    } else if (Math.sin(t * 1.8 + i) > -0.45) {
      ctx.fillStyle = i % 5 === 0 ? '#d8b4fe' : '#e2e8f0';
      ctx.fillRect(sx, sy, px, px);
    }
  }

  // Stamp high-bit Black Hole sprite at smooth 60 FPS position
  drawSpriteSmooth(
    ctx,
    bhSprite,
    bhScreenX - (bhSpriteW * px) * 0.5,
    bhScreenY - (bhSpriteH * px) * 0.5,
    px
  );

  // 4. Smooth 60 FPS Orbiting Accretion Plasma Knots
  const diskTilt = -0.19;
  const cosT = Math.cos(diskTilt);
  const sinT = Math.sin(diskTilt);
  for (let k = 0; k < 14; k++) {
    const orbitPhase = (t * (0.35 + (k % 3) * 0.08) + k * 0.45) % Math.PI;
    const rx = bhScreenR * (1.55 + (k % 4) * 0.4);
    const ry = rx * 0.135;
    const lx = Math.cos(orbitPhase) * rx;
    const ly = Math.sin(orbitPhase) * ry;
    const kx = Math.round(bhScreenX + lx * cosT - ly * sinT);
    const ky = Math.round(bhScreenY + lx * sinT + ly * cosT);
    ctx.fillStyle = orbitPhase > Math.PI * 0.5 ? '#fffbeb' : '#fb923c';
    ctx.fillRect(kx, ky, px * 2, px);
  }

  ctx.restore();
}

// ============================================================================
// SCENERY 5 (Replaced): AMETHYST CRYSTAL GEODE CAVERN (HIGH-BIT PIXEL ART)
// ============================================================================

/**
 * Helper to draw a faceted multi-tone pixel-art hexagonal crystal spire onto a sprite/strip canvas.
 */
function drawPixelCrystalSpire(
  sCtx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  width: number,
  height: number,
  slantDx: number,
  pal: { dark: string; mid: string; bright: string; rim: string }
) {
  const tipH = Math.max(4, Math.round(height * 0.28));
  const halfW = Math.max(2, Math.round(width * 0.5));

  for (let r = 0; r < height; r++) {
    const y = baseY - height + r;
    const progress = r / Math.max(1, height);
    const cx = Math.round(baseX + (1 - progress) * slantDx);
    const curHalfW =
      r < tipH
        ? Math.max(1, Math.round((r / tipH) * halfW))
        : halfW;
    const xLeft = cx - curHalfW;
    const xRight = cx + curHalfW;
    const totalW = Math.max(1, xRight - xLeft + 1);
    const f1 = xLeft + Math.max(1, Math.round(totalW * 0.36));
    const f2 = xLeft + Math.max(1, Math.round(totalW * 0.72));

    // Left sunlit crystal facet
    sCtx.fillStyle = pal.bright;
    sCtx.fillRect(xLeft, y, Math.max(1, f1 - xLeft), 1);
    // Center core crystal facet
    sCtx.fillStyle = pal.mid;
    sCtx.fillRect(f1, y, Math.max(1, f2 - f1), 1);
    // Right shaded crystal facet
    sCtx.fillStyle = pal.dark;
    sCtx.fillRect(f2, y, Math.max(1, xRight - f2 + 1), 1);
    // Specular 1-texel crystal ridge highlight
    sCtx.fillStyle = pal.rim;
    sCtx.fillRect(xLeft, y, 1, 1);
    if (r >= tipH && (r & 1) === 0) {
      sCtx.fillRect(f1, y, 1, 1);
    }
  }
}

export function drawAbyssalTrenchBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const lakeY = Math.round(ph * 0.8);

  // 1. High-Bit Cached Amethyst Geode Cavern Sky & Shimmering Mirror Lake Base
  const staticLayer = getOrBuildStaticLayer('scenery_crystal_geode_hi', 'v4', pw, ph, (sCtx, sw, sh) => {
    const sLakeY = Math.round(sh * 0.8);
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#080314', '#110626', '#1b0b3b', '#281154', '#381770', '#4c1d8f', '#6222a8', '#7928bd'],
      10,
      sLakeY
    );

    // Dithered glowing subterranean crystal auras in upper cavern
    drawPixelDisc(sCtx, sw * 0.25, sh * 0.42, Math.round(Math.min(sw, sh) * 0.24), '#4c1d95', true);
    drawPixelDisc(sCtx, sw * 0.72, sh * 0.38, Math.round(Math.min(sw, sh) * 0.26), '#701a75', true);

    // Subterranean Mirror Lake below sLakeY
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh - sLakeY,
      ['#3b0764', '#2e1065', '#1e1b4b', '#0f0724'],
      4
    );
    // Re-stamp upper cavern above sLakeY
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      ['#080314', '#110626', '#1b0b3b', '#281154', '#381770', '#4c1d8f', '#6222a8', '#7928bd'],
      10,
      sLakeY
    );
    sCtx.fillStyle = '#190836';
    sCtx.fillRect(0, sLakeY, sw, sh - sLakeY);
    // Mirror lake surface shore gleam line
    sCtx.fillStyle = '#e879f9';
    sCtx.fillRect(0, sLakeY, sw, 1);
    sCtx.fillStyle = '#67e8f9';
    for (let x = 0; x < sw; x += 4) {
      sCtx.fillRect(x, sLakeY + 1, 2, 1);
    }
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parFarScreenX = camX * 0.035;
  const parMidScreenX = camX * 0.075;
  const parCeilingScreenX = camX * 0.055;
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  // 2. Far Parallax Cavern Rock Walls & Distant Amethyst Crystal Clusters Strip
  const farH = Math.max(20, Math.round(ph * 0.48));
  const farGeodeStrip = getOrBuildPixelSprite('geode_far_strip', 240, farH, (sCtx, _sw, sh) => {
    drawPixelMountainPeak(sCtx, 42, 12, sh, 45, 45, '#2e1065', '#220b4d', '#150633', '#7e22ce', 0);
    drawPixelMountainPeak(sCtx, 124, 6, sh, 54, 52, '#3b0764', '#290547', '#19032e', '#9333ea', 0);
    drawPixelMountainPeak(sCtx, 202, 14, sh, 42, 42, '#2e1065', '#220b4d', '#150633', '#7e22ce', 0);

    const farAmethyst = { dark: '#581c87', mid: '#7e22ce', bright: '#a855f7', rim: '#e9d5ff' };
    drawPixelCrystalSpire(sCtx, 78, sh, 10, Math.round(sh * 0.72), -5, farAmethyst);
    drawPixelCrystalSpire(sCtx, 88, sh, 8, Math.round(sh * 0.55), 4, farAmethyst);
    drawPixelCrystalSpire(sCtx, 166, sh, 11, Math.round(sh * 0.76), 6, farAmethyst);
  });
  drawTiledStripSmooth(ctx, farGeodeStrip, parFarScreenX, lakeY * px - farH * px - parScreenY * 0.4, w, px);

  // 3. Midground Parallax Colossal Amethyst, Rose-Quartz & Cyan-Beryl Crystal Spires Strip
  const midH = Math.max(24, Math.round(ph * 0.54));
  const midGeodeStrip = getOrBuildPixelSprite('geode_mid_strip', 260, midH, (sCtx, _sw, sh) => {
    const amethystPal = { dark: '#6b21a8', mid: '#a21caf', bright: '#d946ef', rim: '#fae8ff' };
    const rosePal = { dark: '#9f1239', mid: '#e11d48', bright: '#fb7185', rim: '#ffe4e6' };
    const berylPal = { dark: '#155e75', mid: '#0891b2', bright: '#22d3ee', rim: '#ecfeff' };

    // Dark cavern rock plinths
    drawPixelMountainPeak(sCtx, 46, Math.round(sh * 0.58), sh, 38, 38, '#1e0b38', '#150729', '#0c031a');
    drawPixelMountainPeak(sCtx, 134, Math.round(sh * 0.52), sh, 44, 44, '#1e0b38', '#150729', '#0c031a');
    drawPixelMountainPeak(sCtx, 218, Math.round(sh * 0.56), sh, 36, 36, '#1e0b38', '#150729', '#0c031a');

    // Cluster 1: Giant Amethyst Cathedral Spires
    drawPixelCrystalSpire(sCtx, 36, sh, 10, Math.round(sh * 0.64), -8, amethystPal);
    drawPixelCrystalSpire(sCtx, 46, sh, 14, Math.round(sh * 0.92), -2, amethystPal);
    drawPixelCrystalSpire(sCtx, 58, sh, 9, Math.round(sh * 0.58), 7, amethystPal);

    // Cluster 2: Cyan-Beryl & Rose-Quartz Twin Geode Cluster
    drawPixelCrystalSpire(sCtx, 122, sh, 11, Math.round(sh * 0.74), -7, berylPal);
    drawPixelCrystalSpire(sCtx, 134, sh, 15, Math.round(sh * 0.95), 3, rosePal);
    drawPixelCrystalSpire(sCtx, 147, sh, 10, Math.round(sh * 0.62), 9, berylPal);

    // Cluster 3: Rose-Quartz & Amethyst Spire Formation
    drawPixelCrystalSpire(sCtx, 210, sh, 13, Math.round(sh * 0.84), -5, amethystPal);
    drawPixelCrystalSpire(sCtx, 222, sh, 10, Math.round(sh * 0.66), 6, rosePal);
  });
  drawTiledStripSmooth(ctx, midGeodeStrip, parMidScreenX, lakeY * px - midH * px - parScreenY * 0.7, w, px);

  // 4. Upper Cavern Ceiling Stalactite & Hanging Crystal Arch Strip
  const ceilH = Math.max(12, Math.round(ph * 0.2));
  const ceilingStrip = getOrBuildPixelSprite('geode_ceiling_strip', 200, ceilH, (sCtx, sw, sh) => {
    sCtx.fillStyle = '#080212';
    sCtx.fillRect(0, 0, sw, 4);
    const stalactites = [
      { x: 22, w: 14, h: sh - 2, col: '#c026d3', hi: '#f0abfc' },
      { x: 64, w: 10, h: Math.round(sh * 0.7), col: '#0891b2', hi: '#67e8f9' },
      { x: 112, w: 16, h: sh - 1, col: '#9333ea', hi: '#e879f9' },
      { x: 162, w: 12, h: Math.round(sh * 0.78), col: '#e11d48', hi: '#fda4af' },
    ];
    for (const st of stalactites) {
      for (let r = 0; r < st.h; r++) {
        const curW = Math.max(1, Math.round((1 - r / st.h) * st.w));
        const x0 = st.x - Math.floor(curW * 0.5);
        sCtx.fillStyle = r < 4 ? '#150729' : st.col;
        sCtx.fillRect(x0, r, curW, 1);
        if (r >= 4) {
          sCtx.fillStyle = st.hi;
          sCtx.fillRect(x0, r, 1, 1);
        }
      }
    }
  });
  drawTiledStripSmooth(ctx, ceilingStrip, parCeilingScreenX, 0, w, px);

  // 5. Shimmering Animated Crystal Reflections on Subterranean Mirror Lake
  const lakeScreenY = lakeY * px;
  const lakeScreenH = h - lakeScreenY;
  if (lakeScreenH > 0) {
    for (let r = 1; r < 10; r++) {
      const ry = lakeScreenY + Math.round((r / 10) * lakeScreenH);
      const waveShift = Math.sin(t * 2.2 + r * 0.9) * 10;
      const barW = Math.max(px * 4, Math.round((24 - r * 1.5) * px));
      for (let c = 0; c < 6; c++) {
        const rx = wrapModFloat(c * (w / 5) + waveShift - parMidScreenX, w + barW) - barW * 0.5;
        ctx.fillStyle = c % 3 === 0 ? '#d946ef' : c % 3 === 1 ? '#38bdf8' : '#fb7185';
        ctx.fillRect(Math.round(rx), ry, barW, px);
      }
    }
  }

  // 6. Smooth 60 FPS Drifting Crystal Firefly Wisps
  const wispSpritePink = getOrBuildPixelSprite('crystal_wisp_pink', 5, 5, (sCtx) => {
    sCtx.fillStyle = '#d946ef';
    sCtx.fillRect(1, 0, 3, 5);
    sCtx.fillRect(0, 1, 5, 3);
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(2, 2, 1, 1);
  });
  const wispSpriteCyan = getOrBuildPixelSprite('crystal_wisp_cyan', 5, 5, (sCtx) => {
    sCtx.fillStyle = '#22d3ee';
    sCtx.fillRect(1, 0, 3, 5);
    sCtx.fillRect(0, 1, 5, 3);
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(2, 2, 1, 1);
  });

  for (let f = 0; f < 22; f++) {
    const fp = (t * (0.08 + (f % 4) * 0.025) + f * 0.21) % 1;
    const fx = wrapModFloat(
      (((f * 181 + 31) % 997) / 997) * w + Math.sin(t * 1.6 + f * 1.3) * 18 - parMidScreenX * 0.6,
      w
    );
    const fy = lakeScreenY - fp * (lakeScreenY * 0.85);
    if (f % 3 === 0) {
      drawSpriteSmooth(ctx, f % 2 === 0 ? wispSpritePink : wispSpriteCyan, fx, fy, px);
    } else {
      ctx.fillStyle = f % 2 === 0 ? '#f0abfc' : '#67e8f9';
      ctx.fillRect(Math.round(fx), Math.round(fy), px, px);
    }
  }

  ctx.restore();
}

// ============================================================================
// SCENERY 6 (Replaced): CRIMSON BLOOD-MOON ECLIPSE (HIGH-BIT PIXEL ART)
// ============================================================================

export function drawCyberSynthGridBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. High-Bit Cached Obsidian-to-Wine-to-Scarlet Eclipse Sky Bands
  const staticLayer = getOrBuildStaticLayer('scenery_crimson_eclipse_hi', 'v4', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      [
        '#070104',
        '#120208',
        '#1f040e',
        '#330715',
        '#4c0a1d',
        '#6b0f26',
        '#8f1430',
        '#b81d3d',
        '#e11d48',
      ],
      10
    );
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parMoonX = Math.max(-24, Math.min(24, camX * 0.03));
  const parFarScreenX = camX * 0.045;
  const parObeliskScreenX = camX * 0.065;
  const parMidScreenX = camX * 0.09;
  const parScreenY = Math.max(-10, Math.min(10, camY * 0.02));

  // 2. High-Bit Pixel-Art Colossal Eclipsed Blood Moon Sprite
  const moonR = Math.max(18, Math.round(Math.min(pw, ph) * 0.175));
  const moonSpriteSz = Math.round(moonR * 3.2);
  const bloodMoonSprite = getOrBuildPixelSprite(`blood_moon_eclipse_${moonR}`, moonSpriteSz, moonSpriteSz, (sCtx, sw, sh) => {
    const cx = Math.round(sw * 0.5);
    const cy = Math.round(sh * 0.5);

    // Outer dithered crimson-rose solar eclipse corona
    drawPixelDisc(sCtx, cx, cy, Math.round(moonR * 1.48), '#881337', true);
    drawPixelDisc(sCtx, cx, cy, Math.round(moonR * 1.26), '#be123c', true);
    drawPixelDisc(sCtx, cx, cy, Math.round(moonR * 1.12), '#f43f5e', true);

    // Base Blood-Red Lunar Disc with pixel-shaded craters
    drawPixelDisc(sCtx, cx, cy, moonR, '#9f1239');
    drawPixelDisc(sCtx, cx - 2, cy - 2, Math.round(moonR * 0.88), '#e11d48');
    // Lunar mares / pixel craters
    drawPixelDisc(sCtx, cx - Math.round(moonR * 0.35), cy - Math.round(moonR * 0.2), Math.max(3, Math.round(moonR * 0.22)), '#881337', true);
    drawPixelDisc(sCtx, cx - Math.round(moonR * 0.15), cy + Math.round(moonR * 0.32), Math.max(2, Math.round(moonR * 0.16)), '#881337', true);

    // Total/Annular Obsidian Eclipse Shadow Disc veiling the Blood Moon (leaving a blazing crimson crescent & corona rim)
    const shadowX = cx + Math.round(moonR * 0.14);
    const shadowY = cy - Math.round(moonR * 0.08);
    drawPixelDisc(sCtx, shadowX, shadowY, Math.round(moonR * 0.86), '#090104');

    // Razor-sharp incandescent rose-gold eclipse corona ring & diamond-ring flare on lower-left limb
    drawPixelRing(sCtx, cx, cy, moonR + 1, moonR + 1, 2, '#fda4af', 0, 0, Math.PI * 2);
    drawPixelRing(sCtx, cx, cy, moonR, moonR, 1, '#fff1f2', 0, Math.PI * 0.55, Math.PI * 1.25);

    // Diamond-ring solar prominence burst at lower-left limb
    const flareX = cx - Math.round(moonR * 0.72);
    const flareY = cy + Math.round(moonR * 0.68);
    drawPixelDisc(sCtx, flareX, flareY, 4, '#fecdd3', true);
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(flareX - 5, flareY, 11, 1);
    sCtx.fillRect(flareX, flareY - 5, 1, 11);
    sCtx.fillRect(flareX - 1, flareY - 1, 3, 3);
  });

  const moonScreenX = w * 0.52 - parMoonX;
  const moonScreenY = h * 0.31 - parScreenY * 0.4;

  // Smooth 60 FPS Undulating Solar Eclipse Prominence Flares radiating around the Blood Moon
  const moonScreenR = moonR * px;
  for (let p = 0; p < 16; p++) {
    const angle = (p * Math.PI * 2) / 16 + t * 0.08;
    const reach = moonScreenR * (1.14 + 0.16 * (0.5 + 0.5 * Math.sin(t * 2.4 + p * 1.7)));
    const fx = Math.round(moonScreenX + Math.cos(angle) * reach);
    const fy = Math.round(moonScreenY + Math.sin(angle) * reach);
    ctx.fillStyle = p % 2 === 0 ? '#fb7185' : '#fda4af';
    ctx.fillRect(fx, fy, px * 2, px * 2);
  }

  drawSpriteSmooth(
    ctx,
    bloodMoonSprite,
    moonScreenX - (moonSpriteSz * px) * 0.5,
    moonScreenY - (moonSpriteSz * px) * 0.5,
    px
  );

  // 3. Far Parallax Shattered Gothic Obsidian Monolith Ridges
  const farH = Math.max(18, Math.round(ph * 0.45));
  const farMonolithStrip = getOrBuildPixelSprite('eclipse_far_monoliths', 240, farH, (sCtx, _sw, sh) => {
    drawPixelMountainPeak(sCtx, 42, 12, sh, 44, 46, '#2b0610', '#1c030a', '#110206', '#9f1239', 0);
    drawPixelMountainPeak(sCtx, 128, 6, sh, 52, 50, '#330713', '#21040c', '#120206', '#be123c', 0);
    drawPixelMountainPeak(sCtx, 204, 14, sh, 40, 38, '#2b0610', '#1c030a', '#110206', '#9f1239', 0);
  });
  drawTiledStripSmooth(ctx, farMonolithStrip, parFarScreenX, h * 0.56 - parScreenY * 0.5, w, px);

  // 4. Smooth 60 FPS Anti-Gravity Floating Runic Obelisk Sprites
  const obeliskSprite = getOrBuildPixelSprite('eclipse_floating_obelisk', 18, 38, (sCtx) => {
    // Tapered dark obsidian monolith body
    drawPixelMountainPeak(sCtx, 9, 0, 7, 5, 5, '#27272a', '#18181b', '#09090b', '#fb7185', 0);
    sCtx.fillStyle = '#18181b';
    sCtx.fillRect(4, 7, 10, 18);
    sCtx.fillStyle = '#27272a';
    sCtx.fillRect(4, 7, 3, 18);
    sCtx.fillStyle = '#f43f5e';
    sCtx.fillRect(4, 7, 1, 18);
    // Tapered broken base keel
    sCtx.fillStyle = '#18181b';
    sCtx.fillRect(5, 25, 8, 3);
    sCtx.fillRect(7, 28, 4, 3);
    // Detached levitating stone shards underneath
    sCtx.fillRect(6, 33, 2, 2);
    sCtx.fillRect(10, 35, 2, 2);
    // Glowing scarlet pixel runes carved down the obelisk centerline
    sCtx.fillStyle = '#fb7185';
    sCtx.fillRect(8, 10, 2, 3);
    sCtx.fillRect(7, 15, 4, 1);
    sCtx.fillRect(8, 16, 2, 3);
    sCtx.fillRect(8, 21, 2, 2);
    sCtx.fillStyle = '#fff1f2';
    sCtx.fillRect(8, 11, 1, 1);
    sCtx.fillRect(8, 17, 1, 1);
  });

  const obeliskSpan = w + 180;
  for (let b = 0; b < 5; b++) {
    const ox = wrapModFloat(b * (obeliskSpan / 5) - parObeliskScreenX, obeliskSpan) - 90;
    const oy = h * (0.28 + (b % 3) * 0.11) + Math.sin(t * 1.35 + b * 1.6) * 8 - parScreenY * 0.6;
    drawSpriteSmooth(ctx, obeliskSprite, ox, oy, px);
  }

  // 5. Midground Parallax Ruined Gothic Sanctum Arches & Obsidian Spires Strip
  const midH = Math.max(20, Math.round(ph * 0.36));
  const midSanctumStrip = getOrBuildPixelSprite('eclipse_mid_sanctum', 220, midH, (sCtx, _sw, sh) => {
    // Dark jagged ground base
    drawPixelMountainPeak(sCtx, 38, Math.round(sh * 0.45), sh, 42, 42, '#170308', '#0f0205', '#080103', '#e11d48', 0);
    drawPixelMountainPeak(sCtx, 118, Math.round(sh * 0.42), sh, 48, 48, '#170308', '#0f0205', '#080103', '#e11d48', 0);
    drawPixelMountainPeak(sCtx, 192, Math.round(sh * 0.48), sh, 38, 38, '#170308', '#0f0205', '#080103', '#e11d48', 0);

    // Tall ruined gothic spires & broken archway silhouettes
    const spires = [24, 52, 106, 132, 184];
    for (let i = 0; i < spires.length; i++) {
      const sx0 = spires[i];
      const topY = 2 + (i % 2) * 5;
      sCtx.fillStyle = '#090204';
      sCtx.fillRect(sx0, topY + 5, 7, sh - topY - 5);
      drawPixelMountainPeak(sCtx, sx0 + 3, topY, topY + 6, 4, 4, '#18181b', '#090204', '#090204', '#f43f5e', 0);
      // Crimson rim light along moon-facing edge
      sCtx.fillStyle = '#e11d48';
      sCtx.fillRect(sx0, topY + 5, 1, sh - topY - 5);
      // Glowing gothic lancet window
      sCtx.fillStyle = '#fb7185';
      sCtx.fillRect(sx0 + 3, topY + 9, 1, 5);
    }
    // Connecting gothic arch bridge between spires 106 and 132
    sCtx.fillStyle = '#090204';
    sCtx.fillRect(113, 12, 19, 4);
    sCtx.fillStyle = '#f43f5e';
    sCtx.fillRect(113, 12, 19, 1);
  });
  drawTiledStripSmooth(ctx, midSanctumStrip, parMidScreenX, h * 0.65 - parScreenY, w, px);

  // 6. Smooth 60 FPS Scarlet Mist Banks & Rising Crimson Eclipse Embers
  const mistSpan = w + 180;
  for (let m = 0; m < 5; m++) {
    const mistSprite = getPixelCloudSprite(m, '#fda4af', '#e11d48', '#881337', '#4c0519');
    const mx = wrapModFloat(m * (mistSpan / 5) + t * (12 + (m % 2) * 4) - parMidScreenX * 0.7, mistSpan) - 90;
    const my = h * (0.76 + (m % 2) * 0.07);
    drawSpriteSmooth(ctx, mistSprite, mx, my, px);
  }

  for (let e = 0; e < 24; e++) {
    const ep = (t * (0.14 + (e % 4) * 0.04) + e * 0.23) % 1;
    const ex = wrapModFloat(
      (((e * 193 + 57) % 997) / 997) * w + Math.sin(t * 1.9 + e) * 14 - parMidScreenX,
      w
    );
    const ey = h - ep * (h * 0.78);
    ctx.fillStyle = e % 3 === 0 ? '#fff1f2' : '#fb7185';
    ctx.fillRect(Math.round(ex), Math.round(ey), px, px);
  }

  ctx.restore();
}

// ============================================================================
// SCENERY 7 (Replaced): SPIRIT BLOSSOM TWILIGHT VALLEY (HIGH-BIT PIXEL ART)
// ============================================================================

/**
 * Draws a multi-tiered pixel-art Eastern Pagoda silhouette with upswept eaves and glowing lantern windows.
 */
function drawPixelPagoda(
  sCtx: CanvasRenderingContext2D,
  centerX: number,
  baseY: number,
  tiers = 3
) {
  let curY = baseY;
  for (let tier = 0; tier < tiers; tier++) {
    const bodyW = 14 - tier * 3;
    const bodyH = 5;
    const roofW = bodyW + 8;
    const bx = centerX - Math.floor(bodyW * 0.5);
    const rx = centerX - Math.floor(roofW * 0.5);

    // Pagoda timber story walls
    sCtx.fillStyle = '#0f172a';
    sCtx.fillRect(bx, curY - bodyH, bodyW, bodyH);
    // Warm glowing paper-lantern window panes
    sCtx.fillStyle = '#fbbf24';
    sCtx.fillRect(centerX - 2, curY - bodyH + 1, 2, 3);
    sCtx.fillRect(centerX + 1, curY - bodyH + 1, 2, 3);
    sCtx.fillStyle = '#fef08a';
    sCtx.fillRect(centerX - 1, curY - bodyH + 2, 1, 1);

    // Upswept pixel roof eaves with rose-gold twilight rim
    const roofY = curY - bodyH - 2;
    sCtx.fillStyle = '#1e1b4b';
    sCtx.fillRect(rx + 1, roofY + 1, roofW - 2, 2);
    sCtx.fillRect(rx + 3, roofY, roofW - 6, 1);
    // Upswept wing tips
    sCtx.fillStyle = '#f472b6';
    sCtx.fillRect(rx, roofY, 2, 1);
    sCtx.fillRect(rx + roofW - 2, roofY, 2, 1);
    sCtx.fillRect(rx + 3, roofY, roofW - 6, 1);
    //Tiny hanging red/amber eave lanterns
    sCtx.fillStyle = '#fb923c';
    sCtx.fillRect(rx + 1, roofY + 2, 1, 2);
    sCtx.fillRect(rx + roofW - 2, roofY + 2, 1, 2);

    curY = roofY;
  }
  // Golden finial spire at pagoda apex
  sCtx.fillStyle = '#fde047';
  sCtx.fillRect(centerX, curY - 5, 1, 5);
  sCtx.fillRect(centerX - 1, curY - 3, 3, 1);
}

/**
 * Draws a gnarled pixel-art glowing Spirit Sakura Blossom Tree onto a parallax strip.
 */
function drawPixelSakuraTree(
  sCtx: CanvasRenderingContext2D,
  trunkX: number,
  baseY: number,
  scale = 1
) {
  const th = Math.round(14 * scale);
  // Gnarled dark wood trunk & spreading boughs
  sCtx.fillStyle = '#2e1018';
  sCtx.fillRect(trunkX - 2, baseY - th, 4, th);
  sCtx.fillStyle = '#4c1d28';
  sCtx.fillRect(trunkX - 2, baseY - th, 1, th);
  drawPixelLine(sCtx, trunkX, baseY - Math.round(th * 0.65), trunkX - Math.round(10 * scale), baseY - th - 2, '#2e1018', 2);
  drawPixelLine(sCtx, trunkX, baseY - Math.round(th * 0.75), trunkX + Math.round(10 * scale), baseY - th - 3, '#2e1018', 2);

  // Lush multi-tiered pixel blossom clouds (deep rose -> vibrant pink -> soft sakura blush -> white rim)
  const blobs = [
    { dx: 0, dy: -th - Math.round(6 * scale), r: Math.round(10 * scale) },
    { dx: -Math.round(10 * scale), dy: -th - Math.round(2 * scale), r: Math.round(8 * scale) },
    { dx: Math.round(10 * scale), dy: -th - Math.round(3 * scale), r: Math.round(8 * scale) },
    { dx: -Math.round(5 * scale), dy: -th - Math.round(10 * scale), r: Math.round(7 * scale) },
    { dx: Math.round(6 * scale), dy: -th - Math.round(9 * scale), r: Math.round(7 * scale) },
  ];
  for (const b of blobs) {
    drawPixelDisc(sCtx, trunkX + b.dx, baseY + b.dy + 2, b.r, '#be185d', true);
  }
  for (const b of blobs) {
    drawPixelDisc(sCtx, trunkX + b.dx, baseY + b.dy, b.r, '#ec4899', true);
  }
  for (const b of blobs) {
    drawPixelDisc(sCtx, trunkX + b.dx - 1, baseY + b.dy - 1, Math.max(2, Math.round(b.r * 0.72)), '#f472b6', true);
  }
  for (const b of blobs) {
    drawPixelDisc(sCtx, trunkX + b.dx - 1, baseY + b.dy - 2, Math.max(1, Math.round(b.r * 0.42)), '#fce7f3');
  }
}

export function drawCelestialSanctuaryBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  const px = resolveTexelScale(w, h, overridePx);
  const pw = Math.max(60, Math.ceil(w / px));
  const ph = Math.max(36, Math.ceil(h / px));
  const t = nowMs * 0.001;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. High-Bit Cached Twilight Indigo-to-Rose-to-Peach Horizon Sky Bands & Pearl Crescent Moon
  const staticLayer = getOrBuildStaticLayer('scenery_spirit_blossom_hi', 'v4', pw, ph, (sCtx, sw, sh) => {
    drawDitheredSkyBands(
      sCtx,
      sw,
      sh,
      [
        '#0c0a24',
        '#17143b',
        '#261e57',
        '#3d2970',
        '#5c3482',
        '#82408c',
        '#ad5191',
        '#d66d8e',
        '#f4978e',
        '#fbcfe8',
      ],
      10
    );

    // High-Bit Pixel-Art Pearl Crescent Moon in upper right firmament
    const mx = Math.round(sw * 0.76);
    const my = Math.round(sh * 0.22);
    const mr = Math.max(11, Math.round(Math.min(sw, sh) * 0.095));
    drawPixelDisc(sCtx, mx, my, mr + 5, '#701a75', true);
    drawPixelDisc(sCtx, mx, my, mr, '#fef9c3');
    drawPixelDisc(sCtx, mx - 1, my - 1, mr - 2, '#ffffff');
    // Carve crescent shadow with twilight sky color
    drawPixelDisc(sCtx, mx - Math.round(mr * 0.38), my - Math.round(mr * 0.22), Math.round(mr * 0.85), '#261e57');
  });

  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, pw, ph, 0, 0, w, h);
  }

  const parStarX = camX * 0.02;
  const parFarScreenX = camX * 0.04;
  const parMidScreenX = camX * 0.085;
  const parScreenY = Math.max(-12, Math.min(12, camY * 0.02));

  // 2. Twinkling Twilight Pixel Constellations
  for (let s = 0; s < 55; s++) {
    const sx = Math.round(wrapModFloat((((s * 211 + 19) % 1009) / 1009) * w - parStarX, w));
    const sy = Math.round((((s * 331 + 29) % 997) / 997) * (h * 0.55));
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.1 + s * 1.4);
    if (pulse < 0.3) continue;
    ctx.fillStyle = s % 3 === 0 ? '#fbcfe8' : s % 2 === 0 ? '#fef08a' : '#ffffff';
    ctx.fillRect(sx, sy, px, px);
  }

  // 3. Far Parallax Misty Jade-Indigo Mountain Karst Spires
  const farH = Math.max(20, Math.round(ph * 0.52));
  const farKarstStrip = getOrBuildPixelSprite('spirit_far_karsts', 240, farH, (sCtx, _sw, sh) => {
    drawPixelMountainPeak(sCtx, 42, 10, sh, 34, 36, '#3b2d66', '#2e2252', '#21183d', '#c084fc', 0);
    drawPixelMountainPeak(sCtx, 118, 4, sh, 40, 42, '#433273', '#34265c', '#251a45', '#f472b6', 0);
    drawPixelMountainPeak(sCtx, 192, 12, sh, 36, 34, '#3b2d66', '#2e2252', '#21183d', '#c084fc', 0);
    // Distant miniature shrine silhouette atop middle karst
    drawPixelPagoda(sCtx, 118, 8, 2);
  });
  drawTiledStripSmooth(ctx, farKarstStrip, parFarScreenX, h * 0.5 - parScreenY * 0.4, w, px);

  // 4. Midground Parallax Mountain Crags Crowned with Tiered Pagodas & Giant Spirit Sakura Trees
  const midH = Math.max(26, Math.round(ph * 0.55));
  const midValleyStrip = getOrBuildPixelSprite('spirit_mid_valley', 280, midH, (sCtx, _sw, sh) => {
    // Stepped twilight cliff plateaus
    drawPixelMountainPeak(sCtx, 54, Math.round(sh * 0.48), sh, 52, 50, '#251c47', '#1a1336', '#100b24', '#ec4899', 0);
    drawPixelMountainPeak(sCtx, 152, Math.round(sh * 0.42), sh, 56, 56, '#2a1f4f', '#1d153b', '#120c29', '#f472b6', 0);
    drawPixelMountainPeak(sCtx, 240, Math.round(sh * 0.5), sh, 44, 44, '#251c47', '#1a1336', '#100b24', '#ec4899', 0);

    // Giant Glowing Sakura Spirit Trees & Tiered Pagoda Temples on the cliff crests
    drawPixelSakuraTree(sCtx, 38, Math.round(sh * 0.54), 1.15);
    drawPixelPagoda(sCtx, 66, Math.round(sh * 0.54), 3);

    drawPixelPagoda(sCtx, 144, Math.round(sh * 0.46), 3);
    drawPixelSakuraTree(sCtx, 168, Math.round(sh * 0.5), 1.25);

    drawPixelSakuraTree(sCtx, 236, Math.round(sh * 0.54), 1.0);
  });
  drawTiledStripSmooth(ctx, midValleyStrip, parMidScreenX, h * 0.48 - parScreenY * 0.8, w, px);

  // 5. Smooth 60 FPS Ascending Paper Sky-Lantern Sprites
  const lanternSprite = getOrBuildPixelSprite('spirit_sky_lantern', 9, 12, (sCtx) => {
    // Soft outer warm glow
    drawPixelDisc(sCtx, 4, 5, 4, '#be185d', true);
    // Paper lantern body
    sCtx.fillStyle = '#ea580c';
    sCtx.fillRect(2, 2, 5, 6);
    sCtx.fillStyle = '#fbbf24';
    sCtx.fillRect(3, 3, 3, 4);
    // White-gold candle flame core
    sCtx.fillStyle = '#fffbeb';
    sCtx.fillRect(4, 4, 1, 2);
    // Top & bottom wooden rims + trailing tassel
    sCtx.fillStyle = '#451a03';
    sCtx.fillRect(3, 1, 3, 1);
    sCtx.fillRect(3, 8, 3, 1);
    sCtx.fillStyle = '#f43f5e';
    sCtx.fillRect(4, 9, 1, 2);
  });

  const lanternSpan = w + 120;
  for (let l = 0; l < 11; l++) {
    const lp = (t * (0.045 + (l % 4) * 0.015) + l * 0.19) % 1;
    const lx = wrapModFloat(
      (((l * 179 + 43) % 997) / 997) * lanternSpan + Math.sin(t * 0.9 + l * 1.5) * 16 - parMidScreenX * 0.55,
      lanternSpan
    ) - 60;
    const ly = h * 0.88 - lp * (h * 0.78);
    drawSpriteSmooth(ctx, lanternSprite, lx, ly, px);
  }

  // 6. Smooth 60 FPS Swirling Pink Sakura Blossom Petals
  const petalSprite1 = getOrBuildPixelSprite('sakura_petal_1', 3, 2, (sCtx) => {
    sCtx.fillStyle = '#fbcfe8';
    sCtx.fillRect(0, 0, 2, 1);
    sCtx.fillStyle = '#f472b6';
    sCtx.fillRect(1, 1, 2, 1);
  });
  const petalSprite2 = getOrBuildPixelSprite('sakura_petal_2', 2, 3, (sCtx) => {
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(0, 0, 1, 2);
    sCtx.fillStyle = '#f472b6';
    sCtx.fillRect(1, 1, 1, 2);
  });

  const petalSpanW = w + 100;
  const petalSpanH = h + 60;
  for (let p = 0; p < 34; p++) {
    const phase = (t * (0.06 + (p % 5) * 0.018) + p * 0.137) % 1;
    const pxPos = wrapModFloat(
      (((p * 223 + 61) % 997) / 997) * petalSpanW + t * (18 + (p % 3) * 7) + Math.sin(t * 2.1 + p) * 14 - parMidScreenX * 0.8,
      petalSpanW
    ) - 50;
    const pyPos = -30 + phase * petalSpanH + Math.cos(t * 1.7 + p) * 8;
    const flutter = Math.sin(t * 4.2 + p * 1.9) > 0 ? petalSprite1 : petalSprite2;
    drawSpriteSmooth(ctx, flutter, pxPos, pyPos, px);
  }

  ctx.restore();
}

const SCENERY_BACKDROP_HELPERS: SceneryBackdropHelpers = {
  resolveTexelScale,
  getOrBuildStaticLayer,
  getOrBuildPixelSprite,
  drawDitheredSkyBands,
  drawPixelDisc,
  drawPixelRing,
  drawPixelLine,
  drawPixelMountainPeak,
  getPixelCloudSprite,
  drawSpriteSmooth,
  drawTiledStripSmooth,
  wrapModFloat,
};

/**
 * Unified dispatcher used by both the World Canvas and the Scenic Modulator Live Pixel-Art Preview.
 */
export function drawSceneryThemeBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  theme: WorldSceneryTheme,
  camX = 0,
  camY = 0,
  overridePx?: number
) {
  if (theme === 'aurora_horizon') {
    drawAuroraHorizonBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'solar_flare') {
    drawSolarFlareBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'nebula_drift') {
    drawNebulaDriftBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'frozen_expanse') {
    drawFrozenExpanseBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'autumn_valley') {
    drawAutumnValleyBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'cherry_blossom') {
    drawCherryBlossomBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'industrial_skyline') {
    drawIndustrialSkylineBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'radiation_zone') {
    drawRadiationZoneBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'red_giant_dyson_sphere') {
    drawRedGiantDysonSphereBackdrop(ctx, w, h, nowMs, camX, camY, overridePx, SCENERY_BACKDROP_HELPERS);
  } else if (theme === 'deep_space_station') {
    drawDeepSpaceStationBackdrop(ctx, w, h, nowMs, camX, camY, overridePx);
  } else if (theme === 'apocalyptic_asteroid_rain') {
    drawApocalypticAsteroidRainBackdrop(ctx, w, h, nowMs, camX, camY, overridePx);
  } else if (theme === 'event_horizon') {
    drawEventHorizonBackdrop(ctx, w, h, nowMs, camX, camY, overridePx);
  } else if (theme === 'abyssal_bioluminescent_trench') {
    drawAbyssalTrenchBackdrop(ctx, w, h, nowMs, camX, camY, overridePx);
  } else if (theme === 'cyber_synth_grid') {
    drawCyberSynthGridBackdrop(ctx, w, h, nowMs, camX, camY, overridePx);
  } else if (theme === 'celestial_divinium_sanctuary') {
    drawCelestialSanctuaryBackdrop(ctx, w, h, nowMs, camX, camY, overridePx);
  } else {
    drawBaselineBiomeBackdrop(ctx, w, h, nowMs, 'temperate', 'standard', camX, camY, overridePx);
  }
}

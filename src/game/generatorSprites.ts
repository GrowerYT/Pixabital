import { ITEM_IDS } from './catalog.ts';
import { notifyExternalSpriteReady } from './textureOverrides.ts';

/**
 * Enhanced external sprite assets (ATM Machine 556 retained; Matteragen Engines 551..555
 * now render via crisp procedural luxury crystal-reactor sprites in catalogArt30.ts).
 */
export const MATTERAGEN_SPRITE_ASSETS: Readonly<Record<number, string>> = {
  [ITEM_IDS.ATM_MACHINE]:
    './assets/aistudio/file_00000000c3888246b7f7a2536e8e7853_7cdc51c7.png',
};

export function isEnhancedGeneratorItem(itemId: number): boolean {
  return Object.prototype.hasOwnProperty.call(MATTERAGEN_SPRITE_ASSETS, itemId);
}

export interface FittedSpriteRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Computes a uniform aspect-preserving destination rectangle for a trimmed sprite
 * so it expands cleanly to fill the full world tile height (anchored squarely on the
 * bottom floor edge) while keeping an exact 1:1 pixel aspect ratio without distortion.
 */
export function computeTileFitRect(
  srcW: number,
  srcH: number,
  tileSize: number
): FittedSpriteRect {
  if (srcW <= 0 || srcH <= 0 || tileSize <= 0) {
    return { dx: 0, dy: 0, dw: tileSize, dh: tileSize };
  }
  const scale = Math.min(tileSize / srcW, tileSize / srcH);
  const dw = Math.max(1, Math.round(srcW * scale));
  const dh = Math.max(1, Math.round(srcH * scale));
  const dx = Math.round((tileSize - dw) * 0.5);
  const dy = tileSize - dh;
  return { dx, dy, dw, dh };
}

/**
 * Flood-fills white/near-white matte pixels from seed coordinates to clean transparency
 * and un-mattes anti-aliased boundary pixels touching the white background so dark outlines
 * remain razor-sharp without any grey/white halo.
 */
function clearContiguousWhiteMatte(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  seeds: Array<[number, number]>,
  threshold = 228
): void {
  const visited = new Uint8Array(width * height);
  const cleared = new Uint8Array(width * height);
  const queueX = new Int32Array(width * height);
  const queueY = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isNearWhiteMatte = (idx4: number): boolean => {
    const a = data[idx4 + 3];
    if (a < 16) return true;
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    // Pure or slightly anti-aliased neutral white background pixel
    return minC >= threshold && maxC - minC <= 26;
  };

  for (const [sx, sy] of seeds) {
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
    const p = sy * width + sx;
    if (visited[p]) continue;
    if (!isNearWhiteMatte(p * 4)) continue;
    visited[p] = 1;
    queueX[tail] = sx;
    queueY[tail] = sy;
    tail += 1;
  }

  while (head < tail) {
    const x = queueX[head];
    const y = queueY[head];
    head += 1;
    const p = y * width + x;
    const idx4 = p * 4;
    data[idx4] = 0;
    data[idx4 + 1] = 0;
    data[idx4 + 2] = 0;
    data[idx4 + 3] = 0;
    cleared[p] = 1;

    // 4-neighbor expansion stops strictly at the sprite's crisp dark outlines
    const neighbors: Array<[number, number]> = [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const np = ny * width + nx;
      if (visited[np]) continue;
      if (!isNearWhiteMatte(np * 4)) continue;
      visited[np] = 1;
      queueX[tail] = nx;
      queueY[tail] = ny;
      tail += 1;
    }
  }

  // Pass 2: Defringe 1px boundary ring adjacent to cleared white matte
  // Removes anti-aliased white-blended edge pixels along the black pixel-art contour
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (cleared[p]) continue;
      const idx4 = p * 4;
      if (data[idx4 + 3] === 0) continue;

      const touchesCleared =
        (x > 0 && cleared[p - 1] === 1) ||
        (x + 1 < width && cleared[p + 1] === 1) ||
        (y > 0 && cleared[p - width] === 1) ||
        (y + 1 < height && cleared[p + width] === 1);
      if (!touchesCleared) continue;

      const r = data[idx4];
      const g = data[idx4 + 1];
      const b = data[idx4 + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      // Neutral light/mid-grey fringe pixel produced by black outline blended with white matte
      if (minC >= 120 && maxC - minC <= 28) {
        const lum = (r + g + b) / 3;
        const coverage = Math.max(0, Math.min(1, (240 - lum) / 140));
        if (coverage < 0.25) {
          data[idx4] = 0;
          data[idx4 + 1] = 0;
          data[idx4 + 2] = 0;
          data[idx4 + 3] = 0;
        } else {
          data[idx4] = Math.round(r * 0.25);
          data[idx4 + 1] = Math.round(g * 0.25);
          data[idx4 + 2] = Math.round(b * 0.3);
          data[idx4 + 3] = Math.round(data[idx4 + 3] * coverage);
        }
      }
    }
  }
}

interface CleanedMasterGenerator {
  canvas: HTMLCanvasElement;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
}

const masterCache = new Map<number, CleanedMasterGenerator>();

function getOrBuildCleanedMaster(itemId: number, img: HTMLImageElement): CleanedMasterGenerator {
  const existing = masterCache.get(itemId);
  if (existing) return existing;

  // Step 1: Extract matte at high 512x512 resolution with nearest-neighbor sampling
  // so the pure white background never bleeds into the dark pixel-art contour before removal.
  const workSize = 512;
  const work = document.createElement('canvas');
  work.width = workSize;
  work.height = workSize;
  const wctx = work.getContext('2d')!;
  wctx.imageSmoothingEnabled = false;
  wctx.clearRect(0, 0, workSize, workSize);
  wctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, workSize, workSize);

  const imgData = wctx.getImageData(0, 0, workSize, workSize);
  const { data } = imgData;

  // Flood-fill outer perimeter white matting
  const perimeterSeeds: Array<[number, number]> = [];
  for (let x = 0; x < workSize; x++) {
    perimeterSeeds.push([x, 0], [x, workSize - 1]);
  }
  for (let y = 0; y < workSize; y++) {
    perimeterSeeds.push([0, y], [workSize - 1, y]);
  }
  clearContiguousWhiteMatte(data, workSize, workSize, perimeterSeeds, 224);

  // Open central synthesizer chamber sits around (0.50, 0.53) in all 5 generator sprites
  if (itemId !== ITEM_IDS.ATM_MACHINE) {
    const chamberSeeds: Array<[number, number]> = [
      [Math.round(workSize * 0.5), Math.round(workSize * 0.52)],
      [Math.round(workSize * 0.46), Math.round(workSize * 0.54)],
      [Math.round(workSize * 0.54), Math.round(workSize * 0.54)],
      [Math.round(workSize * 0.5), Math.round(workSize * 0.47)],
      [Math.round(workSize * 0.5), Math.round(workSize * 0.58)],
    ];
    clearContiguousWhiteMatte(data, workSize, workSize, chamberSeeds, 230);
  }
  wctx.putImageData(imgData, 0, 0);

  // Step 2: Measure exact tight non-transparent bounding box
  let minX = workSize;
  let minY = workSize;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < workSize; y++) {
    for (let x = 0; x < workSize; x++) {
      if (data[(y * workSize + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const master: CleanedMasterGenerator = {
    canvas: work,
    cropX: maxX >= minX ? minX : 0,
    cropY: maxY >= minY ? minY : 0,
    cropW: maxX >= minX ? maxX - minX + 1 : workSize,
    cropH: maxY >= minY ? maxY - minY + 1 : workSize,
  };
  masterCache.set(itemId, master);
  return master;
}

function buildFittedGeneratorCanvas(
  itemId: number,
  img: HTMLImageElement,
  targetSize: number
): HTMLCanvasElement {
  const master = getOrBuildCleanedMaster(itemId, img);
  const fit = computeTileFitRect(master.cropW, master.cropH, targetSize);

  // Step 3: Progressive multi-step downsampling (never downscale by > 2x in a single step)
  // so fine pixel-art details, Roman numerals (I..V), and glass tubes stay razor-sharp.
  let curCanvas = document.createElement('canvas');
  let curW = master.cropW;
  let curH = master.cropH;
  curCanvas.width = curW;
  curCanvas.height = curH;
  const cctx = curCanvas.getContext('2d')!;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(
    master.canvas,
    master.cropX,
    master.cropY,
    master.cropW,
    master.cropH,
    0,
    0,
    curW,
    curH
  );

  while (curW > fit.dw * 2 || curH > fit.dh * 2) {
    const nextW = Math.max(fit.dw, Math.round(curW * 0.5));
    const nextH = Math.max(fit.dh, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const sctx = stepCanvas.getContext('2d')!;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
    curCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  const out = document.createElement('canvas');
  out.width = targetSize;
  out.height = targetSize;
  const octx = out.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.clearRect(0, 0, targetSize, targetSize);
  octx.drawImage(curCanvas, 0, 0, curW, curH, fit.dx, fit.dy, fit.dw, fit.dh);
  return out;
}

const loadedImages = new Map<number, HTMLImageElement>();
const fittedCanvasCache = new Map<string, HTMLCanvasElement>();
const loadingStarted = new Set<number>();

/**
 * Initiates asynchronous loading of all 5 enhanced Matteragen Generator sprites.
 * Safe to call repeatedly; invalidates tile/atlas/icon caches automatically as each loads.
 */
export function preloadEnhancedGeneratorSprites(): void {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return;
  for (const [idStr, src] of Object.entries(MATTERAGEN_SPRITE_ASSETS)) {
    const itemId = Number(idStr);
    if (loadingStarted.has(itemId)) continue;
    loadingStarted.add(itemId);

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
      loadedImages.set(itemId, img);
      masterCache.delete(itemId);
      for (const key of Array.from(fittedCanvasCache.keys())) {
        if (key.startsWith(`${itemId}:`)) {
          fittedCanvasCache.delete(key);
        }
      }
      notifyExternalSpriteReady([itemId]);
    };
    img.src = src;
  }
}

/**
 * Returns the trimmed, uniform-aspect fitted canvas for an enhanced Matteragen Engine
 * at the requested square pixel size (e.g. 240px for HiDPI world & icon rendering),
 * or null while the PNG asset is still decoding (allowing immediate procedural fallback).
 */
export function getEnhancedGeneratorCanvas(
  itemId: number,
  targetSize = 240
): HTMLCanvasElement | null {
  if (!isEnhancedGeneratorItem(itemId)) return null;
  if (typeof document === 'undefined') return null;

  preloadEnhancedGeneratorSprites();

  const img = loadedImages.get(itemId);
  if (!img || !img.complete || img.naturalWidth === 0) {
    return null;
  }

  const size = Math.max(16, Math.round(targetSize));
  const key = `${itemId}:${size}`;
  let fitted = fittedCanvasCache.get(key);
  if (!fitted) {
    fitted = buildFittedGeneratorCanvas(itemId, img, size);
    fittedCanvasCache.set(key, fitted);
  }
  return fitted;
}

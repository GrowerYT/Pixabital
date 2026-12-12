import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';
import { isWingCapabilityItem } from './catalog.ts';
import { PLAYER_HEIGHT, PLAYER_MODEL_SCALE, PLAYER_WIDTH } from './constants.ts';
import {
  buildKnightWearableCanvas,
  composeKnightLegFootCanvas,
  drawAnimatedKnightCape,
  drawAnimatedKnightHelmShimmer,
  drawEquippedAuraEffect,
  getKnightArmCanvas,
  isKnightArmorLegOrFoot,
  isKnightArmorTorso,
  isKnightCapeWearable,
  KNIGHT_WEARABLE_LOCALIZATION,
} from './wearableKnightAuraArt.ts';
import {
  type ComputedWornHandToolPose,
  computeEquippedHandItemTipWorldPos,
  computeWornHandToolPose,
  drawEquippedHandItemOnFrontHand,
  getWornHandItemSpec,
  isWornHandSwingTool,
  resolveWornHandGauntletStyle,
} from './wearableHandItemArt.ts';
import {
  buildSciFiWearableCanvas,
  composeSciFiLegFootCanvas,
  drawAnimatedSciFiHelmAndFaceFX,
  drawAnimatedSciFiTorsoAndBackFX,
  getSciFiArmCanvas,
  isSciFiArmorItem,
  isSciFiArmorLegOrFoot,
  isSciFiArmorTorso,
  SCI_FI_WEARABLE_LOCALIZATION,
} from './wearableSciFiArmorArt.ts';

export const DRAGON_BONE_WINGS_IMG_SRC =
  './assets/aistudio/file_000000004b548246aa191527fbd08976_acc22d5c.png';
export const ANGEL_WINGS_IMG_SRC =
  './assets/aistudio/file_00000000904c8246942f849980a90b5a_35e504cc.png';
export const DEVIL_WINGS_IMG_SRC =
  './assets/aistudio/file_0000000006648246be1aba4f12c834a7_d3f5eff8.png';
export const LEGENDARY_STELLAR_WINGS_IMG_SRC =
  './assets/aistudio/file_0000000091648246a7437da3078d29c7_2becede5.png';

export interface DragonBoneWingFrameCoords {
  left: { sx: number; sy: number; sw: number; sh: number; ballX: number; ballY: number };
  right: { sx: number; sy: number; sw: number; sh: number; ballX: number; ballY: number };
}

/**
 * 6-Frame Dragon Bone Wings Sprite Sheet (1024x1536)
 */
export const DRAGON_BONE_WINGS_SPRITE_FRAMES: readonly DragonBoneWingFrameCoords[] = [
  // Frame 0: Tightly folded / tucked
  {
    left: { sx: 324, sy: 8, sw: 175, sh: 255, ballX: 101, ballY: 24 },
    right: { sx: 525, sy: 8, sw: 175, sh: 255, ballX: 72, ballY: 24 },
  },
  // Frame 1: Semi-folded / resting
  {
    left: { sx: 269, sy: 280, sw: 229, sh: 230, ballX: 138, ballY: 24 },
    right: { sx: 526, sy: 280, sw: 228, sh: 230, ballX: 91, ballY: 24 },
  },
  // Frame 2: Neutral ready / semi-spread
  {
    left: { sx: 223, sy: 527, sw: 275, sh: 231, ballX: 170, ballY: 24 },
    right: { sx: 526, sy: 527, sw: 274, sh: 231, ballX: 105, ballY: 24 },
  },
  // Frame 3: Extending / spreading
  {
    left: { sx: 164, sy: 774, sw: 334, sh: 224, ballX: 222, ballY: 24 },
    right: { sx: 526, sy: 774, sw: 334, sh: 224, ballX: 112, ballY: 24 },
  },
  // Frame 4: Wide extended spread
  {
    left: { sx: 102, sy: 1016, sw: 396, sh: 223, ballX: 284, ballY: 24 },
    right: { sx: 526, sy: 1016, sw: 396, sh: 223, ballX: 112, ballY: 24 },
  },
  // Frame 5: Fully extended wide wings (peak jump / glide)
  {
    left: { sx: 58, sy: 1273, sw: 440, sh: 234, ballX: 328, ballY: 24 },
    right: { sx: 526, sy: 1273, sw: 440, sh: 234, ballX: 112, ballY: 24 },
  },
];

/**
 * 5-Frame Angel Wings Sprite Sheet (1024x1536)
 */
export const ANGEL_WINGS_SPRITE_FRAMES: readonly DragonBoneWingFrameCoords[] = [
  {
    left: { sx: 316, sy: 17, sw: 196, sh: 291, ballX: 116, ballY: 36 },
    right: { sx: 512, sy: 17, sw: 196, sh: 291, ballX: 80, ballY: 36 },
  },
  {
    left: { sx: 257, sy: 319, sw: 255, sh: 285, ballX: 165, ballY: 36 },
    right: { sx: 512, sy: 319, sw: 255, sh: 285, ballX: 90, ballY: 36 },
  },
  {
    left: { sx: 188, sy: 611, sw: 324, sh: 285, ballX: 226, ballY: 36 },
    right: { sx: 512, sy: 611, sw: 323, sh: 285, ballX: 97, ballY: 36 },
  },
  {
    left: { sx: 109, sy: 905, sw: 403, sh: 277, ballX: 301, ballY: 36 },
    right: { sx: 512, sy: 905, sw: 404, sh: 277, ballX: 102, ballY: 36 },
  },
  {
    left: { sx: 21, sy: 1194, sw: 491, sh: 300, ballX: 385, ballY: 40 },
    right: { sx: 512, sy: 1194, sw: 492, sh: 300, ballX: 106, ballY: 40 },
  },
];

/**
 * 5-Frame Devil Wings Sprite Sheet (1024x1536)
 */
export const DEVIL_WINGS_SPRITE_FRAMES: readonly DragonBoneWingFrameCoords[] = [
  {
    left: { sx: 343, sy: 29, sw: 166, sh: 285, ballX: 92, ballY: 34 },
    right: { sx: 516, sy: 29, sw: 165, sh: 285, ballX: 73, ballY: 34 },
  },
  {
    left: { sx: 289, sy: 348, sw: 219, sh: 269, ballX: 133, ballY: 34 },
    right: { sx: 518, sy: 348, sw: 216, sh: 269, ballX: 84, ballY: 34 },
  },
  {
    left: { sx: 216, sy: 640, sw: 292, sh: 256, ballX: 198, ballY: 34 },
    right: { sx: 518, sy: 640, sw: 290, sh: 256, ballX: 93, ballY: 34 },
  },
  {
    left: { sx: 162, sy: 926, sw: 346, sh: 232, ballX: 248, ballY: 32 },
    right: { sx: 518, sy: 926, sw: 342, sh: 232, ballX: 96, ballY: 32 },
  },
  {
    left: { sx: 86, sy: 1202, sw: 422, sh: 244, ballX: 320, ballY: 34 },
    right: { sx: 518, sy: 1202, sw: 420, sh: 244, ballX: 100, ballY: 34 },
  },
];

/**
 * 5-Frame Legendary Stellar Wings Sprite Sheet (1024x1536)
 */
export const LEGENDARY_STELLAR_WINGS_SPRITE_FRAMES: readonly DragonBoneWingFrameCoords[] = [
  {
    left: { sx: 308, sy: 28, sw: 203, sh: 294, ballX: 121, ballY: 36 },
    right: { sx: 513, sy: 28, sw: 203, sh: 294, ballX: 82, ballY: 36 },
  },
  {
    left: { sx: 242, sy: 338, sw: 268, sh: 287, ballX: 176, ballY: 36 },
    right: { sx: 512, sy: 338, sw: 270, sh: 287, ballX: 93, ballY: 36 },
  },
  {
    left: { sx: 163, sy: 639, sw: 347, sh: 273, ballX: 247, ballY: 36 },
    right: { sx: 514, sy: 639, sw: 347, sh: 273, ballX: 100, ballY: 36 },
  },
  {
    left: { sx: 73, sy: 924, sw: 439, sh: 269, ballX: 335, ballY: 36 },
    right: { sx: 512, sy: 924, sw: 439, sh: 269, ballX: 104, ballY: 36 },
  },
  {
    left: { sx: 14, sy: 1209, sw: 496, sh: 303, ballX: 388, ballY: 40 },
    right: { sx: 515, sy: 1209, sw: 495, sh: 303, ballX: 107, ballY: 40 },
  },
];

export const WING_SPRITE_SHEET_CONFIG: Readonly<
  Record<
    number,
    {
      src: string;
      frames: readonly DragonBoneWingFrameCoords[];
      showcaseCrop: { sx: number; sy: number; sw: number; sh: number };
      refHeight: number;
    }
  >
> = {
  410: {
    src: DRAGON_BONE_WINGS_IMG_SRC,
    frames: DRAGON_BONE_WINGS_SPRITE_FRAMES,
    showcaseCrop: { sx: 223, sy: 527, sw: 577, sh: 231 },
    refHeight: 230,
  },
  411: {
    src: ANGEL_WINGS_IMG_SRC,
    frames: ANGEL_WINGS_SPRITE_FRAMES,
    showcaseCrop: { sx: 188, sy: 611, sw: 647, sh: 285 },
    refHeight: 236,
  },
  412: {
    src: DEVIL_WINGS_IMG_SRC,
    frames: DEVIL_WINGS_SPRITE_FRAMES,
    showcaseCrop: { sx: 216, sy: 640, sw: 591, sh: 256 },
    refHeight: 228,
  },
  413: {
    src: LEGENDARY_STELLAR_WINGS_IMG_SRC,
    frames: LEGENDARY_STELLAR_WINGS_SPRITE_FRAMES,
    showcaseCrop: { sx: 163, sy: 639, sw: 697, sh: 273 },
    refHeight: 238,
  },
};

export const DRAGON_BONE_WINGS_IMG_CROP = {
  left: DRAGON_BONE_WINGS_SPRITE_FRAMES[2].left,
  right: DRAGON_BONE_WINGS_SPRITE_FRAMES[2].right,
  full: { sx: 223, sy: 527, sw: 577, sh: 231 },
} as const;

export function getDragonBoneWingFrameIndex(
  nowMs: number,
  grounded: boolean,
  vy = 0,
  landing = false,
  frameCount = 6
): number {
  if (frameCount <= 5) {
    if (landing) return 0;
    if (grounded) {
      // Use sculpted outward-spread Stage 1 & Stage 2 frames (matching Dragon Bone Wings' wide idle posture)
      const breath = Math.sin(Math.max(0, nowMs) * 0.0035);
      return breath > 0.2 ? 2 : 1;
    }
    if (vy < -100) {
      const step = Math.floor((Math.max(0, nowMs) / 75) % 4);
      return [2, 3, 4, 4][step];
    } else if (vy < 0) {
      const step = Math.floor((Math.max(0, nowMs) / 90) % 3);
      return [3, 4, 4][step];
    } else {
      const flapSeq = [2, 3, 4, 3, 2, 3];
      const flapIdx = Math.floor((Math.max(0, nowMs) / 85) % flapSeq.length);
      return flapSeq[flapIdx];
    }
  }
  if (landing) {
    return 1;
  }
  if (grounded) {
    // Gentle idle breathing between frame 1 (semi-folded) and frame 2 (relaxed spread)
    const breath = Math.sin(Math.max(0, nowMs) * 0.0035);
    return breath > 0.2 ? 2 : 1;
  }
  // Airborne: extending and flapping through the wide jumping frames!
  if (vy < -100) {
    const step = Math.floor((Math.max(0, nowMs) / 75) % 4);
    return [2, 3, 4, 5][step];
  } else if (vy < 0) {
    const step = Math.floor((Math.max(0, nowMs) / 90) % 3);
    return [4, 5, 5][step];
  } else {
    const flapSeq = [2, 3, 4, 5, 4, 3];
    const flapIdx = Math.floor((Math.max(0, nowMs) / 85) % flapSeq.length);
    return flapSeq[flapIdx];
  }
}

const cachedWingSheetImages = new Map<number, HTMLImageElement>();
const dragonWingFrameCanvasCache = new Map<string, HTMLCanvasElement>();
const wingSheetReadyListeners = new Set<(itemId: number) => void>();

export function onWingSpriteSheetReady(listener: (itemId: number) => void): void {
  wingSheetReadyListeners.add(listener);
}

/**
 * Flood-fills any exterior pure-white background matte around a wing sprite slice
 * while keeping all interior white feathers, bone highlights, or star nodes inside the dark outline 100% opaque.
 */
function scrubWingSliceExteriorWhiteMatte(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  if (width <= 0 || height <= 0) return;
  const imgData = ctx.getImageData(0, 0, width, height);
  const { data } = imgData;

  const isMatte = (idx4: number): boolean => {
    const a = data[idx4 + 3];
    if (a < 16) return true;
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    return minC >= 240 && maxC - minC <= 14;
  };

  // Quick corner check: if all 4 corners are already transparent, skip flood fill
  if (
    data[3] === 0 &&
    data[(width - 1) * 4 + 3] === 0 &&
    data[(height - 1) * width * 4 + 3] === 0 &&
    data[((height - 1) * width + (width - 1)) * 4 + 3] === 0
  ) {
    return;
  }

  const visited = new Uint8Array(width * height);
  const queueX = new Int32Array(width * height);
  const queueY = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const pushSeed = (sx: number, sy: number) => {
    const p = sy * width + sx;
    if (visited[p] || !isMatte(p * 4)) return;
    visited[p] = 1;
    queueX[tail] = sx;
    queueY[tail] = sy;
    tail += 1;
  };

  for (let x = 0; x < width; x++) {
    pushSeed(x, 0);
    pushSeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    pushSeed(0, y);
    pushSeed(width - 1, y);
  }
  // Also seed the center vertical seam in case a full left+right pair is scrubbed
  const midX = Math.floor(width * 0.5);
  for (let y = 0; y < height; y++) {
    pushSeed(midX, y);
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

    if (x > 0) pushSeed(x - 1, y);
    if (x + 1 < width) pushSeed(x + 1, y);
    if (y > 0) pushSeed(x, y - 1);
    if (y + 1 < height) pushSeed(x, y + 1);
  }

  // Strip 1px anti-aliased light halo directly bordering the exterior transparent background
  for (let p = 0; p < width * height; p++) {
    if (visited[p]) continue;
    const idx4 = p * 4;
    if (data[idx4 + 3] === 0) continue;
    const x = p % width;
    const y = (p - x) / width;
    const touchesExterior =
      (x > 0 && visited[p - 1] === 1) ||
      (x + 1 < width && visited[p + 1] === 1) ||
      (y > 0 && visited[p - width] === 1) ||
      (y + 1 < height && visited[p + width] === 1);
    if (!touchesExterior) continue;
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    if (minC >= 224 && maxC - minC <= 18) {
      data[idx4] = 0;
      data[idx4 + 1] = 0;
      data[idx4 + 2] = 0;
      data[idx4 + 3] = 0;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

const WING_OUTLINE_RGB: Record<number, readonly [number, number, number]> = {
  410: [22, 18, 28], // Deep skeletal ink
  411: [23, 34, 54], // Deep celestial navy-slate ink
  412: [22, 10, 19], // Deep abyssal obsidian ink
  413: [19, 15, 43], // Deep cosmic void indigo ink
};

/**
 * Downsamples a scrubbed high-res wing slice to targetW x targetH while preserving:
 * - Internal dark structural outlines (feather shafts, bone struts, golden filigree)
 * - High-contrast specular highlights & glowing veins
 * - A continuous 1px crisp dark pixel-art silhouette border matching Dragon Bone Wings (410)
 */
function downsampleWingSliceCrisp(
  rawSlice: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  itemId: number
): HTMLCanvasElement | null {
  const rctx = rawSlice.getContext('2d');
  if (!rctx) return null;
  const sw = rawSlice.width;
  const sh = rawSlice.height;
  const srcData = rctx.getImageData(0, 0, sw, sh).data;

  const off = document.createElement('canvas');
  off.width = targetW;
  off.height = targetH;
  const octx = off.getContext('2d');
  if (!octx) return null;
  const dstImg = octx.createImageData(targetW, targetH);
  const dst = dstImg.data;
  const [outR, outG, outB] = WING_OUTLINE_RGB[itemId] ?? WING_OUTLINE_RGB[410];

  for (let ty = 0; ty < targetH; ty++) {
    const sy0 = Math.max(0, Math.floor((ty * sh) / targetH));
    const sy1 = Math.min(sh, Math.max(sy0 + 1, Math.ceil(((ty + 1) * sh) / targetH)));
    for (let tx = 0; tx < targetW; tx++) {
      const sx0 = Math.max(0, Math.floor((tx * sw) / targetW));
      const sx1 = Math.min(sw, Math.max(sx0 + 1, Math.ceil(((tx + 1) * sw) / targetW)));

      let totalSamples = 0;
      let opaqueCount = 0;
      let darkCount = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let darkestLum = 999;
      let darkR = outR;
      let darkG = outG;
      let darkB = outB;
      let peakAccentScore = -1;
      let accentR = 0;
      let accentG = 0;
      let accentB = 0;

      for (let sy = sy0; sy < sy1; sy++) {
        const rowBase = sy * sw;
        for (let sx = sx0; sx < sx1; sx++) {
          totalSamples += 1;
          const idx = (rowBase + sx) * 4;
          const a = srcData[idx + 3];
          if (a < 110) continue;
          opaqueCount += 1;
          const r = srcData[idx];
          const g = srcData[idx + 1];
          const b = srcData[idx + 2];
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          if (lum < 76) {
            darkCount += 1;
            if (lum < darkestLum) {
              darkestLum = lum;
              darkR = r;
              darkG = g;
              darkB = b;
            }
          } else {
            sumR += r;
            sumG += g;
            sumB += b;
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            const score = sat * 1.15 + lum * 0.45;
            if (score > peakAccentScore) {
              peakAccentScore = score;
              accentR = r;
              accentG = g;
              accentB = b;
            }
          }
        }
      }

      const dIdx = (ty * targetW + tx) * 4;
      if (opaqueCount < Math.max(1, totalSamples * 0.24)) {
        dst[dIdx + 3] = 0;
        continue;
      }

      const litCount = opaqueCount - darkCount;
      // Preserve crisp internal feather shafts, bone ribs & contour lines
      if (darkCount >= Math.max(2, opaqueCount * 0.34) || litCount <= 0) {
        dst[dIdx] = Math.round(darkR * 0.65 + outR * 0.35);
        dst[dIdx + 1] = Math.round(darkG * 0.65 + outG * 0.35);
        dst[dIdx + 2] = Math.round(darkB * 0.65 + outB * 0.35);
        dst[dIdx + 3] = 255;
      } else {
        const avgR = sumR / litCount;
        const avgG = sumG / litCount;
        const avgB = sumB / litCount;
        // Blend averaged body tone with sharpest local specular/accent sample for crisp pixel contrast
        dst[dIdx] = Math.max(0, Math.min(255, Math.round(avgR * 0.62 + accentR * 0.38)));
        dst[dIdx + 1] = Math.max(0, Math.min(255, Math.round(avgG * 0.62 + accentG * 0.38)));
        dst[dIdx + 2] = Math.max(0, Math.min(255, Math.round(avgB * 0.62 + accentB * 0.38)));
        dst[dIdx + 3] = 255;
      }
    }
  }

  // Enforce continuous 1px crisp dark pixel-art outline around the wing silhouette
  const alphaMask = new Uint8Array(targetW * targetH);
  for (let i = 0; i < targetW * targetH; i++) {
    alphaMask[i] = dst[i * 4 + 3] > 0 ? 1 : 0;
  }
  for (let ty = 0; ty < targetH; ty++) {
    for (let tx = 0; tx < targetW; tx++) {
      const p = ty * targetW + tx;
      if (!alphaMask[p]) continue;
      const isBorder =
        tx === 0 ||
        tx === targetW - 1 ||
        ty === 0 ||
        ty === targetH - 1 ||
        !alphaMask[p - 1] ||
        !alphaMask[p + 1] ||
        !alphaMask[p - targetW] ||
        !alphaMask[p + targetW];
      if (isBorder) {
        const dIdx = p * 4;
        dst[dIdx] = outR;
        dst[dIdx + 1] = outG;
        dst[dIdx + 2] = outB;
        dst[dIdx + 3] = 255;
      }
    }
  }

  octx.putImageData(dstImg, 0, 0);
  return off;
}

export function getWingSpriteSheetImage(itemId: number): HTMLImageElement | null {
  if (typeof document === 'undefined') return null;
  const cfg = WING_SPRITE_SHEET_CONFIG[itemId];
  if (!cfg) return null;
  let img = cachedWingSheetImages.get(itemId) ?? null;
  if (!img && typeof Image !== 'undefined') {
    img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      for (const k of Array.from(dragonWingFrameCanvasCache.keys())) {
        if (k.startsWith(`${itemId}:`) || k === `showcase:${itemId}`) {
          dragonWingFrameCanvasCache.delete(k);
        }
      }
      for (const listener of wingSheetReadyListeners) {
        listener(itemId);
      }
    };
    img.src = cfg.src;
    cachedWingSheetImages.set(itemId, img);
  }
  return img;
}

export function getDragonBoneWingsImage(): HTMLImageElement | null {
  return getWingSpriteSheetImage(410);
}

/**
 * Returns a cleaned, matte-scrubbed showcase canvas of the full left+right wing pair (Stage 2)
 * for catalogue/inventory/world-drop rendering, or null if the sheet hasn't finished decoding.
 */
export function getCleanedWingShowcaseCanvas(itemId: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cfg = WING_SPRITE_SHEET_CONFIG[itemId];
  if (!cfg) return null;
  const imgAsset = getWingSpriteSheetImage(itemId);
  if (!imgAsset || !imgAsset.complete || imgAsset.naturalWidth <= 0) return null;

  const key = `showcase:${itemId}`;
  const cached = dragonWingFrameCanvasCache.get(key);
  if (cached) return cached;

  const { sx, sy, sw, sh } = cfg.showcaseCrop;
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(imgAsset, sx, sy, sw, sh, 0, 0, sw, sh);
  scrubWingSliceExteriorWhiteMatte(off);
  dragonWingFrameCanvasCache.set(key, off);
  return off;
}

function getCachedDragonWingHalfCanvas(
  itemId: number,
  imgAsset: HTMLImageElement,
  frameIdx: number,
  side: 'left' | 'right',
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  targetW: number,
  targetH: number
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || targetW <= 0 || targetH <= 0) return null;
  const key = `${itemId}:${frameIdx}:${side}:${targetW}x${targetH}`;
  const cached = dragonWingFrameCanvasCache.get(key);
  if (cached) return cached;

  // First extract at native crop resolution and scrub any exterior white matte before downscaling
  const rawKey = `${itemId}:${frameIdx}:${side}:raw`;
  let rawSlice = dragonWingFrameCanvasCache.get(rawKey);
  if (!rawSlice) {
    rawSlice = document.createElement('canvas');
    rawSlice.width = sw;
    rawSlice.height = sh;
    const rctx = rawSlice.getContext('2d');
    if (!rctx) return null;
    rctx.imageSmoothingEnabled = false;
    rctx.drawImage(imgAsset, sx, sy, sw, sh, 0, 0, sw, sh);
    scrubWingSliceExteriorWhiteMatte(rawSlice);
    dragonWingFrameCanvasCache.set(rawKey, rawSlice);
  }

  const off = downsampleWingSliceCrisp(rawSlice, targetW, targetH, itemId);
  if (off) {
    dragonWingFrameCanvasCache.set(key, off);
  }
  return off;
}

export interface EquippedWearables {
  head?: number;
  hair?: number;
  face?: number;
  torso?: number;
  back?: number;
  hand?: number;
  legs?: number;
  feet?: number;
  aura?: number;
  bait?: number;
}

export type WearableBodyPart = 'head' | 'hair' | 'face' | 'torso' | 'back' | 'hand' | 'legs' | 'feet';
export type WearableRenderLayer =
  | 'behind_character'
  | 'behind_torso'
  | 'on_torso'
  | 'on_legs'
  | 'on_feet'
  | 'on_face'
  | 'on_head';

export type ModularRenderStage =
  | 'back_wings'
  | 'back_hand'
  | 'back_pack'
  | 'back_foot'
  | 'front_foot'
  | 'torso'
  | 'torso_armor'
  | 'head'
  | 'face'
  | 'face_wearable'
  | 'head_wearable'
  | 'front_hand';

export function isWingWearable(itemId?: number): boolean {
  return isWingCapabilityItem(itemId);
}

export function getModularRenderLayerOrder(equipped?: EquippedWearables): ModularRenderStage[] {
  const hasWings = isWingWearable(equipped?.back);
  const hasNonWingBack = Boolean(equipped?.back && !hasWings);
  const order: ModularRenderStage[] = [];
  if (hasWings) {
    order.push('back_wings');
  }
  order.push('back_hand');
  if (hasNonWingBack) {
    order.push('back_pack');
  }
  order.push(
    'back_foot',
    'front_foot',
    'torso',
    'torso_armor',
    'head',
    'face',
    'face_wearable',
    'head_wearable',
    'front_hand'
  );
  return order;
}

export interface WearableLocalizationSpec {
  itemId: number;
  slot: keyof EquippedWearables;
  bodyPart: WearableBodyPart;
  parentPart: 'head' | 'torso' | 'feet';
  layer: WearableRenderLayer;
  offsetX: number;
  offsetY: number;
  pivotX: number;
  pivotY: number;
  extraTopClearancePx: number;
}

export const WEARABLE_LOCALIZATION: Record<number, WearableLocalizationSpec> = {
  401: {
    // Sunforged Monarch Crown: nested directly atop sculpted cranium bevel in head local space
    itemId: 401,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: -22,
    pivotX: 14,
    pivotY: 14,
    extraTopClearancePx: 12,
  },
  402: {
    // Frontier Ranger Hat: wide-brim expedition hat hugging top forehead in head local space
    itemId: 402,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: -20,
    pivotX: 18,
    pivotY: 16,
    extraTopClearancePx: 11,
  },
  403: {
    // Crystal Sight Visor: locked directly over restyled face eyes inside head rotation space
    itemId: 403,
    slot: 'face',
    bodyPart: 'face',
    parentPart: 'head',
    layer: 'on_face',
    offsetX: -11,
    offsetY: -17,
    pivotX: 0,
    pivotY: 0,
    extraTopClearancePx: 0,
  },
  404: {
    // Aether Feather Wings: left & right shoulder-linked feather wings behind the entire character model
    itemId: 404,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: -10,
    offsetY: -28,
    pivotX: 28,
    pivotY: 10,
    extraTopClearancePx: 0,
  },
  405: {
    // Space Helmet: wraps compact head module with slightly see-through visor & neck seal collar
    itemId: 405,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 2,
    pivotX: 18,
    pivotY: 32,
    extraTopClearancePx: 5,
  },
  406: {
    // Astro Suit: pressurized torso chest armor + linked overlapping gauntlet sleeves & EVA gloves
    itemId: 406,
    slot: 'torso',
    bodyPart: 'torso',
    parentPart: 'torso',
    layer: 'on_torso',
    offsetX: 0,
    offsetY: 0,
    pivotX: 16,
    pivotY: 36,
    extraTopClearancePx: 0,
  },
  407: {
    // Astro Pants: waist utility girdle anchored to torso + padded leg armor anchored to leg/foot bones
    itemId: 407,
    slot: 'legs',
    bodyPart: 'legs',
    parentPart: 'torso',
    layer: 'on_torso',
    offsetX: 0,
    offsetY: 0,
    pivotX: 16,
    pivotY: 36,
    extraTopClearancePx: 0,
  },
  408: {
    // Astro Boots: cushioned ankle collar + cyan thruster sole fitted tightly over feet/ankles
    itemId: 408,
    slot: 'feet',
    bodyPart: 'feet',
    parentPart: 'feet',
    layer: 'on_feet',
    offsetX: 0,
    offsetY: 0,
    pivotX: 7,
    pivotY: 3,
    extraTopClearancePx: 0,
  },
  409: {
    // Lifesup Backpack: twin-hose PLSS oxygen pack anchored directly behind the torso
    itemId: 409,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_torso',
    offsetX: -12,
    offsetY: -18,
    pivotX: 20,
    pivotY: 16,
    extraTopClearancePx: 0,
  },
  410: {
    // Dragon Bone Wings: paired left/right skeletal wing cutouts anchored symmetrically behind left & right shoulders & entire character model
    itemId: 410,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: 0,
    offsetY: -33,
    pivotX: 18,
    pivotY: 4,
    extraTopClearancePx: 0,
  },
  411: {
    // Angel Wings: paired celestial seraphim wings with identical dimensional occupancy & 6-frame shoulder articulation
    itemId: 411,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: 0,
    offsetY: -33,
    pivotX: 18,
    pivotY: 4,
    extraTopClearancePx: 0,
  },
  412: {
    // Demonic Wings: paired abyssal archfiend bat wings with identical dimensional occupancy & 6-frame shoulder articulation
    itemId: 412,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: 0,
    offsetY: -33,
    pivotX: 18,
    pivotY: 4,
    extraTopClearancePx: 0,
  },
  413: {
    // Legendary Stellar Wings: paired cosmic nebula constellation wings with identical dimensional occupancy & 6-frame shoulder articulation
    itemId: 413,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: 0,
    offsetY: -33,
    pivotX: 18,
    pivotY: 4,
    extraTopClearancePx: 0,
  },
  ...KNIGHT_WEARABLE_LOCALIZATION,
  ...SCI_FI_WEARABLE_LOCALIZATION,
};

export function getWearableLocalization(itemId?: number): WearableLocalizationSpec | undefined {
  if (!itemId) return undefined;
  return WEARABLE_LOCALIZATION[itemId];
}

// Full player visual dimensions upscaled by 15% (PLAYER_MODEL_SCALE = 1.15)
export const PLAYER_LOGICAL_W = Math.round(48 * PLAYER_MODEL_SCALE); // 55px
export const PLAYER_LOGICAL_H = Math.round(74 * PLAYER_MODEL_SCALE); // 85px
export const PLAYER_HD_SCALE = 1;

export type PlayerPose =
  | 'idle'
  | 'idle0'
  | 'idle1'
  | 'idle2'
  | 'idle3'
  | 'idle4'
  | 'idle5'
  | 'idle6'
  | 'idle7'
  | 'walk0'
  | 'walk1'
  | 'walk2'
  | 'walk3'
  | 'walk4'
  | 'walk5'
  | 'walk6'
  | 'walk7'
  | 'jump'
  | 'fall'
  | 'land'
  | 'punch'
  | 'punch0'
  | 'punch1'
  | 'punch2'
  | 'punch3'
  | 'mine'
  | 'mine0'
  | 'mine1'
  | 'mine2'
  | 'mine3'
  | 'place'
  | 'fish_cast'
  | 'fish_hold'
  | 'fish_reel';

export interface CharacterAnimParams {
  facing: 1 | -1;
  vx: number;
  vy: number;
  grounded: boolean;
  punching: boolean;
  placing: boolean;
  shirtColor: string;
  walkPhase: number;
  nowMs: number;
  punchProgress: number;
  placeProgress?: number;
  actionKind?: 'punch' | 'mine';
  /** Directional vector from player shoulder center to target action tile in world space */
  aimX?: number;
  aimY?: number;
  landing?: boolean;
  fishingState?: 'none' | 'hold' | 'reel' | 'yank';
  fishingYankProgress?: number;
  equipped?: EquippedWearables;
  /** Renders the Default Player body in sculpted stone-grey statue tones for Mannequin blocks */
  statueGrey?: boolean;
  /** Disables breathing bob, eye blinking, and idle wing/hand oscillation for static Mannequin display */
  staticPose?: boolean;
}

export type FaceExpression =
  | 'neutral'
  | 'blink'
  | 'walk'
  | 'jump'
  | 'fall'
  | 'land'
  | 'effort'
  | 'focus';

export type TorsoVariant = 'neutral' | 'twist' | 'stretch';
export type HandVariant = 'rest' | 'swing_fwd' | 'swing_back' | 'strike' | 'raise';
export type FootVariant = 'stand' | 'stride_fwd' | 'stride_back' | 'jump_tuck' | 'land_crouch';

export interface CharacterPartTextures {
  head: HTMLCanvasElement;
  faces: Record<FaceExpression, HTMLCanvasElement>;
  torsos: Record<TorsoVariant, HTMLCanvasElement>;
  handsFront: Record<HandVariant, HTMLCanvasElement>;
  handsBack: Record<HandVariant, HTMLCanvasElement>;
  feetFront: Record<FootVariant, HTMLCanvasElement>;
  feetBack: Record<FootVariant, HTMLCanvasElement>;
  pickaxe: HTMLCanvasElement;
  placeCube: HTMLCanvasElement;
  fishingRod: HTMLCanvasElement;
}

export interface SubLayerTransform {
  x: number;
  y: number;
  pivotX: number;
  pivotY: number;
  angleRad: number;
}

export interface ModularPlayerRigState {
  centerX: number;
  groundBottomY: number;
  topBoxY: number;
  facing: 1 | -1;
  scaleX: number;
  scaleY: number;
  faceExpr: FaceExpression;
  torsoVariant: TorsoVariant;
  frontHandVariant: HandVariant;
  backHandVariant: HandVariant;
  frontFootVariant: FootVariant;
  backFootVariant: FootVariant;
  head: SubLayerTransform;
  faceOffsetX: number;
  faceOffsetY: number;
  torso: SubLayerTransform;
  handFront: SubLayerTransform;
  handBack: SubLayerTransform;
  footFront: SubLayerTransform;
  footBack: SubLayerTransform;
  activeProp: 'none' | 'pickaxe' | 'placeCube' | 'fishingRod';
  equippedHandItemId: number | null;
  wornHandPose: ComputedWornHandToolPose | null;
  equippedHandTipWorld: { tipX: number; tipY: number } | null;
}

const INK = THEME.ink.outline; // #151b26 crisp pixel outline matching world blocks
const TEX = 2; // 2x2 logical pixels per texel (24x37 texel grid = crisp block-world pixel art)

const SKIN = {
  spec: '#fff3df',
  lit: '#fbd7b5',
  hi: '#f0be93',
  mid: '#e0a373',
  warm: '#c98655',
  shade: '#ad6b3d',
  deep: '#854b24',
};

const BACK_SKIN = {
  lit: '#e0a373',
  hi: '#c98655',
  mid: '#b37041',
  warm: '#99592e',
  shade: '#7d441f',
  deep: '#5e3013',
};

const STATUE_SKIN = {
  spec: '#f8fafc',
  lit: '#e2e8f0',
  hi: '#cbd5e1',
  mid: '#94a3b8',
  warm: '#64748b',
  shade: '#475569',
  deep: '#334155',
};

const STATUE_BACK_SKIN = {
  lit: '#94a3b8',
  hi: '#64748b',
  mid: '#475569',
  warm: '#334155',
  shade: '#1e293b',
  deep: '#0f172a',
};

/**
 * Blocky texel buffer (TEX = 2) with rectilinear/chamfered box helpers
 * so shapes have crisp, structured pixel-art corners rather than overly round circles.
 */
function createTexelBuffer(gridW: number, gridH: number) {
  const cells: (string | null)[] = new Array(gridW * gridH).fill(null);

  const set = (x: number, y: number, col: string | null) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return;
    cells[iy * gridW + ix] = col;
  };

  const fill = (x: number, y: number, w: number, h: number, col: string | null) => {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const w0 = Math.round(w);
    const h0 = Math.round(h);
    for (let dy = 0; dy < h0; dy++) {
      for (let dx = 0; dx < w0; dx++) {
        set(x0 + dx, y0 + dy, col);
      }
    }
  };

  /**
   * Draws a structured pixel-art block with a 1-texel corner chamfer (not round!)
   * and crisp 1-texel dark ink border.
   */
  const chamferBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    baseCol: string,
    litCol: string,
    shadeCol: string,
    chamfer = 1
  ) => {
    // Outer ink silhouette with 1-texel stepped corner bevel
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cornerDist =
          (dx < chamfer && dy < chamfer && dx + dy < chamfer) ||
          (dx >= w - chamfer && dy < chamfer && (w - 1 - dx) + dy < chamfer) ||
          (dx < chamfer && dy >= h - chamfer && dx + (h - 1 - dy) < chamfer) ||
          (dx >= w - chamfer && dy >= h - chamfer && (w - 1 - dx) + (h - 1 - dy) < chamfer);
        if (!cornerDist) {
          set(x + dx, y + dy, INK);
        }
      }
    }
    // Inner skin fill + Planar top-left lighting & right/bottom planar shading
    for (let dy = 1; dy < h - 1; dy++) {
      for (let dx = 1; dx < w - 1; dx++) {
        const onOuter =
          (dx === 1 && dy === 1 && chamfer >= 1) ||
          (dx === w - 2 && dy === 1 && chamfer >= 1) ||
          (dx === 1 && dy === h - 2 && chamfer >= 1) ||
          (dx === w - 2 && dy === h - 2 && chamfer >= 1);
        if (onOuter) {
          set(x + dx, y + dy, INK);
          continue;
        }
        let col = baseCol;
        if (dy <= 2 || dx <= 2) col = litCol;
        if (dx >= w - 3 || dy >= h - 2) col = shadeCol;
        set(x + dx, y + dy, col);
      }
    }
  };

  const toCanvas = (): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = gridW * TEX;
    c.height = gridH * TEX;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const col = cells[y * gridW + x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x * TEX, y * TEX, TEX, TEX);
      }
    }
    return c;
  };

  return { set, fill, chamferBox, toCanvas };
}

/**
 * Builds the default naked player character on a crisp TEX=2 (24x37 texel) pixel-art grid:
 * - Sculpted, 25% smaller Head module (15x13 texels cranium = 30x26 px, vs old bulky 20x18 cube)
 *   with a tapered jawline, rounded crown bevel, and a hidden sub-chin neck column (y = 12..14)
 *   that sits merged inside the Torso collar at rest and reveals dynamically during movement/tilts.
 * - Restyled, expressive Face module (11x7 texels = 22x14 px) tailored to the sculpted head contour.
 * - Compact lower-leg & foot module (9x9 texels = 18x18 px) + balanced torso (16x18 texels = 32x36 px)
 *   and proportioned arms (8x15 texels = 16x30 px).
 */
function buildDefaultNakedPartTextures(
  skinPal = SKIN,
  backSkinPal = BACK_SKIN,
  isStatue = false
): CharacterPartTextures {
  // ============================================================================
  // 1. HEAD SUB-LAYER (15x13 texels = 30x26 px; cranium is 14x13 texels = 28x26 px, >25% smaller!)
  // Sculpted, non-cubic head silhouette: 2-texel top crown bevel, tapered cheekbone-to-chin jaw,
  // and compact ear tab. At rest, its chin (y = 12) sits flush on top of the Torso collarbone,
  // covering the tucked neck column until movement/jumping lifts or tilts the head.
  // ============================================================================
  const headBuf = createTexelBuffer(15, 13);
  // 1) Sculpted cranium & tapered jaw (x = 1..14, y = 0..12) — NOT a bulky cube!
  // Upper cranium dome with 2-texel chamfered crown corners (y = 0..9)
  headBuf.chamferBox(1, 0, 14, 10, skinPal.mid, skinPal.lit, skinPal.warm, 2);
  // Tapered lower cheek & chin block (x = 2..13, y = 7..12) so the jaw narrows naturally instead of a square box
  headBuf.chamferBox(2, 7, 12, 6, skinPal.mid, skinPal.hi, skinPal.warm, 1);
  // Seamless interior face plane merge & multi-tone anatomical shading
  headBuf.fill(3, 2, 10, 9, skinPal.mid);
  // Soft rounded crown & forehead specular highlight
  headBuf.fill(4, 1, 7, 1, skinPal.spec);
  headBuf.fill(3, 2, 9, 2, skinPal.lit);
  headBuf.fill(2, 3, 3, 5, skinPal.hi);
  // Sculpted temple, cheekbone highlight, and tapered chin shadow
  headBuf.set(2, 3, skinPal.lit);
  headBuf.fill(12, 3, 2, 6, skinPal.warm);
  headBuf.fill(4, 11, 8, 1, skinPal.shade);
  headBuf.set(3, 10, skinPal.warm);
  headBuf.set(12, 10, skinPal.shade);

  // 2) Compact sculpted ear tab on left temple (x = 0..2, y = 5..9)
  headBuf.fill(0, 5, 2, 4, INK);
  headBuf.fill(1, 6, 1, 2, skinPal.warm);
  headBuf.set(1, 6, skinPal.lit);
  const head = headBuf.toCanvas();

  // ============================================================================
  // 2. FACE SUB-LAYER (11x7 texels = 22x14 px)
  // Restyled to fit the 25% smaller sculpted head while retaining full expressive brows,
  // crisp dual-tone eyes, nose bridge step, and animated mouths.
  // ============================================================================
  const buildFace = (expr: FaceExpression): HTMLCanvasElement => {
    const f = createTexelBuffer(11, 7);
    const brow = skinPal.deep;
    const eyeSclera = isStatue ? '#e2e8f0' : '#ffffff';
    const eyeIris = isStatue ? '#64748b' : '#315285';

    if (expr === 'blink') {
      f.fill(1, 1, 3, 1, brow);
      f.fill(6, 1, 3, 1, brow);
      f.fill(1, 3, 3, 1, INK);
      f.fill(6, 3, 3, 1, INK);
      f.set(5, 4, skinPal.shade);
      f.fill(4, 5, 3, 1, skinPal.deep);
      return f.toCanvas();
    }

    // Restyled expressive brows
    if (expr === 'effort') {
      f.set(1, 0, brow);
      f.fill(2, 1, 2, 1, brow);
      f.fill(6, 1, 2, 1, brow);
      f.set(8, 0, brow);
    } else if (expr === 'jump' || expr === 'fall') {
      f.fill(1, 0, 3, 1, brow);
      f.fill(6, 0, 3, 1, brow);
    } else {
      f.fill(1, 1, 3, 1, brow);
      f.fill(6, 1, 3, 1, brow);
    }

    // Crisp proportioned 3x2 pixel-art eyes with iris highlight
    const eyeY = expr === 'jump' ? 1 : 2;
    const shiftX = expr === 'walk' || expr === 'focus' || expr === 'effort' ? 1 : 0;
    // Left eye
    f.fill(1, eyeY, 3, 2, eyeSclera);
    f.fill(1 + shiftX, eyeY, 2, 2, INK);
    f.set(1 + shiftX, eyeY, eyeIris);
    // Right eye
    f.fill(6, eyeY, 3, 2, eyeSclera);
    f.fill(6 + shiftX, eyeY, 2, 2, INK);
    f.set(6 + shiftX, eyeY, eyeIris);

    // Subtle nose pixel step
    f.set(5, 4, skinPal.shade);

    // Expressive mouth fitted to tapered chin
    if (expr === 'effort') {
      f.fill(3, 5, 4, 2, INK);
      f.fill(4, 5, 2, 1, eyeSclera);
    } else if (expr === 'fall') {
      f.fill(4, 5, 2, 2, INK);
    } else if (expr === 'land') {
      f.fill(3, 5, 4, 1, skinPal.deep);
    } else if (expr === 'focus') {
      f.fill(4, 5, 3, 1, INK);
    } else {
      f.fill(4, 5, 2, 1, skinPal.deep);
      f.set(6, 5, skinPal.shade);
    }
    return f.toCanvas();
  };

  // ============================================================================
  // 3. TORSO SUB-LAYER (16x18 texels = 32x36 px)
  // Compact athletic taper: refined 14-texel shoulders/chest (y = 1..6) with tucked neck (y = 0..2),
  // visibly narrowed 10-texel waist/belly (y = 7..10), soft 12-texel iliac hip crest (y = 11..13),
  // and arched leg-socket cutouts tapering to a distinct 6-texel sculpted crotch/pelvis (y = 14..17).
  // ============================================================================
  const buildTorso = (variant: TorsoVariant): HTMLCanvasElement => {
    const t = createTexelBuffer(16, 18);
    const shift = variant === 'twist' ? 1 : 0;

    // Helper to stamp a horizontal contoured body row with 1px ink outline on both outer edges
    const span = (y: number, x0: number, x1: number, baseColor: string, outline = true) => {
      if (outline) {
        t.set(x0, y, INK);
        t.set(x1, y, INK);
        if (x1 - x0 > 1) {
          t.fill(x0 + 1, y, x1 - x0 - 1, 1, baseColor);
        }
      } else {
        t.fill(x0, y, x1 - x0 + 1, 1, baseColor);
      }
    };

    // 0) Tucked neck column integrated into top center of Torso (x = 5..10, y = 0..2)
    // Covered by the Head's chin at default resting state; revealed dynamically on motion/tilt!
    t.fill(5, 0, 6, 3, INK);
    t.fill(6, 0, 4, 2, skinPal.shade);
    t.fill(6, 0, 2, 2, skinPal.warm);

    // 1) Refined 14-texel upper chest & shoulder girdle (x = 1..14, y = 1..6)
    t.fill(2, 1, 12, 1, INK);
    span(2, 1, 14, skinPal.mid);
    span(3, 1, 14, skinPal.mid);
    span(4, 1, 14, skinPal.mid);
    span(5, 1, 14, skinPal.mid);
    span(6, 2, 13, skinPal.mid);
    // Clean shoulder chamfer corners
    t.set(1, 2, INK);
    t.set(14, 2, INK);
    t.set(2, 6, INK);
    t.set(13, 6, INK);

    // 2) Visibly narrowed 10-texel athletic waist & belly (x = 3..12, y = 7..10)
    span(7, 3, 12, skinPal.mid);
    span(8, 3, 12, skinPal.mid);
    span(9, 3, 12, skinPal.mid);
    span(10, 3, 12, skinPal.mid);

    // 3) Soft 12-texel iliac hip crest transitioning into arched leg sockets (y = 11..13)
    span(11, 2, 13, skinPal.mid);
    span(12, 2, 13, skinPal.mid);
    span(13, 3, 12, skinPal.mid);

    // 4) Sculpted lower pelvis & crotch taper with clean arched hip cutouts (y = 14..17)
    span(14, 4, 11, skinPal.warm);
    span(15, 5, 10, skinPal.warm);
    span(16, 5, 10, skinPal.shade);
    t.fill(6, 17, 4, 1, INK);

    // Collarbone throat transition pocket where tucked neck merges into chest
    t.fill(6, 1, 4, 1, skinPal.shade);
    t.fill(6, 2, 4, 1, skinPal.warm);

    // Upper-chest directional light & sculpted pectoral plates
    t.fill(2, 2, 4, 1, skinPal.lit);
    t.fill(10, 2, 3, 1, skinPal.hi);
    t.fill(3, 2, 2, 1, skinPal.spec);
    t.fill(2 + shift, 3, 5, 3, skinPal.lit);
    t.fill(8 + shift, 3, 4, 3, skinPal.hi);
    // Subtle pectoral underside & sternum crease
    t.fill(3 + shift, 6, 4, 1, skinPal.warm);
    t.fill(8 + shift, 6, 4, 1, skinPal.shade);
    t.fill(7 + shift, 3, 1, 7, skinPal.warm);

    // Tapered athletic belly, obliques & navel shading (y = 7..10)
    t.fill(4, 7, 1, 4, skinPal.lit); // left oblique rim light
    t.fill(11, 7, 1, 4, skinPal.shade); // right oblique shadow
    t.fill(5 + shift, 7, 2, 2, skinPal.lit);
    t.fill(8 + shift, 7, 2, 2, skinPal.hi);
    t.fill(5 + shift, 9, 2, 1, skinPal.hi);
    t.fill(8 + shift, 9, 2, 1, skinPal.mid);
    t.set(7 + shift, 10, skinPal.deep); // subtle navel

    // Soft iliac hip contour & pelvic V-lines (y = 11..15)
    t.fill(3, 11, 3, 2, skinPal.hi);
    t.fill(10, 11, 3, 2, skinPal.warm);
    t.fill(6 + shift, 11, 4, 2, skinPal.mid);
    t.fill(4, 13, 3, 1, skinPal.warm);
    t.fill(9, 13, 3, 1, skinPal.shade);
    t.fill(5, 14, 3, 1, skinPal.warm);
    t.fill(8, 14, 3, 1, skinPal.shade);
    t.fill(6, 15, 4, 1, skinPal.shade);
    t.fill(6, 16, 4, 1, skinPal.deep);

    if (variant === 'stretch') {
      t.fill(3, 2, 10, 2, skinPal.lit);
    }
    return t.toCanvas();
  };

  // ============================================================================
  // 4. HANDS / ARMS SUB-LAYER (8x15 texels = 16x30 px)
  // Proportioned 7-texel (14px) wide arm with a 1-texel chamfered shoulder block (pivotX = 7, pivotY = 5)
  // sized to reach the compact hip/pelvis line naturally without dangling past the shortened legs!
  // ============================================================================
  const buildHand = (front: boolean, variant: HandVariant): HTMLCanvasElement => {
    const pal = front ? skinPal : backSkinPal;
    const b = createTexelBuffer(8, 15);

    if (variant === 'strike') {
      // Extended muscular punch/swing arm + wider 8-texel blocky fist at bottom
      b.chamferBox(0, 0, 7, 10, pal.mid, pal.lit, pal.warm, 1);
      b.chamferBox(0, 8, 8, 7, pal.hi, pal.lit, pal.shade, 1);
      // Seamless elbow merge & knuckle highlight
      b.fill(1, 7, 5, 3, pal.mid);
      b.fill(2, 10, 5, 3, pal.lit);
      b.fill(5, 9, 2, 2, pal.warm); // thumb step
      return b.toCanvas();
    }

    if (variant === 'raise') {
      // Raised arm block
      b.chamferBox(0, 0, 7, 15, pal.mid, pal.lit, pal.warm, 1);
      b.fill(1, 10, 5, 4, pal.lit);
      return b.toCanvas();
    }

    if (variant === 'swing_fwd') {
      // Stepped forward-angled forearm & blocky hand
      b.chamferBox(0, 0, 7, 9, pal.mid, pal.lit, pal.warm, 1);
      b.chamferBox(1, 6, 7, 9, pal.hi, pal.lit, pal.shade, 1);
      b.fill(1, 5, 5, 3, pal.mid);
      b.fill(2, 10, 5, 3, pal.lit);
      return b.toCanvas();
    }

    if (variant === 'swing_back') {
      // Trailing stride arm
      b.chamferBox(1, 0, 7, 9, pal.mid, pal.hi, pal.warm, 1);
      b.chamferBox(0, 6, 7, 9, pal.mid, pal.hi, pal.shade, 1);
      b.fill(1, 5, 5, 3, pal.mid);
      return b.toCanvas();
    }

    // 'rest': Sturdy 7x15 texel (14x30 px) chiseled shoulder, bicep, forearm, and hand
    b.chamferBox(0, 0, 7, 15, pal.mid, pal.lit, pal.warm, 1);
    // Deltoid shoulder highlight at top (connects into Torso shoulder)
    if (front) {
      b.fill(1, 1, 4, 3, skinPal.spec);
      b.fill(1, 4, 4, 3, skinPal.lit);
    }
    // Elbow crease & blocky hand / fingers at bottom (y = 10..13)
    b.fill(2, 7, 3, 1, pal.warm);
    b.fill(1, 10, 5, 3, pal.lit);
    b.fill(2, 13, 4, 1, pal.shade);
    return b.toCanvas();
  };

  // ============================================================================
  // 5. FEET / LOWER-LEGS SUB-LAYER (9x9 texels = 18x18 px — HALF the previous 18-texel height!)
  // Upper elongated thigh portion cut off completely, leaving a compact lower-leg/ankle cuff
  // (y = 0..4) overlapping the pelvis hip socket + a chunky 9-texel (18px) flat-soled blocky
  // foot planted flush at y = 0 (bottom of hitbox).
  // ============================================================================
  const buildFoot = (front: boolean, variant: FootVariant): HTMLCanvasElement => {
    const pal = front ? skinPal : backSkinPal;
    const b = createTexelBuffer(9, 9);

    if (variant === 'jump_tuck') {
      b.chamferBox(0, 0, 7, 5, pal.mid, pal.lit, pal.warm, 1);
      b.chamferBox(1, 3, 8, 5, pal.hi, pal.lit, pal.shade, 1);
      b.fill(1, 2, 5, 3, pal.mid);
      return b.toCanvas();
    }

    if (variant === 'land_crouch') {
      b.chamferBox(0, 1, 7, 5, pal.mid, pal.lit, pal.warm, 1);
      b.chamferBox(0, 4, 9, 5, pal.hi, pal.lit, pal.shade, 1);
      b.fill(1, 3, 5, 2, pal.mid);
      b.fill(1, 7, 7, 1, pal.shade);
      return b.toCanvas();
    }

    if (variant === 'stride_fwd') {
      b.chamferBox(0, 0, 7, 5, pal.mid, pal.lit, pal.warm, 1);
      b.chamferBox(1, 3, 8, 6, pal.hi, pal.lit, pal.shade, 1);
      b.fill(1, 2, 5, 3, pal.mid);
      b.fill(2, 7, 6, 1, pal.shade);
      return b.toCanvas();
    }

    if (variant === 'stride_back') {
      b.chamferBox(1, 0, 7, 5, pal.mid, pal.hi, pal.warm, 1);
      b.chamferBox(0, 3, 8, 6, pal.mid, pal.hi, pal.shade, 1);
      b.fill(1, 2, 5, 3, pal.mid);
      b.fill(1, 7, 6, 1, pal.shade);
      return b.toCanvas();
    }

    // 'stand': Compact 7-texel lower leg & ankle + 9-texel (18px) flat foot flush at bottom (y = 8)
    b.chamferBox(0, 0, 7, 6, pal.mid, pal.lit, pal.warm, 1);
    b.chamferBox(0, 3, 9, 6, pal.hi, pal.lit, pal.shade, 1);
    // Seamless ankle merge and flat foot sole
    b.fill(1, 2, 5, 3, pal.mid);
    b.fill(2, 4, 6, 2, pal.lit);
    b.fill(1, 7, 7, 1, pal.shade);
    return b.toCanvas();
  };

  // ============================================================================
  // Held Action Props (Pickaxe, Block Cube, Fishing Rod) on TEX=2 grid
  // ============================================================================
  const buildPickaxe = (): HTMLCanvasElement => {
    const p = createTexelBuffer(12, 12);
    for (let i = 0; i < 8; i++) {
      p.fill(1 + i, 9 - i, 3, 3, INK);
      p.set(2 + i, 10 - i, '#c98552');
    }
    p.chamferBox(5, 0, 7, 5, THEME.metal.steelMid, THEME.metal.steelLit, THEME.stone.shadow, 1);
    return p.toCanvas();
  };

  const buildPlaceCube = (): HTMLCanvasElement => {
    const c = createTexelBuffer(8, 8);
    c.chamferBox(0, 0, 8, 8, THEME.wood.mid, THEME.wood.highlight, THEME.wood.deep, 1);
    return c.toCanvas();
  };

  const buildFishingRod = (): HTMLCanvasElement => {
    const r = createTexelBuffer(12, 12);
    for (let i = 0; i < 10; i++) {
      r.fill(1 + i, 10 - i, 2, 2, INK);
      r.set(1 + i, 10 - i, i >= 8 ? '#ff6255' : '#e0a960');
    }
    return r.toCanvas();
  };

  return {
    head,
    faces: {
      neutral: buildFace('neutral'),
      blink: buildFace('blink'),
      walk: buildFace('walk'),
      jump: buildFace('jump'),
      fall: buildFace('fall'),
      land: buildFace('land'),
      effort: buildFace('effort'),
      focus: buildFace('focus'),
    },
    torsos: {
      neutral: buildTorso('neutral'),
      twist: buildTorso('twist'),
      stretch: buildTorso('stretch'),
    },
    handsFront: {
      rest: buildHand(true, 'rest'),
      swing_fwd: buildHand(true, 'swing_fwd'),
      swing_back: buildHand(true, 'swing_back'),
      strike: buildHand(true, 'strike'),
      raise: buildHand(true, 'raise'),
    },
    handsBack: {
      rest: buildHand(false, 'rest'),
      swing_fwd: buildHand(false, 'swing_fwd'),
      swing_back: buildHand(false, 'swing_back'),
      strike: buildHand(false, 'strike'),
      raise: buildHand(false, 'raise'),
    },
    feetFront: {
      stand: buildFoot(true, 'stand'),
      stride_fwd: buildFoot(true, 'stride_fwd'),
      stride_back: buildFoot(true, 'stride_back'),
      jump_tuck: buildFoot(true, 'jump_tuck'),
      land_crouch: buildFoot(true, 'land_crouch'),
    },
    feetBack: {
      stand: buildFoot(false, 'stand'),
      stride_fwd: buildFoot(false, 'stride_fwd'),
      stride_back: buildFoot(false, 'stride_back'),
      jump_tuck: buildFoot(false, 'jump_tuck'),
      land_crouch: buildFoot(false, 'land_crouch'),
    },
    pickaxe: buildPickaxe(),
    placeCube: buildPlaceCube(),
    fishingRod: buildFishingRod(),
  };
}

let cachedDefaultParts: CharacterPartTextures | null = null;
let cachedStatueGreyParts: CharacterPartTextures | null = null;

export function getCharacterPartTextures(_shirtColor?: string, statueGrey = false): CharacterPartTextures {
  if (statueGrey) {
    if (!cachedStatueGreyParts) {
      cachedStatueGreyParts = buildDefaultNakedPartTextures(STATUE_SKIN, STATUE_BACK_SKIN, true);
    }
    return cachedStatueGreyParts;
  }
  if (!cachedDefaultParts) {
    cachedDefaultParts = buildDefaultNakedPartTextures(SKIN, BACK_SKIN, false);
  }
  return cachedDefaultParts;
}

/**
 * Computes decoupled sub-layer transforms and texture variants for Head, Face, Torso, Hands, and Feet.
 * - Compact lower-body anatomy (50% reduced leg height): The 18px-tall (9x9 texel) lower-leg & foot module
 *   anchors at hip socket y = -15 (pivotY = 3) so the sole sits flush at y = 0 while overlapping the Torso pelvis.
 * - Minimized Head-on-Torso resting state (>20% smaller, 15x13 texels): At default rest, Head pivotY = 26
 *   anchors at neckY = -47 so the sculpted chin sits directly atop the Torso collarbone, completely covering
 *   the tucked neck column (torso rows y = 0..1) until movement, jumping, or action animations lift/tilt it.
 */
export function computeModularPlayerRig(
  drawX: number,
  drawY: number,
  params: CharacterAnimParams
): ModularPlayerRigState {
  const {
    facing,
    vx,
    vy,
    grounded,
    punching,
    placing,
    walkPhase,
    nowMs,
    punchProgress,
    placeProgress = 0.5,
    actionKind = 'punch',
    aimX,
    aimY,
    landing = false,
    fishingState = 'none',
    fishingYankProgress = 0.35,
  } = params;

  const isWalking = grounded && Math.abs(vx) > 15 && !punching && !placing;
  const speedRatio = isWalking ? Math.min(1, Math.abs(vx) / 225) : 0;
  const walkTheta = (walkPhase / 8) * Math.PI * 2;

  const isStatic = Boolean(params.staticPose);
  const blinkMod = nowMs % 3600;
  const isBlinking = !isStatic && !punching && !placing && grounded && !isWalking && blinkMod > 3450;

  let faceExpr: FaceExpression = 'neutral';
  if (punching || fishingState === 'reel' || (fishingState === 'yank' && fishingYankProgress < 0.45)) {
    faceExpr = 'effort';
  } else if (placing || fishingState === 'hold' || fishingState === 'yank') faceExpr = 'focus';
  else if (!grounded) faceExpr = vy < 0 ? 'jump' : 'fall';
  else if (landing) faceExpr = 'land';
  else if (isWalking) faceExpr = 'walk';
  else if (isBlinking) faceExpr = 'blink';

  let torsoVariant: TorsoVariant = 'neutral';
  let frontHandVariant: HandVariant = 'rest';
  let backHandVariant: HandVariant = 'rest';
  let frontFootVariant: FootVariant = 'stand';
  let backFootVariant: FootVariant = 'stand';

  let scaleX = 1;
  let scaleY = 1;

  const breath = isStatic ? 0 : Math.sin(nowMs * 0.0036);
  let torsoBobY = !isStatic && grounded && !isWalking && !landing ? breath * 0.8 : 0;
  let torsoAngle = 0;
  let headAngle = 0;
  let headLagX = 0;
  // At idle rest, headBobY = 0 relative to torsoBobY so the head sits flush on top of the Torso with neck tucked inside!
  let headBobY = 0;

  // Shoulder sockets tucked flush against the refined 14-texel (28px) upper chest (x = -14..+14, y = -44).
  const baseShoulderY = -44 + torsoBobY * 0.9;
  let frontHandX = -10.5;
  let frontHandY = baseShoulderY;
  let frontHandAngle = -0.04 - breath * 0.03;

  let backHandX = 10.5;
  let backHandY = baseShoulderY;
  let backHandAngle = 0.04 + breath * 0.03;

  // Compact hip sockets nested neatly into the arched pelvic cutouts (y = -15).
  // With Foot height = 18px (9 texels) and pivotY = 3, y = -15 places the top cuff at -18 and sole flush at 0!
  let frontFootX = -5;
  let frontFootY = -15;
  let frontFootAngle = 0;

  let backFootX = 5;
  let backFootY = -15;
  let backFootAngle = 0;

  if (isWalking) {
    const stride = Math.sin(walkTheta);
    const liftFront = Math.max(0, Math.cos(walkTheta));
    const liftBack = Math.max(0, -Math.cos(walkTheta));

    torsoBobY = -Math.abs(Math.cos(walkTheta)) * 2.2 * speedRatio;
    torsoAngle = 0.06 * speedRatio;
    torsoVariant = Math.abs(stride) > 0.55 ? 'twist' : 'neutral';

    // Movement lifts and tilts the head slightly, revealing the tucked neck column above the torso collar
    headAngle = -0.05 * speedRatio;
    headLagX = -1.2 * speedRatio;
    headBobY = (-2.2 + Math.sin(walkTheta * 2 - 0.4) * 1.1) * speedRatio;

    // Compact feet elliptical stride connected at hip sockets
    frontFootX = -5 + stride * 7.5 * speedRatio;
    frontFootY = -15 - liftFront * 3.5 * speedRatio;
    frontFootAngle = -stride * 0.26 * speedRatio;
    frontFootVariant =
      stride > 0.3 ? 'stride_fwd' : stride < -0.3 ? 'stride_back' : 'stand';

    backFootX = 5 - stride * 7.5 * speedRatio;
    backFootY = -15 - liftBack * 3.5 * speedRatio;
    backFootAngle = stride * 0.26 * speedRatio;
    backFootVariant =
      -stride > 0.3 ? 'stride_fwd' : -stride < -0.3 ? 'stride_back' : 'stand';

    // Opposing arm pendulums rotating from the tightened shoulder sockets
    frontHandX = -10 - stride * 2.2 * speedRatio;
    frontHandY = -44 + torsoBobY;
    frontHandAngle = stride * 0.52 * speedRatio;
    frontHandVariant =
      stride < -0.25 ? 'swing_fwd' : stride > 0.25 ? 'swing_back' : 'rest';

    backHandX = 10 + stride * 2.2 * speedRatio;
    backHandY = -44 + torsoBobY;
    backHandAngle = -stride * 0.48 * speedRatio;
    backHandVariant =
      stride > 0.25 ? 'swing_fwd' : stride < -0.25 ? 'swing_back' : 'rest';
  } else if (!grounded) {
    if (vy < 0) {
      torsoVariant = 'stretch';
      frontHandVariant = 'raise';
      backHandVariant = 'raise';
      frontFootVariant = 'jump_tuck';
      backFootVariant = 'stride_back';

      torsoBobY = -2;
      torsoAngle = -0.04;
      headAngle = -0.07;
      headBobY = -2.8; // Upward jump stretch reveals the neck column cleanly
      frontHandX = -10.5;
      backHandX = 10.5;
      frontHandY = -45;
      backHandY = -45;
      frontHandAngle = -0.82;
      backHandAngle = -0.92;
      frontFootX = -5;
      backFootX = 5;
      frontFootY = -17;
      backFootY = -16;
      frontFootAngle = 0.16;
      backFootAngle = -0.14;
    } else {
      torsoVariant = 'neutral';
      frontHandVariant = 'raise';
      backHandVariant = 'swing_back';
      frontFootVariant = 'stride_fwd';
      backFootVariant = 'jump_tuck';

      torsoBobY = -1;
      torsoAngle = 0.05;
      headAngle = 0.07;
      headBobY = -2.2; // Airborne fall extension reveals subtle neck articulation
      frontHandX = -10.5;
      backHandX = 10.5;
      frontHandY = -44;
      backHandY = -44;
      frontHandAngle = -1.08;
      backHandAngle = 0.65;
      frontFootX = -5.5;
      backFootX = 5.5;
      frontFootY = -16;
      backFootY = -17;
      frontFootAngle = -0.14;
      backFootAngle = 0.18;
    }
  } else if (landing) {
    scaleX = 1.04;
    scaleY = 0.95;
    torsoVariant = 'twist';
    frontFootVariant = 'land_crouch';
    backFootVariant = 'land_crouch';
    frontHandVariant = 'swing_fwd';
    backHandVariant = 'swing_back';

    torsoBobY = 2.5;
    headBobY = 0.5;
    frontFootX = -7;
    backFootX = 7;
    frontHandY = -42;
    backHandY = -42;
    frontHandAngle = 0.3;
    backHandAngle = -0.3;
  }

  // Directional pitch in local rig space (+X is forward toward facing, +Y is downward)
  const hasAim =
    typeof aimX === 'number' &&
    typeof aimY === 'number' &&
    (Math.abs(aimX) > 0.01 || Math.abs(aimY) > 0.01);
  const localAimX = hasAim ? Math.max(4, Math.abs(aimX!)) : 48;
  const localAimY = hasAim ? aimY! : 0;
  const aimPitch = Math.max(
    -Math.PI * 0.48,
    Math.min(Math.PI * 0.48, Math.atan2(localAimY, localAimX))
  );
  const aimedArmAngle = -Math.PI * 0.5 + aimPitch;
  const aimDirCos = Math.cos(aimPitch);
  const aimDirSin = Math.sin(aimPitch);

  const effectiveActionKind: 'punch' | 'mine' =
    actionKind === 'mine' || isWornHandSwingTool(params.equipped?.hand) ? 'mine' : 'punch';

  if (punching) {
    const p = Math.max(0, Math.min(1, punchProgress));
    torsoVariant = 'twist';
    frontHandVariant = effectiveActionKind === 'mine' && p < 0.28 ? 'raise' : 'strike';
    backHandVariant = 'swing_back';
    if (grounded && !isWalking) {
      frontFootVariant = 'stride_fwd';
      backFootVariant = 'stride_back';
      frontFootX = -7;
      backFootX = 7;
    }

    if (p < 0.22) {
      const t = p / 0.22;
      torsoAngle = (-0.12 + aimPitch * 0.12) * t;
      headAngle = (-0.04 + aimPitch * 0.24) * t;
      headBobY = -1.8 * t;
      frontHandX = -11 - 2 * t;
      frontHandY = -44 + torsoBobY;
      const windupTarget =
        effectiveActionKind === 'mine' ? aimedArmAngle - 0.95 : aimedArmAngle + 0.65;
      frontHandAngle = windupTarget * t;
      backHandAngle = (0.42 - aimPitch * 0.2) * t;
    } else if (p < 0.68) {
      const t = (p - 0.22) / 0.46;
      const drive = Math.sin(t * Math.PI * 0.5);
      torsoAngle = -0.12 + (0.24 + aimPitch * 0.18) * drive;
      headAngle = aimPitch * 0.26 * drive;
      headBobY = -2.2 * drive;
      frontHandX = -10 + aimDirCos * 5.0 * drive;
      frontHandY = -44 + torsoBobY + aimDirSin * 4.5 * drive;
      if (effectiveActionKind === 'mine') {
        const startAng = aimedArmAngle - 0.95;
        const endAng = aimedArmAngle + 0.38;
        frontHandAngle = startAng + (endAng - startAng) * drive;
      } else {
        const startAng = aimedArmAngle + 0.55;
        frontHandAngle = startAng + (aimedArmAngle - startAng) * drive;
      }
      backHandAngle = 0.48 * drive - aimPitch * 0.18;
    } else {
      const t = (p - 0.68) / 0.32;
      const relax = 1 - t;
      torsoAngle = (0.12 + aimPitch * 0.15) * relax;
      headAngle = aimPitch * 0.22 * relax;
      headBobY = -1.8 * relax;
      frontHandX = -10 + aimDirCos * 4.0 * relax;
      frontHandY = -44 + torsoBobY + aimDirSin * 3.5 * relax;
      frontHandAngle = aimedArmAngle * relax;
      backHandAngle = 0.45 * relax;
    }
  } else if (placing) {
    const pp = Math.max(0, Math.min(1, placeProgress));
    const reachCurve = Math.sin(pp * Math.PI);
    const blend = Math.max(0.35, reachCurve);
    torsoVariant = 'twist';
    frontHandVariant = 'strike';
    backHandVariant = 'swing_back';
    torsoAngle = (0.08 + aimPitch * 0.16) * blend;
    headAngle = aimPitch * 0.26 * blend;
    headBobY = -1.8 * blend;
    frontHandX = -10 + aimDirCos * 4.5 * blend;
    frontHandY = -44 + torsoBobY + aimDirSin * 4.0 * blend;
    frontHandAngle = aimedArmAngle * blend;
    backHandAngle = 0.35 * blend;
  } else if (fishingState === 'hold') {
    frontHandVariant = 'swing_fwd';
    torsoAngle = -0.04;
    frontHandX = -10;
    frontHandY = -44 + torsoBobY;
    frontHandAngle = -0.95;
  } else if (fishingState === 'reel') {
    torsoVariant = 'twist';
    frontHandVariant = 'raise';
    torsoAngle = -0.15;
    headAngle = -0.06;
    headBobY = -1.8;
    frontHandX = -10;
    frontHandY = -44 + torsoBobY;
    frontHandAngle = -1.25 - Math.sin(nowMs * 0.025) * 0.16;
  } else if (fishingState === 'yank') {
    const yp = Math.max(0, Math.min(1, fishingYankProgress));
    const archCurve =
      yp < 0.28
        ? Math.sin((yp / 0.28) * Math.PI * 0.5)
        : Math.cos(((yp - 0.28) / 0.72) * Math.PI * 0.48);
    torsoVariant = 'twist';
    frontHandVariant = 'raise';
    backHandVariant = 'swing_back';
    torsoAngle = -0.26 * archCurve;
    headAngle = -0.14 * archCurve;
    headBobY = -2.6 * archCurve;
    frontHandX = -10;
    frontHandY = -44 + torsoBobY - 2 * archCurve;
    frontHandAngle = -1.68 - 0.44 * archCurve;
    backHandAngle = 0.42 * archCurve;
  }

  let activeProp: ModularPlayerRigState['activeProp'] = 'none';
  if (punching && effectiveActionKind === 'mine') activeProp = 'pickaxe';
  else if (placing) activeProp = 'placeCube';
  else if (fishingState !== 'none') activeProp = 'fishingRod';

  const centerX = drawX + PLAYER_LOGICAL_W * 0.5;
  const groundBottomY = drawY + PLAYER_LOGICAL_H;
  const hipY = -15 + torsoBobY;
  // At default resting state (headBobY = 0), neckY = -47 + torsoBobY places the Head's chin (pivotY = 26)
  // directly atop the Torso's collarbone (-49..-47), completely covering the tucked neck column (-51..-47)
  // so the neck is merged with the Torso at rest and only viewable during movement!
  const neckY = -47 + torsoBobY + headBobY;

  const rawEquippedHandId = params.equipped?.hand;
  const equippedHandItemId =
    !placing && typeof rawEquippedHandId === 'number' && getWornHandItemSpec(rawEquippedHandId)
      ? rawEquippedHandId
      : null;

  const wornHandPose =
    equippedHandItemId !== null
      ? computeWornHandToolPose({
          itemId: equippedHandItemId,
          handVariant: frontHandVariant,
          grounded,
          isWalking,
          speedRatio,
          walkTheta,
          vy,
          landing,
          punching,
          punchProgress,
          actionKind: effectiveActionKind,
          fishingState,
          fishingYankProgress,
          nowMs,
        })
      : null;

  const equippedHandTipWorld =
    wornHandPose !== null
      ? computeEquippedHandItemTipWorldPos({
          centerX,
          groundBottomY,
          facing,
          scaleX,
          scaleY,
          handFrontX: frontHandX,
          handFrontY: frontHandY,
          handFrontAngleRad: frontHandAngle,
          pose: wornHandPose,
        })
      : null;

  return {
    centerX,
    groundBottomY,
    topBoxY: drawY,
    facing,
    scaleX,
    scaleY,
    faceExpr,
    torsoVariant,
    frontHandVariant,
    backHandVariant,
    frontFootVariant,
    backFootVariant,
    head: {
      x: headLagX,
      y: neckY,
      pivotX: 16,
      pivotY: 26,
      angleRad: headAngle,
    },
    faceOffsetX: -9,
    faceOffsetY: -20,
    torso: {
      x: 0,
      y: hipY,
      pivotX: 16,
      pivotY: 36,
      angleRad: torsoAngle,
    },
    handBack: {
      x: backHandX,
      y: backHandY,
      pivotX: 7,
      pivotY: 5,
      angleRad: backHandAngle,
    },
    handFront: {
      x: frontHandX,
      y: frontHandY,
      pivotX: 7,
      pivotY: 5,
      angleRad: frontHandAngle,
    },
    footBack: {
      x: backFootX,
      y: backFootY,
      pivotX: 7,
      pivotY: 3,
      angleRad: backFootAngle,
    },
    footFront: {
      x: frontFootX,
      y: frontFootY,
      pivotX: 7,
      pivotY: 3,
      angleRad: frontFootAngle,
    },
    activeProp,
    equippedHandItemId,
    wornHandPose,
    equippedHandTipWorld,
  };
}

export function drawSubLayerPart(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  transform: SubLayerTransform
) {
  ctx.save();
  ctx.translate(transform.x, transform.y);
  if (Math.abs(transform.angleRad) > 0.002) {
    ctx.rotate(transform.angleRad);
  }
  ctx.drawImage(img, Math.round(-transform.pivotX), Math.round(-transform.pivotY));
  ctx.restore();
}

const wearablePartCache = new Map<number, HTMLCanvasElement>();

function buildWearableCanvas(itemId: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (itemId >= 414 && itemId <= 444) {
    return buildKnightWearableCanvas(itemId);
  }
  if (isSciFiArmorItem(itemId)) {
    return buildSciFiWearableCanvas(itemId);
  }
  const cached = wearablePartCache.get(itemId);
  if (cached) return cached;

  let canvas: HTMLCanvasElement | null = null;

  switch (itemId) {
    case 401: {
      // Sunforged Monarch Crown (14x7 texels = 28x14px, fitted cleanly to sculpted 15-texel head)
      const b = createTexelBuffer(14, 7);
      // Base crown band
      b.fill(1, 4, 12, 3, INK);
      b.fill(2, 5, 10, 1, '#fef08a');
      b.fill(2, 6, 10, 1, '#a16207');
      // 5 royal spires with ink silhouette
      const spires: Array<[number, number, number]> = [
        [1, 1, 2],
        [4, 2, 2],
        [6, 0, 2],
        [8, 2, 2],
        [11, 1, 2],
      ];
      for (const [sx, sy, sw] of spires) {
        b.fill(sx, sy, sw, 5 - sy, INK);
        b.set(sx, sy + 1, '#facc15');
      }
      b.fill(6, 1, 2, 4, '#fef08a');
      // Crown jewels (Sapphire center crest + Ruby flanks)
      b.set(3, 5, '#ef4444');
      b.fill(6, 4, 2, 2, '#38bdf8');
      b.set(6, 4, '#e0f2fe');
      b.set(10, 5, '#ef4444');
      canvas = b.toCanvas();
      break;
    }

    case 402: {
      // Frontier Ranger Hat (18x8 texels = 36x16px, wide leather brim wrapping sculpted cranium)
      const b = createTexelBuffer(18, 8);
      // Upper pinched crown
      b.fill(4, 1, 10, 5, INK);
      b.fill(5, 2, 8, 3, '#92400e');
      b.fill(6, 2, 6, 2, '#b45309');
      // Darker leather hatband & gold buckle
      b.fill(5, 4, 8, 1, '#451a03');
      b.fill(8, 3, 2, 2, '#facc15');
      b.set(8, 3, '#fef9c3');
      // Wide brim sitting cleanly over forehead line
      b.fill(0, 5, 18, 3, INK);
      b.fill(1, 6, 16, 1, '#78350f');
      b.fill(2, 5, 14, 1, '#b45309');
      // Scarlet expedition feather swept backward on -X side
      b.fill(2, 2, 2, 3, '#991b1b');
      b.fill(1, 0, 2, 3, '#ef4444');
      b.set(1, 1, '#fecaca');
      canvas = b.toCanvas();
      break;
    }

    case 403: {
      // Crystal Sight Visor (13x5 texels = 26x10px, fitted across restyled face eye band)
      const b = createTexelBuffer(13, 5);
      // Side temple strap connecting toward ear
      b.fill(0, 2, 2, 2, INK);
      b.set(1, 2, '#64748b');
      // Outer titanium housing
      b.fill(2, 0, 11, 5, INK);
      b.fill(3, 1, 9, 3, '#334155');
      b.fill(3, 1, 9, 1, '#94a3b8');
      // Translucent neon cyan visor glass
      b.fill(3, 2, 8, 2, '#0284c7');
      b.fill(3, 2, 6, 1, '#67e8f9');
      b.fill(4, 2, 3, 1, '#e0f2fe');
      // Red holographic targeting reticle over leading eye
      b.fill(9, 2, 2, 2, '#f43f5e');
      b.set(10, 2, '#ffffff');
      canvas = b.toCanvas();
      break;
    }

    case 404: {
      // Aether Feather Wings (16x19 texels = 32x38px, extends backward into -X behind torso)
      const b = createTexelBuffer(16, 19);
      // Wing feather tiers sweeping back-upward from shoulder socket at (14, 5)
      const feathers: Array<[number, number, number, number, string, string]> = [
        [0, 0, 13, 5, '#e0f2fe', '#7dd3fc'],
        [2, 4, 12, 4, '#ffffff', '#bae6fd'],
        [4, 8, 10, 4, '#e0f2fe', '#38bdf8'],
        [6, 12, 8, 4, '#bae6fd', '#0284c7'],
      ];
      for (const [fx, fy, fw, fh, topCol, shadeCol] of feathers) {
        b.fill(fx, fy, fw, fh, INK);
        b.fill(fx + 1, fy + 1, Math.max(1, fw - 2), Math.max(1, fh - 2), topCol);
        b.fill(fx + 1, fy + fh - 2, Math.max(1, fw - 2), 1, shadeCol);
      }
      // Golden winged shoulder harness mount anchored at (12..16, 3..9)
      b.fill(11, 3, 5, 6, INK);
      b.fill(12, 4, 3, 4, '#eab308');
      b.fill(12, 4, 2, 2, '#fef08a');
      b.set(13, 5, '#38bdf8');
      canvas = b.toCanvas();
      break;
    }

    case 405: {
      // Space Helmet (18x16 texels = 36x32px, wraps compact 15x15 head + slightly see-through tinted visor)
      const b = createTexelBuffer(18, 16);
      // Top cyan dome beacon crest (y = 0..2)
      b.fill(6, 0, 6, 3, INK);
      b.fill(7, 1, 4, 1, '#06b6d4');
      b.fill(8, 1, 2, 1, '#cffafe');

      // White pressurized dome shell perimeter with 2-texel rounded bevel (x = 1..16, y = 1..14)
      b.chamferBox(1, 1, 16, 13, '#e2e8f0', '#ffffff', '#94a3b8', 2);
      // Lower neck ring seal sitting flush on Astro Suit collar (y = 13..15)
      b.fill(3, 13, 12, 3, INK);
      b.fill(4, 14, 10, 1, '#cbd5e1');
      b.fill(4, 14, 5, 1, '#f8fafc');
      b.fill(8, 14, 2, 1, '#22d3ee'); // chin comm mic light

      // Twin side comms ear pods with cyan glow strips (x = 0..2 and x = 15..17)
      b.fill(0, 5, 3, 6, INK);
      b.fill(1, 6, 1, 4, '#64748b');
      b.fill(1, 7, 1, 2, '#22d3ee');

      b.fill(15, 5, 3, 6, INK);
      b.fill(16, 6, 1, 4, '#64748b');
      b.fill(16, 7, 1, 2, '#22d3ee');

      // Visor outer bezel frame (x = 3..15, y = 3..12)
      b.fill(3, 3, 12, 9, INK);
      b.fill(4, 4, 10, 7, '#334155');

      // Translucent dark-navy see-through viewport glass (x = 5..14, y = 5..10)
      // Semi-transparent rgba preserves the animated player face beneath the glass!
      b.fill(5, 5, 9, 6, 'rgba(18, 34, 68, 0.44)');
      b.fill(5, 9, 9, 2, 'rgba(14, 26, 54, 0.56)');
      // Crisp white diagonal lens reflection highlights in upper-left glass
      b.fill(6, 6, 2, 1, 'rgba(255, 255, 255, 0.88)');
      b.set(6, 7, 'rgba(224, 242, 254, 0.82)');
      b.set(12, 9, 'rgba(56, 189, 248, 0.72)');

      canvas = b.toCanvas();
      break;
    }

    case 406: {
      // Astro Suit Torso Cuirass (16x18 texels = 32x36px, contoured 1:1 over compact athletic torso)
      const b = createTexelBuffer(16, 18);
      const span = (y: number, x0: number, x1: number, fillCol: string) => {
        b.set(x0, y, INK);
        b.set(x1, y, INK);
        if (x1 - x0 > 1) b.fill(x0 + 1, y, x1 - x0 - 1, 1, fillCol);
      };

      // Pressurized neck collar ring sealing the tucked neck column at top (x = 4..11, y = 0..2)
      b.fill(4, 0, 8, 3, INK);
      b.fill(5, 1, 6, 2, '#cbd5e1');
      b.fill(7, 2, 2, 1, '#22d3ee');

      // Refined 14-texel pearl-white upper chestplate (x = 1..14, y = 1..6)
      b.fill(2, 1, 12, 1, INK);
      span(2, 1, 14, '#e2e8f0');
      span(3, 1, 14, '#e2e8f0');
      span(4, 1, 14, '#e2e8f0');
      span(5, 1, 14, '#e2e8f0');
      span(6, 2, 13, '#cbd5e1');
      b.fill(2, 2, 4, 1, '#ffffff');
      b.fill(10, 2, 3, 1, '#f8fafc');

      // Tapered 10-texel waist thermal under-suit & armored core (x = 3..12, y = 7..10)
      span(7, 3, 12, '#cbd5e1');
      span(8, 3, 12, '#cbd5e1');
      span(9, 3, 12, '#94a3b8');
      span(10, 3, 12, '#94a3b8');
      // Dark-slate athletic side flex ribs along the narrowed waist
      b.fill(4, 7, 1, 4, '#475569');
      b.fill(11, 7, 1, 4, '#334155');

      // Charcoal shoulder harness straps descending from collar toward chest console
      b.fill(2, 2, 2, 4, '#334155');
      b.fill(12, 2, 2, 4, '#334155');

      // Center chest life-support computer box (x = 4..11, y = 4..9)
      b.chamferBox(4, 4, 8, 6, '#f8fafc', '#ffffff', '#94a3b8', 1);
      b.fill(6, 5, 4, 2, '#06b6d4');
      b.fill(6, 5, 2, 1, '#cffafe');
      b.set(6, 7, '#22d3ee');
      b.set(9, 7, '#22d3ee');

      // Contoured 12-texel utility hip belt & side pouches (y = 11..13)
      span(11, 2, 13, '#334155');
      span(12, 2, 13, '#475569');
      span(13, 3, 12, '#334155');
      b.fill(3, 11, 2, 2, '#64748b');
      b.fill(11, 11, 2, 2, '#64748b');
      b.fill(6, 11, 4, 2, INK);
      b.fill(7, 11, 2, 1, '#cbd5e1');
      b.set(3, 12, '#22d3ee');
      b.set(12, 12, '#22d3ee');

      // Sculpted armored pelvic codpiece tapering to 6-texel base (y = 14..17)
      span(14, 4, 11, '#cbd5e1');
      span(15, 5, 10, '#e2e8f0');
      span(16, 5, 10, '#64748b');
      b.fill(6, 17, 4, 1, INK);
      b.fill(7, 14, 2, 2, '#f8fafc');

      canvas = b.toCanvas();
      break;
    }

    case 407: {
      // Astro Pants Waistband & Pelvic Armor Overlay (16x18 texels, follows sculpted athletic pelvis)
      const b = createTexelBuffer(16, 18);
      const span = (y: number, x0: number, x1: number, fillCol: string) => {
        b.set(x0, y, INK);
        b.set(x1, y, INK);
        if (x1 - x0 > 1) b.fill(x0 + 1, y, x1 - x0 - 1, 1, fillCol);
      };
      b.fill(3, 10, 10, 1, INK);
      span(11, 2, 13, '#334155');
      span(12, 2, 13, '#475569');
      b.fill(6, 11, 4, 2, '#cbd5e1'); // metallic belt buckle
      b.set(4, 12, '#22d3ee');
      b.set(11, 12, '#22d3ee');
      span(13, 3, 12, '#e2e8f0'); // padded trouser hip girdle
      span(14, 4, 11, '#cbd5e1');
      span(15, 5, 10, '#e2e8f0');
      span(16, 5, 10, '#94a3b8');
      b.fill(6, 17, 4, 1, INK);
      canvas = b.toCanvas();
      break;
    }

    case 409: {
      // Lifesup Backpack (12x16 texels = 24x32px, tucked tightly behind torso backplate)
      const b = createTexelBuffer(12, 16);
      // Curved upper oxygen conduit pipe arching into Astro Suit collar/shoulder (x = 4..11, y = 0..4)
      b.fill(4, 0, 7, 4, INK);
      b.fill(5, 1, 5, 2, '#cbd5e1');
      b.fill(6, 1, 3, 1, '#ffffff');
      // Lower mounting bracket extending forward into torso backplate
      b.fill(9, 4, 3, 8, INK);
      b.fill(9, 5, 2, 6, '#475569');

      // Main white pressurized oxygen pack chassis (x = 1..10, y = 3..14)
      b.chamferBox(1, 3, 9, 11, '#e2e8f0', '#ffffff', '#94a3b8', 1);
      // Side pressurized booster pod + glowing cyan telemetry strip
      b.chamferBox(0, 5, 5, 8, '#cbd5e1', '#f8fafc', '#64748b', 1);
      b.fill(2, 7, 2, 4, '#06b6d4');
      b.fill(2, 7, 1, 2, '#cffafe');
      // Cooling louver ribs on main pack
      b.fill(6, 6, 3, 1, '#64748b');
      b.fill(6, 8, 3, 1, '#64748b');
      b.fill(6, 10, 3, 1, '#64748b');

      // Bottom dark charcoal thruster exhaust bell + cyan pilot glow
      b.fill(2, 13, 6, 3, INK);
      b.fill(3, 14, 4, 1, '#334155');
      b.fill(4, 15, 2, 1, '#22d3ee');

      canvas = b.toCanvas();
      break;
    }

    case 410: {
      // Dragon Bone Wings (28x22 texels = 56x44px, dual outward-expanded skeletal wings matching reference image)
      const b = createTexelBuffer(28, 22);
      const wingPalette: Record<string, string> = {
        K: INK,
        H: '#fff7ea',
        B: '#f3dec0',
        S: '#d4b089',
        C: '#a37b56',
        '1': '#4a3c3c',
        '2': '#70584e',
        '3': '#9c7e6a',
        '4': '#c3a488',
      };
      const leftWingRows = [
        '.....KKKK..', // y=0
        '...KHHBBK..', // y=1
        '..KKHBBSK..', // y=2
        '.KKHHBBSCCK', // y=3
        'KHHB1KBSBBK', // y=4
        'HHBS12KB1KBK', // y=5
        'HBBC22KHB1KBK', // y=6
        'HBSC22KBS12KBK', // y=7
        'HBB233KBS22KBBK', // y=8
        'HB233KHB22KB1BK', // y=9
        'B334KBS33KB12BK', // y=10
        'BS4KKBS34KB2BBK', // y=11
        'SK..KBS44KBKKK', // y=12
        'SK..KB44KHBK..', // y=13
        'SK..KBKKKHBK..', // y=14
        'BK..KHHK.KHHK.', // y=15
        'BK..KHBK.KHBK.', // y=16
        'BK..KBSK.KBSK.', // y=17
        'K..KHBK.KHBK..', // y=18
        '...KBSK.KBSK..', // y=19
        '....KBSK..KK..', // y=20
        '.....KK.......', // y=21
      ];
      for (let y = 0; y < leftWingRows.length; y++) {
        const row = leftWingRows[y];
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === '.') continue;
          const color = wingPalette[ch];
          if (!color) continue;
          b.set(x, y, color);
          const mirrorColor =
            ch === 'H' && x >= 7 ? '#f3dec0' : ch === 'S' && x <= 2 ? '#f3dec0' : color;
          b.set(27 - x, y, mirrorColor);
        }
      }
      canvas = b.toCanvas();
      break;
    }

    case 411: {
      // Angel Wings (28x22 texels = 56x44px, sculpted 3-tier celestial seraphim feather pinions & gilded halo shoulder socket matching 410)
      const b = createTexelBuffer(28, 22);
      const wingPalette: Record<string, string> = {
        K: INK,
        G: '#fef08a', // Halo gold highlight
        M: '#eab308', // Halo gold mid
        D: '#a16207', // Halo gold deep
        J: '#38bdf8', // Celestial sapphire gem
        W: '#ffffff', // Pure alabaster primary feather highlight
        I: '#fffbeb', // Warm ivory covert feather
        P: '#e0f2fe', // Celestial pearl mid-tier feather
        S: '#7dd3fc', // Crisp sky-blue feather recess shadow
        T: '#fde047', // Golden feather tip accent
      };
      const leftWingRows = [
        '.....KKKK..', // y=0: gilded halo shoulder socket crown
        '...KGGMMDK..', // y=1: sculpted golden shoulder ball joint
        '..KKGMJMDK..', // y=2: celestial sapphire gem + upper arch
        '.KKWWIIPPMDK', // y=3: sweeping seraphim primary covert ridge
        'KWWIKWPPSWIK', // y=4: outer primary pinion + inner covert tier
        'WWISKWPIKWIK', // y=5: 3-tier articulated feather shafts
        'WIIPKWIIPKWIK', // y=6: layered alabaster & pearl feather bays
        'WIPSKWIPSKWIK', // y=7: full-span 15-texel seraphim wing spread
        'WWPPKWIPSKWWIK', // y=8: sculpted primary, secondary & tertial tiers
        'WIPSKWIIPKWPIK', // y=9: deep sky-shaded feather separations
        'IPSTKWIPSKWPSIK', // y=10: golden-edged mid plumage
        'PSTKKWIPSKPWWIK', // y=11: outer primary feather step + inner bays
        'TK..KWPSTKPKKK', // y=12: golden outer tip + mid/inner covert lock
        'TK..KWPSTKWIK..', // y=13: layered descending primary plumes
        'SK..KWPKKKWIK..', // y=14: mid plume cuff + inner seraph shaft
        'WK..KWIIK.KWIIK.', // y=15: 3 distinct trailing seraphim feather columns
        'IK..KWIPK.KWIPK.', // y=16: alabaster-to-pearl descending plumes
        'PK..KIPSK.KIPSK.', // y=17: sky-blue shaded plume bevels
        'K..KWIPK.KWIPK..', // y=18: outer tip closed + twin trailing plumes
        '...KIPTK.KIPTK..', // y=19: golden-tipped seraph tail feathers
        '....KPTK..KK..', // y=20: longest primary plume golden apex
        '.....KK.......', // y=21: crisp dark outline tip
      ];
      for (let y = 0; y < leftWingRows.length; y++) {
        const row = leftWingRows[y];
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === '.') continue;
          const color = wingPalette[ch];
          if (!color) continue;
          b.set(x, y, color);
          const mirrorColor =
            ch === 'W' && x >= 7 ? '#fffbeb' : ch === 'S' && x <= 2 ? '#e0f2fe' : color;
          b.set(27 - x, y, mirrorColor);
        }
      }
      canvas = b.toCanvas();
      break;
    }

    case 412: {
      // Demonic Wings (28x22 texels = 56x44px, sculpted horned obsidian bone struts & magma-veined crimson bat membranes matching 410)
      const b = createTexelBuffer(28, 22);
      const wingPalette: Record<string, string> = {
        K: INK,
        H: '#a78bfa', // Obsidian horn specular highlight
        O: '#5b4670', // Lit obsidian-iron horn & bone strut
        B: '#2e233a', // Deep charred obsidian strut
        C: '#1a1224', // Abyssal joint socket crevice
        F: '#fde047', // Hellfire molten core highlight
        L: '#f97316', // Glowing magma vein / horn ember
        '1': '#450a0a', // Deep abyssal blood-membrane shadow
        '2': '#7f1d1d', // Dark crimson leathery membrane
        '3': '#b91c1c', // Mid crimson bat membrane
        '4': '#ef4444', // Lit scarlet magma-rimmed webbing
      };
      const leftWingRows = [
        '.....KKKK..', // y=0: horned obsidian shoulder socket top
        '...KHOOBBK..', // y=1: lit obsidian ball joint + thumb horn
        '..KKFLOBCK..', // y=2: hellfire molten core + upper bat arm
        '.KKHOOBBSCCK', // y=3: sweeping archfiend bone ridge + joint
        'KHO1KOB1OBBK', // y=4: outer phalange strut + upper membrane bay
        'HOOL12KOB1KBK', // y=5: 3-strut bat wing armature + lava vein L
        'HOBC22KHO1KBK', // y=6: obsidian knuckle + deep crimson webbing
        'HOBC23KOB12KBK', // y=7: full-span 15-texel demonic membrane bays
        'HOO233KOB22KOBK', // y=8: sculpted bat struts & scarlet webbing
        'HO234KHO23KB1BK', // y=9: glowing magma-veined membrane arches
        'B334KOB34KB12BK', // y=10: scalloped lower bat-wing membrane rim
        'BL4KKOB34KB2OBK', // y=11: outer wing claw + inner membrane bays
        'LK..KOB44KBKKK', // y=12: ember claw tip + mid bay closure
        'LK..KOB4KHObk..'.replace('b', 'B'), // y=13: outer talon + mid/inner obsidian struts
        'BK..KOBKKKHOK..', // y=14: scalloped membrane arch + inner knuckle
        'OK..KHOFK.KHOFK.', // y=15: protruding molten-cored lower knuckles
        'BK..KHOBK.KHOBK.', // y=16: twin spiked obsidian talon shafts
        'BK..KOBCK.KOBCK.', // y=17: charred abyssal claw undersides
        'K..KHOLK.KHOLK..', // y=18: ember-streaked lower wing talons
        '...KOBLK.KOBLK..', // y=19: hooked demonic bone claws
        '....KBLK..KK..', // y=20: longest outer-mid hellfire talon tip
        '.....KK.......', // y=21: crisp dark outline apex
      ];
      for (let y = 0; y < leftWingRows.length; y++) {
        const row = leftWingRows[y];
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === '.') continue;
          const color = wingPalette[ch];
          if (!color) continue;
          b.set(x, y, color);
          const mirrorColor =
            ch === 'H' && x >= 7 ? '#5b4670' : ch === 'B' && x <= 2 ? '#5b4670' : color;
          b.set(27 - x, y, mirrorColor);
        }
      }
      canvas = b.toCanvas();
      break;
    }

    case 413: {
      // Legendary Stellar Wings (28x22 texels = 56x44px, sculpted astral gold filigree struts, cosmic nebula bays & pulsar crystal pinions matching 410)
      const b = createTexelBuffer(28, 22);
      const wingPalette: Record<string, string> = {
        K: INK,
        W: '#ffffff', // Brilliant star-core white
        G: '#fef08a', // Astral starlight gold highlight
        A: '#f59e0b', // Gilded astrolabe strut midtone
        D: '#b45309', // Deep bronze-gold socket shadow
        C: '#67e8f9', // Luminous cyan pulsar crystal
        '1': '#1e1b4b', // Deep cosmic void indigo
        '2': '#3730a3', // Rich nebula sapphire-indigo
        '3': '#7e22ce', // Vibrant cosmic violet plasma
        '4': '#d946ef', // Radiant magenta starlight rim
      };
      const leftWingRows = [
        '.....KKKK..', // y=0: astral astrolabe shoulder crown
        '...KGGAAADK..', // y=1: golden astrolabe ball joint
        '..KKGWCWADK..', // y=2: blazing pulsar core in shoulder socket
        '.KKGGAAADDDK', // y=3: sweeping gilded astrolabe upper wing arm
        'KGG1KAD1AAAK', // y=4: outer golden pinion + cosmic void bay 1
        'GGAD12KAD1KAK', // y=5: 3-strut astrolabe frame + indigo nebula
        'GADD22KGA1KAK', // y=6: starlight filigree + deep nebula bays
        'GADC23KAD12KAK', // y=7: pulsar cyan node C in cosmic wing span
        'GAA233KAD22KAAK', // y=8: full 15-texel nebula & gold filigree spread
        'GA2W3KGA23KA1AK', // y=9: embedded white star core W in violet plasma
        'A334KAD34KA12AK', // y=10: radiant violet-to-magenta nebula rim
        'AC4KKAD34KA2AAK', // y=11: cyan pulsar wingtip + mid nebula bays
        'CK..KAD44KAKKK', // y=12: crystalline outer spur + inner strut cap
        'CK..KA44KGAK..', // y=13: magenta plasma fringe + golden phalange
        'AK..KAKKKGAK..', // y=14: bay 2 closure + lower astrolabe joint
        'GK..KGWK.KGWK.', // y=15: twin blazing star-core knuckle spheres
        'AK..KGAK.KGAK.', // y=16: gilded astral crystal tail pinions
        'AK..KACK.KACK.', // y=17: luminous cyan pulsar prism shafts
        'K..KGWK.KGWK..', // y=18: star-flared lower constellation spurs
        '...KACK.KACK..', // y=19: tapering cyan-gold astral streamers
        '....KACK..KK..', // y=20: longest stellar prism apex
        '.....KK.......', // y=21: crisp dark outline tip
      ];
      for (let y = 0; y < leftWingRows.length; y++) {
        const row = leftWingRows[y];
        for (let x = 0; x < row.length; x++) {
          const ch = row[x];
          if (ch === '.') continue;
          const color = wingPalette[ch];
          if (!color) continue;
          b.set(x, y, color);
          const mirrorColor =
            ch === 'G' && x >= 7 ? '#f59e0b' : ch === 'D' && x <= 2 ? '#f59e0b' : color;
          b.set(27 - x, y, mirrorColor);
        }
      }
      canvas = b.toCanvas();
      break;
    }

    default:
      return null;
  }

  if (canvas) {
    wearablePartCache.set(itemId, canvas);
  }
  return canvas;
}

const suitArmCache = new Map<string, HTMLCanvasElement>();

function getAstroSuitArmCanvas(front: boolean, variant: HandVariant): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `406:${front ? 'f' : 'b'}:${variant}`;
  const cached = suitArmCache.get(key);
  if (cached) return cached;

  const armLight = front ? '#ffffff' : '#e2e8f0';
  const armBase = front ? '#e2e8f0' : '#cbd5e1';
  const armShade = front ? '#94a3b8' : '#64748b';
  const gloveLight = front ? '#64748b' : '#475569';
  const gloveBase = front ? '#334155' : '#1e293b';
  const gloveShade = '#0f172a';
  const cuffCyan = front ? '#22d3ee' : '#0891b2';
  const b = createTexelBuffer(8, 15);

  if (variant === 'strike') {
    // Upper shoulder pauldron + articulated forearm + framed cyan wrist + full 8-texel EVA fist (covering 8x15 buildHand)
    b.chamferBox(0, 0, 7, 10, armBase, armLight, armShade, 1);
    b.fill(1, 4, 5, 1, armShade);
    b.fill(0, 7, 7, 2, INK);
    b.fill(1, 7, 5, 2, cuffCyan);
    if (front) b.fill(2, 7, 2, 1, '#cffafe');
    b.chamferBox(0, 8, 8, 7, gloveBase, gloveLight, gloveShade, 1);
    b.fill(2, 10, 4, 3, gloveLight);
    b.set(6, 9, gloveLight);
  } else if (variant === 'raise') {
    b.chamferBox(0, 0, 7, 10, armBase, armLight, armShade, 1);
    b.fill(1, 4, 5, 1, armShade);
    b.fill(0, 8, 7, 2, INK);
    b.fill(1, 8, 5, 2, cuffCyan);
    if (front) b.fill(2, 8, 2, 1, '#cffafe');
    b.chamferBox(0, 9, 7, 6, gloveBase, gloveLight, gloveShade, 1);
    b.fill(1, 11, 4, 3, gloveLight);
  } else if (variant === 'swing_fwd') {
    b.chamferBox(0, 0, 7, 9, armBase, armLight, armShade, 1);
    b.fill(1, 4, 5, 1, armShade);
    b.chamferBox(1, 6, 7, 5, armBase, armLight, armShade, 1);
    b.fill(1, 8, 7, 2, INK);
    b.fill(2, 8, 5, 2, cuffCyan);
    if (front) b.fill(3, 8, 2, 1, '#cffafe');
    b.chamferBox(1, 9, 7, 6, gloveBase, gloveLight, gloveShade, 1);
    b.fill(2, 11, 4, 2, gloveLight);
  } else if (variant === 'swing_back') {
    b.chamferBox(1, 0, 7, 9, armBase, armLight, armShade, 1);
    b.fill(2, 4, 5, 1, armShade);
    b.chamferBox(0, 6, 7, 5, armBase, armLight, armShade, 1);
    b.fill(0, 8, 7, 2, INK);
    b.fill(1, 8, 5, 2, cuffCyan);
    if (front) b.fill(2, 8, 2, 1, '#cffafe');
    b.chamferBox(0, 9, 7, 6, gloveBase, gloveLight, gloveShade, 1);
    b.fill(1, 11, 4, 2, gloveLight);
  } else {
    // 'rest': Rounded shoulder pauldron overlapping torso + ribbed white sleeve + framed cyan wrist + EVA glove (8x15)
    b.chamferBox(0, 0, 7, 6, armBase, armLight, armShade, 1);
    b.chamferBox(0, 4, 7, 6, armBase, armLight, armShade, 1);
    b.fill(1, 2, 4, 2, armLight);
    b.fill(1, 4, 5, 1, armShade);
    b.fill(1, 7, 5, 1, armShade);
    b.fill(0, 8, 7, 2, INK);
    b.fill(1, 8, 5, 2, cuffCyan);
    if (front) b.fill(2, 8, 2, 1, '#cffafe');
    b.chamferBox(0, 9, 7, 6, gloveBase, gloveLight, gloveShade, 1);
    b.fill(1, 11, 3, 2, gloveLight);
    b.set(5, 11, gloveLight);
  }

  const canvas = b.toCanvas();
  suitArmCache.set(key, canvas);
  return canvas;
}

const legFootWearCache = new Map<string, HTMLCanvasElement>();

function getComposedLegFootCanvas(
  baseImg: HTMLCanvasElement,
  legsId: number | undefined,
  feetId: number | undefined,
  front: boolean,
  variant: FootVariant,
  statueGrey = false
): HTMLCanvasElement {
  if (isKnightArmorLegOrFoot(legsId, feetId)) {
    return composeKnightLegFootCanvas(baseImg, legsId, feetId, front, variant);
  }
  if (isSciFiArmorLegOrFoot(legsId, feetId)) {
    return composeSciFiLegFootCanvas(baseImg, legsId, feetId, front, variant);
  }
  if ((legsId !== 407 && feetId !== 408) || typeof document === 'undefined') {
    return baseImg;
  }
  const key = `${legsId ?? 0}:${feetId ?? 0}:${front ? 'f' : 'b'}:${variant}${statueGrey ? ':statue' : ''}`;
  const cached = legFootWearCache.get(key);
  if (cached) return cached;

  const legLight = front ? '#ffffff' : '#e2e8f0';
  const legBase = front ? '#e2e8f0' : '#cbd5e1';
  const legShade = front ? '#94a3b8' : '#64748b';
  const padBase = front ? '#94a3b8' : '#64748b';
  const padLit = front ? '#cbd5e1' : '#94a3b8';
  const cyanGlow = front ? '#22d3ee' : '#0891b2';
  const soleGlow = front ? '#06b6d4' : '#0e7490';
  const b = createTexelBuffer(9, 9);

  // Compose Astro Pants (407) compact lower-leg cuff armor across the shortened 9x9 foot/lower-leg grid
  if (legsId === 407) {
    const legH = variant === 'stand' ? 6 : 5;
    const legY = variant === 'land_crouch' ? 1 : 0;
    const legX = variant === 'stride_back' ? 1 : 0;
    b.chamferBox(legX, legY, 7, legH, legBase, legLight, legShade, 1);
    b.chamferBox(legX + 1, legY + 1, 5, 3, padBase, padLit, '#475569', 1);
    b.set(legX + (front ? 1 : 5), legY + 1, cyanGlow);
    b.fill(legX + 1, legY + legH - 2, 5, 1, legShade);
  }

  // Compose Astro Boots (408) overlapping lower-leg cuff down to glowing thruster sole (covering 100% of bare foot)
  if (feetId === 408) {
    if (variant === 'jump_tuck') {
      b.chamferBox(0, 2, 8, 3, legBase, legLight, legShade, 1);
      b.chamferBox(1, 3, 8, 5, legBase, legLight, '#334155', 1);
      b.fill(2, 4, 6, 1, legLight);
      b.fill(2, 6, 6, 1, soleGlow);
      if (front) b.fill(3, 6, 3, 1, '#cffafe');
    } else if (variant === 'stride_fwd') {
      b.chamferBox(0, 2, 8, 3, legBase, legLight, legShade, 1);
      b.chamferBox(1, 3, 8, 6, legBase, legLight, '#334155', 1);
      b.fill(1, 3, 6, 1, legLight);
      b.fill(2, 7, 6, 1, soleGlow);
      if (front) b.fill(4, 7, 3, 1, '#cffafe');
    } else if (variant === 'stride_back') {
      b.chamferBox(1, 2, 7, 3, legBase, legLight, legShade, 1);
      b.chamferBox(0, 3, 8, 6, legBase, legLight, '#334155', 1);
      b.fill(2, 3, 5, 1, legLight);
      b.fill(1, 7, 6, 1, soleGlow);
      if (front) b.fill(2, 7, 3, 1, '#cffafe');
    } else {
      // 'stand' / 'land_crouch'
      b.chamferBox(0, 2, 8, 3, legBase, legLight, legShade, 1);
      b.chamferBox(0, 3, 9, 6, legBase, legLight, '#334155', 1);
      b.fill(1, 3, 6, 1, legLight);
      b.fill(1, 4, 6, 2, legLight);
      b.fill(1, 6, 7, 1, '#334155');
      b.fill(1, 7, 7, 1, soleGlow);
      if (front) b.fill(3, 7, 4, 1, '#cffafe');
    }
  }

  // Composite bare base skin underneath any unarmored portion (e.g. Pants without Boots, or Boots without Pants)
  const overlayCanvas = b.toCanvas();
  const combined = document.createElement('canvas');
  combined.width = baseImg.width;
  combined.height = baseImg.height;
  const cctx = combined.getContext('2d')!;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(baseImg, 0, 0);
  cctx.drawImage(overlayCanvas, 0, 0);

  legFootWearCache.set(key, combined);
  return combined;
}

export function drawModularWearableSubLayer(
  ctx: CanvasRenderingContext2D,
  rig: ModularPlayerRigState,
  equipped: EquippedWearables | undefined,
  layer: WearableRenderLayer,
  nowMs = 0,
  grounded = true,
  vy = 0,
  landing = false,
  staticPose = false
): void {
  if (!equipped) return;

  const candidateIds: number[] = [];
  if ((layer === 'behind_character' || layer === 'behind_torso') && equipped.back) {
    candidateIds.push(equipped.back);
  }
  if (layer === 'on_torso') {
    // Render pants belt/girdle before suit cuirass so waist armor cleanly connects over belt
    if (equipped.legs) candidateIds.push(equipped.legs);
    if (equipped.torso) candidateIds.push(equipped.torso);
  }
  if (layer === 'on_face' && equipped.face) {
    candidateIds.push(equipped.face);
  }
  if (layer === 'on_head') {
    if (equipped.hair) candidateIds.push(equipped.hair);
    if (equipped.head) candidateIds.push(equipped.head);
  }

  for (const itemId of candidateIds) {
    const spec = getWearableLocalization(itemId);
    if (!spec || spec.layer !== layer) continue;
    if (isKnightCapeWearable(itemId)) {
      continue;
    }
    const img = buildWearableCanvas(itemId);
    if (!img) continue;

    const parentTransform = spec.parentPart === 'torso' ? rig.torso : rig.head;
    ctx.save();
    ctx.translate(parentTransform.x, parentTransform.y);
    if (Math.abs(parentTransform.angleRad) > 0.002) {
      ctx.rotate(parentTransform.angleRad);
    }

    if (itemId === 410 || itemId === 411 || itemId === 412 || itemId === 413) {
      // Draw Left & Right Wing halves independently behind left & right torso shoulders,
      // dynamically selecting frames from the multi-stage extension sequence during jump/flight!
      const sheetCfg = WING_SPRITE_SHEET_CONFIG[itemId] ?? WING_SPRITE_SHEET_CONFIG[410];
      const frames = sheetCfg.frames;
      const frameIdx = staticPose ? 1 : getDragonBoneWingFrameIndex(nowMs, grounded, vy, landing, frames.length);
      const frame = frames[Math.min(frameIdx, frames.length - 1)];
      const scale = 38 / sheetCfg.refHeight;
      const shoulderOffsetX = 15;
      const shoulderOffsetY = spec.offsetY;
      const imgAsset = getWingSpriteSheetImage(itemId);
      const useAsset = Boolean(imgAsset && imgAsset.complete && imgAsset.naturalWidth > 0);

      // Flapping rotation lifts the outer wing tips upward & outward (never pointing downwards)
      const upAngleRad = staticPose
        ? 0.02
        : grounded
          ? 0.02 + Math.max(0, Math.sin(nowMs * 0.0035)) * 0.05
          : 0.04 + Math.max(0, frameIdx - 1) * 0.045;
      const scaleX = staticPose || grounded ? 1.0 : (1 + (frameIdx >= frames.length - 2 ? 0.04 : 0.02));
      const scaleY = 1.0;

      // Left wing (pivoted around left shoulder socket; +upAngleRad lifts outer wing UP & LEFT)
      const lW = Math.round(frame.left.sw * scale);
      const lH = Math.round(frame.left.sh * scale);
      const lBallX = Math.round(frame.left.ballX * scale);
      const lBallY = Math.round(frame.left.ballY * scale);

      ctx.save();
      ctx.translate(-shoulderOffsetX, shoulderOffsetY);
      ctx.rotate(upAngleRad);
      ctx.scale(scaleX, scaleY);
      if (useAsset && imgAsset) {
        const bakedLeft = getCachedDragonWingHalfCanvas(
          itemId,
          imgAsset,
          frameIdx,
          'left',
          frame.left.sx,
          frame.left.sy,
          frame.left.sw,
          frame.left.sh,
          lW,
          lH
        );
        if (bakedLeft) {
          ctx.drawImage(bakedLeft, -lBallX, -lBallY);
        } else {
          ctx.drawImage(imgAsset, frame.left.sx, frame.left.sy, frame.left.sw, frame.left.sh, -lBallX, -lBallY, lW, lH);
        }
      } else {
        const halfW = Math.floor(img.width / 2);
        ctx.drawImage(img, 0, 0, halfW, img.height, -lBallX, -lBallY, lW, lH);
      }
      ctx.restore();

      // Right wing (pivoted around right shoulder socket; -upAngleRad lifts outer wing UP & RIGHT)
      const rW = Math.round(frame.right.sw * scale);
      const rH = Math.round(frame.right.sh * scale);
      const rBallX = Math.round(frame.right.ballX * scale);
      const rBallY = Math.round(frame.right.ballY * scale);

      ctx.save();
      ctx.translate(shoulderOffsetX, shoulderOffsetY);
      ctx.rotate(-upAngleRad);
      ctx.scale(scaleX, scaleY);
      if (useAsset && imgAsset) {
        const bakedRight = getCachedDragonWingHalfCanvas(
          itemId,
          imgAsset,
          frameIdx,
          'right',
          frame.right.sx,
          frame.right.sy,
          frame.right.sw,
          frame.right.sh,
          rW,
          rH
        );
        if (bakedRight) {
          ctx.drawImage(bakedRight, -rBallX, -rBallY);
        } else {
          ctx.drawImage(imgAsset, frame.right.sx, frame.right.sy, frame.right.sw, frame.right.sh, -rBallX, -rBallY, rW, rH);
        }
      } else {
        const halfW = Math.floor(img.width / 2);
        ctx.drawImage(img, halfW, 0, img.width - halfW, img.height, -rBallX, -rBallY, rW, rH);
      }
      ctx.restore();
    } else if (itemId === 404) {
      // Draw Left & Right Aether Feather Wing halves independently behind left & right torso shoulders
      const wingFlap = staticPose ? 0 : grounded ? Math.sin(nowMs * 0.003) * 0.04 : Math.sin(nowMs * 0.022) * 0.16;
      const shoulderOffsetX = 9;
      const shoulderOffsetY = spec.offsetY;

      // Left wing half (linked behind left torso shoulder, oriented outward to the left)
      ctx.save();
      ctx.translate(-shoulderOffsetX, shoulderOffsetY);
      if (Math.abs(wingFlap) > 0.002) {
        ctx.rotate(wingFlap);
      }
      ctx.drawImage(img, Math.round(-spec.pivotX), Math.round(-spec.pivotY));
      ctx.restore();

      // Right wing half (linked behind right torso shoulder, mirrored cleanly outward to the right)
      ctx.save();
      ctx.translate(shoulderOffsetX, shoulderOffsetY);
      ctx.scale(-1, 1);
      if (Math.abs(wingFlap) > 0.002) {
        ctx.rotate(wingFlap);
      }
      ctx.drawImage(img, Math.round(-spec.pivotX), Math.round(-spec.pivotY));
      ctx.restore();
    } else if (spec.layer === 'on_face') {
      ctx.drawImage(img, Math.round(spec.offsetX), Math.round(spec.offsetY));
    } else {
      ctx.drawImage(img, Math.round(spec.offsetX - spec.pivotX), Math.round(spec.offsetY - spec.pivotY));
    }
    ctx.restore();
  }
}

export function getWearableExtraTopClearance(equipped?: EquippedWearables): number {
  if (!equipped) return 0;
  let extra = 0;
  if (equipped.head) {
    extra = Math.max(extra, getWearableLocalization(equipped.head)?.extraTopClearancePx ?? 0);
  }
  if (equipped.hair) {
    extra = Math.max(extra, getWearableLocalization(equipped.hair)?.extraTopClearancePx ?? 0);
  }
  return extra;
}

export function drawMannequinPedestal(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  widthPx = 46,
  heightPx = 10
): void {
  const x0 = Math.round(centerX - widthPx * 0.5);
  const y0 = Math.round(bottomY - heightPx);
  const w = Math.round(widthPx);
  const h = Math.max(6, Math.round(heightPx));
  const topW = Math.max(12, w - 8);
  const topX = Math.round(centerX - topW * 0.5);
  const midH = Math.max(3, Math.floor(h * 0.5));

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Upper plinth platform where statue feet rest
  ctx.fillStyle = INK;
  ctx.fillRect(topX, y0, topW, midH + 1);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(topX + 2, y0 + 1, topW - 4, midH - 1);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(topX + 3, y0 + 1, topW - 6, 1);

  // Lower wide stepped stone base
  const baseY = y0 + midH - 1;
  const baseH = h - (midH - 1);
  ctx.fillStyle = INK;
  ctx.fillRect(x0, baseY, w, baseH);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x0 + 2, baseY + 1, w - 4, Math.max(1, baseH - 2));
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x0 + 3, baseY + 1, w - 6, 1);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x0 + 2, baseY + Math.max(1, baseH - 2), w - 4, 1);

  // Subtle carved center plaque accent
  const plaqueW = Math.max(8, Math.round(w * 0.28));
  const plaqueX = Math.round(centerX - plaqueW * 0.5);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(plaqueX, baseY + 2, plaqueW, 1);
  ctx.restore();
}

export function drawModularCharacter(
  ctx: CanvasRenderingContext2D,
  drawX: number,
  drawY: number,
  params: CharacterAnimParams
): number {
  const isStatueGrey = Boolean(params.statueGrey);
  const isStaticPose = Boolean(params.staticPose);
  const effectiveNowMs = isStaticPose ? 0 : params.nowMs;
  const parts = getCharacterPartTextures(params.shirtColor, isStatueGrey);
  const rig = computeModularPlayerRig(drawX, drawY, {
    ...params,
    nowMs: effectiveNowMs,
  });
  const equipped = params.equipped;
  const wearingAstroSuit = equipped?.torso === 406;
  const wearingKnightTorso = isKnightArmorTorso(equipped?.torso);
  const wearingSciFiTorso = isSciFiArmorTorso(equipped?.torso);

  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(rig.centerX, rig.groundBottomY);
  ctx.scale(rig.facing * rig.scaleX * PLAYER_MODEL_SCALE, rig.scaleY * PLAYER_MODEL_SCALE);

  // -1. Behind-Character Aura Pass
  if (equipped?.aura) {
    drawEquippedAuraEffect(
      ctx,
      { torso: rig.torso, vx: params.vx, vy: params.vy, grounded: params.grounded, facing: rig.facing },
      equipped.aura,
      effectiveNowMs,
      'behind'
    );
  }

  // 0. Back Wings & Knight Capes Sub-Layer (render behind entire character model, including back hand)
  if (equipped?.back && isKnightCapeWearable(equipped.back)) {
    drawAnimatedKnightCape(
      ctx,
      rig,
      equipped.back,
      effectiveNowMs,
      params.vx,
      params.vy,
      params.grounded
    );
  }
  drawModularWearableSubLayer(
    ctx,
    rig,
    equipped,
    'behind_character',
    effectiveNowMs,
    params.grounded,
    params.vy,
    params.landing,
    isStaticPose
  );

  // 1. Back Hand Sub-Layer (bare or linked Astro Suit / Knight / Sci-Fi sleeve & gauntlet connected to back shoulder socket)
  const backHandImg = wearingAstroSuit
    ? (getAstroSuitArmCanvas(false, rig.backHandVariant) ?? parts.handsBack[rig.backHandVariant])
    : wearingKnightTorso && equipped?.torso
      ? (getKnightArmCanvas(equipped.torso, false, rig.backHandVariant) ?? parts.handsBack[rig.backHandVariant])
      : wearingSciFiTorso && equipped?.torso
        ? (getSciFiArmCanvas(equipped.torso, false, rig.backHandVariant) ?? parts.handsBack[rig.backHandVariant])
        : parts.handsBack[rig.backHandVariant];
  drawSubLayerPart(ctx, backHandImg, rig.handBack);

  // 2. Non-Wing Back Wearables Sub-Layer (Lifesup / Sci-Fi Packs anchored behind torso spine, ahead of back hand)
  drawModularWearableSubLayer(
    ctx,
    rig,
    equipped,
    'behind_torso',
    effectiveNowMs,
    params.grounded,
    params.vy,
    params.landing,
    isStaticPose
  );

  // 3. Feet & Legs Sub-Layer (Back then Front leg/foot composed cleanly with Astro Pants & Astro Boots)
  const backFootImg = getComposedLegFootCanvas(
    parts.feetBack[rig.backFootVariant],
    equipped?.legs,
    equipped?.feet,
    false,
    rig.backFootVariant,
    isStatueGrey
  );
  const frontFootImg = getComposedLegFootCanvas(
    parts.feetFront[rig.frontFootVariant],
    equipped?.legs,
    equipped?.feet,
    true,
    rig.frontFootVariant,
    isStatueGrey
  );
  drawSubLayerPart(ctx, backFootImg, rig.footBack);
  drawSubLayerPart(ctx, frontFootImg, rig.footFront);

  // 4. Torso Sub-Layer & Torso Armor/Pants Waist Girdle
  drawSubLayerPart(ctx, parts.torsos[rig.torsoVariant], rig.torso);
  drawModularWearableSubLayer(
    ctx,
    rig,
    equipped,
    'on_torso',
    effectiveNowMs,
    params.grounded,
    params.vy,
    params.landing,
    isStaticPose
  );

  // 5. Head Sub-Layer
  drawSubLayerPart(ctx, parts.head, rig.head);

  // 6. Face Sub-Layer (decoupled expression anchored to Head transform; stays visible through Space Helmet visor!)
  ctx.save();
  ctx.translate(rig.head.x, rig.head.y);
  if (Math.abs(rig.head.angleRad) > 0.002) {
    ctx.rotate(rig.head.angleRad);
  }
  ctx.drawImage(
    parts.faces[rig.faceExpr],
    Math.round(rig.faceOffsetX),
    Math.round(rig.faceOffsetY)
  );
  ctx.restore();

  // 7. Face & Head Wearables Sub-Layers (visors, hats, crowns, and translucent Space Helmet over head/face)
  drawModularWearableSubLayer(
    ctx,
    rig,
    equipped,
    'on_face',
    effectiveNowMs,
    params.grounded,
    params.vy,
    params.landing,
    isStaticPose
  );
  drawModularWearableSubLayer(
    ctx,
    rig,
    equipped,
    'on_head',
    effectiveNowMs,
    params.grounded,
    params.vy,
    params.landing,
    isStaticPose
  );
  if (equipped?.head) {
    drawAnimatedKnightHelmShimmer(ctx, rig.head, equipped.head, effectiveNowMs);
    drawAnimatedSciFiHelmAndFaceFX(ctx, rig.head, equipped.head, effectiveNowMs);
  }
  drawAnimatedSciFiTorsoAndBackFX(
    ctx,
    rig,
    equipped?.torso,
    equipped?.back,
    effectiveNowMs,
    params.vx,
    params.vy,
    params.grounded,
    isStaticPose
  );

  // 8. Front Hand Sub-Layer (bare or linked Astro Suit / Knight / Sci-Fi sleeve & gauntlet overlapping shoulder socket + Held Action Prop)
  const frontHandImg = wearingAstroSuit
    ? (getAstroSuitArmCanvas(true, rig.frontHandVariant) ?? parts.handsFront[rig.frontHandVariant])
    : wearingKnightTorso && equipped?.torso
      ? (getKnightArmCanvas(equipped.torso, true, rig.frontHandVariant) ?? parts.handsFront[rig.frontHandVariant])
      : wearingSciFiTorso && equipped?.torso
        ? (getSciFiArmCanvas(equipped.torso, true, rig.frontHandVariant) ?? parts.handsFront[rig.frontHandVariant])
        : parts.handsFront[rig.frontHandVariant];
  ctx.save();
  ctx.translate(rig.handFront.x, rig.handFront.y);
  if (Math.abs(rig.handFront.angleRad) > 0.002) {
    ctx.rotate(rig.handFront.angleRad);
  }
  ctx.drawImage(
    frontHandImg,
    Math.round(-rig.handFront.pivotX),
    Math.round(-rig.handFront.pivotY)
  );
  if (rig.equippedHandItemId !== null && rig.wornHandPose !== null) {
    drawEquippedHandItemOnFrontHand(
      ctx,
      rig.equippedHandItemId,
      rig.wornHandPose,
      resolveWornHandGauntletStyle(equipped?.torso),
      effectiveNowMs
    );
  } else if (rig.activeProp === 'pickaxe') {
    ctx.drawImage(parts.pickaxe, -2, 13);
  } else if (rig.activeProp === 'placeCube') {
    ctx.drawImage(parts.placeCube, -3, 16);
  } else if (rig.activeProp === 'fishingRod') {
    ctx.drawImage(parts.fishingRod, -2, 10);
  }
  ctx.restore();

  // 9. Front-Pass Wearable Aura Effects (sparks, runes, snowflakes, blossoms, starlight flares)
  if (equipped?.aura) {
    drawEquippedAuraEffect(
      ctx,
      { torso: rig.torso, vx: params.vx, vy: params.vy, grounded: params.grounded, facing: rig.facing },
      equipped.aura,
      effectiveNowMs,
      'front'
    );
  }

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmoothing;
  return rig.topBoxY - Math.round(getWearableExtraTopClearance(equipped) * PLAYER_MODEL_SCALE);
}

export function renderHighDefPlayerSprite(
  pose: string,
  facing: 1 | -1,
  shirtColor: string,
  equipped?: EquippedWearables
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = PLAYER_LOGICAL_W;
  c.height = PLAYER_LOGICAL_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const isWalk = pose.startsWith('walk');
  const isPunch = pose.startsWith('punch');
  const isMine = pose.startsWith('mine');
  const digit = Number(pose.slice(-1));
  const idx = Number.isNaN(digit) ? 2 : digit;

  drawModularCharacter(ctx, 0, 0, {
    facing,
    vx: isWalk ? 220 : 0,
    vy: pose === 'jump' ? -220 : pose === 'fall' ? 220 : 0,
    grounded: pose !== 'jump' && pose !== 'fall',
    punching: isPunch || isMine,
    placing: pose === 'place',
    shirtColor,
    walkPhase: isWalk ? idx : 0,
    nowMs: pose === 'idle7' ? 3500 : 400,
    punchProgress: isPunch || isMine ? Math.min(0.95, idx / 3.2) : 0,
    placeProgress: pose === 'place' ? 0.5 : 0,
    actionKind: isMine ? 'mine' : 'punch',
    landing: pose === 'land',
    fishingState:
      pose === 'fish_yank'
        ? 'yank'
        : pose === 'fish_reel'
          ? 'reel'
          : pose === 'fish_hold' || pose === 'fish_cast'
            ? 'hold'
            : 'none',
    equipped,
  });
  return c;
}

export const drawPlayerSpriteHD = renderHighDefPlayerSprite;

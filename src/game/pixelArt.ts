import {
  BLOCKGROVE_ART_THEME as THEME,
} from './artTheme.ts';
import { CATALOG } from './catalog.ts';
import {
  CATALOG_TEX30_SIZE,
  drawCatalogItem30,
  getCatalogItemTexture30,
} from './catalogArt30.ts';
import {
  drawFarmableBlock32,
  getFarmableTexture32,
} from './farmableArt.ts';
import {
  drawFishingItem32,
  getFishingItemTexture32,
} from './fishingArt.ts';
import {
  onWingSpriteSheetReady,
  renderHighDefPlayerSprite,
} from './playerSpriteHD.ts';
import {
  getLiveTextureOverrideCanvas,
  registerTextureCacheInvalidator,
} from './textureOverrides.ts';
import {
  getEnhancedGeneratorCanvas,
  isEnhancedGeneratorItem,
  preloadEnhancedGeneratorSprites,
} from './generatorSprites.ts';
import { sharedTileAtlas } from './tileAtlas.ts';
import {
  getNpcPortraitUrl,
  getUpgradedMarketStandSprite,
  type MarketStandNpcKind,
} from './npcStandArt.ts';

export { getNpcPortraitUrl };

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
  | 'mine0'
  | 'mine1'
  | 'mine2'
  | 'mine3'
  | 'place'
  | 'fish_cast'
  | 'fish_hold'
  | 'fish_reel';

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

const TILE_PX = THEME.tileTextureSize; // 60x60 (exact 2x multiple of 30-bit 30x30 textures)

const tileCache = new Map<number, HTMLCanvasElement>();
const defaultTileCache = new Map<number, HTMLCanvasElement>();
const iconDataUrls = new Map<number, string>();
const playerFrames = new Map<string, HTMLCanvasElement>();
const crackFrames: HTMLCanvasElement[] = [];

export function invalidateItemTextureCaches(itemIds?: number[]): void {
  if (!itemIds || itemIds.length === 0) {
    tileCache.clear();
    defaultTileCache.clear();
    iconDataUrls.clear();
    sharedTileAtlas.clear();
    return;
  }
  for (const id of itemIds) {
    tileCache.delete(id);
    if (isEnhancedGeneratorItem(id)) {
      defaultTileCache.delete(id);
    }
    iconDataUrls.delete(id);
    sharedTileAtlas.invalidateItem(id);
  }
}

registerTextureCacheInvalidator(invalidateItemTextureCaches);
onWingSpriteSheetReady((itemId) => {
  playerFrames.clear();
  invalidateItemTextureCaches([itemId]);
});
if (typeof window !== 'undefined') {
  preloadEnhancedGeneratorSprites();
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// High-detail tile & item sprites (32-bit for Farmables 900..939; 30-bit for all other catalogue items)
function drawTile48(itemId: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(TILE_PX, TILE_PX);
  const def = CATALOG[itemId];
  if (!def && itemId !== 3 && !(itemId >= 600 && itemId <= 609)) return c;

  // Dedicated 32-bit downscaled pixel art renderers for 25 Generator Fuel Cell Farmablocks (1200..1224)
  if (itemId >= 1200 && itemId <= 1224) {
    if (drawFarmableBlock32(ctx, itemId, def, TILE_PX, TILE_PX)) {
      return c;
    }
  }
  // Dedicated 32-bit pixel art renderers for 12 Baits/Lures (240..251) & 27 Fish Species (260..286)
  if ((itemId >= 240 && itemId <= 251) || (itemId >= 260 && itemId <= 286)) {
    if (drawFishingItem32(ctx, itemId, def, TILE_PX, TILE_PX)) {
      return c;
    }
  }

  // Dedicated 30-bit (30x30) resolution artwork engine for the remainder of all catalogue items
  drawCatalogItem30(ctx, itemId, def, TILE_PX, TILE_PX);
  return c;
}

/**
 * Returns the unmodified built-in default sprite for `itemId` (ignoring any Admin Texture Studio override).
 * Used for Onion-Skin reference and Reset-to-Default inside AdminTextureStudio.
 */
export function getDefaultTileSprite(itemId: number): HTMLCanvasElement {
  let cached = defaultTileCache.get(itemId);
  if (!cached) {
    if (isEnhancedGeneratorItem(itemId)) {
      const enhanced = getEnhancedGeneratorCanvas(itemId, 240);
      if (enhanced) {
        cached = enhanced;
        defaultTileCache.set(itemId, cached);
        return cached;
      }
    }

    if (itemId >= 1200 && itemId <= 1224) {
      const tex32 = getFarmableTexture32(itemId, CATALOG[itemId]);
      if (tex32) {
        const scaled = document.createElement('canvas');
        scaled.width = TILE_PX;
        scaled.height = TILE_PX;
        const sCtx = scaled.getContext('2d')!;
        sCtx.imageSmoothingEnabled = false;
        sCtx.drawImage(tex32, 0, 0, 32, 32, 0, 0, TILE_PX, TILE_PX);
        cached = scaled;
        defaultTileCache.set(itemId, cached);
        return cached;
      }
    }

    if ((itemId >= 240 && itemId <= 251) || (itemId >= 260 && itemId <= 286)) {
      const tex32 = getFishingItemTexture32(itemId, CATALOG[itemId]);
      if (tex32) {
        const scaled = document.createElement('canvas');
        scaled.width = TILE_PX;
        scaled.height = TILE_PX;
        const sCtx = scaled.getContext('2d')!;
        sCtx.imageSmoothingEnabled = false;
        sCtx.drawImage(tex32, 0, 0, 32, 32, 0, 0, TILE_PX, TILE_PX);
        cached = scaled;
        defaultTileCache.set(itemId, cached);
        return cached;
      }
    }

    const tex30 = getCatalogItemTexture30(itemId, CATALOG[itemId]);
    if (tex30) {
      const scaled = document.createElement('canvas');
      scaled.width = TILE_PX;
      scaled.height = TILE_PX;
      const sCtx = scaled.getContext('2d')!;
      sCtx.imageSmoothingEnabled = false;
      sCtx.drawImage(
        tex30,
        0,
        0,
        CATALOG_TEX30_SIZE,
        CATALOG_TEX30_SIZE,
        0,
        0,
        TILE_PX,
        TILE_PX
      );
      cached = scaled;
      defaultTileCache.set(itemId, cached);
      return cached;
    }

    const raw = drawTile48(itemId);
    const scaled = document.createElement('canvas');
    scaled.width = TILE_PX;
    scaled.height = TILE_PX;
    const sCtx = scaled.getContext('2d')!;
    sCtx.imageSmoothingEnabled = false;
    sCtx.drawImage(raw, 0, 0, raw.width, raw.height, 0, 0, TILE_PX, TILE_PX);
    cached = scaled;
    defaultTileCache.set(itemId, cached);
  }
  return cached;
}

export function getTileSprite(itemId: number): HTMLCanvasElement {
  let cached = tileCache.get(itemId);
  if (!cached) {
    // 0. Live Admin Texture Studio override takes top priority
    const liveOverride = getLiveTextureOverrideCanvas(itemId);
    if (liveOverride) {
      const scaled = document.createElement('canvas');
      scaled.width = TILE_PX;
      scaled.height = TILE_PX;
      const sCtx = scaled.getContext('2d')!;
      sCtx.imageSmoothingEnabled = false;
      sCtx.drawImage(
        liveOverride,
        0,
        0,
        liveOverride.width,
        liveOverride.height,
        0,
        0,
        TILE_PX,
        TILE_PX
      );
      cached = scaled;
      tileCache.set(itemId, cached);
      return cached;
    }

    cached = getDefaultTileSprite(itemId);
    tileCache.set(itemId, cached);
  }
  return cached;
}

export function getItemIconUrl(itemId: number): string {
  let url = iconDataUrls.get(itemId);
  if (!url) {
    const sprite = getTileSprite(itemId);
    if (isEnhancedGeneratorItem(itemId) && sprite.width >= 120) {
      url = sprite.toDataURL();
    } else {
      const [out, ctx] = makeCanvas(TILE_PX, TILE_PX);
      ctx.drawImage(sprite, 0, 0, TILE_PX, TILE_PX);
      url = out.toDataURL();
    }
    iconDataUrls.set(itemId, url);
  }
  return url;
}

export const CRACK_STAGE_COUNT = 8;

interface CrackSegment30 {
  stage: number;
  points: ReadonlyArray< readonly [number, number] >;
  /** Optional chipped-edge highlight offsets relative to each point */
  bevel?: readonly [number, number];
  /** Optional secondary width expansion on heavy stages */
  thickFromStage?: number;
}

/**
 * 30-bit (30×30 native grid -> 60×60 TILE_PX) progressive branching fracture segments
 * for placed blocks, background walls, and placeables across 8 damage stages.
 */
const HIGH_DEF_CRACK_SEGMENTS_30: readonly CrackSegment30[] = [
  // Stage 1: Initial impact star at epicenter (15, 14) with 3 short hairline fractures
  {
    stage: 1,
    points: [
      [14, 14], [15, 14], [15, 15], [13, 13], [12, 12],
      [16, 13], [17, 12], [15, 16], [14, 17],
    ],
    bevel: [-1, -1],
    thickFromStage: 5,
  },
  // Stage 2: Primary NW & SE diagonal faults extend outward
  {
    stage: 2,
    points: [
      [11, 11], [10, 11], [9, 10], [8, 9],
      [16, 16], [17, 17], [18, 17], [19, 18], [20, 19],
      [13, 15], [12, 16],
    ],
    bevel: [0, -1],
    thickFromStage: 6,
  },
  // Stage 3: NE & SW counter-faults split from epicenter + upper stress fork
  {
    stage: 3,
    points: [
      [18, 11], [19, 11], [20, 10], [21, 9], [22, 8],
      [11, 17], [10, 18], [9, 19], [8, 20],
      [10, 9], [10, 8], [11, 7],
    ],
    bevel: [-1, 0],
    thickFromStage: 6,
  },
  // Stage 4: Bifurcating side branches & mid-tile shear lines
  {
    stage: 4,
    points: [
      [7, 9], [6, 8], [5, 7],
      [19, 14], [20, 14], [21, 15], [22, 15], [23, 16],
      [14, 11], [14, 10], [15, 9], [15, 8],
      [15, 18], [15, 19], [16, 20], [16, 21],
    ],
    bevel: [0, -1],
    thickFromStage: 7,
  },
  // Stage 5: Deep structural faults reach outer ring + transverse web links
  {
    stage: 5,
    points: [
      [21, 20], [22, 21], [23, 22], [24, 23],
      [7, 20], [6, 21], [5, 22], [4, 23],
      [9, 14], [8, 14], [7, 15], [6, 15], [5, 16],
      [18, 8], [17, 7], [17, 6],
    ],
    bevel: [-1, -1],
    thickFromStage: 7,
  },
  // Stage 6: Peripheral stress fissures approach tile borders + inner ring web
  {
    stage: 6,
    points: [
      [4, 6], [3, 5], [2, 4],
      [23, 7], [24, 6], [25, 5], [26, 4],
      [24, 16], [25, 17], [26, 17], [27, 18],
      [16, 22], [17, 23], [17, 24], [18, 25],
      [11, 13], [11, 14], [12, 15], [17, 14], [17, 15],
    ],
    bevel: [0, -1],
    thickFromStage: 8,
  },
  // Stage 7: Interlocking shatter web across all 4 quadrants + detached spall chips
  {
    stage: 7,
    points: [
      [15, 7], [14, 6], [14, 5], [13, 4], [13, 3],
      [4, 16], [3, 17], [2, 17],
      [25, 23], [26, 24], [27, 25],
      [3, 24], [2, 25],
      [8, 11], [8, 12], [9, 13],
      [20, 12], [21, 13], [20, 17], [19, 19],
    ],
    bevel: [-1, 0],
  },
  // Stage 8: Critical failure — edge-to-edge fracture network & impact crater core
  {
    stage: 8,
    points: [
      [1, 3], [27, 3], [28, 18], [18, 26], [18, 27], [1, 18], [1, 26], [28, 26],
      [13, 2], [12, 2], [6, 4], [7, 5], [22, 4], [21, 5],
      [6, 25], [7, 24], [22, 25], [21, 24],
      [14, 13], [15, 13], [16, 14], [14, 15],
    ],
    bevel: [-1, -1],
  },
];

const MICRO_SPALL_CHIPS_30: ReadonlyArray< readonly [number, number, number] > = [
  // [stage, x, y]
  [2, 13, 11],
  [3, 18, 13],
  [3, 12, 18],
  [4, 8, 7],
  [4, 21, 18],
  [5, 12, 8],
  [5, 22, 11],
  [5, 8, 17],
  [6, 5, 11],
  [6, 24, 13],
  [6, 13, 22],
  [7, 4, 19],
  [7, 25, 9],
  [7, 19, 23],
  [8, 9, 4],
  [8, 24, 20],
  [8, 10, 25],
  [8, 3, 9],
];

export function getCrackOverlay(stage: number): HTMLCanvasElement {
  if (crackFrames.length === 0) {
    for (let s = 1; s <= CRACK_STAGE_COUNT; s++) {
      // Render at native 30x30 (30-bit resolution), then upscale 2x to 60x60 TILE_PX
      const [c30, ctx30] = makeCanvas(CATALOG_TEX30_SIZE, CATALOG_TEX30_SIZE);

      // 1. Subtle outer stress halo + bevel catch-lights so fractures read on both dark & bright tiles
      for (const seg of HIGH_DEF_CRACK_SEGMENTS_30) {
        if (seg.stage > s) continue;
        const [bx, by] = seg.bevel ?? [-1, -1];
        for (const [px, py] of seg.points) {
          // Soft ambient occlusion halo on opposite side of bevel
          ctx30.fillStyle = 'rgba(12, 18, 30, 0.34)';
          ctx30.fillRect(px - bx, py - by, 1, 1);

          // Crisp chipped-edge specular catch-light along upper/left fracture lip
          const highlightAlpha = Math.min(0.52, 0.28 + s * 0.028);
          ctx30.fillStyle = `rgba(232, 245, 255, ${highlightAlpha.toFixed(2)})`;
          ctx30.fillRect(px + bx, py + by, 1, 1);
        }
      }

      // 2. Secondary widened fault trench on progressed stages
      for (const seg of HIGH_DEF_CRACK_SEGMENTS_30) {
        if (seg.stage > s) continue;
        if (seg.thickFromStage && s >= seg.thickFromStage) {
          ctx30.fillStyle = 'rgba(18, 26, 42, 0.78)';
          for (const [px, py] of seg.points) {
            ctx30.fillRect(px + 1, py, 1, 1);
          }
        }
      }

      // 3. Primary high-contrast fracture seams (30-bit 1px crisp paths)
      for (const seg of HIGH_DEF_CRACK_SEGMENTS_30) {
        if (seg.stage > s) continue;
        const isCoreStage = seg.stage <= Math.ceil(s * 0.5);
        ctx30.fillStyle = isCoreStage
          ? 'rgba(6, 9, 16, 0.95)'
          : 'rgba(14, 20, 33, 0.86)';
        for (const [px, py] of seg.points) {
          ctx30.fillRect(px, py, 1, 1);
        }
      }

      // 4. Epicenter impact cavity darkening (grows from 1x1 to 3x3 at high stages)
      if (s >= 3) {
        ctx30.fillStyle = 'rgba(4, 6, 12, 0.96)';
        ctx30.fillRect(14, 14, 2, 2);
      }
      if (s >= 6) {
        ctx30.fillStyle = 'rgba(4, 6, 12, 0.98)';
        ctx30.fillRect(14, 13, 3, 3);
        ctx30.fillStyle = 'rgba(240, 249, 255, 0.55)';
        ctx30.fillRect(13, 13, 1, 1);
        ctx30.fillRect(17, 16, 1, 1);
      }

      // 5. Detached micro-spall chips & grit around fracture lines
      for (const [chipStage, cx, cy] of MICRO_SPALL_CHIPS_30) {
        if (chipStage > s) continue;
        ctx30.fillStyle = 'rgba(10, 15, 26, 0.84)';
        ctx30.fillRect(cx, cy, 1, 1);
        ctx30.fillStyle = 'rgba(226, 240, 255, 0.38)';
        ctx30.fillRect(cx - 1, cy - 1, 1, 1);
      }

      const [scaled, sCtx] = makeCanvas(TILE_PX, TILE_PX);
      sCtx.drawImage(
        c30,
        0,
        0,
        CATALOG_TEX30_SIZE,
        CATALOG_TEX30_SIZE,
        0,
        0,
        TILE_PX,
        TILE_PX
      );
      crackFrames.push(scaled);
    }
  }
  const clampedStage = Math.max(1, Math.min(CRACK_STAGE_COUNT, Math.round(stage)));
  return crackFrames[clampedStage - 1];
}

export function getPlayerSprite(
  pose: PlayerPose,
  facing: 1 | -1,
  shirtColor = '#3f8fd9',
  equipped?: EquippedWearables
): HTMLCanvasElement {
  const eqKey = `${equipped?.head ?? 0}_${equipped?.face ?? 0}_${equipped?.torso ?? 0}_${equipped?.back ?? 0}_${equipped?.legs ?? 0}_${equipped?.feet ?? 0}_${equipped?.aura ?? 0}`;
  const key = `px4:${pose}:${facing}:${shirtColor}:${eqKey}`;
  const cached = playerFrames.get(key);
  if (cached) return cached;

  const sprite = renderHighDefPlayerSprite(pose, facing, shirtColor, equipped);
  playerFrames.set(key, sprite);
  return sprite;
}

/**
 * Renders a 3×2 tile (180×120 world px) high-definition pixel-art market stand for the Nexus plaza
 * backed by a 360×240 (2× HiDPI, 90×60 texels at exact 4× integer scale) canvas.
 */
export function getMarketStandSprite(kind: MarketStandNpcKind): HTMLCanvasElement {
  return getUpgradedMarketStandSprite(kind);
}

let pixobyteDigichangeSpriteCache: HTMLCanvasElement | null = null;

/**
 * Renders the 1x2 tile (60x120px) interactive background terminal block "Pixobyte Digichange".
 */
export function getPixobyteDigichangeSprite(): HTMLCanvasElement {
  if (pixobyteDigichangeSpriteCache) return pixobyteDigichangeSpriteCache;
  const width = TILE_PX;
  const height = TILE_PX * 2;
  const [c, ctx] = makeCanvas(width, height);

  // 30x60 logical 2px grid filling the entire 60x120 (1x2 tile) frame
  const b = (gx: number, gy: number, color: string, gw = 1, gh = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(gx * 2, gy * 2, gw * 2, gh * 2);
  };

  const out = '#050b14';
  // Outer armored cryptographic monolith chassis (full 30x60 grid -> 60x120px)
  b(0, 0, out, 30, 60);
  b(1, 1, '#0f172a', 28, 58);
  b(2, 2, '#1e293b', 26, 56);

  // Side neon cyan & violet power conduits
  b(1, 4, '#06b6d4', 1, 52);
  b(28, 4, '#a855f7', 1, 52);

  // Top Header Crown Banner (gy = 2..8): "PIXOBYTE" cryptic marquee
  b(3, 3, out, 24, 6);
  b(4, 4, '#1e1b4b', 22, 4);
  b(6, 5, '#22d3ee', 4, 2);
  b(12, 5, '#a855f7', 6, 2);
  b(20, 5, '#10b981', 4, 2);

  // Upper Holographic Display Screen (gy = 10..31): Live Pixostatic Stock Chart & Coin Emblem
  b(3, 10, out, 24, 22);
  b(4, 11, '#022c22', 22, 20);
  b(5, 12, '#042f2e', 20, 18);

  // Subtle grid lines inside CRT/holo screen
  for (let gy = 15; gy <= 27; gy += 4) {
    b(5, gy, '#064e3b', 20, 1);
  }
  for (let gx = 9; gx <= 21; gx += 4) {
    b(gx, 12, '#064e3b', 1, 18);
  }

  // Stock chart ascending candle/waveform
  b(6, 25, '#10b981', 3, 2);
  b(9, 23, '#10b981', 3, 2);
  b(12, 24, '#f43f5e', 2, 2);
  b(14, 20, '#22d3ee', 3, 2);
  b(17, 17, '#22d3ee', 3, 2);
  b(20, 14, '#a855f7', 4, 2);
  b(23, 13, '#ecfeff', 2, 2);

  // Floating Pixobyte Coin emblem in upper-left of screen
  b(6, 13, out, 7, 7);
  b(7, 14, '#9333ea', 5, 5);
  b(8, 15, '#67e8f9', 3, 3);
  b(9, 16, '#ecfeff', 1, 1);

  // Mid-section Cryptic Bytomerge Slot & Angled Control Console (gy = 33..44)
  b(3, 33, out, 24, 11);
  b(4, 34, '#0f172a', 22, 9);
  // Glowing DigiBit -> Pixobyte merge bridge
  b(6, 36, '#10b981', 5, 3);
  b(12, 37, '#67e8f9', 6, 1);
  b(19, 36, '#a855f7', 5, 3);
  // Tactile terminal keys
  for (let kx = 6; kx <= 21; kx += 5) {
    b(kx, 40, '#38bdf8', 3, 2);
  }

  // Lower Armored Server Pedestal & Floor Plinth (gy = 45..60, flush with deck floor)
  b(2, 45, out, 26, 15);
  b(3, 46, '#1e293b', 24, 12);
  b(5, 48, '#090d16', 20, 8);
  for (let vy = 49; vy <= 54; vy += 2) {
    b(7, vy, '#0e7490', 16, 1);
    b(8, vy, '#22d3ee', 4, 1);
  }
  // Heavy grounded baseplate at gy = 57..60
  b(1, 57, '#334155', 28, 2);
  b(0, 59, out, 30, 1);

  pixobyteDigichangeSpriteCache = c;
  return c;
}

let entrancePortalFrameSpriteCache: HTMLCanvasElement | null = null;

/**
 * Renders the dedicated 1×2 tile (60×120px = 30×60 2px texels) Entrance Portal archway frame.
 * Backgroundless tapered silhouette (transparent upper/outer corners and hollow arched interior aperture)
 * so the animated swirling vortex renders cleanly inside the sculpted stone-and-aether frame.
 */
export function getEntrancePortalFrameSprite(): HTMLCanvasElement {
  if (entrancePortalFrameSpriteCache) return entrancePortalFrameSpriteCache;
  const width = TILE_PX;
  const height = TILE_PX * 2;
  const [c, ctx] = makeCanvas(width, height);

  const b = (gx: number, gy: number, color: string, gw = 1, gh = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(gx * 2, gy * 2, gw * 2, gh * 2);
  };

  const out = '#090e17';
  const stoneDeep = '#2c3446';
  const stoneMid = '#4c5770';
  const stoneLit = '#8593b0';
  const stoneHigh = '#bac6de';
  const trimGold = '#f59e0b';
  const trimHighlight = '#fef08a';
  const runeGlow = '#38bdf8';
  const runeCore = '#e0f2fe';

  // Floating Tapered Arch Crest (outer corners gy=0..8 remain completely transparent / backgroundless)
  b(11, 0, out, 8, 3);
  b(12, 1, stoneLit, 6, 2);
  b(13, 1, stoneHigh, 4, 1);

  b(7, 2, out, 16, 4);
  b(8, 3, stoneMid, 14, 3);
  b(9, 3, stoneLit, 12, 1);

  b(4, 5, out, 22, 5);
  b(5, 6, stoneMid, 20, 3);
  b(6, 6, stoneLit, 18, 1);

  b(2, 9, out, 26, 6);
  b(3, 10, stoneMid, 24, 4);
  b(4, 10, stoneLit, 22, 1);

  // Carve sculpted hollow arched aperture (oval/pointed vault opening) so interior is 100% transparent
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(12, 110);
  ctx.lineTo(12, 34);
  ctx.ellipse(30, 34, 18, 16, 0, Math.PI, 0, false);
  ctx.lineTo(48, 110);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Left & Right Tapered Stone Columns with recessed runic channels (transparent outer flanks at top & waist)
  for (const side of [-1, 1] as const) {
    const xBase = side === -1 ? 1 : 23;
    // Outer column shaft (gx = 1..5 or 23..27 — leaving 1 texel air margin on sides for crisp backgroundless silhouette)
    b(xBase, 14, out, 6, 41);
    b(xBase + 1, 15, stoneMid, 4, 39);
    b(side === -1 ? xBase + 1 : xBase + 4, 15, side === -1 ? stoneLit : stoneDeep, 1, 39);
    b(side === -1 ? xBase + 4 : xBase + 1, 15, side === -1 ? stoneDeep : stoneLit, 1, 39);

    // Inner gilded arch trim rail
    b(side === -1 ? 5 : 24, 14, trimGold, 1, 41);
    b(side === -1 ? 5 : 24, 16, trimHighlight, 1, 8);

    // Carved block seams + glowing Aether conduit runes
    for (let ry = 19; ry <= 48; ry += 7) {
      b(xBase + 1, ry, stoneDeep, 4, 1);
      b(xBase + 2, ry + 2, runeGlow, 2, 2);
      b(xBase + 2, ry + 2, runeCore, 1, 1);
    }
  }

  // Stepped Gold Arch Inner Rim Highlights along curved vault shoulders
  b(6, 12, trimGold, 2, 3);
  b(8, 10, trimGold, 3, 2);
  b(11, 9, trimGold, 8, 1);
  b(19, 10, trimGold, 3, 2);
  b(22, 12, trimGold, 2, 3);
  b(12, 9, trimHighlight, 6, 1);

  // Crown Keystone Diamond Emblem (gx = 12..17, gy = 2..8)
  b(12, 2, out, 6, 7);
  b(13, 3, trimGold, 4, 5);
  b(13, 3, trimHighlight, 2, 1);
  b(14, 4, runeGlow, 2, 3);
  b(14, 4, runeCore, 1, 1);

  // Side Pillar Finial Flanges (decorative stepped brackets at waist)
  b(0, 29, out, 2, 7);
  b(1, 30, stoneLit, 1, 5);
  b(28, 29, out, 2, 7);
  b(28, 30, stoneLit, 1, 5);

  // Grounded Portal Threshold Step & Runic Pedestal Plinth (gy = 54..59, flush with floor)
  b(0, 54, out, 30, 6);
  b(1, 55, stoneMid, 28, 4);
  b(1, 55, stoneLit, 28, 1);
  b(3, 56, trimGold, 24, 1);
  b(8, 57, stoneDeep, 14, 2);
  b(10, 57, runeGlow, 10, 1);
  b(13, 57, runeCore, 4, 1);
  b(0, 59, out, 30, 1);

  entrancePortalFrameSpriteCache = c;
  return c;
}

let riftTerminalSpriteCache: HTMLCanvasElement | null = null;

/**
 * Renders the 3×3 tile (180×180px) Rift Gate Terminal NPC sprite:
 * A backgroundless hollow monumental portal ring/frame resting on a stepped obsidian-and-alloy pedestal,
 * with a circular keyslot mechanism and illuminated holographic display terminal centered in front of it.
 */
export function getRiftTerminalSprite(): HTMLCanvasElement {
  if (riftTerminalSpriteCache) return riftTerminalSpriteCache;
  const size = TILE_PX * 3; // 180×180px
  const [c, ctx] = makeCanvas(size, size);

  const cx = size / 2; // 90
  const ringCy = 76;

  // 1. Stepped Monumental Pedestal Base (y = 140..178, flush with ground)
  ctx.fillStyle = '#090d16';
  ctx.fillRect(10, 162, 160, 18);
  ctx.fillStyle = '#283247';
  ctx.fillRect(13, 164, 154, 13);
  ctx.fillStyle = '#475569';
  ctx.fillRect(13, 164, 154, 3);

  ctx.fillStyle = '#090d16';
  ctx.fillRect(22, 146, 136, 18);
  ctx.fillStyle = '#334155';
  ctx.fillRect(25, 148, 130, 14);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(25, 148, 130, 3);
  // Pedestal cyan energy channel
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(34, 155, 112, 3);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(46, 156, 88, 1);

  // Upper pedestal plinth supporting portal legs
  ctx.fillStyle = '#090d16';
  ctx.fillRect(34, 134, 112, 14);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(37, 136, 106, 10);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(40, 138, 100, 2);

  // 2. Hollow Monumental Portal Arch Frame (outer radius ~64, inner hollow cavity radius ~44)
  // Draw solid outer ring then punch out hollow interior with destination-out so sky/background shows through!
  const archCanvas = document.createElement('canvas');
  archCanvas.width = size;
  archCanvas.height = size;
  const actx = archCanvas.getContext('2d')!;

  // Outer silhouette shadow/outline
  actx.fillStyle = '#090d16';
  actx.beginPath();
  actx.arc(cx, ringCy, 66, Math.PI * 0.88, Math.PI * 2.12, false);
  actx.lineTo(150, 136);
  actx.lineTo(30, 136);
  actx.closePath();
  actx.fill();

  // Main forged alloy & basalt frame body
  actx.fillStyle = '#3b4760';
  actx.beginPath();
  actx.arc(cx, ringCy, 62, Math.PI * 0.88, Math.PI * 2.12, false);
  actx.lineTo(146, 134);
  actx.lineTo(34, 134);
  actx.closePath();
  actx.fill();

  // Beveled top rim highlight
  actx.strokeStyle = '#94a3b8';
  actx.lineWidth = 4;
  actx.beginPath();
  actx.arc(cx, ringCy, 59, Math.PI * 1.05, Math.PI * 1.95, false);
  actx.stroke();

  // Inner metallic bezel ring
  actx.strokeStyle = '#1e293b';
  actx.lineWidth = 7;
  actx.beginPath();
  actx.arc(cx, ringCy, 48, 0, Math.PI * 2);
  actx.stroke();

  actx.strokeStyle = '#38bdf8';
  actx.lineWidth = 2.5;
  actx.beginPath();
  actx.arc(cx, ringCy, 46, Math.PI * 0.85, Math.PI * 2.15, false);
  actx.stroke();

  // 8 Engraved Rift Chevron Nodes around the outer arch
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI * 0.92 + (i / 8) * Math.PI * 1.16;
    const nx = cx + Math.cos(angle) * 55;
    const ny = ringCy + Math.sin(angle) * 55;
    actx.fillStyle = '#090d16';
    actx.fillRect(Math.round(nx - 4), Math.round(ny - 4), 8, 8);
    actx.fillStyle = i % 2 === 0 ? '#c084fc' : '#38bdf8';
    actx.fillRect(Math.round(nx - 2), Math.round(ny - 2), 4, 4);
    actx.fillStyle = '#f0f9ff';
    actx.fillRect(Math.round(nx - 1), Math.round(ny - 1), 2, 2);
  }

  // Crown Keystone Spire at top of arch
  actx.fillStyle = '#090d16';
  actx.fillRect(cx - 14, 4, 28, 22);
  actx.fillStyle = '#f59e0b';
  actx.fillRect(cx - 11, 7, 22, 16);
  actx.fillStyle = '#fef08a';
  actx.fillRect(cx - 9, 8, 18, 3);
  actx.fillStyle = '#7c3aed';
  actx.fillRect(cx - 5, 11, 10, 8);
  actx.fillStyle = '#e0f2fe';
  actx.fillRect(cx - 2, 13, 4, 4);

  // Punch out the HOLLOW portal aperture so it stays completely transparent / backgroundless
  actx.save();
  actx.globalCompositeOperation = 'destination-out';
  actx.beginPath();
  actx.arc(cx, ringCy, 43, Math.PI * 0.88, Math.PI * 2.12, false);
  actx.lineTo(130, 136);
  actx.lineTo(50, 136);
  actx.closePath();
  actx.fill();
  actx.restore();

  ctx.drawImage(archCanvas, 0, 0);

  // 3. Forefront Console Stand — Circular Keyslot + Display Terminal centered in front of the hollow frame (y = 104..166)
  // Console support column
  ctx.fillStyle = '#090d16';
  ctx.fillRect(cx - 24, 116, 48, 52);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - 21, 119, 42, 46);
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 19, 121, 38, 4);

  // Angled Display Terminal Screen on upper front face (cx-18..cx+18, y=102..126)
  ctx.fillStyle = '#090d16';
  ctx.fillRect(cx - 26, 98, 52, 28);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cx - 24, 100, 48, 24);
  ctx.fillStyle = '#071426';
  ctx.fillRect(cx - 21, 103, 42, 18);
  // Crisp miniature terminal telemetry bars
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx - 18, 106, 16, 2);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(cx - 18, 110, 24, 2);
  ctx.fillStyle = '#34d399';
  ctx.fillRect(cx - 18, 114, 12, 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(cx + 8, 106, 10, 10);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(cx + 11, 109, 4, 4);

  // Prominent Circular Keyslot Medallion in front of pedestal (centered at cx, 144)
  const slotCy = 144;
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 13.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 12, Math.PI * 1.1, Math.PI * 1.85);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner dark circular lock recess
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Glowing cyan keyhole aperture silhouette
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, slotCy - 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 2, slotCy - 1, 4, 7);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(cx - 1, slotCy - 3, 2, 2);

  riftTerminalSpriteCache = c;
  return c;
}




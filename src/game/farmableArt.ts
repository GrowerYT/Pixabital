import { CATALOG, type ItemDefinition } from './catalog.ts';

/**
 * Crisp 32×32 Native Pixel-Art Engine for the 25 Raw Gem Energy Fuel Cell Farmablocks (IDs 1200..1224).
 *
 * 5 Matteragen Tiers × 5 Materialized Raw Gem Energy Containment Levels:
 *   Tier 1 (1200..1204): Botanical — Emerald (#10b981 / #4ade80)
 *   Tier 2 (1205..1209): Geomineral — Amber (#f59e0b / #fbbf24)
 *   Tier 3 (1210..1214): Luminescent — Cryo Sky (#0ea5e9 / #67e8f9)
 *   Tier 4 (1215..1219): Arcane — Amethyst (#a855f7 / #f0abfc)
 *   Tier 5 (1220..1224): Cosmic — Starlight Gold (#facc15 / #ffffff)
 *
 * Composition Rules:
 * - Vertical cylindrical high-tech energy containment capsule silhouette
 * - Zero gears, bolts, wires, pipes, or technical clutter
 * - Strict visual ratio: ~60% deep slate/titanium casing (#1e293b / #263244),
 *   ~30% mid-tone structural frame & tier trim band, ~10% glowing Raw Gem Energy core
 * - Crisp #151b26 outer pixel contour, imageSmoothingEnabled = false
 */

export interface FuelCellTierPalette {
  outline: string;
  casingDark: string;
  casingMid: string;
  frameMid: string;
  frameLight: string;
  tierTrim: string;
  gemDeep: string;
  gemCore: string;
  gemHighlight: string;
  gemSpecular: string;
  crestColor: string;
}

export const FUEL_CELL_ART_PALETTES: Readonly<Record<1 | 2 | 3 | 4 | 5, FuelCellTierPalette>> = {
  // Tier I: Botanical (Emerald / Deep Slate-Viridian)
  1: {
    outline: '#151b26',
    casingDark: '#1e293b',
    casingMid: '#263244',
    frameMid: '#334155',
    frameLight: '#475569',
    tierTrim: '#14532d',
    gemDeep: '#059669',
    gemCore: '#10b981',
    gemHighlight: '#4ade80',
    gemSpecular: '#dcfce7',
    crestColor: '#4ade80',
  },
  // Tier II: Geomineral (Amber / Deep Molten Bronze)
  2: {
    outline: '#151b26',
    casingDark: '#1e293b',
    casingMid: '#263244',
    frameMid: '#334155',
    frameLight: '#475569',
    tierTrim: '#78350f',
    gemDeep: '#d97706',
    gemCore: '#f59e0b',
    gemHighlight: '#fbbf24',
    gemSpecular: '#fef3c7',
    crestColor: '#fbbf24',
  },
  // Tier III: Luminescent (Cryo Sky #0ea5e9 / Highlight #67e8f9 / Deep Slate-Navy)
  3: {
    outline: '#151b26',
    casingDark: '#1e293b',
    casingMid: '#263244',
    frameMid: '#334155',
    frameLight: '#475569',
    tierTrim: '#0c4a6e',
    gemDeep: '#0284c7',
    gemCore: '#0ea5e9',
    gemHighlight: '#67e8f9',
    gemSpecular: '#e0f2fe',
    crestColor: '#67e8f9',
  },
  // Tier IV: Arcane (Amethyst / Deep Void Indigo)
  4: {
    outline: '#151b26',
    casingDark: '#1e293b',
    casingMid: '#263244',
    frameMid: '#334155',
    frameLight: '#475569',
    tierTrim: '#581c87',
    gemDeep: '#7e22ce',
    gemCore: '#a855f7',
    gemHighlight: '#f0abfc',
    gemSpecular: '#fae8ff',
    crestColor: '#f0abfc',
  },
  // Tier V: Cosmic (Starlight Gold / Pure White / Deep Astral Indigo)
  5: {
    outline: '#151b26',
    casingDark: '#1e293b',
    casingMid: '#263244',
    frameMid: '#334155',
    frameLight: '#475569',
    tierTrim: '#312e81',
    gemDeep: '#ca8a04',
    gemCore: '#facc15',
    gemHighlight: '#ffffff',
    gemSpecular: '#ffffff',
    crestColor: '#ffffff',
  },
};

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  rect(ctx, x, y, 1, 1, color);
}

function drawRomanTierCrest32(
  ctx: CanvasRenderingContext2D,
  tier: 1 | 2 | 3 | 4 | 5,
  color: string,
  shadow: string
): void {
  const drawGlyph = (oy: number, col: string) => {
    const p = (x: number, y: number, w = 1, h = 1) => rect(ctx, x, oy + y, w, h, col);
    if (tier === 1) {
      p(15, 0, 2, 1);
      p(15, 1, 2, 1);
      p(15, 2, 2, 1);
    } else if (tier === 2) {
      p(13, 0, 2, 3);
      p(17, 0, 2, 3);
    } else if (tier === 3) {
      p(12, 0, 2, 3);
      p(15, 0, 2, 3);
      p(18, 0, 2, 3);
    } else if (tier === 4) {
      p(12, 0, 2, 3);
      p(15, 0, 1, 2);
      p(19, 0, 1, 2);
      p(16, 2, 3, 1);
    } else {
      p(13, 0, 1, 2);
      p(18, 0, 1, 2);
      p(14, 2, 1, 1);
      p(17, 2, 1, 1);
      p(15, 2, 2, 1);
    }
  };
  drawGlyph(4, shadow);
  drawGlyph(3, color);
}

/**
 * Draws the sleek cylindrical Raw Gem Energy Fuel Cell directly onto a 32×32 pixel grid.
 */
function drawFuelCellRaw32(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def?: ItemDefinition
): boolean {
  if (itemId < 1200 || itemId > 1224) return false;
  const offset = itemId - 1200;
  const tier = ((Math.floor(offset / 5) + 1) as 1 | 2 | 3 | 4 | 5);
  const volume = (((offset % 5) + 1) as 1 | 2 | 3 | 4 | 5);
  const pal = FUEL_CELL_ART_PALETTES[tier];

  ctx.imageSmoothingEnabled = false;

  // 1. Sleek vertical cylindrical capsule silhouette with #151b26 crisp outer contour (x=5..26, y=1..30)
  rect(ctx, 8, 1, 16, 1, pal.outline);
  rect(ctx, 6, 2, 20, 1, pal.outline);
  rect(ctx, 5, 3, 22, 26, pal.outline);
  rect(ctx, 6, 29, 20, 1, pal.outline);
  rect(ctx, 8, 30, 16, 1, pal.outline);

  // 2. Deep Slate / Titanium Casing (~60% surface): contoured cylinder barrel + endcaps
  rect(ctx, 8, 2, 16, 1, pal.frameMid);
  rect(ctx, 6, 3, 20, 26, pal.casingDark);
  // Subtle curved cylinder shading bands (left sheen + body slate + right shadow)
  rect(ctx, 7, 3, 3, 26, pal.casingMid);
  rect(ctx, 10, 3, 12, 26, pal.casingDark);
  rect(ctx, 22, 4, 3, 24, '#182232');
  rect(ctx, 9, 2, 14, 1, pal.frameLight);
  rect(ctx, 8, 29, 16, 1, '#111827');

  // 3. Mid-tone structural frame collars & Tier identification bands (~30% surface)
  // Upper cap collar (y=6..7) & lower base collar (y=24..25)
  rect(ctx, 6, 6, 20, 2, pal.frameMid);
  rect(ctx, 7, 6, 6, 1, pal.frameLight);
  rect(ctx, 6, 7, 20, 1, pal.tierTrim);
  rect(ctx, 6, 24, 20, 2, pal.frameMid);
  rect(ctx, 7, 24, 6, 1, pal.frameLight);
  rect(ctx, 6, 24, 20, 1, pal.tierTrim);

  // Side cylindrical grip shoulders flanking the glass core window
  rect(ctx, 6, 9, 4, 14, pal.casingMid);
  rect(ctx, 7, 9, 1, 14, pal.frameMid);
  rect(ctx, 22, 9, 4, 14, pal.casingDark);
  rect(ctx, 24, 9, 1, 14, '#151b26');

  // Recessed transparent crystal containment cylinder window (x=11..20, y=9..22 -> 10×14)
  rect(ctx, 10, 8, 12, 16, pal.outline);
  rect(ctx, 11, 9, 10, 14, '#080e1a');
  // Top & bottom subtle energy emission tint in vacuum chamber
  rect(ctx, 12, 9, 8, 1, pal.tierTrim);
  rect(ctx, 12, 22, 8, 1, pal.tierTrim);

  // 4. Compact Materialized Raw Gem Energy Core (~10% crisp luminous focal core, V1..V5)
  if (volume === 1) {
    // V1: Compact hovering crystal mote
    rect(ctx, 15, 14, 2, 4, pal.gemDeep);
    rect(ctx, 15, 15, 2, 2, pal.gemCore);
    px(ctx, 15, 15, pal.gemHighlight);
  } else if (volume === 2) {
    // V2: Dual stacked faceted gem shards
    rect(ctx, 15, 11, 2, 3, pal.gemCore);
    px(ctx, 15, 12, pal.gemHighlight);
    rect(ctx, 14, 15, 4, 4, pal.gemDeep);
    rect(ctx, 15, 16, 2, 2, pal.gemCore);
    px(ctx, 15, 16, pal.gemHighlight);
  } else if (volume === 3) {
    // V3: Centered diamond-cut Raw Gem Energy crystal
    rect(ctx, 15, 11, 2, 10, pal.gemDeep);
    rect(ctx, 14, 12, 4, 8, pal.gemCore);
    rect(ctx, 13, 14, 6, 4, pal.gemCore);
    rect(ctx, 15, 13, 2, 6, pal.gemHighlight);
    px(ctx, 15, 14, pal.gemSpecular);
  } else if (volume === 4) {
    // V4: Tall multi-faceted energized gem column
    rect(ctx, 15, 10, 2, 12, pal.gemDeep);
    rect(ctx, 14, 11, 4, 10, pal.gemCore);
    rect(ctx, 13, 12, 6, 8, pal.gemCore);
    rect(ctx, 15, 12, 2, 8, pal.gemHighlight);
    rect(ctx, 14, 14, 1, 4, pal.gemHighlight);
    px(ctx, 15, 13, pal.gemSpecular);
    px(ctx, 16, 17, pal.gemSpecular);
  } else {
    // V5: Full-cylinder sovereign Raw Gem monolith with top/bottom refraction glints
    rect(ctx, 14, 9, 4, 14, pal.gemDeep);
    rect(ctx, 13, 10, 6, 12, pal.gemCore);
    rect(ctx, 12, 12, 8, 8, pal.gemCore);
    rect(ctx, 14, 11, 4, 10, pal.gemHighlight);
    rect(ctx, 15, 10, 2, 12, pal.gemSpecular);
    // Top & bottom crystal refraction glints inside capsule neck
    px(ctx, 12, 10, pal.gemHighlight);
    px(ctx, 19, 10, pal.gemHighlight);
    px(ctx, 12, 21, pal.gemHighlight);
    px(ctx, 19, 21, pal.gemHighlight);
  }

  // Crisp 1px vertical cylindrical glass specular reflection on left glass edge
  rect(ctx, 11, 10, 1, 12, 'rgba(255, 255, 255, 0.24)');
  px(ctx, 12, 10, 'rgba(255, 255, 255, 0.35)');

  // 5. Tier Roman Crest (y=3..5) & Volume Charge Bar (y=27) inside clean dark alloy bezels
  drawRomanTierCrest32(ctx, tier, pal.crestColor, pal.outline);

  rect(ctx, 10, 26, 12, 3, pal.outline);
  for (let i = 0; i < 5; i++) {
    const pxX = 11 + i * 2;
    const active = i < volume;
    rect(
      ctx,
      pxX,
      27,
      1,
      1,
      active ? (volume === 5 ? pal.gemHighlight : pal.gemCore) : '#1f2937'
    );
  }

  void def;
  return true;
}

// ============================================================================
// CRISP NATIVE PIXEL-ART RESOLUTION PIPELINE & CACHE (NO SMOOTH BLURRING)
// ============================================================================

const farmable32TextureCache = new Map<number, HTMLCanvasElement>();

export function getFarmableTexture32(
  itemId: number,
  def?: ItemDefinition
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = farmable32TextureCache.get(itemId);
  if (cached) return cached;

  if (itemId < 1200 || itemId > 1224) return null;

  const c32 = document.createElement('canvas');
  c32.width = 32;
  c32.height = 32;
  const ctx32 = c32.getContext('2d');
  if (!ctx32) return null;
  ctx32.imageSmoothingEnabled = false;

  const itemDef = def ?? (CATALOG[itemId] as ItemDefinition | undefined);
  if (!drawFuelCellRaw32(ctx32, itemId, itemDef)) return null;

  farmable32TextureCache.set(itemId, c32);
  return c32;
}

export function drawFarmableBlock32(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  def: ItemDefinition,
  targetWidth?: number,
  targetHeight?: number
): boolean {
  if (itemId < 1200 || itemId > 1224) return false;
  const w = targetWidth ?? (ctx.canvas ? ctx.canvas.width : 32);
  const h = targetHeight ?? (ctx.canvas ? ctx.canvas.height : 32);
  if (typeof document !== 'undefined') {
    const tex32 = getFarmableTexture32(itemId, def);
    if (tex32) {
      const prevSmoothing = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tex32, 0, 0, 32, 32, 0, 0, w, h);
      ctx.imageSmoothingEnabled = prevSmoothing;
      return true;
    }
  }
  ctx.imageSmoothingEnabled = false;
  return drawFuelCellRaw32(ctx, itemId, def);
}

export function drawFarmableSeed32(
  _ctx: CanvasRenderingContext2D,
  _seedId: number,
  _def: ItemDefinition,
  _targetWidth?: number,
  _targetHeight?: number
): boolean {
  // Legacy construction seeds (950..989) have been retired in favor of Fuel Cells (1200..1224).
  return false;
}

// Backward-compatible exports for existing callers
export const drawFarmableBlock48 = drawFarmableBlock32;
export const drawFarmableSeed48 = drawFarmableSeed32;

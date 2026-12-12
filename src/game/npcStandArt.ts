import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';
import { ITEM_IDS } from './catalogIds.ts';

/**
 * High-Detail Pixel-Art Renderer for the Landlord (Realm Steward) and Merchant (Fresh Greens Vendor) NPCs.
 *
 * Quality Scaling Architecture:
 * - World 3x2 Market Stands occupy 180x120 world pixels (3 x 2 tiles of 60px).
 * - Standard Alteria blocks & modular HD player sprites use 2 world px per texel (30x30 texels per 60px tile).
 * - Therefore, the 3x2 Market Stand uses an exact 90x60 logical texel grid (exact 1:1 texel density with
 *   surrounding blocks & characters — eliminating the legacy 48x32 -> 180x120 3.75x fractional mixel stretch).
 * - Each logical texel is rendered at an exact 4x integer pixel scale onto a 360x240 backing canvas
 *   (2x HiDPI supersampling over 180x120 world px) for razor-sharp rendering at every zoom/DPR level.
 * - Dialogue portraits use an exact 64x64 logical texel grid rendered at 2x integer scale (128x128px).
 */

export type MarketStandNpcKind = 'landlord' | 'greens_vendor';

export const MARKET_STAND_GRID_W = 90;
export const MARKET_STAND_GRID_H = 60;
export const MARKET_STAND_TEXEL_PX = 4;
export const MARKET_STAND_CANVAS_W = MARKET_STAND_GRID_W * MARKET_STAND_TEXEL_PX; // 360px (2x HiDPI of 180px)
export const MARKET_STAND_CANVAS_H = MARKET_STAND_GRID_H * MARKET_STAND_TEXEL_PX; // 240px (2x HiDPI of 120px)

export const NPC_PORTRAIT_GRID_SIZE = 64;
export const NPC_PORTRAIT_TEXEL_PX = 2;
export const NPC_PORTRAIT_CANVAS_SIZE = NPC_PORTRAIT_GRID_SIZE * NPC_PORTRAIT_TEXEL_PX; // 128px

const INK = THEME.ink.outline; // #151b26 crisp pixel outline matching world blocks & playerSpriteHD

// Shared Alteria character skin ramp matching playerSpriteHD.ts
const SKIN = {
  spec: '#fff3df',
  lit: '#fbd7b5',
  mid: '#f0b887',
  shade: '#d68f5c',
  deep: '#9e5d38',
  blush: '#e8968a',
} as const;

interface GridPainter {
  px: (x: number, y: number, color: string) => void;
  rect: (x: number, y: number, w: number, h: number, color: string) => void;
  bevel: (
    x: number,
    y: number,
    w: number,
    h: number,
    base: string,
    hi: string,
    sh: string,
    outline?: string
  ) => void;
  hline: (x: number, y: number, len: number, color: string) => void;
  vline: (x: number, y: number, len: number, color: string) => void;
}

function makeGridPainter(
  ctx: CanvasRenderingContext2D,
  gridW: number,
  gridH: number,
  texPx: number
): GridPainter {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(gridW, Math.round(x + w));
    const y1 = Math.min(gridH, Math.round(y + h));
    if (x1 <= x0 || y1 <= y0) return;
    ctx.fillStyle = color;
    ctx.fillRect(x0 * texPx, y0 * texPx, (x1 - x0) * texPx, (y1 - y0) * texPx);
  };

  const px = (x: number, y: number, color: string) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return;
    ctx.fillStyle = color;
    ctx.fillRect(ix * texPx, iy * texPx, texPx, texPx);
  };

  const hline = (x: number, y: number, len: number, color: string) => rect(x, y, len, 1, color);
  const vline = (x: number, y: number, len: number, color: string) => rect(x, y, 1, len, color);

  const bevel = (
    x: number,
    y: number,
    w: number,
    h: number,
    base: string,
    hi: string,
    sh: string,
    outline: string = INK
  ) => {
    rect(x, y, w, h, outline);
    if (w <= 2 || h <= 2) {
      rect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), base);
      return;
    }
    rect(x + 1, y + 1, w - 2, h - 2, base);
    hline(x + 1, y + 1, w - 2, hi);
    vline(x + 1, y + 1, h - 2, hi);
    hline(x + 1, y + h - 2, w - 2, sh);
    vline(x + w - 2, y + 1, h - 2, sh);
  };

  return { px, rect, bevel, hline, vline };
}

function drawTimberPillar(p: GridPainter, x: number, y: number, h: number, isLandlord: boolean) {
  const dark = isLandlord ? '#311c12' : '#3d2413';
  const mid = isLandlord ? '#543222' : '#6c4324';
  const hi = isLandlord ? '#7a4b34' : '#946138';
  const rim = isLandlord ? '#996448' : '#b57b4a';
  const metal = isLandlord ? '#eab308' : '#64748b';
  const metalHi = isLandlord ? '#fef08a' : '#cbd5e1';

  p.rect(x, y, 7, h, INK);
  p.rect(x + 1, y, 5, h, mid);
  p.vline(x + 1, y, h, hi);
  p.vline(x + 2, y, h, rim);
  p.vline(x + 5, y, h, dark);

  // Subtle vertical wood grain notches
  for (let gy = y + 3; gy < y + h - 3; gy += 6) {
    p.vline(x + 3, gy, 3, dark);
    p.vline(x + 4, gy + 2, 2, hi);
  }

  // Iron / brass strap bands near top & counter level
  for (const bandY of [y + 3, y + 19]) {
    if (bandY + 3 < y + h) {
      p.rect(x, bandY, 7, 3, INK);
      p.rect(x + 1, bandY + 1, 5, 1, metal);
      p.px(x + 2, bandY + 1, metalHi);
      p.px(x + 4, bandY + 1, metalHi);
    }
  }
}

function drawHangingLantern(p: GridPainter, cx: number, topY: number, isLandlord: boolean) {
  // Mounting chain & brass hook
  p.vline(cx, topY, 3, INK);
  p.px(cx, topY + 1, '#94a3b8');

  // Lantern peaked cap
  p.rect(cx - 2, topY + 2, 5, 2, INK);
  p.hline(cx - 1, topY + 2, 3, isLandlord ? '#eab308' : '#b45309');
  p.px(cx - 1, topY + 2, '#fef08a');

  // Lantern glass body
  p.rect(cx - 3, topY + 4, 7, 6, INK);
  p.rect(cx - 2, topY + 5, 5, 4, isLandlord ? '#f59e0b' : '#fb923c');
  p.rect(cx - 1, topY + 5, 3, 4, '#fde047');
  p.rect(cx - 1, topY + 6, 2, 2, '#fffbeb');
  // Subtle cage ribs
  p.vline(cx - 2, topY + 5, 4, '#92400e');
  p.vline(cx + 2, topY + 5, 4, '#92400e');

  // Bottom brass finial
  p.rect(cx - 2, topY + 10, 5, 2, INK);
  p.hline(cx - 1, topY + 10, 3, isLandlord ? '#ca8a04' : '#92400e');
  p.px(cx, topY + 12, INK);
}

function drawLandlordProprietor(p: GridPainter, cx: number, counterY: number) {
  // Stands centered at cx (e.g. 45), torso reaches cleanly down to counterY (38)
  // 1. Royal Velvet Tailcoat & Shoulders (y: 30..38)
  p.rect(cx - 11, counterY - 8, 22, 9, INK);
  p.rect(cx - 10, counterY - 7, 20, 8, '#1d4ed8');
  // Coat shading (left lit, right shaded, crisp collar)
  p.rect(cx - 10, counterY - 7, 5, 8, '#2563eb');
  p.vline(cx - 9, counterY - 7, 7, '#60a5fa');
  p.rect(cx + 6, counterY - 7, 4, 8, '#1e3a8a');
  p.rect(cx + 8, counterY - 6, 2, 7, '#172554');

  // Gold-braided Royal Epaulets
  p.rect(cx - 11, counterY - 8, 5, 3, INK);
  p.rect(cx - 10, counterY - 7, 3, 2, '#eab308');
  p.hline(cx - 10, counterY - 7, 3, '#fef08a');
  p.rect(cx + 6, counterY - 8, 5, 3, INK);
  p.rect(cx + 7, counterY - 7, 3, 2, '#eab308');
  p.hline(cx + 7, counterY - 7, 3, '#fef08a');

  // Dark Navy Coat Lapels & Cream Silk Waistcoat / Cravat
  p.rect(cx - 5, counterY - 7, 10, 8, '#0f172a');
  p.rect(cx - 4, counterY - 7, 8, 8, '#fef3c7');
  p.rect(cx - 3, counterY - 7, 6, 8, '#fffbeb');
  // Cravat folds + Ruby Stickpin Brooch
  p.vline(cx - 3, counterY - 5, 5, '#e5d5a8');
  p.vline(cx + 2, counterY - 5, 5, '#d4bf8a');
  p.rect(cx - 1, counterY - 5, 2, 2, '#dc2626');
  p.px(cx - 1, counterY - 5, '#fca5a5');
  // Gold double-breasted buttons
  p.px(cx - 6, counterY - 4, '#facc15');
  p.px(cx - 6, counterY - 2, '#facc15');
  p.px(cx + 5, counterY - 4, '#facc15');
  p.px(cx + 5, counterY - 2, '#facc15');

  // Gloved hands resting at counter edge
  p.rect(cx - 12, counterY - 2, 4, 3, INK);
  p.rect(cx - 11, counterY - 1, 2, 2, '#f8fafc');
  p.rect(cx + 8, counterY - 2, 4, 3, INK);
  p.rect(cx + 9, counterY - 1, 2, 2, '#f8fafc');

  // 2. Neck & Crisp White Wing Collar (y: 28..31)
  p.rect(cx - 4, counterY - 10, 8, 3, INK);
  p.rect(cx - 3, counterY - 9, 6, 2, SKIN.shade);
  p.rect(cx - 2, counterY - 9, 4, 1, SKIN.mid);
  p.rect(cx - 5, counterY - 9, 2, 2, '#ffffff');
  p.rect(cx + 3, counterY - 9, 2, 2, '#ffffff');

  // 3. Sculpted Aristocratic Head (y: 20..29, width 14 texels)
  p.rect(cx - 7, counterY - 18, 14, 9, INK);
  // Ears
  p.rect(cx - 8, counterY - 15, 2, 4, INK);
  p.rect(cx - 7, counterY - 14, 1, 2, SKIN.mid);
  p.rect(cx + 6, counterY - 15, 2, 4, INK);
  p.rect(cx + 6, counterY - 14, 1, 2, SKIN.shade);

  // Face skin gradient (matching playerSpriteHD multi-tone ramp)
  p.rect(cx - 6, counterY - 17, 12, 7, SKIN.mid);
  p.rect(cx - 5, counterY - 17, 7, 2, SKIN.lit);
  p.hline(cx - 4, counterY - 17, 4, SKIN.spec);
  p.vline(cx - 6, counterY - 16, 6, SKIN.lit);
  p.vline(cx + 5, counterY - 16, 6, SKIN.shade);
  p.hline(cx - 5, counterY - 11, 10, SKIN.shade);
  // Subtle under-brim shadow
  p.hline(cx - 6, counterY - 17, 12, SKIN.shade);

  // Distinguished silver-grey sideburns
  p.rect(cx - 6, counterY - 16, 2, 3, '#94a3b8');
  p.px(cx - 6, counterY - 16, '#cbd5e1');
  p.rect(cx + 4, counterY - 16, 2, 3, '#64748b');
  p.px(cx + 4, counterY - 16, '#94a3b8');

  // Expressive left eye with catchlight
  p.rect(cx - 4, counterY - 15, 2, 2, '#0f172a');
  p.px(cx - 4, counterY - 15, '#ffffff');
  p.hline(cx - 4, counterY - 16, 3, '#475569'); // eyebrow

  // Right eye with gleaming Golden Monocle & chain
  p.rect(cx + 1, counterY - 16, 4, 4, '#eab308');
  p.rect(cx + 1, counterY - 16, 3, 1, '#fef08a');
  p.rect(cx + 2, counterY - 15, 2, 2, '#38bdf8');
  p.px(cx + 2, counterY - 15, '#e0f2fe'); // lens glint
  p.px(cx + 3, counterY - 14, '#0f172a'); // pupil behind monocle
  // Delicate gold monocle chain trailing down to coat
  p.px(cx + 5, counterY - 13, '#facc15');
  p.px(cx + 5, counterY - 11, '#eab308');
  p.px(cx + 4, counterY - 9, '#facc15');

  // Warm rosy cheeks & groomed aristocratic mustache
  p.px(cx - 5, counterY - 13, SKIN.blush);
  p.rect(cx - 3, counterY - 12, 6, 2, '#64748b');
  p.hline(cx - 2, counterY - 12, 4, '#cbd5e1');
  p.px(cx - 4, counterY - 12, '#94a3b8');
  p.px(cx + 3, counterY - 12, '#475569');

  // 4. Tall Regal Velvet Top Hat (y: 12..21 — peeks right beneath overhead awning trim)
  // Brim
  p.rect(cx - 10, counterY - 20, 20, 3, INK);
  p.rect(cx - 9, counterY - 19, 18, 1, '#334155');
  p.hline(cx - 8, counterY - 19, 10, '#64748b');
  // Crown body
  p.rect(cx - 7, counterY - 26, 14, 7, INK);
  p.rect(cx - 6, counterY - 25, 12, 6, '#1e293b');
  p.rect(cx - 5, counterY - 25, 4, 5, '#334155');
  p.vline(cx - 4, counterY - 24, 4, '#64748b'); // silk sheen
  p.rect(cx + 3, counterY - 25, 3, 5, '#0f172a');
  // Gold silk hatband with buckle
  p.rect(cx - 6, counterY - 21, 12, 2, '#ca8a04');
  p.hline(cx - 6, counterY - 21, 12, '#facc15');
  p.rect(cx - 1, counterY - 21, 3, 2, '#fef08a');
  p.px(cx, counterY - 21, '#92400e');
}

function drawMerchantProprietor(p: GridPainter, cx: number, counterY: number) {
  // Friendly Fresh Greens Botanist & Farmer Merchant centered at cx (45)
  // 1. Forest-Green Tunic & Crisp Cream Gardener's Apron (y: 30..38)
  p.rect(cx - 11, counterY - 8, 22, 9, INK);
  p.rect(cx - 10, counterY - 7, 20, 8, '#15803d');
  // Tunic sleeve lighting
  p.rect(cx - 10, counterY - 7, 4, 8, '#16a34a');
  p.vline(cx - 9, counterY - 7, 7, '#4ade80');
  p.rect(cx + 6, counterY - 7, 4, 8, '#166534');
  p.rect(cx + 8, counterY - 6, 2, 7, '#14532d');

  // Warm rolled shirt cuffs & hands near counter
  p.rect(cx - 12, counterY - 2, 4, 3, INK);
  p.rect(cx - 11, counterY - 1, 2, 2, SKIN.mid);
  p.rect(cx + 8, counterY - 2, 4, 3, INK);
  p.rect(cx + 9, counterY - 1, 2, 2, SKIN.mid);

  // Cream Linen Apron & Shoulder Straps
  p.rect(cx - 5, counterY - 7, 10, 8, '#dcfce7');
  p.rect(cx - 4, counterY - 6, 8, 7, '#f0fdf4');
  p.vline(cx - 5, counterY - 7, 8, '#86efac');
  p.vline(cx + 4, counterY - 7, 8, '#bbf7d0');
  // Brown leather apron straps + brass buckles
  p.vline(cx - 5, counterY - 7, 3, '#78350f');
  p.vline(cx + 4, counterY - 7, 3, '#78350f');
  p.px(cx - 5, counterY - 5, '#facc15');
  p.px(cx + 4, counterY - 5, '#facc15');
  // Apron front pocket with tucked seed packet & leaf
  p.rect(cx - 3, counterY - 3, 6, 3, '#bbf7d0');
  p.hline(cx - 3, counterY - 3, 6, '#16a34a');
  p.rect(cx - 1, counterY - 4, 2, 2, '#f59e0b');
  p.px(cx + 1, counterY - 4, '#22c55e');

  // 2. Neck & Kerchief Scarf (y: 28..31)
  p.rect(cx - 4, counterY - 10, 8, 3, INK);
  p.rect(cx - 3, counterY - 9, 6, 2, '#dc2626');
  p.hline(cx - 3, counterY - 9, 5, '#f87171');
  p.px(cx, counterY - 8, '#991b1b');

  // 3. Cheerful Sculpted Head (y: 20..29)
  p.rect(cx - 7, counterY - 18, 14, 9, INK);
  p.rect(cx - 8, counterY - 15, 2, 4, INK);
  p.rect(cx - 7, counterY - 14, 1, 2, SKIN.mid);
  p.rect(cx + 6, counterY - 15, 2, 4, INK);
  p.rect(cx + 6, counterY - 14, 1, 2, SKIN.shade);

  // Face skin gradient
  p.rect(cx - 6, counterY - 17, 12, 7, SKIN.mid);
  p.rect(cx - 5, counterY - 17, 7, 2, SKIN.lit);
  p.hline(cx - 4, counterY - 17, 4, SKIN.spec);
  p.vline(cx - 6, counterY - 16, 6, SKIN.lit);
  p.vline(cx + 5, counterY - 16, 6, SKIN.shade);
  p.hline(cx - 5, counterY - 11, 10, SKIN.shade);
  p.hline(cx - 6, counterY - 17, 12, SKIN.shade); // hat brim shadow

  // Warm chestnut hair framing temples
  p.rect(cx - 6, counterY - 16, 2, 4, '#7c3f1c');
  p.px(cx - 6, counterY - 16, '#a35629');
  p.rect(cx + 4, counterY - 16, 2, 4, '#5c2c12');
  p.px(cx + 4, counterY - 16, '#7c3f1c');

  // Expressive eyes with bright white catchlights
  p.rect(cx - 4, counterY - 15, 2, 2, '#0f172a');
  p.px(cx - 4, counterY - 15, '#ffffff');
  p.rect(cx + 2, counterY - 15, 2, 2, '#0f172a');
  p.px(cx + 2, counterY - 15, '#ffffff');

  // Warm rosy cheeks & cheerful smile
  p.px(cx - 5, counterY - 13, SKIN.blush);
  p.px(cx + 4, counterY - 13, SKIN.blush);
  p.hline(cx - 2, counterY - 12, 4, '#9a3412');
  p.px(cx - 2, counterY - 13, '#b45309');
  p.px(cx + 1, counterY - 13, '#b45309');

  // 4. Hand-Woven Straw Sunhat with Emerald Satin Band & Sprout Sprig (y: 13..21)
  // Wide curved straw brim
  p.rect(cx - 12, counterY - 20, 24, 3, INK);
  p.rect(cx - 11, counterY - 19, 22, 1, '#facc15');
  p.hline(cx - 10, counterY - 19, 12, '#fef08a');
  p.hline(cx + 4, counterY - 19, 7, '#ca8a04');
  // Woven dome crown
  p.rect(cx - 8, counterY - 25, 16, 6, INK);
  p.rect(cx - 7, counterY - 24, 14, 5, '#eab308');
  p.rect(cx - 6, counterY - 24, 8, 2, '#fde047');
  p.hline(cx - 5, counterY - 24, 5, '#fef9c3');
  p.rect(cx + 3, counterY - 24, 4, 4, '#ca8a04');
  // Subtle straw weave texture
  for (let sx = cx - 6; sx <= cx + 5; sx += 3) {
    p.px(sx, counterY - 23, '#a16207');
  }
  // Emerald ribbon band + fresh sprout tucked on left side
  p.rect(cx - 7, counterY - 21, 14, 2, '#16a34a');
  p.hline(cx - 7, counterY - 21, 10, '#4ade80');
  p.rect(cx - 9, counterY - 23, 3, 2, '#22c55e');
  p.px(cx - 9, counterY - 23, '#86efac');
  p.px(cx - 7, counterY - 22, '#facc15');
}

function drawLandlordProps(p: GridPainter, counterY: number) {
  // Backboard interior decor (above counter, left & right of Landlord)
  // Left wall: Framed Royal Realm Map & Hanging Brass Keys
  p.bevel(12, 20, 12, 11, '#fef3c7', '#fffbeb', '#d6c198', INK);
  p.rect(14, 22, 8, 7, '#dbeafe');
  p.rect(15, 24, 4, 3, '#4ade80');
  p.rect(18, 23, 3, 2, '#22c55e');
  p.px(17, 25, '#ef4444'); // realm pin
  // Brass key rack beneath map
  p.rect(14, 32, 8, 2, INK);
  p.hline(15, 32, 6, '#78350f');
  p.vline(16, 33, 3, '#facc15');
  p.vline(19, 33, 3, '#f59e0b');

  // Right wall: Ledger Bookshelf with Rolled Deeds
  p.rect(65, 20, 14, 11, INK);
  p.rect(66, 21, 12, 9, '#2b1911');
  p.hline(66, 25, 12, '#6b4226');
  // Bound books on upper shelf
  p.rect(67, 21, 2, 4, '#dc2626');
  p.rect(69, 21, 2, 4, '#2563eb');
  p.rect(71, 21, 2, 4, '#059669');
  p.rect(74, 22, 3, 3, '#d97706');
  // Rolled parchment scrolls on lower shelf
  p.rect(67, 27, 4, 2, '#fef3c7');
  p.px(69, 27, '#ef4444');
  p.rect(72, 27, 5, 2, '#fde68a');
  p.px(74, 27, '#38bdf8');

  // Countertop Props (resting flush on counterY = 38)
  // 1. Left: Stacked Realm Deeds & Crimson Wax Seals (x: 8..22)
  p.rect(8, counterY - 6, 15, 7, INK);
  p.rect(9, counterY - 5, 13, 5, '#fef3c7');
  p.hline(9, counterY - 5, 13, '#fffbeb');
  p.hline(9, counterY - 3, 13, '#e7d5a8');
  p.hline(9, counterY - 1, 13, '#cbb582');
  // Crimson wax seal & gold ribbon
  p.rect(13, counterY - 4, 3, 3, '#dc2626');
  p.px(13, counterY - 4, '#fca5a5');
  p.hline(17, counterY - 4, 4, '#94a3b8');

  // 2. Center-left: Golden WorldCore Astrolabe Globe on Brass Stand (x: 25..34)
  p.rect(26, counterY - 9, 9, 10, INK);
  // Brass ring & glowing cyan crystal globe
  p.rect(27, counterY - 8, 7, 6, '#eab308');
  p.hline(28, counterY - 8, 5, '#fef08a');
  p.rect(28, counterY - 7, 5, 4, '#0284c7');
  p.rect(29, counterY - 6, 3, 2, '#38bdf8');
  p.px(29, counterY - 6, '#e0f2fe');
  // Pedestal base
  p.rect(28, counterY - 2, 5, 2, '#ca8a04');
  p.hline(27, counterY - 1, 7, '#facc15');

  // 3. Right: Open Royal Steward's Ledger Book, Inkwell & White Feather Quill (x: 60..79)
  p.rect(60, counterY - 5, 16, 6, INK);
  p.rect(61, counterY - 4, 14, 4, '#7c2d12');
  p.rect(62, counterY - 4, 5, 3, '#fffbeb');
  p.rect(69, counterY - 4, 5, 3, '#fef3c7');
  p.hline(63, counterY - 3, 3, '#94a3b8');
  p.hline(70, counterY - 3, 3, '#94a3b8');
  // Brass inkwell & white feather quill
  p.rect(77, counterY - 4, 4, 5, INK);
  p.rect(78, counterY - 3, 2, 3, '#1e293b');
  p.px(78, counterY - 3, '#38bdf8');
  p.px(79, counterY - 5, '#f8fafc');
  p.px(80, counterY - 6, '#ffffff');
  p.px(80, counterY - 7, '#e2e8f0');
}

function drawMerchantProps(p: GridPainter, counterY: number) {
  // Backboard interior decor
  // Left wall: Hanging Dried Herb & Garlic Bundles
  p.hline(11, 20, 14, '#5c381c');
  for (const hx of [13, 18, 22]) {
    p.vline(hx, 21, 2, '#a16207');
    p.rect(hx - 1, 23, 3, 4, hx === 18 ? '#fef3c7' : '#15803d');
    p.px(hx - 1, 23, hx === 18 ? '#ffffff' : '#4ade80');
    p.px(hx, 27, hx === 18 ? '#d6d3d1' : '#14532d');
  }
  // Right wall: Rustic Timber Shelf with Terracotta Seed Jars & Watering Can
  p.rect(64, 27, 15, 2, INK);
  p.hline(65, 27, 13, '#9a6539');
  // Terracotta jars
  p.bevel(66, 22, 4, 5, '#c8683c', '#e6976c', '#8f4122', INK);
  p.bevel(71, 23, 4, 4, '#0d9488', '#5eead4', '#115e59', INK);
  p.px(72, 22, '#facc15');
  // Small green watering can
  p.rect(75, 23, 4, 4, '#22c55e');
  p.px(75, 23, '#86efac');

  // Countertop Overflowing Produce Crates (y: 31..39)
  // Crate 1 (Left, x: 7..25): Crisp Ruby Radishes & Sunroot Carrots
  p.bevel(7, counterY - 5, 19, 6, '#854d27', '#b57440', '#542f16', INK);
  p.hline(8, counterY - 2, 17, '#542f16'); // crate slat seam
  // Radishes
  p.rect(9, counterY - 7, 4, 3, '#e11d48');
  p.px(10, counterY - 7, '#fda4af');
  p.rect(10, counterY - 9, 2, 2, '#22c55e');
  p.px(10, counterY - 9, '#86efac');
  p.rect(14, counterY - 6, 3, 2, '#be123c');
  p.px(15, counterY - 8, '#4ade80');
  // Sunroot Carrots
  p.rect(18, counterY - 7, 6, 3, '#f97316');
  p.hline(19, counterY - 7, 4, '#fdba74');
  p.rect(20, counterY - 9, 3, 2, '#16a34a');
  p.px(21, counterY - 9, '#86efac');

  // Crate 2 (Center-Left, x: 27..35): Verdant Cabbages
  p.bevel(27, counterY - 4, 9, 5, '#784828', '#a36438', '#4d2b15', INK);
  p.rect(28, counterY - 6, 7, 3, '#16a34a');
  p.rect(29, counterY - 7, 5, 2, '#4ade80');
  p.hline(30, counterY - 7, 3, '#bbf7d0');

  // Crate 3 (Center-Right, x: 55..63): Glossy Ruby Tomatoes
  p.bevel(55, counterY - 4, 9, 5, '#784828', '#a36438', '#4d2b15', INK);
  p.rect(56, counterY - 6, 3, 3, '#dc2626');
  p.px(56, counterY - 6, '#fca5a5');
  p.px(57, counterY - 7, '#22c55e');
  p.rect(60, counterY - 6, 3, 3, '#ef4444');
  p.px(60, counterY - 6, '#fecaca');
  p.px(61, counterY - 7, '#22c55e');

  // Crate 4 (Right, x: 65..82): Golden Sweetcorn & Starlight Melons
  p.bevel(65, counterY - 5, 18, 6, '#854d27', '#b57440', '#542f16', INK);
  p.hline(66, counterY - 2, 16, '#542f16');
  // Sweetcorn ears
  p.rect(67, counterY - 8, 5, 4, '#eab308');
  p.rect(68, counterY - 8, 2, 3, '#fef08a');
  p.vline(67, counterY - 6, 2, '#22c55e');
  p.vline(71, counterY - 6, 2, '#16a34a');
  // Starlight Melons (emerald-teal striped)
  p.rect(74, counterY - 8, 7, 4, '#0f766e');
  p.rect(75, counterY - 8, 5, 3, '#14b8a6');
  p.vline(76, counterY - 8, 3, '#5eead4');
  p.vline(79, counterY - 8, 3, '#0d9488');
  p.px(77, counterY - 9, '#4ade80');
}

/**
 * Draws the full 90x60 logical texel market stand directly onto `ctx` at `texPx` integer scaling.
 */
export function drawMarketStandOnGrid(
  ctx: CanvasRenderingContext2D,
  kind: MarketStandNpcKind,
  texPx: number = MARKET_STAND_TEXEL_PX
): void {
  const p = makeGridPainter(ctx, MARKET_STAND_GRID_W, MARKET_STAND_GRID_H, texPx);
  const isLandlord = kind === 'landlord';

  // 1. Timber Support Pillars (left x=1..7, right x=82..88, grounded flush to floor y=60)
  drawTimberPillar(p, 1, 14, 46, isLandlord);
  drawTimberPillar(p, 82, 14, 46, isLandlord);

  // Decorative diagonal timber knee-braces supporting eaves
  for (let i = 0; i < 4; i++) {
    p.rect(8 + i, 18 - i, 2, 2, INK);
    p.px(8 + i, 18 - i, isLandlord ? '#7a4b34' : '#946138');
    p.rect(80 - i, 18 - i, 2, 2, INK);
    p.px(81 - i, 18 - i, isLandlord ? '#7a4b34' : '#946138');
  }

  // 2. Recessed Stall Interior Backboard (x=8..81, y=15..38)
  p.rect(8, 15, 74, 24, isLandlord ? '#11192a' : '#1b1410');
  // Subtle interior vertical wall wainscoting planks
  for (let wx = 10; wx < 82; wx += 6) {
    p.vline(wx, 16, 22, isLandlord ? '#19243b' : '#291e16');
    p.vline(wx + 1, 16, 22, isLandlord ? '#1e2c47' : '#33251b');
  }
  // Upper awning cast shadow across interior wall
  p.rect(8, 15, 74, 4, 'rgba(6, 10, 18, 0.55)');
  // Warm interior ambient glow pools beneath lanterns
  p.rect(10, 21, 11, 11, isLandlord ? 'rgba(250, 204, 21, 0.08)' : 'rgba(251, 146, 60, 0.09)');
  p.rect(69, 21, 11, 11, isLandlord ? 'rgba(250, 204, 21, 0.08)' : 'rgba(251, 146, 60, 0.09)');

  // 3. NPC Proprietor & Interior/Countertop Props
  if (isLandlord) {
    drawLandlordProps(p, 38);
    drawLandlordProprietor(p, 45, 38);
  } else {
    drawMerchantProps(p, 38);
    drawMerchantProprietor(p, 45, 38);
  }

  // 4. Sloped Striped Awning Canopy (full 90-texel width, y=0..16)
  p.rect(0, 0, 90, 15, INK);
  // Roof ridge crest highlight beam
  p.hline(1, 1, 88, isLandlord ? '#fef08a' : '#86efac');
  p.hline(1, 2, 88, isLandlord ? '#eab308' : '#22c55e');

  // 12 crisp shaded fabric awning stripes (each 7-8 texels wide)
  const stripeW = 7;
  let stripeIdx = 0;
  for (let gx = 2; gx < 88; gx += stripeW) {
    const w = Math.min(stripeW, 88 - gx);
    const even = stripeIdx % 2 === 0;
    const crown = isLandlord
      ? even
        ? '#3b82f6'
        : '#fef9c3'
      : even
        ? '#22c55e'
        : '#fef9c3';
    const mid = isLandlord
      ? even
        ? '#1d4ed8'
        : '#fde047'
      : even
        ? '#16a34a'
        : '#fde68a';
    const shade = isLandlord
      ? even
        ? '#1e3a8a'
        : '#eab308'
      : even
        ? '#15803d'
        : '#f59e0b';
    const deep = isLandlord
      ? even
        ? '#172554'
        : '#ca8a04'
      : even
        ? '#14532d'
        : '#d97706';

    // Sloped cylindrical shading top-to-bottom
    p.rect(gx, 3, w, 3, crown);
    p.rect(gx, 6, w, 4, mid);
    p.rect(gx, 10, w, 3, shade);
    p.rect(gx, 13, w, 1, deep);
    // Subtle vertical pleat crease along right edge of each stripe
    if (w >= 4) {
      p.vline(gx + w - 1, 3, 11, deep);
      p.vline(gx, 3, 9, crown);
    }

    // Rounded scalloped valance skirt along bottom edge (y=14..17)
    p.rect(gx, 14, w, 3, INK);
    p.rect(gx + 1, 14, Math.max(1, w - 2), 2, even ? mid : shade);
    p.hline(gx + 1, 15, Math.max(1, w - 2), isLandlord ? '#facc15' : '#4ade80');
    stripeIdx += 1;
  }

  // 5. Overhead Ornate Signboard Plaque centered on canopy (x=25..64, y=3..12)
  p.bevel(
    25,
    3,
    40,
    9,
    isLandlord ? '#0f172a' : '#052e16',
    isLandlord ? '#facc15' : '#4ade80',
    isLandlord ? '#a16207' : '#14532d',
    INK
  );
  // Inner gilded frame border + corner studs
  p.rect(27, 5, 36, 5, isLandlord ? '#1e293b' : '#064e3b');
  p.px(27, 5, '#fef08a');
  p.px(62, 5, '#fef08a');
  p.px(27, 9, '#facc15');
  p.px(62, 9, '#facc15');
  if (isLandlord) {
    // Centered Royal Crown emblem + flanking gilded bars
    p.hline(30, 7, 8, '#facc15');
    p.hline(52, 7, 8, '#facc15');
    // Miniature pixel crown (x=41..48, y=5..9)
    p.rect(41, 8, 8, 1, '#eab308');
    p.rect(41, 6, 2, 2, '#fef08a');
    p.rect(44, 5, 2, 3, '#fef08a');
    p.rect(47, 6, 2, 2, '#fef08a');
    p.px(44, 7, '#38bdf8');
    p.px(45, 7, '#38bdf8');
  } else {
    // Centered Verdant Leaf Sprout emblem + flanking cream-gold bars
    p.hline(30, 7, 8, '#bbf7d0');
    p.hline(52, 7, 8, '#bbf7d0');
    // Miniature pixel sprout/leaf emblem (x=41..48, y=5..9)
    p.vline(44, 6, 3, '#4ade80');
    p.rect(41, 6, 3, 2, '#22c55e');
    p.px(42, 6, '#86efac');
    p.rect(45, 5, 3, 2, '#22c55e');
    p.px(46, 5, '#86efac');
    p.px(44, 8, '#facc15');
  }

  // 6. Hanging Brass Lanterns on Left & Right Eaves
  drawHangingLantern(p, 15, 16, isLandlord);
  drawHangingLantern(p, 74, 16, isLandlord);

  // 7. Full-Width Countertop & Grounded Timber Stall Base (y=38..59, flush to bottom y=60)
  p.rect(0, 38, 90, 22, INK);

  // Overhanging Beveled Counter Slab (y=39..42)
  if (isLandlord) {
    // Polished brass-trimmed royal marble/gold counter slab
    p.rect(1, 39, 88, 3, '#ca8a04');
    p.hline(1, 39, 88, '#fef08a');
    p.hline(1, 40, 88, '#eab308');
    p.hline(1, 41, 88, '#92400e');
  } else {
    // Warm honey-oak butcher block slab
    p.rect(1, 39, 88, 3, '#b47634');
    p.hline(1, 39, 88, '#e6b473');
    p.hline(1, 40, 88, '#c68944');
    p.hline(1, 41, 88, '#78461c');
  }
  // Crisp cast shadow beneath counter lip
  p.hline(1, 42, 88, INK);
  p.hline(1, 43, 88, isLandlord ? '#26150d' : '#301c0f');

  // Main Front Wainscot Body (y=44..56)
  const plankBase = isLandlord ? '#4a2b1d' : '#633c20';
  const plankHi = isLandlord ? '#69402c' : '#85532f';
  const plankSh = isLandlord ? '#2f1a11' : '#402512';
  p.rect(1, 44, 88, 13, plankBase);

  // Vertical tongue-and-groove timber planks across counter face
  for (let px0 = 5; px0 < 87; px0 += 6) {
    p.vline(px0, 44, 13, plankSh);
    p.vline(px0 + 1, 44, 13, plankHi);
  }

  // Side recessed decorative panels (left & right wings)
  p.bevel(4, 45, 22, 10, plankBase, plankHi, plankSh, plankSh);
  p.bevel(64, 45, 22, 10, plankBase, plankHi, plankSh, plankSh);
  // Subtle wood grain inside wing panels
  p.hline(7, 48, 8, plankHi);
  p.hline(14, 52, 9, plankSh);
  p.hline(67, 48, 9, plankHi);
  p.hline(73, 52, 8, plankSh);

  // Center Front Crest Plaque / Banner (x=30..59, y=44..56)
  if (isLandlord) {
    // Royal Navy & Gold Realm Crest Medallion
    p.bevel(30, 44, 30, 12, '#1e3a8a', '#facc15', '#a16207', INK);
    p.rect(32, 46, 26, 8, '#0f172a');
    p.rect(33, 47, 24, 6, '#172554');
    // Centered WorldCore emblem inside crest
    p.rect(42, 47, 6, 6, '#eab308');
    p.hline(43, 47, 4, '#fef08a');
    p.rect(43, 48, 4, 4, '#0284c7');
    p.rect(44, 49, 2, 2, '#7dd3fc');
    p.px(44, 49, '#ffffff');
    // Flanking gold laurels
    p.hline(35, 49, 5, '#facc15');
    p.hline(36, 51, 4, '#ca8a04');
    p.hline(50, 49, 5, '#facc15');
    p.hline(50, 51, 4, '#ca8a04');
  } else {
    // Ornate Emerald Market Banner (houses live DigiBits coin icon centered at 45, 50)
    p.bevel(30, 44, 30, 12, '#065f46', '#4ade80', '#022c22', INK);
    p.rect(32, 46, 26, 8, '#022c22');
    p.rect(33, 47, 24, 6, '#064e3b');
    // Corner gold rivets + subtle market lines flanking the centered coin space
    p.px(32, 46, '#facc15');
    p.px(57, 46, '#facc15');
    p.px(32, 53, '#facc15');
    p.px(57, 53, '#facc15');
    p.hline(34, 49, 6, '#34d399');
    p.hline(35, 51, 5, '#10b981');
    p.hline(50, 49, 6, '#34d399');
    p.hline(50, 51, 5, '#10b981');
  }

  // Heavy Grounded Plinth Baseboard (y=57..59)
  p.rect(1, 57, 88, 2, isLandlord ? '#26150d' : '#2e1a0e');
  p.hline(1, 57, 88, isLandlord ? '#543222' : '#5c381c');
  // Brass / iron floor corner shoes
  p.rect(1, 56, 6, 3, isLandlord ? '#ca8a04' : '#475569');
  p.hline(1, 56, 6, isLandlord ? '#fef08a' : '#94a3b8');
  p.rect(83, 56, 6, 3, isLandlord ? '#ca8a04' : '#475569');
  p.hline(83, 56, 6, isLandlord ? '#fef08a' : '#94a3b8');
}

const hiDefMarketStandCache = new Map<MarketStandNpcKind, HTMLCanvasElement>();

/**
 * Returns a cached 360x240 (2x HiDPI over 180x120 world px) pixel-art market stand canvas
 * rendered from a crisp 90x60 logical texel grid at exact 4x integer scale.
 */
export function getUpgradedMarketStandSprite(kind: MarketStandNpcKind): HTMLCanvasElement {
  const cached = hiDefMarketStandCache.get(kind);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = MARKET_STAND_CANVAS_W;
  canvas.height = MARKET_STAND_CANVAS_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawMarketStandOnGrid(ctx, kind, MARKET_STAND_TEXEL_PX);
  hiDefMarketStandCache.set(kind, canvas);
  return canvas;
}

/**
 * Draws the upgraded 30x30 pixel-art catalog icon for ITEM_IDS.LANDLORD_NPC (154)
 * and ITEM_IDS.GREENS_VENDOR_NPC (156) used in Inventory, Hotbar, and Admin pickers.
 */
export function drawNpcCatalogIcon30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  out: string = INK
): boolean {
  if (itemId !== ITEM_IDS.LANDLORD_NPC && itemId !== ITEM_IDS.GREENS_VENDOR_NPC) {
    return false;
  }
  const p = makeGridPainter(ctx, 30, 30, 1);

  if (itemId === ITEM_IDS.LANDLORD_NPC) {
    // Rich royal navy medallion frame with golden trim
    p.bevel(0, 0, 30, 30, '#172554', '#facc15', '#a16207', out);
    p.rect(2, 2, 26, 26, '#0f172a');
    p.rect(3, 3, 24, 24, '#1e3a8a');
    // Subtle velvet vignette top
    p.hline(3, 3, 24, '#2563eb');
    p.hline(3, 26, 24, '#172554');

    // Coat & shoulders grounded to bottom of frame (y: 21..28)
    p.rect(4, 21, 22, 8, out);
    p.rect(5, 22, 20, 6, '#1d4ed8');
    p.rect(5, 22, 5, 6, '#3b82f6');
    p.rect(20, 22, 5, 6, '#172554');
    // Gold epaulets
    p.rect(4, 21, 5, 2, '#facc15');
    p.hline(4, 21, 4, '#fef08a');
    p.rect(21, 21, 5, 2, '#facc15');
    p.hline(21, 21, 4, '#fef08a');
    // Cream silk cravat + ruby pin
    p.rect(11, 22, 8, 6, '#0f172a');
    p.rect(12, 22, 6, 6, '#fef3c7');
    p.rect(13, 22, 4, 6, '#fffbeb');
    p.rect(14, 24, 2, 2, '#dc2626');
    p.px(14, 24, '#fca5a5');

    // Sculpted face (y: 11..21)
    p.rect(8, 11, 14, 10, out);
    p.rect(9, 12, 12, 8, SKIN.mid);
    p.rect(10, 12, 7, 2, SKIN.lit);
    p.vline(9, 13, 6, SKIN.lit);
    p.vline(20, 13, 6, SKIN.shade);
    p.hline(10, 19, 10, SKIN.shade);
    // Silver sideburns
    p.rect(9, 13, 2, 3, '#94a3b8');
    p.rect(19, 13, 2, 3, '#64748b');
    // Left eye with crisp catchlight
    p.rect(11, 14, 2, 2, '#0f172a');
    p.px(11, 14, '#ffffff');
    // Golden monocle + sky-blue glass lens + gold chain
    p.rect(16, 13, 4, 4, '#eab308');
    p.hline(16, 13, 3, '#fef08a');
    p.rect(17, 14, 2, 2, '#38bdf8');
    p.px(17, 14, '#e0f2fe');
    p.px(18, 15, '#0f172a');
    p.px(20, 17, '#facc15');
    p.px(20, 19, '#eab308');
    // Tailored silver mustache
    p.rect(12, 17, 6, 2, '#64748b');
    p.hline(13, 17, 4, '#cbd5e1');

    // Regal velvet top hat (y: 2..12)
    p.rect(5, 9, 20, 3, out);
    p.hline(6, 10, 18, '#334155');
    p.hline(7, 10, 10, '#64748b');
    p.rect(8, 2, 14, 8, out);
    p.rect(9, 3, 12, 6, '#1e293b');
    p.rect(10, 3, 4, 5, '#475569');
    p.rect(9, 8, 12, 1, '#facc15');
    p.rect(14, 8, 2, 1, '#fef08a');
    return true;
  }

  // Fresh Greens Vendor / Merchant NPC (156)
  p.bevel(0, 0, 30, 30, '#064e3b', '#4ade80', '#14532d', out);
  p.rect(2, 2, 26, 26, '#052e16');
  p.rect(3, 3, 24, 24, '#065f46');
  p.hline(3, 3, 24, '#10b981');

  // Tunic & cream gardener apron (y: 20..28)
  p.rect(4, 20, 22, 9, out);
  p.rect(5, 21, 20, 7, '#15803d');
  p.rect(5, 21, 5, 7, '#22c55e');
  p.rect(20, 21, 5, 7, '#14532d');
  p.rect(10, 21, 10, 7, '#dcfce7');
  p.rect(11, 22, 8, 6, '#f0fdf4');
  p.vline(10, 21, 3, '#78350f');
  p.vline(19, 21, 3, '#78350f');
  p.px(10, 23, '#facc15');
  p.px(19, 23, '#facc15');
  // Red farmer kerchief
  p.rect(12, 20, 6, 2, '#dc2626');
  p.hline(12, 20, 5, '#f87171');

  // Friendly sculpted face (y: 11..20)
  p.rect(8, 10, 14, 10, out);
  p.rect(9, 11, 12, 8, SKIN.mid);
  p.rect(10, 11, 7, 2, SKIN.lit);
  p.vline(9, 12, 6, SKIN.lit);
  p.vline(20, 12, 6, SKIN.shade);
  p.hline(10, 18, 10, SKIN.shade);
  // Warm chestnut hair bangs
  p.rect(9, 12, 2, 3, '#7c3f1c');
  p.rect(19, 12, 2, 3, '#5c2c12');
  // Expressive eyes with catchlights
  p.rect(11, 13, 2, 2, '#0f172a');
  p.px(11, 13, '#ffffff');
  p.rect(17, 13, 2, 2, '#0f172a');
  p.px(17, 13, '#ffffff');
  // Rosy cheeks + cheerful smile
  p.px(10, 16, SKIN.blush);
  p.px(19, 16, SKIN.blush);
  p.hline(13, 17, 4, '#9a3412');

  // Woven straw sunhat with emerald ribbon & sprout sprig (y: 3..11)
  p.rect(3, 8, 24, 3, out);
  p.hline(4, 9, 22, '#facc15');
  p.hline(5, 9, 12, '#fef08a');
  p.rect(7, 3, 16, 6, out);
  p.rect(8, 4, 14, 4, '#eab308');
  p.rect(9, 4, 8, 2, '#fde047');
  p.rect(8, 7, 14, 2, '#16a34a');
  p.hline(8, 7, 10, '#4ade80');
  // Sprout sprig
  p.rect(6, 5, 3, 2, '#22c55e');
  p.px(6, 5, '#86efac');
  return true;
}

/**
 * Draws a rich 64x64 logical pixel-art bust portrait onto `ctx` at 2x integer scale (128x128px)
 * for NPC dialogue headers (Realm Steward / Fresh Greens Trader).
 */
export function drawNpcPortrait64(
  ctx: CanvasRenderingContext2D,
  kind: MarketStandNpcKind,
  texPx: number = NPC_PORTRAIT_TEXEL_PX
): void {
  const p = makeGridPainter(ctx, NPC_PORTRAIT_GRID_SIZE, NPC_PORTRAIT_GRID_SIZE, texPx);
  const isLandlord = kind === 'landlord';

  // Rich framed portrait backdrop matching Alteria's Cosmic Aether / Nexus aesthetic
  p.bevel(
    0,
    0,
    64,
    64,
    isLandlord ? '#172554' : '#052e16',
    isLandlord ? '#facc15' : '#4ade80',
    isLandlord ? '#92400e' : '#14532d',
    INK
  );
  p.rect(3, 3, 58, 58, isLandlord ? '#0b152b' : '#072219');

  // Subtle architectural striped awning hint at top of portrait background
  for (let x = 4; x < 60; x += 7) {
    const even = Math.floor((x - 4) / 7) % 2 === 0;
    const w = Math.min(7, 60 - x);
    p.rect(
      x,
      4,
      w,
      8,
      isLandlord
        ? even
          ? '#1e3a8a'
          : '#334155'
        : even
          ? '#065f46'
          : '#14532d'
    );
  }
  // Soft radial backlit glow behind character silhouette
  p.rect(10, 14, 44, 42, isLandlord ? '#132345' : '#0b3324');
  p.rect(16, 18, 32, 34, isLandlord ? '#1b315e' : '#0f4430');

  if (isLandlord) {
    // 1. Royal Sapphire Tailcoat & Shoulders (y: 44..61)
    p.rect(8, 44, 48, 17, INK);
    p.rect(10, 46, 44, 15, '#1d4ed8');
    p.rect(10, 46, 11, 15, '#2563eb');
    p.vline(11, 46, 15, '#60a5fa');
    p.rect(44, 46, 10, 15, '#1e3a8a');
    p.rect(48, 47, 6, 14, '#172554');

    // Gold-braided Epaulets with fringe
    p.bevel(7, 43, 12, 6, '#eab308', '#fef08a', '#a16207', INK);
    p.bevel(45, 43, 12, 6, '#eab308', '#fef08a', '#a16207', INK);
    for (const fx of [9, 12, 15, 47, 50, 53]) {
      p.vline(fx, 48, 2, '#facc15');
    }

    // Crisp Navy Lapels, Silk Waistcoat & Cravat
    p.rect(22, 46, 20, 15, '#0f172a');
    p.rect(25, 46, 14, 15, '#fef3c7');
    p.rect(27, 46, 10, 15, '#fffbeb');
    p.vline(26, 48, 13, '#e5d5a8');
    p.vline(37, 48, 13, '#d4bf8a');
    // Ruby Brooch Pin
    p.bevel(29, 50, 6, 6, '#dc2626', '#fca5a5', '#991b1b', '#eab308');
    // Double-breasted Gold Buttons
    for (const by of [51, 56]) {
      p.rect(19, by, 2, 2, '#facc15');
      p.px(19, by, '#fef08a');
      p.rect(43, by, 2, 2, '#facc15');
      p.px(43, by, '#fef08a');
    }

    // 2. Neck & Crisp Wing Collar
    p.rect(25, 40, 14, 6, INK);
    p.rect(27, 41, 10, 5, SKIN.shade);
    p.rect(28, 41, 7, 3, SKIN.mid);
    p.rect(22, 42, 5, 4, '#ffffff');
    p.rect(37, 42, 5, 4, '#ffffff');

    // 3. Sculpted Aristocratic Head (y: 22..42)
    p.rect(18, 22, 28, 20, INK);
    // Ears
    p.rect(15, 29, 4, 7, INK);
    p.rect(16, 30, 2, 5, SKIN.mid);
    p.rect(45, 29, 4, 7, INK);
    p.rect(46, 30, 2, 5, SKIN.shade);
    // Skin shading
    p.rect(20, 24, 24, 16, SKIN.mid);
    p.rect(21, 25, 14, 4, SKIN.lit);
    p.hline(23, 25, 8, SKIN.spec);
    p.rect(20, 25, 3, 14, SKIN.lit);
    p.rect(41, 25, 3, 14, SKIN.shade);
    p.rect(21, 38, 22, 2, SKIN.shade);
    p.rect(20, 24, 24, 2, SKIN.shade); // brim shadow

    // Groomed silver-grey sideburns
    p.rect(20, 26, 3, 6, '#94a3b8');
    p.vline(20, 26, 5, '#cbd5e1');
    p.rect(41, 26, 3, 6, '#64748b');
    p.vline(41, 26, 5, '#94a3b8');

    // Left eye (shaded iris + crisp catchlight) & brow
    p.rect(24, 28, 5, 2, '#475569');
    p.rect(25, 30, 4, 4, '#0f172a');
    p.rect(26, 31, 2, 2, '#1e3a8a');
    p.px(25, 30, '#ffffff');
    p.px(26, 30, '#ffffff');

    // Right eye with Golden Monocle, glass tint & gold chain
    p.rect(34, 27, 8, 8, '#ca8a04');
    p.hline(35, 27, 6, '#fef08a');
    p.vline(34, 28, 6, '#facc15');
    p.rect(35, 28, 6, 6, '#38bdf8');
    p.rect(36, 29, 4, 4, '#0284c7');
    p.rect(36, 29, 2, 2, '#e0f2fe');
    p.rect(38, 31, 2, 2, '#0f172a');
    // Monocle chain
    p.px(42, 33, '#facc15');
    p.px(43, 35, '#eab308');
    p.px(43, 38, '#facc15');
    p.px(42, 41, '#eab308');
    p.px(41, 44, '#facc15');

    // Subtle nose + rosy cheeks + silver aristocratic mustache
    p.vline(31, 32, 3, SKIN.shade);
    p.rect(22, 34, 2, 2, SKIN.blush);
    p.rect(25, 35, 14, 3, '#64748b');
    p.rect(27, 35, 10, 2, '#cbd5e1');
    p.rect(23, 36, 3, 2, '#94a3b8');
    p.rect(38, 36, 3, 2, '#475569');

    // 4. Tall Regal Silk Top Hat (y: 4..24)
    p.rect(11, 20, 42, 5, INK);
    p.rect(13, 21, 38, 3, '#1e293b');
    p.hline(14, 21, 24, '#64748b');
    p.rect(17, 5, 30, 16, INK);
    p.rect(19, 7, 26, 14, '#1e293b');
    p.rect(21, 7, 8, 12, '#334155');
    p.rect(23, 8, 3, 10, '#64748b'); // satin highlight
    p.rect(38, 7, 7, 13, '#0f172a');
    // Gold silk hatband + gleaming buckle
    p.rect(19, 17, 26, 3, '#ca8a04');
    p.hline(19, 17, 26, '#facc15');
    p.bevel(29, 16, 6, 5, '#eab308', '#fef08a', '#92400e', INK);
    p.rect(31, 18, 2, 1, '#1e293b');
  } else {
    // Merchant / Fresh Greens Trader Portrait
    // 1. Forest-Green Botanist Tunic & Cream Linen Apron (y: 44..61)
    p.rect(8, 44, 48, 17, INK);
    p.rect(10, 46, 44, 15, '#15803d');
    p.rect(10, 46, 10, 15, '#16a34a');
    p.vline(11, 46, 15, '#4ade80');
    p.rect(44, 46, 10, 15, '#166534');
    p.rect(48, 47, 6, 14, '#14532d');

    // Cream Linen Apron + Leather Straps + Brass Buckles
    p.rect(20, 46, 24, 15, '#dcfce7');
    p.rect(22, 47, 20, 14, '#f0fdf4');
    p.vline(20, 46, 15, '#86efac');
    p.vline(43, 46, 15, '#bbf7d0');
    p.rect(19, 46, 3, 7, '#78350f');
    p.rect(42, 46, 3, 7, '#78350f');
    p.rect(19, 51, 3, 2, '#facc15');
    p.rect(42, 51, 3, 2, '#facc15');
    // Front pocket with tucked seed packet & fresh leaf
    p.bevel(26, 54, 12, 6, '#dcfce7', '#ffffff', '#86efac', '#16a34a');
    p.rect(29, 51, 4, 4, '#f59e0b');
    p.hline(29, 51, 4, '#fde047');
    p.rect(34, 51, 3, 3, '#22c55e');
    p.px(35, 51, '#86efac');

    // 2. Crimson Farmer Kerchief Scarf
    p.rect(22, 41, 20, 6, INK);
    p.rect(24, 42, 16, 4, '#dc2626');
    p.hline(24, 42, 14, '#f87171');
    p.rect(29, 45, 6, 3, '#b91c1c');
    p.px(31, 44, '#fecaca');

    // 3. Cheerful Sculpted Head (y: 22..42)
    p.rect(18, 22, 28, 20, INK);
    p.rect(15, 29, 4, 7, INK);
    p.rect(16, 30, 2, 5, SKIN.mid);
    p.rect(45, 29, 4, 7, INK);
    p.rect(46, 30, 2, 5, SKIN.shade);
    // Skin shading
    p.rect(20, 24, 24, 16, SKIN.mid);
    p.rect(21, 25, 14, 4, SKIN.lit);
    p.hline(23, 25, 8, SKIN.spec);
    p.rect(20, 25, 3, 14, SKIN.lit);
    p.rect(41, 25, 3, 14, SKIN.shade);
    p.rect(21, 38, 22, 2, SKIN.shade);
    p.rect(20, 24, 24, 2, SKIN.shade);

    // Warm chestnut hair framing cheeks
    p.rect(20, 25, 4, 7, '#7c3f1c');
    p.vline(20, 25, 6, '#a35629');
    p.rect(40, 25, 4, 7, '#5c2c12');
    p.vline(40, 25, 6, '#7c3f1c');

    // Expressive dark eyes with crisp white catchlights
    p.rect(24, 28, 4, 1, '#5c2c12');
    p.rect(36, 28, 4, 1, '#5c2c12');
    p.rect(24, 30, 4, 4, '#0f172a');
    p.rect(25, 31, 2, 2, '#166534');
    p.px(24, 30, '#ffffff');
    p.px(25, 30, '#ffffff');
    p.rect(36, 30, 4, 4, '#0f172a');
    p.rect(37, 31, 2, 2, '#166534');
    p.px(36, 30, '#ffffff');
    p.px(37, 30, '#ffffff');

    // Warm rosy cheeks & cheerful smile
    p.rect(22, 34, 3, 2, SKIN.blush);
    p.rect(39, 34, 3, 2, SKIN.blush);
    p.rect(28, 36, 8, 2, '#9a3412');
    p.px(27, 35, '#b45309');
    p.px(36, 35, '#b45309');
    p.hline(29, 36, 6, '#fffbeb');

    // 4. Hand-Woven Straw Sunhat with Emerald Satin Band & Botanical Sprig (y: 7..24)
    p.rect(6, 19, 52, 6, INK);
    p.rect(8, 20, 48, 4, '#eab308');
    p.hline(9, 20, 32, '#fef08a');
    p.hline(8, 23, 48, '#a16207');
    // Woven crown
    p.rect(15, 8, 34, 13, INK);
    p.rect(17, 10, 30, 10, '#eab308');
    p.rect(19, 10, 16, 4, '#fde047');
    p.hline(21, 10, 10, '#fef9c3');
    p.rect(39, 10, 8, 9, '#ca8a04');
    // Woven cross-hatch texture
    for (let sx = 19; sx <= 43; sx += 4) {
      p.px(sx, 13, '#a16207');
      p.px(sx + 2, 15, '#ca8a04');
    }
    // Emerald satin hatband + tucked leafy sprout & gold blossom
    p.rect(17, 16, 30, 4, '#16a34a');
    p.hline(17, 16, 24, '#4ade80');
    p.hline(17, 19, 30, '#14532d');
    // Botanical sprig on left hatband
    p.rect(13, 12, 5, 4, '#22c55e');
    p.rect(14, 12, 3, 2, '#86efac');
    p.rect(18, 13, 4, 3, '#16a34a');
    p.rect(17, 15, 3, 3, '#facc15');
    p.px(18, 16, '#fffbeb');
  }
}

const npcPortraitUrlCache = new Map<MarketStandNpcKind, string>();

/**
 * Returns a cached 128x128 crisp pixel-art data URL for NPC dialogue headers.
 */
export function getNpcPortraitUrl(kind: MarketStandNpcKind): string {
  const cached = npcPortraitUrlCache.get(kind);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = NPC_PORTRAIT_CANVAS_SIZE;
  canvas.height = NPC_PORTRAIT_CANVAS_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  drawNpcPortrait64(ctx, kind, NPC_PORTRAIT_TEXEL_PX);
  const url = canvas.toDataURL();
  npcPortraitUrlCache.set(kind, url);
  return url;
}

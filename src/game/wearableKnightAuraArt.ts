import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';

const INK = THEME.ink.outline; // '#151b26'
const TEX = 2; // 2x2 logical px per texel matching playerSpriteHD.ts

export type KnightHandVariant = 'rest' | 'swing_fwd' | 'swing_back' | 'strike' | 'raise';
export type KnightFootVariant = 'stand' | 'stride_fwd' | 'stride_back' | 'jump_tuck' | 'land_crouch';

export interface KnightCapeRigInput {
  torso: {
    x: number;
    y: number;
    angleRad: number;
  };
}

export interface KnightAuraRigInput {
  torso: {
    x: number;
    y: number;
  };
  vx?: number;
  vy?: number;
  grounded?: boolean;
  facing?: 1 | -1;
}

export function isKnightHelmWearable(itemId?: number): boolean {
  return (
    itemId === 414 ||
    itemId === 419 ||
    itemId === 424 ||
    itemId === 435 ||
    itemId === 440
  );
}

export function isKnightCapeWearable(itemId?: number): boolean {
  return (
    itemId === 418 ||
    itemId === 423 ||
    itemId === 428 ||
    itemId === 439 ||
    itemId === 444
  );
}

export function isKnightArmorTorso(itemId?: number): boolean {
  return (
    itemId === 415 ||
    itemId === 420 ||
    itemId === 425 ||
    itemId === 436 ||
    itemId === 441
  );
}

export function isKnightArmorLegOrFoot(legsId?: number, feetId?: number): boolean {
  return (
    legsId === 416 ||
    legsId === 421 ||
    legsId === 426 ||
    legsId === 437 ||
    legsId === 442 ||
    feetId === 417 ||
    feetId === 422 ||
    feetId === 427 ||
    feetId === 438 ||
    feetId === 443
  );
}

export function isWearableAuraItem(itemId?: number): boolean {
  return (
    typeof itemId === 'number' &&
    ((itemId >= 429 && itemId <= 434) || (itemId >= 445 && itemId <= 448))
  );
}

export interface KnightLocalizationSpec {
  itemId: number;
  slot: 'head' | 'torso' | 'back' | 'legs' | 'feet';
  bodyPart: 'head' | 'torso' | 'back' | 'legs' | 'feet';
  parentPart: 'head' | 'torso' | 'feet';
  layer: 'behind_character' | 'on_torso' | 'on_feet' | 'on_head';
  offsetX: number;
  offsetY: number;
  pivotX: number;
  pivotY: number;
  extraTopClearancePx: number;
}

export const KNIGHT_WEARABLE_LOCALIZATION: Record<number, KnightLocalizationSpec> = {
  // --- Copper Knight Set (414..418) ---
  414: {
    itemId: 414,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 38,
    extraTopClearancePx: 10,
  },
  415: {
    itemId: 415,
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
  416: {
    itemId: 416,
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
  417: {
    itemId: 417,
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
  418: {
    itemId: 418,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: -6,
    offsetY: -33,
    pivotX: 20,
    pivotY: 2,
    extraTopClearancePx: 0,
  },
  // --- Iron Knight Set (419..423) ---
  419: {
    itemId: 419,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 42,
    extraTopClearancePx: 14,
  },
  420: {
    itemId: 420,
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
  421: {
    itemId: 421,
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
  422: {
    itemId: 422,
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
  423: {
    itemId: 423,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: -6,
    offsetY: -34,
    pivotX: 22,
    pivotY: 2,
    extraTopClearancePx: 0,
  },
  // --- Platinum Knight Set (424..428) ---
  424: {
    itemId: 424,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 44,
    extraTopClearancePx: 16,
  },
  425: {
    itemId: 425,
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
  426: {
    itemId: 426,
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
  427: {
    itemId: 427,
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
  428: {
    itemId: 428,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: -6,
    offsetY: -34,
    pivotX: 24,
    pivotY: 2,
    extraTopClearancePx: 0,
  },
  // --- Tier 4: Cosmonite Knight Set (435..439) ---
  435: {
    itemId: 435,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 46,
    extraTopClearancePx: 18,
  },
  436: {
    itemId: 436,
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
  437: {
    itemId: 437,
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
  438: {
    itemId: 438,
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
  439: {
    itemId: 439,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: -6,
    offsetY: -34,
    pivotX: 24,
    pivotY: 2,
    extraTopClearancePx: 0,
  },
  // --- Tier 5: Divine Knight Set (440..444) ---
  440: {
    itemId: 440,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 48,
    extraTopClearancePx: 20,
  },
  441: {
    itemId: 441,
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
  442: {
    itemId: 442,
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
  443: {
    itemId: 443,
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
  444: {
    itemId: 444,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_character',
    offsetX: -6,
    offsetY: -34,
    pivotX: 24,
    pivotY: 2,
    extraTopClearancePx: 0,
  },
};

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
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cornerDist =
          (dx < chamfer && dy < chamfer && dx + dy < chamfer) ||
          (dx >= w - chamfer && dy < chamfer && w - 1 - dx + dy < chamfer) ||
          (dx < chamfer && dy >= h - chamfer && dx + (h - 1 - dy) < chamfer) ||
          (dx >= w - chamfer && dy >= h - chamfer && w - 1 - dx + (h - 1 - dy) < chamfer);
        if (!cornerDist) {
          set(x + dx, y + dy, INK);
        }
      }
    }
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
 * Pixel buffer for Medieval Knight Helmets, Breastplates, Pauldrons, Greaves, and Sabatons.
 * Renders clean, undistorted pixel geometry with 2px structural bands and 1px dark-metal
 * articulation seams so each armor set stays 100% true to its primary Material Color while
 * every plate edge reads crisply on the character rig.
 */
function createHiResPixelBuffer(gridW: number, gridH: number) {
  const cells: (string | null)[] = new Array(gridW * gridH).fill(null);

  const get = (x: number, y: number): string | null => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return null;
    return cells[iy * gridW + ix];
  };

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

  const hline = (x0: number, x1: number, y: number, col: string) => {
    const a = Math.round(Math.min(x0, x1));
    const b = Math.round(Math.max(x0, x1));
    for (let x = a; x <= b; x++) set(x, y, col);
  };

  const vline = (x: number, y0: number, y1: number, col: string) => {
    const a = Math.round(Math.min(y0, y1));
    const b = Math.round(Math.max(y0, y1));
    for (let y = a; y <= b; y++) set(x, y, col);
  };

  const chamferRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    baseCol: string,
    litCol: string,
    shadeCol: string,
    chamfer = 1
  ) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cut =
          (dx < chamfer && dy < chamfer && dx + dy < chamfer) ||
          (dx >= w - chamfer && dy < chamfer && w - 1 - dx + dy < chamfer) ||
          (dx < chamfer && dy >= h - chamfer && dx + (h - 1 - dy) < chamfer) ||
          (dx >= w - chamfer && dy >= h - chamfer && w - 1 - dx + (h - 1 - dy) < chamfer);
        if (cut) continue;
        let col = baseCol;
        if (dy <= 1 || dx <= 1) col = litCol;
        if (dx >= w - 2 || dy >= h - 2) col = shadeCol;
        set(x + dx, y + dy, col);
      }
    }
  };

  const stampFineMail = (
    x0: number,
    y0: number,
    w: number,
    h: number,
    pal: MetalTierPalette
  ) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const cellX = Math.floor((dx + (dy & 1)) / 2);
        const ring = ((cellX + dy) & 1) === 0;
        const col = ring ? pal.mailLit : pal.mailDark;
        set(x0 + dx, y0 + dy, col);
      }
    }
  };

  const applyInkOutline = (outlineCol = INK) => {
    const toOutline: Array<[number, number]> = [];
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (cells[y * gridW + x] !== null) continue;
        const hasNeighbor =
          (x > 0 && cells[y * gridW + (x - 1)] !== null) ||
          (x < gridW - 1 && cells[y * gridW + (x + 1)] !== null) ||
          (y > 0 && cells[(y - 1) * gridW + x] !== null) ||
          (y < gridH - 1 && cells[(y + 1) * gridW + x] !== null);
        if (hasNeighbor) toOutline.push([x, y]);
      }
    }
    for (const [x, y] of toOutline) {
      cells[y * gridW + x] = outlineCol;
    }
  };

  const toCanvas = (): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = gridW;
    c.height = gridH;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const col = cells[y * gridW + x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  };

  return { get, set, fill, hline, vline, chamferRect, stampFineMail, applyInkOutline, toCanvas };
}

interface MetalTierPalette {
  spec: string;
  lit: string;
  mid: string;
  shade: string;
  deep: string;
  mailLit: string;
  mailDark: string;
  trim: string;
  trimLit: string;
  accent: string;
  cloth: string;
  clothShade: string;
}

type MetalTierKey = 'copper' | 'iron' | 'platinum' | 'cosmonite' | 'divine';

/**
 * Material-True Medieval Armor Palettes:
 * Every set's primary armor plates (spec/lit/mid/shade/deep) are 100% true to its Material Color,
 * with distinct dark-metal seam lines (deep) and progressive trim accents.
 */
const METAL_TIERS: Record<MetalTierKey, MetalTierPalette> = {
  copper: {
    // True Burnished Copper primary plates + dark bronze-iron mail/seams + warm leather accents
    spec: '#ffedd5',
    lit: '#f59e67',
    mid: '#d97742',
    shade: '#9a3412',
    deep: '#431407',
    mailLit: '#a8a29e',
    mailDark: '#292524',
    trim: '#92400e',
    trimLit: '#fbbf24',
    accent: '#fb923c',
    cloth: '#78350f',
    clothShade: '#451a03',
  },
  iron: {
    // True Forged Iron / Steel primary plates + dark charcoal mail/seams + subtle brass trim + medieval crimson cloth
    spec: '#ffffff',
    lit: '#e2e8f0',
    mid: '#94a3b8',
    shade: '#475569',
    deep: '#1e293b',
    mailLit: '#64748b',
    mailDark: '#0f172a',
    trim: '#b45309',
    trimLit: '#fcd34d',
    accent: '#ef4444',
    cloth: '#b91c1c',
    clothShade: '#450a0a',
  },
  platinum: {
    // True Gleaming Silver-Platinum primary plates + Royal Gold trim borders + Sapphire gem & royal blue cloth
    spec: '#ffffff',
    lit: '#f8fafc',
    mid: '#cbd5e1',
    shade: '#64748b',
    deep: '#1e293b',
    mailLit: '#94a3b8',
    mailDark: '#334155',
    trim: '#d97706',
    trimLit: '#fef08a',
    accent: '#38bdf8',
    cloth: '#2563eb',
    clothShade: '#172554',
  },
  cosmonite: {
    // True Cosmonite Indigo-Violet primary plates + deep void seams + star-gold & cyan trim
    spec: '#e0e7ff',
    lit: '#818cf8',
    mid: '#4f46e5',
    shade: '#312e81',
    deep: '#1e1b4b',
    mailLit: '#6366f1',
    mailDark: '#0f172a',
    trim: '#d97706',
    trimLit: '#22d3ee',
    accent: '#67e8f9',
    cloth: '#312e81',
    clothShade: '#09071a',
  },
  divine: {
    // True Radiant Divinium Gold & Sunlit Ivory-Gold primary plates + antique bronze seams + royal crimson cloth
    spec: '#ffffff',
    lit: '#fef9c3',
    mid: '#facc15',
    shade: '#ca8a04',
    deep: '#713f12',
    mailLit: '#fde047',
    mailDark: '#451a03',
    trim: '#b45309',
    trimLit: '#ffffff',
    accent: '#38bdf8',
    cloth: '#b91c1c',
    clothShade: '#450a0a',
  },
};

const TIER_RANK: Record<MetalTierKey, number> = {
  copper: 1,
  iron: 2,
  platinum: 3,
  cosmonite: 4,
  divine: 5,
};

function tierKeyFromKnightItemId(itemId: number): MetalTierKey {
  if (itemId <= 418 || itemId === 449) return 'copper';
  if (itemId <= 423 || itemId === 450) return 'iron';
  if (itemId <= 428 || itemId === 451) return 'platinum';
  if ((itemId >= 435 && itemId <= 439) || itemId === 452) return 'cosmonite';
  return 'divine';
}

const knightPartCache = new Map<number, HTMLCanvasElement>();
const knightArmCache = new Map<string, HTMLCanvasElement>();
const knightLegFootCache = new Map<string, HTMLCanvasElement>();

/**
 * Medieval Crusader Greathelm Blueprint (38 x 38..48).
 * Each tier's helmet shell is painted in its true primary Material Color with a flat-topped /
 * bevel-crowned medieval Crusader Greathelm silhouette, 1px dark-metal articulation seams (Idea 1),
 * recessed dark T-visor, and progressive medieval luxury from Tier 1 (Copper) to Tier 5 (Divine).
 */
function buildPaladinHelmCanvas(tierKey: MetalTierKey): HTMLCanvasElement {
  const p = METAL_TIERS[tierKey];
  const rank = TIER_RANK[tierKey];
  const H =
    tierKey === 'copper'
      ? 38
      : tierKey === 'iron'
        ? 42
        : tierKey === 'platinum'
          ? 44
          : tierKey === 'cosmonite'
            ? 46
            : 48;
  const W = 38;
  const b = createHiResPixelBuffer(W, H);
  // Anchor baseY so the core Medieval Greathelm sits identically on the head across all 5 tiers
  const baseY = H - 34;

  // -------------------------------------------------------------------------
  // 1. PROGRESSIVE MEDIEVAL CRESTS, PLUMES, HORNS & HALO (drawn before shell)
  // -------------------------------------------------------------------------
  if (tierKey === 'iron') {
    // Tier 2 Iron: Classic medieval crimson horsehair crest plume + steel crest socket
    const plumeRows: Array<[number, number, number]> = [
      [baseY - 4, 8, 18],
      [baseY - 3, 5, 20],
      [baseY - 2, 4, 19],
      [baseY - 1, 3, 16],
      [baseY, 4, 13],
      [baseY + 1, 5, 11],
    ];
    for (const [ry, x0, x1] of plumeRows) {
      for (let x = x0; x <= x1; x++) {
        const col =
          ry <= baseY - 3 && x >= 9 && x <= 16
            ? '#ef4444'
            : x <= x0 + 2 || ry >= baseY
              ? p.clothShade
              : p.cloth;
        b.set(x, ry, col);
      }
    }
    b.fill(15, baseY, 7, 3, p.mid);
    b.hline(16, 20, baseY, p.spec);
  } else if (tierKey === 'platinum') {
    // Tier 3 Platinum: Flowing Royal Blue & White knight plume + golden plume socket
    const plumeRows: Array<[number, number, number]> = [
      [baseY - 6, 8, 20],
      [baseY - 5, 5, 22],
      [baseY - 4, 4, 21],
      [baseY - 3, 3, 19],
      [baseY - 2, 2, 16],
      [baseY - 1, 3, 13],
      [baseY, 4, 11],
    ];
    for (const [ry, x0, x1] of plumeRows) {
      for (let x = x0; x <= x1; x++) {
        const col =
          ry <= baseY - 4 && x >= 8
            ? '#ffffff'
            : x <= x0 + 2 || ry >= baseY - 1
              ? p.cloth
              : '#38bdf8';
        b.set(x, ry, col);
      }
    }
    b.fill(15, baseY - 1, 8, 4, p.trim);
    b.hline(16, 21, baseY - 1, p.trimLit);
  } else if (tierKey === 'cosmonite') {
    // Tier 4 Cosmonite: Forged dorsal star-crest + sweeping medieval greathelm side-horns
    b.fill(15, baseY - 3, 8, 5, p.shade);
    b.fill(16, baseY - 4, 6, 3, p.trim);
    b.hline(17, 20, baseY - 4, p.trimLit);
    // Left sweeping horn
    const leftHorn: Array<[number, number, number]> = [
      [baseY + 8, 4, 7],
      [baseY + 7, 3, 7],
      [baseY + 6, 3, 6],
      [baseY + 5, 2, 6],
      [baseY + 4, 2, 5],
      [baseY + 3, 2, 5],
      [baseY + 2, 2, 5],
      [baseY + 1, 3, 5],
      [baseY, 3, 6],
      [baseY - 1, 4, 6],
      [baseY - 2, 5, 7],
      [baseY - 3, 6, 8],
      [baseY - 4, 7, 8],
    ];
    for (const [hy, x0, x1] of leftHorn) {
      for (let x = x0; x <= x1; x++) {
        const col = hy <= baseY - 2 ? p.trimLit : x === x0 ? p.lit : p.shade;
        b.set(x, hy, col);
      }
    }
    // Right sweeping horn
    const rightHorn: Array<[number, number, number]> = [
      [baseY + 8, 31, 34],
      [baseY + 7, 31, 35],
      [baseY + 6, 32, 35],
      [baseY + 5, 32, 35],
      [baseY + 4, 33, 35],
      [baseY + 3, 33, 35],
      [baseY + 2, 33, 35],
      [baseY + 1, 32, 34],
      [baseY, 31, 34],
      [baseY - 1, 31, 33],
      [baseY - 2, 30, 32],
      [baseY - 3, 29, 31],
      [baseY - 4, 29, 30],
    ];
    for (const [hy, x0, x1] of rightHorn) {
      for (let x = x0; x <= x1; x++) {
        const col = hy <= baseY - 2 ? p.trimLit : x === x0 ? p.lit : p.shade;
        b.set(x, hy, col);
      }
    }
  } else if (tierKey === 'divine') {
    // Tier 5 Divine: Floating golden sacred halo + royal golden crest finial
    b.hline(11, 26, 2, '#fef08a');
    b.hline(9, 28, 3, p.mid);
    b.hline(12, 25, 3, '#ffffff');
    b.hline(11, 26, 4, '#fef08a');
    b.fill(15, baseY - 4, 8, 6, p.shade);
    b.fill(16, baseY - 4, 6, 4, p.lit);
    b.fill(18, baseY - 4, 2, 3, '#ffffff');
  }

  // -------------------------------------------------------------------------
  // 2. MEDIEVAL CHAINMAIL AVENTAIL NECK GUARD (baseY + 26 .. baseY + 32)
  // -------------------------------------------------------------------------
  b.stampFineMail(7, baseY + 26, 24, 6, p);
  b.hline(9, 28, baseY + 31, p.mailDark);
  // Central medieval gorget throat plate over mail
  b.fill(17, baseY + 28, 6, 4, p.mid);
  b.hline(18, 21, baseY + 28, p.spec);

  // -------------------------------------------------------------------------
  // 3. FLAT-TOPPED / BEVEL-CROWNED MEDIEVAL CRUSADER GREATHELM SHELL (baseY + 2 .. baseY + 26)
  //    Painted in the set's true Material Color (p.spec / p.lit / p.mid / p.shade / p.deep)
  // -------------------------------------------------------------------------
  const topY = tierKey === 'copper' ? baseY + 4 : baseY + 2;
  for (let ry = topY; ry <= baseY + 26; ry++) {
    const dy = ry - topY;
    // Flat-topped Crusader cylinder with crisp 1-2px upper bevel and slight lower jaw taper
    let x0 = 5;
    let x1 = 32;
    if (tierKey === 'copper') {
      // Tier 1 Copper: Straight flat-topped cylindrical pot-helm
      x0 = dy === 0 ? 7 : dy >= 20 ? 7 : 6;
      x1 = dy === 0 ? 31 : dy >= 20 ? 31 : 32;
    } else {
      // Tiers 2..5: Chamfered flat-top medieval Crusader Greathelm with slight forward prow
      if (dy === 0) {
        x0 = 8;
        x1 = 29;
      } else if (dy === 1) {
        x0 = 6;
        x1 = 31;
      } else if (dy >= 22) {
        x0 = 7 + (dy - 22);
        x1 = 31 - (dy - 22);
      }
    }

    for (let x = x0; x <= x1; x++) {
      const fracX = (x - x0) / Math.max(1, x1 - x0);
      let col = p.mid;
      if (dy <= 1) {
        // Flat top crown highlight
        col = fracX < 0.65 ? p.spec : p.lit;
      } else if (fracX < 0.15) {
        col = p.deep;
      } else if (fracX < 0.34) {
        col = p.shade;
      } else if (fracX < 0.64) {
        col = p.mid;
      } else if (fracX < 0.85) {
        col = p.lit;
      } else {
        col = dy < 16 ? p.spec : p.lit;
      }
      b.set(x, ry, col);
    }
  }

  // Idea 1: 1px Dark-Metal Articulation Seam separating the flat top crown plate from the upper wall
  b.hline(6, 31, topY + 2, p.deep);
  b.hline(6, 31, topY + 3, p.lit);

  // Central vertical medieval prow keel ridge down the front of the greathelm (x = 20..21)
  b.vline(20, topY + 1, baseY + 25, p.spec);
  b.vline(21, topY + 1, baseY + 25, p.shade);

  // -------------------------------------------------------------------------
  // 4. MEDIEVAL T-VISOR SLIT, NASAL CROSS & ARTICULATED CHEEK GUARDS (baseY + 11 .. baseY + 25)
  // -------------------------------------------------------------------------
  // Idea 1: Dark-metal articulation seam above and below the reinforced brow band
  b.hline(5, 32, baseY + 11, p.deep);
  b.hline(5, 32, baseY + 12, rank >= 2 ? p.trimLit : p.lit);
  b.hline(5, 32, baseY + 13, rank >= 2 ? p.trim : p.shade);
  b.hline(5, 32, baseY + 14, p.deep);

  // Dark recessed medieval horizontal eye-slit (baseY + 15..17) + vertical center T-breather
  b.fill(10, baseY + 15, 22, 3, '#090d16');
  b.hline(10, 31, baseY + 15, INK);
  b.fill(19, baseY + 17, 4, 6, '#090d16');

  // Vertical Crusader nasal/visor cross bar bisecting the visor
  const crossLit = rank >= 2 ? p.trimLit : p.spec;
  const crossMid = rank >= 2 ? p.trim : p.mid;
  b.vline(20, baseY + 11, baseY + 25, crossLit);
  b.vline(21, baseY + 11, baseY + 25, crossMid);
  if (rank >= 2) {
    // Forged horizontal cross-guard framing the visor on Tiers 2..5
    b.hline(8, 31, baseY + 18, crossLit);
  }

  // Subtle eye gleam inside the dark visor slit
  const eyeCore =
    tierKey === 'copper'
      ? '#fb923c'
      : tierKey === 'iron'
        ? '#f87171'
        : tierKey === 'platinum'
          ? '#38bdf8'
          : tierKey === 'cosmonite'
            ? '#22d3ee'
            : '#fef08a';
  const eyeSpark =
    tierKey === 'copper' ? '#ffedd5' : tierKey === 'iron' ? '#fecaca' : '#ffffff';
  b.fill(13, baseY + 16, 4, 2, eyeCore);
  b.set(14, baseY + 16, eyeSpark);
  b.fill(25, baseY + 16, 4, 2, eyeCore);
  b.set(26, baseY + 16, eyeSpark);

  // Idea 1: 1px Dark-Metal Cheek Plate Articulation Seams & Medieval Breathing Vents
  b.hline(7, 18, baseY + 19, p.lit);
  b.hline(23, 31, baseY + 19, p.spec);
  b.vline(8, baseY + 18, baseY + 24, p.deep);
  b.hline(8, 18, baseY + 25, p.deep);
  b.hline(22, 30, baseY + 25, p.deep);

  // Punched medieval breathing holes on left & right cheek guards
  for (const bx of [11, 14, 17]) {
    b.fill(bx, baseY + 21, 1, 2, INK);
    b.set(bx, baseY + 23, INK);
  }
  for (const bx of [25, 28]) {
    b.fill(bx, baseY + 21, 1, 2, INK);
    b.set(bx, baseY + 23, INK);
  }

  // -------------------------------------------------------------------------
  // 5. PROGRESSIVE MEDIEVAL LUXURY CROWNS, WINGS & FILIGREE (Tiers 1 -> 5)
  // -------------------------------------------------------------------------
  if (tierKey === 'copper') {
    // Tier 1 Copper: Simple riveted flat top rim & brow rivets
    b.hline(7, 31, baseY + 4, p.spec);
    for (const rx of [8, 14, 26, 30]) {
      b.set(rx, baseY + 12, p.spec);
    }
  } else if (tierKey === 'iron') {
    // Tier 2 Iron: Forged brass rivets along the brow band and lower jaw rim
    for (const rx of [7, 12, 27, 31]) {
      b.set(rx, baseY + 12, p.trimLit);
    }
    b.hline(9, 29, baseY + 26, p.trim);
  } else if (tierKey === 'platinum') {
    // Tier 3 Platinum: Royal Gold 3-point medieval crown circlet + forehead sapphire + gilded ear flange
    b.hline(5, 32, baseY + 10, p.trim);
    for (const tx of [9, 20, 30]) {
      b.fill(tx - 1, baseY + 7, 3, 4, p.trim);
      b.vline(tx, baseY + 6, baseY + 10, p.trimLit);
      b.set(tx, baseY + 6, '#ffffff');
    }
    // Small sapphire jewel at brow cross center
    b.fill(19, baseY + 9, 4, 4, INK);
    b.fill(20, baseY + 10, 2, 2, '#38bdf8');
    b.set(20, baseY + 10, '#ffffff');
    // Gilded side cheek wing-flange
    b.fill(2, baseY + 11, 3, 7, p.trim);
    b.vline(3, baseY + 11, baseY + 16, p.trimLit);
    b.hline(9, 29, baseY + 26, p.trimLit);
  } else if (tierKey === 'cosmonite') {
    // Tier 4 Cosmonite: Astral crown spikes + glowing cyan forehead star-crystal + gold/cyan rim
    b.hline(5, 32, baseY + 10, p.trim);
    for (const tx of [10, 20, 29]) {
      b.fill(tx - 1, baseY + 7, 3, 4, p.trim);
      b.vline(tx, baseY + 6, baseY + 10, p.trimLit);
    }
    b.fill(18, baseY + 8, 5, 5, INK);
    b.fill(19, baseY + 9, 3, 3, '#22d3ee');
    b.set(20, baseY + 9, '#ffffff');
    b.hline(9, 29, baseY + 26, p.trimLit);
  } else if (tierKey === 'divine') {
    // Tier 5 Divine: 5-point Sovereign Crown + feathered side-wings + sunburst brow jewel
    b.hline(5, 32, baseY + 10, p.trim);
    for (const tx of [9, 15, 20, 25, 30]) {
      b.fill(tx - 1, baseY + 7, 2, 4, p.shade);
      b.vline(tx, baseY + 6, baseY + 10, '#ffffff');
    }
    // Forehead diamond-sapphire relic
    b.fill(18, baseY + 8, 5, 5, INK);
    b.fill(19, baseY + 9, 3, 3, '#38bdf8');
    b.set(20, baseY + 9, '#ffffff');
    // Soaring feathered alabaster-and-gold side wings
    b.fill(1, baseY + 7, 4, 11, p.shade);
    b.fill(2, baseY + 6, 3, 9, '#ffffff');
    b.hline(1, 4, baseY + 11, p.mid);
    b.fill(33, baseY + 8, 3, 9, p.shade);
    b.fill(34, baseY + 7, 2, 7, '#ffffff');
    b.hline(9, 29, baseY + 26, '#ffffff');
  }

  b.applyInkOutline(INK);
  return b.toCanvas();
}

/**
 * Medieval Knight Breastplate & Tabard Blueprint (32x36).
 * Preserves the true primary Material Color across the entire sculpted cuirass and fauld lames,
 * using 1px dark-metal articulation seams (Idea 1) and progressive medieval chest heraldry.
 */
function buildPaladinTorsoCanvas(tierKey: MetalTierKey): HTMLCanvasElement {
  const p = METAL_TIERS[tierKey];
  const rank = TIER_RANK[tierKey];
  const b = createHiResPixelBuffer(32, 36);

  // 1. Medieval Gorget collar plate sealing the neck (y=1..5)
  b.fill(9, 1, 14, 4, p.mid);
  b.hline(10, 21, 1, p.spec);
  b.hline(10, 21, 4, p.deep); // Idea 1: 1px dark-metal articulation seam below gorget

  // 2. Full Material-Color Sculpted Medieval Pectoral Cuirass (y=5..13) + Articulated Fauld Lames (y=14..21)
  const torsoRows: Array<[number, number, number]> = [
    [4, 5, 26],
    [5, 3, 28],
    [6, 3, 28],
    [7, 3, 28],
    [8, 3, 28],
    [9, 3, 28],
    [10, 3, 28],
    [11, 4, 27],
    [12, 4, 27],
    [13, 5, 26],
    [14, 5, 26],
    [15, 6, 25],
    [16, 6, 25],
    [17, 6, 25],
    [18, 6, 25],
    [19, 6, 25],
    [20, 6, 25],
    [21, 6, 25],
  ];

  for (const [ry, x0, x1] of torsoRows) {
    for (let x = x0; x <= x1; x++) {
      const fracX = (x - x0) / Math.max(1, x1 - x0);
      let col = p.mid;
      if (ry <= 13) {
        if (fracX < 0.16) col = p.shade;
        else if (fracX < 0.46) col = ry <= 8 ? p.spec : p.lit;
        else if (fracX < 0.74) col = p.mid;
        else if (fracX < 0.88) col = p.shade;
        else col = p.deep;
      } else {
        // Idea 1: Segmented horizontal abdominal fauld lames with crisp 1px dark-metal articulation seams
        const lamePhase = (ry - 14) % 3;
        if (lamePhase === 2) col = p.deep;
        else if (lamePhase === 0 && fracX > 0.15 && fracX < 0.78) col = p.lit;
        else col = fracX < 0.58 ? p.mid : p.shade;
      }
      b.set(x, ry, col);
    }
  }

  // Idea 1: 1px Dark-Metal Pectoral Plackart Articulation Seam + Central Vertical Keel Ridge
  b.hline(6, 25, 13, p.deep);
  b.hline(7, 24, 14, p.lit);
  b.vline(15, 5, 20, p.spec);
  b.vline(16, 5, 20, p.deep);

  // Under-arm chainmail gussets
  b.stampFineMail(4, 11, 3, 5, p);
  b.stampFineMail(25, 11, 3, 5, p);

  // 3. Progressive Medieval Chest Trim & Heraldic Cross (without covering up the material breastplate)
  if (tierKey === 'copper') {
    // Tier 1 Copper: Simple riveted bronze shoulder straps + embossed copper chest cross over chainmail waist
    b.stampFineMail(8, 16, 16, 5, p);
    b.fill(6, 5, 2, 14, p.shade);
    b.fill(24, 5, 2, 14, p.shade);
    b.vline(7, 5, 18, p.lit);
    b.fill(15, 6, 2, 9, p.trimLit);
    b.fill(12, 9, 8, 2, p.trimLit);
  } else if (tierKey === 'iron') {
    // Tier 2 Iron: Classic Medieval Crusader embossed brass cross on the steel breastplate
    b.fill(14, 6, 4, 11, p.trim);
    b.fill(11, 9, 10, 3, p.trim);
    b.fill(15, 6, 2, 11, p.trimLit);
    b.hline(12, 19, 10, p.trimLit);
  } else if (tierKey === 'platinum') {
    // Tier 3 Platinum: Royal Gold collar/armhole border trim + golden cross with small sapphire center
    b.hline(5, 26, 5, p.trimLit);
    b.fill(14, 6, 4, 12, p.trim);
    b.fill(10, 9, 12, 3, p.trim);
    b.fill(15, 6, 2, 12, p.trimLit);
    b.hline(11, 20, 10, p.trimLit);
    b.fill(14, 9, 4, 3, '#38bdf8');
    b.set(15, 9, '#ffffff');
    b.hline(7, 24, 20, p.trimLit);
  } else if (tierKey === 'cosmonite') {
    // Tier 4 Cosmonite: Star-gold & cyan border filigree + glowing cyan star-diamond chest emblem
    b.hline(5, 26, 5, p.trimLit);
    b.fill(14, 6, 4, 12, p.trim);
    b.fill(10, 9, 12, 3, p.trim);
    b.fill(13, 7, 6, 6, INK);
    b.fill(14, 8, 4, 4, '#22d3ee');
    b.fill(15, 9, 2, 2, '#ffffff');
    b.hline(7, 24, 20, p.trimLit);
  } else {
    // Tier 5 Divine: Masterwork Divinium Gold breastplate with white-gold winged cross & sapphire-sun jewel
    b.hline(5, 26, 5, '#ffffff');
    b.fill(14, 5, 4, 14, p.shade);
    b.fill(9, 9, 14, 3, p.shade);
    b.fill(15, 5, 2, 14, '#ffffff');
    b.hline(10, 21, 10, '#ffffff');
    b.fill(14, 9, 4, 3, '#38bdf8');
    b.set(15, 9, '#ffffff');
    b.hline(7, 24, 20, '#ffffff');
  }

  // 4. Medieval Knight Waist Belt & Buckle (y=22..26)
  for (let y = 22; y <= 26; y++) {
    const x0 = y === 26 ? 6 : 5;
    const x1 = y === 26 ? 25 : 26;
    const beltCol = y === 22 || y >= 25 ? p.deep : y === 23 ? p.trim : p.trimLit;
    b.hline(x0, x1, y, beltCol);
  }
  b.fill(12, 22, 8, 5, INK);
  b.fill(13, 23, 6, 3, rank >= 2 ? p.trimLit : p.lit);
  b.fill(15, 23, 2, 3, tierKey === 'cosmonite' ? '#22d3ee' : '#ffffff');

  // 5. Material-Color Armored Hip Tassets + Central Medieval Cloth Tabard (y=27..34)
  b.chamferRect(6, 27, 6, 5, p.mid, p.lit, p.deep, 1);
  b.chamferRect(20, 27, 6, 5, p.shade, p.mid, p.deep, 1);
  if (rank >= 3) {
    b.hline(7, 10, 30, p.trimLit);
    b.hline(21, 24, 30, p.trimLit);
  }
  b.fill(11, 27, 10, 7, p.cloth);
  b.vline(11, 27, 33, p.clothShade);
  b.vline(20, 27, 33, p.clothShade);
  if (rank >= 2) {
    b.fill(15, 27, 2, 6, p.trimLit);
    b.hline(12, 19, 32, p.trimLit);
  }

  b.applyInkOutline(INK);
  return b.toCanvas();
}

/**
 * Medieval Knight Waist Girdle & Hip Tassets (32x36)
 * rendered under torso armor when Knight Legs (416/421/426/437/442) are equipped.
 */
function buildPaladinLegsGirdleCanvas(tierKey: MetalTierKey): HTMLCanvasElement {
  const p = METAL_TIERS[tierKey];
  const rank = TIER_RANK[tierKey];
  const b = createHiResPixelBuffer(32, 36);

  // Medieval waist belt
  b.fill(5, 22, 22, 5, p.deep);
  b.hline(6, 25, 23, p.trim);
  b.hline(6, 25, 24, rank >= 2 ? p.trimLit : p.mid);
  b.fill(13, 22, 6, 4, rank >= 2 ? p.trimLit : p.lit);

  // Material-color articulated hip tassets + cloth tabard center
  b.chamferRect(6, 27, 6, 6, p.mid, p.lit, p.deep, 1);
  b.chamferRect(20, 27, 6, 6, p.shade, p.mid, p.deep, 1);
  b.fill(11, 27, 10, 7, p.cloth);
  b.vline(11, 27, 33, p.clothShade);
  b.vline(20, 27, 33, p.clothShade);
  if (rank >= 2) {
    b.fill(15, 27, 2, 6, p.trimLit);
    b.hline(12, 19, 32, p.trimLit);
  }

  b.applyInkOutline(INK);
  return b.toCanvas();
}

export function buildKnightWearableCanvas(itemId: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = knightPartCache.get(itemId);
  if (cached) return cached;

  let canvas: HTMLCanvasElement | null = null;

  switch (itemId) {
    // -----------------------------------------------------------------------
    // UNIFIED HI-RES PALADIN HELMS (414, 419, 424, 435, 440)
    // -----------------------------------------------------------------------
    case 414:
    case 419:
    case 424:
    case 435:
    case 440: {
      canvas = buildPaladinHelmCanvas(tierKeyFromKnightItemId(itemId));
      break;
    }

    // -----------------------------------------------------------------------
    // UNIFIED HI-RES PALADIN TORSO ARMOR (415, 420, 425, 436, 441)
    // -----------------------------------------------------------------------
    case 415:
    case 420:
    case 425:
    case 436:
    case 441: {
      canvas = buildPaladinTorsoCanvas(tierKeyFromKnightItemId(itemId));
      break;
    }

    // -----------------------------------------------------------------------
    // UNIFIED HI-RES PALADIN LEGS WAIST GIRDLES (416, 421, 426, 437, 442)
    // -----------------------------------------------------------------------
    case 416:
    case 421:
    case 426:
    case 437:
    case 442: {
      canvas = buildPaladinLegsGirdleCanvas(tierKeyFromKnightItemId(itemId));
      break;
    }

    // Fallback cape canvas for generic inspection (live character uses drawAnimatedKnightCape)
    case 418:
    case 423:
    case 428:
    case 439:
    case 444: {
      const b = createTexelBuffer(12, 22);
      const p = METAL_TIERS[tierKeyFromKnightItemId(itemId)];
      b.chamferBox(1, 0, 10, 20, p.cloth, p.cloth, p.clothShade, 1);
      b.fill(8, 1, 3, 3, p.trimLit);
      canvas = b.toCanvas();
      break;
    }

    default:
      return null;
  }

  if (canvas) {
    knightPartCache.set(itemId, canvas);
  }
  return canvas;
}

/**
 * Idea 3: Subtle Animated Paladin Helmet Visor & Crest Shimmer.
 * Renders a living eye-slit gleam pulse and periodic crest/crown/halo starlight sparkles
 * anchored directly to the Head transform on both in-world characters and Live Avatars.
 */
export function drawAnimatedKnightHelmShimmer(
  ctx: CanvasRenderingContext2D,
  headTransform: { x: number; y: number; angleRad: number },
  headItemId: number | undefined,
  nowMs: number
): void {
  if (!isKnightHelmWearable(headItemId)) return;

  const t = Math.max(0, nowMs) * 0.001;
  // Core Paladin helm coordinates in head-local space are identical across all 5 tiers:
  // offsetX - pivotX = 1 - 19 = -18, baseY in head-local = (3 - H) + (H - 34) = -31.
  const visorY = -31 + 16; // -15
  const leftEyeX = -18 + 14; // -4
  const rightEyeX = -18 + 26; // +8
  const gemX = -18 + 20; // +2
  const gemY = -31 + 10; // -21

  ctx.save();
  ctx.translate(headTransform.x, headTransform.y);
  if (Math.abs(headTransform.angleRad) > 0.002) {
    ctx.rotate(headTransform.angleRad);
  }

  if (headItemId === 414) {
    // Copper: subtle warm forge ember flicker inside visor
    const pulse = 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.8));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(leftEyeX, visorY, 2, 1);
    ctx.fillRect(rightEyeX, visorY, 3, 1);
  } else if (headItemId === 419) {
    // Iron: focused crimson visor gleam pulse
    const pulse = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(t * 3.4));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(leftEyeX, visorY, 3, 1);
    ctx.fillRect(rightEyeX, visorY, 3, 1);
  } else if (headItemId === 424) {
    // Platinum: crisp azure visor pulse + periodic sapphire crown star glint
    const pulse = 0.4 + 0.42 * (0.5 + 0.5 * Math.sin(t * 3.8));
    ctx.globalAlpha = pulse * 0.55;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(leftEyeX - 1, visorY - 1, 5, 3);
    ctx.fillRect(rightEyeX - 1, visorY - 1, 6, 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(leftEyeX, visorY, 2, 1);
    ctx.fillRect(rightEyeX + 1, visorY, 2, 1);

    const glintCycle = (t * 0.65) % 1;
    if (glintCycle < 0.28) {
      const g = Math.sin((glintCycle / 0.28) * Math.PI);
      ctx.globalAlpha = g * 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gemX, gemY - 2, 1, 5);
      ctx.fillRect(gemX - 2, gemY, 5, 1);
    }
  } else if (headItemId === 435) {
    // Cosmonite: vibrant cyan plasma visor pulse + forehead nebula crystal & astral horn tip sparkles
    const pulse = 0.5 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4.6));
    ctx.globalAlpha = pulse * 0.5;
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(leftEyeX - 1, visorY - 1, 5, 3);
    ctx.fillRect(rightEyeX - 1, visorY - 1, 6, 3);
    ctx.globalAlpha = Math.min(1, pulse + 0.15);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(leftEyeX, visorY, 2, 1);
    ctx.fillRect(rightEyeX + 1, visorY, 3, 1);

    // Forehead diamond shimmer
    const gemPulse = 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5.2 + 1.1));
    ctx.globalAlpha = gemPulse;
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(gemX - 1, gemY - 1, 3, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gemX, gemY, 1, 1);

    // Alternating starlight glints on the twin Astral Horn tips
    const hornSpark = (t * 0.9) % 1;
    if (hornSpark < 0.35) {
      const s = Math.sin((hornSpark / 0.35) * Math.PI);
      const hx = Math.floor(t * 0.9) % 2 === 0 ? -10 : 11;
      const hy = -37;
      ctx.globalAlpha = s * 0.95;
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(hx, hy - 2, 1, 5);
      ctx.fillRect(hx - 2, hy, 5, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(hx, hy, 1, 1);
    }
  } else if (headItemId === 440) {
    // Divine: radiant golden-white visor glow + Sunburst crest shimmer + orbiting Sacred Halo radiance
    const pulse = 0.55 + 0.42 * (0.5 + 0.5 * Math.sin(t * 4.0));
    ctx.globalAlpha = pulse * 0.5;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(leftEyeX - 1, visorY - 1, 5, 3);
    ctx.fillRect(rightEyeX - 1, visorY - 1, 6, 3);
    ctx.globalAlpha = Math.min(1, pulse + 0.15);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(leftEyeX, visorY, 2, 1);
    ctx.fillRect(rightEyeX + 1, visorY, 3, 1);

    // Subtle floating halo glow bar & traveling sacred starlight spark along the halo ring
    const haloY = 3 - 48 + 3; // -42
    ctx.globalAlpha = 0.32 + 0.24 * (0.5 + 0.5 * Math.sin(t * 3.6));
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-8, haloY - 1, 18, 3);

    const haloTravel = Math.sin(t * 2.8) * 8;
    const sx = Math.round(1 + haloTravel);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx, haloY - 2, 1, 5);
    ctx.fillRect(sx - 2, haloY, 5, 1);

    // Sunburst forehead relic pulse
    const relicCycle = (t * 0.75 + 0.4) % 1;
    if (relicCycle < 0.34) {
      const r = Math.sin((relicCycle / 0.34) * Math.PI);
      ctx.globalAlpha = r * 0.92;
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(gemX, gemY - 2, 1, 5);
      ctx.fillRect(gemX - 2, gemY, 5, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gemX, gemY, 1, 1);
    }
  }

  ctx.restore();
}

/**
 * Animated medieval Paladin Knight Cape rendered behind the back arm & character torso.
 * Sways gracefully with wind, walking speed, and jump/fall air velocity, escalating in
 * trim, embroidery, and length across all 5 Paladin tiers.
 */
export function drawAnimatedKnightCape(
  ctx: CanvasRenderingContext2D,
  rig: KnightCapeRigInput,
  capeItemId: number,
  nowMs: number,
  vx: number,
  vy: number,
  grounded: boolean
): void {
  if (!isKnightCapeWearable(capeItemId)) return;

  const isCopper = capeItemId === 418;
  const isIron = capeItemId === 423;
  const isPlatinum = capeItemId === 428;
  const isCosmonite = capeItemId === 439;
  const isDivine = capeItemId === 444;
  const pal = METAL_TIERS[tierKeyFromKnightItemId(capeItemId)];

  const speedFactor = Math.min(1, Math.abs(vx) / 210);
  const airborneLift = !grounded ? (vy < 0 ? 4.5 : 8.5) : 0;
  const flutterA = Math.sin(nowMs * (0.0045 + speedFactor * 0.008));
  const flutterB = Math.cos(nowMs * (0.0065 + speedFactor * 0.011));

  ctx.save();
  ctx.translate(rig.torso.x, rig.torso.y);
  if (Math.abs(rig.torso.angleRad) > 0.002) {
    ctx.rotate(rig.torso.angleRad);
  }

  const collarY = -32;
  const capeLen = isCopper ? 35 : isIron ? 40 : isPlatinum ? 42 : isCosmonite ? 44 : 46;
  const segCount = 5;
  const segH = capeLen / segCount;

  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount;
    const sway =
      (speedFactor * 8.5 + airborneLift) * (t0 * t0) +
      (flutterA * 2.2 + flutterB * 1.4 * speedFactor) * t0;
    const widthPx = Math.round(
      (isCopper ? 14 : 15) + t0 * (isPlatinum || isCosmonite || isDivine ? 11 : 8)
    );
    const xLeft = Math.round((-15 - sway - t0 * 6) / 2) * 2;
    const yTop = Math.round((collarY + i * (segH - 1)) / 2) * 2;
    const hPx = Math.round((segH + 2) / 2) * 2;

    ctx.fillStyle = INK;
    ctx.fillRect(xLeft - 2, yTop - 2, widthPx + 4, hPx + 4);

    if (isDivine) {
      // Divine Paladin Seraphim Mantle: luminous ivory base, crimson center banner, double gold hem
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(xLeft, yTop, widthPx, hPx);
      ctx.fillStyle = pal.cloth;
      ctx.fillRect(xLeft + 4, yTop, Math.max(4, Math.round(widthPx * 0.4)), hPx);
      ctx.fillStyle = pal.trimLit;
      ctx.fillRect(xLeft, yTop, 2, hPx);
      ctx.fillRect(xLeft + widthPx - 2, yTop, 2, hPx);
      if (i === 0) {
        ctx.fillStyle = pal.trimLit;
        ctx.fillRect(xLeft, yTop, widthPx, 4);
      }
      if (i === segCount - 1) {
        ctx.fillStyle = pal.trim;
        ctx.fillRect(xLeft, yTop + hPx - 5, widthPx, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(xLeft + 2, yTop + hPx - 3, widthPx - 4, 1);
      }
    } else if (isCosmonite) {
      // Cosmonite Paladin Starlight Mantle: midnight indigo nebula cloak with cyan-violet border & twinkling stars
      ctx.fillStyle = pal.cloth;
      ctx.fillRect(xLeft, yTop, widthPx, hPx);
      ctx.fillStyle = pal.clothShade;
      ctx.fillRect(xLeft, yTop, Math.max(2, Math.round(widthPx * 0.35)), hPx);
      ctx.fillStyle = pal.trimLit;
      ctx.fillRect(xLeft, yTop, 2, hPx);
      if (i >= 1) {
        const starFlash = Math.sin(nowMs * 0.005 + i * 1.9) > 0;
        ctx.fillStyle = starFlash ? '#67e8f9' : '#e879f9';
        ctx.fillRect(xLeft + Math.round(widthPx * 0.55), yTop + 2, 2, 2);
      }
      if (i === segCount - 1) {
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(xLeft, yTop + hPx - 4, widthPx, 4);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(xLeft + 2, yTop + hPx - 2, widthPx - 4, 2);
      }
    } else {
      ctx.fillStyle = pal.cloth;
      ctx.fillRect(xLeft, yTop, widthPx, hPx);
      ctx.fillStyle = pal.clothShade;
      ctx.fillRect(xLeft, yTop, Math.max(2, Math.round(widthPx * 0.35)), hPx);

      if (isPlatinum) {
        if (i === 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(xLeft, yTop, widthPx, 4);
        }
        ctx.fillStyle = pal.trimLit;
        ctx.fillRect(xLeft, yTop, 2, hPx);
        if (i === segCount - 1) {
          ctx.fillStyle = pal.trimLit;
          ctx.fillRect(xLeft, yTop + hPx - 4, widthPx, 4);
        }
      } else if (isIron) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(xLeft, yTop, 2, hPx);
        if (i === segCount - 1) {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(xLeft, yTop + hPx - 3, widthPx, 3);
        }
      } else {
        // Copper Paladin Squire Cape: bronze trim edge & notched Paladin pennant tail
        ctx.fillStyle = pal.trimLit;
        ctx.fillRect(xLeft, yTop, 2, hPx);
        if (i === segCount - 1) {
          ctx.fillStyle = INK;
          ctx.fillRect(xLeft, yTop + hPx, 6, 4);
          ctx.fillRect(xLeft + widthPx - 6, yTop + hPx, 6, 4);
          ctx.fillStyle = pal.clothShade;
          ctx.fillRect(xLeft + 2, yTop + hPx - 2, 2, 4);
          ctx.fillRect(xLeft + widthPx - 4, yTop + hPx - 2, 2, 4);
        }
      }
    }
  }

  // Paladin shoulder clasp brooch attaching cape at back collar (-9, -32)
  ctx.fillStyle = INK;
  ctx.fillRect(-10, -34, 8, 6);
  ctx.fillStyle = isPlatinum || isCosmonite || isDivine ? pal.trimLit : pal.lit;
  ctx.fillRect(-8, -32, 4, 2);

  ctx.restore();
}

/**
 * Builds articulated hi-res 16x30 Paladin Sleeves, Layered Pauldrons & Cuffed Gauntlets
 * covering the bare arms whenever any Knight Torso (415/420/425/436/441) is equipped.
 */
export function getKnightArmCanvas(
  torsoId: number,
  front: boolean,
  variant: KnightHandVariant
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !isKnightArmorTorso(torsoId)) return null;
  const key = `${torsoId}:${front ? 'f' : 'b'}:${variant}`;
  const cached = knightArmCache.get(key);
  if (cached) return cached;

  const tierKey = tierKeyFromKnightItemId(torsoId);
  const rank = TIER_RANK[tierKey];
  const pal = METAL_TIERS[tierKey];
  const sleeveLit = front ? pal.lit : pal.mid;
  const sleeveBase = front ? pal.mid : pal.shade;
  const sleeveShade = front ? pal.shade : pal.deep;
  const trimCol = front ? pal.trimLit : pal.trim;
  const gauntBase = front ? pal.shade : pal.deep;
  const gauntLit = front ? pal.lit : pal.mid;

  const b = createHiResPixelBuffer(16, 30);

  const drawPaladinPauldron = (px: number, py: number) => {
    // Idea 2: Progressive Pauldron Silhouette (painted in true primary Material Color)
    if (tierKey === 'copper') {
      // Tier 1 Copper: Simple single-piece rounded copper shoulder cop
      b.chamferRect(px + 2, py + 2, 10, 7, sleeveBase, front ? pal.spec : sleeveLit, sleeveShade, 2);
      b.hline(px + 3, px + 10, py + 8, pal.deep);
      b.set(px + 4, py + 4, pal.spec);
      b.set(px + 9, py + 4, pal.spec);
    } else if (tierKey === 'iron' || tierKey === 'platinum') {
      // Tiers 2 & 3 (Iron & Platinum): Double-layered medieval articulated pauldron lames + dark seam + trim rivets
      b.chamferRect(px + 1, py + 1, 12, 6, sleeveBase, front ? pal.spec : sleeveLit, sleeveShade, 2);
      b.chamferRect(px + 1, py + 6, 12, 4, sleeveShade, sleeveBase, pal.deep, 1);
      // Idea 1: 1px dark-metal articulation seam between upper and lower pauldron lames
      b.hline(px + 2, px + 11, py + 6, pal.deep);
      b.hline(px + 2, px + 11, py + 9, trimCol);
      if (tierKey === 'platinum') {
        b.hline(px + 3, px + 10, py + 2, pal.spec);
        b.fill(px + 5, py + 3, 4, 2, trimCol);
      } else {
        b.set(px + 4, py + 3, trimCol);
        b.set(px + 9, py + 3, trimCol);
      }
    } else {
      // Tiers 4 & 5 (Cosmonite & Divine): Grand winged/flanged high-medieval pauldrons
      b.chamferRect(px, py, 14, 7, sleeveBase, front ? pal.spec : sleeveLit, sleeveShade, 2);
      b.chamferRect(px + 1, py + 6, 12, 4, sleeveShade, sleeveBase, pal.deep, 1);
      // Raised outer medieval haute-piece shoulder guard ridge
      b.fill(px + 1, py, 3, 5, front ? pal.spec : sleeveLit);
      b.hline(px + 2, px + 11, py + 6, pal.deep);
      b.hline(px + 2, px + 11, py + 9, trimCol);
      if (tierKey === 'cosmonite') {
        b.fill(px + 6, py + 2, 3, 3, '#22d3ee');
        b.set(px + 7, py + 2, '#ffffff');
      } else {
        b.hline(px + 3, px + 11, py + 2, '#ffffff');
        b.fill(px + 5, py + 3, 4, 2, '#ffffff');
      }
    }
  };

  const drawVambraceAndGauntlet = (
    ax: number,
    ay: number,
    armH: number,
    gx: number,
    gy: number,
    gw: number,
    gh: number
  ) => {
    // True material-color fluted medieval vambrace + Idea 1 dark articulation seam
    b.chamferRect(ax, ay, 11, armH, sleeveBase, sleeveLit, sleeveShade, 1);
    if (tierKey === 'copper') {
      b.stampFineMail(ax + 1, ay + 1, 9, 3, pal);
    } else if (front) {
      b.vline(ax + 2, ay + 1, ay + armH - 2, pal.spec);
      b.vline(ax + 7, ay + 1, ay + armH - 2, pal.deep);
    }
    // Cuffed Medieval Armored Gauntlet
    b.chamferRect(gx, gy, gw, gh, gauntBase, gauntLit, pal.deep, 2);
    b.hline(gx + 1, gx + gw - 2, gy, pal.deep); // Idea 1 wrist articulation seam
    b.hline(gx + 1, gx + gw - 2, gy + 1, rank >= 2 ? trimCol : gauntLit);
    // Articulated knuckle ridge
    b.fill(gx + 2, gy + Math.floor(gh * 0.48), Math.max(4, gw - 4), 3, gauntLit);
    if (front && rank >= 3) {
      b.set(gx + 3, gy + Math.floor(gh * 0.48), pal.spec);
    }
  };

  if (variant === 'strike') {
    drawPaladinPauldron(0, 0);
    drawVambraceAndGauntlet(1, 9, 8, 1, 16, 13, 12);
  } else if (variant === 'raise') {
    drawPaladinPauldron(0, 0);
    drawVambraceAndGauntlet(1, 9, 10, 1, 18, 12, 10);
  } else if (variant === 'swing_fwd') {
    drawPaladinPauldron(0, 0);
    drawVambraceAndGauntlet(2, 9, 10, 2, 18, 12, 10);
  } else if (variant === 'swing_back') {
    drawPaladinPauldron(2, 0);
    drawVambraceAndGauntlet(1, 9, 10, 1, 18, 12, 10);
  } else {
    drawPaladinPauldron(0, 0);
    drawVambraceAndGauntlet(1, 9, 10, 1, 18, 12, 10);
  }

  b.applyInkOutline(INK);
  const canvas = b.toCanvas();
  knightArmCache.set(key, canvas);
  return canvas;
}

/**
 * Composes 18x18 Medieval Greaves (416/421/426/437/442) and Medieval Sabatons (417/422/427/438/443)
 * in their true primary Material Color with 1px dark-metal articulation seams (Idea 1)
 * and progressive knee poleyn silhouettes (Idea 2).
 */
export function composeKnightLegFootCanvas(
  baseImg: HTMLCanvasElement,
  legsId: number | undefined,
  feetId: number | undefined,
  front: boolean,
  variant: KnightFootVariant
): HTMLCanvasElement {
  if (typeof document === 'undefined' || !isKnightArmorLegOrFoot(legsId, feetId)) {
    return baseImg;
  }
  const key = `${legsId ?? 0}:${feetId ?? 0}:${front ? 'f' : 'b'}:${variant}`;
  const cached = knightLegFootCache.get(key);
  if (cached) return cached;

  const pickTier = (id: number | undefined): { key: MetalTierKey; pal: MetalTierPalette } | null => {
    if (id === 416 || id === 417) return { key: 'copper', pal: METAL_TIERS.copper };
    if (id === 421 || id === 422) return { key: 'iron', pal: METAL_TIERS.iron };
    if (id === 426 || id === 427) return { key: 'platinum', pal: METAL_TIERS.platinum };
    if (id === 437 || id === 438) return { key: 'cosmonite', pal: METAL_TIERS.cosmonite };
    if (id === 442 || id === 443) return { key: 'divine', pal: METAL_TIERS.divine };
    return null;
  };

  const legInfo = pickTier(legsId);
  const footInfo = pickTier(feetId);
  const b = createHiResPixelBuffer(18, 18);

  if (legInfo) {
    const legPal = legInfo.pal;
    const rank = TIER_RANK[legInfo.key];
    const legH = variant === 'stand' ? 11 : 10;
    const legY = variant === 'land_crouch' ? 2 : 1;
    const legX = variant === 'stride_back' ? 3 : 1;
    const lit = front ? legPal.lit : legPal.mid;
    const base = front ? legPal.mid : legPal.shade;

    // True material-color fluted medieval greave shaft
    b.chamferRect(legX, legY, 12, legH, base, lit, legPal.deep, 1);
    if (legInfo.key === 'copper') {
      // Idea 2 Tier 1: Simple single-piece rounded copper knee cap over mail crease
      b.stampFineMail(legX + 1, legY + 1, 10, 3, legPal);
      b.chamferRect(legX + 2, legY + 2, 7, 4, lit, legPal.spec, legPal.shade, 1);
      b.hline(legX + 2, legX + 8, legY + 6, legPal.deep);
    } else if (rank <= 3) {
      // Idea 2 Tiers 2 & 3: Pointed double-lame medieval knee poleyn with dark seam & gold/brass trim
      b.chamferRect(legX + 2, legY + 1, 8, 5, lit, legPal.spec, legPal.shade, 2);
      b.hline(legX + 2, legX + 9, legY + 6, legPal.deep);
      b.hline(legX + 3, legX + 8, legY + 3, rank === 3 ? legPal.trimLit : legPal.spec);
    } else {
      // Idea 2 Tiers 4 & 5: Flanged grand high-medieval knee poleyn with jewel core
      b.chamferRect(legX + 1, legY + 1, 10, 6, lit, legPal.spec, legPal.shade, 2);
      b.hline(legX + 1, legX + 10, legY + 7, legPal.deep);
      b.hline(legX + 3, legX + 9, legY + 3, legPal.trimLit);
      b.set(legX + 6, legY + 3, legInfo.key === 'cosmonite' ? '#22d3ee' : '#ffffff');
    }
  }

  if (footInfo) {
    const footPal = footInfo.pal;
    const rank = TIER_RANK[footInfo.key];
    const lit = front ? footPal.lit : footPal.mid;
    const base = front ? footPal.mid : footPal.shade;
    const trim = front ? footPal.trimLit : footPal.trim;

    const fx = variant === 'stride_back' ? 1 : variant === 'stride_fwd' || variant === 'jump_tuck' ? 2 : 1;
    const fw = variant === 'stride_back' ? 14 : 15;
    const fh = variant === 'jump_tuck' ? 9 : 10;
    const fy = variant === 'jump_tuck' ? 6 : 7;

    // True material-color ankle cuff + articulated medieval Sabaton lames
    b.chamferRect(fx, fy - 2, Math.max(10, fw - 3), 5, base, lit, footPal.deep, 1);
    b.chamferRect(fx, fy, fw, fh, base, lit, footPal.deep, 2);
    // Idea 1: 1px dark-metal articulation seams across the sabaton ankle & toe lames
    b.hline(fx + 1, fx + fw - 4, fy, footPal.deep);
    b.vline(fx + fw - 5, fy + 2, fy + fh - 3, footPal.deep);
    b.vline(fx + fw - 4, fy + 2, fy + fh - 3, lit);
    // Heavy sole tread
    b.hline(fx + 1, fx + fw - 2, fy + fh - 2, footPal.deep);
    if (rank >= 2) {
      b.fill(fx + 2, fy + 1, 4, 2, trim);
    }
  }

  b.applyInkOutline(INK);
  const overlay = b.toCanvas();
  const combined = document.createElement('canvas');
  combined.width = baseImg.width;
  combined.height = baseImg.height;
  const cctx = combined.getContext('2d')!;
  cctx.imageSmoothingEnabled = false;
  cctx.drawImage(baseImg, 0, 0);
  cctx.drawImage(overlay, 0, 0);
  knightLegFootCache.set(key, combined);
  return combined;
}

/**
 * Dynamic 100% Pixel-Art Animated Aura Effects (IDs 429..434, 445..448):
 * Zero static body boxes or outline-box strokes; every aura renders crisp 2px-snapped
 * animated pixel fields, rings, helices, zigzags, and orbital motes coupled dynamically
 * to torso bob, stride cadence, and movement velocity (vx, vy) across 'behind' & 'front' passes.
 */
export function drawEquippedAuraEffect(
  ctx: CanvasRenderingContext2D,
  rig: KnightAuraRigInput,
  auraItemId: number | undefined,
  nowMs: number,
  pass: 'behind' | 'front'
): void {
  if (!isWearableAuraItem(auraItemId)) return;

  const t = Math.max(0, nowMs) * 0.001;
  const centerY = rig.torso.y - 16; // Mid-chest coupled live to torso bob & jump stretch
  const vx = rig.vx ?? 0;
  const vy = rig.vy ?? 0;
  const speedRatio = Math.min(1.2, Math.abs(vx) / 180);
  const airRatio = rig.grounded === false ? Math.min(1, Math.abs(vy) / 260) : 0;
  const trailStrength = Math.min(1, speedRatio + airRatio * 0.65);
  const trailDirY = rig.grounded === false ? -Math.sign(vy) * 4 * airRatio : 0;
  const prevSmoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  const snap = (v: number) => Math.round(v / 2) * 2;
  const px2 = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(snap(x), snap(y), w, h);
  };

  // Helper: Stepped pixel-art ring / ellipse points
  const drawPixelRing = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    steps: number,
    phase: number,
    colA: string,
    colB: string,
    tilt = 0,
    halfFilter: 'all' | 'back' | 'front' = 'all',
    dotW = 2,
    dotH = 2
  ) => {
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    for (let i = 0; i < steps; i++) {
      const a = phase + (i * Math.PI * 2) / steps;
      const depth = Math.sin(a);
      if (halfFilter === 'back' && depth >= 0) continue;
      if (halfFilter === 'front' && depth < 0) continue;
      const lx = Math.cos(a) * rx;
      const ly = depth * ry;
      const px = cx + lx * cosT - ly * sinT;
      const py = cy + lx * sinT + ly * cosT;
      px2(px - dotW * 0.5, py - dotH * 0.5, dotW, dotH, i % 2 === 0 ? colA : colB);
    }
  };

  // Helper: Crisp stepped pixel line (Bresenham-style 2px blocks, zero smooth stroke blur)
  const drawPixelSegment = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    col: string,
    size = 2
  ) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(2, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2));
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      px2(x0 + dx * u, y0 + dy * u, size, size, col);
    }
  };

  // Helper: Crisp 4-point pixel star flare
  const drawPixelStar4 = (x: number, y: number, coreCol: string, armCol: string) => {
    px2(x - 2, y, 6, 2, armCol);
    px2(x, y - 2, 2, 6, armCol);
    px2(x, y, 2, 2, coreCol);
  };

  // Helper: Velocity-coupled streaming pixel wake
  const drawMotionTrail = (colA: string, colB: string, count = 8) => {
    if (trailStrength < 0.08) return;
    for (let i = 0; i < count; i++) {
      const frac = (i + 1) / count;
      const dist = 12 + frac * (16 + 24 * trailStrength);
      const jitterY = Math.sin(t * 13 + i * 2.1) * 5;
      const tx = -dist;
      const ty = centerY - 14 + (i % 4) * 9 + trailDirY * frac + jitterY;
      ctx.globalAlpha = (1 - frac * 0.78) * Math.min(0.95, 0.36 + trailStrength * 0.64);
      px2(tx, ty, i % 2 === 0 ? 4 : 2, 2, i % 2 === 0 ? colA : colB);
    }
  };

  ctx.save();

  switch (auraItemId) {
    case 429: {
      // Ember Spark — Rising sinusoidal pixel flame tongues + glowing foot coal ring / Orbiting white-gold embers
      if (pass === 'behind') {
        drawMotionTrail('#fb923c', '#fef08a', 8);
        // Animated foot coal ring
        const pulse = 0.68 + Math.sin(t * 6.0) * 0.16;
        ctx.globalAlpha = pulse;
        drawPixelRing(0, -3, 22, 5, 14, t * 2.2, '#ea580c', '#fef08a', 0, 'all', 4, 2);
        // Rising sinusoidal pixel flame tongues behind flanks & back
        for (let i = 0; i < 9; i++) {
          const cycle = (t * 0.95 + i * 0.111) % 1;
          const x = Math.sin(i * 2.1 + t * 4.2) * (12 + (i % 3) * 5);
          const y = -4 - cycle * 66;
          const flameH = cycle < 0.45 ? 6 : 4;
          ctx.globalAlpha = 0.92 * (1 - cycle * 0.78);
          px2(x, y, 4, flameH, i % 3 === 0 ? '#c2410c' : i % 2 === 0 ? '#f97316' : '#fb923c');
          if (cycle < 0.6) px2(x, y + 2, 2, 2, '#fef08a');
        }
      } else {
        for (let i = 0; i < 10; i++) {
          const ang = t * 3.1 + (i * Math.PI * 2) / 10;
          const depth = Math.sin(ang);
          if (depth < -0.15) continue;
          const cycle = (t * 1.15 + i * 0.1) % 1;
          const x = Math.cos(ang) * (14 + (i % 3) * 4);
          const y = -4 - cycle * 64 + Math.sin(t * 5 + i) * 3;
          ctx.globalAlpha = Math.min(1, (1 - cycle) * 1.25);
          px2(x, y, 2, 2, i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fef08a' : '#fb923c');
        }
      }
      break;
    }

    case 430: {
      // Verdant Blossom — Twin weaving emerald pixel vine helices / Drifting cherry-pink petals & gold pollen motes
      if (pass === 'behind') {
        drawMotionTrail('#4ade80', '#f9a8d4', 8);
        ctx.globalAlpha = 0.7 + Math.sin(t * 3.4) * 0.14;
        drawPixelRing(0, -3, 22, 5, 14, -t * 1.6, '#15803d', '#4ade80', 0, 'all', 4, 2);
        // Twin weaving pixel vine helices climbing behind torso
        for (let strand = 0; strand < 2; strand++) {
          const offsetPhase = strand * Math.PI;
          for (let step = 0; step < 14; step++) {
            const frac = step / 13;
            const a = t * 2.6 + frac * Math.PI * 2.4 + offsetPhase;
            if (Math.sin(a) >= 0.25) continue;
            const vxPos = Math.cos(a) * (20 - frac * 4);
            const vyPos = -4 - frac * 62;
            ctx.globalAlpha = 0.85;
            px2(vxPos, vyPos, 4, 2, step % 3 === 0 ? '#22c55e' : '#16a34a');
            if (step % 4 === 0) px2(vxPos - 2, vyPos - 2, 2, 2, '#bbf7d0');
          }
        }
      } else {
        // Drifting cherry-pink blossom petals & gold pollen motes on front helix pass
        for (let i = 0; i < 12; i++) {
          const angle = t * 2.2 + i * ((Math.PI * 2) / 12);
          if (Math.sin(angle) < -0.1) continue;
          const x = Math.cos(angle) * 23;
          const y = centerY + Math.sin(t * 2.8 + i * 1.3) * 24;
          ctx.globalAlpha = 0.96;
          if (i % 3 === 0) {
            px2(x, y, 2, 2, '#fef08a');
            px2(x + 2, y + 2, 2, 2, '#ffffff');
          } else {
            px2(x, y, 3, 2, '#f9a8d4');
            px2(x + 2, y - 2, 2, 2, '#fbcfe8');
          }
        }
      }
      break;
    }

    case 431: {
      // Frostbite Mist — Spinning stepped cryo-pixel frost rings + swirling mist puffs (NO static boxes) / Descending 5px cross snowflakes
      if (pass === 'behind') {
        drawMotionTrail('#7dd3fc', '#ffffff', 8);
        // Spinning stepped cryo-pixel frost rings at ankles & mid-torso
        ctx.globalAlpha = 0.78;
        drawPixelRing(0, -3, 24, 5, 16, t * 2.4, '#0284c7', '#bae6fd', 0, 'all', 4, 2);
        ctx.globalAlpha = 0.65;
        drawPixelRing(0, centerY - 2, 25, 7, 14, -t * 1.9, '#38bdf8', '#e0f2fe', -0.18, 'back', 4, 2);
        // Swirling pixel-cluster mist puffs orbiting waist (organic 4-dot clusters, zero rectangles)
        for (let i = 0; i < 6; i++) {
          const a = t * 2.1 + (i * Math.PI * 2) / 6;
          const mx = Math.cos(a) * 22;
          const my = centerY + Math.sin(a * 1.5 + t) * 14;
          ctx.globalAlpha = 0.52 + Math.sin(t * 4 + i) * 0.16;
          px2(mx, my, 4, 2, '#7dd3fc');
          px2(mx + 2, my - 2, 4, 2, '#bae6fd');
        }
      } else {
        ctx.globalAlpha = 0.72;
        drawPixelRing(0, centerY - 2, 25, 7, 14, -t * 1.9, '#7dd3fc', '#ffffff', -0.18, 'front', 3, 2);
        for (let i = 0; i < 8; i++) {
          const cycle = (t * 0.75 + i * 0.125) % 1;
          const x = Math.sin(t * 2.4 + i * 2.1) * 23;
          const y = -68 + cycle * 66;
          ctx.globalAlpha = Math.min(1, Math.sin(cycle * Math.PI) * 1.15);
          drawPixelStar4(x, y, '#ffffff', '#7dd3fc');
        }
      }
      break;
    }

    case 432: {
      // Arcane Rune Halo — Rotating stepped-pixel arcane circle + corner glyphs / 4 orbiting 2-tone cyan/magenta pixel diamonds
      if (pass === 'behind') {
        drawMotionTrail('#22d3ee', '#c084fc', 8);
        ctx.globalAlpha = 0.78 + Math.sin(t * 4.2) * 0.14;
        drawPixelRing(0, -3, 23, 5, 14, t * 1.8, '#7e22ce', '#22d3ee', 0, 'all', 4, 2);
        // Rotating stepped-pixel arcane mandala circle behind torso
        for (let i = 0; i < 20; i++) {
          const a = t * 1.35 + (i * Math.PI * 2) / 20;
          const rx = Math.cos(a) * 26;
          const ry = centerY - 2 + Math.sin(a) * 26;
          ctx.globalAlpha = i % 5 === 0 ? 0.96 : 0.65;
          px2(
            rx - 1,
            ry - 1,
            i % 5 === 0 ? 4 : 2,
            i % 5 === 0 ? 4 : 2,
            i % 5 === 0 ? '#22d3ee' : '#c084fc'
          );
        }
      }
      for (let i = 0; i < 4; i++) {
        const a = t * 2.5 + (i * Math.PI) / 2;
        const depth = Math.sin(a);
        if ((pass === 'front' && depth < 0) || (pass === 'behind' && depth >= 0)) continue;
        const x = Math.cos(a) * 28;
        const y = centerY + depth * 8 + Math.sin(t * 3.4 + i) * 3;
        ctx.globalAlpha = pass === 'front' ? 1 : 0.65;
        // 2-tone cyan/magenta pixel diamond
        const outer = i % 2 === 0 ? '#c084fc' : '#22d3ee';
        px2(x - 2, y, 6, 2, outer);
        px2(x, y - 2, 2, 6, outer);
        px2(x, y, 2, 2, '#ffffff');
      }
      break;
    }

    case 433: {
      // Void Rift Distortion — Oscillating jagged purple/crimson pixel rift tears flanking torso (NO box) / Orbiting dark-core/magenta shards
      if (pass === 'behind') {
        // Glitch-stepped pixel afterimage flecks streaming behind movement
        drawMotionTrail('#a855f7', '#f43f5e', 10);
        if (trailStrength > 0.12) {
          ctx.globalAlpha = 0.45 * trailStrength;
          const ghostOff = -8 - trailStrength * 10;
          px2(ghostOff - 4, centerY - 24, 4, 8, '#312e81');
          px2(ghostOff + 2, centerY - 12, 4, 12, '#581c87');
          px2(ghostOff - 2, centerY + 4, 4, 8, '#a855f7');
        }
        ctx.globalAlpha = 0.8 + Math.sin(t * 6.0) * 0.14;
        drawPixelRing(0, -3, 24, 5, 14, -t * 2.5, '#312e81', '#d946ef', 0, 'all', 4, 2);
        // Jagged stepped pixel rift tears flanking waist & shoulders
        for (let side of [-1, 1]) {
          for (let seg = 0; seg < 4; seg++) {
            const ry = centerY - 22 + seg * 12 + Math.sin(t * 7 + seg) * 2;
            const zig = (Math.floor(t * 10 + seg + (side > 0 ? 1 : 0)) % 3) - 1;
            const rx = side * (22 + zig * 2);
            ctx.globalAlpha = 0.92;
            px2(rx, ry, 4, 4, '#1e1b4b');
            px2(rx + side * 2, ry - 2, 4, 2, side < 0 ? '#d946ef' : '#f43f5e');
            px2(rx - side * 2, ry + 2, 2, 4, '#a855f7');
          }
        }
      } else {
        for (let i = 0; i < 6; i++) {
          const a = t * 3.4 + i * ((Math.PI * 2) / 6);
          if (Math.sin(a) < 0) continue;
          const x = Math.cos(a) * 25;
          const y = centerY + Math.sin(t * 5.6 + i * 1.7) * 20;
          ctx.globalAlpha = 0.98;
          px2(x - 2, y - 2, 4, 4, '#1e1b4b');
          px2(x, y, 2, 2, i % 2 === 0 ? '#f43f5e' : '#f0abfc');
          px2(x + 2, y - 2, 2, 2, '#e879f9');
        }
      }
      break;
    }

    case 434: {
      // Celestial Starlight — Expanding/breathing stepped golden pixel halo behind head & torso ring / Orbiting 4-point pixel star flares
      if (pass === 'behind') {
        drawMotionTrail('#fde047', '#ffffff', 8);
        const breathR = 25 + Math.round(Math.sin(t * 3.4) * 2);
        ctx.globalAlpha = 0.8 + Math.sin(t * 4.0) * 0.14;
        drawPixelRing(0, -3, 24, 5, 14, t * 1.4, '#eab308', '#fef08a', 0, 'all', 4, 2);
        // Stepped golden astral ring & crown halo behind head
        drawPixelRing(0, centerY - 4, breathR, breathR, 18, t * 0.9, '#facc15', '#fef08a', 0, 'all', 2, 2);
        drawPixelRing(0, rig.torso.y - 46, 15, 4, 10, -t * 1.6, '#fde047', '#ffffff', 0, 'all', 3, 2);
      } else {
        for (let i = 0; i < 4; i++) {
          const a = t * 2.2 + (i * Math.PI) / 2;
          const depth = Math.sin(a);
          if (depth < -0.1) continue;
          const x = Math.cos(a) * 27;
          const y = centerY - 6 + depth * 8 - Math.cos(a) * 6;
          ctx.globalAlpha = 0.98;
          drawPixelStar4(x, y, '#ffffff', i % 2 === 0 ? '#fef08a' : '#fde047');
        }
      }
      break;
    }

    case 445: {
      // Thunderstorm Overcharge — Snapping stepped-pixel lightning zigzags down flanks / Flashing yellow-white plasma arc sparks
      const boltStep = Math.floor(t * 14);
      if (pass === 'behind') {
        drawMotionTrail('#38bdf8', '#fef08a', 10);
        ctx.globalAlpha = 0.82 + Math.sin(t * 14) * 0.16;
        drawPixelRing(0, -3, 25, 5, 14, t * 3.5, '#1d4ed8', '#38bdf8', 0, 'all', 4, 2);
        // Crisp stepped-pixel vertical lightning zigzags down left & right flanks
        for (const side of [-1, 1]) {
          let lx = side * 20;
          let ly = centerY - 34;
          for (let seg = 1; seg <= 4; seg++) {
            const zig = (((boltStep + seg * 7 + (side > 0 ? 3 : 0)) % 3) - 1) * 4;
            const nx = side * (20 + (seg % 2) * 4) + zig;
            const ny = centerY - 34 + seg * 14;
            drawPixelSegment(lx, ly, nx, ny, seg % 2 === 0 ? '#fef08a' : '#38bdf8', 2);
            lx = nx;
            ly = ny;
          }
        }
      } else {
        const arcY = centerY - 20 + ((boltStep * 13) % 34);
        const arcSide = boltStep % 2 === 0 ? 1 : -1;
        ctx.globalAlpha = 0.98;
        drawPixelSegment(arcSide * 10, arcY, arcSide * 18, arcY - 4, '#fef08a', 2);
        drawPixelSegment(arcSide * 18, arcY - 4, arcSide * 25, arcY + 2, '#ffffff', 2);
        px2(arcSide * 24, arcY + 2, 4, 2, '#38bdf8');
        // Foot charge sparks
        px2(arcSide * 14, -4, 4, 2, '#fef08a');
      }
      break;
    }

    case 446: {
      // Pixobyte Cyber-Matrix — Stepped pixel octagon barrier perimeter + pulsing brackets / Sweeping 2px cyan scanline + binary bits
      if (pass === 'behind') {
        drawMotionTrail('#22d3ee', '#e879f9', 9);
        const verts: Array<[number, number]> = [
          [-12, centerY - 36],
          [12, centerY - 36],
          [26, centerY - 18],
          [26, centerY + 16],
          [12, centerY + 30],
          [-12, centerY + 30],
          [-26, centerY + 16],
          [-26, centerY - 18],
        ];
        ctx.globalAlpha = 0.72 + Math.sin(t * 4.5) * 0.16;
        for (let i = 0; i < verts.length; i++) {
          const [ax, ay] = verts[i];
          const [bx, by] = verts[(i + 1) % verts.length];
          drawPixelSegment(ax, ay, bx, by, i % 2 === 0 ? '#06b6d4' : '#22d3ee', 2);
        }
        // Pulsing corner pixel brackets
        const brPulse = Math.round(Math.sin(t * 6) * 2);
        ctx.globalAlpha = 0.94;
        px2(-26 - brPulse, centerY - 36, 6, 2, '#e879f9');
        px2(-26 - brPulse, centerY - 36, 2, 6, '#e879f9');
        px2(20 + brPulse, centerY + 28, 6, 2, '#e879f9');
        px2(24 + brPulse, centerY + 24, 2, 6, '#e879f9');
      } else {
        const scanFrac = (t * 0.7) % 1;
        const scanY = centerY - 34 + scanFrac * 62;
        ctx.globalAlpha = 0.68;
        px2(-24, scanY, 48, 2, '#a5f3fc');
        for (let i = 0; i < 8; i++) {
          const dp = (t * 1.15 + i * 0.125) % 1;
          const x = -22 + ((i * 11) % 44);
          const y = centerY - 34 + dp * 64;
          ctx.globalAlpha = Math.sin(dp * Math.PI) * 0.95;
          px2(x, y, 2, i % 2 === 0 ? 4 : 2, i % 3 === 0 ? '#e879f9' : '#67e8f9');
        }
      }
      break;
    }

    case 447: {
      // Cosmonite Supernova — Stepped-pixel tilted twin planetary ring rear/front halves + twinkling nebula pixels + comet shards
      if (pass === 'behind') {
        drawMotionTrail('#67e8f9', '#a855f7', 9);
        // Twinkling cosmic nebula pixel field (no smooth gradient)
        for (let i = 0; i < 10; i++) {
          const a = t * 0.8 + (i * Math.PI * 2) / 10;
          const r = 16 + (i % 3) * 6;
          const tw = 0.45 + 0.45 * Math.sin(t * 5 + i * 1.7);
          ctx.globalAlpha = tw;
          px2(Math.cos(a) * r, centerY + Math.sin(a) * r, 2, 2, i % 2 === 0 ? '#818cf8' : '#a855f7');
        }
        ctx.globalAlpha = 0.9;
        drawPixelRing(0, centerY, 29, 9, 22, t * 1.4, '#67e8f9', '#22d3ee', -0.36, 'back', 2, 2);
        drawPixelRing(0, centerY, 29, 9, 22, -t * 1.2, '#c084fc', '#a855f7', 0.36, 'back', 2, 2);
      } else {
        ctx.globalAlpha = 0.94;
        drawPixelRing(0, centerY, 29, 9, 22, t * 1.4, '#67e8f9', '#e0f2fe', -0.36, 'front', 2, 2);
        drawPixelRing(0, centerY, 29, 9, 22, -t * 1.2, '#e879f9', '#c084fc', 0.36, 'front', 2, 2);
        for (const tilt of [-0.36, 0.36]) {
          const orbitAng = (t * (tilt < 0 ? 2.4 : -2.1) + (tilt < 0 ? 0 : 2.2)) % (Math.PI * 2);
          if (Math.sin(orbitAng) >= -0.1) {
            const lx = Math.cos(orbitAng) * 29;
            const ly = Math.sin(orbitAng) * 9;
            const ox = lx * Math.cos(tilt) - ly * Math.sin(tilt);
            const oy = centerY + lx * Math.sin(tilt) + ly * Math.cos(tilt);
            px2(ox - 2, oy - 2, 4, 4, tilt < 0 ? '#22d3ee' : '#e879f9');
            px2(ox, oy, 2, 2, '#ffffff');
          }
        }
      }
      break;
    }

    case 448: {
      // Divinium Seraphim — Animated shimmering pixel sun-rays + rotating crown halo / Ascending golden cross-sparkles
      if (pass === 'behind') {
        drawMotionTrail('#fef08a', '#ffffff', 9);
        // Shimmering pixel sun-ray columns pulsing cleanly behind character
        ctx.globalAlpha = 0.34 + Math.sin(t * 3.5) * 0.1;
        for (const [rx, rw, rh, col] of [
          [-16, 4, 70, '#facc15'],
          [-4, 8, 78, '#fef08a'],
          [12, 4, 68, '#facc15'],
        ] as const) {
          for (let py = -6; py >= -rh; py -= 4) {
            px2(rx, py, rw, 2, py % 8 === 0 ? '#ffffff' : col);
          }
        }
        // Consecrated ground seal ring + rotating crown halo pixels behind head
        ctx.globalAlpha = 0.88;
        drawPixelRing(0, -3, 25, 5, 14, t * 1.5, '#b45309', '#fef08a', 0, 'all', 4, 2);
        drawPixelRing(0, rig.torso.y - 44, 18, 18, 14, -t * 1.4, '#fef08a', '#ffffff', 0, 'all', 2, 2);
      } else {
        for (let i = 0; i < 8; i++) {
          const cycle = (t * 0.85 + i * 0.125) % 1;
          const ang = t * 1.8 + i * ((Math.PI * 2) / 8);
          const x = Math.cos(ang) * 23;
          const y = -4 - cycle * 68;
          ctx.globalAlpha = Math.sin(cycle * Math.PI);
          drawPixelStar4(x, y, '#ffffff', '#fef08a');
        }
      }
      break;
    }
  }

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmoothing;
}

// ============================================================================
// 30x30 CATALOG / INVENTORY / STORE ICONS FOR KNIGHT SETS, AURAS & SWORDS (414..453)
// ============================================================================

function px30(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= 30 || iy < 0 || iy >= 30) return;
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, 1, 1);
}

function rect30(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(30, Math.round(x + w));
  const y1 = Math.min(30, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function bevel30(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  hi: string,
  sh: string,
  out: string
) {
  rect30(ctx, x, y, w, h, out);
  if (w <= 2 || h <= 2) {
    rect30(ctx, x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), base);
    return;
  }
  rect30(ctx, x + 1, y + 1, w - 2, h - 2, base);
  rect30(ctx, x + 1, y + 1, w - 2, 1, hi);
  rect30(ctx, x + 1, y + 1, 1, h - 2, hi);
  rect30(ctx, x + 1, y + h - 2, w - 2, 1, sh);
  rect30(ctx, x + w - 2, y + 1, 1, h - 2, sh);
}

export function drawKnightAuraCatalogIcon30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  out: string = INK
): boolean {
  const getTier = (id: number): MetalTierPalette => {
    if (id <= 418 || id === 449) return METAL_TIERS.copper;
    if (id <= 423 || id === 450) return METAL_TIERS.iron;
    if (id <= 428 || id === 451) return METAL_TIERS.platinum;
    if ((id >= 435 && id <= 439) || id === 452) return METAL_TIERS.cosmonite;
    return METAL_TIERS.divine;
  };

  switch (itemId) {
    // --- MATERIAL-TRUE FLAT-TOPPED MEDIEVAL CRUSADER GREATHELMS (414, 419, 424, 435, 440) ---
    case 414:
    case 419:
    case 424:
    case 435:
    case 440: {
      const p = getTier(itemId);
      const tierKey = tierKeyFromKnightItemId(itemId);
      const rank = TIER_RANK[tierKey];

      // Progressive rear plumes, horns, wings & floating halo
      if (itemId === 419) {
        bevel30(ctx, 7, 2, 12, 4, p.cloth, '#ef4444', p.clothShade, out);
      } else if (itemId === 424) {
        bevel30(ctx, 6, 1, 14, 5, '#38bdf8', '#ffffff', p.cloth, out);
        bevel30(ctx, 2, 10, 4, 8, p.trimLit, '#ffffff', p.trim, out);
        bevel30(ctx, 24, 10, 4, 8, p.trimLit, '#ffffff', p.trim, out);
      } else if (itemId === 435) {
        bevel30(ctx, 2, 2, 5, 9, p.mid, p.lit, p.deep, out);
        bevel30(ctx, 23, 2, 5, 9, p.mid, p.lit, p.deep, out);
        rect30(ctx, 3, 3, 2, 3, '#22d3ee');
        rect30(ctx, 25, 3, 2, 3, '#22d3ee');
      } else if (itemId === 440) {
        bevel30(ctx, 7, 1, 16, 3, '#fef08a', '#ffffff', p.shade, out);
        bevel30(ctx, 1, 8, 5, 11, '#ffffff', '#ffffff', p.shade, out);
        bevel30(ctx, 24, 8, 5, 11, '#ffffff', '#ffffff', p.shade, out);
      }

      // Material-true flat-topped Medieval Crusader Greathelm shell + chainmail aventail
      bevel30(ctx, 6, 5, 18, 17, p.mid, p.spec, p.shade, out);
      rect30(ctx, 8, 6, 14, 2, p.spec);
      rect30(ctx, 7, 8, 16, 1, p.deep); // Idea 1 crown articulation seam
      bevel30(ctx, 7, 22, 16, 6, p.mailLit, p.lit, p.mailDark, out);
      for (let cy = 23; cy <= 26; cy++) {
        for (let cx = 8; cx <= 21; cx += 2) {
          px30(ctx, cx + (cy & 1), cy, p.mailDark);
        }
      }

      // Medieval brow band + dark T-visor slit + nasal cross
      rect30(ctx, 7, 10, 16, 2, rank >= 2 ? p.trimLit : p.lit);
      rect30(ctx, 8, 12, 14, 3, out);
      rect30(ctx, 13, 14, 4, 6, out);
      rect30(ctx, 14, 9, 2, 11, rank >= 2 ? p.trimLit : p.spec);

      const eyeCol =
        itemId === 414
          ? '#fb923c'
          : itemId === 419
            ? '#f87171'
            : itemId === 424
              ? '#38bdf8'
              : itemId === 435
                ? '#22d3ee'
                : '#fef08a';
      rect30(ctx, 10, 13, 2, 1, eyeCol);
      rect30(ctx, 18, 13, 2, 1, eyeCol);

      // Cheek breathing holes
      px30(ctx, 9, 17, out);
      px30(ctx, 11, 17, out);
      px30(ctx, 18, 17, out);
      px30(ctx, 20, 17, out);

      if (rank >= 3) {
        rect30(ctx, 13, 7, 4, 4, out);
        rect30(ctx, 14, 8, 2, 2, itemId === 435 ? '#22d3ee' : '#38bdf8');
        px30(ctx, 14, 8, '#ffffff');
      }
      return true;
    }

    // --- MATERIAL-TRUE MEDIEVAL TORSOS (415, 420, 425, 436, 441) ---
    case 415:
    case 420:
    case 425:
    case 436:
    case 441: {
      const p = getTier(itemId);
      const rank = TIER_RANK[tierKeyFromKnightItemId(itemId)];
      // Material-color Pauldrons + Vambraces
      for (const sx of [2, 22]) {
        bevel30(ctx, sx, 4, 6, 7, p.mid, p.spec, p.shade, out);
        rect30(ctx, sx + 1, 8, 4, 1, p.deep);
        if (rank >= 2) rect30(ctx, sx + 1, 9, 4, 1, p.trimLit);
        bevel30(ctx, sx, 11, 6, 10, p.shade, p.lit, p.deep, out);
      }
      // Full Material-Color Sculpted Medieval Breastplate + Gorget
      bevel30(ctx, 7, 3, 16, 17, p.mid, p.spec, p.shade, out);
      rect30(ctx, 11, 2, 8, 2, p.spec);
      rect30(ctx, 8, 13, 14, 1, p.deep); // Idea 1 plackart articulation seam
      // Progressive medieval chest cross
      rect30(ctx, 14, 5, 2, 11, rank >= 2 ? p.trimLit : p.spec);
      rect30(ctx, 10, 8, 10, 2, rank >= 2 ? p.trimLit : p.spec);
      if (rank >= 3) {
        rect30(ctx, 13, 7, 4, 4, itemId === 436 ? '#22d3ee' : '#38bdf8');
        px30(ctx, 14, 7, '#ffffff');
      }
      // Heavy Medieval Belt + Buckle + Hanging Tabard
      bevel30(ctx, 7, 19, 16, 4, p.deep, p.shade, out, out);
      bevel30(ctx, 12, 19, 6, 4, rank >= 2 ? p.trimLit : p.lit, '#ffffff', p.trim, out);
      bevel30(ctx, 10, 23, 10, 5, p.cloth, p.cloth, p.clothShade, out);
      if (rank >= 2) rect30(ctx, 14, 24, 2, 3, p.trimLit);
      return true;
    }

    // --- MATERIAL-TRUE MEDIEVAL LEGS (416, 421, 426, 437, 442) ---
    case 416:
    case 421:
    case 426:
    case 437:
    case 442: {
      const p = getTier(itemId);
      const rank = TIER_RANK[tierKeyFromKnightItemId(itemId)];
      bevel30(ctx, 6, 3, 18, 6, p.deep, p.lit, out, out);
      bevel30(ctx, 12, 3, 6, 5, rank >= 2 ? p.trimLit : p.lit, '#ffffff', p.trim, out);
      bevel30(ctx, 6, 8, 8, 18, p.mid, p.spec, p.shade, out);
      bevel30(ctx, 16, 8, 8, 18, p.mid, p.lit, p.deep, out);
      // Progressive Medieval Knee Poleyns
      bevel30(ctx, 7, 14, 6, 6, p.lit, p.spec, p.shade, out);
      bevel30(ctx, 17, 14, 6, 6, p.lit, p.spec, p.shade, out);
      rect30(ctx, 13, 8, 4, 8, p.cloth);
      if (rank >= 2) {
        rect30(ctx, 8, 16, 4, 1, p.trimLit);
        rect30(ctx, 18, 16, 4, 1, p.trimLit);
      }
      return true;
    }

    // --- MATERIAL-TRUE MEDIEVAL FEET (417, 422, 427, 438, 443) ---
    case 417:
    case 422:
    case 427:
    case 438:
    case 443: {
      const p = getTier(itemId);
      const rank = TIER_RANK[tierKeyFromKnightItemId(itemId)];
      for (const [bx, dir] of [
        [2, -1],
        [15, 1],
      ] as const) {
        bevel30(ctx, bx + 2, 7, 9, 7, p.mid, p.spec, p.shade, out);
        bevel30(ctx, bx + (dir === -1 ? 0 : 1), 13, 12, 10, p.mid, p.lit, p.deep, out);
        rect30(ctx, bx, 22, 13, 4, out);
        rect30(ctx, bx + 1, 23, 11, 2, p.deep);
        if (rank >= 2) {
          rect30(ctx, bx + 3, 14, 5, 2, p.trimLit);
        }
      }
      return true;
    }

    // --- MEDIEVAL CAPES (418, 423, 428, 439, 444) ---
    case 418:
    case 423:
    case 428:
    case 439:
    case 444: {
      const p = getTier(itemId);
      const bodyCol = itemId === 444 ? '#fffbeb' : p.cloth;
      const shadeCol = itemId === 444 ? '#b91c1c' : p.clothShade;
      bevel30(ctx, 6, 4, 18, 6, bodyCol, bodyCol, shadeCol, out);
      bevel30(ctx, 4, 9, 22, 16, bodyCol, bodyCol, shadeCol, out);
      rect30(ctx, 10, 10, 3, 13, shadeCol);
      rect30(ctx, 18, 11, 3, 12, shadeCol);
      bevel30(ctx, 5, 4, 5, 5, p.trimLit, p.spec, p.trim, out);
      bevel30(ctx, 20, 4, 5, 5, p.trimLit, p.spec, p.trim, out);
      if (itemId === 418) {
        ctx.clearRect(7, 22, 3, 4);
        ctx.clearRect(14, 21, 3, 5);
        ctx.clearRect(21, 22, 2, 4);
      } else if (itemId === 423) {
        rect30(ctx, 5, 22, 20, 2, '#e2e8f0');
      } else if (itemId === 439) {
        px30(ctx, 12, 14, '#67e8f9');
        px30(ctx, 17, 17, '#e879f9');
        rect30(ctx, 5, 21, 20, 3, p.trimLit);
      } else {
        rect30(ctx, 7, 5, 16, 3, itemId === 444 ? p.trimLit : '#ffffff');
        rect30(ctx, 5, 21, 20, 3, p.trimLit);
      }
      return true;
    }

    // --- WEARABLE AURAS (429..434, 445..448) ---
    case 429: {
      bevel30(ctx, 7, 19, 16, 7, '#ea580c', '#fb923c', '#7c2d12', out);
      bevel30(ctx, 10, 14, 10, 9, '#f97316', '#fef08a', '#c2410c', out);
      bevel30(ctx, 12, 8, 6, 8, '#fef08a', '#ffffff', '#f97316', out);
      for (const [sx, sy] of [
        [6, 11],
        [22, 10],
        [9, 5],
        [20, 6],
      ]) {
        rect30(ctx, sx, sy, 3, 3, '#fef08a');
        px30(ctx, sx + 1, sy + 1, '#ffffff');
      }
      return true;
    }
    case 430: {
      bevel30(ctx, 6, 17, 18, 8, '#16a34a', '#4ade80', '#14532d', out);
      bevel30(ctx, 10, 7, 10, 10, '#22c55e', '#86efac', '#15803d', out);
      for (const [lx, ly, col] of [
        [6, 9, '#4ade80'],
        [21, 10, '#4ade80'],
        [14, 4, '#f9a8d4'],
        [8, 15, '#fde047'],
        [20, 16, '#f9a8d4'],
      ] as const) {
        rect30(ctx, lx, ly, 3, 3, out);
        rect30(ctx, lx + 1, ly + 1, 2, 2, col);
      }
      return true;
    }
    case 431: {
      bevel30(ctx, 5, 19, 20, 7, '#0284c7', '#bae6fd', '#0c4a6e', out);
      rect30(ctx, 13, 4, 4, 16, out);
      rect30(ctx, 7, 10, 16, 4, out);
      rect30(ctx, 14, 5, 2, 14, '#e0f2fe');
      rect30(ctx, 8, 11, 14, 2, '#e0f2fe');
      rect30(ctx, 12, 9, 6, 6, '#38bdf8');
      rect30(ctx, 14, 11, 2, 2, '#ffffff');
      return true;
    }
    case 432: {
      bevel30(ctx, 5, 5, 20, 20, '#3b0764', '#a855f7', '#1e1b4b', out);
      rect30(ctx, 8, 8, 14, 14, '#1e1b4b');
      rect30(ctx, 13, 3, 4, 4, '#22d3ee');
      rect30(ctx, 13, 23, 4, 4, '#22d3ee');
      rect30(ctx, 3, 13, 4, 4, '#c084fc');
      rect30(ctx, 23, 13, 4, 4, '#c084fc');
      rect30(ctx, 12, 12, 6, 6, '#22d3ee');
      rect30(ctx, 14, 14, 2, 2, '#ffffff');
      return true;
    }
    case 433: {
      bevel30(ctx, 6, 5, 18, 20, '#312e81', '#d946ef', '#090d16', out);
      rect30(ctx, 10, 8, 10, 14, '#090d16');
      rect30(ctx, 12, 10, 6, 10, '#f43f5e');
      rect30(ctx, 13, 12, 4, 6, '#1e1b4b');
      rect30(ctx, 4, 9, 4, 3, '#e879f9');
      rect30(ctx, 22, 18, 4, 3, '#e879f9');
      return true;
    }
    case 434: {
      bevel30(ctx, 6, 19, 18, 7, '#eab308', '#fef08a', '#a16207', out);
      rect30(ctx, 13, 3, 4, 18, out);
      rect30(ctx, 6, 10, 18, 4, out);
      rect30(ctx, 14, 4, 2, 16, '#fef08a');
      rect30(ctx, 7, 11, 16, 2, '#fef08a');
      rect30(ctx, 11, 8, 8, 8, '#facc15');
      rect30(ctx, 13, 10, 4, 4, '#ffffff');
      px30(ctx, 7, 6, '#e0f2fe');
      px30(ctx, 22, 6, '#e0f2fe');
      return true;
    }
    case 445: {
      // Thunderstorm Overcharge Aura — Lightning Bolt & Electric Plasma Seal
      bevel30(ctx, 6, 20, 18, 6, '#1d4ed8', '#38bdf8', '#0f172a', out);
      rect30(ctx, 13, 3, 7, 10, out);
      rect30(ctx, 10, 11, 9, 11, out);
      rect30(ctx, 14, 4, 5, 8, '#38bdf8');
      rect30(ctx, 12, 11, 5, 9, '#fef08a');
      rect30(ctx, 14, 6, 3, 6, '#ffffff');
      px30(ctx, 7, 8, '#fef08a');
      px30(ctx, 22, 15, '#38bdf8');
      return true;
    }
    case 446: {
      // Pixobyte Cyber-Matrix Aura — Hex Hologram Shield & Matrix Bits
      bevel30(ctx, 5, 5, 20, 20, '#083344', '#22d3ee', '#020617', out);
      rect30(ctx, 8, 8, 14, 14, '#042f2e');
      rect30(ctx, 6, 14, 18, 2, '#67e8f9');
      rect30(ctx, 10, 9, 2, 5, '#e879f9');
      rect30(ctx, 18, 11, 2, 6, '#22d3ee');
      rect30(ctx, 14, 17, 2, 4, '#22d3ee');
      rect30(ctx, 5, 5, 4, 2, '#e879f9');
      rect30(ctx, 21, 23, 4, 2, '#e879f9');
      return true;
    }
    case 447: {
      // Cosmonite Supernova Aura — Orbital Planetary Rings & Nebula Core
      bevel30(ctx, 4, 12, 22, 7, '#312e81', '#67e8f9', '#09071a', out);
      bevel30(ctx, 9, 6, 12, 18, '#4f46e5', '#a5b4fc', '#1e1b4b', out);
      rect30(ctx, 12, 12, 6, 6, '#22d3ee');
      rect30(ctx, 14, 14, 2, 2, '#ffffff');
      rect30(ctx, 4, 14, 22, 2, '#67e8f9');
      px30(ctx, 6, 8, '#e879f9');
      px30(ctx, 23, 21, '#67e8f9');
      return true;
    }
    case 448: {
      // Divinium Seraphim Aura — Sacred Golden Barrier Seal & Light Pillar
      bevel30(ctx, 5, 20, 20, 6, '#b45309', '#fef08a', '#78350f', out);
      rect30(ctx, 11, 3, 8, 19, out);
      rect30(ctx, 12, 4, 6, 17, '#facc15');
      rect30(ctx, 14, 4, 2, 17, '#ffffff');
      rect30(ctx, 6, 9, 18, 3, '#fef08a');
      rect30(ctx, 10, 6, 10, 8, '#fde047');
      rect30(ctx, 13, 8, 4, 4, '#ffffff');
      return true;
    }

    // --- 5 WEARABLE PALADIN KNIGHT SWORDS (449..453) — Tall Vertical Upright Blades ---
    case 449:
    case 450:
    case 451:
    case 452:
    case 453: {
      const p = getTier(itemId);
      const tierKey = tierKeyFromKnightItemId(itemId);
      const rank = TIER_RANK[tierKey];
      const tipY = rank >= 5 ? 0 : rank >= 3 ? 1 : 2;
      const bladeBottomY = 19;
      const edgeLit =
        itemId === 452 ? '#67e8f9' : itemId === 453 ? '#ffffff' : p.spec;
      const edgeMid =
        itemId === 452 ? p.lit : itemId === 453 ? '#fef08a' : p.lit;
      const edgeShade =
        itemId === 452 ? p.shade : itemId === 453 ? '#f59e0b' : p.shade;
      const fullerCol =
        itemId === 452 ? '#22d3ee' : itemId === 453 ? '#facc15' : p.deep;

      // Crisp outer silhouette around tall vertical spear-point blade
      rect30(ctx, 14, tipY, 2, 2, out);
      rect30(ctx, 13, tipY + 1, 4, 2, out);
      rect30(ctx, 12, tipY + 3, 6, bladeBottomY - tipY - 2, out);
      // Inner blade bevel & central fuller groove
      rect30(ctx, 14, tipY + 1, 2, 2, '#ffffff');
      rect30(ctx, 13, tipY + 3, 2, bladeBottomY - tipY - 3, edgeLit);
      rect30(ctx, 15, tipY + 3, 2, bladeBottomY - tipY - 3, edgeMid);
      rect30(ctx, 16, tipY + 4, 1, bladeBottomY - tipY - 4, edgeShade);
      // Central fuller groove (and glowing runes on Cosmonite & Divine)
      rect30(ctx, 14, tipY + 5, 2, bladeBottomY - tipY - 7, fullerCol);
      if (itemId === 452 || itemId === 453) {
        px30(ctx, 14, tipY + 6, '#ffffff');
        px30(ctx, 15, tipY + 10, '#ffffff');
        px30(ctx, 14, tipY + 14, '#ffffff');
      }

      // Escalating Paladin Crossguard (wider & winged on higher tiers)
      const guardHalf = rank === 1 ? 5 : rank === 2 ? 6 : rank === 3 ? 7 : rank === 4 ? 8 : 9;
      bevel30(
        ctx,
        15 - guardHalf,
        19,
        guardHalf * 2,
        4,
        p.trim,
        p.trimLit,
        p.deep,
        out
      );
      if (rank >= 3) {
        // Upturned Paladin quillon wingtips
        bevel30(ctx, 15 - guardHalf - 1, 17, 3, 4, p.trimLit, '#ffffff', p.trim, out);
        bevel30(ctx, 15 + guardHalf - 2, 17, 3, 4, p.trimLit, '#ffffff', p.trim, out);
      }
      // Central guard gem
      rect30(ctx, 14, 20, 2, 2, itemId === 451 ? '#38bdf8' : itemId === 452 ? '#22d3ee' : itemId === 453 ? '#ffffff' : p.spec);

      // Wrapped grip & ornate Paladin pommel
      bevel30(ctx, 13, 22, 4, 5, p.cloth, p.trim, p.clothShade, out);
      bevel30(ctx, 12, 26, 6, 4, p.trim, p.trimLit, p.deep, out);
      rect30(ctx, 14, 27, 2, 2, itemId === 452 ? '#67e8f9' : itemId === 453 ? '#fef08a' : p.spec);
      return true;
    }
  }

  return false;
}

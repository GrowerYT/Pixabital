import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';
import { ITEM_IDS } from './catalogIds.ts';

const INK = THEME.ink.outline; // '#151b26'

export type SciFiHandVariant = 'rest' | 'swing_fwd' | 'swing_back' | 'strike' | 'raise';
export type SciFiFootVariant = 'stand' | 'stride_fwd' | 'stride_back' | 'jump_tuck' | 'land_crouch';

export type SciFiSetKey = 'biohazard' | 'cyber_op' | 'titan_exo' | 'marine';

export interface SciFiWearableLocalizationSpec {
  itemId: number;
  slot: 'head' | 'torso' | 'back' | 'legs' | 'feet';
  bodyPart: 'head' | 'torso' | 'back' | 'legs' | 'feet';
  parentPart: 'head' | 'torso' | 'feet';
  layer: 'behind_torso' | 'on_torso' | 'on_feet' | 'on_head';
  offsetX: number;
  offsetY: number;
  pivotX: number;
  pivotY: number;
  extraTopClearancePx: number;
}

export const SCI_FI_WEARABLE_LOCALIZATION: Record<number, SciFiWearableLocalizationSpec> = {
  // --- Bio-Hazard Protective Suit Set (454..458) ---
  [ITEM_IDS.WEAR_BIOHAZARD_HOOD]: {
    itemId: ITEM_IDS.WEAR_BIOHAZARD_HOOD,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 40,
    extraTopClearancePx: 8,
  },
  [ITEM_IDS.WEAR_BIOHAZARD_SUIT]: {
    itemId: ITEM_IDS.WEAR_BIOHAZARD_SUIT,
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
  [ITEM_IDS.WEAR_BIOHAZARD_TROUSERS]: {
    itemId: ITEM_IDS.WEAR_BIOHAZARD_TROUSERS,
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
  [ITEM_IDS.WEAR_BIOHAZARD_BOOTS]: {
    itemId: ITEM_IDS.WEAR_BIOHAZARD_BOOTS,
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
  [ITEM_IDS.WEAR_BIOHAZARD_TANK]: {
    itemId: ITEM_IDS.WEAR_BIOHAZARD_TANK,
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

  // --- Cybernetic Operative Set (459..463) ---
  [ITEM_IDS.WEAR_CYBER_OP_HELM]: {
    itemId: ITEM_IDS.WEAR_CYBER_OP_HELM,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 40,
    extraTopClearancePx: 10,
  },
  [ITEM_IDS.WEAR_CYBER_OP_ARMOR]: {
    itemId: ITEM_IDS.WEAR_CYBER_OP_ARMOR,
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
  [ITEM_IDS.WEAR_CYBER_OP_GREAVES]: {
    itemId: ITEM_IDS.WEAR_CYBER_OP_GREAVES,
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
  [ITEM_IDS.WEAR_CYBER_OP_BOOTS]: {
    itemId: ITEM_IDS.WEAR_CYBER_OP_BOOTS,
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
  [ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG]: {
    itemId: ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG,
    slot: 'back',
    bodyPart: 'back',
    parentPart: 'torso',
    layer: 'behind_torso',
    offsetX: -12,
    offsetY: -22,
    pivotX: 20,
    pivotY: 16,
    extraTopClearancePx: 0,
  },

  // --- Titan Exoskeleton Set (464..468) ---
  [ITEM_IDS.WEAR_TITAN_DOME_HELM]: {
    itemId: ITEM_IDS.WEAR_TITAN_DOME_HELM,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 40,
    extraTopClearancePx: 9,
  },
  [ITEM_IDS.WEAR_TITAN_EXO_CHASSIS]: {
    itemId: ITEM_IDS.WEAR_TITAN_EXO_CHASSIS,
    slot: 'torso',
    bodyPart: 'torso',
    parentPart: 'torso',
    layer: 'on_torso',
    offsetX: 0,
    offsetY: 0,
    pivotX: 20,
    pivotY: 36,
    extraTopClearancePx: 0,
  },
  [ITEM_IDS.WEAR_TITAN_HYDRAULIC_LEGS]: {
    itemId: ITEM_IDS.WEAR_TITAN_HYDRAULIC_LEGS,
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
  [ITEM_IDS.WEAR_TITAN_SABATONS]: {
    itemId: ITEM_IDS.WEAR_TITAN_SABATONS,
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
  [ITEM_IDS.WEAR_TITAN_FUSION_CORE]: {
    itemId: ITEM_IDS.WEAR_TITAN_FUSION_CORE,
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

  // --- Interstellar Marine Set (469..473) ---
  [ITEM_IDS.WEAR_MARINE_HELMET]: {
    itemId: ITEM_IDS.WEAR_MARINE_HELMET,
    slot: 'head',
    bodyPart: 'head',
    parentPart: 'head',
    layer: 'on_head',
    offsetX: 1,
    offsetY: 3,
    pivotX: 19,
    pivotY: 40,
    extraTopClearancePx: 8,
  },
  [ITEM_IDS.WEAR_MARINE_CHESTPLATE]: {
    itemId: ITEM_IDS.WEAR_MARINE_CHESTPLATE,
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
  [ITEM_IDS.WEAR_MARINE_GREAVES]: {
    itemId: ITEM_IDS.WEAR_MARINE_GREAVES,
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
  [ITEM_IDS.WEAR_MARINE_BOOTS]: {
    itemId: ITEM_IDS.WEAR_MARINE_BOOTS,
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
  [ITEM_IDS.WEAR_MARINE_PROPULSION_PACK]: {
    itemId: ITEM_IDS.WEAR_MARINE_PROPULSION_PACK,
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
};

export function isSciFiArmorHead(itemId?: number): boolean {
  return (
    itemId === ITEM_IDS.WEAR_BIOHAZARD_HOOD ||
    itemId === ITEM_IDS.WEAR_CYBER_OP_HELM ||
    itemId === ITEM_IDS.WEAR_TITAN_DOME_HELM ||
    itemId === ITEM_IDS.WEAR_MARINE_HELMET
  );
}

export function isSciFiArmorTorso(itemId?: number): boolean {
  return (
    itemId === ITEM_IDS.WEAR_BIOHAZARD_SUIT ||
    itemId === ITEM_IDS.WEAR_CYBER_OP_ARMOR ||
    itemId === ITEM_IDS.WEAR_TITAN_EXO_CHASSIS ||
    itemId === ITEM_IDS.WEAR_MARINE_CHESTPLATE
  );
}

export function isSciFiArmorLegOrFoot(legsId?: number, feetId?: number): boolean {
  return (
    legsId === ITEM_IDS.WEAR_BIOHAZARD_TROUSERS ||
    legsId === ITEM_IDS.WEAR_CYBER_OP_GREAVES ||
    legsId === ITEM_IDS.WEAR_TITAN_HYDRAULIC_LEGS ||
    legsId === ITEM_IDS.WEAR_MARINE_GREAVES ||
    feetId === ITEM_IDS.WEAR_BIOHAZARD_BOOTS ||
    feetId === ITEM_IDS.WEAR_CYBER_OP_BOOTS ||
    feetId === ITEM_IDS.WEAR_TITAN_SABATONS ||
    feetId === ITEM_IDS.WEAR_MARINE_BOOTS
  );
}

export function isSciFiArmorBack(itemId?: number): boolean {
  return (
    itemId === ITEM_IDS.WEAR_BIOHAZARD_TANK ||
    itemId === ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG ||
    itemId === ITEM_IDS.WEAR_TITAN_FUSION_CORE ||
    itemId === ITEM_IDS.WEAR_MARINE_PROPULSION_PACK
  );
}

export function isSciFiArmorItem(itemId?: number): boolean {
  return typeof itemId === 'number' && itemId >= 454 && itemId <= 473;
}

interface SciFiPalette {
  spec: string;
  lit: string;
  mid: string;
  shade: string;
  deep: string;
  trimLit: string;
  trim: string;
  glowBright: string;
  glowCore: string;
  glowDeep: string;
  strap: string;
}

const SCI_FI_PALETTES: Record<SciFiSetKey, SciFiPalette> = {
  biohazard: {
    spec: '#fef9c3',
    lit: '#facc15',
    mid: '#eab308',
    shade: '#ca8a04',
    deep: '#713f12',
    trimLit: '#64748b',
    trim: '#334155',
    glowBright: '#bef264',
    glowCore: '#84cc16',
    glowDeep: '#365314',
    strap: '#1e293b',
  },
  cyber_op: {
    spec: '#94a3b8',
    lit: '#475569',
    mid: '#1e293b',
    shade: '#0f172a',
    deep: '#020617',
    trimLit: '#67e8f9',
    trim: '#06b6d4',
    glowBright: '#e0f2fe',
    glowCore: '#38bdf8',
    glowDeep: '#0369a1',
    strap: '#c026d3',
  },
  titan_exo: {
    spec: '#e2e8f0',
    lit: '#94a3b8',
    mid: '#64748b',
    shade: '#334155',
    deep: '#1e293b',
    trimLit: '#fde047',
    trim: '#f59e0b',
    glowBright: '#fef08a',
    glowCore: '#fb923c',
    glowDeep: '#9a3412',
    strap: '#0f172a',
  },
  marine: {
    spec: '#cbd5e1',
    lit: '#475569',
    mid: '#1e3a5f',
    shade: '#172554',
    deep: '#0f172a',
    trimLit: '#ffffff',
    trim: '#cbd5e1',
    glowBright: '#bae6fd',
    glowCore: '#38bdf8',
    glowDeep: '#0284c7',
    strap: '#334155',
  },
};

function setKeyFromItemId(itemId: number): SciFiSetKey | null {
  if (itemId >= 454 && itemId <= 458) return 'biohazard';
  if (itemId >= 459 && itemId <= 463) return 'cyber_op';
  if (itemId >= 464 && itemId <= 468) return 'titan_exo';
  if (itemId >= 469 && itemId <= 473) return 'marine';
  return null;
}

/**
 * 1:1 Hi-Res Pixel Buffer matching wearableKnightAuraArt.ts resolution.
 */
function createHiResBuffer(gridW: number, gridH: number) {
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

  const hline = (x0: number, x1: number, y: number, col: string) => {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) set(x, y, col);
  };

  const vline = (x: number, y0: number, y1: number, col: string) => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) set(x, y, col);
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
        const cornerDist =
          (dx < chamfer && dy < chamfer && dx + dy < chamfer) ||
          (dx >= w - chamfer && dy < chamfer && (w - 1 - dx) + dy < chamfer) ||
          (dx < chamfer && dy >= h - chamfer && dx + (h - 1 - dy) < chamfer) ||
          (dx >= w - chamfer && dy >= h - chamfer && (w - 1 - dx) + (h - 1 - dy) < chamfer);
        if (cornerDist) continue;
        let col = baseCol;
        if (dy <= 1 || dx <= 1) col = litCol;
        if (dx >= w - 2 || dy >= h - 2) col = shadeCol;
        set(x + dx, y + dy, col);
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

  return { set, fill, hline, vline, chamferRect, applyInkOutline, toCanvas };
}

const sciFiPartCache = new Map<number, HTMLCanvasElement>();
const sciFiArmCache = new Map<string, HTMLCanvasElement>();
const sciFiLegFootCache = new Map<string, HTMLCanvasElement>();

/**
 * Full-coverage Hi-Res Sci-Fi Helmets (38x40).
 * Anchored identically at baseY = 6 (`H - 34`) with x = 2..34 covering 100% of bare head & ear pixels.
 */
function buildSciFiHeadCanvas(setKey: SciFiSetKey): HTMLCanvasElement {
  const p = SCI_FI_PALETTES[setKey];
  const W = 38;
  const H = 40;
  const b = createHiResBuffer(W, H);
  const baseY = H - 34; // 6

  if (setKey === 'biohazard') {
    // Respirator Hood: sealed yellow polymer cowl + olive-amber panoramic faceplate + twin toxic-lime filter canisters
    b.chamferRect(3, baseY + 3, 31, 25, p.mid, p.spec, p.shade, 3);
    b.chamferRect(6, baseY + 28, 25, 5, p.strap, p.trimLit, '#0f172a', 1);
    b.hline(9, 28, baseY + 30, p.glowCore);
    // Seam down cowl forehead
    b.vline(19, baseY + 3, baseY + 10, p.shade);
    b.hline(8, 30, baseY + 9, p.deep);
    // Panoramic recessed olive-amber visor window
    b.chamferRect(11, baseY + 10, 21, 11, '#3f4d1a', '#a3b84c', '#1a2408', 2);
    b.hline(12, 22, baseY + 12, '#ecfccb');
    b.hline(13, 18, baseY + 13, '#d9f99d');
    // Snout respirator mask + twin angled filter cartridges
    b.chamferRect(14, baseY + 20, 14, 9, p.trim, p.trimLit, '#0f172a', 2);
    b.chamferRect(8, baseY + 21, 7, 7, p.strap, p.trimLit, '#020617', 1);
    b.fill(9, baseY + 23, 2, 4, p.glowCore);
    b.set(9, baseY + 23, p.glowBright);
    b.chamferRect(25, baseY + 21, 7, 7, p.strap, p.trimLit, '#020617', 1);
    b.fill(29, baseY + 23, 2, 4, p.glowCore);
    b.set(29, baseY + 23, p.glowBright);
    // Front valve grille
    b.fill(18, baseY + 22, 6, 5, '#0f172a');
    b.hline(19, 22, baseY + 24, p.glowBright);
    b.hline(19, 22, baseY + 26, p.glowCore);
  } else if (setKey === 'cyber_op') {
    // Cybernetic Visor Helm: sleek swept matte-carbon alloy + asymmetric glowing cyan visor strip + swept antenna
    b.chamferRect(3, baseY + 4, 31, 24, p.mid, p.spec, p.deep, 3);
    // Swept tactical telemetry antenna on left temple
    b.fill(3, baseY - 2, 3, 11, p.lit);
    b.fill(4, baseY - 4, 2, 5, p.trimLit);
    b.set(4, baseY - 4, '#ffffff');
    // Armored chin/jaw collar seal
    b.chamferRect(6, baseY + 27, 25, 6, p.shade, p.lit, p.deep, 1);
    b.hline(10, 27, baseY + 29, p.trim);
    // Cyber ear-transponder pod with cyan & magenta accents
    b.chamferRect(3, baseY + 13, 6, 10, p.shade, p.spec, p.deep, 1);
    b.fill(4, baseY + 16, 3, 4, p.trim);
    b.set(5, baseY + 16, '#ffffff');
    b.set(5, baseY + 21, p.strap); // magenta micro LED
    // Illuminated electric-cyan razor visor strip across upper face
    b.fill(9, baseY + 13, 24, 5, p.deep);
    b.hline(10, 32, baseY + 14, p.glowCore);
    b.hline(10, 32, baseY + 15, p.glowBright);
    b.hline(11, 28, baseY + 16, p.trim);
    b.hline(23, 31, baseY + 14, '#ffffff');
    // Lower faceted respirator cheek vents
    b.hline(12, 29, baseY + 21, p.lit);
    b.fill(14, baseY + 23, 14, 3, p.deep);
    b.hline(15, 26, baseY + 24, p.trim);
  } else if (setKey === 'titan_exo') {
    // Heavy Titan Dome Helm: oversized broad-browed titanium siege helmet + riveted jaw guard + fiery-amber optic slit
    b.chamferRect(2, baseY + 1, 33, 27, p.mid, p.spec, p.shade, 3);
    // Heavy dorsal siege crest ridge & caution-gold brow trim
    b.chamferRect(8, baseY - 1, 20, 5, p.lit, p.spec, p.shade, 1);
    b.hline(11, 25, baseY, p.trimLit);
    b.hline(4, 32, baseY + 10, p.trim);
    b.hline(5, 31, baseY + 11, p.trimLit);
    // Deep armored brow overhang + recessed fiery-amber horizontal optic slit
    b.fill(8, baseY + 12, 25, 5, '#090d16');
    b.hline(10, 30, baseY + 14, p.glowCore);
    b.hline(12, 28, baseY + 14, p.glowBright);
    b.hline(22, 27, baseY + 15, '#ffffff');
    // Massive riveted steel jaw guard & hydraulic cheek vents
    b.chamferRect(5, baseY + 18, 28, 12, p.shade, p.lit, p.deep, 2);
    b.chamferRect(4, baseY + 29, 29, 4, p.deep, p.mid, '#090d16', 1);
    for (const rx of [7, 11, 27, 30]) {
      b.set(rx, baseY + 20, p.spec);
    }
    b.fill(14, baseY + 21, 13, 6, p.deep);
    for (const vx of [16, 19, 22, 25]) {
      b.vline(vx, baseY + 22, baseY + 25, p.glowCore);
    }
  } else {
    // Tactical Marine Helmet: enclosed military navy-steel helmet + cobalt-cyan tactical visor + comms pod
    b.chamferRect(3, baseY + 3, 31, 25, p.mid, p.spec, p.shade, 3);
    // White tactical squad rank stripe across crown
    b.fill(15, baseY + 3, 6, 7, p.trim);
    b.hline(16, 19, baseY + 3, '#ffffff');
    // Armored temple cheek frame & side comm-pod
    b.chamferRect(2, baseY + 14, 6, 10, p.strap, p.spec, p.deep, 1);
    b.fill(4, baseY + 17, 2, 3, p.glowCore);
    b.set(4, baseY + 17, '#ffffff');
    // Tactically recessed cobalt-cyan reflective visor
    b.chamferRect(11, baseY + 10, 21, 10, p.glowDeep, p.glowCore, '#090d16', 2);
    b.fill(12, baseY + 11, 18, 4, p.glowCore);
    b.hline(13, 21, baseY + 12, p.glowBright);
    b.hline(14, 17, baseY + 12, '#ffffff');
    // Jaw respirator chin guard + neck seal
    b.chamferRect(9, baseY + 20, 22, 9, p.strap, p.spec, p.deep, 2);
    b.chamferRect(7, baseY + 28, 23, 5, p.deep, p.lit, '#020617', 1);
    b.fill(16, baseY + 22, 10, 4, p.deep);
    b.hline(17, 24, baseY + 23, p.glowCore);
  }

  b.applyInkOutline(INK);
  return b.toCanvas();
}

/**
 * Full Sci-Fi Torso Cuirass & Armored Hip Belt (32x36, or 40x36 for Titan Exo-Pauldron Chassis).
 */
function buildSciFiTorsoCanvas(setKey: SciFiSetKey): HTMLCanvasElement {
  const p = SCI_FI_PALETTES[setKey];
  const isTitan = setKey === 'titan_exo';
  const W = isTitan ? 40 : 32;
  const xOff = isTitan ? 4 : 0;
  const b = createHiResBuffer(W, 36);

  // Pressurized neck gorget collar (y=0..4)
  b.chamferRect(xOff + 8, 1, 16, 4, p.strap, p.spec, p.deep, 1);
  b.hline(xOff + 13, xOff + 18, 2, p.glowCore);

  // Main upper chest armor (y=4..14) + tapered armored waist (y=14..21)
  b.chamferRect(xOff + 3, 4, 26, 11, p.mid, p.spec, p.shade, 2);
  b.chamferRect(xOff + 6, 14, 20, 8, p.shade, p.lit, p.deep, 1);

  if (setKey === 'biohazard') {
    // Airtight storm-flap zipper, diagonal dark caution stripes & chest monitor gauge
    b.fill(xOff + 5, 5, 4, 3, p.strap);
    b.fill(xOff + 23, 5, 4, 3, p.strap);
    b.fill(xOff + 14, 5, 4, 17, p.strap);
    b.hline(xOff + 15, xOff + 16, 7, p.spec);
    b.hline(xOff + 15, xOff + 16, 11, p.spec);
    b.hline(xOff + 15, xOff + 16, 15, p.spec);
    // Chest hazard monitor gauge
    b.chamferRect(xOff + 8, 7, 7, 5, p.trim, p.trimLit, '#0f172a', 1);
    b.fill(xOff + 10, 9, 3, 2, p.glowBright);
    // Sealed belt & thigh containment flap
    b.chamferRect(xOff + 5, 22, 22, 5, p.strap, p.trimLit, '#020617', 1);
    b.fill(xOff + 13, 23, 6, 3, p.lit);
    b.chamferRect(xOff + 7, 27, 18, 7, p.mid, p.lit, p.shade, 1);
  } else if (setKey === 'cyber_op') {
    // Sleek stealth carbon-black armor inlaid with cyan circuitry traces & sternum core
    b.hline(xOff + 5, xOff + 26, 7, p.trim);
    b.vline(xOff + 8, 6, 15, p.trim);
    b.vline(xOff + 23, 6, 15, p.trim);
    b.hline(xOff + 9, xOff + 14, 15, p.glowCore);
    b.hline(xOff + 18, xOff + 22, 15, p.glowCore);
    // Illuminated sternum micro-core
    b.fill(xOff + 13, 8, 6, 6, p.deep);
    b.fill(xOff + 14, 9, 4, 4, p.glowCore);
    b.fill(xOff + 15, 10, 2, 2, '#ffffff');
    // Subtle magenta telemetry pip
    b.set(xOff + 7, 10, p.strap);
    b.set(xOff + 24, 10, p.strap);
    // Carbon utility belt & segmented pelvis plate
    b.chamferRect(xOff + 5, 22, 22, 5, p.shade, p.spec, p.deep, 1);
    b.fill(xOff + 14, 23, 4, 3, p.glowCore);
    b.chamferRect(xOff + 7, 27, 18, 7, p.mid, p.lit, p.deep, 1);
    b.vline(xOff + 16, 27, 32, p.trim);
  } else if (setKey === 'titan_exo') {
    // Oversized mechanical shoulder pauldrons protruding laterally beyond torso + heavy chest reactor grille
    b.chamferRect(1, 3, 10, 12, p.lit, p.spec, p.shade, 2);
    b.hline(2, 9, 7, p.trimLit);
    b.hline(2, 9, 10, p.deep);
    b.chamferRect(29, 3, 10, 12, p.mid, p.spec, p.deep, 2);
    b.hline(30, 37, 7, p.trim);
    b.hline(30, 37, 10, p.deep);
    // Heavy chest reactor grille & industrial caution-gold shoulder bars
    b.fill(xOff + 9, 6, 14, 11, p.deep);
    b.fill(xOff + 11, 8, 10, 7, p.glowDeep);
    b.hline(xOff + 12, xOff + 19, 9, p.glowBright);
    b.hline(xOff + 12, xOff + 19, 11, p.glowCore);
    b.hline(xOff + 12, xOff + 19, 13, p.glowBright);
    b.hline(xOff + 4, xOff + 27, 18, p.trim);
    // Heavy reinforced siege belt & hydraulic hip plating
    b.chamferRect(xOff + 5, 22, 22, 5, p.deep, p.lit, '#020617', 1);
    b.fill(xOff + 12, 22, 8, 5, p.trim);
    b.fill(xOff + 14, 23, 4, 3, p.glowCore);
    b.chamferRect(xOff + 6, 27, 20, 7, p.mid, p.spec, p.deep, 1);
  } else {
    // Reinforced Space Chestplate: beveled ballistic space-marine armor + chest webbing + white squad chevron
    b.chamferRect(xOff + 6, 6, 20, 10, p.lit, p.spec, p.shade, 2);
    // White squad rank stripe & chest utility pouches
    b.fill(xOff + 15, 7, 2, 7, p.trimLit);
    b.hline(xOff + 13, xOff + 18, 9, p.trim);
    b.fill(xOff + 8, 16, 6, 4, p.strap);
    b.fill(xOff + 18, 16, 6, 4, p.strap);
    b.set(xOff + 10, 17, p.glowCore);
    b.set(xOff + 21, 17, p.glowCore);
    // Tactical naval utility belt & armored codpiece
    b.chamferRect(xOff + 5, 22, 22, 5, p.strap, p.spec, p.deep, 1);
    b.fill(xOff + 13, 23, 6, 3, p.trim);
    b.fill(xOff + 15, 24, 2, 1, p.glowBright);
    b.chamferRect(xOff + 7, 27, 18, 7, p.mid, p.lit, p.deep, 1);
  }

  b.applyInkOutline(INK);
  return b.toCanvas();
}

/**
 * Waist girdle / hip belt layer rendered underneath torso armor when legs (456/461/466/471) are worn.
 */
function buildSciFiLegsGirdleCanvas(setKey: SciFiSetKey): HTMLCanvasElement {
  const p = SCI_FI_PALETTES[setKey];
  const b = createHiResBuffer(32, 36);
  b.chamferRect(5, 22, 22, 5, p.strap, p.spec, p.deep, 1);
  b.fill(13, 23, 6, 3, p.trim);
  b.chamferRect(7, 27, 18, 7, p.mid, p.lit, p.shade, 1);
  b.applyInkOutline(INK);
  return b.toCanvas();
}

/**
 * Detailed Spine/Back Equipment (24x34 or 26x38 for 463 Relay Rig):
 * 458 Twin Scrubber Tank | 463 Modular Shoulder Relay Rig | 468 External Fusion Core | 473 Compact Propulsion Pack
 */
function buildSciFiBackCanvas(itemId: number): HTMLCanvasElement {
  if (itemId === ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG) {
    const p = SCI_FI_PALETTES.cyber_op;
    const b = createHiResBuffer(26, 38);
    // Twin swept angular carbon-and-cyan relay fins extending up past shoulder line
    b.chamferRect(2, 2, 7, 17, p.mid, p.spec, p.deep, 1);
    b.vline(4, 3, 15, p.trimLit);
    b.set(4, 3, '#ffffff');
    b.chamferRect(11, 5, 7, 14, p.lit, p.spec, p.deep, 1);
    b.vline(13, 6, 15, p.glowCore);
    // Spine transponder block & mounting bridge
    b.chamferRect(5, 16, 16, 16, p.shade, p.lit, p.deep, 2);
    b.fill(19, 17, 6, 10, p.mid);
    b.fill(8, 19, 9, 8, p.deep);
    b.hline(9, 15, 21, p.glowCore);
    b.hline(9, 15, 24, p.trim);
    b.set(9, 27, p.strap); // magenta telemetry node
    b.applyInkOutline(INK);
    return b.toCanvas();
  }

  const setKey = setKeyFromItemId(itemId) ?? 'biohazard';
  const p = SCI_FI_PALETTES[setKey];
  const b = createHiResBuffer(24, 34);

  if (itemId === ITEM_IDS.WEAR_BIOHAZARD_TANK) {
    // Dual pressurized filtration canisters + curved breather hoses + toxic-lime gauges
    b.fill(9, 2, 13, 5, p.strap); // top breather hose arch
    b.hline(10, 20, 3, p.trimLit);
    b.chamferRect(2, 6, 9, 23, p.mid, p.spec, p.shade, 2);
    b.chamferRect(9, 8, 9, 21, p.strap, p.trimLit, '#020617', 2);
    b.fill(16, 10, 7, 13, p.strap); // torso mount bracket
    // Dual green filtration window tubes
    b.fill(4, 10, 4, 11, p.glowDeep);
    b.fill(5, 11, 2, 9, p.glowBright);
    b.fill(11, 12, 4, 9, p.glowDeep);
    b.fill(12, 13, 2, 7, p.glowCore);
  } else if (itemId === ITEM_IDS.WEAR_TITAN_FUSION_CORE) {
    // Bulky cylindrical fusion reactor housing + glowing orange core grille + top exhaust vents
    b.chamferRect(5, 2, 11, 5, p.shade, p.spec, p.deep, 1);
    b.hline(7, 13, 3, p.trim);
    b.chamferRect(2, 7, 16, 23, p.mid, p.spec, p.deep, 2);
    b.fill(16, 9, 7, 16, p.shade);
    // Glowing core chamber
    b.fill(5, 11, 10, 12, p.deep);
    b.fill(6, 12, 8, 10, p.glowDeep);
    b.hline(7, 12, 14, p.glowCore);
    b.hline(7, 12, 16, p.glowBright);
    b.hline(7, 12, 18, p.glowCore);
    b.hline(7, 12, 20, p.glowBright);
  } else {
    // 473 Compact Propulsion Pack: military cobalt pack + silver rank stripe + twin angled thruster nozzles
    b.chamferRect(5, 4, 14, 20, p.mid, p.spec, p.deep, 2);
    b.fill(16, 8, 7, 13, p.strap);
    b.fill(7, 6, 8, 4, p.trimLit); // white upper trim plate
    b.fill(8, 12, 6, 7, p.deep);
    b.fill(9, 13, 4, 5, p.glowCore);
    b.fill(10, 14, 2, 3, p.glowBright);
    // Dual bottom angled ion thruster bells
    b.chamferRect(3, 23, 7, 6, p.strap, p.spec, p.deep, 1);
    b.hline(4, 8, 28, p.glowBright);
    b.chamferRect(11, 23, 7, 6, p.strap, p.spec, p.deep, 1);
    b.hline(12, 16, 28, p.glowBright);
  }

  b.applyInkOutline(INK);
  return b.toCanvas();
}

export function buildSciFiWearableCanvas(itemId: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !isSciFiArmorItem(itemId)) return null;
  const cached = sciFiPartCache.get(itemId);
  if (cached) return cached;

  const setKey = setKeyFromItemId(itemId);
  if (!setKey) return null;

  let canvas: HTMLCanvasElement | null = null;
  if (isSciFiArmorHead(itemId)) {
    canvas = buildSciFiHeadCanvas(setKey);
  } else if (isSciFiArmorTorso(itemId)) {
    canvas = buildSciFiTorsoCanvas(setKey);
  } else if (
    itemId === ITEM_IDS.WEAR_BIOHAZARD_TROUSERS ||
    itemId === ITEM_IDS.WEAR_CYBER_OP_GREAVES ||
    itemId === ITEM_IDS.WEAR_TITAN_HYDRAULIC_LEGS ||
    itemId === ITEM_IDS.WEAR_MARINE_GREAVES
  ) {
    canvas = buildSciFiLegsGirdleCanvas(setKey);
  } else if (isSciFiArmorBack(itemId)) {
    canvas = buildSciFiBackCanvas(itemId);
  }

  if (canvas) {
    sciFiPartCache.set(itemId, canvas);
  }
  return canvas;
}

/**
 * Full 16x30 articulated arms & gauntlets for all 4 Sci-Fi Armor Sets (455, 460, 465, 470).
 */
export function getSciFiArmCanvas(
  torsoId: number,
  front: boolean,
  variant: SciFiHandVariant
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !isSciFiArmorTorso(torsoId)) return null;
  const setKey = setKeyFromItemId(torsoId);
  if (!setKey) return null;

  const key = `${torsoId}:${front ? 'f' : 'b'}:${variant}`;
  const cached = sciFiArmCache.get(key);
  if (cached) return cached;

  const p = SCI_FI_PALETTES[setKey];
  const base = front ? p.mid : p.shade;
  const lit = front ? p.spec : p.lit;
  const shade = front ? p.shade : p.deep;
  const b = createHiResBuffer(16, 30);

  // Oversized mechanical pauldrons on Titan Exoskeleton (465)
  const isTitan = setKey === 'titan_exo';
  if (isTitan) {
    b.chamferRect(0, 0, 15, 11, base, lit, p.deep, 2);
    b.hline(2, 12, 4, front ? p.trimLit : p.trim);
    b.hline(2, 12, 9, p.deep);
  } else {
    b.chamferRect(1, 0, 12, 9, base, lit, shade, 2);
    b.hline(2, 11, 7, p.deep);
    if (setKey === 'cyber_op') {
      b.hline(3, 10, 4, front ? p.glowCore : p.trim);
    } else if (setKey === 'marine') {
      b.hline(3, 10, 3, front ? p.trimLit : p.trim);
    } else if (setKey === 'biohazard') {
      b.hline(3, 10, 5, p.strap);
    }
  }

  // Articulated forearm + armored gauntlet cuff + fist covering 100% of bare arm
  const armX = variant === 'swing_fwd' ? 2 : 1;
  const gx = variant === 'swing_fwd' ? 2 : 1;
  const gy = variant === 'strike' ? 16 : 18;
  const gw = variant === 'strike' ? 13 : 12;
  const gh = variant === 'strike' ? 12 : 10;

  b.chamferRect(armX, 9, 11, gy - 8, base, lit, shade, 1);
  if (setKey === 'cyber_op' && front) {
    b.vline(armX + 4, 10, gy - 2, p.glowCore);
  } else if (setKey === 'titan_exo') {
    b.vline(armX + 7, 10, gy - 2, p.trim);
  }
  // Cuff seal
  b.chamferRect(gx, gy, gw, gh, p.strap, lit, p.deep, 2);
  b.hline(gx + 1, gx + gw - 2, gy + 1, front ? p.glowCore : p.trim);
  b.fill(gx + 2, gy + Math.floor(gh * 0.48), Math.max(4, gw - 4), 3, lit);

  b.applyInkOutline(INK);
  const canvas = b.toCanvas();
  sciFiArmCache.set(key, canvas);
  return canvas;
}

/**
 * Composes 18x18 Legs (456/461/466/471) & Boots (457/462/467/472) over bare leg/foot canvas.
 */
export function composeSciFiLegFootCanvas(
  baseImg: HTMLCanvasElement,
  legsId: number | undefined,
  feetId: number | undefined,
  front: boolean,
  variant: SciFiFootVariant
): HTMLCanvasElement {
  if (typeof document === 'undefined' || !isSciFiArmorLegOrFoot(legsId, feetId)) {
    return baseImg;
  }
  const key = `${legsId ?? 0}:${feetId ?? 0}:${front ? 'f' : 'b'}:${variant}`;
  const cached = sciFiLegFootCache.get(key);
  if (cached) return cached;

  const legKey = typeof legsId === 'number' ? setKeyFromItemId(legsId) : null;
  const footKey = typeof feetId === 'number' ? setKeyFromItemId(feetId) : null;
  const b = createHiResBuffer(18, 18);

  if (legKey) {
    const p = SCI_FI_PALETTES[legKey];
    const legH = variant === 'stand' ? 11 : 10;
    const legY = variant === 'land_crouch' ? 2 : 1;
    const legX = variant === 'stride_back' ? 3 : 1;
    const lit = front ? p.spec : p.lit;
    const base = front ? p.mid : p.shade;

    b.chamferRect(legX, legY, 12, legH, base, lit, p.deep, 1);
    if (legKey === 'biohazard') {
      b.chamferRect(legX + 2, legY + 2, 8, 4, p.strap, p.trimLit, '#020617', 1);
    } else if (legKey === 'cyber_op') {
      b.vline(legX + 5, legY + 1, legY + legH - 2, front ? p.glowBright : p.trim);
      b.chamferRect(legX + 2, legY + 2, 8, 4, p.shade, p.lit, p.deep, 1);
      b.hline(legX + 3, legX + 8, legY + 4, p.glowCore);
    } else if (legKey === 'titan_exo') {
      // Exterior hydraulic piston strut + heavy caliper knee brace
      b.fill(legX, legY + 1, 3, legH - 1, p.deep);
      b.vline(legX + 1, legY + 2, legY + legH - 2, p.trimLit);
      b.chamferRect(legX + 3, legY + 1, 8, 6, lit, p.spec, p.shade, 2);
      b.set(legX + 7, legY + 4, p.glowCore);
    } else {
      // Interstellar Marine: tactical kneepad + side thigh pouch
      b.chamferRect(legX + 2, legY + 2, 8, 5, p.strap, p.spec, p.deep, 1);
      b.hline(legX + 4, legX + 8, legY + 3, p.trim);
    }
  }

  if (footKey) {
    const p = SCI_FI_PALETTES[footKey];
    const lit = front ? p.spec : p.lit;
    const base = front ? p.mid : p.shade;
    const fx = variant === 'stride_back' ? 1 : variant === 'stride_fwd' || variant === 'jump_tuck' ? 2 : 1;
    const fw = variant === 'stride_back' ? 14 : 15;
    const fh = variant === 'jump_tuck' ? 9 : 10;
    const fy = variant === 'jump_tuck' ? 6 : 7;

    b.chamferRect(fx, fy - 2, Math.max(10, fw - 3), 5, base, lit, p.deep, 1);
    b.chamferRect(fx, fy, fw, fh, p.strap, lit, p.deep, 2);
    if (footKey === 'biohazard') {
      // Reinforced safety-yellow toe cap & dark tread sole
      b.fill(fx + fw - 6, fy + 2, 5, fh - 4, p.mid);
      b.hline(fx + 1, fx + fw - 2, fy + fh - 2, '#020617');
    } else if (footKey === 'cyber_op') {
      // Cyan magnetic sole clamp & glowing heel vent
      b.hline(fx + 2, fx + fw - 2, fy + fh - 2, front ? p.glowBright : p.trim);
      b.fill(fx + 1, fy + 2, 3, 2, p.glowCore);
    } else if (footKey === 'titan_exo') {
      // Heavy steel siege sabatons + rear stabilizer spur
      b.fill(fx - 1, fy + fh - 4, 3, 3, p.trim);
      b.fill(fx + 3, fy + 1, fw - 5, fh - 3, base);
      b.hline(fx + 1, fx + fw - 2, fy + fh - 2, p.deep);
    } else {
      // Zero-G Mag Boots: silver magnetic sole rails + ankle thruster
      b.hline(fx + 1, fx + fw - 2, fy + fh - 2, p.trimLit);
      b.fill(fx + 2, fy + 1, 3, 2, p.glowCore);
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
  sciFiLegFootCache.set(key, combined);
  return combined;
}

/**
 * Animated visor scans, respirator LEDs, chest reactor pulses, and Propulsion Pack thruster plumes.
 */
export function drawAnimatedSciFiHelmAndFaceFX(
  ctx: CanvasRenderingContext2D,
  headTransform: { x: number; y: number; angleRad: number },
  headItemId: number | undefined,
  nowMs: number
): void {
  if (!isSciFiArmorHead(headItemId)) return;
  const t = Math.max(0, nowMs) * 0.001;

  ctx.save();
  ctx.translate(headTransform.x, headTransform.y);
  if (Math.abs(headTransform.angleRad) > 0.002) {
    ctx.rotate(headTransform.angleRad);
  }

  // Head offset is (-18, -31 + 0..6) because offsetX=1, pivotX=19, offsetY=3, pivotY=40, baseY=6 -> origin (-18, -37), baseY in local = -31
  const bx = -18;
  const by = -31;

  if (headItemId === ITEM_IDS.WEAR_BIOHAZARD_HOOD) {
    const pulse = 0.45 + 0.5 * Math.sin(t * 4.0);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#bef264';
    ctx.fillRect(bx + 9, by + 23, 2, 2);
    ctx.fillRect(bx + 29, by + 23, 2, 2);
  } else if (headItemId === ITEM_IDS.WEAR_CYBER_OP_HELM) {
    // Sweeping illuminated cyan scanner dot across razor visor
    const scanOffset = Math.round(((Math.sin(t * 4.5) + 1) * 0.5) * 18);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.92;
    ctx.fillRect(bx + 11 + scanOffset, by + 14, 3, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 6.0);
    ctx.fillRect(bx + 4, by - 4, 2, 2);
  } else if (headItemId === ITEM_IDS.WEAR_TITAN_DOME_HELM) {
    const flicker = 0.5 + 0.45 * Math.sin(t * 5.2);
    ctx.globalAlpha = flicker;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bx + 12, by + 14, 15, 1);
  } else if (headItemId === ITEM_IDS.WEAR_MARINE_HELMET) {
    const glint = (t * 0.7) % 1;
    if (glint < 0.32) {
      const a = Math.sin((glint / 0.32) * Math.PI);
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 13 + Math.round(glint * 28), by + 12, 3, 2);
    }
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(t * 4.2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(bx + 4, by + 17, 2, 2);
  }

  ctx.restore();
}

export function drawAnimatedSciFiTorsoAndBackFX(
  ctx: CanvasRenderingContext2D,
  rig: { torso: { x: number; y: number; angleRad: number } },
  torsoId: number | undefined,
  backId: number | undefined,
  nowMs: number,
  vx: number,
  vy: number,
  grounded: boolean,
  staticPose = false
): void {
  const hasTorsoFx = isSciFiArmorTorso(torsoId);
  const hasBackFx = isSciFiArmorBack(backId);
  if (!hasTorsoFx && !hasBackFx) return;

  const t = Math.max(0, nowMs) * 0.001;
  ctx.save();
  ctx.translate(rig.torso.x, rig.torso.y);
  if (Math.abs(rig.torso.angleRad) > 0.002) {
    ctx.rotate(rig.torso.angleRad);
  }

  // Torso-attached back items use (-32, -34) (or y = -38 for 463 Relay Rig); Torso uses (-16, -36)
  if (backId === ITEM_IDS.WEAR_BIOHAZARD_TANK) {
    const blink = 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.6));
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#bef264';
    ctx.fillRect(-32 + 5, -34 + 12, 2, 4);
    ctx.fillRect(-32 + 12, -34 + 14, 2, 3);
  } else if (backId === ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG) {
    const pulse = 0.5 + 0.48 * Math.sin(t * 5.0);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-32 + 4, -38 + 3, 2, 2);
    ctx.fillRect(-32 + 13, -38 + 6, 2, 2);
    ctx.fillStyle = '#c026d3';
    ctx.fillRect(-32 + 9, -38 + 27, 2, 2);
  } else if (backId === ITEM_IDS.WEAR_TITAN_FUSION_CORE) {
    const surge = 0.45 + 0.52 * (0.5 + 0.5 * Math.sin(t * 6.2));
    ctx.globalAlpha = surge;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-32 + 7, -34 + 14, 6, 2);
    ctx.fillRect(-32 + 7, -34 + 18, 6, 2);
  } else if (backId === ITEM_IDS.WEAR_MARINE_PROPULSION_PACK) {
    // Compact Propulsion Pack twin animated ion thruster plumes!
    const thrustBoost = !staticPose && (!grounded || Math.abs(vx) > 25 || vy < -20) ? 1.55 : 0.72;
    const flickerA = staticPose ? 0 : Math.floor((nowMs / 65) % 3) * 2;
    const flickerB = staticPose ? 0 : Math.floor(((nowMs + 35) / 65) % 3) * 2;
    const lenA = Math.round(5 * thrustBoost) + flickerA;
    const lenB = Math.round(4 * thrustBoost) + flickerB;
    for (const [nx, len] of [
      [-32 + 5, lenA],
      [-32 + 13, lenB],
    ]) {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(nx, -34 + 29, 3, len);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(nx + 1, -34 + 29, 1, Math.max(2, len - 2));
    }
  }

  if (torsoId === ITEM_IDS.WEAR_CYBER_OP_ARMOR) {
    const pulse = 0.45 + 0.5 * Math.sin(t * 4.8);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-16 + 15, -36 + 10, 2, 2);
  } else if (torsoId === ITEM_IDS.WEAR_TITAN_EXO_CHASSIS) {
    const pulse = 0.4 + 0.5 * Math.sin(t * 5.6);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-16 + 13, -36 + 11, 6, 1);
  } else if (torsoId === ITEM_IDS.WEAR_BIOHAZARD_SUIT) {
    const pulse = 0.45 + 0.5 * Math.sin(t * 3.4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#bef264';
    ctx.fillRect(-16 + 10, -36 + 9, 3, 2);
  }

  ctx.restore();
}

// ============================================================================
// 30x30 CATALOG ICONS FOR ALL 20 ARMOR ITEMS (454..473)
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
  out: string = INK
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

export function drawSciFiArmorCatalogIcon30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  out: string = INK
): boolean {
  const setKey = setKeyFromItemId(itemId);
  if (!setKey) return false;
  const p = SCI_FI_PALETTES[setKey];

  switch (itemId) {
    // --- Bio-Hazard Protective Suit (454..458) ---
    case ITEM_IDS.WEAR_BIOHAZARD_HOOD: {
      bevel30(ctx, 5, 3, 20, 21, p.mid, p.spec, p.shade, out);
      bevel30(ctx, 8, 7, 14, 8, '#3f4d1a', '#d9f99d', '#1a2408', out);
      rect30(ctx, 10, 9, 6, 1, '#ecfccb');
      bevel30(ctx, 4, 15, 7, 8, p.strap, p.trimLit, '#020617', out);
      bevel30(ctx, 19, 15, 7, 8, p.strap, p.trimLit, '#020617', out);
      bevel30(ctx, 10, 15, 10, 10, p.trim, p.trimLit, '#0f172a', out);
      rect30(ctx, 6, 17, 2, 4, p.glowBright);
      rect30(ctx, 22, 17, 2, 4, p.glowBright);
      rect30(ctx, 13, 18, 4, 3, p.glowCore);
      return true;
    }
    case ITEM_IDS.WEAR_BIOHAZARD_SUIT: {
      for (const sx of [2, 22]) {
        bevel30(ctx, sx, 5, 6, 16, p.mid, p.spec, p.shade, out);
        rect30(ctx, sx + 1, 17, 4, 3, p.strap);
      }
      bevel30(ctx, 7, 4, 16, 20, p.mid, p.spec, p.shade, out);
      rect30(ctx, 14, 5, 2, 15, p.strap);
      bevel30(ctx, 8, 8, 5, 4, p.trim, p.trimLit, '#0f172a', out);
      rect30(ctx, 9, 9, 3, 2, p.glowBright);
      bevel30(ctx, 7, 20, 16, 4, p.strap, p.trimLit, '#020617', out);
      rect30(ctx, 13, 21, 4, 2, p.lit);
      return true;
    }
    case ITEM_IDS.WEAR_BIOHAZARD_TROUSERS: {
      bevel30(ctx, 6, 3, 18, 5, p.strap, p.trimLit, '#020617', out);
      bevel30(ctx, 6, 8, 8, 19, p.mid, p.spec, p.shade, out);
      bevel30(ctx, 16, 8, 8, 19, p.mid, p.lit, p.shade, out);
      bevel30(ctx, 7, 14, 6, 5, p.strap, p.trimLit, '#020617', out);
      bevel30(ctx, 17, 14, 6, 5, p.strap, p.trimLit, '#020617', out);
      return true;
    }
    case ITEM_IDS.WEAR_BIOHAZARD_BOOTS: {
      for (const bx of [2, 15]) {
        bevel30(ctx, bx + 2, 7, 9, 7, p.mid, p.spec, p.shade, out);
        bevel30(ctx, bx, 13, 13, 12, p.strap, p.trimLit, '#020617', out);
        rect30(ctx, bx + 6, 16, 5, 5, p.mid);
        rect30(ctx, bx + 1, 22, 11, 2, '#020617');
      }
      return true;
    }
    case ITEM_IDS.WEAR_BIOHAZARD_TANK: {
      rect30(ctx, 8, 2, 14, 4, out);
      rect30(ctx, 9, 3, 12, 2, p.trimLit);
      bevel30(ctx, 4, 6, 10, 21, p.mid, p.spec, p.shade, out);
      bevel30(ctx, 16, 6, 10, 21, p.mid, p.spec, p.shade, out);
      rect30(ctx, 7, 10, 4, 10, p.glowDeep);
      rect30(ctx, 8, 11, 2, 8, p.glowBright);
      rect30(ctx, 19, 10, 4, 10, p.glowDeep);
      rect30(ctx, 20, 11, 2, 8, p.glowBright);
      return true;
    }

    // --- Cybernetic Operative Set (459..463) ---
    case ITEM_IDS.WEAR_CYBER_OP_HELM: {
      rect30(ctx, 5, 1, 3, 8, out);
      rect30(ctx, 6, 2, 1, 5, p.trimLit);
      bevel30(ctx, 6, 4, 18, 21, p.mid, p.spec, p.deep, out);
      rect30(ctx, 7, 11, 16, 4, p.deep);
      rect30(ctx, 8, 12, 14, 2, p.glowBright);
      rect30(ctx, 11, 20, 8, 2, p.trim);
      px30(ctx, 7, 18, p.strap);
      return true;
    }
    case ITEM_IDS.WEAR_CYBER_OP_ARMOR: {
      for (const sx of [2, 22]) {
        bevel30(ctx, sx, 5, 6, 16, p.mid, p.spec, p.deep, out);
        rect30(ctx, sx + 2, 8, 2, 8, p.glowCore);
      }
      bevel30(ctx, 7, 4, 16, 21, p.mid, p.spec, p.deep, out);
      rect30(ctx, 9, 7, 12, 1, p.trim);
      rect30(ctx, 12, 9, 6, 6, p.deep);
      rect30(ctx, 13, 10, 4, 4, p.glowCore);
      rect30(ctx, 14, 11, 2, 2, '#ffffff');
      rect30(ctx, 9, 20, 12, 2, p.trim);
      return true;
    }
    case ITEM_IDS.WEAR_CYBER_OP_GREAVES: {
      bevel30(ctx, 6, 3, 18, 5, p.shade, p.spec, p.deep, out);
      bevel30(ctx, 6, 8, 8, 19, p.mid, p.spec, p.deep, out);
      bevel30(ctx, 16, 8, 8, 19, p.mid, p.lit, p.deep, out);
      rect30(ctx, 9, 10, 2, 13, p.glowCore);
      rect30(ctx, 19, 10, 2, 13, p.glowCore);
      return true;
    }
    case ITEM_IDS.WEAR_CYBER_OP_BOOTS: {
      for (const bx of [2, 15]) {
        bevel30(ctx, bx + 2, 7, 9, 7, p.mid, p.spec, p.deep, out);
        bevel30(ctx, bx, 13, 13, 12, p.shade, p.lit, p.deep, out);
        rect30(ctx, bx + 1, 22, 11, 2, p.glowBright);
        rect30(ctx, bx + 2, 15, 3, 2, p.glowCore);
      }
      return true;
    }
    case ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG: {
      // Decorative twin shoulder relay fins & transponder core
      bevel30(ctx, 3, 2, 6, 15, p.mid, p.spec, p.deep, out);
      bevel30(ctx, 21, 2, 6, 15, p.mid, p.spec, p.deep, out);
      rect30(ctx, 5, 4, 2, 10, p.glowBright);
      rect30(ctx, 23, 4, 2, 10, p.glowBright);
      bevel30(ctx, 8, 11, 14, 15, p.shade, p.lit, p.deep, out);
      rect30(ctx, 11, 15, 8, 5, p.glowCore);
      px30(ctx, 18, 22, p.strap);
      return true;
    }

    // --- Titan Exoskeleton Set (464..468) ---
    case ITEM_IDS.WEAR_TITAN_DOME_HELM: {
      bevel30(ctx, 4, 3, 22, 23, p.mid, p.spec, p.shade, out);
      rect30(ctx, 10, 2, 10, 3, p.lit);
      rect30(ctx, 6, 9, 18, 2, p.trimLit);
      rect30(ctx, 7, 11, 16, 4, '#090d16');
      rect30(ctx, 9, 12, 12, 2, p.glowBright);
      bevel30(ctx, 6, 16, 18, 9, p.shade, p.lit, p.deep, out);
      rect30(ctx, 11, 18, 8, 4, p.glowCore);
      return true;
    }
    case ITEM_IDS.WEAR_TITAN_EXO_CHASSIS: {
      // Oversized bulky shoulder pauldrons protruding wide
      bevel30(ctx, 0, 3, 9, 12, p.lit, p.spec, p.shade, out);
      bevel30(ctx, 21, 3, 9, 12, p.lit, p.spec, p.shade, out);
      rect30(ctx, 2, 6, 5, 2, p.trimLit);
      rect30(ctx, 23, 6, 5, 2, p.trimLit);
      bevel30(ctx, 1, 15, 6, 10, p.shade, p.lit, p.deep, out);
      bevel30(ctx, 23, 15, 6, 10, p.shade, p.lit, p.deep, out);
      bevel30(ctx, 7, 4, 16, 21, p.mid, p.spec, p.shade, out);
      rect30(ctx, 10, 7, 10, 8, p.deep);
      rect30(ctx, 11, 9, 8, 4, p.glowBright);
      rect30(ctx, 12, 20, 6, 4, p.trim);
      return true;
    }
    case ITEM_IDS.WEAR_TITAN_HYDRAULIC_LEGS: {
      bevel30(ctx, 5, 3, 20, 5, p.deep, p.lit, '#020617', out);
      bevel30(ctx, 5, 8, 9, 19, p.mid, p.spec, p.deep, out);
      bevel30(ctx, 16, 8, 9, 19, p.mid, p.lit, p.deep, out);
      rect30(ctx, 6, 10, 2, 14, p.trimLit);
      rect30(ctx, 22, 10, 2, 14, p.trimLit);
      bevel30(ctx, 8, 13, 5, 6, p.lit, p.spec, p.shade, out);
      bevel30(ctx, 17, 13, 5, 6, p.lit, p.spec, p.shade, out);
      return true;
    }
    case ITEM_IDS.WEAR_TITAN_SABATONS: {
      for (const bx of [1, 15]) {
        bevel30(ctx, bx + 2, 7, 10, 7, p.mid, p.spec, p.shade, out);
        bevel30(ctx, bx, 13, 14, 12, p.mid, p.lit, p.deep, out);
        rect30(ctx, bx + 1, 22, 12, 2, p.deep);
        rect30(ctx, bx + 3, 15, 6, 2, p.trim);
      }
      return true;
    }
    case ITEM_IDS.WEAR_TITAN_FUSION_CORE: {
      bevel30(ctx, 8, 3, 14, 5, p.shade, p.spec, p.deep, out);
      bevel30(ctx, 5, 7, 20, 19, p.mid, p.spec, p.deep, out);
      rect30(ctx, 9, 11, 12, 11, p.deep);
      rect30(ctx, 11, 13, 8, 7, p.glowCore);
      rect30(ctx, 12, 15, 6, 3, p.glowBright);
      return true;
    }

    // --- Interstellar Marine Set (469..473) ---
    case ITEM_IDS.WEAR_MARINE_HELMET: {
      bevel30(ctx, 5, 4, 20, 21, p.mid, p.spec, p.deep, out);
      rect30(ctx, 13, 5, 4, 4, p.trimLit);
      bevel30(ctx, 8, 9, 14, 7, p.glowDeep, p.glowBright, '#090d16', out);
      rect30(ctx, 10, 11, 5, 2, '#ffffff');
      bevel30(ctx, 8, 17, 14, 8, p.strap, p.spec, p.deep, out);
      rect30(ctx, 12, 19, 6, 3, p.glowCore);
      return true;
    }
    case ITEM_IDS.WEAR_MARINE_CHESTPLATE: {
      for (const sx of [2, 22]) {
        bevel30(ctx, sx, 5, 6, 16, p.mid, p.spec, p.deep, out);
        rect30(ctx, sx + 1, 7, 4, 2, p.trimLit);
      }
      bevel30(ctx, 7, 4, 16, 21, p.mid, p.spec, p.deep, out);
      rect30(ctx, 14, 6, 2, 7, p.trimLit);
      rect30(ctx, 9, 15, 12, 4, p.strap);
      rect30(ctx, 13, 20, 4, 3, p.glowCore);
      return true;
    }
    case ITEM_IDS.WEAR_MARINE_GREAVES: {
      bevel30(ctx, 6, 3, 18, 5, p.strap, p.spec, p.deep, out);
      bevel30(ctx, 6, 8, 8, 19, p.mid, p.spec, p.deep, out);
      bevel30(ctx, 16, 8, 8, 19, p.mid, p.lit, p.deep, out);
      bevel30(ctx, 7, 13, 6, 5, p.strap, p.trimLit, p.deep, out);
      bevel30(ctx, 17, 13, 6, 5, p.strap, p.trimLit, p.deep, out);
      return true;
    }
    case ITEM_IDS.WEAR_MARINE_BOOTS: {
      for (const bx of [2, 15]) {
        bevel30(ctx, bx + 2, 7, 9, 7, p.mid, p.spec, p.deep, out);
        bevel30(ctx, bx, 13, 13, 12, p.strap, p.spec, p.deep, out);
        rect30(ctx, bx + 1, 22, 11, 2, p.trimLit);
        rect30(ctx, bx + 3, 14, 3, 2, p.glowCore);
      }
      return true;
    }
    case ITEM_IDS.WEAR_MARINE_PROPULSION_PACK: {
      bevel30(ctx, 6, 4, 18, 17, p.mid, p.spec, p.deep, out);
      rect30(ctx, 8, 6, 14, 3, p.trimLit);
      rect30(ctx, 11, 11, 8, 7, p.glowCore);
      rect30(ctx, 13, 13, 4, 3, p.glowBright);
      bevel30(ctx, 7, 20, 6, 5, p.strap, p.spec, p.deep, out);
      bevel30(ctx, 17, 20, 6, 5, p.strap, p.spec, p.deep, out);
      rect30(ctx, 9, 25, 2, 4, p.glowBright);
      rect30(ctx, 19, 25, 2, 4, p.glowBright);
      return true;
    }
  }
  return false;
}

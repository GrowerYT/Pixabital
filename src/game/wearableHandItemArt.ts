import { BLOCKGROVE_ART_THEME as THEME } from './artTheme.ts';
import { ITEM_IDS } from './catalogIds.ts';
import { PLAYER_MODEL_SCALE } from './constants.ts';

const INK = THEME.ink.outline; // #151b26 crisp pixel outline matching world blocks & modular character
const TEX = 2; // 2x2 logical pixels per texel

export type WornHandToolCategory = 'pickaxe' | 'hoe' | 'rod' | 'sword';
export type RodFlexVariant = 'rest' | 'reel' | 'yank';
export type WornHandVariantKey = 'rest' | 'swing_fwd' | 'swing_back' | 'strike' | 'raise';
export type WornHandGauntletStyle =
  | 'bare'
  | 'astro'
  | 'knight_iron'
  | 'knight_gold'
  | 'knight_obsidian'
  | 'knight_cosmonite'
  | 'knight_divine'
  | 'biohazard'
  | 'cyber_op'
  | 'titan_exo'
  | 'marine';

export interface WornHandItemVisualSpec {
  itemId: number;
  category: WornHandToolCategory;
  tier: number;
  /** Grip pivot in logical pixels (TEX=2 scaled) inside the item canvas */
  gripPivotX: number;
  gripPivotY: number;
  /** Tool head / rod tip coordinates in logical pixels inside the item canvas (per flex variant for rods) */
  tipOffsetX: number;
  tipOffsetY: number;
  reelTipOffsetX?: number;
  reelTipOffsetY?: number;
  yankTipOffsetX?: number;
  yankTipOffsetY?: number;
  /** Default carry angle offset (radians) relative to front hand arm vector at rest */
  baseCarryAngleRad: number;
  /** Ambient VFX tier kind */
  ambientVfx:
    | 'none'
    | 'titanium_glint'
    | 'crstalic_prism'
    | 'universium_cosmos'
    | 'darkdepth_lure'
    | 'cosmonite_astral'
    | 'divine_radiance';
}

export interface WornHandToolSlashVfxProfile {
  itemId: number;
  category: WornHandToolCategory | 'fist' | 'wrench';
  primaryArcColor: string;
  secondaryArcColor: string;
  coreArcColor: string;
  sparkColor: string;
  secondarySparkColor: string;
  dustColor: string;
  ringColor: string;
  arcThicknessScale: number;
  hasCrystalMotes: boolean;
  hasCosmicStars: boolean;
  isFurrowSpray: boolean;
}

export interface WornHandPoseInput {
  itemId: number;
  handVariant: WornHandVariantKey;
  grounded: boolean;
  isWalking: boolean;
  speedRatio: number;
  walkTheta: number;
  vy: number;
  landing: boolean;
  punching: boolean;
  punchProgress: number;
  actionKind: 'punch' | 'mine';
  fishingState: 'none' | 'hold' | 'reel' | 'yank';
  fishingYankProgress: number;
  nowMs: number;
}

export interface ComputedWornHandToolPose {
  /** Local coordinates inside `handFront` transform space (relative to shoulder pivot 0,0) */
  palmX: number;
  palmY: number;
  /** Local wrist rotation in radians inside `handFront` space */
  wristAngleRad: number;
  /** Selected rod flex variant when the equipped hand item is a fishing rod */
  rodFlex: RodFlexVariant;
  /** Local tip offset in `handFront` space after wrist rotation */
  tipLocalX: number;
  tipLocalY: number;
  /** Optional afterimage trail angles (radians) & intensity during sword cleave swings */
  swingRibbonAlpha?: number;
  swingTrailAngles?: number[];
}

/**
 * Canonical registry of all 19 Worn Hand Items (7 Pickaxes, 1 Farming Hoe, 6 Fishing Rods, 5 Knight Swords).
 */
export const WORN_HAND_ITEM_SPECS: Readonly<Record<number, WornHandItemVisualSpec>> = {
  // ==========================================================================
  // 7 Tiered Pickaxes (46x26 native 1px detail; leveled horizontally -> matching Swords)
  // ==========================================================================
  [ITEM_IDS.WOODEN_BRANCHAXE]: {
    itemId: ITEM_IDS.WOODEN_BRANCHAXE,
    category: 'pickaxe',
    tier: 1,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 39,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },
  [ITEM_IDS.STONETIP_PICKAXE]: {
    itemId: ITEM_IDS.STONETIP_PICKAXE,
    category: 'pickaxe',
    tier: 2,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 40,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },
  [ITEM_IDS.COOPER_PICKAXE]: {
    itemId: ITEM_IDS.COOPER_PICKAXE,
    category: 'pickaxe',
    tier: 3,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 41,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },
  [ITEM_IDS.IRON_PICKAXE]: {
    itemId: ITEM_IDS.IRON_PICKAXE,
    category: 'pickaxe',
    tier: 4,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 42,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },
  [ITEM_IDS.TITANIUM_PICKAXE]: {
    itemId: ITEM_IDS.TITANIUM_PICKAXE,
    category: 'pickaxe',
    tier: 5,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 43,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'titanium_glint',
  },
  [ITEM_IDS.CRSTALIC_PICKAXE]: {
    itemId: ITEM_IDS.CRSTALIC_PICKAXE,
    category: 'pickaxe',
    tier: 6,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 44,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'crstalic_prism',
  },
  [ITEM_IDS.UNIVERSIUM_PICKAXE]: {
    itemId: ITEM_IDS.UNIVERSIUM_PICKAXE,
    category: 'pickaxe',
    tier: 7,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 45,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'universium_cosmos',
  },

  // ==========================================================================
  // Cultivation Tool: Farming Hoe (46x26 native 1px detail; leveled horizontally ->)
  // ==========================================================================
  [ITEM_IDS.FARMING_HOE]: {
    itemId: ITEM_IDS.FARMING_HOE,
    category: 'hoe',
    tier: 2,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 40,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },

  // ==========================================================================
  // 6 Tiered Fishing Rods (18x18 texels = 36x36 logical px; 3 flex curves each)
  // ==========================================================================
  [ITEM_IDS.TOY_OF_A_ROD]: {
    itemId: ITEM_IDS.TOY_OF_A_ROD,
    category: 'rod',
    tier: 1,
    gripPivotX: 6,
    gripPivotY: 28,
    tipOffsetX: 31,
    tipOffsetY: 3,
    reelTipOffsetX: 32,
    reelTipOffsetY: 11,
    yankTipOffsetX: 26,
    yankTipOffsetY: 2,
    baseCarryAngleRad: -0.14,
    ambientVfx: 'none',
  },
  [ITEM_IDS.COMPETITIVE_FISHING_ROD]: {
    itemId: ITEM_IDS.COMPETITIVE_FISHING_ROD,
    category: 'rod',
    tier: 1,
    gripPivotX: 6,
    gripPivotY: 28,
    tipOffsetX: 31,
    tipOffsetY: 3,
    reelTipOffsetX: 32,
    reelTipOffsetY: 11,
    yankTipOffsetX: 26,
    yankTipOffsetY: 2,
    baseCarryAngleRad: -0.14,
    ambientVfx: 'none',
  },
  [ITEM_IDS.RUSTY_DUSTY_ROD]: {
    itemId: ITEM_IDS.RUSTY_DUSTY_ROD,
    category: 'rod',
    tier: 2,
    gripPivotX: 6,
    gripPivotY: 28,
    tipOffsetX: 31,
    tipOffsetY: 3,
    reelTipOffsetX: 32,
    reelTipOffsetY: 11,
    yankTipOffsetX: 26,
    yankTipOffsetY: 2,
    baseCarryAngleRad: -0.14,
    ambientVfx: 'none',
  },
  [ITEM_IDS.REINFORCED_STRONGMAN_ROD]: {
    itemId: ITEM_IDS.REINFORCED_STRONGMAN_ROD,
    category: 'rod',
    tier: 2,
    gripPivotX: 6,
    gripPivotY: 28,
    tipOffsetX: 31,
    tipOffsetY: 3,
    reelTipOffsetX: 32,
    reelTipOffsetY: 11,
    yankTipOffsetX: 26,
    yankTipOffsetY: 2,
    baseCarryAngleRad: -0.14,
    ambientVfx: 'none',
  },
  [ITEM_IDS.HOBBYIST_FISHING_ROD]: {
    itemId: ITEM_IDS.HOBBYIST_FISHING_ROD,
    category: 'rod',
    tier: 3,
    gripPivotX: 6,
    gripPivotY: 28,
    tipOffsetX: 32,
    tipOffsetY: 3,
    reelTipOffsetX: 33,
    reelTipOffsetY: 11,
    yankTipOffsetX: 27,
    yankTipOffsetY: 2,
    baseCarryAngleRad: -0.14,
    ambientVfx: 'darkdepth_lure',
  },
  [ITEM_IDS.UNIVERSAL_MASTER_ROD]: {
    itemId: ITEM_IDS.UNIVERSAL_MASTER_ROD,
    category: 'rod',
    tier: 4,
    gripPivotX: 6,
    gripPivotY: 28,
    tipOffsetX: 32,
    tipOffsetY: 3,
    reelTipOffsetX: 33,
    reelTipOffsetY: 11,
    yankTipOffsetX: 27,
    yankTipOffsetY: 2,
    baseCarryAngleRad: -0.14,
    ambientVfx: 'darkdepth_lure',
  },

  // ==========================================================================
  // 5 Tiered Paladin Knight Swords (48x26 native 1px detail; horizontal forward -> carry)
  // ==========================================================================
  [ITEM_IDS.WEAR_SWORD_COPPER]: {
    itemId: ITEM_IDS.WEAR_SWORD_COPPER,
    category: 'sword',
    tier: 1,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 42,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },
  [ITEM_IDS.WEAR_SWORD_IRON]: {
    itemId: ITEM_IDS.WEAR_SWORD_IRON,
    category: 'sword',
    tier: 2,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 43,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'none',
  },
  [ITEM_IDS.WEAR_SWORD_PLATINUM]: {
    itemId: ITEM_IDS.WEAR_SWORD_PLATINUM,
    category: 'sword',
    tier: 3,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 44,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'titanium_glint',
  },
  [ITEM_IDS.WEAR_SWORD_COSMONITE]: {
    itemId: ITEM_IDS.WEAR_SWORD_COSMONITE,
    category: 'sword',
    tier: 4,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 45,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'cosmonite_astral',
  },
  [ITEM_IDS.WEAR_SWORD_DIVINE]: {
    itemId: ITEM_IDS.WEAR_SWORD_DIVINE,
    category: 'sword',
    tier: 5,
    gripPivotX: 8,
    gripPivotY: 13,
    tipOffsetX: 46,
    tipOffsetY: 13,
    baseCarryAngleRad: 0.04,
    ambientVfx: 'divine_radiance',
  },
};

export function getWornHandItemSpec(itemId?: number | null): WornHandItemVisualSpec | null {
  if (typeof itemId !== 'number') return null;
  return WORN_HAND_ITEM_SPECS[itemId] ?? null;
}

export function isWornHandSwingTool(itemId?: number | null): boolean {
  const spec = getWornHandItemSpec(itemId);
  return Boolean(
    spec && (spec.category === 'pickaxe' || spec.category === 'hoe' || spec.category === 'sword')
  );
}

/**
 * Tool-matched Swing Slash Arc & Tile-Hit Impact Spark profiles for every Worn Hand Tool
 * (plus bare Fist and Tinker Wrench fallbacks).
 */
export const WORN_HAND_SLASH_VFX_PROFILES: Readonly<Record<number, WornHandToolSlashVfxProfile>> = {
  [ITEM_IDS.WOODEN_BRANCHAXE]: {
    itemId: ITEM_IDS.WOODEN_BRANCHAXE,
    category: 'pickaxe',
    primaryArcColor: '#cfa36e',
    secondaryArcColor: '#9c6b3b',
    coreArcColor: '#fef3c7',
    sparkColor: '#fde68a',
    secondarySparkColor: '#cfa36e',
    dustColor: '#9c6b3b',
    ringColor: '#cfa36e',
    arcThicknessScale: 0.95,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.STONETIP_PICKAXE]: {
    itemId: ITEM_IDS.STONETIP_PICKAXE,
    category: 'pickaxe',
    primaryArcColor: '#cbd5e1',
    secondaryArcColor: '#64748b',
    coreArcColor: '#f8fafc',
    sparkColor: '#e2e8f0',
    secondarySparkColor: '#94a3b8',
    dustColor: '#94a3b8',
    ringColor: '#cbd5e1',
    arcThicknessScale: 1.0,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.COOPER_PICKAXE]: {
    itemId: ITEM_IDS.COOPER_PICKAXE,
    category: 'pickaxe',
    primaryArcColor: '#fdba74',
    secondaryArcColor: '#e07a3c',
    coreArcColor: '#ffedd5',
    sparkColor: '#fb923c',
    secondarySparkColor: '#fed7aa',
    dustColor: '#c2410c',
    ringColor: '#fdba74',
    arcThicknessScale: 1.06,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.IRON_PICKAXE]: {
    itemId: ITEM_IDS.IRON_PICKAXE,
    category: 'pickaxe',
    primaryArcColor: '#e2e8f0',
    secondaryArcColor: '#64748b',
    coreArcColor: '#ffffff',
    sparkColor: '#f8fafc',
    secondarySparkColor: '#93c5fd',
    dustColor: '#94a3b8',
    ringColor: '#e2e8f0',
    arcThicknessScale: 1.1,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.TITANIUM_PICKAXE]: {
    itemId: ITEM_IDS.TITANIUM_PICKAXE,
    category: 'pickaxe',
    primaryArcColor: '#7dd3fc',
    secondaryArcColor: '#0284c7',
    coreArcColor: '#f0f9ff',
    sparkColor: '#38bdf8',
    secondarySparkColor: '#e0f2fe',
    dustColor: '#bae6fd',
    ringColor: '#38bdf8',
    arcThicknessScale: 1.18,
    hasCrystalMotes: true,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.CRSTALIC_PICKAXE]: {
    itemId: ITEM_IDS.CRSTALIC_PICKAXE,
    category: 'pickaxe',
    primaryArcColor: '#c084fc',
    secondaryArcColor: '#38bdf8',
    coreArcColor: '#f5d0fe',
    sparkColor: '#e879f9',
    secondarySparkColor: '#67e8f9',
    dustColor: '#a855f7',
    ringColor: '#c084fc',
    arcThicknessScale: 1.26,
    hasCrystalMotes: true,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.UNIVERSIUM_PICKAXE]: {
    itemId: ITEM_IDS.UNIVERSIUM_PICKAXE,
    category: 'pickaxe',
    primaryArcColor: '#fbbf24',
    secondaryArcColor: '#9333ea',
    coreArcColor: '#fef08a',
    sparkColor: '#fde047',
    secondarySparkColor: '#c084fc',
    dustColor: '#f59e0b',
    ringColor: '#fbbf24',
    arcThicknessScale: 1.35,
    hasCrystalMotes: true,
    hasCosmicStars: true,
    isFurrowSpray: false,
  },
  [ITEM_IDS.FARMING_HOE]: {
    itemId: ITEM_IDS.FARMING_HOE,
    category: 'hoe',
    primaryArcColor: '#fde68a',
    secondaryArcColor: '#92400e',
    coreArcColor: '#fef9c3',
    sparkColor: '#fde047',
    secondarySparkColor: '#b45309',
    dustColor: '#8b5a2b',
    ringColor: '#fbbf24',
    arcThicknessScale: 1.08,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: true,
  },
  [ITEM_IDS.WEAR_SWORD_COPPER]: {
    itemId: ITEM_IDS.WEAR_SWORD_COPPER,
    category: 'sword',
    primaryArcColor: '#fdba74',
    secondaryArcColor: '#ea580c',
    coreArcColor: '#ffedd5',
    sparkColor: '#fb923c',
    secondarySparkColor: '#fed7aa',
    dustColor: '#9a3412',
    ringColor: '#fdba74',
    arcThicknessScale: 1.08,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.WEAR_SWORD_IRON]: {
    itemId: ITEM_IDS.WEAR_SWORD_IRON,
    category: 'sword',
    primaryArcColor: '#f8fafc',
    secondaryArcColor: '#ef4444',
    coreArcColor: '#ffffff',
    sparkColor: '#fca5a5',
    secondarySparkColor: '#cbd5e1',
    dustColor: '#94a3b8',
    ringColor: '#ef4444',
    arcThicknessScale: 1.16,
    hasCrystalMotes: false,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.WEAR_SWORD_PLATINUM]: {
    itemId: ITEM_IDS.WEAR_SWORD_PLATINUM,
    category: 'sword',
    primaryArcColor: '#fef08a',
    secondaryArcColor: '#38bdf8',
    coreArcColor: '#ffffff',
    sparkColor: '#fde047',
    secondarySparkColor: '#7dd3fc',
    dustColor: '#bae6fd',
    ringColor: '#38bdf8',
    arcThicknessScale: 1.24,
    hasCrystalMotes: true,
    hasCosmicStars: false,
    isFurrowSpray: false,
  },
  [ITEM_IDS.WEAR_SWORD_COSMONITE]: {
    itemId: ITEM_IDS.WEAR_SWORD_COSMONITE,
    category: 'sword',
    primaryArcColor: '#67e8f9',
    secondaryArcColor: '#6366f1',
    coreArcColor: '#ffffff',
    sparkColor: '#22d3ee',
    secondarySparkColor: '#e879f9',
    dustColor: '#818cf8',
    ringColor: '#22d3ee',
    arcThicknessScale: 1.32,
    hasCrystalMotes: true,
    hasCosmicStars: true,
    isFurrowSpray: false,
  },
  [ITEM_IDS.WEAR_SWORD_DIVINE]: {
    itemId: ITEM_IDS.WEAR_SWORD_DIVINE,
    category: 'sword',
    primaryArcColor: '#fef08a',
    secondaryArcColor: '#f59e0b',
    coreArcColor: '#ffffff',
    sparkColor: '#ffffff',
    secondarySparkColor: '#fde047',
    dustColor: '#fef08a',
    ringColor: '#facc15',
    arcThicknessScale: 1.4,
    hasCrystalMotes: true,
    hasCosmicStars: true,
    isFurrowSpray: false,
  },
};

const DEFAULT_FIST_SLASH_PROFILE: WornHandToolSlashVfxProfile = {
  itemId: ITEM_IDS.FIST,
  category: 'fist',
  primaryArcColor: '#fef08a',
  secondaryArcColor: '#f59e0b',
  coreArcColor: '#ffffff',
  sparkColor: '#fde047',
  secondarySparkColor: '#fef9c3',
  dustColor: '#d6c6a8',
  ringColor: '#fef08a',
  arcThicknessScale: 0.9,
  hasCrystalMotes: false,
  hasCosmicStars: false,
  isFurrowSpray: false,
};

const DEFAULT_WRENCH_SLASH_PROFILE: WornHandToolSlashVfxProfile = {
  itemId: ITEM_IDS.WRENCH,
  category: 'wrench',
  primaryArcColor: '#8cf7ee',
  secondaryArcColor: '#0284c7',
  coreArcColor: '#e0f2fe',
  sparkColor: '#38bdf8',
  secondarySparkColor: '#a5f3fc',
  dustColor: '#94a3b8',
  ringColor: '#38bdf8',
  arcThicknessScale: 0.95,
  hasCrystalMotes: false,
  hasCosmicStars: false,
  isFurrowSpray: false,
};

/**
 * Resolves the active swing slash & impact spark profile from the selected item or equipped worn hand item.
 */
export function getWornHandToolSlashVfxProfile(
  activeItemId?: number | null,
  equippedHandId?: number | null
): WornHandToolSlashVfxProfile {
  if (typeof activeItemId === 'number' && WORN_HAND_SLASH_VFX_PROFILES[activeItemId]) {
    return WORN_HAND_SLASH_VFX_PROFILES[activeItemId];
  }
  if (typeof equippedHandId === 'number' && WORN_HAND_SLASH_VFX_PROFILES[equippedHandId]) {
    return WORN_HAND_SLASH_VFX_PROFILES[equippedHandId];
  }
  if (activeItemId === ITEM_IDS.WRENCH) {
    return DEFAULT_WRENCH_SLASH_PROFILE;
  }
  return DEFAULT_FIST_SLASH_PROFILE;
}

/**
 * Palm socket positions inside `handFront` local coordinate space (shoulder pivot is 0,0)
 * for each of the 5 `HandVariant` frames.
 */
const HAND_VARIANT_PALM_SOCKETS: Readonly<
  Record<WornHandVariantKey, { palmX: number; palmY: number; wristBaseAngle: number }>
> = {
  rest: { palmX: 1, palmY: 19, wristBaseAngle: 0.14 },
  swing_fwd: { palmX: 3, palmY: 18, wristBaseAngle: 0.28 },
  swing_back: { palmX: -1, palmY: 18, wristBaseAngle: -0.18 },
  strike: { palmX: 2, palmY: 20, wristBaseAngle: 0.42 },
  raise: { palmX: 2, palmY: 17, wristBaseAngle: -0.12 },
};

/**
 * Computes the decoupled wrist socket transform, dynamic wrist rotation, rod flex state,
 * and transformed tool-tip offset for the currently equipped Worn Hand Item.
 */
export function computeWornHandToolPose(input: WornHandPoseInput): ComputedWornHandToolPose | null {
  const spec = getWornHandItemSpec(input.itemId);
  if (!spec) return null;

  const socket = HAND_VARIANT_PALM_SOCKETS[input.handVariant] ?? HAND_VARIANT_PALM_SOCKETS.rest;
  const isHorizontalLevelTool =
    spec.category === 'sword' || spec.category === 'pickaxe' || spec.category === 'hoe';
  const palmX = socket.palmX;
  const palmY = socket.palmY;
  let wristAngleRad = isHorizontalLevelTool
    ? spec.baseCarryAngleRad
    : socket.wristBaseAngle + spec.baseCarryAngleRad;
  let rodFlex: RodFlexVariant = 'rest';
  let swingRibbonAlpha = 0;
  let swingTrailAngles: number[] | undefined;

  if (spec.category === 'rod' && input.fishingState !== 'none') {
    if (input.fishingState === 'hold') {
      rodFlex = 'rest';
      wristAngleRad = 0.08 + Math.sin(input.nowMs * 0.0032) * 0.03;
    } else if (input.fishingState === 'reel') {
      rodFlex = 'reel';
      // Taut fighting vibration at the wrist
      wristAngleRad = 0.16 + Math.sin(input.nowMs * 0.045) * 0.055;
    } else if (input.fishingState === 'yank') {
      rodFlex = 'yank';
      const yp = Math.max(0, Math.min(1, input.fishingYankProgress));
      wristAngleRad = -0.22 - Math.sin(yp * Math.PI) * 0.24;
    }
  } else if (input.punching && spec.category === 'sword') {
    // 3-Phase Paladin Sword Cleave starting from horizontal forward level (->)
    const p = Math.max(0, Math.min(1, input.punchProgress));
    if (p < 0.22) {
      const t = p / 0.22;
      wristAngleRad = spec.baseCarryAngleRad + 0.61 * t;
    } else if (p < 0.68) {
      const t = (p - 0.22) / 0.46;
      const snap = Math.sin(t * Math.PI * 0.5);
      wristAngleRad = 0.65 + 1.0 * snap;
      swingRibbonAlpha = Math.max(0.18, Math.sin(t * Math.PI));
      swingTrailAngles = [
        wristAngleRad - 0.18,
        wristAngleRad - 0.38,
        wristAngleRad - 0.62,
      ];
    } else {
      const t = (p - 0.68) / 0.32;
      const relax = 1 - t;
      wristAngleRad = 1.65 * relax + spec.baseCarryAngleRad * t;
      if (t < 0.45) {
        swingRibbonAlpha = (1 - t / 0.45) * 0.42;
        swingTrailAngles = [wristAngleRad - 0.16, wristAngleRad - 0.34];
      }
    }
  } else if (input.punching) {
    // 3-Phase Aimed Tool Swing wrist snap starting cleanly from horizontal carry baseline
    const p = Math.max(0, Math.min(1, input.punchProgress));
    const restAngle = isHorizontalLevelTool
      ? spec.baseCarryAngleRad
      : socket.wristBaseAngle + spec.baseCarryAngleRad;
    if (p < 0.22) {
      const t = p / 0.22;
      wristAngleRad = restAngle - 0.58 * t;
    } else if (p < 0.68) {
      const t = (p - 0.22) / 0.46;
      const snap = Math.sin(t * Math.PI * 0.5);
      wristAngleRad = restAngle - 0.58 + 1.12 * snap;
    } else {
      const t = (p - 0.68) / 0.32;
      const relax = 1 - t;
      wristAngleRad = (restAngle + 0.54) * relax + restAngle * t;
    }
  } else if (!input.grounded) {
    // Airborne inertia counter-tilt (gentle dampening on leveled horizontal tools & swords)
    const mult = isHorizontalLevelTool ? 0.45 : 1;
    if (input.vy < 0) {
      wristAngleRad += -0.18 * mult;
    } else {
      wristAngleRad += 0.22 * mult;
    }
  } else if (input.landing) {
    // Landing crouch shock recoil
    wristAngleRad += isHorizontalLevelTool ? 0.1 : 0.26;
  } else if (input.isWalking) {
    // Secondary pendulum inertia lag during walking stride
    const mult = isHorizontalLevelTool ? 0.45 : 1;
    const wristLag = Math.sin(input.walkTheta - 0.55) * 0.14 * mult * input.speedRatio;
    wristAngleRad += wristLag;
  } else {
    // Idle breathing subtle delayed wrist cant (leveled tools & swords stay flat horizontally ->)
    const amp = isHorizontalLevelTool ? 0.015 : 0.045;
    const breathLag = Math.sin(input.nowMs * 0.0036 - 0.75) * amp;
    wristAngleRad += breathLag;
  }

  const rawTipX =
    rodFlex === 'reel'
      ? (spec.reelTipOffsetX ?? spec.tipOffsetX)
      : rodFlex === 'yank'
        ? (spec.yankTipOffsetX ?? spec.tipOffsetX)
        : spec.tipOffsetX;
  const rawTipY =
    rodFlex === 'reel'
      ? (spec.reelTipOffsetY ?? spec.tipOffsetY)
      : rodFlex === 'yank'
        ? (spec.yankTipOffsetY ?? spec.tipOffsetY)
        : spec.tipOffsetY;

  const relTipX = rawTipX - spec.gripPivotX;
  const relTipY = rawTipY - spec.gripPivotY;
  const cosW = Math.cos(wristAngleRad);
  const sinW = Math.sin(wristAngleRad);

  const tipLocalX = palmX + relTipX * cosW - relTipY * sinW;
  const tipLocalY = palmY + relTipX * sinW + relTipY * cosW;

  return {
    palmX,
    palmY,
    wristAngleRad,
    rodFlex,
    tipLocalX,
    tipLocalY,
    ...(swingRibbonAlpha > 0.01 && swingTrailAngles
      ? { swingRibbonAlpha, swingTrailAngles }
      : {}),
  };
}

/**
 * Computes the exact world/screen pixel offset from the player character's `(centerX, groundBottomY)`
 * to the tip of the equipped Worn Hand Item (e.g. Fishing Rod top eyelet or Pickaxe tip).
 */
export function computeEquippedHandItemTipWorldPos(params: {
  centerX: number;
  groundBottomY: number;
  facing: 1 | -1;
  scaleX: number;
  scaleY: number;
  handFrontX: number;
  handFrontY: number;
  handFrontAngleRad: number;
  pose: ComputedWornHandToolPose;
}): { tipX: number; tipY: number } {
  const {
    centerX,
    groundBottomY,
    facing,
    scaleX,
    scaleY,
    handFrontX,
    handFrontY,
    handFrontAngleRad,
    pose,
  } = params;

  const cosA = Math.cos(handFrontAngleRad);
  const sinA = Math.sin(handFrontAngleRad);
  const rigTipX = handFrontX + pose.tipLocalX * cosA - pose.tipLocalY * sinA;
  const rigTipY = handFrontY + pose.tipLocalX * sinA + pose.tipLocalY * cosA;

  return {
    tipX: centerX + rigTipX * facing * scaleX * PLAYER_MODEL_SCALE,
    tipY: groundBottomY + rigTipY * scaleY * PLAYER_MODEL_SCALE,
  };
}

function createTexelBuffer(gridW: number, gridH: number) {
  const cells: (string | null)[] = new Array(gridW * gridH).fill(null);

  const set = (x: number, y: number, col: string | null) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return;
    cells[iy * gridW + ix] = col;
  };

  const get = (x: number, y: number): string | null => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return null;
    return cells[iy * gridW + ix];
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
   * Automatically wraps any filled non-outline texels with a crisp 1-texel INK (#151b26) outline
   * so every Worn Hand Item matches the modular character's pixel-art ink silhouette.
   */
  const applyInkOutline = () => {
    const outlineCoords: Array<[number, number]> = [];
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (get(x, y) !== null) continue;
        const hasNeighbor =
          (get(x - 1, y) !== null && get(x - 1, y) !== INK) ||
          (get(x + 1, y) !== null && get(x + 1, y) !== INK) ||
          (get(x, y - 1) !== null && get(x, y - 1) !== INK) ||
          (get(x, y + 1) !== null && get(x, y + 1) !== INK);
        if (hasNeighbor) {
          outlineCoords.push([x, y]);
        }
      }
    }
    for (const [ox, oy] of outlineCoords) {
      set(ox, oy, INK);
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

  return { set, get, fill, applyInkOutline, toCanvas };
}

interface PickaxePalette {
  shaftLit: string;
  shaftShade: string;
  wrapCol: string;
  headLit: string;
  headMid: string;
  headShade: string;
  accentCol: string;
  coreGemCol?: string;
}

const PICKAXE_PALETTES: Readonly<Record<number, PickaxePalette>> = {
  [ITEM_IDS.WOODEN_BRANCHAXE]: {
    shaftLit: '#b57c4a',
    shaftShade: '#6e4724',
    wrapCol: '#d6b887',
    headLit: '#cfa36e',
    headMid: '#9c6b3b',
    headShade: '#5c3c1e',
    accentCol: '#fef3c7',
  },
  [ITEM_IDS.STONETIP_PICKAXE]: {
    shaftLit: '#9c6638',
    shaftShade: '#5c3a1e',
    wrapCol: '#78350f',
    headLit: '#e2e8f0',
    headMid: '#94a3b8',
    headShade: '#475569',
    accentCol: '#f8fafc',
  },
  [ITEM_IDS.COOPER_PICKAXE]: {
    shaftLit: '#8f5732',
    shaftShade: '#4a2912',
    wrapCol: '#fb923c',
    headLit: '#fdba74',
    headMid: '#e07a3c',
    headShade: '#9a3412',
    accentCol: '#ffedd5',
  },
  [ITEM_IDS.IRON_PICKAXE]: {
    shaftLit: '#7c5333',
    shaftShade: '#3e2716',
    wrapCol: '#64748b',
    headLit: '#f8fafc',
    headMid: '#cbd5e1',
    headShade: '#475569',
    accentCol: '#ffffff',
  },
  [ITEM_IDS.TITANIUM_PICKAXE]: {
    shaftLit: '#475569',
    shaftShade: '#1e293b',
    wrapCol: '#38bdf8',
    headLit: '#e0f2fe',
    headMid: '#7dd3fc',
    headShade: '#0369a1',
    accentCol: '#ffffff',
    coreGemCol: '#38bdf8',
  },
  [ITEM_IDS.CRSTALIC_PICKAXE]: {
    shaftLit: '#4c1d95',
    shaftShade: '#2e1065',
    wrapCol: '#38bdf8',
    headLit: '#f5d0fe',
    headMid: '#c084fc',
    headShade: '#6b21a8',
    accentCol: '#67e8f9',
    coreGemCol: '#38bdf8',
  },
  [ITEM_IDS.UNIVERSIUM_PICKAXE]: {
    shaftLit: '#581c87',
    shaftShade: '#2e1065',
    wrapCol: '#fbbf24',
    headLit: '#fef08a',
    headMid: '#fbbf24',
    headShade: '#b45309',
    accentCol: '#ffffff',
    coreGemCol: '#a855f7',
  },
};

function createHiResPixelBuffer(gridW: number, gridH: number) {
  const cells: (string | null)[] = new Array(gridW * gridH).fill(null);

  const set = (x: number, y: number, col: string | null) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return;
    cells[iy * gridW + ix] = col;
  };

  const get = (x: number, y: number): string | null => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return null;
    return cells[iy * gridW + ix];
  };

  const fill = (x: number, y: number, w: number, h: number, col: string | null) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        set(x + dx, y + dy, col);
      }
    }
  };

  const applyInkOutline = () => {
    const outline: Array<[number, number]> = [];
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (get(x, y) !== null) continue;
        const n =
          (get(x - 1, y) !== null && get(x - 1, y) !== INK) ||
          (get(x + 1, y) !== null && get(x + 1, y) !== INK) ||
          (get(x, y - 1) !== null && get(x, y - 1) !== INK) ||
          (get(x, y + 1) !== null && get(x, y + 1) !== INK);
        if (n) outline.push([x, y]);
      }
    }
    for (const [ox, oy] of outline) set(ox, oy, INK);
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

  return { set, get, fill, applyInkOutline, toCanvas };
}

/**
 * Upscaled, natively horizontal (46x26 1px-texel) Pickaxes aligned symmetrically
 * on the forward axis (cy = 13) to match Paladin Swords in scale and crispness.
 */
function buildPickaxeWearableCanvas(itemId: number): HTMLCanvasElement {
  const pal = PICKAXE_PALETTES[itemId] ?? PICKAXE_PALETTES[ITEM_IDS.IRON_PICKAXE];
  const spec = WORN_HAND_ITEM_SPECS[itemId];
  const tier = spec?.tier ?? 4;
  const b = createHiResPixelBuffer(46, 26);
  const cy = 13;
  const headX = Math.min(35, 29 + tier); // Escalates T1=30 .. T7=35

  // 1. Sculpted Pommel Cap (x=2..4) & Ergonomic Horizontal Shaft (x=5..headX)
  b.fill(2, cy - 2, 2, 4, pal.wrapCol);
  b.fill(4, cy - 1, 1, 2, pal.shaftShade);
  for (let x = 5; x < headX; x++) {
    b.set(x, cy - 1, x % 4 === 0 ? pal.wrapCol : pal.shaftLit);
    b.set(x, cy, pal.shaftShade);
    if (x >= 7 && x <= 11) {
      // Ribbed palm wrap at gripPivot (8, 13)
      b.set(x, cy - 1, x % 2 === 0 ? pal.wrapCol : pal.shaftLit);
      b.set(x, cy + 1, pal.shaftShade);
    }
  }

  // 2. Heavy Reinforced Pickaxe Collar Socket at (headX - 2 .. headX + 2, cy - 3 .. cy + 2)
  b.fill(headX - 2, cy - 3, 4, 6, pal.headMid);
  b.fill(headX - 1, cy - 3, 2, 2, pal.headLit);
  b.fill(headX - 2, cy + 1, 3, 2, pal.headShade);
  b.fill(headX + 1, cy - 2, 2, 4, pal.headLit);
  // Forward central ram spike terminating cleanly on tipOffsetX
  const spikeEndX = Math.min(44, (spec?.tipOffsetX ?? 42) - 1);
  for (let x = headX + 2; x <= spikeEndX; x++) {
    b.set(x, cy - 1, pal.headLit);
    b.set(x, cy, x === spikeEndX ? pal.accentCol : pal.headMid);
  }
  b.set(spikeEndX + 1, cy, pal.accentCol);

  if (pal.coreGemCol) {
    b.fill(headX - 1, cy - 1, 2, 2, pal.coreGemCol);
    b.set(headX - 1, cy - 1, pal.accentCol);
  }

  // 3. Swept Vertical-Arc Crescent Pickaxe Flukes (Upper Spike & Lower Spike)
  const armSpan = tier >= 5 ? 9 : tier >= 3 ? 8 : 7;
  for (let dy = 2; dy <= armSpan; dy++) {
    const curveBack = Math.floor((dy * dy) / 14);
    const ux = headX - curveBack;
    const isTip = dy === armSpan;
    // Upper fluke
    b.set(ux - 1, cy - dy, isTip ? pal.accentCol : pal.headShade);
    b.set(ux, cy - dy, isTip ? pal.accentCol : pal.headMid);
    b.set(ux + 1, cy - dy, isTip ? pal.headLit : pal.headLit);
    if (!isTip) b.set(ux + 2, cy - dy, dy < 4 ? pal.accentCol : pal.headLit);
    // Lower fluke
    b.set(ux - 1, cy + dy - 1, isTip ? pal.accentCol : pal.headShade);
    b.set(ux, cy + dy - 1, isTip ? pal.accentCol : pal.headMid);
    b.set(ux + 1, cy + dy - 1, isTip ? pal.headLit : pal.headLit);
    if (!isTip) b.set(ux + 2, cy + dy - 1, dy < 4 ? pal.accentCol : pal.headLit);
  }

  // High-tier crystal/cosmic tine accents on Titanium, Crstalic, Universium
  if (tier >= 5) {
    b.set(headX + 2, cy - 3, pal.accentCol);
    b.set(headX + 2, cy + 2, pal.accentCol);
  }
  if (tier >= 6) {
    b.set(headX - 2, cy - armSpan - 1, pal.accentCol);
    b.set(headX - 2, cy + armSpan, pal.accentCol);
  }

  b.applyInkOutline();
  return b.toCanvas();
}

/**
 * Upscaled, natively horizontal (46x26 1px-texel) Farming Hoe aligned on cy = 13.
 */
function buildFarmingHoeWearableCanvas(): HTMLCanvasElement {
  const b = createHiResPixelBuffer(46, 26);
  const cy = 13;
  const collarX = 33;

  // 1. Ash-wood Handle & Brass Pommel (x=2..33, centered on gripPivot 8,13)
  b.fill(2, cy - 2, 2, 4, '#d97706');
  b.set(4, cy - 1, '#92400e');
  for (let x = 5; x < collarX; x++) {
    b.set(x, cy - 1, '#c98e54');
    b.set(x, cy, '#78350f');
    if (x >= 7 && x <= 11) {
      b.set(x, cy - 1, x % 2 === 0 ? '#d97706' : '#c98e54');
      b.set(x, cy + 1, '#5c2808');
    }
  }

  // 2. Brass Reinforcement Collar & Forward Socket (x=33..40)
  b.fill(collarX, cy - 2, 4, 4, '#f59e0b');
  b.fill(collarX + 1, cy - 2, 2, 1, '#fef08a');
  b.fill(collarX + 4, cy - 1, 3, 2, '#e2e8f0');
  b.set(40, cy, '#ffffff');

  // 3. Swept Downward Cultivation Steel Adze Blade (y = cy .. cy + 8)
  for (let dy = 1; dy <= 8; dy++) {
    const bx = collarX + 3 - Math.floor(dy / 4);
    b.set(bx - 1, cy + dy, '#64748b');
    b.set(bx, cy + dy, '#cbd5e1');
    b.set(bx + 1, cy + dy, dy >= 6 ? '#ffffff' : '#f8fafc');
    b.set(bx + 2, cy + dy, dy === 8 ? '#ffffff' : '#e2e8f0');
  }
  b.set(collarX + 3, cy + 9, '#ffffff');

  b.applyInkOutline();
  return b.toCanvas();
}

interface RodPalette {
  gripCol: string;
  gripShade: string;
  reelCol: string;
  reelAccent: string;
  rodLit: string;
  rodShade: string;
  guideCol: string;
  tipGlowCol: string;
}

const ROD_PALETTES: Readonly<Record<number, RodPalette>> = {
  [ITEM_IDS.TOY_OF_A_ROD]: {
    gripCol: '#d6a165',
    gripShade: '#8c5828',
    reelCol: '#38bdf8',
    reelAccent: '#fde047',
    rodLit: '#7dd3fc',
    rodShade: '#0284c7',
    guideCol: '#e0f2fe',
    tipGlowCol: '#ef4444',
  },
  [ITEM_IDS.COMPETITIVE_FISHING_ROD]: {
    gripCol: '#1e3a8a',
    gripShade: '#172554',
    reelCol: '#e2e8f0',
    reelAccent: '#38bdf8',
    rodLit: '#f0f9ff',
    rodShade: '#0284c7',
    guideCol: '#7dd3fc',
    tipGlowCol: '#38bdf8',
  },
  [ITEM_IDS.RUSTY_DUSTY_ROD]: {
    gripCol: '#78350f',
    gripShade: '#451a03',
    reelCol: '#fbbf24',
    reelAccent: '#fef08a',
    rodLit: '#34d399',
    rodShade: '#059669',
    guideCol: '#fcd34d',
    tipGlowCol: '#6ee7b7',
  },
  [ITEM_IDS.REINFORCED_STRONGMAN_ROD]: {
    gripCol: '#334155',
    gripShade: '#0f172a',
    reelCol: '#f59e0b',
    reelAccent: '#fef08a',
    rodLit: '#fbbf24',
    rodShade: '#b45309',
    guideCol: '#fef08a',
    tipGlowCol: '#fde047',
  },
  [ITEM_IDS.HOBBYIST_FISHING_ROD]: {
    gripCol: '#3b0764',
    gripShade: '#1e1b4b',
    reelCol: '#e879f9',
    reelAccent: '#38bdf8',
    rodLit: '#e879f9',
    rodShade: '#701a75',
    guideCol: '#38bdf8',
    tipGlowCol: '#67e8f9',
  },
  [ITEM_IDS.UNIVERSAL_MASTER_ROD]: {
    gripCol: '#311042',
    gripShade: '#0f172a',
    reelCol: '#fbbf24',
    reelAccent: '#67e8f9',
    rodLit: '#f0abfc',
    rodShade: '#86198f',
    guideCol: '#fde047',
    tipGlowCol: '#38bdf8',
  },
};

/**
 * Polished 36x36 native 1px-detail Fishing Rod canvas preserving exact gripPivot (6,28)
 * and exact tip sockets across rest/reel/yank flex states plus slight upward tilt exception.
 */
function buildFishingRodWearableCanvas(itemId: number, flex: RodFlexVariant): HTMLCanvasElement {
  const pal = ROD_PALETTES[itemId] ?? ROD_PALETTES[ITEM_IDS.TOY_OF_A_ROD];
  const b = createHiResPixelBuffer(36, 36);

  // 1. Cork / Carbon Ergonomic Handle & Pommel Butt Cap (around gripPivot 6, 28)
  b.fill(2, 31, 2, 3, pal.reelAccent);
  for (let i = 0; i < 8; i++) {
    const gx = 3 + i;
    const gy = 31 - i;
    b.fill(gx, gy, 2, 2, i % 3 === 0 ? pal.gripShade : pal.gripCol);
    b.set(gx, gy, pal.gripCol);
    b.set(gx + 1, gy + 1, pal.gripShade);
  }

  // 2. Detailed Metallic Spinning Reel Spool & Crank Arm (x=10..15, y=24..29)
  b.fill(10, 25, 4, 4, pal.reelCol);
  b.fill(11, 26, 2, 2, pal.reelAccent);
  b.set(14, 26, pal.guideCol);
  b.set(14, 27, pal.gripShade);
  b.set(13, 29, pal.gripShade);

  // 3. Tapered Flexing Blank & Micro Line Guides (matching 2x coordinates of 18x18 tip anchor)
  const rawPts: Array<[number, number]> =
    flex === 'reel'
      ? [
          [10, 24], [12, 22], [14, 20], [16, 18], [18, 16], [20, 14],
          [22, 12], [24, 10], [26, 10], [28, 10], [30, 10], [32, 11],
        ]
      : flex === 'yank'
        ? [
            [10, 24], [12, 22], [14, 18], [16, 16], [18, 12], [20, 10],
            [22, 8], [24, 6], [25, 4], [27, 2],
          ]
        : [
            [10, 24], [12, 22], [14, 20], [16, 18], [18, 16], [20, 14],
            [22, 12], [24, 10], [26, 8], [28, 6], [30, 4], [32, 3],
          ];

  for (let i = 0; i < rawPts.length - 1; i++) {
    const [x0, y0] = rawPts[i];
    const [x1, y1] = rawPts[i + 1];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const thick = i < 4 ? 2 : 1;
    for (let s = 0; s <= steps; s++) {
      const px = Math.round(x0 + ((x1 - x0) * s) / Math.max(1, steps));
      const py = Math.round(y0 + ((y1 - y0) * s) / Math.max(1, steps));
      b.set(px, py, pal.rodLit);
      if (thick > 1) {
        b.set(px, py + 1, pal.rodShade);
      }
    }
    // Line guide rings along blank
    if (i > 0 && i % 3 === 0) {
      b.set(x0, y0 - 1, pal.guideCol);
      b.set(x0 + 1, y0, pal.guideCol);
    }
  }

  // Glowing Ceramic Rod Tip Ferrule
  const [tipX, tipY] = rawPts[rawPts.length - 1];
  b.fill(tipX - 1, tipY - 1, 2, 2, pal.tipGlowCol);
  b.set(tipX, tipY, '#ffffff');

  b.applyInkOutline();
  return b.toCanvas();
}

interface KnightSwordPalette {
  bladeSpec: string;
  bladeEdge: string;
  bladeMid: string;
  bladeShade: string;
  bladeFuller: string;
  guardSpec: string;
  guardLit: string;
  guardShade: string;
  hiltWrap: string;
  hiltShade: string;
  pommelGem: string;
  glintCol: string;
  ribbonCol: string;
  runeCol?: string;
}

const KNIGHT_SWORD_PALETTES: Readonly<Record<number, KnightSwordPalette>> = {
  [ITEM_IDS.WEAR_SWORD_COPPER]: {
    bladeSpec: '#fff7ed',
    bladeEdge: '#fed7aa',
    bladeMid: '#e07a3c',
    bladeShade: '#b45309',
    bladeFuller: '#7c2d12',
    guardSpec: '#fef3c7',
    guardLit: '#d97706',
    guardShade: '#78350f',
    hiltWrap: '#78350f',
    hiltShade: '#451a03',
    pommelGem: '#fb923c',
    glintCol: '#fed7aa',
    ribbonCol: '#fb923c',
  },
  [ITEM_IDS.WEAR_SWORD_IRON]: {
    bladeSpec: '#ffffff',
    bladeEdge: '#f1f5f9',
    bladeMid: '#cbd5e1',
    bladeShade: '#64748b',
    bladeFuller: '#334155',
    guardSpec: '#f8fafc',
    guardLit: '#94a3b8',
    guardShade: '#334155',
    hiltWrap: '#991b1b',
    hiltShade: '#450a0a',
    pommelGem: '#ef4444',
    glintCol: '#f8fafc',
    ribbonCol: '#ef4444',
  },
  [ITEM_IDS.WEAR_SWORD_PLATINUM]: {
    bladeSpec: '#ffffff',
    bladeEdge: '#f8fafc',
    bladeMid: '#dbeafe',
    bladeShade: '#94a3b8',
    bladeFuller: '#475569',
    guardSpec: '#ffffff',
    guardLit: '#fef08a',
    guardShade: '#ca8a04',
    hiltWrap: '#1d4ed8',
    hiltShade: '#1e3a8a',
    pommelGem: '#38bdf8',
    glintCol: '#bae6fd',
    ribbonCol: '#38bdf8',
    runeCol: '#38bdf8',
  },
  [ITEM_IDS.WEAR_SWORD_COSMONITE]: {
    bladeSpec: '#ffffff',
    bladeEdge: '#67e8f9',
    bladeMid: '#6366f1',
    bladeShade: '#3730a3',
    bladeFuller: '#1e1b4b',
    guardSpec: '#e0e7ff',
    guardLit: '#a855f7',
    guardShade: '#312e81',
    hiltWrap: '#1e1b4b',
    hiltShade: '#09071a',
    pommelGem: '#e879f9',
    glintCol: '#67e8f9',
    ribbonCol: '#22d3ee',
    runeCol: '#22d3ee',
  },
  [ITEM_IDS.WEAR_SWORD_DIVINE]: {
    bladeSpec: '#ffffff',
    bladeEdge: '#fffbeb',
    bladeMid: '#fef08a',
    bladeShade: '#eab308',
    bladeFuller: '#b45309',
    guardSpec: '#ffffff',
    guardLit: '#fde047',
    guardShade: '#a16207',
    hiltWrap: '#b91c1c',
    hiltShade: '#7f1d1d',
    pommelGem: '#fef08a',
    glintCol: '#ffffff',
    ribbonCol: '#facc15',
    runeCol: '#ffffff',
  },
};

function createHiResSwordBuffer(gridW: number, gridH: number) {
  const cells: (string | null)[] = new Array(gridW * gridH).fill(null);

  const set = (x: number, y: number, col: string | null) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return;
    cells[iy * gridW + ix] = col;
  };

  const get = (x: number, y: number): string | null => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= gridW || iy < 0 || iy >= gridH) return null;
    return cells[iy * gridW + ix];
  };

  const fill = (x: number, y: number, w: number, h: number, col: string | null) => {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        set(x + dx, y + dy, col);
      }
    }
  };

  const applyInkOutline = () => {
    const outline: Array<[number, number]> = [];
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (get(x, y) !== null) continue;
        const n =
          (get(x - 1, y) !== null && get(x - 1, y) !== INK) ||
          (get(x + 1, y) !== null && get(x + 1, y) !== INK) ||
          (get(x, y - 1) !== null && get(x, y - 1) !== INK) ||
          (get(x, y + 1) !== null && get(x, y + 1) !== INK);
        if (n) outline.push([x, y]);
      }
    }
    for (const [ox, oy] of outline) set(ox, oy, INK);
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

  return { set, get, fill, applyInkOutline, toCanvas };
}

/**
 * Builds a natively horizontal (48x26, pointing straight forward ->), longer & enlarged
 * native-pixel Paladin Knight Sword following a unified escalating Paladin blueprint.
 */
function buildKnightSwordWearableCanvas(itemId: number): HTMLCanvasElement {
  const pal = KNIGHT_SWORD_PALETTES[itemId] ?? KNIGHT_SWORD_PALETTES[ITEM_IDS.WEAR_SWORD_IRON];
  const tier =
    itemId === ITEM_IDS.WEAR_SWORD_COPPER
      ? 1
      : itemId === ITEM_IDS.WEAR_SWORD_IRON
        ? 2
        : itemId === ITEM_IDS.WEAR_SWORD_PLATINUM
          ? 3
          : itemId === ITEM_IDS.WEAR_SWORD_COSMONITE
            ? 4
            : 5;

  const b = createHiResSwordBuffer(48, 26);
  const cy = 13; // Exact horizontal center axis with full 1px outline margin on widest winged guard
  const guardX = 12;
  const tipX = 41 + tier; // Tier 1=42, Tier 2=43, Tier 3=44, Tier 4=45, Tier 5=46 (longer each tier)

  // 1. Faceted Paladin Pommel & Sculpted Grip (x = 1..11, centered on gripPivot (8, 13))
  b.fill(5, cy - 1, 7, 2, pal.hiltWrap);
  b.set(6, cy, pal.hiltShade);
  b.set(8, cy, pal.hiltShade);
  b.set(10, cy, pal.hiltShade);
  // Ribbed leather/velvet hilt bands
  b.fill(7, cy - 1, 1, 2, pal.guardShade);
  b.fill(9, cy - 1, 1, 2, pal.guardShade);
  // Faceted Paladin Pommel Cap & Gem (x = 1..4)
  b.fill(2, cy - 2, 3, 4, pal.guardLit);
  b.fill(4, cy - 1, 1, 2, pal.guardSpec);
  b.fill(1, cy - 1, 2, 2, pal.guardShade);
  b.fill(3, cy - 1, 1, 2, pal.pommelGem);
  if (tier >= 3) {
    b.set(3, cy - 3, pal.guardLit);
    b.set(3, cy + 2, pal.guardLit);
  }

  // 2. Sculpted Straight Horizontal Blade (x = guardX+3 .. tipX)
  // Full double-edged broad blade body (6px tall on T1-T3, reinforced ricasso flare on T4-T5)
  for (let x = guardX + 3; x <= tipX - 5; x++) {
    const isRicasso = x <= guardX + 6;
    const halfH = isRicasso && tier >= 4 ? 4 : 3;
    // Top beveled cutting edge (lit specular face)
    b.set(x, cy - halfH, x % 5 === 0 ? pal.bladeSpec : pal.bladeEdge);
    b.set(x, cy - halfH + 1, pal.bladeEdge);
    if (halfH >= 4) {
      b.set(x, cy - 2, pal.bladeMid);
    }
    // Central blood-groove fuller
    b.set(x, cy - 1, pal.bladeMid);
    b.set(x, cy, pal.bladeFuller);
    // Bottom beveled cutting edge (shaded metallic face)
    b.set(x, cy + 1, pal.bladeShade);
    if (halfH >= 4) {
      b.set(x, cy + 2, pal.bladeMid);
      b.set(x, cy + 3, pal.bladeEdge);
    } else {
      b.set(x, cy + 2, pal.bladeMid);
    }
  }

  // Razor tapered horizontal spear-point (tipX - 4 .. tipX)
  b.fill(tipX - 4, cy - 2, 2, 4, pal.bladeMid);
  b.set(tipX - 4, cy - 2, pal.bladeSpec);
  b.set(tipX - 3, cy - 2, pal.bladeEdge);
  b.set(tipX - 4, cy + 1, pal.bladeShade);
  b.set(tipX - 3, cy + 1, pal.bladeShade);
  b.fill(tipX - 2, cy - 1, 2, 2, pal.bladeEdge);
  b.fill(tipX, cy - 1, 1, 2, pal.bladeSpec);

  // Ornate fuller energy runes / sacred grooves on Platinum, Cosmonite & Divine
  if (pal.runeCol) {
    for (let x = guardX + 8; x <= tipX - 7; x += 3) {
      b.set(x, cy - 1, pal.runeCol);
      if (tier >= 4) {
        b.set(x + 1, cy, pal.runeCol);
      }
    }
  }
  // Cosmonite astral blade barbs & Divine gilded ricasso wings
  if (tier === 4) {
    b.set(guardX + 9, cy - 4, pal.bladeEdge);
    b.set(guardX + 9, cy + 3, pal.bladeEdge);
    b.set(guardX + 14, cy - 4, pal.runeCol ?? pal.bladeEdge);
    b.set(guardX + 14, cy + 3, pal.runeCol ?? pal.bladeEdge);
  } else if (tier === 5) {
    b.fill(guardX + 6, cy - 4, 3, 1, pal.guardLit);
    b.fill(guardX + 6, cy + 3, 3, 1, pal.guardLit);
    b.set(tipX - 5, cy - 1, '#ffffff');
    b.set(tipX - 5, cy, '#ffffff');
  }

  // 3. Unified Escalating Paladin Crossguard (x = guardX..guardX+2, vertical bar)
  const guardHalf = tier === 1 ? 6 : tier === 2 ? 7 : tier === 3 ? 8 : tier === 4 ? 9 : 10;
  b.fill(guardX, cy - guardHalf, 3, guardHalf * 2, pal.guardLit);
  b.fill(guardX + 2, cy - guardHalf + 1, 1, guardHalf * 2 - 2, pal.guardSpec);
  b.fill(guardX, cy - guardHalf + 1, 1, guardHalf * 2 - 2, pal.guardShade);

  // Quillon tips curving heroically forward toward the blade (T2..T5)
  if (tier >= 2) {
    b.fill(guardX + 2, cy - guardHalf, 3, 2, pal.guardLit);
    b.fill(guardX + 2, cy + guardHalf - 2, 3, 2, pal.guardLit);
    b.set(guardX + 4, cy - guardHalf, pal.guardSpec);
    b.set(guardX + 4, cy + guardHalf - 1, pal.guardSpec);
  }
  // Winged outer quillon arches (T3..T5)
  if (tier >= 3) {
    b.fill(guardX + 3, cy - guardHalf - 1, 2, 2, pal.guardSpec);
    b.fill(guardX + 3, cy + guardHalf - 1, 2, 2, pal.guardSpec);
    b.set(guardX - 1, cy - guardHalf + 2, pal.guardShade);
    b.set(guardX - 1, cy + guardHalf - 3, pal.guardShade);
  }
  // Cosmonite astral horn barbs & Divine seraph feather-wings on crossguard
  if (tier === 4) {
    b.set(guardX + 5, cy - guardHalf - 1, '#22d3ee');
    b.set(guardX + 5, cy + guardHalf, '#22d3ee');
    b.set(guardX - 1, cy - guardHalf + 1, '#a855f7');
    b.set(guardX - 1, cy + guardHalf - 2, '#a855f7');
  } else if (tier === 5) {
    b.fill(guardX + 4, cy - guardHalf - 1, 2, 2, '#ffffff');
    b.fill(guardX + 4, cy + guardHalf - 1, 2, 2, '#ffffff');
    b.fill(guardX + 3, cy - guardHalf + 1, 1, 2, '#fef08a');
    b.fill(guardX + 3, cy + guardHalf - 3, 1, 2, '#fef08a');
  }

  // Central Crossguard Relic Socket & Gem
  b.fill(guardX - 1, cy - 2, 4, 4, pal.guardShade);
  b.fill(guardX, cy - 1, 2, 2, pal.pommelGem);
  b.set(guardX + 1, cy - 1, '#ffffff');

  b.applyInkOutline();
  return b.toCanvas();
}

const wornHandItemCanvasCache = new Map<string, HTMLCanvasElement>();
const gripKnuckleCapCache = new Map<WornHandGauntletStyle, HTMLCanvasElement>();

export function getWornHandItemCanvas(
  itemId: number,
  rodFlex: RodFlexVariant = 'rest'
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const spec = getWornHandItemSpec(itemId);
  if (!spec) return null;

  const key = spec.category === 'rod' ? `${itemId}:${rodFlex}` : `${itemId}`;
  const cached = wornHandItemCanvasCache.get(key);
  if (cached) return cached;

  let canvas: HTMLCanvasElement;
  if (spec.category === 'pickaxe') {
    canvas = buildPickaxeWearableCanvas(itemId);
  } else if (spec.category === 'hoe') {
    canvas = buildFarmingHoeWearableCanvas();
  } else if (spec.category === 'sword') {
    canvas = buildKnightSwordWearableCanvas(itemId);
  } else {
    canvas = buildFishingRodWearableCanvas(itemId, rodFlex);
  }
  wornHandItemCanvasCache.set(key, canvas);
  return canvas;
}

/**
 * Builds a 4x4 texel (8x8 logical px) thumb-and-knuckle wrap cap that renders OVER the tool shaft
 * at the palm grip socket so the character's front hand visibly grasps the hilt.
 */
function getGripKnuckleCapCanvas(style: WornHandGauntletStyle): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = gripKnuckleCapCache.get(style);
  if (cached) return cached;

  const b = createTexelBuffer(4, 4);
  const pal =
    style === 'astro'
      ? { lit: '#f8fafc', mid: '#cbd5e1', shade: '#475569' }
      : style === 'knight_gold'
        ? { lit: '#fef08a', mid: '#eab308', shade: '#a16207' }
        : style === 'knight_obsidian'
          ? { lit: '#64748b', mid: '#334155', shade: '#1e1b4b' }
          : style === 'knight_cosmonite'
            ? { lit: '#a5b4fc', mid: '#6366f1', shade: '#1e1b4b' }
            : style === 'knight_divine'
              ? { lit: '#ffffff', mid: '#facc15', shade: '#a16207' }
              : style === 'knight_iron'
                ? { lit: '#e2e8f0', mid: '#94a3b8', shade: '#475569' }
                : style === 'biohazard'
                  ? { lit: '#facc15', mid: '#eab308', shade: '#1e293b' }
                  : style === 'cyber_op'
                    ? { lit: '#38bdf8', mid: '#1e293b', shade: '#0f172a' }
                    : style === 'titan_exo'
                      ? { lit: '#fb923c', mid: '#64748b', shade: '#1e293b' }
                      : style === 'marine'
                        ? { lit: '#60a5fa', mid: '#1e3a5f', shade: '#0f172a' }
                        : { lit: '#fbd7b5', mid: '#e0a373', shade: '#ad6b3d' };

  b.set(1, 1, pal.lit);
  b.set(2, 1, pal.mid);
  b.set(1, 2, pal.mid);
  b.set(2, 2, pal.shade);
  b.applyInkOutline();

  const canvas = b.toCanvas();
  gripKnuckleCapCache.set(style, canvas);
  return canvas;
}

/**
 * Resolves the active gauntlet/glove style from the character's equipped torso ID.
 */
export function resolveWornHandGauntletStyle(torsoId?: number | null): WornHandGauntletStyle {
  if (torsoId === 406) return 'astro';
  if (torsoId === 415) return 'knight_iron';
  if (torsoId === 420) return 'knight_gold';
  if (torsoId === 425) return 'knight_obsidian';
  if (torsoId === 436) return 'knight_cosmonite';
  if (torsoId === 441) return 'knight_divine';
  if (torsoId === ITEM_IDS.WEAR_BIOHAZARD_SUIT) return 'biohazard';
  if (torsoId === ITEM_IDS.WEAR_CYBER_OP_ARMOR) return 'cyber_op';
  if (torsoId === ITEM_IDS.WEAR_TITAN_EXO_CHASSIS) return 'titan_exo';
  if (torsoId === ITEM_IDS.WEAR_MARINE_CHESTPLATE) return 'marine';
  return 'bare';
}

/**
 * Renders the equipped Worn Hand Item inside the `handFront` transform space (after the front arm
 * canvas has been drawn), complete with tier-specific on-model ambient shimmer VFX and the
 * thumb-over-hilt knuckle wrap cap.
 */
export function drawEquippedHandItemOnFrontHand(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  pose: ComputedWornHandToolPose,
  gauntletStyle: WornHandGauntletStyle,
  nowMs: number
): void {
  const spec = getWornHandItemSpec(itemId);
  if (!spec) return;
  const itemCanvas = getWornHandItemCanvas(itemId, pose.rodFlex);
  if (!itemCanvas) return;

  ctx.save();
  ctx.translate(pose.palmX, pose.palmY);

  // 0. Tier-Matched Swing Afterimage Ribbon trailing behind the horizontal sword during cleave swings
  if (
    spec.category === 'sword' &&
    pose.swingRibbonAlpha &&
    pose.swingRibbonAlpha > 0.02 &&
    pose.swingTrailAngles &&
    pose.swingTrailAngles.length > 0
  ) {
    const swordPal = KNIGHT_SWORD_PALETTES[itemId] ?? KNIGHT_SWORD_PALETTES[ITEM_IDS.WEAR_SWORD_IRON];
    const bladeTipX = spec.tipOffsetX - spec.gripPivotX;
    const bladeLen = Math.max(20, bladeTipX - 6);
    for (let i = pose.swingTrailAngles.length - 1; i >= 0; i--) {
      const trailAng = pose.swingTrailAngles[i];
      const fade = (1 - (i + 1) / (pose.swingTrailAngles.length + 1)) * pose.swingRibbonAlpha;
      ctx.save();
      ctx.rotate(trailAng);
      // Translucent blade ghost + luminous leading-edge ribbon strip
      ctx.globalAlpha = fade * 0.42;
      ctx.drawImage(itemCanvas, Math.round(-spec.gripPivotX), Math.round(-spec.gripPivotY));
      ctx.globalAlpha = fade * 0.72;
      ctx.fillStyle = swordPal.ribbonCol;
      ctx.fillRect(Math.round(bladeTipX - bladeLen * 0.82), -2, Math.round(bladeLen * 0.78), 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(bladeTipX - bladeLen * 0.5), -1, Math.round(bladeLen * 0.45), 2);
      ctx.restore();
    }
  }

  if (Math.abs(pose.wristAngleRad) > 0.002) {
    ctx.rotate(pose.wristAngleRad);
  }

  // 1. Draw the Worn Hand Item anchored at its handle grip pivot
  ctx.drawImage(itemCanvas, Math.round(-spec.gripPivotX), Math.round(-spec.gripPivotY));

  // 1b. Animated Blade Glint Sweep traveling horizontally from crossguard to tip on Knight Swords
  if (spec.category === 'sword') {
    const swordPal = KNIGHT_SWORD_PALETTES[itemId] ?? KNIGHT_SWORD_PALETTES[ITEM_IDS.WEAR_SWORD_IRON];
    const cycle = ((nowMs + itemId * 310) % 2400) / 2400;
    if (cycle < 0.36) {
      const u = cycle / 0.36;
      const startX = 7;
      const endX = spec.tipOffsetX - spec.gripPivotX - 2;
      const gx = Math.round(startX + (endX - startX) * u);
      const glintAlpha = Math.sin(u * Math.PI);
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, glintAlpha * 0.9);
      ctx.fillStyle = swordPal.glintCol;
      ctx.fillRect(gx, -3, 2, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx + 1, -2, 2, 3);
      ctx.restore();
    }
  }

  // 2. Tier-specific on-model ambient shimmer & energy motes around the tool head / rod tip
  const tipRelX =
    (pose.rodFlex === 'reel'
      ? (spec.reelTipOffsetX ?? spec.tipOffsetX)
      : pose.rodFlex === 'yank'
        ? (spec.yankTipOffsetX ?? spec.tipOffsetX)
        : spec.tipOffsetX) - spec.gripPivotX;
  const tipRelY =
    (pose.rodFlex === 'reel'
      ? (spec.reelTipOffsetY ?? spec.tipOffsetY)
      : pose.rodFlex === 'yank'
        ? (spec.yankTipOffsetY ?? spec.tipOffsetY)
        : spec.tipOffsetY) - spec.gripPivotY;

  if (spec.ambientVfx === 'titanium_glint') {
    const pulse = Math.sin(nowMs * 0.007);
    if (pulse > 0.35) {
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(Math.round(tipRelX - 2), Math.round(tipRelY - 1), 4, 2);
      ctx.fillRect(Math.round(tipRelX - 1), Math.round(tipRelY - 2), 2, 4);
    }
  } else if (spec.ambientVfx === 'crstalic_prism') {
    const orbit = nowMs * 0.006;
    const m1x = Math.round(tipRelX - 2 + Math.cos(orbit) * 5);
    const m1y = Math.round(tipRelY + 1 + Math.sin(orbit) * 4);
    const m2x = Math.round(tipRelX - 2 - Math.cos(orbit * 1.2) * 4);
    const m2y = Math.round(tipRelY + 1 - Math.sin(orbit * 1.2) * 5);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(m1x, m1y, 2, 2);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(m2x, m2y, 2, 2);
  } else if (spec.ambientVfx === 'universium_cosmos') {
    const orbit = nowMs * 0.0075;
    const s1x = Math.round(tipRelX - 2 + Math.cos(orbit) * 6);
    const s1y = Math.round(tipRelY + 1 + Math.sin(orbit) * 5);
    const s2x = Math.round(tipRelX - 3 + Math.sin(orbit * 1.3) * 5);
    const s2y = Math.round(tipRelY + 2 - Math.cos(orbit * 1.3) * 5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(s1x, s1y, 2, 2);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(s2x, s2y, 2, 2);
  } else if (spec.ambientVfx === 'darkdepth_lure') {
    const glow = 0.55 + Math.sin(nowMs * 0.008) * 0.35;
    ctx.fillStyle = `rgba(103, 232, 249, ${glow.toFixed(2)})`;
    ctx.fillRect(Math.round(tipRelX - 1), Math.round(tipRelY - 1), 3, 3);
  } else if (spec.ambientVfx === 'cosmonite_astral') {
    const orbit = nowMs * 0.0085;
    const s1x = Math.round(tipRelX * 0.58 + Math.cos(orbit) * 5);
    const s1y = Math.round(tipRelY + Math.sin(orbit) * 4);
    const s2x = Math.round(tipRelX - 3 + Math.cos(-orbit * 1.25) * 4);
    const s2y = Math.round(tipRelY + Math.sin(-orbit * 1.25) * 4);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(s1x, s1y, 2, 2);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(s2x, s2y, 2, 2);
  } else if (spec.ambientVfx === 'divine_radiance') {
    const pulse = Math.sin(nowMs * 0.009);
    const glowAlpha = (0.58 + pulse * 0.34).toFixed(2);
    ctx.fillStyle = `rgba(254, 240, 138, ${glowAlpha})`;
    ctx.fillRect(Math.round(tipRelX - 3), Math.round(tipRelY - 1), 6, 2);
    ctx.fillRect(Math.round(tipRelX - 1), Math.round(tipRelY - 3), 2, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(tipRelX * 0.55), Math.round(tipRelY - 1), 2, 2);
  }

  ctx.restore();

  // 3. Draw Thumb-Over-Hilt Knuckle Wrap Cap at the palm socket so fingers wrap over the shaft
  const cap = getGripKnuckleCapCanvas(gauntletStyle);
  if (cap) {
    ctx.drawImage(cap, Math.round(pose.palmX - 4), Math.round(pose.palmY - 4));
  }
}

/**
 * Draws the Tool-Matched Directional Swing Slash Arc in world/screen space when the player
 * swings a Worn Hand Tool (or bare Fist / Tinker Wrench).
 */
export function drawWornHandToolSlashArc(params: {
  ctx: CanvasRenderingContext2D;
  arcCx: number;
  arcCy: number;
  baseAng: number;
  progress: number;
  profile: WornHandToolSlashVfxProfile;
}): void {
  const { ctx, arcCx, arcCy, baseAng, progress: pt, profile } = params;
  const alpha = Math.max(0, (1 - pt) * 0.88);
  if (alpha <= 0.01) return;

  const startAng = baseAng - 0.88 + pt * 0.36;
  const endAng = baseAng + 0.88 + pt * 0.36;
  const radius = 16 + pt * 5;

  ctx.save();

  // 1. Outer colored energy/material ribbon
  ctx.globalAlpha = alpha * 0.65;
  ctx.strokeStyle = profile.secondaryArcColor;
  ctx.lineWidth = 5.2 * profile.arcThicknessScale;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, radius, startAng, endAng);
  ctx.stroke();

  // 2. Primary tool-tinted crescent blade arc
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = profile.primaryArcColor;
  ctx.lineWidth = 3.2 * profile.arcThicknessScale;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, radius + 0.5, startAng + 0.08, endAng - 0.04);
  ctx.stroke();

  // 3. Bright leading-edge core highlight
  ctx.globalAlpha = Math.min(1, alpha * 1.1);
  ctx.strokeStyle = profile.coreArcColor;
  ctx.lineWidth = 1.6 * profile.arcThicknessScale;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, radius + 1, startAng + 0.25, endAng);
  ctx.stroke();

  // 4. Trailing crystal/cosmic/furrow motes along the swing arc
  if (profile.hasCrystalMotes || profile.hasCosmicStars || profile.isFurrowSpray) {
    const moteCount = profile.hasCosmicStars ? 4 : 3;
    for (let i = 0; i < moteCount; i++) {
      const frac = (i + 0.5) / moteCount;
      const mAng = startAng + (endAng - startAng) * frac;
      const mRad = radius + (i % 2 === 0 ? 3 : -2);
      const mx = Math.round(arcCx + Math.cos(mAng) * mRad);
      const my = Math.round(arcCy + Math.sin(mAng) * mRad);
      ctx.fillStyle = i % 2 === 0 ? profile.sparkColor : profile.secondarySparkColor;
      ctx.fillRect(mx - 1, my - 1, 3, 3);
    }
  }

  ctx.restore();
}

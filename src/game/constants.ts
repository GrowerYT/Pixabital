export const WORLD_WIDTH = 100;
export const WORLD_HEIGHT = 60;
export const BEDROCK_ROWS = 6;
export const PLAYABLE_ROWS = WORLD_HEIGHT - BEDROCK_ROWS; // 54 rows above bedrock
export const WORLD_TILE_COUNT = WORLD_WIDTH * WORLD_HEIGHT; // 6,000 tiles

export const TILE_SIZE = 60; // World tile size increased 25% larger (48px -> 60px)
export const DEFAULT_VIEW_SCALE = 1.5; // Crisps upscaled pixel view
export const MIN_PLAYER_ZOOM = 0.75;
export const MAX_PLAYER_ZOOM = 2.25;
export const MAX_WORLD_PLAYERS = 20;
export const MAX_REACH_TILES = 3.05; // 3-block interaction radius

// Full player model visual scale (+15%) and coordinate-frame envelope (top 35px is overhead Nameplate air space)
export const PLAYER_MODEL_SCALE = 1.15;
export const PLAYER_WIDTH_TILES = 0.92;
export const PLAYER_HEIGHT_TILES = 1.98;
export const PLAYER_WIDTH = 55; // Outer coordinate-frame width (centerX = body.x + 27.5)
export const PLAYER_HEIGHT = 119; // Outer coordinate-frame height (feet groundBottomY = body.y + 119)

/**
 * Exact Visual Player Model Outline geometry derived from the rendered HD modular character
 * (`drawModularCharacter` in `src/game/playerSpriteHD.ts`, anchored at `centerX = body.x + PLAYER_WIDTH * 0.5`
 * and `groundBottomY = body.y + PLAYER_HEIGHT` with `TEX = 2` and `PLAYER_MODEL_SCALE = 1.15`).
 *
 * - `yOffset 0..35` (`body.y .. body.y + 35`) is overhead Nameplate air space and NEVER collides.
 * - `yOffset 35..119` (`84px` total visual height) is contoured across the graphical character outline:
 *   1. Head Crown Dome (`yOffset 35..42`, `halfWidth = 13px`)
 *   2. Head Cranium & Face (`yOffset 42..65`, `halfWidth = 16px`)
 *   3. Torso, Arms, Legs & Feet (`yOffset 65..119`, `halfWidth = 18px`)
 */
export const PLAYER_VISUAL_TOP_OFFSET = 35; // Top of visual head crown relative to body.y (119 - 84)
export const PLAYER_VISUAL_HEIGHT = PLAYER_HEIGHT - PLAYER_VISUAL_TOP_OFFSET; // 84px actual rendered character height
export const PLAYER_VISUAL_HEAD_CROWN_HALF_W = 13; // Top chamfered crown dome half-width (26px wide)
export const PLAYER_VISUAL_HEAD_HALF_W = 16; // Sculpted head cranium half-width (32px wide)
export const PLAYER_VISUAL_BODY_HALF_W = 18; // Visual torso/arms/stride outline half-width (36px wide)
export const PLAYER_VISUAL_FEET_HALF_W = 18; // Visual lower-body & feet stance half-width (36px wide)

export interface PlayerVisualOutlineBand {
  readonly id: 'head_crown' | 'head' | 'torso_arms' | 'legs_feet';
  /** Top Y offset from `body.y` (in world pixels, scaled to default 119px frame) */
  readonly topOffset: number;
  /** Bottom Y offset from `body.y` (in world pixels, scaled to default 119px frame) */
  readonly bottomOffset: number;
  /** Horizontal half-width from `centerX = body.x + PLAYER_WIDTH * 0.5` */
  readonly halfWidth: number;
}

export const PLAYER_VISUAL_OUTLINE_BANDS: readonly PlayerVisualOutlineBand[] = [
  {
    id: 'head_crown',
    topOffset: PLAYER_VISUAL_TOP_OFFSET, // 35
    bottomOffset: 42,
    halfWidth: PLAYER_VISUAL_HEAD_CROWN_HALF_W, // 13
  },
  {
    id: 'head',
    topOffset: 42,
    bottomOffset: 65,
    halfWidth: PLAYER_VISUAL_HEAD_HALF_W, // 16
  },
  {
    id: 'torso_arms',
    topOffset: 65,
    bottomOffset: 100,
    halfWidth: PLAYER_VISUAL_BODY_HALF_W, // 18
  },
  {
    id: 'legs_feet',
    topOffset: 100,
    bottomOffset: PLAYER_HEIGHT, // 119
    halfWidth: PLAYER_VISUAL_FEET_HALF_W, // 18
  },
];


export const MOVE_ACCEL = 1280;
export const MOVE_DECEL = 1480;
export const MAX_RUN_SPEED = 228;
export const GRAVITY = 1480;
export const MAX_FALL_SPEED = 820;
export const JUMP_VELOCITY = -769;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER_TIME = 0.12;

export const PUNCH_COOLDOWN_MS = 310;
export const PLANT_DEFAULT_GROWTH_MS = 20_000;
export const DROP_MAGNET_RADIUS = 0;
export const DROP_PICKUP_RADIUS = 16;
export const DROP_TOUCH_HALF_EXTENT = 14;
export const MAX_INVENTORY_SLOTS = 20;
export const MAX_WARDROBE_SLOTS = 50;
export const MAX_INVENTORY_STACK = 500;

export const INVENTORY_UPGRADE_STEP = 5;
export const MAX_UPGRADED_INVENTORY_SLOTS = 50;
export const INVENTORY_UPGRADE_COSTS: readonly number[] = [
  150,  // 20 -> 25 slots
  300,  // 25 -> 30 slots
  500,  // 30 -> 35 slots
  800,  // 35 -> 40 slots
  1200, // 40 -> 45 slots
  1800, // 45 -> 50 slots
];

export function clampMaxInventorySlots(rawSlots?: number | null): number {
  if (typeof rawSlots !== 'number' || !Number.isFinite(rawSlots)) {
    return MAX_INVENTORY_SLOTS;
  }
  const rounded = Math.round((rawSlots - MAX_INVENTORY_SLOTS) / INVENTORY_UPGRADE_STEP) * INVENTORY_UPGRADE_STEP + MAX_INVENTORY_SLOTS;
  return Math.max(MAX_INVENTORY_SLOTS, Math.min(MAX_UPGRADED_INVENTORY_SLOTS, rounded));
}

export function getNextInventoryUpgradeCost(currentMaxSlots?: number | null): number | null {
  const cur = clampMaxInventorySlots(currentMaxSlots);
  if (cur >= MAX_UPGRADED_INVENTORY_SLOTS) return null;
  const tierIdx = Math.max(0, Math.round((cur - MAX_INVENTORY_SLOTS) / INVENTORY_UPGRADE_STEP));
  return INVENTORY_UPGRADE_COSTS[tierIdx] ?? INVENTORY_UPGRADE_COSTS[INVENTORY_UPGRADE_COSTS.length - 1];
}

export const FISH_ARCHIVE_UPGRADE_MIN_LEVEL = 10;
export const FISH_ARCHIVE_UPGRADE_PIXOBYTES_COST = 25;
export const FISH_ARCHIVE_PLACEMENT_RADIUS = 5;

export const GUESTBOOK_MAX_TITLE_LEN = 48;
export const GUESTBOOK_MAX_MESSAGE_LEN = 160;
export const GUESTBOOK_MAX_ENTRIES = 30;



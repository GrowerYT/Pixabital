import {
  COYOTE_TIME,
  GRAVITY,
  JUMP_BUFFER_TIME,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  MAX_RUN_SPEED,
  MOVE_ACCEL,
  MOVE_DECEL,
  PLAYER_HEIGHT,
  PLAYER_VISUAL_BODY_HALF_W,
  PLAYER_VISUAL_FEET_HALF_W,
  PLAYER_VISUAL_HEAD_CROWN_HALF_W,
  PLAYER_VISUAL_HEAD_HALF_W,
  PLAYER_VISUAL_HEIGHT,
  PLAYER_VISUAL_OUTLINE_BANDS,
  PLAYER_VISUAL_TOP_OFFSET,
  PLAYER_WIDTH,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.ts';
import {
  getBackMobilityTrait,
  getItemDef,
  getMaxAirJumpsForBackItem,
  isForegroundPlatform,
  isForegroundSolid,
  ITEM_IDS,
} from './catalog.ts';
import type { GameMechanicsConfig } from './config.ts';
import type { WorldState } from './worldGen.ts';

export interface PlayerBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  walkDistance: number;
  airJumpsRemaining: number;
  wasInFluid: boolean;
  waterEntryUsed: boolean;
}

export interface PhysicsInput {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  down: boolean;
  equippedBackItemId?: number | null;
}

export interface PhysicsStepResult {
  jumped: boolean;
  doubleJumped: boolean;
  propulsionBoosted: boolean;
  landed: boolean;
  bounced: boolean;
  onIce: boolean;
  inFluid: 0 | 1 | 2;
  hazardHit: 'acid' | 'spikes' | null;
}

export interface PlayerVisualBounds {
  centerX: number;
  /** Top pixel Y of the visual head crown outline (`body.y + 35`, excluding overhead Nameplate) */
  top: number;
  /** Bottom pixel Y of the visual feet soles (`body.y + 119`) */
  bottom: number;
  /** Widest visual body left outline (`centerX - 18`) */
  left: number;
  /** Widest visual body right outline (`centerX + 18`) */
  right: number;
  crownLeft: number;
  crownRight: number;
  headLeft: number;
  headRight: number;
  feetLeft: number;
  feetRight: number;
}

export interface WorldVisualOutlineBand {
  id: 'head_crown' | 'head' | 'torso_arms' | 'legs_feet';
  top: number;
  bottom: number;
  halfWidth: number;
  left: number;
  right: number;
}

/**
 * Computes the world-space visual outline bounds of the rendered player model,
 * excluding the top 35px overhead Nameplate zone and lateral empty margins of the 55x119 coordinate frame.
 */
export function getPlayerVisualBounds(
  body: { x: number; y: number; width?: number; height?: number }
): PlayerVisualBounds {
  const pw = body.width ?? PLAYER_WIDTH;
  const ph = body.height ?? PLAYER_HEIGHT;
  const scaleX = pw / PLAYER_WIDTH;
  const scaleY = ph / PLAYER_HEIGHT;
  const centerX = body.x + pw * 0.5;
  const top = body.y + PLAYER_VISUAL_TOP_OFFSET * scaleY;
  const bottom = body.y + ph;
  const crownHalfW = PLAYER_VISUAL_HEAD_CROWN_HALF_W * scaleX;
  const headHalfW = PLAYER_VISUAL_HEAD_HALF_W * scaleX;
  const bodyHalfW = PLAYER_VISUAL_BODY_HALF_W * scaleX;
  const feetHalfW = PLAYER_VISUAL_FEET_HALF_W * scaleX;
  return {
    centerX,
    top,
    bottom,
    left: centerX - bodyHalfW,
    right: centerX + bodyHalfW,
    crownLeft: centerX - crownHalfW,
    crownRight: centerX + crownHalfW,
    headLeft: centerX - headHalfW,
    headRight: centerX + headHalfW,
    feetLeft: centerX - feetHalfW,
    feetRight: centerX + feetHalfW,
  };
}

/**
 * Returns the contoured world-space silhouette bands for the visual player model
 * (Head Crown Dome, Head Cranium, Torso/Arms, Legs/Feet).
 */
export function getPlayerVisualContourBands(
  body: { x: number; y: number; width?: number; height?: number }
): WorldVisualOutlineBand[] {
  const pw = body.width ?? PLAYER_WIDTH;
  const ph = body.height ?? PLAYER_HEIGHT;
  const scaleX = pw / PLAYER_WIDTH;
  const scaleY = ph / PLAYER_HEIGHT;
  const centerX = body.x + pw * 0.5;
  return PLAYER_VISUAL_OUTLINE_BANDS.map((band) => {
    const hw = band.halfWidth * scaleX;
    return {
      id: band.id,
      top: body.y + band.topOffset * scaleY,
      bottom: body.y + band.bottomOffset * scaleY,
      halfWidth: hw,
      left: centerX - hw,
      right: centerX + hw,
    };
  });
}

export function createPlayerBody(spawnTileX: number, spawnTileY: number): PlayerBody {
  return {
    x: spawnTileX * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) * 0.5,
    y: spawnTileY * TILE_SIZE + (TILE_SIZE - PLAYER_HEIGHT),
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    walkDistance: 0,
    airJumpsRemaining: 0,
    wasInFluid: false,
    waterEntryUsed: false,
  };
}

/**
 * Immediately recalculates and clamps aerial jump charges when back equipment changes mid-air.
 * Unequipping wings/propulsion pack clears remaining air jumps to 0; equipping while airborne
 * never grants free extra mid-air jumps above what was already available.
 */
export function clampAirJumpsForEquipment(
  body: PlayerBody,
  equippedBackItemId?: number | null
): number {
  const maxAirJumps = getMaxAirJumpsForBackItem(equippedBackItemId);
  const current = Math.max(0, Math.floor(body.airJumpsRemaining ?? 0));
  const clamped = body.grounded && !body.wasInFluid ? maxAirJumps : Math.min(current, maxAirJumps);
  body.airJumpsRemaining = clamped;
  return clamped;
}

function getTileAt(world: WorldState, tx: number, ty: number): number {
  const w = world.width || WORLD_WIDTH;
  const h = world.height || WORLD_HEIGHT;
  if (tx < 0 || tx >= w || ty < 0 || ty >= h) return 0;
  return world.fg[ty * w + tx];
}

function getFluidAt(world: WorldState, tx: number, ty: number): { type: number; level: number } {
  const w = world.width || WORLD_WIDTH;
  const h = world.height || WORLD_HEIGHT;
  if (tx < 0 || tx >= w || ty < 0 || ty >= h) return { type: 0, level: 0 };
  const idx = ty * w + tx;
  return {
    type: world.fluidType?.[idx] ?? 0,
    level: world.fluidLevel?.[idx] ?? 0,
  };
}

export function stepPlayerPhysics(
  body: PlayerBody,
  world: WorldState,
  input: PhysicsInput,
  dt: number,
  mechanics?: Partial<GameMechanicsConfig>
): PhysicsStepResult {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  const w = world.width || WORLD_WIDTH;
  const h = world.height || WORLD_HEIGHT;
  const maxRun = mechanics?.moveSpeed ?? MAX_RUN_SPEED;
  const jumpVel = mechanics?.jumpVelocity ?? JUMP_VELOCITY;
  const grav = mechanics?.gravity ?? GRAVITY;

  if (typeof body.airJumpsRemaining !== 'number' || !Number.isFinite(body.airJumpsRemaining)) {
    body.airJumpsRemaining = 0;
  }
  body.wasInFluid = Boolean(body.wasInFluid);
  body.waterEntryUsed = Boolean(body.waterEntryUsed);

  const mobilityTrait = getBackMobilityTrait(input.equippedBackItemId);
  const maxAirJumps = getMaxAirJumpsForBackItem(input.equippedBackItemId);
  body.airJumpsRemaining = Math.min(Math.max(0, body.airJumpsRemaining), maxAirJumps);

  let jumped = false;
  let doubleJumped = false;
  let propulsionBoosted = false;
  let landed = false;
  let bounced = false;
  let onIce = false;
  let hazardHit: 'acid' | 'spikes' | null = null;

  // Detect fluid overlap at visual torso center / visual feet
  const centerTx = Math.floor((body.x + PLAYER_WIDTH * 0.5) / TILE_SIZE);
  const centerTy = Math.floor((body.y + PLAYER_VISUAL_TOP_OFFSET + PLAYER_VISUAL_HEIGHT * 0.5) / TILE_SIZE);
  const feetTy = Math.floor((body.y + PLAYER_HEIGHT - 4) / TILE_SIZE);
  const midFluid = getFluidAt(world, centerTx, centerTy);
  const feetFluid = getFluidAt(world, centerTx, feetTy);
  const inFluid = (
    midFluid.level > 0 ? midFluid.type : feetFluid.level > 0 ? feetFluid.type : 0
  ) as 0 | 1 | 2;

  if (inFluid === 2) {
    hazardHit = 'acid';
  }

  // Single deliberate water-entry reset without continuous replenishment on water exit or bobbing
  if (inFluid === 1 && !body.wasInFluid && !body.waterEntryUsed) {
    body.airJumpsRemaining = maxAirJumps;
    body.waterEntryUsed = true;
  }

  // Check if standing on an Ice surface tile across the visual feet outline
  if (body.grounded) {
    const underTy = Math.floor((body.y + PLAYER_HEIGHT + 3) / TILE_SIZE);
    const feetCenterX = body.x + PLAYER_WIDTH * 0.5;
    const leftTx = Math.floor((feetCenterX - PLAYER_VISUAL_FEET_HALF_W + 1) / TILE_SIZE);
    const rightTx = Math.floor((feetCenterX + PLAYER_VISUAL_FEET_HALF_W - 1) / TILE_SIZE);
    for (let tx = leftTx; tx <= rightTx; tx++) {
      const def = getItemDef(getTileAt(world, tx, underTy));
      if (def?.surfaceEffect === 'ice') {
        onIce = true;
        break;
      }
    }
  }

  // Horizontal velocity (ice keeps momentum with low friction; water dampens speed slightly)
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const effectiveMaxRun = inFluid === 1 ? maxRun * 0.68 : onIce ? maxRun * 1.18 : maxRun;
  const accel = onIce ? MOVE_ACCEL * 0.52 : inFluid === 1 ? MOVE_ACCEL * 0.72 : MOVE_ACCEL;
  const decelRate = onIce ? MOVE_DECEL * 0.16 : inFluid === 1 ? MOVE_DECEL * 0.55 : MOVE_DECEL;

  if (dir !== 0) {
    body.facing = dir > 0 ? 1 : -1;
    body.vx += dir * accel * clampedDt;
    if (body.vx > effectiveMaxRun) body.vx = effectiveMaxRun;
    if (body.vx < -effectiveMaxRun) body.vx = -effectiveMaxRun;
  } else {
    const decel = decelRate * clampedDt;
    if (Math.abs(body.vx) <= decel) {
      body.vx = 0;
    } else {
      body.vx -= Math.sign(body.vx) * decel;
    }
  }

  // Coyote & Jump Buffer
  if (body.grounded) {
    body.coyoteTimer = COYOTE_TIME;
  } else {
    body.coyoteTimer = Math.max(0, body.coyoteTimer - clampedDt);
  }

  if (input.jumpJustPressed) {
    body.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    body.jumpBufferTimer = Math.max(0, body.jumpBufferTimer - clampedDt);
  }

  if (inFluid === 1) {
    // Water buoyancy & swim paddle (never consumes air jumps or fires Double Jump)
    if (input.jumpHeld || input.jumpJustPressed) {
      body.vy = Math.max(-270, body.vy - 920 * clampedDt);
      if (input.jumpJustPressed) jumped = true;
    }
    body.vy = Math.min(200, body.vy + grav * 0.36 * clampedDt);
    body.vy *= 1 - Math.min(0.4, 2.2 * clampedDt);
  } else {
    if (body.jumpBufferTimer > 0 && body.coyoteTimer > 0) {
      body.vy = jumpVel;
      body.grounded = false;
      body.coyoteTimer = 0;
      body.jumpBufferTimer = 0;
      jumped = true;
    } else if (
      !body.grounded &&
      body.coyoteTimer <= 0 &&
      input.jumpJustPressed &&
      body.airJumpsRemaining > 0
    ) {
      // Mid-air Double Jump (Wings) or Propulsion Boost (Compact Propulsion Pack)
      body.airJumpsRemaining = Math.max(0, body.airJumpsRemaining - 1);
      body.jumpBufferTimer = 0;
      jumped = true;
      doubleJumped = true;
      if (mobilityTrait === 'propulsion_pack') {
        propulsionBoosted = true;
        const upMult = mechanics?.propulsionUpwardMultiplier ?? 1.15;
        const horizSurge = mechanics?.propulsionHorizontalSurge ?? 110;
        body.vy = jumpVel * upMult;
        if (dir !== 0) {
          const boostCap = effectiveMaxRun * 1.25;
          const nextVx = body.vx + dir * horizSurge;
          body.vx = Math.max(-boostCap, Math.min(boostCap, nextVx));
        }
      } else {
        body.vy = jumpVel;
      }
    }

    // Variable jump height cut when releasing jump early
    if (!input.jumpHeld && body.vy < -140) {
      body.vy *= 0.65;
    }

    // Gravity
    body.vy = Math.min(MAX_FALL_SPEED, body.vy + grav * clampedDt);
  }

  // Move X & resolve solid foreground horizontal collisions strictly against the contoured Visual Player Model outline
  // (yOffset 0..35 is the overhead Nameplate zone and never collides)
  const prevX = body.x;
  body.x += body.vx * clampedDt;

  const minVisualX = PLAYER_VISUAL_BODY_HALF_W - PLAYER_WIDTH * 0.5;
  const maxVisualX = w * TILE_SIZE - PLAYER_WIDTH * 0.5 - PLAYER_VISUAL_BODY_HALF_W;
  if (body.x < minVisualX) {
    body.x = minVisualX;
    body.vx = 0;
  } else if (body.x > maxVisualX) {
    body.x = maxVisualX;
    body.vx = 0;
  }

  if (body.vx > 0) {
    let hitWallRight = false;
    for (const band of PLAYER_VISUAL_OUTLINE_BANDS) {
      const centerX = body.x + PLAYER_WIDTH * 0.5;
      const rightTile = Math.floor((centerX + band.halfWidth) / TILE_SIZE);
      const topTy = Math.floor((body.y + band.topOffset + 1) / TILE_SIZE);
      const bottomTy = Math.floor((body.y + band.bottomOffset - 1.5) / TILE_SIZE);
      for (let ty = topTy; ty <= bottomTy; ty++) {
        const tid = getTileAt(world, rightTile, ty);
        if (tid === ITEM_IDS.GP_DEATH_SPIKES) hazardHit = 'spikes';
        if (isForegroundSolid(tid)) {
          const clampedX = rightTile * TILE_SIZE - band.halfWidth - PLAYER_WIDTH * 0.5 - 0.01;
          if (clampedX < body.x) {
            body.x = clampedX;
          }
          hitWallRight = true;
          break;
        }
      }
    }
    if (hitWallRight) {
      body.vx = 0;
    }
  } else if (body.vx < 0) {
    let hitWallLeft = false;
    for (const band of PLAYER_VISUAL_OUTLINE_BANDS) {
      const centerX = body.x + PLAYER_WIDTH * 0.5;
      const leftTile = Math.floor((centerX - band.halfWidth) / TILE_SIZE);
      const topTy = Math.floor((body.y + band.topOffset + 1) / TILE_SIZE);
      const bottomTy = Math.floor((body.y + band.bottomOffset - 1.5) / TILE_SIZE);
      for (let ty = topTy; ty <= bottomTy; ty++) {
        const tid = getTileAt(world, leftTile, ty);
        if (tid === ITEM_IDS.GP_DEATH_SPIKES) hazardHit = 'spikes';
        if (isForegroundSolid(tid)) {
          const clampedX = (leftTile + 1) * TILE_SIZE + band.halfWidth - PLAYER_WIDTH * 0.5 + 0.01;
          if (clampedX > body.x) {
            body.x = clampedX;
          }
          hitWallLeft = true;
          break;
        }
      }
    }
    if (hitWallLeft) {
      body.vx = 0;
    }
  }

  // Move Y & resolve solid + one-way platform vertical collisions strictly against the visual model outline
  const wasGrounded = body.grounded;
  const prevBottom = body.y + PLAYER_HEIGHT;
  body.y += body.vy * clampedDt;
  if (body.y + PLAYER_VISUAL_TOP_OFFSET < 0) {
    body.y = -PLAYER_VISUAL_TOP_OFFSET;
    if (body.vy < 0) body.vy = 0;
  }
  const maxY = h * TILE_SIZE - PLAYER_HEIGHT;
  if (body.y > maxY) {
    body.y = maxY;
    body.vy = 0;
    body.grounded = true;
  } else {
    body.grounded = false;
  }

  const centerX = body.x + PLAYER_WIDTH * 0.5;

  if (body.vy >= 0) {
    const leftFeetTile = Math.floor((centerX - PLAYER_VISUAL_FEET_HALF_W + 1) / TILE_SIZE);
    const rightFeetTile = Math.floor((centerX + PLAYER_VISUAL_FEET_HALF_W - 1) / TILE_SIZE);
    const bottomTile = Math.floor((body.y + PLAYER_HEIGHT) / TILE_SIZE);
    for (let tx = leftFeetTile; tx <= rightFeetTile; tx++) {
      const tileId = getTileAt(world, tx, bottomTile);
      if (tileId === ITEM_IDS.GP_DEATH_SPIKES) hazardHit = 'spikes';
      const tileTop = bottomTile * TILE_SIZE;
      const hitSolid = isForegroundSolid(tileId);
      const hitPlatform =
        !input.down && isForegroundPlatform(tileId) && prevBottom <= tileTop + 6;
      if (hitSolid || hitPlatform) {
        body.y = tileTop - PLAYER_HEIGHT;
        if (tileId === ITEM_IDS.BOUNCE_PAD) {
          body.vy = jumpVel * 1.62;
          body.grounded = false;
          bounced = true;
        } else {
          body.vy = 0;
          body.grounded = true;
        }
        break;
      }
    }
  } else if (body.vy < 0) {
    // Check upward ceiling collisions across the visual head crown and contoured upper shoulders
    // (Nameplate region body.y .. body.y + 35 passes freely into ceiling tiles without colliding)
    let hitCeiling = false;
    for (const band of PLAYER_VISUAL_OUTLINE_BANDS) {
      const bandTopY = body.y + band.topOffset;
      const topTile = Math.floor(bandTopY / TILE_SIZE);
      const leftTx = Math.floor((centerX - band.halfWidth + 1) / TILE_SIZE);
      const rightTx = Math.floor((centerX + band.halfWidth - 1) / TILE_SIZE);
      for (let tx = leftTx; tx <= rightTx; tx++) {
        const tid = getTileAt(world, tx, topTile);
        if (tid === ITEM_IDS.GP_DEATH_SPIKES) hazardHit = 'spikes';
        if (isForegroundSolid(tid)) {
          const clampedY = (topTile + 1) * TILE_SIZE - band.topOffset + 0.01;
          if (clampedY > body.y) {
            body.y = clampedY;
          }
          hitCeiling = true;
          break;
        }
      }
    }
    if (hitCeiling) {
      body.vy = 0;
    }
  }

  // Also check tile at visual feet center for spikes
  if (getTileAt(world, centerTx, feetTy) === ITEM_IDS.GP_DEATH_SPIKES) {
    hazardHit = 'spikes';
  }

  if (!wasGrounded && body.grounded) {
    landed = true;
  }

  // Restore air-jump charges only when solidly grounded out of fluid (never on Bounce Pad)
  if (body.grounded && inFluid !== 1) {
    body.airJumpsRemaining = maxAirJumps;
    body.waterEntryUsed = false;
  }
  body.wasInFluid = inFluid === 1;

  if (body.grounded || inFluid === 1) {
    body.walkDistance += Math.abs(body.x - prevX);
  }

  return {
    jumped,
    doubleJumped,
    propulsionBoosted,
    landed,
    bounced,
    onIce,
    inFluid,
    hazardHit,
  };
}

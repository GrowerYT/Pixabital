import { PLAYER_HEIGHT, PLAYER_WIDTH, TILE_SIZE } from './constants.ts';
import { ITEM_IDS, type ItemDefinition } from './catalog.ts';
import { getMarketStandSprite, getTileSprite } from './pixelArt.ts';
import {
  canBreakTile,
  canPlaceTile,
  canPlowTile,
  inBoundsWorld,
  isWithinReach,
  tileIndexIn,
} from './rules.ts';
import { COSMIC_AETHER_CANVAS } from './uiTheme.ts';
import type { WorldState } from './worldGen.ts';

export interface BrushTrailEntry {
  tx: number;
  ty: number;
  kind: 'place' | 'break' | 'plow';
  life: number;
  maxLife: number;
}

export interface OverlayContextAction {
  tx: number;
  ty: number;
  tone: 'cyan' | 'gold' | 'emerald';
}

export interface OverlayCrackVisual {
  hits: number;
  maxHits: number;
}

export interface WorldInteractionOverlayParams {
  ctx: CanvasRenderingContext2D;
  world: WorldState;
  cx: number;
  cy: number;
  nowMs: number;
  bodyX: number;
  bodyY: number;
  playerCtx: {
    id: string;
    name?: string;
    x: number;
    y: number;
    adminWorldEdit: boolean;
  };
  reach: number;
  adminWorldEdit: boolean;
  vaultboxPlacementMode: boolean;
  fishArchivePlacementMode?: boolean;
  reachRingAlpha: number;
  showGhostPreview: boolean;
  activeItemId: number;
  activeItemDef: ItemDefinition | undefined;
  brushTrails: readonly BrushTrailEntry[];
  currentContextAction: OverlayContextAction | null;
  aimTarget: { tx: number; ty: number } | null;
  cracks: ReadonlyMap<string, OverlayCrackVisual>;
}

/**
 * Renders Alteria's Cosmic Aether world-canvas interaction layer:
 * - Subtle Aether Reach Ring
 * - Fading Drag-Brush tile trails
 * - Smart Interactable Rim Highlight
 * - Ghost Block Placement Preview with Emerald/Coral validity tint
 * - Crisp Cosmic Corner-Bracket Target Reticle + crack progress & micro-reason badge
 */
export function renderWorldInteractionOverlay(params: WorldInteractionOverlayParams): void {
  const {
    ctx,
    world,
    cx,
    cy,
    nowMs,
    bodyX,
    bodyY,
    playerCtx,
    reach,
    adminWorldEdit,
    vaultboxPlacementMode,
    fishArchivePlacementMode = false,
    reachRingAlpha,
    showGhostPreview,
    activeItemId,
    activeItemDef,
    brushTrails,
    currentContextAction,
    aimTarget,
    cracks,
  } = params;
  const isPlacementOverlayActive = vaultboxPlacementMode || fishArchivePlacementMode;

  // 1. Subtle Aether Reach Ring centered on player torso
  if (reachRingAlpha > 0.02 && !isPlacementOverlayActive) {
    const ringCx = bodyX + PLAYER_WIDTH * 0.5 - cx;
    const ringCy = bodyY + PLAYER_HEIGHT * 0.5 - cy;
    const ringRadius = reach * TILE_SIZE;
    ctx.save();
    ctx.globalAlpha = reachRingAlpha * (adminWorldEdit ? 0.55 : 0.72);
    ctx.strokeStyle = adminWorldEdit
      ? COSMIC_AETHER_CANVAS.gold
      : COSMIC_AETHER_CANVAS.cyanRing;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -(nowMs * 0.012);
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 2. Fading Aether Drag-Brush Tile Trails
  if (brushTrails.length > 0) {
    ctx.save();
    for (let i = 0; i < brushTrails.length; i++) {
      const tr = brushTrails[i];
      const frac = Math.max(0, tr.life / tr.maxLife);
      const rx = tr.tx * TILE_SIZE - cx;
      const ry = tr.ty * TILE_SIZE - cy;
      const col =
        tr.kind === 'place'
          ? COSMIC_AETHER_CANVAS.emerald
          : tr.kind === 'plow'
            ? COSMIC_AETHER_CANVAS.gold
            : COSMIC_AETHER_CANVAS.cyan;
      ctx.globalAlpha = frac * 0.55;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 2, ry + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.globalAlpha = frac * 0.16;
      ctx.fillStyle = col;
      ctx.fillRect(rx + 3, ry + 3, TILE_SIZE - 6, TILE_SIZE - 6);
    }
    ctx.restore();
  }

  // 3. Interactive block highlights are strictly reserved for Wrench mode (handled in engine.ts).
  //    Passive non-Wrench interactable rims are intentionally omitted so non-targeted blocks stay clean.
  void currentContextAction;

  // 4. Target Reticle & Ghost Block Placement Preview
  if (aimTarget && !isPlacementOverlayActive && inBoundsWorld(world, aimTarget.tx, aimTarget.ty)) {
    const rx = aimTarget.tx * TILE_SIZE - cx;
    const ry = aimTarget.ty * TILE_SIZE - cy;
    const inReach = adminWorldEdit || isWithinReach(playerCtx, aimTarget.tx, aimTarget.ty, reach);
    const isTool =
      activeItemId === ITEM_IDS.FIST ||
      activeItemId === ITEM_IDS.WRENCH ||
      activeItemDef?.category === 'tool' ||
      activeItemDef?.category === 'consumable' ||
      activeItemDef?.category === 'wearable' ||
      activeItemDef?.category === 'material';
    const isPlaceable = Boolean(activeItemDef && !isTool && activeItemId !== ITEM_IDS.AIR);

    let reticleColor: string = COSMIC_AETHER_CANVAS.cyan;
    let invalidReason: string | null = null;
    let isPunchBreakTarget = false;

    const isMarketStand =
      activeItemId === ITEM_IDS.LANDLORD_NPC ||
      activeItemId === ITEM_IDS.GREENS_VENDOR_NPC;

    if (isPlaceable && showGhostPreview) {
      const placeCheck = canPlaceTile(world, playerCtx, activeItemId, aimTarget.tx, aimTarget.ty, reach);
      const valid = placeCheck.ok;
      reticleColor = valid ? COSMIC_AETHER_CANVAS.emerald : COSMIC_AETHER_CANVAS.coral;
      if (!valid) {
        invalidReason = placeCheck.reason ?? (!inReach ? 'Out of reach' : 'Blocked');
      }
      const breathe = 0.46 + Math.sin(nowMs * 0.008) * 0.08;
      ctx.save();
      ctx.globalAlpha = valid ? breathe : 0.32;
      if (isMarketStand) {
        const standSpr = getMarketStandSprite(
          activeItemId === ITEM_IDS.LANDLORD_NPC ? 'landlord' : 'greens_vendor'
        );
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          standSpr,
          Math.round(rx - TILE_SIZE),
          Math.round(ry - TILE_SIZE),
          TILE_SIZE * 3,
          TILE_SIZE * 2
        );
      } else {
        const spr = getTileSprite(activeItemId);
        ctx.drawImage(spr, rx, ry, TILE_SIZE, TILE_SIZE);
      }
      ctx.globalAlpha = valid ? 0.16 : 0.24;
      ctx.fillStyle = valid ? COSMIC_AETHER_CANVAS.emerald : COSMIC_AETHER_CANVAS.coral;
      if (isMarketStand) {
        ctx.fillRect(rx - TILE_SIZE + 1, ry - TILE_SIZE + 1, TILE_SIZE * 3 - 2, TILE_SIZE * 2 - 2);
      } else {
        ctx.fillRect(rx + 1, ry + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }
      ctx.restore();
    } else if (activeItemDef?.toolKind === 'hoe') {
      const plowOk = canPlowTile(world, playerCtx, aimTarget.tx, aimTarget.ty, reach).ok;
      reticleColor = plowOk
        ? COSMIC_AETHER_CANVAS.emerald
        : inReach
          ? COSMIC_AETHER_CANVAS.textMuted
          : COSMIC_AETHER_CANVAS.coral;
    } else if (activeItemDef?.toolKind === 'rod') {
      const idx = tileIndexIn(world, aimTarget.tx, aimTarget.ty);
      const isWater = (world.fluidLevel?.[idx] ?? 0) > 0;
      reticleColor = isWater ? COSMIC_AETHER_CANVAS.cyan : COSMIC_AETHER_CANVAS.textMuted;
    } else if (activeItemId === ITEM_IDS.FIST || activeItemDef?.toolKind === 'pickaxe') {
      const breakOk = canBreakTile(world, playerCtx, aimTarget.tx, aimTarget.ty, reach).ok;
      isPunchBreakTarget = breakOk;
      reticleColor = breakOk
        ? COSMIC_AETHER_CANVAS.cyan
        : inReach
          ? COSMIC_AETHER_CANVAS.textMuted
          : COSMIC_AETHER_CANVAS.coral;
    }

    // Crisp Cosmic Corner-Bracket Reticle + active target block illumination when punching/mining
    const boxX = isMarketStand && isPlaceable ? rx - TILE_SIZE : rx;
    const boxY = isMarketStand && isPlaceable ? ry - TILE_SIZE : ry;
    const boxW = isMarketStand && isPlaceable ? TILE_SIZE * 3 : TILE_SIZE;
    const boxH = isMarketStand && isPlaceable ? TILE_SIZE * 2 : TILE_SIZE;
    const arm = 10;
    ctx.save();
    if (isPunchBreakTarget) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.fillRect(boxX + 2, boxY + 2, boxW - 4, boxH - 4);
    }
    ctx.strokeStyle = reticleColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(boxX + 1, boxY + arm);
    ctx.lineTo(boxX + 1, boxY + 1);
    ctx.lineTo(boxX + arm, boxY + 1);
    ctx.moveTo(boxX + boxW - arm, boxY + 1);
    ctx.lineTo(boxX + boxW - 1, boxY + 1);
    ctx.lineTo(boxX + boxW - 1, boxY + arm);
    ctx.moveTo(boxX + boxW - 1, boxY + boxH - arm);
    ctx.lineTo(boxX + boxW - 1, boxY + boxH - 1);
    ctx.lineTo(boxX + boxW - arm, boxY + boxH - 1);
    ctx.moveTo(boxX + arm, boxY + boxH - 1);
    ctx.lineTo(boxX + 1, boxY + boxH - 1);
    ctx.lineTo(boxX + 1, boxY + boxH - arm);
    ctx.stroke();

    // Subtle crack-progress bar when hovering a partially damaged block
    const crack = cracks.get(`${aimTarget.tx},${aimTarget.ty}`);
    if (crack && crack.maxHits > 0 && crack.hits > 0) {
      const pct = Math.max(0, Math.min(1, 1 - crack.hits / crack.maxHits));
      const barW = TILE_SIZE - 8;
      ctx.fillStyle = COSMIC_AETHER_CANVAS.wellFill;
      ctx.fillRect(rx + 4, ry + TILE_SIZE - 6, barW, 3);
      ctx.fillStyle = COSMIC_AETHER_CANVAS.cyan;
      ctx.fillRect(rx + 4, ry + TILE_SIZE - 6, Math.round(barW * pct), 3);
    }

    // Compact non-hue-only micro-reason label when ghost placement is blocked
    if (invalidReason && showGhostPreview) {
      const shortReason =
        invalidReason.length > 22 ? `${invalidReason.slice(0, 20)}…` : invalidReason;
      ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(shortReason).width;
      const pillW = Math.ceil(tw + 10);
      const pillH = 15;
      const px = Math.round(boxX + boxW * 0.5 - pillW * 0.5);
      const py = Math.round(boxY - pillH - 4);
      ctx.fillStyle = COSMIC_AETHER_CANVAS.hullBottom;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 5);
      ctx.fill();
      ctx.strokeStyle = COSMIC_AETHER_CANVAS.coral;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortReason, px + pillW * 0.5, py + pillH * 0.5 + 0.5);
    }
    ctx.restore();
  }
}

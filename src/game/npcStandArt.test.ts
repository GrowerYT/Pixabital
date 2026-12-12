import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_IDS } from './catalogIds.ts';
import {
  drawMarketStandOnGrid,
  drawNpcCatalogIcon30,
  drawNpcPortrait64,
  MARKET_STAND_CANVAS_H,
  MARKET_STAND_CANVAS_W,
  MARKET_STAND_GRID_H,
  MARKET_STAND_GRID_W,
  MARKET_STAND_TEXEL_PX,
  NPC_PORTRAIT_CANVAS_SIZE,
  NPC_PORTRAIT_GRID_SIZE,
  NPC_PORTRAIT_TEXEL_PX,
  type MarketStandNpcKind,
} from './npcStandArt.ts';

interface RecordedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

function createRecordingContext(): {
  ctx: CanvasRenderingContext2D;
  rects: RecordedRect[];
} {
  const rects: RecordedRect[] = [];
  let currentFill = '#000000';
  const ctx = {
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val: string) {
      currentFill = val;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, color: currentFill });
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, rects };
}

test('Landlord and Merchant 3x2 market stands use exact 90x60 -> 360x240 integer HiDPI scaling with zero fractional mixels', () => {
  assert.equal(MARKET_STAND_GRID_W, 90);
  assert.equal(MARKET_STAND_GRID_H, 60);
  assert.equal(MARKET_STAND_TEXEL_PX, 4);
  assert.equal(MARKET_STAND_CANVAS_W, 360);
  assert.equal(MARKET_STAND_CANVAS_H, 240);

  for (const kind of ['landlord', 'greens_vendor'] as MarketStandNpcKind[]) {
    const { ctx, rects } = createRecordingContext();
    drawMarketStandOnGrid(ctx, kind);

    assert.ok(rects.length > 150, `${kind} stand should contain rich pixel-art detail`);

    const palette = new Set<string>();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const r of rects) {
      assert.equal(r.x % MARKET_STAND_TEXEL_PX, 0, `${kind} rect x=${r.x} must be texel-aligned`);
      assert.equal(r.y % MARKET_STAND_TEXEL_PX, 0, `${kind} rect y=${r.y} must be texel-aligned`);
      assert.equal(r.w % MARKET_STAND_TEXEL_PX, 0, `${kind} rect w=${r.w} must be texel-aligned`);
      assert.equal(r.h % MARKET_STAND_TEXEL_PX, 0, `${kind} rect h=${r.h} must be texel-aligned`);
      assert.ok(r.x >= 0 && r.x + r.w <= MARKET_STAND_CANVAS_W, `${kind} rect X must stay in bounds`);
      assert.ok(r.y >= 0 && r.y + r.h <= MARKET_STAND_CANVAS_H, `${kind} rect Y must stay in bounds`);
      palette.add(r.color);
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.w);
      maxY = Math.max(maxY, r.y + r.h);
    }

    assert.ok(palette.size >= 20, `${kind} stand should use rich multi-tone shading (>= 20 tones)`);
    assert.equal(minX, 0, `${kind} stand should span full left edge`);
    assert.equal(maxX, MARKET_STAND_CANVAS_W, `${kind} stand should span full right edge`);
    assert.equal(minY, 0, `${kind} stand should span full top awning`);
    assert.equal(maxY, MARKET_STAND_CANVAS_H, `${kind} stand should ground flush on floor`);
  }
});

test('Landlord and Merchant 30x30 catalog icons and 64x64 -> 128x128 dialogue portraits stay integer-aligned and bounded', () => {
  assert.equal(NPC_PORTRAIT_GRID_SIZE, 64);
  assert.equal(NPC_PORTRAIT_TEXEL_PX, 2);
  assert.equal(NPC_PORTRAIT_CANVAS_SIZE, 128);

  for (const itemId of [ITEM_IDS.LANDLORD_NPC, ITEM_IDS.GREENS_VENDOR_NPC]) {
    const { ctx, rects } = createRecordingContext();
    const handled = drawNpcCatalogIcon30(ctx, itemId);
    assert.equal(handled, true);
    assert.ok(rects.length > 35);
    for (const r of rects) {
      assert.ok(Number.isInteger(r.x) && Number.isInteger(r.y) && Number.isInteger(r.w) && Number.isInteger(r.h));
      assert.ok(r.x >= 0 && r.x + r.w <= 30 && r.y >= 0 && r.y + r.h <= 30);
    }
  }

  const { ctx: dummyCtx } = createRecordingContext();
  assert.equal(drawNpcCatalogIcon30(dummyCtx, ITEM_IDS.GP_DIRT), false);

  for (const kind of ['landlord', 'greens_vendor'] as MarketStandNpcKind[]) {
    const { ctx, rects } = createRecordingContext();
    drawNpcPortrait64(ctx, kind);
    assert.ok(rects.length > 80);
    for (const r of rects) {
      assert.equal(r.x % NPC_PORTRAIT_TEXEL_PX, 0);
      assert.equal(r.y % NPC_PORTRAIT_TEXEL_PX, 0);
      assert.equal(r.w % NPC_PORTRAIT_TEXEL_PX, 0);
      assert.equal(r.h % NPC_PORTRAIT_TEXEL_PX, 0);
      assert.ok(r.x >= 0 && r.x + r.w <= NPC_PORTRAIT_CANVAS_SIZE);
      assert.ok(r.y >= 0 && r.y + r.h <= NPC_PORTRAIT_CANVAS_SIZE);
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  FARMABLE_SPECS,
  RETIRED_ITEM_IDS,
} from '../src/game/catalog.ts';
import {
  drawFarmableBlock32,
  drawFarmableBlock48,
} from '../src/game/farmableArt.ts';

test('All 25 Fuel Cell Farmablocks (1200..1224) are registered across 5 Matteragen tiers and all 80 legacy Farmablocks/Seeds (900..989) are retired', () => {
  assert.equal(FARMABLE_SPECS.length, 25, 'Must have exactly 25 Fuel Cell farmable specs (5 tiers × 5 volumes)');

  const tierCount: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

  for (let i = 0; i < 25; i++) {
    const blockId = 1200 + i;
    const blockDef = CATALOG[blockId];
    const spec = FARMABLE_SPECS[i];

    assert.ok(blockDef, `Missing catalog entry for Fuel Cell ID ${blockId}`);
    assert.ok(spec, `Missing farmable spec at index ${i}`);

    const expectedTier = Math.floor(i / 5) + 1;
    const expectedVolume = (i % 5) + 1;
    assert.equal(spec.id, blockId);
    assert.equal(spec.tier, expectedTier);
    assert.equal(spec.volume, expectedVolume);
    assert.equal(blockDef.category, 'farmable');
    assert.equal(blockDef.farmableTier, expectedTier);
    assert.equal(blockDef.fuelCellVolume, expectedVolume);
    tierCount[expectedTier]++;
  }

  for (let t = 1; t <= 5; t++) {
    assert.equal(tierCount[t], 5, `Tier ${t} must contain exactly 5 Fuel Cell volume states`);
  }

  // Legacy 40 Farmablocks (900..939) and 40 legacy Seeds (950..989) must be retired and absent from CATALOG
  for (let id = 900; id <= 939; id++) {
    assert.equal(CATALOG[id], undefined, `Legacy block #${id} must be removed from CATALOG`);
    assert.equal(RETIRED_ITEM_IDS.has(id), true, `Legacy block #${id} must be in RETIRED_ITEM_IDS`);
  }
  for (let id = 950; id <= 989; id++) {
    assert.equal(CATALOG[id], undefined, `Legacy seed #${id} must be removed from CATALOG`);
    assert.equal(RETIRED_ITEM_IDS.has(id), true, `Legacy seed #${id} must be in RETIRED_ITEM_IDS`);
  }
});

test('Mock Canvas Context executes 32-bit Fuel Cell renderers without error for all 25 Fuel Cell Farmablocks', () => {
  function createMockCtx(): CanvasRenderingContext2D {
    return {
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      globalAlpha: 1,
      fillRect: () => {},
      strokeRect: () => {},
      clearRect: () => {},
      beginPath: () => {},
      closePath: () => {},
      stroke: () => {},
      fill: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      drawImage: () => {},
    } as unknown as CanvasRenderingContext2D;
  }

  const mockCtx = createMockCtx();

  for (let i = 0; i < 25; i++) {
    const blockId = 1200 + i;
    const blockDef = CATALOG[blockId];
    assert.equal(drawFarmableBlock32(mockCtx, blockId, blockDef), true);
    assert.equal(drawFarmableBlock48(mockCtx, blockId, blockDef), true);
  }
});

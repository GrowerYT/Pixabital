import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG,
  CROP_SPECS,
  getCoreTokenSpawnChance,
  getCropSpec,
  getCropTier,
  isCropBlock,
  isCropItem,
  isCropSeed,
  ITEM_IDS,
} from './catalog';
import {
  DEFAULT_DATASET_VALUE_CONFIG,
  resolveDatasetLevelRequirement,
  sanitizeDatasetValueConfig,
  setActiveDatasetConfig,
} from './config.ts';
import { addMasteryXp, getCropMasteryRequiredLevel, masteryXpForNextLevel } from './rules.ts';

const EXPECTED_LEVELS = [
  1, 3, 5, 7, 9, 11, 12, 14, 16, 19,
  22, 24, 26, 29, 31, 33, 37, 40, 42, 45,
];

const EXPECTED_CROP_MASTERY_XP_PER_LEVEL: Record<number, number> = {
  1: 150,
  2: 320,
  3: 575,
  4: 700,
  5: 940,
  6: 1155,
  7: 1490,
  8: 1950,
  9: 2475,
  10: 3050,
  11: 3900,
  12: 5020,
  13: 6300,
  14: 7950,
  15: 9420,
  16: 12025,
  17: 15850,
  18: 19220,
  19: 23750,
  20: 28200,
  21: 32670,
  22: 39150,
  23: 47550,
  24: 57200,
  25: 64520,
  26: 72250,
  27: 88900,
  28: 94450,
  29: 104250,
  30: 112900,
  31: 121300,
  32: 129430,
  33: 138759,
  34: 150020,
  35: 162250,
  36: 178850,
  37: 207540,
  38: 246759,
  39: 290638,
  40: 357984,
  41: 415799,
  42: 495638,
  43: 578927,
  44: 694927,
  45: 843629,
  46: 997269,
  47: 1162837,
  48: 1597927,
  49: 2125378,
};

test('20-crop catalog lineup preserves legacy IDs and registers unique entries', () => {
  assert.equal(CROP_SPECS.length, 20);
  assert.equal(ITEM_IDS.CROP_SEED_RADISH, 1000);
  assert.equal(ITEM_IDS.CROP_SEED_MELON, 1005);
  assert.equal(ITEM_IDS.CROP_BLOCK_RADISH, 1010);
  assert.equal(ITEM_IDS.CROP_BLOCK_MELON, 1015);
  assert.equal(ITEM_IDS.CROP_RADISH, 1020);
  assert.equal(ITEM_IDS.CROP_MELON, 1025);

  const seenIds = new Set<number>();
  const seenKeys = new Set<string>();

  CROP_SPECS.forEach((crop, idx) => {
    assert.equal(crop.tier, idx + 1);
    assert.equal(crop.requiredCropLevel, EXPECTED_LEVELS[idx]);
    assert.equal(getCropMasteryRequiredLevel(crop.seedId), EXPECTED_LEVELS[idx]);
    assert.equal(
      DEFAULT_DATASET_VALUE_CONFIG.cropMastery.unlockLevelOverrides?.[crop.seedId],
      EXPECTED_LEVELS[idx]
    );

    assert.equal(seenKeys.has(crop.keyBase), false);
    seenKeys.add(crop.keyBase);

    for (const id of [crop.seedId, crop.blockId, crop.cropItemId]) {
      assert.equal(seenIds.has(id), false, `Duplicate crop ID ${id}`);
      seenIds.add(id);
      assert.ok(CATALOG[id], `Missing CATALOG entry for ID ${id}`);
    }

    assert.equal(isCropSeed(crop.seedId), true);
    assert.equal(isCropBlock(crop.seedId), false);
    assert.equal(isCropBlock(crop.blockId), true);
    assert.equal(isCropItem(crop.cropItemId), true);
    assert.equal(getCropSpec(crop.seedId)?.keyBase, crop.keyBase);
    assert.equal(getCropSpec(crop.blockId)?.keyBase, crop.keyBase);
    assert.equal(getCropSpec(crop.cropItemId)?.keyBase, crop.keyBase);
    assert.equal(getCropTier(crop.seedId), crop.tier);

    const seedDef = CATALOG[crop.seedId];
    const blockDef = CATALOG[crop.blockId];
    const itemDef = CATALOG[crop.cropItemId];
    assert.equal(seedDef.producesTileId, crop.blockId);
    assert.equal(seedDef.seedMedium, 'plowed_soil');
    assert.equal(seedDef.growthTimeMs, crop.growthTimeSec * 1000);
    assert.equal(blockDef.drops?.[0]?.itemId, crop.cropItemId);
    assert.equal(itemDef.cropSellAlterbits, crop.sellAlterbits);
  });
});

test('20-crop economy enforces extra-slow strictly ascending investment, growth time, net profit, and ROI', () => {
  let prevCost = 0;
  let prevTime = 0;
  let prevSell = 0;
  let prevNet = 0;
  let prevRoi = 0;
  let prevPerHour = 0;
  let prevTokenChance = 0;

  for (const crop of CROP_SPECS) {
    const avgYield = (crop.minYield + crop.maxYield) / 2;
    const avgGross = avgYield * crop.sellAlterbits;
    const avgNet = avgGross - crop.seedAlterbitPrice;
    const roi = avgNet / crop.seedAlterbitPrice;
    const profitPerHour = avgNet / (crop.growthTimeSec / 3600);
    const tokenChance = getCoreTokenSpawnChance({ kind: 'soil_crop', tier: crop.tier });

    assert.ok(crop.seedAlterbitPrice > prevCost, `${crop.keyBase} seed cost must exceed tier below`);
    assert.ok(crop.growthTimeSec > prevTime, `${crop.keyBase} growth time must exceed tier below`);
    assert.ok(crop.sellAlterbits > prevSell, `${crop.keyBase} sell price must exceed tier below`);
    assert.ok(avgNet > prevNet, `${crop.keyBase} avg net profit must exceed tier below`);
    assert.ok(roi >= prevRoi, `${crop.keyBase} ROI must not regress`);
    assert.ok(roi >= 0.199 && roi <= 0.501, `${crop.keyBase} ROI ${roi.toFixed(3)} must stay in extra-slow [0.20..0.50] band`);
    assert.ok(profitPerHour > prevPerHour, `${crop.keyBase} profit/hr must exceed tier below`);
    assert.ok(tokenChance > prevTokenChance, `${crop.keyBase} Core Token chance must rise`);

    prevCost = crop.seedAlterbitPrice;
    prevTime = crop.growthTimeSec;
    prevSell = crop.sellAlterbits;
    prevNet = avgNet;
    prevRoi = roi;
    prevPerHour = profitPerHour;
    prevTokenChance = tokenChance;
  }
});

test('Default Crop Mastery DataSet defines exact per-level XP requirements for Lv.1..Lv.49 -> Lv.50', () => {
  setActiveDatasetConfig(DEFAULT_DATASET_VALUE_CONFIG);

  const curve = DEFAULT_DATASET_VALUE_CONFIG.cropMastery;
  assert.equal(curve.baseAmount, 150);
  assert.equal(curve.maxLevel, 50);

  for (let lvl = 1; lvl <= 49; lvl++) {
    const expected = EXPECTED_CROP_MASTERY_XP_PER_LEVEL[lvl];
    assert.equal(
      resolveDatasetLevelRequirement(curve, lvl),
      expected,
      `Lv.${lvl} -> Lv.${lvl + 1} must require ${expected} Crop XP`
    );
    assert.equal(masteryXpForNextLevel(lvl, 'crop'), expected);
  }

  // Non-cumulative per-level progression check: Lv.1->2 (150) + Lv.2->3 (320) = 470 total leaves Lv.3 with 30 XP
  const lvProgress = addMasteryXp(1, 0, 500, 'crop');
  assert.equal(lvProgress.level, 3);
  assert.equal(lvProgress.xp, 30);
  assert.equal(lvProgress.leveledUp, true);

  // Lv.49 -> Lv.50 cap
  const maxProgress = addMasteryXp(49, 0, 2_125_378 + 500, 'crop');
  assert.equal(maxProgress.level, 50);
  assert.equal(maxProgress.xp, 500);

  // Legacy untouched 40/30/{} cropMastery config upgrades cleanly to the new defaults
  const migrated = sanitizeDatasetValueConfig({
    cropMastery: {
      id: 'cropMastery',
      label: 'Crop Mastery',
      unitLabel: 'Crop XP',
      description: 'Legacy',
      baseAmount: 40,
      levelStepAmount: 30,
      growthFactor: 1,
      maxLevel: 50,
      levelOverrides: {},
      unlockLevelOverrides: { 1000: 2 },
    },
  });
  assert.equal(migrated.cropMastery.baseAmount, 150);
  assert.equal(resolveDatasetLevelRequirement(migrated.cropMastery, 1), 150);
  assert.equal(resolveDatasetLevelRequirement(migrated.cropMastery, 49), 2125378);
  assert.equal(migrated.cropMastery.unlockLevelOverrides?.[1000], 2);

  // Custom admin override (different baseAmount + cleared overrides) is preserved rather than overwritten
  const customFormula = sanitizeDatasetValueConfig({
    cropMastery: {
      id: 'cropMastery',
      label: 'Crop Mastery',
      unitLabel: 'Crop XP',
      description: 'Custom',
      baseAmount: 200,
      levelStepAmount: 50,
      growthFactor: 1,
      maxLevel: 50,
      levelOverrides: {},
    },
  });
  assert.equal(customFormula.cropMastery.baseAmount, 200);
  assert.equal(resolveDatasetLevelRequirement(customFormula.cropMastery, 1), 200);
});

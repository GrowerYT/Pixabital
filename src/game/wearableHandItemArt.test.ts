import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEM_IDS } from './catalogIds.ts';
import { computeModularPlayerRig } from './playerSpriteHD.ts';
import { getWardrobeSlotForItem, isWardrobeItem, isWearableHandTool } from './rules.ts';
import {
  getWornHandItemSpec,
  getWornHandToolSlashVfxProfile,
  isWornHandSwingTool,
  resolveWornHandGauntletStyle,
  WORN_HAND_ITEM_SPECS,
} from './wearableHandItemArt.ts';
import {
  isKnightArmorLegOrFoot,
  isKnightArmorTorso,
  isKnightCapeWearable,
  isKnightHelmWearable,
  isWearableAuraItem,
  KNIGHT_WEARABLE_LOCALIZATION,
} from './wearableKnightAuraArt.ts';

const ALL_WORN_HAND_IDS = [
  ITEM_IDS.WOODEN_BRANCHAXE,
  ITEM_IDS.STONETIP_PICKAXE,
  ITEM_IDS.COOPER_PICKAXE,
  ITEM_IDS.IRON_PICKAXE,
  ITEM_IDS.TITANIUM_PICKAXE,
  ITEM_IDS.CRSTALIC_PICKAXE,
  ITEM_IDS.UNIVERSIUM_PICKAXE,
  ITEM_IDS.FARMING_HOE,
  ITEM_IDS.TOY_OF_A_ROD,
  ITEM_IDS.COMPETITIVE_FISHING_ROD,
  ITEM_IDS.RUSTY_DUSTY_ROD,
  ITEM_IDS.REINFORCED_STRONGMAN_ROD,
  ITEM_IDS.HOBBYIST_FISHING_ROD,
  ITEM_IDS.UNIVERSAL_MASTER_ROD,
  ITEM_IDS.WEAR_SWORD_COPPER,
  ITEM_IDS.WEAR_SWORD_IRON,
  ITEM_IDS.WEAR_SWORD_PLATINUM,
  ITEM_IDS.WEAR_SWORD_COSMONITE,
  ITEM_IDS.WEAR_SWORD_DIVINE,
] as const;

test('All 19 Worn Hand Items register visual specs, grip sockets, tip offsets, and ambient VFX tiers', () => {
  assert.equal(Object.keys(WORN_HAND_ITEM_SPECS).length, 19);
  for (const id of ALL_WORN_HAND_IDS) {
    const spec = getWornHandItemSpec(id);
    assert.ok(spec, `Expected WornHandItemVisualSpec for item ${id}`);
    assert.equal(spec.itemId, id);
    assert.ok(spec.gripPivotX > 0 && spec.gripPivotY > 0);
    if (spec.category === 'sword') {
      // Paladin Knight Swords are built natively horizontal pointing straight forward (->) with longer blades
      assert.equal(spec.tipOffsetY, spec.gripPivotY);
      assert.ok(spec.tipOffsetX > spec.gripPivotX);
      assert.ok(spec.tipOffsetX - spec.gripPivotX >= 34);
    } else {
      assert.ok(spec.tipOffsetX > spec.gripPivotX);
    }
  }

  assert.equal(getWornHandItemSpec(ITEM_IDS.TITANIUM_PICKAXE)?.ambientVfx, 'titanium_glint');
  assert.equal(getWornHandItemSpec(ITEM_IDS.CRSTALIC_PICKAXE)?.ambientVfx, 'crstalic_prism');
  assert.equal(getWornHandItemSpec(ITEM_IDS.UNIVERSIUM_PICKAXE)?.ambientVfx, 'universium_cosmos');
  assert.equal(getWornHandItemSpec(ITEM_IDS.UNIVERSAL_MASTER_ROD)?.ambientVfx, 'darkdepth_lure');
  assert.equal(getWornHandItemSpec(ITEM_IDS.WEAR_SWORD_PLATINUM)?.ambientVfx, 'titanium_glint');
  assert.equal(getWornHandItemSpec(ITEM_IDS.WEAR_SWORD_COSMONITE)?.ambientVfx, 'cosmonite_astral');
  assert.equal(getWornHandItemSpec(ITEM_IDS.WEAR_SWORD_DIVINE)?.ambientVfx, 'divine_radiance');
  assert.equal(isWornHandSwingTool(ITEM_IDS.COOPER_PICKAXE), true);
  assert.equal(isWornHandSwingTool(ITEM_IDS.FARMING_HOE), true);
  assert.equal(isWornHandSwingTool(ITEM_IDS.WEAR_SWORD_DIVINE), true);
  assert.equal(isWornHandSwingTool(ITEM_IDS.TOY_OF_A_ROD), false);

  // Knight Swords route into Wardrobe Hand slot without hijacking Hotbar Slot 1 (which is reserved for category='tool')
  for (const swordId of [
    ITEM_IDS.WEAR_SWORD_COPPER,
    ITEM_IDS.WEAR_SWORD_IRON,
    ITEM_IDS.WEAR_SWORD_PLATINUM,
    ITEM_IDS.WEAR_SWORD_COSMONITE,
    ITEM_IDS.WEAR_SWORD_DIVINE,
  ]) {
    assert.equal(isWardrobeItem(swordId), true);
    assert.equal(getWardrobeSlotForItem(swordId), 'hand');
    assert.equal(isWearableHandTool(swordId), false);
  }
});

test('computeModularPlayerRig includes Worn Hand Item pose & tip socket across movement, mining, and fishing states', () => {
  const idleRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 500,
    punchProgress: 0,
    equipped: { hand: ITEM_IDS.UNIVERSIUM_PICKAXE, torso: 420 },
  });

  assert.equal(idleRig.equippedHandItemId, ITEM_IDS.UNIVERSIUM_PICKAXE);
  assert.ok(idleRig.wornHandPose);
  assert.ok(idleRig.equippedHandTipWorld);
  assert.ok(idleRig.equippedHandTipWorld.tipX > idleRig.centerX);
  assert.equal(resolveWornHandGauntletStyle(420), 'knight_gold');
  assert.equal(resolveWornHandGauntletStyle(436), 'knight_cosmonite');
  assert.equal(resolveWornHandGauntletStyle(441), 'knight_divine');

  // Knight Sword sits flat horizontal pointing straight forward (->) at rest and produces swing ribbon mid-cleave
  const idleSwordRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 500,
    punchProgress: 0,
    equipped: { hand: ITEM_IDS.WEAR_SWORD_DIVINE, torso: ITEM_IDS.WEAR_DIVINE_AEGIS_PLATE },
  });
  assert.equal(idleSwordRig.equippedHandItemId, ITEM_IDS.WEAR_SWORD_DIVINE);
  assert.ok(idleSwordRig.wornHandPose);
  assert.ok(Math.abs(idleSwordRig.handFront.angleRad + idleSwordRig.wornHandPose.wristAngleRad) < 0.06);
  assert.ok(idleSwordRig.equippedHandTipWorld);
  assert.ok(idleSwordRig.equippedHandTipWorld.tipX > idleSwordRig.centerX + 14);

  const cleaveSwordRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: true,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 500,
    punchProgress: 0.45,
    equipped: { hand: ITEM_IDS.WEAR_SWORD_COSMONITE, torso: ITEM_IDS.WEAR_COSMONITE_CUIRASS },
  });
  assert.ok((cleaveSwordRig.wornHandPose?.swingRibbonAlpha ?? 0) > 0.2);
  assert.ok((cleaveSwordRig.wornHandPose?.swingTrailAngles?.length ?? 0) >= 2);

  // Facing left mirrors the horizontal sword tip coordinate cleanly to the left of centerX
  const leftRig = computeModularPlayerRig(100, 200, {
    facing: -1,
    vx: -180,
    vy: 0,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 2,
    nowMs: 500,
    punchProgress: 0,
    equipped: { hand: ITEM_IDS.WEAR_SWORD_DIVINE, torso: ITEM_IDS.WEAR_DIVINE_AEGIS_PLATE },
  });
  assert.equal(leftRig.equippedHandItemId, ITEM_IDS.WEAR_SWORD_DIVINE);
  assert.ok(leftRig.equippedHandTipWorld);
  assert.ok(leftRig.equippedHandTipWorld.tipX < leftRig.centerX);

  // Actively placing a block temporarily yields the hand to placeCube
  const placingRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: false,
    placing: true,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 500,
    punchProgress: 0,
    equipped: { hand: ITEM_IDS.UNIVERSIUM_PICKAXE },
  });
  assert.equal(placingRig.equippedHandItemId, null);
  assert.equal(placingRig.activeProp, 'placeCube');
});

test('Equipped Fishing Rod flexes across rest, reel, and yank states and updates world-space rod tip', () => {
  const holdRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 1000,
    punchProgress: 0,
    fishingState: 'hold',
    equipped: { hand: ITEM_IDS.HOBBYIST_FISHING_ROD },
  });

  const reelRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 1000,
    punchProgress: 0,
    fishingState: 'reel',
    equipped: { hand: ITEM_IDS.HOBBYIST_FISHING_ROD },
  });

  const yankRig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 0,
    vy: 0,
    grounded: true,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 0,
    nowMs: 1000,
    punchProgress: 0,
    fishingState: 'yank',
    fishingYankProgress: 0.3,
    equipped: { hand: ITEM_IDS.HOBBYIST_FISHING_ROD },
  });

  assert.equal(holdRig.wornHandPose?.rodFlex, 'rest');
  assert.equal(reelRig.wornHandPose?.rodFlex, 'reel');
  assert.equal(yankRig.wornHandPose?.rodFlex, 'yank');
  assert.notDeepEqual(holdRig.equippedHandTipWorld, reelRig.equippedHandTipWorld);
  assert.notDeepEqual(reelRig.equippedHandTipWorld, yankRig.equippedHandTipWorld);
});

test('Tool-Matched Swing Slash Arc & Impact Spark profiles tint arcs and sparks per equipped tool and sword', () => {
  const cooper = getWornHandToolSlashVfxProfile(ITEM_IDS.COOPER_PICKAXE, ITEM_IDS.COOPER_PICKAXE);
  assert.equal(cooper.primaryArcColor, '#fdba74');
  assert.equal(cooper.sparkColor, '#fb923c');

  const crstalic = getWornHandToolSlashVfxProfile(ITEM_IDS.FIST, ITEM_IDS.CRSTALIC_PICKAXE);
  assert.equal(crstalic.primaryArcColor, '#c084fc');
  assert.equal(crstalic.secondaryArcColor, '#38bdf8');
  assert.equal(crstalic.hasCrystalMotes, true);

  const universium = getWornHandToolSlashVfxProfile(
    ITEM_IDS.UNIVERSIUM_PICKAXE,
    ITEM_IDS.UNIVERSIUM_PICKAXE
  );
  assert.equal(universium.primaryArcColor, '#fbbf24');
  assert.equal(universium.hasCosmicStars, true);

  const hoe = getWornHandToolSlashVfxProfile(ITEM_IDS.FARMING_HOE, ITEM_IDS.FARMING_HOE);
  assert.equal(hoe.category, 'hoe');
  assert.equal(hoe.isFurrowSpray, true);
  assert.equal(hoe.dustColor, '#8b5a2b');

  // Knight Swords slash fallback when punching with Fist
  const cosmoniteSword = getWornHandToolSlashVfxProfile(ITEM_IDS.FIST, ITEM_IDS.WEAR_SWORD_COSMONITE);
  assert.equal(cosmoniteSword.category, 'sword');
  assert.equal(cosmoniteSword.primaryArcColor, '#67e8f9');
  assert.equal(cosmoniteSword.hasCosmicStars, true);

  const divineSword = getWornHandToolSlashVfxProfile(ITEM_IDS.FIST, ITEM_IDS.WEAR_SWORD_DIVINE);
  assert.equal(divineSword.category, 'sword');
  assert.equal(divineSword.primaryArcColor, '#fef08a');
  assert.equal(divineSword.hasCrystalMotes, true);
  assert.equal(divineSword.hasCosmicStars, true);
});

test('Cosmonite Knight, Divine Knight, and all 10 Wearable Auras register predicates and localization specs', () => {
  for (const torsoId of [
    ITEM_IDS.WEAR_COPPER_HAUBERK,
    ITEM_IDS.WEAR_IRON_CUIRASS,
    ITEM_IDS.WEAR_PLATINUM_BREASTPLATE,
    ITEM_IDS.WEAR_COSMONITE_CUIRASS,
    ITEM_IDS.WEAR_DIVINE_AEGIS_PLATE,
  ]) {
    assert.equal(isKnightArmorTorso(torsoId), true);
  }

  for (const capeId of [
    ITEM_IDS.WEAR_SQUIRE_CAPE,
    ITEM_IDS.WEAR_CRIMSON_CLOAK,
    ITEM_IDS.WEAR_PLATINUM_MANTLE,
    ITEM_IDS.WEAR_COSMONITE_MANTLE,
    ITEM_IDS.WEAR_DIVINE_MANTLE,
  ]) {
    assert.equal(isKnightCapeWearable(capeId), true);
  }

  assert.equal(isKnightArmorLegOrFoot(ITEM_IDS.WEAR_COSMONITE_GREAVES, undefined), true);
  assert.equal(isKnightArmorLegOrFoot(undefined, ITEM_IDS.WEAR_DIVINE_SABATONS), true);

  for (let id = 435; id <= 444; id++) {
    assert.ok(KNIGHT_WEARABLE_LOCALIZATION[id], `Expected localization spec for item ${id}`);
  }

  for (const helmId of [
    ITEM_IDS.WEAR_COPPER_GREATHELM,
    ITEM_IDS.WEAR_IRON_BARBUTE_HELM,
    ITEM_IDS.WEAR_PLATINUM_CROWNHELM,
    ITEM_IDS.WEAR_COSMONITE_GREATHELM,
    ITEM_IDS.WEAR_DIVINE_CROWNHELM,
  ]) {
    assert.equal(isKnightHelmWearable(helmId), true);
    assert.equal(KNIGHT_WEARABLE_LOCALIZATION[helmId]?.pivotX, 19);
    assert.ok((KNIGHT_WEARABLE_LOCALIZATION[helmId]?.pivotY ?? 0) >= 38);
  }
  assert.equal(isKnightHelmWearable(ITEM_IDS.WEAR_SWORD_DIVINE), false);

  const allAuraIds = [429, 430, 431, 432, 433, 434, 445, 446, 447, 448];
  for (const auraId of allAuraIds) {
    assert.equal(isWearableAuraItem(auraId), true);
  }
  assert.equal(isWearableAuraItem(ITEM_IDS.WEAR_SWORD_DIVINE), false);
});

test('Pickaxes (130..132,134,141..143) & Farming Hoe (133) align horizontally while Fishing Rods (135..140) keep -0.14 rad tilt and Sci-Fi torsos resolve gauntlets', () => {
  const leveledToolIds = [
    ITEM_IDS.WOODEN_BRANCHAXE,
    ITEM_IDS.STONETIP_PICKAXE,
    ITEM_IDS.COOPER_PICKAXE,
    ITEM_IDS.IRON_PICKAXE,
    ITEM_IDS.TITANIUM_PICKAXE,
    ITEM_IDS.CRSTALIC_PICKAXE,
    ITEM_IDS.UNIVERSIUM_PICKAXE,
    ITEM_IDS.FARMING_HOE,
  ];
  for (const id of leveledToolIds) {
    const spec = getWornHandItemSpec(id);
    assert.ok(spec, `Missing leveled tool spec ${id}`);
    assert.equal(spec.baseCarryAngleRad, 0.04, `Tool ${id} must share horizontal Sword carry angle`);
    assert.equal(spec.tipOffsetY, spec.gripPivotY, `Tool ${id} must orient horizontally along gripPivotY`);
    assert.ok(spec.tipOffsetX - spec.gripPivotX >= 31, `Tool ${id} must use upscaled crisp reach span`);
  }

  const rodIds = [
    ITEM_IDS.TOY_OF_A_ROD,
    ITEM_IDS.RUSTY_DUSTY_ROD,
    ITEM_IDS.HOBBYIST_FISHING_ROD,
    ITEM_IDS.COMPETITIVE_FISHING_ROD,
    ITEM_IDS.REINFORCED_STRONGMAN_ROD,
    ITEM_IDS.UNIVERSAL_MASTER_ROD,
  ];
  for (const id of rodIds) {
    const spec = getWornHandItemSpec(id);
    assert.ok(spec, `Missing rod spec ${id}`);
    assert.equal(spec.category, 'rod');
    assert.equal(spec.baseCarryAngleRad, -0.14, `Rod ${id} must retain -0.14 rad upward cast tilt exception`);
  }

  assert.equal(resolveWornHandGauntletStyle(ITEM_IDS.WEAR_BIOHAZARD_SUIT), 'biohazard');
  assert.equal(resolveWornHandGauntletStyle(ITEM_IDS.WEAR_CYBER_OP_ARMOR), 'cyber_op');
  assert.equal(resolveWornHandGauntletStyle(ITEM_IDS.WEAR_TITAN_EXO_CHASSIS), 'titan_exo');
  assert.equal(resolveWornHandGauntletStyle(ITEM_IDS.WEAR_MARINE_CHESTPLATE), 'marine');
});


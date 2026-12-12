import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BACK_MOBILITY_REGISTRY,
  CATALOG,
  DECORATIVE_EXCLUDED_BACK_IDS,
  GEM_STORE_LISTINGS,
  getBackMobilityTrait,
  getMaxAirJumpsForBackItem,
  isPropulsionPackItem,
  isWingCapabilityItem,
  ITEM_IDS,
  validateCatalogReferences,
  validateWingsCapabilityRegistry,
} from '../src/game/catalog.ts';
import { drawCatalogItem30, drawCatalogItemRaw30 } from '../src/game/catalogArt30.ts';
import { FUEL_CELL_ART_PALETTES, drawFarmableBlock32 } from '../src/game/farmableArt.ts';
import { soundEngine } from '../src/game/audio.ts';
import { TILE_SIZE } from '../src/game/constants.ts';
import { clampAirJumpsForEquipment, createPlayerBody, stepPlayerPhysics } from '../src/game/physics.ts';
import { computeModularPlayerRig } from '../src/game/playerSpriteHD.ts';
import { getWardrobeSlotForItem, isWardrobeItem } from '../src/game/rules.ts';
import { drawEquippedAuraEffect } from '../src/game/wearableKnightAuraArt.ts';
import {
  isSciFiArmorBack,
  isSciFiArmorHead,
  isSciFiArmorItem,
  isSciFiArmorLegOrFoot,
  isSciFiArmorTorso,
  SCI_FI_WEARABLE_LOCALIZATION,
} from '../src/game/wearableSciFiArmorArt.ts';
import { filterWardrobeVaultSlots } from '../src/components/hud/inventoryCompartments.ts';
import { AuthoritativeWorldStore } from '../server/worldStore.ts';

function createFlatTestWorld(width = 30, height = 24) {
  const fg = new Array<number>(width * height).fill(ITEM_IDS.AIR);
  const bg = new Array<number>(width * height).fill(ITEM_IDS.AIR);
  const fluidType = new Array<number>(width * height).fill(0);
  const fluidLevel = new Array<number>(width * height).fill(0);
  for (let x = 0; x < width; x++) {
    fg[20 * width + x] = ITEM_IDS.GP_DIRT;
    fg[21 * width + x] = ITEM_IDS.BEDROCK;
  }
  return {
    name: 'PLAN58_PHYS',
    width,
    height,
    fg,
    bg,
    fluidType,
    fluidLevel,
    spawnX: 10,
    spawnY: 19,
  } as unknown as Parameters<typeof stepPlayerPhysics>[1];
}

function createMockAuraCtx(): {
  ctx: CanvasRenderingContext2D;
  rects: Array<{ x: number; y: number; w: number; h: number; color: string; alpha: number }>;
} {
  const rects: Array<{ x: number; y: number; w: number; h: number; color: string; alpha: number }> = [];
  let fill = '#000000';
  let alpha = 1;
  const ctx = {
    imageSmoothingEnabled: false,
    set fillStyle(v: string) {
      fill = String(v);
    },
    get fillStyle() {
      return fill;
    },
    set globalAlpha(v: number) {
      alpha = Number(v);
    },
    get globalAlpha() {
      return alpha;
    },
    strokeStyle: '#000000',
    lineWidth: 1,
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, color: fill, alpha });
    },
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
  return { ctx, rects };
}

test('Plan 58 System 4A: Explicit Back Mobility Registry validates all Wings, Marine Propulsion Pack, and excludes decorative rigs (463)', () => {
  const regCheck = validateWingsCapabilityRegistry();
  assert.equal(regCheck.valid, true, `Wings capability validation errors: ${regCheck.errors.join('; ')}`);

  const allWingIds = [
    ITEM_IDS.WEAR_SKY_WINGS,
    ITEM_IDS.WEAR_DRAGON_BONE_WINGS,
    ITEM_IDS.WEAR_ANGEL_WINGS,
    ITEM_IDS.WEAR_DEMONIC_WINGS,
    ITEM_IDS.WEAR_LEGENDARY_STELLAR_WINGS,
  ];
  for (const wingId of allWingIds) {
    assert.equal(BACK_MOBILITY_REGISTRY[wingId], 'wings');
    assert.equal(getBackMobilityTrait(wingId), 'wings');
    assert.equal(isWingCapabilityItem(wingId), true);
    assert.equal(isPropulsionPackItem(wingId), false);
    assert.equal(getMaxAirJumpsForBackItem(wingId), 1);
  }

  // Marine Compact Propulsion Pack (473) has propulsion_pack trait & 1 air jump
  assert.equal(BACK_MOBILITY_REGISTRY[ITEM_IDS.WEAR_MARINE_PROPULSION_PACK], 'propulsion_pack');
  assert.equal(getBackMobilityTrait(ITEM_IDS.WEAR_MARINE_PROPULSION_PACK), 'propulsion_pack');
  assert.equal(isPropulsionPackItem(ITEM_IDS.WEAR_MARINE_PROPULSION_PACK), true);
  assert.equal(getMaxAirJumpsForBackItem(ITEM_IDS.WEAR_MARINE_PROPULSION_PACK), 1);

  // Decorative Back Items (including 463 Modular Shoulder Relay Rig) MUST remain strictly excluded
  const decorativeBackIds = [
    ITEM_IDS.WEAR_LIFESUP_BACKPACK,
    ITEM_IDS.WEAR_SQUIRE_CAPE,
    ITEM_IDS.WEAR_CRIMSON_CLOAK,
    ITEM_IDS.WEAR_PLATINUM_MANTLE,
    ITEM_IDS.WEAR_COSMONITE_MANTLE,
    ITEM_IDS.WEAR_DIVINE_MANTLE,
    ITEM_IDS.WEAR_BIOHAZARD_TANK,
    ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG,
    ITEM_IDS.WEAR_TITAN_FUSION_CORE,
  ];
  for (const id of decorativeBackIds) {
    assert.equal(DECORATIVE_EXCLUDED_BACK_IDS.has(id), true);
    assert.equal(getBackMobilityTrait(id), null, `Decorative back item ${id} must NOT grant air jumps`);
    assert.equal(getMaxAirJumpsForBackItem(id), 0);
  }
});

test('Plan 58 System 4B: Wings Double Jump & Marine Propulsion Pack boost physics rules, water-entry single reset, bounce pad isolation & equipment clamp', () => {
  // 1. Grounded jump + Wings mid-air Double Jump + second air press blocked until ground reset
  const world = createFlatTestWorld();
  const body = createPlayerBody(10, 19);
  body.grounded = true;
  body.airJumpsRemaining = 1;

  // Ground jump
  const gStep = stepPlayerPhysics(
    body,
    world,
    { left: false, right: false, jumpHeld: true, jumpJustPressed: true, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  assert.equal(gStep.jumped, true);
  assert.equal(gStep.doubleJumped, false);

  // Advance a few ticks so coyoteTimer expires and player is airborne
  for (let i = 0; i < 10; i++) {
    stepPlayerPhysics(
      body,
      world,
      { left: false, right: false, jumpHeld: true, jumpJustPressed: false, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
      1 / 60
    );
  }
  assert.equal(body.grounded, false);
  assert.equal(body.coyoteTimer, 0);
  assert.equal(body.airJumpsRemaining, 1);

  // Mid-air Double Jump fires once cleanly
  const djStep = stepPlayerPhysics(
    body,
    world,
    { left: false, right: false, jumpHeld: true, jumpJustPressed: true, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  assert.equal(djStep.doubleJumped, true);
  assert.equal(djStep.propulsionBoosted, false);
  assert.equal(body.airJumpsRemaining, 0);

  // Trying another air jump fails while still airborne
  const thirdTry = stepPlayerPhysics(
    body,
    world,
    { left: false, right: false, jumpHeld: true, jumpJustPressed: true, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  assert.equal(thirdTry.doubleJumped, false);

  // 2. Marine Propulsion Pack (473) produces stronger upward + directional surge
  const marineBody = createPlayerBody(12, 19);
  marineBody.grounded = false;
  marineBody.coyoteTimer = 0;
  marineBody.airJumpsRemaining = 1;
  marineBody.vy = 40;
  marineBody.vx = 60;
  const wingBody = createPlayerBody(12, 19);
  wingBody.grounded = false;
  wingBody.coyoteTimer = 0;
  wingBody.airJumpsRemaining = 1;
  wingBody.vy = 40;
  wingBody.vx = 60;

  const wingBoost = stepPlayerPhysics(
    wingBody,
    world,
    { left: false, right: true, jumpHeld: true, jumpJustPressed: true, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  const marineBoost = stepPlayerPhysics(
    marineBody,
    world,
    { left: false, right: true, jumpHeld: true, jumpJustPressed: true, down: false, equippedBackItemId: ITEM_IDS.WEAR_MARINE_PROPULSION_PACK },
    1 / 60
  );
  assert.equal(wingBoost.doubleJumped, true);
  assert.equal(wingBoost.propulsionBoosted, false);
  assert.equal(marineBoost.doubleJumped, true);
  assert.equal(marineBoost.propulsionBoosted, true);
  assert.ok(marineBody.vy < wingBody.vy, 'Marine propulsion pack boost must give stronger upward velocity (more negative vy)');
  assert.ok(marineBody.vx > wingBody.vx, 'Marine propulsion pack must apply directional horizontal surge');

  // 3. NO independent reset on BOUNCE_PAD
  const bounceWorld = createFlatTestWorld();
  bounceWorld.fg[20 * bounceWorld.width + 10] = ITEM_IDS.BOUNCE_PAD;
  const bounceBody = createPlayerBody(10, 19);
  bounceBody.grounded = false;
  bounceBody.airJumpsRemaining = 0;
  bounceBody.vy = 200;
  bounceBody.y = 20 * TILE_SIZE - 119 - 1; // 1px above Bounce Pad top (PLAYER_HEIGHT = 119)
  const bounceStep = stepPlayerPhysics(
    bounceBody,
    bounceWorld,
    { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false, equippedBackItemId: ITEM_IDS.WEAR_ANGEL_WINGS },
    1 / 60
  );
  assert.equal(bounceStep.bounced, true);
  assert.equal(bounceStep.landed, false);
  assert.equal(bounceBody.airJumpsRemaining, 0, 'BOUNCE_PAD must NOT reset airJumpsRemaining');

  // 4. Water-entry single reset without continuous replenishment on water exit or surface bobbing
  const waterWorld = createFlatTestWorld();
  // Carve a deep water pool at x=15, y=18..20
  for (let y = 18; y <= 19; y++) {
    waterWorld.fluidType![y * waterWorld.width + 15] = 1;
    waterWorld.fluidLevel![y * waterWorld.width + 15] = 1;
  }
  const waterBody = createPlayerBody(15, 16);
  waterBody.grounded = false;
  waterBody.airJumpsRemaining = 0;
  waterBody.wasInFluid = false;
  waterBody.waterEntryUsed = false;

  // Move into water cell at y=18
  waterBody.y = 18 * TILE_SIZE;
  const enterStep = stepPlayerPhysics(
    waterBody,
    waterWorld,
    { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  assert.equal(enterStep.inFluid, 1);
  assert.equal(waterBody.airJumpsRemaining, 1, 'Entering water grants one deliberate air-jump charge');
  assert.equal(waterBody.waterEntryUsed, true);

  // Spend air jump after exiting water, then dip back into water without touching solid dry ground -> NO free reset!
  waterBody.y = 15 * TILE_SIZE; // exit water
  stepPlayerPhysics(
    waterBody,
    waterWorld,
    { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  waterBody.airJumpsRemaining = 0; // spent in air
  waterBody.y = 18 * TILE_SIZE; // re-enter water surface bobbing without grounding first
  stepPlayerPhysics(
    waterBody,
    waterWorld,
    { left: false, right: false, jumpHeld: false, jumpJustPressed: false, down: false, equippedBackItemId: ITEM_IDS.WEAR_SKY_WINGS },
    1 / 60
  );
  assert.equal(waterBody.airJumpsRemaining, 0, 'Bobbing in/out of water without grounding must NOT replenish air jumps');

  // 5. Airborne equipment clamping: swapping to decorative back gear (463) immediately zeroes airJumpsRemaining
  const clampBody = createPlayerBody(10, 14);
  clampBody.grounded = false;
  clampBody.airJumpsRemaining = 1;
  clampAirJumpsForEquipment(clampBody, ITEM_IDS.WEAR_CYBER_OP_RELAY_RIG);
  assert.equal(clampBody.airJumpsRemaining, 0);

  // Equipping wings while already airborne with 0 jumps left does NOT mint a free mid-air jump
  clampAirJumpsForEquipment(clampBody, ITEM_IDS.WEAR_DRAGON_BONE_WINGS);
  assert.equal(clampBody.airJumpsRemaining, 0);
});

test('Plan 58 System 3: Complete BGM removal while preserving SFX voices', () => {
  const audioSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/audio.ts'), 'utf8');
  const titleSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/TitleScreen.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');

  soundEngine.startMenuTheme();
  assert.equal((soundEngine as unknown as { currentTheme: string }).currentTheme, 'none');
  assert.equal((soundEngine as unknown as { themeTimer: unknown }).themeTimer, null);

  soundEngine.startWorldTheme();
  assert.equal((soundEngine as unknown as { currentTheme: string }).currentTheme, 'none');
  assert.equal((soundEngine as unknown as { themeTimer: unknown }).themeTimer, null);

  assert.equal(titleSrc.includes('28-bit OST'), false);
  assert.equal(appSrc.includes('startWorldTheme'), false);
  assert.equal(typeof soundEngine.jump, 'function');
  assert.equal(typeof soundEngine.breakBlock, 'function');
  assert.equal(typeof soundEngine.pickup, 'function');
  assert.equal(typeof soundEngine.gem, 'function');
  assert.equal(typeof soundEngine.castRod, 'function');
  assert.equal(typeof soundEngine.fishingHookSet, 'function');
  assert.equal(typeof soundEngine.uiClick, 'function');
  assert.equal(audioSrc.includes('BACKGROUND MUSIC REMOVED'), true);
});

test('Plan 58 System 5 & 6: Fuel Cells Tier III Cryo Sky (#0ea5e9/#67e8f9), #151b26 outlines, and zero static body-box outlines on all 10 Auras', () => {
  // Tier III palette synchronized across farmableArt, catalog, and engine
  const t3 = FUEL_CELL_ART_PALETTES[3];
  assert.equal(t3.gemCore, '#0ea5e9');
  assert.equal(t3.gemHighlight, '#67e8f9');
  for (let tier = 1 as 1 | 2 | 3 | 4 | 5; tier <= 5; tier = (tier + 1) as 1 | 2 | 3 | 4 | 5) {
    assert.equal(FUEL_CELL_ART_PALETTES[tier].outline, '#151b26');
  }
  for (let id = ITEM_IDS.FUELCELL_T3_V1; id <= ITEM_IDS.FUELCELL_T3_V5; id++) {
    assert.equal(CATALOG[id].colorPrimary, '#0ea5e9');
    assert.equal(CATALOG[id].colorAccent, '#67e8f9');
  }
  const engineSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/engine.ts'), 'utf8');
  assert.match(engineSrc, /\[ITEM_IDS\.MATTERAGEN_LUMINESCENT\]:\s*\{[\s\S]*?base:\s*'#0ea5e9'[\s\S]*?bright:\s*'#67e8f9'/);

  // All 25 Fuel Cells draw cleanly with #151b26 crisp contour
  for (let id = ITEM_IDS.FUELCELL_T1_V1; id <= ITEM_IDS.FUELCELL_T5_V5; id++) {
    const { ctx, rects } = createMockAuraCtx();
    assert.equal(drawFarmableBlock32(ctx, id, CATALOG[id]), true);
    assert.ok(rects.some((r) => r.color === '#151b26'), `Fuel Cell ${id} must draw #151b26 contour`);
  }

  // System 6: drawBodyOutlineGlow permanently removed; all 10 Auras animate dynamically
  const auraSrc = fs.readFileSync(path.join(process.cwd(), 'src/game/wearableKnightAuraArt.ts'), 'utf8');
  assert.equal(auraSrc.includes('drawBodyOutlineGlow'), false, 'Legacy static drawBodyOutlineGlow must be completely deleted');

  const allAuraIds = [429, 430, 431, 432, 433, 434, 445, 446, 447, 448];
  for (const auraId of allAuraIds) {
    const t0Behind = createMockAuraCtx();
    const t0Front = createMockAuraCtx();
    const t1Front = createMockAuraCtx();

    drawEquippedAuraEffect(t0Behind.ctx, {
      torso: { x: 24, y: 50 },
      vx: 140,
      vy: -80,
      grounded: false,
      facing: 1,
    }, auraId, 0, 'behind');
    drawEquippedAuraEffect(t0Front.ctx, {
      torso: { x: 24, y: 50 },
      vx: 140,
      vy: -80,
      grounded: false,
      facing: 1,
    }, auraId, 0, 'front');
    drawEquippedAuraEffect(t1Front.ctx, {
      torso: { x: 24, y: 50 },
      vx: 140,
      vy: -80,
      grounded: false,
      facing: 1,
    }, auraId, 650, 'front');

    assert.ok(
      t0Behind.rects.length + t0Front.rects.length >= 6,
      `Aura ${auraId} must emit animated pixel-art rects across behind/front passes`
    );
    assert.notDeepEqual(
      t0Front.rects,
      t1Front.rects,
      `Aura ${auraId} must animate smoothly across timestamps (no still coloring)`
    );
  }
});

test('Plan 58 System 7: All 4 Sci-Fi 5-Piece Armor Sets (454..473), Gem Store bundles, Inventory routing, Avatar rig & Persistence', () => {
  const expectedItems: Array<{ id: number; name: string; slot: 'head' | 'torso' | 'legs' | 'feet' | 'back' }> = [
    // Bio-Hazard Protective Suit (454..458)
    { id: 454, name: 'Respirator Hood', slot: 'head' },
    { id: 455, name: 'Hazmat Suit', slot: 'torso' },
    { id: 456, name: 'Sealed Hazard Trousers', slot: 'legs' },
    { id: 457, name: 'Chemical Boots', slot: 'feet' },
    { id: 458, name: 'Twin Scrubber Tank', slot: 'back' },
    // Cybernetic Operative (459..463)
    { id: 459, name: 'Cybernetic Visor Helm', slot: 'head' },
    { id: 460, name: 'Circuitry Tactical Armor', slot: 'torso' },
    { id: 461, name: 'Operative Greaves', slot: 'legs' },
    { id: 462, name: 'Mag-Stride Boots', slot: 'feet' },
    { id: 463, name: 'Modular Shoulder Relay Rig', slot: 'back' },
    // Titan Exoskeleton (464..468)
    { id: 464, name: 'Heavy Titan Dome Helm', slot: 'head' },
    { id: 465, name: 'Oversized Exo-Pauldron Chassis', slot: 'torso' },
    { id: 466, name: 'Reinforced Hydraulic Legs', slot: 'legs' },
    { id: 467, name: 'Heavy Exo-Sabatons', slot: 'feet' },
    { id: 468, name: 'External Fusion Power Core', slot: 'back' },
    // Interstellar Marine (469..473)
    { id: 469, name: 'Tactical Marine Helmet', slot: 'head' },
    { id: 470, name: 'Reinforced Space Chestplate', slot: 'torso' },
    { id: 471, name: 'Combat Marine Greaves', slot: 'legs' },
    { id: 472, name: 'Zero-G Mag Boots', slot: 'feet' },
    { id: 473, name: 'Compact Propulsion Pack', slot: 'back' },
  ];

  for (const item of expectedItems) {
    const def = CATALOG[item.id];
    assert.ok(def, `Missing Sci-Fi catalog item #${item.id}`);
    assert.equal(def.name, item.name);
    assert.equal(def.category, 'wearable');
    assert.equal(def.wearableSlot, item.slot);
    assert.equal(def.placeable, false);
    assert.equal(isWardrobeItem(item.id), true);
    assert.equal(getWardrobeSlotForItem(item.id), item.slot);
    assert.equal(isSciFiArmorItem(item.id), true);
    assert.ok(SCI_FI_WEARABLE_LOCALIZATION[item.id], `Missing modular rig localization for #${item.id}`);

    if (item.slot === 'head') assert.equal(isSciFiArmorHead(item.id), true);
    if (item.slot === 'torso') assert.equal(isSciFiArmorTorso(item.id), true);
    if (item.slot === 'legs') assert.equal(isSciFiArmorLegOrFoot(item.id, undefined), true);
    if (item.slot === 'feet') assert.equal(isSciFiArmorLegOrFoot(undefined, item.id), true);
    if (item.slot === 'back') assert.equal(isSciFiArmorBack(item.id), true);

    // 30x30 Catalog Icon & Compartment Routing
    const { ctx, rects } = createMockAuraCtx();
    assert.equal(drawCatalogItemRaw30(ctx, item.id, def), true);
    assert.ok(rects.length >= 12, `Expected crisp 30x30 icon art for ${item.name}`);
    assert.equal(drawCatalogItem30(ctx, item.id, def, 30, 30), true);

    const routedWardrobe = filterWardrobeVaultSlots(
      [{ itemId: item.id, qty: 1 }],
      { group: item.slot === 'back' ? 'back_aura' : 'armor', socketFilter: null }
    );
    assert.equal(routedWardrobe.length, 1, `${item.name} must route cleanly into Wardrobe compartment`);
  }

  // Gem Store Bundles & Authoritative Purchase + Equip + Rod+Bait Clearing + Persistence
  const bundleIds = [
    'store_biohazard_suit_pack',
    'store_cyber_operative_pack',
    'store_titan_exoskeleton_pack',
    'store_interstellar_marine_pack',
  ];
  for (const bid of bundleIds) {
    const bundle = GEM_STORE_LISTINGS.find((l) => l.id === bid);
    assert.ok(bundle, `Missing Gem Store bundle ${bid}`);
    assert.equal(bundle.section, 'wearables');
    assert.equal(bundle.grants.length, 5);
  }

  const catalogRefCheck = validateCatalogReferences();
  assert.equal(catalogRefCheck.valid, true, `Catalog validation warnings: ${catalogRefCheck.warnings.join('; ')}`);

  const store = new AuthoritativeWorldStore();
  const suffix = Math.random().toString(36).slice(2, 8);
  const reg = store.registerAccount({
    email: `plan58_${suffix}@example.com`,
    username: `Plan58_${suffix}`,
    password: 'password123',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  const acct = reg.account;
  acct.gems = 5000;
  for (const bid of bundleIds) {
    const buyRes = store.handleBuyGemStore(acct, bid, `tx_${bid}_${suffix}`);
    assert.equal(buyRes.ok, true, `Failed purchasing ${bid}`);
  }

  // Equip full Interstellar Marine Set (469..473)
  for (const id of [469, 470, 471, 472, 473]) {
    const eq = store.handleEquipWearable(acct, id);
    assert.equal(eq.ok, true, `Failed equipping ${id}`);
  }
  assert.equal(acct.equipped.head, 469);
  assert.equal(acct.equipped.torso, 470);
  assert.equal(acct.equipped.legs, 471);
  assert.equal(acct.equipped.feet, 472);
  assert.equal(acct.equipped.back, 473);

  // Equipping a Fishing Rod + Bait, then toggling Rod off clears BOTH hand and bait automatically (used by Slot 1 hold unequip)
  store.addInventory(acct, ITEM_IDS.HOBBYIST_FISHING_ROD, 1);
  store.addInventory(acct, ITEM_IDS.BAIT_D1_EARTHWORM, 5);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.HOBBYIST_FISHING_ROD).ok, true);
  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.BAIT_D1_EARTHWORM).ok, true);
  assert.equal(acct.equipped.hand, ITEM_IDS.HOBBYIST_FISHING_ROD);
  assert.equal(acct.equipped.bait, ITEM_IDS.BAIT_D1_EARTHWORM);

  assert.equal(store.handleEquipWearable(acct, ITEM_IDS.HOBBYIST_FISHING_ROD).ok, true);
  assert.equal(acct.equipped.hand, undefined);
  assert.equal(acct.equipped.bait, undefined, 'Unequipping Fishing Rod must automatically clear equipped bait');

  // Re-login persistence preserves equipped Sci-Fi armor set & inventory
  const relogin = store.loginAccount({ identifier: acct.email, password: 'password123' });
  assert.equal(relogin.ok, true);
  if (relogin.ok) {
    assert.equal(relogin.account.equipped.head, 469);
    assert.equal(relogin.account.equipped.back, 473);
    assert.ok(relogin.account.inventory.some((s) => s.itemId === 454));
    assert.ok(relogin.account.inventory.some((s) => s.itemId === 463));
  }

  // Modular rig poses safely with equipped Sci-Fi armor
  const rig = computeModularPlayerRig(100, 200, {
    facing: 1,
    vx: 160,
    vy: -140,
    grounded: false,
    punching: false,
    placing: false,
    shirtColor: '#38bdf8',
    walkPhase: 1.5,
    nowMs: 800,
    punchProgress: 0,
    equipped: { head: 469, torso: 470, legs: 471, feet: 472, back: 473 },
  });
  assert.ok(rig.head && rig.torso && rig.footFront && rig.footBack);

  store.purgeAllTestingAccountsAndWorlds();
});

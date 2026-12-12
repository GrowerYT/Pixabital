import test from 'node:test';
import assert from 'node:assert/strict';
import { FURNACE_RECIPES, ITEM_IDS, getItemDef } from '../src/game/catalog.ts';
import {ORE_PROGRESSION,SCROLL_CATEGORIES,SYSTEM_WORLD_NAMES,GATE_KEYS,FISHING_RESERVOIRS,FISHING_RODS,canRodFishAtDepth,getFishingDepthLevel,getFishDepthWeight,getRodUpgradeGemCost,getFishingPullStrength,getFishPullResistance,getFiscoreDepthTier,FISCORE_DEPTH_LEVELS,isSystemWorld} from '../src/game/expansion.ts';
import { DEFAULT_GAME_CONFIG, sanitizeGameConfig } from '../src/game/config.ts';

test('all eight canonical metallurgy tiers and mineable limits are represented',()=>{
 assert.equal(ORE_PROGRESSION.length,8);
 assert.deepEqual(ORE_PROGRESSION.map(x=>x.id),['coal','copper','iron','silver','diamond','platinum','cosmonite','divinium']);
 assert.deepEqual(ORE_PROGRESSION.map(x=>x.maxMineableTier),[1,2,3,4,5,6,7,8]);
});
test('scroll category data retains confirmed values',()=>{
 assert.deepEqual(SCROLL_CATEGORIES.map(x=>[x.minOreTier,x.maxOreTier,x.densityPct,x.price]),[[1,3,18,25],[1,5,24,150],[1,7,30,500],[1,8,38,1500]]);
 assert.ok(SCROLL_CATEGORIES.slice(0,3).every(x=>x.nextDropChance===0.0005));
});
test('system worlds are exactly the four named hubs',()=>{
 assert.deepEqual(SYSTEM_WORLD_NAMES,['NEXUS','DWELLER','FISHING','STATION']);
 assert.equal(isSystemWorld(' fishing '),true); assert.equal(isSystemWorld('START'),false);
});
test('rift gate keys preserve tier, pixobyte price, permit gem cost, and completion requirements',()=>{
 assert.deepEqual(
   GATE_KEYS.map(x=>[x.tier,x.pixobytePrice,x.permitGemCost,x.requiredPrevCompletions]),
   [[1,25,0,0],[2,50,50000,100],[3,75,100000,150],[4,100,150000,200],[5,150,250000,300]]
 );
});
test('reservoirs and six rod types are mapped to depth levels',()=>{
 assert.deepEqual(FISHING_RESERVOIRS.map(x=>x.fishingDepthLevel),[1,3,6,null]);
 assert.deepEqual(FISHING_RODS.map(x=>x.maxDepthLevel),[1,2,3,4,5,6]);
 assert.ok(FISHING_RODS.every(x=>x.upgradeLevels.length===3));
 for(let type=1;type<=6;type++){assert.equal(canRodFishAtDepth(type,type),true);assert.equal(canRodFishAtDepth(type,type+1),false);}
});
test('Fiscore exposes six server-validated depth zones',()=>{
 assert.deepEqual(FISCORE_DEPTH_LEVELS,[1,2,3,4,5,6]);
 assert.deepEqual(FISCORE_DEPTH_LEVELS.map(getFiscoreDepthTier),['shallow','shallow','deep','deep','abyssal','abyssal']);
 assert.equal(getFiscoreDepthTier(0),'none');
 assert.equal(getFiscoreDepthTier(7),'none');
});

test('fish can overlap depth bands but preferred depth has strongest weight',()=>{
 const fish={minDepthLevel:2,maxDepthLevel:4,preferredDepthLevel:3};
 assert.equal(getFishDepthWeight(fish,1),0);assert.equal(getFishDepthWeight(fish,2),0.35);assert.equal(getFishDepthWeight(fish,3),1);assert.equal(getFishDepthWeight(fish,4),0.35);
});

test('physical reservoir depth maps consistently to six fishing depth levels',()=>{
 assert.deepEqual([1,2,3,4,5,6,7,8,9,10,11,12].map(getFishingDepthLevel),[1,1,2,2,3,3,4,4,5,5,6,6]);
 assert.equal(getFishingDepthLevel(0),0);
});

test('catalog exposes tiered rod types mapped to the 3 water tiers with three upgrade levels each',()=>{
 const ids=[ITEM_IDS.TOY_OF_A_ROD,ITEM_IDS.RUSTY_DUSTY_ROD,ITEM_IDS.HOBBYIST_FISHING_ROD,ITEM_IDS.COMPETITIVE_FISHING_ROD,ITEM_IDS.REINFORCED_STRONGMAN_ROD,ITEM_IDS.UNIVERSAL_MASTER_ROD];
 assert.deepEqual(ids.map(id=>getItemDef(id)?.rodType),[1,2,3,1,2,3]);
 assert.ok(ids.every(id=>getItemDef(id)?.rodUpgradeLevels?.join(',')==='1,2,3'));
});

test('all six new fishing rods have durability, repair material, and no furnace recipes (Catalogue & Admin only)',()=>{
 const ids=[ITEM_IDS.TOY_OF_A_ROD,ITEM_IDS.RUSTY_DUSTY_ROD,ITEM_IDS.HOBBYIST_FISHING_ROD,ITEM_IDS.COMPETITIVE_FISHING_ROD,ITEM_IDS.REINFORCED_STRONGMAN_ROD,ITEM_IDS.UNIVERSAL_MASTER_ROD];
 assert.ok(ids.every(id=>{
  const rod=getItemDef(id);
  return rod?.maxDurability && rod.repairMaterialId && rod.repairQty;
 }));
 assert.ok(ids.every(id=>!FURNACE_RECIPES.some(recipe=>recipe.outputItemId===id)));
});

test('legacy fish species, starter bait, and fish buff foods are removed for fishing clean slate',()=>{
 for(const retiredId of [220,221,222,223,224,230,231,232]){
  assert.equal(getItemDef(retiredId),undefined,`Retired fishing item ${retiredId} must not be in CATALOG`);
 }
});

test('fishing upgrade defaults are configurable and sanitize safely',()=>{
 const fishing=DEFAULT_GAME_CONFIG.fishing;
 assert.deepEqual(fishing.upgradeGemCostsByRodType[0],[0,100,250]);
 assert.deepEqual(fishing.pullingMultiplierByUpgrade,[1,1.35,1.75]);
 assert.equal(getRodUpgradeGemCost(6,3,fishing),2750);
 assert.equal(getFishingPullStrength(4,3,fishing),7);
 assert.equal(getFishPullResistance(222,fishing),1.4);
 const sanitized=sanitizeGameConfig({fishing:{
  upgradeGemCostsByRodType:[[0,-500,999999999]],
  pullingMultiplierByUpgrade:[99,1.5,8],
  fishResistanceByItemId:{222:99},
 }}).fishing;
 assert.deepEqual(sanitized.upgradeGemCostsByRodType[0],[0,0,1000000]);
 assert.deepEqual(sanitized.pullingMultiplierByUpgrade,[1,1.5,5]);
 assert.equal(sanitized.fishResistanceByItemId[222],5);
 assert.equal(sanitized.fishResistanceByItemId[220],0.7);
});


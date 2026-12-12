import type { FishingMechanicsConfig } from './config.ts';

/** Source-confirmed progression data from the revised implementation blueprint.
 * Unknown balance values are intentionally left undefined. */
export const ORE_PROGRESSION = [
 {tier:1,id:'coal',maxMineableTier:1,cavePoints:1,smelt:null,pickaxe:null},
 {tier:2,id:'copper',maxMineableTier:2,cavePoints:2,smelt:[['copper_ore',2],['copper_ingot',1]],pickaxe:{id:'copper_pickaxe',previous:'stone_pickaxe',ingredients:[['stone_pickaxe',1],['copper_ingot',3],['wood',2]]}},
 {tier:3,id:'iron',maxMineableTier:3,cavePoints:3,smelt:[['iron_ore',2],['iron_ingot',1]],pickaxe:{id:'iron_pickaxe',previous:'copper_pickaxe',ingredients:[['copper_pickaxe',1],['iron_ingot',4],['wood',2]]}},
 {tier:4,id:'silver',maxMineableTier:4,cavePoints:5,smelt:null,pickaxe:null},
 {tier:5,id:'diamond',maxMineableTier:5,cavePoints:12,smelt:null,pickaxe:null},
 {tier:6,id:'platinum',maxMineableTier:6,cavePoints:20,smelt:null,pickaxe:null},
 {tier:7,id:'cosmonite',maxMineableTier:7,cavePoints:35,smelt:null,pickaxe:null},
 {tier:8,id:'divinium',maxMineableTier:8,cavePoints:60,smelt:null,pickaxe:null},
] as const;

export const SCROLL_CATEGORIES = [
 {category:1,id:'cave_dweller_scroll_i',minOreTier:1,maxOreTier:3,densityPct:18,price:25,next:'cave_dweller_scroll_ii',nextDropChance:0.0005},
 {category:2,id:'cave_dweller_scroll_ii',minOreTier:1,maxOreTier:5,densityPct:24,price:150,next:'cave_dweller_scroll_iii',nextDropChance:0.0005},
 {category:3,id:'cave_dweller_scroll_iii',minOreTier:1,maxOreTier:7,densityPct:30,price:500,next:'cave_dweller_scroll_iv',nextDropChance:0.0005},
 {category:4,id:'cave_dweller_scroll_iv',minOreTier:1,maxOreTier:8,densityPct:38,price:1500,next:null,nextDropChance:0},
] as const;

export const SYSTEM_WORLD_NAMES = ['NEXUS','DWELLER','FISHING','STATION'] as const;
export type SystemWorldName = typeof SYSTEM_WORLD_NAMES[number];
export function isSystemWorld(name:string): name is SystemWorldName {
 return (SYSTEM_WORLD_NAMES as readonly string[]).includes(name.trim().toUpperCase());
}

export const GATE_KEYS = [
 {tier:1,id:'rift_key_t1',minLevel:1,pixobytePrice:25,permitGemCost:0,requiredPrevCompletions:0,orePool:['coal','copper','iron']},
 {tier:2,id:'rift_key_t2',minLevel:1,pixobytePrice:50,permitGemCost:50000,requiredPrevCompletions:100,orePool:['copper','iron','silver']},
 {tier:3,id:'rift_key_t3',minLevel:1,pixobytePrice:75,permitGemCost:100000,requiredPrevCompletions:150,orePool:['iron','silver','diamond']},
 {tier:4,id:'rift_key_t4',minLevel:1,pixobytePrice:100,permitGemCost:150000,requiredPrevCompletions:200,orePool:['silver','diamond','platinum','cosmonite']},
 {tier:5,id:'rift_key_t5',minLevel:1,pixobytePrice:150,permitGemCost:250000,requiredPrevCompletions:300,orePool:['diamond','platinum','cosmonite','divinium']},
] as const;

export const FISCORE_DEPTH_LEVELS = [1, 2, 3, 4, 5, 6] as const;

export function getFiscoreDepthTier(depthLevel: number): 'none' | 'shallow' | 'deep' | 'abyssal' {
 if (!Number.isInteger(depthLevel) || depthLevel < 1 || depthLevel > 6) return 'none';
 return depthLevel <= 2 ? 'shallow' : depthLevel <= 4 ? 'deep' : 'abyssal';
}

export const FISHING_RESERVOIRS = [
 {id:'shallow_stream',name:'Shallow Stream',sourceDepthLabel:2,fishingDepthLevel:1,environment:'shallow_freshwater'},
 {id:'mid_cavern_pond',name:'Mid Cavern Pond',sourceDepthLabel:6,fishingDepthLevel:3,environment:'mid_cavern'},
 {id:'abyssal_glacier_trench',name:'Abyssal Glacier Trench',sourceDepthLabel:12,fishingDepthLevel:6,environment:'deep_icy'},
 {id:'toxic_acid_basin',name:'Toxic Acid Basin',sourceDepthLabel:null,fishingDepthLevel:null,environment:'acid_special'},
] as const;

// Each rod type unlocks its matching depth ceiling. Its three upgrades improve
// pulling capability, but numeric strength/costs are not set by the source.
export const FISHING_RODS = [1,2,3,4,5,6].map((type)=>({
 type, id:`fishing_rod_type_${type}`, maxDepthLevel:type, upgradeLevels:[1,2,3] as const,
})) as readonly {type:number;id:string;maxDepthLevel:number;upgradeLevels:readonly [1,2,3]}[];

export type FishDepthProfile={minDepthLevel:number;maxDepthLevel:number;preferredDepthLevel:number};
export function getFishingDepthLevel(poolDepth:number):number {
 if (!Number.isFinite(poolDepth) || poolDepth <= 0) return 0;
 return Math.min(6, Math.max(1, Math.ceil(poolDepth / 2)));
}
export function canRodFishAtDepth(rodType:number,depthLevel:number):boolean {
 return Number.isInteger(rodType)&&rodType>=1&&rodType<=6&&Number.isInteger(depthLevel)&&depthLevel>=1&&depthLevel<=rodType;
}
export function isFishEligibleAtDepth(fish:FishDepthProfile,depth:number):boolean {
 return depth>=fish.minDepthLevel&&depth<=fish.maxDepthLevel;
}
export function getFishDepthWeight(fish:FishDepthProfile,depth:number):number {
 if(!isFishEligibleAtDepth(fish,depth)) return 0;
 return depth===fish.preferredDepthLevel?1:0.35;
}


/** Gem cost to reach a target rod upgrade level (1–3). */
export function getRodUpgradeGemCost(
 rodType:number,
 targetUpgradeLevel:number,
 config:FishingMechanicsConfig
):number {
 if(!Number.isInteger(rodType)||rodType<1||rodType>6||!Number.isInteger(targetUpgradeLevel)||targetUpgradeLevel<1||targetUpgradeLevel>3) return 0;
 return config.upgradeGemCostsByRodType[rodType-1]?.[targetUpgradeLevel-1] ?? 0;
}

/** Effective pulling power combines rod tier and its individual upgrade level. */
export function getFishingPullStrength(
 rodType:number,
 upgradeLevel:number,
 config:FishingMechanicsConfig
):number {
 if(!Number.isInteger(rodType)||rodType<1||rodType>6||!Number.isInteger(upgradeLevel)||upgradeLevel<1||upgradeLevel>3) return 0;
 return rodType * (config.pullingMultiplierByUpgrade[upgradeLevel-1] ?? 1);
}

/** Fish resistance is a balance multiplier; missing entries safely use 1. */
export function getFishPullResistance(itemId:number,config:FishingMechanicsConfig):number {
 const value=config.fishResistanceByItemId[itemId];
 return Number.isFinite(value)?Math.max(0.1,Math.min(5,value)):1;
}

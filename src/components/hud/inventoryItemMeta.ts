import {
  FURNACE_RECIPES,
  getBackMobilityTrait,
  getCropSpec,
  getFarmableSpec,
  getItemDef,
  getSceneryThemeForOrb,
  getSceneryThemeSpec,
  isCropBlock,
  isCropItem,
  isCropSeed,
  isFuelCellFarmablock,
  isShifterOrbItem,
  ITEM_IDS,
  ORE_CRUSHER_RECIPES,
  type FurnaceRecipe,
  type ItemDefinition,
  type ItemRarity,
  type OreCrusherRecipe,
} from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import {
  clampRodHandlingQuality,
  formatFishWeight,
  getBaitProfile,
  getFishSpeciesProfile,
  getIndividualFishGemValue,
  getRodProfile,
  handlingQualityLevelToTier,
  isBaitItem,
  isFishItem,
  ROD_HANDLING_TIER_LABELS,
} from '../../game/fishing.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot } from '../../game/network.ts';
import {
  getWardrobeSlotForItem,
  isFishingRodItem,
  isWearableHandTool,
  type WardrobeCategoryKey,
} from '../../game/rules.ts';

function normalizeSocket(
  slot: ReturnType<typeof getWardrobeSlotForItem>
): WardrobeCategoryKey | null {
  if (!slot) return null;
  return slot === 'hair' ? 'head' : slot;
}

export interface RarityThemeSpec {
  rarity: ItemRarity;
  label: string;
  rank: number;
  borderClass: string;
  badgeClass: string;
  textClass: string;
  pedestalClass: string;
}

export const RARITY_THEME_MAP: Record<ItemRarity, RarityThemeSpec> = {
  common: {
    rarity: 'common',
    label: 'Common',
    rank: 1,
    borderClass: 'border-[#2c517a]',
    badgeClass: 'bg-[#102036] border-[#4b6b8f]/70 text-[#cbd5e1]',
    textClass: 'text-[#cbd5e1]',
    pedestalClass: 'border-[#3a5d85] bg-[#060f1e]',
  },
  uncommon: {
    rarity: 'uncommon',
    label: 'Uncommon',
    rank: 2,
    borderClass: 'border-[#10b981]/75',
    badgeClass: 'bg-[#062b22] border-[#10b981]/75 text-[#6ee7b7]',
    textClass: 'text-[#6ee7b7]',
    pedestalClass: 'border-[#10b981]/80 bg-[#051a17]',
  },
  rare: {
    rarity: 'rare',
    label: 'Rare',
    rank: 3,
    borderClass: 'border-[#38bdf8]/80',
    badgeClass: 'bg-[#082442] border-[#38bdf8]/80 text-[#7dd3fc]',
    textClass: 'text-[#7dd3fc]',
    pedestalClass: 'border-[#38bdf8]/85 bg-[#06182e]',
  },
  epic: {
    rarity: 'epic',
    label: 'Epic',
    rank: 4,
    borderClass: 'border-[#a855f7]/85',
    badgeClass: 'bg-[#21103a] border-[#a855f7]/85 text-[#d8b4fe]',
    textClass: 'text-[#d8b4fe]',
    pedestalClass: 'border-[#a855f7]/90 bg-[#140a26]',
  },
  legendary: {
    rarity: 'legendary',
    label: 'Legendary',
    rank: 5,
    borderClass: 'border-[#f59e0b]/90 shadow-[inset_0_0_8px_rgba(245,185,66,0.22)]',
    badgeClass: 'bg-[#362006] border-[#f59e0b]/90 text-[#fde68a]',
    textClass: 'text-[#fde68a]',
    pedestalClass: 'border-[#f59e0b]/95 bg-[#241404] shadow-[0_0_10px_rgba(245,185,66,0.25)]',
  },
};

export interface GridTagSpec {
  code: string;
  label: string;
  badgeClass: string;
}

export interface UsageBadgeSpec {
  label: string;
  tone: 'sky' | 'emerald' | 'amber' | 'violet' | 'teal' | 'slate';
}

export interface ConnectedLoopSpec {
  heading: string;
  steps: string[];
}

export interface InventoryItemMeta {
  itemId: number;
  name: string;
  rarity: ItemRarity;
  rarityTheme: RarityThemeSpec;
  roleLabel: string;
  shortSubtitle: string;
  description: string;
  gridTag: GridTagSpec | null;
  usageBadges: UsageBadgeSpec[];
  connectedLoop: ConnectedLoopSpec | null;
  stackFillRatio: number | null;
  durabilityRatio: number | null;
  sortValue: number;
  searchableText: string;
}

const SOCKET_DISPLAY_LABELS: Record<WardrobeCategoryKey, string> = {
  head: 'Head',
  face: 'Face',
  torso: 'Torso',
  back: 'Back',
  hand: 'Hand',
  legs: 'Legs',
  feet: 'Feet',
  aura: 'Aura',
  bait: 'Bait',
};

// Pre-indexed O(1) recipe lookups built once at module load
const CRUSHER_BY_INPUT = new Map<number, OreCrusherRecipe[]>();
const CRUSHER_BY_OUTPUT = new Map<number, OreCrusherRecipe[]>();
for (const recipe of ORE_CRUSHER_RECIPES) {
  const inList = CRUSHER_BY_INPUT.get(recipe.inputItemId) ?? [];
  inList.push(recipe);
  CRUSHER_BY_INPUT.set(recipe.inputItemId, inList);

  const outList = CRUSHER_BY_OUTPUT.get(recipe.outputItemId) ?? [];
  outList.push(recipe);
  CRUSHER_BY_OUTPUT.set(recipe.outputItemId, outList);
}

const FURNACE_BY_INPUT = new Map<number, FurnaceRecipe[]>();
const FURNACE_BY_OUTPUT = new Map<number, FurnaceRecipe[]>();
for (const recipe of FURNACE_RECIPES) {
  for (const inp of recipe.inputs) {
    const inList = FURNACE_BY_INPUT.get(inp.itemId) ?? [];
    inList.push(recipe);
    FURNACE_BY_INPUT.set(inp.itemId, inList);
  }
  const outList = FURNACE_BY_OUTPUT.get(recipe.outputItemId) ?? [];
  outList.push(recipe);
  FURNACE_BY_OUTPUT.set(recipe.outputItemId, outList);
}

export function formatDurationShort(msOrSec: number, unit: 'ms' | 'sec' = 'sec'): string {
  const totalSec = Math.max(1, Math.round(unit === 'ms' ? msOrSec / 1000 : msOrSec));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (mins < 60) return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMin = mins % 60;
  return remMin > 0 ? `${hrs}h ${remMin}m` : `${hrs}h`;
}

export function getRarityRank(rarity?: ItemRarity): number {
  if (!rarity) return 1;
  return RARITY_THEME_MAP[rarity]?.rank ?? 1;
}

export function getRarityTheme(rarity?: ItemRarity): RarityThemeSpec {
  if (!rarity) return RARITY_THEME_MAP.common;
  return RARITY_THEME_MAP[rarity] ?? RARITY_THEME_MAP.common;
}

function resolveGridTag(def: ItemDefinition, wardrobeSocket: WardrobeCategoryKey | null): GridTagSpec | null {
  if (isFishItem(def.id)) return null; // Fish already show size+weight strip
  if (isBaitItem(def.id)) {
    return {
      code: 'BAIT',
      label: 'Fishing Bait',
      badgeClass: 'bg-[#052e2b]/95 border-[#2dd4bf]/75 text-[#5eead4]',
    };
  }
  if (def.category === 'background') {
    return {
      code: 'BG',
      label: 'Background Wall',
      badgeClass: 'bg-[#0c2638]/95 border-[#38bdf8]/70 text-[#7dd3fc]',
    };
  }
  if (def.category === 'seed' || isCropSeed(def.id)) {
    return {
      code: 'SEED',
      label: 'Plantable Seed',
      badgeClass: 'bg-[#052e1e]/95 border-[#34d399]/75 text-[#6ee7b7]',
    };
  }
  if (def.category === 'lock') {
    return {
      code: 'LOCK',
      label: 'Area / World Lock',
      badgeClass: 'bg-[#362207]/95 border-[#f5b942]/80 text-[#fde68a]',
    };
  }
  if (def.category === 'consumable' && !isShifterOrbItem(def.id)) {
    return {
      code: 'USE',
      label: 'Consumable Item',
      badgeClass: 'bg-[#361e06]/95 border-[#fb923c]/80 text-[#fed7aa]',
    };
  }
  if (isShifterOrbItem(def.id)) {
    return {
      code: 'ORB',
      label: 'Scenery Shifter Orb',
      badgeClass: 'bg-[#21103a]/95 border-[#c084fc]/80 text-[#e9d5ff]',
    };
  }
  if (def.category === 'interactive') {
    return {
      code: 'MACH',
      label: 'Interactive Station',
      badgeClass: 'bg-[#0a2540]/95 border-[#38bdf8]/75 text-[#bae6fd]',
    };
  }
  if (def.collision === 'platform') {
    return {
      code: 'PLAT',
      label: 'One-Way Platform',
      badgeClass: 'bg-[#0f243d]/95 border-[#60a5fa]/70 text-[#bfdbfe]',
    };
  }
  if (def.category === 'fluid') {
    return {
      code: 'LIQ',
      label: 'Fluid Source',
      badgeClass: 'bg-[#07263d]/95 border-[#22d3ee]/75 text-[#a5f3fc]',
    };
  }
  if (wardrobeSocket === 'back' && getBackMobilityTrait(def.id)) {
    return {
      code: 'MOB',
      label: 'Mobility Gear',
      badgeClass: 'bg-[#21103a]/95 border-[#a855f7]/80 text-[#e9d5ff]',
    };
  }
  return null;
}

export function resolveInventoryItemMeta(
  slot: InventorySlot,
  gameConfig?: GameConfig
): InventoryItemMeta {
  const def = getItemDef(slot.itemId);
  if (!def) {
    return {
      itemId: slot.itemId,
      name: `Item #${slot.itemId}`,
      rarity: 'common',
      rarityTheme: RARITY_THEME_MAP.common,
      roleLabel: 'Unknown Item',
      shortSubtitle: 'Unrecognized catalog entry',
      description: 'No description available.',
      gridTag: null,
      usageBadges: [],
      connectedLoop: null,
      stackFillRatio: null,
      durabilityRatio: null,
      sortValue: 0,
      searchableText: `item ${slot.itemId}`,
    };
  }

  const rarity: ItemRarity = def.rarity ?? 'common';
  const rarityTheme = getRarityTheme(rarity);
  const isFish = isFishItem(def.id);
  const isBait = isBaitItem(def.id);
  const isRod = isFishingRodItem(def.id);
  const wardrobeSocket = normalizeSocket(getWardrobeSlotForItem(def.id));
  const cropSpec = getCropSpec(def.id);
  const farmableSpec = getFarmableSpec(def.id);
  const mobilityTrait = getBackMobilityTrait(def.id);

  let roleLabel = 'Sandbox Item';
  let shortSubtitle = '';
  const usageBadges: UsageBadgeSpec[] = [];
  let connectedLoop: ConnectedLoopSpec | null = null;
  let sortValue = def.gemValue ?? 0;

  if (isFish) {
    const species = getFishSpeciesProfile(def.id, gameConfig?.fishing?.system);
    const weightStr = formatFishWeight(slot.fishWeightGrams ?? species?.minWeightGrams ?? 500);
    const depth = slot.caughtDepth ?? species?.depth ?? def.fishDepth ?? 1;
    const gemVal = getIndividualFishGemValue(
      def.id,
      slot.fishWeightGrams,
      slot.fishGemValue,
      gameConfig?.fishing?.system
    );
    sortValue = gemVal;
    roleLabel = `Caught Fish · Depth ${depth}`;
    shortSubtitle = `${weightStr} · Appraised ${formatHudNumber(gemVal)} Gems`;
    usageBadges.push({ label: `Depth ${depth} Catch`, tone: 'teal' });
    usageBadges.push({ label: `Appraised ${formatHudNumber(gemVal)} Gems`, tone: 'amber' });
    usageBadges.push({ label: 'Sell or Archive Fish', tone: 'emerald' });
    connectedLoop = {
      heading: 'Catch Appraisal',
      steps: [weightStr, `Depth ${depth}`, `${formatHudNumber(gemVal)} Gems`],
    };
  } else if (isBait) {
    const baitProfile = getBaitProfile(def.id, gameConfig?.fishing?.system);
    const depth = baitProfile?.intendedDepth ?? def.baitIntendedDepth ?? 1;
    roleLabel = `Fishing Bait · Depth ${depth}`;
    const bigPct = baitProfile ? Math.round(baitProfile.bigFishMagnet * 100) : 0;
    const exoticPct = baitProfile ? Math.round(baitProfile.exoticFilter * 100) : 0;
    shortSubtitle = `Depth ${depth} Lure · Big +${bigPct}% · Exotic +${exoticPct}%`;
    usageBadges.push({ label: 'Pair with Fishing Rod', tone: 'teal' });
    usageBadges.push({ label: `Target Depth ${depth}`, tone: 'sky' });
    if (bigPct > 0 || exoticPct > 0) {
      usageBadges.push({
        label: `Big +${bigPct}% · Exotic +${exoticPct}%`,
        tone: 'emerald',
      });
    }
    connectedLoop = {
      heading: 'Angler Loadout',
      steps: ['Equip Rod in Hand', `Attach ${def.name}`, `Fish Depth ${depth} Waters`],
    };
  } else if (isRod) {
    const rodProfile = getRodProfile(def.id, gameConfig?.fishing?.system);
    const handlingLv = clampRodHandlingQuality(slot.rodHandlingQuality ?? 1);
    const handlingLabel = ROD_HANDLING_TIER_LABELS[handlingQualityLevelToTier(handlingLv)];
    const maxDepth = rodProfile?.maxDepth ?? 1;
    roleLabel = `Fishing Rod · Max Depth ${maxDepth}`;
    shortSubtitle = `${handlingLabel} (Lv ${handlingLv}/5) · Hand Tool`;
    usageBadges.push({ label: 'Equip in Hand Slot', tone: 'sky' });
    usageBadges.push({ label: `${handlingLabel} Lv ${handlingLv}/5`, tone: 'amber' });
    usageBadges.push({ label: `Reaches Depth ${maxDepth}`, tone: 'teal' });
    if (typeof slot.maxDurability === 'number' && slot.maxDurability > 0) {
      connectedLoop = {
        heading: 'Rod Condition',
        steps: [
          `Durability ${slot.durability ?? slot.maxDurability}/${slot.maxDurability}`,
          `Max Depth ${maxDepth}`,
        ],
      };
    }
  } else if (wardrobeSocket && (def.category === 'wearable' || isWearableHandTool(def.id))) {
    const socketName = SOCKET_DISPLAY_LABELS[wardrobeSocket] ?? wardrobeSocket;
    if (mobilityTrait === 'wings') {
      roleLabel = `Back Gear · Glide Wings`;
      shortSubtitle = 'Equips to Back · Multi-Jump & Glide';
      usageBadges.push({ label: 'Equip in Back Slot', tone: 'violet' });
      usageBadges.push({ label: 'Air Jump & Glide', tone: 'sky' });
    } else if (mobilityTrait === 'propulsion_pack') {
      roleLabel = `Back Gear · Propulsion Pack`;
      shortSubtitle = 'Equips to Back · Thruster Mobility';
      usageBadges.push({ label: 'Equip in Back Slot', tone: 'violet' });
      usageBadges.push({ label: 'Thruster Boost', tone: 'sky' });
    } else if (def.toolKind === 'pickaxe') {
      roleLabel = `Hand Tool · Pickaxe`;
      shortSubtitle = def.toolPower
        ? `Mining Power ${def.toolPower} · Faster Breaking`
        : 'Equips to Hand · Faster Breaking';
      usageBadges.push({ label: 'Equip in Hand Slot', tone: 'sky' });
      if (def.toolPower) {
        usageBadges.push({ label: `Power ${def.toolPower}× Mining`, tone: 'amber' });
      }
      if (typeof slot.maxDurability === 'number' && slot.maxDurability > 0) {
        usageBadges.push({
          label: `${slot.durability ?? slot.maxDurability}/${slot.maxDurability} Dur`,
          tone: 'slate',
        });
      }
    } else if (def.toolKind === 'hoe') {
      roleLabel = `Hand Tool · Farming Hoe`;
      shortSubtitle = 'Tills Soil for Crop Seeds';
      usageBadges.push({ label: 'Equip in Hand Slot', tone: 'emerald' });
      usageBadges.push({ label: 'Plows Soil Tiles', tone: 'teal' });
    } else if (wardrobeSocket === 'aura') {
      roleLabel = `Avatar Aura · Cosmetic FX`;
      shortSubtitle = 'Equips to Aura Socket';
      usageBadges.push({ label: 'Equip in Aura Slot', tone: 'violet' });
      usageBadges.push({ label: 'Animated Character Glow', tone: 'amber' });
    } else {
      roleLabel = `Wearable · ${socketName} Slot`;
      shortSubtitle = `Equips on Avatar (${socketName})`;
      usageBadges.push({ label: `Equip in ${socketName} Slot`, tone: 'violet' });
    }
    if (def.repairMaterialId) {
      const repairDef = getItemDef(def.repairMaterialId);
      if (repairDef) {
        connectedLoop = {
          heading: 'Maintenance',
          steps: [`Repair with ${def.repairQty ?? 1}× ${repairDef.name}`],
        };
      }
    }
  } else if (isCropSeed(def.id) && cropSpec) {
    const growStr = formatDurationShort(cropSpec.growthTimeSec, 'sec');
    const mediumLabel = def.seedMedium === 'pot' ? 'Seed Pot' : 'Plowed Soil';
    roleLabel = `Crop Seed · Tier ${cropSpec.tier}`;
    shortSubtitle = `Plant in ${mediumLabel} · ${growStr} · ${cropSpec.sellAlterbits} DB`;
    sortValue = Math.max(sortValue, cropSpec.sellAlterbits);
    usageBadges.push({ label: `Plant in ${mediumLabel}`, tone: 'emerald' });
    usageBadges.push({ label: `Grows in ${growStr}`, tone: 'sky' });
    usageBadges.push({
      label: `Yield ${cropSpec.minYield}–${cropSpec.maxYield}×`,
      tone: 'teal',
    });
    connectedLoop = {
      heading: 'Farming Loop',
      steps: [
        `${def.name} (${growStr})`,
        cropSpec.name,
        `Sell ${formatHudNumber(cropSpec.sellAlterbits)} DigiBits`,
      ],
    };
  } else if ((isCropItem(def.id) || isCropBlock(def.id)) && cropSpec) {
    roleLabel = `Harvested Crop · Tier ${cropSpec.tier}`;
    shortSubtitle = `Sell to Fresh Greens for ${formatHudNumber(cropSpec.sellAlterbits)} DigiBits`;
    sortValue = Math.max(sortValue, cropSpec.sellAlterbits);
    usageBadges.push({ label: 'Sell at Fresh Greens', tone: 'emerald' });
    usageBadges.push({
      label: `${formatHudNumber(cropSpec.sellAlterbits)} DigiBits Each`,
      tone: 'amber',
    });
    connectedLoop = {
      heading: 'Market Value',
      steps: [
        `${formatHudNumber(slot.qty)}× in Bag`,
        `Fresh Greens NPC`,
        `${formatHudNumber(cropSpec.sellAlterbits * slot.qty)} DigiBits Total`,
      ],
    };
  } else if (def.category === 'seed') {
    const producesDef = def.producesTileId ? getItemDef(def.producesTileId) : undefined;
    const growMs = def.growthTimeMs ?? 30_000;
    const growStr = formatDurationShort(growMs, 'ms');
    const mediumLabel = def.seedMedium === 'pot' ? 'Seed Pot' : 'World Ground';
    roleLabel = `Block Seed · ${mediumLabel}`;
    shortSubtitle = producesDef
      ? `Grows ${producesDef.name} in ${growStr}`
      : `Plantable Seed · ${growStr}`;
    usageBadges.push({ label: `Plant on ${mediumLabel}`, tone: 'emerald' });
    usageBadges.push({ label: `Grows in ${growStr}`, tone: 'sky' });
    if (producesDef) {
      connectedLoop = {
        heading: 'Growth Chain',
        steps: [def.name, growStr, producesDef.name],
      };
    }
  } else if (isShifterOrbItem(def.id)) {
    const themeKey = getSceneryThemeForOrb(def.id);
    const themeSpec = themeKey ? getSceneryThemeSpec(themeKey) : undefined;
    roleLabel = 'Scenery Shifter Orb';
    shortSubtitle = themeSpec
      ? `Applies "${themeSpec.name}" Backdrop`
      : 'Use at Scenic Modulator to change world sky';
    usageBadges.push({ label: 'Use at Scenic Modulator', tone: 'violet' });
    if (themeSpec) {
      usageBadges.push({ label: `${themeSpec.shortLabel} Sky`, tone: 'sky' });
    }
    connectedLoop = {
      heading: 'World Scenery',
      steps: ['Place Scenic Modulator', `Insert ${def.name}`, themeSpec?.name ?? 'Custom Backdrop'],
    };
  } else if (def.category === 'consumable') {
    if (def.buffEffect) {
      const durStr = formatDurationShort(def.buffEffect.durationMs, 'ms');
      roleLabel = 'Consumable Buff';
      shortSubtitle = `${def.buffEffect.label} (+${def.buffEffect.bonusPct}% for ${durStr})`;
      usageBadges.push({ label: 'Tap Use to Activate', tone: 'amber' });
      usageBadges.push({ label: `+${def.buffEffect.bonusPct}% ${def.buffEffect.label}`, tone: 'emerald' });
      usageBadges.push({ label: `Lasts ${durStr}`, tone: 'sky' });
    } else if (def.id === ITEM_IDS.STARTER_LOOTBOX || def.key.includes('lootbox') || def.key.includes('pack')) {
      roleLabel = 'Reward Container';
      shortSubtitle = 'Tap Use to open and claim rewards';
      usageBadges.push({ label: 'Tap Use to Open', tone: 'amber' });
    } else {
      roleLabel = 'Consumable Item';
      shortSubtitle = 'Tap Use from Backpack to activate';
      usageBadges.push({ label: 'Tap Use to Activate', tone: 'amber' });
    }
  } else if (def.category === 'lock') {
    const radiusLabel = def.lockRadius ? `Radius ${def.lockRadius}` : 'World Protection';
    roleLabel = `Protection Lock · ${radiusLabel}`;
    shortSubtitle = 'Place in world to claim & protect tiles';
    usageBadges.push({ label: 'Place to Claim Area', tone: 'amber' });
    usageBadges.push({ label: radiusLabel, tone: 'sky' });
  } else if (def.category === 'interactive') {
    roleLabel = 'Interactive Station';
    shortSubtitle = 'Place in world & tap/wrench to operate';
    usageBadges.push({ label: 'Place in World', tone: 'sky' });
    usageBadges.push({ label: 'Interactive Machine', tone: 'teal' });
  } else if (def.category === 'background') {
    roleLabel = 'Background Wall';
    shortSubtitle = `Decorative Wall · ${def.hardness} Break Hits`;
    usageBadges.push({ label: 'Place Behind Blocks', tone: 'teal' });
    usageBadges.push({ label: `${def.hardness} Break Hits`, tone: 'slate' });
  } else if (def.category === 'fluid') {
    roleLabel = def.fluidKind === 'acid' ? 'Hazard Fluid Source' : 'Water Fluid Source';
    shortSubtitle = 'Place in world to pour flowing liquid';
    usageBadges.push({ label: 'Place to Pour Liquid', tone: 'sky' });
    if (def.fluidKind === 'acid') {
      usageBadges.push({ label: 'Hazard Liquid', tone: 'amber' });
    }
  } else if (def.category === 'material' || def.category === 'misc') {
    const crusherOut = CRUSHER_BY_INPUT.get(def.id);
    const furnaceUses = FURNACE_BY_INPUT.get(def.id);
    const crusherFrom = CRUSHER_BY_OUTPUT.get(def.id);
    const furnaceFrom = FURNACE_BY_OUTPUT.get(def.id);

    if (def.id === ITEM_IDS.COAL_FUEL) {
      roleLabel = 'Refining Fuel';
      shortSubtitle = 'Powers Stone Furnace smelting recipes';
      usageBadges.push({ label: 'Fuel for Stone Furnace', tone: 'amber' });
      connectedLoop = {
        heading: 'Refining Role',
        steps: ['Raw Coal Ore', 'Ore Crusher (×2)', 'Powers Stone Furnace'],
      };
    } else if (crusherOut && crusherOut.length > 0) {
      const target = getItemDef(crusherOut[0].outputItemId);
      const nextFurnace = target ? FURNACE_BY_INPUT.get(target.id) : undefined;
      const finalIngot = nextFurnace?.[0] ? getItemDef(nextFurnace[0].outputItemId) : undefined;
      roleLabel = 'Raw Ore Material';
      shortSubtitle = target ? `Crushes into ${target.name}` : 'Process in Ore Crusher';
      usageBadges.push({ label: 'Feed into Ore Crusher', tone: 'amber' });
      if (target) {
        usageBadges.push({ label: `Yields ${target.name}`, tone: 'sky' });
      }
      connectedLoop = {
        heading: 'Refining Pipeline',
        steps: [
          def.name,
          'Ore Crusher',
          target?.name ?? 'Fragment',
          ...(finalIngot ? [`Furnace → ${finalIngot.name}`] : []),
        ],
      };
    } else if (furnaceUses && furnaceUses.length > 0) {
      const firstOut = getItemDef(furnaceUses[0].outputItemId);
      const extraCount = furnaceUses.length - 1;
      roleLabel = 'Refining Material';
      shortSubtitle = firstOut
        ? `Smelts into ${firstOut.name}${extraCount > 0 ? ` (+${extraCount})` : ''}`
        : 'Used in Stone Furnace';
      usageBadges.push({ label: 'Smelt in Stone Furnace', tone: 'amber' });
      const firstRecipe = furnaceUses[0];
      const reqQty = firstRecipe.inputs.find((i) => i.itemId === def.id)?.qty ?? 1;
      usageBadges.push({ label: `Needs ${reqQty}× per Ingot`, tone: 'sky' });
      const sourceOre = crusherFrom?.[0] ? getItemDef(crusherFrom[0].inputItemId) : undefined;
      connectedLoop = {
        heading: 'Smelting Pipeline',
        steps: [
          ...(sourceOre ? [sourceOre.name] : []),
          `${reqQty}× ${def.name}`,
          `Stone Furnace → ${firstOut?.name ?? firstRecipe.name}`,
        ],
      };
    } else if (furnaceFrom && furnaceFrom.length > 0) {
      roleLabel = 'Refined Ingot';
      shortSubtitle = 'High-grade metal for crafting & trade';
      usageBadges.push({ label: 'Refined Metal Bar', tone: 'amber' });
      usageBadges.push({ label: 'Crafting & Trade', tone: 'emerald' });
    } else if (def.key.includes('rift_key')) {
      roleLabel = 'Rift Access Key';
      shortSubtitle = 'Unlocks a Rift Expedition at the Rift Terminal';
      usageBadges.push({ label: 'Use at Rift Terminal', tone: 'violet' });
    } else if (def.key.includes('token')) {
      roleLabel = 'Progression Token';
      shortSubtitle = 'Upgrades world stations & core systems';
      usageBadges.push({ label: 'Station Upgrade Token', tone: 'amber' });
    } else {
      roleLabel = 'Crafting Material';
      shortSubtitle = def.gemValue > 0 ? `Tradeable · ${def.gemValue} Gem Value` : 'Crafting & utility resource';
      usageBadges.push({ label: 'Crafting Resource', tone: 'slate' });
    }
  } else {
    // Foreground blocks, farmables, platforms, fuel cell farmablocks
    const isFuelBlock = isFuelCellFarmablock(def.id) || typeof def.fuelCellVolume === 'number';
    if (isFuelBlock) {
      const vol = def.fuelCellVolume ?? def.farmableTier ?? 1;
      roleLabel = `Fuel Cell Block · Tier ${vol}`;
      shortSubtitle = `Powers Matteragen Engines · ${def.hardness} Hits`;
      usageBadges.push({ label: 'Matteragen Fuel / Farm', tone: 'teal' });
      usageBadges.push({ label: `${def.hardness} Break Hits`, tone: 'slate' });
    } else if (def.collision === 'platform') {
      roleLabel = 'One-Way Platform';
      shortSubtitle = `Jump Through From Below · ${def.hardness} Hits`;
      usageBadges.push({ label: 'Place in World', tone: 'sky' });
      usageBadges.push({ label: 'Drop-Through Platform', tone: 'teal' });
    } else if (def.surfaceEffect === 'ice') {
      roleLabel = 'Solid Block · Slippery Ice';
      shortSubtitle = `Low-Friction Slide Surface · ${def.hardness} Hits`;
      usageBadges.push({ label: 'Place in World', tone: 'sky' });
      usageBadges.push({ label: 'Slippery Ice Surface', tone: 'teal' });
    } else if (def.surfaceEffect === 'bounce') {
      roleLabel = 'Solid Block · Bounce Pad';
      shortSubtitle = `Launches Players Upward · ${def.hardness} Hits`;
      usageBadges.push({ label: 'Place in World', tone: 'sky' });
      usageBadges.push({ label: 'High-Jump Bounce', tone: 'emerald' });
    } else if (def.surfaceEffect === 'hazard') {
      roleLabel = 'Hazard Block · Spikes';
      shortSubtitle = `Resets Players on Touch · ${def.hardness} Hits`;
      usageBadges.push({ label: 'Parkour Hazard', tone: 'amber' });
      usageBadges.push({ label: `${def.hardness} Break Hits`, tone: 'slate' });
    } else if (def.farmableTier || farmableSpec) {
      const tier = def.farmableTier ?? farmableSpec?.tier ?? 1;
      roleLabel = `Farmable Block · Tier ${tier}`;
      shortSubtitle = `Place & Break for Gems/Drops · ${def.hardness} Hits`;
      usageBadges.push({ label: `Tier ${tier} Farmable`, tone: 'emerald' });
      usageBadges.push({ label: `${def.hardness} Break Hits`, tone: 'slate' });
    } else {
      roleLabel = def.collision === 'solid' ? 'Solid Block' : 'Decorative Tile';
      shortSubtitle = `${def.collision === 'solid' ? 'Blocks Movement' : 'Pass-Through'} · ${def.hardness} Hits`;
      usageBadges.push({ label: 'Place in World', tone: 'sky' });
      usageBadges.push({ label: `${def.hardness} Break Hits`, tone: 'slate' });
    }

    if (def.seedId) {
      const seedDef = getItemDef(def.seedId);
      const seedDrop = def.drops?.find((d) => d.itemId === def.seedId);
      if (seedDef) {
        const pct = seedDrop ? ` (${Math.round(seedDrop.chance * 100)}%)` : '';
        usageBadges.push({ label: `Drops Seed${pct}`, tone: 'emerald' });
      }
    }
  }

  const stackLimit = def.stackLimit ?? 1;
  const stackFillRatio =
    !isFish && stackLimit > 1 && slot.qty > 1
      ? Math.max(0, Math.min(1, slot.qty / stackLimit))
      : null;

  const durabilityRatio =
    typeof slot.maxDurability === 'number' && slot.maxDurability > 0
      ? Math.max(0, Math.min(1, (slot.durability ?? slot.maxDurability) / slot.maxDurability))
      : null;

  const gridTag = resolveGridTag(def, wardrobeSocket);
  const description = def.description?.trim() || shortSubtitle || roleLabel;
  const searchableText = [
    def.name,
    def.key,
    roleLabel,
    shortSubtitle,
    description,
    rarity,
    gridTag?.code ?? '',
    gridTag?.label ?? '',
    ...usageBadges.map((b) => b.label),
  ]
    .join(' ')
    .toLowerCase();

  return {
    itemId: def.id,
    name: def.name,
    rarity,
    rarityTheme,
    roleLabel,
    shortSubtitle: shortSubtitle || roleLabel,
    description,
    gridTag,
    usageBadges: usageBadges.slice(0, 3),
    connectedLoop,
    stackFillRatio,
    durabilityRatio,
    sortValue,
    searchableText,
  };
}

// ============================================================================
// Client-side UI Preference & Pin Storage Helpers (safe in SSR / test envs)
// ============================================================================

export type InventoryViewMode = 'grid' | 'list';
export type BackpackSortMode = 'smart' | 'qty' | 'rarity' | 'value' | 'name' | 'weight' | 'raw';
export type WardrobeSortMode = 'equipped' | 'rarity' | 'socket' | 'name' | 'handling';

export interface InventoryUiPrefs {
  viewMode: InventoryViewMode;
  backpackSort: BackpackSortMode;
  wardrobeSort: WardrobeSortMode;
}

const PREFS_STORAGE_KEY = 'alteria.inv.prefs.v1';
const PINS_STORAGE_KEY = 'alteria.inv.pins.v1';
export const MAX_PINNED_INVENTORY_ITEMS = 24;

const DEFAULT_INVENTORY_UI_PREFS: InventoryUiPrefs = {
  viewMode: 'grid',
  backpackSort: 'smart',
  wardrobeSort: 'equipped',
};

const VALID_VIEW_MODES: ReadonlySet<string> = new Set(['grid', 'list']);
const VALID_BACKPACK_SORTS: ReadonlySet<string> = new Set([
  'smart',
  'qty',
  'rarity',
  'value',
  'name',
  'weight',
  'raw',
]);
const VALID_WARDROBE_SORTS: ReadonlySet<string> = new Set([
  'equipped',
  'rarity',
  'socket',
  'name',
  'handling',
]);

export function loadInventoryUiPrefs(): InventoryUiPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_INVENTORY_UI_PREFS };
    }
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INVENTORY_UI_PREFS };
    const parsed = JSON.parse(raw) as Partial<InventoryUiPrefs>;
    return {
      viewMode:
        typeof parsed.viewMode === 'string' && VALID_VIEW_MODES.has(parsed.viewMode)
          ? (parsed.viewMode as InventoryViewMode)
          : DEFAULT_INVENTORY_UI_PREFS.viewMode,
      backpackSort:
        typeof parsed.backpackSort === 'string' && VALID_BACKPACK_SORTS.has(parsed.backpackSort)
          ? (parsed.backpackSort as BackpackSortMode)
          : DEFAULT_INVENTORY_UI_PREFS.backpackSort,
      wardrobeSort:
        typeof parsed.wardrobeSort === 'string' && VALID_WARDROBE_SORTS.has(parsed.wardrobeSort)
          ? (parsed.wardrobeSort as WardrobeSortMode)
          : DEFAULT_INVENTORY_UI_PREFS.wardrobeSort,
    };
  } catch {
    return { ...DEFAULT_INVENTORY_UI_PREFS };
  }
}

export function saveInventoryUiPrefs(prefs: InventoryUiPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadPinnedItemIds(): number[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(PINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique: number[] = [];
    for (const val of parsed) {
      const id = Number(val);
      if (Number.isInteger(id) && id > 0 && !unique.includes(id)) {
        unique.push(id);
        if (unique.length >= MAX_PINNED_INVENTORY_ITEMS) break;
      }
    }
    return unique;
  } catch {
    return [];
  }
}

export function togglePinnedItemId(currentPins: readonly number[], itemId: number): number[] {
  if (!Number.isInteger(itemId) || itemId <= 0) return [...currentPins];
  if (currentPins.includes(itemId)) {
    return currentPins.filter((id) => id !== itemId);
  }
  const next = [itemId, ...currentPins];
  return next.slice(0, MAX_PINNED_INVENTORY_ITEMS);
}

export function savePinnedItemIds(pins: readonly number[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      PINS_STORAGE_KEY,
      JSON.stringify(pins.slice(0, MAX_PINNED_INVENTORY_ITEMS))
    );
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

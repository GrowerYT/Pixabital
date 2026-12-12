import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Coins, Flame, Hammer, Lock, Package, Power, Sparkles } from 'lucide-react';
import { FURNACE_RECIPES, getItemDef, ITEM_IDS, ORE_CRUSHER_RECIPES } from '../game/catalog.ts';
import type { InventorySlot } from '../game/network.ts';
import { getItemIconUrl } from '../game/pixelArt.ts';
import { formatHudNumber } from '../game/format.ts';
import {
  VAULTBOX_SLOT_COUNT,
  type AtmMachineRecord,
  type BfgCollectorRecord,
  type FurnaceRecord,
  type OreCrusherRecord,
  type VaultboxRecord,
} from '../game/worldGen.ts';
import {
  formatFishWeight,
  getFishSizeBadgeSpec,
  getFishVisualScale,
  getIndividualFishGemValue,
  isFishItem,
} from '../game/fishing.ts';
import { RedGemIcon } from './RedGemIcon.tsx';
import {
  ATM_POWER_MILLI_UNITS,
  formatPowerUnits,
  getProviderStatus,
  type HomeworldPowerSummary,
} from '../game/homeworld.ts';

function formatMachineClock(totalMs: number): string {
  const secs = Math.max(0, Math.ceil(totalMs / 1000));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

interface FurnacePanelProps {
  furnace: FurnaceRecord;
  inventory: InventorySlot[];
  onCraft: (recipeId: string) => void;
  onCollect: () => void;
}

export const FurnacePanel: React.FC<FurnacePanelProps> = ({
  furnace,
  inventory,
  onCraft,
  onCollect,
}) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!furnace.recipeId || !furnace.finishesAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [furnace.recipeId, furnace.finishesAt]);

  const getQty = (itemId: number) =>
    inventory.filter((s) => s.itemId === itemId).reduce((sum, s) => sum + s.qty, 0);
  const coalQty = getQty(ITEM_IDS.COAL_FUEL);

  const activeRecipe = furnace.recipeId
    ? FURNACE_RECIPES.find((r) => r.id === furnace.recipeId)
    : null;
  const remainingMs = furnace.finishesAt ? Math.max(0, furnace.finishesAt - now) : 0;
  const totalMs =
    furnace.startedAt && furnace.finishesAt
      ? Math.max(1, furnace.finishesAt - furnace.startedAt)
      : 1;
  const pct = furnace.recipeId ? Math.min(100, Math.round((1 - remainingMs / totalMs) * 100)) : 0;
  const smeltingRecipes = FURNACE_RECIPES.filter((r) => r.category === 'smelting');
  const isSmelting = Boolean(furnace.recipeId && !furnace.readyOutputItemId);
  const isReady = furnace.readyOutputItemId > 0;

  return (
    <div
      data-testid="furnace-panel"
      className="border-t border-[#2c537e]/60 pt-2.5 flex flex-col gap-2.5"
    >
      {/* Foundry Header with Scaled Stone Furnace Texture & Coal Fuel Stock */}
      <div className="rounded-[9px] bg-[#06101f] border border-[#2a4a70] p-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-12 h-12 rounded-[8px] border flex items-center justify-center shrink-0 ${
              isReady
                ? 'bg-[#072617] border-[#34d399]/65'
                : isSmelting
                  ? 'bg-[#281207] border-[#f97316]/70'
                  : 'bg-[#040a15] border-[#254468]'
            }`}
          >
            <img
              src={getItemIconUrl(ITEM_IDS.STONE_FURNACE)}
              alt="Stone Furnace"
              className="w-10 h-10 pixelated object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-pixel text-[11px] text-[#fdba74] truncate">
              <Flame className="w-3.5 h-3.5 text-[#fb923c] shrink-0" />
              <span>Stone Furnace</span>
            </div>
            <div className="text-[10px] text-[#96b7d8] truncate">
              Refined Ingot Foundry · Fragments + Coal
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 bg-[#040a15] border border-[#254468] rounded-[7px] px-2 py-1">
          <img
            src={getItemIconUrl(ITEM_IDS.COAL_FUEL)}
            alt="Coal Fuel"
            className="w-5 h-5 pixelated object-contain shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="text-right">
            <div className="text-[9px] uppercase tracking-wider text-[#96b7d8] leading-none">
              Coal
            </div>
            <div className="text-xs font-mono-num font-bold text-[#fde68a] leading-tight">
              {formatHudNumber(coalQty)}
            </div>
          </div>
        </div>
      </div>

      {/* Active Smelt Progress or Collect Banner */}
      {(isReady || furnace.recipeId) && (
        <div
          data-testid="furnace-active-chamber"
          className={`rounded-[9px] border p-2.5 flex items-center justify-between gap-2.5 ${
            isReady
              ? 'bg-[#052617]/90 border-[#34d399]/70'
              : 'bg-[#1f1007]/85 border-[#f97316]/60'
          }`}
        >
          {isReady ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-[7px] bg-[#04140d] border border-[#34d399]/50 flex items-center justify-center shrink-0">
                  <img
                    src={getItemIconUrl(furnace.readyOutputItemId)}
                    alt="Ready Ingot"
                    className="w-8 h-8 pixelated object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-[#6ee7b7] font-bold">
                    Smelt Complete
                  </div>
                  <div className="text-xs font-bold text-[#ecf6ff] truncate">
                    {furnace.readyOutputQty}×{' '}
                    {getItemDef(furnace.readyOutputItemId)?.name ?? 'Refined Ingot'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="furnace-collect-btn"
                onClick={onCollect}
                className="pixel-btn pixel-btn-emerald !py-1.5 !px-3.5 !text-xs shrink-0 whitespace-nowrap"
              >
                Collect
              </button>
            </>
          ) : (
            <div className="flex-1 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {activeRecipe?.inputs[0] && (
                    <img
                      src={getItemIconUrl(activeRecipe.inputs[0].itemId)}
                      alt=""
                      className="w-5 h-5 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <ArrowRight className="w-3 h-3 text-[#fb923c] shrink-0" />
                  {activeRecipe && (
                    <img
                      src={getItemIconUrl(activeRecipe.outputItemId)}
                      alt=""
                      className="w-5 h-5 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="font-bold text-[#fde68a] truncate">
                    Smelting {activeRecipe?.name ?? 'Ingot'}
                  </span>
                </div>
                <span className="font-mono-num text-[#fdba74] font-bold shrink-0">
                  {formatMachineClock(remainingMs)}
                </span>
              </div>
              <div className="h-2 rounded-[5px] bg-[#060d1b] overflow-hidden border border-[#472512]">
                <div
                  className="h-full rounded-[3px] bg-gradient-to-r from-[#ea580c] to-[#fbbf24] transition-[width] duration-200"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Canonical Refined Ingot Recipes (7 Tiers: Copper -> Divinium) */}
      <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-0.5">
        {smeltingRecipes.map((recipe) => {
          const fragInput = recipe.inputs[0];
          const fragQty = fragInput ? getQty(fragInput.itemId) : 0;
          const fragNeed = fragInput?.qty ?? 0;
          const hasFrag = fragQty >= fragNeed;
          const hasCoal = coalQty >= recipe.fuelQty;
          const busy = Boolean(furnace.recipeId || furnace.readyOutputItemId > 0);
          const canCraft = !busy && hasCoal && hasFrag;
          return (
            <div
              key={recipe.id}
              data-testid={`furnace-recipe-${recipe.id}`}
              className="rounded-[8px] bg-[#061121] border border-[#1f3d61] hover:border-[#366294] flex items-center justify-between gap-2.5 p-2 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-[7px] bg-[#040a14] border border-[#24466c] flex items-center justify-center shrink-0">
                  <img
                    src={getItemIconUrl(recipe.outputItemId)}
                    alt={recipe.name}
                    className="w-7 h-7 pixelated object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#ecf6ff] truncate">
                      {recipe.name}
                    </span>
                    <span className="text-[10px] font-mono-num text-[#96b7d8] shrink-0">
                      {formatMachineClock(recipe.durationMs)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] font-mono-num">
                    {fragInput && (
                      <span
                        className={`inline-flex items-center gap-1 ${
                          hasFrag ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'
                        }`}
                        title={getItemDef(fragInput.itemId)?.name ?? 'Fragments'}
                      >
                        <img
                          src={getItemIconUrl(fragInput.itemId)}
                          alt=""
                          className="w-3.5 h-3.5 pixelated shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <span>
                          {formatHudNumber(fragQty)}/{fragNeed}
                        </span>
                      </span>
                    )}
                    <span className="text-[#47688c]">·</span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        hasCoal ? 'text-[#fde68a]' : 'text-[#fca5a5]'
                      }`}
                      title="Coal Fuel Required"
                    >
                      <img
                        src={getItemIconUrl(ITEM_IDS.COAL_FUEL)}
                        alt=""
                        className="w-3.5 h-3.5 pixelated shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <span>
                        {formatHudNumber(coalQty)}/{recipe.fuelQty}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid={`furnace-smelt-${recipe.id}`}
                disabled={!canCraft}
                onClick={() => onCraft(recipe.id)}
                className="px-3 py-1.5 rounded-[7px] bg-[#ea580c] hover:bg-[#f97316] border border-[#fb923c]/70 disabled:bg-[#0d1c32] disabled:border-[#243f61] disabled:text-[#6684a6] text-white font-bold text-[11px] shrink-0 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              >
                Smelt
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface OreCrusherPanelProps {
  oreCrusher: OreCrusherRecord;
  inventory: InventorySlot[];
  onCrush: (recipeId: string, batchQty: 1 | 5 | 10) => void;
  onCollect: () => void;
}

export const OreCrusherPanel: React.FC<OreCrusherPanelProps> = ({
  oreCrusher,
  inventory,
  onCrush,
  onCollect,
}) => {
  const [batchQty, setBatchQty] = useState<1 | 5 | 10>(1);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!oreCrusher.recipeId || !oreCrusher.finishesAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [oreCrusher.recipeId, oreCrusher.finishesAt]);

  const getQty = (itemId: number) =>
    inventory.filter((s) => s.itemId === itemId).reduce((sum, s) => sum + s.qty, 0);

  const activeRecipe = oreCrusher.recipeId
    ? ORE_CRUSHER_RECIPES.find((r) => r.id === oreCrusher.recipeId)
    : null;
  const remainingMs = oreCrusher.finishesAt ? Math.max(0, oreCrusher.finishesAt - now) : 0;
  const totalMs =
    oreCrusher.startedAt && oreCrusher.finishesAt
      ? Math.max(1, oreCrusher.finishesAt - oreCrusher.startedAt)
      : 1;
  const pct = oreCrusher.recipeId
    ? Math.min(100, Math.round((1 - remainingMs / totalMs) * 100))
    : 0;
  const isReady = oreCrusher.readyOutputItemId > 0;
  const isCrushing = Boolean(oreCrusher.recipeId && !isReady);
  const busy = isReady || isCrushing;

  return (
    <div
      data-testid="ore-crusher-panel"
      className="border-t border-[#2c537e]/60 pt-2.5 flex flex-col gap-2.5"
    >
      {/* Extractor Header with Scaled Ore Crusher Sprite & Batch Selector */}
      <div className="rounded-[9px] bg-[#06101f] border border-[#2a4a70] p-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-12 h-12 rounded-[8px] border flex items-center justify-center shrink-0 ${
              isReady
                ? 'bg-[#072617] border-[#34d399]/65'
                : isCrushing
                  ? 'bg-[#08253d] border-[#38bdf8]/70'
                  : 'bg-[#040a15] border-[#254468]'
            }`}
          >
            <img
              src={getItemIconUrl(ITEM_IDS.ORE_CRUSHER)}
              alt="Ore Crusher"
              className="w-10 h-10 pixelated object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="font-pixel text-[11px] text-[#7dd3fc] truncate">
              Ore Crusher
            </div>
            <div className="text-[10px] text-[#96b7d8] truncate">
              Extract Ore Fragments &amp; Coal Fuel
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-1 bg-[#040a15] border border-[#254468] rounded-[7px] p-1 shrink-0"
          role="group"
          aria-label="Crush Batch Size"
        >
          {([1, 5, 10] as const).map((qty) => (
            <button
              key={qty}
              type="button"
              data-testid={`crusher-batch-${qty}`}
              onClick={() => setBatchQty(qty)}
              className={`px-2 py-1 rounded-[5px] text-[10px] font-mono-num font-bold cursor-pointer whitespace-nowrap transition-colors ${
                batchQty === qty
                  ? 'bg-[#0284c7] text-white'
                  : 'text-[#96b7d8] hover:text-[#ecf6ff]'
              }`}
            >
              {qty}×
            </button>
          ))}
        </div>
      </div>

      {/* Active Extraction Progress or Ready Collect */}
      {(isReady || oreCrusher.recipeId) && (
        <div
          data-testid="crusher-active-chamber"
          className={`rounded-[9px] border p-2.5 flex items-center justify-between gap-2.5 ${
            isReady
              ? 'bg-[#052617]/90 border-[#34d399]/70'
              : 'bg-[#071f36]/85 border-[#38bdf8]/60'
          }`}
        >
          {isReady ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-[7px] bg-[#04140d] border border-[#34d399]/50 flex items-center justify-center shrink-0">
                  <img
                    src={getItemIconUrl(oreCrusher.readyOutputItemId)}
                    alt="Extracted Output"
                    className="w-8 h-8 pixelated object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-[#6ee7b7] font-bold">
                    Extraction Ready
                  </div>
                  <div className="text-xs font-bold text-[#ecf6ff] truncate">
                    {oreCrusher.readyOutputQty}×{' '}
                    {getItemDef(oreCrusher.readyOutputItemId)?.name ?? 'Fragment'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="crusher-collect-btn"
                onClick={onCollect}
                className="pixel-btn pixel-btn-emerald !py-1.5 !px-3.5 !text-xs shrink-0 whitespace-nowrap"
              >
                Collect
              </button>
            </>
          ) : (
            <div className="flex-1 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {activeRecipe && (
                    <img
                      src={getItemIconUrl(activeRecipe.inputItemId)}
                      alt=""
                      className="w-5 h-5 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <ArrowRight className="w-3 h-3 text-[#38bdf8] shrink-0" />
                  {activeRecipe && (
                    <img
                      src={getItemIconUrl(activeRecipe.outputItemId)}
                      alt=""
                      className="w-5 h-5 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="font-bold text-[#bae6fd] truncate">
                    Crushing {oreCrusher.batchQty}× {activeRecipe?.name ?? 'Ore'}
                  </span>
                </div>
                <span className="font-mono-num text-[#7dd3fc] font-bold shrink-0">
                  {formatMachineClock(remainingMs)}
                </span>
              </div>
              <div className="h-2 rounded-[5px] bg-[#060d1b] overflow-hidden border border-[#1d3f63]">
                <div
                  className="h-full rounded-[3px] bg-gradient-to-r from-[#0284c7] to-[#38bdf8] transition-[width] duration-200"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* All 8 Raw Ore Extraction Recipes */}
      <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-0.5">
        {ORE_CRUSHER_RECIPES.map((recipe) => {
          const ownedRaw = getQty(recipe.inputItemId);
          const reqRaw = recipe.inputQty * batchQty;
          const outQty = recipe.outputQty * batchQty;
          const hasRaw = ownedRaw >= reqRaw;
          const canCrush = !busy && hasRaw;
          return (
            <div
              key={recipe.id}
              data-testid={`crusher-recipe-${recipe.id}`}
              className="rounded-[8px] bg-[#061121] border border-[#1f3d61] hover:border-[#366294] flex items-center justify-between gap-2.5 p-2 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-[7px] bg-[#040a14] border border-[#24466c] flex items-center justify-center shrink-0">
                  <img
                    src={getItemIconUrl(recipe.outputItemId)}
                    alt={recipe.name}
                    className="w-7 h-7 pixelated object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#ecf6ff] truncate">
                      {outQty}× {getItemDef(recipe.outputItemId)?.name ?? recipe.name}
                    </span>
                    <span className="text-[10px] font-mono-num text-[#96b7d8] shrink-0">
                      {formatMachineClock(recipe.durationMs * batchQty)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-mono-num">
                    <img
                      src={getItemIconUrl(recipe.inputItemId)}
                      alt=""
                      className="w-3.5 h-3.5 pixelated shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <span className={hasRaw ? 'text-[#6ee7b7]' : 'text-[#fca5a5]'}>
                      {formatHudNumber(ownedRaw)}/{reqRaw}
                    </span>
                    <span className="text-[#47688c]">·</span>
                    <span className="text-[#96b7d8] truncate">
                      {getItemDef(recipe.inputItemId)?.name ?? 'Raw Ore'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid={`crusher-crush-${recipe.id}`}
                disabled={!canCrush}
                onClick={() => onCrush(recipe.id, batchQty)}
                className="px-3 py-1.5 rounded-[7px] bg-[#0284c7] hover:bg-[#0ea5e9] border border-[#38bdf8]/70 disabled:bg-[#0d1c32] disabled:border-[#243f61] disabled:text-[#6684a6] text-white font-bold text-[11px] shrink-0 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              >
                Crush
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface BfgPanelProps {
  bfg: BfgCollectorRecord;
  canManage: boolean;
  onToggle: () => void;
  onWithdraw: () => void;
}

export const BfgPanel: React.FC<BfgPanelProps> = ({
  bfg,
  canManage,
  onToggle,
  onWithdraw,
}) => {
  const totalItems = bfg.storedItems.reduce((s, i) => s + i.qty, 0);
  return (
    <div data-testid="bfg-panel" className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-bold text-[#38bdf8]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>BFG Auto-Collector</span>
        </div>
        <span className={`text-[11px] font-mono-num font-bold ${bfg.active ? 'text-[#6ee7b7]' : 'text-[#96b7d8]'}`}>
          {bfg.active ? 'ACTIVE' : 'PAUSED'}
        </span>
      </div>

      <div className="pixel-slot p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#96b7d8]">Buffered Gems</span>
          <strong className="inline-flex items-center gap-1 font-mono-num font-bold text-[#fca5a5]">
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{formatHudNumber(bfg.storedGems)}</span>
          </strong>
        </div>
        {bfg.storedItems.length === 0 ? (
          <div className="text-[11px] text-[#96b7d8]">
            Harvests mature trees (3 tiles) &amp; magnets drops (5 tiles) into buffer.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {bfg.storedItems.map((it, idx) => (
              <div
                key={`${it.itemId}-${idx}`}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-[#071122] border border-[#2c537e] text-[#ecf6ff] text-[10px] font-mono-num"
              >
                <img
                  src={getItemIconUrl(it.itemId)}
                  alt=""
                  className="w-4 h-4 pixelated"
                  referrerPolicy="no-referrer"
                />
                <span>×{formatHudNumber(it.qty)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {canManage && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            className={`pixel-btn !py-1.5 !text-[10px] gap-1 ${
              bfg.active ? 'pixel-btn-emerald' : 'pixel-btn-primary'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{bfg.active ? 'Turn OFF' : 'Turn ON'}</span>
          </button>
          <button
            type="button"
            disabled={bfg.storedGems === 0 && totalItems === 0}
            onClick={onWithdraw}
            className="pixel-btn pixel-btn-gold !py-1.5 !text-[10px] gap-1 disabled:opacity-45"
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>Withdraw ({formatHudNumber(totalItems)})</span>
          </button>
        </div>
      )}
    </div>
  );
};

interface AtmPanelProps {
  atm: AtmMachineRecord;
  nowMs: number;
  canManage?: boolean;
  powerSummary?: HomeworldPowerSummary | null;
  onToggleActive?: (active: boolean) => void;
}

export const AtmPanel: React.FC<AtmPanelProps> = ({
  atm,
  nowMs,
  canManage = false,
  powerSummary = null,
  onToggleActive,
}) => {
  const intervalMs = Math.max(1, atm.intervalMs || 30 * 60 * 1000);
  const status = getProviderStatus(atm);
  const lastMs = atm.cycleStartedAtMs || atm.lastHarvestMs || atm.placedAtMs || nowMs;
  const elapsedMs = status === 'active' ? Math.max(0, nowMs - lastMs) : 0;
  const remSec = status === 'active' ? Math.max(0, Math.ceil((intervalMs - elapsedMs) / 1000)) : Math.ceil(intervalMs / 1000);
  const remMin = Math.floor(remSec / 60);
  const remS = remSec % 60;
  const pct = status === 'ready' ? 100 : status === 'active' ? Math.min(100, Math.round((elapsedMs / intervalMs) * 100)) : 0;
  const hasEnoughPower = !powerSummary || powerSummary.availableMilliUnits >= ATM_POWER_MILLI_UNITS;
  const atmCostLabel = formatPowerUnits(ATM_POWER_MILLI_UNITS);

  return (
    <div data-testid="atm-panel" className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#fde68a]">
          <Coins className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
          <span>ATM Machine</span>
        </div>
        <span
          data-testid="atm-status-badge"
          className={`px-1.5 py-0.5 rounded-[6px] border text-[9px] font-mono-num font-bold uppercase ${
            status === 'idle'
              ? 'bg-[#3b0b12]/80 border-[#f87171]/60 text-[#fca5a5]'
              : status === 'ready'
                ? 'bg-[#052e16]/80 border-[#34d399]/65 text-[#6ee7b7]'
                : 'bg-[#082c4f]/80 border-[#38bdf8]/55 text-[#7dd3fc]'
          }`}
        >
          {status === 'idle' ? 'IDLE' : status === 'ready' ? 'READY' : 'ACTIVE'}
        </span>
      </div>
      <div className="flex items-center justify-between text-[10px] text-[#96b7d8] font-mono-num">
        <span>Draw: {atmCostLabel} U · 5–125 Gems</span>
        {powerSummary && (
          <span className={hasEnoughPower ? 'text-[#7dd3fc] font-bold' : 'text-[#fca5a5] font-bold'}>
            Free: {formatPowerUnits(powerSummary.availableMilliUnits)} U
          </span>
        )}
      </div>
      {status === 'idle' ? (
        <div className="rounded-[8px] bg-[#2a0a10]/85 border border-[#f87171]/60 p-2 text-[11px] font-bold text-[#fca5a5]">
          Standby Mode — Activate to run one mint cycle ({atmCostLabel} U reserved while active).
        </div>
      ) : status === 'ready' ? (
        <div className="rounded-[8px] bg-[#052e16]/80 border border-[#34d399]/70 p-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-pixel text-[10px] text-[#6ee7b7]">
              READY! PUNCH ATM TO COLLECT
            </div>
            <div className="text-[10px] text-[#96b7d8]">
              Power released · Returns to Idle on collect
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#3b2506]/80 border border-[#f5b942]/55 text-xs font-mono-num font-bold text-[#fde68a] shrink-0">
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
            <span>+{formatHudNumber(atm.storedGems)}</span>
          </span>
        </div>
      ) : (
        <div className="hud-subpanel p-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#96b7d8]">Mint Cycle ({Math.round(intervalMs / 60000)}m)</span>
            <span className="font-mono-num font-bold text-[#38bdf8]">
              {remMin}m {String(remS).padStart(2, '0')}s
            </span>
          </div>
          <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
            <div className="h-full rounded-[4px] bg-[#f5b942] transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
      {canManage && onToggleActive && status !== 'ready' && (
        <button
          type="button"
          data-testid="atm-power-toggle"
          disabled={status === 'idle' && !hasEnoughPower}
          onClick={() => onToggleActive(status === 'idle')}
          className={`pixel-btn w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1.5 ${
            status === 'idle' ? 'pixel-btn-emerald' : 'pixel-btn-primary'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>
            {status === 'idle'
              ? hasEnoughPower
                ? `Activate Cycle (-${atmCostLabel} U)`
                : `Insufficient Power (Need ${atmCostLabel} U)`
              : `Deactivate to Idle (+${atmCostLabel} U)`}
          </span>
        </button>
      )}
    </div>
  );
};

interface VaultboxPanelProps {
  vaultbox: VaultboxRecord;
  worldOwnerId?: string | null;
  playerId: string;
  isAdminBypass?: boolean;
  inventory: InventorySlot[];
  onDeposit: (
    itemId: number,
    qty: number,
    slotIndex?: number,
    invIndex?: number,
    rodInstanceId?: string,
    fishInstanceId?: string
  ) => void;
  onWithdraw: (slotIndex: number, qty?: number) => void;
}

export const VaultboxPanel: React.FC<VaultboxPanelProps> = ({
  vaultbox,
  worldOwnerId = null,
  playerId,
  isAdminBypass = false,
  inventory,
  onDeposit,
  onWithdraw,
}) => {
  const effectiveOwnerId = worldOwnerId ?? vaultbox.ownerId;
  const isOwner = effectiveOwnerId === playerId || isAdminBypass;
  const occupiedSlots = useMemo(
    () =>
      (vaultbox.slots ?? []).filter(
        (s): s is NonNullable<typeof s> => Boolean(s && s.qty > 0)
      ),
    [vaultbox.slots]
  );
  const usedCount = occupiedSlots.length;
  const canAddMore = usedCount < VAULTBOX_SLOT_COUNT;

  const depositable = inventory
    .map((slot, invIndex) => ({ slot, invIndex }))
    .filter(
      ({ slot }) =>
        slot.qty > 0 && slot.itemId !== ITEM_IDS.FIST && slot.itemId !== ITEM_IDS.WRENCH
    );

  const [view, setView] = useState<'vault' | 'inventory'>('vault');
  const [selectedWithdrawIdx, setSelectedWithdrawIdx] = useState<number | null>(null);
  const [withdrawCustomQty, setWithdrawCustomQty] = useState<string>('1');
  const [selectedInvKey, setSelectedInvKey] = useState<string | null>(null);
  const [depositCustomQty, setDepositCustomQty] = useState<string>('1');

  const selectedWithdrawSlot =
    selectedWithdrawIdx !== null ? occupiedSlots[selectedWithdrawIdx] ?? null : null;

  const selectedDepositEntry =
    selectedInvKey !== null
      ? depositable.find(
          ({ slot, invIndex }) =>
            (slot.fishInstanceId ?? slot.rodInstanceId ?? `${slot.itemId}-${invIndex}`) ===
            selectedInvKey
        ) ?? null
      : null;

  useEffect(() => {
    if (selectedWithdrawIdx !== null && !occupiedSlots[selectedWithdrawIdx]) {
      setSelectedWithdrawIdx(null);
    }
  }, [occupiedSlots, selectedWithdrawIdx]);

  if (view === 'inventory' && isOwner) {
    return (
      <div
        data-testid="vaultbox-inventory-view"
        className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-pixel text-[10px] text-[#38bdf8]">
            Store Item From Backpack
          </span>
          <button
            type="button"
            data-testid="vaultbox-inventory-back"
            onClick={() => {
              setSelectedInvKey(null);
              setView('vault');
            }}
            className="pixel-btn !py-0.5 !px-2 !text-[10px]"
          >
            Back
          </button>
        </div>

        {depositable.length === 0 ? (
          <div className="pixel-slot p-3 text-center text-[11px] text-[#96b7d8]">
            No items available in Backpack to store.
          </div>
        ) : (
          <div
            data-testid="vaultbox-inventory-grid"
            className="grid grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-0.5"
          >
            {depositable.map(({ slot, invIndex }) => {
              const key = slot.fishInstanceId ?? slot.rodInstanceId ?? `${slot.itemId}-${invIndex}`;
              const def = getItemDef(slot.itemId);
              const hasDur = typeof slot.maxDurability === 'number' && slot.maxDurability > 0;
              const isFish = Boolean(isFishItem(slot.itemId) || slot.fishInstanceId);
              const fishBadge = isFish ? getFishSizeBadgeSpec(slot.fishSizeTier) : null;
              const fishWt = isFish ? formatFishWeight(slot.fishWeightGrams ?? 500) : null;
              const fishVal = isFish
                ? getIndividualFishGemValue(slot.itemId, slot.fishWeightGrams, slot.fishGemValue)
                : null;
              const isSelected = selectedInvKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`vaultbox-inv-item-${slot.itemId}`}
                  title={
                    isFish
                      ? `${def?.name ?? 'Fish'} · ${fishBadge?.code ?? 'M'} ${fishWt} · Value: ${fishVal} Gems (Unstackable)`
                      : `${def?.name ?? `#${slot.itemId}`} ×${formatHudNumber(slot.qty)}`
                  }
                  onClick={() => {
                    if (isSelected) {
                      setSelectedInvKey(null);
                    } else {
                      setSelectedInvKey(key);
                      setDepositCustomQty(String(Math.min(slot.qty, 1)));
                    }
                  }}
                  className={`pixel-slot relative h-12 flex flex-col items-center justify-center p-1 cursor-pointer ${
                    isSelected ? '!border-[#38bdf8] !bg-[#0c3559] ring-2 ring-[#38bdf8]/50' : ''
                  }`}
                >
                  <img
                    src={getItemIconUrl(slot.itemId)}
                    alt={def?.name ?? 'Item'}
                    className="w-6 h-6 pixelated object-contain"
                    style={
                      isFish
                        ? { transform: `scale(${getFishVisualScale(slot.fishSizeTier)})` }
                        : undefined
                    }
                    referrerPolicy="no-referrer"
                  />
                  {isFish && (
                    <span className="absolute top-0.5 left-1 text-[7px] font-mono-num font-bold text-[#7dd3fc] leading-none">
                      D{slot.caughtDepth ?? 1}
                    </span>
                  )}
                  {!hasDur && isFish && fishBadge && fishWt && (
                    <span
                      data-testid={`vaultbox-inv-fish-readout-${slot.fishInstanceId ?? slot.itemId}`}
                      className="absolute bottom-0.5 inset-x-0.5 flex items-center justify-center gap-0.5 px-0.5 rounded-[2px] bg-[#040c18]/85 text-[7px] font-mono-num font-bold leading-none"
                    >
                      <span style={{ color: fishBadge.textColor }}>{fishBadge.code}</span>
                      <span className="text-[#6ee7b7] truncate">{fishWt}</span>
                    </span>
                  )}
                  {!hasDur && !isFish && (
                    <span className="absolute bottom-0.5 right-1 text-[8px] font-mono-num font-bold text-[#ecf6ff] leading-none">
                      {formatHudNumber(slot.qty)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {selectedDepositEntry && (() => {
          const isFish = Boolean(
            isFishItem(selectedDepositEntry.slot.itemId) || selectedDepositEntry.slot.fishInstanceId
          );
          const isSingleInstance = Boolean(
            isFish ||
              selectedDepositEntry.slot.maxDurability ||
              selectedDepositEntry.slot.rodInstanceId
          );
          const fishVal = isFish
            ? getIndividualFishGemValue(
                selectedDepositEntry.slot.itemId,
                selectedDepositEntry.slot.fishWeightGrams,
                selectedDepositEntry.slot.fishGemValue
              )
            : null;
          return (
            <div
              data-testid="vaultbox-deposit-controls"
              className="hud-subpanel p-2 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between text-[10px] gap-2">
                <span className="font-bold text-[#ecf6ff] truncate">
                  {getItemDef(selectedDepositEntry.slot.itemId)?.name ?? 'Item'}
                </span>
                {isFish ? (() => {
                  const badge = getFishSizeBadgeSpec(selectedDepositEntry.slot.fishSizeTier);
                  return (
                    <span className="font-mono-num font-bold text-[#6ee7b7] shrink-0 inline-flex items-center gap-1">
                      <span
                        className={`px-1 rounded-[2px] border text-[8px] font-bold leading-tight ${badge.badgeClass}`}
                      >
                        {badge.code}
                      </span>
                      <span>
                        {formatFishWeight(selectedDepositEntry.slot.fishWeightGrams ?? 500)} · {fishVal} Gems
                      </span>
                    </span>
                  );
                })() : (
                  <span className="font-mono-num font-bold text-[#38bdf8]">
                    Owned: ×{formatHudNumber(selectedDepositEntry.slot.qty)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="vaultbox-deposit-all"
                  onClick={() => {
                    onDeposit(
                      selectedDepositEntry.slot.itemId,
                      isSingleInstance ? 1 : selectedDepositEntry.slot.qty,
                      undefined,
                      selectedDepositEntry.invIndex,
                      selectedDepositEntry.slot.rodInstanceId,
                      selectedDepositEntry.slot.fishInstanceId
                    );
                    setSelectedInvKey(null);
                    setView('vault');
                  }}
                  className="pixel-btn pixel-btn-emerald flex-1 !py-1 !px-2.5 !text-[10px] shrink-0"
                >
                  {isFish ? 'Store Trophy Fish (1 Tile)' : isSingleInstance ? 'Store Gear (1 Tile)' : 'All Stack'}
                </button>
                {!isSingleInstance && (
                  <>
                    <input
                      type="number"
                      data-testid="vaultbox-deposit-qty"
                      min={1}
                      max={selectedDepositEntry.slot.qty}
                      value={depositCustomQty}
                      onChange={(e) => setDepositCustomQty(e.target.value)}
                      aria-label="Custom Amount to Store"
                      className="hud-input w-16 px-1.5 py-1 text-[11px] font-mono-num text-center"
                    />
                    <button
                      type="button"
                      data-testid="vaultbox-deposit-confirm"
                      onClick={() => {
                        const parsed = Math.max(
                          1,
                          Math.min(
                            selectedDepositEntry.slot.qty,
                            Math.floor(Number(depositCustomQty) || 1)
                          )
                        );
                        onDeposit(
                          selectedDepositEntry.slot.itemId,
                          parsed,
                          undefined,
                          selectedDepositEntry.invIndex,
                          selectedDepositEntry.slot.rodInstanceId,
                          selectedDepositEntry.slot.fishInstanceId
                        );
                        setSelectedInvKey(null);
                        setView('vault');
                      }}
                      className="pixel-btn pixel-btn-primary flex-1 !py-1 !px-2 !text-[10px]"
                    >
                      Custom Amount
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  return (
    <div data-testid="vaultbox-panel" className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#fde68a]">
          <Package className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
          <span>Vaultbox</span>
        </div>
        <span className="px-1.5 py-0.5 rounded-[6px] bg-[#0a2744] border border-[#38bdf8]/55 text-[10px] font-mono-num font-bold text-[#7dd3fc]">
          {usedCount}/{VAULTBOX_SLOT_COUNT} Tiles
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px] text-[#96b7d8]">
        <span>
          Owner: <strong className="text-[#ecf6ff]">{vaultbox.ownerName}</strong>
        </span>
        {isOwner ? (
          <span className="text-[#6ee7b7] font-semibold">Tap item to take or + to add</span>
        ) : (
          <span className="flex items-center gap-1 text-[#fca5a5] font-semibold">
            <Lock className="w-3 h-3" />
            <span>Owner Only</span>
          </span>
        )}
      </div>

      {/* Compact Storage Tiles: Occupied slots + single trailing + add tile (up to cap 6) */}
      <div data-testid="vaultbox-grid" className="grid grid-cols-3 gap-1.5">
        {occupiedSlots.map((slot, idx) => {
          const def = getItemDef(slot.itemId);
          const hasDur = typeof slot.maxDurability === 'number' && slot.maxDurability > 0;
          const isFish = Boolean(isFishItem(slot.itemId) || slot.fishInstanceId);
          const fishBadge = isFish ? getFishSizeBadgeSpec(slot.fishSizeTier) : null;
          const fishWt = isFish ? formatFishWeight(slot.fishWeightGrams ?? 500) : null;
          const fishVal = isFish
            ? getIndividualFishGemValue(slot.itemId, slot.fishWeightGrams, slot.fishGemValue)
            : null;
          const isSelected = selectedWithdrawIdx === idx;
          return (
            <button
              key={slot.fishInstanceId ?? slot.rodInstanceId ?? `vb-slot-${idx}-${slot.itemId}`}
              type="button"
              data-testid={`vaultbox-tile-${idx}`}
              disabled={!isOwner}
              title={
                isFish
                  ? `${def?.name ?? 'Fish'} · ${fishBadge?.code ?? 'M'} ${fishWt} · Value: ${fishVal} Gems${
                      isOwner ? ' (Tap to withdraw)' : ''
                    }`
                  : `${def?.name ?? 'Item'} ×${formatHudNumber(slot.qty)}${
                      isOwner ? ' (Tap to withdraw)' : ''
                    }`
              }
              onClick={() => {
                if (!isOwner) return;
                if (isSelected) {
                  setSelectedWithdrawIdx(null);
                } else {
                  setSelectedWithdrawIdx(idx);
                  setWithdrawCustomQty(String(Math.min(slot.qty, 1)));
                }
              }}
              className={`pixel-slot relative h-12 flex flex-col items-center justify-center p-1 ${
                isOwner ? 'cursor-pointer hover:!border-[#f5b942]' : 'cursor-default'
              } ${isSelected ? '!border-[#f5b942] !bg-[#3b2506]/80 ring-2 ring-[#f5b942]/45' : ''}`}
            >
              <img
                src={getItemIconUrl(slot.itemId)}
                alt={def?.name ?? 'Stored'}
                className="w-6 h-6 pixelated object-contain"
                style={
                  isFish
                    ? { transform: `scale(${getFishVisualScale(slot.fishSizeTier)})` }
                    : undefined
                }
                referrerPolicy="no-referrer"
              />
              {isFish && (
                <span className="absolute top-0.5 left-1 text-[7px] font-mono-num font-bold text-[#7dd3fc] leading-none">
                  D{slot.caughtDepth ?? 1}
                </span>
              )}
              {!hasDur && isFish && fishBadge && fishWt && (
                <span
                  data-testid={`vaultbox-tile-fish-readout-${idx}`}
                  className="absolute bottom-0.5 inset-x-0.5 flex items-center justify-center gap-0.5 px-0.5 rounded-[2px] bg-[#040c18]/85 text-[7px] font-mono-num font-bold leading-none"
                >
                  <span style={{ color: fishBadge.textColor }}>{fishBadge.code}</span>
                  <span className="text-[#fde68a] truncate">{fishWt}</span>
                </span>
              )}
              {!hasDur && !isFish && (
                <span className="absolute bottom-0.5 right-1 text-[8px] font-mono-num font-bold text-[#fde68a] leading-none">
                  {formatHudNumber(slot.qty)}
                </span>
              )}
              {hasDur && (
                <div className="absolute inset-x-1 bottom-0.5 h-1 rounded-full bg-[#162742]">
                  <div
                    className="h-full rounded-full bg-[#34d399]"
                    style={{
                      width: `${Math.round(
                        ((slot.durability ?? slot.maxDurability!) / slot.maxDurability!) * 100
                      )}%`,
                    }}
                  />
                </div>
              )}
            </button>
          );
        })}

        {isOwner && canAddMore && (
          <button
            type="button"
            data-testid="vaultbox-add-tile"
            aria-label="Add item to Vaultbox"
            title="Store item from Backpack"
            onClick={() => {
              setSelectedWithdrawIdx(null);
              setSelectedInvKey(null);
              setView('inventory');
            }}
            className="pixel-slot h-12 flex items-center justify-center border-dashed !border-[#38bdf8] text-[#38bdf8] hover:!bg-[#0c3559]/80 cursor-pointer"
          >
            <span className="font-pixel text-xl leading-none font-bold">+</span>
          </button>
        )}
      </div>

      {!isOwner && usedCount === 0 && (
        <div className="text-[10px] text-[#96b7d8] text-center py-1">Vaultbox is empty.</div>
      )}

      {isOwner && selectedWithdrawSlot && selectedWithdrawIdx !== null && (() => {
        const isFish = Boolean(
          isFishItem(selectedWithdrawSlot.itemId) || selectedWithdrawSlot.fishInstanceId
        );
        const isSingleInstance = Boolean(
          isFish || selectedWithdrawSlot.maxDurability || selectedWithdrawSlot.rodInstanceId
        );
        const fishVal = isFish
          ? getIndividualFishGemValue(
              selectedWithdrawSlot.itemId,
              selectedWithdrawSlot.fishWeightGrams,
              selectedWithdrawSlot.fishGemValue
            )
          : null;
        return (
          <div
            data-testid="vaultbox-withdraw-controls"
            className="hud-subpanel p-2 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between text-[10px] gap-2">
              <span className="font-bold text-[#ecf6ff] truncate">
                {getItemDef(selectedWithdrawSlot.itemId)?.name ?? 'Stored Item'}
              </span>
              {isFish ? (() => {
                const badge = getFishSizeBadgeSpec(selectedWithdrawSlot.fishSizeTier);
                return (
                  <span className="font-mono-num font-bold text-[#6ee7b7] shrink-0 inline-flex items-center gap-1">
                    <span
                      className={`px-1 rounded-[2px] border text-[8px] font-bold leading-tight ${badge.badgeClass}`}
                    >
                      {badge.code}
                    </span>
                    <span>
                      {formatFishWeight(selectedWithdrawSlot.fishWeightGrams ?? 500)} · {fishVal} Gems
                    </span>
                  </span>
                );
              })() : (
                <span className="font-mono-num font-bold text-[#fde68a]">
                  Stored: ×{formatHudNumber(selectedWithdrawSlot.qty)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="vaultbox-withdraw-all"
                onClick={() => {
                  onWithdraw(selectedWithdrawIdx, isSingleInstance ? 1 : selectedWithdrawSlot.qty);
                  setSelectedWithdrawIdx(null);
                }}
                className="pixel-btn pixel-btn-gold flex-1 !py-1 !px-2.5 !text-[10px] shrink-0"
              >
                {isFish ? 'Withdraw Trophy Fish' : isSingleInstance ? 'Withdraw Gear' : 'All Stack'}
              </button>
              {!isSingleInstance && (
                <>
                  <input
                    type="number"
                    data-testid="vaultbox-withdraw-qty"
                    min={1}
                    max={selectedWithdrawSlot.qty}
                    value={withdrawCustomQty}
                    onChange={(e) => setWithdrawCustomQty(e.target.value)}
                    aria-label="Custom Amount to Take"
                    className="hud-input w-16 px-1.5 py-1 text-[11px] font-mono-num text-center"
                  />
                  <button
                    type="button"
                    data-testid="vaultbox-withdraw-confirm"
                    onClick={() => {
                      const parsed = Math.max(
                        1,
                        Math.min(
                          selectedWithdrawSlot.qty,
                          Math.floor(Number(withdrawCustomQty) || 1)
                        )
                      );
                      onWithdraw(selectedWithdrawIdx, parsed);
                      setSelectedWithdrawIdx(null);
                    }}
                    className="pixel-btn pixel-btn-primary flex-1 !py-1 !px-2 !text-[10px]"
                  >
                    Custom Amount
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};


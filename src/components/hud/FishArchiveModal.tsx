import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Fish, Infinity as InfinityIcon, Lock, PackagePlus } from 'lucide-react';
import { getItemDef } from '../../game/catalog.ts';
import {
  formatFishWeight,
  getFishSizeBadgeSpec,
  getFishSizeCode,
  getFishSizeRank,
  getFishVisualScale,
  isFishItem,
  type FishSizeCode,
} from '../../game/fishing.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import type { ArchivedFishEntry, FishArchiveRecord } from '../../game/worldGen.ts';

type ArchiveSortMode = 'size_desc' | 'size_asc' | 'weight_desc' | 'weight_asc' | 'newest';
type ArchiveSizeFilter = 'ALL' | FishSizeCode;

interface FishArchiveModalProps {
  fishArchive: FishArchiveRecord;
  worldOwnerId: string | null;
  playerId: string;
  isAdminBypass?: boolean;
  inventory: InventorySlot[];
  onDeposit: (opts: { itemId: number; invIndex?: number; fishInstanceId?: string }) => void;
  onDepositAll: () => void;
  onWithdraw: (fishInstanceId: string) => void;
}

const SIZE_FILTER_OPTIONS: ArchiveSizeFilter[] = ['ALL', 'XS', 'S', 'M', 'L', 'XL'];
const EMPTY_ARCHIVED_FISHES: ArchivedFishEntry[] = [];

export const FishArchiveModal: React.FC<FishArchiveModalProps> = ({
  fishArchive,
  worldOwnerId,
  playerId,
  isAdminBypass = false,
  inventory,
  onDeposit,
  onDepositAll,
  onWithdraw,
}) => {
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<ArchiveSortMode>('size_desc');
  const [sizeFilter, setSizeFilter] = useState<ArchiveSizeFilter>('ALL');

  const effectiveOwnerId = worldOwnerId ?? fishArchive.ownerId;
  const isOwner = effectiveOwnerId === playerId || isAdminBypass;
  const storedFishes = fishArchive.fishes ?? EMPTY_ARCHIVED_FISHES;

  // Group stored fishes by species itemId to build dynamic species navigation toggles
  const speciesGroups = useMemo(() => {
    const grouped = new Map<number, ArchivedFishEntry[]>();
    for (const f of storedFishes) {
      const list = grouped.get(f.itemId);
      if (list) list.push(f);
      else grouped.set(f.itemId, [f]);
    }
    return Array.from(grouped.entries())
      .map(([itemId, entries]) => ({
        itemId,
        name: getItemDef(itemId)?.name ?? `Fish #${itemId}`,
        entries,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [storedFishes]);

  useEffect(() => {
    if (speciesGroups.length === 0) {
      setSelectedSpeciesId(null);
      return;
    }
    if (
      selectedSpeciesId === null ||
      !speciesGroups.some((g) => g.itemId === selectedSpeciesId)
    ) {
      setSelectedSpeciesId(speciesGroups[0].itemId);
    }
  }, [speciesGroups, selectedSpeciesId]);

  const activeSpeciesGroup = useMemo(() => {
    if (speciesGroups.length === 0) return null;
    return (
      speciesGroups.find((g) => g.itemId === selectedSpeciesId) ?? speciesGroups[0]
    );
  }, [speciesGroups, selectedSpeciesId]);

  const filteredAndSortedSpecimens = useMemo(() => {
    if (!activeSpeciesGroup) return [];
    const list = activeSpeciesGroup.entries.filter((entry) => {
      if (sizeFilter === 'ALL') return true;
      return getFishSizeCode(entry.fishSizeTier) === sizeFilter;
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'size_desc') {
        const rankDiff = getFishSizeRank(b.fishSizeTier) - getFishSizeRank(a.fishSizeTier);
        if (rankDiff !== 0) return rankDiff;
        return b.fishWeightGrams - a.fishWeightGrams;
      }
      if (sortMode === 'size_asc') {
        const rankDiff = getFishSizeRank(a.fishSizeTier) - getFishSizeRank(b.fishSizeTier);
        if (rankDiff !== 0) return rankDiff;
        return a.fishWeightGrams - b.fishWeightGrams;
      }
      if (sortMode === 'weight_desc') {
        return b.fishWeightGrams - a.fishWeightGrams;
      }
      if (sortMode === 'weight_asc') {
        return a.fishWeightGrams - b.fishWeightGrams;
      }
      return (b.storedAt ?? 0) - (a.storedAt ?? 0);
    });
  }, [activeSpeciesGroup, sizeFilter, sortMode]);

  const backpackFishEntries = useMemo(() => {
    const out: Array<{ slot: InventorySlot; invIndex: number }> = [];
    inventory.forEach((slot, invIndex) => {
      if (slot.qty > 0 && isFishItem(slot.itemId)) {
        out.push({ slot, invIndex });
      }
    });
    return out;
  }, [inventory]);

  const totalBagFishCount = backpackFishEntries.reduce((sum, e) => sum + e.slot.qty, 0);

  return (
    <div
      data-testid="fish-archive-panel"
      className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#67e8f9]">
          <Fish className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" />
          <span>Fish Archive</span>
        </div>
        <span className="px-1.5 py-0.5 rounded-[4px] bg-[#062238] border border-[#22d3ee]/55 text-[10px] font-mono-num font-bold text-[#a5f3fc] inline-flex items-center gap-1">
          <span>{storedFishes.length}</span>
          <span>/</span>
          <InfinityIcon className="w-3 h-3 shrink-0" />
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px] text-[#96b7d8]">
        <span>
          WorldCore Lv.10 · Caught Fish Vault
        </span>
        {!isOwner && (
          <span className="flex items-center gap-1 text-[#fca5a5] font-semibold">
            <Lock className="w-3 h-3" />
            <span>Owner Only</span>
          </span>
        )}
      </div>

      {/* Dynamic Species Navigation Toggle Buttons */}
      {speciesGroups.length > 0 ? (
        <>
          <div
            data-testid="fish-archive-species-nav"
            className="flex items-center gap-1.5 flex-wrap"
          >
            {speciesGroups.map((grp) => {
              const isActive = activeSpeciesGroup?.itemId === grp.itemId;
              return (
                <button
                  key={grp.itemId}
                  type="button"
                  data-testid={`fish-archive-species-btn-${grp.itemId}`}
                  onClick={() => {
                    setSelectedSpeciesId(grp.itemId);
                    setSizeFilter('ALL');
                  }}
                  className={`px-2 py-1.5 rounded-[5px] border text-[10px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#0b3954] border-[#22d3ee] text-[#ecfeff] shadow-[0_0_8px_rgba(34,211,238,0.28)]'
                      : 'bg-[#071426] border-[#284a70] text-[#cbdcf0] hover:border-[#38bdf8]'
                  }`}
                >
                  <img
                    src={getItemIconUrl(grp.itemId)}
                    alt={grp.name}
                    className="w-4 h-4 pixelated shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <span className="truncate max-w-[90px]">{grp.name}</span>
                  <span className="font-mono-num text-[9px] text-[#67e8f9]">
                    ({grp.entries.length})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Consistent Per-Species Personalized Storage Layout */}
          {activeSpeciesGroup && (
            <div
              data-testid={`fish-archive-species-view-${activeSpeciesGroup.itemId}`}
              className="hud-subpanel p-2 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <img
                    src={getItemIconUrl(activeSpeciesGroup.itemId)}
                    alt={activeSpeciesGroup.name}
                    className="w-5 h-5 pixelated shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <span className="text-xs font-bold text-[#ecf6ff] truncate">
                    {activeSpeciesGroup.name}
                  </span>
                </div>

                {/* Size Sorting Control */}
                <label className="flex items-center gap-1 text-[10px] text-[#96b7d8]">
                  <ArrowDownUp className="w-3 h-3 text-[#38bdf8]" />
                  <select
                    data-testid="fish-archive-sort-select"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as ArchiveSortMode)}
                    className="hud-input px-1.5 py-0.5 text-[10px] font-bold"
                  >
                    <option value="size_desc">Size: XL → XS</option>
                    <option value="size_asc">Size: XS → XL</option>
                    <option value="weight_desc">Weight ↓</option>
                    <option value="weight_asc">Weight ↑</option>
                    <option value="newest">Newest</option>
                  </select>
                </label>
              </div>

              {/* Size Category Filter Row */}
              <div className="flex items-center gap-1 flex-wrap">
                {SIZE_FILTER_OPTIONS.map((code) => {
                  const active = sizeFilter === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      data-testid={`fish-archive-filter-${code}`}
                      onClick={() => setSizeFilter(code)}
                      className={`px-1.5 py-0.5 rounded-[3px] border text-[9px] font-mono-num font-bold cursor-pointer ${
                        active
                          ? 'bg-[#0e3a5c] border-[#38bdf8] text-[#ecf6ff]'
                          : 'bg-[#060f1f] border-[#284a70] text-[#96b7d8] hover:border-[#38bdf8]'
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}
              </div>

              {/* Specimens List for Selected Fish Type */}
              {filteredAndSortedSpecimens.length === 0 ? (
                <div className="py-3 text-center text-[10px] text-[#96b7d8]">
                  No {activeSpeciesGroup.name} matching filter {sizeFilter}.
                </div>
              ) : (
                <div
                  data-testid="fish-archive-specimens-grid"
                  className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5"
                >
                  {filteredAndSortedSpecimens.map((specimen) => {
                    const badge = getFishSizeBadgeSpec(specimen.fishSizeTier);
                    const wt = formatFishWeight(specimen.fishWeightGrams);
                    return (
                      <button
                        key={specimen.fishInstanceId}
                        type="button"
                        disabled={!isOwner}
                        data-testid={`fish-archive-specimen-${specimen.fishInstanceId}`}
                        title={
                          isOwner
                            ? `Withdraw ${activeSpeciesGroup.name} (${badge.code} ${wt})`
                            : `${activeSpeciesGroup.name} (${badge.code} ${wt})`
                        }
                        onClick={() => {
                          if (!isOwner) return;
                          onWithdraw(specimen.fishInstanceId);
                        }}
                        className={`pixel-slot p-1.5 flex items-center gap-2 text-left ${
                          isOwner
                            ? 'cursor-pointer hover:!border-[#f5b942] hover:!bg-[#1b1506]'
                            : 'cursor-default'
                        }`}
                      >
                        <img
                          src={getItemIconUrl(specimen.itemId)}
                          alt={activeSpeciesGroup.name}
                          className="w-6 h-6 pixelated object-contain shrink-0"
                          style={{
                            transform: `scale(${getFishVisualScale(specimen.fishSizeTier)})`,
                          }}
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <div className="flex items-center gap-1 font-mono-num text-[10px]">
                            <span
                              data-testid={`fish-slot-size-${specimen.fishInstanceId}`}
                              className={`px-1 rounded-[2px] border text-[8px] font-bold leading-tight ${badge.badgeClass}`}
                            >
                              {badge.code}
                            </span>
                            <span className="font-bold text-[#6ee7b7] truncate">{wt}</span>
                          </div>
                          <span className="text-[9px] font-mono-num text-[#96b7d8]">
                            {specimen.caughtDepth >= 3
                              ? 'Darkdepth'
                              : specimen.caughtDepth === 2
                                ? 'Ocean'
                                : 'Shallow'}{' '}
                            · {specimen.fishGemValue}g
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              {isOwner && filteredAndSortedSpecimens.length > 0 && (
                <span className="text-[9px] text-[#96b7d8] text-center">
                  Tap any specimen above to withdraw it to your Backpack
                </span>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="hud-subpanel py-4 px-3 text-center text-[11px] text-[#96b7d8]">
          No fish archived yet. Deposit caught fish below to unlock species tabs!
        </div>
      )}

      {/* Owner Deposit Section: Caught Fishes Only */}
      {isOwner && (
        <div className="hud-subpanel p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
              Deposit Caught Fish ({totalBagFishCount})
            </span>
            {totalBagFishCount > 0 && (
              <button
                type="button"
                data-testid="fish-archive-deposit-all-btn"
                onClick={() => onDepositAll()}
                className="pixel-btn pixel-btn-emerald !py-1 !px-2 !text-[10px] flex items-center gap-1"
              >
                <PackagePlus className="w-3 h-3" />
                <span>Deposit All</span>
              </button>
            )}
          </div>

          {backpackFishEntries.length === 0 ? (
            <div className="py-2 text-center text-[10px] text-[#64748b]">
              Catch fish in water worlds to store them here (fish only).
            </div>
          ) : (
            <div
              data-testid="fish-archive-bag-grid"
              className="grid grid-cols-4 gap-1.5 max-h-28 overflow-y-auto pr-0.5"
            >
              {backpackFishEntries.map(({ slot, invIndex }) => {
                const def = getItemDef(slot.itemId);
                const badge = getFishSizeBadgeSpec(slot.fishSizeTier);
                const wt = formatFishWeight(slot.fishWeightGrams ?? 500);
                return (
                  <button
                    key={slot.fishInstanceId ?? `fa-bag-${slot.itemId}-${invIndex}`}
                    type="button"
                    data-testid={`fish-archive-bag-${slot.fishInstanceId ?? slot.itemId}`}
                    title={`Archive ${def?.name ?? 'Fish'} (${badge.code} ${wt})`}
                    onClick={() =>
                      onDeposit({
                        itemId: slot.itemId,
                        invIndex,
                        fishInstanceId: slot.fishInstanceId,
                      })
                    }
                    className="pixel-slot relative h-12 flex flex-col items-center justify-center p-1 cursor-pointer hover:!border-[#22d3ee] hover:!bg-[#082c45]"
                  >
                    <img
                      src={getItemIconUrl(slot.itemId)}
                      alt={def?.name ?? 'Fish'}
                      className="w-6 h-6 pixelated object-contain"
                      style={{
                        transform: `scale(${getFishVisualScale(slot.fishSizeTier)})`,
                      }}
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-0.5 inset-x-0.5 flex items-center justify-center gap-0.5 px-0.5 rounded-[2px] bg-[#040c18]/85 text-[7px] font-mono-num font-bold leading-none">
                      <span style={{ color: badge.textColor }}>{badge.code}</span>
                      <span className="text-[#6ee7b7] truncate">{wt}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

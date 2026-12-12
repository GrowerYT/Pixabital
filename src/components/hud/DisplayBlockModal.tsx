import React, { useMemo, useState } from 'react';
import { Eye, Lock, PackageOpen, Sparkles } from 'lucide-react';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import {
  formatFishWeight,
  getFishSizeBadgeSpec,
  getFishVisualScale,
  getIndividualFishGemValue,
  isFishItem,
} from '../../game/fishing.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import type { DisplayBlockRecord } from '../../game/worldGen.ts';

interface DisplayBlockModalProps {
  displayBlock: DisplayBlockRecord;
  worldOwnerId: string | null;
  playerId: string;
  isAdminBypass?: boolean;
  inventory: InventorySlot[];
  onStore: (opts: {
    itemId: number;
    invIndex?: number;
    rodInstanceId?: string;
    fishInstanceId?: string;
  }) => void;
  onWithdraw: () => void;
}

export const DisplayBlockModal: React.FC<DisplayBlockModalProps> = ({
  displayBlock,
  worldOwnerId,
  playerId,
  isAdminBypass = false,
  inventory,
  onStore,
  onWithdraw,
}) => {
  const [showPicker, setShowPicker] = useState<boolean>(!displayBlock.item);

  const isOwner =
    displayBlock.ownerId === playerId ||
    (Boolean(worldOwnerId) && worldOwnerId === playerId) ||
    isAdminBypass;

  const eligibleItems = useMemo(() => {
    const out: Array<{ slot: InventorySlot; invIndex: number }> = [];
    inventory.forEach((slot, invIndex) => {
      if (
        slot.qty <= 0 ||
        slot.itemId === ITEM_IDS.FIST ||
        slot.itemId === ITEM_IDS.WRENCH ||
        !getItemDef(slot.itemId)
      ) {
        return;
      }
      out.push({ slot, invIndex });
    });
    return out;
  }, [inventory]);

  const showcased = displayBlock.item;
  const showcasedDef = showcased ? getItemDef(showcased.itemId) : undefined;
  const showcasedIsFish = Boolean(
    showcased && (isFishItem(showcased.itemId) || showcased.fishInstanceId)
  );
  const showcasedFishBadge = showcasedIsFish
    ? getFishSizeBadgeSpec(showcased?.fishSizeTier)
    : null;
  const showcasedFishWt = showcasedIsFish
    ? formatFishWeight(showcased?.fishWeightGrams ?? 500)
    : null;
  const showcasedFishVal = showcasedIsFish
    ? getIndividualFishGemValue(
        showcased!.itemId,
        showcased!.fishWeightGrams,
        showcased!.fishGemValue
      )
    : null;

  return (
    <div
      data-testid="display-block-panel"
      className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#7dd3fc]">
          <Eye className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
          <span>Display Case</span>
        </div>
        <span className="text-[10px] text-[#96b7d8]">
          By <strong className="text-[#ecf6ff]">{displayBlock.ownerName}</strong>
        </span>
      </div>

      {/* Glass Showcase Pedestal Preview */}
      <div className="rounded-[8px] border border-[#38bdf8]/45 bg-[#071528]/85 p-2.5 flex items-center gap-3">
        <div className="relative w-14 h-14 rounded-[6px] border-2 border-[#7dd3fc]/65 bg-gradient-to-br from-[#0e2a4a]/90 to-[#061224]/95 flex items-center justify-center shrink-0 shadow-[inset_0_0_12px_rgba(125,211,252,0.2)]">
          {showcased ? (
            <img
              src={getItemIconUrl(showcased.itemId)}
              alt={showcasedDef?.name ?? 'Showcased Item'}
              className="w-10 h-10 object-contain pixelated"
              style={
                showcasedIsFish
                  ? { transform: `scale(${getFishVisualScale(showcased.fishSizeTier)})` }
                  : undefined
              }
              referrerPolicy="no-referrer"
            />
          ) : (
            <svg
              viewBox="0 0 24 24"
              className="w-9 h-9 pixelated pointer-events-none"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              {/* Floating Aether Hologram Diamond above Pedestal */}
              <rect x="11" y="4" width="2" height="2" fill="#7dd3fc" />
              <rect x="10" y="6" width="4" height="2" fill="#38bdf8" />
              <rect x="9" y="8" width="6" height="2" fill="#0ea5e9" />
              <rect x="10" y="10" width="4" height="2" fill="#0284c7" />
              <rect x="11" y="12" width="2" height="1" fill="#0369a1" />
              <rect x="11" y="6" width="1" height="2" fill="#e0f2fe" />
              {/* Velvet & Gold Showcase Cushion Pedestal */}
              <rect x="4" y="15" width="16" height="6" fill="#060d1b" />
              <rect x="5" y="15" width="14" height="2" fill="#f5b942" />
              <rect x="6" y="15" width="12" height="1" fill="#fef08a" />
              <rect x="5" y="17" width="14" height="3" fill="#1e3a5f" />
              <rect x="7" y="18" width="10" height="1" fill="#38bdf8" />
            </svg>
          )}
          <div className="pointer-events-none absolute top-1 left-1 w-4 h-1 bg-white/30 rounded-[1px]" />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-xs font-bold text-[#ecf6ff] truncate">
            {showcased ? (showcasedDef?.name ?? 'Displayed Item') : 'Empty Display Box'}
          </span>
          {showcased ? (
            <>
              {showcasedIsFish && showcasedFishBadge && showcasedFishWt ? (
                <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono-num">
                  <span
                    className={`px-1 py-0.2 rounded-[2px] border text-[9px] font-bold leading-tight ${showcasedFishBadge.badgeClass}`}
                  >
                    {showcasedFishBadge.code}
                  </span>
                  <span className="font-bold text-[#6ee7b7]">{showcasedFishWt}</span>
                  <span className="text-[#96b7d8]">· D{showcased.caughtDepth ?? 1}</span>
                  {showcasedFishVal !== null && (
                    <span className="text-[#fca5a5]">· {showcasedFishVal} Gems</span>
                  )}
                </div>
              ) : typeof showcased.maxDurability === 'number' && showcased.maxDurability > 0 ? (
                <span className="text-[10px] font-mono-num text-[#fde68a]">
                  Durability: {showcased.durability ?? showcased.maxDurability}/{showcased.maxDurability}
                </span>
              ) : (
                <span className="text-[10px] text-[#96b7d8]">
                  Single showcased unit (×1)
                </span>
              )}
            </>
          ) : (
            <span className="text-[10px] text-[#96b7d8] leading-snug">
              {isOwner
                ? 'Choose any single item from your inventory to display inside.'
                : 'No item is currently showcased inside this glass case.'}
            </span>
          )}
        </div>
      </div>

      {!isOwner ? (
        <div className="flex items-center justify-center gap-1.5 py-1 text-[10px] text-[#96b7d8]">
          <Lock className="w-3 h-3 text-[#fca5a5]" />
          <span>Only {displayBlock.ownerName} can update or withdraw this Display Block.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            {showcased && (
              <button
                type="button"
                data-testid="display-block-withdraw-btn"
                onClick={() => onWithdraw()}
                className="pixel-btn pixel-btn-gold flex-1 min-h-[44px] !py-1.5 !text-[11px] flex items-center justify-center gap-1.5"
              >
                <PackageOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Withdraw</span>
              </button>
            )}
            <button
              type="button"
              data-testid="display-block-toggle-picker-btn"
              onClick={() => setShowPicker((v) => !v)}
              className="pixel-btn pixel-btn-primary flex-1 min-h-[44px] !py-1.5 !text-[11px] flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{showcased ? (showPicker ? 'Hide Picker' : 'Swap Item') : showPicker ? 'Hide Picker' : 'Choose Item'}</span>
            </button>
          </div>

          {showPicker && (
            <div className="hud-subpanel p-2 flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
                Select 1 Unit to Showcase
              </span>
              {eligibleItems.length === 0 ? (
                <div className="py-3 text-center text-[11px] text-[#96b7d8]">
                  No displayable items in your Backpack or Wardrobe.
                </div>
              ) : (
                <div
                  data-testid="display-block-picker-grid"
                  className="grid grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-0.5"
                >
                  {eligibleItems.map(({ slot, invIndex }) => {
                    const def = getItemDef(slot.itemId);
                    const isFish = isFishItem(slot.itemId) || Boolean(slot.fishInstanceId);
                    const badge = isFish ? getFishSizeBadgeSpec(slot.fishSizeTier) : null;
                    const wt = isFish ? formatFishWeight(slot.fishWeightGrams ?? 500) : null;
                    return (
                      <button
                        key={slot.fishInstanceId ?? slot.rodInstanceId ?? `db-pick-${slot.itemId}-${invIndex}`}
                        type="button"
                        data-testid={
                          slot.fishInstanceId
                            ? `display-pick-fish-${slot.fishInstanceId}`
                            : `display-pick-${slot.itemId}`
                        }
                        title={`${def?.name ?? 'Item'}${wt ? ` (${badge?.code} ${wt})` : ''}`}
                        onClick={() => {
                          onStore({
                            itemId: slot.itemId,
                            invIndex,
                            rodInstanceId: slot.rodInstanceId,
                            fishInstanceId: slot.fishInstanceId,
                          });
                          setShowPicker(false);
                        }}
                        className="pixel-slot relative h-12 flex flex-col items-center justify-center p-1 cursor-pointer hover:!border-[#38bdf8] hover:!bg-[#0c3559]"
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
                        {isFish && badge && wt ? (
                          <span className="absolute bottom-0.5 inset-x-0.5 flex items-center justify-center gap-0.5 px-0.5 rounded-[2px] bg-[#040c18]/85 text-[7px] font-mono-num font-bold leading-none">
                            <span style={{ color: badge.textColor }}>{badge.code}</span>
                            <span className="text-[#6ee7b7] truncate">{wt}</span>
                          </span>
                        ) : (
                          <span className="absolute bottom-0.5 right-1 text-[8px] font-mono-num font-bold text-[#ecf6ff] leading-none">
                            {formatHudNumber(slot.qty)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

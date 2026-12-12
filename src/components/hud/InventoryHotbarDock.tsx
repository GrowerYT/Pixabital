import React from 'react';
import { Plus } from 'lucide-react';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { FIRST_ASSIGNABLE_HOTBAR_SLOT } from './hotbarAssign.ts';

export interface InventoryHotbarDockProps {
  isPortrait: boolean;
  variant?: 'dock' | 'sheet';
  hotbarItemIds: number[];
  inventory: InventorySlot[];
  targetSlotIndex: number;
  selectedAssignItemId: number | null;
  onSelectTargetSlot: (slotIndex: number) => void;
  onDirectAssignToSlot: (slotIndex: number, itemId: number) => void;
}

export const InventoryHotbarDock: React.FC<InventoryHotbarDockProps> = ({
  isPortrait,
  variant = 'dock',
  hotbarItemIds,
  inventory,
  targetSlotIndex,
  selectedAssignItemId,
  onSelectTargetSlot,
  onDirectAssignToSlot,
}) => {
  const isSheet = variant === 'sheet';
  const assignableSlots = hotbarItemIds
    .slice(FIRST_ASSIGNABLE_HOTBAR_SLOT)
    .map((itemId, offset) => ({
      slotIndex: FIRST_ASSIGNABLE_HOTBAR_SLOT + offset,
      slotNumber: FIRST_ASSIGNABLE_HOTBAR_SLOT + offset + 1,
      itemId,
    }));

  const getQtyForItem = (itemId: number): number => {
    let total = 0;
    for (const s of inventory) {
      if (s.itemId === itemId) total += s.qty;
    }
    return total;
  };

  const selectedDef = selectedAssignItemId ? getItemDef(selectedAssignItemId) : undefined;

  return (
    <div
      data-testid="inventory-hotbar-dock"
      data-variant={variant}
      className={`${
        isSheet ? 'p-3 flex flex-col gap-2.5' : `hud-subpanel shrink-0 flex flex-col ${isPortrait ? 'px-2 py-1.5 gap-1.5' : 'px-2.5 py-2 gap-1.5'}`
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] leading-none">
        <span className="font-bold text-[#7dd3fc] whitespace-nowrap shrink-0">
          Toolbar Slots (#2–#5)
        </span>
        <span className="text-[#96b7d8] truncate">
          {selectedDef
            ? `Tap #2–#5 to place ${selectedDef.name}`
            : `Next target: Slot #${targetSlotIndex + 1}`}
        </span>
      </div>

      <div className={`grid ${isSheet ? 'grid-cols-2 gap-2' : 'grid-cols-4 gap-1.5'}`}>
        {assignableSlots.map(({ slotIndex, slotNumber, itemId }) => {
          const def = itemId !== ITEM_IDS.AIR ? getItemDef(itemId) : undefined;
          const qty = def ? getQtyForItem(itemId) : 0;
          const isTarget = slotIndex === targetSlotIndex;
          const holdsSelected =
            selectedAssignItemId !== null && itemId === selectedAssignItemId;
          const willDirectAssign =
            selectedAssignItemId !== null && itemId !== selectedAssignItemId;

          return (
            <button
              key={slotIndex}
              type="button"
              data-testid={`inventory-hotbar-slot-${slotNumber}`}
              data-active-target={isTarget ? 'true' : 'false'}
              aria-label={
                willDirectAssign && selectedDef
                  ? `Assign ${selectedDef.name} to Toolbar Slot ${slotNumber}`
                  : def
                    ? `Toolbar Slot ${slotNumber}: ${def.name}`
                    : `Toolbar Slot ${slotNumber}: Empty`
              }
              title={
                willDirectAssign && selectedDef
                  ? `Tap to assign ${selectedDef.name} to Slot #${slotNumber}`
                  : def
                    ? `Slot #${slotNumber}: ${def.name} · Tap to target`
                    : `Slot #${slotNumber}: Empty · Tap to target`
              }
              onClick={(e) => {
                e.currentTarget.blur();
                if (willDirectAssign && selectedAssignItemId !== null) {
                  onDirectAssignToSlot(slotIndex, selectedAssignItemId);
                } else {
                  onSelectTargetSlot(slotIndex);
                }
              }}
              className={`relative ${
                isSheet
                  ? 'min-h-[60px] px-2.5 py-2 flex-row justify-start gap-2.5'
                  : `min-h-[44px] ${isPortrait ? 'h-[44px]' : 'h-[48px]'} justify-center`
              } w-full rounded-[7px] border flex items-center cursor-pointer transition-colors select-none overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                holdsSelected
                  ? 'bg-[#064e3b]/90 border-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.28)]'
                  : isTarget
                    ? 'bg-[#0c3559] border-[#38bdf8] shadow-[0_0_8px_rgba(56,189,248,0.28)]'
                    : willDirectAssign
                      ? 'bg-[#091b33] border-[#2d5885] hover:border-[#38bdf8] hover:bg-[#0e2a4d]'
                      : 'bg-[#081426] border-[#213e60] hover:border-[#38bdf8]/80'
              }`}
            >
              <span
                className={`${
                  isSheet ? 'text-[10px]' : 'absolute top-0.5 left-1 text-[9px]'
                } font-mono-num font-bold leading-none shrink-0 ${
                  holdsSelected
                    ? 'text-[#a7f3d0]'
                    : isTarget
                      ? 'text-[#7dd3fc]'
                      : 'text-[#6c92b8]'
                }`}
              >
                #{slotNumber}
              </span>

              {def ? (
                <>
                  <img
                    src={getItemIconUrl(itemId)}
                    alt={def.name}
                    className="w-6 h-6 sm:w-7 sm:h-7 object-contain pixelated shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  {isSheet && (
                    <div className="min-w-0 flex-1 text-left">
                      <div className="text-[11px] font-bold text-[#ecf6ff] truncate">{def.name}</div>
                      {qty > 0 && (
                        <div className="text-[9px] font-mono-num text-[#7dd3fc]">
                          ×{formatHudNumber(qty)}
                        </div>
                      )}
                    </div>
                  )}
                  {!isSheet && qty > 0 && (
                    <span className="absolute bottom-0.5 right-1 text-[8px] font-mono-num font-bold text-[#dbeafe] bg-[#040c18]/85 px-0.5 rounded-[2px] leading-tight">
                      {formatHudNumber(qty)}
                    </span>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-1.5 text-[#6c92b8]">
                  <Plus
                    className={`w-3.5 h-3.5 ${
                      isTarget ? 'text-[#7dd3fc]' : 'text-[#486c94]'
                    }`}
                  />
                  {isSheet && <span className="text-[10px] font-semibold">Empty Slot</span>}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

import React from 'react';
import { ArrowRight, Check, Sparkles, Star } from 'lucide-react';
import { getItemDef, isShifterOrbItem } from '../../game/catalog.ts';
import type { GameConfig } from '../../game/config.ts';
import {
  getFishSizeBadgeSpec,
  getFishVisualScale,
  isBaitItem,
  isFishItem,
} from '../../game/fishing.ts';
import { formatHudNumber } from '../../game/format.ts';
import type { InventorySlot, UserRole } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { isHotbarAssignableItem } from './hotbarAssign.ts';
import { resolveInventoryItemMeta, type UsageBadgeSpec } from './inventoryItemMeta.ts';

export interface InventoryItemPassportProps {
  mode?: 'panel' | 'sheet';
  invView: 'backpack' | 'wardrobe';
  role: UserRole;
  gameConfig: GameConfig;
  activeSelectedSlot: InventorySlot | null;
  activeIsEquippedInWardrobe: boolean;
  activeWardrobeCat: string | null;
  rodEquippedInHand: boolean;
  targetHotbarIdx: number;
  hotbarSlotByItemId: Map<number, number>;
  isPinned: boolean;
  onTogglePin: (itemId: number) => void;
  onAssignToHotbar: (itemId: number) => void;
  onUseConsumable: (itemId: number) => void;
  onEquipWearable: (itemId: number) => void;
  onDropItem: (slot: InventorySlot) => void;
  onAdminDeleteSlot: (slot: InventorySlot) => void;
  onCloseAfterUse: () => void;
  onAfterEquipBait?: () => void;
  onCloseSheet?: () => void;
}

const USAGE_BADGE_TONE_CLASSES: Record<UsageBadgeSpec['tone'], string> = {
  sky: 'bg-[#082442] border-[#38bdf8]/60 text-[#bae6fd]',
  emerald: 'bg-[#062b22] border-[#34d399]/60 text-[#a7f3d0]',
  amber: 'bg-[#332007] border-[#f5b942]/65 text-[#fde68a]',
  violet: 'bg-[#21103a] border-[#c084fc]/60 text-[#e9d5ff]',
  teal: 'bg-[#06282a] border-[#2dd4bf]/60 text-[#99f6e4]',
  slate: 'bg-[#0e1e36] border-[#4b6b8f]/60 text-[#cbd5e1]',
};

export const InventoryItemPassport: React.FC<InventoryItemPassportProps> = ({
  mode = 'panel',
  invView,
  role,
  gameConfig,
  activeSelectedSlot,
  activeIsEquippedInWardrobe,
  activeWardrobeCat,
  rodEquippedInHand,
  targetHotbarIdx,
  hotbarSlotByItemId,
  isPinned,
  onTogglePin,
  onAssignToHotbar,
  onUseConsumable,
  onEquipWearable,
  onDropItem,
  onAdminDeleteSlot,
  onCloseAfterUse,
  onAfterEquipBait,
  onCloseSheet,
}) => {
  const isSheetMode = mode === 'sheet';
  const activeSelectedDef = activeSelectedSlot ? getItemDef(activeSelectedSlot.itemId) : undefined;
  const meta = activeSelectedSlot
    ? resolveInventoryItemMeta(activeSelectedSlot, gameConfig)
    : null;
  const activeIsFish = activeSelectedSlot ? isFishItem(activeSelectedSlot.itemId) : false;

  const showUseBtn = Boolean(
    activeSelectedDef &&
      activeSelectedDef.category === 'consumable' &&
      !isBaitItem(activeSelectedDef.id) &&
      !isShifterOrbItem(activeSelectedDef.id)
  );
  const showEquipBtn = Boolean(
    activeSelectedSlot &&
      ((invView === 'wardrobe' && activeWardrobeCat) ||
        (invView === 'backpack' && isBaitItem(activeSelectedSlot.itemId) && rodEquippedInHand))
  );
  const showAssignHotbarBtn = Boolean(
    invView === 'backpack' &&
      activeSelectedSlot &&
      isHotbarAssignableItem(activeSelectedSlot.itemId)
  );
  const activeAssignedSlotNum = activeSelectedSlot
    ? (hotbarSlotByItemId.get(activeSelectedSlot.itemId) ?? null)
    : null;
  const isInTargetHotbarSlot = activeAssignedSlotNum === targetHotbarIdx + 1;
  const isUndroppable = Boolean(activeSelectedDef?.undroppable);

  return (
    <div
      data-testid="inventory-selected-item-info"
      className={`w-full overflow-hidden flex flex-col justify-between gap-2 ${
        isSheetMode
          ? 'p-3'
          : 'rounded-[10px] border border-[#38bdf8]/65 bg-gradient-to-b from-[#0b1f3a]/95 to-[#071426]/95 p-2.5 flex-1 min-h-0 shadow-[inset_0_1px_0_rgba(186,230,253,0.2)]'
      }`}
    >
      {activeSelectedSlot && activeSelectedDef && meta ? (
        <>
          {/* Scrollable 3-Zone Item Passport Body */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-2">
            {/* Zone 1: Identity Header */}
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`relative w-12 h-12 rounded-[9px] border-2 flex items-center justify-center shrink-0 overflow-hidden shadow-inner ${meta.rarityTheme.pedestalClass}`}
              >
                <img
                  src={getItemIconUrl(activeSelectedSlot.itemId)}
                  alt={activeSelectedDef.name}
                  className="w-8 h-8 pixelated object-contain"
                  style={
                    activeIsFish
                      ? {
                          transform: `scale(${getFishVisualScale(
                            activeSelectedSlot.fishSizeTier
                          )})`,
                        }
                      : undefined
                  }
                  referrerPolicy="no-referrer"
                />
                {meta.gridTag && (
                  <span
                    className={`absolute bottom-0.5 right-0.5 px-1 rounded-[3px] border text-[7px] font-bold leading-tight ${meta.gridTag.badgeClass}`}
                  >
                    {meta.gridTag.code}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1.5 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
                      <span
                        data-testid="passport-item-name"
                        className="text-xs sm:text-[13px] font-bold text-[#ecf6ff] truncate"
                      >
                        {activeSelectedDef.name}
                      </span>
                      {!activeIsFish &&
                        (activeSelectedDef.stackLimit ?? 1) > 1 &&
                        (invView === 'backpack' || activeSelectedSlot.qty > 1) && (
                          <span className="text-[10.5px] font-mono-num font-bold text-[#7dd3fc] shrink-0">
                            ×{formatHudNumber(activeSelectedSlot.qty)}
                            <span className="text-[#6c92b8] font-normal">
                              /{formatHudNumber(activeSelectedDef.stackLimit)}
                            </span>
                          </span>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span
                        data-testid="passport-rarity-badge"
                        className={`px-1.5 py-0.2 rounded-[4px] border text-[9px] font-bold uppercase tracking-wider leading-tight shrink-0 ${meta.rarityTheme.badgeClass}`}
                      >
                        {meta.rarityTheme.label}
                      </span>
                      <span
                        data-testid="passport-role-label"
                        className="text-[10px] font-semibold text-[#bae6fd] truncate"
                      >
                        {meta.roleLabel}
                      </span>
                      {activeIsFish &&
                        (() => {
                          const badge = getFishSizeBadgeSpec(activeSelectedSlot.fishSizeTier);
                          return (
                            <span
                              data-testid="selected-fish-size-badge"
                              className={`px-1 py-0.2 rounded-[3px] border text-[8.5px] font-bold leading-tight shrink-0 ${badge.badgeClass}`}
                            >
                              {badge.code}
                            </span>
                          );
                        })()}
                    </div>
                  </div>

                  {/* Pin / Favorite Toggle */}
                  <button
                    type="button"
                    data-testid="passport-pin-btn"
                    aria-pressed={isPinned}
                    aria-label={
                      isPinned
                        ? `Unpin ${activeSelectedDef.name} from top`
                        : `Pin ${activeSelectedDef.name} to top`
                    }
                    title={isPinned ? 'Unpin item' : 'Pin item to top of inventory'}
                    onClick={() => onTogglePin(activeSelectedSlot.itemId)}
                    className={`min-w-[30px] min-h-[30px] rounded-[7px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      isPinned
                        ? 'bg-[#362207] border-[#f5b942] text-[#fde68a] shadow-[0_0_8px_rgba(245,185,66,0.28)]'
                        : 'bg-[#081529] border-[#284a70] text-[#7ea6cc] hover:border-[#f5b942]/80 hover:text-[#fde68a]'
                    }`}
                  >
                    <Star className="w-3.5 h-3.5" fill={isPinned ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>
            </div>

            {/* Zone 2: What It Is & How You Use It */}
            <div className="flex flex-col gap-1.5">
              <p
                data-testid="passport-description"
                className={`text-[10.5px] leading-snug text-[#b9d4ee] ${
                  isSheetMode ? '' : 'line-clamp-2'
                }`}
              >
                {meta.description}
              </p>

              {meta.usageBadges.length > 0 && (
                <div
                  data-testid="passport-usage-badges"
                  className="flex items-center gap-1 flex-wrap"
                >
                  {meta.usageBadges.map((badge, idx) => (
                    <span
                      key={`${badge.label}-${idx}`}
                      className={`px-1.5 py-0.5 rounded-[5px] border text-[9px] font-bold leading-tight whitespace-nowrap ${USAGE_BADGE_TONE_CLASSES[badge.tone]}`}
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Zone 3: Connected Loop Strip (Recipes, Farming, Appraisal, Mobility) */}
            {meta.connectedLoop && meta.connectedLoop.steps.length > 0 && (
              <div
                data-testid="passport-connected-loop"
                className="rounded-[7px] border border-[#24456b]/90 bg-[#051020]/90 px-2 py-1.5 flex flex-col gap-1"
              >
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-[#7dd3fc]">
                  {meta.connectedLoop.heading}
                </span>
                <div className="flex items-center gap-1 flex-wrap text-[9.5px] font-semibold text-[#dceeff]">
                  {meta.connectedLoop.steps.map((step, i) => (
                    <React.Fragment key={`${step}-${i}`}>
                      {i > 0 && <ArrowRight className="w-2.5 h-2.5 text-[#38bdf8] shrink-0" />}
                      <span className="px-1.5 py-0.2 rounded-[4px] bg-[#0b1f3a] border border-[#274a73] leading-snug">
                        {step}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Pinned Thumb-Friendly Action Rail */}
          <div className="flex flex-col gap-1.5 w-full pt-1.5 border-t border-[#1e3d63]/80 shrink-0">
            {(showAssignHotbarBtn || showUseBtn || showEquipBtn) && (
              <div className="flex items-center gap-1.5 w-full">
                {showAssignHotbarBtn && (
                  <button
                    type="button"
                    data-testid="inventory-assign-hotbar-btn"
                    onClick={() => onAssignToHotbar(activeSelectedSlot.itemId)}
                    className={`flex-1 ${
                      isSheetMode ? 'min-h-[40px] text-[11px]' : 'min-h-[34px] text-[10px]'
                    } px-2.5 py-1 rounded-[7px] border font-bold cursor-pointer transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                      isInTargetHotbarSlot
                        ? 'bg-[#064e3b] border-[#34d399] text-[#a7f3d0]'
                        : 'bg-[#0284c7] hover:bg-[#0369a1] border-[#7dd3fc] text-white'
                    }`}
                  >
                    <Check className="w-3 h-3 shrink-0" />
                    <span>
                      {isInTargetHotbarSlot
                        ? `In Slot #${activeAssignedSlotNum}`
                        : activeAssignedSlotNum !== null
                          ? `Move to #${targetHotbarIdx + 1}`
                          : `Equip Slot #${targetHotbarIdx + 1}`}
                    </span>
                  </button>
                )}

                {showUseBtn && (
                  <button
                    type="button"
                    data-testid="use-consumable-btn"
                    onClick={() => {
                      onUseConsumable(activeSelectedDef.id);
                      onCloseAfterUse();
                    }}
                    className={`flex-1 pixel-btn pixel-btn-emerald ${
                      isSheetMode ? '!min-h-[40px] !text-[11px]' : '!min-h-[34px] !text-[10px]'
                    } !py-1 !px-2.5 whitespace-nowrap`}
                  >
                    Use
                  </button>
                )}

                {showEquipBtn && (
                  <button
                    type="button"
                    data-testid="wardrobe-info-equip-btn"
                    onClick={() => {
                      onEquipWearable(activeSelectedSlot.itemId);
                      if (activeWardrobeCat === 'bait' && !activeIsEquippedInWardrobe) {
                        onAfterEquipBait?.();
                      }
                    }}
                    className={`flex-1 pixel-btn ${
                      isSheetMode ? '!min-h-[40px] !text-[11px]' : '!min-h-[34px] !text-[10px]'
                    } !py-1 !px-3 whitespace-nowrap ${
                      activeIsEquippedInWardrobe ? 'pixel-btn-gold' : 'pixel-btn-primary'
                    }`}
                  >
                    {activeIsEquippedInWardrobe ? 'Unequip' : 'Equip'}
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 w-full">
              <button
                type="button"
                data-testid="inventory-drop-item-btn"
                disabled={isUndroppable}
                onClick={() => {
                  onDropItem(activeSelectedSlot);
                  if (isSheetMode) onCloseSheet?.();
                }}
                title={
                  isUndroppable
                    ? `${activeSelectedDef.name} cannot be dropped`
                    : `Drop ${activeSelectedSlot.qty}× ${activeSelectedDef.name} into the world`
                }
                className={`flex-1 ${
                  isSheetMode ? 'min-h-[38px] text-[11px]' : 'min-h-[32px] text-[10px]'
                } px-2.5 py-1 rounded-[7px] border font-bold cursor-pointer transition-colors bg-[#113255] hover:bg-[#194675] border-[#38bdf8]/80 text-[#e0f2fe] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap`}
              >
                Drop
              </button>

              {role === 'admin' && (
                <button
                  type="button"
                  data-testid="inventory-admin-delete-slot-btn"
                  onClick={() => {
                    onAdminDeleteSlot(activeSelectedSlot);
                    if (isSheetMode) onCloseSheet?.();
                  }}
                  title={`Admin: Delete selected ${activeSelectedDef.name} slot`}
                  className={`flex-1 ${
                    isSheetMode ? 'min-h-[38px] text-[11px]' : 'min-h-[32px] text-[10px]'
                  } px-2.5 py-1 rounded-[7px] border font-bold cursor-pointer transition-colors bg-[#5c1111] hover:bg-[#7f1d1d] border-[#f87171]/80 text-[#ffe4e6] whitespace-nowrap`}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-center px-2 select-none">
          <div className="flex items-center gap-1.5 text-[11px] text-[#7dd3fc] font-bold">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              {invView === 'wardrobe'
                ? 'Tap any Worn Socket or Gear Slot to inspect'
                : 'Tap any item for its Field-Guide Passport'}
            </span>
          </div>
          <span className="text-[10px] text-[#7ea6cc]">
            {invView === 'wardrobe'
              ? 'Double-tap a gear slot to Equip/Unequip immediately.'
              : 'Double-tap to quick-assign · Star ★ to pin favorites to the top.'}
          </span>
        </div>
      )}
    </div>
  );
};

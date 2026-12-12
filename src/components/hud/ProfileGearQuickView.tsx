import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Link2, X } from 'lucide-react';
import { getItemDef } from '../../game/catalog.ts';
import type { InventorySlot, UserRole } from '../../game/network.ts';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import { paginateItems } from '../hub/hubLogic.ts';
import {
  getEquipmentQuickViewState,
  getOwnedItemsForQuickAssignSlot,
  resolveSafeSelectedGearSlot,
  type GearQuickViewSlotKey,
  type GearSlotSummary,
} from './profileWindowLogic.ts';

export interface ProfileGearQuickViewProps {
  role: UserRole;
  isPortrait: boolean;
  compactSideView?: boolean;
  singleFrame?: boolean;
  compactLandscape?: boolean;
  assignPageSize?: number;
  equipped: EquippedWearables;
  inventory: InventorySlot[];
  onEquipWearable: (itemId: number) => void;
}

/**
 * Crisp 16x16 pixel-art empty equipment crests so unoccupied sockets feel like
 * purposeful RPG gear bays rather than blank placeholder boxes.
 */
const GearSlotCrestSvg: React.FC<{ slot: GearQuickViewSlotKey; isAdmin: boolean }> = ({
  slot,
  isAdmin,
}) => {
  const dark = isAdmin ? '#1a0a10' : '#061121';
  const mid = isAdmin ? '#6b4226' : '#1e426c';
  const light = isAdmin ? '#c8923a' : '#3d74ad';
  const glint = isAdmin ? '#fde68a' : '#7dd3fc';

  switch (slot) {
    case 'head':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="2" y="10" width="12" height="3" fill={dark} />
          <rect x="2" y="5" width="3" height="6" fill={dark} />
          <rect x="6" y="3" width="4" height="8" fill={dark} />
          <rect x="11" y="5" width="3" height="6" fill={dark} />
          <rect x="3" y="6" width="2" height="4" fill={mid} />
          <rect x="7" y="4" width="2" height="6" fill={light} />
          <rect x="11" y="6" width="2" height="4" fill={mid} />
          <rect x="3" y="10" width="10" height="2" fill={light} />
          <rect x="7" y="8" width="2" height="2" fill={glint} />
        </svg>
      );
    case 'face':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="1" y="5" width="14" height="6" fill={dark} />
          <rect x="2" y="6" width="12" height="1" fill={light} />
          <rect x="2" y="7" width="5" height="3" fill={mid} />
          <rect x="9" y="7" width="5" height="3" fill={mid} />
          <rect x="7" y="7" width="2" height="2" fill={light} />
          <rect x="3" y="7" width="3" height="2" fill={glint} opacity="0.7" />
          <rect x="10" y="7" width="3" height="2" fill={glint} opacity="0.7" />
        </svg>
      );
    case 'torso':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="2" y="2" width="4" height="4" fill={dark} />
          <rect x="10" y="2" width="4" height="4" fill={dark} />
          <rect x="3" y="3" width="10" height="11" fill={dark} />
          <rect x="3" y="3" width="2" height="3" fill={light} />
          <rect x="11" y="3" width="2" height="3" fill={mid} />
          <rect x="4" y="5" width="8" height="8" fill={mid} />
          <rect x="4" y="5" width="8" height="1" fill={light} />
          <rect x="7" y="7" width="2" height="3" fill={glint} />
        </svg>
      );
    case 'back':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="1" y="3" width="6" height="9" fill={dark} />
          <rect x="9" y="3" width="6" height="9" fill={dark} />
          <rect x="6" y="5" width="4" height="7" fill={dark} />
          <rect x="2" y="4" width="4" height="3" fill={light} />
          <rect x="3" y="7" width="3" height="4" fill={mid} />
          <rect x="10" y="4" width="4" height="3" fill={light} />
          <rect x="10" y="7" width="3" height="4" fill={mid} />
          <rect x="7" y="6" width="2" height="4" fill={glint} />
        </svg>
      );
    case 'hand':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="8" y="2" width="5" height="5" fill={dark} />
          <rect x="6" y="5" width="5" height="5" fill={dark} />
          <rect x="3" y="9" width="5" height="5" fill={dark} />
          <rect x="9" y="3" width="3" height="3" fill={glint} />
          <rect x="7" y="6" width="3" height="3" fill={light} />
          <rect x="4" y="10" width="3" height="3" fill={mid} />
        </svg>
      );
    case 'legs':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="3" y="2" width="10" height="4" fill={dark} />
          <rect x="3" y="6" width="4" height="8" fill={dark} />
          <rect x="9" y="6" width="4" height="8" fill={dark} />
          <rect x="4" y="3" width="8" height="2" fill={light} />
          <rect x="4" y="6" width="2" height="7" fill={mid} />
          <rect x="10" y="6" width="2" height="7" fill={mid} />
          <rect x="7" y="3" width="2" height="2" fill={glint} />
        </svg>
      );
    case 'feet':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="2" y="4" width="5" height="9" fill={dark} />
          <rect x="2" y="10" width="7" height="3" fill={dark} />
          <rect x="9" y="5" width="5" height="8" fill={dark} />
          <rect x="9" y="10" width="6" height="3" fill={dark} />
          <rect x="3" y="5" width="3" height="5" fill={mid} />
          <rect x="3" y="10" width="5" height="2" fill={light} />
          <rect x="10" y="6" width="3" height="4" fill={mid} />
          <rect x="10" y="10" width="4" height="2" fill={light} />
        </svg>
      );
    case 'aura':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="7" y="1" width="2" height="14" fill={dark} />
          <rect x="1" y="7" width="14" height="2" fill={dark} />
          <rect x="4" y="4" width="8" height="8" fill={dark} />
          <rect x="7" y="2" width="2" height="12" fill={light} />
          <rect x="2" y="7" width="12" height="2" fill={light} />
          <rect x="5" y="5" width="6" height="6" fill={mid} />
          <rect x="7" y="7" width="2" height="2" fill={glint} />
        </svg>
      );
    case 'bait':
      return (
        <svg viewBox="0 0 16 16" className="w-6 h-6 pixelated" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="7" y="2" width="2" height="7" fill="#061420" />
          <rect x="4" y="8" width="6" height="5" fill="#061420" />
          <rect x="8" y="3" width="1" height="6" fill="#22d3ee" />
          <rect x="5" y="9" width="4" height="3" fill="#0e7490" />
          <rect x="5" y="10" width="2" height="1" fill="#67e8f9" />
          <rect x="10" y="8" width="2" height="2" fill="#a5f3fc" />
        </svg>
      );
  }
};

export const ProfileGearQuickView: React.FC<ProfileGearQuickViewProps> = ({
  role,
  isPortrait,
  compactSideView = false,
  singleFrame = false,
  compactLandscape = false,
  assignPageSize = 4,
  equipped,
  inventory,
  onEquipWearable,
}) => {
  const isAdmin = role === 'admin';
  const useCompactGrid = isPortrait || compactSideView;
  const [rawSelectedSlot, setRawSelectedSlot] = useState<GearQuickViewSlotKey | null>(null);
  const [assignPage, setAssignPage] = useState(1);

  const quickView = useMemo(
    () => getEquipmentQuickViewState(equipped, inventory),
    [equipped, inventory]
  );

  const selectedSlot = resolveSafeSelectedGearSlot(rawSelectedSlot, quickView.rodEquipped);

  useEffect(() => {
    if (rawSelectedSlot === 'bait' && !quickView.rodEquipped) {
      setRawSelectedSlot(null);
    }
  }, [rawSelectedSlot, quickView.rodEquipped]);

  const activeSlotSummary: GearSlotSummary | null = useMemo(() => {
    if (!selectedSlot) return null;
    if (selectedSlot === 'bait') return quickView.baitSlot;
    return quickView.slots.find((s) => s.key === selectedSlot) ?? null;
  }, [selectedSlot, quickView]);

  const matchingOwnedItems = useMemo(() => {
    if (!selectedSlot) return [];
    return getOwnedItemsForQuickAssignSlot(selectedSlot, inventory);
  }, [selectedSlot, inventory]);

  const assignPaginated = useMemo(
    () => paginateItems(matchingOwnedItems, assignPage, assignPageSize),
    [matchingOwnedItems, assignPage, assignPageSize]
  );

  useEffect(() => {
    if (assignPaginated.page !== assignPage) {
      setAssignPage(assignPaginated.page);
    }
  }, [assignPaginated.page, assignPage]);

  const equippedBaitStackQty = useMemo(() => {
    const baitId = quickView.baitSlot?.equippedItemId;
    if (!baitId) return 0;
    return inventory.reduce((sum, s) => (s.itemId === baitId && s.qty > 0 ? sum + s.qty : sum), 0);
  }, [quickView.baitSlot?.equippedItemId, inventory]);

  const handleToggleSlot = (key: GearQuickViewSlotKey) => {
    setAssignPage(1);
    setRawSelectedSlot((prev) => (prev === key ? null : key));
  };

  const renderSlotButton = (
    slot: GearSlotSummary,
    options?: { isLinkedBait?: boolean; insideLinkedBay?: boolean }
  ) => {
    const isLinkedBait = Boolean(options?.isLinkedBait);
    const insideLinkedBay = Boolean(options?.insideLinkedBay);
    const isSelected = selectedSlot === slot.key;
    const itemDef = slot.equippedItemId ? getItemDef(slot.equippedItemId) : null;
    const occupied = Boolean(slot.equippedItemId && itemDef);

    const baseBg = isLinkedBait
      ? occupied
        ? 'bg-[#082436]/92 border-[#22d3ee]/70'
        : 'bg-[#061826]/86 border-[#0891b2]/50 border-dashed'
      : isAdmin
        ? occupied
          ? 'bg-[#2a121b]/92 border-[#f5b942]/65'
          : 'bg-[#180a10]/85 border-[#6b3c28]/55'
        : occupied
          ? 'bg-[#0c2340]/92 border-[#38bdf8]/60'
          : 'bg-[#071528]/85 border-[#214266]/65';

    const selectedRing = isLinkedBait
      ? 'ring-2 ring-[#67e8f9] border-[#67e8f9] shadow-[0_0_16px_rgba(34,211,238,0.38)]'
      : isAdmin
        ? 'ring-2 ring-[#fde047] border-[#fde047] shadow-[0_0_16px_rgba(245,185,66,0.35)]'
        : 'ring-2 ring-[#38bdf8] border-[#7dd3fc] shadow-[0_0_16px_rgba(56,189,248,0.34)]';

    const labelTone = isLinkedBait
      ? 'text-[#67e8f9]'
      : isAdmin
        ? occupied
          ? 'text-[#fde68a]'
          : 'text-[#d4a678]'
        : occupied
          ? 'text-[#7dd3fc]'
          : 'text-[#7ea4ca]';

    const itemNameTone = occupied
      ? 'text-[#f8fafc]'
      : isLinkedBait
        ? 'text-[#67e8f9]/65'
        : isAdmin
          ? 'text-[#b58a76]/70'
          : 'text-[#6f93b8]/70';

    return (
      <button
        key={slot.key}
        type="button"
        data-testid={`profile-gear-slot-${slot.key}`}
        data-occupied={occupied ? 'true' : 'false'}
        data-selected={isSelected ? 'true' : 'false'}
        aria-pressed={isSelected}
        aria-label={`${slot.label} slot${occupied && itemDef ? `: ${itemDef.name}` : ': Empty'}`}
        onClick={() => handleToggleSlot(slot.key)}
        className={`hub-press-btn group relative ${
          singleFrame
            ? compactLandscape
              ? 'min-h-[38px]'
              : 'min-h-[42px]'
            : 'min-h-[50px]'
        } ${
          insideLinkedBay ? 'flex-1 min-w-0' : 'w-full'
        } rounded-[9px] border ${
          insideLinkedBay && useCompactGrid ? 'px-1.5 py-1 gap-1.5' : 'px-2 py-1 gap-2'
        } flex items-center text-left transition-all duration-150 cursor-pointer hover:brightness-[1.09] focus-visible:outline-2 focus-visible:outline-offset-1 ${
          isAdmin ? 'focus-visible:outline-[#fde047]' : 'focus-visible:outline-[#38bdf8]'
        } ${baseBg} ${isSelected ? selectedRing : ''}`}
      >
        {/* Icon Well */}
        <span
          className={`relative ${
            insideLinkedBay && useCompactGrid ? 'w-7 h-7' : 'w-8 h-8'
          } rounded-[7px] shrink-0 flex items-center justify-center border ${
            isLinkedBait
              ? 'bg-[#04131e]/90 border-[#22d3ee]/40'
              : isAdmin
                ? 'bg-[#12070c]/90 border-[#f5b942]/30'
                : 'bg-[#05101f]/90 border-[#38bdf8]/28'
          }`}
        >
          {occupied && slot.equippedItemId && itemDef ? (
            <>
              <img
                src={getItemIconUrl(slot.equippedItemId)}
                alt={itemDef.name}
                className={`${
                  insideLinkedBay && useCompactGrid ? 'w-5 h-5' : 'w-6 h-6'
                } pixelated object-contain`}
                referrerPolicy="no-referrer"
              />
              {isLinkedBait && equippedBaitStackQty > 0 && (
                <span className="absolute -bottom-0.5 -right-0.5 px-1 rounded-[4px] bg-[#04131e]/95 border border-[#22d3ee]/60 text-[8px] font-mono-num font-bold text-[#a5f3fc] leading-[1.2]">
                  x{equippedBaitStackQty}
                </span>
              )}
            </>
          ) : (
            <GearSlotCrestSvg slot={slot.key} isAdmin={isAdmin} />
          )}
        </span>

        {/* Slot Label & Worn Item Name */}
        <span className="min-w-0 flex-1 flex flex-col gap-0.5">
          <span className="flex items-center justify-between gap-1">
            <span className={`text-[9.5px] font-bold uppercase tracking-wider leading-none ${labelTone}`}>
              {slot.label}
            </span>
            {slot.ownedCount > 0 && (
              <span
                className={`text-[9px] font-mono-num font-semibold leading-none ${
                  isLinkedBait
                    ? 'text-[#67e8f9]/85'
                    : isAdmin
                      ? 'text-[#fde68a]/75'
                      : 'text-[#93c5fd]/80'
                }`}
              >
                {slot.ownedCount}
              </span>
            )}
          </span>
          <span className={`text-[11px] font-semibold truncate leading-tight ${itemNameTone}`}>
            {occupied && itemDef
              ? itemDef.name
              : isLinkedBait
                ? 'Assign Bait'
                : 'Empty'}
          </span>
        </span>
      </button>
    );
  };

  // Arrange core slots: when a Fishing Rod is equipped, fuse Hand + linked Bait into a
  // single visually bridged bay (`col-span-2`) inside a balanced 3x3 Landscape / 2-col Portrait grid.
  const orderedCoreSlots = useMemo(() => {
    const byKey = new Map(quickView.slots.map((s) => [s.key, s]));
    return {
      head: byKey.get('head')!,
      face: byKey.get('face')!,
      torso: byKey.get('torso')!,
      back: byKey.get('back')!,
      hand: byKey.get('hand')!,
      legs: byKey.get('legs')!,
      feet: byKey.get('feet')!,
      aura: byKey.get('aura')!,
    };
  }, [quickView.slots]);

  const activeEquippedItemId = activeSlotSummary?.equippedItemId ?? null;
  const activeEquippedDef = activeEquippedItemId ? getItemDef(activeEquippedItemId) : null;

  const hideSlotGridWhenAssignOpen = singleFrame && compactLandscape && Boolean(selectedSlot);

  return (
    <div
      data-testid="profile-gear-quick-view"
      className={`flex flex-col gap-2 min-h-0 flex-1 ${
        singleFrame ? 'overflow-hidden justify-between' : 'overflow-y-auto pr-0.5'
      } hud-subview-enter`}
    >
      {/* Clean Header Line */}
      <div className="flex items-center justify-between px-0.5 text-[10.5px] shrink-0">
        <span
          className={`font-semibold tracking-wide ${
            isAdmin ? 'text-[#fde68a]' : 'text-[#bae6fd]'
          }`}
        >
          Equipment Quick View
        </span>
        <span
          className={`font-mono-num tabular-nums ${
            isAdmin ? 'text-[#d6a98a]' : 'text-[#8db2d6]'
          }`}
        >
          {quickView.wornCoreCount}/{quickView.totalCoreSlots} Equipped
          {quickView.rodEquipped ? ' · Bait Linked' : ''}
        </span>
      </div>

      {/* Equipment Sockets Grid */}
      {!hideSlotGridWhenAssignOpen && (
        quickView.rodEquipped && quickView.baitSlot ? (
          <div
            data-testid="profile-gear-slots-grid"
            className={`grid gap-1.5 shrink-0 ${
              singleFrame && compactLandscape
                ? 'grid-cols-4'
                : useCompactGrid
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
            }`}
          >
            {renderSlotButton(orderedCoreSlots.head)}
            {renderSlotButton(orderedCoreSlots.face)}
            {renderSlotButton(orderedCoreSlots.torso)}
            {renderSlotButton(orderedCoreSlots.back)}

            {/* Visually Connected Hand (Fishing Rod) <-> Conditional Bait Attachment Bay */}
            <div
              data-testid="profile-gear-rod-bait-bay"
              className="col-span-2 rounded-[10px] p-1 border border-[#22d3ee]/45 bg-gradient-to-r from-[#071e34]/90 via-[#07263c]/88 to-[#062235]/90 flex items-center gap-1 shadow-[inset_0_1px_0_rgba(165,243,252,0.16)]"
            >
              {renderSlotButton(orderedCoreSlots.hand, { insideLinkedBay: true })}

              {/* Glowing Aquatic Connector Bridge between Hand Rod and Linked Bait */}
              <div
                data-testid="profile-gear-bait-connector"
                aria-hidden="true"
                className="shrink-0 flex flex-col items-center justify-center px-0.5 pw-bait-link-enter"
              >
                <div className="flex items-center">
                  <span className="w-1 h-[2px] bg-[#22d3ee]/80 rounded-full" />
                  <span className="w-5 h-5 rounded-full bg-[#06283d] border border-[#22d3ee]/75 flex items-center justify-center text-[#67e8f9] shadow-[0_0_8px_rgba(34,211,238,0.45)]">
                    <Link2 className="w-2.5 h-2.5" />
                  </span>
                  <span className="w-1 h-[2px] bg-[#22d3ee]/80 rounded-full" />
                </div>
                <span className="text-[7.5px] font-bold uppercase tracking-wider text-[#67e8f9]/90 mt-0.5 leading-none">
                  Rig
                </span>
              </div>

              <div className="flex-1 min-w-0 pw-bait-link-enter">
                {renderSlotButton(quickView.baitSlot, {
                  isLinkedBait: true,
                  insideLinkedBay: true,
                })}
              </div>
            </div>

            {renderSlotButton(orderedCoreSlots.legs)}
            {renderSlotButton(orderedCoreSlots.feet)}
            <div className={useCompactGrid ? 'col-span-2' : ''}>
              {renderSlotButton(orderedCoreSlots.aura)}
            </div>
          </div>
        ) : (
          <div
            data-testid="profile-gear-slots-grid"
            className={`grid gap-1.5 shrink-0 ${
              singleFrame && compactLandscape
                ? 'grid-cols-4'
                : useCompactGrid
                  ? 'grid-cols-2'
                  : 'grid-cols-4'
            }`}
          >
            {quickView.slots.map((slot) => renderSlotButton(slot))}
          </div>
        )
      )}

      {/* Quick-Assign Inline Drawer (Appears on Slot Tap) */}
      {selectedSlot && activeSlotSummary ? (
        <div
          key={`qa-${selectedSlot}`}
          data-testid="profile-gear-quick-assign"
          data-slot={selectedSlot}
          className={`pw-quick-assign-enter rounded-[10px] border p-2.5 flex flex-col gap-2 ${
            selectedSlot === 'bait'
              ? 'bg-[#051b2b]/95 border-[#22d3ee]/55'
              : isAdmin
                ? 'bg-[#1c0c13]/95 border-[#f5b942]/45'
                : 'bg-[#061428]/95 border-[#38bdf8]/45'
          }`}
        >
          {/* Tray Header + Current Worn Status */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <div className="min-w-0 flex items-center gap-2">
              <span
                className={`text-[11px] font-bold uppercase tracking-wider shrink-0 ${
                  selectedSlot === 'bait'
                    ? 'text-[#67e8f9]'
                    : isAdmin
                      ? 'text-[#fde68a]'
                      : 'text-[#7dd3fc]'
                }`}
              >
                {activeSlotSummary.label} Slot
              </span>
              <span className="text-[11px] text-white/35" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] font-semibold text-[#f1f5f9] truncate">
                {activeEquippedDef ? activeEquippedDef.name : 'Nothing Equipped'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {singleFrame && assignPaginated.totalPages > 1 && (
                <div className="flex items-center gap-1 mr-1">
                  <button
                    type="button"
                    aria-label="Previous owned items"
                    disabled={!assignPaginated.hasPrev}
                    onClick={() => setAssignPage((p) => Math.max(1, p - 1))}
                    className="hub-press-btn w-6 h-6 rounded border border-white/15 bg-white/5 text-[#bae6fd] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono-num text-[10px] text-[#96b7d8]">
                    {assignPaginated.page}/{assignPaginated.totalPages}
                  </span>
                  <button
                    type="button"
                    aria-label="Next owned items"
                    disabled={!assignPaginated.hasNext}
                    onClick={() => setAssignPage((p) => Math.min(assignPaginated.totalPages, p + 1))}
                    className="hub-press-btn w-6 h-6 rounded border border-white/15 bg-white/5 text-[#bae6fd] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {activeEquippedItemId !== null && (
                <button
                  type="button"
                  data-testid="profile-gear-quick-unequip"
                  onClick={() => onEquipWearable(activeEquippedItemId)}
                  className={`hub-press-btn px-2 py-1 rounded-[6px] border text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    isAdmin
                      ? 'border-[#f5b942]/55 bg-[#33171d] text-[#fde68a] hover:bg-[#472028]'
                      : 'border-[#f43f5e]/55 bg-[#2a101d] text-[#fda4af] hover:bg-[#3f162a]'
                  }`}
                >
                  Unequip
                </button>
              )}
              <button
                type="button"
                aria-label="Close quick assign"
                onClick={() => setRawSelectedSlot(null)}
                className="hub-press-btn w-6 h-6 rounded-full border border-white/15 bg-white/5 hover:bg-white/12 text-[#cbd5e1] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Slot-Filtered Owned Items Picker */}
          {matchingOwnedItems.length === 0 ? (
            <p className="text-[11px] text-[#94a3b8] py-1 px-0.5">
              {selectedSlot === 'bait'
                ? 'No fishing bait or lures owned in your backpack.'
                : `No owned ${activeSlotSummary.label.toLowerCase()} wearables in your backpack.`}
            </p>
          ) : (
            <div
              className={`grid gap-1.5 ${
                singleFrame
                  ? 'overflow-hidden'
                  : 'max-h-[144px] overflow-y-auto pr-0.5'
              } ${
                useCompactGrid && !compactLandscape ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {(singleFrame ? assignPaginated.pageItems : matchingOwnedItems).map((slot, idx) => {
                const def = getItemDef(slot.itemId);
                if (!def) return null;
                const isEquippedHere = activeEquippedItemId === slot.itemId;
                return (
                  <button
                    key={slot.rodInstanceId ?? `${slot.itemId}-${idx}`}
                    type="button"
                    data-testid={`profile-gear-assign-item-${slot.itemId}`}
                    onClick={() => onEquipWearable(slot.itemId)}
                    className={`hub-press-btn min-h-[40px] rounded-[8px] border px-2 py-1 flex items-center justify-between gap-2 text-left transition-all duration-150 cursor-pointer hover:brightness-[1.08] ${
                      isEquippedHere
                        ? selectedSlot === 'bait'
                          ? 'bg-[#0a3247]/95 border-[#22d3ee] text-[#ecfeff]'
                          : isAdmin
                            ? 'bg-[#3b1c20]/95 border-[#fde047] text-[#fef9c3]'
                            : 'bg-[#0e365c]/95 border-[#38bdf8] text-[#f0f9ff]'
                        : isAdmin
                          ? 'bg-[#14080e]/90 border-[#6b3c28]/55 text-[#f3e8d8]'
                          : 'bg-[#08192e]/90 border-[#214266]/70 text-[#e2eefb]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <img
                        src={getItemIconUrl(slot.itemId)}
                        alt={def.name}
                        className="w-6 h-6 pixelated shrink-0 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <span className="min-w-0 flex flex-col">
                        <span className="text-[11px] font-bold truncate leading-tight">
                          {def.name}
                        </span>
                        <span className="text-[9.5px] font-mono-num text-white/60 leading-tight">
                          {selectedSlot === 'bait'
                            ? `x${slot.qty} owned`
                            : typeof slot.rodHandlingQuality === 'number'
                              ? `Handling Lv.${slot.rodHandlingQuality}`
                              : slot.qty > 1
                                ? `x${slot.qty}`
                                : activeSlotSummary.label}
                        </span>
                      </span>
                    </span>

                    <span
                      className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold whitespace-nowrap shrink-0 ${
                        isEquippedHere
                          ? selectedSlot === 'bait'
                            ? 'bg-[#164e63] text-[#67e8f9] border border-[#22d3ee]/60'
                            : isAdmin
                              ? 'bg-[#52300b] text-[#fde047] border border-[#f5b942]/70'
                              : 'bg-[#0c4a6e] text-[#7dd3fc] border border-[#38bdf8]/60'
                          : 'bg-white/8 text-white/85 border border-white/15'
                      }`}
                    >
                      {isEquippedHere ? 'Worn' : 'Equip'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p
          className={`text-[10.5px] px-0.5 shrink-0 ${
            isAdmin ? 'text-[#c99d80]/80' : 'text-[#7ea4ca]/85'
          }`}
        >
          Tap any equipment slot above to inspect or quick-assign an item.
        </p>
      )}
    </div>
  );
};

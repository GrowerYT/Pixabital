import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getItemDef } from '../../game/catalog.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl, type EquippedWearables } from '../../game/pixelArt.ts';
import {
  drawMannequinPedestal,
  drawModularCharacter,
  onWingSpriteSheetReady,
  PLAYER_LOGICAL_H,
  PLAYER_LOGICAL_W,
} from '../../game/playerSpriteHD.ts';
import {
  getWardrobeSlotForItem,
  isWardrobeItem,
  WARDROBE_EQUIP_CATEGORIES,
} from '../../game/rules.ts';
import {
  normalizeMannequinSlotKey,
  normalizeMannequinSlots,
  type MannequinRecord,
  type MannequinSlotKey,
} from '../../game/worldGen.ts';

interface MannequinModalProps {
  mannequin: MannequinRecord;
  worldOwnerId: string | null;
  playerId: string;
  isAdminBypass?: boolean;
  inventory: InventorySlot[];
  onConfigure: (opts: {
    slotKey: MannequinSlotKey;
    action: 'equip' | 'unequip';
    invIndex?: number;
  }) => void;
  onClose?: () => void;
}

const MANNEQUIN_CATEGORIES: ReadonlyArray<{
  key: MannequinSlotKey;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  { key: 'head', label: 'Head', shortLabel: 'Head', desc: 'Helmets, crowns, hats & headgear' },
  { key: 'face', label: 'Face', shortLabel: 'Face', desc: 'Visors, masks, shades & eyewear' },
  { key: 'torso', label: 'Torso', shortLabel: 'Torso', desc: 'Armor plates, jackets, robes & shirts' },
  { key: 'back', label: 'Back', shortLabel: 'Back', desc: 'Wings, capes, jetpacks & back gear' },
  { key: 'hand', label: 'Hand', shortLabel: 'Hand', desc: 'Pickaxes, swords, rods & hand tools' },
  { key: 'legs', label: 'Legs', shortLabel: 'Legs', desc: 'Greaves, pants & leg armor' },
  { key: 'feet', label: 'Feet', shortLabel: 'Feet', desc: 'Boots, sabatons & footwear' },
  { key: 'aura', label: 'Aura', shortLabel: 'Aura', desc: 'Halos, energy fields & floating auras' },
];

function getMannequinSlotForItem(itemId: number): MannequinSlotKey | null {
  if (!isWardrobeItem(itemId)) return null;
  const raw = getWardrobeSlotForItem(itemId);
  if (!raw) return null;
  return normalizeMannequinSlotKey(raw);
}

/**
 * Crisp 16x16 pixel-art category crest for empty Mannequin wearable sockets.
 */
function MannequinSlotCrestArt({ slotKey }: { slotKey: MannequinSlotKey }) {
  const stroke = '#151b26';
  const hi = '#cbd5e1';
  const mid = '#94a3b8';
  const shade = '#64748b';
  const accent = '#38bdf8';

  return (
    <svg
      viewBox="0 0 16 16"
      className="w-6 h-6 pixelated shrink-0 opacity-85"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {slotKey === 'head' && (
        <>
          <rect x="2" y="5" width="12" height="8" fill={stroke} />
          <rect x="3" y="4" width="2" height="2" fill={stroke} />
          <rect x="7" y="3" width="2" height="3" fill={stroke} />
          <rect x="11" y="4" width="2" height="2" fill={stroke} />
          <rect x="3" y="6" width="10" height="5" fill={mid} />
          <rect x="3" y="5" width="2" height="2" fill={hi} />
          <rect x="7" y="4" width="2" height="3" fill={hi} />
          <rect x="11" y="5" width="2" height="2" fill={hi} />
          <rect x="3" y="10" width="10" height="2" fill={shade} />
          <rect x="7" y="7" width="2" height="2" fill={accent} />
        </>
      )}
      {slotKey === 'face' && (
        <>
          <rect x="1" y="5" width="14" height="6" fill={stroke} />
          <rect x="6" y="9" width="4" height="3" fill={stroke} />
          <rect x="2" y="6" width="12" height="4" fill={mid} />
          <rect x="3" y="7" width="4" height="2" fill={accent} />
          <rect x="9" y="7" width="4" height="2" fill={accent} />
          <rect x="3" y="7" width="2" height="1" fill="#e0f2fe" />
          <rect x="9" y="7" width="2" height="1" fill="#e0f2fe" />
        </>
      )}
      {slotKey === 'torso' && (
        <>
          <rect x="2" y="2" width="12" height="12" fill={stroke} />
          <rect x="1" y="3" width="3" height="5" fill={stroke} />
          <rect x="12" y="3" width="3" height="5" fill={stroke} />
          <rect x="2" y="4" width="2" height="3" fill={shade} />
          <rect x="12" y="4" width="2" height="3" fill={shade} />
          <rect x="4" y="3" width="8" height="10" fill={mid} />
          <rect x="6" y="3" width="4" height="2" fill={stroke} />
          <rect x="4" y="4" width="3" height="4" fill={hi} />
          <rect x="7" y="6" width="2" height="3" fill={accent} />
          <rect x="4" y="11" width="8" height="2" fill={shade} />
        </>
      )}
      {slotKey === 'back' && (
        <>
          <rect x="1" y="2" width="6" height="11" fill={stroke} />
          <rect x="9" y="2" width="6" height="11" fill={stroke} />
          <rect x="6" y="5" width="4" height="6" fill={stroke} />
          <rect x="2" y="3" width="4" height="8" fill={hi} />
          <rect x="3" y="5" width="3" height="7" fill={mid} />
          <rect x="10" y="3" width="4" height="8" fill={hi} />
          <rect x="10" y="5" width="3" height="7" fill={mid} />
          <rect x="7" y="6" width="2" height="4" fill={accent} />
        </>
      )}
      {slotKey === 'hand' && (
        <>
          <rect x="3" y="2" width="9" height="4" fill={stroke} />
          <rect x="4" y="3" width="7" height="2" fill={hi} />
          <rect x="6" y="5" width="3" height="9" fill={stroke} />
          <rect x="7" y="5" width="1" height="8" fill={accent} />
        </>
      )}
      {slotKey === 'legs' && (
        <>
          <rect x="3" y="2" width="10" height="5" fill={stroke} />
          <rect x="3" y="7" width="4" height="7" fill={stroke} />
          <rect x="9" y="7" width="4" height="7" fill={stroke} />
          <rect x="4" y="3" width="8" height="2" fill={shade} />
          <rect x="7" y="3" width="2" height="2" fill={accent} />
          <rect x="4" y="5" width="8" height="2" fill={mid} />
          <rect x="4" y="7" width="2" height="6" fill={mid} />
          <rect x="10" y="7" width="2" height="6" fill={mid} />
        </>
      )}
      {slotKey === 'feet' && (
        <>
          <rect x="2" y="3" width="5" height="7" fill={stroke} />
          <rect x="1" y="9" width="7" height="5" fill={stroke} />
          <rect x="9" y="3" width="5" height="7" fill={stroke} />
          <rect x="9" y="9" width="6" height="5" fill={stroke} />
          <rect x="3" y="4" width="3" height="6" fill={mid} />
          <rect x="2" y="10" width="5" height="2" fill={hi} />
          <rect x="2" y="12" width="5" height="1" fill={accent} />
          <rect x="10" y="4" width="3" height="6" fill={mid} />
          <rect x="10" y="10" width="4" height="2" fill={hi} />
          <rect x="10" y="12" width="4" height="1" fill={accent} />
        </>
      )}
      {slotKey === 'aura' && (
        <>
          <rect x="7" y="1" width="2" height="3" fill={accent} />
          <rect x="7" y="12" width="2" height="3" fill={accent} />
          <rect x="1" y="7" width="3" height="2" fill={accent} />
          <rect x="12" y="7" width="3" height="2" fill={accent} />
          <rect x="5" y="5" width="6" height="6" fill={stroke} />
          <rect x="6" y="6" width="4" height="4" fill={hi} />
          <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
        </>
      )}
    </svg>
  );
}

export const MannequinModal: React.FC<MannequinModalProps> = ({
  mannequin,
  worldOwnerId,
  playerId,
  isAdminBypass = false,
  inventory,
  onConfigure,
}) => {
  const [activeSlot, setActiveSlot] = useState<MannequinSlotKey>('head');
  const [wingLoadTick, setWingLoadTick] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const normalizedSlots = useMemo(
    () => normalizeMannequinSlots(mannequin.slots),
    [mannequin.slots]
  );

  const isOwner =
    isAdminBypass ||
    mannequin.ownerId === playerId ||
    worldOwnerId === playerId ||
    !mannequin.ownerId;

  useEffect(() => {
    onWingSpriteSheetReady(() => {
      setWingLoadTick((t) => t + 1);
    });
  }, []);

  // Build canonical EquippedWearables from the Mannequin's 8 slots
  const mannequinEquipped = useMemo<EquippedWearables>(
    () => ({
      head: normalizedSlots.head?.itemId,
      face: normalizedSlots.face?.itemId,
      torso: normalizedSlots.torso?.itemId,
      back: normalizedSlots.back?.itemId,
      hand: normalizedSlots.hand?.itemId,
      legs: normalizedSlots.legs?.itemId,
      feet: normalizedSlots.feet?.itemId,
      aura: normalizedSlots.aura?.itemId,
    }),
    [normalizedSlots]
  );

  // Render static stone-grey Default Player statue on its stepped stone pedestal
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = false;

    const pedestalCenterX = Math.round(cw * 0.5);
    const pedestalBottomY = ch - 8;

    // 1. Stepped stone pedestal base
    drawMannequinPedestal(ctx, pedestalCenterX, pedestalBottomY, 54, 11);

    // 2. Motionless stone-grey Default Player statue wearing equipped cosmetics
    const charDrawX = Math.round(pedestalCenterX - PLAYER_LOGICAL_W * 0.5);
    const charDrawY = Math.round(pedestalBottomY - 9 - PLAYER_LOGICAL_H);

    drawModularCharacter(ctx, charDrawX, charDrawY, {
      facing: 1,
      vx: 0,
      vy: 0,
      grounded: true,
      punching: false,
      placing: false,
      shirtColor: '#64748b',
      walkPhase: 0,
      nowMs: 0,
      punchProgress: 0,
      statueGrey: true,
      staticPose: true,
      equipped: mannequinEquipped,
    });
  }, [mannequinEquipped, wingLoadTick]);

  // Compatible items from player's inventory for the currently selected slot
  const compatibleItems = useMemo(() => {
    const list: Array<{ slot: InventorySlot; invIndex: number; targetSlot: MannequinSlotKey }> = [];
    inventory.forEach((slot, idx) => {
      if (!slot || slot.qty < 1) return;
      const itemSlot = getMannequinSlotForItem(slot.itemId);
      if (!itemSlot) return;
      if (itemSlot === activeSlot) {
        list.push({ slot, invIndex: idx, targetSlot: itemSlot });
      }
    });
    return list;
  }, [inventory, activeSlot]);

  const activeCategoryMeta =
    MANNEQUIN_CATEGORIES.find((c) => c.key === activeSlot) ?? MANNEQUIN_CATEGORIES[0];
  const equippedInActiveSlot = normalizedSlots[activeSlot];
  const equippedActiveDef = equippedInActiveSlot
    ? getItemDef(equippedInActiveSlot.itemId)
    : null;
  const totalEquippedCount = MANNEQUIN_CATEGORIES.filter((c) =>
    Boolean(normalizedSlots[c.key])
  ).length;

  return (
    <div
      data-testid="mannequin-modal"
      className="border-t border-[#2c537e]/60 pt-2.5 flex flex-col gap-2.5 select-none"
    >
      {/* Top Status Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-pixel text-[10px] text-[#38bdf8] tracking-wide uppercase">
            WEARABLE MANNEQUIN
          </span>
          <span className="px-1.5 py-0.5 rounded-[5px] bg-[#0c1d36] border border-[#36628f]/80 text-[10px] font-mono-num font-bold text-[#7dd3fc]">
            {totalEquippedCount} / 8 WORN
          </span>
        </div>
        <span className="text-[10px] text-[#96b7d8] font-semibold truncate">
          Owner: <strong className="text-[#ecf6ff]">{mannequin.ownerName || 'Owner'}</strong>
        </span>
      </div>

      {/* Fixed-Scale Statue Showcase + 8 Modular Wearable Category Sockets */}
      <div className="hud-subpanel p-2.5 flex items-center gap-3">
        {/* Left: Fixed-Scale 116x132 Statue Preview on Pedestal */}
        <div className="w-[116px] h-[132px] shrink-0 rounded-[8px] bg-[#060f1e] border-2 border-[#2c537e] flex flex-col items-center justify-center relative overflow-hidden shadow-inner">
          <canvas
            ref={canvasRef}
            width={116}
            height={132}
            data-testid="mannequin-preview-canvas"
            className="w-[116px] h-[132px] pixelated shrink-0 pointer-events-none"
          />
          <span className="absolute bottom-1 left-1.5 right-1.5 text-center text-[8px] font-mono-num font-bold uppercase tracking-wider text-[#94a3b8]/90 pointer-events-none">
            STATIC STATUE
          </span>
        </div>

        {/* Right: 8 Modular Wearable Category Slots (2x4 fixed grid) */}
        <div className="flex-1 min-w-0 grid grid-cols-4 gap-1.5">
          {MANNEQUIN_CATEGORIES.map(({ key, shortLabel }) => {
            const slotItem = normalizedSlots[key];
            const itemDef = slotItem ? getItemDef(slotItem.itemId) : null;
            const isSelected = activeSlot === key;

            return (
              <button
                key={key}
                type="button"
                data-testid={`mannequin-slot-${key}`}
                onClick={() => setActiveSlot(key)}
                title={`${shortLabel}: ${itemDef ? itemDef.name : 'Empty Slot'}`}
                className={`h-[62px] rounded-[7px] p-1 flex flex-col items-center justify-between transition-colors cursor-pointer relative ${
                  isSelected
                    ? 'bg-[#0e2a4c] border-2 border-[#38bdf8] shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                    : slotItem
                      ? 'bg-[#0a1d37] border border-[#38bdf8]/60 hover:border-[#38bdf8]'
                      : 'bg-[#071326]/90 border border-[#234367] hover:border-[#36628f]'
                }`}
              >
                <span
                  className={`text-[8px] font-pixel uppercase tracking-tight leading-none ${
                    isSelected
                      ? 'text-[#7dd3fc]'
                      : slotItem
                        ? 'text-[#bae6fd]'
                        : 'text-[#8ab0d4]'
                  }`}
                >
                  {shortLabel}
                </span>

                <div className="w-8 h-8 flex items-center justify-center shrink-0">
                  {slotItem ? (
                    <img
                      src={getItemIconUrl(slotItem.itemId)}
                      alt={itemDef?.name ?? 'Equipped'}
                      className="w-7 h-7 object-contain pixelated"
                      draggable={false}
                    />
                  ) : (
                    <MannequinSlotCrestArt slotKey={key} />
                  )}
                </div>

                <span
                  className={`w-full truncate text-center text-[8px] font-bold leading-none ${
                    slotItem ? 'text-[#fde68a]' : 'text-[#5b7fa3]'
                  }`}
                >
                  {itemDef ? itemDef.name : 'Empty'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Category Slot Inspector & Unequip / Assign Controls */}
      <div
        data-testid="mannequin-active-slot-panel"
        className="hud-subpanel p-2.5 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="font-pixel text-[10px] text-[#7dd3fc]">
              {activeCategoryMeta.label.toUpperCase()} SLOT
            </span>
            <span className="text-[10px] text-[#96b7d8] truncate">
              {activeCategoryMeta.desc}
            </span>
          </div>

          {equippedInActiveSlot && isOwner && (
            <button
              type="button"
              data-testid={`mannequin-unequip-${activeSlot}`}
              onClick={() =>
                onConfigure({
                  slotKey: activeSlot,
                  action: 'unequip',
                })
              }
              className="pixel-btn pixel-btn-danger !px-2.5 !py-1 !text-[10px] shrink-0"
            >
              Unequip
            </button>
          )}
        </div>

        {/* Currently Stored Item in Active Slot */}
        {equippedInActiveSlot ? (
          <div className="pixel-slot p-2 flex items-center justify-between gap-2.5 bg-[#08182e] border-[#38bdf8]/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={getItemIconUrl(equippedInActiveSlot.itemId)}
                alt={equippedActiveDef?.name ?? 'Wearable'}
                className="w-8 h-8 object-contain pixelated shrink-0 rounded-[6px] bg-[#050d1a] p-1 border border-[#2c537e]"
                draggable={false}
              />
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-[#ecf6ff] truncate">
                  {equippedActiveDef?.name ?? `Item #${equippedInActiveSlot.itemId}`}
                </span>
                <span className="text-[10px] text-[#6ee7b7] font-semibold">
                  Displayed on Mannequin · 1 Stored
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-2.5 py-1.5 rounded-[6px] bg-[#061020] border border-[#1e3a5f] text-[10px] text-[#8ab0d4]">
            No {activeCategoryMeta.shortLabel.toLowerCase()} item assigned.
            {isOwner ? ' Select a matching wearable below to dress the statue.' : ''}
          </div>
        )}

        {/* Owner Inventory Picker for Active Wearable Category */}
        {isOwner ? (
          <div className="flex flex-col gap-1.5 pt-1 border-t border-[#1e3a5f]/70">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-[#bae6fd]">
                Your {activeCategoryMeta.shortLabel} Wearables ({compatibleItems.length})
              </span>
              <span className="text-[#8ab0d4]">Tap item to assign</span>
            </div>

            {compatibleItems.length === 0 ? (
              <div className="py-3 text-center text-[11px] text-[#8ab0d4] bg-[#060f1e]/70 rounded-[6px] border border-dashed border-[#234367]">
                No {activeCategoryMeta.shortLabel.toLowerCase()} items in your inventory.
              </div>
            ) : (
              <div
                data-testid="mannequin-picker-grid"
                className="grid grid-cols-5 gap-1.5 max-h-32 overflow-y-auto pr-0.5"
              >
                {compatibleItems.map(({ slot, invIndex, targetSlot }) => {
                  const def = getItemDef(slot.itemId);
                  return (
                    <button
                      key={`${slot.itemId}-${invIndex}`}
                      type="button"
                      data-testid={`mannequin-pick-item-${slot.itemId}`}
                      onClick={() =>
                        onConfigure({
                          slotKey: targetSlot,
                          action: 'equip',
                          invIndex,
                        })
                      }
                      title={`Assign ${def?.name ?? 'Wearable'}`}
                      className="pixel-slot p-1.5 flex flex-col items-center gap-1 hover:!border-[#38bdf8] transition-colors cursor-pointer"
                    >
                      <div className="relative w-7 h-7 flex items-center justify-center">
                        <img
                          src={getItemIconUrl(slot.itemId)}
                          alt={def?.name ?? ''}
                          className="w-7 h-7 object-contain pixelated"
                          draggable={false}
                        />
                        {slot.qty > 1 && (
                          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#06101f]/95 border border-[#2c537e] text-[8px] font-mono-num font-bold text-[#7dd3fc]">
                            {slot.qty}
                          </span>
                        )}
                      </div>
                      <span className="text-[8px] font-semibold text-[#ecf6ff] truncate w-full text-center">
                        {def?.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="text-[10px] text-[#96b7d8] italic">
            Only {mannequin.ownerName || 'the World Owner'} can change this Mannequin&apos;s outfit.
          </div>
        )}
      </div>
    </div>
  );
};

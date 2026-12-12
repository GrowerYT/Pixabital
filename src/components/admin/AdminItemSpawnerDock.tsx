import React from 'react';
import type { ItemDefinition } from '../../game/catalog.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import type { WorldEntityDescriptor } from '../../game/network.ts';
import {
  canSpawnAndEquip,
  SPAWN_QTY_PRESETS,
} from './adminDirectory.ts';
import {
  PackagePlus,
  Sparkles,
  Sliders,
  Paintbrush,
  Wand2,
  Trash2,
} from 'lucide-react';

export type AdminSpawnerDockMode = 'bar' | 'sidebar' | 'sheet';

export interface AdminItemSpawnerDockProps {
  item: ItemDefinition | null;
  mode?: AdminSpawnerDockMode;
  spawnQty: number;
  onChangeSpawnQty: (qty: number) => void;
  targetPlayerId: string;
  onChangeTargetPlayerId: (id: string) => void;
  onlinePlayers: WorldEntityDescriptor[];
  selfPlayerId?: string;
  onSpawnItem: (item: ItemDefinition, qty: number, equipAfterGrant: boolean) => void;
  onSetBrush: (item: ItemDefinition) => void;
  onOpenInspector: (item: ItemDefinition) => void;
  onOpenTextureStudio: (item: ItemDefinition) => void;
  onDeleteSlot: (item: ItemDefinition) => void;
}

export const AdminItemSpawnerDock: React.FC<AdminItemSpawnerDockProps> = ({
  item,
  mode = 'bar',
  spawnQty,
  onChangeSpawnQty,
  targetPlayerId,
  onChangeTargetPlayerId,
  onlinePlayers,
  selfPlayerId,
  onSpawnItem,
  onSetBrush,
  onOpenInspector,
  onOpenTextureStudio,
  onDeleteSlot,
}) => {
  if (!item) {
    if (mode === 'sidebar') {
      return (
        <aside
          data-testid="admin-spawner-dock"
          data-dock-mode="sidebar"
          className="w-[264px] shrink-0 bg-[#0c182f]/95 border-l border-[#2c537e] p-3.5 flex flex-col justify-center items-center text-center gap-2.5 text-[#96b7d8]"
        >
          <div className="w-11 h-11 rounded-[10px] bg-[#071122] border border-[#25446b] flex items-center justify-center text-[#38bdf8]/75">
            <PackagePlus size={20} />
          </div>
          <div className="text-xs font-bold text-[#ecf6ff]">Item Spawner &amp; Tools</div>
          <p className="text-[11px] leading-relaxed text-[#96b7d8]">
            Select any catalog tile to configure quantity, spawn or equip immediately, or inspect its properties.
          </p>
          <div className="px-2.5 py-1 rounded-[6px] bg-[#071122] border border-[#25446b] font-mono tabular-nums text-[10px] text-[#7dd3fc]">
            Double-click tile for instant spawn
          </div>
        </aside>
      );
    }

    return (
      <div
        data-testid="admin-spawner-dock"
        data-dock-mode={mode}
        className="px-3 py-2.5 bg-[#0c182f]/95 border-t border-[#2c537e] flex items-center justify-between gap-2 shrink-0 text-[11px] text-[#96b7d8]"
      >
        <span>Click any item to spawn with custom quantity, equip immediately, or edit properties.</span>
        <span className="font-mono tabular-nums text-[10px] text-[#7dd3fc] whitespace-nowrap shrink-0">
          Double-click tile for instant spawn
        </span>
      </div>
    );
  }

  const equippable = canSpawnAndEquip(item);
  const clampedQty = Math.max(1, Math.min(999, Math.floor(spawnQty || 1)));
  const isTargetingSelf = !targetPlayerId || targetPlayerId === selfPlayerId;

  // =========================================================================
  // LANDSCAPE MASTER-DETAIL SIDEBAR RAIL
  // =========================================================================
  if (mode === 'sidebar') {
    return (
      <aside
        data-testid="admin-spawner-dock"
        data-dock-mode="sidebar"
        className="w-[264px] shrink-0 bg-[#0c182f]/98 border-l border-[#38bdf8]/40 p-3 flex flex-col gap-3 overflow-y-auto"
      >
        {/* Item Identity Card */}
        <div className="p-2.5 rounded-[9px] bg-[#071122] border border-[#25446b] flex items-center gap-2.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#0e1c36] border border-[#2c537e] flex items-center justify-center shrink-0">
            <img
              src={getItemIconUrl(item.id)}
              alt={item.name}
              className="w-8 h-8 object-contain"
              style={{ imageRendering: 'pixelated' }}
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#ecf6ff] truncate">{item.name}</div>
            <div className="text-[10px] text-[#96b7d8] font-mono tabular-nums flex items-center gap-1 flex-wrap mt-0.5">
              <span>#{item.id}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize font-sans">{item.wearableSlot ?? item.category}</span>
            </div>
            {item.rarity && (
              <div className="text-[10px] capitalize font-semibold text-[#fde68a] mt-0.5">
                {item.rarity}
              </div>
            )}
          </div>
        </div>

        {/* Quantity Presets + Exact Input */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
            Spawn Quantity
          </span>
          <div className="grid grid-cols-4 gap-1 bg-[#071122] p-1 rounded-[7px] border border-[#25446b]">
            {SPAWN_QTY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                data-testid={`spawner-qty-preset-${preset}`}
                onClick={() => onChangeSpawnQty(preset)}
                className={`py-1 rounded-[5px] text-[10px] font-mono tabular-nums font-bold cursor-pointer transition-colors ${
                  clampedQty === preset
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#96b7d8] hover:text-[#ecf6ff] hover:bg-[#132548]'
                }`}
              >
                ×{preset}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between gap-2 text-[11px] text-[#96b7d8] font-semibold">
            <span>Exact Qty</span>
            <input
              type="number"
              data-testid="spawner-qty-input"
              aria-label="Spawn Quantity"
              min={1}
              max={999}
              value={clampedQty}
              onChange={(e) => {
                const raw = Number(e.target.value);
                onChangeSpawnQty(
                  Number.isFinite(raw) ? Math.max(1, Math.min(999, Math.floor(raw))) : 1
                );
              }}
              className="hud-input w-20 px-2 py-1 text-xs font-mono tabular-nums font-bold text-right"
            />
          </label>

          {onlinePlayers.length > 1 && (
            <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-[#96b7d8] pt-0.5">
              <span>Recipient</span>
              <select
                data-testid="spawner-target-select"
                aria-label="Spawn Target Player"
                value={targetPlayerId}
                onChange={(e) => onChangeTargetPlayerId(e.target.value)}
                className="hud-input w-full px-2 py-1.5 text-[11px] font-semibold"
              >
                <option value="">To: Self</option>
                {onlinePlayers
                  .filter((p) => p.entityId !== selfPlayerId)
                  .map((p) => (
                    <option key={p.entityId} value={p.entityId}>
                      To: {p.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>

        {/* Primary Spawn CTAs */}
        <div className="flex flex-col gap-1.5 pt-1 border-t border-[#25446b]">
          <button
            type="button"
            data-testid="spawner-grant-btn"
            onClick={() => onSpawnItem(item, clampedQty, false)}
            className="w-full py-2 px-3 rounded-[7px] text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PackagePlus size={14} />
            <span>Spawn ×{clampedQty}</span>
          </button>

          {equippable && (
            <button
              type="button"
              data-testid="spawner-equip-btn"
              onClick={() => onSpawnItem(item, 1, true)}
              className="w-full py-2 px-3 rounded-[7px] text-xs font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Spawn &amp; Equip</span>
            </button>
          )}
        </div>

        {/* Secondary Inspector / Studio / Brush Tools */}
        <div className="flex flex-col gap-1.5 pt-1 border-t border-[#25446b]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
            Item Tools
          </span>
          <button
            type="button"
            data-testid="spawner-inspect-btn"
            onClick={() => onOpenInspector(item)}
            className="w-full px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#ecf6ff] border border-[#2c537e] hover:border-[#38bdf8]/60 inline-flex items-center gap-2 cursor-pointer"
          >
            <Sliders size={13} className="text-[#38bdf8]" />
            <span>Edit Properties</span>
          </button>

          <button
            type="button"
            data-testid="spawner-texture-btn"
            onClick={() => onOpenTextureStudio(item)}
            className="w-full px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#fde68a] border border-[#f5b942]/50 hover:border-[#f5b942] inline-flex items-center gap-2 cursor-pointer"
          >
            <Paintbrush size={13} />
            <span>Edit Texture</span>
          </button>

          <button
            type="button"
            data-testid="spawner-brush-btn"
            onClick={() => onSetBrush(item)}
            className="w-full px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#7dd3fc] border border-[#2c537e] hover:border-[#38bdf8]/60 inline-flex items-center gap-2 cursor-pointer"
          >
            <Wand2 size={13} />
            <span>SysEdit Brush</span>
          </button>

          {isTargetingSelf && (
            <button
              type="button"
              data-testid="spawner-delete-slot-btn"
              onClick={() => onDeleteSlot(item)}
              title="Delete this item's slot from your inventory"
              className="w-full px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#f87171]/14 hover:bg-[#f87171]/26 text-[#fca5a5] border border-[#f87171]/45 inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Delete Inventory Slot</span>
            </button>
          )}
        </div>
      </aside>
    );
  }

  // =========================================================================
  // PORTRAIT DRILL-DOWN SHEET BODY
  // =========================================================================
  if (mode === 'sheet') {
    return (
      <div
        data-testid="admin-spawner-dock"
        data-dock-mode="sheet"
        className="p-3 flex flex-col gap-3"
      >
        {/* Presets + Exact Quantity */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-4 gap-1.5 bg-[#071122] p-1 rounded-[8px] border border-[#25446b]">
            {SPAWN_QTY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                data-testid={`spawner-qty-preset-${preset}`}
                onClick={() => onChangeSpawnQty(preset)}
                className={`min-h-[38px] rounded-[6px] text-xs font-mono tabular-nums font-bold cursor-pointer transition-colors ${
                  clampedQty === preset
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#96b7d8] hover:text-[#ecf6ff] hover:bg-[#132548]'
                }`}
              >
                ×{preset}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 flex-1 text-xs text-[#96b7d8] font-semibold">
              <span>Qty</span>
              <input
                type="number"
                data-testid="spawner-qty-input"
                aria-label="Spawn Quantity"
                min={1}
                max={999}
                value={clampedQty}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  onChangeSpawnQty(
                    Number.isFinite(raw) ? Math.max(1, Math.min(999, Math.floor(raw))) : 1
                  );
                }}
                className="hud-input flex-1 min-w-0 min-h-[40px] px-2.5 py-1.5 text-sm font-mono tabular-nums font-bold text-right"
              />
            </label>

            {onlinePlayers.length > 1 && (
              <select
                data-testid="spawner-target-select"
                aria-label="Spawn Target Player"
                value={targetPlayerId}
                onChange={(e) => onChangeTargetPlayerId(e.target.value)}
                className="hud-input flex-1 min-w-0 min-h-[40px] px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="">To: Self</option>
                {onlinePlayers
                  .filter((p) => p.entityId !== selfPlayerId)
                  .map((p) => (
                    <option key={p.entityId} value={p.entityId}>
                      To: {p.name}
                    </option>
                  ))}
              </select>
            )}
          </div>
        </div>

        {/* Touch-Friendly Primary CTAs */}
        <div className={`grid gap-2 ${equippable ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            type="button"
            data-testid="spawner-grant-btn"
            onClick={() => onSpawnItem(item, clampedQty, false)}
            className="min-h-[44px] px-3 py-2 rounded-[8px] text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PackagePlus size={15} />
            <span>Spawn ×{clampedQty}</span>
          </button>

          {equippable && (
            <button
              type="button"
              data-testid="spawner-equip-btn"
              onClick={() => onSpawnItem(item, 1, true)}
              className="min-h-[44px] px-3 py-2 rounded-[8px] text-xs font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={15} />
              <span>Spawn &amp; Equip</span>
            </button>
          )}
        </div>

        {/* Secondary Item Tools */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#25446b]">
          <button
            type="button"
            data-testid="spawner-inspect-btn"
            onClick={() => onOpenInspector(item)}
            className="min-h-[42px] px-3 py-2 rounded-[8px] text-xs font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#ecf6ff] border border-[#2c537e] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sliders size={14} className="text-[#38bdf8]" />
            <span>Properties</span>
          </button>

          <button
            type="button"
            data-testid="spawner-texture-btn"
            onClick={() => onOpenTextureStudio(item)}
            className="min-h-[42px] px-3 py-2 rounded-[8px] text-xs font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#fde68a] border border-[#f5b942]/50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Paintbrush size={14} />
            <span>Texture</span>
          </button>

          <button
            type="button"
            data-testid="spawner-brush-btn"
            onClick={() => onSetBrush(item)}
            className={`min-h-[42px] px-3 py-2 rounded-[8px] text-xs font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#7dd3fc] border border-[#2c537e] inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              isTargetingSelf ? '' : 'col-span-2'
            }`}
          >
            <Wand2 size={14} />
            <span>SysEdit Brush</span>
          </button>

          {isTargetingSelf && (
            <button
              type="button"
              data-testid="spawner-delete-slot-btn"
              onClick={() => onDeleteSlot(item)}
              className="min-h-[42px] px-3 py-2 rounded-[8px] text-xs font-semibold bg-[#f87171]/14 hover:bg-[#f87171]/26 text-[#fca5a5] border border-[#f87171]/45 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Del Slot</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // DEFAULT HORIZONTAL BAR MODE
  // =========================================================================
  return (
    <div
      data-testid="admin-spawner-dock"
      data-dock-mode="bar"
      className="px-3 py-2.5 bg-[#0c182f]/98 border-t border-[#38bdf8]/45 flex flex-col gap-2 shrink-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-[7px] bg-[#071122] border border-[#2c537e] flex items-center justify-center shrink-0">
            <img
              src={getItemIconUrl(item.id)}
              alt={item.name}
              className="w-7 h-7 object-contain"
              style={{ imageRendering: 'pixelated' }}
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#ecf6ff] truncate">{item.name}</div>
            <div className="text-[10px] text-[#96b7d8] font-mono tabular-nums flex items-center gap-1.5 whitespace-nowrap">
              <span>#{item.id}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize font-sans">{item.wearableSlot ?? item.category}</span>
              {item.rarity && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize font-sans text-[#fde68a]">{item.rarity}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1 bg-[#071122] p-0.5 rounded-[7px] border border-[#25446b]">
            {SPAWN_QTY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                data-testid={`spawner-qty-preset-${preset}`}
                onClick={() => onChangeSpawnQty(preset)}
                className={`px-2 py-1 rounded-[5px] text-[10px] font-mono tabular-nums font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  clampedQty === preset
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#96b7d8] hover:text-[#ecf6ff] hover:bg-[#132548]'
                }`}
              >
                ×{preset}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1 text-[10px] text-[#96b7d8] font-semibold">
            <span>Qty</span>
            <input
              type="number"
              data-testid="spawner-qty-input"
              aria-label="Spawn Quantity"
              min={1}
              max={999}
              value={clampedQty}
              onChange={(e) => {
                const raw = Number(e.target.value);
                onChangeSpawnQty(
                  Number.isFinite(raw) ? Math.max(1, Math.min(999, Math.floor(raw))) : 1
                );
              }}
              className="hud-input w-16 px-2 py-1 text-xs font-mono tabular-nums font-bold text-right"
            />
          </label>

          {onlinePlayers.length > 1 && (
            <select
              data-testid="spawner-target-select"
              aria-label="Spawn Target Player"
              value={targetPlayerId}
              onChange={(e) => onChangeTargetPlayerId(e.target.value)}
              className="hud-input px-2 py-1 text-[11px] font-semibold max-w-[130px]"
            >
              <option value="">To: Self</option>
              {onlinePlayers
                .filter((p) => p.entityId !== selfPlayerId)
                .map((p) => (
                  <option key={p.entityId} value={p.entityId}>
                    To: {p.name}
                  </option>
                ))}
            </select>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="spawner-grant-btn"
            onClick={() => onSpawnItem(item, clampedQty, false)}
            className="px-3 py-1.5 rounded-[7px] text-[11px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <PackagePlus size={13} />
            <span>Spawn ×{clampedQty}</span>
          </button>

          {equippable && (
            <button
              type="button"
              data-testid="spawner-equip-btn"
              onClick={() => onSpawnItem(item, 1, true)}
              className="px-3 py-1.5 rounded-[7px] text-[11px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles size={13} />
              <span>Spawn &amp; Equip</span>
            </button>
          )}

          <button
            type="button"
            data-testid="spawner-brush-btn"
            onClick={() => onSetBrush(item)}
            className="px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#7dd3fc] border border-[#2c537e] hover:border-[#38bdf8]/60 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Wand2 size={12} />
            <span>SysEdit Brush</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            data-testid="spawner-inspect-btn"
            onClick={() => onOpenInspector(item)}
            className="px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#ecf6ff] border border-[#2c537e] hover:border-[#38bdf8]/60 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sliders size={12} />
            <span>Edit Properties</span>
          </button>

          <button
            type="button"
            data-testid="spawner-texture-btn"
            onClick={() => onOpenTextureStudio(item)}
            className="px-2.5 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#fde68a] border border-[#f5b942]/50 hover:border-[#f5b942] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Paintbrush size={12} />
            <span>Texture</span>
          </button>

          {isTargetingSelf && (
            <button
              type="button"
              data-testid="spawner-delete-slot-btn"
              onClick={() => onDeleteSlot(item)}
              title="Delete this item's slot from your inventory"
              className="px-2 py-1.5 rounded-[7px] text-[11px] font-semibold bg-[#f87171]/14 hover:bg-[#f87171]/26 text-[#fca5a5] border border-[#f87171]/45 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Trash2 size={12} />
              <span className="hidden sm:inline">Del Slot</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

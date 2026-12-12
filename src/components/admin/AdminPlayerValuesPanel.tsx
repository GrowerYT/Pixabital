import React, { useEffect, useState } from 'react';
import type { AdminActionPayload } from '../AdminPanel.tsx';
import type { WorldEntityDescriptor } from '../../game/network.ts';
import type { DeviceOrientation } from '../../game/orientation.ts';
import { RedGemIcon } from '../RedGemIcon.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';
import { resolveAdminInternalLayout } from './adminWorkspaceLayout.ts';
import { AdminDrilldownSheet, useViewportMetrics } from './AdminOverlayPrimitives.tsx';
import {
  ChevronRight,
  Coins,
  PackageX,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';

export interface AdminPlayerValuesPanelProps {
  selfPlayerId?: string;
  selfPlayerName?: string;
  gems: number;
  alterbits: number;
  pixobytes: number;
  level: number;
  xp: number;
  cropMasteryLevel: number;
  cropMasteryXp: number;
  farmablockMasteryLevel: number;
  farmablockMasteryXp: number;
  onlinePlayers: WorldEntityDescriptor[];
  orientation?: DeviceOrientation;
  onRefreshEntities?: () => void;
  onAdminAction?: (opts: AdminActionPayload) => void;
  onNotify: (msg: string) => void;
}

type ValuesCategoryId = 'currencies' | 'progression' | 'inventory';

const VALUES_CATEGORIES: ReadonlyArray<{
  id: ValuesCategoryId;
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: 'currencies',
    label: 'Currencies',
    description: 'Gems, DigiBits, and Pixobytes',
    icon: Coins,
  },
  {
    id: 'progression',
    label: 'Progression & Masteries',
    description: 'Player Level, XP, Crop & Farmablock Mastery',
    icon: Sparkles,
  },
  {
    id: 'inventory',
    label: 'Inventory Tools',
    description: 'Self backpack, wardrobe, and full slot cleanup',
    icon: PackageX,
  },
];

export const AdminPlayerValuesPanel: React.FC<AdminPlayerValuesPanelProps> = ({
  selfPlayerId,
  selfPlayerName = 'Self',
  gems,
  alterbits,
  pixobytes,
  level,
  xp,
  cropMasteryLevel,
  cropMasteryXp,
  farmablockMasteryLevel,
  farmablockMasteryXp,
  onlinePlayers,
  orientation = 'landscape',
  onRefreshEntities,
  onAdminAction,
  onNotify,
}) => {
  const { width, height } = useViewportMetrics();
  const internalLayout = resolveAdminInternalLayout(orientation, width, height);
  const useMasterDetailSplit = internalLayout.useMasterDetailSplit;

  const [activeCategory, setActiveCategory] = useState<ValuesCategoryId>('currencies');
  const [portraitSheetCategory, setPortraitSheetCategory] = useState<ValuesCategoryId | null>(null);

  const [targetPlayerId, setTargetPlayerId] = useState<string>('');
  const [gemsInput, setGemsInput] = useState<string>('500');
  const [alterbitsInput, setAlterbitsInput] = useState<string>('1000');
  const [pixobytesInput, setPixobytesInput] = useState<string>('25');
  const [levelInput, setLevelInput] = useState<string>(String(Math.max(1, level)));
  const [xpInput, setXpInput] = useState<string>('500');
  const [cropLvlInput, setCropLvlInput] = useState<string>(String(Math.max(1, cropMasteryLevel)));
  const [cropXpInput, setCropXpInput] = useState<string>('250');
  const [farmaLvlInput, setFarmaLvlInput] = useState<string>(
    String(Math.max(1, farmablockMasteryLevel))
  );
  const [farmaXpInput, setFarmaXpInput] = useState<string>('250');

  useEffect(() => {
    if (useMasterDetailSplit && portraitSheetCategory) {
      setActiveCategory(portraitSheetCategory);
      setPortraitSheetCategory(null);
    }
  }, [useMasterDetailSplit, portraitSheetCategory]);

  const isSelf = !targetPlayerId || targetPlayerId === selfPlayerId;
  const targetLabel = isSelf
    ? selfPlayerName
    : (onlinePlayers.find((p) => p.entityId === targetPlayerId)?.name ?? targetPlayerId);

  const sendValueChange = (payload: Partial<AdminActionPayload>, summary: string) => {
    onAdminAction?.({
      action: 'modify_player_values',
      targetPlayerId: targetPlayerId || undefined,
      ...payload,
    });
    onNotify(isSelf ? summary : `${summary} (${targetLabel})`);
  };

  const parseIntVal = (raw: string, fallback = 0): number => {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.floor(n) : fallback;
  };

  const renderCurrenciesBody = (touchFriendly: boolean) => (
    <div
      className={`grid gap-2.5 ${
        touchFriendly ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-3'
      }`}
    >
      {/* Gems */}
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ecf6ff]">
            <RedGemIcon className="w-4 h-4 shrink-0" />
            <span>Gems</span>
          </span>
          {isSelf && (
            <span
              data-testid={touchFriendly ? undefined : 'admin-values-current-gems'}
              className="text-xs font-mono tabular-nums font-bold text-[#fde68a]"
            >
              {gems.toLocaleString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[100, 500, 2500, 10000].map((amt) => (
            <button
              key={amt}
              type="button"
              data-testid={`admin-values-add-gems-${amt}`}
              onClick={() =>
                sendValueChange(
                  { valueMode: 'add', gems: amt },
                  `Added +${amt.toLocaleString()} Gems`
                )
              }
              className={`${
                touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#fde68a] border border-[#f5b942]/45 cursor-pointer whitespace-nowrap`}
            >
              +{amt >= 1000 ? `${amt / 1000}k` : amt}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            data-testid="admin-values-gems-input"
            aria-label="Custom Gems Amount"
            value={gemsInput}
            onChange={(e) => setGemsInput(e.target.value)}
            className={`hud-input flex-1 min-w-0 px-2.5 ${
              touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
            } font-mono tabular-nums font-bold`}
          />
          <button
            type="button"
            data-testid="admin-values-gems-add-btn"
            onClick={() => {
              const v = parseIntVal(gemsInput, 0);
              sendValueChange({ valueMode: 'add', gems: v }, `Gems ${v >= 0 ? `+${v}` : v}`);
            }}
            className={`${
              touchFriendly ? 'min-h-[40px] px-3.5 text-xs' : 'px-2.5 py-1 text-[11px]'
            } rounded-[6px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] cursor-pointer whitespace-nowrap`}
          >
            Add
          </button>
          <button
            type="button"
            data-testid="admin-values-gems-set-btn"
            onClick={() => {
              const v = Math.max(0, parseIntVal(gemsInput, 0));
              sendValueChange(
                { valueMode: 'set', gems: v },
                `Set Gems to ${v.toLocaleString()}`
              );
            }}
            className={`${
              touchFriendly ? 'min-h-[40px] px-3.5 text-xs' : 'px-2.5 py-1 text-[11px]'
            } rounded-[6px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] cursor-pointer whitespace-nowrap`}
          >
            Set
          </button>
        </div>
      </div>

      {/* DigiBits */}
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ecf6ff]">
            <DigiBitsIcon className="w-4 h-4 shrink-0" />
            <span>DigiBits</span>
          </span>
          {isSelf && (
            <span
              data-testid={touchFriendly ? undefined : 'admin-values-current-digibits'}
              className="text-xs font-mono tabular-nums font-bold text-[#6ee7b7]"
            >
              {alterbits.toLocaleString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[250, 1000, 5000, 25000].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() =>
                sendValueChange(
                  { valueMode: 'add', alterbits: amt },
                  `Added +${amt.toLocaleString()} DigiBits`
                )
              }
              className={`${
                touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#6ee7b7] border border-[#34d399]/45 cursor-pointer whitespace-nowrap`}
            >
              +{amt >= 1000 ? `${amt / 1000}k` : amt}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            data-testid="admin-values-digibits-input"
            aria-label="Custom DigiBits Amount"
            value={alterbitsInput}
            onChange={(e) => setAlterbitsInput(e.target.value)}
            className={`hud-input flex-1 min-w-0 px-2.5 ${
              touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
            } font-mono tabular-nums font-bold`}
          />
          <button
            type="button"
            onClick={() => {
              const v = parseIntVal(alterbitsInput, 0);
              sendValueChange(
                { valueMode: 'add', alterbits: v },
                `DigiBits ${v >= 0 ? `+${v}` : v}`
              );
            }}
            className={`${
              touchFriendly ? 'min-h-[40px] px-3.5 text-xs' : 'px-2.5 py-1 text-[11px]'
            } rounded-[6px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] cursor-pointer whitespace-nowrap`}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              const v = Math.max(0, parseIntVal(alterbitsInput, 0));
              sendValueChange(
                { valueMode: 'set', alterbits: v },
                `Set DigiBits to ${v.toLocaleString()}`
              );
            }}
            className={`${
              touchFriendly ? 'min-h-[40px] px-3.5 text-xs' : 'px-2.5 py-1 text-[11px]'
            } rounded-[6px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] cursor-pointer whitespace-nowrap`}
          >
            Set
          </button>
        </div>
      </div>

      {/* Pixobytes */}
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ecf6ff]">
            <PixobyteIcon className="w-4 h-4 shrink-0" />
            <span>Pixobytes</span>
          </span>
          {isSelf && (
            <span
              data-testid={touchFriendly ? undefined : 'admin-values-current-pixobytes'}
              className="text-xs font-mono tabular-nums font-bold text-[#7dd3fc]"
            >
              {pixobytes.toLocaleString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[5, 25, 100, 500].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() =>
                sendValueChange({ valueMode: 'add', pixobytes: amt }, `Added +${amt} Pixobytes`)
              }
              className={`${
                touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#7dd3fc] border border-[#38bdf8]/45 cursor-pointer whitespace-nowrap`}
            >
              +{amt}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            data-testid="admin-values-pixobytes-input"
            aria-label="Custom Pixobytes Amount"
            value={pixobytesInput}
            onChange={(e) => setPixobytesInput(e.target.value)}
            className={`hud-input flex-1 min-w-0 px-2.5 ${
              touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
            } font-mono tabular-nums font-bold`}
          />
          <button
            type="button"
            onClick={() => {
              const v = parseIntVal(pixobytesInput, 0);
              sendValueChange(
                { valueMode: 'add', pixobytes: v },
                `Pixobytes ${v >= 0 ? `+${v}` : v}`
              );
            }}
            className={`${
              touchFriendly ? 'min-h-[40px] px-3.5 text-xs' : 'px-2.5 py-1 text-[11px]'
            } rounded-[6px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] cursor-pointer whitespace-nowrap`}
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              const v = Math.max(0, parseIntVal(pixobytesInput, 0));
              sendValueChange(
                { valueMode: 'set', pixobytes: v },
                `Set Pixobytes to ${v.toLocaleString()}`
              );
            }}
            className={`${
              touchFriendly ? 'min-h-[40px] px-3.5 text-xs' : 'px-2.5 py-1 text-[11px]'
            } rounded-[6px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] cursor-pointer whitespace-nowrap`}
          >
            Set
          </button>
        </div>
      </div>
    </div>
  );

  const renderProgressionBody = (touchFriendly: boolean) => (
    <div
      className={`grid gap-2.5 ${
        touchFriendly ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-3'
      }`}
    >
      {/* Player Main Level & XP */}
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#ecf6ff]">Player Level &amp; XP</span>
          {isSelf && (
            <span
              data-testid={touchFriendly ? undefined : 'admin-values-current-level'}
              className="text-xs font-mono tabular-nums font-bold text-[#7dd3fc]"
            >
              Lv.{level} · {xp.toLocaleString()} XP
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[100, 500, 2500].map((amt) => (
            <button
              key={amt}
              type="button"
              data-testid={`admin-values-add-xp-${amt}`}
              onClick={() =>
                sendValueChange(
                  { valueMode: 'add', xp: amt },
                  `Added +${amt.toLocaleString()} XP`
                )
              }
              className={`${
                touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#7dd3fc] border border-[#38bdf8]/45 cursor-pointer whitespace-nowrap`}
            >
              +{amt} XP
            </button>
          ))}
          <button
            type="button"
            onClick={() => sendValueChange({ valueMode: 'add', level: 1 }, 'Added +1 Level')}
            className={`${
              touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
            } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#fde68a] border border-[#f5b942]/45 cursor-pointer whitespace-nowrap`}
          >
            +1 Lv
          </button>
        </div>
        <div className={`grid gap-2 ${touchFriendly ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              data-testid="admin-values-level-input"
              aria-label="Set Player Level"
              min={1}
              max={100}
              value={levelInput}
              onChange={(e) => setLevelInput(e.target.value)}
              className={`hud-input flex-1 min-w-0 px-2 ${
                touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
              } font-mono tabular-nums font-bold`}
            />
            <button
              type="button"
              data-testid="admin-values-level-set-btn"
              onClick={() => {
                const v = Math.max(1, parseIntVal(levelInput, 1));
                sendValueChange({ valueMode: 'set', level: v }, `Set Level to ${v}`);
              }}
              className={`${
                touchFriendly ? 'min-h-[40px] px-3 text-xs' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] cursor-pointer whitespace-nowrap`}
            >
              Set Lv
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              data-testid="admin-values-xp-input"
              aria-label="Add Player XP"
              min={0}
              value={xpInput}
              onChange={(e) => setXpInput(e.target.value)}
              className={`hud-input flex-1 min-w-0 px-2 ${
                touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
              } font-mono tabular-nums font-bold`}
            />
            <button
              type="button"
              data-testid="admin-values-xp-add-btn"
              onClick={() => {
                const v = Math.max(0, parseIntVal(xpInput, 0));
                sendValueChange(
                  { valueMode: 'add', xp: v },
                  `Added +${v.toLocaleString()} XP`
                );
              }}
              className={`${
                touchFriendly ? 'min-h-[40px] px-3 text-xs' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] cursor-pointer whitespace-nowrap`}
            >
              +XP
            </button>
          </div>
        </div>
      </div>

      {/* Crop Mastery */}
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#ecf6ff]">Crop Mastery</span>
          {isSelf && (
            <span className="text-xs font-mono tabular-nums font-bold text-[#6ee7b7]">
              Lv.{cropMasteryLevel} · {cropMasteryXp.toLocaleString()} XP
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[100, 500].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() =>
                sendValueChange({ valueMode: 'add', cropMasteryXp: amt }, `Added +${amt} Crop XP`)
              }
              className={`${
                touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#6ee7b7] border border-[#34d399]/45 cursor-pointer whitespace-nowrap`}
            >
              +{amt} XP
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              sendValueChange({ valueMode: 'add', cropMasteryLevel: 5 }, 'Added +5 Crop Mastery Lv')
            }
            className={`${
              touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
            } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#fde68a] border border-[#f5b942]/45 cursor-pointer whitespace-nowrap`}
          >
            +5 Lv
          </button>
        </div>
        <div className={`grid gap-2 ${touchFriendly ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              aria-label="Set Crop Mastery Level"
              min={1}
              max={50}
              value={cropLvlInput}
              onChange={(e) => setCropLvlInput(e.target.value)}
              className={`hud-input flex-1 min-w-0 px-2 ${
                touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
              } font-mono tabular-nums font-bold`}
            />
            <button
              type="button"
              onClick={() => {
                const v = Math.max(1, parseIntVal(cropLvlInput, 1));
                sendValueChange({ valueMode: 'set', cropMasteryLevel: v }, `Set Crop Mastery Lv.${v}`);
              }}
              className={`${
                touchFriendly ? 'min-h-[40px] px-3 text-xs' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] cursor-pointer whitespace-nowrap`}
            >
              Set Lv
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              aria-label="Add Crop Mastery XP"
              min={0}
              value={cropXpInput}
              onChange={(e) => setCropXpInput(e.target.value)}
              className={`hud-input flex-1 min-w-0 px-2 ${
                touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
              } font-mono tabular-nums font-bold`}
            />
            <button
              type="button"
              onClick={() => {
                const v = Math.max(0, parseIntVal(cropXpInput, 0));
                sendValueChange({ valueMode: 'add', cropMasteryXp: v }, `Added +${v} Crop XP`);
              }}
              className={`${
                touchFriendly ? 'min-h-[40px] px-3 text-xs' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] cursor-pointer whitespace-nowrap`}
            >
              +XP
            </button>
          </div>
        </div>
      </div>

      {/* Farmablock Mastery */}
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#ecf6ff]">Farmablock Mastery</span>
          {isSelf && (
            <span className="text-xs font-mono tabular-nums font-bold text-[#ddd6fe]">
              Lv.{farmablockMasteryLevel} · {farmablockMasteryXp.toLocaleString()} XP
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {[100, 500].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() =>
                sendValueChange(
                  { valueMode: 'add', farmablockMasteryXp: amt },
                  `Added +${amt} Farmablock XP`
                )
              }
              className={`${
                touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#ddd6fe] border border-[#a78bfa]/45 cursor-pointer whitespace-nowrap`}
            >
              +{amt} XP
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              sendValueChange(
                { valueMode: 'add', farmablockMasteryLevel: 5 },
                'Added +5 Farmablock Mastery Lv'
              )
            }
            className={`${
              touchFriendly ? 'min-h-[36px] px-2.5 py-1.5 text-[11px]' : 'px-2 py-1 text-[10px]'
            } rounded-[6px] font-mono tabular-nums font-bold bg-[#132548] hover:bg-[#1c3563] text-[#fde68a] border border-[#f5b942]/45 cursor-pointer whitespace-nowrap`}
          >
            +5 Lv
          </button>
        </div>
        <div className={`grid gap-2 ${touchFriendly ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              aria-label="Set Farmablock Mastery Level"
              min={1}
              max={50}
              value={farmaLvlInput}
              onChange={(e) => setFarmaLvlInput(e.target.value)}
              className={`hud-input flex-1 min-w-0 px-2 ${
                touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
              } font-mono tabular-nums font-bold`}
            />
            <button
              type="button"
              onClick={() => {
                const v = Math.max(1, parseIntVal(farmaLvlInput, 1));
                sendValueChange(
                  { valueMode: 'set', farmablockMasteryLevel: v },
                  `Set Farmablock Mastery Lv.${v}`
                );
              }}
              className={`${
                touchFriendly ? 'min-h-[40px] px-3 text-xs' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-bold bg-[#0284c7] hover:bg-[#0369a1] text-white border border-[#38bdf8] cursor-pointer whitespace-nowrap`}
            >
              Set Lv
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              aria-label="Add Farmablock Mastery XP"
              min={0}
              value={farmaXpInput}
              onChange={(e) => setFarmaXpInput(e.target.value)}
              className={`hud-input flex-1 min-w-0 px-2 ${
                touchFriendly ? 'min-h-[40px] py-1.5 text-sm' : 'py-1 text-xs'
              } font-mono tabular-nums font-bold`}
            />
            <button
              type="button"
              onClick={() => {
                const v = Math.max(0, parseIntVal(farmaXpInput, 0));
                sendValueChange(
                  { valueMode: 'add', farmablockMasteryXp: v },
                  `Added +${v} Farmablock XP`
                );
              }}
              className={`${
                touchFriendly ? 'min-h-[40px] px-3 text-xs' : 'px-2 py-1 text-[10px]'
              } rounded-[6px] font-bold bg-[#059669] hover:bg-[#047857] text-white border border-[#34d399] cursor-pointer whitespace-nowrap`}
            >
              +XP
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderInventoryToolsBody = (touchFriendly: boolean) => (
    <div className="flex flex-col gap-3">
      <div className="p-3 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2.5">
        <div>
          <div className="text-xs font-bold text-[#ecf6ff]">Quick Inventory Cleanup (Self)</div>
          <p className="text-[11px] text-[#96b7d8] mt-0.5">
            Clear specific inventory compartments on your own admin account while keeping Fist &amp; Wrench tools safe.
          </p>
        </div>
        <div className={`grid gap-2 ${touchFriendly ? 'grid-cols-1' : 'grid-cols-3'}`}>
          <button
            type="button"
            onClick={() => {
              onAdminAction?.({ action: 'clear_inventory', inventoryLayer: 'backpack' });
              onNotify('Cleared Backpack slots (Wardrobe preserved)');
            }}
            className={`${
              touchFriendly ? 'min-h-[44px] text-xs' : 'py-2 text-[11px]'
            } px-3 rounded-[7px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#fca5a5] border border-[#f87171]/45 inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          >
            <Trash2 size={13} />
            <span>Clear Backpack</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onAdminAction?.({ action: 'clear_inventory', inventoryLayer: 'wardrobe' });
              onNotify('Cleared Wardrobe slots (Backpack preserved)');
            }}
            className={`${
              touchFriendly ? 'min-h-[44px] text-xs' : 'py-2 text-[11px]'
            } px-3 rounded-[7px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#fca5a5] border border-[#f87171]/45 inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          >
            <Trash2 size={13} />
            <span>Clear Wardrobe</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onAdminAction?.({ action: 'clear_inventory', inventoryLayer: 'all' });
              onNotify('Cleared all inventory slots (retained Fist & Wrench)');
            }}
            className={`${
              touchFriendly ? 'min-h-[44px] text-xs' : 'py-2 text-[11px]'
            } px-3 rounded-[7px] font-semibold bg-[#f87171]/16 hover:bg-[#f87171]/28 text-[#fecaca] border border-[#f87171]/60 inline-flex items-center justify-center gap-1.5 cursor-pointer`}
          >
            <Trash2 size={13} />
            <span>Clear All Slots</span>
          </button>
        </div>
      </div>
    </div>
  );

  // =========================================================================
  // LANDSCAPE MASTER-DETAIL SPLIT
  // =========================================================================
  if (useMasterDetailSplit) {
    const activeCatMeta =
      VALUES_CATEGORIES.find((c) => c.id === activeCategory) ?? VALUES_CATEGORIES[0];

    return (
      <div
        data-testid="admin-player-values-panel"
        data-layout-mode="landscape-master-detail"
        className="flex-1 min-h-0 flex flex-row bg-[#091326] text-[#ecf6ff] overflow-hidden"
      >
        {/* Left Master Rail: Target Account + Category Selector */}
        <aside className="w-[232px] shrink-0 bg-[#0b172e] border-r border-[#25446b] p-3 flex flex-col gap-3 overflow-y-auto">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
                Target Account
              </span>
              {onRefreshEntities && (
                <button
                  type="button"
                  onClick={onRefreshEntities}
                  title="Refresh Online Players"
                  className="p-1 rounded-[5px] bg-[#132548] hover:bg-[#1a3360] text-[#7dd3fc] border border-[#2c537e] cursor-pointer"
                >
                  <RefreshCw size={11} />
                </button>
              )}
            </div>
            <select
              data-testid="admin-values-target-select"
              aria-label="Target Account"
              value={targetPlayerId}
              onChange={(e) => setTargetPlayerId(e.target.value)}
              className="hud-input w-full px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="">Self ({selfPlayerName})</option>
              {onlinePlayers
                .filter((p) => p.entityId !== selfPlayerId)
                .map((p) => (
                  <option key={p.entityId} value={p.entityId}>
                    {p.name} (Lv.{p.level ?? 1})
                  </option>
                ))}
            </select>
            <div className="text-[10px] text-[#7c9fc4]">
              {isSelf
                ? 'Showing live values for your account'
                : `Applying edits directly to ${targetLabel}`}
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pt-2 border-t border-[#25446b]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
              Value Categories
            </span>
            {VALUES_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`admin-values-cat-${cat.id}`}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full px-2.5 py-2 rounded-[8px] border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                    active
                      ? 'bg-[#132c54] text-[#ecf6ff] border-[#38bdf8] shadow-[inset_3px_0_0_#38bdf8]'
                      : 'bg-[#0e1c36]/75 text-[#96b7d8] border-[#25446b] hover:bg-[#132548] hover:text-[#ecf6ff]'
                  }`}
                >
                  <Icon
                    size={14}
                    className={active ? 'text-[#38bdf8] shrink-0' : 'text-[#6f93b8] shrink-0'}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{cat.label}</div>
                    <div className="text-[10px] text-[#7c9fc4] truncate">{cat.description}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {isSelf && (
            <div className="mt-auto p-2.5 rounded-[8px] bg-[#071122] border border-[#25446b] flex flex-col gap-1 text-[11px] font-mono tabular-nums">
              <div className="text-[9px] font-sans font-bold uppercase tracking-wider text-[#6d8fb4] mb-0.5">
                Live Account Snapshot
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#96b7d8]">Gems</span>
                <span className="text-[#fde68a] font-bold">{gems.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#96b7d8]">DigiBits</span>
                <span className="text-[#6ee7b7] font-bold">{alterbits.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#96b7d8]">Pixobytes</span>
                <span className="text-[#7dd3fc] font-bold">{pixobytes.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#96b7d8]">Level</span>
                <span className="text-[#ecf6ff] font-bold">Lv.{level}</span>
              </div>
            </div>
          )}
        </aside>

        {/* Right Detail Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto p-3.5 gap-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#25446b] shrink-0">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#fde68a]">
                {activeCatMeta.label}
              </h3>
              <div className="text-[11px] text-[#96b7d8]">{activeCatMeta.description}</div>
            </div>
            <span className="px-2 py-0.5 rounded-[5px] bg-[#0e1c36] border border-[#2c537e] text-[10px] font-semibold text-[#7dd3fc]">
              Target: {targetLabel}
            </span>
          </div>

          {activeCategory === 'currencies' && renderCurrenciesBody(false)}
          {activeCategory === 'progression' && renderProgressionBody(false)}
          {activeCategory === 'inventory' && renderInventoryToolsBody(false)}
        </div>
      </div>
    );
  }

  // =========================================================================
  // PORTRAIT & NARROW FALLBACK: SUMMARY HUB + DRILL-DOWN OVERLAY SHEETS
  // =========================================================================
  const activeSheetMeta = portraitSheetCategory
    ? VALUES_CATEGORIES.find((c) => c.id === portraitSheetCategory) ?? null
    : null;

  return (
    <div
      data-testid="admin-player-values-panel"
      data-layout-mode="portrait-drilldown"
      className="relative flex-1 min-h-0 flex flex-col bg-[#091326] text-[#ecf6ff] overflow-hidden"
    >
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">
        {/* Compact Target Account Bar */}
        <div className="p-2.5 rounded-[9px] bg-[#0e1c36] border border-[#25446b] flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#96b7d8]">
              Target Account
            </span>
            {onRefreshEntities && (
              <button
                type="button"
                onClick={onRefreshEntities}
                className="px-2 py-1 rounded-[6px] text-[10px] font-semibold bg-[#132548] hover:bg-[#1a3360] text-[#7dd3fc] border border-[#2c537e] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={10} />
                <span>Refresh</span>
              </button>
            )}
          </div>
          <select
            data-testid="admin-values-target-select"
            aria-label="Target Account"
            value={targetPlayerId}
            onChange={(e) => setTargetPlayerId(e.target.value)}
            className="hud-input w-full min-h-[40px] px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="">Self ({selfPlayerName})</option>
            {onlinePlayers
              .filter((p) => p.entityId !== selfPlayerId)
              .map((p) => (
                <option key={p.entityId} value={p.entityId}>
                  {p.name} (Lv.{p.level ?? 1})
                </option>
              ))}
          </select>
        </div>

        {/* Category Drill-Down Cards */}
        <button
          type="button"
          data-testid="admin-values-cat-currencies"
          onClick={() => {
            setActiveCategory('currencies');
            setPortraitSheetCategory('currencies');
          }}
          className="w-full p-3.5 rounded-[10px] bg-[#0e1c36] hover:bg-[#132548] border border-[#2c537e] hover:border-[#38bdf8] text-left flex flex-col gap-2.5 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-[8px] bg-[#132c54] border border-[#f5b942]/55 flex items-center justify-center text-[#fde68a]">
                <Coins size={15} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#ecf6ff]">Currencies</div>
                <div className="text-[10px] text-[#96b7d8]">Tap to add or set balances</div>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#7dd3fc] shrink-0" />
          </div>
          {isSelf && (
            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#25446b] text-[11px] font-mono tabular-nums">
              <div className="px-2 py-1 rounded-[6px] bg-[#071122] flex items-center gap-1">
                <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
                <span data-testid="admin-values-current-gems" className="font-bold text-[#fde68a] truncate">
                  {gems.toLocaleString()}
                </span>
              </div>
              <div className="px-2 py-1 rounded-[6px] bg-[#071122] flex items-center gap-1">
                <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
                <span
                  data-testid="admin-values-current-digibits"
                  className="font-bold text-[#6ee7b7] truncate"
                >
                  {alterbits.toLocaleString()}
                </span>
              </div>
              <div className="px-2 py-1 rounded-[6px] bg-[#071122] flex items-center gap-1">
                <PixobyteIcon className="w-3.5 h-3.5 shrink-0" />
                <span
                  data-testid="admin-values-current-pixobytes"
                  className="font-bold text-[#7dd3fc] truncate"
                >
                  {pixobytes.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          data-testid="admin-values-cat-progression"
          onClick={() => {
            setActiveCategory('progression');
            setPortraitSheetCategory('progression');
          }}
          className="w-full p-3.5 rounded-[10px] bg-[#0e1c36] hover:bg-[#132548] border border-[#2c537e] hover:border-[#38bdf8] text-left flex flex-col gap-2.5 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-[8px] bg-[#132c54] border border-[#38bdf8]/55 flex items-center justify-center text-[#7dd3fc]">
                <Sparkles size={15} />
              </div>
              <div>
                <div className="text-xs font-bold text-[#ecf6ff]">Progression &amp; Masteries</div>
                <div className="text-[10px] text-[#96b7d8]">Level, XP, Crop &amp; Farmablock</div>
              </div>
            </div>
            <ChevronRight size={16} className="text-[#7dd3fc] shrink-0" />
          </div>
          {isSelf && (
            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#25446b] text-[10px] font-mono tabular-nums">
              <div className="px-2 py-1 rounded-[6px] bg-[#071122] text-[#7dd3fc] truncate">
                <span data-testid="admin-values-current-level" className="font-bold">
                  Lv.{level} · {xp.toLocaleString()} XP
                </span>
              </div>
              <div className="px-2 py-1 rounded-[6px] bg-[#071122] text-[#6ee7b7] truncate font-bold">
                Crop Lv.{cropMasteryLevel}
              </div>
              <div className="px-2 py-1 rounded-[6px] bg-[#071122] text-[#ddd6fe] truncate font-bold">
                Farma Lv.{farmablockMasteryLevel}
              </div>
            </div>
          )}
        </button>

        <button
          type="button"
          data-testid="admin-values-cat-inventory"
          onClick={() => {
            setActiveCategory('inventory');
            setPortraitSheetCategory('inventory');
          }}
          className="w-full p-3.5 rounded-[10px] bg-[#0e1c36] hover:bg-[#132548] border border-[#2c537e] hover:border-[#f87171]/65 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-[8px] bg-[#3b1219] border border-[#f87171]/55 flex items-center justify-center text-[#fca5a5]">
              <PackageX size={15} />
            </div>
            <div>
              <div className="text-xs font-bold text-[#ecf6ff]">Inventory Tools</div>
              <div className="text-[10px] text-[#96b7d8]">
                Clear Backpack, Wardrobe, or all self slots
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="text-[#fca5a5] shrink-0" />
        </button>
      </div>

      {/* Portrait Drill-Down Sheet */}
      <AdminDrilldownSheet
        open={Boolean(portraitSheetCategory && activeSheetMeta)}
        title={activeSheetMeta?.label ?? 'Player Values'}
        subtitle={`Target: ${targetLabel}`}
        maxHeightClass={internalLayout.sheetMaxHeightClass}
        testId="admin-values-drilldown-sheet"
        onClose={() => setPortraitSheetCategory(null)}
      >
        <div className="p-3">
          {portraitSheetCategory === 'currencies' && renderCurrenciesBody(true)}
          {portraitSheetCategory === 'progression' && renderProgressionBody(true)}
          {portraitSheetCategory === 'inventory' && renderInventoryToolsBody(true)}
        </div>
      </AdminDrilldownSheet>
    </div>
  );
};

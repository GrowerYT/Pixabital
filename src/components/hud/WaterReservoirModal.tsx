import React, { useEffect, useMemo, useState } from 'react';
import { Droplets, Gauge, RefreshCw } from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { formatHudNumber } from '../../game/format.ts';
import {
  createDefaultReservoirState,
  formatLitersFromMl,
  getReservoirCapacitySpec,
  getReservoirReplenishSpec,
  HOMEWORLD_RESERVOIR_MAX_Y,
  HOMEWORLD_RESERVOIR_MIN_X,
  RESERVOIR_CAPACITY_LEVELS,
  RESERVOIR_REPLENISH_LEVELS,
  syncReservoirState,
  type HomeworldReservoirState,
} from '../../game/homeworld.ts';
import { AlteriaWindow } from '../AlteriaWindow.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';
import { PixobyteIcon } from '../PixobyteIcon.tsx';

export interface WaterReservoirModalProps {
  reservoir: HomeworldReservoirState | null | undefined;
  worldName: string;
  canManage: boolean;
  alterbits: number;
  pixobytes: number;
  onClose: () => void;
}

export const WaterReservoirModal: React.FC<WaterReservoirModalProps> = ({
  reservoir,
  worldName,
  canManage,
  alterbits,
  pixobytes,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const synced = useMemo(
    () => syncReservoirState(reservoir ?? createDefaultReservoirState(nowMs), nowMs),
    [reservoir, nowMs]
  );

  const curCap = getReservoirCapacitySpec(synced.capacityLevel);
  const nextCap =
    synced.capacityLevel < RESERVOIR_CAPACITY_LEVELS.length
      ? getReservoirCapacitySpec(synced.capacityLevel + 1)
      : null;

  const curRep = getReservoirReplenishSpec(synced.replenishLevel);
  const nextRep =
    synced.replenishLevel < RESERVOIR_REPLENISH_LEVELS.length
      ? getReservoirReplenishSpec(synced.replenishLevel + 1)
      : null;

  const fillPct =
    curCap.maxMl > 0 ? Math.min(100, Math.round((synced.storedMl / curCap.maxMl) * 100)) : 0;
  const isFull = synced.storedMl >= curCap.maxMl;
  const nextTickMs = isFull ? 0 : Math.max(0, curRep.intervalMs - synced.partialElapsedMs);

  useEffect(() => {
    if (isFull) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isFull]);

  return (
    <AlteriaWindow
      testId="water-reservoir-modal"
      closeTestId="inspect-close-btn"
      title="WATER RESERVOIR"
      subtitle={`${worldName} · Independent Homeworld Water Cistern`}
      icon={
        <div className="w-8 h-8 rounded-[7px] bg-[#08243d] border border-[#38bdf8]/70 flex items-center justify-center">
          <Droplets className="w-5 h-5 text-[#38bdf8]" />
        </div>
      }
      headerExtra={
        <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#09182e] border border-[#2c537e] text-[#ecf6ff]">
            <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{formatHudNumber(alterbits)}</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#09182e] border border-[#2c537e] text-[#c4b5fd]">
            <PixobyteIcon size={13} className="shrink-0" />
            <span>{formatHudNumber(pixobytes)}</span>
          </span>
        </div>
      }
      accent="cyan"
      maxWidthClass="max-w-[560px]"
      heightClass="max-h-[86dvh]"
      onClose={onClose}
    >
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-3 text-xs text-[#ecf6ff]">
        {/* Live Cistern Storage Tank Readout */}
        <div className="hud-subpanel p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-[11px] text-[#7dd3fc]">STORED WATER</span>
            <span
              data-testid="reservoir-status-badge"
              className={`px-2 py-0.5 rounded-[6px] border text-[10px] font-mono-num font-bold ${
                isFull
                  ? 'bg-[#052e16]/85 border-[#34d399]/65 text-[#6ee7b7]'
                  : 'bg-[#082c4f]/85 border-[#38bdf8]/60 text-[#7dd3fc]'
              }`}
            >
              {isFull
                ? 'FULL (CLAMPED)'
                : `REPLENISHING · ${(nextTickMs / 1000).toFixed(1)}s`}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2 font-mono-num">
            <span
              data-testid="reservoir-stored-readout"
              className="text-lg font-extrabold text-[#38bdf8]"
            >
              {formatLitersFromMl(synced.storedMl)} L
            </span>
            <span className="text-xs text-[#96b7d8] font-bold">
              / {formatLitersFromMl(curCap.maxMl)} L ({fillPct}%)
            </span>
          </div>

          <div className="h-3.5 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#0284c7] via-[#0ea5e9] to-[#38bdf8] transition-[width] duration-300"
              style={{ width: `${fillPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#96b7d8] font-mono-num">
            <span>
              Rate: +{formatLitersFromMl(curRep.stepMl)} L every {(curRep.intervalMs / 1000).toFixed(2)}s
            </span>
            <span>Offline-safe automatic refill</span>
          </div>
        </div>

        {/* Upgrade 1: Storage Capacity (Lv.1..50) */}
        <div
          data-testid="reservoir-capacity-card"
          className="hud-subpanel p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#38bdf8] shrink-0" />
              <div>
                <div className="font-pixel text-[11px] text-[#ecf6ff]">STORAGE CAPACITY</div>
                <div className="text-[10px] text-[#96b7d8]">
                  Increases maximum cistern volume (30 L → 3,500 L)
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-[6px] bg-[#082c4f]/85 border border-[#38bdf8]/60 font-mono-num text-[11px] font-bold text-[#7dd3fc] shrink-0">
              LV.{synced.capacityLevel} / 50
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[#96b7d8]">Current</span>
              <span className="font-mono-num font-bold text-[#ecf6ff]">
                {formatLitersFromMl(curCap.maxMl)} L
              </span>
            </div>
            <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[#96b7d8]">Next Level</span>
              <span className="font-mono-num font-bold text-[#6ee7b7]">
                {nextCap ? `${formatLitersFromMl(nextCap.maxMl)} L` : 'MAX (3,500 L)'}
              </span>
            </div>
          </div>

          {nextCap ? (
            <button
              type="button"
              data-testid="reservoir-upgrade-capacity-btn"
              disabled={
                !canManage ||
                alterbits < curCap.upgradeDigibits ||
                pixobytes < curCap.upgradePixobytes
              }
              onClick={() =>
                dispatchTileAction(
                  'reservoir_upgrade',
                  HOMEWORLD_RESERVOIR_MIN_X,
                  HOMEWORLD_RESERVOIR_MAX_Y,
                  { subtrack: 'capacity' }
                )
              }
              className="pixel-btn pixel-btn-primary w-full disabled:opacity-45 !py-2 !text-[11px] gap-1.5"
            >
              <span>Upgrade Storage LV.{nextCap.level}</span>
              <span>· {formatHudNumber(curCap.upgradeDigibits)}</span>
              <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
              {curCap.upgradePixobytes > 0 && (
                <>
                  <span>· {formatHudNumber(curCap.upgradePixobytes)}</span>
                  <PixobyteIcon size={13} className="shrink-0" />
                </>
              )}
            </button>
          ) : (
            <div className="text-center font-pixel text-[10px] text-[#7dd3fc] py-1">
              MAX STORAGE CAPACITY REACHED
            </div>
          )}
        </div>

        {/* Upgrade 2: Automatic Replenishment (Lv.1..50) */}
        <div
          data-testid="reservoir-replenish-card"
          className="hud-subpanel p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[#34d399] shrink-0" />
              <div>
                <div className="font-pixel text-[11px] text-[#6ee7b7]">AUTOMATIC REPLENISHMENT</div>
                <div className="text-[10px] text-[#96b7d8]">
                  Improves refill volume &amp; cadence (1.85 L / 80s → 3.85 L / 1.75s)
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-[6px] bg-[#052e16]/85 border border-[#34d399]/60 font-mono-num text-[11px] font-bold text-[#6ee7b7] shrink-0">
              LV.{synced.replenishLevel} / 50
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[#96b7d8]">Current</span>
              <span className="font-mono-num font-bold text-[#ecf6ff]">
                +{formatLitersFromMl(curRep.stepMl)}L / {(curRep.intervalMs / 1000).toFixed(2)}s
              </span>
            </div>
            <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[#96b7d8]">Next Level</span>
              <span className="font-mono-num font-bold text-[#6ee7b7]">
                {nextRep
                  ? `+${formatLitersFromMl(nextRep.stepMl)}L / ${(nextRep.intervalMs / 1000).toFixed(2)}s`
                  : 'MAX'}
              </span>
            </div>
          </div>

          {nextRep ? (
            <button
              type="button"
              data-testid="reservoir-upgrade-replenish-btn"
              disabled={
                !canManage ||
                alterbits < curRep.upgradeDigibits ||
                pixobytes < curRep.upgradePixobytes
              }
              onClick={() =>
                dispatchTileAction(
                  'reservoir_upgrade',
                  HOMEWORLD_RESERVOIR_MIN_X,
                  HOMEWORLD_RESERVOIR_MAX_Y,
                  { subtrack: 'replenish' }
                )
              }
              className="pixel-btn pixel-btn-emerald w-full disabled:opacity-45 !py-2 !text-[11px] gap-1.5"
            >
              <span>Upgrade Replenish LV.{nextRep.level}</span>
              <span>· {formatHudNumber(curRep.upgradeDigibits)}</span>
              <DigiBitsIcon className="w-3.5 h-3.5 shrink-0" />
              {curRep.upgradePixobytes > 0 && (
                <>
                  <span>· {formatHudNumber(curRep.upgradePixobytes)}</span>
                  <PixobyteIcon size={13} className="shrink-0" />
                </>
              )}
            </button>
          ) : (
            <div className="text-center font-pixel text-[10px] text-[#6ee7b7] py-1">
              MAX AUTOMATIC REPLENISHMENT REACHED
            </div>
          )}
        </div>

        {!canManage && (
          <div className="text-[11px] text-[#96b7d8] text-center">
            Only the Homeworld owner can upgrade the Water Reservoir.
          </div>
        )}
      </div>
    </AlteriaWindow>
  );
};

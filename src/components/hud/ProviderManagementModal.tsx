import React, { useMemo, useState } from 'react';
import { Clock, Crosshair, Package, Power, Sparkles, Zap } from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { getItemDef, getMatteragenBranch } from '../../game/catalog.ts';
import { formatHudNumber } from '../../game/format.ts';
import {
  formatPowerUnits,
  getEffectiveMatteragenCycleMs,
  getEffectiveMatteragenPowerMilliUnits,
  getHomeworldPowerSummary,
  getMatteragenCycleLevel,
  getMatteragenCycleReductionPct,
  getMatteragenEnergeticLevel,
  getMatteragenPowerReductionPct,
  getMatteragenTrackUpgradeCost,
  getMatteragenYieldLevel,
  getMatteragenYieldSpec,
  getProviderStatus,
  MAX_MATTERAGEN_CYCLE_LEVEL,
  MAX_MATTERAGEN_ENERGETIC_LEVEL,
  MAX_MATTERAGEN_YIELD_LEVEL,
} from '../../game/homeworld.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import type { MatteragenRecord, WorldState } from '../../game/worldGen.ts';
import { AlteriaWindow } from '../AlteriaWindow.tsx';
import { DigiBitsIcon } from '../DigiBitsIcon.tsx';

function formatCycleDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export interface ProviderManagementModalProps {
  engine: MatteragenRecord;
  world: WorldState | null;
  tx: number;
  ty: number;
  nowMs: number;
  canManage: boolean;
  alterbits: number;
  worldCoreTokens: number;
  onStartRelocatePick: (tx: number, ty: number) => void;
  onClose: () => void;
}

export const ProviderManagementModal: React.FC<ProviderManagementModalProps> = ({
  engine,
  world,
  tx,
  ty,
  nowMs,
  canManage,
  alterbits,
  worldCoreTokens,
  onStartRelocatePick,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();
  const [targetXInput, setTargetXInput] = useState(String(tx));
  const [targetYInput, setTargetYInput] = useState(String(ty));

  const engDef = getItemDef(engine.typeId);
  const branch = getMatteragenBranch(engine.typeId);
  const status = getProviderStatus(engine);

  const cycleLv = getMatteragenCycleLevel(engine);
  const energyLv = getMatteragenEnergeticLevel(engine);
  const yieldLv = getMatteragenYieldLevel(engine);

  const curCyclePct = getMatteragenCycleReductionPct(cycleLv);
  const nextCycleCost =
    cycleLv < MAX_MATTERAGEN_CYCLE_LEVEL ? getMatteragenTrackUpgradeCost('cycle', cycleLv) : null;
  const nextCyclePct =
    cycleLv < MAX_MATTERAGEN_CYCLE_LEVEL ? getMatteragenCycleReductionPct(cycleLv + 1) : null;

  const curEnergyPct = getMatteragenPowerReductionPct(energyLv);
  const nextEnergyCost =
    energyLv < MAX_MATTERAGEN_ENERGETIC_LEVEL
      ? getMatteragenTrackUpgradeCost('energetic', energyLv)
      : null;
  const nextEnergyPct =
    energyLv < MAX_MATTERAGEN_ENERGETIC_LEVEL
      ? getMatteragenPowerReductionPct(energyLv + 1)
      : null;

  const curYield = getMatteragenYieldSpec(yieldLv);
  const nextYield =
    yieldLv < MAX_MATTERAGEN_YIELD_LEVEL ? getMatteragenYieldSpec(yieldLv + 1) : null;
  const nextYieldCost =
    yieldLv < MAX_MATTERAGEN_YIELD_LEVEL ? getMatteragenTrackUpgradeCost('yield', yieldLv) : null;

  const intervalMs = getEffectiveMatteragenCycleMs(engine.typeId, cycleLv);
  const nextIntervalMs =
    cycleLv < MAX_MATTERAGEN_CYCLE_LEVEL
      ? getEffectiveMatteragenCycleMs(engine.typeId, cycleLv + 1)
      : null;

  const powerDrawMu = getEffectiveMatteragenPowerMilliUnits(engine.typeId, energyLv);
  const nextPowerDrawMu =
    energyLv < MAX_MATTERAGEN_ENERGETIC_LEVEL
      ? getEffectiveMatteragenPowerMilliUnits(engine.typeId, energyLv + 1)
      : null;

  const powerSummary = useMemo(
    () => (world ? getHomeworldPowerSummary(world) : null),
    [world]
  );
  const hasEnoughPower = !powerSummary || powerSummary.availableMilliUnits >= powerDrawMu;

  const startedAt = engine.cycleStartedAtMs || engine.lastHarvestMs || engine.placedAtMs || nowMs;
  const elapsedMs = status === 'active' ? Math.max(0, nowMs - startedAt) : 0;
  const remainingMs = status === 'active' ? Math.max(0, intervalMs - elapsedMs) : intervalMs;
  const progressPct =
    status === 'ready'
      ? 100
      : status === 'active'
        ? Math.min(100, Math.round((elapsedMs / Math.max(1, intervalMs)) * 100))
        : 0;

  return (
    <AlteriaWindow
      testId="matteragen-panel"
      closeTestId="inspect-close-btn"
      title={engDef?.name ?? 'Matteragen Engine'}
      subtitle={`${branch.toUpperCase()} · (${tx}, ${ty}) · ID: ${engine.instanceId ? engine.instanceId.slice(0, 14) : 'legacy'}`}
      icon={
        <div className="w-8 h-8 rounded-[7px] bg-[#091d36] border border-[#2dd4bf]/70 flex items-center justify-center">
          <img
            src={getItemIconUrl(engine.typeId)}
            alt={engDef?.name ?? 'Matteragen'}
            className="w-6 h-6 pixelated object-contain"
            referrerPolicy="no-referrer"
          />
        </div>
      }
      headerExtra={
        <span
          data-testid="matteragen-status-badge"
          className={`px-2 py-0.5 rounded-[6px] border text-[10px] font-mono-num font-bold uppercase ${
            status === 'ready'
              ? 'bg-[#052e16]/85 border-[#34d399]/65 text-[#6ee7b7]'
              : status === 'active'
                ? 'bg-[#082c4f]/85 border-[#38bdf8]/60 text-[#7dd3fc]'
                : 'bg-[#1e293b]/85 border-[#64748b]/60 text-[#cbd5e1]'
          }`}
        >
          {status}
        </span>
      }
      accent="teal"
      maxWidthClass="max-w-[620px]"
      heightClass="max-h-[88dvh]"
      onClose={onClose}
    >
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-3 text-xs text-[#ecf6ff]">
        {/* Power & Currencies Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono-num">
          <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[#96b7d8]">Power Draw</span>
            <span className="font-bold text-[#5eead4]">{formatPowerUnits(powerDrawMu)} U</span>
          </div>
          <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[#96b7d8]">World Free</span>
            <span
              className={`font-bold ${
                hasEnoughPower ? 'text-[#7dd3fc]' : 'text-[#fca5a5]'
              }`}
            >
              {powerSummary
                ? `${formatPowerUnits(powerSummary.availableMilliUnits)} / ${formatPowerUnits(powerSummary.maxMilliUnits)} U`
                : 'N/A'}
            </span>
          </div>
          <div className="pixel-slot px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[#96b7d8]">Balance</span>
            <span className="font-bold text-[#fde68a] inline-flex items-center gap-1">
              <span>{formatHudNumber(worldCoreTokens)} CT</span>
              <span className="text-[#47688c]">·</span>
              <span>{formatHudNumber(alterbits)}</span>
              <DigiBitsIcon className="w-3 h-3 shrink-0" />
            </span>
          </div>
        </div>

        {/* Operational State Card (Strict Single-Cycle Rule) */}
        <div className="hud-subpanel p-3 flex flex-col gap-2">
          {status === 'idle' && (
            <>
              <div className="text-[11px] text-[#cbd5e1]">
                Standby &amp; Idle — Power is not reserved. Activate to run one synthesis cycle (
                <span className="font-mono-num font-bold text-[#7dd3fc]">
                  {formatCycleDuration(intervalMs)}
                </span>
                , reserves{' '}
                <span className="font-mono-num font-bold text-[#5eead4]">
                  {formatPowerUnits(powerDrawMu)} U
                </span>
                ). Power releases automatically upon completion.
              </div>
              {canManage && (
                <button
                  type="button"
                  data-testid="matteragen-power-toggle"
                  disabled={!hasEnoughPower}
                  onClick={() =>
                    dispatchTileAction('toggle_generator', tx, ty, {
                      generatorKind: 'matteragen',
                      active: true,
                    })
                  }
                  className="pixel-btn pixel-btn-emerald w-full disabled:opacity-45 !py-2 !text-[11px] gap-1.5"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>
                    {hasEnoughPower
                      ? `Activate Synthesis (-${formatPowerUnits(powerDrawMu)} U)`
                      : `Insufficient Power (Need ${formatPowerUnits(powerDrawMu)} U)`}
                  </span>
                </button>
              )}
            </>
          )}

          {status === 'active' && (
            <>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#96b7d8]">
                  Active Synthesis · Reserving{' '}
                  <strong className="font-mono-num text-[#5eead4]">
                    {formatPowerUnits(powerDrawMu)} U
                  </strong>
                </span>
                <span className="font-mono-num font-bold text-[#38bdf8]">
                  {formatCycleDuration(remainingMs)}
                </span>
              </div>
              <div className="h-2.5 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
                <div
                  className="h-full bg-[#38bdf8] transition-[width] duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {canManage && (
                <button
                  type="button"
                  data-testid="matteragen-power-toggle"
                  onClick={() =>
                    dispatchTileAction('toggle_generator', tx, ty, {
                      generatorKind: 'matteragen',
                      active: false,
                    })
                  }
                  className="pixel-btn pixel-btn-primary w-full !py-1.5 !text-[10px] gap-1.5"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Deactivate to Idle (Release +{formatPowerUnits(powerDrawMu)} U)</span>
                </button>
              )}
            </>
          )}

          {status === 'ready' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[10px] text-[#6ee7b7]">
                  CYCLE COMPLETE · POWER RELEASED
                </span>
                <span className="text-[10px] text-[#96b7d8]">Returns to Idle after claim</span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num">
                {(engine.storedDrops ?? []).map((d, idx) => (
                  <span
                    key={`${d.itemId}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-[6px] bg-[#071122] px-2 py-1 border border-[#34d399]/60 text-[#ecf6ff]"
                  >
                    <img
                      src={getItemIconUrl(d.itemId)}
                      alt={getItemDef(d.itemId)?.name ?? 'Item'}
                      className="w-4 h-4 pixelated"
                      referrerPolicy="no-referrer"
                    />
                    <span>
                      {d.count}× {getItemDef(d.itemId)?.name ?? `#${d.itemId}`}
                    </span>
                  </span>
                ))}
              </div>
              <button
                type="button"
                data-testid="matteragen-claim-btn"
                onClick={() => dispatchTileAction('claim_matteragen', tx, ty, {})}
                className="pixel-btn pixel-btn-emerald w-full !py-2 !text-[11px] gap-1.5"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Claim Stored Yield</span>
              </button>
            </>
          )}
        </div>

        {/* 3 Independent Instance Upgrade Tracks */}
        <div className="flex flex-col gap-2">
          <div className="font-pixel text-[10px] text-[#fde68a]">
            INDIVIDUAL INSTANCE UPGRADES
          </div>

          {/* Track A: Cycle Efficiency */}
          <div
            data-testid="matteragen-track-cycle"
            className="hud-subpanel p-2.5 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[#ecf6ff]">
                <Clock className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span>Cycle Efficiency</span>
                <span className="text-[10px] font-mono-num text-[#96b7d8]">
                  (-{curCyclePct}% · {formatCycleDuration(intervalMs)}
                  {nextIntervalMs ? ` → ${formatCycleDuration(nextIntervalMs)}` : ''})
                </span>
              </div>
              <span className="font-mono-num text-[10px] font-bold text-[#7dd3fc] shrink-0">
                LV.{cycleLv}/{MAX_MATTERAGEN_CYCLE_LEVEL}
              </span>
            </div>
            {nextCycleCost && nextCyclePct !== null ? (
              <button
                type="button"
                data-testid="matteragen-upgrade-cycle-btn"
                disabled={
                  !canManage ||
                  worldCoreTokens < nextCycleCost.coreTokens ||
                  alterbits < nextCycleCost.digibits
                }
                onClick={() =>
                  dispatchTileAction('matteragen_upgrade_track', tx, ty, { track: 'cycle' })
                }
                className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1.5"
              >
                <span>Upgrade LV.{cycleLv + 1} (-{nextCyclePct}% time)</span>
                <span>· {formatHudNumber(nextCycleCost.coreTokens)} CT</span>
                <span>· {formatHudNumber(nextCycleCost.digibits)}</span>
                <DigiBitsIcon className="w-3 h-3 shrink-0" />
              </button>
            ) : (
              <div className="text-[10px] font-pixel text-[#7dd3fc] text-center">MAX LV.10</div>
            )}
          </div>

          {/* Track B: Energetic Efficiency */}
          <div
            data-testid="matteragen-track-energetic"
            className="hud-subpanel p-2.5 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[#ecf6ff]">
                <Zap className="w-3.5 h-3.5 text-[#5eead4] shrink-0" />
                <span>Energetic Efficiency</span>
                <span className="text-[10px] font-mono-num text-[#96b7d8]">
                  (-{curEnergyPct}% · {formatPowerUnits(powerDrawMu)} U
                  {nextPowerDrawMu !== null ? ` → ${formatPowerUnits(nextPowerDrawMu)} U` : ''})
                </span>
              </div>
              <span className="font-mono-num text-[10px] font-bold text-[#5eead4] shrink-0">
                LV.{energyLv}/{MAX_MATTERAGEN_ENERGETIC_LEVEL}
              </span>
            </div>
            {nextEnergyCost && nextEnergyPct !== null ? (
              <button
                type="button"
                data-testid="matteragen-upgrade-energetic-btn"
                disabled={
                  !canManage ||
                  worldCoreTokens < nextEnergyCost.coreTokens ||
                  alterbits < nextEnergyCost.digibits
                }
                onClick={() =>
                  dispatchTileAction('matteragen_upgrade_track', tx, ty, { track: 'energetic' })
                }
                className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1.5"
              >
                <span>Upgrade LV.{energyLv + 1} (-{nextEnergyPct}% power)</span>
                <span>· {formatHudNumber(nextEnergyCost.coreTokens)} CT</span>
                <span>· {formatHudNumber(nextEnergyCost.digibits)}</span>
                <DigiBitsIcon className="w-3 h-3 shrink-0" />
              </button>
            ) : (
              <div className="text-[10px] font-pixel text-[#5eead4] text-center">MAX LV.6</div>
            )}
          </div>

          {/* Track C: Resourceful Yielding */}
          <div
            data-testid="matteragen-track-yield"
            className="hud-subpanel p-2.5 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-[#ecf6ff]">
                <Sparkles className="w-3.5 h-3.5 text-[#fde68a] shrink-0" />
                <span>Resourceful Yielding</span>
                <span className="text-[10px] font-mono-num text-[#96b7d8]">
                  ({curYield.minUnits}–{curYield.maxUnits} units, +{curYield.bonusCellChancePct}% bonus)
                </span>
              </div>
              <span className="font-mono-num text-[10px] font-bold text-[#fde68a] shrink-0">
                LV.{yieldLv}/{MAX_MATTERAGEN_YIELD_LEVEL}
              </span>
            </div>
            {nextYield && nextYieldCost ? (
              <button
                type="button"
                data-testid="matteragen-upgrade-yield-btn"
                disabled={
                  !canManage ||
                  worldCoreTokens < nextYieldCost.coreTokens ||
                  alterbits < nextYieldCost.digibits
                }
                onClick={() =>
                  dispatchTileAction('matteragen_upgrade_track', tx, ty, { track: 'yield' })
                }
                className="pixel-btn pixel-btn-gold w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1.5"
              >
                <span>
                  Upgrade LV.{nextYield.level} ({nextYield.minUnits}–{nextYield.maxUnits}, +
                  {nextYield.bonusCellChancePct}%)
                </span>
                <span>· {formatHudNumber(nextYieldCost.coreTokens)} CT</span>
                <span>· {formatHudNumber(nextYieldCost.digibits)}</span>
                <DigiBitsIcon className="w-3 h-3 shrink-0" />
              </button>
            ) : (
              <div className="text-[10px] font-pixel text-[#fde68a] text-center">MAX LV.10</div>
            )}
          </div>
        </div>

        {/* Atomic Relocation Panel */}
        {canManage && (
          <div
            data-testid="matteragen-relocate-section"
            className="hud-subpanel p-2.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#6ee7b7]">
                <Crosshair className="w-3.5 h-3.5 shrink-0" />
                <span>RELOCATE INSTANCE</span>
              </div>
              <button
                type="button"
                data-testid="matteragen-relocate-pick-btn"
                onClick={() => {
                  onStartRelocatePick(tx, ty);
                  onClose();
                }}
                className="pixel-btn pixel-btn-emerald !py-1 !px-2.5 !text-[10px]"
              >
                Pick Tile on Map
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const nx = Math.floor(Number(targetXInput));
                const ny = Math.floor(Number(targetYInput));
                if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
                dispatchTileAction('matteragen_relocate', tx, ty, {
                  targetTx: nx,
                  targetTy: ny,
                });
                onClose();
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="number"
                data-testid="matteragen-relocate-x"
                value={targetXInput}
                onChange={(e) => setTargetXInput(e.target.value)}
                aria-label="Target X"
                className="hud-input w-20 px-2 py-1 text-xs font-mono-num"
              />
              <input
                type="number"
                data-testid="matteragen-relocate-y"
                value={targetYInput}
                onChange={(e) => setTargetYInput(e.target.value)}
                aria-label="Target Y"
                className="hud-input w-20 px-2 py-1 text-xs font-mono-num"
              />
              <button
                type="submit"
                data-testid="matteragen-relocate-submit"
                className="pixel-btn pixel-btn-primary flex-1 !py-1 !text-[10px]"
              >
                Move to Coords
              </button>
            </form>

            <div className="text-[10px] text-[#96b7d8] leading-snug">
              Panel relocation preserves instance ID, all 3 upgrade tracks, active timer, and stored
              yield. Breaking this block resets it to Level 1.
            </div>
          </div>
        )}
      </div>
    </AlteriaWindow>
  );
};

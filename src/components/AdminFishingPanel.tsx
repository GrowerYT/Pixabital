import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Fish,
  Gauge,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Waves,
} from 'lucide-react';
import { getItemDef } from '../game/catalog.ts';
import { cloneGameConfig, type GameConfig } from '../game/config.ts';
import {
  clampRodHandlingQuality,
  cloneDefaultFishingSystem,
  formatFishWeight,
  handlingQualityLevelToTier,
  handlingTierToQualityLevel,
  normalizeSpeciesPercentages,
  ROD_HANDLING_TIER_LABELS,
  ROD_HANDLING_TIER_ORDER,
  roundTo4Decimals,
  type FishingDepthConfig,
  type FishingFishSpecies,
  type FishingSystemConfig,
  type RodHandlingQualityLevel,
  type RodHandlingTier,
} from '../game/fishing.ts';
import { getItemIconUrl, type EquippedWearables } from '../game/pixelArt.ts';
import type { InventorySlot } from '../game/network.ts';
import type { DeviceOrientation } from '../game/orientation.ts';
import { WindowCloseButton } from './WindowCloseButton.tsx';
import { AdminDrilldownSheet, useViewportMetrics } from './admin/AdminOverlayPrimitives.tsx';
import { resolveAdminInternalLayout } from './admin/adminWorkspaceLayout.ts';

const ROD_QUALITY_LEVELS: readonly RodHandlingQualityLevel[] = [1, 2, 3, 4, 5];

interface AdminFishingPanelProps {
  gameConfig: GameConfig;
  inventory?: InventorySlot[];
  equipped?: EquippedWearables;
  onSaveConfig: (next: GameConfig) => void;
  onGrantItem?: (
    itemId: number,
    qty: number,
    rodHandlingQuality?: RodHandlingQualityLevel
  ) => void;
  onSetRodQuality?: (
    rodInstanceId: string,
    itemId: number,
    rodHandlingQuality: RodHandlingQualityLevel
  ) => void;
  onBackToMenu: () => void;
  orientation?: DeviceOrientation;
  embedded?: boolean;
  onClose: () => void;
}

type FishingAdminTab = 'rods' | 'baits' | 'depths' | 'minigame';

export const AdminFishingPanel: React.FC<AdminFishingPanelProps> = ({
  gameConfig,
  inventory = [],
  equipped,
  onSaveConfig,
  onGrantItem,
  onSetRodQuality,
  onBackToMenu,
  orientation = 'landscape',
  embedded = false,
  onClose,
}) => {
  const { width: viewportWidth, height: viewportHeight } = useViewportMetrics();
  const internalLayout = useMemo(
    () => resolveAdminInternalLayout(orientation, viewportWidth, viewportHeight),
    [orientation, viewportWidth, viewportHeight]
  );
  const useMasterDetail = internalLayout.useMasterDetailSplit;
  const [tab, setTab] = useState<FishingAdminTab>('depths');
  const [portraitSheetTab, setPortraitSheetTab] = useState<FishingAdminTab | null>(null);
  const [selectedDepth, setSelectedDepth] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [draft, setDraft] = useState<FishingSystemConfig>(() =>
    gameConfig.fishing?.system
      ? (JSON.parse(JSON.stringify(gameConfig.fishing.system)) as FishingSystemConfig)
      : cloneDefaultFishingSystem()
  );
  const [acquireQualityByRod, setAcquireQualityByRod] = useState<
    Record<number, RodHandlingQualityLevel>
  >({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (useMasterDetail) {
      setPortraitSheetTab(null);
    }
  }, [useMasterDetail]);

  const savedSnapshot = useMemo(
    () => JSON.stringify(gameConfig.fishing?.system ?? cloneDefaultFishingSystem()),
    [gameConfig.fishing?.system]
  );
  const isDirty = useMemo(() => JSON.stringify(draft) !== savedSnapshot, [draft, savedSnapshot]);

  const ownedRodSlots = useMemo(
    () =>
      inventory.filter((slot) => {
        const def = getItemDef(slot.itemId);
        return def?.toolKind === 'rod' && slot.qty > 0;
      }),
    [inventory]
  );

  const activeDepthCfg: FishingDepthConfig = useMemo(() => {
    return draft.depths.find((d) => d.depth === selectedDepth) ?? draft.depths[0];
  }, [draft.depths, selectedDepth]);

  const depthBiteSum = useMemo(() => {
    return Number(
      activeDepthCfg.species.reduce((acc, s) => acc + (Number(s.biteChancePct) || 0), 0).toFixed(2)
    );
  }, [activeDepthCfg]);

  const depthSizeSum = useMemo(() => {
    const sc = activeDepthCfg.sizeChances;
    return Number(
      ((sc.tiny || 0) + (sc.small || 0) + (sc.medium || 0) + (sc.large || 0) + (sc.huge || 0)).toFixed(2)
    );
  }, [activeDepthCfg]);

  const totalFishSpeciesCount = useMemo(
    () => draft.depths.reduce((sum, d) => sum + d.species.length, 0),
    [draft.depths]
  );

  const handleSave = () => {
    const next = cloneGameConfig(gameConfig);
    next.fishing.system = {
      rods: draft.rods.map((r) => ({ ...r })),
      baits: draft.baits.map((b) => ({ ...b })),
      depths: draft.depths.map((d) => ({
        ...d,
        sizeChances: { ...d.sizeChances },
        species: normalizeSpeciesPercentages(d.species.map((s) => ({ ...s }))),
      })),
      minigame: {
        ...draft.minigame,
        depth_wait_limits_sec: {
          1: { ...draft.minigame.depth_wait_limits_sec[1] },
          2: { ...draft.minigame.depth_wait_limits_sec[2] },
          3: { ...draft.minigame.depth_wait_limits_sec[3] },
          4: { ...draft.minigame.depth_wait_limits_sec[4] },
          5: { ...draft.minigame.depth_wait_limits_sec[5] },
          6: { ...draft.minigame.depth_wait_limits_sec[6] },
        },
        handling_tier_zone_widths: { ...draft.minigame.handling_tier_zone_widths },
        handling_tier_reticle_speed_multipliers: {
          ...draft.minigame.handling_tier_reticle_speed_multipliers,
        },
        handling_tier_reeling_speed_multipliers: {
          ...draft.minigame.handling_tier_reeling_speed_multipliers,
        },
        rarity_stamina_multipliers: { ...draft.minigame.rarity_stamina_multipliers },
        size_stamina_multipliers: { ...draft.minigame.size_stamina_multipliers },
        rarity_line_tension_multipliers: { ...draft.minigame.rarity_line_tension_multipliers },
        size_line_tension_multipliers: { ...draft.minigame.size_line_tension_multipliers },
        rarity_movement_speed_multipliers: { ...draft.minigame.rarity_movement_speed_multipliers },
        rarity_movement_burst_multipliers: { ...draft.minigame.rarity_movement_burst_multipliers },
        rarity_movement_unpredictability_multipliers: {
          ...draft.minigame.rarity_movement_unpredictability_multipliers,
        },
        daze_rarity_duration_factors: { ...draft.minigame.daze_rarity_duration_factors },
      },
    };
    setDraft(JSON.parse(JSON.stringify(next.fishing.system)) as FishingSystemConfig);
    onSaveConfig(next);
    setStatusMsg('Fishing system config saved and synced live.');
  };

  const handleResetDefaults = () => {
    const fresh = cloneDefaultFishingSystem();
    setDraft(fresh);
    setStatusMsg('Reset draft to default 6-depth fishing values (click Save to apply).');
  };

  const updateRod = (idx: number, patch: Partial<FishingSystemConfig['rods'][number]>) => {
    setDraft((prev) => {
      const rods = prev.rods.map((r, i) => (i === idx ? { ...r, ...patch } : r));
      return { ...prev, rods };
    });
  };

  const updateBait = (idx: number, patch: Partial<FishingSystemConfig['baits'][number]>) => {
    setDraft((prev) => {
      const baits = prev.baits.map((b, i) => (i === idx ? { ...b, ...patch } : b));
      return { ...prev, baits };
    });
  };

  const updateDepthSpecies = (
    depth: 1 | 2 | 3 | 4 | 5 | 6,
    speciesItemId: number,
    patch: Partial<FishingFishSpecies>
  ) => {
    setDraft((prev) => ({
      ...prev,
      depths: prev.depths.map((d) =>
        d.depth !== depth
          ? d
          : {
              ...d,
              species: d.species.map((sp) => (sp.itemId === speciesItemId ? { ...sp, ...patch } : sp)),
            }
      ),
    }));
  };

  const updateDepthMeta = (
    depth: 1 | 2 | 3 | 4 | 5 | 6,
    patch: Partial<
      Pick<
        FishingDepthConfig,
        | 'staminaMultiplier'
        | 'dazeMinSec'
        | 'dazeMaxSec'
        | 'movementSpeedMultiplier'
        | 'movementBurstMultiplier'
        | 'movementUnpredictabilityMultiplier'
      >
    >
  ) => {
    setDraft((prev) => ({
      ...prev,
      depths: prev.depths.map((d) => (d.depth !== depth ? d : { ...d, ...patch })),
    }));
  };

  const updateDepthSizeOdds = (
    depth: 1 | 2 | 3 | 4 | 5 | 6,
    key: keyof FishingDepthConfig['sizeChances'],
    val: number
  ) => {
    setDraft((prev) => ({
      ...prev,
      depths: prev.depths.map((d) =>
        d.depth !== depth
          ? d
          : {
              ...d,
              sizeChances: {
                ...d.sizeChances,
                [key]: Math.max(0, Math.min(100, val)),
              },
            }
      ),
    }));
  };

  const handleNormalizeDepth = (depth: 1 | 2 | 3 | 4 | 5 | 6) => {
    setDraft((prev) => ({
      ...prev,
      depths: prev.depths.map((d) =>
        d.depth !== depth ? d : { ...d, species: normalizeSpeciesPercentages(d.species) }
      ),
    }));
    setStatusMsg(`Normalized Depth ${depth} species bite percentages to exactly 100%.`);
  };

  const updateMinigame = (patch: Partial<FishingSystemConfig['minigame']>) => {
    setDraft((prev) => ({
      ...prev,
      minigame: { ...prev.minigame, ...patch },
    }));
  };

  const subsystemItems: Array<{
    id: FishingAdminTab;
    label: string;
    shortLabel: string;
    summary: string;
    badge: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'depths',
      label: `Depths & Fish (${totalFishSpeciesCount})`,
      shortLabel: 'Depths & Fish',
      summary: 'D1–D6 catch pools, bite %, size odds & stamina',
      badge: `D${selectedDepth} · ${depthBiteSum.toFixed(0)}%`,
      icon: <Waves size={14} className="text-[#38bdf8]" />,
    },
    {
      id: 'rods',
      label: `Rods (${draft.rods.length})`,
      shortLabel: 'Rods & Handling',
      summary: 'Depth caps, reflex, drag, owned Lv 1–5 tuning',
      badge: `${ownedRodSlots.length} owned`,
      icon: <Anchor size={14} className="text-[#f5b942]" />,
    },
    {
      id: 'baits',
      label: `Baits & Lures (${draft.baits.length})`,
      shortLabel: 'Baits & Lures',
      summary: '12 depth-paired lures, magnet & exotic filters',
      badge: `${draft.baits.length} lures`,
      icon: <Sliders size={14} className="text-[#34d399]" />,
    },
    {
      id: 'minigame',
      label: 'Minigame Physics',
      shortLabel: 'Minigame Physics',
      summary: 'Reticle accel, zone widths, tension & reeler pace',
      badge: '4-dec',
      icon: <Gauge size={14} className="text-[#fda4af]" />,
    },
  ];

  const activeTabMeta = subsystemItems.find((s) => s.id === tab) ?? subsystemItems[0];
  const activeSheetMeta = subsystemItems.find((s) => s.id === portraitSheetTab) ?? activeTabMeta;

  const activeEditorBody = (
    <div className="flex flex-col gap-3">
        {/* TAB 1: OWNED ROD QUALITIES + 6 PRE-EXISTING RODS */}
        {tab === 'rods' && (
          <div data-testid="admin-fishing-rods-list" className="flex flex-col gap-3">
            {/* Owned Inventory Rods Exact Quality Editor */}
            <div
              data-testid="admin-owned-rods-section"
              className="p-3 rounded-[8px] bg-[#0b1830] border border-[#24446b] flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-xs font-bold text-[#7dd3fc]">
                    Your Wardrobe Rods — Modify Exact Handling Quality (Lv 1–5)
                  </h3>
                  <p className="text-[11px] text-[#94a3b8]">
                    Select Lv 1–5 on any owned rod instance to apply its exact Handling Quality immediately.
                  </p>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#94a3b8]">
                  Owned: {ownedRodSlots.length}
                </span>
              </div>

              {ownedRodSlots.length === 0 ? (
                <div className="px-2.5 py-2 rounded-[6px] bg-[#071122] border border-[#1d3657] text-[11px] text-[#94a3b8]">
                  No fishing rods in your Wardrobe yet. Acquire any rod with an exact Lv 1–5 quality below.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {ownedRodSlots.map((slot, slotIdx) => {
                    const def = getItemDef(slot.itemId);
                    const currentQuality = clampRodHandlingQuality(slot.rodHandlingQuality ?? 1);
                    const tier = handlingQualityLevelToTier(currentQuality);
                    const tierLabel = ROD_HANDLING_TIER_LABELS[tier];
                    const isEquipped = equipped?.hand === slot.itemId;
                    const instanceKey = slot.rodInstanceId ?? `${slot.itemId}-${slotIdx}`;
                    return (
                      <div
                        key={instanceKey}
                        data-testid={`admin-owned-rod-${instanceKey}`}
                        className="px-2.5 py-2 rounded-[6px] bg-[#071122] border border-[#24446b] flex items-center justify-between gap-2 flex-wrap"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={getItemIconUrl(slot.itemId)}
                            alt={def?.name ?? `Rod #${slot.itemId}`}
                            className="w-8 h-8 rounded-[5px] bg-[#091529] border border-[#24446b] p-0.5 shrink-0"
                            style={{ imageRendering: 'pixelated' }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-[#ecf6ff] truncate">
                                {def?.name ?? `Rod #${slot.itemId}`}
                              </span>
                              {isEquipped && (
                                <span className="text-[10px] font-mono font-semibold text-[#34d399]">
                                  · Equipped
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[#7dd3fc]">
                              {tierLabel}
                              {slot.rodInstanceId ? ` · #${slot.rodInstanceId.slice(0, 6)}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {ROD_QUALITY_LEVELS.map((q) => {
                            const active = currentQuality === q;
                            return (
                              <button
                                key={q}
                                type="button"
                                data-testid={`admin-owned-rod-quality-${instanceKey}-lv${q}`}
                                disabled={!onSetRodQuality}
                                onClick={() => {
                                  if (!onSetRodQuality) return;
                                  onSetRodQuality(slot.rodInstanceId ?? '', slot.itemId, q);
                                  const nextLabel =
                                    ROD_HANDLING_TIER_LABELS[handlingQualityLevelToTier(q)];
                                  setStatusMsg(
                                    `Set ${def?.name ?? `Rod #${slot.itemId}`} quality to ${nextLabel}.`
                                  );
                                }}
                                className={`px-1.5 py-1 rounded-[5px] text-[10px] font-mono tabular-nums font-semibold cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[#173a61] text-[#7dd3fc] border border-[#38bdf8]'
                                    : 'bg-[#0e1e3a] text-[#94a3b8] border border-[#24446b] hover:text-[#ecf6ff]'
                                }`}
                              >
                                Lv{q}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="text-xs text-[#94a3b8]">
              Configure rod depth (D1–D6), Reeler Reflex, Drag Strength, and Default Spawn Quality, or acquire any rod directly at an exact Lv 1–5 quality.
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {draft.rods.map((rod, idx) => {
                const defaultSpawnQuality = handlingTierToQualityLevel(rod.handlingTier);
                const acquireQuality = acquireQualityByRod[rod.itemId] ?? defaultSpawnQuality;
                return (
                  <div
                    key={rod.itemId}
                    data-testid={`admin-rod-card-${rod.itemId}`}
                    className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getItemIconUrl(rod.itemId)}
                          alt={rod.name}
                          className="w-9 h-9 rounded-[6px] bg-[#081326] border border-[#24446b] p-0.5 shrink-0"
                          style={{ imageRendering: 'pixelated' }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#ecf6ff] truncate">{rod.name}</div>
                          <div className="text-[11px] font-mono tabular-nums text-[#7dd3fc]">
                            ID {rod.itemId} · Tier {rod.rodType}
                          </div>
                        </div>
                      </div>
                      {onGrantItem && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            aria-label={`Acquire exact quality for ${rod.name}`}
                            data-testid={`admin-rod-acquire-quality-${rod.itemId}`}
                            value={acquireQuality}
                            onChange={(e) =>
                              setAcquireQualityByRod((prev) => ({
                                ...prev,
                                [rod.itemId]: clampRodHandlingQuality(Number(e.target.value)),
                              }))
                            }
                            className="px-2 py-1 rounded-[5px] bg-[#071122] border border-[#284a70] text-[11px] font-mono tabular-nums text-[#ecf6ff]"
                          >
                            {ROD_QUALITY_LEVELS.map((q) => {
                              const tierLabel =
                                ROD_HANDLING_TIER_LABELS[handlingQualityLevelToTier(q)];
                              return (
                                <option key={q} value={q}>
                                  {tierLabel}
                                </option>
                              );
                            })}
                          </select>
                          <button
                            type="button"
                            data-testid={`admin-rod-acquire-btn-${rod.itemId}`}
                            onClick={() => {
                              onGrantItem(rod.itemId, 1, acquireQuality);
                              const chosenLabel =
                                ROD_HANDLING_TIER_LABELS[
                                  handlingQualityLevelToTier(acquireQuality)
                                ];
                              setStatusMsg(
                                `Acquired ${rod.name} (${chosenLabel}) into your Wardrobe.`
                              );
                            }}
                            className="px-2 py-1 rounded-[5px] bg-[#133252] hover:bg-[#1a436d] border border-[#38bdf8]/50 text-[#7dd3fc] text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Plus size={11} />
                            <span>Acquire</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <label className="flex flex-col gap-1">
                        <span className="text-[#94a3b8]">Max Depth</span>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          step={1}
                          value={rod.maxDepth}
                          onChange={(e) =>
                            updateRod(idx, {
                              maxDepth: Math.max(1, Math.min(6, Number(e.target.value) || 1)) as
                                | 1
                                | 2
                                | 3
                                | 4
                                | 5
                                | 6,
                            })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#94a3b8]">Reeler Reflex</span>
                        <input
                          type="number"
                          min={0.0001}
                          max={10}
                          step={0.0001}
                          value={rod.reelerReflex}
                          onChange={(e) =>
                            updateRod(idx, {
                              reelerReflex: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                            })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#94a3b8]">Drag Strength</span>
                        <input
                          type="number"
                          min={0.0001}
                          max={10}
                          step={0.0001}
                          value={rod.dragStrength}
                          onChange={(e) =>
                            updateRod(idx, {
                              dragStrength: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                            })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#94a3b8]">Default Spawn Quality</span>
                        <select
                          value={rod.handlingTier}
                          onChange={(e) =>
                            updateRod(idx, { handlingTier: e.target.value as RodHandlingTier })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] text-[#ecf6ff]"
                        >
                          {ROD_HANDLING_TIER_ORDER.map((tier) => (
                            <option key={tier} value={tier}>
                              {ROD_HANDLING_TIER_LABELS[tier]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] pt-1 border-t border-[#1e3a5f]/70">
                      <label className="flex flex-col gap-1">
                        <span className="text-[#7dd3fc]">Reel Strength</span>
                        <input
                          type="number"
                          min={0.0001}
                          max={1000}
                          step={0.0001}
                          data-testid={`admin-rod-reel-strength-${rod.itemId}`}
                          value={rod.reelStrength}
                          onChange={(e) =>
                            updateRod(idx, {
                              reelStrength: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                            })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#fda4af]">Damage Power</span>
                        <input
                          type="number"
                          min={0.0001}
                          max={1000}
                          step={0.0001}
                          data-testid={`admin-rod-damage-power-${rod.itemId}`}
                          value={rod.damagePower}
                          onChange={(e) =>
                            updateRod(idx, {
                              damagePower: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                            })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[#fde047]">Line Capacity</span>
                        <input
                          type="number"
                          min={0.0001}
                          max={5000}
                          step={0.0001}
                          data-testid={`admin-rod-line-capacity-${rod.itemId}`}
                          value={rod.lineTensionCapacity}
                          onChange={(e) =>
                            updateRod(idx, {
                              lineTensionCapacity: roundTo4Decimals(
                                Math.max(0.0001, Number(e.target.value) || 0.0001)
                              ),
                            })
                          }
                          className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: 12 BAITS & LURES */}
        {tab === 'baits' && (
          <div data-testid="admin-fishing-baits-list" className="flex flex-col gap-2.5">
            <div className="text-xs text-[#94a3b8]">
              12 Baits &amp; Lures (2 per depth D1–D6: Standard &amp; Upgraded). Modifiers decay by depth falloff (default 0.5× per depth step up or down from intended depth).
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {draft.baits.map((bait, idx) => (
                <div
                  key={bait.itemId}
                  data-testid={`admin-bait-card-${bait.itemId}`}
                  className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={getItemIconUrl(bait.itemId)}
                        alt={bait.name}
                        className="w-9 h-9 rounded-[6px] bg-[#081326] border border-[#24446b] p-0.5 shrink-0"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#ecf6ff] truncate">{bait.name}</div>
                        <div className="text-[11px] font-mono tabular-nums text-[#6ee7b7]">
                          Depth {bait.intendedDepth} · {bait.pairRank === 2 ? 'Upgraded' : 'Standard'} · ID {bait.itemId}
                        </div>
                      </div>
                    </div>
                    {onGrantItem && (
                      <button
                        type="button"
                        onClick={() => {
                          onGrantItem(bait.itemId, 10);
                          setStatusMsg(`Granted 10× ${bait.name} to your Backpack.`);
                        }}
                        className="px-2 py-1 rounded-[5px] bg-[#10382e] hover:bg-[#154d3f] border border-[#34d399]/50 text-[#6ee7b7] text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Plus size={11} />
                        <span>Grant 10×</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Depth</span>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        step={1}
                        value={bait.intendedDepth}
                        onChange={(e) =>
                          updateBait(idx, {
                            intendedDepth: Math.max(1, Math.min(6, Number(e.target.value) || 1)) as 1 | 2 | 3 | 4 | 5 | 6,
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Big Fish</span>
                      <input
                        type="number"
                        min={0}
                        max={2}
                        step={0.02}
                        value={bait.bigFishMagnet}
                        onChange={(e) =>
                          updateBait(idx, { bigFishMagnet: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Exotic Filter</span>
                      <input
                        type="number"
                        min={0}
                        max={2}
                        step={0.02}
                        value={bait.exoticFilter}
                        onChange={(e) =>
                          updateBait(idx, { exoticFilter: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Falloff</span>
                      <input
                        type="number"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={bait.depthFalloffFactor}
                        onChange={(e) =>
                          updateBait(idx, {
                            depthFalloffFactor: Math.max(0.1, Math.min(1, Number(e.target.value) || 0.5)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Gem Price</span>
                      <input
                        type="number"
                        min={1}
                        max={99999}
                        step={5}
                        value={bait.gemPrice}
                        onChange={(e) =>
                          updateBait(idx, { gemPrice: Math.max(1, Math.round(Number(e.target.value) || 1)) })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: DEPTHS D1-D6 & 20 REAL-WORLD FISH SPECIES */}
        {tab === 'depths' && (
          <div data-testid="admin-fishing-depths-view" className="flex flex-col gap-3">
            {/* Depth Selector Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {draft.depths.map((d) => (
                  <button
                    key={d.depth}
                    type="button"
                    data-testid={`admin-depth-btn-${d.depth}`}
                    onClick={() => setSelectedDepth(d.depth)}
                    className={`px-2.5 py-1.5 rounded-[6px] text-xs font-mono tabular-nums font-semibold cursor-pointer transition-colors ${
                      selectedDepth === d.depth
                        ? 'bg-[#173a61] text-[#7dd3fc] border border-[#38bdf8]'
                        : 'bg-[#0e1e3a] text-[#94a3b8] border border-[#24446b] hover:text-[#ecf6ff]'
                    }`}
                  >
                    {d.label} · {d.species.length} fish
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span
                  data-testid="admin-depth-bite-total"
                  className={`font-mono tabular-nums font-semibold flex items-center gap-1 ${
                    Math.abs(depthBiteSum - 100) < 0.05 ? 'text-[#4ade80]' : 'text-[#fbbf24]'
                  }`}
                >
                  {Math.abs(depthBiteSum - 100) < 0.05 ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  <span>Total: {depthBiteSum.toFixed(1)}%</span>
                </span>
                {Math.abs(depthBiteSum - 100) >= 0.05 && (
                  <button
                    type="button"
                    data-testid="admin-depth-normalize-btn"
                    onClick={() => handleNormalizeDepth(selectedDepth)}
                    className="px-2.5 py-1 rounded-[5px] bg-[#78350f] hover:bg-[#92400e] border border-[#f59e0b] text-[#fef3c7] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Normalize to 100%
                  </button>
                )}
              </div>
            </div>

            {/* Water Pool Size Tier Chances */}
            <div className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#ecf6ff]">
                  {activeDepthCfg.label} Set · Preset Size Odds (%)
                </span>
                <span className="font-mono tabular-nums text-[11px] text-[#7dd3fc]">
                  Sum: {depthSizeSum.toFixed(1)}%
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2 text-[11px]">
                {(['tiny', 'small', 'medium', 'large', 'huge'] as const).map((tier) => (
                  <label key={tier} className="flex flex-col gap-1">
                    <span className="capitalize text-[#94a3b8]">{tier}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={activeDepthCfg.sizeChances[tier]}
                      onChange={(e) =>
                        updateDepthSizeOdds(activeDepthCfg.depth, tier, Number(e.target.value) || 0)
                      }
                      className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Depth Stamina, Daze Duration Range & Active Tracking Movement Tuning */}
            <div className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#ecf6ff]">
                  {activeDepthCfg.label} · Stamina, Daze Window &amp; Movement
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#94a3b8]">
                  Daze: {activeDepthCfg.dazeMinSec.toFixed(1)}s–{activeDepthCfg.dazeMaxSec.toFixed(1)}s
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                <label className="flex flex-col gap-1">
                  <span className="text-[#7dd3fc]">Stamina ×</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={10}
                    step={0.0001}
                    value={activeDepthCfg.staminaMultiplier}
                    onChange={(e) =>
                      updateDepthMeta(activeDepthCfg.depth, {
                        staminaMultiplier: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#fda4af]">Daze Min (s)</span>
                  <input
                    type="number"
                    min={0.1}
                    max={60}
                    step={0.0001}
                    value={activeDepthCfg.dazeMinSec}
                    onChange={(e) => {
                      const nextMin = roundTo4Decimals(Math.max(0.1, Number(e.target.value) || 0.1));
                      updateDepthMeta(activeDepthCfg.depth, {
                        dazeMinSec: nextMin,
                        dazeMaxSec: roundTo4Decimals(Math.max(nextMin + 0.0001, activeDepthCfg.dazeMaxSec)),
                      });
                    }}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#fda4af]">Daze Max (s)</span>
                  <input
                    type="number"
                    min={0.2}
                    max={90}
                    step={0.0001}
                    value={activeDepthCfg.dazeMaxSec}
                    onChange={(e) =>
                      updateDepthMeta(activeDepthCfg.depth, {
                        dazeMaxSec: roundTo4Decimals(
                          Math.max(
                            activeDepthCfg.dazeMinSec + 0.0001,
                            Number(e.target.value) || activeDepthCfg.dazeMinSec + 0.0001
                          )
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Move Speed ×</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={10}
                    step={0.0001}
                    value={activeDepthCfg.movementSpeedMultiplier}
                    onChange={(e) =>
                      updateDepthMeta(activeDepthCfg.depth, {
                        movementSpeedMultiplier: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 0.0001)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Burst ×</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={10}
                    step={0.0001}
                    value={activeDepthCfg.movementBurstMultiplier}
                    onChange={(e) =>
                      updateDepthMeta(activeDepthCfg.depth, {
                        movementBurstMultiplier: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 0.0001)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Unpredict. ×</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={10}
                    step={0.0001}
                    value={activeDepthCfg.movementUnpredictabilityMultiplier}
                    onChange={(e) =>
                      updateDepthMeta(activeDepthCfg.depth, {
                        movementUnpredictabilityMultiplier: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 0.0001)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
              </div>
            </div>

            {/* Depth Fish Species List */}
            <div className="flex flex-col gap-2">
              {activeDepthCfg.species.map((sp) => (
                <div
                  key={sp.itemId}
                  data-testid={`admin-fish-row-${sp.itemId}`}
                  className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getItemIconUrl(sp.itemId)}
                        alt={sp.name}
                        className="w-9 h-9 rounded-[6px] bg-[#081326] border border-[#24446b] p-0.5 shrink-0"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <div>
                        <div className="text-xs font-bold text-[#ecf6ff]">{sp.name}</div>
                        <div className="text-[11px] text-[#94a3b8] font-mono tabular-nums">
                          {formatFishWeight(sp.minWeightGrams)} – {formatFishWeight(sp.maxWeightGrams)} · {sp.rarity} · ID {sp.itemId}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px]">
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Bite %</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.0001}
                        value={sp.biteChancePct}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            biteChancePct: roundTo4Decimals(Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Min Weight (kg)</span>
                      <input
                        type="number"
                        min={0.01}
                        step={0.01}
                        value={Number((sp.minWeightGrams / 1000).toFixed(2))}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            minWeightGrams: Math.max(10, Math.round((Number(e.target.value) || 0.01) * 1000)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Max Weight (kg)</span>
                      <input
                        type="number"
                        min={0.02}
                        step={0.01}
                        value={Number((sp.maxWeightGrams / 1000).toFixed(2))}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            maxWeightGrams: Math.max(
                              sp.minWeightGrams,
                              Math.round((Number(e.target.value) || sp.minWeightGrams / 1000) * 1000)
                            ),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Difficulty</span>
                      <input
                        type="number"
                        min={0.0001}
                        max={10}
                        step={0.0001}
                        value={sp.difficulty}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            difficulty: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Run Bias</span>
                      <input
                        type="number"
                        min={0.0001}
                        max={10}
                        step={0.0001}
                        value={sp.fishRunBias}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            fishRunBias: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#94a3b8]">Base Gems</span>
                      <input
                        type="number"
                        min={1}
                        step={5}
                        value={sp.gemValue}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            gemValue: Math.max(1, Math.round(Number(e.target.value) || 1)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#7dd3fc]">Base Stamina</span>
                      <input
                        type="number"
                        min={0.0001}
                        max={5000}
                        step={0.0001}
                        value={sp.baseStamina}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            baseStamina: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 0.0001)),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[#fde047]">Tension Drain/s</span>
                      <input
                        type="number"
                        min={0.0001}
                        max={1000}
                        step={0.0001}
                        value={sp.baseLineTensionDepletion}
                        onChange={(e) =>
                          updateDepthSpecies(activeDepthCfg.depth, sp.itemId, {
                            baseLineTensionDepletion: roundTo4Decimals(
                              Math.max(0.0001, Number(e.target.value) || 0.0001)
                            ),
                          })
                        }
                        className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: MINIGAME PHYSICS (FISHING_MINIGAME_CONFIG) */}
        {tab === 'minigame' && (
          <div data-testid="admin-fishing-minigame-view" className="flex flex-col gap-3">
            <div className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5">
              <h3 className="text-xs font-bold text-[#7dd3fc]">Horizontal Momentum Reticle &amp; Target Zone</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Reticle Accel</span>
                  <input
                    type="number"
                    step={0.1}
                    value={draft.minigame.reticle_accel}
                    onChange={(e) => updateMinigame({ reticle_accel: Number(e.target.value) || 1 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Reticle Drag</span>
                  <input
                    type="number"
                    step={0.1}
                    value={draft.minigame.reticle_drag}
                    onChange={(e) => updateMinigame({ reticle_drag: Number(e.target.value) || 1 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Reticle Max Speed</span>
                  <input
                    type="number"
                    step={0.05}
                    value={draft.minigame.reticle_max_speed}
                    onChange={(e) => updateMinigame({ reticle_max_speed: Number(e.target.value) || 0.5 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1">
                {ROD_HANDLING_TIER_ORDER.map((tier) => (
                  <label key={tier} className="flex flex-col gap-1">
                    <span className="text-[#94a3b8]">{ROD_HANDLING_TIER_LABELS[tier]} Zone</span>
                    <input
                      type="number"
                      min={0.08}
                      max={0.55}
                      step={0.01}
                      value={draft.minigame.handling_tier_zone_widths[tier]}
                      onChange={(e) =>
                        updateMinigame({
                          handling_tier_zone_widths: {
                            ...draft.minigame.handling_tier_zone_widths,
                            [tier]: Math.max(0.08, Math.min(0.55, Number(e.target.value) || 0.2)),
                          },
                        })
                      }
                      className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1">
                {ROD_HANDLING_TIER_ORDER.map((tier) => (
                  <label key={`reticle-${tier}`} className="flex flex-col gap-1">
                    <span className="text-[#7dd3fc]">{ROD_HANDLING_TIER_LABELS[tier]} Sideways ×</span>
                    <input
                      type="number"
                      min={0.4}
                      max={2.5}
                      step={0.02}
                      value={draft.minigame.handling_tier_reticle_speed_multipliers[tier]}
                      onChange={(e) =>
                        updateMinigame({
                          handling_tier_reticle_speed_multipliers: {
                            ...draft.minigame.handling_tier_reticle_speed_multipliers,
                            [tier]: Math.max(0.4, Math.min(2.5, Number(e.target.value) || 1.0)),
                          },
                        })
                      }
                      className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1">
                {ROD_HANDLING_TIER_ORDER.map((tier) => (
                  <label key={`reel-${tier}`} className="flex flex-col gap-1">
                    <span className="text-[#6ee7b7]">{ROD_HANDLING_TIER_LABELS[tier]} Reeling ×</span>
                    <input
                      type="number"
                      min={0.4}
                      max={2.5}
                      step={0.02}
                      value={draft.minigame.handling_tier_reeling_speed_multipliers[tier]}
                      onChange={(e) =>
                        updateMinigame({
                          handling_tier_reeling_speed_multipliers: {
                            ...draft.minigame.handling_tier_reeling_speed_multipliers,
                            [tier]: Math.max(0.4, Math.min(2.5, Number(e.target.value) || 1.0)),
                          },
                        })
                      }
                      className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5">
              <h3 className="text-xs font-bold text-[#7dd3fc]">Depth Bite Waiting Limits (Seconds · Deeper = Longer)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                {([1, 2, 3, 4, 5, 6] as const).map((depthNum) => {
                  const lim = draft.minigame.depth_wait_limits_sec[depthNum];
                  return (
                    <div
                      key={`wait-d-${depthNum}`}
                      className="p-2 rounded-[6px] bg-[#071122] border border-[#24446b] flex flex-col gap-1"
                    >
                      <span className="text-[10px] font-bold text-[#7dd3fc]">Depth {depthNum}</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="flex flex-col gap-0.5">
                          <span className="text-[9px] text-[#94a3b8]">Min (s)</span>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            step={1}
                            value={lim.minSec}
                            onChange={(e) => {
                              const nextMin = Math.max(1, Math.min(120, Number(e.target.value) || 1));
                              updateMinigame({
                                depth_wait_limits_sec: {
                                  ...draft.minigame.depth_wait_limits_sec,
                                  [depthNum]: {
                                    minSec: nextMin,
                                    maxSec: Math.max(nextMin + 1, lim.maxSec),
                                  },
                                },
                              });
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#0c1a30] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="text-[9px] text-[#94a3b8]">Max (s)</span>
                          <input
                            type="number"
                            min={2}
                            max={180}
                            step={1}
                            value={lim.maxSec}
                            onChange={(e) => {
                              const nextMax = Math.max(
                                lim.minSec + 1,
                                Math.min(180, Number(e.target.value) || lim.minSec + 1)
                              );
                              updateMinigame({
                                depth_wait_limits_sec: {
                                  ...draft.minigame.depth_wait_limits_sec,
                                  [depthNum]: {
                                    minSec: lim.minSec,
                                    maxSec: nextMax,
                                  },
                                },
                              });
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#0c1a30] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5">
              <h3 className="text-xs font-bold text-[#7dd3fc]">Catch Progress, Fish Runs &amp; Strike Window</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Initial Progress</span>
                  <input
                    type="number"
                    min={0.05}
                    max={0.9}
                    step={0.02}
                    value={draft.minigame.initial_progress_ratio}
                    onChange={(e) => updateMinigame({ initial_progress_ratio: Number(e.target.value) || 0.3 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Fill Rate (/s)</span>
                  <input
                    type="number"
                    step={0.02}
                    value={draft.minigame.base_fill_rate_per_sec}
                    onChange={(e) => updateMinigame({ base_fill_rate_per_sec: Number(e.target.value) || 0.2 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Drain Rate (/s)</span>
                  <input
                    type="number"
                    step={0.02}
                    value={draft.minigame.base_drain_rate_per_sec}
                    onChange={(e) => updateMinigame({ base_drain_rate_per_sec: Number(e.target.value) || 0.15 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Strike Window (s)</span>
                  <input
                    type="number"
                    min={0.6}
                    step={0.1}
                    value={draft.minigame.base_strike_window_sec}
                    onChange={(e) => updateMinigame({ base_strike_window_sec: Number(e.target.value) || 2 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Fish Run Speed ×</span>
                  <input
                    type="number"
                    step={0.05}
                    value={draft.minigame.fish_run_speed_multiplier}
                    onChange={(e) => updateMinigame({ fish_run_speed_multiplier: Number(e.target.value) || 1.5 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Fish Run Drain ×</span>
                  <input
                    type="number"
                    step={0.05}
                    value={draft.minigame.fish_run_drain_multiplier}
                    onChange={(e) => updateMinigame({ fish_run_drain_multiplier: Number(e.target.value) || 1.6 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Lure Stolen Chance</span>
                  <input
                    type="number"
                    min={0}
                    max={0.5}
                    step={0.01}
                    value={draft.minigame.base_lure_stolen_chance}
                    onChange={(e) => updateMinigame({ base_lure_stolen_chance: Number(e.target.value) || 0 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#94a3b8]">Instant Catch %</span>
                  <input
                    type="number"
                    min={0}
                    max={0.5}
                    step={0.01}
                    value={draft.minigame.instant_catch_chance}
                    onChange={(e) => updateMinigame({ instant_catch_chance: Number(e.target.value) || 0 })}
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
              </div>
            </div>

            <div
              data-testid="admin-fishing-daze-reeler-card"
              className="p-3 rounded-[8px] bg-[#0e1e3a] border border-[#24446b] flex flex-col gap-2.5"
            >
              <h3 className="text-xs font-bold text-[#fda4af]">
                Active Tracking Stamina, Line Tension &amp; Daze / Reeler (4-Decimal Precision)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                <label className="flex flex-col gap-1">
                  <span className="text-[#fda4af]">Base Fish Health</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={10000}
                    step={0.0001}
                    value={draft.minigame.base_fish_health}
                    onChange={(e) =>
                      updateMinigame({
                        base_fish_health: roundTo4Decimals(Math.max(0.0001, Number(e.target.value) || 100)),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#7dd3fc]">Stamina Rec. Delay (s)</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={30}
                    step={0.0001}
                    value={draft.minigame.stamina_recovery_delay_sec}
                    onChange={(e) =>
                      updateMinigame({
                        stamina_recovery_delay_sec: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 0.9)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#7dd3fc]">Stamina Rec. Rate (/s)</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={1000}
                    step={0.0001}
                    value={draft.minigame.stamina_recovery_rate_per_sec}
                    onChange={(e) =>
                      updateMinigame({
                        stamina_recovery_rate_per_sec: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 14)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#fde047]">Line Tension Grace (s)</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={30}
                    step={0.0001}
                    value={draft.minigame.line_tension_grace_sec}
                    onChange={(e) =>
                      updateMinigame({
                        line_tension_grace_sec: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 0.35)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#6ee7b7]">Reeler Base Speed (rad/s)</span>
                  <input
                    type="number"
                    min={0.0001}
                    max={50}
                    step={0.0001}
                    value={draft.minigame.reeler_base_angular_speed_rad}
                    onChange={(e) =>
                      updateMinigame({
                        reeler_base_angular_speed_rad: roundTo4Decimals(
                          Math.max(0.0001, Number(e.target.value) || 4.71)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#6ee7b7]">Reeler Speed Bonus</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.0001}
                    value={draft.minigame.reeler_speed_bonus_per_rad}
                    onChange={(e) =>
                      updateMinigame({
                        reeler_speed_bonus_per_rad: roundTo4Decimals(
                          Math.max(0, Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#6ee7b7]">Reeler Speed Cap ×</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    step={0.0001}
                    value={draft.minigame.reeler_speed_multiplier_cap}
                    onChange={(e) =>
                      updateMinigame({
                        reeler_speed_multiplier_cap: roundTo4Decimals(
                          Math.max(1, Number(e.target.value) || 1.65)
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#7dd3fc]">Tracking Slow-Mo ×</span>
                  <input
                    type="number"
                    min={0.1}
                    max={1}
                    step={0.0001}
                    value={draft.minigame.slow_motion_time_scale}
                    onChange={(e) =>
                      updateMinigame({
                        slow_motion_time_scale: roundTo4Decimals(
                          Math.max(0.1, Math.min(1, Number(e.target.value) || 0.62))
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[#fda4af]">Reeler Pace Cap (rad/s)</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={0.0001}
                    value={draft.minigame.reeler_max_angular_speed_rad}
                    onChange={(e) =>
                      updateMinigame({
                        reeler_max_angular_speed_rad: roundTo4Decimals(
                          Math.max(1, Math.min(50, Number(e.target.value) || 9.4248))
                        ),
                      })
                    }
                    className="px-2 py-1 rounded bg-[#071122] border border-[#284a70] font-mono tabular-nums text-[#ecf6ff]"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
    </div>
  );

  return (
    <div
      data-testid="admin-fishing-panel"
      data-orientation={orientation}
      data-layout-mode={internalLayout.mode}
      className="relative flex flex-col h-full w-full bg-[#091326] text-[#ecf6ff] select-none overflow-hidden rounded-[8px]"
    >
      {/* Header */}
      <div className="px-3 py-2 bg-[#0e1c36]/95 border-b border-[#38bdf8]/40 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {!embedded && (
            <button
              type="button"
              data-testid="admin-fishing-back-btn"
              onClick={onBackToMenu}
              className="px-2 py-1 rounded-[6px] bg-[#132548] hover:bg-[#1a3361] border border-[#2c537e] text-[#cbd5e1] text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft size={13} />
              <span>Hub</span>
            </button>
          )}
          <Fish size={16} className="text-[#38bdf8] shrink-0" />
          <h2 className="alteria-type-heading text-xs sm:text-sm uppercase text-[#7dd3fc] truncate">
            Fishing System &amp; Data
          </h2>
          {isDirty && (
            <span className="px-1.5 py-0.5 rounded-[4px] bg-[#f5b942]/20 border border-[#f5b942]/60 text-[9px] font-bold uppercase text-[#fde68a] shrink-0">
              Unsaved
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="admin-fishing-reset-btn"
            onClick={handleResetDefaults}
            className="min-h-[32px] px-2.5 py-1 rounded-[6px] bg-[#132548] hover:bg-[#1c3461] border border-[#2c537e] text-[#cbd5e1] text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw size={12} />
            <span>Defaults</span>
          </button>
          <button
            type="button"
            data-testid="admin-fishing-save-btn"
            onClick={handleSave}
            className="min-h-[32px] px-3 py-1 rounded-[6px] bg-[#0f6a4b] hover:bg-[#14845e] border border-[#34d399] text-[#ecfdf5] text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Save size={12} />
            <span>Save</span>
          </button>
          {!embedded && (
            <WindowCloseButton
              size="sm"
              testId="admin-fishing-close-btn"
              ariaLabel="Close Fishing Admin Panel"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {/* Status feedback line */}
      {statusMsg && (
        <div className="px-3 py-1.5 bg-[#0f293a] border-b border-[#34d399]/40 text-[#6ee7b7] text-[11px] flex items-center justify-between shrink-0">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-[#94a3b8] hover:text-[#ffffff] text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* LANDSCAPE MASTER-DETAIL SPLIT vs PORTRAIT 4-CARD HUB + DRILL-DOWN SHEET */}
      {useMasterDetail ? (
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* Left Subsystem Master Rail */}
          <aside className="w-[220px] shrink-0 border-r border-[#1f3b61] bg-[#0b1830] p-2.5 flex flex-col gap-2 overflow-y-auto">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] px-1">
              Fishing Subsystems
            </div>
            <div className="flex flex-col gap-1.5">
              {subsystemItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`admin-fishing-tab-${item.id}`}
                    onClick={() => setTab(item.id)}
                    className={`w-full p-2.5 rounded-[8px] border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                      active
                        ? 'bg-[#17365c] border-[#38bdf8] text-[#ecf6ff]'
                        : 'bg-[#081224]/80 border-[#1f3b61] text-[#94a3b8] hover:border-[#2e5788] hover:text-[#ecf6ff]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                        {item.icon}
                        <span>{item.shortLabel}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded-[4px] bg-[#071122] border border-[#24446b] text-[9px] font-mono tabular-nums text-[#7dd3fc]">
                        {item.badge}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#96b7d8] leading-snug">{item.summary}</span>
                  </button>
                );
              })}
            </div>

            {/* Depth Bite Health Overview in Master Rail */}
            <div className="mt-auto p-2 rounded-[8px] bg-[#071122] border border-[#1f3b61] flex flex-col gap-1.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#94a3b8]">
                Depth Bite Totals
              </div>
              <div className="grid grid-cols-3 gap-1">
                {draft.depths.map((d) => {
                  const sum = d.species.reduce((acc, s) => acc + (Number(s.biteChancePct) || 0), 0);
                  const ok = Math.abs(sum - 100) < 0.05;
                  return (
                    <button
                      key={`rail-d-${d.depth}`}
                      type="button"
                      onClick={() => {
                        setTab('depths');
                        setSelectedDepth(d.depth);
                      }}
                      className={`px-1.5 py-1 rounded-[5px] text-[10px] font-mono tabular-nums font-bold border cursor-pointer ${
                        tab === 'depths' && selectedDepth === d.depth
                          ? 'bg-[#173a61] border-[#38bdf8] text-[#7dd3fc]'
                          : ok
                          ? 'bg-[#0e1e3a] border-[#24446b] text-[#4ade80]'
                          : 'bg-[#3b2506]/70 border-[#f59e0b] text-[#fde68a]'
                      }`}
                    >
                      D{d.depth} {sum.toFixed(0)}%
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Spacious Detail Stage */}
          <div className="flex-1 min-w-0 overflow-y-auto p-3 sm:p-4">{activeEditorBody}</div>
        </div>
      ) : (
        <div
          data-testid="admin-fishing-portrait-hub"
          className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2.5"
        >
          <div className="text-[11px] text-[#96b7d8]">
            Select a fishing subsystem below to open its focused tuning sheet.
          </div>

          <div className="grid grid-cols-1 gap-2">
            {subsystemItems.map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`admin-fishing-tab-${item.id}`}
                onClick={() => {
                  setTab(item.id);
                  setPortraitSheetTab(item.id);
                }}
                className="w-full min-h-[64px] p-3 rounded-[9px] bg-[#0e1e3a] hover:bg-[#13294d] border border-[#24446b] hover:border-[#38bdf8]/75 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-[7px] bg-[#071122] border border-[#24446b] flex items-center justify-center shrink-0 mt-0.5">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#ecf6ff]">{item.label}</div>
                    <div className="text-[10px] text-[#94a3b8] leading-snug mt-0.5">
                      {item.summary}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded-[5px] bg-[#071122] border border-[#24446b] text-[10px] font-mono tabular-nums text-[#7dd3fc]">
                    {item.badge}
                  </span>
                  <ChevronRight size={15} className="text-[#7dd3fc]" />
                </div>
              </button>
            ))}
          </div>

          {/* Quick Depth Pool Jump Strip */}
          <div className="p-2.5 rounded-[9px] bg-[#0b1830] border border-[#24446b] flex flex-col gap-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#94a3b8]">
              <span>Quick Jump: Depth Tables (D1–D6)</span>
              <span className="font-mono text-[#7dd3fc]">{totalFishSpeciesCount} species</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {draft.depths.map((d) => {
                const sum = d.species.reduce((acc, s) => acc + (Number(s.biteChancePct) || 0), 0);
                const ok = Math.abs(sum - 100) < 0.05;
                return (
                  <button
                    key={`portrait-d-${d.depth}`}
                    type="button"
                    onClick={() => {
                      setSelectedDepth(d.depth);
                      setTab('depths');
                      setPortraitSheetTab('depths');
                    }}
                    className={`min-h-[42px] px-2 py-1.5 rounded-[7px] border text-left flex flex-col justify-center cursor-pointer ${
                      ok
                        ? 'bg-[#071122] border-[#24446b] hover:border-[#38bdf8]'
                        : 'bg-[#3b2506]/65 border-[#f59e0b]'
                    }`}
                  >
                    <span className="text-[11px] font-bold text-[#ecf6ff]">{d.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        ok ? 'text-[#4ade80]' : 'text-[#fde68a]'
                      }`}
                    >
                      {d.species.length} fish · {sum.toFixed(0)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <AdminDrilldownSheet
            open={portraitSheetTab !== null}
            title={activeSheetMeta.label}
            subtitle={activeSheetMeta.summary}
            icon={activeSheetMeta.icon}
            dirty={isDirty}
            maxHeightClass={internalLayout.sheetMaxHeightClass}
            testId="admin-fishing-drilldown-sheet"
            onClose={() => setPortraitSheetTab(null)}
            footer={
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="min-h-[38px] px-3 py-1.5 rounded-[7px] bg-[#132548] border border-[#2c537e] text-[#cbd5e1] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Defaults</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-[7px] bg-[#0f6a4b] hover:bg-[#14845e] border border-[#34d399] text-[#ecfdf5] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save size={13} />
                  <span>Save &amp; Sync Live</span>
                </button>
              </div>
            }
          >
            <div className="p-3">{activeEditorBody}</div>
          </AdminDrilldownSheet>
        </div>
      )}
    </div>
  );
};
